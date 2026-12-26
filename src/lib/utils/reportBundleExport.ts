import type { GeneratedReport, GenomeSample } from '../types/genomics';
import { buildLabRequestListText, deriveActionablePlan, deriveAllergySensitivityGuidance } from './actionabilityEngine';
import { CYCLE_DIARY_SCHEMA } from './cycleDiary';
import { themesWithPolarity } from './recommendationThemes';
import {
  audienceRequiresRawGenotypes,
  buildReportAudienceMarkdown,
  isContextOnlyMarker,
  type ReportExportAudience,
  type ReportExportOptions,
} from './reportAudienceExport';
import { buildReportReferenceRegistry } from './reportReferences';
import type { ProfileContext } from './profileContext';
import { formatGeneticSexLabel, formatProfileSexLabel } from './uiLabels';
import { normalizeFindingSemantics } from './findingSemantics';
import { buildConditionCoverageSummaries } from './conditionEvidence';
import {
  buildAssertionKey,
  callabilityPolicyForVariantType,
  callabilityStateForResult,
  orientationStateForResult,
} from './callability';
import aiPromptPolicy from '../marker-packs/ai_prompt_policy.json';
import {
  citedReferenceIds,
  countTiers,
  entriesOfTier,
  notEvaluatedReason,
  tierEntries,
} from './exportTiers';

export interface ReportBundleFile {
  filename: string;
  content: string;
}

export interface ReportBundleOptions extends ReportExportOptions {
  profileContext: ProfileContext;
}

const PRIVACY_TEXT = `${aiPromptPolicy.export_disclosures.bundle_privacy_notice}\n`;

function safeName(value: string): string {
  return String(value || 'genome')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'genome';
}

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function diaryCsv(profileContext: ProfileContext): string {
  const fields = CYCLE_DIARY_SCHEMA.fields;
  const header = fields.map((field) => csvCell(field.id)).join(',');
  const rows = (profileContext.safety.cycleDiary || []).map((entry) =>
    fields.map((field) => csvCell(entry.values[field.id] || '')).join(','),
  );
  return [header, ...rows, ''].join('\n');
}

function contextJson(sample: GenomeSample, profileContext: ProfileContext): string {
  return JSON.stringify({
    schema_version: 1,
    profile: {
      sample_id: sample.id,
      sample_name: sample.name,
      chromosome_call_context: formatGeneticSexLabel(sample.genetic_sex),
      ...(profileContext.biologicalSexOverride
        ? {
            profile_sex: {
              value: formatProfileSexLabel(sample.genetic_sex, profileContext.biologicalSexOverride),
              source: 'user_set_override',
            },
          }
        : {}),
    },
    selected_reproductive_context: profileContext.selectedReproductiveContext || null,
    notes: profileContext.notes,
    safety: profileContext.safety,
  }, null, 2) + '\n';
}

function diaryPayload(profileContext: ProfileContext): Record<string, unknown> {
  return {
    schema_version: 1,
    fields: CYCLE_DIARY_SCHEMA.fields.map((field) => ({
      id: field.id,
      label: field.label,
      input_type: field.input_type,
    })),
    entries: (profileContext.safety.cycleDiary || []).map((entry) => ({
      id: entry.id,
      values: entry.values,
    })),
  };
}

/**
 * Readable but compact: objects are expanded to `depth` levels; each array of
 * objects puts one element per line; everything deeper stays on one line. This
 * keeps files greppable without paying for indentation tokens in every row.
 */
