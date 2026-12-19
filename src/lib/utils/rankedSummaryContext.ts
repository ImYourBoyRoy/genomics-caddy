// ./src/lib/utils/rankedSummaryContext.ts
/*
Purpose: Turn the ranked `ReportSummary` into the pieces Ask AI and the exports share, so the ranking is the
backbone of both and nobody has to paste a raw marker dump into a chatbot to learn what matters.

Contents:
- `RANKED_SUMMARY_MODEL_RULES`: the plain instructions that tell a model how to treat the ranking.
- `buildRankedSummaryPayload`: the compact JSON block for Ask AI (small; the packer never trims it).
- `renderPersonalSummaryMarkdown`: the "Your summary" opening of the personal Markdown report.
- `renderAiSummaryMarkdown`: the same ranked block, technical, for the AI Markdown report.
- `rankedSummaryStarterQuestions`: curated starter questions that use the ranking.

Medicine results arrive apart from the ranked five (`medicine_notes`, optional). They are listed on their own,
never ranked, never called a personal risk, and the model is told never to give a dose or change a medicine.
`signal_size` (optional) says how big the effect was in studies; it is shown in plain words and never as a chance.

Design rules (AGENTS.md applies in full):
- Presentation only. Nothing here ranks, re-scores or invents a finding; the order, labels and confidence
  come from the deterministic `ReportSummary`. No genotype value is read or written here (the contract
  carries none).
- The prompt wording lives here, not in `ai_prompt_policy.json`: that file is a marker-pack resource that is
  mirrored byte-for-byte into the app data folder, and the existing safety wording there stays in force.
- Input is trusted to be a `ReportSummary`, but every list is capped defensively so a bad caller cannot
  inflate a prompt.
*/

import type { ReportSummary, SummaryConcern, SummaryConcernKind, SummaryConfidence, SummaryFoodPick } from './reportSummary.types';

const MAX_CONCERNS = 5;
const MAX_MEDICINE_NOTES = 3;
const MAX_EAT = 6;
const MAX_LIMIT = 5;
const MAX_FOODS = 6;

/** Heading the packer puts in front of the JSON block. */
export const RANKED_SUMMARY_BLOCK_HEADING = '[RANKED SUMMARY]';

/** Plain instructions for a model. Added to the system prompt only when a summary is supplied. */
export const RANKED_SUMMARY_MODEL_RULES: readonly string[] = [
  '- The ranked_summary block is this app\'s own ranking of what matters most in this report. Fixed, deterministic rules produced it, not a model. Treat its order as the authoritative ordering.',
  '- Do not re-rank it, add concerns to it, drop concerns from it, or raise or lower any confidence label. Never turn any concern into a diagnosis.',
  '- Everything in this report is a probable or possible tendency read from consumer DNA. Nothing is guaranteed: no result means a person will, or will not, get a condition. Say this plainly, and say that every result is worth reviewing with a clinician.',
  '- Explain it in simple words for a reader with no medical background. Say what each technical word means. Start each answer with the action, then the reason.',
  '- Where a concern has applies_when (for example "only if you take X"), say clearly that it matters only in that case, and do not tell the person they have that risk. Where a concern has kind confirm-first or medicine, say the result has to be confirmed by a clinician or a lab test before anyone acts on it.',
  '- signal_size (larger, moderate or smaller) says how big the effect was in studies. It is not the chance that this person has a condition. Never turn it into a percentage or a probability, and never say a larger signal is a diagnosis.',
  '- medicine_notes are listed apart from the ranked concerns. They are not ranked risks and not personal risks: they matter only for a person who takes, or may be offered, that medicine. Do not rank them, do not call them a diagnosis, and never give a dose or tell anyone to start, stop or change a medicine. Say the result is probable, not certain, and worth reviewing with a doctor or pharmacist before any medicine decision.',
  '- Food picks are general nutrition. Keep specificity "general" picks labelled as general healthy-eating habits, not predictions from DNA. Never describe a food as treating, curing or preventing a condition. Mention well-known food cautions (for example vitamin K foods with warfarin, nut and seed allergy, grapefruit with some medicines) as general cautions, not as DNA findings.',
  '- Use the marker findings below the summary only to answer follow-up questions and to show the basis for a concern (cite its source_finding_ids, link_id, rsID or gene). Do not give a diagnosis, a dose, or a medicine or supplement change. All safety rules above still apply.',
];

