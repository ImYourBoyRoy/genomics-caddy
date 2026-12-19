import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('../api/tauri', () => ({
  getAppBootstrap: vi.fn(),
  getAppPaths: vi.fn(),
  generateReport: vi.fn(),
}));

vi.mock('./markerPacksState.svelte', () => ({
  markerPacksStore: { load: vi.fn(async () => undefined) },
}));

// The real waits only pace the animation; the tests must not depend on them.
vi.mock('../components/common/bootstrap/bootstrapPhases', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../components/common/bootstrap/bootstrapPhases')>()),
  sleep: () => Promise.resolve(),
  yieldToUi: () => Promise.resolve(),
}));

import { generateReport, getAppBootstrap, getAppPaths } from '../api/tauri';
import type { AppBootstrapStatus, GenomeSample } from '../types/genomics';
import { runPageBootstrap, type BootstrapCallbacks } from './pageBootstrap';

// Synthetic profiles only.
function sample(id: number): GenomeSample {
  return { id, name: `Fixture ${id}`, genetic_sex: 'Female', imported_at: '2026-12-01 10:00:00' };
}

function status(samples: GenomeSample[], chainPresent = true): AppBootstrapStatus {
  return {
    data_dir: '/data',
    db_path: '/data/db',
    chain_path: '/data/chain',
    chain_present: chainPresent,
    env_path: '/data/.env',
    sample_count: samples.length,
    genotype_count: 10,
    discovered_findings_count: 0,
    gwas_reference_count: 0,
    evidence_library_count: 0,
    samples,
  } as AppBootstrapStatus;
}

function run(samples: GenomeSample[], remembered: number | null, chainPresent = true) {
  vi.mocked(getAppBootstrap).mockResolvedValue(status(samples, chainPresent));
  vi.mocked(getAppPaths).mockResolvedValue({} as never);
  const phases: string[] = [];
  const forget = vi.fn();
  const callbacks: BootstrapCallbacks = {
    onPhase: vi.fn((phase: string) => {
      phases.push(phase);
    }) as BootstrapCallbacks['onPhase'],
    onStatus: vi.fn(),
    onPaths: vi.fn(),
    onChainPresent: vi.fn(),
    onSamples: vi.fn(),
    onError: vi.fn(),
    rememberedProfileId: () => remembered,
    forgetRememberedProfile: forget,
  };
  return runPageBootstrap(callbacks).then((result) => ({ result, phases, forget, callbacks }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('startup bootstrap', () => {
  it('shows the welcome flow with no profile', async () => {
    const { result, phases } = await run([], null);
    expect(result.decision).toEqual({ kind: 'welcome' });
    expect(result.pendingSample).toBeNull();
    expect(phases.at(-1)).toBe('ready');
    expect(phases).not.toContain('profile');
  });

  it('opens a single profile without asking', async () => {
    const { result, phases } = await run([sample(1)], null);
    expect(result.decision.kind).toBe('open');
    expect(result.pendingSample?.id).toBe(1);
    expect(phases).toEqual(expect.arrayContaining(['db', 'stats', 'profile', 'ready']));
  });

  it('asks which profile to open when there are two and nothing is remembered', async () => {
    const { result, forget, callbacks } = await run([sample(2), sample(1)], null);
    expect(result.decision).toEqual({ kind: 'choose', forgetRemembered: false });
    expect(result.pendingSample).toBeNull();
    expect(forget).not.toHaveBeenCalled();
    expect(vi.mocked(callbacks.onPhase).mock.calls.at(-1)?.[1]).toMatch(/choose whose results/i);
  });

  it('opens the remembered profile directly', async () => {
    const { result } = await run([sample(3), sample(2), sample(1)], 1);
    expect(result.decision.kind).toBe('open');
    expect(result.pendingSample?.id).toBe(1);
  });

  it('forgets a remembered profile that is gone and asks', async () => {
    const { result, forget } = await run([sample(3), sample(2)], 1);
    expect(result.decision).toEqual({ kind: 'choose', forgetRemembered: true });
    expect(forget).toHaveBeenCalledOnce();
  });

  it('reaches ready without building any report, for every case', async () => {
    for (const [list, remembered] of [
      [[], null],
      [[sample(1)], null],
      [[sample(2), sample(1)], null],
      [[sample(2), sample(1)], 2],
    ] as [GenomeSample[], number | null][]) {
      const { phases } = await run(list, remembered);
      expect(phases.at(-1)).toBe('ready');
      expect(phases).not.toContain('report');
    }
    expect(generateReport).not.toHaveBeenCalled();
  });

  it('says the coordinate map is missing instead of promising a profile', async () => {
    const { callbacks } = await run([sample(2), sample(1)], null, false);
    expect(vi.mocked(callbacks.onPhase).mock.calls.at(-1)?.[1]).toMatch(/liftover chain/i);
  });

  it('does not offer a way to wait for a report', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/lib/utils/pageBootstrap.ts'), 'utf8');
    expect(source).not.toMatch(/warmReport/);
    expect(source).not.toMatch(/samples\[0\]/);
    expect(source).not.toContain('"report"');
  });
});
