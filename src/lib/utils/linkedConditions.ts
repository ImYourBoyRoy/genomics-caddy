// ./src/lib/utils/linkedConditions.ts
/**
 * Turns the raw GWAS Catalog rows stored for one marker into plain "what this variant is linked to" entries:
 * which conditions, lab measures and traits, which way the reported allele pushes each one, how strongly, and how many
 * copies of that allele this profile carries when that can be established safely.
 *
 * Why it exists: the report used to list catalog rows flat, with a disclaimer that the allele was not aligned. A person
 * could not tell whether a link raises or lowers anything. This module is pure (no I/O) so each rule is unit-tested.
 *
 * Rules that keep it honest:
 * - Direction always describes the catalog-reported allele ("the T allele goes with higher LDL"), never the person.
 * - "Your copies" is only stated when the strand question is settled: a heterozygous call fixes both alleles, an
 *   allele that cannot be the risk allele on either strand means zero, and a homozygous call that matches on only one
 *   strand is flagged as assumed unless the marker's own allele set proves the site is not A/T or C/G.
 * - A binary odds ratio is only read when the trait is a condition and the catalog gave a ratio. A bare number with no
 *   "increase"/"decrease" wording on a lab measure or trait has no safe direction and is reported as unclear.
 * - These are population associations, never a personal probability or diagnosis.
 */

import { isCallableGenotype } from './genotype';
import type { GwasAssociation } from '../types/genomics';

export type LinkedTraitGroup = 'condition' | 'measurement' | 'trait';
export type LinkedDirection = 'raises' | 'lowers' | 'mixed' | 'unclear';
export type CopyCertainty = 'certain' | 'assumed' | 'unknown';

export interface LinkedStrength {
  kind: 'odds_ratio' | 'per_allele';
  value: number;
  ciLow: number | null;
  ciHigh: number | null;
  /** The catalog's own unit wording, e.g. "unit", "mmol/L", "SD unit". Empty for ratios. */
  unit: string;
  /** Plain size word; only given for odds ratios, where the scale is comparable across traits. */
  size: 'small' | 'moderate' | 'large' | null;
}

export interface LinkedTraitEntry {
  key: string;
  label: string;
  group: LinkedTraitGroup;
  direction: LinkedDirection;
  /** Why direction is unclear: the catalog named no allele, or gave no usable effect. Null when direction is known. */
  unclearReason: 'no_allele' | 'no_direction' | null;
  /** The catalog-reported allele this entry describes (A/C/G/T), or null when the catalog gave none. */
  allele: string | null;
  strength: LinkedStrength | null;
  /** How the catalog measured the effect, kept even when the number itself is not shown. */
  effectKind: 'odds_ratio' | 'per_allele' | null;
  /** Copies of `allele` in this profile (0, 1, 2) or null when it cannot be established. */
  copies: 0 | 1 | 2 | null;
  copyCertainty: CopyCertainty;
  studyCount: number;
  bestPvalue: number | null;
  topStudy: { author: string | null; year: string | null; pubmedUrl: string | null; studyUrl: string | null } | null;
  ancestryNote: string | null;
}

export interface LinkedConditionsView {
  conditions: LinkedTraitEntry[];
  measurements: LinkedTraitEntry[];
  traits: LinkedTraitEntry[];
  /** Distinct linked traits found, before any display limit. */
  total: number;
  /** True when no row carried a risk allele or effect wording (an older database import): ask for a refresh. */
  needsRefresh: boolean;
}

export interface LinkedConditionsContext {
  genotype: string | null | undefined;
  /** The marker's own forward-strand allele set when the pack provides one. */
  alleleSet?: readonly string[] | null;
}

/** Conventional genome-wide significance; weaker catalog rows are left to the full GWAS list. */
const GENOME_WIDE_P = 5e-8;
const COMPLEMENT: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' };

