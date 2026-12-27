<!-- ./src/lib/components/report/ReportHero.svelte -->
<script lang="ts">
  /*
  Purpose: The first card of the Report tab. One display sentence that answers "what matters most" and counts what was
  really found ("We found 15 results worth knowing about. Start with these 5."), one calm line saying these are
  possibilities and not diagnoses, a "Start here"
  callout with the first concern's next step, and an "At a glance" list of the ranked concerns that is readable in
  five seconds (rank, plain title, one short line, an evidence label that explains itself, a Details button to the full card).
  The headline sits beside the "Start here" callout on a wide card, with the full-width list under them; on a narrow card they
  stack. The layout follows the card's width (report-hero-layout.css). A row opens its full card in place, so the reader never
  loses their spot; the cards are always in the page, and paper shows them all.
  Inputs: summary (ReportSummary), onJumpToMarker(linkIds) for "View DNA basis", onOpenFullReport(chapterId).
  Outputs: One labelled card. With no ranked concerns it says so kindly and offers the full report.
  Notes: Presentation only. Plain props, no store access, no genotype values. Every sentence comes from the ranked
  summary (reportSummary.ts); the text here is built by reportHome.ts. Evidence and "confirm first" are always text. When
  every listed result rests on the same evidence level, ONE line under "At a glance" says so and the identical pills are
  dropped; when levels differ each row keeps a pill, and the pill is a button that says what its level means.
  The accent colour marks the "Start here" callout and the first rank only. Styling lives in styles/components/report-home.css,
  report-hero-layout.css and report-evidence.css.
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-home.css';
  import '#lib/styles/components/report-hero-layout.css';
  import '#lib/styles/components/report-evidence.css';
  import type { ReportSummary } from '../../utils/reportSummary.types';
  import ConfidencePill from './ConfidencePill.svelte';
  import EvidenceLegend from './EvidenceLegend.svelte';
  import SummaryConcernCard from './SummaryConcernCard.svelte';
  import {
    firstSentence,
    heroHeadline,
    heroLead,
    sharedConfidence,
    sharedEvidenceLine,
    startHere,
  } from './reportHome';
  import { KIND_LABELS, pluralize, REVIEW_ALL_NOTE } from './summaryLabels';

  interface Props {
    summary: ReportSummary;
    /** Reveal the marker rows behind a result, by report link ids. */
    onJumpToMarker?: (linkIds: string[]) => void;
    /** Open a report chapter by id ('review' lists every result). */
    onOpenFullReport?: (chapterId: string) => void;
  }

  let { summary, onJumpToMarker, onOpenFullReport }: Props = $props();

  const uid = $props.id();

  let openRows = $state<Record<string, boolean>>({});

  let concerns = $derived(summary.concerns);
  let count = $derived(concerns.length);
  let start = $derived(startHere(concerns));
  let moreCount = $derived(Math.max(0, summary.more_concerns_count));
  let sharedLevel = $derived(sharedConfidence(concerns));
  let sharedLine = $derived(sharedEvidenceLine(concerns));
  let headlineId = $derived(`${uid}-headline`);
  let glanceId = $derived(`${uid}-glance`);
  let startId = $derived(`${uid}-start`);
</script>

<section class="ds-card ds-card--hero report-hero-card" aria-labelledby={headlineId} data-state={count > 0 ? 'ranked' : 'empty'}>
  <div class="report-hero-layout">
    <div class="report-hero-main">
      <div class="report-hero-intro">
        <div class="report-hero-words">
          <p class="ds-eyebrow">The short version</p>
          <h3 id={headlineId} class="ds-display report-hero-headline">{heroHeadline(count, moreCount)}</h3>
          <p class="ds-lead report-hero-lead">{heroLead(count)}</p>
        </div>

        {#if start}
          <div class="report-start" role="note" aria-labelledby={startId}>
            <p id={startId} class="report-start-label">Start here</p>
            <p class="report-start-todo">{start.todo}</p>
            <p class="report-start-about">About: {start.headline}</p>
          </div>
        {:else if onOpenFullReport}
          <p class="report-hero-more">
            <button type="button" class="report-button" onclick={() => onOpenFullReport?.('review')}>
              Open the full report
            </button>
          </p>
        {/if}
      </div>

      {#if count > 0}
        <div class="report-glance">
          <h4 id={glanceId} class="report-glance-title">At a glance</h4>
          {#if sharedLine && sharedLevel}
            <EvidenceLegend level={sharedLevel} line={sharedLine} />
          {/if}
          <p class="report-glance-note" role="note">{REVIEW_ALL_NOTE}</p>
          <ol class="report-glance-list" aria-labelledby={glanceId}>
            {#each concerns as concern (concern.concern_id)}
              {@const open = openRows[concern.concern_id] ?? false}
              {@const detailId = `${uid}-detail-${concern.rank}`}
              <li class="report-glance-row" data-kind={concern.kind} data-open={open}>
                <div class="report-glance-head">
                  <span class="report-glance-rank"><span class="summary-sr-only">Priority </span>{concern.rank}</span>
                  <div class="report-glance-main">
                    <p class="report-glance-name">{concern.headline}</p>
                    <p class="report-glance-line">{firstSentence(concern.why)}</p>
                    {#if concern.kind === 'confirm-first' || !sharedLevel}
                      <p class="report-glance-tags">
                        {#if concern.kind === 'confirm-first'}
                          <span class="summary-chip summary-kind-chip" data-kind={concern.kind}>{KIND_LABELS[concern.kind]}</span>
                        {/if}
                        {#if !sharedLevel}
                          <ConfidencePill confidence={concern.confidence} />
                        {/if}
                      </p>
                    {/if}
                  </div>
                  <div class="report-glance-side">
                    <button
                      type="button"
                      class="report-button"
                      aria-label="{open ? 'Close details' : 'Details'} for {concern.headline}"
                      aria-expanded={open}
                      aria-controls={detailId}
                      onclick={() => (openRows = { ...openRows, [concern.concern_id]: !open })}
                    >
                      {open ? 'Close' : 'Details'}
                    </button>
                  </div>
                </div>
                <div class="report-glance-detail" id={detailId} hidden={!open}>
                  <SummaryConcernCard {concern} {onJumpToMarker} embedded headingLevel={5} />
                </div>
              </li>
            {/each}
          </ol>
          {#if moreCount > 0}
            <p class="report-glance-more">
              <span>{moreCount} more {pluralize(moreCount, 'result is', 'results are')} in the full report.</span>
              {#if onOpenFullReport}
                <button type="button" class="report-button" onclick={() => onOpenFullReport?.('review')}>
                  See all results
                </button>
              {/if}
            </p>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</section>
