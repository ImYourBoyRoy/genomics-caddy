// ./src/lib/components/sidebar/referenceActivity.ts
/*
Purpose: Pure "what is the app doing with reference data right now?" model. The sidebar's sticky activity strip and
the report page's catalog strip both read the same summary, so a download started from any button (the sidebar, the
report strip, the welcome screen, or automatic upkeep) is visible everywhere instead of only inside Settings.
A "plan" is the list of files one run set out to handle; `done` counts the ones that finished, so the line can say
"Downloading 2 of 6" without guessing.
Nothing here reads DNA, genotypes or profile data.
*/

import { isBusyState, type DatabaseRowView } from './referenceDatabases';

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
  /** "Downloading 2 of 6". */
  headline: string;
  /** "Disease-linked variants · 38%". */
  detail: string;
  currentId: string | null;
  currentLabel: string | null;
  /** Files finished and files in the run (0 when there is no list). */
  done: number;
  total: number;
  /** Position to show: files finished plus the one in progress. */
  step: number;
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
  done: 0,
  total: 0,
  step: 0,
  percent: null,
  buttonLabel: '',
  liveText: '',
};

export type FinishingPhase = 'validating' | 'installed' | 'reloading' | null;

export interface ActivityInput {
  rows: readonly DatabaseRowView[];
  plan: ActivityPlan | null;
  /** Label of the database being removed, if any. */
  deleting: string | null;
  finishing: FinishingPhase;
}

function currentRow(rows: readonly DatabaseRowView[]): DatabaseRowView | null {
  const busy = rows.filter((row) => row.state === 'indexing' || row.state === 'downloading');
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
  const total = plan?.assetIds.length ?? 0;
  const done = Math.min(plan?.completed.length ?? 0, total);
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
  const step = total > 0 ? Math.min(done + 1, total) : 0;
  const verb = kind === 'update' ? 'Updating' : kind === 'indexing' ? 'Indexing' : 'Downloading';
  const headline = total > 1 ? `${verb} ${step} of ${total}` : verb;
  const percent = current?.progress?.percent ?? null;
  let detail: string;
  if (current) {
    const stage = current.state === 'indexing' ? 'indexing' : 'downloading';
    const base = percent == null
      ? (current.progress?.stage === 'waiting' ? 'connecting…' : stage)
      : stage;
    // Avoid "Downloading 2 of 6 / x · downloading 38%": the verb already says it.
    const stageText = base === verb.toLowerCase() && percent != null ? `${percent}%` : withPercent(base, percent);
    detail = `${current.label} · ${stageText}`;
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
    done,
    total,
    step,
    percent,
    buttonLabel: withPercent(headline, percent),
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
