// ./src/lib/components/sidebar/referenceActivity.ts
/*
Purpose: Pure "what is the app doing with reference data right now?" model. The sidebar's databases panel and
the report page's slim status bar both read the same summary, so a download started from any button (the sidebar, the
report strip, the welcome screen, or automatic upkeep) is visible everywhere instead of only inside Settings.
A "plan" is the list of files one run set out to handle; it only decides whether the run is a download or an update.
The numbers a person reads come from the one catalog model (`referenceCatalogModel.ts`): the headline says
"Downloading · 4 of 9 databases ready" and then what is happening ("3 downloading · 1 indexing · 2 waiting"). It never shows a
second "N of M" for the run's own list.
Nothing here reads DNA, genotypes or profile data.
*/

import { isBusyState, type DatabaseRowView } from './referenceDatabases';
import { formatEtaLeft, formatSpeedText } from '../../utils/offlineDownloadProgress';
import { activityPhrase, type CatalogModel } from '../../utils/referenceCatalogModel';
import { aggregateFor, type InventoryState } from '../../utils/referenceInventoryReducer';

export type PlanKind = 'download' | 'update';

export interface ActivityPlan {
  kind: PlanKind;
  assetIds: string[];
  completed: string[];
}

export function startPlan(kind: PlanKind, assetIds: readonly string[]): ActivityPlan {
  return { kind, assetIds: [...new Set(assetIds)], completed: [] };
}

/** Mark one file finished (idempotent; ignores files that are not in the plan). */
export function completeAsset(plan: ActivityPlan | null, assetId: string): ActivityPlan | null {
  if (!plan || !plan.assetIds.includes(assetId) || plan.completed.includes(assetId)) return plan;
  return { ...plan, completed: [...plan.completed, assetId] };
}

/**
 * Backend runs go one file at a time, so when a new file becomes the active one the previous one is finished.
 * Returns the same plan object when nothing changes so callers can skip a state write.
 */
export function noteActiveAsset(plan: ActivityPlan | null, previous: string | null, next: string): ActivityPlan | null {
  if (!plan || !previous || previous === next) return plan;
  return completeAsset(plan, previous);
}

export type ActivityKind = 'idle' | 'download' | 'update' | 'indexing' | 'delete' | 'finishing';

export interface ReferenceActivity {
  active: boolean;
  kind: ActivityKind;
  /** "Downloading · 4 of 9 databases ready": the verb plus the one catalog headline. */
  headline: string;
  /** "Disease-linked variants · 38%". */
  detail: string;
  currentId: string | null;
  currentLabel: string | null;
  /** Current file's real percent, or null when it is not known. */
  percent: number | null;
  /** The text for the report-page button. */
  buttonLabel: string;
  /** Short, stable text for a screen-reader announcement (no percent, so it does not chatter). */
  liveText: string;
}

export const IDLE_ACTIVITY: ReferenceActivity = {
  active: false,
  kind: 'idle',
  headline: '',
  detail: '',
  currentId: null,
  currentLabel: null,
  percent: null,
  buttonLabel: '',
  liveText: '',
};

export type FinishingPhase = 'validating' | 'installed' | 'reloading' | null;

/** Everything running at once, taken together, from the catalog model: speed and time left, and the stage phrase. */
export interface ParallelSummary {
  /** Files transferring, reconnecting, indexing or waiting (from the model's counts). */
  total: number;
  /** More than one file is in a working stage, so the strip shows the stage phrase instead of one file's name. */
  parallel: boolean;
  /** Several files are moving (downloading or indexing) at the same time. */
  multi: boolean;
  /** Files queued or downloaded and waiting their turn. */
  waiting: number;
  /** "12.4 MB/s", or "Measuring…" for the first moments, or ''. */
  speedText: string;
  /** "about 3 min left" / "at least 3 min left"; '' when not known. */
  etaText: string;
  /** "3 downloading · 1 indexing · 4 waiting" (working stages only). */
  line: string;
}

/** Build the all-files summary from the catalog model and the inventory store. Pure. */
export function summarizeParallel(state: InventoryState, catalog: CatalogModel): ParallelSummary {
  const { counts } = catalog;
  const total = counts.downloading + counts.indexing + counts.waiting;
  const aggregate = aggregateFor(state, catalog.catalogs.map((entry) => entry.id));
  const speed = formatSpeedText(aggregate.speedBytesPerSecond);
  const shown = state.aggregateEtaShown?.shown ?? null;
  const eta = aggregate.etaSeconds != null ? formatEtaLeft(shown ?? aggregate.etaSeconds, aggregate.etaAtLeast) : null;
  const measuring = !speed && Object.values(state.downloads).some((sample) => sample.transferBytes >= 0 && sample.speedBytesPerSecond == null);
  return {
    total,
    parallel: total > 1,
    multi: counts.downloading + counts.indexing > 1,
    waiting: counts.waiting,
    speedText: speed ?? (measuring ? 'Measuring…' : ''),
    etaText: eta ?? '',
    line: activityPhrase({ ...counts, failed: 0, cancelled: 0 }),
  };
}

