import { describe, expect, it } from 'vitest';
import type { GeneScreen, GeneScreenEntry } from '../types/genomics';
import { coveragePercent, describeGene, filterGeneScreen, geneScreenCaveat, geneScreenHeadline } from './geneScreen';

const entry = (over: Partial<GeneScreenEntry>): GeneScreenEntry => ({
  gene: 'SYNGAP1',
  conditions: ['complex neurodevelopmental disorder'],
  known_variants: 40,
  testable_variants: 0,
  carried_variants: 0,
  status: 'not_testable',
  ...over,
});

describe('gene screen wording', () => {
  it('never calls an unreadable gene a negative result', () => {
    const text = describeGene(entry({}));
    expect(text.tone).toBe('blind');
    expect(text.headline).toBe('Not covered by your file');
    expect(text.detail).toContain('not a negative result');
    expect(text.detail).toContain('40 known pathogenic variants');
  });

  it('states how much of a partly covered gene was readable and that it does not rule anything out', () => {
    const text = describeGene(entry({ status: 'screened', testable_variants: 20 }));
    expect(text.detail).toContain('20 of 40 known pathogenic variants (50%)');
    expect(text.detail).toContain('does not rule out');
    expect(describeGene(entry({ status: 'limited', testable_variants: 2 })).tone).toBe('limited');
  });

  it('asks for clinical confirmation when a variant is found', () => {
    const text = describeGene(entry({ status: 'variant_found', carried_variants: 1, testable_variants: 3 }));
    expect(text.tone).toBe('found');
    expect(text.headline).toBe('1 variant found');
    expect(text.detail).toContain('clinical test');
  });

  it('calls a one-copy recessive variant a carrier pattern, not an affecting variant', () => {
    const text = describeGene(entry({ status: 'variant_found', carried_variants: 1, carrier_only: true }));
    expect(text.headline).toBe('Carrier pattern found');
    expect(text.detail).toContain('family planning');
  });

  it('describes a sequencing profile without claiming the gene was covered', () => {
    const text = describeGene(entry({ status: 'sequenced', known_variants: 352, testable_variants: 352 }));
    expect(text.headline).toBe('None found in your sequencing');
    expect(text.detail).toContain('only means something if the assay covered this gene');
    expect(text.detail).toContain('other copy-number changes and repeat expansions');
    const screen: GeneScreen = { source: 'sequencing', genes_screened: 10, genes_with_findings: 0, genes_not_testable: 0, entries: [] };
    expect(geneScreenCaveat(screen)).toContain('insertions and deletions');
  });

  it('explains genes ClinVar cannot check from a SNP file', () => {
    expect(describeGene(entry({ status: 'no_reference', known_variants: 0 })).headline).toBe('Cannot be checked from this file');
    const unclear = describeGene(entry({ status: 'coverage_unclear', known_variants: 352, testable_variants: 352, file_calls_in_gene: 0 }));
    expect(unclear.tone).toBe('blind');
    expect(unclear.headline).toBe('No calls here: coverage unclear');
    expect(unclear.detail).toContain('did not cover this gene');
    expect(unclear.detail).not.toMatch(/ruled out|negative result is/i);
  });

  it('keeps one readable variant from rounding to zero', () => {
    expect(coveragePercent({ known_variants: 1000, testable_variants: 1 })).toBe(1);
    expect(coveragePercent({ known_variants: 0, testable_variants: 0 })).toBe(0);
  });
});

describe('gene screen search and summary', () => {
  const entries = [entry({}), entry({ gene: 'TSC2', conditions: ['tuberous sclerosis complex'] })];
  it('finds a gene or a condition regardless of case', () => {
    expect(filterGeneScreen(entries, 'syngap').map((item) => item.gene)).toEqual(['SYNGAP1']);
    expect(filterGeneScreen(entries, 'TUBEROUS').map((item) => item.gene)).toEqual(['TSC2']);
    expect(filterGeneScreen(entries, '  ')).toHaveLength(2);
  });

  it('summarises findings first and always carries the limitation', () => {
    const screen: GeneScreen = { genes_screened: 386, genes_with_findings: 0, genes_not_testable: 300, entries };
    expect(geneScreenHeadline(screen)).toBe('No pathogenic variants found across 386 genes');
    expect(geneScreenHeadline({ ...screen, genes_with_findings: 2 })).toBe('2 genes with a pathogenic variant in your file');
    expect(geneScreenCaveat(screen)).toContain('300 of these genes');
    expect(geneScreenCaveat(screen)).toContain('never rules a syndrome out');
  });
});
