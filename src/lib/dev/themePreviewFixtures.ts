// ./src/lib/dev/themePreviewFixtures.ts
/*
Purpose: Synthetic RecommendationTheme fixtures for the dev-only /__themes-preview route and for the
component tests. Gene names and marker ids are invented placeholders; there is no genotype data here.
*/

import type { RecommendationTheme, RecommendationThemeGroup } from '../utils/recommendationThemes.types';

export function makeTheme(overrides: Partial<RecommendationTheme> & Pick<RecommendationTheme, 'theme_id' | 'headline'>): RecommendationTheme {
  const genes = overrides.basis_genes ?? ['GENEA', 'GENEB', 'GENEC'];
  return {
    category: 'food',
    polarity: 'do',
    summary: 'A short plain sentence about why this matters.',
    examples: ['Example one', 'Example two'],
    evidence_level: 'Higher evidence',
    basis_marker_count: genes.length,
    basis_genes: genes,
    basis_marker_ids: genes.map((gene) => `rs-${gene.toLowerCase()}`),
    basis_marker_link_ids: genes.map((gene) => `link-${gene.toLowerCase()}`),
    merged_recommendation_ids: [`rec-${overrides.theme_id}`],
    merged_names: [overrides.headline],
    conflicts: [],
    needs_clinician: false,
    ...overrides,
  };
}

