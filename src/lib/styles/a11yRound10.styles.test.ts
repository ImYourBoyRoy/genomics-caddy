import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { activateOnKey, isActivationKey } from '../utils/keyboardActivation';
import { nextTrapIndex } from '../utils/modalFocus';

/*
Round 10 accessibility guard (static; no browser needed). It pins four classes of fix:
1. Contrast: the text, focus-ring and control-edge tokens keep WCAG contrast in dark, light and system-light, and the
   old habit of using the brand fill (--accent, 3.4:1 on dark) as text colour does not come back.
2. Light theme: no pale "dark theme only" text colour is hard-coded in a stylesheet or component.
3. Keyboard: a visible 2px ring everywhere (no outline removal), click-only rows and tooltip triggers can be reached,
   modal dialogs trap and restore focus, icon-only buttons have a name.
4. Print: every text token the light theme defines is also in the print palette, so printing from dark never prints a
   pale colour on white.
*/

const root = new URL('../../../', import.meta.url); // repository root
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const theme = read('./theme.css');

function walk(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  const base = new URL(dir, root).pathname;
  for (const entry of readdirSync(base)) {
    const full = join(base, entry);
    if (statSync(full).isDirectory()) {
      if (entry.startsWith('__')) continue; // dev-only preview routes
      out.push(...walk(`${dir}${entry}/`, extensions));
    } else if (extensions.some((ext) => entry.endsWith(ext)) && !entry.includes('.test.')) out.push(`${dir}${entry}`);
  }
  return out;
}

/** Style text of every stylesheet and every component <style> block, with file names. */
function styleSources(): Array<{ file: string; css: string }> {
  const out: Array<{ file: string; css: string }> = [];
  for (const file of walk('src/', ['.css', '.svelte'])) {
    const text = readFileSync(new URL(file, root), 'utf8');
    if (file.endsWith('.css')) out.push({ file, css: text });
    else {
      const blocks = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
      if (blocks) out.push({ file, css: blocks });
    }
  }
  return out;
}

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const withoutPrint = (css: string) => {
  let out = css;
  for (;;) {
    const start = out.indexOf('@media print');
    if (start < 0) return out;
    const open = out.indexOf('{', start);
    let depth = 0;
    let end = open;
    for (; end < out.length; end += 1) {
      if (out[end] === '{') depth += 1;
      else if (out[end] === '}' && --depth === 0) break;
    }
    out = out.slice(0, start) + out.slice(end + 1);
  }
};

// ---------------------------------------------------------------------------------------------------- contrast
type Tokens = Record<string, string>;
interface Rgba { r: number; g: number; b: number; a: number }

