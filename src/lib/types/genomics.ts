// ./src/lib/types/genomics.ts
/*
Module Docstring:
Purpose: Centralized TypeScript interface definitions for genetic data structures.
Responsibilities:
- Expose typed models for genomics reports, variant definitions, and search results.
- Define severity classification and section summary types for direction-aware scoring.
- Facilitate type safety across Svelte components.
Key Inputs: None.
Key Outputs: Declared interfaces.
Operational Notes: Matches the Rust backend structs in report.rs and db.rs.
*/

import callabilityRules from '../marker-packs/callability_rules.json';

export type EffectDirection = "risk" | "protective" | "context_dependent" | "trait" | "unknown" | "not_applicable" | "no_claim";

/** Explicit interpretation semantics; these labels never turn an association into a diagnosis. */
export type FindingInterpretationClass =
  | "susceptibility_context"
  | "carrier_possibility"
  | "clinically_actionable_variant"
  | "research_context"
  | "protective_context"
  | "trait_context"
  | "unknown";

export type FindingInheritanceModel =
  | "autosomal_dominant"
  | "autosomal_recessive"
  | "x_linked"
  | "y_linked"
  | "mitochondrial"
  | "unknown";

export type FindingClinicalState =
  | "clinically_confirmed"
  | "carrier_possibility"
  | "unknown"
  | "not_applicable";

/** Optional pack-authored semantics. Missing fields remain unknown. */
export interface ClinicalSemantics {
  condition_label?: string | null;
  interpretation_class?: FindingInterpretationClass | null;
  inheritance_model?: FindingInheritanceModel | null;
  clinical_state?: FindingClinicalState | null;
}

/** Registry-derived authored variant types; report boundaries still accept strings for forward compatibility. */
export type VariantType = keyof typeof callabilityRules.variant_type_registry;

/**
 * Optional applicability hint for explicitly sex-linked or reproductive markers.
 * This is biological/genomic context, not gender identity or anatomy. Missing
 * values mean the marker is intended for all users unless the pack says otherwise.
 */
export type MarkerSexScope =
  | "all"
  | "xx_reproductive"
  | "xy_reproductive"
  | "x_linked"
  | "y_linked"
  | "menstrual_cycle_context"
  | "ovarian_context"
  | "uterine_context"
  | "androgen_reproductive_context"
  | string;

export type SeverityClass =
  | "high_risk"
  | "moderate_risk"
  | "low_risk"       // weak-tier risk marker (Tier D/E)
  | "protective"
  | "trait"
  | "context_dependent"
  | "confirmation_required"
  | "not_evaluated"
  | "no_data"
  | "benign";

/**
 * One published effect size for an assertion, exactly as the study measured it. Unknown magnitude stays
 * unknown: no record means no stated effect size, never an inferred one.
 */
export interface EffectEvidence {
  /** absolute_risk and penetrance are proportions (0.284 = 28.4%). */
  measure: 'OR' | 'RR' | 'HR' | 'beta' | 'fold_difference' | 'enzyme_activity' | 'penetrance' | 'absolute_risk';
  estimate?: number | null;
  /** "more_than" when the source states only a lower bound (for example "more than twofold"). */
  estimate_qualifier?: 'more_than' | null;
  /** The allele the estimate is stated for, when it differs from the marker's counted effect allele. */
  estimate_allele?: string | null;
  ci_low?: number | null;
  ci_high?: number | null;
  contrast: 'two_copies_vs_none' | 'one_copy_vs_none' | 'per_copy';
  inheritance_model?: 'additive' | 'recessive' | 'dominant' | 'unspecified' | null;
  /** The exact outcome the study measured; never generalise it. */
  phenotype: string;
  comparison?: string | null;
  population?: string | null;
  /** Follow-up window for an absolute risk or penetrance. */
  follow_up?: string | null;
  source_pmid?: string | null;
  source_doi?: string | null;
  verification_status: 'primary_source_checked' | 'unverified';
}