/** One block of text for the system prompt, with its own heading. */
export function rankedSummaryRulesBlock(): string {
  return `[RANKED SUMMARY RULES]\n${RANKED_SUMMARY_MODEL_RULES.join('\n')}`;
}

const AI_SUMMARY_NOTE = 'This ranking was produced by the app\'s deterministic rules, not by a model. Treat this order as authoritative: do not re-rank it, upgrade any confidence label, or give a diagnosis, dose or medicine change. Everything here is probable or potential, nothing is guaranteed, and all of it is worth reviewing with a clinician. Explain it in simple words.';

const MEDICINE_NOTES_NOTE = 'These are not ranked risks and not personal risks. Each one matters only if the person takes, or may be offered, that medicine. Do not rank them or call them a diagnosis. Never give a dose or tell anyone to start, stop or change a medicine. Say the result is probable and worth reviewing with a doctor or pharmacist.';

const NOTHING_RANKED_NOTE = 'No concern was ranked for this report. Do not invent a ranking. Say that nothing stood out, that this does not mean nothing is there, and that every result in the full report is worth reviewing with a clinician.';

const CONFIDENCE_LABEL: Record<SummaryConfidence, string> = {
  strong: 'Strong',
  moderate: 'Moderate',
  early: 'Early',
};

const PERSONAL_KIND_LABEL: Record<SummaryConcernKind, string> = {
  'confirm-first': 'Confirm first',
  'personal-risk': 'Your DNA signal',
  medicine: 'Medicine check',
  habit: 'Everyday habit',
};

