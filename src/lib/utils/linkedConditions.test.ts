import { describe, expect, it } from 'vitest';
import {
  alignRiskAlleleCopies,
  buildConvergence,
  buildLinkedConditions,
  classifyLinkedTrait,
  describeLinkedEntry,
  describeLinkedStrength,
  describeYourCopies,
  parseCatalogEffect,
  parseReportedRiskAllele,
} from './linkedConditions';
import type { GwasAssociation } from '../types/genomics';

const row = (over: Partial<GwasAssociation>): GwasAssociation => ({
  trait_name: 'Type 2 diabetes',
  mapped_trait: 'type 2 diabetes mellitus',
  pvalue: 1e-12,
  reported_risk_allele: 'rs1-T',
  effect_estimate_text: '1.2',
  confidence_interval: '[1.1-1.3]',
  study_accession: 'GCST1',
  ...over,
});

describe('parseReportedRiskAllele', () => {
  it('reads a single base and rejects everything else', () => {
    expect(parseReportedRiskAllele('rs123-A')).toBe('A');
    expect(parseReportedRiskAllele('rs123-?')).toBeNull();
    expect(parseReportedRiskAllele('rs123-NR')).toBeNull();
    expect(parseReportedRiskAllele('rs123-AT')).toBeNull();
    expect(parseReportedRiskAllele('g')).toBe('G');
    expect(parseReportedRiskAllele('')).toBeNull();
  });
});

describe('alignRiskAlleleCopies', () => {
  it('settles a heterozygous call on either strand', () => {
    expect(alignRiskAlleleCopies('A', 'AG')).toEqual({ copies: 1, certainty: 'certain' });
    expect(alignRiskAlleleCopies('T', 'AG')).toEqual({ copies: 1, certainty: 'certain' }); // catalog on the other strand
    expect(alignRiskAlleleCopies('A', 'AT')).toEqual({ copies: 1, certainty: 'certain' }); // A/T site, still one copy
    expect(alignRiskAlleleCopies('C', 'AG')).toEqual({ copies: 1, certainty: 'certain' }); // C is the flipped G
  });
  it('is certain about zero when the allele cannot be the risk allele on either strand', () => {
    expect(alignRiskAlleleCopies('G', 'AA')).toEqual({ copies: 0, certainty: 'certain' });
    expect(alignRiskAlleleCopies('A', 'GG')).toEqual({ copies: 0, certainty: 'certain' });
  });
  it('flags a homozygous match as assumed unless the allele set proves the site is not palindromic', () => {
    expect(alignRiskAlleleCopies('A', 'AA')).toEqual({ copies: 2, certainty: 'assumed' });
    expect(alignRiskAlleleCopies('A', 'AA', ['A', 'G'])).toEqual({ copies: 2, certainty: 'certain' });
    expect(alignRiskAlleleCopies('G', 'AA', ['A', 'G'])).toEqual({ copies: 0, certainty: 'certain' });
    // Risk T is the flipped A on an A/G site, so the catalog used the other strand and AA carries two copies.
    expect(alignRiskAlleleCopies('T', 'AA', ['A', 'G'])).toEqual({ copies: 2, certainty: 'certain' });
  });
  it('refuses to guess on A/T and C/G sites with a homozygous call', () => {
    expect(alignRiskAlleleCopies('A', 'AA', ['A', 'T'])).toEqual({ copies: null, certainty: 'unknown' });
    expect(alignRiskAlleleCopies('C', 'GG', ['C', 'G'])).toEqual({ copies: null, certainty: 'unknown' });
  });
  it('returns unknown without a usable call or allele', () => {
    expect(alignRiskAlleleCopies('A', '--')).toEqual({ copies: null, certainty: 'unknown' });
    expect(alignRiskAlleleCopies(null, 'AG')).toEqual({ copies: null, certainty: 'unknown' });
    expect(alignRiskAlleleCopies('A', 'ID')).toEqual({ copies: null, certainty: 'unknown' });
  });
  it('handles a single-allele call', () => {
    expect(alignRiskAlleleCopies('A', 'A', ['A', 'G'])).toEqual({ copies: 1, certainty: 'certain' });
  });
});

