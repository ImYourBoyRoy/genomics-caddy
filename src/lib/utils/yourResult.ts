// ./src/lib/utils/yourResult.ts
/**
 * "What do I actually carry here?" for a curated marker, in words a person can use.
 *
 * Why it exists: a finding row that only says "G maps to the common form, A maps to the other" leaves the reader to
 * work out which one they have. This states the two letters from their own file and, when the call is verified on the
 * pack's strand and the counted allele is known, how many copies of it they carry.
 *
 * It mirrors the Rust report engine (`forward_strand_effect_allele` and `count_effect_alleles` in
 * src-tauri/src/report.rs), because the payload still carries the curated `effect_allele`, which can be written on the
 * opposite strand to the person's file. The engine counts the forward-strand equivalent of it, so this does too:
 *
 * - A verified forward allele set (`expected_plus_alleles`) is the authority. An effect allele already in the set is
 *   used as written; one whose complement is in the set is counted as that complement; palindromic sites (A/T, C/G)
 *   are taken as written. The sentence names the letter as the person's file shows it, never the opposite-strand letter.
 * - The engine's own `effect_count` is preferred for the number, so haploid and ploidy-unresolved calls (X outside the
 *   pseudoautosomal regions, Y, MT: one copy written twice) read as one copy, never as two. Without `effect_count`,
 *   a diploid call is counted locally, and a repeated letter on X, Y or MT is left uncounted because ploidy cannot be
 *   resolved here.
 * - Without a usable forward set the engine falls back to a gene-strand lookup in a local database that the interface
 *   cannot repeat. Then the engine's `effect_count` still gives the number, and the allele is named only when the call
 *   makes it unambiguous; otherwise only the two letters are shown, never a guess.
 * - If the engine's count and the letters disagree in a way ploidy does not explain, no copy claim is made.
 *
 * It never guesses. Without a verified call or a single-letter effect allele it says only what the file shows, or
 * nothing. The genotype is the person's own data shown on their own screen; it is never put in exports here.
 */

export interface YourResultInput {
  effect_allele?: string | null;
  normalized_genotype?: string | null;
  user_genotype?: string | null;
  assertion_status?: string | null;
  /** Verified forward-strand alleles for the site; the authority for which letter the engine counts. */
  expected_plus_alleles?: string[] | null;
  /** The engine's own copy count for the counted allele (0, 1 or 2); preferred over a local count. */
  effect_count?: number | null;
  /** Used only to stop a repeated letter on X, Y or MT from being read as two copies when no engine count exists. */
  chromosome?: string | null;
}

export interface YourResult {
  /** The two letters of the call, spaced, for example "G / A". */
  genotype: string;
  /** The allele the copy count is about, as the person's file shows it (forward strand), when known. */
  allele: string | null;
  copies: 0 | 1 | 2 | null;
  /** One short sentence, for example "1 copy of the G version". */
  phrase: string;
}

const COMPLEMENT: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' };
const HAPLOID_CHROMOSOMES = new Set(['X', '23', 'Y', '24', 'MT', 'M', '25', '26']);

function lettersOf(value: string | null | undefined): string[] | null {
  const cleaned = (value ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  if (!/^[ACGT]{1,2}$/.test(cleaned)) return null;
  return cleaned.split('');
}

/** The engine's rule: a set containing the effect allele keeps it, one containing its complement flips it. */
function forwardAllele(effect: string, expectedPlus: string[] | null | undefined): string | null {
  const set = (expectedPlus ?? []).map((item) => String(item).trim().toUpperCase()).filter(Boolean);
  if (set.includes(effect)) return effect;
  const flipped = COMPLEMENT[effect];
  if (flipped && set.includes(flipped)) return flipped;
  return null;
}

/** With no usable set, name the counted allele from the engine's count only when the call settles which letter it is. */
function nameFromEngineCount(effect: string, letters: string[], count: number): string | null {
  const flipped = COMPLEMENT[effect];
  const candidates = flipped && flipped !== effect ? [effect, flipped] : [effect];
  const fits = candidates.filter((candidate) => (count > 0 ? letters.includes(candidate) : !letters.includes(candidate)));
  return fits.length === 1 ? fits[0] : null;
}

function isHaploidChromosome(chromosome: string | null | undefined): boolean {
  const cleaned = (chromosome ?? '').trim().toUpperCase().replace(/^CHR/, '');
  return HAPLOID_CHROMOSOMES.has(cleaned);
}

function lettersOnly(genotype: string): YourResult {
  return { genotype, allele: null, copies: null, phrase: '' };
}

export function describeYourResult(marker: YourResultInput): YourResult | null {
  const letters = lettersOf(marker.normalized_genotype) ?? lettersOf(marker.user_genotype);
  if (!letters) return null;
  const genotype = letters.join(' / ');
  const effect = (marker.effect_allele ?? '').trim().toUpperCase();
  const verified = !marker.assertion_status || marker.assertion_status === 'Verified';
  if (!verified || !/^[ACGT]$/.test(effect)) return lettersOnly(genotype);

  const engineCount =
    typeof marker.effect_count === 'number' && [0, 1, 2].includes(marker.effect_count) ? marker.effect_count : null;
  const forward = forwardAllele(effect, marker.expected_plus_alleles);
  const allele = forward ?? (engineCount === null ? null : nameFromEngineCount(effect, letters, engineCount));
  if (!allele) return lettersOnly(genotype);

  const local = letters.filter((letter) => letter === allele).length;
  const repeated = letters.length === 2 && letters[0] === letters[1];
  let copies: number;
  let writtenTwice = false;
  if (engineCount !== null) {
    // One copy written twice on a haploid region is the engine's call; anything else that disagrees is not claimed.
    writtenTwice = engineCount === 1 && repeated && local === 2;
    if (engineCount !== local && !writtenTwice) return lettersOnly(genotype);
    copies = engineCount;
  } else {
    if (letters.length !== 2) return lettersOnly(genotype);
    if (repeated && local === 2 && isHaploidChromosome(marker.chromosome)) return lettersOnly(genotype);
    copies = local;
  }

  const phrase =
    copies === 0
      ? `none of the ${allele} version`
      : `${copies} ${copies === 1 ? 'copy' : 'copies'} of the ${allele} version${writtenTwice ? ' (one copy, written twice)' : ''}`;
  return { genotype, allele, copies: copies as 0 | 1 | 2, phrase };
}
