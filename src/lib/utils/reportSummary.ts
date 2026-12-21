// ./src/lib/utils/reportSummary.ts
/*
Module Docstring:
Purpose: build "Your summary" (ReportSummary, see reportSummary.types.ts): the top five concerns in plain
language and ranked, ranked food picks, goal lenses and a short plain narrative.
Run: call buildReportSummary(summaryInputFromPlan(plan, findingCopyResolverForReport(report))).
Unit-tested by reportSummary.test.ts.
Inputs: the engine's ranked topFindings and the food themes (plan.diet.themes), plus an optional resolver that
returns the existing plain copy for a finding (why it matters, next step).
Outputs: a ReportSummary. Pure and deterministic: the same findings and themes in any order give the same
summary. No genotype value is read or written, and no AI model decides rank.
Policy: reportSummaryRules.ts holds every rule as data with the plain-language policy; AGENTS.md lists it.
Wording: reportSummaryWording.ts builds the plain headline and the first sentence of "why".
Ranking in one line: kind (confirm-first, personal-risk, habit), then signal size (the pack severity class), then
evidence, then independent marker count, then id. Medicine results never take a ranked slot: the top three go to
`medicine_notes`, high-stakes medicines and larger signals first. Every concern needs_clinician (probable or
potential, worth reviewing with a doctor).
This module only re-presents existing findings. It never changes scoring, tiers, confirmation flags or gates.
Selection (rule 10 in reportSummaryRules.ts, helpers in reportSummarySelection.ts): which qualifying personal-risk and
habit cards may fill a slot (typical-person gate, effect-size floor) and the order of personal risks of one size
(an ordering only, never shown). Cards not offered a slot stay in more_concerns_count.
Supplement and activity themes are not used: picks are food, and supplements always carry a clinician caveat.

Note: the ranking reads every reviewable finding (plan.reviewableFindings, falling back to the capped
topFindings for older plan fixtures), so a medicine-heavy top nine cannot hide the personal findings below it.
*/

import type { GeneratedReport } from '../types/genomics';
import type { ActionablePlan, TopFinding } from './actionabilityEngine';
import { getSimpleTierLabel } from './evidence';
import { getCompactSimpleReviewAction, getLaypersonTranslation, getSimpleFindingCopy } from './layperson';
import { isDirectionUnclear } from './planActions';
import { plainConditionName } from './plainReviewCopy';
import { cleanGeneSymbols, evidenceRank, SPECIFIC_MIN_EVIDENCE_RANK } from './recommendationThemes';
import type { RecommendationTheme } from './recommendationThemes.types';
import type { FoodBenefitArea } from './foodGuide.types';
import type {
  AncestryGroup,
  ReportSummary,
  SelectionMarker,
  SummaryConcern,
  SummaryConcernKind,
  SummaryConfidence,
  SummaryFoodPick,
  SummaryLens,
} from './reportSummary.types';
import { buildSummaryNarrative } from './reportSummaryNarrative';
import { areaNextStepOf, buildHeadline, cleanText, compareText, conditionPhraseFrom, type ConditionPhrase, directionKeyOf, directionSentence, displayGenes, riskWhy, subjectKeyOf, vagueSubjectOf } from './reportSummaryWording';
import { burdenOrder, cardQualifiesAsRanked, isAncestryGroup, isCommonInGroup } from './reportSummarySelection';
import {
  AREA_BY_TOPIC,
  BEHAVIOUR_TRAIT_WORDS,
  CONDITION_WORDS,
  CONFIDENCE_RANK,
  CONFIDENCE_WORD,
  EUROPEAN_STUDIES_LINE,
  GENERAL_NEXT_STEP,
  HABIT_TOPICS,
  HIGH_STAKES_MEDICINE_KEYS,
  isEmptyAdvice,
  KIND_COPY,
  KIND_RANK,
  LENS_RULES,
  MEDICINE_DIRECTION_PATTERN,
  MEDICINE_NAMES,
  MEDICINE_OWN_TITLE_NAMES,
  MEDICINE_TOPICS,
  MOST_PEOPLE_CARRY_LINE,
  CLINICAL_INTERPRETATION_CLASSES,
  CLINICAL_STATES,
  NON_CONCERN_TOPICS,
  confirmFirstWhatToDo,
  MIN_QUALIFYING_CONFIDENCE,
  NAMED_MEDICINE_GROUP_KEYS,
  NEEDS_CONFIRMING_WHAT_TO_DO,
  NEEDS_CONFIRMING_WHY,
  PLACEHOLDER_TITLE_PATTERN,
  SCOPED_APPLIES_WHEN,
  SELECTION_RULES,
  SIGNAL_SIZE_RANK,
  SUMMARY_DISCLAIMER,
  SUMMARY_LIMITS,
  VAGUE_SUBJECT_ORDER,
  medicineAppliesWhen,
  medicineWhatToDo,
  signalSizeOfSeverity,
  type MedicineTopic,
  type SignalSize,
} from './reportSummaryRules';

/** The slice of the existing plain finding copy the summary reuses. */
export interface FindingPlainCopy {
  /** The condition the row's own plain translation names in full (conditionPhraseFrom); never invented. */
  condition_phrase?: ConditionPhrase | null;
  signal?: string;
  why_it_matters?: string;
  review_action?: string;
}

export type FindingCopyResolver = (finding: TopFinding) => FindingPlainCopy | undefined;

