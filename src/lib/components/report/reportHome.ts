/*
Purpose: Plain wording and small helpers for the first screen of the Report tab (the hero, the "At a glance" list, the
three quick cards and the slim context line). Presentation only: every value is read from the existing ReportSummary
and the existing overview counts. Nothing here ranks, scores or rewrites a finding.
Inputs: ReportSummary pieces (concerns, food picks, medicine notes) and the overview counts.
Outputs: strings and small lists. No store access, no genotype values.
Notes: The display sentence is built from the REAL total (the ranked concerns shown plus `more_concerns_count`), never from
the cap of five alone: "We found 15 results worth knowing about. Start with these 5." Singular and plural are kept
correct, there is no "start with" split when everything found is shown, and a kind sentence covers nothing ranked. The one-line text on a glance row is the first sentence of the concern's own
`why` (never new claims). Jump targets are stable DOM ids so a link can open the summary chapter and scroll to them.
*/

import type { ReportSummary, SummaryConcern, SummaryConfidence, SummaryFoodPick } from '../../utils/reportSummary.types';
import { CONFIDENCE_GISTS, CONFIDENCE_LABELS, pluralize } from './summaryLabels';

/** DOM ids inside the "Details for each result" chapter that the first screen links to. */
export const SUMMARY_TARGET_IDS = {
  eat: 'summary-foods-eat',
  limit: 'summary-foods-limit',
  medicine: 'summary-medicine',
  nutrients: 'summary-nutrients',
} as const;

/** DOM id of the full card for one ranked concern (ranks are unique and 1-based). */
export function concernCardId(concern: Pick<SummaryConcern, 'rank'>): string {
  return `summary-concern-${concern.rank}`;
}

/**
 * The big sentence of the hero. `shown` is how many ranked concerns the hero lists (at most five); `more` is
 * `more_concerns_count`, the results found beyond them. The sentence counts everything found, so a cap of five is never
 * presented as the count: "We found 15 results worth knowing about. Start with these 5."
 */
export function heroHeadline(shown: number, more = 0): string {
  const listed = Math.max(0, Math.trunc(shown) || 0);
  const extra = Math.max(0, Math.trunc(more) || 0);
  const total = listed + extra;
  if (total <= 0) return 'Nothing stood out as a top priority.';
  const found = `We found ${total} ${pluralize(total, 'result', 'results')} worth knowing about.`;
  // Everything found is on the screen: no "start with" split.
  if (extra <= 0 || listed <= 0) return found;
  return `${found} ${listed === 1 ? 'Start with this one.' : `Start with these ${listed}.`}`;
}

/** The calm line under the hero sentence. Never a diagnosis, and kind when nothing was ranked. */
export function heroLead(count: number): string {
  if (count <= 0) {
    return 'That does not mean nothing is there. Everything we checked is still in the full report, and none of it is a diagnosis.';
  }
  return 'These are possibilities from your DNA, not diagnoses.';
}

/**
 * "How to read this": three short lines beside the headline on a wide screen (below the hero actions on a narrow one). They say
 * what a result is, what the evidence label means, and that none of it is a diagnosis. Fixed text: nothing here comes from the
 * person's data and nothing is a claim about them.
 */
export const HOW_TO_READ: readonly { term: string; text: string }[] = [
  {
    term: 'A result',
    text: 'is a pattern in your DNA that studies link to a health trait. It is a tendency, not a certainty.',
  },
  {
    term: 'Evidence',
    text: 'shows how well studies back a result: strong, moderate or early. It is not your own chance of getting something.',
  },
  {
    term: 'Not a diagnosis.',
    text: 'Your doctor or pharmacist can tell you what a result means for you.',
  },
];

const COUNT_WORDS: Record<number, string> = { 2: 'Both', 3: 'All three', 4: 'All four', 5: 'All five' };

/**
 * The evidence level every listed result shares, or null when they differ (or when there is only one result, where the
 * result's own pill is the clearer way to say it). When this returns a level the list shows ONE line and drops the pills.
 */
export function sharedConfidence(concerns: readonly Pick<SummaryConcern, 'confidence'>[]): SummaryConfidence | null {
  if (concerns.length < 2) return null;
  const first = concerns[0].confidence;
  return concerns.every((concern) => concern.confidence === first) ? first : null;
}

/** "All five rest on moderate evidence (several studies agree, not yet strong)." Null when the levels differ. */
export function sharedEvidenceLine(concerns: readonly Pick<SummaryConcern, 'confidence'>[]): string | null {
  const level = sharedConfidence(concerns);
  if (!level) return null;
  const who = COUNT_WORDS[concerns.length] ?? `All ${concerns.length}`;
  return `${who} rest on ${level} evidence (${CONFIDENCE_GISTS[level]}).`;
}

