<!-- ./src/lib/components/databases/DatabasesPage.svelte -->
<script lang="ts">
  /*
  Purpose: The Databases screen. It always leads with one plain sentence and one button for whatever should happen next
  (install the coordinate map, download, try again, update, or nothing), then lists every database with its live state.
  Works before any DNA is imported. Downloads belong to the sidebar; this page only shows them and passes presses on.
  Inputs: the published databases view, the shared activity, coordinate-map state, and callbacks. Outputs: none.
  Styling lives in styles/components/databases-page.css (static sheet for WebKitGTK).
  */
  import ProgressTrack from '../sidebar/ProgressTrack.svelte';
  import ReferenceDatabaseRow from '../sidebar/ReferenceDatabaseRow.svelte';
  import type { RowAction } from '../sidebar/referenceDatabases';
  import type { ReferenceUpdateMode } from '../../utils/referenceAutoPrefs';
  import { storageLine, type StorageSummary } from '../../utils/referenceProgressText';
  import type { ReferenceActivity } from '../sidebar/referenceActivity';
  import { databasesGuide, type DatabasesView, type GuideActionId } from './databasesGuide';
  import '#lib/styles/components/databases-page.css';

  interface Props {
    view: DatabasesView | null;
    activity: ReferenceActivity;
    /** Free space and what the missing files need; null when it is not known. */
    storageSummary?: StorageSummary | null;
    isChainDownloaded: boolean;
    isDownloadingChain: boolean;
    runtimeAvailable: boolean;
    /** True once a DNA profile exists; without one, "ready" leads on to importing DNA. */
    hasProfile: boolean;
    onGuideAction: (id: GuideActionId) => void;
    onRowAction: (rowId: string, actionId: RowAction['id']) => void;
    onModeChange: (mode: ReferenceUpdateMode) => void;
    onDownloadChain: () => void;
    onOpenReport: () => void;
    onOpenSettings: () => void;
  }

  let {
    view, activity, storageSummary = null, isChainDownloaded, isDownloadingChain, runtimeAvailable, hasProfile,
    onGuideAction, onRowAction, onModeChange, onDownloadChain, onOpenReport, onOpenSettings,
  }: Props = $props();

  const guide = $derived(databasesGuide(view, activity));
  const storage = $derived(guide.kind === 'download' || guide.kind === 'fix' ? storageLine(storageSummary) : null);
  const MODES: readonly { id: ReferenceUpdateMode; label: string }[] = [
    { id: 'manual', label: 'Only when I press a button' },
    { id: 'notify', label: 'Tell me when updates are ready' },
    { id: 'auto', label: 'Automatically, in the background' },
  ];
  const trackVariant = $derived(activity.percent == null ? 'preparing' : activity.kind === 'indexing' ? 'indexing' : 'download');
</script>

<div class="dbpage pg-scope">
  <header class="dbpage-head">
    <h2 class="ds-title">Databases</h2>
    <p class="ds-lead">Public research files the app compares your DNA with. They are saved on this computer, and your DNA never leaves it.</p>
  </header>

  {#if !isChainDownloaded}
    <section class="dbpage-next" data-tone="attention" aria-labelledby="dbpage-map-title">
      <div>
        <h3 id="dbpage-map-title">Install the coordinate map</h3>
        <p>This small file is required before DNA can be imported. It lines up DNA positions and does not change your DNA calls.</p>
      </div>
      <button type="button" class="btn btn-primary" disabled={isDownloadingChain || !runtimeAvailable} onclick={onDownloadChain}>
        {isDownloadingChain ? 'Installing…' : 'Install coordinate map'}
      </button>
    </section>
  {/if}

  <section class="dbpage-next" data-tone={guide.tone} data-kind={guide.kind} aria-labelledby="dbpage-next-title">
    <div>
      <h3 id="dbpage-next-title">{guide.title}</h3>
      {#if activity.active}
        <p class="dbpage-now">{activity.detail}</p>
        <ProgressTrack percent={activity.percent ?? -1} variant={trackVariant} label="Reference data progress" />
      {/if}
      <p>{guide.body}</p>
      {#if storage}<p class:dbpage-lock={storage.warning}>{storage.text}</p>{/if}
      {#if guide.action && !guide.action.enabled && guide.action.disabledReason}
        <p class="dbpage-lock">{guide.action.disabledReason}</p>
      {/if}
    </div>
    {#if guide.action || (guide.kind === 'ready' && isChainDownloaded)}
      <div class="dbpage-next-actions">
        {#if guide.kind === 'ready' && isChainDownloaded}
          <button type="button" class="btn btn-primary" onclick={onOpenReport}>{hasProfile ? 'Open your report' : 'Next: add your DNA'}</button>
        {/if}
        {#if guide.action}
          {@const action = guide.action}
          <button
            type="button"
            class="btn"
            class:btn-primary={guide.kind !== 'ready'}
            class:btn-secondary={guide.kind === 'ready'}
            disabled={!action.enabled}
            onclick={() => onGuideAction(action.id)}
          >{action.label}</button>
        {/if}
      </div>
    {/if}
  </section>

  {#if view?.notice}
    <p class="refdb-notice" role="status">{view.notice}</p>
  {/if}

  {#if view}
    <section class="dbpage-all" aria-labelledby="dbpage-all-title">
      <div class="dbpage-all-head">
        <h3 id="dbpage-all-title">What each one adds</h3>
        <span>{view.catalog.headline}</span>
      </div>
      <ul class="dbpage-list">
        {#each view.rows as row (row.id)}
          <ReferenceDatabaseRow {row} onAction={onRowAction} />
        {/each}
      </ul>
    </section>

    <section class="dbpage-auto" aria-labelledby="dbpage-auto-title">
      <div>
        <h3 id="dbpage-auto-title">How should they stay up to date?</h3>
        <p>{view.autoNote}</p>
      </div>
      <select
        class="dbpage-mode"
        aria-labelledby="dbpage-auto-title"
        value={view.mode}
        disabled={!runtimeAvailable}
        onchange={(event) => onModeChange(event.currentTarget.value as ReferenceUpdateMode)}
      >
        {#each MODES as mode (mode.id)}<option value={mode.id}>{mode.label}</option>{/each}
      </select>
      <button type="button" class="refdb-link" onclick={onOpenSettings}>Storage folder and advanced options</button>
    </section>
  {/if}
</div>
