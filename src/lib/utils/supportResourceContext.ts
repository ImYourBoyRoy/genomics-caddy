// ./src/lib/utils/supportResourceContext.ts
/**
 * Selects the evidence, phenotype, laboratory, food-safety, and callability
 * resources that belong in an AI consultation context.
 *
 * The source JSON files are intentionally kept separate from marker packs:
 * marker packs describe genotype-linked observations, while these resources
 * describe what must be asked, checked, confirmed, or avoided before acting.
 * This module is the runtime bridge between those resources and the prompt.
 */

import actionabilityGuidance from '../marker-packs/actionability_guidance.json';
import activityGuardrails from '../marker-packs/activity_guardrails.json';
import allergySensitivityCatalog from '../marker-packs/allergy_sensitivity_catalog.json';
import bpdSymptomContext from '../marker-packs/bpd_symptom_context.json';
import callabilityRules from '../marker-packs/callability_rules.json';
import cycleSupport from '../marker-packs/cycle_support_guidance.json';
import consultationModes from '../marker-packs/consultation_modes.json';
import conditionIntegrations from '../marker-packs/condition_integrations.json';
import dietPatternProfiles from '../marker-packs/diet_pattern_profiles.json';
import dietaryRequirements from '../marker-packs/dietary_requirements.json';
import evidencePolicy from '../marker-packs/evidence_policy.json';
import foodNutrientMatrix from '../marker-packs/food_nutrient_matrix.json';
import foodRequirementPrompts from '../marker-packs/food_requirement_prompts.json';
import hairHealthGuidance from '../marker-packs/hair_health_guidance.json';
import inflammationSupportGuidance from '../marker-packs/inflammation_support_guidance.json';
import labOverlays from '../marker-packs/lab_overlays.json';
import mealPlanningRules from '../marker-packs/meal_planning_rules.json';
import phenotypePrompts from '../marker-packs/phenotype_prompts.json';
import pgxDiplotypeGuidance from '../marker-packs/pgx_diplotype_guidance.json';
import prsRegistry from '../marker-packs/prs_registry.json';
import researchTaxonomy from '../marker-packs/research_taxonomy.json';
import safetyGuardrails from '../marker-packs/safety_guardrails.json';
import supplementSafety from '../marker-packs/supplement_safety.json';
import sourceRegistry from '../marker-packs/source_registry.json';
import userDietProfileSchema from '../marker-packs/user_diet_profile_schema.json';
import {
  activeReproductiveContextIds,
  cycleSupportDomainsForContextIds,
  cycleSupportEvidenceLayersForContextIds,
  hasReproductivePersonalContext,
  reproductiveContextIdsForProfileText,
  selectedReproductiveContextOption,
} from './reproductiveContext';
import { activityDomainMatchesPersonalContext, activityPersonalContextText } from './activityContext';
import { reviewCycleDiary, type CycleDiaryReview } from './cycleDiaryReview';
import { cycleDiaryAppliesToContexts } from './cycleDiary';
import type { PersonalSafetyContext } from './personalSafetyContext';
import { isVerifiedAssertionStatus } from './reportStatuses';

export type SupportConsultationMode = typeof consultationModes.modes[number]['id'];

interface HairMarkerEvidenceCandidate {
  link_id?: string;
  rsid?: string;
  effect_allele?: string | null;
  effect_count?: number | null;
  source_build?: string | null;
  expected_plus_alleles?: string[] | null;
  interpretation_allowed?: boolean;
  assertion_status?: unknown;
}

/** Only route a hair marker when the report confirms this exact effect allele. */
export function exactHairMarkerIdsFromEvidence(
  candidates: readonly HairMarkerEvidenceCandidate[],
): string[] {
  const contextsByRsid = new Map(
    hairHealthGuidance.marker_contexts.map((context) => [context.rsid.toLowerCase(), context]),
  );
  const matchedIds = new Set<string>();
  for (const candidate of candidates) {
    const rsid = String(candidate.rsid || '').trim().toLowerCase();
    const context = contextsByRsid.get(rsid);
    if (!context || candidate.effect_count == null || candidate.effect_count <= 0) continue;
    if (candidate.interpretation_allowed !== true || !isVerifiedAssertionStatus(candidate.assertion_status)) continue;
    const effectAllele = context.effect_allele.toUpperCase();
    if (String(candidate.effect_allele || '').trim().toUpperCase() !== effectAllele) continue;
    if (!/^GRCH(?:37|38)$/.test(String(candidate.source_build || '').trim().toUpperCase())) continue;
    if (!(candidate.expected_plus_alleles || []).some((allele) => allele.toUpperCase() === effectAllele)) continue;
    matchedIds.add(context.rsid.toLowerCase());
    if (candidate.link_id) matchedIds.add(candidate.link_id.trim().toLowerCase());
  }
  return [...matchedIds];
}

