// ./src/lib/utils/aiPrompt.ts
/**
 * AI system prompt construction and model intelligence utilities.
 *
 * Responsibilities:
 * - Assemble the full system prompt including genomic JSON context, user
 *   biohacking profile, date-aware bloodwork aging warnings, and custom
 *   instructions.
 * - Calculate context statistics (active vs total variants sent to LLM).
 * - Detect active finding categories to drive dynamic curated helper prompts.
 * - Classify models as reasoning-capable or vision-capable.
 *
 * Key Inputs:  GeneratedReport, GenomeSample, selectedPacks, userProfile.
 * Key Outputs: Fully assembled system prompt string, context stats, model flags.
 */

import type { GeneratedReport, GenomeSample, EvaluatedMarker } from "../types/genomics";
import type { QdrantHit } from "../types/research";
import aiPromptHelpers from "../marker-packs/ai_prompt_helpers.json";
import aiPromptPolicy from "../marker-packs/ai_prompt_policy.json";
import consultationModes from "../marker-packs/consultation_modes.json";
import { buildVectorResearchBlock, type VectorSearchMeta } from "./qdrantRag";
import { markerPacksStore } from "./markerPacksState.svelte";
import { buildSupportResourceContext, exactHairMarkerIdsFromEvidence } from "./supportResourceContext";
import {
  buildCatalogAssociationSummaries,
  buildConditionCoverageSummaries,
  buildConditionEvidenceSummaries,
} from './conditionEvidence';
import { getLaypersonTranslation, getSimpleFindingCopy, type LaypersonTranslation } from "./layperson";
import { normalizeFindingSemantics } from './findingSemantics';
import { isCallableGenotype } from './genotype';
import {
  buildAssertionKey,
  callabilityPolicyForVariantType,
  callabilityStateForResult,
  orientationStateForResult,
} from './callability';
import type { PersonalSafetyContext } from "./personalSafetyContext";
import { formatGeneticSexLabel } from "./uiLabels";
import type { ReportSummary } from "./reportSummary.types";
import {
  buildRankedSummaryPayload,
  rankedSummaryRulesBlock,
  rankedSummaryStarterQuestions,
} from "./rankedSummaryContext";

// ---------------------------------------------------------------------------
// Shared Interfaces (re-exported for convenience)
// ---------------------------------------------------------------------------

export interface UserBiohackingProfile {
  goals: string;
  challenges: string;
  relevantBodySystems: string;
  reproductiveHormoneContext: string;
  diet: string;
  supplements: string;
  medications: string;
  bloodwork: string;
  diagnoses: string;
  supportiveTests: string;
  /** Explicit profile-owner correction, included only when profile context is enabled. */
  biologicalSexContext?: string;
  injectProfile: boolean;
}

export interface ContextStats {
  included: number;
  total: number;
}

export type ActiveCategories = Record<string, boolean>;

export interface CuratedQuestion {
  label: string;
  text: string;
}

// ---------------------------------------------------------------------------
// Default System Instructions
// ---------------------------------------------------------------------------

export const DEFAULT_INSTRUCTIONS = aiPromptPolicy.default_instructions.join("\n");

// ---------------------------------------------------------------------------
// System Prompt Builder
// ---------------------------------------------------------------------------

export type AiContextMode =
  | "active_findings"
  | "active_context_dependent"
  | "selected_pack_active"
  | "full_selected"
  | "clinical_checklist"
  | "evidence_audit"
  | "developer_raw_json";

export type ConsultationMode = typeof consultationModes.modes[number]["id"];

export interface ConsultationModeInfo {
  label: string;
  icon: string;
  instructions: string;
}

/** User-facing mode metadata is resource-authored so labels and safety focus cannot drift from routing. */
export const CONSULTATION_MODES = Object.fromEntries(
  consultationModes.modes.map(({ id, label, icon, instructions }) => [id, { label, icon, instructions }]),
) as Record<ConsultationMode, ConsultationModeInfo>;

