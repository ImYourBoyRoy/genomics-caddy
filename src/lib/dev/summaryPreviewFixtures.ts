/*
Purpose: Synthetic fixtures for the dev-only /__summary-preview route and for the component tests: a full
"Your summary", an empty one, a general-only one, guided food themes (with `guide` and `specificity`) and
a stress concern with very long unbroken text. Everything is invented; there is no genotype data and no
personal health detail here. Gene names are public symbols used only as labels.
*/

import type { FoodGuideEntry } from '../utils/foodGuide.types';
import type { RecommendationTheme } from '../utils/recommendationThemes.types';
import type { ReportSummary, SummaryConcern, SummaryFoodPick } from '../utils/reportSummary.types';
import { makeTheme } from './themePreviewFixtures';

export function makeConcern(
  overrides: Partial<SummaryConcern> & Pick<SummaryConcern, 'concern_id' | 'headline' | 'rank'>,
): SummaryConcern {
  const genes = overrides.basis_genes ?? ['GENEA', 'GENEB'];
  return {
    kind: 'personal-risk',
    why: 'A short plain reason this is on the list.',
    what_to_do: 'A short plain next step.',
    confidence: 'moderate',
    evidence_label: 'Moderate evidence',
    // The engine sets this on every concern: each one is a probable tendency worth reviewing with a clinician.
    needs_clinician: true,
    signal_size: 'moderate',
    basis_marker_count: genes.length,
    basis_genes: genes,
    basis_marker_link_ids: genes.map((gene) => `link-${gene.toLowerCase()}`),
    source_finding_ids: [`finding-${overrides.concern_id}`],
    ranking_reason: 'Ranked by its kind, then by evidence strength.',
    ...overrides,
  };
}

export function makePick(
  overrides: Partial<SummaryFoodPick> & Pick<SummaryFoodPick, 'theme_id' | 'name' | 'polarity'>,
): SummaryFoodPick {
  return {
    foods: ['Example food'],
    one_line: 'A short plain sentence.',
    specificity: 'general',
    confidence: 'moderate',
    helps_with: [],
    basis_marker_link_ids: [`link-${overrides.theme_id}`],
    ...overrides,
  };
}

const concerns: SummaryConcern[] = [
  makeConcern({
    rank: 1,
    concern_id: 'concern:confirm-first-lab',
    kind: 'confirm-first',
    headline: 'Get one result checked in a lab before you act on it',
    why: 'A home DNA test can miss or mislabel a change. This result is the kind that needs a second look.',
    what_to_do: 'Ask your doctor whether a confirmation test makes sense for you.',
    confidence: 'strong',
    evidence_label: 'Strong evidence',
    signal_size: 'larger',
    basis_genes: ['GENEA'],
    ranking_reason: 'Needs confirmation; ranked first because it should be checked before anything else.',
  }),
  makeConcern({
    rank: 2,
    concern_id: 'concern:blood-sugar',
    kind: 'personal-risk',
    headline: 'Keep an eye on your blood sugar',
    why: 'Several of your results lean the same way on how the body handles sugar. This is a tendency, not a diagnosis.',
    what_to_do: 'Ask for a routine blood sugar check at your next visit, and favor fiber-rich foods.',
    confidence: 'moderate',
    signal_size: 'moderate',
    basis_genes: ['GCKR', 'TCF7L2', 'PPARG', 'MTNR1B'],
    ranking_reason: 'Personal result with moderate evidence from four markers.',
  }),
  makeConcern({
    rank: 3,
    concern_id: 'concern:cholesterol',
    kind: 'personal-risk',
    headline: 'Keep an eye on your cholesterol',
    why: 'A few of your results lean toward how your body handles fats in the blood. This is a tendency, not a diagnosis.',
    what_to_do: 'Ask for a routine cholesterol check at your next visit, and eat more oily fish and beans.',
    confidence: 'moderate',
    signal_size: 'moderate',
    basis_genes: ['APOE', 'LDLR', 'PCSK9'],
    ranking_reason: 'Personal result with moderate evidence from three markers.',
  }),
  makeConcern({
    rank: 4,
    concern_id: 'concern:fiber',
    kind: 'habit',
    headline: 'Eat more fiber-rich foods',
    why: 'Fiber fits what several of your results point toward, and it is an easy habit to start.',
    what_to_do: 'Add beans, oats or leafy greens to one meal a day.',
    confidence: 'moderate',
    signal_size: 'smaller',
    basis_genes: ['GCKR', 'MBOAT7', 'PNPLA3', 'TM6SF2', 'APOE'],
    ranking_reason: 'Everyday habit supported by five markers.',
  }),
  makeConcern({
    rank: 5,
    concern_id: 'concern:sugary-drinks',
    kind: 'habit',
    headline: 'Go easier on sugary drinks',
    why: 'Fast sugar in drinks is one of the simplest things to change, and it fits your sugar-related results.',
    what_to_do: 'Swap one sweet drink a day for water or unsweetened tea.',
    confidence: 'early',
    evidence_label: 'Early evidence',
    signal_size: 'smaller',
    basis_genes: ['GCKR'],
    ranking_reason: 'Everyday habit with early evidence from one marker.',
  }),
];

