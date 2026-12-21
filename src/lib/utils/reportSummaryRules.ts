// ./src/lib/utils/reportSummaryRules.ts
/*
Module Docstring:
The fixed, documented rules behind "Your summary" (see reportSummary.ts and reportSummary.types.ts).
Everything that decides rank, who a concern is for, which food picks show and which lens appears lives here
as data, so a reviewer can read the policy in one place and a test can pin it. No AI model decides anything.

THE RANKING POLICY, in plain words (RANKING_RULES_PLAIN repeats it for tests and AGENTS.md):
1. Only some results count as a concern. A result needs at least moderate evidence (tier A or B), a risk
   direction and a stated direction (not "cannot say which way it points"). Trait-only results never count,
   chosen by field: a blood-group topic, a trait-only interpretation class, or no risk direction (so a
   blood-group antigen, a performance trait or "no ability prediction" stays in Review first and the full
   Report). A genuinely clinical result (clinically actionable variant, carrier possibility or confirmed
   clinical state) needs the evidence but not a stated direction. A result whose only title is a group
   label ("see the exact result") says nothing a reader can use, so it stays in the full Report. Nothing is
   padded in. The ranking reads every reviewable finding, not just the engine's top nine.
2. Order by kind: confirm-first, then personal-risk, then habit. Confirm-first is only for genuinely
   clinical results. A marker the pack flags "needs confirmation" without a clinical class is not clinical:
   it is hidden when it is a behaviour, trait or addiction-style result (a nicotine-dependence marker), a
   blood-group result, a result with no risk direction or a lifestyle-topic result. It is shown as a personal
   risk, with a plain "needs confirming" line, only when it is tier A or B, has a risk direction and a stated
   direction, sits in a non-lifestyle topic and its own title or condition label names a health condition
   (see isConditionRisk in reportSummary.ts and CONDITION_WORDS / BEHAVIOUR_TRAIT_WORDS below).
3. Inside a kind: signal size first (the pack's own severity class: high_risk is larger, moderate_risk is
   moderate, anything else smaller; a merged concern takes its largest), then stronger evidence (strong,
   moderate, early), then more independent markers, then the concern id, so the same report always gives
   the same order whatever order the input arrives in. A strong, many-marker, smaller-signal concern
   therefore never outranks a larger-signal one of the same kind. The size only orders concerns that already
   passed the evidence gate in rule 1, so a weak result never enters because it is "large".
4. A medicine or pharmacogenomic result is never a personal risk and never takes a ranked slot. It is kind
   "medicine" only when the finding is pharmacogenomic (a pharmacogenomics topic), sits in one of the
   engine's NAMED medicine groups (warfarin, statin and so on), or has a dose or sensitivity direction
   together with a named drug. The engine's fallback group `clinical-medication:<gene>` and its "Medication
   safety check" reason do NOT make a medicine, because they also tag non-drug results that merely mention
   an allele. Medicine results go to a separate list (`medicine_notes`, at most three). A named high-stakes
   medicine (warfarin, clopidogrel, a statin, a thiopurine, a fluoropyrimidine, tacrolimus, a drug that can
   cause a severe skin reaction) or a larger signal sorts first, then size, evidence, marker count and id.
   A medicine note says it only matters if you take or are offered the named medicine and points to the
   doctor or pharmacist; with no named medicine it says "a medicine this gene affects", never "this
   medicine". It never gives a dose.
5. A habit never ranks above a personal risk (the kind order guarantees it).
6. Several results for the same condition and direction merge into one concern; one medicine topic is one
   concern.
7. No more than two concerns from one body area, so one area cannot fill all five slots. A skipped concern
   keeps its place unless the one that replaces it is the same kind, at most one signal-size step smaller and
   at most one evidence step weaker ("comparable"); confirm-first is never skipped.
8. At most five ranked concerns are shown. The rest are counted in `more_concerns_count` and stay in the
   Report. Fewer than five qualify means fewer are shown.
9. Every concern is a probable or potential tendency worth reviewing with a clinician, so `needs_clinician`
   is true for all of them; the narrative says so once and the cards stay short.
10. Typical-person gate, effect-size floor and burden order (SELECTION_RULES, below). They only decide which
   of the already qualifying personal-risk and habit cards may fill one of the five slots, and the order of
   personal-risk cards of the same size; they never decide whether a result exists and never change a
   tier, `impact` or flag. A merged concern is built from the findings that pass, so a typical or small-effect
   marker lends it no marker count or lead; a concern none of whose findings pass goes to "more results" (it is
   still counted and stays in the full report). A clinically flagged, confirm-first, curator-`large` or high-risk card is never gated.
   A marker with no frequency or no comparable curated odds ratio is "unknown" and is never gated by it.
   Rule 10b: inside one kind and one size, a card that names only a body area and says which way it points
   depends on the exact result (VAGUE_SUBJECT_ORDER) comes after the cards that name a condition or claim.
   The order is ONLY an order: no number from it (and none from allele counts times an odds ratio) is ever shown,
   and it is not a risk estimate or a score.

Stated refinements of the starting policy: (a) merging in rule 6, which lets "number of independent
markers" count the real evidence behind one condition; (b) the diversification substitution test in rule 7,
which keeps a weaker, smaller or lower-kind concern from jumping a stronger one just to spread areas out;
(c) signal size in rule 3 (the lead's decision of 2026-12-19: severity must not lose to marker count).

Presentation only: nothing here changes scoring, tiers, confirmation flags or gates.
*/

