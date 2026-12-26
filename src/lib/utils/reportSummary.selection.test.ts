// ./src/lib/utils/reportSummary.selection.test.ts
import { describe, expect, it } from 'vitest';
import type { TopFinding } from './actionabilityEngine';
import type { EffectEvidence } from '../types/genomics';
import type { AncestryGroup, SelectionMarker } from './reportSummary.types';
import { buildReportSummary, summaryInputFromPlan } from './reportSummary';
import {
  burdenOrder,
  cardQualifiesAsRanked,
  excessCopies,
  groupFrequency,
  isCommonInGroup,
  markerQualifiesAsRanked,
  selectionMarkersOf,
  studiesEuropeanOnly,
  usableOddsRatio,
  validFrequencies,
} from './reportSummarySelection';
import {
  EUROPEAN_STUDIES_LINE,
  GENE_POOR_REGION_LABEL,
  MOST_PEOPLE_CARRY_LINE,
  SELECTION_RULES,
  SELECTION_RULES_PLAIN,
  VAGUE_SUBJECT_ORDER,
} from './reportSummaryRules';
import { displayGenes, vagueSubjectOf } from './reportSummaryWording';

/*
The selection rules (rule 10 in reportSummaryRules.ts) as pure tests on synthetic findings: the typical-person gate,
the effect-size floor, the burden order, the two calm wording lines, the ancestry input and the gene-label noise rule.
Only invented ids, copy counts, frequencies and odds ratios: no genotype letters and no real person's data.
*/

const MODERATE = ['B_replicated_common_marker'];
const STRONG = ['A_clinically_actionable_common_variant'];
const ALL = (p: number) => ({ EUR: p, AFR: p, EAS: p, SAS: p, AMR: p });

function finding(id: string, overrides: Partial<TopFinding> = {}): TopFinding {
  const topic = overrides.topic_id ?? 'cardiovascular';
  return {
    finding_id: id,
    source_marker_ids: [`link-${id}`],
    rsid: `rs-${id}`,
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
    direction_label: 'Higher outcome association in studies',
    priority_reason: 'Review this signal',
    priority_urgency: 'discussion',
    priority_tone: 'warning',
    ...overrides,
  };
}

/** A finding in its own body area (so the two-per-area rule never interferes) carrying one selection marker. */
let areaCounter = 0;
function carried(id: string, marker: Partial<SelectionMarker> | null, overrides: Partial<TopFinding> = {}): TopFinding {
  areaCounter += 1;
  const topic = `synthetic_area_${areaCounter}`;
  return finding(id, {
    topic_id: topic,
    topic_ids: [topic],
    ...(marker ? { selection_markers: [{ rsid: `rs-${id}`, copies: 2, ...marker }] } : {}),
    ...overrides,
  });
}

function build(findings: TopFinding[], ancestry?: AncestryGroup | null) {
  return buildReportSummary({ topFindings: findings, foodThemes: [], ...(ancestry !== undefined ? { ancestry } : {}) });
}

const ids = (summary: ReturnType<typeof build>) => summary.concerns.map((concern) => concern.source_finding_ids[0]);

describe('the thresholds are data and pinned', () => {
  it('names the three numbers and the gated kinds', () => {
    expect(SELECTION_RULES.typicalPersonMinExcess).toBe(0.5);
    expect(SELECTION_RULES.minPerAlleleOddsRatio).toBe(1.2);
    expect(SELECTION_RULES.commonAlleleFrequency).toBe(0.5);
    expect([...SELECTION_RULES.gatedKinds]).toEqual(['personal-risk', 'habit']);
    expect(SELECTION_RULES_PLAIN).toHaveLength(5);
  });
});