/** Medicine results kept apart from the ranked five: no rank number is ever shown for these. */
const medicineNotes: SummaryConcern[] = [
  makeConcern({
    rank: 1,
    concern_id: 'concern:statin-medicine',
    kind: 'medicine',
    headline: 'Tell your pharmacist about this cholesterol medicine result',
    why: 'One result can change how some people respond to a cholesterol medicine.',
    what_to_do: 'If you are ever offered one, show this result to your doctor or pharmacist first.',
    applies_when: 'Only matters if you take or are offered a statin.',
    confidence: 'strong',
    evidence_label: 'Strong evidence',
    signal_size: 'larger',
    basis_genes: ['SLCO1B1'],
    ranking_reason: 'Medicine result; kept in its own list because it only applies with that medicine.',
  }),
  makeConcern({
    rank: 2,
    concern_id: 'concern:warfarin-medicine',
    kind: 'medicine',
    headline: 'Tell your doctor about this result before a blood thinner',
    why: 'This result can change how quickly the body clears warfarin, a blood thinner.',
    what_to_do: 'If warfarin is ever suggested, show this result to your doctor first. They decide if anything should change.',
    applies_when: 'Only matters if you take or are offered warfarin.',
    confidence: 'moderate',
    signal_size: 'moderate',
    basis_genes: ['CYP2C9', 'VKORC1'],
    ranking_reason: 'Medicine result; kept in its own list because it only applies with that medicine.',
  }),
];

const eat: SummaryFoodPick[] = [
  makePick({
    theme_id: 'food:leafy-greens',
    polarity: 'eat',
    name: 'Eat more leafy greens and other vegetables',
    foods: ['spinach', 'kale', 'romaine', 'asparagus', 'broccoli', 'collard greens'],
    one_line: 'Fill half your plate with green vegetables at lunch and dinner.',
    specificity: 'specific',
    confidence: 'strong',
    helps_with: ['blood-sugar', 'weight', 'heart'],
  }),
  makePick({
    theme_id: 'food:oily-fish',
    polarity: 'eat',
    name: 'Eat oily fish twice a week',
    foods: ['salmon', 'sardines', 'trout', 'mackerel'],
    one_line: 'These fish have a kind of fat that your results suggest your body may use less well.',
    specificity: 'specific',
    confidence: 'moderate',
    helps_with: ['heart', 'brain'],
  }),
  makePick({
    theme_id: 'food:legumes',
    polarity: 'eat',
    name: 'Eat more beans, lentils and chickpeas',
    foods: ['black beans', 'lentils', 'chickpeas', 'split peas', 'edamame'],
    one_line: 'They keep you full and are easy on blood sugar.',
    specificity: 'general',
    confidence: 'moderate',
    helps_with: ['blood-sugar', 'weight', 'gut'],
  }),
  makePick({
    theme_id: 'food:seeds',
    polarity: 'eat',
    name: 'Add seeds to meals',
    foods: ['chia seeds', 'flax seeds', 'pumpkin seeds', 'sunflower seeds'],
    one_line: 'A spoonful on oatmeal or yogurt adds fiber and healthy fats.',
    specificity: 'general',
    confidence: 'early',
    helps_with: ['blood-sugar', 'heart'],
  }),
  makePick({
    theme_id: 'food:whole-grains',
    polarity: 'eat',
    name: 'Choose whole grains over white bread and rice',
    foods: ['oats', 'brown rice', 'quinoa', 'whole-wheat bread'],
    one_line: 'Whole grains still have their outer layer, so they digest slowly.',
    specificity: 'general',
    confidence: 'moderate',
    helps_with: ['blood-sugar', 'weight'],
  }),
];

