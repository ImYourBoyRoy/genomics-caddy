#!/usr/bin/env node
/**
 * Audit personalized copy in every curated marker pack.
 *
 * This is a language-surface check, not a biological validator. It checks that
 * directional metadata is explained in marker-specific copy, and that
 * non-directional research states what the pack cannot establish. Primary
 * sources and allele orientation still require curator review.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statedFunctionDirection } from '../src/lib/utils/functionDirection.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resourceDir = path.join(root, 'src', 'lib', 'marker-packs');
const mirrorDir = path.join(root, 'src-tauri', 'App', 'Data', 'marker-packs');
const manifest = JSON.parse(fs.readFileSync(path.join(resourceDir, 'manifest.json'), 'utf8'));
const reportCard = fs.readFileSync(path.join(root, 'src', 'lib', 'components', 'report', 'VariantCard.svelte'), 'utf8');

const directionalWord = /\b(?:higher|lower|high|low|increas\w*|decreas\w*|reduc\w*|remov\w*|elevat\w*|rais\w*|greater|less likely|more likely|faster|slower|longer|shorter|protective|susceptib\w*|impaired|normal activity|absence|absent|loss[- ]of[- ]function|gain[- ]of[- ]function|no[- ]function|poor metabolizer|rapid metabolizer|slow metabolizer|higher[- ]dose|lower[- ]dose|diminish\w*|enhanc\w*|non[- ]persistence|non[- ]secretor|frameshift|stop[- ]gain|truncating|encodes|corresponds to|maps to|codes for|straighter|thicker|thinner|more hairs|fewer hairs|darker|lighter|poorer tanning|greater freckling|shared by|part of|component of)\b/i;
const directionalTarget = /\b(?:risk|odds|susceptib\w*|probability|likelihood|level(?:s)?|concentration(?:s)?|expression|transcription|activity|function|clearance|absorption|production|secretion|transport|conversion|response|dose|exposure|metabolism|metaboliz\w*|acetylation|metabolit\w*|ratio|BMI|body mass|weight|symptom(?:s)?|trait|phenotype|hormone|enzyme|glucose|iron|B12|folate|lipid(?:s)?|cholesterol|triglyceride(?:s)?|blood pressure|frequency|tolerance|sensitivity|bleeding|toxicity|hemolysis|apnea|cancer|disease|disorder|insulin|bone density|bone mineral density|BMD|sleep|mood|receptor|TSH|CRP|LDL|HDL|lipoprotein(?:\(a\)| a)?|Lp\(a\)|25\(OH\)D|ferritin|calcium|PTH|homocysteine|hair|balding(?:[- ]trait)?|pigmentation|shaft|hair morphology|hair[- ]shape|follicular(?:[- ]unit)?(?:[- ]density| density)?|fast[- ]twitch|muscle fibers?|lactase|persistence|fibroid|adenomyosis|endometriosis|arthritis|osteoarthritis|acne|melanoma|thrombosis|clot|viral clearance|myelosuppression|antibody|IgE|sulfation|steroid|MNS|ABO|antigen|blood type|blood[- ]group|hair[- ]loss|hepatic fat|liver fat|sleep latency|chronotype|caffeine|insulin secretion|beta[- ]cell|glucose-stimulated insulin|Crohn(?:'s)? disease|ulcerative colitis|inflammatory bowel disease|gallstone|gallstones|restless legs|narcolepsy|atrial fibrillation|QTc?(?: interval)?|warfarin|isoniazid|sertraline|fluoxetine|statin|myopathy|tendon|ligament|fracture|iron overload|hemochromatosis|autoimmune thyroid disease|Graves disease|Hashimoto(?:'s)? thyroiditis|prostate cancer|colorectal cancer|breast cancer|melanoma|MUTYH-associated polyposis|non[- ]small[- ]cell lung cancer|nicotine dependence|smoking intensity|allergic sensitization|asthma|atopy|red[- ]hair|fair[- ]skin|sleep disruption|lactase non[- ]persistence|secretor status|serum ascorbate|ascorbate|serum iron|transferrin saturation|hemoglobin|serum triglycerides|sprint|power|performance|caffeine[- ]related sleep disruption|dabigatran trough|tendon injury|iron loading|iron status|lactase persistence|HbS|HbC|Fy\(a\)|M\/N antigen|red[- ]hair pigmentation|fair[- ]skin pigmentation|serum urate|uric acid|rosuvastatin exposure|iron[- ]overload disease|fasting triglycerides|triglyceride clearance|bone formation|matrix deposition|promoter activity|gene activity|cell[- ]surface expression|TPMT activity|thiopurine myelosuppression|caffeine sensitivity|choline reliance|one[- ]carbon flow|appetite|satiety|reward|impulsivity|alcohol[- ]use|episodic memory|language[- ]development|sensory[- ]processing|social[- ]emotional|autonomic tone|norepinephrine reuptake|serotonergic feedback|stress learning|neuroplasticity|motor[- ]learning|thermogenesis|energy expenditure|lipolysis|starch digestion|salivary amylase|selenium biomarkers?|selenium status|magnesium(?: transport| status| levels?)|calcitriol|metformin (?:exposure|response|transport|glucose response)|vascular tone|nitric[- ]oxide production|PR[- ]interval|QRS(?:[- ]duration)?|fracture risk|tissue elasticity|matrix remodeling|remodeling rate|procollagen processing|LPS\/TLR4 signaling|infection susceptibility|immune function|social or emotional trait|body composition|cardiovascular adaptation|nightmare frequency|cognitive performance|antioxidant protection|disease[- ]risk result|mitochondrial import)\b/i;
const explicitDirectionGapPatterns = [
  /\b(?:allele[- ]specific )?(?:reported )?(?:effect )?direction(?: and size)?(?: of [^.!?]{1,120})?\s*(?:is|are|remains)?\s*(?:unresolved|unclear|unknown|not established|not assigned|inconsistent|mixed|not consistent)\b/i,
  /\b(?:direction|effect direction|allele[- ]specific direction|reported direction|risk direction)\b[^.!?]{0,120}\b(?:varies|differs|depends) (?:by|with|across|between|on)\b/i,
  /\b(?:studies|results|findings|evidence|associations|effects?)\b[^.!?]{0,120}\b(?:mixed|inconsistent|conflict|vary|varies|differ|differs|not consistent)\b[^.!?]{0,140}\b(?:direction|whether|risk|level|effect|association|outcome|chronotype)\b/i,
  /\b(?:does not|do not|cannot|can not) establish (?:whether|a reliable|an allele[- ]specific|any|a consistent|an? higher or lower)[^.!?]{0,180}\b(?:higher|lower|increas\w*|decreas\w*|rais\w*|reduc\w*|risk|odds|level|activity|response|effect|direction)\b/i,
  /\bdoes not establish (?:whether )?(?:the )?(?:counted|reported|studied) allele (?:raises|increases|lowers|reduces)\b/i,
  /\bdoes not establish (?:the )?direction of [^.!?]{1,120}\b(?:risk|effect|outcome|association)\b/i,
  /\bno consistent (?:allele[- ]specific )?(?:direction|effect)\b/i,
  /\b(?:studies|results|evidence) (?:do not|does not) establish a consistent (?:allele[- ]specific )?direction\b/i,
  /\bthe direction and (?:clinical meaning|size) (?:are|is) (?:unresolved|unclear|unknown|not established)\b/i,
  /\b(?:allele[- ]specific |study[- ]allele )?direction (?:of|for) [^.!?]{1,120} (?:is|remains) (?:not established|unresolved|unclear|unknown|inconsistent|not consistent)\b/i,
  /\b(?:may|can) (?:affect|alter|modify|influence) [^.!?]{0,100},? but (?:the )?(?:direction|effect on [^.!?]{1,50}) (?:is|remains) (?:unclear|unknown|unresolved|not established)\b/i,
  /\bnot a simple risk[- ]increasing (?:direction|result)\b/i,
  /\bdoes not establish (?:a )?verified allele[- ]specific direction\b/i,
  /\b(?:this )?(?:discovery )?catalog (?:entry|row|summary) does not (?:state|specify|establish) (?:a )?(?:verified )?(?:reliable )?allele[- ]specific (?:effect )?direction\b/i,
  /\bdirection unresolved in this catalog (?:entry|row)\b/i,
  /\b(?:effect direction|direction) varies by (?:ancestry|population|study|cohort|outcome)\b/i,
  /\b(?:this pack|the evidence|these studies|the study|the data) (?:does not|do not) establish (?:whether|if|which direction|a consistent|a reliable|the direction of)\b[^.!?]{0,180}/i,
  /\b(?:this pack|the evidence|these studies|the study|the data) (?:does not|do not) establish\b[^.!?]{0,120}\b(?:raises?|lowers?|increases?|decreases?|higher|lower|upward|downward)\b/i,
  /\b(?:effect|direction|association|clinical meaning|clinical significance) (?:is|remains|stays) (?:not established|unresolved|unclear|unknown|uncertain|mixed)\b/i,
  /\b(?:the )?(?:direction|effect|outcome) (?:is|remains) (?:unclear|unresolved|unknown|not established|uncertain)\b/i,
  /\b(?:do not|does not|cannot|can not) establish whether [^.!?]{0,160}\b(?:higher|lower|raise|raises|lowers|increase|increases|decrease|decreases|improve|worsen)\b/i,
  /\b(?:does not|do not|cannot|can not) establish (?:an? )?(?:individual )?(?:effect )?direction(?: or risk)?\b/i,
  /\b(?:does not|do not|cannot|can not) establish [^.!?]{0,160}\b(?:whether|direction|risk)\b[^.!?]{0,160}\b(?:increases?|decreases?|raises?|lowers?|higher|lower|unresolved|not established|unknown|unclear)\b/i,
];
const claimLanguage = /\b(?:associated with|linked to|influenc\w*|modif\w*|affect\w*|alter\w*|change\w*|contribut\w*|impact\w*|may increase|may reduce|may raise|may lower|susceptib\w*|risk allele|risk locus|risk marker|protective allele|protective marker|can increase|can reduce|can raise|can lower|can change|can alter|can modify|may shift|associated differences?)\b/i;
const vagueEffectVerb = /\b(?:affect\w*|impact\w*|alter\w*|influenc\w*|modulat\w*|modif\w*|change\w*|contribut\w* to|associated with|linked to|risk modifier|modifier)\b/i;
// Exclude the generic word "change" from this broad signal: it also appears
// in ordinary care instructions (for example, "before any prescribing
// change"). The narrower claim matcher below still checks biological changes.
const vagueBiologicalEffectVerb = /\b(?:affect\w*|impact\w*|alter\w*|influenc\w*|modulat\w*|modif\w*|chang\w*|contribut\w* to|associated with|linked to|risk modifier|modifier)\b/i;
const directionlessRiskClaim = /\b(?:risk of|risk for|disease risk|condition risk|susceptib\w* to|predispos\w* to|risk factor for)\b/i;
const claimNegation = /\b(?:does not|do not|cannot|can not)\s+(?:establish|diagnose|predict|estimate|show|confirm|identify|measure|prove|state|change|avoid|start|stop|determine)\b|\b(?:not|no)\s+(?:associated with|linked to|related to|a risk|an increased risk|a susceptibility|a predisposition|a stand[- ]alone (?:personal )?(?:cancer[- ]?)?risk|a current treatment[- ]response rule|dose change|uniform (?:increase|reduction|direction)|evaluated by|scored by)\b/i;
const numericEffectClaim = /\b\d+(?:\.\d+)?[- ]fold\b|\b\d+(?:\.\d+)?\s*(?:ms|kg\/m(?:²|2)|percentage points?)\b|\b\d+(?:\.\d+)?\s*%\s*(?:lower|higher|greater|less|increase|decrease|reduction|more|fewer)\b/i;
const namedEffectEstimate = /\b(?:OR|RR|HR)\s*[=:]?\s*\d+(?:\.\d+)?\b/;
const nonAlleleTypes = new Set([
  'guardrail', 'gene_panel', 'hla_panel', 'copy_number_variant', 'repeat',
  'microsatellite', 'polygenic_panel', 'polygenic_trait', 'research_gap',
  'no_claim_guardrail', 'prs_panel', 'clinical_overlay', 'pathway_panel',
  'research_panel', 'prs_module', 'copy_number_variant_panel', 'syndrome_panel',
  'variant_panel', 'pharmacogenomic_panel', 'pharmacogenomic_repeat',
]);
// These entries are catalog routes, panels, loci, or unscored modules rather
// than an observed, directional genotype result. They may explain a clinical
// or research question, but must not carry a personal risk/protective label.
const directNonRsIdVariantTypes = new Set(['hla_allele', 'rare_variant', 'repeat']);
const reportDirections = new Set(['risk', 'protective', 'higher', 'lower', 'increased', 'reduced', 'sensitivity', 'context', 'unresolved']);
const issues = [];
const counts = {
  assertions: 0,
  alleleLevel: 0,
  nonAllele: 0,
  reportCopies: 0,
  discoveryRows: 0,
  discoveryBaseAlleles: 0,
  discoveryNoEffectAllele: 0,
  discoveryNonBaseAlleles: 0,
  discoveryRouteRows: 0,
  actionabilityCopies: 0,
  pgxGuidanceCopies: 0,
  conditionRoutes: 0,
  researchRoutes: 0,
  clinicalVariantRoutes: 0,
  hairAssociationCopies: 0,
  allergyContextCopies: 0,
  allergySafetyRouteCopies: 0,
  auxiliaryMarkerCopyFields: 0,
  combinationCopyFields: 0,
  crossConditionCopyFields: 0,
  additionalCopyStrings: 0,
  functionDirections: 0,
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function hasDirectionalEffect(value, { allowVariantMapping = true } = {}) {
  const text = String(value || '');
  const direction = '(?:higher|lower|increased|decreased|reduced|elevated|raised|less|more|greater|longer|shorter|faster|slower|increas\\w*|decreas\\w*|reduc\\w*|rais\\w*|lower\\w*|diminish\\w*|enhanc\\w*)';
  const targetExpression = directionalTarget.source;
  const comparative = new RegExp('\\b' + direction + '\\b[^.!?]{0,180}\\b' + targetExpression + '\\b|\\b' + targetExpression + '\\b[^.!?]{0,180}\\b' + direction + '\\b', 'i').test(text);
  const extendedComparative = /\b(?:higher|lower|increased|reduced|greater|less|later|earlier|delayed|stronger|larger|morning|evening|eveningness|morningness|short)\b[^.!?]{0,120}\b(?:25[- ]hydroxyvitamin D|adult lactase persistence|lactase persistence|chronotype|nicotine[- ]dependence|insomnia symptoms?|insulin secretion|glycemic response|glucose response|mood symptoms?|sleep latency|sleep disruption|sleep phase|sleep pressure|natural short sleep|sleep need|performance or cognitive changes?|performance changes?|cognitive changes?|bone density|bone formation|hair[- ]loss|balding trait|transferrin saturation|iron status|caffeine clearance)\b|\b(?:25[- ]hydroxyvitamin D|adult lactase persistence|lactase persistence|chronotype|nicotine[- ]dependence|insomnia symptoms?|insulin secretion|glycemic response|glucose response|mood symptoms?|sleep latency|sleep disruption|sleep phase|sleep pressure|natural short sleep|sleep need|performance or cognitive changes?|performance changes?|cognitive changes?|bone density|bone formation|hair[- ]loss|balding trait|transferrin saturation|iron status|caffeine clearance)\b[^.!?]{0,120}\b(?:higher|lower|increased|reduced|greater|less|later|earlier|delayed|stronger|larger|morning|evening|eveningness|morningness|short)\b/i.test(text);
  const molecular = /\b(?:higher|lower|increased|decreased|reduced|elevated|raised|impaired|normal|absence|absent|no[- ]function|loss[- ]of[- ]function|gain[- ]of[- ]function|decreased[- ]function|reduced[- ]function|slower|faster|poor|increas\w*|decreas\w*|reduc\w*|lower\w*|rais\w*|diminish\w*|enhanc\w*)\b[^.!?]{0,120}\b(?:activity|function|expression|transcription|clearance|absorption|production|secretion|transport|conversion|metabolism|metaboliz\w*|acetylation|activation|enzyme|enzyme activity|glucuronidation|sulfation|receptor density|alpha-actinin-3|fast[- ]twitch fibers?|allele|haplotype|diplotype|induction|promoter activity|protein stability|recycling efficiency|protein levels?|translation efficiency|signaling|receptor signaling|insulin secretion|concentration|iron absorption|glucose response)\b/i.test(text)
    || /\babsence of (?:functional )?alpha-actinin-3\b/i.test(text);
  const directionalTrait = /\b(?:straighter|more hairs|fewer hairs|larger|smaller|thicker|thinner|darker|lighter|poorer tanning|greater freckling)\b[^.!?]{0,90}\b(?:hair|shaft|follicular|skin|pigmentation|trait|density|morphology)\b/i.test(text);
  const anxietyDirection = /\b(?:higher|lower|greater|less|increased|reduced|larger|smaller)\b[^.!?]{0,80}\b(?:anxiety|anxiety response|caffeine-induced anxiety)\b/i.test(text);
  const alcoholIntakeDirection = /\b(?:higher|lower|greater|less|increased|reduced)\b[^.!?]{0,80}\b(?:alcohol consumption|alcohol intake|drinking patterns?)\b/i.test(text);
  const doseDirection = /\b(?:higher|lower|increased|reduced|greater|less)\s+(?:warfarin\s+)?dose(?:\s+(?:requirement|sensitivity))?\b/i.test(text);
  const measuredTraitDirection = /\b(?:QTc? interval|follicular[- ]unit density|25[- ]hydroxyvitamin D|circulating vitamin B12|serum iron|transferrin saturation|hemoglobin|triglycerides|serum triglycerides|serum ascorbate|dabigatran trough(?: concentration)?)\b[^!?]{0,100}\b(?:longer|shorter|higher|lower|increased|decreased|reduced|greater|less|elevated|raised)\b|\b(?:associated with|linked to) (?:straight[- ]hair morphology|higher follicular[- ]unit density|higher melanoma odds|higher type 2 diabetes risk|adult lactase non[- ]persistence|red[- ]hair|fair[- ]skin)\b/i.test(text);
  const warfarinDoseDirection = /\b(?:higher|lower|increased|reduced|greater|less)\s+(?:warfarin\s+)?dose\s+(?:requirement|sensitivity)\b/i.test(text);
  const injuryDirection = /\bprotective against\b[^.!?]{0,100}\b(?:liver injury|chronic liver injury|injury progression)\b/i.test(text);
  const causalVariantDirection = /\bpathogenic variants?\b[^.!?]{0,140}\b(?:cause|causes|caused|leads? to)\b[^.!?]{0,100}\b(?:syndrome|disease|disorder|cancer|dysplasia|polyposis|deficiency|susceptibility)\b/i.test(text);
  const hasOutcomeDirection = comparative || extendedComparative || molecular || directionalTrait || anxietyDirection || alcoholIntakeDirection || doseDirection || measuredTraitDirection || warfarinDoseDirection || injuryDirection || causalVariantDirection;
  const directAssociation = /\b(?:genotype|allele|variant|marker|haplotype)\b[^.!?]{0,120}\b(?:is|was|were)?\s*(?:associated with|linked to|corresponds? to|produces?|causes?|encodes|maps? to)\b[^.!?]{0,120}\b(?:adult lactase non[- ]persistence|non[- ]secretor status|stop variant|red[- ]hair|fair[- ]skin|R620W|MUTYH-associated polyposis|carrier status|response rates?|higher[- ]risk allele|risk allele|lactase persistence|sickling|sickle[- ]cell|HbS|HbC|Fy\\(a\\)|N-associated|M\/N|lower dabigatran trough|reduced sprint|greater caffeine[- ]related sleep sensitivity)\b/i.test(text);
  const categoricalGenotypeOutcome = /\b(?:A\/A|C\/C|G\/G|T\/T|two copies|homozygous)\b[^.!?]{0,80}\b(?:produces?|corresponds? to|removes?|creates?)\b[^.!?]{0,80}\b(?:non[- ]secretor status|adult lactase non[- ]persistence|absence of (?:functional )?alpha-actinin-3|stop variant)\b/i.test(text);
  const structuralMapping = /\b(?:produces?|creates?)\b[^.!?]{0,80}\b(?:protein|receptor) forms? of different lengths\b|\bchanges? (?:the )?(?:receptor )?(?:amino[- ]acid )?sequence\b/i.test(text);
  return hasOutcomeDirection || directAssociation || categoricalGenotypeOutcome || structuralMapping
    || (allowVariantMapping && hasSpecificVariantMapping(text));
}

function hasSpecificVariantMapping(value) {
  const text = String(value || '');
  return /\b(?:encodes|maps to|corresponds to|is one component of|is shared by|occurs in|appears in|distinguishes|changes beta[- ]globin to|associated with|sequence change included in)\b/i.test(text)
    && /\b(?:ABO|MNS|blood[- ]group|blood type|antigen|hemoglobin|HBB|allele|haplotype|FY\*[AB]|Hb[SC]|sickle[- ]cell)\b|\bFy\s*\([ab]\)/i.test(text);
}

function hasExplicitDirectionGap(value) {
  const text = String(value || '');
  return explicitDirectionGapPatterns.some((pattern) => pattern.test(text));
}

/** Check every user-facing clause that makes an effect or risk claim. */
function auditDirectionalClaim(kind, id, field, value, options = {}) {
  const text = String(value || '').trim();
  if (!text) return;
  if (/\bdirection and size of any health effect are not established\b/i.test(text)) {
    addIssue('generic_direction_gap_copy', id, field, text,
      'name the specific measured outcome whose direction is unresolved; avoid a blanket health-effect disclaimer');
  }
  const clauses = text.split(/(?<=[.!?])\s+|\s*;\s*|,\s*(?=(?:affect\w*|impact\w*|alter\w*|influenc\w*|modulat\w*|modif\w*|chang\w*|contribut\w*|associated with|linked to)\b)|\s+and\s+(?=(?:affect\w*|impact\w*|alter\w*|influenc\w*|modulat\w*|modif\w*|chang\w*|contribut\w*|associated with|linked to)\b)/i);
  for (const clause of clauses) {
    if (/^\s*(?:use|treat|include|interpret|review|compare|discuss|confirm|check|ask|keep|seek|record|track|follow|consider|do not|never)\b/i.test(clause)) continue;
    if (/^\s*(?:the )?(?:relationship|association|effect) is modified by\b/i.test(clause)) continue;
    if (/\b(?:medication|treatment|prescribing|dose|therapy|clinical|health|care|management) changes?\b/i.test(clause)
      || /\b(?:result|finding|report) (?:could|would|may) affect a (?:health|clinical|care|treatment) decision\b/i.test(clause)) continue;
    if (/\b(?:not evaluated|not scored|not matchable)\b/i.test(clause)) continue;
    const vagueEffectClaim = vagueBiologicalEffectVerb.test(clause);
    const directionalClaim = /\b(?:associated with|linked to|affect\w*|impact\w*|alter\w*|influenc\w*|modulat\w*|modif\w*|chang\w*|contribut\w* to|increas\w*|decreas\w*|reduc\w*|rais\w*|lower\w*|higher|lower|faster|slower|greater|less|encodes?|produces?|susceptibility to|predisposition to|risk of|risk for|risk factor for|activity (?:increase|decrease)|function (?:increase|decrease)|(?:whether|how|if)[^.!?]{0,80}change\w*)\b/i.test(clause);
    // A vague effect verb is itself enough to require a directional endpoint
    // or explicit uncertainty. Do not let an incomplete biomedical-target
    // list exempt copy such as "may affect thermogenesis" or "associated with
    // behavioral differences".
    if (!directionalClaim && !vagueEffectClaim) continue;
    if (!directionalTarget.test(clause) && !vagueEffectClaim) continue;
    if (hasExplicitDirectionGap(clause)) continue;
    if (claimNegation.test(clause)) continue;
    if (hasDirectionalEffect(clause, options)
      || (options.allowVariantMapping !== false && hasSpecificVariantMapping(clause))) continue;
    addIssue(kind, id, field, clause, 'state the measured effect direction or explicitly say that the direction is unresolved');
  }
}

