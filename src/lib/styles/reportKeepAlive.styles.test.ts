import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/*
Coming back to the Report from another tab used to rebuild every marker card (seconds on a full report). The page keeps
the Report mounted but hidden after the first visit. These checks pin the pieces that make that safe.
*/
describe('Report stays mounted while another tab is open', () => {
  const page = read('../../routes/+page.svelte');

  it('wraps the report in a container that is hidden, not removed, when another tab is active', () => {
    expect(page).toContain('{#if activeTab === "report" || reportKept}');
    expect(page).toContain('<div class="report-keepalive" hidden={activeTab !== "report"}>');
    // Every other tab still mounts only while it is the active one.
    expect(page).toContain('{#if activeTab === "plan"}');
    expect(page).toContain('{:else if activeTab === "context"}');
  });

  it('keeps it only after the report was opened, and drops it when the report or profile changes elsewhere', () => {
    expect(page).toMatch(/if \(activeTab === "report"\) reportKept = true;/);
    expect(page).toMatch(/void generatedReport;[\s\S]{0,80}void selectedSample\?\.id;[\s\S]{0,120}if \(activeTab !== "report"\) reportKept = false;/);
  });

  it('is not a tab stop or a skip target while hidden', () => {
    // `hidden` is display: none, which removes the subtree from the tab order and the accessibility tree.
    expect(page).not.toMatch(/report-keepalive[^>]*display:/);
    expect(read('../utils/skipToResults.ts')).toContain(':not([hidden])');
  });
});