describe('typical-person gate: copies - 2p >= 0.5', () => {
  const qualifies = (copies: number, p: number) => markerQualifiesAsRanked({ rsid: 'x', copies, frequency: ALL(p) }, null);

  it('judges each copy count against twice the allele frequency', () => {
    expect(qualifies(1, 0.5)).toBe(false); // one copy of a 50% allele is typical
    expect(qualifies(2, 0.5)).toBe(true);
    expect(qualifies(1, 0.3)).toBe(false); // 0.4
    expect(qualifies(2, 0.3)).toBe(true);
    expect(qualifies(1, 0.25)).toBe(true); // exactly 0.5
    expect(qualifies(1, 0.1)).toBe(true);
    expect(qualifies(2, 0.75)).toBe(true); // exactly 0.5
    expect(qualifies(2, 0.76)).toBe(false);
    expect(qualifies(2, 0.9)).toBe(false);
    expect(qualifies(1, 0.01)).toBe(true);
  });

  it('never holds back a marker with no frequency or no known copy count', () => {
    expect(markerQualifiesAsRanked({ rsid: 'x', copies: 2 }, null)).toBe(true);
    expect(markerQualifiesAsRanked({ rsid: 'x', copies: null, frequency: ALL(0.9) }, null)).toBe(true);
    expect(excessCopies({ rsid: 'x', copies: 2 }, 'EUR')).toBeNull();
  });

  it('moves a common-allele card to more results: counted, never padded, never dropped from the report', () => {
    const typical = carried('common', { frequency: ALL(0.8), copies: 2 });
    const unusual = carried('rare', { frequency: ALL(0.1), copies: 1 });
    const unknown = carried('unknown', null);
    const summary = build([typical, unusual, unknown]);
    expect(ids(summary).sort()).toEqual(['rare', 'unknown']);
    expect(summary.concerns).toHaveLength(2);
    expect(summary.more_concerns_count).toBe(1);
  });

  it('shows fewer than five when fewer qualify (no padding from the gated cards)', () => {
    const findings = [
      ...['a', 'b', 'c'].map((id) => carried(id, { frequency: ALL(0.1), copies: 1 })),
      ...['d', 'e', 'f', 'g', 'h'].map((id) => carried(id, { frequency: ALL(0.9), copies: 2 })),
    ];
    const summary = build(findings);
    expect(summary.concerns).toHaveLength(3);
    expect(summary.more_concerns_count).toBe(5);
    expect(summary.concerns.map((concern) => concern.rank)).toEqual([1, 2, 3]);
  });

  it('shows nothing, honestly, when no card qualifies', () => {
    const summary = build(['a', 'b'].map((id) => carried(id, { frequency: ALL(0.9), copies: 2 })));
    expect(summary.concerns).toEqual([]);
    expect(summary.more_concerns_count).toBe(2);
  });

  it('qualifies a card when ANY carried marker on it qualifies', () => {
    const merged = carried('merged', null, {
      selection_markers: [
        { rsid: 'rs-common', copies: 2, frequency: ALL(0.9) },
        { rsid: 'rs-rare', copies: 1, frequency: ALL(0.05) },
      ],
    });
    expect(ids(build([merged]))).toEqual(['merged']);
    const allCommon = carried('allcommon', null, {
      selection_markers: [
        { rsid: 'rs-1', copies: 2, frequency: ALL(0.9) },
        { rsid: 'rs-2', copies: 2, frequency: ALL(0.8) },
      ],
    });
    expect(ids(build([allCommon]))).toEqual([]);
  });

  it('builds a merged card from the findings that pass, so a typical-person marker lends it neither count nor lead', () => {
    const common = carried('aaa-common', { frequency: ALL(0.9), copies: 2 }, { gene: 'SHARED', condition_labels: ['Type 2 diabetes'], evidence_tiers: STRONG });
    const unusual = carried('zzz-unusual', { frequency: ALL(0.05), copies: 1 }, { gene: 'SHARED', condition_labels: ['Type 2 diabetes'] });
    const [card] = build([common, unusual]).concerns;
    expect(build([common, unusual]).concerns).toHaveLength(1);
    expect(card.source_finding_ids).toEqual(['zzz-unusual']);
    expect(card.basis_marker_count).toBe(1);
    expect(card.confidence).toBe('moderate'); // the strong-evidence common finding is not part of it
    expect(card.basis_marker_link_ids).toEqual(['link-zzz-unusual']);
    // None passing: the whole group is one card that is counted in more results, not shown.
    const none = build([common, carried('bbb-common', { frequency: ALL(0.8), copies: 2 }, { gene: 'SHARED', condition_labels: ['Type 2 diabetes'] })]);
    expect(none.concerns).toEqual([]);
    expect(none.more_concerns_count).toBe(1);
  });

  it('treats a merged finding with no data as unknown, so the whole card is not held back', () => {
    const withData = carried('withdata', { frequency: ALL(0.9), copies: 2 }, { gene: 'SHARED', condition_labels: ['Type 2 diabetes'] });
    const withoutData = carried('without', null, { gene: 'SHARED', condition_labels: ['Type 2 diabetes'] });
    expect(ids(build([withData])).length).toBe(0);
    expect(build([withData, withoutData]).concerns).toHaveLength(1);
  });

  it('uses the person\'s group when chosen and the AVERAGE of the groups otherwise, never EUR', () => {
    const frequency = { EUR: 0.7, AFR: 0.1, EAS: 0.1, SAS: 0.1, AMR: 0.1 }; // average 0.22
    const card = () => carried('card', { frequency, copies: 1 });
    expect(groupFrequency(frequency, null)).toBeCloseTo(0.22, 10);
    expect(groupFrequency(frequency, 'EUR')).toBe(0.7);
    expect(ids(build([card()]))).toEqual(['card']); // 1 - 0.44 = 0.56: passes on the average
    expect(ids(build([card()], null))).toEqual(['card']);
    expect(ids(build([card()], 'AFR'))).toEqual(['card']);
    expect(ids(build([card()], 'EUR'))).toEqual([]); // 1 - 1.4: typical for this group
  });

  it('ignores an invalid ancestry value and an invalid frequency', () => {
    const card = carried('card', { frequency: ALL(0.9), copies: 2 });
    expect(ids(build([card], 'XXX' as unknown as AncestryGroup))).toEqual([]);
    expect(validFrequencies({ populations: { EUR: 1.2, AFR: -0.1, EAS: Number.NaN, SAS: 0.2, AMR: 0.3 } as never, source: 's' })).toEqual({ SAS: 0.2, AMR: 0.3 });
    expect(validFrequencies({ populations: {} as never, source: 's' })).toBeUndefined();
    expect(validFrequencies(null)).toBeUndefined();
  });

  it('is available through the plan input helper', () => {
    const input = summaryInputFromPlan({ topFindings: [], diet: undefined } as never, undefined, 'EAS');
    expect(input.ancestry).toBe('EAS');
    expect(summaryInputFromPlan({ topFindings: [], diet: undefined } as never).ancestry).toBeUndefined();
  });
});

