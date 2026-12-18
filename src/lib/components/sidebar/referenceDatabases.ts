// ./src/lib/components/sidebar/referenceDatabases.ts
/*
Purpose: Pure state model for the sidebar's "Reference databases" section. One row per downloadable database
(the same seven groups Settings > Storage and the backend maintenance commands use), each reduced to one plain state
(Not downloaded / Downloading / Indexing / Ready / Update available / Needs attention ...), its size, a source and
version line, live progress, a plain error, and which actions are allowed right now.
Why pure: Sidebar.svelte owns the event listeners and the sync functions; everything a person reads here is derived in
one place so each state, each lock reason and each number format can be unit-tested.
Honesty rules (AGENTS.md): speed and time left come from `updateDownloadProgress` (resumed bytes excluded); an
unknown total never gets a percentage or time left; a row-index import shows only the percent the backend reported
(0% with no rows processed is "not measured yet", not progress).
Nothing here reads DNA, genotypes or profile data.
*/

import type { OfflineAssetStatus, OfflineUpdateCheck } from '../../types/research';
import { formatTransferSize, type DownloadProgressSample } from '../../utils/offlineDownloadProgress';
import { REFERENCE_CATALOG_IDS } from '../../utils/primaryCatalogs';

export interface ReferenceDatabaseDef {
  /** Backend database id (`delete_offline_database`). */
  id: string;
  /** Plain name shown first. */
  label: string;
  /** The technical name, kept as support. */
  technical: string;
  /** One plain sentence: what it adds to the report. */
  plain: string;
  /** Asset ids (files) that make up this database. */
  assets: readonly string[];
}

export const REFERENCE_DATABASES: readonly ReferenceDatabaseDef[] = [
  {
    id: 'clinvar',
    label: 'Disease-linked variants',
    technical: 'ClinVar',
    plain: 'Helps match your DNA to spots that labs and doctors have linked to health conditions.',
    assets: ['clinvar_variant_summary'],
  },
  {
    id: 'clinvar_submissions',
    label: 'Condition details',
    technical: 'ClinVar submissions',
    plain: 'Adds the notes behind each ClinVar result, so a condition match can be checked.',
    assets: ['clinvar_submission_summary'],
  },
  {
    id: 'gwas',
    label: 'Trait studies',
    technical: 'GWAS Catalog',
    plain: 'Links common DNA spots to traits and conditions found in large studies.',
    assets: ['gwas_catalog'],
  },
  {
    id: 'clinpgx',
    label: 'Medicine and gene links',
    technical: 'PharmGKB',
    plain: 'Shows how some genes may change the way your body handles certain medicines.',
    assets: ['pharmgkb_clinical_variants', 'pharmgkb_genes'],
  },
  {
    id: 'clingen',
    label: 'Gene proof ratings',
    technical: 'ClinGen',
    plain: 'Rates how strong the proof is that a gene is linked to a condition.',
    assets: ['clingen_gene_validity'],
  },
  {
    id: 'mane',
    label: 'Gene map',
    technical: 'MANE Select',
    plain: 'Picks the main version of each gene so names and positions line up.',
    assets: ['mane_select_summary'],
  },
  {
    id: 'dbsnp',
    label: 'Old and new variant IDs',
    technical: 'dbSNP',
    plain: 'Matches older rsID numbers to current ones so a result is not missed.',
    assets: ['dbsnp_merged_json', 'dbsnp_withdrawn_json'],
  },
];

/** Every asset a database row covers, in catalog order; guards the table against drifting from the catalog list. */
export function allReferenceAssetIds(): string[] {
  return REFERENCE_DATABASES.flatMap((db) => [...db.assets]);
}

export function isCatalogCovered(): boolean {
  const covered = new Set(allReferenceAssetIds());
  return REFERENCE_CATALOG_IDS.every((id) => covered.has(id));
}

export type DatabaseState =
  | 'checking'
  | 'not_downloaded'
  | 'partial'
  | 'queued'
  | 'downloading'
  | 'indexing'
  | 'deleting'
  | 'ready'
  | 'update_available'
  | 'needs_attention';

export type DatabaseTone = 'ok' | 'busy' | 'update' | 'attention' | 'idle';

