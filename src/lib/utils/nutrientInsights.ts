// ./src/lib/utils/nutrientInsights.ts
/*
Module Docstring:
"Nutrients worth attention": the nutrient-first view of a report. It reads the report's existing evaluated markers and
names the nutrients the person's DNA suggests they may want to pay more attention to, each with what it does, the DNA
tendency in plain words, the evidence label, the usual blood test, and everyday foods that supply it. Foods are a
byproduct of the nutrient, so every food chip carries the nutrient it is for ("salmon (omega-3)").

Problem this solves: the summary's food picks are generic themes (milk, spinach, lentils, eggs, salmon) that read the same
for every profile and never say which nutrient they are for.

Rules (AGENTS.md applies in full; the data and the reasons are in nutrientInsightRules.ts):
- Presentation only. Nothing here ranks concerns, scores, re-tiers or changes which findings exist. A nutrient's evidence
  is the best EXISTING tier among the markers behind it (A strong, B moderate, anything else early), never a new score.
- A nutrient appears only when a marker with a stated direction is carried (`effect_count` of at least the rule's copies),
  the engine allowed its interpretation, and its tier band is A, B or C. Markers whose direction the pack calls unresolved
  can never single a nutrient out; they are listed in `looked_at` so the reader knows they were checked.
- Never a deficiency or overload diagnosis, no dose, no supplement advice beyond "ask your doctor or pharmacist". Iron has
  no "eat more" line when the finding points to taking in more iron: it gets a "go easy on" list instead.
- No genotype letters or values are read or stored. Only the engine's copy count, the gene symbol and the link id.
- Pure and deterministic: the same markers give the same list in the same order, whatever order they arrive in.
*/

import { getFoodGuide } from './foodGuide';
import {
  NUTRIENT_MARKER_RULES,
  NUTRIENT_ORDER,
  NUTRIENTS,
  type NutrientDefinition,
  type NutrientFoodSource,
  type NutrientId,
  type NutrientMarkerRule,
} from './nutrientInsightRules';
import type { SummaryConfidence } from './reportSummary.types';

/** The part of an evaluated marker this module reads. A real `EvaluatedMarker` fits it. */
export interface NutrientMarkerInput {
  rsid: string;
  gene: string;
  link_id: string;
  evidence_tier: string;
  /** How many copies of the studied version the person carries, as the engine counted them. Null when not evaluated. */
  effect_count: number | null;
  interpretation_allowed: boolean;
}

export type NutrientInsightDirection = 'less' | 'overload' | 'mixed';

export interface NutrientInsight {
  id: NutrientId;
  name: string;
  /** Short lower-case name for chips. */
  short: string;
  /** What it does for everyday health. */
  role: string;
  direction: NutrientInsightDirection;
  /** The DNA tendency in plain words. Never a diagnosis. */
  tendency: string;
  /** From the best existing tier behind it. The component turns this into the shared evidence label. */
  confidence: SummaryConfidence;
  /** Distinct markers (by rsID) behind it. */
  marker_count: number;
  /** Gene symbols behind it, sorted. */
  genes: string[];
  basis_marker_link_ids: string[];
  /** The usual blood test. */
  find_out: string;
  /** Everyday foods that supply it. Empty when the finding points to taking in more (iron). */
  foods: string[];
  foods_note?: string;
  /** Foods to go easy on (iron, overload direction only). */
  go_easy: string[];
  caution?: string;
}

export interface NutrientInsights {
  /** Nutrients worth attention, strongest evidence first. Empty when nothing singled a nutrient out. */
  items: NutrientInsight[];
  /** Nutrient names with a marker that was checked but whose direction the pack calls unresolved (and not singled out). */
  looked_at: string[];
}

export const EMPTY_NUTRIENT_INSIGHTS: NutrientInsights = Object.freeze({ items: [], looked_at: [] }) as NutrientInsights;

/** How many nutrients the first-screen card shows. The rest stay in the Nutrients block of the details. */
export const NUTRIENT_CARD_LIMIT = 4;

/** How many food chips the "Foods that supply these" card shows. */
export const NUTRIENT_FOOD_CHIP_LIMIT = 8;

export interface NutrientFoodChip {
  food: string;
  /** Short names of the nutrients it is a source of, in card order. */
  for: string[];
}

const DEFINITIONS = new Map<NutrientId, NutrientDefinition>(NUTRIENTS.map((definition) => [definition.id, definition]));
const RULES_BY_RSID = new Map<string, NutrientMarkerRule>(NUTRIENT_MARKER_RULES.map((rule) => [rule.rsid.toLowerCase(), rule]));
const ORDER = new Map<NutrientId, number>(NUTRIENT_ORDER.map((id, index) => [id, index]));
const CONFIDENCE_RANK: Record<SummaryConfidence, number> = { strong: 3, moderate: 2, early: 1 };

