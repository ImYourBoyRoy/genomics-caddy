import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEMES, contrast, dark, over, parse, ratio, type Rgba } from './contrastTokensTestKit';

/*
Round 12 contrast proof: a named, repeatable list of the real text/background and edge/background pairs, checked in all
three colour schemes (dark, light, system-light) with WCAG 2.x maths. It extends a11yRound10.styles.test.ts (same
token reader, shared through contrastTokensTestKit.ts) instead of repeating its checks: round 10 covers the plain text
tokens on the shared surfaces, each status/badge/tier colour on its own tint, the focus ring and the control edge.
This file adds what was only spot-checked:
  1. every text token that any stylesheet or component uses as `color:` is on a list that is proved here (so a new
     text token or a new local alias cannot reach the screen unproved);
  2. each coloured family (status, badge, tier, scope, ...) on every surface it can sit on, plus plain text on every tint;
  3. the labels and the skip link changed in round 11 and 12, with their colour read from the CSS rule itself;
  4. no text colour reads an undefined variable (a fallback such as var(--accent-color, #38bdf8) hides a pale colour
     from the light theme, which is how .rsid and .fn-rsid ended up 2:1 on white);
  5. the splash screen, which draws its own dark palette, against its own surface.
Not covered, on purpose: color-mix() (the theme tokens do not use it; parse() throws on it, so it cannot slip in),
text over images or the genome canvas (own fixed palette, see the allow-list in a11yRound10), and print (a11yRound10).
Adding a colour pair: add it to FAMILIES, ON_FILL or LABELS below; a new text token goes in PLAIN_TEXT or a family;
a new local `color: var(--alias)` goes in LOCAL_ALIASES with the tokens it is set from.
*/

const root = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const TEXT_MIN = 4.5; // WCAG AA, normal text. Nothing in the app is "large text" by design: the floor is 14px.
const EDGE = 3; // WCAG 1.4.11 non-text contrast: control edges and the focus ring.

/** Shared surfaces a reader can see text on. Translucent ones are stacked on the page (bottom first). */
const SURFACES = [
  'bg-primary', 'bg-secondary', 'surface-raised', 'surface-card', 'surface-subtle', 'surface-panel', 'surface-inset',
  'surface-control', 'surface-glass', 'surface-well', 'sidebar-surface', 'surface-sticky', 'control-group-bg',
  'control-hover-bg', 'report-result-bg', 'report-explainer-bg', 'report-claim-bg',
];
const onPage = (surface: string): string[] => (surface === 'bg-primary' ? ['bg-primary'] : ['bg-primary', surface]);

/** Tints a chip, badge, note or callout puts behind text, drawn on a card, the sticky strip or the sidebar. */
const TINTS = [
  'accent-soft', 'status-warning-bg', 'status-caution-bg', 'status-info-bg', 'status-success-bg', 'status-danger-bg',
  'status-accent-bg', 'status-accent-soft-bg', 'status-info-soft-bg', 'badge-clinvar-bg', 'badge-gwas-bg', 'badge-pgx-bg',
  'coverage-bg', 'coverage-note-bg', 'report-scope-bg', 'report-marker-ref-bg', 'report-tier-a-bg', 'report-tier-b-bg',
  'report-tier-c-bg', 'report-tier-d-bg', 'report-tier-e-bg', 'report-tier-unknown-bg',
];
const TINT_HOSTS = ['bg-primary', 'surface-card', 'surface-sticky', 'sidebar-surface'];
const hostStack = (host: string, tint: string): string[] => (host === 'bg-primary' ? ['bg-primary', tint] : ['bg-primary', host, tint]);

/** Body and secondary text, the brand text colour and the link colour (links use --accent-bright). */
const PLAIN_TEXT = ['text-primary', 'text-secondary', 'text-muted', 'accent-bright'];

