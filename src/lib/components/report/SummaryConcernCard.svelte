<!-- ./src/lib/components/report/SummaryConcernCard.svelte -->
<script lang="ts">
  /*
  Purpose: One ranked concern of "Your summary" as a calm numbered card: rank, plain headline, one line
  of why, a clearly separated "What to do" line, who it applies to, a confidence chip with a text label,
  and a collapsed "Why it ranks here" disclosure.
  Inputs: concern (SummaryConcern), onJumpToMarker(linkIds), headingLevel.
  Outputs: An article with a "View DNA basis" button and a disclosure that shows the ranking reason,
  marker count and genes once.
  Notes: Plain props only, no store access, no genotype values. Confidence is always a text chip. A
  medicine or confirm-first concern keeps its "applies to" and "check with your doctor" wording and is
  never worded as a diagnosis or a personal risk. The amber "Check with your doctor first" notice shows for
  confirm-first and personal-risk concerns, not for medicine ones (their Applies to chip says it).
  */
  import '#lib/styles/components/report-summary.css';
  import type { SummaryConcern } from '../../utils/reportSummary.types';
  import { CONFIDENCE_LABELS, CONFIDENCE_MARKS, KIND_LABELS, pluralize } from './summaryLabels';

  interface Props {
    concern: SummaryConcern;
    /** Reveal the marker rows behind this concern, by report link ids. */
    onJumpToMarker?: (linkIds: string[]) => void;
    /** Heading level for the headline (the "What matters most" heading above it is one level higher). */
    headingLevel?: 3 | 4 | 5 | 6;
  }

  let { concern, onJumpToMarker, headingLevel = 4 }: Props = $props();

  const uid = $props.id();

  let open = $state(false);

  let titleId = $derived(`${uid}-title`);
  let whyId = $derived(`${uid}-why`);
  let canJump = $derived(!!onJumpToMarker && concern.basis_marker_link_ids.length > 0);
  // A medicine concern already says "Only matters if you take..." in its Applies to chip and in what to do, so the
  // amber notice would only repeat it. The engine sets needs_clinician only for confirm-first and medicine, so
  // personal-risk and habit cards never show it.
  let showClinicianNote = $derived(concern.needs_clinician && concern.kind !== 'medicine');
  let markerWord = $derived(pluralize(concern.basis_marker_count, 'marker', 'markers'));
</script>

<article
  class="summary-concern"
  data-kind={concern.kind}
  data-confidence={concern.confidence}
  aria-labelledby={titleId}
>
  <header class="summary-concern-head">
    <span class="summary-rank">
      <span class="summary-sr-only">Priority </span>{concern.rank}
    </span>
    <div class="summary-concern-title">
      <p class="summary-chip-row">
        <span class="summary-chip summary-kind-chip" data-kind={concern.kind}>{KIND_LABELS[concern.kind]}</span>
        <span class="summary-chip summary-confidence-chip" data-confidence={concern.confidence}>
          <span class="summary-confidence-marks" aria-hidden="true">{CONFIDENCE_MARKS[concern.confidence]}</span>
          {CONFIDENCE_LABELS[concern.confidence]}
        </span>
      </p>
      <svelte:element this={`h${headingLevel}`} id={titleId} class="summary-concern-headline">
        {concern.headline}
      </svelte:element>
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
      This depends on a medicine, a dose or a lab result.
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
      aria-controls={open ? whyId : undefined}
      onclick={() => (open = !open)}
    >
      {open ? 'Hide why it ranks here' : 'Why it ranks here'}
    </button>
  </footer>

  {#if open}
    <div class="summary-detail" id={whyId}>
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
  {/if}
</article>
