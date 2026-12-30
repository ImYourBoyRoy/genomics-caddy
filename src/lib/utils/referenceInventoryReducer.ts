// ./src/lib/utils/referenceInventoryReducer.ts
/*
Purpose: Pure reducer behind the single reference-data inventory store (`stores/referenceInventory.svelte.ts`).
One state answers "what is on this computer and what is happening to it right now" for the welcome card, the sidebar
rows, the activity strip, the report strip and the status card.
Rules:
- Local facts come from `get_local_offline_inventory` (instant, no network) and from `offline:asset_state` events.
  A snapshot is applied only when its `seq` is higher than the stored one for that asset, so out-of-order and
  duplicate events change nothing, and applying the same event twice is a no-op (the same state object comes back).
- The remote check only MERGES update flags, remote errors, check time and remote sizes. It never replaces local
  presence, indexed flags or counts.
- "Ready" is strict: the asset's own `indexed` flag, never `row_count > 0` of a table that two assets share (dbSNP
  merged and withdrawn). A download the person deleted after indexing stays ready while its indexed rows are there.
- Nothing here reads DNA, genotypes or profile data.
*/

import type { OfflineAssetStatus, OfflineUpdateCheck } from '../types/research';
import {
  aggregateDownloads,
  smoothEta,
  updateDownloadProgress,
  type AggregateDownload,
  type DownloadProgressSample,
  type EtaDisplay,
} from './offlineDownloadProgress';

export type AssetStage =
  | 'queued'
  | 'checking'
  | 'downloading'
  | 'retrying'
  | 'downloaded'
  | 'indexing'
  | 'ready'
  | 'failed'
  | 'cancelled';

export type TransferErrorKind =
  | 'network'
  | 'timeout'
  | 'server'
  | 'rate_limited'
  | 'not_found'
  | 'refused'
  | 'disk_full'
  | 'checksum'
  | 'size_ceiling'
  | 'cancelled'
  | 'other';

/** `offline:asset_state` payload: the full per-asset snapshot (not a delta). */
export interface AssetStateEvent {
  asset_id: string;
  seq: number;
  stage: AssetStage;
  local_present: boolean;
  local_bytes: number;
  remote_bytes: number | null;
  row_count: number;
  indexed: boolean;
  indexed_at: number | null;
  import_pending?: boolean;
  version_label: string | null;
  update_available: boolean;
  attempt: number | null;
  max_attempts: number | null;
  retry_in_secs: number | null;
  error_kind: TransferErrorKind | null;
  message: string | null;
}

/** `offline:download_progress` payload (the speed fields are additive and optional). */
export interface DownloadProgressEvent {
  asset_id: string;
  label?: string;
  bytes_downloaded: number;
  total_bytes: number;
  resumed_bytes?: number;
  speed_bps?: number | null;
  elapsed_secs?: number | null;
  host?: string | null;
}

export interface ImportProgressInfo {
  percent?: number | null;
  rows_processed: number;
  rows_per_second?: number;
  eta_seconds?: number | null;
  message: string;
}

export type ImportProgressEvent = ImportProgressInfo & { asset_id: string };

export const ACTIVE_STAGES: readonly AssetStage[] = ['queued', 'checking', 'downloading', 'retrying', 'downloaded', 'indexing'];
const SETTLED_STAGES: readonly AssetStage[] = ['ready', 'failed', 'cancelled'];

export interface InventoryAsset extends OfflineAssetStatus {
  /** This asset's own import is recorded (the backend's per-asset flag). */
  indexed: boolean;
  stage: AssetStage | null;
  /** Highest event `seq` applied for this asset; 0 when only the local inventory has been read. */
  seq: number;
  /** Reducer counter at the last event, so a slower local read cannot overwrite a newer event. */
  eventVersion: number;
  attempt: number | null;
  maxAttempts: number | null;
  retryInSecs: number | null;
  /** When the retry countdown started (ms), so the UI can count down between events. */
  retryAt: number | null;
  errorKind: TransferErrorKind | null;
  /** The backend's last stage message (technical detail for a Details disclosure). */
  stageMessage: string | null;
}

export interface RemoteState {
  checking: boolean;
  /** The last remote check answered, so the update flags may be shown. */
  fresh: boolean;
  checkedAt: number | null;
}

export type InventoryMeta = Omit<OfflineUpdateCheck, 'tiers'>;

