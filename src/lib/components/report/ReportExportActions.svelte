<!-- ./src/lib/components/report/ReportExportActions.svelte -->
<script lang="ts">
  /*
  Purpose: The report actions on the right of the title row: ONE primary "Save personal report" button and one quiet
  "Share or export" menu holding every other export (clinician PDF, report PDF, clinician handoff, AI-ready JSON, AI review
  bundle and the technical files). The old export bar is gone.
  Inputs: busy flags, hints and the export callbacks from ReportView (unchanged).
  Outputs: A labelled group. The menu closes after a choice, on Escape (focus returns to its summary) and on an outside click.
  Notes: Privacy stays visible: one calm line sits under the buttons, the menu repeats it, and a one-line note sits
  beside the technical files. The personal report and both PDFs are summaries; the clinician handoff and AI files include
  raw genotype calls. Type and spacing come from design-tokens.css. No width of its own (the title row sets the layout).
  */
  import type { ReportExportAudience } from '../../utils/reportAudienceExport';

  interface Props {
    audienceExportBusy: ReportExportAudience | '';
    aiJsonBusy: boolean;
    discoveryExportBusy: boolean;
    isPreparingPrint: boolean;
    audienceExportHint: string;
    discoveryExportHint: string;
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
    audienceExportHint,
    discoveryExportHint,
    onExportAiJson,
    onExportAudience,
    onExportCuratedJson,
    onExportFullCatalogJson,
    onPrintReport,
    onPrintClinician,
  }: Props = $props();

  let hasStatus = $derived(Boolean(audienceExportHint || discoveryExportHint));

  // The menu closes after a choice, on Escape and on an outside click, so it never leaves a panel over the report.
  let moreEl = $state<HTMLDetailsElement | null>(null);

  function runAndClose(action: () => void | Promise<void>) {
    if (moreEl) moreEl.open = false;
    void action();
  }

  function closeMoreOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !moreEl?.open) return;
    const focusWasInside = moreEl.contains(document.activeElement);
    moreEl.open = false;
    if (focusWasInside) moreEl.querySelector('summary')?.focus();
  }

  function closeMoreOnOutsideClick(event: MouseEvent) {
    if (!moreEl?.open) return;
    if (event.target instanceof Node && moreEl.contains(event.target)) return;
    moreEl.open = false;
  }
</script>

<svelte:window onkeydown={closeMoreOnEscape} onclick={closeMoreOnOutsideClick} />

