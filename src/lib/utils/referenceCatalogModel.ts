// ./src/lib/utils/referenceCatalogModel.ts
/*
Purpose: THE one catalog model. Every surface that tells a person how many reference files are ready (the welcome
"Step 2" card, the sidebar header, rows and Download button, the activity strip, the report page strip, the data
status card) renders from `buildCatalogModel` and computes nothing itself. Before this module four counters competed
(9 files on the welcome card, 4 "primary" files in the sidebar, 7 grouped databases in the summary, and the plan of
one run); now there is one denominator and one headline.

The model covers exactly the nine downloadable reference files (`REFERENCE_CATALOG_IDS`). It is the only place that
decides:
  - the ONE state of each file (not_downloaded, queued, downloading, retrying, downloaded, indexing, ready,
    update_available, failed, cancelled),
  - the counts (ready, downloading, indexing, waiting, failed, missing, updates),
  - the headline "N of 9 databases ready". The denominator is always 9. While a run is active the headline does not change
    shape: a second phrase says what is happening ("3 downloading · 1 indexing · 2 waiting"), never another "N of M",
  - the chip of each of the seven visual groups. A group has NO counter; its chip is the worst state among its files.

Outside the nine, on purpose:
  - The coordinate map (liftover chain) is the separate Step 1 gate. It is never counted here.
  - The optional gnomAD indexes live in their own optional section and are never counted here.
dbSNP merged and withdrawn are two files in one group and are counted independently (each by its own `indexed`
flag, never by a shared table's row count).

"Ready" is strict: the file is installed AND its own import is recorded (`isAssetReady`). A ready file whose update is
being fetched is still ready; its state shows what is happening now.
A file that is not ready counts in exactly one place: `missing` (nothing on this computer) or `needsIndex` (on disk,
waiting for someone to index it). A downloaded file is never called missing.

Pure: no DOM, no Tauri, no timers. Nothing here reads DNA, genotypes or profile data.
*/

import { isPrimaryCatalogId, REFERENCE_CATALOG_IDS } from './primaryCatalogs';
import { effectiveStage, isActiveStage, isAssetReady, type InventoryState } from './referenceInventoryReducer';

/** The denominator. Fixed: the number of files in the catalog, whatever is running. */
export const CATALOG_TOTAL = REFERENCE_CATALOG_IDS.length;

export type CatalogState =
  | 'not_downloaded'
  | 'queued'
  | 'downloading'
  | 'retrying'
  | 'downloaded'
  | 'indexing'
  | 'ready'
  | 'update_available'
  | 'failed'
  | 'cancelled';

/** A group chip is a file state, or "partial" when some files of the group are ready and others are not downloaded. */
export type GroupState = CatalogState | 'partial';

export type CatalogTone = 'ok' | 'busy' | 'update' | 'attention' | 'idle';

export const CATALOG_STATE_CHIP: Record<GroupState, { label: string; tone: CatalogTone }> = {
  not_downloaded: { label: 'Not downloaded', tone: 'idle' },
  queued: { label: 'Waiting', tone: 'busy' },
  downloading: { label: 'Downloading', tone: 'busy' },
  retrying: { label: 'Reconnecting…', tone: 'busy' },
  downloaded: { label: 'Downloaded', tone: 'busy' },
  indexing: { label: 'Indexing', tone: 'busy' },
  ready: { label: 'Ready', tone: 'ok' },
  update_available: { label: 'Update available', tone: 'update' },
  failed: { label: 'Needs attention', tone: 'attention' },
  cancelled: { label: 'Stopped', tone: 'attention' },
  partial: { label: 'Partly downloaded', tone: 'attention' },
};

interface CatalogDef {
  id: string;
  /** Plain name shown first. */
  name: string;
  /** The technical name, shown as support text. */
  technical: string;
  groupId: string;
}

interface GroupDef {
  id: string;
  label: string;
  technical: string;
}