export interface InventoryState {
  seeded: boolean;
  assets: Record<string, InventoryAsset>;
  /** Asset ids in the order the backend listed them (tier by tier). */
  order: string[];
  meta: InventoryMeta | null;
  downloads: Record<string, DownloadProgressSample>;
  imports: Record<string, ImportProgressInfo & { at: number }>;
  /** Time left as it is shown: updated at most once a second and smoothed. */
  etaShown: Record<string, EtaDisplay>;
  aggregateEtaShown: EtaDisplay | null;
  remote: RemoteState;
  eventVersion: number;
}

export function emptyInventory(): InventoryState {
  return {
    seeded: false,
    assets: {},
    order: [],
    meta: null,
    downloads: {},
    imports: {},
    etaShown: {},
    aggregateEtaShown: null,
    remote: { checking: false, fresh: false, checkedAt: null },
    eventVersion: 0,
  };
}

// ---- small helpers ------------------------------------------------------------------------------------------

export function isActiveStage(stage: AssetStage | null | undefined): boolean {
  return stage != null && ACTIVE_STAGES.includes(stage);
}

/** The backend's per-asset flag; older payloads without it fall back to this asset's own import time, never to row counts. */
export function assetIndexedFlag(asset: Pick<OfflineAssetStatus, 'indexed_at'> & { indexed?: boolean }): boolean {
  return asset.indexed ?? asset.indexed_at != null;
}

/** Installed: the download is on disk, or it was deleted after indexing and the indexed rows are still there. */
export function isAssetInstalled(asset: Pick<InventoryAsset, 'local_present' | 'indexed' | 'row_count'> | undefined | null): boolean {
  return Boolean(asset && (asset.local_present || (asset.indexed && asset.row_count > 0)));
}

/** Strict "ready": installed and this asset's own import recorded. */
export function isAssetReady(asset: Pick<InventoryAsset, 'local_present' | 'indexed' | 'row_count'> | undefined | null): boolean {
  return Boolean(asset?.indexed && isAssetInstalled(asset));
}

/**
 * The part of a status payload that changes what the catalogs contain: each file's presence and import. It stays the
 * same while progress events tick, so work keyed on it runs once per real change. '' until the inventory is read.
 */
export function referenceAssetKey(status: OfflineUpdateCheck | null | undefined): string {
  if (!status) return '';
  return status.tiers
    .flatMap((tier) => tier.assets.map((asset) => `${asset.asset_id}:${asset.local_present}:${assetIndexedFlag(asset)}:${asset.indexed_at ?? ''}`))
    .join('|');
}

function blankAsset(assetId: string): InventoryAsset {
  return {
    asset_id: assetId,
    tier: 0,
    label: assetId,
    source_url: null,
    local_present: false,
    local_bytes: 0,
    row_count: 0,
    synced_at: null,
    downloaded_at: null,
    indexed_at: null,
    update_available: false,
    remote_content_length: null,
    version_label: null,
    remote_version_label: null,
    last_checked_at: null,
    previous_row_count: null,
    previous_version_label: null,
    source_changed_at: null,
    message: '',
    display_size: '',
    remote_error: null,
    indexed: false,
    stage: null,
    seq: 0,
    eventVersion: 0,
    attempt: null,
    maxAttempts: null,
    retryInSecs: null,
    retryAt: null,
    errorKind: null,
    stageMessage: null,
  };
}

