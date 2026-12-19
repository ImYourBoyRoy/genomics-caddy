// ./src/lib/utils/recommendationThemes.ts
/*
Module Docstring:
Purpose: Group the engine's one-per-rule recommendation items into a few de-duplicated themes
(RecommendationTheme) for food, supplements and activity.
Run: called by deriveActionablePlan (actionabilityEngine.ts) and, as a fallback for plan fixtures
without themes, by planActions.ts. Unit-tested by recommendationThemes.test.ts.
Inputs: RecommendationItem lists (already filtered for allergies and exclusions by the engine).
Outputs: RecommendationTheme lists. Pure and deterministic; the same items in any order give the
same themes and ids. No genotype values are read or written.

How items are grouped (food and supplements):
1. A curated concept (recommendationThemeRules.ts) is chosen from the item name: the earliest
   matching pattern, with specific nutrients (calcium, B12, iron) winning over general ideas.
2. Generic plant-food names ("Leafy greens, beans, and tofu") join a plant-friendly concept when
   they share most markers (Jaccard >= 0.6) with one of that concept's items; otherwise they fall
   back to the fiber concept (generic names) or stay on their own (specific produce).
3. Everything else is clustered by marker overlap (Jaccard >= 0.6 of the merged marker sets) or an
   identical authored topic when no markers exist, with a neutral headline built from the lead item.
Two different curated concepts are never merged, and an item that no concept names never joins a
concept theme, so a theme never says more than the items it merges.
Activity items group by authored domain and kind; domains whose markers overlap by 0.6 merge.

Food guide (presentation only, never changes tiers or evidence): a food theme built from a curated
concept carries `guide` (foodGuide.ts: everyday foods, word meanings, cautions) and `helps_with` (a copy
of the guide's general-nutrition benefit areas). Its `examples` become up to three food-group lines such
as "Leafy greens: spinach, kale, romaine lettuce, arugula" instead of the authored sentences, which stay
in `merged_names`. A fallback food theme (no curated concept) has no guide and keeps its sentences.

Specificity rule (food themes): 'specific' only when the theme's concept lists `definingGenes` (a
single-topic, well-studied finding: lactose, caffeine, alcohol, iron, folate and B12, omega-3, calcium
and vitamin D, uric acid) AND the theme's cleaned basis genes include at least one of them AND the theme's
evidence is at least "Moderate evidence" (tier B or better); otherwise 'general'. A defining gene on early or
limited evidence does not earn the label, so "specific" always means a well-supported result. Broad habits (fiber, protein, olive oil and nuts, sugary drinks, refined carbs) and every
fallback theme are 'general'. Supplement and activity themes are not classified.

Invariant: every input recommendation_id appears in exactly one theme's merged_recommendation_ids,
and a theme's genes, markers, link ids and topics are the union of its members'.
*/

import type { RecommendationItem } from './actionabilityEngine';
import type { FoodGuideEntry } from './foodGuide.types';
import { getFoodGuide } from './foodGuide';
import type { RecommendationTheme, RecommendationThemePolarity } from './recommendationThemes.types';
import {
  ACTIVITY_AREA_LABELS,
  ACTIVITY_CONCEPT_GROUPS,
  ACTIVITY_DOMAIN_HEADLINES,
  ACTIVITY_GROUP_COPY,
  ACTIVITY_KIND_CLAUSES,
  ACTIVITY_DOMAIN_SUMMARIES,
  ACTIVITY_GENERIC_COPY,
  FALLBACK_COPY,
  FOOD_DO_CONCEPTS,
  FOOD_LIMIT_CONCEPTS,
  PLANT_ATTACH_ONLY_PATTERNS,
  PLANT_FALLBACK_CONCEPT_ID,
  PLANT_FOOD_PATTERNS,
  SUPPLEMENT_DO_CONCEPTS,
  SUPPLEMENT_LIMIT_CONCEPTS,
  type ActivityKindKey,
  type ThemeConcept,
} from './recommendationThemeRules';

