import { describe, expect, it } from 'vitest';
import type { EvaluatedMarker, GeneratedReport, GenomeSample } from '../types/genomics';
import { CYCLE_DIARY_SCHEMA } from './cycleDiary';
import { EMPTY_PROFILE_CONTEXT, type ProfileContext } from './profileContext';
import { buildAiReviewJson, buildReportBundleFiles, stringifyExport } from './reportBundleExport';
import { GENOTYPE_LOOKING, syntheticReportSummary } from './rankedSummaryTestFixture';

function marker(overrides: Partial<EvaluatedMarker> = {}): EvaluatedMarker {
  return {
    link_id: 'test:bundle-marker',
    rsid: 'rs-bundle',
    gene: 'BUNDLE1',
    variant_name: 'Bundle test marker',
    chromosome: '1',
    position: null,
    user_genotype: 'CALL_VALUE',
    normalized_genotype: 'CALL_VALUE',
    effect_allele: 'A',
    effect_count: 1,
    impact: 'Technical marker context',
    evidence_tier: 'B_replicated_common_marker',
    interpretation: 'Research interpretation',
    effect_direction: 'context_dependent',
    severity_class: 'context_dependent',
    assertion_status: 'Verified',
    interpretation_allowed: true,
    sources: [{
      name: 'Bundle test source',
      url: 'https://example.test/bundle-source',
      accessed: '2026-08-29',
      evidence_type: 'Research context',
    }],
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

function report(): GeneratedReport {
  return {
    schema_version: '2.0.0',
    export_format: 'normalized_sparse',
    generated_at: '2026-08-29T00:00:00.000Z',
    title: 'Bundle test report',
    description: 'Bundle test report',
    overall_signal_score: 0,
    variants: {},
    user_calls: {},
    category_links: {},
    enrichment: {},
    sections: [{
      name: 'Bundle test area',
      markers: [marker()],
      section_signal_score: 0,
      summary: {} as GeneratedReport['sections'][number]['summary'],
    }],
  };
}

const sample: GenomeSample = {
  id: 42,
  name: 'Bundle Test Profile',
  genetic_sex: 'Male',
  imported_at: '2026-08-29T00:00:00.000Z',
};

const profileContext: ProfileContext = {
  ...EMPTY_PROFILE_CONTEXT,
  notes: { ...EMPTY_PROFILE_CONTEXT.notes, goals: 'Recovery planning' },
  safety: {
    ...EMPTY_PROFILE_CONTEXT.safety,
    medications: ['Medication A'],
    cycleDiary: [{
      id: 'entry-1',
      values: { entry_date: '2026-08-01', mood_behavior_score: '2' },
    }],
  },
};

describe('report bundle export', () => {
  it('creates the stable six-file bundle contract and includes context in every audience', () => {
    const expectedFiles = ['report.md', 'dna_analysis.json', 'context.json', 'diary.csv', 'manifest.json', 'PRIVACY.txt'];

    for (const audience of ['personal', 'clinician', 'ai'] as const) {
      const files = buildReportBundleFiles({
        audience,
        report: report(),
        sample,
        profileContext,
        includeRawGenotypes: audience !== 'personal',
      });

      expect(files.map((file) => file.filename)).toEqual(expectedFiles);
      expect(files.find((file) => file.filename === 'context.json')?.content).toContain('Recovery planning');
      expect(files.find((file) => file.filename === 'report.md')?.content).toContain('Recovery planning');
      expect(files.find((file) => file.filename === 'PRIVACY.txt')?.content).toContain('generated locally');
    }
  });

  it('never writes the chosen ancestry background into any exported file', () => {
    const files = buildReportBundleFiles({
      audience: 'ai',
      report: report(),
      sample,
      profileContext: { ...profileContext, ancestry: 'EAS' },
      includeRawGenotypes: true,
    });

    for (const file of files) {
      expect(file.content).not.toMatch(/ancestry/i);
      expect(file.content).not.toContain('"EAS"');
    }
  });

  it('omits GWAS statistics for a common context-dependent variant and counts the omission', () => {
    const sourceReport: GeneratedReport = {
      ...report(),
      sections: [{
        ...report().sections[0],
        markers: [marker({
          rsid: 'rs-bundle-context',
          gene: 'SYNTHETIC2',
          severity_class: 'context_dependent',
          gwas_associations: [{
            association_is: 'variant_trait_statistical_association',
            trait_name: 'Context trait',
            pvalue: 1e-9,
            study_accession: 'GCST000002',
          }],
        })],
      }],
    };
    const files = buildReportBundleFiles({ audience: 'personal', report: sourceReport, sample, profileContext });
    const dna = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);

    expect(dna.catalog_associations.some((item: { label: string }) => item.label === 'Context trait')).toBe(false);
    expect(dna.coverage.catalog_associations_omitted).toBeGreaterThan(0);
  });

  it('includes source-scoped catalog associations without adding genotype values to that metadata', () => {
    const sourceReport: GeneratedReport = {
      ...report(),
      sections: [{
        ...report().sections[0],
        markers: [marker({
          rsid: 'rs-bundle-gwas',
          gene: 'SYNTHETIC1',
          severity_class: 'high_risk',
          user_genotype: 'AG',
          normalized_genotype: 'AG',
          gwas_associations: [{
            association_is: 'variant_trait_statistical_association',
            trait_name: 'Synthetic trait',
            pvalue: 1e-9,
            study_accession: 'GCST000001',
          }],
        })],
      }],
    };
    const files = buildReportBundleFiles({
      audience: 'personal',
      report: sourceReport,
      sample,
      profileContext,
    });
    const dna = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);

    expect(dna.catalog_associations).toContainEqual(expect.objectContaining({
      label: 'Synthetic trait',
      association_is: 'variant_trait_statistical_association',
      association_scope: 'locus',
      study_accessions: ['GCST000001'],
    }));
    expect(JSON.stringify(dna.catalog_associations)).not.toContain('AG');
  });

  it('exports full-genome ClinVar condition submissions without serializing raw alleles', () => {
    const sourceReport: GeneratedReport = {
      ...report(),
      genomewide_clinvar: {
        local_index_ready: true,
        genotypes_scanned: 650_000,
        exact_variant_count: 1,
        association_count: 1,
        omitted_association_count: 0,
        allele_orientation: 'Forward strand',
        source_asset_ids: ['clinvar_variant_summary', 'clinvar_submission_summary'],
        associations: [{
          association_is: 'variant_condition_summary',
          association_scope: 'variant',
          condition: 'Synthetic inherited condition',
          rsid: 'rs-synthetic-condition',
          gene_symbol: 'SYNTHETIC1',
          variation_id: '12345',
          scv_accession: 'SCV000000001.1',
          clinical_significance: 'Pathogenic',
          variant_summary_clinical_significance: 'Pathogenic',
          review_status: 'criteria provided, multiple submitters, no conflicts',
          allele_match: 'matched',
          origin_status: 'Germline observation reported',
          variant_summary_conflict: false,
          source_url: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=SCV000000001.1',
          alt_allele_copies: 2,
          plausibility: 'plausible',
          allele_frequency: 0.03,
          inheritance: ['Autosomal recessive'],
          relevance: 'may_be_relevant',
        }],
      },
    };
    const files = buildReportBundleFiles({
      audience: 'personal',
      report: sourceReport,
      sample,
      profileContext,
    });
    const markdown = files.find((file) => file.filename === 'report.md')!.content;
    const dna = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);

    expect(markdown).toContain('ClinVar condition records matched to DNA markers');
    expect(markdown).toContain('Synthetic inherited condition');
    expect(dna.genomewide_clinvar_discovery.associations[0].scv_accession).toBe('SCV000000001.1');
    expect(JSON.stringify(dna.genomewide_clinvar_discovery)).not.toContain('A/G');
    expect(JSON.stringify(dna.genomewide_clinvar_discovery)).not.toContain('allele1');
  });

  it('keeps personal DNA JSON free of raw genotype fields while retaining them for explicit technical audiences', () => {
    const personalFiles = buildReportBundleFiles({
      audience: 'personal',
      report: report(),
      sample,
      profileContext,
      includeRawGenotypes: false,
    });
    const clinicianFiles = buildReportBundleFiles({
      audience: 'clinician',
      report: report(),
      sample,
      profileContext,
      includeRawGenotypes: false,
    });

    const personalMarker = JSON.parse(personalFiles.find((file) => file.filename === 'dna_analysis.json')!.content).sections[0].markers[0];
    const clinicianMarker = JSON.parse(clinicianFiles.find((file) => file.filename === 'dna_analysis.json')!.content).sections[0].markers[0];
    expect(personalMarker).not.toHaveProperty('user_genotype');
    expect(personalMarker).not.toHaveProperty('normalized_genotype');
    expect(clinicianMarker).toHaveProperty('user_genotype');
    expect(clinicianMarker).toHaveProperty('normalized_genotype');
    expect(personalMarker.clinical_semantics).toEqual({
      condition_label: null,
      interpretation_class: 'research_context',
      inheritance_model: 'unknown',
      clinical_state: 'unknown',
      evidence_level: 'B_replicated_common_marker',
      clinical_confirmation_required: false,
      applicability_scopes: [],
    });
    expect(personalMarker.callability_policy.scoring_policy).toBe('snp_allele_count');
    expect(personalMarker.callability_state).toBe('callable');
    expect(personalMarker.orientation_state).toBe('not_required');
    expect(JSON.parse(personalMarker.assertion_key).version).toBe(1);
    expect(personalMarker.assertion_key).not.toContain('CALL_VALUE');
    expect(JSON.parse(personalFiles.find((file) => file.filename === 'dna_analysis.json')!.content).condition_evidence).toEqual([]);
    expect(JSON.parse(personalFiles.find((file) => file.filename === 'dna_analysis.json')!.content).condition_coverage)
      .toEqual([]);
  });

  it('exports the resolved callability policy beside non-SNP technical context', () => {
    const files = buildReportBundleFiles({
      audience: 'ai',
      report: {
        ...report(),
        sections: [{
          ...report().sections[0],
          markers: [marker({ variant_type: 'hla_tag', effect_allele: 'A' })],
        }],
      },
      sample,
      profileContext,
    });
    const dna = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);
    expect(dna.sections[0].markers[0]).toMatchObject({
      variant_type: 'hla_tag',
      callability_policy: {
        scoring_policy: 'not_evaluated',
        display_policy: 'context_only',
      },
      callability_state: 'not_callable',
    });
  });

  it('exports PGx component coverage without creating a phenotype or dose', () => {
    const base = report();
    const files = buildReportBundleFiles({
      audience: 'ai',
      report: {
        ...base,
        sections: [{
          ...base.sections[0],
          name: 'Pharmacogenomics (PGx)',
          markers: [marker({
            rsid: 'rs4244285',
            gene: 'CYP2C19',
            variant_name: 'CYP2C19*2 component',
          })],
        }],
      },
      sample,
      profileContext,
    });
    const dna = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);
    const pathway = dna.pgx.component_coverage.find((item: { id: string }) => item.id === 'CYP2C19');
    expect(pathway).toMatchObject({
      status: 'incomplete',
      phenotype_or_dose_allowed: false,
      required_inputs: expect.arrayContaining(['Complete CYP2C19 diplotype or phenotype']),
    });
    expect(dna).not.toHaveProperty('prs');
    expect(JSON.stringify(pathway)).not.toContain('CALL_VALUE');
  });

  it('carries typed food, supplement, and activity provenance into DNA JSON', () => {
    const base = report();
    const files = buildReportBundleFiles({
      audience: 'clinician',
      report: {
        ...base,
        sections: [{
          ...base.sections[0],
          name: 'Cardiovascular & Lipid Transport',
          markers: [
            marker({ link_id: 'test:apoe', rsid: 'rs429358', gene: 'APOE', interpretation: 'APOE4 lipid context.' }),
            marker({ link_id: 'test:fads', rsid: 'rs174547', gene: 'FADS1', interpretation: 'FADS1 fatty-acid conversion context.' }),
          ],
        }],
      },
      sample,
      profileContext,
      includeRawGenotypes: false,
    });
    const dna = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);
    const food = dna.recommendations.food.favor.find((item: { name: string }) => item.name.includes('Fatty fish'));
    const activity = dna.recommendations.activity;

    expect(food).toMatchObject({
      category: 'food',
      basis_topic_ids: expect.arrayContaining(['apoe_lipid']),
      basis_marker_ids: expect.arrayContaining(['rs429358']),
      basis_genes: expect.arrayContaining(['APOE']),
    });
    expect(activity).toEqual(expect.any(Array));
    expect(JSON.stringify(dna.recommendations)).not.toContain('CALL_VALUE');
  });

  it('adds de-duplicated themes next to the full item lists without losing any item', () => {
    const base = report();
    const files = buildReportBundleFiles({
      audience: 'ai',
      report: {
        ...base,
        sections: [{
          ...base.sections[0],
          name: 'Cardiovascular & Lipid Transport',
          markers: [
            marker({ link_id: 'test:apoe', rsid: 'rs429358', gene: 'APOE', interpretation: 'APOE4 lipid context.' }),
            marker({ link_id: 'test:fads', rsid: 'rs174547', gene: 'FADS1', interpretation: 'FADS1 fatty-acid conversion context.' }),
          ],
        }],
      },
      sample,
      profileContext,
      includeRawGenotypes: false,
    });
    const dna = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);
    const { food, supplements, activity, themes } = dna.recommendations as {
      food: { favor: Array<{ recommendation_id: string }>; avoid: Array<{ recommendation_id: string }> };
      supplements: { consider: Array<{ recommendation_id: string }>; avoid_or_confirm_first: Array<{ recommendation_id: string }> };
      activity: Array<{ recommendation_id: string }>;
      themes: {
        food: { favor: Array<{ merged_recommendation_ids: string[] }>; limit: Array<{ merged_recommendation_ids: string[] }> };
        supplements: { consider: Array<{ merged_recommendation_ids: string[] }>; avoid_or_confirm_first: Array<{ merged_recommendation_ids: string[] }> };
        activity: Array<{ merged_recommendation_ids: string[] }>;
      };
    };
    const ids = (list: Array<{ recommendation_id: string }>) => list.map((entry) => entry.recommendation_id).sort();
    const merged = (list: Array<{ merged_recommendation_ids: string[] }>) => list.flatMap((entry) => entry.merged_recommendation_ids).sort();

    expect(food.favor.length).toBeGreaterThan(0);
    expect(merged(themes.food.favor)).toEqual(ids(food.favor));
    expect(merged(themes.food.limit)).toEqual(ids(food.avoid));
    expect(merged(themes.supplements.consider)).toEqual(ids(supplements.consider));
    expect(merged(themes.supplements.avoid_or_confirm_first)).toEqual(ids(supplements.avoid_or_confirm_first));
    expect(merged(themes.activity)).toEqual(ids(activity));
    expect(themes.food.favor.length).toBeLessThan(food.favor.length);
    expect(JSON.stringify(themes)).not.toContain('CALL_VALUE');
  });

  it('carries canonical lab follow-ups and the grouped request list into DNA JSON', () => {
    const files = buildReportBundleFiles({
      audience: 'clinician',
      report: report(),
      sample,
      profileContext,
      includeRawGenotypes: false,
    });
    const base = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);
    const withLab = buildReportBundleFiles({
      audience: 'clinician',
      report: {
        ...report(),
        sections: [{
          ...report().sections[0],
          markers: [marker({
            rsid: 'rs602662',
            gene: 'FUT2',
            interpretation: 'FUT2 B12-status context marker; not diagnostic.',
          })],
        }],
      },
      sample,
      profileContext,
      includeRawGenotypes: false,
    });
    const dna = JSON.parse(withLab.find((file) => file.filename === 'dna_analysis.json')!.content);

    expect(base.recommendations.labs).toEqual([]);
    expect(dna.recommendations.labs).toEqual(expect.arrayContaining([
      expect.objectContaining({
        canonical_id: 'serum_b12',
        name: 'Serum or plasma vitamin B12',
        category: 'Nutrients & methylation',
        basis_genes: expect.arrayContaining(['FUT2']),
      }),
    ]));
    expect(dna.recommendations.clinician_request_list).toContain(
      'Serum or plasma vitamin B12 — DNA-linked FUT2/TCN2/CUBN pathway',
    );
    expect(dna.recommendations.clinician_request_list).not.toContain('Duplicate');
  });

  describe('tiered DNA JSON', () => {
    const tiered = (): GeneratedReport => {
      const base = report();
      return {
        ...base,
        sections: [{
          ...base.sections[0],
          markers: [
            marker({ link_id: 't:notable', rsid: 'rs-notable', severity_class: 'high_risk' }),
            marker({ link_id: 't:quiet', rsid: 'rs-quiet', gene: 'QUIET1', severity_class: 'benign' }),
            marker({ link_id: 't:unscored', rsid: 'rs-unscored', gene: 'UNSC1', severity_class: 'not_evaluated', assertion_status: 'NotEvaluated', interpretation_allowed: false, effect_count: null }),
            marker({ link_id: 't:absent', rsid: 'rs-absent', gene: 'ABS1', severity_class: 'no_data', interpretation_allowed: false, effect_count: null, user_genotype: '--' }),
          ],
        }],
      };
    };
    const dna = (audience: 'clinician' | 'personal') => {
      const file = buildReportBundleFiles({ audience, report: tiered(), sample, profileContext })
        .find((item) => item.filename === 'dna_analysis.json')!;
      return JSON.parse(file.content) as Record<string, any>;
    };

    it('gives full detail only to notable findings and tiers everything else compactly', () => {
      const analysis = dna('clinician');

      expect(analysis.schema_version).toBe(2);
      expect(analysis.coverage).toMatchObject({ notable_findings: 1, no_notable_signal: 1, not_evaluated: 1, not_on_array: 1 });
      expect(analysis.sections.flatMap((section: any) => section.markers.map((item: any) => item.rsid))).toEqual(['rs-notable']);
      expect(analysis.no_notable_signal).toEqual([{ rsid: 'rs-quiet', gene: 'QUIET1', raw_call: 'CALL_VALUE' }]);
      expect(analysis.not_evaluated).toEqual([
        { rsid: 'rs-unscored', gene: 'UNSC1', reason: 'No matchable allele rule for this marker', raw_call: 'CALL_VALUE' },
      ]);
      expect(analysis.not_on_array).toEqual({ count: 1, rsids: ['rs-absent'] });
    });

    it('keeps the personal JSON to notable findings and counts only', () => {
      const analysis = dna('personal');

      expect(analysis.coverage.not_evaluated).toBe(1);
      expect(analysis.no_notable_signal).toBeUndefined();
      expect(analysis.not_evaluated).toBeUndefined();
      expect(analysis.not_on_array).toBeUndefined();
      expect(JSON.stringify(analysis)).not.toContain('CALL_VALUE');
    });

    it('lists only the references that the emitted content cites', () => {
      const analysis = dna('clinician');
      const cited = new Set(JSON.stringify({ ...analysis, references: undefined }).match(/REF-[A-F0-9]{8}/g));
      expect(analysis.references.map((reference: any) => reference.id).sort()).toEqual([...cited].sort());
    });
  });

  it('writes compact, line-per-row JSON that still parses', () => {
    const text = stringifyExport({ a: 1, rows: [{ x: 1 }, { x: 2 }], nested: { deep: { deeper: { k: [1, 2] } } } });

    expect(JSON.parse(text)).toEqual({ a: 1, rows: [{ x: 1 }, { x: 2 }], nested: { deep: { deeper: { k: [1, 2] } } } });
    expect(text).toContain('"rows": [\n    {"x":1},\n    {"x":2}\n  ]');
    expect(text).toContain('"deep": {"deeper":{"k":[1,2]}}');
  });

  it('uses the resource-defined diary schema for CSV headers and rows', () => {
    const diary = buildReportBundleFiles({
      audience: 'personal',
      report: report(),
      sample,
      profileContext,
      includeRawGenotypes: false,
    }).find((file) => file.filename === 'diary.csv')!.content;
    const [header, row] = diary.trimEnd().split('\n');

    expect(header.split(',')).toEqual(CYCLE_DIARY_SCHEMA.fields.map((field) => field.id));
    expect(row.split(',')[0]).toBe('2026-08-01');
  });

  it('stamps the marker-pack bundle into the AI JSON, or null when none was recorded', () => {
    const stamped = JSON.parse(buildAiReviewJson({
      audience: 'ai',
      report: { ...report(), pack_bundle: { schema_version: 1, bundle_id: 'f0e6fdce849a7846', app_bundle_id: 'f0e6fdce849a7846', status: 'matches_app', pack_count: 24 } },
      sample,
      profileContext,
      includeRawGenotypes: false,
    }));
    expect(stamped.pack_bundle).toMatchObject({ bundle_id: 'f0e6fdce849a7846', status: 'matches_app' });
    const unstamped = JSON.parse(buildAiReviewJson({ audience: 'ai', report: report(), sample, profileContext, includeRawGenotypes: false }));
    expect(unstamped.pack_bundle).toBeNull();
  });

  it('creates a single AI-ready JSON handoff with DNA, context, diary, and instructions', () => {
    const aiJson = JSON.parse(buildAiReviewJson({
      audience: 'ai',
      report: report(),
      sample,
      profileContext,
      includeRawGenotypes: false,
    }));

    expect(aiJson).toMatchObject({
      schema_version: 1,
      export_kind: 'ai_review_json',
      audience: 'ai',
      raw_genotypes_included: true,
      profile: {
        sample_id: 42,
        sample_name: 'Bundle Test Profile',
        chromosome_call_context: 'Male',
      },
    });
    expect(aiJson.review_instructions).toEqual(expect.any(Array));
    expect(aiJson.dna_analysis).toHaveProperty('sections');
    expect(aiJson.context.notes.goals).toBe('Recovery planning');
    expect(aiJson.diary.fields).toEqual(expect.any(Array));
    expect(aiJson.diary.entries).toHaveLength(1);
    expect(aiJson.dna_analysis.sections[0].markers[0]).toHaveProperty('user_genotype');
  });
});

