// ./src/lib/components/sidebar/referenceDatabases.ts
/*
Purpose: Pure state model for the sidebar's "Reference databases" section. One row per downloadable database
(the same seven groups Settings > Storage and the backend maintenance commands use), each reduced to one plain state
(Not downloaded / Downloading / Indexing / Ready / Update available / Needs sorting / Problem ...), a plain sentence about
that state with the next step, quiet facts (records, size, last updated, version, source), live progress, a plain error,
and which actions are allowed right now. The plain "what it is / what it adds / without it" copy is not here: it lives in
`referenceDatabaseInfo.ts`, the single source, and is attached to each row as `info`.
Why pure: Sidebar.svelte owns the event listeners and the sync functions; everything a person reads here is derived in
one place so each state, each lock reason and each number format can be unit-tested.
Honesty rules (AGENTS.md): speed and time left come from `updateDownloadProgress` (resumed bytes excluded); an
unknown total never gets a percentage or time left; a row-index import shows only the percent the backend reported
(0% with no rows processed is "not measured yet", not progress).
Nothing here reads DNA, genotypes or profile data.
*/

import type { OfflineAssetStatus, OfflineUpdateCheck } from '../../types/research';
import {
  formatEtaLeft,
  formatFileProgress,
  formatResumed,
  formatSpeedText,
  formatTransferSize,
  speedReadout,
  type DownloadProgressSample,
} from '../../utils/offlineDownloadProgress';
import { REFERENCE_CATALOG_IDS } from '../../utils/primaryCatalogs';
import { assetIndexedFlag, isAssetInstalled, type AssetStage, type TransferErrorKind } from '../../utils/referenceInventoryReducer';
import { failureMessage, isTransferErrorKind, KEEPS_WORKING, retryLine, STOPPED_TEXT } from '../../utils/transferErrorText';
import { attentionChip, FALLBACK_INFO, referenceInfoFor, stateExplanation, type ReferenceDatabaseInfo } from './referenceDatabaseInfo';

export interface ReferenceDatabaseDef {
  /** Backend database id (`delete_offline_database`). */
  id: string;
  /** Plain name shown first. */
  label: string;
  /** The technical name, kept as support. */
  technical: string;
  /** Asset ids (files) that make up this database. */
  assets: readonly string[];
}

