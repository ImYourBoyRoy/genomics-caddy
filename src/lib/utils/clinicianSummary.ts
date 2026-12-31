// ./src/lib/utils/clinicianSummary.ts
import type { EvaluatedMarker, GeneratedReport, GenomeSample } from '../types/genomics';
import { deriveActionablePlan, type LabTest } from './actionabilityEngine';
import { getTierInfo } from './evidence';
import { formatProfileSexLabel } from './uiLabels';
import { isCommonAssociationMarker, isMedicineResponseMarker } from './findingSemantics';
import { countTiers, markerTier, tierEntries } from './exportTiers';
import { groupGenomeWideConditionAssociations } from './genomewideConditionDiscovery';
import { yourCopiesLabel } from './plainConditionCopy';
import { describeYourResult } from './yourResult';
import { clinicalActionabilityLabel, effectEvidenceLines } from './effectEvidence';
import { describeFindingChanges, FINDING_CHANGES_CAVEAT } from './findingChanges';

/**
 * Deterministic, tool-generated summary for the clinician.
 *
 * The printable clinician sheet renders this model. Every row names the matched marker it is based on; no
 * row is produced from catalog presence alone, and nothing here is model output.
 */

export const CLINICIAN_PRIORITY_LIMIT = 10;
export const CLINICIAN_TEST_LIMIT = 8;

export interface ClinicianPriorityFinding {
  gene: string;
  rsid: string;
  topic: string;
  /** How many copies of the counted version this file shows, or that it could not be determined. */
  copies: string;
  evidence: string;
  confirmation: string;
  limit: string;
  /** Published, source-checked effect size with the outcome it was measured for; empty when none is recorded. */
  effect: string;
  /** What the result lets someone do (guideline step, confirm-then-discuss, or none established), as a short label; the
   * guideline and reasoning behind it are on the finding's card in the app. Empty when not recorded. */
  actionability: string;
}

export interface ClinicianTestRow {
  name: string;
  reason: string;
  basis: string;
}

export interface ClinicianPgxRow {
  label: string;
  status: string;
  callable: string;
  /** Components with no usable call: absent from the file, uncallable, or blocked. */
  unavailable: string;
}

export interface ClinicianClinVarRow {
  gene: string;
  rsid: string;
  /** Named conditions only (unnamed lab records are left to the full report). */
  conditions: string;
  copies: string;
  /** ClinVar's classification and the strongest review status among the matched records. */
  classification: string;
}

export interface CounselorConfirmationRow {
  gene: string;
  marker: string;
  conditions: string;
  copies: string;
  classification: string;
  /** What kind of call this is, so a lab knows what it is being asked to confirm. */
  callSource: string;
  /** The test to ask a clinical laboratory for. */
  labRequest: string;
}

/** Everything a genetic counselor needs to take over: what to confirm and how, what changed, what to ask. */
export interface CounselorHandoff {
  confirmations: CounselorConfirmationRow[];
  confirmationsOverflow: number;
  changesHeadline: string;
  changeLines: string[];
  questions: string[];
}

export interface ClinicianContextRow {
  label: string;
  value: string;
}

/** The technology behind the file, which decides how calls are described. */
export type ClinicianCallType = 'array' | 'sequencing';

export interface ClinicianSummary {
  callType: ClinicianCallType;
  profileName: string;
  sexLabel: string;
  generatedAt: string;
  dataLine: string;
  counts: {
    evaluated: number;
    priority: number;
    notEvaluated: number;
    notOnArray: number;
    pgxIncomplete: number;
    clinvar: number;
  };
  priority: ClinicianPriorityFinding[];
  priorityOverflow: number;
  clinvar: ClinicianClinVarRow[];
  clinvarOverflow: number;
  counselor: CounselorHandoff;
  tests: ClinicianTestRow[];
  testsOverflow: number;
  pgx: ClinicianPgxRow[];
  context: ClinicianContextRow[];
  readingGuide: string[];
}

export interface ClinicianSummaryInput {
  report: GeneratedReport;
  sample: GenomeSample;
  /** Already-labelled, self-reported context lines; empty placeholders are dropped here. */
  contextLines: readonly string[];
}