type AiPromptHelper = typeof aiPromptHelpers.helpers[number];

const AI_PROMPT_HELPERS = aiPromptHelpers.helpers as AiPromptHelper[];

export interface PromptBuildParams {
  selectedSample: GenomeSample;
  generatedReport: GeneratedReport;
  selectedPacks: Record<string, boolean>;
  onlyActiveFindings: boolean;
  contextMode: AiContextMode;
  consultationMode: ConsultationMode;
  userProfile: UserBiohackingProfile;
  reproductiveContext?: string;
  personalSafetyContext?: PersonalSafetyContext;
  systemInstructions: string;
  laypersonMap: Record<string, { simpleImpact: string; simpleMeaning: string }>;
  qdrantHits?: QdrantHit[];
  vectorSearchMeta?: VectorSearchMeta;
  /** JSON pretty-print indent; `null` emits compact JSON (needed for ChatGPT size limits). Default 2. */
  jsonIndent?: number | null;
  /** Cap included findings after filtering (highest effect_count first). */
  maxFindings?: number | null;
  /** Drop bulky support/catalog/coverage blobs when fitting a cloud token budget. */
  omitHeavyContext?: boolean;
  /**
   * The app's deterministic ranked summary. When present it leads the JSON context as `ranked_summary`
   * and the prompt tells the model to treat its order as authoritative. Absent: the prompt is unchanged.
   */
  summary?: ReportSummary;
}

/**
 * Whether a section/pack belongs in the context-mode candidate pool.
 * `active_findings` and `developer_raw_json` scan all packs; other modes
 * require the pack to be selected.
 */
export function sectionInCandidatePool(
  contextMode: AiContextMode,
  isPackSelected: boolean,
): boolean {
  if (contextMode === "active_findings" || contextMode === "developer_raw_json") return true;
  return isPackSelected;
}

/** Mode filter for a callable genotype already known to be present. */
export function markerMatchesContextMode(
  m: EvaluatedMarker,
  contextMode: AiContextMode,
): boolean {
  switch (contextMode) {
    case "active_findings":
    case "selected_pack_active":
    case "evidence_audit":
      return (m.effect_count ?? 0) > 0;
    case "active_context_dependent":
      return (m.effect_count ?? 0) > 0 || m.severity_class === "context_dependent";
    case "full_selected":
    case "developer_raw_json":
      return true;
    case "clinical_checklist":
      return (
        m.clinical_confirmation_required === true ||
        m.severity_class === "confirmation_required" ||
        m.severity_class === "high_risk" ||
        m.severity_class === "moderate_risk"
      );
    default:
      return true;
  }
}

export type MarkerPayload = ReturnType<typeof buildMarkerPayload>;

export interface CandidateFinding {
  pack_id?: string;
  section_name: string;
  marker: EvaluatedMarker;
  payload: MarkerPayload;
}

/**
 * Build the context-mode candidate pool (before ask-scoped ranking / budgets).
 * Shared by `buildSystemPrompt`, `calculateContextStats`, and the consultation packer.
 */
export function buildCandidatePool(
  generatedReport: GeneratedReport,
  selectedPacks: Record<string, boolean>,
  contextMode: AiContextMode,
  laypersonMap: Record<string, LaypersonTranslation> = {},
): CandidateFinding[] {
  const pool: CandidateFinding[] = [];
  for (const sec of generatedReport.sections ?? []) {
    const pack = markerPacksStore.manifest.packs.find(
      (p) => p.label === sec.name || markerPacksStore.packs[p.id]?.name === sec.name,
    );
    const isPackSelected = pack ? selectedPacks[pack.id] === true : false;
    if (!sectionInCandidatePool(contextMode, isPackSelected)) continue;

    for (const m of sec.markers ?? []) {
      if (m.severity_class === "no_data" || !isCallableGenotype(m.user_genotype)) continue;
      if (!markerMatchesContextMode(m, contextMode)) continue;
      pool.push({
        pack_id: pack?.id,
        section_name: sec.name,
        marker: m,
        payload: buildMarkerPayload(m, laypersonMap),
      });
    }
  }
  return pool;
}

