import { describe, expect, it } from 'vitest';
import { REFERENCE_CATALOG_IDS } from './primaryCatalogs';
import { applyAll, asset, check, event, INSTALLED, seeded } from './referenceInventory.testkit';
import {
  aggregateFor,
  applyAssetState,
  applyDownloadProgress,
  applyImportProgress,
  assetIndexedFlag,
  catalogCounts,
  clearUpdateFlag,
  effectiveStage,
  emptyInventory,
  isAssetReady,
  mergeRemoteCheck,
  referenceAssetKey,
  retryRemainingSeconds,
  seedInventory,
  settleRun,
  shownEtaSeconds,
  stageCounts,
  tickInventory,
  toOfflineUpdateCheck,
  type InventoryState,
} from './referenceInventoryReducer';

const GWAS = 'gwas_catalog';
const MERGED = 'dbsnp_merged_json';
const WITHDRAWN = 'dbsnp_withdrawn_json';

describe('asset_state ordering and idempotence', () => {
  it('applies a snapshot only when its seq is higher than the stored one', () => {
    let state = seeded();
    state = applyAssetState(state, event(GWAS, 5, 'downloading'), 1);
    expect(state.assets[GWAS].stage).toBe('downloading');
    const stale = applyAssetState(state, event(GWAS, 3, 'queued'), 2);
    expect(stale).toBe(state);
    expect(stale.assets[GWAS].stage).toBe('downloading');
    const newer = applyAssetState(state, event(GWAS, 6, 'indexing'), 3);
    expect(newer.assets[GWAS].stage).toBe('indexing');
    expect(newer.assets[GWAS].seq).toBe(6);
  });

  it('is idempotent: the same event twice returns the very same state object', () => {
    const state = applyAssetState(seeded(), event(GWAS, 2, 'downloading'), 1);
    expect(applyAssetState(state, event(GWAS, 2, 'downloading'), 99)).toBe(state);
  });

  it('gives the same result for out-of-order delivery as for in-order delivery', () => {
    const events = [event(GWAS, 1, 'queued'), event(GWAS, 2, 'downloading'), event(GWAS, 3, 'downloaded'), event(GWAS, 4, 'indexing'), event(GWAS, 5, 'ready')];
    const inOrder = applyAll(seeded(), events);
    const shuffled = applyAll(seeded(), [events[3], events[0], events[4], events[2], events[1], events[4], events[0]]);
    const { eventVersion: _a, ...shuffledFacts } = shuffled.assets[GWAS];
    const { eventVersion: _b, ...inOrderFacts } = inOrder.assets[GWAS];
    expect(shuffledFacts).toEqual(inOrderFacts);
    expect(isAssetReady(shuffled.assets[GWAS])).toBe(true);
  });

  it('tracks each asset separately and ignores malformed events', () => {
    let state = applyAll(seeded(), [event(GWAS, 10, 'ready'), event(MERGED, 1, 'downloading')]);
    expect(state.assets[GWAS].seq).toBe(10);
    expect(state.assets[MERGED].seq).toBe(1);
    const same = applyAssetState(state, { asset_id: '', seq: 99, stage: 'ready' } as never, 1);
    expect(same).toBe(state);
    state = applyAssetState(state, null as never, 1);
    expect(state.assets[GWAS].seq).toBe(10);
  });

  it('learns an asset it has not seen before an inventory read', () => {
    const state = applyAssetState(emptyInventory(), event(GWAS, 1, 'queued'), 1);
    expect(state.order).toEqual([GWAS]);
    expect(state.assets[GWAS].stage).toBe('queued');
  });

  it('keeps retry fields only while retrying and error kind only for failed, stopped or retrying', () => {
    let state = applyAssetState(seeded(), event(GWAS, 1, 'retrying', { attempt: 2, max_attempts: 5, retry_in_secs: 8, error_kind: 'network' }), 10_000);
    expect(state.assets[GWAS]).toMatchObject({ attempt: 2, maxAttempts: 5, retryInSecs: 8, errorKind: 'network' });
    expect(retryRemainingSeconds(state.assets[GWAS], 13_000)).toBe(5);
    expect(retryRemainingSeconds(state.assets[GWAS], 99_000)).toBe(0);
    state = applyAssetState(state, event(GWAS, 2, 'downloading', { attempt: 2, max_attempts: 5 }), 14_000);
    expect(state.assets[GWAS].retryInSecs).toBeNull();
    expect(state.assets[GWAS].errorKind).toBeNull();
    state = applyAssetState(state, event(GWAS, 3, 'failed', { error_kind: 'disk_full', message: 'no space' }), 15_000);
    expect(state.assets[GWAS]).toMatchObject({ errorKind: 'disk_full', stageMessage: 'no space' });
  });

  it('drops the download bar when a file lands and the import bar when a file restarts', () => {
    let state = applyAssetState(seeded(), event(GWAS, 1, 'downloading'), 0);
    state = applyDownloadProgress(state, { asset_id: GWAS, bytes_downloaded: 100, total_bytes: 1000 }, 100);
    expect(state.downloads[GWAS]).toBeDefined();
    state = applyAssetState(state, event(GWAS, 2, 'downloaded', { local_present: true }), 200);
    expect(state.downloads[GWAS]).toBeUndefined();
    state = applyImportProgress(state, { asset_id: GWAS, rows_processed: 5, message: 'x', percent: 3 }, 300);
    expect(state.imports[GWAS]).toBeDefined();
    state = applyAssetState(state, event(GWAS, 3, 'ready'), 400);
    expect(state.imports[GWAS]).toBeUndefined();
  });

  it('ignores a late progress event that arrives after its file finished or failed', () => {
    const state = applyAssetState(seeded(), event(GWAS, 4, 'failed', { error_kind: 'network' }), 0);
    expect(applyDownloadProgress(state, { asset_id: GWAS, bytes_downloaded: 5, total_bytes: 10 }, 5)).toBe(state);
    expect(applyImportProgress(state, { asset_id: GWAS, rows_processed: 1, message: '' }, 5)).toBe(state);
  });

  it('shows downloading or indexing for an older backend that only sends progress events', () => {
    let state = seeded();
    state = applyDownloadProgress(state, { asset_id: GWAS, bytes_downloaded: 10, total_bytes: 100 }, 0);
    expect(effectiveStage(state, GWAS)).toBe('downloading');
    state = applyImportProgress(state, { asset_id: GWAS, rows_processed: 2, message: '' }, 1);
    expect(effectiveStage(state, GWAS)).toBe('indexing');
  });
});