/** The five population groups a pack row states an effect-allele frequency for. */
export type AncestryGroupCode = 'EUR' | 'AFR' | 'EAS' | 'SAS' | 'AMR';

/**
 * Public frequency of a row's counted effect allele (a fraction from 0 to 1) per population group. Optional pack
 * data that only orders and words results; a row without it has an unknown frequency and no frequency rule ever
 * hides it. Values are for the allele the engine counts, whichever strand the row is written on.
 */
export interface EffectAlleleFrequency {
  populations: Record<AncestryGroupCode, number>;
  /** Where the numbers come from, for example "1000 Genomes Phase 3 via Ensembl REST". */
  source: string;
  /** Date the numbers were fetched (YYYY-MM-DD). */
  retrieved?: string | null;
}

/**
 * What a result lets someone do, kept separate from effect size and evidence strength: a small effect can be
 * actionable (a dosing guideline) and a large one may not be.
 */
export interface ClinicalActionability {
  level: 'guideline_action' | 'confirm_then_discuss' | 'monitoring_context' | 'none_established';
  /** The guideline or reasoning behind the level, with its source. */
  basis: string;
}

/** Source-backed, pack-owned genotype-combination rule. */
export interface GeneticCombinationModel {
  id: string;
  model_type: 'haplotype_diplotype' | 'multi_variant_pattern';
  reportability: 'reportable_population_association' | 'research_only';
  label: string;
  members: GeneticCombinationMember[];
  haplotypes?: GeneticHaplotype[] | null;
  genotype_patterns?: GeneticVariantPattern[] | null;
  associations: GeneticCombinationAssociation[];
  clinical_route: string;
  limitations: string[];
  sources: MarkerSource[];
}

export interface GeneticCombinationMember {
  rsid: string;
  gene: string;
  effect_allele: string;
}

export interface GeneticHaplotype {
  id: string;
  label: string;
  /** One effect-allele copy on each chromosome at each member locus. */
  effect_allele_copies: Record<string, 0 | 1>;
}

export interface GeneticVariantPattern {
  id: string;
  label: string;
  /** Exact effect-allele dosage at every member locus (0, 1, or 2 copies). */
  effect_allele_copies: Record<string, 0 | 1 | 2>;
}

export interface GeneticCombinationAssociation {
  id: string;
  condition: string;
  haplotype_id?: string | null;
  minimum_haplotype_copies?: number | null;
  pattern_id?: string | null;
  direction: 'higher_population_association' | 'lower_population_association' | 'population_context';
  summary: string;
  effect_evidence?: GeneticCombinationEffectEvidence[] | null;
}

/** A population-study estimate for one exact multi-locus pattern. */
export interface GeneticCombinationEffectEvidence {
  measure: 'OR' | 'RR' | 'HR';
  estimate: number;
  ci_low: number;
  ci_high: number;
  phenotype: string;
  comparison: string;
  population: string;
  covariate_adjustment?: string | null;
  /** Exact two-haplotype selector, used only by haplotype models. */
  haplotype_ids?: [string, string] | null;
  /** Exact authored dosage pattern selector, used only by multi-variant models. */
  pattern_id?: string | null;
  source_pmid?: string | null;
  source_doi?: string | null;
  verification_status: 'primary_source_checked';
}

export interface MarkerSource {
  name: string;
  url?: string;
  accessed?: string;
  evidence_type?: string;
  conflict_of_interest?: string;
  notes?: string;
}

/** A citation derived from the local reference database (ClinVar, GWAS, ClinPGx, evidence_library). */
export interface EnrichedSource {
  source_type: string;   // "ClinVar", "GWAS", "ClinPGx" (formerly PharmGKB), "EvidenceLibrary"
  citation: string;      // Human-readable citation, e.g. "ClinVar: Pathogenic (expert panel)"
  details?: string;
  url?: string;
}

/** Serialized report-level reference metadata from the Rust report generator. */
export interface ReportReferenceRecord {
  id: string;
  title: string;
  organization: string;
  date: string;
  evidence_role: string;
  url: string | null;
}

