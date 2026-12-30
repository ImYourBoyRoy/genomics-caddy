import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./ReportExportActions.svelte', import.meta.url), 'utf8');
const markup = source.slice(source.indexOf('</script>'), source.indexOf('<style>'));
const styleBlock = source.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
const menuIndex = markup.indexOf('<details class="report-export-more"');

describe('report export actions', () => {
  it('keeps every export reachable and the group labelled', () => {
    expect(markup).toContain('aria-label="Save or share this report"');
    for (const label of [
      'Save personal report',
      'Clinician PDF',
      'Report PDF',
      'AI-ready JSON',
      'AI review bundle',
      'Curated pack JSON',
      'Full catalog associations',
    ]) {
      expect(markup, label).toContain(label);
    }
  });

  it('makes "Save personal report" the one primary button and moves every other export into "Share or export"', () => {
    expect(menuIndex).toBeGreaterThan(-1);
    expect(markup.match(/btn-primary/g)?.length).toBe(1);
    const primary = markup.indexOf('btn-primary');
    expect(markup.slice(primary - 80, primary + 260)).toContain("onExportAudience('personal')");
    expect(primary).toBeLessThan(menuIndex);
    expect(markup).toContain('<summary>Share or export</summary>');
    for (const label of ['Clinician PDF', 'Report PDF', 'AI-ready JSON', 'AI review bundle', 'Curated pack JSON', 'Full catalog associations']) {
      expect(markup.indexOf(label), label).toBeGreaterThan(menuIndex);
    }
    // The old bar is gone: no "Export" heading, no strip, no "More" summary.
    expect(markup).not.toContain('report-export-strip');
    expect(markup).not.toContain('<summary>More</summary>');
    expect(markup).not.toContain('id="report-export-title"');
  });

  it('groups the menu by who the file is for, with technical files last', () => {
    expect(markup).toContain('aria-label="Share or export options, including technical files"');
    const order = ['Full report', 'For your doctor', 'For AI tools', 'Technical files'].map((label) => markup.indexOf(label));
    expect(order.every((index) => index > menuIndex)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(markup.indexOf('Curated pack JSON')).toBeGreaterThan(markup.indexOf('Technical files'));
    expect(markup.indexOf('Clinician PDF')).toBeLessThan(markup.indexOf('For AI tools'));
  });

  it('gives the doctor group exactly one option, the searchable clinician PDF', () => {
    const doctor = markup.slice(markup.indexOf('For your doctor'), markup.indexOf('For AI tools'));
    expect(doctor.match(/<button\b/g)).toHaveLength(1);
    expect(doctor).toContain('runAndClose(onPrintClinician)');
    expect(doctor).toContain('Clinician PDF');
    expect(markup.indexOf('Report PDF')).toBeLessThan(markup.indexOf('For your doctor'));
    expect(markup).not.toContain('Clinician handoff');
    expect(markup).not.toContain("onExportAudience('clinician')");
  });

  it('closes the menu after a choice, on Escape (focus returns to its summary) and on an outside click', () => {
    expect(markup).toContain('bind:this={moreEl}');
    expect(markup).toContain('<svelte:window onkeydown={closeMoreOnEscape} onclick={closeMoreOnOutsideClick} />');
    expect(source).toContain("event.key !== 'Escape'");
    expect(source).toContain("moreEl.querySelector('summary')?.focus();");
    expect(source).toContain('if (moreEl) moreEl.open = false;');
    expect(source).toContain('moreEl.contains(event.target)');
    // Every item in the menu closes it.
    expect(markup.match(/onclick=\{\(\) => runAndClose\(/g)?.length).toBe(6);
  });

  it('says what holds raw genotype calls beside the technical files and in the menu that saves them', () => {
    const technical = markup.match(/<p class="report-export-technical-note">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(technical).toContain('raw genotype calls');
    expect(markup.indexOf('report-export-technical-note')).toBeGreaterThan(markup.indexOf('Technical files'));
    expect(markup.indexOf('report-export-technical-note')).toBeLessThan(markup.indexOf('Curated pack JSON'));
    const menuNote = markup.match(/<p class="report-export-more-note">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(menuNote).toContain('saved on this computer');
    expect(menuNote).toContain('raw genotype calls');
    expect(menuNote).toContain('both PDFs are summaries');
  });

  it('uses the shared type and spacing tokens, has no raw colours and sets no width of its own', () => {
    expect(styleBlock).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    expect(styleBlock).not.toContain('--report-dashboard-surface-width');
    expect(styleBlock).not.toMatch(/font-size:\s*0\.\d+rem/);
    const root = styleBlock.match(/\.report-actions \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(root).not.toMatch(/\n\s*width:/);
    expect(root).not.toContain('margin-inline');
    const save = styleBlock.match(/\.report-save-button \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(save).toContain('font-size: var(--ds-fs-small);');
    expect(save).toContain('min-height: 2.25rem;');
  });

  it('keeps keyboard focus visible on the summary and the items, and anchors the menu inside the window', () => {
    expect(styleBlock).toContain('.report-export-more > summary:focus-visible');
    expect(styleBlock).toContain('.report-export-item:focus-visible');
    expect(styleBlock).toContain('outline: 2px solid var(--focus-ring);');
    const menu = styleBlock.match(/\.report-export-more-menu \{[\s\S]*?\n  \}/)?.[0] ?? '';
    // The actions sit at the right of the view bar, so the menu opens leftwards.
    expect(menu).toContain('right: 0;');
    expect(menu).toContain('max-width: min(22rem, calc(100vw - 2rem));');
    expect(menu).toContain('box-shadow: var(--ds-shadow-card);');
    expect(styleBlock).not.toContain('text-align: right;');
    expect(styleBlock).not.toContain('align-items: flex-end;');
  });
});
