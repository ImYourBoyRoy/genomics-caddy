import { describe, expect, it } from 'vitest';
import { AUTO_RECENT_WINDOW_MS, autoRetryDelay, decideAutoMaintenance, type AutoMaintainInput } from './referenceAutoMaintain';
import { clearAssetsRemoved, isAutoMaintainEnabled, loadRemovedAssets, markAssetsRemoved, setAutoMaintainEnabled } from './referenceAutoPrefs';

const base: AutoMaintainInput = {
  enabled: true, runtimeAvailable: true, busy: false, statusFresh: true,
  missing: [], outdated: [], removedByUser: new Set(), recentlyHandled: {}, now: 1_000_000, retryNotBefore: 0,
};

describe('decideAutoMaintenance', () => {
  it('does nothing when off, busy, unavailable, or the status is not trustworthy', () => {
    const want = { missing: ['gwas_catalog'] };
    for (const off of [{ enabled: false }, { busy: true }, { runtimeAvailable: false }, { statusFresh: false }]) {
      expect(decideAutoMaintenance({ ...base, ...want, ...off })).toEqual({ kind: 'idle' });
    }
  });

  it('downloads what is missing and updates what is outdated, without listing an asset twice', () => {
    expect(decideAutoMaintenance({ ...base, missing: ['gwas_catalog'], outdated: ['clingen_gene_validity', 'gwas_catalog'] })).toEqual({
      kind: 'run', download: ['gwas_catalog'], update: ['clingen_gene_validity'],
    });
  });

  it('never re-downloads a database the person deleted', () => {
    expect(decideAutoMaintenance({ ...base, missing: ['dbsnp_merged_json'], removedByUser: new Set(['dbsnp_merged_json']) })).toEqual({ kind: 'idle' });
  });

  it('waits out a backoff after a failure and then runs', () => {
    const input = { ...base, missing: ['gwas_catalog'], retryNotBefore: base.now + 5000 };
    expect(decideAutoMaintenance(input)).toEqual({ kind: 'wait', untilMs: base.now + 5000 });
    expect(decideAutoMaintenance({ ...input, now: base.now + 5000 }).kind).toBe('run');
  });

  it('leaves an asset alone for 12 hours after handling it, so a stale remote answer cannot loop', () => {
    const handled = { gwas_catalog: base.now - 1000 };
    expect(decideAutoMaintenance({ ...base, outdated: ['gwas_catalog'], recentlyHandled: handled })).toEqual({ kind: 'idle' });
    expect(decideAutoMaintenance({ ...base, now: base.now + AUTO_RECENT_WINDOW_MS, outdated: ['gwas_catalog'], recentlyHandled: handled }).kind).toBe('run');
  });

  it('backs off 2 minutes, 10 minutes, 30 minutes, 2 hours, then 6 hours', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(autoRetryDelay)).toEqual([0, 120_000, 600_000, 1_800_000, 7_200_000, 21_600_000, 21_600_000]);
  });
});

describe('referenceAutoPrefs', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  };

  it('is on by default, can be turned off, and survives missing storage', () => {
    const storage = memory();
    expect(isAutoMaintainEnabled(storage)).toBe(true);
    setAutoMaintainEnabled(false, storage);
    expect(isAutoMaintainEnabled(storage)).toBe(false);
    expect(isAutoMaintainEnabled(null)).toBe(true);
    expect(() => setAutoMaintainEnabled(false, null)).not.toThrow();
  });

  it('remembers what was deleted and forgets it when the person asks for it back', () => {
    const storage = memory();
    markAssetsRemoved(['gwas_catalog', 'dbsnp_merged_json'], storage);
    expect([...loadRemovedAssets(storage)].sort()).toEqual(['dbsnp_merged_json', 'gwas_catalog']);
    clearAssetsRemoved(['gwas_catalog'], storage);
    expect([...loadRemovedAssets(storage)]).toEqual(['dbsnp_merged_json']);
    expect(loadRemovedAssets({ getItem: () => '{not json', setItem: () => {} }).size).toBe(0);
  });
});
