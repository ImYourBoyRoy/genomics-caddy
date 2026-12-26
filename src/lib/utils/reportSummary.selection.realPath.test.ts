// ./src/lib/utils/reportSummary.selection.realPath.test.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deriveActionablePlan } from './actionabilityEngine';
import { buildReportSummary, findingCopyResolverForReport, summaryInputFromPlan } from './reportSummary';
import { EUROPEAN_STUDIES_LINE, MOST_PEOPLE_CARRY_LINE } from './reportSummaryRules';
import type { AncestryGroup } from './reportSummary.types';
import type { EffectAlleleFrequency, EvaluatedMarker, EvaluatedSection, GeneratedReport } from '../types/genomics';

/*
The REAL path for the selection rules (rule 10): public marker metadata from the shipped packs (no person's data), run
through the real engine, the real finding copy and the real summary builder. Only the copy count and the
effect-allele frequency are invented (synthetic fixture numbers injected per rsID, so the tests do not depend on which
pack rows carry a frequency yet), and severity is computed the way report.rs `compute_severity_class` does it. The
curated odds ratios and the European-only evidence text are the shipped rows' own.
*/

const PACK_DIR = join(__dirname, '..', 'marker-packs');
const MIRROR_DIR = join(__dirname, '..', '..', '..', 'src-tauri', 'App', 'Data', 'marker-packs');

interface PackMarker {
  rsid: string;
  gene?: string;
  variant_name?: string;
  effect_allele?: string;
  impact?: string;
  evidence_tier?: string;
  interpretation?: string;
  effect_direction?: string;
  confirm_with?: string[];
  do_not_claim?: string[];
  raw_dna_limitation?: string;
  clinical_confirmation_required?: boolean;
  clinical_semantics?: unknown;
  clinical_actionability?: { level: string; basis: string };
  variant_type?: string;
  effect_magnitude?: string;
  sources?: Array<{ name: string; notes?: string }>;
  effect_evidence?: Array<{ measure: string; estimate?: number; ci_low?: number; contrast: string; verification_status: string; estimate_allele?: string; inheritance_model?: string | null; population?: string }>;
}

function readPack(dir: string, id: string): { name: string; markers: PackMarker[] } {
  return JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')) as { name: string; markers: PackMarker[] };
}

const PACKS = Object.fromEntries(
  ['cardiovascular', 'core', 'nutrients', 'longevity_aging_resilience', 'immune_autoimmune_general', 'thyroid_autoimmune',
    'cancer_confirmation_only', 'pgx', 'metabolic', 'allergy_atopy_mast_cell', 'digestive_gut_microbiome'].map((id) => [id, readPack(PACK_DIR, id)]),
) as Record<string, { name: string; markers: PackMarker[] }>;

/** `resolved_effect_magnitude` in report.rs: the curator flag, backed by a checked ratio record for this copy count. */
function magnitude(raw: PackMarker, copies: number): string | null {
  if (String(raw.effect_magnitude ?? '').toLowerCase() !== 'large') return null;
  const records = raw.effect_evidence ?? [];
  if (records.length === 0) return 'large';
  const ok = records.some((record) => ['OR', 'RR', 'HR'].includes(record.measure)
    && record.verification_status === 'primary_source_checked'
    && (record.estimate ?? 0) >= 2 && (record.ci_low === undefined || record.ci_low > 1)
    && (record.estimate_allele === undefined || record.estimate_allele.toUpperCase() === String(raw.effect_allele).toUpperCase())
    && ((record.contrast === 'two_copies_vs_none' && copies === 2) || (record.contrast === 'one_copy_vs_none' && copies === 1) || (record.contrast === 'per_copy' && (copies === 1 || copies === 2))));
  return ok ? 'large' : null;
}

/** `compute_severity_class` in report.rs. */
function severityFor(raw: PackMarker, copies: number): string {
  if (copies === 0) return 'benign';
  if (raw.clinical_confirmation_required === true) return 'confirmation_required';
  switch (raw.effect_direction) {
    case 'protective': return 'protective';
    case 'trait': case 'not_applicable': case 'no_claim': return 'trait';
    case 'context_dependent': case 'unknown': return 'context_dependent';
    default: {
      const tier = String(raw.evidence_tier ?? '');
      const strong = /^[AB]/.test(tier);
      const weak = /^[DE]/.test(tier);
      const large = magnitude(raw, copies) === 'large';
      if (copies === 2 && large && strong) return 'high_risk';
      if (copies === 1 && large && strong) return 'moderate_risk';
      if (copies === 2 && !weak) return 'moderate_risk';
      return 'low_risk';
    }
  }
}

