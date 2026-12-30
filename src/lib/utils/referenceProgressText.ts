// ./src/lib/utils/referenceProgressText.ts
/*
Purpose: Pure wording for the welcome "Step 2 · Download missing catalogs" card, built from the ONE catalog model
(`referenceCatalogModel.ts`, which owns the headline "N of 9 databases ready" and the activity phrase) and the inventory store:
the files working now (percent only when their total is known), combined
speed and time left, the one-line reason when the button is off, and the optional storage line.
Honesty rules (AGENTS.md): unknown totals get no percent and no time; resumed bytes are shown apart from live speed;
a stopped or reconnecting file is not an error.
Nothing here reads DNA, genotypes or profile data.
*/

import {
  formatEtaLeft,
  formatFileProgress,
  formatResumed,
  formatSpeedText,
  formatTransferSize,
  speedReadout,
} from './offlineDownloadProgress';
import { aggregateFor, effectiveStage, retryRemainingSeconds, type InventoryState } from './referenceInventoryReducer';
import { buildCatalogModel, CATALOG_IDS, type CatalogModel } from './referenceCatalogModel';
import { retryLine, STOPPED_TEXT } from './transferErrorText';

export interface StorageSummary {
  freeBytes: number | null;
  neededBytes: number | null;
  enough: boolean | null;
}

export interface ActiveItem {
  id: string;
  label: string;
  stage: 'downloading' | 'retrying' | 'indexing' | 'connecting';
  /** 0-100 or null when it is not known (never invented). */
  percent: number | null;
  /** One plain line: "40.1 MB of 120.0 MB · resumed 8.0 MB", a calm retry line, or the indexing state. */
  line: string;
}

export function storageLine(summary: StorageSummary | null | undefined): { text: string; warning: boolean } | null {
  if (!summary || summary.neededBytes == null || summary.neededBytes <= 0) return null;
  const needs = `needs about ${formatGigabytes(summary.neededBytes)}`;
  const free = summary.freeBytes != null ? `, ${formatGigabytes(summary.freeBytes)} free` : '';
  if (summary.enough === false) {
    return { text: `The download ${needs}${free}. That may not be enough. Free some space before you start.`, warning: true };
  }
  return { text: `The download ${needs}${free}.`, warning: false };
}

function formatGigabytes(bytes: number): string {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
  return formatTransferSize(bytes);
}

function indexingPercent(state: InventoryState, id: string): number | null {
  const info = state.imports[id];
  const reported = info?.percent;
  if (typeof reported !== 'number' || !Number.isFinite(reported)) return null;
  if (reported === 0 && (info?.rows_processed ?? 0) === 0) return null;
  return Math.max(0, Math.min(100, Math.round(reported)));
}

/** The files working right now among `ids`, with plain per-file lines. */
export function activeItems(state: InventoryState, ids: readonly string[], now: number): ActiveItem[] {
  const items: ActiveItem[] = [];
  for (const id of ids) {
    const asset = state.assets[id];
    if (!asset) continue;
    const stage = effectiveStage(state, id);
    const label = asset.label || id;
    if (stage === 'downloading') {
      const sample = state.downloads[id];
      if (!sample) {
        items.push({ id, label, stage: 'connecting', percent: null, line: 'Connecting to the source…' });
        continue;
      }
      const resumed = formatResumed(sample);
      items.push({
        id,
        label,
        stage: 'downloading',
        percent: sample.totalBytes > 0 && sample.percent >= 0 ? sample.percent : null,
        line: resumed ? `${formatFileProgress(sample)} · ${resumed}` : formatFileProgress(sample),
      });
    } else if (stage === 'checking') {
      items.push({ id, label, stage: 'connecting', percent: null, line: 'Connecting to the source…' });
    } else if (stage === 'retrying') {
      const sample = state.downloads[id];
      items.push({
        id,
        label,
        stage: 'retrying',
        percent: null,
        line: retryLine({
          kind: asset.errorKind,
          attempt: asset.attempt,
          maxAttempts: asset.maxAttempts,
          secondsLeft: retryRemainingSeconds(asset, now),
          resumePercent: sample && sample.totalBytes > 0 && sample.percent >= 0 ? sample.percent : null,
        }),
      });
    } else if (stage === 'indexing') {
      const percent = indexingPercent(state, id);
      const rows = state.imports[id]?.rows_processed ?? 0;
      items.push({
        id,
        label,
        stage: 'indexing',
        percent,
        line: rows > 0 ? `Sorting the file · ${rows.toLocaleString('en-US')} records so far` : 'Getting ready to sort the file…',
      });
    }
  }
  return items;
}

