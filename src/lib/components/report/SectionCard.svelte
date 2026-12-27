<!-- ./src/lib/components/report/SectionCard.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { EvaluatedSection } from '../../types/genomics';
  import { getSectionSummaryParts, getSimpleSectionSummaryParts } from '../../utils/evidence';
  import VariantCard from './VariantCard.svelte';
  import ClinicalFindingsTable from './ClinicalFindingsTable.svelte';
  import Tooltip from '../common/Tooltip.svelte';
  import { slide } from 'svelte/transition';
  import { getSimpleSectionFollowUp } from '../../utils/layperson';
  import {
    getSharedInterpretations,
    normalizeSharedInterpretation,
  } from '../../utils/sharedInterpretations';
  import { sectionCountSentence } from '../../utils/markerCardCopy';
  import { keepInPlace } from '../../utils/keepInPlace';
  import '#lib/styles/components/report-detail.css';
  import '#lib/styles/components/marker-rows.css';

  /*
  Module Docstring:
  Purpose: Card representing a thematic section of the genetic report.
  Responsibilities:
  - Display category title and either a risk-associated copy ratio OR a
    descriptive plain-language summary. The ratio is not disease probability.
  - Show direction-aware tallied counts so users see the breakdown: one readable sentence in Simple mode
    ("1 possible link, 2 to confirm, 21 not called."), pills in Clinical and Compare.
  - Render a controlled collapse/expand surface for the parent report.
  Key Inputs: section (EvaluatedSection).
  Key Outputs: Category report segment.
  Operational Notes: Uses SectionSummary from backend to decide display mode.
  */

  import type { VariantNavTarget } from '../../constants/traitCategories';

  interface Props {
    section: EvaluatedSection;
    viewMode: "simple" | "clinical" | "compare";
    onExploreResearch?: (rsid: string) => void;
    highlightRsid?: string;
    onNavigateToVariant?: (rsid: string, target: VariantNavTarget) => void;
    simpleRelatedMarkerCounts?: Record<string, number>;
    showClinicalExtraColumns?: boolean;
    collapsed?: boolean;
    onCollapsedChange?: (collapsed: boolean) => void;
    onOpenContext?: () => void;
  }

  let {
    section,
    viewMode,
    onExploreResearch,
    highlightRsid = "",
    onNavigateToVariant,
    simpleRelatedMarkerCounts = {},
    showClinicalExtraColumns = false,
    collapsed = $bindable(),
    onCollapsedChange,
    onOpenContext,
  }: Props = $props();

  // If collapsed is undefined, we default to true (collapsed by default)
  let isCollapsed = $derived(collapsed ?? true);
  let reduceMotion = $state(true);

  onMount(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotionPreference = () => {
      reduceMotion = mediaQuery.matches;
    };

    updateMotionPreference();
    mediaQuery.addEventListener('change', updateMotionPreference);
    return () => mediaQuery.removeEventListener('change', updateMotionPreference);
  });

  let sectionAnchorId = $derived(`report-section-${section.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
  let sectionBodyId = $derived(`section-body-${section.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);

  // Simple mode shows each finding as one row and opens one at a time, so an open area stays a list and not a wall.
  let openFindingId = $state<string | null>(null);
  let listEl = $state<HTMLElement | null>(null);

  // A jump from the Overview or the Plan opens the finding it points at.
  $effect(() => {
    const target = highlightRsid.toLowerCase();
    if (!target) return;
    const match = section.markers.find((marker) => marker.rsid.toLowerCase() === target);
    if (match) openFindingId = match.link_id;
  });

  function toggleFinding(linkId: string, index: number) {
    const row = listEl?.children[index];
    void keepInPlace(row instanceof HTMLElement ? row : null, () => {
      openFindingId = openFindingId === linkId ? null : linkId;
    });
  }

  function toggleCollapse() {
    const nextCollapsed = !isCollapsed;
    if (onCollapsedChange) {
      onCollapsedChange(nextCollapsed);
    } else {
      collapsed = nextCollapsed;
    }
  }

  let summaryParts = $derived(getSectionSummaryParts(section.summary));
  let simpleSummaryParts = $derived(getSimpleSectionSummaryParts(section.summary));
  let countParts = $derived(summaryParts.filter((part) => !part.endsWith('not tested')));
  let simpleCountParts = $derived(simpleSummaryParts.filter((part) => !part.endsWith('not called')));
  let summarySentence = $derived(sectionCountSentence(simpleCountParts, section.summary.no_data_count ?? 0));
  let showPercent = $derived(section.summary.show_percent_score);
  let activeCount = $derived(
    section.markers.filter((marker) => marker.severity_class !== 'benign' && marker.severity_class !== 'no_data').length
  );
  let showActiveCount = $derived(activeCount > 0 && activeCount < section.markers.length);
  let noDataCount = $derived(section.summary.no_data_count ?? 0);
  let callableCount = $derived(Math.max(0, section.summary.total_markers - noDataCount));
  let coveragePercent = $derived(
    section.summary.total_markers > 0
      ? Math.round((callableCount / section.summary.total_markers) * 100)
      : 0
  );
  let sectionFollowUp = $derived(
    viewMode === 'simple' ? getSimpleSectionFollowUp(section.markers) : null,
  );
  let sharedInterpretations = $derived(
    viewMode === 'compare' ? getSharedInterpretations(section.markers) : [],
  );
  let sharedInterpretationKeys = $derived(
    new Set(sharedInterpretations.map((item) => item.key)),
  );
</script>

<div id={sectionAnchorId} class="section-card card" class:collapsed-card={isCollapsed}>
  <div class="section-header">
    <div class="section-title-area">
      <h4 class="section-heading">
        <button
          type="button"
          class="section-toggle"
          onclick={toggleCollapse}
          aria-expanded={!isCollapsed}
          aria-controls={sectionBodyId}
        >
          <span class="collapse-icon" aria-hidden="true">
            {isCollapsed ? '▶' : '▼'}
          </span>
          <span class="section-heading-label">{section.name}</span>
          <span class="pill section-count-pill">
            {section.markers.length} shown
          </span>
          {#if showActiveCount}
            <span class="pill active-pill section-active-pill">
              {activeCount} active {activeCount === 1 ? 'finding' : 'findings'}
            </span>
          {/if}
        </button>
      </h4>
      {#if viewMode === 'simple' && summarySentence}
        <p class="section-summary-sentence summary-line">{summarySentence}</p>
      {/if}
      {#if viewMode !== 'simple'}
        <Tooltip
          label="DNA calls present"
          description="Counts report markers with a DNA call, even when the call cannot be interpreted. This is not the percentage of your whole genome. A missing call is unknown."
        >
          <span class="pill coverage-pill">
            Calls present: {callableCount}/{section.summary.total_markers} ({coveragePercent}%)
          </span>
        </Tooltip>
      {/if}
    </div>

    <div class="section-score-area">
      {#if showPercent && viewMode !== 'simple'}
        <Tooltip
          label="What this percentage counts"
          description="This is the share of possible risk-associated DNA copies found among scorable curated markers in this section. It is not your chance of developing a condition. Missing, unverified, and clinically confirm-first markers are excluded."
          interactiveChildren
        >
          <button class="sec-score-explainer" type="button">
            <span>Risk-associated copies: {section.summary.risk_effect_count} of {section.summary.risk_possible} possible ({section.section_signal_score.toFixed(0)}%)</span>
            <span aria-hidden="true">ⓘ</span>
          </button>
        </Tooltip>
      {:else if section.summary.risk_score_suppressed_for_confirmation}
        <Tooltip
          label="Clinical confirmation needed"
          description="This section contains a risk-direction marker that should only be interpreted after a clinical test. No percentage is shown."
        >
          <span class="sec-score-badge badge-warning">Check these first</span>
        </Tooltip>
      {:else if section.summary.all_require_confirmation}
        <Tooltip label="Clinical validation required" description="High-stakes clinical variants require medical-grade confirmation before assigning risk estimates.">
          <span class="sec-score-badge badge-warning">{viewMode === 'simple' ? 'Check these first' : 'Clinical validation required'}</span>
        </Tooltip>
      {:else if section.summary.risk_possible === 0}
        <Tooltip label="Context and modifier traits" description="This category contains environmental, dietary, lifestyle, or other context markers rather than direct disease indicators.">
          <span class="sec-score-badge badge-info">Context and modifier traits</span>
        </Tooltip>
      {:else}
        <span class="sec-score-descriptive">
          {section.summary.total_markers} markers evaluated
        </span>
      {/if}
    </div>
  </div>

  <div
    id={sectionBodyId}
    class="section-body-target"
    aria-hidden={isCollapsed ? 'true' : undefined}
    inert={isCollapsed}
  >
    {#if !isCollapsed}
      <div class="section-body" in:slide={{ duration: reduceMotion ? 0 : 200 }}>
        <!-- Direction-aware breakdown pills (Simple mode says it as one sentence in the header). -->
        {#if viewMode !== 'simple'}
          <div class="section-summary-pills" role="group" aria-label="Section finding summary">
            {#each countParts as part}
              <span class="summary-pill">{part}</span>
            {/each}
            {#if noDataCount > 0}
              <span class="summary-pill coverage-note">{noDataCount} not called</span>
            {/if}
          </div>
        {/if}

        {#if viewMode === 'compare' && sharedInterpretations.length > 0}
          <details class="section-shared-context">
            <summary>Shared pathway context ({sharedInterpretations.length})</summary>
            <div class="section-shared-context-body">
              <p>Repeated family explanations are shown once; each card keeps its own result and direction.</p>
              <ul>
                {#each sharedInterpretations as item (item.key)}
                  <li><strong>{item.count} findings:</strong> {item.text}</li>
                {/each}
              </ul>
            </div>
          </details>
        {/if}

        {#if viewMode === 'clinical'}
          <ClinicalFindingsTable
            markers={section.markers}
            showExtraColumns={showClinicalExtraColumns}
            {onExploreResearch}
            {highlightRsid}
            {onNavigateToVariant}
          />
        {:else}
          <div class="markers-grid" class:marker-rows={viewMode === 'simple'} bind:this={listEl}>
            {#each section.markers as marker, index}
              <VariantCard
                {marker}
                {viewMode}
                {onExploreResearch}
                {highlightRsid}
                {onNavigateToVariant}
                relatedMarkerCount={simpleRelatedMarkerCounts[marker.link_id]}
                {onOpenContext}
                open={openFindingId === marker.link_id}
                onToggle={() => toggleFinding(marker.link_id, index)}
                showSharedInterpretationNote={viewMode === 'compare' && sharedInterpretationKeys.has(normalizeSharedInterpretation(marker.interpretation))}
              />
            {/each}
          </div>
          {#if sectionFollowUp}
            <div class="section-follow-up" role="note">
              <span class="section-follow-up-label">Useful follow-up</span>
              <span>{sectionFollowUp}</span>
            </div>
          {/if}
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    flex-wrap: wrap;
    min-height: 2.75rem;
    user-select: none;
  }

  .section-card {
    scroll-margin-top: var(--report-chapter-scroll-offset, 4.5rem);
  }

  .section-title-area {
    display: flex;
    flex: 1 1 30rem;
    min-width: 0;
    align-items: center;
    gap: var(--space-1);
    flex-wrap: wrap;
  }

  .section-toggle {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 44px;
    align-items: center;
    gap: var(--space-1);
    padding: 0.2rem 0.35rem;
    border: 1px solid transparent;
    border-radius: 0.45rem;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .section-toggle:hover {
    background: var(--surface-subtle);
  }

  .section-toggle:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .collapse-icon {
    width: 1rem;
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    transition: transform 160ms ease;
  }

  .section-heading {
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    font-size: var(--ds-fs-card-title);
    font-weight: var(--ds-fw-semibold);
    line-height: var(--ds-lh-heading);
  }

  /* One readable sentence under the title, in line with the title text (icon width plus the toggle padding). */
  .section-summary-sentence {
    flex: 1 0 100%;
    margin: 0;
    padding-left: 1.85rem;
    color: var(--text-secondary);
  }

  .section-heading .section-toggle {
    width: 100%;
  }

  .section-heading-label {
    min-width: 0;
    color: var(--text-primary);
    overflow-wrap: anywhere;
  }

  .section-count-pill,
  .section-active-pill {
    padding: 2px var(--ds-s-3);
    border-radius: var(--ds-r-pill);
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-medium);
    line-height: 1.4;
  }

  .section-count-pill {
    background: var(--surface-subtle);
    color: var(--text-secondary);
  }

  .section-active-pill {
    background: var(--status-danger-bg);
    color: var(--status-danger-strong-text);
    border: 1px solid var(--status-danger-border);
  }

  .section-score-area {
    display: flex;
    flex: 0 1 22rem;
    max-width: 100%;
    min-width: 0;
    align-items: center;
    justify-content: flex-end;
    gap: 0.4rem;
    flex-wrap: wrap;
    text-align: right;
  }

  .section-score-area > * {
    max-width: 100%;
    overflow-wrap: anywhere;
  }

  .section-body {
    border-top: 1px solid var(--border-color);
    margin-top: 0.5rem;
    padding-top: 1rem;
  }

  .section-body-target {
    min-width: 0;
  }

  .sec-score-badge {
    display: inline-block;
    padding: 2px var(--ds-s-3);
    border-radius: var(--ds-r-pill);
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
    line-height: 1.4;
    text-align: right;
    border: 1px solid transparent;
  }

  .sec-score-explainer {
    display: inline-flex;
    align-items: baseline;
    justify-content: flex-end;
    gap: 0.35rem;
    max-width: 100%;
    padding: 0.2rem 0;
    border: 0;
    border-bottom: 1px dotted var(--text-secondary);
    background: transparent;
    color: var(--text-primary);
    font: inherit;
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
    line-height: 1.4;
    text-align: right;
    overflow-wrap: anywhere;
    cursor: help;
  }

  .sec-score-explainer:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
    border-radius: 0.2rem;
  }

  .sec-score-explainer > span:last-child {
    flex: 0 0 auto;
    color: var(--status-info-text);
  }

  .badge-warning {
    background: var(--status-warning-bg);
    color: var(--status-warning-text);
    border-color: var(--status-warning-border);
  }

  .badge-info {
    background: var(--status-info-bg);
    color: var(--status-info-text);
    border-color: var(--status-info-border);
  }

  .sec-score-descriptive {
    font-size: var(--ds-fs-small);
    color: var(--text-secondary);
  }

  .coverage-pill {
    font-size: var(--ds-fs-small);
    color: var(--coverage-text);
    background: var(--coverage-bg);
    border: 1px solid var(--coverage-border);
  }

  .coverage-note {
    color: var(--coverage-note-text);
    background: var(--coverage-note-bg);
  }

  .section-follow-up {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.35rem 0.55rem;
    margin-top: 0.85rem;
    padding: 0.6rem 0.75rem;
    border-left: 3px solid var(--status-info-border);
    border-radius: 0.35rem;
    background: var(--surface-subtle);
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    line-height: 1.5;
  }

  .section-follow-up-label {
    color: var(--status-info-text);
    font-weight: var(--ds-fw-semibold);
  }

  .section-shared-context {
    margin: 0 0 0.75rem;
    border: 1px solid var(--border-color);
    border-radius: 0.55rem;
    background: var(--surface-subtle);
  }

  .section-shared-context summary {
    min-height: 2.35rem;
    padding: 0.55rem 0.75rem;
    color: var(--accent-bright);
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
    cursor: pointer;
  }

  .section-shared-context summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
    border-radius: 0.25rem;
  }

  .section-shared-context-body {
    padding: 0 0.75rem 0.65rem;
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    line-height: 1.5;
  }

  .section-shared-context-body p {
    margin: 0 0 0.45rem;
  }

  .section-shared-context-body ul {
    display: grid;
    gap: 0.35rem;
    margin: 0;
    padding-left: 1.1rem;
  }

  @media (max-width: 720px) {
    .section-header,
    .section-score-area {
      align-items: flex-start;
      flex-direction: column;
    }

    .section-score-area {
      justify-content: flex-start;
      text-align: left;
    }
  }
</style>