import type { FoodBenefitArea } from './foodGuide.types';
import type { AncestryGroup, SummaryConcern, SummaryConcernKind, SummaryConfidence, SummaryLens } from './reportSummary.types';

export const SUMMARY_LIMITS = {
  /** Concerns shown. */
  maxConcerns: 5,
  /** Concerns from one body area (see rule 7). */
  maxPerArea: 2,
  maxEat: 6,
  maxLimit: 5,
  /** Foods listed on one pick. */
  maxFoodsPerPick: 6,
  /** Themes a lens points to. */
  maxLensThemes: 6,
  /** Food themes that must match a lens before it shows. */
  minLensThemes: 2,
  /** Longest concern headline, in characters. */
  maxHeadlineChars: 90,
  /** Medicine results kept apart from the ranked list. */
  maxMedicineNotes: 3,
} as const;

/** Lower comes first. */
export const KIND_RANK: Readonly<Record<SummaryConcernKind, number>> = {
  'confirm-first': 0,
  'personal-risk': 1,
  medicine: 2,
  habit: 3,
};

/** Higher is stronger. */
export const CONFIDENCE_RANK: Readonly<Record<SummaryConfidence, number>> = {
  strong: 2,
  moderate: 1,
  early: 0,
};

export const CONFIDENCE_WORD: Readonly<Record<SummaryConfidence, string>> = {
  strong: 'strong',
  moderate: 'moderate',
  early: 'early',
};

/** A concern needs at least this confidence unless it is confirm-first. */
export const MIN_QUALIFYING_CONFIDENCE: SummaryConfidence = 'moderate';

export const RANKING_RULES_PLAIN: readonly string[] = [
  'A result counts as a concern only with at least moderate evidence, a risk direction and a stated direction (a clinical result needs no stated direction); trait-only, blood-group and group-label results stay in the full report. A result the pack flags "needs confirming" counts only when it is a condition risk, and then says it needs confirming.',
  'Order by kind: confirm-first (genuinely clinical only), then personal-risk, then habit. Medicine results never take a ranked slot.',
  'Inside a kind: larger signal first (the pack severity class; a clinically flagged result the curator marked as a large effect counts as larger once you carry the copies its own row names), then stronger evidence, then more independent markers, then id.',
  'A medicine result needs a pharmacogenomic topic, a named medicine group or a drug named in its own title, is never a personal risk, goes to its own list of at most three and only matters if you take or are offered that medicine.',
  'A habit never ranks above a personal risk.',
  'Results for the same condition and direction merge into one concern.',
  'At most two concerns per body area; a skipped concern is replaced only by one of the same kind, at most one size step smaller and at most one evidence step weaker; confirm-first is never skipped.',
  'At most five ranked concerns; the rest are counted, never padded in or dropped from the report.',
  'Every concern is a probable or potential tendency and is worth reviewing with a clinician.',
];

export type SignalSize = NonNullable<SummaryConcern['signal_size']>;

/** Higher is larger. */
export const SIGNAL_SIZE_RANK: Readonly<Record<SignalSize, number>> = { larger: 2, moderate: 1, smaller: 0 };

/** The pack's severity class as a plain signal size: high_risk larger, moderate_risk moderate, anything else smaller. */
export function signalSizeOfSeverity(severity: string | undefined | null): SignalSize {
  return severity === 'high_risk' ? 'larger' : severity === 'moderate_risk' ? 'moderate' : 'smaller';
}

