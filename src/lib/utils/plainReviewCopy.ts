// ./src/lib/utils/plainReviewCopy.ts
/*
Purpose: Plain-language display layer for the Report "Review first" list. It maps the engine's technical
direction labels and the action markers (Discuss / Lean in / Avoid) to short, grade 5-6 sentences that say
what the label means for the person. The technical label stays visible next to it; this only explains it.
Run: imported by ReviewFirstList.svelte; unit-tested by plainReviewCopy.test.ts.
Inputs: a direction label string from layperson.getSimpleDirectionLabel / the actionability engine, or an
action polarity from planActions.
Outputs: display strings only. Pure and deterministic; engine labels and other tests keep their own values.
Notes: Every sentence keeps its hedge ("in studies", "may"), never states a diagnosis, and never tells the
reader to change a medicine. An unknown label falls back to the original text, never to blank text and never
to an invented claim.
*/

import type { ActionPolarity } from './planActions';

export interface PlainDirectionCopy {
  /** One plain sentence (two short ones for medicines) saying what the label means for the person. */
  plain: string;
}

/** Stands in for the condition a higher/lower outcome label is about. */
const CONDITION_SLOT = '{condition}';
/** Used when the finding names no usable condition. */
const CONDITION_FALLBACK = 'the condition this marker is studied for';

/** Keys are lower-case direction labels exactly as the engine produces them. */
const PLAIN_DIRECTION: Record<string, string> = {
  'possible sensitivity signal':
    'In studies, this is linked to a stronger reaction to some medicines. Do not change a medicine because of this. Ask your doctor or pharmacist.',
  'lower-dose requirement tendency':
    'In studies, this is linked to needing a lower dose of warfarin. Only your doctor can set your dose.',
  'higher-dose requirement tendency':
    'In studies, this is linked to needing a higher dose of warfarin. Only your doctor can set your dose.',
  'lower outcome association in studies':
    `In studies, this is linked to a lower likelihood of ${CONDITION_SLOT}. It shifts the odds. It does not decide the outcome.`,
  'higher outcome association in studies':
    `In studies, this is linked to a higher likelihood of ${CONDITION_SLOT}. It shifts the odds. It does not decide the outcome.`,
  'reduced-function component':
    'One step in your body may work more slowly or less well because of this. Other genes and your health matter too.',
  'increased-function component':
    'One step in your body may work faster than usual because of this. Other genes and your health matter too.',
  'direction varies by context':
    'Studies do not agree on one direction. It may depend on the person or the situation.',
  'direction not established':
    'Studies have not shown which way this points yet. It is good to know, but it should not drive any decision.',
  'direction incomplete':
    'This one result is only part of the picture, so we cannot say yet which way it points.',
  'direction incomplete from these markers':
    'These results together are only part of the picture, so we cannot say yet which way they point.',
  'trait-associated':
    'This is linked to a trait that differs from person to person. It is for interest, not a health warning.',
  'mixed lower-/higher-dose components':
    'Some results point to a lower warfarin dose and some to a higher one, so they may cancel out. Only your doctor can set your dose.',
  'mixed reduced-/increased-function components':
    'Some results point to a slower step and some to a faster one, so they may balance out.',
};

/** Every direction label with a plain mapping (lower-case keys), for tests and review. */
export const PLAIN_DIRECTION_LABELS: readonly string[] = Object.freeze(Object.keys(PLAIN_DIRECTION));