export interface ReportSummaryInput {
  /** Every reviewable finding, in any order. Rank comes from the rules, not from this order. */
  topFindings: readonly TopFinding[];
  /** Food themes (plan.diet.themes). Only `do` and `limit` themes become picks. */
  foodThemes: readonly RecommendationTheme[];
  /** Existing plain copy for a finding. Without it every concern uses the fixed templates. */
  copyFor?: FindingCopyResolver;
  /**
   * The person's own ancestry background, when they chose one (never guessed from DNA). It only decides how typical
   * a result is for people like them (frequency in their group, SELECTION_RULES). Null or absent: the average of the
   * groups a row lists is used, never EUR.
   */
  ancestry?: AncestryGroup | null;
}

export function summaryInputFromPlan(
  plan: Pick<ActionablePlan, 'topFindings' | 'diet'> & Partial<Pick<ActionablePlan, 'reviewableFindings'>>,
  copyFor?: FindingCopyResolver,
  ancestry?: AncestryGroup | null,
): ReportSummaryInput {
  return { topFindings: plan.reviewableFindings ?? plan.topFindings ?? [], foodThemes: plan.diet?.themes ?? [], copyFor, ...(ancestry ? { ancestry } : {}) };
}

/** Looks up the layperson copy the Review first list already uses, by the finding's marker link id. */
export function findingCopyResolverForReport(report: Pick<GeneratedReport, 'sections'>): FindingCopyResolver {
  const byLinkId = new Map<string, FindingPlainCopy>();
  for (const section of report.sections ?? []) {
    for (const marker of section.markers ?? []) {
      if (byLinkId.has(marker.link_id)) continue;
      const translation = getLaypersonTranslation(marker);
      byLinkId.set(marker.link_id, {
        ...getSimpleFindingCopy(marker, translation),
        // A fallback template says nothing about this row, so only authored copy may name a condition.
        condition_phrase: translation.isFallback || translation.isTemplate ? null : conditionPhraseFrom([translation.simpleMeaning, translation.simpleImpact, translation.signal]),
      });
    }
  }
  return (finding) => byLinkId.get(finding.link_id);
}

// ---------------------------------------------------------------------------
// Small text helpers

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set([...values].map((value) => String(value ?? '').trim()).filter(Boolean))].sort(compareText);
}

function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
}