function normalizedLabel(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolvedForwardEffectAllele(marker) {
  const effect = String(marker.effect_allele || '').toUpperCase();
  const plus = Array.isArray(marker.expected_plus_alleles)
    ? marker.expected_plus_alleles.map((allele) => String(allele).toUpperCase())
    : [];
  const complement = { A: 'T', T: 'A', C: 'G', G: 'C' }[effect];
  const isForward = plus.includes(effect);
  const complementIsForward = Boolean(complement && plus.includes(complement));
  if (isForward === complementIsForward) return null;
  return isForward ? effect : complement;
}

function isAlleleLevel(marker) {
  return /^rs\d+$/i.test(String(marker.rsid || ''))
    && Boolean(marker.effect_allele)
    && !(String(marker.variant_type || '').toLowerCase() === 'indel' && /not evaluated by the app/i.test(String(marker.interpretation || '')))
    && !nonAlleleTypes.has(String(marker.variant_type || '').toLowerCase());
}

function addIssue(kind, id, field, text, extra = '') {
  issues.push({
    kind,
    id,
    field,
    extra,
    text: String(text || '').replace(/\s+/g, ' ').slice(0, 260),
  });
}

function auditMarker(fileName, marker) {
  counts.assertions += 1;
  const alleleLevel = isAlleleLevel(marker);
  if (alleleLevel) counts.alleleLevel += 1;
  else counts.nonAllele += 1;

  const id = fileName + ':' + marker.rsid;
  const interpretation = String(marker.interpretation || '');
  const impact = String(marker.impact || '');
  const assertionCopy = interpretation.trim();
  const effectDirection = String(marker.effect_direction || 'unknown');
  const variantType = String(marker.variant_type || '').toLowerCase();
  const reportCopy = marker.report_copy || {};
  const reportFields = Object.entries(reportCopy)
    .filter(([field, value]) => field !== 'direction' && typeof value === 'string' && value.trim())
    .map(([field, value]) => [field, String(value)]);
  const reportText = reportFields.map(([, value]) => value).join(' ');

  auditDirectionalClaim('marker_effect_missing_direction_or_limit', id, 'impact', impact);
  auditDirectionalClaim('marker_effect_missing_direction_or_limit', id, 'interpretation', interpretation);

  // A non-rsID HLA allele, rare variant, or repeat can have a known measured
  // direction. Panel/locus/PRS/route rows are not observed genotypes and must
  // never be labeled as an individual's risk or protection.
  const directionBearingMarker = alleleLevel || directNonRsIdVariantTypes.has(variantType);
  if (!directionBearingMarker && ['risk', 'protective'].includes(effectDirection)) {
    addIssue('unscored_route_claims_personal_direction', id, 'effect_direction', interpretation,
      `${variantType || 'unmatchable entry'} is not a validated individual genotype result; use no_claim until one exists`);
  } else if (directionBearingMarker && ['risk', 'protective'].includes(effectDirection)) {
    if (hasExplicitDirectionGap(assertionCopy) && !hasDirectionalEffect(assertionCopy)) {
      addIssue('risk_direction_conflict', id, 'effect_direction', interpretation, effectDirection);
    } else if (!hasDirectionalEffect(assertionCopy) && !hasExplicitDirectionGap(assertionCopy)) {
      addIssue('risk_direction', id, 'interpretation', interpretation, effectDirection);
    }
  } else if (alleleLevel && claimLanguage.test(assertionCopy)
    && !hasDirectionalEffect(assertionCopy)
    && !hasExplicitDirectionGap(assertionCopy)
    && !hasSpecificVariantMapping(assertionCopy)) {
    addIssue('missing_direction_or_limit', id, 'impact/interpretation', assertionCopy, effectDirection);
  }

  if (alleleLevel && vagueEffectVerb.test(impact)
    && !hasDirectionalEffect(impact)
    && !hasExplicitDirectionGap(impact)) {
    addIssue('impact_missing_direction_or_limit', id, 'impact', impact, effectDirection);
  }

  // These fields are also visible in the report, exports, or Chat handoff.
  // Keep their copy aligned with the direction rules applied to interpretation.
  if (alleleLevel && /\b(?:higher|lower|increas\w*|decreas\w*|reduc\w*|rais\w*|faster|slower|risk|susceptib\w*|protective|impaired|normal activity|loss[- ]of[- ]function|gain[- ]of[- ]function)\b/i.test(String(marker.variant_name || ''))) {
    counts.auxiliaryMarkerCopyFields += 1;
    auditDirectionalClaim('marker_variant_name_direction', id, 'variant_name', marker.variant_name);
  }
  // Limitations may mention an effect without stating its direction. Check
  // only direct, positive effect verbs here; generic clinical caveats and
  // follow-up lists are not effect claims.
  if (marker.raw_dna_limitation
    && /\b(?:may|can|does|do|will|might)\s+(?:affect|impact|alter|influence|modify|change)\b/i.test(marker.raw_dna_limitation)
    && /\b(?:gene|variant|allele|marker|SNP|genotype|haplotype|DNA|CYP\w+|DPYD|NAT2|HFE|MC4R|MTHFR|ESR1|AR|BDNF|FKBP5)\b/i.test(marker.raw_dna_limitation)) {
    counts.auxiliaryMarkerCopyFields += 1;
    auditDirectionalClaim('marker_limitation_missing_direction_or_limit', id, 'raw_dna_limitation', marker.raw_dna_limitation);
  }
  for (const [field, value] of reportFields) {
    auditDirectionalClaim('report_copy_missing_direction_or_limit', id, `report_copy.${field}`, value);
  }

  const effectText = [impact, interpretation, reportText].filter(Boolean).join(' ');
  if (alleleLevel && (numericEffectClaim.test(effectText) || namedEffectEstimate.test(effectText))
    && !Array.isArray(marker.effect_evidence)) {
    addIssue('unstructured_effect_size', id, 'effect_evidence', effectText, 'quantified claim has no structured effect_evidence');
  }

  if (marker.report_copy) {
    counts.reportCopies += 1;
    if (!reportDirections.has(String(reportCopy.direction || ''))) {
      addIssue('report_copy_direction', id, 'report_copy.direction', reportText, String(reportCopy.direction || 'missing'));
    } else if (['risk', 'protective'].includes(String(reportCopy.direction))
      && !hasDirectionalEffect(reportText)) {
      addIssue('report_copy_direction', id, 'report_copy', reportText, String(reportCopy.direction));
    } else if (claimLanguage.test(reportText)
      && !hasDirectionalEffect(reportText)
      && !hasExplicitDirectionGap(reportText)) {
      addIssue('report_copy_missing_direction_or_limit', id, 'report_copy', reportText, String(reportCopy.direction));
    }
  }

  // Multi-marker and diplotype copy is a separate personal evidence surface:
  // state the observed population direction and keep study estimates from
  // reading like an individual's absolute risk.
  for (const model of marker.genetic_models || []) {
    for (const association of model.associations || []) {
      counts.combinationCopyFields += 1;
      const summary = String(association.summary || '');
      const direction = String(association.direction || '');
      const field = `genetic_models.${model.id}.${association.id}.summary`;
      auditDirectionalClaim('combination_model_missing_direction_or_limit', `${id}:${model.id}`, field, summary, { allowVariantMapping: false });
      if ((direction.startsWith('higher') || direction.startsWith('lower'))
        && !hasDirectionalEffect(summary, { allowVariantMapping: false })) {
        addIssue('combination_model_direction_conflict', `${id}:${model.id}`, field, summary, direction);
      }
      if (direction && /(?:unresolved|context|mixed|unknown)/i.test(direction) && !hasExplicitDirectionGap(summary)) {
        addIssue('combination_model_unresolved_direction', `${id}:${model.id}`, field, summary, direction);
      }
      if (model.reportability === 'reportable_population_association'
        && !/\b(?:not|no|does not|cannot)\b[^.!?]{0,120}\b(?:personal|individual|absolute[- ]risk|probability|diagnos\w*|prediction)\b/i.test(summary)) {
        addIssue('combination_model_personal_risk_boundary', `${id}:${model.id}`, field, summary,
          'state that a population estimate is not an individual probability or diagnosis');
      }
      const modelEvidence = association.effect_evidence;
      if ((numericEffectClaim.test(summary) || namedEffectEstimate.test(summary)) && !Array.isArray(modelEvidence)) {
        addIssue('combination_model_unstructured_effect_size', `${id}:${model.id}`, field, summary,
          'quantified combined effect requires structured effect_evidence');
      }
    }
  }
}

for (const entry of manifest.packs || []) {
  const fileName = typeof entry === 'string' ? entry : (entry.file || (entry.id + '.json'));
  if (!fileName || fileName === 'research_found.json' || fileName === 'discovery_catalog.json') continue;
  const resource = readJson(path.join(resourceDir, fileName));
  for (const marker of resource.markers || []) auditMarker(fileName, marker);
}

const translations = readJson(path.join(resourceDir, 'layperson_translations.json'));

// The report prints a headline and a direction sentence from different fields. Fail when the
// direction read from the interpretation contradicts the marker's own name, impact, or headline
// (for example "enzyme may work faster" above "works more slowly").
const saysIncreasedFunction = /\b(?:increased|gain[- ]of)[- ]function\b|\bfaster\b/i;
const saysReducedFunction = /\b(?:no|reduced|decreased|loss[- ]of)[- ]function\b|\b(?:slower|more slowly|weaker|less well)\b/i;
const translationByRsid = new Map((translations.translations || [])
  .map((item) => [String(item.rsid || '').trim().toLowerCase(), item]));
function auditFunctionDirectionAgreement(fileName, marker) {
  const direction = statedFunctionDirection(String(marker.interpretation || ''), marker.variant_type);
  if (direction !== 'reduced' && direction !== 'increased') return;
  counts.functionDirections += 1;
  const headline = marker.report_copy?.plain_title
    || translationByRsid.get(String(marker.rsid || '').trim().toLowerCase())?.plainTitle;
  for (const [field, value] of [['variant_name', marker.variant_name], ['impact', marker.impact], ['headline', headline]]) {
    const text = String(value || '');
    const increased = saysIncreasedFunction.test(text);
    const reduced = saysReducedFunction.test(text);
    if (increased === reduced) continue;
    if ((direction === 'reduced') === increased) {
      addIssue('function_direction_contradiction', fileName + ':' + marker.rsid, field, text,
        `the interpretation reads as ${direction} function`);
    }
  }
}

const markersByRsid = new Map();
for (const entry of manifest.packs || []) {
  const fileName = typeof entry === 'string' ? entry : (entry.file || (entry.id + '.json'));
  if (!fileName || fileName === 'research_found.json' || fileName === 'discovery_catalog.json') continue;
  for (const marker of readJson(path.join(resourceDir, fileName)).markers || []) {
    auditFunctionDirectionAgreement(fileName, marker);
    const key = String(marker.rsid || '').trim().toLowerCase();
    if (!key) continue;
    const matches = markersByRsid.get(key) || [];
    matches.push({ fileName, marker });
    markersByRsid.set(key, matches);
  }
}
for (const item of translations.translations || []) {
  const translationFields = ['simpleImpact', 'simpleMeaning', 'plainTitle', 'signal', 'whyItMatters'];
  const text = translationFields.map((field) => item[field]).filter(Boolean).join(' ');
  const meaning = String(item.simpleMeaning || '');
  const signal = String(item.signal || '');
  const rsidMatches = markersByRsid.get(String(item.rsid || '').trim().toLowerCase()) || [];
  if (['risk', 'protective'].includes(String(item.direction || ''))
    && rsidMatches.some(({ marker }) => String(marker.effect_direction || '') !== String(item.direction))) {
    addIssue('translation_direction_scope_conflict', 'layperson_translations.json:' + item.rsid, 'direction', text,
      rsidMatches.filter(({ marker }) => String(marker.effect_direction || '') !== String(item.direction))
        .map(({ fileName, marker }) => `${fileName}:${marker.effect_direction}`).join(', '));
  }
  if (['risk', 'protective'].includes(String(item.direction || ''))) {
    if (!hasDirectionalEffect(text)) {
      addIssue('translation_direction', 'layperson_translations.json:' + item.rsid, 'signal/simpleMeaning', text, String(item.direction));
    }
  } else if (claimLanguage.test(text)
    && !hasDirectionalEffect(text)
    && !hasExplicitDirectionGap(text)
    && !hasSpecificVariantMapping(text)) {
    addIssue('translation_missing_direction_or_limit', 'layperson_translations.json:' + item.rsid, 'signal/simpleMeaning', text, String(item.direction || 'missing'));
  }
  if (claimLanguage.test(meaning)
    && !hasDirectionalEffect(meaning)
    && !hasExplicitDirectionGap(meaning)
    && !hasSpecificVariantMapping(meaning)) {
    addIssue('translation_meaning_missing_direction', 'layperson_translations.json:' + item.rsid, 'simpleMeaning', meaning, String(item.direction || 'missing'));
  }
  if (claimLanguage.test(signal)
    && !hasDirectionalEffect(signal)
    && !hasExplicitDirectionGap(signal)
    && !hasSpecificVariantMapping(signal)) {
    addIssue('translation_signal_missing_direction', 'layperson_translations.json:' + item.rsid, 'signal', signal, String(item.direction || 'missing'));
  }
  for (const field of ['simpleImpact', 'plainTitle']) {
    const titleText = String(item[field] || '');
    const titleSignalsEffect = vagueEffectVerb.test(titleText) || /\b(?:context|association|signal|marker|pathway)\b/i.test(titleText);
    if (titleSignalsEffect && !hasDirectionalEffect(titleText) && !hasExplicitDirectionGap(titleText)) {
      addIssue('translation_title_missing_direction', 'layperson_translations.json:' + item.rsid, field, titleText, String(item.direction || 'missing'));
    }
  }
  const translationEffectText = [item.simpleImpact, item.simpleMeaning, item.plainTitle, item.signal, item.whyItMatters].filter(Boolean).join(' ');
  if ((numericEffectClaim.test(translationEffectText) || namedEffectEstimate.test(translationEffectText))
    && !rsidMatches.some(({ marker }) => Array.isArray(marker.effect_evidence))) {
    addIssue('translation_unstructured_effect_size', 'layperson_translations.json:' + item.rsid, 'effect_evidence', text, 'quantified claim has no structured marker effect_evidence');
  }
  for (const field of translationFields) {
    auditDirectionalClaim('translation_field_missing_direction_or_limit', 'layperson_translations.json:' + item.rsid,
      field, item[field]);
  }
}

const cyp2c19StarAlleles = new Map([
  ['rs72558186', '*7'],
  ['rs72552267', '*6'],
]);
for (const [rsid, starAllele] of cyp2c19StarAlleles) {
  const translation = (translations.translations || []).find((item) => item.rsid === rsid);
  const matches = markersByRsid.get(rsid) || [];
  const translationText = translation
    ? [translation.plainTitle, translation.simpleImpact, translation.simpleMeaning, translation.signal].filter(Boolean).join(' ')
    : '';
  if (!translation || !translationText.includes(starAllele)
    || !matches.some(({ marker, fileName }) => fileName === 'pgx.json' && String(marker.interpretation || '').includes(starAllele))) {
    addIssue('cyp2c19_star_allele_mapping', 'layperson_translations.json:' + rsid, 'star-allele', translationText,
      `expected ${starAllele} to agree with pgx.json`);
  }
}

function canonicalJson(value) {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalJson(value[key])]));
  }
  return value;
}

