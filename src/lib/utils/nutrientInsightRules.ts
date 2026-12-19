// ./src/lib/utils/nutrientInsightRules.ts
/*
Module Docstring:
Authored data for the nutrient-first part of the Report: which nutrients can be singled out, which marker (by rsID)
points which way, and the plain copy for each nutrient. nutrientInsights.ts turns this plus a report's markers into
the ranked list a reader sees.

Why this exists: the report's food picks are the same everyday themes for most people, so the reader asked why
"salmon" came up. Foods should be a byproduct of a nutrient the person's DNA suggests they may want to pay more
attention to. This file is the single place that says which results can name a nutrient, and which way they point.

Honesty rules (AGENTS.md applies in full):
- Presentation only. Nothing here ranks, scores or re-tiers a finding; the evidence label of a nutrient is the best
  existing tier of the markers behind it.
- A nutrient is singled out only for a marker whose direction is STATED in the pack (`less` or `overload`). A marker
  whose own text says the direction is unresolved (`unclear`) never singles a nutrient out; it can only be mentioned
  as "looked at, but no clear direction". Directions below were read from each marker's `impact` and
  `interpretation` in src/lib/marker-packs (nutrients.json first); nutrientInsights.test.ts checks every rsID exists
  in a shipped pack and carries the stated tier band, so a pack edit that changes the picture fails the test.
- Never a deficiency or overload diagnosis. Copy says "your DNA suggests you may ..." and points to the usual blood test.
- General nutrition only: foods come from foodGuide.ts groups, no dose, no cure, prevention or treatment claim, and no
  supplement advice beyond "ask your doctor or pharmacist". Iron never gets a "take more" line.
- Reading level grade 5 to 8: short sentences, everyday words. No genotype values anywhere.

Data only. No imports.
*/

export type NutrientId =
  | 'b12'
  | 'folate'
  | 'vitamin-d'
  | 'omega-3'
  | 'iron'
  | 'vitamin-c'
  | 'choline'
  | 'magnesium'
  | 'selenium'
  | 'zinc'
  | 'vitamin-a'
  | 'copper';

/**
 * Which way a marker points for a nutrient, as the pack states it.
 * less: the studied version goes with lower status or less efficient use (a "less" tendency).
 * overload: the studied version goes with taking in or storing more than usual (iron only).
 * unclear: the pack says the direction is unresolved, or the marker measures something other than need.
 */
export type NutrientDirection = 'less' | 'overload' | 'unclear';

export interface NutrientMarkerRule {
  rsid: string;
  nutrient: NutrientId;
  direction: NutrientDirection;
  /**
   * Copies of the studied version (the engine's own `effect_count`) this marker needs before it counts. Default 1 (the
   * effect adds up per copy). 2 for a pattern that studies only describe with two copies (MTHFR C677T).
   */
  minCopies?: number;
}

/**
 * One reference into foodGuide.ts: a group of a concept's guide, optionally narrowed to the foods that really are a good
 * source of this nutrient (a group can mix sources, such as "Dairy and fortified drinks").
 */
export interface NutrientFoodSource {
  concept: string;
  polarity?: 'do' | 'limit';
  group: string;
  foods?: readonly string[];
}

export interface NutrientDefinition {
  id: NutrientId;
  /** Plain display name. */
  name: string;
  /** Short lower-case name for a food chip: "salmon (omega-3)". */
  short: string;
  /** What it does for everyday health. One short sentence. */
  role: string;
  /** The usual test that shows where you stand. One short sentence. */
  find_out: string;
  /** What the DNA tendency is for each direction a rule can state. Absent where no rule points that way. */
  tendency: Partial<Record<'less' | 'overload' | 'mixed', string>>;
  /** Foods that really supply the nutrient, in the order a reader should see them. */
  foods: readonly NutrientFoodSource[];
  /** One extra plain sentence that belongs with the foods (for example how to absorb more, or which form fish gives). */
  foods_note?: string;
  /** Foods to go easy on for the overload direction (iron only). */
  go_easy: readonly NutrientFoodSource[];
  /** A caution that belongs with this nutrient, beyond the shared supplement line. */
  caution?: string;
}