const limit: SummaryFoodPick[] = [
  makePick({
    theme_id: 'food:limit-alcohol',
    polarity: 'limit',
    name: 'Go easier on alcohol',
    foods: ['beer', 'wine', 'spirits'],
    one_line: 'Your results say your body handles alcohol differently, so less is kinder.',
    specificity: 'specific',
    confidence: 'strong',
    helps_with: [],
  }),
  makePick({
    theme_id: 'food:limit-sugary-drinks',
    polarity: 'limit',
    name: 'Go easier on sugary drinks and sweets',
    foods: ['soda', 'sweet tea', 'fruit punch', 'candy', 'pastries'],
    one_line: 'Fast sugar raises blood sugar quickly. Water or unsweetened tea is an easy swap.',
    specificity: 'general',
    confidence: 'moderate',
    helps_with: ['blood-sugar', 'weight'],
  }),
  makePick({
    theme_id: 'food:limit-processed-meat',
    polarity: 'limit',
    name: 'Go easier on processed meat',
    foods: ['bacon', 'sausage', 'deli meat', 'hot dogs'],
    one_line: 'These are high in salt and a hard kind of fat.',
    specificity: 'general',
    confidence: 'early',
    helps_with: ['heart'],
  }),
];

export const FULL_SUMMARY: ReportSummary = {
  concerns,
  more_concerns_count: 7,
  medicine_notes: medicineNotes,
  eat,
  limit,
  lenses: [
    {
      lens_id: 'blood-sugar-weight',
      label: 'Blood sugar and weight',
      blurb: 'Many of these foods are also what general nutrition advice suggests for steady blood sugar and a healthy weight.',
      theme_ids: ['food:leafy-greens', 'food:legumes', 'food:seeds', 'food:whole-grains', 'food:limit-sugary-drinks'],
    },
  ],
  narrative: [
    'Your results do not point to one big thing. They point to a few small ones that fit together.',
    'The first one needs a second look in a lab before anything else. It may be nothing, and a test can tell.',
    'After that, a few results lean toward how your body handles sugar and fats. Food is the easiest place to start.',
    'Most of the steps here are everyday habits: more fiber, fewer sugary drinks, and a spoonful of seeds. Pick one and start there.',
  ],
  disclaimer:
    'This summary is general guidance from your DNA results. It is not a diagnosis and it does not replace advice from your doctor or pharmacist. Foods are general nutrition, not a DNA test of what you should eat.',
};

export const EMPTY_SUMMARY: ReportSummary = {
  concerns: [],
  more_concerns_count: 0,
  medicine_notes: [],
  eat: [],
  limit: [],
  lenses: [],
  narrative: ['Nothing in your results stood out as a top priority.'],
  disclaimer: FULL_SUMMARY.disclaimer,
};

/** Every pick is a broad habit, so the general tier has nothing above it (shown open). */
export const GENERAL_ONLY_SUMMARY: ReportSummary = {
  ...FULL_SUMMARY,
  concerns: concerns.slice(3).map((item, index) => ({ ...item, rank: index + 1 })),
  more_concerns_count: 0,
  medicine_notes: [],
  eat: eat.filter((pick) => pick.specificity === 'general'),
  limit: limit.filter((pick) => pick.specificity === 'general'),
  lenses: [],
};

function withoutSignal(item: SummaryConcern): SummaryConcern {
  const copy = { ...item };
  delete copy.signal_size;
  return copy;
}