/** The tier's letter band, upper-case, or '' when there is none. */
function tierBand(tier: string): string {
  return String(tier ?? '').trim().charAt(0).toUpperCase();
}

/** Same bands as the summary's own evidence label: A strong, B moderate, everything else early. */
function confidenceOfBand(band: string): SummaryConfidence {
  return band === 'A' ? 'strong' : band === 'B' ? 'moderate' : 'early';
}

const BAND_SCORE: Record<string, number> = { A: 3, B: 2, C: 1 };

interface CarriedMarker {
  rule: NutrientMarkerRule;
  copies: number;
  /** Best tier letter band among the rows for this rsID ('' when none). */
  band: string;
  gene: string;
  link_ids: Set<string>;
}

/** One entry per rsID the rules know and the person carries; the same rsID in several packs is counted once. */
function carriedMarkers(markers: readonly NutrientMarkerInput[]): CarriedMarker[] {
  const byRsid = new Map<string, CarriedMarker>();
  for (const marker of markers) {
    const rule = RULES_BY_RSID.get(String(marker.rsid ?? '').trim().toLowerCase());
    if (!rule || !marker.interpretation_allowed) continue;
    const copies = marker.effect_count;
    if (typeof copies !== 'number' || !Number.isFinite(copies) || copies < 1) continue;
    const band = tierBand(marker.evidence_tier);
    const known = byRsid.get(rule.rsid);
    if (!known) {
      byRsid.set(rule.rsid, {
        rule,
        copies,
        band,
        gene: String(marker.gene ?? '').trim(),
        link_ids: new Set(marker.link_id ? [marker.link_id] : []),
      });
      continue;
    }
    known.copies = Math.max(known.copies, copies);
    if ((BAND_SCORE[band] ?? 0) > (BAND_SCORE[known.band] ?? 0)) known.band = band;
    if (!known.gene) known.gene = String(marker.gene ?? '').trim();
    if (marker.link_id) known.link_ids.add(marker.link_id);
  }
  return [...byRsid.values()];
}

/** The carried markers that count for one nutrient and direction, or [] when their copies do not reach the rule's bar. */
function countedFor(carried: readonly CarriedMarker[], nutrient: NutrientId, direction: 'less' | 'overload'): CarriedMarker[] {
  const group = carried.filter(
    (entry) => entry.rule.nutrient === nutrient && entry.rule.direction === direction && (BAND_SCORE[entry.band] ?? 0) > 0,
  );
  if (group.length === 0) return [];
  // The bar is the strictest one in the group, compared with the copies added up across it: two heterozygous HFE rows
  // reach "two copies" together, while a single copy of one row does not.
  const bar = Math.max(1, ...group.map((entry) => entry.rule.minCopies ?? 1));
  const total = group.reduce((sum, entry) => sum + entry.copies, 0);
  return total >= bar ? group : [];
}

/** Resolve a list of food-guide references into the foods a reader can buy, in the order the rule lists them. */
export function resolveNutrientFoods(sources: readonly NutrientFoodSource[]): string[] {
  const seen = new Set<string>();
  const foods: string[] = [];
  for (const source of sources) {
    const group = getFoodGuide(source.concept, source.polarity ?? 'do')?.food_groups.find((entry) => entry.label === source.group);
    if (!group) continue;
    const wanted = source.foods ? source.foods.filter((food) => group.foods.includes(food)) : group.foods;
    for (const food of wanted) {
      const key = food.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      foods.push(food);
    }
  }
  return foods;
}

