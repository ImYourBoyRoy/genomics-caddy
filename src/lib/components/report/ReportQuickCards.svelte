<!-- ./src/lib/components/report/ReportQuickCards.svelte -->
<script lang="ts">
  /*
  Purpose: A row of three small cards under the hero: "Foods to lean on" (a few everyday examples), "Go easy on" (a few
  everyday examples) and "Before you take a medicine" (how many notes, one calm line). Each links into the full block
  in the "Details for each result" chapter.
  Inputs: summary (ReportSummary), onJumpToTarget(domId).
  Outputs: One labelled region with three cards. A card with nothing to show says so plainly and has no link.
  Notes: Presentation only. The foods are the existing picks' own examples (general nutrition, not a DNA result, and the
  full block labels them so). The medicine card never says a medicine is safe or unsafe. Plain props, no store access.
  Styling lives in styles/components/report-home.css.
  */
  import '#lib/styles/components/report-home.css';
  import type { ReportSummary } from '../../utils/reportSummary.types';
  import {
    foodExamples,
    foodTargetId,
    medicineCardLine,
    medicineCountText,
    SUMMARY_TARGET_IDS,
  } from './reportHome';

  interface Props {
    summary: ReportSummary;
    /** Open the "Details for each result" chapter and scroll to this element id. */
    onJumpToTarget?: (domId: string) => void;
  }

  let { summary, onJumpToTarget }: Props = $props();

  let eatFoods = $derived(foodExamples(summary.eat));
  let limitFoods = $derived(foodExamples(summary.limit));
  let eatTarget = $derived(foodTargetId(summary, 'eat'));
  let limitTarget = $derived(foodTargetId(summary, 'limit'));
  let medicineCount = $derived((summary.medicine_notes ?? []).length);
</script>

<section class="report-quick" aria-label="Foods and medicines at a glance">
  <ul class="report-quick-grid">
    <li class="ds-card report-quick-card" data-card="eat">
      <h3 class="ds-card-title">Foods to lean on</h3>
      {#if eatFoods.length > 0}
        <ul class="report-quick-chips" aria-label="Examples of foods to lean on">
          {#each eatFoods as food (food)}
            <li class="report-quick-chip">{food}</li>
          {/each}
        </ul>
      {:else}
        <p class="ds-small">No food ideas stood out.</p>
      {/if}
      {#if onJumpToTarget && eatTarget}
        {@const target = eatTarget}
        <button type="button" class="report-link-button" onclick={() => onJumpToTarget?.(target)}>
          See all foods to lean on
        </button>
      {/if}
    </li>

    <li class="ds-card report-quick-card" data-card="limit">
      <h3 class="ds-card-title">Go easy on</h3>
      {#if limitFoods.length > 0}
        <ul class="report-quick-chips" aria-label="Examples of foods to go easy on">
          {#each limitFoods as food (food)}
            <li class="report-quick-chip">{food}</li>
          {/each}
        </ul>
      {:else}
        <p class="ds-small">Nothing in particular stood out.</p>
      {/if}
      {#if onJumpToTarget && limitTarget}
        {@const target = limitTarget}
        <button type="button" class="report-link-button" onclick={() => onJumpToTarget?.(target)}>
          See all foods to go easy on
        </button>
      {/if}
    </li>

    <li class="ds-card report-quick-card" data-card="medicine">
      <h3 class="ds-card-title">Before you take a medicine</h3>
      {#if medicineCount > 0}
        <p class="report-quick-count">{medicineCountText(medicineCount)}</p>
      {/if}
      <p class="ds-small report-quick-line">{medicineCardLine(medicineCount)}</p>
      {#if onJumpToTarget && medicineCount > 0}
        <button type="button" class="report-link-button" onclick={() => onJumpToTarget?.(SUMMARY_TARGET_IDS.medicine)}>
          See the medicine notes
        </button>
      {/if}
    </li>
  </ul>
</section>
