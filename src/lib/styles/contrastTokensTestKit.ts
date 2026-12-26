import { readFileSync } from 'node:fs';

/*
Shared, pure colour maths for the static contrast tests (a11yRound10 and contrastPairs). It reads the colour tokens of the
dark theme (:root), the light theme and the system-light branch from theme.css, resolves var() chains, composites
translucent colours over a stack of surfaces and returns WCAG 2.x contrast ratios. Hex and rgb()/rgba() only: color-mix()
and other functions are not used by theme tokens, and parse() throws on them so a new kind of value cannot slip past.
Test-only: nothing in the app imports this file.
*/

export const theme = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');

export type Tokens = Record<string, string>;
export interface Rgba { r: number; g: number; b: number; a: number }

export function block(css: string, start: string): string {
  const open = css.indexOf('{', css.indexOf(start));
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`unterminated block: ${start}`);
}
export const tokens = (text: string): Tokens => {
  const out: Tokens = {};
  for (const m of text.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
};
export const dark = tokens(block(theme, ':root {'));
export const lightOnly = tokens(block(theme, ':root[data-theme="light"] {'));
const systemBlock = block(theme, '@media (prefers-color-scheme: light) {');
export const systemOnly = tokens(systemBlock.slice(0, systemBlock.indexOf('}')));
export const THEMES: Record<string, Tokens> = {
  dark,
  light: { ...dark, ...lightOnly },
  'system-light': { ...dark, ...systemOnly },
};

export function parse(value: string, th: Tokens): Rgba {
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
export const over = (top: Rgba, under: Rgba): Rgba => ({
  r: top.r * top.a + under.r * (1 - top.a),
  g: top.g * top.a + under.g * (1 - top.a),
  b: top.b * top.a + under.b * (1 - top.a),
  a: 1,
});
export const channel = (c: number): number => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const luminance = (c: Rgba): number => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
export function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Contrast of a token over a stack of background tokens (bottom first, over white). */
export function contrast(th: Tokens, fg: string, stack: string[]): number {
  const base = stack.reduce<Rgba>((under, name) => over(parse(`var(--${name})`, th), under), { r: 255, g: 255, b: 255, a: 1 });
  return ratio(over(parse(`var(--${fg})`, th), base), base);
}