export function stringifyExport(value: unknown, depth = 2, indent = ''): string {
  if (Array.isArray(value)) {
    if (value.length === 0 || typeof value[0] !== 'object' || value[0] === null) return JSON.stringify(value);
    const inner = `${indent}  `;
    return `[\n${value.map((item) => `${inner}${JSON.stringify(item)}`).join(',\n')}\n${indent}]`;
  }
  if (value && typeof value === 'object' && depth > 0) {
    const inner = `${indent}  `;
    const rows = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => `${inner}${JSON.stringify(key)}: ${stringifyExport(item, depth - 1, inner)}`);
    return `{\n${rows.join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(value);
}

function dnaAnalysisPayload(options: ReportBundleOptions): Record<string, unknown> {
  const registry = buildReportReferenceRegistry(options.report);
  const includeRawGenotypes = audienceRequiresRawGenotypes(options.audience);
  const technical = options.audience !== 'personal';
  const allergy = deriveAllergySensitivityGuidance(options.report);
  const actionable = deriveActionablePlan(options.report);
  const entries = tierEntries(options.report.sections);
  const notable = entriesOfTier(entries, 'notable');
  const sectionNames = [...new Set(notable.map((entry) => entry.section))];
  const sections = sectionNames.map((name) => ({
    name,
    markers: notable.filter((entry) => entry.section === name).map(({ marker }) => {
      const semantics = normalizeFindingSemantics(marker);
      const result: Record<string, unknown> = {
        link_id: marker.link_id,
        assertion_key: marker.assertion_key || buildAssertionKey(marker),
        rsid: marker.rsid,
        gene: marker.gene,
        variant_name: marker.variant_name,
        variant_type: marker.variant_type,
        callability_policy: callabilityPolicyForVariantType(marker.variant_type),
        callability_state: marker.callability_state || callabilityStateForResult(marker.variant_type, marker.assertion_status),
        orientation_state: marker.orientation_state || orientationStateForResult(marker.assertion_status, marker.requires_orientation_verification),
        effect_allele: marker.effect_allele,
        effect_count: marker.effect_count,
        effect_direction: marker.effect_direction,
        evidence_tier: marker.evidence_tier,
        severity_class: marker.severity_class,
        assertion_status: marker.assertion_status,
        sex_scope: marker.sex_scope,
        context_tags: marker.context_tags,
        interpretation_allowed: marker.interpretation_allowed,
        clinical_confirmation_required: marker.clinical_confirmation_required,
        clinical_semantics: semantics,
        claim_boundaries: {
          do_not_claim: marker.do_not_claim,
          confirm_with: marker.confirm_with,
          raw_dna_limitation: marker.raw_dna_limitation,
        },
        reference_ids: registry.idsByMarker.get(`${name}:${marker.link_id}`) || [],
        sources: (marker.sources || []).map((source) => source.name),
      };
      if (includeRawGenotypes) {
        result.user_genotype = marker.user_genotype;
        result.normalized_genotype = marker.normalized_genotype;
      }
      return result;
    }),
  }));

  // Research/PGx links for markers with no notable signal are not personal context. Clinical
  // (ClinVar, ClinGen) records always stay; the omission is counted, never silent.
  // GWAS Catalog statistics for a common, context-dependent variant add bulk, not personal context, so they
  // follow only markers that asked for attention; medicine-response (ClinPGx) links follow every notable marker.
  const notableLinkIds = new Set(notable.map(({ marker }) => marker.link_id));
  const attentionLinkIds = new Set(notable.filter(({ marker }) => !isContextOnlyMarker(marker)).map(({ marker }) => marker.link_id));
  const catalogAssociations = actionable.catalogAssociations.filter((association) =>
    association.source_type === 'ClinVar'
    || association.source_type === 'ClinGen'
    || association.matched_marker_link_ids.some((linkId) =>
      (association.source_type === 'GWAS Catalog' ? attentionLinkIds : notableLinkIds).has(linkId)));
  const omittedAssociations = actionable.catalogAssociations.length - catalogAssociations.length;

  const counts = countTiers(entries);
  const payload: Record<string, unknown> = {
    schema_version: 2,
    audience: options.audience,
    // The deterministic ranked summary, exactly as built. The clinician file leaves it out: it carries food picks.
    ...(options.summary && options.audience !== 'clinician' ? { ranked_summary: options.summary } : {}),
    generated_at: options.report.generated_at,
    pack_bundle: options.report.pack_bundle ?? null,
    raw_genotypes_included: includeRawGenotypes,
    import_provenance: includeRawGenotypes ? options.report.import_provenance ?? null : null,
    coverage: {
      notable_findings: counts.notable,
      no_notable_signal: counts.quiet,
      not_evaluated: counts.not_evaluated,
      not_on_array: counts.no_data,
      catalog_associations_omitted: omittedAssociations,
      note: 'Full detail is given only for notable findings. Not-evaluated rows produced no conclusion and are not negative results. Omitted catalog associations belong to markers with no notable signal, or are GWAS Catalog statistics for common context-dependent variants; ClinVar and ClinGen records are always kept.',
    },
    allergy_sensitivity: {
      matched_marker_count: allergy.matchedMarkerCount,
      dna_contexts: allergy.dnaContexts,
      medication_safety: allergy.medicationSafety,
    },
    condition_evidence: actionable.conditionEvidence,
    catalog_associations: catalogAssociations,
    genomewide_clinvar_discovery: options.report.genomewide_clinvar ?? null,
    condition_coverage: buildConditionCoverageSummaries(options.report)
      .filter((summary) => actionable.conditionEvidence.some((condition) => condition.id === summary.id)),
    pgx: {
      policy: actionable.pgxGuidance.policy,
      component_coverage: actionable.pgxGuidance.componentCoverage,
      do_not_do: actionable.pgxGuidance.doNotDo,
    },
    recommendations: {
      food: {
        favor: actionable.diet.favorItems,
        avoid: actionable.diet.avoidItems,
      },
      supplements: {
        consider: actionable.supplements,
        avoid_or_confirm_first: actionable.supplementAvoid,
      },
      activity: actionable.activity.recommendationItems,
      // De-duplicated view of the lists above: one entry per theme, with the DNA basis stated once and
      // every merged recommendation id and name kept as provenance. The full item lists stay as they are.
      themes: {
        note: 'Each theme groups recommendations that share a DNA basis. merged_recommendation_ids and merged_names list every original item above, so no recommendation is lost.',
        food: {
          favor: themesWithPolarity(actionable.diet.themes, 'do'),
          limit: themesWithPolarity(actionable.diet.themes, 'limit'),
        },
        supplements: {
          consider: themesWithPolarity(actionable.supplementThemes, 'do'),
          avoid_or_confirm_first: themesWithPolarity(actionable.supplementThemes, 'limit'),
        },
        activity: actionable.activity.themes,
      },
      labs: actionable.labTests,
      clinician_request_list: buildLabRequestListText(actionable.labTests),
    },
    sections,
  };

  if (technical) {
    const quiet = entriesOfTier(entries, 'quiet');
    const notEvaluated = entriesOfTier(entries, 'not_evaluated');
    const noData = entriesOfTier(entries, 'no_data');
    payload.no_notable_signal = quiet.map(({ marker }) => ({
      rsid: marker.rsid,
      gene: marker.gene,
      raw_call: marker.user_genotype,
    }));
    payload.not_evaluated = notEvaluated.map(({ marker }) => ({
      rsid: marker.rsid,
      gene: marker.gene,
      reason: notEvaluatedReason(marker),
      raw_call: marker.user_genotype,
    }));
    payload.not_on_array = { count: noData.length, rsids: noData.map(({ marker }) => marker.rsid) };
  }

  // Cite only what the emitted content references; the catalog index is far larger than any finding needs.
  const cited = citedReferenceIds(JSON.stringify(payload));
  payload.references = registry.references.filter((reference) => cited.has(reference.id));
  return payload;
}

function dnaAnalysisJson(options: ReportBundleOptions): string {
  return `${stringifyExport(dnaAnalysisPayload(options))}\n`;
}

/**
 * Single-file AI handoff. It keeps the report, entered context, and diary
 * together so a user can attach one JSON file to a model without reconstructing
 * the six-file bundle. Raw calls follow the same explicit audience policy as
 * the AI ZIP bundle.
 */
export function buildAiReviewJson(options: ReportBundleOptions): string {
  // The ranked summary sits at the top level of this file, so the nested analysis does not repeat it.
  const dnaAnalysis = dnaAnalysisPayload({ ...options, summary: undefined, audience: 'ai' });
  return `${stringifyExport({
    schema_version: 1,
    export_kind: 'ai_review_json',
    audience: 'ai',
    generated_at: options.report.generated_at,
    pack_bundle: options.report.pack_bundle ?? null,
    profile: {
      sample_id: options.sample.id,
      sample_name: options.sample.name,
      chromosome_call_context: formatGeneticSexLabel(options.sample.genetic_sex),
    },
    raw_genotypes_included: audienceRequiresRawGenotypes('ai'),
    privacy: aiPromptPolicy.export_disclosures.bundle_privacy_notice,
    review_instructions: [aiPromptPolicy.export_disclosures.ai_review_instructions],
    ...(options.summary ? { ranked_summary: options.summary } : {}),
    dna_analysis: dnaAnalysis,
    context: JSON.parse(contextJson(options.sample, options.profileContext)),
    diary: diaryPayload(options.profileContext),
  })}\n`;
}

export function buildReportBundleFiles(options: ReportBundleOptions): ReportBundleFile[] {
  const prefix = safeName(options.sample.name);
  const generatedAt = new Date().toISOString();
  const fileNames = ['report.md', 'dna_analysis.json', 'context.json', 'diary.csv', 'manifest.json', 'PRIVACY.txt'];
  return [
    { filename: 'report.md', content: buildReportAudienceMarkdown(options) },
    { filename: 'dna_analysis.json', content: dnaAnalysisJson(options) },
    { filename: 'context.json', content: contextJson(options.sample, options.profileContext) },
    { filename: 'diary.csv', content: diaryCsv(options.profileContext) },
    {
      filename: 'manifest.json',
      content: JSON.stringify({
        schema_version: 1,
        profile_id: options.sample.id,
        profile_name: options.sample.name,
        chromosome_call_context: formatGeneticSexLabel(options.sample.genetic_sex),
        audience: options.audience,
        generated_at: generatedAt,
        pack_bundle: options.report.pack_bundle ?? null,
        raw_genotypes_included: audienceRequiresRawGenotypes(options.audience),
        import_provenance: audienceRequiresRawGenotypes(options.audience) ? options.report.import_provenance ?? null : null,
        context_included: true,
        files: fileNames,
      }, null, 2) + '\n',
    },
    { filename: 'PRIVACY.txt', content: PRIVACY_TEXT },
  ];
}

export function reportBundleFilename(sampleName: string, audience: ReportExportAudience): string {
  return `${safeName(sampleName)}_${audience}_bundle.zip`;
}

export const reportBundlePrivacyText = PRIVACY_TEXT;
