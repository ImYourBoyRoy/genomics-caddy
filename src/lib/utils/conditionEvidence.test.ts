import { describe, expect, it } from 'vitest';
import type { EvaluatedMarker, GeneratedReport } from '../types/genomics';
import {
  buildCatalogAssociationSummaries,
  buildConditionCoverageSummaries,
  buildConditionEvidenceSummaries,
  catalogAssociationsForTopic,
  getConditionCoverageGaps,
} from './conditionEvidence';

function marker(overrides: Partial<EvaluatedMarker> = {}): EvaluatedMarker {
  return {
    link_id: 'test:condition-marker',
    rsid: 'rs2234693',
    gene: 'ESR1',
    variant_name: 'Synthetic condition marker',
    chromosome: '6',
    position: null,
    user_genotype: 'SYNTHETIC_CALL',
    normalized_genotype: 'SYNTHETIC_CALL',
    effect_allele: 'A',
    effect_count: 1,
    impact: 'Synthetic research context',
    evidence_tier: 'B_replicated_common_marker',
    interpretation: 'Synthetic condition-linked context',
    effect_direction: 'risk',
    severity_class: 'moderate_risk',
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
    do_not_claim: [],
    ...overrides,
  };
}

function report(markers: EvaluatedMarker[], secondSection = false): GeneratedReport {
  const sections = [{
    name: 'Synthetic health area',
    markers,
    section_signal_score: 0,
    summary: {} as GeneratedReport['sections'][number]['summary'],
  }];
  if (secondSection) {
    sections.push({
      name: 'Synthetic duplicate area',
      markers: [markers[0]],
      section_signal_score: 0,
      summary: {} as GeneratedReport['sections'][number]['summary'],
    });
  }
  return {
    schema_version: '2.0.0',
    export_format: 'normalized_sparse',
    generated_at: '2026-08-31T00:00:00.000Z',
    title: 'Synthetic condition report',
    description: 'Synthetic condition report',
    overall_signal_score: 0,
    variants: {},
    user_calls: {},
    category_links: {},
    enrichment: {},
    sections,
  };
}

