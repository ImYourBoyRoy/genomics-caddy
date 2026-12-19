import type {
  EvaluatedMarker,
  GeneratedReport,
  GenomeSample,
} from '../types/genomics';
import { clinicalActionabilityLine, effectEvidenceLines } from './effectEvidence';
import allergySensitivityCatalog from '../marker-packs/allergy_sensitivity_catalog.json';
import sourceRegistry from '../marker-packs/source_registry.json';
import { getTierInfo } from './evidence';
import { contextLabels } from './contextIndicators';
import {
  buildLabRequestListText,
  deriveActionablePlan,
  deriveAllergySensitivityGuidance,
} from './actionabilityEngine';
import { themesWithPolarity } from './recommendationThemes';
import type { RecommendationTheme } from './recommendationThemes.types';
import {
  buildConditionEvidenceSummaries,
  buildConditionCoverageSummaries,
  conditionDiagnosticCapabilityLabel,
  type ConditionEvidenceSummary,
} from './conditionEvidence';
import { getLaypersonTranslation, getSimpleFindingCopy } from './layperson';
import { plainReviewHeadline } from './plainReviewCopy';
import { formatProfileSexLabel } from './uiLabels';
import {
  clinicalStateLabel,
  inheritanceModelLabel,
  interpretationClassLabel,
  normalizeFindingSemantics,
} from './findingSemantics';
import type { PersonalSafetyContext } from './personalSafetyContext';
import type { ProfileContext } from './profileContext';
import { populatedReproductiveIntake } from './reproductiveIntake';
import { selectedReproductiveContextOption } from './reproductiveContext';
import {
  buildReportReferenceRegistry,
  type ReportReference,
} from './reportReferences';
import { dedupeWarnings, classifyWarnings } from './warningTaxonomy';
import {
  groupGenomeWideConditionAssociations,
  sectionConditionGroupsByRelevance,
} from './genomewideConditionDiscovery';
import { yourCopiesLabel } from './plainConditionCopy';
import { formatReferenceLine, scopeReferenceLines } from './reportReferenceScope';
import { plausibilityNote } from './genomewideConditionDiscovery';
import { buildClinicianSummary, renderClinicianSummaryMarkdown, reportedContextRows } from './clinicianSummary';
import {
  citedReferenceIds,
  countTiers,
  entriesOfTier,
  groupByReason,
  tierEntries,
  uniqueMarkers,
  type TieredEntry,
} from './exportTiers';

const RELEVANCE_EXPORT_LABELS: Record<string, string> = {
  may_be_relevant: 'May be relevant (the copy count fits an inherited pattern)',
  carrier: 'One-copy carrier pattern',
  unclear: 'Unclear or mixed evidence',
};
import aiPromptPolicy from '../marker-packs/ai_prompt_policy.json';
import type { ReportSummary } from './reportSummary.types';
import { renderAiSummaryMarkdown, renderPersonalSummaryMarkdown } from './rankedSummaryContext';
import {
  buildAssertionKey,
  callabilityStateForResult,
  callabilityStateLabel,
  orientationStateForResult,
  orientationStateLabel,
} from './callability';

export type ReportExportAudience = 'personal' | 'clinician' | 'ai';

export interface ReportExportOptions {
  audience: ReportExportAudience;
  report: GeneratedReport;
  sample: GenomeSample;
  /**
   * Deprecated compatibility field. AI and clinician audiences always include
   * raw calls; Personal remains summary-oriented regardless of this value.
   */
  includeRawGenotypes?: boolean;
  /** Explicit user context; never inferred from the DNA report. */
  reproductiveContext?: string;
  /** Explicit profile context kept separate from genetic findings in the export. */
  personalSafetyContext?: PersonalSafetyContext;
  /** Canonical profile dossier; used by bundled exports and Connected Chat. */
  profileContext?: ProfileContext;
  /**
   * The ranked "Your summary". Personal Markdown opens with it; AI Markdown carries the same ranked block
   * first; the AI JSON gets it as `ranked_summary`. The clinician handoff ignores it on purpose: it stays a
   * clinician document with no food advice. Absent: every export is unchanged.
   */
  summary?: ReportSummary;
}

interface ExportFinding {
  referenceIds: string[];
  section: string;
  title: string;
  direction?: string;
  plainMeaning: string;
  whyItMatters?: string;
  nextStep: string;
  evidence: string;
  uncertainty: string;
  gene?: string;
  rsid?: string;
  variant?: string;
  genotype?: string;
  normalizedGenotype?: string | null;
  effectAllele?: string;
  effectCount?: number | null;
  severity?: string;
  assertionStatus?: string;
  applicability?: string;
  clinicalConfirmation?: string;
  conditionLabel?: string;
  interpretationClass?: string;
  inheritanceModel?: string;
  clinicalState?: string;
  technicalInterpretation?: string;
  claimBoundary?: string;
  /** Published, source-checked effect sizes (exactly what each study measured); empty when none is recorded. */
  publishedEffects?: string[];
  /** What the result lets someone do (a named guideline step, confirm-then-discuss, or none established). */
  actionability?: string;
  callabilityState?: string;
  orientationState?: string;
  assertionKey?: string;
  /** Common or context-dependent signal with no confirmation request: rendered as a compact row, not a full card. */
  contextOnly?: boolean;
  /** The marker asks for a clinical confirmation test before anyone acts on it. */
  needsConfirmation?: boolean;
  /** A curator-confirmed large-effect risk marker (high_risk): a stronger signal, not a diagnosis. */
  strongSignal?: boolean;
}

const PRIVACY_WARNING = aiPromptPolicy.export_disclosures.privacy_warning;
const AI_REVIEW_INSTRUCTIONS = aiPromptPolicy.export_disclosures.ai_review_instructions;

/** Technical handoffs always retain the calls that produced their findings. */
export function audienceRequiresRawGenotypes(audience: ReportExportAudience): boolean {
  return audience === 'clinician' || audience === 'ai';
}

