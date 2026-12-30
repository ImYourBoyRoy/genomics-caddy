import { describe, expect, it } from 'vitest';
import { applyAll, event, INSTALLED, seeded } from './referenceInventory.testkit';
import { applyAssetState, applyDownloadProgress, applyImportProgress, emptyInventory } from './referenceInventoryReducer';
import { REFERENCE_CATALOG_IDS } from './primaryCatalogs';
import { activityPhrase } from './referenceCatalogModel';
import {
  RUNNING_PRESS_NOTE,
  activeItems,
  speedAndEtaText,
  storageLine,
  welcomeCatalogCard,
} from './referenceProgressText';
import { failureMessage, isTransferErrorKind, retryLine, STOPPED_TEXT, TRANSFER_ERROR_KINDS } from './transferErrorText';

const ALL = REFERENCE_CATALOG_IDS;
const ids = [...ALL];

function installed(count: number) {
  return Object.fromEntries(ids.slice(0, count).map((id) => [id, { ...INSTALLED }]));
}

describe('welcome Step 2 card text for each state', () => {
  it('is quiet and generic until the local inventory has been read', () => {
    const card = welcomeCatalogCard(emptyInventory(), { now: 0 });
    expect(card).toMatchObject({ mode: 'unknown', title: 'Checking reference databases', disabled: false });
    expect(card.headline).toBe('Checking what is on this computer…');
  });

  it('says "N of 9 databases ready" and how many are still missing', () => {
    const card = welcomeCatalogCard(seeded(installed(3)), { now: 0 });
    expect(card).toMatchObject({ mode: 'missing', title: 'Download missing catalogs', disabled: false });
    expect(card.headline).toBe('3 of 9 databases ready · 6 still missing');
    expect(card.catalog.counts.ready).toBe(3);
  });

  it('shows live counts, the files working now, speed and time left while a run is active, and is off with a reason', () => {
    let state = applyAll(seeded(installed(1)), [
      event(ids[1], 1, 'downloaded', { local_present: true }),
      event(ids[2], 1, 'indexing'),
      event(ids[3], 1, 'downloading'),
      event(ids[4], 1, 'downloading'),
      event(ids[5], 1, 'downloading'),
      event(ids[6], 1, 'queued'),
      event(ids[7], 1, 'queued'),
      event(ids[8], 1, 'queued'),
    ]);
    state = applyDownloadProgress(state, { asset_id: ids[3], label: 'a', bytes_downloaded: 40_100_000, total_bytes: 120_000_000, resumed_bytes: 8_000_000, speed_bps: 2_000_000, elapsed_secs: 20 }, 100);
    state = applyDownloadProgress(state, { asset_id: ids[4], bytes_downloaded: 5_000_000, total_bytes: 0 }, 100);
    state = applyImportProgress(state, { asset_id: ids[2], rows_processed: 1200, message: 'x', percent: 12.4 }, 100);
    const card = welcomeCatalogCard(state, { now: 200 });
    expect(card).toMatchObject({ mode: 'running', title: 'Downloading catalogs', headline: '1 of 9 databases ready', disabled: true });
    // A file that is downloaded and waiting for its turn to be indexed is one of the waiting ones.
    expect(card.segments).toBe('3 downloading · 1 indexing · 4 waiting');
    expect(card.segments).toBe(card.catalog.activity);
    expect(card.reason).toBe('A download is running. Its progress is shown here and in Details under Reference data.');
    expect(card.pressNote).toBe(RUNNING_PRESS_NOTE);
    expect(card.pressNote).toContain('already running');
    expect(card.pressNote).toContain('Reference data');
    const withPercent = card.items.find((i) => i.id === ids[3])!;
    expect(withPercent.percent).toBe(33);
    expect(withPercent.line).toBe('40.1 MB of 120.0 MB · resumed 8.0 MB');
    // An unknown total never gets a percent.
    const unknownTotal = card.items.find((i) => i.id === ids[4])!;
    expect(unknownTotal.percent).toBeNull();
    expect(unknownTotal.line).toBe('5.0 MB received');
    // A file that is only connecting has no percent either.
    expect(card.items.find((i) => i.id === ids[5])).toMatchObject({ stage: 'connecting', percent: null });
    expect(card.items.find((i) => i.id === ids[2])).toMatchObject({ stage: 'indexing', percent: 12 });
  });

  it('gives an indexing file no fabricated percent or time when the total rows are unknown', () => {
    let state = applyAll(seeded(), [event(ids[0], 1, 'indexing')]);
    state = applyImportProgress(state, { asset_id: ids[0], rows_processed: 0, message: '', percent: 0 }, 1);
    const item = activeItems(state, ALL, 5)[0];
    expect(item.percent).toBeNull();
    expect(item.line).toBe('Getting ready to sort the file…');
    state = applyImportProgress(state, { asset_id: ids[0], rows_processed: 2_000, message: '' }, 2);
    expect(activeItems(state, ALL, 5)[0]).toMatchObject({ percent: null, line: 'Sorting the file · 2,000 records so far' });
  });

  it('shows update and all-ready wording, and keeps Step 2 enabled', () => {
    const updates = welcomeCatalogCard(
      applyAssetState(seeded(Object.fromEntries(ids.map((id) => [id, { ...INSTALLED }]))), event(ids[0], 1, 'ready', { update_available: true }), 0),
      { now: 0 },
    );
    // Update flags count only after a remote check answered.
    expect(updates.mode).toBe('all_ready');
    expect(updates.headline).toBe('9 of 9 databases ready');
    expect(updates.title).toBe('Manage reference catalogs');
    expect(updates.disabled).toBe(false);
  });

  it('lists stopped and failed files as text, not as running work', () => {
    const state = applyAll(seeded(installed(2)), [
      event(ids[2], 1, 'cancelled', { error_kind: 'cancelled' }),
      event(ids[3], 1, 'failed', { error_kind: 'network' }),
    ]);
    const card = welcomeCatalogCard(state, { now: 0 });
    expect(card.mode).toBe('missing');
    expect(card.segments).toBe('1 needs another try · 1 stopped');
    expect(card.disabled).toBe(false);
  });
});

