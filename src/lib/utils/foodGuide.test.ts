// ./src/lib/utils/foodGuide.test.ts
import { describe, expect, it } from 'vitest';
import type { FoodGuideEntry } from './foodGuide.types';
import { FOOD_BENEFIT_AREAS, FOOD_GUIDE, FOOD_TERM_GLOSSARY, getFoodGuide } from './foodGuide';
import { FOOD_DO_CONCEPTS, FOOD_LIMIT_CONCEPTS, type ThemeConcept } from './recommendationThemeRules';

const ALL_FOOD_CONCEPTS: Array<{ concept: ThemeConcept; polarity: 'do' | 'limit' }> = [
  ...FOOD_DO_CONCEPTS.map((concept) => ({ concept, polarity: 'do' as const })),
  ...FOOD_LIMIT_CONCEPTS.map((concept) => ({ concept, polarity: 'limit' as const })),
];

function guideFor(id: string, polarity: 'do' | 'limit' = 'do'): FoodGuideEntry {
  const guide = getFoodGuide(id, polarity);
  expect(guide, `${polarity} guide for ${id}`).toBeDefined();
  return guide as FoodGuideEntry;
}

/** Every authored string in a guide, with the field it came from. */
function guideStrings(guide: FoodGuideEntry): Array<{ field: string; text: string }> {
  return [
    { field: 'in_plain_words', text: guide.in_plain_words },
    { field: 'why_it_helps', text: guide.why_it_helps },
    ...(guide.easy_start ? [{ field: 'easy_start', text: guide.easy_start }] : []),
    ...(guide.watch_out ? [{ field: 'watch_out', text: guide.watch_out }] : []),
    ...guide.terms.flatMap((term) => [
      { field: 'term', text: term.term },
      { field: 'term.plain', text: term.plain },
    ]),
    ...guide.food_groups.flatMap((group) => [
      { field: 'group.label', text: group.label },
      ...group.foods.map((food) => ({ field: 'group.food', text: food })),
    ]),
  ];
}

/** The reader-facing prose of the theme and its guide (no food names, no term definitions). */
function proseOf(concept: ThemeConcept, guide: FoodGuideEntry): string[] {
  return [concept.headline, concept.summary, guide.in_plain_words, guide.why_it_helps, guide.easy_start ?? '', guide.watch_out ?? ''];
}

function wordsIn(sentence: string): number {
  return sentence.trim().split(/\s+/).filter(Boolean).length;
}

function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
}

describe('coverage', () => {
  it('has a guide for every food concept, keyed by polarity, and no guide without a concept', () => {
    for (const { concept, polarity } of ALL_FOOD_CONCEPTS) {
      const guide = guideFor(concept.id, polarity);
      expect(guide.concept_id).toBe(concept.id);
    }
    const expectedKeys = ALL_FOOD_CONCEPTS.map(({ concept, polarity }) => (polarity === 'limit' ? `limit:${concept.id}` : concept.id));
    expect(Object.keys(FOOD_GUIDE).sort()).toEqual([...expectedKeys].sort());
  });

  it('keeps the lean-in and go-easy dairy guides separate', () => {
    expect(guideFor('dairy-and-lactose', 'do')).not.toBe(guideFor('dairy-and-lactose', 'limit'));
    expect(getFoodGuide('not-a-concept')).toBeUndefined();
    expect(getFoodGuide('alcohol', 'do')).toBeUndefined();
  });

  it('never leaves a group empty and respects the size limits', () => {
    for (const guide of Object.values(FOOD_GUIDE)) {
      expect(guide.food_groups.length, guide.concept_id).toBeGreaterThan(0);
      expect(guide.food_groups.length, guide.concept_id).toBeLessThanOrEqual(4);
      for (const group of guide.food_groups) {
        expect(group.label.trim(), guide.concept_id).not.toBe('');
        expect(group.foods.length, `${guide.concept_id} / ${group.label}`).toBeGreaterThan(0);
        expect(group.foods.length, `${guide.concept_id} / ${group.label}`).toBeLessThanOrEqual(8);
        expect(new Set(group.foods.map((food) => food.toLowerCase())).size).toBe(group.foods.length);
        for (const food of group.foods) {
          // A food is a short noun phrase a reader can picture, not a sentence.
          expect(food.trim(), group.label).not.toBe('');
          expect(food).not.toMatch(/[.;]/);
          expect(wordsIn(food), `${guide.concept_id}: ${food}`).toBeLessThanOrEqual(6);
        }
      }
      expect(guide.in_plain_words.trim()).not.toBe('');
      expect(guide.why_it_helps.trim()).not.toBe('');
    }
  });

  it('only names valid benefit areas, once each', () => {
    for (const guide of Object.values(FOOD_GUIDE)) {
      for (const area of guide.helps_with) expect(FOOD_BENEFIT_AREAS).toContain(area);
      expect(new Set(guide.helps_with).size).toBe(guide.helps_with.length);
    }
    // The blood sugar and weight lens has real content behind it.
    const lens = Object.values(FOOD_GUIDE).filter((guide) => guide.helps_with.some((area) => area === 'blood-sugar' || area === 'weight'));
    expect(lens.length).toBeGreaterThanOrEqual(5);
  });
});