/** Plain-language copy stored inside a marker pack so signed pack updates can
 * correct report wording without changing scoring or requiring a rebuilt app. */
export interface MarkerReportCopy {
  direction: 'lower' | 'higher' | 'reduced' | 'increased' | 'sensitivity' | 'risk' | 'protective' | 'context' | 'unresolved' | 'trait' | 'unknown';
  simple_impact: string;
  simple_meaning: string;
  simple_next_step?: string | null;
  plain_title?: string | null;
  signal?: string | null;
  why_it_matters?: string | null;
  review_action?: string | null;
  evidence_label?: string | null;
}

export interface MarkerDefinition {
  rsid: string;
  gene: string;
  variant_name?: string | null;
  effect_allele: string;
  impact: string;
  evidence_tier: string;
  interpretation: string;
  do_not_claim: string[];
  confirm_with: string[];
  effect_direction: EffectDirection;
  raw_dna_limitation?: string | null;
  clinical_confirmation_required?: boolean | null;
  sex_scope?: MarkerSexScope | null;
  /** Explicit biological/life-stage context tags for compact UI and handoffs. */
  context_tags?: string[] | null;
  variant_type?: VariantType | null;
  sources?: MarkerSource[] | null;
  expected_plus_alleles?: string[] | null;
  strand?: string | null;
  source_build?: string | null;
  hgvs?: string | null;
  allele_orientation_verified?: boolean | null;
  orientation_source?: string | null;
  interpretation_blocked_if_unverified?: boolean | null;
  /**
   * How the effect allele's strand was established for an A/T or C/G (palindromic) site:
   * protein_consequence, gene_strand_nomenclature, reported_allele_frequency or primary_source.
   * A palindromic marker without one is not scored (raw genotype only).
   */
  effect_allele_strand_basis?: string | null;
  effect_allele_strand_evidence?: string | null;
  /** Published, source-checked effect sizes; effect_magnitude "large" must be backed by one. */
  effect_evidence?: EffectEvidence[] | null;
  /** Optional public effect-allele frequency per population group (ordering and wording only; never hides a row). */
  effect_allele_frequency?: EffectAlleleFrequency | null;
  clinical_actionability?: ClinicalActionability | null;
  /** Explicit disease/inheritance semantics; never inferred from a gene name. */
  clinical_semantics?: ClinicalSemantics | null;
  /** Optional source-backed multi-locus models; unsupported or incomplete calls fail closed. */
  genetic_models?: GeneticCombinationModel[] | null;
  /** Optional pack-authored plain-language report copy. */
  report_copy?: MarkerReportCopy | null;
}

export interface SectionDefinition {
  name: string;
  markers: MarkerDefinition[];
}

export interface ReportTemplate {
  title: string;
  description: string;
  sections: SectionDefinition[];
}

export interface CanonicalVariant {
  rsid: string;
  gene: string;
  variant_name?: string | null;
  chromosome?: string | null;
  position_grch37?: number | null;
  position_grch38?: number | null;
  variant_type?: string | null;
}

export type CallStatus = "Found" | "NoData" | "NotInRawFile" | "AmbiguousRawCall";

export interface UserCall {
  user_genotype: string;
  normalized_genotype?: string | null;
  call_status: CallStatus;
  source_build?: string | null;
}

export type AssertionStatus =
  | "Verified"
  | "NoData"
  | "NotInRawFile"
  | "BlockedRawCall"
  | "UnverifiedOrientation"
  | "OrientationMismatch"
  | "AmbiguousAlleles"
  | "NotEvaluated";

/** Orthogonal explanation of whether this assertion is evaluable by the current engine. */
export type CallabilityState =
  | "callable"
  | "not_callable"
  | "not_present"
  | "blocked"
  | "unknown";

export type OrientationState =
  | "verified"
  | "not_required"
  | "unverified"
  | "mismatch"
  | "unknown";