function evaluated(raw: PackMarker, pack: string, copies: number, frequency?: EffectAlleleFrequency): EvaluatedMarker {
  const allele = raw.effect_allele || 'A';
  return {
    link_id: `real:${pack}:${raw.rsid}`, rsid: raw.rsid, gene: raw.gene ?? '', variant_name: raw.variant_name ?? '',
    chromosome: '1', position: null, user_genotype: 'XX', normalized_genotype: null,
    effect_allele: allele, effect_count: copies, impact: raw.impact ?? '', evidence_tier: raw.evidence_tier ?? '',
    interpretation: raw.interpretation ?? '', effect_direction: raw.effect_direction,
    severity_class: severityFor(raw, copies), assertion_status: 'Verified', interpretation_allowed: true,
    sources: raw.sources ?? [], db_enriched_sources: [], clinvar_significance: null, clinvar_conditions: null,
    clinvar_review_status: null, gwas_top_trait: null, gwas_best_pvalue: null, gwas_association_count: null,
    population_af: null, population_rarity: null, confirm_with: raw.confirm_with ?? [], do_not_claim: raw.do_not_claim ?? [],
    raw_dna_limitation: raw.raw_dna_limitation,
    clinical_confirmation_required: raw.clinical_confirmation_required === true,
    clinical_semantics: raw.clinical_semantics, clinical_actionability: raw.clinical_actionability ?? null,
    effect_evidence: raw.effect_evidence ?? null, effect_magnitude: raw.effect_magnitude ?? null,
    variant_type: raw.variant_type,
    ...(frequency ? { effect_allele_frequency: frequency } : {}),
  } as unknown as EvaluatedMarker;
}

/** Every pack row (in every listed pack) for these rsIDs, evaluated at the given copy count. */
function sectionsFor(copiesByRsid: Record<string, number>, packIds: string[] = Object.keys(PACKS), freqs: Record<string, EffectAlleleFrequency> = {}): EvaluatedSection[] {
  return packIds.flatMap((id) => {
    const pack = PACKS[id];
    const markers = pack.markers.filter((marker) => marker.rsid in copiesByRsid).map((marker) => evaluated(marker, id, copiesByRsid[marker.rsid], freqs[marker.rsid]));
    return markers.length ? [{ name: pack.name, markers, section_signal_score: 0, summary: {} } as unknown as EvaluatedSection] : [];
  });
}

function reportOf(sections: EvaluatedSection[]): GeneratedReport {
  return {
    schema_version: '2.0.0', export_format: 'normalized_sparse', generated_at: new Date(0).toISOString(),
    title: 'test', description: 'test', overall_signal_score: 0, variants: {}, user_calls: {}, category_links: {},
    enrichment: {}, sections,
  } as unknown as GeneratedReport;
}

function summaryOf(copiesByRsid: Record<string, number>, options: { packs?: string[]; freqs?: Record<string, EffectAlleleFrequency>; ancestry?: AncestryGroup | null } = {}) {
  const report = reportOf(sectionsFor(copiesByRsid, options.packs, options.freqs));
  const plan = deriveActionablePlan(report);
  return { plan, summary: buildReportSummary(summaryInputFromPlan(plan, findingCopyResolverForReport(report), options.ancestry)) };
}

/** A synthetic frequency block: the same number everywhere, with optional per-group overrides. */
const freq = (p: number, overrides: Partial<EffectAlleleFrequency['populations']> = {}): EffectAlleleFrequency => ({
  populations: { EUR: p, AFR: p, EAS: p, SAS: p, AMR: p, ...overrides },
  source: 'synthetic test fixture',
  retrieved: '2026-12-19',
});


const HFE = 'rs1800562';
const F5 = 'rs6025';
const LPA = 'rs10455872';
const CDKAL1 = 'rs7754840'; // shipped row: checked per-copy OR 1.12
const MRAS = 'rs9818870'; // shipped row: checked per-copy OR 1.15
const HHEX = 'rs1111875'; // shipped row: checked per-copy OR 1.21
const KCNN3 = 'rs13376333'; // shipped row: checked per-copy OR 1.52
const MC4R = 'rs17782313'; // shipped row whose evidence text names European ancestry only
const COMMON = ['rs13266634', 'rs9939609', 'rs10757278', 'rs501120', 'rs883079', 'rs12190287', 'rs143383', 'rs3923809'];
const commonTwice = Object.fromEntries(COMMON.map((rsid) => [rsid, 2]));

const leadsWith = (summary: ReturnType<typeof summaryOf>['summary'], gene: string) =>
  summary.concerns.findIndex((concern) => concern.basis_genes.includes(gene));
const genesOf = (summary: ReturnType<typeof summaryOf>['summary']) => summary.concerns.flatMap((concern) => concern.basis_genes);