describe('never hides clinical, flagged or large rows', () => {
  const common = { frequency: ALL(0.95), copies: 2 };

  it('keeps a result the pack flags as needing confirmation', () => {
    const flaggedRow = carried('flagged', common, {
      severity_class: 'confirmation_required',
      clinical_confirmation_required: true,
      actionability_level: 'clinical_confirmation',
      evidence_tiers: STRONG,
      plain_title: 'Higher in studies — Synthetic clot risk factor',
    });
    expect(ids(build([flaggedRow]))).toEqual(['flagged']);
  });

  it('keeps a card promoted by copy count, a curator-large row and a high-risk row', () => {
    const promoted = carried('promoted', common, {
      larger_by_copy_count: true,
      severity_class: 'confirmation_required',
      clinical_confirmation_required: true,
      actionability_level: 'clinical_confirmation',
      evidence_tiers: STRONG,
      plain_title: 'Higher in studies — Synthetic clot risk factor',
    });
    const large = carried('large', { ...common, large: true });
    const high = carried('high', common, { severity_class: 'high_risk' });
    const plain = carried('plain', common);
    expect(ids(build([promoted, large, high, plain])).sort()).toEqual(['high', 'large', 'promoted']);
  });

  it('keeps a confirm-first card whatever its frequency', () => {
    const clinical = carried('clinical', common, {
      severity_class: 'confirmation_required',
      clinical_confirmation_required: true,
      actionability_level: 'clinical_confirmation',
      interpretation_classes: ['clinically_actionable_variant'],
      evidence_tiers: STRONG,
    });
    const summary = build([clinical]);
    expect(summary.concerns[0].kind).toBe('confirm-first');
  });

  it('keeps a large-flagged row even with a small curated odds ratio', () => {
    const card = carried('lowor', { copies: 2, frequency: ALL(0.9), odds_ratio: 1.05, large: true });
    expect(ids(build([card]))).toEqual(['lowor']);
  });

  it('exempts by card level in the pure helper too', () => {
    expect(cardQualifiesAsRanked([{ rsid: 'x', copies: 2, frequency: ALL(0.9) }], null, true)).toBe(true);
    expect(cardQualifiesAsRanked([{ rsid: 'x', copies: 2, frequency: ALL(0.9) }], null, false)).toBe(false);
    expect(cardQualifiesAsRanked([], null, false)).toBe(true);
  });
});