type PromptConditionIntegration = Omit<typeof conditionIntegrations.conditions[number], 'max_relative_signal'> & {
  cross_condition_links?: Array<{
    related_condition_ids: string[];
    summary: string;
    sources: string[];
  }>;
};

export interface SupportResourceContext {
  context_routing: {
    profile_category_ids: string[];
    profile_pack_ids: string[];
    profile_context_ids: string[];
  };
  evidence_policy: {
    tiers: typeof evidencePolicy.tiers;
    claim_policy: typeof evidencePolicy.claim_policy;
    display: typeof evidencePolicy.display;
  };
  safety_guardrails: typeof safetyGuardrails.rules;
  personal_context_notes: typeof safetyGuardrails.personal_context_notes;
  medication_context: typeof safetyGuardrails.medication_context;
  supplement_safety: {
    principles: typeof supplementSafety.principles;
    rules: typeof supplementSafety.rules;
    do_not_do: typeof supplementSafety.do_not_do;
  };
  callability_rules: typeof callabilityRules.rules;
  callability_registry: typeof callabilityRules.variant_type_registry;
  pgx_diplotype?: {
    policy: typeof pgxDiplotypeGuidance.policy;
    genes: typeof pgxDiplotypeGuidance.genes;
    relevant_genes: typeof pgxDiplotypeGuidance.genes;
    do_not_do: typeof pgxDiplotypeGuidance.do_not_do;
    source_registry: Record<string, unknown>;
  };
  phenotype_prompts: typeof phenotypePrompts.domains;
  bpd_symptom_context?: typeof bpdSymptomContext;
  hair_health?: {
    activation_basis: 'matched_dna_finding' | 'user_provided_hair_context' | 'matched_dna_and_user_context';
    policy: typeof hairHealthGuidance.policy;
    marker_contexts: typeof hairHealthGuidance.marker_contexts;
    care_context?: typeof hairHealthGuidance.care_context;
    topic_contexts: typeof hairHealthGuidance.topic_contexts;
    condition_contexts?: typeof hairHealthGuidance.condition_contexts;
    source_ids: string[];
    source_registry: Record<string, unknown>;
  };
  lab_overlays: Array<Record<string, unknown>>;
  inflammation_support?: typeof inflammationSupportGuidance;
  actionability_policy: {
    default_actionability?: string;
    confirm_with_cap?: number;
    safety_notes?: string[];
  };
  actionability_rules: Array<Record<string, unknown>>;
  condition_integrations: Omit<typeof conditionIntegrations, 'conditions'> & {
    conditions: PromptConditionIntegration[];
  };
  food_safety: {
    priority_order: typeof dietaryRequirements.priority_order;
    profile_routes: typeof dietaryRequirements.profile_routes;
    context_routes: typeof dietaryRequirements.context_routes;
    profile_notes: typeof dietaryRequirements.profile_notes;
    recommendation_conflicts: typeof dietaryRequirements.recommendation_conflicts;
    meal_decision_pipeline: typeof mealPlanningRules.decision_pipeline;
    priority_weights: typeof mealPlanningRules.priority_weights;
    relevant_rules: Array<Record<string, unknown>>;
    nutrient_matrix?: typeof foodNutrientMatrix.food_groups;
    diet_pattern_profiles?: typeof dietPatternProfiles.profiles;
    profile_schema?: typeof userDietProfileSchema.schema;
    profile_minimum_required?: typeof userDietProfileSchema.minimum_required_for_food_advice;
    profile_do_not_infer: typeof userDietProfileSchema.do_not_infer;
    source_registry: Record<string, unknown>;
    do_not_do: typeof mealPlanningRules.do_not_do;
    intake_questions?: typeof foodRequirementPrompts.global_first_run_questions;
    conditional_questions: Record<string, string[]>;
  };
  allergy_sensitivity?: {
    display: typeof allergySensitivityCatalog.display;
    dna_contexts: typeof allergySensitivityCatalog.dna_contexts;
    clinical_safety_routes: typeof allergySensitivityCatalog.clinical_safety_routes;
    exposure_checklists: typeof allergySensitivityCatalog.exposure_checklists;
    source_registry: Record<string, unknown>;
  };
  prs_policy: {
    principle: string;
    modules: typeof prsRegistry.prs_modules;
  };
  activity_safety: {
    principles: typeof activityGuardrails.principles;
    simple_framework: typeof activityGuardrails.simple_framework;
    stop_and_escalate: typeof activityGuardrails.stop_and_escalate;
    relevant_domains: typeof activityGuardrails.domains;
    sources: typeof activityGuardrails.sources;
  };
  cycle_support: {
    principles: typeof cycleSupport.principles;
    evidence_layers: typeof cycleSupport.evidence_layers;
    relevant_evidence_layers: typeof cycleSupport.evidence_layers;
    context_options: typeof cycleSupport.context_options;
    marker_contexts: typeof cycleSupport.marker_contexts;
    marker_context_packs: typeof cycleSupport.marker_context_packs;
    intake_schema: typeof cycleSupport.intake_schema;
    diary_schema: typeof cycleSupport.diary_schema;
    review_schema: typeof cycleSupport.review_schema;
    diary_review: CycleDiaryReview | null;
    selected_context_id: string | null;
    active_context_ids: string[];
    context_activation: 'explicit_selection' | 'self_reported_context' | 'profile_context' | 'none';
    domains: typeof cycleSupport.domains;
    relevant_domains: typeof cycleSupport.domains;
    do_not_do: typeof cycleSupport.do_not_do;
    sources: string[];
    source_registry: Record<string, unknown>;
  };
}