/**
 * Clinically flagged results with a curator-confirmed large effect are sized "larger" by COPY COUNT, not by the
 * flag alone (the pack severity of a clinical-confirmation row is `confirmation_required`, which reads as
 * "smaller"). The table lists, for each such row, the fewest effect-allele copies at which the row's own text
 * and checked effect evidence say the clinically relevant state is reached. Each entry was read from the row:
 *   - rs1800562 HFE C282Y: two copies. The row says the iron-overload risk is "primarily when two copies are
 *     present" and "one copy alone does not diagnose"; its only checked odds ratio is two copies versus none.
 *   - rs1799963 F2 prothrombin G20210A: one copy. Checked odds ratios exist for one copy (2.79) and two (6.74).
 *   - rs6025 F5 Factor V Leiden: one copy. Checked odds ratios exist for one copy (4.22) and two (11.45).
 * A flagged-large row that is not listed here is never promoted (it stays at the severity size), so a new
 * `large` row needs a reviewed entry. PTPN22 rs2476601 is flagged large but is not clinically flagged and its
 * estimate is for one disease only, so it is deliberately absent. `reportSummary.packRules.test.ts` checks this
 * table against the shipped packs.
 */
export const LARGER_BY_COPY_COUNT: Readonly<Record<string, { minCopies: 1 | 2 }>> = {
  rs1800562: { minCopies: 2 },
  rs1799963: { minCopies: 1 },
  rs6025: { minCopies: 1 },
};

/** The slice of an evaluated marker the copy-count rule reads. */
export interface LargerByCopyCountMarker {
  rsid?: string | null;
  effect_magnitude?: string | null;
  effect_count?: number | null;
  evidence_tier?: string | null;
  severity_class?: string | null;
  clinical_confirmation_required?: boolean | null;
}

/**
 * True only when ALL hold: the row is clinically flagged (confirmation required), the pack row carries the curator
 * flag `effect_magnitude: "large"`, its evidence tier is A or B, it is in the table above, and the person carries
 * at least the table's number of effect-allele copies. Pure; reads no genotype letters, only the copy count.
 */
export function largerByCopyCount(marker: LargerByCopyCountMarker): boolean {
  const flagged = marker.clinical_confirmation_required === true || marker.severity_class === 'confirmation_required';
  if (!flagged || String(marker.effect_magnitude ?? '').trim().toLowerCase() !== 'large') return false;
  if (!/^[AB]/i.test(String(marker.evidence_tier ?? '').trim())) return false;
  const rule = LARGER_BY_COPY_COUNT[String(marker.rsid ?? '').trim().toLowerCase()];
  const copies = marker.effect_count;
  return Boolean(rule) && typeof copies === 'number' && copies >= rule.minCopies;
}

/** The population groups a person may choose and a pack frequency is stored for. */
export const ANCESTRY_GROUPS: readonly AncestryGroup[] = ['EUR', 'AFR', 'EAS', 'SAS', 'AMR'];

/**
 * Selection thresholds (rule 10). Data, so a reviewer reads them in one place and a test pins them.
 * - typicalPersonMinExcess: a carried marker counts toward a ranked card only when the person's effect-allele copies
 *   exceed what a typical person in their group carries (2 x the allele frequency) by at least this much
 *   (`copies - 2p >= 0.5`). One copy of an allele at 50% frequency is typical; two copies of a 25% allele are not.
 * - minPerAlleleOddsRatio: a marker whose comparable curated per-allele (or additive) odds ratio is below this is a
 *   small effect and does not count toward a ranked card.
 * - commonAlleleFrequency: at or above this frequency (in the person's group) the card says most people carry it.
 * - gatedKinds: the card kinds the gate and the floor apply to. Clinical, confirm-first and large rows never are.
 * Without an ancestry choice the frequency used is the AVERAGE of the groups the row lists, never EUR.
 */
export const SELECTION_RULES = {
  typicalPersonMinExcess: 0.5,
  minPerAlleleOddsRatio: 1.2,
  commonAlleleFrequency: 0.5,
  gatedKinds: ['personal-risk', 'habit'] as readonly SummaryConcernKind[],
} as const;

/**
 * A card whose headline is only a body-area group label ("Heart and blood vessels", no named condition) and whose
 * own wording says which way it points depends on the exact result comes AFTER a card of the same kind and the same
 * size that names a condition or a specific claim. It is never hidden, gated or resized: this is an order only.
 * `kinds` are the card kinds it applies to; clinical, confirm-first and medicine cards are never reordered by it.
 */
export const VAGUE_SUBJECT_ORDER = {
  kinds: ['personal-risk', 'habit'] as readonly SummaryConcernKind[],
  plain: 'A personal-risk or habit card that names only a body area ("heart and blood vessels") and says which way it points depends on the exact result is listed after cards of the same size that name a condition. It is never hidden.',
} as const;

