import { describe, expect, it } from 'vitest';
import metabolic from '../marker-packs/metabolic.json';
import core from '../marker-packs/core.json';
import { deriveActionablePlan } from './actionabilityEngine';
import { buildReportSummary, findingCopyResolverForReport, summaryInputFromPlan } from './reportSummary';
import type { EvaluatedMarker, GeneratedReport, EvaluatedSection } from '../types/genomics';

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
type Pack = { markers: PackMarker[] };

function evaluated(raw: PackMarker, pack: string): EvaluatedMarker {
  const allele = raw.effect_allele || 'A';
  return {
    link_id: `real:${pack}:${raw.rsid}`, rsid: raw.rsid, gene: raw.gene ?? '', variant_name: raw.variant_name ?? '',
    chromosome: '1', position: null, user_genotype: `${allele}${allele}`, normalized_genotype: null,
    effect_allele: allele, effect_count: 2, impact: raw.impact ?? '', evidence_tier: raw.evidence_tier ?? '',
    interpretation: raw.interpretation ?? '', effect_direction: raw.effect_direction,
    severity_class: 'moderate_risk', assertion_status: 'Verified', interpretation_allowed: true,
    sources: [], db_enriched_sources: [], clinvar_significance: null, clinvar_conditions: null,
    clinvar_review_status: null, gwas_top_trait: null, gwas_best_pvalue: null, gwas_association_count: null,
    population_af: null, population_rarity: null, confirm_with: raw.confirm_with ?? [], do_not_claim: [],
    clinical_confirmation_required: raw.clinical_confirmation_required === true,
    clinical_semantics: raw.clinical_semantics, variant_type: raw.variant_type,
  } as unknown as EvaluatedMarker;
}

function section(name: string, key: string, pack: Pack, rsids: string[]): EvaluatedSection {
  const markers = rsids.map((rsid) => {
    const raw = pack.markers.find((marker) => marker.rsid === rsid);
    if (!raw) throw new Error(`pack ${key} has no ${rsid}`);
    return evaluated(raw, key);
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

const METABOLIC = 'Metabolic Health & T2D';
const MC4R = 'rs17782313';
const CDKN2A = 'rs10811661';
const SLC30A8 = 'rs13266634';

describe('buildReportSummary: real pack markers through the real path', () => {
  const only = (rsid: string) => summaryOf(reportOf([section(METABOLIC, 'metabolic', metabolic as Pack, [rsid])]));

  it('names the subject on a BMI marker whose generated title is a truncated sentence', () => {
    const { plan, summary } = only(MC4R);
    const finding = (plan.reviewableFindings ?? []).find((item) => item.gene === 'MC4R');
    // The real engine title: a generated lead-in, then a sentence cut off with an ellipsis.
    expect(finding?.plain_title).toMatch(/^Higher in studies — .*…$/);
    expect(summary.concerns).toHaveLength(1);
    const card = summary.concerns[0];
    expect(card.headline).toMatch(/^MC4R — higher in studies/);
    expect(card.headline).not.toMatch(/^(?:higher|lower) in studies$/i);
    expect(card.why).toMatch(/^Studies link this to a higher tendency in the area of /);
    expect(card.why).not.toMatch(/condition this marker is studied for/);
  });

  it('names the subject on a diabetes locus whose title ends in a direction-unclear tail', () => {
    const { plan, summary } = only(CDKN2A);
    const finding = (plan.reviewableFindings ?? [])[0];
    expect(finding?.plain_title).toMatch(/^Higher in studies — .*direction depends on the exact result$/);
    expect(summary.concerns).toHaveLength(1);
    const card = summary.concerns[0];
    expect(card.headline).toMatch(/^CDKN2A — higher in studies: blood sugar, insulin/i);
    expect(card.headline).not.toMatch(/direction depends/i);
    expect(card.why).toMatch(/^Studies link this to a higher tendency for blood sugar/i);
  });

  it('keeps a title that already names its subject and reads the claim into why', () => {
    const { summary } = only(SLC30A8);
    const card = summary.concerns[0];
    expect(card.headline).toBe('SLC30A8 C — higher diabetes odds in studies');
    expect(card.why).toMatch(/^Studies link this to higher diabetes odds\. /);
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
      expect(card.why).not.toMatch(/condition this marker is studied for/);
    }
  });
});
