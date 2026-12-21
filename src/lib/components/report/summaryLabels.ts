/*
Purpose: Plain-language labels shared by the "Your summary" components and the food theme card, so the
confidence, kind and benefit wording is written once.
Inputs: the SummaryConfidence, SummaryConcernKind and FoodBenefitArea contract types.
Outputs: label maps and two tiny helpers. No store access, no genotype values.
Notes: Every confidence label is TEXT. The marks are decoration for sighted readers; meaning never
depends on color or on the marks alone (a11y rule in AGENTS.md).
*/

import type { FoodBenefitArea } from '../../utils/foodGuide.types';
import type { SummaryConcern, SummaryConcernKind, SummaryConfidence } from '../../utils/reportSummary.types';

export const CONFIDENCE_LABELS: Record<SummaryConfidence, string> = {
  strong: 'Strong evidence',
  moderate: 'Moderate evidence',
  early: 'Early evidence',
};

/**
 * The short label on an evidence pill: "Evidence: moderate". The level comes first so five equal pills read as one fact,
 * and the pill is a button that reveals CONFIDENCE_MEANINGS (see ConfidencePill.svelte).
 */
export const CONFIDENCE_PILL_LABELS: Record<SummaryConfidence, string> = {
  strong: 'Evidence: strong',
  moderate: 'Evidence: moderate',
  early: 'Evidence: early',
};

/**
 * What each level means, in one calm sentence (grade 5 to 8). Evidence says how well studies back the link between a
 * DNA spot and a trait; it is never the person's own chance of getting anything.
 */
export const CONFIDENCE_MEANINGS: Record<SummaryConfidence, string> = {
  strong: 'Many studies agree and the link has held up when others checked it. It is still a tendency, not a certainty.',
  moderate: 'Several studies agree, but the link is not yet strong. Treat it as a tendency, not a certainty.',
  early: 'Only a few studies so far, or an early idea. It is a first sign that needs more research.',
};

/** The same meaning as a short phrase for the one shared line above a list ("All five rest on moderate evidence (...)"). */
export const CONFIDENCE_GISTS: Record<SummaryConfidence, string> = {
  strong: 'many studies agree',
  moderate: 'several studies agree, not yet strong',
  early: 'a first sign from a few studies',
};

/** Filled and empty dots, decoration only (aria-hidden where used). */
export const CONFIDENCE_MARKS: Record<SummaryConfidence, string> = {
  strong: '●●●',
  moderate: '●●○',
  early: '●○○',
};

export const KIND_LABELS: Record<SummaryConcernKind, string> = {
  'confirm-first': 'Confirm first',
  'personal-risk': 'About you',
  medicine: 'Medicine-related',
  habit: 'Everyday habit',
};

/**
 * How big the effect is in the studies behind a result (the pack's own severity class), as plain TEXT. It is
 * never a chance of getting anything and never color only. The engine may leave it out: use signalLabel().
 */
export const SIGNAL_LABELS: Record<NonNullable<SummaryConcern['signal_size']>, string> = {
  larger: 'Larger signal in studies',
  moderate: 'Moderate signal',
  smaller: 'Smaller signal',
};

/** The label for a concern's signal size, or null when the engine did not send one (older callers, fixtures). */
export function signalLabel(size: SummaryConcern['signal_size']): string | null {
  return size && size in SIGNAL_LABELS ? SIGNAL_LABELS[size] : null;
}

/** The one calm line shown above the ranked list. Every concern is a tendency to review, not a certainty. */
export const REVIEW_ALL_NOTE = 'These are probable tendencies, not certainties. Review all of them with your doctor.';

export const BENEFIT_LABELS: Record<FoodBenefitArea, string> = {
  'blood-sugar': 'blood sugar',
  weight: 'weight',
  heart: 'heart',
  bones: 'bones',
  gut: 'gut',
  energy: 'energy',
  inflammation: 'inflammation',
  brain: 'brain',
};

/** "blood sugar, weight" for a Helps with line. Empty list gives an empty string. */
export function benefitText(areas: readonly FoodBenefitArea[]): string {
  return areas.map((area) => BENEFIT_LABELS[area] ?? area).join(', ');
}

export function pluralize(count: number, one: string, other: string): string {
  return count === 1 ? one : other;
}