function metaOf(check: OfflineUpdateCheck): InventoryMeta {
  const { tiers: _tiers, ...meta } = check;
  return meta;
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

// ---- seeding from the local inventory ------------------------------------------------------------------------

/**
 * Read the local inventory (or any status payload) into the store. Disk facts win; the live stage, retry fields and
 * remote facts of an asset that already has them are kept. An asset whose event arrived after the read started
 * (`sinceVersion`) is skipped entirely: the event is newer than the read.
 */
export function seedInventory(
  state: InventoryState,
  check: OfflineUpdateCheck,
  options: { sinceVersion?: number } = {},
): InventoryState {
  const since = options.sinceVersion ?? state.eventVersion;
  const assets = { ...state.assets };
  const order = [...state.order];
  for (const tier of check.tiers ?? []) {
    for (const incoming of tier.assets ?? []) {
      const existing = assets[incoming.asset_id];
      if (existing && existing.eventVersion > since) continue;
      if (!existing) order.push(incoming.asset_id);
      const base = existing ?? blankAsset(incoming.asset_id);
      const merged: InventoryAsset = {
        ...base,
        ...incoming,
        tier: incoming.tier ?? tier.tier,
        indexed: assetIndexedFlag(incoming),
        stage: base.stage,
        seq: base.seq,
        eventVersion: base.eventVersion,
        attempt: base.attempt,
        maxAttempts: base.maxAttempts,
        retryInSecs: base.retryInSecs,
        retryAt: base.retryAt,
        errorKind: base.errorKind,
        stageMessage: base.stageMessage,
      };
      if (existing && state.remote.checkedAt != null) {
        // A remote answer we already merged is newer than the zeros an inventory-only read carries.
        merged.update_available = existing.update_available;
        merged.remote_content_length = existing.remote_content_length ?? incoming.remote_content_length;
        merged.remote_version_label = existing.remote_version_label ?? incoming.remote_version_label;
        merged.last_checked_at = existing.last_checked_at ?? incoming.last_checked_at;
        merged.remote_error = existing.remote_error ?? incoming.remote_error ?? null;
      }
      assets[incoming.asset_id] = merged;
    }
  }
  return { ...state, seeded: true, assets, order, meta: state.meta ?? metaOf(check) };
}

// ---- asset_state events --------------------------------------------------------------------------------------

const CLEARS_DOWNLOAD: readonly AssetStage[] = ['downloaded', 'indexing', 'ready', 'failed', 'cancelled'];
const CLEARS_IMPORT: readonly AssetStage[] = ['queued', 'checking', 'downloading', 'retrying', 'ready', 'failed', 'cancelled'];

function without<T>(record: Record<string, T>, id: string): Record<string, T> {
  if (!(id in record)) return record;
  const { [id]: _removed, ...rest } = record;
  return rest;
}

export function isValidAssetStateEvent(event: unknown): event is AssetStateEvent {
  if (!event || typeof event !== 'object') return false;
  const e = event as Partial<AssetStateEvent>;
  return typeof e.asset_id === 'string' && e.asset_id !== '' && typeof e.seq === 'number' && Number.isFinite(e.seq) && typeof e.stage === 'string';
}

/** Apply one `offline:asset_state` snapshot. Lower or equal `seq` returns the same state object. */
export function applyAssetState(state: InventoryState, event: AssetStateEvent, now: number): InventoryState {
  if (!isValidAssetStateEvent(event)) return state;
  const existing = state.assets[event.asset_id];
  if (existing && existing.seq >= event.seq) return state;
  const base = existing ?? blankAsset(event.asset_id);
  const eventVersion = state.eventVersion + 1;
  const stage = event.stage;
  const retrying = stage === 'retrying';
  const next: InventoryAsset = {
    ...base,
    stage,
    seq: event.seq,
    eventVersion,
    local_present: Boolean(event.local_present),
    local_bytes: Math.max(0, numberOr(event.local_bytes, 0)),
    remote_content_length: event.remote_bytes ?? base.remote_content_length,
    row_count: Math.max(0, numberOr(event.row_count, base.row_count)),
    indexed: Boolean(event.indexed),
    indexed_at: event.indexed_at ?? null,
    import_pending: Boolean(event.import_pending),
    version_label: event.version_label ?? base.version_label,
    update_available: Boolean(event.update_available),
    attempt: event.attempt ?? null,
    maxAttempts: event.max_attempts ?? null,
    retryInSecs: retrying ? event.retry_in_secs ?? null : null,
    retryAt: retrying && event.retry_in_secs != null ? now : null,
    errorKind: stage === 'failed' || stage === 'cancelled' || retrying ? event.error_kind ?? null : null,
    stageMessage: event.message ?? null,
  };
  const order = existing ? state.order : [...state.order, event.asset_id];
  let downloads = state.downloads;
  let imports = state.imports;
  let etaShown = state.etaShown;
  if (CLEARS_DOWNLOAD.includes(stage)) {
    downloads = without(downloads, event.asset_id);
    etaShown = without(etaShown, event.asset_id);
  }
  if (CLEARS_IMPORT.includes(stage)) imports = without(imports, event.asset_id);
  const updated: InventoryState = {
    ...state,
    assets: { ...state.assets, [event.asset_id]: next },
    order,
    downloads,
    imports,
    etaShown,
    eventVersion,
  };
  return refreshAggregate(updated, now);
}

// ---- progress events -----------------------------------------------------------------------------------------

/** A progress event that arrives after its file moved on (late delivery) must not bring a bar back. */
function downloadProgressStale(asset: InventoryAsset | undefined): boolean {
  return Boolean(asset?.stage && CLEARS_DOWNLOAD.includes(asset.stage));
}

export function applyDownloadProgress(state: InventoryState, event: DownloadProgressEvent, now: number): InventoryState {
  if (!event || typeof event.asset_id !== 'string') return state;
  if (downloadProgressStale(state.assets[event.asset_id])) return state;
  const sample = updateDownloadProgress(
    state.downloads[event.asset_id],
    {
      bytesDone: numberOr(event.bytes_downloaded, 0),
      totalBytes: numberOr(event.total_bytes, 0),
      resumedBytes: event.resumed_bytes,
      speedBps: event.speed_bps,
      elapsedSecs: event.elapsed_secs,
      host: event.host,
    },
    now,
  );
  const shown = smoothEta(state.etaShown[event.asset_id] ?? null, sample.etaSeconds, now);
  const etaShown = shown ? { ...state.etaShown, [event.asset_id]: shown } : without(state.etaShown, event.asset_id);
  return refreshAggregate({ ...state, downloads: { ...state.downloads, [event.asset_id]: sample }, etaShown }, now);
}

export function applyImportProgress(state: InventoryState, event: ImportProgressEvent, now: number): InventoryState {
  if (!event || typeof event.asset_id !== 'string') return state;
  const stage = state.assets[event.asset_id]?.stage;
  if (stage && (stage === 'ready' || stage === 'failed' || stage === 'cancelled')) return state;
  const { asset_id, ...info } = event;
  const downloads = without(state.downloads, asset_id);
  return refreshAggregate(
    { ...state, imports: { ...state.imports, [asset_id]: { ...info, at: now } }, downloads, etaShown: without(state.etaShown, asset_id) },
    now,
  );
}

export function clearProgress(state: InventoryState, assetId: string, now = Date.now()): InventoryState {
  if (!(assetId in state.downloads) && !(assetId in state.imports) && !(assetId in state.etaShown)) return state;
  return refreshAggregate(
    { ...state, downloads: without(state.downloads, assetId), imports: without(state.imports, assetId), etaShown: without(state.etaShown, assetId) },
    now,
  );
}

/** Re-evaluate displayed times (once per second at most). Returns the same state when nothing is due. */
export function tickInventory(state: InventoryState, now: number): InventoryState {
  let etaShown = state.etaShown;
  for (const [id, sample] of Object.entries(state.downloads)) {
    const shown = smoothEta(etaShown[id] ?? null, sample.etaSeconds, now);
    if (shown !== (etaShown[id] ?? null)) {
      etaShown = shown ? { ...etaShown, [id]: shown } : without(etaShown, id);
    }
  }
  const next = etaShown === state.etaShown ? state : { ...state, etaShown };
  return refreshAggregate(next, now);
}

// ---- remote check --------------------------------------------------------------------------------------------

export function setRemoteChecking(state: InventoryState, checking: boolean): InventoryState {
  if (state.remote.checking === checking) return state;
  return { ...state, remote: { ...state.remote, checking } };
}

/** Marks that no remote answer is trusted (check failed or still running before any answer). */
export function setRemoteFresh(state: InventoryState, fresh: boolean): InventoryState {
  if (state.remote.fresh === fresh) return state;
  return { ...state, remote: { ...state.remote, fresh } };
}

/**
 * Fold a remote check into the store. Only update flags, remote errors, check time and remote sizes/labels move;
 * local presence, indexed flags and counts stay as they are. If the store has not been seeded yet, the payload also
 * seeds it (it carries the same local facts), so an older backend without the local inventory still works.
 */
export function mergeRemoteCheck(state: InventoryState, check: OfflineUpdateCheck, fresh: boolean): InventoryState {
  const base = state.seeded ? state : seedInventory(state, check);
  const assets = { ...base.assets };
  for (const tier of check.tiers ?? []) {
    for (const incoming of tier.assets ?? []) {
      const existing = assets[incoming.asset_id];
      if (!existing) continue;
      assets[incoming.asset_id] = {
        ...existing,
        update_available: incoming.update_available,
        remote_error: incoming.remote_error ?? null,
        last_checked_at: incoming.last_checked_at ?? existing.last_checked_at,
        remote_content_length: incoming.remote_content_length ?? existing.remote_content_length,
        remote_version_label: incoming.remote_version_label ?? existing.remote_version_label,
        source_changed_at: incoming.source_changed_at ?? existing.source_changed_at,
        display_size: incoming.display_size || existing.display_size,
      };
    }
  }
  const meta = base.meta ? { ...base.meta, ...metaOf(check), indexed_summary: base.meta.indexed_summary } : metaOf(check);
  return {
    ...base,
    assets,
    meta,
    remote: { checking: false, fresh, checkedAt: check.checked_at ?? Date.now() / 1000 },
  };
}

/** Optimistic: an installed update is no longer pending (the next remote check may add it back). */
export function clearUpdateFlag(state: InventoryState, assetId: string): InventoryState {
  const asset = state.assets[assetId];
  if (!asset || !asset.update_available) return state;
  return { ...state, assets: { ...state.assets, [assetId]: { ...asset, update_available: false } } };
}

/**
 * A run ended (its command returned). Any file still shown as mid-run did not get a final event (it may have been
 * missed): show the truth from disk (ready if indexed, otherwise as stored) and drop its progress.
 */
export function settleRun(state: InventoryState): InventoryState {
  let changed = false;
  const assets = { ...state.assets };
  for (const [id, asset] of Object.entries(state.assets)) {
    if (!isActiveStage(asset.stage)) continue;
    changed = true;
    assets[id] = { ...asset, stage: isAssetReady(asset) ? 'ready' : null, retryInSecs: null, retryAt: null, attempt: null, maxAttempts: null };
  }
  if (!changed && Object.keys(state.downloads).length === 0 && Object.keys(state.imports).length === 0) return state;
  return { ...state, assets, downloads: {}, imports: {}, etaShown: {}, aggregateEtaShown: null };
}

// ---- selectors -----------------------------------------------------------------------------------------------

/** The stage to show: events win; an old backend that sends only progress events still shows downloading/indexing. */
export function effectiveStage(state: InventoryState, assetId: string): AssetStage | null {
  const asset = state.assets[assetId];
  const stage = asset?.stage ?? null;
  if (stage === 'queued' || stage === 'checking' || stage === null) {
    if (state.imports[assetId]) return 'indexing';
    if (state.downloads[assetId]) return 'downloading';
  }
  return stage;
}

export interface CatalogSegments {
  /** On disk and waiting to be indexed. */
  downloaded: number;
  indexing: number;
  /** Downloading, connecting or checking (reconnecting included). */
  downloading: number;
  /** Of `downloading`, how many are reconnecting after a dropped connection. */
  retrying: number;
  waiting: number;
  failed: number;
  cancelled: number;
}

export interface CatalogCounts {
  total: number;
  /** Strict: indexed flag set and file on disk. */
  ready: number;
  notDownloaded: number;
  /** On disk but not indexed. */
  notIndexed: number;
  missing: number;
  /** Not-ready files that are being worked on now. */
  segments: CatalogSegments;
  active: boolean;
  /** Installed files with a newer version, only when the last remote check answered. */
  updates: number;
  /** Local inventory has not been read yet. */
  unknown: boolean;
}

export function catalogCounts(state: InventoryState, ids: readonly string[]): CatalogCounts {
  const segments: CatalogSegments = { downloaded: 0, indexing: 0, downloading: 0, retrying: 0, waiting: 0, failed: 0, cancelled: 0 };
  let ready = 0;
  let notDownloaded = 0;
  let notIndexed = 0;
  let updates = 0;
  let known = 0;
  for (const id of ids) {
    const asset = state.assets[id];
    if (!asset) continue;
    known += 1;
    if (isAssetReady(asset)) {
      ready += 1;
      if (state.remote.fresh && asset.update_available) updates += 1;
      continue;
    }
    if (!isAssetInstalled(asset)) notDownloaded += 1;
    else notIndexed += 1;
    switch (effectiveStage(state, id)) {
      case 'downloaded': segments.downloaded += 1; break;
      case 'indexing': segments.indexing += 1; break;
      case 'downloading':
      case 'checking': segments.downloading += 1; break;
      case 'retrying': segments.downloading += 1; segments.retrying += 1; break;
      case 'queued': segments.waiting += 1; break;
      case 'failed': segments.failed += 1; break;
      case 'cancelled': segments.cancelled += 1; break;
      default: break;
    }
  }
  const total = ids.length;
  return {
    total,
    ready,
    notDownloaded,
    notIndexed,
    missing: total - ready,
    segments,
    active: segments.downloaded + segments.indexing + segments.downloading + segments.waiting > 0,
    updates,
    unknown: !state.seeded || known === 0,
  };
}

/** Files in each working stage across `ids` (default: every known file), ready or not (an update in flight counts). */
export function stageCounts(state: InventoryState, ids?: readonly string[]): CatalogSegments {
  const out: CatalogSegments = { downloaded: 0, indexing: 0, downloading: 0, retrying: 0, waiting: 0, failed: 0, cancelled: 0 };
  for (const id of ids ?? state.order) {
    if (!state.assets[id]) continue;
    switch (effectiveStage(state, id)) {
      case 'downloaded': out.downloaded += 1; break;
      case 'indexing': out.indexing += 1; break;
      case 'downloading':
      case 'checking': out.downloading += 1; break;
      case 'retrying': out.downloading += 1; out.retrying += 1; break;
      case 'queued': out.waiting += 1; break;
      default: break;
    }
  }
  return out;
}

/** Parallel downloads taken together: combined speed and time left (see `aggregateDownloads`). */
export function aggregateFor(state: InventoryState, ids?: readonly string[]): AggregateDownload {
  const active: Array<DownloadProgressSample | null> = [];
  const queuedBytes: Array<number | null> = [];
  for (const id of ids ?? state.order) {
    const asset = state.assets[id];
    if (!asset) continue;
    const stage = effectiveStage(state, id);
    if (stage === 'downloading') {
      active.push(state.downloads[id] ?? null);
    } else if (stage === 'retrying') {
      const sample = state.downloads[id];
      queuedBytes.push(sample && sample.totalBytes > 0 ? Math.max(0, sample.totalBytes - sample.bytesDone) : null);
    } else if (stage === 'queued' || stage === 'checking') {
      queuedBytes.push(asset.remote_content_length && asset.remote_content_length > 0 ? asset.remote_content_length : null);
    }
  }
  return aggregateDownloads({ active, queuedBytes });
}

function refreshAggregate(state: InventoryState, now: number): InventoryState {
  const aggregate = aggregateFor(state);
  const shown = smoothEta(state.aggregateEtaShown, aggregate.etaSeconds, now);
  if (shown === state.aggregateEtaShown) return state;
  return { ...state, aggregateEtaShown: shown };
}

/** Time left for one file as it is displayed (null when it is not known yet). */
export function shownEtaSeconds(state: InventoryState, assetId: string): number | null {
  return state.etaShown[assetId]?.shown ?? null;
}

/** Seconds until the next retry, counted down from the event; null when no retry is scheduled. */
export function retryRemainingSeconds(asset: Pick<InventoryAsset, 'retryInSecs' | 'retryAt'>, now: number): number | null {
  if (asset.retryInSecs == null || asset.retryAt == null) return null;
  return Math.max(0, Math.ceil(asset.retryInSecs - (now - asset.retryAt) / 1000));
}

/** The shape older code expects (`OfflineUpdateCheck`), rebuilt from the store; null until the inventory is read. */
export function toOfflineUpdateCheck(state: InventoryState): OfflineUpdateCheck | null {
  if (!state.seeded || !state.meta) return null;
  const byTier = new Map<number, OfflineAssetStatus[]>();
  for (const id of state.order) {
    const asset = state.assets[id];
    if (!asset) continue;
    const { stage: _stage, seq: _seq, eventVersion: _version, attempt: _a, maxAttempts: _m, retryInSecs: _r, retryAt: _t, errorKind: _k, stageMessage: _s, ...status } = asset;
    const list = byTier.get(asset.tier) ?? [];
    list.push(status);
    byTier.set(asset.tier, list);
  }
  const tiers = [...byTier.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([tier, assets]) => {
      const updates = assets.filter((a) => a.update_available && a.local_present).length;
      return { tier, assets, ready: assets.every((a) => isAssetInstalled({ ...a, indexed: a.indexed ?? false }) && (a.indexed ?? true)), updates_available: updates };
    });
  return {
    ...state.meta,
    tiers,
    total_updates_available: tiers.reduce((sum, t) => sum + t.updates_available, 0),
  };
}
