import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const theme = read('./theme.css');
const discoveryCss = read('./components/discovery-panel.css');
const browserCss = read('./components/variant-browser.css');
const planCss = read('./components/plan-view.css');

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  const end = css.indexOf('\n}', start);
  return css.slice(start, end + 2);
}

describe('Explore panels fit the main column (visual audit 2026-12-18)', () => {
  // The app has no global border-box reset, so width: 100% plus padding and a border made both
  // panels 48px wider than .tab-content (1256px in a 1208px column at a 1600px window).
  it('sizes the Discovery panel with border-box so 100% includes padding and border', () => {
    const panel = rule(discoveryCss, '.discovery-panel');
    expect(panel).toContain('width: 100%;');
    expect(panel).toContain('box-sizing: border-box;');
    expect(panel).toContain('min-width: 0;');
  });

  it('sizes the Raw Browser with border-box so 100% includes padding and border', () => {
    const panel = rule(browserCss, '.variant-browser');
    expect(panel).toContain('width: 100%;');
    expect(panel).toContain('box-sizing: border-box;');
    expect(panel).toContain('min-width: 0;');
  });
});

describe('Plan rows wrap on narrow windows (visual audit 2026-12-18)', () => {
  it('lets every plan container shrink below its content', () => {
    for (const selector of ['.plan-view', '.plan-section', '.plan-items', '.plan-item']) {
      expect(rule(planCss, selector), selector).toContain('min-width: 0;');
    }
  });

  it('wraps long unbroken detail and meta tokens instead of widening the row', () => {
    expect(rule(planCss, '.plan-item-detail')).toContain('overflow-wrap: anywhere;');
    expect(rule(planCss, '.plan-item-meta > span')).toContain('overflow-wrap: anywhere;');
    expect(rule(planCss, '.plan-item-text')).toContain('overflow-wrap: anywhere;');
  });

  it('lets the section header wrap its action button under the title', () => {
    expect(rule(planCss, '.plan-section-head')).toContain('flex-wrap: wrap;');
  });

  it('stacks rows and lets the proof link wrap at 720px and below', () => {
    const narrow = planCss.slice(planCss.indexOf('@media (max-width: 720px)'));
    expect(narrow).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(narrow).toMatch(/\.plan-proof-link \{[^}]*white-space: normal;/);
    expect(narrow).toMatch(/\.plan-proof-link \{[^}]*justify-self: start;/);
  });
});

describe('Data controls button never covers the first content block (visual audit 2026-12-18, band 2026-12-21)', () => {
  const narrowStart = theme.indexOf('/* ===== Responsive Sidebar ===== */');
  const narrowEnd = theme.indexOf('/* ===== View Mode Buttons ===== */');
  const narrow = theme.slice(narrowStart, narrowEnd);

  it('keeps the floating toggle at the top right with a 44px target and a 14px label', () => {
    expect(narrow).toMatch(/\.mobile-sidebar-toggle \{[^}]*top: 0\.25rem;[^}]*right: 0\.75rem;[^}]*min-height: 44px;/);
    expect(narrow).toMatch(/\.mobile-sidebar-toggle \{[^}]*font-size: var\(--ds-fs-small\);/);
  });

  it('reserves a band for it above the scrolling page, in the same media query that shows it', () => {
    expect(narrowStart).toBeGreaterThan(-1);
    expect(narrow).toContain('@media (max-width: 900px)');
    expect(narrow).toContain('--data-toggle-band: 3.25rem;');
    // 0.25rem top offset + 44px (2.75rem) button = 3rem; the 3.25rem band leaves a 0.25rem gap.
    expect(narrow).toMatch(/\.main-slot \{[^}]*padding-top: var\(--data-toggle-band\);/);
  });

  it('clips the outer frame instead of hiding it, so a Jump link cannot scroll the band away', () => {
    const rule = theme.match(/\n\.main-slot \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('overflow: hidden;');
    expect(rule).toContain('overflow: clip;');
    expect(rule.indexOf('overflow: clip;')).toBeGreaterThan(rule.indexOf('overflow: hidden;'));
  });

  it('starts the scrolling page flush under the band (nothing stuck can slide under the button)', () => {
    const reserve = narrow.match(/\.main-content,\s*\.app-layout\.focus-mode \.main-content \{[^}]*\}/)?.[0] ?? '';
    expect(reserve).toContain('padding-top: 0;');
    expect(reserve).not.toContain('3.75rem');
  });

  it('wins over the 720px shorthand padding and the focus-mode padding by source order', () => {
    const shorthand = theme.indexOf('padding: 16px;');
    const reserve = theme.indexOf('.app-layout.focus-mode .main-content {', narrowStart);
    const focusMode = theme.indexOf('.app-layout.focus-mode .main-content {');
    expect(shorthand).toBeGreaterThan(-1);
    expect(reserve).toBeGreaterThan(shorthand);
    expect(reserve).toBeGreaterThan(focusMode);
  });

  it('drops the band when printing', () => {
    const print = theme.slice(theme.lastIndexOf('.main-slot {'));
    expect(print).toMatch(/\.main-slot \{[^}]*padding: 0;/);
  });
});
