<!-- ./src/lib/components/report/EvidenceLegend.svelte -->
<script lang="ts">
  /*
  Purpose: The one line that says an evidence level once when every result in a list rests on the same level ("All five rest on
  moderate evidence (several studies agree, not yet strong)."), so a list does not repeat five identical pills. Used above the
  "At a glance" rows and above the nutrient lists; the parent hides the per-row pills while this line is shown.
  Inputs: level (the shared evidence level), line (the sentence from sharedEvidenceLine in reportHome.ts).
  Outputs: One paragraph with the level's dots (decoration, aria-hidden) and the sentence.
  Notes: Presentation only, no store access, no genotype values. The words carry the meaning. Styling: report-evidence.css.
  */
  import '#lib/styles/components/report-evidence.css';
  import type { SummaryConfidence } from '../../utils/reportSummary.types';
  import { CONFIDENCE_MARKS } from './summaryLabels';

  interface Props {
    level: SummaryConfidence;
    line: string;
  }

  let { level, line }: Props = $props();
</script>

<p class="evidence-legend">
  <span class="evidence-legend-marks" aria-hidden="true">{CONFIDENCE_MARKS[level]}</span>
  <span>{line}</span>
</p>