describe('strict ready counting', () => {
  it('counts a catalog ready only from its own indexed flag, never from shared table rows (dbSNP merged vs withdrawn)', () => {
    const state = seeded({
      [MERGED]: { ...INSTALLED, row_count: 900, indexed: true },
      // Withdrawn shares the merged table: it reports rows but its own import is not recorded.
      [WITHDRAWN]: { ...INSTALLED, row_count: 900, indexed: false, indexed_at: null },
    });
    const counts = catalogCounts(state, REFERENCE_CATALOG_IDS);
    expect(counts.ready).toBe(1);
    expect(counts.notIndexed).toBe(1);
    expect(counts.notDownloaded).toBe(7);
    expect(counts.missing).toBe(8);
    expect(isAssetReady(state.assets[MERGED])).toBe(true);
    expect(isAssetReady(state.assets[WITHDRAWN])).toBe(false);
  });

  it('falls back to the asset\'s own indexed_at (not row_count) when a payload has no indexed flag', () => {
    expect(assetIndexedFlag({ indexed_at: 5 })).toBe(true);
    expect(assetIndexedFlag({ indexed_at: null })).toBe(false);
    expect(assetIndexedFlag({ indexed_at: null, indexed: true })).toBe(true);
    const state = seedInventory(emptyInventory(), check([asset(GWAS, { local_present: true, row_count: 99, indexed_at: null })]));
    expect(state.assets[GWAS].indexed).toBe(false);
  });

  it('counts every stage for the segment text without double counting ready files', () => {
    const state = applyAll(seeded({ [GWAS]: { ...INSTALLED } }), [
      event('clinvar_variant_summary', 1, 'downloaded', { local_present: true }),
      event('clinvar_submission_summary', 1, 'indexing'),
      event('pharmgkb_clinical_variants', 1, 'downloading'),
      event('pharmgkb_genes', 1, 'retrying', { attempt: 1, max_attempts: 5, retry_in_secs: 3, error_kind: 'network' }),
      event('clingen_gene_validity', 1, 'queued'),
      event('mane_select_summary', 1, 'queued'),
      event(MERGED, 1, 'failed', { error_kind: 'server' }),
      event(WITHDRAWN, 1, 'cancelled', { error_kind: 'cancelled' }),
    ]);
    const counts = catalogCounts(state, REFERENCE_CATALOG_IDS);
    expect(counts.ready).toBe(1);
    expect(counts.segments).toEqual({ downloaded: 1, indexing: 1, downloading: 2, retrying: 1, waiting: 2, failed: 1, cancelled: 1 });
    expect(counts.active).toBe(true);
  });

  it('counts updates only after a remote check answered', () => {
    let state = seeded({ [GWAS]: { ...INSTALLED, update_available: true } });
    expect(catalogCounts(state, REFERENCE_CATALOG_IDS).updates).toBe(0);
    state = mergeRemoteCheck(state, check([asset(GWAS, { update_available: true })]), true);
    expect(catalogCounts(state, REFERENCE_CATALOG_IDS).updates).toBe(1);
  });

  it('is unknown until the inventory has been read', () => {
    expect(catalogCounts(emptyInventory(), REFERENCE_CATALOG_IDS).unknown).toBe(true);
    expect(catalogCounts(seeded(), REFERENCE_CATALOG_IDS).unknown).toBe(false);
  });
});

