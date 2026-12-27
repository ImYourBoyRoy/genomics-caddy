<!-- ./src/lib/components/report/ReportSummary.svelte -->
<script lang="ts">
  /*
  Purpose: "Your summary" in full: a plain story of what stands out, the ranked concerns as numbered cards (with one
  calm "review with your doctor" line), a short "Before you take a medicine" block, a "Nutrients" block (when the report's
  nutrient insights are passed), what to eat and what to go easy on, goal callouts (lenses), and a fixed disclaimer. The Report tab shows
  it in parts (`part`): the ranked cards open inside the first screen (ReportHero), the medicine notes head Health & medicines,
  and the nutrients, food lists and goal callouts head Food & movement.
  Inputs: summary (ReportSummary), nutrients (NutrientInsights, optional), onJumpToMarker(linkIds), onOpenFullReport(chapterId),
  headingLevel, showTitle, part.
  Outputs: A labelled section. Renders an empty state in place of the ranked list when there are no
  concerns. Nothing is dropped: the note under the list says how many more results stay in the report
  and a button opens them.
  Notes: Plain props only, no store access, no genotype values. The ranking and every sentence are made
  upstream (reportSummary.ts); this component only lays them out. Medicine notes are optional (absent or empty
  hides the block) and never carry a rank number. Collapsed parts stay in the page with the hidden attribute and
  report-summary-print.css opens them for a paper copy.
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-summary-lists.css';
  import '#lib/styles/components/report-summary-print.css';
  import type { ReportSummary, SummaryLens } from '../../utils/reportSummary.types';
  import type { NutrientInsights } from '../../utils/nutrientInsights';
  import NutrientDetails from './NutrientDetails.svelte';
  import SummaryConcernCard from './SummaryConcernCard.svelte';
  import SummaryFoodLists from './SummaryFoodLists.svelte';
  import SummaryMedicineNotes from './SummaryMedicineNotes.svelte';
  import { pluralize, REVIEW_ALL_NOTE } from './summaryLabels';

  interface Props {
    summary: ReportSummary;
    /** The nutrients the DNA suggests paying attention to. Absent hides the "Nutrients" block (older callers). */
    nutrients?: NutrientInsights;
    /** Reveal the marker rows behind a concern or a food pick, by report link ids. */
    onJumpToMarker?: (linkIds: string[]) => void;
    /** Open a report chapter by id ('review' lists every result, 'food' every food idea). */
    onOpenFullReport?: (chapterId: string) => void;
    /** Level of "Your summary". Section titles use the next level, cards the one after. */
    headingLevel?: 2 | 3;
    /**
     * Show the "Your summary" heading. Turn it off inside a report chapter that already carries the same title,
     * so the page does not repeat it; the heading levels below it stay the same (no level is skipped).
     */
    showTitle?: boolean;
    /**
     * Which part to show. The Report tab places the parts where they belong: the ranked cards open inside the first screen,
     * 'medicine' heads Health & medicines, 'food' (nutrients, food lists, goal callouts) heads Food & movement.
     */
    part?: 'all' | 'medicine' | 'food';
  }

  let {
    summary,
    nutrients,
    onJumpToMarker,
    onOpenFullReport,
    headingLevel = 2,
    showTitle = true,
    part = 'all',
  }: Props = $props();

  const uid = $props.id();

  const LENS_QUESTIONS: Record<SummaryLens['lens_id'], string> = {
    'blood-sugar-weight': 'Watching blood sugar or weight? These habits help most.',
    heart: 'Watching your heart health? These habits help most.',
    'bones-and-muscle': 'Looking after your bones and muscles? These habits help most.',
  };

  let sectionLevel = $derived(Math.min(headingLevel + 1, 6) as 3 | 4);
  let cardLevel = $derived(Math.min(headingLevel + 2, 6) as 4 | 5);
  let titleId = $derived(`${uid}-title`);
  let concernsId = $derived(`${uid}-concerns`);

  let hasConcerns = $derived(summary.concerns.length > 0);
  let medicineNotes = $derived(summary.medicine_notes ?? []);
  let hasFood = $derived(summary.eat.length > 0 || summary.limit.length > 0);
  let moreCount = $derived(Math.max(0, summary.more_concerns_count));
  let picksById = $derived(new Map([...summary.eat, ...summary.limit].map((pick) => [pick.theme_id, pick])));

  function lensPicks(lens: SummaryLens) {
    return lens.theme_ids.flatMap((id) => {
      const pick = picksById.get(id);
      return pick ? [pick] : [];
    });
  }
