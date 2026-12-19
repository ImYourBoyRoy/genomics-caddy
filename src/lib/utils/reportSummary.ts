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
This module only re-presents existing findings. It never changes scoring, tiers, confirmation flags or gates.
Supplement and activity themes are not used: picks are food, and supplements always carry a clinician caveat.

Note: the ranking reads every reviewable finding (plan.reviewableFindings, falling back to the capped
topFindings for older plan fixtures), so a medicine-heavy top nine cannot hide the personal findings below it.
*/

import type { GeneratedReport } from '../types/genomics';
import type { ActionablePlan, TopFinding } from './actionabilityEngine';
import { getSimpleTierLabel } from './evidence';
import { getCompactSimpleReviewAction, getLaypersonTranslation, getSimpleFindingCopy } from './layperson';
import { isDirectionUnclear } from './planActions';
import { plainConditionName, plainDirectionSentence, plainHeadlineFor } from './plainReviewCopy';
import { cleanGeneSymbols, evidenceRank, SPECIFIC_MIN_EVIDENCE_RANK } from './recommendationThemes';
import type { RecommendationTheme } from './recommendationThemes.types';
import type { FoodBenefitArea } from './foodGuide.types';
import type {
  ReportSummary,
  SummaryConcern,
  SummaryConcernKind,
  SummaryConfidence,
  SummaryFoodPick,
  SummaryLens,
} from './reportSummary.types';
import { buildSummaryNarrative } from './reportSummaryNarrative';
import {
  AREA_BY_TOPIC,
  CONFIDENCE_RANK,
  CONFIDENCE_WORD,
  GENOTYPE_LIKE_PATTERN,
  HABIT_TOPICS,
  KIND_COPY,
  KIND_RANK,
  LENS_RULES,
  MEDICINE_DIRECTION_PATTERN,
  MEDICINE_NAMES,
  MEDICINE_TOPICS,
  CLINICAL_INTERPRETATION_CLASSES,
  CLINICAL_STATES,
  NON_CONCERN_TOPICS,
  confirmFirstWhatToDo,
  MIN_QUALIFYING_CONFIDENCE,
  NAMED_MEDICINE_GROUP_KEYS,
  PLACEHOLDER_TITLE_PATTERN,
  SCOPED_APPLIES_WHEN,
  SUMMARY_DISCLAIMER,
  SUMMARY_LIMITS,
  medicineAppliesWhen,
  medicineWhatToDo,
  type MedicineTopic,
} from './reportSummaryRules';

/** The slice of the existing plain finding copy the summary reuses. */
export interface FindingPlainCopy {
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
}

export function summaryInputFromPlan(
  plan: Pick<ActionablePlan, 'topFindings' | 'diet'> & Partial<Pick<ActionablePlan, 'reviewableFindings'>>,
  copyFor?: FindingCopyResolver,
): ReportSummaryInput {
  return { topFindings: plan.reviewableFindings ?? plan.topFindings ?? [], foodThemes: plan.diet?.themes ?? [], copyFor };
}

/** Looks up the layperson copy the Review first list already uses, by the finding's marker link id. */
export function findingCopyResolverForReport(report: Pick<GeneratedReport, 'sections'>): FindingCopyResolver {
  const byLinkId = new Map<string, ReturnType<typeof getSimpleFindingCopy>>();
  for (const section of report.sections ?? []) {
    for (const marker of section.markers ?? []) {
      if (!byLinkId.has(marker.link_id)) byLinkId.set(marker.link_id, getSimpleFindingCopy(marker, getLaypersonTranslation(marker)));
    }
  }
  return (finding) => byLinkId.get(finding.link_id);
}

// ---------------------------------------------------------------------------
// Small text helpers

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set([...values].map((value) => String(value ?? '').trim()).filter(Boolean))].sort(compareText);
}

/** Collapse spaces; returns '' for text that looks like a genotype so it can never reach the reader. */
function cleanText(text: string | undefined | null): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return GENOTYPE_LIKE_PATTERN.test(clean) ? '' : clean;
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