/** Added once to a card's `why` when its lead marker is common in the person's group. Never a probability. */
export const MOST_PEOPLE_CARRY_LINE = 'Most people carry this version.';

/** Added once when the person's group is not European and the lead row's own evidence text names European ancestry only. */
export const EUROPEAN_STUDIES_LINE = 'Most of the studies behind this were in people of European ancestry.';

/** Shown in place of a gene label that holds only catalog noise (LINC and LOC names, RNA genes, pseudogenes). */
export const GENE_POOR_REGION_LABEL = 'a region with no named gene';

/** The selection rules in plain words, for tests and AGENTS.md. */
export const SELECTION_RULES_PLAIN: readonly string[] = [
  'A personal-risk or habit card fills one of the five slots only if, for at least one carried marker on it, the copies you carry are at least half a copy above what a typical person in your group carries (copies minus twice the allele frequency is 0.5 or more). With no ancestry choice the average of the listed groups is used. A marker with no frequency is never held back.',
  'A marker whose comparable curated per-allele odds ratio is below 1.2 does not count toward a ranked card; a marker with no usable curated odds ratio is never held back, and a GWAS Catalog median is never used.',
  'A merged card is built from the markers that pass; a card with none passing goes to more results: it is still counted and stays in the full report. A clinically flagged, confirm-first, curator-large or high-risk card is never held back, and fewer than five cards means fewer are shown.',
  'Personal-risk cards of the same size are ordered by how far the carried copies are above typical times the log of the curated odds ratio; cards with no such figure come after. This is an order only: it is never shown and is not a risk estimate.',
  'When the lead marker is common in your group the card says "Most people carry this version." and when you chose a non-European group and the row\'s own evidence text names European ancestry only, it says most studies were in people of European ancestry.',
];

/** Named medicines where a mismatch can matter a lot. They sort first in the medicine list. */
export const HIGH_STAKES_MEDICINE_KEYS: ReadonlySet<string> = new Set([
  'warfarin', 'clopidogrel', 'statin', 'thiopurine', 'fluoropyrimidine', 'tacrolimus', 'HLA-drug-safety',
]);

/**
 * Telling a condition risk from a behaviour or trait result, for a result the pack flags "needs confirmation"
 * without a clinical class. Read from the finding's own title and condition labels (never from a genotype):
 * a behaviour, trait or addiction-style word anywhere in them hides it (the behaviour is the subject even when
 * a disease is mentioned downstream); otherwise a health-condition word, or a named condition label, shows it.
 */
export const BEHAVIOUR_TRAIT_WORDS = /\b(?:nicotine|smok\w*|tobacco|alcohol\w*|caffeine|cannabis|addict\w*|dependence|cravings?|binge\w*|eating|taste|preference\w*|chronotype|morningness|eveningness|athletic|endurance|sprint|performance|personality|novelty|impuls\w*)\b/i;
export const CONDITION_WORDS = /\b(?:cancer|carcinoma|tumou?rs?|neoplas\w*|leuk(?:a)?emia|lymphoma|melanoma|polyposis|diabet\w*|obes\w*|cholesterol|lipoprotein\w*|triglycerid\w*|atheroscler\w*|coronary|cardio\w*|heart|thrombo\w*|clots?|embol\w*|stroke|infarct\w*|hypertens\w*|blood pressure|anemi\w*|hemochromatosis|iron overload|kidney|renal|liver|gout|arthritis|osteopor\w*|fractur\w*|asthma|eczema|psoria\w*|celiac|crohn\w*|colitis|alzheimer\w*|parkinson\w*|dementia|epilep\w*|migraine|thyroid|lupus|sclerosis|disease|disorder|syndrome|predisposition|myopath\w*|neuropath\w*)\b/i;

/** Lifestyle topics. A risk finding is a habit only when ALL of its topics are in this set. Ids are research taxonomy categories. */
export const HABIT_TOPICS: ReadonlySet<string> = new Set([
  'nutrients',
  'sleep',
  'muscle_performance_recovery',
  'core',
  'longevity_aging_resilience',
  'dental_oral_health',
  'skin_hair_dermatology',
  'hair_health',
]);

/** Topics whose results are traits, never concerns (blood-group antigens). */
export const NON_CONCERN_TOPICS: ReadonlySet<string> = new Set(['blood_groups_transfusion']);

/** Interpretation classes and clinical states that make a result genuinely clinical. */
export const CLINICAL_INTERPRETATION_CLASSES: ReadonlySet<string> = new Set(['clinically_actionable_variant', 'carrier_possibility']);
export const CLINICAL_STATES: ReadonlySet<string> = new Set(['clinically_confirmed', 'carrier_possibility']);

