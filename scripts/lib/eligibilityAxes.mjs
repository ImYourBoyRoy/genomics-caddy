/**
 * Four-axis eligibility classification for curated marker assertions (approved 2026-12-14, decision D1 in
 * docs/superpowers/specs/2026-12-13-product-vision-architecture-review.md, sections 3 and 9).
 *
 * The single evidence-tier letter answers three questions at once. These axes keep them apart:
 *   evidence_tier   how strong the scientific support is            T1 | T2 | T2_polygenic_context | T3 | guardrail | unclassified
 *   assay_validity  can a consumer array observe it reliably?       see ASSAY_VALIDITY
 *   output_class    what the app may say about it                   see OUTPUT_CLASSES
 *   actionability   the established clinical action, as authored    clinical_actionability.level or "not_stated"
 *
 * Everything is DERIVED from fields the packs already carry; nothing is written back to a pack and no displayed
 * wording depends on it yet. Tier 4 (validated quantitative models) can only come from a registered model, never
 * from a pack row, so no assertion is ever classified T4 here.
 *
 * "array_unvalidated" is the honest default for a callable array SNP: no per-probe analytical-validity evidence is
 * recorded for any marker yet, so nothing is classified "array_validated".
 */

export const EVIDENCE_TIERS = ['T1', 'T2', 'T2_polygenic_context', 'T3', 'guardrail', 'unclassified'];

export const ASSAY_VALIDITY = [
  'array_validated', // reserved: needs probe-specific validity evidence in the research registry (none recorded yet)
  'array_unvalidated', // callable SNP with a verified allele orientation
  'array_orientation_blocked', // SNP the engine refuses to score (no allele set, or palindromic without a strand basis)
  'array_proxy', // a compatible call does not establish the linked variant or haplotype
  'sequencing_required', // gene panels, rare variants, indels, CNVs, haplotypes, star alleles, repeats
  'clinical_assay_required', // HLA typing and similar dedicated clinical assays
  'model_required', // polygenic panels and score modules: a registered, validated model is needed
  'not_observable', // context-only constructs (pathways, loci, overlays) with no single observable call
  'not_applicable', // guardrails and research gaps make no observation
];

export const OUTPUT_CLASSES = [
  'guardrail',
  'context',
  'confirm_then_discuss',
  'medication_related_statement',
  'quantitative_population_estimate', // reserved for registered models
  'quantitative_personal_estimate', // reserved for registered models
];

const SCORED = new Set(['scored', 'scored_strand_verified']);
const SEQUENCING = new Set([
  'gene_panel', 'syndrome_panel', 'variant_panel', 'rare_variant', 'indel', 'indel_or_promoter_variant',
  'copy_number_variant', 'copy_number_variant_panel', 'haplotype', 'star_allele', 'repeat', 'str_repeat', 'vntr',
  'microsatellite', 'pharmacogenomic_panel', 'pharmacogenomic_repeat',
]);
const CLINICAL_ASSAY = new Set(['hla_panel', 'hla_allele']);
const PROXY = new Set(['proxy_snp', 'hla_tag']);
const MODEL = new Set(['polygenic_panel', 'polygenic_trait', 'prs_module', 'prs_panel', 'research_panel']);
const GUARDRAIL_TYPES = new Set(['guardrail', 'no_claim_guardrail', 'research_gap']);
const MEDICATION_TYPES = new Set(['pharmacogenomic_snp', 'pharmacogenomic_panel', 'pharmacogenomic_repeat', 'star_allele']);
const SNP_TYPES = new Set(['snp', 'pharmacogenomic_snp']);

export function actionabilityLevel(marker) {
  const value = marker?.clinical_actionability;
  if (value && typeof value === 'object' && typeof value.level === 'string') return value.level;
  if (typeof value === 'string' && value) return value;
  return 'not_stated';
}

export function evidenceTierAxis(marker) {
  const tier = String(marker?.evidence_tier ?? '');
  const type = String(marker?.variant_type ?? '');
  if (tier.startsWith('A_clinical_guardrail') || tier.startsWith('E_') || GUARDRAIL_TYPES.has(type)) return 'guardrail';
  if (tier.startsWith('A_')) return 'T1';
  if (tier.startsWith('B_polygenic')) return 'T2_polygenic_context';
  if (tier.startsWith('B_')) return 'T2';
  if (tier.startsWith('C_') || tier.startsWith('D_')) return 'T3';
  return 'unclassified';
}

/** `scoringOutcome` is the marker-inventory outcome (scored, scored_strand_verified, no_allele_set, ...). */
export function assayValidityAxis(marker, scoringOutcome) {
  const type = String(marker?.variant_type ?? '');
  if (evidenceTierAxis(marker) === 'guardrail' || GUARDRAIL_TYPES.has(type)) return 'not_applicable';
  if (SEQUENCING.has(type)) return 'sequencing_required';
  if (CLINICAL_ASSAY.has(type)) return 'clinical_assay_required';
  if (PROXY.has(type)) return 'array_proxy';
  if (MODEL.has(type)) return 'model_required';
  if (SNP_TYPES.has(type)) return SCORED.has(scoringOutcome) ? 'array_unvalidated' : 'array_orientation_blocked';
  return 'not_observable';
}