/**
 * Build a slim variant payload for a single marker to include in context JSON.
 */
export function buildMarkerPayload(
  m: EvaluatedMarker,
  laypersonMap: Record<string, LaypersonTranslation>
) {
  const layperson = getLaypersonTranslation(m, laypersonMap);
  const simpleCopy = getSimpleFindingCopy(m, layperson);
  return {
    link_id: m.link_id,
    assertion_key: m.assertion_key || buildAssertionKey(m),
    rsid: m.rsid,
    gene: m.gene,
    variant_name: m.variant_name || undefined,
    variant_type: m.variant_type || undefined,
    source_build: m.source_build || undefined,
    expected_plus_alleles: m.expected_plus_alleles || undefined,
    callability_policy: callabilityPolicyForVariantType(m.variant_type),
    callability_state: m.callability_state || callabilityStateForResult(m.variant_type, m.assertion_status),
    orientation_state: m.orientation_state || orientationStateForResult(m.assertion_status, m.requires_orientation_verification),
    // These are the exact calls from the active profile's local genotype
    // database. Keep the legacy `genotype` alias for prompt compatibility.
    user_genotype: m.user_genotype,
    normalized_genotype: m.normalized_genotype,
    genotype: m.user_genotype,
    effect_allele: m.effect_allele,
    effect_count: m.effect_count,
    direction: m.effect_direction,
    evidence_tier: m.evidence_tier,
    sex_scope: m.sex_scope || undefined,
    context_tags: m.context_tags || undefined,
    severity: m.severity_class,
    clinical_semantics: normalizeFindingSemantics(m),
    assertion_status: m.assertion_status,
    interpretation_allowed: m.interpretation_allowed,
    reference_ids: m.reference_ids || [],
    claim_boundaries: {
      do_not_claim: m.do_not_claim,
      confirm_with: m.confirm_with,
      raw_dna_limitation: m.raw_dna_limitation || undefined,
      clinical_confirmation_required: m.clinical_confirmation_required === true,
    },
    source_names: (m.sources || []).map((source) => source.name),
    layperson_summary: layperson
      ? {
          simple_impact: simpleCopy.plain_title,
          direction: simpleCopy.direction_label,
          simple_meaning: simpleCopy.signal,
          why_it_matters: simpleCopy.why_it_matters,
          review_action: simpleCopy.review_action,
        }
      : undefined,
    impact: m.impact,
    interpretation: m.interpretation,
  };
}

/**
 * Assemble the complete system prompt injected as the first message to the LLM.
 */