export const MEDICINE_TOPICS: ReadonlySet<string> = new Set(['pharmacogenomics', 'pgx']);

/** Topic ids that belong to one body area, for the two-per-area rule. A topic not listed is its own area. */
export const AREA_BY_TOPIC: Readonly<Record<string, string>> = {
  cardiovascular: 'heart-and-blood',
  hematology: 'heart-and-blood',
  blood_groups_transfusion: 'heart-and-blood',
  bone_density: 'bones-and-muscle',
  connective_tissue: 'bones-and-muscle',
  muscle_performance_recovery: 'bones-and-muscle',
  bone_growth_mineral_density: 'bones-and-muscle',
  neuropsych: 'brain-and-nerves',
  neurological_conditions: 'brain-and-nerves',
  sleep: 'brain-and-nerves',
  pain_migraine_sensory: 'brain-and-nerves',
  autonomic_orthostatic: 'brain-and-nerves',
  thyroid_autoimmune: 'hormones',
  hormones_reproductive: 'hormones',
  immune_autoimmune_general: 'immune',
  allergy_atopy_mast_cell: 'immune',
  infectious_host_response: 'immune',
  dental_oral_health: 'skin-hair-teeth',
  skin_hair_dermatology: 'skin-hair-teeth',
  hair_health: 'skin-hair-teeth',
  cancer_risk: 'cancer',
  cancer_confirmation_only: 'cancer',
  pharmacogenomics: 'medicines',
  pgx: 'medicines',
};

/**
 * Plain words for each topic (research taxonomy and marker-pack topic ids) that can reach a concern, and one
 * concrete next step per body area. `area` is a lower-case plain phrase that reads after "related to" and
 * after a capital letter at the start of a headline; it never carries a pack section label or jargon such as
 * "atopy" or "mast-cell". `next_step` names a test or check the reader can ask about; it never gives a dose.
 * A topic without a `next_step` uses GENERAL_NEXT_STEP. reportSummary.test.ts checks that every taxonomy id
 * and every AREA_BY_TOPIC key has an entry.
 */
export interface TopicPlain {
  area: string;
  next_step?: string;
}

/** The next step when the topic is not known: still concrete, never "compare this signal with ...". */
export const GENERAL_NEXT_STEP = 'Ask your doctor which test or check fits this result.';

