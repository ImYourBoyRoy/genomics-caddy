<!-- ./src/lib/components/report/ConfidencePill.svelte -->
<script lang="ts">
  /*
  Purpose: The evidence label on a result, as a pill that explains itself. The pill says the level in plain words
  ("Evidence: moderate"); selecting it (mouse, touch, Enter or Space) opens one calm line under it that says what that
  level means ("Several studies agree, but the link is not yet strong."). It is a real button, so it works without a mouse
  and without hovering.
  Inputs: confidence ('strong' | 'moderate' | 'early').
  Outputs: A button chip and, next to it, a note line that is hidden until the button is pressed. Escape closes the note.
  Notes: Presentation only, no store access, no genotype values. The wrapper is display: contents, so the pill and its note
  are flex items of the row that holds them (the note takes a whole line under the chips). The note stays in the page with
  the hidden attribute and print opens it (report-evidence.css). The marks are decoration (aria-hidden); the words carry the
  meaning. Keeps the summary-chip and summary-confidence-chip classes so the existing chip colours and checks still apply.
  Styling lives in styles/components/report-evidence.css.
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-evidence.css';
  import type { SummaryConfidence } from '../../utils/reportSummary.types';
  import { CONFIDENCE_MARKS, CONFIDENCE_MEANINGS, CONFIDENCE_PILL_LABELS } from './summaryLabels';

  interface Props {
    confidence: SummaryConfidence;
  }

  let { confidence }: Props = $props();

  const uid = $props.id();

  let open = $state(false);
  let button = $state<HTMLButtonElement | null>(null);
  let meaningId = $derived(`${uid}-meaning`);

  // While the note is open, Escape closes it. Focus goes back to the pill only when it would otherwise be lost
  // (nothing focused); a reader who has moved on to another control keeps their place.
  $effect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      open = false;
      const active = document.activeElement;
      if (!active || active === document.body) button?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  });
</script>

<span class="evidence-pill-wrap">
  <button
    type="button"
    class="summary-chip summary-confidence-chip evidence-pill"
    data-confidence={confidence}
    aria-expanded={open}
    aria-controls={meaningId}
    bind:this={button}
    onclick={() => (open = !open)}
  >
    <span class="summary-confidence-marks" aria-hidden="true">{CONFIDENCE_MARKS[confidence]}</span>
    {CONFIDENCE_PILL_LABELS[confidence]}
    <span class="evidence-pill-caret" aria-hidden="true"></span>
  </button>
  <span id={meaningId} class="evidence-pill-meaning" role="note" hidden={!open}>{CONFIDENCE_MEANINGS[confidence]}</span>
</span>