export function buildSystemPrompt(params: PromptBuildParams): string {
  const {
    selectedSample, generatedReport, selectedPacks, onlyActiveFindings,
    contextMode = "active_findings",
    consultationMode = "general",
    userProfile, systemInstructions, laypersonMap,
    reproductiveContext,
    personalSafetyContext,
    qdrantHits = [],
    vectorSearchMeta,
    jsonIndent = 2,
    maxFindings = null,
    omitHeavyContext = false,
    summary,
  } = params;

  const todayStr = new Date().toDateString();
  const sharedReproductiveContext = userProfile.injectProfile ? reproductiveContext : undefined;
  const sharedPersonalSafetyContext = userProfile.injectProfile ? personalSafetyContext : undefined;

  // --- Genomic JSON Context (candidate pool, optionally capped) ---
  let pool =
    contextMode === "developer_raw_json"
      ? []
      : buildCandidatePool(generatedReport, selectedPacks, contextMode, laypersonMap);

  if (typeof maxFindings === "number" && maxFindings >= 0 && pool.length > maxFindings) {
    pool = [...pool]
      .sort((a, b) => (b.payload.effect_count ?? 0) - (a.payload.effect_count ?? 0))
      .slice(0, maxFindings);
  }

  let sectionsData: Array<{ pack_id?: string; section_name: string; findings: MarkerPayload[] }> = [];
  if (contextMode !== "developer_raw_json") {
    const bySection = new Map<string, { pack_id?: string; section_name: string; findings: MarkerPayload[] }>();
    for (const row of pool) {
      const key = String(row.pack_id ?? row.section_name);
      const existing = bySection.get(key);
      if (existing) {
        existing.findings.push(row.payload);
      } else {
        bySection.set(key, {
          pack_id: row.pack_id,
          section_name: row.section_name,
          findings: [row.payload],
        });
      }
    }
    sectionsData = [...bySection.values()];
  }

  const supportPackIds = contextMode === "developer_raw_json"
    ? markerPacksStore.manifest.packs.map((pack) => pack.id)
    : sectionsData
      .map((section) => section.pack_id)
      .filter((packId): packId is string => typeof packId === "string");
  const supportFindings = sectionsData.flatMap((section) => section.findings).filter((finding) => (
    (finding.effect_count ?? 0) > 0
      || ['high_risk', 'moderate_risk', 'low_risk', 'confirmation_required', 'context_dependent'].includes(finding.severity)
  ));
  const conditionEvidence = buildConditionEvidenceSummaries(generatedReport);
  const matchedConditionIds = new Set(conditionEvidence.map((summary) => summary.id));
  const conditionCoverage = buildConditionCoverageSummaries(generatedReport)
    .filter((summary) => matchedConditionIds.has(summary.id));
  const supportResources = buildSupportResourceContext({
    packIds: supportPackIds,
    matchedConditionIds: [...matchedConditionIds],
    matchedGenes: [...new Set(supportFindings.map((finding) => finding.gene).filter(Boolean))],
    matchedMarkerIds: [...new Set(supportFindings.flatMap((finding) => [finding.link_id, finding.rsid]).filter(Boolean))],
    matchedHairMarkerIds: exactHairMarkerIdsFromEvidence(supportFindings),
    consultationMode,
    reproductiveContext: sharedReproductiveContext,
    personalSafetyContext: sharedPersonalSafetyContext,
    profileContext: userProfile.injectProfile
      ? [
          userProfile.goals,
          userProfile.challenges,
          userProfile.relevantBodySystems,
          userProfile.reproductiveHormoneContext,
          userProfile.biologicalSexContext,
          userProfile.bloodwork,
          userProfile.diagnoses,
          userProfile.supportiveTests,
        ].join(' ')
      : undefined,
  });
  const catalogAssociations = buildCatalogAssociationSummaries(generatedReport);

  // --- Construct Payload JSON ---
  let payloadContext: any = {};
  
  if (contextMode === "developer_raw_json") {
    payloadContext = {
      ...(summary ? { ranked_summary: buildRankedSummaryPayload(summary) } : {}),
      app_context: {
        name: "Genomics Caddy",
        version: "1.0.0",
        date: todayStr,
        mode: "Developer raw JSON"
      },
      sample_context: {
        sample_name: selectedSample.name,
        chromosome_call_context: formatGeneticSexLabel(selectedSample.genetic_sex),
        raw_genotypes_included: true,
        raw_genotype_policy: aiPromptPolicy.raw_genotype_policy,
        import_provenance: generatedReport.import_provenance ?? null,
        profile: userProfile.injectProfile ? userProfile : undefined,
        personal_safety_context: sharedPersonalSafetyContext,
        condition_evidence: omitHeavyContext ? undefined : conditionEvidence,
        catalog_associations: omitHeavyContext ? undefined : catalogAssociations,
        condition_coverage: omitHeavyContext ? undefined : conditionCoverage,
        // Full raw reports routinely exceed ChatGPT's instructions cap; keep
        // them for local Ollama developer mode only.
        raw_report: omitHeavyContext ? undefined : generatedReport,
        support_resources: omitHeavyContext ? undefined : supportResources
      }
    };
  } else {
    const modeLabel = {
      active_findings: "Active findings (All packs)",
      active_context_dependent: "Active + context-dependent",
      selected_pack_active: "Selected pack active",
      full_selected: "Full selected packs",
      clinical_checklist: "Clinical confirmation checklist",
      evidence_audit: "Evidence audit"
    }[contextMode] || contextMode;

    payloadContext = {
      ...(summary ? { ranked_summary: buildRankedSummaryPayload(summary) } : {}),
      app_context: {
        name: "Genomics Caddy",
        version: "1.0.0",
        date: todayStr,
        mode: modeLabel
      },
      sample_context: {
        sample_name: selectedSample.name,
        chromosome_call_context: formatGeneticSexLabel(selectedSample.genetic_sex),
        raw_genotypes_included: true,
        raw_genotype_policy: aiPromptPolicy.raw_genotype_policy,
        import_provenance: generatedReport.import_provenance ?? null,
        profile: userProfile.injectProfile ? {
          goals: userProfile.goals.trim() || undefined,
          biologicalSexContext: userProfile.biologicalSexContext?.trim() || undefined,
          challenges: userProfile.challenges.trim() || undefined,
          relevantBodySystems: userProfile.relevantBodySystems.trim() || undefined,
          reproductiveHormoneContext: userProfile.reproductiveHormoneContext.trim() || undefined,
          diet: userProfile.diet.trim() || undefined,
          supplements: userProfile.supplements.trim() || undefined,
          medications: userProfile.medications.trim() || undefined,
          bloodwork: userProfile.bloodwork.trim() || undefined,
          diagnoses: userProfile.diagnoses.trim() || undefined,
          supportiveTests: userProfile.supportiveTests.trim() || undefined
        } : undefined,
        personal_safety_context: sharedPersonalSafetyContext,
        condition_evidence: omitHeavyContext ? undefined : conditionEvidence,
        catalog_associations: omitHeavyContext ? undefined : catalogAssociations,
        condition_coverage: omitHeavyContext ? undefined : conditionCoverage,
        // Catalog-wide gaps are not personal findings. Keep them out of normal
        // consultations; the explicit developer raw export retains them above.
        sections: sectionsData,
        context_budget: omitHeavyContext || maxFindings != null
          ? {
              omit_heavy_context: omitHeavyContext || undefined,
              max_findings: maxFindings ?? undefined,
            }
          : undefined,
      },
      support_resources: omitHeavyContext ? undefined : supportResources,
      rules: aiPromptPolicy.payload_rules,
      forbidden_actions: aiPromptPolicy.forbidden_actions,
      vector_research: buildVectorResearchBlock(qdrantHits, vectorSearchMeta ?? {
        query: "",
        enabled: false,
      }),
    };
  }

  // --- Final Assembly ---
  const instructions = systemInstructions.trim() || DEFAULT_INSTRUCTIONS;
  const modeInfo = CONSULTATION_MODES[consultationMode] || CONSULTATION_MODES.general;
  const specialtyInstructions = `[SPECIALTY CONSULTATION MODE: ${modeInfo.label}]
${modeInfo.instructions}`;
  const conditionInstructions = `[CONDITION EVIDENCE]
${aiPromptPolicy.condition_evidence_instructions}`;
  const jsonText =
    jsonIndent === null || jsonIndent === undefined
      ? JSON.stringify(payloadContext)
      : JSON.stringify(payloadContext, null, jsonIndent);

  return `[SYSTEM INSTRUCTIONS]
- Today's Date: ${todayStr} (${aiPromptPolicy.date_warning})
${instructions}

${specialtyInstructions}

${conditionInstructions}
${summary ? `\n${rankedSummaryRulesBlock()}\n` : ""}
[JSON CONTEXT]
${jsonText}`;
}

