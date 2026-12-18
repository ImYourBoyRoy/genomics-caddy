import { describe, expect, it } from 'vitest';
import type { EvaluatedMarker, GeneratedReport, GeneticCombinationModel } from '../types/genomics';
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

const apoeModel: GeneticCombinationModel = {
  id: 'apoe_common_diplotype_v1',
  model_type: 'haplotype_diplotype',
  reportability: 'reportable_population_association',
  label: 'Common APOE ε2/ε3/ε4 diplotype',
  members: [
    { rsid: 'rs429358', gene: 'APOE', effect_allele: 'C' },
    { rsid: 'rs7412', gene: 'APOE', effect_allele: 'T' },
  ],
  haplotypes: [
    { id: 'e2', label: 'ε2', effect_allele_copies: { rs429358: 0, rs7412: 1 } },
    { id: 'e3', label: 'ε3', effect_allele_copies: { rs429358: 0, rs7412: 0 } },
    { id: 'e4', label: 'ε4', effect_allele_copies: { rs429358: 1, rs7412: 0 } },
  ],
  associations: [{
    id: 'apoe_e4_late_onset_alzheimer_association',
    condition: 'Late-onset Alzheimer disease susceptibility',
    haplotype_id: 'e4',
    minimum_haplotype_copies: 1,
    direction: 'higher_population_association',
    summary: 'A population association; no individual probability is calculated.',
    effect_evidence: [
      {
        measure: 'OR',
        estimate: 3.2,
        ci_low: 2.8,
        ci_high: 3.8,
        phenotype: 'Alzheimer disease',
        comparison: 'APOE ε3/ε4 compared with ε3/ε3',
        population: 'Caucasian participants in the 1997 meta-analysis',
        covariate_adjustment: 'Adjusted for age and study',
        haplotype_ids: ['e3', 'e4'],
        source_pmid: '9343467',
        source_doi: '10.1001/jama.1997.03550160069041',
        verification_status: 'primary_source_checked',
      },
      {
        measure: 'OR',
        estimate: 14.9,
        ci_low: 10.8,
        ci_high: 20.6,
        phenotype: 'Alzheimer disease',
        comparison: 'APOE ε4/ε4 compared with ε3/ε3',
        population: 'Caucasian participants in the 1997 meta-analysis',
        covariate_adjustment: 'Adjusted for age and study',
        haplotype_ids: ['e4', 'e4'],
        source_pmid: '9343467',
        source_doi: '10.1001/jama.1997.03550160069041',
        verification_status: 'primary_source_checked',
      },
    ],
  }],
  clinical_route: 'Clinical APOE genotyping and counseling are needed before acting.',
  limitations: ['A consumer array result is not a diagnosis.'],
  sources: [{
    name: '1997 APOE meta-analysis (test fixture)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/9343467/',
    evidence_type: 'Synthetic test citation',
  }],
};

const f5F2Model: GeneticCombinationModel = {
  id: 'f5_f2_double_heterozygous_vte_pattern_v1',
  model_type: 'multi_variant_pattern',
  reportability: 'reportable_population_association',
  label: 'F5 and F2 double-heterozygous VTE pattern',
  members: [
    { rsid: 'rs6025', gene: 'F5', effect_allele: 'A' },
    { rsid: 'rs1799963', gene: 'F2', effect_allele: 'A' },
  ],
  genotype_patterns: [{
    id: 'double_heterozygous',
    label: 'F5/F2 double heterozygous',
    effect_allele_copies: { rs6025: 1, rs1799963: 1 },
  }],
  associations: [{
    id: 'f5_f2_double_heterozygous_vte_association',
    condition: 'Venous thromboembolism susceptibility context',
    pattern_id: 'double_heterozygous',
    direction: 'higher_population_association',
    summary: 'Two-variant population association; no individual probability is calculated.',
    effect_evidence: [{
      measure: 'OR',
      estimate: 5.24,
      ci_low: 4.01,
      ci_high: 6.84,
      phenotype: 'Venous thromboembolism (VTE)',
      comparison: 'Participants with neither variant',
      population: 'FinnGen and UK Biobank combined analyses',
      covariate_adjustment: 'Adjusted for age, sex, and ancestry',
      pattern_id: 'double_heterozygous',
      source_pmid: '38498041',
      source_doi: '10.1182/blood.2023023326',
      verification_status: 'primary_source_checked',
    }],
  }],
  clinical_route: 'Confirm both variants clinically and review personal and family clot history with a clinician.',
  limitations: ['A consumer array pattern is not a diagnosis or absolute-risk estimate.'],
  sources: [{
    name: 'Synthetic source for model tests',
    url: 'https://example.test/f5-f2',
    evidence_type: 'Synthetic test citation',
  }],
};