function clean(value: unknown, fallback = 'Not recorded'): string {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function safeFilePart(value: string): string {
  return clean(value, 'genome')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'genome';
}

function nextStepFor(marker: EvaluatedMarker): string {
  if (marker.assertion_status === 'NotEvaluated' || marker.severity_class === 'not_evaluated') {
    return 'This assertion was not scored because its allele or assay rule is not represented by the current evaluator; review the technical coverage before drawing a conclusion.';
  }
  if (marker.clinical_confirmation_required || marker.severity_class === 'confirmation_required') {
    return 'Discuss whether confirmatory clinical testing is appropriate before making health decisions.';
  }
  if (marker.confirm_with.length > 0) {
    return `Discuss the measured follow-up listed in the report: ${marker.confirm_with.join('; ')}.`;
  }
  if (marker.effect_direction === 'context_dependent') {
    return 'Add symptoms, medications, and diet to the profile context to refine this result.';
  }
  return 'Review alongside personal and family history.';
}

function uncertaintyFor(marker: EvaluatedMarker): string {
  if (marker.assertion_status === 'NotEvaluated' || marker.severity_class === 'not_evaluated') {
    return 'The raw call was not converted into a finding because this assertion lacks a matchable allele or assay-specific scoring rule.';
  }
  if (!marker.interpretation_allowed) {
    return 'The interpretation is blocked until the call or allele orientation is verified.';
  }
  if (marker.clinical_confirmation_required || marker.severity_class === 'confirmation_required') {
    return 'Consumer-array call; confirm with a clinical test before acting on it.';
  }
  return '';
}

/** The reader headline: names the subject first, so a raw "Higher in studies — ..." lead-in never reaches a person. */
function readerTitle(marker: EvaluatedMarker, simpleCopy: ReturnType<typeof getSimpleFindingCopy>): string {
  return plainReviewHeadline({ plain_title: simpleCopy.plain_title, gene: marker.gene, direction_label: simpleCopy.direction_label })
    || simpleCopy.plain_title;
}

function findingFor(
  section: string,
  marker: EvaluatedMarker,
  referenceIds: string[],
  audience: ReportExportAudience,
  includeRawGenotypes: boolean,
): ExportFinding {
  const simple = getLaypersonTranslation(marker);
  const simpleCopy = getSimpleFindingCopy(marker, simple);
  const tier = getTierInfo(marker.evidence_tier);
  const notEvaluated = marker.assertion_status === 'NotEvaluated' || marker.severity_class === 'not_evaluated';
  const finding: ExportFinding = {
    referenceIds,
    section,
    title: audience === 'personal' ? readerTitle(marker, simpleCopy) : `${marker.gene} ${clean(marker.variant_name, marker.rsid)}`,
    direction: notEvaluated ? 'Not evaluated' : simpleCopy.direction_label,
    plainMeaning: notEvaluated
      ? 'This assertion was not scored because the current evaluator does not have a matchable allele or assay-specific rule for it.'
      : simpleCopy.signal,
    whyItMatters: notEvaluated
      ? 'The row remains available for technical review and must not be treated as benign or negative.'
      : simpleCopy.why_it_matters,
    nextStep: notEvaluated
      ? nextStepFor(marker)
      : audience === 'personal' ? simpleCopy.review_action : nextStepFor(marker),
    evidence: `${tier.label} — ${tier.confidenceLabel}`,
    uncertainty: uncertaintyFor(marker),
  };

  // Identity and severity group and rank findings in every audience; the personal text never prints them.
  finding.gene = marker.gene;
  finding.rsid = marker.rsid;
  finding.severity = marker.severity_class;
  finding.contextOnly = isContextOnlyMarker(marker);
  finding.needsConfirmation = Boolean(marker.clinical_confirmation_required) || marker.severity_class === 'confirmation_required';
  finding.strongSignal = marker.severity_class === 'high_risk';

  if (audience !== 'personal') {
    const semantics = normalizeFindingSemantics(marker);
    finding.variant = marker.variant_name;
    finding.assertionStatus = marker.assertion_status;
    finding.assertionKey = marker.assertion_key || buildAssertionKey(marker);
    finding.callabilityState = callabilityStateLabel(
      marker.callability_state || callabilityStateForResult(marker.variant_type, marker.assertion_status),
    );
    finding.orientationState = orientationStateLabel(
      marker.orientation_state || orientationStateForResult(marker.assertion_status, marker.requires_orientation_verification),
    );
    finding.applicability = contextLabels(marker.context_tags, marker.sex_scope).join('; ')
      || 'All users unless context says otherwise';
    finding.clinicalConfirmation = marker.clinical_confirmation_required ? 'Discuss confirmation' : 'Not specifically required by this marker';
    finding.conditionLabel = semantics.condition_label || undefined;
    finding.interpretationClass = interpretationClassLabel(semantics.interpretation_class);
    finding.inheritanceModel = inheritanceModelLabel(semantics.inheritance_model);
    finding.clinicalState = clinicalStateLabel(semantics.clinical_state);
    finding.technicalInterpretation = marker.interpretation;
    const boundaries = dedupeWarnings(classifyWarnings([
      ...marker.do_not_claim,
      marker.raw_dna_limitation || '',
    ])).map((warning) => warning.text);
    finding.claimBoundary = boundaries.join('; ') || 'Interpret with the evidence and context shown in this report.';
    finding.effectAllele = marker.effect_allele;
    finding.publishedEffects = effectEvidenceLines(marker.effect_evidence);
    finding.actionability = clinicalActionabilityLine(marker.clinical_actionability) || undefined;
    finding.effectCount = marker.effect_count;
    if (includeRawGenotypes) {
      finding.genotype = marker.user_genotype;
      finding.normalizedGenotype = marker.normalized_genotype;
    }
  }

  return finding;
}

/** Labelled, self-reported context lines (placeholders included); shared by every audience and the print sheet. */
export function personalContextLines(options: Pick<ReportExportOptions, 'profileContext' | 'personalSafetyContext' | 'reproductiveContext'>): string[] {
  const profileContext = options.profileContext;
  const context = profileContext?.safety || options.personalSafetyContext;
  const selectedContext = selectedReproductiveContextOption(
    profileContext?.selectedReproductiveContext || options.reproductiveContext,
  )?.label;
  const lines = [
    `- Selected reproductive context: ${selectedContext || 'Not specified'}`,
    `- Medications (self-reported): ${context?.medications.map((value) => clean(value)).join('; ') || 'None recorded'}`,
    `- Supplements / OTC products (self-reported): ${context?.supplements.map((value) => clean(value)).join('; ') || 'None recorded'}`,
    `- Allergies / intolerances (self-reported): ${context?.allergies.map((value) => clean(value)).join('; ') || 'None recorded'}`,
    `- Symptoms and timing (self-reported): ${context?.symptoms.map((value) => clean(value)).join('; ') || 'None recorded'}`,
    `- Recent labs / clinician findings (self-reported): ${context?.labObservations.map((value) => clean(value)).join('; ') || 'None recorded'}`,
  ];
  if (profileContext) {
    if (profileContext.biologicalSexOverride) {
      const label = profileContext.biologicalSexOverride === 'female' ? 'Female' : 'Male';
      lines.unshift(`- Profile sex (set by you): ${label}`);
    }
    const notes = profileContext.notes;
    if (notes.goals) lines.push(`- Goals (self-reported): ${clean(notes.goals)}`);
    if (notes.challenges) lines.push(`- Challenges and symptoms (self-reported): ${clean(notes.challenges)}`);
    if (notes.relevantBodySystems) lines.push(`- Relevant body systems / life context (self-reported): ${clean(notes.relevantBodySystems)}`);
    if (notes.diet) lines.push(`- Diet pattern (self-reported): ${clean(notes.diet)}`);
    if (notes.diagnoses) lines.push(`- Diagnoses or working diagnoses (self-reported): ${clean(notes.diagnoses)}`);
    if (notes.supportiveTests) lines.push(`- Supportive tests / clinician findings (self-reported): ${clean(notes.supportiveTests)}`);
    if (notes.reproductiveHormoneContext) lines.push(`- Additional hormone / reproductive notes (self-reported): ${clean(notes.reproductiveHormoneContext)}`);
  }
  const intake = populatedReproductiveIntake(context?.reproductiveIntake);
  if (intake.length > 0) {
    lines.push(...intake.map(({ field, value }) => `- ${field.label} (self-reported): ${clean(value)}`));
  }
  if (context?.cycleDiary?.length) {
    lines.push(`- Cycle or symptom diary: ${context.cycleDiary.length} self-reported observation${context.cycleDiary.length === 1 ? '' : 's'}`);
  }
  const dietary = context?.dietaryProfile;
  if (dietary) {
    lines.push(`- Confirmed food allergies: ${dietary.allergies_confirmed.map((value) => clean(value)).join('; ') || 'None recorded'}`);
    lines.push(`- Suspected food reactions: ${dietary.allergies_suspected.map((value) => clean(value)).join('; ') || 'None recorded'}`);
    lines.push(`- Explicit food exclusions: ${dietary.hard_exclusions.map((value) => clean(value)).join('; ') || 'None recorded'}`);
  }
  return lines;
}

/** Only what was actually reported; empty placeholders add nothing for any reader. */
function renderPersonalContext(options: ReportExportOptions): string {
  const rows = reportedContextRows(personalContextLines(options));
  if (rows.length === 0) {
    return [
      '## Explicit personal context',
      '',
      options.audience === 'personal'
        ? 'Nothing added yet. Adding your symptoms, medications, labs, and goals in the app’s Context section makes this report specific to you.'
        : 'No self-reported context was provided.',
    ].join('\n');
  }
  return [
    '## Explicit personal context',
    '',
    'Self-reported by the profile owner.',
    '',
    ...rows.map((row) => `- ${row.label}: ${row.value}`),
  ].join('\n');
}

function conditionBasisLabel(summary: ConditionEvidenceSummary): string {
  const basis = [summary.genes.join(', '), summary.rsids.join(', ')].filter(Boolean);
  return basis.length > 0 ? basis.join(' · ') : 'matched marker findings in this report';
}

function renderConditionSummary(summary: ConditionEvidenceSummary, audience: ReportExportAudience): string {
  const combinationEstimates = (summary.genetic_combination?.effect_evidence || []).map((evidence) => {
    const measure = evidence.measure === 'OR' ? 'odds ratio'
      : evidence.measure === 'RR' ? 'risk ratio'
        : evidence.measure === 'HR' ? 'hazard ratio'
          : evidence.measure;
    const adjustment = evidence.covariate_adjustment ? ` ${evidence.covariate_adjustment}.` : '';
    return `- Population study estimate: ${measure} ${evidence.estimate.toFixed(2)} (95% CI ${evidence.ci_low.toFixed(2)}–${evidence.ci_high.toFixed(2)}) for ${evidence.phenotype}, compared with ${evidence.comparison}. Population: ${evidence.population}.${adjustment} This is not an individual probability or lifetime risk.`;
  });
  const lines = [
    `### ${summary.label}`,
    ...(summary.genetic_combination
      ? [`- Matched combination: ${summary.genetic_combination.matched_pattern_label} across ${summary.genetic_combination.locus_count} verified loci. This is a population association, not an individual probability.`]
      : [`- Matched DNA basis: ${conditionBasisLabel(summary)}. Marker-panel membership is not an individual disease-risk estimate.`]),
    `- Association context: ${summary.plain_meaning}`,
    ...combinationEstimates,
    `- Look into: ${summary.clinical_route}`,
    `- Evidence: ${summary.evidence_label}; ${summary.direction_summary}`,
    `- Clinical capability: ${conditionDiagnosticCapabilityLabel(summary.diagnostic_capability)}`,
    ...(summary.genetic_combination?.sources.length
      ? [`- Model sources: ${summary.genetic_combination.sources.map((source) => source.url
        ? `[${source.name}](${source.url})`
        : source.name).join('; ')}`]
      : []),
  ];
  if (audience !== 'personal') {
    lines.push(
      `- Genes: ${summary.genes.join(', ') || 'Not recorded'}`,
      `- Matched markers: ${summary.rsids.join(', ') || 'Not recorded'}`,
      ...(summary.genetic_combination
        ? [`- Combination model: ${summary.genetic_combination.model_label} (${summary.genetic_combination.model_type}: ${summary.genetic_combination.matched_component_labels.join(', ')})`]
        : []),
      ...(summary.interpretation_classes?.length
        ? [`- Interpretation classes: ${summary.interpretation_classes.join(', ')}`]
        : []),
      ...(summary.inheritance_models?.length
        ? [`- Inheritance models: ${summary.inheritance_models.join(', ')}`]
        : []),
      ...(summary.clinical_states?.length
        ? [`- Clinical states: ${summary.clinical_states.join(', ')}`]
        : []),
      `- Reference IDs: ${summary.reference_ids.join(', ') || 'None recorded'}`,
    );
  }
  return lines.join('\n');
}

function renderConditionEvidence(report: GeneratedReport, audience: ReportExportAudience): string {
  const summaries = deriveActionablePlan(report).conditionEvidence;
  if (summaries.length === 0) {
    return '## Condition-linked DNA findings\n\nNo curated condition-linked marker group matched in this report. This does not rule out a condition.';
  }
  return [
    '## Condition-linked DNA findings',
    '',
    'These groups connect matched, allele-aligned DNA findings to curated health topics. A marker match is not a diagnosis or individual disease probability. A genetic-combination result requires the full defined genotype pattern and still does not provide an individual disease probability.',
    '',
    summaries.map((summary) => renderConditionSummary(summary, audience)).join('\n\n'),
  ].join('\n');
}

const MULTI_CONDITION_LABEL = /^\d+ conditions?$/i;
const MAX_RCV_ACCESSIONS = 3;
const PERSONAL_RECORD_LIMIT = 10;
const FALSE_ALARM_NOTE = 'These are database matches, not diagnoses. On consumer DNA arrays, rare “pathogenic” calls are often false alarms, so confirm any of them with a clinical test before drawing a conclusion.';

/** ClinVar sometimes labels a variant only by how many conditions it lists, e.g. "6 conditions". */
function readableLabel(label: string): string {
  const text = clean(label);
  return MULTI_CONDITION_LABEL.test(text) ? 'Multiple conditions listed by ClinVar' : text;
}

function readableAlleleMatch(value: string): string {
  const labels: Record<string, string> = {
    matched: 'matched',
    not_verifiable: 'could not be verified',
    not_matched: 'did not match',
    unverified: 'could not be verified',
  };
  return labels[value] ?? value.replace(/_/g, ' ');
}

function limitedList(values: string[], limit: number): string {
  if (values.length <= limit) return values.join(', ');
  return `${values.slice(0, limit).join(', ')} (+${values.length - limit} more)`;
}

function renderCatalogAssociations(report: GeneratedReport, audience: ReportExportAudience = 'ai'): string {
  const all = deriveActionablePlan(report).catalogAssociations;
  // The same relationship can be reported once per pack or per ClinVar label; show it once.
  const seen = new Set<string>();
  const associations = all.filter((association) => {
    const key = [readableLabel(association.label), association.association_is, association.rsids.join(','), association.clinical_significance ?? ''].join('|').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (associations.length === 0) {
    return [
      '## Catalog-linked conditions, traits & medication responses',
      '',
      'No named links from the available local ClinVar, GWAS Catalog, or ClinGen records were found for called markers. This can reflect catalog coverage or sync limits; it is not a negative disease result.',
    ].join('\n');
  }
  if (audience === 'personal') {
    const shown = associations.slice(0, PERSONAL_RECORD_LIMIT);
    return [
      '## Catalog-linked conditions, traits & medication responses',
      '',
      'Matches between your markers and public research and clinical databases. Each names its source; they are different kinds of evidence.',
      '',
      ...shown.map((association) => {
        const where = [limitedList(association.genes, 3), limitedList(association.rsids, 3)].filter(Boolean).join(' · ');
        const significance = association.clinical_significance ? ` — ${association.clinical_significance}` : '';
        return `- **${readableLabel(association.label)}** (${association.source_type}; ${where})${significance}`;
      }),
      ...(associations.length > shown.length ? ['', `Showing ${shown.length} of ${associations.length}. The clinician and AI exports list them all.`] : []),
      '',
      FALSE_ALARM_NOTE,
    ].join('\n');
  }
  return [
    '## Catalog-linked conditions, traits & medication responses',
    '',
    'Each link names its source and scope: ClinVar variant assertions, GWAS locus–trait statistics, ClinGen gene–disease validity, and pharmacogenomic response annotations are different evidence types.',
    '',
    ...associations.slice(0, 30).flatMap((association) => [
      `### ${readableLabel(association.label)}`,
      `- Relationship: ${association.association_is} (${association.association_scope}-level) · ${association.relationship_label}`,
      `- Source: ${association.source_type} · ${association.marker_count} called ${association.marker_count === 1 ? 'marker' : 'markers'}`,
      `- Evidence: ${association.evidence_summary}`,
      ...(association.clinical_significance ? [`- Clinical significance: ${association.clinical_significance}`] : []),
      ...(association.review_statuses?.length
        ? [`- Review status: ${association.review_statuses.join(', ')}`]
        : []),
      ...(association.allele_match ? [`- Allele match: ${readableAlleleMatch(association.allele_match)}`] : []),
      ...(association.condition_specific_assertion_available === false
        ? ['- Granularity: ClinVar variant summary; the local index does not retain the condition-specific RCV assertion.']
        : []),
      ...(association.rcv_accessions?.length
        ? [`- RCV accessions on source row (not mapped per condition): ${limitedList(association.rcv_accessions, MAX_RCV_ACCESSIONS)}`]
        : []),
      ...(association.classification ? [`- Gene–disease validity: ${association.classification}`] : []),
      ...(association.best_p_value != null ? [`- Best reported p-value: ${association.best_p_value}`] : []),
      ...(association.study_accessions?.length ? [`- Study accessions: ${association.study_accessions.join(', ')}`] : []),
      `- Genes: ${association.genes.join(', ') || 'Not recorded'}`,
      `- Markers: ${association.rsids.join(', ') || 'Not recorded'}`,
      `- Source record IDs: ${association.record_ids.join(', ') || 'Not recorded'}`,
      `- Reference IDs: ${association.reference_ids.join(', ') || 'Not recorded'}`,
      ...association.source_urls.slice(0, 3).map((url) => `- Source URL: ${url}`),
      '',
    ]),
    ...(associations.length > 30 ? [`Showing 30 of ${associations.length} links; the structured JSON keeps links for notable markers and every ClinVar and ClinGen record.`] : []),
  ].join('\n').trim();
}

function renderGenomewideConditionDiscovery(report: GeneratedReport, audience: ReportExportAudience = 'ai'): string {
  const discovery = report.genomewide_clinvar;
  if (!discovery) return '';
  const groups = sectionConditionGroupsByRelevance(groupGenomeWideConditionAssociations(discovery.associations))
    .flatMap((section) => section.groups);
  const header = [
    '## ClinVar condition records matched to DNA markers',
    '',
    'Each entry is one condition at one exact DNA marker. These are lab-submitted database records, not diagnoses. Variant-wide classifications may be broader than the named condition. Somatic/oncogenic and benign-consensus variants are excluded; rare array calls require clinical confirmation.',
    '',
  ];
  if (!discovery.local_index_ready) {
    return [...header, 'Local ClinVar variant and submission indexes were not both ready for this report.'].join('\n');
  }
  if (groups.length === 0) {
    return [
      ...header,
      `No qualifying exact-allele condition submissions were reported. ${discovery.genotypes_scanned.toLocaleString()} imported calls were available for scanning; this does not rule out a condition.`,
    ].join('\n');
  }
  if (audience === 'personal') {
    // Entries the lab left unnamed carry nothing a reader can act on; the technical exports keep them.
    const named = groups.filter((group) => !/not supplied/i.test(group.condition) && group.plausibility === 'plausible');
    const setAside = groups.filter((group) => group.plausibility !== 'plausible').length;
    const unique = new Map(named.map((group) => [`${clean(group.condition).toLowerCase()}|${clean(group.rsid)}`, group]));
    const shown = [...unique.values()].slice(0, PERSONAL_RECORD_LIMIT);
    return [
      '## ClinVar condition records matched to DNA markers',
      '',
      `${new Set(named.map((group) => group.rsid)).size} of your markers match a credible ClinVar record that names a condition.`,
      '',
      ...shown.map((group) =>
        `- **${clean(group.condition)}** — ${clean(group.rsid)}${group.geneSymbol ? ` (${clean(group.geneSymbol)})` : ''}: ${RELEVANCE_EXPORT_LABELS[group.relevance] ?? 'Unclear'}; ${yourCopiesLabel(group.copyCount)}`),
      ...(setAside > 0
        ? ['', `${setAside} ${setAside === 1 ? 'record was' : 'records were'} set aside because the call is implausible for a consumer DNA array or its frequency could not be checked. The clinician and AI exports list them.`]
        : []),
      ...(unique.size > shown.length
        ? ['', `Showing ${shown.length} of ${unique.size} credible records. The clinician and AI exports list them all, including records where the lab did not name the condition.`]
        : []),
      '',
      FALSE_ALARM_NOTE,
    ].join('\n');
  }
  return [
    ...header,
    `- Exact matched variants: ${discovery.exact_variant_count}`,
      `- Matched marker-and-condition entries: ${groups.length}`,
      `- Allele/build handling: ${clean(discovery.allele_orientation)}`,
      '',
    ...groups.slice(0, 40).flatMap((group) => [
      `### ${clean(group.condition)} — ${clean(group.rsid)}${group.geneSymbol ? ` (${clean(group.geneSymbol)} gene)` : ''}`,
      `- Relevance: ${RELEVANCE_EXPORT_LABELS[group.relevance] ?? 'Unclear'}`,
      `- Copies: ${yourCopiesLabel(group.copyCount)}; inheritance: ${group.inheritance.length ? group.inheritance.map((mode) => clean(mode)).join(' / ') : 'not consistently listed'}`,
      ...(plausibilityNote(group.plausibility) ? [`- Call credibility: ${plausibilityNote(group.plausibility)}`] : []),
      `- Record type: ${group.associationKind === 'risk_factor' ? 'risk factor' : group.associationKind === 'mixed' ? 'mixed condition and risk-factor records' : 'condition link'}`,
      ...(group.variantSummaryConflict ? ['- ClinVar reports conflicting submissions in its overall variant summary; those submissions may not be about this exact condition.'] : []),
      ...group.assertions.slice(0, 5).map((assertion) =>
        `- Lab report ${clean(assertion.scv_accession)}: ${clean(assertion.clinical_significance)}; ${clean(assertion.review_status)}; variant-wide summary (not condition-specific): ${clean(assertion.variant_summary_clinical_significance)}; ${clean(assertion.origin_status)}; [Open ClinVar record](${clean(assertion.source_url)})`
      ),
      ...(group.assertions.length > 5 ? [`- ${group.assertions.length - 5} additional lab reports are included in the structured report JSON.`] : []),
      '',
    ]),
    ...(groups.length > 40 ? [`${groups.length - 40} additional marker-and-condition entries are included in the structured report JSON.`] : []),
    ...(discovery.omitted_association_count > 0
      ? [`The source association list was capped; ${discovery.omitted_association_count} matching submissions were omitted from this report payload.`]
      : []),
  ].join('\n');
}

function renderConditionCoverage(report: GeneratedReport): string {
  const matchedConditionIds = new Set(buildConditionEvidenceSummaries(report).map((summary) => summary.id));
  const summaries = buildConditionCoverageSummaries(report)
    .filter((summary) => matchedConditionIds.has(summary.id));
  const lines = [
    '## Condition coverage',
    '',
    'Counts are limited to condition routes with matched evidence in this report. They describe panel coverage, not disease probability.',
    '',
  ];
  if (summaries.length === 0) {
    lines.push('No named condition route had matched evidence in this report.');
    return lines.join('\n').trim();
  }
  for (const summary of summaries) {
    lines.push(
      `### ${summary.label}`,
      `- Status: ${summary.status}`,
      `- Indicators: ${summary.available_indicator_count} available of ${summary.coded_indicator_count}; ${summary.callable_indicator_count} callable; ${summary.matched_indicator_count} aligned`,
      `- Not aligned: ${summary.non_aligned_indicator_count}; not present: ${summary.not_present_indicator_count}; unknown: ${summary.unknown_indicator_count}; blocked: ${summary.blocked_indicator_count}; unsupported: ${summary.not_callable_indicator_count}; absent from report: ${summary.missing_indicator_count}`,
      `- Clinical capability: ${conditionDiagnosticCapabilityLabel(summary.diagnostic_capability)}`,
      `- Route: ${summary.clinical_route}`,
      '',
    );
  }
  return lines.join('\n').trim();
}

/** Lay title plus the gene, so two results about the same pathway stay distinguishable and match the clinician copy. */
function personalTitle(finding: ExportFinding): string {
  const gene = (finding.gene || '').trim();
  return gene && !finding.title.toLowerCase().includes(gene.toLowerCase()) ? `${finding.title} (${gene})` : finding.title;
}

function plainEvidence(evidence: string): string {
  const parts = evidence.split(' — ');
  return parts[parts.length - 1] || evidence;
}

function sameText(a: string | undefined, b: string | undefined): boolean {
  const norm = (value: string | undefined) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return norm(a) === norm(b);
}

function asSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const capitalised = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(capitalised) ? capitalised : `${capitalised}.`;
}

function alsoSeen(sections: string[]): string {
  if (sections.length === 0) return '';
  const shown = sections.slice(0, 2).join(', ');
  return `; also seen under ${shown}${sections.length > 2 ? ` and ${sections.length - 2} more` : ''}`;
}

/**
 * One line per result for everything that does not need a clinician: meaning, then why, never the
 * same sentence twice. Results that share identical wording (a pathway-level explanation) merge
 * into one line that lists their genes, so the same sentence is not printed once per gene.
 */
function renderPersonalBullets(groups: FindingGroup[]): string[] {
  const merged = new Map<string, { group: FindingGroup; genes: string[]; also: Set<string> }>();
  for (const group of groups) {
    const { primary, extras } = group;
    const why = primary.whyItMatters && !sameText(primary.whyItMatters, primary.plainMeaning) ? primary.whyItMatters : '';
    const key = [primary.title, primary.plainMeaning, why].join('\u0000');
    const entry = merged.get(key) ?? { group, genes: [], also: new Set<string>() };
    if (primary.gene && !entry.genes.includes(primary.gene)) entry.genes.push(primary.gene);
    for (const extra of extras) if (extra.section !== primary.section) entry.also.add(extra.section);
    merged.set(key, entry);
  }
  return [...merged.values()].map(({ group, genes, also }) => {
    const { primary } = group;
    const why = primary.whyItMatters && !sameText(primary.whyItMatters, primary.plainMeaning) ? ` ${asSentence(primary.whyItMatters)}` : '';
    const title = genes.length > 1 ? `${primary.title} (${genes.join(', ')})` : personalTitle(primary);
    return `- **${title}** — ${asSentence(primary.plainMeaning)}${why} (${plainEvidence(primary.evidence)}${alsoSeen([...also])})`;
  });
}

/**
 * Personal layout: results that deserve a clinician's attention lead with full cards;
 * every other result is one line, grouped by area, so nothing is repeated or buried.
 */
function renderPersonalFindings(findings: ExportFinding[]): string {
  if (findings.length === 0) return ['## Findings', '', 'No evaluated findings were available.'].join('\n');
  const groups = groupFindings(findings);
  const discuss = groups.filter((group) => group.primary.needsConfirmation || group.primary.strongSignal);
  const rest = groups.filter((group) => !group.primary.needsConfirmation && !group.primary.strongSignal);
  const confirmCount = discuss.filter((group) => group.primary.needsConfirmation).length;
  const strongCount = discuss.length - confirmCount;
  const out: string[] = ['## Findings', ''];
  if (discuss.length > 0) {
    const parts = [
      confirmCount > 0 ? `${confirmCount} ${confirmCount === 1 ? 'asks' : 'ask'} for confirmation with a clinical test before anyone acts on ${confirmCount === 1 ? 'it' : 'them'} (a consumer DNA file can miss or mis-read a variant)` : '',
      strongCount > 0 ? `${strongCount} ${strongCount === 1 ? 'is' : 'are'} the strongest susceptibility ${strongCount === 1 ? 'signal' : 'signals'} here: two copies of a variant whose published effect is large (about twofold or more for the stated condition), a stronger signal that is still not a diagnosis` : '',
    ].filter(Boolean);
    out.push(
      '### Worth discussing with a clinician',
      '',
      `${discuss.length} ${discuss.length === 1 ? 'result stands' : 'results stand'} out: ${parts.join('; ')}.`,
      '',
      discuss.map((group, index) => renderPersonalFinding(group.primary, index)).join('\n\n'),
    );
  }
  if (rest.length > 0) {
    const bySection = new Map<string, FindingGroup[]>();
    for (const group of rest) {
      const list = bySection.get(group.primary.section) ?? [];
      list.push(group);
      bySection.set(group.primary.section, list);
    }
    out.push(
      ...(discuss.length > 0 ? [''] : []),
      '### Other results, by area',
      '',
      'These are common variants or context-dependent signals. They describe tendencies in large groups, not what will happen to you.',
    );
    for (const [section, list] of bySection) out.push('', `#### ${section}`, '', ...renderPersonalBullets(list));
  }
  return out.join('\n');
}

function renderPersonalFinding(finding: ExportFinding, index: number): string {
  return [
    `#### ${index + 1}. ${personalTitle(finding)}`,
    `- Area: ${finding.section}`,
    ...(finding.direction ? [`- Direction: ${finding.direction}`] : []),
    ...(finding.needsConfirmation ? ['- Confirmation: ask a clinician to confirm this with a clinical test before acting on it'] : []),
    `- What this might mean: ${finding.plainMeaning}`,
    ...(finding.whyItMatters && !sameText(finding.whyItMatters, finding.plainMeaning) ? [`- Why it may matter: ${finding.whyItMatters}`] : []),
    `- Evidence context: ${finding.evidence}`,
    `- Next helpful step: ${finding.nextStep}`,
    `- References: ${finding.referenceIds.join(', ') || 'None recorded'}`,
  ].join('\n');
}

/** Values every clinician finding shares unless it says otherwise; printed once, then omitted per finding. */
const CLINICIAN_FIELD_DEFAULTS = {
  clinicalState: 'Not determined from this DNA result',
  inheritanceModel: 'Not established',
  applicability: 'All users unless context says otherwise',
  orientationState: 'Orientation check not required',
  callabilityState: 'Callable by this evaluator',
  assertionStatus: 'Verified',
} as const;

function renderTechnicalFinding(
  finding: ExportFinding,
  index: number,
  audience: ReportExportAudience = 'ai',
  extras: ExportFinding[] = [],
): string {
  const compact = audience === 'clinician';
  const differs = (value: string | undefined, fallback: string): value is string =>
    Boolean(value) && (!compact || value !== fallback);
  return [
    `### ${index}. ${finding.gene} — ${finding.rsid}`,
    `- Section: ${finding.section}`,
    `- Variant: ${finding.variant}`,
    ...(finding.conditionLabel ? [`- Condition/topic: ${finding.conditionLabel}`] : []),
    `- Interpretation class: ${finding.interpretationClass}`,
    ...(differs(finding.inheritanceModel, CLINICIAN_FIELD_DEFAULTS.inheritanceModel) ? [`- Inheritance model: ${finding.inheritanceModel}`] : []),
    ...(differs(finding.clinicalState, CLINICIAN_FIELD_DEFAULTS.clinicalState) ? [`- Clinical state: ${finding.clinicalState}`] : []),
    ...(differs(finding.applicability, CLINICIAN_FIELD_DEFAULTS.applicability) ? [`- Applicability: ${finding.applicability}`] : []),
    `- Severity class: ${finding.severity}`,
    ...(differs(finding.assertionStatus, CLINICIAN_FIELD_DEFAULTS.assertionStatus) ? [`- Assertion status: ${finding.assertionStatus}`] : []),
    ...(audience === 'ai' ? [`- Assertion key: ${finding.assertionKey}`] : []),
    ...(differs(finding.callabilityState, CLINICIAN_FIELD_DEFAULTS.callabilityState) ? [`- Callability: ${finding.callabilityState}`] : []),
    ...(differs(finding.orientationState, CLINICIAN_FIELD_DEFAULTS.orientationState) ? [`- Orientation: ${finding.orientationState}`] : []),
    `- Evidence: ${finding.evidence}`,
    ...(finding.direction ? [`- Plain-language direction: ${finding.direction}`] : []),
    `- Effect allele / count: ${finding.effectAllele} / ${finding.effectCount ?? 'Not recorded'}`,
    `- Clinical confirmation: ${finding.clinicalConfirmation}`,
    ...(finding.genotype ? [`- Raw genotype call: ${finding.genotype}`] : []),
    ...(finding.normalizedGenotype && finding.normalizedGenotype !== finding.genotype ? [`- Normalized genotype: ${finding.normalizedGenotype}`] : []),
    // Lay wording is category-level filler for a clinician; the technical interpretation carries the substance.
    ...(compact ? [] : [`- Plain-language meaning: ${finding.plainMeaning}`]),
    ...(!compact && finding.whyItMatters ? [`- Why it may matter: ${finding.whyItMatters}`] : []),
    ...(finding.actionability ? [`- Clinical actionability: ${finding.actionability}`] : []),
    ...(finding.publishedEffects?.length ? [`- Published effect size${finding.publishedEffects.length > 1 ? 's' : ''}: ${finding.publishedEffects.join(' | ')}`] : []),
    `- Technical interpretation: ${finding.technicalInterpretation}`,
    `- Claim boundary: ${finding.claimBoundary}`,
    `- Next helpful step: ${finding.nextStep}`,
    ...(finding.uncertainty ? [`- Uncertainty: ${finding.uncertainty}`] : []),
    `- Reference IDs: ${finding.referenceIds.join(', ') || 'None recorded'}`,
    ...renderAlsoAssessed(finding, extras),
  ].join('\n');
}

/** A variant asserted by several packs is one finding with the other assessments listed beneath it. */
function renderAlsoAssessed(primary: ExportFinding, extras: ExportFinding[]): string[] {
  if (extras.length === 0) return [];
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const extra of extras) {
    const sameInterpretation = extra.technicalInterpretation === primary.technicalInterpretation;
    const line = `  - ${extra.section} — ${clean(extra.variant)}${sameInterpretation ? '' : `: ${clean(extra.technicalInterpretation)}`}`;
    if (!seen.has(line)) {
      seen.add(line);
      lines.push(line);
    }
  }
  return ['- Also assessed in other packs:', ...lines];
}

interface FindingGroup {
  primary: ExportFinding;
  extras: ExportFinding[];
}

/** Groups by gene and marker; the most actionable assertion leads, and references are merged. */
function groupFindings(findings: ExportFinding[]): FindingGroup[] {
  const groups = new Map<string, FindingGroup>();
  for (const finding of sortByActionability(findings)) {
    const key = `${finding.gene}|${finding.rsid}`;
    const group = groups.get(key);
    if (group) {
      group.extras.push(finding);
      group.primary.referenceIds = [...new Set([...group.primary.referenceIds, ...finding.referenceIds])];
    } else {
      groups.set(key, { primary: { ...finding, referenceIds: [...finding.referenceIds] }, extras: [] });
    }
  }
  return [...groups.values()];
}

function renderReferences(references: ReportReference[]): string {
  if (references.length === 0) return '## Source index\n\nNo sources were attached to the evaluated findings.';
  return ['## Source index', '', ...references.map(formatReferenceLine)].join('\n');
}

/**
 * One block per theme: the advice and examples once, then the DNA basis once (marker and gene counts,
 * evidence level). AI and clinician-style exports also list every merged idea and the marker ids, so
 * grouping removes the repetition without losing the original items.
 */
function renderRecommendationThemes(
  heading: string,
  themes: RecommendationTheme[],
  includeProvenance: boolean,
): string[] {
  if (themes.length === 0) return [];
  return [
    `### ${heading}`,
    ...themes.map((theme) => {
      const markers = markerCount(theme.basis_marker_count).noun;
      const shown = includeProvenance ? theme.basis_genes : theme.basis_genes.slice(0, 8);
      const hidden = theme.basis_genes.length - shown.length;
      const genes = shown.length > 0 ? ` (${shown.join(', ')}${hidden > 0 ? `, +${hidden} more` : ''})` : '';
      return [
        `- **${theme.headline}** — ${theme.summary}`,
        ...(theme.examples.length > 0 ? [`  - Examples: ${theme.examples.join('; ')}`] : []),
        `  - Based on ${markers}${genes}; ${theme.evidence_level.toLowerCase()}.`,
        ...(theme.needs_clinician ? ['  - Check with a clinician or pharmacist before acting on this.'] : []),
        ...(theme.conflicts.length > 0 ? [`  - Profile conflicts: ${theme.conflicts.join('; ')}`] : []),
        ...(includeProvenance ? [
          `  - Merged recommendations (${theme.merged_recommendation_ids.length}): ${theme.merged_names.join('; ')}`,
          `  - Basis topics: ${(theme.basis_topic_ids ?? []).join(', ') || 'Not recorded'}`,
          `  - Basis markers: ${theme.basis_marker_ids.join(', ') || 'Not recorded'}`,
        ] : []),
      ].join('\n');
    }),
  ];
}

function renderActionabilityRecommendations(report: GeneratedReport, audience: ReportExportAudience): string {
  const plan = deriveActionablePlan(report);
  const includeProvenance = audience !== 'personal';
  const sections = [
    '## DNA-linked recommendations',
    '',
    audience === 'personal'
      ? 'Ideas to discuss, each tied to one of your results. They are not prescriptions or medical advice.'
      : 'These items are resource-linked discussion options. Their basis is retained so a reviewer can trace each item to the matched topic and marker IDs.',
    '',
    ...renderRecommendationThemes('Food ideas', themesWithPolarity(plan.diet.themes, 'do'), includeProvenance),
    ...renderRecommendationThemes('Foods to limit', themesWithPolarity(plan.diet.themes, 'limit'), includeProvenance),
    ...renderRecommendationThemes('Supplements to consider', themesWithPolarity(plan.supplementThemes, 'do'), includeProvenance),
    ...renderRecommendationThemes('Supplements to avoid or confirm first', themesWithPolarity(plan.supplementThemes, 'limit'), includeProvenance),
    ...renderRecommendationThemes('Activity prompts', plan.activity.themes, includeProvenance),
  ];
  if (audience !== 'personal' && plan.labTests.length > 0) {
    sections.push(
      '### Clinician request list',
      '',
      'DNA-linked follow-ups grouped by clinical question. Each item is a discussion prompt, not a universal order.',
      '',
      '```text',
      buildLabRequestListText(plan.labTests),
      '```',
    );
  }
  return sections.length > 3 ? sections.join('\n') : '## DNA-linked recommendations\n\nNo DNA-linked food, supplement, or activity recommendations were generated for this report.';
}

const CLINICIAN_SEVERITY_ORDER: Record<string, number> = {
  high_risk: 1,
  confirmation_required: 2,
  moderate_risk: 3,
  low_risk: 4,
  context_dependent: 5,
  trait: 6,
  protective: 7,
};

function sortByActionability(findings: ExportFinding[]): ExportFinding[] {
  return findings
    .map((finding, index) => ({ finding, index }))
    .sort((a, b) =>
      (CLINICIAN_SEVERITY_ORDER[a.finding.severity ?? ''] ?? 8) - (CLINICIAN_SEVERITY_ORDER[b.finding.severity ?? ''] ?? 8)
      || a.index - b.index)
    .map(({ finding }) => finding);
}

function markerCount(count: number): { noun: string; was: string } {
  return { noun: `${count} ${count === 1 ? 'marker' : 'markers'}`, was: count === 1 ? 'was' : 'were' };
}

function renderQuietTable(allEntries: TieredEntry[]): string[] {
  const entries = uniqueMarkers(allEntries);
  if (entries.length === 0) return [];
  return [
    '### Evaluated with no notable signal',
    '',
    `${markerCount(entries.length).noun} ${markerCount(entries.length).was} evaluated and showed nothing notable.`,
    '',
    '| Gene | Marker | Raw call |',
    '| --- | --- | --- |',
    ...entries.map(({ marker }) => `| ${clean(marker.gene)} | ${clean(marker.rsid)} | ${clean(marker.user_genotype, '—')} |`),
  ];
}

/** Grouped by reason; marker IDs are listed only where a reader or model can use them. */
function renderNotEvaluatedSection(allEntries: TieredEntry[], listMarkers: boolean): string[] {
  const entries = uniqueMarkers(allEntries);
  if (entries.length === 0) return [];
  return [
    '### Not evaluated',
    '',
    `${markerCount(entries.length).noun} ${markerCount(entries.length).was} not scored. ${entries.length === 1 ? 'It is not a negative or benign result.' : 'They are not negative or benign results.'}`,
    '',
    ...groupByReason(entries).map((group) => {
      const head = `- ${group.reason}: ${group.entries.length}`;
      return listMarkers ? `${head} — ${group.entries.map(({ marker }) => clean(marker.rsid, 'no rsID')).join(', ')}` : head;
    }),
  ];
}

function renderNotOnArray(allEntries: TieredEntry[], listMarkers: boolean): string[] {
  const entries = uniqueMarkers(allEntries);
  if (entries.length === 0) return [];
  return [
    '### Not on this DNA file',
    '',
    `${entries.length} curated ${entries.length === 1 ? 'marker has' : 'markers have'} no call in this file, so nothing can be said about ${entries.length === 1 ? 'it' : 'them'}.${listMarkers ? ` Markers: ${entries.map(({ marker }) => clean(marker.rsid, 'no rsID')).join(', ')}` : ''}`,
  ];
}

/** Severity classes whose individual calls rarely change care: common variants with a modest or context-dependent effect. A curator-confirmed large effect is high_risk and keeps a full card. */
const CONTEXT_ONLY_SEVERITIES = new Set(['context_dependent', 'trait', 'moderate_risk', 'low_risk']);

export function isContextOnlyMarker(marker: EvaluatedMarker): boolean {
  return CONTEXT_ONLY_SEVERITIES.has(marker.severity_class) && !marker.clinical_confirmation_required;
}

function tableCell(value: unknown, fallback = '—'): string {
  const text = String(value ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();
  return text || fallback;
}

const CONTEXT_INTERPRETATION_LIMIT = 220;

/** First sentence of the technical interpretation, cut at a word boundary when it is still long. */
function firstSentence(text: string | undefined): string {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const sentence = flat.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? flat;
  if (sentence.length <= CONTEXT_INTERPRETATION_LIMIT) return sentence;
  const cut = sentence.slice(0, CONTEXT_INTERPRETATION_LIMIT);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`;
}

/** Evidence band only ("Tier B"); the full wording is in the card legend and JSON. */
function shortEvidence(evidence: string): string {
  return evidence.split(' — ')[0] || evidence;
}

function renderContextTable(groups: FindingGroup[], audience: ReportExportAudience): string[] {
  if (groups.length === 0) return [];
  const header = audience === 'ai'
    ? '| Gene | Marker | Topic | Call | Copies | Evidence | Interpretation | Refs |'
    : '| Gene | Marker | Topic | Call | Copies | Evidence | Interpretation |';
  const rule = audience === 'ai' ? '| --- | --- | --- | --- | --- | --- | --- | --- |' : '| --- | --- | --- | --- | --- | --- | --- |';
  return [
    '### Common and context-dependent variants',
    '',
    `${groups.length} ${groups.length === 1 ? 'variant carried here is common or has an effect that depends on context' : 'variants carried here are common or have an effect that depends on context'}. ${groups.length === 1 ? 'It is not' : 'None is'} diagnostic on its own; read ${groups.length === 1 ? 'it' : 'each'} with symptoms, labs, and history. Claim boundaries, full wording, and every reference are in the JSON export.`,
    '',
    header,
    rule,
    ...groups.map(({ primary, extras }) => {
      const topic = primary.conditionLabel || primary.variant || primary.section;
      const cells = [
        tableCell(primary.gene),
        tableCell(primary.rsid),
        tableCell(extras.length > 0 && !primary.conditionLabel ? `${topic} (+${extras.length} more areas)` : topic),
        tableCell(primary.genotype),
        tableCell(primary.effectCount ?? undefined),
        tableCell(shortEvidence(primary.evidence)),
        tableCell(firstSentence(primary.technicalInterpretation)),
      ];
      if (audience === 'ai') {
        const refs = primary.referenceIds;
        cells.push(tableCell(refs.length === 0 ? '' : `${refs.slice(0, 2).join(', ')}${refs.length > 2 ? ` (+${refs.length - 2})` : ''}`));
      }
      return `| ${cells.join(' | ')} |`;
    }),
  ];
}

/** Full cards for findings that ask for attention; a compact table for the rest. */
function renderFindingCardsAndContext(findings: ExportFinding[], audience: 'clinician' | 'ai'): string[] {
  const groups = groupFindings(findings);
  const cards = groups.filter((group) => !group.primary.contextOnly);
  const context = groups.filter((group) => group.primary.contextOnly);
  const out: string[] = [];
  if (cards.length > 0) {
    out.push(cards.map((group, index) => renderTechnicalFinding(group.primary, index + 1, audience, group.extras)).join('\n\n'));
  }
  const table = renderContextTable(context, audience);
  if (table.length > 0) out.push(...(cards.length > 0 ? [''] : []), ...table);
  return out;
}

function renderClinicianDefaults(): string[] {
  return [
    '### Defaults for the findings below',
    '',
    'A finding lists these fields only when it differs from:',
    `- Inheritance model: ${CLINICIAN_FIELD_DEFAULTS.inheritanceModel}; clinical state: ${CLINICIAN_FIELD_DEFAULTS.clinicalState}`,
    `- Applicability: ${CLINICIAN_FIELD_DEFAULTS.applicability}`,
    `- Assertion: ${CLINICIAN_FIELD_DEFAULTS.assertionStatus}, ${CLINICIAN_FIELD_DEFAULTS.callabilityState.toLowerCase()}; ${CLINICIAN_FIELD_DEFAULTS.orientationState.toLowerCase()}`,
  ];
}

/**
 * Clinician layout: notable findings first (most actionable first), then a compact
 * audit of quiet markers, then counts for rows that produced no conclusion.
 */
function renderClinicianFindings(entries: TieredEntry[], findings: ExportFinding[]): string {
  const out: string[] = ['## Detailed findings', ''];
  if (findings.length === 0) {
    out.push('No evaluated finding carried a notable signal.');
  } else {
    out.push(...renderClinicianDefaults(), '');
    out.push(...renderFindingCardsAndContext(findings, 'clinician'));
  }
  const quiet = renderQuietTable(entriesOfTier(entries, 'quiet'));
  const notEvaluated = renderNotEvaluatedSection(entriesOfTier(entries, 'not_evaluated'), false);
  const noData = renderNotOnArray(entriesOfTier(entries, 'no_data'), false);
  for (const block of [quiet, notEvaluated, noData]) {
    if (block.length > 0) out.push('', ...block);
  }
  return out.join('\n');
}

/** Plain-language coverage note for the personal report; no per-row filler. */
function renderPersonalCoverage(entries: TieredEntry[]): string {
  const counts = countTiers(entries);
  const lines = ['## How much of the panel this covers', ''];
  lines.push(`- ${counts.notable} ${counts.notable === 1 ? 'finding is' : 'findings are'} described above.`);
  if (counts.quiet > 0) lines.push(`- ${counts.quiet} ${counts.quiet === 1 ? 'check looked' : 'checks looked'} typical and ${counts.quiet === 1 ? 'is' : 'are'} not listed.`);
  if (counts.not_evaluated > 0) {
    lines.push(`- ${counts.not_evaluated} ${counts.not_evaluated === 1 ? 'check' : 'checks'} could not be scored from this file type. That is not a negative result.`);
  }
  if (counts.no_data > 0) lines.push(`- ${counts.no_data} ${counts.no_data === 1 ? 'marker is' : 'markers are'} not on this DNA file, so nothing can be said about ${counts.no_data === 1 ? 'it' : 'them'}.`);
  return lines.join('\n');
}

/** AI layout: full detail only for notable findings; everything else compact and machine-readable. */
function renderAiFindings(entries: TieredEntry[], findings: ExportFinding[]): string {
  const out: string[] = ['## Structured findings', ''];
  if (findings.length > 0) out.push(...renderFindingCardsAndContext(findings, 'ai'));
  else out.push('No evaluated finding carried a notable signal.');
  const quiet = renderQuietTable(entriesOfTier(entries, 'quiet'));
  const notEvaluated = renderNotEvaluatedSection(entriesOfTier(entries, 'not_evaluated'), true);
  const noData = renderNotOnArray(entriesOfTier(entries, 'no_data'), true);
  for (const block of [quiet, notEvaluated, noData]) {
    if (block.length > 0) out.push('', ...block);
  }
  return out.join('\n');
}

/** Keep only the references that rendered content actually cites. */
function citedReferences(references: ReportReference[], content: string): ReportReference[] {
  const cited = citedReferenceIds(content);
  return references.filter((reference) => cited.has(reference.id));
}

function renderClinicianRequestList(report: GeneratedReport): string {
  const plan = deriveActionablePlan(report);
  const lines = ['## Full follow-up request list', ''];
  if (plan.labTests.length === 0) {
    lines.push('No DNA-linked follow-up tests were generated for this report.');
    return lines.join('\n');
  }
  lines.push(
    '### Clinician request list',
    '',
    'DNA-linked follow-ups grouped by clinical question. Each item is a discussion prompt, not a universal order.',
    '',
    '```text',
    buildLabRequestListText(plan.labTests),
    '```',
  );
  return lines.join('\n');
}

function renderPgxCoverage(report: GeneratedReport): string {
  const coverage = deriveActionablePlan(report).pgxGuidance.componentCoverage;
  if (coverage.length === 0) {
    return '## PGx component coverage\n\nNo curated PGx pathway components were present in this report.';
  }

  const lines = [
    '## PGx component coverage',
    '',
    'These are component-coverage records only. They do not assign a star allele, diplotype, metabolizer phenotype, medication choice, or dose.',
    '',
  ];
  for (const pathway of coverage) {
    lines.push(
      `### ${pathway.label}`,
      `- Coverage status: ${pathway.status}`,
      `- Callable components: ${pathway.callable_marker_ids.join(', ') || 'None recorded'}`,
      `- Components without a usable call: ${pathway.not_present_marker_ids.join(', ') || 'None recorded'}`,
      `- Blocked or unsupported components: ${[...pathway.blocked_marker_ids, ...pathway.not_callable_marker_ids].join(', ') || 'None recorded'}`,
      `- Required components absent from this report: ${pathway.missing_from_report_marker_ids.join(', ') || 'None recorded'}`,
      `- Required clinical inputs: ${pathway.required_inputs.join('; ')}`,
      `- Next step: ${pathway.clinical_next_step}`,
      '- Phenotype or dose from this export: not allowed',
      '',
    );
  }
  return lines.join('\n').trim();
}

function renderAllergyGuidance(report: GeneratedReport): string {
  const guidance = deriveAllergySensitivityGuidance(report);
  const lines = [
    '## Allergy & sensitivity map',
    '',
    'Matched DNA pathways with the situations where they are most useful.',
    '',
    '### Matched pathways',
    '',
  ];

  if (guidance.dnaContexts.length > 0) {
    for (const context of guidance.dnaContexts) {
      lines.push(
        `- **${context.label}** — ${context.signal_label} (${context.evidence_label}; ${context.matched_marker_count} matched DNA ${context.matched_marker_count === 1 ? 'finding' : 'findings'})`,
        `  - What it points toward: ${context.summary}`,
        `  - Relevant when: ${context.relevance}`,
        `  - Examples: ${context.examples.join('; ')}`,
        `  - Matched genes: ${context.matched_genes.join(', ') || 'Not recorded'}`,
      );
    }
  } else {
    lines.push('- No active DNA-linked allergy pathway was matched in this report.');
  }

  if (guidance.medicationSafety.length > 0) {
    lines.push('', '### Medication alerts', '');
    for (const route of guidance.medicationSafety) {
      lines.push(
        `- **${route.label}** — ${route.signal_label} (${route.evidence_label}; ${route.matched_marker_count} matched DNA ${route.matched_marker_count === 1 ? 'finding' : 'findings'})`,
        `  - Medicines: ${route.medications.join(', ')}`,
        `  - What it means: ${route.summary}`,
        `  - Relevant when: ${route.relevance}`,
        `  - Matched genes: ${route.matched_genes.join(', ') || 'Not recorded'}`,
      );
    }
  }

  const followUps = Array.from(new Set([
    ...guidance.dnaContexts.map((context) => context.next_step),
    ...guidance.medicationSafety.map((route) => route.next_step),
  ])).filter(Boolean);
  if (followUps.length > 0) {
    lines.push('', '### Focused follow-up', '');
    for (const followUp of followUps.slice(0, 4)) lines.push(`- ${followUp}`);
  }

  const sourceRecords = sourceRegistry.sources as Record<string, { name?: string; url?: string }>;
  const sourceIds = Array.from(new Set([
    ...guidance.dnaContexts.flatMap((context) => context.sources),
    ...guidance.medicationSafety.flatMap((route) => route.sources),
  ]));
  lines.push('', '### Allergy source links', '');
  for (const sourceId of sourceIds) {
    const source = sourceRecords[sourceId];
    if (!source) continue;
    lines.push(source.url
      ? `- [${clean(source.name, sourceId)}](${source.url})`
      : `- ${clean(source.name, sourceId)} (local resource)`);
  }
  lines.push('', allergySensitivityCatalog.display.compact_footer);
  return lines.join('\n');
}

function renderImportProvenance(report: GeneratedReport): string[] {
  const provenance = report.import_provenance;
  if (!provenance) {
    return ['## Import provenance', '', 'No import provenance was recorded for this profile.'];
  }
  const diagnostics = provenance.diagnostics;
  return [
    '## Import provenance',
    '',
    aiPromptPolicy.export_disclosures.import_provenance_notice,
    '',
    `- Import ID: ${clean(provenance.import_id)}`,
    `- Source file: ${clean(provenance.source_file_name)}`,
    `- Source SHA-256: ${clean(provenance.source_file_sha256)}`,
    `- Format/vendor: ${clean(diagnostics.format)} / ${clean(diagnostics.vendor)} (${clean(diagnostics.delimiter)})`,
    `- Source build: ${clean(diagnostics.source_build)}`,
    `- Coordinate system: ${clean(diagnostics.coordinate_system)}`,
    `- Allele orientation: ${clean(diagnostics.allele_orientation)}`,
    `- Rows: ${diagnostics.accepted_rows} accepted; ${diagnostics.malformed_rows} malformed; ${diagnostics.duplicate_rows} duplicate`,
    `- Liftover: ${provenance.liftover_mapped_rows} mapped; ${provenance.liftover_unmapped_rows} unmapped`,
  ];
}

/** One header line naming the marker packs behind a report; empty when none was recorded. */
export function packBundleLine(report: GeneratedReport, audience: ReportExportAudience): string {
  const bundle = report.pack_bundle;
  if (!bundle) return '';
  const userPacks = (bundle.user_packs ?? []).join(', ');
  if (bundle.status === 'matches_app') {
    if (audience === 'personal') return '';
    return `- Marker packs: ${bundle.bundle_id} (this app's built-in set${userPacks ? `, plus user packs: ${userPacks}` : ''})`;
  }
  if (audience === 'personal') {
    return '- Marker packs: this report used marker packs that differ from the ones built into this app, so results may not match a fresh install.';
  }
  const differing = (bundle.differing_packs ?? []).slice(0, 6).join(', ');
  return `- Marker packs: ${bundle.bundle_id} (differs from this app's built-in set ${bundle.app_bundle_id}${differing ? `: ${differing}` : ''}${userPacks ? `; plus user packs: ${userPacks}` : ''}; interpretations may not match a fresh install)`;
}

export function buildReportAudienceMarkdown(options: ReportExportOptions): string {
  const includeRawGenotypes = audienceRequiresRawGenotypes(options.audience);
  const registry = buildReportReferenceRegistry(options.report);
  const entries = tierEntries(options.report.sections);
  const findings = entriesOfTier(entries, 'notable').map(({ section, marker }) => findingFor(
    section,
    marker,
    registry.idsByMarker.get(`${section}:${marker.link_id}`) || [],
    options.audience,
    includeRawGenotypes,
  ));
  const generatedAt = clean(options.report.generated_at);
  const header = [
    options.audience === 'personal' ? '# Personal Simple Genomics Report' :
      options.audience === 'clinician' ? '# Clinician Handoff — Genomics Report' : '# AI Review — Genomics Report',
    '',
    `- Profile: ${clean(options.sample.name)}`,
    `- Sex (DNA): ${formatProfileSexLabel(options.sample.genetic_sex)}`,
    `- Report generated: ${generatedAt}`,
    ...(packBundleLine(options.report, options.audience) ? [packBundleLine(options.report, options.audience)] : []),
    '- Data source: consumer DNA array, analyzed locally',
    '',
    PRIVACY_WARNING,
  ];
  const finish = (lead: string[], body: string[]): string => {
    const referencesById = new Map(registry.references.map((reference) => [reference.id, reference]));
    const content = scopeReferenceLines(body.filter((section) => section.trim().length > 0).join('\n\n'), referencesById);
    const references = renderReferences(citedReferences(registry.references, `${lead.join('\n')}\n${content}`));
    return [...lead, '', content, '', references].join('\n');
  };

  if (options.audience === 'personal') {
    return finish(header, [
      options.summary ? renderPersonalSummaryMarkdown(options.summary) : '',
      renderPersonalContext(options),
      renderConditionEvidence(options.report, options.audience),
      renderCatalogAssociations(options.report, options.audience),
      renderGenomewideConditionDiscovery(options.report, options.audience),
      renderAllergyGuidance(options.report),
      renderActionabilityRecommendations(options.report, options.audience),
      renderPersonalFindings(findings),
      renderPersonalCoverage(entries),
    ]);
  }

  if (options.audience === 'clinician') {
    const summary = buildClinicianSummary({
      report: options.report,
      sample: options.sample,
      contextLines: personalContextLines(options),
    });
    const allergyGuidance = deriveAllergySensitivityGuidance(options.report);
    const hasAllergyContent = allergyGuidance.dnaContexts.length > 0 || allergyGuidance.medicationSafety.length > 0;
    return finish(
      [
        ...header,
        '',
        ...renderClinicianSummaryMarkdown(summary),
        '',
        `> ${aiPromptPolicy.export_disclosures.clinician_handoff_boundary}`,
      ],
      [
        renderClinicianFindings(entries, findings),
        renderPgxCoverage(options.report),
        renderConditionEvidence(options.report, options.audience),
        renderCatalogAssociations(options.report, options.audience),
        renderGenomewideConditionDiscovery(options.report, options.audience),
        renderConditionCoverage(options.report),
        hasAllergyContent ? renderAllergyGuidance(options.report) : '',
        renderClinicianRequestList(options.report),
        renderImportProvenance(options.report).join('\n'),
      ],
    );
  }

  return finish(
    [...header, '', '## AI review instructions', '', AI_REVIEW_INSTRUCTIONS],
    [
      options.summary ? renderAiSummaryMarkdown(options.summary) : '',
      renderImportProvenance(options.report).join('\n'),
      renderPersonalContext(options),
      renderConditionEvidence(options.report, options.audience),
      renderCatalogAssociations(options.report, options.audience),
      renderGenomewideConditionDiscovery(options.report, options.audience),
      renderConditionCoverage(options.report),
      renderAllergyGuidance(options.report),
      renderPgxCoverage(options.report),
      renderActionabilityRecommendations(options.report, options.audience),
      renderAiFindings(entries, findings),
    ],
  );
}

export function reportAudienceFilename(sampleName: string, audience: ReportExportAudience): string {
  return `${safeFilePart(sampleName)}_${audience}_report.md`;
}

export const reportExportPrivacyWarning = PRIVACY_WARNING;