describe('effect-size floor: a comparable curated odds ratio below 1.2', () => {
  const evidence = (overrides: Partial<EffectEvidence> = {}): EffectEvidence => ({
    measure: 'OR', estimate: 1.15, contrast: 'per_copy', inheritance_model: 'additive', phenotype: 'Synthetic outcome',
    verification_status: 'primary_source_checked', ...overrides,
  });
  const usable = (overrides: Partial<EffectEvidence> = {}, allele = 'A') => usableOddsRatio({ effect_evidence: [evidence(overrides)], effect_allele: allele });

  it('reads only checked, per-copy or one-copy odds ratios for the row\'s own allele and above 1', () => {
    expect(usable()).toBe(1.15);
    expect(usable({ contrast: 'one_copy_vs_none', inheritance_model: null })).toBe(1.15);
    expect(usable({ inheritance_model: 'unspecified' })).toBe(1.15);
    expect(usable({ inheritance_model: null })).toBe(1.15);
    expect(usable({ contrast: 'two_copies_vs_none', inheritance_model: null })).toBeNull();
    expect(usable({ inheritance_model: 'recessive' })).toBeNull();
    expect(usable({ inheritance_model: 'dominant' })).toBeNull();
    expect(usable({ contrast: 'one_copy_vs_none', inheritance_model: 'recessive' })).toBeNull();
    expect(usable({ measure: 'beta' })).toBeNull();
    expect(usable({ measure: 'RR' })).toBeNull();
    expect(usable({ verification_status: 'unverified' })).toBeNull();
    expect(usable({ estimate_qualifier: 'more_than' })).toBeNull();
    expect(usable({ estimate: 0.8 })).toBeNull();
    expect(usable({ estimate: 1 })).toBeNull();
    expect(usable({ estimate: null })).toBeNull();
    expect(usable({ estimate_allele: 'G' }, 'A')).toBeNull();
    expect(usable({ estimate_allele: 'a' }, 'A')).toBe(1.15);
    expect(usableOddsRatio({ effect_evidence: null })).toBeNull();
    expect(usableOddsRatio({})).toBeNull();
  });

  it('takes the highest comparable record, so a second, larger record is never hidden', () => {
    expect(usableOddsRatio({ effect_allele: 'A', effect_evidence: [evidence({ estimate: 1.19 }), evidence({ estimate: 1.75 })] })).toBe(1.75);
  });

  it('keeps 1.2 and above, hides below, and leaves rows without a usable ratio alone', () => {
    const at = (odds_ratio: number | undefined) => ids(build([carried('c', { copies: 2, frequency: ALL(0.1), ...(odds_ratio !== undefined ? { odds_ratio } : {}) })]));
    expect(at(1.19)).toEqual([]);
    expect(at(1.2)).toEqual(['c']);
    expect(at(1.5)).toEqual(['c']);
    expect(at(undefined)).toEqual(['c']);
  });

  it('applies the floor with no frequency at all, and counts the card in more results', () => {
    const small = carried('small', { copies: 1, odds_ratio: 1.1 });
    const big = carried('big', { copies: 1, odds_ratio: 1.6 });
    const summary = build([small, big]);
    expect(ids(summary)).toEqual(['big']);
    expect(summary.more_concerns_count).toBe(1);
  });

  it('needs ONE marker that passes both tests together', () => {
    const split = carried('split', null, {
      selection_markers: [
        { rsid: 'rs-a', copies: 2, frequency: ALL(0.9), odds_ratio: 1.8 }, // typical for the group
        { rsid: 'rs-b', copies: 1, frequency: ALL(0.05), odds_ratio: 1.1 }, // small effect
      ],
    });
    expect(ids(build([split]))).toEqual([]);
    const together = carried('together', null, {
      selection_markers: [
        { rsid: 'rs-a', copies: 2, frequency: ALL(0.9), odds_ratio: 1.8 },
        { rsid: 'rs-b', copies: 1, frequency: ALL(0.05), odds_ratio: 1.4 },
      ],
    });
    expect(ids(build([together]))).toEqual(['together']);
  });

  it('applies only to the gated kinds, never to a medicine note', () => {
    const medicine = carried('med', { copies: 1, odds_ratio: 1.05, frequency: ALL(0.9) }, { topic_id: 'pharmacogenomics', topic_ids: ['pharmacogenomics'] });
    expect(build([medicine]).medicine_notes).toHaveLength(1);
  });
});