export interface VariantCategoryLink {
  link_id: string;
  /** Stable biomedical assertion identity; distinct from presentation grouping. */
  assertion_key?: string;
  rsid: string;
  gene?: string | null;
  variant_name?: string | null;
  variant_type?: VariantType | string | null;
  source_build?: string | null;
  hgvs?: string | null;
  orientation_source?: string | null;
  effect_evidence?: EffectEvidence[] | null;
  /** The pack row's effect-allele frequency per population group, passed through unchanged; scoring never reads it. */
  effect_allele_frequency?: EffectAlleleFrequency | null;
  /** The curator's `effect_magnitude` flag ("large"), passed through unchanged; scoring never reads this copy. */
  effect_magnitude?: string | null;
  clinical_actionability?: ClinicalActionability | null;
  category_id: string;
  category_label: string;
  impact: string;
  evidence_tier: string;
  interpretation: string;
  report_copy?: MarkerReportCopy | null;
  effect_direction: EffectDirection;
  effect_allele: string;
  expected_plus_alleles?: string[] | null;
  severity_class: string;
  effect_count?: number | null;
  assertion_status: AssertionStatus;
  callability_state?: CallabilityState;
  orientation_state?: OrientationState;
  requires_orientation_verification: boolean;
  interpretation_allowed: boolean;
  do_not_claim: string[];
  confirm_with: string[];
  raw_dna_limitation?: string | null;
  clinical_confirmation_required?: boolean | null;
  sex_scope?: MarkerSexScope | null;
  /** Explicit biological/life-stage context tags for compact UI and handoffs. */
  context_tags?: string[] | null;
  interpretation_blocked_if_unverified?: boolean | null;
  clinical_semantics?: ClinicalSemantics | null;
  genetic_models?: GeneticCombinationModel[] | null;
  sources: MarkerSource[];
  /** Stable IDs into the report-level reference registry. */
  reference_ids?: string[];
}

export interface ClinVarAnnotation {
  clinical_significance: string;
  conditions?: string | null;
  review_status?: string | null;
  rsid?: string | null;
  allele_id?: string | null;
  variation_id?: string | null;
  /** RCV IDs carried by ClinVar's variant-summary row; not necessarily mapped one-to-one to its condition labels. */
  rcv_accession?: string | null;
  gene_symbol?: string | null;
  name?: string | null;
  phenotype_ids?: string | null;
  assembly?: string | null;
  chromosome?: string | null;
  start?: number | null;
  stop?: number | null;
  last_evaluated?: string | null;
  number_submitters?: number | null;
  reference_allele?: string | null;
  alternate_allele?: string | null;
}

export interface GwasHit {
  trait_name: string;
  p_value_string: string;
  neg_log10_p: number;
  association_count?: number | null;
  p_value_underflow?: boolean | null;
}

/** Per-study GWAS Catalog record retained for traceable variant-to-trait links. */
export interface GwasAssociation {
  association_is?: 'variant_trait_statistical_association';
  trait_name?: string | null;
  trait?: { trait?: string | null } | null;
  pvalue?: number | null;
  study_accession?: string | null;
  mapped_gene?: string | null;
  reported_genes?: string[];
  effect_allele?: string | null;
  beta?: number | null;
  odds_ratio?: number | null;
  ancestry?: string | null;
  sample_size?: number | null;
  pubmed_id?: string | null;
  first_author?: string | null;
  study_title?: string | null;
  study_date?: string | null;
  initial_sample_size?: string | null;
  replication_sample_size?: string | null;
  mapped_trait?: string | null;
  mapped_trait_uri?: string | null;
  /** Catalog-reported allele string; never implies alignment to this profile. */
  reported_risk_allele?: string | null;
  risk_allele_frequency?: string | null;
  effect_estimate_text?: string | null;
  confidence_interval?: string | null;
  source_url?: string | null;
  pubmed_url?: string | null;
  source?: string | null;
}

