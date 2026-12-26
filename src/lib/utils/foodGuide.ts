// ./src/lib/utils/foodGuide.ts
/*
Module Docstring:
Authored plain food guide for every food theme concept (recommendationThemeRules.ts).

Problem this solves: a theme card that says "Eat more fiber-rich plant foods" assumes the reader knows
what fiber is. Each entry here gives everyday foods a reader can picture and buy (grouped, with plant,
animal and budget options), a one-sentence meaning for every technical word the theme copy uses, a plain
reason the habit helps, and the well-known cautions that belong with it.

Keys: a "do" concept is keyed by its concept id (`fiber-and-whole-foods`). A "limit" concept is keyed by
`limit:` plus its concept id (`limit:alcohol`), because `dairy-and-lactose` is both a lean-in and a
go-easy idea. Use `getFoodGuide(conceptId, polarity)` rather than building keys by hand. Each entry's
`concept_id` is the plain concept id.

Honesty rules (AGENTS.md, foodGuide.types.ts): this is GENERAL NUTRITION, not a DNA result and not a
prediction. No dose, no diagnosis, no cure, prevention or treatment claim, no "boosts" or "detox"
wording. `helps_with` lists only what mainstream nutrition guidance says the habit supports. Cautions
(vitamin K and blood thinners, nut and seed allergy, grapefruit and medicines, iron, alcohol) sit in
`watch_out` and always point to a clinician or pharmacist. Reading level is grade 5 to 8: short
sentences, every technical word explained once in `terms`.

Rules for editing: at most 4 food groups per entry and 8 foods per group; no empty group; every term in
`terms` must appear in the entry's own wording (foodGuide.test.ts checks this, and checks that
technical words used in the copy have a term); keep every sentence under about 28 words; no numbers
with units (no doses or portion sizes). Data only: no imports other than types, no genotype values.
*/

import type { FoodBenefitArea, FoodGuideEntry, FoodGuideTerm } from './foodGuide.types';