// ---------------------------------------------------------------------------
// Context Statistics
// ---------------------------------------------------------------------------

export function calculateContextStats(
  generatedReport: GeneratedReport,
  selectedPacks: Record<string, boolean>,
  contextMode: AiContextMode
): ContextStats {
  let total = 0;
  for (const sec of generatedReport.sections ?? []) {
    const pack = markerPacksStore.manifest.packs.find(
      (p) => p.label === sec.name || markerPacksStore.packs[p.id]?.name === sec.name,
    );
    const isPackSelected = pack ? selectedPacks[pack.id] === true : false;
    if (!sectionInCandidatePool(contextMode, isPackSelected)) continue;
    for (const m of sec.markers ?? []) {
      if (isCallableGenotype(m.user_genotype)) total++;
    }
  }
  const included = buildCandidatePool(generatedReport, selectedPacks, contextMode).length;
  return { included, total };
}

// ---------------------------------------------------------------------------
// Active Category Detection
// ---------------------------------------------------------------------------

/**
 * Detect which finding categories have at least one active variant.
 * Used to filter the curated helper prompt buttons dynamically.
 */
export function getActiveCategories(
  generatedReport: GeneratedReport,
  selectedPacks: Record<string, boolean>
): ActiveCategories {
  const cats: ActiveCategories = Object.fromEntries(
    AI_PROMPT_HELPERS.map((helper) => [helper.id, false]),
  );
  const activeFindings: Array<{ packId: string; marker: EvaluatedMarker }> = [];

  for (const sec of generatedReport.sections) {
    const pack = markerPacksStore.manifest.packs.find(
      (p) => p.label === sec.name || markerPacksStore.packs[p.id]?.name === sec.name
    );
    if (!pack || !selectedPacks[pack.id]) continue;

    for (const m of sec.markers) {
      const isActive =
        (m.effect_count ?? 0) > 0 &&
        isCallableGenotype(m.user_genotype);
      if (!isActive) continue;
      activeFindings.push({ packId: pack.id, marker: m });
    }
  }

  for (const helper of AI_PROMPT_HELPERS) {
    if (helper.fallback) continue;
    cats[helper.id] = activeFindings.some(({ packId, marker }) => {
      const geneSymbols = new Set(
        String(marker.gene || '')
          .split(/[\s/]+/)
          .map((gene) => gene.trim().toUpperCase())
          .filter(Boolean),
      );
      const packMatch = helper.pack_ids?.includes(packId) ?? false;
      const geneMatch = helper.gene_symbols?.some((gene) =>
        geneSymbols.has(String(gene).trim().toUpperCase())
      ) ?? false;
      const rsidMatch = helper.rsids?.some((rsid) =>
        String(rsid).trim().toLowerCase() === String(marker.rsid || '').trim().toLowerCase()
      ) ?? false;
      const clinicalMatch = helper.requires_clinical_confirmation === true
        && marker.clinical_confirmation_required === true;
      return packMatch || geneMatch || rsidMatch || clinicalMatch;
    });
  }
  return cats;
}

