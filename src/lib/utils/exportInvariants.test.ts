import { describe, expect, it } from 'vitest';
import type { EvaluatedMarker, GeneratedReport, GenomeSample } from '../types/genomics';
import { buildClinicianSummary, shortenGeneList } from './clinicianSummary';
import { countTiers, markerTier, tierEntries } from './exportTiers';
import {
  buildReportAudienceMarkdown,
  type ReportExportAudience,
} from './reportAudienceExport';

/**
 * The exports are generated deterministically by the tool, so the
 * personal-relevance contract can be enforced mechanically: every personalized
 * statement needs a matched finding or explicit user context, and generic
 * catalog-wide content must never appear.
 */

const AUDIENCES: ReportExportAudience[] = ['personal', 'clinician', 'ai'];

// Condition routes that exist in the catalog but are unrelated to the synthetic marker below.
const UNMATCHED_CONDITION_LABELS = [
  'PMDD-related steroid sensitivity',
  'Allergy-related conditions (atopy): DNA hints',
];

function marker(overrides: Partial<EvaluatedMarker> = {}): EvaluatedMarker {
  return {
    link_id: 'test:marker',
    rsid: 'rs123',
    gene: 'TEST1',
    variant_name: 'Example marker',
    chromosome: '1',
    position: null,
    user_genotype: 'SYNTHETIC_CALL',
    normalized_genotype: 'SYNTHETIC_CALL',
    effect_allele: 'SYNTHETIC_ALLELE',
    effect_count: 2,
    impact: 'Technical impact text',
    evidence_tier: 'B_replicated_common_marker',
    interpretation: 'Clinical interpretation text.',
    effect_direction: 'context_dependent',
    severity_class: 'context_dependent',
    assertion_status: 'Verified',
    interpretation_allowed: true,
    sources: [],
    db_enriched_sources: [],
    clinvar_significance: null,
    clinvar_conditions: null,
    clinvar_review_status: null,
    gwas_top_trait: null,
    gwas_best_pvalue: null,
    gwas_association_count: null,
    population_af: null,
    population_rarity: null,
    confirm_with: [],
    do_not_claim: ['This is not a diagnosis.'],
    ...overrides,
  };
}

function report(markers: EvaluatedMarker[]): GeneratedReport {
  return {
    schema_version: '2.0.0',
    export_format: 'normalized_sparse',
    generated_at: '2026-08-26T00:00:00.000Z',
    title: 'Test report',
    description: 'Test report',
    overall_signal_score: 0,
    variants: {},
    user_calls: {},
    category_links: {},
    enrichment: {},
    sections: [{
      name: 'Test health area',
      markers,
      section_signal_score: 0,
      summary: {} as GeneratedReport['sections'][number]['summary'],
    }],
  };
}

const sample: GenomeSample = {
  id: 1,
  name: 'Test Profile',
  genetic_sex: 'unknown',
  imported_at: '2026-08-26T00:00:00.000Z',
};

