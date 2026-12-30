import { describe, expect, it } from 'vitest';
import { REFERENCE_DATABASES, deriveDatabaseRow, type AssetLive, type DatabaseState } from '../components/sidebar/referenceDatabases';
import {
  CATALOG_GROUPS,
  CATALOG_IDS,
  CATALOG_TOTAL,
  CATALOG_UNKNOWN_HEADLINE,
  activityPhrase,
  buildCatalogModel,
  type GroupState,
} from './referenceCatalogModel';
import { buildDataStatus } from './dataStatusSummary';
import { applyAll, asset, event, INSTALLED, seeded } from './referenceInventory.testkit';
import { welcomeCatalogCard } from './referenceProgressText';
import { PRIMARY_CATALOG_IDS, REFERENCE_CATALOG_IDS } from './primaryCatalogs';
import { applyAssetState, emptyInventory, mergeRemoteCheck, type AssetStage, type InventoryState } from './referenceInventoryReducer';
import { buildActivity, startPlan, summarizeParallel } from '../components/sidebar/referenceActivity';
import { check } from './referenceInventory.testkit';

const ids = [...CATALOG_IDS];

function ready(...which: string[]) {
  return Object.fromEntries(which.map((id) => [id, { ...INSTALLED }]));
}

describe('the one catalog model: shape', () => {
  it('covers exactly the nine reference files, in the sidebar group order', () => {
    expect(CATALOG_TOTAL).toBe(9);
    expect([...CATALOG_IDS].sort()).toEqual([...REFERENCE_CATALOG_IDS].sort());
    const model = buildCatalogModel(seeded());
    expect(model.catalogs).toHaveLength(9);
    expect(model.counts.total).toBe(9);
    // The visual groups are the sidebar's seven databases, with the same files.
    expect(CATALOG_GROUPS.map((g) => g.id)).toEqual(REFERENCE_DATABASES.map((db) => db.id));
    for (const db of REFERENCE_DATABASES) {
      const group = model.groups.find((g) => g.id === db.id)!;
      expect([...group.catalogIds].sort()).toEqual([...db.assets].sort());
      expect(group.label).toBe(db.label);
      expect(group.technical).toBe(db.technical);
    }
  });

  it('gives each file a plain name with the technical name as support, a group label and a required flag', () => {
    const model = buildCatalogModel(seeded());
    const gwas = model.catalogs.find((c) => c.id === 'gwas_catalog')!;
    expect(gwas).toMatchObject({ name: 'Trait studies', technical: 'GWAS Catalog', groupLabel: 'Trait studies', required: true });
    const genes = model.catalogs.find((c) => c.id === 'pharmgkb_genes')!;
    expect(genes.required).toBe(false);
    expect(genes.groupLabel).toBe('Medicine and gene links');
    expect(model.catalogs.filter((c) => c.required).map((c) => c.id).sort()).toEqual([...PRIMARY_CATALOG_IDS].sort());
    for (const entry of model.catalogs) expect(entry.name).not.toMatch(/ClinVar|GWAS|PharmGKB|MANE|dbSNP|ClinGen/);
  });

  it('is quiet until the local inventory has been read', () => {
    const model = buildCatalogModel(emptyInventory());
    expect(model).toMatchObject({ unknown: true, headline: CATALOG_UNKNOWN_HEADLINE, activity: '', missingIds: [], tone: 'idle' });
    expect(model.counts.total).toBe(9);
  });
});

