<!-- ./src/lib/components/report/RecommendationThemeCard.svelte -->
<script lang="ts">
  /*
  Purpose: One grouped recommendation (a RecommendationTheme) as a single calm card: a polarity chip
  (Lean toward / Limit / Keep an eye on), a bold action-first headline, one plain sentence, a short
  list of examples, and ONE compact "Based on" line so the DNA basis is shown once instead of being
  repeated on a dozen near-identical cards.
  Inputs: theme (RecommendationTheme), onJumpToMarker(linkIds) to reveal the marker rows, headingLevel.
  Outputs: An article with a "View DNA basis" button and an expander ("Show the N ideas behind this")
  that lists every merged idea and the full gene list, so nothing the engine merged is hidden.
  Food guide: when theme.guide is present the card leads with the guide's plain words, shows the foods as
  labelled groups of chips, a "Try this" line, a visible "Watch out" caution, a "Why it helps" line tagged
  "General nutrition" (never a DNA claim) and a "What do these words mean?" disclosure. Without a guide
  the card renders exactly as before (the example chips). A specificity chip shows when theme.specificity is set.
  Notes: Plain props only, no store access, no genotype values. Gene names are supporting text: at
  most three are shown on the basis line, then "+N". Conflicts show as a gentle note and
  needs_clinician as a "Check with your doctor first" note.
  */
  import '#lib/styles/components/recommendation-themes.css';
  import '#lib/styles/components/recommendation-theme-guide.css';
  import type { RecommendationTheme, RecommendationThemePolarity } from '../../utils/recommendationThemes.types';
  import { benefitText } from './summaryLabels';

  interface Props {
    theme: RecommendationTheme;
    /** Reveal the marker rows behind this card, by report link ids. */
    onJumpToMarker?: (linkIds: string[]) => void;
    /** Heading level for the headline (the group label above it should be one level higher). */
    headingLevel?: 3 | 4 | 5 | 6;
  }

  let { theme, onJumpToMarker, headingLevel = 4 }: Props = $props();

  const uid = $props.id();
  const MAX_EXAMPLES = 6;
  const MAX_GENES_SHOWN = 3;

  const POLARITY_LABELS: Record<RecommendationThemePolarity, string> = {
    do: 'Lean toward',
    limit: 'Limit',
    watch: 'Keep an eye on',
  };

  const SPECIFICITY_LABELS = {
    specific: 'Based on a specific DNA result',
    general: 'General healthy habit',
  } as const;

  let open = $state(false);
  let termsOpen = $state(false);

  let guide = $derived(theme.guide);
  let foodGroups = $derived((guide?.food_groups ?? []).filter((group) => group.foods.length > 0));
  let terms = $derived(guide?.terms ?? []);
  let helpsWith = $derived(benefitText(theme.helps_with ?? guide?.helps_with ?? []));
  let termsId = $derived(`${uid}-terms`);

  let examples = $derived(theme.examples.slice(0, MAX_EXAMPLES));
  let shownGenes = $derived(theme.basis_genes.slice(0, MAX_GENES_SHOWN));
  let hiddenGeneCount = $derived(Math.max(0, theme.basis_genes.length - MAX_GENES_SHOWN));
  let ideaCount = $derived(theme.merged_names.length);
  // Nothing to expand when the card stands for one idea and every gene is already on the basis line.
  let canExpand = $derived(ideaCount > 1 || hiddenGeneCount > 0);
  let canJump = $derived(!!onJumpToMarker && theme.basis_marker_link_ids.length > 0);
  let markerWord = $derived(theme.basis_marker_count === 1 ? 'marker' : 'markers');
  let detailId = $derived(`${uid}-detail`);
  let titleId = $derived(`${uid}-title`);
  let expandLabel = $derived(
    ideaCount > 1 ? `Show the ${ideaCount} ideas behind this` : 'Show all genes behind this',
  );
</script>