function line(text: string | undefined): string {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

/** Keep the first copy of each concern id, so a repeated concern never reaches a reader or a model twice. */
function uniqueById(list: SummaryConcern[]): SummaryConcern[] {
  const seen = new Set<string>();
  return list.filter((concern) => {
    const key = concern.concern_id || `${concern.kind}:${concern.headline}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function cappedConcerns(summary: ReportSummary): SummaryConcern[] {
  return uniqueById(summary.concerns ?? []).slice(0, MAX_CONCERNS);
}

/** Medicine notes, apart from the ranked list, never repeating a ranked concern. At most three. */
function cappedMedicineNotes(summary: ReportSummary): SummaryConcern[] {
  const ranked = new Set((summary.concerns ?? []).map((concern) => concern.concern_id));
  return uniqueById(summary.medicine_notes ?? []).filter((note) => !ranked.has(note.concern_id)).slice(0, MAX_MEDICINE_NOTES);
}

function cappedEat(summary: ReportSummary): SummaryFoodPick[] {
  return (summary.eat ?? []).slice(0, MAX_EAT);
}

function cappedLimit(summary: ReportSummary): SummaryFoodPick[] {
  return (summary.limit ?? []).slice(0, MAX_LIMIT);
}

function foodsOf(pick: SummaryFoodPick): string[] {
  return (pick.foods ?? []).slice(0, MAX_FOODS);
}

/** Compact JSON for Ask AI. Small by construction: at most 5 concerns and 11 food picks. */
export function buildRankedSummaryPayload(summary: ReportSummary): Record<string, unknown> {
  const pick = (p: SummaryFoodPick) => ({
    name: p.name,
    foods: foodsOf(p),
    one_line: p.one_line,
    specificity: p.specificity,
    confidence: p.confidence,
  });
  const fields = (c: SummaryConcern) => ({
    headline: c.headline,
    kind: c.kind,
    why: c.why,
    what_to_do: c.what_to_do,
    applies_when: c.applies_when,
    confidence: c.confidence,
    evidence_label: c.evidence_label,
    needs_clinician: c.needs_clinician,
    signal_size: c.signal_size,
    genes: c.basis_genes,
    source_finding_ids: c.source_finding_ids,
  });
  const concern = (c: SummaryConcern) => ({ rank: c.rank, ...fields(c), ranking_reason: c.ranking_reason });
  const medicineNotes = cappedMedicineNotes(summary);
  const ranked = cappedConcerns(summary);
  return {
    note: AI_SUMMARY_NOTE,
    ...(ranked.length === 0 && medicineNotes.length === 0 ? { nothing_ranked: NOTHING_RANKED_NOTE } : {}),
    concerns: ranked.map(concern),
    more_concerns_count: summary.more_concerns_count,
    // A medicine note carries no rank and no ranking reason: it is not part of the ranking.
    ...(medicineNotes.length > 0
      ? { medicine_notes_note: MEDICINE_NOTES_NOTE, medicine_notes: medicineNotes.map(fields) }
      : {}),
    eat: cappedEat(summary).map(pick),
    limit: cappedLimit(summary).map(pick),
    lenses: (summary.lenses ?? []).map((lens) => ({ label: lens.label, blurb: lens.blurb })),
    disclaimer: summary.disclaimer,
  };
}

/** The exact text block the consultation packer sends first. */
export function buildRankedSummaryBlock(summary: ReportSummary): string {
  return `${RANKED_SUMMARY_BLOCK_HEADING}\n${JSON.stringify(buildRankedSummaryPayload(summary))}`;
}

function pickNamesFor(summary: ReportSummary, themeIds: string[]): string[] {
  const byId = new Map([...cappedEat(summary), ...cappedLimit(summary)].map((pick) => [pick.theme_id, pick.name]));
  return themeIds.map((id) => byId.get(id)).filter((name): name is string => Boolean(name));
}

function specificityLabel(pick: SummaryFoodPick): string {
  return pick.specificity === 'specific' ? 'specific to your DNA' : 'general healthy-eating habit';
}

const SIGNAL_SIZE_PLAIN: Record<NonNullable<SummaryConcern['signal_size']>, string> = {
  larger: 'Larger. Studies saw a bigger effect for this kind of result.',
  moderate: 'Medium. Studies saw a medium-sized effect for this kind of result.',
  smaller: 'Smaller. Studies saw a small effect for this kind of result.',
};

/** Confirm-first and medicine concerns get the firm "confirm it first" line; every other concern a calm review line. */
function needsConfirmationFirst(concern: SummaryConcern): boolean {
  return concern.kind === 'confirm-first' || concern.kind === 'medicine';
}

function howSure(concern: SummaryConcern): string {
  const label = line(concern.evidence_label);
  const level = CONFIDENCE_LABEL[concern.confidence] ?? concern.confidence;
  // "Moderate evidence" already says "Moderate": do not print "Moderate (Moderate evidence)".
  const confidence = !label ? level : label.toLowerCase().startsWith(String(level).toLowerCase()) ? label : `${level} (${label})`;
  const review = needsConfirmationFirst(concern)
    ? '. A clinician or lab test needs to confirm this first.'
    : concern.needs_clinician
      ? '. Not certain. Worth reviewing with your doctor.'
      : '';
  return `${confidence}${review}`;
}

function personalConcern(concern: SummaryConcern, index: number | null): string[] {
  const lead = index === null ? `- **${line(concern.headline)}**` : `${index + 1}. **${line(concern.headline)}**`;
  return [
    lead,
    ...(index === null ? [] : [`   - Type: ${PERSONAL_KIND_LABEL[concern.kind] ?? concern.kind}`]),
    `   - Why: ${line(concern.why)}`,
    `   - What to do: ${line(concern.what_to_do)}`,
    ...(concern.applies_when ? [`   - Applies to: ${line(concern.applies_when)}`] : []),
    ...(concern.kind !== 'medicine' && concern.signal_size && SIGNAL_SIZE_PLAIN[concern.signal_size] ? [`   - Signal size: ${SIGNAL_SIZE_PLAIN[concern.signal_size]}`] : []),
    `   - How sure: ${howSure(concern)}`,
  ];
}

function personalFood(pick: SummaryFoodPick): string {
  const foods = foodsOf(pick);
  return `- **${line(pick.name)}**${foods.length > 0 ? `: ${foods.join(', ')}` : ''}. ${line(pick.one_line)} (${specificityLabel(pick)}; ${CONFIDENCE_LABEL[pick.confidence] ?? pick.confidence} confidence)`;
}

/** Shown when the summary was built but holds nothing to rank, so a reader is not left wondering. */
const PERSONAL_NOTHING_RANKED = 'No single result stood out enough to rank at the top. That does not mean there is nothing to see: every result in this report is a probable or possible tendency, not a certainty, and the sections below are worth reviewing with your doctor.';

/**
 * Opening of the personal Markdown report. Empty string only when there is no summary content AND no
 * disclaimer; a summary that ranked nothing still says so in plain words.
 */
export function renderPersonalSummaryMarkdown(summary: ReportSummary): string {
  const concerns = cappedConcerns(summary);
  const medicine = cappedMedicineNotes(summary);
  const eat = cappedEat(summary);
  const limit = cappedLimit(summary);
  const narrative = (summary.narrative ?? []).map(line).filter(Boolean);
  const nothing = concerns.length === 0 && medicine.length === 0 && eat.length === 0 && limit.length === 0 && narrative.length === 0;

  const out: string[] = ['## Your summary'];
  if (narrative.length > 0) out.push('', narrative.join('\n\n'));
  else if (nothing) out.push('', PERSONAL_NOTHING_RANKED);

  if (concerns.length > 0) {
    out.push('', '### What matters most', '', ...concerns.flatMap((concern, index) => personalConcern(concern, index)));
    if (summary.more_concerns_count > 0) {
      out.push('', `${summary.more_concerns_count} more ${summary.more_concerns_count === 1 ? 'item is' : 'items are'} covered in the sections below.`);
    }
  }
  if (medicine.length > 0) {
    out.push(
      '',
      '### Before you take a medicine',
      '',
      'These are not risks you have. Each one matters only if you take, or are offered, the medicine named. Tell your doctor or pharmacist before any medicine decision, and do not change a medicine on your own.',
      '',
      ...medicine.flatMap((note) => personalConcern(note, null)),
    );
  }
  if (eat.length > 0) out.push('', '### Foods to eat more of', '', ...eat.map(personalFood));
  if (limit.length > 0) out.push('', '### Foods to go easy on', '', ...limit.map(personalFood));
  const lenses = summary.lenses ?? [];
  if (lenses.length > 0) {
    out.push('', '### Goals these habits can help with', '');
    for (const lens of lenses) {
      const names = pickNamesFor(summary, lens.theme_ids ?? []);
      out.push(`- **${line(lens.label)}**: ${line(lens.blurb)}${names.length > 0 ? ` Related: ${names.join('; ')}.` : ''}`);
    }
  }
  if (summary.disclaimer) out.push('', `> ${line(summary.disclaimer)}`);
  else if (nothing) return '';
  return out.join('\n');
}

function aiConcern(concern: SummaryConcern, ranked: boolean): string[] {
  return [
    ranked ? `${concern.rank}. ${line(concern.headline)}` : `- ${line(concern.headline)}`,
    `   - kind: ${concern.kind}; confidence: ${concern.confidence}; evidence: ${line(concern.evidence_label)}; needs_clinician: ${concern.needs_clinician ? 'yes' : 'no'}${concern.signal_size ? `; signal_size: ${concern.signal_size}` : ''}`,
    `   - why: ${line(concern.why)}`,
    `   - what to do: ${line(concern.what_to_do)}`,
    ...(concern.applies_when ? [`   - applies when: ${line(concern.applies_when)}`] : []),
    `   - genes: ${(concern.basis_genes ?? []).join(', ') || 'none listed'}`,
    `   - source findings: ${(concern.source_finding_ids ?? []).join(', ') || 'none listed'}`,
    ...(ranked ? [`   - ranking reason: ${line(concern.ranking_reason)}`] : []),
  ];
}

function aiFood(pick: SummaryFoodPick): string {
  const foods = foodsOf(pick);
  return `- ${line(pick.name)}${foods.length > 0 ? `: ${foods.join(', ')}` : ''}. ${line(pick.one_line)} [${pick.specificity}; ${pick.confidence}]`;
}

/** The same ranked block, technical, for the AI Markdown report. Empty string when there is no summary content. */
export function renderAiSummaryMarkdown(summary: ReportSummary): string {
  const concerns = cappedConcerns(summary);
  const medicine = cappedMedicineNotes(summary);
  const eat = cappedEat(summary);
  const limit = cappedLimit(summary);
  if (concerns.length === 0 && medicine.length === 0 && eat.length === 0 && limit.length === 0 && !summary.disclaimer) return '';

  const out: string[] = ['## Ranked summary', '', `> ${AI_SUMMARY_NOTE}`];
  if (concerns.length === 0 && medicine.length === 0) out.push('', `> ${NOTHING_RANKED_NOTE}`);
  if (concerns.length > 0) {
    out.push('', '### Ranked concerns', '', ...concerns.flatMap((concern) => aiConcern(concern, true)));
    if (summary.more_concerns_count > 0) out.push('', `${summary.more_concerns_count} more concern(s) exist beyond these and are covered by the findings below.`);
  }
  if (medicine.length > 0) {
    out.push('', '### Medicine notes (not ranked)', '', `> ${MEDICINE_NOTES_NOTE}`, '', ...medicine.flatMap((note) => aiConcern(note, false)));
  }
  if (eat.length > 0) out.push('', '### Eat (general nutrition)', '', ...eat.map(aiFood));
  if (limit.length > 0) out.push('', '### Limit (general nutrition)', '', ...limit.map(aiFood));
  const lenses = summary.lenses ?? [];
  if (lenses.length > 0) {
    out.push('', '### Lenses', '');
    for (const lens of lenses) out.push(`- ${line(lens.label)}: ${line(lens.blurb)}`);
  }
  if (summary.disclaimer) out.push('', `> ${line(summary.disclaimer)}`);
  return out.join('\n');
}

export interface RankedSummaryQuestion {
  label: string;
  text: string;
}

const MAX_APPLIES_CHARS = 90;

function quotedAppliesWhen(text: string): string {
  const trimmed = line(text).replace(/[.!\s]+$/, '');
  const lowered = trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
  return lowered.length > MAX_APPLIES_CHARS ? `${lowered.slice(0, MAX_APPLIES_CHARS - 1).trimEnd()}…` : lowered;
}

/** Curated starter questions that lean on the ranked summary. Empty when there is no summary. */
export function rankedSummaryStarterQuestions(summary?: ReportSummary | null): RankedSummaryQuestion[] {
  if (!summary) return [];
  const questions: RankedSummaryQuestion[] = [];
  const concerns = cappedConcerns(summary);
  if (concerns.length > 0) {
    questions.push({
      label: 'My top concerns, in simple words',
      text: 'Explain my top concerns in simple words, in the order the ranked summary lists them. For each one, say what to do first and why.',
    });
  }
  if (cappedEat(summary).length > 0 || cappedLimit(summary).length > 0) {
    questions.push({
      label: 'What should I eat and avoid?',
      text: 'What should I eat and avoid? Use the foods in the ranked summary, say which ones are general healthy habits and which are specific to my results, and explain any word I might not know.',
    });
  }
  // Medicine notes have their own question below, so "only if" here is for the ranked concerns.
  const conditional = concerns.find((concern) => concern.applies_when && line(concern.applies_when));
  if (conditional?.applies_when) {
    questions.push({
      label: 'What does "only if" mean for me?',
      text: `What does "${quotedAppliesWhen(conditional.applies_when)}" mean for me? Explain when it applies and when it does not, and what I should confirm first.`,
    });
  }
  if (cappedMedicineNotes(summary).length > 0) {
    questions.push({
      label: 'Which results matter if I take a medicine?',
      text: 'Which of my results matter if I take, or am offered, a medicine? Use the medicine notes in the ranked summary, explain each one in simple words, and tell me what to ask my doctor or pharmacist. Do not give a dose or tell me to change a medicine.',
    });
  }
  return questions;
}