export const PLAIN_BY_TOPIC: Readonly<Record<string, TopicPlain>> = {
  bone_density: { area: 'bone strength', next_step: 'Ask your doctor about a bone density scan and a vitamin D blood test.' },
  bone_growth_mineral_density: { area: 'bone growth and strength', next_step: 'Ask your doctor about a bone density scan and a vitamin D blood test.' },
  cancer_risk: { area: 'cancer risk', next_step: 'Ask your doctor about screening that fits your age and family history.' },
  cancer_confirmation_only: { area: 'cancer risk', next_step: 'Ask your doctor about screening that fits your age and family history.' },
  connective_tissue: { area: 'joints and the tissue that holds the body together', next_step: 'If you have joint pain or very loose joints, ask your doctor for an exam.' },
  cardiovascular: { area: 'heart and blood vessels', next_step: 'Ask your doctor to check your cholesterol and blood pressure.' },
  autonomic_orthostatic: { area: 'heart rate and dizziness when you stand up', next_step: 'If you feel faint when you stand up, ask your doctor to check your heart rate and blood pressure.' },
  metabolic: { area: 'blood sugar, insulin, appetite and weight', next_step: 'Ask your doctor about an HbA1c test, which shows your average blood sugar, or a fasting glucose test.' },
  neuropsych: { area: 'mood and brain chemistry', next_step: 'If mood or stress is a concern, talk with your doctor or a mental health professional.' },
  neurological_conditions: { area: 'brain and nerve health', next_step: 'If you notice memory, movement or nerve symptoms, talk with your doctor.' },
  sleep: { area: 'sleep', next_step: 'Keep a simple sleep log for two weeks, and talk with your doctor if your sleep bothers you.' },
  thyroid_autoimmune: { area: 'the thyroid and the immune system', next_step: 'If you have symptoms such as tiredness or weight change, ask your doctor about a thyroid blood test.' },
  nutrients: { area: 'vitamins and minerals', next_step: 'Ask your doctor about a blood test for the vitamin or mineral you are unsure about.' },
  pharmacogenomics: { area: 'how your body handles medicines', next_step: 'Tell your doctor or pharmacist about this result before any medicine decision.' },
  pgx: { area: 'how your body handles medicines', next_step: 'Tell your doctor or pharmacist about this result before any medicine decision.' },
  hormones_reproductive: { area: 'hormones and reproductive health', next_step: 'If you have symptoms, ask your doctor about hormone blood tests.' },
  allergy_atopy_mast_cell: { area: 'allergy and hay fever-type reactions', next_step: 'If symptoms keep coming back, ask about allergy testing arranged by a doctor.' },
  digestive_gut_microbiome: { area: 'digestion and gut health', next_step: 'If you have ongoing digestive symptoms, ask your doctor which tests fit.' },
  kidney_fluid_electrolytes: { area: 'kidneys and the body\'s fluid balance', next_step: 'Ask your doctor about kidney blood and urine tests.' },
  respiratory_airway: { area: 'lungs and breathing', next_step: 'If breathing problems keep coming back, ask your doctor about a lung function test.' },
  immune_autoimmune_general: { area: 'the immune system', next_step: 'If you have symptoms, ask your doctor about blood tests that check the immune system.' },
  pain_migraine_sensory: { area: 'pain and migraine', next_step: 'Keep notes on your symptoms and triggers, and talk with your doctor if pain or migraines bother you.' },
  skin_hair_dermatology: { area: 'skin and hair', next_step: 'Ask your doctor or a skin specialist about any skin or hair concern.' },
  hair_health: { area: 'hair health', next_step: 'Ask your doctor or a skin specialist about any hair or scalp concern.' },
  dental_oral_health: { area: 'teeth and mouth health', next_step: 'See your dentist for a check-up.' },
  muscle_performance_recovery: { area: 'muscles and recovery after exercise', next_step: 'If you have muscle pain that lasts, ask your doctor which tests fit.' },
  longevity_aging_resilience: { area: 'healthy aging', next_step: 'Ask your doctor which routine checks fit your age and family history.' },
  infectious_host_response: { area: 'how your body fights infections', next_step: 'If you get infections often, ask your doctor for a check-up.' },
  congenital_conditions: { area: 'body traits and inherited conditions', next_step: 'If this runs in your family, ask your doctor about genetic counseling.' },
  hematology: { area: 'blood health', next_step: 'Ask your doctor about a complete blood count, which is a routine blood test.' },
  blood_groups_transfusion: { area: 'blood type', next_step: 'If your exact blood type matters for your care, ask for a blood bank test.' },
  core: { area: 'everyday body traits' },
  research_found: { area: 'early research findings' },
};

/** Topics too broad to name an area when a more specific topic is also present. */
export const BROAD_TOPICS: ReadonlySet<string> = new Set(['core', 'research_found', 'congenital_conditions']);

/**
 * Pack section labels and a few jargon words, in plain words, for a topic the table above does not know. The
 * first matching rule is applied to the lower-cased label. Used only as a fallback.
 */
export const AREA_LABEL_TERMS: readonly (readonly [RegExp, string])[] = [
  [/allergy,?\s*atopy\s*(?:&|and)\s*mast[- ]cell/g, 'allergy and hay fever-type reactions'],
  [/\batopy\b/g, 'allergy'],
  [/\bmast[- ]cell\b/g, 'histamine'],
  [/\bhematology\b/g, 'blood health'],
  [/\bmusculoskeletal\b/g, 'muscle and bone'],
  [/\bpharmacogenomics(?:\s*\(pgx\))?/g, 'how your body handles medicines'],
  [/\bmicrobiome\b/g, 'gut bacteria'],
  [/\belectrolytes\b/g, 'body salts'],
  [/\boxygenation\b/g, 'oxygen'],
  [/\bdermatology\b/g, 'skin'],
  [/\bautoimmune\b/g, 'immune'],
  [/\bpmdd\b/g, 'severe premenstrual mood changes'],
  [/\bt2d\b/g, 'type 2 diabetes'],
  [/\blipid transport\b/g, 'cholesterol and fats in the blood'],
  [/\bhypertrophy\b/g, 'muscle growth'],
  [/\bone-carbon methylation\b/g, 'how the body uses vitamins'],
  [/\bneurotransmitter\b/g, 'brain chemical'],
  [/\bresiliency\b/g, 'resilience'],
  [/\bhealthspan\b/g, 'healthy years'],
  [/\bcirc?adian\b/g, 'body clock'],
];

/**
 * An action that only says "compare this with ..." names no test or check, so it is not advice. It is replaced
 * by the area's next step unless it names a concrete measurement.
 */