const CONSULTATION_PACK = Object.fromEntries(
  consultationModes.modes
    .filter((mode) => typeof mode.pack_id === 'string' && mode.pack_id.trim() !== '')
    .map((mode) => [mode.id, mode.pack_id]),
) as Partial<Record<SupportConsultationMode, string>>;

interface ProfileContextRouting {
  category_ids: string[];
  pack_ids: string[];
  context_ids: string[];
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

/** Route explicitly supplied profile goals/context through the shared taxonomy. */
function routeProfileContext(profileContext?: string): ProfileContextRouting {
  const text = String(profileContext || '').trim().toLowerCase();
  if (!text) return { category_ids: [], pack_ids: [], context_ids: [] };

  const matched = researchTaxonomy.categories.filter((category) =>
    category.keywords.some((keyword) => text.includes(String(keyword).toLowerCase()))
  );
  return {
    category_ids: matched.map((category) => category.id),
    pack_ids: uniqueStrings(matched.flatMap((category) => category.packs)),
    context_ids: reproductiveContextIdsForProfileText(text),
  };
}

function relevantPackIds(
  packIds: string[],
  consultationMode: SupportConsultationMode,
  reproductiveContext?: string,
  personalSafetyContext?: PersonalSafetyContext,
  profileContext?: string,
): { selected: Set<string>; profileRouting: ProfileContextRouting; activeContextIds: string[] } {
  const profileRouting = routeProfileContext(profileContext);
  const selectedContext = selectedReproductiveContextOption(reproductiveContext);
  const activeContextIds = selectedContext
    ? [selectedContext.id]
    : uniqueStrings([
        ...activeReproductiveContextIds('', personalSafetyContext),
        ...profileRouting.context_ids,
      ]);
  const selected = new Set(uniqueStrings([...packIds, CONSULTATION_PACK[consultationMode] || '']));
  for (const packId of profileRouting.pack_ids) selected.add(packId);
  if (activeContextIds.length > 0 || hasReproductivePersonalContext(personalSafetyContext)) {
    selected.add('hormones_reproductive');
  }
  return { selected, profileRouting, activeContextIds };
}

function overlayPackIds(overlay: Record<string, unknown>): string[] {
  const values = overlay.markers_or_packs;
  return Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : [];
}

function selectPhenotypeDomains(
  packIds: Set<string>,
  activeContextIds: readonly string[] = [],
  profileCategoryIds: readonly string[] = [],
): typeof phenotypePrompts.domains {
  return phenotypePrompts.domains.filter((domain) => packIds.has(domain.id)
    || (domain.id === 'pregnancy_response_history' && activeContextIds.includes('pregnancy_postpartum'))
    || profileCategoryIds.includes(domain.id));
}

function selectLabOverlays(packIds: Set<string>): Array<Record<string, unknown>> {
  return labOverlays.overlays.filter((overlay) => {
    const linkedPacks = overlayPackIds(overlay as Record<string, unknown>);
    return linkedPacks.some((packId) => packIds.has(packId));
  }) as Array<Record<string, unknown>>;
}

function selectDietaryRules(packIds: Set<string>): Array<Record<string, unknown>> {
  return dietaryRequirements.rules
    .filter((rule) => {
      const signals = Array.isArray(rule.relevant_pack_signals) ? rule.relevant_pack_signals : [];
      return signals.length > 0 && signals.some((signal) => packIds.has(signal));
    })
    .map((rule) => ({
      id: rule.id,
      label: rule.label,
      rule_type: rule.rule_type,
      priority: rule.priority,
      recommendation: rule.recommendation,
      substitutions: rule.substitutions,
      confirm_with: rule.confirm_with,
      conflict_resolution: rule.conflict_resolution,
      do_not_claim: rule.do_not_claim,
      sources: rule.sources,
    }))
    .slice(0, 18) as Array<Record<string, unknown>>;
}

function selectActionabilityRules(
  packIds: Set<string>,
  matchedGenes?: string[],
  matchedMarkerIds?: string[],
): typeof actionabilityGuidance.rules {
  const explicitFindingScope = matchedGenes !== undefined || matchedMarkerIds !== undefined;
  const geneSet = new Set((matchedGenes || []).map((gene) => gene.trim().toUpperCase()).filter(Boolean));
  const markerSet = new Set((matchedMarkerIds || []).map((marker) => marker.trim().toLowerCase()).filter(Boolean));
  return actionabilityGuidance.rules.filter((rule) => {
    if (explicitFindingScope) {
      const markerMatch = (rule.marker_ids || []).some((marker) => markerSet.has(marker.trim().toLowerCase()));
      const geneMatch = (rule.genes || []).some((gene) => geneSet.has(gene.trim().toUpperCase()));
      return markerMatch || geneMatch;
    }
    const hints = rule.pack_hints || [];
    return hints.some((packId) => packIds.has(packId));
  });
}

function selectSourceRecords(sourceIds: string[]): Record<string, unknown> {
  const registry = sourceRegistry.sources as Record<string, unknown>;
  const selected: Record<string, unknown> = {};
  for (const sourceId of uniqueStrings(sourceIds)) {
    if (registry[sourceId]) selected[sourceId] = registry[sourceId];
  }
  return selected;
}

function supportSourceIds(
  selectedPackIds: Set<string>,
  relevantCycleDomains: typeof cycleSupport.domains,
  activeContextIds: readonly string[] = [],
  profileCategoryIds: readonly string[] = [],
  relevantActionabilityRules: typeof actionabilityGuidance.rules = [],
  relevantInflammationDomains: typeof inflammationSupportGuidance.domains = [],
  includeDietarySources = true,
): string[] {
  const ids = new Set<string>([
    ...(includeDietarySources ? foodNutrientMatrix.sources : []),
    ...activityGuardrails.sources,
    ...relevantActionabilityRules.flatMap((rule) => rule.sources || []),
    ...supplementSafety.rules.flatMap((rule) => rule.sources),
    ...(relevantInflammationDomains.length > 0 ? inflammationSupportGuidance.sources : []),
    ...relevantCycleDomains.flatMap((domain) => domain.sources || []),
    ...selectPhenotypeDomains(selectedPackIds, activeContextIds, profileCategoryIds).flatMap((domain) => domain.sources || []),
  ]);
  for (const rule of selectDietaryRules(selectedPackIds)) {
    if (Array.isArray(rule.sources)) {
      for (const sourceId of rule.sources) {
        if (typeof sourceId === 'string') ids.add(sourceId);
      }
    }
  }
  return Array.from(ids);
}

function selectConditionalQuestions(packIds: Set<string>): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  const conditionalPrompts = foodRequirementPrompts.conditional_prompts as Record<string, string[]>;
  const promptSignals = foodRequirementPrompts.conditional_prompt_signals as Record<string, string[]>;
  for (const [questionId, questions] of Object.entries(conditionalPrompts)) {
    const linkedPacks = Array.isArray(promptSignals[questionId]) ? promptSignals[questionId] : [];
    if (linkedPacks.some((packId) => packIds.has(packId))) {
      result[questionId] = questions;
    }
  }
  return result;
}

