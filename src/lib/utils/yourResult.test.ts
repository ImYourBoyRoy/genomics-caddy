import { describe, expect, it } from 'vitest';
import { describeYourResult } from './yourResult';

describe('describeYourResult', () => {
  it('counts copies of a single-letter effect allele already on the forward strand', () => {
    expect(
      describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', assertion_status: 'Verified', expected_plus_alleles: ['A', 'G'] }),
    ).toEqual({ genotype: 'A / G', allele: 'A', copies: 1, phrase: '1 copy of the A version' });
    expect(describeYourResult({ effect_allele: 'G', normalized_genotype: 'GG', expected_plus_alleles: ['A', 'G'] })?.phrase).toBe(
      '2 copies of the G version',
    );
    expect(describeYourResult({ effect_allele: 'T', user_genotype: 'CC', expected_plus_alleles: ['C', 'T'] })?.phrase).toBe(
      'none of the T version',
    );
  });

  describe('strand-flipped markers (the curated letter is on the opposite strand)', () => {
    // Curated T, forward set [A, G]: the engine counts A.
    const flipped = { effect_allele: 'T', expected_plus_alleles: ['A', 'G'], assertion_status: 'Verified' };

    it('counts one copy of the forward letter for a heterozygote and names that letter', () => {
      expect(describeYourResult({ ...flipped, normalized_genotype: 'AG' })).toEqual({
        genotype: 'A / G', allele: 'A', copies: 1, phrase: '1 copy of the A version',
      });
      expect(describeYourResult({ ...flipped, normalized_genotype: 'GA' })?.copies).toBe(1);
    });

    it('counts two copies for the homozygote of the forward equivalent', () => {
      expect(describeYourResult({ ...flipped, normalized_genotype: 'AA' })).toEqual({
        genotype: 'A / A', allele: 'A', copies: 2, phrase: '2 copies of the A version',
      });
    });

    it('counts none for the homozygote of the other forward letter, which the curated letter would have read as a hit', () => {
      // Curated C, forward set [G, T]: the engine counts G, so a T/T call carries none of it.
      expect(describeYourResult({ effect_allele: 'C', expected_plus_alleles: ['G', 'T'], normalized_genotype: 'TT' })).toEqual({
        genotype: 'T / T', allele: 'G', copies: 0, phrase: 'none of the G version',
      });
      expect(describeYourResult({ ...flipped, normalized_genotype: 'GG' })?.phrase).toBe('none of the A version');
    });

    it('does not count the curated letter when it appears in the call but the engine counts its complement', () => {
      // Curated A, set [C, T]: engine counts T. A call of C/T has one T; the old logic found no A and said none.
      expect(describeYourResult({ effect_allele: 'A', expected_plus_alleles: ['C', 'T'], normalized_genotype: 'CT' })?.phrase).toBe(
        '1 copy of the T version',
      );
    });

    it('agrees with an engine effect_count that matches', () => {
      expect(describeYourResult({ ...flipped, normalized_genotype: 'AG', effect_count: 1 })?.phrase).toBe('1 copy of the A version');
      expect(describeYourResult({ ...flipped, normalized_genotype: 'AA', effect_count: 2 })?.phrase).toBe('2 copies of the A version');
    });

    it('makes no copy claim when the engine count and the letters disagree', () => {
      expect(describeYourResult({ ...flipped, normalized_genotype: 'AG', effect_count: 2 })).toEqual({
        genotype: 'A / G', allele: null, copies: null, phrase: '',
      });
      expect(describeYourResult({ ...flipped, normalized_genotype: 'GG', effect_count: 1 })?.copies).toBeNull();
    });
  });

  describe('palindromic sites', () => {
    it('takes the effect allele as written when the set holds both letters', () => {
      const set = ['A', 'T'];
      expect(describeYourResult({ effect_allele: 'T', expected_plus_alleles: set, normalized_genotype: 'AT' })?.phrase).toBe(
        '1 copy of the T version',
      );
      expect(describeYourResult({ effect_allele: 'A', expected_plus_alleles: set, normalized_genotype: 'AA' })?.phrase).toBe(
        '2 copies of the A version',
      );
      expect(describeYourResult({ effect_allele: 'C', expected_plus_alleles: ['C', 'G'], normalized_genotype: 'GG' })?.phrase).toBe(
        'none of the C version',
      );
    });
  });

  describe('no forward set', () => {
    it('shows only the letters when neither a set nor an engine count is available', () => {
      expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', assertion_status: 'Verified' })).toEqual({
        genotype: 'A / G', allele: null, copies: null, phrase: '',
      });
      expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', expected_plus_alleles: [] })?.copies).toBeNull();
    });

    it('treats a set that holds neither the effect allele nor its complement as no set', () => {
      expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'CG', expected_plus_alleles: ['C', 'G'] })?.copies).toBeNull();
    });

    it('uses the engine count and names the allele when the call settles which letter was counted', () => {
      // Curated T, call A/G, engine counted one copy: only A can be the counted letter.
      expect(describeYourResult({ effect_allele: 'T', normalized_genotype: 'AG', effect_count: 1 })).toEqual({
        genotype: 'A / G', allele: 'A', copies: 1, phrase: '1 copy of the A version',
      });
      // Curated T, call A/G, engine counted none: only T can be the counted letter.
      expect(describeYourResult({ effect_allele: 'T', normalized_genotype: 'AG', effect_count: 0 })?.phrase).toBe('none of the T version');
    });

    it('stays silent about the allele when the call cannot settle which letter was counted', () => {
      // Curated T with call A/T: both T and its complement A are in the call.
      expect(describeYourResult({ effect_allele: 'T', normalized_genotype: 'AT', effect_count: 1 })?.copies).toBeNull();
      // Curated T with call C/C and none counted: the counted letter could be T or A, neither is in the call.
      expect(describeYourResult({ effect_allele: 'T', normalized_genotype: 'CC', effect_count: 0 })?.copies).toBeNull();
    });
  });

  describe('haploid and ploidy-unresolved calls', () => {
    it('reads one copy written twice as one copy when the engine counted one', () => {
      const result = describeYourResult({
        effect_allele: 'G', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'GG', effect_count: 1, chromosome: 'X',
      });
      expect(result).toEqual({
        genotype: 'G / G', allele: 'G', copies: 1, phrase: '1 copy of the G version (one copy, written twice)',
      });
    });

    it('applies the same rule to a flipped marker on Y or MT', () => {
      expect(
        describeYourResult({ effect_allele: 'C', expected_plus_alleles: ['G', 'T'], normalized_genotype: 'GG', effect_count: 1, chromosome: 'MT' })
          ?.phrase,
      ).toBe('1 copy of the G version (one copy, written twice)');
    });

    it('keeps two copies when the engine counted two (a two-X profile or an autosome)', () => {
      expect(
        describeYourResult({ effect_allele: 'G', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'GG', effect_count: 2, chromosome: 'X' })
          ?.phrase,
      ).toBe('2 copies of the G version');
    });

    it('reports a single-letter haploid call from the engine count', () => {
      expect(describeYourResult({ effect_allele: 'G', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'G', effect_count: 1 })).toEqual({
        genotype: 'G', allele: 'G', copies: 1, phrase: '1 copy of the G version',
      });
      expect(describeYourResult({ effect_allele: 'G', expected_plus_alleles: ['A', 'G'], user_genotype: 'A', effect_count: 0 })?.phrase).toBe(
        'none of the G version',
      );
      expect(describeYourResult({ effect_allele: 'T', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'A', effect_count: 1 })?.phrase).toBe(
        '1 copy of the A version',
      );
    });

    it('without an engine count, does not call a repeated letter on X, Y or MT two copies', () => {
      for (const chromosome of ['X', 'chrY', 'MT', 'M', '23']) {
        const result = describeYourResult({ effect_allele: 'G', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'GG', chromosome });
        expect(result?.copies, chromosome).toBeNull();
        expect(result?.genotype).toBe('G / G');
      }
      // An autosome is diploid, so two copies stand.
      expect(
        describeYourResult({ effect_allele: 'G', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'GG', chromosome: '7' })?.phrase,
      ).toBe('2 copies of the G version');
      // A heterozygote on X is unambiguous.
      expect(
        describeYourResult({ effect_allele: 'G', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'AG', chromosome: 'X' })?.copies,
      ).toBe(1);
    });

    it('without an engine count, makes no claim for a single-letter call', () => {
      expect(describeYourResult({ effect_allele: 'A', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'A' })?.copies).toBeNull();
    });
  });

  it('prefers the normalized genotype over the raw one, as the engine counts the normalized call', () => {
    expect(
      describeYourResult({ effect_allele: 'T', expected_plus_alleles: ['A', 'G'], normalized_genotype: 'AG', user_genotype: 'CT' })?.phrase,
    ).toBe('1 copy of the A version');
  });

  it('shows the letters but makes no copy claim when the call is not verified or the allele is unclear', () => {
    expect(
      describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', expected_plus_alleles: ['A', 'G'], assertion_status: 'UnverifiedOrientation' }),
    ).toEqual({ genotype: 'A / G', allele: null, copies: null, phrase: '' });
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', assertion_status: 'OrientationMismatch', effect_count: 1 })?.copies).toBeNull();
    expect(describeYourResult({ effect_allele: 'del', normalized_genotype: 'AG', expected_plus_alleles: ['A', 'G'] })?.copies).toBeNull();
    expect(describeYourResult({ effect_allele: '', normalized_genotype: 'AG', expected_plus_alleles: ['A', 'G'] })?.copies).toBeNull();
    // An engine count outside 0-2 is not trusted.
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'AG', expected_plus_alleles: ['A', 'G'], effect_count: 3 })?.phrase).toBe(
      '1 copy of the A version',
    );
  });

  it('returns nothing when there is no usable call', () => {
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: '--' })).toBeNull();
    expect(describeYourResult({ effect_allele: 'A', expected_plus_alleles: ['A', 'G'] })).toBeNull();
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: null, user_genotype: null, effect_count: null })).toBeNull();
    expect(describeYourResult({ effect_allele: 'A', normalized_genotype: 'NN', user_genotype: 'II' })).toBeNull();
  });
});