function firstSentences(text: string, count: number): string {
  return sentencesOf(text).slice(0, count).join(' ');
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

const MAX_SENTENCE_WORDS = 28;

/** True when every sentence is short enough to read easily. */
function isEasyToRead(text: string): boolean {
  return sentencesOf(text).every((sentence) => wordCount(sentence) <= MAX_SENTENCE_WORDS);
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

// ---------------------------------------------------------------------------
// Findings to concerns

function bestTier(tiers: readonly string[]): string {
  let best = '';
  let bestScore = -1;
  for (const tier of tiers) {
    const band = String(tier ?? '').trim().charAt(0).toUpperCase();
    const score = band === 'A' ? 3 : band === 'B' ? 2 : band === 'C' ? 1 : band ? 0 : -1;
    if (score > bestScore || (score === bestScore && tier < best)) {
      best = tier;
      bestScore = score;
    }
  }
  return best;
}

function confidenceOfTier(tier: string): SummaryConfidence {
  const band = String(tier ?? '').trim().charAt(0).toUpperCase();
  return band === 'A' ? 'strong' : band === 'B' ? 'moderate' : 'early';
}

function confidenceOfFinding(finding: TopFinding): SummaryConfidence {
  return confidenceOfTier(bestTier(finding.evidence_tiers ?? []));
}

/** The medicine the finding is about: the engine's named group first, then a drug named in its own text or title. */
function medicineTopicFor(finding: TopFinding): MedicineTopic | undefined {
  return namedGroupTopic(finding) ?? textNamedMedicine(finding) ?? titleNamedMedicine(finding);
}

function groupKeyOf(finding: TopFinding): string {
  return finding.priority_group?.startsWith('clinical-medication:')
    ? finding.priority_group.slice('clinical-medication:'.length)
    : '';
}

/** Only the engine's named medicine groups count. `clinical-medication:<gene>` is a fallback for any clinical-confirmation marker. */
function namedGroupTopic(finding: TopFinding): MedicineTopic | undefined {
  const key = groupKeyOf(finding);
  return key && NAMED_MEDICINE_GROUP_KEYS.has(key) ? MEDICINE_NAMES.find((topic) => topic.key === key) : undefined;
}

function textNamedMedicine(finding: TopFinding): MedicineTopic | undefined {
  const text = [finding.plain_title, finding.variant_name, finding.gene, ...(finding.condition_labels ?? [])].join(' ');
  return MEDICINE_NAMES.find((topic) => topic.pattern.test(text));
}

/** A drug or drug class named by the finding's OWN title or variant name (not its gene or condition labels). */
function titleNamedMedicine(finding: TopFinding): MedicineTopic | undefined {
  const text = [finding.plain_title, finding.variant_name].join(' ');
  return MEDICINE_OWN_TITLE_NAMES.find((topic) => topic.pattern.test(text));
}

/**
 * A real medicine finding: pharmacogenomic (primary topic), in a named medicine group, a drug or drug class named
 * in its own title or variant name (a thiopurine safety row filed under cancer is still a medicine note), or a
 * dose or sensitivity direction together with a named drug (or any pharmacogenomic topic plus a named drug).
 * The engine's "Medication safety check" reason and its gene-named fallback group are NOT enough: they also
 * tag results that only mention an allele or an allergy word.
 */
function isMedicineFinding(finding: TopFinding): boolean {
  if (MEDICINE_TOPICS.has(finding.topic_id)) return true;
  if (namedGroupTopic(finding)) return true;
  if (titleNamedMedicine(finding)) return true;
  const named = textNamedMedicine(finding);
  if (!named) return false;
  const anyPgxTopic = (finding.topic_ids ?? []).some((topic) => MEDICINE_TOPICS.has(topic));
  return anyPgxTopic || MEDICINE_DIRECTION_PATTERN.test(finding.direction_label ?? '');
}

function needsConfirmation(finding: TopFinding): boolean {
  return finding.clinical_confirmation_required
    || finding.actionability_level === 'clinical_confirmation'
    || finding.severity_class === 'confirmation_required';
}

const TRAIT_EFFECTS: ReadonlySet<string> = new Set(['trait', 'no_claim', 'not_applicable']);

function hasRiskDirection(finding: TopFinding): boolean {
  return (finding.effect_directions ?? []).includes('risk');
}

/**
 * A genuinely clinical result: the pack or engine classes it as a clinically actionable variant or a carrier
 * possibility (or the clinical state is confirmed or carrier), and it is not a blood-group or trait-only result.
 * A marker the pack merely flags "needs confirmation" (a behaviour or trait association) is not clinical.
 */
function isClinicalResult(finding: TopFinding): boolean {
  const classes = finding.interpretation_classes ?? [];
  const states = finding.clinical_states ?? [];
  const clinical = classes.some((value) => CLINICAL_INTERPRETATION_CLASSES.has(value)) || states.some((value) => CLINICAL_STATES.has(value));
  if (!clinical || NON_CONCERN_TOPICS.has(finding.topic_id)) return false;
  const effects = finding.effect_directions ?? [];
  return effects.length === 0 || effects.some((effect) => !TRAIT_EFFECTS.has(effect));
}

/** A trait-only result, chosen by field: blood-group topic, trait-only class, or no risk direction. Never a concern. */
function isTraitOnly(finding: TopFinding): boolean {
  if (NON_CONCERN_TOPICS.has(finding.topic_id)) return true;
  const classes = finding.interpretation_classes ?? [];
  if (classes.length > 0 && classes.every((value) => value === 'trait_context')) return true;
  return !isClinicalResult(finding) && !hasRiskDirection(finding);
}

/**
 * A habit result sits only in lifestyle topics (nutrients, sleep and so on). A finding that also appears in a
 * condition topic (for example a diabetes marker listed in both the core and metabolic packs) is a personal risk.
 */
function isHabitOnly(finding: TopFinding): boolean {
  const topics = finding.topic_ids?.length ? finding.topic_ids : [finding.topic_id];
  return topics.every((topic) => HABIT_TOPICS.has(topic));
}

/** Medicine first (never a personal risk), then a genuinely clinical result, then risk versus habit. */
export function classifyFinding(finding: TopFinding): SummaryConcernKind {
  if (isMedicineFinding(finding)) return 'medicine';
  if (needsConfirmation(finding) && isClinicalResult(finding)) return 'confirm-first';
  return hasRiskDirection(finding) && !isHabitOnly(finding) ? 'personal-risk' : 'habit';
}

/** A result the pack flags "needs confirmation" that has no clinical class: not clinical, but not hidden by default. */
function isFlaggedNonClinical(finding: TopFinding): boolean {
  return needsConfirmation(finding) && !isClinicalResult(finding);
}

/**
 * A condition risk, as opposed to a behaviour, trait or addiction-style result, read only from existing fields:
 * a risk direction, a non-lifestyle topic (not habit-only), no trait-only or blood-group class, no behaviour or
 * trait word in the title or condition labels (the behaviour is the subject even when a disease is mentioned
 * downstream, as with a nicotine-dependence marker), and a health-condition word or a named condition label.
 */
export function isConditionRisk(finding: TopFinding): boolean {
  if (!hasRiskDirection(finding) || isTraitOnly(finding) || isHabitOnly(finding)) return false;
  if ((finding.interpretation_classes ?? []).includes('trait_context')) return false;
  const text = [finding.plain_title, ...(finding.condition_labels ?? [])].join(' ');
  if (BEHAVIOUR_TRAIT_WORDS.test(text)) return false;
  return plainConditionName(finding.condition_labels) !== null || CONDITION_WORDS.test(text);
}

/**
 * Rule 1: at least moderate evidence, a risk direction and a stated direction (a clinical result needs the
 * evidence but not a stated direction). Trait-only results and results titled only by a group label
 * ("see the exact result") are not shown; they stay in Review first and the full Report. A result the pack
 * flags "needs confirmation" without a clinical class qualifies only as a condition risk (isConditionRisk);
 * a behaviour, trait or addiction-style one stays hidden so it cannot take a top slot.
 */
function qualifiesAsConcern(finding: TopFinding, kind: SummaryConcernKind): boolean {
  if (finding.priority_urgency === 'favorable' || finding.call_state === 'unknown') return false;
  if (PLACEHOLDER_TITLE_PATTERN.test(finding.plain_title ?? '')) return false;
  if (kind !== 'medicine' && isTraitOnly(finding)) return false;
  if (kind !== 'medicine' && isFlaggedNonClinical(finding) && !(kind === 'personal-risk' && isConditionRisk(finding))) return false;
  if (CONFIDENCE_RANK[confidenceOfFinding(finding)] < CONFIDENCE_RANK[MIN_QUALIFYING_CONFIDENCE]) return false;
  if (kind === 'confirm-first') return true;
  return !isDirectionUnclear(finding.direction_label ?? '');
}

function markerIdsOf(finding: TopFinding): string[] {
  return sortedUnique([finding.link_id, ...(finding.source_marker_ids ?? [])]);
}

interface Candidate {
  id: string;
  kind: SummaryConcernKind;
  confidence: SummaryConfidence;
  tier: string;
  /** Largest signal size among the findings (the pack severity class). */
  size: SignalSize;
  markerCount: number;
  area: string;
  lead: TopFinding;
  findings: TopFinding[];
  medicine?: MedicineTopic;
  /** True when any finding is a pack-flagged "needs confirmation" result with no clinical class. */
  needsConfirming: boolean;
  /** May fill a ranked slot (rule 10: typical-person gate and effect-size floor). False goes to "more results". */
  eligible: boolean;
  /** Ordering number for personal-risk cards (excess copies x ln OR), or null. Compared only, never shown. */
  burden: number | null;
  /** Names only a body area and says the direction depends on the exact result (VAGUE_SUBJECT_ORDER); ordered after specific cards of the same size. */
  vague: boolean;
}

/** The pack severity class as a size, except a clinically flagged, curator-large row at its table copy count (rules file). */
function sizeOfFinding(finding: TopFinding): SignalSize {
  return finding.larger_by_copy_count ? 'larger' : signalSizeOfSeverity(finding.severity_class);
}

function compareFindings(left: TopFinding, right: TopFinding): number {
  return SIGNAL_SIZE_RANK[sizeOfFinding(right)] - SIGNAL_SIZE_RANK[sizeOfFinding(left)]
    || CONFIDENCE_RANK[confidenceOfFinding(right)] - CONFIDENCE_RANK[confidenceOfFinding(left)]
    || markerIdsOf(right).length - markerIdsOf(left).length
    || compareText(left.finding_id, right.finding_id);
}

/** Personal-risk cards with a burden number first (larger first), cards without one after; a tie or a pair with neither is 0. */
function compareBurden(left: Candidate, right: Candidate): number {
  if (left.burden === null && right.burden === null) return 0;
  if (left.burden === null) return 1;
  if (right.burden === null) return -1;
  return right.burden - left.burden;
}

/** A card that names only a body area and says its direction depends on the exact result comes after one that names a condition or claim. */
function compareVagueness(left: Candidate, right: Candidate): number {
  return Number(left.vague) - Number(right.vague);
}

/** Everything but the signal size: vagueness, burden order (personal risks of one size), evidence, then marker count, then id. */
function compareWithoutSize(left: Candidate, right: Candidate): number {
  return compareVagueness(left, right)
    || compareBurden(left, right)
    || CONFIDENCE_RANK[right.confidence] - CONFIDENCE_RANK[left.confidence]
    || right.markerCount - left.markerCount
    || compareText(left.id, right.id);
}

/** Rules 2 and 3: kind, then signal size, then evidence, then marker count, then id. */
function compareCandidates(left: Candidate, right: Candidate): number {
  return KIND_RANK[left.kind] - KIND_RANK[right.kind]
    || SIGNAL_SIZE_RANK[right.size] - SIGNAL_SIZE_RANK[left.size]
    || compareWithoutSize(left, right);
}

/** A named high-stakes medicine. */
function isHighStakesMedicine(candidate: Candidate): boolean {
  return Boolean(candidate.medicine && HIGH_STAKES_MEDICINE_KEYS.has(candidate.medicine.key));
}

/** Rule 4: inside the medicine list a high-stakes medicine or a larger signal first, then size, evidence, markers, id. */
function medicineFirst(candidate: Candidate): number {
  return isHighStakesMedicine(candidate) || candidate.size === 'larger' ? 0 : 1;
}

function compareMedicine(left: Candidate, right: Candidate): number {
  return medicineFirst(left) - medicineFirst(right)
    || SIGNAL_SIZE_RANK[right.size] - SIGNAL_SIZE_RANK[left.size]
    || compareWithoutSize(left, right);
}

function groupKeyFor(finding: TopFinding, kind: SummaryConcernKind): string {
  if (finding.priority_group) return `group:${finding.priority_group}`;
  if (kind === 'medicine') {
    const topic = medicineTopicFor(finding);
    return topic ? `medicine:${topic.key}` : `finding:${finding.finding_id}`;
  }
  if (kind === 'confirm-first') return `finding:${finding.finding_id}`;
  const condition = plainConditionName(finding.condition_labels);
  return condition ? `${kind}:${condition.toLowerCase()}:${directionKeyOf(finding)}` : `finding:${finding.finding_id}`;
}

/** The carried markers of a card as the selection rules read them. A finding with no data counts as one unknown marker. */
function cardSelectionMarkers(findings: readonly TopFinding[]): SelectionMarker[] {
  return findings.flatMap((finding) => finding.selection_markers ?? [{ rsid: finding.rsid, copies: null }]);
}

/**
 * Never held back by the selection rules: any kind but the gated ones, and any clinically flagged, curator-large,
 * promoted-by-copy-count or high-risk result. Fails closed toward showing the result.
 */
function isExemptFromSelectionGates(kind: SummaryConcernKind, findings: readonly TopFinding[]): boolean {
  if (!SELECTION_RULES.gatedKinds.includes(kind)) return true;
  return findings.some((finding) => Boolean(finding.larger_by_copy_count)
    || needsConfirmation(finding)
    || finding.severity_class === 'high_risk'
    || (finding.selection_markers ?? []).some((marker) => marker.large));
}

/** One finding against rule 10 on its own: exempt, or at least one of its carried markers qualifies. */
function findingQualifiesAsRanked(finding: TopFinding, kind: SummaryConcernKind, ancestry: AncestryGroup | null): boolean {
  return cardQualifiesAsRanked(cardSelectionMarkers([finding]), ancestry, isExemptFromSelectionGates(kind, [finding]));
}

function candidateFrom(key: string, kind: SummaryConcernKind, findings: TopFinding[], ancestry: AncestryGroup | null): Candidate {
  const ordered = [...findings].sort(compareFindings);
  const lead = ordered[0];
  const tier = bestTier(ordered.flatMap((finding) => finding.evidence_tiers ?? []));
  const markerIds = new Set(ordered.flatMap(markerIdsOf));
  const related = Math.max(0, ...ordered.map((finding) => finding.related_marker_count ?? 0));
  const area = AREA_BY_TOPIC[lead.topic_id] ?? (lead.topic_id || 'other');
  return {
    id: key.startsWith('finding:') ? `concern:${lead.finding_id}` : `concern:${slug(key)}`,
    kind,
    confidence: confidenceOfTier(tier),
    tier,
    size: ordered.map(sizeOfFinding).reduce((best, size) => (SIGNAL_SIZE_RANK[size] > SIGNAL_SIZE_RANK[best] ? size : best), 'smaller' as SignalSize),
    needsConfirming: kind === 'personal-risk' && ordered.some(isFlaggedNonClinical),
    markerCount: Math.max(markerIds.size, related),
    area,
    lead,
    findings: ordered,
    medicine: kind === 'medicine' ? medicineTopicFor(lead) : undefined,
    eligible: cardQualifiesAsRanked(cardSelectionMarkers(ordered), ancestry, isExemptFromSelectionGates(kind, ordered)),
    burden: kind === 'personal-risk' ? burdenOrder(cardSelectionMarkers(ordered), ancestry) : null,
    vague: VAGUE_SUBJECT_ORDER.kinds.includes(kind) && vagueSubjectOf(lead) !== null,
  };
}

/**
 * Keys under which a personal-risk or habit finding may merge with others of the same kind. Two findings
 * that share any key tell the same story and become one concern: the same gene, the same plain condition
 * and direction, the same subject and direction however the title words it (odds, risk), or the same body-area
 * topic, direction and advice. The direction is compared as higher or lower, never by the label's own wording.
 */
function mergeKeysFor(finding: TopFinding, kind: SummaryConcernKind, copyFor: FindingCopyResolver | undefined): string[] {
  if (kind === 'confirm-first') return [`finding:${finding.finding_id}`];
  if (finding.priority_group || kind === 'medicine') return [groupKeyFor(finding, kind)];
  const keys: string[] = [];
  const gene = cleanGeneSymbols([finding.gene ?? ''])[0];
  if (gene) keys.push(`gene:${gene.toLowerCase()}`);
  const direction = directionKeyOf(finding);
  const condition = plainConditionName(finding.condition_labels);
  if (condition) keys.push(`${kind}:${condition.toLowerCase()}:${direction}`);
  // The same subject and direction under different wording ("atrial fibrillation odds" and "atrial fibrillation risk",
  // or a condition label and a title claim) is one condition, so one card.
  const subject = subjectKeyOf(finding);
  if (subject && direction) keys.push(`${kind}:subject:${subject}:${direction}`);
  // The same area, the same direction and the same advice is the same story told twice.
  const advice = firstSentences(cleanText(copyFor?.(finding)?.review_action), 1).toLowerCase();
  if (direction && advice) {
    for (const topic of new Set([finding.topic_id, ...(finding.topic_ids ?? [])])) {
      if (topic) keys.push(`topic:${kind}:${topic}:${direction}:${advice}`);
    }
  }
  if (keys.length === 0) keys.push(`finding:${finding.finding_id}`);
  return keys;
}

interface Candidates {
  /** Confirm-first, personal-risk and habit, in rank order. */
  ranked: Candidate[];
  /** Medicine results in the order of the medicine list. */
  medicine: Candidate[];
}

function buildCandidates(findings: readonly TopFinding[], copyFor: FindingCopyResolver | undefined, ancestry: AncestryGroup | null): Candidates {
  const qualifying = findings
    .map((finding) => ({ finding, kind: classifyFinding(finding) }))
    .filter(({ finding, kind }) => qualifiesAsConcern(finding, kind));
  // Union-find over shared merge keys, so a chain (same gene, then same topic) ends in one concern.
  const parent = qualifying.map((_, index) => index);
  const find = (index: number): number => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    parent[index] = root;
    return root;
  };
  const owner = new Map<string, number>();
  qualifying.forEach(({ finding, kind }, index) => {
    for (const key of mergeKeysFor(finding, kind, copyFor)) {
      const scoped = `${kind}|${key}`;
      const seen = owner.get(scoped);
      if (seen === undefined) owner.set(scoped, index);
      else parent[find(index)] = find(seen);
    }
  });
  const groups = new Map<number, { kind: SummaryConcernKind; findings: TopFinding[] }>();
  qualifying.forEach(({ finding, kind }, index) => {
    const root = find(index);
    const group = groups.get(root) ?? { kind, findings: [] };
    group.findings.push(finding);
    groups.set(root, group);
  });
  const all = [...groups.values()].map((group) => {
    // Rule 10: a merged concern is built from the findings that pass the selection rules, so a typical-person or
    // small-effect marker does not lend its marker count or lead to a card another marker carries. When none pass,
    // the whole group stays together as one card that is not offered a slot (counted in "more results").
    const passing = group.findings.filter((finding) => findingQualifiesAsRanked(finding, group.kind, ancestry));
    const used = passing.length > 0 ? passing : group.findings;
    const lead = [...used].sort(compareFindings)[0];
    return candidateFrom(groupKeyFor(lead, group.kind), group.kind, used, ancestry);
  });
  return {
    ranked: all.filter((candidate) => candidate.kind !== 'medicine').sort(compareCandidates),
    medicine: all.filter((candidate) => candidate.kind === 'medicine').sort(compareMedicine),
  };
}

/** Rule 7: may `later` take the place of the skipped `skipped`? Same kind, at most one size step smaller and one evidence step weaker. */
function mayReplace(later: Candidate, skipped: Candidate): boolean {
  return later.kind === skipped.kind
    && SIGNAL_SIZE_RANK[skipped.size] - SIGNAL_SIZE_RANK[later.size] <= 1
    && CONFIDENCE_RANK[skipped.confidence] - CONFIDENCE_RANK[later.confidence] <= 1;
}

interface Selection {
  selected: Candidate[];
  /** Candidates kept past the per-area limit because nothing comparable was left. */
  relaxed: Set<string>;
}

/** Rules 7 and 8: at most `maxPerArea` per area, a skipped concern only yields to a comparable one, five in all. */
function selectConcerns(ranked: readonly Candidate[]): Selection {
  const { maxConcerns, maxPerArea } = SUMMARY_LIMITS;
  const chosen = new Set<Candidate>();
  const relaxed = new Set<string>();
  const areaCount = new Map<string, number>();
  let pending: Candidate[] = [];

  const take = (candidate: Candidate, overLimit: boolean): void => {
    if (chosen.size >= maxConcerns || chosen.has(candidate)) return;
    chosen.add(candidate);
    areaCount.set(candidate.area, (areaCount.get(candidate.area) ?? 0) + 1);
    if (overLimit) relaxed.add(candidate.id);
  };

  for (const candidate of ranked) {
    if (chosen.size >= maxConcerns) break;
    const overLimit = candidate.kind !== 'confirm-first' && (areaCount.get(candidate.area) ?? 0) >= maxPerArea;
    if (overLimit) {
      pending.push(candidate);
      continue;
    }
    const blockers = pending.filter((skipped) => !mayReplace(candidate, skipped));
    for (const skipped of blockers) take(skipped, true);
    pending = pending.filter((skipped) => !blockers.includes(skipped));
    take(candidate, false);
  }
  for (const skipped of pending) take(skipped, true);

  return { selected: ranked.filter((candidate) => chosen.has(candidate)), relaxed };
}

/**
 * Did the signal size decide this candidate's place? True ('ahead' or 'behind') when some other candidate of the
 * same kind has a different size and the order without the size would have been the opposite.
 */
function sizeDecision(candidate: Candidate, pool: readonly Candidate[]): 'ahead' | 'behind' | null {
  let behind = false;
  for (const other of pool) {
    if (other === candidate || other.kind !== candidate.kind || other.size === candidate.size) continue;
    const bySize = SIGNAL_SIZE_RANK[other.size] - SIGNAL_SIZE_RANK[candidate.size];
    const without = compareWithoutSize(candidate, other);
    if (bySize < 0 && without > 0) return 'ahead';
    if (bySize > 0 && without < 0) behind = true;
  }
  return behind ? 'behind' : null;
}

function sizeSentence(candidate: Candidate, decision: 'ahead' | 'behind' | null): string {
  if (decision === 'ahead') return ` The effect size in studies decided its place: results with a ${candidate.size} effect come before smaller ones, even when those have stronger evidence or more DNA spots.`;
  if (decision === 'behind') return ` The effect size in studies decided its place: results with a ${candidate.size} effect come after larger ones, even when those have weaker evidence or fewer DNA spots.`;
  return '';
}

function rankingReason(candidate: Candidate, relaxed: boolean, pool: readonly Candidate[]): string {
  const evidence = `${CONFIDENCE_WORD[candidate.confidence]} evidence`;
  const spots = `${candidate.markerCount} DNA ${plural(candidate.markerCount, 'spot', 'spots')}`;
  const base: Record<SummaryConcernKind, string> = {
    'confirm-first': 'A clinic or lab has to check this first, so it comes before everything else.',
    'personal-risk': `A health tendency with ${evidence} and ${spots}. Health tendencies come before habit results.`,
    medicine: `A medicine result with ${evidence}. It is listed apart from the top five because it only matters if you take the medicine.`,
    habit: `An everyday habit result with ${evidence} and ${spots}. It comes after health tendencies.`,
  };
  let reason = base[candidate.kind];
  if (candidate.kind === 'medicine') {
    if (isHighStakesMedicine(candidate)) reason += ' It names a medicine where a mismatch can matter a lot, so it comes first.';
    else if (candidate.size === 'larger') reason += ' Its effect in studies is larger, so it comes first.';
    return reason;
  }
  if (candidate.needsConfirming) reason += ' It still needs confirming, so the card says so.';
  if (candidate.burden !== null) reason += ' Among results of the same size, the ones where you carry more than most people come first. This only sets the order. It is not a risk estimate.';
  if (candidate.vague && pool.some((other) => other !== candidate && other.kind === candidate.kind && other.size === candidate.size && !other.vague)) {
    reason += ' It names only a body area, and its direction depends on your exact result, so it comes after same-size results that name a condition.';
  }
  reason += sizeSentence(candidate, sizeDecision(candidate, pool));
  return relaxed ? `${reason} It is shown even though two results from this body area are already listed, because nothing similar was left.` : reason;
}

/**
 * The sub-line under the headline. It adds to the headline and never repeats it. A confirm-first card says who must
 * confirm it; a personal-risk or habit card says how many DNA spots back it, that it is common, that its direction
 * depends on the exact result, or its body area, then what the size of the effect means for the odds (`riskWhy`).
 * A medicine card, or a card that names nothing, keeps the finding's own plain sentence or the fixed template.
 */
function whyFor(candidate: Candidate, copy: FindingPlainCopy | undefined, ancestry: AncestryGroup | null, headline: string): string {
  const lead = candidate.lead;
  const template = KIND_COPY[candidate.kind].why;
  const leadMarker = lead.selection_markers?.find((marker) => marker.rsid === lead.rsid);
  const common = isCommonInGroup(leadMarker, ancestry);
  let why: string;
  let commonSaid = false;
  if (candidate.kind === 'confirm-first') {
    why = template;
  } else {
    const risk = candidate.kind === 'medicine' ? null : riskWhy(lead, { headline, conditionPhrase: copy?.condition_phrase, size: candidate.size, markerCount: candidate.markerCount, common, kind: candidate.kind });
    if (risk) {
      why = risk.text;
      commonSaid = risk.usedCommonLine;
    } else {
      why = cleanText(directionSentence(lead)) || firstSentences(cleanText(copy?.why_it_matters), 2) || template;
    }
  }
  if (!isEasyToRead(why)) why = template;
  if (common && !commonSaid) why = `${why} ${MOST_PEOPLE_CARRY_LINE}`;
  if (ancestry && ancestry !== 'EUR' && leadMarker?.european_only) why = `${why} ${EUROPEAN_STUDIES_LINE}`;
  return candidate.needsConfirming ? `${why} ${NEEDS_CONFIRMING_WHY}` : why;
}

/**
 * A concrete next step for a personal-risk or habit concern. The existing plain action is kept when it names a
 * test or check; "compare this signal with ..." is not advice, so it gives way to the step for the finding's
 * topic (a blood sugar test, cholesterol and blood pressure, allergy testing and so on), then to the general
 * "ask which test or check fits" line. A habit with no action keeps its fixed food and activity line.
 */
function whatToDoFor(candidate: Candidate, copy: FindingPlainCopy | undefined): string {
  const template = KIND_COPY[candidate.kind].what_to_do;
  if (candidate.kind === 'medicine') return medicineWhatToDo(candidate.medicine?.short);
  if (candidate.kind === 'confirm-first') return confirmFirstWhatToDo(plainConditionName(candidate.lead.condition_labels));
  if (candidate.needsConfirming) return NEEDS_CONFIRMING_WHAT_TO_DO;
  const action = cleanText(copy?.review_action ? getCompactSimpleReviewAction(copy.review_action) : '');
  const first = firstSentences(action, 1);
  const usable = first !== '' && isEasyToRead(first) && !isEmptyAdvice(first);
  if (usable) return first;
  const areaStep = areaNextStepOf(candidate.lead);
  if (candidate.kind === 'personal-risk') return areaStep || GENERAL_NEXT_STEP;
  return first !== '' && !usable ? areaStep || template : template;
}

function appliesWhenFor(candidate: Candidate): string | undefined {
  if (candidate.kind === 'confirm-first') return KIND_COPY['confirm-first'].applies_when;
  if (candidate.kind === 'medicine') return medicineAppliesWhen(candidate.medicine?.name);
  return candidate.lead.applicability_scopes?.length ? SCOPED_APPLIES_WHEN : undefined;
}

function concernFrom(
  candidate: Candidate,
  rank: number,
  relaxed: boolean,
  copyFor: FindingCopyResolver | undefined,
  pool: readonly Candidate[],
  ancestry: AncestryGroup | null,
): SummaryConcern {
  const copy = copyFor?.(candidate.lead);
  const appliesWhen = appliesWhenFor(candidate);
  const genes = displayGenes(candidate.findings.map((finding) => finding.gene));
  // The headline names only the genes of results about the SAME subject as its own words ("atrial fibrillation"); a result
  // merged in because it shares a body area and advice is still a gene of the card (basis_genes), not of the headline.
  const subject = subjectKeyOf(candidate.lead);
  const headlineGenes = subject ? displayGenes(candidate.findings.filter((finding) => subjectKeyOf(finding) === subject).map((finding) => finding.gene)) : [];
  const headline = buildHeadline(candidate.lead, KIND_COPY[candidate.kind].headline, headlineGenes);
  return {
    rank,
    concern_id: candidate.id,
    kind: candidate.kind,
    headline,
    why: whyFor(candidate, copy, ancestry, headline),
    what_to_do: whatToDoFor(candidate, copy),
    ...(appliesWhen ? { applies_when: appliesWhen } : {}),
    confidence: candidate.confidence,
    evidence_label: getSimpleTierLabel(candidate.tier),
    // Every result is a probable or potential tendency and worth reviewing with a clinician. The UI tells the
    // stronger "check first" treatment (confirm-first, medicine) apart by `kind`, not by this flag.
    needs_clinician: true,
    signal_size: candidate.size,
    basis_marker_count: candidate.markerCount,
    basis_genes: genes,
    basis_marker_link_ids: sortedUnique(candidate.findings.flatMap(markerIdsOf)),
    source_finding_ids: sortedUnique(candidate.findings.map((finding) => finding.finding_id)),
    ranking_reason: rankingReason(candidate, relaxed, pool),
  };
}

// ---------------------------------------------------------------------------
// Food picks and lenses

function confidenceOfEvidenceLevel(level: string): SummaryConfidence {
  const rank = evidenceRank(level);
  return rank >= 4 ? 'strong' : rank === 3 ? 'moderate' : 'early';
}

/** 'specific' needs the engine's label and at least moderate evidence; everything else is a general habit. */
function effectiveSpecificity(theme: RecommendationTheme): 'specific' | 'general' {
  return theme.specificity === 'specific' && evidenceRank(theme.evidence_level) >= SPECIFIC_MIN_EVIDENCE_RANK ? 'specific' : 'general';
}

/** Specific before general, then evidence, then marker count, then id. */
function comparePickThemes(left: RecommendationTheme, right: RecommendationTheme): number {
  const specificity = (theme: RecommendationTheme): number => (effectiveSpecificity(theme) === 'specific' ? 0 : 1);
  return specificity(left) - specificity(right)
    || evidenceRank(right.evidence_level) - evidenceRank(left.evidence_level)
    || right.basis_marker_count - left.basis_marker_count
    || compareText(left.theme_id, right.theme_id);
}

/** Concrete foods: the guide's groups taken in turn (so one group cannot fill the list), else the theme's examples. */
function foodsFor(theme: RecommendationTheme): string[] {
  const seen = new Set<string>();
  const foods: string[] = [];
  const add = (food: string): void => {
    const clean = cleanText(food);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key) || foods.length >= SUMMARY_LIMITS.maxFoodsPerPick) return;
    seen.add(key);
    foods.push(clean);
  };
  const groups = theme.guide?.food_groups ?? [];
  if (groups.length > 0) {
    const longest = Math.max(...groups.map((group) => group.foods.length));
    for (let index = 0; index < longest; index += 1) {
      for (const group of groups) if (index < group.foods.length) add(group.foods[index]);
    }
  } else {
    theme.examples.forEach(add);
  }
  return foods;
}

