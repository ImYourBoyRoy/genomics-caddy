// ./src/lib/utils/reportSummarySelection.ts
/*
Module Docstring:
Purpose: the pure helpers behind the "typical person" gate, the effect-size floor, the burden order and the two calm
wording lines of "Your summary" (policy and thresholds: SELECTION_RULES in reportSummaryRules.ts, rule 10).
Run: the engine calls selectionMarkersOf(sources) once per finding; reportSummary.ts reads the result per card.
Inputs: copy counts, the pack row's optional `effect_allele_frequency`, its checked `effect_evidence` and the
person's optional ancestry group. Outputs: booleans, a frequency, and an ordering number that is never shown.
Safety: reads no genotype letters. Everything here only DECIDES WHICH qualifying cards may fill a ranked slot and
in what order; it never creates, drops or rewrites a result, and never produces a risk probability or a score. A
marker without a frequency or without a comparable curated odds ratio is "unknown" and is never held back.
*/

import type { EffectAlleleFrequency, EffectEvidence, MarkerSource } from '../types/genomics';
import type { AncestryGroup, SelectionMarker } from './reportSummary.types';
import { ANCESTRY_GROUPS, SELECTION_RULES } from './reportSummaryRules';

const EPSILON = 1e-9;

/** True for one of the five groups a person may choose. */
export function isAncestryGroup(value: unknown): value is AncestryGroup {
  return typeof value === 'string' && (ANCESTRY_GROUPS as readonly string[]).includes(value);
}

/** The valid (finite, 0 to 1) per-group frequencies of a pack row, or undefined when it has none. */
export function validFrequencies(value: EffectAlleleFrequency | null | undefined): Partial<Record<AncestryGroup, number>> | undefined {
  const populations = value?.populations as Partial<Record<string, unknown>> | undefined;
  if (!populations || typeof populations !== 'object') return undefined;
  const found: Partial<Record<AncestryGroup, number>> = {};
  for (const group of ANCESTRY_GROUPS) {
    const frequency = populations[group];
    if (typeof frequency === 'number' && Number.isFinite(frequency) && frequency >= 0 && frequency <= 1) found[group] = frequency;
  }
  return Object.keys(found).length > 0 ? found : undefined;
}

/**
 * The effect-allele frequency to judge the person against: their own group when chosen and listed, otherwise the
 * AVERAGE of the groups the row lists (EUR is never assumed). Null when the row has no frequency.
 */
