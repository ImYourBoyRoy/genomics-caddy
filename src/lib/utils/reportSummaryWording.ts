// ./src/lib/utils/reportSummaryWording.ts
/*
Module Docstring:
Purpose: the plain wording of one "Your summary" card: its headline and the first sentence of its "why".
Run: called by reportSummary.ts (buildHeadline, directionSentence). Unit-tested by reportSummary.test.ts and by
reportSummary.realPath.test.ts, which runs real pack markers through the real engine.
Inputs: one existing finding (TopFinding) and, for the headline, a fallback for a finding with no usable title.
Outputs: strings only. Pure and deterministic. A genotype-looking string never gets through (cleanText).
Reading rule: subject first, in plain nouns, then the direction in plain words after it. The gene is small
support at the end of the headline in brackets ("Higher diabetes odds in studies (SLC30A8)"), never the lead,
and a slash gene such as CDKN2A/B keeps its slash (displayGenes). It re-presents the engine's own title; it
never states more than the title or the finding's fields say.
A headline never ends in "direction depends on the result" or "effect varies by situation": it keeps the subject
only (withoutVagueTail) and the sentence "which way it points depends on your exact result" lives in why.
Area words (areaNameOf) come from the finding's topic id through PLAIN_BY_TOPIC in reportSummaryRules.ts (lower-case
plain words, every taxonomy topic covered); only an unmapped topic falls back to its section label with the jargon
translated (AREA_LABEL_TERMS). A pack section label is never shown raw.
Base headline: plainReviewHeadline (plainReviewCopy.ts), the same subject-first helper the Review first list uses.
The helper cannot read a title cut off with an ellipsis, so a "was associated with <claim>" sentence is read
for its claim here first ("modestly higher BMI"), and a title with no usable subject falls back to the
condition, the topic, the body area or the fixed kind headline.
*/

import type { TopFinding } from './actionabilityEngine';
import { plainConditionName, plainDirectionSentence, plainReviewHeadline } from './plainReviewCopy';
import { cleanGeneSymbols } from './recommendationThemes';
import { AREA_LABEL_TERMS, BROAD_TOPICS, GENE_POOR_REGION_LABEL, GENOTYPE_LIKE_PATTERN, MOST_PEOPLE_CARRY_LINE, PLAIN_BY_TOPIC, SUMMARY_LIMITS, type SignalSize, type TopicPlain } from './reportSummaryRules';

// ---------------------------------------------------------------------------
// Small text helpers

export function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Collapse spaces; returns '' for text that looks like a genotype so it can never reach the reader. */
export function cleanText(text: string | undefined | null): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return GENOTYPE_LIKE_PATTERN.test(clean) ? '' : clean;
}

