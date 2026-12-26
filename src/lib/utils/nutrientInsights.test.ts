import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getFoodGuide } from './foodGuide';
import {
  GENERAL_FOODS_LABEL,
  NUTRIENT_FALLBACK_LINE,
  NUTRIENT_FALLBACK_TITLE,
  NUTRIENT_HONESTY,
  NUTRIENT_MARKER_RULES,
  NUTRIENTS,
  SUPPLEMENT_CAVEAT,
  type NutrientId,
} from './nutrientInsightRules';
import {
  buildNutrientInsights,
  cardNutrients,
  markersOfReport,
  NUTRIENT_CARD_LIMIT,
  nutrientBasisLine,
  nutrientChipText,
  nutrientDetailId,
  nutrientFoodChips,
  nutrientNamesText,
  resolveNutrientFoods,
  type NutrientInsight,
  type NutrientMarkerInput,
} from './nutrientInsights';

/* ------------------------------ synthetic input (no genotype letters anywhere) ------------------------------ */

const rule = (rsid: string) => {
  const found = NUTRIENT_MARKER_RULES.find((entry) => entry.rsid === rsid);
  if (!found) throw new Error(`no rule for ${rsid}`);
  return found;
};

function marker(rsid: string, copies: number | null = 1, over: Partial<NutrientMarkerInput> = {}): NutrientMarkerInput {
  return {
    rsid,
    gene: `GENE_${rsid.slice(2, 6)}`,
    link_id: `link-${rsid}`,
    evidence_tier: 'B_replicated_common_marker',
    effect_count: copies,
    interpretation_allowed: true,
    ...over,
  };
}

const idsOf = (items: readonly NutrientInsight[]): NutrientId[] => items.map((item) => item.id);

/* ------------------------------ the rules agree with the shipped packs ------------------------------ */

const PACK_DIR = join(__dirname, '..', 'marker-packs');
interface PackRow { rsid: string; gene: string; evidence_tier?: string; effect_direction?: string }
const PACK_ROWS: Array<PackRow & { pack: string }> = (
  JSON.parse(readFileSync(join(PACK_DIR, 'manifest.json'), 'utf8')) as { packs: Array<{ id: string }> }
).packs.flatMap(({ id }) =>
  (JSON.parse(readFileSync(join(PACK_DIR, `${id}.json`), 'utf8')) as { markers?: PackRow[] }).markers?.map((row) => ({ ...row, pack: id })) ?? [],
);
const rowsFor = (rsid: string) => PACK_ROWS.filter((row) => row.rsid === rsid);
const bandOf = (tier: string | undefined) => String(tier ?? '').trim().charAt(0).toUpperCase();

describe('nutrient rules', () => {
  it('has one rule per rsID, each in a shipped marker pack', () => {
    const ids = NUTRIENT_MARKER_RULES.map((entry) => entry.rsid);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(rowsFor(id).length, `${id} is not in any shipped pack`).toBeGreaterThan(0);
  });

  it('only lets a row with a stated direction single a nutrient out: its best shipped tier is A, B or C and it makes a claim', () => {
    for (const entry of NUTRIENT_MARKER_RULES.filter((item) => item.direction !== 'unclear')) {
      const rows = rowsFor(entry.rsid);
      expect(rows.some((row) => 'ABC'.includes(bandOf(row.evidence_tier))), `${entry.rsid} tier`).toBe(true);
      expect(rows.some((row) => row.effect_direction !== 'no_claim'), `${entry.rsid} claims something`).toBe(true);
    }
  });

  it('writes a tendency for every direction a rule states, and only iron points toward more', () => {
    for (const nutrient of NUTRIENTS) {
      for (const direction of ['less', 'overload'] as const) {
        const stated = NUTRIENT_MARKER_RULES.some((entry) => entry.nutrient === nutrient.id && entry.direction === direction);
        if (stated) expect(nutrient.tendency[direction], `${nutrient.id} ${direction}`).toBeTruthy();
      }
    }
    expect(NUTRIENT_MARKER_RULES.filter((entry) => entry.direction === 'overload').every((entry) => entry.nutrient === 'iron')).toBe(true);
    expect(NUTRIENTS.find((nutrient) => nutrient.id === 'iron')?.tendency.mixed).toBeTruthy();
  });

  it('covers every nutrient the product names, and caffeine is not one', () => {
    expect(NUTRIENTS.map((nutrient) => nutrient.id).sort()).toEqual(
      ['b12', 'choline', 'copper', 'folate', 'iron', 'magnesium', 'omega-3', 'selenium', 'vitamin-a', 'vitamin-c', 'vitamin-d', 'zinc'].sort(),
    );
    expect(JSON.stringify(NUTRIENTS).toLowerCase()).not.toContain('caffeine');
  });
});