const ARRAY_READING_LINE = 'A consumer-array call is an observation, not a diagnosis. Common variants are probabilistic context.';
const SEQUENCING_READING_LINE = 'A sequencing-file call is an observation, not a diagnosis. Common variants are probabilistic context.';
const READING_GUIDE = [
  '“Not evaluated” means no scored conclusion was produced; it is not a negative result.',
  'The patient’s full report in Genomics Caddy gives the evidence, limits and sources behind each finding.',
  'Nothing in this document recommends starting, stopping, or changing a medication.',
];

const PGX_STATUS_LABELS: Record<string, string> = {
  incomplete: 'Incomplete',
  component_coverage_only: 'Components called; phenotype needs clinical interpretation',
  not_observed: 'No component observed',
};

// Only a curator-confirmed large effect (high_risk) or a confirmation request leads the summary. Common
// variants (moderate_risk, low_risk) are individually small and are left to the full report.
const PRIORITY_RANK: Record<string, number> = {
  high_risk: 1,
  confirmation_required: 2,
};

/** A finding is "priority" when it is notable and asks for clinical confirmation or has a confirmed large effect. */
export function isPriorityMarker(marker: EvaluatedMarker): boolean {
  if (markerTier(marker) !== 'notable') return false;
  return Boolean(marker.clinical_confirmation_required) || marker.severity_class in PRIORITY_RANK;
}

/**
 * Disease-variant findings with clinical-grade (tier A) evidence that ask for a confirmation test lead; a homozygous common GWAS
 * allele (high_risk) comes next, then medicine-response and moderate findings. Without this a profile
 * with ten common risk-allele pairs would push a pathogenic variant out of the short "review first" list.
 */
function priorityRank(marker: EvaluatedMarker): number {
  const asksConfirmation = marker.clinical_confirmation_required === true || marker.severity_class === 'confirmation_required';
  const clinicalEvidence = tierRank(marker) === 0;
  if (asksConfirmation && clinicalEvidence && !isMedicineResponseMarker(marker) && !isCommonAssociationMarker(marker)) return 0;
  return PRIORITY_RANK[marker.severity_class] ?? 4;
}

/** A (guideline) before B before C...; unknown tiers last. */
function tierRank(marker: EvaluatedMarker): number {
  const code = String(marker.evidence_tier || '').trim().toUpperCase().charCodeAt(0);
  return code >= 65 && code <= 69 ? code - 65 : 9;
}

function cleanText(value: unknown, fallback = ''): string {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text || fallback;
}

function dataLineFor(report: GeneratedReport): string {
  const provenance = report.import_provenance;
  if (!provenance) {
    return 'Import provenance was not recorded; confirm genome build and strand before relying on any call.';
  }
  const d = provenance.diagnostics;
  const source = [...new Set([cleanText(d.vendor, 'Unknown vendor'), cleanText(d.format, '')].filter(Boolean))].join(' ');
  return [
    `${source} file`,
    `build ${cleanText(d.source_build, 'not recorded')}`,
    `allele orientation: ${cleanText(d.allele_orientation, 'not recorded')}`,
    `${provenance.liftover_mapped_rows} rows lifted over, ${provenance.liftover_unmapped_rows} unmapped`,
  ].join(' · ');
}

function confirmationFor(marker: EvaluatedMarker): string {
  if (marker.confirm_with.length > 0) return marker.confirm_with.map((item) => cleanText(item)).join('; ');
  return 'Validated clinical genotyping before any decision';
}

function limitFor(marker: EvaluatedMarker): string {
  const first = marker.do_not_claim.map((item) => cleanText(item)).find(Boolean);
  return first || 'Not a diagnosis';
}

export const CLINICIAN_COPIES_UNKNOWN = 'Copy count not determined';

/** "1 copy of the A version": a carrier and someone with two copies are different conversations. Never a guess. */
function copiesFor(marker: EvaluatedMarker): string {
  return describeYourResult(marker)?.phrase || CLINICIAN_COPIES_UNKNOWN;
}

