// ./src/lib/utils/dataStatusSummary.ts
/**
 * One plain-language answer to "is everything up to date?" across the four things that can be out of date:
 * the app, the marker packs, the reference databases and the genome coordinate map.
 *
 * Why it exists: these were checked by four separate pieces of code with four different failure texts, and the
 * databases lived only inside Settings, so a failed check looked like a broken app and a person could not tell where
 * to look. This module is pure (no I/O, no timers) so every state, including each failure, is unit-tested.
 *
 * Rules the rows follow:
 * - A failed check never says the installed data is bad. It says what could not be reached and that it keeps working.
 * - A database update that was positively detected is still shown when some other source could not be reached.
 * - "Not published yet" is calm information, never an error.
 */

import type { MarkerPackUpdateCheck } from '../api/tauri';
import type { OfflineAssetStatus, OfflineUpdateCheck } from '../types/research';
import { isCompleteOfflineStatus, listOfflineUpdates } from './offlineUpdates';
import { launchCheckDecision } from './referenceAutoMaintain';
import type { ClassifiedUpdateError } from './updateErrors';
import type { UpdateUiState } from './updater';

export type DataStatusTone = 'ok' | 'update' | 'attention' | 'checking' | 'neutral';
export type DataStatusId = 'app' | 'packs' | 'databases' | 'assembly';

export interface DataStatusRow {
  id: DataStatusId;
  label: string;
  tone: DataStatusTone;
  /** Short state, e.g. "Up to date" or "2 updates available". */
  headline: string;
  /** One or two sentences: what it means and what to do. Empty when there is nothing to add. */
  detail: string;
  /** Where the person goes to act: the app update dialog, or Settings. Null when there is nothing to do. */
  action: 'install_app' | 'open_settings' | 'retry' | null;
}

export interface DataStatusInput {
  app: {
    isDesktop: boolean;
    status: UpdateUiState;
    currentVersion: string;
    availableVersion: string | null;
    error: ClassifiedUpdateError | null;
  };
  packs: {
    checking: boolean;
    check: MarkerPackUpdateCheck | null;
    error: ClassifiedUpdateError | null;
    /** False when installed packs differ from this app's built-in set. Null when unknown. */
    matchesApp: boolean | null;
    editedCount: number;
  };
  databases: {
    checking: boolean;
    status: OfflineUpdateCheck | null;
    error: ClassifiedUpdateError | null;
    /** Missing among the nine catalogs, from the one catalog model (`referenceCatalogModel.ts`). */
    missingCount: number;
    /** Downloaded files still waiting to be indexed, from the same model. */
    needsIndexCount?: number;
    /** The model's headline ("4 of 9 databases ready"), so this card says the same thing as every other surface. */
    catalogHeadline?: string;
    /** Automatic upkeep is on: unreachable sources are retried, and missing or newer databases are fetched, unasked. */
    autoMaintain?: boolean;
  } | null;
  assembly: {
    known: boolean;
    present: boolean;
    updateAvailable: boolean;
    downloading: boolean;
  };
}

