/*
Purpose: Plain wording and small helpers for the first screen of the Report tab (the hero, the "At a glance" list, the
three quick cards and the slim context line). Presentation only: every value is read from the existing ReportSummary
and the existing overview counts. Nothing here ranks, scores or rewrites a finding.
Inputs: ReportSummary pieces (concerns, food picks, medicine notes) and the overview counts.
Outputs: strings and small lists. No store access, no genotype values.
Notes: The display sentence is built from the count of ranked concerns, with singular and plural kept correct and a
kind sentence when nothing was ranked. The one-line text on a glance row is the first sentence of the concern's own
`why` (never new claims). Jump targets are stable DOM ids so a link can open the summary chapter and scroll to them.
*/

import type { ReportSummary, SummaryConcern, SummaryFoodPick } from '../../utils/reportSummary.types';
import { pluralize } from './summaryLabels';

/** DOM ids inside the "Details for each result" chapter that the first screen links to. */
export const SUMMARY_TARGET_IDS = {
  eat: 'summary-foods-eat',
  limit: 'summary-foods-limit',
  medicine: 'summary-medicine',
} as const;

/** DOM id of the full card for one ranked concern (ranks are unique and 1-based). */
export function concernCardId(concern: Pick<SummaryConcern, 'rank'>): string {
  return `summary-concern-${concern.rank}`;
}

/** The big sentence of the hero. "5 things are worth talking to your doctor about." */
export function heroHeadline(count: number): string {
  if (count <= 0) return 'Nothing stood out as a top priority.';
  return `${count} ${pluralize(count, 'thing is', 'things are')} worth talking to your doctor about.`;
}

/** The calm line under the hero sentence. Never a diagnosis, and kind when nothing was ranked. */
export function heroLead(count: number): string {
  if (count <= 0) {
    return 'That does not mean nothing is there. Everything we checked is still in the full report, and none of it is a diagnosis.';
  }
  return 'These are possibilities from your DNA, not diagnoses.';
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
