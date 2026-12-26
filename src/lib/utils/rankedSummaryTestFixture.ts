// ./src/lib/utils/rankedSummaryTestFixture.ts
/*
Purpose: a hand-written, synthetic `ReportSummary` for tests of Ask AI and the exports. It is not produced by
the ranking engine and carries no genotype value, gene call or personal detail. Test-only: nothing in the app
imports it.
*/

import type { ReportSummary } from './reportSummary.types';

export const SYNTHETIC_DISCLAIMER = 'This is a ranked reading of consumer DNA results, not a diagnosis. Talk to a doctor or pharmacist before you change a medicine or start a supplement.';

export const SYNTHETIC_APPLIES_WHEN = 'Only matters if you take or are offered a statin.';

export function syntheticReportSummary(): ReportSummary {
  return {
    // Every concern is a probable or potential tendency worth reviewing with a clinician, so every one has
    // needs_clinician true. A medicine result is kept apart from the ranked list in `medicine_notes`.
    concerns: [
      {
        rank: 1,
        concern_id: 'concern:example-confirm',
        kind: 'confirm-first',
        headline: 'Ask a clinician to confirm one clinical-grade result',
        why: 'One result is the kind that needs a lab test before anyone acts on it.',
        what_to_do: 'Bring this report to your doctor and ask about a confirming lab test.',
        confidence: 'moderate',
        evidence_label: 'Moderate evidence',
        needs_clinician: true,
        signal_size: 'larger',
        basis_marker_count: 1,
        basis_genes: ['GENEA'],
        basis_marker_link_ids: ['link:example-a'],
        source_finding_ids: ['finding:example-a'],
        ranking_reason: 'Needs confirmation; ranked above personal signals.',
      },
      {
        rank: 2,
        concern_id: 'concern:example-risk',
        kind: 'personal-risk',
        headline: 'Blood sugar tends to run higher in studies',
        why: 'Studies link this result to a higher tendency for blood sugar to run high. It is a tendency, not a diagnosis.',
        what_to_do: 'Ask your doctor whether a blood sugar test is worth doing.',
        confidence: 'strong',
        evidence_label: 'Strong evidence',
        needs_clinician: true,
        signal_size: 'moderate',
        basis_marker_count: 4,
        basis_genes: ['GENEB'],
        basis_marker_link_ids: ['link:example-e'],
        source_finding_ids: ['finding:example-e'],
        ranking_reason: 'Personal risk with a medium signal; ranked after confirm-first results.',
      },
      {
        rank: 3,
        concern_id: 'concern:example-habit',
        kind: 'habit',
        headline: 'Eat more fiber-rich foods',
        why: 'Several small results lean the same way: fiber (the part of plants your body does not digest) may help.',
        what_to_do: 'Add one fiber-rich food to each meal.',
        confidence: 'early',
        evidence_label: 'Early evidence',
        needs_clinician: true,
        signal_size: 'smaller',
        basis_marker_count: 3,
        basis_genes: ['GENED'],
        basis_marker_link_ids: ['link:example-d'],
        source_finding_ids: ['finding:example-d'],
        ranking_reason: 'Habit; ranked last.',
      },
    ],
    more_concerns_count: 4,
    medicine_notes: [
      {
        rank: 1,
        concern_id: 'concern:example-medicine',
        kind: 'medicine',
        headline: 'Tell your pharmacist if you take a statin',
        why: 'This result can change how some people respond to one cholesterol medicine.',
        what_to_do: 'Mention it to your pharmacist or doctor before any medicine change.',
        applies_when: SYNTHETIC_APPLIES_WHEN,
        confidence: 'moderate',
        evidence_label: 'Moderate evidence',
        needs_clinician: true,
        signal_size: 'larger',
        basis_marker_count: 2,
        basis_genes: ['GENEC', 'GENEF'],
        basis_marker_link_ids: ['link:example-b', 'link:example-c'],
        source_finding_ids: ['finding:example-b', 'finding:example-c'],
        ranking_reason: 'Medicine result; kept apart from the ranked list.',
      },
    ],
    eat: [
      {
        theme_id: 'theme:example-greens',
        polarity: 'eat',
        name: 'Eat more leafy greens and other vegetables',
        foods: ['spinach', 'kale', 'asparagus', 'broccoli'],
        one_line: 'Leafy greens add fiber and are low in sugar.',
        specificity: 'specific',
        confidence: 'moderate',
        helps_with: ['blood-sugar', 'heart'],
        basis_marker_link_ids: ['link:example-d'],
      },
      {
        theme_id: 'theme:example-seeds',
        polarity: 'eat',
        name: 'Add seeds and nuts',
        foods: ['chia seeds', 'flax seeds', 'walnuts'],
        one_line: 'Small seeds are a easy way to add fiber.',
        specificity: 'general',
        confidence: 'early',
        helps_with: ['gut'],
        basis_marker_link_ids: ['link:example-d'],
      },
    ],
    limit: [
      {
        theme_id: 'theme:example-sugar',
        polarity: 'limit',
        name: 'Go easy on sugary drinks and sweets',
        foods: ['soda', 'sweet tea', 'candy'],
        one_line: 'Sugary drinks raise blood sugar fast.',
        specificity: 'general',
        confidence: 'early',
        helps_with: ['blood-sugar', 'weight'],
        basis_marker_link_ids: ['link:example-d'],
      },
    ],
    lenses: [
      {
        lens_id: 'blood-sugar-weight',
        label: 'Blood sugar and weight',
        blurb: 'People watching blood sugar or weight often use the same habits.',
        theme_ids: ['theme:example-greens', 'theme:example-sugar'],
      },
    ],
    narrative: [
      'Most of your results are everyday habit hints, not problems.',
      'One result needs a lab test to confirm before anyone acts on it.',
      'Your food picks are general healthy-eating habits.',
    ],
    disclaimer: SYNTHETIC_DISCLAIMER,
  };
}

/** Two-letter and slash genotype shapes. A ranked block must never contain one. */
export const GENOTYPE_LOOKING = /\b(?:[ACGT]{2}|[ACGT][/|][ACGT])\b/;