/** An older summary: no signal size and no medicine_notes key at all. Both must simply be absent on screen. */
export const LEGACY_SUMMARY: ReportSummary = {
  concerns: concerns.slice(0, 3).map(withoutSignal),
  more_concerns_count: 0,
  eat,
  limit,
  lenses: FULL_SUMMARY.lenses,
  narrative: FULL_SUMMARY.narrative,
  disclaimer: FULL_SUMMARY.disclaimer,
};

/** Stress case: very long unbroken strings, to prove nothing widens the column. */
export const OVERFLOW_SUMMARY: ReportSummary = {
  ...FULL_SUMMARY,
  concerns: [
    makeConcern({
      rank: 1,
      concern_id: 'concern:overflow',
      kind: 'personal-risk',
      headline: 'Superlongconcernheadlinewithnospacesthatkeepsgoingandgoingandgoingtotestwrappingonnarrowscreens',
      why: 'Why with an unbroken token: ' + 'abcdefghij'.repeat(12),
      what_to_do: 'Do with an unbroken token: ' + 'klmnopqrst'.repeat(12),
      signal_size: 'larger',
      basis_genes: ['VERYLONGGENENAMEONE', 'VERYLONGGENENAMETWO', 'VERYLONGGENENAMETHREE', 'GENE4', 'GENE5'],
      ranking_reason: 'Reason with an unbroken token: ' + 'uvwxyzabcd'.repeat(10),
    }),
  ],
  more_concerns_count: 1,
  medicine_notes: [
    makeConcern({
      rank: 1,
      concern_id: 'concern:overflow-medicine',
      kind: 'medicine',
      headline: 'Superlongmedicineheadlinewithnospacesthatkeepsgoingandgoingandgoingtotestwrappingonnarrowscreens',
      what_to_do: 'Do with an unbroken token: ' + 'klmnopqrst'.repeat(12),
      applies_when: 'Only if you take Averyveryveryverylongmedicinenamethatcannotbreakanywhere' + 'x'.repeat(60),
      signal_size: 'larger',
    }),
  ],
  eat: [
    makePick({
      theme_id: 'food:overflow-pick',
      polarity: 'eat',
      name: 'Anunbrokenpicknamethatistoolongtofitonanarrowphonescreenwithoutwrappingproperly',
      foods: ['Anunbrokenfoodnamethatistoolongtofitonanarrowphonescreenwithoutwrappingproperly', 'short', 'also short'],
      one_line: 'Line with an unbroken token: ' + 'abcdefghij'.repeat(12),
      specificity: 'specific',
      helps_with: ['blood-sugar', 'weight', 'heart', 'bones', 'gut', 'energy', 'inflammation', 'brain'],
    }),
  ],
  limit: [],
  lenses: [],
  narrative: ['Paragraph with an unbroken token: ' + 'abcdefghij'.repeat(15)],
};

// ---------------------------------------------------------------------------------------------
// Guided food themes (theme.guide + specificity) for the card and the two-tier list.

const LEAFY_GUIDE: FoodGuideEntry = {
  concept_id: 'food:leafy-greens',
  in_plain_words: 'Fill part of your plate with green leaves and green vegetables.',
  food_groups: [
    { label: 'Leafy greens', foods: ['spinach', 'kale', 'romaine', 'collard greens', 'arugula'] },
    { label: 'Green vegetables', foods: ['asparagus', 'broccoli', 'green beans', 'Brussels sprouts'] },
  ],
  terms: [
    { term: 'Folate', plain: 'A B vitamin your body uses to make new cells. Leafy greens are a good source.' },
    { term: 'Vitamin K', plain: 'A vitamin that helps blood clot. Greens are rich in it.' },
  ],
  why_it_helps: 'Greens give fiber and vitamins and very few calories, so they fill you up without much sugar.',
  helps_with: ['blood-sugar', 'weight', 'heart'],
  easy_start: 'Add a handful of spinach to eggs, soup or a sandwich.',
  watch_out: 'If you take warfarin, a blood thinner, keep your greens about the same each week and ask your doctor or pharmacist.',
};

