<!-- ./src/lib/components/report/ReportQuickCards.svelte -->
<script lang="ts">
  /*
  Purpose: A row of three small cards under the nutrient card: "Foods that supply these" (everyday foods, each showing
  the nutrient it is for, such as "salmon (omega-3)"), "Go easy on" (a few everyday foods, each idea with WHY it is there)
  and "Before you take a medicine" (how many notes, one calm line). Each links into the full block in the "Details for each
  result" chapter.
  Inputs: summary (ReportSummary), nutrients (NutrientInsights, optional), limitThemes (the plan's food themes, only to read
  their gene lists for the "why"), onJumpToTarget(domId).
  Outputs: One labelled region with three cards. When no nutrient was singled out, the first card is the general list,
  titled "Foods to lean on" and labelled "General healthy eating (not from your DNA)". A card with nothing to show says so
  plainly and has no link.
  Notes: Presentation only. Foods are general nutrition, not a DNA result, and are labelled so. The first card never
  shows a food without the nutrient it supplies; its general fallback shows only the summary's general picks, so a
  food tied to a specific result is never called "not from your DNA". The medicine card never says a medicine is safe or
  unsafe. Plain props, no store access. Styling lives in styles/components/report-quick-cards.css, report-home.css (print) and report-nutrients.css.
  */
  import '#lib/styles/components/report-home.css';
  import '#lib/styles/components/report-quick-cards.css';
  import '#lib/styles/components/report-nutrients.css';
  import { GENERAL_FOODS_LABEL } from '../../utils/nutrientInsightRules';
  import {
    cardNutrients,
    EMPTY_NUTRIENT_INSIGHTS,
    nutrientChipText,
    nutrientFoodChips,
    type NutrientInsights,
  } from '../../utils/nutrientInsights';
  import type { ReportSummary } from '../../utils/reportSummary.types';
  import {
    foodExamples,
    foodTargetId,
    limitGroups,
    medicineCardLine,
    medicineCountText,
    SUMMARY_TARGET_IDS,
  } from './reportHome';

  interface Props {
    summary: ReportSummary;
    /** The nutrients the first screen names. Absent means none, and the first card is the general list. */
    nutrients?: NutrientInsights;
    /** The plan's food themes. Only their gene lists are read, to say why a "go easy on" idea is there. */
    limitThemes?: readonly { theme_id: string; basis_genes: readonly string[] }[];
    /** Open the "Details for each result" chapter and scroll to this element id. */
    onJumpToTarget?: (domId: string) => void;
  }

  let { summary, nutrients = EMPTY_NUTRIENT_INSIGHTS, limitThemes = [], onJumpToTarget }: Props = $props();

  let shownNutrients = $derived(cardNutrients(nutrients));
  let nutrientChips = $derived(nutrientFoodChips(shownNutrients));
  let hasNutrientFoods = $derived(nutrientChips.length > 0);
  // The general list: only picks that do not rest on a specific result, so the "not from your DNA" label is true.
  let generalFoods = $derived(foodExamples(summary.eat.filter((pick) => pick.specificity !== 'specific')));
  let limitList = $derived(limitGroups(summary.limit, limitThemes, 2));
  let eatTarget = $derived(foodTargetId(summary, 'eat'));
  let limitTarget = $derived(foodTargetId(summary, 'limit'));
  let medicineCount = $derived((summary.medicine_notes ?? []).length);
</script>

<section class="report-quick" aria-label="Foods and medicines at a glance">
  <ul class="report-quick-grid">
    <li class="ds-card report-quick-card" data-card="eat" data-source={hasNutrientFoods ? 'nutrients' : 'general'}>
      {#if hasNutrientFoods}
        <h3 class="ds-card-title">Foods that supply these</h3>
        <p class="ds-small report-quick-tag">Everyday foods for the nutrients above. General nutrition, not a DNA result.</p>
        <ul class="report-quick-chips" aria-label="Foods that supply the nutrients above">
          {#each nutrientChips.slice(0, 5) as chip (chip.food)}
            <li class="report-quick-chip">{nutrientChipText(chip)}</li>
          {/each}
        </ul>
        {#if onJumpToTarget}
          <button type="button" class="report-link-button" onclick={() => onJumpToTarget?.(SUMMARY_TARGET_IDS.nutrients)}>
            See what each nutrient does
          </button>
        {/if}
      {:else}
        <h3 class="ds-card-title">Foods to lean on</h3>
        <p class="ds-small report-quick-tag">{GENERAL_FOODS_LABEL}</p>
        {#if generalFoods.length > 0}
          <ul class="report-quick-chips" aria-label="Examples of general healthy foods">
            {#each generalFoods as food (food)}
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
      {/if}
    </li>

    <li class="ds-card report-quick-card" data-card="limit">
      <h3 class="ds-card-title">Go easy on</h3>
      {#if limitList.length > 0}
        <p class="ds-small report-quick-tag">General nutrition, with the result each idea comes from.</p>
        <ul class="report-quick-reasons" aria-label="Foods to go easy on, and why">
          {#each limitList as group (group.theme_id)}
            <li class="report-quick-reason">
              <p class="report-quick-reason-name">{group.name}</p>
              <ul class="report-quick-chips" aria-label="Examples for {group.name}">
                {#each group.foods as food (food)}
                  <li class="report-quick-chip">{food}</li>
                {/each}
              </ul>
              <p class="ds-small report-quick-why">{group.reason}</p>
            </li>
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
