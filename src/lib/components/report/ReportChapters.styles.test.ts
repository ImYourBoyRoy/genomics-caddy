import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const chapter = readFileSync(new URL('./ReportChapter.svelte', import.meta.url), 'utf8');
const nav = readFileSync(new URL('./ReportChapterNav.svelte', import.meta.url), 'utf8');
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

  it('keeps the body in the document and hides it, so print and anchors never lose content', () => {
    expect(chapter).toContain('<div class="report-chapter-body" id={bodyId} hidden={!open}>');
    expect(chapter).not.toMatch(/\{#if open\}/);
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

describe('ReportChapterNav', () => {
  it('is a labelled, print-hidden navigation of real buttons with a current marker', () => {
    expect(nav).toContain('<nav class="report-chapter-nav no-print" aria-label="Report chapters"');
    expect(nav).toContain("aria-current={activeId === chapter.id ? 'location' : undefined}");
    expect(nav).toContain('class="report-chapter-chip"');
    expect(nav).toContain('class="report-chapter-chip-count"');
    expect(nav).toContain("'Collapse all chapters' : 'Expand all chapters'");
  });

  it('measures the app header instead of hard-coding the sticky offset', () => {
    expect(nav).toContain("document.querySelector<HTMLElement>('.content-header')");
    expect(nav).toContain('nav.style.top =');
    expect(nav).toContain('--report-chapter-scroll-offset');
  });
});

describe('report chapter styles', () => {
  it('sticks below the header, takes its width from the shared page frame and never widens the page', () => {
    const navRule = rule('.report-chapter-nav');
    expect(navRule).toContain('position: sticky;');
    expect(navRule).not.toContain('--report-dashboard-surface-width');
    expect(navRule).not.toMatch(/\n\s*width:/);
    expect(rule('.report-chapter')).not.toContain('--report-dashboard-surface-width');
    expect(css).not.toContain('--report-dashboard-surface-width');
    expect(navRule).toContain('min-width: 0;');
    expect(navRule).toContain('box-sizing: border-box;');
    const list = rule('.report-chapter-nav-list');
    expect(list).toContain('min-width: 0;');
  });

  it('wraps the chapter chips onto a second row instead of clipping them or hiding them in a scroller', () => {
    const list = rule('.report-chapter-nav-list');
    expect(list).toContain('flex-wrap: wrap;');
    expect(list).not.toContain('overflow');
    expect(list).not.toContain('nowrap');
    // Chip text never breaks mid-word, and the chip never ellipsizes.
    const chip = rule('.report-chapter-chip,\n.report-chapter-expand-all');
    expect(chip).toContain('white-space: nowrap;');
    expect(chip).not.toContain('text-overflow');
    // Expand all keeps its own slot beside the chips.
    expect(css).toMatch(/\.report-chapter-expand-all \{\s*flex: 0 0 auto;\s*align-self: flex-start;/);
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

  it('colors the expand-all button with accent-bright (the plain accent is only 3.2:1 on the dark sticky bar)', () => {
    expect(css).toMatch(/\.report-chapter-expand-all \{\s*flex: 0 0 auto;[^}]*color: var\(--accent-bright\);/);
  });

  it('hides the sticky bar when printing and keeps titles with their body', () => {
    const printCss = css.slice(css.indexOf('@media print'));
    expect(printCss).toMatch(/\.report-chapter-nav,\s*\.report-chapter-expand-all \{\s*display: none !important;/);
    expect(printCss).toContain('.report-chapter-heading {');
    expect(printCss).toContain('break-after: avoid;');
  });
});