// ---------------------------------------------------------------------------
// Dynamic Curated Questions
// ---------------------------------------------------------------------------

/**
 * Generate curated helper prompt buttons based on which finding categories
 * are active in the user's genomic profile.
 */
export function getDynamicQuestions(cats: ActiveCategories, summary?: ReportSummary | null): CuratedQuestion[] {
  // With a ranked summary, its starter questions lead; without one the list is exactly the curated helpers.
  const summaryQuestions = rankedSummaryStarterQuestions(summary);
  const list = AI_PROMPT_HELPERS
    .filter((helper) => !helper.fallback && cats[helper.id])
    .map(({ label, text }) => ({ label, text }));
  if (list.length > 0) return [...summaryQuestions, ...list];

  const fallback = AI_PROMPT_HELPERS.find((helper) => helper.fallback);
  return [...summaryQuestions, ...(fallback ? [{ label: fallback.label, text: fallback.text }] : [])];
}

// ---------------------------------------------------------------------------
// Model Capability Detection
// ---------------------------------------------------------------------------

/** Known reasoning model name patterns. */
const REASONING_PATTERNS = [
  "deepseek", "r1", "think", "reasoning",
  "qwen3", "qwen2.5", "gemma3", "gemma4", "medgemma",
];

/** Known vision-capable model name patterns. */
const VISION_NAME_PATTERNS = [
  "llava", "vision", "minicpm", "moondream", "-vl",
  "gemma3", "gemma4", "medgemma",
  "qwen2.5", "qwen3.5", "qwen3.6",
  "ministral-3",
];

