// ./src/lib/utils/recommendationThemeRules.ts
/*
Module Docstring:
Curated theme definitions for grouping DNA-linked recommendations (food, supplements, activity).

The engine emits one recommendation per authored name. Many of those names describe the same idea
("Fiber-forward foods...", "Oats, beans, vegetables, and other high-fiber foods"). A "concept" below
names one idea, gives it a plain headline and one plain summary sentence, and lists the wording that
belongs to it. recommendationThemes.ts uses these concepts to merge the items.

Rules for editing:
- Copy is for a grade 5 to 8 reader, action first. Technical terms stay in the item names and genes.
- A summary never states a dose, a diagnosis or a result the merged items do not say. Supplement
  copy keeps the "ask a clinician or pharmacist first" wording.
- Order matters: when two concepts match at the same spot in a name, the earlier concept wins.
- `plantFriendly` concepts also accept generic plant-food names (leafy greens, beans, vegetables) when
  those items share most of their markers with the concept's items.
- Data only. No imports, no genotype values.
*/

export interface ThemeConcept {
  /** Slug used in the stable theme id. */
  id: string;
  headline: string;
  summary: string;
  /** Lower-case patterns tested against the recommendation name. */
  patterns: RegExp[];
  /** Accepts generic plant-food names that share most markers with this concept. */
  plantFriendly?: boolean;
  /**
   * A specific nutrient (calcium, B12, iron, a mineral). When a name matches a nutrient concept
   * and another concept, the nutrient wins ("Fish, eggs, dairy, or other B12-rich foods" is a B12 idea).
   */
  nutrient?: boolean;
}

export const FOOD_DO_CONCEPTS: ThemeConcept[] = [
  {
    id: 'bone-foods',
    headline: 'Get calcium and vitamin D from food',
    summary: 'Calcium and vitamin D foods came up for several of your results; food comes first, so ask a clinician before taking extra pills.',
    patterns: [/calcium/, /vitamin[- ]?d\b/, /uv-irradiated/],
    plantFriendly: true,
    nutrient: true,
  },
  {
    id: 'b-vitamin-foods',
    headline: 'Eat foods rich in folate and B12',
    summary: 'Foods rich in folate or B12 came up for your results; pick the ones that fit how you eat.',
    patterns: [/folate/, /\bb-?12\b/, /vitamin b\b/],
    plantFriendly: true,
    nutrient: true,
  },
  {
    id: 'iron-foods',
    headline: 'Add iron-rich foods only if they fit your diet',
    summary: 'Iron needs differ a lot between people, and a blood test shows whether you need more.',
    patterns: [/iron-rich/, /plant-based iron/, /vitamin-c-rich/],
    nutrient: true,
  },
  {
    id: 'fish-and-omega-3',
    headline: 'Eat fish or other omega-3 foods',
    summary: 'Fish and other omega-3 foods came up for several of your results; choose ones that fit your diet.',
    patterns: [/fish/, /seafood/, /omega-?3/, /dha/, /\bepa\b/, /salmon/, /sardine/],
  },
  {
    id: 'protein-foods',
    headline: 'Include protein at your meals',
    summary: 'Protein-rich foods came up for your results; pick ones that fit how you eat.',
    patterns: [/protein/, /lean meat/],
  },
  {
    id: 'healthy-fats',
    headline: 'Choose olive oil, nuts and seeds',
    summary: 'Plant oils, nuts and seeds came up for your results as a general, low-risk swap for less healthy fats.',
    patterns: [/olive oil/, /\bnuts\b/, /walnut/, /\bseeds\b/],
  },
  {
    id: 'mineral-foods',
    headline: 'Eat foods rich in magnesium and selenium',
    summary: 'Seeds, dark chocolate and similar foods came up for your results; ordinary food portions are enough.',
    patterns: [/magnesium/, /selenium/, /sunflower seed/],
    nutrient: true,
  },
  {
    id: 'fiber-and-whole-foods',
    headline: 'Eat more fiber-rich plant foods',
    summary: 'Oats, beans, vegetables, fruit and whole grains came up for several of your results; this is a general habit, not a diet plan.',
    patterns: [/fiber/, /fibre/, /\boats?\b/, /barley/, /whole grain/, /minimally processed/],
    plantFriendly: true,
  },
  {
    id: 'water-and-alcohol-free-drinks',
    headline: 'Pick water or alcohol-free drinks',
    summary: 'Plain drinks came up for your results as a simple, low-risk swap.',
    patterns: [/^water$/, /alcohol-free/],
  },
  {
    id: 'dairy-and-lactose',
    headline: 'Choose dairy or dairy swaps that suit you',
    summary: 'Dairy or dairy swaps came up for your results; pick the options that feel good to you.',
    patterns: [/dairy/, /cheese/, /yogurt/, /kefir/, /lactose/, /\bmilk\b/],
  },
];

