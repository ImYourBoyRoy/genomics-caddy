// ./src/lib/utils/planActions.ts
/*
Purpose: Turn the existing ActionablePlan into one flat, domain-tagged action
list so the Report rows and the Plan tab describe the same next steps.
Run: imported by ReviewFirstList.svelte and PlanView.svelte; unit-tested by
planActions.test.ts.
Inputs: ActionablePlan (deriveActionablePlan) and TopFinding rows.
Outputs: PlanActionItem records, per-finding action lookups, review-first
area groups. Pure functions; no genotype values are read or serialized.
Notes: Wording comes from the authored plan data. This module only routes and
tags it; evidence tiers, avoid lists, and confirmation language are preserved.
Diet, exercise and supplement rows are one per recommendation theme (see
recommendationThemes.ts), so one DNA finding does not fan out into many rows.
*/

import { isStatelessDirectionLabel, type ActionablePlan, type TopFinding } from './actionabilityEngine';
import { buildActivityThemes, buildFoodThemes, buildSupplementThemes } from './recommendationThemes';
import { plainLabTier, plainTestName } from './planRowCopy';
import type { RecommendationTheme, RecommendationThemePolarity } from './recommendationThemes.types';

export const ACTION_DOMAINS = ['tests', 'medicines', 'conditions', 'diet', 'exercise', 'supplements'] as const;
export type ActionDomain = (typeof ACTION_DOMAINS)[number];

export const ACTION_DOMAIN_LABELS: Record<ActionDomain, string> = {
  tests: 'Tests',
  medicines: 'Medicines',
  conditions: 'Conditions',
  diet: 'Diet',
  exercise: 'Exercise',
  supplements: 'Supplements',
};

/** do = lean in, avoid = steer away, discuss = confirm with a professional first. */
export type ActionPolarity = 'do' | 'avoid' | 'discuss';

export interface PlanActionItem {
  id: string;
  domain: ActionDomain;
  polarity: ActionPolarity;
  text: string;
  detail: string;
  /** Marker identifiers (link ids and rsids) that this action is derived from. */
  markerIds: string[];
  genes: string[];
  /** Short evidence label for the evidence meter, when the plan provides one. */
  evidence: string;
  /** The plain words a reader sees for `evidence` (a lab's tier reads "Bring this up with your doctor"); falls back to `evidence`. */
  evidenceText?: string;
  /**
   * Set on diet, exercise and supplement rows: they are one row per theme (a de-duplicated group of
   * recommendations), not one per authored item. The fields below describe that theme.
   */
  themeId?: string;
  /** Up to six distinct example lines (foods, activities, products). */
  examples?: string[];
  /** Number of engine recommendations merged into this row; every one stays in the exports. */
  mergedCount?: number;
  /** Distinct DNA markers behind the row (after de-duplication). */
  markerCount?: number;
  /** True when a clinician or pharmacist should be involved before acting. */
  needsClinician?: boolean;
}

export type PlanActionsByDomain = Record<ActionDomain, PlanActionItem[]>;

function uniqueStrings(values: readonly (string | undefined | null)[]): string[] {
  return [...new Set(values.map((value) => (value ?? '').trim()).filter(Boolean))];
}

/** Theme polarity to row polarity: lean in, steer away ("Best to avoid"), or ask a professional. */
const THEME_ROW_POLARITY: Record<RecommendationThemePolarity, ActionPolarity> = {
  do: 'do',
  limit: 'avoid',
  watch: 'discuss',
};

function themeRow(domain: ActionDomain, theme: RecommendationTheme, text: string, detail: string): PlanActionItem {
  return {
    id: `${domain}:${THEME_ROW_POLARITY[theme.polarity]}:${theme.theme_id}`,
    domain,
    polarity: THEME_ROW_POLARITY[theme.polarity],
    text,
    detail,
    markerIds: uniqueStrings([...theme.basis_marker_link_ids, ...theme.basis_marker_ids]),
    genes: uniqueStrings(theme.basis_genes),
    evidence: theme.evidence_level,
    themeId: theme.theme_id,
    examples: [...theme.examples],
    mergedCount: theme.merged_recommendation_ids.length,
    markerCount: theme.basis_marker_count,
    needsClinician: theme.needs_clinician,
  };
}