describe('parseCatalogEffect', () => {
  it('reads increase/decrease wording as direction for measurements', () => {
    expect(parseCatalogEffect(row({ effect_estimate_text: '0.098', confidence_interval: '[0.071-0.125] unit increase' }), 'measurement')).toMatchObject({
      direction: 'raises',
      strength: { kind: 'per_allele', value: 0.098, ciLow: 0.071, ciHigh: 0.125, unit: 'unit' },
    });
    expect(parseCatalogEffect(row({ effect_estimate_text: '0.3', confidence_interval: '[0.2-0.4] mmol/L decrease' }), 'measurement')).toMatchObject({
      direction: 'lowers',
      strength: { unit: 'mmol/L' },
    });
    expect(parseCatalogEffect(row({ effect_estimate_text: '-0.2', confidence_interval: '[-0.3--0.1] unit decrease' }), 'measurement').direction).toBe('lowers');
  });
  it('reads a ratio on a condition and sizes it', () => {
    expect(parseCatalogEffect(row({ effect_estimate_text: '1.6', confidence_interval: '[1.4-1.8]' }), 'condition')).toMatchObject({ direction: 'raises', strength: { kind: 'odds_ratio', size: 'large' } });
    expect(parseCatalogEffect(row({ effect_estimate_text: '0.8', confidence_interval: '[0.7-0.9]' }), 'condition')).toMatchObject({ direction: 'lowers', strength: { size: 'moderate' } });
    expect(parseCatalogEffect(row({ effect_estimate_text: '1.05', confidence_interval: '[1.03-1.07]' }), 'condition').strength?.size).toBe('small');
  });
  it('never guesses a direction from a bare number on a measurement', () => {
    expect(parseCatalogEffect(row({ effect_estimate_text: '0.3', confidence_interval: '[0.2-0.4]' }), 'measurement').direction).toBe('unclear');
    expect(parseCatalogEffect(row({ effect_estimate_text: '', confidence_interval: '' }), 'condition').direction).toBe('unclear');
    expect(parseCatalogEffect(row({ effect_estimate_text: '1', confidence_interval: '[0.9-1.1]' }), 'condition').direction).toBe('unclear');
  });
});

describe('classifyLinkedTrait', () => {
  it('separates conditions, lab measures and traits', () => {
    expect(classifyLinkedTrait('type 2 diabetes mellitus')).toBe('condition');
    expect(classifyLinkedTrait('LDL cholesterol measurement')).toBe('measurement');
    expect(classifyLinkedTrait('level of endothelin-1 in blood serum')).toBe('measurement');
    expect(classifyLinkedTrait('body height')).toBe('trait');
    expect(classifyLinkedTrait('chronotype measurement')).toBe('measurement');
    expect(classifyLinkedTrait('bipolar disorder')).toBe('condition');
  });
});

describe('buildLinkedConditions', () => {
  it('groups, dedupes by trait, ranks directional links first, and aligns copies', () => {
    const view = buildLinkedConditions(
      [
        row({}),
        row({ study_accession: 'GCST2', pvalue: 1e-20, effect_estimate_text: '1.3', confidence_interval: '[1.2-1.4]' }),
        row({ trait_name: 'LDL cholesterol', mapped_trait: 'LDL cholesterol measurement', effect_estimate_text: '0.05', confidence_interval: '[0.04-0.06] unit increase' }),
        row({ trait_name: 'Mystery', mapped_trait: 'something odd', effect_estimate_text: '', confidence_interval: '', reported_risk_allele: '?' }),
      ],
      { genotype: 'CT' },
    );
    expect(view.total).toBe(3);
    expect(view.conditions[0]).toMatchObject({ label: 'Type 2 diabetes', direction: 'raises', studyCount: 2, copies: 1, copyCertainty: 'certain' });
    expect(view.conditions[0].bestPvalue).toBe(1e-20);
    expect(view.measurements[0]).toMatchObject({ label: 'LDL cholesterol', direction: 'raises' });
    expect(view.conditions[1].direction).toBe('unclear');
    expect(view.needsRefresh).toBe(false);
  });
  it('reports a refresh is needed when no row has an allele or effect (older database import)', () => {
    const bare: GwasAssociation = { trait_name: 'Height', pvalue: 1e-30 };
    expect(buildLinkedConditions([bare], { genotype: 'AG' }).needsRefresh).toBe(true);
    expect(buildLinkedConditions([], { genotype: 'AG' }).needsRefresh).toBe(false);
  });
  it('drops weak and placeholder rows', () => {
    const view = buildLinkedConditions(
      [row({ pvalue: 1e-6 }), row({ source: 'discovery_catalog_fallback' }), row({ pvalue: null })],
      { genotype: 'CT' },
    );
    expect(view.total).toBe(0);
  });
  it('marks studies that disagree as mixed and keeps a clear majority', () => {
    const mixed = buildLinkedConditions(
      [row({ study_accession: 'a' }), row({ study_accession: 'b', effect_estimate_text: '0.8', confidence_interval: '[0.7-0.9]' })],
      { genotype: 'CT' },
    );
    expect(mixed.conditions[0].direction).toBe('mixed');
    const majority = buildLinkedConditions(
      [1, 2, 3, 4].map((n) => row({ study_accession: `r${n}` })).concat([row({ study_accession: 'x', effect_estimate_text: '0.8', confidence_interval: '[0.7-0.9]' })]),
      { genotype: 'CT' },
    );
    expect(majority.conditions[0].direction).toBe('raises');
  });
  it('limits each group', () => {
    const many = Array.from({ length: 20 }, (_, i) => row({ mapped_trait: `condition ${i}`, trait_name: `Condition ${i}` }));
    expect(buildLinkedConditions(many, { genotype: 'CT' }, { perGroup: 5 }).conditions).toHaveLength(5);
  });
});