<article class="theme-card" data-polarity={theme.polarity} data-category={theme.category} aria-labelledby={titleId}>
  <header class="theme-card-head">
    <div class="theme-chip-row">
      <span class="theme-chip" data-polarity={theme.polarity}>{POLARITY_LABELS[theme.polarity]}</span>
      {#if theme.specificity}
        <span class="theme-chip theme-specificity-chip" data-specificity={theme.specificity}>
          {SPECIFICITY_LABELS[theme.specificity]}
        </span>
      {/if}
    </div>
    <svelte:element this={`h${headingLevel}`} id={titleId} class="theme-headline">{theme.headline}</svelte:element>
  </header>

  {#if guide?.in_plain_words}
    <p class="theme-plain">{guide.in_plain_words}</p>
  {/if}

  {#if theme.summary}
    <p class="theme-summary">{theme.summary}</p>
  {/if}

  {#if guide && foodGroups.length > 0}
    <ul class="theme-food-groups" aria-label="Everyday foods">
      {#each foodGroups as group, groupIndex (`${groupIndex}:${group.label}`)}
        <li class="theme-food-group">
          <span class="theme-food-group-label" id="{uid}-group-{groupIndex}">{group.label}</span>
          <ul class="theme-food-chips" aria-labelledby="{uid}-group-{groupIndex}">
            {#each group.foods as food, foodIndex (`${foodIndex}:${food}`)}
              <li class="theme-example">{food}</li>
            {/each}
          </ul>
        </li>
      {/each}
    </ul>
  {:else if examples.length > 0}
    <div class="theme-examples-row">
      <span class="theme-examples-label" aria-hidden="true">{examples.length === 1 ? 'For example' : 'Examples'}</span>
      <ul class="theme-examples" aria-label="Examples">
        {#each examples as example, index (`${index}:${example}`)}
          <li class="theme-example">{example}</li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if guide?.easy_start}
    <p class="theme-try"><strong class="theme-try-label">Try this</strong> {guide.easy_start}</p>
  {/if}

  {#if guide?.watch_out}
    <p class="theme-note" data-kind="watch-out">
      <strong>Watch out.</strong>
      {guide.watch_out}
    </p>
  {/if}

  {#if guide?.why_it_helps}
    <p class="theme-why">
      <strong class="theme-why-label">Why it helps</strong>
      <span class="theme-general-tag">General nutrition</span>
      {guide.why_it_helps}
      {#if helpsWith}
        <span class="theme-helps">Helps with: {helpsWith}.</span>
      {/if}
    </p>
  {/if}

  {#if terms.length > 0}
    <div class="theme-terms-block">
      <button
        type="button"
        class="theme-link-button"
        aria-expanded={termsOpen}
        aria-controls={termsId}
        onclick={() => (termsOpen = !termsOpen)}
      >
        {termsOpen ? 'Hide word meanings' : 'What do these words mean?'}
      </button>
      <!-- Always in the page (hidden while closed) so a printed report shows the word meanings. -->
      <dl class="theme-terms" id={termsId} hidden={!termsOpen}>
        {#each terms as entry, index (`${index}:${entry.term}`)}
          <div class="theme-term">
            <dt>{entry.term}</dt>
            <dd>{entry.plain}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {/if}

  {#if theme.needs_clinician}
    <p class="theme-note" data-kind="clinician">
      <strong>Check with your doctor first.</strong>
      Part of this depends on a medicine, a dose or a lab result.
    </p>
  {/if}

  {#if theme.conflicts.length > 0}
    <div class="theme-note" data-kind="conflict">
      <strong>Mixed signals.</strong>
      {#if theme.conflicts.length === 1}
        {theme.conflicts[0]}
      {:else}
        <ul class="theme-note-list">
          {#each theme.conflicts as conflict, index (`${index}:${conflict}`)}
            <li>{conflict}</li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}

  <footer class="theme-card-foot">
    <p class="theme-basis">
      <span class="theme-basis-part">Based on {theme.basis_marker_count} {markerWord}</span>
      {#if shownGenes.length > 0}
        <span class="theme-basis-part theme-basis-genes">
          {shownGenes.join(', ')}
          {#if hiddenGeneCount > 0}
            <span class="theme-gene-more" aria-hidden="true">+{hiddenGeneCount}</span>
            <span class="theme-sr-only">and {hiddenGeneCount} more {hiddenGeneCount === 1 ? 'gene' : 'genes'}</span>
          {/if}
        </span>
      {/if}
      {#if theme.evidence_level}
        <span class="theme-basis-part">{theme.evidence_level}</span>
      {/if}
    </p>
    <div class="theme-actions">
      {#if canJump}
        <button
          type="button"
          class="theme-link-button"
          aria-label="View DNA basis for {theme.headline}"
          onclick={() => onJumpToMarker?.([...theme.basis_marker_link_ids])}
        >
          View DNA basis
        </button>
      {/if}
      {#if canExpand}
        <button
          type="button"
          class="theme-link-button"
          aria-expanded={open}
          aria-controls={detailId}
          onclick={() => (open = !open)}
        >
          {open ? 'Hide details' : expandLabel}
        </button>
      {/if}
    </div>
  </footer>

  {#if canExpand}
    <!-- Always in the page (hidden while closed) so a printed report lists every merged idea. -->
    <div class="theme-detail" id={detailId} hidden={!open}>
      {#if theme.basis_genes.length > 0}
        <p class="theme-detail-genes">
          <span class="theme-detail-label">All genes in the DNA basis</span>
          {theme.basis_genes.join(', ')}
        </p>
      {/if}
      {#if ideaCount > 1}
        <p class="theme-detail-label">The {ideaCount} ideas behind this</p>
        <ul class="theme-merged">
          {#each theme.merged_names as name, index (`${index}:${name}`)}
            <li>{name}</li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</article>