export interface DbsnpAnnotation {
  rsid: string;
  chromosome: string;
  position_grch37?: number | null;
  position_grch38?: number | null;
  ref_allele: string;
  alt_alleles: string[];
  plus_strand_alleles?: string[] | null;
  /** Release label from allele source (typically gnomAD). */
  source_build?: string | null;
  /** Explicit provenance — allele/AF chips come from gnomAD cache, not offline dbSNP merge JSON. */
  allele_source?: string;
}

export interface PopulationAnnotation {
  allele_frequency: number;
  rarity_bucket: string;
  source_mode?: string | null;
  dataset?: string | null;
  source_build?: string | null;
  popmax?: number | null;
  popmax_population?: string | null;
  faf95_popmax?: number | null;
  homozygote_count?: number | null;
}

export interface PharmGkbAnnotation {
  drug: string;
  phenotype: string;
  evidence_level: string;
  gene?: string | null;
}

export interface ClinGenAnnotation {
  gene_symbol: string;
  disease_label: string;
  classification: string;
  hgnc_id?: string | null;
  mode_of_inheritance?: string | null;
  report_url?: string | null;
}

export interface ManeAnnotation {
  gene_symbol: string;
  ensembl_transcript: string;
  refseq_transcript: string;
  mane_status: string;
  grch38_coordinates?: string | null;
}

export interface VariantEnrichment {
  clinvar?: ClinVarAnnotation | null;
  clinvar_annotations?: ClinVarAnnotation[];
  gwas_hits: GwasHit[];
  gwas_associations?: GwasAssociation[];
  dbsnp?: DbsnpAnnotation | null;
  population?: PopulationAnnotation | null;
  pharmgkb?: PharmGkbAnnotation | null;
  pharmgkb_annotations?: PharmGkbAnnotation[];
  clingen?: ClinGenAnnotation | null;
  clingen_annotations?: ClinGenAnnotation[];
  mane?: ManeAnnotation | null;
  mane_annotations?: ManeAnnotation[];
  db_enriched_sources: EnrichedSource[];
  /** Stable IDs into the report-level reference registry. */
  reference_ids?: string[];
}

/** Direction-aware summary statistics for a report section. */
export interface SectionSummary {
  risk_effect_count: number;
  risk_possible: number;
  protective_effect_count: number;
  protective_possible: number;
  trait_count: number;
  context_dependent_count: number;
  no_data_count: number;
  not_evaluated_count?: number;
  confirmation_required_count: number;
  total_markers: number;
  show_percent_score: boolean;
  risk_score_suppressed_for_confirmation?: boolean;
  all_require_confirmation: boolean;
  active_marker_count: number;
  active_risk_marker_count: number;
  active_protective_marker_count: number;
  active_trait_marker_count: number;
  active_context_marker_count: number;
  blocked_unverified_count: number;
  benign_modifier_count: number;
}

export interface NormalizedSection {
  section_id: string;
  name: string;
  link_ids: string[];
  section_signal_score: number;
  summary: SectionSummary;
}

export interface NormalizedReport {
  schema_version: string;
  export_format: string;
  generated_at: string;
  title: string;
  description: string;
  overall_signal_score: number;
  overall_risk_effect_count?: number;
  overall_risk_possible?: number;
  variants: Record<string, CanonicalVariant>;
  user_calls: Record<string, UserCall>;
  category_links: Record<string, VariantCategoryLink>;
  enrichment: Record<string, VariantEnrichment>;
  sections: NormalizedSection[];
  /** Deduplicated source metadata from the Rust report generator. */
  references?: ReportReferenceRecord[];
  genomewide_clinvar?: GenomeWideClinVarDiscovery | null;
  import_provenance?: ImportProvenance | null;
  /** What the imported source can observe and what a missing site means (from provenance metadata only). */
  source_capability?: SourceCapability | null;
}