/* ------------------------------ foods ------------------------------ */

describe('foods that supply each nutrient', () => {
  it('points only at real food-guide groups and real foods in them', () => {
    for (const nutrient of NUTRIENTS) {
      for (const source of [...nutrient.foods, ...nutrient.go_easy]) {
        const group = getFoodGuide(source.concept, source.polarity ?? 'do')?.food_groups.find((entry) => entry.label === source.group);
        expect(group, `${nutrient.id}: ${source.concept} / ${source.group}`).toBeDefined();
        for (const food of source.foods ?? []) {
          expect(group?.foods, `${nutrient.id}: ${food} is not in ${source.group}`).toContain(food);
        }
      }
    }
  });

  it('gives every nutrient at least four foods, with no repeats', () => {
    for (const nutrient of NUTRIENTS) {
      const foods = resolveNutrientFoods(nutrient.foods);
      expect(foods.length, nutrient.id).toBeGreaterThanOrEqual(4);
      expect(new Set(foods.map((food) => food.toLowerCase())).size).toBe(foods.length);
    }
  });

  it('keeps foods that are not a real source of the nutrient out (the group lists that mix sources are narrowed)', () => {
    const vitaminD = resolveNutrientFoods(NUTRIENTS.find((nutrient) => nutrient.id === 'vitamin-d')!.foods);
    for (const notASource of ['plain yogurt', 'kefir', 'cheddar cheese', 'milk']) expect(vitaminD).not.toContain(notASource);
    expect(vitaminD).toEqual(expect.arrayContaining(['sardines', 'egg yolks']));
    const omega = resolveNutrientFoods(NUTRIENTS.find((nutrient) => nutrient.id === 'omega-3')!.foods);
    for (const lowInOmega3 of ['shrimp', 'cod', 'tilapia', 'scallops']) expect(omega).not.toContain(lowInOmega3);
    expect(omega.slice(0, 2)).toEqual(['salmon', 'sardines']);
    const iron = resolveNutrientFoods(NUTRIENTS.find((nutrient) => nutrient.id === 'iron')!.foods);
    expect(iron).not.toContain('oranges');
  });

  it('tells a reader how to find out, in a sentence, for every nutrient', () => {
    for (const nutrient of NUTRIENTS) {
      expect(nutrient.find_out, nutrient.id).toMatch(/test|look at what you eat|diet/i);
      expect(nutrient.role.length, nutrient.id).toBeGreaterThan(20);
    }
  });
});

/* ------------------------------ which nutrients are singled out ------------------------------ */