export function lowerStart(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

export function sentenceCase(text: string): string {
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
}

/** Plain nouns for the few technical short forms that reach a title: "&" becomes "and", T2D and BMI are spelled out. */
export function plainTerms(text: string): string {
  return text
    .replace(/\s*&\s*/g, ' and ')
    .replace(/\bT2D\b/g, 'type 2 diabetes')
    .replace(/\bBMI\b/g, (match, offset: number, whole: string) => (/body weight/i.test(whole) && offset > 0 ? match : 'body weight (BMI)'))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// Genes

/** A gene pair written with a slash, such as CDKN2A/B. cleanGeneSymbols splits it and drops the "B". */
const SLASH_GENE = /^[A-Z][A-Z0-9-]{1,11}\/[A-Z0-9]{1,6}$/;

/** Words a pack puts next to a gene ("WDR36 region", "Catalog: LINC01620") that are not gene symbols. */
const GENE_LABEL_WORDS: ReadonlySet<string> = new Set(['REGION', 'LOCUS', 'LOCI', 'GENE', 'GENES', 'VARIANT', 'AREA', 'NEAR', 'PANEL', 'CATALOG']);

/**
 * RNA-gene and unnamed-locus noise that GWAS Catalog labels add beside the real gene: LINC01620, LOC105375949, RN7SKP15,
 * RN7SL198P, and microRNA genes or their host genes (MIR3142HG, MIR146A, MIR17HG, MIR4435-2HG). A real gene beside
 * one is kept; a label with nothing else gets the plain fallback.
 */
const ALWAYS_NOISE_SYMBOL = /^(?:LINC\d+|LOC\d+|RN7S[KL]\w*|MIR\d+[A-Z]{0,2}(?:-\d+[A-Z]{0,2})?)$/;
/**
 * A pseudogene symbol (parent gene plus P and digits: ALDH7A1P4, RPL23AP12, PPIAP34). Real genes end the same way
 * (GSTP1, FKBP5, SYNGAP1), so it is applied only inside a compound catalog label ("A - B", "(... region)"), where a
 * lone symbol such as FKBP5 is never read as noise.
 */
const PSEUDOGENE_SYMBOL = /^[A-Z][A-Z0-9]{2,}P\d{1,3}$/;
/**
 * Real genes the pattern above would wrongly drop from a compound label ("rs1234 - BRIP1", "FOXP3 region"). The pack
 * test `reportSummary.geneLabels.test.ts` fails when a pack names another gene of this shape that is neither here nor
 * a known pseudogene, so the list cannot silently fall behind.
 */
export const REAL_GENES_LIKE_PSEUDOGENES: ReadonlySet<string> = new Set([
  'AEBP1', 'ARAP1', 'BRIP1', 'CNTNAP2', 'DUSP6', 'EFEMP2', 'FKBP10', 'FKBP14', 'FKBP5', 'FOXP1', 'FOXP2', 'FOXP3',
  'GSTP1', 'IGF2BP2', 'LDLRAP1', 'LTBP4', 'MECP2', 'MFAP5', 'RABEP1', 'SECISBP2', 'STXBP1', 'SYNGAP1', 'TIMP2',
  'TNFAIP3', 'TNIP1', 'TRAF3IP2',
]);
/** Pseudogene symbols the packs' catalog labels carry; the pack test keeps this and the real-gene list complete. */
export const KNOWN_PSEUDOGENE_SYMBOLS: ReadonlySet<string> = new Set([
  'ALDH7A1P4', 'CISD1P1', 'PPIAP34', 'PRDX4P1', 'RPL23AP12', 'RPL35AP28', 'RPS3AP18', 'THAP12P9', 'ZNF646P1',
]);
/** A chromosome band written in a label ("10q21", "16q24.1", "Xq12"). */
const BAND_IN_LABEL = /(?<![A-Za-z0-9_])(?:\d{1,2}|X|Y)[pq]\d{1,2}(?:\.\d+)?(?![A-Za-z0-9_])/i;

function isNoiseSymbol(symbol: string, compound: boolean): boolean {
  const base = symbol.split('/')[0];
  return ALWAYS_NOISE_SYMBOL.test(base)
    || (compound && PSEUDOGENE_SYMBOL.test(base) && !REAL_GENES_LIKE_PSEUDOGENES.has(base));
}

/** The symbols one pack gene label names, before noise is removed. */
function symbolsOfLabel(label: string, compound: boolean): string[] {
  const symbols: string[] = [];
  for (const piece of label.split(/[\s,;|]+/)) {
    const token = piece.replace(/[()[\]{}<>"'.:]/g, '').toUpperCase();
    if (GENE_LABEL_WORDS.has(token)) continue;
    // CDKN2A/B stays whole, but a slash pair that holds noise (PPIAP34/ZBTB40) is split so the noise can go.
    if (SLASH_GENE.test(token) && !GENOTYPE_LIKE_PATTERN.test(token) && !token.split('/').some((part) => isNoiseSymbol(part, compound))) {
      symbols.push(token);
      continue;
    }
    symbols.push(...cleanGeneSymbols([piece]).filter((symbol) => !GENE_LABEL_WORDS.has(symbol)));
  }
  return symbols;
}

/**
 * What to show for one pack gene label. Real gene symbols only: "HNF4A region (Catalog: LINC01620)" is HNF4A,
 * "RN7SKP15 - PTHLH" is PTHLH, "1p36 (ZBTB40 region; Catalog: PPIAP34/ZBTB40)" is ZBTB40. When no real symbol is
 * left ("10q21 (LINC02929/ALDH7A1P4 region)") the label's own region is named in plain words ("10q21 region");
 * a label made only of noise symbols with no band ("LINC01808 - CISD1P1", "ZNF646P1 - LINC00558", "LINC01080") is
 * "a region with no named gene", never the raw symbols. "Catalog" is never a gene.
 */
function displayGenesOfLabel(label: string): string[] {
  const compound = /\s-\s|[()]/.test(label);
  const all = symbolsOfLabel(label, compound);
  const real = all.filter((symbol) => !isNoiseSymbol(symbol, compound));
  if (real.length > 0) return real;
  const band = label.match(BAND_IN_LABEL)?.[0];
  if (band) return [`${band.replace(/[pq]/i, (letter) => letter.toLowerCase())} region`];
  return all.length > 0 ? [GENE_POOR_REGION_LABEL] : [];
}

/**
 * Gene symbols for display, sorted and unique, keeping a slash pair such as CDKN2A/B whole. A label word such as
 * "region" or "Catalog" is never a gene, and catalog-region artefacts (LINC*, LOC*, RN7SK*, pseudogenes) are dropped
 * when a real symbol is in the same label. Display only: grouping keys use cleanGeneSymbols, not this.
 */
export function displayGenes(values: Iterable<string | undefined | null>): string[] {
  const genes = new Set<string>();
  for (const value of values) {
    for (const gene of displayGenesOfLabel(String(value ?? ''))) genes.add(gene);
  }
  return [...genes].sort(compareText);
}

export function leadGene(finding: Pick<TopFinding, 'gene'>): string {
  return displayGenes([finding.gene])[0] ?? '';
}

// ---------------------------------------------------------------------------
// What the engine's own title says

export function outcomeDirection(finding: Pick<TopFinding, 'direction_label'>): 'higher' | 'lower' | null {
  const label = String(finding.direction_label ?? '').trim().toLowerCase();
  return label.startsWith('higher outcome') ? 'higher' : label.startsWith('lower outcome') ? 'lower' : null;
}

/** The generated "Higher in studies — <topic>" lead-in (and its siblings) in front of a topic. */
export const TITLE_LEAD_IN = /^(higher|lower) in studies\s+[—-]\s+|^(?:effect varies by situation|linked to a trait|trait-associated|direction varies by context)\s+[—-]\s+/i;
/** A tail after the topic that only says the direction is unclear or generic; it is not part of the subject. */
const TOPIC_BOILERPLATE_TAIL = /direction\s+(?:depends|varies|unresolved|not)|not a personal|does not show|depends on the exact/i;
/** A phrase that says which way a result points or how big: the shape of a claim, not of a topic. */
const CLAIM_SHAPE = /\b(?:higher|lower|stronger|weaker|increased|reduced|raised|more|less|somewhat|slightly|moderately|modestly|slower|faster)\b|\b(?:risk|odds|chance|likelihood|tendency|breakdown|reaction)\b/i;
const SENTENCE_TOPIC = /\b(?:is|are|was|were)\s+(?:also\s+)?(?:associated|linked)\s+with\b/i;
const TRUNCATED = /…|\.\.\.$/;

/** Words that, alone, say which way a result points but not what it is about. */
const DIRECTION_ONLY_WORDS: ReadonlySet<string> = new Set([
  'higher', 'lower', 'increased', 'reduced', 'raised', 'stronger', 'weaker', 'outcome', 'association', 'odds',
  'likelihood', 'risk', 'tendency', 'signal', 'in', 'studies', 'of', 'the', 'a', 'and', 'result', '—', '-',
]);

/** True for a headline with no subject ("Higher in studies"): only direction words, or nothing. */
export function lacksSubject(headline: string): boolean {
  const words = headline.toLowerCase().split(/[\s,.;:]+/).filter(Boolean);
  return words.every((word) => DIRECTION_ONLY_WORDS.has(word));
}

/** A pack section label ("Allergy, Atopy & Mast-Cell Context") in lower-case plain words, or '' when it is empty. */
function plainAreaLabel(label: string): string {
  let text = plainTerms(label).toLowerCase();
  for (const [pattern, plain] of AREA_LABEL_TERMS) text = text.replace(pattern, plain);
  return text
    .replace(/\bcontext\b/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '')
    .trim();
}

/**
 * A plain, lower-case area name for the finding, or '' when there is none. The finding's topic id comes first
 * (PLAIN_BY_TOPIC covers every taxonomy topic, and a broad topic such as "core" yields to a specific one); only a
 * topic nobody mapped falls back to its section label with the jargon translated. Never a raw pack section name.
 */
export function areaNameOf(finding: Pick<TopFinding, 'health_area_labels'> & Partial<Pick<TopFinding, 'topic_id' | 'topic_ids'>>): string {
  const topic = plainTopicOf(finding, () => true);
  if (topic) return topic.area;
  const label = (finding.health_area_labels ?? []).map((value) => cleanText(value)).find((value) => value.length > 0 && value.length <= 60);
  return label ? plainAreaLabel(label) : '';
}

/** Like areaNameOf, but only a specific body area: a broad topic ("everyday body traits") or an unmapped label gives ''. */
export function specificAreaOf(finding: Partial<Pick<TopFinding, 'topic_id' | 'topic_ids'>>): string {
  const found: { id: string; plain: TopicPlain }[] = [];
  for (const id of [finding.topic_id, ...(finding.topic_ids ?? [])]) {
    if (id && !BROAD_TOPICS.has(id) && Object.prototype.hasOwnProperty.call(PLAIN_BY_TOPIC, id)) found.push({ id, plain: PLAIN_BY_TOPIC[id] });
  }
  return found[0]?.plain.area ?? '';
}

/** The area's concrete next step (a test or check to ask about), or '' when the topic is not known. */
export function areaNextStepOf(finding: Partial<Pick<TopFinding, 'topic_id' | 'topic_ids'>>): string {
  return plainTopicOf(finding, (plain) => Boolean(plain.next_step))?.next_step ?? '';
}

/** The first mapped topic that passes `usable`; a broad topic such as "core" only when no specific one does. */
function plainTopicOf(finding: Partial<Pick<TopFinding, 'topic_id' | 'topic_ids'>>, usable: (plain: TopicPlain) => boolean): TopicPlain | undefined {
  const found: { id: string; plain: TopicPlain }[] = [];
  for (const id of [finding.topic_id, ...(finding.topic_ids ?? [])]) {
    if (!id || !Object.prototype.hasOwnProperty.call(PLAIN_BY_TOPIC, id)) continue;
    const plain = PLAIN_BY_TOPIC[id];
    if (usable(plain)) found.push({ id, plain });
  }
  return (found.find((item) => !BROAD_TOPICS.has(item.id)) ?? found[0])?.plain;
}

/**
 * The claim inside a title that is a cut-off or whole sentence: "Each C copy was associated with a modestly
 * higher BMI in a large European ancestry…" gives "modestly higher BMI". Returns '' when no claim shape is
 * found, so nothing is invented.
 */
function salvageAssociation(text: string): string {
  const match = text.match(/\b(?:associated|linked)\s+with\s+(?:an?\s+|the\s+)?(.+)$/i);
  if (!match) return '';
  const claim = match[1]
    .replace(TRUNCATED, '')
    .split(/\s+(?:in|across|among|compared|versus|vs\.?)\s+|[,;]/i)[0]
    .trim();
  return claim.length >= 6 && claim.length <= 60 && CLAIM_SHAPE.test(claim) && !lacksSubject(claim) ? claim : '';
}

function startsWithGene(left: string, gene: string | undefined | null): boolean {
  const symbol = displayGenes([gene])[0] ?? '';
  const first = symbol.split('/')[0];
  return Boolean(first) && left.toUpperCase().startsWith(first);
}

/**
 * "SLC30A8 C — higher diabetes odds in studies": the gene-first left part and the claim after it. A title may lead
 * with the whole pack gene label ("RN7SKP15 - PTHLH C — higher odds of type 2 diabetes in studies"), so that label,
 * with at most one short variant word after it, counts as the gene-first part too.
 */
function geneFirstParts(title: string, gene: string | undefined | null): { claim: string } | null {
  const usable = (claim: string): { claim: string } | null =>
    claim.length <= 80 && !TRUNCATED.test(claim) && CLAIM_SHAPE.test(claim) && !lacksSubject(claim) ? { claim } : null;
  const label = cleanText(gene);
  if (label && title.slice(0, label.length).toUpperCase() === label.toUpperCase()) {
    const labelled = title.slice(label.length).match(/^(?:\s+[^\s—-]{1,12})?\s+[—-]\s+(.+)$/);
    const found = labelled ? usable(labelled[1].trim()) : null;
    if (found) return found;
  }
  const match = title.match(/^(.{1,24}?)\s+[—-]\s+(.+)$/);
  if (!match || match[1].split(/\s+/).length > 3 || !startsWithGene(match[1], gene)) return null;
  return usable(match[2].trim());
}

export interface TitleSubject {
  /** Direction read from the title lead-in or the direction label. */
  direction: 'higher' | 'lower' | null;
  /** A self-describing phrase ("higher diabetes odds in studies"), or '' when the title has none. */
  claim: string;
  /** The topic the result is about ("Blood sugar, insulin, appetite and weight"), or '' when there is none. */
  topic: string;
  /** True when the title itself says the direction depends on the exact result. */
  unclear?: boolean;
}

/**
 * What the engine's own plain title says the result is about. The real titles look like
 * "Higher in studies — Blood sugar, insulin, appetite and weight — direction depends on the exact result",
 * "Higher in studies — Each C copy was associated with a modestly higher BMI in a large…" (cut off),
 * "SLC30A8 C — higher diabetes odds in studies" or "HOXB13 G84E — higher prostate cancer chance". A truncated
 * sentence with no claim, a too-long sentence, or a bare direction is not a subject.
 */
export function titleSubject(finding: TopFinding): TitleSubject {
  const subject = rawTitleSubject(finding);
  return { ...subject, claim: plainLocusWords(subject.claim), topic: plainLocusWords(subject.topic) };
}

/**
 * "Allergic disease locus (11q13.5)" and "Allergic disease locus (WDR36 region)" name a place in the DNA, which
 * a reader cannot use. The place words (locus, region, a chromosome band) go; the subject stays.
 */
export function plainLocusWords(text: string): string {
  return text
    .replace(/\s*\((?:[A-Z0-9/-]+\s+)?region\)/gi, '')
    .replace(/\s*\(\d{1,2}[pq]\d+(?:\.\d+)?\)/gi, '')
    .replace(/\s+(?:locus|loci)\b(?!-)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function rawTitleSubject(finding: TopFinding): TitleSubject {
  const title = cleanText(finding.plain_title);
  const lead = title.match(TITLE_LEAD_IN);
  const direction = lead?.[1] ? (lead[1].toLowerCase() as 'higher' | 'lower') : outcomeDirection(finding);
  const rest = lead ? title.slice(lead[0].length).trim() : title;
  if (!rest || lacksSubject(rest)) return { direction, claim: '', topic: '' };
  if (TRUNCATED.test(rest) || (lead && SENTENCE_TOPIC.test(rest))) {
    return { direction, claim: salvageAssociation(rest), topic: '' };
  }
  if (!lead) {
    const geneFirst = geneFirstParts(title, finding.gene);
    if (geneFirst) return { direction, claim: geneFirst.claim, topic: '' };
  }
  const parts = rest.split(/\s+[—-]\s+/).map((part) => part.trim()).filter(Boolean);
  const tail = parts.length > 1 ? parts[parts.length - 1] : '';
  if (tail && TOPIC_BOILERPLATE_TAIL.test(tail)) {
    const topic = parts.slice(0, -1).join(' — ');
    return { direction, claim: '', topic: topic.length <= 70 && !lacksSubject(topic) ? topic : '', unclear: true };
  }
  if (tail && /\b(?:higher|lower)\b.*\bin studies$/i.test(tail) && tail.length <= 70) {
    return { direction, claim: tail, topic: '' };
  }
  if (/\b(?:higher|lower)\b.*\bin studies$/i.test(rest) && rest.length <= 70 && lead) return { direction, claim: rest, topic: '' };
  return { direction, claim: '', topic: lead && rest.length <= 70 ? rest : '' };
}

// ---------------------------------------------------------------------------
// Why: the first sentence

const WHY_TAIL = 'It shifts the odds; it does not decide the outcome.';
/** The engine's generic fallback names "the condition this marker is studied for", which a reader cannot use. */
const JARGON_CONDITION = /the condition this marker is studied for/i;

function claimWithoutStudies(claim: string): string {
  return plainTerms(lowerStart(claim).replace(/\s+in (?:many |several |multiple |large )?studies$/i, ''));
}

/** A condition label that leads with a gene ("CHEK2-related cancer predisposition") is not a plain condition name. */
const GENE_LED_CONDITION = /^[A-Z][A-Z0-9/]{2,}(?:-|\s)/;

/**
 * The plain sentence for the direction. It names what the card is about, from the first of: the finding's
 * condition, the claim in its own title, its topic, or its body area. Only when none exists is the existing
 * generic sentence kept (with its jargon phrase made plain).
 */
export function directionSentence(finding: TopFinding): string {
  const condition = plainConditionName(finding.condition_labels);
  const subject = titleSubject(finding);
  const direction = outcomeDirection(finding) ?? subject.direction;
  const plainCondition = condition && !(GENE_LED_CONDITION.test(condition) && subject.claim) ? condition : null;
  if (plainCondition && direction) return `Studies link this to ${direction} odds of ${plainCondition}. ${WHY_TAIL}`;
  if (subject.claim) return `Studies link this to ${claimWithoutStudies(subject.claim)}. ${WHY_TAIL}`;
  const vague = vagueSubjectOf(finding);
  if (vague) return `Studies link this to ${vague}, but which way it points depends on your exact result. ${WHY_TAIL}`;
  if (direction && outcomeDirection(finding)) {
    if (subject.topic) return `Studies link this to a ${direction} tendency for ${plainTerms(lowerStart(subject.topic))}. ${WHY_TAIL}`;
    const area = areaNameOf(finding);
    if (area) return `Studies link this to a ${direction} tendency related to ${area}. ${WHY_TAIL}`;
  }
  const generic = plainDirectionSentence(finding.direction_label ?? '', condition) ?? '';
  return generic.replace(JARGON_CONDITION, 'a health condition');
}

/**
 * The topic or body area a card is about when that is ALL it says: no named condition, no claim in its title, a
 * stated outcome direction, and a title that itself says the direction depends on the exact result ("Studies link
 * this to heart and blood vessels, but which way it points depends on your exact result"). Null for a card that
 * names a condition or a specific claim. directionSentence reads this same value, so the ordering rule and the card
 * wording can never disagree about which cards are vague.
 */
export function vagueSubjectOf(finding: TopFinding): string | null {
  if (plainConditionName(finding.condition_labels)) return null;
  const subject = titleSubject(finding);
  if (subject.claim || !subject.unclear || !outcomeDirection(finding)) return null;
  if (subject.topic) return plainTerms(lowerStart(subject.topic));
  return areaNameOf(finding) || null;
}

// ---------------------------------------------------------------------------
// Grouping keys (display wording never decides a merge by itself)

/**
 * Which way a finding points as one grouping word. "Higher outcome association in studies" and any other label that
 * starts "higher outcome" are both "higher", so a difference in the label's own wording never splits one story into
 * two cards. Any other label (a medicine label, "Direction varies by context") is kept as its lower-case text.
 */
export function directionKeyOf(finding: Pick<TopFinding, 'direction_label'>): string {
  return outcomeDirection(finding) ?? String(finding.direction_label ?? '').trim().toLowerCase();
}

/** Words that only carry the direction or the kind of statement ("higher odds of ... in studies"), not the subject. */
const SUBJECT_FILLER: ReadonlySet<string> = new Set([
  'higher', 'lower', 'odds', 'risk', 'chance', 'chances', 'likelihood', 'tendency', 'of', 'in', 'studies', 'the', 'a', 'an', 'for', 'to',
]);

/**
 * What a finding is about, as a lower-case key with the direction and "odds"/"risk" wording removed: "atrial
 * fibrillation" for "higher atrial fibrillation odds in studies", "higher atrial fibrillation risk in studies" and a
 * condition label "Atrial fibrillation". '' when the finding names no usable subject. Used for grouping only.
 */
export function subjectKeyOf(finding: TopFinding): string {
  const text = plainConditionName(finding.condition_labels) ?? titleSubject(finding).claim;
  if (!text) return '';
  const words = plainTerms(text).toLowerCase().split(/[^a-z0-9]+/).filter((word) => word !== '' && !SUBJECT_FILLER.has(word));
  const key = words.join(' ');
  return key.length >= 4 ? key : '';
}

// ---------------------------------------------------------------------------
// Why: the sub-line under the headline

/** What the size of the effect in studies means for the odds, in plain words. The headline never says it. */
function shiftSentence(size: SignalSize | undefined, direction: 'higher' | 'lower' | null): string {
  const way = direction === 'higher' ? ' up' : direction === 'lower' ? ' down' : '';
  if (size === 'larger') return 'In studies the shift in the odds is larger, but it does not decide the outcome.';
  if (size === 'moderate') return `In studies it moves the odds${way} by a moderate amount; it does not decide the outcome.`;
  return `In studies it nudges the odds${way} a little; it does not decide the outcome.`;
}

const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "Two" for 2, "11" past ten: the start of a sentence. */
function countWord(count: number): string {
  return sentenceCase(COUNT_WORDS[count] ?? String(count));
}

/** "linked to slightly higher odds of <condition>": the translation's own claim sentence, with an optional size word. */
const CONDITION_CLAIM = /\b(?:linked to|associated with|tied to)\s+(?:an?\s+)?((?:slightly|somewhat|modestly|moderately|a little|small|a small)\s+)?(higher|lower|increased|reduced|raised)\s+(odds|risk|chance|likelihood)\s+of\s+([^.;:]+)/i;
/** Where the condition ends and the study setting starts ("... lupus in large studies", "... psoriasis in more people"). */
const CONDITION_TAIL = /\s+in\s+(?=[^.;]*\b(?:studies|study|people|cohorts?|populations?|more|ancestry|adults|trials)\b).*$|\s+(?:when|if|compared|than|after|especially|but|though|while|because)\b.*$|,\s+(?:best|mainly|mostly|most|particularly|notably|chiefly|seen|shown|found|an?|the|which|that|often|usually|where|including|mostly|mainly)\b.*$/i;
/** Not a condition name: a side effect, a copy count or a figure. */
const NOT_A_CONDITION = /^(?:it|them|this|that|these|those|two copies|one copy)\b|side effects|\bcopies\b|percent|%|\bper copy\b|\d+ to \d+|\b(?:allele|gwas|version)\b|(?:\band|,)\s+(?:slightly |somewhat |modestly )?(?:higher|lower)\b/i;

export interface ConditionPhrase {
  /** "Linked to slightly higher odds of systemic lupus erythematosus." */
  sentence: string;
  /** The condition words alone, lower case as the text wrote them ("systemic lupus erythematosus"). */
  condition: string;
  /** True when the text itself says how big the shift is ("slightly", "modestly"). */
  sized: boolean;
}

/**
 * The condition a translation names in full, in the translation's own words: "The T allele is linked to slightly higher
 * odds of systemic lupus erythematosus in large studies." gives "Linked to slightly higher odds of systemic lupus
 * erythematosus." The allele letter, the study setting and any figure are dropped; nothing is added. Null when no text
 * has a "linked to higher/lower odds or risk of <condition>" claim, or the condition is a side effect or a figure.
 */
export function conditionPhraseFrom(texts: readonly (string | undefined | null)[]): ConditionPhrase | null {
  for (const raw of texts) {
    const match = CONDITION_CLAIM.exec(cleanText(raw));
    if (!match) continue;
    const condition = match[4].replace(CONDITION_TAIL, '').trim().replace(/[\s,]+$/, '');
    if (condition.length < 4 || condition.length > 70 || NOT_A_CONDITION.test(condition) || GENOTYPE_LIKE_PATTERN.test(condition)) continue;
    const size = (match[1] ?? '').trim().toLowerCase();
    const wording = `${size ? `${size} ` : ''}${match[2].toLowerCase()} ${match[3].toLowerCase()}`;
    return { sentence: `Linked to ${wording} of ${condition}.`, condition: condition.toLowerCase(), sized: size !== '' };
  }
  return null;
}

/** True when the headline already says this condition: every longer word of it (outside a bracket) is in the headline. */
function headlineNamesCondition(headline: string, condition: string): boolean {
  const words = condition.replace(/\([^)]*\)/g, ' ').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const long = words.filter((word) => word.length >= 5);
  const key = long.length > 0 ? long : words.filter((word) => word.length >= 3);
  const text = headline.toLowerCase();
  return key.length > 0 && key.every((word) => text.includes(word));
}

export interface RiskWhyInput {
  /** The card's final headline, so the sub-line never repeats a body area the headline already names. */
  headline: string;
  /** The condition the row's own plain translation names in full (conditionPhraseFrom), when it does. */
  conditionPhrase?: ConditionPhrase | null;
  size: SignalSize | undefined;
  /** Independent markers behind the card. */
  markerCount: number;
  /** The lead marker is common in the person's group (reportSummarySelection.isCommonInGroup). */
  common: boolean;
  kind: 'personal-risk' | 'habit';
}

export interface RiskWhy {
  text: string;
  /** True when the "Most people carry this version." line is already in `text`. */
  usedCommonLine: boolean;
}

/**
 * The sub-line of a personal-risk or habit card. It ADDS to the headline and never repeats it: how many DNA spots
 * back the card, that the result is common, that which way it points depends on the exact result, or the body area
 * (first one that applies), then what the size of the effect in studies means for the odds. Everything comes from
 * the card's own fields; nothing is invented. Null when the finding names no condition, claim, topic or area (the
 * caller then keeps the generic sentence). No genotype value and no number other than the marker count.
 */
export function riskWhy(finding: TopFinding, input: RiskWhyInput): RiskWhy | null {
  const subject = titleSubject(finding);
  // The label first, then the lead-in of the title, then the title's own claim ("higher diabetes odds in studies").
  const claimWay = /\b(higher|lower)\b/i.exec(subject.claim)?.[1].toLowerCase() as 'higher' | 'lower' | undefined;
  const direction = outcomeDirection(finding) ?? subject.direction ?? claimWay ?? null;
  const vague = vagueSubjectOf(finding) !== null;
  const area = specificAreaOf(finding);
  // The row's own translation names the condition in full and the headline does not say it yet: say it here, in its words.
  const phrase = !vague && input.conditionPhrase && !headlineNamesCondition(input.headline, input.conditionPhrase.condition) ? input.conditionPhrase : null;
  const named = Boolean(plainConditionName(finding.condition_labels) || subject.claim || subject.topic || vague
    || (outcomeDirection(finding) && areaNameOf(finding)) || phrase);
  if (!named) return null;
  const sentences: string[] = [];
  let usedCommonLine = false;
  if (phrase) sentences.push(phrase.sentence);
  if (input.markerCount >= 2) sentences.push(`${countWord(input.markerCount)} spots in your DNA are linked to this.`);
  else if (vague) sentences.push('Which way it points depends on your exact result.');
  else if (input.common) {
    sentences.push(MOST_PEOPLE_CARRY_LINE);
    usedCommonLine = true;
  } else if (!phrase && area && !input.headline.toLowerCase().includes(area.toLowerCase())) sentences.push(`Area of health: ${area}.`);
  // The translation's own size word ("slightly higher odds") already says how big the shift is; the closing line stays.
  if (input.kind === 'habit') sentences.push('In studies it is a nudge, not a warning.');
  else if (phrase?.sized) sentences.push('It does not decide the outcome.');
  else sentences.push(shiftSentence(input.size, vague ? null : direction));
  return { text: sentences.join(' '), usedCommonLine };
}

// ---------------------------------------------------------------------------
// Headline

/** The headline from the finding's own fields when its title gives no usable subject. Never lacks a subject. */
function subjectHeadline(finding: TopFinding, kindHeadline: string): string {
  const condition = plainConditionName(finding.condition_labels);
  const subject = titleSubject(finding);
  const direction = outcomeDirection(finding) ?? subject.direction;
  // A title that says the direction depends on the exact result never gets a direction back from us.
  const way = direction && !subject.unclear ? `${direction} in studies` : '';
  if (condition) {
    return sentenceCase(direction ? `${direction} odds of ${condition} in studies` : `linked to ${condition} in studies`);
  }
  if (subject.claim) {
    return sentenceCase(plainTerms(/in studies$/i.test(subject.claim) || !direction ? subject.claim : `${subject.claim} in studies`));
  }
  if (subject.topic) {
    const topic = sentenceCase(plainTerms(subject.topic));
    return way ? `${topic}: ${way}` : topic;
  }
  const area = areaNameOf(finding);
  if (area) return way ? `${sentenceCase(area)}: ${way}` : `${sentenceCase(area)} result`;
  const variant = cleanText(finding.variant_name);
  if (variant && !/^rs\d+$/i.test(variant) && !leadGene(finding)) return variant;
  return kindHeadline;
}

/**
 * A tail such as ": direction depends on the result" says nothing a reader can use at the top of a card, so the
 * headline keeps the subject only. The sentence "which way it points depends on your exact result" lives in why.
 */
const VAGUE_TAIL = /\s*(?:[:—-])\s*(?:direction\s+(?:depends|varies|unresolved|not)\b|effect varies\b)[^()]*$/i;

export function withoutVagueTail(text: string): string {
  return text.replace(VAGUE_TAIL, '').trim();
}

/**
 * Some plain titles carry the catalog's RNA-gene name in brackets ("Lupus (SLE) locus (MIR3142HG)", "TSH level locus
 * (LINC01229, MAFTRR)"). Drop the noise symbols from any bracket; a bracket with nothing real left goes entirely, a real
 * symbol beside the noise stays. Display only.
 */
export function withoutNoiseBrackets(text: string): string {
  return text
    .replace(/\s*\(([^()]*)\)/g, (whole, inner: string) => {
      const parts = inner.split(/\s*[,;/]\s*/).map((part) => part.trim()).filter(Boolean);
      if (parts.length === 0 || !parts.some((part) => ALWAYS_NOISE_SYMBOL.test(part.toUpperCase()))) return whole;
      const kept = parts.filter((part) => !ALWAYS_NOISE_SYMBOL.test(part.toUpperCase()));
      return kept.length > 0 ? ` (${kept.join(', ')})` : '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function capHeadline(text: string): string {
  const max = SUMMARY_LIMITS.maxHeadlineChars;
  if (text.length <= max) return text;
  const dash = text.indexOf(' — ');
  if (dash > 0 && dash <= max) return text.slice(0, dash).trim();
  const cut = text.slice(0, max - 3);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).trim()}...`;
}

/**
 * The card's headline: the finding's plain subject first (never a gene-first label), the gene in brackets at
 * the end when it fits. A card built from several findings lists up to three real gene symbols of the whole card
 * ("(KCNN3, TBX5)"), the lead gene first; with more than three it names the lead gene only. A truncated "Higher in
 * studies — <cut-off sentence>" title is read for its claim; a title with no subject falls back to the condition,
 * topic, area or the fixed kind headline.
 */
export function buildHeadline(finding: TopFinding, kindHeadline: string, cardGenes: readonly string[] = []): string {
  const gene = leadGene(finding);
  const title = cleanText(finding.plain_title);
  const subject = titleSubject(finding);
  const generatedLead = TITLE_LEAD_IN.test(title);
  const rest = generatedLead ? title.replace(TITLE_LEAD_IN, '').trim() : title;
  const sentenceLike = generatedLead && (TRUNCATED.test(rest) || SENTENCE_TOPIC.test(rest));

  let text = '';
  if (sentenceLike && subject.claim) {
    const claim = sentenceCase(plainTerms(subject.claim));
    text = /\bstudies\b/i.test(claim) ? claim : `${claim} in studies`;
  } else if (!sentenceLike) {
    const base = withoutVagueTail(cleanText(plainReviewHeadline({ plain_title: finding.plain_title, gene: finding.gene, direction_label: finding.direction_label })));
    if (base && !lacksSubject(base) && !TITLE_LEAD_IN.test(base) && !TRUNCATED.test(base)) text = base;
  }
  if (!text) text = cleanText(subjectHeadline(finding, kindHeadline));

  const geneFirst = geneFirstParts(text, finding.gene);
  if (geneFirst) text = sentenceCase(geneFirst.claim);
  text = withoutNoiseBrackets(withoutVagueTail(plainLocusWords(plainTerms(text))));
  if (!text || lacksSubject(text)) text = kindHeadline;
  if (gene && gene !== GENE_POOR_REGION_LABEL && !text.toUpperCase().includes(gene.split('/')[0])) {
    const max = SUMMARY_LIMITS.maxHeadlineChars;
    const bracket = bracketGenes(gene, cardGenes);
    if (text.length + bracket.length + 3 <= max) text = `${text} (${bracket})`;
    else if (text.length + gene.length + 3 <= max) text = `${text} (${gene})`;
  }
  return capHeadline(text || kindHeadline);
}

/** Up to three real gene symbols of the whole card, the lead gene first ("KCNN3, TBX5"); the lead alone when there are more. */
function bracketGenes(lead: string, cardGenes: readonly string[]): string {
  const others = cardGenes.filter((symbol) => symbol !== lead && /^[A-Z][A-Z0-9/-]*$/.test(symbol));
  return others.length >= 1 && others.length <= 2 ? [lead, ...others].join(', ') : lead;
}
