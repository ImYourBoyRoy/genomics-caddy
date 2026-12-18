import { describe, expect, it } from 'vitest';
import type { OfflineAssetStatus } from '../../types/research';
import {
  IDLE_ACTIVITY,
  buildActivity,
  completeAsset,
  isTransferring,
  noteActiveAsset,
  startPlan,
} from './referenceActivity';
import { REFERENCE_DATABASES, deriveDatabaseRow, type AssetLive, type DatabaseRowView } from './referenceDatabases';

function missingAsset(id: string): OfflineAssetStatus {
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
  };
}

function clinvarRow(live: AssetLive): DatabaseRowView {
  const def = REFERENCE_DATABASES.find((db) => db.id === 'clinvar');
  if (!def) throw new Error('clinvar missing');
  return deriveDatabaseRow({
    def,
    assets: { clinvar_variant_summary: missingAsset('clinvar_variant_summary') },
    live: { clinvar_variant_summary: live },
    statusFresh: true,
    deleting: false,
    lock: null,
    deleteLock: null,
  });
}

const download = (percent: number): AssetLive => ({
  syncing: true,
  download: {
    at: 0,
    bytesDone: percent * 1_000_000,
    totalBytes: 100_000_000,
    resumedBytes: 0,
    transferBytes: percent * 1_000_000,
    speedBytesPerSecond: 1_000_000,
    speedSamples: 2,
    percent,
    etaSeconds: 60,
  },
});

const SIX = ['a', 'b', 'c', 'd', 'e', 'f'];

describe('activity plan', () => {
  it('starts without duplicates and completes a file once', () => {
    const plan = startPlan('download', ['a', 'b', 'a']);
    expect(plan.assetIds).toEqual(['a', 'b']);
    const one = completeAsset(plan, 'a');
    expect(one?.completed).toEqual(['a']);
    expect(completeAsset(one, 'a')).toBe(one);
    expect(completeAsset(one, 'not-in-plan')).toBe(one);
    expect(completeAsset(null, 'a')).toBeNull();
  });

  it('closes the previous importing file when a new one starts, and nothing else', () => {
    const plan = startPlan('download', ['a', 'b']);
    expect(noteActiveAsset(plan, null, 'a')).toBe(plan);
    expect(noteActiveAsset(plan, 'a', 'a')).toBe(plan);
    expect(noteActiveAsset(plan, 'a', 'b')?.completed).toEqual(['a']);
    expect(noteActiveAsset(null, 'a', 'b')).toBeNull();
  });
});

describe('buildActivity', () => {
  it('is idle when nothing runs', () => {
    expect(buildActivity({ rows: [], plan: null, deleting: null, finishing: null })).toEqual(IDLE_ACTIVITY);
    expect(IDLE_ACTIVITY.active).toBe(false);
    expect(isTransferring(IDLE_ACTIVITY)).toBe(false);
  });

  it('reads "Downloading 2 of 6" with the current database and its real percent', () => {
    const plan = { ...startPlan('download', SIX), completed: ['a'] };
    const activity = buildActivity({ rows: [clinvarRow(download(38))], plan, deleting: null, finishing: null });
    expect(activity).toMatchObject({
      active: true,
      kind: 'download',
      headline: 'Downloading 2 of 6',
      detail: 'Disease-linked variants · 38%',
      currentId: 'clinvar',
      done: 1,
      total: 6,
      step: 2,
      percent: 38,
      buttonLabel: 'Downloading 2 of 6 · 38%',
      liveText: 'Downloading 2 of 6. Disease-linked variants.',
    });
    expect(isTransferring(activity)).toBe(true);
  });

  it('keeps the live text free of the percent so a screen reader is not flooded', () => {
    const plan = startPlan('download', SIX);
    const a = buildActivity({ rows: [clinvarRow(download(10))], plan, deleting: null, finishing: null });
    const b = buildActivity({ rows: [clinvarRow(download(11))], plan, deleting: null, finishing: null });
    expect(a.liveText).toBe(b.liveText);
  });

  it('says connecting, with no percent, before the first byte', () => {
    const plan = startPlan('download', SIX);
    const activity = buildActivity({ rows: [clinvarRow({ syncing: true, phase: 'download' })], plan, deleting: null, finishing: null });
    expect(activity.percent).toBeNull();
    expect(activity.detail).toBe('Disease-linked variants · connecting…');
    expect(activity.buttonLabel).toBe('Downloading 1 of 6');
  });

  it('names the stage during an update run and uses Indexing for the indexing stage of a download', () => {
    const indexing: AssetLive = { syncing: true, indexing: { percent: 42, rowsProcessed: 900 } };
    const update = buildActivity({ rows: [clinvarRow(indexing)], plan: startPlan('update', ['a', 'b', 'c']), deleting: null, finishing: null });
    expect(update).toMatchObject({ kind: 'update', headline: 'Updating 1 of 3', detail: 'Disease-linked variants · indexing · 42%' });
    const plan = { ...startPlan('download', SIX), completed: ['a', 'b'] };
    const idx = buildActivity({ rows: [clinvarRow(indexing)], plan, deleting: null, finishing: null });
    expect(idx).toMatchObject({ kind: 'indexing', headline: 'Indexing 3 of 6', detail: 'Disease-linked variants · 42%' });
  });

  it('drops "x of y" for a single file', () => {
    const activity = buildActivity({ rows: [clinvarRow(download(5))], plan: startPlan('download', ['a']), deleting: null, finishing: null });
    expect(activity.headline).toBe('Downloading');
    expect(activity.step).toBe(1);
  });

  it('stays active between files and while the report refreshes', () => {
    const plan = { ...startPlan('download', SIX), completed: ['a', 'b'] };
    expect(buildActivity({ rows: [], plan, deleting: null, finishing: null })).toMatchObject({
      active: true,
      headline: 'Downloading 3 of 6',
      detail: 'Getting the next one ready…',
    });
    expect(buildActivity({ rows: [], plan, deleting: null, finishing: 'reloading' }).detail).toBe('Updating your report with the new data…');
  });

  it('shows a finishing state with no list, a removal state, and caps done at the total', () => {
    expect(buildActivity({ rows: [], plan: null, deleting: null, finishing: 'reloading' })).toMatchObject({
      active: true,
      kind: 'finishing',
      headline: 'Updating your report',
    });
    expect(buildActivity({ rows: [], plan: null, deleting: 'Gene map', finishing: null })).toMatchObject({
      active: true,
      kind: 'delete',
      headline: 'Removing Gene map',
      buttonLabel: 'Removing…',
    });
    expect(isTransferring(buildActivity({ rows: [], plan: null, deleting: 'Gene map', finishing: null }))).toBe(false);
    const over = { ...startPlan('download', ['a']), completed: ['a', 'zz'] };
    expect(buildActivity({ rows: [], plan: over, deleting: null, finishing: null }).done).toBe(1);
  });
});