const mirrorFiles = new Set(['manifest.json', 'layperson_translations.json', 'discovery_catalog.json']);
for (const entry of manifest.packs || []) {
  const fileName = typeof entry === 'string' ? entry : (entry.file || (entry.id + '.json'));
  if (fileName && fileName !== 'research_found.json' && fileName !== 'discovery_catalog.json') mirrorFiles.add(fileName);
}
for (const fileName of mirrorFiles) {
  const sourcePath = path.join(resourceDir, fileName);
  const mirrorPath = path.join(mirrorDir, fileName);
  if (!fs.existsSync(sourcePath) || !fs.existsSync(mirrorPath)) {
    addIssue('pack_mirror_missing', fileName, 'runtime-mirror', '', fs.existsSync(sourcePath) ? 'missing from runtime mirror' : 'missing from source packs');
    continue;
  }
  if (JSON.stringify(canonicalJson(readJson(sourcePath))) !== JSON.stringify(canonicalJson(readJson(mirrorPath)))) {
    addIssue('pack_mirror_drift', fileName, 'runtime-mirror', '', 'source and runtime pack contents differ');
  }
}

const discoveryCatalog = readJson(path.join(resourceDir, 'discovery_catalog.json'));
const discoveryNoAlleleDisclosure = /\b(?:no (?:verified )?(?:study )?effect allele|no verified nucleotide effect allele|no confirmed disease[- ]risk allele|no catalog risk allele|no disease[- ]risk allele is established|effect allele is not specified|does not specify (?:a )?(?:study )?effect allele|does not provide (?:a )?(?:strand[- ]verified )?(?:study )?(?:effect )?allele)\b/i;
const discoveryNonBaseDisclosure = /\b(?:non[- ]base allele|not a single[- ]base (?:effect )?allele|requires? (?:a )?(?:variant|haplotype|repeat)[- ]aware (?:call|test|assay)|not a single[- ]base (?:SNP )?match|not a direct single[- ]base (?:DNA )?(?:match|genotype result)|not a verified single[- ]base genotype result)\b/i;
for (const row of discoveryCatalog.markers || []) {
  counts.discoveryRows += 1;
  const text = [row.impact, row.description].filter(Boolean).join(' ');
  const id = 'discovery_catalog.json:' + (row.rsid || row.gene || counts.discoveryRows);
  // A row-level uncertainty sentence cannot excuse a later vague positive
  // claim. Audit every sentence in the discovery copy independently, just as
  // the curated marker and translation surfaces are audited.
  auditDirectionalClaim('discovery_copy_missing_direction_or_limit', id, 'impact/description', text,
    { allowVariantMapping: false });
  const rsid = String(row.rsid || '').trim();
  const studyAllele = String(row.risk_allele || '').trim();
  if (!String(row.rsid || '').trim() || !String(row.description || '').trim()) {
    addIssue('discovery_row_incomplete', id, 'description', text, 'population row must identify its locus and provide a description');
  }
  if (!/^rs\d+$/i.test(rsid)) {
    counts.discoveryRouteRows += 1;
    continue;
  }
  if (!studyAllele) {
    counts.discoveryNoEffectAllele += 1;
    if (!discoveryNoAlleleDisclosure.test(text)) {
      addIssue('discovery_row_unaligned', id, 'impact/description', text,
        'state that no study effect allele is supplied and the row cannot be aligned to a personal genotype');
    }
    continue;
  }
  if (!/^[ACGT]$/i.test(studyAllele)) {
    counts.discoveryNonBaseAlleles += 1;
    if (!discoveryNonBaseDisclosure.test(text)) {
      addIssue('discovery_row_nonbase_allele', id, 'impact/description', text,
        'state that this non-base label is not a direct single-base DNA match');
    }
    continue;
  }
  counts.discoveryBaseAlleles += 1;
  const categoryFile = String(row.category || '') + '.json';
  const sameNamedMarker = (markersByRsid.get(rsid) || []).find(({ fileName, marker }) =>
    fileName === categoryFile
    && normalizedLabel(marker.variant_name) !== ''
    && normalizedLabel(marker.variant_name) === normalizedLabel(row.name));
  if (sameNamedMarker && ['risk', 'protective'].includes(sameNamedMarker.marker.effect_direction)) {
    const forwardEffect = resolvedForwardEffectAllele(sameNamedMarker.marker);
    const studyAlleleComplement = { A: 'T', T: 'A', C: 'G', G: 'C' }[studyAllele.toUpperCase()];
    if (forwardEffect && studyAllele.toUpperCase() !== forwardEffect
      && studyAlleleComplement !== forwardEffect) {
      addIssue('discovery_marker_allele_conflict', id, 'risk_allele', text,
        `same-named curated ${categoryFile} marker uses forward ${sameNamedMarker.marker.effect_direction} allele ${forwardEffect}`);
    }
  }
  if (sameNamedMarker
    && ['risk', 'protective'].includes(sameNamedMarker.marker.effect_direction)
    && hasDirectionalEffect(sameNamedMarker.marker.interpretation, { allowVariantMapping: false })
    && hasExplicitDirectionGap(text)
    && !hasDirectionalEffect(text, { allowVariantMapping: false })) {
    addIssue('discovery_marker_direction_conflict', id, 'impact/description', text,
      `same-named curated ${categoryFile} marker states a supported direction`);
  }
  if (!hasDirectionalEffect(text, { allowVariantMapping: false }) && !hasExplicitDirectionGap(text)) {
    addIssue('discovery_row_direction', id, 'impact/description', text,
      'state the measured direction for the listed allele or explicitly say direction is unresolved');
  }
}

