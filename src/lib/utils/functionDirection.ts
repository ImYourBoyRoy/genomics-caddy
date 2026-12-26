// ./src/lib/utils/functionDirection.ts
/**
 * Purpose: Read the enzyme/transporter function direction a marker's own pack text states.
 * Responsibilities:
 * - Decide reduced, increased, or mixed for the marker's own allele.
 * - Ignore clauses about other alleles.
 * - Name the row types that are not one allele (panels, scores, guardrails, research gaps).
 * Key Inputs: a marker interpretation and its variant type.
 * Key Outputs: 'reduced' | 'increased' | 'mixed', or null when no direction is stated.
 * Operational Notes: Keep this file import-free with erasable types only:
 * scripts/audit_directional_copy.mjs loads it directly in Node. Pass pack text, never a shared
 * rsID translation.
 */

export type FunctionDirection = 'reduced' | 'increased' | 'mixed';

const REDUCED_FUNCTION = /(?:reduced|decreased|impaired|no[- ]function|loss[- ]of[- ]function|slower|poor)\s+(?:[a-z0-9-]+\s+){0,3}(?:function|processing|metabolism|activation|uptake|transport|clearance|activity)|reduced[- ]function|no[- ]function|slow[- ]acetylator/i;
const INCREASED_FUNCTION = /(?:increased|enhanced|gain[- ]of[- ]function|faster)\s+(?:[a-z0-9-]+\s+){0,3}(?:function|processing|metabolism|activation|uptake|transport|clearance|activity)|increased[- ]function|gain[- ]function/i;

/**
 * A condition on which other alleles are there, such as "when no-function alleles are absent".
 * It needs both a function-class allele and a presence word, so "when present in a
 * reduced-function diplotype" (about this allele) stays.
 */
const OTHER_ALLELE_CONDITION = /\b(?:when|if|unless|provided(?: that)?)\b[^.!?;,]{0,40}\b(?:no|reduced|decreased|increased|normal|loss[- ]of|gain[- ]of)[- ]function\s+(?:[\w*-]+\s+){0,3}(?:alleles?|variants?|haplotypes?)\b[^.!?;,]{0,40}\b(?:absent|present|missing|carried|inherited|found|detected)\b/gi;

/** The text says this allele works normally by itself; a later direction belongs to a haplotype. */
const NORMAL_ALONE = /\bnormal(?:[- ]range)?\s+(?:[a-z0-9-]+\s+){0,2}(?:function|activity)\b[^.!?;]{0,40}\b(?:alone|by itself|on its own)\b/i;

/** These rows describe a set of alleles or a clinical question, so no single direction fits. */
const NOT_ONE_ALLELE = /panel|guardrail|research_gap|polygenic|prs_|overlay/i;

export function describesOneAllele(variantType?: string | null): boolean {
  return !NOT_ONE_ALLELE.test(variantType || '');
}

export function statedFunctionDirection(
  interpretation: string,
  variantType?: string | null,
): FunctionDirection | null {
  if (!describesOneAllele(variantType)) return null;
  const ownText = interpretation.replace(OTHER_ALLELE_CONDITION, ' ');
  const reduced = REDUCED_FUNCTION.test(ownText);
  const increased = INCREASED_FUNCTION.test(ownText);
  if (!reduced && !increased) return null;
  if ((reduced && increased) || NORMAL_ALONE.test(ownText)) return 'mixed';
  return reduced ? 'reduced' : 'increased';
}
