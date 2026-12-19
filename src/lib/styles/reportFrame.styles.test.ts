import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const reportFiles: Record<string, string> = {
  'ReportHeader.svelte': read('../components/report/ReportHeader.svelte'),
  'ReportExportActions.svelte': read('../components/report/ReportExportActions.svelte'),
  'DashboardSummaryPanel.svelte': read('../components/report/DashboardSummaryPanel.svelte'),
  'report-chapters.css': read('./components/report-chapters.css'),
  'finding-rows.css': read('./components/finding-rows.css'),
  'report-summary.css': read('./components/report-summary.css'),
  'report-summary-lists.css': read('./components/report-summary-lists.css'),
};
const theme = read('./theme.css');
const chapters = reportFiles['report-chapters.css'];

describe('Report top: shared page frame', () => {
  it('no report file sets its own page-level width from the old 80rem report token', () => {
    for (const [name, source] of Object.entries(reportFiles)) {
      expect(source, name).not.toContain('--report-dashboard-surface-width');
    }
    // theme.css keeps the token defined only for the Plan view; no report rule reads it any more.
    const uses = theme.match(/var\(--report-dashboard-surface-width\)/g) ?? [];
    expect(uses.length).toBe(0);
  });

  it('report blocks are not centred with their own auto margins or a fixed ch/rem page cap', () => {
    for (const name of ['ReportHeader.svelte', 'ReportExportActions.svelte', 'report-chapters.css']) {
      const source = reportFiles[name];
      expect(source, name).not.toMatch(/margin-inline: auto;/);
    }
    const nav = chapters.slice(chapters.indexOf('.report-chapter-nav {'), chapters.indexOf('\n}', chapters.indexOf('.report-chapter-nav {')));
    expect(nav).not.toMatch(/\n\s*(?:width|max-width): (?!100%)/);
  });

  it('keeps one copy of the overview tile and export bar rules, in their components', () => {
    for (const selector of [
      '.main-content .report-stat',
      '.main-content .simple-report-overview',
      '.main-content .overview-coverage',
      '.main-content .report-export-primary',
      '.main-content .report-export-more',
    ]) {
      expect(theme, selector).not.toContain(selector);
    }
  });

  it('keeps the "Jump to" links in one row that scrolls inside the frame (the scroller, not the page, overflows)', () => {
    const scroller = chapters.slice(chapters.indexOf('.report-chapter-nav-scroller {'), chapters.indexOf('\n}', chapters.indexOf('.report-chapter-nav-scroller {')));
    expect(scroller).toContain('overflow-x: auto;');
    expect(scroller).toContain('min-width: 0;');
    const list = chapters.slice(chapters.indexOf('.report-chapter-nav-list {'), chapters.indexOf('\n}', chapters.indexOf('.report-chapter-nav-list {')));
    expect(list).toContain('flex-wrap: nowrap;');
    expect(list).not.toMatch(/overflow(?:-x)?:/);
  });
});
