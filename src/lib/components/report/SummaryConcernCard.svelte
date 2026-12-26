<!-- ./src/lib/components/report/SummaryConcernCard.svelte -->
<script lang="ts">
  /*
  Purpose: One ranked concern of "Your summary" as a calm numbered card: rank, plain headline, one line
  of why, a clearly separated "What to do" line, who it applies to, an evidence pill that explains itself (a button that
  says what the level means) and a collapsed "Why it ranks here" disclosure.
  Inputs: concern (SummaryConcern), onJumpToMarker(linkIds), headingLevel, embedded (inside an "At a glance" row that already
  shows the rank, the headline and the first sentence of why, so those are not repeated).
  Outputs: An article with a "View DNA basis" button and a disclosure that shows the ranking reason,
  marker count and genes once.
  Notes: Plain props only, no store access, no genotype values. The evidence level and signal size are always text
  (never color only); the signal size is optional and simply absent when the engine does not send it. Every
  concern needs a clinician's review, so the section above the list says so once in a calm line; this card
  keeps the stronger amber "Check with your doctor first" notice only for confirm-first and medicine
  concerns (by kind, never by needs_clinician, which is true for all). A medicine or confirm-first concern is
  never worded as a diagnosis or a personal risk. The "Why it ranks here" panel stays in the page with the
  hidden attribute so print can show it.
  */
  import '#lib/styles/components/report-summary.css';
  import type { SummaryConcern } from '../../utils/reportSummary.types';
  import { concernCardId } from './reportHome';
  import ConfidencePill from './ConfidencePill.svelte';
  import { KIND_LABELS, pluralize, signalLabel } from './summaryLabels';

  interface Props {
    concern: SummaryConcern;
    /** Reveal the marker rows behind this concern, by report link ids. */
    onJumpToMarker?: (linkIds: string[]) => void;
    /** Heading level for the headline (the "What matters most" heading above it is one level higher). */
    headingLevel?: 3 | 4 | 5 | 6;
    /** The row around this card already shows the rank and headline. */
    embedded?: boolean;
  }

  let { concern, onJumpToMarker, headingLevel = 4, embedded = false }: Props = $props();

  const uid = $props.id();

  let open = $state(false);

  let titleId = $derived(`${uid}-title`);
  let whyId = $derived(`${uid}-why`);
  let canJump = $derived(!!onJumpToMarker && concern.basis_marker_link_ids.length > 0);
  // The engine sets needs_clinician on every concern (all are probable tendencies worth reviewing), so it cannot tell
  // the cards apart. The stronger amber notice follows the kind: a result that needs a lab to confirm it, or one
  // that depends on a medicine. Everything else is covered by the calm line above the list.
  let showClinicianNote = $derived(concern.kind === 'confirm-first' || concern.kind === 'medicine');
  let signal = $derived(signalLabel(concern.signal_size));
  let markerWord = $derived(pluralize(concern.basis_marker_count, 'marker', 'markers'));
</script>

<article
  id={concernCardId(concern)}
  class="summary-concern"
  class:summary-concern-embedded={embedded}
  data-kind={concern.kind}
  data-confidence={concern.confidence}
  aria-labelledby={embedded ? undefined : titleId}
  aria-label={embedded ? concern.headline : undefined}
>
  <header class="summary-concern-head">
    {#if !embedded}
    <span class="summary-rank">
      <span class="summary-sr-only">Priority </span>{concern.rank}
    </span>
    {/if}
    <div class="summary-concern-title">
      <p class="summary-chip-row">
        <span class="summary-chip summary-kind-chip" data-kind={concern.kind}>{KIND_LABELS[concern.kind]}</span>
        <ConfidencePill confidence={concern.confidence} />
        {#if signal}
          <span class="summary-signal" data-signal={concern.signal_size}>{signal}</span>
        {/if}
      </p>
      {#if !embedded}
      <svelte:element this={`h${headingLevel}`} id={titleId} class="summary-concern-headline">
        {concern.headline}
      </svelte:element>
      {/if}
    </div>
  </header>

  <p class="summary-concern-why">{concern.why}</p>

  <p class="summary-todo">
    <span class="summary-todo-label">What to do</span>
    <span class="summary-todo-text">{concern.what_to_do}</span>
  </p>

  {#if concern.applies_when}
    <div class="summary-applies">
      <span class="summary-applies-label">Applies to</span>
      <ul class="summary-applies-chips" aria-label="Applies to">
        <li class="summary-chip summary-applies-chip">{concern.applies_when}</li>
      </ul>
    </div>
  {/if}

  {#if showClinicianNote}
    <p class="summary-note" data-kind="clinician">
      <strong>Check with your doctor first.</strong>
      {#if concern.kind === 'medicine'}
        Do not start, stop or change a medicine because of this alone.
      {:else}
        A lab test should confirm this before you act on it.
      {/if}
    </p>
  {/if}

  <footer class="summary-concern-foot">
    {#if canJump}
      <button
        type="button"
        class="summary-link-button"
        aria-label="View DNA basis for {concern.headline}"
        onclick={() => onJumpToMarker?.([...concern.basis_marker_link_ids])}
      >
        View DNA basis
      </button>
    {/if}
    <button
      type="button"
      class="summary-link-button"
      aria-expanded={open}
      aria-controls={whyId}
      onclick={() => (open = !open)}
    >
      {open ? 'Hide why it ranks here' : 'Why it ranks here'}
    </button>
  </footer>

  <!-- Always in the page (hidden while closed) so a printed report shows it; see report-summary-print.css. -->
  <div class="summary-detail" id={whyId} hidden={!open}>
    <p class="summary-detail-line">
      <span class="summary-detail-label">Why it ranks here</span>
      {concern.ranking_reason}
    </p>
    <p class="summary-detail-line">
      <span class="summary-detail-label">Evidence</span>
      {concern.evidence_label}
    </p>
    <p class="summary-detail-line">
      <span class="summary-detail-label">DNA basis</span>
      {concern.basis_marker_count}
      {markerWord}{#if concern.basis_genes.length > 0}. Genes: {concern.basis_genes.join(', ')}{/if}
    </p>
  </div>
</article>
