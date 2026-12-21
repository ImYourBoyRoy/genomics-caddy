// ./src/lib/utils/reportSummary.test.ts
import { describe, expect, it } from 'vitest';
import type { TopFinding } from './actionabilityEngine';
import type { FoodGuideEntry } from './foodGuide.types';
import type { RecommendationTheme } from './recommendationThemes.types';
import { buildReportSummary, classifyFinding, findingCopyResolverForReport, isConditionRisk, summaryInputFromPlan } from './reportSummary';
import type { ReportSummary } from './reportSummary.types';
import { buildSummaryNarrative } from './reportSummaryNarrative';
import {
  GENOTYPE_LIKE_PATTERN,
  KIND_RANK,
  RANKING_RULES_PLAIN,
  SIGNAL_SIZE_RANK,
  signalSizeOfSeverity,
  SUMMARY_DISCLAIMER,
  SUMMARY_LIMITS,
} from './reportSummaryRules';

// Synthetic fixtures only. Gene names, ids and titles are invented placeholders; there is no genotype data here.

const STRONG = ['A_clinical_guideline'];
const MODERATE = ['B_replicated_common_marker'];
const EARLY = ['C_candidate_OR_mechanistic'];
const STATED = 'Higher outcome association in studies';

function finding(id: string, overrides: Partial<TopFinding> = {}): TopFinding {
  const topic = overrides.topic_id ?? 'cardiovascular';
  return {
    finding_id: id,
    source_marker_ids: [`link-${id}`],
    rsid: `rs-${id}`,
    // One gene per finding, so two findings only merge on purpose (the same gene merges them).
    gene: `GENE${id.toUpperCase()}`,
    variant_name: `Synthetic variant ${id}`,
    severity_class: 'moderate_risk',
    interpretation: 'Synthetic interpretation.',
    section_name: 'Synthetic section',
    link_id: `link-${id}`,
    topic_id: topic,
    topic_ids: [topic],
    health_area_ids: [topic],
    health_area_labels: ['Synthetic area'],
    evidence_tiers: MODERATE,
    effect_directions: ['risk'],
    condition_labels: [],
    interpretation_classes: [],
    inheritance_models: [],
    clinical_states: [],
    actionability_level: 'research_context',
    clinical_confirmation_required: false,
    applicability_scopes: [],
    call_state: 'called',
    reference_ids: [],
    plain_title: `Title for ${id}`,
    direction_label: STATED,
    priority_reason: 'Review this signal',
    priority_urgency: 'discussion',
    priority_tone: 'warning',
    ...overrides,
  };
}

function medicine(id: string, overrides: Partial<TopFinding> = {}): TopFinding {
  return finding(id, {
    topic_id: 'pharmacogenomics',
    topic_ids: ['pharmacogenomics'],
    evidence_tiers: STRONG,
    clinical_confirmation_required: true,
    actionability_level: 'clinical_confirmation',
    priority_reason: 'Medication safety check',
    priority_urgency: 'safety',
    priority_tone: 'danger',
    direction_label: 'Possible sensitivity signal',
    ...overrides,
  });
}

function confirmFirst(id: string, overrides: Partial<TopFinding> = {}): TopFinding {
  return finding(id, {
    interpretation_classes: ['clinically_actionable_variant'],
    clinical_confirmation_required: true,
    actionability_level: 'clinical_confirmation',
    priority_reason: 'Clinical review needed',
    priority_urgency: 'clinical',
    priority_tone: 'danger',
    ...overrides,
  });
}

function summarize(findings: TopFinding[], themes: RecommendationTheme[] = []): ReportSummary {
  return buildReportSummary({ topFindings: findings, foodThemes: themes });
}

function ids(summary: ReportSummary): string[] {
  return summary.concerns.map((concern) => concern.concern_id);
}

function shuffled<T>(items: T[]): T[] {
  // A fixed, non-identity permutation: reverse, then rotate by two.
  const reversed = [...items].reverse();
  return [...reversed.slice(2), ...reversed.slice(0, 2)];
}

const GUIDE: FoodGuideEntry = {
  concept_id: 'fiber-and-whole-foods',
  in_plain_words: 'Eat more plants that keep you full, like beans, oats and greens.',
  food_groups: [
    { label: 'Leafy greens', foods: ['spinach', 'kale', 'romaine'] },
    { label: 'Seeds', foods: ['chia seeds', 'flax seeds'] },
    { label: 'Beans', foods: ['lentils', 'black beans', 'chickpeas'] },
    { label: 'Grains', foods: ['oats', 'barley', 'brown rice'] },
  ],
  terms: [],
  why_it_helps: 'Plants like these keep you full.',
  helps_with: ['blood-sugar', 'weight', 'heart'],
};

function theme(id: string, overrides: Partial<RecommendationTheme> = {}): RecommendationTheme {
  return {
    theme_id: id,
    category: 'food',
    polarity: 'do',
    headline: `Headline for ${id}`,
    summary: `Summary for ${id}.`,
    examples: ['Example one', 'Example two'],
    evidence_level: 'Moderate evidence',
    basis_marker_count: 2,
    basis_genes: ['GENEA'],
    basis_marker_ids: [`rs-${id}`],
    basis_marker_link_ids: [`link-${id}`],
    merged_recommendation_ids: [`rec-${id}`],
    merged_names: [`Name ${id}`],
    conflicts: [],
    needs_clinician: false,
    ...overrides,
  };
}

const NO_DIGIT_SLASH = /\d\s*\/\s*\d/;

function allStrings(summary: ReportSummary): string[] {
  const out: string[] = [...summary.narrative, summary.disclaimer];
  for (const concern of summary.concerns) {
    out.push(concern.headline, concern.why, concern.what_to_do, concern.evidence_label, concern.ranking_reason);
    if (concern.applies_when) out.push(concern.applies_when);
  }
  for (const pick of [...summary.eat, ...summary.limit]) out.push(pick.name, pick.one_line, ...pick.foods);
  for (const lens of summary.lenses) out.push(lens.label, lens.blurb);
  return out;
}

describe('buildReportSummary: empty and small reports', () => {
  it('gives a sensible empty summary without crashing', () => {
    const summary = summarize([]);
    expect(summary.concerns).toEqual([]);
    expect(summary.more_concerns_count).toBe(0);
    expect(summary.eat).toEqual([]);
    expect(summary.limit).toEqual([]);
    expect(summary.lenses).toEqual([]);
    expect(summary.narrative).toHaveLength(3);
    expect(summary.narrative[0]).toMatch(/nothing in your results stood out/i);
    expect(summary.narrative.join(' ')).toMatch(/full report/i);
    expect(summary.disclaimer).toBe(SUMMARY_DISCLAIMER);
  });

  it('tolerates a plan fixture with no findings or themes', () => {
    const summary = buildReportSummary(summaryInputFromPlan({ topFindings: [], diet: { themes: undefined } } as never));
    expect(summary.concerns).toEqual([]);
  });

  it('shows fewer than five and never pads with weak signals', () => {
    const summary = summarize([
      finding('a', { evidence_tiers: STRONG }),
      finding('b', { evidence_tiers: MODERATE, topic_id: 'metabolic' }),
      finding('weak', { evidence_tiers: EARLY }),
      finding('unclear', { direction_label: 'Direction not established' }),
      finding('trait', { direction_label: 'Trait-associated' }),
      finding('favorable', { priority_urgency: 'favorable', priority_tone: 'positive' }),
      finding('unknown', { call_state: 'unknown' }),
    ]);
    expect(ids(summary)).toEqual(['concern:a', 'concern:b']);
    expect(summary.more_concerns_count).toBe(0);
  });

  it('keeps a confirm-first result with an unclear direction, but not one on early evidence', () => {
    const unclear = summarize([confirmFirst('c', { evidence_tiers: MODERATE, direction_label: 'Direction not established' })]);
    expect(unclear.concerns.map((concern) => concern.kind)).toEqual(['confirm-first']);
    const early = summarize([confirmFirst('e', { evidence_tiers: EARLY })]);
    expect(early.concerns).toEqual([]);
  });
});

