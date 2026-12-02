<!-- ./src/lib/components/report/ConvergencePanel.svelte -->
<script lang="ts">
  /*
  Purpose: "Where your results line up": traits that several of this person's own variants, in different genes and
  different packs, point at in the same direction. Helps spot what matters across the whole report instead of one card at a time.
  Inputs: the generated report. Only variants the profile demonstrably carries (strand settled) are counted, and several
  variants in one gene count once.
  Notes: Evidence summary only. It is never added up into a score or probability.
  Styling lives in styles/components/linked-conditions.css (static sheet for WebKitGTK).
  */
  import type { GeneratedReport } from '../../types/genomics';
  import { buildConvergence } from '../../utils/linkedConditions';
  import '#lib/styles/components/linked-conditions.css';

  interface Props {
    report: GeneratedReport;
  }

  let { report }: Props = $props();

  const entries = $derived(
    buildConvergence(
      report.sections.flatMap((section) => section.markers),
    ),
  );

  function genesText(genes: string[]): string {
    return genes.length > 4 ? `${genes.slice(0, 4).join(', ')} and ${genes.length - 4} more` : genes.join(', ');
  }
</script>

{#if entries.length}
  <section class="convergence-panel" aria-label="Where your results line up">
    <h3 class="convergence-title">Where your results line up</h3>
    <p class="convergence-intro">
      These traits are linked to more than one of your variants, in different genes, in published studies. Seeing them
      together is a reason to look closer, not a score and not a diagnosis.
    </p>
    <ul class="convergence-list">
      {#each entries as entry (entry.key)}
        <li class="convergence-row">
          <span class="linked-arrow" aria-hidden="true">{entry.raising.length >= entry.lowering.length ? '▲' : '▼'}</span>
          <div class="convergence-row-body">
            <span class="convergence-label">{entry.label}</span>
            {#if entry.raising.length}
              <p class="convergence-detail">
                {entry.group === 'condition' ? 'Higher odds' : 'Higher'} from {entry.raising.length}
                {entry.raising.length === 1 ? 'gene' : 'genes'}: {genesText(entry.raising)}
              </p>
            {/if}
            {#if entry.lowering.length}
              <p class="convergence-detail">
                {entry.group === 'condition' ? 'Lower odds' : 'Lower'} from {entry.lowering.length}
                {entry.lowering.length === 1 ? 'gene' : 'genes'}: {genesText(entry.lowering)}
              </p>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  </section>
{/if}