/** The most informative published effect size (two copies first), one line; empty when none is recorded. */
function effectFor(marker: EvaluatedMarker): string {
  return effectEvidenceLines(marker.effect_evidence, 1, { compact: true })[0] ?? '';
}

function splitList(value: string): string[] {
  return value.split(';').map((item) => item.trim()).filter(Boolean);
}

const MAX_CONFIRMATIONS = 3;

function comparable(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '').replace(/s$/, '');
}

/** Adds an item unless it repeats (or is contained in) one already listed. */
function addDistinct(list: string[], item: string): void {
  const key = comparable(item);
  if (!key) return;
  const index = list.findIndex((known) => {
    const other = comparable(known);
    return other.includes(key) || key.includes(other);
  });
  if (index === -1) {
    list.push(item);
  } else if (comparable(list[index]).length < key.length) {
    list[index] = item; // keep the more specific wording
  }
}

function summarizeConfirmations(items: string[]): string {
  if (items.length <= MAX_CONFIRMATIONS) return items.join('; ');
  return `${items.slice(0, MAX_CONFIRMATIONS).join('; ')} (+${items.length - MAX_CONFIRMATIONS} more in the full report)`;
}

/**
 * One row per marker. A marker that appears in several packs is merged: the most
 * actionable class decides the order, and distinct confirmations are combined.
 */
function priorityFindings(report: GeneratedReport): { rows: ClinicianPriorityFinding[]; total: number } {
  const markers = report.sections.flatMap((section) => section.markers).filter(isPriorityMarker);
  const sorted = markers
    .map((marker, index) => ({ marker, index }))
    .sort((a, b) => priorityRank(a.marker) - priorityRank(b.marker) || tierRank(a.marker) - tierRank(b.marker) || a.index - b.index)
    .map(({ marker }) => marker);

  const merged = new Map<string, ClinicianPriorityFinding & { confirmations: string[]; counts: Set<string> }>();
  for (const marker of sorted) {
    const key = `${cleanText(marker.gene)}|${cleanText(marker.rsid)}`;
    const confirmations = splitList(confirmationFor(marker));
    const existing = merged.get(key);
    if (existing) {
      for (const item of confirmations) addDistinct(existing.confirmations, item);
      existing.counts.add(copiesFor(marker));
      existing.effect ||= effectFor(marker);
      existing.actionability ||= clinicalActionabilityLabel(marker.clinical_actionability);
      continue;
    }
    merged.set(key, {
      gene: cleanText(marker.gene, 'Gene not recorded'),
      rsid: cleanText(marker.rsid, 'no rsID'),
      topic: cleanText(marker.variant_name, cleanText(marker.gene, 'Marker')),
      copies: '',
      counts: new Set([copiesFor(marker)]),
      evidence: getTierInfo(marker.evidence_tier).label,
      confirmation: '',
      limit: limitFor(marker),
      effect: effectFor(marker),
      actionability: clinicalActionabilityLabel(marker.clinical_actionability),
      confirmations: confirmations.reduce<string[]>((list, item) => { addDistinct(list, item); return list; }, []),
    });
  }
  const all = [...merged.values()].map(({ confirmations, counts, ...row }) => {
    // Packs can count different versions at one marker; list each, and drop "not determined" when one of them did.
    const known = [...counts].filter((count) => count !== CLINICIAN_COPIES_UNKNOWN);
    return { ...row, copies: known.join('; ') || CLINICIAN_COPIES_UNKNOWN, confirmation: summarizeConfirmations(confirmations) };
  });
  return { rows: all.slice(0, CLINICIAN_PRIORITY_LIMIT), total: all.length };
}

const CLINVAR_LIMIT = 5;
const CLINVAR_REVIEW_RANK: Array<[RegExp, number]> = [
  [/practice guideline/i, 0],
  [/expert panel/i, 1],
  [/multiple submitters/i, 2],
  [/single submitter/i, 3],
];

function reviewRank(status: string): number {
  return CLINVAR_REVIEW_RANK.find(([pattern]) => pattern.test(status))?.[1] ?? 4;
}

