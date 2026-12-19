/*
Purpose: Plain-language labels shared by the "Your summary" components and the food theme card, so the
confidence, kind and benefit wording is written once.
Inputs: the SummaryConfidence, SummaryConcernKind and FoodBenefitArea contract types.
Outputs: label maps and two tiny helpers. No store access, no genotype values.
Notes: Every confidence label is TEXT. The marks are decoration for sighted readers; meaning never
depends on color or on the marks alone (a11y rule in AGENTS.md).
*/

import type { FoodBenefitArea } from '../../utils/foodGuide.types';
import type { SummaryConcernKind, SummaryConfidence } from '../../utils/reportSummary.types';

export const CONFIDENCE_LABELS: Record<SummaryConfidence, string> = {
  strong: 'Strong evidence',
  moderate: 'Moderate evidence',
  early: 'Early evidence',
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
