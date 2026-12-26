/*
Purpose: One ranked "Your summary" per generated report, shared by every tab that shows or sends it.
Problem this solves: the Report tab, the Plan tab, Ask AI and the exports all need the same summary. Each used
to be a place to compute it again. The page also loads those tabs lazily, so it must not import the plan engine
just to build a summary. This module is imported by the tabs themselves and keeps one result per report object.
Inputs: a GeneratedReport (and optionally a plan the caller already derived, to skip one derivation, and the optional
population group the person chose for this profile).
Outputs: the ReportSummary, or null when there is no report. The same object comes back for the same report and the same group.
Notes: Pure and deterministic (the ranking rules live in reportSummary.ts). A new report object (regeneration,
another profile) is a new cache entry, and so is a different population group for the same report (the group is part
of the key, so changing "Ancestry background" recomputes); the old one is garbage collected with its report. Callers must not mutate
the returned summary. No genotype values are read or stored.
*/

import type { GeneratedReport } from '../types/genomics';
import { deriveActionablePlan, type ActionablePlan } from './actionabilityEngine';
import type { AncestryGroup } from './ancestryGroup';
import { buildReportSummary, findingCopyResolverForReport, summaryInputFromPlan } from './reportSummary';
import type { ReportSummary } from './reportSummary.types';

/** One summary per report and population group ('' is "no group chosen"). */
const cache = new WeakMap<object, Map<string, ReportSummary>>();

/** The summary builder's input plus the person's optional population group (the rules read `ancestry`). */
type SummaryInputWithAncestry = Parameters<typeof buildReportSummary>[0] & { ancestry?: AncestryGroup | null };

export function summaryForReport(
  report: GeneratedReport | null | undefined,
  plan?: Pick<ActionablePlan, 'topFindings' | 'diet'> & Partial<Pick<ActionablePlan, 'reviewableFindings'>>,
  ancestry?: AncestryGroup | null,
): ReportSummary | null {
  if (!report) return null;
  const group = ancestry ?? null;
  let byGroup = cache.get(report);
  if (!byGroup) {
    byGroup = new Map();
    cache.set(report, byGroup);
  }
  const key = group ?? '';
  let summary = byGroup.get(key);
  if (!summary) {
    const input: SummaryInputWithAncestry = {
      ...summaryInputFromPlan(plan ?? deriveActionablePlan(report), findingCopyResolverForReport(report)),
      ancestry: group,
    };
    summary = buildReportSummary(input);
    byGroup.set(key, summary);
  }
  return summary;
}