/** Coloured text and the tint it is drawn on: every family must clear 4.5:1 on each host it can sit on. */
const FAMILIES: ReadonlyArray<readonly [string, string]> = [
  ['status-warning-text', 'status-warning-bg'],
  ['status-caution-text', 'status-caution-bg'],
  ['status-info-text', 'status-info-bg'],
  ['status-success-text', 'status-success-bg'],
  ['status-danger-text', 'status-danger-bg'],
  ['status-danger-strong-text', 'status-danger-bg'],
  ['status-accent-text', 'status-accent-bg'],
  ['status-accent-soft-text', 'status-accent-soft-bg'],
  ['status-info-soft-text', 'status-info-soft-bg'],
  ['badge-clinvar-text', 'badge-clinvar-bg'],
  ['badge-gwas-text', 'badge-gwas-bg'],
  ['badge-pgx-text', 'badge-pgx-bg'],
  ['coverage-text', 'coverage-bg'],
  ['coverage-note-text', 'coverage-note-bg'],
  ['report-scope-text', 'report-scope-bg'],
  ['report-marker-ref-text', 'report-marker-ref-bg'],
  ['report-tier-a-text', 'report-tier-a-bg'],
  ['report-tier-b-text', 'report-tier-b-bg'],
  ['report-tier-c-text', 'report-tier-c-bg'],
  ['report-tier-d-text', 'report-tier-d-bg'],
  ['report-tier-e-text', 'report-tier-e-bg'],
  ['report-tier-unknown-text', 'report-tier-unknown-bg'],
  ['report-severity-high-text', 'report-severity-high-bg'],
  ['report-severity-moderate-text', 'report-severity-moderate-bg'],
  ['report-severity-low-text', 'report-severity-low-bg'],
  ['report-severity-protective-text', 'report-severity-protective-bg'],
  ['report-severity-trait-text', 'report-severity-trait-bg'],
  ['report-severity-context-text', 'report-severity-context-bg'],
  ['report-severity-confirm-text', 'report-severity-confirm-bg'],
  ['report-severity-neutral-text', 'report-severity-neutral-bg'],
];

/** Status colours that are also used as plain text on ordinary surfaces (no tint behind them). */
const STATUS_ON_SURFACE = [
  'status-warning-text', 'status-caution-text', 'status-info-text', 'status-success-text', 'status-danger-text',
  'status-danger-strong-text', 'status-accent-text', 'status-accent-soft-text', 'status-info-soft-text',
  'report-accent-muted', 'report-dna-signal-text', 'report-marker-ref-text', 'report-severity-neutral-text',
  'danger', 'success', 'warning',
];
/** The solid state colours are drawn on the plain surfaces only (never on a tint), so tints are not asserted for them. */
const PLAIN_SURFACES_ONLY = SURFACES.filter((s) => !s.endsWith('-bg'));

/** Text drawn on a solid control or tooltip fill. */
const ON_FILL: ReadonlyArray<readonly [string, string[]]> = [
  ['text-on-accent', ['accent']],
  ['text-on-accent', ['accent-hover']],
  ['action-accent-text', ['action-accent-bg']],
  ['action-accent-text', ['action-accent-hover-bg']],
  ['tooltip-text', ['tooltip-bg']],
  ['tooltip-heading', ['tooltip-bg']],
  ['bg-primary', ['status-info-text']], // genome map legend letter on its solid info fill
];

/**
 * Text tokens that stylesheets use as `color:` and that are proved above or in a11yRound10: every other name is a
 * local alias (set per rule from one of these), listed in LOCAL_ALIASES with what it resolves to.
 */
const PROVED_TEXT_TOKENS = new Set<string>([
  ...PLAIN_TEXT, ...STATUS_ON_SURFACE, ...FAMILIES.map(([fg]) => fg), ...ON_FILL.map(([fg]) => fg),
  'accent-primary', 'accent-strong', // aliases of --accent-bright (asserted in a11yRound10)
  'report-severity-glyph-text', // white or dark glyph on a solid severity fill (a11yRound10 proves 3:1)
]);
/** Local custom properties used as `color:`; each is assigned only the tokens named, all proved above. */
const LOCAL_ALIASES: Record<string, string> = {
  '--summary-tone-text': 'text-primary or a status-*-text family on its own -bg (summary tones)',
  '--theme-tone-text': 'status-success/-danger-strong/-info text',
  '--tag-text': 'status-*-text on the matching status-*-bg (domain tags)',
  '--lt-ok': '--success on plain surfaces',
  '--lt-bad': '--danger on plain surfaces',
  '--step-accent': '--danger on plain surfaces (error step) or the step colour set inline from the status tokens',
  '--pin-high': 'genome map pin on the always-dark canvas (own palette)',
  '--pin-moderate': 'genome map pin on the always-dark canvas (own palette)',
  '--pin-confirm': 'genome map pin on the always-dark canvas (own palette)',
  '--pin-vector': 'genome map pin on the always-dark canvas (own palette)',
  '--border-color': 'the "|" separator glyph between two links (decorative, not read text)',
};