export const STATE_CHIP: Record<DatabaseState, { label: string; tone: DatabaseTone }> = {
  checking: { label: 'Checking…', tone: 'busy' },
  not_downloaded: { label: 'Not downloaded', tone: 'idle' },
  partial: { label: 'Partly downloaded', tone: 'attention' },
  queued: { label: 'Waiting', tone: 'busy' },
  downloading: { label: 'Downloading', tone: 'busy' },
  indexing: { label: 'Indexing', tone: 'busy' },
  deleting: { label: 'Removing', tone: 'busy' },
  ready: { label: 'Ready', tone: 'ok' },
  update_available: { label: 'Update available', tone: 'update' },
  needs_attention: { label: 'Needs attention', tone: 'attention' },
};

export const BUSY_STATES: readonly DatabaseState[] = ['queued', 'downloading', 'indexing', 'deleting'];

export function isBusyState(state: DatabaseState): boolean {
  return BUSY_STATES.includes(state);
}

/** Why a row's buttons are off right now, in plain words. */
export type ActionLock = 'no_runtime' | 'sweep' | 'checking' | 'status_unknown' | 'busy';

export const LOCK_REASON: Record<ActionLock, string> = {
  no_runtime: 'Open the desktop app to manage databases.',
  sweep: 'Paused while a research sweep is running.',
  checking: 'Wait for the update check to finish.',
  status_unknown: 'Still checking what is on this computer.',
  busy: 'Another download or removal is running. Try again when it finishes.',
};

export interface ErrorText {
  /** Plain explanation and next step. */
  message: string;
  /** Original text for a "Details" disclosure. */
  detail: string;
}

/** Live facts about one file while something is running. All fields optional. */
export interface AssetLive {
  /** A sync of this file is running now (single, bulk or automatic). */
  syncing?: boolean;
  /** It is in the current run's list but has not started. */
  queued?: boolean;
  /** It finished earlier in this run and installed; the saved status has not been refreshed yet. */
  finished?: boolean;
  /** Backend phase for this file, e.g. `check`, `download`, `import`, `prepare`. */
  phase?: string | null;
  download?: DownloadProgressSample | null;
  indexing?: {
    percent?: number | null;
    rowsProcessed: number;
    rowsPerSecond?: number | null;
    etaSeconds?: number | null;
    message?: string;
  } | null;
  error?: ErrorText | null;
}

export type ProgressStage = 'queued' | 'waiting' | 'download' | 'indexing' | 'removing';

export interface RowProgress {
  stage: ProgressStage;
  /** Which file of a multi-file database this is about; null for single-file databases. */
  fileLabel: string | null;
  /** 0-100, or null when the size is not known (never invented). */
  percent: number | null;
  primary: string;
  secondary: string;
}

export interface RowAction {
  id: 'download' | 'update' | 'retry' | 'index' | 'delete' | 'stop';
  label: string;
  emphasis: 'primary' | 'secondary' | 'subtle';
  enabled: boolean;
  disabledReason: string | null;
}

export interface DatabaseRowView {
  id: string;
  label: string;
  technical: string;
  plain: string;
  state: DatabaseState;
  chip: string;
  tone: DatabaseTone;
  fileCount: number;
  /** Files with nothing on disk, or on disk but not indexed. */
  assetsToFetch: string[];
  /** Files with a newer remote version. */
  assetsToUpdate: string[];
  hasLocalData: boolean;
  sizeText: string;
  /** Source, version and last-updated, joined; empty when none is known. */
  metaText: string;
  /** One extra plain sentence about the state; empty when there is nothing to add. */
  note: string;
  progress: RowProgress | null;
  error: ErrorText | null;
  actions: RowAction[];
}

export interface DeriveOptions {
  statusFresh: boolean;
  deleting: boolean;
  lock: ActionLock | null;
  /** Deleting needs the data files to be idle, so it has its own lock. */
  deleteLock: ActionLock | null;
  locale?: string;
  timeZone?: string;
}

export interface DeriveInput extends DeriveOptions {
  def: ReferenceDatabaseDef;
  assets: Readonly<Record<string, OfflineAssetStatus | undefined>>;
  live: Readonly<Record<string, AssetLive | undefined>>;
}

// ---- formatting ---------------------------------------------------------------------------------------------