/** Items overlap enough to describe one finding when their marker sets reach this Jaccard score. */
export const THEME_MARKER_OVERLAP = 0.6;
/** Most examples a theme lists. */
export const THEME_MAX_EXAMPLES = 3;
/** Foods named on each food-group example line; the full list stays in the theme's guide. */
export const GUIDE_EXAMPLE_FOODS_PER_LINE = 4;

const EVIDENCE_RANKS: Record<string, number> = {
  'Higher evidence': 4,
  'Moderate evidence': 3,
  'Limited evidence': 2,
  'Research context': 1,
  'Evidence not graded': 0,
};

export function evidenceRank(level: string): number {
  return EVIDENCE_RANKS[level] ?? 0;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set([...values].map((value) => String(value ?? '').trim()).filter(Boolean))].sort(compareText);
}

function markersOf(item: RecommendationItem): string[] {
  const ids = item.basis_marker_ids?.length ? item.basis_marker_ids : item.basis_marker_link_ids ?? [];
  return sortedUnique(ids);
}

export function markerJaccard(left: ReadonlySet<string>, right: ReadonlySet<string>): number {
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const value of left) if (right.has(value)) shared += 1;
  return shared / (left.size + right.size - shared);
}

/** Strongest first, then the broadest DNA basis, then name, so the order never depends on input order. */
function compareItems(left: RecommendationItem, right: RecommendationItem): number {
  return evidenceRank(right.evidence_level) - evidenceRank(left.evidence_level)
    || markersOf(right).length - markersOf(left).length
    || compareText(left.name.toLowerCase(), right.name.toLowerCase())
    || compareText(left.recommendation_id, right.recommendation_id);
}

interface Cluster {
  /** Curated concept id, when this cluster came from one. */
  conceptId: string | null;
  items: RecommendationItem[];
  markers: Set<string>;
  topics: Set<string>;
}

function newCluster(conceptId: string | null, items: RecommendationItem[]): Cluster {
  const cluster: Cluster = { conceptId, items: [], markers: new Set(), topics: new Set() };
  items.forEach((item) => addToCluster(cluster, item));
  return cluster;
}

function addToCluster(cluster: Cluster, item: RecommendationItem): void {
  cluster.items.push(item);
  markersOf(item).forEach((marker) => cluster.markers.add(marker));
  sortedUnique(item.basis_topic_ids ?? []).forEach((topic) => cluster.topics.add(topic));
}

function mergeInto(target: Cluster, source: Cluster): void {
  source.items.forEach((item) => target.items.push(item));
  source.markers.forEach((marker) => target.markers.add(marker));
  source.topics.forEach((topic) => target.topics.add(topic));
}

function clusterSimilarity(left: Cluster, right: Cluster): number {
  if (left.markers.size === 0 && right.markers.size === 0) {
    const sameTopics = left.topics.size > 0
      && left.topics.size === right.topics.size
      && [...left.topics].every((topic) => right.topics.has(topic));
    return sameTopics ? 1 : 0;
  }
  return markerJaccard(left.markers, right.markers);
}

/** Merge the most similar pair repeatedly (each merge re-measures against the union), stable for a given order. */
function agglomerate(clusters: Cluster[], threshold: number): Cluster[] {
  const list = clusters.slice();
  for (;;) {
    let best = -1;
    let bestLeft = -1;
    let bestRight = -1;
    for (let left = 0; left < list.length; left += 1) {
      for (let right = left + 1; right < list.length; right += 1) {
        const score = clusterSimilarity(list[left], list[right]);
        if (score >= threshold && score > best) {
          best = score;
          bestLeft = left;
          bestRight = right;
        }
      }
    }
    if (bestLeft < 0) return list;
    mergeInto(list[bestLeft], list[bestRight]);
    list.splice(bestRight, 1);
  }
}