// ------------------------------------------------------------------------------------------------ stylesheet scan
function walk(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  const base = new URL(dir, root).pathname;
  for (const entry of readdirSync(base)) {
    const full = join(base, entry);
    if (statSync(full).isDirectory()) {
      if (entry.startsWith('__')) continue; // dev-only preview routes
      out.push(...walk(`${dir}${entry}/`, extensions));
    } else if (extensions.some((ext) => entry.endsWith(ext)) && !entry.includes('.test.') && !entry.endsWith('TestKit.ts')) out.push(`${dir}${entry}`);
  }
  return out;
}
/** Screen CSS of every stylesheet and component (comments and @media print removed). */
function screenSheets(): Array<{ file: string; css: string }> {
  const out: Array<{ file: string; css: string }> = [];
  for (const file of walk('src/', ['.css', '.svelte'])) {
    const text = readFileSync(new URL(file, root), 'utf8');
    let css = file.endsWith('.css') ? text : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
    css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (;;) {
      const start = css.indexOf('@media print');
      if (start < 0) break;
      const open = css.indexOf('{', start);
      let depth = 0;
      let end = open;
      for (; end < css.length; end += 1) {
        if (css[end] === '{') depth += 1;
        else if (css[end] === '}' && --depth === 0) break;
      }
      css = css.slice(0, start) + css.slice(end + 1);
    }
    if (css.trim()) out.push({ file, css });
  }
  return out;
}
const SHEETS = screenSheets();