const genericCopyGuardrail = /\b(?:not (?:a |an )?(?:personal|individual|positive|diagnostic)|does not (?:establish|diagnose|predict|estimate|show|measure|say|provide|identify)|cannot (?:establish|diagnose|predict|estimate|determine|identify)|no (?:personal|individual|allele[- ]specific|higher or lower|copy-number|marker-specific) [^.!?]{0,40}direction|direction (?:is )?(?:unresolved|not established)|not a result|not a diagnosis|not a risk estimate|not a prediction|not an individual|no marker-specific direction)\b/i;
for (const item of translations.translation_groups || []) {
  const text = [item.signal, item.simpleMeaning, item.whyItMatters].filter(Boolean).join(' ');
  if (!genericCopyGuardrail.test(text)) {
    addIssue('translation_group_guardrail', 'layperson_translations.json:' + item.id, 'signal/simpleMeaning', text);
  }
  auditDirectionalClaim('translation_group_missing_direction_or_limit', 'layperson_translations.json:' + item.id,
    'group-copy', text);
}

for (const item of translations.identifier_templates || []) {
  const text = [item.signal, item.simpleMeaning, item.whyItMatters].filter(Boolean).join(' ');
  if (!genericCopyGuardrail.test(text)) {
    addIssue('identifier_template_guardrail', 'layperson_translations.json:' + item.id, 'signal/simpleMeaning', text);
  }
  for (const field of ['simpleMeaning', 'signal']) {
    if (!String(item[field] || '').includes('{name}')) {
      addIssue('identifier_template_placeholder', 'layperson_translations.json:' + item.id, field, String(item[field] || ''), 'must include {name}');
    }
  }
  auditDirectionalClaim('identifier_template_missing_direction_or_limit', 'layperson_translations.json:' + item.id,
    'template-copy', text);
}

