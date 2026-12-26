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
- `definingGenes` marks a concept as a single-topic, well-studied finding (lactose, caffeine, alcohol,
  iron, folate and B12, omega-3, calcium and vitamin D, uric acid). A food theme is shown as "specific
  to your DNA" only when its basis genes include one of them and its evidence is at least moderate; see themeSpecificity in
  recommendationThemes.ts. Every listed gene was checked against the marker packs. Presentation only.
- Each food concept has an authored plain food guide in foodGuide.ts (foods, word meanings, cautions).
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
  /**
   * Genes whose result is a named, well-studied finding for exactly this topic. Absent for broad habits
   * (fiber, protein, olive oil and nuts, sugary drinks, refined carbs), which stay "general".
   */
  definingGenes?: string[];
}

export const FOOD_DO_CONCEPTS: ThemeConcept[] = [
  {
    id: 'bone-foods',
    headline: 'Get calcium and vitamin D from food',
    summary: 'Calcium and vitamin D foods came up for several of your results; food comes first, so ask a clinician before taking extra pills.',
    patterns: [/calcium/, /vitamin[- ]?d\b/, /uv-irradiated/, /egg yolk/],
    plantFriendly: true,
    nutrient: true,
    definingGenes: ['VDR', 'GC', 'CYP2R1', 'DHCR7', 'CYP24A1', 'CASR'],
  },
  {
    id: 'b-vitamin-foods',
    headline: 'Eat foods rich in folate and B12',
    summary: 'Foods rich in folate or B12 came up for your results; pick the ones that fit how you eat.',
    patterns: [/folate/, /\bb-?12\b/, /vitamin b\b/, /nutritional yeast/, /fortified plant milk/],
    plantFriendly: true,
    nutrient: true,
    definingGenes: ['MTHFR', 'CUBN', 'FUT2', 'TCN2'],
  },
  {
    id: 'iron-foods',
    headline: 'Add iron-rich foods only if they fit your diet',
    summary: 'Iron needs differ a lot between people, and a blood test shows whether you need more.',
    patterns: [/iron-rich/, /plant-based iron/, /vitamin-c-rich/],
    nutrient: true,
    definingGenes: ['HFE', 'TF', 'TMPRSS6'],
  },
  {
    id: 'fish-and-omega-3',
    headline: 'Eat fish or other omega-3 foods',
    summary: 'Fish and other omega-3 foods came up for several of your results; choose ones that fit your diet.',
    patterns: [/fish/, /seafood/, /omega-?3/, /dha/, /\bepa\b/, /salmon/, /sardine/],
    definingGenes: ['FADS1', 'FADS2'],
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
    definingGenes: ['ADH1B', 'ALDH2'],
  },
  {
    id: 'dairy-and-lactose',
    headline: 'Choose dairy or dairy swaps that suit you',
    summary: 'Dairy or dairy swaps came up for your results; pick the options that feel good to you.',
    patterns: [/dairy/, /cheese/, /yogurt/, /kefir/, /lactose/, /\bmilk\b/],
    definingGenes: ['LCT', 'MCM6'],
  },
];

