<!-- ./src/lib/components/report/SummaryMedicineNotes.svelte -->
<script lang="ts">
  /*
  Purpose: The short "Before you take a medicine" block of "Your summary". Medicine results can matter a lot
  for the people they apply to, but they are not a personal risk and never take a ranked slot, so they live
  here, after the ranked concerns and before the food lists.
  Inputs: notes (SummaryConcern[], at most three, most relevant first), headingLevel, onJumpToMarker(linkIds).
  Outputs: One labelled section with one calm row per note: headline, who it applies to ("Only matters if you
  take or are offered ..."), the next step, an optional signal-size label and a "View DNA basis" button.
  Renders nothing when there are no notes.
  Notes: Plain props only, no store access, no genotype values. A row never shows a rank number. The block says
  once, in plain words, not to start, stop or change a medicine because of this alone. The tone is calm
  (neutral surface, info tint), not the amber "check first" treatment of a confirm-first card.
  */
  import '#lib/styles/components/report-summary.css';
  import '#lib/styles/components/report-summary-lists.css';
  import type { SummaryConcern } from '../../utils/reportSummary.types';
  import { signalLabel } from './summaryLabels';

  interface Props {
    notes?: SummaryConcern[];
    /** Level of the block title. Row headlines use the next level. */
    headingLevel?: 2 | 3 | 4;
    onJumpToMarker?: (linkIds: string[]) => void;
  }

  let { notes = [], headingLevel = 3, onJumpToMarker }: Props = $props();

  const uid = $props.id();

  let titleId = $derived(`${uid}-title`);
  let rowLevel = $derived(Math.min(headingLevel + 1, 6) as 4 | 5 | 6);
</script>

{#if notes.length > 0}
  <section class="summary-medicine" aria-labelledby={titleId}>
    <svelte:element this={`h${headingLevel}`} id={titleId} class="summary-section-title">
      Before you take a medicine
    </svelte:element>
    <p class="summary-section-blurb">
      Only read the notes that fit a medicine you take or may be offered. Do not start, stop or change a medicine
      because of this alone. Ask your doctor or pharmacist first.
    </p>
    <ul class="summary-medicine-list" aria-label="Medicine notes">
      {#each notes as note (note.concern_id)}
        {@const signal = signalLabel(note.signal_size)}
        <li class="summary-medicine-row" data-signal={note.signal_size}>
          <svelte:element this={`h${rowLevel}`} class="summary-medicine-headline">{note.headline}</svelte:element>
          {#if note.applies_when}
            <p class="summary-medicine-applies">{note.applies_when}</p>
          {/if}
          <p class="summary-todo">
            <span class="summary-todo-label">What to do</span>
            <span class="summary-todo-text">{note.what_to_do}</span>
          </p>
          {#if signal}
            <p class="summary-signal" data-signal={note.signal_size}>{signal}</p>
          {/if}
          {#if onJumpToMarker && note.basis_marker_link_ids.length > 0}
            <button
              type="button"
              class="summary-link-button"
              aria-label="View DNA basis for {note.headline}"
              onclick={() => onJumpToMarker?.([...note.basis_marker_link_ids])}
            >
              View DNA basis
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}