export const EMPTY_ADVICE_START = /^(?:compare (?:this signal|this|it) with\b|if the question fits you\b|ask your doctor about the related finding\b|look at your symptoms and the related\b)/i;
export const CONCRETE_CHECK_WORDS = /\b(?:cholesterol|glucose|hba1c|a1c|tsh|t4|testosterone|creatinine|egfr|triglycerid\w*|ldl|hdl|apob|lp\(a\)|bone density|spirometry|heart rate|blood pressure|caffeine|sleep|menstrual|eating)\b/i;

export function isEmptyAdvice(action: string): boolean {
  return EMPTY_ADVICE_START.test(action.trim()) && !CONCRETE_CHECK_WORDS.test(action);
}

/** Medicine topics the engine groups on (`priority_group` = `clinical-medication:<key>`), plus a text fallback. */
export interface MedicineTopic {
  key: string;
  pattern: RegExp;
  /** Plain name used in "Only matters if you take or are offered ...". Never a dose. */
  name: string;
  /** Short name for the one-line next step. */
  short: string;
}

export const MEDICINE_NAMES: readonly MedicineTopic[] = [
  { key: 'warfarin', pattern: /warfarin/i, name: 'warfarin (a blood thinner)', short: 'warfarin' },
  { key: 'clopidogrel', pattern: /clopidogrel/i, name: 'clopidogrel (a blood thinner)', short: 'clopidogrel' },
  { key: 'statin', pattern: /statin|SLCO1B1/i, name: 'a statin (a cholesterol medicine)', short: 'a statin' },
  { key: 'thiopurine', pattern: /thiopurine|TPMT|NUDT15/i, name: 'a thiopurine medicine (used for some bowel and immune conditions)', short: 'a thiopurine medicine' },
  { key: 'fluoropyrimidine', pattern: /fluorouracil|capecitabine|fluoropyrimidine|DPYD/i, name: 'a fluoropyrimidine cancer medicine', short: 'a fluoropyrimidine medicine' },
  { key: 'tacrolimus', pattern: /tacrolimus|CYP3A5/i, name: 'tacrolimus (a transplant medicine)', short: 'tacrolimus' },
  { key: 'HLA-drug-safety', pattern: /hypersensitivity|severe skin|HLA[-*]|drug-specific/i, name: 'some medicines that can cause severe skin reactions', short: 'a medicine linked to severe skin reactions' },
];

/**
 * Drug names for a finding whose OWN title or variant name names the medicine, even when its topic is not
 * pharmacogenomics (the cancer pack's TPMT rows are thiopurine safety notes). It is `MEDICINE_NAMES` without the
 * broad `HLA-drug-safety` entry (its words also fit allergy and celiac HLA results), and the thiopurine class also
 * knows its common drug names. Read from `plain_title` and `variant_name` only, never from a gene field or a
 * condition label, and never from a genotype.
 */
export const MEDICINE_OWN_TITLE_NAMES: readonly MedicineTopic[] = MEDICINE_NAMES
  .filter((topic) => topic.key !== 'HLA-drug-safety')
  .map((topic) => (topic.key === 'thiopurine'
    ? { ...topic, pattern: /thiopurine|TPMT|NUDT15|azathioprine|mercaptopurine|thioguanine/i }
    : topic));

/** Direction labels that mean a medicine result even when the topic is not pharmacogenomics. */
/** Medicine group keys the engine names (`priority_group` = `clinical-medication:<key>`). Any other key is a gene fallback. */
export const NAMED_MEDICINE_GROUP_KEYS: ReadonlySet<string> = new Set(MEDICINE_NAMES.map((topic) => topic.key));

/** A result whose only title is a group label tells the reader nothing; it stays in the full Report. */
export const PLACEHOLDER_TITLE_PATTERN = /see the exact result/i;

export const MEDICINE_DIRECTION_PATTERN = /dose requirement|possible sensitivity/i;

/** Plain, fixed copy per kind. Used when a finding has no usable plain fields, and for the safety lines. */
export interface KindCopy {
  headline: string;
  why: string;
  what_to_do: string;
  applies_when?: string;
}

export const KIND_COPY: Readonly<Record<SummaryConcernKind, KindCopy>> = {
  'confirm-first': {
    headline: 'A result that needs a check first',
    why: 'A doctor or lab needs to confirm this result before it means anything for you. It is not a diagnosis.',
    what_to_do: 'Ask your doctor or a genetic counselor about a confirming test before you act on this.',
    applies_when: 'Needs a doctor or lab to confirm.',
  },
  'personal-risk': {
    headline: 'A result linked to a health tendency',
    why: 'In studies, this result is linked to a possible health tendency. It shifts the odds. It does not decide the outcome.',
    what_to_do: GENERAL_NEXT_STEP,
  },
  medicine: {
    headline: 'A result that matters for some medicines',
    why: 'In studies, this result changes how some people handle certain medicines.',
    what_to_do: 'Tell your doctor or pharmacist about this result before you start or change a medicine this gene affects.',
    applies_when: 'Only matters if you take or are offered a medicine this gene affects.',
  },
  habit: {
    headline: 'A result linked to an everyday habit',
    why: 'In studies, this result is linked to how your body handles part of your daily routine. It is a nudge, not a warning.',
    what_to_do: 'Try the food and activity ideas that match it, and ask your doctor before you start a supplement.',
  },
};