/** ClinVar matches the engine says may be relevant after the population-frequency guard; one row per variant. */
function clinvarFindings(report: GeneratedReport): { rows: ClinicianClinVarRow[]; total: number; all: Array<ClinicianClinVarRow & { structural: boolean }> } {
  const groups = groupGenomeWideConditionAssociations(report.genomewide_clinvar?.associations ?? [])
    .filter((group) => group.relevance === 'may_be_relevant' && !group.unnamed);
  const byVariant = new Map<string, typeof groups>();
  // Sequencing files have no rsID for most variants, so the ClinVar variation id is the identity.
  const identity = (group: (typeof groups)[number]) => group.variationId || group.rsid;
  for (const group of groups) byVariant.set(identity(group), [...(byVariant.get(identity(group)) ?? []), group]);
  const rows = [...byVariant.values()].map((variantGroups) => {
    const first = variantGroups[0];
    const names = [...new Set(variantGroups.map((group) => cleanText(group.condition)))];
    const assertions = variantGroups.flatMap((group) => group.assertions);
    const best = [...assertions].sort((a, b) => reviewRank(a.review_status) - reviewRank(b.review_status))[0];
    return {
      gene: cleanText(first.geneSymbol, 'Gene not recorded'),
      rsid: cleanText(first.rsid) || `ClinVar ${cleanText(first.variationId)}`,
      conditions: names.length > 2 ? `${names.slice(0, 2).join('; ')} (+${names.length - 2} more)` : names.join('; '),
      copies: yourCopiesLabel(first.copyCount),
      classification: [cleanText(best?.clinical_significance), cleanText(best?.review_status)].filter(Boolean).join(' · '),
      structural: assertions.some((assertion) => assertion.origin_status.startsWith('Structural match')),
    };
  });
  return { rows: rows.slice(0, CLINVAR_LIMIT).map(({ structural: _structural, ...row }) => row), total: rows.length, all: rows };
}

const COUNSELOR_CONFIRMATION_LIMIT = 12;

export const COUNSELOR_LAB_NOTE =
  'Ask for confirmation in an accredited clinical laboratory (CLIA-certified or ISO 15189) before any decision. Consumer-array and research-grade sequencing calls for rare variants are sometimes wrong, and a clinical report is what a clinician can act on.';

export const COUNSELOR_QUESTIONS = [
  'Does this finding fit my symptoms or my family history?',
  'Which clinical test confirms it, and who orders it?',
  'Should relatives be offered testing if it is confirmed (cascade testing)?',
  'What does this mean for screening, surveillance or treatment, if it is confirmed?',
  'If the lab reports uncertain significance or a different result, what happens next?',
];

function labRequestFor(source: 'array' | 'sequencing' | 'structural'): string {
  if (source === 'structural') {
    return 'Deletion/duplication analysis (chromosomal microarray, MLPA or a clinical panel with copy-number calling) to confirm the exact breakpoints';
  }
  if (source === 'sequencing') {
    return 'Targeted confirmation of this exact variant, or sequencing of the whole gene with deletion/duplication analysis, in a clinical laboratory';
  }
  return 'Targeted confirmation of this exact variant (for example single-site Sanger sequencing or a clinical gene panel) in a clinical laboratory';
}

const CALL_SOURCE_LABELS = {
  array: 'Consumer DNA array genotype',
  sequencing: 'Sequencing file (exome or genome VCF) call',
  structural: 'Deletion or duplication read from a sequencing file',
} as const;

/** A VCF import is a sequencing file here, whether or not the gene screen ran. */
function callTypeFor(report: GeneratedReport): ClinicianCallType {
  const sequencing = report.source_capability?.data_kind === 'vcf'
    || report.genomewide_clinvar?.gene_screen?.source === 'sequencing'
    || cleanText(report.import_provenance?.diagnostics.format).toUpperCase() === 'VCF';
  return sequencing ? 'sequencing' : 'array';
}