// Copy surfaced alongside matched findings must carry an endpoint-specific
// direction or state exactly what the attached marker does not establish.
const actionability = readJson(path.join(resourceDir, 'actionability_guidance.json'));
const vagueGeneticEffect = /\b(?:affects?|affected|affecting|impacts?|impacted|impacting|alters?|altered|altering|influences?|influenced|influencing|modulates?|modulated|modulating|modifies|modified|modifying|contributes? to|associated with|linked to|links?\b[^.!?]{0,100}\bwith\b|linking\b[^.!?]{0,100}\bwith\b)\b/i;
for (const rule of actionability.rules || []) {
  const linked = Boolean((rule.marker_ids || []).length || (rule.genes || []).length);
  if (!linked) continue;
  const id = 'actionability_guidance.json:' + rule.id;
  const fields = [
    ['notes', rule.notes],
    ...((rule.medication_context || []).map((text, index) => [`medication_context[${index}]`, text])),
  ];
  for (const [field, value] of fields) {
    const text = String(value || '');
    if (!text) continue;
    const claimSentences = text.split(/(?<=[.!?])\s+/).filter((sentence) =>
      vagueGeneticEffect.test(sentence)
      && /\b(?:gene|genetic|DNA|allele|variant|marker|SNP|genotype|haplotype|metabolizer)\b/i.test(sentence),
    ).filter((sentence) => !/\b(?:affect|alter|change)\b[^.!?]{0,60}\b(?:test interpretation|clinical interpretation|management|treatment|therapy|medication)\b/i.test(sentence));
    if (claimSentences.length === 0) continue;
    // These are clinical-process cautions, not claims about a DNA effect.
    counts.actionabilityCopies += 1;
    if (claimSentences.some((sentence) => !hasDirectionalEffect(sentence, { allowVariantMapping: false }) && !hasExplicitDirectionGap(sentence))) {
      addIssue('actionability_copy_direction', id, field, claimSentences.join(' '),
        'state the supported effect direction for the linked marker or explicitly say the direction is unresolved');
    }
  }
}