const foodThemes: RecommendationTheme[] = [
  makeTheme({
    theme_id: 'food:fiber-and-whole-foods',
    headline: 'Lean toward fiber-rich foods',
    summary: 'Fiber helps with how your body handles fat and sugar, and four of your results point this way.',
    examples: ['Oats', 'Beans and lentils', 'Vegetables', 'Berries', 'Chia or flax seeds', 'Whole-grain bread'],
    basis_genes: ['GCKR', 'MBOAT7', 'PNPLA3', 'TM6SF2'],
    basis_marker_count: 4,
    merged_names: ['Fiber-forward foods', 'Oats, beans, vegetables, and other high-fiber foods', 'Leafy greens, beans, and tofu', 'Chia and flax seeds', 'Whole grains over refined grains'],
  }),
  makeTheme({
    theme_id: 'food:fish-and-omega-3',
    headline: 'Lean toward oily fish twice a week',
    summary: 'Fish such as salmon and sardines gives omega-3 fats that fit several of your results.',
    examples: ['Salmon', 'Sardines', 'Trout'],
    basis_genes: ['FADS1', 'FADS2', 'APOE'],
    evidence_level: 'Moderate evidence',
    merged_names: ['Fatty fish', 'Omega-3 rich foods'],
  }),
  makeTheme({
    theme_id: 'food:calcium-and-greens',
    headline: 'Lean toward calcium-rich foods and leafy greens',
    summary: 'Your results touch bone and vitamin handling, and these foods cover both.',
    examples: ['Kale', 'Broccoli', 'Tofu', 'Plain yogurt'],
    basis_genes: ['VDR', 'GC', 'CYP2R1', 'LCT', 'CASR', 'ALPL', 'COL1A1'],
    basis_marker_count: 17,
    merged_names: ['Calcium sources', 'Leafy greens', 'Protein with each meal'],
  }),
  makeTheme({
    theme_id: 'food:caffeine-timing',
    headline: 'Lean toward earlier, smaller coffee',
    summary: 'You may clear caffeine more slowly, so an earlier cup can help sleep.',
    examples: ['One cup before noon'],
    basis_genes: ['CYP1A2'],
    basis_marker_count: 1,
    evidence_level: 'Higher evidence',
    merged_names: ['Caffeine timing'],
  }),
  makeTheme({
    theme_id: 'food:nuts-and-olive-oil',
    headline: 'Lean toward olive oil and nuts',
    summary: 'These fats fit your heart-related results.',
    examples: ['Extra-virgin olive oil', 'Walnuts', 'Almonds'],
    basis_genes: ['APOA2', 'TCF7L2', 'PPARG'],
    evidence_level: 'Emerging evidence',
    merged_names: ['Olive oil', 'Tree nuts'],
  }),
  makeTheme({
    theme_id: 'food:folate-foods',
    headline: 'Lean toward folate-rich foods',
    summary: 'Folate from food is a gentle way to support a spot where your result runs a little lower.',
    examples: ['Lentils', 'Asparagus', 'Spinach'],
    basis_genes: ['MTHFR'],
    basis_marker_count: 1,
    needs_clinician: true,
    merged_names: ['Folate foods', 'Folate and B12 together'],
  }),
  makeTheme({
    theme_id: 'food:protein-balance',
    headline: 'Lean toward a steady protein at each meal',
    summary: 'Even protein helps keep blood sugar and muscle steady.',
    examples: ['Eggs', 'Greek yogurt', 'Chicken', 'Tofu'],
    basis_genes: ['FTO', 'MC4R'],
    conflicts: ['One result points to a higher need and another to a lower need, so start small.'],
    merged_names: ['Protein at breakfast', 'Lean protein'],
  }),
  makeTheme({
    theme_id: 'food:tea-and-polyphenols',
    headline: 'Lean toward green tea and colorful plants',
    summary: 'Plant compounds in these foods match a few of your results.',
    examples: ['Green tea', 'Blueberries', 'Pomegranate', 'Dark leafy greens', 'Red cabbage', 'Beets'],
    basis_genes: ['COMT', 'NQO1'],
    evidence_level: 'Emerging evidence',
    merged_names: ['Green tea', 'Berries', 'Colorful vegetables'],
  }),
  makeTheme({
    theme_id: 'food:limit-sugar-and-refined-carbs',
    polarity: 'limit',
    headline: 'Limit sugary drinks and refined carbs',
    summary: 'The same four results that favor fiber also suggest cutting back on fast sugar.',
    examples: ['Soda and sweet tea', 'White bread and pastries', 'Candy', 'Sweetened cereal'],
    basis_genes: ['GCKR', 'MBOAT7', 'PNPLA3', 'TM6SF2'],
    basis_marker_count: 4,
    merged_names: ['Refined carbohydrates', 'Sugary drinks', 'Added sugar', 'Sweet snacks'],
  }),
  makeTheme({
    theme_id: 'food:limit-alcohol',
    polarity: 'limit',
    headline: 'Limit alcohol',
    summary: 'Less alcohol is kind to your liver and to how you handle alcohol.',
    examples: ['Beer', 'Wine', 'Spirits'],
    basis_genes: ['ADH1B', 'ALDH2', 'PNPLA3'],
    merged_names: ['Alcohol'],
  }),
  makeTheme({
    theme_id: 'food:limit-saturated-fat',
    polarity: 'limit',
    headline: 'Limit processed meat and heavy saturated fat',
    summary: 'Your cholesterol-related results suggest being picky about the fats you pick.',
    examples: ['Bacon', 'Sausage', 'Deli meat'],
    basis_genes: ['APOE', 'LDLR', 'PCSK9', 'APOB'],
    evidence_level: 'Moderate evidence',
    merged_names: ['Processed meat', 'Saturated fat'],
  }),
  makeTheme({
    theme_id: 'food:watch-iron',
    polarity: 'watch',
    headline: 'Keep an eye on iron-rich foods and iron pills',
    summary: 'One result can raise how much iron you hold on to. A blood test shows where you stand.',
    examples: ['Red meat', 'Iron-fortified cereal'],
    basis_genes: ['HFE'],
    basis_marker_count: 1,
    needs_clinician: true,
    merged_names: ['Iron intake'],
  }),
];