export const REFERENCE_DATABASES: readonly ReferenceDatabaseDef[] = [
  {
    id: 'clinvar',
    label: 'Disease-linked variants',
    technical: 'ClinVar',
    assets: ['clinvar_variant_summary'],
  },
  {
    id: 'clinvar_submissions',
    label: 'Condition details',
    technical: 'ClinVar submissions',
    assets: ['clinvar_submission_summary'],
  },
  {
    id: 'gwas',
    label: 'Trait studies',
    technical: 'GWAS Catalog',
    assets: ['gwas_catalog'],
  },
  {
    id: 'clinpgx',
    label: 'Medicine and gene links',
    technical: 'PharmGKB',
    assets: ['pharmgkb_clinical_variants', 'pharmgkb_genes'],
  },
  {
    id: 'clingen',
    label: 'Gene proof ratings',
    technical: 'ClinGen',
    assets: ['clingen_gene_validity'],
  },
  {
    id: 'mane',
    label: 'Gene map',
    technical: 'MANE Select',
    assets: ['mane_select_summary'],
  },
  {
    id: 'dbsnp',
    label: 'Old and new variant IDs',
    technical: 'dbSNP',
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
  | 'retrying'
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
  retrying: { label: 'Reconnecting…', tone: 'busy' },
  indexing: { label: 'Indexing', tone: 'busy' },
  deleting: { label: 'Removing', tone: 'busy' },
  ready: { label: 'Ready', tone: 'ok' },
  update_available: { label: 'Update available', tone: 'update' },
  needs_attention: { label: 'Needs attention', tone: 'attention' },
};

export const BUSY_STATES: readonly DatabaseState[] = ['queued', 'downloading', 'retrying', 'indexing', 'deleting'];

export function isBusyState(state: DatabaseState): boolean {
  return BUSY_STATES.includes(state);
}

/**
 * Why a row's buttons are off right now, in plain words. A running remote update check is NOT a reason: it never
 * locks a button. `inventory` lasts only until the local files have been read (under a second).
 */
export type ActionLock = 'no_runtime' | 'sweep' | 'inventory' | 'busy';

export const LOCK_REASON: Record<ActionLock, string> = {
  no_runtime: 'Open the desktop app to manage databases.',
  sweep: 'Paused while a research sweep is running.',
  inventory: 'Reading what is on this computer…',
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
  /** The backend's own words for `phase`; used for "Queued behind …". */
  phaseMessage?: string | null;
  /** Stage from the shared inventory (`offline:asset_state`); wins over the older fields when present. */
  stage?: AssetStage | null;
  /** The download stopped because the user cancelled; the partial file is kept. */
  cancelled?: boolean;
  /** A dropped connection is being retried (a calm line, not an error). */
  retry?: { kind: TransferErrorKind | null; attempt: number | null; maxAttempts: number | null; secondsLeft: number | null } | null;
  /** The time left as it is displayed (once a second, smoothed); null falls back to the sample's own estimate. */
  etaShownSeconds?: number | null;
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

export type ProgressStage = 'queued' | 'waiting' | 'download' | 'retrying' | 'indexing' | 'removing';

export interface RowProgress {
  stage: ProgressStage;
  /** Which file of a multi-file database this is about; null for single-file databases. */
  fileLabel: string | null;
  /** 0-100, or null when the size is not known (never invented). */
  percent: number | null;
  primary: string;
  secondary: string;
  /** Other files of the same database working at the same time ("1 more file is downloading too."). */
  extra: string;
}

export interface RowAction {
  /** `stop` stops an import; `cancel` stops downloads (partial files are kept). */
  id: 'download' | 'update' | 'retry' | 'redownload' | 'index' | 'delete' | 'stop' | 'cancel';
  label: string;
  emphasis: 'primary' | 'secondary' | 'subtle';
  enabled: boolean;
  disabledReason: string | null;
  /** Plain tooltip when the action is enabled. */
  hint?: string;
}

/** One quiet fact shown inside a row's About disclosure. */
export interface DatabaseFact {
  label: string;
  value: string;
}

export interface DatabaseRowView {
  id: string;
  label: string;
  technical: string;
  /** What it is, what it adds to the report, what is lost without it, and who publishes it. */
  info: ReferenceDatabaseInfo;
  state: DatabaseState;
  chip: string;
  tone: DatabaseTone;
  fileCount: number;
  /** Files with nothing on disk, or on disk but not indexed. */
  assetsToFetch: string[];
  /** Downloaded files that failed to index: "Download again" replaces them without removing the database. */
  assetsToRedownload: string[];
  /** Files with a newer remote version. */
  assetsToUpdate: string[];
  hasLocalData: boolean;
  /** Quiet facts for the About disclosure: records, size, last updated, version. Only the ones that are known. */
  facts: DatabaseFact[];
  /** The address the file comes from, shown behind a "Source address" disclosure; null when not known. */
  sourceUrl: string | null;
  /** One plain sentence about the state with the next step; empty while live progress or a failure box says it. */
  note: string;
  /** Small secondary note while a remote update check runs; never a reason to disable a button. */
  checkingNote: string;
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
  /** A remote update check is running: shown as a small note only. */
  remoteChecking?: boolean;
  locale?: string;
  timeZone?: string;
}

export interface DeriveInput extends DeriveOptions {
  def: ReferenceDatabaseDef;
  assets: Readonly<Record<string, OfflineAssetStatus | undefined>>;
  live: Readonly<Record<string, AssetLive | undefined>>;
}

// ---- formatting ---------------------------------------------------------------------------------------------

/** Speed text, or a short calm "Measuring…" when there is no number yet. Prefer `downloadReadout` for a download. */
export function formatSpeed(bytesPerSecond: number | null | undefined): string {
  return formatSpeedText(bytesPerSecond) ?? 'Measuring…';
}

/**
 * The speed and time-left line of one download: nothing before the first sample, a calm "Measuring…" during the
 * first 3 s or 1 MiB, then real numbers. `shownEta` is the smoothed, once-a-second value when the store has one.
 */
export function downloadReadout(sample: DownloadProgressSample, shownEta?: number | null): string {
  const state = speedReadout(sample);
  if (state === 'hidden') return sample.totalBytes > 0 ? '' : 'Total size not reported';
  if (state === 'measuring') return 'Measuring…';
  const speed = formatSpeedText(sample.speedBytesPerSecond);
  const left = sample.totalBytes > 0 ? formatEtaLeft(shownEta ?? sample.etaSeconds) : null;
  if (sample.totalBytes <= 0) return [speed, 'total size not reported'].filter(Boolean).join(' · ');
  return [speed, left].filter(Boolean).join(' · ');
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

/** On disk, or indexed with its download since deleted (the database keeps working). */
function isPresent(asset: OfflineAssetStatus | undefined): asset is OfflineAssetStatus {
  return Boolean(asset && isAssetInstalled({ ...asset, indexed: assetIndexedFlag(asset) }));
}

/** This asset's own import is recorded. Never `row_count > 0`: dbSNP merged and withdrawn share one table. */
function isIndexed(asset: OfflineAssetStatus): boolean {
  return assetIndexedFlag(asset) || (asset.indexed === undefined && asset.indexed_at == null && asset.row_count > 0);
}

function needsIndex(asset: OfflineAssetStatus): boolean {
  return asset.local_present && !isIndexed(asset);
}

function remoteSize(asset: OfflineAssetStatus | undefined): string | null {
  if (!asset) return null;
  if (asset.remote_content_length && asset.remote_content_length > 0) return formatTransferSize(asset.remote_content_length);
  // The manifest text may already carry a "~"; the caller adds "about".
  return asset.display_size?.replace(/^~\s*/, '').trim() || null;
}

// ---- errors -------------------------------------------------------------------------------------------------

/** Turn a raw download or import failure into one plain sentence plus what to do. Pure; keeps the raw text for Details. */
export function explainSyncError(raw: unknown, kind?: TransferErrorKind | string | null): ErrorText {
  const detail = (typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw))
    .replace(/\?[^\s)'"]*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
  const text = detail.toLowerCase();
  const keeps = KEEPS_WORKING;
  // The backend names the kind of failure: use it before guessing from the words.
  // An index build that failed already says why; a generic "try again" would hide it.
  if (/^could not build the /.test(text)) return { message: detail, detail: '' };
  if (isTransferErrorKind(kind)) return { message: failureMessage(kind), detail };
  if (/no space|disk full|enospc|not enough space|out of space/.test(text)) {
    return { message: `There is not enough free disk space. Free some space, then try again. ${keeps}`, detail };
  }
  if (/cancel/.test(text)) {
    return { message: STOPPED_TEXT, detail };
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

type AssetPhase = 'unknown' | 'missing' | 'unindexed' | 'update' | 'ready' | 'queued' | 'waiting' | 'downloading' | 'retrying' | 'indexing';

function assetPhase(asset: OfflineAssetStatus | undefined, live: AssetLive | undefined, statusFresh: boolean): AssetPhase {
  // The shared inventory's stage is the truth when the backend sends one.
  switch (live?.stage) {
    case 'indexing': return 'indexing';
    case 'retrying': return 'retrying';
    case 'downloading': return live.download ? 'downloading' : 'waiting';
    case 'checking': return 'waiting';
    case 'queued':
    case 'downloaded': return 'queued';
    default: break;
  }
  if (live?.syncing) {
    if (live.phase === 'queued' && !live.download && !live.indexing) return 'queued';
    if (live.indexing || live.phase === 'import') return 'indexing';
    if (live.download) return 'downloading';
    return 'waiting';
  }
  if (live?.queued) return 'queued';
  if (live?.finished) return 'ready';
  if (!asset) return 'unknown';
  if (!isPresent(asset)) return 'missing';
  if (!isIndexed(asset)) return 'unindexed';
  if (statusFresh && asset.update_available) return 'update';
  return 'ready';
}

function combineState(phases: AssetPhase[], hasError: boolean, deleting: boolean): DatabaseState {
  if (deleting) return 'deleting';
  if (phases.includes('indexing')) return 'indexing';
  if (phases.includes('downloading') || phases.includes('waiting')) return 'downloading';
  if (phases.includes('retrying')) return 'retrying';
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
    return { stage: 'removing', fileLabel: null, percent: null, primary: 'Removing files…', secondary: 'Your DNA profiles and reports are not touched.', extra: '' };
  }
  if (state === 'queued') {
    const behind = def.assets.map((id) => live[id]).find((entry) => entry?.syncing && entry.phase === 'queued');
    if (behind?.phaseMessage) {
      return { stage: 'queued', fileLabel: null, percent: null, primary: behind.phaseMessage, secondary: 'It starts when that finishes.', extra: '' };
    }
    const downloaded = def.assets.some((id) => live[id]?.stage === 'downloaded');
    return downloaded
      ? { stage: 'queued', fileLabel: null, percent: null, primary: 'Downloaded. Waiting to be indexed', secondary: 'Indexing starts when the one before it finishes.', extra: '' }
      : { stage: 'queued', fileLabel: null, percent: null, primary: 'Waiting for its turn', secondary: 'It starts when a download slot is free.', extra: '' };
  }
  if (state !== 'downloading' && state !== 'indexing' && state !== 'retrying') return null;
  // Prefer indexing, then a measured download, then a reconnecting one, then the quiet "connecting" state.
  const order = def.assets.filter((id) => live[id]?.syncing);
  const isIndexing = (id: string) => live[id]?.indexing || live[id]?.phase === 'import' || live[id]?.stage === 'indexing';
  const pick = order.find(isIndexing)
    ?? order.find((id) => live[id]?.download && live[id]?.stage !== 'retrying')
    ?? order.find((id) => live[id]?.stage === 'retrying')
    ?? order[0];
  if (!pick) return null;
  const entry = live[pick];
  const fileLabel = def.assets.length > 1 ? (assets[pick]?.label || null) : null;
  const others = order.filter((id) => id !== pick).length;
  const extra = others === 0 ? '' : others === 1 ? 'Another file in this group is working at the same time.' : 'Other files in this group are working at the same time.';
  if (entry?.stage === 'retrying' || (state === 'retrying' && entry?.retry)) {
    const sample = entry?.download;
    const line = retryLine({
      kind: entry?.retry?.kind ?? null,
      attempt: entry?.retry?.attempt ?? null,
      maxAttempts: entry?.retry?.maxAttempts ?? null,
      secondsLeft: entry?.retry?.secondsLeft ?? null,
      resumePercent: sample && sample.totalBytes > 0 && sample.percent >= 0 ? sample.percent : null,
    });
    return {
      stage: 'retrying',
      fileLabel,
      percent: null,
      primary: line,
      secondary: sample && sample.bytesDone > 0 ? `${formatFileProgress(sample)} saved so far. It picks up where it stopped.` : 'Nothing is lost; it picks up where it stopped.',
      extra,
    };
  }
  if (isIndexing(pick)) {
    const idx = entry?.indexing;
    const reported = idx?.percent;
    const rows = idx?.rowsProcessed ?? 0;
    // The backend reports 0% before it has measured anything; that is "not known yet", not progress.
    const percent = typeof reported === 'number' && Number.isFinite(reported) && !(reported === 0 && rows === 0)
      ? Math.max(0, Math.min(100, Math.round(reported)))
      : null;
    // No made-up time left: only the backend's own estimate is shown, and only when it sends one.
    const left = formatTimeLeft(idx?.etaSeconds ?? null);
    return {
      stage: 'indexing',
      fileLabel,
      percent,
      primary: rows > 0 ? `${rows.toLocaleString('en-US')} records sorted` : 'Getting ready to sort the file…',
      secondary: left ?? 'Sorting the file so reports can search it quickly.',
      extra,
    };
  }
  const sample = entry?.download;
  if (sample) {
    const finished = sample.totalBytes > 0 && sample.bytesDone >= sample.totalBytes;
    const resumed = formatResumed(sample);
    const readout = finished ? 'Download finished. Checking the file…' : downloadReadout(sample, entry?.etaShownSeconds);
    return {
      stage: 'download',
      fileLabel,
      percent: sample.totalBytes > 0 && sample.percent >= 0 ? sample.percent : null,
      primary: formatFileProgress(sample),
      secondary: [readout, resumed].filter(Boolean).join(' · '),
      extra,
    };
  }
  return {
    stage: 'waiting',
    fileLabel,
    percent: null,
    primary: 'Connecting to the source…',
    secondary: 'Checking for a partly saved download so it can pick up where it left off.',
    extra,
  };
}

/** "about 74 MB" for what still has to be downloaded; null when the size is not known yet (never invented). */
function downloadSizeFor(missing: Array<OfflineAssetStatus | undefined>): string | null {
  const lengths = missing.map((asset) => asset?.remote_content_length ?? 0);
  if (lengths.length > 0 && lengths.every((n) => n > 0)) {
    return `about ${formatTransferSize(lengths.reduce((a, b) => a + b, 0))}`;
  }
  const labels = missing.map(remoteSize).filter((s): s is string => Boolean(s));
  return labels.length > 0 ? `about ${labels.join(' + ')}` : null;
}

interface FactsInput {
  state: DatabaseState;
  present: OfflineAssetStatus[];
  missing: Array<OfflineAssetStatus | undefined>;
  updating: OfflineAssetStatus[];
  first: OfflineAssetStatus | undefined;
  rows: number;
  justInstalled: boolean;
  options: DeriveOptions;
}

/** The quiet facts, in a fixed order. A fact that is not known is left out, never guessed. */
function factsFor(input: FactsInput): DatabaseFact[] {
  const { state, present, missing, updating, first, rows, justInstalled, options } = input;
  if (state === 'checking') return [];
  const facts: DatabaseFact[] = [];
  if (rows > 0) facts.push({ label: 'Records', value: rows.toLocaleString(options.locale ?? 'en-US') });
  const localBytes = present.reduce((sum, asset) => sum + Math.max(0, asset.local_bytes), 0);
  if (justInstalled) {
    facts.push({ label: 'Installed size', value: 'Shows up in a moment' });
  } else if (present.length > 0 && localBytes > 0) {
    const sizes = state === 'update_available' ? updating.map(remoteSize).filter((s): s is string => Boolean(s)) : [];
    facts.push({
      label: 'Installed size',
      value: sizes.length > 0 ? `${formatTransferSize(localBytes)} (update about ${sizes.join(' + ')})` : formatTransferSize(localBytes),
    });
  } else if (present.length === 0 || missing.length > 0) {
    facts.push({ label: 'Download size', value: downloadSizeFor(missing) ?? 'Not known yet' });
  }
  const when = formatShortDate(first?.indexed_at ?? first?.synced_at ?? first?.downloaded_at, options.locale, options.timeZone);
  if (when) facts.push({ label: 'Last updated', value: when });
  const version = (first?.version_label ?? '').trim();
  if (version && version.length <= 40) facts.push({ label: 'Version', value: version });
  return facts;
}

export const PENDING_IMPORT_NOTE = 'A newer file is downloaded but not indexed yet. Your current database keeps working.';

export function rowActionsFor(
  state: DatabaseState,
  ctx: {
    hasLocalData: boolean;
    hasError: boolean;
    lock: ActionLock | null;
    deleteLock: ActionLock | null;
    /** A downloaded file failed to index, so fetching it again is worth offering. */
    canRedownload?: boolean;
    /** A newer downloaded file is waiting to be indexed beside the working database. */
    pendingImport?: boolean;
  },
): RowAction[] {
  const lockReason = ctx.lock ? LOCK_REASON[ctx.lock] : null;
  const deleteReason = ctx.deleteLock ? LOCK_REASON[ctx.deleteLock] : null;
  const main = (id: RowAction['id'], label: string, emphasis: RowAction['emphasis']): RowAction => ({
    id, label, emphasis, enabled: ctx.lock === null, disabledReason: lockReason,
  });
  // Stopping a transfer is always allowed, even while another run holds the buttons.
  const cancelAction: RowAction = {
    id: 'cancel', label: 'Cancel', emphasis: 'secondary', enabled: true, disabledReason: null,
    hint: 'Stops every download that is running or waiting. Partly saved files are kept and resume later.',
  };
  const remove: RowAction = { id: 'delete', label: 'Delete', emphasis: 'subtle', enabled: ctx.deleteLock === null, disabledReason: deleteReason };
  const withDelete = (list: RowAction[]) => (ctx.hasLocalData ? [...list, remove] : list);
  const again = ctx.canRedownload ? [main('redownload', 'Download again', 'secondary')] : [];
  const indexNew = ctx.pendingImport ? [main('index', 'Index new file', 'secondary')] : [];
  switch (state) {
    case 'downloading':
    case 'retrying':
    case 'queued': return [cancelAction];
    case 'not_downloaded': return [main('download', 'Download', 'primary')];
    case 'partial': return withDelete([main('download', ctx.hasError ? 'Try again' : 'Finish download', 'primary'), ...again]);
    case 'update_available': return withDelete([main('update', 'Update', 'primary'), ...indexNew]);
    case 'needs_attention':
      return withDelete([ctx.hasError ? main('retry', 'Try again', 'primary') : main('index', 'Index now', 'primary'), ...again]);
    case 'ready': return withDelete(indexNew);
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
    return Boolean(asset) && (!isPresent(asset) || needsIndex(asset!) || asset!.import_pending === true);
  });
  const assetsToRedownload = def.assets.filter((id) => {
    const asset = assets[id];
    return Boolean(live[id]?.error && asset?.local_present && (needsIndex(asset) || asset.import_pending));
  });
  const pendingImport = list.some((asset) => asset?.import_pending === true);
  const assetsToUpdate = def.assets.filter((id) => {
    const asset = assets[id];
    return input.statusFresh && Boolean(asset?.local_present && asset.update_available);
  });
  const missingAssets = def.assets.filter((id) => assets[id] && !isPresent(assets[id])).map((id) => assets[id]);
  // Counts come from each asset's own indexed flag; a shared table's row count would double count dbSNP.
  const rows = present.reduce((sum, asset) => sum + (isIndexed(asset) ? Math.max(0, asset.row_count) : 0), 0);
  const cancelled = def.assets.some((id) => live[id]?.cancelled === true);
  const hasLocalData = present.length > 0 || rows > 0;
  const chip = STATE_CHIP[state];
  // A file that finished during this run is installed, but the saved inventory is refreshed only when the run ends.
  const justInstalled = state === 'ready' && def.assets.some((id) => live[id]?.finished && !assets[id]?.local_present);
  const missing = missingAssets.length > 0 ? missingAssets : [];
  const first = list.find(isPresent) ?? list[0];
  // Every real id has copy (unit-tested); an unknown id shows a neutral line rather than breaking the sidebar.
  const info = referenceInfoFor(def.id) ?? FALLBACK_INFO;
  return {
    id: def.id,
    label: def.label,
    technical: def.technical,
    info,
    state,
    chip: state === 'needs_attention' ? attentionChip(error !== null) : chip.label,
    tone: chip.tone,
    fileCount: def.assets.length,
    assetsToFetch,
    assetsToRedownload,
    assetsToUpdate,
    hasLocalData,
    facts: list.every((a) => !a)
      ? []
      : factsFor({ state, present, missing, updating: assetsToUpdate.map((id) => assets[id]!), first, rows, justInstalled, options: input }),
    sourceUrl: first?.source_url?.trim().replace(/[?#].*$/, '') || null,
    note: pendingImport && (state === 'ready' || state === 'update_available')
      ? PENDING_IMPORT_NOTE
      : stateExplanation(state, {
          hasError: error !== null,
          missingCount: missingAssets.length,
          cancelled,
          downloadSize: downloadSizeFor(missing),
          stoppedText: STOPPED_TEXT,
        }),
    checkingNote: input.remoteChecking && !isBusyState(state) && state !== 'checking' ? 'Checking for updates…' : '',
    progress: progressFor(def, state, live, assets),
    error,
    actions: rowActionsFor(state, {
      hasLocalData,
      hasError: error !== null,
      lock: input.lock,
      deleteLock: input.deleteLock,
      canRedownload: assetsToRedownload.length > 0,
      pendingImport,
    }),
  };
}

// The section summary ("N of 9 databases ready") is NOT computed here: it comes from the one catalog model
// (`utils/referenceCatalogModel.ts`). Rows keep a state chip only; there is no per-group or per-section counter.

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