describe('the one catalog model: states and counts', () => {
  it('gives every file exactly one state from the enum', () => {
    let state = applyAll(seeded(ready(ids[0])), [
      event(ids[1], 1, 'queued'),
      event(ids[2], 1, 'downloading'),
      event(ids[3], 1, 'retrying', { attempt: 2, max_attempts: 5, retry_in_secs: 8, error_kind: 'network' }),
      event(ids[4], 1, 'downloaded', { local_present: true }),
      event(ids[5], 1, 'indexing'),
      event(ids[6], 1, 'failed', { error_kind: 'network' }),
      event(ids[7], 1, 'cancelled', { error_kind: 'cancelled' }),
    ]);
    const model = buildCatalogModel(state);
    const states = model.catalogs.map((c) => c.state);
    expect(states).toEqual(['ready', 'queued', 'downloading', 'retrying', 'downloaded', 'indexing', 'failed', 'cancelled', 'not_downloaded']);
    expect(model.counts).toMatchObject({ ready: 1, downloading: 2, retrying: 1, indexing: 1, waiting: 2, failed: 1, cancelled: 1, missing: 6, needsIndex: 0 });
    expect(model.activity).toBe('1 downloading · 1 reconnecting · 1 indexing · 2 waiting · 1 needs another try · 1 stopped');
    expect(model.headline).toBe('1 of 9 databases ready');
    expect(model.active).toBe(true);
  });

  it('shows an update only after a remote check answered, and a ready file stays ready while it updates', () => {
    const all = Object.fromEntries(ids.map((id) => [id, { ...INSTALLED, update_available: true }]));
    let state = seeded(all);
    expect(buildCatalogModel(state).counts.updates).toBe(0);
    state = mergeRemoteCheck(state, check(ids.map((id) => asset(id, { ...INSTALLED, update_available: true }))), true);
    const model = buildCatalogModel(state);
    expect(model.counts).toMatchObject({ ready: 9, updates: 9, missing: 0 });
    expect(model.catalogs.every((c) => c.state === 'update_available')).toBe(true);
    expect(model.updateIds).toHaveLength(9);
    // An update being fetched: the file is still ready (the old version works), its state says what is happening.
    const updating = buildCatalogModel(applyAssetState(state, event(ids[0], 1, 'downloading', { local_present: true, indexed: true, indexed_at: 1, update_available: true }), 5));
    expect(updating.catalogs[0].state).toBe('downloading');
    expect(updating.counts.ready).toBe(9);
    expect(updating.headline).toBe('9 of 9 databases ready');
  });

  it('treats a failed or stopped update of a ready file as still ready', () => {
    const state = applyAll(seeded(ready(ids[0])), [event(ids[0], 1, 'failed', { local_present: true, indexed: true, indexed_at: 1, error_kind: 'network' })]);
    const model = buildCatalogModel(state);
    expect(model.catalogs[0]).toMatchObject({ state: 'ready', ready: true });
    expect(model.counts).toMatchObject({ ready: 1, failed: 0 });
  });

  it('counts a downloaded file that is not indexed as needing indexing: not missing, not ready', () => {
    const state = seeded({ [ids[0]]: { local_present: true, local_bytes: 5_000_000, row_count: 900, indexed: false } });
    const model = buildCatalogModel(state);
    expect(model.catalogs[0].state).toBe('downloaded');
    expect(model.counts).toMatchObject({ ready: 0, missing: 8, needsIndex: 1, waiting: 0 });
    // Resting on disk is not "waiting": nothing is running.
    expect(model.active).toBe(false);
    expect(model.needsIndexIds).toEqual([ids[0]]);
    expect(model.missingIds).not.toContain(ids[0]);
    expect(model.incompleteIds).toEqual(ids);
  });

  it('keeps an indexed database ready after its download was deleted, while the indexed rows are there', () => {
    const removed = { local_present: false, local_bytes: 0, row_count: 900, indexed: true, indexed_at: 1 };
    expect(buildCatalogModel(seeded({ [ids[0]]: removed })).catalogs[0]).toMatchObject({ state: 'ready', ready: true });
    const emptied = buildCatalogModel(seeded({ [ids[0]]: { ...removed, row_count: 0 } }));
    expect(emptied.catalogs[0].state).toBe('not_downloaded');
    expect(emptied.counts.missing).toBe(9);
  });

  it('shows presses the backend has not announced yet as waiting, not as missing', () => {
    const model = buildCatalogModel(seeded(), { waitingIds: [ids[0], ids[1]] });
    expect(model.counts.waiting).toBe(2);
    expect(model.active).toBe(true);
    expect(model.activity).toBe('2 waiting');
  });

  it('lists the files "Download N missing" fetches, N from the same count', () => {
    const model = buildCatalogModel(seeded(ready(ids[0], ids[1], ids[2])));
    expect(model.missingIds).toHaveLength(model.counts.missing);
    expect(model.missingIds).toEqual(ids.slice(3));
    expect(model.counts.requiredMissing).toBe(model.catalogs.filter((c) => !c.ready && c.required).length);
  });
});