describe('singling a nutrient out', () => {
  it('shows nothing, honestly, when nothing was carried', () => {
    expect(buildNutrientInsights([])).toEqual({ items: [], looked_at: [] });
    expect(buildNutrientInsights([marker('rs2282679', 0), marker('rs855791', null)]).items).toEqual([]);
    expect(buildNutrientInsights(markersOfReport(null)).items).toEqual([]);
    expect(buildNutrientInsights(markersOfReport({ sections: [] })).items).toEqual([]);
  });

  it('singles out vitamin D from a carried marker with a stated direction, with its tendency, test and foods', () => {
    const { items } = buildNutrientInsights([marker('rs2282679')]);
    expect(idsOf(items)).toEqual(['vitamin-d']);
    const [vitaminD] = items;
    expect(vitaminD.direction).toBe('less');
    expect(vitaminD.tendency).toMatch(/^Your DNA suggests/);
    expect(vitaminD.find_out).toMatch(/25-OH vitamin D/);
    expect(vitaminD.foods.length).toBeGreaterThanOrEqual(4);
    expect(vitaminD.marker_count).toBe(1);
    expect(vitaminD.basis_marker_link_ids).toEqual(['link-rs2282679']);
  });

  it('never singles a nutrient out for a marker whose direction is unresolved; it only says it was checked', () => {
    const result = buildNutrientInsights([marker('rs2228570'), marker('rs174547'), marker('rs7946'), marker('rs13266634')]);
    expect(result.items).toEqual([]);
    expect(result.looked_at).toEqual(['Vitamin D', 'Omega-3 fats (EPA and DHA)', 'Choline', 'Zinc']);
    // A nutrient that IS singled out is not also listed as "checked".
    const both = buildNutrientInsights([marker('rs2228570'), marker('rs2282679')]);
    expect(idsOf(both.items)).toEqual(['vitamin-d']);
    expect(both.looked_at).toEqual([]);
  });

  it('ignores a marker the engine did not allow, did not count, or that is weak (tier D or E)', () => {
    expect(buildNutrientInsights([marker('rs2282679', 1, { interpretation_allowed: false })]).items).toEqual([]);
    expect(buildNutrientInsights([marker('rs2282679', 0)]).items).toEqual([]);
    expect(buildNutrientInsights([marker('rs2282679', Number.NaN)]).items).toEqual([]);
    expect(buildNutrientInsights([marker('rs2282679', 1, { evidence_tier: 'D_research_only' })]).items).toEqual([]);
    expect(buildNutrientInsights([marker('rs2282679', 1, { evidence_tier: 'E_negative_evidence_or_gap' })]).items).toEqual([]);
    expect(buildNutrientInsights([marker('rs0000000')]).items).toEqual([]);
  });

  it('labels the evidence from the existing tier, never a new score', () => {
    const tier = (evidence_tier: string) => buildNutrientInsights([marker('rs2282679', 1, { evidence_tier })]).items[0]?.confidence;
    expect(tier('A_clinical_guideline')).toBe('strong');
    expect(tier('B_replicated_common_marker')).toBe('moderate');
    expect(tier('C_candidate_OR_mechanistic')).toBe('early');
  });

  it('counts one rsID once when several packs carry it, and takes its best tier', () => {
    const { items } = buildNutrientInsights([
      marker('rs2282679', 1, { evidence_tier: 'C_biohacker_hypothesis', link_id: 'link-a' }),
      marker('rs2282679', 1, { evidence_tier: 'B_replicated_common_marker', link_id: 'link-b' }),
    ]);
    expect(items).toHaveLength(1);
    expect(items[0].marker_count).toBe(1);
    expect(items[0].confidence).toBe('moderate');
    expect(items[0].basis_marker_link_ids).toEqual(['link-a', 'link-b']);
  });

  it('asks for two copies where studies only describe the pattern with two (MTHFR), and one where each copy adds up', () => {
    expect(rule('rs1801133').minCopies).toBe(2);
    expect(buildNutrientInsights([marker('rs1801133', 1)]).items).toEqual([]);
    const two = buildNutrientInsights([marker('rs1801133', 2)]).items;
    expect(idsOf(two)).toEqual(['folate']);
    expect(two[0].tendency).toContain('Getting enough folate from food usually makes up for this');
    expect(idsOf(buildNutrientInsights([marker('rs10741657', 1)]).items)).toEqual(['vitamin-d']);
  });

  it('counts one copy in each of two iron rows as two copies together, and one copy alone as nothing', () => {
    expect(buildNutrientInsights([marker('rs1800562', 1, { evidence_tier: 'A_clinical_guideline' })]).items).toEqual([]);
    const compound = buildNutrientInsights([
      marker('rs1800562', 1, { evidence_tier: 'A_clinical_guideline' }),
      marker('rs1799945', 1, { evidence_tier: 'A_clinical_guideline' }),
    ]).items;
    expect(idsOf(compound)).toEqual(['iron']);
    expect(compound[0].direction).toBe('overload');
    expect(compound[0].confidence).toBe('strong');
  });

  it('never tells a person whose iron points toward more to eat more iron: it lists foods to go easy on instead', () => {
    const [iron] = buildNutrientInsights([marker('rs1800562', 2, { evidence_tier: 'A_clinical_guideline' })]).items;
    expect(iron.direction).toBe('overload');
    expect(iron.tendency).toMatch(/more iron than usual/);
    expect(iron.foods).toEqual([]);
    expect(iron.foods_note).toBeUndefined();
    expect(iron.go_easy.length).toBeGreaterThan(0);
    expect(iron.go_easy.join(' ').toLowerCase()).toMatch(/iron|fortified|enriched/);
    expect(iron.caution).toMatch(/Do not take iron pills unless a blood test/);
  });

  it('says so plainly when iron points both ways, and then lists no foods to eat', () => {
    const [iron] = buildNutrientInsights([
      marker('rs1800562', 2, { evidence_tier: 'A_clinical_guideline' }),
      marker('rs855791', 1),
    ]).items;
    expect(iron.direction).toBe('mixed');
    expect(iron.tendency).toContain('two directions');
    expect(iron.foods).toEqual([]);
    expect(iron.marker_count).toBe(2);
  });

  it('for a lower-iron tendency lists foods, with the vitamin C tip and a blood test first', () => {
    const [iron] = buildNutrientInsights([marker('rs855791', 1)]).items;
    expect(iron.direction).toBe('less');
    expect(iron.foods.length).toBeGreaterThanOrEqual(4);
    expect(iron.foods_note).toContain('vitamin C');
    expect(iron.find_out).toMatch(/ferritin/i);
    expect(iron.go_easy).toEqual([]);
  });

  it('orders by evidence, then markers behind it, then a fixed order, whatever order the markers arrive in', () => {
    const input = [
      marker('rs2282679', 1),
      marker('rs10741657', 1),
      marker('rs1801198', 1, { evidence_tier: 'C_candidate_OR_mechanistic' }),
      marker('rs855791', 1),
      marker('rs2229738', 1),
      marker('rs33972313', 1),
      marker('rs1801133', 2),
    ];
    const forward = buildNutrientInsights(input);
    // Moderate evidence: vitamin D has two markers so it leads; then folate, omega-3, iron, vitamin C in fixed order; B12 is early.
    expect(idsOf(forward.items)).toEqual(['vitamin-d', 'folate', 'omega-3', 'iron', 'vitamin-c', 'b12']);
    expect(buildNutrientInsights([...input].reverse())).toEqual(forward);
    expect(buildNutrientInsights([...input.slice(3), ...input.slice(0, 3)])).toEqual(forward);
  });

  it('shows at most four nutrients on the first screen and keeps the rest for the details', () => {
    const all = buildNutrientInsights([
      marker('rs2282679'), marker('rs1801133', 2), marker('rs2229738'), marker('rs855791'), marker('rs33972313'),
    ]);
    expect(all.items).toHaveLength(5);
    expect(cardNutrients(all)).toHaveLength(NUTRIENT_CARD_LIMIT);
    expect(cardNutrients(all)).toEqual(all.items.slice(0, NUTRIENT_CARD_LIMIT));
  });

  it('works on markers taken from the real shipped packs (real tier strings, no genotype letters)', () => {
    const fromPacks = (rsid: string) => rowsFor(rsid).map((row) => marker(rsid, 2, { evidence_tier: row.evidence_tier ?? '', gene: row.gene }));
    const real = buildNutrientInsights(
      ['rs2282679', 'rs10741657', 'rs12785878', 'rs855791', 'rs2229738', 'rs1801198', 'rs1801133', 'rs33972313'].flatMap(fromPacks),
    );
    expect(idsOf(real.items).sort()).toEqual(['b12', 'folate', 'iron', 'omega-3', 'vitamin-c', 'vitamin-d']);
    const vitaminD = real.items.find((item) => item.id === 'vitamin-d')!;
    expect(vitaminD.marker_count).toBe(3);
    expect(vitaminD.genes).toEqual(['CYP2R1', 'DHCR7', 'GC']);
    expect(vitaminD.confidence).toBe('moderate');
    expect(real.items.find((item) => item.id === 'b12')?.confidence).toBe('early');
  });
});

