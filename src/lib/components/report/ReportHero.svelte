<!-- ./src/lib/components/report/ReportHero.svelte -->
<script lang="ts">
  /*
  Purpose: The first card of the Report tab. One display sentence that answers "what matters most" and counts what was
  really found ("We found 15 results worth knowing about. Start with these 5."), one calm line saying these are
  possibilities and not diagnoses, a "Start here"
  callout with the first concern's next step, and an "At a glance" list of the ranked concerns that is readable in
  five seconds (rank, plain title, one short line, evidence label, a Details link to the full card).
  Inputs: summary (ReportSummary), onJumpToTarget(domId) to open the full card, onOpenFullReport(chapterId).
  Outputs: One labelled card. With no ranked concerns it says so kindly and offers the full report.
  Notes: Presentation only. Plain props, no store access, no genotype values. Every sentence comes from the ranked
  summary (reportSummary.ts); the text here is built by reportHome.ts. Evidence and "confirm first" are always text.
  The accent colour marks the "Start here" callout only. Styling lives in styles/components/report-home.css.
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-home.css';
  import type { ReportSummary } from '../../utils/reportSummary.types';
  import { concernCardId, firstSentence, heroHeadline, heroLead, startHere } from './reportHome';
  import { CONFIDENCE_LABELS, CONFIDENCE_MARKS, KIND_LABELS, pluralize } from './summaryLabels';

  interface Props {
    summary: ReportSummary;
    /** Open the "Details for each result" chapter and scroll to this element id. */
    onJumpToTarget?: (domId: string) => void;
    /** Open a report chapter by id ('review' lists every result). */
    onOpenFullReport?: (chapterId: string) => void;
  }

  let { summary, onJumpToTarget, onOpenFullReport }: Props = $props();

  const uid = $props.id();

  let concerns = $derived(summary.concerns);
  let count = $derived(concerns.length);
  let start = $derived(startHere(concerns));
  let moreCount = $derived(Math.max(0, summary.more_concerns_count));
  let headlineId = $derived(`${uid}-headline`);
  let glanceId = $derived(`${uid}-glance`);
  let startId = $derived(`${uid}-start`);
</script>

<section class="ds-card ds-card--hero report-hero-card" aria-labelledby={headlineId} data-state={count > 0 ? 'ranked' : 'empty'}>
  <p class="ds-eyebrow">The short version</p>
  <h3 id={headlineId} class="ds-display report-hero-headline">{heroHeadline(count, moreCount)}</h3>
  <p class="ds-lead report-hero-lead">{heroLead(count)}</p>

  {#if start}
    <div class="report-start" role="note" aria-labelledby={startId}>
      <p id={startId} class="report-start-label">Start here</p>
      <p class="report-start-todo">{start.todo}</p>
      <p class="report-start-about">About: {start.headline}</p>
    </div>
  {:else if onOpenFullReport}
    <p class="report-hero-more">
      <button type="button" class="report-link-button" onclick={() => onOpenFullReport?.('review')}>
        Open the full report
      </button>
    </p>
  {/if}

  {#if count > 0}
    <div class="report-glance">
      <h4 id={glanceId} class="report-glance-title">At a glance</h4>
      <ol class="report-glance-list" aria-labelledby={glanceId}>
        {#each concerns as concern (concern.concern_id)}
          <li class="report-glance-row" data-kind={concern.kind}>
            <span class="report-glance-rank"><span class="summary-sr-only">Priority </span>{concern.rank}</span>
            <div class="report-glance-main">
              <p class="report-glance-name">{concern.headline}</p>
              <p class="report-glance-line">{firstSentence(concern.why)}</p>
            </div>
            <div class="report-glance-side">
              {#if concern.kind === 'confirm-first'}
                <span class="summary-chip summary-kind-chip" data-kind={concern.kind}>{KIND_LABELS[concern.kind]}</span>
              {/if}
              <span class="summary-chip summary-confidence-chip" data-confidence={concern.confidence}>
                <span class="summary-confidence-marks" aria-hidden="true">{CONFIDENCE_MARKS[concern.confidence]}</span>
                {CONFIDENCE_LABELS[concern.confidence]}
              </span>
              {#if onJumpToTarget}
                <button
                  type="button"
                  class="report-link-button"
                  aria-label="Details for {concern.headline}"
                  onclick={() => onJumpToTarget?.(concernCardId(concern))}
                >
                  Details
                </button>
              {/if}
            </div>
          </li>
        {/each}
      </ol>
      {#if moreCount > 0}
        <p class="report-glance-more">
          {moreCount} more {pluralize(moreCount, 'result is', 'results are')} in the full report.
          {#if onOpenFullReport}
            <button type="button" class="report-link-button" onclick={() => onOpenFullReport?.('review')}>
              See all results
            </button>
          {/if}
        </p>
      {/if}
    </div>
  {/if}
</section>