function counselorHandoff(report: GeneratedReport, all: Array<ClinicianClinVarRow & { structural: boolean }>): CounselorHandoff {
  const sequencing = callTypeFor(report) === 'sequencing';
  const confirmations = all.slice(0, COUNSELOR_CONFIRMATION_LIMIT).map((row) => {
    const source = row.structural ? 'structural' : sequencing ? 'sequencing' : 'array';
    return {
      gene: row.gene,
      marker: row.rsid,
      conditions: row.conditions,
      copies: row.copies,
      classification: row.classification,
      callSource: CALL_SOURCE_LABELS[source],
      labRequest: labRequestFor(source),
    };
  });
  const changes = describeFindingChanges(report.genomewide_clinvar?.changes);
  return {
    confirmations,
    confirmationsOverflow: Math.max(0, all.length - confirmations.length),
    changesHeadline: changes?.headline ?? '',
    changeLines: changes?.lines ?? [],
    questions: COUNSELOR_QUESTIONS,
  };
}

const URGENCY_RANK: Record<LabTest['urgency'], number> = { urgent: 1, consider: 2, routine: 3 };
const TIER_RANK: Record<LabTest['tier'], number> = { counselor: 1, discuss: 2, optional: 3 };

const PGX_TEST_NAME = /^clinical pgx\b/i;
const MAX_GENES_IN_REASON = 4;

/** "DNA-linked A/B/C/D/E/F pathway" → "DNA-linked A/B/C/D (+2 more) pathway". */
export function shortenGeneList(reason: string): string {
  return reason.replace(/\b([A-Z0-9]{2,}(?:\/[A-Z0-9]{2,}){4,})\b/g, (match) => {
    const genes = match.split('/');
    return `${genes.slice(0, MAX_GENES_IN_REASON).join('/')} (+${genes.length - MAX_GENES_IN_REASON} more)`;
  });
}

function testRows(tests: readonly LabTest[]): { rows: ClinicianTestRow[]; total: number } {
  // The resource defines several wordings of "clinical PGx testing"; one request covers them all.
  const pgx = tests.filter((test) => PGX_TEST_NAME.test(test.name));
  const others = tests.filter((test) => !PGX_TEST_NAME.test(test.name));
  const merged: LabTest[] = [...others];
  if (pgx.length > 0) {
    const genes = [...new Set(pgx.flatMap((test) => test.basis_genes))];
    merged.push({
      ...pgx[0],
      name: 'Clinical pharmacogenomic (PGx) testing',
      reason: `DNA-linked ${genes.slice(0, MAX_GENES_IN_REASON).join('/')}${genes.length > MAX_GENES_IN_REASON ? ` (+${genes.length - MAX_GENES_IN_REASON} more)` : ''} pathways`,
      basis_genes: genes,
      basis_marker_ids: [...new Set(pgx.flatMap((test) => test.basis_marker_ids))],
    });
  }
  const sorted = merged.sort((a, b) =>
    TIER_RANK[a.tier] - TIER_RANK[b.tier]
    || URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency]
    || a.name.localeCompare(b.name));
  const rows = sorted.slice(0, CLINICIAN_TEST_LIMIT).map((test) => ({
    name: cleanText(test.name),
    reason: shortenGeneList(cleanText(test.reason, cleanText(test.purpose))),
    basis: [...test.basis_marker_ids, ...test.basis_genes].filter(Boolean).slice(0, 4).join(', ') || 'matched marker',
  }));
  return { rows, total: sorted.length };
}

const EMPTY_CONTEXT = /^(none recorded|not specified|not recorded|none|n\/a)$/i;

/** Splits "- Label: value" lines and drops placeholders so the clinician sees only what was reported. */
export function reportedContextRows(lines: readonly string[]): ClinicianContextRow[] {
  const rows: ClinicianContextRow[] = [];
  for (const line of lines) {
    const match = /^-\s*(.+?):\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    const value = cleanText(match[2]);
    if (!value || EMPTY_CONTEXT.test(value)) continue;
    rows.push({ label: cleanText(match[1]), value });
  }
  return rows;
}

/** Internal panel and guardrail identifiers (PANEL_CYP2D6_..., GUARDRAIL_...) mean nothing to a clinician: count them instead. */
const INTERNAL_COMPONENT = /^(PANEL|GUARDRAIL)_/;