const SEEDS_GUIDE: FoodGuideEntry = {
  concept_id: 'food:seeds',
  in_plain_words: 'Small seeds you can sprinkle on food for fiber and healthy fats.',
  food_groups: [
    { label: 'Seeds', foods: ['chia seeds', 'flax seeds', 'pumpkin seeds', 'sunflower seeds', 'hemp seeds'] },
  ],
  terms: [
    { term: 'Fiber', plain: 'The part of plants your body does not digest. It keeps you full and helps steady blood sugar.' },
    { term: 'Omega-3', plain: 'A kind of healthy fat found in some fish, flax seeds and chia seeds.' },
  ],
  why_it_helps: 'Seeds add fiber and healthy fats, which slow how fast food turns into blood sugar.',
  helps_with: ['blood-sugar', 'heart', 'gut'],
  easy_start: 'Stir a spoonful of chia seeds into oatmeal or yogurt.',
  watch_out: 'Seeds can cause an allergic reaction in some people. Skip them if you are allergic.',
};

const LEGUMES_GUIDE: FoodGuideEntry = {
  concept_id: 'food:legumes',
  in_plain_words: 'Beans, lentils and peas. They are cheap, filling and easy to keep in the pantry.',
  food_groups: [
    { label: 'Beans', foods: ['black beans', 'kidney beans', 'pinto beans', 'white beans'] },
    { label: 'Lentils and peas', foods: ['lentils', 'split peas', 'chickpeas', 'edamame'] },
  ],
  terms: [
    { term: 'Legumes', plain: 'The plant family that includes beans, lentils, peas and chickpeas.' },
    { term: 'Fiber', plain: 'The part of plants your body does not digest. It keeps you full and helps steady blood sugar.' },
  ],
  why_it_helps: 'Beans digest slowly, so they keep you full and do not spike blood sugar the way white bread can.',
  helps_with: ['blood-sugar', 'weight', 'gut'],
  easy_start: 'Rinse a can of beans and add them to a salad or soup.',
  watch_out: 'Beans can cause gas at first. Add them a little at a time.',
};

const SUGARY_DRINKS_GUIDE: FoodGuideEntry = {
  concept_id: 'food:limit-sugary-drinks',
  in_plain_words: 'Drinks and sweets that give you a lot of sugar fast and little else.',
  food_groups: [
    { label: 'Sweet drinks', foods: ['soda', 'sweet tea', 'fruit punch', 'sports drinks', 'energy drinks'] },
    { label: 'Sweets', foods: ['candy', 'pastries', 'sweetened cereal'] },
  ],
  terms: [
    { term: 'Refined carbs', plain: 'Foods made from flour or sugar that have lost their fiber, like white bread and pastries.' },
  ],
  why_it_helps: 'Cutting back on fast sugar helps keep blood sugar steadier through the day.',
  helps_with: ['blood-sugar', 'weight'],
  easy_start: 'Swap one sweet drink a day for water, sparkling water or unsweetened tea.',
};

const withGuide = (theme: RecommendationTheme, guide: FoodGuideEntry): RecommendationTheme => ({
  ...theme,
  guide,
  helps_with: guide.helps_with,
});

