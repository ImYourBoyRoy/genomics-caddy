import { describe, expect, it } from 'vitest';
import metabolic from '../marker-packs/metabolic.json';
import core from '../marker-packs/core.json';
import cancer from '../marker-packs/cancer_confirmation_only.json';
import cardiovascular from '../marker-packs/cardiovascular.json';
import sleep from '../marker-packs/sleep.json';
import allergy from '../marker-packs/allergy_atopy_mast_cell.json';
import immune from '../marker-packs/immune_autoimmune_general.json';
import { deriveActionablePlan } from './actionabilityEngine';
import { buildReportSummary, findingCopyResolverForReport, summaryInputFromPlan } from './reportSummary';
import type { EvaluatedMarker, GeneratedReport, EvaluatedSection } from '../types/genomics';
import { LAYPERSON_MAP } from './layperson';

/**
 * The REAL path: public marker metadata from the shipped packs (no person's data), run through the real
 * engine, the real finding copy and the real summary builder. The only invented part is a synthetic call
 * (the effect allele twice) so the markers are evaluated. Metabolic findings like these used to produce the
 * headline "Higher in studies" with no subject, because the generated title is
 * "Higher in studies — <topic>" and the shared headline helper only knew "Higher association in studies".
 */
interface PackMarker { rsid: string; gene?: string; variant_name?: string; effect_allele?: string; impact?: string;
  evidence_tier?: string; interpretation?: string; effect_direction?: string; confirm_with?: string[];
  clinical_confirmation_required?: boolean; clinical_semantics?: unknown; variant_type?: string }
/** Optional severity class per rsid; the pack markers are evaluated as moderate_risk unless it says otherwise. */
type Severity = Record<string, string>;
type Pack = { markers: PackMarker[] };

function evaluated(raw: PackMarker, pack: string, severity?: string): EvaluatedMarker {
  const allele = raw.effect_allele || 'A';
  return {
    link_id: `real:${pack}:${raw.rsid}`, rsid: raw.rsid, gene: raw.gene ?? '', variant_name: raw.variant_name ?? '',
    chromosome: '1', position: null, user_genotype: `${allele}${allele}`, normalized_genotype: null,
    effect_allele: allele, effect_count: 2, impact: raw.impact ?? '', evidence_tier: raw.evidence_tier ?? '',
    interpretation: raw.interpretation ?? '', effect_direction: raw.effect_direction,
    severity_class: severity ?? 'moderate_risk', assertion_status: 'Verified', interpretation_allowed: true,
    sources: [], db_enriched_sources: [], clinvar_significance: null, clinvar_conditions: null,
    clinvar_review_status: null, gwas_top_trait: null, gwas_best_pvalue: null, gwas_association_count: null,
    population_af: null, population_rarity: null, confirm_with: raw.confirm_with ?? [], do_not_claim: [],
    clinical_confirmation_required: raw.clinical_confirmation_required === true,
    clinical_semantics: raw.clinical_semantics, variant_type: raw.variant_type,
  } as unknown as EvaluatedMarker;
}

function section(name: string, key: string, pack: Pack, rsids: string[], severity: Severity = {}): EvaluatedSection {
  const markers = rsids.map((rsid) => {
    const raw = pack.markers.find((marker) => marker.rsid === rsid);
    if (!raw) throw new Error(`pack ${key} has no ${rsid}`);
    return evaluated(raw, key, severity[rsid]);
  });
  return { name, markers, section_signal_score: 0, summary: {} } as unknown as EvaluatedSection;
}

function reportOf(sections: EvaluatedSection[]): GeneratedReport {
  return {
    schema_version: '2.0.0', export_format: 'normalized_sparse', generated_at: new Date(0).toISOString(),
    title: 'test', description: 'test', overall_signal_score: 0, variants: {}, user_calls: {}, category_links: {},
    enrichment: {}, sections,
  } as unknown as GeneratedReport;
}

function summaryOf(report: GeneratedReport) {
  const plan = deriveActionablePlan(report);
  return { plan, summary: buildReportSummary(summaryInputFromPlan(plan, findingCopyResolverForReport(report))) };
}

