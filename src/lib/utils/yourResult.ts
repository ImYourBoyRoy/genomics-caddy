// ./src/lib/utils/yourResult.ts
/**
 * "What do I actually carry here?" for a curated marker, in words a person can use.
 *
 * Why it exists: a finding row that only says "G maps to the common form, A maps to the other" leaves the reader to
 * work out which one they have. This states the two letters from their own file and, when the marker names the allele
 * the finding is about and the call is verified on the pack's strand, how many copies of it they carry.
 *
 * It never guesses. Without a verified call, a single-letter effect allele, and a diploid genotype it says only what the
 * file shows, or nothing. The genotype is the person's own data shown on their own screen; it is never put in exports here.
 */

export interface YourResultInput {
  effect_allele?: string | null;
  normalized_genotype?: string | null;
  user_genotype?: string | null;
  assertion_status?: string | null;
}

export interface YourResult {
  /** The two letters of the call, spaced, for example "G / A". */
  genotype: string;
  /** The effect allele the copy count is about, when known. */
  allele: string | null;
  copies: 0 | 1 | 2 | null;
  /** One short sentence, for example "1 copy of the G version". */
  phrase: string;
}

function lettersOf(value: string | null | undefined): string[] | null {
  const cleaned = (value ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  if (!/^[ACGT]{1,2}$/.test(cleaned)) return null;
  return cleaned.split('');
}

export function describeYourResult(marker: YourResultInput): YourResult | null {
  const letters = lettersOf(marker.normalized_genotype) ?? lettersOf(marker.user_genotype);
  if (!letters) return null;
  const genotype = letters.join(' / ');
  const effect = (marker.effect_allele ?? '').trim().toUpperCase();
  const verified = !marker.assertion_status || marker.assertion_status === 'Verified';
  if (!verified || !/^[ACGT]$/.test(effect) || letters.length !== 2) {
    return { genotype, allele: null, copies: null, phrase: '' };
  }
  const copies = letters.filter((letter) => letter === effect).length as 0 | 1 | 2;
  const phrase = copies === 0 ? `none of the ${effect} version` : `${copies} ${copies === 1 ? 'copy' : 'copies'} of the ${effect} version`;
  return { genotype, allele: effect, copies, phrase };
}