export const GUIDED_FOOD_THEMES: RecommendationTheme[] = [
  withGuide(
    makeTheme({
      theme_id: 'food:leafy-greens',
      headline: 'Lean toward leafy greens and other vegetables',
      summary: 'Two of your results point toward the vitamins and fiber greens give.',
      examples: ['Leafy greens'],
      basis_genes: ['MTHFR', 'GC'],
      evidence_level: 'Higher evidence',
      specificity: 'specific',
      merged_names: ['Leafy greens', 'Folate foods', 'Vegetables with every meal'],
    }),
    LEAFY_GUIDE,
  ),
  makeTheme({
    theme_id: 'food:caffeine-timing',
    headline: 'Lean toward earlier, smaller coffee',
    summary: 'You may clear caffeine more slowly, so an earlier cup can help sleep.',
    examples: ['One cup before noon'],
    basis_genes: ['CYP1A2'],
    basis_marker_count: 1,
    specificity: 'specific',
    merged_names: ['Caffeine timing'],
  }),
  makeTheme({
    theme_id: 'food:limit-alcohol',
    polarity: 'limit',
    headline: 'Limit alcohol',
    summary: 'Your results say your body handles alcohol differently, so less is kinder.',
    examples: ['Beer', 'Wine', 'Spirits'],
    basis_genes: ['ADH1B', 'ALDH2'],
    specificity: 'specific',
    merged_names: ['Alcohol'],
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
    specificity: 'specific',
    merged_names: ['Iron intake'],
  }),
  withGuide(
    makeTheme({
      theme_id: 'food:legumes',
      headline: 'Lean toward beans, lentils and chickpeas',
      summary: 'Several weak signals about blood sugar and fats lean this way.',
      examples: ['Beans'],
      basis_genes: ['GCKR', 'TCF7L2', 'PPARG'],
      specificity: 'general',
      merged_names: ['Beans and lentils', 'Legumes for fiber', 'Plant protein'],
    }),
    LEGUMES_GUIDE,
  ),
  withGuide(
    makeTheme({
      theme_id: 'food:seeds',
      headline: 'Lean toward chia, flax and other seeds',
      summary: 'A few early signals fit fiber and healthy fats.',
      examples: ['Seeds'],
      basis_genes: ['FADS1', 'FADS2'],
      evidence_level: 'Emerging evidence',
      specificity: 'general',
      merged_names: ['Chia and flax seeds', 'Seeds on meals'],
    }),
    SEEDS_GUIDE,
  ),
  withGuide(
    makeTheme({
      theme_id: 'food:limit-sugary-drinks',
      polarity: 'limit',
      headline: 'Limit sugary drinks and refined carbs',
      summary: 'The same results that favor fiber also suggest cutting back on fast sugar.',
      examples: ['Soda'],
      basis_genes: ['GCKR', 'MBOAT7', 'PNPLA3', 'TM6SF2'],
      basis_marker_count: 4,
      specificity: 'general',
      merged_names: ['Refined carbohydrates', 'Sugary drinks', 'Added sugar'],
    }),
    SUGARY_DRINKS_GUIDE,
  ),
  // A general theme with no guide: proves the card falls back to its example chips inside a tiered list.
  makeTheme({
    theme_id: 'food:protein-balance',
    headline: 'Lean toward a steady protein at each meal',
    summary: 'Even protein helps keep blood sugar and muscle steady.',
    examples: ['Eggs', 'Greek yogurt', 'Chicken', 'Tofu'],
    basis_genes: ['FTO', 'MC4R'],
    specificity: 'general',
    merged_names: ['Protein at breakfast', 'Lean protein'],
  }),
];

/** One guided theme with a long unbroken word in every guide field, to prove nothing widens the card. */
export const OVERFLOW_GUIDED_THEME: RecommendationTheme = withGuide(
  makeTheme({
    theme_id: 'food:overflow-guided',
    headline: 'Lean toward Superlongheadlinewithnospacesthatkeepsgoingandgoingandgoingtotestwrapping',
    summary: 'Summary with an unbroken token: ' + 'abcdefghij'.repeat(12),
    examples: ['Short'],
    specificity: 'specific',
    merged_names: ['Idea one', 'Idea two'],
  }),
  {
    concept_id: 'food:overflow-guided',
    in_plain_words: 'Plain words with an unbroken token: ' + 'klmnopqrst'.repeat(10),
    food_groups: [
      { label: 'Group' + 'g'.repeat(60), foods: ['Anunbrokenfoodnamethatistoolongtofitonanarrowphonescreenwithoutwrapping', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] },
    ],
    terms: [{ term: 'Term' + 't'.repeat(50), plain: 'Meaning with an unbroken token: ' + 'uvwxyzabcd'.repeat(10) }],
    why_it_helps: 'Why with an unbroken token: ' + 'abcdefghij'.repeat(12),
    helps_with: ['blood-sugar', 'weight', 'heart', 'bones', 'gut', 'energy', 'inflammation', 'brain'],
    easy_start: 'Start with an unbroken token: ' + 'klmnopqrst'.repeat(10),
    watch_out: 'Watch out with an unbroken token: ' + 'abcdefghij'.repeat(12),
  },
);