describe('condition-level evidence aggregation', () => {
  it('links a ClinVar condition only when the reported alternate allele is present and verifiable', () => {
    const associations = buildCatalogAssociationSummaries(report([marker({
      rsid: 'rs-clinvar-match',
      link_id: 'test:clinvar:match',
      user_genotype: 'AG',
      normalized_genotype: 'AG',
      expected_plus_alleles: ['A', 'G'],
      orientation_state: 'verified',
      clinvar_annotations: [{
        clinical_significance: 'Pathogenic',
        conditions: 'Synthetic inherited condition',
        review_status: 'reviewed by expert panel',
        variation_id: '12345',
        rcv_accession: 'RCV000000001|RCV000000002',
        reference_allele: 'A',
        alternate_allele: 'G',
      }, {
        clinical_significance: 'Pathogenic',
        conditions: 'Synthetic inherited condition',
        review_status: 'criteria provided, multiple submitters',
        variation_id: '12346',
        reference_allele: 'A',
        alternate_allele: 'G',
      }],
    })]));

    expect(associations).toContainEqual(expect.objectContaining({
      label: 'Synthetic inherited condition',
      association_is: 'variant_condition_summary',
      association_scope: 'variant',
      source_type: 'ClinVar',
      clinical_significance: 'Pathogenic',
      review_statuses: ['criteria provided, multiple submitters', 'reviewed by expert panel'],
      allele_match: 'matched',
      condition_specific_assertion_available: false,
      record_ids: ['12345', '12346'],
      rcv_accessions: ['RCV000000001', 'RCV000000002'],
    }));
    expect(JSON.stringify(associations)).not.toContain('AG');
  });

  it('keeps distinct ClinVar significance rows under unique each-keys', () => {
    const associations = buildCatalogAssociationSummaries(report([marker({
      rsid: 'rs-clinvar-dup-id',
      link_id: 'test:clinvar:dup-id',
      user_genotype: 'AG',
      normalized_genotype: 'AG',
      expected_plus_alleles: ['A', 'G'],
      orientation_state: 'verified',
      clinvar_annotations: [{
        clinical_significance: 'Pathogenic',
        conditions: 'Shared synthetic condition',
        review_status: 'reviewed by expert panel',
        variation_id: '90001',
        reference_allele: 'A',
        alternate_allele: 'G',
      }, {
        clinical_significance: 'Likely pathogenic',
        conditions: 'Shared synthetic condition',
        review_status: 'criteria provided, single submitter',
        variation_id: '90002',
        reference_allele: 'A',
        alternate_allele: 'G',
      }],
    })]));

    const ids = associations.map((item) => item.id);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    expect(new Set(ids).size).toBe(ids.length);
    expect(associations.map((item) => item.clinical_significance).sort()).toEqual([
      'Likely pathogenic',
      'Pathogenic',
    ]);
  });

  it('does not surface benign, uncertain, or non-matching ClinVar records as potential conditions', () => {
    const associations = buildCatalogAssociationSummaries(report([marker({
      rsid: 'rs-clinvar-not-matched',
      user_genotype: 'AA',
      normalized_genotype: 'AA',
      expected_plus_alleles: ['A', 'G'],
      orientation_state: 'verified',
      clinvar_annotations: [
        {
          clinical_significance: 'Pathogenic',
          conditions: 'Not carried condition',
          reference_allele: 'A',
          alternate_allele: 'G',
        },
        { clinical_significance: 'Benign', conditions: 'Benign condition' },
        { clinical_significance: 'Uncertain significance', conditions: 'Uncertain condition' },
      ],
    })]));

    expect(associations).toEqual([]);
  });

  it('keeps GWAS locus traits and ClinGen gene validity as separate relationship types', () => {
    const associations = buildCatalogAssociationSummaries(report([marker({
      rsid: 'rs-catalog-links',
      link_id: 'test:catalog-links',
      gene: 'SYNTHETIC1',
      gwas_associations: [{
        association_is: 'variant_trait_statistical_association',
        trait_name: 'Synthetic glucose trait',
        pvalue: 1e-9,
        study_accession: 'GCST000001',
      }, {
        association_is: 'variant_trait_statistical_association',
        trait_name: 'Internal routing seed',
        pvalue: 1e-10,
        source: 'discovery_catalog_fallback',
      }],
      clingen_annotations: [{
        gene_symbol: 'SYNTHETIC1',
        disease_label: 'Synthetic gene-level condition',
        classification: 'Definitive',
        mode_of_inheritance: 'Autosomal dominant',
        report_url: 'https://example.test/clingen',
      }],
    })]));

    expect(associations).toEqual(expect.arrayContaining([
      expect.objectContaining({
        label: 'Synthetic glucose trait',
        association_is: 'variant_trait_statistical_association',
        association_scope: 'locus',
        best_p_value: 1e-9,
        study_accessions: ['GCST000001'],
        evidence_summary: expect.stringContaining('keeps up to 24 strongest study records per marker'),
      }),
      expect.objectContaining({
        label: 'Synthetic gene-level condition',
        association_is: 'gene_disease_validity',
        association_scope: 'gene',
        classification: 'Definitive',
        evidence_summary: expect.stringContaining('not evidence that this marker causes'),
      }),
    ]));
    expect(associations.some((association) => association.label === 'Internal routing seed')).toBe(false);
  });

  it('routes brain and mood GWAS research links through the shared taxonomy', () => {
    const associations = buildCatalogAssociationSummaries(report([marker({
      rsid: 'rs-synthetic-brain-mood',
      link_id: 'test:brain-mood-links',
      gwas_associations: [{
        association_is: 'variant_trait_statistical_association',
        trait_name: 'major depressive disorder',
        pvalue: 1e-8,
        study_accession: 'GCST000001',
      }, {
        association_is: 'variant_trait_statistical_association',
        trait_name: 'attention-deficit/hyperactivity disorder',
        pvalue: 1e-7,
        study_accession: 'GCST000002',
      }, {
        association_is: 'variant_trait_statistical_association',
        trait_name: 'fasting glucose',
        pvalue: 1e-9,
        study_accession: 'GCST000003',
      }],
    })]));

    expect(catalogAssociationsForTopic(associations, 'neuropsych').map(({ label }) => label).sort())
      .toEqual(['attention-deficit/hyperactivity disorder', 'major depressive disorder']);
    expect(catalogAssociationsForTopic(associations, 'neuropsych').every((item) =>
      item.source_type === 'GWAS Catalog'
        && item.association_is === 'variant_trait_statistical_association',
    )).toBe(true);
  });

  it('reports PMDD-related marker coverage without turning coverage into probability', () => {
    const ids = [
      'rs2234693', 'rs9340799', 'rs4986938', 'rs1256049', 'rs1042838', 'rs10895068',
    ];
    const summary = buildConditionEvidenceSummaries(report(ids.map((rsid) => marker({ rsid })) ))
      .find((item) => item.id === 'pmdd_steroid_sensitivity');

    expect(summary).toMatchObject({
      label: 'PMDD-related steroid sensitivity',
      coded_indicator_count: 7,
      callable_indicator_count: 6,
      matched_indicator_count: 6,
      available_indicator_count: 6,
      relative_signal: 'moderate',
    });
    expect(summary?.plain_meaning).toContain('normal ovarian-steroid changes');
    expect(summary?.plain_meaning).not.toContain('probability');
  });

  it('routes BPD GWAS loci through the named condition layer and its symptom resource', () => {
    const summary = buildConditionEvidenceSummaries(report([marker({
      rsid: 'rs2143288',
      link_id: 'test:bpd:rs2143288',
      gene: 'LINC00970/ATP1B1',
      evidence_tier: 'D_research_only',
      effect_direction: 'context_dependent',
    })])).find((item) => item.id === 'bpd_symptom_research_context');

    expect(summary).toMatchObject({
      label: 'Borderline personality symptom-pattern research context',
      signal_type: 'research_context',
      diagnostic_capability: 'clinical_evaluation_required',
      relative_signal: 'limited',
      matched_indicator_count: 1,
      symptom_context_resource: 'bpd_symptom_context',
    });
    expect(summary?.plain_meaning).toContain('may be relevant to experiencing');
    expect(summary?.plain_meaning).not.toContain('diagnosis');
  });

  it('collapses duplicate pack rows before counting indicators', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({ rsid: 'rs2234693', link_id: 'test:pmdd:one' }),
      marker({ rsid: 'rs2234693', link_id: 'test:pmdd:two' }),
    ], true)).find((item) => item.id === 'pmdd_steroid_sensitivity');

    expect(summary?.matched_indicator_count).toBe(1);
    expect(summary?.callable_indicator_count).toBe(1);
    expect(summary?.matched_marker_link_ids).toEqual(['test:pmdd:one']);
  });

  it('keeps common connective-tissue markers as a limited EDS-spectrum signal', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({ rsid: 'rs1800012', gene: 'COL1A1' }),
    ])).find((item) => item.id === 'eds_spectrum_connective_tissue');

    expect(summary).toMatchObject({
      label: 'EDS-spectrum connective-tissue pattern',
      coded_indicator_count: 8,
      matched_indicator_count: 1,
      relative_signal: 'limited',
      diagnostic_capability: 'clinical_evaluation_required',
    });
    expect(summary?.plain_meaning).toContain('do not identify hEDS');
  });

  it('surfaces a clinical-variant condition label without claiming the array call is confirmed', () => {
    const summary = buildConditionEvidenceSummaries(report([marker({
      rsid: 'rs-clinical',
      gene: 'CLINICAL1',
      link_id: 'test:clinical',
      evidence_tier: 'A_clinical_variant',
      clinical_confirmation_required: true,
      clinical_semantics: {
        condition_label: 'Synthetic inherited condition',
        interpretation_class: 'clinically_actionable_variant',
        inheritance_model: 'autosomal_dominant',
        clinical_state: 'unknown',
      },
    })])).find((item) => item.label === 'Synthetic inherited condition');

    expect(summary).toMatchObject({
      diagnostic_capability: 'clinical_variant_can_establish_when_confirmed',
      relative_signal: 'higher',
      clinical_states: ['unknown'],
      inheritance_models: ['autosomal_dominant'],
    });
    expect(summary?.plain_meaning).toBe('A biological pathway signal is present.');
  });

  it('surfaces clinically confirmed BRCA cross-site links without merging prostate marker counts', () => {
    const summary = buildConditionEvidenceSummaries(report([marker({
      rsid: 'PANEL_BRCA1_PATHOGENIC_VARIANTS',
      gene: 'BRCA1',
      variant_type: 'gene_panel',
      evidence_tier: 'A_clinical_variant',
      clinical_confirmation_required: true,
    })])).find((item) => item.id === 'hereditary_breast_ovarian_cancer_clinical_route');
    const crossLink = summary?.cross_condition_links?.[0];

    expect(summary?.label).toBe('BRCA1/2 and PALB2 hereditary cancer clinical route');
    expect(crossLink?.related_condition_ids).toContain('prostate_cancer_susceptibility_context');
    expect(crossLink?.related_condition_labels).toContain('Prostate-cancer susceptibility context');
    expect(crossLink?.summary).toContain('clinically confirmed');
    expect(crossLink?.summary).toContain('consumer-array call');
    expect(crossLink?.sources).toContainEqual(expect.objectContaining({
      id: 'nci_br_ca_pdq',
      url: 'https://www.cancer.gov/publications/pdq/information-summaries/genetics/brca-genes-hp-pdq',
    }));
    expect(summary?.coded_indicator_count).toBe(7);
    expect(summary?.matched_indicator_count).toBe(1);
  });

  it('keeps uncalled authored condition members in the denominator', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({
        rsid: 'rs-clinical-called',
        link_id: 'test:clinical:called',
        clinical_confirmation_required: true,
        clinical_semantics: {
          condition_label: 'Synthetic inherited condition',
          interpretation_class: 'clinically_actionable_variant',
          inheritance_model: 'autosomal_dominant',
          clinical_state: 'unknown',
        },
      }),
      marker({
        rsid: 'rs-clinical-uncalled',
        link_id: 'test:clinical:uncalled',
        user_genotype: '--',
        assertion_status: 'NoData',
        effect_count: null,
        clinical_confirmation_required: true,
        clinical_semantics: {
          condition_label: 'Synthetic inherited condition',
          interpretation_class: 'clinically_actionable_variant',
          inheritance_model: 'autosomal_dominant',
          clinical_state: 'unknown',
        },
      }),
    ])).find((item) => item.label === 'Synthetic inherited condition');

    expect(summary).toMatchObject({
      coded_indicator_count: 2,
      available_indicator_count: 2,
      callable_indicator_count: 1,
      matched_indicator_count: 1,
      relative_signal: 'moderate',
    });
  });

  it('does not invent a POTS result when no POTS model is defined', () => {
    expect(buildConditionEvidenceSummaries(report([marker({
      rsid: 'rs-pots-research',
      gene: 'POTS_RESEARCH',
    })]))).toEqual([]);
    expect(getConditionCoverageGaps()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'pots', status: 'emerging_research' }),
      expect.objectContaining({ id: 'hypermobile_eds', status: 'clinical' }),
      expect.objectContaining({ id: 'psychiatric_prs', status: 'research_limitations' }),
    ]));
  });

  it('does not count a called marker with no aligned effect allele as a matched indicator', () => {
    expect(buildConditionEvidenceSummaries(report([marker({
      rsid: 'rs2234693',
      effect_count: 0,
    })])).find((item) => item.id === 'pmdd_steroid_sensitivity')).toBeUndefined();
  });

  it('preserves zero and partial condition coverage for downstream review', () => {
    const coverage = buildConditionCoverageSummaries(report([marker({
      rsid: 'rs2234693',
    })]));
    const pmdd = coverage.find((item) => item.id === 'pmdd_steroid_sensitivity');
    const thyroid = coverage.find((item) => item.id === 'autoimmune_thyroid_context');

    expect(pmdd).toMatchObject({
      coded_indicator_count: 7,
      available_indicator_count: 1,
      callable_indicator_count: 1,
      matched_indicator_count: 1,
      missing_indicator_count: 6,
      status: 'partial',
    });
    expect(thyroid).toMatchObject({
      available_indicator_count: 0,
      callable_indicator_count: 0,
      missing_indicator_count: 3,
      status: 'not_observed',
    });
    expect(JSON.stringify(coverage)).not.toContain('SYNTHETIC_CALL');
  });

  it('distinguishes unavailable condition components from absent report components', () => {
    const coverage = buildConditionCoverageSummaries(report([marker({
      rsid: 'rs2234693',
      variant_type: 'hla_tag',
      assertion_status: 'NotEvaluated',
      callability_state: 'not_callable',
      interpretation_allowed: false,
      effect_count: null,
    })]));
    expect(coverage.find((item) => item.id === 'pmdd_steroid_sensitivity')).toMatchObject({
      available_indicator_count: 1,
      callable_indicator_count: 0,
      not_callable_indicator_count: 1,
      missing_indicator_count: 6,
      status: 'unavailable',
    });
  });

  it('does not relabel an unknown legacy callability state as not present', () => {
    const coverage = buildConditionCoverageSummaries(report([marker({
      rsid: 'rs2234693',
      assertion_status: 'Verified',
      callability_state: undefined,
      user_genotype: '--',
      normalized_genotype: '--',
      effect_count: null,
    })]));
    expect(coverage.find((item) => item.id === 'pmdd_steroid_sensitivity')).toMatchObject({
      available_indicator_count: 1,
      not_present_indicator_count: 0,
      unknown_indicator_count: 1,
      missing_indicator_count: 6,
      status: 'unavailable',
    });
  });
});