const supplementThemes: RecommendationTheme[] = [
  makeTheme({
    theme_id: 'supplement:vitamin-d',
    category: 'supplement',
    headline: 'Lean toward checking vitamin D first',
    summary: 'Your results hint at lower vitamin D. A blood test tells you if you need more.',
    examples: ['Vitamin D3'],
    basis_genes: ['GC', 'CYP2R1', 'VDR'],
    needs_clinician: true,
    merged_names: ['Vitamin D3', 'Vitamin D with K2'],
  }),
  makeTheme({
    theme_id: 'supplement:omega-3',
    category: 'supplement',
    headline: 'Lean toward omega-3 if you rarely eat fish',
    summary: 'Fish oil can fill the gap when food does not.',
    examples: ['Fish oil', 'Algae oil'],
    basis_genes: ['FADS1', 'FADS2'],
    evidence_level: 'Moderate evidence',
    merged_names: ['Fish oil', 'Algae oil', 'EPA and DHA'],
  }),
  makeTheme({
    theme_id: 'supplement:limit-iron',
    category: 'supplement',
    polarity: 'limit',
    headline: 'Limit iron and vitamin C pills together',
    summary: 'Do not add iron unless a blood test says you need it.',
    examples: ['Iron tablets', 'High-dose vitamin C'],
    basis_genes: ['HFE'],
    basis_marker_count: 1,
    needs_clinician: true,
    merged_names: ['Iron', 'High-dose vitamin C'],
  }),
];

const activityThemes: RecommendationTheme[] = [
  makeTheme({
    theme_id: 'activity:strength-training',
    category: 'activity',
    headline: 'Lean toward strength training two or three days a week',
    summary: 'Your results point to gaining from muscle work.',
    examples: ['Squats', 'Push-ups', 'Rows'],
    basis_genes: ['ACTN3', 'MSTN', 'IGF1'],
    merged_names: ['Resistance training', 'Power work'],
  }),
  makeTheme({
    theme_id: 'activity:recovery-days',
    category: 'activity',
    polarity: 'watch',
    headline: 'Keep an eye on recovery after hard sessions',
    summary: 'You may bounce back more slowly, so spacing hard days helps.',
    examples: ['A rest day between hard sessions', 'Easy walks', 'Sleep'],
    basis_genes: ['IL6', 'CRP', 'COL5A1'],
    conflicts: ['Another result points the other way, so listen to how you feel.'],
    merged_names: ['Recovery time', 'Tendon care', 'Sleep for recovery'],
  }),
];

export const FOOD_THEMES = foodThemes;
export const SUPPLEMENT_THEMES = supplementThemes;
export const ACTIVITY_THEMES = activityThemes;

/** Food as named groups, to exercise the grouped (non-polarity) path. */
export const FOOD_GROUPS: RecommendationThemeGroup[] = [
  {
    group_id: 'food-heart-sugar',
    label: 'Heart and blood sugar',
    blurb: 'Choices that fit your fat and sugar results.',
    themes: foodThemes.filter((theme) => ['food:fiber-and-whole-foods', 'food:fish-and-omega-3', 'food:nuts-and-olive-oil', 'food:limit-sugar-and-refined-carbs', 'food:limit-saturated-fat'].includes(theme.theme_id)),
  },
  {
    group_id: 'food-everyday',
    label: 'Everyday habits',
    blurb: 'Small swaps that add up.',
    themes: foodThemes.filter((theme) => ['food:caffeine-timing', 'food:protein-balance', 'food:limit-alcohol', 'food:tea-and-polyphenols'].includes(theme.theme_id)),
  },
  {
    group_id: 'food-vitamins',
    label: 'Vitamins and minerals',
    blurb: 'Foods for bone, blood and nerves.',
    themes: foodThemes.filter((theme) => ['food:calcium-and-greens', 'food:folate-foods', 'food:watch-iron'].includes(theme.theme_id)),
  },
];

/** Stress case: very long unbroken strings, to prove nothing widens the column. */
export const OVERFLOW_THEME: RecommendationTheme = makeTheme({
  theme_id: 'food:overflow-stress',
  headline: 'Lean toward Superlongheadlinewithnospacesthatkeepsgoingandgoingandgoingtotestwrapping',
  summary: 'Summary with an unbroken token: ' + 'abcdefghij'.repeat(12),
  examples: ['Anunbrokenexamplethatistoolongtofitonanarrowphonescreenwithoutwrappingproperly', 'Short'],
  basis_genes: ['VERYLONGGENENAMEONE', 'VERYLONGGENENAMETWO', 'VERYLONGGENENAMETHREE', 'GENE4', 'GENE5'],
  basis_marker_count: 5,
  conflicts: ['Aconflictnotewithaverylongunbrokentokenthatmustwrap' + 'x'.repeat(80)],
  merged_names: ['Idea one', 'Idea two'],
});