export function formatSpeed(bytesPerSecond: number | null | undefined): string {
  if (bytesPerSecond == null || !Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return 'Measuring speed…';
  if (bytesPerSecond >= 1_000_000) return `${(bytesPerSecond / 1_000_000).toFixed(1)} MB/s`;
  return `${Math.max(1, Math.round(bytesPerSecond / 1000))} kB/s`;
}

/** "about 2 min left"; null input means the time is not known yet (never a made-up number). */
export function formatTimeLeft(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 10) return 'a few seconds left';
  if (seconds < 60) return `about ${Math.round(seconds)} seconds left`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `about ${minutes} min left`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `about ${hours} h left` : `about ${hours} h ${rest} min left`;
}

export function formatShortDate(seconds: number | null | undefined, locale?: string, timeZone?: string): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return '';
  const ms = seconds > 1e12 ? seconds : seconds * 1000;
  try {
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function sourceHost(url: string | null | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function isPresent(asset: OfflineAssetStatus | undefined): asset is OfflineAssetStatus {
  return Boolean(asset?.local_present);
}

function needsIndex(asset: OfflineAssetStatus): boolean {
  return asset.local_present && asset.row_count <= 0;
}

function remoteSize(asset: OfflineAssetStatus | undefined): string | null {
  if (!asset) return null;
  if (asset.remote_content_length && asset.remote_content_length > 0) return formatTransferSize(asset.remote_content_length);
  // The manifest text may already carry a "~"; the caller adds "about".
  return asset.display_size?.replace(/^~\s*/, '').trim() || null;
}

// ---- errors -------------------------------------------------------------------------------------------------

/** Turn a raw download or import failure into one plain sentence plus what to do. Pure; keeps the raw text for Details. */
export function explainSyncError(raw: unknown): ErrorText {
  const detail = (typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw))
    .replace(/\?[^\s)'"]*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
  const text = detail.toLowerCase();
  const keeps = 'What you already have still works.';
  if (/no space|disk full|enospc|not enough space|out of space/.test(text)) {
    return { message: `There is not enough free disk space. Free some space, then try again. ${keeps}`, detail };
  }
  if (/cancel/.test(text)) {
    return { message: `This was stopped. You can start it again; a partly saved download picks up where it left off. ${keeps}`, detail };
  }
  if (/timed out|timeout|deadline/.test(text)) {
    return { message: `The server took too long to answer. Try again in a moment. ${keeps}`, detail };
  }
  if (/error sending request|eai_again|enotfound|econnrefused|econnreset|dns|network|offline|unreachable|connection|tls|ssl|certificate|could not reach/.test(text)) {
    return { message: `Could not reach the download server. Check your internet connection, then try again. ${keeps}`, detail };
  }
  if (/checksum|sha-?256|hash|corrupt|validation|invalid|does not match/.test(text)) {
    return { message: `The downloaded file did not pass its check, so it was not used. Try again. ${keeps}`, detail };
  }
  if (/busy|in progress|already running|locked/.test(text)) {
    return { message: `Another download or import was running. Try again when it finishes. ${keeps}`, detail };
  }
  return { message: `This did not finish. Try again; if it keeps happening, open Details. ${keeps}`, detail };
}

// ---- derivation ---------------------------------------------------------------------------------------------

type AssetPhase = 'unknown' | 'missing' | 'unindexed' | 'update' | 'ready' | 'queued' | 'waiting' | 'downloading' | 'indexing';

function assetPhase(asset: OfflineAssetStatus | undefined, live: AssetLive | undefined, statusFresh: boolean): AssetPhase {
  if (live?.syncing) {
    if (live.indexing || live.phase === 'import') return 'indexing';
    if (live.download) return 'downloading';
    return 'waiting';
  }
  if (live?.queued) return 'queued';
  if (live?.finished) return 'ready';
  if (!asset) return 'unknown';
  if (!asset.local_present) return 'missing';
  if (asset.row_count <= 0) return 'unindexed';
  if (statusFresh && asset.update_available) return 'update';
  return 'ready';
}

function combineState(phases: AssetPhase[], hasError: boolean, deleting: boolean): DatabaseState {
  if (deleting) return 'deleting';
  if (phases.includes('indexing')) return 'indexing';
  if (phases.includes('downloading') || phases.includes('waiting')) return 'downloading';
  if (phases.includes('queued')) return 'queued';
  if (hasError) return 'needs_attention';
  if (phases.every((p) => p === 'unknown')) return 'checking';
  if (phases.every((p) => p === 'missing' || p === 'unknown')) return 'not_downloaded';
  if (phases.includes('missing')) return 'partial';
  if (phases.includes('unindexed')) return 'needs_attention';
  if (phases.includes('update')) return 'update_available';
  return 'ready';
}

function progressFor(def: ReferenceDatabaseDef, state: DatabaseState, live: Readonly<Record<string, AssetLive | undefined>>, assets: DeriveInput['assets']): RowProgress | null {
  if (state === 'deleting') {
    return { stage: 'removing', fileLabel: null, percent: null, primary: 'Removing files…', secondary: 'Your DNA profiles and reports are not touched.' };
  }
  if (state === 'queued') {
    return { stage: 'queued', fileLabel: null, percent: null, primary: 'Waiting for its turn', secondary: 'It starts when the one before it finishes.' };
  }
  if (state !== 'downloading' && state !== 'indexing') return null;
  // Prefer indexing, then a measured download, then the quiet "connecting" state.
  const order = def.assets.filter((id) => live[id]?.syncing);
  const pick = order.find((id) => live[id]?.indexing || live[id]?.phase === 'import')
    ?? order.find((id) => live[id]?.download)
    ?? order[0];
  if (!pick) return null;
  const entry = live[pick];
  const fileLabel = def.assets.length > 1 ? (assets[pick]?.label || null) : null;
  if (entry?.indexing || entry?.phase === 'import') {
    const idx = entry.indexing;
    const reported = idx?.percent;
    const rows = idx?.rowsProcessed ?? 0;
    // The backend reports 0% before it has measured anything; that is "not known yet", not progress.
    const percent = typeof reported === 'number' && Number.isFinite(reported) && !(reported === 0 && rows === 0)
      ? Math.max(0, Math.min(100, Math.round(reported)))
      : null;
    const left = formatTimeLeft(idx?.etaSeconds ?? null);
    return {
      stage: 'indexing',
      fileLabel,
      percent,
      primary: rows > 0 ? `${rows.toLocaleString('en-US')} records sorted` : 'Getting ready to sort the file…',
      secondary: left ?? 'Sorting the file so reports can search it quickly.',
    };
  }
  const sample = entry?.download;
  if (sample) {
    const finished = sample.totalBytes > 0 && sample.bytesDone >= sample.totalBytes;
    const sizeLine = sample.totalBytes > 0
      ? `${formatTransferSize(sample.bytesDone)} of ${formatTransferSize(sample.totalBytes)}`
      : `${formatTransferSize(sample.bytesDone)} received`;
    const left = formatTimeLeft(sample.etaSeconds);
    const secondary = finished
      ? 'Download finished. Checking the file…'
      : `${formatSpeed(sample.speedBytesPerSecond)} · ${left ?? (sample.totalBytes > 0 ? 'working out the time left…' : 'total size not reported')}`;
    return {
      stage: 'download',
      fileLabel,
      percent: sample.totalBytes > 0 && sample.percent >= 0 ? sample.percent : null,
      primary: sizeLine,
      secondary,
    };
  }
  return {
    stage: 'waiting',
    fileLabel,
    percent: null,
    primary: 'Connecting to the source…',
    secondary: 'Checking for a partly saved download so it can pick up where it left off.',
  };
}

function sizeTextFor(state: DatabaseState, present: OfflineAssetStatus[], missing: Array<OfflineAssetStatus | undefined>, updating: OfflineAssetStatus[]): string {
  const localBytes = present.reduce((sum, asset) => sum + Math.max(0, asset.local_bytes), 0);
  if (present.length > 0 && localBytes > 0) {
    const onDisk = `${formatTransferSize(localBytes)} on disk`;
    if (state === 'update_available') {
      const sizes = updating.map(remoteSize).filter((s): s is string => Boolean(s));
      return sizes.length > 0 ? `${onDisk} · update about ${sizes.join(' + ')}` : onDisk;
    }
    return onDisk;
  }
  const lengths = missing.map((asset) => asset?.remote_content_length ?? 0);
  if (lengths.length > 0 && lengths.every((n) => n > 0)) {
    return `Download size: about ${formatTransferSize(lengths.reduce((a, b) => a + b, 0))}`;
  }
  const labels = missing.map(remoteSize).filter((s): s is string => Boolean(s));
  return labels.length > 0 ? `Download size: about ${labels.join(' + ')}` : 'Download size: not known yet';
}

function metaTextFor(first: OfflineAssetStatus | undefined, rows: number, options: DeriveOptions): string {
  if (!first) return '';
  const parts: string[] = [];
  const host = sourceHost(first.source_url);
  if (host) parts.push(`Source: ${host}`);
  const version = (first.version_label ?? '').trim();
  if (version && version.length <= 40) parts.push(`Version ${version}`);
  const when = formatShortDate(first.indexed_at ?? first.synced_at ?? first.downloaded_at, options.locale, options.timeZone);
  if (when) parts.push(`Updated ${when}`);
  if (rows > 0) parts.push(`${rows.toLocaleString(options.locale ?? 'en-US')} records`);
  return parts.join(' · ');
}

function noteFor(state: DatabaseState, hasError: boolean, partialCount: number): string {
  if (hasError) return '';
  switch (state) {
    case 'partial': return partialCount === 1 ? 'One file is still missing.' : `${partialCount} files are still missing.`;
    case 'needs_attention': return 'The file is on this computer but is not sorted yet, so reports cannot use it.';
    case 'update_available': return 'A newer version is available. The version you have keeps working.';
    case 'checking': return 'Checking what is on this computer…';
    default: return '';
  }
}

export function rowActionsFor(
  state: DatabaseState,
  ctx: { hasLocalData: boolean; hasError: boolean; lock: ActionLock | null; deleteLock: ActionLock | null },
): RowAction[] {
  const lockReason = ctx.lock ? LOCK_REASON[ctx.lock] : null;
  const deleteReason = ctx.deleteLock ? LOCK_REASON[ctx.deleteLock] : null;
  const main = (id: RowAction['id'], label: string, emphasis: RowAction['emphasis']): RowAction => ({
    id, label, emphasis, enabled: ctx.lock === null, disabledReason: lockReason,
  });
  const remove: RowAction = { id: 'delete', label: 'Delete', emphasis: 'subtle', enabled: ctx.deleteLock === null, disabledReason: deleteReason };
  const withDelete = (list: RowAction[]) => (ctx.hasLocalData ? [...list, remove] : list);
  switch (state) {
    case 'not_downloaded': return [main('download', 'Download', 'primary')];
    case 'partial': return withDelete([main('download', ctx.hasError ? 'Try again' : 'Finish download', 'primary')]);
    case 'update_available': return withDelete([main('update', 'Update', 'primary')]);
    case 'needs_attention':
      return withDelete([ctx.hasError ? main('retry', 'Try again', 'primary') : main('index', 'Index now', 'primary')]);
    case 'ready': return withDelete([]);
    case 'indexing': return [{ id: 'stop', label: 'Stop', emphasis: 'secondary', enabled: true, disabledReason: null }];
    default: return [];
  }
}

export function deriveDatabaseRow(input: DeriveInput): DatabaseRowView {
  const { def, assets, live } = input;
  const list = def.assets.map((id) => assets[id]);
  const phases = def.assets.map((id) => assetPhase(assets[id], live[id], input.statusFresh));
  const error = def.assets.map((id) => live[id]?.error ?? null).find((e): e is ErrorText => e != null) ?? null;
  const state = combineState(phases, error !== null, input.deleting);
  const present = list.filter(isPresent);
  const assetsToFetch = def.assets.filter((id) => {
    const asset = assets[id];
    return Boolean(asset) && (!asset!.local_present || needsIndex(asset!));
  });
  const assetsToUpdate = def.assets.filter((id) => {
    const asset = assets[id];
    return input.statusFresh && Boolean(asset?.local_present && asset.update_available);
  });
  const missingAssets = def.assets.filter((id) => assets[id] && !assets[id]!.local_present).map((id) => assets[id]);
  const rows = present.reduce((sum, asset) => sum + Math.max(0, asset.row_count), 0);
  const hasLocalData = present.length > 0 || rows > 0;
  const chip = STATE_CHIP[state];
  // A file that finished during this run is installed, but the saved inventory is refreshed only when the run ends.
  const justInstalled = state === 'ready' && def.assets.some((id) => live[id]?.finished && !assets[id]?.local_present);
  return {
    id: def.id,
    label: def.label,
    technical: def.technical,
    plain: def.plain,
    state,
    chip: chip.label,
    tone: chip.tone,
    fileCount: def.assets.length,
    assetsToFetch,
    assetsToUpdate,
    hasLocalData,
    sizeText: justInstalled
      ? 'Just installed. Sizes show up in a moment.'
      : list.every((a) => !a) ? '' : sizeTextFor(state, present, missingAssets.length > 0 ? missingAssets : [], assetsToUpdate.map((id) => assets[id]!)),
    metaText: metaTextFor(list.find(isPresent) ?? list[0], rows, input),
    note: noteFor(state, error !== null, missingAssets.length),
    progress: progressFor(def, state, live, assets),
    error,
    actions: rowActionsFor(state, { hasLocalData, hasError: error !== null, lock: input.lock, deleteLock: input.deleteLock }),
  };
}

// ---- section summary ----------------------------------------------------------------------------------------

export interface DatabaseSummary {
  total: number;
  ready: number;
  missing: number;
  updates: number;
  attention: number;
  busy: number;
  headline: string;
  tone: DatabaseTone;
}

export function summarizeDatabases(rows: readonly DatabaseRowView[]): DatabaseSummary {
  const total = rows.length;
  const count = (states: DatabaseState[]) => rows.filter((row) => states.includes(row.state)).length;
  const ready = count(['ready', 'update_available']);
  const missing = count(['not_downloaded', 'partial']);
  const updates = count(['update_available']);
  const attention = count(['needs_attention', 'partial']);
  const busy = rows.filter((row) => isBusyState(row.state)).length;
  const checking = count(['checking']);
  let headline: string;
  let tone: DatabaseTone;
  if (total > 0 && checking === total) {
    headline = 'Checking what is on this computer…';
    tone = 'busy';
  } else if (busy > 0) {
    headline = `Working on ${busy} of ${total}`;
    tone = 'busy';
  } else if (missing === 0 && attention === 0 && updates === 0) {
    headline = `All ${total} databases are ready`;
    tone = 'ok';
  } else {
    const parts = [`${ready} of ${total} ready`];
    if (missing > 0) parts.push(`${missing} to download`);
    if (updates > 0) parts.push(`${updates} to update`);
    const fixes = rows.filter((row) => row.state === 'needs_attention').length;
    if (fixes > 0) parts.push(`${fixes} need${fixes === 1 ? 's' : ''} attention`);
    headline = parts.join(' · ');
    tone = missing > 0 || fixes > 0 ? 'attention' : 'update';
  }
  return { total, ready, missing, updates, attention, busy, headline, tone };
}

/** Files the bulk "Download all missing" button will fetch: nothing on disk, or on disk but not sorted yet. */
export function missingAssetIds(status: OfflineUpdateCheck | null): string[] {
  if (!status) return [];
  const byId = new Map<string, OfflineAssetStatus>();
  for (const tier of status.tiers) for (const asset of tier.assets) byId.set(asset.asset_id, asset);
  return REFERENCE_CATALOG_IDS.filter((id) => {
    const asset = byId.get(id);
    return Boolean(asset) && (!asset!.local_present || asset!.row_count <= 0);
  });
}

/** Index the status payload by asset id. */
export function indexAssets(status: OfflineUpdateCheck | null): Record<string, OfflineAssetStatus> {
  const out: Record<string, OfflineAssetStatus> = {};
  for (const tier of status?.tiers ?? []) for (const asset of tier.assets) out[asset.asset_id] = asset;
  return out;
}

/** Plain confirmation text for deleting one database; says what goes and what stays. */
export function deleteConfirmation(row: Pick<DatabaseRowView, 'label' | 'technical'>, bytesOnDisk: number): string {
  const size = bytesOnDisk > 0 ? ` (about ${formatTransferSize(bytesOnDisk)})` : '';
  return `Delete ${row.label} (${row.technical})? This removes its downloaded file${size} and its search index from this computer. `
    + 'Reports lose this source until you download it again. Your DNA profiles, genotypes and reports are not touched, '
    + 'and the app will not download it again on its own unless you ask.';
}