describe('activity phrase, ready and storage text', () => {
  const zero = { downloading: 0, retrying: 0, indexing: 0, waiting: 0, failed: 0, cancelled: 0 };

  it('leaves out empty parts and separates reconnecting from downloading', () => {
    expect(activityPhrase(zero)).toBe('');
    expect(activityPhrase({ ...zero, downloading: 3, retrying: 1, waiting: 2 })).toBe('2 downloading · 1 reconnecting · 2 waiting');
  });

  it('renders "need about X GB, Y GB free" and warns (without blocking) when there is not enough', () => {
    expect(storageLine(null)).toBeNull();
    expect(storageLine({ freeBytes: 20_000_000_000, neededBytes: null, enough: null })).toBeNull();
    expect(storageLine({ freeBytes: 20_000_000_000, neededBytes: 4_500_000_000, enough: true })).toEqual({
      text: 'The download needs about 4.5 GB, 20.0 GB free.', warning: false,
    });
    const low = storageLine({ freeBytes: 1_000_000_000, neededBytes: 4_500_000_000, enough: false })!;
    expect(low.warning).toBe(true);
    expect(low.text).toContain('needs about 4.5 GB, 1.0 GB free');
    expect(low.text).toContain('may not be enough');
    // The card still offers the button: a warning, not a block.
    const card = welcomeCatalogCard(seeded(), { now: 0, storage: { freeBytes: 1_000_000_000, neededBytes: 4_500_000_000, enough: false } });
    expect(card.disabled).toBe(false);
    expect(card.storage?.warning).toBe(true);
  });

  it('shows the combined speed and time left, "Measuring…" at first, nothing before data', () => {
    let state = applyAll(seeded(), [event(ids[0], 1, 'downloading'), event(ids[1], 1, 'queued', { remote_bytes: 4_000_000 })]);
    expect(speedAndEtaText(state)).toBe('');
    state = applyDownloadProgress(state, { asset_id: ids[0], bytes_downloaded: 100_000, total_bytes: 10_000_000 }, 0);
    state = applyDownloadProgress(state, { asset_id: ids[0], bytes_downloaded: 200_000, total_bytes: 10_000_000 }, 500);
    expect(speedAndEtaText(state)).toBe('Measuring…');
    state = applyDownloadProgress(state, { asset_id: ids[0], bytes_downloaded: 2_000_000, total_bytes: 10_000_000, speed_bps: 2_000_000, elapsed_secs: 6 }, 1000);
    expect(speedAndEtaText(state)).toBe('2.0 MB/s · about 6 s left');
  });
});