/** The first sentence of a text, cut at a word if it is very long. Keeps the reader on one short line. */
export function firstSentence(text: string, maxLength = 150): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const match = clean.match(/^.*?[.!?](?=\s|$)/);
  const sentence = match ? match[0] : clean;
  if (sentence.length <= maxLength) return sentence;
  const cut = sentence.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s]+$/, '')}…`;
}

/** The "Start here" callout: the first ranked concern and its concrete next step. Null when nothing was ranked. */
export function startHere(concerns: readonly SummaryConcern[]): { headline: string; todo: string } | null {
  const first = concerns[0];
  if (!first) return null;
  return { headline: first.headline, todo: first.what_to_do };
}

/**
 * A few everyday foods to show on a small card: one food from each pick in turn, so the card shows variety rather than
 * one pick's whole list. Duplicates (ignoring case) are dropped.
 */
export function foodExamples(picks: readonly SummaryFoodPick[], limit = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (let round = 0; out.length < limit; round += 1) {
    let added = false;
    for (const pick of picks) {
      const food = pick.foods[round]?.trim();
      if (!food) continue;
      added = true;
      const key = food.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(food);
      if (out.length >= limit) break;
    }
    if (!added) break;
  }
  return out;
}

/** One "go easy on" idea for the quick card: its name, a couple of everyday foods and the reason it is there. */
export interface LimitGroup {
  theme_id: string;
  name: string;
  foods: string[];
  reason: string;
}

/** "ALDH2", "ALDH2 and ADH1B", "A, B and C", "A, B, C and 2 more". */
function genesText(genes: readonly string[]): string {
  const clean = [...new Set(genes.map((gene) => String(gene ?? '').trim()).filter(Boolean))];
  if (clean.length <= 1) return clean.join('');
  const shown = clean.slice(0, 3);
  const rest = clean.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`;
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

/**
 * The "Go easy on" card, with WHY for each idea. The reason names the existing result it comes from (the genes already on the
 * food theme, with its evidence label), or says plainly that it is a general habit many results lean toward. The foods
 * themselves are general nutrition. `themes` is the plan's food themes, only to read their gene lists; a pick with no theme
 * falls back to the general-habit sentence for a general pick and to "your results" for a specific one.
 */
export function limitGroups(
  picks: readonly SummaryFoodPick[],
  themes: readonly { theme_id: string; basis_genes: readonly string[] }[] = [],
  limit = 3,
  foodsEach = 2,
): LimitGroup[] {
  const genesById = new Map(themes.map((theme) => [theme.theme_id, theme.basis_genes]));
  const groups: LimitGroup[] = [];
  for (const pick of picks) {
    if (groups.length >= limit) break;
    const foods: string[] = [];
    for (const raw of pick.foods) {
      const food = raw.trim();
      if (food && foods.length < foodsEach && !foods.some((known) => known.toLocaleLowerCase() === food.toLocaleLowerCase())) foods.push(food);
    }
    if (foods.length === 0) continue;
    const genes = genesText(genesById.get(pick.theme_id) ?? []);
    const evidence = CONFIDENCE_LABELS[pick.confidence];
    const reason =
      pick.specificity === 'specific'
        ? `${genes ? `From your results for ${genes}` : 'From a specific result of yours'}. ${evidence}.`
        : `A general habit that several of your results lean toward, not one specific result. ${evidence}.`;
    groups.push({ theme_id: pick.theme_id, name: pick.name, foods, reason });
  }
  return groups;
}

/** "3 medicine notes" / "1 medicine note". */
export function medicineCountText(count: number): string {
  return `${count} medicine ${pluralize(count, 'note', 'notes')}`;
}

/** What the medicine card says, in one calm line. Honest in both cases: it never claims a medicine is safe or unsafe. */
export function medicineCardLine(count: number): string {
  if (count <= 0) return 'No medicine notes came up. Still ask your doctor or pharmacist before you start a new medicine.';
  return 'Only matters if you take or are offered a medicine named in the list. Ask your doctor or pharmacist first.';
}

/** Where the "Foods to lean on" link goes: the eat list if there is one, else the go-easy-on list. */
export function foodTargetId(summary: Pick<ReportSummary, 'eat' | 'limit'>, side: 'eat' | 'limit'): string | null {
  if (side === 'eat') return summary.eat.length > 0 ? SUMMARY_TARGET_IDS.eat : null;
  return summary.limit.length > 0 ? SUMMARY_TARGET_IDS.limit : null;
}

/** Counts for the slim context line, with plain singular and plural words. */
export interface ContextCounts {
  priority: number;
  higherConcern: number;
  context: number;
  protective: number;
}

export function contextCountLabels(counts: ContextCounts): { key: 'priority' | 'higher_concern' | 'context' | 'protective'; text: string }[] {
  return [
    { key: 'priority', text: `${counts.priority.toLocaleString('en-US')} to review first` },
    { key: 'higher_concern', text: `${counts.higherConcern.toLocaleString('en-US')} worth a closer look` },
    {
      key: 'context',
      text: `${counts.context.toLocaleString('en-US')} background ${pluralize(counts.context, 'finding', 'findings')}`,
    },
    {
      key: 'protective',
      text: `${counts.protective.toLocaleString('en-US')} possible ${pluralize(counts.protective, 'positive', 'positives')}`,
    },
  ];
}

/** "800 of 1,332 markers checked", or a plain line when the report has no markers. */
export function coverageText(found: number, total: number): string {
  if (total <= 0) return 'No report markers available';
  return `${found.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} markers checked`;
}

/** Scroll smoothly unless the reader asked for less motion. */
export function scrollBehaviorForMotion(): ScrollBehavior {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'auto';
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
