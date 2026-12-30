import { describe, expect, it } from 'vitest';
import type { OfflineAssetStatus, OfflineUpdateCheck } from '../../types/research';
import type { DownloadProgressSample } from '../../utils/offlineDownloadProgress';
import { REFERENCE_CATALOG_IDS } from '../../utils/primaryCatalogs';
import { referenceInfoFor } from './referenceDatabaseInfo';
import {
  LOCK_REASON,
  REFERENCE_DATABASES,
  allReferenceAssetIds,
  deleteConfirmation,
  deriveDatabaseRow,
  explainSyncError,
  formatShortDate,
  formatSpeed,
  formatTimeLeft,
  indexAssets,
  isCatalogCovered,
  sourceHost,
  type AssetLive,
  type DatabaseRowView,
  type DeriveInput,
} from './referenceDatabases';

function asset(id: string, over: Partial<OfflineAssetStatus> = {}): OfflineAssetStatus {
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

const READY = { local_present: true, local_bytes: 1_200_000_000, row_count: 1_234_567 };

function defOf(id: string) {
  const found = REFERENCE_DATABASES.find((db) => db.id === id);
  if (!found) throw new Error(`no database ${id}`);
  return found;
}

function derive(
  id: string,
  assets: OfflineAssetStatus[],
  live: Record<string, AssetLive> = {},
  over: Partial<DeriveInput> = {},
): DatabaseRowView {
  return deriveDatabaseRow({
    def: defOf(id),
    assets: Object.fromEntries(assets.map((a) => [a.asset_id, a])),
    live,
    statusFresh: true,
    deleting: false,
    lock: null,
    deleteLock: null,
    locale: 'en-US',
    timeZone: 'UTC',
    ...over,
  });
}

function sample(over: Partial<DownloadProgressSample> = {}): DownloadProgressSample {
  return {
    at: 0,
    bytesDone: 12_400_000,
    totalBytes: 31_000_000,
    resumedBytes: 0,
    transferBytes: 12_400_000,
    speedBytesPerSecond: 2_500_000,
    speedSamples: 3,
    percent: 40,
    etaSeconds: 75,
    sampledSeconds: 5,
    speedSource: 'backend',
    host: null,
    ...over,
  };
}

function everyAsset(over: Record<string, Partial<OfflineAssetStatus>> = {}): OfflineAssetStatus[] {
  return allReferenceAssetIds().map((id) => asset(id, { ...READY, ...(over[id] ?? {}) }));
}

function allRows(assets: OfflineAssetStatus[], live: Record<string, AssetLive> = {}): DatabaseRowView[] {
  return REFERENCE_DATABASES.map((db) => derive(db.id, assets, live));
}

describe('reference database catalogue', () => {
  it('covers every reference download exactly once and uses the backend database ids', () => {
    expect(isCatalogCovered()).toBe(true);
    expect(allReferenceAssetIds()).toHaveLength(REFERENCE_CATALOG_IDS.length);
    expect(new Set(allReferenceAssetIds())).toEqual(new Set(REFERENCE_CATALOG_IDS));
    expect(REFERENCE_DATABASES.map((db) => db.id)).toEqual([
      'clinvar', 'clinvar_submissions', 'gwas', 'clinpgx', 'clingen', 'mane', 'dbsnp',
    ]);
  });

  it('gives every database a plain name and a technical name as support; the sentences live in referenceDatabaseInfo.ts', () => {
    for (const db of REFERENCE_DATABASES) {
      expect(db.label).not.toBe(db.technical);
      expect(Object.keys(db)).not.toContain('plain');
      expect(referenceInfoFor(db.id), db.id).not.toBeNull();
    }
  });
});

describe('formatting', () => {
  it('formats speed, and says so when it is not measured yet', () => {
    expect(formatSpeed(null)).toBe('Measuring…');
    expect(formatSpeed(0)).toBe('Measuring…');
    expect(formatSpeed(2_500_000)).toBe('2.5 MB/s');
    expect(formatSpeed(400_000)).toBe('400 kB/s');
  });

  it('formats time left in plain words and never invents one', () => {
    expect(formatTimeLeft(null)).toBeNull();
    expect(formatTimeLeft(-1)).toBeNull();
    expect(formatTimeLeft(5)).toBe('a few seconds left');
    expect(formatTimeLeft(45)).toBe('about 45 seconds left');
    expect(formatTimeLeft(75)).toBe('about 1 min left');
    expect(formatTimeLeft(3600)).toBe('about 1 h left');
    expect(formatTimeLeft(5400)).toBe('about 1 h 30 min left');
  });

  it('formats dates from seconds or milliseconds and tolerates missing values', () => {
    expect(formatShortDate(1_765_000_000, 'en-US', 'UTC')).toBe('Dec 6, 2025');
    expect(formatShortDate(1_765_000_000_000, 'en-US', 'UTC')).toBe('Dec 6, 2025');
    expect(formatShortDate(null)).toBe('');
    expect(formatShortDate(0)).toBe('');
  });

  it('shows only the host of a source address', () => {
    expect(sourceHost('https://www.ebi.ac.uk/gwas/api/x?y=1')).toBe('ebi.ac.uk');
    expect(sourceHost('not a url')).toBe('');
    expect(sourceHost(null)).toBe('');
  });
});

describe('row state, size and source line', () => {
  it('shows Not downloaded with the download size and one Download action', () => {
    const row = derive('gwas', [asset('gwas_catalog', { remote_content_length: 31_000_000, source_url: 'https://www.ebi.ac.uk/gwas/x' })]);
    expect(row.state).toBe('not_downloaded');
    expect(row.chip).toBe('Not downloaded');
    expect(row.facts).toEqual([{ label: 'Download size', value: 'about 31.0 MB' }]);
    expect(row.sourceUrl).toBe('https://www.ebi.ac.uk/gwas/x');
    expect(row.info.what).toBe(referenceInfoFor('gwas')?.what);
    expect(row.note).toBe('Not on this computer yet. Press Download to get it (about 31.0 MB).');
    expect(row.actions.map((a) => a.id)).toEqual(['download']);
    expect(row.actions[0].enabled).toBe(true);
    expect(row.hasLocalData).toBe(false);
  });

  it('falls back to the manifest size text, then to a plain "not known yet"', () => {
    expect(derive('gwas', [asset('gwas_catalog', { display_size: '~1.2 GB' })]).facts).toEqual([{ label: 'Download size', value: 'about 1.2 GB' }]);
    const unknown = derive('gwas', [asset('gwas_catalog')]);
    expect(unknown.facts).toEqual([{ label: 'Download size', value: 'Not known yet' }]);
    expect(unknown.note).toBe('Not on this computer yet. Press Download to get it.');
  });

  it('shows Ready with records, size on disk, last updated and version as quiet facts, and what the state means', () => {
    const row = derive('gwas', [asset('gwas_catalog', {
      ...READY,
      source_url: 'https://www.ebi.ac.uk/gwas/x',
      version_label: '2025-12',
      indexed_at: 1_765_000_000,
    })]);
    expect(row.state).toBe('ready');
    expect(row.chip).toBe('Ready');
    expect(row.facts).toEqual([
      { label: 'Records', value: '1,234,567' },
      { label: 'Installed size', value: '1.20 GB' },
      { label: 'Last updated', value: 'Dec 6, 2025' },
      { label: 'Version', value: '2025-12' },
    ]);
    expect(row.sourceUrl).toBe('https://www.ebi.ac.uk/gwas/x');
    expect(row.note).toBe('Installed and ready. Your reports use it from this computer.');
    expect(row.actions.map((a) => a.id)).toEqual(['delete']);
  });

  it('shows Update available only when the check is fresh', () => {
    const stale = asset('gwas_catalog', { ...READY, update_available: true, remote_content_length: 1_300_000_000 });
    const fresh = derive('gwas', [stale]);
    expect(fresh.state).toBe('update_available');
    expect(fresh.chip).toBe('Update available');
    expect(fresh.facts.find((fact) => fact.label === 'Installed size')?.value).toBe('1.20 GB (update about 1.30 GB)');
    expect(fresh.note).toContain('Press Update');
    expect(fresh.assetsToUpdate).toEqual(['gwas_catalog']);
    expect(fresh.actions.map((a) => a.id)).toEqual(['update', 'delete']);
    const notFresh = derive('gwas', [stale], {}, { statusFresh: false });
    expect(notFresh.state).toBe('ready');
    expect(notFresh.assetsToUpdate).toEqual([]);
  });

  it('flags a file that is on disk but not indexed, with an Index now action', () => {
    const row = derive('gwas', [asset('gwas_catalog', { local_present: true, local_bytes: 500_000_000, row_count: 0 })]);
    expect(row.state).toBe('needs_attention');
    expect(row.chip).toBe('Needs sorting');
    expect(row.note).toBe('The file is downloaded but not sorted yet. Press Index now (takes a few minutes).');
    expect(row.assetsToFetch).toEqual(['gwas_catalog']);
    expect(row.actions.map((a) => a.id)).toEqual(['index', 'delete']);
  });

  it('marks a database with one of two files missing as partly downloaded', () => {
    const row = derive('clinpgx', [
      asset('pharmgkb_clinical_variants', READY),
      asset('pharmgkb_genes', { remote_content_length: 20_000_000 }),
    ]);
    expect(row.state).toBe('partial');
    expect(row.chip).toBe('Partly downloaded');
    expect(row.note).toBe('One file is still missing. Press Finish download to get it.');
    expect(row.assetsToFetch).toEqual(['pharmgkb_genes']);
    expect(row.actions.map((a) => a.id)).toEqual(['download', 'delete']);
    expect(row.actions[0].label).toBe('Finish download');
    expect(row.fileCount).toBe(2);
  });

  it('says it is checking before the status has arrived', () => {
    const row = derive('gwas', []);
    expect(row.state).toBe('checking');
    expect(row.facts).toEqual([]);
    expect(row.actions).toEqual([]);
  });

  it('shows a file that finished earlier in the run as ready before the saved inventory refreshes', () => {
    const row = derive('gwas', [asset('gwas_catalog')], { gwas_catalog: { finished: true } });
    expect(row.state).toBe('ready');
    expect(row.facts).toEqual([{ label: 'Installed size', value: 'Shows up in a moment' }]);
    expect(row.actions).toEqual([]);
  });

  it('lets removal win over every other state', () => {
    const row = derive('gwas', [asset('gwas_catalog', READY)], {}, { deleting: true });
    expect(row.state).toBe('deleting');
    expect(row.progress?.stage).toBe('removing');
    expect(row.progress?.secondary).toContain('not touched');
  });
});

describe('live progress', () => {
  it('shows bytes, percent, speed and time left for a measured download', () => {
    const row = derive('gwas', [asset('gwas_catalog')], { gwas_catalog: { syncing: true, download: sample() } });
    expect(row.state).toBe('downloading');
    expect(row.chip).toBe('Downloading');
    expect(row.progress).toMatchObject({
      stage: 'download',
      percent: 40,
      primary: '12.4 MB of 31.0 MB',
      secondary: '2.5 MB/s · about 1 min left',
    });
    // A running download offers Cancel (it stops downloads and keeps the partial file), nothing else.
    expect(row.actions.map((a) => a.id)).toEqual(['cancel']);
  });

  it('shows a calm connecting state before the first byte instead of looking frozen', () => {
    const row = derive('gwas', [asset('gwas_catalog')], { gwas_catalog: { syncing: true, phase: 'download' } });
    expect(row.state).toBe('downloading');
    expect(row.progress).toMatchObject({ stage: 'waiting', percent: null, primary: 'Connecting to the source…' });
  });

  it('never fabricates a percentage or time left when the total size is unknown', () => {
    const row = derive('gwas', [asset('gwas_catalog')], {
      gwas_catalog: { syncing: true, download: sample({ bytesDone: 5_000_000, totalBytes: 0, percent: -1, etaSeconds: null, speedBytesPerSecond: null }) },
    });
    expect(row.progress?.percent).toBeNull();
    expect(row.progress?.primary).toBe('5.0 MB received');
    expect(row.progress?.secondary).toBe('Total size not reported');
  });

  it('says the file is being checked once every byte has arrived', () => {
    const row = derive('gwas', [asset('gwas_catalog')], {
      gwas_catalog: { syncing: true, download: sample({ bytesDone: 31_000_000, percent: 99, etaSeconds: null }) },
    });
    expect(row.progress?.secondary).toBe('Download finished. Checking the file…');
  });

  it('treats 0% with no rows processed as not measured, and offers Stop while indexing', () => {
    const waiting = derive('gwas', [asset('gwas_catalog', READY)], {
      gwas_catalog: { syncing: true, indexing: { percent: 0, rowsProcessed: 0 } },
    });
    expect(waiting.state).toBe('indexing');
    expect(waiting.progress).toMatchObject({ stage: 'indexing', percent: null, primary: 'Getting ready to sort the file…' });
    expect(waiting.actions.map((a) => a.id)).toEqual(['stop']);
    expect(waiting.actions[0].enabled).toBe(true);

    const running = derive('gwas', [asset('gwas_catalog', READY)], {
      gwas_catalog: { syncing: true, indexing: { percent: 42, rowsProcessed: 1_500_000, etaSeconds: 130 } },
    });
    expect(running.progress).toMatchObject({ percent: 42, primary: '1,500,000 records sorted', secondary: 'about 2 min left' });
  });

  it('prefers indexing over downloading and names the file of a multi-file database', () => {
    const row = derive(
      'clinpgx',
      [asset('pharmgkb_clinical_variants', { ...READY, label: 'PharmGKB clinical variants' }), asset('pharmgkb_genes', { label: 'PharmGKB genes' })],
      {
        pharmgkb_genes: { syncing: true, download: sample() },
        pharmgkb_clinical_variants: { syncing: true, indexing: { percent: 10, rowsProcessed: 5 } },
      },
    );
    expect(row.progress?.stage).toBe('indexing');
    expect(row.progress?.fileLabel).toBe('PharmGKB clinical variants');
  });

  it('shows Waiting for a file that is next in the run', () => {
    const row = derive('gwas', [asset('gwas_catalog')], { gwas_catalog: { queued: true } });
    expect(row.state).toBe('queued');
    expect(row.chip).toBe('Waiting');
    expect(row.progress?.stage).toBe('queued');
    expect(row.actions.map((a) => a.id)).toEqual(['cancel']);
  });
});

describe('errors and locks', () => {
  it('keeps a failed database visible with a plain message and Try again', () => {
    const row = derive('gwas', [asset('gwas_catalog')], {
      gwas_catalog: { error: explainSyncError('error sending request for url (https://example.test/file?token=abc)') },
    });
    expect(row.state).toBe('needs_attention');
    expect(row.chip).toBe('Problem');
    expect(row.note).toBe('');
    expect(row.error?.message).toContain('internet connection');
    expect(row.error?.detail).not.toContain('token=abc');
    expect(row.actions.map((a) => a.id)).toEqual(['retry']);
  });

  it('explains common failures in plain words and says installed data keeps working', () => {
    expect(explainSyncError('No space left on device').message).toContain('free disk space');
    expect(explainSyncError('operation timed out').message).toContain('too long');
    expect(explainSyncError('SHA-256 mismatch').message).toContain('did not pass its check');
    expect(explainSyncError('import cancelled').message).toBe('Stopped. Your partial download is kept and will resume.');
    for (const raw of ['No space left on device', 'operation timed out', 'weird thing']) {
      expect(explainSyncError(raw).message).toContain('still works');
    }
    expect(explainSyncError('weird thing').message).toContain('did not finish');
  });

  it('disables actions with a plain reason while locked, and keeps Delete on its own lock', () => {
    const row = derive('gwas', [asset('gwas_catalog', { ...READY, update_available: true })], {}, { lock: 'inventory', deleteLock: 'busy' });
    const update = row.actions.find((a) => a.id === 'update');
    const remove = row.actions.find((a) => a.id === 'delete');
    expect(update).toMatchObject({ enabled: false, disabledReason: LOCK_REASON.inventory });
    expect(remove).toMatchObject({ enabled: false, disabledReason: LOCK_REASON.busy });
    const open = derive('gwas', [asset('gwas_catalog', READY)], {}, { lock: 'busy', deleteLock: null });
    expect(open.actions.find((a) => a.id === 'delete')?.enabled).toBe(true);
  });

  it('offers Delete only when something is on this computer', () => {
    expect(derive('gwas', [asset('gwas_catalog')]).actions.some((a) => a.id === 'delete')).toBe(false);
    expect(derive('gwas', [asset('gwas_catalog', READY)]).actions.some((a) => a.id === 'delete')).toBe(true);
  });
});

describe('bulk lists', () => {
  it('indexes the status payload by asset id', () => {
    const status = {
      checked_at: 0,
      tiers: [{
        tier: 0,
        ready: true,
        updates_available: 0,
        assets: [asset('mane_select_summary', { local_present: true, row_count: 0 }), asset('gwas_catalog'), asset('clinvar_variant_summary', READY)],
      }],
    } as unknown as OfflineUpdateCheck;
    expect(Object.keys(indexAssets(status)).sort()).toEqual(['clinvar_variant_summary', 'gwas_catalog', 'mane_select_summary']);
  });

  it('says what a delete removes and what it leaves alone', () => {
    const text = deleteConfirmation({ label: 'Trait studies', technical: 'GWAS Catalog' }, 1_200_000_000);
    expect(text).toContain('Delete Trait studies (GWAS Catalog)?');
    expect(text).toContain('about 1.20 GB');
    expect(text).toContain('Your DNA profiles, genotypes and reports are not touched');
    expect(text).toContain('will not download it again on its own unless you ask');
    expect(deleteConfirmation({ label: 'Gene map', technical: 'MANE Select' }, 0)).not.toContain('about');
  });
});


describe('strict ready (the asset\'s own indexed flag)', () => {
  it('does not call dbSNP withdrawn ready just because the table it shares with merged has rows', () => {
    const merged = asset('dbsnp_merged_json', { ...READY, indexed: true });
    const withdrawn = asset('dbsnp_withdrawn_json', { ...READY, indexed: false });
    const row = derive('dbsnp', [merged, withdrawn]);
    expect(row.state).toBe('needs_attention');
    expect(row.assetsToFetch).toEqual(['dbsnp_withdrawn_json']);
    const both = derive('dbsnp', [merged, { ...withdrawn, indexed: true }]);
    expect(both.state).toBe('ready');
  });

  it('sums record counts only over indexed files', () => {
    const row = derive('dbsnp', [
      asset('dbsnp_merged_json', { ...READY, row_count: 10, indexed: true, source_url: 'https://ftp.ncbi.nih.gov/x' }),
      asset('dbsnp_withdrawn_json', { ...READY, row_count: 10, indexed: false }),
    ]);
    expect(row.facts.find((fact) => fact.label === 'Records')?.value).toBe('10');
  });
});

describe('retrying, failing, stopping, and the remote check', () => {
  it('shows a reconnecting file as a calm line, not an error', () => {
    const row = derive('gwas', [asset('gwas_catalog')], {
      gwas_catalog: {
        syncing: true,
        stage: 'retrying',
        retry: { kind: 'network', attempt: 2, maxAttempts: 5, secondsLeft: 8 },
        download: sample({ bytesDone: 12_710_000, totalBytes: 31_000_000, percent: 41 }),
      },
    });
    expect(row.state).toBe('retrying');
    expect(row.chip).toBe('Reconnecting…');
    expect(row.error).toBeNull();
    expect(row.progress?.stage).toBe('retrying');
    expect(row.progress?.primary).toBe('Connection dropped. Reconnecting in 8 s (try 2 of 5) · resuming at 41%');
    expect(row.actions.map((a) => a.id)).toEqual(['cancel']);
  });

  it('maps each error kind to plain words with the next step and says installed data keeps working', () => {
    const kinds = ['network', 'timeout', 'server', 'rate_limited', 'not_found', 'refused', 'disk_full', 'checksum', 'size_ceiling', 'other'] as const;
    const seen = new Set<string>();
    for (const kind of kinds) {
      const text = explainSyncError('raw detail', kind);
      expect(text.message).toContain('still works');
      expect(text.detail).toBe('raw detail');
      expect(text.message).not.toMatch(/^Could not check/);
      seen.add(text.message);
    }
    expect(seen.size).toBe(kinds.length);
    expect(explainSyncError('x', 'cancelled').message).toBe('Stopped. Your partial download is kept and will resume.');
    expect(explainSyncError('x', 'disk_full').message).toContain('free disk space');
  });

  it('shows a stopped download as a note (not an error) and offers the download again', () => {
    const row = derive('gwas', [asset('gwas_catalog')], { gwas_catalog: { stage: 'cancelled', cancelled: true } });
    expect(row.error).toBeNull();
    expect(row.note).toBe('Stopped. Your partial download is kept and will resume.');
    expect(row.actions.map((a) => a.id)).toEqual(['download']);
  });

  it('shows queued, downloaded and parallel files from their stage', () => {
    const waiting = derive('gwas', [asset('gwas_catalog')], { gwas_catalog: { stage: 'queued', queued: true } });
    expect(waiting.state).toBe('queued');
    const downloaded = derive('gwas', [asset('gwas_catalog', { local_present: true })], { gwas_catalog: { stage: 'downloaded', queued: true } });
    expect(downloaded.progress?.primary).toBe('Downloaded. Waiting to be indexed');
    const parallel = derive(
      'clinpgx',
      [asset('pharmgkb_clinical_variants', { label: 'Clinical variants' }), asset('pharmgkb_genes', { label: 'Genes' })],
      {
        pharmgkb_clinical_variants: { syncing: true, stage: 'downloading', download: sample() },
        pharmgkb_genes: { syncing: true, stage: 'downloading', download: sample({ bytesDone: 1_000_000, totalBytes: 2_000_000, percent: 50 }) },
      },
    );
    expect(parallel.state).toBe('downloading');
    expect(parallel.progress?.extra).toBe('Another file in this group is working at the same time.');
  });

  it('shows "Checking for updates…" as a small note only and never as a lock', () => {
    const row = derive('gwas', [asset('gwas_catalog', { ...READY, indexed: true })], {}, { remoteChecking: true });
    expect(row.checkingNote).toBe('Checking for updates…');
    expect(row.state).toBe('ready');
    const missing = derive('gwas', [asset('gwas_catalog')], {}, { remoteChecking: true });
    expect(missing.actions.find((a) => a.id === 'download')?.enabled).toBe(true);
    // The old lock reasons no longer exist.
    expect(Object.keys(LOCK_REASON).sort()).toEqual(['busy', 'inventory', 'no_runtime', 'sweep']);
  });

  it('keeps the busy lock for removals and real transfers, and Cancel is never locked', () => {
    const lockedRow = derive('gwas', [asset('gwas_catalog')], {}, { lock: 'busy', deleteLock: 'busy' });
    expect(lockedRow.actions[0]).toMatchObject({ id: 'download', enabled: false, disabledReason: LOCK_REASON.busy });
    const running = derive('gwas', [asset('gwas_catalog')], { gwas_catalog: { syncing: true, stage: 'downloading', download: sample() } }, { lock: 'busy' });
    expect(running.actions[0]).toMatchObject({ id: 'cancel', enabled: true });
  });
});

describe('a download deleted after indexing', () => {
  it('leaves the database ready with nothing to fetch', () => {
    const row = derive('gwas', [asset('gwas_catalog', { row_count: 900, indexed: true, indexed_at: 1_700_000_000 })]);
    expect(row).toMatchObject({ state: 'ready', assetsToFetch: [], hasLocalData: true });
    expect(row.facts.map((fact) => fact.label)).not.toContain('Download size');
  });
});

describe('a downloaded file that could not be indexed', () => {
  const broken = { local_present: true, local_bytes: 10, downloaded_at: 200 };
  const failure = () => explainSyncError('Could not build the GWAS Catalog index: not a zip archive. The downloaded file is kept.', 'other');

  it('shows the real reason, not a generic one', () => {
    expect(failure().message).toContain('not a zip archive');
  });

  it('offers to download again without deleting anything', () => {
    const row = derive('gwas', [asset('gwas_catalog', broken)], { gwas_catalog: { error: failure() } });
    expect(row.state).toBe('needs_attention');
    expect(row.actions.map((action) => action.id)).toEqual(['retry', 'redownload', 'delete']);
    expect(row.assetsToRedownload).toEqual(['gwas_catalog']);
  });

  it('keeps the working database when only the newer file is waiting', () => {
    const pending = asset('gwas_catalog', { ...broken, row_count: 900, indexed: true, indexed_at: 100, import_pending: true });
    const row = derive('gwas', [pending]);
    expect(row.state).toBe('ready');
    expect(row.note).toContain('keeps working');
    expect(row.actions.map((action) => action.id)).toEqual(['index', 'delete']);
    expect(row.assetsToFetch).toEqual(['gwas_catalog']);
  });
});

describe('a download waiting behind another one', () => {
  it('names what it is queued behind', () => {
    const row = derive('gwas', [asset('gwas_catalog')], {
      gwas_catalog: { syncing: true, phase: 'queued', phaseMessage: 'Queued behind ClinVar…' },
    });
    expect(row.state).toBe('queued');
    expect(row.progress?.primary).toBe('Queued behind ClinVar…');
    expect(row.actions.map((action) => action.id)).toEqual(['cancel']);
  });
});