// ------------------------------------------------------------------------------------------------------ the pairs
describe('named contrast pairs (dark, light, system-light)', () => {
  for (const [scheme, th] of Object.entries(THEMES)) {
    describe(scheme, () => {
      it('body, secondary and muted text, brand text and links reach 4.5:1 on every shared surface', () => {
        const failures: string[] = [];
        for (const fg of PLAIN_TEXT) {
          for (const surface of SURFACES) {
            const r = contrast(th, fg, onPage(surface));
            if (r < TEXT_MIN) failures.push(`${fg} on ${surface}: ${r.toFixed(2)}`);
          }
        }
        expect(failures).toEqual([]);
      });

      it('plain text and links reach 4.5:1 on every tint, on a card, the sticky strip and the sidebar', () => {
        const failures: string[] = [];
        for (const fg of PLAIN_TEXT) {
          for (const tint of TINTS) {
            // Teal link text is never drawn on the brown marker-reference chip (that chip has its own text colour).
            if (fg === 'accent-bright' && tint === 'report-marker-ref-bg') continue;
            for (const host of TINT_HOSTS) {
              const r = contrast(th, fg, hostStack(host, tint));
              if (r < TEXT_MIN) failures.push(`${fg} on ${host}+${tint}: ${r.toFixed(2)}`);
            }
          }
        }
        expect(failures).toEqual([]);
      });

      it('each coloured text family reaches 4.5:1 on its tint over every host it can sit on', () => {
        const failures: string[] = [];
        for (const [fg, tint] of FAMILIES) {
          for (const host of [...TINT_HOSTS, 'bg-secondary', 'surface-panel', 'surface-inset']) {
            const r = contrast(th, fg, hostStack(host, tint));
            if (r < TEXT_MIN) failures.push(`${fg} on ${host}+${tint}: ${r.toFixed(2)}`);
          }
        }
        expect(failures).toEqual([]);
      });

      it('status and state colours used as plain text reach 4.5:1 on the plain surfaces', () => {
        const failures: string[] = [];
        for (const fg of STATUS_ON_SURFACE) {
          for (const surface of PLAIN_SURFACES_ONLY) {
            const r = contrast(th, fg, onPage(surface));
            if (r < TEXT_MIN) failures.push(`${fg} on ${surface}: ${r.toFixed(2)}`);
          }
        }
        expect(failures).toEqual([]);
      });

      it('text on a solid button, accent or tooltip fill reaches 4.5:1', () => {
        const failures: string[] = [];
        for (const [fg, stack] of ON_FILL) {
          const r = contrast(th, fg, stack);
          if (r < TEXT_MIN) failures.push(`${fg} on ${stack.join('+')}: ${r.toFixed(2)}`);
        }
        expect(failures).toEqual([]);
      });

      it('the focus ring and the control edge reach 3:1 on every shared surface and on every tint over a card', () => {
        const failures: string[] = [];
        for (const fg of ['focus-ring', 'control-border']) {
          for (const surface of SURFACES) {
            const r = contrast(th, fg, onPage(surface));
            if (r < EDGE) failures.push(`${fg} on ${surface}: ${r.toFixed(2)}`);
          }
          for (const tint of TINTS) {
            const r = contrast(th, fg, hostStack('surface-card', tint));
            if (r < EDGE) failures.push(`${fg} on card+${tint}: ${r.toFixed(2)}`);
          }
        }
        expect(failures).toEqual([]);
      });
    });
  }

  it('the focus ring keeps a 2px gap on controls, and the few inset rings sit only on non-brand backgrounds', () => {
    // In light mode the ring and the brand fill are both teal (1:1), so a ring drawn on a brand-filled control would
    // vanish. The baseline ring has a 2px offset (a gap of page colour). Inset rings (negative offset) draw on the
    // control's own background, which the ring-versus-tint pairs above prove at 3:1; none of these is brand-filled (`.main-content` is the plain page background).
    // A new inset ring must be added here after checking its background.
    expect(read('./theme.css')).toMatch(/:focus-visible \{\s*outline: 2px solid var\(--focus-ring\);\s*outline-offset: 2px;/);
    const inset = new Set<string>();
    for (const { css } of SHEETS) {
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (/outline-offset:\s*-/.test(m[2]) && m[1].includes(':focus-visible')) for (const s of m[1].split(',')) inset.add(s.trim());
      }
    }
    expect([...inset].sort()).toEqual([
      '.card-header:focus-visible',
      '.main-content:focus-visible',
      '.report-chapter-chip:focus-visible',
      '.report-chapter-expand-all:focus-visible',
      '.report-chapter-toggle:focus-visible',
      '.report-export-item:focus-visible',
      '.review-row-head:focus-visible',
      '.settings-details-summary:focus-visible',
      '.tab-btn:focus-visible',
      '.tabs-advanced-chip:focus-visible',
    ]);
  });
});

// ------------------------------------------------------------------------------------------ labels and skip link
/** Value of `color:` in the first rule whose selector list contains exactly `selector`. */
function ruleColor(css: string, selector: string): string | null {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(',').some((s) => s.trim() === selector)) continue;
    const color = m[2].match(/(?<![-\w])color:\s*([^;]+);/);
    if (color) return color[1].trim();
  }
  return null;
}
const strip = (value: string | null): string => (value ?? '').replace(/^var\(--/, '').replace(/\)$/, '');

