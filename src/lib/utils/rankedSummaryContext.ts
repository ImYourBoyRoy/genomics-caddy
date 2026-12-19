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
const MAX_EAT = 6;
const MAX_LIMIT = 5;
const MAX_FOODS = 6;

/** Heading the packer puts in front of the JSON block. */
export const RANKED_SUMMARY_BLOCK_HEADING = '[RANKED SUMMARY]';

/** Plain instructions for a model. Added to the system prompt only when a summary is supplied. */
export const RANKED_SUMMARY_MODEL_RULES: readonly string[] = [
  '- The ranked_summary block is this app\'s own ranking of what matters most in this report. Fixed, deterministic rules produced it, not a model. Treat its order as the authoritative ordering.',
  '- Do not re-rank it, add concerns to it, drop concerns from it, or raise or lower any confidence label. Do not turn a concern with needs_clinician true, or kind confirm-first, into a diagnosis.',
  '- Explain it in simple words for a reader with no medical background. Say what each technical word means. Start each answer with the action, then the reason.',
  '- Where a concern has applies_when (for example "only if you take X"), say clearly that it matters only in that case, and do not tell the person they have that risk. Where a concern says confirm first or needs_clinician, say the result has to be confirmed by a clinician or a lab test before anyone acts on it.',
  '- Food picks are general nutrition. Keep specificity "general" picks labelled as general healthy-eating habits, not predictions from DNA. Never describe a food as treating, curing or preventing a condition. Mention well-known food cautions (for example vitamin K foods with warfarin, nut and seed allergy, grapefruit with some medicines) as general cautions, not as DNA findings.',
  '- Use the marker findings below the summary only to answer follow-up questions and to show the basis for a concern (cite its source_finding_ids, link_id, rsID or gene). Do not give a diagnosis, a dose, or a medicine or supplement change. All safety rules above still apply.',
];

/** One block of text for the system prompt, with its own heading. */
export function rankedSummaryRulesBlock(): string {
  return `[RANKED SUMMARY RULES]\n${RANKED_SUMMARY_MODEL_RULES.join('\n')}`;
}

const AI_SUMMARY_NOTE = 'This ranking was produced by the app\'s deterministic rules, not by a model. Treat this order as authoritative: do not re-rank it, upgrade any confidence label, or give a diagnosis, dose or medicine change. Explain it in simple words.';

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

function cappedConcerns(summary: ReportSummary): SummaryConcern[] {
  return (summary.concerns ?? []).slice(0, MAX_CONCERNS);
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
  return {
    note: AI_SUMMARY_NOTE,
    concerns: cappedConcerns(summary).map((c) => ({
      rank: c.rank,
      headline: c.headline,
      kind: c.kind,
      why: c.why,
      what_to_do: c.what_to_do,
      applies_when: c.applies_when,
      confidence: c.confidence,
      evidence_label: c.evidence_label,
      needs_clinician: c.needs_clinician,
      genes: c.basis_genes,
      source_finding_ids: c.source_finding_ids,
      ranking_reason: c.ranking_reason,
    })),
    more_concerns_count: summary.more_concerns_count,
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

function personalConcern(concern: SummaryConcern, index: number): string[] {
  const confidence = `${CONFIDENCE_LABEL[concern.confidence] ?? concern.confidence}${concern.evidence_label ? ` (${line(concern.evidence_label)})` : ''}`;
  return [
    `${index + 1}. **${line(concern.headline)}**`,
    `   - Type: ${PERSONAL_KIND_LABEL[concern.kind] ?? concern.kind}`,
    `   - Why: ${line(concern.why)}`,
    `   - What to do: ${line(concern.what_to_do)}`,
    ...(concern.applies_when ? [`   - Applies to: ${line(concern.applies_when)}`] : []),
    `   - How sure: ${confidence}${concern.needs_clinician ? '. A clinician or lab test needs to confirm this first.' : ''}`,
  ];
}

function personalFood(pick: SummaryFoodPick): string {
  const foods = foodsOf(pick);
  return `- **${line(pick.name)}**${foods.length > 0 ? `: ${foods.join(', ')}` : ''}. ${line(pick.one_line)} (${specificityLabel(pick)}; ${CONFIDENCE_LABEL[pick.confidence] ?? pick.confidence} confidence)`;
}

/** Opening of the personal Markdown report. Empty string when there is nothing to say. */
export function renderPersonalSummaryMarkdown(summary: ReportSummary): string {
  const concerns = cappedConcerns(summary);
  const eat = cappedEat(summary);
  const limit = cappedLimit(summary);
  const narrative = (summary.narrative ?? []).map(line).filter(Boolean);
  if (concerns.length === 0 && eat.length === 0 && limit.length === 0 && narrative.length === 0) return '';

  const out: string[] = ['## Your summary'];
  if (narrative.length > 0) out.push('', narrative.join('\n\n'));

  if (concerns.length > 0) {
    out.push('', '### What matters most', '', ...concerns.flatMap((concern, index) => personalConcern(concern, index)));
    if (summary.more_concerns_count > 0) {
      out.push('', `${summary.more_concerns_count} more ${summary.more_concerns_count === 1 ? 'item is' : 'items are'} covered in the sections below.`);
    }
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
  return out.join('\n');
}

function aiConcern(concern: SummaryConcern): string[] {
  return [
    `${concern.rank}. ${line(concern.headline)}`,
    `   - kind: ${concern.kind}; confidence: ${concern.confidence}; evidence: ${line(concern.evidence_label)}; needs_clinician: ${concern.needs_clinician ? 'yes' : 'no'}`,
    `   - why: ${line(concern.why)}`,
    `   - what to do: ${line(concern.what_to_do)}`,
    ...(concern.applies_when ? [`   - applies when: ${line(concern.applies_when)}`] : []),
    `   - genes: ${(concern.basis_genes ?? []).join(', ') || 'none listed'}`,
    `   - source findings: ${(concern.source_finding_ids ?? []).join(', ') || 'none listed'}`,
    `   - ranking reason: ${line(concern.ranking_reason)}`,
  ];
}

function aiFood(pick: SummaryFoodPick): string {
  const foods = foodsOf(pick);
  return `- ${line(pick.name)}${foods.length > 0 ? `: ${foods.join(', ')}` : ''}. ${line(pick.one_line)} [${pick.specificity}; ${pick.confidence}]`;
}

/** The same ranked block, technical, for the AI Markdown report. Empty string when there is nothing to say. */
export function renderAiSummaryMarkdown(summary: ReportSummary): string {
  const concerns = cappedConcerns(summary);
  const eat = cappedEat(summary);
  const limit = cappedLimit(summary);
  if (concerns.length === 0 && eat.length === 0 && limit.length === 0) return '';

  const out: string[] = ['## Ranked summary', '', `> ${AI_SUMMARY_NOTE}`];
  if (concerns.length > 0) {
    out.push('', '### Ranked concerns', '', ...concerns.flatMap(aiConcern));
    if (summary.more_concerns_count > 0) out.push('', `${summary.more_concerns_count} more concern(s) exist beyond these and are covered by the findings below.`);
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
  const conditional = concerns.find((concern) => concern.applies_when && line(concern.applies_when));
  if (conditional?.applies_when) {
    questions.push({
      label: 'What does "only if" mean for me?',
      text: `What does "${quotedAppliesWhen(conditional.applies_when)}" mean for me? Explain when it applies and when it does not, and what I should confirm first.`,
    });
  }
  return questions;
}