/** One plain sentence or two per technical word. Entries pick the ones their own copy uses. */
const TERM_TEXT: Record<string, string> = {
  fiber: 'Fiber is the part of plants your body does not digest. It helps you feel full and keeps blood sugar steadier after meals.',
  'whole grains': 'Whole grains are grains with the outer layer left on, like oats and brown rice. They keep more fiber than white bread or white rice.',
  legumes: 'Legumes are beans, lentils, chickpeas and split peas. They are cheap, filling and full of fiber and protein.',
  'minimally processed': 'Minimally processed means close to how the food grows, like plain oats or frozen vegetables, with little added sugar, salt or oil.',
  protein: 'Protein is a nutrient that builds and repairs muscle and keeps you full for longer.',
  'omega-3': 'Omega-3 is a healthy fat found in fish, walnuts, flax seeds and chia seeds. Your body needs it and cannot make much on its own.',
  'DHA and EPA': 'DHA and EPA are the omega-3 fats found in fish. Plant foods have a different omega-3 that your body turns into DHA and EPA only in small amounts.',
  mercury: 'Mercury is a metal found in some large fish, such as swordfish and shark. Salmon, sardines and trout have much less.',
  folate: 'Folate is a B vitamin found in leafy greens, beans and citrus fruit. Your body uses it to make new cells.',
  B12: 'Vitamin B12 helps your nerves and blood cells. It is found mostly in animal foods and in foods that have it added.',
  fortified: 'Fortified means a vitamin or mineral was added to the food, such as vitamin D in milk or B12 in some cereals.',
  enriched: 'Enriched means nutrients lost when the grain was refined, such as iron, were added back in.',
  'vitamin D': 'Vitamin D helps your body use calcium. You get it from sunlight, fish, egg yolks and fortified foods.',
  calcium: 'Calcium is a mineral that keeps your bones and teeth strong.',
  'vitamin K': 'Vitamin K is a vitamin in leafy greens and some oils that helps your blood clot.',
  iron: 'Iron is a mineral that helps your blood carry oxygen.',
  'plant-based iron': 'Plant-based iron is the iron in beans, lentils and greens. Your body absorbs less of it than the iron in meat.',
  'vitamin C': 'Vitamin C is a vitamin in citrus, peppers, berries and tomatoes. Eating it with plant foods that have iron helps you absorb more of that iron.',
  magnesium: 'Magnesium is a mineral that helps your muscles and nerves work.',
  selenium: 'Selenium is a mineral your body needs in very small amounts. Seafood, eggs and seeds have it.',
  caffeine: 'Caffeine is a stimulant in coffee, tea, cola and energy drinks. It can keep you awake and make you feel jittery.',
  'healthy fats': 'Healthy fats are the fats in olive oil, nuts, seeds and fish. They are kinder to your heart than butter or the fat in fried food.',
  lactose: 'Lactose is the natural sugar in milk. Many adults digest it less well and get gas or an upset stomach.',
  fermented: 'Fermented foods, such as yogurt and kefir, are made with live helpful bacteria.',
  'refined carbohydrates': 'Refined carbohydrates are grains and sugars with the fiber taken out, like white bread, white rice and pastries. They digest fast and raise blood sugar quickly.',
  'added sugar': 'Added sugar is sugar put in when food is made, like in soda, candy and sweetened yogurt. It is not the natural sugar inside whole fruit.',
  'high-fructose corn syrup': 'High-fructose corn syrup is a liquid sweetener used in many sodas and packaged foods. It counts as added sugar.',
  'blood sugar': 'Blood sugar is the sugar in your blood that your body uses for energy. Foods that digest fast make it rise quickly.',
  'glycemic index': 'The glycemic index ranks how fast a food raises blood sugar. A lower number means a steadier rise.',
  'processed meat': 'Processed meat is meat preserved with salt, smoke or chemicals, like bacon, hot dogs and deli meat.',
  'red meat': 'Red meat is beef, pork and lamb.',
  'saturated fat': 'Saturated fat is the fat that stays solid at room temperature, like the fat in butter, cream, fatty meat and coconut oil.',
  'trans fat': 'Trans fat is an artificial fat in some fried foods and packaged baked goods. Labels may call it partially hydrogenated oil.',
  cholesterol: 'Cholesterol is a waxy fat in your blood. High levels can build up inside blood vessels over time.',
  purines: 'Purines are natural chemicals in some foods that your body turns into uric acid.',
  'uric acid': 'Uric acid is a waste product in your blood. Too much of it can make joints sore in some people.',
};

/** Every term the guides explain, lower-cased, for tooltips and the "what do these words mean" list. */
export const FOOD_TERM_GLOSSARY: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(Object.entries(TERM_TEXT).map(([term, plain]) => [term.toLowerCase(), plain])),
);

function terms(...names: string[]): FoodGuideTerm[] {
  return names.map((name) => {
    const plain = TERM_TEXT[name];
    if (!plain) throw new Error(`Unknown food guide term: ${name}`);
    return { term: name, plain };
  });
}

const BLOOD_THINNER_NOTE =
  'If you take a blood thinner such as warfarin, keep leafy greens steady from week to week. They are high in vitamin K. Ask your doctor or pharmacist before big changes.';

const ALLERGY_NOTE = 'Nuts and seeds are common allergens. If you have an allergy, skip them and ask your doctor about safe swaps.';

