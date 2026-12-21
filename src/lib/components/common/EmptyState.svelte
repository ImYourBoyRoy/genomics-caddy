<!-- ./src/lib/components/common/EmptyState.svelte -->
<script lang="ts">
  import type { AppPaths } from '../../types/genomics';
  import { referenceInventory } from '../../stores/referenceInventory.svelte';
  import { welcomeCatalogCard, type StorageSummary } from '../../utils/referenceProgressText';
  import '#lib/styles/components/empty-state.css';

  /*
  Purpose: Welcome / onboarding screen when no genome profile is selected.
  Responsibilities:
  - Brand intro + ordered setup: install the coordinate map, download catalogs, then import DNA.
  - Step 2 reads the single reference inventory store, the same one the sidebar rows read, so "N of 9 databases ready", the
    stage counts, the files working now, speed and time left move together with the sidebar. A catalog counts as
    ready only when its own import is recorded (never because a shared table has rows).
  - The Step 2 button is off while a run is active (with a one-line reason); a press that still arrives says a
    download is already running and where its progress is.
  - Optional path diagnostics for troubleshooting.
  */

  interface Props {
    appPaths: AppPaths | null;
    isChainDownloaded?: boolean;
    runtimeAvailable?: boolean;
    /** Free space and what the missing catalogs need; filled by the storage settings. Shown as a plain line. */
    storageSummary?: StorageSummary | null;
    onImportGenome?: () => void;
    onDownloadDatabases?: () => void;
    onOpenSettings?: () => void;
    onDownloadChain?: () => void;
    onOpenHelp?: () => void;
    /** Bring the sidebar's databases list into view (where the run's progress is). */
    onShowProgress?: () => void;
  }

  let {
    appPaths,
    isChainDownloaded = false,
    runtimeAvailable = true,
    storageSummary = null,
    onImportGenome,
    onDownloadDatabases,
    onOpenSettings,
    onDownloadChain,
    onOpenHelp,
    onShowProgress,
  }: Props = $props();

  // `referenceInventory.now` ticks once a second only while something runs, which keeps countdowns moving.
  let card = $derived(
    welcomeCatalogCard(referenceInventory.state, { storage: storageSummary, now: referenceInventory.now, catalog: referenceInventory.catalog }),
  );
  let pressNote = $state('');

  function handleStep2() {
    if (card.disabled) {
      pressNote = card.pressNote;
      onShowProgress?.();
      return;
    }
    pressNote = '';
    if (card.mode !== 'unknown' && card.catalog.counts.missing === 0) onOpenSettings?.();
    else onDownloadDatabases?.();
  }

  $effect(() => {
    if (!card.disabled) pressNote = '';
  });
</script>

<div class="welcome-screen">
  <img src="/logo.png" alt="Genomics Caddy Logo" class="welcome-logo" />
  <h1>Genomics Caddy</h1>
  <p class="welcome-lead">
    Set up the coordinate map and reference catalogs, then import your AncestryDNA or 23andMe export, or an exome or genome VCF. Standard reports run on this machine.
  </p>

  <div class="welcome-cta-grid">
    {#if !isChainDownloaded}
      <button type="button" class="welcome-cta primary" onclick={() => onDownloadChain?.()} disabled={!runtimeAvailable}>
        <span class="welcome-cta-kicker">Step 1 · Required</span>
        <strong>Install coordinate map</strong>
        <span class="welcome-cta-hint">Required before DNA files can be checked or analyzed. This maps genome positions; it does not change DNA calls.</span>
      </button>
    {:else}
      <div class="welcome-cta welcome-cta-static" role="status">
        <span class="welcome-cta-kicker">Step 1 · Complete</span>
        <strong>Coordinate map installed</strong>
        <span class="welcome-cta-hint">The coordinate requirement is met. Reference catalogs add broader research results.</span>
      </div>
    {/if}

    <button
      type="button"
      class="welcome-cta"
      class:primary={isChainDownloaded && (card.mode === 'unknown' || card.mode === 'missing')}
      onclick={handleStep2}
      disabled={!runtimeAvailable}
      aria-disabled={card.disabled ? 'true' : undefined}
      aria-busy={card.disabled}
      aria-describedby="welcome-step2-detail"
    >
      <span class="welcome-cta-kicker">Step 2</span>
      <strong>{card.title}</strong>
      <span class="welcome-cta-hint" id="welcome-step2-detail">
        {card.headline}
        {#if card.segments}<br />{card.segments}{/if}
      </span>
      {#if card.items.length > 0}
        <ul class="welcome-cta-items" aria-label="Files working now">
          {#each card.items as item (item.id)}
            <li>
              <span class="welcome-cta-item-name">{item.label}{#if item.percent != null} · {item.percent}%{/if}</span>
              <span class="welcome-cta-item-line">{item.line}</span>
            </li>
          {/each}
        </ul>
      {/if}
      {#if card.speedAndEta}
        <span class="welcome-cta-hint">{card.speedAndEta}</span>
      {/if}
      {#if card.disabled}
        <span class="welcome-cta-hint">{card.reason}</span>
      {/if}
      {#if card.storage}
        <span class="welcome-cta-hint" class:welcome-cta-warning={card.storage.warning}>{card.storage.text}</span>
      {/if}
    </button>
    {#if pressNote}
      <p class="welcome-data-note" role="status">{pressNote}</p>
    {/if}

    <button type="button" class="welcome-cta" class:primary={isChainDownloaded && card.mode !== 'unknown' && card.catalog.counts.missing === 0} onclick={() => onImportGenome?.()} disabled={!runtimeAvailable || !isChainDownloaded} title={!isChainDownloaded ? 'Install the coordinate map before importing DNA.' : undefined}>
      <span class="welcome-cta-kicker">Step 3</span>
      <strong>Import DNA file</strong>
      <span class="welcome-cta-hint">
        {#if !isChainDownloaded}
          Available after the required coordinate map is installed
        {:else}
          Choose a local array export (.txt, .csv, .tsv, .zip) or a sequencing .vcf / .vcf.gz
        {/if}
      </span>
    </button>
  </div>

  <p class="welcome-data-note" role="note">
    Reference catalogs download separately and can take time to install. The app shows each download and indexing status. Allele-frequency data is a separate optional gnomAD resource.
  </p>

  <div class="welcome-aside-row">
    <p class="welcome-aside">Use Data controls for downloads, profiles, and progress while you work.</p>
    <button type="button" class="welcome-help-link" onclick={() => onOpenHelp?.()}>
      <span class="welcome-help-icon" aria-hidden="true">i</span>
      <span>Help &amp; app info</span>
      <span class="welcome-help-arrow" aria-hidden="true">→</span>
    </button>
  </div>

  {#if !runtimeAvailable}
    <p class="welcome-runtime-note" role="note">
      This is a browser preview. Local DNA import, catalogs, and saved profiles are available in the desktop app.
    </p>
  {/if}

  {#if appPaths}
    <details class="app-paths-info">
      <summary>Storage paths</summary>
      <p><strong>Database</strong>: <code>{appPaths.db_path}</code></p>
      <p><strong>Liftover chain</strong>: <code>{appPaths.chain_path}</code></p>
    </details>
  {/if}
</div>