/** Next step for a confirm-first result that names its condition. */
export function confirmFirstWhatToDo(condition: string | null | undefined): string {
  return condition
    ? `Ask your doctor or a genetic counselor about a confirming test for ${condition}.`
    : KIND_COPY['confirm-first'].what_to_do;
}

/** Added to a condition risk the pack flags "needs confirmation" (no clinical class). */
export const NEEDS_CONFIRMING_WHY = 'This result still needs confirming before it means anything for you.';
export const NEEDS_CONFIRMING_WHAT_TO_DO = 'Ask your doctor how to confirm this result before you act on it.';

/** Shown when a concern applies only in some life or body contexts (a sex or life-stage scope on the result). */
export const SCOPED_APPLIES_WHEN = 'Only some people need to act on this. Open the details to see if it fits you.';

/** Medicine line when the medicine cannot be named (never "this medicine"). */
export const GENERIC_MEDICINE_APPLIES_WHEN = KIND_COPY.medicine.applies_when as string;

export function medicineAppliesWhen(name: string | undefined): string {
  return name ? `Only matters if you take or are offered ${name}.` : GENERIC_MEDICINE_APPLIES_WHEN;
}

/** Short and specific; the shared "do not start, stop or change a medicine on your own" line lives in the narrative once. */
export function medicineWhatToDo(short: string | undefined): string {
  return short
    ? `Tell your doctor or pharmacist about this result before you start or change ${short}.`
    : KIND_COPY.medicine.what_to_do;
}

export interface LensRule {
  lens_id: SummaryLens['lens_id'];
  label: string;
  /** A food theme counts for the lens when its `helps_with` holds any of these. */
  helps_with: readonly FoodBenefitArea[];
  /** The plan needs a qualifying concern on one of these topic ids, or whose labels match the pattern. */
  concern_topics: readonly string[];
  concern_pattern: RegExp;
  blurb: string;
}

export const LENS_RULES: readonly LensRule[] = [
  {
    lens_id: 'blood-sugar-weight',
    label: 'Blood sugar and weight',
    helps_with: ['blood-sugar', 'weight'],
    concern_topics: ['metabolic'],
    concern_pattern: /diabet|glyc|glucose|insulin|obes|weight|\bbmi\b|triglycerid|lipid|cholesterol|metabolic|fatty liver/i,
    blurb: 'Your results include a blood sugar, weight or fat-handling signal. These foods are general nutrition that many people watching blood sugar or weight benefit from. They are not a diagnosis.',
  },
  {
    lens_id: 'heart',
    label: 'Heart',
    helps_with: ['heart'],
    concern_topics: ['cardiovascular'],
    concern_pattern: /heart|cardio|cholesterol|lipid|blood pressure|hypertens|stroke|coronary|clot|thromb/i,
    blurb: 'Your results include a heart or cholesterol signal. These foods are general nutrition that many people who care about heart health choose. They are not a diagnosis.',
  },
  {
    lens_id: 'bones-and-muscle',
    label: 'Bones and muscle',
    helps_with: ['bones'],
    concern_topics: ['bone_density', 'connective_tissue', 'bone_growth_mineral_density', 'muscle_performance_recovery'],
    concern_pattern: /\bbone|osteopor|fractur|muscle|tendon|sarcopen/i,
    blurb: 'Your results include a bone or muscle signal. These foods are general nutrition that helps keep bones strong for many people. They are not a diagnosis.',
  },
];

/** Fixed honesty line shown with every summary. */
export const SUMMARY_DISCLAIMER =
  'This summary is education, not a diagnosis. DNA shows tendencies, not certainty. Talk with your doctor or pharmacist before you change a medicine, start a supplement or act on a result.';

/** Matches text that looks like a genotype or a digits-and-slash call; such text is never shown. */
export const GENOTYPE_LIKE_PATTERN = /\b[ACGTDI]{1,2}\s*[/|]\s*[ACGTDI]{1,2}\b|\d\s*[/|]\s*\d|\bgenotype\s*:?\s*[ACGTDI]{1,2}\b/i;
