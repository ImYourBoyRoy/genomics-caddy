// ./src/lib/components/databases/databasesGuide.ts
/*
Purpose: Decide the ONE thing to tell a person about the reference databases right now, and the one button that does it.
The Databases page, the setup guide and the sidebar all read this, so they can never disagree.
Inputs: the view the sidebar publishes (it owns every download) and the shared activity. Outputs: plain text and an action id.
Honesty rules (AGENTS.md): counts come from the catalog model; progress numbers come from the activity as they are.
Nothing here reads DNA, genotypes or profile data.
*/

import { CATALOG_TOTAL, type CatalogModel } from '../../utils/referenceCatalogModel';
import type { ReferenceUpdateMode } from '../../utils/referenceAutoPrefs';
import { LOCK_REASON, type ActionLock, type DatabaseRowView } from '../sidebar/referenceDatabases';
import type { ReferenceActivity } from '../sidebar/referenceActivity';

/** What the sidebar publishes about the databases. */
export interface DatabasesView {
  rows: DatabaseRowView[];
  /** The one catalog model: every count and the headline come from it (nine files, never the number of rows). */
  catalog: CatalogModel;
  /** A remote update check is running. It never blocks a button. */
  checking: boolean;
  lock: ActionLock | null;
  mode: ReferenceUpdateMode;
  autoNote: string;
  /** A short message after a button press. */
  notice: string;
}

export type GuideActionId = 'download' | 'index' | 'update' | 'check';

export interface DatabasesGuide {
  kind: 'checking' | 'working' | 'fix' | 'download' | 'index' | 'update' | 'ready' | 'unavailable';
  tone: 'ok' | 'busy' | 'update' | 'attention';
  title: string;
  body: string;
  action: { id: GuideActionId; label: string; enabled: boolean; disabledReason: string | null } | null;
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
  if (!view || view.catalog.unknown || view.lock === 'inventory') {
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
  const { missing, needsIndex = 0, updates } = view.catalog.counts;

  if (failed.length > 0) {
    return {
      kind: 'fix',
      tone: 'attention',
      title: failed.length === 1 ? `${failed[0].label} did not finish` : 'Some databases did not finish',
      body: 'What you already have still works. Each database says what went wrong.',
      action: { id: missing > 0 ? 'download' : needsIndex > 0 ? 'index' : updates > 0 ? 'update' : 'check', label: 'Try again', enabled, disabledReason },
    };
  }
  if (missing > 0) {
    return {
      kind: 'download',
      tone: 'attention',
      title: `Download ${databases(missing)} to complete your report`,
      body: 'One press gets everything. The large files can take a while, and you can keep using the app.',
      action: { id: 'download', label: `Download ${databases(missing)}`, enabled, disabledReason },
    };
  }
  if (needsIndex > 0) {
    const files = `${needsIndex} downloaded ${needsIndex === 1 ? 'file' : 'files'}`;
    return {
      kind: 'index',
      tone: 'attention',
      title: `Index ${files} to complete your report`,
      body: 'They are already on this computer, so nothing is downloaded. Large files can take a while.',
      action: { id: 'index', label: `Index ${files}`, enabled, disabledReason },
    };
  }
  if (updates > 0) {
    return {
      kind: 'update',
      tone: 'update',
      title: `Newer data is ready for ${databases(updates)}`,
      body: 'Your current copies keep working until the new ones are in place.',
      action: { id: 'update', label: `Update ${databases(updates)}`, enabled, disabledReason },
    };
  }
  return {
    kind: 'ready',
    tone: 'ok',
    title: `All ${CATALOG_TOTAL} databases are ready`,
    body: 'There is nothing you need to do. Your report uses them automatically.',
    action: view.checking
      ? { id: 'check', label: 'Checking…', enabled: false, disabledReason: null }
      : { id: 'check', label: 'Check for updates', enabled, disabledReason },
  };
}