/** "12.4 MB/s · about 3 min left" (parallel downloads together), "Measuring…" for the first moments, or ''. */
export function speedAndEtaText(state: InventoryState): string {
  const aggregate = aggregateFor(state);
  const samples = Object.entries(state.downloads)
    .filter(([id]) => effectiveStage(state, id) === 'downloading')
    .map(([, sample]) => sample);
  const speed = formatSpeedText(aggregate.speedBytesPerSecond);
  const shown = state.aggregateEtaShown?.shown ?? null;
  const left = aggregate.etaSeconds != null ? formatEtaLeft(shown ?? aggregate.etaSeconds, aggregate.etaAtLeast) : null;
  if (speed) return left ? `${speed} · ${left}` : speed;
  if (samples.some((sample) => speedReadout(sample) === 'measuring')) return 'Measuring…';
  return '';
}

export interface WelcomeCatalogCard {
  /** Which wording the card uses. */
  mode: 'unknown' | 'running' | 'missing' | 'updates' | 'all_ready';
  title: string;
  /** "3 of 9 databases ready", then the rest of the hint line. */
  headline: string;
  segments: string;
  items: ActiveItem[];
  speedAndEta: string;
  /** The button is off while a run is active; `reason` says why in one line. */
  disabled: boolean;
  reason: string;
  /** Said when a press arrives while a run is active. */
  pressNote: string;
  storage: { text: string; warning: boolean } | null;
  /** The one catalog model this card was built from. */
  catalog: CatalogModel;
}

export const RUNNING_REASON = 'A download is running. Its progress is shown here and in Details under Reference data.';
export const RUNNING_PRESS_NOTE = 'A download is already running. Its progress is shown on this card and in Details under Reference data on the left.';

export function welcomeCatalogCard(
  state: InventoryState,
  options: { storage?: StorageSummary | null; now: number; catalog?: CatalogModel },
): WelcomeCatalogCard {
  const catalog = options.catalog ?? buildCatalogModel(state);
  const { counts } = catalog;
  const storage = counts.missing > 0 ? storageLine(options.storage) : null;
  const base = {
    items: [] as ActiveItem[],
    speedAndEta: '',
    disabled: false,
    reason: '',
    pressNote: '',
    storage,
    catalog,
  };
  if (catalog.unknown) {
    return {
      ...base,
      mode: 'unknown',
      title: 'Checking reference databases',
      headline: catalog.headline,
      segments: '',
      storage: null,
    };
  }
  if (catalog.active) {
    return {
      ...base,
      mode: 'running',
      title: 'Downloading catalogs',
      headline: catalog.headline,
      segments: catalog.activity,
      items: activeItems(state, CATALOG_IDS, options.now),
      speedAndEta: speedAndEtaText(state),
      disabled: true,
      reason: RUNNING_REASON,
      pressNote: RUNNING_PRESS_NOTE,
    };
  }
  if (counts.missing > 0) {
    return {
      ...base,
      mode: 'missing',
      title: 'Download missing catalogs',
      headline: `${catalog.headline} · ${counts.missing} still missing`,
      segments: catalog.activity,
    };
  }
  if (counts.needsIndex > 0) {
    return {
      ...base,
      mode: 'missing',
      title: 'Index downloaded files',
      headline: `${catalog.headline} · ${counts.needsIndex} downloaded, not indexed yet`,
      segments: catalog.activity,
    };
  }
  if (counts.updates > 0) {
    return {
      ...base,
      mode: 'updates',
      title: 'Review catalog updates',
      headline: `${catalog.headline} · ${counts.updates} update${counts.updates === 1 ? '' : 's'} available; downloads happen only after you choose them`,
      segments: '',
    };
  }
  return { ...base, mode: 'all_ready', title: 'Manage reference catalogs', headline: catalog.headline, segments: '' };
}

export { STOPPED_TEXT };