function selectPgxGenes(packIds: Set<string>, matchedMarkerIds?: string[]): typeof pgxDiplotypeGuidance.genes {
  if (!packIds.has('pgx')) return [];
  if (matchedMarkerIds === undefined) return pgxDiplotypeGuidance.genes;
  const markerIds = new Set(matchedMarkerIds.map((id) => id.trim().toLowerCase()));
  return pgxDiplotypeGuidance.genes.filter((gene) =>
    gene.marker_ids.some((id) => markerIds.has(id.trim().toLowerCase()))
  );
}

function selectAllergyDnaContexts(packIds: Set<string>, matchedMarkerIds?: string[]): typeof allergySensitivityCatalog.dna_contexts {
  if (!packIds.has('allergy_atopy_mast_cell')) return [];
  if (matchedMarkerIds === undefined) return allergySensitivityCatalog.dna_contexts;
  const markerIds = new Set(matchedMarkerIds.map((id) => id.trim().toLowerCase()));
  return allergySensitivityCatalog.dna_contexts.filter((context) =>
    context.matched_marker_ids.some((id) => markerIds.has(id.trim().toLowerCase()))
  );
}

function selectAllergyMedicationRoutes(
  packIds: Set<string>,
  actionabilityRules: typeof actionabilityGuidance.rules,
): typeof allergySensitivityCatalog.clinical_safety_routes {
  if (!packIds.has('pgx')) return [];
  const relevantRuleIds = new Set(actionabilityRules.map((rule) => String(rule.id || '')));
  return allergySensitivityCatalog.clinical_safety_routes.filter((route) => relevantRuleIds.has(route.actionability_rule_id));
}

