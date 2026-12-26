<!-- ./src/lib/components/report/ReportContextLine.svelte -->
<script lang="ts">
  /*
  Purpose: One slim, muted line that replaces the old row of overview tiles: how many report markers were checked (with
  an info tooltip) and the four finding counts as plain text links ("9 to review first, 21 worth a closer look, ...").
  Inputs: generatedReport (for the counts), foundMarkersCount, totalMarkersChecked, activeFocus, onSelectFocus(focus).
  Outputs: A labelled group. Each count is a button that lists those findings in "All markers" (same filter as before).
  Notes: Coverage is for the curated report markers, not the whole genome; the tooltip says so and that a missing result
  is unknown. Plain labels only ("Review first" counts the top nine of the queue, as the old tile did). Hidden on paper.
  Styling lives in styles/components/report-home.css.
  */
  import '#lib/styles/components/report-home.css';
  import type { GeneratedReport } from '../../types/genomics';
  import Tooltip from '../common/Tooltip.svelte';
  import { computeReportOverviewStats, type ReportFocus } from '../../utils/reportOverview';
  import { contextCountLabels, coverageText } from './reportHome';

  interface Props {
    generatedReport: GeneratedReport;
    foundMarkersCount: number;
    totalMarkersChecked: number;
    activeFocus?: ReportFocus;
    onSelectFocus?: (focus: ReportFocus) => void;
  }

  let { generatedReport, foundMarkersCount, totalMarkersChecked, activeFocus = 'all', onSelectFocus }: Props = $props();

  let stats = $derived(computeReportOverviewStats(generatedReport));
  // "Review first" shows the top of the queue (at most nine), as the old tile did; the filter lists every one of them.
  let queueCount = $derived(Math.min(stats.priority, 9));
  let counts = $derived(
    contextCountLabels({
      priority: queueCount,
      higherConcern: stats.higherConcern,
      context: stats.context,
      protective: stats.protective,
    }),
  );

  const HINTS: Record<'priority' | 'higher_concern' | 'context' | 'protective', string> = {
    priority: 'Show the findings to read first',
    higher_concern: 'Show the findings that are worth a closer look',
    context: 'Show the background findings that add context',
    protective: 'Show the possible positives',
  };
</script>

<div class="report-context no-print" role="group" aria-label="About these results">
  <p class="report-context-coverage">
    <span>{coverageText(foundMarkersCount, totalMarkersChecked)}</span>
    <Tooltip
      label="What does this mean?"
      description="This is the share of curated report markers with a usable DNA result. It is not the share of your whole genome that was read or the chance of a disease. Missing results are unknown."
      interactiveChildren
    >
      <button type="button" class="report-context-info" aria-label="Explain how many markers were checked">
        <span aria-hidden="true">ⓘ</span>
      </button>
    </Tooltip>
  </p>
  <ul class="report-context-counts" aria-label="Findings by type. Select one to list them.">
    {#each counts as item (item.key)}
      <li>
        <button
          type="button"
          class="report-context-link"
          class:report-context-active={activeFocus === item.key}
          aria-pressed={activeFocus === item.key}
          title={HINTS[item.key]}
          disabled={!onSelectFocus}
          onclick={() => onSelectFocus?.(item.key)}
        >
          {item.text}
        </button>
      </li>
    {/each}
  </ul>
</div>
