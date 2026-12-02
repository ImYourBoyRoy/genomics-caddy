<!-- ./src/lib/components/settings/MarkerPacksPanel.svelte -->
<script lang="ts">
  /*
  Purpose: Settings panel for the marker packs installed on this computer.
  Shows which pack set produced reports, flags packs that differ from the app's built-in copy,
  resets a pack to the built-in copy, restores backups, and checks GitHub for a signed pack update.
  Every action that changes a pack backs the current copy up first; the update check only downloads
  public files and nothing is written until "Apply update" is pressed.
  Inputs: none (talks to the Tauri pack commands). Outputs: reloads the shared marker pack store after a change.
  Styling lives in styles/components/marker-packs-panel.css (static sheet for WebKitGTK).
  */
  import { onMount } from 'svelte';
  import {
    applyMarkerPackUpdate,
    getMarkerPackStatus,
    resetMarkerPack,
    restoreMarkerPackBackup,
    type MarkerPackStatus,
    type MarkerPackStatusEntry,
  } from '../../api/tauri';
  import { markerPacksStore } from '../../utils/markerPacksState.svelte';
  import { packUpdateStore } from '../../utils/packUpdateState.svelte';
  import '#lib/styles/components/marker-packs-panel.css';

  interface Props {
    runtimeAvailable?: boolean;
  }

  let { runtimeAvailable = true }: Props = $props();

  let status = $state<MarkerPackStatus | null>(null);
  // The update check is shared with the sidebar card, so both always show the same answer.
  const update = $derived(packUpdateStore.check);
  let busy = $state<'loading' | 'checking' | 'applying' | 'resetting' | 'restoring' | null>(null);
  let confirmReset = $state<string | null>(null);
  let notice = $state<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const STATUS_LABELS: Record<MarkerPackStatusEntry['status'], string> = {
    current: 'Built-in',
    updated: 'Updated',
    edited: 'Edited',
    missing: 'Missing',
    user_owned: 'Your research',
  };

  const attention = $derived((status?.packs ?? []).filter((pack) => pack.status === 'edited' || pack.status === 'missing'));
  const matchesApp = $derived(status?.bundle.status === 'matches_app');
  const changedPacks = $derived((update?.changes ?? []).filter((change) => change.change !== 'unchanged'));
  const keptCount = $derived(changedPacks.filter((change) => !change.will_apply).length);

  async function refresh() {
    try {
      status = await getMarkerPackStatus();
    } catch (error) {
      notice = { kind: 'error', text: `Could not read the marker packs: ${String(error)}` };
    }
  }

  async function afterChange(text: string) {
    await markerPacksStore.reload();
    await refresh();
    await packUpdateStore.refreshInstalled();
    notice = { kind: 'ok', text };
  }

  async function reset(pack: MarkerPackStatusEntry) {
    busy = 'resetting';
    notice = null;
    try {
      const backedUp = await resetMarkerPack(pack.id);
      confirmReset = null;
      await afterChange(
        backedUp
          ? `${pack.label} was reset to the built-in copy. Your previous copy is in Backups.`
          : `${pack.label} was restored from the built-in copy.`,
      );
    } catch (error) {
      notice = { kind: 'error', text: String(error) };
    } finally {
      busy = null;
    }
  }

  async function restore(name: string, file: string) {
    busy = 'restoring';
    notice = null;
    try {
      await restoreMarkerPackBackup(name, file);
      await afterChange(`${file} was restored from the backup. The copy it replaced was backed up too.`);
    } catch (error) {
      notice = { kind: 'error', text: String(error) };
    } finally {
      busy = null;
    }
  }

  async function check() {
    busy = 'checking';
    notice = null;
    await packUpdateStore.run();
    busy = null;
  }

  async function apply() {
    busy = 'applying';
    notice = null;
    try {
      const result = await applyMarkerPackUpdate();
      packUpdateStore.clear();
      const kept = result.kept_edited.length ? ` ${result.kept_edited.join(', ')} kept because you edited it.` : '';
      await afterChange(`Marker packs updated (${result.replaced.length} replaced).${kept}`);
    } catch (error) {
      notice = { kind: 'error', text: String(error) };
    } finally {
      busy = null;
    }
  }

  function when(unix: number): string {
    return new Date(unix * 1000).toLocaleString();
  }

  onMount(() => {
    if (!runtimeAvailable) return;
    busy = 'loading';
    void refresh().finally(() => {
      busy = null;
    });
  });
</script>