/* ------------------------------ food chips with the nutrient on each ------------------------------ */

describe('foods as a byproduct of the nutrients', () => {
  const sample = buildNutrientInsights([marker('rs2282679'), marker('rs2229738'), marker('rs1801198', 1, { evidence_tier: 'B_x' }), marker('rs1801133', 2)]).items;

  it('puts the nutrient on every food chip', () => {
    const chips = nutrientFoodChips(cardNutrients({ items: sample, looked_at: [] }));
    expect(chips.length).toBeGreaterThan(0);
    for (const chip of chips) {
      expect(chip.for.length).toBeGreaterThan(0);
      expect(nutrientChipText(chip)).toMatch(/\(.+\)$/);
    }
    // A food shows every shown nutrient it supplies: salmon is a B12 and an omega-3 food here.
    expect(chips.map(nutrientChipText)).toContain('salmon (B12, omega-3)');
  });

  it('takes foods from every nutrient in turn, so none is left out, and respects the limit', () => {
    const shown = cardNutrients({ items: sample, looked_at: [] });
    const chips = nutrientFoodChips(shown, 8);
    expect(chips.length).toBeLessThanOrEqual(8);
    const covered = new Set(chips.flatMap((chip) => chip.for));
    for (const item of shown) expect(covered, item.id).toContain(item.short);
    expect(nutrientFoodChips(shown, 4)).toHaveLength(4);
    expect(nutrientFoodChips([], 8)).toEqual([]);
  });

  it('merges a food that supplies two shown nutrients into one chip naming both', () => {
    const two = buildNutrientInsights([marker('rs2282679'), marker('rs2229738')]).items;
    const chips = nutrientFoodChips(two, 20);
    const salmon = chips.filter((chip) => chip.food.toLowerCase() === 'salmon');
    expect(salmon).toHaveLength(1);
    expect(salmon[0].for.sort()).toEqual(['omega-3']);
    const fish = chips.find((chip) => chip.food === 'sardines');
    expect(fish?.for.sort()).toEqual(['omega-3', 'vitamin D']);
    expect(nutrientChipText(fish!)).toMatch(/^sardines \((?:omega-3, vitamin D|vitamin D, omega-3)\)$/);
  });

  it('shows no food chip for a nutrient that points toward more (iron overload)', () => {
    const items = buildNutrientInsights([marker('rs1800562', 2, { evidence_tier: 'A_clinical_guideline' })]).items;
    expect(nutrientFoodChips(items)).toEqual([]);
  });
});