function helpsWith(theme: RecommendationTheme): FoodBenefitArea[] {
  return [...(theme.helps_with ?? theme.guide?.helps_with ?? [])];
}

function pickFrom(theme: RecommendationTheme, polarity: 'eat' | 'limit'): SummaryFoodPick {
  return {
    theme_id: theme.theme_id,
    polarity,
    name: cleanText(theme.headline),
    foods: foodsFor(theme),
    one_line: cleanText(theme.guide?.in_plain_words) || cleanText(theme.summary),
    specificity: effectiveSpecificity(theme),
    confidence: confidenceOfEvidenceLevel(theme.evidence_level),
    helps_with: helpsWith(theme),
    basis_marker_link_ids: [...theme.basis_marker_link_ids],
  };
}

function buildLenses(foodThemes: readonly RecommendationTheme[], candidates: readonly Candidate[]): SummaryLens[] {
  const lenses: SummaryLens[] = [];
  // A medicine result is not a blood sugar, weight, heart or bone concern, so it never switches a lens on.
  const concernFindings = candidates.filter((candidate) => candidate.kind !== 'medicine').flatMap((candidate) => candidate.findings);
  for (const rule of LENS_RULES) {
    const themes = foodThemes.filter((theme) => helpsWith(theme).some((area) => rule.helps_with.includes(area)));
    if (themes.length < SUMMARY_LIMITS.minLensThemes) continue;
    const hasConcern = concernFindings.some((finding) => {
      const topics = [finding.topic_id, ...(finding.topic_ids ?? [])];
      if (topics.some((topic) => rule.concern_topics.includes(topic))) return true;
      return rule.concern_pattern.test([...(finding.condition_labels ?? []), finding.plain_title, ...(finding.health_area_labels ?? [])].join(' '));
    });
    if (!hasConcern) continue;
    lenses.push({
      lens_id: rule.lens_id,
      label: rule.label,
      blurb: rule.blurb,
      theme_ids: themes.slice(0, SUMMARY_LIMITS.maxLensThemes).map((theme) => theme.theme_id),
    });
  }
  return lenses;
}