/** Items that share a recommendation id are one item for the invariant, so their clusters join. */
function joinSharedIds(clusters: Cluster[]): Cluster[] {
  const list = clusters.slice();
  for (;;) {
    const owner = new Map<string, number>();
    let joined = false;
    for (let index = 0; index < list.length && !joined; index += 1) {
      for (const item of list[index].items) {
        const seen = owner.get(item.recommendation_id);
        if (seen !== undefined && seen !== index) {
          mergeInto(list[seen], list[index]);
          list.splice(index, 1);
          joined = true;
          break;
        }
        owner.set(item.recommendation_id, index);
      }
    }
    if (!joined) return list;
  }
}

function classify(name: string, concepts: readonly ThemeConcept[]): ThemeConcept | null {
  const text = name.trim().toLowerCase();
  for (const nutrientPass of [true, false]) {
    let best: ThemeConcept | null = null;
    let bestIndex = Number.POSITIVE_INFINITY;
    for (const concept of concepts) {
      if (Boolean(concept.nutrient) !== nutrientPass) continue;
      for (const pattern of concept.patterns) {
        const match = pattern.exec(text);
        if (match && match.index < bestIndex) {
          bestIndex = match.index;
          best = concept;
        }
      }
    }
    if (best) return best;
  }
  return null;
}

function matchesAny(name: string, patterns: readonly RegExp[]): boolean {
  const text = name.trim().toLowerCase();
  return patterns.some((pattern) => pattern.test(text));
}

const EXAMPLE_STOP_WORDS = new Set([
  'and', 'or', 'the', 'other', 'another', 'foods', 'food', 'that', 'fit', 'fits', 'your', 'diet', 'with', 'for',
  'such', 'any', 'are', 'from', 'when', 'eat', 'eaten', 'meals', 'source',
  // Filler that would make "fiber-rich" and "calcium-rich" look alike.
  'rich', 'forward', 'high', 'containing', 'options', 'ordinary',
]);

function nameTokens(name: string): Set<string> {
  return new Set(
    name.toLowerCase().split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3 && !EXAMPLE_STOP_WORDS.has(word))
      .map((word) => (word.length > 3 ? word.replace(/s$/, '') : word)),
  );
}

/**
 * Examples keep the full authored sentence. Only a very long one (a legacy supplement sentence with
 * review steps) is cut at its first clause; nothing is clipped mid-word and no ellipsis is added.
 * The full text always stays in merged_names.
 */
function shortExample(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length <= 80) return clean;
  const cut = clean.split(/;|:| only after| after reviewing| against /)[0].trim();
  return cut.length >= 12 ? cut : clean;
}

/** Share of the smaller word set that the other set also holds (1 = one set contains the other). */
function wordOverlap(left: ReadonlySet<string>, right: ReadonlySet<string>): number {
  const smaller = Math.min(left.size, right.size);
  if (smaller === 0) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return shared / smaller;
}

/** An example is dropped when this much of its meaningful words an already-kept, shorter-or-equal example repeats. */
export const EXAMPLE_OVERLAP_LIMIT = 0.5;

/**
 * A few distinct, concrete examples. Candidates are tried shortest first (fewest meaningful words, then
 * fewest characters), so the plainer phrasing wins; one that shares about half or more of its meaningful
 * words with an example already kept is dropped. The result keeps the input order. Everything dropped
 * stays in the theme's merged_names.
 */
export function distinctExamples(names: readonly string[], limit = THEME_MAX_EXAMPLES): string[] {
  const candidates = names.map((name) => shortExample(name)).filter(Boolean);
  const tokens = candidates.map(nameTokens);
  const tryOrder = candidates
    .map((_candidate, index) => index)
    .sort((left, right) => tokens[left].size - tokens[right].size
      || candidates[left].length - candidates[right].length
      || left - right);
  const keptIndexes: number[] = [];
  for (const index of tryOrder) {
    if (keptIndexes.length >= limit) break;
    const repeats = keptIndexes.some((kept) =>
      candidates[kept].toLowerCase() === candidates[index].toLowerCase()
      || wordOverlap(tokens[kept], tokens[index]) >= EXAMPLE_OVERLAP_LIMIT);
    if (!repeats) keptIndexes.push(index);
  }
  return keptIndexes.sort((left, right) => left - right).map((index) => candidates[index]);
}