describe('dbSNP merged and withdrawn are counted independently', () => {
  const merged = 'dbsnp_merged_json';
  const withdrawn = 'dbsnp_withdrawn_json';
  const stateWith = (m: boolean, w: boolean, rows = 1_000) =>
    seeded({
      [merged]: { local_present: true, local_bytes: 1, row_count: rows, indexed: m, indexed_at: m ? 1 : null },
      [withdrawn]: { local_present: true, local_bytes: 1, row_count: rows, indexed: w, indexed_at: w ? 1 : null },
    });

  it('counts each by its own indexed flag, whatever the shared table row count says', () => {
    for (const [m, w, expected] of [[true, true, 2], [true, false, 1], [false, true, 1], [false, false, 0]] as const) {
      const model = buildCatalogModel(stateWith(m, w));
      expect(model.counts.ready).toBe(expected);
      expect(model.catalogs.find((c) => c.id === merged)!.ready).toBe(m);
      expect(model.catalogs.find((c) => c.id === withdrawn)!.ready).toBe(w);
    }
  });

  it('says the group is partly done when only one of the two is ready, and names the missing one', () => {
    const model = buildCatalogModel(stateWith(true, false));
    expect(model.groups.find((g) => g.id === 'dbsnp')).toMatchObject({ state: 'partial', chip: 'Partly downloaded' });
    expect(model.needsIndexIds).toContain(withdrawn);
    expect(model.incompleteIds).not.toContain(merged);
  });

  it('shows them with independent stages while they run', () => {
    const state = applyAll(seeded(), [event(merged, 1, 'downloading'), event(withdrawn, 1, 'queued')]);
    const model = buildCatalogModel(state);
    expect(model.catalogs.find((c) => c.id === merged)!.state).toBe('downloading');
    expect(model.catalogs.find((c) => c.id === withdrawn)!.state).toBe('queued');
    expect(model.groups.find((g) => g.id === 'dbsnp')!.state).toBe('downloading');
  });
});

describe('group chips: worst state wins, and a group has no counter', () => {
  const chip = (state: InventoryState, groupId: string) => buildCatalogModel(state).groups.find((g) => g.id === groupId)!;

  it('derives the chip from its files', () => {
    expect(chip(seeded(), 'dbsnp').state).toBe('not_downloaded');
    expect(chip(seeded(ready('dbsnp_merged_json', 'dbsnp_withdrawn_json')), 'dbsnp').state).toBe('ready');
    expect(chip(applyAll(seeded(ready('dbsnp_merged_json')), [event('dbsnp_withdrawn_json', 1, 'failed', { error_kind: 'network' })]), 'dbsnp').state).toBe('failed');
    expect(chip(applyAll(seeded(ready('dbsnp_merged_json')), [event('dbsnp_withdrawn_json', 1, 'downloading')]), 'dbsnp').state).toBe('downloading');
    expect(chip(applyAll(seeded(), [event('dbsnp_merged_json', 1, 'indexing'), event('dbsnp_withdrawn_json', 1, 'downloading')]), 'dbsnp').state).toBe('indexing');
    expect(chip(applyAll(seeded(), [event('gwas_catalog', 1, 'cancelled', { error_kind: 'cancelled' })]), 'gwas')).toMatchObject({ state: 'cancelled', chip: 'Stopped' });
  });

  it('never puts a number in a group chip', () => {
    const state = applyAll(seeded(ready(ids[0])), [event(ids[2], 1, 'downloading'), event(ids[3], 1, 'queued'), event(ids[4], 1, 'failed', { error_kind: 'network' })]);
    for (const group of buildCatalogModel(state).groups) expect(group.chip).not.toMatch(/\d/);
  });

  const STATE_TO_ROW: Partial<Record<GroupState, DatabaseState>> = {
    ready: 'ready',
    not_downloaded: 'not_downloaded',
    queued: 'queued',
    downloading: 'downloading',
    retrying: 'retrying',
    indexing: 'indexing',
  };

  it('agrees with the sidebar row of the same group for the states a row can show', () => {
    const scenarios: Array<[string, InventoryState]> = [
      ['all missing', seeded()],
      ['all ready', seeded(Object.fromEntries(ids.map((id) => [id, { ...INSTALLED }])))],
      ['mixed run', applyAll(seeded(ready(ids[0])), [
        event(ids[1], 1, 'queued'), event(ids[2], 1, 'downloading'), event(ids[3], 1, 'retrying', { attempt: 1, max_attempts: 5, retry_in_secs: 4, error_kind: 'network' }),
        event(ids[5], 1, 'indexing'), event(ids[7], 1, 'downloading'), event(ids[8], 1, 'queued'),
      ])],
    ];
    for (const [name, state] of scenarios) {
      const model = buildCatalogModel(state);
      for (const group of model.groups) {
        const def = REFERENCE_DATABASES.find((db) => db.id === group.id)!;
        const live: Record<string, AssetLive> = {};
        for (const id of def.assets) {
          const stage = state.assets[id]?.stage as AssetStage | null;
          live[id] = { stage, syncing: stage === 'downloading' || stage === 'retrying' || stage === 'indexing', queued: stage === 'queued' };
        }
        const row = deriveDatabaseRow({
          def,
          assets: Object.fromEntries(def.assets.map((id) => [id, state.assets[id]])),
          live,
          statusFresh: true,
          deleting: false,
          lock: null,
          deleteLock: null,
        });
        const expected = STATE_TO_ROW[group.state];
        if (expected) expect(row.state, `${name}: ${group.id}`).toBe(expected);
      }
    }
  });
});

