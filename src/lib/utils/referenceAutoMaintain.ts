// ./src/lib/utils/referenceAutoMaintain.ts
/**
 * Decides when the app should download or update reference databases on its own.
 *
 * Why it exists: keeping about ten public databases current by pressing Download, Update and Retry was too many steps,
 * and one unreachable source made the whole thing look broken. This pure function turns "what is missing, what is
 * outdated, did the last attempt fail" into one of three answers: do nothing, wait until a time, or run these assets.
 *
 * Rules:
 * - Only public reference files are ever fetched; no genotype data is involved.
 * - A database the person deliberately deleted is not downloaded again until they ask for it.
 * - A failure never raises an alarm: it backs off (2 min, 10 min, 30 min, 2 h, then 6 h) and tries again quietly.
 * - An asset that was just handled is left alone for 12 hours even if the remote check still reports it as newer,
 *   so a mismatched remote answer can never turn into a loop of multi-gigabyte downloads.
 */

export const AUTO_RETRY_DELAYS_MS = [120_000, 600_000, 1_800_000, 7_200_000, 21_600_000] as const;
export const AUTO_RECENT_WINDOW_MS = 12 * 60 * 60 * 1000;

export function autoRetryDelay(failures: number): number {
  if (failures <= 0) return 0;
  return AUTO_RETRY_DELAYS_MS[Math.min(failures, AUTO_RETRY_DELAYS_MS.length) - 1];
}

export interface AutoMaintainInput {
  enabled: boolean;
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
  if (!input.enabled || !input.runtimeAvailable || input.busy || !input.statusFresh) return { kind: 'idle' };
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