export function groupFrequency(
  frequency: Partial<Record<AncestryGroup, number>> | undefined,
  ancestry: AncestryGroup | null | undefined,
): number | null {
  if (!frequency) return null;
  if (isAncestryGroup(ancestry) && typeof frequency[ancestry] === 'number') return frequency[ancestry] as number;
  const values = ANCESTRY_GROUPS.map((group) => frequency[group]).filter((value): value is number => typeof value === 'number');
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

/** How far above the typical person's carried copies (2p) this person is. Null when the frequency or the count is unknown. */
export function excessCopies(marker: SelectionMarker, ancestry: AncestryGroup | null | undefined): number | null {
  const p = groupFrequency(marker.frequency, ancestry);
  return p === null || marker.copies === null ? null : marker.copies - 2 * p;
}

/**
 * The highest comparable curated odds ratio on a row, or null. Comparable means a source-checked "OR" stated per
 * copy under an additive (or unspecified) model, or for one copy versus none, for the row's own effect allele and above
 * 1 (an estimate of 1 or less is read as stated for the other allele and ignored). Two-copy contrasts, recessive or
 * dominant models, lower bounds ("more than"), other measures and unverified records are ignored, so they never
 * count as "small". Never reads a GWAS Catalog median.
 */
export function usableOddsRatio(marker: { effect_evidence?: readonly EffectEvidence[] | null; effect_allele?: string | null }): number | null {
  let best: number | null = null;
  for (const record of marker.effect_evidence ?? []) {
    if (record.measure !== 'OR' || record.verification_status !== 'primary_source_checked' || record.estimate_qualifier) continue;
    const estimate = record.estimate;
    if (typeof estimate !== 'number' || !Number.isFinite(estimate) || estimate <= 1) continue;
    const model = record.inheritance_model ?? null;
    const comparable = (record.contrast === 'per_copy' && (model === null || model === 'additive' || model === 'unspecified'))
      || (record.contrast === 'one_copy_vs_none' && model !== 'recessive');
    if (!comparable) continue;
    const statedFor = String(record.estimate_allele ?? '').trim().toUpperCase();
    if (statedFor && statedFor !== String(marker.effect_allele ?? '').trim().toUpperCase()) continue;
    if (best === null || estimate > best) best = estimate;
  }
  return best;
}

const EUROPEAN_TEXT = /european|caucasian/i;
/** Word-start anchored so "Caucasian" is not read as "Asian". */
const OTHER_ANCESTRY_TEXT = /\b(?:african|afro|asian|chinese|japanese|korean|hispanic|latino|latina|latin american|indian|arab|middle east|pacific|oceanian|native american|indigenous)/i;
const MIXED_STUDY_TEXT = /multi[- ]?ancestr|multi[- ]?ethnic|trans[- ]?ancestr|trans[- ]?ethnic|pan[- ]?ancestr|diverse|all ancestries|mixed ancestr|global|worldwide/i;

/**
 * True only when the row's OWN evidence text (study populations, source names and notes) names European (or
 * Caucasian) ancestry and none of that text names another ancestry or a mixed or multi-ancestry study.
 */
export function studiesEuropeanOnly(marker: { effect_evidence?: readonly EffectEvidence[] | null; sources?: readonly MarkerSource[] | null }): boolean {
  const texts = [
    ...(marker.effect_evidence ?? []).map((record) => record.population),
    ...(marker.sources ?? []).flatMap((source) => [source.name, source.notes]),
  ].map((text) => String(text ?? '').trim()).filter(Boolean);
  return texts.some((text) => EUROPEAN_TEXT.test(text))
    && !texts.some((text) => OTHER_ANCESTRY_TEXT.test(text) || MIXED_STUDY_TEXT.test(text));
}

/** The slice of an evaluated marker the selection reads. */
export interface SelectionSourceMarker {
  rsid?: string | null;
  effect_count?: number | null;
  effect_allele?: string | null;
  effect_magnitude?: string | null;
  effect_allele_frequency?: EffectAlleleFrequency | null;
  effect_evidence?: readonly EffectEvidence[] | null;
  sources?: readonly MarkerSource[] | null;
}

export function selectionMarkerOf(marker: SelectionSourceMarker): SelectionMarker {
  const frequency = validFrequencies(marker.effect_allele_frequency);
  const oddsRatio = usableOddsRatio(marker);
  const copies = typeof marker.effect_count === 'number' && Number.isFinite(marker.effect_count) ? marker.effect_count : null;
  return {
    rsid: String(marker.rsid ?? ''),
    copies,
    ...(frequency ? { frequency } : {}),
    ...(oddsRatio !== null ? { odds_ratio: oddsRatio } : {}),
    ...(String(marker.effect_magnitude ?? '').trim().toLowerCase() === 'large' ? { large: true as const } : {}),
    ...(studiesEuropeanOnly(marker) ? { european_only: true as const } : {}),
  };
}

/**
 * Every carried source marker of a finding as a SelectionMarker, or undefined when none of them has anything the
 * rules read (no frequency, no usable odds ratio, not large, not European-only). Leaving it out keeps a finding
 * without any such data exactly as it was before these rules existed.
 */
export function selectionMarkersOf(markers: readonly SelectionSourceMarker[]): SelectionMarker[] | undefined {
  const all = markers.map(selectionMarkerOf);
  const informative = all.some((marker) => marker.frequency || marker.odds_ratio !== undefined || marker.large || marker.european_only);
  return informative ? all : undefined;
}

/** The gate for ONE marker: typical-person (`copies - 2p`) and effect-size floor. Unknown values pass. */
export function markerQualifiesAsRanked(marker: SelectionMarker, ancestry: AncestryGroup | null | undefined): boolean {
  const excess = excessCopies(marker, ancestry);
  if (excess !== null && excess < SELECTION_RULES.typicalPersonMinExcess - EPSILON) return false;
  if (marker.odds_ratio !== undefined && marker.odds_ratio < SELECTION_RULES.minPerAlleleOddsRatio - EPSILON) return false;
  return true;
}

/**
 * Card level: it may fill a ranked slot when at least one carried marker qualifies, or no marker carries data. An
 * exempt card (clinically flagged, confirm-first, curator-large, high-risk) always may.
 */
export function cardQualifiesAsRanked(
  markers: readonly SelectionMarker[],
  ancestry: AncestryGroup | null | undefined,
  exempt: boolean,
): boolean {
  if (exempt || markers.length === 0) return true;
  return markers.some((marker) => markerQualifiesAsRanked(marker, ancestry));
}

/**
 * Ordering number for personal-risk cards of the same size: the sum, over carried markers that have BOTH a
 * frequency and a comparable curated odds ratio, of (copies - 2p, not below 0) x ln(odds ratio). Null when no marker
 * has both. It is only compared, never shown, and it is not a risk estimate or a polygenic score.
 */
export function burdenOrder(markers: readonly SelectionMarker[], ancestry: AncestryGroup | null | undefined): number | null {
  const bestByRsid = new Map<string, number>();
  markers.forEach((marker, index) => {
    const excess = excessCopies(marker, ancestry);
    if (excess === null || marker.odds_ratio === undefined) return;
    const part = Math.max(0, excess) * Math.log(marker.odds_ratio);
    const key = marker.rsid || `marker:${index}`;
    bestByRsid.set(key, Math.max(bestByRsid.get(key) ?? 0, part));
  });
  if (bestByRsid.size === 0) return null;
  return [...bestByRsid.values()].reduce((sum, part) => sum + part, 0);
}

/** True when the lead marker's frequency in the person's group is common (at or above SELECTION_RULES.commonAlleleFrequency). */
export function isCommonInGroup(marker: SelectionMarker | undefined, ancestry: AncestryGroup | null | undefined): boolean {
  const p = marker ? groupFrequency(marker.frequency, ancestry) : null;
  return p !== null && p >= SELECTION_RULES.commonAlleleFrequency - EPSILON;
}