describe('buildReportSummary: ranking', () => {
  const mixed = (): TopFinding[] => [
    finding('habit', { effect_directions: ['risk'], evidence_tiers: STRONG, topic_id: 'nutrients', direction_label: 'Reduced-function component' }),
    medicine('statin', { priority_group: 'clinical-medication:statin', plain_title: 'Statin muscle-pain marker' }),
    finding('risk', { evidence_tiers: MODERATE }),
    confirmFirst('confirm', { topic_id: 'cancer_risk' }),
  ];

  it('orders by kind: confirm-first, personal-risk, habit, and keeps medicine out of the ranked list', () => {
    const summary = summarize(mixed());
    expect(summary.concerns.map((concern) => concern.kind)).toEqual(['confirm-first', 'personal-risk', 'habit']);
    expect(summary.concerns.map((concern) => concern.rank)).toEqual([1, 2, 3]);
    expect(summary.medicine_notes?.map((concern) => concern.kind)).toEqual(['medicine']);
    expect(KIND_RANK['confirm-first']).toBeLessThan(KIND_RANK['personal-risk']);
    expect(KIND_RANK['personal-risk']).toBeLessThan(KIND_RANK.medicine);
    expect(KIND_RANK.medicine).toBeLessThan(KIND_RANK.habit);
  });

  it('gives the same output twice and for shuffled input', () => {
    const first = summarize(mixed());
    expect(summarize(mixed())).toEqual(first);
    expect(summarize(shuffled(mixed()))).toEqual(first);
    expect(summarize([...mixed()].reverse())).toEqual(first);
  });

  it('does not change its input', () => {
    const input = mixed();
    const before = JSON.stringify(input);
    summarize(input);
    expect(JSON.stringify(input)).toBe(before);
  });

  it('orders inside a kind by evidence, then marker count, then id', () => {
    const summary = summarize([
      finding('c', { evidence_tiers: MODERATE }),
      finding('b', { evidence_tiers: MODERATE, source_marker_ids: ['link-b', 'x1', 'x2'] }),
      finding('z', { evidence_tiers: STRONG }),
      finding('a', { evidence_tiers: MODERATE }),
    ]);
    expect(ids(summary)).toEqual(['concern:z', 'concern:b', 'concern:a', 'concern:c']);
    const tied = summary.concerns.find((concern) => concern.concern_id === 'concern:a');
    expect(tied?.ranking_reason).toMatch(/moderate evidence/);
  });

  it('never gives a medicine finding a ranked slot, however strong', () => {
    const summary = summarize([
      medicine('m', { evidence_tiers: STRONG, source_marker_ids: ['l1', 'l2', 'l3', 'l4', 'l5'], priority_group: 'clinical-medication:warfarin', related_marker_count: 5 }),
      finding('r', { evidence_tiers: MODERATE }),
    ]);
    expect(summary.concerns.map((concern) => concern.kind)).toEqual(['personal-risk']);
    expect(summary.medicine_notes?.map((concern) => concern.kind)).toEqual(['medicine']);
    expect(summary.more_concerns_count).toBe(0);
  });

  it('never ranks a habit above a stronger personal risk', () => {
    const summary = summarize([
      finding('h', { effect_directions: ['risk'], evidence_tiers: STRONG, topic_id: 'nutrients', direction_label: 'Reduced-function component' }),
      finding('r', { evidence_tiers: MODERATE }),
    ]);
    expect(summary.concerns.map((concern) => concern.kind)).toEqual(['personal-risk', 'habit']);
  });

  it('classifies a pharmacogenomic finding as medicine whatever its labels say', () => {
    expect(classifyFinding(finding('p', { topic_id: 'pharmacogenomics', topic_ids: ['pharmacogenomics'] }))).toBe('medicine');
    expect(classifyFinding(finding('d', { direction_label: 'Lower-dose requirement tendency', plain_title: 'Warfarin dosing' }))).toBe('medicine');
    // A dose-style label with no named drug and no pharmacogenomic topic is not enough.
    expect(classifyFinding(finding('u', { direction_label: 'Lower-dose requirement tendency' }))).toBe('personal-risk');
    expect(classifyFinding(medicine('g', { priority_group: 'clinical-medication:clopidogrel' }))).toBe('medicine');
    expect(classifyFinding(confirmFirst('c'))).toBe('confirm-first');
    expect(classifyFinding(finding('r'))).toBe('personal-risk');
    expect(classifyFinding(finding('n', { topic_id: 'nutrients' }))).toBe('habit');
  });

  it('merges results for the same condition and direction into one concern', () => {
    const summary = summarize([
      finding('t1', { condition_labels: ['Type 2 diabetes'], topic_id: 'metabolic', source_marker_ids: ['link-t1'] }),
      finding('t2', { condition_labels: ['Type 2 diabetes'], topic_id: 'metabolic', source_marker_ids: ['link-t2', 'link-t2b'] }),
      finding('t3', { condition_labels: ['Type 2 diabetes'], topic_id: 'metabolic', direction_label: 'Lower outcome association in studies' }),
    ]);
    const merged = summary.concerns.find((concern) => concern.source_finding_ids.length === 2);
    expect(merged?.source_finding_ids).toEqual(['t1', 't2']);
    expect(merged?.basis_marker_count).toBe(3);
    // "Points the same way" is said once in the narrative, never on a card.
    expect(merged?.why).not.toMatch(/several results|point the same way/i);
    expect(summary.concerns).toHaveLength(2);
  });

  it('merges results that share a gene, even with different titles and topics', () => {
    const summary = summarize([
      finding('g1', { gene: 'GENEQ', topic_id: 'cardiovascular' }),
      finding('g2', { gene: 'GENEQ', topic_id: 'metabolic', plain_title: 'Another title' }),
      finding('g3', { gene: 'GENER', topic_id: 'respiratory_airway' }),
    ]);
    expect(summary.concerns).toHaveLength(2);
    const merged = summary.concerns.find((concern) => concern.source_finding_ids.length === 2);
    expect(merged?.source_finding_ids).toEqual(['g1', 'g2']);
    // "Points the same way" is said once in the narrative, never on a card.
    expect(merged?.why).not.toMatch(/several results|point the same way/i);
  });

  it('merges results in the same area, direction and advice, and keeps different advice apart', () => {
    const copyFor = (found: TopFinding) => ({
      review_action: found.finding_id === 'm3' ? 'Ask your doctor about a different test.' : 'Ask your doctor about blood sugar tests.',
    });
    const summary = buildReportSummary({
      topFindings: [
        finding('m1', { topic_id: 'metabolic' }),
        finding('m2', { topic_id: 'metabolic' }),
        finding('m3', { topic_id: 'metabolic' }),
        finding('m4', { topic_id: 'respiratory_airway' }),
      ],
      foodThemes: [],
      copyFor,
    });
    expect(summary.concerns).toHaveLength(3);
    expect(summary.concerns.find((concern) => concern.source_finding_ids.includes('m1'))?.source_finding_ids).toEqual(['m1', 'm2']);
    const shuffledSummary = buildReportSummary({ topFindings: shuffled([
      finding('m1', { topic_id: 'metabolic' }), finding('m2', { topic_id: 'metabolic' }),
      finding('m3', { topic_id: 'metabolic' }), finding('m4', { topic_id: 'respiratory_airway' }),
    ]), foodThemes: [], copyFor });
    expect(ids(shuffledSummary)).toEqual(ids(summary));
  });

  it('keeps a confirm-first result as its own concern', () => {
    const summary = summarize([
      confirmFirst('c1', { condition_labels: ['Some condition'] }),
      confirmFirst('c2', { condition_labels: ['Some condition'] }),
    ]);
    expect(summary.concerns).toHaveLength(2);
  });
});

describe('buildReportSummary: medicine and confirm-first wording', () => {
  it('says a medicine result only matters with the medicine and points to the doctor or pharmacist', () => {
    const [concern] = summarize([
      medicine('s', { priority_group: 'clinical-medication:statin', plain_title: 'Statin muscle-pain marker' }),
    ]).medicine_notes ?? [];
    expect(concern.kind).toBe('medicine');
    expect(concern.applies_when).toMatch(/^Only matters if you take or are offered a statin/);
    expect(concern.what_to_do).toBe('Tell your doctor or pharmacist about this result before you start or change a statin.');
    expect(concern.needs_clinician).toBe(true);
    expect(concern.ranking_reason).toMatch(/only matters if you take the medicine/);
    expect(concern.signal_size).toBe('moderate');
  });

  it('uses a generic medicine line when the medicine cannot be named', () => {
    const [concern] = summarize([medicine('x')]).medicine_notes ?? [];
    expect(concern.applies_when).toBe('Only matters if you take or are offered a medicine this gene affects.');
    expect(concern.what_to_do).toMatch(/before you start or change a medicine this gene affects/);
    expect(`${concern.applies_when} ${concern.what_to_do}`).not.toMatch(/this medicine/);
  });

  it('shows a confirm-first result as confirm first with a clinician line, never as a diagnosis', () => {
    const [concern] = summarize([confirmFirst('c', { topic_id: 'cancer_risk' })]).concerns;
    expect(concern.kind).toBe('confirm-first');
    expect(concern.what_to_do).toMatch(/doctor or a genetic counselor/);
    expect(concern.why).toMatch(/not a diagnosis/i);
    expect(concern.applies_when).toBe('Needs a doctor or lab to confirm.');
    expect(concern.needs_clinician).toBe(true);
    expect(concern.ranking_reason).toMatch(/has to check this first/);
  });

  it('puts confirm-first above everything, including a stronger personal risk', () => {
    const summary = summarize([finding('r', { evidence_tiers: STRONG }), confirmFirst('c', { evidence_tiers: MODERATE })]);
    expect(summary.concerns[0].kind).toBe('confirm-first');
  });

  it('never skips a confirm-first result for the per-area limit', () => {
    const summary = summarize([
      confirmFirst('c1'),
      confirmFirst('c2'),
      confirmFirst('c3'),
      finding('o1', { topic_id: 'metabolic' }),
    ]);
    expect(summary.concerns.filter((concern) => concern.kind === 'confirm-first')).toHaveLength(3);
  });
});

describe('buildReportSummary: cap and diversification', () => {
  it('caps at five and counts the rest', () => {
    const findings = [
      finding('a1', { topic_id: 'cardiovascular' }),
      finding('a2', { topic_id: 'metabolic' }),
      finding('a3', { topic_id: 'cancer_risk' }),
      finding('a4', { topic_id: 'thyroid_autoimmune' }),
      finding('a5', { topic_id: 'neuropsych' }),
      finding('a6', { topic_id: 'respiratory_airway' }),
      finding('a7', { topic_id: 'kidney_fluid_electrolytes' }),
    ];
    const summary = summarize(findings);
    expect(summary.concerns).toHaveLength(SUMMARY_LIMITS.maxConcerns);
    expect(summary.more_concerns_count).toBe(2);
  });

  it('lets one body area take at most two slots when other areas have comparable evidence', () => {
    const summary = summarize([
      finding('h1', { evidence_tiers: STRONG }),
      finding('h2', { evidence_tiers: STRONG }),
      finding('h3', { evidence_tiers: STRONG }),
      finding('h4', { evidence_tiers: STRONG }),
      finding('m1', { evidence_tiers: STRONG, topic_id: 'metabolic' }),
      finding('c1', { evidence_tiers: MODERATE, topic_id: 'cancer_risk' }),
      finding('t1', { evidence_tiers: MODERATE, topic_id: 'thyroid_autoimmune' }),
    ]);
    expect(ids(summary)).toEqual(['concern:h1', 'concern:h2', 'concern:m1', 'concern:c1', 'concern:t1']);
    expect(summary.more_concerns_count).toBe(2);
  });

  it('fills all five from one area when nothing else qualifies, and says so', () => {
    const summary = summarize(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => finding(id)));
    expect(summary.concerns).toHaveLength(5);
    expect(summary.more_concerns_count).toBe(1);
    expect(summary.concerns[2].ranking_reason).toMatch(/two results from this body area are already listed/);
    expect(summary.concerns[0].ranking_reason).not.toMatch(/already listed/);
  });

  it('does not let a habit take the place of a skipped personal risk', () => {
    const summary = summarize([
      finding('h1', { evidence_tiers: STRONG }),
      finding('h2', { evidence_tiers: STRONG }),
      finding('h3', { evidence_tiers: STRONG }),
      finding('n1', { evidence_tiers: STRONG, topic_id: 'nutrients', effect_directions: ['risk'], direction_label: 'Reduced-function component' }),
    ]);
    expect(summary.concerns.map((concern) => concern.kind)).toEqual(['personal-risk', 'personal-risk', 'personal-risk', 'habit']);
  });

  it('replaces a skipped strong risk with a moderate one from another area when slots are contested', () => {
    const summary = summarize([
      finding('h1', { evidence_tiers: STRONG }),
      finding('h2', { evidence_tiers: STRONG }),
      finding('h3', { evidence_tiers: STRONG }),
      finding('m1', { evidence_tiers: MODERATE, topic_id: 'metabolic' }),
      finding('c1', { evidence_tiers: MODERATE, topic_id: 'cancer_risk' }),
      finding('t1', { evidence_tiers: MODERATE, topic_id: 'thyroid_autoimmune' }),
    ]);
    // Equal evidence and marker counts fall back to the id, so c1 sorts before m1.
    expect(ids(summary)).toEqual(['concern:h1', 'concern:h2', 'concern:c1', 'concern:m1', 'concern:t1']);
    expect(summary.more_concerns_count).toBe(1);
  });

  it('still shows a skipped concern when slots are left over', () => {
    const summary = summarize([
      finding('h1', { evidence_tiers: STRONG }),
      finding('h2', { evidence_tiers: STRONG }),
      finding('h3', { evidence_tiers: STRONG }),
      finding('m1', { evidence_tiers: MODERATE, topic_id: 'metabolic' }),
    ]);
    expect(ids(summary)).toEqual(['concern:h1', 'concern:h2', 'concern:h3', 'concern:m1']);
    expect(summary.more_concerns_count).toBe(0);
  });
});