describe('local inventory and remote check are kept apart', () => {
  it('lets a remote check merge flags and sizes but never replace local presence or counts', () => {
    let state = seeded({ [GWAS]: { ...INSTALLED } });
    const remote = check([asset(GWAS, { local_present: false, local_bytes: 0, row_count: 0, indexed: false, update_available: true, remote_content_length: 5_000, remote_version_label: 'v2', last_checked_at: 77, remote_error: 'slow' })], { checked_at: 1234 });
    state = mergeRemoteCheck(state, remote, true);
    expect(state.assets[GWAS]).toMatchObject({ local_present: true, indexed: true, row_count: 500, local_bytes: 1_000_000, update_available: true, remote_content_length: 5_000, remote_version_label: 'v2', last_checked_at: 77, remote_error: 'slow' });
    expect(state.remote).toEqual({ checking: false, fresh: true, checkedAt: 1234 });
  });

  it('seeds an unseeded store from a full status (older backend) so the UI still works', () => {
    const state = mergeRemoteCheck(emptyInventory(), check([asset(GWAS, { ...INSTALLED })]), true);
    expect(state.seeded).toBe(true);
    expect(isAssetReady(state.assets[GWAS])).toBe(true);
  });

  it('lets a newer event beat a slower local read for that asset only', () => {
    const before = seeded();
    const sinceVersion = before.eventVersion;
    // The read started, then an event arrived, then the read finished with old disk facts.
    const evented = applyAssetState(before, event(GWAS, 1, 'ready'), 5);
    const afterRead = seedInventory(evented, check([asset(GWAS), asset(MERGED, { ...INSTALLED })]), { sinceVersion });
    expect(isAssetReady(afterRead.assets[GWAS])).toBe(true);
    expect(isAssetReady(afterRead.assets[MERGED])).toBe(true);
  });

  it('keeps the live stage and merged remote facts when the local inventory is read again', () => {
    let state = applyAssetState(seeded(), event(GWAS, 1, 'downloading'), 0);
    state = mergeRemoteCheck(state, check([asset(GWAS, { update_available: true, remote_content_length: 42 })]), true);
    state = seedInventory(state, check([asset(GWAS, { local_present: true, local_bytes: 10, indexed: true })]));
    expect(state.assets[GWAS].stage).toBe('downloading');
    expect(state.assets[GWAS].update_available).toBe(true);
    expect(state.assets[GWAS].remote_content_length).toBe(42);
    expect(state.assets[GWAS].local_bytes).toBe(10);
  });

  it('rebuilds the older status shape for the status card and the bulk lists', () => {
    const state = seeded({ [GWAS]: { ...INSTALLED } });
    const snapshot = toOfflineUpdateCheck(state)!;
    expect(snapshot.tiers[0].assets.map((a) => a.asset_id)).toEqual([...REFERENCE_CATALOG_IDS]);
    expect(snapshot.tiers[0].assets.find((a) => a.asset_id === GWAS)?.indexed).toBe(true);
    expect(toOfflineUpdateCheck(emptyInventory())).toBeNull();
  });

  it('clears an installed update flag optimistically', () => {
    let state = seeded({ [GWAS]: { ...INSTALLED, update_available: true } });
    state = clearUpdateFlag(state, GWAS);
    expect(state.assets[GWAS].update_available).toBe(false);
    expect(clearUpdateFlag(state, GWAS)).toBe(state);
  });
});