/** "rs123-A" or "A" -> "A". Anything that is not exactly one base (indels, "?", "NR", haplotypes) -> null. */
export function parseReportedRiskAllele(raw: string | null | undefined): string | null {
  const text = String(raw ?? '').trim().toUpperCase();
  if (!text) return null;
  const tail = text.includes('-') ? text.slice(text.lastIndexOf('-') + 1) : text;
  return /^[ACGT]$/.test(tail.trim()) ? tail.trim() : null;
}

function diploidAlleles(genotype: string | null | undefined): string[] | null {
  if (!isCallableGenotype(genotype)) return null;
  const cleaned = String(genotype).trim().toUpperCase().replace(/[|/]/g, '');
  return /^[ACGT]{1,2}$/.test(cleaned) ? cleaned.split('') : null;
}

function isPalindromicSet(set: readonly string[]): boolean {
  const bases = [...new Set(set.map((allele) => allele.toUpperCase()))];
  return bases.length === 2 && COMPLEMENT[bases[0]] === bases[1];
}

/**
 * How many copies of the catalog-reported allele a call carries, allowing the catalog to be on the other strand.
 * Returns null copies when it truly cannot be told.
 */
export function alignRiskAlleleCopies(
  riskAllele: string | null,
  genotype: string | null | undefined,
  alleleSet?: readonly string[] | null,
): { copies: 0 | 1 | 2 | null; certainty: CopyCertainty } {
  const alleles = diploidAlleles(genotype);
  if (!riskAllele || !alleles) return { copies: null, certainty: 'unknown' };
  const flipped = COMPLEMENT[riskAllele];
  const count = (base: string) => alleles.filter((allele) => allele === base).length;
  const same = count(riskAllele);
  const other = count(flipped);
  const known = (alleleSet ?? []).map((allele) => allele.toUpperCase()).filter((allele) => /^[ACGT]$/.test(allele));

  if (alleles.length === 2 && alleles[0] !== alleles[1]) {
    // Both alleles of the site are visible, so the strand question is settled.
    if (same + other === 0) return { copies: null, certainty: 'unknown' };
    return { copies: 1, certainty: 'certain' };
  }
  if (same === 0 && other === 0) return { copies: 0, certainty: 'certain' };

  const copies = (alleles.length === 2 ? 2 : 1) as 1 | 2;
  if (known.length >= 2) {
    if (isPalindromicSet(known)) return { copies: null, certainty: 'unknown' };
    if (known.includes(riskAllele)) return { copies: same ? copies : 0, certainty: 'certain' };
    if (known.includes(flipped)) return { copies: other ? copies : 0, certainty: 'certain' };
  }
  // Homozygous and the allele matches on one strand: carrier only if the catalog used this file's strand.
  return { copies: same ? copies : 0, certainty: 'assumed' };
}

const MEASUREMENT_WORDS = /\b(lipids?|idl|vldl|ldl|hdl|fatty acids?|apolipoprotein|particles?|cholesterol|triglycerides?|glucose|haemoglobin|hemoglobin|corpuscular|serum|plasma|urate|creatinine|bilirubin|albumin|lipoprotein|microbiome|forced expiratory|heart rate|blood pressure|measurement|level|levels|count|concentration|ratio|index|thickness|density|volume|mass|area|score|intensity|abundance|activity|amount|proportion|percentage|fraction|clearance|rate|pressure|variability|interval|duration|latency|amplitude|response|biomarker|metabolite)\b/i;
const TRAIT_WORDS = /\b(height|body mass index|bmi|weight|waist|hip circumference|hair|eye colou?r|skin|pigmentation|tanning|freckl|educational attainment|cognitive|intelligence|chronotype|morning person|sleep duration|smoking|alcohol|coffee|caffeine|tea intake|dietary|diet|taste|preference|handedness|menarche|menopause|longevity|lifespan|facial|balding|baldness|tooth|teeth|birth weight|physical activity|sedentary)\b/i;

