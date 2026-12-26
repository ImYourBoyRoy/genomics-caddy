<!-- ./src/lib/components/report/NutrientAttentionCard.svelte -->
<script lang="ts">
  /*
  Purpose: "Nutrients worth attention", the card under the hero. It names the nutrients the reader's DNA suggests they
  may want to pay more attention to (up to four), each with one plain line on the DNA tendency, an evidence label that
  explains itself (one shared line when every nutrient agrees), and a Details button to the full nutrient block. Foods are not listed here: they sit in the "Foods that supply
  these" card beside it, each food showing the nutrient it is for.
  Inputs: nutrients (NutrientInsights from nutrientInsights.ts), onJumpToTarget(domId).
  Outputs: One labelled card. With no nutrient singled out it says so honestly and that the usual basics still apply.
  Notes: Presentation only. Plain props, no store access, no genotype values. The nutrient list and every sentence come
  from nutrientInsights.ts and nutrientInsightRules.ts; the evidence label is the existing tier's label, shown by the shared ConfidencePill and EvidenceLegend.
  A tendency is never a diagnosis and the supplement caveat is said once. Styling lives in styles/components/report-nutrients.css.
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-home.css';
  import '#lib/styles/components/report-hero-layout.css';
  import '#lib/styles/components/report-nutrients.css';
  import {
    cardNutrients,
    nutrientDetailId,
    type NutrientInsights,
  } from '../../utils/nutrientInsights';
  import {
    NUTRIENT_FALLBACK_LINE,
    NUTRIENT_FALLBACK_TITLE,
    NUTRIENT_HONESTY,
    SUPPLEMENT_CAVEAT,
  } from '../../utils/nutrientInsightRules';
  import ConfidencePill from './ConfidencePill.svelte';
  import EvidenceLegend from './EvidenceLegend.svelte';
  import { sharedConfidence, sharedEvidenceLine, SUMMARY_TARGET_IDS } from './reportHome';
  import { pluralize } from './summaryLabels';

  interface Props {
    nutrients: NutrientInsights;
    /** Open the "Details for each result" chapter and scroll to this element id. */
    onJumpToTarget?: (domId: string) => void;
  }

  let { nutrients, onJumpToTarget }: Props = $props();

  const uid = $props.id();

  let shown = $derived(cardNutrients(nutrients));
  // The same rule as the first screen's rows: when every listed nutrient rests on one level, say it once and drop the pills.
  let sharedLevel = $derived(sharedConfidence(shown));
  let sharedLine = $derived(sharedEvidenceLine(shown));
  let hiddenCount = $derived(Math.max(0, nutrients.items.length - shown.length));
  let titleId = $derived(`${uid}-title`);
</script>

<section
  class="ds-card report-nutrients"
  aria-labelledby={titleId}
  data-state={shown.length > 0 ? 'singled-out' : 'none'}
>
  <p class="ds-eyebrow">From your DNA</p>
  <h3 id={titleId} class="report-nutrients-title">Nutrients worth attention</h3>

  {#if shown.length > 0}
    <p class="ds-small report-nutrients-honesty">{NUTRIENT_HONESTY}</p>
    {#if sharedLine && sharedLevel}
      <EvidenceLegend level={sharedLevel} line={sharedLine} />
    {/if}
    <ul class="report-nutrient-list">
      {#each shown as nutrient (nutrient.id)}
        <li class="report-nutrient-row" data-nutrient={nutrient.id}>
          <div class="report-nutrient-main">
            <p class="report-nutrient-name">{nutrient.name}</p>
            <p class="report-nutrient-line">{nutrient.tendency}</p>
            {#if !sharedLevel}
              <p class="report-nutrient-tags">
                <ConfidencePill confidence={nutrient.confidence} />
              </p>
            {/if}
          </div>
          {#if onJumpToTarget}
            <div class="report-nutrient-side">
              <button
                type="button"
                class="report-button"
                aria-label="Details for {nutrient.name}"
                onclick={() => onJumpToTarget?.(nutrientDetailId(nutrient.id))}
              >
                Details
              </button>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    {#if hiddenCount > 0}
      <p class="ds-small report-nutrients-more">
        {hiddenCount} more {pluralize(hiddenCount, 'nutrient is', 'nutrients are')} in the details.
        {#if onJumpToTarget}
          <button type="button" class="report-button" onclick={() => onJumpToTarget?.(SUMMARY_TARGET_IDS.nutrients)}>
            See all nutrients
          </button>
        {/if}
      </p>
    {/if}
    <p class="ds-small report-nutrients-caveat" role="note">{SUPPLEMENT_CAVEAT}</p>
  {:else}
    <p class="report-nutrients-none">{NUTRIENT_FALLBACK_TITLE}</p>
    <p class="ds-small report-nutrients-honesty">{NUTRIENT_FALLBACK_LINE}</p>
  {/if}
</section>
