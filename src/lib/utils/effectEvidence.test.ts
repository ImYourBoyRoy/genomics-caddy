import { describe, expect, it } from 'vitest';
import type { EffectEvidence } from '../types/genomics';
import { clinicalActionabilityLabel, clinicalActionabilityLine, effectEvidenceLines, formatEffectEvidence } from './effectEvidence';

const twoCopies: EffectEvidence = {
  measure: 'OR',
  estimate: 4.57,
  ci_low: 2.35,
  ci_high: 8.89,
  contrast: 'two_copies_vs_none',
  phenotype: 'Rheumatoid-factor-positive rheumatoid arthritis',
  comparison: 'Controls without the allele',
  population: 'Caucasian case-control cohort',
  source_pmid: '15674368',
  verification_status: 'primary_source_checked',
};

describe('effect evidence formatting', () => {
  it('states the measure, interval, contrast, outcome, population and source', () => {
    expect(formatEffectEvidence(twoCopies)).toBe(
      'odds ratio 4.57 (95% CI 2.35-8.89), two copies vs none, vs controls without the allele: Rheumatoid-factor-positive rheumatoid arthritis (Caucasian case-control cohort; PMID 15674368)',
    );
  });

  it('keeps a lower-bound estimate as a lower bound and never invents an interval', () => {
    const line = formatEffectEvidence({
      measure: 'fold_difference',
      estimate: 2,
      estimate_qualifier: 'more_than',
      contrast: 'two_copies_vs_none',
      phenotype: 'Hepatic fat content',
      source_pmid: '18820647',
      verification_status: 'primary_source_checked',
    });
    expect(line).toContain('fold difference more than 2, two copies vs none');
    expect(line).not.toContain('CI');
  });

  it('flags a record that was not source-checked and handles a missing estimate', () => {
    const line = formatEffectEvidence({ measure: 'OR', contrast: 'per_copy', phenotype: 'Trait', verification_status: 'unverified' });
    expect(line).toContain('estimate not stated');
    expect(line).toContain('not source-checked');
  });

  it('puts two-copy estimates first and caps the list', () => {
    const perCopy: EffectEvidence = { ...twoCopies, contrast: 'per_copy', estimate: 1.75, ci_low: 1.46, ci_high: 2.1 };
    const lines = effectEvidenceLines([perCopy, twoCopies, perCopy, perCopy], 3);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('two copies vs none');
  });

  it('prints nothing when no record exists', () => {
    expect(effectEvidenceLines(undefined)).toEqual([]);
    expect(effectEvidenceLines([])).toEqual([]);
  });

  it('writes absolute risks and penetrance as percentages with their follow-up window', () => {
    const line = formatEffectEvidence({
      measure: 'penetrance',
      estimate: 0.284,
      ci_low: 0.188,
      ci_high: 0.402,
      contrast: 'two_copies_vs_none',
      phenotype: 'Iron-overload-related disease, men',
      population: 'Melbourne cohort',
      follow_up: 'about 12 years',
      source_pmid: '18199861',
      verification_status: 'primary_source_checked',
    });
    expect(line).toBe('penetrance 28% (95% CI 19% to 40%), two copies vs none: Iron-overload-related disease, men (Melbourne cohort; follow-up about 12 years; PMID 18199861)');
  });

  it('says when an estimate is stated for the other allele', () => {
    const line = formatEffectEvidence({ ...twoCopies, contrast: 'per_copy', estimate_allele: 'C' });
    expect(line).toContain('per copy, stated for the C allele');
  });

  it('describes clinical actionability separately from effect size', () => {
    expect(clinicalActionabilityLine(null)).toBe('');
    expect(clinicalActionabilityLine({ level: 'none_established', basis: 'Standard screening does not depend on genotype' }))
      .toBe('No clinical action established (Standard screening does not depend on genotype)');
  });

  it('has a compact form that drops the study population and comparison but keeps the outcome and PMID', () => {
    const line = formatEffectEvidence(twoCopies, { compact: true });
    expect(line).toBe('odds ratio 4.57 (95% CI 2.35-8.89), two copies vs none: Rheumatoid-factor-positive rheumatoid arthritis (PMID 15674368)');
    expect(effectEvidenceLines([twoCopies], 1, { compact: true })[0]).toBe(line);
  });

  it('gives the actionability level on its own for compact tables', () => {
    expect(clinicalActionabilityLabel(null)).toBe('');
    expect(clinicalActionabilityLabel({ level: 'confirm_then_discuss', basis: 'Long guideline reasoning that stays on the card' }))
      .toBe('Confirm with a clinical test, then discuss');
  });
});
