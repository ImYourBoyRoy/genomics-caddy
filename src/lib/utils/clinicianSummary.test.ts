import { describe, expect, it } from 'vitest';
import type { EvaluatedMarker, GeneratedReport, GenomeSample, GenomeWideClinVarAssociation } from '../types/genomics';
import {
  buildClinicianSummary,
  clinicianAtAGlance,
  clinicianClinvarNote,
  clinicianClinvarOverflowText,
  clinicianPgxLimit,
  clinicianPriorityOverflowText,
  clinicianTestsFootnote,
  COUNSELOR_LAB_NOTE,
  counselorLabRequests,
  counselorOverflowText,
  needsLabHandoff,
  readableComponents,
  renderClinicianSummaryMarkdown,
  reportedContextRows,
} from './clinicianSummary';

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

describe('clinician summary copy counts', () => {
  const called = (genotype: string, count: number) =>
    marker({ rsid: 'rs-a', gene: 'G', effect_allele: 'A', normalized_genotype: genotype, user_genotype: genotype, effect_count: count });

  it('tells a carrier from someone with two copies, on screen text and in Markdown', () => {
    expect(summaryFor([called('AG', 1)]).priority[0].copies).toBe('1 copy of the A version');
    const two = summaryFor([called('AA', 2)]);
    expect(two.priority[0].copies).toBe('2 copies of the A version');
    expect(renderClinicianSummaryMarkdown(two).join('\n')).toContain('2 copies of the A version');
  });

  it('says so rather than guessing when the count cannot be determined', () => {
    expect(summaryFor([marker({ rsid: 'rs-b' })]).priority[0].copies).toBe('Copy count not determined');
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

describe('clinician summary effect size and actionability', () => {
  const evidence = [{
    measure: 'OR' as const,
    estimate: 11.45,
    ci_low: 6.79,
    ci_high: 19.29,
    contrast: 'two_copies_vs_none' as const,
    phenotype: 'First venous thromboembolism',
    source_pmid: '23900608',
    verification_status: 'primary_source_checked' as const,
  }];
  const actionability = { level: 'confirm_then_discuss' as const, basis: 'A moderate risk factor for a first venous clot, not a diagnosis' };

  it('carries the published effect size and actionability onto the row and into Markdown', () => {
    const summary = summaryFor([marker({ rsid: 'rs6025', gene: 'F5', effect_evidence: evidence, clinical_actionability: actionability })]);
    expect(summary.priority[0].effect).toContain('odds ratio 11.45');
    expect(summary.priority[0].effect).toContain('PMID 23900608');
    expect(summary.priority[0].actionability).toContain('Confirm with a clinical test, then discuss');
    const markdown = renderClinicianSummaryMarkdown(summary).join('\n');
    expect(markdown).toContain('Published effect size');
    expect(markdown).toContain('Clinical actionability');
  });

  it('leaves the effect and actionability columns out when no row has them, and never invents a value', () => {
    const summary = summaryFor([marker({ rsid: 'rs-plain', gene: 'PLAIN' })]);
    expect(summary.priority[0].effect).toBe('');
    expect(summary.priority[0].actionability).toBe('');
    const markdown = renderClinicianSummaryMarkdown(summary).join('\n');
    expect(markdown).not.toContain('Published effect size');
    expect(markdown).not.toContain('Clinical actionability');
  });

  it('keeps the first recorded effect when a marker repeats across packs', () => {
    const summary = summaryFor([
      marker({ rsid: 'rs6025', gene: 'F5', link_id: 'a:rs6025' }),
      marker({ rsid: 'rs6025', gene: 'F5', link_id: 'b:rs6025', effect_evidence: evidence }),
    ]);
    expect(summary.priority).toHaveLength(1);
    expect(summary.priority[0].effect).toContain('odds ratio 11.45');
  });
});

describe('clinician summary readability for real reports', () => {
  it('counts internal panel and guardrail identifiers instead of printing them', () => {
    expect(readableComponents(['rs3892097', 'PANEL_CYP2D6_DIPLOTYPE_CNV_HYBRID', 'GUARDRAIL_X', 'rs1065852']))
      .toBe('rs3892097, rs1065852; 2 panel-level components (structural variants, copy number or phasing)');
    expect(readableComponents(['PANEL_ONLY'])).toBe('1 panel-level component (structural variants, copy number or phasing)');
    expect(readableComponents([])).toBe('none');
  });

  it('caps a long component list and says how many it left out', () => {
    const ids = Array.from({ length: 9 }, (_, index) => `rs${index + 1}`);
    expect(readableComponents(ids)).toBe('rs1, rs2, rs3, rs4, rs5, rs6 (+3 more not listed here)');
  });

  it('shows only the actionability level on a summary row, not the full guideline text', () => {
    const summary = summaryFor([marker({
      rsid: 'rs4244285',
      gene: 'CYP2C19',
      clinical_actionability: { level: 'confirm_then_discuss', basis: 'CPIC guideline: a very long guideline title that belongs on the finding card, not in the summary table' },
    })]);
    expect(summary.priority[0].actionability).toBe('Confirm with a clinical test, then discuss');
    expect(summary.priority[0].actionability).not.toContain('CPIC');
  });
});


describe('genetic counselor handoff', () => {
  function reportWith(associations: GenomeWideClinVarAssociation[], extra: Record<string, unknown> = {}): GeneratedReport {
    return {
      generated_at: '2026-01-01T00:00:00.000Z',
      genomewide_clinvar: { associations, ...extra },
      sections: [],
    } as unknown as GeneratedReport;
  }

  it('asks for clinical-lab confirmation of every relevant variant and names the right test for the call type', () => {
    const summary = buildClinicianSummary({
      report: reportWith([
        clinvar({ rsid: 'rs-a', variation_id: '10', condition: 'Condition A' }),
      ]),
      sample,
      contextLines: [],
    });
    expect(summary.counselor.confirmations).toHaveLength(1);
    expect(summary.counselor.confirmations[0].callSource).toBe('Consumer DNA array genotype');
    expect(summary.counselor.confirmations[0].labRequest).toContain('Targeted confirmation of this exact variant');
    expect(summary.counselor.questions.length).toBeGreaterThan(3);
    const markdown = renderClinicianSummaryMarkdown(summary).join('\n');
    expect(markdown).toContain('Genetic counselor handoff: confirm with a clinical lab');
    expect(markdown).toContain('accredited clinical laboratory');
    expect(markdown).toContain('Questions to bring to the counselor');
  });

  it('keeps sequencing variants without an rsID apart and asks for deletion/duplication analysis for structural matches', () => {
    const summary = buildClinicianSummary({
      report: reportWith(
        [
          clinvar({ rsid: '', variation_id: '21', gene_symbol: 'SYNGAP1', condition: 'Syndrome one' }),
          clinvar({ rsid: '', variation_id: '22', gene_symbol: 'TSC2', condition: 'Syndrome two' }),
          clinvar({
            rsid: '',
            variation_id: '23',
            gene_symbol: 'NF1',
            condition: 'Deletion syndrome',
            origin_status: "Structural match: your file's deletion overlaps this ClinVar deletion by at least 90% in both directions.",
          }),
        ],
        { gene_screen: { source: 'sequencing', genes_screened: 0, genes_with_findings: 0, genes_not_testable: 0, entries: [] } },
      ),
      sample,
      contextLines: [],
    });
    // Without a variation-id identity all three would collapse into one rsID-less row.
    expect(summary.clinvar.map((row) => row.rsid).sort()).toEqual(['ClinVar 21', 'ClinVar 22', 'ClinVar 23']);
    const byGene = Object.fromEntries(summary.counselor.confirmations.map((row) => [row.gene, row]));
    expect(byGene.SYNGAP1.callSource).toBe('Sequencing file (exome or genome VCF) call');
    expect(byGene.SYNGAP1.labRequest).toContain('whole gene');
    expect(byGene.NF1.callSource).toContain('Deletion or duplication');
    expect(byGene.NF1.labRequest).toContain('Deletion/duplication analysis');
  });

  it('carries what a ClinVar update changed into the handoff, and stays out of the way when there is nothing to say', () => {
    const changed = buildClinicianSummary({
      report: reportWith([], {
        changes: {
          compared_with: '2026-01-05',
          reclassified: [{ variation_id: '1', gene: 'SYNGAP1', condition: 'syndrome', before: 'Uncertain significance', after: 'Likely pathogenic' }],
          new_findings: [],
          no_longer_listed: [],
        },
      }),
      sample,
      contextLines: [],
    });
    const markdown = renderClinicianSummaryMarkdown(changed).join('\n');
    expect(markdown).toContain('What changed');
    expect(markdown).toContain('Uncertain significance → Likely pathogenic (more concerning)');
    expect(markdown).toContain('reflects ClinVar, not your DNA');
    // No ClinVar row to confirm, but a changed finding still goes to a clinical lab.
    expect(changed.clinvar).toEqual([]);
    expect(needsLabHandoff(changed.counselor)).toBe(true);
    expect(markdown).toContain(COUNSELOR_LAB_NOTE);

    const quiet = buildClinicianSummary({ report: reportWith([]), sample, contextLines: [] });
    expect(renderClinicianSummaryMarkdown(quiet).join('\n')).not.toContain('Genetic counselor handoff');
  });
});

describe('clinician summary call type', () => {
  function build(extra: Record<string, unknown>, associations: GenomeWideClinVarAssociation[] = [clinvar({ rsid: 'rs-a' })]) {
    const report = {
      generated_at: '2026-01-01T00:00:00.000Z',
      genomewide_clinvar: { associations },
      sections: [],
      ...extra,
    } as unknown as GeneratedReport;
    return buildClinicianSummary({ report, sample, contextLines: [] });
  }

  it('never calls a sequencing file a consumer array, also when the gene screen did not run', () => {
    const provenance = { liftover_mapped_rows: 0, liftover_unmapped_rows: 0, diagnostics: { vendor: 'Synthetic', format: 'VCF' } };
    for (const extra of [{ source_capability: { data_kind: 'vcf' } }, { import_provenance: provenance }]) {
      const summary = build(extra);
      expect(summary.callType).toBe('sequencing');
      expect(summary.counselor.confirmations[0].callSource).toBe('Sequencing file (exome or genome VCF) call');
      const wording = [...summary.readingGuide, clinicianClinvarNote(summary), clinicianPgxLimit(summary)].join(' ');
      expect(wording).not.toMatch(/consumer.array|array call/i);
      expect(wording).toContain('sequencing');
    }
  });

  it('keeps the array wording for an array file', () => {
    const summary = build({ source_capability: { data_kind: 'consumer_array' } });
    expect(summary.callType).toBe('array');
    expect(summary.readingGuide[0]).toContain('consumer-array call');
    expect(clinicianClinvarNote(summary)).toContain('consumer array');
    expect(clinicianPgxLimit(summary)).toContain('An array call');
  });

  it('groups the lab requests by type of call and names every variant, including those past the table cap', () => {
    const associations = Array.from({ length: 14 }, (_, index) =>
      clinvar({ rsid: `rs-${index}`, variation_id: String(index), gene_symbol: `GENE${index}` }));
    const summary = build({}, associations);
    const requests = counselorLabRequests(summary.counselor);

    expect(summary.clinvar).toHaveLength(5);
    expect(requests).toHaveLength(1);
    expect(requests[0].findings).toHaveLength(12);
    expect(new Set(requests[0].findings).size).toBe(12);
    expect(requests[0].findings).toContain('GENE0 rs-0');
    expect(counselorOverflowText(summary.counselor)).toBe('2 more variants are not listed here.');
  });
});

describe('clinician summary as the printed sheet reads it', () => {
  it('carries the suggested confirmation and claim limit onto a review-first row', () => {
    const summary = summaryFor([marker({
      rsid: 'rs1801133',
      gene: 'MTHFR',
      clinical_confirmation_required: true,
      confirm_with: ['Serum homocysteine'],
      do_not_claim: ['This is not a diagnosis.'],
    })]);

    expect(summary.priority[0]).toMatchObject({
      gene: 'MTHFR',
      rsid: 'rs1801133',
      confirmation: 'Serum homocysteine',
      limit: 'This is not a diagnosis.',
    });
  });

  it('reports only the context the person entered', () => {
    expect(reportedContextRows([
      '- Medications (self-reported): None recorded',
      '- Symptoms and timing (self-reported): Synthetic symptom',
    ])).toEqual([{ label: 'Symptoms and timing (self-reported)', value: 'Synthetic symptom' }]);
  });

  it('says what a capped table left out without naming a file that does not exist', () => {
    const summary = { ...summaryFor([marker({})]), priorityOverflow: 2, clinvarOverflow: 1, testsOverflow: 3 };
    const notes = [clinicianPriorityOverflowText(summary), clinicianClinvarOverflowText(summary), clinicianTestsFootnote(summary)];

    expect(notes[0]).toContain('2 more flagged findings are not shown');
    expect(notes[1]).toContain('1 more ClinVar variant is not shown');
    expect(notes[2]).toContain('3 more follow-up items are not shown');
    expect(notes.join(' ')).not.toContain('handoff');
  });
});
