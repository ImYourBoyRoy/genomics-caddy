<!-- ./src/lib/components/report/ReportNarrative.svelte -->
<script lang="ts">
  /*
  Purpose: The ranked story as a few short paragraphs, kept but folded away under "Read this as a paragraph" so the first
  screen is a scan, not a wall of text. Exports and screen readers still use the same text.
  Inputs: paragraphs (the summary's fixed-template story).
  Outputs: A native disclosure (details). Renders nothing when there are no paragraphs.
  Notes: Plain props, no store access, no genotype values. Print opens it: the browser fires beforeprint, the panel opens,
  and the previous state comes back after printing. Styling lives in styles/components/report-home.css.
  */
  import '#lib/styles/components/report-home.css';

  interface Props {
    paragraphs: readonly string[];
  }

  let { paragraphs }: Props = $props();

  let open = $state(false);
  let wasOpen = false;

  // A closed details element hides its content from paper too, so open it for the print and put it back afterwards.
  function openForPrint(): void {
    wasOpen = open;
    open = true;
  }

  function restoreAfterPrint(): void {
    open = wasOpen;
  }
</script>

<svelte:window onbeforeprint={openForPrint} onafterprint={restoreAfterPrint} />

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
