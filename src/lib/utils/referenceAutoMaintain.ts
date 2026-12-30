// ./src/lib/utils/referenceAutoMaintain.ts
/**
 * Decides when the app should download or update reference databases on its own.
 *
 * Why it exists: keeping about ten public databases current by pressing Download, Update and Retry was too many steps,
 * and one unreachable source made the whole thing look broken. This pure function turns "what is missing, what is
 * outdated, did the last attempt fail" into one of three answers: do nothing, wait until a time, or run these assets.
 *
 * Rules:
 * - It acts only in 'auto' mode. 'notify' and 'manual' never download anything: they only show what is waiting.
 * - Only public reference files are ever fetched; no genotype data is involved.
 * - A database the person deliberately deleted is not downloaded again until they ask for it.
 * - A failure never raises an alarm: it backs off (2 min, 10 min, 30 min, 2 h, then 6 h) and tries again quietly.
 * - An asset that was just handled is left alone for 12 hours even if the remote check still reports it as newer,
 *   so a mismatched remote answer can never turn into a loop of multi-gigabyte downloads.
 */

import type { ReferenceCheckTiming, ReferenceUpdateMode } from './referenceAutoPrefs';

export const AUTO_RETRY_DELAYS_MS = [120_000, 600_000, 1_800_000, 7_200_000, 21_600_000] as const;
export const AUTO_RECENT_WINDOW_MS = 12 * 60 * 60 * 1000;

export function autoRetryDelay(failures: number): number {
  if (failures <= 0) return 0;
  return AUTO_RETRY_DELAYS_MS[Math.min(failures, AUTO_RETRY_DELAYS_MS.length) - 1];
}

export interface AutoMaintainInput {
  /** Only 'auto' ever downloads or updates by itself. */
  mode: ReferenceUpdateMode;
  runtimeAvailable: boolean;
  /** Anything else already running: a check, a download, an import, a report. */
  busy: boolean;
  /** The remote check finished and its update flags can be trusted. */
  statusFresh: boolean;
  /** Primary catalogs that are not downloaded or not indexed. */
  missing: readonly string[];
  /** Installed assets with a newer remote version. */
  outdated: readonly string[];
  /** Assets the person deliberately deleted. */
  removedByUser: ReadonlySet<string>;
  /** When each asset was last handled automatically (ms since epoch). */
  recentlyHandled: Readonly<Record<string, number>>;
  now: number;
  /** Earliest time the next attempt may start after a failure. */
  retryNotBefore: number;
}

export type AutoDecision =
  | { kind: 'idle' }
  | { kind: 'wait'; untilMs: number }
  | { kind: 'run'; download: string[]; update: string[] };

export function decideAutoMaintenance(input: AutoMaintainInput): AutoDecision {
  if (input.mode !== 'auto' || !input.runtimeAvailable || input.busy || !input.statusFresh) return { kind: 'idle' };
  const recent = (id: string) => {
    const handledAt = input.recentlyHandled[id];
    return handledAt !== undefined && handledAt + AUTO_RECENT_WINDOW_MS > input.now;
  };
  const download = input.missing.filter((id) => !input.removedByUser.has(id) && !recent(id));
  const update = input.outdated.filter((id) => !input.removedByUser.has(id) && !recent(id) && !download.includes(id));
  if (download.length === 0 && update.length === 0) return { kind: 'idle' };
  if (input.now < input.retryNotBefore) return { kind: 'wait', untilMs: input.retryNotBefore };
  return { kind: 'run', download, update };
}

/** A remote check is repeated at most once per day. */
export const REFERENCE_CHECK_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface CheckedAsset {
  local_present: boolean;
  /** Unix seconds of the last remote check, as stored in the registry. */
  last_checked_at: number | null;
  /** `null` for files the app builds itself: they have no publisher, so they are never "checked". */
  source_url?: string | null;
}

/** Manual update mode means nothing asks a publisher on its own, whatever the check timing says. */
export function effectiveCheckTiming(mode: ReferenceUpdateMode, timing: ReferenceCheckTiming): ReferenceCheckTiming {
  return mode === 'manual' ? 'manual' : timing;
}

/**
 * The launch check is skipped when the person chose manual checks, or when every installed asset was checked less than
 * 24 hours ago. With nothing installed yet, every known asset is considered instead, and no assets at all means the
 * check has never run, so it runs. `checkDueInMs` says how long until the oldest check turns 24 hours old.
 */
export function launchCheckDecision(
  timing: ReferenceCheckTiming,
  assets: readonly CheckedAsset[],
  nowMs: number,
): { run: boolean; checkDueInMs: number; lastCheckedMs: number } {
  if (timing === 'manual') return { run: false, checkDueInMs: Number.POSITIVE_INFINITY, lastCheckedMs: 0 };
  const published = assets.filter((asset) => asset.source_url !== null);
  const installed = published.filter((asset) => asset.local_present);
  const relevant = installed.length > 0 ? installed : published;
  if (relevant.length === 0 || relevant.some((asset) => !asset.last_checked_at)) {
    return { run: true, checkDueInMs: 0, lastCheckedMs: 0 };
  }
  const oldestMs = Math.min(...relevant.map((asset) => (asset.last_checked_at ?? 0) * 1000));
  const dueInMs = oldestMs + REFERENCE_CHECK_MAX_AGE_MS - nowMs;
  return dueInMs > 0 ? { run: false, checkDueInMs: dueInMs, lastCheckedMs: oldestMs } : { run: true, checkDueInMs: 0, lastCheckedMs: oldestMs };
}

export interface UpdateNoteInput {
  mode: ReferenceUpdateMode;
  running: boolean;
  failures: number;
  retryNotBefore: number;
  now: number;
  updatesWaiting: number;
}

/** One plain line (grade 5-8) saying what the update mode does right now. */
export function referenceUpdateNote(input: UpdateNoteInput): string {
  if (input.mode === 'manual') return 'Nothing downloads on its own. Use the buttons when you want to download or update.';
  if (input.mode === 'notify') {
    return input.updatesWaiting > 0
      ? `${input.updatesWaiting} ${input.updatesWaiting === 1 ? 'update is' : 'updates are'} ready. Nothing downloads until you press Update.`
      : 'We will tell you when updates are ready. Nothing downloads until you choose.';
  }
  if (input.running) return 'Updating reference data in the background…';
  if (input.failures > 0 && input.retryNotBefore > input.now) {
    return `A download did not finish. Trying again around ${new Date(input.retryNotBefore).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
  }
  return 'Missing and newer databases are downloaded for you in the background.';
}