describe('word meanings', () => {
  // Each technical word the copy can use, and a fragment of the term that must explain it.
  const TECHNICAL_WORDS: Array<[RegExp, string]> = [
    [/\bfiber\b/i, 'fiber'],
    [/omega-3/i, 'omega-3'],
    [/\b(?:dha|epa)\b/i, 'dha and epa'],
    [/whole grain/i, 'whole grains'],
    [/\blegumes?\b/i, 'legumes'],
    [/refined carb/i, 'refined carbohydrates'],
    [/\bfolate\b/i, 'folate'],
    [/\bb-?12\b/i, 'b12'],
    [/vitamin k\b/i, 'vitamin k'],
    [/vitamin d\b/i, 'vitamin d'],
    [/vitamin c\b/i, 'vitamin c'],
    [/\bcalcium\b/i, 'calcium'],
    [/\biron\b/i, 'iron'],
    [/\bmagnesium\b/i, 'magnesium'],
    [/\bselenium\b/i, 'selenium'],
    [/\bpurines?\b/i, 'purines'],
    [/uric acid/i, 'uric acid'],
    [/\blactose\b/i, 'lactose'],
    [/fortified/i, 'fortified'],
    [/enriched/i, 'enriched'],
    [/fermented/i, 'fermented'],
    [/\bsaturated\b/i, 'saturated fat'],
    [/\btrans fats?\b/i, 'trans fat'],
    [/\bmercury\b/i, 'mercury'],
    [/glycemic/i, 'glycemic index'],
    [/\bcaffeine\b/i, 'caffeine'],
    [/\bprotein\b/i, 'protein'],
    [/minimally processed/i, 'minimally processed'],
    [/processed meat/i, 'processed meat'],
    [/added sugar/i, 'added sugar'],
    [/high-fructose corn syrup/i, 'high-fructose corn syrup'],
    [/blood sugar/i, 'blood sugar'],
    [/cholesterol/i, 'cholesterol'],
    [/healthy fats/i, 'healthy fats'],
  ];

  it('uses every listed term in the concept wording', () => {
    for (const { concept, polarity } of ALL_FOOD_CONCEPTS) {
      const guide = guideFor(concept.id, polarity);
      const haystack = [
        ...proseOf(concept, guide),
        ...guide.food_groups.flatMap((group) => [group.label, ...group.foods]),
      ].join(' ').toLowerCase();
      for (const { term } of guide.terms) {
        expect(haystack, `${polarity}:${concept.id} term "${term}" is not used in its own copy`).toContain(term.toLowerCase());
      }
    }
  });

  it('explains every technical word the theme copy and guide prose use', () => {
    for (const { concept, polarity } of ALL_FOOD_CONCEPTS) {
      const guide = guideFor(concept.id, polarity);
      const prose = proseOf(concept, guide).join(' ');
      const explained = guide.terms.map((entry) => entry.term.toLowerCase());
      for (const [word, fragment] of TECHNICAL_WORDS) {
        if (!word.test(prose)) continue;
        expect(
          explained.some((term) => term.includes(fragment)),
          `${polarity}:${concept.id} uses "${fragment}" without a term entry`,
        ).toBe(true);
      }
    }
  });

  it('writes every term as a short plain sentence and mirrors it in the glossary', () => {
    for (const guide of Object.values(FOOD_GUIDE)) {
      expect(new Set(guide.terms.map((entry) => entry.term.toLowerCase())).size).toBe(guide.terms.length);
      for (const { term, plain } of guide.terms) {
        expect(plain.trim().length, term).toBeGreaterThan(10);
        expect(FOOD_TERM_GLOSSARY[term.toLowerCase()], term).toBe(plain);
      }
    }
  });
});