describe('selection rules on real rows', () => {
  it('without any frequency the shipped rows behave as before, except where a checked odds ratio is below 1.2', () => {
    const { summary } = summaryOf(commonTwice);
    expect(summary.concerns.length).toBeGreaterThan(0);
    expect(summary.more_concerns_count).toBeGreaterThanOrEqual(0);
    const withAncestry = summaryOf(commonTwice, { ancestry: 'EAS' }).summary;
    expect(withAncestry.concerns.map((concern) => concern.concern_id)).toEqual(summary.concerns.map((concern) => concern.concern_id));
  });

  it('effect-size floor: CDKAL1 (1.12) and MRAS (1.15) go to more results, HHEX (1.21) and KCNN3 (1.52) stay', () => {
    const small = summaryOf({ [CDKAL1]: 2, [MRAS]: 2 }).summary;
    expect(small.concerns).toEqual([]);
    expect(small.more_concerns_count).toBe(2);
    const big = summaryOf({ [HHEX]: 2, [KCNN3]: 2 }).summary;
    expect(genesOf(big).sort()).toEqual(['HHEX/IDE', 'KCNN3']);
    expect(big.more_concerns_count).toBe(0);
  });

  it('a card passes when any marker merged into it passes (the floor is judged per carried marker, not per gene)', () => {
    const { summary } = summaryOf({ [CDKAL1]: 2, [HHEX]: 2 }); // one type 2 diabetes card: HHEX 1.21 carries it
    expect(genesOf(summary)).toContain('HHEX/IDE');
  });

  it('typical-person gate with the person\'s group: typical for Europeans here, unusual for Africans', () => {
    const freqs = { [MC4R]: freq(0.1, { EUR: 0.8 }), rs9939609: freq(0.1) };
    const copies = { [MC4R]: 2, rs9939609: 2 };
    const eur = summaryOf(copies, { freqs, ancestry: 'EUR' }).summary; // 2 - 1.6 = 0.4: typical
    const afr = summaryOf(copies, { freqs, ancestry: 'AFR' }).summary; // 2 - 0.2 = 1.8
    const none = summaryOf(copies, { freqs, ancestry: null }).summary; // average 0.24: 1.52
    expect(afr.concerns).toHaveLength(2);
    expect(none.concerns).toHaveLength(2);
    expect(eur.concerns).toHaveLength(1);
    expect(eur.more_concerns_count).toBe(1);
  });

  it('keeps a clinically flagged HFE card first even at a very common synthetic frequency', () => {
    const { summary } = summaryOf({ ...commonTwice, [HFE]: 2 }, { freqs: { [HFE]: freq(0.95) } });
    expect(summary.concerns[0].basis_genes).toEqual(['HFE']);
    expect(summary.concerns[0].signal_size).toBe('larger');
  });

  it('keeps Factor V Leiden and LPA cards whatever the synthetic frequency (flagged rows are never gated)', () => {
    const freqs = { [F5]: freq(0.95), [LPA]: freq(0.95) };
    const { summary } = summaryOf({ [F5]: 1, [LPA]: 1 }, { freqs });
    expect(genesOf(summary)).toContain('F5');
    expect(summary.concerns.some((concern) => concern.concern_id.includes('lpa'))).toBe(true);
  });

  it('orders two same-size cards by curated odds ratio once both have a frequency (KCNN3 1.52 before HHEX 1.21)', () => {
    const freqs = { [KCNN3]: freq(0.1), [HHEX]: freq(0.1) };
    const ordered = (copies: Record<string, number>) => genesOf(summaryOf(copies, { freqs }).summary);
    expect(ordered({ [HHEX]: 2, [KCNN3]: 2 })).toEqual(['KCNN3', 'HHEX/IDE']);
    expect(ordered({ [KCNN3]: 2, [HHEX]: 2 })).toEqual(['KCNN3', 'HHEX/IDE']);
  });

  it('says "Most people carry this version." only where the lead allele is common in the chosen group', () => {
    const freqs = { [MC4R]: freq(0.1, { EUR: 0.6 }) };
    expect(summaryOf({ [MC4R]: 2 }, { freqs, ancestry: 'EUR' }).summary.concerns[0].why).toContain(MOST_PEOPLE_CARRY_LINE);
    expect(summaryOf({ [MC4R]: 2 }, { freqs, ancestry: 'AFR' }).summary.concerns[0].why).not.toContain(MOST_PEOPLE_CARRY_LINE);
    expect(summaryOf({ [MC4R]: 2 }, { freqs }).summary.concerns[0].why).not.toContain(MOST_PEOPLE_CARRY_LINE);
  });

  it('says most studies were in people of European ancestry only for a row whose own text says so, and only for another group', () => {
    const row = Object.values(PACKS).flatMap((pack) => pack.markers).find((marker) => marker.rsid === MC4R);
    expect(JSON.stringify(row?.effect_evidence ?? [])).toMatch(/European/);
    const freqs = { [MC4R]: freq(0.1) };
    const why = (ancestry: AncestryGroup | null) => summaryOf({ [MC4R]: 2 }, { freqs, ancestry }).summary.concerns[0].why;
    expect(why('AFR')).toContain(EUROPEAN_STUDIES_LINE);
    expect(why('EAS')).toContain(EUROPEAN_STUDIES_LINE);
    expect(why('EUR')).not.toContain(EUROPEAN_STUDIES_LINE);
    expect(why(null)).not.toContain(EUROPEAN_STUDIES_LINE);
  });

  it('a card with no usable data is never held back and a gated card stays in the full report count', () => {
    const { plan, summary } = summaryOf({ [CDKAL1]: 2, ...commonTwice });
    const cdkal1 = (plan.reviewableFindings ?? []).find((finding) => finding.rsid === CDKAL1);
    expect(cdkal1).toBeDefined();
    expect(summary.concerns.some((concern) => concern.source_finding_ids.includes(cdkal1?.finding_id ?? ''))).toBe(false);
    expect(summary.more_concerns_count).toBeGreaterThan(0);
  });
});