function selectBpdDomains(matchedGenes?: string[], matchedMarkerIds?: string[]): typeof bpdSymptomContext.domains {
  if (matchedGenes === undefined && matchedMarkerIds === undefined) return bpdSymptomContext.domains;
  const genes = new Set((matchedGenes || []).map((gene) => gene.trim().toUpperCase()));
  const markers = new Set((matchedMarkerIds || []).map((marker) => marker.trim().toLowerCase()));
  return bpdSymptomContext.domains.filter((domain) =>
    (domain.marker_genes || []).some((gene) => genes.has(gene.trim().toUpperCase()))
      || (domain.marker_rsids || []).some((marker) => markers.has(marker.trim().toLowerCase()))
  );
}

const researchConditionRequestPatterns: Record<string, RegExp> = {
  pmdd_steroid_sensitivity: /\bpmdd\b|premenstrual dysphoric/i,
  depression_vulnerability_research_context: /\bdepress(?:ion|ive)\b/i,
  anxiety_stress_reactivity_research_context: /\banxiety\b|\banxious\b/i,
  adhd_attention_research_context: /\badhd\b|attention[- ]deficit/i,
  bipolar_spectrum_research_context: /\bbipolar\b/i,
  bpd_symptom_research_context: /\bbpd\b|borderline\s+personality(?:\s+disorder)?/i,
  premenstrual_symptom_gwas_research_context: /premenstrual/i,
};

function explicitlyRequestedResearchConditionIds(context?: string): Set<string> {
  const value = context || '';
  return new Set(Object.entries(researchConditionRequestPatterns)
    .filter(([, pattern]) => pattern.test(value))
    .map(([id]) => id));
}

function selectInflammationDomains(
  matchedGenes?: string[],
  matchedMarkerIds?: string[],
): typeof inflammationSupportGuidance.domains {
  if (matchedGenes === undefined && matchedMarkerIds === undefined) return inflammationSupportGuidance.domains;
  const genes = new Set((matchedGenes || []).map((gene) => gene.trim().toUpperCase()));
  const markers = new Set((matchedMarkerIds || []).map((marker) => marker.trim().toLowerCase()));
  return inflammationSupportGuidance.domains.filter((domain) =>
    domain.marker_ids.some((marker) => markers.has(marker.trim().toLowerCase()))
      || domain.gene_symbols.some((gene) => genes.has(gene.trim().toUpperCase()))
  );
}

function selectActivityDomains(
  packIds: Set<string>,
  reproductiveContext?: string,
  personalSafetyContext?: PersonalSafetyContext,
  activeContextIds: readonly string[] = [],
): typeof activityGuardrails.domains {
  const personalContextText = activityPersonalContextText(personalSafetyContext);
  return activityGuardrails.domains.filter((domain) => {
    const signals = Array.isArray(domain.relevant_pack_signals)
      ? domain.relevant_pack_signals
      : [domain.id];
    return signals.some((signal) => packIds.has(signal))
      || activityDomainMatchesPersonalContext(domain, personalContextText, reproductiveContext, activeContextIds);
  });
}

function selectCycleDomains(packIds: Set<string>): typeof cycleSupport.domains {
  return cycleSupport.domains.filter((domain) => {
    const signals = Array.isArray(domain.relevant_pack_signals) ? domain.relevant_pack_signals : [];
    return signals.length === 0 || signals.some((signal) => packIds.has(signal));
  });
}

/**
 * Build a bounded, pack-aware resource payload. The payload contains rules and
 * questions, not raw DNA, and intentionally keeps the full safety/callability
 * policies present even when a user has few active findings.
 */
