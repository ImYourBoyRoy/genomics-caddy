<script lang="ts">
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

  // The More menu closes after a choice and on Escape, so a technical export never leaves a panel over the report.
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
</script>

<svelte:window onkeydown={closeMoreOnEscape} />

<section class="report-export-strip card no-print" aria-labelledby="report-export-title">
  <h3 id="report-export-title" class="report-export-title">Export</h3>

  <div class="report-export-primary" role="group" aria-label="Common report exports">
    <button type="button" class="btn btn-primary btn-sm" onclick={() => onExportAudience('personal')} disabled={Boolean(audienceExportBusy)}>
      {audienceExportBusy === 'personal' ? 'Saving…' : 'Personal report'}
    </button>
    <button
      type="button"
      class="btn btn-secondary btn-sm"
      title="A short summary, usually one to two pages (up to three with many findings)"
      onclick={onPrintClinician}
      disabled={isPreparingPrint}
    >
      {isPreparingPrint ? 'Preparing PDF…' : 'Clinician PDF'}
    </button>
    <button type="button" class="btn btn-secondary btn-sm" onclick={onPrintReport} disabled={isPreparingPrint}>
      {isPreparingPrint ? 'Preparing PDF…' : 'Report PDF'}
    </button>

    <details class="report-export-more" bind:this={moreEl}>
      <summary>More</summary>
      <div class="report-export-more-menu" role="group" aria-label="More exports, including technical files">
        <button type="button" class="btn btn-secondary btn-sm" onclick={() => runAndClose(() => onExportAudience('clinician'))} disabled={Boolean(audienceExportBusy)}>
          {audienceExportBusy === 'clinician' ? 'Saving…' : 'Clinician handoff'}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" onclick={() => runAndClose(onExportAiJson)} disabled={aiJsonBusy}>
          {aiJsonBusy ? 'Saving…' : 'AI-ready JSON'}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" onclick={() => runAndClose(() => onExportAudience('ai'))} disabled={Boolean(audienceExportBusy)}>
          {audienceExportBusy === 'ai' ? 'Saving…' : 'AI review bundle'}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" onclick={() => runAndClose(onExportCuratedJson)}>
          Curated pack JSON
        </button>
        <button type="button" class="btn btn-secondary btn-sm" onclick={() => runAndClose(onExportFullCatalogJson)} disabled={discoveryExportBusy}>
          {discoveryExportBusy ? 'Exporting…' : 'Full catalog associations'}
        </button>
        <p class="report-export-more-note">The handoff and AI files include raw genotype calls.</p>
      </div>
    </details>
  </div>

  <p class="report-export-note">Local-only: files are saved on this computer. The clinician handoff and AI exports include raw genotype calls; the personal report and both PDFs are summaries.</p>

  {#if hasStatus}
    <div class="report-export-status" role="status">
      {#if audienceExportHint}<span>{audienceExportHint}</span>{/if}
      {#if discoveryExportHint}<span>{discoveryExportHint}</span>{/if}
    </div>
  {/if}
</section>

<style>
  /* No width of its own: the shared page frame sets it, so the bar lines up with the blocks around it. */
  .report-export-strip {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.35rem 0.9rem;
    margin: 0.5rem 0 0.6rem;
    padding: 0.4rem 0.75rem;
    box-sizing: border-box;
    border-color: var(--border-strong);
    background: var(--surface-subtle);
  }

  .report-export-title {
    margin: 0;
    color: var(--text-primary);
    font-size: 0.85rem;
  }

  /* A calm helper line that stays visible beside the exports; it never carries an alarm color. */
  .report-export-note {
    grid-column: 1 / -1;
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.72rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .report-export-primary {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0.4rem;
    flex-wrap: wrap;
    min-width: 0;
  }

  .report-export-more {
    position: relative;
  }

  .report-export-more > summary {
    display: inline-flex;
    min-height: 2.1rem;
    align-items: center;
    box-sizing: border-box;
    padding: 0 0.7rem;
    border: 1px solid var(--border-color);
    border-radius: 0.4rem;
    color: var(--text-secondary);
    cursor: pointer;
    font-size: 0.76rem;
    font-weight: 700;
    list-style: none;
  }

  .report-export-more > summary::-webkit-details-marker {
    display: none;
  }

  .report-export-more > summary::after {
    content: '⌄';
    margin-left: 0.35rem;
  }

  .report-export-more[open] > summary {
    border-color: var(--border-strong);
    color: var(--text-primary);
  }

  .report-export-more[open] > summary::after {
    content: '⌃';
  }

  .report-export-more > summary:hover {
    border-color: var(--accent);
    color: var(--text-primary);
  }

  .report-export-more > summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .report-export-more-menu {
    position: absolute;
    z-index: 4;
    top: calc(100% + 0.35rem);
    left: 0;
    display: grid;
    min-width: 13rem;
    max-width: min(20rem, calc(100vw - 2rem));
    gap: 0.35rem;
    padding: 0.45rem;
    border: 1px solid var(--border-strong);
    border-radius: 0.55rem;
    background: var(--surface-raised);
    box-shadow: var(--shadow-card);
  }

  .report-export-more-menu .btn {
    justify-content: flex-start;
    text-align: left;
  }

  .report-export-more-note {
    margin: 0.1rem 0.15rem 0;
    color: var(--text-secondary);
    font-size: 0.7rem;
    line-height: 1.35;
  }

  .report-export-status {
    display: grid;
    grid-column: 1 / -1;
    gap: 0.2rem;
    color: var(--text-secondary);
    font-size: 0.72rem;
  }

  /* The sidebar takes about 320px, so the helper line only fits beside the buttons in a wide window. */
  @media (min-width: 1500px) {
    .report-export-strip {
      grid-template-columns: auto auto minmax(0, 1fr);
    }

    .report-export-note {
      grid-column: auto;
    }
  }
</style>