export function outputClassAxis(marker, packId) {
  if (evidenceTierAxis(marker) === 'guardrail') return 'guardrail';
  const type = String(marker?.variant_type ?? '');
  if (MEDICATION_TYPES.has(type) || packId === 'pgx') return 'medication_related_statement';
  const level = actionabilityLevel(marker);
  if (marker?.clinical_confirmation_required === true || level === 'confirm_then_discuss' || level === 'guideline_action') {
    return 'confirm_then_discuss';
  }
  return 'context';
}

export function classifyEligibility(marker, { packId = '', scoringOutcome = '' } = {}) {
  return {
    evidence_tier: evidenceTierAxis(marker),
    assay_validity: assayValidityAxis(marker, scoringOutcome),
    output_class: outputClassAxis(marker, packId),
    actionability: actionabilityLevel(marker),
  };
}

const CHECKED = new Set(['primary_source_checked']);
const hasCheckedEffect = (marker) =>
  Array.isArray(marker?.effect_evidence) && marker.effect_evidence.some((item) => CHECKED.has(item?.verification_status));

/**
 * Disagreements between the axes and the authored fields. Each is a review worklist item, not an error: the audit
 * never reclassifies anything.
 */
export const DISAGREEMENTS = {
  tier1_without_confirmation_flag: 'Tier 1 row that does not set clinical_confirmation_required',
  guideline_action_outside_tier1: 'guideline_action actionability on a row that is not Tier 1',
  large_effect_without_checked_estimate: 'effect_magnitude "large" without a primary-source-checked effect_evidence record',
  medication_statement_without_confirmation: 'medication-related row that does not set clinical_confirmation_required',
  replicated_snp_not_observable: 'Tier 2 SNP the engine cannot score from an array (no allele set or unresolved strand)',
  directional_claim_on_tier3: 'Tier 3 row tagged risk or protective (a directional claim on exploratory evidence)',
  unclassified_tier: 'evidence_tier has no recognised A_ to E_ prefix',
  tier_label_not_in_policy: 'evidence_tier label is neither a tier nor a same-band alias in evidence_policy.json (classified by its letter only)',
  registry_claim_not_local: 'a research-registry claim naming this rsID is external, unverified or contradicted (rsID overlap; the claim may concern another trait)',
};

/**
 * Index research-registry claims (research/evidence/claims.jsonl rows) by the rsIDs they name. This is an rsID
 * overlap, not a citation: a claim about one trait attaches to every pack row with the same rsID. It is enough to
 * surface registry evidence (and unverified registry claims) next to an assertion without adding a pack field; a
 * per-assertion citation would need claims to name the pack or assertion they support.
 */
export function indexClaimsByMarker(claims) {
  const index = new Map();
  for (const claim of claims || []) {
    for (const rsid of claim?.markers || []) {
      if (!index.has(rsid)) index.set(rsid, []);
      index.get(rsid).push({ id: claim.id, verification: claim.verification });
    }
  }
  for (const list of index.values()) list.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return index;
}

const letterBand = (label) => {
  const match = /^([A-E])_/.exec(String(label ?? ''));
  return match ? match[1] : null;
};

/**
 * Map every evidence_tier label that evidence_policy.json defines to its canonical tier: each `tiers` key maps to
 * itself, and each `tier_label_aliases` entry maps a pack label to the canonical tier whose handling it follows. An
 * alias is honoured only when its target is a canonical tier in the same letter band (display reads only the letter,
 * so a cross-band alias would silently disagree with what users see); a malformed alias stays undefined and is listed.
 */
export function policyTierIndex(policy) {
  const index = new Map();
  const tiers = policy?.tiers && typeof policy.tiers === 'object' ? policy.tiers : {};
  for (const label of Object.keys(tiers)) index.set(label, label);
  const aliases = policy?.tier_label_aliases && typeof policy.tier_label_aliases === 'object' ? policy.tier_label_aliases : {};
  for (const [label, target] of Object.entries(aliases)) {
    if (index.has(label) || !Object.hasOwn(tiers, target)) continue;
    const band = letterBand(label);
    if (band && band === letterBand(target)) index.set(label, target);
  }
  return index;
}

/**
 * `policyTiers` (optional) holds the labels defined in evidence_policy.json: a Set of `tiers` keys, or the Map from
 * policyTierIndex, which also admits valid aliases.
 */
export function disagreementsFor(marker, axes, policyTiers = null, registryClaims = []) {
  const found = [];
  const confirm = marker?.clinical_confirmation_required === true;
  if (axes.evidence_tier === 'T1' && !confirm) found.push('tier1_without_confirmation_flag');
  if (axes.actionability === 'guideline_action' && axes.evidence_tier !== 'T1') found.push('guideline_action_outside_tier1');
  if (marker?.effect_magnitude === 'large' && !hasCheckedEffect(marker)) found.push('large_effect_without_checked_estimate');
  if (axes.output_class === 'medication_related_statement' && !confirm) found.push('medication_statement_without_confirmation');
  if (axes.evidence_tier === 'T2' && axes.assay_validity === 'array_orientation_blocked') found.push('replicated_snp_not_observable');
  if (axes.evidence_tier === 'T3' && (marker?.effect_direction === 'risk' || marker?.effect_direction === 'protective')) {
    found.push('directional_claim_on_tier3');
  }
  if (axes.evidence_tier === 'unclassified') found.push('unclassified_tier');
  else if (policyTiers && !policyTiers.has(marker?.evidence_tier)) found.push('tier_label_not_in_policy');
  if (registryClaims.some((claim) => claim.verification !== 'local')) found.push('registry_claim_not_local');
  return found;
}
