/**
 * Typed wrappers and pure helpers for the offline storage commands.
 *
 * `get_offline_storage_report` and `cleanup_offline_partials` are read/cleanup commands on public reference files only.
 * The report command may be missing (older backend, browser preview): `getOfflineStorageReport` then resolves to null
 * so callers show nothing instead of an error banner. Cleanup is always triggered by the person, never silently.
 */
import { invoke } from '@tauri-apps/api/core';
import type { OfflineUpdateCheck } from '../types/research';
import { getLocalOfflineInventory } from './tauri';

export interface OfflineStorageAsset {
  asset_id: string;
  /** Size of the download the source announces; null when unknown. */
  download_bytes_expected: number | null;
  /** Estimated size of the index once imported. */
  installed_estimate_bytes: number;
  on_disk_bytes: number;
  partial_bytes: number;
}

export interface OfflineStorageReport {
  data_dir_free_bytes: number | null;
  download_dir_free_bytes: number | null;
  download_dir_same_volume: boolean;
  assets: OfflineStorageAsset[];
  partial_total_bytes: number;
  installed_total_bytes: number;
  required_for_missing_bytes: number;
}

export interface OfflineCleanupResult {
  removed_files: number;
  freed_bytes: number;
}

export interface StorageSummary {
  freeBytes: number | null;
  neededBytes: number | null;
  enough: boolean | null;
}

export async function getOfflineStorageReport(): Promise<OfflineStorageReport | null> {
  try {
    return await invoke<OfflineStorageReport>('get_offline_storage_report');
  } catch {
    return null;
  }
}

/**
 * Local inventory (files and registry only, no network), used to decide whether the launch check is due. Contract:
 * `get_local_offline_inventory` returns the `OfflineUpdateCheck` shape plus `inventory_only: true`. It uses the shared
 * `getLocalOfflineInventory()` wrapper from `tauri.ts`.
 * Resolves to null when the command is missing or fails, so the caller falls back to the normal check.
 */
export async function getLocalInventoryForLaunch(): Promise<OfflineUpdateCheck | null> {
  try {
    return await getLocalOfflineInventory();
  } catch {
    return null;
  }
}

/** Rejects with the backend's plain message (for example while a sync or import is running). */
export function cleanupOfflinePartials(): Promise<OfflineCleanupResult> {
  return invoke<OfflineCleanupResult>('cleanup_offline_partials');
}

/** The smaller free-space figure of the data volume and, when different, the download volume. */
export function limitingFreeBytes(report: OfflineStorageReport): number | null {
  const figures = [report.data_dir_free_bytes];
  if (!report.download_dir_same_volume) figures.push(report.download_dir_free_bytes);
  const known = figures.filter((value): value is number => typeof value === 'number');
  return known.length > 0 ? Math.min(...known) : null;
}

export function summarizeStorage(report: OfflineStorageReport | null): StorageSummary | null {
  if (!report) return null;
  const freeBytes = limitingFreeBytes(report);
  const neededBytes = report.required_for_missing_bytes;
  const enough = freeBytes === null ? null : neededBytes <= freeBytes;
  return { freeBytes, neededBytes, enough };
}

export function formatStorageBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

/** The low-space warning, or null when there is enough room (or it cannot be told). Plain words, both numbers. */
export function lowSpaceMessage(summary: StorageSummary | null): string | null {
  if (!summary || summary.enough !== false || summary.freeBytes === null || summary.neededBytes === null) return null;
  return `Not enough free space for everything still missing: it needs about ${formatStorageBytes(summary.neededBytes)} and ${formatStorageBytes(summary.freeBytes)} is free. Free some space, or pick another download folder below.`;
}

export interface DatabaseFootprint {
  downloadBytes: number;
  indexBytes: number;
  partialBytes: number;
}

/**
 * Footprint for one database (one or more assets). `on_disk_bytes` from the backend is the downloaded source file only, so the
 * index share (anything beyond the file the status already reports) is 0 today and its label stays hidden until the
 * backend reports index sizes per database.
 */
export function databaseFootprint(
  report: OfflineStorageReport | null,
  assetIds: readonly string[],
  downloadedFileBytes: number,
): DatabaseFootprint {
  let onDisk = 0;
  let partial = 0;
  for (const asset of report?.assets ?? []) {
    if (!assetIds.includes(asset.asset_id)) continue;
    onDisk += asset.on_disk_bytes;
    partial += asset.partial_bytes;
  }
  const downloadBytes = Math.min(downloadedFileBytes, onDisk);
  return { downloadBytes, indexBytes: Math.max(0, onDisk - downloadBytes), partialBytes: partial };
}

/** The confirmation text for "Clean up partial downloads". Names the bytes it frees. */
export function cleanupConfirmMessage(partialBytes: number): string {
  return `Remove leftover partial downloads and free about ${formatStorageBytes(partialBytes)}? Partial files for a download in progress are never touched. Finished downloads and indexed data stay as they are.`;
}

export function cleanupDoneMessage(result: OfflineCleanupResult): string {
  if (result.removed_files === 0) return 'No leftover partial downloads were found.';
  return `Removed ${result.removed_files} leftover ${result.removed_files === 1 ? 'file' : 'files'} and freed ${formatStorageBytes(result.freed_bytes)}.`;
}

/** Plain text of a rejected command (the backend refusal while a sync or import runs is shown as-is). */
export function commandErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'The storage check could not finish. Try again in a moment.';
}