export function classifyLinkedTrait(label: string): LinkedTraitGroup {
  const text = label.trim();
  if (MEASUREMENT_WORDS.test(text)) return 'measurement';
  if (TRAIT_WORDS.test(text)) return 'trait';
  return 'condition';
}

function toNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(String(value).replace(/[^0-9eE+.\-]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function parseConfidenceInterval(text: string): { low: number | null; high: number | null } {
  const match = text.match(/\[\s*(-?\d*\.?\d+(?:[eE][-+]?\d+)?)\s*(?:-|–|to)\s*(-?\d*\.?\d+(?:[eE][-+]?\d+)?)\s*\]/);
  if (!match) return { low: null, high: null };
  return { low: toNumber(match[1]), high: toNumber(match[2]) };
}

function unitFromText(text: string): string {
  const stripped = text
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\b(increase|decrease)\b/gi, '')
    .replace(/\bNR\b/g, '')
    .trim();
  return stripped.replace(/\s+/g, ' ');
}

function oddsRatioSize(value: number): 'small' | 'moderate' | 'large' {
  const magnitude = value >= 1 ? value : 1 / value;
  if (magnitude >= 1.5) return 'large';
  if (magnitude >= 1.2) return 'moderate';
  return 'small';
}

export interface ParsedEffect {
  direction: Exclude<LinkedDirection, 'mixed'>;
  strength: LinkedStrength | null;
}

/** Read direction and size for the catalog-reported allele. Never guesses a direction from a bare number on a measure. */
export function parseCatalogEffect(association: GwasAssociation, group: LinkedTraitGroup): ParsedEffect {
  const ciText = String(association.confidence_interval ?? '').trim();
  const value = toNumber(association.effect_estimate_text ?? association.odds_ratio ?? association.beta);
  const ci = parseConfidenceInterval(ciText);
  const hasIncrease = /\bincrease\b/i.test(ciText);
  const hasDecrease = /\bdecrease\b/i.test(ciText);

  if (hasIncrease !== hasDecrease) {
    const magnitude = value == null ? null : Math.abs(value);
    return {
      direction: hasIncrease ? 'raises' : 'lowers',
      strength: magnitude == null
        ? null
        : {
            kind: 'per_allele',
            value: magnitude,
            // The catalog writes a decrease with negative bounds; the wording already carries the direction.
            ciLow: ci.low == null || ci.high == null ? null : Math.min(Math.abs(ci.low), Math.abs(ci.high)),
            ciHigh: ci.low == null || ci.high == null ? null : Math.max(Math.abs(ci.low), Math.abs(ci.high)),
            unit: unitFromText(ciText),
            size: null,
          },
    };
  }

  if (group === 'condition' && value != null && value > 0 && value !== 1) {
    const plausibleRatio = value >= 0.05 && value <= 25
      && (ci.low == null || ci.high == null || (ci.low > 0 && ci.low <= value + 1e-9 && value <= ci.high + 1e-9));
    if (plausibleRatio) {
      return {
        direction: value > 1 ? 'raises' : 'lowers',
        strength: { kind: 'odds_ratio', value, ciLow: ci.low, ciHigh: ci.high, unit: '', size: oddsRatioSize(value) },
      };
    }
  }
  return { direction: 'unclear', strength: null };
}

function normalizeKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function capitalize(text: string): string {
  const trimmed = text.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : trimmed;
}

function numericP(value: unknown): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  // The catalog writes underflowed p-values (the strongest hits) as 0.
  return parsed === 0 ? 1e-320 : parsed;
}

