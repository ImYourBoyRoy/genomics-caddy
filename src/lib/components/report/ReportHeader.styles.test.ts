import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(resolve(process.cwd(), 'src/lib/components/report/ReportHeader.svelte'), 'utf8');
const styleBlock = source.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
const summaryStyles = styleBlock.match(/\.overall-summary \{[\s\S]*?\n  \}/)?.[0] ?? '';

describe('ReportHeader summary', () => {
  it('does not repeat the title-row sex result in the report body', () => {
    expect(source).not.toContain('health-summary-row');
    expect(source).not.toContain('formatGeneticSexLabel');
    expect(source).not.toContain('Sex estimate from DNA');
  });

  it('keeps Simple mode as a wide, non-sticky mini stats banner', () => {
    expect(source).toContain('<div class="simple-report-overview" aria-label="Report overview">');
    expect(source).toContain('highlighted');
    expect(source).toContain('class="report-stat-grid" role="group" aria-label="Report overview statistics');
    expect(source).toContain("onclick={() => onSelectFocus?.('context')}");
    expect(source).toContain('Review first');
    expect(source).toContain('Worth a closer look');
    expect(source).toContain('Background findings');
    expect(source).toContain('Possible positives');
    // The old jargon labels stay gone from the tiles (and so do their hover hints).
    expect(source).not.toContain('Higher-priority');
    expect(source).not.toContain('Context signals');
    expect(source).not.toContain('Potentially favorable');
    expect(source).not.toContain('reviewable signals');
    expect(source).toContain('<span>Markers with a DNA result</span>');
    expect(source).toContain('of {totalMarkersChecked.toLocaleString()} report markers');
    expect(source).toContain('share of markers used in this report');
    expect(source).toContain('not the percentage of your whole genome that was read');
    expect(source).toContain('label="What does this percentage mean?"');
    expect(source).toContain('share of curated report markers with a usable DNA result');
    expect(source).toContain('not the share of your whole genome that was read or the chance of a disease');
    expect(source).toContain('aria-label="Explain marker coverage percentage"');
    expect(source).toContain('role="progressbar"');
    expect(source).toContain('class="overview-coverage-meter"');
    expect(source).toContain('coveragePercent');
    expect(source).toContain('box-sizing: border-box;');
    expect(source).not.toContain('Markers Checked');
    expect(source).not.toContain('curated SNPs found');
    expect(source).not.toContain('curated association match rate');
  });

  it('keeps the overview compact: four tiles in one row, no page-level width of its own', () => {
    const grid = styleBlock.match(/\.report-stat-grid \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(grid).toContain('grid-template-columns: repeat(4, minmax(0, 1fr));');
    expect(styleBlock).not.toContain('--report-dashboard-surface-width');
    expect(styleBlock).not.toMatch(/margin-inline: auto;/);
    const simple = styleBlock.match(/\.report-header\[data-presentation-mode="simple"\] \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(simple).not.toContain('width:');
    // Every tile keeps a text label, a hover hint and its button semantics.
    expect(source).toContain('title={STAT_HINTS.higher_concern}');
    expect(source.match(/class:report-stat-active/g)?.length).toBe(4);
    expect(source.match(/aria-pressed=\{activeFocus ===/g)?.length).toBe(4);
  });

  it('keeps the tile row intact in the narrow-window layout (tiles on their own row below 1500px)', () => {
    const mid = styleBlock.match(/@media \(min-width: 721px\) and \(max-width: 1500px\) \{[\s\S]*?\n  \}\n/)?.[0] ?? '';
    expect(mid).toContain('grid-template-columns: repeat(4, minmax(0, 1fr));');
    expect(mid).toContain('grid-column: 1 / -1;');
  });

  it('uses plain-language aggregate summary text in Simple mode', () => {
    const simpleStart = source.indexOf("if (mode === 'simple')");
    const clinicalStart = source.indexOf('const parts = []', simpleStart);
    const simpleMode = source.slice(simpleStart, clinicalStart);

    expect(source).toContain("if (mode === 'simple')");
    expect(source).toContain('const associationCount = high + mod;');
    expect(source).toContain('protective-context ${prot === 1 ? \'finding\' : \'findings\'}');
    expect(source).toContain('research ${associationCount === 1 ? \'finding\' : \'findings\'} to review');
    expect(source).toContain("return simpleParts.join(' · ');");
    expect(source).toContain('computeSummaryLine(reportStats, presentationMode)');
    expect(simpleMode).not.toContain('stronger association');
  });

  it('keeps the aggregate research count visually secondary to the report title', () => {
    expect(source).toContain('<span class="overall-summary" aria-label="Report finding summary">{summaryLine}</span>');
    expect(summaryStyles).toContain('display: block;');
    expect(summaryStyles).toContain('color: var(--text-secondary);');
    expect(summaryStyles).not.toContain('border:');
    expect(summaryStyles).not.toContain('background:');
  });

  it('keeps long report header content inside its flex layout', () => {
    expect(source).toContain('.simple-report-overview {');
    expect(source).toContain('grid-template-columns: minmax(9rem, max-content) minmax(0, 1fr) minmax(11rem, 15rem);');
    expect(source).toContain('.report-desc {');
    expect(source).toContain('flex: 1 1 auto;');
    expect(source).toContain('min-width: 0;');
    expect(source).toContain('overflow-wrap: anywhere;');
    expect(source).toContain('max-width: 100%;');
  });

  it('does not contain raw color literals in the summary style', () => {
    expect(summaryStyles).not.toMatch(/(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i);
  });
});
