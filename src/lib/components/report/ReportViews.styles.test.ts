import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REPORT_VIEWS } from '../../utils/reportViews';

// The Report tab is four short views behind one bar, not one long page.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const panel = read('./DashboardSummaryPanel.svelte');
const pane = read('./ReportViewPane.svelte');
const chapter = read('./ReportChapter.svelte');
const view = read('./ReportView.svelte');
const bar = read('../common/ViewBar.svelte');
const barCss = read('../../styles/components/view-bar.css');
const css = read('../../styles/components/report-views.css');

describe('report views', () => {
  it('shows every view once, in order, behind one labelled bar that holds the save and share actions', () => {
    const at = REPORT_VIEWS.map(({ id }) => panel.indexOf(`<ReportViewPane view="${id}"`));
    expect(at.every((index) => index > panel.indexOf('<ViewBar label="Report views"'))).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(panel).toContain('tools={actions}');
    expect(view.indexOf('<ReportExportActions')).toBeGreaterThan(view.indexOf('{#snippet actions()}'));
  });

  it('is a navigation with a current page, never a second tablist', () => {
    expect(bar).toContain('<nav class="view-bar-views" aria-label={label}>');
    expect(bar).toContain("aria-current={active === view.id ? 'page' : undefined}");
    expect(bar).toContain('class="view-bar no-print"');
    expect(bar).not.toMatch(/role="tab/);
  });

  it('builds a view when it is first shown or printed, then keeps it hidden so nothing opened is lost', () => {
    expect(pane).toContain('if (active || printBuild.requested) built = true;');
    expect(pane).toContain('hidden={!active}');
    expect(pane).not.toMatch(/built = false/);
    expect(chapter).toContain('printBuild.requested');
  });

  it('shows the view that holds a target before scrolling to it', () => {
    const jump = panel.slice(panel.indexOf('async function jumpToSummaryTarget'), panel.indexOf('const hairSourceRecords'));
    const order = ['onShowView(viewForTarget(domId));', 'await tick();', 'scrollIntoView'].map((part) => jump.indexOf(part));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(view).toContain('showView(viewForChapter(id));');
  });

  it('keeps one sticky strip in a wide window, none in a narrow one, and prints every view', () => {
    const narrow = css.slice(css.indexOf('@media (max-width: 900px)'), css.indexOf('@media print'));
    expect(css.match(/position: sticky;/g)).toHaveLength(1);
    expect(narrow).toContain('position: static;');
    expect(css.slice(css.indexOf('@media print'))).toMatch(/\.report-view\[hidden\] \{\s*display: block !important;/);
    expect(css).toMatch(/\[data-report-view='overview'\] \{\s*break-after: page;/);
    for (const sheet of [css, barCss]) expect(sheet).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});
