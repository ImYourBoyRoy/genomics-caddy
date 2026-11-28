import type { EffectEvidence } from '../types/genomics';

/*
Formats curated, source-checked effect sizes for exports. The wording keeps exactly what the study measured
(outcome, comparison, population) so an odds ratio for one disease is never read as a general risk multiplier.
Nothing here estimates or infers a magnitude: a marker with no record prints no effect size.
*/

const CONTRAST_LABELS: Record<EffectEvidence['contrast'], string> = {
  two_copies_vs_none: 'two copies vs none',
  one_copy_vs_none: 'one copy vs none',
  per_copy: 'per copy',
};

const MEASURE_LABELS: Record<EffectEvidence['measure'], string> = {
  OR: 'odds ratio',
  RR: 'relative risk',
  HR: 'hazard ratio',
  beta: 'effect (beta)',
  fold_difference: 'fold difference',
  enzyme_activity: 'enzyme activity',
  penetrance: 'penetrance',
};

function number(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

/** One line: "odds ratio 4.57 (95% CI 2.35-8.89), two copies vs none: <phenotype> (<population>; PMID n)". */
export function formatEffectEvidence(record: EffectEvidence): string {
  const estimate = record.estimate === undefined || record.estimate === null
    ? 'estimate not stated'
    : `${record.estimate_qualifier === 'more_than' ? 'more than ' : ''}${number(record.estimate)}`;
  const interval = record.ci_low != null && record.ci_high != null
    ? ` (95% CI ${number(record.ci_low)}-${number(record.ci_high)})`
    : '';
  const provenance = [
    record.population,
    record.source_pmid ? `PMID ${record.source_pmid}` : record.source_doi ? `DOI ${record.source_doi}` : '',
    record.verification_status === 'primary_source_checked' ? '' : 'not source-checked',
  ].filter(Boolean).join('; ');
  const comparison = record.comparison ? `, vs ${record.comparison.charAt(0).toLowerCase()}${record.comparison.slice(1)}` : '';
  return `${MEASURE_LABELS[record.measure]} ${estimate}${interval}, ${CONTRAST_LABELS[record.contrast]}${comparison}: ${record.phenotype}${provenance ? ` (${provenance})` : ''}`;
}

/** Lines for an export card, most informative first (two-copy before per-copy), capped to keep cards short. */
export function effectEvidenceLines(records: EffectEvidence[] | null | undefined, limit = 3): string[] {
  const order: Record<EffectEvidence['contrast'], number> = { two_copies_vs_none: 0, one_copy_vs_none: 1, per_copy: 2 };
  return [...(records ?? [])]
    .sort((a, b) => order[a.contrast] - order[b.contrast])
    .slice(0, limit)
    .map(formatEffectEvidence);
}
