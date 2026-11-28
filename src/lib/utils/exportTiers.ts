// ./src/lib/utils/exportTiers.ts
import type { EvaluatedMarker } from '../types/genomics';

/**
 * One classification shared by every export so the personal report, clinician
 * handoff, AI review, and JSON can never disagree about what a row means.
 *
 * - notable: evaluated, with a signal worth reading (full detail).
 * - quiet: evaluated, no notable signal (compact audit row).
 * - not_evaluated: no scored conclusion; never a negative (counted and grouped).
 * - no_data: the marker is not on this DNA file (counted, never a finding).
 */
export type ExportTier = 'notable' | 'quiet' | 'not_evaluated' | 'no_data';

export interface TieredEntry {
  section: string;
  marker: EvaluatedMarker;
  tier: ExportTier;
}

export interface TierCounts {
  notable: number;
  quiet: number;
  not_evaluated: number;
  no_data: number;
}

export function markerTier(marker: EvaluatedMarker): ExportTier {
  if (marker.assertion_status === 'NotEvaluated' || marker.severity_class === 'not_evaluated') {
    return 'not_evaluated';
  }
  // Absent from the file: checked before the generic "interpretation not allowed" case,
  // because a marker with no call also has interpretation_allowed === false.
  if (marker.severity_class === 'no_data') return 'no_data';
  if (marker.interpretation_allowed === false) return 'not_evaluated';
  if (marker.severity_class === 'benign') return 'quiet';
  return 'notable';
}

export function tierEntries(
  sections: ReadonlyArray<{ name: string; markers: EvaluatedMarker[] }>,
): TieredEntry[] {
  return sections.flatMap((section) =>
    section.markers.map((marker) => ({ section: section.name, marker, tier: markerTier(marker) })),
  );
}

export function entriesOfTier(entries: readonly TieredEntry[], tier: ExportTier): TieredEntry[] {
  return entries.filter((entry) => entry.tier === tier);
}

/** A marker can be asserted by several packs; readers count it once. */
export function markerKey(marker: EvaluatedMarker): string {
  return `${(marker.gene || '').trim()}|${(marker.rsid || marker.link_id || '').trim()}`;
}

export function uniqueMarkers(entries: readonly TieredEntry[]): TieredEntry[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const key = markerKey(entry.marker);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Counts distinct markers per tier, not pack assertions. */
export function countTiers(entries: readonly TieredEntry[]): TierCounts {
  const counts: TierCounts = { notable: 0, quiet: 0, not_evaluated: 0, no_data: 0 };
  for (const tier of ['notable', 'quiet', 'not_evaluated', 'no_data'] as const) {
    counts[tier] = uniqueMarkers(entries.filter((entry) => entry.tier === tier)).length;
  }
  return counts;
}

/** Short, specific reason a row produced no conclusion. Never says "negative". */
export function notEvaluatedReason(marker: EvaluatedMarker): string {
  if (/allele reference unavailable/i.test(marker.impact || '')) {
    return 'Forward-strand reference allele unavailable';
  }
  if (marker.variant_type && marker.variant_type !== 'snp') {
    return `Non-SNP assertion (${marker.variant_type}) needs an assay-specific rule`;
  }
  if (marker.interpretation_allowed === false && marker.assertion_status !== 'NotEvaluated') {
    return 'Call blocked until the allele or strand is verified';
  }
  return 'No matchable allele rule for this marker';
}

export function groupByReason(entries: readonly TieredEntry[]): Array<{ reason: string; entries: TieredEntry[] }> {
  const groups = new Map<string, TieredEntry[]>();
  for (const entry of uniqueMarkers(entries)) {
    const reason = notEvaluatedReason(entry.marker);
    const list = groups.get(reason) ?? [];
    list.push(entry);
    groups.set(reason, list);
  }
  return [...groups.entries()]
    .map(([reason, list]) => ({ reason, entries: list }))
    .sort((a, b) => b.entries.length - a.entries.length || a.reason.localeCompare(b.reason));
}

const REFERENCE_ID = /REF-[A-F0-9]{8}/g;

/** Reference IDs actually cited in rendered text or serialized JSON. */
export function citedReferenceIds(content: string): Set<string> {
  return new Set(content.match(REFERENCE_ID) ?? []);
}