function block(css: string, start: string): string {
  const open = css.indexOf('{', css.indexOf(start));
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`unterminated block: ${start}`);
}
const tokens = (text: string): Tokens => {
  const out: Tokens = {};
  for (const m of text.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
};
const dark = tokens(block(theme, ':root {'));
const lightOnly = tokens(block(theme, ':root[data-theme="light"] {'));
const systemBlock = block(theme, '@media (prefers-color-scheme: light) {');
const systemOnly = tokens(systemBlock.slice(0, systemBlock.indexOf('}')));
const THEMES: Record<string, Tokens> = {
  dark,
  light: { ...dark, ...lightOnly },
  'system-light': { ...dark, ...systemOnly },
};

function parse(value: string, th: Tokens): Rgba {
  const v = value.trim();
  const ref = v.match(/^var\((--[a-z0-9-]+)\)$/);
  if (ref) return parse(th[ref[1]] ?? 'transparent', th);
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
/** Contrast of a token over a stack of background tokens (bottom first, over white). */
function contrast(th: Tokens, fg: string, stack: string[]): number {
  const base = stack.reduce<Rgba>((under, name) => over(parse(`var(--${name})`, th), under), { r: 255, g: 255, b: 255, a: 1 });
  return ratio(over(parse(`var(--${fg})`, th), base), base);
}

const SURFACES = ['bg-primary', 'bg-secondary', 'surface-raised', 'surface-subtle', 'surface-panel', 'surface-inset', 'surface-control', 'sidebar-surface', 'surface-sticky'];
/** A shared surface drawn on the page background (several are translucent, so they must be stacked). */
const onPage = (surface: string) => (surface === 'bg-primary' ? ['bg-primary'] : ['bg-primary', surface]);
const onCard = (token: string) => ['bg-primary', 'surface-card', token];
/** Text token on the surface it is drawn on. Plain text tokens are checked on every shared surface. */
const SEMANTIC: ReadonlyArray<readonly [string, string[]]> = [
  ['status-warning-text', onCard('status-warning-bg')],
  ['status-caution-text', onCard('status-caution-bg')],
  ['status-info-text', onCard('status-info-bg')],
  ['status-success-text', onCard('status-success-bg')],
  ['status-danger-text', onCard('status-danger-bg')],
  ['status-danger-strong-text', onCard('status-danger-bg')],
  ['status-accent-text', onCard('status-accent-bg')],
  ['status-accent-soft-text', onCard('status-accent-soft-bg')],
  ['status-info-soft-text', onCard('status-info-soft-bg')],
  ['badge-clinvar-text', onCard('badge-clinvar-bg')],
  ['badge-gwas-text', onCard('badge-gwas-bg')],
  ['badge-pgx-text', onCard('badge-pgx-bg')],
  ['coverage-text', onCard('coverage-bg')],
  ['coverage-note-text', onCard('coverage-note-bg')],
  ['report-scope-text', onCard('report-scope-bg')],
  ['report-marker-ref-text', onCard('report-marker-ref-bg')],
  ['report-tier-a-text', onCard('report-tier-a-bg')],
  ['report-tier-b-text', onCard('report-tier-b-bg')],
  ['report-tier-c-text', onCard('report-tier-c-bg')],
  ['report-tier-d-text', onCard('report-tier-d-bg')],
  ['report-tier-e-text', onCard('report-tier-e-bg')],
  ['report-tier-unknown-text', onCard('report-tier-unknown-bg')],
  ['tooltip-text', ['tooltip-bg']],
  ['tooltip-heading', ['tooltip-bg']],
];

describe('round 10 contrast (dark, light, system-light)', () => {
  for (const [name, th] of Object.entries(THEMES)) {
    it(`${name}: reader text tokens reach 4.5:1 on every shared surface`, () => {
      const failures: string[] = [];
      for (const fg of ['text-primary', 'text-secondary', 'text-muted', 'accent-bright', 'report-accent-muted', 'report-dna-signal-text', 'status-warning-text', 'status-success-text', 'status-info-text', 'status-danger-strong-text']) {
        for (const surface of SURFACES) {
          const r = contrast(th, fg, onPage(surface));
          if (r < 4.5) failures.push(`${fg} on ${surface}: ${r.toFixed(2)}`);
        }
      }
      expect(failures).toEqual([]);
    });

    it(`${name}: tinted chips and badges reach 4.5:1 on their own tint`, () => {
      const failures: string[] = [];
      for (const [fg, stack] of SEMANTIC) {
        const r = contrast(th, fg, stack);
        if (r < 4.5) failures.push(`${fg}: ${r.toFixed(2)}`);
      }
      expect(failures).toEqual([]);
    });

    it(`${name}: the warning colour stays readable as text on an inset well`, () => {
      expect(contrast(th, 'warning', ['bg-primary', 'surface-inset'])).toBeGreaterThanOrEqual(4.5);
    });

    it(`${name}: focus ring and control edge reach 3:1 against every shared surface`, () => {
      const failures: string[] = [];
      for (const fg of ['focus-ring', 'control-border']) {
        for (const surface of SURFACES) {
          const r = contrast(th, fg, onPage(surface));
          if (r < 3) failures.push(`${fg} on ${surface}: ${r.toFixed(2)}`);
        }
      }
      expect(failures).toEqual([]);
    });
  }

  it('light and system-light: severity glyphs reach 3:1 on their fills', () => {
    for (const name of ['light', 'system-light']) {
      for (const kind of ['high', 'moderate', 'low', 'protective', 'trait', 'context', 'confirm', 'neutral']) {
        const r = contrast(THEMES[name], 'report-severity-glyph-text', [`report-severity-${kind}-glyph-bg`]);
        expect(r, `${name} ${kind}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('dark: severity glyphs reach 3:1 on their fills', () => {
    for (const kind of ['high', 'moderate', 'low', 'protective', 'trait', 'context', 'confirm', 'neutral']) {
      expect(contrast(THEMES.dark, 'report-severity-glyph-text', [`report-severity-${kind}-glyph-bg`]), kind).toBeGreaterThanOrEqual(3);
    }
  });

  it('white text on the brand fill reaches 4.5:1 in every theme', () => {
    for (const th of Object.values(THEMES)) expect(contrast(th, 'text-on-accent', ['accent'])).toBeGreaterThanOrEqual(4.5);
  });

  it('defines the accent names that rings and links already use, so a ring is never dropped by an unknown variable', () => {
    expect(dark['--accent-strong']).toBe('var(--accent-bright)');
    expect(dark['--accent-primary']).toBe('var(--accent-bright)');
  });
});

// ---------------------------------------------------------------------------------------------------- light theme
const SHEETS = styleSources();

describe('light theme has no dark-only hard-coded text', () => {
  /** Files that draw their own always-dark surface or a paper sheet. Every entry needs a reason. */
  const OWN_SURFACE = new Set([
    'src/lib/styles/print.css', // paper
    'src/lib/styles/design-tokens.css',
    'src/lib/components/report/ClinicianPrintSheet.svelte', // paper
    'src/lib/components/common/AppBootstrapScreen.svelte', // splash: always-dark surface with its own palette
    'src/lib/components/common/bootstrap/BootstrapOverlay.svelte', // splash: scoped dark tokens
    'src/lib/components/common/bootstrap/BootstrapPhaseOrb.svelte', // splash
    'src/lib/components/report/ReferenceIndex.svelte', // print-only rule
  ]);

  /** The splash rules in theme.css (selectors that mention .bootstrap-overlay) draw their own always-dark screen. */
  const withoutSplash = (css: string) => css.replace(/[^{}]*\.bootstrap-overlay[^{}]*\{[^{}]*\}/g, '');

  it('never sets a pale hex or white as the text colour on screen', () => {
    const offenders: string[] = [];
    for (const { file, css } of SHEETS) {
      if (OWN_SURFACE.has(file)) continue;
      const screen = withoutSplash(withoutPrint(withoutComments(css)));
      for (const m of screen.matchAll(/(?<![-\w])color:\s*(#[0-9a-f]{3,8}|white)\b/gi)) {
        const hex = m[1].toLowerCase();
        if (hex === 'white') {
          offenders.push(`${file}: color: white`);
          continue;
        }
        const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1, 7);
        const lum = luminance({ r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 });
        // Dark glyph text on a fixed bright fill (genome map badges) is allowed: it is dark on both themes.
        if (lum > 0.4) offenders.push(`${file}: color: ${hex}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the brand fill out of text colour (3.4:1 on dark); text uses --accent-bright', () => {
    const offenders: string[] = [];
    for (const { file, css } of SHEETS) {
      const screen = withoutPrint(withoutComments(css));
      for (const m of screen.matchAll(/(?<![-\w])color:\s*var\(--accent(?:,[^)]*)?\)/g)) offenders.push(`${file}: ${m[0]}`);
    }
    expect(offenders).toEqual([]);
  });

  it('never draws a near-black panel behind theme-coloured text', () => {
    const offenders: string[] = [];
    for (const { file, css } of SHEETS) {
      if (OWN_SURFACE.has(file) || file.endsWith('theme.css')) continue;
      const screen = withoutPrint(withoutComments(css));
      for (const m of screen.matchAll(/(?<![-\w])background(?:-color)?:\s*(#[0-9a-f]{6}|rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\))/gi)) {
        let c: Rgba;
        if (m[1].startsWith('#')) {
          c = parse(m[1], {});
        } else {
          c = { r: Number(m[2]), g: Number(m[3]), b: Number(m[4]), a: Number(m[5]) };
        }
        // Full-screen scrims (backdrop of a dialog) are meant to be dark in both themes.
        const isScrim = c.a < 1 && c.a >= 0.5 && /backdrop|scrim|veil/.test(screen.slice(Math.max(0, m.index - 220), m.index));
        if (c.a >= 0.5 && luminance(c) < 0.12 && !isScrim) offenders.push(`${file}: ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------- focus ring
describe('keyboard focus ring', () => {
  it('ships one zero-specificity baseline ring for every native control and custom tab stop', () => {
    expect(theme).toMatch(/:where\(a\[href\], button, input:not\(\[type="hidden"\]\), select, textarea, summary, \[tabindex\]:not\(\[tabindex="-1"\]\), \[role="button"\], \[role="tab"\]\):focus-visible \{\s*outline: 2px solid var\(--focus-ring\);/);
  });

  it('never removes an outline; the only exception is the chat box, whose wrapper draws the ring', () => {
    const offenders: string[] = [];
    for (const { file, css } of SHEETS) {
      for (const m of withoutComments(css).matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
        if (/(?<![-\w])outline:\s*(none|0)\b/.test(m[2])) offenders.push(`${file}: ${m[1].trim().replace(/\s+/g, ' ')}`);
      }
    }
    expect(offenders).toEqual(['src/lib/styles/components/chat-window.css: .ai-chat-area .chat-form textarea:focus']);
    const chat = read('./components/chat-window.css');
    expect(chat).toMatch(/\.ai-chat-area \.chat-form:focus-within \{[^}]*outline: 2px solid var\(--focus-ring\);/);
  });

  it('draws focus rings at 2px or more, in a token colour', () => {
    const offenders: string[] = [];
    for (const { file, css } of SHEETS) {
      for (const m of withoutPrint(withoutComments(css)).matchAll(/(?<![-\w])outline:\s*([^;}]+)/g)) {
        const width = m[1].match(/(\d+(?:\.\d+)?)px/);
        if (width && Number(width[1]) < 2) offenders.push(`${file}: outline: ${m[1].trim()}`);
        if (/#[0-9a-f]{3,8}\b|rgba?\(/i.test(m[1])) offenders.push(`${file}: outline: ${m[1].trim()}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('gives text fields, selects and the chat box an edge that reaches 3:1', () => {
    for (const selector of ['.form-group input, .form-group select {', '.filter-select {', '.settings-select {']) {
      const rule = theme.slice(theme.indexOf(selector), theme.indexOf('}', theme.indexOf(selector)));
      expect(rule, selector).toContain('border: 1px solid var(--control-border);');
    }
    expect(read('./components/chat-window.css')).toMatch(/\.ai-chat-area \.chat-form \{[^}]*border: 1px solid var\(--control-border\);/);
  });
});

// ---------------------------------------------------------------------------------------------------- keyboard markup

/** Opening tags with these names, with attributes read through {expressions} (so `=>` inside a handler does not end the tag). */
function openTags(text: string, names: string): Array<{ name: string; attrs: string }> {
  const out: Array<{ name: string; attrs: string }> = [];
  const start = new RegExp(`<(${names})(?=[\\s>/])`, 'g');
  for (let m = start.exec(text); m; m = start.exec(text)) {
    let depth = 0;
    let quote = '';
    let i = m.index + m[0].length;
    for (; i < text.length; i += 1) {
      const c = text[i];
      if (quote) {
        if (c === quote && depth === 0) quote = '';
        continue;
      }
      if (depth === 0 && (c === '"' || c === "'")) quote = c;
      else if (c === '{') depth += 1;
      else if (c === '}') depth -= 1;
      else if (c === '>' && depth === 0) break;
    }
    out.push({ name: m[1], attrs: text.slice(m.index + m[0].length, i) });
  }
  return out;
}

const svelteFiles = walk('src/', ['.svelte']).map((file) => ({ file, text: readFileSync(new URL(file, root), 'utf8') }));

describe('custom controls are reachable from the keyboard', () => {
  it('every clickable table row can take focus and answers Enter and Space', () => {
    const offenders: string[] = [];
    for (const { file, text } of svelteFiles) {
      for (const tag of openTags(text, 'tr')) {
        if (!/onclick=/.test(tag.attrs)) continue;
        if (!/tabindex="0"/.test(tag.attrs) || !/onkeydown=\{activateOnKey\(/.test(tag.attrs)) offenders.push(`${file}: <tr ${tag.attrs.replace(/\s+/g, ' ').slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('every static element with a click handler is a presentation backdrop or has a key handler and tab stop', () => {
    const offenders: string[] = [];
    for (const { file, text } of svelteFiles) {
      for (const tag of openTags(text, 'div|span|li|p|section|article|td')) {
        const attrs = tag.attrs;
        if (!/\bonclick=/.test(attrs)) continue;
        if (/role="presentation"/.test(attrs)) continue; // backdrop or event-bubbling wrapper
        if (/tabindex=/.test(attrs) && /onkey(down|up)=/.test(attrs)) continue;
        if (/role="(dialog|alertdialog)"/.test(attrs)) continue; // modal surface; modalFocus or its own handler owns the keys
        // The tooltip panel only stops clicks from reaching the host; its trigger is the focus stop.
        if (file.endsWith('common/Tooltip.svelte')) continue;
        // ResearchJobCard is not imported anywhere (dead code) and keeps its own svelte-ignore.
        if (file.endsWith('ResearchJobCard.svelte')) continue;
        offenders.push(`${file}: <${tag.name} ${attrs.replace(/\s+/g, ' ').slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('plain-text tooltip triggers are press-to-explain buttons with a focus stop', () => {
    const tooltip = read('../components/common/Tooltip.svelte');
    const trigger = tooltip.slice(tooltip.indexOf('<span\n      class={`tooltip-trigger'), tooltip.indexOf('{@render children()}', tooltip.indexOf('tooltip-trigger')));
    expect(trigger).toContain('role="button"');
    expect(trigger).toContain('tabindex="0"');
    expect(trigger).toContain('aria-expanded={isOpen}');
    expect(trigger).toContain('onkeydown={handleTriggerKeydown}');
    expect(tooltip).toContain("if (event.key !== 'Enter' && event.key !== ' ') return;");
  });

  it('icon-only close buttons carry an accessible name', () => {
    const offenders: string[] = [];
    for (const { file, text } of svelteFiles) {
      for (const m of text.matchAll(/<button\b((?:[^>{]|\{(?:[^{}]|\{[^{}]*\})*\})*)>\s*(?:&times;|&#215;|×|✕)\s*<\/button>/g)) {
        if (!/aria-label=/.test(m[1])) offenders.push(`${file}: ${m[0].replace(/\s+/g, ' ').slice(0, 100)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('every aria-modal dialog that is not a native <dialog> moves focus in, traps Tab and gives focus back', () => {
    const chat = read('../components/ai/ChatModals.svelte');
    expect(chat.match(/role="dialog"/g)?.length).toBe(2);
    expect(chat.match(/aria-modal="true"/g)?.length).toBe(2);
    expect(chat.match(/aria-labelledby="(prompt-inspector-title|export-format-title)"/g)?.length).toBe(2);
    expect(chat.match(/\{@attach modalFocus\(\{ onEscape:/g)?.length).toBe(2);
    expect(chat).not.toMatch(/<div class="modal-content[^>]*role="presentation"/);

    const global = read('../components/common/GlobalDialogs.svelte');
    expect(global).toContain("import { trapTab } from '../../utils/modalFocus';");
    expect(global).toContain('trapTab(event, event.currentTarget);');
    expect(global).toContain('returnFocusEl.focus()');

    const util = read('../utils/modalFocus.ts');
    expect(util).toContain("event.key === 'Escape' && options.onEscape");
    expect(util).toContain('opener.focus()');
  });

  it('no element uses a positive tabindex (tab order follows the page)', () => {
    const offenders = svelteFiles.filter(({ text }) => /tabindex=["{]?\s*[1-9]/.test(text)).map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it('the two-tab Explore browser uses a roving tab stop and arrow keys, like the other tab lists', () => {
    const panel = read('../components/search/VariantSearchPanel.svelte');
    expect(panel).toContain('function onSubTabKeydown(event: KeyboardEvent)');
    expect(panel.match(/tabindex=\{activeSubTab === "(genotypes|reference)" \? 0 : -1\}/g)?.length).toBe(2);
    expect(panel).toContain('aria-controls="vb-panel-genotypes"');
    expect(panel).toContain('id="vb-panel-reference"');
  });
});

describe('helpers', () => {
  it('wraps Tab inside a dialog and lets the browser handle every other move', () => {
    expect(nextTrapIndex(3, 2, false)).toBe(0);
    expect(nextTrapIndex(3, 0, true)).toBe(2);
    expect(nextTrapIndex(3, 1, false)).toBeNull();
    expect(nextTrapIndex(3, 1, true)).toBeNull();
    expect(nextTrapIndex(3, -1, false)).toBe(0);
    expect(nextTrapIndex(3, -1, true)).toBe(2);
    expect(nextTrapIndex(0, -1, false)).toBeNull();
  });

  it('activates on Enter and Space, but only for the element itself', () => {
    expect(isActivationKey('Enter')).toBe(true);
    expect(isActivationKey(' ')).toBe(true);
    expect(isActivationKey('a')).toBe(false);
    let calls = 0;
    const row = {};
    const handler = activateOnKey(() => { calls += 1; });
    const make = (key: string, target: object) => ({ key, target, currentTarget: row, preventDefault() { /* noop */ } }) as unknown as KeyboardEvent;
    handler(make('Enter', row));
    handler(make(' ', row));
    handler(make('x', row));
    handler(make('Enter', {})); // bubbled up from a control inside the row
    expect(calls).toBe(2);
  });
});

// ---------------------------------------------------------------------------------------------------- print
describe('print palette', () => {
  const lightTokens = lightOnly;
  const printStart = theme.indexOf('@media print {');
  const paletteStart = theme.indexOf('--bg-primary: #ffffff', printStart);
  const palette = tokens(theme.slice(printStart, theme.indexOf('}', paletteStart)));

  it('repeats every text token the light theme defines, so a page printed from dark is never a pale pastel on white', () => {
    const wanted = Object.keys(lightTokens).filter(
      (name) =>
        // Tooltips are hidden on paper; --action-accent-text is white on the brand fill in every theme.
        (name.endsWith('-text') && !name.startsWith('--tooltip') && !name.startsWith('--action-accent')) ||
        ['--danger', '--success', '--warning', '--text-on-accent', '--report-severity-glyph-text'].includes(name),
    );
    const missing = wanted.filter((name) => !(name in palette));
    expect(missing).toEqual([]);
  });

  it('hides the reference-data strip and dialog scrims on paper', () => {
    const hidden = theme.slice(theme.indexOf('.sidebar-region,\n  .sidebar-slot,'), theme.indexOf('display: none !important;', theme.indexOf('.sidebar-region,\n  .sidebar-slot,')));
    for (const selector of ['.no-print', '.tooltip-panel', '.catalog-strip', '.modal-backdrop']) expect(hidden).toContain(selector);
  });

  it('prints every printed text token at 4.5:1 or better on white', () => {
    const white: Rgba = { r: 255, g: 255, b: 255, a: 1 };
    const failures: string[] = [];
    for (const [name, value] of Object.entries(palette)) {
      if (name.includes('glyph')) continue; // white icon on a coloured fill, not text on paper
      if (!name.endsWith('-text') && !['--danger', '--success', '--warning', '--text-muted', '--text-secondary'].includes(name)) continue;
      const r = ratio(over(parse(value, palette), white), white);
      if (r < 4.5) failures.push(`${name}: ${r.toFixed(2)}`);
    }
    expect(failures).toEqual([]);
  });
});