export function readableComponents(ids: readonly string[]): string {
  const unique = [...new Set(ids.map((id) => cleanText(id)).filter(Boolean))];
  const named = unique.filter((id) => !INTERNAL_COMPONENT.test(id));
  const internal = unique.length - named.length;
  if (named.length === 0 && internal === 0) return 'none';
  const panel = internal > 0 ? `${internal} panel-level ${internal === 1 ? 'component' : 'components'} (structural variants, copy number or phasing)` : '';
  const MAX_NAMED = 6;
  const listed = named.length > MAX_NAMED
    ? `${named.slice(0, MAX_NAMED).join(', ')} (+${named.length - MAX_NAMED} more not listed here)`
    : named.join(', ');
  return [listed, panel].filter(Boolean).join('; ');
}

export function buildClinicianSummary(input: ClinicianSummaryInput): ClinicianSummary {
  const { report, sample } = input;
  const tiers = countTiers(tierEntries(report.sections));
  const priority = priorityFindings(report);
  const clinvar = clinvarFindings(report);
  const plan = deriveActionablePlan(report);
  const tests = testRows(plan.labTests);
  const coverage = plan.pgxGuidance.componentCoverage.filter((pathway) => pathway.status !== 'not_observed');

  const callType = callTypeFor(report);

  return {
    callType,
    profileName: cleanText(sample.name, 'Unnamed profile'),
    sexLabel: formatProfileSexLabel(sample.genetic_sex),
    generatedAt: cleanText(report.generated_at),
    dataLine: dataLineFor(report),
    counts: {
      evaluated: tiers.notable + tiers.quiet,
      priority: priority.total,
      notEvaluated: tiers.not_evaluated,
      notOnArray: tiers.no_data,
      pgxIncomplete: coverage.filter((pathway) => pathway.status === 'incomplete').length,
      clinvar: clinvar.total,
    },
    priority: priority.rows,
    priorityOverflow: Math.max(0, priority.total - priority.rows.length),
    clinvar: clinvar.rows,
    clinvarOverflow: Math.max(0, clinvar.total - clinvar.rows.length),
    counselor: counselorHandoff(report, clinvar.all),
    tests: tests.rows,
    testsOverflow: Math.max(0, tests.total - tests.rows.length),
    pgx: coverage.map((pathway) => ({
      label: cleanText(pathway.label),
      status: PGX_STATUS_LABELS[pathway.status] ?? cleanText(pathway.status),
      callable: readableComponents(pathway.callable_marker_ids),
      unavailable: readableComponents([
        ...pathway.not_present_marker_ids,
        ...pathway.blocked_marker_ids,
        ...pathway.not_callable_marker_ids,
        ...pathway.missing_from_report_marker_ids,
      ]),
    })),
    context: reportedContextRows(input.contextLines),
    readingGuide: [callType === 'sequencing' ? SEQUENCING_READING_LINE : ARRAY_READING_LINE, ...READING_GUIDE],
  };
}

/** Shared wording so the Markdown export and the printable sheet never drift. */
export const CLINICIAN_EMPTY_PRIORITY = 'No evaluated finding in this report was flagged for priority confirmation.';
export const CLINICIAN_PGX_LIMIT = 'An array call cannot assign a star allele, metabolizer phenotype, or dose. A validated clinical PGx result is required before any medication decision.';
export const CLINICIAN_CLINVAR_NOTE = 'ClinVar lists these exact variants as pathogenic, and the population-frequency check found the call credible. A consumer array can mis-call rare variants: confirm with a clinical test before any decision.';
/* Sequencing matches can be overlap matches, and not every one has a population frequency to check. */
export const CLINICIAN_SEQUENCING_PGX_LIMIT = 'These sequencing-file calls do not assign a star allele, metabolizer phenotype, or dose. A validated clinical PGx result is required before any medication decision.';
export const CLINICIAN_SEQUENCING_CLINVAR_NOTE = 'ClinVar lists these variants as pathogenic; a deletion or duplication is matched by overlap. Not every one has a population frequency to check, and a sequencing file can mis-call variants: confirm with a clinical test before any decision.';