<section class="report-actions no-print" aria-label="Save or share this report">
  <div class="report-actions-row">
    <button
      type="button"
      class="btn btn-primary report-save-button"
      onclick={() => onExportAudience('personal')}
      disabled={Boolean(audienceExportBusy)}
    >
      {audienceExportBusy === 'personal' ? 'Saving…' : 'Save personal report'}
    </button>

    <details class="report-export-more" bind:this={moreEl}>
      <summary>Share or export</summary>
      <div class="report-export-more-menu" role="group" aria-label="Share or export options, including technical files">
        <p class="report-export-group-label">For your doctor</p>
        <button
          type="button"
          class="report-export-item"
          title="A short summary, usually one to two pages (up to three with many findings)"
          onclick={() => runAndClose(onPrintClinician)}
          disabled={isPreparingPrint}
        >
          {isPreparingPrint ? 'Preparing PDF…' : 'Clinician PDF'}
        </button>
        <button type="button" class="report-export-item" onclick={() => runAndClose(onPrintReport)} disabled={isPreparingPrint}>
          {isPreparingPrint ? 'Preparing PDF…' : 'Report PDF'}
        </button>
        <button type="button" class="report-export-item" onclick={() => runAndClose(() => onExportAudience('clinician'))} disabled={Boolean(audienceExportBusy)}>
          {audienceExportBusy === 'clinician' ? 'Saving…' : 'Clinician handoff'}
        </button>

        <p class="report-export-group-label">For AI tools</p>
        <button type="button" class="report-export-item" onclick={() => runAndClose(onExportAiJson)} disabled={aiJsonBusy}>
          {aiJsonBusy ? 'Saving…' : 'AI-ready JSON'}
        </button>
        <button type="button" class="report-export-item" onclick={() => runAndClose(() => onExportAudience('ai'))} disabled={Boolean(audienceExportBusy)}>
          {audienceExportBusy === 'ai' ? 'Saving…' : 'AI review bundle'}
        </button>

        <p class="report-export-group-label">Technical files</p>
        <p class="report-export-technical-note">These files can include raw genotype calls.</p>
        <button type="button" class="report-export-item" onclick={() => runAndClose(onExportCuratedJson)}>
          Curated pack JSON
        </button>
        <button type="button" class="report-export-item" onclick={() => runAndClose(onExportFullCatalogJson)} disabled={discoveryExportBusy}>
          {discoveryExportBusy ? 'Exporting…' : 'Full catalog associations'}
        </button>

        <p class="report-export-more-note">
          Files are saved on this computer. The clinician handoff and the AI files include raw genotype calls, the actual
          letters of your DNA. The personal report and both PDFs are summaries.
        </p>
      </div>
    </details>
  </div>

  <p class="report-export-note">Saved on this computer. The clinician handoff and AI files include raw genotype calls.</p>

  {#if hasStatus}
    <div class="report-export-status" role="status">
      {#if audienceExportHint}<span>{audienceExportHint}</span>{/if}
      {#if discoveryExportHint}<span>{discoveryExportHint}</span>{/if}
    </div>
  {/if}
</section>

<style>
  .report-actions {
    display: flex;
    min-width: 0;
    max-width: 100%;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--ds-s-2);
  }

  .report-actions-row {
    display: flex;
    min-width: 0;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--ds-s-3);
  }

  /* The one primary action on the page. */
  .report-save-button {
    min-height: 2.75rem;
    padding: var(--ds-s-2) var(--ds-s-5);
    border-radius: var(--ds-r-sm);
    font-size: var(--ds-fs-body);
    font-weight: var(--ds-fw-semibold);
  }

  .report-save-button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .report-save-button:disabled {
    cursor: default;
    opacity: 0.7;
  }

  /* A calm helper line that stays visible under the buttons; it never carries an alarm colour. */
  .report-export-note {
    max-width: 34rem;
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    line-height: 1.5;
    text-align: right;
    overflow-wrap: anywhere;
  }

  .report-export-more {
    position: relative;
  }

  .report-export-more > summary {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
    box-sizing: border-box;
    padding: 0 var(--ds-s-4);
    border: 1px solid var(--border-color);
    border-radius: var(--ds-r-sm);
    color: var(--text-secondary);
    cursor: pointer;
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
    list-style: none;
  }

  .report-export-more > summary::-webkit-details-marker {
    display: none;
  }

  .report-export-more > summary::after {
    content: '⌄';
    margin-left: var(--ds-s-2);
  }

  .report-export-more[open] > summary {
    border-color: var(--border-strong);
    color: var(--text-primary);
  }

  .report-export-more[open] > summary::after {
    content: '⌃';
  }

  .report-export-more > summary:hover {
    border-color: var(--border-strong);
    color: var(--text-primary);
  }

  .report-export-more > summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .report-export-more-menu {
    position: absolute;
    z-index: 40;
    top: calc(100% + var(--ds-s-2));
    right: 0;
    display: flex;
    width: max-content;
    min-width: 16rem;
    max-width: min(22rem, calc(100vw - 2rem));
    box-sizing: border-box;
    flex-direction: column;
    gap: var(--ds-s-1);
    padding: var(--ds-s-3);
    border: 1px solid var(--border-strong);
    border-radius: var(--ds-r-md);
    background: var(--surface-raised);
    box-shadow: var(--ds-shadow-card);
  }

  .report-export-group-label {
    margin: var(--ds-s-2) var(--ds-s-2) 0;
    color: var(--text-secondary);
    font-size: var(--ds-fs-label);
    font-weight: var(--ds-fw-semibold);
    letter-spacing: var(--ds-tracking-label);
    text-transform: uppercase;
  }

  .report-export-group-label:first-child {
    margin-top: 0;
  }

  .report-export-item {
    display: block;
    min-height: 2.75rem;
    box-sizing: border-box;
    padding: var(--ds-s-2) var(--ds-s-3);
    border: 0;
    border-radius: var(--ds-r-sm);
    background: transparent;
    color: var(--text-primary);
    font: inherit;
    font-size: var(--ds-fs-body);
    text-align: left;
    cursor: pointer;
  }

  .report-export-item:hover:not(:disabled) {
    background: var(--surface-subtle);
  }

  .report-export-item:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .report-export-item:disabled {
    color: var(--text-secondary);
    cursor: default;
  }

  .report-export-technical-note,
  .report-export-more-note {
    margin: 0 var(--ds-s-2);
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .report-export-more-note {
    margin-top: var(--ds-s-2);
    padding-top: var(--ds-s-3);
    border-top: 1px solid var(--border-color);
  }

  .report-export-status {
    display: grid;
    gap: var(--ds-s-1);
    max-width: 34rem;
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    text-align: right;
    overflow-wrap: anywhere;
  }

  @media (max-width: 900px) {
    .report-actions {
      align-items: flex-start;
    }

    .report-actions-row {
      justify-content: flex-start;
    }

    .report-export-note,
    .report-export-status {
      text-align: left;
    }

    .report-export-more-menu {
      right: auto;
      left: 0;
    }
  }
</style>