/** Every file in a state a person can reach, so the headline rules are checked across combinations, not examples. */
const FILE_CASES: Array<(id: string) => { over?: Record<string, unknown>; stage?: AssetStage; extra?: Record<string, unknown> }> = [
  () => ({}),
  () => ({ over: { ...INSTALLED } }),
  () => ({ over: { ...INSTALLED }, stage: 'ready' }),
  () => ({ stage: 'queued' }),
  () => ({ stage: 'downloading' }),
  () => ({ stage: 'retrying', extra: { attempt: 1, max_attempts: 5, retry_in_secs: 3, error_kind: 'network' } }),
  () => ({ stage: 'downloaded', extra: { local_present: true } }),
  () => ({ stage: 'indexing', extra: { local_present: true } }),
  () => ({ stage: 'failed', extra: { error_kind: 'network' } }),
  () => ({ stage: 'cancelled', extra: { error_kind: 'cancelled' } }),
  () => ({ over: { local_present: true, local_bytes: 9, row_count: 100, indexed: false } }),
];

function combination(seed: number): InventoryState {
  let n = seed;
  const over: Record<string, Record<string, unknown>> = {};
  const events: ReturnType<typeof event>[] = [];
  ids.forEach((id) => {
    const pick = FILE_CASES[n % FILE_CASES.length](id);
    n = Math.floor(n / FILE_CASES.length) + (n % 7) * 31 + 1;
    if (pick.over) over[id] = pick.over;
    if (pick.stage) events.push(event(id, 1, pick.stage, (pick.extra ?? {}) as never));
  });
  return applyAll(seeded(over as never), events);
}

function* combinations(count: number) {
  for (let i = 0; i < count; i += 1) yield { seed: i * 2654435761 % 4294967296, state: combination(i * 2654435761 % 4294967296) };
}