// The PGx support resource is surfaced beside marker findings and in clinical
// handoffs. Keep drug-effect statements specific to a complete phenotype and
// make unresolved outcomes explicit; a single SNP cannot inherit a diplotype's
// direction.
const pgxGuidance = readJson(path.join(resourceDir, 'pgx_diplotype_guidance.json'));
const pgxEffectTarget = /\b(?:metabolism|metabolize|metabolized|metabolizes|metabolizing|plasma concentrations?|drug levels?|exposure|clearance|activity|function|side[- ]effect probability|adverse[- ]effect probability|clinical outcome|active drug level)\b/i;
const pgxVagueEffect = /\b(?:affect\w*|impact\w*|alter\w*|influenc\w*|modulat\w*|modif\w*|contribut\w*|associated with|linked to|inform\w*|explain\w*|change\w*|effect is|effect remains)\b/i;
const pgxFields = [
  ['policy.summary', pgxGuidance.policy?.summary],
  ['policy.display_rule', pgxGuidance.policy?.display_rule],
  ...((pgxGuidance.genes || []).flatMap((gene) => [
    [`${gene.id}.limitation`, gene.limitation],
    [`${gene.id}.clinical_next_step`, gene.clinical_next_step],
  ])),
];
for (const [field, value] of pgxFields) {
  const text = String(value || '');
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (!pgxEffectTarget.test(sentence) || !pgxVagueEffect.test(sentence)) continue;
    counts.pgxGuidanceCopies += 1;
    if (!hasDirectionalEffect(sentence, { allowVariantMapping: false }) && !hasExplicitDirectionGap(sentence)) {
      addIssue('pgx_guidance_direction', 'pgx_diplotype_guidance.json', field, sentence,
        'state the drug/phenotype-specific measured direction or explicitly state which direction/outcome is unresolved');
    }
  }
}
if (!/do not predict[^.!?]{0,100}\bindividual\b[^.!?]{0,80}\b(?:response|side[- ]effects?)\b/i.test(String(pgxGuidance.policy?.summary || ''))
  || !/does not check combinations of medicines/i.test(String(pgxGuidance.policy?.summary || ''))) {
  addIssue('pgx_guidance_scope', 'pgx_diplotype_guidance.json', 'policy.summary', String(pgxGuidance.policy?.summary || ''),
    'retain the limits that DNA does not predict an individual medication response and that drug-drug interactions are not checked');
}