</script>

<section
  class="report-summary"
  aria-labelledby={showTitle ? titleId : undefined}
  aria-label={showTitle ? undefined : 'Your summary'}
>
  <!-- One subtitle line only: inside the report chapter the chapter's own purpose line is the subtitle, so this
       header (title and honesty line) shows only when the section stands alone. -->
  {#if showTitle}
    <header class="summary-header">
      <svelte:element this={`h${headingLevel}`} id={titleId} class="summary-title">Your summary</svelte:element>
      <p class="summary-honesty">
        Plain-language notes from your DNA results. Not a diagnosis. Start with the first card.
      </p>
    </header>
  {/if}

  {#if part === 'all' && summary.narrative.length > 0}
    <div class="summary-narrative">
      {#each summary.narrative as paragraph, index (`${index}:${paragraph}`)}
        <p class="summary-narrative-paragraph">{paragraph}</p>
      {/each}
    </div>
  {/if}

  {#if part !== 'all'}
    <!-- The ranked results are on the first screen (ReportHero). -->
  {:else if hasConcerns}
    <section class="summary-block" aria-labelledby={concernsId}>
      <svelte:element this={`h${sectionLevel}`} id={concernsId} class="summary-section-title">
        What matters most
      </svelte:element>
      <p class="summary-review-note" role="note">{REVIEW_ALL_NOTE}</p>
      <ol class="summary-concerns">
        {#each summary.concerns as concern (concern.concern_id)}
          <li class="summary-concern-item">
            <SummaryConcernCard {concern} {onJumpToMarker} headingLevel={cardLevel} />
          </li>
        {/each}
      </ol>
      {#if moreCount > 0}
        <p class="summary-more">
          {moreCount} more {pluralize(moreCount, 'result', 'results')} {pluralize(moreCount, 'is', 'are')} in the full
          report.
          {#if onOpenFullReport}
            <button type="button" class="summary-link-button" onclick={() => onOpenFullReport?.('review')}>
              See all results
            </button>
          {/if}
        </p>
      {/if}
    </section>
  {:else}
    <div class="summary-empty" role="status">
      <p class="summary-empty-title">Nothing stood out as a top priority.</p>
      <p class="summary-empty-text">
        That does not mean nothing is there. Everything we checked is still in the full report.
      </p>
      {#if onOpenFullReport}
        <button type="button" class="summary-link-button" onclick={() => onOpenFullReport?.('review')}>
          Open the full report
        </button>
      {/if}
    </div>
  {/if}

  {#if part !== 'food'}
    <SummaryMedicineNotes notes={medicineNotes} headingLevel={sectionLevel} {onJumpToMarker} />
  {/if}

  {#if part !== 'medicine'}
  {#if nutrients}
    <NutrientDetails {nutrients} headingLevel={sectionLevel} {onJumpToMarker} />
  {/if}

  {#if hasFood}
    <SummaryFoodLists eat={summary.eat} limit={summary.limit} headingLevel={sectionLevel} {onJumpToMarker} />
    {#if onOpenFullReport && part === 'all'}
      <p class="summary-more">
        Every food idea is in the full report.
        <button type="button" class="summary-link-button" onclick={() => onOpenFullReport?.('food')}>
          See all food ideas
        </button>
      </p>
    {/if}
  {/if}

  {#each summary.lenses as lens (lens.lens_id)}
    {@const picks = lensPicks(lens)}
    <aside class="summary-lens" data-lens={lens.lens_id} aria-labelledby="{uid}-lens-{lens.lens_id}">
      <svelte:element this={`h${sectionLevel}`} id="{uid}-lens-{lens.lens_id}" class="summary-lens-title">
        {LENS_QUESTIONS[lens.lens_id] ?? lens.label}
      </svelte:element>
      <p class="summary-lens-blurb">
        <span class="summary-general-tag">General nutrition</span>
        {lens.blurb}
      </p>
      {#if picks.length > 0}
        <ul class="summary-lens-picks" aria-label="{lens.label} habits">
          {#each picks as pick (pick.theme_id)}
            <li class="summary-lens-pick">{pick.name}</li>
          {/each}
        </ul>
      {/if}
    </aside>
  {/each}
  {/if}

  {#if part === 'all'}<p class="summary-disclaimer" role="note">{summary.disclaimer}</p>{/if}
</section>