/*
Round 11 turned the 12px capital labels into 14px sentence-case labels, and round 11 added the skip link. In the light
theme each label draws on the surface named here; the colour is read from the CSS rule, so changing it fails the test.
*/
const LABELS: ReadonlyArray<{ file: string; selector: string; surfaces: string[][]; note: string }> = [
  { file: './components/report-chapters.css', selector: '.report-chapter-nav-label', surfaces: [['bg-primary', 'surface-sticky']], note: 'Jump to label on the sticky strip' },
  { file: './components/report-home.css', selector: '.report-start-label', surfaces: [['bg-primary', 'accent-soft'], ['bg-primary', 'surface-card', 'accent-soft']], note: 'Start here label on the teal note' },
  { file: './components/report-summary-lists.css', selector: '.summary-general-tag', surfaces: [['bg-primary'], ['bg-primary', 'surface-card']], note: 'General tag (dashed chip)' },
  { file: './components/report-summary.css', selector: '.summary-todo-label', surfaces: [['bg-primary', 'accent-soft'], ['bg-primary', 'surface-card', 'accent-soft']], note: 'What to do label on the teal note' },
  { file: './components/report-summary.css', selector: '.summary-applies-label', surfaces: [['bg-primary', 'surface-card']], note: 'Applies to label' },
  { file: './components/report-summary.css', selector: '.summary-detail-label', surfaces: [['bg-primary', 'surface-card']], note: 'Detail label' },
  { file: './components/sidebar.css', selector: '.sidebar-group-label', surfaces: [['bg-primary', 'sidebar-surface']], note: 'Sidebar group label' },
  { file: './components/sidebar.css', selector: '.sidebar-profile-workspace .samples-card > h3', surfaces: [['bg-primary', 'sidebar-surface']], note: 'Sidebar profile list heading' },
  { file: './components/loading-telemetry.css', selector: '.lt-value-dim', surfaces: [['bg-primary', 'surface-card']], note: 'dim unit text in the loading card' },
];

describe('round 11 labels and the skip link, by reading the CSS rule', () => {
  for (const [scheme, th] of Object.entries(THEMES)) {
    it(`${scheme}: every sentence-case label reaches 4.5:1 on the surface it is drawn on`, () => {
      const failures: string[] = [];
      for (const label of LABELS) {
        const token = strip(ruleColor(read(label.file), label.selector));
        if (!token || token.includes(' ')) {
          failures.push(`${label.selector}: colour is not a single token (${token || 'none found'})`);
          continue;
        }
        for (const stack of label.surfaces) {
          const r = contrast(th, token, stack);
          if (r < TEXT_MIN) failures.push(`${label.selector} (${label.note}) ${token} on ${stack.join('+')}: ${r.toFixed(2)}`);
        }
      }
      expect(failures).toEqual([]);
    });
  }

  it('the summary kind chip and the confidence chips read their tone colour on their own tint', () => {
    const css = read('./components/report-summary.css');
    for (const [tone, text, tint] of [
      ['accent', 'text-primary', 'accent-soft'],
      ['warning', 'status-warning-text', 'status-warning-bg'],
      ['violet', 'status-accent-soft-text', 'status-accent-soft-bg'],
      ['success', 'status-success-text', 'status-success-bg'],
    ] as const) {
      expect(css, tone).toContain(`--summary-tone-text: var(--${text});`);
      expect(css, tone).toContain(`--summary-tone-bg: var(--${tint});`);
      for (const th of Object.values(THEMES)) expect(contrast(th, text, ['bg-primary', 'surface-card', tint]), `${tone} ${text}`).toBeGreaterThanOrEqual(TEXT_MIN);
    }
    for (const kind of ['info', 'caution', 'success']) {
      expect(css).toMatch(new RegExp(`\\.summary-confidence-chip\\[data-confidence="[a-z]+"\\][^}]*color: var\\(--status-${kind}-text\\)`));
    }
    // The confidence chip sits on --surface-subtle (the base .summary-chip rule); the status text must clear it.
    expect(css).toMatch(/\.summary-chip \{[^}]*background: var\(--surface-subtle\)/);
    for (const th of Object.values(THEMES)) {
      for (const text of ['status-success-text', 'status-info-text', 'status-caution-text']) {
        expect(contrast(th, text, ['bg-primary', 'surface-card', 'surface-subtle']), text).toBeGreaterThanOrEqual(TEXT_MIN);
      }
    }
  });

  it('the skip link is theme-token text on an opaque raised surface with a 3:1 focus ring, in every scheme', () => {
    const css = read('./page-frame.css');
    const block = css.slice(css.indexOf('.skip-link {'), css.indexOf('}', css.indexOf('.skip-link {')));
    expect(block).toContain('background: var(--surface-raised);');
    expect(block).toContain('color: var(--text-primary);');
    for (const [scheme, th] of Object.entries(THEMES)) {
      // The link is drawn over whatever is behind it; the raised surface is fully opaque, so these extremes (page
      // background and the brightest or darkest text colour) must give the same answer as the plain page.
      for (const behind of ['bg-primary', 'text-primary', 'bg-secondary']) {
        const base = over(parse('var(--surface-raised)', th), parse(`var(--${behind})`, th));
        const text = over(parse('var(--text-primary)', th), base);
        expect(ratio(text, base), `${scheme} skip text over ${behind}`).toBeGreaterThanOrEqual(TEXT_MIN);
      }
      for (const surface of ['bg-primary', 'sidebar-surface', 'surface-raised']) {
        expect(contrast(th, 'focus-ring', onPage(surface)), `${scheme} ring on ${surface}`).toBeGreaterThanOrEqual(EDGE);
      }
    }
  });
});