const conditionIntegrations = readJson(path.join(resourceDir, 'condition_integrations.json'));
const routeDirectionDisclosure = /(?:each|individual|matched)[^.!?]{0,100}\b(?:marker|variant|finding|row)[^.!?]{0,100}\bdirection\b|\bdirection[^.!?]{0,100}\b(?:each|individual|matched)[^.!?]{0,80}\b(?:marker|variant|finding|row)\b/i;
const routeNoAggregateRisk = /\b(?:does not|do not|cannot|not)\b[^.!?]{0,140}\b(?:combine|aggregate|estimate|calculate|score|predict|diagnose|risk estimate|risk score|disease|condition)\b/i;
for (const condition of conditionIntegrations.conditions || []) {
  const id = 'condition_integrations.json:' + condition.id;
  const text = String(condition.plain_meaning || '');
  if (condition.signal_type === 'research_context') {
    counts.researchRoutes += 1;
    if (!/\b(?:research|population stud(?:y|ies)|GWAS)\b/i.test(text)
      || !/\b(?:do not|does not|cannot)\b[^.!?]{0,160}\b(?:personal|individual|diagnos\w*|predict\w*|score|risk|establish|indicate)\b/i.test(text)) {
      addIssue('research_route_scope', id, 'plain_meaning', text,
        'keep the route labeled as research and state that it is not an individual diagnosis or prediction');
    }
    continue;
  }
  if (condition.signal_type === 'clinically_actionable_variant') {
    counts.clinicalVariantRoutes += 1;
    if (!/clinically confirmed pathogenic/i.test(text)
      || !/increased inherited .*predisposition/i.test(text)
      || !/consumer[- ]array .*cannot confirm/i.test(text)) {
      addIssue('clinical_route_scope', id, 'plain_meaning', text,
        'state the confirmed pathogenic-variant basis, increased inherited predisposition, and consumer-array confirmation limit');
    }
    continue;
  }
  if (condition.signal_type !== 'susceptibility_context') continue;
  counts.conditionRoutes += 1;
  if (!routeDirectionDisclosure.test(text)) {
    addIssue('condition_route_direction', id, 'plain_meaning', text,
      'point to the individual matched finding for its measured direction, or explicitly state that no route-level direction is established');
  }
  if (!routeNoAggregateRisk.test(text)) {
    addIssue('condition_route_scope', id, 'plain_meaning', text,
      'state that this mixed marker route is not a combined personal disease-risk estimate');
  }
}

const hairGuidance = readJson(path.join(resourceDir, 'hair_health_guidance.json'));
for (const context of Object.values(hairGuidance.marker_contexts || {}).flat()) {
  const text = String(context.association_summary || '');
  if (!text) continue;
  counts.hairAssociationCopies += 1;
  if (!hasDirectionalEffect(text, { allowVariantMapping: false }) && !hasExplicitDirectionGap(text)) {
    addIssue('hair_association_direction', 'hair_health_guidance.json:' + context.rsid, 'association_summary', text,
      'state the hair trait direction or explicitly say its direction is unresolved');
  }
}