describe('helpers', () => {
  it('names the basis in a short line, genes as support, at most three', () => {
    expect(nutrientBasisLine({ marker_count: 1, genes: ['GC'] })).toBe('Based on 1 result (GC).');
    expect(nutrientBasisLine({ marker_count: 2, genes: ['CYP2R1', 'GC'] })).toBe('Based on 2 results (CYP2R1 and GC).');
    expect(nutrientBasisLine({ marker_count: 5, genes: ['A', 'B', 'C', 'D', 'E'] })).toBe('Based on 5 results (A, B, C and 2 more).');
    expect(nutrientBasisLine({ marker_count: 1, genes: [] })).toBe('Based on 1 result.');
    expect(nutrientNamesText(['Vitamin D'])).toBe('Vitamin D');
    expect(nutrientNamesText(['B12', 'Folate', 'Zinc'])).toBe('B12, Folate and Zinc');
    expect(nutrientDetailId('b12')).toBe('summary-nutrient-b12');
  });

  it('flattens the sections of a report', () => {
    const report = { sections: [{ markers: [marker('rs1')] }, { markers: [marker('rs2'), marker('rs3')] }, {}] };
    expect(markersOfReport(report).map((entry) => entry.rsid)).toEqual(['rs1', 'rs2', 'rs3']);
  });
});

/* ------------------------------ plain copy: reading level, claims, honesty ------------------------------ */

function everyLine(): Array<{ where: string; text: string }> {
  const lines: Array<{ where: string; text: string }> = [];
  for (const nutrient of NUTRIENTS) {
    const parts: Array<[string, string | undefined]> = [
      ['name', nutrient.name],
      ['role', nutrient.role],
      ['find_out', nutrient.find_out],
      ['foods_note', nutrient.foods_note],
      ['caution', nutrient.caution],
      ['tendency.less', nutrient.tendency.less],
      ['tendency.overload', nutrient.tendency.overload],
      ['tendency.mixed', nutrient.tendency.mixed],
    ];
    for (const [field, text] of parts) if (text) lines.push({ where: `${nutrient.id}.${field}`, text });
  }
  for (const [where, text] of [
    ['SUPPLEMENT_CAVEAT', SUPPLEMENT_CAVEAT],
    ['NUTRIENT_HONESTY', NUTRIENT_HONESTY],
    ['NUTRIENT_FALLBACK_TITLE', NUTRIENT_FALLBACK_TITLE],
    ['NUTRIENT_FALLBACK_LINE', NUTRIENT_FALLBACK_LINE],
    ['GENERAL_FOODS_LABEL', GENERAL_FOODS_LABEL],
  ] as const) {
    lines.push({ where, text });
  }
  return lines;
}

