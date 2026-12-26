// Test helpers for the reference inventory (not shipped logic): synthetic assets only, no real data.
import type { OfflineAssetStatus, OfflineUpdateCheck } from '../types/research';
import { REFERENCE_CATALOG_IDS } from './primaryCatalogs';
import {
  applyAssetState,
  emptyInventory,
  seedInventory,
  type AssetStage,
  type AssetStateEvent,
  type InventoryState,
} from './referenceInventoryReducer';

export function asset(id: string, over: Partial<OfflineAssetStatus> = {}): OfflineAssetStatus {
  return {
    asset_id: id,
    tier: 1,
    label: id,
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
    ...over,
  };
}

export const INSTALLED = { local_present: true, local_bytes: 1_000_000, row_count: 500, indexed: true, indexed_at: 1_700_000_000 };

export function check(assets: OfflineAssetStatus[], over: Partial<OfflineUpdateCheck> = {}): OfflineUpdateCheck {
  return {
    checked_at: 1_700_000_100,
    tiers: [{ tier: 1, assets, ready: false, updates_available: 0 }],
    total_updates_available: 0,
    indexed_summary: { gwas_rows: 0, clinvar_rows: 0, variant_locus_rows: 0 },
    remote_check: { assets_checked: 0, assets_failed: 0, head_fallbacks: 0, timed_out: false },
    runtime_artifacts: {} as OfflineUpdateCheck['runtime_artifacts'],
    ...over,
  } as OfflineUpdateCheck;
}

/** Every reference catalog, missing unless overridden. */
export function seeded(over: Record<string, Partial<OfflineAssetStatus>> = {}): InventoryState {
  const assets = REFERENCE_CATALOG_IDS.map((id) => asset(id, { label: id, ...(over[id] ?? {}) }));
  return seedInventory(emptyInventory(), check(assets));
}

export function event(id: string, seq: number, stage: AssetStage, over: Partial<AssetStateEvent> = {}): AssetStateEvent {
  const installed = stage === 'ready';
  return {
    asset_id: id,
    seq,
    stage,
    local_present: installed || stage === 'downloaded' || stage === 'indexing',
    local_bytes: installed ? 1_000_000 : 0,
    remote_bytes: null,
    row_count: installed ? 500 : 0,
    indexed: installed,
    indexed_at: installed ? 1_700_000_200 : null,
    version_label: null,
    update_available: false,
    attempt: null,
    max_attempts: null,
    retry_in_secs: null,
    error_kind: null,
    message: null,
    ...over,
  };
}

export function applyAll(state: InventoryState, events: AssetStateEvent[], now = 1_000): InventoryState {
  return events.reduce((acc, e) => applyAssetState(acc, e, now), state);
}
