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

export type CardAction = { kind: 'download' | 'index' | 'update'; label: string } | null;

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

const BUSY_TITLE: Record<ActivityKind, string> = {
  idle: 'Working…',
  download: 'Downloading…',
  update: 'Updating…',
  indexing: 'Getting files ready…',
  delete: 'Removing…',
  finishing: 'Finishing up…',
};

export function referenceDataCardStatus(input: ReferenceDataCardInput): ReferenceDataCardStatus {
  const { catalog, activity, checking, attention, checkIssue } = input;
  const { missing, needsIndex, updates } = catalog.counts;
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
  const retryAction: CardAction =
    missing > 0 ? { kind: 'download', label: 'Download missing' }
    : needsIndex > 0 ? { kind: 'index', label: 'Index now' }
    : null;
  if (attention) {
    return {
      title: 'Needs attention',
      sub: 'Something did not finish. See all databases for what went wrong.',
      tone: 'attention',
      action: retryAction,
    };
  }
  const checkNote = checkIssue ? ' The last check for updates did not finish.' : '';
  if (missing > 0 || needsIndex > 0) {
    const waiting = needsIndex === 1 ? '1 downloaded file needs indexing' : `${needsIndex} downloaded files need indexing`;
    const problem = missing > 0
      ? `${missing === 1 ? '1 database is' : `${missing} databases are`} still missing${needsIndex > 0 ? ` and ${waiting}` : ''}`
      : waiting;
    return {
      title: catalog.headline,
      sub: `${problem}, so your report finds fewer matches.${checkNote}`,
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