describe('export personal-relevance invariants', () => {
  for (const audience of AUDIENCES) {
    it(`${audience}: does not surface catalog conditions that no matched marker supports`, () => {
      const output = buildReportAudienceMarkdown({ audience, report: report([marker()]), sample });
      for (const label of UNMATCHED_CONDITION_LABELS) {
        expect(output, `${audience} export leaked "${label}"`).not.toContain(label);
      }
    });

    it(`${audience}: carries the privacy warning`, () => {
      const output = buildReportAudienceMarkdown({ audience, report: report([marker()]), sample });
      expect(output).toContain('Treat it as sensitive health and genetic information');
    });
  }

  it('only technical audiences carry raw genotype calls', () => {
    const base = { report: report([marker()]), sample };
    expect(buildReportAudienceMarkdown({ ...base, audience: 'personal' })).not.toContain('SYNTHETIC_CALL');
    expect(buildReportAudienceMarkdown({ ...base, audience: 'clinician' })).toContain('SYNTHETIC_CALL');
    expect(buildReportAudienceMarkdown({ ...base, audience: 'ai' })).toContain('SYNTHETIC_CALL');
  });

  it('never promotes a not-evaluated assertion into the clinician priority list or evaluated count', () => {
    const notEvaluated = marker({
      rsid: 'rs-not-evaluated',
      gene: 'NOEVAL1',
      link_id: 'test:not-evaluated',
      severity_class: 'not_evaluated',
      assertion_status: 'NotEvaluated',
      interpretation_allowed: false,
      effect_count: null,
      clinical_confirmation_required: true,
    });
    const summary = buildClinicianSummary({ report: report([notEvaluated, marker()]), sample, contextLines: [] });

    expect(summary.priority.map((row) => row.rsid)).not.toContain('rs-not-evaluated');
    expect(summary.counts.notEvaluated).toBe(1);
    expect(summary.counts.evaluated).toBe(1);
  });

  it('never promotes an interpretation-blocked finding into the clinician priority list', () => {
    const blocked = marker({
      rsid: 'rs-blocked',
      gene: 'BLOCK1',
      link_id: 'test:blocked',
      severity_class: 'high_risk',
      interpretation_allowed: false,
    });
    const summary = buildClinicianSummary({ report: report([blocked]), sample, contextLines: [] });

    expect(summary.priority).toHaveLength(0);
  });

  it('orders priority findings by actionability and caps the lead table', () => {
    const many = Array.from({ length: 14 }, (_, index) => marker({
      rsid: `rs${1000 + index}`,
      gene: `GENE${index}`,
      link_id: `test:many-${index}`,
      severity_class: index === 13 ? 'high_risk' : 'confirmation_required',
    }));
    const summary = buildClinicianSummary({ report: report(many), sample, contextLines: [] });

    expect(summary.priority).toHaveLength(10);
    expect(summary.priority[0].gene).toBe('GENE13');
    expect(summary.priorityOverflow).toBe(4);
    expect(summary.counts.priority).toBe(14);
  });

  // Regressions found by running the real profiles, which synthetic fixtures had missed.
  describe('tiering regressions', () => {
    it('counts a marker with no call as not-on-file, not as not-evaluated', () => {
      const absent = marker({
        link_id: 'test:absent',
        severity_class: 'no_data',
        interpretation_allowed: false,
        effect_count: null,
        user_genotype: '--',
      });
      expect(markerTier(absent)).toBe('no_data');

      const counts = countTiers(tierEntries(report([absent, marker()]).sections));
      expect(counts).toEqual({ notable: 1, quiet: 0, not_evaluated: 0, no_data: 1 });
    });

    it('treats a blocked call that has a severity as not evaluated, never as a finding', () => {
      const blocked = marker({ link_id: 'test:blocked', severity_class: 'high_risk', interpretation_allowed: false });
      expect(markerTier(blocked)).toBe('not_evaluated');
    });

    it('lists a marker that appears in several packs once in the review-first table', () => {
      const first = marker({ link_id: 'a', rsid: 'rs9923231', gene: 'VKORC1', severity_class: 'high_risk', confirm_with: ['INR monitoring'] });
      const second = marker({ link_id: 'b', rsid: 'rs9923231', gene: 'VKORC1', severity_class: 'high_risk', confirm_with: ['INR monitoring', 'CYP2C9 genotype'] });
      const summary = buildClinicianSummary({ report: report([first, second]), sample, contextLines: [] });

      expect(summary.priority).toHaveLength(1);
      expect(summary.counts.priority).toBe(1);
      expect(summary.priority[0].confirmation).toBe('INR monitoring; CYP2C9 genotype');
    });

    it('does not repeat the vendor when the file format has the same name', () => {
      const withProvenance = {
        ...report([marker()]),
        import_provenance: {
          import_id: 'x',
          source_file_name: 'x',
          source_file_sha256: 'x',
          liftover_mapped_rows: 1,
          liftover_unmapped_rows: 0,
          diagnostics: { vendor: 'AncestryDNA', format: 'AncestryDNA', source_build: 'GRCh37', allele_orientation: 'forward', delimiter: 'tab', coordinate_system: '1-based', accepted_rows: 1, malformed_rows: 0, duplicate_rows: 0 },
        },
      } as unknown as GeneratedReport;
      const summary = buildClinicianSummary({ report: withProvenance, sample, contextLines: [] });
      expect(summary.dataLine).toContain('AncestryDNA file');
      expect(summary.dataLine).not.toContain('AncestryDNA AncestryDNA');
    });

    it('shortens long gene lists in follow-up reasons', () => {
      expect(shortenGeneList('DNA-linked LRP5/WNT16/SOST/TNFRSF11B/RANKL/VDR pathway')).toBe(
        'DNA-linked LRP5/WNT16/SOST/TNFRSF11B (+2 more) pathway',
      );
      expect(shortenGeneList('DNA-linked MTHFR pathway')).toBe('DNA-linked MTHFR pathway');
    });
  });

  it('keeps the personal audience free of the machine assertion key and clinician jargon fields', () => {
    const output = buildReportAudienceMarkdown({ audience: 'personal', report: report([marker()]), sample });
    expect(output).not.toContain('Assertion key');
    expect(output).not.toContain('Callability');
  });
});
