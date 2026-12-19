/*
Purpose: One ranked "Your summary" per generated report, shared by every tab that shows or sends it.
Problem this solves: the Report tab, the Plan tab, Ask AI and the exports all need the same summary. Each used
to be a place to compute it again. The page also loads those tabs lazily, so it must not import the plan engine
just to build a summary. This module is imported by the tabs themselves and keeps one result per report object.
Inputs: a GeneratedReport (and optionally a plan the caller already derived, to skip one derivation).
Outputs: the ReportSummary, or null when there is no report. The same object comes back for the same report.
Notes: Pure and deterministic (the ranking rules live in reportSummary.ts). A new report object (regeneration,
another profile) is a new cache entry; the old one is garbage collected with its report. Callers must not mutate
the returned summary. No genotype values are read or stored.
*/

import type { GeneratedReport } from '../types/genomics';
import { deriveActionablePlan, type ActionablePlan } from './actionabilityEngine';
import { buildReportSummary, findingCopyResolverForReport, summaryInputFromPlan } from './reportSummary';
import type { ReportSummary } from './reportSummary.types';

const cache = new WeakMap<object, ReportSummary>();

export function summaryForReport(
  report: GeneratedReport | null | undefined,
  plan?: Pick<ActionablePlan, 'topFindings' | 'diet'> & Partial<Pick<ActionablePlan, 'reviewableFindings'>>,
): ReportSummary | null {
  if (!report) return null;
  let summary = cache.get(report);
  if (!summary) {
    summary = buildReportSummary(
      summaryInputFromPlan(plan ?? deriveActionablePlan(report), findingCopyResolverForReport(report)),
    );
    cache.set(report, summary);
  }
  return summary;
}