/** Flattened display-ready model computed once per report/category tab change. */
export interface DisplayMarker {
  link_id: string;
  assertion_key?: string;
  effect_evidence?: EffectEvidence[] | null;
  /** The pack row's effect-allele frequency per population group; read only to order and word summary cards. */
  effect_allele_frequency?: EffectAlleleFrequency | null;
  /** The curator's `effect_magnitude` flag ("large"); read only to size a clinically flagged summary card. */
  effect_magnitude?: string | null;
  clinical_actionability?: ClinicalActionability | null;
  report_copy?: MarkerReportCopy | null;
  rsid: string;
  gene: string;
  variant_name: string;
  /** Resource-defined marker class used for category-aware plain-language copy. */
  variant_type?: string | null;
  source_build?: string | null;
  hgvs?: string | null;
  expected_plus_alleles?: string[] | null;
  category_id?: string;
  chromosome: string;
  position: number | null;
  user_genotype: string;
  normalized_genotype: string | null;
  effect_allele: string;
  effect_count: number | null;
  impact: string;
  evidence_tier: string;
  interpretation: string;
  effect_direction: EffectDirection;
  severity_class: SeverityClass;
  assertion_status: AssertionStatus;
  callability_state?: CallabilityState;
  orientation_state?: OrientationState;
  requires_orientation_verification?: boolean;
  interpretation_allowed: boolean;
  sources: MarkerSource[];
  db_enriched_sources: EnrichedSource[];
  /** Stable IDs for all sources attached to this finding. */
  reference_ids?: string[];
  clinvar_significance: string | null;
  clinvar_conditions: string | null;
  clinvar_review_status: string | null;
  /** Full per-assertion records are required to verify condition and allele links. */
  clinvar_annotations?: ClinVarAnnotation[];
  gwas_top_trait: string | null;
  gwas_best_pvalue: number | null;
  gwas_association_count: number | null;
  /** Individual local catalog records; their biological scope is explicit in derived associations. */
  gwas_associations?: GwasAssociation[];
  population_af: number | null;
  population_rarity: string | null;
  confirm_with: string[];
  do_not_claim: string[];
  clinical_confirmation_required?: boolean;
  sex_scope?: MarkerSexScope;
  /** Explicit biological/life-stage context tags for compact UI and handoffs. */
  context_tags?: string[];
  raw_dna_limitation?: string;
  clinical_semantics?: ClinicalSemantics | null;
  genetic_models?: GeneticCombinationModel[] | null;
  pharmgkb?: PharmGkbAnnotation | null;
  pharmgkb_annotations?: PharmGkbAnnotation[];
  clingen?: ClinGenAnnotation | null;
  clingen_annotations?: ClinGenAnnotation[];
  mane?: ManeAnnotation | null;
  mane_annotations?: ManeAnnotation[];
}

export interface EvaluatedMarker extends DisplayMarker {}

export interface EvaluatedSection {
  name: string;
  markers: EvaluatedMarker[];
  section_signal_score: number;
  summary: SectionSummary;
}

/** Count-only backend progress emitted while a local report is being built. */
export interface ReportGenerationProgress {
  sampleId: number;
  phase: 'preparing' | 'markers' | 'clinvar' | 'finalizing';
  status: string;
  current: number;
  total: number;
  matches: number;
  matchesLabel: string;
  elapsedMs: number;
  phaseElapsedMs: number;
}

/** Identity of the marker packs that produced a report, so an interpretation can be reproduced. */
export interface PackBundleInfo {
  schema_version: number;
  /** Hash of the packs actually in use (installed copies when present, else the built-in ones). */
  bundle_id: string;
  /** Hash of the packs compiled into this app version. */
  app_bundle_id: string;
  status: 'matches_app' | 'differs_from_app';
  pack_count: number;
  /** Pack files whose installed content differs from, or is absent from, this app's built-in set. */
  differing_packs?: string[];
  /** Packs this app does not ship (for example Research Found) that hold markers and shaped the report. */
  user_packs?: string[];
}