function capHeadline(text: string): string {
  const max = SUMMARY_LIMITS.maxHeadlineChars;
  if (text.length <= max) return text;
  const dash = text.indexOf(' — ');
  if (dash > 0 && dash <= max) return text.slice(0, dash).trim();
  const cut = text.slice(0, max - 3);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).trim()}...`;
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

/** The medicine the finding is about: the engine's named group first, then a drug named in its own text. */
function medicineTopicFor(finding: TopFinding): MedicineTopic | undefined {
  return namedGroupTopic(finding) ?? textNamedMedicine(finding);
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

/**
 * A real medicine finding: pharmacogenomic (primary topic), in a named medicine group, or a dose or
 * sensitivity direction together with a named drug (or any pharmacogenomic topic plus a named drug).
 * The engine's "Medication safety check" reason and its gene-named fallback group are NOT enough: they also
 * tag results that only mention an allele or an allergy word.
 */
function isMedicineFinding(finding: TopFinding): boolean {
  if (MEDICINE_TOPICS.has(finding.topic_id)) return true;
  if (namedGroupTopic(finding)) return true;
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

/**
 * Rule 1: at least moderate evidence, a risk direction and a stated direction (a clinical result needs the
 * evidence but not a stated direction). Trait-only results and results titled only by a group label
 * ("see the exact result") are not shown; they stay in Review first and the full Report.
 */
function qualifiesAsConcern(finding: TopFinding, kind: SummaryConcernKind): boolean {
  if (finding.priority_urgency === 'favorable' || finding.call_state === 'unknown') return false;
  if (PLACEHOLDER_TITLE_PATTERN.test(finding.plain_title ?? '')) return false;
  if (kind !== 'medicine' && isTraitOnly(finding)) return false;
  // The pack flags many trait and behaviour markers "needs confirmation". Without a clinical class that is not a
  // clinical result, so it is not a top concern; it stays in Review first and the full Report.
  if (kind !== 'medicine' && needsConfirmation(finding) && !isClinicalResult(finding)) return false;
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
  markerCount: number;
  area: string;
  lead: TopFinding;
  findings: TopFinding[];
  medicine?: MedicineTopic;
}

function compareFindings(left: TopFinding, right: TopFinding): number {
  return CONFIDENCE_RANK[confidenceOfFinding(right)] - CONFIDENCE_RANK[confidenceOfFinding(left)]
    || markerIdsOf(right).length - markerIdsOf(left).length
    || compareText(left.finding_id, right.finding_id);
}

/** Rules 2 and 3: kind, then evidence, then marker count, then id. */
function compareCandidates(left: Candidate, right: Candidate): number {
  return KIND_RANK[left.kind] - KIND_RANK[right.kind]
    || CONFIDENCE_RANK[right.confidence] - CONFIDENCE_RANK[left.confidence]
    || right.markerCount - left.markerCount
    || compareText(left.id, right.id);
}

function groupKeyFor(finding: TopFinding, kind: SummaryConcernKind): string {
  if (finding.priority_group) return `group:${finding.priority_group}`;
  if (kind === 'medicine') {
    const topic = medicineTopicFor(finding);
    return topic ? `medicine:${topic.key}` : `finding:${finding.finding_id}`;
  }
  if (kind === 'confirm-first') return `finding:${finding.finding_id}`;
  const condition = plainConditionName(finding.condition_labels);
  return condition ? `${kind}:${condition.toLowerCase()}:${String(finding.direction_label ?? '').toLowerCase()}` : `finding:${finding.finding_id}`;
}

function candidateFrom(key: string, kind: SummaryConcernKind, findings: TopFinding[]): Candidate {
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
    markerCount: Math.max(markerIds.size, related),
    area,
    lead,
    findings: ordered,
    medicine: kind === 'medicine' ? medicineTopicFor(lead) : undefined,
  };
}

/**
 * Keys under which a personal-risk or habit finding may merge with others of the same kind. Two findings
 * that share any key tell the same story and become one concern: the same gene, the same plain condition
 * and direction, or the same body-area topic, direction and advice.
 */
function mergeKeysFor(finding: TopFinding, kind: SummaryConcernKind, copyFor: FindingCopyResolver | undefined): string[] {
  if (kind === 'confirm-first') return [`finding:${finding.finding_id}`];
  if (finding.priority_group || kind === 'medicine') return [groupKeyFor(finding, kind)];
  const keys: string[] = [];
  const gene = cleanGeneSymbols([finding.gene ?? ''])[0];
  if (gene) keys.push(`gene:${gene.toLowerCase()}`);
  const direction = String(finding.direction_label ?? '').trim().toLowerCase();
  const condition = plainConditionName(finding.condition_labels);
  if (condition) keys.push(`${kind}:${condition.toLowerCase()}:${direction}`);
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

function buildCandidates(findings: readonly TopFinding[], copyFor: FindingCopyResolver | undefined): Candidate[] {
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
  return [...groups.values()]
    .map((group) => {
      const lead = [...group.findings].sort(compareFindings)[0];
      return candidateFrom(groupKeyFor(lead, group.kind), group.kind, group.findings);
    })
    .sort(compareCandidates);
}

/** Rule 7: may `later` take the place of the skipped `skipped`? Same kind and at most one evidence step weaker. */
function mayReplace(later: Candidate, skipped: Candidate): boolean {
  return later.kind === skipped.kind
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

function rankingReason(candidate: Candidate, relaxed: boolean): string {
  const evidence = `${CONFIDENCE_WORD[candidate.confidence]} evidence`;
  const markers = `${candidate.markerCount} ${plural(candidate.markerCount, 'marker', 'markers')}`;
  const base: Record<SummaryConcernKind, string> = {
    'confirm-first': 'Needs a clinic or lab check first, so it ranks above everything else.',
    'personal-risk': `Personal risk with ${evidence} and ${markers}; it ranks above medicine and habit results.`,
    medicine: `Medicine result with ${evidence}; it ranks below personal risks because it only matters if you take the medicine.`,
    habit: `Habit result with ${evidence} and ${markers}; it ranks below risks and medicine results.`,
  };
  return relaxed ? `${base[candidate.kind]} Kept past the two-per-area limit because nothing comparable was left.` : base[candidate.kind];
}

/** 'higher' or 'lower' when the direction label is an outcome association, else null. */
function outcomeDirection(finding: TopFinding): 'higher' | 'lower' | null {
  const label = String(finding.direction_label ?? '').trim().toLowerCase();
  return label.startsWith('higher outcome') ? 'higher' : label.startsWith('lower outcome') ? 'lower' : null;
}

/** The generated "Higher in studies — <topic>" lead-in (and its siblings) in front of a topic. */
const TITLE_LEAD_IN = /^(higher|lower) in studies\s+[—-]\s+|^(?:effect varies by situation|linked to a trait|trait-associated|direction varies by context)\s+[—-]\s+/i;
/** A tail after the topic that only says the direction is unclear or generic; it is not part of the subject. */
const TOPIC_BOILERPLATE_TAIL = /direction\s+(?:depends|varies|unresolved|not)|not a personal|does not show|depends on the exact/i;

interface TitleSubject {
  /** Direction read from the title lead-in or the direction label. */
  direction: 'higher' | 'lower' | null;
  /** A self-describing phrase ("higher diabetes odds in studies"), or '' when the title has none. */
  claim: string;
  /** The topic the result is about ("Blood sugar, insulin, appetite and weight"), or '' when there is none. */
  topic: string;
}

function lowerStart(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

/**
 * What the engine's own plain title says the result is about. The real titles look like
 * "Higher in studies — Blood sugar, insulin, appetite and weight — direction depends on the exact result",
 * "Higher in studies — SORT1 region — lower LDL cholesterol in studies" or "SLC30A8 C — higher diabetes odds in
 * studies". A truncated sentence, a too-long sentence, or a bare direction is not a subject.
 */
function titleSubject(finding: TopFinding): TitleSubject {
  const title = cleanText(finding.plain_title);
  const lead = title.match(TITLE_LEAD_IN);
  const direction = lead?.[1] ? (lead[1].toLowerCase() as 'higher' | 'lower') : outcomeDirection(finding);
  const rest = lead ? title.slice(lead[0].length).trim() : title;
  if (!rest || /…|\.\.\.$/.test(rest) || lacksSubject(rest)) return { direction, claim: '', topic: '' };
  const parts = rest.split(/\s+[—-]\s+/).map((part) => part.trim()).filter(Boolean);
  const tail = parts.length > 1 ? parts[parts.length - 1] : '';
  if (tail && TOPIC_BOILERPLATE_TAIL.test(tail)) {
    const topic = parts.slice(0, -1).join(' — ');
    return { direction, claim: '', topic: topic.length <= 70 && !lacksSubject(topic) ? topic : '' };
  }
  if (tail && /\b(?:higher|lower)\b.*\bin studies$/i.test(tail) && tail.length <= 70) {
    return { direction, claim: tail, topic: '' };
  }
  if (/\b(?:higher|lower)\b.*\bin studies$/i.test(rest) && rest.length <= 70 && lead) return { direction, claim: rest, topic: '' };
  return { direction, claim: '', topic: lead && rest.length <= 70 ? rest : '' };
}

/**
 * The plain sentence for the direction. It names what the card is about, from the first of: the finding's
 * condition, the claim in its own title, its topic, or its body area. Only when none exists is the existing
 * generic sentence kept.
 */
function directionSentence(finding: TopFinding): string {
  const condition = plainConditionName(finding.condition_labels);
  const subject = titleSubject(finding);
  const direction = outcomeDirection(finding) ?? subject.direction;
  const tail = 'It shifts the odds; it does not decide the outcome.';
  if (condition && direction) return `Studies link this to ${direction} odds of ${condition}. ${tail}`;
  if (subject.claim) return `Studies link this to ${lowerStart(subject.claim).replace(/\s+in studies$/i, '')}. ${tail}`;
  if (direction && outcomeDirection(finding)) {
    if (subject.topic) return `Studies link this to a ${direction} tendency for ${lowerStart(subject.topic)}. ${tail}`;
    const area = areaNameOf(finding);
    if (area) return `Studies link this to a ${direction} tendency in the area of ${area}. ${tail}`;
  }
  return plainDirectionSentence(finding.direction_label ?? '', condition) ?? '';
}

function whyFor(candidate: Candidate, copy: FindingPlainCopy | undefined): string {
  const lead = candidate.lead;
  const direction = cleanText(directionSentence(lead));
  const reused = direction || firstSentences(cleanText(copy?.why_it_matters), 2);
  const template = KIND_COPY[candidate.kind].why;
  let why: string;
  if (candidate.kind === 'confirm-first') {
    const first = firstSentences(reused, 1);
    why = first ? `${first} It needs a check first and is not a diagnosis.` : template;
  } else {
    why = reused || template;
  }
  if (candidate.kind !== 'medicine' && candidate.findings.length > 1) why = `${why} Several results in your DNA point the same way.`;
  return isEasyToRead(why) ? why : template;
}

function whatToDoFor(candidate: Candidate, copy: FindingPlainCopy | undefined): string {
  const template = KIND_COPY[candidate.kind].what_to_do;
  if (candidate.kind === 'medicine') return medicineWhatToDo(candidate.medicine?.short);
  if (candidate.kind === 'confirm-first') return confirmFirstWhatToDo(plainConditionName(candidate.lead.condition_labels));
  const action = cleanText(copy?.review_action ? getCompactSimpleReviewAction(copy.review_action) : '');
  const first = firstSentences(action, 1);
  return first && isEasyToRead(first) ? first : template;
}

/** Words that, alone, say which way a result points but not what it is about. */
const DIRECTION_ONLY_WORDS: ReadonlySet<string> = new Set([
  'higher', 'lower', 'increased', 'reduced', 'raised', 'stronger', 'weaker', 'outcome', 'association', 'odds',
  'likelihood', 'risk', 'tendency', 'signal', 'in', 'studies', 'of', 'the', 'a', 'and', 'result', '—', '-',
]);

/** True for a headline with no subject ("Higher in studies"): only direction words, or nothing. */
function lacksSubject(headline: string): boolean {
  const words = headline.toLowerCase().split(/[\s,.;:]+/).filter(Boolean);
  return words.every((word) => DIRECTION_ONLY_WORDS.has(word));
}

/** A readable area name from the finding's section labels, or '' when there is none. */
function areaNameOf(finding: TopFinding): string {
  const label = (finding.health_area_labels ?? []).map((value) => cleanText(value)).find((value) => value.length > 0 && value.length <= 60);
  return label ?? '';
}

/**
 * A headline built from the finding's own fields when its plain title says only which way it points. Order:
 * gene and condition, the claim or topic in the title, gene and body area, gene alone, the variant name, and
 * last the fixed kind template. It never lacks a subject.
 */
function subjectHeadline(candidate: Candidate): string {
  const lead = candidate.lead;
  const gene = cleanGeneSymbols([lead.gene ?? ''])[0] ?? '';
  const condition = plainConditionName(lead.condition_labels);
  const subject = titleSubject(lead);
  const direction = outcomeDirection(lead) ?? subject.direction;
  const way = direction ? `${direction} in studies` : '';
  if (condition) {
    const link = direction ? `${direction} odds of ${condition} in studies` : `linked to ${condition} in studies`;
    return gene ? `${gene} — ${link}` : `${link.charAt(0).toUpperCase()}${link.slice(1)}`;
  }
  if (subject.claim) {
    return gene && !subject.claim.toLowerCase().includes(gene.toLowerCase()) ? `${gene} — ${lowerStart(subject.claim)}` : sentenceCase(subject.claim);
  }
  if (subject.topic) {
    const text = way ? `${way}: ${lowerStart(subject.topic)}` : subject.topic;
    return gene ? `${gene} — ${text}` : sentenceCase(text);
  }
  const area = areaNameOf(lead);
  if (gene && area) return way ? `${gene} — ${way} (${area})` : `${gene} — ${area} result`;
  if (gene) return way ? `${gene} — ${way}` : `${gene} — a result worth a closer look`;
  if (area) return way ? `${sentenceCase(way)} (${area})` : `${area} result`;
  const variant = cleanText(lead.variant_name);
  return variant && !/^rs\d+$/i.test(variant) ? variant : KIND_COPY[candidate.kind].headline;
}

function sentenceCase(text: string): string {
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
}

/**
 * The card's headline. A title that already names its subject is kept. A generated lead-in ("Higher in
 * studies — <topic>") is read for its topic and rebuilt from the gene, because the shared headline helper
 * only knows the older "Higher association in studies" wording and would leave a bare direction.
 */
function headlineFor(candidate: Candidate): string {
  const lead = candidate.lead;
  const headline = cleanText(plainHeadlineFor({ plain_title: lead.plain_title, gene: lead.gene, direction_label: lead.direction_label }));
  const generated = TITLE_LEAD_IN.test(headline);
  const text = headline && !generated && !lacksSubject(headline) && headline.length <= SUMMARY_LIMITS.maxHeadlineChars
    ? headline
    : cleanText(subjectHeadline(candidate));
  return capHeadline(text || KIND_COPY[candidate.kind].headline);
}

function appliesWhenFor(candidate: Candidate): string | undefined {
  if (candidate.kind === 'confirm-first') return KIND_COPY['confirm-first'].applies_when;
  if (candidate.kind === 'medicine') return medicineAppliesWhen(candidate.medicine?.name);
  return candidate.lead.applicability_scopes?.length ? SCOPED_APPLIES_WHEN : undefined;
}

function concernFrom(candidate: Candidate, rank: number, relaxed: boolean, copyFor: FindingCopyResolver | undefined): SummaryConcern {
  const copy = copyFor?.(candidate.lead);
  const appliesWhen = appliesWhenFor(candidate);
  return {
    rank,
    concern_id: candidate.id,
    kind: candidate.kind,
    headline: headlineFor(candidate),
    why: whyFor(candidate, copy),
    what_to_do: whatToDoFor(candidate, copy),
    ...(appliesWhen ? { applies_when: appliesWhen } : {}),
    confidence: candidate.confidence,
    evidence_label: getSimpleTierLabel(candidate.tier),
    // Only a confirm-first or medicine concern depends on a clinician or a lab. A personal-risk or habit card
    // already carries its own doctor step in "what to do", so it does not raise the amber notice.
    needs_clinician: candidate.kind === 'confirm-first' || candidate.kind === 'medicine',
    basis_marker_count: candidate.markerCount,
    basis_genes: cleanGeneSymbols(candidate.findings.map((finding) => finding.gene)),
    basis_marker_link_ids: sortedUnique(candidate.findings.flatMap(markerIdsOf)),
    source_finding_ids: sortedUnique(candidate.findings.map((finding) => finding.finding_id)),
    ranking_reason: rankingReason(candidate, relaxed),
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
  const ranked = buildCandidates(input.topFindings ?? [], input.copyFor);
  const { selected, relaxed } = selectConcerns(ranked);
  const concerns = selected.map((candidate, index) => concernFrom(candidate, index + 1, relaxed.has(candidate.id), input.copyFor));

  const foodThemes = (input.foodThemes ?? [])
    .filter((theme) => theme.category === 'food' && (theme.polarity === 'do' || theme.polarity === 'limit'))
    .sort(comparePickThemes);
  const eat = foodThemes.filter((theme) => theme.polarity === 'do').slice(0, SUMMARY_LIMITS.maxEat).map((theme) => pickFrom(theme, 'eat'));
  const limit = foodThemes.filter((theme) => theme.polarity === 'limit').slice(0, SUMMARY_LIMITS.maxLimit).map((theme) => pickFrom(theme, 'limit'));
  const lenses = buildLenses(foodThemes, ranked);

  const medicineCount = ranked.filter((candidate) => candidate.kind === 'medicine').length;
  const medicineNames = [...new Set(
    selected.filter((candidate) => candidate.kind === 'medicine').map((candidate) => candidate.medicine?.short ?? 'certain medicines'),
  )];

  return {
    concerns,
    more_concerns_count: ranked.length - selected.length,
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
      medicine_qualifying_count: medicineCount,
      other_qualifying_count: ranked.length - medicineCount,
    }),
    disclaimer: SUMMARY_DISCLAIMER,
  };
}