export const FOOD_LIMIT_CONCEPTS: ThemeConcept[] = [
  {
    id: 'alcohol',
    headline: 'Cut back on alcohol',
    summary: 'Alcohol came up for several of your results; less is a simple, low-risk choice.',
    patterns: [/alcohol/, /\bbeer\b/, /\bwine\b/],
  },
  {
    id: 'caffeine',
    headline: 'Go easy on caffeine',
    summary: 'Caffeine came up for your results; keep it earlier in the day and lower if it makes you jittery or hurts your sleep.',
    patterns: [/caffeine/, /energy drink/],
  },
  {
    id: 'refined-carbs-and-sugar',
    headline: 'Cut back on sugary drinks and refined carbs',
    summary: 'Sugary drinks and refined carbs came up for several of your results; swapping them for water and whole foods is a simple step.',
    patterns: [/refined/, /sugar/, /fructose/, /sweetened/, /sugary/, /\bsoda\b/],
  },
  {
    id: 'high-purine-foods',
    headline: 'Go easy on high-purine foods',
    summary: 'Organ meats and shellfish are high in purines; ask a clinician whether this matters for you.',
    patterns: [/purine/, /organ meat/],
  },
  {
    id: 'processed-and-red-meat',
    headline: 'Eat less processed and red meat',
    summary: 'Processed and red meat came up for your results; smaller portions or less often is a simple step.',
    patterns: [/processed meat/, /red meat/],
  },
  {
    id: 'unhealthy-fats',
    headline: 'Cut back on saturated and trans fats',
    summary: 'Butter, coconut oil and trans fats came up for your results; swapping in plant oils is a simple step.',
    patterns: [/saturated/, /trans fat/, /\bbutter\b/, /coconut oil/],
  },
  {
    id: 'iron-fortified-foods',
    headline: 'Go easy on iron-fortified foods',
    summary: 'Extra iron is not right for everyone, so check your iron blood tests first.',
    patterns: [/iron-fortified/, /iron fortified/],
  },
  {
    id: 'dairy-and-lactose',
    headline: 'Go easy on dairy that bothers you',
    summary: 'Dairy came up for your results; cut back on the kinds that give you symptoms.',
    patterns: [/\bmilk\b/, /dairy/, /cheese/, /ice cream/, /lactose/],
  },
];

export const SUPPLEMENT_DO_CONCEPTS: ThemeConcept[] = [
  {
    id: 'bone-and-vitamin-d',
    headline: 'Ask about vitamin D and calcium',
    summary: 'Vitamin D and calcium came up for your results; check your blood levels and talk to a clinician or pharmacist before you start.',
    patterns: [/vitamin[- ]?d\b/, /calcium/, /\bbone\b/],
  },
  {
    id: 'omega-3',
    headline: 'Ask about omega-3 (fish or algae oil)',
    summary: 'Omega-3 came up for your results; talk to a clinician or pharmacist before you start, because it can interact with medicines.',
    patterns: [/omega/, /\bdha\b/, /\bepa\b/, /fish oil/, /algae/],
  },
  {
    id: 'magnesium',
    headline: 'Ask about magnesium',
    summary: 'Magnesium came up for your results; ask a clinician or pharmacist before you start.',
    patterns: [/magnesium/],
  },
  {
    id: 'b-vitamins',
    headline: 'Ask about B12 or folate',
    summary: 'B12 or folate came up for your results; a blood test and a clinician or pharmacist can tell you if you need more.',
    patterns: [/\bb-?12\b/, /folate/, /folic/, /vitamin b\b/, /pyridoxine/],
  },
  {
    id: 'iron',
    headline: 'Check your iron before taking iron',
    summary: 'Iron needs differ a lot between people, so check your iron blood tests with a clinician first.',
    patterns: [/\biron\b/, /vitamin c/],
  },
  {
    id: 'lactase',
    headline: 'A lactase enzyme can help if dairy bothers you',
    summary: 'A lactase enzyme is a practical option if you choose to have dairy; ask a pharmacist if you are unsure.',
    patterns: [/lactase/],
  },
];

export const SUPPLEMENT_LIMIT_CONCEPTS: ThemeConcept[] = [
  {
    id: 'bone-and-vitamin-d',
    headline: 'Do not take high-dose calcium or vitamin D without a check',
    summary: 'First check your blood calcium, kidney health, medicines and vitamin D level with a clinician.',
    patterns: [/calcium/, /vitamin[- ]?d\b/],
  },
  {
    id: 'iron',
    headline: 'Check your iron before taking iron pills',
    summary: 'Extra iron is not right for everyone, so wait for your iron tests before you add it.',
    patterns: [/\biron\b/, /vitamin c/],
  },
  {
    id: 'iodine-and-selenium',
    headline: 'Skip high-dose iodine or selenium unless a clinician says so',
    summary: 'More is not always better with these minerals, so ask a clinician or pharmacist first.',
    patterns: [/iodine/, /selenium/],
  },
];

