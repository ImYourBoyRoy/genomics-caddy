#!/usr/bin/env node
/**
 * Audit curated marker and support resources for evidence, claim-boundary,
 * callability, actionability, and source-registry coverage.
 *
 * This is a review tool, not a clinical validity engine. Warnings identify
 * text or coverage that deserves human review; they do not upgrade a finding.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resourceDir = path.join(root, 'src', 'lib', 'marker-packs');
const runtimeDir = path.join(root, 'src-tauri', 'App', 'Data', 'marker-packs');
const runtimeSummaryPath = path.join(resourceDir, 'runtime_validation_summary.json');
const outputJson = process.argv.includes('--json');

const errors = [];
const warnings = [];

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    errors.push(`${path.relative(root, file)}: invalid JSON (${error.message})`);
    return null;
  }
}

function isNonEmptyStringArray(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim() !== '');
}

function markerGenes(gene) {
  return String(gene || '')
    .split(/[\s/]+/)
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
}

function collectStringSourceRefs(value, refs, key = '') {
  if (Array.isArray(value)) {
    if (key === 'sources' && value.every((item) => typeof item === 'string')) {
      for (const item of value) refs.add(item);
      return;
    }
    for (const item of value) collectStringSourceRefs(item, refs, key);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [childKey, childValue] of Object.entries(value)) {
    collectStringSourceRefs(childValue, refs, childKey);
  }
}

function ratio(present, total) {
  return total === 0 ? 0 : Math.round((present / total) * 1000) / 10;
}

const strongClaimPattern = /\b(?:will|always|guarantee(?:s)?|definitive(?:ly)?|causes?|results?\s+in|leads?\s+to|master\s+regulator|primary\s+(?:enzyme|transport|protein|regulator|driver|locus|marker|flag)|is\s+responsible\s+for|determines?|defines?|drives?|explains?|eliminates?|complete\s+deficiency|most\s+robust|strongly\s+modifiable)\b/i;
const qualifiedClaimPattern = /\b(?:may|might|could|can|associated\s+with|linked\s+to|contribute(?:s)?\s+to|helps?|important|major|one\s+of|among|some\s+(?:studies|cohorts|populations|models)|in\s+some|often|sometimes|typically|usually|generally|var(?:y|ies|iation)|depends?|requires?|consistent\s+with|little\s+or\s+no|rather\s+than|not|cannot|does\s+not|do\s+not|no\s+longer|research(?:-grade)?|context)\b/i;

function sentences(text) {
  return String(text || '').match(/[^.!?]+[.!?]?/g) || [];
}

function hasUnqualifiedStrongLanguage(text) {
  return sentences(text).some((sentence) => {
    if (!strongClaimPattern.test(sentence) || qualifiedClaimPattern.test(sentence)) return false;

    // Allele/isoform naming is a molecular annotation, not a claim that a
    // person's health outcome is determined. Keep those exact definitions out
    // of the health-language review queue when no phenotype is asserted.
    if (/\b(?:determines?|defines?)\b/i.test(sentence)
      && /\b(?:allele|haplotype|isoform|star\s+allele)\b/i.test(sentence)
      && !/\b(?:risk|phenotype|disease|symptom|activity|clearance|level|susceptibility)\b/i.test(sentence)) {
      return false;
    }
    return true;
  });
}

const manifest = readJson(path.join(resourceDir, 'manifest.json'));
const runtimeSummary = readJson(runtimeSummaryPath);
const sourceRegistry = readJson(path.join(resourceDir, 'source_registry.json'));
const actionability = readJson(path.join(resourceDir, 'actionability_guidance.json'));
const evidencePolicy = readJson(path.join(resourceDir, 'evidence_policy.json'));
const callabilityRules = readJson(path.join(resourceDir, 'callability_rules.json'));
const cycleSupport = readJson(path.join(resourceDir, 'cycle_support_guidance.json'));
const safetyGuardrails = readJson(path.join(resourceDir, 'safety_guardrails.json'));
const researchTaxonomy = readJson(path.join(resourceDir, 'research_taxonomy.json'));
const discoveryCatalog = readJson(path.join(resourceDir, 'discovery_catalog.json'));
const laypersonTranslations = readJson(path.join(resourceDir, 'layperson_translations.json'));
const runtimeDiscoveryCatalogPath = path.join(runtimeDir, 'discovery_catalog.json');

if (!manifest || !Array.isArray(manifest.packs)) errors.push('manifest.json: packs must be an array');
if (!runtimeSummary || !Array.isArray(runtimeSummary.support_files)) {
  errors.push('runtime_validation_summary.json: support_files must be an array');
}
if (!sourceRegistry?.sources || typeof sourceRegistry.sources !== 'object') {
  errors.push('source_registry.json: sources must be an object');
}
if (!evidencePolicy?.claim_policy || typeof evidencePolicy.claim_policy !== 'object') {
  errors.push('evidence_policy.json: claim_policy is required');
}
if (!evidencePolicy?.display || typeof evidencePolicy.display !== 'object' || Array.isArray(evidencePolicy.display)) {
  errors.push('evidence_policy.json: display semantics are required');
} else {
  for (const tier of ['A', 'B', 'C', 'D', 'E']) {
    if (!evidencePolicy.display.tiers?.[tier]) errors.push(`evidence_policy.json: display tier ${tier} is missing`);
  }
  for (const frame of ['interpretation_blocked', 'clinical_confirmation', 'B', 'C', 'D', 'E', 'unknown']) {
    if (typeof evidencePolicy.display.claim_frames?.[frame] !== 'string') errors.push(`evidence_policy.json: display claim frame ${frame} is missing`);
  }
  for (const severity of ['high_risk', 'moderate_risk', 'low_risk', 'protective', 'trait', 'context_dependent', 'confirmation_required', 'no_data', 'benign']) {
    for (const field of ['plain_label', 'legend_label', 'legend_description']) {
      if (typeof evidencePolicy.display.severity?.[severity]?.[field] !== 'string') {
        errors.push(`evidence_policy.json: display severity ${field} ${severity} is missing`);
      }
    }
  }
  for (const scope of ['xx_reproductive', 'xy_reproductive', 'x_linked', 'y_linked', 'menstrual_cycle_context', 'ovarian_context', 'uterine_context', 'androgen_reproductive_context', 'all_bodies_preconception_fertility_context', 'all_bodies_hormone_therapy_context', 'all_bodies_pregnancy_lactation_context']) {
    if (typeof evidencePolicy.display.scope_labels?.[scope] !== 'string') {
      errors.push(`evidence_policy.json: display scope label ${scope} is missing`);
    }
  }
}
if (!Array.isArray(callabilityRules?.rules) || callabilityRules.rules.length === 0) {
  errors.push('callability_rules.json: rules must be a non-empty array');
}
if (!cycleSupport?.marker_contexts || typeof cycleSupport.marker_contexts !== 'object' || Array.isArray(cycleSupport.marker_contexts)) {
  errors.push('cycle_support_guidance.json: marker_contexts must be an object');
}
if (!discoveryCatalog || !Array.isArray(discoveryCatalog.markers)) {
  errors.push('discovery_catalog.json: markers must be an array');
} else if (!fs.existsSync(runtimeDiscoveryCatalogPath)) {
  errors.push('discovery_catalog.json: runtime mirror missing');
} else if (fs.readFileSync(path.join(resourceDir, 'discovery_catalog.json'), 'utf8') !== fs.readFileSync(runtimeDiscoveryCatalogPath, 'utf8')) {
  warnings.push('discovery_catalog: source/runtime content differs');
}
const discoveryIds = new Set();
const duplicateDiscoveryIds = [];
for (const marker of discoveryCatalog?.markers || []) {
  const id = String(marker?.rsid || '').trim().toLowerCase();
  if (!id) continue;
  if (discoveryIds.has(id)) duplicateDiscoveryIds.push(id);
  else discoveryIds.add(id);
}
if (duplicateDiscoveryIds.length > 0) {
  errors.push(`discovery_catalog.json: duplicate identifiers ${[...new Set(duplicateDiscoveryIds)].join(', ')}`);
}

const packSummaries = [];
const allMarkers = [];
const supportRefs = new Set();
const markerFiles = new Set();
const boundaryGaps = [];
const unverifiedNoClaimMarkers = [];
const directionalSourceGaps = [];
const absoluteLanguageReview = [];
const discoveryLanguageReview = [];
const laypersonLanguageReview = [];
const actionabilitySourceGaps = [];
const sourceProvenanceReview = [];
const highStakesSourceMetadataGaps = [];

function isHighStakesMarker(marker) {
  const evidenceTier = String(marker.evidence_tier || '').toLowerCase();
  return marker.clinical_confirmation_required === true
    || evidenceTier.includes('clinical')
    || evidenceTier.includes('pharmacogenomic');
}

// Explicitly quarantined research placeholders are not personal findings and
// do not have a clinical follow-up action. Keep them visible in audit counts,
// but do not require a fabricated confirmatory test or recommendation.
function hasExplicitNoClaimBoundary(marker) {
  if (marker?.effect_direction !== 'no_claim'
    || !['research_gap', 'prs_panel', 'no_claim_guardrail'].includes(marker?.variant_type)) return false;
  if (marker?.clinical_confirmation_required === true) return false;
  const text = [marker.impact, marker.interpretation, marker.raw_dna_limitation].filter(Boolean).join(' ');
  return /\b(?:not (?:evaluated|scored|aligned|established|verified|a personal|a validated)|does not (?:establish|diagnose|predict|estimate|calculate|align)|no (?:validated|individual|personal|marker-specific)[^.!?]{0,55}(?:score|risk|result|direction|association|evidence)|not provided)\b/i.test(text);
}

// An explicitly quarantined row can omit a direct source only when it makes
// no allele-level claim. Positive or directional assertions still need exact
// references even if another field uses cautious language.
function isExplicitUnverifiedNoClaim(marker) {
  return (!Array.isArray(marker?.sources) || marker.sources.length === 0)
    && hasExplicitNoClaimBoundary(marker);
}

function isGenericSourceUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    const pathname = url.pathname.replace(/\/+$/, '').toLowerCase();
    const query = `${url.searchParams.get('term') || ''} ${url.searchParams.get('query') || ''} ${url.searchParams.get('q') || ''}`;
    const scopedVariantOrGeneQuery = /\brs\d+\b/i.test(query) || /\b[A-Z][A-Z0-9-]{1,19}\s*\[gene\]/i.test(query);
    const isSearch = /(?:\/search(?:\/|$)|[?&](?:term|query|q)=)/i.test(`${url.pathname}${url.search}`)
      && !scopedVariantOrGeneQuery;
    const isKnownDirectory = (
      (url.hostname === 'www.ebi.ac.uk' && ['/gwas', '/gwas/home'].includes(pathname))
      || (url.hostname === 'www.ncbi.nlm.nih.gov' && pathname === '/clinvar' && !scopedVariantOrGeneQuery)
      || (url.hostname === 'cpicpgx.org' && pathname === '/guidelines')
      || (url.hostname === 'www.clinpgx.org' && pathname === '/cpic/guidelines')
      || (url.hostname === 'clinicalgenome.org' && pathname === '/working-groups/actionability')
      || (url.hostname === 'search.clinicalgenome.org' && pathname === '/kb/downloads')
      || (url.hostname === 'www.clinicalgenome.org' && pathname === '/curation-activities/clinical-actionability/browse-curations')
    );
    return pathname === '' || pathname === '/index.html' || isSearch || isKnownDirectory;
  } catch {
    return true;
  }
}

function isPubMedSearchCitationUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return url.hostname.toLowerCase() === 'pubmed.ncbi.nlm.nih.gov'
      && !/^\/\d+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

for (const pack of manifest?.packs || []) {
  const packId = pack?.id;
  if (typeof packId !== 'string' || !packId) {
    errors.push('manifest.json: every pack must have a non-empty id');
    continue;
  }
  const sourceFile = path.join(resourceDir, `${packId}.json`);
  const runtimeFile = path.join(runtimeDir, `${packId}.json`);
  markerFiles.add(`${packId}.json`);
  const doc = readJson(sourceFile);
  if (!doc || !Array.isArray(doc.markers)) {
    errors.push(`${packId}.json: markers must be an array`);
    continue;
  }
  if (!fs.existsSync(runtimeFile)) errors.push(`${packId}: runtime mirror missing`);
  else if (fs.readFileSync(sourceFile, 'utf8') !== fs.readFileSync(runtimeFile, 'utf8')) {
    warnings.push(`${packId}: source/runtime content differs`);
  }

  const tiers = {};
  const variants = {};
  let scoped = 0;
  let guardrails = 0;
  let clinicalConfirmation = 0;
  let sourceBacked = 0;
  let sourceRequired = 0;
  let unverifiedNoClaimCount = 0;
  let explicitSemantics = 0;
  for (const marker of doc.markers) {
    allMarkers.push({ packId, marker });
    tiers[marker.evidence_tier] = (tiers[marker.evidence_tier] || 0) + 1;
    variants[marker.variant_type || 'missing'] = (variants[marker.variant_type || 'missing'] || 0) + 1;
    if (marker.sex_scope) scoped += 1;
    if (marker.variant_type === 'guardrail') guardrails += 1;
    if (marker.clinical_confirmation_required === true) clinicalConfirmation += 1;
    const hasSources = Array.isArray(marker.sources) && marker.sources.length > 0;
    const unverifiedNoClaim = !hasSources && isExplicitUnverifiedNoClaim(marker);
    const isDirectionalClaim = ['risk', 'protective', 'trait'].includes(String(marker.effect_direction || '').trim());
    const hasSpecificSource = Array.isArray(marker.sources)
      && marker.sources.some((source) => source && typeof source.url === 'string' && !isGenericSourceUrl(source.url));
    if (isDirectionalClaim && !hasSpecificSource) {
      const gap = { pack: packId, rsid: marker.rsid || '(missing rsid)', effect_direction: marker.effect_direction };
      directionalSourceGaps.push(gap);
      errors.push(`${packId} ${gap.rsid}: ${marker.effect_direction} claim requires a specific variant/claim source, not only a general portal`);
    }
    if (unverifiedNoClaim) {
      unverifiedNoClaimCount += 1;
      unverifiedNoClaimMarkers.push({ pack: packId, rsid: marker.rsid || '(missing rsid)', variant_type: marker.variant_type, evidence_tier: marker.evidence_tier });
    } else {
      sourceRequired += 1;
      if (hasSources) sourceBacked += 1;
    }
    if (marker.clinical_semantics && typeof marker.clinical_semantics === 'object' && !Array.isArray(marker.clinical_semantics)) {
      explicitSemantics += 1;
    }

    for (const [sourceIndex, source] of (Array.isArray(marker.sources) ? marker.sources : []).entries()) {
      if (isPubMedSearchCitationUrl(source?.url)) {
        errors.push(`${packId} ${marker.rsid || '(missing rsid)'} source ${sourceIndex + 1}: PubMed citations must link to a specific PMID, not a search or home page`);
      }
      if (isGenericSourceUrl(source?.url)) {
        sourceProvenanceReview.push({
          pack: packId,
          rsid: marker.rsid || '(missing rsid)',
          source_index: sourceIndex,
          url: String(source?.url || ''),
        });
      }
      if (isHighStakesMarker(marker)) {
        const missing = ['name', 'url', 'accessed', 'evidence_type', 'notes']
          .filter((field) => !String(source?.[field] || '').trim());
        if (missing.length > 0) {
          highStakesSourceMetadataGaps.push({
            pack: packId,
            rsid: marker.rsid || '(missing rsid)',
            source_index: sourceIndex,
            missing,
          });
        }
      }
    }

    const missing = ['do_not_claim', 'confirm_with', 'raw_dna_limitation', 'evidence_tier', 'effect_direction']
      .filter((field) => field === 'raw_dna_limitation'
        ? typeof marker[field] !== 'string' || marker[field].trim() === ''
        : field === 'evidence_tier' || field === 'effect_direction'
          ? typeof marker[field] !== 'string' || marker[field].trim() === ''
          : field === 'confirm_with' && hasExplicitNoClaimBoundary(marker)
            ? false
          : !isNonEmptyStringArray(marker[field]));
    if (!hasSources && !unverifiedNoClaim) missing.push('sources');
    if (marker.clinical_confirmation_required === true && !isNonEmptyStringArray(marker.confirm_with)) {
      missing.push('clinical_confirmation.confirm_with');
    }
    if (missing.length > 0) boundaryGaps.push({ pack: packId, rsid: marker.rsid || '(missing rsid)', missing });

    const interpretation = String(marker.interpretation || '');
    if (marker.variant_type !== 'guardrail' && hasUnqualifiedStrongLanguage(interpretation)) {
      absoluteLanguageReview.push({
        pack: packId,
        rsid: marker.rsid || '(missing rsid)',
        evidence_tier: marker.evidence_tier || '(missing)',
        interpretation,
      });
    }
  }
packSummaries.push({
    id: packId,
    markers: doc.markers.length,
    source_backed: sourceBacked,
    source_required: sourceRequired,
    source_backed_percent: ratio(sourceBacked, sourceRequired),
    unverified_no_claim_placeholders: unverifiedNoClaimCount,
    clinical_confirmation: clinicalConfirmation,
    guardrails,
    sex_scoped: scoped,
    explicit_semantics: explicitSemantics,
    evidence_tiers: tiers,
    variant_types: variants,
  });
}

// Keep the human-readable validation snapshot honest. This file is consumed
// as repository metadata, so stale counts can misrepresent the active packs
// even when the source and runtime mirrors are otherwise valid.
const summaryPackCounts = runtimeSummary?.pack_counts || {};
for (const summary of packSummaries) {
  if (summaryPackCounts[summary.id] !== summary.markers) {
    errors.push(`runtime_validation_summary.json: pack_counts.${summary.id} is ${summaryPackCounts[summary.id] ?? '(missing)'}, expected ${summary.markers}`);
  }
}
if (runtimeSummary?.manifest_packs !== manifest?.packs?.length) {
  errors.push(`runtime_validation_summary.json: manifest_packs is ${runtimeSummary?.manifest_packs ?? '(missing)'}, expected ${manifest?.packs?.length ?? 0}`);
}
if (runtimeSummary?.discovery_records !== discoveryCatalog?.markers?.length) {
  errors.push(`runtime_validation_summary.json: discovery_records is ${runtimeSummary?.discovery_records ?? '(missing)'}, expected ${discoveryCatalog?.markers?.length ?? 0}`);
}
const duplicateRsidCount = allMarkers.length - new Set(allMarkers.map(({ marker }) => marker.rsid)).size;
if (runtimeSummary?.duplicate_rsids_skipped_from_discovery_catalog !== duplicateRsidCount) {
  errors.push(`runtime_validation_summary.json: duplicate_rsids_skipped_from_discovery_catalog is ${runtimeSummary?.duplicate_rsids_skipped_from_discovery_catalog ?? '(missing)'}, expected ${duplicateRsidCount}`);
}

// A discovery row is deduplicated by rsID, but it must remain reachable from
// every curated pack that uses that rsID. Keep the evidence in the source pack;
// this index only needs the category edges that let people find it.
const discoveryCategoryIds = new Set(
  (researchTaxonomy?.discovery_categories || [])
    .map((category) => category?.id)
    .filter((id) => typeof id === 'string' && id && id !== 'research_found')
);
const packCategoriesByRsid = new Map();
for (const { packId, marker } of allMarkers) {
  const rsid = String(marker?.rsid || '').trim().toLowerCase();
  if (packId === 'research_found' || !discoveryCategoryIds.has(packId) || !/^rs\d+$/.test(rsid)) continue;
  if (!packCategoriesByRsid.has(rsid)) packCategoriesByRsid.set(rsid, new Set());
  packCategoriesByRsid.get(rsid).add(packId);
}
const discoveryByRsid = new Map();
for (const marker of discoveryCatalog?.markers || []) {
  const rsid = String(marker?.rsid || '').trim().toLowerCase();
  if (/^rs\d+$/.test(rsid) && !discoveryByRsid.has(rsid)) discoveryByRsid.set(rsid, marker);
}
const missingDiscoveryRows = [];
const missingPackCategoryLinks = [];
let expectedPackCategoryLinks = 0;
for (const [rsid, packCategories] of packCategoriesByRsid) {
  expectedPackCategoryLinks += packCategories.size;
  const catalogMarker = discoveryByRsid.get(rsid);
  if (!catalogMarker) {
    missingDiscoveryRows.push(rsid);
    continue;
  }
  const catalogCategories = new Set([
    ...(Array.isArray(catalogMarker.categories) ? catalogMarker.categories : []),
    catalogMarker.category,
  ].map((category) => String(category || '').trim()).filter(Boolean));
  for (const category of packCategories) {
    if (!catalogCategories.has(category)) missingPackCategoryLinks.push({ rsid, category });
  }
}
const multiPackRsidCount = [...packCategoriesByRsid.values()].filter((categories) => categories.size > 1).length;
if (missingDiscoveryRows.length > 0) {
  errors.push(`discovery_catalog.json: missing rows for curated pack rsIDs ${missingDiscoveryRows.join(', ')}`);
}
if (missingPackCategoryLinks.length > 0) {
  errors.push(`discovery_catalog.json: ${missingPackCategoryLinks.length} missing pack-category links; first: ${missingPackCategoryLinks.slice(0, 8).map(({ rsid, category }) => `${rsid}→${category}`).join(', ')}`);
}

// High-stakes duplicate markers must use one normalized clinical allele
// convention across packs. Context-specific interpretations are allowed, but
// silently mixing transcript-strand and positive-chromosomal-strand alleles
// can invert a medication-safety result.
const clinicalAllelesByRsid = new Map();
for (const { packId, marker } of allMarkers) {
  const evidenceTier = String(marker.evidence_tier || '').toLowerCase();
  const isHighStakes = marker.clinical_confirmation_required === true
    || evidenceTier.includes('clinical')
    || evidenceTier.includes('pharmacogenomic');
  const rsid = String(marker.rsid || '').trim().toLowerCase();
  const effectAllele = String(marker.effect_allele || '').trim().toUpperCase();
  if (!isHighStakes || !/^rs\d+$/.test(rsid) || !/^[ACGT]$/.test(effectAllele)) continue;
  if (!clinicalAllelesByRsid.has(rsid)) clinicalAllelesByRsid.set(rsid, []);
  clinicalAllelesByRsid.get(rsid).push({ pack: packId, allele: effectAllele });
}
const clinicalAlleleConflicts = [];
for (const [rsid, rows] of clinicalAllelesByRsid.entries()) {
  const alleles = Array.from(new Set(rows.map((row) => row.allele)));
  if (alleles.length > 1) {
    clinicalAlleleConflicts.push({ rsid, alleles, records: rows });
  }
}
if (clinicalAlleleConflicts.length > 0) {
  errors.push(`clinical allele conflicts: ${clinicalAlleleConflicts.map(({ rsid, alleles }) => `${rsid}=${alleles.join('/')}`).join(', ')}`);
}
if (runtimeSummary?.cycle_support_layer?.domains_count !== cycleSupport?.domains?.length) {
  errors.push(`runtime_validation_summary.json: cycle_support_layer.domains_count is ${runtimeSummary?.cycle_support_layer?.domains_count ?? '(missing)'}, expected ${cycleSupport?.domains?.length ?? 0}`);
}
if (runtimeSummary?.cycle_support_layer?.context_options_count !== cycleSupport?.context_options?.length) {
  errors.push(`runtime_validation_summary.json: cycle_support_layer.context_options_count is ${runtimeSummary?.cycle_support_layer?.context_options_count ?? '(missing)'}, expected ${cycleSupport?.context_options?.length ?? 0}`);
}
if (runtimeSummary?.cycle_support_layer?.evidence_layers_count !== cycleSupport?.evidence_layers?.length) {
  errors.push(`runtime_validation_summary.json: cycle_support_layer.evidence_layers_count is ${runtimeSummary?.cycle_support_layer?.evidence_layers_count ?? '(missing)'}, expected ${cycleSupport?.evidence_layers?.length ?? 0}`);
}
if (runtimeSummary?.cycle_support_layer?.review_metrics_count !== cycleSupport?.review_schema?.metrics?.length) {
  errors.push(`runtime_validation_summary.json: cycle_support_layer.review_metrics_count is ${runtimeSummary?.cycle_support_layer?.review_metrics_count ?? '(missing)'}, expected ${cycleSupport?.review_schema?.metrics?.length ?? 0}`);
}
if (runtimeSummary?.cycle_support_layer?.cycle_day_comparison_min_observations
  !== cycleSupport?.review_schema?.minimum_observations_for_cycle_day_comparison) {
  errors.push(`runtime_validation_summary.json: cycle_support_layer.cycle_day_comparison_min_observations is ${runtimeSummary?.cycle_support_layer?.cycle_day_comparison_min_observations ?? '(missing)'}, expected ${cycleSupport?.review_schema?.minimum_observations_for_cycle_day_comparison ?? '(missing)'}`);
}
if (runtimeSummary?.research_taxonomy_layer?.categories_count !== researchTaxonomy?.categories?.length) {
  errors.push(`runtime_validation_summary.json: research_taxonomy_layer.categories_count is ${runtimeSummary?.research_taxonomy_layer?.categories_count ?? '(missing)'}, expected ${researchTaxonomy?.categories?.length ?? 0}`);
}
if (runtimeSummary?.research_taxonomy_layer?.discovery_categories_count !== researchTaxonomy?.discovery_categories?.length) {
  errors.push(`runtime_validation_summary.json: research_taxonomy_layer.discovery_categories_count is ${runtimeSummary?.research_taxonomy_layer?.discovery_categories_count ?? '(missing)'}, expected ${researchTaxonomy?.discovery_categories?.length ?? 0}`);
}

for (const marker of discoveryCatalog?.markers || []) {
  if (marker.categories !== undefined && !isNonEmptyStringArray(marker.categories)) {
    errors.push(`discovery_catalog.json: ${marker.rsid || '(missing rsid)'} categories must be a non-empty string array when provided`);
  }
  const description = String(marker.description || '');
  if (hasUnqualifiedStrongLanguage(description)) {
    discoveryLanguageReview.push({
      category: marker.category || '(missing)',
      rsid: marker.rsid || '(missing rsid)',
      description,
    });
  }
}

const supportFiles = runtimeSummary?.support_files || [];
for (const fileName of supportFiles) {
  const file = path.join(resourceDir, fileName);
  if (!fs.existsSync(file)) {
    errors.push(`support resource missing: ${fileName}`);
    continue;
  }
  const resource = readJson(file);
  if (resource) collectStringSourceRefs(resource, supportRefs);
}

const registeredSourceIds = new Set(Object.keys(sourceRegistry?.sources || {}));
const missingSourceIds = Array.from(supportRefs).filter((sourceId) => !registeredSourceIds.has(sourceId)).sort();
if (missingSourceIds.length > 0) errors.push(`unregistered support source ids: ${missingSourceIds.join(', ')}`);

const hormonePack = allMarkers.filter(({ packId }) => packId === 'hormones_reproductive');
const hormoneMarkerIds = new Set(hormonePack.map(({ marker }) => marker.rsid));
const contextOptionIds = new Set((cycleSupport?.context_options || []).map((option) => option.id));
const cycleDomainIds = new Set((cycleSupport?.domains || []).map((domain) => domain.id));
const safetyRuleIds = new Set((safetyGuardrails?.rules || []).map((rule) => rule.id));
const evidenceLayerIds = new Set();
for (const layer of cycleSupport?.evidence_layers || []) {
  if (!layer || typeof layer !== 'object') {
    errors.push('cycle_support_guidance.json: evidence_layers contains a non-object entry');
    continue;
  }
  if (typeof layer.id !== 'string' || !layer.id.trim()) errors.push('cycle_support_guidance.json: evidence layer id is required');
  if (evidenceLayerIds.has(layer.id)) errors.push(`cycle_support_guidance.json: duplicate evidence layer ${layer.id}`);
  evidenceLayerIds.add(layer.id);
  for (const contextId of layer.context_ids || []) {
    if (!contextOptionIds.has(contextId)) {
      errors.push(`cycle_support_guidance.json: evidence layer ${layer.id} references unknown context ${contextId}`);
    }
  }
  for (const markerPackId of layer.marker_pack_ids || []) {
    if (!manifest?.packs?.some((pack) => pack.id === markerPackId)) {
      errors.push(`cycle_support_guidance.json: evidence layer ${layer.id} references unknown marker pack ${markerPackId}`);
    }
  }
}
if (evidenceLayerIds.size === 0) errors.push('cycle_support_guidance.json: evidence_layers must be non-empty');
for (const option of cycleSupport?.context_options || []) {
  for (const domainId of option.domain_ids || []) {
    if (!cycleDomainIds.has(domainId)) {
      errors.push(`cycle_support_guidance.json: context ${option.id} references unknown domain ${domainId}`);
    }
  }
  for (const ruleId of option.medication_rule_ids || []) {
    if (!safetyRuleIds.has(ruleId)) {
      errors.push(`cycle_support_guidance.json: context ${option.id} references unknown medication rule ${ruleId}`);
    }
  }
}
for (const [contextId, markerIds] of Object.entries(cycleSupport?.marker_contexts || {})) {
  if (contextId !== 'shared_reproductive' && !contextOptionIds.has(contextId)) {
    errors.push(`cycle_support_guidance.json: marker_contexts references unknown context ${contextId}`);
  }
  if (!Array.isArray(markerIds)) {
    errors.push(`cycle_support_guidance.json: marker_contexts.${contextId} must be an array`);
    continue;
  }
  for (const markerId of markerIds) {
    if (!hormoneMarkerIds.has(markerId)) {
      errors.push(`cycle_support_guidance.json: marker_contexts.${contextId} references missing hormone marker ${markerId}`);
    }
  }
}
const markerContextPackRoutes = cycleSupport?.marker_context_packs || {};
const manifestPackIds = new Set((manifest?.packs || []).map((pack) => pack.id));
const curatedMarkerPackIds = new Set(
  allMarkers.map(({ marker }) => String(marker.rsid || '').trim().toLowerCase())
);
let markerContextPackRouteCount = 0;
for (const [contextId, packMap] of Object.entries(markerContextPackRoutes)) {
  if (!contextOptionIds.has(contextId)) {
    errors.push(`cycle_support_guidance.json: marker_context_packs references unknown context ${contextId}`);
  }
  if (!packMap || typeof packMap !== 'object' || Array.isArray(packMap)) {
    errors.push(`cycle_support_guidance.json: marker_context_packs.${contextId} must be an object`);
    continue;
  }
  for (const [packId, markerIds] of Object.entries(packMap)) {
    markerContextPackRouteCount += 1;
    if (!manifestPackIds.has(packId)) {
      errors.push(`cycle_support_guidance.json: marker_context_packs.${contextId} references unknown marker pack ${packId}`);
    }
    if (!isNonEmptyStringArray(markerIds)) {
      errors.push(`cycle_support_guidance.json: marker_context_packs.${contextId}.${packId} must be a non-empty string array`);
      continue;
    }
    for (const markerId of markerIds) {
      if (!curatedMarkerPackIds.has(String(markerId).trim().toLowerCase())) {
        errors.push(`cycle_support_guidance.json: marker_context_packs.${contextId}.${packId} references missing marker ${markerId}`);
      }
    }
  }
}
if (markerContextPackRouteCount === 0) {
  errors.push('cycle_support_guidance.json: marker_context_packs must contain at least one route');
}
if (runtimeSummary?.cycle_support_layer?.marker_context_pack_routes_count !== markerContextPackRouteCount) {
  errors.push(`runtime_validation_summary.json: cycle_support_layer.marker_context_pack_routes_count is ${runtimeSummary?.cycle_support_layer?.marker_context_pack_routes_count ?? '(missing)'}, expected ${markerContextPackRouteCount}`);
}

const actionabilityGenes = new Set();
const actionabilityCoverage = [];
const actionabilityMarkerReferenceGaps = [];
for (const rule of actionability?.rules || []) {
  const genes = (rule.genes || []).map((gene) => String(gene).toUpperCase());
  const markerIds = Array.isArray(rule.marker_ids)
    ? rule.marker_ids.map((markerId) => String(markerId).trim().toLowerCase()).filter(Boolean)
    : [];
  genes.forEach((gene) => actionabilityGenes.add(gene));
  if (!isNonEmptyStringArray(rule.sources)) {
    actionabilitySourceGaps.push({ id: rule.id || '(unnamed)', reason: 'sources_required' });
  }
  if ((rule.actionability_class === 'clinical_confirmation' || rule.severity_classes?.includes('confirmation_required'))
    && !isNonEmptyStringArray(rule.sources)) {
    actionabilitySourceGaps.push({ id: rule.id || '(unnamed)', reason: 'clinical_rule_requires_registered_sources' });
  }
  const matchingMarkers = allMarkers.filter(({ marker }) => {
    if (!markerGenes(marker.gene).some((gene) => genes.includes(gene))) return false;
    return markerIds.length === 0 || markerIds.includes(String(marker.rsid || '').trim().toLowerCase());
  });
  if (markerIds.length > 0) {
    const curatedMarkersById = new Map(
      allMarkers.map(({ marker }) => [
        String(marker.rsid || '').trim().toLowerCase(),
        markerGenes(marker.gene),
      ])
    );
    for (const markerId of markerIds) {
      const markerGeneSymbols = curatedMarkersById.get(markerId);
      if (!markerGeneSymbols) {
        actionabilityMarkerReferenceGaps.push({ id: rule.id || '(unnamed)', marker_id: markerId });
      } else if (!markerGeneSymbols.some((gene) => genes.includes(gene))) {
        actionabilityMarkerReferenceGaps.push({ id: rule.id || '(unnamed)', marker_id: markerId, reason: 'gene_mismatch' });
      }
    }
  }
  actionabilityCoverage.push({
    id: rule.id || '(unnamed)',
    genes,
    marker_ids: markerIds,
    marker_matches: matchingMarkers.length,
    matched_packs: Array.from(new Set(matchingMarkers.map(({ packId }) => packId))),
  });
}

const uncoveredActionabilityGenes = Array.from(actionabilityGenes)
  .filter((gene) => !allMarkers.some(({ marker }) => markerGenes(marker.gene).includes(gene)))
  .sort();
if (uncoveredActionabilityGenes.length > 0) {
  warnings.push(`actionability genes without curated markers: ${uncoveredActionabilityGenes.join(', ')}`);
}

const curatedStandardRsids = new Set(
  allMarkers
    .map(({ marker }) => String(marker.rsid || '').trim().toLowerCase())
    .filter((rsid) => /^rs\d+$/.test(rsid))
);
const translationIds = new Set();
for (const translation of laypersonTranslations?.translations || []) {
  const rsid = String(translation.rsid || '').trim().toLowerCase();
  translationIds.add(rsid);
  const meaning = String(translation.simpleMeaning || '');
  if (hasUnqualifiedStrongLanguage(meaning)) {
    laypersonLanguageReview.push({ rsid, simple_meaning: meaning });
  }
}
for (const group of laypersonTranslations?.translation_groups || []) {
  const meaning = String(group.simpleMeaning || '');
  if (hasUnqualifiedStrongLanguage(meaning)) {
    laypersonLanguageReview.push({ group_id: String(group.id || ''), simple_meaning: meaning });
  }
  for (const rsid of group.rsids || []) {
    translationIds.add(String(rsid || '').trim().toLowerCase());
  }
}
const translatedLaypersonCount = [...translationIds].filter((rsid) => curatedStandardRsids.has(rsid)).length;
const laypersonTranslationCoverage = {
  translated: translatedLaypersonCount,
  total: curatedStandardRsids.size,
  missing: Math.max(curatedStandardRsids.size - translatedLaypersonCount, 0),
  fallback_available: typeof laypersonTranslations?.fallback?.simpleMeaning === 'string'
    && laypersonTranslations.fallback.simpleMeaning.trim() !== '',
};
if (laypersonTranslationCoverage.missing > 0) {
  warnings.push(`plain-English translation coverage: ${translatedLaypersonCount}/${curatedStandardRsids.size} curated standard rsIDs have dedicated translations; fallback=${laypersonTranslationCoverage.fallback_available ? 'available' : 'missing'}`);
}

const summary = {
  marker_packs: packSummaries.length,
  curated_markers: allMarkers.length,
  support_resources: supportFiles.length,
  registered_sources: registeredSourceIds.size,
  referenced_support_sources: supportRefs.size,
  gates: {
    probability: {
      status: evidencePolicy?.claim_policy ? 'present' : 'failed',
      note: 'Evidence tiers and claim policy are loaded; this audit does not infer personal probability from a marker.',
    },
    callability: {
      status: Array.isArray(callabilityRules?.rules) && callabilityRules.rules.length > 0 ? 'present' : 'failed',
      note: 'Callability rules are loaded; fixture coverage is audited separately.',
    },
    actionability: {
      status: Array.isArray(actionability?.rules) && actionability.rules.length > 0 ? 'present' : 'failed',
      rules: actionabilityCoverage.length,
      marker_matches: actionabilityCoverage.reduce((total, rule) => total + rule.marker_matches, 0),
    },
  },
  boundary_gaps: boundaryGaps,
  absolute_language_review: absoluteLanguageReview,
  discovery_language_review: discoveryLanguageReview,
  layperson_language_review: laypersonLanguageReview,
  layperson_translation_coverage: laypersonTranslationCoverage,
  actionability_source_gaps: actionabilitySourceGaps,
  actionability_marker_reference_gaps: actionabilityMarkerReferenceGaps,
  clinical_allele_conflicts: clinicalAlleleConflicts,
  directional_source_gaps: directionalSourceGaps,
  discovery_catalog: {
    rows: discoveryCatalog?.markers?.length || 0,
    unique_ids: discoveryIds.size,
    duplicate_ids: [...new Set(duplicateDiscoveryIds)],
    curated_pack_rsids: packCategoriesByRsid.size,
    multi_pack_rsids: multiPackRsidCount,
    expected_pack_category_links: expectedPackCategoryLinks,
    missing_rows: missingDiscoveryRows,
    missing_pack_category_links: missingPackCategoryLinks,
  },
  source_provenance_review: {
    generic_url_count: sourceProvenanceReview.length,
    generic_urls: sourceProvenanceReview,
    high_stakes_metadata_gaps: highStakesSourceMetadataGaps,
  },
  unverified_no_claim_markers: unverifiedNoClaimMarkers,
  uncovered_actionability_genes: uncoveredActionabilityGenes,
  pack_summaries: packSummaries,
  errors,
  warnings,
};

const auditFailed = errors.length > 0
  || boundaryGaps.length > 0
  || actionabilitySourceGaps.length > 0
  || actionabilityMarkerReferenceGaps.length > 0
  || clinicalAlleleConflicts.length > 0;

if (outputJson) {
  console.log(JSON.stringify(summary, null, 2));
  process.exitCode = auditFailed ? 1 : 0;
} else {
  console.log(`Audited ${summary.marker_packs} marker packs / ${summary.curated_markers} curated markers.`);
  console.log(`Discovery index: ${summary.discovery_catalog.rows} rows / ${summary.discovery_catalog.unique_ids} unique IDs; duplicate IDs=${summary.discovery_catalog.duplicate_ids.length}.`);
  console.log(`Discovery cross-links: ${summary.discovery_catalog.curated_pack_rsids} curated rsIDs / ${summary.discovery_catalog.multi_pack_rsids} in multiple packs; ${summary.discovery_catalog.expected_pack_category_links - summary.discovery_catalog.missing_pack_category_links.length}/${summary.discovery_catalog.expected_pack_category_links} pack-category links present.`);
  console.log(`Audited ${summary.support_resources} support resources / ${summary.registered_sources} registered sources.`);
  console.log(`Gates: probability=${summary.gates.probability.status} callability=${summary.gates.callability.status} actionability=${summary.gates.actionability.status}`);
  console.log(`Actionability coverage: ${summary.gates.actionability.marker_matches} marker matches across ${summary.gates.actionability.rules} rules.`);
  console.log(`Claim-boundary gaps: ${boundaryGaps.length}; explicitly unverified/no-claim placeholders without sources: ${unverifiedNoClaimMarkers.length}; directional source gaps: ${directionalSourceGaps.length}; actionability source gaps: ${actionabilitySourceGaps.length}; actionability marker-reference gaps: ${actionabilityMarkerReferenceGaps.length}; clinical allele conflicts: ${clinicalAlleleConflicts.length}; marker wording review queue: ${absoluteLanguageReview.length}; discovery wording review queue: ${discoveryLanguageReview.length}; plain-English wording review queue: ${laypersonLanguageReview.length}.`);
  console.log(`Source provenance review: ${sourceProvenanceReview.length} generic URLs; ${highStakesSourceMetadataGaps.length} high-stakes metadata gaps.`);
  console.log(`Plain-English translation coverage: ${laypersonTranslationCoverage.translated}/${laypersonTranslationCoverage.total} curated standard rsIDs; fallback=${laypersonTranslationCoverage.fallback_available ? 'available' : 'missing'}.`);
  for (const pack of packSummaries) {
    console.log(`  ${pack.id}: markers=${pack.markers} sources=${pack.source_backed_percent}% clinical_confirmation=${pack.clinical_confirmation} guardrails=${pack.guardrails} sex_scoped=${pack.sex_scoped} explicit_semantics=${pack.explicit_semantics}`);
  }
  for (const warning of warnings) console.log(`WARN: ${warning}`);
  for (const error of errors) console.error(`ERROR: ${error}`);
  console.log(warnings.length > 0
    ? 'Resource-quality audit passed; review warnings before treating coverage as complete.'
    : 'Resource-quality audit passed; no review warnings.');
  process.exitCode = auditFailed ? 1 : 0;
}