describe('burden order: excess copies x ln(odds ratio), personal risks of one size', () => {
  const marker = (copies: number, p: number, odds_ratio?: number): SelectionMarker => ({ rsid: 'x', copies, frequency: ALL(p), ...(odds_ratio ? { odds_ratio } : {}) });

  it('multiplies the excess over typical by ln of the odds ratio, and never goes below zero for a marker', () => {
    expect(burdenOrder([marker(2, 0.2, 1.5)], null)).toBeCloseTo(1.6 * Math.log(1.5), 10);
    expect(burdenOrder([marker(0, 0.5, 2)], null)).toBe(0);
    expect(burdenOrder([marker(2, 0.2, 1.5), { ...marker(1, 0.1, 1.3), rsid: 'y' }], null)).toBeCloseTo(1.6 * Math.log(1.5) + 0.8 * Math.log(1.3), 10);
  });

  it('is null when no marker has both a frequency and a comparable odds ratio', () => {
    expect(burdenOrder([marker(2, 0.2)], null)).toBeNull();
    expect(burdenOrder([{ rsid: 'x', copies: 2, odds_ratio: 1.5 }], null)).toBeNull();
    expect(burdenOrder([], null)).toBeNull();
  });

  it('counts one rsid once even when the same row appears twice', () => {
    expect(burdenOrder([marker(2, 0.2, 1.5), marker(2, 0.2, 1.5)], null)).toBeCloseTo(1.6 * Math.log(1.5), 10);
  });

  const scored = (id: string, odds_ratio: number | undefined, extra: Partial<TopFinding> = {}) =>
    carried(id, { copies: 2, frequency: ALL(0.2), ...(odds_ratio ? { odds_ratio } : {}) }, extra);

  it('puts the larger burden first among personal risks of one size, ahead of evidence and marker count', () => {
    const heavy = scored('heavy', 1.9);
    const light = scored('light', 1.3, { evidence_tiers: STRONG, related_marker_count: 6 });
    expect(ids(build([light, heavy]))).toEqual(['heavy', 'light']);
    expect(ids(build([heavy, light]))).toEqual(['heavy', 'light']);
  });

  it('sorts a card with no usable figure after the ones that have one, then by the old order', () => {
    const plain = scored('aaa', undefined, { evidence_tiers: STRONG });
    const plain2 = scored('bbb', undefined);
    const withOr = scored('zzz', 1.25);
    expect(ids(build([plain2, plain, withOr]))).toEqual(['zzz', 'aaa', 'bbb']);
  });

  it('never outranks a larger size or another kind', () => {
    const big = carried('big', { copies: 2, frequency: ALL(0.2), odds_ratio: 3 });
    const larger = carried('larger', null, { severity_class: 'high_risk' });
    const habit = carried('habit', { copies: 2, frequency: ALL(0.2), odds_ratio: 9 }, { topic_id: 'sleep', topic_ids: ['sleep'] });
    const summary = build([habit, big, larger]);
    expect(ids(summary)).toEqual(['larger', 'big', 'habit']);
  });

  it('is only an order: no number from it appears anywhere in the summary', () => {
    const summary = build([scored('heavy', 1.9), scored('light', 1.3)]);
    const text = JSON.stringify(summary);
    expect(text).not.toMatch(/burden/i);
    expect(text).not.toContain(String(1.6 * Math.log(1.9)).slice(0, 6));
    for (const concern of summary.concerns) {
      expect(Object.keys(concern)).not.toContain('burden');
      expect(concern.ranking_reason).toMatch(/only sets the order\. It is not a risk estimate/);
      expect(`${concern.headline} ${concern.why} ${concern.what_to_do}`).not.toMatch(/\d+(?:\.\d+)?\s*%|\bodds ratio\b|\bscore\b/i);
    }
  });

  it('leaves a card with no figure without the burden sentence', () => {
    expect(build([carried('plain', null)]).concerns[0].ranking_reason).not.toMatch(/risk estimate/);
  });
});