describe('plain-language description', () => {
  const view = buildLinkedConditions([row({ effect_estimate_text: '1.4', confidence_interval: '[1.2-1.6]' })], { genotype: 'TT' }, {});
  const entry = view.conditions[0];
  it('states direction, size and copies without jargon', () => {
    expect(describeLinkedEntry(entry)).toBe('The T version goes with higher odds of type 2 diabetes.');
    expect(describeLinkedStrength(entry.strength)).toContain('moderate effect: odds ratio 1.4 per copy');
    expect(describeYourCopies(entry)).toContain('2 copies of the T version');
  });
  it('says so when the strand is assumed and when the direction is unclear', () => {
    expect(describeYourCopies(entry)).toContain('assumes the study and your file list the same strand');
    const unclear = buildLinkedConditions([row({ effect_estimate_text: '', confidence_interval: '' })], { genotype: 'CT' }).conditions[0];
    expect(describeLinkedEntry(unclear)).toContain('do not say which way');
  });
});

describe('real-catalog edge cases', () => {
  it('says the version is not named when the catalog gives wording but no allele, and hides the size', () => {
    const entry = buildLinkedConditions(
      [row({ trait_name: 'Serum ALT', mapped_trait: 'serum alanine aminotransferase amount', reported_risk_allele: 'rs1-?', effect_estimate_text: '0.033', confidence_interval: 'unit increase' })],
      { genotype: 'AG' },
    ).measurements[0];
    expect(entry).toMatchObject({ direction: 'unclear', unclearReason: 'no_allele', strength: null, copies: null });
    expect(describeLinkedEntry(entry)).toBe('This variant is linked to serum ALT; the studies did not say which version drives it.');
  });
  it('only says "odds" for a real odds ratio', () => {
    const quantitative = buildLinkedConditions(
      [row({ trait_name: 'Hypothyroidism', mapped_trait: 'hypothyroidism', effect_estimate_text: '0.0195', confidence_interval: '[0.012-0.027] unit increase' })],
      { genotype: 'CT' },
    ).conditions[0];
    expect(describeLinkedEntry(quantitative)).toBe('The T version goes with a higher chance of hypothyroidism.');
    const measure = buildLinkedConditions(
      [row({ trait_name: 'Mean corpuscular hemoglobin', mapped_trait: 'mean corpuscular hemoglobin', effect_estimate_text: '0.05', confidence_interval: '[0.03-0.06] unit decrease' })],
      { genotype: 'CT' },
    );
    expect(measure.measurements).toHaveLength(1);
    expect(describeLinkedEntry(measure.measurements[0])).toBe('The T version goes with lower mean corpuscular hemoglobin.');
  });
  it('trims the ontology word "measurement" from labels', () => {
    expect(buildLinkedConditions([row({ trait_name: 'LDL cholesterol measurement', mapped_trait: 'LDL cholesterol measurement' })], { genotype: 'CT' }).measurements[0].label).toBe('LDL cholesterol');
  });
});