/** Reported trait names read better ("HbA1c", "LDL cholesterol") but can be study-specific; ontology labels are the fallback. */
function usableLabel(text: string): boolean {
  const commas = (text.match(/,/g) ?? []).length;
  // Questionnaire-style names ("biological Father: Diabetes", "takes medication for ...?") and unnamed metabolites
  // ("X-12707") read badly; the ontology label is used instead when there is one.
  const awkward = /[:?"/]|\bX-\d+\b|\b(biological|father|mother|sibling|siblings|self-reported|ukb|uk biobank)\b|^takes medication/i;
  return text.length > 0 && text.length <= 80 && commas <= 1 && !awkward.test(text);
}

function chooseLabel(association: GwasAssociation): string | null {
  const reported = String(association.trait_name || association.trait?.trait || '')
    // Drop study-specific tags such as "(UKB data field 23102)" or "(adjusted for BMI)"; keep meaningful ones like "(age at onset)".
    .replace(/\s*\((?:[^)]*(?:ukb|uk biobank|data field|adjusted|unadjusted|mvp|meta-analysis|phecode)[^)]*)\)\s*$/i, '')
    .trim();
  const mapped = String(association.mapped_trait || '').trim();
  // A mapped label listing three or more traits is a multi-trait analysis, not a link to any one of them.
  if ((mapped.match(/,/g) ?? []).length >= 2) return null;
  const picked = [reported, mapped].find(usableLabel);
  return picked ? capitalize(picked.replace(/\s+measurement$/i, '')) : null;
}

