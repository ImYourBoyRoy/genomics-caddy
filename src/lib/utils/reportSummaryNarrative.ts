// ./src/lib/utils/reportSummaryNarrative.ts
/*
Module Docstring:
Purpose: the short plain story under "Your summary", written from fixed templates over the ranked result.
Run: called by buildReportSummary (reportSummary.ts). Unit-tested by reportSummary.test.ts.
Inputs: the ranked concerns, the food picks, the lenses and the names of the medicines in the separate medicine list.
Outputs: 3 to 5 short paragraphs (strings). Pure and deterministic. No AI model, no genotype values.
Paragraphs: (a) what stands out and how sure we are, (b) what to do first, (c) food in one breath (only when
there are picks), (d) what is "confirm first" and, in one sentence, the separate medicine list (only when there
are such results), (e) a closing line that says once that these are probable or potential tendencies, that
nothing is guaranteed and that every result is worth reviewing with a doctor. An empty ranked list gets the
"nothing stood out" paragraph, the review-all line, optional food and medicine paragraphs, and the closing line.
Copy rules: grade 5 to 8, sentences under about 28 words, hedged, never a diagnosis. Each idea is said once:
"points the same way" appears only here (never on a card), "not a diagnosis" is not repeated in the food
paragraph, and the medicine paragraph says to tell the doctor or pharmacist before any medicine decision.
*/

import type { SummaryConcern, SummaryFoodPick, SummaryLens } from './reportSummary.types';

export interface NarrativeInput {
  concerns: readonly SummaryConcern[];
  eat: readonly SummaryFoodPick[];
  limit: readonly SummaryFoodPick[];
  lenses: readonly SummaryLens[];
  more_concerns_count: number;
  /** Plain names of the medicines in the medicine list, for example "warfarin" or "a statin". */
  medicine_names: readonly string[];
  /** Medicine results in the whole report (listed or not). Optional: the number of names when absent. */
  medicine_qualifying_count?: number;
}

const MAX_EAT_FOODS = 4;
const MAX_LIMIT_FOODS = 3;
const FOODS_PER_PICK = 2;
/** Fewer concerns than this reads as "few results stand out". */
const FEW_CONCERNS_BELOW = 3;

export const NARRATIVE_CLOSING =
  'These are probable or potential tendencies, and nothing here is guaranteed. Every result is worth reviewing with your doctor. These steps come from fixed rules over the evidence in your report, and no AI model picked them.';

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
  // Said once here, never on each card: some results rest on more than one DNA spot that points the same way.
  const spots = concerns.some((concern) => concern.basis_marker_count > 1) ? ' Some of them rest on more than one DNA spot that points the same way.' : '';
  return `${opening} ${head} ${sureness[top.kind]}${spots}${rest}${fewNote}`;
}

function whatToDoFirst(input: NarrativeInput): string {
  const first = input.concerns[0];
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
  parts.push('This is general nutrition, not medical advice.');
  return parts.join(' ');
}

function confirmParagraph(input: NarrativeInput): string | null {
  const confirm = input.concerns.filter((concern) => concern.kind === 'confirm-first').length;
  if (confirm === 0) return null;
  return `${plural(confirm, 'One result needs', `${confirm} results need`)} a check with a doctor or lab before anyone acts on ${plural(confirm, 'it', 'them')}. ${plural(confirm, 'It is', 'They are')} not ${plural(confirm, 'a diagnosis', 'diagnoses')}.`;
}

/** One sentence on the separate medicine list, then the shared medicine-safety lines (said once here, not on each note). */
function medicineParagraph(input: NarrativeInput): string | null {
  const names = [...new Set(input.medicine_names)];
  if (names.length === 0) return null;
  const total = input.medicine_qualifying_count ?? names.length;
  const more = total > names.length ? ` ${total - names.length} more ${plural(total - names.length, 'medicine result is', 'medicine results are')} in the full report.` : '';
  return `Some results only matter if you take or are offered ${joinPlain(names)}. They are kept in their own "Before you take a medicine" list. If one of them applies to you, tell your doctor or pharmacist before any medicine decision. Do not start, stop or change a medicine on your own.${more}`;
}

function onlyIfOrConfirm(input: NarrativeInput): string | null {
  const parts = [confirmParagraph(input), medicineParagraph(input)].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' ') : null;
}

/** Build the 3 to 5 paragraph story. Every string comes from a fixed template plus the ranked result. */
export function buildSummaryNarrative(input: NarrativeInput): string[] {
  if (input.concerns.length === 0) {
    const [stoodOut, reviewAll, closing] = NARRATIVE_EMPTY;
    return [stoodOut, reviewAll, foodInOneBreath(input), medicineParagraph(input), closing]
      .filter((paragraph): paragraph is string => paragraph !== null);
  }
  const paragraphs = [standsOut(input), whatToDoFirst(input)];
  const food = foodInOneBreath(input);
  if (food) paragraphs.push(food);
  const only = onlyIfOrConfirm(input);
  if (only) paragraphs.push(only);
  paragraphs.push(NARRATIVE_CLOSING);
  return paragraphs;
}