describe('ranked summary in the JSON exports', () => {
  const opts = { audience: 'ai' as const, report: report(), sample, profileContext, includeRawGenotypes: false };

  it('leaves the AI JSON and the bundle files unchanged without a summary', () => {
    expect(buildAiReviewJson({ ...opts, summary: undefined })).toBe(buildAiReviewJson(opts));
    expect(buildAiReviewJson(opts)).not.toContain('ranked_summary');
    const plain = buildReportBundleFiles(opts).find((f) => f.filename === 'dna_analysis.json')!.content;
    expect(plain).not.toContain('ranked_summary');
    expect(buildReportBundleFiles({ ...opts, summary: undefined }).find((f) => f.filename === 'dna_analysis.json')!.content).toBe(plain);
  });

  it('adds ranked_summary at the top level of the AI JSON and keeps every old key', () => {
    const summary = syntheticReportSummary();
    const before = JSON.parse(buildAiReviewJson(opts));
    const after = JSON.parse(buildAiReviewJson({ ...opts, summary }));
    expect(after.ranked_summary).toEqual(summary);
    expect(Object.keys(after)).toEqual([...Object.keys(before).slice(0, Object.keys(before).indexOf('dna_analysis')), 'ranked_summary', 'dna_analysis', 'context', 'diary']);
    for (const key of Object.keys(before)) expect(after).toHaveProperty(key);
    expect(after.dna_analysis).toEqual(before.dna_analysis);
    expect(after.dna_analysis).not.toHaveProperty('ranked_summary');
    expect(after.dna_analysis.sections[0].markers[0]).toHaveProperty('user_genotype');
    expect(JSON.stringify(after.ranked_summary)).not.toMatch(GENOTYPE_LOOKING);
  });

  it('adds it to the personal and AI bundle analysis, but not the clinician one', () => {
    const summary = syntheticReportSummary();
    const analysis = (audience: 'personal' | 'clinician' | 'ai') => JSON.parse(
      buildReportBundleFiles({ ...opts, audience, summary }).find((f) => f.filename === 'dna_analysis.json')!.content,
    );
    expect(analysis('ai').ranked_summary).toEqual(summary);
    expect(analysis('personal').ranked_summary).toEqual(summary);
    expect(analysis('clinician')).not.toHaveProperty('ranked_summary');
    expect(Object.keys(analysis('ai'))[2]).toBe('ranked_summary');
    expect(analysis('ai')).toHaveProperty('recommendations.themes');
  });

  it('opens the bundle personal report with Your summary', () => {
    const report = buildReportBundleFiles({ ...opts, audience: 'personal', summary: syntheticReportSummary() }).find((f) => f.filename === 'report.md')!.content;
    expect(report).toContain('## Your summary');
    expect(report.indexOf('## ')).toBe(report.indexOf('## Your summary'));
  });
});