describe('every text colour token on screen is one this file proves', () => {
  const used = new Map<string, Set<string>>();
  for (const { file, css } of SHEETS) {
    for (const m of css.matchAll(/(?<![-\w])color:\s*([^;}]+)/g)) {
      for (const v of m[1].matchAll(/var\((--[a-z0-9-]+)/g)) {
        if (!used.has(v[1])) used.set(v[1], new Set());
        used.get(v[1])?.add(file);
      }
    }
  }

  it('finds the text tokens in use (the scan itself works)', () => {
    expect(used.get('--text-primary')?.size ?? 0).toBeGreaterThan(20);
    expect(used.has('--accent-bright')).toBe(true);
  });

  it('uses only proved theme tokens or listed local aliases as a text colour', () => {
    const unknown: string[] = [];
    for (const [name, files] of used) {
      const bare = name.slice(2);
      if (PROVED_TEXT_TOKENS.has(bare)) continue;
      if (name in LOCAL_ALIASES) continue;
      unknown.push(`${name} (${[...files].slice(0, 2).join(', ')}): add it to a pair list in contrastPairs.styles.test.ts`);
    }
    expect(unknown).toEqual([]);
  });

  it('every proved text token really exists in the theme (no typo hides an undefined variable)', () => {
    const missing = [...PROVED_TEXT_TOKENS].filter((t) => !(`--${t}` in dark));
    expect(missing).toEqual([]);
  });

  it('never reads an undefined variable as a text colour (an undefined one falls back to a hard-coded, often pale, colour)', () => {
    const defined = new Set<string>(Object.keys(dark));
    for (const { css } of SHEETS) for (const m of css.matchAll(/(--[a-z0-9-]+)\s*:/g)) defined.add(m[1]);
    const undefinedUses: string[] = [];
    for (const name of used.keys()) if (!defined.has(name)) undefinedUses.push(name);
    expect(undefinedUses).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------------- the splash
describe('the splash screen (own always-dark palette) keeps its text readable', () => {
  /** Fixed splash text colours against the fixed splash card, read from the stylesheet, not retyped. */
  it('reaches 4.5:1 for every fixed text colour on the card', () => {
    const theme = read('./theme.css');
    const card = theme.match(/\.bootstrap-overlay \.bootstrap-content \{[^}]*?background:\s*(#[0-9a-f]{6});/i);
    expect(card, 'splash card background').not.toBeNull();
    const surface: Rgba = parse(card?.[1] ?? '#000000', {});
    const colours = new Set<string>();
    for (const m of theme.matchAll(/\.bootstrap-overlay[^{}]*\{([^{}]*)\}/g)) {
      for (const c of m[1].matchAll(/(?<![-\w])color:\s*(#[0-9a-f]{6})/gi)) colours.add(c[1].toLowerCase());
    }
    expect(colours.size).toBeGreaterThanOrEqual(4);
    const failures: string[] = [];
    for (const colour of colours) {
      const r = ratio(parse(colour, {}), surface);
      if (r < TEXT_MIN) failures.push(`${colour} on splash card: ${r.toFixed(2)}`);
    }
    expect(failures).toEqual([]);
  });
});
