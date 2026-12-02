import { describe, expect, it } from 'vitest';
import { describeYourResult } from './yourResult';

describe('describeYourResult', () => {
  it('counts copies of a single-letter effect allele on a verified call', () => {
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', assertion_status: 'Verified' })).toEqual({
      genotype: 'A / G', allele: 'A', copies: 1, phrase: '1 copy of the A version',
    });
    expect(describeYourResult({ effect_allele: 'G', normalized_genotype: 'GG' })?.phrase).toBe('2 copies of the G version');
    expect(describeYourResult({ effect_allele: 'T', user_genotype: 'CC' })?.phrase).toBe('none of the T version');
  });

  it('shows the letters but makes no copy claim when the call is not verified or the allele is unclear', () => {
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', assertion_status: 'UnverifiedOrientation' })).toEqual({
      genotype: 'A / G', allele: null, copies: null, phrase: '',
    });
    expect(describeYourResult({ effect_allele: 'del', normalized_genotype: 'AG' })?.copies).toBeNull();
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'A' })?.copies).toBeNull();
  });

  it('returns nothing when there is no usable call', () => {
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: '--' })).toBeNull();
    expect(describeYourResult({ effect_allele: 'A' })).toBeNull();
  });
});