/** Said once on the card and once in the details block, for every nutrient. */
export const SUPPLEMENT_CAVEAT =
  'Ask your doctor or pharmacist before you take supplements. Some nutrients, like iron, can do harm when you do not need them.';

/** Said once: a tendency from DNA is not a measurement. */
export const NUTRIENT_HONESTY = 'This is a tendency from your DNA, not a test result. A blood test is the way to know.';

export const NUTRIENT_FALLBACK_TITLE = 'Nothing in your DNA singled out a nutrient.';
export const NUTRIENT_FALLBACK_LINE = 'The usual basics still apply: a mix of vegetables, fruit, beans, whole grains, fish or other protein, and plenty of water.';
export const GENERAL_FOODS_LABEL = 'General healthy eating (not from your DNA)';

export const NUTRIENTS: readonly NutrientDefinition[] = [
  {
    id: 'b12',
    name: 'Vitamin B12',
    short: 'B12',
    role: 'Keeps your nerves and blood cells healthy, which matters for energy and mood.',
    find_out: 'A vitamin B12 blood test. Your doctor may also check MMA, a sign of how well your body uses B12.',
    tendency: { less: 'Your DNA suggests you may move or hold on to vitamin B12 less efficiently.' },
    foods: [
      { concept: 'b-vitamin-foods', group: 'B12 in animal foods' },
      { concept: 'b-vitamin-foods', group: 'B12 in fortified plant foods' },
    ],
    foods_note: 'If you eat no animal foods, B12 comes only from fortified foods or supplements, so ask about a blood test.',
    go_easy: [],
  },
  {
    id: 'folate',
    name: 'Folate',
    short: 'folate',
    role: 'Helps your body make new cells, and works with B12 for energy and mood.',
    find_out: 'A folate blood test. Your doctor may also check homocysteine, which can rise when folate runs low.',
    tendency: {
      less: 'Your DNA suggests you may use folate less efficiently. Getting enough folate from food usually makes up for this.',
    },
    foods: [
      { concept: 'b-vitamin-foods', group: 'Folate foods' },
      { concept: 'fiber-and-whole-foods', group: 'Beans and lentils (legumes)', foods: ['black beans', 'kidney beans', 'edamame'] },
    ],
    foods_note: 'Folate is in leafy greens, beans and oranges. Cooking for a long time can wash some of it away.',
    go_easy: [],
  },
  {
    id: 'vitamin-d',
    name: 'Vitamin D',
    short: 'vitamin D',
    role: 'Helps your bones, muscles and immune system, and helps your body use calcium.',
    find_out: 'A 25-OH vitamin D blood test. It shows your level now, which also depends on sun, season and diet.',
    tendency: { less: 'Your DNA suggests your vitamin D level may run a little lower than average.' },
    foods: [
      { concept: 'bone-foods', group: 'Fish' },
      { concept: 'bone-foods', group: 'Eggs and mushrooms' },
      {
        concept: 'bone-foods',
        group: 'Dairy and fortified drinks',
        foods: ['fortified soy milk', 'fortified almond milk', 'fortified oat milk'],
      },
    ],
    foods_note: 'Few foods have much vitamin D. Sunlight on your skin is the other main source.',
    go_easy: [],
  },
  {
    id: 'omega-3',
    name: 'Omega-3 fats (EPA and DHA)',
    short: 'omega-3',
    role: 'Healthy fats linked to a healthy heart and brain.',
    find_out: 'An omega-3 index blood test. It is not a routine test, so ask whether it is offered.',
    tendency: { less: 'Your DNA suggests omega-3 may make up a smaller share of the fats in your blood.' },
    foods: [
      {
        concept: 'fish-and-omega-3',
        group: 'Fatty fish',
        foods: ['salmon', 'sardines', 'trout', 'herring', 'canned salmon', 'anchovies'],
      },
      {
        concept: 'fish-and-omega-3',
        group: 'Plant omega-3 foods',
        foods: ['walnuts', 'chia seeds', 'ground flax seeds', 'hemp seeds', 'canola oil'],
      },
    ],
    foods_note: 'Fish gives you EPA and DHA directly. Plant foods give a different omega-3 that your body turns into EPA and DHA only in small amounts.',
    go_easy: [],
    caution: 'If you take a blood thinner, ask your doctor or pharmacist before you use fish oil pills.',
  },
  {
    id: 'iron',
    name: 'Iron',
    short: 'iron',
    role: 'Helps your blood carry oxygen, so it matters for energy and focus.',
    find_out: 'A ferritin blood test, often with transferrin saturation. Ferritin shows how much iron you have stored.',
    tendency: {
      less: 'Your DNA suggests your iron level may run a little lower than average.',
      overload: 'Your DNA suggests your body may take in and store more iron than usual.',
      mixed: 'Your results point in two directions for iron, so a blood test matters before you change anything.',
    },
    foods: [
      { concept: 'iron-foods', group: 'Plant iron foods' },
      { concept: 'iron-foods', group: 'Meat, fish and eggs', foods: ['lean beef', 'chicken thighs', 'turkey', 'canned sardines'] },
    ],
    foods_note: 'Eat plant iron foods with fruit or vegetables that have vitamin C, because it helps you absorb more of that iron.',
    go_easy: [{ concept: 'iron-fortified-foods', polarity: 'limit', group: 'Cereals and grains with iron added' }],
    caution: 'Do not take iron pills unless a blood test shows you need them. Some people store too much iron.',
  },
  {
    id: 'vitamin-c',
    name: 'Vitamin C',
    short: 'vitamin C',
    role: 'Helps your body repair itself and absorb iron from plant foods, and supports your immune system.',
    find_out: 'Vitamin C blood tests are not routine. Ask your doctor if you are unsure about your intake.',
    tendency: { less: 'Your DNA suggests your vitamin C level may run a little lower than average.' },
    foods: [{ concept: 'iron-foods', group: 'Vitamin C foods to pair with them' }],
    foods_note: 'Raw or lightly cooked fruit and vegetables keep the most vitamin C.',
    go_easy: [],
  },
  {
    id: 'choline',
    name: 'Choline',
    short: 'choline',
    role: 'Helps your brain, nerves and liver work.',
    find_out: 'There is no routine blood test for choline. A look at what you eat is the usual way.',
    tendency: {},
    foods: [
      { concept: 'b-vitamin-foods', group: 'B12 in animal foods', foods: ['eggs', 'beef', 'salmon'] },
      { concept: 'protein-foods', group: 'Chicken, meat and fish', foods: ['chicken breast', 'turkey'] },
      { concept: 'fiber-and-whole-foods', group: 'Green and other vegetables', foods: ['broccoli', 'Brussels sprouts'] },
    ],
    go_easy: [],
  },
  {
    id: 'magnesium',
    name: 'Magnesium',
    short: 'magnesium',
    role: 'Helps your muscles and nerves work, and supports your energy.',
    find_out: 'A blood magnesium test, which shows only part of the picture.',
    tendency: {},
    foods: [
      {
        concept: 'mineral-foods',
        group: 'Seeds, nuts and dark chocolate',
        foods: ['pumpkin seeds', 'sunflower seeds', 'almonds', 'cashews', 'chia seeds', 'dark chocolate'],
      },
      {
        concept: 'mineral-foods',
        group: 'Beans and greens',
        foods: ['black beans', 'edamame', 'spinach', 'oatmeal', 'brown rice', 'avocado'],
      },
    ],
    go_easy: [],
    caution: 'If you have kidney disease, ask your doctor before you add magnesium pills.',
  },
  {
    id: 'selenium',
    name: 'Selenium',
    short: 'selenium',
    role: 'Helps your thyroid and immune system, in very small amounts.',
    find_out: 'A selenium blood test exists but is rarely needed. Ask your doctor if you are unsure.',
    tendency: {},
    foods: [
      {
        concept: 'mineral-foods',
        group: 'Seafood, eggs and poultry',
        foods: ['canned tuna', 'sardines', 'shrimp', 'eggs', 'turkey', 'chicken'],
      },
      { concept: 'mineral-foods', group: 'Seeds, nuts and dark chocolate', foods: ['sunflower seeds'] },
      { concept: 'mineral-foods', group: 'Beans and greens', foods: ['brown rice'] },
    ],
    go_easy: [],
    caution: 'More is not better with selenium. Skip high-dose pills unless a clinician says so.',
  },
  {
    id: 'zinc',
    name: 'Zinc',
    short: 'zinc',
    role: 'Helps your immune system, your sense of taste and smell, and your skin.',
    find_out: 'A zinc blood test, which is not always reliable on its own. Ask your doctor how to read it.',
    tendency: {},
    foods: [
      { concept: 'iron-foods', group: 'Meat, fish and eggs', foods: ['lean beef'] },
      { concept: 'iron-foods', group: 'Plant iron foods', foods: ['pumpkin seeds', 'lentils', 'chickpeas'] },
      { concept: 'mineral-foods', group: 'Seeds, nuts and dark chocolate', foods: ['cashews'] },
      { concept: 'b-vitamin-foods', group: 'B12 in animal foods', foods: ['cheese'] },
    ],
    go_easy: [],
  },
  {
    id: 'vitamin-a',
    name: 'Vitamin A',
    short: 'vitamin A',
    role: 'Helps your eyes, skin and immune system.',
    find_out: 'A vitamin A (retinol) blood test, which is rarely needed. Ask your doctor if you are unsure.',
    tendency: {},
    foods: [
      { concept: 'fiber-and-whole-foods', group: 'Leafy greens', foods: ['spinach', 'kale', 'collard greens', 'Swiss chard'] },
      { concept: 'fiber-and-whole-foods', group: 'Green and other vegetables', foods: ['carrots'] },
      { concept: 'b-vitamin-foods', group: 'B12 in animal foods', foods: ['eggs'] },
    ],
    foods_note: 'Orange and dark green plants have a plant form of vitamin A that your body turns into the real thing.',
    go_easy: [],
    caution: 'Too much vitamin A from pills can do harm, and it matters in pregnancy. Ask your doctor first.',
  },
  {
    id: 'copper',
    name: 'Copper',
    short: 'copper',
    role: 'Helps your body use iron and keeps your nerves and bones working.',
    find_out: 'A copper blood test, only if your doctor suspects a problem.',
    tendency: {},
    foods: [
      {
        concept: 'mineral-foods',
        group: 'Seeds, nuts and dark chocolate',
        foods: ['cashews', 'sunflower seeds', 'almonds', 'dark chocolate'],
      },
      { concept: 'fiber-and-whole-foods', group: 'Beans and lentils (legumes)', foods: ['chickpeas', 'lentils'] },
      { concept: 'mineral-foods', group: 'Seafood, eggs and poultry', foods: ['shrimp'] },
    ],
    go_easy: [],
  },
];