function lowerFirst(text: string): string {
  // Keep acronyms and names ("HbA1c", "LDL cholesterol") intact; only soften an ordinary capital.
  return /^[A-Z][a-z]+(?![A-Za-z0-9])/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function studyYear(date: string | null | undefined): string | null {
  const match = String(date ?? '').match(/(19|20)\d{2}/);
  return match ? match[0] : null;
}

interface Candidate {
  association: GwasAssociation;
  label: string;
  key: string;
  group: LinkedTraitGroup;
  allele: string | null;
  effect: ParsedEffect;
  p: number | null;
}

function candidateFrom(association: GwasAssociation): Candidate | null {
  if (String(association.source ?? '').toLowerCase() === 'discovery_catalog_fallback') return null;
  const label = chooseLabel(association);
  const keySource = String(association.mapped_trait || association.trait_name || association.trait?.trait || '');
  if (!label || !keySource.trim()) return null; // drops unnamed metabolites and multi-trait analyses with long label lists
  const p = numericP(association.pvalue);
  if (p == null || p > GENOME_WIDE_P) return null; // only genome-wide-significant rows are shown as links
  const group = classifyLinkedTrait(`${label} ${association.mapped_trait ?? ''}`);
  return {
    association,
    label,
    key: normalizeKey(keySource.replace(/\s+measurement$/i, '')),
    group,
    allele: parseReportedRiskAllele(association.reported_risk_allele ?? association.effect_allele),
    effect: parseCatalogEffect(association, group),
    p,
  };
}

function rank(entry: LinkedTraitEntry): number {
  const directional = entry.direction === 'raises' || entry.direction === 'lowers' ? 0 : 1;
  const p = entry.bestPvalue ?? 1;
  // Directional links first, then the most replicated, then the strongest statistical evidence.
  return directional * 10000 - Math.min(entry.studyCount, 25) * 10 + Math.max(Math.log10(p), -300) / 100;
}

export function buildLinkedConditions(
  associations: readonly GwasAssociation[] | null | undefined,
  context: LinkedConditionsContext,
  limits: { perGroup?: number } = {},
): LinkedConditionsView {
  const perGroup = limits.perGroup ?? 8;
  const candidates = (associations ?? []).map(candidateFrom).filter((candidate): candidate is Candidate => candidate !== null);
  const needsRefresh = candidates.length > 0 && candidates.every((candidate) => candidate.allele == null && candidate.effect.direction === 'unclear');

  const byKey = new Map<string, Candidate[]>();
  for (const candidate of candidates) {
    const list = byKey.get(candidate.key) ?? [];
    list.push(candidate);
    byKey.set(candidate.key, list);
  }

  const entries: LinkedTraitEntry[] = [];
  for (const list of byKey.values()) {
    const directional = list.filter((candidate) => candidate.effect.direction !== 'unclear' && candidate.allele);
    const pool = directional.length ? directional : list;
    pool.sort((a, b) => (a.p ?? 1) - (b.p ?? 1));
    const best = pool[0];

    // Studies may report the other allele of the site: "T lowers" is the same finding as "C raises". Put every study in the
    // best study's frame before comparing, treating the complement base as the same allele on the other strand.
    const inBestFrame = (candidate: Candidate): 'raises' | 'lowers' | 'unclear' => {
      const direction = candidate.effect.direction;
      if (direction === 'unclear' || !candidate.allele || !best.allele) return 'unclear';
      const sameSite = candidate.allele === best.allele || candidate.allele === COMPLEMENT[best.allele];
      if (sameSite) return direction;
      return direction === 'raises' ? 'lowers' : 'raises';
    };
    const raises = directional.filter((candidate) => inBestFrame(candidate) === 'raises').length;
    const lowers = directional.filter((candidate) => inBestFrame(candidate) === 'lowers').length;
    const hasEffectDirection = list.some((candidate) => candidate.effect.direction !== 'unclear');
    const direction: LinkedDirection = !directional.length
      ? 'unclear'
      : raises && lowers
        ? (raises >= lowers * 3 ? 'raises' : lowers >= raises * 3 ? 'lowers' : 'mixed')
        : best.effect.direction;

    const copy = alignRiskAlleleCopies(best.allele, context.genotype, context.alleleSet);
    const known = direction === 'raises' || direction === 'lowers';
    const bestP = list.map((candidate) => candidate.p).filter((p): p is number => p != null).sort((a, b) => a - b)[0] ?? null;
    entries.push({
      key: best.key,
      label: best.label,
      group: best.group,
      direction,
      unclearReason: direction !== 'unclear' ? null : hasEffectDirection && !list.some((candidate) => candidate.allele) ? 'no_allele' : 'no_direction',
      allele: best.allele,
      effectKind: known && best.allele ? (best.effect.strength?.kind ?? null) : null,
      // A size only means something once we know which version it belongs to and which way it points. A unitless beta on a
      // condition is not a number a person can use, so it is not shown.
      strength: known && best.allele && !(best.group === 'condition' && best.effect.strength?.kind === 'per_allele') ? best.effect.strength : null,
      copies: copy.copies,
      copyCertainty: copy.certainty,
      studyCount: new Set(list.map((candidate) => candidate.association.study_accession || candidate.association.pubmed_id || candidate.label)).size,
      bestPvalue: bestP,
      topStudy: {
        author: best.association.first_author ?? null,
        year: studyYear(best.association.study_date),
        pubmedUrl: best.association.pubmed_url ?? null,
        studyUrl: best.association.source_url ?? null,
      },
      ancestryNote: best.association.ancestry ?? null,
    });
  }

  const sorted = (group: LinkedTraitGroup) =>
    entries
      .filter((entry) => entry.group === group)
      .sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label));
  return {
    conditions: sorted('condition').slice(0, perGroup),
    measurements: sorted('measurement').slice(0, perGroup),
    traits: sorted('trait').slice(0, perGroup),
    total: entries.length,
    needsRefresh,
  };
}

/** One sentence about what the reported allele does, in everyday words. */
export function describeLinkedEntry(entry: LinkedTraitEntry): string {
  const allele = entry.allele ? `The ${entry.allele} version` : 'This variant';
  const label = lowerFirst(entry.label);
  if (entry.direction === 'unclear') {
    return entry.unclearReason === 'no_allele'
      ? `This variant is linked to ${label}; the studies did not say which version drives it.`
      : `${allele} is linked to ${label}; the studies do not say which way.`;
  }
  if (entry.direction === 'mixed') return `${allele} is linked to ${label}, but studies disagree on the direction.`;
  const higher = entry.direction === 'raises';
  // "Odds of" is only honest for a real odds ratio. Other condition links say "chance"; measures and traits say higher or lower.
  const verb = entry.effectKind === 'odds_ratio'
    ? (higher ? 'higher odds of' : 'lower odds of')
    : entry.group === 'condition'
      ? (higher ? 'a higher chance of' : 'a lower chance of')
      : higher ? 'higher' : 'lower';
  return `${allele} goes with ${verb} ${label}.`;
}

