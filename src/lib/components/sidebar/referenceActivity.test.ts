import { describe, expect, it } from 'vitest';
import type { OfflineAssetStatus } from '../../types/research';
import {
  IDLE_ACTIVITY,
  buildActivity,
  completeAsset,
  isTransferring,
  noteActiveAsset,
  startPlan,
  summarizeParallel,
} from './referenceActivity';
import { applyAll, event, seeded } from '../../utils/referenceInventory.testkit';
import { applyDownloadProgress } from '../../utils/referenceInventoryReducer';
import { buildCatalogModel, type CatalogModel } from '../../utils/referenceCatalogModel';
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
    sampledSeconds: 5,
    speedSource: 'backend',
    host: null,
  },
});

const SIX = ['a', 'b', 'c', 'd', 'e', 'f'];

/** The one catalog model with two of nine files ready, as the Sidebar would hand it to the strip. */
function modelWithReady(ready: number): CatalogModel {
  const installed = { local_present: true, local_bytes: 1_000_000, row_count: 500, indexed: true, indexed_at: 1_700_000_000 };
  const over: Record<string, Partial<OfflineAssetStatus>> = {};
  ['gwas_catalog', 'clinvar_variant_summary', 'mane_select_summary', 'clingen_gene_validity'].slice(0, ready).forEach((id) => { over[id] = installed; });
  return buildCatalogModel(seeded(over));
}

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

  it('reads "Downloading · 2 of 9 databases ready" with the current database and its real percent, never a second "N of M"', () => {
    const plan = { ...startPlan('download', SIX), completed: ['a'] };
    const catalog = modelWithReady(2);
    const activity = buildActivity({ rows: [clinvarRow(download(38))], catalog, plan, deleting: null, finishing: null });
    expect(activity).toMatchObject({
      active: true,
      kind: 'download',
      headline: 'Downloading · 2 of 9 databases ready',
      detail: 'Disease-linked variants · 38%',
      currentId: 'clinvar',
      percent: 38,
      buttonLabel: 'Downloading · 38%',
      liveText: 'Downloading · 2 of 9 databases ready. Disease-linked variants.',
    });
    expect(activity.headline).toContain(catalog.headline);
    // The run's own list is not a second counter.
    expect(JSON.stringify(activity)).not.toMatch(/of 6|\d+ of \d+ done/);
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
    expect(activity.buttonLabel).toBe('Downloading');
  });

  it('names the stage during an update run and uses Indexing for the indexing stage of a download', () => {
    const indexing: AssetLive = { syncing: true, indexing: { percent: 42, rowsProcessed: 900 } };
    const update = buildActivity({ rows: [clinvarRow(indexing)], plan: startPlan('update', ['a', 'b', 'c']), deleting: null, finishing: null });
    expect(update).toMatchObject({ kind: 'update', headline: 'Updating', detail: 'Disease-linked variants · indexing · 42%' });
    const plan = { ...startPlan('download', SIX), completed: ['a', 'b'] };
    const idx = buildActivity({ rows: [clinvarRow(indexing)], plan, deleting: null, finishing: null });
    expect(idx).toMatchObject({ kind: 'indexing', headline: 'Indexing', detail: 'Disease-linked variants · 42%' });
  });

  it('uses just the verb until the catalog model has read the inventory', () => {
    const activity = buildActivity({ rows: [clinvarRow(download(5))], catalog: buildCatalogModel(seeded()), plan: startPlan('download', ['a']), deleting: null, finishing: null });
    expect(activity.headline).toBe('Downloading · 0 of 9 databases ready');
    const unknown = buildActivity({ rows: [clinvarRow(download(5))], plan: startPlan('download', ['a']), deleting: null, finishing: null });
    expect(unknown.headline).toBe('Downloading');
  });

  it('stays active between files and while the report refreshes', () => {
    const plan = { ...startPlan('download', SIX), completed: ['a', 'b'] };
    expect(buildActivity({ rows: [], plan, deleting: null, finishing: null })).toMatchObject({
      active: true,
      headline: 'Downloading',
      detail: 'Getting the next one ready…',
    });
    expect(buildActivity({ rows: [], plan, deleting: null, finishing: 'reloading' }).detail).toBe('Updating your report with the new data…');
  });

  it('shows a finishing state with no list and a removal state', () => {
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
  });
});


