import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Light-theme guard for "Your summary", the food guide and the report chapters: every color comes from a theme
token, every token those sheets use is defined for the light theme, the "system" mode matches the light block, and
the text and focus pairs they use keep WCAG contrast (4.5:1 for text, 3:1 for the focus ring and icons) in dark and
light. Borders of chips and cards are decoration (their meaning is a text label), so they are not measured.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const themeCss = read('./theme.css');
const SHEETS = [
  'report-summary.css',
  'report-summary-lists.css',
  'report-summary-print.css',
  'recommendation-themes.css',
  'recommendation-theme-guide.css',
  'report-chapters.css',
  'report-home.css',
  'report-quick-cards.css',
  'report-nutrients.css',
  'report-evidence.css',
  'report-hero-layout.css',
].map((name) => ({ name, css: read(`./components/${name}`) }));

type Tokens = Record<string, string>;

function block(css: string, start: string, from = 0): string {
  const open = css.indexOf('{', css.indexOf(start, from));
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unterminated block: ${start}`);
}

function tokens(text: string): Tokens {
  const out: Tokens = {};
  for (const match of text.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[match[1]] = match[2].trim();
  return out;
}

const dark = tokens(block(themeCss, ':root {'));
const lightOnly = tokens(block(themeCss, ':root[data-theme="light"] {'));
const light: Tokens = { ...dark, ...lightOnly };
const systemBlock = block(themeCss, '@media (prefers-color-scheme: light) {');
const systemLightOnly = tokens(systemBlock.slice(0, systemBlock.indexOf('}')));
const systemLight: Tokens = { ...dark, ...systemLightOnly };

interface Rgba { r: number; g: number; b: number; a: number }

function parse(value: string, theme: Tokens): Rgba {
  const v = value.trim();
  const ref = v.match(/^var\((--[a-z0-9-]+)\)$/);
  if (ref) return parse(theme[ref[1]] ?? 'transparent', theme);
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  const fn = v.match(/^rgba?\(([^)]+)\)$/);
  if (fn) {
    const p = fn[1].split(/[ ,/]+/).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
  }
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  throw new Error(`cannot parse color: ${v}`);
}

const over = (top: Rgba, under: Rgba): Rgba => ({
  r: top.r * top.a + under.r * (1 - top.a),
  g: top.g * top.a + under.g * (1 - top.a),
  b: top.b * top.a + under.b * (1 - top.a),
  a: 1,
});
const channel = (c: number): number => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (c: Rgba): number => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Contrast of a text token over a stack of background tokens (bottom first, over white). */
function contrast(theme: Tokens, fg: string, bgStack: string[]): number {
  const base = bgStack.reduce<Rgba>((under, name) => over(parse(`var(--${name})`, theme), under), { r: 255, g: 255, b: 255, a: 1 });
  return ratio(over(parse(`var(--${fg})`, theme), base), base);
}

const PAGE = ['bg-primary'];
const WASH = ['app-gradient-highlight'];
const CARD = ['bg-primary', 'surface-card'];
const onCard = (token: string) => ['bg-primary', 'surface-card', token];

/** [label, foreground token, background stack, minimum ratio]. */
const PAIRS: ReadonlyArray<readonly [string, string, string[], number]> = [
  ['title and narrative on the page', 'text-primary', PAGE, 4.5],
  ['blurbs, honesty line and disclaimer on the page', 'text-secondary', PAGE, 4.5],
  ['blurbs on the page wash', 'text-secondary', WASH, 4.5],
  ['link buttons on the page', 'accent-bright', PAGE, 4.5],
  ['link buttons on the page wash', 'accent-bright', WASH, 4.5],
  ['link buttons on a card', 'accent-bright', CARD, 4.5],
  ['calm review line on the page', 'text-primary', PAGE, 4.5],
  ['card why and food lines', 'text-secondary', CARD, 4.5],
  ['card headline', 'text-primary', CARD, 4.5],
  ['kind chip, confirm first', 'status-warning-text', onCard('status-warning-bg'), 4.5],
  ['kind chip, habit', 'status-success-text', onCard('status-success-bg'), 4.5],
  ['kind chip, medicine', 'status-accent-soft-text', onCard('status-accent-soft-bg'), 4.5],
  ['kind chip and rank, default tone', 'text-primary', onCard('accent-soft'), 4.5],
  ['confidence, strong', 'status-success-text', onCard('surface-subtle'), 4.5],
  ['confidence, moderate', 'status-info-text', onCard('surface-subtle'), 4.5],
  ['confidence, early', 'status-caution-text', onCard('surface-subtle'), 4.5],
  ['signal size label', 'text-secondary', CARD, 4.5],
  ['what to do label', 'text-secondary', onCard('accent-soft'), 4.5],
  ['applies-to chip', 'text-primary', onCard('status-accent-soft-bg'), 4.5],
  ['amber check-first note', 'status-warning-text', onCard('status-warning-bg'), 4.5],
  ['medicine applies line on info tint', 'text-primary', onCard('status-info-bg'), 4.5],
  ['why-it-ranks panel', 'text-secondary', onCard('surface-subtle'), 4.5],
  ['empty state', 'text-secondary', ['bg-primary', 'surface-subtle'], 4.5],
  ['food chip', 'text-primary', onCard('surface-subtle'), 4.5],
  ['general nutrition tag', 'text-secondary', CARD, 4.5],
  ['lens callout', 'text-primary', onCard('status-info-bg'), 4.5],
  ['guide: specificity chip and terms', 'text-secondary', onCard('surface-subtle'), 4.5],
  ['guide: helps and basis lines', 'text-muted', CARD, 4.5],
  ['guide: watch-out note', 'status-caution-text', onCard('status-caution-bg'), 4.5],
  ['guide: card chip, eat', 'status-success-text', onCard('status-success-bg'), 4.5],
  ['guide: card chip, limit', 'status-danger-strong-text', onCard('status-danger-bg'), 4.5],
  ['guide: card chip, watch', 'status-info-text', onCard('status-info-bg'), 4.5],
  ['Jump to links on the sticky bar', 'text-secondary', ['bg-primary', 'surface-sticky'], 4.5],
  ['Jump to current link', 'text-primary', ['bg-primary', 'surface-sticky'], 4.5],
  ['Jump to expand-all button', 'accent-bright', ['bg-primary', 'surface-sticky'], 4.5],
  ['Jump to underline of the current link', 'accent-bright', ['bg-primary', 'surface-sticky'], 3],
  ['hero display sentence and lead on the raised hero', 'text-primary', ['bg-primary', 'surface-raised'], 4.5],
  ['hero small lines and At a glance label', 'text-secondary', ['bg-primary', 'surface-raised'], 4.5],
  ['Start here label on its accent callout', 'accent-bright', ['bg-primary', 'surface-raised', 'accent-soft'], 4.5],
  ['Start here text on its accent callout', 'text-primary', ['bg-primary', 'surface-raised', 'accent-soft'], 4.5],
  ['first rank number and Details links on the hero', 'accent-bright', ['bg-primary', 'surface-raised'], 4.5],
  ['confidence label in an At a glance row', 'status-success-text', ['bg-primary', 'surface-raised', 'surface-subtle'], 4.5],
  ['evidence pill, moderate, on the raised hero', 'status-info-text', ['bg-primary', 'surface-raised', 'surface-subtle'], 4.5],
  ['evidence pill, early, on the raised hero', 'status-caution-text', ['bg-primary', 'surface-raised', 'surface-subtle'], 4.5],
  ['evidence note on the raised hero', 'text-secondary', ['bg-primary', 'surface-raised'], 4.5],
  ['evidence note on a card', 'text-secondary', CARD, 4.5],
  ['shared evidence line on the raised hero', 'text-primary', ['bg-primary', 'surface-raised'], 4.5],
  ['How to read this text on its panel', 'text-primary', ['bg-primary', 'surface-raised', 'surface-subtle'], 4.5],
  ['secondary button label on its hover tint, hero', 'accent-bright', ['bg-primary', 'surface-raised', 'surface-subtle'], 4.5],
  ['secondary button label on its hover tint, card', 'accent-bright', ['bg-primary', 'surface-card', 'surface-subtle'], 4.5],
  ['secondary button outline on the hero', 'accent', ['bg-primary', 'surface-raised'], 3],
  ['secondary button outline on a card', 'accent', CARD, 3],
  ['focus ring on the raised hero', 'focus-ring', ['bg-primary', 'surface-raised'], 3],
  ['quick card food chip', 'text-primary', onCard('surface-subtle'), 4.5],
  ['quick card small line', 'text-secondary', CARD, 4.5],
  ['nutrient block labels and lines on a card', 'text-secondary', CARD, 4.5],
  ['nutrient block text on a card', 'text-primary', CARD, 4.5],
  ['slim context line on the page', 'text-secondary', PAGE, 4.5],
  ['slim context line on the page wash', 'text-secondary', WASH, 4.5],
  ['active context count', 'text-primary', PAGE, 4.5],
  ['Share or export menu items', 'text-primary', ['bg-primary', 'surface-raised'], 4.5],
  ['Share or export menu notes and group labels', 'text-secondary', ['bg-primary', 'surface-raised'], 4.5],
  ['Save personal report button', 'text-on-accent', ['accent'], 4.5],
  ['chapter count on a toggle', 'text-secondary', ['bg-primary', 'surface-subtle', 'surface-card'], 4.5],
  ['chapter purpose line', 'text-secondary', PAGE, 4.5],
  ['focus ring on the page', 'focus-ring', PAGE, 3],
  ['focus ring on a card', 'focus-ring', CARD, 3],
  ['focus ring on the sticky bar', 'focus-ring', ['bg-primary', 'surface-sticky'], 3],
  ['chapter chevron', 'accent', ['bg-primary', 'surface-subtle'], 3],
];

describe('light theme: token-only color', () => {
  it('uses no hex, rgb or hsl color in the summary, food-guide and chapter sheets', () => {
    for (const { name, css } of SHEETS) {
      expect(css.replace(/\/\*[\s\S]*?\*\//g, ''), name).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
    }
  });

  it('defines every token those sheets read in the light theme itself (no dark value inherited by accident)', () => {
    // --ds-* are the shared design tokens (theme-independent sizes; colours stay on the theme variables above).
    const local = /^--(?:summary-tone-|theme-tone-|report-chapter-|report-nav-|ds-)/;
    const missing: string[] = [];
    for (const { name, css } of SHEETS) {
      for (const match of css.matchAll(/var\((--[a-z0-9-]+)/g)) {
        const token = match[1];
        // Shared type, spacing and shape tokens (design-tokens.css) are the same in every theme; only colours differ.
        if (local.test(token) || token.startsWith('--ds-') || token === '--report-dashboard-surface-width') continue;
        if (!(token in lightOnly)) missing.push(`${name}: ${token}`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });

  it('keeps the "system" mode in step with the light block for every token', () => {
    const differing = Object.keys(lightOnly).filter((token) => systemLightOnly[token] !== lightOnly[token]);
    expect(differing).toEqual([]);
  });
});

describe('light and dark theme: contrast of the pairs these components use', () => {
  for (const [themeName, theme] of [['light', light], ['system light', systemLight], ['dark', dark]] as const) {
    it(`meets WCAG contrast in the ${themeName} theme`, () => {
      const failures = PAIRS.flatMap(([label, fg, bg, min]) => {
        const value = contrast(theme, fg, bg);
        return value >= min ? [] : [`${label}: ${value.toFixed(2)} < ${min}`];
      });
      expect(failures).toEqual([]);
    });
  }

  it('the calculator agrees with a known pair (black on white is 21:1)', () => {
    expect(ratio({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 })).toBeCloseTo(21, 5);
  });
});
