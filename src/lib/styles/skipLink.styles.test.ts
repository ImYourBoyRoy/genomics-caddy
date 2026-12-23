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
    expect(page).toMatch(/event\.preventDefault\(\);[\s\S]{0,80}getElementById\("main-content"\)\?\.focus\(\)/);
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