describe('condition-level evidence aggregation', () => {
  it('resolves a complete two-locus haplotype and labels the disease link as population context', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({
        rsid: 'rs429358', gene: 'APOE', effect_allele: 'C', effect_count: 1,
        user_genotype: 'CT', normalized_genotype: 'CT', orientation_state: 'verified', genetic_models: [apoeModel],
      }),
      marker({
        rsid: 'rs7412', gene: 'APOE', effect_allele: 'T', effect_count: 0,
        user_genotype: 'CC', normalized_genotype: 'CC', orientation_state: 'verified',
      }),
    ])).find((item) => item.id === 'apoe_e4_late_onset_alzheimer_association');

    expect(summary).toMatchObject({
      label: 'Late-onset Alzheimer disease susceptibility',
      relative_signal: 'insufficient',
      relative_signal_label: 'No individualized risk estimate',
      rsids: ['rs429358', 'rs7412'],
      matched_indicator_count: 2,
      genetic_combination: {
        model_id: 'apoe_common_diplotype_v1',
        model_type: 'haplotype_diplotype',
        matched_pattern_label: 'ε3/ε4',
        matched_component_labels: ['ε3', 'ε4'],
        locus_count: 2,
        sources: [expect.objectContaining({ name: '1997 APOE meta-analysis (test fixture)' })],
        effect_evidence: [expect.objectContaining({
          estimate: 3.2,
          ci_low: 2.8,
          ci_high: 3.8,
          haplotype_ids: ['e3', 'e4'],
        })],
      },
    });
    expect(summary?.plain_meaning).toContain('population association');
    expect(summary?.plain_meaning).toContain('no individual probability');
  });

  it('selects the APOE estimate for the exact matched diplotype', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({
        rsid: 'rs429358', gene: 'APOE', effect_allele: 'C', effect_count: 2,
        user_genotype: 'CC', normalized_genotype: 'CC', orientation_state: 'verified', genetic_models: [apoeModel],
      }),
      marker({
        rsid: 'rs7412', gene: 'APOE', effect_allele: 'T', effect_count: 0,
        user_genotype: 'CC', normalized_genotype: 'CC', orientation_state: 'verified',
      }),
    ])).find((item) => item.id === 'apoe_e4_late_onset_alzheimer_association');

    expect(summary?.genetic_combination?.matched_pattern_label).toBe('ε4/ε4');
    expect(summary?.genetic_combination?.effect_evidence).toEqual([
      expect.objectContaining({ estimate: 14.9, haplotype_ids: ['e4', 'e4'] }),
    ]);
  });

  it('matches a sourced cross-gene disease pattern only when both exact genotypes agree', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({
        rsid: 'rs6025', gene: 'F5', effect_allele: 'A', effect_count: 1,
        user_genotype: 'CT', normalized_genotype: 'CT', orientation_state: 'verified', genetic_models: [f5F2Model],
      }),
      marker({
        rsid: 'rs1799963', gene: 'F2', effect_allele: 'A', effect_count: 1,
        user_genotype: 'GA', normalized_genotype: 'GA', orientation_state: 'verified',
      }),
    ])).find((item) => item.id === 'f5_f2_double_heterozygous_vte_association');

    expect(summary).toMatchObject({
      label: 'Venous thromboembolism susceptibility context',
      relative_signal: 'insufficient',
      genes: ['F5', 'F2'],
      rsids: ['rs6025', 'rs1799963'],
      genetic_combination: {
        model_type: 'multi_variant_pattern',
        matched_pattern_label: 'F5/F2 double heterozygous',
        locus_count: 2,
        effect_evidence: [expect.objectContaining({
          measure: 'OR',
          estimate: 5.24,
          ci_low: 4.01,
          ci_high: 6.84,
          source_pmid: '38498041',
        })],
      },
    });
    expect(summary?.plain_meaning).toContain('no individual probability');
  });

  it('does not promote a different dosage pattern to the double-heterozygous model', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({
        rsid: 'rs6025', gene: 'F5', effect_allele: 'A', effect_count: 2,
        user_genotype: 'TT', normalized_genotype: 'TT', orientation_state: 'verified', genetic_models: [f5F2Model],
      }),
      marker({
        rsid: 'rs1799963', gene: 'F2', effect_allele: 'A', effect_count: 1,
        user_genotype: 'GA', normalized_genotype: 'GA', orientation_state: 'verified',
      }),
    ]));

    expect(summary.some((item) => item.id === 'f5_f2_double_heterozygous_vte_association')).toBe(false);
  });

  it('does not evaluate a multi-locus model when a member lacks verified orientation', () => {
    const summary = buildConditionEvidenceSummaries(report([
      marker({
        rsid: 'rs6025', gene: 'F5', effect_allele: 'A', effect_count: 1,
        user_genotype: 'CT', normalized_genotype: 'CT', orientation_state: 'verified', genetic_models: [f5F2Model],
      }),
      marker({
        rsid: 'rs1799963', gene: 'F2', effect_allele: 'A', effect_count: 1,
        user_genotype: 'GA', normalized_genotype: 'GA',
      }),
    ]));

    expect(summary.some((item) => item.id === 'f5_f2_double_heterozygous_vte_association')).toBe(false);
  });

  it('keeps research-only combination models out of the personalized condition summary', () => {
    const researchOnlyModel: GeneticCombinationModel = { ...f5F2Model, reportability: 'research_only' };
    const summary = buildConditionEvidenceSummaries(report([
      marker({
        rsid: 'rs6025', gene: 'F5', effect_allele: 'A', effect_count: 1,
        user_genotype: 'CT', normalized_genotype: 'CT', orientation_state: 'verified', genetic_models: [researchOnlyModel],
      }),
      marker({
        rsid: 'rs1799963', gene: 'F2', effect_allele: 'A', effect_count: 1,
        user_genotype: 'GA', normalized_genotype: 'GA', orientation_state: 'verified',
      }),
    ]));

    expect(summary.some((item) => item.id === 'f5_f2_double_heterozygous_vte_association')).toBe(false);
  });

  it('fails closed when a required combination call is missing or not orientation verified', () => {
    const first = marker({
      rsid: 'rs429358', gene: 'APOE', effect_allele: 'C', effect_count: 1,
      user_genotype: 'CT', normalized_genotype: 'CT', genetic_models: [apoeModel],
    });
    const absentSecond = marker({
      rsid: 'rs7412', gene: 'APOE', effect_allele: 'T', effect_count: null,
      user_genotype: '--', normalized_genotype: null, assertion_status: 'NoData', interpretation_allowed: false,
    });
    const blockedSecond = marker({
      rsid: 'rs7412', gene: 'APOE', effect_allele: 'T', effect_count: 0,
      user_genotype: 'CC', normalized_genotype: 'CC', assertion_status: 'UnverifiedOrientation',
      orientation_state: 'unverified', interpretation_allowed: false,
    });

    expect(buildConditionEvidenceSummaries(report([first, absentSecond]))
      .some((item) => item.id === 'apoe_e4_late_onset_alzheimer_association')).toBe(false);
    expect(buildConditionEvidenceSummaries(report([first, blockedSecond]))
      .some((item) => item.id === 'apoe_e4_late_onset_alzheimer_association')).toBe(false);
  });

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

  it('never turns research-locus overlap into a personalized condition signal', () => {
    const bpdIds = [
      'rs2143288', 'rs9970854', 'rs12466671', 'rs6549383', 'rs2135029', 'rs4727799',
      'rs10953781', 'rs73581580', 'rs7304862', 'rs7210027', 'rs5944622',
    ];
    const twoOfEleven = bpdIds.slice(0, 2).map((rsid) => marker({
      rsid,
      evidence_tier: 'D_research_only',
      effect_direction: 'context_dependent',
    }));
    const eightOfEleven = bpdIds.slice(0, 8).map((rsid) => marker({
      rsid,
      evidence_tier: 'D_research_only',
      effect_direction: 'context_dependent',
    }));
    const pmddIds = ['rs2234693', 'rs9340799', 'rs4986938', 'rs1256049', 'rs1042838', 'rs10895068'];
    const bipolarIds = ['rs1006737', 'rs10994336'];

    for (const findings of [
      twoOfEleven,
      eightOfEleven,
      pmddIds.map((rsid) => marker({ rsid })),
      bipolarIds.map((rsid) => marker({ rsid })),
    ]) {
      expect(buildConditionEvidenceSummaries(report(findings)).every((item) => item.signal_type !== 'research_context'))
        .toBe(true);
    }
    expect(buildConditionEvidenceSummaries(report(twoOfEleven)).some((item) => item.id === 'bpd_symptom_research_context'))
      .toBe(false);
    expect(buildConditionEvidenceSummaries(report(eightOfEleven)).some((item) => item.id === 'bpd_symptom_research_context'))
      .toBe(false);
  });

  it('does not connect common connective-tissue markers to EDS', () => {
    const reportWithMarker = report([marker({ rsid: 'rs1800012', gene: 'COL1A1' })]);
    expect(buildConditionEvidenceSummaries(reportWithMarker)
      .some((item) => item.id === 'eds_spectrum_connective_tissue')).toBe(false);
    expect(buildConditionCoverageSummaries(reportWithMarker)
      .some((item) => item.id === 'eds_spectrum_connective_tissue')).toBe(false);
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
      relative_signal: 'insufficient',
      relative_signal_label: 'No individualized risk estimate',
      clinical_states: ['unknown'],
      inheritance_models: ['autosomal_dominant'],
    });
    expect(summary?.plain_meaning).toBe('The app cannot say which way this result points or which health outcome it relates to.');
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

    expect(summary?.label).toBe('Inherited breast and ovarian cancer genes (BRCA1, BRCA2, PALB2): clinical test route');
    expect(crossLink?.related_condition_ids).toContain('prostate_cancer_susceptibility_context');
    expect(crossLink?.related_condition_labels).toContain('Prostate cancer: DNA hints, not a risk score');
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
      relative_signal: 'insufficient',
      relative_signal_label: 'No individualized risk estimate',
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
    const thyroid = coverage.find((item) => item.id === 'autoimmune_thyroid_context');

    expect(coverage.some((item) => item.id === 'pmdd_steroid_sensitivity')).toBe(false);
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
    expect(coverage.some((item) => item.id === 'pmdd_steroid_sensitivity')).toBe(false);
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
    expect(coverage.some((item) => item.id === 'pmdd_steroid_sensitivity')).toBe(false);
  });
});
