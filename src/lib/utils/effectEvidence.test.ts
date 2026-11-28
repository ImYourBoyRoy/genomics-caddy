import { describe, expect, it } from 'vitest';
import type { EffectEvidence } from '../types/genomics';
import { effectEvidenceLines, formatEffectEvidence } from './effectEvidence';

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
});
