// ./src/lib/utils/reportSummaryNarrative.ts
/*
Module Docstring:
Purpose: the short plain story under "Your summary", written from fixed templates over the ranked result.
Run: called by buildReportSummary (reportSummary.ts). Unit-tested by reportSummary.test.ts.
Inputs: the ranked concerns, the food picks, the lenses and the medicine names behind medicine concerns.
Outputs: 3 to 5 short paragraphs (strings). Pure and deterministic. No AI model, no genotype values.
Paragraphs: (a) what stands out and how sure we are, (b) what to do first, (c) food in one breath (only when
there are picks), (d) what is only "if you take X" or "confirm first" (only when there are such concerns),
(e) a closing honesty line. An empty result gets three paragraphs (nothing stood out, review the full
report, the closing line), or four when there are food picks to mention.
Copy rules: grade 5 to 8, sentences under about 28 words, hedged, never a diagnosis.
*/

import type { SummaryConcern, SummaryFoodPick, SummaryLens } from './reportSummary.types';

export interface NarrativeInput {
  concerns: readonly SummaryConcern[];
  eat: readonly SummaryFoodPick[];
  limit: readonly SummaryFoodPick[];
  lenses: readonly SummaryLens[];
  more_concerns_count: number;
  /** Plain names of the medicines behind medicine concerns, for example "warfarin" or "a statin". */
  medicine_names: readonly string[];
  /** Qualifying medicine concerns in the whole report (shown or not). Optional: counted from the shown concerns when absent. */
  medicine_qualifying_count?: number;
  /** Qualifying concerns that are not medicine in the whole report. */
  other_qualifying_count?: number;
}

const MAX_EAT_FOODS = 4;
const MAX_LIMIT_FOODS = 3;
const FOODS_PER_PICK = 2;
/** Fewer than this many non-medicine concerns, with more medicine ones, reads as "mostly medicines". */
const MOSTLY_MEDICINE_BELOW = 3;
/** Fewer concerns than this reads as "few results stand out". */
const FEW_CONCERNS_BELOW = 3;

export const NARRATIVE_CLOSING =
  'DNA shows tendencies, not certainty. These steps come from fixed rules over the evidence in your report, and no AI model picked them. Use this as a list of questions for your doctor.';

export const NARRATIVE_EMPTY: readonly string[] = [
  'Nothing in your results stood out as a top concern.',
  'A short list does not mean there is nothing to see. Open the full report to review every result.',
  NARRATIVE_CLOSING,
];

