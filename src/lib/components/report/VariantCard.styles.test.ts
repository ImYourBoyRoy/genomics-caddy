import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = readFileSync(resolve(process.cwd(), 'src/lib/components/report/VariantCard.svelte'), 'utf8');
const theme = readFileSync(resolve(process.cwd(), 'src/lib/styles/theme.css'), 'utf8');
const sheet = readFileSync(resolve(process.cwd(), 'src/lib/styles/components/report-detail.css'), 'utf8');
const enrichmentStyles = sheet.slice(sheet.indexOf('/* Reference enrichment chips */'), sheet.indexOf('/* Printed cards'));

describe('VariantCard enrichment surface', () => {
  it('uses semantic theme tokens for evidence and catalog chips', () => {
    expect(enrichmentStyles).toContain('var(--status-danger-bg)');
    expect(enrichmentStyles).toContain('var(--status-warning-bg)');
    expect(enrichmentStyles).toContain('var(--status-success-bg)');
    expect(enrichmentStyles).toContain('var(--status-info-bg)');
    expect(enrichmentStyles).toContain('var(--status-accent-bg)');
    expect(enrichmentStyles).toContain('var(--report-explainer-bg)');
    expect(enrichmentStyles).toContain('var(--text-secondary)');
  });

  it('does not reintroduce raw color literals in the enrichment block', () => {
    expect(enrichmentStyles).not.toMatch(/(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i);
  });

  it('bounds enrichment tooltips and chips in the static native report theme', () => {
    expect(theme).toContain('.main-content .sections-container .enrichment-row .tooltip-host {');
    expect(theme).toContain('max-width: 100%;\n  flex: 0 1 auto;');
    expect(theme).toContain('.main-content .sections-container .enrichment-row .tooltip-trigger {');
    expect(theme).toContain('overflow-wrap: anywhere;\n  text-align: left;\n  white-space: normal;');
    expect(theme).toContain('.main-content .sections-container .enrichment-row .pharmgkb-chip');
  });

  it('keeps the complete Simple copy contract visible on individual cards', () => {
    expect(source).toContain("getLaypersonTranslation, getSimpleFindingCopy, getSimpleFindingTitle");
    expect(source).toContain('simpleCopy.signal');
    expect(source).toContain('simpleCopy.why_it_matters');
    expect(source).toContain('simpleCopy.review_action');
    expect(source).not.toContain('simpleCopy.evidence_label');
    expect(source).toContain('class="simple-next-step"');
    expect(source).toContain('benefitsFromContext && onOpenContext');
  });

  it('keeps technical gene identifiers out of the Simple card heading', () => {
    expect(source).toContain('simpleCopy.plain_title');
    expect(source).toContain('plainReviewHeadline({');
    expect(source).toContain('<strong>{simpleFindingTitle}</strong>');
    expect(source).toContain('if (viewMode === \'simple\') return simpleFindingTitle;');
  });

  it('keeps Simple metadata quiet so the meaning and next step stay focal', () => {
    const severityStyles = sheet.match(/\.marker-card \.simple-severity-label \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(source).toContain('class="marker-severity-label simple-severity-label"');
    expect(source).not.toContain('class="simple-status-line"');
    expect(severityStyles).toContain('display: inline-flex;');
    expect(severityStyles).toContain('max-width: 100%;');
    expect(severityStyles).not.toContain('border: 1px solid');
    expect(severityStyles).not.toContain('background: var(--surface-subtle);');
    expect(source).not.toContain('simple-context-summary');
    expect(source).not.toContain('Medical reference context available');
    expect(source).not.toContain('Population context available');
    expect(source).not.toContain('Evidence sources available');
  });

  it('gives the finding title its own row above the compact metadata rail', () => {
    expect(source).toContain('<div class="marker-meta">');
    const markerTopStyles = readFileSync(resolve(process.cwd(), 'src/lib/styles/theme.css'), 'utf8')
      .match(/\.marker-top \{[\s\S]*?\n\}/)?.[0] ?? '';
    const markerMetaStyles = readFileSync(resolve(process.cwd(), 'src/lib/styles/theme.css'), 'utf8')
      .match(/\.marker-meta \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(markerTopStyles).toContain('flex-direction: column;');
    expect(markerTopStyles).toContain('align-items: stretch;');
    expect(markerMetaStyles).toContain('flex-wrap: wrap;');
    expect(markerMetaStyles).toContain('min-width: 0;');
  });

  it('keeps Compare evidence boundaries behind a compact disclosure', () => {
    expect(source).toContain('<summary>Evidence boundary</summary>');
    expect(source).toContain('class="claim-frame" role="note"');
    expect(source).not.toContain('<WarningBlocks');
    expect(source).toContain('class="claim-detail-note"');
    expect(source).toContain('class="claim-limit-list"');
  });

  it('keeps repeated claim-boundary copy out of the default Simple card', () => {
    expect(source).not.toContain('<summary>Why this is shown</summary>');
    expect(source).toContain('<h6 class="mk-tech-heading">Technical data</h6>');
    expect(source).toContain('<dt>Claim boundary</dt>');
  });

  it('keeps the Simple card from repeating its direction label', () => {
    expect(source).toContain('{#if marker.effect_direction && viewMode !== \'simple\'}');
    expect(source).toContain('<EffectDirectionBadge direction={reportEffectDirection} />');
  });

  it('explains non-callable results on the Simple surface without exposing raw DNA', () => {
    expect(source).toContain('class="simple-callability-note"');
    expect(source).toContain('callabilityExplanation(callabilityState)');
    expect(source).toContain('role="note"');
  });

  it('provides a compact marker-specific interpretation before technical data', () => {
    expect(source).toContain('<h6 class="mk-tech-heading">Marker-specific interpretation</h6>');
    expect(source.indexOf('Marker-specific interpretation</h6>')).toBeLessThan(source.indexOf('Technical data</h6>'));
    expect(source).toContain('marker.interpretation_allowed && hasCallableGenotype && marker.interpretation?.trim()');
    expect(source).toContain('direction is not established here');
    expect(source).toContain('cannot assign a higher or lower direction');
    expect(source).not.toContain('<summary>Why this is shown</summary>');
  });

  it('puts the interpretation, the technical data and the sources behind ONE Technical details disclosure', () => {
    expect(source.match(/<details class="mk-technical">/g)).toHaveLength(1);
    expect(source).toContain('<summary>Technical details</summary>');
    expect(source).toContain('<SourcesList sources={marker.sources} dbSources={marker.db_enriched_sources} embedded />');
    const disclosure = source.slice(source.indexOf('<details class="mk-technical">'), source.indexOf('</details>', source.indexOf('<details class="mk-technical">')));
    for (const heading of ['Marker-specific interpretation', 'Technical data', 'Sources']) {
      expect(disclosure).toContain(`<h6 class="mk-tech-heading">${heading}</h6>`);
    }
    // The agent UI bridge still counts these two blocks by class.
    expect(source).toContain('class="mk-tech-block simple-details"');
    expect(source).toContain('class="mk-tech-block technical-details"');
    expect(source).not.toContain('simple-card-disclosures');
    expect(sheet).toContain('.marker-card .mk-technical > summary {');
    expect(sheet).toContain('min-height: 2.75rem;');
  });

  it('orders the Simple card in three levels: what it is, what your DNA says, what to do', () => {
    const title = source.indexOf('<strong>{simpleFindingTitle}</strong>');
    const says = source.indexOf('<p class="mk-label">What your DNA says</p>');
    const todo = source.indexOf('<p class="mk-label">What to do</p>');
    const technical = source.indexOf('<details class="mk-technical">');
    expect(title).toBeGreaterThan(0);
    expect(title).toBeLessThan(says);
    expect(says).toBeLessThan(todo);
    expect(todo).toBeLessThan(technical);
    expect(source).toContain('role="group" aria-label="What your DNA says"');
    expect(source).toContain('role="group" aria-label="What to do"');
    expect(source).toContain('<p class="simple-next-step">{getCompactSimpleReviewAction(simpleCopy.review_action)}</p>');
    // The next step and the ways to check it live together in level three.
    expect(source.indexOf('<ConfirmWithList')).toBeGreaterThan(todo);
    expect(source.indexOf('<ConfirmWithList')).toBeLessThan(technical);
  });

  it('writes the status in plain sentence case and keeps its explanation as a tooltip', () => {
    expect(source).toContain('cardLabelModel({');
    expect(source).toContain('<Tooltip label={headerStatus.text} description={headerStatus.help}>');
    expect(source).toContain('severityLabel: severity.plainLabel');
    expect(source).not.toContain('related DNA findings');
    expect(sheet).toContain('.marker-card .simple-direction-label,');
    expect(sheet).not.toContain('text-transform: uppercase');
    expect(theme).not.toMatch(/\.tier-badge \{[^}]*text-transform/);
    expect(theme).not.toMatch(/\.direction-badge \{[^}]*text-transform/);
    expect(theme).not.toMatch(/\.scope-badge \{[^}]*text-transform/);
  });

  it('shows ONE evidence pill and at most one plain status in the Simple header', () => {
    const header = source.slice(source.indexOf('<div class="marker-meta">'), source.indexOf('<!-- Clinical status row'));
    const simple = header.slice(header.indexOf("{#if viewMode === 'simple'}"), header.indexOf('{:else}\n        <EvidenceBadge tier={marker.evidence_tier} />'));
    // The press-to-explain pill for tiers A to C, the tier badge only for D, E and unknown tiers.
    expect(simple).toContain('<ConfidencePill confidence={evidenceLevel} />');
    expect(simple).toContain('<EvidenceBadge tier={marker.evidence_tier} simple />');
    expect(simple.match(/<ConfidencePill/g)).toHaveLength(1);
    // One status, chosen by cardLabelModel: not a chip per fact.
    expect(simple.match(/\{#if headerStatus\}/g)).toHaveLength(1);
    expect(simple).not.toContain('<ContextSummary');
    expect(simple).not.toContain('{severity.plainLabel}');
    expect(simple).not.toContain('relatedSpotsLabel(');
    expect(source).toContain("import ConfidencePill from './ConfidencePill.svelte';");
  });

  it('keeps every label the header no longer shows inside Technical details', () => {
    const disclosure = source.slice(source.indexOf('<details class="mk-technical">'));
    expect(disclosure).toContain('{#each labelModel.details as fact (fact.term)}');
    expect(disclosure).toContain('<dt>{fact.term}</dt><dd>{fact.text}</dd>');
    // The biological-context chip moved into "What your DNA says" (still shown, no longer in the header).
    const says = source.slice(source.indexOf('<p class="mk-label">What your DNA says</p>'), source.indexOf('<p class="mk-label">What to do</p>'));
    expect(says).toContain('<ContextSummary');
  });

  it('draws the status as plain text, not a bordered or tinted chip', () => {
    const status = sheet.match(/\.marker-card \.simple-direction-label,\n\.marker-card \.related-finding-count \{[\s\S]*?\n\}/)?.[0] ?? '';
    expect(status).not.toBe('');
    expect(status).not.toContain('border');
    expect(status).not.toContain('background');
    expect(status).toContain('var(--ds-fs-small)');
    expect(sheet).not.toMatch(/\.simple-direction-label \{[^}]*status-accent/);
  });

  it('keeps one vertical rhythm, one heading weight and a readable line length', () => {
    expect(sheet).toContain('.marker-card .marker-body {\n  gap: var(--ds-s-4);');
    expect(sheet).toMatch(/\.marker-card \.mk-level \{[^}]*padding-top: var\(--ds-s-4\);/);
    expect(theme).toMatch(/\.main-content \.sections-container \.marker-card \{[^}]*gap: var\(--ds-s-4\);/);
    for (const rule of ['.marker-card .simple-finding-text {', '.marker-card .simple-next-step {']) {
      const block = sheet.slice(sheet.indexOf(rule), sheet.indexOf('}', sheet.indexOf(rule)));
      expect(block, rule).toContain('max-width: var(--ds-measure);');
      expect(block, rule).toContain('var(--ds-fs-body)');
    }
    // "Ways to check this" is not a panel inside the card and shares the heading weight.
    const confirm = sheet.match(/\.marker-card \.confirm-pathway \{[\s\S]*?\n\}/)?.[0] ?? '';
    expect(confirm).toContain('border: 0;');
    expect(confirm).toContain('background: transparent;');
    const heading = sheet.match(/\.marker-card \.confirm-pathway \.sec-title \{[\s\S]*?\n\}/)?.[0] ?? '';
    expect(heading).toContain('font-weight: var(--ds-fw-semibold);');
    expect(sheet).toMatch(/\.marker-card \.mk-label \{[^}]*font-weight: var\(--ds-fw-semibold\);/);
  });

  it('keeps emoji out of the card and every readable size at 14px or more in the detail sheet', () => {
    expect(source).not.toMatch(/[\u{1F300}-\u{1FAFF}\u2139\u26A0]/u);
    const small = [...sheet.matchAll(/font-size:\s*(0?\.\d+)rem/g)].filter((match) => Number(match[1]) < 0.875);
    expect(small.map((match) => match[0])).toEqual([]);
    expect(sheet).not.toMatch(/(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i);
    expect(sheet).not.toMatch(/gradient|text-shadow/);
    expect(source).not.toContain('<style>');
    expect(source).toContain("import '#lib/styles/components/report-detail.css';");
  });

  it('gives every disclosure and small control inside a card a visible focus ring', () => {
    expect(sheet).toContain('.marker-card summary:focus-visible,');
    expect(sheet).toContain('.marker-card .research-explore-link:focus-visible,');
    expect(sheet).toContain('outline: 2px solid var(--focus-ring);');
  });

  it('does not dim benign or uncalled cards, which would lower text contrast', () => {
    expect(theme).not.toMatch(/\.marker-card\.signal-nodata \{[^}]*opacity/);
    expect(theme).not.toMatch(/\.marker-card-collapsed \{[^}]*opacity/);
  });

  it('keeps the highlighted finding state on shared info tokens', () => {
    const highlightStyles = sheet.match(/\.marker-card-highlight \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(highlightStyles).toContain('var(--status-info-text)');
    expect(highlightStyles).toContain('var(--status-info-border)');
    expect(highlightStyles).not.toMatch(/(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i);
  });

  it('shows a Simple finding as one row that opens on request, and prints every finding in full', () => {
    expect(source).toContain('class="marker-row-toggle" aria-expanded={showBody}');
    expect(source).toContain("(viewMode !== 'simple' || open || printBuild.requested)");
    expect(source).toContain('{#if showBody}');
  });
});
