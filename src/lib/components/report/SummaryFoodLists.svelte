<!-- ./src/lib/components/report/SummaryFoodLists.svelte -->
<script lang="ts">
  /*
  Purpose: The "What to eat" and "What to go easy on" lists of "Your summary" as scannable rows: a plain
  name, the concrete everyday foods as chips, one plain line, a text confidence chip, a small
  "General nutrition" label for the helps-with areas, and "View DNA basis".
  Inputs: eat and limit (SummaryFoodPick[]), headingLevel for the two list titles, onJumpToMarker(linkIds).
  Outputs: Up to two sections. Inside each, picks that rest on a specific DNA result come first; broad
  healthy habits sit behind a collapsed disclosure with a count. Renders nothing when both lists are empty.
  Notes: Plain props only, no store access, no genotype values. The "Helps with" line is general
  nutrition and is visibly labelled so; it is never a DNA claim. When a list has no specific picks, there is no
  tier heading: one line says the picks are general healthy habits, the rows drop the per-row tag (the Helps with
  text stays) and the picks are shown open (a closed disclosure would hide the whole list). The general tier stays
  in the page with the hidden attribute while closed, so aria-controls always points at it and a printed report
  shows it (report-summary-print.css).
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-summary-lists.css';
  import type { SummaryFoodPick } from '../../utils/reportSummary.types';
  import { SUMMARY_TARGET_IDS } from './reportHome';
  import { benefitText, CONFIDENCE_LABELS, CONFIDENCE_MARKS } from './summaryLabels';

  interface Props {
    eat?: SummaryFoodPick[];
    limit?: SummaryFoodPick[];
    /** Heading level of "What to eat" and "What to go easy on". Tier headings use the next level, row names the one after. */
    headingLevel?: 2 | 3 | 4;
    onJumpToMarker?: (linkIds: string[]) => void;
  }

  let { eat = [], limit = [], headingLevel = 3, onJumpToMarker }: Props = $props();

  const uid = $props.id();

  const LISTS = [
    { key: 'eat', title: 'What to eat', blurb: 'Eat more of these everyday foods.' },
    { key: 'limit', title: 'What to go easy on', blurb: 'Go easier on these. You do not have to cut them out.' },
  ] as const;

  let generalOpen = $state<Record<'eat' | 'limit', boolean>>({ eat: false, limit: false });

  let tierLevel = $derived(Math.min(headingLevel + 1, 6) as 3 | 4 | 5);
  let rowLevel = $derived(Math.min(headingLevel + 2, 6) as 4 | 5 | 6);

  function picksFor(key: 'eat' | 'limit'): SummaryFoodPick[] {
    return key === 'eat' ? eat : limit;
  }
  const specificOf = (picks: SummaryFoodPick[]) => picks.filter((pick) => pick.specificity === 'specific');
  const generalOf = (picks: SummaryFoodPick[]) => picks.filter((pick) => pick.specificity !== 'specific');
</script>

{#snippet row(pick: SummaryFoodPick, showTag: boolean)}
  {@const helps = benefitText(pick.helps_with)}
  <li class="summary-food-row" data-polarity={pick.polarity} data-specificity={pick.specificity}>
    <div class="summary-food-main">
      <svelte:element this={`h${rowLevel}`} class="summary-food-name">{pick.name}</svelte:element>
      <span class="summary-chip summary-confidence-chip" data-confidence={pick.confidence}>
        <span class="summary-confidence-marks" aria-hidden="true">{CONFIDENCE_MARKS[pick.confidence]}</span>
        {CONFIDENCE_LABELS[pick.confidence]}
      </span>
    </div>
    {#if pick.foods.length > 0}
      <ul class="summary-food-chips" aria-label="Everyday foods for {pick.name}">
        {#each pick.foods as food, index (`${index}:${food}`)}
          <li class="summary-food-chip">{food}</li>
        {/each}
      </ul>
    {/if}
    <p class="summary-food-line">{pick.one_line}</p>
    {#if helps}
      <p class="summary-general">
        {#if showTag}
          <span class="summary-general-tag">General nutrition</span>
        {/if}
        <span class="summary-general-text">Helps with: {helps}</span>
      </p>
    {/if}
    {#if onJumpToMarker && pick.basis_marker_link_ids.length > 0}
      <button
        type="button"
        class="summary-link-button"
        aria-label="View DNA basis for {pick.name}"
        onclick={() => onJumpToMarker?.([...pick.basis_marker_link_ids])}
      >
        View DNA basis
      </button>
    {/if}
  </li>
{/snippet}

{#if eat.length > 0 || limit.length > 0}
  <div class="summary-food-lists">
    {#each LISTS as list (list.key)}
      {@const picks = picksFor(list.key)}
      {#if picks.length > 0}
        {@const specific = specificOf(picks)}
        {@const general = generalOf(picks)}
        {@const baseId = `${uid}-${list.key}`}
        {@const allGeneral = specific.length === 0}
        <section
          id={SUMMARY_TARGET_IDS[list.key]}
          class="summary-food-list"
          data-polarity={list.key}
          aria-labelledby="{baseId}-title"
        >
          <svelte:element this={`h${headingLevel}`} id="{baseId}-title" class="summary-section-title">
            {list.title}
          </svelte:element>
          <p class="summary-section-blurb">{list.blurb}</p>

          {#if allGeneral}
            <!-- Nothing here rests on a specific DNA result: say so once, with no tier heading and no per-row tag. -->
            <p class="summary-general-note">These are general healthy habits, not a specific DNA result.</p>
            <ul class="summary-food-rows" aria-label="{list.title}: general healthy habits">
              {#each general as pick (pick.theme_id)}
                {@render row(pick, false)}
              {/each}
            </ul>
          {:else}
            <div class="summary-tier">
              <svelte:element this={`h${tierLevel}`} class="summary-tier-title">
                Based on a specific DNA result
                <span class="summary-count">{specific.length}</span>
              </svelte:element>
              <ul class="summary-food-rows">
                {#each specific as pick (pick.theme_id)}
                  {@render row(pick, true)}
                {/each}
              </ul>
            </div>

            {#if general.length > 0}
              <div class="summary-tier" data-tier="general">
                <svelte:element this={`h${tierLevel}`} class="summary-tier-title summary-tier-toggle-title">
                  <button
                    type="button"
                    class="summary-tier-toggle"
                    aria-expanded={generalOpen[list.key]}
                    aria-controls="{baseId}-general"
                    onclick={() => (generalOpen = { ...generalOpen, [list.key]: !generalOpen[list.key] })}
                  >
                    <span class="summary-tier-caret" aria-hidden="true">{generalOpen[list.key] ? '▾' : '▸'}</span>
                    General healthy habits your results lean toward ({general.length})
                  </button>
                </svelte:element>
                <div class="summary-collapsed" id="{baseId}-general" hidden={!generalOpen[list.key]}>
                  <ul class="summary-food-rows">
                    {#each general as pick (pick.theme_id)}
                      {@render row(pick, true)}
                    {/each}
                  </ul>
                </div>
              </div>
            {/if}
          {/if}
        </section>
      {/if}
    {/each}
  </div>
{/if}
