import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(resolve(process.cwd(), 'src/lib/components/report/ReportHeader.svelte'), 'utf8');
const markup = source.slice(source.indexOf('</script>'), source.indexOf('<style>'));
const styleBlock = source.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
const css = readFileSync(resolve(process.cwd(), 'src/lib/styles/components/report-home.css'), 'utf8');
const summaryStyles = styleBlock.match(/\.overall-summary \{[\s\S]*?\n  \}/)?.[0] ?? '';

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('ReportHeader title row', () => {
  it('shows a small "Your results" eyebrow and a display title, and no floating action buttons', () => {
    expect(markup).toContain('<p class="ds-eyebrow">Your results</p>');
    expect(markup).toContain('<h2 class="ds-display report-top-heading">{title}</h2>');
    expect(source).toContain('title = "Your DNA summary"');
    // The report actions moved into the side column of the hero card (ReportHero), so the title row has none of its own.
    expect(markup).not.toContain('actions');
    expect(source).not.toContain('actions?:');
    expect(source).not.toContain('Snippet');
    expect(css).not.toContain('.report-top-actions');
  });

  it('no longer carries the overview tile row or its coverage meter (they became the slim context line)', () => {
    for (const gone of ['report-stat', 'simple-report-overview', 'overview-coverage', 'AnimatedNumber', 'Tooltip', 'Higher-priority', 'Context signals', 'Potentially favorable']) {
      expect(source, gone).not.toContain(gone);
    }
  });

  it('keeps the data-quality card for the Clinical and Compare reading modes only', () => {
    expect(markup).toContain("{#if presentationMode !== 'simple'}");
    expect(markup).toContain('<div class="report-header card" data-presentation-mode={presentationMode}>');
    expect(markup).toContain('aria-label="Report data quality summary"');
    expect(markup).toContain('A missing call is unknown');
    expect(source).not.toContain('formatGeneticSexLabel');
    expect(source).not.toContain('Sex estimate from DNA');
    expect(source).not.toContain('health-summary-row');
  });

  it('keeps the plain aggregate finding line visually secondary to the title', () => {
    expect(markup).toContain('<span class="overall-summary" aria-label="Report finding summary">{summaryLine}</span>');
    expect(summaryStyles).toContain('display: block;');
    expect(summaryStyles).toContain('color: var(--text-secondary);');
    expect(summaryStyles).toContain('font-size: var(--ds-fs-small);');
    expect(summaryStyles).not.toContain('border:');
    expect(summaryStyles).not.toContain('background:');
    expect(summaryStyles).not.toMatch(/(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i);
  });

  it('has no width of its own (the shared page frame sets it) and wraps long text', () => {
    expect(source).not.toContain('--report-dashboard-surface-width');
    expect(source).not.toMatch(/margin-inline: auto;/);
    const top = rule('.report-top');
    expect(top).not.toMatch(/\n\s*(?:width|max-width):/);
    expect(top).toContain('flex-wrap: wrap;');
    expect(top).toContain('min-width: 0;');
    expect(rule('.report-top-heading')).toContain('overflow-wrap: anywhere;');
    expect(styleBlock).toContain('overflow-wrap: anywhere;');
    expect(styleBlock).toContain('min-width: 0;');
  });

  it('keeps the title row left aligned below 900px', () => {
    const small = css.slice(css.indexOf('@media (max-width: 900px)'));
    expect(small).toContain('.report-top { align-items: flex-start; }');
  });
});
