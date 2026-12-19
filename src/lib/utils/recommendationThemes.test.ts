// ./src/lib/utils/recommendationThemes.test.ts
import { describe, expect, it } from 'vitest';
import guidance from '../marker-packs/actionability_guidance.json';
import type { RecommendationItem } from './actionabilityEngine';
import {
  buildActivityThemes,
  buildFoodThemes,
  buildSupplementThemes,
  cleanGeneSymbols,
  distinctExamples,
  markerJaccard,
  THEME_MAX_EXAMPLES,
  themesWithPolarity,
} from './recommendationThemes';
import type { RecommendationTheme } from './recommendationThemes.types';

function item(
  name: string,
  markers: string[],
  overrides: Partial<RecommendationItem> & { kind?: string } = {},
): RecommendationItem & { kind?: string } {
  const category = overrides.category ?? 'food';
  return {
    recommendation_id: `${category}:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name,
    category,
    basis_rule_ids: ['rule_a'],
    basis_topic_ids: ['rule_a'],
    basis_marker_ids: markers,
    basis_marker_link_ids: markers.map((id) => `link:${id}`),
    basis_genes: ['GENE1'],
    basis_marker_count: markers.length,
    basis_rule_count: 1,
    dna_basis: '',
    why_it_appears: `Based on your GENE1 variant (${markers.join(', ')})`,
    evidence_level: 'Moderate evidence',
    when_relevant: 'Most relevant to your goals and usual diet or routine.',
    conflicts: [],
    ...overrides,
  };
}

const FOUR = ['rs-a', 'rs-b', 'rs-c', 'rs-d'];
const SEVENTEEN = Array.from({ length: 17 }, (_, index) => `rs-bone-${String(index).padStart(2, '0')}`);

function mergedIds(themes: RecommendationTheme[]): string[] {
  return themes.flatMap((theme) => theme.merged_recommendation_ids);
}

function expectInvariants(items: RecommendationItem[], themes: RecommendationTheme[]): void {
  const inputIds = [...new Set(items.map((entry) => entry.recommendation_id))].sort();
  const themed = mergedIds(themes);
  // No id is lost and none is duplicated.
  expect([...themed].sort()).toEqual(inputIds);
  expect(new Set(themed).size).toBe(themed.length);
  expect(new Set(themes.map((theme) => theme.theme_id)).size).toBe(themes.length);

  const byId = new Map(items.map((entry) => [entry.recommendation_id, entry]));
  for (const theme of themes) {
    const members = theme.merged_recommendation_ids.map((id) => byId.get(id) as RecommendationItem);
    const union = (pick: (member: RecommendationItem) => string[]) =>
      [...new Set(members.flatMap(pick))].sort();
    expect(theme.basis_genes).toEqual(cleanGeneSymbols(members.flatMap((member) => member.basis_genes)));
    expect(theme.basis_marker_ids).toEqual(union((member) => member.basis_marker_ids));
    expect(theme.basis_marker_link_ids).toEqual(union((member) => member.basis_marker_link_ids));
    expect(theme.basis_topic_ids).toEqual(union((member) => member.basis_topic_ids));
    expect(theme.conflicts).toEqual(union((member) => member.conflicts));
    expect(theme.basis_marker_count).toBe(theme.basis_marker_ids.length);
    expect(theme.merged_names.sort()).toEqual([...new Set(members.map((member) => member.name))].sort());
    expect(theme.examples.length).toBeGreaterThan(0);
    expect(theme.examples.length).toBeLessThanOrEqual(THEME_MAX_EXAMPLES);
    expect(new Set(theme.examples.map((example) => example.toLowerCase())).size).toBe(theme.examples.length);
    expect(theme.headline.length).toBeGreaterThan(0);
    expect(theme.summary.length).toBeGreaterThan(0);
  }
}

describe('markerJaccard', () => {
  it('scores overlap and treats empty sets as no overlap', () => {
    expect(markerJaccard(new Set(['a', 'b']), new Set(['a', 'b']))).toBe(1);
    expect(markerJaccard(new Set(['a', 'b']), new Set(['b', 'c']))).toBeCloseTo(1 / 3);
    expect(markerJaccard(new Set(), new Set(['a']))).toBe(0);
    expect(markerJaccard(new Set(), new Set())).toBe(0);
  });
});

describe('food themes on the measured shape', () => {
  const favor = [
    item('Fiber-forward foods and minimally processed meals', FOUR, { basis_genes: ['GENE1', 'GENE2'] }),
    item('Oats, beans, vegetables, and other high-fiber foods', FOUR, { basis_genes: ['GENE3'] }),
    item('Fatty fish (salmon, sardines)', FOUR, { evidence_level: 'Higher evidence' }),
  ];
  const avoid = [
    item('Alcohol', FOUR),
    item('Highly refined carbohydrate-heavy meals', FOUR),
    item('Sugar-sweetened beverages', FOUR, { conflicts: ['Sugar-free diet noted'] }),
  ];
  const themes = buildFoodThemes(favor, avoid);

  it('collapses six items that share four markers into four themes', () => {
    expect(themes.map((theme) => theme.theme_id).sort()).toEqual([
      'food:fiber-and-whole-foods',
      'food:fish-and-omega-3',
      'food:limit-alcohol',
      'food:limit-refined-carbs-and-sugar',
    ]);
    expect(themesWithPolarity(themes, 'do')).toHaveLength(2);
    expect(themesWithPolarity(themes, 'limit')).toHaveLength(2);
    expectInvariants([...favor, ...avoid], themes);
  });

  it('keeps the union provenance of the merged items', () => {
    const fiber = themes.find((theme) => theme.theme_id === 'food:fiber-and-whole-foods');
    expect(fiber).toMatchObject({
      category: 'food',
      polarity: 'do',
      headline: 'Eat more fiber-rich plant foods',
      basis_genes: ['GENE1', 'GENE2', 'GENE3'],
      basis_marker_ids: FOUR,
      basis_marker_count: 4,
      merged_recommendation_ids: [
        'food:fiber-forward-foods-and-minimally-processed-meals',
        'food:oats-beans-vegetables-and-other-high-fiber-foods',
      ],
    });
    expect(fiber?.examples).toEqual([
      'Fiber-forward foods and minimally processed meals',
      'Oats, beans, vegetables, and other high-fiber foods',
    ]);
    const sugar = themes.find((theme) => theme.theme_id === 'food:limit-refined-carbs-and-sugar');
    expect(sugar?.merged_names).toHaveLength(2);
    expect(sugar?.conflicts).toEqual(['Sugar-free diet noted']);
  });

  it('takes the highest evidence level of the merged items', () => {
    const mixed = buildFoodThemes([
      item('Fiber-rich foods', FOUR, { evidence_level: 'Limited evidence' }),
      item('Whole grains', FOUR, { evidence_level: 'Higher evidence' }),
    ], []);
    expect(mixed).toHaveLength(1);
    expect(mixed[0].evidence_level).toBe('Higher evidence');
  });
});

describe('bone foods that share 17 markers', () => {
  const favor = [
    item('Calcium-rich foods', SEVENTEEN, { basis_genes: ['LRP5', 'WNT16'] }),
    item('Leafy greens, beans, and tofu', SEVENTEEN, { basis_genes: ['SOST'] }),
    item('Protein with meals', SEVENTEEN),
  ];
  const themes = buildFoodThemes(favor, []);

  it('joins the generic plant-food idea to the calcium theme and keeps protein as its own idea', () => {
    expect(themes.map((theme) => theme.theme_id).sort()).toEqual(['food:bone-foods', 'food:protein-foods']);
    const bone = themes.find((theme) => theme.theme_id === 'food:bone-foods');
    expect(bone).toMatchObject({
      basis_marker_count: 17,
      basis_genes: ['LRP5', 'SOST', 'WNT16'],
      merged_names: expect.arrayContaining(['Calcium-rich foods', 'Leafy greens, beans, and tofu']),
    });
    expectInvariants(favor, themes);
  });

  it('sends a plant food with its own markers to the fiber idea instead', () => {
    const plant = item('Leafy greens, beans, and whole grains', ['rs-other-1', 'rs-other-2']);
    const withPlant = buildFoodThemes([...favor, plant], []);
    expect(withPlant.find((theme) => theme.theme_id === 'food:bone-foods')?.merged_names)
      .not.toContain('Leafy greens, beans, and whole grains');
    expect(withPlant.find((theme) => theme.theme_id === 'food:fiber-and-whole-foods')?.merged_names)
      .toContain('Leafy greens, beans, and whole grains');
    expectInvariants([...favor, plant], withPlant);
  });
});

describe('what stays separate', () => {
  it('does not merge advice with different markers and topics', () => {
    const favor = [
      item('Beetroot or beet juice', ['rs-no-1', 'rs-no-2'], { basis_topic_ids: ['nos3'] }),
      item('Green or black tea with meals', ['rs-iron-1'], { basis_topic_ids: ['hfe'] }),
      item('Egg yolks', ['rs-d-1', 'rs-d-2'], { basis_topic_ids: ['vdr'] }),
    ];
    const themes = buildFoodThemes(favor, []);
    expect(themes).toHaveLength(3);
    expectInvariants(favor, themes);
  });

  it('merges unnamed ideas only when their markers overlap enough', () => {
    const close = [
      item('Tart cherry juice', ['m1', 'm2', 'm3', 'm4']),
      item('Pomegranates', ['m1', 'm2', 'm3', 'm4', 'm5']),
    ];
    const far = [item('Tart cherry juice', ['m1', 'm2', 'm3', 'm4']), item('Pomegranates', ['m4', 'm5', 'm6', 'm7'])];
    expect(buildFoodThemes(close, [])).toHaveLength(1);
    expect(buildFoodThemes(far, [])).toHaveLength(2);
    expect(buildFoodThemes(close, [])[0].headline).toBe('Try: Pomegranates and 1 related idea');
    expect(buildFoodThemes(close, [])[0].summary).toBe(
      'Pomegranates came up for your results; it is a general, low-risk habit, not a diet plan.',
    );
    const separate = buildFoodThemes(far, []);
    expect(new Set(separate.map((theme) => theme.summary)).size).toBe(2);
  });

  it('never merges two curated concepts, even when every marker is shared', () => {
    const limit = buildFoodThemes([], [
      item('Caffeine after noon', FOUR),
      item('Alcohol', FOUR),
      item('Frequent alcohol use', FOUR),
    ]);
    expect(limit.map((theme) => theme.theme_id).sort()).toEqual(['food:limit-alcohol', 'food:limit-caffeine']);
    expect(limit.find((theme) => theme.theme_id === 'food:limit-alcohol')?.merged_names).toHaveLength(2);
  });

  it('keeps a limit idea and a lean-in idea with the same words apart', () => {
    const themes = buildFoodThemes(
      [item('Alcohol-free options', FOUR)],
      [item('Alcohol', FOUR)],
    );
    expect(themes.map((theme) => theme.theme_id).sort()).toEqual([
      'food:limit-alcohol',
      'food:water-and-alcohol-free-drinks',
    ]);
  });

  it('lets a specific nutrient win over a general food idea', () => {
    const themes = buildFoodThemes([item('Fish, eggs, dairy, or other B12-rich foods', FOUR)], []);
    expect(themes[0].theme_id).toBe('food:b-vitamin-foods');
  });
});

describe('examples', () => {
  const FIBER_SENTENCES = [
    'Fiber-rich foods, adequate protein, and minimally processed carbohydrates',
    'Fiber-rich vegetables, beans, lentils, oats, and whole grains',
    'Fiber-forward foods and minimally processed meals',
    'Oats, beans, vegetables, and other high-fiber foods',
  ];

  it('prefers the shorter phrasing and drops examples that repeat about half of a kept one', () => {
    expect(distinctExamples(FIBER_SENTENCES)).toEqual([
      'Fiber-forward foods and minimally processed meals',
      'Oats, beans, vegetables, and other high-fiber foods',
    ]);
    // A word contained in a shorter example is covered by it.
    expect(distinctExamples(['Asparagus, citrus, and avocado', 'Avocado'])).toEqual(['Avocado']);
    expect(distinctExamples(['Oats', 'oats', 'Barley'])).toEqual(['Oats', 'Barley']);
  });

  it('does not treat "-rich" or "high-" as shared meaning', () => {
    expect(distinctExamples(['Calcium-rich foods', 'Fiber-rich foods', 'High-protein meals'])).toHaveLength(3);
  });

  it('caps the list at three and keeps the input order', () => {
    expect(THEME_MAX_EXAMPLES).toBe(3);
    // Shortest first picks Apple, Dates and Cherry; the result keeps the input order.
    expect(distinctExamples(['Elderberry', 'Cherry', 'Banana', 'Apple', 'Dates'])).toEqual(['Cherry', 'Apple', 'Dates']);
  });

  it('shows two chips for a fiber theme built from four near-duplicate sentences and keeps all four names', () => {
    const items = FIBER_SENTENCES.map((name) => item(name, FOUR));
    const themes = buildFoodThemes(items, []);
    expect(themes).toHaveLength(1);
    expect(themes[0].examples).toHaveLength(2);
    expect([...themes[0].merged_names].sort()).toEqual([...FIBER_SENTENCES].sort());
    expectInvariants(items, themes);
  });

  it('shortens a long authored sentence for the example and keeps the full text in merged_names', () => {
    const long = 'A B12 supplement only after reviewing diet, measured status, medications, total intake, and clinician or pharmacist guidance';
    const themes = buildSupplementThemes([item(long, FOUR, { category: 'supplement' })], []);
    expect(themes[0].examples).toEqual(['A B12 supplement']);
    expect(themes[0].merged_names).toEqual([long]);
  });
});

describe('supplement themes', () => {
  const consider = [
    item('DHA/EPA (algae or fish oil)', FOUR, { category: 'supplement' }),
    item('Omega-3 (fish or algae oil)', FOUR, { category: 'supplement' }),
    item('Vitamin D', ['rs-vd-1'], { category: 'supplement' }),
    item('Vitamin D, calcium, magnesium, or vitamin K', ['rs-vd-1', 'rs-vd-2'], { category: 'supplement' }),
    item('Magnesium', ['rs-mg'], { category: 'supplement' }),
  ];
  const avoid = [
    item('High-dose calcium or vitamin D', ['rs-vd-1'], { category: 'supplement' }),
    item('Megadose vitamin D or calcium', ['rs-vd-1'], { category: 'supplement' }),
    item('Iron-containing supplements', ['rs-fe'], { category: 'supplement' }),
    item('Vitamin C supplements with iron', ['rs-fe'], { category: 'supplement' }),
  ];
  const themes = buildSupplementThemes(consider, avoid);

  it('merges near-duplicate products and separates consider from avoid', () => {
    expect(themes.map((theme) => theme.theme_id).sort()).toEqual([
      'supplement:bone-and-vitamin-d',
      'supplement:limit-bone-and-vitamin-d',
      'supplement:limit-iron',
      'supplement:magnesium',
      'supplement:omega-3',
    ]);
    expect(themes.find((theme) => theme.theme_id === 'supplement:omega-3')?.merged_names).toHaveLength(2);
    expect(themesWithPolarity(themes, 'limit')).toHaveLength(2);
    expectInvariants([...consider, ...avoid.filter((entry) => !consider.some((other) => other.recommendation_id === entry.recommendation_id))], themes);
  });

  it('always asks for a clinician or pharmacist', () => {
    expect(themes.every((theme) => theme.needs_clinician)).toBe(true);
  });
});

describe('activity themes', () => {
  const activity = [
    item('Add training load a little at a time, with rest days', ['link:m1', 'link:m2'], {
      category: 'activity', kind: 'build', basis_topic_ids: ['muscle_performance_recovery'],
    }),
    item('Track soreness, sleep, water intake, training amount and performance', ['link:m1', 'link:m2'], {
      category: 'activity', kind: 'build', basis_topic_ids: ['muscle_performance_recovery'],
    }),
    item('Avoid big jumps in training when you are not recovering well', ['link:m1', 'link:m2'], {
      category: 'activity', kind: 'watch', basis_topic_ids: ['muscle_performance_recovery'],
    }),
    item('Ask about a CK (muscle enzyme) blood test if you have worrying muscle symptoms', ['link:m1', 'link:m2'], {
      category: 'activity', kind: 'verify', basis_topic_ids: ['muscle_performance_recovery'],
    }),
    item('Build up cardio and strength work slowly from where you are now', ['link:h1', 'link:h2'], {
      category: 'activity', kind: 'build', basis_topic_ids: ['cardiovascular'],
    }),
  ];
  const themes = buildActivityThemes(activity);

  it('groups by domain and kind and maps build, watch and verify to do, limit and watch', () => {
    expect(themes.map((theme) => `${theme.polarity}:${theme.theme_id}`)).toEqual([
      'do:activity:cardiovascular',
      'do:activity:muscle-performance-recovery',
      'limit:activity:limit-muscle-performance-recovery',
      'watch:activity:watch-muscle-performance-recovery',
    ]);
    const build = themes.find((theme) => theme.theme_id === 'activity:muscle-performance-recovery');
    expect(build?.headline).toBe('Build strength a little at a time, with rest days');
    expect(build?.merged_names).toHaveLength(2);
    expect(themes.find((theme) => theme.polarity === 'watch')?.needs_clinician).toBe(true);
    expectInvariants(activity, themes);
  });

  it('merges two domains that the rules treat as one idea into a named group theme', () => {
    const overlapping = [
      item('Combine regular cardio with strength training', ['link:x1', 'link:x2', 'link:x3'], {
        category: 'activity', kind: 'build', basis_topic_ids: ['metabolic'],
      }),
      item('Build up cardio and strength work slowly', ['link:y1', 'link:y2'], {
        category: 'activity', kind: 'build', basis_topic_ids: ['cardiovascular'],
      }),
    ];
    const merged = buildActivityThemes(overlapping);
    expect(merged).toHaveLength(1);
    expect(merged[0].theme_id).toBe('activity:cardio-and-strength');
    expect(merged[0].headline).toBe('Build up cardio and strength work slowly');
    expect(merged[0].merged_recommendation_ids).toHaveLength(2);
    expectInvariants(overlapping, merged);
  });

  it('merges different ideas only when their markers overlap, with a summary that names the areas', () => {
    const shared = ['link:z1', 'link:z2', 'link:z3'];
    const overlapping = [
      item('Drink to match the heat', shared, { category: 'activity', kind: 'build', basis_topic_ids: ['kidney_fluid_electrolytes'] }),
      item('Warm up well', shared, { category: 'activity', kind: 'build', basis_topic_ids: ['respiratory_airway'] }),
    ];
    const merged = buildActivityThemes(overlapping);
    expect(merged).toHaveLength(1);
    expect(merged[0].theme_id).toBe('activity:kidney-fluid-electrolytes-plus-1');
    expect(merged[0].headline).toBe('Build up activity slowly and track how you feel');
    expect(merged[0].summary).toBe('Your results in fluids and kidneys and breathing point the same way, so go step by step and track how you feel.');
    const apart = buildActivityThemes(overlapping.map((entry, index) => ({ ...entry, basis_marker_ids: [`link:q${index}`] })));
    expect(apart).toHaveLength(2);
  });

  it('gives every theme in a group its own summary on a profile shaped like the measured nine', () => {
    const domains = [
      'muscle_performance_recovery', 'connective_tissue', 'cardiovascular', 'metabolic', 'respiratory_airway',
      'sleep_recovery', 'kidney_fluid_electrolytes', 'pain_migraine_sensory', 'inflammation_recovery', 'hormones_reproductive',
    ];
    const all = domains.flatMap((domain) => (['build', 'watch', 'verify'] as const).map((kind) =>
      item(`${domain} ${kind} step`, [`link:${domain}-1`, `link:${domain}-2`], {
        category: 'activity', kind, basis_topic_ids: [domain],
      })));
    const themes = buildActivityThemes(all);
    expectInvariants(all, themes);
    for (const polarity of ['do', 'limit', 'watch'] as const) {
      const group = themesWithPolarity(themes, polarity);
      expect(new Set(group.map((theme) => theme.summary)).size, polarity).toBe(group.length);
      expect(new Set(group.map((theme) => theme.headline)).size, polarity).toBe(group.length);
    }
    // Cardio + metabolic and four recovery domains each collapse into one idea, so ten domains give six.
    expect(themesWithPolarity(themes, 'do')).toHaveLength(6);
    expect(themes.some((theme) => theme.summary === 'Your results touched this area, so go step by step and track how you feel.')).toBe(false);
  });

  it('keeps the whole sentence in an example (no ellipsis) and in the merged names', () => {
    const sentence = 'Move regularly in ways you tolerate, and adjust effort to your symptoms and recovery';
    const themes = buildActivityThemes([
      item(sentence, ['link:i1'], { category: 'activity', kind: 'build', basis_topic_ids: ['inflammation_recovery'] }),
    ]);
    expect(themes[0].examples).toEqual([sentence]);
    expect(distinctExamples([sentence])).toEqual([sentence]);
    expect(JSON.stringify(themes)).not.toContain('…');
    expect(distinctExamples(['x'.repeat(40) + ' ' + 'y'.repeat(60)])[0]).not.toContain('…');
  });
});

describe('gene symbols', () => {
  const junk = ['(LINC02940,', 'ZBTB40)', '-', '—', 'n/a', 'None', 'Unknown', 'abca1', 'HLA-DRB1', 'AGT', '(LINC02940, ZBTB40)', '7', 'A'];
  const expected = ['ABCA1', 'AGT', 'HLA-DRB1', 'LINC02940', 'ZBTB40'];

  it('cleans bracketed, split and placeholder gene fields', () => {
    expect(cleanGeneSymbols(junk)).toEqual(expected);
    expect(cleanGeneSymbols(['(LINC02940, ZBTB40)', '-, ABCA1', 'GENE1/GENE2; GENE3'])).toEqual([
      'ABCA1', 'GENE1', 'GENE2', 'GENE3', 'LINC02940', 'ZBTB40',
    ]);
    expect(cleanGeneSymbols(['', '-', '—', 'N/A'])).toEqual([]);
  });

  it('applies to food, supplement and activity themes', () => {
    const food = buildFoodThemes([item('Fiber-rich foods', FOUR, { basis_genes: junk })], []);
    const supplements = buildSupplementThemes([item('Magnesium', FOUR, { category: 'supplement', basis_genes: junk })], []);
    const activity = buildActivityThemes([
      item('Build slowly', ['link:g1'], { category: 'activity', kind: 'build', basis_topic_ids: ['cardiovascular'], basis_genes: junk }),
    ]);
    for (const themes of [food, supplements, activity]) expect(themes[0].basis_genes).toEqual(expected);
  });
});

describe('determinism and the id invariant', () => {
  function seeded(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let value = Math.imul(state ^ (state >>> 15), 1 | state);
      value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  const guidanceRules = (guidance as { rules: Array<{ id: string; genes: string[]; dietary_favor?: string[]; dietary_avoid?: string[] }> }).rules;

  function syntheticItems(random: () => number, names: string[]): RecommendationItem[] {
    const universe = Array.from({ length: 14 }, (_, index) => `rs-u${index}`);
    const topics = ['t1', 't2', 't3', 't4'];
    const levels = ['Higher evidence', 'Moderate evidence', 'Limited evidence', 'Research context', 'Evidence not graded'];
    return names.map((name) => {
      const markers = universe.filter(() => random() < 0.35);
      return item(name, markers, {
        basis_topic_ids: [topics[Math.floor(random() * topics.length)]],
        basis_genes: ['G1', 'G2', 'G3', 'G4'].filter(() => random() < 0.5),
        evidence_level: levels[Math.floor(random() * levels.length)],
        conflicts: random() < 0.2 ? ['conflict one'] : [],
      });
    });
  }

  const allFavor = [...new Set(guidanceRules.flatMap((rule) => rule.dietary_favor ?? []))];
  const allAvoid = [...new Set(guidanceRules.flatMap((rule) => rule.dietary_avoid ?? []))];

  it('keeps every id in exactly one theme across many random profiles', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const random = seeded(seed);
      const favor = syntheticItems(random, allFavor.filter(() => random() < 0.6));
      const avoid = syntheticItems(random, allAvoid.filter(() => random() < 0.6));
      const themes = buildFoodThemes(favor, avoid);
      expectInvariants([...favor, ...avoid], themes);
      expect(themes.length).toBeLessThanOrEqual(favor.length + avoid.length);
    }
  });

  it('gives the same themes whatever order the items arrive in', () => {
    for (let seed = 100; seed < 120; seed += 1) {
      const random = seeded(seed);
      const favor = syntheticItems(random, allFavor.filter(() => random() < 0.7));
      const avoid = syntheticItems(random, allAvoid.filter(() => random() < 0.7));
      const shuffled = (list: RecommendationItem[]) => list
        .map((entry) => ({ entry, key: random() }))
        .sort((left, right) => left.key - right.key)
        .map(({ entry }) => entry);
      expect(buildFoodThemes(shuffled(favor), shuffled(avoid))).toEqual(buildFoodThemes(favor, avoid));
    }
  });

  it('turns the shipped food rules into far fewer themes when pathways share markers', () => {
    // Every authored dietary idea hangs off one of four shared marker sets, as in the measured profile.
    const sets = [FOUR, SEVENTEEN, ['rs-x1', 'rs-x2', 'rs-x3'], ['rs-y1', 'rs-y2']];
    const favor = allFavor.map((name, index) => item(name, sets[index % sets.length]));
    const avoid = allAvoid.map((name, index) => item(name, sets[index % sets.length]));
    const themes = buildFoodThemes(favor, avoid);
    expectInvariants([...favor, ...avoid], themes);
    expect(themes.length).toBeLessThan((favor.length + avoid.length) / 2);
    expect(themesWithPolarity(themes, 'limit').length).toBeLessThanOrEqual(10);
  });

  it('puts every caffeine, alcohol and sugar wording in the shipped rules into one theme each', () => {
    const avoid = allAvoid.map((name, index) => item(name, ['rs-shared', `rs-own-${index}`]));
    const themes = buildFoodThemes([], avoid);
    for (const [id, words] of [
      ['food:limit-caffeine', /caffeine|energy drink/i],
      ['food:limit-alcohol', /alcohol|beer/i],
      ['food:limit-refined-carbs-and-sugar', /sugar|fructose|refined/i],
    ] as const) {
      const expected = allAvoid.filter((name) => words.test(name)).sort();
      expect(themes.find((theme) => theme.theme_id === id)?.merged_names.slice().sort()).toEqual(expected);
    }
  });
});