export function buildSupportResourceContext({
  packIds,
  matchedConditionIds,
  matchedGenes,
  matchedMarkerIds,
  matchedHairMarkerIds,
  consultationMode = 'general',
  reproductiveContext,
  personalSafetyContext,
  profileContext,
}: {
  packIds: string[];
  /** Matched condition routes from this report; unrelated definitions stay out of AI context. */
  matchedConditionIds?: string[];
  /** Genes and marker identifiers for the findings included in this consultation. */
  matchedGenes?: string[];
  matchedMarkerIds?: string[];
  /** Hair markers whose exact study allele is callable, verified, and present. */
  matchedHairMarkerIds?: string[];
  consultationMode?: SupportConsultationMode;
  reproductiveContext?: string;
  personalSafetyContext?: PersonalSafetyContext;
  /** User-supplied goals/context used only for taxonomy-based resource routing. */
  profileContext?: string;
}): SupportResourceContext {
  const routing = relevantPackIds(
    packIds,
    consultationMode,
    reproductiveContext,
    personalSafetyContext,
    profileContext,
  );
  const selectedPackIds = routing.selected;
  const normalizedMatchedHairMarkerTokens = new Set(
    (matchedHairMarkerIds || []).flatMap((id) => id.trim().toLowerCase().split(':')).filter(Boolean),
  );
  const matchedHairContexts = hairHealthGuidance.marker_contexts.filter((context) =>
    normalizedMatchedHairMarkerTokens.has(context.rsid.toLowerCase()),
  );
  const hasExplicitHairContext = routing.profileRouting.category_ids.includes('hair_health');
  const hairContextText = String(profileContext || '').trim().toLowerCase();
  const matchedHairTopicContexts = hasExplicitHairContext
    ? hairHealthGuidance.topic_contexts.filter((topic) =>
        topic.activation_terms.some((term) => hairContextText.includes(term.toLowerCase())),
      )
    : [];
  const matchedHairConditionTopics = hasExplicitHairContext
    ? hairHealthGuidance.condition_contexts.topics.filter((topic) =>
        topic.activation_terms.some((term) => hairContextText.includes(term.toLowerCase())),
      )
    : [];
  const includeGeneralHairCare = hasExplicitHairContext
    && (matchedHairTopicContexts.length === 0
      || matchedHairTopicContexts.some((topic) => topic.id === 'hair_shedding_cross_domain'));
  const includeHairHealth = matchedHairContexts.length > 0 || hasExplicitHairContext;
  const hairSourceIds = uniqueStrings([
    ...(includeGeneralHairCare ? hairHealthGuidance.care_context.sources : []),
    ...matchedHairTopicContexts.flatMap((topic) => topic.sources),
    ...matchedHairConditionTopics.flatMap((topic) => topic.sources),
    ...matchedHairContexts.flatMap((context) => context.sources),
  ]);
  const phenotype = selectPhenotypeDomains(
    selectedPackIds,
    routing.activeContextIds,
    routing.profileRouting.category_ids,
  ).filter((domain) => domain.id !== 'skin_hair_dermatology' || !includeHairHealth);
  const overlays = selectLabOverlays(selectedPackIds);
  const relevantCycleDomains = cycleSupportDomainsForContextIds(routing.activeContextIds).filter((domain) => {
    const signals = Array.isArray(domain.relevant_pack_signals) ? domain.relevant_pack_signals : [];
    return signals.length === 0 || signals.some((signal) => selectedPackIds.has(signal));
  });
  const relevantCycleEvidenceLayers = cycleSupportEvidenceLayersForContextIds(routing.activeContextIds);
  const diaryReview = cycleDiaryAppliesToContexts(routing.activeContextIds)
    ? reviewCycleDiary(personalSafetyContext?.cycleDiary)
    : null;
  const relevantPgxGenes = selectPgxGenes(selectedPackIds, matchedMarkerIds);
  const relevantActionabilityRules = selectActionabilityRules(selectedPackIds, matchedGenes, matchedMarkerIds);
  const relevantAllergyDnaContexts = selectAllergyDnaContexts(selectedPackIds, matchedMarkerIds);
  const relevantAllergyMedicationRoutes = selectAllergyMedicationRoutes(selectedPackIds, relevantActionabilityRules);
  const explicitlyRequestedResearchIds = explicitlyRequestedResearchConditionIds(profileContext);
  const explicitlyRequestedBpdContext = explicitlyRequestedResearchIds.has('bpd_symptom_research_context');
  const relevantBpdDomains = explicitlyRequestedBpdContext && selectedPackIds.has('neuropsych')
    ? selectBpdDomains().filter((domain) => domain.id !== 'sexual_behavior_context'
      || /sexual/i.test(profileContext || ''))
    : [];
  const relevantInflammationDomains = selectInflammationDomains(matchedGenes, matchedMarkerIds);
  const explicitFindingScope = matchedGenes !== undefined || matchedMarkerIds !== undefined;
  const dietaryProfileValues = Object.values(personalSafetyContext?.dietaryProfile || {});
  const hasPersonalDietaryProfile = dietaryProfileValues.some((values) => Array.isArray(values) && values.length > 0);
  const relevantDietaryRules = selectDietaryRules(selectedPackIds);
  const includeDietaryResources = !explicitFindingScope || hasPersonalDietaryProfile || relevantDietaryRules.length > 0;
  const includePgxSupport = !explicitFindingScope || relevantPgxGenes.length > 0;
  const includeAllergySupport = !explicitFindingScope
    || relevantAllergyDnaContexts.length > 0
    || relevantAllergyMedicationRoutes.length > 0;
  const matchedConditionIdSet = new Set([...(matchedConditionIds || []), ...explicitlyRequestedResearchIds]);
  const relevantConditionDefinitions = conditionIntegrations.conditions
    .filter((condition) => matchedConditionIdSet.has(condition.id)
      && (condition.signal_type !== 'research_context' || explicitlyRequestedResearchIds.has(condition.id)));
  const relevantConditionSourceIds = relevantConditionDefinitions.flatMap((condition) => [
    ...condition.sources,
    ...(((condition as PromptConditionIntegration).cross_condition_links || [])
      .flatMap((link) => link.sources)),
  ]);
  const selectedSourceRecords = selectSourceRecords([
    ...supportSourceIds(
      selectedPackIds,
      relevantCycleDomains,
      routing.activeContextIds,
      routing.profileRouting.category_ids,
      relevantActionabilityRules,
      relevantInflammationDomains,
      includeDietaryResources,
    ),
    ...relevantCycleEvidenceLayers.flatMap((layer) => layer.sources || []),
    ...relevantPgxGenes.flatMap((gene) => gene.sources || []),
    ...(relevantBpdDomains.length > 0 ? bpdSymptomContext.sources : []),
    ...relevantConditionSourceIds,
    ...(relevantAllergyDnaContexts.length > 0 || relevantAllergyMedicationRoutes.length > 0
      ? allergySensitivityCatalog.source_ids
      : []),
    ...hairSourceIds,
  ]);

  return {
    context_routing: {
      profile_category_ids: routing.profileRouting.category_ids,
      profile_pack_ids: routing.profileRouting.pack_ids,
      profile_context_ids: routing.profileRouting.context_ids,
    },
    evidence_policy: {
      tiers: evidencePolicy.tiers,
      claim_policy: evidencePolicy.claim_policy,
      display: evidencePolicy.display,
    },
    safety_guardrails: safetyGuardrails.rules,
    personal_context_notes: safetyGuardrails.personal_context_notes,
    medication_context: safetyGuardrails.medication_context,
    supplement_safety: {
      principles: supplementSafety.principles,
      rules: supplementSafety.rules,
      do_not_do: supplementSafety.do_not_do,
    },
    callability_rules: callabilityRules.rules,
    callability_registry: callabilityRules.variant_type_registry,
    ...(includePgxSupport ? { pgx_diplotype: {
      policy: pgxDiplotypeGuidance.policy,
      genes: relevantPgxGenes,
      relevant_genes: relevantPgxGenes,
      do_not_do: pgxDiplotypeGuidance.do_not_do,
      source_registry: selectedSourceRecords,
    } } : {}),
    phenotype_prompts: phenotype,
    ...(relevantBpdDomains.length > 0 ? {
      bpd_symptom_context: { ...bpdSymptomContext, domains: relevantBpdDomains },
    } : {}),
    ...(includeHairHealth ? {
      hair_health: {
        activation_basis: matchedHairContexts.length > 0
          ? (hasExplicitHairContext ? 'matched_dna_and_user_context' : 'matched_dna_finding')
          : 'user_provided_hair_context',
        policy: hairHealthGuidance.policy,
        marker_contexts: matchedHairContexts,
        ...(includeGeneralHairCare ? { care_context: hairHealthGuidance.care_context } : {}),
        topic_contexts: matchedHairTopicContexts,
        ...(matchedHairConditionTopics.length > 0 ? {
          condition_contexts: {
            availability: hairHealthGuidance.condition_contexts.availability,
            topics: matchedHairConditionTopics,
          },
        } : {}),
        source_ids: hairSourceIds,
        source_registry: selectSourceRecords(hairSourceIds),
      },
    } : {}),
    lab_overlays: overlays,
    ...(relevantInflammationDomains.length > 0 ? {
      inflammation_support: {
        ...inflammationSupportGuidance,
        domains: relevantInflammationDomains,
        lab_ids: inflammationSupportGuidance.lab_ids.filter((lab) =>
          relevantInflammationDomains.some((domain) => domain.lab_ids.includes(lab.id))
        ),
      },
    } : {}),
    actionability_policy: {
      default_actionability: actionabilityGuidance.policy?.default_actionability,
      confirm_with_cap: actionabilityGuidance.policy?.confirm_with_cap,
      safety_notes: actionabilityGuidance.policy?.safety_notes,
    },
    actionability_rules: relevantActionabilityRules.map((rule) => ({
      id: rule.id,
      genes: rule.genes,
      marker_ids: rule.marker_ids,
      actionability_class: rule.actionability_class,
      severity_classes: rule.severity_classes,
      interpretation_contains: rule.interpretation_contains,
      pack_hints: rule.pack_hints,
      favor: rule.favor,
      avoid: rule.avoid,
      supplements: rule.supplements,
      lab_tests: rule.lab_tests,
      medication_context: rule.medication_context,
      notes: rule.notes,
      sources: rule.sources,
    })),
    condition_integrations: {
      ...conditionIntegrations,
      policy: {
        ...conditionIntegrations.policy,
        coverage_gaps: [],
      },
      conditions: relevantConditionDefinitions
        .map((condition) => Object.fromEntries(
          Object.entries(condition).filter(([key]) => key !== 'max_relative_signal'),
        ) as PromptConditionIntegration),
    },
    food_safety: {
      priority_order: dietaryRequirements.priority_order,
      profile_routes: dietaryRequirements.profile_routes,
      context_routes: dietaryRequirements.context_routes,
      profile_notes: dietaryRequirements.profile_notes,
      recommendation_conflicts: dietaryRequirements.recommendation_conflicts,
      meal_decision_pipeline: mealPlanningRules.decision_pipeline,
      priority_weights: mealPlanningRules.priority_weights,
      relevant_rules: relevantDietaryRules,
      ...(includeDietaryResources ? {
        nutrient_matrix: foodNutrientMatrix.food_groups,
        diet_pattern_profiles: dietPatternProfiles.profiles,
        profile_schema: userDietProfileSchema.schema,
        profile_minimum_required: userDietProfileSchema.minimum_required_for_food_advice,
        intake_questions: foodRequirementPrompts.global_first_run_questions,
      } : {}),
      profile_do_not_infer: userDietProfileSchema.do_not_infer,
      source_registry: selectedSourceRecords,
      do_not_do: mealPlanningRules.do_not_do,
      conditional_questions: selectConditionalQuestions(selectedPackIds),
    },
    ...(includeAllergySupport ? { allergy_sensitivity: {
      display: allergySensitivityCatalog.display,
      dna_contexts: relevantAllergyDnaContexts,
      clinical_safety_routes: relevantAllergyMedicationRoutes,
      exposure_checklists: allergySensitivityCatalog.exposure_checklists,
      source_registry: selectedSourceRecords,
    } } : {}),
    prs_policy: {
      principle: prsRegistry.principle,
      modules: prsRegistry.prs_modules,
    },
    activity_safety: {
      principles: activityGuardrails.principles,
      simple_framework: activityGuardrails.simple_framework,
      stop_and_escalate: activityGuardrails.stop_and_escalate,
      relevant_domains: selectActivityDomains(
        selectedPackIds,
        reproductiveContext,
        personalSafetyContext,
        routing.activeContextIds,
      ),
      sources: activityGuardrails.sources,
    },
    cycle_support: {
      principles: cycleSupport.principles,
      evidence_layers: cycleSupport.evidence_layers,
      relevant_evidence_layers: relevantCycleEvidenceLayers,
      context_options: cycleSupport.context_options,
      marker_contexts: cycleSupport.marker_contexts,
      marker_context_packs: cycleSupport.marker_context_packs,
      intake_schema: cycleSupport.intake_schema,
      diary_schema: cycleSupport.diary_schema,
      review_schema: cycleSupport.review_schema,
      diary_review: diaryReview,
      selected_context_id: selectedReproductiveContextOption(reproductiveContext)?.id || null,
      active_context_ids: routing.activeContextIds,
      context_activation: selectedReproductiveContextOption(reproductiveContext)
        ? 'explicit_selection'
        : activeReproductiveContextIds('', personalSafetyContext).length > 0
          ? 'self_reported_context'
          : routing.profileRouting.context_ids.length > 0
            ? 'profile_context'
          : 'none',
      domains: cycleSupport.domains,
      relevant_domains: relevantCycleDomains,
      do_not_do: cycleSupport.do_not_do,
      sources: relevantCycleDomains.flatMap((domain) => domain.sources || []),
      source_registry: selectedSourceRecords,
    },
  };
}
