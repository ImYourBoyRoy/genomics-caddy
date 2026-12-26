import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('skip link', () => {
  const page = read('../../routes/+page.svelte');
  const css = read('./page-frame.css');

  it('is the first element before the app shell and targets the main area', () => {
    expect(page.indexOf('class="skip-link')).toBeGreaterThan(-1);
    expect(page.indexOf('class="skip-link')).toBeLessThan(page.indexOf('<AppShell>'));
    expect(page).toContain('href="#main-content"');
    expect(page).toMatch(/<main class="main-content" id="main-content" tabindex="-1">/);
  });

  it('moves focus instead of changing the route', () => {
    expect(page).toMatch(/event\.preventDefault\(\);[\s\S]{0,80}skipToResults\(\)/);
    expect(page).toContain('import { skipToResults } from "#lib/utils/skipToResults.js"');
    expect(read('../utils/skipToResults.ts')).toContain("getElementById(SKIP_TARGET_ID)");
  });

  it('lands on a heading and never adds a tab stop of its own', () => {
    const util = read('../utils/skipToResults.ts');
    expect(util).toContain("'.tab-content > :not([hidden]) :is(h1, h2, h3, h4)'");
    expect(util).toContain("setAttribute('tabindex', '-1')");
    expect(util).not.toMatch(/tabindex['"], ?['"]0/);
    // The main area stays the fallback target and keeps its programmatic-only focus.
    expect(page).toMatch(/<main class="main-content" id="main-content" tabindex="-1">/);
    expect(css).toMatch(/\.main-content:focus-visible \{[^}]*outline: 2px solid var\(--focus-ring\)/);
  });

  it('sits in the main area, never over the sidebar title or profile list', () => {
    const block = css.slice(css.indexOf('.skip-link {'), css.indexOf('.skip-link:focus-visible'));
    expect(block).toContain('left: calc(var(--nav-rail-width) + var(--sidebar-width) + var(--ds-s-4))');
    expect(block).not.toMatch(/left: var\(--ds-s-2\)/);
    // With the sidebar off-screen (900px or less) it moves to the window edge.
    expect(css).toMatch(/@media \(max-width: 900px\) \{\s*\.skip-link \{\s*left: var\(--ds-s-4\);/);
  });

  it('has an opaque surface, a visible border and the 2px focus ring', () => {
    const block = css.slice(css.indexOf('.skip-link {'), css.indexOf('.skip-link:focus-visible'));
    expect(block).toContain('background: var(--surface-raised)');
    expect(block).toContain('border: 1px solid var(--control-border)');
    expect(css).toMatch(/\.skip-link:focus-visible \{[^}]*outline: 2px solid var\(--focus-ring\)/);
  });

  it('is hidden until focused and never printed', () => {
    expect(css).toMatch(/\.skip-link \{[^}]*translateY\(-300%\)/);
    expect(css).toMatch(/\.skip-link:focus-visible \{\s*transform: none;/);
    expect(page).toMatch(/class="skip-link no-print"/);
  });

  it('uses tokens and a readable size', () => {
    const block = css.slice(css.indexOf('.skip-link {'), css.indexOf('.skip-link:focus-visible'));
    expect(block).toContain('font-size: var(--ds-fs-small)');
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