/**
 * Determine if a model name indicates a reasoning / extended thinking model.
 */
export function isReasoningModel(modelName: string): boolean {
  if (!modelName) return false;
  const lower = modelName.toLowerCase();
  return REASONING_PATTERNS.some((p) => lower.includes(p));
}

/**
 * Determine if a model is vision-capable from its name and metadata.
 *
 * Checks three signal sources:
 * 1. Model info keys containing ".vision.", ".mm.", or ".audio."
 * 2. Model families array containing "clip"
 * 3. Model name matching known vision model patterns
 */
export function isModelVisionCapable(
  modelName: string,
  details: {
    details?: { families?: string[]; family?: string };
    model_info?: Record<string, unknown>;
  } | null
): boolean {
  const nameLower = modelName.toLowerCase();

  // If we have actual model details from Ollama, trust them!
  if (details) {
    let hasVisionIndicator = false;
    
    // Check model_info keys for vision indicators (e.g. clip, mllama, vision, vl, projector)
    if (details.model_info) {
      for (const key of Object.keys(details.model_info)) {
        const keyLower = key.toLowerCase();
        if (
          keyLower.includes(".vision.") || 
          keyLower.includes(".mm.") || 
          keyLower.includes(".audio.") ||
          keyLower.includes("vision_projector") ||
          keyLower.includes("clip") ||
          keyLower.includes("mllama")
        ) {
          hasVisionIndicator = true;
          break;
        }
      }
    }
    
    // Check families metadata
    const families = details.details?.families || [];
    const family = details.details?.family || "";
    
    const isVisionFamily = (fam: string) => {
      const fLower = fam.toLowerCase();
      return (
        fLower.includes("clip") || 
        fLower.includes("mllama") || 
        fLower.includes("vision") ||
        fLower.includes("-vl") ||
        fLower.includes("vl")
      );
    };

    if (isVisionFamily(family) || families.some(isVisionFamily)) {
      hasVisionIndicator = true;
    }
    
    return hasVisionIndicator;
  }

  // Fallback to name pattern heuristics ONLY if details are unavailable
  return VISION_NAME_PATTERNS.some((p) => nameLower.includes(p));
}

/**
 * Extract the context window size from model metadata, defaulting to 4096.
 */
export function getContextWindow(
  modelInfo: Record<string, unknown> | undefined
): number {
  if (!modelInfo) return 4096;
  for (const key of Object.keys(modelInfo)) {
    if (key.endsWith(".context_length")) {
      const val = Number(modelInfo[key]);
      if (val > 0) return val;
    }
  }
  return 4096;
}

/**
 * Filter out non-chat models (embedding, reranker) from the model list.
 */
export function filterChatModels(modelNames: string[]): string[] {
  return modelNames.filter((name) => {
    const lower = name.toLowerCase();
    return (
      !lower.includes("embed") &&
      !lower.includes("embedding") &&
      !lower.includes("reranker") &&
      !lower.includes("bge-") &&
      !lower.includes("colbert")
    );
  });
}

/**
 * Auto-select the best available model from a list of chat models.
 * Prefers Gemma 4, then larger Gemma/Qwen variants, then falls back to first.
 */
export function autoSelectModel(
  models: string[],
  currentSelection: string
): string {
  if (currentSelection && models.includes(currentSelection)) {
    return currentSelection;
  }
  const preferred = [
    "gemma4:e4b", "gemma4:26b", "gemma4:31b",
    "qwen3.5:27b", "qwen3:32b",
    "llama3.1:latest",
  ];
  for (const p of preferred) {
    if (models.includes(p)) return p;
  }
  return models.length > 0 ? models[0] : "";
}