<div class="marker-packs-panel">
  {#if !runtimeAvailable}
    <p class="marker-packs-muted">Marker pack management is available in the desktop app.</p>
  {:else}
    <div class="marker-packs-summary">
      {#if status}
        <p>
          Reports use marker pack set <code>{status.bundle.bundle_id}</code>.
          {#if matchesApp}
            <span class="marker-packs-chip marker-packs-chip-ok">Matches this app</span>
          {:else}
            <span class="marker-packs-chip marker-packs-chip-warn">Differs from this app</span>
          {/if}
          {#if status.bundle.user_packs?.length}
            <span class="marker-packs-chip">Plus your packs: {status.bundle.user_packs.join(', ')}</span>
          {/if}
        </p>
        {#if !matchesApp}
          <p class="marker-packs-muted">
            Some installed packs differ from the ones built into this app version, so results can differ from a fresh install.
            Reports say so.
          </p>
        {/if}
      {:else if busy === 'loading'}
        <p class="marker-packs-muted">Reading marker packs…</p>
      {/if}
    </div>

    <p class="marker-packs-live" role="status" aria-live="polite">
      {#if notice}
        <span class:marker-packs-error={notice.kind === 'error'} class:marker-packs-success={notice.kind === 'ok'}>{notice.text}</span>
      {/if}
    </p>

    {#if status}
      {#if attention.length}
        <ul class="marker-packs-list" aria-label="Packs that need attention">
          {#each attention as pack (pack.id)}
            <li class="marker-packs-item">
              <div class="marker-packs-item-main">
                <strong>{pack.label}</strong>
                <span class="marker-packs-chip marker-packs-chip-warn">{STATUS_LABELS[pack.status]}</span>
                {#if pack.marker_count !== null}<span class="marker-packs-muted">{pack.marker_count} markers</span>{/if}
                {#if status.warnings[pack.id]}<p class="marker-packs-muted">{status.warnings[pack.id]}</p>{/if}
              </div>
              {#if confirmReset === pack.id}
                <div class="marker-packs-actions">
                  <span class="marker-packs-muted">Replace with the built-in copy? Yours is backed up first.</span>
                  <button type="button" class="btn btn-primary btn-sm" disabled={busy !== null} onclick={() => reset(pack)}>Reset {pack.label}</button>
                  <button type="button" class="btn btn-secondary btn-sm" onclick={() => (confirmReset = null)}>Cancel</button>
                </div>
              {:else}
                <button type="button" class="btn btn-secondary btn-sm" disabled={busy !== null} onclick={() => (confirmReset = pack.id)}>
                  Reset to built-in…
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="marker-packs-muted">Every built-in pack is unedited.</p>
      {/if}

      <details class="marker-packs-details">
        <summary>All packs ({status.packs.length})</summary>
        <ul class="marker-packs-compact">
          {#each status.packs as pack (pack.id)}
            <li>
              <span>{pack.label}</span>
              <span class="marker-packs-muted">{pack.marker_count ?? 0} markers · {STATUS_LABELS[pack.status]}</span>
            </li>
          {/each}
        </ul>
      </details>
    {/if}

    <div class="marker-packs-update">
      <h4>Pack updates</h4>
      <p class="marker-packs-muted">
        Checking downloads public pack files from GitHub and verifies their signature. No genotype data, profile or setting is sent.
        Nothing changes until you apply an update.
      </p>
      <button type="button" class="btn btn-secondary btn-sm" disabled={busy !== null} onclick={check}>
        {busy === 'checking' ? 'Checking…' : 'Check for pack updates'}
      </button>

      {#if packUpdateStore.error}
        <p class="marker-packs-live" role="status">
          <span class:marker-packs-error={packUpdateStore.error.kind !== 'not_published'}>{packUpdateStore.error.message}</span>
        </p>
        <details class="marker-packs-details">
          <summary>Details for support</summary>
          <p class="marker-packs-muted">{packUpdateStore.error.detail}</p>
        </details>
      {/if}

      {#if update}
        <p class="marker-packs-live" role="status">{update.message}</p>
        {#if update.state === 'available'}
          <ul class="marker-packs-list" aria-label="Pack changes in this update">
            {#each changedPacks as change (change.id)}
              <li class="marker-packs-item">
                <div class="marker-packs-item-main">
                  <strong>{change.label}</strong>
                  <span class="marker-packs-muted">
                    {change.markers_before} → {change.markers_after} markers
                    ({change.added} new, {change.changed} updated, {change.removed} removed)
                  </span>
                  {#if !change.will_apply}
                    <span class="marker-packs-chip marker-packs-chip-warn">Kept: you edited it</span>
                  {/if}
                  {#if change.examples.length}
                    <p class="marker-packs-muted">{change.examples.join(' · ')}</p>
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
          {#if keptCount}
            <p class="marker-packs-muted">{keptCount} edited pack(s) will be kept as they are.</p>
          {/if}
          <div class="marker-packs-actions">
            <button type="button" class="btn btn-primary btn-sm" disabled={busy !== null} onclick={apply}>
              {busy === 'applying' ? 'Applying…' : 'Apply update'}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" disabled={busy !== null} onclick={() => packUpdateStore.clear()}>Not now</button>
          </div>
        {/if}
      {/if}
    </div>

    {#if status?.backups.length}
      <details class="marker-packs-details">
        <summary>Backups ({status.backups.length})</summary>
        <p class="marker-packs-muted">
          A backup is made before a pack is replaced. Restoring a file backs up the copy it replaces.
        </p>
        <ul class="marker-packs-list" aria-label="Pack backups">
          {#each status.backups as set (set.name)}
            <li class="marker-packs-item">
              <div class="marker-packs-item-main">
                <strong>{when(set.created_unix)}</strong>
                <span class="marker-packs-muted">app {set.app_version}</span>
                <div class="marker-packs-actions">
                  {#each set.files as file (file)}
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      disabled={busy !== null || file === 'manifest.json'}
                      onclick={() => restore(set.name, file)}
                      aria-label={`Restore ${file} from the backup made ${when(set.created_unix)}`}
                    >
                      Restore {file}
                    </button>
                  {/each}
                </div>
              </div>
            </li>
          {/each}
        </ul>
      </details>
    {/if}
  {/if}
</div>