function insightFor(
  definition: NutrientDefinition,
  less: readonly CarriedMarker[],
  overload: readonly CarriedMarker[],
): NutrientInsight {
  const direction: NutrientInsightDirection = less.length > 0 && overload.length > 0 ? 'mixed' : overload.length > 0 ? 'overload' : 'less';
  const counted = [...less, ...overload];
  const best = counted.reduce((top, entry) => ((BAND_SCORE[entry.band] ?? 0) > (BAND_SCORE[top] ?? 0) ? entry.band : top), '');
  const genes = [...new Set(counted.map((entry) => entry.gene).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const linkIds = [...new Set(counted.flatMap((entry) => [...entry.link_ids]))].sort((a, b) => a.localeCompare(b));
  // Taking in more iron than usual is the opposite of a "supply it" list, so the foods become a "go easy on" list.
  const supplies = direction === 'less';
  return {
    id: definition.id,
    name: definition.name,
    short: definition.short,
    role: definition.role,
    direction,
    tendency: definition.tendency[direction] ?? '',
    confidence: confidenceOfBand(best),
    marker_count: counted.length,
    genes,
    basis_marker_link_ids: linkIds,
    find_out: definition.find_out,
    foods: supplies ? resolveNutrientFoods(definition.foods) : [],
    ...(supplies && definition.foods_note ? { foods_note: definition.foods_note } : {}),
    go_easy: !supplies ? resolveNutrientFoods(definition.go_easy) : [],
    ...(definition.caution ? { caution: definition.caution } : {}),
  };
}

/** Strongest evidence first, then more markers, then the fixed nutrient order. Never random, never input order. */
function compareInsights(left: NutrientInsight, right: NutrientInsight): number {
  return CONFIDENCE_RANK[right.confidence] - CONFIDENCE_RANK[left.confidence]
    || right.marker_count - left.marker_count
    || (ORDER.get(left.id) ?? 0) - (ORDER.get(right.id) ?? 0);
}

/**
 * Build the nutrient list from a report's evaluated markers (all sections, any order). A nutrient is singled out only by
 * a marker whose direction is stated; see nutrientInsightRules.ts.
 */
export function buildNutrientInsights(markers: readonly NutrientMarkerInput[]): NutrientInsights {
  const carried = carriedMarkers(markers);
  const items: NutrientInsight[] = [];
  for (const definition of NUTRIENTS) {
    const less = countedFor(carried, definition.id, 'less');
    const overload = countedFor(carried, definition.id, 'overload');
    if (less.length === 0 && overload.length === 0) continue;
    items.push(insightFor(definition, less, overload));
  }
  items.sort(compareInsights);

  const singled = new Set(items.map((item) => item.id));
  const looked = new Set(carried.filter((entry) => entry.rule.direction === 'unclear' && !singled.has(entry.rule.nutrient)).map((entry) => entry.rule.nutrient));
  const lookedAt = NUTRIENT_ORDER.filter((id) => looked.has(id)).map((id) => DEFINITIONS.get(id)?.name ?? id);
  return { items, looked_at: lookedAt };
}

/** The evaluated markers of a report, flattened. Accepts anything shaped like `report.sections`. */
export function markersOfReport(report: { sections?: ReadonlyArray<{ markers?: readonly NutrientMarkerInput[] }> } | null | undefined): NutrientMarkerInput[] {
  return (report?.sections ?? []).flatMap((section) => [...(section.markers ?? [])]);
}

/** The nutrients the first-screen card shows. */
export function cardNutrients(insights: NutrientInsights): NutrientInsight[] {
  return insights.items.slice(0, NUTRIENT_CARD_LIMIT);
}

/**
 * Everyday foods for the shown nutrients, one from each nutrient in turn so every nutrient is represented, each with the
 * nutrient (or nutrients) it is for. A food that supplies two shown nutrients is one chip with both names.
 */
export function nutrientFoodChips(items: readonly NutrientInsight[], limit = NUTRIENT_FOOD_CHIP_LIMIT): NutrientFoodChip[] {
  const queues = items.filter((item) => item.foods.length > 0);
  const chips = new Map<string, NutrientFoodChip>();
  const longest = Math.max(0, ...queues.map((item) => item.foods.length));
  for (let round = 0; round < longest && chips.size < limit; round += 1) {
    for (const item of queues) {
      const food = item.foods[round];
      if (!food || chips.size >= limit) continue;
      const key = food.toLowerCase();
      if (!chips.has(key)) chips.set(key, { food, for: [] });
    }
  }
  // Name every shown nutrient a chip supplies, not only the one that put it on the card.
  for (const item of queues) {
    for (const food of item.foods) {
      const chip = chips.get(food.toLowerCase());
      if (chip && !chip.for.includes(item.short)) chip.for.push(item.short);
    }
  }
  return [...chips.values()];
}

/** "salmon (omega-3)" or "salmon (omega-3, vitamin D)". */
export function nutrientChipText(chip: NutrientFoodChip): string {
  return `${chip.food} (${chip.for.join(', ')})`;
}

/** DOM id of one nutrient's block in the details chapter. */
export const nutrientDetailIdPrefix = 'summary-nutrient-';

export function nutrientDetailId(id: NutrientId): string {
  return `${nutrientDetailIdPrefix}${id}`;
}

function joinWords(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "Based on 2 results (CYP2R1 and GC)." Names genes as support, at most three, then a count of the rest. */
export function nutrientBasisLine(insight: Pick<NutrientInsight, 'marker_count' | 'genes'>): string {
  const count = insight.marker_count;
  const noun = count === 1 ? 'result' : 'results';
  if (insight.genes.length === 0) return `Based on ${count} ${noun}.`;
  const shown = insight.genes.slice(0, 3);
  const rest = insight.genes.length - shown.length;
  const genes = rest > 0 ? `${shown.join(', ')} and ${rest} more` : joinWords(shown);
  return `Based on ${count} ${noun} (${genes}).`;
}

/** "B12, folate and vitamin D": the nutrient names for a sentence. */
export function nutrientNamesText(names: readonly string[]): string {
  return joinWords(names);
}
