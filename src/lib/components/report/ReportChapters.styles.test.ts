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

  it('builds a chapter body on first open, then keeps it in the document hidden, so print and anchors never lose content', () => {
    expect(chapter).toContain('<div class="report-chapter-body" id={bodyId} hidden={!open}>');
    expect(chapter).toContain('{#if built}');
    // Once built it is never torn down on close: `built` only ever goes true.
    expect(chapter).toMatch(/\$effect\.pre\(\(\) => \{\s*if \(open\) built = true;\s*\}\);/);
    expect(chapter).not.toMatch(/built = false/);
    expect(chapter).not.toMatch(/\{#if open\}/);
  });

  it('builds every chapter before the browser prints, so Ctrl+P and the menu print the whole report', () => {
    expect(chapter).toContain('<svelte:window onbeforeprint={() => (built = true)} />');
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
  it('is a labelled, print-hidden "Jump to" row of real buttons with a current marker', () => {
    expect(nav).toContain('<nav class="report-chapter-nav no-print" aria-label="Report chapters"');
    expect(nav).toContain('>Jump to</span>');
    expect(nav).toContain("aria-current={activeId === chapter.id ? 'location' : undefined}");
    expect(nav).toContain('class="report-chapter-chip"');
    expect(nav).toContain("'Collapse all chapters' : 'Expand all chapters'");
  });

  it('is text only: no counts (the chapters show their own), so no database totals sit in the row', () => {
    expect(nav).not.toContain('chip-count');
    expect(nav).not.toContain('chapterCountLabel');
    expect(nav).not.toContain('chapter.count');
    expect(nav).toContain('{chapter.navLabel}');
    expect(css).not.toContain('.report-chapter-chip-count');
  });

  it('scrolls sideways with an edge fade that shows only on a side with more to reveal, and keeps the current link in view', () => {
    expect(nav).toContain('data-fade-start={fadeStart}');
    expect(nav).toContain('data-fade-end={fadeEnd}');
    expect(nav).toContain('onscroll={updateFade}');
    expect(nav).toContain('scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1');
    expect(nav).toContain('scrollBehaviorForMotion()');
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
    // The scroller (not the page) is what overflows; the list inside it is as wide as its chips.
    expect(rule('.report-chapter-nav-scroller')).toContain('min-width: 0;');
    expect(rule('.report-chapter-nav-list')).toContain('width: max-content;');
  });

  it('keeps the links in ONE row that scrolls with a fade (never wrapping to a second row or clipping)', () => {
    const scroller = rule('.report-chapter-nav-scroller');
    expect(scroller).toContain('overflow-x: auto;');
    expect(scroller).toContain('min-width: 0;');
    expect(scroller).toContain('scrollbar-width: none;');
    expect(scroller).toContain('mask-image: linear-gradient(');
    expect(scroller).toContain('-webkit-mask-image: linear-gradient(');
    expect(css).toContain(".report-chapter-nav-scroller[data-fade-start='true']");
    expect(css).toContain(".report-chapter-nav-scroller[data-fade-end='true']");
    const list = rule('.report-chapter-nav-list');
    expect(list).toContain('flex-wrap: nowrap;');
    expect(list).not.toContain('flex-wrap: wrap;');
    // Chip text never breaks mid-word, and the chip never ellipsizes.
    const chip = rule('.report-chapter-chip,\n.report-chapter-expand-all');
    expect(chip).toContain('white-space: nowrap;');
    expect(chip).not.toContain('text-overflow');
    // The current link is an underline plus a stronger text colour, never colour alone; the chips have no border or pill.
    expect(rule(".report-chapter-chip[aria-current='location']")).toContain('border-bottom-color: var(--accent-bright);');
    expect(chip).toContain('border-radius: 0;');
  });

  it('puts "Expand all" at the right as a quiet text button, not a pill', () => {
    const expand = css.slice(css.indexOf('\n\n.report-chapter-expand-all {'), css.indexOf('\n}', css.indexOf('\n\n.report-chapter-expand-all {')));
    expect(expand).toContain('flex: 0 0 auto;');
    expect(expand).not.toMatch(/\n\s*border: 1px/);
    expect(nav.indexOf('report-chapter-expand-all')).toBeGreaterThan(nav.indexOf('report-chapter-nav-scroller'));
  });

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