describe('"Most people carry this version."', () => {
  const lead = (frequency: number, ancestryFrequency?: Partial<Record<AncestryGroup, number>>) =>
    carried('lead', { copies: 2, frequency: ancestryFrequency ?? ALL(frequency) });

  it('is added once, plain, when the lead marker is common in the group', () => {
    const [concern] = build([lead(0.5)]).concerns;
    expect(concern.why.split(MOST_PEOPLE_CARRY_LINE)).toHaveLength(2);
    expect(concern.why).toContain(MOST_PEOPLE_CARRY_LINE);
    expect(concern.why).not.toMatch(/\d\s*%|probab/i);
  });

  it('is not added below 0.5, or when the frequency is unknown', () => {
    expect(build([carried('rare', { copies: 2, frequency: ALL(0.49) })]).concerns[0].why).not.toContain(MOST_PEOPLE_CARRY_LINE);
    expect(build([carried('none', null)]).concerns[0].why).not.toContain(MOST_PEOPLE_CARRY_LINE);
    expect(isCommonInGroup(undefined, 'EUR')).toBe(false);
  });

  it('follows the person\'s group, and the average with no choice', () => {
    const frequency = { EUR: 0.6, AFR: 0.2, EAS: 0.2, SAS: 0.2, AMR: 0.2 }; // average 0.28
    const why = (ancestry: AncestryGroup | null) => build([lead(0, frequency)], ancestry).concerns[0].why;
    expect(why('EUR')).toContain(MOST_PEOPLE_CARRY_LINE);
    expect(why('AFR')).not.toContain(MOST_PEOPLE_CARRY_LINE);
    expect(why(null)).not.toContain(MOST_PEOPLE_CARRY_LINE);
  });

  it('stays easy to read and is added to a result that still passes the gate', () => {
    const [concern] = build([lead(0.5)]).concerns;
    for (const sentence of concern.why.split(/(?<=[.!?])\s+/)) expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(28);
  });
});

describe('"Most of the studies behind this were in people of European ancestry."', () => {
  const european = (extra: Partial<SelectionMarker> = {}) => carried('eu', { copies: 2, frequency: ALL(0.2), european_only: true, ...extra });

  it('is added when the person chose a non-European group and the row\'s own text says Europeans only', () => {
    for (const ancestry of ['AFR', 'EAS', 'SAS', 'AMR'] as const) {
      expect(build([european()], ancestry).concerns[0].why).toContain(EUROPEAN_STUDIES_LINE);
    }
  });

  it('is not added for a European choice, no choice or a row that does not say so', () => {
    expect(build([european()], 'EUR').concerns[0].why).not.toContain(EUROPEAN_STUDIES_LINE);
    expect(build([european()], null).concerns[0].why).not.toContain(EUROPEAN_STUDIES_LINE);
    expect(build([european()]).concerns[0].why).not.toContain(EUROPEAN_STUDIES_LINE);
    expect(build([carried('x', { copies: 2, frequency: ALL(0.2) })], 'AFR').concerns[0].why).not.toContain(EUROPEAN_STUDIES_LINE);
  });

  it('reads only the lead marker of the lead finding', () => {
    const other = carried('eu', { copies: 2, frequency: ALL(0.2) }, { selection_markers: [
      { rsid: 'rs-eu', copies: 2, frequency: ALL(0.2) },
      { rsid: 'rs-other', copies: 2, frequency: ALL(0.2), european_only: true },
    ] });
    expect(build([other], 'AFR').concerns[0].why).not.toContain(EUROPEAN_STUDIES_LINE);
  });

  it('can appear with the common-version line, both short', () => {
    const [concern] = build([european({ frequency: ALL(0.5) })], 'AFR').concerns;
    expect(concern.why).toContain(MOST_PEOPLE_CARRY_LINE);
    expect(concern.why).toContain(EUROPEAN_STUDIES_LINE);
  });

  it('studiesEuropeanOnly reads the row\'s own text and fails closed on anything mixed', () => {
    const pop = (population: string) => ({ effect_evidence: [{ measure: 'OR', estimate: 1.3, contrast: 'per_copy', phenotype: 'p', verification_status: 'primary_source_checked', population } as EffectEvidence] });
    expect(studiesEuropeanOnly(pop('32,387 European ancestry individuals'))).toBe(true);
    expect(studiesEuropeanOnly(pop('1,413 Caucasian cases and 1,401 controls'))).toBe(true);
    expect(studiesEuropeanOnly(pop('UK Biobank adults'))).toBe(false);
    expect(studiesEuropeanOnly(pop('Dallas Heart Study: Hispanic, African American and European American adults'))).toBe(false);
    expect(studiesEuropeanOnly(pop('European and East Asian ancestry individuals'))).toBe(false);
    expect(studiesEuropeanOnly(pop('multi-ancestry analysis with a European stratum'))).toBe(false);
    expect(studiesEuropeanOnly({ ...pop('European ancestry'), sources: [{ name: 'Study', notes: 'Meta-analysis across diverse cohorts' }] })).toBe(false);
    expect(studiesEuropeanOnly({ sources: [{ name: 'GWAS Catalog GCST1 (European ancestry; 1,320,016 European ancestry individuals)' }] })).toBe(true);
    expect(studiesEuropeanOnly({})).toBe(false);
  });
});

