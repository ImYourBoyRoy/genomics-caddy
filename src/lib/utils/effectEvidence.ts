import type { ClinicalActionability, EffectEvidence } from '../types/genomics';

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
  absolute_risk: 'absolute risk',
};

const PROPORTION_MEASURES = new Set<EffectEvidence['measure']>(['penetrance', 'absolute_risk']);

function percent(value: number): string {
  const scaled = value * 100;
  return `${Number(scaled.toFixed(scaled < 10 ? 1 : 0))}%`;
}

function number(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

/** One line: "odds ratio 4.57 (95% CI 2.35-8.89), two copies vs none: <phenotype> (<population>; PMID n)". */
export function formatEffectEvidence(record: EffectEvidence, options: { compact?: boolean } = {}): string {
  const proportion = PROPORTION_MEASURES.has(record.measure);
  const show = (value: number) => (proportion ? percent(value) : number(value));
  const estimate = record.estimate === undefined || record.estimate === null
    ? 'estimate not stated'
    : `${record.estimate_qualifier === 'more_than' ? 'more than ' : ''}${show(record.estimate)}`;
  const interval = record.ci_low != null && record.ci_high != null
    ? ` (95% CI ${show(record.ci_low)}${proportion ? ' to ' : '-'}${show(record.ci_high)})`
    : '';
  // Compact lines (summary tables) keep the measure, contrast, outcome, follow-up window and PMID; the study
  // population and comparison group stay on the finding's full card.
  const provenance = [
    options.compact ? '' : record.population,
    record.follow_up ? `follow-up ${record.follow_up}` : '',
    record.source_pmid ? `PMID ${record.source_pmid}` : record.source_doi ? `DOI ${record.source_doi}` : '',
    record.verification_status === 'primary_source_checked' ? '' : 'not source-checked',
  ].filter(Boolean).join('; ');
  const comparison = record.comparison && !options.compact ? `, vs ${record.comparison.charAt(0).toLowerCase()}${record.comparison.slice(1)}` : '';
  const allele = record.estimate_allele ? `, stated for the ${record.estimate_allele} allele` : '';
  return `${MEASURE_LABELS[record.measure]} ${estimate}${interval}, ${CONTRAST_LABELS[record.contrast]}${allele}${comparison}: ${record.phenotype}${provenance ? ` (${provenance})` : ''}`;
}

/** Lines for an export card, most informative first (two-copy before per-copy), capped to keep cards short. */
export function effectEvidenceLines(records: EffectEvidence[] | null | undefined, limit = 4, options: { compact?: boolean } = {}): string[] {
  const order: Record<EffectEvidence['contrast'], number> = { two_copies_vs_none: 0, one_copy_vs_none: 1, per_copy: 2 };
  return [...(records ?? [])]
    .sort((a, b) => order[a.contrast] - order[b.contrast])
    .slice(0, limit)
    .map((record) => formatEffectEvidence(record, options));
}

const ACTIONABILITY_LABELS: Record<ClinicalActionability['level'], string> = {
  guideline_action: 'A named guideline specifies a next step',
  confirm_then_discuss: 'Confirm with a clinical test, then discuss',
  monitoring_context: 'Context for monitoring; no specific action established',
  none_established: 'No clinical action established',
};

/** One line stating what the result lets someone do, and why; empty when none is recorded. */
export function clinicalActionabilityLine(actionability: ClinicalActionability | null | undefined): string {
  if (!actionability) return '';
  return `${ACTIONABILITY_LABELS[actionability.level]} (${actionability.basis})`;
}

/** The level alone ("Confirm with a clinical test, then discuss with a clinician"), for compact tables. */
export function clinicalActionabilityLabel(actionability: ClinicalActionability | null | undefined): string {
  return actionability ? ACTIONABILITY_LABELS[actionability.level] : '';
}