describe('reading level', () => {
  it('keeps every sentence under 29 words', () => {
    for (const { concept, polarity } of ALL_FOOD_CONCEPTS) {
      const guide = guideFor(concept.id, polarity);
      const prose = [...proseOf(concept, guide), ...guide.terms.map((entry) => entry.plain)];
      for (const block of prose) {
        for (const sentence of sentencesOf(block)) {
          expect(wordsIn(sentence), `${polarity}:${concept.id}: ${sentence}`).toBeLessThanOrEqual(28);
        }
      }
    }
  });

  it('keeps the average sentence short', () => {
    const sentences = Object.values(FOOD_GUIDE).flatMap((guide) =>
      [guide.in_plain_words, guide.why_it_helps, guide.easy_start ?? '', guide.watch_out ?? '', ...guide.terms.map((entry) => entry.plain)]
        .flatMap(sentencesOf));
    const average = sentences.reduce((total, sentence) => total + wordsIn(sentence), 0) / sentences.length;
    expect(average).toBeLessThan(20);
  });
});

describe('everyday foods the reader asked for', () => {
  const foodsOf = (guide: FoodGuideEntry, label: RegExp): string[] =>
    guide.food_groups.filter((group) => label.test(group.label)).flatMap((group) => group.foods.map((food) => food.toLowerCase()));

  it('lists spinach, kale, romaine, arugula and collard greens under leafy greens', () => {
    const fiber = guideFor('fiber-and-whole-foods');
    const leafy = foodsOf(fiber, /^leafy greens/i);
    for (const food of ['spinach', 'kale', 'romaine', 'arugula', 'collard greens']) {
      expect(leafy.some((entry) => entry.includes(food)), food).toBe(true);
    }
  });

  it('lists asparagus, broccoli and green beans under green vegetables', () => {
    const green = foodsOf(guideFor('fiber-and-whole-foods'), /green .*vegetables/i);
    for (const food of ['asparagus', 'broccoli', 'green beans']) expect(green).toContain(food);
  });

  it('names chia, flax, hemp and pumpkin seeds under seeds, with flax ground', () => {
    const seeds = foodsOf(guideFor('healthy-fats'), /^seeds$/i);
    for (const food of ['chia seeds', 'ground flax seeds', 'hemp seeds', 'pumpkin seeds']) expect(seeds).toContain(food);
  });

  it('gives plant, animal and budget options for protein and the vitamin themes', () => {
    const protein = guideFor('protein-foods');
    expect(foodsOf(protein, /beans/i)).toEqual(expect.arrayContaining(['lentils', 'tofu']));
    expect(foodsOf(protein, /eggs|chicken/i)).toEqual(expect.arrayContaining(['eggs', 'chicken breast']));
    expect(protein.easy_start).toMatch(/low-cost/i);
    const b12 = foodsOf(guideFor('b-vitamin-foods'), /^B12/);
    expect(b12.some((food) => food.includes('fortified'))).toBe(true);
    expect(b12).toContain('eggs');
    const omega = guideFor('fish-and-omega-3');
    expect(foodsOf(omega, /plant/i)).toEqual(expect.arrayContaining(['walnuts', 'chia seeds']));
    expect(omega.easy_start).toMatch(/canned/i);
  });

  it('gives the go-easy lists concrete foods and a swap line', () => {
    const sugar = guideFor('refined-carbs-and-sugar', 'limit');
    const all = sugar.food_groups.flatMap((group) => group.foods.map((food) => food.toLowerCase()));
    for (const food of ['soda', 'sweet tea', 'fruit juice', 'energy drinks', 'white bread', 'pastries', 'candy']) {
      expect(all, food).toContain(food);
    }
    expect(sugar.easy_start).toMatch(/swap soda for water/i);
    for (const id of ['alcohol', 'caffeine', 'processed-and-red-meat', 'unhealthy-fats']) {
      expect(guideFor(id, 'limit').easy_start, id).toMatch(/swap|cook with|instead/i);
    }
    expect(foodsOf(guideFor('alcohol', 'limit'), /./)).toEqual(expect.arrayContaining(['beer', 'red wine', 'vodka']));
    expect(foodsOf(guideFor('caffeine', 'limit'), /./)).toEqual(expect.arrayContaining(['brewed coffee', 'cola', 'energy drinks']));
    expect(foodsOf(guideFor('processed-and-red-meat', 'limit'), /./)).toEqual(expect.arrayContaining(['bacon', 'hot dogs', 'ground beef']));
  });
});