describe('selectionMarkersOf: what the engine hands the rules', () => {
  const source = (overrides: Record<string, unknown> = {}) => ({ rsid: 'rs1', effect_count: 2, effect_allele: 'A', ...overrides });

  it('is absent when no marker has anything the rules read', () => {
    expect(selectionMarkersOf([source(), source({ rsid: 'rs2' })])).toBeUndefined();
  });

  it('lists every carried marker once any has data, keeping unknown ones as unknown', () => {
    const markers = selectionMarkersOf([
      source({ effect_allele_frequency: { populations: ALL(0.4), source: 's' } }),
      source({ rsid: 'rs2', effect_count: null }),
    ]);
    expect(markers).toEqual([
      { rsid: 'rs1', copies: 2, frequency: ALL(0.4) },
      { rsid: 'rs2', copies: null },
    ]);
  });

  it('carries the odds ratio, the large flag and no genotype letters', () => {
    const [marker] = selectionMarkersOf([source({
      effect_magnitude: 'large',
      effect_evidence: [{ measure: 'OR', estimate: 1.6, contrast: 'per_copy', inheritance_model: 'additive', phenotype: 'p', verification_status: 'primary_source_checked' }],
    })]) ?? [];
    expect(marker).toEqual({ rsid: 'rs1', copies: 2, odds_ratio: 1.6, large: true });
    expect(JSON.stringify(marker)).not.toMatch(/genotype|"A"/);
  });
});

describe('noisy gene labels', () => {
  it('names a region with no named gene instead of printing the raw noise symbols', () => {
    for (const label of ['LINC01808 - CISD1P1', 'ZNF646P1 - LINC00558', 'PRDX4P1 - THAP12P9', 'LINC01080']) {
      expect(displayGenes([label])).toEqual([GENE_POOR_REGION_LABEL]);
    }
    expect(GENE_POOR_REGION_LABEL).toBe('a region with no named gene');
  });

  it('treats microRNA genes and their host genes as noise (MIR3142HG, MIR146A, MIR17HG, MIR4435-2HG)', () => {
    for (const label of ['MIR3142HG', 'MIR146A', 'MIR17HG', 'MIR4435-2HG', 'MIR3142HG - MIR146A']) {
      expect(displayGenes([label]), label).toEqual([GENE_POOR_REGION_LABEL]);
    }
    // A real gene beside one is kept; a band beside one is named in plain words.
    expect(displayGenes(['MIR3142HG - BANK1'])).toEqual(['BANK1']);
    expect(displayGenes(['BANK1 (MIR146A region)'])).toEqual(['BANK1']);
    expect(displayGenes(['5q33.3 (MIR146A region)'])).toEqual(['5q33.3 region']);
    expect(displayGenes(['MIRO1'])).toEqual(['MIRO1']);
  });

  it('never prints a microRNA host gene in a headline or anywhere on the card', () => {
    const lupus = finding('lupus', { gene: 'MIR3142HG', plain_title: 'Higher in studies — Synthetic condition risk' });
    const [card] = build([lupus]).concerns;
    expect(card.basis_genes).toEqual([GENE_POOR_REGION_LABEL]);
    expect(`${card.headline} ${card.why} ${card.what_to_do}`).not.toMatch(/MIR3142|HG\b|gene-poor|no named gene/);
  });

  it('still names a real gene, a band, or a lone pseudogene-looking real symbol', () => {
    expect(displayGenes(['BCDIN3D - RPL35AP28'])).toEqual(['BCDIN3D']);
    expect(displayGenes(['RPS3AP18 - TMEM154'])).toEqual(['TMEM154']);
    expect(displayGenes(['10q21 (LINC02929/ALDH7A1P4 region)'])).toEqual(['10q21 region']);
    expect(displayGenes(['FKBP5'])).toEqual(['FKBP5']);
    expect(displayGenes([''])).toEqual([]);
  });

  it('never prints the placeholder as a bracketed gene in a headline, or the raw symbols anywhere', () => {
    const noisy = finding('noisy', { gene: 'LINC01808 - CISD1P1', plain_title: 'Higher in studies — Synthetic condition risk' });
    const [card] = build([noisy]).concerns;
    expect(card.basis_genes).toEqual([GENE_POOR_REGION_LABEL]);
    expect(`${card.headline} ${card.why} ${card.what_to_do}`).not.toMatch(/LINC|CISD1P1|gene-poor|no named gene/);
  });
});