// ---------------------------------------------------------------------------

/** Build the ranked summary. Pure: no input is changed and the input order does not matter. */
export function buildReportSummary(input: ReportSummaryInput): ReportSummary {
  const ancestry = isAncestryGroup(input.ancestry) ? input.ancestry : null;
  const { ranked, medicine } = buildCandidates(input.topFindings ?? [], input.copyFor, ancestry);
  // Rule 10: a card the typical-person gate or effect-size floor does not pass is not offered a slot, but it stays in
  // `ranked`, so it is counted in more_concerns_count and remains in the full report.
  const { selected, relaxed } = selectConcerns(ranked.filter((candidate) => candidate.eligible));
  const concerns = selected.map((candidate, index) => concernFrom(candidate, index + 1, relaxed.has(candidate.id), input.copyFor, ranked, ancestry));
  const shownMedicine = medicine.slice(0, SUMMARY_LIMITS.maxMedicineNotes);
  const medicineNotes = shownMedicine.map((candidate, index) => concernFrom(candidate, index + 1, false, input.copyFor, medicine, ancestry));

  const foodThemes = (input.foodThemes ?? [])
    .filter((theme) => theme.category === 'food' && (theme.polarity === 'do' || theme.polarity === 'limit'))
    .sort(comparePickThemes);
  const eat = foodThemes.filter((theme) => theme.polarity === 'do').slice(0, SUMMARY_LIMITS.maxEat).map((theme) => pickFrom(theme, 'eat'));
  const limit = foodThemes.filter((theme) => theme.polarity === 'limit').slice(0, SUMMARY_LIMITS.maxLimit).map((theme) => pickFrom(theme, 'limit'));
  const lenses = buildLenses(foodThemes, ranked);

  const medicineNames = [...new Set(shownMedicine.map((candidate) => candidate.medicine?.short ?? 'certain medicines'))];

  return {
    concerns,
    more_concerns_count: ranked.length - selected.length,
    medicine_notes: medicineNotes,
    eat,
    limit,
    lenses,
    narrative: buildSummaryNarrative({
      concerns,
      eat,
      limit,
      lenses,
      more_concerns_count: ranked.length - selected.length,
      medicine_names: medicineNames,
      medicine_qualifying_count: medicine.length,
    }),
    disclaimer: SUMMARY_DISCLAIMER,
  };
}