export function clinicianPgxLimit(summary: ClinicianSummary): string {
  return summary.callType === 'sequencing' ? CLINICIAN_SEQUENCING_PGX_LIMIT : CLINICIAN_PGX_LIMIT;
}

export function clinicianClinvarNote(summary: ClinicianSummary): string {
  return summary.callType === 'sequencing' ? CLINICIAN_SEQUENCING_CLINVAR_NOTE : CLINICIAN_CLINVAR_NOTE;
}

/** There is something to take to a clinical lab: a variant to confirm, or a finding that a ClinVar update changed. */
export function needsLabHandoff(handoff: CounselorHandoff): boolean {
  return handoff.confirmations.length > 0 || handoff.changeLines.length > 0;
}

export interface CounselorLabRequest {
  callSource: string;
  labRequest: string;
  /** "GENE marker" for every variant this request covers. */
  findings: string[];
}

/** One entry per type of call, so the printed sheet names every variant without repeating the request. */
export function counselorLabRequests(handoff: CounselorHandoff): CounselorLabRequest[] {
  const requests = new Map<string, CounselorLabRequest>();
  for (const row of handoff.confirmations) {
    const request = requests.get(row.labRequest) ?? { callSource: row.callSource, labRequest: row.labRequest, findings: [] };
    request.findings.push(`${row.gene} ${row.marker}`);
    requests.set(row.labRequest, request);
  }
  return [...requests.values()];
}

export function counselorOverflowText(handoff: CounselorHandoff): string {
  const n = handoff.confirmationsOverflow;
  return n > 0 ? `${n} more ${n === 1 ? 'variant is' : 'variants are'} not listed here.` : '';
}

export function clinicianClinvarOverflowText(summary: ClinicianSummary): string {
  const n = summary.clinvarOverflow;
  return n > 0 ? `${n} more ClinVar ${n === 1 ? 'variant is' : 'variants are'} not shown in this table. The full report in Genomics Caddy lists them.` : '';
}

export const CLINICIAN_EMPTY_PGX = 'No curated pharmacogenomic pathway had a component in this report.';
export const CLINICIAN_EMPTY_TESTS = 'No DNA-linked follow-up tests were generated.';

export function clinicianPriorityOverflowText(summary: ClinicianSummary): string {
  const n = summary.priorityOverflow;
  if (n <= 0) return '';
  return `${n} more flagged ${n === 1 ? 'finding is' : 'findings are'} not shown in this summary. The full report in Genomics Caddy lists ${n === 1 ? 'it' : 'them'}.`;
}

export function clinicianTestsFootnote(summary: ClinicianSummary): string {
  return summary.testsOverflow > 0
    ? `${summary.testsOverflow} more follow-up ${summary.testsOverflow === 1 ? 'item is' : 'items are'} not shown in this summary. These are discussion prompts, not orders.`
    : 'These are discussion prompts, not orders.';
}