describe('parallel summary for the activity strip', () => {
  const ids = ['gwas_catalog', 'clinvar_variant_summary', 'pharmgkb_genes', 'mane_select_summary', 'clingen_gene_validity', 'dbsnp_merged_json', 'dbsnp_withdrawn_json', 'pharmgkb_clinical_variants'];

  it('summarises "3 downloading · 1 indexing · 4 waiting" with combined speed and time left', () => {
    let state = applyAll(seeded(), [
      event(ids[0], 1, 'downloading'),
      event(ids[1], 1, 'downloading'),
      event(ids[2], 1, 'downloading'),
      event(ids[3], 1, 'indexing'),
      event(ids[4], 1, 'queued', { remote_bytes: 2_000_000 }),
      event(ids[5], 1, 'queued', { remote_bytes: 2_000_000 }),
      event(ids[6], 1, 'queued', { remote_bytes: 2_000_000 }),
      event(ids[7], 1, 'queued', { remote_bytes: 2_000_000 }),
    ]);
    for (const id of ids.slice(0, 3)) {
      state = applyDownloadProgress(state, { asset_id: id, bytes_downloaded: 2_000_000, total_bytes: 8_000_000, speed_bps: 1_000_000, elapsed_secs: 10 }, 100);
    }
    const catalog = buildCatalogModel(state);
    const parallel = summarizeParallel(state, catalog);
    expect(parallel).toMatchObject({ total: 8, parallel: true, multi: true });
    expect(parallel.line).toBe('3 downloading · 1 indexing · 4 waiting');
    expect(parallel.speedText).toBe('3.0 MB/s');
    // 3 x 6 MB remaining + 4 x 2 MB queued = 26 MB at 3 MB/s
    expect(parallel.etaText).toBe('about 9 s left');
    const activity = buildActivity({ rows: [], parallel, catalog, plan: startPlan('download', ids), deleting: null, finishing: null });
    expect(activity.active).toBe(true);
    // The headline stays "N of 9 databases ready"; the activity phrase moves to the detail line.
    expect(activity.headline).toBe('Downloading · 0 of 9 databases ready');
    expect(activity.detail).toBe('3 downloading · 1 indexing · 4 waiting · 3.0 MB/s · about 9 s left');
    expect(activity.percent).toBeNull();
    expect(activity.buttonLabel).toBe('Working on 8 files');
    expect(activity.liveText).not.toMatch(/%/);
  });

  it('keeps one file named when only one moves, and adds the waiting ones to the same phrase', () => {
    const state = applyAll(seeded(), [event(ids[0], 1, 'downloading'), event(ids[1], 1, 'queued')]);
    const catalog = buildCatalogModel(state);
    const parallel = summarizeParallel(state, catalog);
    expect(parallel).toMatchObject({ total: 2, parallel: true, multi: false, waiting: 1, line: '1 downloading · 1 waiting' });
    const plan = startPlan('download', [ids[0], ids[1], ids[2]]);
    const row = clinvarRow(download(40));
    const activity = buildActivity({ rows: [row], parallel, catalog, plan, deleting: null, finishing: null });
    expect(activity.percent).toBe(40);
    expect(activity.detail).toBe('Disease-linked variants · 40% · 1 waiting');
  });

  it('is idle when nothing is working', () => {
    const state = seeded();
    expect(summarizeParallel(state, buildCatalogModel(state))).toMatchObject({ total: 0, parallel: false, line: '' });
  });
});
