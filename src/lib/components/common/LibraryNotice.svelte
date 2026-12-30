<!-- ./src/lib/components/common/LibraryNotice.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { invoke, isTauri } from '@tauri-apps/api/core';
  import { relaunch } from '@tauri-apps/plugin-process';
  import { selectDirectory, setLibraryDir } from '../../api/tauri';
  import { dialogStore } from '../../utils/dialogState.svelte';
  import { pickLibraryNotice, type LibraryNoticeAction, type LibraryNoticeState } from './libraryNotice';
  import '#lib/styles/components/library-notice.css';

  /*
  Purpose: Ask about a macOS library that needs attention (failed move, iCloud folder, older library).
  Inputs: profileCount. The native side answers with nothing on Windows and Linux.
  Outputs: A banner; a chosen action restarts the app.
  */

  let { profileCount = 0 }: { profileCount?: number } = $props();

  const DISMISSED_KEY = 'gc.library.noticeDismissed';

  let notice = $state<LibraryNoticeState | null>(null);
  let dismissed = $state<string[]>([]);
  let busy = $state(false);
  let error = $state('');
  let view = $derived(notice ? pickLibraryNotice(notice, profileCount, dismissed) : null);

  async function refresh() {
    notice = await invoke<LibraryNoticeState>('get_library_notice');
  }

  function storedDismissals(): string[] {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]');
      return Array.isArray(stored) ? stored.filter((key): key is string => typeof key === 'string') : [];
    } catch {
      return [];
    }
  }

  onMount(() => {
    if (!isTauri()) return;
    dismissed = storedDismissals();
    void refresh().catch((cause) => {
      error = cause instanceof Error ? cause.message : String(cause);
    });
  });

  async function restart() {
    try {
      await relaunch();
    } catch {
      dialogStore.alert('Restart Genomics Caddy to finish.', 'Restart required');
    }
  }

  async function bringIn(folder: string) {
    await invoke('import_older_library', { folder });
    await restart();
  }

  async function act(action: LibraryNoticeAction) {
    if (busy || !view || !notice) return;
    busy = true;
    error = '';
    try {
      if (action === 'restart') {
        await restart();
      } else if (action === 'cancel-move') {
        await invoke('cancel_library_move');
        await refresh();
      } else if (action === 'move-into-app' && notice.synced_folder) {
        await bringIn(notice.synced_folder);
      } else if (action === 'open-found' && notice.found_library) {
        if (profileCount === 0) {
          await bringIn(notice.found_library);
        } else {
          await setLibraryDir(notice.found_library, 'use');
          await restart();
        }
      } else if (action === 'choose-folder') {
        const folder = await selectDirectory();
        if (folder) await bringIn(folder);
      } else if (action === 'dismiss') {
        if (view.remember) {
          localStorage.setItem(DISMISSED_KEY, JSON.stringify([...storedDismissals(), view.key]));
        }
        dismissed = [...dismissed, view.key];
      }
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    } finally {
      busy = false;
    }
  }
</script>

{#if view}
  <section class="library-notice no-print" class:warning={view.tone === 'warning'} role="status" aria-label="Library notice">
    <p class="library-notice-copy">{view.message}</p>
    <div class="library-notice-actions">
      {#each view.actions as action (action.id)}
        <button type="button" class="btn btn-secondary btn-sm" disabled={busy} onclick={() => act(action.id)}>
          {action.label}
        </button>
      {/each}
    </div>
    {#if error}
      <p class="library-notice-error" role="alert">{error}</p>
    {/if}
  </section>
{/if}
