<!-- ./src/lib/components/report/ReportHeader.svelte -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import '#lib/styles/components/report-home.css';
  import type { GeneratedReport } from '../../types/genomics';
  import { computeReportOverviewStats, type ReportOverviewStats } from '../../utils/reportOverview';

  /*
  Module Docstring:
  Purpose: The title row of the Report tab: a small "Your results" eyebrow, a display title, and the report actions
  (one primary "Save personal report" button and a quiet "Share or export" menu) passed in as a snippet.
  Responsibilities:
  - Show the title row for every reading mode.
  - In the Clinical and Compare reading modes only, keep the data-quality card (usable calls out of marker checks, the
    report description and the aggregate finding line). The Simple mode shows the hero, the quick cards and the slim
    context line instead (ReportHero, ReportQuickCards, ReportContextLine).
  Key Inputs: generatedReport, foundMarkersCount, totalMarkersChecked, presentationMode, title, actions.
  Key Outputs: Title row element (and the Clinical or Compare data-quality card).
  Operational Notes: Coverage is for curated report markers, not the whole genome. The row has no width of its own:
  the shared page frame sets it. Styling of the title row lives in styles/components/report-home.css.
  */

  interface Props {
    generatedReport: GeneratedReport;
    foundMarkersCount: number;
    totalMarkersChecked: number;
    presentationMode?: "simple" | "clinical" | "compare";
    /** The display title. The default is the plain "Your DNA summary". */
    title?: string;
    /** The report actions on the right of the title row. */
    actions?: Snippet;
  }

  let {
    generatedReport,
    foundMarkersCount,
    totalMarkersChecked,
    presentationMode = "simple",
    title = "Your DNA summary",
    actions,
  }: Props = $props();

  let reportStats = $derived<ReportOverviewStats>(computeReportOverviewStats(generatedReport));

  function computeSummaryLine(stats: ReportOverviewStats): string {
    const high = stats.higherConcern;
    const mod = Math.max(0, stats.priority - stats.higherConcern);
    const prot = stats.protective;
    const parts = [];
    if (high > 0) parts.push(`${high} stronger ${high === 1 ? 'association' : 'associations'}`);
    if (mod > 0) parts.push(`${mod} possible ${mod === 1 ? 'association' : 'associations'}`);
    if (prot > 0) parts.push(`${prot} protective ${prot === 1 ? 'variant' : 'variants'}`);

    if (parts.length === 0) return "No active associations or protective variants detected.";
    return parts.join(', ') + ' among curated pack markers.';
  }

  let summaryLine = $derived(computeSummaryLine(reportStats));
</script>

<div class="report-top" data-presentation-mode={presentationMode}>
  <div class="report-top-title">
    <p class="ds-eyebrow">Your results</p>
    <h2 class="ds-display report-top-heading">{title}</h2>
  </div>
  {#if actions}
    <div class="report-top-actions no-print">
      {@render actions()}
    </div>
  {/if}
</div>

{#if presentationMode !== 'simple'}
  <div class="report-header card" data-presentation-mode={presentationMode}>
    <div class="report-quality-summary" aria-label="Report data quality summary">
      <span class="quality-kicker">Curated DNA marker calls</span>
      {#if totalMarkersChecked > 0}
        <strong>{foundMarkersCount.toLocaleString()} / {totalMarkersChecked.toLocaleString()}</strong>
        <span>usable calls / marker checks</span>
        <span class="quality-note">A missing call is unknown</span>
      {:else}
        <strong>—</strong>
        <span>No curated marker checks available</span>
      {/if}
    </div>
    <div class="report-desc">
      <div class="header-title-row">
        <h3>{generatedReport.title}</h3>
      </div>
      <p>{generatedReport.description}</p>
      <span class="overall-summary" aria-label="Report finding summary">{summaryLine}</span>
    </div>
  </div>
{/if}

<style>
  /* The Clinical and Compare data-quality card. No width of its own: the shared page frame sets it. */
  .quality-kicker {
    color: var(--text-primary);
    font-size: var(--ds-fs-label);
    font-weight: var(--ds-fw-bold);
    letter-spacing: var(--ds-tracking-label);
    text-transform: uppercase;
  }

  .report-quality-summary {
    display: flex;
    flex: 0 0 170px;
    flex-direction: column;
    gap: var(--ds-s-1);
    padding: var(--ds-s-4);
    border: 1px solid var(--border-color);
    border-radius: var(--ds-r-md);
    background: var(--surface-subtle);
  }

  .report-quality-summary strong {
    color: var(--accent);
    font-size: var(--ds-fs-title);
    line-height: 1;
  }

  .report-quality-summary > span:not(.quality-kicker) {
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    line-height: 1.4;
  }

  .quality-note {
    margin-top: var(--ds-s-1);
  }

  .header-title-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    flex-wrap: wrap;
    gap: var(--ds-s-3);
    margin-bottom: var(--ds-s-2);
  }
  .header-title-row h3 {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .report-desc {
    flex: 1 1 auto;
    min-width: 0;
  }

  .overall-summary {
    display: block;
    max-width: 100%;
    margin-top: var(--ds-s-2);
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .report-desc > p {
    overflow-wrap: anywhere;
  }

  @media (max-width: 720px) {
    .report-header {
      align-items: stretch;
      flex-direction: column;
    }

    .report-quality-summary {
      flex-basis: auto;
    }
  }
</style>