export const FOOD_GUIDE: Record<string, FoodGuideEntry> = {
  // ---------------------------------------------------------------------------------------------
  // Lean-in ("do") concepts
  // ---------------------------------------------------------------------------------------------
  'fiber-and-whole-foods': {
    concept_id: 'fiber-and-whole-foods',
    in_plain_words:
      'Build more meals around minimally processed plants: vegetables, fruit, beans, oats and brown rice, which are close to how they grow.',
    food_groups: [
      { label: 'Leafy greens', foods: ['spinach', 'kale', 'romaine lettuce', 'arugula', 'collard greens', 'Swiss chard', 'bok choy'] },
      {
        label: 'Green and other vegetables',
        foods: ['asparagus', 'broccoli', 'green beans', 'Brussels sprouts', 'peas', 'carrots', 'cauliflower', 'bell peppers'],
      },
      { label: 'Beans and lentils (legumes)', foods: ['black beans', 'chickpeas', 'lentils', 'kidney beans', 'split peas', 'edamame', 'hummus'] },
      {
        label: 'Whole grains and fruit',
        foods: ['oats', 'brown rice', 'whole wheat bread', 'barley', 'popcorn', 'berries', 'apples', 'pears'],
      },
    ],
    terms: terms('fiber', 'whole grains', 'legumes', 'minimally processed', 'blood sugar', 'vitamin K'),
    why_it_helps:
      'Fiber slows how fast food digests, so you feel full longer and blood sugar rises more gently. It also feeds the helpful bacteria in your gut.',
    helps_with: ['blood-sugar', 'weight', 'heart', 'gut'],
    easy_start:
      'Add a handful of spinach to eggs, soup or pasta, and swap white rice for brown rice. Frozen vegetables and canned beans (rinse them) count too.',
    watch_out: `${BLOOD_THINNER_NOTE} Grapefruit can interact with some medicines, so ask a pharmacist before adding it.`,
  },

  'protein-foods': {
    concept_id: 'protein-foods',
    in_plain_words: 'Put a protein food on your plate at each meal, such as eggs, beans, fish, chicken, tofu or yogurt.',
    food_groups: [
      { label: 'Eggs and dairy', foods: ['eggs', 'plain Greek yogurt', 'cottage cheese', 'milk', 'cheese'] },
      { label: 'Chicken, meat and fish', foods: ['chicken breast', 'turkey', 'lean beef', 'canned tuna', 'salmon', 'shrimp'] },
      { label: 'Beans, lentils and soy', foods: ['lentils', 'black beans', 'chickpeas', 'tofu', 'tempeh', 'edamame', 'hummus'] },
      { label: 'Nuts and seeds', foods: ['peanut butter', 'almonds', 'pumpkin seeds', 'hemp seeds', 'chia seeds', 'sunflower seeds'] },
    ],
    terms: terms('protein', 'blood sugar'),
    why_it_helps:
      'Protein keeps you full for longer, helps your body keep its muscle, and eating it with bread, rice or fruit slows how fast blood sugar rises.',
    helps_with: ['weight', 'blood-sugar', 'energy'],
    easy_start: 'Eggs, canned tuna, dried lentils and peanut butter are low-cost protein foods that need little cooking.',
    watch_out:
      'If you have kidney disease, ask your doctor how much protein is right for you. If you are allergic to eggs, nuts, fish or soy, skip those and pick other protein foods.',
  },

  'healthy-fats': {
    concept_id: 'healthy-fats',
    in_plain_words: 'Cook with olive oil instead of butter, and snack on a handful of nuts or seeds.',
    food_groups: [
      { label: 'Oils and avocado', foods: ['extra-virgin olive oil', 'avocado', 'avocado oil', 'canola oil'] },
      { label: 'Nuts', foods: ['walnuts', 'almonds', 'pistachios', 'peanuts', 'cashews', 'pecans', 'natural peanut butter', 'almond butter'] },
      {
        label: 'Seeds',
        foods: ['chia seeds', 'ground flax seeds', 'hemp seeds', 'pumpkin seeds', 'sunflower seeds', 'sesame seeds', 'tahini'],
      },
      { label: 'Fish and olives', foods: ['salmon', 'sardines', 'trout', 'olives'] },
    ],
    terms: terms('healthy fats'),
    why_it_helps: 'Olive oil, nuts and seeds have healthy fats that are kinder to your heart than butter, and they keep you full.',
    helps_with: ['heart', 'inflammation'],
    easy_start:
      'Stir ground flax seeds or chia seeds into oatmeal or yogurt. Whole flax seeds often pass through your body undigested, so buy them ground.',
    watch_out: `${ALLERGY_NOTE} Pick plain nuts, because salted and candied ones add salt and sugar.`,
  },

  'fish-and-omega-3': {
    concept_id: 'fish-and-omega-3',
    in_plain_words: 'Eat fish like salmon or sardines, or use plant foods like walnuts, chia seeds and ground flax seeds.',
    food_groups: [
      { label: 'Fatty fish', foods: ['salmon', 'sardines', 'trout', 'herring', 'canned salmon', 'canned light tuna', 'anchovies'] },
      { label: 'Other seafood', foods: ['shrimp', 'cod', 'pollock', 'tilapia', 'scallops', 'mussels', 'crab'] },
      { label: 'Plant omega-3 foods', foods: ['walnuts', 'chia seeds', 'ground flax seeds', 'hemp seeds', 'canola oil', 'edamame'] },
    ],
    terms: terms('omega-3', 'DHA and EPA', 'mercury'),
    why_it_helps: 'Omega-3 fats, such as the DHA and EPA in fish, are linked to a healthy heart and brain, and many people eat too little of them.',
    helps_with: ['heart', 'brain', 'inflammation'],
    easy_start:
      'Try canned salmon or sardines on toast or in a salad. Canned fish costs less than fresh. If you do not eat fish, add walnuts, chia seeds or ground flax seeds to meals.',
    watch_out:
      'If you are pregnant or planning to be, ask your clinician which fish are safe, because some large fish have more mercury. Skip any fish you are allergic to. If you take a blood thinner, ask your doctor or pharmacist before using fish oil pills.',
  },

  'b-vitamin-foods': {
    concept_id: 'b-vitamin-foods',
    in_plain_words: 'Eat leafy greens, beans and oranges for folate, and eggs, fish, dairy or fortified foods for B12.',
    food_groups: [
      {
        label: 'Folate foods',
        foods: ['spinach', 'romaine lettuce', 'asparagus', 'broccoli', 'lentils', 'chickpeas', 'oranges', 'avocado'],
      },
      { label: 'B12 in animal foods', foods: ['eggs', 'salmon', 'canned tuna', 'milk', 'plain yogurt', 'cheese', 'beef'] },
      {
        label: 'B12 in fortified plant foods',
        foods: ['fortified nutritional yeast', 'fortified breakfast cereal', 'fortified soy milk', 'fortified oat milk'],
      },
    ],
    terms: terms('folate', 'B12', 'fortified', 'vitamin K'),
    why_it_helps: 'Your body uses folate to make new cells and B12 to keep nerves and blood cells healthy.',
    helps_with: ['energy', 'brain'],
    easy_start: 'Add spinach to eggs or sandwiches, and have an orange with breakfast.',
    watch_out:
      'If you eat no animal foods, B12 comes only from fortified foods or supplements, so ask a clinician to check your level. Leafy greens are high in vitamin K. If you take a blood thinner such as warfarin, keep them steady and ask your doctor before changes.',
  },

  'iron-foods': {
    concept_id: 'iron-foods',
    in_plain_words:
      'Pick iron foods you already like, such as beans, lentils, spinach or meat. Pair the plant ones with fruit or vegetables that have vitamin C.',
    food_groups: [
      { label: 'Plant iron foods', foods: ['lentils', 'chickpeas', 'kidney beans', 'tofu', 'spinach', 'pumpkin seeds', 'cooked oats'] },
      { label: 'Meat, fish and eggs', foods: ['lean beef', 'chicken thighs', 'turkey', 'canned sardines', 'eggs', 'shrimp'] },
      { label: 'Vitamin C foods to pair with them', foods: ['oranges', 'strawberries', 'bell peppers', 'tomatoes', 'kiwi', 'broccoli', 'lemon juice'] },
    ],
    terms: terms('iron', 'plant-based iron', 'vitamin C'),
    why_it_helps: 'Iron helps your blood carry oxygen, and vitamin C helps your body absorb more plant-based iron.',
    helps_with: ['energy'],
    easy_start: 'Squeeze lemon juice or add sliced peppers to a bean or lentil dish.',
    watch_out:
      'Do not add iron pills or lots of foods with iron added unless a blood test says you need more, because some people store too much iron. Tea and coffee with meals can reduce how much plant-based iron you absorb.',
  },

  'mineral-foods': {
    concept_id: 'mineral-foods',
    in_plain_words: 'Eat seeds, nuts, beans, leafy greens and seafood, which naturally carry magnesium and selenium.',
    food_groups: [
      {
        label: 'Seeds, nuts and dark chocolate',
        foods: ['pumpkin seeds', 'sunflower seeds', 'almonds', 'cashews', 'peanuts', 'chia seeds', 'dark chocolate'],
      },
      { label: 'Beans and greens', foods: ['black beans', 'edamame', 'spinach', 'oatmeal', 'brown rice', 'avocado', 'bananas'] },
      { label: 'Seafood, eggs and poultry', foods: ['canned tuna', 'sardines', 'shrimp', 'eggs', 'turkey', 'chicken', 'cottage cheese'] },
    ],
    terms: terms('magnesium', 'selenium', 'caffeine'),
    why_it_helps: 'Magnesium helps muscles and nerves work, and your body needs a little selenium for normal cell function.',
    helps_with: ['energy', 'bones'],
    easy_start: 'Sprinkle pumpkin or sunflower seeds on salads, yogurt or oatmeal.',
    watch_out: `${ALLERGY_NOTE} Dark chocolate also has caffeine and sugar. If you have kidney disease, ask your doctor before adding magnesium pills.`,
  },

  'bone-foods': {
    concept_id: 'bone-foods',
    in_plain_words: 'Eat foods that carry calcium and vitamin D, such as dairy or fortified swaps, canned fish, eggs, tofu and greens.',
    food_groups: [
      {
        label: 'Dairy and fortified drinks',
        foods: ['milk', 'plain yogurt', 'kefir', 'cheddar cheese', 'fortified soy milk', 'fortified almond milk', 'fortified oat milk'],
      },
      { label: 'Greens, tofu and beans', foods: ['collard greens', 'kale', 'bok choy', 'broccoli', 'tofu made with calcium', 'white beans'] },
      { label: 'Fish', foods: ['canned salmon with bones', 'sardines', 'trout', 'canned tuna'] },
      { label: 'Eggs and mushrooms', foods: ['egg yolks', 'mushrooms grown under UV light', 'fortified breakfast cereal'] },
    ],
    terms: terms('calcium', 'vitamin D', 'fortified', 'vitamin K'),
    why_it_helps: 'Calcium keeps bones and teeth strong, and vitamin D helps your body use that calcium.',
    helps_with: ['bones'],
    easy_start: 'Have yogurt or fortified soy milk with breakfast, and add canned salmon or sardines to a salad.',
    watch_out: `${BLOOD_THINNER_NOTE} Food comes first, so ask a clinician before taking extra calcium or vitamin D pills.`,
  },

  'water-and-alcohol-free-drinks': {
    concept_id: 'water-and-alcohol-free-drinks',
    in_plain_words: 'Drink water, sparkling water or unsweetened tea more often, and have an alcohol-free drink when others are drinking.',
    food_groups: [
      { label: 'Water', foods: ['water', 'sparkling water', 'water with lemon or lime', 'water with cucumber or mint', 'iced water'] },
      { label: 'Unsweetened drinks', foods: ['herbal tea', 'unsweetened iced tea', 'green tea', 'decaf coffee'] },
      {
        label: 'Alcohol-free options',
        foods: ['alcohol-free beer', 'alcohol-free wine', 'mocktails with sparkling water', 'sparkling water with juice'],
      },
    ],
    terms: [],
    why_it_helps: 'Water has no sugar and no alcohol, so it is an easy swap that keeps you hydrated.',
    helps_with: ['weight', 'blood-sugar', 'energy'],
    easy_start: 'Keep a water bottle where you can see it, and swap one sweet or alcoholic drink a day for water or sparkling water.',
    watch_out: 'Alcohol-free beer and wine can still hold a trace of alcohol, so read the label if you need to avoid alcohol completely.',
  },

  'dairy-and-lactose': {
    concept_id: 'dairy-and-lactose',
    in_plain_words: 'Pick milk foods you digest well, or plant swaps with calcium added, so you still get nutrients that help your bones.',
    food_groups: [
      { label: 'Often easier to digest', foods: ['Greek yogurt', 'plain yogurt', 'kefir', 'aged cheddar', 'Swiss cheese', 'parmesan'] },
      { label: 'Lactose-free dairy', foods: ['lactose-free milk', 'lactose-free yogurt', 'lactose-free cottage cheese'] },
      {
        label: 'Plant swaps with calcium added',
        foods: ['fortified soy milk', 'fortified almond milk', 'fortified oat milk', 'fortified soy yogurt', 'tofu made with calcium'],
      },
      { label: 'Lower-fat dairy', foods: ['skim milk', 'low-fat yogurt', 'low-fat cottage cheese'] },
    ],
    terms: terms('lactose', 'fermented', 'fortified', 'calcium'),
    why_it_helps: 'Dairy and swaps with calcium added help keep bones strong, and fermented ones like yogurt carry helpful bacteria.',
    helps_with: ['bones', 'gut'],
    easy_start: 'If milk upsets your stomach, try yogurt or lactose-free milk first, since they are often easier to digest.',
    watch_out:
      'A milk allergy is different from trouble digesting lactose. If milk causes hives, swelling or trouble breathing, get medical help and avoid it.',
  },

  // ---------------------------------------------------------------------------------------------
  // Go-easy ("limit") concepts, keyed `limit:<concept id>`
  // ---------------------------------------------------------------------------------------------
  'limit:alcohol': {
    concept_id: 'alcohol',
    in_plain_words: 'Drink less alcohol, and keep some days with none.',
    food_groups: [
      { label: 'Beer and cider', foods: ['beer', 'hard cider', 'hard seltzer', 'malt drinks'] },
      { label: 'Wine', foods: ['red wine', 'white wine', 'sparkling wine', 'sangria'] },
      { label: 'Liquor', foods: ['vodka', 'whiskey', 'rum', 'gin', 'tequila'] },
      { label: 'Mixed drinks', foods: ['cocktails', 'margaritas', 'mimosas', 'spiked lemonade'] },
    ],
    terms: [],
    why_it_helps: 'Alcohol adds calories with few nutrients, can disturb your sleep, and is hard on the liver and heart.',
    helps_with: ['weight', 'heart', 'energy'],
    easy_start: 'Swap one drink for water, sparkling water or an alcohol-free drink, and keep some days alcohol-free.',
    watch_out:
      'If you are pregnant, have liver problems or take medicines that warn against alcohol, ask your clinician or pharmacist whether any is safe. If a drink makes your face flush or you feel sick quickly, take that as a sign to stop.',
  },

  'limit:caffeine': {
    concept_id: 'caffeine',
    in_plain_words: 'Have less coffee, cola and energy drinks, and stop caffeine by early afternoon.',
    food_groups: [
      { label: 'Coffee', foods: ['brewed coffee', 'espresso', 'cold brew', 'iced coffee', 'lattes'] },
      { label: 'Tea', foods: ['black tea', 'green tea', 'matcha', 'chai', 'bottled iced tea'] },
      { label: 'Sodas and energy drinks', foods: ['cola', 'energy drinks', 'pre-workout drinks', 'diet cola'] },
      { label: 'Other sources', foods: ['dark chocolate', 'pre-workout powders', 'some headache and cold medicines'] },
    ],
    terms: terms('caffeine'),
    why_it_helps: 'Caffeine can keep you awake and make you jittery, so less of it, especially late in the day, can help your sleep.',
    helps_with: ['energy'],
    easy_start: 'Swap your afternoon coffee for decaf, herbal tea or water.',
    watch_out:
      'If you are pregnant, have a heart rhythm problem or take medicines, ask a clinician or pharmacist how much caffeine is safe. Cutting back slowly can ease headaches.',
  },

  'limit:refined-carbs-and-sugar': {
    concept_id: 'refined-carbs-and-sugar',
    in_plain_words: 'Drink fewer sweet drinks and eat fewer white-flour and sugary foods, and choose water and whole foods instead.',
    food_groups: [
      {
        label: 'Sweet drinks',
        foods: ['soda', 'sweet tea', 'fruit juice', 'energy drinks', 'sports drinks', 'lemonade', 'sweetened coffee drinks', 'fruit punch'],
      },
      {
        label: 'White bread, rice and pasta',
        foods: ['white bread', 'white rice', 'white pasta', 'bagels', 'flour tortillas', 'instant noodles', 'crackers', 'sugary cereal'],
      },
      { label: 'Pastries and sweets', foods: ['pastries', 'doughnuts', 'cookies', 'cake', 'candy', 'muffins', 'ice cream'] },
      {
        label: 'Hidden sugars',
        foods: ['flavored yogurt', 'flavored oatmeal packets', 'granola bars', 'barbecue sauce', 'ketchup', 'syrup', 'sweet coffee creamer'],
      },
    ],
    terms: terms('refined carbohydrates', 'added sugar', 'high-fructose corn syrup', 'blood sugar', 'glycemic index', 'whole grains'),
    why_it_helps:
      'Refined carbohydrates and sugary drinks digest fast and make blood sugar rise quickly, so eating fewer of them can keep energy and weight steadier. Foods with a high glycemic index, like white bread, raise blood sugar fastest.',
    helps_with: ['blood-sugar', 'weight', 'heart'],
    easy_start:
      'Swap soda for water, sparkling water or unsweetened tea, and white bread for bread made with whole grains. On labels, sugar, corn syrup and high-fructose corn syrup all mean added sugar.',
    watch_out:
      'If you use insulin or diabetes pills, talk to your care team before you change how much you eat, because your medicine may need adjusting.',
  },

  'limit:high-purine-foods': {
    concept_id: 'high-purine-foods',
    in_plain_words: 'Eat organ meats, some shellfish and a few other foods less often.',
    food_groups: [
      { label: 'Organ meats', foods: ['beef liver', 'chicken liver', 'liver pate', 'kidney'] },
      { label: 'Shellfish and some fish', foods: ['sardines', 'anchovies', 'mussels', 'scallops', 'shrimp'] },
      { label: 'Some meats', foods: ['game meat', 'veal', 'meat gravy', 'bacon'] },
      { label: 'Drinks to cut back on', foods: ['beer', 'regular soda', 'sweetened fruit drinks'] },
    ],
    terms: terms('purines', 'uric acid'),
    why_it_helps: 'Purines turn into uric acid, and too much uric acid can make joints sore in some people.',
    helps_with: ['inflammation'],
    easy_start: 'Swap one organ-meat or shellfish meal for eggs, tofu, beans or chicken.',
    watch_out: 'If you have gout or kidney stones, or take medicine for uric acid, ask your doctor which foods fit your plan.',
  },

  'limit:processed-and-red-meat': {
    concept_id: 'processed-and-red-meat',
    in_plain_words: 'Eat bacon, hot dogs and deli meat less often, and choose beans, fish, chicken or turkey for more meals.',
    food_groups: [
      {
        label: 'Processed meats',
        foods: ['bacon', 'hot dogs', 'sausage', 'deli ham', 'salami', 'pepperoni', 'jerky', 'bologna'],
      },
      { label: 'Red meats', foods: ['beef steak', 'ground beef', 'burgers', 'pork chops', 'ribs', 'lamb'] },
      { label: 'Try instead', foods: ['chicken breast', 'turkey', 'fish', 'beans and lentils', 'eggs', 'tofu'] },
    ],
    terms: terms('processed meat', 'red meat', 'saturated fat'),
    why_it_helps:
      'Processed meat is often high in salt and saturated fat, and eating less of it and of red meat is common heart-healthy advice.',
    helps_with: ['heart'],
    easy_start: 'Swap bacon or deli meat in a sandwich for sliced chicken, egg or hummus.',
  },

  'limit:unhealthy-fats': {
    concept_id: 'unhealthy-fats',
    in_plain_words: 'Use less butter, coconut oil and fried or packaged foods, and cook with olive oil instead.',
    food_groups: [
      { label: 'Butter and solid fats', foods: ['butter', 'lard', 'shortening', 'coconut oil', 'ghee', 'heavy cream', 'stick margarine'] },
      { label: 'Fatty meats and cheese', foods: ['bacon', 'sausage', 'fatty beef', 'chicken skin', 'full-fat cheese'] },
      {
        label: 'Fried and packaged foods',
        foods: ['french fries', 'fried chicken', 'doughnuts', 'packaged cookies', 'frozen pastries', 'microwave popcorn'],
      },
      { label: 'Try instead', foods: ['olive oil', 'avocado', 'nuts', 'seeds', 'plain yogurt'] },
    ],
    terms: terms('saturated fat', 'trans fat', 'cholesterol'),
    why_it_helps:
      'Saturated fat and trans fat can raise cholesterol, so swapping in plant oils is a common heart-healthy step.',
    helps_with: ['heart'],
    easy_start: 'Cook with olive oil instead of butter, and pick nuts or avocado over fried snacks.',
  },

  'limit:iron-fortified-foods': {
    concept_id: 'iron-fortified-foods',
    in_plain_words: 'Do not go out of your way to eat foods with extra iron added unless a blood test shows you need more iron.',
    food_groups: [
      {
        label: 'Cereals and grains with iron added',
        foods: ['iron-fortified breakfast cereal', 'fortified instant oatmeal', 'enriched white bread', 'enriched pasta', 'enriched white rice'],
      },
      { label: 'Bars and shakes', foods: ['meal replacement shakes', 'protein bars', 'nutrition drinks'] },
    ],
    terms: terms('iron', 'fortified', 'enriched'),
    why_it_helps: 'Extra iron is not right for everyone, and some people store too much, so a blood test is the way to know.',
    helps_with: [],
    easy_start: 'Choose plain oats, and check the nutrition label for iron added.',
    watch_out: 'If you have been told your iron is high, ask your clinician which foods to skip.',
  },

  'limit:dairy-and-lactose': {
    concept_id: 'dairy-and-lactose',
    in_plain_words: 'Cut back on the milk foods that give you gas, bloating or an upset stomach, and keep the ones you digest well.',
    food_groups: [
      { label: 'Foods high in lactose', foods: ['cow\'s milk', 'ice cream', 'milkshakes', 'ricotta', 'cream cheese', 'evaporated milk', 'pudding'] },
      { label: 'Hidden dairy', foods: ['creamy soups', 'alfredo sauce', 'milk chocolate', 'lattes', 'whey protein powder'] },
      { label: 'Often easier to digest', foods: ['aged cheddar', 'Swiss cheese', 'parmesan', 'plain yogurt', 'kefir', 'lactose-free milk'] },
    ],
    terms: terms('lactose', 'calcium', 'fortified'),
    why_it_helps: 'Many adults digest lactose less well over time, so some dairy foods cause gas or bloating while others do not.',
    helps_with: ['gut'],
    easy_start: 'Try a smaller serving or a lactose-free version first, and notice which foods bother you.',
    watch_out:
      'A milk allergy is different from trouble digesting lactose. Dairy is also a main source of calcium, so if you cut back, choose fortified swaps or other calcium foods.',
  },
};

/** Every benefit area a guide may name. Used by tests and by the lens filter. */
export const FOOD_BENEFIT_AREAS: readonly FoodBenefitArea[] = [
  'blood-sugar', 'weight', 'heart', 'bones', 'gut', 'energy', 'inflammation', 'brain',
];

/**
 * The guide for a theme concept, or undefined for a concept without one. A "limit" concept is looked up
 * under `limit:<id>`; a "do" or "watch" concept under its plain id.
 */
export function getFoodGuide(conceptId: string, polarity: 'do' | 'limit' | 'watch' = 'do'): FoodGuideEntry | undefined {
  return FOOD_GUIDE[polarity === 'limit' ? `limit:${conceptId}` : conceptId];
}
