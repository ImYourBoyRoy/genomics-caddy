// ./src/lib/utils/referenceRefresh.ts
/*
Purpose: The rules for re-reading reference-data status without piling up work or losing what is known: one read at a
time with one trailing re-read, the delays after a failed local read, and keeping a field the backend could not read.
Pure: no DOM, no Tauri. Nothing here reads DNA, genotypes or profile data.
*/

import type { ReferenceStatusDetails } from '../api/tauri';

/** Single flight: calls made while a run is in flight share it, and together cause exactly one more run after it. */
export function coalesced(run: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null;
  let again = false;
  return () => {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          await Promise.resolve().then(run);
        } while (again);
      } finally {
        running = null;
      }
    })();
    return running;
  };
}

const LOCAL_READ_RETRY_DELAYS_MS = [1_000, 3_000, 10_000, 30_000] as const;

/**
 * When to read the local inventory again after `failures` earlier failed reads. Until a first read succeeds it keeps
 * trying (the app is still "checking"); afterwards it gives up after the last delay and keeps what it knows.
 */
export function localReadRetryDelayMs(failures: number, seeded: boolean): number | null {
  if (seeded && failures >= LOCAL_READ_RETRY_DELAYS_MS.length) return null;
  return LOCAL_READ_RETRY_DELAYS_MS[Math.min(failures, LOCAL_READ_RETRY_DELAYS_MS.length - 1)];
}

/** A `null` field was not readable this time: keep the previous value instead of showing it as absent. */
export function mergeReferenceDetails(
  previous: ReferenceStatusDetails | null,
  next: ReferenceStatusDetails,
): ReferenceStatusDetails {
  if (!previous) return next;
  const known = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== null));
  const merged = { ...previous, ...known } as ReferenceStatusDetails;
  // "Never indexed" is a real null once the database is known to be empty.
  if (next.clinvar_indexed_rows === 0) merged.clinvar_last_indexed = next.clinvar_last_indexed;
  return merged;
}
