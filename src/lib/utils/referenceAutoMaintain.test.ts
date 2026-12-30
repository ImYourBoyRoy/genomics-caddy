import { describe, expect, it } from 'vitest';
import {
  AUTO_RECENT_WINDOW_MS,
  REFERENCE_CHECK_MAX_AGE_MS,
  autoRetryDelay,
  decideAutoMaintenance,
  effectiveCheckTiming,
  launchCheckDecision,
  referenceUpdateNote,
  type AutoMaintainInput,
} from './referenceAutoMaintain';
import {
  clearAssetsRemoved,
  dismissModeNotice,
  getReferenceCheckTiming,
  getReferenceUpdateMode,
  loadRemovedAssets,
  markAssetsRemoved,
  setReferenceCheckTiming,
  setReferenceUpdateMode,
  shouldShowModeNotice,
} from './referenceAutoPrefs';

const base: AutoMaintainInput = {
  mode: 'auto', runtimeAvailable: true, busy: false, statusFresh: true,
  missing: [], outdated: [], removedByUser: new Set(), recentlyHandled: {}, now: 1_000_000, retryNotBefore: 0,
};

describe('decideAutoMaintenance', () => {
  it('acts only in auto mode: manual and notify never download or update', () => {
    const want = { missing: ['gwas_catalog'], outdated: ['clingen_gene_validity'] };
    expect(decideAutoMaintenance({ ...base, ...want, mode: 'manual' })).toEqual({ kind: 'idle' });
    expect(decideAutoMaintenance({ ...base, ...want, mode: 'notify' })).toEqual({ kind: 'idle' });
    expect(decideAutoMaintenance({ ...base, ...want, mode: 'auto' }).kind).toBe('run');
  });

  it('does nothing when busy, unavailable, or the status is not trustworthy', () => {
    const want = { missing: ['gwas_catalog'] };
    for (const off of [{ busy: true }, { runtimeAvailable: false }, { statusFresh: false }]) {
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

describe('effectiveCheckTiming', () => {
  it('never checks on its own in manual update mode', () => {
    expect(effectiveCheckTiming('manual', 'launch')).toBe('manual');
    expect(effectiveCheckTiming('notify', 'launch')).toBe('launch');
    expect(effectiveCheckTiming('auto', 'manual')).toBe('manual');
  });
});

describe('launchCheckDecision', () => {
  const nowMs = 1_800_000_000_000;
  const secondsAgo = (ms: number) => Math.floor((nowMs - ms) / 1000);
  const hour = 3600_000;

  it('ignores files built on this computer, which have no publisher to check', () => {
    const decision = launchCheckDecision('launch', [
      { local_present: true, last_checked_at: secondsAgo(hour), source_url: 'https://example.invalid/a' },
      { local_present: true, last_checked_at: null, source_url: null },
    ], nowMs);
    expect(decision.run).toBe(false);
  });

  it('skips when every installed asset was checked less than 24 hours ago', () => {
    const decision = launchCheckDecision('launch', [
      { local_present: true, last_checked_at: secondsAgo(hour) },
      { local_present: true, last_checked_at: secondsAgo(5 * hour) },
    ], nowMs);
    expect(decision.run).toBe(false);
    expect(decision.checkDueInMs).toBeGreaterThan(18 * hour);
    expect(decision.checkDueInMs).toBeLessThanOrEqual(REFERENCE_CHECK_MAX_AGE_MS - 5 * hour + 1000);
  });

  it('runs when any installed asset is older than 24 hours or was never checked', () => {
    expect(launchCheckDecision('launch', [{ local_present: true, last_checked_at: secondsAgo(25 * hour) }], nowMs).run).toBe(true);
    expect(launchCheckDecision('launch', [
      { local_present: true, last_checked_at: secondsAgo(hour) },
      { local_present: true, last_checked_at: null },
    ], nowMs).run).toBe(true);
  });

  it('ignores assets that are not installed unless nothing is installed', () => {
    expect(launchCheckDecision('launch', [
      { local_present: true, last_checked_at: secondsAgo(hour) },
      { local_present: false, last_checked_at: null },
    ], nowMs).run).toBe(false);
    expect(launchCheckDecision('launch', [{ local_present: false, last_checked_at: null }], nowMs).run).toBe(true);
    expect(launchCheckDecision('launch', [{ local_present: false, last_checked_at: secondsAgo(hour) }], nowMs).run).toBe(false);
    expect(launchCheckDecision('launch', [], nowMs).run).toBe(true);
  });

  it('never runs a scheduled check with manual timing', () => {
    expect(launchCheckDecision('manual', [], nowMs).run).toBe(false);
    expect(launchCheckDecision('manual', [{ local_present: true, last_checked_at: null }], nowMs).run).toBe(false);
  });
});

describe('referenceUpdateNote', () => {
  const note = { running: false, failures: 0, retryNotBefore: 0, now: 1000, updatesWaiting: 0 };

  it('says in plain words that nothing downloads on its own in manual and notify', () => {
    expect(referenceUpdateNote({ ...note, mode: 'manual' })).toMatch(/Nothing downloads on its own/);
    expect(referenceUpdateNote({ ...note, mode: 'notify', updatesWaiting: 2 })).toBe('2 updates are ready. Nothing downloads until you press Update.');
    expect(referenceUpdateNote({ ...note, mode: 'notify', updatesWaiting: 1 })).toMatch(/^1 update is ready/);
    expect(referenceUpdateNote({ ...note, mode: 'notify' })).toMatch(/Nothing downloads until you choose/);
  });

  it('never claims automatic downloading outside auto mode', () => {
    for (const mode of ['manual', 'notify'] as const) {
      expect(referenceUpdateNote({ ...note, mode, updatesWaiting: 3 }).toLowerCase()).not.toContain('automatically');
    }
  });

  it('describes running, retrying and idle states in auto mode', () => {
    expect(referenceUpdateNote({ ...note, mode: 'auto', running: true })).toMatch(/background/);
    expect(referenceUpdateNote({ ...note, mode: 'auto', failures: 1, retryNotBefore: 5000 })).toMatch(/did not finish/);
    expect(referenceUpdateNote({ ...note, mode: 'auto' })).toMatch(/background/);
  });
});

describe('referenceAutoPrefs', () => {
  const memory = (initial: Record<string, string> = {}) => {
    const data = new Map<string, string>(Object.entries(initial));
    return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  };

  it('migrates the update mode: new key wins, legacy on is auto, legacy off is manual, nothing is manual', () => {
    expect(getReferenceUpdateMode(memory())).toBe('manual');
    expect(getReferenceUpdateMode(memory({ 'gc.referenceData.auto': 'on' }))).toBe('auto');
    expect(getReferenceUpdateMode(memory({ 'gc.referenceData.auto': 'off' }))).toBe('manual');
    expect(getReferenceUpdateMode(memory({ 'gc.referenceData.mode': 'notify', 'gc.referenceData.auto': 'on' }))).toBe('notify');
    expect(getReferenceUpdateMode(memory({ 'gc.referenceData.mode': 'manual', 'gc.referenceData.auto': 'on' }))).toBe('manual');
    expect(getReferenceUpdateMode(memory({ 'gc.referenceData.mode': 'auto', 'gc.referenceData.auto': 'off' }))).toBe('auto');
    expect(getReferenceUpdateMode(memory({ 'gc.referenceData.mode': 'bogus', 'gc.referenceData.auto': 'on' }))).toBe('auto');
    expect(getReferenceUpdateMode(memory({ 'gc.referenceData.mode': 'bogus' }))).toBe('manual');
  });

  it('persists each mode and survives missing or throwing storage', () => {
    const storage = memory();
    for (const mode of ['notify', 'auto', 'manual'] as const) {
      setReferenceUpdateMode(mode, storage);
      expect(getReferenceUpdateMode(storage)).toBe(mode);
    }
    expect(getReferenceUpdateMode(null)).toBe('manual');
    expect(() => setReferenceUpdateMode('auto', null)).not.toThrow();
    const throwing = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(getReferenceUpdateMode(throwing)).toBe('manual');
    expect(() => setReferenceUpdateMode('auto', throwing)).not.toThrow();
    expect(getReferenceCheckTiming(throwing)).toBe('launch');
    expect(shouldShowModeNotice(throwing)).toBe(true);
  });

  it('check timing defaults to launch and persists manual', () => {
    const storage = memory();
    expect(getReferenceCheckTiming(storage)).toBe('launch');
    setReferenceCheckTiming('manual', storage);
    expect(getReferenceCheckTiming(storage)).toBe('manual');
    setReferenceCheckTiming('launch', storage);
    expect(getReferenceCheckTiming(storage)).toBe('launch');
    expect(getReferenceCheckTiming(null)).toBe('launch');
  });

  it('shows the changed-default notice only to people with no stored choice, and only until dismissed', () => {
    const storage = memory();
    expect(shouldShowModeNotice(storage)).toBe(true);
    dismissModeNotice(storage);
    expect(shouldShowModeNotice(storage)).toBe(false);
    expect(shouldShowModeNotice(memory({ 'gc.referenceData.auto': 'on' }))).toBe(false);
    expect(shouldShowModeNotice(memory({ 'gc.referenceData.auto': 'off' }))).toBe(false);
    expect(shouldShowModeNotice(memory({ 'gc.referenceData.mode': 'manual' }))).toBe(false);
    expect(shouldShowModeNotice(null)).toBe(false);
    const chosen = memory();
    setReferenceUpdateMode('notify', chosen);
    expect(shouldShowModeNotice(chosen)).toBe(false);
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