export function describeLinkedStrength(strength: LinkedStrength | null): string | null {
  if (!strength) return null;
  const range = strength.ciLow != null && strength.ciHigh != null ? ` (95% range ${trim(strength.ciLow)} to ${trim(strength.ciHigh)})` : '';
  if (strength.kind === 'odds_ratio') return `${strength.size} effect: odds ratio ${trim(strength.value)} per copy${range}`;
  return `${trim(strength.value)}${strength.unit ? ` ${strength.unit}` : ' units'} per copy${range}`;
}

function trim(value: number): string {
  return Number(value.toPrecision(3)).toString();
}

export function describeYourCopies(entry: LinkedTraitEntry): string | null {
  if (!entry.allele || entry.copies == null) return entry.allele ? 'Could not tell which version you carry' : null;
  const assumed = entry.copyCertainty === 'assumed' ? ' (assumes the study and your file list the same strand)' : '';
  if (entry.copies === 0) return `You do not carry the ${entry.allele} version`;
  return `You carry ${entry.copies} cop${entry.copies === 1 ? 'y' : 'ies'} of the ${entry.allele} version${assumed}`;
}

/* ---------------------------------------------------------------- cross-marker convergence */

export interface ConvergenceMarker {
  rsid: string;
  gene?: string | null;
  user_genotype?: string | null;
  normalized_genotype?: string | null;
  expected_plus_alleles?: readonly string[] | null;
  gwas_associations?: readonly GwasAssociation[] | null;
}

export interface ConvergenceEntry {
  key: string;
  label: string;
  group: LinkedTraitGroup;
  /** Distinct genes (or rsIDs when no gene) whose carried allele goes with a higher value / higher odds. */
  raising: string[];
  lowering: string[];
}

/**
 * Traits that several of this person's own variants point at in the same direction. Variants in one gene count once
 * (they usually describe a single signal), and only alleles this profile carries with the strand settled are counted.
 * It is a way to find what lines up, never a score.
 */
export function buildConvergence(markers: readonly ConvergenceMarker[], limit = 12): ConvergenceEntry[] {
  const byKey = new Map<string, ConvergenceEntry>();
  for (const marker of markers) {
    const view = buildLinkedConditions(
      marker.gwas_associations,
      { genotype: marker.normalized_genotype || marker.user_genotype, alleleSet: marker.expected_plus_alleles },
      { perGroup: 1000 },
    );
    const unit = (marker.gene || marker.rsid || '').trim() || marker.rsid;
    for (const entry of [...view.conditions, ...view.measurements, ...view.traits]) {
      if (entry.copies == null || entry.copies < 1 || entry.copyCertainty !== 'certain') continue;
      if (entry.direction !== 'raises' && entry.direction !== 'lowers') continue;
      const row = byKey.get(entry.key) ?? { key: entry.key, label: entry.label, group: entry.group, raising: [], lowering: [] };
      const target = entry.direction === 'raises' ? row.raising : row.lowering;
      if (!target.includes(unit)) target.push(unit);
      byKey.set(entry.key, row);
    }
  }
  return [...byKey.values()]
    .filter((row) => row.raising.length + row.lowering.length >= 2)
    .sort((a, b) => b.raising.length + b.lowering.length - (a.raising.length + a.lowering.length) || a.label.localeCompare(b.label))
    .slice(0, limit);
}
