<!-- ./src/lib/components/report/FindingChangesPanel.svelte -->
<script lang="ts">
  /*
  Purpose: Shows what a ClinVar update changed among this profile's findings (new, reclassified, no longer listed).
  ClinVar reclassifies variants every month, so a result can change meaning while the DNA stays the same.
  Inputs: the report's change summary (variation ids, gene names, condition names, classifications). Outputs: none.
  */
  import type { FindingChanges } from '../../types/genomics';
  import { describeFindingChanges, FINDING_CHANGES_CAVEAT } from '../../utils/findingChanges';

  interface Props {
    changes: FindingChanges;
  }

  let { changes }: Props = $props();
  const summary = $derived(describeFindingChanges(changes));
</script>

{#if summary}
  <section class="finding-changes summary-card card" class:finding-changes-attention={summary.needsAttention} aria-labelledby="finding-changes-title">
    <h3 id="finding-changes-title">What changed since your last check</h3>
    <p class="finding-changes-headline">{summary.headline}</p>
    {#if summary.lines.length > 0}
      <ul class="finding-changes-list">
        {#each summary.lines as line, index (index)}
          <li>{line}</li>
        {/each}
      </ul>
      <p class="finding-changes-caveat">{FINDING_CHANGES_CAVEAT}</p>
    {/if}
  </section>
{/if}

<style>
  .finding-changes {
    min-width: 0;
    margin: 0 0 0.8rem;
    padding: 0.9rem 1rem;
    border: 1px solid var(--border-subtle, rgba(120, 130, 145, 0.22));
    border-left-width: 3px;
    border-radius: 0.85rem;
    background: var(--surface-card, var(--card-bg, rgba(255, 255, 255, 0.025)));
    display: grid;
    gap: 0.45rem;
  }
  .finding-changes-attention { border-left-color: var(--accent-strong, var(--accent-primary)); }
  .finding-changes h3 { margin: 0; color: var(--text-primary); font-size: 1rem; font-weight: 680; }
  .finding-changes-headline { margin: 0; color: var(--text-primary); font-weight: 600; }
  .finding-changes-list { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.25rem; color: var(--text-primary); font-size: 0.9rem; line-height: 1.45; overflow-wrap: anywhere; }
  .finding-changes-caveat { margin: 0; color: var(--text-secondary); font-size: var(--ds-fs-small); line-height: 1.45; }
</style>