export function clinicianAtAGlance(summary: ClinicianSummary): string {
  const { counts } = summary;
  const clinvar = counts.clinvar > 0 ? ` · ${counts.clinvar} ClinVar ${counts.clinvar === 1 ? 'variant' : 'variants'} to confirm` : '';
  return `${counts.evaluated} evaluated findings · ${counts.priority} to review first${clinvar} · ${counts.notEvaluated} not evaluated · ${counts.notOnArray} not on this file · ${counts.pgxIncomplete} PGx ${counts.pgxIncomplete === 1 ? 'pathway' : 'pathways'} with incomplete coverage`;
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function table(header: string[], rows: string[][]): string[] {
  return [
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ];
}

/** Counselor handoff: what to confirm with a clinical lab, what changed since the last ClinVar update, what to ask. */
export function renderCounselorHandoffMarkdown(handoff: CounselorHandoff): string[] {
  if (!needsLabHandoff(handoff) && !handoff.changesHeadline) return [];
  const lines: string[] = ['', '### Genetic counselor handoff: confirm with a clinical lab', ''];
  if (handoff.confirmations.length > 0) {
    lines.push(
      ...table(
        ['Gene', 'Marker', 'Condition', 'Copies', 'ClinVar classification', 'Type of call', 'Ask the lab for'],
        handoff.confirmations.map((row) => [row.gene, row.marker, row.conditions, row.copies, row.classification, row.callSource, row.labRequest]),
      ),
    );
    if (handoff.confirmationsOverflow > 0) lines.push('', counselorOverflowText(handoff));
  }
  if (handoff.changesHeadline) {
    lines.push('', `**What changed:** ${handoff.changesHeadline}`);
    if (handoff.changeLines.length > 0) lines.push('', ...handoff.changeLines.map((line) => `- ${line}`), '', FINDING_CHANGES_CAVEAT);
  }
  if (needsLabHandoff(handoff)) {
    lines.push('', COUNSELOR_LAB_NOTE, '', '**Questions to bring to the counselor:**', '', ...handoff.questions.map((question) => `- ${question}`));
  }
  return lines;
}

/** Markdown for the lead summary: scannable in under a minute, details follow below it. */
export function renderClinicianSummaryMarkdown(summary: ClinicianSummary): string[] {
  const lines: string[] = [
    '## Summary for the clinician',
    '',
    `- **Data:** ${summary.dataLine}`,
    `- **At a glance:** ${clinicianAtAGlance(summary)}`,
    '',
    '### Review first',
    '',
  ];

  if (summary.priority.length === 0) {
    lines.push(CLINICIAN_EMPTY_PRIORITY);
  } else {
    const hasEffect = summary.priority.some((row) => row.effect);
    const hasActionability = summary.priority.some((row) => row.actionability);
    lines.push(...table(
      ['Gene', 'Marker', 'Topic', 'This file shows', 'Evidence', 'Suggested confirmation', 'Do not claim', ...(hasEffect ? ['Published effect size'] : []), ...(hasActionability ? ['Clinical actionability'] : [])],
      summary.priority.map((row) => [row.gene, row.rsid, row.topic, row.copies, row.evidence, row.confirmation, row.limit, ...(hasEffect ? [row.effect || '—'] : []), ...(hasActionability ? [row.actionability || '—'] : [])]),
    ));
    if (summary.priorityOverflow > 0) lines.push('', clinicianPriorityOverflowText(summary));
  }

  if (summary.clinvar.length > 0) {
    lines.push('', '### ClinVar variants to confirm', '', ...table(
      ['Gene', 'Marker', 'Condition', 'Copies', 'ClinVar classification'],
      summary.clinvar.map((row) => [row.gene, row.rsid, row.conditions, row.copies, row.classification]),
    ), '', clinicianClinvarNote(summary));
    if (summary.clinvarOverflow > 0) lines.push('', clinicianClinvarOverflowText(summary));
  }

  lines.push(...renderCounselorHandoffMarkdown(summary.counselor));

  lines.push('', '### Medication-relevant pharmacogenomics', '');
  if (summary.pgx.length === 0) {
    lines.push(CLINICIAN_EMPTY_PGX);
  } else {
    lines.push(...table(
      ['Pathway', 'Coverage', 'Callable components', 'No usable call'],
      summary.pgx.map((row) => [row.label, row.status, row.callable, row.unavailable]),
    ));
    lines.push('', clinicianPgxLimit(summary));
  }

  lines.push('', '### Suggested follow-up for discussion', '');
  if (summary.tests.length === 0) {
    lines.push(CLINICIAN_EMPTY_TESTS);
  } else {
    lines.push(...summary.tests.map((test) => `- **${test.name}** — ${test.reason} _(basis: ${test.basis})_`));
    lines.push('', clinicianTestsFootnote(summary));
  }

  if (summary.context.length > 0) {
    lines.push('', '### Reported by the patient', '');
    lines.push(...summary.context.map((row) => `- ${row.label}: ${row.value}`));
  }

  lines.push('', '### How to read this document', '', ...summary.readingGuide.map((item) => `- ${item}`));
  return lines;
}
