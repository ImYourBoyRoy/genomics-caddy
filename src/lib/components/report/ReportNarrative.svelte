<!-- ./src/lib/components/report/ReportNarrative.svelte -->
<script lang="ts">
  /*
  Purpose: Two quiet disclosures under the first screen. "How to read this" says what a result is, what evidence means and that
  none of it is a diagnosis. The other is the ranked story as a few short paragraphs, kept but folded away under "Read this as a paragraph" so the first
  screen is a scan, not a wall of text. Exports and screen readers still use the same text.
  Inputs: paragraphs (the summary's fixed-template story).
  Outputs: Native disclosures (details). The story is left out when there are no paragraphs.
  Notes: Plain props, no genotype values. Print opens it: while the report is built for paper (utils/reportPrintBuild.svelte.ts)
  both panels are open, and the previous state comes back when that ends. Print events are not relied on, because WKWebView may
  not fire them. Styling lives in styles/components/report-home.css.
  */
  import { untrack } from 'svelte';
  import '#lib/styles/components/report-home.css';
  import { printBuild } from '../../utils/reportPrintBuild.svelte';
  import { HOW_TO_READ } from './reportHome';

  interface Props {
    paragraphs: readonly string[];
  }

  let { paragraphs }: Props = $props();

  let open = $state(false);
  let howtoOpen = $state(false);
  let before = { open: false, howto: false };

  // A closed details element hides its content from paper too, so open it for the print and put it back afterwards.
  // The page PDF and the clinician sheet never ask for the print build, so nothing opens for them.
  function openForPrint(): void {
    before = { open, howto: howtoOpen };
    open = true;
    howtoOpen = true;
  }

  function restoreAfterPrint(): void {
    open = before.open;
    howtoOpen = before.howto;
  }

  $effect.pre(() => {
    if (printBuild.requested) {
      untrack(openForPrint);
      return restoreAfterPrint;
    }
  });
</script>

<div class="report-readmore">
<details class="report-narrative report-howto" bind:open={howtoOpen}>
  <summary class="report-narrative-summary">How to read this</summary>
  <ul class="report-narrative-body report-howto-list">
    {#each HOW_TO_READ as line (line.term)}
      <li class="report-howto-item"><span class="report-howto-term">{line.term}</span> {line.text}</li>
    {/each}
  </ul>
</details>
{#if paragraphs.length > 0}
  <details class="report-narrative" bind:open>
    <summary class="report-narrative-summary">Read this as a paragraph</summary>
    <div class="report-narrative-body">
      {#each paragraphs as paragraph, index (`${index}:${paragraph}`)}
        <p class="report-narrative-paragraph">{paragraph}</p>
      {/each}
    </div>
  </details>
{/if}
</div>
