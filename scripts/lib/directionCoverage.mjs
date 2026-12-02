// ./scripts/lib/directionCoverage.mjs
/**
 * Classifies how a curated marker records "which way does it push the body". Pure: reads one marker object, never
 * genotype data. Used by scripts/audit_direction_coverage.mjs; see that file for what each status means and why the
 * prose check is only a keyword check.
 */

const STRUCTURED_DIRECTIONS = new Set(['higher', 'lower', 'reduced', 'increased', 'sensitivity', 'risk', 'protective', 'trait']);
const CHANGE_WORD = /\b(higher|lower(?:s|ed|ing)?|increase[sd]?|increasing|reduce[sd]?|reducing|reduction|decrease[sd]?|decreasing|elevated|raise[sd]?|raising|lowering|faster|slower|greater|diminish(?:ed|es)?|impair(?:ed|s)?|enhanc(?:ed|es)|(?:loss|gain)[- ]of[- ]function|no[- ]function|decreased function|poor metabolizer|rapid metabolizer|intermediate metabolizer|ultrarapid)\b/i;
// A trait-tagged marker names a category (a blood-group antigen, a hair shape, a chronotype), not a level that goes up or
// down. It is complete when the text maps the allele to that named category.
const CATEGORY_MAPPING = /\b(corresponds to|encodes|distinguishes|defines|(?:is|are|was|were) associated with|sequence associated with|associated antigen|lists [\s\S]{0,120}?(?:alleles?|definitions?))\b/i;
const UNRESOLVED = /direction[^.]{0,50}(unresolved|not established|unavailable|unknown|not assigned)|(unresolved|not established)[^.]{0,30}direction/i;

export function classifyDirection(marker) {
  const records = Array.isArray(marker.effect_evidence) ? marker.effect_evidence : [];
  if (records.some((record) => record.verification_status === 'primary_source_checked' && record.estimate != null)) return 'quantified';
  const copyDirection = marker.report_copy?.direction;
  if (copyDirection && STRUCTURED_DIRECTIONS.has(copyDirection)) return 'structured';
  if (copyDirection === 'context' || copyDirection === 'unresolved' || copyDirection === 'unknown') return 'explicit_unresolved';
  const text = `${marker.interpretation ?? ''} ${marker.report_copy?.simple_impact ?? ''}`;
  if (marker.effect_direction === 'no_claim' || marker.effect_direction === 'not_applicable') return 'guardrail';
  if (CHANGE_WORD.test(text)) return 'prose_direction';
  if (UNRESOLVED.test(text) || marker.effect_direction === 'context_dependent') return 'explicit_unresolved';
  if (marker.effect_direction === 'trait' && CATEGORY_MAPPING.test(text)) return 'categorical_trait';
  return 'generic';
}