describe('retry and failure wording', () => {
  it('writes a reconnecting file as a calm line with the try count and where it resumes', () => {
    expect(retryLine({ kind: 'network', attempt: 2, maxAttempts: 5, secondsLeft: 8, resumePercent: 41 }))
      .toBe('Connection dropped. Reconnecting in 8 s (try 2 of 5) · resuming at 41%');
    expect(retryLine({ kind: 'timeout', attempt: 1, maxAttempts: 5, secondsLeft: 0, resumePercent: null }))
      .toBe('The server was slow to answer. Reconnecting now (try 1 of 5)');
    expect(retryLine({ kind: null, attempt: null, maxAttempts: null, secondsLeft: null, resumePercent: null }))
      .toBe('Something interrupted the download. Reconnecting');
    expect(retryLine({ kind: 'network', attempt: 2, maxAttempts: 5, secondsLeft: 8, resumePercent: 41 })).not.toMatch(/error|failed/i);
  });

  it('counts a retry down from the event and shows the resume percent only when the total is known', () => {
    let state = applyAssetState(seeded(), event(ids[0], 1, 'retrying', { attempt: 2, max_attempts: 5, retry_in_secs: 8, error_kind: 'network' }), 10_000);
    state = applyDownloadProgress(state, { asset_id: ids[0], bytes_downloaded: 4_100_000, total_bytes: 10_000_000 }, 9_000);
    const item = activeItems(state, ALL, 13_000)[0];
    expect(item).toMatchObject({ stage: 'retrying', percent: null });
    expect(item.line).toBe('Connection dropped. Reconnecting in 5 s (try 2 of 5) · resuming at 41%');
    state = applyDownloadProgress(state, { asset_id: ids[0], bytes_downloaded: 4_100_000, total_bytes: 0 }, 9_500);
    expect(activeItems(state, ALL, 13_000)[0].line).toBe('Connection dropped. Reconnecting in 5 s (try 2 of 5)');
  });

  it('maps every error kind to plain text with a next step, and only `failed` is an error', () => {
    const seen = new Set<string>();
    for (const kind of TRANSFER_ERROR_KINDS) {
      const text = failureMessage(kind);
      seen.add(text);
      if (kind !== 'cancelled') expect(text).toContain('still works');
      expect(text).not.toMatch(/^Could not check/);
      expect(isTransferErrorKind(kind)).toBe(true);
    }
    expect(seen.size).toBe(TRANSFER_ERROR_KINDS.length);
    expect(failureMessage('cancelled')).toBe(STOPPED_TEXT);
    expect(STOPPED_TEXT).toBe('Stopped. Your partial download is kept and will resume.');
    expect(failureMessage(null)).toBe(failureMessage('other'));
    expect(isTransferErrorKind('nope')).toBe(false);
    expect(failureMessage('rate_limited')).toContain('slow down');
    expect(failureMessage('not_found')).toContain('Details');
  });
});