describe('a card that names only a body area is listed after a same-size card that names a condition', () => {
  const VAGUE_TITLE = 'Higher in studies — Heart and blood vessels — direction depends on the exact result';
  const SPECIFIC_TITLE = 'SLC30A8 C — higher diabetes odds in studies';
  // Same size (moderate_risk), same evidence tier, same kind; the vague card has the BIGGER burden number.
  const vague = () => carried('vague', { frequency: ALL(0.1), copies: 2, odds_ratio: 1.8 }, { plain_title: VAGUE_TITLE });
  const specific = () => carried('specific', { frequency: ALL(0.1), copies: 2, odds_ratio: 1.25 }, { plain_title: SPECIFIC_TITLE });

  it('recognises the vague card and its plain sentence, and nothing else', () => {
    expect(vagueSubjectOf(vague())).toBe('heart and blood vessels');
    expect(vagueSubjectOf(specific())).toBeNull();
    expect(vagueSubjectOf(carried('named', null, { plain_title: VAGUE_TITLE, condition_labels: ['Coronary artery disease'] }))).toBeNull();
    expect(vagueSubjectOf(carried('stated', null, { plain_title: VAGUE_TITLE, direction_label: 'Direction depends on the exact result' }))).toBeNull();
    expect([...VAGUE_SUBJECT_ORDER.kinds]).toEqual(['personal-risk', 'habit']);
    const card = build([vague()]).concerns[0];
    // The headline names the area, so the sub-line says only what the headline cannot.
    expect(card.headline).toMatch(/^Heart and blood vessels/);
    expect(card.why).toMatch(/^Which way it points depends on your exact result\. /);
    expect(card.why).not.toMatch(/heart and blood vessels/i);
  });

  it('puts the specific card first even when the vague card has the larger burden, and hides neither', () => {
    for (const order of [[vague(), specific()], [specific(), vague()]]) {
      const summary = build(order);
      expect(ids(summary)).toEqual(['specific', 'vague']);
      expect(summary.more_concerns_count).toBe(0);
    }
    const reason = build([vague(), specific()]).concerns[1].ranking_reason;
    expect(reason).toMatch(/names only a body area, and its direction depends on your exact result, so it comes after same-size results that name a condition/);
  });

  it('keeps the plain burden order between two vague cards and between two specific cards', () => {
    const smallVague = carried('vague-small', { frequency: ALL(0.1), copies: 2, odds_ratio: 1.3 }, { plain_title: VAGUE_TITLE });
    expect(ids(build([smallVague, vague()]))).toEqual(['vague', 'vague-small']);
    // A different condition: two cards about the same condition would merge into one.
    const bigSpecific = carried('specific-big', { frequency: ALL(0.1), copies: 2, odds_ratio: 2 }, { plain_title: 'GENEB C — higher gallstone odds in studies' });
    expect(ids(build([specific(), bigSpecific]))).toEqual(['specific-big', 'specific']);
  });

  it('never lets vagueness beat size: a larger vague card still outranks a smaller specific one', () => {
    const larger = carried('large-vague', { frequency: ALL(0.1), copies: 2, odds_ratio: 1.3 }, { plain_title: VAGUE_TITLE, severity_class: 'high_risk' });
    const smaller = carried('small-specific', { frequency: ALL(0.1), copies: 2, odds_ratio: 1.9 }, { plain_title: SPECIFIC_TITLE, severity_class: 'low_risk' });
    expect(ids(build([smaller, larger]))).toEqual(['large-vague', 'small-specific']);
  });

  it('never reorders a clinical card: a confirm-first card stays ahead of every vague or specific card', () => {
    const clinical = carried('clinical', null, {
      plain_title: VAGUE_TITLE,
      severity_class: 'confirmation_required',
      clinical_confirmation_required: true,
      actionability_level: 'clinical_confirmation',
      interpretation_classes: ['clinically_actionable_variant'],
      evidence_tiers: STRONG,
    });
    const summary = build([specific(), vague(), clinical]);
    expect(summary.concerns).toHaveLength(3);
    expect(summary.concerns[0].source_finding_ids[0]).toBe('clinical');
    expect(summary.concerns[0].kind).toBe('confirm-first');
  });
});