/** Generic plant-food names. They join a plant-friendly concept only when their markers overlap it. */
export const PLANT_FOOD_PATTERNS: RegExp[] = [
  /leafy/, /spinach/, /arugula/, /\bgreens\b/, /beans?\b/, /lentil/, /legume/, /tofu/,
  /vegetable/, /\bfruit/, /berries/, /cruciferous/, /allium/, /produce/,
];

/** Specific produce: joins a plant-friendly concept when markers overlap, otherwise stays on its own. */
export const PLANT_ATTACH_ONLY_PATTERNS: RegExp[] = [
  /asparagus/, /citrus/, /avocado/, /beet/, /pomegranate/, /mushroom/,
];

/** Plant foods with no overlapping concept fall back to this concept. */
export const PLANT_FALLBACK_CONCEPT_ID = 'fiber-and-whole-foods';

export interface FallbackCopy {
  /** Headline prefix; the lead item's name follows. */
  headline: string;
  summary: string;
}

export const FALLBACK_COPY: Record<string, FallbackCopy> = {
  'food:do': {
    headline: 'Try',
    summary: 'This food idea came up for your results; it is a general, low-risk habit, not a diet plan.',
  },
  'food:limit': {
    headline: 'Go easy on',
    summary: 'Going easy on this came up for your results; it is a gentle suggestion, not a strict rule.',
  },
  'supplement:do': {
    headline: 'Ask about',
    summary: 'A product to talk about, not to start on your own; ask a clinician or pharmacist first.',
  },
  'supplement:limit': {
    headline: 'Check before taking',
    summary: 'Ask a clinician or pharmacist before taking this, because more is not always better.',
  },
};

export type ActivityKindKey = 'build' | 'watch' | 'verify';

interface DomainCopy {
  build: string;
  watch: string;
  verify: string;
}

/** Plain headlines per authored activity domain (see activity_guardrails.json). */
export const ACTIVITY_DOMAIN_HEADLINES: Record<string, DomainCopy> = {
  muscle_performance_recovery: {
    build: 'Build strength a little at a time, with rest days',
    watch: 'Skip all-out effort when you are not recovering well',
    verify: 'See a sports clinician if exercise feels unusually hard',
  },
  connective_tissue: {
    build: 'Lift with good form and add weight slowly',
    watch: 'Skip hard stretching and heavy lifting while joints hurt',
    verify: 'Get a movement check if your joints feel unstable',
  },
  cardiovascular: {
    build: 'Build up cardio and strength work slowly',
    watch: 'Skip all-out effort tests until a clinician clears you',
    verify: 'Ask about blood pressure and heart checks',
  },
  metabolic: {
    build: 'Mix regular cardio with strength training',
    watch: 'Avoid crash weight loss or training that ignores symptoms',
    verify: 'Ask about blood sugar and cholesterol tests',
  },
  respiratory_airway: {
    build: 'Warm up well and match training to your breathing',
    watch: 'Do not push through wheezing or breathlessness',
    verify: 'Ask about breathing tests if symptoms limit exercise',
  },
  sleep_recovery: {
    build: 'Keep a steady wake-up time and protect your sleep',
    watch: 'Skip all-out workouts when you are short on sleep',
    verify: 'Ask about a sleep study if sleep or daytime energy is a problem',
  },
  kidney_fluid_electrolytes: {
    build: 'Match fluids and training to the weather and your body',
    watch: 'Do not dry out on purpose or cut weight fast',
    verify: 'Ask about kidney and electrolyte tests if they are indicated',
  },
  pain_migraine_sensory: {
    build: 'Raise activity in small steps and track your symptoms',
    watch: 'Do not push through a new severe headache or nerve symptoms',
    verify: 'See a clinician about new or changing headaches',
  },
  inflammation_recovery: {
    build: 'Take recovery days and move in ways you tolerate',
    watch: 'Do not push through a flare',
    verify: 'Ask about inflammation blood tests if they are indicated',
  },
  hormones_reproductive: {
    build: 'Adjust training to your cycle or life stage',
    watch: 'Do not guess hormone levels or change hormone medicine from DNA',
    verify: 'Write down your medicine names and cycle for your clinician',
  },
};

/** Used when an activity cluster spans several domains or an unknown domain. */
export const ACTIVITY_GENERIC_COPY: Record<ActivityKindKey, { headline: string; summary: string }> = {
  build: {
    headline: 'Build up activity slowly and track how you feel',
    summary: 'Several of your results touch training, so go step by step and note how you recover.',
  },
  watch: {
    headline: 'Go easy when you are not recovering or notice warning signs',
    summary: 'Several of your results touch training, so a little caution is wise.',
  },
  verify: {
    headline: 'Ask a clinician about warning signs or tests',
    summary: 'DNA cannot answer these questions alone; a clinician can check them properly.',
  },
};

export const ACTIVITY_DOMAIN_SUMMARIES: Record<ActivityKindKey, string> = {
  build: 'Your results touched this area, so go step by step and track how you feel.',
  watch: 'Your results touched this area, so a little caution is wise.',
  verify: 'DNA cannot answer this alone; a clinician can check it properly.',
};
