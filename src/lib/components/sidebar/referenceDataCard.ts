// ./src/lib/components/sidebar/referenceDataCard.ts
/*
Purpose: The plain wording of the sidebar's one "Reference data" card: a one-line status ("All set", "4 of 9 databases ready",
"Downloading…"), one calm sentence under it, and the single primary action when something is missing or newer.
Every number comes from the one catalog model (`referenceCatalogModel.ts`); this file counts nothing itself.
Why pure: so each state and its wording can be unit-tested without the sidebar.
Nothing here reads DNA, genotypes or profile data.
*/

import { CATALOG_TOTAL, type CatalogModel, type CatalogTone } from '../../utils/referenceCatalogModel';
import type { ActivityKind, ReferenceActivity } from './referenceActivity';

export type CardAction = { kind: 'download' | 'update'; label: string } | null;

export interface ReferenceDataCardInput {
  catalog: CatalogModel;
  activity: ReferenceActivity;
  /** A remote update check is running. */
  checking: boolean;
  /** A database failed or needs another try (a row with an error or "needs attention"). */
  attention: boolean;
  /** The last update check (app, marker packs or databases) did not finish. */
  checkIssue: boolean;
}

export interface ReferenceDataCardStatus {
  /** The one-line status. */
  title: string;
  /** One calm sentence under it. */
  sub: string;
  tone: CatalogTone;
  /** The single primary action, or null when there is nothing to do or a run is in progress. */
  action: CardAction;
}

/** Shown inside Details: where these files come from and that fetching them sends no DNA anywhere. */
export const REFERENCE_PRIVACY_NOTE = 'These are public files. Downloading them does not send your DNA anywhere.';

const BUSY_TITLE: Record<ActivityKind, string> = {
  idle: 'Working…',
  download: 'Downloading…',
  update: 'Updating…',
  indexing: 'Getting files ready…',
  delete: 'Removing…',
  finishing: 'Finishing up…',
};

/**
 * Whether the Details accordion should open by itself: only while a run is in the foreground. A failure that
 * stays (the publisher cannot be reached, say) is said in the card's own status line and does not push the long
 * list of databases open every time the app starts.
 */
export function detailsShouldOpen(input: { transferring: boolean; quietUpkeep: boolean }): boolean {
  return input.transferring && !input.quietUpkeep;
}

export function referenceDataCardStatus(input: ReferenceDataCardInput): ReferenceDataCardStatus {
  const { catalog, activity, checking, attention, checkIssue } = input;
  const { missing, updates } = catalog.counts;
  if (catalog.unknown) {
    return { title: 'Checking…', sub: 'Looking at what is on this computer.', tone: 'idle', action: null };
  }
  if (activity.active || catalog.active) {
    return {
      title: BUSY_TITLE[activity.active ? activity.kind : 'download'],
      sub: activity.detail || catalog.activity || 'This can take a few minutes. Your report keeps working.',
      tone: 'busy',
      action: null,
    };
  }
  const retryAction: CardAction = missing > 0 ? { kind: 'download', label: 'Download missing' } : null;
  if (attention) {
    return {
      title: 'Needs attention',
      sub: 'Something did not finish. Open Details to try again.',
      tone: 'attention',
      action: retryAction,
    };
  }
  const checkNote = checkIssue ? ' The last check for updates did not finish.' : '';
  if (missing > 0) {
    return {
      title: catalog.headline,
      sub: `${missing === 1 ? '1 database is' : `${missing} databases are`} still missing, so your report finds fewer matches.${checkNote}`,
      tone: 'attention',
      action: retryAction,
    };
  }
  if (updates > 0) {
    return {
      title: updates === 1 ? '1 update available' : `${updates} updates available`,
      sub: `What you have keeps working. Update when it suits you.${checkNote}`,
      tone: 'update',
      action: { kind: 'update', label: updates === 1 ? 'Update' : 'Update all' },
    };
  }
  return {
    title: 'All set',
    sub: checking
      ? 'Checking for updates…'
      : `All ${CATALOG_TOTAL} databases are ready on this computer.${checkNote}`,
    tone: 'ok',
    action: null,
  };
}