describe('buildReportSummary: plain copy', () => {
  it('reuses the existing plain fields and falls back to fixed templates', () => {
    const reused = buildReportSummary({
      topFindings: [finding('r', { plain_title: 'Higher association in studies — Gallstone tendency', condition_labels: ['Gallstones'] })],
      foodThemes: [],
      copyFor: () => ({ review_action: 'Ask your doctor whether a scan makes sense. Do not change medicines from this result.' }),
    });
    const [concern] = reused.concerns;
    expect(concern.headline).toBe('Gallstone tendency (GENER)');
    // The headline names the condition; the sub-line adds the body area and what the effect size means.
    expect(concern.why).toBe('Area of health: heart and blood vessels. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    expect(concern.what_to_do).toBe('Ask your doctor whether a scan makes sense.');

    const [fallback] = summarize([finding('r', { gene: 'GENEA', plain_title: '', direction_label: 'Some label nobody mapped' })]).concerns;
    expect(fallback.headline).toBe('Heart and blood vessels result (GENEA)');
    expect(fallback.why).toMatch(/shifts the odds/); // names nothing, so the fixed template stays
    expect(fallback.what_to_do).toBe('Ask your doctor to check your cholesterol and blood pressure.');
  });

  it('never shows text that looks like a genotype', () => {
    const summary = buildReportSummary({
      topFindings: [finding('r', { gene: 'GENEA', plain_title: 'Gene result AG/GG here', direction_label: 'Some label nobody mapped' })],
      foodThemes: [],
      copyFor: () => ({ why_it_matters: 'You carry 0/1 for this.', review_action: 'Your genotype CT means act now.' }),
    });
    for (const text of allStrings(summary)) {
      expect(text).not.toMatch(GENOTYPE_LIKE_PATTERN);
      expect(text).not.toMatch(NO_DIGIT_SLASH);
    }
    expect(summary.concerns[0].headline).toBe('Heart and blood vessels result (GENEA)');
  });

  it('keeps a headline within the length cap', () => {
    const long = `${'Very long plain title about many things '.repeat(4)}end`;
    const [concern] = summarize([finding('r', { plain_title: long })]).concerns;
    expect(concern.headline.length).toBeLessThanOrEqual(SUMMARY_LIMITS.maxHeadlineChars);
  });

  it('adds a "who is this for" line when the result is scoped to a life or body context', () => {
    const [scoped] = summarize([finding('s', { applicability_scopes: ['menstrual_cycle_context'] })]).concerns;
    expect(scoped.applies_when).toMatch(/Only some people/);
    const [plain] = summarize([finding('p')]).concerns;
    expect(plain.applies_when).toBeUndefined();
  });

  it('carries the evidence label, genes, link ids and source ids', () => {
    const [concern] = summarize([
      finding('r', { evidence_tiers: STRONG, gene: '(GENEB, GENEA)', source_marker_ids: ['link-r', 'link-r2'] }),
    ]).concerns;
    expect(concern.evidence_label).toBe('Stronger evidence');
    expect(concern.confidence).toBe('strong');
    expect(concern.basis_genes).toEqual(['GENEA', 'GENEB']);
    expect(concern.basis_marker_link_ids).toEqual(['link-r', 'link-r2']);
    expect(concern.basis_marker_count).toBe(2);
    expect(concern.source_finding_ids).toEqual(['r']);
  });

  it('links every concern to existing findings and marker ids', () => {
    const findings = [
      finding('a'),
      finding('b', { topic_id: 'metabolic', condition_labels: ['Type 2 diabetes'] }),
      finding('c', { topic_id: 'metabolic', condition_labels: ['Type 2 diabetes'] }),
      medicine('m', { priority_group: 'clinical-medication:warfarin' }),
      confirmFirst('k'),
    ];
    const known = new Set(findings.map((entry) => entry.finding_id));
    const knownLinks = new Set(findings.flatMap((entry) => [entry.link_id, ...entry.source_marker_ids]));
    for (const concern of summarize(findings).concerns) {
      expect(concern.source_finding_ids.length).toBeGreaterThan(0);
      for (const id of concern.source_finding_ids) expect(known.has(id)).toBe(true);
      for (const link of concern.basis_marker_link_ids) expect(knownLinks.has(link)).toBe(true);
    }
  });

  it('resolves no copy from an empty report', () => {
    expect(findingCopyResolverForReport({ sections: [] })(finding('a'))).toBeUndefined();
  });
});

describe('buildReportSummary: food picks', () => {
  it('puts specific before general, then evidence, then marker count, then id', () => {
    const summary = summarize([], [
      theme('food:b', { specificity: 'general', evidence_level: 'Higher evidence' }),
      theme('food:a', { specificity: 'specific', evidence_level: 'Moderate evidence' }),
      theme('food:c', { specificity: 'general', evidence_level: 'Higher evidence', basis_marker_count: 5 }),
      theme('food:d', { specificity: 'general', evidence_level: 'Higher evidence', basis_marker_count: 5 }),
      theme('food:e'),
    ]);
    expect(summary.eat.map((pick) => pick.theme_id)).toEqual(['food:a', 'food:c', 'food:d', 'food:b', 'food:e']);
  });

  it('caps eat at six and limit at five and splits by polarity', () => {
    const eat = Array.from({ length: 8 }, (_, index) => theme(`food:eat-${index}`));
    const limit = Array.from({ length: 7 }, (_, index) => theme(`food:limit-${index}`, { polarity: 'limit' }));
    const summary = summarize([], [...eat, ...limit, theme('food:watch', { polarity: 'watch' })]);
    expect(summary.eat).toHaveLength(6);
    expect(summary.limit).toHaveLength(5);
    expect(summary.eat.every((pick) => pick.polarity === 'eat')).toBe(true);
    expect(summary.limit.every((pick) => pick.polarity === 'limit')).toBe(true);
    expect([...summary.eat, ...summary.limit].some((pick) => pick.theme_id === 'food:watch')).toBe(false);
  });

  it('ignores themes that are not food', () => {
    const summary = summarize([], [theme('activity:walk', { category: 'activity' }), theme('supplement:x', { category: 'supplement' })]);
    expect(summary.eat).toEqual([]);
  });

  it('lists concrete foods from the guide, one group at a time, at most six', () => {
    const [pick] = summarize([], [theme('food:fiber', { guide: GUIDE, helps_with: GUIDE.helps_with })]).eat;
    expect(pick.foods).toEqual(['spinach', 'chia seeds', 'lentils', 'oats', 'kale', 'flax seeds']);
    expect(pick.one_line).toBe(GUIDE.in_plain_words);
    expect(pick.helps_with).toEqual(['blood-sugar', 'weight', 'heart']);
  });

  it('falls back to the theme examples and summary without a guide, and defaults to general', () => {
    const [pick] = summarize([], [
      theme('food:plain', { examples: ['Salmon', 'Sardines'], evidence_level: 'Higher evidence', basis_marker_link_ids: ['l1', 'l2'] }),
    ]).eat;
    expect(pick.foods).toEqual(['Salmon', 'Sardines']);
    expect(pick.one_line).toBe('Summary for food:plain.');
    expect(pick.specificity).toBe('general');
    expect(pick.confidence).toBe('strong');
    expect(pick.helps_with).toEqual([]);
    expect(pick.basis_marker_link_ids).toEqual(['l1', 'l2']);
  });

  it('maps the theme evidence level to a confidence label', () => {
    const picks = summarize([], [
      theme('food:1', { evidence_level: 'Higher evidence' }),
      theme('food:2', { evidence_level: 'Moderate evidence' }),
      theme('food:3', { evidence_level: 'Limited evidence' }),
      theme('food:4', { evidence_level: 'Evidence not graded' }),
    ]).eat;
    expect(picks.map((pick) => pick.confidence)).toEqual(['strong', 'moderate', 'early', 'early']);
  });
});

describe('buildReportSummary: lenses', () => {
  const sugarThemes = [
    theme('food:fiber', { helps_with: ['blood-sugar', 'heart'] }),
    theme('food:whole-grains', { helps_with: ['weight'] }),
    theme('food:sugar-drinks', { polarity: 'limit', helps_with: ['blood-sugar'] }),
  ];
  const metabolic = finding('mt', { topic_id: 'metabolic', condition_labels: ['Type 2 diabetes'] });

  it('shows the blood sugar and weight lens when two food themes help and a metabolic concern exists', () => {
    const summary = summarize([metabolic], sugarThemes);
    const lens = summary.lenses.find((entry) => entry.lens_id === 'blood-sugar-weight');
    expect(lens?.theme_ids).toEqual(['food:fiber', 'food:sugar-drinks', 'food:whole-grains']);
    const known = new Set(sugarThemes.map((entry) => entry.theme_id));
    for (const id of lens?.theme_ids ?? []) expect(known.has(id)).toBe(true);
    expect(lens?.blurb).toMatch(/general nutrition/);
    expect(lens?.blurb).toMatch(/not a diagnosis/);
    expect(summary.narrative.join(' ')).toMatch(/watch their blood sugar or weight/);
  });

  it('needs at least two matching food themes', () => {
    const summary = summarize([metabolic], [sugarThemes[0], theme('food:other', { helps_with: ['gut'] })]);
    expect(summary.lenses).toEqual([]);
  });

  it('needs a metabolic concern', () => {
    expect(summarize([finding('x', { topic_id: 'neuropsych' })], sugarThemes).lenses.find((entry) => entry.lens_id === 'blood-sugar-weight')).toBeUndefined();
    expect(summarize([], sugarThemes).lenses).toEqual([]);
  });

  it('recognises an obesity or lipid concern by its label', () => {
    const summary = summarize([finding('w', { topic_id: 'core', condition_labels: ['Obesity'], effect_directions: ['risk'] })], sugarThemes);
    expect(summary.lenses.map((lens) => lens.lens_id)).toContain('blood-sugar-weight');
  });

  it('does not let a weak or medicine finding switch a lens on', () => {
    expect(summarize([finding('w', { topic_id: 'metabolic', evidence_tiers: EARLY })], sugarThemes).lenses).toEqual([]);
    const statin = medicine('s', { priority_group: 'clinical-medication:statin', plain_title: 'Statin and cholesterol marker', topic_id: 'cardiovascular' });
    expect(summarize([statin], [theme('f:1', { helps_with: ['heart'] }), theme('f:2', { helps_with: ['heart'] })]).lenses).toEqual([]);
  });

  it('supports the heart and bones-and-muscle lenses the same way', () => {
    const themes = [
      theme('f:1', { helps_with: ['heart', 'bones'] }),
      theme('f:2', { helps_with: ['heart', 'bones'] }),
    ];
    const heart = summarize([finding('h', { topic_id: 'cardiovascular' })], themes);
    expect(heart.lenses.map((lens) => lens.lens_id)).toEqual(['heart']);
    const bones = summarize([finding('b', { topic_id: 'bone_density' })], themes);
    expect(bones.lenses.map((lens) => lens.lens_id)).toEqual(['bones-and-muscle']);
    const both = summarize([finding('h', { topic_id: 'cardiovascular' }), finding('b', { topic_id: 'bone_density' })], themes);
    expect(both.lenses.map((lens) => lens.lens_id)).toEqual(['heart', 'bones-and-muscle']);
  });

  it('counts guide helps_with when the theme copy is absent', () => {
    const themes = [theme('f:1', { guide: GUIDE }), theme('f:2', { guide: GUIDE })];
    expect(summarize([metabolic], themes).lenses.map((lens) => lens.lens_id)).toContain('blood-sugar-weight');
  });
});

describe('buildReportSummary: narrative and reading level', () => {
  const rich = (): ReportSummary => summarize(
    [
      confirmFirst('c', { plain_title: 'A result that needs a lab check', topic_id: 'cancer_risk' }),
      finding('r', { evidence_tiers: STRONG, topic_id: 'metabolic', condition_labels: ['Type 2 diabetes'], plain_title: 'Higher association in studies — Type 2 diabetes' }),
      medicine('m', { priority_group: 'clinical-medication:warfarin', plain_title: 'Warfarin dosing' }),
      medicine('s', { priority_group: 'clinical-medication:statin', plain_title: 'Statin muscle-pain marker' }),
      finding('h', { topic_id: 'nutrients', effect_directions: ['risk'], direction_label: 'Reduced-function component' }),
    ],
    [
      theme('food:fiber', { guide: GUIDE, helps_with: GUIDE.helps_with, specificity: 'general' }),
      theme('food:whole', { helps_with: ['weight'], examples: ['Brown rice', 'Quinoa'] }),
      theme('food:limit-sugar', { polarity: 'limit', examples: ['Soda', 'Candy', 'Pastries'], helps_with: ['blood-sugar'] }),
    ],
  );

  it('writes three to five short paragraphs in the fixed order', () => {
    const { narrative } = rich();
    expect(narrative.length).toBeGreaterThanOrEqual(3);
    expect(narrative.length).toBeLessThanOrEqual(5);
    expect(narrative[0]).toMatch(/^3 results stand out in your DNA\. The top one is "A result that needs a lab check \(GENEC\)"\./);
    expect(narrative[1]).toMatch(/^Start with number 1\. Ask your doctor or a genetic counselor/);
    expect(narrative[2]).toMatch(/^For food, good picks to start with are spinach, chia seeds, brown rice and quinoa\./);
    expect(narrative[2]).toMatch(/Go easier on soda and candy\./);
    expect(narrative[2]).toMatch(/general nutrition, not medical advice/);
    expect(narrative[3]).toMatch(/One result needs a check with a doctor or lab/);
    expect(narrative[3]).toMatch(/take or are offered a statin and warfarin\./);
    expect(narrative[3]).toMatch(/"Before you take a medicine" list/);
    expect(narrative[narrative.length - 1]).toMatch(/no AI model picked them/);
  });

  it('keeps every string short enough to read and free of genotype patterns', () => {
    const strings = [...allStrings(rich()), ...allStrings(summarize([])), ...allStrings(summarize([finding('a')]))];
    for (const text of strings) {
      expect(text.length).toBeGreaterThan(0);
      for (const sentence of text.split(/(?<=[.!?])\s+/)) {
        expect(sentence.split(/\s+/).filter(Boolean).length, sentence).toBeLessThanOrEqual(28);
      }
      expect(text).not.toMatch(NO_DIGIT_SLASH);
      expect(text).not.toMatch(GENOTYPE_LIKE_PATTERN);
    }
  });

  it('says nothing stood out, and still names the medicine list, when only medicine results qualify', () => {
    const summary = summarize([medicine('m', { priority_group: 'clinical-medication:warfarin' })]);
    expect(summary.concerns).toEqual([]);
    expect(summary.narrative[0]).toMatch(/^Nothing in your results stood out/);
    expect(summary.narrative.join(' ')).toMatch(/only matter if you take or are offered warfarin/);
    expect(summary.narrative.join(' ')).toMatch(/"Before you take a medicine" list/);
    expect(summary.narrative.length).toBeLessThanOrEqual(5);
  });

  it('says once that every result is a probable or potential tendency worth reviewing with a doctor', () => {
    const narrative = summarize([finding('a'), confirmFirst('c')]).narrative.join(' ');
    expect(narrative.match(/probable or potential tendencies/g)).toHaveLength(1);
    expect(narrative).toMatch(/nothing here is guaranteed/);
    expect(narrative).toMatch(/worth reviewing with your doctor/);
    for (const concern of summarize([finding('a'), confirmFirst('c')]).concerns) {
      expect(`${concern.why} ${concern.what_to_do}`).not.toMatch(/probable or potential|guaranteed/);
    }
  });

  it('mentions how many more concerns are in the full report', () => {
    const topics = ['cardiovascular', 'metabolic', 'cancer_risk', 'thyroid_autoimmune', 'neuropsych', 'respiratory_airway'];
    const { narrative } = summarize(topics.map((topic, index) => finding(`f${index}`, { topic_id: topic })));
    expect(narrative[0]).toMatch(/1 more is in the full report\./);
  });

  it('builds a food paragraph even when no concern qualifies', () => {
    const { narrative } = summarize([], [theme('food:fiber', { guide: GUIDE })]);
    expect(narrative).toHaveLength(4);
    expect(narrative[2]).toMatch(/^For food/);
  });

  it('is deterministic', () => {
    expect(rich()).toEqual(rich());
    expect(buildSummaryNarrative({ concerns: [], eat: [], limit: [], lenses: [], more_concerns_count: 0, medicine_names: [] })).toHaveLength(3);
  });
});

describe('buildReportSummary: medicine detection', () => {
  // Shaped like the sleep-group marker that the engine tags with its gene-named fallback medicine group:
  // clinical confirmation required, "Medication safety check", a gene-named group, a non-drug topic.
  function ftoShaped(overrides: Partial<TopFinding> = {}): TopFinding {
    return finding('fto', {
      gene: 'FTO',
      variant_name: 'FTO obesity/OSA-associated variant',
      topic_id: 'sleep',
      topic_ids: ['sleep'],
      health_area_labels: ['Sleep & Circadian Rhythms'],
      evidence_tiers: ['B_common_marker_indirect'],
      clinical_confirmation_required: true,
      actionability_level: 'clinical_confirmation',
      priority_group: 'clinical-medication:FTO',
      priority_reason: 'Medication safety check',
      priority_urgency: 'safety',
      priority_tone: 'danger',
      plain_title: 'Obesity and sleep apnea link in studies',
      direction_label: 'Higher outcome association in studies',
      ...overrides,
    });
  }

  it('does not treat the gene-named fallback group or the safety reason as a medicine', () => {
    expect(classifyFinding(ftoShaped())).toBe('habit');
    // The pack flags it "needs confirmation" but it is not a clinical result, so it is not a top concern.
    expect(summarize([ftoShaped()]).concerns).toEqual([]);
    const [concern] = summarize([ftoShaped({ clinical_confirmation_required: false, actionability_level: 'research_context', severity_class: 'moderate_risk' })]).concerns;
    expect(concern.kind).toBe('habit');
    for (const text of [concern.what_to_do, concern.applies_when ?? '', concern.why]) expect(text).not.toMatch(/medicine/i);
  });

  it('keeps a result titled only by a group label out of the concerns', () => {
    const placeholder = ftoShaped({ plain_title: 'Sleep and body clock research — see the exact result' });
    const summary = summarize([placeholder, finding('real')]);
    expect(ids(summary)).toEqual(['concern:real']);
  });

  it('classifies a non-confirm trait result in the same shape as a personal risk, never a medicine', () => {
    const kind = classifyFinding(ftoShaped({ clinical_confirmation_required: false, actionability_level: 'research_context', priority_reason: 'Review this signal', topic_id: 'metabolic', topic_ids: ['metabolic'] }));
    expect(kind).toBe('personal-risk');
  });

  it('does not let a sensitivity word alone make a medicine', () => {
    expect(classifyFinding(finding('s', { direction_label: 'Possible sensitivity signal', plain_title: 'Gluten sensitivity marker' }))).toBe('personal-risk');
  });

  it('still recognises the engine named medicine groups, pharmacogenomic topics and named drugs', () => {
    expect(classifyFinding(finding('g', { priority_group: 'clinical-medication:warfarin' }))).toBe('medicine');
    expect(classifyFinding(finding('t', { topic_id: 'pharmacogenomics', topic_ids: ['pharmacogenomics'] }))).toBe('medicine');
    expect(classifyFinding(finding('n', { topic_ids: ['cardiovascular', 'pharmacogenomics'], plain_title: 'Statin muscle-pain marker' }))).toBe('medicine');
  });

  it('gives each medicine concern a short next step that names the medicine', () => {
    const summary = summarize([
      medicine('w', { priority_group: 'clinical-medication:warfarin' }),
      medicine('c', { priority_group: 'clinical-medication:clopidogrel' }),
    ]);
    expect(summary.medicine_notes?.map((concern) => concern.what_to_do)).toEqual([
      'Tell your doctor or pharmacist about this result before you start or change clopidogrel.',
      'Tell your doctor or pharmacist about this result before you start or change warfarin.',
    ]);
    for (const concern of summary.medicine_notes ?? []) expect(concern.what_to_do).not.toMatch(/on your own/);
    // The shared safety sentence appears once, in the narrative.
    expect(summary.narrative.join(' ').match(/Do not start, stop or change a medicine on your own\./g)).toHaveLength(1);
  });
});

describe('buildReportSummary: wide input and medicine-heavy profiles', () => {
  const nineMedicines = (): TopFinding[] => [
    'warfarin', 'clopidogrel', 'statin', 'thiopurine', 'fluoropyrimidine', 'tacrolimus', 'HLA-drug-safety', 'g1', 'g2',
  ].map((key, index) => medicine(`med${index}`, { priority_group: `clinical-medication:${key}`, plain_title: `Medicine result ${index}` }));
  const fourRisks = (): TopFinding[] => ['cardiovascular', 'metabolic', 'cancer_risk', 'thyroid_autoimmune'].map(
    (topic, index) => finding(`risk${index}`, { topic_id: topic, topic_ids: [topic], evidence_tiers: MODERATE }),
  );

  it('shows every personal risk and keeps nine medicine findings in their own list of three', () => {
    const input = [...nineMedicines(), ...fourRisks()];
    const summary = summarize(input);
    expect(summary.concerns.map((concern) => concern.kind)).toEqual([
      'personal-risk', 'personal-risk', 'personal-risk', 'personal-risk',
    ]);
    expect(summary.concerns[0].rank).toBe(1);
    expect(summary.more_concerns_count).toBe(0);
    expect(summary.medicine_notes).toHaveLength(SUMMARY_LIMITS.maxMedicineNotes);
    expect(summary.medicine_notes?.map((concern) => concern.rank)).toEqual([1, 2, 3]);
    expect(summarize(shuffled(input))).toEqual(summary);
  });

  it('says in one sentence that the medicine list exists, and counts the medicine results left in the report', () => {
    const summary = summarize([...nineMedicines(), ...fourRisks().slice(0, 1)]);
    const text = summary.narrative.join(' ');
    expect(text.match(/"Before you take a medicine" list/g)).toHaveLength(1);
    expect(text).toMatch(/6 more medicine results are in the full report\./);
    expect(summary.narrative[1]).toMatch(/^Start with number 1\./);
    expect(summary.narrative[0]).toMatch(/^Only 1 result stands out/);
  });

  it('shows no medicine sentence when there is no medicine result', () => {
    expect(summarize(fourRisks()).narrative.join(' ')).not.toMatch(/Before you take a medicine/);
    expect(summarize(fourRisks()).medicine_notes).toEqual([]);
  });

  it('reads the wider reviewable list from a plan and falls back to the capped list', () => {
    const top = nineMedicines();
    const reviewable = [...top, ...fourRisks()];
    const wide = buildReportSummary(summaryInputFromPlan({ topFindings: top, reviewableFindings: reviewable, diet: { themes: [] } } as never));
    expect(wide.concerns[0].kind).toBe('personal-risk');
    const narrow = buildReportSummary(summaryInputFromPlan({ topFindings: top, diet: { themes: [] } } as never));
    expect(narrow.concerns).toEqual([]);
    expect(narrow.medicine_notes).toHaveLength(3);
  });

  it('lets a moderate-evidence directional risk appear, and keeps early evidence out', () => {
    const summary = summarize([...nineMedicines(), finding('b', { evidence_tiers: MODERATE }), finding('c', { evidence_tiers: EARLY, topic_id: 'metabolic' })]);
    expect(summary.concerns[0].concern_id).toBe('concern:b');
    expect(summary.concerns.some((concern) => concern.concern_id === 'concern:c')).toBe(false);
  });
});

describe('buildReportSummary: specific food picks need moderate evidence', () => {
  it('shows a pick as specific only with moderate or better evidence', () => {
    const picks = summarize([], [
      theme('food:a', { specificity: 'specific', evidence_level: 'Higher evidence' }),
      theme('food:b', { specificity: 'specific', evidence_level: 'Moderate evidence' }),
      theme('food:c', { specificity: 'specific', evidence_level: 'Limited evidence' }),
      theme('food:d', { specificity: 'specific', evidence_level: 'Evidence not graded' }),
    ]).eat;
    expect(Object.fromEntries(picks.map((pick) => [pick.theme_id, pick.specificity]))).toEqual({
      'food:a': 'specific',
      'food:b': 'specific',
      'food:c': 'general',
      'food:d': 'general',
    });
  });
});

describe('buildReportSummary: trait-like confirmation flags are not concerns', () => {
  // Shapes of four real results the packs flag "needs confirmation" that are not clinical concerns.
  const flaggedBase: Partial<TopFinding> = {
    clinical_confirmation_required: true,
    actionability_level: 'clinical_confirmation',
    priority_reason: 'Clinical review needed',
    priority_urgency: 'clinical',
    priority_tone: 'danger',
    evidence_tiers: ['A_clinical_guideline'],
  };
  const bloodGroup = (id: string, title: string): TopFinding => finding(id, {
    ...flaggedBase,
    topic_id: 'blood_groups_transfusion',
    topic_ids: ['blood_groups_transfusion'],
    effect_directions: ['trait'],
    interpretation_classes: ['trait_context'],
    clinical_states: ['not_applicable'],
    direction_label: 'Direction not established',
    plain_title: title,
  });
  const duffy = (): TopFinding => bloodGroup('duffy', 'Duffy FY*A/FY*B coding difference');
  const kidd = (): TopFinding => bloodGroup('kidd', 'Linked to a trait — Kidd antigen component');
  const nicotine = (): TopFinding => finding('nicotine', {
    ...flaggedBase,
    topic_id: 'cancer_risk',
    topic_ids: ['cancer_risk'],
    evidence_tiers: MODERATE,
    interpretation_classes: ['susceptibility_context'],
    plain_title: 'Stronger nicotine dependence in studies',
  });
  const performance = (): TopFinding => finding('perf', {
    ...flaggedBase,
    topic_id: 'muscle_performance_recovery',
    topic_ids: ['muscle_performance_recovery'],
    effect_directions: ['trait'],
    interpretation_classes: ['trait_context'],
    direction_label: 'Trait-associated',
    plain_title: 'Muscle and performance — no ability prediction',
  });
  const diabetes = (): TopFinding => finding('diabetes', {
    topic_id: 'core',
    topic_ids: ['core', 'metabolic'],
    evidence_tiers: MODERATE,
    interpretation_classes: ['susceptibility_context'],
    plain_title: 'Higher diabetes odds in studies',
    condition_labels: ['Type 2 diabetes'],
  });

  it('keeps the four trait-like flagged findings out and shows only the diabetes concern', () => {
    const input = [duffy(), kidd(), nicotine(), performance(), diabetes()];
    const summary = summarize(input);
    expect(summary.concerns.map((concern) => concern.source_finding_ids)).toEqual([['diabetes']]);
    expect(summary.concerns[0].headline).toBe('Higher diabetes odds in studies (GENEDIABETES)');
    expect(summary.concerns[0].kind).toBe('personal-risk');
    expect(summary.more_concerns_count).toBe(0);
    expect(summarize(shuffled(input))).toEqual(summary);
  });

  it('excludes blood-group and trait-only results by field, even with strong evidence', () => {
    expect(summarize([duffy(), kidd()]).concerns).toEqual([]);
    // A blood-group topic is excluded even when the class says clinical.
    const clinicalBlood = finding('x', {
      ...flaggedBase,
      topic_id: 'blood_groups_transfusion',
      topic_ids: ['blood_groups_transfusion'],
      interpretation_classes: ['clinically_actionable_variant'],
      clinical_states: ['clinically_confirmed'],
    });
    expect(summarize([clinicalBlood]).concerns).toEqual([]);
    // A trait-only finding with no risk direction is not a concern in any topic.
    expect(summarize([finding('t', { effect_directions: ['trait'], interpretation_classes: ['trait_context'] })]).concerns).toEqual([]);
    expect(summarize([finding('c', { effect_directions: ['context_dependent'] })]).concerns).toEqual([]);
  });

  it('shows a genuinely clinical result first, above a stated-risk personal risk', () => {
    const carrier = confirmFirst('carrier', { interpretation_classes: ['carrier_possibility'], clinical_states: ['carrier_possibility'], topic_id: 'hematology', topic_ids: ['hematology'], evidence_tiers: STRONG });
    const summary = summarize([diabetes(), nicotine(), carrier]);
    expect(summary.concerns.map((concern) => concern.source_finding_ids)).toEqual([['carrier'], ['diabetes']]);
    expect(summary.concerns.map((concern) => concern.kind)).toEqual(['confirm-first', 'personal-risk']);
  });

  it('keeps the clinician line and a short, condition-specific next step on a clinical result', () => {
    const [named] = summarize([confirmFirst('c1', { condition_labels: ['Hereditary hemochromatosis'], topic_id: 'hematology', topic_ids: ['hematology'] })]).concerns;
    expect(named.what_to_do).toBe('Ask your doctor or a genetic counselor about a confirming test for hereditary hemochromatosis.');
    expect(named.applies_when).toBe('Needs a doctor or lab to confirm.');
    expect(named.needs_clinician).toBe(true);
    const [unnamed] = summarize([confirmFirst('c2')]).concerns;
    expect(unnamed.what_to_do).toBe('Ask your doctor or a genetic counselor about a confirming test before you act on this.');
  });

  it('says honestly that few results stand out when fewer than three qualify', () => {
    const summary = summarize([duffy(), kidd(), nicotine(), performance(), diabetes()]);
    expect(summary.narrative[0]).toMatch(/^Only 1 result stands out in your DNA\./);
    expect(summary.narrative[0]).toMatch(/Few results stand out, and the full report has more to review\./);
    const two = summarize([diabetes(), finding('second', { topic_id: 'thyroid_autoimmune', evidence_tiers: MODERATE })]);
    expect(two.narrative[0]).toMatch(/^Only 2 results stand out/);
    const three = summarize(['a', 'b', 'c'].map((id, index) => finding(id, { topic_id: ['cardiovascular', 'metabolic', 'cancer_risk'][index] })));
    expect(three.narrative[0]).not.toMatch(/Only|Few results/);
  });

  it('still switches the blood sugar and weight lens on from the diabetes concern', () => {
    const themes = [
      theme('food:fiber', { helps_with: ['blood-sugar', 'heart'] }),
      theme('food:whole-grains', { helps_with: ['weight'] }),
    ];
    const summary = summarize([duffy(), kidd(), nicotine(), performance(), diabetes()], themes);
    expect(summary.lenses.map((lens) => lens.lens_id)).toContain('blood-sugar-weight');
    // A diabetes concern shaped without the metabolic topic still matches by its condition label.
    const byLabel = summarize([finding('d2', { topic_id: 'core', topic_ids: ['core'], condition_labels: ['Type 2 diabetes'] })], themes);
    expect(byLabel.lenses.map((lens) => lens.lens_id)).toContain('blood-sugar-weight');
  });
});

describe('buildReportSummary: headlines, why and clinician note', () => {
  const directionOnly = (id: string, title: string, overrides: Partial<TopFinding> = {}): TopFinding => finding(id, {
    plain_title: title,
    gene: 'STAT6',
    ...overrides,
  });

  it('builds a headline with a subject when the plain title only says which way it points', () => {
    for (const title of ['Higher in studies', 'Lower in studies', 'Higher outcome association', 'Higher outcome association in studies', 'Higher association in studies — Higher in studies', '']) {
      const [concern] = summarize([directionOnly('a', title, { condition_labels: ['Asthma'] })]).concerns;
      expect(concern.headline, title).toBe('Higher odds of asthma in studies (STAT6)');
    }
    const [lower] = summarize([directionOnly('b', 'Lower in studies', { condition_labels: ['Asthma'], direction_label: 'Lower outcome association in studies' })]).concerns;
    expect(lower.headline).toBe('Lower odds of asthma in studies (STAT6)');
  });

  it('falls back to the gene and area, then the variant name, never to a headline without a subject', () => {
    const [byArea] = summarize([directionOnly('a', 'Higher in studies', { topic_id: 'allergy_atopy_mast_cell', health_area_labels: ['Allergy, Atopy & Mast-Cell Context'] })]).concerns;
    expect(byArea.headline).toBe('Allergy and hay fever-type reactions: higher in studies (STAT6)');
    const noArea = { topic_id: 'synthetic_topic', health_area_labels: [] as string[] };
    const [byGene] = summarize([directionOnly('b', 'Higher in studies', noArea)]).concerns;
    expect(byGene.headline).toBe('A result linked to a health tendency (STAT6)');
    const [byVariant] = summarize([directionOnly('c', 'Higher in studies', { ...noArea, gene: '-', variant_name: 'Zinc transporter 8 change' })]).concerns;
    expect(byVariant.headline).toBe('Zinc transporter 8 change');
    const [bare] = summarize([directionOnly('d', 'Higher in studies', { ...noArea, gene: '-', variant_name: 'rs123' })]).concerns;
    expect(bare.headline).toBe('A result linked to a health tendency');
    for (const concern of [byArea, byGene, byVariant, bare]) expect(concern.headline).not.toMatch(/^(higher|lower)\b.*\bstudies$/i);
  });

  it('keeps a headline that already names its subject', () => {
    const [concern] = summarize([directionOnly('a', 'Higher diabetes odds in studies', { condition_labels: ['Type 2 diabetes'] })]).concerns;
    expect(concern.headline).toBe('Higher diabetes odds in studies (STAT6)');
  });

  it('moves a gene-first title to the end: the subject leads and the gene is small support', () => {
    const geneFirst = (title: string, gene: string, overrides: Partial<TopFinding> = {}) => summarize([finding('a', { plain_title: title, gene, ...overrides })]).concerns[0];
    expect(geneFirst('SLC30A8 C — higher diabetes odds in studies', 'SLC30A8').headline).toBe('Higher diabetes odds in studies (SLC30A8)');
    expect(geneFirst('HOXB13 G84E — higher prostate cancer chance', 'HOXB13').headline).toBe('Higher prostate cancer chance (HOXB13)');
    expect(geneFirst('HOXB13 G84E — higher prostate cancer chance', 'HOXB13').why).not.toMatch(/prostate|Studies link this/);
    // A title that is not a claim after the gene is left alone, and a gene already named is not repeated.
    expect(geneFirst('APOE ε4 — one of two DNA spots that define it', 'APOE').headline).toBe('APOE ε4 — one of two DNA spots that define it');
  });

  it('keeps a slash gene whole in the headline support and in basis_genes', () => {
    const [concern] = summarize([finding('a', { plain_title: 'Higher in studies — Blood sugar, insulin, appetite and weight — direction depends on the exact result', gene: 'CDKN2A/B', topic_id: 'metabolic' })]).concerns;
    expect(concern.headline).toBe('Blood sugar, insulin, appetite and weight (CDKN2A/B)');
    expect(concern.basis_genes).toEqual(['CDKN2A/B']);
    expect(concern.why).toBe('Which way it points depends on your exact result. In studies it moves the odds by a moderate amount; it does not decide the outcome.');
  });

  it('reads the claim out of a cut-off sentence title and spells out BMI', () => {
    const [concern] = summarize([finding('a', { gene: 'MC4R', plain_title: 'Higher in studies — Each C copy was associated with a modestly higher BMI in a large European ancestry…' })]).concerns;
    expect(concern.headline).toBe('Modestly higher body weight (BMI) in studies (MC4R)');
    expect(concern.why).not.toMatch(/body weight|Studies link this/);
    expect(concern.headline).not.toMatch(/…|European/);
  });

  it('never leaves the engine jargon phrase in why, and never starts a headline with a gene', () => {
    const [generic] = summarize([finding('g', { gene: 'GENEG', plain_title: '', topic_id: 'synthetic_topic', health_area_labels: [] })]).concerns;
    expect(generic.why).not.toMatch(/condition this marker is studied for/);
    expect(generic.why).toMatch(/higher likelihood of a health condition/);
    const cases: [string, string][] = [
      ['SLC30A8 C — higher diabetes odds in studies', 'SLC30A8'],
      ['Higher in studies — Blood sugar and weight', 'GENEX'],
      ['CHEK2 c.1100delC — moderately higher breast cancer risk if confirmed', 'CHEK2'],
    ];
    for (const [title, gene] of cases) {
      const [concern] = summarize([finding('x', { plain_title: title, gene })]).concerns;
      expect(concern.headline.length).toBeLessThanOrEqual(SUMMARY_LIMITS.maxHeadlineChars);
      expect(concern.headline).not.toMatch(/^[A-Z0-9]{3,}\d?\s+[—-]/);
    }
  });

  it('names the condition in why, and keeps the generic sentence when there is none', () => {
    const [named] = summarize([directionOnly('a', 'Higher in studies', { condition_labels: ['Type 2 diabetes'] })]).concerns;
    expect(named.why).toBe('Area of health: heart and blood vessels. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    expect(named.why).not.toMatch(/diabetes/);
    const [lower] = summarize([directionOnly('b', 'x', { condition_labels: ['Obesity'], direction_label: 'Lower outcome association in studies' })]).concerns;
    expect(lower.why).toMatch(/^Area of health: heart and blood vessels\. In studies it moves the odds down by a moderate amount/);
    const [byArea] = summarize([directionOnly('c', 'Higher in studies')]).concerns;
    // The headline already names the area, so the sub-line only says what the effect size means.
    expect(byArea.why).toBe('In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    const [generic] = summarize([directionOnly('d', 'Higher in studies', { topic_id: 'synthetic_topic', health_area_labels: [] })]).concerns;
    expect(generic.why).toMatch(/^In studies, this is linked to a higher likelihood of a health condition\./);
  });

  it('keeps every new sentence short and free of genotype patterns', () => {
    const summary = summarize([
      directionOnly('a', 'Higher in studies', { condition_labels: ['Type 2 diabetes'] }),
      directionOnly('b', 'Lower in studies', { topic_id: 'metabolic', topic_ids: ['metabolic'], health_area_labels: ['Metabolic Health & T2D'] }),
    ]);
    for (const text of allStrings(summary)) {
      for (const sentence of text.split(/(?<=[.!?])\s+/)) expect(sentence.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(28);
      expect(text).not.toMatch(GENOTYPE_LIKE_PATTERN);
    }
  });

  it('marks every concern, medicine note included, as worth reviewing with a clinician', () => {
    const withFollowUp = finding('p', { actionability_level: 'symptom_or_lab_conditioned', condition_labels: ['Type 2 diabetes'] });
    const summary = summarize([withFollowUp, confirmFirst('c'), medicine('m', { priority_group: 'clinical-medication:warfarin' }), finding('h', { topic_id: 'nutrients' })]);
    const all = [...summary.concerns, ...(summary.medicine_notes ?? [])];
    expect(all.map((concern) => concern.kind).sort()).toEqual(['confirm-first', 'habit', 'medicine', 'personal-risk']);
    expect(all.every((concern) => concern.needs_clinician)).toBe(true);
  });
});

describe('buildReportSummary: signal size', () => {
  const sized = (id: string, severity: TopFinding['severity_class'], overrides: Partial<TopFinding> = {}): TopFinding =>
    finding(id, { severity_class: severity, ...overrides });
  const manyMarkers = ['l1', 'l2', 'l3', 'l4', 'l5'];

  it('maps the pack severity class to a plain signal size', () => {
    expect(signalSizeOfSeverity('high_risk')).toBe('larger');
    expect(signalSizeOfSeverity('moderate_risk')).toBe('moderate');
    for (const other of ['low_risk', 'confirmation_required', 'context_dependent', 'trait', 'protective', undefined]) {
      expect(signalSizeOfSeverity(other)).toBe('smaller');
    }
    expect(SIGNAL_SIZE_RANK.larger).toBeGreaterThan(SIGNAL_SIZE_RANK.moderate);
    expect(SIGNAL_SIZE_RANK.moderate).toBeGreaterThan(SIGNAL_SIZE_RANK.smaller);
  });

  it('sets signal_size on every concern, and a merged concern takes its largest', () => {
    const summary = summarize([
      sized('a', 'high_risk', { topic_id: 'cardiovascular' }),
      sized('b', 'moderate_risk', { topic_id: 'metabolic' }),
      sized('c', 'low_risk', { topic_id: 'cancer_risk' }),
      confirmFirst('k', { severity_class: 'confirmation_required', topic_id: 'hematology' }),
      sized('m1', 'moderate_risk', { gene: 'GENEQ', topic_id: 'neuropsych' }),
      sized('m2', 'high_risk', { gene: 'GENEQ', topic_id: 'respiratory_airway' }),
    ]);
    const bySource = Object.fromEntries(summary.concerns.map((concern) => [concern.source_finding_ids.join('+'), concern.signal_size]));
    expect(bySource).toEqual({ a: 'larger', b: 'moderate', c: 'smaller', k: 'smaller', 'm1+m2': 'larger' });
  });

  it('does not let a strong many-marker smaller-signal concern outrank a moderate-evidence larger-signal one of the same kind', () => {
    const smallStrong = sized('small', 'low_risk', { evidence_tiers: STRONG, source_marker_ids: manyMarkers, related_marker_count: 5, topic_id: 'metabolic' });
    const largeModerate = sized('large', 'high_risk', { evidence_tiers: MODERATE, topic_id: 'cardiovascular' });
    const summary = summarize([smallStrong, largeModerate]);
    expect(ids(summary)).toEqual(['concern:large', 'concern:small']);
    expect(summary.concerns.map((concern) => concern.signal_size)).toEqual(['larger', 'smaller']);
    // The same would hold for habits, which are ranked by the same rule.
    const habits = summarize([
      sized('hs', 'low_risk', { evidence_tiers: STRONG, source_marker_ids: manyMarkers, topic_id: 'nutrients', direction_label: 'Reduced-function component' }),
      sized('hl', 'high_risk', { evidence_tiers: MODERATE, topic_id: 'nutrients', direction_label: 'Reduced-function component' }),
    ]);
    expect(ids(habits)).toEqual(['concern:hl', 'concern:hs']);
  });

  it('orders inside a kind by size, then evidence, then marker count, then id', () => {
    const summary = summarize([
      sized('e', 'low_risk', { evidence_tiers: STRONG, topic_id: 'metabolic' }),
      sized('d', 'moderate_risk', { evidence_tiers: MODERATE, topic_id: 'cancer_risk' }),
      sized('c', 'high_risk', { evidence_tiers: MODERATE, topic_id: 'neuropsych' }),
      sized('b', 'high_risk', { evidence_tiers: MODERATE, source_marker_ids: ['link-b', 'x1'], topic_id: 'cardiovascular' }),
      sized('a', 'high_risk', { evidence_tiers: STRONG, topic_id: 'thyroid_autoimmune' }),
    ]);
    expect(ids(summary)).toEqual(['concern:a', 'concern:b', 'concern:c', 'concern:d', 'concern:e']);
  });

  it('keeps the kind order ahead of the size: a smaller confirm-first still leads and a larger habit still trails', () => {
    const summary = summarize([
      sized('h', 'high_risk', { topic_id: 'nutrients', direction_label: 'Reduced-function component' }),
      sized('r', 'low_risk', { topic_id: 'metabolic' }),
      confirmFirst('k', { severity_class: 'confirmation_required', topic_id: 'hematology' }),
    ]);
    expect(summary.concerns.map((concern) => concern.kind)).toEqual(['confirm-first', 'personal-risk', 'habit']);
  });

  it('never lets a large size bring in weak evidence', () => {
    const summary = summarize([sized('weak', 'high_risk', { evidence_tiers: EARLY }), sized('ok', 'low_risk', { topic_id: 'metabolic' })]);
    expect(ids(summary)).toEqual(['concern:ok']);
  });

  it('gives the same order for any input order', () => {
    const input = (): TopFinding[] => [
      sized('s1', 'low_risk', { evidence_tiers: STRONG, source_marker_ids: manyMarkers, topic_id: 'metabolic' }),
      sized('s2', 'low_risk', { evidence_tiers: STRONG, topic_id: 'cancer_risk' }),
      sized('m1', 'moderate_risk', { evidence_tiers: MODERATE, topic_id: 'neuropsych' }),
      sized('l1', 'high_risk', { evidence_tiers: MODERATE, topic_id: 'cardiovascular' }),
      sized('l2', 'high_risk', { evidence_tiers: STRONG, topic_id: 'thyroid_autoimmune' }),
      medicine('w', { priority_group: 'clinical-medication:warfarin', severity_class: 'high_risk' }),
    ];
    const base = summarize(input());
    expect(ids(base)).toEqual(['concern:l2', 'concern:l1', 'concern:m1', 'concern:s1', 'concern:s2']);
    expect(summarize([...input()].reverse())).toEqual(base);
    expect(summarize(shuffled(input()))).toEqual(base);
    expect(summarize(shuffled(shuffled(input())))).toEqual(base);
  });

  it('names the size in ranking_reason only when the size decided the place', () => {
    const summary = summarize([
      sized('small', 'low_risk', { evidence_tiers: STRONG, source_marker_ids: manyMarkers, topic_id: 'metabolic' }),
      sized('large', 'high_risk', { evidence_tiers: MODERATE, topic_id: 'cardiovascular' }),
    ]);
    const [large, small] = summary.concerns;
    expect(large.ranking_reason).toMatch(/effect size in studies decided its place: results with a larger effect come before smaller ones/);
    expect(small.ranking_reason).toMatch(/effect size in studies decided its place: results with a smaller effect come after larger ones/);
    // Same size everywhere: evidence and markers decided, so the size is not named.
    const same = summarize([finding('a', { topic_id: 'cardiovascular' }), finding('b', { topic_id: 'metabolic', evidence_tiers: STRONG })]);
    for (const concern of same.concerns) expect(concern.ranking_reason).not.toMatch(/effect size/);
    // A larger concern that was already first by evidence does not claim the size decided it.
    const already = summarize([sized('x', 'high_risk', { evidence_tiers: STRONG, topic_id: 'cardiovascular' }), sized('y', 'low_risk', { evidence_tiers: MODERATE, topic_id: 'metabolic' })]);
    for (const concern of already.concerns) expect(concern.ranking_reason).not.toMatch(/effect size/);
  });

  it('does not let the two-per-area rule swap a larger concern for one two size steps smaller', () => {
    const summary = summarize([
      sized('h1', 'high_risk', { evidence_tiers: STRONG, topic_id: 'cardiovascular' }),
      sized('h2', 'high_risk', { evidence_tiers: STRONG, topic_id: 'cardiovascular' }),
      sized('h3', 'high_risk', { evidence_tiers: MODERATE, topic_id: 'cardiovascular' }),
      sized('m1', 'low_risk', { evidence_tiers: STRONG, topic_id: 'metabolic' }),
      sized('c1', 'low_risk', { evidence_tiers: STRONG, topic_id: 'cancer_risk' }),
      sized('t1', 'low_risk', { evidence_tiers: STRONG, topic_id: 'thyroid_autoimmune' }),
      sized('n1', 'low_risk', { evidence_tiers: STRONG, topic_id: 'neuropsych' }),
    ]);
    expect(ids(summary)).toEqual(['concern:h1', 'concern:h2', 'concern:h3', 'concern:c1', 'concern:m1']);
    expect(summary.concerns[2].ranking_reason).toMatch(/already listed/);
  });

  it('still lets the two-per-area rule swap in a comparable concern one size step smaller', () => {
    const summary = summarize([
      sized('h1', 'high_risk', { evidence_tiers: STRONG, topic_id: 'cardiovascular' }),
      sized('h2', 'high_risk', { evidence_tiers: STRONG, topic_id: 'cardiovascular' }),
      sized('h3', 'high_risk', { evidence_tiers: MODERATE, topic_id: 'cardiovascular' }),
      sized('m1', 'moderate_risk', { evidence_tiers: STRONG, topic_id: 'metabolic' }),
      sized('c1', 'moderate_risk', { evidence_tiers: STRONG, topic_id: 'cancer_risk' }),
      sized('t1', 'moderate_risk', { evidence_tiers: STRONG, topic_id: 'thyroid_autoimmune' }),
      sized('n1', 'moderate_risk', { evidence_tiers: STRONG, topic_id: 'neuropsych' }),
    ]);
    expect(ids(summary)).toEqual(['concern:h1', 'concern:h2', 'concern:c1', 'concern:m1', 'concern:n1']);
    expect(summary.more_concerns_count).toBe(2);
  });
});

describe('buildReportSummary: flagged "needs confirmation" results', () => {
  // The pack flags a result "needs confirmation" with no clinical class: shaped like the real prostate, colon,
  // lipoprotein and breast markers (tier A or B, a risk direction, a susceptibility class).
  const flagged = (id: string, overrides: Partial<TopFinding> = {}): TopFinding => finding(id, {
    clinical_confirmation_required: true,
    actionability_level: 'clinical_confirmation',
    priority_reason: 'Clinical review needed',
    priority_urgency: 'clinical',
    priority_tone: 'danger',
    interpretation_classes: ['susceptibility_context'],
    topic_id: 'cancer_risk',
    topic_ids: ['cancer_risk'],
    plain_title: `GENE${id.toUpperCase()} — higher prostate cancer chance`,
    ...overrides,
  });

  it('shows a tier A or B condition risk as a personal risk that says it still needs confirming', () => {
    for (const tiers of [MODERATE, STRONG]) {
      const [concern] = summarize([flagged('p', { evidence_tiers: tiers })]).concerns;
      expect(concern.kind).toBe('personal-risk');
      expect(concern.headline).toBe('Higher prostate cancer chance (GENEP)');
      expect(concern.why).toMatch(/This result still needs confirming before it means anything for you\.$/);
      expect(concern.what_to_do).toMatch(/Ask your doctor how to confirm this result/);
      expect(concern.needs_clinician).toBe(true);
      expect(concern.ranking_reason).toMatch(/still needs confirming, so the card says so/);
    }
    // An unflagged result carries no such sentence.
    const [plain] = summarize([finding('u', { plain_title: 'GENEU — higher prostate cancer chance', topic_id: 'cancer_risk' })]).concerns;
    expect(plain.why).not.toMatch(/needs confirming/);
  });

  it('keeps behaviour, trait and addiction-style results hidden', () => {
    const hidden: [string, Partial<TopFinding>][] = [
      ['nicotine', { plain_title: 'CHRNA5 — stronger nicotine dependence in studies' }],
      ['alcohol', { plain_title: 'GENEA — higher alcohol use in studies' }],
      ['caffeine', { plain_title: 'GENEC — slower caffeine breakdown, higher risk of jitters' }],
      ['craving', { condition_labels: ['Food cravings'], plain_title: 'GENEF — higher cancer risk context' }],
      ['trait class', { interpretation_classes: ['trait_context'], effect_directions: ['trait'] }],
      ['no risk direction', { effect_directions: ['context_dependent'], interpretation_classes: ['susceptibility_context'] }],
      ['blood group', { topic_id: 'blood_groups_transfusion', topic_ids: ['blood_groups_transfusion'], plain_title: 'Kidd antigen — higher cancer chance' }],
      ['placeholder', { plain_title: 'Cancer research — see the exact result' }],
      ['lifestyle topic', { topic_id: 'sleep', topic_ids: ['sleep'] }],
      ['no condition named', { plain_title: 'GENEN — higher in studies — something unnamed' }],
      ['direction unclear', { direction_label: 'Direction not established' }],
      ['early evidence', { evidence_tiers: EARLY }],
    ];
    for (const [name, overrides] of hidden) {
      expect(summarize([flagged('x', overrides)]).concerns, name).toEqual([]);
    }
  });

  it('tells a condition risk from a behaviour result by fields, and exposes the rule', () => {
    expect(isConditionRisk(flagged('a'))).toBe(true);
    expect(isConditionRisk(flagged('a', { condition_labels: ['Hereditary hemochromatosis'], plain_title: 'GENEA — a result' }))).toBe(true);
    expect(isConditionRisk(flagged('a', { plain_title: 'GENEA — stronger nicotine dependence' }))).toBe(false);
    expect(isConditionRisk(flagged('a', { effect_directions: ['trait'] }))).toBe(false);
    expect(isConditionRisk(flagged('a', { topic_id: 'nutrients', topic_ids: ['nutrients'] }))).toBe(false);
  });

  it('ranks a flagged condition risk like any personal risk: by size, evidence, markers, then id', () => {
    const summary = summarize([
      finding('plain', { severity_class: 'moderate_risk', evidence_tiers: MODERATE, topic_id: 'cardiovascular' }),
      flagged('big', { severity_class: 'high_risk', evidence_tiers: MODERATE }),
      flagged('small', { severity_class: 'low_risk', evidence_tiers: STRONG, topic_id: 'neuropsych', topic_ids: ['neuropsych'], plain_title: 'GENEZ — higher brain disease chance' }),
    ]);
    expect(ids(summary)).toEqual(['concern:big', 'concern:plain', 'concern:small']);
    expect(summary.concerns.every((concern) => concern.kind === 'personal-risk')).toBe(true);
    // Not first just because it is flagged: an unflagged result of the same size and evidence sorts by id.
    const tie = summarize([flagged('b'), finding('a', { topic_id: 'cardiovascular' })]);
    expect(ids(tie)).toEqual(['concern:a', 'concern:b']);
  });

  it('keeps the confirming line when a flagged result merges with an unflagged one', () => {
    const summary = summarize([
      flagged('f', { gene: 'GENEQ' }),
      finding('u', { gene: 'GENEQ', topic_id: 'cancer_risk', plain_title: 'GENEQ — higher prostate cancer chance' }),
    ]);
    expect(summary.concerns).toHaveLength(1);
    expect(summary.concerns[0].why).toMatch(/needs confirming/);
    expect(summary.concerns[0].source_finding_ids).toEqual(['f', 'u']);
  });

  it('stays in the same order for any input order and keeps every sentence short', () => {
    const input = (): TopFinding[] => [flagged('a'), flagged('b', { topic_id: 'metabolic', topic_ids: ['metabolic'], plain_title: 'GENEB — higher diabetes odds in studies' }), finding('c')];
    const base = summarize(input());
    expect(summarize([...input()].reverse())).toEqual(base);
    for (const text of allStrings(base)) {
      for (const sentence of text.split(/(?<=[.!?])\s+/)) expect(sentence.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(28);
    }
  });
});

describe('buildReportSummary: medicine notes', () => {
  const med = (id: string, key: string | undefined, overrides: Partial<TopFinding> = {}): TopFinding =>
    medicine(id, { ...(key ? { priority_group: `clinical-medication:${key}` } : {}), ...overrides });

  it('keeps medicine out of the ranked slots and lists it in its own list', () => {
    const summary = summarize([med('w', 'warfarin'), finding('r'), med('s', 'statin', { plain_title: 'Statin muscle-pain marker' })]);
    expect(summary.concerns.map((concern) => concern.kind)).toEqual(['personal-risk']);
    expect(summary.medicine_notes?.map((concern) => concern.kind)).toEqual(['medicine', 'medicine']);
    expect(summary.concerns.map((concern) => concern.rank)).toEqual([1]);
    expect(summary.medicine_notes?.map((concern) => concern.rank)).toEqual([1, 2]);
    // Five ranked concerns are still all personal risks even with medicine present.
    const five = summarize([
      ...['cardiovascular', 'metabolic', 'cancer_risk', 'thyroid_autoimmune', 'neuropsych'].map((topic, index) => finding(`r${index}`, { topic_id: topic })),
      med('w', 'warfarin'),
    ]);
    expect(five.concerns).toHaveLength(5);
    expect(five.concerns.every((concern) => concern.kind === 'personal-risk')).toBe(true);
    expect(five.medicine_notes).toHaveLength(1);
    expect(five.more_concerns_count).toBe(0);
  });

  it('sorts a named high-stakes medicine or a larger signal first, then size, evidence, markers and id', () => {
    const summary = summarize([
      med('a', undefined),
      med('b', undefined, { severity_class: 'high_risk' }),
      med('c', 'warfarin'),
      med('d', 'tacrolimus', { evidence_tiers: MODERATE }),
      med('e', 'clopidogrel', { severity_class: 'high_risk' }),
    ]);
    expect(summary.medicine_notes?.map((concern) => concern.source_finding_ids[0])).toEqual(['b', 'e', 'c']);
    expect(summary.medicine_notes?.map((concern) => concern.signal_size)).toEqual(['larger', 'larger', 'moderate']);
    // Without a larger signal, the named medicine beats the nameless one even though its id sorts later.
    const named = summarize([med('a', undefined), med('z', 'warfarin')]);
    expect(named.medicine_notes?.map((concern) => concern.source_finding_ids[0])).toEqual(['z', 'a']);
    // Evidence then id decide among equal ones.
    const equal = summarize([med('p', 'warfarin', { evidence_tiers: MODERATE }), med('q', 'statin'), med('r', 'thiopurine')]);
    expect(equal.medicine_notes?.map((concern) => concern.source_finding_ids[0])).toEqual(['q', 'r', 'p']);
    expect(summarize(shuffled([med('a', undefined), med('b', undefined, { severity_class: 'high_risk' }), med('c', 'warfarin')]))).toEqual(
      summarize([med('a', undefined), med('b', undefined, { severity_class: 'high_risk' }), med('c', 'warfarin')]),
    );
  });

  it('caps the list at three and says how many more are left in the report', () => {
    const summary = summarize(['warfarin', 'clopidogrel', 'statin', 'thiopurine', 'fluoropyrimidine'].map((key, index) => med(`m${index}`, key)));
    expect(summary.medicine_notes).toHaveLength(3);
    expect(summary.concerns).toEqual([]);
    expect(summary.narrative.join(' ')).toMatch(/2 more medicine results are in the full report\./);
  });

  it('is never a personal risk, never gives a dose, and never shows genotype text', () => {
    const summary = buildReportSummary({
      topFindings: [med('w', 'warfarin', { plain_title: 'Warfarin dosing — may need a lower dose' }), med('s', 'statin')],
      foodThemes: [],
      copyFor: () => ({ why_it_matters: 'You carry AG/GG here.', review_action: 'Take 5 mg now. Your genotype CT matters.' }),
    });
    for (const note of summary.medicine_notes ?? []) {
      expect(note.kind).toBe('medicine');
      expect(note.needs_clinician).toBe(true);
      expect(note.applies_when).toMatch(/^Only matters if you take or are offered /);
      expect(note.what_to_do).toMatch(/^Tell your doctor or pharmacist about this result before you start or change /);
      for (const text of [note.headline, note.why, note.what_to_do, note.applies_when ?? '', note.ranking_reason]) {
        expect(text).not.toMatch(GENOTYPE_LIKE_PATTERN);
        expect(text).not.toMatch(/\b\d+\s?(?:mg|mcg|ml)\b/i);
        expect(text).not.toMatch(/personal risk of/i);
      }
    }
    expect(summary.medicine_notes?.[0].ranking_reason).toMatch(/names a medicine where a mismatch can matter a lot/);
  });

  it('names the medicine list in one narrative sentence only when it is not empty', () => {
    const withMedicine = summarize([finding('r'), med('w', 'warfarin')]).narrative.join(' ');
    expect(withMedicine.match(/"Before you take a medicine" list/g)).toHaveLength(1);
    expect(withMedicine).toMatch(/only matter if you take or are offered warfarin/);
    expect(summarize([finding('r')]).narrative.join(' ')).not.toMatch(/Before you take a medicine/);
  });
});

describe('ranking rules text', () => {
  it('lists the policy in plain language', () => {
    expect(RANKING_RULES_PLAIN).toHaveLength(9);
    expect(RANKING_RULES_PLAIN[1]).toMatch(/confirm-first \(genuinely clinical only\), then personal-risk, then habit\. Medicine results never take a ranked slot/);
    expect(RANKING_RULES_PLAIN[2]).toMatch(/larger signal first.*then stronger evidence, then more independent markers, then id/);
    expect(RANKING_RULES_PLAIN[8]).toMatch(/probable or potential tendency/);
  });
});
