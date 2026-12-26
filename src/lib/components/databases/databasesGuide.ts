// ./src/lib/components/databases/databasesGuide.ts
/*
Purpose: Decide the ONE thing to tell a person about the reference databases right now, and the one button that does it.
The Databases page, the setup guide and the sidebar all read this, so they can never disagree.
Inputs: the view the sidebar publishes (it owns every download) and the shared activity. Outputs: plain text and an action id.
Honesty rules (AGENTS.md): an unknown size is left out, never guessed; progress numbers come from the activity as they are.
Nothing here reads DNA, genotypes or profile data.
*/

import type { OfflineUpdateCheck } from '../../types/research';
import { formatTransferSize } from '../../utils/offlineDownloadProgress';
import { LOCK_REASON, indexAssets, type ActionLock, type DatabaseRowView, type DatabaseSummary } from '../sidebar/referenceDatabases';
import type { ReferenceActivity } from '../sidebar/referenceActivity';

/** What the sidebar publishes about the databases. */
export interface DatabasesView {
  rows: DatabaseRowView[];
  summary: DatabaseSummary;
  /** Bytes still to fetch, or null when any size is unknown. */
  missingBytes: number | null;
  checking: boolean;
  lock: ActionLock | null;
  autoEnabled: boolean;
  autoNote: string;
  /** A short message after a button press. */
  notice: string;
}

export type GuideActionId = 'download' | 'update' | 'check';

export interface DatabasesGuide {
  kind: 'checking' | 'working' | 'fix' | 'download' | 'update' | 'ready' | 'unavailable';
  tone: 'ok' | 'busy' | 'update' | 'attention';
  title: string;
  body: string;
  action: { id: GuideActionId; label: string; enabled: boolean; disabledReason: string | null } | null;
}

/** Total size of the files not on disk yet. Null when one of them has no known size, so no total is made up. */
export function missingDownloadBytes(status: OfflineUpdateCheck | null, missingIds: readonly string[]): number | null {
  const assets = indexAssets(status);
  let total = 0;
  for (const id of missingIds) {
    const asset = assets[id];
    if (!asset) return null;
    if (asset.local_present) continue;
    if (!asset.remote_content_length || asset.remote_content_length <= 0) return null;
    total += asset.remote_content_length;
  }
  return total > 0 ? total : null;
}

const databases = (count: number): string => `${count} ${count === 1 ? 'database' : 'databases'}`;

export function databasesGuide(view: DatabasesView | null, activity: ReferenceActivity): DatabasesGuide {
  if (activity.active) {
    return {
      kind: 'working',
      tone: 'busy',
      title: activity.headline,
      body: 'You can keep using the app while this runs. If you close the app, a partly saved download picks up where it left off.',
      action: null,
    };
  }
  if (view?.lock === 'no_runtime') {
    return { kind: 'unavailable', tone: 'attention', title: 'Open the desktop app', body: LOCK_REASON.no_runtime, action: null };
  }
  if (!view || view.checking || view.lock === 'status_unknown' || view.rows.every((row) => row.state === 'checking')) {
    return {
      kind: 'checking',
      tone: 'busy',
      title: 'Checking what is on this computer…',
      body: 'This takes a moment. Nothing is being downloaded.',
      action: null,
    };
  }

  const enabled = view.lock === null;
  const disabledReason = view.lock ? LOCK_REASON[view.lock] : null;
  const failed = view.rows.filter((row) => row.error !== null);
  const toFetch = view.rows.filter((row) => row.assetsToFetch.length > 0);

  const toUpdate = view.rows.filter((row) => row.assetsToUpdate.length > 0);

  if (failed.length > 0) {
    return {
      kind: 'fix',
      tone: 'attention',
      title: `${databases(failed.length)} did not finish`,
      body: 'What you already have still works. Each database says what went wrong.',
      action: { id: toFetch.length > 0 ? 'download' : toUpdate.length > 0 ? 'update' : 'check', label: 'Try again', enabled, disabledReason },
    };
  }
  if (toFetch.length > 0) {
    const size = view.missingBytes === null ? '' : ` (about ${formatTransferSize(view.missingBytes)})`;
    return {
      kind: 'download',
      tone: 'attention',
      title: `Download ${databases(toFetch.length)} to complete your report`,
      body: `One press gets everything${size}, one file at a time. The large ones can take a while.`,
      action: { id: 'download', label: `Download ${databases(toFetch.length)}`, enabled, disabledReason },
    };
  }
  if (toUpdate.length > 0) {
    return {
      kind: 'update',
      tone: 'update',
      title: `Newer data is ready for ${databases(toUpdate.length)}`,
      body: 'Your current copies keep working until the new ones are in place.',
      action: { id: 'update', label: `Update ${databases(toUpdate.length)}`, enabled, disabledReason },
    };
  }
  return {
    kind: 'ready',
    tone: 'ok',
    title: `All ${view.summary.total} databases are ready`,
    body: 'There is nothing you need to do. Your report uses them automatically.',
    action: { id: 'check', label: 'Check for updates', enabled, disabledReason },
  };
}
