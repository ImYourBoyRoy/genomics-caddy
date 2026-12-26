import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const chapter = readFileSync(new URL('./ReportChapter.svelte', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../styles/components/report-chapters.css', import.meta.url), 'utf8');

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('ReportChapter', () => {
  it('is a real button with aria-expanded and aria-controls inside a heading', () => {
    expect(chapter).toContain('<h2 class="report-chapter-heading">');
    expect(chapter).toContain('type="button"');
    expect(chapter).toContain('aria-expanded={open}');
    expect(chapter).toContain('aria-controls={bodyId}');
    expect(chapter).toContain('aria-describedby={purposeId}');
    expect(chapter).toContain('onclick={() => onToggle(!open)}');
  });

  it('builds a chapter body on first open, then keeps it in the document hidden, so print and anchors never lose content', () => {
    expect(chapter).toContain('<div class="report-chapter-body" id={bodyId} hidden={!open}>');
    expect(chapter).toContain('{#if built}');
    // Once built it is never torn down on close: `built` only ever goes true.
    expect(chapter).toMatch(/\$effect\.pre\(\(\) => \{\s*if \(open \|\| printBuild\.requested\) built = true;\s*\}\);/);
    expect(chapter).not.toMatch(/built = false/);
    expect(chapter).not.toMatch(/\{#if open\}/);
  });

  it('builds every chapter before the browser prints, so Ctrl+P and the menu print the whole report', () => {
    expect(chapter).toContain('printBuild.requested');
    expect(readFileSync(new URL('./ReportView.svelte', import.meta.url), 'utf8')).toMatch(/onbeforeprint=\{[^}]*requestPrintBuild/);
  });

  it('shows the plain purpose sentence under the title even when collapsed', () => {
    expect(chapter).toContain('<p class="report-chapter-purpose" id={purposeId}>{chapter.purpose}</p>');
  });

  it('renders the always-open entry chapter without a toggle', () => {
    const staticBranch = chapter.slice(chapter.indexOf('{:else}'));
    expect(staticBranch).toContain('report-chapter-static');
    expect(staticBranch).not.toContain('<button');
  });
});

describe('report chapter styles', () => {
  it('sets chapter titles, counts and purposes on the shared type scale (no sub-14px reading text)', () => {
    expect(rule('.report-chapter-title')).toContain('font-size: var(--ds-fs-heading);');
    expect(rule('.report-chapter-count')).toContain('font-size: var(--ds-fs-small);');
    expect(rule('.report-chapter-purpose')).toContain('font-size: var(--ds-fs-small);');
    expect(rule('.report-chapter-purpose')).toContain('max-width: var(--ds-measure);');
    expect(css.slice(0, css.indexOf('@media print'))).not.toMatch(/font-size:\s*0\.\d+rem/);
  });

  it('lets long chapter titles wrap beside the count', () => {
    expect(rule('.report-chapter-title')).toContain('min-width: 0;');
    expect(rule('.report-chapter-title')).toContain('overflow-wrap: anywhere;');
    expect(rule('.report-chapter-toggle')).toContain('min-width: 0;');
    expect(rule('.report-chapter-body')).toContain('min-width: 0;');
  });

  it('keeps keyboard focus visible and uses theme tokens only outside print', () => {
    expect(css).toContain('.report-chapter-toggle:focus-visible');
    expect(css).toContain('outline: 2px solid var(--focus-ring);');
    const screenCss = css.slice(0, css.indexOf('@media print'));
    expect(screenCss).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });

  it('only animates the chevron and only without a reduced-motion preference', () => {
    expect(css).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(css.match(/transition:/g)?.length).toBe(1);
  });

  it('shows hidden chapter bodies when printing', () => {
    const printCss = css.slice(css.indexOf('@media print'));
    expect(printCss).toContain('.report-chapter-body[hidden]');
    expect(printCss).toContain('display: flex !important;');
  });

  it('keeps titles with their body when printing', () => {
    const printCss = css.slice(css.indexOf('@media print'));
    expect(printCss).toContain('.report-chapter-heading {');
    expect(printCss).toContain('break-after: avoid;');
  });
});