/** The seven visual groups, in the order the sidebar lists them. Same ids as the backend's database ids. */
export const CATALOG_GROUPS: readonly GroupDef[] = [
  { id: 'clinvar', label: 'Disease-linked variants', technical: 'ClinVar' },
  { id: 'clinvar_submissions', label: 'Condition details', technical: 'ClinVar submissions' },
  { id: 'gwas', label: 'Trait studies', technical: 'GWAS Catalog' },
  { id: 'clinpgx', label: 'Medicine and gene links', technical: 'PharmGKB' },
  { id: 'clingen', label: 'Gene proof ratings', technical: 'ClinGen' },
  { id: 'mane', label: 'Gene map', technical: 'MANE Select' },
  { id: 'dbsnp', label: 'Old and new variant IDs', technical: 'dbSNP' },
];

/** The nine files, grouped in sidebar order. */
const CATALOG_DEFS: readonly CatalogDef[] = [
  { id: 'clinvar_variant_summary', name: 'Disease-linked variants', technical: 'ClinVar', groupId: 'clinvar' },
  { id: 'clinvar_submission_summary', name: 'Condition details', technical: 'ClinVar submissions', groupId: 'clinvar_submissions' },
  { id: 'gwas_catalog', name: 'Trait studies', technical: 'GWAS Catalog', groupId: 'gwas' },
  { id: 'pharmgkb_clinical_variants', name: 'Medicine and variant links', technical: 'PharmGKB clinical variants', groupId: 'clinpgx' },
  { id: 'pharmgkb_genes', name: 'Medicine gene list', technical: 'PharmGKB genes', groupId: 'clinpgx' },
  { id: 'clingen_gene_validity', name: 'Gene proof ratings', technical: 'ClinGen', groupId: 'clingen' },
  { id: 'mane_select_summary', name: 'Gene map', technical: 'MANE Select', groupId: 'mane' },
  { id: 'dbsnp_merged_json', name: 'Variant IDs that moved', technical: 'dbSNP merged', groupId: 'dbsnp' },
  { id: 'dbsnp_withdrawn_json', name: 'Variant IDs that were withdrawn', technical: 'dbSNP withdrawn', groupId: 'dbsnp' },
];

/** The nine ids in model order (a permutation of `REFERENCE_CATALOG_IDS`). */
export const CATALOG_IDS: readonly string[] = CATALOG_DEFS.map((def) => def.id);

export interface CatalogEntry {
  id: string;
  /** Plain friendly name. */
  name: string;
  /** Technical name as support text. */
  technical: string;
  groupId: string;
  groupLabel: string;
  /** Reports need this file (`PRIMARY_CATALOG_IDS`); false means it adds detail but is optional. */
  required: boolean;
  state: CatalogState;
  /** The backend is working on this file right now (a stage in the current run), as opposed to resting on disk. */
  working: boolean;
  /** Strict: installed and its own import recorded. */
  ready: boolean;
  /** On disk, not indexed, and nothing is working on it. */
  needsIndex: boolean;
  /** A newer version exists (only after a remote check answered). */
  updateAvailable: boolean;
}

export interface GroupEntry {
  id: string;
  label: string;
  technical: string;
  /** Worst state among its files. No counter on purpose. */
  state: GroupState;
  chip: string;
  tone: CatalogTone;
  catalogIds: string[];
}

export interface CatalogCountsModel {
  /** Always 9. */
  total: number;
  /** Strict ready, update flag or not, update in flight or not. */
  ready: number;
  downloading: number;
  /** Of `downloading`, how many are reconnecting after a dropped connection. */
  retrying: number;
  indexing: number;
  /** Queued, or downloaded and waiting for its turn to be indexed. */
  waiting: number;
  failed: number;
  cancelled: number;
  /** Not ready and not on this computer (including one being fetched right now). "Download N missing". */
  missing: number;
  /** Downloaded, not indexed, and nothing is working on it. "Index N downloaded". */
  needsIndex: number;
  /** Of `missing`, how many are required for reports. */
  requiredMissing: number;
  /** Ready files with a newer version. */
  updates: number;
}