export interface DataStatusSummary {
  rows: DataStatusRow[];
  /** Worst state across the rows, for a single indicator. */
  tone: DataStatusTone;
  headline: string;
  updatesCount: number;
  attentionCount: number;
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

function appRow(input: DataStatusInput['app']): DataStatusRow {
  const base = { id: 'app' as const, label: 'App' };
  if (!input.isDesktop) {
    return { ...base, tone: 'neutral', headline: 'Desktop app only', detail: 'App updates are available in the installed desktop app.', action: null };
  }
  switch (input.status) {
    case 'checking':
      return { ...base, tone: 'checking', headline: 'Checking…', detail: '', action: null };
    case 'installing':
      return { ...base, tone: 'checking', headline: 'Installing update…', detail: '', action: null };
    case 'available':
      return {
        ...base,
        tone: 'update',
        headline: input.availableVersion ? `Version ${input.availableVersion} is available` : 'An update is available',
        detail: 'Updating restarts the app. Your profiles and downloads are kept.',
        action: 'install_app',
      };
    case 'current':
      return { ...base, tone: 'ok', headline: input.currentVersion ? `Up to date (${input.currentVersion})` : 'Up to date', detail: '', action: null };
    case 'error':
      return {
        ...base,
        tone: input.error?.kind === 'not_published' ? 'neutral' : 'attention',
        headline: input.error?.title ?? 'Could not check',
        detail: input.error?.message ?? 'The check did not finish. The version you have keeps working.',
        action: input.error?.retryable === false ? null : 'retry',
      };
    default:
      return { ...base, tone: 'neutral', headline: input.currentVersion ? `Version ${input.currentVersion}` : 'Not checked yet', detail: '', action: 'retry' };
  }
}

function packsRow(input: DataStatusInput['packs']): DataStatusRow {
  const base = { id: 'packs' as const, label: 'Marker packs' };
  if (input.checking) return { ...base, tone: 'checking', headline: 'Checking…', detail: '', action: null };
  if (input.error) {
    return {
      ...base,
      tone: input.error.kind === 'not_published' ? 'neutral' : 'attention',
      headline: input.error.title,
      detail: input.error.message,
      action: input.error.retryable ? 'retry' : null,
    };
  }
  const check = input.check;
  if (check?.state === 'available') {
    const changed = check.changes.filter((change) => change.change !== 'unchanged').length;
    return {
      ...base,
      tone: 'update',
      headline: changed ? `Update for ${plural(changed, 'pack')}` : 'Update available',
      detail: 'Review and apply it in Settings. Nothing changes until you apply it.',
      action: 'open_settings',
    };
  }
  if (input.editedCount > 0) {
    return {
      ...base,
      tone: 'attention',
      headline: `${plural(input.editedCount, 'pack')} customised by you`,
      detail: 'Your copy is kept instead of the updated one. Review or reset it in Settings.',
      action: 'open_settings',
    };
  }
  if (input.matchesApp === false) {
    // Packs the app updated itself from a signed pack release differ from the copy built into this version on
    // purpose. That is the normal, newer state, not something to warn about.
    return { ...base, tone: 'ok', headline: 'Newer than this app', detail: 'Installed from a signed pack update.', action: null };
  }
  if (check?.state === 'not_published') {
    return { ...base, tone: 'ok', headline: 'Using the built-in set', detail: 'No newer pack update has been published.', action: null };
  }
  if (check?.state === 'not_applicable') {
    return { ...base, tone: 'neutral', headline: 'No update to apply', detail: check.message, action: null };
  }
  if (check?.state === 'up_to_date') {
    return { ...base, tone: 'ok', headline: 'Up to date', detail: '', action: null };
  }
  return { ...base, tone: 'neutral', headline: 'Not checked yet', detail: '', action: 'retry' };
}

/** Distinct plain reasons from the sources that could not be reached, most common first. */
export function remoteFailureReasons(status: OfflineUpdateCheck | null | undefined): string[] {
  if (!status) return [];
  const counts = new Map<string, number>();
  for (const tier of status.tiers) {
    for (const asset of tier.assets as OfflineAssetStatus[]) {
      const reason = asset.remote_error?.trim();
      if (reason) counts.set(reason, (counts.get(reason) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([reason]) => reason);
}

function databasesRow(input: NonNullable<DataStatusInput['databases']>): DataStatusRow {
  const base = { id: 'databases' as const, label: 'Reference databases' };
  if (input.checking) return { ...base, tone: 'checking', headline: 'Checking…', detail: '', action: null };
  if (input.error) {
    return {
      ...base,
      tone: input.error.kind === 'not_published' ? 'neutral' : 'attention',
      headline: input.error.title,
      detail: input.error.message,
      action: 'retry',
    };
  }
  const status = input.status;
  // Nothing has been read yet: that is "checking", never "missing".
  if (!status) return { ...base, tone: 'checking', headline: 'Checking…', detail: '', action: null };

  const updates = listOfflineUpdates(status);
  const failed = status.remote_check.assets_failed;
  const checked = status.remote_check.assets_checked;
  const timedOut = status.remote_check.timed_out;
  const reasons = remoteFailureReasons(status);
  const couldNotReach =
    timedOut && failed === 0
      ? 'The check took too long to finish.'
      : failed > 0
        ? `Could not reach ${failed} of ${checked} source${checked === 1 ? '' : 's'}${reasons.length ? `: ${reasons[0].replace(/\.$/, '')}` : ''}.`
        : '';

  if (input.missingCount > 0) {
    const ready = input.catalogHeadline ?? `${plural(input.missingCount, 'catalog')} not ready`;
    return {
      ...base,
      tone: input.autoMaintain ? 'update' : 'attention',
      headline: input.autoMaintain ? `${ready} · downloading the rest automatically` : ready,
      detail: input.autoMaintain
        ? `This happens in the background and retries if a source is down. ${couldNotReach}`.trim()
        : `Reports need these. Nothing downloads on its own: use Step 2 on the welcome screen, or download them in Settings. ${couldNotReach}`.trim(),
      action: 'open_settings',
    };
  }
  const needsIndex = input.needsIndexCount ?? 0;
  if (needsIndex > 0) {
    return {
      ...base,
      tone: 'attention',
      headline: input.catalogHeadline ?? `${plural(needsIndex, 'file')} to index`,
      detail: `${plural(needsIndex, 'downloaded file')} still ${needsIndex === 1 ? 'needs' : 'need'} indexing. Nothing has to be downloaded again. ${couldNotReach}`.trim(),
      action: 'open_settings',
    };
  }
  if (updates.length > 0 && input.autoMaintain) {
    const names = updates.slice(0, 3).map((item) => item.label).join(', ');
    return {
      ...base,
      tone: 'update',
      headline: `Updating ${plural(updates.length, 'database')} automatically`,
      detail: `${names}${updates.length > 3 ? ` and ${updates.length - 3} more` : ''}. ${couldNotReach}`.trim(),
      action: null,
    };
  }
  if (updates.length > 0) {
    const names = updates.slice(0, 3).map((item) => item.label).join(', ');
    const more = updates.length > 3 ? ` and ${updates.length - 3} more` : '';
    return {
      ...base,
      tone: 'update',
      headline: `${plural(updates.length, 'update')} available`,
      detail: `${names}${more}. ${couldNotReach}`.trim(),
      action: 'open_settings',
    };
  }
  if (!isCompleteOfflineStatus(status)) {
    return {
      ...base,
      tone: 'neutral',
      headline: input.autoMaintain ? 'One source is not answering' : 'Could not confirm every source',
      detail: input.autoMaintain
        ? `${couldNotReach} Your downloaded databases keep working. The app checks again on its own.`.trim()
        : `${couldNotReach} Your downloaded databases keep working; check again when you are online.`.trim(),
      action: input.autoMaintain ? null : 'retry',
    };
  }
  // Only the local files were read, and no publisher was asked within the last day: never claim "Up to date".
  if (checked === 0 && !timedOut && launchCheckDecision('launch', status.tiers.flatMap((tier) => tier.assets), Date.now()).run) {
    return { ...base, tone: 'neutral', headline: 'Not checked yet', detail: 'Press Check now to look for newer versions.', action: null };
  }
  return { ...base, tone: 'ok', headline: 'Up to date', detail: '', action: null };
}

function assemblyRow(input: DataStatusInput['assembly']): DataStatusRow {
  const base = { id: 'assembly' as const, label: 'Genome map' };
  if (!input.known) return { ...base, tone: 'neutral', headline: 'Checking…', detail: '', action: null };
  if (input.downloading) return { ...base, tone: 'checking', headline: 'Downloading…', detail: '', action: null };
  if (!input.present) {
    return { ...base, tone: 'attention', headline: 'Not downloaded', detail: 'Needed to read DNA files. Download it in Settings.', action: 'open_settings' };
  }
  if (input.updateAvailable) {
    return { ...base, tone: 'update', headline: 'Update available', detail: 'Update it in Settings.', action: 'open_settings' };
  }
  return { ...base, tone: 'ok', headline: 'Ready', detail: '', action: null };
}

const TONE_RANK: Record<DataStatusTone, number> = { attention: 4, update: 3, checking: 2, neutral: 1, ok: 0 };

export function buildDataStatus(input: DataStatusInput): DataStatusSummary {
  const rows = [
    appRow(input.app),
    packsRow(input.packs),
    ...(input.databases ? [databasesRow(input.databases)] : []),
    assemblyRow(input.assembly),
  ];
  const worst = rows.reduce<DataStatusTone>((tone, row) => (TONE_RANK[row.tone] > TONE_RANK[tone] ? row.tone : tone), 'ok');
  const updatesCount = rows.filter((row) => row.tone === 'update').length;
  const attentionCount = rows.filter((row) => row.tone === 'attention').length;
  const headline =
    worst === 'attention' ? (attentionCount === 1 ? '1 item needs attention' : `${attentionCount} items need attention`)
    : worst === 'update' ? `${plural(updatesCount, 'update')} available`
    : worst === 'checking' ? 'Checking for updates…'
    : rows.every((row) => row.tone === 'ok') ? (input.databases ? 'Everything is up to date' : 'App and marker packs are up to date')
    // Without the databases row this card covers only part of the picture, so it must not speak for all of it.
    : input.databases ? 'Nothing needs your attention' : 'Nothing else needs your attention';
  return { rows, tone: worst, headline, updatesCount, attentionCount };
}
