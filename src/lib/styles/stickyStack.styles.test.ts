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
const appShell = read('../components/layout/AppShell.svelte');
const helper = read('../utils/stickyHeader.ts');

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

describe('one sticky strip on the other tabs (round 10)', () => {
  // User 2026-12-22: Explore and Plan still stuck the whole profile header plus the tab bar (about 150px at narrow widths).
  const THIN = '@media (max-width: 900px), (max-height: 800px)';
  const thinStart = theme.indexOf(THIN);
  const thin = theme.slice(thinStart, theme.indexOf('\n}\n', theme.indexOf('.main-content {', thinStart)) + 3);

  it('keeps the whole header stuck in a wide, tall window and thins it only in a narrow or short one', () => {
    expect(rule(theme, '.content-header')).toMatch(/position: sticky;\s*top: 0;/);
    expect(thinStart).toBeGreaterThan(-1);
    expect(thin).toMatch(/\.content-header \{\s*top: calc\(-1 \* var\(--header-scroll-away, 0px\)\);\s*\}/);
    // The thin rule comes after the base rule so it wins; with no measurement the variable is 0 and nothing changes.
    expect(thinStart).toBeGreaterThan(theme.indexOf('\n.content-header {'));
  });

  it('leaves exactly one sticky page bar: the header, never a second one beside it', () => {
    expect(theme.match(/position:\s*sticky/g)?.length).toBe(1);
    expect(page).toContain('use:trackStickyHeader={{ scrolls: activeTab === "report", tab: activeTab }}');
    expect(page).toContain('import { trackStickyHeader } from "#lib/utils/stickyHeader.js";');
  });

  it('keeps links, anchors and focus clear of whatever stays stuck, and adds nothing on the Report', () => {
    expect(theme).toMatch(/\n\.main-content \{\s*scroll-padding-top: var\(--page-strip-height, 0px\);\s*\}/);
    expect(thin).toContain('scroll-padding-top: calc(var(--page-strip-height, 0px) - var(--header-scroll-away, 0px));');
    // The Report publishes 0 for both variables: its targets use --report-chapter-scroll-offset instead (no double margin).
    expect(helper).toContain("options.scrolls ? '0px'");
    expect(helper).toContain('if (geometry.scrolls) return 0;');
  });

  it('measures instead of hard-coding the distance, and cleans up after itself', () => {
    expect(helper).toContain("'--header-scroll-away'");
    expect(helper).toContain("'--page-strip-height'");
    expect(helper).toContain('new ResizeObserver(update)');
    expect(helper).toContain("window.addEventListener('resize', update)");
    expect(helper).toContain('removeProperty');
  });

  it('still lets print drop the header', () => {
    expect(printCss).toMatch(/\.content-header,/);
  });
});

describe('"Show data sidebar" in focus mode never covers the page (round 10)', () => {
  // The shared base rule (with .sidebar-focus-toggle) comes first; the placement rule is the last one with this selector.
  const buttonStart = theme.lastIndexOf('\n.focus-restore-toggle {');
  const button = theme.slice(buttonStart, theme.indexOf('\n}', buttonStart) + 2);

  it('is the first control in the main area, labelled, and drops out of print', () => {
    const slot = appShell.slice(appShell.indexOf('<div class="main-slot">'));
    expect(slot.indexOf('focus-restore-toggle')).toBeGreaterThan(-1);
    expect(slot.indexOf('focus-restore-toggle')).toBeLessThan(slot.indexOf('{@render children()}'));
    expect(appShell).toContain('aria-label="Show data sidebar"');
    expect(appShell).toContain('class="focus-restore-toggle no-print"');
    expect(theme.slice(theme.indexOf('@media print'))).toContain('.focus-restore-toggle,');
  });

  it('sits in a 44px target at the corner of a gutter that the scrolling page never enters', () => {
    expect(theme).toMatch(/:root \{\s*--focus-restore-gutter: 3\.25rem;\s*\}/);
    expect(button).toMatch(/top: 0\.25rem;\s*left: 0\.25rem;/);
    expect(button).toContain('min-width: 44px;');
    expect(button).toContain('min-height: 44px;');
    // 0.25rem + 2.75rem = 3rem, inside the 3.25rem gutter (wide) or band (narrow, see layoutOverflow test).
    expect(theme).toMatch(
      /@media screen and \(min-width: 901px\) \{\s*\.app-layout\.focus-mode \.main-slot \{\s*box-sizing: border-box;\s*padding-left: var\(--focus-restore-gutter\);/,
    );
  });

  it('has a visible focus ring and no floating shadow', () => {
    expect(rule(theme, '.focus-restore-toggle:focus-visible')).toContain('outline: 2px solid var(--focus-ring);');
    expect(button).toContain('box-shadow: none;');
  });

  it('keeps the gutter out of print', () => {
    // The gutter is a screen-only rule, and the print sheet also zeroes the padding of .main-slot.
    expect(theme).toContain('@media screen and (min-width: 901px)');
    expect(theme.slice(theme.lastIndexOf('.main-slot {'))).toMatch(/\.main-slot \{[^}]*padding: 0;/);
  });
});
