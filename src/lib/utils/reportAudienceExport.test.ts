import { describe, expect, it } from 'vitest';
import type { EvaluatedMarker, GeneratedReport, GeneticCombinationModel, GenomeSample } from '../types/genomics';
import {
  buildReportAudienceMarkdown,
  reportAudienceFilename,
  reportExportPrivacyWarning,
} from './reportAudienceExport';
import type { PersonalSafetyContext } from './personalSafetyContext';
import { reportReferenceId } from './reportReferences';
import { GENOTYPE_LOOKING, SYNTHETIC_DISCLAIMER, syntheticReportSummary } from './rankedSummaryTestFixture';

function marker(overrides: Partial<EvaluatedMarker> = {}): EvaluatedMarker {
  return {
    link_id: 'test:marker',
    rsid: 'rs123',
    gene: 'TEST1',
    variant_name: 'Example pathway marker',
    chromosome: '1',
    position: null,
    user_genotype: 'SYNTHETIC_CALL',
    normalized_genotype: 'SYNTHETIC_CALL',
    effect_allele: 'SYNTHETIC_ALLELE',
    effect_count: 2,
    impact: 'Technical impact text',
    evidence_tier: 'B_replicated_common_marker',
    interpretation: 'Clinical interpretation text that should be separated by audience.',
    effect_direction: 'context_dependent',
    severity_class: 'context_dependent',
    assertion_status: 'Verified',
    interpretation_allowed: true,
    sources: [
      {
        name: 'Example source',
        url: 'https://example.test/source',
        accessed: '2026-08-26',
        evidence_type: 'Research context',
      },
    ],
    db_enriched_sources: [
      {
        source_type: 'EvidenceLibrary',
        citation: 'Example citation',
        details: 'Catalog evidence',
        url: 'https://example.test/source',
      },
    ],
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

const f5F2Model: GeneticCombinationModel = {
  id: 'f5_f2_double_heterozygous_vte_v1',
  model_type: 'multi_variant_pattern',
  reportability: 'reportable_population_association',
  label: 'F5 Factor V Leiden and F2 prothrombin double-heterozygous pattern',
  members: [
    { rsid: 'rs6025', gene: 'F5', effect_allele: 'A' },
    { rsid: 'rs1799963', gene: 'F2', effect_allele: 'A' },
  ],
  genotype_patterns: [{
    id: 'double_heterozygous',
    label: 'One Factor V Leiden copy and one prothrombin G20210A copy',
    effect_allele_copies: { rs6025: 1, rs1799963: 1 },
  }],
  associations: [{
    id: 'f5_f2_double_heterozygous_vte_association',
    condition: 'Venous thromboembolism (VTE) susceptibility context',
    pattern_id: 'double_heterozygous',
    direction: 'higher_population_association',
    summary: 'This is a cohort association, not an individual probability.',
    effect_evidence: [{
      measure: 'OR',
      estimate: 5.24,
      ci_low: 4.01,
      ci_high: 6.84,
      phenotype: 'Venous thromboembolism (VTE)',
      comparison: 'Participants with neither variant',
      population: 'FinnGen and UK Biobank combined analyses (937,939 participants)',
      covariate_adjustment: 'Adjusted for age, sex, and ancestry',
      pattern_id: 'double_heterozygous',
      source_pmid: '38498041',
      source_doi: '10.1182/blood.2023023326',
      verification_status: 'primary_source_checked',
    }],
  }],
  clinical_route: 'Confirm both calls clinically and discuss personal context with a clinician.',
  limitations: ['An odds ratio from a cohort is not a personal probability.'],
  sources: [{
    name: '2024 FinnGen and UK Biobank Factor V Leiden/prothrombin study',
    url: 'https://pubmed.ncbi.nlm.nih.gov/38498041/',
    evidence_type: 'Peer-reviewed primary study',
  }],
};

describe('audience-specific report exports', () => {
  it('keeps personal exports plain-language and free of raw or medical fallback text', () => {
    const femaleSample = { ...sample, genetic_sex: 'Female-like (XX chromosome pattern; no Y calls observed)' };
    const output = buildReportAudienceMarkdown({
      audience: 'personal',
      report: report([marker()]),
      sample: femaleSample,
    });

    expect(output).toContain('# Personal Simple Genomics Report');
    expect(output).toContain('- Sex (DNA): Female');
    // A context-dependent result is one line under its area, not a full card.
    expect(output).toContain('### Other results, by area');
    expect(output).toMatch(/^- \*\*Effect direction unavailable \(TEST1\)\*\* — The app cannot say which way this result points or which health outcome it relates to\./m);
    expect(output).not.toContain('What this might mean:');
    expect(output).not.toContain('SYNTHETIC_CALL');
    expect(output).not.toContain('Technical impact text');
    expect(output).not.toContain('Clinical interpretation text');
    expect(output).toContain(reportExportPrivacyWarning);
  });

  it('includes structured technical data and deduplicates shared references for clinician handoff', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'clinician',
      report: report([marker({ severity_class: 'high_risk' }), marker({ severity_class: 'high_risk', link_id: 'test:marker-2', rsid: 'rs456' })]),
      sample,
      includeRawGenotypes: false,
    });

    expect(output).toContain('# Clinician Handoff');
    expect(output).toContain('TEST1 — rs123');
    expect(output).toContain('Raw genotype call: SYNTHETIC_CALL');
    expect(output).toContain('Technical interpretation: Clinical interpretation text');
    expect(output).toContain('Interpretation class: Research context');
    // Fields equal to the document defaults are stated once, then omitted per finding.
    expect(output).toContain('### Defaults for the findings below');
    expect(output).toContain('Inheritance model: Not established');
    expect(output).toContain('Not determined from this DNA result');
    expect(output).toContain('orientation check not required');
    expect(output).not.toMatch(/^- Clinical state:/m);
    expect(output).not.toMatch(/^- Orientation:/m);
    const referenceId = reportReferenceId(marker().sources[0]);
    expect(output.match(new RegExp(`- \\*\\*${referenceId}\\*\\* —`, 'g'))).toHaveLength(1);
    expect(output.match(/- \*\*REF-[A-F0-9]{8}\*\* —/g)).toHaveLength(1);
  });

  it('adds source-scoped full-genome disease associations to a handoff without allele strings', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'clinician',
      report: {
        ...report([]),
        genomewide_clinvar: {
          local_index_ready: true,
          genotypes_scanned: 600_000,
          exact_variant_count: 1,
          association_count: 1,
          omitted_association_count: 0,
          allele_orientation: 'Forward strand',
          source_asset_ids: ['clinvar_variant_summary', 'clinvar_submission_summary'],
          associations: [{
            association_is: 'variant_condition_summary',
            association_scope: 'variant',
            condition: 'Synthetic condition',
            rsid: 'rs-condition',
            variation_id: '123',
            scv_accession: 'SCV000000001.1',
            clinical_significance: 'Likely pathogenic',
            variant_summary_clinical_significance: 'Likely pathogenic',
            review_status: 'criteria provided, single submitter',
            allele_match: 'matched',
            origin_status: 'Origin not specified',
            variant_summary_conflict: false,
            source_url: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=SCV000000001.1',
            alt_allele_copies: 1,
            plausibility: 'plausible',
            allele_frequency: 0.02,
            inheritance: ['Autosomal recessive'],
            relevance: 'carrier',
          }],
        },
      },
      sample,
      includeRawGenotypes: false,
    });

    expect(output).toContain('ClinVar condition records matched to DNA markers');
    expect(output).toContain('Synthetic condition');
    expect(output).toContain('- Relevance: One-copy carrier pattern');
    expect(output).toContain('- Copies: 1 copy at this marker; inheritance: Autosomal recessive');
    expect(output).toContain('not diagnoses');
    expect(output).toContain('Origin not specified');
    expect(output).not.toContain('A/G');
  });

  describe('ClinVar call credibility', () => {
    const withAssociations = (items: Array<Record<string, unknown>>) => ({
      ...report([]),
      genomewide_clinvar: {
        local_index_ready: true,
        genotypes_scanned: 100,
        exact_variant_count: items.length,
        association_count: items.length,
        omitted_association_count: 0,
        allele_orientation: 'Forward strand',
        source_asset_ids: ['clinvar_variant_summary'],
        associations: items.map((item, index) => ({
          association_is: 'variant_condition_summary',
          association_scope: 'variant',
          condition: `Condition ${index}`,
          rsid: `rs-credibility-${index}`,
          variation_id: String(100 + index),
          scv_accession: `SCV00000000${index}.1`,
          clinical_significance: 'Pathogenic',
          variant_summary_clinical_significance: 'Pathogenic',
          review_status: 'criteria provided, single submitter',
          allele_match: 'matched',
          origin_status: 'Origin not specified',
          variant_summary_conflict: false,
          source_url: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=x',
          alt_allele_copies: 2,
          inheritance: ['Autosomal recessive'],
          relevance: 'unclear',
          ...item,
        })),
      },
    }) as unknown as GeneratedReport;

    it('lists only credible records for a layperson and says how many were set aside', () => {
      const output = buildReportAudienceMarkdown({
        audience: 'personal',
        report: withAssociations([
          { condition: 'Credible condition', plausibility: 'plausible' },
          { condition: 'Implausible condition', plausibility: 'implausible_homozygous_rare' },
          { condition: 'Unchecked condition' },
        ]),
        sample,
      });

      expect(output).toContain('**Credible condition**');
      expect(output).not.toContain('Implausible condition');
      expect(output).not.toContain('Unchecked condition');
      expect(output).toContain('2 records were set aside because the call is implausible');
    });

    it('keeps every record in the technical exports with a plain credibility note', () => {
      const output = buildReportAudienceMarkdown({
        audience: 'clinician',
        report: withAssociations([
          { condition: 'Implausible condition', plausibility: 'implausible_homozygous_rare' },
          { condition: 'Credible condition', plausibility: 'plausible' },
        ]),
        sample,
      });

      expect(output).toContain('Implausible condition');
      expect(output).toContain('Credible condition');
      expect(output).toContain('- Call credibility: Two copies of a very rare variant is unusual.');
    });
  });

  it('enumerates incomplete PGx components in technical handoffs', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'clinician',
      report: report([marker({
        rsid: 'rs4244285',
        gene: 'CYP2C19',
        variant_name: 'CYP2C19*2 component',
      })]),
      sample,
    });

    expect(output).toContain('## PGx component coverage');
    expect(output).toContain('Coverage status: incomplete');
    expect(output).toContain('Phenotype or dose from this export: not allowed');
    expect(output).toContain('Complete CYP2C19 diplotype or phenotype');
    expect(output).not.toContain('## PRS readiness');
  });

  it('does not present a called but non-evaluated assertion as benign', () => {
    const nonEvaluated = marker({
      effect_count: null,
      severity_class: 'not_evaluated',
      assertion_status: 'NotEvaluated',
      interpretation_allowed: false,
    });
    const personal = buildReportAudienceMarkdown({
      audience: 'personal',
      report: report([nonEvaluated]),
      sample,
    });
    const clinician = buildReportAudienceMarkdown({
      audience: 'clinician',
      report: report([nonEvaluated]),
      sample,
    });

    // Unscored rows are counted once, never printed as findings with filler text.
    expect(personal).toContain('1 check could not be scored from this file type. That is not a negative result.');
    expect(personal).not.toContain('Normal / Benign');
    expect(personal).not.toContain('SYNTHETIC_CALL');
    expect(personal).not.toContain('### 1.');
    expect(clinician).toContain('### Not evaluated');
    expect(clinician).toContain('1 marker was not scored. It is not a negative or benign result.');
    expect(clinician).toContain('No matchable allele rule for this marker: 1');
    expect(clinician).not.toContain('Assertion key:');
    expect(clinician).not.toContain('### 1.');

    const ai = buildReportAudienceMarkdown({
      audience: 'ai',
      report: report([nonEvaluated]),
      sample,
    });
    expect(ai).toContain('### Not evaluated');
    // The AI export lists the marker IDs so a model can answer "was this scored?".
    expect(ai).toContain('No matchable allele rule for this marker: 1 — rs123');
    expect(ai).not.toContain('### 1.');
  });

  it('keeps assertion keys on notable findings in the AI export only', () => {
    const notable = [marker({ severity_class: 'high_risk' })];
    const ai = buildReportAudienceMarkdown({ audience: 'ai', report: report(notable), sample });
    const clinician = buildReportAudienceMarkdown({ audience: 'clinician', report: report(notable), sample });
    expect(ai).toContain('Assertion key: {');
    expect(clinician).not.toContain('Assertion key:');
  });

  it('prints a published effect size with its exact outcome in clinician and AI cards, and nothing when none is recorded', () => {
    const withEvidence = marker({
      severity_class: 'high_risk',
      effect_evidence: [{
        measure: 'OR',
        estimate: 4.57,
        ci_low: 2.35,
        ci_high: 8.89,
        contrast: 'two_copies_vs_none',
        phenotype: 'Rheumatoid-factor-positive rheumatoid arthritis',
        source_pmid: '15674368',
        verification_status: 'primary_source_checked',
      }],
    });
    const clinician = buildReportAudienceMarkdown({ audience: 'clinician', report: report([withEvidence]), sample });
    expect(clinician).toContain('Published effect size: odds ratio 4.57 (95% CI 2.35-8.89), two copies vs none: Rheumatoid-factor-positive rheumatoid arthritis (PMID 15674368)');
    const without = buildReportAudienceMarkdown({ audience: 'clinician', report: report([marker({ severity_class: 'high_risk' })]), sample });
    expect(without).not.toContain('Published effect size');
    const personal = buildReportAudienceMarkdown({ audience: 'personal', report: report([withEvidence]), sample });
    expect(personal).not.toContain('PMID');
  });

  it('names the marker-pack bundle behind a report and flags packs that differ from the app', () => {
    const base = report([marker({ severity_class: 'high_risk' })]);
    const matching = { ...base, pack_bundle: { schema_version: 1, bundle_id: 'f0e6fdce849a7846', app_bundle_id: 'f0e6fdce849a7846', status: 'matches_app' as const, pack_count: 24 } };
    const differing = { ...base, pack_bundle: { schema_version: 1, bundle_id: '1111111111111111', app_bundle_id: 'f0e6fdce849a7846', status: 'differs_from_app' as const, pack_count: 24, differing_packs: ['core.json', 'pgx.json'] } };
    expect(buildReportAudienceMarkdown({ audience: 'clinician', report: matching, sample })).toContain("- Marker packs: f0e6fdce849a7846 (this app's built-in set)");
    const stale = buildReportAudienceMarkdown({ audience: 'ai', report: differing, sample });
    expect(stale).toContain('differs from this app');
    expect(stale).toContain('core.json, pgx.json');
    // The personal report stays quiet unless the packs differ, and then says so in plain words.
    expect(buildReportAudienceMarkdown({ audience: 'personal', report: matching, sample })).not.toContain('Marker packs');
    expect(buildReportAudienceMarkdown({ audience: 'personal', report: differing, sample })).toContain('may not match a fresh install');
    expect(buildReportAudienceMarkdown({ audience: 'clinician', report: base, sample })).not.toContain('Marker packs');
    // A user pack that holds markers is named but does not make the built-in set look edited.
    const withUserPack = { ...base, pack_bundle: { ...matching.pack_bundle, bundle_id: '2222222222222222', user_packs: ['research_found'] } };
    const userLine = buildReportAudienceMarkdown({ audience: 'ai', report: withUserPack, sample });
    expect(userLine).toContain("(this app's built-in set, plus user packs: research_found)");
    expect(userLine).not.toContain('differs from this app');
    expect(buildReportAudienceMarkdown({ audience: 'personal', report: withUserPack, sample })).not.toContain('Marker packs');
  });

  it('includes explicit evidence-boundary instructions in AI Review exports', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'ai',
      report: report([marker({ severity_class: 'high_risk' })]),
      sample,
      includeRawGenotypes: false,
    });

    expect(output).toContain('# AI Review');
    expect(output).toContain('Do not assign disease probabilities or convert marker counts into a diagnosis');
    expect(output).toContain('a validated clinical result may establish a finding');
    expect(output).toContain('Raw genotype call: SYNTHETIC_CALL');
    expect(output).toContain(`Reference IDs: ${reportReferenceId(marker().sources[0])}`);
  });

  it('includes DNA-linked allergy context without a generic exposure checklist', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'personal',
      report: report([marker({ rsid: 'rs20541', gene: 'IL13' })]),
      sample,
    });

    expect(output).toContain('## Allergy & sensitivity map');
    expect(output).toContain('Atopy & IgE tendency');
    expect(output).toContain('Examples: seasonal or year-round rhinitis');
    expect(output).toContain('What it points toward: This group gathers matched variants studied');
    expect(output).toContain('Direction is specific to each variant and outcome');
    expect(output).toContain('Relevant when: Most useful when seasonal allergies');
    expect(output).toContain('Matched genes: IL13');
    expect(output).toContain('### Focused follow-up');
    expect(output).not.toContain('Exposure history checklist');
    expect(output).not.toContain('Peanut: peanut, peanut butter, sauces');
    expect(output).not.toContain('Cold: cold air, water, or cold objects');
    expect(output).not.toContain('confirmed allergy');
  });

  it('does not promote one common marker into an EDS-spectrum condition summary', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'personal',
      report: report([marker({ rsid: 'rs1800012', gene: 'COL1A1', link_id: 'test:eds' })]),
      sample,
    });

    expect(output).toContain('## Condition-linked DNA findings');
    expect(output).toContain('No curated condition-linked marker group matched in this report.');
    expect(output).not.toContain('EDS-spectrum connective-tissue pattern');
    expect(output).not.toContain('Matched DNA basis:');
    expect(output).not.toContain('Panel coverage:');
    expect(output).not.toContain('Indicators:');
    expect(output).not.toContain('Relative signal:');
  });

  it('exports exact multi-locus study estimates with their comparison and population limits', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'personal',
      report: report([
        marker({
          rsid: 'rs6025', gene: 'F5', effect_allele: 'A', effect_count: 1,
          user_genotype: 'CT', normalized_genotype: 'CT', orientation_state: 'verified', genetic_models: [f5F2Model],
        }),
        marker({
          rsid: 'rs1799963', gene: 'F2', effect_allele: 'A', effect_count: 1,
          user_genotype: 'GA', normalized_genotype: 'GA', orientation_state: 'verified',
        }),
      ]),
      sample,
    });

    expect(output).toContain('Matched combination: One Factor V Leiden copy and one prothrombin G20210A copy across 2 verified loci');
    expect(output).toContain('Population study estimate: odds ratio 5.24 (95% CI 4.01–6.84)');
    expect(output).toContain('compared with Participants with neither variant');
    expect(output).toContain('Population: FinnGen and UK Biobank combined analyses (937,939 participants)');
    expect(output).toContain('This is not an individual probability or lifetime risk.');
  });

  it('does not name a research-only mood condition in the personalized report', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'personal',
      report: report([marker({ rsid: 'rs2143288', gene: 'LINC00970/ATP1B1', link_id: 'test:bpd' })]),
      sample,
    });

    expect(output).not.toContain('Borderline personality disorder: research only, not a test');
    expect(output).not.toContain('Potential BPD-adjacent symptom patterns');
    expect(output).not.toContain('2 of 11');
  });

  describe('catalog relationships', () => {
    const catalogMarker = () => marker({
      rsid: 'rs-clinvar-export',
      gene: 'SYNTHETIC1',
      link_id: 'test:clinvar-export',
      user_genotype: 'AG',
      normalized_genotype: 'AG',
      expected_plus_alleles: ['A', 'G'],
      orientation_state: 'verified',
      clinvar_annotations: [{
        clinical_significance: 'Pathogenic',
        conditions: 'Synthetic catalog condition',
        variation_id: '45678',
        rcv_accession: 'RCV000000003',
        reference_allele: 'A',
        alternate_allele: 'G',
      }],
    });

    it('keeps source scope and allele-match status in the clinician export', () => {
      const output = buildReportAudienceMarkdown({ audience: 'clinician', report: report([catalogMarker()]), sample });

      expect(output).toContain('## Catalog-linked conditions, traits & medication responses');
      expect(output).toContain('Synthetic catalog condition');
      expect(output).toContain('variant_condition_summary (variant-level)');
      expect(output).toContain('- Allele match: matched');
      expect(output).toContain('condition-specific RCV assertion');
    });

    it('replaces ClinVar\'s count-only labels with a readable one', () => {
      const counted = marker({
        rsid: 'rs-counted',
        gene: 'COUNT1',
        link_id: 'test:counted',
        expected_plus_alleles: ['A', 'G'],
        orientation_state: 'verified',
        clinvar_annotations: [{
          clinical_significance: 'Pathogenic',
          conditions: '6 conditions',
          variation_id: '9',
          rcv_accession: 'RCV000000019',
          reference_allele: 'A',
          alternate_allele: 'G',
        }],
      });
      for (const audience of ['personal', 'clinician', 'ai'] as const) {
        const output = buildReportAudienceMarkdown({ audience, report: report([counted]), sample });
        expect(output).toContain('Multiple conditions listed by ClinVar');
        expect(output).not.toMatch(/\*\*6 conditions\*\*|### 6 conditions/);
      }
    });

    it('gives a layperson one readable line per link, with a false-alarm caution and no raw call', () => {
      const output = buildReportAudienceMarkdown({ audience: 'personal', report: report([catalogMarker()]), sample });

      expect(output).toContain('## Catalog-linked conditions, traits & medication responses');
      expect(output).toContain('- **Synthetic catalog condition** (ClinVar; SYNTHETIC1 · rs-clinvar-export) — Pathogenic');
      expect(output).toContain('often false alarms');
      expect(output).not.toContain('RCV000000003');
      expect(output).not.toContain('variant_condition_summary');
      expect(output).not.toContain('AG');
    });
  });

  it('does not expose one-marker condition coverage as a disease-style handoff', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'clinician',
      report: report([marker({ rsid: 'rs1800012', gene: 'COL1A1' })]),
      sample,
    });

    expect(output).toContain('## Condition coverage');
    expect(output).toContain('No named condition route had matched evidence in this report.');
    expect(output).not.toContain('EDS-spectrum connective-tissue pattern');
    expect(output).not.toContain('Indicators:');
    expect(output).not.toContain('absent from report:');
  });

  it('includes a concise grouped clinician request list for DNA-linked labs', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'clinician',
      report: report([marker({
        rsid: 'rs602662',
        gene: 'FUT2',
        interpretation: 'FUT2 B12-status context marker; not diagnostic.',
      })]),
      sample,
    });

    expect(output).toContain('### Clinician request list');
    expect(output).toContain('Nutrients & methylation');
    expect(output).toContain('Serum or plasma vitamin B12 — DNA-linked FUT2/TCN2/CUBN pathway');
    expect(output).not.toContain('A1c');
  });

  describe('clinician layout', () => {
    const priority = () => marker({
      link_id: 'test:priority',
      rsid: 'rs1801133',
      gene: 'MTHFR',
      severity_class: 'high_risk',
      effect_direction: 'risk',
      clinical_confirmation_required: true,
      confirm_with: ['Serum homocysteine'],
    });
    const quiet = () => marker({
      link_id: 'test:quiet',
      rsid: 'rs-quiet',
      gene: 'QUIET1',
      severity_class: 'benign',
      effect_direction: 'protective',
    });

    function clinicianOutput(markers: EvaluatedMarker[]): string {
      return buildReportAudienceMarkdown({ audience: 'clinician', report: report(markers), sample });
    }

    it('leads with a summary and puts the findings before the long reference sections', () => {
      const output = clinicianOutput([priority(), quiet()]);
      const order = [
        '# Clinician Handoff',
        '## Summary for the clinician',
        '### Review first',
        '## Detailed findings',
        '## Full follow-up request list',
        '## Import provenance',
        '## Source index',
      ].map((heading) => output.indexOf(heading));

      expect(order.every((index) => index >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(output.indexOf('## Detailed findings')).toBeLessThan(output.indexOf('## Source index'));
    });

    it('lists the flagged finding with its suggested confirmation in the review-first table', () => {
      const output = clinicianOutput([priority()]);
      const summary = output.slice(
        output.indexOf('### Review first'),
        output.indexOf('### Medication-relevant pharmacogenomics'),
      );

      expect(summary).toContain('| MTHFR | rs1801133 |');
      expect(summary).toContain('Serum homocysteine');
      expect(summary).toContain('This is not a diagnosis.');
    });

    it('says plainly when nothing was flagged instead of inventing a priority', () => {
      const output = clinicianOutput([quiet()]);
      expect(output).toContain('No evaluated finding in this report was flagged for priority confirmation.');
    });

    it('omits empty context placeholders and shows only what the patient reported', () => {
      const empty = clinicianOutput([priority()]);
      expect(empty).not.toContain('None recorded\n- Symptoms');
      expect(empty).not.toContain('### Reported by the patient');

      const reported = buildReportAudienceMarkdown({
        audience: 'clinician',
        report: report([priority()]),
        sample,
        personalSafetyContext: {
          medications: ['Synthetic medicine'],
          supplements: [],
          allergies: [],
          symptoms: ['Synthetic symptom'],
          labObservations: [],
        } as unknown as PersonalSafetyContext,
      });
      expect(reported).toContain('### Reported by the patient');
      expect(reported).toContain('Synthetic medicine');
      expect(reported).toContain('Synthetic symptom');
      expect(reported).not.toMatch(/Supplements \/ OTC products \(self-reported\): None recorded/);
    });

    it('keeps food, supplement, and activity advice out of the clinician document', () => {
      const output = clinicianOutput([
        priority(),
        marker({ link_id: 'test:b12', rsid: 'rs602662', gene: 'FUT2', interpretation: 'FUT2 B12-status context marker; not diagnostic.' }),
      ]);

      expect(output).not.toContain('### Food ideas');
      expect(output).not.toContain('### Supplements to consider');
      expect(output).not.toContain('### Activity prompts');
      expect(output).not.toContain('Based on your');
      expect(output).toContain('### Clinician request list');
    });

    it('prints a variant asserted by several packs once, with the other assessments listed beneath', () => {
      const output = buildReportAudienceMarkdown({
        audience: 'clinician',
        report: {
          ...report([]),
          sections: [
            { name: 'Mood pack', markers: [priority()], section_signal_score: 0, summary: {} as never },
            {
              name: 'Pain pack',
              markers: [{ ...priority(), link_id: 'test:priority-pain', interpretation: 'Different pain-pathway interpretation.' }],
              section_signal_score: 0,
              summary: {} as never,
            },
          ],
        },
        sample,
      });

      expect(output.match(/^### \d+\. MTHFR — rs1801133/gm)).toHaveLength(1);
      expect(output).toContain('- Also assessed in other packs:');
      expect(output).toContain('Pain pack — Example pathway marker: Different pain-pathway interpretation.');
    });

    it('leaves category-level lay wording out of clinician findings', () => {
      const output = clinicianOutput([priority()]);
      expect(output).not.toContain('Plain-language meaning:');
      expect(output).not.toContain('Why it may matter:');
      expect(output).toContain('Technical interpretation:');
    });

    it('keeps raw calls for quiet markers in a compact audit table', () => {
      const output = clinicianOutput([priority(), quiet()]);
      const table = output.slice(output.indexOf('### Evaluated with no notable signal'));

      expect(table).toContain('| QUIET1 | rs-quiet | SYNTHETIC_CALL |');
      expect(table).toContain('1 marker was evaluated and showed nothing notable.');
      expect(output).not.toContain('### 2. QUIET1');
    });

    it('does not summarize PGx coverage as a phenotype or dose', () => {
      const output = clinicianOutput([marker({ rsid: 'rs4244285', gene: 'CYP2C19', link_id: 'test:pgx' })]);
      const pgx = output.slice(
        output.indexOf('### Medication-relevant pharmacogenomics'),
        output.indexOf('### Suggested follow-up for discussion'),
      );

      expect(pgx).toContain('| Pathway | Coverage |');
      expect(pgx).toContain('Incomplete');
      expect(pgx).toContain('cannot assign a star allele, metabolizer phenotype, or dose');
    });
  });

  it('never prints placeholder context rows; it says what to do or that none was given', () => {
    const personal = buildReportAudienceMarkdown({ audience: 'personal', report: report([marker()]), sample });
    const ai = buildReportAudienceMarkdown({ audience: 'ai', report: report([marker()]), sample });

    expect(personal).not.toContain('None recorded');
    expect(personal).toContain('Adding your symptoms, medications, labs, and goals');
    expect(ai).not.toMatch(/\(self-reported\): None recorded/);
    expect(ai).toContain('No self-reported context was provided.');
  });

  it('numbers personal findings from 1 and states shared recommendation evidence once per list', () => {
    const output = buildReportAudienceMarkdown({
      audience: 'personal',
      report: report([marker({ rsid: 'rs602662', gene: 'FUT2', severity_class: 'high_risk', interpretation: 'FUT2 B12-status context marker; not diagnostic.' })]),
      sample,
    });

    expect(output).not.toContain('### 0.');
    expect(output).toContain('#### 1.');
    expect(output).toContain('Ideas to discuss, each tied to one of your results.');
    expect(output).not.toMatch(/^ {2}- Evidence: /m);
    expect(output).not.toContain('Basis topics:');
  });

  it('prints each recommendation theme once, with examples and the DNA basis, and merged ideas only for the AI export', () => {
    const markers = [
      marker({ rsid: 'rs429358', gene: 'APOE', link_id: 'test:apoe', interpretation: 'APOE4 lipid context.' }),
      marker({ rsid: 'rs174547', gene: 'FADS1', link_id: 'test:fads', interpretation: 'FADS1 fatty-acid conversion context.' }),
    ];
    const withSection = { ...report(markers), sections: [{ name: 'Cardiovascular & Lipid Transport', markers, section_signal_score: 0, summary: {} as never }] };
    const personal = buildReportAudienceMarkdown({ audience: 'personal', report: withSection, sample });
    const ai = buildReportAudienceMarkdown({ audience: 'ai', report: withSection, sample });

    expect(personal).toContain('### Food ideas');
    expect(personal).toMatch(/^- \*\*.+\*\* — .+$/m);
    expect(personal).toMatch(/^ {2}- Examples: /m);
    expect(personal).toMatch(/^ {2}- Based on \d+ markers? /m);
    expect(personal).not.toContain('Merged recommendations');
    expect(ai).toMatch(/^ {2}- Merged recommendations \(\d+\): /m);
    expect(ai).toMatch(/^ {2}- Basis markers: /m);
    expect(personal).not.toContain('Based on your');
  });

  describe('signal tiers in the personal report', () => {
    function personalOutput(markers: EvaluatedMarker[]): string {
      return buildReportAudienceMarkdown({ audience: 'personal', report: report(markers), sample });
    }

    it('leads with results that need a clinician and keeps the rest to one line each', () => {
      const output = personalOutput([
        marker({ rsid: 'rs1', gene: 'AAA1', link_id: 'a', severity_class: 'confirmation_required' }),
        marker({ rsid: 'rs2', gene: 'BBB2', link_id: 'b', severity_class: 'high_risk' }),
        marker({ rsid: 'rs3', gene: 'CCC3', link_id: 'c', severity_class: 'context_dependent' }),
      ]);
      const lead = output.slice(output.indexOf('### Worth discussing with a clinician'), output.indexOf('### Other results, by area'));

      expect(lead).toContain('2 results stand out: 1 asks for confirmation');
      expect(lead).toContain('Confirmation: ask a clinician to confirm this with a clinical test');
      expect(lead).toContain('(AAA1)');
      expect(lead).toContain('(BBB2)');
      expect(lead).not.toContain('CCC3');
      expect(output.slice(output.indexOf('### Other results, by area'))).toContain('(CCC3)');
    });

    it('prints a shared pathway sentence once and lists the genes it covers', () => {
      const shared = { interpretation: 'Pathway context only.' };
      const output = personalOutput([
        marker({ rsid: 'rs1', gene: 'AAA1', link_id: 'a', ...shared }),
        marker({ rsid: 'rs2', gene: 'BBB2', link_id: 'b', ...shared }),
      ]);
      const sentence = 'The app cannot say which way this result points or which health outcome it relates to.';

      expect(output.split(sentence)).toHaveLength(2);
      expect(output).toContain('(AAA1, BBB2)');
    });

    it('never repeats the same sentence as "why it may matter"', () => {
      const output = personalOutput([marker({ severity_class: 'high_risk' })]);
      const lines = output.split('\n');
      const meaning = lines.find((line) => line.startsWith('- What this might mean: '))?.replace('- What this might mean: ', '');
      expect(lines.some((line) => meaning && line === `- Why it may matter: ${meaning}`)).toBe(false);
    });
  });

  describe('signal tiers in the clinician and AI findings', () => {
    it('keeps a confirmation-required finding as a card and a context-dependent one as a table row', () => {
      const markers = [
        marker({ rsid: 'rs1', gene: 'AAA1', link_id: 'a', severity_class: 'confirmation_required', clinical_confirmation_required: true }),
        marker({ rsid: 'rs2', gene: 'BBB2', link_id: 'b', severity_class: 'context_dependent', interpretation: 'Common variant. Second sentence stays out of the row.' }),
      ];
      for (const audience of ['clinician', 'ai'] as const) {
        const output = buildReportAudienceMarkdown({ audience, report: report(markers), sample });
        expect(output).toMatch(/^### 1\. AAA1 — rs1/m);
        expect(output).not.toMatch(/^### \d+\. BBB2/m);
        const table = output.slice(output.indexOf('### Common and context-dependent variants'));
        expect(table).toContain('| BBB2 | rs2 |');
        expect(table).toContain('Common variant.');
        expect(table).not.toContain('Second sentence stays out of the row.');
      }
    });

    it('puts a common moderate or low risk variant in the compact table, never a full card', () => {
      const markers = [
        marker({ rsid: 'rs1', gene: 'AAA1', link_id: 'a', severity_class: 'high_risk' }),
        marker({ rsid: 'rs2', gene: 'BBB2', link_id: 'b', severity_class: 'moderate_risk' }),
        marker({ rsid: 'rs3', gene: 'CCC3', link_id: 'c', severity_class: 'low_risk' }),
      ];
      for (const audience of ['clinician', 'ai'] as const) {
        const output = buildReportAudienceMarkdown({ audience, report: report(markers), sample });
        expect(output).toMatch(/^### 1\. AAA1 — rs1/m);
        expect(output).not.toMatch(/^### \d+\. (BBB2|CCC3)/m);
        const table = output.slice(output.indexOf('### Common and context-dependent variants'));
        expect(table).toContain('| BBB2 | rs2 |');
        expect(table).toContain('| CCC3 | rs3 |');
      }
    });

    it('escapes pipes and keeps each row on one line', () => {
      const output = buildReportAudienceMarkdown({
        audience: 'ai',
        report: report([marker({ interpretation: 'Has a | pipe\nand a newline.' })]),
        sample,
      });
      const row = output.split('\n').find((line) => line.startsWith('| TEST1 |')) ?? '';

      expect(row).toContain('Has a \\| pipe and a newline.');
    });
  });

  it('creates safe deterministic filenames', () => {
    expect(reportAudienceFilename('Jen Neal / Profile', 'personal')).toBe('jen_neal_profile_personal_report.md');
  });
});

describe('ranked summary in the audience exports', () => {
  const build = (audience: 'personal' | 'clinician' | 'ai', withSummary: boolean) => buildReportAudienceMarkdown({
    audience,
    report: report([marker()]),
    sample,
    ...(withSummary ? { summary: syntheticReportSummary() } : {}),
  });

  it('leaves every audience byte-for-byte unchanged without a summary', () => {
    for (const audience of ['personal', 'clinician', 'ai'] as const) {
      const plain = build(audience, false);
      expect(buildReportAudienceMarkdown({ audience, report: report([marker()]), sample, summary: undefined })).toBe(plain);
      expect(plain).not.toContain('Your summary');
      expect(plain).not.toContain('Ranked summary');
    }
  });

  it('opens the personal report with Your summary before the existing sections', () => {
    const output = build('personal', true);
    const summaryAt = output.indexOf('## Your summary');
    expect(summaryAt).toBeGreaterThan(0);
    expect(output.indexOf('## ')).toBe(summaryAt);
    const afterSummary = output.slice(output.indexOf('\n## ', summaryAt + 5));
    expect(afterSummary).toContain('Other results, by area');
    expect(output.indexOf('### What matters most')).toBeLessThan(output.indexOf('### Foods to eat more of'));
    expect(output.indexOf('### Foods to eat more of')).toBeLessThan(output.indexOf('Other results, by area'));
    expect(output).toContain('Applies to: Only matters if you take or are offered a statin.');
    expect(output).toContain('chia seeds, flax seeds, walnuts');
    expect(output).toContain(SYNTHETIC_DISCLAIMER);
    expect(output).toContain(reportExportPrivacyWarning);
    expect(output).not.toContain('SYNTHETIC_CALL');
  });

  it('carries the same ranked block first in the AI report, after its review instructions', () => {
    const output = build('ai', true);
    const block = output.slice(output.indexOf('## Ranked summary'));
    expect(output.indexOf('## AI review instructions')).toBeLessThan(output.indexOf('## Ranked summary'));
    const nextHeading = block.indexOf('\n## ', 5);
    const summaryText = nextHeading > 0 ? block.slice(0, nextHeading) : block;
    expect(summaryText).toContain('Treat this order as authoritative');
    expect(summaryText).toContain('ranking reason: Needs confirmation; ranked above personal signals.');
    expect(summaryText).toContain('### Medicine notes (not ranked)');
    expect(summaryText).not.toMatch(GENOTYPE_LOOKING);
    // The existing AI sections still follow the ranked block.
    expect(output.indexOf('## Ranked summary')).toBeLessThan(output.search(/\n## (?!AI review instructions|Ranked summary)/));
  });

  it('keeps the clinician handoff a clinician document: no food advice, no summary', () => {
    const output = build('clinician', true);
    expect(output).toBe(build('clinician', false));
    expect(output).not.toContain('Your summary');
    expect(output).not.toContain('Foods to eat more of');
  });
});