/** The plan's themes, or themes built on the spot for a plan that predates them (older fixtures, saved plans). */
function themesFor(plan: ActionablePlan): { food: RecommendationTheme[]; activity: RecommendationTheme[]; supplements: RecommendationTheme[] } {
  return {
    food: plan.diet.themes ?? buildFoodThemes(plan.diet.favorItems ?? [], plan.diet.avoidItems ?? []),
    activity: plan.activity.themes ?? buildActivityThemes(plan.activity.recommendationItems ?? []),
    supplements: plan.supplementThemes ?? buildSupplementThemes(plan.supplements ?? [], plan.supplementAvoid ?? []),
  };
}

/** Flatten the plan into domain-tagged actions. Order within a domain follows the plan. */
export function buildPlanActionItems(plan: ActionablePlan): PlanActionItem[] {
  const items: PlanActionItem[] = [];

  for (const lab of plan.labTests) {
    items.push({
      id: `tests:${lab.canonical_id}`,
      domain: 'tests',
      polarity: lab.tier === 'optional' ? 'do' : 'discuss',
      text: plainTestName(lab.name),
      detail: lab.purpose || lab.reason,
      markerIds: uniqueStrings(lab.basis_marker_ids),
      genes: uniqueStrings(lab.basis_genes),
      evidence: lab.tier,
      evidenceText: plainLabTier(lab.tier),
    });
  }

  for (const pathway of plan.medicationPathways) {
    items.push({
      id: `medicines:${pathway.id}`,
      domain: 'medicines',
      polarity: 'discuss',
      text: pathway.label,
      detail: pathway.detail,
      markerIds: uniqueStrings(pathway.matchedMarkerLinkIds),
      genes: uniqueStrings(pathway.genes),
      evidence: pathway.direction_label,
    });
  }

  for (const condition of plan.conditionEvidence) {
    items.push({
      id: `conditions:${condition.id}`,
      domain: 'conditions',
      polarity: 'discuss',
      text: condition.label,
      detail: condition.plain_meaning,
      markerIds: uniqueStrings(condition.matched_marker_link_ids),
      genes: uniqueStrings(condition.genes),
      evidence: condition.relative_signal_label || condition.evidence_label,
    });
  }

  // Diet, exercise and supplements are one row per theme so one finding does not fan out into many rows.
  const themes = themesFor(plan);
  for (const theme of themes.food) items.push(themeRow('diet', theme, theme.headline, theme.summary));
  for (const theme of themes.activity) items.push(themeRow('exercise', theme, theme.headline, theme.summary));
  for (const theme of themes.supplements) items.push(themeRow('supplements', theme, theme.headline, theme.summary));

  return items;
}

export function groupActionsByDomain(items: readonly PlanActionItem[]): PlanActionsByDomain {
  const grouped = {} as PlanActionsByDomain;
  for (const domain of ACTION_DOMAINS) grouped[domain] = [];
  for (const item of items) grouped[item.domain].push(item);
  return grouped;
}

function findingMarkerIds(finding: TopFinding): Set<string> {
  return new Set(uniqueStrings([finding.link_id, finding.rsid, ...finding.source_marker_ids]));
}

/** Actions whose DNA basis includes this finding, matched by marker id (never by genotype). */
export function actionsForFinding(items: readonly PlanActionItem[], finding: TopFinding): PlanActionItem[] {
  const ids = findingMarkerIds(finding);
  return items.filter((item) => item.markerIds.some((id) => ids.has(id)));
}

/** One representative action per domain so a collapsed row stays scannable. */
export function actionDomainsForFinding(items: readonly PlanActionItem[], finding: TopFinding): ActionDomain[] {
  const present = new Set(actionsForFinding(items, finding).map((item) => item.domain));
  return ACTION_DOMAINS.filter((domain) => present.has(domain));
}

export interface ReviewFirstRow {
  finding: TopFinding;
  /** Rank in the engine's ranked list (1 = strongest). Kept for sorting and tests. */
  rank: number;
  /** Number shown on screen: 1, 2, 3... in the order the rows are read. */
  position: number;
}

