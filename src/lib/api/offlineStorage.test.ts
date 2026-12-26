import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invoke(...args) }));

import {
  cleanupConfirmMessage,
  cleanupDoneMessage,
  cleanupOfflinePartials,
  commandErrorMessage,
  databaseFootprint,
  formatStorageBytes,
  getLocalInventoryForLaunch,
  getOfflineStorageReport,
  limitingFreeBytes,
  lowSpaceMessage,
  summarizeStorage,
  type OfflineStorageReport,
} from './offlineStorage';

const GB = 1024 ** 3;
const MB = 1024 ** 2;

function report(overrides: Partial<OfflineStorageReport> = {}): OfflineStorageReport {
  return {
    data_dir_free_bytes: 50 * GB,
    download_dir_free_bytes: 50 * GB,
    download_dir_same_volume: true,
    assets: [],
    partial_total_bytes: 0,
    installed_total_bytes: 0,
    required_for_missing_bytes: 2 * GB,
    ...overrides,
  };
}

beforeEach(() => {
  invoke.mockReset();
});

describe('storage commands', () => {
  it('calls the contract command names', async () => {
    invoke.mockResolvedValueOnce(report());
    await getOfflineStorageReport();
    expect(invoke).toHaveBeenLastCalledWith('get_offline_storage_report');
    invoke.mockResolvedValueOnce({ removed_files: 2, freed_bytes: 10 });
    await expect(cleanupOfflinePartials()).resolves.toEqual({ removed_files: 2, freed_bytes: 10 });
    expect(invoke).toHaveBeenLastCalledWith('cleanup_offline_partials');
    invoke.mockResolvedValueOnce({ tiers: [], inventory_only: true });
    await getLocalInventoryForLaunch();
    expect(invoke).toHaveBeenLastCalledWith('get_local_offline_inventory');
  });

  it('resolves to null (no banner) when the report or inventory command is unavailable', async () => {
    invoke.mockImplementation(async () => { throw new Error('command not found'); });
    await expect(getOfflineStorageReport()).resolves.toBeNull();
    await expect(getLocalInventoryForLaunch()).resolves.toBeNull();
    expect(summarizeStorage(null)).toBeNull();
  });

  it('passes the backend refusal on cleanup through unchanged', async () => {
    invoke.mockImplementationOnce(async () => { throw 'A download or import is running. Try again when it finishes.'; });
    await expect(cleanupOfflinePartials()).rejects.toBe('A download or import is running. Try again when it finishes.');
    expect(commandErrorMessage('A download or import is running. Try again when it finishes.')).toBe('A download or import is running. Try again when it finishes.');
    expect(commandErrorMessage(new Error('busy'))).toBe('busy');
    expect(commandErrorMessage({})).toMatch(/Try again/);
  });
});

describe('storage summary and low space', () => {
  it('uses the smaller of the data and download volumes when they differ', () => {
    expect(limitingFreeBytes(report({ download_dir_same_volume: false, download_dir_free_bytes: 1 * GB }))).toBe(1 * GB);
    expect(limitingFreeBytes(report({ download_dir_same_volume: false, data_dir_free_bytes: 3 * GB, download_dir_free_bytes: 9 * GB }))).toBe(3 * GB);
    // Same volume: the download figure is ignored.
    expect(limitingFreeBytes(report({ download_dir_free_bytes: 1 * GB }))).toBe(50 * GB);
    expect(limitingFreeBytes(report({ data_dir_free_bytes: null, download_dir_same_volume: false, download_dir_free_bytes: 4 * GB }))).toBe(4 * GB);
    expect(limitingFreeBytes(report({ data_dir_free_bytes: null, download_dir_free_bytes: null }))).toBeNull();
  });

  it('computes enough, not enough and unknown', () => {
    expect(summarizeStorage(report())).toEqual({ freeBytes: 50 * GB, neededBytes: 2 * GB, enough: true });
    expect(summarizeStorage(report({ required_for_missing_bytes: 50 * GB }))?.enough).toBe(true); // exactly enough
    expect(summarizeStorage(report({ data_dir_free_bytes: 1 * GB }))).toEqual({ freeBytes: 1 * GB, neededBytes: 2 * GB, enough: false });
    expect(summarizeStorage(report({ data_dir_free_bytes: null, download_dir_free_bytes: null }))).toEqual({ freeBytes: null, neededBytes: 2 * GB, enough: null });
  });

  it('warns with both numbers and what to do, and stays quiet otherwise', () => {
    const low = lowSpaceMessage(summarizeStorage(report({ data_dir_free_bytes: 1 * GB })));
    expect(low).toContain('2.0 GB');
    expect(low).toContain('1.0 GB');
    expect(low).toMatch(/Free some space, or pick another download folder/);
    expect(lowSpaceMessage(summarizeStorage(report()))).toBeNull();
    expect(lowSpaceMessage(summarizeStorage(report({ data_dir_free_bytes: null, download_dir_free_bytes: null })))).toBeNull();
    expect(lowSpaceMessage(null)).toBeNull();
  });
});

describe('formatting and footprint', () => {
  it('formats KB, MB and GB', () => {
    expect(formatStorageBytes(0)).toBe('0 KB');
    expect(formatStorageBytes(2048)).toBe('2 KB');
    expect(formatStorageBytes(5 * MB)).toBe('5 MB');
    expect(formatStorageBytes(1.5 * GB)).toBe('1.5 GB');
  });

  it('splits the downloaded file from the index and sums a multi-asset database', () => {
    const r = report({
      assets: [
        { asset_id: 'pharmgkb_clinical_variants', download_bytes_expected: 10, installed_estimate_bytes: 10, on_disk_bytes: 30 * MB, partial_bytes: 1 * MB },
        { asset_id: 'pharmgkb_genes', download_bytes_expected: null, installed_estimate_bytes: 5, on_disk_bytes: 10 * MB, partial_bytes: 0 },
        { asset_id: 'other', download_bytes_expected: null, installed_estimate_bytes: 5, on_disk_bytes: 999 * MB, partial_bytes: 999 * MB },
      ],
    });
    expect(databaseFootprint(r, ['pharmgkb_clinical_variants', 'pharmgkb_genes'], 25 * MB)).toEqual({
      downloadBytes: 25 * MB,
      indexBytes: 15 * MB,
      partialBytes: 1 * MB,
    });
    expect(databaseFootprint(null, ['x'], 5)).toEqual({ downloadBytes: 0, indexBytes: 0, partialBytes: 0 });
  });

  it('names the bytes a cleanup frees and promises in-progress partials are untouched', () => {
    const message = cleanupConfirmMessage(3 * GB);
    expect(message).toContain('3.0 GB');
    expect(message).toContain('Partial files for a download in progress are never touched');
    expect(cleanupDoneMessage({ removed_files: 0, freed_bytes: 0 })).toMatch(/No leftover/);
    expect(cleanupDoneMessage({ removed_files: 1, freed_bytes: 5 * MB })).toBe('Removed 1 leftover file and freed 5 MB.');
    expect(cleanupDoneMessage({ removed_files: 3, freed_bytes: 5 * MB })).toContain('3 leftover files');
  });
});