export const FOOD_LIMIT_CONCEPTS: ThemeConcept[] = [
  {
    id: 'alcohol',
    headline: 'Cut back on alcohol',
    summary: 'Alcohol came up for several of your results; less is a simple, low-risk choice.',
    patterns: [/alcohol/, /\bbeer\b/, /\bwine\b/],
    definingGenes: ['ALDH2', 'ADH1B'],
  },
  {
    id: 'caffeine',
    headline: 'Go easy on caffeine',
    summary: 'Caffeine came up for your results; keep it earlier in the day and lower if it makes you jittery or hurts your sleep.',
    patterns: [/caffeine/, /energy drink/],
    definingGenes: ['CYP1A2', 'ADORA2A'],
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
    definingGenes: ['ABCG2', 'SLC2A9'],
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
    definingGenes: ['HFE'],
  },
  {
    id: 'dairy-and-lactose',
    headline: 'Go easy on dairy that bothers you',
    summary: 'Dairy came up for your results; cut back on the kinds that give you symptoms.',
    patterns: [/\bmilk\b/, /dairy/, /cheese/, /ice cream/, /lactose/],
    definingGenes: ['LCT', 'MCM6'],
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
  /** One sentence; `{lead}` is replaced by the lead item's short name so each theme reads differently. */
  summary: string;
}

export const FALLBACK_COPY: Record<string, FallbackCopy> = {
  'food:do': {
    headline: 'Try',
    summary: '{lead} came up for your results; it is a general, low-risk habit, not a diet plan.',
  },
  'food:limit': {
    headline: 'Go easy on',
    summary: 'Going easy on {lead} came up for your results; it is a gentle suggestion, not a strict rule.',
  },
  'supplement:do': {
    headline: 'Ask about',
    summary: '{lead} is something to talk about, not to start on your own; ask a clinician or pharmacist first.',
  },
  'supplement:limit': {
    headline: 'Check before taking',
    summary: 'Ask a clinician or pharmacist before taking {lead}, because more is not always better.',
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

/** One specific sentence per authored domain and kind, so two themes never read alike. */
export const ACTIVITY_DOMAIN_SUMMARIES: Record<string, DomainCopy> = {
  muscle_performance_recovery: {
    build: 'Muscle and recovery results are about pacing, so add effort slowly and give your body rest days.',
    watch: 'All-out efforts are a poor fit when you are not recovering, so ease off on those days.',
    verify: 'Unusual tiredness, cramps or dark urine with exercise deserve a real check; DNA cannot explain them alone.',
  },
  connective_tissue: {
    build: 'Joint and tissue results point to control over speed, so add load slowly and keep your form clean.',
    watch: 'Joints that feel loose or sore need a break from hard stretching and heavy lifts.',
    verify: 'A physical therapist can check how your joints move; DNA cannot show whether a joint is unstable.',
  },
  cardiovascular: {
    build: 'Heart-related results favor steady progress, so build cardio and strength a little at a time.',
    watch: 'All-out tests put extra strain on the heart, so wait for a clinician to clear you first.',
    verify: 'Blood pressure and heart checks tell you far more than DNA about how your heart handles exercise.',
  },
  metabolic: {
    build: 'Blood sugar and weight results fit a mix of cardio and strength work that you build up slowly.',
    watch: 'Fast weight loss or training that ignores symptoms and medicines can backfire, so keep changes gentle.',
    verify: 'Blood sugar and cholesterol tests show your real numbers; DNA only hints.',
  },
  respiratory_airway: {
    build: 'Breathing-related results favor a good warm-up and training that fits your symptoms and the air around you.',
    watch: 'Wheezing or breathlessness is a signal to stop, not to push through.',
    verify: 'Breathing tests show how your lungs really work; DNA cannot rule out trouble.',
  },
  sleep_recovery: {
    build: 'Sleep-related results favor a steady wake-up time so your body can recover from training.',
    watch: 'Hard workouts when you are short on sleep can set back recovery, so keep them easy.',
    verify: 'If you snore loudly or feel very sleepy by day, a sleep check is worth asking about.',
  },
  kidney_fluid_electrolytes: {
    build: 'Fluid and mineral results favor drinking and training to match the heat, your body and your medicines.',
    watch: 'Drying out on purpose or cutting weight fast puts stress on your kidneys.',
    verify: 'Kidney and electrolyte tests give real answers that DNA cannot.',
  },
  pain_migraine_sensory: {
    build: 'Pain and headache results favor small steps up in activity while you keep a symptom log.',
    watch: 'A new severe headache or nerve symptom is a reason to stop and get checked, not to push on.',
    verify: 'New or changing headaches should be checked by a clinician rather than guessed from DNA.',
  },
  inflammation_recovery: {
    build: 'Inflammation-related results favor recovery days and movement your body tolerates.',
    watch: 'DNA does not prove inflammation, so rest during a flare instead of pushing through.',
    verify: 'Inflammation blood tests show what is going on now; DNA alone cannot.',
  },
  hormones_reproductive: {
    build: 'Cycle and hormone results favor fitting training, sleep and recovery to your cycle or life stage.',
    watch: 'DNA cannot tell your hormone levels or set exercise limits, and it is no reason to change hormone medicine.',
    verify: 'Writing down your medicines and cycle gives a clinician what they need; DNA cannot replace that.',
  },
};

/** Short area names, used when one theme spans several domains. */
export const ACTIVITY_AREA_LABELS: Record<string, string> = {
  muscle_performance_recovery: 'strength and recovery',
  connective_tissue: 'joints',
  cardiovascular: 'heart health',
  metabolic: 'blood sugar and weight',
  respiratory_airway: 'breathing',
  sleep_recovery: 'sleep',
  kidney_fluid_electrolytes: 'fluids and kidneys',
  pain_migraine_sensory: 'pain and headaches',
  inflammation_recovery: 'inflammation',
  hormones_reproductive: 'cycle and hormones',
};

export const ACTIVITY_KIND_CLAUSES: Record<ActivityKindKey, string> = {
  build: 'so go step by step and track how you feel',
  watch: 'so keep effort easy when you are not recovering or notice warning signs',
  verify: 'and a clinician can check what DNA cannot',
};

/**
 * Domains that give the same advice for a kind are one concept (curated here, never guessed):
 * kind -> domain -> group id. A group has its own headline and summary below.
 */
export const ACTIVITY_CONCEPT_GROUPS: Record<ActivityKindKey, Record<string, string>> = {
  build: {
    cardiovascular: 'cardio-and-strength',
    metabolic: 'cardio-and-strength',
    muscle_performance_recovery: 'steady-steps-and-recovery',
    sleep_recovery: 'steady-steps-and-recovery',
    inflammation_recovery: 'steady-steps-and-recovery',
    pain_migraine_sensory: 'steady-steps-and-recovery',
  },
  watch: {
    muscle_performance_recovery: 'no-all-out-when-run-down',
    sleep_recovery: 'no-all-out-when-run-down',
    inflammation_recovery: 'no-all-out-when-run-down',
  },
  verify: {
    cardiovascular: 'heart-and-sugar-checks',
    metabolic: 'heart-and-sugar-checks',
  },
};

export const ACTIVITY_GROUP_COPY: Record<string, { headline: string; summary: string }> = {
  'build:cardio-and-strength': {
    headline: 'Build up cardio and strength work slowly',
    summary: 'Your heart and blood sugar results fit regular cardio mixed with strength training that grows a little at a time.',
  },
  'build:steady-steps-and-recovery': {
    headline: 'Raise effort in small steps and protect your recovery',
    summary: 'Several recovery-related results favor rest days, steady sleep and small steps up while you track how you feel.',
  },
  'watch:no-all-out-when-run-down': {
    headline: 'Skip all-out efforts when you are not recovering',
    summary: 'When you are short on sleep, sore or in a flare, easy sessions protect your recovery better than pushing hard.',
  },
  'verify:heart-and-sugar-checks': {
    headline: 'Ask about blood pressure, blood sugar and cholesterol checks',
    summary: 'These checks show your real numbers, which matter more for exercise planning than DNA does.',
  },
};