export interface ReviewFirstGroup {
  /** Stable key derived from the finding section name. */
  id: string;
  label: string;
  findings: ReviewFirstRow[];
}

export type ReviewConcern = 'high' | 'moderate' | 'low';

function groupRankedFindings(
  entries: readonly { finding: TopFinding; rank: number }[],
  firstPosition: number,
): ReviewFirstGroup[] {
  const groups = new Map<string, ReviewFirstGroup>();
  for (const { finding, rank } of entries) {
    const label = finding.section_name || 'Other findings';
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other';
    const group = groups.get(id) ?? { id, label, findings: [] };
    group.findings.push({ finding, rank, position: 0 });
    groups.set(id, group);
  }
  // Numbers follow the on-screen reading order (group by group), so they never jump around.
  let position = firstPosition;
  const ordered = [...groups.values()];
  for (const group of ordered) {
    for (const row of group.findings) row.position = position++;
  }
  return ordered;
}

/**
 * Group the ranked top findings by report section while keeping global rank
 * order inside each group (a group sorts by its best rank). Each row carries
 * both its engine `rank` and a sequential reading-order `position`.
 */
export function groupFindingsByArea(findings: readonly TopFinding[], limit = 9, firstPosition = 1): ReviewFirstGroup[] {
  return groupRankedFindings(
    findings.slice(0, limit).map((finding, index) => ({ finding, rank: index + 1 })),
    firstPosition,
  );
}

/**
 * True when a direction label cannot say which way the result points: the engine's "stateless" labels
 * (shared predicate), plus trait-only and context-dependent labels.
 */
export function isDirectionUnclear(label: string): boolean {
  return isStatelessDirectionLabel(label) || /trait-associated|varies by context/i.test(label || '');
}

/**
 * True when the finding belongs in the main "Review first" list: its direction is stated (a dose tendency,
 * reduced or increased function, a higher or lower outcome association, a possible sensitivity). There is no
 * exemption for clinical or medication findings: if the card cannot say which way it points, the row goes to
 * the second group, where it stays visible with its count.
 */
export function canSayWhichWayItPoints(finding: TopFinding): boolean {
  return !isDirectionUnclear(finding.direction_label);
}

/** Visual concern: a finding that cannot say which way it points is never drawn with the amber or red accent. */
export function reviewConcernFor(finding: TopFinding): ReviewConcern {
  if (!canSayWhichWayItPoints(finding)) return 'low';
  if (finding.priority_tone === 'danger') return 'high';
  if (finding.priority_tone === 'warning') return 'moderate';
  return 'low';
}

export interface ReviewFirstSections {
  /** Findings whose direction is stated. */
  main: ReviewFirstGroup[];
  /** Findings that cannot say yet (not established, incomplete, varies, trait-only), including medicine and clinical ones; a collapsed second group so nothing disappears. */
  unclear: ReviewFirstGroup[];
  mainCount: number;
  unclearCount: number;
}

/**
 * Split the ranked findings into the main list and the "can't tell yet" list, each grouped by area.
 * At most `limit` findings are shown in total; fewer qualify means fewer rows. Numbers continue
 * from the main list into the second list so they stay sequential in reading order.
 */
export function splitReviewFirst(findings: readonly TopFinding[], limit = 9): ReviewFirstSections {
  const ranked = findings.slice(0, limit).map((finding, index) => ({ finding, rank: index + 1 }));
  const mainEntries = ranked.filter((entry) => canSayWhichWayItPoints(entry.finding));
  const unclearEntries = ranked.filter((entry) => !canSayWhichWayItPoints(entry.finding));
  return {
    main: groupRankedFindings(mainEntries, 1),
    unclear: groupRankedFindings(unclearEntries, mainEntries.length + 1),
    mainCount: mainEntries.length,
    unclearCount: unclearEntries.length,
  };
}

/** Segments (0-4) for the evidence meter from the best tier band among a finding's markers. */
export function evidenceMeterLevel(tiers: readonly string[]): number {
  const levels: Record<string, number> = { A: 4, B: 3, C: 2, D: 1 };
  return tiers.reduce((best, tier) => Math.max(best, levels[String(tier || '').trim().charAt(0).toUpperCase()] ?? 0), 0);
}
