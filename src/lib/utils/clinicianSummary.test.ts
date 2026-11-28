import { describe, expect, it } from 'vitest';
import type { EvaluatedMarker, GeneratedReport, GenomeSample, GenomeWideClinVarAssociation } from '../types/genomics';
import { buildClinicianSummary, clinicianAtAGlance, renderClinicianSummaryMarkdown } from './clinicianSummary';

function marker(overrides: Partial<EvaluatedMarker>): EvaluatedMarker {
  return {
    link_id: `test:${overrides.rsid ?? 'rs0'}`,
    rsid: 'rs0',
    gene: 'GENE0',
    variant_name: 'Synthetic variant',
    chromosome: '1',
    position: null,
    user_genotype: 'SYNTHETIC_CALL',
    normalized_genotype: 'SYNTHETIC_CALL',
    effect_allele: 'SYNTHETIC_ALLELE',
    effect_count: 2,
    impact: 'Synthetic impact',
    evidence_tier: 'B_replicated_common_marker',
    interpretation: 'Synthetic interpretation.',
    effect_direction: 'risk',
    severity_class: 'high_risk',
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
    confirm_with: ['synthetic confirmation'],
    do_not_claim: ['synthetic claim'],
    ...overrides,
  };
}

const sample: GenomeSample = { id: 1, name: 'Synthetic', genetic_sex: 'Unknown', imported_at: '2026-01-01T00:00:00.000Z' };

function clinvar(overrides: Partial<GenomeWideClinVarAssociation>): GenomeWideClinVarAssociation {
  return {
    association_is: 'variant_condition_summary',
    association_scope: 'variant',
    condition: 'Example condition',
    rsid: 'rs-clinvar',
    gene_symbol: 'CVGENE',
    variation_id: '1',
    scv_accession: 'SCV000000001.1',
    clinical_significance: 'Pathogenic',
    variant_summary_clinical_significance: 'Pathogenic',
    review_status: 'criteria provided, single submitter',
    allele_match: 'matched',
    origin_status: 'Germline observation reported',
    variant_summary_conflict: false,
    source_url: 'https://example.test/clinvar',
    alt_allele_copies: 1,
    plausibility: 'plausible',
    allele_frequency: 0.0001,
    inheritance: ['Autosomal dominant'],
    relevance: 'may_be_relevant',
    ...overrides,
  } as GenomeWideClinVarAssociation;
}

function summaryFor(markers: EvaluatedMarker[], associations: GenomeWideClinVarAssociation[] = []) {
  const report = {
    generated_at: '2026-01-01T00:00:00.000Z',
    genomewide_clinvar: { associations },
    sections: [{ name: 'Synthetic section', markers, section_signal_score: 0, summary: {} as never }],
  } as unknown as GeneratedReport;
  return buildClinicianSummary({ report, sample, contextLines: [] });
}

describe('clinician summary priority order', () => {
  it('puts a disease-variant confirmation finding ahead of homozygous common risk alleles', () => {
    const commonRisk = Array.from({ length: 12 }, (_, index) =>
      marker({ rsid: `rs-common-${index}`, gene: `COMMON${index}`, severity_class: 'high_risk' }));
    const pathogenic = marker({
      rsid: 'rs-pathogenic',
      gene: 'DISEASEGENE',
      severity_class: 'confirmation_required',
      clinical_confirmation_required: true,
      evidence_tier: 'A_clinical_guideline',
      impact: 'Loss of protein function',
    });
    const summary = summaryFor([...commonRisk, pathogenic]);

    expect(summary.priority[0].gene).toBe('DISEASEGENE');
    expect(summary.priorityOverflow).toBeGreaterThan(0);
  });

  it('does not let a medicine-response or common low-effect marker jump the queue', () => {
    const commonRisk = marker({ rsid: 'rs-common', gene: 'COMMON', severity_class: 'high_risk' });
    const lowEffect = marker({
      rsid: 'rs-gwas',
      gene: 'GWASGENE',
      severity_class: 'confirmation_required',
      clinical_confirmation_required: true,
      evidence_tier: 'C_replicated_low_effect_marker',
      impact: 'Common low-effect susceptibility marker',
    });
    const medicine = marker({
      rsid: 'rs-pgx',
      gene: 'CYP2C19',
      variant_name: 'CYP2C19*2',
      severity_class: 'confirmation_required',
      clinical_confirmation_required: true,
      evidence_tier: 'A_clinical_guideline',
    });
    const genes = summaryFor([lowEffect, medicine, commonRisk]).priority.map((row) => row.gene);

    expect(genes[0]).toBe('COMMON');
    expect(genes).toEqual(expect.arrayContaining(['GWASGENE', 'CYP2C19']));
  });
});

describe('clinician summary priority membership', () => {
  it('leads only with large-effect and confirmation findings, not common moderate or low-risk variants', () => {
    const summary = summaryFor([
      marker({ rsid: 'rs-large', gene: 'LARGE', severity_class: 'high_risk' }),
      marker({ rsid: 'rs-moderate', gene: 'MODERATE', severity_class: 'moderate_risk' }),
      marker({ rsid: 'rs-low', gene: 'LOW', severity_class: 'low_risk' }),
    ]);

    expect(summary.priority.map((row) => row.gene)).toEqual(['LARGE']);
    expect(summary.counts.priority).toBe(1);
  });
});

describe('clinician summary ClinVar block', () => {
  it('lists only credible may-be-relevant variants, one row per variant, with the strongest review status', () => {
    const summary = summaryFor([], [
      clinvar({ rsid: 'rs-a', condition: 'Condition A', review_status: 'criteria provided, single submitter' }),
      clinvar({ rsid: 'rs-a', condition: 'Condition B', scv_accession: 'SCV2', review_status: 'reviewed by expert panel' }),
      clinvar({ rsid: 'rs-common', condition: 'Common artifact', relevance: 'unclear', plausibility: 'too_common_for_disease' }),
      clinvar({ rsid: 'rs-carrier', condition: 'Carrier only', relevance: 'carrier' }),
    ]);

    expect(summary.clinvar).toHaveLength(1);
    expect(summary.clinvar[0]).toMatchObject({ gene: 'CVGENE', rsid: 'rs-a', copies: '1 copy at this marker' });
    expect(summary.clinvar[0].conditions).toBe('Condition A; Condition B');
    expect(summary.clinvar[0].classification).toContain('reviewed by expert panel');
    expect(clinicianAtAGlance(summary)).toContain('1 ClinVar variant to confirm');
    expect(renderClinicianSummaryMarkdown(summary).join('\n')).toContain('### ClinVar variants to confirm');
  });

  it('adds nothing when no ClinVar record may be relevant', () => {
    const summary = summaryFor([], [clinvar({ relevance: 'unclear' })]);

    expect(summary.clinvar).toEqual([]);
    expect(clinicianAtAGlance(summary)).not.toContain('ClinVar');
    expect(renderClinicianSummaryMarkdown(summary).join('\n')).not.toContain('ClinVar variants to confirm');
  });
});
