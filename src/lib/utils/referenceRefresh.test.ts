import { describe, expect, it } from 'vitest';
import type { ReferenceStatusDetails } from '../api/tauri';
import { coalesced, localReadRetryDelayMs, mergeReferenceDetails } from './referenceRefresh';

const DETAILS: ReferenceStatusDetails = {
  clinvar_raw_found: true,
  clinvar_indexed_rows: 4_000,
  clinvar_rsid_hits: 2,
  clinvar_last_indexed: 1_700_000_000,
  dbsnp_merged_raw_found: true,
  dbsnp_merge_mappings_indexed: 2_000,
  dbsnp_rsids_normalized: 1,
  dbsnp_merge_index_available: true,
  dbsnp_placement_index_available: false,
  orientation_verification_available: true,
};

describe('coalesced', () => {
  it('runs one at a time and once more for everything asked meanwhile', async () => {
    const finish: Array<() => void> = [];
    let runs = 0;
    const refresh = coalesced(() => {
      runs += 1;
      return new Promise<void>((resolve) => finish.push(resolve));
    });
    const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
    const first = refresh();
    void refresh();
    void refresh();
    await tick();
    expect(runs).toBe(1);
    finish[0]();
    await tick();
    expect(runs).toBe(2);
    finish[1]();
    await first;
    expect(runs).toBe(2);
  });

  it('can run again after a failure', async () => {
    let runs = 0;
    const refresh = coalesced(async () => {
      runs += 1;
      throw new Error('busy');
    });
    await expect(refresh()).rejects.toThrow('busy');
    await expect(refresh()).rejects.toThrow('busy');
    expect(runs).toBe(2);
  });
});

describe('localReadRetryDelayMs', () => {
  it('keeps trying until a first read succeeds, then gives up after the last delay', () => {
    expect([0, 1, 2, 3, 9].map((failures) => localReadRetryDelayMs(failures, false))).toEqual([1_000, 3_000, 10_000, 30_000, 30_000]);
    expect(localReadRetryDelayMs(3, true)).toBe(30_000);
    expect(localReadRetryDelayMs(4, true)).toBeNull();
  });
});

describe('mergeReferenceDetails', () => {
  it('keeps the previous value of a field that could not be read', () => {
    const merged = mergeReferenceDetails(DETAILS, { ...DETAILS, clinvar_indexed_rows: null, clinvar_raw_found: null, clinvar_rsid_hits: 0 });
    expect(merged).toEqual({ ...DETAILS, clinvar_rsid_hits: 0 });
  });

  it('accepts a real zero and clears the index date with it', () => {
    const merged = mergeReferenceDetails(DETAILS, { ...DETAILS, clinvar_indexed_rows: 0, clinvar_last_indexed: null });
    expect(merged.clinvar_indexed_rows).toBe(0);
    expect(merged.clinvar_last_indexed).toBeNull();
  });
});