/** "a, b and c". */
export function joinPlain(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function withoutEndPunctuation(text: string): string {
  return text.replace(/[\s.!?]+$/, '');
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

function standsOut(input: NarrativeInput): string {
  const { concerns, more_concerns_count: more } = input;
  const top = concerns[0];
  const count = concerns.length;
  const few = count < FEW_CONCERNS_BELOW;
  const opening = `${few ? 'Only ' : ''}${count} ${plural(count, 'result stands', 'results stand')} out in your DNA.`;
  const head = `The top one is "${withoutEndPunctuation(top.headline)}".`;
  const sureness: Record<SummaryConcern['kind'], string> = {
    'confirm-first': 'It needs a check with a clinician first.',
    'personal-risk': `The evidence for it is ${top.confidence}, and it is not a diagnosis.`,
    medicine: 'It only matters if you take or are offered that medicine.',
    habit: `The evidence for it is ${top.confidence}, and it is a nudge, not a warning.`,
  };
  const rest = more > 0 ? ` ${more} more ${plural(more, 'is', 'are')} in the full report.` : '';
  const fewNote = few ? ' Few results stand out, and the full report has more to review.' : '';
  return `${opening} ${head} ${sureness[top.kind]}${rest}${fewNote}`;
}

function whatToDoFirst(input: NarrativeInput): string {
  const first = input.concerns.find((concern) => concern.kind !== 'medicine');
  if (!first) {
    return 'Most of your higher-priority results are about medicines, so nothing needs action today unless you take or are offered one of them.';
  }
  return `Start with number ${first.rank}. ${first.what_to_do}`;
}

/** "Brown rice" reads as "brown rice" inside a sentence; an acronym such as "DASH diet" is left alone. */
function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function foodsFrom(picks: readonly SummaryFoodPick[], most: number): string[] {
  const foods: string[] = [];
  const seen = new Set<string>();
  for (const pick of picks) {
    for (const food of pick.foods.slice(0, FOODS_PER_PICK)) {
      const key = food.toLowerCase();
      if (seen.has(key) || foods.length >= most) continue;
      seen.add(key);
      foods.push(lowerFirst(food));
    }
  }
  return foods;
}

function foodInOneBreath(input: NarrativeInput): string | null {
  const eatFoods = foodsFrom(input.eat, MAX_EAT_FOODS);
  const limitFoods = foodsFrom(input.limit, MAX_LIMIT_FOODS);
  if (eatFoods.length === 0 && limitFoods.length === 0) return null;
  const parts: string[] = [];
  if (eatFoods.length > 0) parts.push(`For food, good picks to start with are ${joinPlain(eatFoods)}.`);
  if (limitFoods.length > 0) parts.push(`Go easier on ${joinPlain(limitFoods)}.`);
  if (input.lenses.some((lens) => lens.lens_id === 'blood-sugar-weight')) {
    parts.push('Many people who watch their blood sugar or weight find these habits useful.');
  }
  parts.push('This is general nutrition, not a DNA diagnosis.');
  return parts.join(' ');
}

function onlyIfOrConfirm(input: NarrativeInput): string | null {
  const confirm = input.concerns.filter((concern) => concern.kind === 'confirm-first').length;
  const names = [...new Set(input.medicine_names)];
  const parts: string[] = [];
  if (confirm > 0) {
    parts.push(
      `${plural(confirm, 'One result needs', `${confirm} results need`)} a check with a doctor or lab before anyone acts on ${plural(confirm, 'it', 'them')}. ${plural(confirm, 'It is', 'They are')} not ${plural(confirm, 'a diagnosis', 'diagnoses')}.`,
    );
  }
  if (names.length > 0) {
    const medicineCount = input.medicine_qualifying_count ?? input.concerns.filter((concern) => concern.kind === 'medicine').length;
    const otherCount = input.other_qualifying_count ?? input.concerns.length - medicineCount;
    // Say plainly when the higher-priority list is mostly medicines.
    // (The "what to do first" paragraph already says it when no other concern is shown.)
    const saidAlready = !input.concerns.some((concern) => concern.kind !== 'medicine');
    if (!saidAlready && otherCount < MOSTLY_MEDICINE_BELOW && medicineCount > otherCount) {
      parts.push('Most of your higher-priority results are about medicines.');
    }
    parts.push(`Some results only matter if you take or are offered ${joinPlain(names)}. If that happens, show them to your doctor or pharmacist. Do not start, stop or change a medicine on your own.`);
  }
  return parts.length > 0 ? parts.join(' ') : null;
}

/** Build the 3 to 5 paragraph story. Every string comes from a fixed template plus the ranked result. */
export function buildSummaryNarrative(input: NarrativeInput): string[] {
  if (input.concerns.length === 0) {
    const food = foodInOneBreath(input);
    const [stoodOut, reviewAll, closing] = NARRATIVE_EMPTY;
    return food ? [stoodOut, reviewAll, food, closing] : [...NARRATIVE_EMPTY];
  }
  const paragraphs = [standsOut(input), whatToDoFirst(input)];
  const food = foodInOneBreath(input);
  if (food) paragraphs.push(food);
  const only = onlyIfOrConfirm(input);
  if (only) paragraphs.push(only);
  paragraphs.push(NARRATIVE_CLOSING);
  return paragraphs;
}