export interface CatalogModel {
  catalogs: CatalogEntry[];
  groups: GroupEntry[];
  counts: CatalogCountsModel;
  /** The `missing` files in model order. */
  missingIds: string[];
  /** The `needsIndex` files in model order; indexing them downloads nothing. */
  needsIndexIds: string[];
  /** Every not-ready file in model order: what one "get everything" run works through. */
  incompleteIds: string[];
  /** Ready files with a newer version, in model order. */
  updateIds: string[];
  /** The ONE headline: "4 of 9 databases ready". While the inventory is unread: "Checking what is on this computer…". */
  headline: string;
  /** What is happening, never another "N of M": "3 downloading · 1 indexing · 2 waiting". '' when nothing is. */
  activity: string;
  /** Headline and activity on one line. */
  summary: string;
  /** Files are being downloaded, reconnected, indexed or are waiting. */
  active: boolean;
  /** The local inventory has not been read yet. */
  unknown: boolean;
  tone: CatalogTone;
}

export interface CatalogModelOptions {
  /** Files a press has queued that the backend has not announced yet (shown as waiting, not as missing). */
  waitingIds?: Iterable<string>;
}

const GROUP_PRIORITY: GroupState[] = [
  'indexing',
  'downloading',
  'retrying',
  'queued',
  'downloaded',
  'failed',
  'partial',
  'cancelled',
  'not_downloaded',
  'update_available',
  'ready',
];

function fileState(state: InventoryState, id: string, waiting: ReadonlySet<string>): { state: CatalogState; working: boolean; ready: boolean; updateAvailable: boolean } {
  const asset = state.assets[id];
  const ready = isAssetReady(asset);
  const updateAvailable = Boolean(ready && state.remote.fresh && asset?.update_available);
  const stage = asset ? effectiveStage(state, id) : null;
  if (stage && isActiveStage(stage)) {
    const mapped: CatalogState =
      stage === 'checking' ? 'downloading' : (stage as 'queued' | 'downloading' | 'retrying' | 'downloaded' | 'indexing');
    return { state: mapped, working: true, ready, updateAvailable };
  }
  if (ready) return { state: updateAvailable ? 'update_available' : 'ready', working: false, ready, updateAvailable };
  if (stage === 'failed') return { state: 'failed', working: false, ready, updateAvailable };
  if (stage === 'cancelled') return { state: 'cancelled', working: false, ready, updateAvailable };
  if (waiting.has(id)) return { state: 'queued', working: true, ready, updateAvailable };
  if (asset?.local_present) return { state: 'downloaded', working: false, ready, updateAvailable };
  return { state: 'not_downloaded', working: false, ready, updateAvailable };
}

function groupState(children: readonly CatalogEntry[]): GroupState {
  const states = children.map((child) => child.state);
  const someReady = children.some((child) => child.ready);
  const someMissing = children.some((child) => !child.ready);
  // Some files ready and the others simply not here yet: say so instead of "Not downloaded".
  if (someReady && someMissing && states.every((s) => s === 'ready' || s === 'update_available' || s === 'not_downloaded' || s === 'downloaded')) {
    return 'partial';
  }
  for (const candidate of GROUP_PRIORITY) {
    if (candidate === 'partial') continue;
    if (states.includes(candidate as CatalogState)) return candidate;
  }
  return 'ready';
}

/** "3 downloading · 1 reconnecting · 1 indexing · 2 waiting · 1 needs another try · 1 stopped". Zero parts are left out. */
export function activityPhrase(counts: Pick<CatalogCountsModel, 'downloading' | 'retrying' | 'indexing' | 'waiting' | 'failed' | 'cancelled'>): string {
  const plain = counts.downloading - counts.retrying;
  const part = (count: number, text: string) => (count > 0 ? text : '');
  return [
    part(plain, `${plain} downloading`),
    part(counts.retrying, `${counts.retrying} reconnecting`),
    part(counts.indexing, `${counts.indexing} indexing`),
    part(counts.waiting, `${counts.waiting} waiting`),
    part(counts.failed, `${counts.failed} need${counts.failed === 1 ? 's' : ''} another try`),
    part(counts.cancelled, `${counts.cancelled} stopped`),
  ].filter(Boolean).join(' · ');
}

