// ./src/lib/utils/layperson.ts
/**
 * Purpose: Provide clear, plain-English translations for genetic marker impacts and meanings.
 * Responsibilities:
 * - Define the LaypersonTranslation interface.
 * - Load resource-authored translations for curated marker IDs.
 * Key Inputs: layperson_translations.json.
 * Key Outputs: LAYPERSON_MAP dictionary.
 * Operational Notes: Translations make findings easier to understand without changing evidence,
 * probability, callability, or clinical claim boundaries.
 */

import type { EffectDirection, EvaluatedMarker } from "../types/genomics";
import laypersonTranslations from "../marker-packs/layperson_translations.json";

export interface LaypersonTranslation {
  /** Curator-authored semantic direction; when present it takes precedence over wording heuristics. */
  direction?: FindingDirection;
  simpleImpact: string;
  simpleMeaning: string;
  /** Optional action written for the first-screen Simple queue. */
  simpleNextStep?: string;
  /** Optional structured fields for the Simple finding contract. */
  plainTitle?: string;
  signal?: string;
  whyItMatters?: string;
  reviewAction?: string;
  evidenceLabel?: string;
  /** True when the safe generic fallback is being used instead of authored copy. */
  isFallback?: boolean;
  /** True for a shared pathway translation rather than a marker-specific translation. */
  isGroup?: boolean;
  /** True for a generic variant-type template rather than a marker-specific translation. */
  isTemplate?: boolean;
}

interface LaypersonIdentifierTemplate extends LaypersonTranslation {
  id: string;
  variant_types: string[];
}

interface IdentifierMarkerContext {
  variant_name?: string | null;
  variant_type?: string | null;
}

/**
 * The small amount of marker context needed to turn a generic resource title
 * into a useful Simple-mode title. Optional fields keep this helper compatible
 * with legacy translation tests and fallback-only markers.
 */
type SimpleFindingMarkerContext = Pick<
  EvaluatedMarker,
  'evidence_tier' | 'effect_direction' | 'clinical_confirmation_required' | 'severity_class' | 'confirm_with'
> & Partial<Pick<
  EvaluatedMarker,
  'gene' | 'variant_name' | 'variant_type' | 'impact' | 'interpretation' | 'clinical_semantics' | 'pharmgkb' | 'pharmgkb_annotations'
>>;

interface LaypersonTranslationGroup {
  id: string;
  rsids: string[];
  direction?: FindingDirection;
  simpleImpact: string;
  simpleMeaning: string;
  simpleNextStep?: string;
  plainTitle?: string;
  signal?: string;
  whyItMatters?: string;
  reviewAction?: string;
  evidenceLabel?: string;
}

interface LaypersonTranslationResourceEntry extends LaypersonTranslationGroup {
  rsid: string;
}

function buildLaypersonMap(): Record<string, LaypersonTranslation> {
  const map: Record<string, LaypersonTranslation> = {};
  for (const translation of laypersonTranslations.translations as LaypersonTranslationResourceEntry[]) {
    map[translation.rsid.trim().toLowerCase()] = {
      ...(translation.direction ? { direction: translation.direction } : {}),
      simpleImpact: translation.simpleImpact,
      simpleMeaning: translation.simpleMeaning,
      ...(translation.simpleNextStep ? { simpleNextStep: translation.simpleNextStep } : {}),
      ...(translation.plainTitle ? { plainTitle: translation.plainTitle } : {}),
      ...(translation.signal ? { signal: translation.signal } : {}),
      ...(translation.whyItMatters ? { whyItMatters: translation.whyItMatters } : {}),
      ...(translation.reviewAction ? { reviewAction: translation.reviewAction } : {}),
      ...(translation.evidenceLabel ? { evidenceLabel: translation.evidenceLabel } : {}),
    };
  }

  // Pack-scoped copy is an authored plain-language layer for markers that do
  // not yet have marker-specific wording. Explicit marker translations above
  // always win, so adding a group can never replace reviewed copy.
  const groups = (laypersonTranslations.translation_groups ?? []) as LaypersonTranslationGroup[];
  for (const group of groups) {
    for (const rsid of group.rsids) {
      const key = rsid.trim().toLowerCase();
      if (!map[key]) {
        map[key] = {
          ...(group.direction ? { direction: group.direction } : {}),
          simpleImpact: group.simpleImpact,
          simpleMeaning: group.simpleMeaning,
          ...(group.simpleNextStep ? { simpleNextStep: group.simpleNextStep } : {}),
          ...(group.plainTitle ? { plainTitle: group.plainTitle } : {}),
          ...(group.signal ? { signal: group.signal } : {}),
          ...(group.whyItMatters ? { whyItMatters: group.whyItMatters } : {}),
          ...(group.reviewAction ? { reviewAction: group.reviewAction } : {}),
          ...(group.evidenceLabel ? { evidenceLabel: group.evidenceLabel } : {}),
          isGroup: true,
        };
      }
    }
  }
  return map;
}

export const LAYPERSON_MAP = buildLaypersonMap();

export const DEFAULT_LAYPERSON_TRANSLATION: LaypersonTranslation = laypersonTranslations.fallback;

const IDENTIFIER_TEMPLATES = (laypersonTranslations.identifier_templates ?? []) as LaypersonIdentifierTemplate[];

function renderIdentifierTemplate(value: string, markerName: string): string {
  return value.replace(/\{name\}/g, markerName);
}

function identifierDisplayName(marker: Pick<EvaluatedMarker, 'gene'> & IdentifierMarkerContext): string {
  const name = marker.variant_name?.trim() || marker.gene?.trim() || 'this pathway';
  return name.replace(/\s+/g, ' ').slice(0, 140).trim();
}

function getIdentifierTemplate(
  marker: IdentifierMarkerContext,
): LaypersonIdentifierTemplate | undefined {
  const variantType = marker.variant_type?.trim().toLowerCase();
  if (!variantType) return undefined;
  return IDENTIFIER_TEMPLATES.find((template) =>
    template.variant_types.some((item) => item.trim().toLowerCase() === variantType),
  );
}

const GENERIC_TITLE_PREFIXES = new Set(['DNA', 'RNA', 'SNP']);