describe('cautions that belong with the habit', () => {
  it('warns about vitamin K foods and blood thinners wherever leafy greens lead', () => {
    for (const id of ['fiber-and-whole-foods', 'bone-foods', 'b-vitamin-foods']) {
      const warning = guideFor(id).watch_out ?? '';
      expect(warning, id).toMatch(/blood thinner/i);
      expect(warning, id).toMatch(/warfarin/i);
      expect(warning, id).toMatch(/vitamin K/);
      expect(warning, id).toMatch(/doctor or pharmacist|doctor/i);
    }
  });

  it('covers nut and seed allergy, grapefruit, iron, alcohol and diabetes medicine', () => {
    expect(guideFor('healthy-fats').watch_out).toMatch(/allergy/i);
    expect(guideFor('fiber-and-whole-foods').watch_out).toMatch(/grapefruit/i);
    expect(guideFor('iron-foods').watch_out).toMatch(/blood test/i);
    expect(guideFor('iron-fortified-foods', 'limit').watch_out).toMatch(/clinician/i);
    expect(guideFor('alcohol', 'limit').watch_out).toMatch(/pregnant|medicines/i);
    expect(guideFor('refined-carbs-and-sugar', 'limit').watch_out).toMatch(/insulin|diabetes/i);
    expect(guideFor('fish-and-omega-3').watch_out).toMatch(/pregnant/i);
  });
});

describe('claims', () => {
  const FORBIDDEN: Array<[RegExp, string]> = [
    [/\b(?:cure[sd]?|curing|prevent(?:s|ed|ing|ion)?|treat(?:s|ed|ing|ment)?|heal(?:s|ed|ing)?|reverse[sd]?|reversing)\b/i, 'cure, prevention or treatment claim'],
    [/\b(?:boosts?|detox\w*|miracle|superfoods?|guarantee[sd]?|proven)\b/i, 'overclaim'],
    [/\b(?:diagnos\w+|disease-free|risk-free)\b/i, 'diagnosis or safety guarantee'],
    // A dose or portion: a number with a unit, or a percent.
    [/\b\d+(?:\.\d+)?\s?(?:mg|mcg|µg|g|kg|grams?|ml|l|liters?|iu|oz|ounces?|cups?|tbsp|tsp|servings?|calories|kcal|times|days|hours|minutes)\b/i, 'dose or portion'],
    [/\d\s?%/, 'percentage'],
  ];

  it('never states a cure, prevention, treatment, dose or overclaim', () => {
    for (const [key, guide] of Object.entries(FOOD_GUIDE)) {
      for (const { field, text } of guideStrings(guide)) {
        for (const [pattern, label] of FORBIDDEN) {
          expect(text, `${key} ${field}: ${label}`).not.toMatch(pattern);
        }
      }
    }
  });

  it('keeps the guard itself honest', () => {
    for (const bad of ['Cures gout', 'helps prevent disease', 'treats diabetes', 'eat 30 g of fiber', 'about 2 cups a day', 'cut sugar by 50%', 'a detox plan']) {
      expect(FORBIDDEN.some(([pattern]) => pattern.test(bad)), bad).toBe(true);
    }
    for (const fine of ['Eat more fiber', 'B12 helps nerves', 'omega-3 fats', 'vitamin B12', 'a healthy heart']) {
      expect(FORBIDDEN.some(([pattern]) => pattern.test(fine)), fine).toBe(false);
    }
  });

  it('labels the guide as general nutrition, never a DNA result', () => {
    for (const [key, guide] of Object.entries(FOOD_GUIDE)) {
      for (const { field, text } of guideStrings(guide)) {
        expect(text, `${key} ${field}`).not.toMatch(/\byour (?:dna|genes?|genotype)\b|\bvariant\b/i);
      }
    }
  });
});