describe('labels, ranking and frames from the real catalog', () => {
  it('drops unnamed metabolites and multi-trait label lists, and keeps acronyms', () => {
    const view = buildLinkedConditions(
      [
        row({ trait_name: 'X-24337', mapped_trait: 'x-24337' }),
        row({ trait_name: 'Multi-trait analysis', mapped_trait: 'a, b, c, d, e' }),
        row({ trait_name: 'HbA1c', mapped_trait: 'glycated hemoglobin measurement', effect_estimate_text: '0.06', confidence_interval: '[0.05-0.07] unit increase' }),
      ],
      { genotype: 'CT' },
    );
    expect(view.total).toBe(1);
    expect(describeLinkedEntry(view.measurements[0])).toBe('The T version goes with higher HbA1c.');
  });
  it('treats an other-allele study as the same finding, not a disagreement', () => {
    const view = buildLinkedConditions(
      [
        row({ study_accession: 'a', pvalue: 1e-30, reported_risk_allele: 'rs1-T' }),
        row({ study_accession: 'b', reported_risk_allele: 'rs1-C', effect_estimate_text: '0.8', confidence_interval: '[0.7-0.9]' }),
      ],
      { genotype: 'CT' },
    );
    expect(view.conditions[0].direction).toBe('raises');
  });
  it('keeps a p-value of exactly zero (underflow) and ranks replicated traits first', () => {
    const view = buildLinkedConditions(
      [
        row({ study_accession: 'z', pvalue: 0 }),
        row({ study_accession: 'y', pvalue: 0 }),
        row({ trait_name: 'Rare thing', mapped_trait: 'rare thing', study_accession: 'q', pvalue: 1e-100 }),
      ],
      { genotype: 'CT' },
    );
    expect(view.conditions.map((entry) => entry.label)).toEqual(['Type 2 diabetes', 'Rare thing']);
  });
  it('shows an ordered, positive range for a decrease and hides unitless betas on conditions', () => {
    const measure = buildLinkedConditions(
      [row({ trait_name: 'Glucose', mapped_trait: 'glucose measurement', effect_estimate_text: '-0.05', confidence_interval: '[-0.053--0.045] unit decrease' })],
      { genotype: 'CT' },
    ).measurements[0];
    expect(measure.strength).toMatchObject({ ciLow: 0.045, ciHigh: 0.053 });
    const condition = buildLinkedConditions(
      [row({ trait_name: 'Neuropathy', mapped_trait: 'diabetic neuropathy', effect_estimate_text: '0.2', confidence_interval: '[0.19-0.21] unit decrease' })],
      { genotype: 'CT' },
    ).conditions[0];
    expect(condition.strength).toBeNull();
    expect(describeLinkedEntry(condition)).toBe('The T version goes with a lower chance of neuropathy.');
  });
});

describe('label cleanup for catalog naming styles', () => {
  const labelOf = (over: Partial<GwasAssociation>) => buildLinkedConditions([row(over)], { genotype: 'CT' }).conditions[0]?.label;
  it('falls back to the ontology label for questionnaire-style names', () => {
    expect(labelOf({ trait_name: 'biological Father: Diabetes / "Sugar"', mapped_trait: 'family history of diabetes' })).toBe('Family history of diabetes');
  });
  it('strips study tags but keeps meaningful parentheses', () => {
    expect(labelOf({ trait_name: 'Diabetes mellitus (PheCode 250)', mapped_trait: 'diabetes mellitus' })).toBe('Diabetes mellitus');
    expect(labelOf({ trait_name: 'Whole body water mass (UKB data field 23102)', mapped_trait: 'whole body water mass' })).toBeUndefined(); // a measurement, not a condition
    expect(labelOf({ trait_name: 'Menarche (age at onset)', mapped_trait: 'age at menarche' })).toBeUndefined(); // a trait, not a condition
  });
});

describe('buildConvergence', () => {
  const lipid = (allele: string, text = '[0.04-0.06] unit increase') =>
    row({ trait_name: 'LDL cholesterol', mapped_trait: 'LDL cholesterol measurement', reported_risk_allele: `rs-${allele}`, effect_estimate_text: '0.05', confidence_interval: text });
  it('finds traits that several genes point at, counting each gene once and ignoring uncertain carriers', () => {
    const result = buildConvergence([
      { rsid: 'rs1', gene: 'APOB', user_genotype: 'AG', gwas_associations: [lipid('A')] },
      { rsid: 'rs2', gene: 'APOB', user_genotype: 'AG', gwas_associations: [lipid('A')] },
      { rsid: 'rs3', gene: 'PCSK9', user_genotype: 'AG', gwas_associations: [lipid('G')] },
      { rsid: 'rs4', gene: 'LDLR', user_genotype: 'AA', gwas_associations: [lipid('A')] }, // homozygous, strand unknown -> skipped
      { rsid: 'rs5', gene: 'ABCA1', user_genotype: 'AG', gwas_associations: [lipid('A', '[0.04-0.06] unit decrease')] },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ label: 'LDL cholesterol', raising: ['APOB', 'PCSK9'], lowering: ['ABCA1'] });
  });
  it('omits single-gene links and markers the person does not carry', () => {
    expect(buildConvergence([{ rsid: 'rs1', gene: 'APOB', user_genotype: 'AG', gwas_associations: [lipid('A')] }])).toEqual([]);
    expect(buildConvergence([
      { rsid: 'rs1', gene: 'A', user_genotype: 'GG', expected_plus_alleles: ['A', 'G'], gwas_associations: [lipid('A')] },
      { rsid: 'rs2', gene: 'B', user_genotype: 'GG', expected_plus_alleles: ['A', 'G'], gwas_associations: [lipid('A')] },
    ])).toEqual([]);
  });
});