function normalizeLabel(label: string): string {
  return String(label ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

const GENERIC_CONDITION = /^(?:n\/a|none|unknown|not specified|not assessed|other|general|research|trait)\b/i;
const KEEP_CASE = /^(?:crohn|alzheimer|parkinson|graves|hashimoto|huntington|gilbert|marfan|raynaud|addison|cushing|wilson|barrett|down|sj[oö]gren)/i;

/**
 * Turn a condition label into something that reads inside a sentence ("prostate cancer"), or null when the
 * label is missing, generic, or too long or technical to read well. Never invents a condition.
 */
export function plainConditionName(labels: readonly (string | undefined | null)[] | undefined): string | null {
  for (const raw of labels ?? []) {
    const text = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 60 || /[;:]/.test(text) || GENERIC_CONDITION.test(text)) continue;
    const keepCase = KEEP_CASE.test(text) || /[A-Z]/.test(text.slice(1)) || !/^[A-Z][a-z]/.test(text);
    return keepCase ? text : text.charAt(0).toLowerCase() + text.slice(1);
  }
  return null;
}

/**
 * Plain sentence for a direction label, or null when the label is unknown or blank so the caller can
 * fall back to the original text. A higher/lower outcome label names the condition when one is given.
 */
export function plainDirectionSentence(label: string, condition?: string | null): string | null {
  const template = PLAIN_DIRECTION[normalizeLabel(label)];
  if (template === undefined) return null;
  return template.replace(CONDITION_SLOT, condition?.trim() || CONDITION_FALLBACK);
}

/**
 * The plain sentence shown on a row. Known labels get the plain sentence; unknown labels fall back to the
 * original label so the row is never blank and no claim is invented.
 */
export function plainDirectionFor(label: string, condition?: string | null): PlainDirectionCopy {
  const plain = plainDirectionSentence(label, condition);
  if (plain) return { plain };
  const original = String(label ?? '').trim();
  return { plain: original || 'This DNA result is worth a closer look.' };
}

export interface HeadlineInput {
  plain_title?: string | null;
  gene?: string | null;
  direction_label?: string | null;
}

/** Enzyme genes whose "reduced / increased function" means slower / faster breakdown of medicines. */
const ENZYME_GENE = /^(?:CYP[0-9A-Z]+|NAT[12]|TPMT|NUDT15|DPYD|UGT[0-9A-Z]+)$/i;
const GENERIC_MEDICINE_TITLE = /^(?:medication processing|medicine processing|medication safety|medicines?)$/i;
const DIRECTION_PREFIX = /^(?:higher association in studies|lower association in studies|trait-associated|direction varies by context)$/i;
const DIRECTION_GAP_SUFFIX = /^(?:[\w-]+\s+){0,3}direction\s+(?:unresolved|not known|not assigned|not established|unclear|incomplete|varies|depends)\b.*$/i;
const REDUCED_ALLELE = /^(.+?)\s+(?:decreased|reduced|no|loss[- ]of)[- ]function allele(?:\s+component)?$/i;
const INCREASED_ALLELE = /^(.+?)\s+(?:increased|enhanced|gain[- ]of)[- ]function allele(?:\s+component)?$/i;

function sentenceStart(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function medicineProcessing(gene: string, speed: 'slower' | 'faster' | 'neutral'): string {
  const what = speed === 'neutral'
    ? 'how your body handles some medicines'
    : `${speed} breakdown of some medicines`;
  return gene ? `${gene} — ${what}` : sentenceStart(what);
}

/**
 * The bold headline of a row: the finding's own plain title, rewritten only where the engine title still
 * reads technical and the rewrite is deterministic (an allele component, a leading direction label, a
 * trailing "direction unresolved", a generic "Medication processing"). Anything else is returned unchanged,
 * so a headline is never blank and never claims more than the title did.
 */
export function plainHeadlineFor(input: HeadlineInput): string {
  const original = String(input.plain_title ?? '').trim();
  if (!original) return '';
  const gene = String(input.gene ?? '').trim();
  const enzyme = ENZYME_GENE.test(gene);

  const reduced = original.match(REDUCED_ALLELE);
  if (reduced) {
    return enzyme ? `${reduced[1]} — slower breakdown of some medicines` : `${reduced[1]} — a gene version that works less well`;
  }
  const increased = original.match(INCREASED_ALLELE);
  if (increased) {
    return enzyme ? `${increased[1]} — faster breakdown of some medicines` : `${increased[1]} — a gene version that works faster`;
  }

  const dash = original.indexOf(' — ');
  if (dash < 0) return original;
  const left = original.slice(0, dash).trim();
  const right = original.slice(dash + 3).trim();
  if (!left || !right) return original;

  if (DIRECTION_PREFIX.test(left)) return sentenceStart(right);

  const genericLeft = GENERIC_MEDICINE_TITLE.test(left);
  const geneOnlyLeft = Boolean(gene) && left.toLowerCase() === gene.toLowerCase() && enzyme;
  if (DIRECTION_GAP_SUFFIX.test(right)) {
    return genericLeft || geneOnlyLeft ? medicineProcessing(gene, 'neutral') : left;
  }
  if (/^reduced-function component$/i.test(right)) {
    return genericLeft ? medicineProcessing(gene, 'slower') : `${left} — slower processing in your body`;
  }
  if (/^increased-function component$/i.test(right)) {
    return genericLeft ? medicineProcessing(gene, 'faster') : `${left} — faster processing in your body`;
  }
  if (/^possible sensitivity signal$/i.test(right)) {
    return `${left} — a possible stronger reaction`;
  }
  return original;
}

const PLAIN_POLARITY: Record<ActionPolarity, string> = {
  discuss: 'Ask your doctor',
  do: 'Good habit to lean into',
  avoid: 'Best to avoid',
};

/** Plain marker text for an action line. Visible text, so it does not depend on colour. */
export function plainPolarityMark(polarity: ActionPolarity): string {
  return PLAIN_POLARITY[polarity] ?? 'Ask your doctor';
}

/**
 * Secondary "technical" line for a row: gene, variant and rsID stay visible, joined with a middle dot.
 * Empty and repeated parts are dropped so the line never reads "NAT2 · NAT2".
 */
export function technicalLine(parts: readonly (string | undefined | null)[]): string {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const part of parts) {
    const text = String(part ?? '').trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(text);
  }
  return kept.join(' · ');
}

export const SECOND_GROUP_TITLE = "Worth knowing, but we can't tell yet which way it points";
export const SECOND_GROUP_HINT =
  'These DNA results are real, but studies do not show yet if they help or hurt. They are here for your information, so nothing is hidden.';
export const REVIEW_FIRST_SUBTITLE =
  'The clearest signals in your DNA that are worth a closer look. Open a row to see why it matters and what to do next.';