export interface GeneratedReport {
  schema_version: string;
  export_format: string;
  generated_at: string;
  /** Marker packs used for this report; absent on reports generated before pack stamping. */
  pack_bundle?: PackBundleInfo | null;
  title: string;
  description: string;
  overall_signal_score: number;
  overall_risk_effect_count?: number;
  overall_risk_possible?: number;
  variants: Record<string, CanonicalVariant>;
  user_calls: Record<string, UserCall>;
  category_links: Record<string, VariantCategoryLink>;
  enrichment: Record<string, VariantEnrichment>;
  sections: EvaluatedSection[];
  /** Deduplicated source metadata from the normalized report payload. */
  references?: ReportReferenceRecord[];
  /** Explicit when ClinVar/dbSNP catalogs are missing or empty (never silent). */
  catalog_warnings?: string[];
  /** Local exact-allele matches across the imported genome; no raw calls are serialized here. */
  genomewide_clinvar?: GenomeWideClinVarDiscovery | null;
  import_provenance?: ImportProvenance | null;
  /** What the imported source can observe and what a missing site means (from provenance metadata only). */
  source_capability?: SourceCapability | null;
}

export interface GenomeWideClinVarDiscovery {
  local_index_ready: boolean;
  genotypes_scanned: number;
  exact_variant_count: number;
  association_count: number;
  omitted_association_count: number;
  allele_orientation: string;
  source_asset_ids: string[];
  associations: GenomeWideClinVarAssociation[];
  /** Per-gene screen of the clinically important genes the packs name (counts and condition names only). */
  gene_screen?: GeneScreen | null;
  /** What the last ClinVar refresh changed among this profile's findings; absent until a refresh has happened. */
  changes?: FindingChanges | null;
}

export interface FindingChangeRow {
  variation_id: string;
  gene: string;
  condition: string;
  classification: string;
}

export interface ReclassifiedFindingRow {
  variation_id: string;
  gene: string;
  condition: string;
  before: string;
  after: string;
}

export interface FindingChanges {
  /** When the findings compared against were recorded (ISO date). */
  compared_with: string;
  new_findings: FindingChangeRow[];
  reclassified: ReclassifiedFindingRow[];
  no_longer_listed: FindingChangeRow[];
}

export type GeneScreenStatus =
  | 'variant_found'
  | 'screened'
  | 'limited'
  | 'not_testable'
  | 'no_reference'
  | 'sequenced'
  | 'coverage_unclear';

export interface GeneScreenEntry {
  gene: string;
  conditions: string[];
  known_variants: number;
  testable_variants: number;
  carried_variants: number;
  status: GeneScreenStatus;
  /** Sequencing files only: variant calls the file lists inside this gene's known-variant region. */
  file_calls_in_gene?: number | null;
  /** Named by a marker pack, as opposed to added because ClinGen rates the gene Definitive or Strong. */
  curated?: boolean;
  /** Every carried variant is a one-copy carrier pattern for a recessive condition. */
  carrier_only?: boolean;
}

export interface GeneScreen {
  /** `array` for a consumer SNP export, `sequencing` for an exome or genome VCF. */
  source?: 'array' | 'sequencing';
  genes_screened: number;
  genes_with_findings: number;
  genes_not_testable: number;
  entries: GeneScreenEntry[];
}

export interface GenomeWideClinVarAssociation {
  association_is: 'variant_condition_summary' | 'variant_risk_factor_summary';
  association_scope: 'variant';
  condition: string;
  rsid: string;
  gene_symbol?: string | null;
  variation_id: string;
  scv_accession: string;
  clinical_significance: string;
  variant_summary_clinical_significance: string;
  review_status: string;
  last_evaluated?: string | null;
  allele_match: 'matched';
  origin_status: string;
  variant_summary_conflict: boolean;
  source_url: string;
  /** Copies of the ClinVar variant allele in the call; the bases are never serialized. */
  alt_allele_copies: number;
  /**
   * Whether the call is credible given how common the variant is. Reports made before
   * this field existed omit it, which is treated as "not checked".
   */
  plausibility?: GenomeWidePlausibility;
  /** Global frequency of the variant allele when it was checked. */
  allele_frequency?: number;
  inheritance?: string[];
  relevance: GenomeWideConditionRelevance;
}

