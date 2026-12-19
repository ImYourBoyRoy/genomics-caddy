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
  Notes: Plain props only, no store access, no genotype values. Gene names are supporting text: at
  most three are shown on the basis line, then "+N". Conflicts show as a gentle note and
  needs_clinician as a "Check with your doctor first" note.
  */
  import '#lib/styles/components/recommendation-themes.css';
  import type { RecommendationTheme, RecommendationThemePolarity } from '../../utils/recommendationThemes.types';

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

  let open = $state(false);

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
    <span class="theme-chip" data-polarity={theme.polarity}>{POLARITY_LABELS[theme.polarity]}</span>
    <svelte:element this={`h${headingLevel}`} id={titleId} class="theme-headline">{theme.headline}</svelte:element>
  </header>

  {#if theme.summary}
    <p class="theme-summary">{theme.summary}</p>
  {/if}

  {#if examples.length > 0}
    <div class="theme-examples-row">
      <span class="theme-examples-label" aria-hidden="true">{examples.length === 1 ? 'For example' : 'Examples'}</span>
      <ul class="theme-examples" aria-label="Examples">
        {#each examples as example, index (`${index}:${example}`)}
          <li class="theme-example">{example}</li>
        {/each}
      </ul>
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
          aria-controls={open ? detailId : undefined}
          onclick={() => (open = !open)}
        >
          {open ? 'Hide details' : expandLabel}
        </button>
      {/if}
    </div>
  </footer>

  {#if open && canExpand}
    <div class="theme-detail" id={detailId}>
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