const GENE_JUNK_WORDS = new Set(['and', 'or', 'the', 'of', 'with', 'none', 'unknown', 'n/a', 'na', 'nan', 'null']);

/** A chromosome band such as 1P36, 21Q22, 2Q14, XQ28 or 1P363 (from "1p36.3"): a place on a chromosome, not a gene. */
const CHROMOSOME_BAND = /^(?:\d{1,2}|X|Y)[PQ]\d+(?:-(?:[PQ]\d+|\d+))*$/;

/**
 * Gene symbols from marker gene fields, which can hold "(LINC02940, ZBTB40)", "A/B", "-" or "n/a".
 * Splits on commas, slashes, semicolons and spaces, strips brackets, keeps gene-like tokens only
 * (letters, digits and hyphens, 2+ characters, at least one letter), drops chromosome bands such as
 * 1P36, 21Q22 or 2Q14 (a place on a chromosome, not a gene), upper-cases, dedupes and sorts.
 */
export function cleanGeneSymbols(values: Iterable<string>): string[] {
  const genes = new Set<string>();
  for (const value of values) {
    for (const piece of String(value ?? '').split(/[\s,;/|]+/)) {
      const token = piece.replace(/[()[\]{}<>"'.:]/g, '').replace(/^-+|-+$/g, '').toUpperCase();
      if (token.length < 2 || GENE_JUNK_WORDS.has(token.toLowerCase())) continue;
      if (!/^[A-Z0-9][A-Z0-9-]*$/.test(token) || !/[A-Z]/.test(token)) continue;
      if (CHROMOSOME_BAND.test(token)) continue;
      genes.add(token);
    }
  }
  return [...genes].sort(compareText);
}

/** The weakest evidence level (tier B) that may carry the "specific" label. */
export const SPECIFIC_MIN_EVIDENCE_RANK = 3;

/**
 * 'specific' only when the concept names defining genes (a single-topic, well-studied finding), the
 * theme's basis genes include at least one of them, and the evidence is at least "Moderate evidence";
 * otherwise 'general'. Gene comparison ignores case.
 */
export function themeSpecificity(
  concept: Pick<ThemeConcept, 'definingGenes'> | null | undefined,
  basisGenes: readonly string[],
  evidenceLevel: string,
): 'specific' | 'general' {
  const defining = concept?.definingGenes;
  if (!defining?.length) return 'general';
  if (evidenceRank(evidenceLevel) < SPECIFIC_MIN_EVIDENCE_RANK) return 'general';
  const present = new Set(basisGenes.map((gene) => gene.trim().toUpperCase()));
  return defining.some((gene) => present.has(gene.trim().toUpperCase())) ? 'specific' : 'general';
}

/** Up to three food-group lines, such as "Leafy greens: spinach, kale, romaine lettuce, arugula". */
export function guideExampleLines(
  guide: FoodGuideEntry,
  maxLines = THEME_MAX_EXAMPLES,
  foodsPerLine = GUIDE_EXAMPLE_FOODS_PER_LINE,
): string[] {
  return guide.food_groups
    .filter((group) => group.foods.length > 0)
    .slice(0, maxLines)
    .map((group) => `${group.label}: ${group.foods.slice(0, foodsPerLine).join(', ')}`);
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'item';
}

const POLARITY_PREFIX: Record<RecommendationThemePolarity, string> = { do: '', limit: 'limit-', watch: 'watch-' };

const CLINICIAN_NAME_PATTERN = /\b(clinician|pharmacist|doctor|physician)\b/i;

function itemNeedsClinician(item: RecommendationItem, category: string, kind?: string): boolean {
  // Every supplement idea says to check with a clinician or pharmacist first.
  if (category === 'supplement') return true;
  if (kind === 'verify') return true;
  return /clinical testing/i.test(item.when_relevant ?? '') || CLINICIAN_NAME_PATTERN.test(item.name);
}

interface AssembleContext {
  category: RecommendationTheme['category'];
  polarity: RecommendationThemePolarity;
  concepts: readonly ThemeConcept[];
  fallbackKey: string;
}

function highestEvidence(items: readonly RecommendationItem[]): string {
  return [...items].sort((left, right) => evidenceRank(right.evidence_level) - evidenceRank(left.evidence_level))[0]
    ?.evidence_level ?? 'Evidence not graded';
}

function assembleCommon(
  members: RecommendationItem[],
  base: Pick<RecommendationTheme, 'theme_id' | 'category' | 'polarity' | 'headline' | 'summary'>,
  kinds: ReadonlyMap<string, string>,
): RecommendationTheme {
  const markerIds = sortedUnique(members.flatMap((item) => item.basis_marker_ids ?? []));
  const linkIds = sortedUnique(members.flatMap((item) => item.basis_marker_link_ids ?? []));
  const genes = cleanGeneSymbols(members.flatMap((item) => item.basis_genes ?? []));
  const mergedIds: string[] = [];
  const mergedNames: string[] = [];
  members.forEach((item) => {
    if (!mergedIds.includes(item.recommendation_id)) mergedIds.push(item.recommendation_id);
    if (!mergedNames.includes(item.name)) mergedNames.push(item.name);
  });
  return {
    ...base,
    examples: distinctExamples(mergedNames),
    evidence_level: highestEvidence(members),
    basis_marker_count: markerIds.length || linkIds.length,
    basis_genes: genes,
    basis_marker_ids: markerIds,
    basis_marker_link_ids: linkIds,
    basis_topic_ids: sortedUnique(members.flatMap((item) => item.basis_topic_ids ?? [])),
    merged_recommendation_ids: mergedIds,
    merged_names: mergedNames,
    conflicts: sortedUnique(members.flatMap((item) => item.conflicts ?? [])),
    needs_clinician: members.some((item) => itemNeedsClinician(item, base.category, kinds.get(item.recommendation_id))),
  };
}

/** "Alcohol" reads fine mid-sentence as "alcohol"; an acronym such as "DHA" stays as written. */
function leadPhrase(lead: string, fallbackKey: string): string {
  if (fallbackKey.endsWith(':do')) return lead;
  return /^[A-Z][a-z]/.test(lead) ? `${lead.charAt(0).toLowerCase()}${lead.slice(1)}` : lead;
}

function uniqueThemeIds(themes: RecommendationTheme[]): RecommendationTheme[] {
  const used = new Set<string>();
  return themes.map((theme) => {
    let id = theme.theme_id;
    for (let counter = 2; used.has(id); counter += 1) id = `${theme.theme_id}-${counter}`;
    used.add(id);
    return id === theme.theme_id ? theme : { ...theme, theme_id: id };
  });
}

function sortThemes(themes: RecommendationTheme[]): RecommendationTheme[] {
  return themes.slice().sort((left, right) =>
    evidenceRank(right.evidence_level) - evidenceRank(left.evidence_level)
    || right.basis_marker_count - left.basis_marker_count
    || right.merged_recommendation_ids.length - left.merged_recommendation_ids.length
    || compareText(left.theme_id, right.theme_id));
}

/**
 * Attaches the plain food guide, its benefit areas and the specificity to a food theme built from a
 * curated concept. With a guide the examples become food-group lines; the original sentences stay in
 * merged_names. Without a guide the theme keeps its sentence examples.
 */
function withFoodGuide(theme: RecommendationTheme, concept: ThemeConcept): RecommendationTheme {
  const specificity = themeSpecificity(concept, theme.basis_genes, theme.evidence_level);
  const guide = getFoodGuide(concept.id, theme.polarity);
  if (!guide) return { ...theme, specificity };
  const lines = guideExampleLines(guide);
  return {
    ...theme,
    examples: lines.length > 0 ? lines : theme.examples,
    specificity,
    guide,
    helps_with: [...guide.helps_with],
  };
}

function buildConceptThemes(items: readonly RecommendationItem[], context: AssembleContext): RecommendationTheme[] {
  const ordered = [...items].sort(compareItems);
  const byConcept = new Map<string, RecommendationItem[]>();
  const plantGeneric: RecommendationItem[] = [];
  const plantSpecific: RecommendationItem[] = [];
  const rest: RecommendationItem[] = [];

  for (const item of ordered) {
    const concept = classify(item.name, context.concepts);
    if (concept) {
      byConcept.set(concept.id, [...(byConcept.get(concept.id) ?? []), item]);
    } else if (matchesAny(item.name, PLANT_FOOD_PATTERNS)) {
      plantGeneric.push(item);
    } else if (matchesAny(item.name, PLANT_ATTACH_ONLY_PATTERNS)) {
      plantSpecific.push(item);
    } else {
      rest.push(item);
    }
  }

  const conceptOrder = context.concepts.map((concept) => concept.id);
  const friendly = new Set(context.concepts.filter((concept) => concept.plantFriendly).map((concept) => concept.id));
  const snapshot = new Map(byConcept);

  const bestHost = (item: RecommendationItem): string | null => {
    const itemMarkers = new Set(markersOf(item));
    let host: string | null = null;
    let hostScore = 0;
    let hostSize = 0;
    for (const [conceptId, members] of snapshot) {
      if (!friendly.has(conceptId)) continue;
      const score = Math.max(...members.map((member) => markerJaccard(itemMarkers, new Set(markersOf(member)))));
      if (score < THEME_MARKER_OVERLAP) continue;
      const better = score > hostScore
        || (score === hostScore && members.length > hostSize)
        || (score === hostScore && members.length === hostSize && host !== null
          && conceptOrder.indexOf(conceptId) < conceptOrder.indexOf(host));
      if (better) {
        host = conceptId;
        hostScore = score;
        hostSize = members.length;
      }
    }
    return host;
  };

  const attachments: Array<[string, RecommendationItem]> = [];
  for (const item of plantGeneric) {
    const host = bestHost(item);
    attachments.push([host ?? PLANT_FALLBACK_CONCEPT_ID, item]);
  }
  for (const item of plantSpecific) {
    const host = bestHost(item);
    if (host) attachments.push([host, item]);
    else rest.push(item);
  }
  // Only a concept this spec defines may take a fallback plant food.
  for (const [conceptId, item] of attachments) {
    if (conceptOrder.includes(conceptId)) byConcept.set(conceptId, [...(byConcept.get(conceptId) ?? []), item]);
    else rest.push(item);
  }

  const themes: RecommendationTheme[] = [];
  const conceptClusters: Cluster[] = [];
  for (const concept of context.concepts) {
    const members = byConcept.get(concept.id);
    if (members?.length) conceptClusters.push(newCluster(concept.id, members));
  }
  const looseClusters = agglomerate(rest.sort(compareItems).map((item) => newCluster(null, [item])), THEME_MARKER_OVERLAP);

  for (const cluster of joinSharedIds([...conceptClusters, ...looseClusters])) {
    const members = cluster.items.slice().sort(compareItems);
    const concept = context.concepts.find((candidate) => candidate.id === cluster.conceptId);
    if (concept) {
      const theme = assembleCommon(members, {
        theme_id: `${context.category}:${POLARITY_PREFIX[context.polarity]}${concept.id}`,
        category: context.category,
        polarity: context.polarity,
        headline: concept.headline,
        summary: concept.summary,
      }, new Map());
      themes.push(context.category === 'food' ? withFoodGuide(theme, concept) : theme);
      continue;
    }
    const copy = FALLBACK_COPY[context.fallbackKey];
    const lead = shortExample(members[0].name);
    const extra = new Set(members.map((member) => member.recommendation_id)).size - 1;
    const fallback = assembleCommon(members, {
      theme_id: `${context.category}:${POLARITY_PREFIX[context.polarity]}${slugify(members[0].name)}`,
      category: context.category,
      polarity: context.polarity,
      headline: `${copy.headline}: ${lead}${extra > 0 ? ` and ${extra} related ${extra === 1 ? 'idea' : 'ideas'}` : ''}`,
      summary: copy.summary.replace('{lead}', leadPhrase(lead, context.fallbackKey)),
    }, new Map());
    themes.push(context.category === 'food' ? { ...fallback, specificity: 'general' } : fallback);
  }
  return uniqueThemeIds(sortThemes(themes));
}

/** Food themes: favour items become "do" themes, items to limit become "limit" themes. */
export function buildFoodThemes(
  favor: readonly RecommendationItem[],
  avoid: readonly RecommendationItem[],
): RecommendationTheme[] {
  return [
    ...buildConceptThemes(favor, { category: 'food', polarity: 'do', concepts: FOOD_DO_CONCEPTS, fallbackKey: 'food:do' }),
    ...buildConceptThemes(avoid, { category: 'food', polarity: 'limit', concepts: FOOD_LIMIT_CONCEPTS, fallbackKey: 'food:limit' }),
  ];
}

/** Supplement themes: "consider" items become "do" themes, "avoid or confirm first" items become "limit" themes. */
export function buildSupplementThemes(
  consider: readonly RecommendationItem[],
  avoid: readonly RecommendationItem[],
): RecommendationTheme[] {
  return [
    ...buildConceptThemes(consider, { category: 'supplement', polarity: 'do', concepts: SUPPLEMENT_DO_CONCEPTS, fallbackKey: 'supplement:do' }),
    ...buildConceptThemes(avoid, { category: 'supplement', polarity: 'limit', concepts: SUPPLEMENT_LIMIT_CONCEPTS, fallbackKey: 'supplement:limit' }),
  ];
}

type ActivityLike = RecommendationItem & { kind?: string };

const ACTIVITY_POLARITY: Record<ActivityKindKey, RecommendationThemePolarity> = {
  build: 'do',
  watch: 'limit',
  verify: 'watch',
};

function activityKind(item: ActivityLike): ActivityKindKey {
  return item.kind === 'watch' || item.kind === 'verify' ? item.kind : 'build';
}

function activityDomain(item: ActivityLike): string {
  const topics = sortedUnique(item.basis_topic_ids ?? []);
  return topics.find((topic) => topic in ACTIVITY_DOMAIN_HEADLINES) ?? topics[0] ?? 'general';
}

/**
 * Activity themes. Items group by authored domain within each kind (build = do, watch = limit,
 * verify = watch). Domains whose markers overlap by 0.6 or more merge into one generic theme.
 */
export function buildActivityThemes(items: readonly ActivityLike[]): RecommendationTheme[] {
  const themes: RecommendationTheme[] = [];
  for (const kind of ['build', 'watch', 'verify'] as const) {
    const polarity = ACTIVITY_POLARITY[kind];
    const groupOf = ACTIVITY_CONCEPT_GROUPS[kind];
    const conceptKey = (item: ActivityLike) => groupOf[activityDomain(item)] ?? activityDomain(item);
    const ofKind = items.filter((item) => activityKind(item) === kind).sort(compareItems);
    const byKey = new Map<string, ActivityLike[]>();
    ofKind.forEach((item) => {
      const key = conceptKey(item);
      byKey.set(key, [...(byKey.get(key) ?? []), item]);
    });
    const seeds = [...byKey.entries()]
      .sort(([left], [right]) => compareText(left, right))
      .map(([key, members]) => newCluster(key, members));
    const kinds = new Map(ofKind.map((item) => [item.recommendation_id, kind]));
    const merged = agglomerate(seeds, THEME_MARKER_OVERLAP);
    for (const cluster of joinSharedIds(merged)) {
      const members = cluster.items.slice().sort(compareItems);
      const domains = sortedUnique(members.map((member) => activityDomain(member)));
      const keys = sortedUnique(members.map((member) => conceptKey(member)));
      const prefix = `activity:${POLARITY_PREFIX[polarity]}`;
      let slug: string;
      let headline: string;
      let summary: string;
      const knownDomain = domains.length === 1 ? ACTIVITY_DOMAIN_HEADLINES[domains[0]] : undefined;
      const group = domains.length > 1 && keys.length === 1 ? ACTIVITY_GROUP_COPY[`${kind}:${keys[0]}`] : undefined;
      if (knownDomain) {
        slug = slugify(domains[0]);
        headline = knownDomain[kind];
        summary = ACTIVITY_DOMAIN_SUMMARIES[domains[0]][kind];
      } else if (group) {
        slug = slugify(keys[0]);
        headline = group.headline;
        summary = group.summary;
      } else {
        // Several concepts (or an unknown domain): a generic headline, a summary that names the areas.
        slug = domains.length === 1 ? slugify(domains[0]) : `${slugify(keys[0])}-plus-${keys.length - 1}`;
        headline = ACTIVITY_GENERIC_COPY[kind].headline;
        const areas = domains.filter((domain) => domain !== 'general').map((domain) => ACTIVITY_AREA_LABELS[domain] ?? domain.replace(/_/g, ' '));
        const areaText = areas.length > 1 ? `${areas.slice(0, -1).join(', ')} and ${areas[areas.length - 1]}` : areas[0];
        summary = areaText
          ? `Your results in ${areaText} point the same way, ${ACTIVITY_KIND_CLAUSES[kind]}.`
          : ACTIVITY_GENERIC_COPY[kind].summary;
      }
      themes.push(assembleCommon(members, {
        theme_id: `${prefix}${slug}`,
        category: 'activity',
        polarity,
        headline,
        summary,
      }, kinds));
    }
  }
  return distinctSummaries(uniqueThemeIds(themes)).sort((left, right) => {
    const order = (theme: RecommendationTheme) => (theme.polarity === 'do' ? 0 : theme.polarity === 'limit' ? 1 : 2);
    return order(left) - order(right)
      || evidenceRank(right.evidence_level) - evidenceRank(left.evidence_level)
      || right.basis_marker_count - left.basis_marker_count
      || compareText(left.theme_id, right.theme_id);
  });
}

/** No two themes in one polarity group read alike: a repeat gets its first example appended. */
function distinctSummaries(themes: RecommendationTheme[]): RecommendationTheme[] {
  const seen = new Set<string>();
  return themes.map((theme) => {
    const key = `${theme.polarity}:${theme.summary}`;
    if (!seen.has(key)) {
      seen.add(key);
      return theme;
    }
    const lead = theme.examples[0] ?? theme.merged_names[0] ?? theme.headline;
    const summary = `${theme.summary.replace(/\.$/, '')}; start with: ${lead.replace(/[.!?]+$/, '')}.`;
    seen.add(`${theme.polarity}:${summary}`);
    return { ...theme, summary };
  });
}

/** Themes with one polarity, in their existing order. */
export function themesWithPolarity(
  themes: readonly RecommendationTheme[],
  polarity: RecommendationThemePolarity,
): RecommendationTheme[] {
  return themes.filter((theme) => theme.polarity === polarity);
}
