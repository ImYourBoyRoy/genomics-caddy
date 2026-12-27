import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./SectionCard.svelte', import.meta.url), 'utf8');
const styleBlock = source.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';

describe('SectionCard semantic status styling', () => {
  it('keeps active finding and score surfaces on shared theme tokens', () => {
    expect(styleBlock).toContain('var(--status-danger-bg)');
    expect(styleBlock).toContain('var(--status-danger-strong-text)');
    expect(styleBlock).toContain('var(--status-danger-border)');
    expect(styleBlock).toContain('var(--status-warning-bg)');
    expect(styleBlock).toContain('var(--status-info-bg)');
  });

  it('does not contain raw color literals in the section-card style block', () => {
    expect(styleBlock).not.toMatch(/(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i);
  });

  it('disables the section transition when reduced motion is requested', () => {
    expect(source).toContain("window.matchMedia('(prefers-reduced-motion: reduce)')");
    expect(source).toContain('mediaQuery.addEventListener');
    expect(source).toContain('duration: reduceMotion ? 0 : 200');
  });

  it('keeps Simple section status concise without duplicating DNA coverage', () => {
    expect(source).toContain('{#if viewMode !== \'simple\'}');
    expect(source).toContain('Calls present: {callableCount}/{section.summary.total_markers} ({coveragePercent}%)');
    expect(source).not.toContain('<span class="sec-score-descriptive">Association context</span>');
    expect(source).toContain("{viewMode === 'simple' ? 'Check these first' : 'Clinical validation required'}");
    expect(source).toContain('<span class="sec-score-badge badge-warning">Check these first</span>');
    expect(source).not.toContain('Confirm risk markers first');
    expect(source).toContain('Risk-associated copies: {section.summary.risk_effect_count} of {section.summary.risk_possible} possible');
    expect(source).toContain('What this percentage counts');
    expect(source).toContain('not your chance of developing a condition');
    expect(source).toContain('risk_score_suppressed_for_confirmation');
  });

  it('says the Simple section counts as one readable sentence under the title, not as a strip of small text', () => {
    expect(source).toContain("import { sectionCountSentence } from '../../utils/markerCardCopy';");
    expect(source).toContain('let summarySentence = $derived(sectionCountSentence(simpleCountParts, section.summary.no_data_count ?? 0));');
    expect(source).toContain('{#if viewMode === \'simple\' && summarySentence}');
    expect(source).toContain('<p class="section-summary-sentence summary-line">{summarySentence}</p>');
    expect(source).not.toContain("simpleCountParts.join(' · ')");
    expect(source).not.toContain('class:simple-summary');
    // The sentence sits in the header, so the open body keeps the pills for Clinical and Compare only.
    expect(source.indexOf('section-summary-sentence')).toBeLessThan(source.indexOf('id={sectionBodyId}'));
    expect(source).toContain("summaryParts.filter((part) => !part.endsWith('not tested'))");
    expect(source).toContain("simpleSummaryParts.filter((part) => !part.endsWith('not called'))");
    expect(source).toContain('{noDataCount} not called');
    expect(source).not.toContain('unknown, not negative');
  });

  it('has no emoji in the section header badges and keeps the header chips at 14px or more', () => {
    expect(source).not.toMatch(/[\u{1F300}-\u{1FAFF}\u2139\u26A0]/u);
    expect(source).toContain('Context and modifier traits');
    const small = [...styleBlock.matchAll(/font-size:\s*(0?\.\d+)rem/g)].filter((match) => Number(match[1]) < 0.875);
    expect(small.map((match) => match[0])).toEqual([]);
    expect(styleBlock).not.toContain('text-transform: uppercase');
  });

  it('derives header findings from the visible filtered marker list', () => {
    expect(source).toContain("section.markers.filter((marker) => marker.severity_class !== 'benign' && marker.severity_class !== 'no_data').length");
    expect(source).toContain('let showActiveCount = $derived(activeCount > 0 && activeCount < section.markers.length);');
    expect(source).toContain('{#if showActiveCount}');
    expect(source).toContain('{section.markers.length} shown');
    expect(source).not.toContain("section.markers.length === 1 ? 'variant' : 'variants'");
    expect(source).not.toContain('section.summary.active_marker_count ?? 0');
  });

  it('gives each section a stable anchor for the dashboard health-area index', () => {
    expect(source).toContain('let sectionAnchorId = $derived(`report-section-${section.name.toLowerCase()');
    expect(source).toContain('id={sectionAnchorId}');
    expect(styleBlock).toContain('scroll-margin-top: var(--report-chapter-scroll-offset, 4.5rem);');
  });

  it('keeps the section title as a heading outside the expandable button content', () => {
    expect(source).toContain('<h4 class="section-heading">');
    expect(source).toContain('<span class="section-heading-label">{section.name}</span>');
    expect(source).not.toContain('<button\n        type="button"\n        class="section-toggle"\n        onclick={toggleCollapse}\n        aria-expanded={!isCollapsed}\n        aria-controls={sectionBodyId}\n      >\n        <span class="collapse-icon" aria-hidden="true">\n          {isCollapsed ? \'▶\' : \'▼\'}\n        </span>\n        <h4>');
  });

  it('uses an explicit parent callback for reliable section collapse state', () => {
    expect(source).toContain('onCollapsedChange?: (collapsed: boolean) => void;');
    expect(source).toContain('onCollapsedChange(nextCollapsed);');
    expect(source).toContain('collapsed = nextCollapsed;');
    expect(source).not.toContain('localStorage');
    expect(source).not.toContain("import { browser } from '$app/env';");
  });

  it('keeps section toggles usable as touch controls', () => {
    expect(styleBlock).toContain('min-height: 44px;');
    expect(styleBlock).toContain('gap: var(--space-1);');
  });

  it('keeps the controlled section target mounted while content is collapsed', () => {
    expect(source).toContain('class="section-body-target"');
    expect(source).toContain('aria-hidden={isCollapsed ? \'true\' : undefined}');
    expect(source).toContain('inert={isCollapsed}');
    expect(source).toContain('<div class="section-body" in:slide');
  });

  it('renders one compact follow-up at section level in Simple mode', () => {
    expect(source).toContain('getSimpleSectionFollowUp(section.markers)');
    expect(source).toContain('class="section-follow-up"');
    expect(source).toContain('<span class="section-follow-up-label">Useful follow-up</span>');
  });

  it('opens one finding at a time in Simple mode, and opens the one a jump points at', () => {
    expect(source).toContain('let openFindingId = $state<string | null>(null);');
    expect(source).toContain('open={openFindingId === marker.link_id}');
    expect(source).toContain('if (match) openFindingId = match.link_id;');
    expect(source).toContain("class:marker-rows={viewMode === 'simple'}");
  });
});
