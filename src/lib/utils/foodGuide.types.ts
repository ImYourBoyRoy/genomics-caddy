// ./src/lib/utils/foodGuide.types.ts
/*
Module Docstring:
Contract for the plain food guide attached to recommendation themes.

Problem this solves: a theme headline such as "Eat more fiber-rich plant foods" assumes the reader
knows what fiber-rich means. A non-advanced reader needs everyday foods they can picture and buy
("chia seeds, flax seeds, lentils, oats, spinach"), a one-line meaning of each technical word, and a
plain reason the habit helps. The guide is authored data in foodGuide.ts, keyed by theme concept id.

Honesty rules (AGENTS.md): the guide is GENERAL NUTRITION, not a DNA result. The DNA basis stays on the
theme; the guide never states a dose, a diagnosis or a treatment claim, and it never says a food will
prevent or cure anything. `helps_with` describes what mainstream nutrition guidance says the habit
supports; the card labels it "General nutrition" so it is never read as a prediction from the person's DNA.

Types only. No runtime code.
*/

/** What mainstream nutrition guidance says the habit supports. Shown as "General nutrition", never as a DNA prediction. */
export type FoodBenefitArea = 'blood-sugar' | 'weight' | 'heart' | 'bones' | 'gut' | 'energy' | 'inflammation' | 'brain';

/** One everyday food a reader can picture, grouped so a long list stays scannable. */
export interface FoodGuideGroup {
  /** Plain group name. Example: "Leafy greens". */
  label: string;
  /** Everyday foods in the group, most common first. Example: ["spinach", "kale", "romaine", "collard greens"]. */
  foods: string[];
}

/** A technical word explained in one plain sentence. */
export interface FoodGuideTerm {
  term: string;
  /** Grade 5 to 8 sentence. Example: "Fiber is the part of plants your body does not digest. It keeps you full and helps steady blood sugar." */
  plain: string;
}

export interface FoodGuideEntry {
  /** Same id as the ThemeConcept id this entry explains. */
  concept_id: string;
  /** One sentence: what this habit means in daily eating, with no technical words. */
  in_plain_words: string;
  /** Everyday foods, grouped. At most 4 groups and 8 foods per group. */
  food_groups: FoodGuideGroup[];
  /** Technical words used in the theme copy, each explained once. */
  terms: FoodGuideTerm[];
  /** Why mainstream nutrition guidance likes this habit. One plain sentence, no dose, no cure claim. */
  why_it_helps: string;
  helps_with: FoodBenefitArea[];
  /** Optional easy first step. Example: "Add a spoonful of chia seeds to oatmeal or yogurt." */
  easy_start?: string;
  /** Optional caution that belongs with the habit (for example vitamin K and blood thinners, nuts and allergy). */
  watch_out?: string;
}
