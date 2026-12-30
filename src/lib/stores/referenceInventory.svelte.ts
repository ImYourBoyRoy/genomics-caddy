// ./src/lib/stores/referenceInventory.svelte.ts
/**
 * The single source of truth for reference data: what is on this computer and what is happening to it right now.
 *
 * Seeded at launch from `get_local_offline_inventory` (instant, no network) and patched in place by
 * `offline:asset_state` events; download and import progress events land here too. The sidebar rows, the welcome
 * "Step 2" card, the report strip, the status card and the activity strip all read this store. The slow remote check
 * (`check_offline_data_updates`) only merges update flags, remote errors, check time and remote sizes into it.
 *
 * All rules (event ordering, strict "ready", merging) live in the pure reducer
 * (`utils/referenceInventoryReducer.ts`, unit-tested); this file only holds the state, the one-second display tick,
 * and the re-read from disk when the window regains focus (an event can be missed during a webview reload).
 * Nothing here reads DNA, genotypes or profile data.
 */

import { getLocalOfflineInventory } from '../api/tauri';
import type { OfflineUpdateCheck } from '../types/research';
import {
  applyAssetState,
  applyDownloadProgress,
  applyImportProgress,
  clearProgress,
  clearUpdateFlag,
  emptyInventory,
  isActiveStage,
  mergeRemoteCheck,
  seedInventory,
  setRemoteChecking,
  setRemoteFresh,
  settleRun,
  tickInventory,
  toOfflineUpdateCheck,
  type AssetStateEvent,
  type DownloadProgressEvent,
  type ImportProgressEvent,
  type InventoryState,
} from '../utils/referenceInventoryReducer';
import { buildCatalogModel, type CatalogModel } from '../utils/referenceCatalogModel';
import { localReadRetryDelayMs } from '../utils/referenceRefresh';

const FOCUS_REFRESH_MIN_GAP_MS = 5_000;

class ReferenceInventoryStore {
  state = $state.raw<InventoryState>(emptyInventory());
  /** Wall clock for countdowns, advanced once a second only while something is running. */
  now = $state(Date.now());
  /** The same data in the older `OfflineUpdateCheck` shape; null until the local inventory has been read. */
  snapshot = $derived<OfflineUpdateCheck | null>(toOfflineUpdateCheck(this.state));
  /** THE catalog model: the nine files, their one state each, the counts and the one headline. Surfaces render this. */
  catalog = $derived<CatalogModel>(buildCatalogModel(this.state));

  #timer: ReturnType<typeof setInterval> | null = null;
  #refreshing: Promise<boolean> | null = null;
  #lastRefreshAt = 0;
  #retry: ReturnType<typeof setTimeout> | null = null;
  #failures = 0;

  get seeded(): boolean {
    return this.state.seeded;
  }

  /** Something is transferring, waiting or indexing. */
  get busy(): boolean {
    return Object.values(this.state.assets).some((asset) => isActiveStage(asset.stage)) || Object.keys(this.state.downloads).length > 0;
  }

  #set(next: InventoryState): void {
    if (next === this.state) return;
    this.state = next;
    this.#syncTimer();
  }

  #syncTimer(): void {
    const active = this.busy;
    if (active && this.#timer == null) {
      this.#timer = setInterval(() => {
        this.now = Date.now();
        this.#set(tickInventory(this.state, this.now));
        if (!this.busy) this.#syncTimer();
      }, 1000);
    } else if (!active && this.#timer != null) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  applyAssetState(event: AssetStateEvent): void {
    this.now = Date.now();
    this.#set(applyAssetState(this.state, event, this.now));
  }

  applyDownloadProgress(event: DownloadProgressEvent): void {
    this.now = Date.now();
    this.#set(applyDownloadProgress(this.state, event, this.now));
  }

  applyImportProgress(event: ImportProgressEvent): void {
    this.now = Date.now();
    this.#set(applyImportProgress(this.state, event, this.now));
  }

  clearProgress(assetId: string): void {
    this.#set(clearProgress(this.state, assetId));
  }

  clearUpdateFlag(assetId: string): void {
    this.#set(clearUpdateFlag(this.state, assetId));
  }

  /** A run ended: show the truth from disk for anything still shown as mid-run. */
  settleRun(): void {
    this.#set(settleRun(this.state));
  }

  setRemoteChecking(checking: boolean): void {
    this.#set(setRemoteChecking(this.state, checking));
  }

  /** A remote check started: it runs beside everything else; update flags are hidden until it answers. */
  beginRemoteCheck(): void {
    this.#set(setRemoteFresh(setRemoteChecking(this.state, true), false));
  }

  /** The remote check failed: the old update flags are not trusted until a check answers. */
  failRemoteCheck(): void {
    this.#set(setRemoteFresh(setRemoteChecking(this.state, false), false));
  }

  mergeRemote(check: OfflineUpdateCheck, fresh: boolean): void {
    this.#set(mergeRemoteCheck(this.state, check, fresh));
  }

  /**
   * Re-read the local inventory (no network). An event that arrives while the read is in flight wins for its asset.
   * Returns false when the read failed (the database was busy or unreadable): the store keeps what it had, or stays
   * "checking", and reads again by itself.
   */
  refreshLocal(): Promise<boolean> {
    if (this.#refreshing) return this.#refreshing;
    const since = this.state.eventVersion;
    this.#refreshing = (async () => {
      try {
        const inventory = await getLocalOfflineInventory();
        this.#set(seedInventory(this.state, inventory, { sinceVersion: since }));
        this.#lastRefreshAt = Date.now();
        this.#failures = 0;
        this.#cancelRetry();
        return true;
      } catch (error) {
        console.warn('Reading the local reference inventory failed:', error);
        this.#scheduleRetry();
        return false;
      } finally {
        this.#refreshing = null;
      }
    })();
    return this.#refreshing;
  }

  #scheduleRetry(): void {
    if (this.#retry != null) return;
    const delay = localReadRetryDelayMs(this.#failures, this.state.seeded);
    if (delay == null) return;
    this.#failures += 1;
    this.#retry = setTimeout(() => {
      this.#retry = null;
      void this.refreshLocal();
    }, delay);
  }

  #cancelRetry(): void {
    if (this.#retry == null) return;
    clearTimeout(this.#retry);
    this.#retry = null;
  }

  /** Re-read from disk when the window regains focus or the webview comes back. Returns a disposer. */
  watchFocus(): () => void {
    if (typeof window === 'undefined') return () => {};
    const refresh = () => {
      if (Date.now() - this.#lastRefreshAt < FOCUS_REFRESH_MIN_GAP_MS) return;
      void this.refreshLocal();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      this.#cancelRetry();
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }
}

export const referenceInventory = new ReferenceInventoryStore();