function humanizeSimpleTitle(title: string): string {
  const normalized = title
    .replace(/-association\b/gi, ' research')
    .replace(/\bresearch-only marker\b/gi, 'research-only finding')
    .replace(/\bcontext marker\b/gi, 'context')
    .replace(/\b(?:association|research) marker\b/gi, 'research context')
    .replace(/\bmarker\b/gi, 'research context')
    .replace(/\bresearch\s+research\b/gi, 'research')
    .replace(/[-_]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return normalized ? `${normalized[0].toUpperCase()}${normalized.slice(1)}` : normalized;
}

function titleNeedsSimplification(title: string): boolean {
  return /\b(?:allele|haplotype)\s+component\b|clinical\s+PGx|\bHLA[-*]|\brs\d+\b|\b(?:CYP|DPYD|TPMT|NUDT|SLCO|UGT|NAT|RYR|BCHE|G6PD)\d+/i.test(title);
}

function findingText(
  marker: Partial<SimpleFindingMarkerContext>,
  translation?: LaypersonTranslation,
): string {
  const annotations = [
    ...(marker.pharmgkb_annotations || []),
    ...(marker.pharmgkb ? [marker.pharmgkb] : []),
  ];
  return [
    marker.variant_name,
    marker.impact,
    marker.interpretation,
    translation?.simpleImpact,
    translation?.plainTitle,
    translation?.signal,
    marker.clinical_semantics?.condition_label,
    ...annotations.flatMap((annotation) => [annotation.drug, annotation.phenotype]),
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function directionalCopyText(
  marker: Partial<SimpleFindingMarkerContext>,
  translation?: LaypersonTranslation,
): string {
  if (translation?.isGroup || translation?.isTemplate || translation?.isFallback) {
    return String(marker.interpretation || '').replace(/\s+/g, ' ').trim();
  }
  return [
    marker.interpretation,
    translation?.signal,
    translation?.simpleMeaning,
    translation?.whyItMatters,
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function drugLabelForFinding(text: string): string | null {
  const knownDrugs: Array<[RegExp, string]> = [
    [/carbamazepine\s*(?:\/|and)\s*oxcarbazepine/i, 'Carbamazepine / oxcarbazepine'],
    [/fluorouracil\s*(?:\/|and)\s*capecitabine/i, 'Fluorouracil / capecitabine'],
    [/fluoropyrimidine|5-FU|tegafur/i, 'Fluoropyrimidines'],
    [/codeine\s*(?:&|and)\s*tramadol/i, 'Codeine / tramadol'],
    [/succinylcholine\s*(?:&|and)\s*mivacurium/i, 'Succinylcholine / mivacurium'],
    [/warfarin/i, 'Warfarin'],
    [/abacavir/i, 'Abacavir'],
    [/allopurinol/i, 'Allopurinol'],
    [/phenytoin/i, 'Phenytoin'],
    [/tacrolimus/i, 'Tacrolimus'],
    [/clopidogrel/i, 'Clopidogrel'],
    [/tamoxifen/i, 'Tamoxifen'],
    [/statin/i, 'Statins'],
    [/thiopurine|mercaptopurine|thioguanine/i, 'Thiopurines'],
    [/irinotecan/i, 'Irinotecan'],
    [/hydralazine/i, 'Hydralazine'],
    [/efavirenz/i, 'Efavirenz'],
    [/NSAID/i, 'NSAIDs'],
  ];
  return knownDrugs.find(([pattern]) => pattern.test(text))?.[1] || null;
}

type FindingDirection = 'lower' | 'higher' | 'reduced' | 'increased' | 'sensitivity' | 'risk' | 'protective' | 'context' | 'unresolved' | 'trait' | 'unknown';

function findingDirection(marker: Partial<SimpleFindingMarkerContext>, translation?: LaypersonTranslation): FindingDirection {
  // Direction must come from this pack assertion. A shared rsID translation
  // can describe another phenotype in another pack and must never override a
  // marker's explicit uncertainty or effect direction.
  const markerCopy = String(marker.interpretation || '').replace(/\s+/g, ' ').trim();
  const text = markerCopy || directionalCopyText(marker, translation);
  const markerContextText = findingText(marker, translation);
  const explicitHigherOutcome = /\b(?:higher|increased|greater|elevated|raised|raises|increase)\b[^.!?]{0,100}\b(?:risk|odds|susceptib\w*|likelihood|levels?|BMI|weight|glucose|insulin|HDL(?:-C)?|LDL(?:-C)?|CRP|calcium|TSH|blood pressure|bone density|hair[- ]loss|acne|adenomyosis|endometriosis|myelosuppression|toxicity)\b|\b(?:risk|odds|susceptib\w*|likelihood)\b[^.!?]{0,60}\b(?:higher|increased|greater|elevated|raised)\b/i.test(text);
  const explicitLowerOutcome = /\b(?:lower|reduced|decreased|less|lowered|reduces?)\b[^.!?]{0,100}\b(?:risk|odds|susceptib\w*|likelihood|levels?|BMI|weight|glucose|insulin|HDL(?:-C)?|LDL(?:-C)?|CRP|calcium|TSH|blood pressure|bone density|hair[- ]loss|acne|adenomyosis|endometriosis|myelosuppression|toxicity)\b|\b(?:risk|odds|susceptib\w*|likelihood)\b[^.!?]{0,60}\b(?:lower|reduced|decreased|less)\b/i.test(text);
  const explicitDirectionGap = /(?:no standalone|direction (?:of [^.!?]{1,80} )?(?:is )?(?:unresolved|not established|unclear|unknown)|(?:cannot|does not|do not) (?:show|tell|assign|determine|establish)[^.!?]{0,140}direction|(?:cannot|does not|do not) (?:show|tell|assign|determine|establish) whether[^.!?]{0,140}\b(?:higher|lower|faster|slower|increas\w*|decreas\w*|rais\w*|reduc\w*)\b|(?:direction|faster|slower)[^.!?]{0,100}(?:cannot be (?:shown|assigned|determined)|is unresolved|is not established|varies by|differs by)|(?:mixed|inconsistent) (?:effect|evidence|association|result|finding|direction)|effects? (?:are|remain) (?:mixed|inconsistent)|(?:studies|evidence|results|this pack) (?:do not|does not) establish[^.!?]{0,100}(?:consistent|reliable|allele-specific)?[^.!?]{0,50}direction|no allele-specific direction[^.!?]{0,100}(?:established|assigned|known)|does not clearly change)/i.test(text);
  if (!markerCopy) {
    if (translation?.direction === 'risk') return explicitHigherOutcome ? 'risk' : 'unresolved';
    if (translation?.direction === 'protective') return explicitLowerOutcome ? 'protective' : 'unresolved';
    if (translation?.direction === 'unresolved') return 'unresolved';
    if (translation?.direction === 'context' && explicitDirectionGap) return 'context';
    if (translation?.direction === 'trait') return 'trait';
    if (translation?.direction === 'higher') return 'higher';
    if (translation?.direction === 'lower') return 'lower';
    if (translation?.direction === 'increased') return 'increased';
    if (translation?.direction === 'reduced') return 'reduced';
    if (translation?.direction === 'sensitivity') return 'sensitivity';
  }
  if (explicitDirectionGap) {
    return 'unresolved';
  }
  const lowerWarfarin = /(?:lower|reduced|decreased|slower|less)\s+(?:warfarin\s+)?(?:dose|requirement|metabolism)|(?:require|requires|need|needs)\s+(?:a\s+)?lower\s+(?:(?:initial|maintenance)\s+)?(?:warfarin\s+)?doses?|lower\s+VKORC1\s+expression/i.test(text);
  const higherWarfarin = /(?:higher|increased|greater)\s+(?:warfarin\s+)?(?:dose|requirement)|(?:increase|increases|increased)\s+(?:the\s+)?(?:warfarin\s+)?dose\s+requirements?|reduced\s+vitamin\s+K\s+oxidation/i.test(text);
  if (/\bwarfarin\b/i.test(markerContextText)) {
    if (lowerWarfarin) return 'lower';
    if (higherWarfarin) return 'higher';
    return 'unknown';
  }

  if (/(?:reduced|decreased|impaired|no[- ]function|loss[- ]of[- ]function|slower|poor)\s+(?:[a-z0-9-]+\s+){0,3}(?:function|processing|metabolism|activation|uptake|transport|clearance|activity)|reduced[- ]function|no[- ]function|slow[- ]acetylator/i.test(text)) {
    return 'reduced';
  }
  if (/(?:increased|enhanced|gain[- ]of[- ]function|faster)\s+(?:[a-z0-9-]+\s+){0,3}(?:function|processing|metabolism|activation|uptake|transport|clearance|activity)|increased[- ]function|gain[- ]function/i.test(text)) {
    return 'increased';
  }

  if (explicitHigherOutcome || explicitLowerOutcome) {
    if (marker.effect_direction === 'context_dependent' || marker.effect_direction === 'trait') {
      return explicitHigherOutcome ? 'higher' : 'lower';
    }
  }

  if (/(?:myopathy|muscle symptom|toxicity|hypersensitivity|severe skin|bleeding-context|safety marker|medication safety|medication sensitivity)/i.test(markerContextText)) {
    return 'sensitivity';
  }

  if (marker.effect_direction === 'risk') return explicitHigherOutcome ? 'risk' : 'unresolved';
  if (marker.effect_direction === 'protective') return explicitLowerOutcome ? 'protective' : 'unresolved';

  // Medication markers without an authored functional direction must not be
  // mislabeled as a general disease-susceptibility signal because a safety
  // routing field happens to use effect_direction="risk".
  if (isMedicationFinding(marker, translation)) return 'unknown';

  switch (marker.effect_direction) {
    case 'context_dependent': return 'unresolved';
    case 'trait': return 'trait';
    default: return 'unknown';
  }
}

function simpleTopicTitle(marker: Partial<SimpleFindingMarkerContext>, translation: LaypersonTranslation): string {
  const candidate = marker.clinical_semantics?.condition_label?.trim()
    || translation.plainTitle?.trim()
    || marker.impact?.trim()
    || marker.variant_name?.trim()
    || translation.simpleImpact.trim();
  const simplified = titleNeedsSimplification(candidate) ? getSimpleFindingTitle(candidate) : humanizeSimpleTitle(candidate);
  const topic = simplified
    .replace(/\s+(?:research|association|pathway|response|medication|health)?\s*context(?:\s+signal)?$/i, '')
    .replace(/\s+(?:research(?:-only)?|association)\s+(?:finding|signal)$/i, '')
    .replace(/\s+research(?:-only)?\s*$/i, '')
    .trim();
  const generic = /^(?:genetic research signal|research pathway context|medication processing context|medication safety context|warfarin response context|statin medication context|clopidogrel response context|antidepressant response context)$/i;
  if (!topic || generic.test(simplified)) return 'this health pathway';
  return topic.length > 86 ? `${topic.slice(0, 83).replace(/\s+\S*$/, '').trim()}…` : topic;
}

// A PharmGKB enrichment alone does not make a marker a medication finding:
// PharmGKB annotates many trait and disease SNPs as well.
function isMedicationFinding(marker: Partial<SimpleFindingMarkerContext>, translation?: LaypersonTranslation): boolean {
  const curatedText = findingText({ ...marker, pharmgkb: undefined, pharmgkb_annotations: undefined }, translation);
  return marker.variant_type === 'pharmacogenomic_snp'
    || /\b(?:clinical\s+PGx|medication|drug|dose|haplotype|star[- ]allele|HLA[-*]|hypersensitivity|warfarin|statin|clopidogrel|thiopurine|tacrolimus)\b/i.test(curatedText);
}

export function getSimpleDirectionLabel(
  marker: Partial<SimpleFindingMarkerContext>,
  translation?: LaypersonTranslation,
): string {
  const text = findingText(marker, translation);
  const drug = drugLabelForFinding(text);
  const direction = findingDirection(marker, translation);
  if (drug && direction === 'sensitivity') {
    return 'Possible sensitivity signal';
  }
  switch (direction) {
    case 'lower': return /warfarin/i.test(text) ? 'Lower-dose requirement tendency' : 'Lower outcome association in studies';
    case 'higher': return /warfarin/i.test(text) ? 'Higher-dose requirement tendency' : 'Higher outcome association in studies';
    case 'reduced': return 'Reduced-function component';
    case 'increased': return 'Increased-function component';
    case 'sensitivity': return 'Possible sensitivity signal';
    case 'risk': return 'Higher outcome association in studies';
    case 'protective': return 'Lower outcome association in studies';
    case 'context': return 'Direction varies by context';
    case 'unresolved': return 'Direction not established';
    case 'trait': return 'Trait-associated';
    default: return isMedicationFinding(marker, translation) ? 'Direction incomplete' : 'Direction not established';
  }
}

/** Direction badge only reflects a direction present in marker-specific copy. */
export function getReportEffectDirection(
  marker: SimpleFindingMarkerContext,
  translation: LaypersonTranslation,
): EffectDirection {
  switch (findingDirection(marker, translation)) {
    case 'risk': return 'risk';
    case 'protective': return 'protective';
    case 'context':
    case 'higher':
    case 'lower':
    case 'reduced':
    case 'increased':
    case 'sensitivity': return 'context_dependent';
    case 'trait': return 'trait';
    default: return 'unknown';
  }
}

/**
 * Build the first-screen title from the marker's actual authored direction.
 * This prevents named medication pathways from becoming opaque labels such
 * as “Warfarin response context” while avoiding phenotype claims from one SNP.
 */
export function getTransparentSimpleFindingTitle(
  marker: SimpleFindingMarkerContext,
  translation: LaypersonTranslation,
): string {
  const text = findingText(marker, translation);
  const drug = drugLabelForFinding(text);
  const direction = findingDirection(marker, translation);
  const hasIdentity = Boolean(marker.gene || marker.variant_name || marker.impact || marker.pharmgkb || marker.pharmgkb_annotations?.length);
  const authoredTitle = translation.plainTitle?.trim();
  const genericAuthoredTitle = /^(?:medication processing context|medication safety context|clinical review route|warfarin response context|warfarin dosing signal|statin medication context|clopidogrel response context|antidepressant response context|thiopurine medication context|chemotherapy medication context)$/i;
  const authoredTitleNamesPathway = Boolean(
    authoredTitle
      && !genericAuthoredTitle.test(authoredTitle)
      && ((marker.gene && authoredTitle.toLowerCase().includes(marker.gene.trim().toLowerCase()))
        || (drug && authoredTitle.toLowerCase().includes(drug.toLowerCase().split(' / ')[0]))),
  );
  if (translation.isFallback) {
    return getSimpleFindingTitle(translation.simpleImpact);
  }
  if (!hasIdentity) {
    const authoredTitle = translation.plainTitle?.trim();
    return authoredTitle && !titleNeedsSimplification(authoredTitle)
      ? authoredTitle
      : getSimpleFindingTitle(translation.simpleImpact);
  }

  if (authoredTitle && authoredTitleNamesPathway) return authoredTitle;

  if (drug && /warfarin/i.test(drug)) {
    if (direction === 'lower') return 'Warfarin dosing — lower-dose requirement signal';
    if (direction === 'higher') return 'Warfarin dosing — higher-dose requirement signal';
    return 'Warfarin dosing — direction incomplete from this result';
  }

  if (drug && direction === 'sensitivity') {
    return `${drug} — possible sensitivity signal`;
  }

  if (drug && /clopidogrel/i.test(drug)) {
    if (direction === 'reduced') return 'Clopidogrel — reduced activation tendency';
    if (direction === 'increased') return 'Clopidogrel — increased activation tendency';
    return 'Clopidogrel — response direction incomplete';
  }

  if (drug && /statin/i.test(drug)) {
    if (direction === 'sensitivity') return 'Statins — higher muscle-symptom susceptibility';
    if (direction === 'reduced') return 'Statins — reduced transport / higher exposure tendency';
    return 'Statins — response direction incomplete';
  }

  if (drug && /thiopurine/i.test(drug)) {
    if (direction === 'reduced') return 'Thiopurines — reduced-function toxicity signal';
    return 'Thiopurines — response direction incomplete';
  }

  if (drug && /fluoropyrimidine/i.test(drug)) {
    if (direction === 'reduced') return 'Fluoropyrimidines — reduced DPD-function toxicity signal';
    return 'Fluoropyrimidines — response direction incomplete';
  }

  if (!drug && direction === 'sensitivity' && isMedicationFinding(marker, translation)) {
    return `${marker.gene?.trim() || 'Medication safety'} — possible sensitivity signal`;
  }

  if (isMedicationFinding(marker, translation)) {
    if (direction === 'reduced') return `${drug || 'Medicine processing'} — reduced-function component`;
    if (direction === 'increased') return `${drug || 'Medicine processing'} — increased-function component`;
    if (direction === 'unresolved') return `${marker.gene?.trim() || 'Medication processing'} — direction unresolved from this SNP`;
    return 'Medication processing — direction incomplete from this result';
  }

  const topic = simpleTopicTitle(marker, translation);
  switch (direction) {
    case 'risk': return 'Higher association in studies — ' + topic;
    case 'protective': return 'Lower association in studies — ' + topic;
    case 'context': return `Direction varies by context — ${topic}`;
    case 'trait': return `Trait-associated — ${topic}`;
    default: return topic;
  }
}

/**
 * Keep gene symbols and locus identifiers in Technical data for Simple mode.
 * The authored wording remains unchanged in the resource and technical
 * fields; this helper only changes personal-facing summary labels.
 */
export function getSimpleFindingTitle(simpleImpact: string): string {
  const title = simpleImpact.trim();
  if (!title) return 'Genetic context marker';

  const withoutGeneSuffix = title
    .replace(/\s+\([^()]*\bgene(?:\s+region)?\b[^()]*\)\s*$/i, '')
    .trim();

  // Star-allele, haplotype, and HLA component names are useful in Clinical
  // mode but are not meaningful first-screen labels. Keep the Simple queue
  // focused on the medication question while the exact allele remains in
  // Technical data.
  if (/(?:allele|haplotype)\s+component|clinical\s+pgx|\bHLA[-*]|oxidative-medication-safety/i.test(withoutGeneSuffix)) {
    if (/warfarin/i.test(withoutGeneSuffix)) return 'Warfarin dosing signal';
    if (/statin|SLCO1B1/i.test(withoutGeneSuffix)) return 'Statin medication context';
    if (/clopidogrel/i.test(withoutGeneSuffix)) return 'Clopidogrel response context';
    if (/thiopurine|TPMT|NUDT15/i.test(withoutGeneSuffix)) return 'Thiopurine medication context';
    if (/fluorouracil|capecitabine|fluoropyrimidine|chemotherapy/i.test(withoutGeneSuffix)) return 'Chemotherapy medication context';
    if (/tacrolimus/i.test(withoutGeneSuffix)) return 'Tacrolimus response context';
    if (/SSRI|sertraline|fluoxetine|antidepressant/i.test(withoutGeneSuffix)) return 'Antidepressant response context';
    if (/HLA|hypersensitivity|safety/i.test(withoutGeneSuffix)) return 'Medication safety context';
    return 'Medication processing context';
  }

  const leadingTechnical = withoutGeneSuffix.match(
    /^((?:[A-Z]{2,}[A-Z0-9]*(?:\*[A-Z0-9]+)?(?:\/(?:[A-Z]{2,}[A-Z0-9]*(?:\*[A-Z0-9]+)?)|\/(?=[a-z]))?|[0-9]+p[0-9.]+))\s*(.+)$/,
  );

  if (!leadingTechnical || GENERIC_TITLE_PREFIXES.has(leadingTechnical[1])) {
    return humanizeSimpleTitle(withoutGeneSuffix);
  }

  return humanizeSimpleTitle(leadingTechnical[2].trim() || withoutGeneSuffix);
}

function compactSimpleText(text: string, fallback: string): string {
  const compact = text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .map(compactGuardrailSentence)
    .filter(Boolean)
    .join(' ');
  return compact || fallback;
}

function authoredMedicationSignal(
  marker: SimpleFindingMarkerContext,
  translation: LaypersonTranslation,
  text: string,
): string | null {
  const signal = translation.signal?.trim();
  if (!signal) return null;
  const gene = marker.gene?.trim().toLowerCase();
  const drug = drugLabelForFinding(text)?.toLowerCase().split(' / ')[0];
  const signalText = signal.toLowerCase();
  if (gene && signalText.includes(gene)) return signal;
  if (drug && signalText.includes(drug)) return signal;
  return null;
}

export interface SimpleFindingCopy {
  plain_title: string;
  direction_label: string;
  signal: string;
  why_it_matters: string;
  review_action: string;
  evidence_label: string;
  is_fallback: boolean;
}

function firstMeaningSentence(text: string): string {
  return text.split(/(?<=[.!?])\s+/)[0]?.trim() || text.trim();
}

function meaningAfterFirstSentence(text: string): string {
  const first = firstMeaningSentence(text);
  return text.slice(first.length).trim();
}

/** Keep evidence understandable without repeating the full evidence policy. */
export function getSimpleEvidenceLabel(evidenceTier: string): string {
  const tier = evidenceTier.trim().toUpperCase();
  if (/PHARMACOGENOMIC|DRUG|CLINICAL|HIGH.?STAKE|TIER\s*A\b/.test(tier)) return 'Clinical or medication evidence';
  if (/TIER\s*B\b|REPLICAT|STRONG/.test(tier)) return 'Replicated research signal';
  if (/TIER\s*C\b|MODERATE/.test(tier)) return 'Moderate research signal';
  if (/TIER\s*[DE]\b|LIMITED|EXPLOR/.test(tier)) return 'Early or limited research';
  return 'Research context';
}

/**
 * Normalize legacy two-field translations into the Simple-mode contract.
 * Authored structured fields win; the legacy meaning remains the source for
 * the useful signal when a resource has not migrated yet.
 */
export function getSimpleFindingCopy(
  marker: SimpleFindingMarkerContext,
  translation: LaypersonTranslation,
): SimpleFindingCopy {
  const compactMeaning = getCompactSimpleMeaning(translation);
  const sentence = firstMeaningSentence(compactMeaning);
  const remainder = meaningAfterFirstSentence(compactMeaning);
  const direction_label = getSimpleDirectionLabel(marker, translation);
  const plainTitle = getTransparentSimpleFindingTitle(marker, translation);
  const text = findingText(marker, translation);
  const direction = findingDirection(marker, translation);
  const warfarinMeaning = /warfarin/i.test(text) && direction === 'lower'
    ? 'This marker is associated with a lower warfarin dose requirement; the complete gene set, clinical factors, and INR determine the dose.'
    : /warfarin/i.test(text) && direction === 'higher'
      ? 'This marker is associated with a higher warfarin dose requirement; the complete gene set, clinical factors, and INR determine the dose.'
      : null;
  const medicationMeaning = !warfarinMeaning && isMedicationFinding(marker, translation)
    ? authoredMedicationSignal(marker, translation, text) || medicationSignal(marker, text, direction, drugLabelForFinding(text))
    : null;
  const authoredSignal = (translation.signal?.trim() && compactSimpleText(translation.signal, '')) || sentence || plainTitle;
  const signal = warfarinMeaning
    ? warfarinMeaning
    : medicationMeaning || (direction_label !== 'Direction incomplete' && /response context|medication processing|medication safety|one part of how/i.test(authoredSignal)
      ? `${direction_label}.`
      : authoredSignal);
  const whyItMatters = warfarinMeaning
    ? 'The complete CYP2C9, VKORC1, and CYP4F2 context plus INR monitoring are needed for clinical dosing.'
    : medicationMeaning && translation.whyItMatters?.trim()
    ? compactSimpleText(translation.whyItMatters, medicationMeaning)
    : translation.whyItMatters?.trim()
    ? compactSimpleText(translation.whyItMatters, signal)
    : remainder
    || (signal === plainTitle
      ? 'A useful context signal to compare with the related health measure, symptom pattern, or goal.'
      : signal);
  const reviewAction = translation.reviewAction?.trim() || getSimpleNextStep(marker, translation);

  return {
    plain_title: plainTitle,
    direction_label,
    signal,
    why_it_matters: whyItMatters,
    review_action: reviewAction,
    evidence_label: translation.evidenceLabel?.trim() || getSimpleEvidenceLabel(marker.evidence_tier),
    is_fallback: translation.isFallback === true,
  };
}

function medicationSignal(
  marker: Partial<SimpleFindingMarkerContext>,
  text: string,
  direction: FindingDirection,
  drug: string | null,
): string | null {
  const gene = marker.gene?.trim();
  if (drug && /clopidogrel/i.test(drug) && direction === 'reduced') {
    return 'This marker is associated with reduced clopidogrel activation.';
  }
  if (drug && /clopidogrel/i.test(drug) && direction === 'increased') {
    return 'This marker may contribute to faster clopidogrel activation.';
  }
  if (drug && /statin/i.test(drug) && direction === 'sensitivity') {
    return 'This marker is associated with higher statin-related muscle-symptom susceptibility.';
  }
  if (drug && /statin/i.test(drug) && direction === 'reduced') {
    return 'This marker is associated with reduced statin transport and higher exposure tendency.';
  }
  if (drug && /thiopurine/i.test(drug) && direction === 'reduced') {
    return 'This marker is associated with reduced thiopurine-processing function and higher toxicity susceptibility.';
  }
  if (drug && /fluoropyrimidine/i.test(drug) && direction === 'reduced') {
    return 'This marker is associated with reduced DPD function and higher fluoropyrimidine-toxicity susceptibility.';
  }
  if (direction === 'reduced' && gene) return `This marker is associated with reduced ${gene} function.`;
  if (direction === 'increased' && gene) return `This marker is associated with increased ${gene} function.`;
  if (direction === 'sensitivity') return 'This marker is associated with a possible medication-sensitivity signal.';
  return null;
}

const GENERIC_GUARDRAIL_PATTERNS = [
  /\bdoes not (?:diagnose|prove)\b/i,
  /\b(?:does not|do not|cannot|can't) (?:measure|establish|determine|define|set|predict|guarantee|confirm|diagnose)\b/i,
  /\b(?:is|are) (?:probabilistic|not deterministic)\b/i,
  /\bdoes not predict whether you have (?:a )?condition\b/i,
  /\bnot (?:a|an) (?:diagnosis|treatment|prescription)\b/i,
  /\b(?:requires|needs?) (?:a|an|the)?\s*(?:doctor|clinician|clinical|medical-grade|healthcare)\b.*\bbefore\b/i,
  /\bbefore making (?:health|medical) decisions\b/i,
];

const COMPACT_GUIDANCE_PREFIX = /(?:Do not make this change from raw DNA; confirm the finding clinically first:|Only consider after clinical confirmation and individualized advice:|Do not make this change unless symptoms, labs, or clinician guidance support it:|Consider only if symptoms, labs, or personal goals support it:|General health consideration, not a genotype-specific restriction:|General low-risk option, not a genotype prescription:)\s*/gi;

const SIMPLE_GUIDANCE_REWRITES: Array<[RegExp, string]> = [
  [/^Iron-containing foods.*$/i, 'Iron-rich foods, if they fit your diet'],
  [/^B12-containing foods.*$/i, 'B12-rich or fortified foods'],
  [/^Use measured B12 status.*$/i, 'Check B12 status before considering a supplement'],
  [/^A balanced eating pattern built around fiber-rich foods.*$/i, 'Fiber-rich foods, adequate protein, and minimally processed carbs'],
  [/^Regular physical activity progressed gradually.*$/i, 'Regular activity, adjusted for ability, symptoms, and recovery'],
  [/^Use a heart-healthy eating pattern.*$/i, 'Heart-healthy eating and regular activity'],
  [/^Review measured Lp\(a\).*$/i, 'Review lipids, blood pressure, and family history together'],
  [/^An exposure and symptom log.*$/i, 'Track exposures, timing, symptoms, and co-factors'],
  [/^Adequate protein and calcium-rich.*$/i, 'Adequate protein, calcium-rich foods, and safe resistance activity'],
  [/^Track low-trauma fractures.*$/i, 'Review fracture history, bone pain, hormone context, and family history'],
  [/^Use a symptom, stool, food, and medication log.*$/i, 'Track digestive symptoms, bleeding, fever, weight, and timing'],
  [/^Maintain adequate hydration.*$/i, 'Stay hydrated; get guidance before restrictive diets'],
  [/^Treating an iron-status marker.*$/i, "Don't treat an iron marker as a diagnosis"],
  [/^Starting or avoiding iron supplements.*$/i, "Don't change iron supplements based on fatigue or one SNP"],
  [/^Treating a FUT2.*$/i, "Don't treat a B12 marker as proof of deficiency"],
  [/^Using folate or an energy formula.*$/i, "Don't mask B12 symptoms with folate or energy formulas"],
  [/^Treating a common metabolic SNP.*$/i, "Don't treat a metabolic SNP as diabetes"],
  [/^Using a highly restrictive diet.*$/i, "Don't use restrictive diets to chase a genotype"],
  [/^Assuming a protective-leaning LDL.*$/i, "Don't skip lipid monitoring"],
  [/^Using a genotype as a substitute.*$/i, "Don't replace measured lipids with genotype"],
  [/^High-dose iodine or selenium.*$/i, 'Avoid high-dose iodine or selenium without guidance'],
  [/^Permanent food elimination.*$/i, "Don't eliminate foods or do challenges based only on DNA"],
  [/^Using a bone SNP.*$/i, "Don't use a bone SNP to diagnose or prescribe treatment"],
  [/^High-dose calcium.*$/i, 'Avoid high-dose bone supplements or abrupt treatment changes'],
  [/^Using an IBD-associated SNP.*$/i, "Don't use an IBD SNP to diagnose or choose treatment"],
  [/^Long-term restrictive diets.*$/i, "Don't use restrictive diets, probiotics, enzymes, or detox products as DNA treatment"],
];

/**
 * Remove repeated actionability framing from secondary Simple guidance lists.
 * The section heading provides the shared context; authored plan data remains
 * unchanged for clinical and AI consumers.
 */
export function getCompactGuidanceText(text: string): string {
  const compact = text.replace(COMPACT_GUIDANCE_PREFIX, '').trim();
  return SIMPLE_GUIDANCE_REWRITES.find(([pattern]) => pattern.test(compact))?.[1] ?? compact;
}

/** Keep Simple supplement rows readable while preserving the authored plan. */
export function getCompactSupplementName(name: string): string {
  const normalized = name.replace(/\s+/g, ' ').trim();
  if (/bone-health product/i.test(normalized)) return 'Bone-health supplement review';
  if (/\bIBD marker\b/i.test(normalized)) return 'IBD supplement review';

  const label = normalized
    .replace(/^(?:a|an|the)\s+/i, '')
    .replace(/^(?:review|consider|use|favor|avoid|do not use)\s+/i, '')
    .split(/\s+(?:only after|after reviewing|after|before|without|against|with)\b/i)[0]
    .replace(/[,;:.]+$/, '')
    .trim();

  return label && label.length <= 72 ? label : 'Targeted supplement review';
}

/** Remove repeated attribution and review framing from Simple supplement rows. */
export function getCompactSupplementReason(reason: string): string {
  return reason
    .replace(/Based on your [^;]+;\s*/gi, '')
    .replace(/Discuss with a clinician or pharmacist before starting:\s*/gi, '')
    .replace(/,?\s*(?:and\s+)?clinician or pharmacist guidance\b/gi, '')
    .replace(/\s+with a clinician or pharmacist\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;])/g, '$1')
    .trim();
}

function isGenericGuardrail(text: string): boolean {
  return GENERIC_GUARDRAIL_PATTERNS.some((pattern) => pattern.test(text));
}

function compactGuardrailSentence(sentence: string): string {
  const clauses = sentence
    .split(/;\s+/)
    .map((clause) => clause.trim())
    .filter(Boolean);
  const compactClauses = clauses
    .map((clause) => {
      if (!isGenericGuardrail(clause)) return clause;
      const boundary = clause.search(/\b(?:(?:it|this (?:marker|result|variant)) )?(?:does not|do not|cannot|can't) (?:diagnose|prove|establish|measure|determine|define|set|predict|guarantee|confirm)\b|\bis not an? (?:diagnosis|treatment|prescription)\b/i);
      // Keep a useful association clause when the generic boundary is only a
      // trailing clause. A sentence made entirely of a boundary is removed.
      if (boundary > 24) {
        return clause
          .slice(0, boundary)
          .replace(/(?:,\s*|;\s*|\s+)(?:but|and)\s+(?:it|this\s+(?:marker|result))\s*$/i, '')
          .replace(/(?:,\s*|;\s*|\s+)(?:but|and)\s*$/i, '')
          .replace(/[\s,;:]+$/, '')
          .trim();
      }
      return '';
    })
    .filter(Boolean);

  const compact = compactClauses.join('; ').trim();
  const terminal = sentence.trim().match(/[.!?]$/)?.[0];
  return compact && terminal && !/[.!?]$/.test(compact) ? `${compact}${terminal}` : compact;
}

/**
 * Keep the visible Simple card focused on the finding itself. Broad claim
 * boundaries remain available in the card's disclosure and in clinical/AI
 * outputs; this display helper removes only generic warning sentences or
 * semicolon clauses that would otherwise repeat the report-level notice.
 */
export function getCompactSimpleMeaning(translation: LaypersonTranslation): string {
  return compactSimpleText(translation.simpleMeaning, getSimpleFindingTitle(translation.simpleImpact));
}

/**
 * Keep the first-screen action queue to one useful sentence. The full authored
 * wording remains available on the finding card and in clinical/AI exports;
 * the queue only needs a short reason for why an item was surfaced.
 */
export function getCompactActionMeaning(translation: LaypersonTranslation): string {
  const compact = getCompactSimpleMeaning(translation);
  const firstSentence = compact.split(/(?<=[.!?])\s+/)[0]?.trim() || compact;
  const firstClause = firstSentence.split(/;\s+/)[0]?.trim() || firstSentence;
  return firstClause
    .replace(/^This\s+(?:(?:[A-Z][A-Z0-9]*(?:\/[A-Z][A-Z0-9]*)?)\s+)?(?:common\s+)?(?:marker|variant)\b/i, 'This finding')
    .replace(/^This\s+is\s+a\s+research-only\s+marker\b/i, 'This finding')
    .trim();
}

/**
 * Keep marker-specific next steps concise in the report. The shared app footer
 * carries the medication decision guardrail once, instead of repeating it on
 * every related marker card.
 */
export function getCompactSimpleReviewAction(action: string): string {
  const clauses = action
    .trim()
    .split(/(?:;\s+|(?<=[.!?])\s+)/)
    .map((clause) => clause.trim())
    .filter(Boolean)
    .filter((clause) => !/^(?:do not|don't|never)\s+(?:start|stop|change|adjust)\b[^.!?]{0,120}\b(?:from|based on|using)\s+(?:raw DNA|DNA alone|this (?:marker|result)|a single (?:marker|variant))\b[^.!?]*[.!?]*$/i.test(clause));
  const compact = clauses.join(' ');
  const terminal = action.trim().match(/[.!?]$/)?.[0];
  const punctuated = compact && terminal && !/[.!?]$/.test(compact) ? `${compact}${terminal}` : compact;
  return punctuated || 'Discuss this finding with a qualified healthcare professional.';
}

/**
 * Keep follow-up guidance at the section level in Simple mode. Individual
 * cards explain the signal; this one compact line gives the section a single
 * practical route without repeating the same review language on every card.
 */
export function getSimpleSectionFollowUp(
  markers: ReadonlyArray<Pick<EvaluatedMarker, 'confirm_with' | 'clinical_confirmation_required' | 'severity_class'>>,
): string | null {
  const followUps = Array.from(new Set(
    markers
      .flatMap((marker) => marker.confirm_with || [])
      .map((item) => item.replace(/[.;:]+$/, '').replace(/\s+/g, ' ').trim())
      .filter((item) => item.length > 3)
      .filter((item) => !/^(?:clinical|medical|doctor|clinician|healthcare|specialist)\s+(?:review|confirmation|testing|evaluation)$/i.test(item)),
  ));
  if (followUps.length === 0) return null;

  const visible = followUps.slice(0, 3);
  const summary = visible.length === 1
    ? visible[0]
    : `${visible.slice(0, -1).join(', ')}, or ${visible.at(-1)}`;
  const needsConfirmation = markers.some((marker) =>
    marker.clinical_confirmation_required || marker.severity_class === 'confirmation_required'
  );
  return `${needsConfirmation ? 'Confirm' : 'Review'} ${summary}.`;
}

/** Keep the primary Simple action consistent between cards and the dashboard queue. */
function compactFollowUpSummary(items: string[]): string | null {
  const followUps = items
    .map((item) => item.replace(/[.;:]+$/, '').trim())
    .filter(Boolean);
  if (followUps.length === 0) return null;

  const visibleFollowUps = followUps.slice(0, 3);
  const maxLength = 116;
  const visible: string[] = [];
  for (const item of visibleFollowUps) {
    const candidate = visible.length === 0 ? item : `${visible.join(', ')}, or ${item}`;
    if (candidate.length <= maxLength) {
      visible.push(item);
      continue;
    }
    if (visible.length === 0) {
      const clipped = item.slice(0, maxLength - 1).replace(/\s+\S*$/, '').trim();
      visible.push(`${clipped || item.slice(0, maxLength - 1)}…`);
    }
    break;
  }

  const omittedCount = followUps.length - visible.length;
  const summary = visible.length === 1
    ? visible[0]
    : `${visible.slice(0, -1).join(', ')}, or ${visible.at(-1)}`;
  return omittedCount > 0 ? `${summary} (+${omittedCount} more in details)` : summary;
}

export function getSimpleNextStep(
  marker: Pick<
    EvaluatedMarker,
    'clinical_confirmation_required' | 'severity_class' | 'confirm_with' | 'effect_direction'
  >,
  translation?: Pick<LaypersonTranslation, 'simpleNextStep'>,
): string {
  if (translation?.simpleNextStep) return translation.simpleNextStep;
  if (marker.clinical_confirmation_required || marker.severity_class === 'confirmation_required') {
    const followUp = compactFollowUpSummary(marker.confirm_with);
    return followUp ? `Confirm with ${followUp}.` : 'Review the related clinical test route.';
  }
  if (marker.confirm_with.length > 0) {
    const followUp = compactFollowUpSummary(marker.confirm_with);
    if (followUp) return `Review ${followUp}.`;
  }
  if (marker.severity_class === 'high_risk' || marker.severity_class === 'moderate_risk' || marker.severity_class === 'low_risk' || marker.effect_direction === 'risk') {
    return 'Compare with symptoms, history, and relevant labs.';
  }
  switch (marker.effect_direction) {
    case 'protective':
      return 'Use this as background context with your health history.';
    case 'context_dependent':
      return 'Consider diet, medications, and lifestyle context.';
    case 'trait':
      return 'Compare this with your lived experience.';
    default:
      return 'Review the details for personal relevance.';
  }
}

const SAFE_FALLBACK: LaypersonTranslation = {
  simpleImpact: "Effect direction unavailable",
  simpleMeaning:
    "The app does not have a verified, marker-specific effect direction or outcome for this result. This is not a personal risk finding.",
  signal: "No marker-specific effect direction or outcome is available to report.",
  whyItMatters: "Do not infer a condition, trait, or medication response from this result alone.",
  reviewAction: "No follow-up is indicated from this result alone.",
  evidenceLabel: "Interpretation unavailable",
  isFallback: true,
};

/**
 * Keep untranslated markers useful without leaking technical interpretation
 * text into Simple mode. A missing translation is a content-quality gap, not
 * permission to expose the clinical resource wording to casual users.
 */
export function getLaypersonTranslation(
  marker: Pick<
    EvaluatedMarker,
    "rsid" | "gene" | "impact" | "interpretation" | "raw_dna_limitation" | "clinical_confirmation_required" | "report_copy"
  > & IdentifierMarkerContext,
  translations: Record<string, LaypersonTranslation> = LAYPERSON_MAP,
): LaypersonTranslation {
  const packCopy = marker.report_copy;
  if (packCopy?.simple_impact?.trim() && packCopy.simple_meaning?.trim()) {
    return {
      direction: packCopy.direction,
      simpleImpact: packCopy.simple_impact,
      simpleMeaning: packCopy.simple_meaning,
      ...(packCopy.simple_next_step?.trim() ? { simpleNextStep: packCopy.simple_next_step } : {}),
      ...(packCopy.plain_title?.trim() ? { plainTitle: packCopy.plain_title } : {}),
      ...(packCopy.signal?.trim() ? { signal: packCopy.signal } : {}),
      ...(packCopy.why_it_matters?.trim() ? { whyItMatters: packCopy.why_it_matters } : {}),
      ...(packCopy.review_action?.trim() ? { reviewAction: packCopy.review_action } : {}),
      ...(packCopy.evidence_label?.trim() ? { evidenceLabel: packCopy.evidence_label } : {}),
    };
  }

  const explicit = translations[marker.rsid] || translations[marker.rsid.trim().toLowerCase()];
  if (explicit) return explicit;

  const template = getIdentifierTemplate(marker);
  if (template) {
    const name = identifierDisplayName(marker);
    return {
      simpleImpact: renderIdentifierTemplate(template.simpleImpact, name),
      simpleMeaning: renderIdentifierTemplate(template.simpleMeaning, name),
      ...(template.simpleNextStep ? { simpleNextStep: renderIdentifierTemplate(template.simpleNextStep, name) } : {}),
      ...(template.plainTitle ? { plainTitle: renderIdentifierTemplate(template.plainTitle, name) } : {}),
      ...(template.signal ? { signal: renderIdentifierTemplate(template.signal, name) } : {}),
      ...(template.whyItMatters ? { whyItMatters: renderIdentifierTemplate(template.whyItMatters, name) } : {}),
      ...(template.reviewAction ? { reviewAction: renderIdentifierTemplate(template.reviewAction, name) } : {}),
      ...(template.evidenceLabel ? { evidenceLabel: renderIdentifierTemplate(template.evidenceLabel, name) } : {}),
      isTemplate: true,
    };
  }

  if (marker.clinical_confirmation_required) {
    return {
      ...SAFE_FALLBACK,
      reviewAction: 'Only pursue condition-specific confirmation if symptoms, family history, or a clinician make it relevant.',
      evidenceLabel: 'Clinical follow-up',
    };
  }

  return { ...SAFE_FALLBACK };
}