describe('the headline is consistent everywhere, for every state combination', () => {
  it('always has 9 as its denominator, and ready never exceeds it', () => {
    for (const { state, seed } of combinations(600)) {
      const model = buildCatalogModel(state);
      expect(model.counts.total, String(seed)).toBe(9);
      expect(model.headline, String(seed)).toMatch(/^\d of 9 databases ready$/);
      // A file being indexed right now is in neither count.
      expect(model.counts.ready + model.counts.missing + model.counts.needsIndex, String(seed)).toBeLessThanOrEqual(9);
      expect(model.incompleteIds, String(seed)).toHaveLength(9 - model.counts.ready);
      expect(model.needsIndexIds, String(seed)).toHaveLength(model.counts.needsIndex);
      expect(model.headline).toBe(`${model.counts.ready} of 9 databases ready`);
      expect(model.catalogs).toHaveLength(9);
      expect(model.activity).not.toMatch(/\bof\b/);
      expect(model.missingIds).toHaveLength(model.counts.missing);
    }
  });

  it('puts the same headline on the welcome card, the activity strip, the data status card and the summary line', () => {
    for (const { state, seed } of combinations(300)) {
      const model = buildCatalogModel(state);
      const card = welcomeCatalogCard(state, { now: 0, catalog: model });
      const parallel = summarizeParallel(state, model);
      const activity = buildActivity({ rows: [], parallel, catalog: model, plan: startPlan('download', ids), deleting: null, finishing: null });
      const status = buildDataStatus({
        app: { status: 'idle', currentVersion: '1', availableVersion: null, error: null },
        packs: { checking: false, check: null, error: null, matchesApp: true, editedCount: 0 },
        databases: { checking: false, status: check(ids.map((id) => asset(id, { ...INSTALLED }))), error: null, missingCount: model.counts.missing, catalogHeadline: model.headline },
        assembly: { known: true, present: true, updateAvailable: false, downloading: false },
      } as never);
      const databases = status.rows.find((row) => row.id === 'databases')!;
      expect(model.summary.startsWith(model.headline), String(seed)).toBe(true);
      expect(card.headline.startsWith(model.headline), `${seed} welcome: ${card.headline}`).toBe(true);
      expect(activity.headline, `${seed} activity`).toBe(`Downloading · ${model.headline}`);
      if (model.counts.missing > 0) expect(databases.headline.startsWith(model.headline), `${seed} status: ${databases.headline}`).toBe(true);
      // The welcome button text and the sidebar button label use the same N.
      expect(card.catalog.counts.missing).toBe(model.counts.missing);
    }
  });

  it('does not change shape or denominator when run activity starts, progresses and finishes', () => {
    let state = seeded(ready(ids[0], ids[1], ids[2], ids[3]));
    const before = buildCatalogModel(state);
    expect(before.headline).toBe('4 of 9 databases ready');
    expect(before.activity).toBe('');
    const steps: Array<ReturnType<typeof event>> = [
      event(ids[4], 1, 'queued'), event(ids[5], 1, 'queued'), event(ids[6], 1, 'queued'), event(ids[7], 1, 'queued'), event(ids[8], 1, 'queued'),
      event(ids[4], 2, 'downloading'), event(ids[5], 2, 'downloading'), event(ids[6], 2, 'downloading'),
      event(ids[4], 3, 'downloaded', { local_present: true }), event(ids[4], 4, 'indexing', { local_present: true }),
    ];
    for (const step of steps) {
      state = applyAssetState(state, step, 10);
      const model = buildCatalogModel(state);
      // While files are being fetched and indexed the same headline stays; only the activity phrase moves.
      expect(model.headline).toBe('4 of 9 databases ready');
      expect(model.counts.total).toBe(9);
      expect(model.active).toBe(true);
      expect(model.activity).not.toBe('');
    }
    const mid = buildCatalogModel(state);
    expect(mid.activity).toBe('2 downloading · 1 indexing · 2 waiting');
    // A file becoming ready moves only the number.
    state = applyAssetState(state, event(ids[4], 5, 'ready'), 11);
    expect(buildCatalogModel(state).headline).toBe('5 of 9 databases ready');
    for (const id of ids.slice(5)) state = applyAssetState(state, event(id, 6, 'ready'), 12);
    const done = buildCatalogModel(state);
    expect(done).toMatchObject({ headline: '9 of 9 databases ready', activity: '', active: false, tone: 'ok' });
  });

  it('activityPhrase is the only place the activity wording lives', () => {
    expect(activityPhrase({ downloading: 3, retrying: 0, indexing: 1, waiting: 2, failed: 0, cancelled: 0 })).toBe('3 downloading · 1 indexing · 2 waiting');
  });
});

describe('the combination generator really spans the states', () => {
  it('reaches every file state and every group state across the sample', () => {
    const fileStates = new Set<string>();
    const groupStates = new Set<string>();
    for (const { state } of combinations(600)) {
      const model = buildCatalogModel(state);
      model.catalogs.forEach((c) => fileStates.add(c.state));
      model.groups.forEach((g) => groupStates.add(g.state));
    }
    for (const wanted of ['not_downloaded', 'queued', 'downloading', 'retrying', 'downloaded', 'indexing', 'ready', 'failed', 'cancelled']) {
      expect(fileStates.has(wanted), wanted).toBe(true);
    }
    expect(groupStates.has('partial')).toBe(true);
  });
});
