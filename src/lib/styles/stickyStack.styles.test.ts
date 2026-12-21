import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Guard for the lighter sticky stack (round 9, user 2026-12-21: at 900x1000 the profile header, the tab bar and the "Jump to" bar
took about 200px). On the Report tab ONE thin strip stays stuck, the "Jump to" row; the profile header scrolls away. Every anchor
scrolls clear of that strip through one variable, and the floating Data controls button has its own band.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const theme = read('./theme.css');
const chapters = read('./components/report-chapters.css');
const printCss = read('./print.css');
const page = read('../../routes/+page.svelte');
const nav = read('../components/report/ReportChapterNav.svelte');
const panel = read('../components/report/DashboardSummaryPanel.svelte');
const sectionCard = read('../components/report/SectionCard.svelte');

const OFFSET = 'var(--report-chapter-scroll-offset, 7.5rem)';

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('one sticky strip on the Report tab', () => {
  it('lets the profile header scroll away on the Report tab only', () => {
    expect(page).toContain('class:content-header-scrolls={activeTab === "report"}');
    expect(rule(theme, '.content-header.content-header-scrolls')).toContain('position: static;');
    // Other tabs keep the sticky header the audit and the chapter bar already know.
    expect(rule(theme, '.content-header')).toContain('position: sticky;');
  });

  it('sticks the "Jump to" row at the top and adds the header height only when the header is sticky', () => {
    expect(rule(chapters, '.report-chapter-nav')).toMatch(/position: sticky;\s*top: 0;/);
    expect(nav).toContain("['sticky', 'fixed'].includes(getComputedStyle(header).position)");
    expect(nav).toContain('headerIsSticky');
    expect(nav).toContain('--report-chapter-scroll-offset');
  });

  it('leaves no other sticky bar in the report sheets or the report components', () => {
    const screenChapters = chapters.slice(0, chapters.indexOf('@media print'));
    expect(screenChapters.match(/position:\s*sticky/g)?.length).toBe(1);
    const dir = new URL('../components/report/', import.meta.url).pathname;
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.svelte'))) {
      const source = readFileSync(`${dir}${file}`, 'utf8');
      expect(source.includes('position: sticky'), `${file} must not add a second sticky bar`).toBe(false);
    }
  });

  it('keeps every link in the strip a real button, so the keyboard reaches all of them', () => {
    expect(nav).toContain('<button\n            type="button"\n            class="report-chapter-chip"');
    expect(nav).not.toContain('tabindex="-1"');
    expect(chapters).toContain('.report-chapter-chip:focus-visible');
  });

  it('makes the strip thinner in a narrow or a short window, never below a comfortable 36px target', () => {
    expect(rule(chapters, '.report-chapter-nav')).toContain('--report-nav-height: 2.75rem;');
    expect(chapters).toMatch(/@media \(max-width: 900px\) \{\s*\.report-chapter-nav \{\s*--report-nav-height: 2\.5rem;/);
    expect(chapters).toMatch(/@media \(max-height: 800px\) \{\s*\.report-chapter-nav \{\s*--report-nav-height: 2\.25rem;/);
    // The short-window rule comes last so it wins when both apply.
    expect(chapters.indexOf('(max-height: 800px)')).toBeGreaterThan(chapters.indexOf('(max-width: 900px)'));
    expect(chapters).toContain('min-height: var(--report-nav-height);');
  });
});

describe('anchors clear the strip', () => {
  it('uses one variable for every scroll margin on the Report', () => {
    expect(chapters).toMatch(/\.report-chapter-body \[id\],\s*\.dashboard-v2 \[id\],\s*\.dashboard-v2 \.quick-finding-filters \{\s*scroll-margin-top: var\(--report-chapter-scroll-offset, 7\.5rem\);/);
    expect(rule(chapters, '.report-chapter')).toContain(`scroll-margin-top: ${OFFSET};`);
    expect(rule(theme, '.main-content .dashboard-v2 .guidance-group')).toContain(`scroll-margin-top: ${OFFSET};`);
    expect(rule(theme, '.main-content .dashboard-v2 #lab-followups-card')).toContain(`scroll-margin-top: ${OFFSET};`);
    expect(panel).toContain(`scroll-margin-top: ${OFFSET};`);
    expect(sectionCard).toContain(`scroll-margin-top: ${OFFSET};`);
  });

  it('has no hard-coded scroll margin left from the old three-bar stack', () => {
    for (const [name, css] of [['panel', panel], ['section card', sectionCard], ['report chapters', chapters]] as const) {
      expect(css.match(/scroll-margin-top:\s+(?!var\()[^;]+;/g), `${name} has a literal scroll margin`).toBeNull();
    }
    const dashboardRules = theme.slice(theme.indexOf('.main-content .dashboard-v2 {'));
    expect(dashboardRules.match(/scroll-margin-top:\s+(?!var\()[^;]+;/g)).toBeNull();
  });
});

describe('print drops the sticky bars', () => {
  it('hides the header and the strip and keeps the page flush', () => {
    expect(printCss).toMatch(/\.content-header,/);
    expect(printCss).toContain('display: none !important;');
    const printTail = chapters.slice(chapters.indexOf('@media print'));
    expect(printTail).toMatch(/\.report-chapter-nav,\s*\.report-chapter-expand-all \{\s*display: none !important;\s*position: static;/);
    expect(theme.slice(theme.lastIndexOf('.main-slot {'))).toMatch(/\.main-slot \{[^}]*padding: 0;/);
  });
});