const sentencesOf = (text: string) => text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
const wordsOf = (text: string) => text.match(/[A-Za-z0-9'-]+/g) ?? [];

function syllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  let count = (clean.match(/[aeiouy]+/g) ?? []).length;
  if (clean.endsWith('e') && !clean.endsWith('le') && count > 1) count -= 1;
  return Math.max(1, count);
}

describe('plain copy', () => {
  const lines = everyLine();

  it('keeps every sentence short and the average reading grade at 8 or below (Flesch-Kincaid)', () => {
    let words = 0;
    let sentences = 0;
    let syl = 0;
    for (const { where, text } of lines) {
      for (const sentence of sentencesOf(text)) {
        const count = wordsOf(sentence).length;
        expect(count, `${where}: ${sentence}`).toBeLessThanOrEqual(24);
        words += count;
        sentences += 1;
        syl += wordsOf(sentence).reduce((sum, word) => sum + syllables(word), 0);
      }
    }
    const grade = 0.39 * (words / sentences) + 11.8 * (syl / words) - 15.59;
    expect(grade).toBeLessThanOrEqual(8);
  });

  it('uses no jargon the reader would stumble on, and no genotype words', () => {
    const JARGON = /\b(?:alleles?|genotypes?|variants?|snps?|markers?|polymorphisms?|homozygous|heterozygous|mutations?|pathogenic|methylation|hepcidin|ferroportin|haplotypes?)\b/i;
    for (const { where, text } of lines) expect(text, where).not.toMatch(JARGON);
  });

  it('never claims to cure, prevent, treat, boost or diagnose, states no dose, and never names a deficiency', () => {
    const FORBIDDEN: Array<[RegExp, string]> = [
      [/\b(?:cure[sd]?|curing|prevent(?:s|ed|ing|ion)?|treat(?:s|ed|ing|ment)?|heal(?:s|ed|ing)?|reverse[sd]?)\b/i, 'cure, prevention or treatment claim'],
      [/\b(?:boosts?|detox\w*|miracle|superfoods?|guarantee[sd]?|proven|optimi[sz]e\w*)\b/i, 'overclaim'],
      [/\b(?:deficien\w+|diagnos\w+|toxic|toxicity)\b/i, 'deficiency, toxicity or diagnosis wording'],
      [/\b\d+(?:\.\d+)?\s?(?:mg|mcg|µg|g|kg|grams?|ml|l|iu|oz|cups?|tbsp|tsp|servings?|times|days)\b/i, 'dose or portion'],
      [/\d\s?%/, 'percentage'],
    ];
    for (const { where, text } of lines) {
      for (const [pattern, label] of FORBIDDEN) expect(text, `${where}: ${label}`).not.toMatch(pattern);
    }
    for (const bad of ['Cures it', 'prevent disease', 'a vitamin D deficiency', 'take 400 mg', 'raise it by 20%']) {
      expect(FORBIDDEN.some(([pattern]) => pattern.test(bad)), bad).toBe(true);
    }
  });

  it('frames a tendency as a possibility from DNA, and says once that a blood test is the way to know', () => {
    for (const nutrient of NUTRIENTS) {
      for (const text of Object.values(nutrient.tendency)) expect(text, nutrient.id).toMatch(/^Your (?:DNA suggests|results point)\b/);
    }
    expect(NUTRIENT_HONESTY).toContain('not a test result');
    expect(NUTRIENT_HONESTY).toContain('blood test');
  });

  it('only ever sends a reader to a doctor or pharmacist for supplements, and never to iron pills', () => {
    expect(SUPPLEMENT_CAVEAT).toMatch(/Ask your doctor or pharmacist before you take supplements/);
    expect(SUPPLEMENT_CAVEAT).toContain('iron');
    for (const { where, text } of lines) {
      expect(text, where).not.toMatch(/\b(?:you should take|take (?:more|extra|a|an)|start taking|add (?:a |an )?(?:supplement|iron|pill))\b/i);
    }
    const iron = NUTRIENTS.find((nutrient) => nutrient.id === 'iron')!;
    expect([iron.tendency.less, iron.tendency.overload, iron.tendency.mixed, iron.foods_note].join(' ')).not.toMatch(/supplement|pills?\b|extra iron/i);
    expect(iron.caution).toMatch(/^Do not take iron pills unless a blood test shows you need them/);
  });

  it('labels the fallback honestly and the general list as not from the DNA', () => {
    expect(NUTRIENT_FALLBACK_TITLE).toBe('Nothing in your DNA singled out a nutrient.');
    expect(NUTRIENT_FALLBACK_LINE).toMatch(/^The usual basics still apply/);
    expect(GENERAL_FOODS_LABEL).toBe('General healthy eating (not from your DNA)');
  });
});