export type GenomeWidePlausibility =
  | 'plausible'
  | 'single_copy_frequency_unchecked'
  | 'frequency_unchecked'
  | 'implausible_homozygous_rare'
  | 'too_common_for_disease'
  /** Read from a sequencing file with an exact position and allele match; frequency not checked. */
  | 'sequenced_call';

export type GenomeWideConditionRelevance = 'may_be_relevant' | 'carrier' | 'unclear';

export interface ReportPayload {
  report: GeneratedReport;
  raw: NormalizedReport;
}

export interface GenomeSample {
  id: number;
  name: string;
  genetic_sex: string;
  imported_at: string;
  qc_status?: string | null;
  call_rate?: number | null;
  titv_ratio?: number | null;
  heterozygosity_rate?: number | null;
}

export interface GenomeImportDiagnostics {
  format: string;
  vendor: string;
  delimiter: string;
  source_build: string;
  coordinate_system: string;
  allele_orientation: string;
  total_rows: number;
  accepted_rows: number;
  malformed_rows: number;
  duplicate_rows: number;
  warnings: string[];
}

export interface GenomeImportPreview {
  source_file_name: string;
  source_file_sha256: string;
  diagnostics: GenomeImportDiagnostics;
  liftover_available: boolean;
}

/** Mirrors `source_capability::SourceCapability` in Rust. */
export type ObservationSupport = 'observed' | 'limited' | 'not_observed' | 'unknown';

export interface SourceCapability {
  data_kind: 'consumer_array' | 'vcf' | 'unknown';
  absent_site_meaning: 'not_assayed_or_filtered' | 'reference_uncovered_filtered_or_unlabelled' | 'unknown';
  /** False for every source today: vendor probe lists are not shipped. */
  site_list_known: boolean;
  observes: {
    single_nucleotide_variants: ObservationSupport;
    small_insertions_deletions: ObservationSupport;
    structural_variants: ObservationSupport;
    copy_number: ObservationSupport;
    phase: ObservationSupport;
    repeat_expansions: ObservationSupport;
  };
  limits: string[];
}

export interface ImportProvenance {
  import_id: string;
  source_file_name: string;
  source_file_sha256: string;
  diagnostics: GenomeImportDiagnostics;
  liftover_mapped_rows: number;
  liftover_unmapped_rows: number;
}

export type DataDirMode =
  | "env_override"
  | "custom_pointer"
  | "app_layout"
  | "per_user"
  | "legacy_project"
  | "unwritable";

export interface AppPaths {
  project_root: string;
  app_layout_dir: string;
  data_dir: string;
  data_dir_mode: DataDirMode;
  db_path: string;
  chain_path: string;
  references_dir: string;
  raw_downloads_dir: string;
  env_path?: string;
}

export interface LibraryStatus {
  data_dir: string;
  default_data_dir: string;
  mode: DataDirMode;
  is_custom: boolean;
  writable: boolean;
  pointer_path: string;
  truncated_path: string;
}

/** Startup payload after a single DB open + migration pass. */
export interface AppBootstrapStatus {
  data_dir: string;
  db_path: string;
  chain_path: string;
  chain_present: boolean;
  env_path: string;
  sample_count: number;
  /** The imports' recorded totals; null when a profile has no record. */
  genotype_count: number | null;
  discovered_findings_count: number;
  gwas_reference_count: number;
  evidence_library_count: number;
  samples: GenomeSample[];
}

export interface DiscoveredFindingSummary {
  rsid: string;
  gene?: string | null;
  user_genotype?: string | null;
  interpretation_status: string;
  clinvar_clinical_significance?: string | null;
}

export interface VectorPromotedFinding {
  rsid: string;
  gene?: string | null;
  user_genotype?: string | null;
  trait_summary: string;
  trait_categories: string[];
  significance_score: number;
  gwas_best_pvalue?: number | null;
  enrichment_version: string;
  promoted_at: number;
}

export interface DbSnpRecord {
  sample_id: number;
  rsid: string;
  chromosome: string;
  position_grch37: number | null;
  position_grch38: number | null;
  allele1: string;
  allele2: string;
}
