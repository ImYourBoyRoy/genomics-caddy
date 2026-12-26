// ./src/lib/utils/reportSummary.accuracy.realPath.test.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deriveActionablePlan } from './actionabilityEngine';
import { buildReportSummary, findingCopyResolverForReport, summaryInputFromPlan } from './reportSummary';
import { LARGER_BY_COPY_COUNT } from './reportSummaryRules';
import type { EvaluatedMarker, EvaluatedSection, GeneratedReport } from '../types/genomics';

/*
The REAL path for the three approved accuracy fixes: public marker metadata from the shipped packs (no person's data),
run through the real engine, the real finding copy and the real summary builder. Only the copy count is invented
(synthetic), and severity is computed the way report.rs `compute_severity_class` does it, so a flagged
clinical-confirmation row keeps `confirmation_required` and a large non-flagged row keeps `high_risk`.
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
  effect_evidence?: Array<{ measure: string; estimate?: number; ci_low?: number; contrast: string; verification_status: string; estimate_allele?: string }>;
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

function evaluated(raw: PackMarker, pack: string, copies: number): EvaluatedMarker {
  const allele = raw.effect_allele || 'A';
  return {
    link_id: `real:${pack}:${raw.rsid}`, rsid: raw.rsid, gene: raw.gene ?? '', variant_name: raw.variant_name ?? '',
    chromosome: '1', position: null, user_genotype: 'XX', normalized_genotype: null,
    effect_allele: allele, effect_count: copies, impact: raw.impact ?? '', evidence_tier: raw.evidence_tier ?? '',
    interpretation: raw.interpretation ?? '', effect_direction: raw.effect_direction,
    severity_class: severityFor(raw, copies), assertion_status: 'Verified', interpretation_allowed: true,
    sources: [], db_enriched_sources: [], clinvar_significance: null, clinvar_conditions: null,
    clinvar_review_status: null, gwas_top_trait: null, gwas_best_pvalue: null, gwas_association_count: null,
    population_af: null, population_rarity: null, confirm_with: raw.confirm_with ?? [], do_not_claim: raw.do_not_claim ?? [],
    raw_dna_limitation: raw.raw_dna_limitation,
    clinical_confirmation_required: raw.clinical_confirmation_required === true,
    clinical_semantics: raw.clinical_semantics, clinical_actionability: raw.clinical_actionability ?? null,
    effect_evidence: raw.effect_evidence ?? null, effect_magnitude: raw.effect_magnitude ?? null,
    variant_type: raw.variant_type,
  } as unknown as EvaluatedMarker;
}

/** Every pack row (in every listed pack) for these rsIDs, evaluated at the given copy count. */
function sectionsFor(copiesByRsid: Record<string, number>, packIds: string[] = Object.keys(PACKS)): EvaluatedSection[] {
  return packIds.flatMap((id) => {
    const pack = PACKS[id];
    const markers = pack.markers.filter((marker) => marker.rsid in copiesByRsid).map((marker) => evaluated(marker, id, copiesByRsid[marker.rsid]));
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

function summaryOf(copiesByRsid: Record<string, number>, packIds?: string[]) {
  const report = reportOf(sectionsFor(copiesByRsid, packIds));
  const plan = deriveActionablePlan(report);
  return { plan, summary: buildReportSummary(summaryInputFromPlan(plan, findingCopyResolverForReport(report))) };
}

const PTHLH = 'rs12578595';
const IBD_10Q21 = 'rs10761659';
const UC_HNF4A = 'rs6017342';
const HFE = 'rs1800562';
const F2 = 'rs1799963';
const F5 = 'rs6025';
const LPA = 'rs10455872';
const APOE_E4 = 'rs429358';
const PTPN22 = 'rs2476601';
const TPMT_3C = 'rs1142345';
const TPMT_3B = 'rs1800460';
// Common-allele cards from different body areas, each carried twice: the usual "moderate" fillers of a real report.
// Ten of them give five cards plus a few "more results", so a smaller card cannot reach the five by default.
const COMMON = ['rs13266634', 'rs17782313', 'rs9939609', 'rs10757278', 'rs501120', 'rs883079', 'rs12190287', 'rs143383', 'rs3923809', 'rs1111875'];
const commonTwice = Object.fromEntries(COMMON.map((rsid) => [rsid, 2]));

const leadsWith = (summary: ReturnType<typeof summaryOf>['summary'], gene: string) =>
  summary.concerns.findIndex((concern) => concern.basis_genes.includes(gene));

describe('fix 1 (real rows): larger by copy count', () => {
  it('the baseline: common-allele moderate cards fill the five', () => {
    const { summary } = summaryOf(commonTwice);
    expect(summary.concerns).toHaveLength(5);
    expect(summary.concerns.every((concern) => concern.signal_size === 'moderate')).toBe(true);
  });

  it('HFE C282Y with two copies is the first card, larger, and still a "needs confirming" card', () => {
    const { summary } = summaryOf({ ...commonTwice, [HFE]: 2 });
    expect(summary.concerns).toHaveLength(5);
    const [first] = summary.concerns;
    expect(first.basis_genes).toEqual(['HFE']);
    expect(first.signal_size).toBe('larger');
    expect(first.kind).toBe('personal-risk');
    expect(first.why).toMatch(/still needs confirming/);
    expect(first.what_to_do).toBe('Ask your doctor how to confirm this result before you act on it.');
    expect(`${first.headline} ${first.why}`).not.toMatch(/you have |diagnos/i);
    expect(first.confidence).toBe('strong');
  });

  it('HFE C282Y with one copy is not promoted and stays out of the five', () => {
    const { summary } = summaryOf({ ...commonTwice, [HFE]: 1 });
    const index = leadsWith(summary, 'HFE');
    expect(index).toBe(-1);
    expect(summary.concerns.every((concern) => concern.signal_size === 'moderate')).toBe(true);
  });

  it('prothrombin G20210A is promoted from one copy', () => {
    const { summary } = summaryOf({ ...commonTwice, [F2]: 1 });
    expect(leadsWith(summary, 'F2')).toBe(0);
    expect(summary.concerns[0].signal_size).toBe('larger');
    expect(summary.concerns[0].why).toMatch(/still needs confirming/);
  });

  it('does not promote LPA, APOE e4 or PTPN22, and changes no other card', () => {
    const baseline = summaryOf(commonTwice).summary.concerns.map((concern) => concern.concern_id);
    for (const rsid of [LPA, APOE_E4, PTPN22]) {
      const { plan, summary } = summaryOf({ ...commonTwice, [rsid]: 2 });
      expect((plan.reviewableFindings ?? []).some((item) => item.larger_by_copy_count)).toBe(false);
      expect(summary.concerns.map((concern) => concern.concern_id)).toEqual(baseline);
    }
  });

  it('marks only the three reviewed rows, and only for the right copy counts, in the engine', () => {
    const marked = (copiesByRsid: Record<string, number>) => (summaryOf(copiesByRsid).plan.reviewableFindings ?? [])
      .filter((item) => item.larger_by_copy_count).map((item) => item.rsid).sort();
    expect(marked({ [HFE]: 2 })).toEqual([HFE]);
    expect(marked({ [HFE]: 1 })).toEqual([]);
    expect(marked({ [F2]: 1, [F5]: 1 })).toEqual([F5, F2].sort());
    expect(marked({ [F2]: 0, [F5]: 0, [HFE]: 0 })).toEqual([]);
    expect(marked({ [LPA]: 2, [APOE_E4]: 2, [PTPN22]: 2 })).toEqual([]);
  });
});

describe('fix 3a (real rows): Factor V Leiden states its direction', () => {
  it('the F5 row says which way it points, and keeps its clinical caution', () => {
    const [row] = PACKS.cardiovascular.markers.filter((marker) => marker.rsid === F5 && marker.interpretation);
    expect(row.interpretation).toMatch(/associated with higher venous clot risk/);
    expect(row.clinical_confirmation_required).toBe(true);
    expect(row.effect_magnitude).toBe('large');
    expect(row.evidence_tier).toMatch(/^A_/);
    expect(row.raw_dna_limitation).toMatch(/Many carriers never clot/);
    expect(row.do_not_claim).toContain('current clot diagnosis');
    expect(row.confirm_with).toContain('clinical Factor V Leiden test');
  });

  it('the pack and its runtime mirror are byte-identical', () => {
    const source = readFileSync(join(PACK_DIR, 'cardiovascular.json'));
    const mirror = readFileSync(join(MIRROR_DIR, 'cardiovascular.json'));
    expect(mirror.equals(source)).toBe(true);
  });

  it('a Factor V Leiden carrier gets a "needs confirming" card, larger from one copy, never a diagnosis', () => {
    for (const copies of [1, 2]) {
      const { plan, summary } = summaryOf({ ...commonTwice, [F5]: copies });
      const finding = (plan.reviewableFindings ?? []).find((item) => item.rsid === F5);
      expect(finding?.direction_label).not.toBe('Direction not established');
      expect(finding?.direction_label).toBe('Higher outcome association in studies');
      const index = leadsWith(summary, 'F5');
      expect(index).toBe(0);
      const card = summary.concerns[index];
      expect(card.signal_size).toBe('larger');
      expect(card.headline).toMatch(/Factor V Leiden/);
      expect(card.why).toMatch(/still needs confirming/);
      expect(`${card.headline} ${card.why} ${card.what_to_do}`).not.toMatch(/you have |diagnosis of/i);
    }
  });

  it('no carrier means no card', () => {
    const { summary } = summaryOf({ ...commonTwice, [F5]: 0 });
    expect(leadsWith(summary, 'F5')).toBe(-1);
  });
});

describe('fix 3b (real rows): cards show real gene symbols', () => {
  const NOISE = /catalog|RN7SK|RN7SL|LINC\d|LOC\d|ALDH7A1P4|PPIAP|RPL23AP/i;

  it('"RN7SKP15 - PTHLH C" no longer leads a headline, and the gene in brackets is PTHLH', () => {
    const { plan, summary } = summaryOf({ [PTHLH]: 2 }, ['metabolic']);
    expect((plan.reviewableFindings ?? []).find((item) => item.rsid === PTHLH)?.plain_title).toMatch(/^RN7SKP15 - PTHLH C/);
    const [card] = summary.concerns;
    expect(card.headline).toBe('Higher odds of type 2 diabetes in studies (PTHLH)');
    expect(card.basis_genes).toEqual(['PTHLH']);
  });

  it('a label made only of RNA and pseudogene names becomes a plain region name, never ALDH7A1P4', () => {
    const { summary } = summaryOf({ [IBD_10Q21]: 2 });
    const [card] = summary.concerns;
    expect(card.headline).toBe('Inflammatory bowel disease risk: higher in studies (10q21 region)');
    expect(card.basis_genes).toEqual(['10q21 region']);
  });

  it('no card, whatever its label, prints Catalog or catalog-region noise', () => {
    const { summary } = summaryOf({ ...commonTwice, [PTHLH]: 2, [IBD_10Q21]: 2, [UC_HNF4A]: 2 });
    expect(summary.concerns.length).toBeGreaterThan(0);
    for (const card of summary.concerns) {
      expect(`${card.headline} ${card.basis_genes.join(' ')}`).not.toMatch(NOISE);
    }
    expect(summaryOf({ [UC_HNF4A]: 2 }).summary.concerns[0].basis_genes).toEqual(['HNF4A']);
  });
});

describe('fix 1 and the packs: the threshold table matches every large, clinically flagged row', () => {
  const large = Object.values(PACKS).flatMap((pack) => pack.markers.filter((marker) => marker.effect_magnitude === 'large'));

  it('every large row that is clinically flagged and tier A or B has a table entry, and only those', () => {
    const flaggedRsids = new Set(large
      .filter((marker) => marker.clinical_confirmation_required === true && /^[AB]/.test(marker.evidence_tier ?? ''))
      .map((marker) => marker.rsid));
    expect([...flaggedRsids].sort()).toEqual(Object.keys(LARGER_BY_COPY_COUNT).sort());
  });

  it('each table threshold is backed by a checked ratio of about 2 or more for that copy contrast in the row\'s own evidence', () => {
    for (const [rsid, rule] of Object.entries(LARGER_BY_COPY_COUNT)) {
      const rows = large.filter((marker) => marker.rsid === rsid && marker.clinical_confirmation_required === true);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(magnitude(row, rule.minCopies)).toBe('large');
        // One copy below the threshold is not backed (HFE has only a two-copy record).
        if (rule.minCopies === 2) expect(magnitude(row, 1)).toBeNull();
      }
    }
  });

  it('PTPN22 is large in the packs but never flagged for confirmation, so it is deliberately not in the table', () => {
    const rows = large.filter((marker) => marker.rsid === PTPN22);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((marker) => marker.clinical_confirmation_required !== true)).toBe(true);
    expect(LARGER_BY_COPY_COUNT).not.toHaveProperty(PTPN22);
  });
});

describe('fix 2 (real rows): thiopurine rows from the cancer pack are medicine notes', () => {
  const tpmt = { [TPMT_3C]: 1, [TPMT_3B]: 1 };

  it('before the fix both cancer-pack rows were ranked; now they hold no ranked slot', () => {
    const { plan, summary } = summaryOf({ ...commonTwice, ...tpmt }, ['cancer_confirmation_only', 'metabolic', 'allergy_atopy_mast_cell']);
    const cancerRows = (plan.reviewableFindings ?? []).filter((item) => item.topic_id === 'cancer_risk' && [TPMT_3C, TPMT_3B].includes(item.rsid));
    expect(cancerRows).toHaveLength(2);
    expect(summary.concerns.some((concern) => concern.basis_genes.includes('TPMT'))).toBe(false);
    expect(summary.concerns.every((concern) => concern.kind !== 'medicine')).toBe(true);
    expect(summary.medicine_notes).toHaveLength(1);
    expect(summary.medicine_notes?.[0].applies_when).toMatch(/thiopurine medicine/);
  });

  it('shows no ranked TPMT card even with nothing else to rank', () => {
    const { summary } = summaryOf(tpmt, ['cancer_confirmation_only']);
    expect(summary.concerns).toEqual([]);
    expect(summary.more_concerns_count).toBe(0);
    expect(summary.medicine_notes).toHaveLength(1);
  });

  it('the same variants in the pgx pack feed the medicine notes exactly as before, with no duplicate note', () => {
    const pgxOnly = summaryOf(tpmt, ['pgx']).summary;
    const both = summaryOf(tpmt, ['pgx', 'cancer_confirmation_only']).summary;
    expect(pgxOnly.medicine_notes).toHaveLength(1);
    expect(both.medicine_notes).toHaveLength(1);
    expect(both.medicine_notes?.map((note) => note.concern_id)).toEqual(pgxOnly.medicine_notes?.map((note) => note.concern_id));
    expect(both.medicine_notes?.map((note) => note.headline)).toEqual(pgxOnly.medicine_notes?.map((note) => note.headline));
    expect(both.concerns).toEqual([]);
    expect(pgxOnly.concerns).toEqual([]);
  });
});
