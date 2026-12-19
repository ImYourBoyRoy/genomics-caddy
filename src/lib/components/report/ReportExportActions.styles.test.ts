import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./ReportExportActions.svelte', import.meta.url), 'utf8');
const markup = source.slice(0, source.indexOf('<style>'));
const styleBlock = source.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
const moreIndex = markup.indexOf('<details class="report-export-more"');

describe('report export actions', () => {
  it('keeps every export reachable and the strip labelled', () => {
    expect(markup).toContain('aria-labelledby="report-export-title"');
    for (const label of [
      'Personal report',
      'Clinician PDF',
      'Report PDF',
      'Clinician handoff',
      'AI-ready JSON',
      'AI review bundle',
      'Curated pack JSON',
      'Full catalog associations',
    ]) {
      expect(markup, label).toContain(label);
    }
  });

  it('makes the Personal report the one primary button, then Clinician PDF and Report PDF, all before More', () => {
    expect(moreIndex).toBeGreaterThan(-1);
    const personal = markup.indexOf('Personal report');
    const clinicianPdf = markup.indexOf('Clinician PDF');
    const reportPdf = markup.indexOf('Report PDF');
    expect(personal).toBeGreaterThan(-1);
    expect(personal).toBeLessThan(clinicianPdf);
    expect(clinicianPdf).toBeLessThan(reportPdf);
    expect(reportPdf).toBeLessThan(moreIndex);
    expect(markup.match(/btn-primary/g)?.length).toBe(1);
    expect(markup.slice(markup.indexOf('btn-primary') - 60, markup.indexOf('btn-primary') + 220)).toContain("onExportAudience('personal')");
  });

  it('keeps the technical and hand-off exports behind More, in a labelled group', () => {
    expect(markup).toContain('<summary>More</summary>');
    for (const label of ['Clinician handoff', 'AI-ready JSON', 'AI review bundle', 'Curated pack JSON', 'Full catalog associations']) {
      expect(markup.indexOf(label), label).toBeGreaterThan(moreIndex);
    }
    expect(markup).toContain('aria-label="More exports, including technical files"');
  });

  it('closes the More menu after a choice and on Escape, returning focus to its summary', () => {
    expect(markup).toContain('bind:this={moreEl}');
    expect(markup).toContain('<svelte:window onkeydown={closeMoreOnEscape} />');
    expect(source).toContain("event.key !== 'Escape'");
    expect(source).toContain("moreEl.querySelector('summary')?.focus();");
    expect(source).toContain('if (moreEl) moreEl.open = false;');
  });

  it('keeps the privacy line visible beside the exports and again beside the technical ones', () => {
    const note = markup.match(/<p class="report-export-note">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(note).toContain('Local-only');
    expect(note).toContain('raw genotype calls');
    expect(markup.indexOf('report-export-note')).toBeGreaterThan(moreIndex);
    const menuNote = markup.match(/<p class="report-export-more-note">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(menuNote).toContain('raw genotype calls');
    // The note is a calm helper line: it is not hidden, and it carries no alarm color.
    expect(styleBlock).not.toMatch(/\.report-export-note \{[^}]*(?:display: none|status-danger|status-warning)/);
  });

  it('has no width of its own (the shared page frame sets it) and no raw colors', () => {
    expect(styleBlock).not.toContain('--report-dashboard-surface-width');
    const strip = styleBlock.match(/\.report-export-strip \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(strip).not.toMatch(/\n\s*width:/);
    expect(strip).not.toContain('margin-inline');
    expect(strip).toContain('margin: 0.5rem 0 0.6rem;');
    expect(strip).toContain('box-sizing: border-box;');
    expect(styleBlock).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it('keeps keyboard focus visible on the More summary and anchors the menu inside the window', () => {
    expect(styleBlock).toContain('.report-export-more > summary:focus-visible');
    expect(styleBlock).toContain('outline: 2px solid var(--focus-ring);');
    const menu = styleBlock.match(/\.report-export-more-menu \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(menu).toContain('left: 0;');
    expect(menu).toContain('max-width: min(20rem, calc(100vw - 2rem));');
  });
});
