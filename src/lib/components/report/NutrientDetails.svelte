<!-- ./src/lib/components/report/NutrientDetails.svelte -->
<script lang="ts">
  /*
  Purpose: The fuller "Nutrients" block inside "Details for each result". For every nutrient the reader's DNA singled
  out: what it does for everyday health, what the DNA tendency is in plain words, the evidence label (one shared line, or a pill that explains itself), which results it
  is based on, how to find out (the usual blood test), the everyday foods that supply it, and a caution where one
  belongs. One shared supplement line closes the block. With nothing singled out it says so honestly.
  Inputs: nutrients (NutrientInsights), headingLevel for the block title, onJumpToMarker(linkIds).
  Outputs: One labelled section with the id the first screen links to, and one list item per nutrient with its own id.
  Notes: Presentation only. Plain props, no store access, no genotype values. Foods are general nutrition and labelled so;
  they are never a DNA result. Iron that points to taking in more has no "eat more" list, only foods to go easy on.
  Styling lives in styles/components/report-nutrients.css.
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-summary-lists.css';
  import '#lib/styles/components/report-home.css';
  import '#lib/styles/components/report-nutrients.css';
  import {
    nutrientBasisLine,
    nutrientDetailId,
    nutrientNamesText,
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

  interface Props {
    nutrients: NutrientInsights;
    /** Level of the "Nutrients" title. Each nutrient name uses the next level. */
    headingLevel?: 2 | 3 | 4;
    onJumpToMarker?: (linkIds: string[]) => void;
  }

  let { nutrients, headingLevel = 3, onJumpToMarker }: Props = $props();

  const uid = $props.id();

  // One shared level is said once under the blurb (as on the first screen) and the per-nutrient pills are dropped.
  let sharedLevel = $derived(sharedConfidence(nutrients.items));
  let sharedLine = $derived(sharedEvidenceLine(nutrients.items));
  let rowLevel = $derived(Math.min(headingLevel + 1, 6) as 3 | 4 | 5);
  let titleId = $derived(`${uid}-title`);
</script>

<section id={SUMMARY_TARGET_IDS.nutrients} class="summary-block nutrient-details" aria-labelledby={titleId}>
  <svelte:element this={`h${headingLevel}`} id={titleId} class="summary-section-title">Nutrients</svelte:element>

  {#if nutrients.items.length > 0}
    <p class="summary-section-blurb">
      Nutrients your DNA suggests you may want to pay more attention to. {NUTRIENT_HONESTY}
    </p>
    {#if sharedLine && sharedLevel}
      <EvidenceLegend level={sharedLevel} line={sharedLine} />
    {/if}
    <ul class="nutrient-detail-list">
      {#each nutrients.items as nutrient (nutrient.id)}
        <li id={nutrientDetailId(nutrient.id)} class="nutrient-detail" data-nutrient={nutrient.id} data-direction={nutrient.direction}>
          <div class="nutrient-detail-head">
            <svelte:element this={`h${rowLevel}`} class="nutrient-detail-name">{nutrient.name}</svelte:element>
            {#if !sharedLevel}
              <ConfidencePill confidence={nutrient.confidence} />
            {/if}
          </div>
          <dl class="nutrient-detail-facts">
            <div class="nutrient-detail-fact">
              <dt>What it does</dt>
              <dd>{nutrient.role}</dd>
            </div>
            <div class="nutrient-detail-fact">
              <dt>What your DNA suggests</dt>
              <dd>{nutrient.tendency}</dd>
            </div>
            <div class="nutrient-detail-fact">
              <dt>How to find out</dt>
              <dd>{nutrient.find_out}</dd>
            </div>
          </dl>
          <p class="nutrient-detail-basis">
            {nutrientBasisLine(nutrient)}
            {#if onJumpToMarker && nutrient.basis_marker_link_ids.length > 0}
              <button
                type="button"
                class="summary-link-button"
                aria-label="View DNA basis for {nutrient.name}"
                onclick={() => onJumpToMarker?.([...nutrient.basis_marker_link_ids])}
              >
                View DNA basis
              </button>
            {/if}
          </p>

          {#if nutrient.foods.length > 0}
            <div class="nutrient-detail-foods">
              <p class="summary-general">
                <span class="summary-general-tag">General nutrition</span>
                <span class="summary-general-text">Everyday foods that supply {nutrient.short}</span>
              </p>
              <ul class="summary-food-chips" aria-label="Foods that supply {nutrient.name}">
                {#each nutrient.foods as food (food)}
                  <li class="summary-food-chip">{food}</li>
                {/each}
              </ul>
              {#if nutrient.foods_note}<p class="nutrient-detail-note">{nutrient.foods_note}</p>{/if}
            </div>
          {/if}

          {#if nutrient.go_easy.length > 0}
            <div class="nutrient-detail-foods">
              <p class="summary-general">
                <span class="summary-general-tag">General nutrition</span>
                <span class="summary-general-text">Go easy on foods with extra {nutrient.short} added</span>
              </p>
              <ul class="summary-food-chips" aria-label="Foods to go easy on for {nutrient.name}">
                {#each nutrient.go_easy as food (food)}
                  <li class="summary-food-chip">{food}</li>
                {/each}
              </ul>
            </div>
          {/if}

          {#if nutrient.caution}
            <p class="nutrient-detail-caution" role="note">{nutrient.caution}</p>
          {/if}
        </li>
      {/each}
    </ul>
    <p class="summary-general-note" role="note">{SUPPLEMENT_CAVEAT}</p>
    {#if nutrients.looked_at.length > 0}
      <p class="summary-section-blurb nutrient-looked-at">
        We also checked results about {nutrientNamesText(nutrients.looked_at)}. Studies do not yet say which way
        those point, so we did not single them out.
      </p>
    {/if}
  {:else}
    <p class="nutrient-detail-none">{NUTRIENT_FALLBACK_TITLE}</p>
    <p class="summary-section-blurb">{NUTRIENT_FALLBACK_LINE}</p>
    {#if nutrients.looked_at.length > 0}
      <p class="summary-section-blurb nutrient-looked-at">
        We did check results about {nutrientNamesText(nutrients.looked_at)}. Studies do not yet say which way those
        point, so we did not single them out.
      </p>
    {/if}
  {/if}
</section>