/** The order a nutrient takes when everything else ties: the ones most readers recognise first. */
export const NUTRIENT_ORDER: readonly NutrientId[] = NUTRIENTS.map((nutrient) => nutrient.id);

/**
 * One row per marker that can name a nutrient. Read from the pack text (nutrients.json first, then the same rsID in
 * other packs). Every `unclear` row says in the pack that the direction is unresolved or that the marker measures a
 * blood level rather than a need; a nutrient is never singled out because of one.
 */
export const NUTRIENT_MARKER_RULES: readonly NutrientMarkerRule[] = [
  // Vitamin B12. TCN2 (lower active B12 transport reported) and TCN1 (lower circulating B12 in three cohorts) point one way.
  // FUT2 points the other way (higher total B12), so it only says "looked at". CUBN rs1801222 is a metformin-only finding.
  { rsid: 'rs1801198', nutrient: 'b12', direction: 'less' },
  { rsid: 'rs34324219', nutrient: 'b12', direction: 'less' },
  { rsid: 'rs602662', nutrient: 'b12', direction: 'unclear' },
  { rsid: 'rs601338', nutrient: 'b12', direction: 'unclear' },
  { rsid: 'rs1805087', nutrient: 'b12', direction: 'unclear' },
  { rsid: 'rs1801394', nutrient: 'b12', direction: 'unclear' },
  { rsid: 'rs1801222', nutrient: 'b12', direction: 'unclear' },

  // Folate. MTHFR C677T is described by studies mainly with two copies; the rest are stated as unresolved.
  { rsid: 'rs1801133', nutrient: 'folate', direction: 'less', minCopies: 2 },
  { rsid: 'rs1801131', nutrient: 'folate', direction: 'unclear' },
  { rsid: 'rs2236225', nutrient: 'folate', direction: 'unclear' },
  { rsid: 'rs1051266', nutrient: 'folate', direction: 'unclear' },
  { rsid: 'rs1979277', nutrient: 'folate', direction: 'unclear' },
  { rsid: 'rs4920037', nutrient: 'folate', direction: 'unclear' },
  { rsid: 'rs651852', nutrient: 'folate', direction: 'unclear' },

  // Vitamin D. GC, CYP2R1 and DHCR7 forward G versions go with modestly lower 25(OH)D; the VDR rows and the
  // metabolism rows state no direction.
  { rsid: 'rs2282679', nutrient: 'vitamin-d', direction: 'less' },
  { rsid: 'rs10741657', nutrient: 'vitamin-d', direction: 'less' },
  { rsid: 'rs12785878', nutrient: 'vitamin-d', direction: 'less' },
  { rsid: 'rs2228570', nutrient: 'vitamin-d', direction: 'unclear' },
  { rsid: 'rs1544410', nutrient: 'vitamin-d', direction: 'unclear' },
  { rsid: 'rs731236', nutrient: 'vitamin-d', direction: 'unclear' },
  { rsid: 'rs7975232', nutrient: 'vitamin-d', direction: 'unclear' },
  { rsid: 'rs10877012', nutrient: 'vitamin-d', direction: 'unclear' },
  { rsid: 'rs6013897', nutrient: 'vitamin-d', direction: 'unclear' },

  // Omega-3. CPT1A: a lower omega-3 share in blood. The FADS rows state the direction as unresolved.
  { rsid: 'rs2229738', nutrient: 'omega-3', direction: 'less' },
  { rsid: 'rs174547', nutrient: 'omega-3', direction: 'unclear' },
  { rsid: 'rs1535', nutrient: 'omega-3', direction: 'unclear' },
  { rsid: 'rs174575', nutrient: 'omega-3', direction: 'unclear' },

  // Iron. HFE points to more iron taken in; studies describe real overload with two copies (or one of each). TMPRSS6 goes
  // with lower iron. TF and TFR2 state no direction.
  { rsid: 'rs1800562', nutrient: 'iron', direction: 'overload', minCopies: 2 },
  { rsid: 'rs1799945', nutrient: 'iron', direction: 'overload', minCopies: 2 },
  { rsid: 'rs855791', nutrient: 'iron', direction: 'less' },
  { rsid: 'rs3811647', nutrient: 'iron', direction: 'unclear' },
  { rsid: 'rs7385804', nutrient: 'iron', direction: 'unclear' },

  // Vitamin C. SLC23A1: lower circulating vitamin C. SLC23A2: no stable direction.
  { rsid: 'rs33972313', nutrient: 'vitamin-c', direction: 'less' },
  { rsid: 'rs6139591', nutrient: 'vitamin-c', direction: 'unclear' },

  // Directions the pack states as unresolved (or that are blood levels, not need).
  { rsid: 'rs7946', nutrient: 'choline', direction: 'unclear' },
  { rsid: 'rs3733890', nutrient: 'choline', direction: 'unclear' },
  { rsid: 'rs3750425', nutrient: 'magnesium', direction: 'unclear' },
  { rsid: 'rs3740393', nutrient: 'magnesium', direction: 'unclear' },
  { rsid: 'rs3925584', nutrient: 'magnesium', direction: 'unclear' },
  { rsid: 'rs13146355', nutrient: 'magnesium', direction: 'unclear' },
  { rsid: 'rs4072037', nutrient: 'magnesium', direction: 'unclear' },
  { rsid: 'rs1050450', nutrient: 'selenium', direction: 'unclear' },
  { rsid: 'rs3877899', nutrient: 'selenium', direction: 'unclear' },
  { rsid: 'rs7579', nutrient: 'selenium', direction: 'unclear' },
  { rsid: 'rs13266634', nutrient: 'zinc', direction: 'unclear' },
  { rsid: 'rs8052394', nutrient: 'zinc', direction: 'unclear' },
  { rsid: 'rs12934922', nutrient: 'vitamin-a', direction: 'unclear' },
  { rsid: 'rs7501331', nutrient: 'vitamin-a', direction: 'unclear' },
  { rsid: 'rs2115763', nutrient: 'vitamin-a', direction: 'unclear' },
];
