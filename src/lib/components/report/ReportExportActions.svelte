<script lang="ts">
  import type { ReportExportAudience } from '../../utils/reportAudienceExport';

  interface Props {
    audienceExportBusy: ReportExportAudience | '';
    aiJsonBusy: boolean;
    discoveryExportBusy: boolean;
    isPreparingPrint: boolean;
    onExportAiJson: () => void | Promise<void>;
    onExportAudience: (audience: ReportExportAudience) => void | Promise<void>;
    onExportCuratedJson: () => void | Promise<void>;
    onExportFullCatalogJson: () => void | Promise<void>;
    onPrintReport: () => void | Promise<void>;
    onPrintClinician: () => void | Promise<void>;
  }

  let {
    audienceExportBusy,
    aiJsonBusy,
    discoveryExportBusy,
    isPreparingPrint,
    onExportAiJson,
    onExportAudience,
    onExportCuratedJson,
    onExportFullCatalogJson,
    onPrintReport,
    onPrintClinician,
  }: Props = $props();

  /*
  Purpose: One Export button with every export in it, each with a line saying who it is for and whether it carries DNA
  letters. Results are announced by the report page, so the menu can close.
  */
  let menu = $state<HTMLDetailsElement | null>(null);
  const busy = $derived(Boolean(audienceExportBusy) || aiJsonBusy || discoveryExportBusy || isPreparingPrint);

  function run(action: () => void | Promise<void>): void {
    if (menu) menu.open = false;
    void action();
  }

  function onWindowClick(event: MouseEvent): void {
    if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
  }

  function onMenuKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !menu?.open) return;
    event.preventDefault();
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
</script>

<svelte:window onclick={onWindowClick} />

{#snippet item(label: string, hint: string, disabled: boolean, action: () => void | Promise<void>)}
  <button type="button" class="report-export-item" {disabled} onclick={() => run(action)}>
    <strong>{label}</strong>
    <span>{hint}</span>
  </button>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<details class="report-export no-print" bind:this={menu} onkeydown={onMenuKeydown}>
  <summary class="btn btn-secondary btn-sm">{busy ? 'Exporting…' : 'Export'}</summary>
  <div class="report-export-menu">
    <p>Files are saved only where you choose.</p>
    <h4>Print or PDF</h4>
    {@render item('Report PDF', 'This whole report, on paper.', isPreparingPrint, onPrintReport)}
    {@render item('Clinician PDF', 'A short summary for a visit, usually one to two pages.', isPreparingPrint, onPrintClinician)}
    <h4>Files to share</h4>
    {@render item('Personal report', 'A plain summary without raw DNA letters.', Boolean(audienceExportBusy), () => onExportAudience('personal'))}
    {@render item('Clinician handoff', 'Full details. Includes your raw DNA letters.', Boolean(audienceExportBusy), () => onExportAudience('clinician'))}
    <h4>For AI tools and research</h4>
    {@render item('AI-ready JSON', 'One file. Includes your raw DNA letters.', aiJsonBusy, onExportAiJson)}
    {@render item('AI review bundle', 'Several files. Includes your raw DNA letters.', Boolean(audienceExportBusy), () => onExportAudience('ai'))}
    {@render item('Curated pack JSON', 'The report data as the app stores it. Includes your raw DNA letters.', false, onExportCuratedJson)}
    {@render item('Full catalog associations', 'Every database match, written to the app data folder. Includes your raw DNA letters.', discoveryExportBusy, onExportFullCatalogJson)}
  </div>
</details>

<style>
  .report-export {
    position: relative;
  }

  .report-export > summary {
    display: inline-flex;
    align-items: center;
    min-height: 2.1rem;
    list-style: none;
    cursor: pointer;
  }

  .report-export > summary::-webkit-details-marker { display: none; }

  .report-export > summary::after {
    content: '⌄';
    margin-left: 0.4rem;
  }

  .report-export > summary:focus-visible,
  .report-export-item:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }

  .report-export-menu {
    position: absolute;
    z-index: 30;
    top: calc(100% + 0.35rem);
    right: 0;
    display: grid;
    width: min(22rem, 86vw);
    max-height: 70vh;
    padding: 0.6rem;
    box-sizing: border-box;
    border: 1px solid var(--border-strong);
    border-radius: 0.65rem;
    background: var(--surface-raised);
    box-shadow: var(--shadow-card);
    overflow-y: auto;
  }

  .report-export-menu p,
  .report-export-menu h4 {
    margin: 0;
    padding: 0.2rem 0.5rem;
    color: var(--text-secondary);
    font-size: 0.76rem;
  }

  .report-export-menu h4 {
    margin-top: 0.4rem;
    font-weight: 700;
  }

  .report-export-item {
    display: grid;
    gap: 0.1rem;
    padding: 0.45rem 0.5rem;
    border: 0;
    border-radius: 0.4rem;
    background: transparent;
    color: var(--text-primary);
    font: inherit;
    font-size: 0.86rem;
    text-align: left;
    cursor: pointer;
  }

  .report-export-item:hover:not(:disabled) { background: var(--accent-soft); }
  .report-export-item:disabled { cursor: not-allowed; opacity: 0.6; }

  .report-export-item span {
    color: var(--text-secondary);
    font-size: 0.76rem;
    line-height: 1.35;
  }

  @media (max-width: 900px) {
    .report-export-menu { right: auto; left: 0; }
  }
</style>