function laypersonCopyFor(rsid: string) {
  return LAYPERSON_MAP[rsid];
}

const METABOLIC = 'Metabolic Health & T2D';
const CANCER = 'High-Stakes Cancer Predisposition';
const CARDIO = 'Cardiovascular & Lipid Transport';
const SLEEP = 'Sleep & Circadian Rhythms';
const MC4R = 'rs17782313';
const CDKN2A = 'rs10811661';
const SLC30A8 = 'rs13266634';
// Real pack markers the pack flags "needs confirmation" without a clinical class (tier B, a risk direction).
const LPA = 'rs10455872';
const APC = 'rs1801155';
const HOXB13 = 'rs138213197';
const CHEK2 = 'rs555607708';
const CHRNA5 = 'rs16969968';
const GBA = 'rs76763715';
const KCNN3 = 'rs13376333';
const TBX5 = 'rs883079';
const APOE_E4 = 'rs429358';
const STAT6 = 'rs1059513';
const LOCUS_11Q13 = 'rs2155219';
const WDR36 = 'rs1438673';
const ALLERGY = 'Allergy, Atopy & Mast-Cell Context';
const SLCO1B1 = 'rs4149056';

describe('buildReportSummary: real pack markers through the real path', () => {
  const only = (rsid: string) => summaryOf(reportOf([section(METABOLIC, 'metabolic', metabolic as Pack, [rsid])]));

  it('names the subject on a BMI marker whose generated title is a truncated sentence', () => {
    const { plan, summary } = only(MC4R);
    const finding = (plan.reviewableFindings ?? []).find((item) => item.gene === 'MC4R');
    // The real engine title: a generated lead-in, then a sentence cut off with an ellipsis.
    expect(finding?.plain_title).toMatch(/^Higher in studies — .*…$/);
    expect(summary.concerns).toHaveLength(1);
    const card = summary.concerns[0];
    // Subject first in plain words, the gene as small support, no cut-off sentence.
    expect(card.headline).toBe('Modestly higher body weight (BMI) in studies (MC4R)');
    expect(card.headline).not.toMatch(/^MC4R/);
    // The headline names the subject, so the sub-line adds the body area and what the effect size means.
    expect(card.why).toBe('Area of health: blood sugar, insulin, appetite and weight. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    expect(card.why).not.toMatch(/Studies link this|body weight/);
    expect(card.why).not.toMatch(/condition this marker is studied for/);
  });

  it('names the subject on a diabetes locus whose title ends in a direction-unclear tail, and keeps CDKN2A/B whole', () => {
    const { plan, summary } = only(CDKN2A);
    const finding = (plan.reviewableFindings ?? [])[0];
    expect(finding?.plain_title).toMatch(/^Higher in studies — .*direction depends on the exact result$/);
    expect(summary.concerns).toHaveLength(1);
    const card = summary.concerns[0];
    // The subject is the headline; "which way it points depends on your exact result" lives only in why.
    expect(card.headline).toBe('Blood sugar, insulin, appetite and weight (CDKN2A/B)');
    expect(card.headline).not.toMatch(/higher in studies:|^CDKN2A|direction|depends/i);
    expect(card.headline.length).toBeLessThanOrEqual(90);
    expect(card.why).toBe('Which way it points depends on your exact result. In studies it moves the odds by a moderate amount; it does not decide the outcome.');
    // The pack's own action names real tests, so it is kept (only an empty "compare this signal" action is replaced).
    expect(card.what_to_do).toBe('Ask your doctor about blood sugar and HbA1c tests if diabetes or weight is a concern.');
    expect(card.basis_genes).toEqual(['CDKN2A/B']);
  });

  it('keeps a title that already names its subject, moves its gene to the end and reads the claim into why', () => {
    const { summary } = only(SLC30A8);
    const card = summary.concerns[0];
    expect(card.headline).toBe('Higher diabetes odds in studies (SLC30A8)');
    expect(card.why).toBe('Area of health: blood sugar, insulin, appetite and weight. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    expect(card.needs_clinician).toBe(true);
    expect(card.signal_size).toBe('moderate');
  });

  it('never leaves any card headline without a subject, with several metabolic markers together', () => {
    const report = reportOf([
      section(METABOLIC, 'metabolic', metabolic as Pack, [SLC30A8, MC4R, CDKN2A]),
      section('Core Physiology Traits', 'core', core as Pack, [MC4R, SLC30A8]),
    ]);
    const { summary } = summaryOf(report);
    expect(summary.concerns.length).toBeGreaterThan(0);
    for (const card of summary.concerns) {
      expect(card.headline.replace(/[^a-z]/gi, '').length).toBeGreaterThan(12);
      expect(card.headline).not.toMatch(/^(?:higher|lower)(?: in studies)?\.?$/i);
      expect(card.headline).not.toMatch(/^[A-Z0-9/]{3,}\s+[—-]/);
      expect(card.headline.length).toBeLessThanOrEqual(90);
      expect(card.why).not.toMatch(/condition this marker is studied for/);
    }
  });
});

describe('buildReportSummary: real flagged markers are shown or hidden by what they are about', () => {
  const sections = (names: [string, string, Pack, string[]][], severity: Severity = {}) =>
    summaryOf(reportOf(names.map(([name, key, pack, rsids]) => section(name, key, pack, rsids, severity)))).summary;

  it('shows real tier B condition risks the pack flags "needs confirmation" and says they still need confirming', () => {
    const expected: [string, string, Pack, string, string][] = [
      [CANCER, 'cancer', cancer as Pack, APC, 'Somewhat higher colon cancer risk in one ancestry group (APC)'],
      [CANCER, 'cancer', cancer as Pack, HOXB13, 'Higher prostate cancer chance (HOXB13)'],
      [CANCER, 'cancer', cancer as Pack, CHEK2, 'Moderately higher breast cancer risk if confirmed (CHEK2)'],
      [METABOLIC, 'metabolic', metabolic as Pack, LPA, 'Higher lipoprotein(a) in many studies (LPA)'],
    ];
    for (const [name, key, pack, rsid, headline] of expected) {
      const { plan, summary } = summaryOf(reportOf([section(name, key, pack, [rsid])]));
      const finding = (plan.reviewableFindings ?? [])[0];
      // The shape that used to hide it: flagged, a risk direction, tier B, no clinical class.
      expect(finding?.clinical_confirmation_required, rsid).toBe(true);
      expect(finding?.interpretation_classes, rsid).not.toContain('clinically_actionable_variant');
      expect(summary.concerns, rsid).toHaveLength(1);
      const card = summary.concerns[0];
      expect(card.kind).toBe('personal-risk');
      expect(card.headline).toBe(headline);
      // The sub-line adds, never repeats: an optional body area (left out when the headline already names it), the effect size, then the confirming line.
      expect(card.why).toMatch(/^(?:(?:Area of health: |Linked to )[^.]+\. )?(?:In studies it moves the odds up by a moderate amount; it|It) does not decide the outcome\. This result still needs confirming before it means anything for you\.$/);
      expect(card.why).not.toMatch(/Studies link this/);
      expect(card.what_to_do).toBe('Ask your doctor how to confirm this result before you act on it.');
      expect(card.needs_clinician).toBe(true);
    }
  });

  it('keeps a real nicotine-dependence marker and a real sleep-topic placeholder result hidden', () => {
    for (const [name, key, pack, rsid] of [[CANCER, 'cancer', cancer, CHRNA5], [SLEEP, 'sleep', sleep, GBA]] as [string, string, Pack, string][]) {
      const { plan, summary } = summaryOf(reportOf([section(name, key, pack, [rsid])]));
      expect((plan.reviewableFindings ?? []).length, rsid).toBeGreaterThan(0);
      expect(summary.concerns, rsid).toEqual([]);
    }
  });

  it('ranks real markers by the pack severity class, not by marker count', () => {
    const input: [string, string, Pack, string[]][] = [
      [METABOLIC, 'metabolic', metabolic as Pack, [SLC30A8]],
      [CANCER, 'cancer', cancer as Pack, [HOXB13]],
    ];
    const heads = (summary: ReturnType<typeof sections>) => summary.concerns.map((card) => card.signal_size);
    const metabolicLarger = sections(input, { [SLC30A8]: 'high_risk', [HOXB13]: 'low_risk' });
    expect(metabolicLarger.concerns.map((card) => card.basis_genes[0])).toEqual(['SLC30A8', 'HOXB13']);
    expect(heads(metabolicLarger)).toEqual(['larger', 'smaller']);
    const cancerLarger = sections(input, { [SLC30A8]: 'low_risk', [HOXB13]: 'high_risk' });
    expect(cancerLarger.concerns.map((card) => card.basis_genes[0])).toEqual(['HOXB13', 'SLC30A8']);
  });

  it('puts a real statin marker in the medicine list, not in a ranked slot', () => {
    const { summary } = summaryOf(reportOf([
      section(CARDIO, 'cardiovascular', cardiovascular as Pack, [SLCO1B1]),
      section(METABOLIC, 'metabolic', metabolic as Pack, [SLC30A8]),
    ]));
    expect(summary.concerns.map((card) => card.basis_genes[0])).toEqual(['SLC30A8']);
    expect(summary.medicine_notes).toHaveLength(1);
    const note = summary.medicine_notes?.[0];
    expect(note?.kind).toBe('medicine');
    expect(note?.what_to_do).toBe('Tell your doctor or pharmacist about this result before you start or change a statin.');
    expect(note?.applies_when).toMatch(/^Only matters if you take or are offered a statin/);
    expect(summary.narrative.join(' ')).toMatch(/Before you take a medicine/);
  });
});

describe('buildReportSummary: real heart and allergy loci read plainly', () => {
  it('names atrial fibrillation for the KCNN3 locus, not a vague heart group (its own row states the outcome)', () => {
    // The shipped row says "higher atrial-fibrillation odds in population studies". A catch-all "heart and blood
    // vessels" translation group once overrode that and the card read "which way it points depends on your exact result".
    const { summary } = summaryOf(reportOf([section(CARDIO, 'cardiovascular', cardiovascular as Pack, [KCNN3])]));
    expect(summary.concerns).toHaveLength(1);
    const card = summary.concerns[0];
    expect(card.headline).toBe('Higher atrial fibrillation odds in studies (KCNN3)');
    expect(card.headline).not.toMatch(/heart and blood vessels|direction|depends/i);
    expect(card.why).toBe('Area of health: heart and blood vessels. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    expect(card.why).not.toMatch(/which way it points/i);
    expect(card.what_to_do).not.toMatch(/cholesterol|compare this/i);
    expect(card.what_to_do).toMatch(/heart rhythm/i);
  });

  it('shows the KCNN3 and TBX5 atrial fibrillation loci as one card, although one title says "odds" and the other "risk"', () => {
    const { plan, summary } = summaryOf(reportOf([section(CARDIO, 'cardiovascular', cardiovascular as Pack, [KCNN3, TBX5])]));
    const titles = (plan.reviewableFindings ?? []).map((finding) => finding.plain_title).sort();
    expect(titles).toEqual(['KCNN3 — higher atrial fibrillation odds in studies', 'TBX5 — higher atrial fibrillation risk in studies']);
    expect(summary.concerns).toHaveLength(1);
    const [card] = summary.concerns;
    expect(card.headline).toBe('Higher atrial fibrillation odds in studies (KCNN3, TBX5)');
    expect(card.basis_genes).toEqual(['KCNN3', 'TBX5']);
    expect(card.basis_marker_count).toBe(2);
    expect(card.why).toBe('Two spots in your DNA are linked to this. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    expect(card.what_to_do).toMatch(/heart rhythm/i);
  });

  it('names the condition or outcome on every cardiovascular row whose own text states one, and keeps the vague group for the rest', () => {
    const named: [string, RegExp][] = [
      ['rs13376333', /atrial fibrillation/i], ['rs2106261', /atrial fibrillation/i], ['rs2200733', /atrial fibrillation/i],
      ['rs9818870', /coronary artery disease/i], ['rs501120', /coronary artery disease/i], ['rs2107595', /stroke/i],
      ['rs10494366', /QT interval/i], ['rs1799889', /PAI-1/], ['rs12916', /LDL cholesterol/i],
    ];
    for (const [rsid, subject] of named) {
      const title = laypersonCopyFor(rsid)?.plainTitle ?? '';
      expect(title, rsid).toMatch(subject);
      expect(title, rsid).not.toMatch(/heart and blood vessels|not a personal heart risk/i);
    }
    // Rows whose own text states no direction or outcome stay in the catch-all group.
    for (const rsid of ['rs9349379', 'rs579459', 'rs11191548', 'rs13333226', 'rs699', 'rs6795970']) {
      expect(laypersonCopyFor(rsid)?.isGroup, rsid).toBe(true);
    }
  });

  it('describes the allergy loci in plain words, never with the pack section label or a "locus" place name', () => {
    const expected: [string, string][] = [
      [STAT6, 'Allergic sensitization (STAT6)'],
      [LOCUS_11Q13, 'Allergic disease: higher in studies (EMSY)'],
      [WDR36, 'Allergic disease (WDR36)'],
    ];
    for (const [rsid, headline] of expected) {
      const { summary } = summaryOf(reportOf([section(ALLERGY, 'allergy_atopy_mast_cell', allergy as Pack, [rsid])]));
      expect(summary.concerns, rsid).toHaveLength(1);
      const card = summary.concerns[0];
      expect(card.headline, rsid).toBe(headline);
      expect(card.why, rsid).toBe('Area of health: allergy and hay fever-type reactions. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
      expect(`${card.headline} ${card.why}`).not.toMatch(/atopy|mast-cell|mast cell|in the area of|locus|region|11q13/i);
      expect(card.what_to_do).toBe('Use allergy testing arranged by a clinician, not this variant, to investigate symptoms.');
    }
    // Together they are one card or a few; none carries the section label.
    const { summary } = summaryOf(reportOf([section(ALLERGY, 'allergy_atopy_mast_cell', allergy as Pack, [STAT6, LOCUS_11Q13, WDR36])]));
    for (const card of summary.concerns) expect(`${card.headline} ${card.why}`).not.toMatch(/atopy|mast-cell|locus/i);
  });

  it('still hides the real APOE e4 marker: its title names no condition (a known gap that a later change should flip)', () => {
    // Tier B, a risk direction and flagged "needs confirmation" with no clinical class, but the plain title
    // ("APOE e4 - one of two DNA spots that define it") names no condition, so isConditionRisk says no.
    const { plan, summary } = summaryOf(reportOf([section(CARDIO, 'cardiovascular', cardiovascular as Pack, [APOE_E4])]));
    expect((plan.reviewableFindings ?? []).length).toBeGreaterThan(0);
    expect(summary.concerns).toEqual([]);
  });
});

describe('buildReportSummary: a short label gets the full condition from the row\'s own translation', () => {
  it('says systemic lupus erythematosus in the sub-line of a lupus locus whose headline is only "Lupus (SLE)"', () => {
    const { summary } = summaryOf(reportOf([section('Immune & Autoimmune General Susceptibility', 'immune_autoimmune_general', immune as Pack, ['rs2431697'])]));
    expect(summary.concerns).toHaveLength(1);
    const [card] = summary.concerns;
    expect(card.headline).toMatch(/^Lupus \(SLE\)/);
    expect(card.why).toMatch(/^Linked to slightly higher odds of systemic lupus erythematosus\. /);
    expect(card.why).not.toMatch(/Area of health|related to the immune system|\ballele\b/i);
    expect(card.why).toContain('It does not decide the outcome.');
  });

  it('never repeats a condition the headline already names (atrial fibrillation keeps its area line)', () => {
    const { summary } = summaryOf(reportOf([section(CARDIO, 'cardiovascular', cardiovascular as Pack, [KCNN3])]));
    expect(summary.concerns[0].why).not.toMatch(/^Linked to/);
  });
});