/** The one headline. Same text on every surface. */
export function catalogHeadline(ready: number): string {
  return `${ready} of ${CATALOG_TOTAL} databases ready`;
}

export const CATALOG_UNKNOWN_HEADLINE = 'Checking what is on this computer…';

export function buildCatalogModel(state: InventoryState, options: CatalogModelOptions = {}): CatalogModel {
  const waiting = new Set(options.waitingIds ?? []);
  const groupLabel = new Map(CATALOG_GROUPS.map((group) => [group.id, group.label]));
  const catalogs: CatalogEntry[] = CATALOG_DEFS.map((def) => {
    const file = fileState(state, def.id, waiting);
    return {
      id: def.id,
      name: def.name,
      technical: def.technical,
      groupId: def.groupId,
      groupLabel: groupLabel.get(def.groupId) ?? def.groupId,
      required: isPrimaryCatalogId(def.id),
      ...file,
      needsIndex: !file.ready && !file.working && Boolean(state.assets[def.id]?.local_present),
    };
  });

  const unknown = !state.seeded || catalogs.every((entry) => !state.assets[entry.id]);
  const counts: CatalogCountsModel = {
    total: CATALOG_TOTAL,
    ready: 0,
    downloading: 0,
    retrying: 0,
    indexing: 0,
    waiting: 0,
    failed: 0,
    cancelled: 0,
    missing: 0,
    needsIndex: 0,
    requiredMissing: 0,
    updates: 0,
  };
  for (const entry of catalogs) {
    if (entry.ready) counts.ready += 1;
    else if (entry.needsIndex) counts.needsIndex += 1;
    else if (!state.assets[entry.id]?.local_present) {
      counts.missing += 1;
      if (entry.required) counts.requiredMissing += 1;
    }
    if (entry.updateAvailable) counts.updates += 1;
    switch (entry.state) {
      case 'downloading': counts.downloading += 1; break;
      case 'retrying': counts.downloading += 1; counts.retrying += 1; break;
      case 'indexing': counts.indexing += 1; break;
      case 'queued': counts.waiting += 1; break;
      case 'downloaded': if (entry.working) counts.waiting += 1; break;
      case 'failed': counts.failed += 1; break;
      case 'cancelled': counts.cancelled += 1; break;
      default: break;
    }
  }

  const groups: GroupEntry[] = CATALOG_GROUPS.map((group) => {
    const children = catalogs.filter((entry) => entry.groupId === group.id);
    const worst = groupState(children);
    const chip = CATALOG_STATE_CHIP[worst];
    return { id: group.id, label: group.label, technical: group.technical, state: worst, chip: chip.label, tone: chip.tone, catalogIds: children.map((c) => c.id) };
  });

  const active = counts.downloading + counts.indexing + counts.waiting > 0;
  const activity = unknown ? '' : activityPhrase(counts);
  const headline = unknown ? CATALOG_UNKNOWN_HEADLINE : catalogHeadline(counts.ready);
  let tone: CatalogTone;
  if (unknown) tone = 'idle';
  else if (active) tone = 'busy';
  else if (counts.missing > 0 || counts.needsIndex > 0) tone = 'attention';
  else if (counts.updates > 0) tone = 'update';
  else tone = 'ok';

  return {
    catalogs,
    groups,
    counts,
    missingIds: unknown ? [] : catalogs.filter((entry) => !entry.ready && !state.assets[entry.id]?.local_present).map((entry) => entry.id),
    needsIndexIds: unknown ? [] : catalogs.filter((entry) => entry.needsIndex).map((entry) => entry.id),
    incompleteIds: unknown ? [] : catalogs.filter((entry) => !entry.ready).map((entry) => entry.id),
    updateIds: catalogs.filter((entry) => entry.updateAvailable).map((entry) => entry.id),
    headline,
    activity,
    summary: activity ? `${headline} · ${activity}` : headline,
    active,
    unknown,
    tone,
  };
}