const allergyCatalog = readJson(path.join(resourceDir, 'allergy_sensitivity_catalog.json'));
for (const context of allergyCatalog.dna_contexts || []) {
  counts.allergyContextCopies += 1;
  const text = String(context.summary || '');
  const linkedDirection = /(?:direction|effect)[^.!?]{0,100}\b(?:variant|marker|finding|allele)\b|\b(?:variant|marker|finding|allele)[^.!?]{0,100}\b(?:direction|effect)\b/i.test(text);
  const personalLimit = /\b(?:does not|do not|cannot|not)\b[^.!?]{0,120}\b(?:show|establish|diagnose|predict|a personal|higher or lower|automatic avoid)\b/i.test(text);
  if (!linkedDirection || !personalLimit) {
    addIssue('allergy_context_scope', 'allergy_sensitivity_catalog.json:' + context.id, 'summary', text,
      'name the marker-specific direction rule and state that the group does not establish a personal allergy or immune result');
  }
}

for (const route of allergyCatalog.clinical_safety_routes || []) {
  counts.allergySafetyRouteCopies += 1;
  const text = String(route.summary || '');
  const id = 'allergy_sensitivity_catalog.json:' + route.id;
  if (!/\b(?:HLA-[AB]\*\d{2}:\d{2}|CYP2C9)\b/i.test(text)
    || !/\b(?:increased|higher|raises?|elevated)\b[^.!?]{0,100}\b(?:risk|exposure|concentrations?)\b/i.test(text)
    || !/consumer[- ]array[^.!?]{0,100}\b(?:cannot|does not)\b[^.!?]{0,50}\b(?:confirm|establish|clear)\b/i.test(text)) {
    addIssue('allergy_safety_direction', id, 'summary', text,
      'name the drug-specific marker, state whether risk or exposure rises, and state the consumer-array limit');
  }
}

// Sweep remaining authored copy and structured effect-evidence labels across
// every JSON resource. The specialized checks above provide stronger rules
// for marker assertions, translations, discovery, PGx, conditions, hair, and
// allergy routes; this pass closes gaps in secondary fields and support packs.
const copyFieldNames = new Set([
  'impact', 'interpretation', 'variant_name', 'raw_dna_limitation',
  'description', 'summary', 'association_summary', 'simpleImpact', 'simpleMeaning', 'plainTitle',
  'signal', 'whyItMatters', 'reviewAction', 'simple_impact', 'simple_meaning', 'simple_next_step',
  'plain_title', 'review_action', 'evidence_label', 'reason', 'purpose', 'notes', 'text', 'disclaimer',
  'clinical_route', 'clinical_next_step', 'limitation', 'display_rule', 'safety', 'boundary',
  'compare_intro', 'differential_context', 'relevance', 'basis', 'follow_up', 'measure', 'phenotype',
  'comparison', 'contrast', 'estimate_qualifier', 'limitations', 'synthesis', 'critique', 'validation',
  'ai_review_instructions',
]);
const nonCopyResources = new Set([
  'clinvar_frequency_guard.json', 'source_registry.json', 'runtime_validation_summary.json',
  'manifest.json', 'discovery_catalog.json', 'layperson_translations.json', 'bpd_symptom_context.json',
]);
const separatelyAuditedMarkerFields = new Set([
  'impact', 'interpretation', 'variant_name', 'raw_dna_limitation', 'report_copy',
]);
const curatedPackFiles = new Set((manifest.packs || []).map((entry) =>
  typeof entry === 'string' ? entry : (entry.file || `${entry.id}.json`),
));
function scanAdditionalCopy(value, fileName, jsonPath = '$', parentKey = '') {
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanAdditionalCopy(item, fileName, `${jsonPath}[${index}]`, parentKey));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      scanAdditionalCopy(child, fileName, `${jsonPath}.${key}`, key);
    }
    return;
  }
  if (typeof value !== 'string' || !copyFieldNames.has(parentKey)) return;
  // Source notes and care instructions are not positive genetic-effect claims.
  if (/\.sources\[\d+\]/.test(jsonPath)) return;
  if (separatelyAuditedMarkerFields.has(parentKey) && curatedPackFiles.has(fileName)) return;
  if (!/\b(?:DNA|genetic|gene|variant|allele|marker|SNP|genotype|haplotype|locus|GWAS|population study|this result|this finding|matched finding|the result|the finding|research association)\b/i.test(value)) return;
  counts.additionalCopyStrings += 1;
  auditDirectionalClaim('additional_pack_copy_missing_direction_or_limit', `${fileName}:${jsonPath}`, parentKey, value);
}
for (const fileName of fs.readdirSync(resourceDir).filter((name) => name.endsWith('.json') && !nonCopyResources.has(name))) {
  scanAdditionalCopy(readJson(path.join(resourceDir, fileName)), fileName);
}

const discoveryDisclaimerPresent = /Population study associations only\.[\s\S]{0,180}not aligned to this profile.s calls and do not estimate personal risk/i.test(reportCard);
if (!discoveryDisclaimerPresent) {
  addIssue('discovery_scope', 'VariantCard.svelte', 'gwas-disclaimer', 'The personal report must label catalog results as population research and not a personal risk estimate.');
}

const byKind = new Map();
for (const issue of issues) byKind.set(issue.kind, (byKind.get(issue.kind) || 0) + 1);
console.log('Checked ' + counts.assertions + ' assertions across all curated packs (' + counts.alleleLevel
  + ' allele-level and ' + counts.nonAllele + ' panel/context/other), ' + counts.reportCopies
  + ' marker-specific Simple copies, ' + (translations.translations || []).length
  + ' per-rsID translations, ' + (translations.translation_groups || []).length
  + ' shared groups, and ' + (translations.identifier_templates || []).length + ' route templates.');
console.log('Discovery catalog: ' + counts.discoveryRows
  + ' rows (' + counts.discoveryBaseAlleles + ' single-base allele rows, ' + counts.discoveryNonBaseAlleles
  + ' non-base labels, ' + counts.discoveryNoEffectAllele + ' without a study allele, and '
  + counts.discoveryRouteRows + ' panel/route identifiers); report disclaimer '
  + (discoveryDisclaimerPresent ? 'present' : 'missing') + '.');
console.log('Additional surfaced copy: ' + counts.actionabilityCopies + ' marker-linked actionability notes, '
  + counts.pgxGuidanceCopies + ' PGx phenotype-effect statements, '
  + counts.conditionRoutes + ' mixed susceptibility routes, ' + counts.clinicalVariantRoutes
  + ' confirmed-variant routes, ' + counts.researchRoutes + ' research-only condition routes, '
  + counts.hairAssociationCopies + ' hair association summaries, ' + counts.allergyContextCopies
  + ' allergy DNA contexts, and ' + counts.allergySafetyRouteCopies + ' allergy medication-safety routes.');
console.log('Additional copy-field sweep: ' + counts.additionalCopyStrings + ' strings across marker and support resources; primary marker fields, translations, and discovery have dedicated checks.');
console.log('Combined-marker associations: ' + counts.combinationCopyFields + ' multi-marker or diplotype outcomes checked for direction and population-risk boundaries.');
console.log('Function directions: ' + counts.functionDirections + ' markers checked against their name, impact, and headline.');
console.log('Issues: ' + ([...byKind].map(([kind, count]) => kind + '=' + count).join(', ') || 'none'));
const maxPrinted = process.argv.includes('--all') ? issues.length : Math.min(100, issues.length);
for (const issue of issues.slice(0, maxPrinted)) {
  console.log(issue.kind + '\t' + issue.id + '\t' + issue.field + '\t' + issue.extra + '\t' + issue.text);
}
if (maxPrinted < issues.length) console.log('... ' + (issues.length - maxPrinted) + ' additional issues; rerun with --all to list them.');
if (issues.length) process.exitCode = 1;