export interface ActivityInput {
  rows: readonly DatabaseRowView[];
  /** All files working right now (from the inventory store); drives the parallel summary line. */
  parallel?: ParallelSummary | null;
  /** The one catalog model; its headline ("4 of 9 databases ready") is part of the strip's headline. */
  catalog?: CatalogModel | null;
  plan: ActivityPlan | null;
  /** Label of the database being removed, if any. */
  deleting: string | null;
  finishing: FinishingPhase;
}

function currentRow(rows: readonly DatabaseRowView[]): DatabaseRowView | null {
  const busy = rows.filter((row) => row.state === 'indexing' || row.state === 'downloading' || row.state === 'retrying');
  return busy.find((row) => row.state === 'indexing') ?? busy.find((row) => row.progress?.percent != null) ?? busy[0] ?? null;
}

function withPercent(text: string, percent: number | null): string {
  return percent == null ? text : `${text} · ${percent}%`;
}

export function buildActivity(input: ActivityInput): ReferenceActivity {
  const { rows, plan, deleting, finishing } = input;
  if (deleting) {
    return {
      ...IDLE_ACTIVITY,
      active: true,
      kind: 'delete',
      headline: `Removing ${deleting}`,
      detail: 'Your DNA profiles are not touched.',
      currentLabel: deleting,
      buttonLabel: 'Removing…',
      liveText: `Removing ${deleting}.`,
    };
  }
  const current = currentRow(rows);
  const queued = rows.some((row) => row.state === 'queued');
  if (!current && !plan && !queued) {
    if (finishing) {
      return {
        ...IDLE_ACTIVITY,
        active: true,
        kind: 'finishing',
        headline: 'Updating your report',
        detail: 'Using the new data. This can take up to a minute.',
        buttonLabel: 'Updating your report…',
        liveText: 'Updating your report with the new data.',
      };
    }
    return IDLE_ACTIVITY;
  }
  const kind: ActivityKind = plan?.kind === 'update' ? 'update' : current?.state === 'indexing' ? 'indexing' : 'download';
  const verb = kind === 'update' ? 'Updating' : kind === 'indexing' ? 'Indexing' : 'Downloading';
  const parallel = input.parallel && input.parallel.total > 0 ? input.parallel : null;
  // The same headline as every other surface ("4 of 9 databases ready"); what is happening goes in the detail line.
  const headline = input.catalog && !input.catalog.unknown ? `${verb} · ${input.catalog.headline}` : verb;
  const percent = parallel && parallel.multi ? null : current?.progress?.percent ?? null;
  let detail: string;
  if (parallel && parallel.multi) {
    const bits = [parallel.line, parallel.speedText, parallel.etaText].filter(Boolean);
    detail = bits.join(' · ') || 'Working on several files at once…';
  } else if (current) {
    const stage = current.state === 'indexing' ? 'indexing' : current.state === 'retrying' ? 'reconnecting…' : 'downloading';
    const base = percent == null
      ? (current.progress?.stage === 'waiting' ? 'connecting…' : stage)
      : stage;
    // Avoid "Downloading 2 of 6 / x · downloading 38%": the verb already says it.
    const stageText = base === verb.toLowerCase() && percent != null ? `${percent}%` : withPercent(base, percent);
    const extras = [parallel?.speedText, parallel?.etaText].filter(Boolean).join(' · ');
    // Files that have not started yet are part of the same phrase ("2 waiting"), not a second counter.
    const others = parallel && parallel.waiting > 0 ? `${parallel.waiting} waiting` : '';
    detail = [`${current.label} · ${stageText}${extras && current.state !== 'indexing' ? ` · ${extras}` : ''}`, others].filter(Boolean).join(' · ');
  } else if (finishing === 'reloading' || finishing === 'validating' || finishing === 'installed') {
    detail = 'Updating your report with the new data…';
  } else {
    detail = 'Getting the next one ready…';
  }
  const label = current?.label ?? null;
  return {
    active: true,
    kind,
    headline,
    detail,
    currentId: current?.id ?? null,
    currentLabel: label,
    percent,
    buttonLabel: parallel && parallel.parallel ? `Working on ${parallel.total} files` : withPercent(verb, percent),
    liveText: label ? `${headline}. ${label}.` : `${headline}.`,
  };
}

/** True while the app is busy with downloads or indexing (not while only removing or refreshing the report). */
export function isTransferring(activity: ReferenceActivity): boolean {
  return activity.active && (activity.kind === 'download' || activity.kind === 'update' || activity.kind === 'indexing');
}

/** Rows currently doing something; used to decide whether to open the list. */
export function anyBusy(rows: readonly DatabaseRowView[]): boolean {
  return rows.some((row) => isBusyState(row.state));
}