describe('settling a finished run', () => {
  it('turns a still-active stage into the truth from disk and drops stale progress', () => {
    let state = applyAll(seeded({ [GWAS]: { ...INSTALLED }, [MERGED]: { local_present: false } }), [
      event(GWAS, 1, 'downloading', { local_present: true, indexed: true }),
      event(MERGED, 1, 'downloading'),
    ]);
    state = applyDownloadProgress(state, { asset_id: GWAS, bytes_downloaded: 1, total_bytes: 2 }, 5);
    const settled = settleRun(state);
    expect(settled.assets[GWAS].stage).toBe('ready');
    expect(settled.assets[MERGED].stage).toBeNull();
    expect(settled.downloads).toEqual({});
    expect(settleRun(settled)).toBe(settled);
  });
});

describe('aggregate time left across parallel downloads', () => {
  function withDownload(state: ReturnType<typeof seeded>, id: string, done: number, total: number, speed: number, now: number) {
    return applyDownloadProgress(state, { asset_id: id, bytes_downloaded: done, total_bytes: total, speed_bps: speed, elapsed_secs: 10 }, now);
  }

  it('sums remaining known bytes of active and queued files over the combined speed', () => {
    let state = applyAll(seeded(), [
      event('gwas_catalog', 1, 'downloading'),
      event('clinvar_variant_summary', 1, 'downloading'),
      event('pharmgkb_genes', 1, 'queued', { remote_bytes: 4_000_000 }),
    ]);
    state = withDownload(state, 'gwas_catalog', 2_000_000, 10_000_000, 1_000_000, 100);
    state = withDownload(state, 'clinvar_variant_summary', 1_000_000, 5_000_000, 1_000_000, 100);
    const aggregate = aggregateFor(state);
    expect(aggregate.speedBytesPerSecond).toBe(2_000_000);
    // (8 + 4) MB + 4 MB queued = 16 MB at 2 MB/s
    expect(aggregate.etaSeconds).toBe(8);
    expect(aggregate.etaAtLeast).toBe(false);
  });

  it('says "at least" when a queued size is unknown and hides the time when an active total is unknown', () => {
    let state = applyAll(seeded(), [event('gwas_catalog', 1, 'downloading'), event('pharmgkb_genes', 1, 'queued')]);
    state = withDownload(state, 'gwas_catalog', 1_000_000, 10_000_000, 1_000_000, 100);
    expect(aggregateFor(state)).toMatchObject({ etaSeconds: 9, etaAtLeast: true });
    state = withDownload(state, 'gwas_catalog', 1_000_000, 0, 1_000_000, 200);
    expect(aggregateFor(state).etaSeconds).toBeNull();
  });

  it('shows each file time at most once a second and counts down between updates', () => {
    let state = applyAssetState(seeded(), event('gwas_catalog', 1, 'downloading'), 0);
    state = withDownload(state, 'gwas_catalog', 1_000_000, 11_000_000, 1_000_000, 10_000);
    expect(shownEtaSeconds(state, 'gwas_catalog')).toBe(10);
    // An event 300 ms later with a different raw estimate does not change what is shown.
    state = withDownload(state, 'gwas_catalog', 1_400_000, 11_000_000, 400_000, 10_300);
    expect(shownEtaSeconds(state, 'gwas_catalog')).toBe(10);
    // A tick one second later moves it by the countdown plus a small step toward the new raw value.
    state = tickInventory(state, 11_000);
    const shown = shownEtaSeconds(state, 'gwas_catalog')!;
    expect(shown).toBeGreaterThan(9);
    expect(shown).toBeLessThan(15);
    expect(tickInventory(state, 11_200)).toBe(state);
  });

  it('shows the grouped counts the activity strip needs', () => {
    const state = applyAll(seeded(), [event(GWAS, 1, 'downloading'), event(MERGED, 1, 'downloading'), event(WITHDRAWN, 1, 'indexing'), event('pharmgkb_genes', 1, 'queued')]);
    expect(stageCounts(state)).toMatchObject({ downloading: 2, indexing: 1, waiting: 1 });
  });
});

describe('referenceAssetKey', () => {
  it('stays the same while progress ticks and changes when a file appears or is indexed', () => {
    const key = (state: InventoryState) => referenceAssetKey(toOfflineUpdateCheck(state));
    expect(referenceAssetKey(null)).toBe('');
    const state = applyAll(seeded(), [event(GWAS, 1, 'downloading')]);
    const ticking = applyDownloadProgress(state, { asset_id: GWAS, bytes_downloaded: 10, total_bytes: 100 }, 2_000);
    expect(ticking).not.toBe(state);
    expect(key(ticking)).toBe(key(state));
    const downloaded = applyAll(ticking, [event(GWAS, 2, 'downloaded')]);
    expect(key(downloaded)).not.toBe(key(state));
    expect(key(applyAll(downloaded, [event(GWAS, 3, 'ready')]))).not.toBe(key(downloaded));
  });
});
