import { describe, expect, it } from 'vitest';
import foodRequirementPrompts from '../marker-packs/food_requirement_prompts.json';
import manifest from '../marker-packs/manifest.json';
import phenotypePrompts from '../marker-packs/phenotype_prompts.json';
import { buildSupportResourceContext } from './supportResourceContext';

describe('support resource context', () => {
  it('selects reproductive phenotype and lab resources without inventing a diagnosis', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      matchedConditionIds: ['pmdd_steroid_sensitivity', 'eds_spectrum_connective_tissue'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'menstrual_cycle',
    });

    expect(context.phenotype_prompts.some((domain) => domain.id === 'hormones_reproductive')).toBe(true);
    expect(context.evidence_policy.display.tiers.A.label).toContain('Tier A');
    expect(context.evidence_policy.display.scope_labels.menstrual_cycle_context).toContain('Menstrual');
    expect(context.lab_overlays.some((overlay) => overlay.domain === 'adenomyosis_heavy_bleeding_pelvic_pain')).toBe(true);
    expect(context.safety_guardrails.some((rule) => rule.id === 'ADENOMYOSIS_REQUIRES_GYNECOLOGIC_WORKUP')).toBe(true);
    expect(context.personal_context_notes.reproductive_intake).toContain('exact label');
    expect(context.medication_context.ask_for.some((item) => item.includes('active ingredient'))).toBe(true);
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'selenium')).toBe(true);
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'vitamin_a')).toBe(true);
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'vitamin_k')).toBe(true);
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'potassium')).toBe(true);
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'vitamin_b6')).toBe(true);
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'b12_status')).toBe(true);
    expect(context.supplement_safety.rules.find((rule) => rule.id === 'b12_status')?.sources).toContain('nih_ods_b12');
    expect(context.supplement_safety.rules.find((rule) => rule.id === 'vitamin_b6')?.sources).toContain('nih_ods_vitamin_b6');
    expect(context.food_safety.profile_minimum_required?.length).toBeGreaterThan(0);
    expect(context.food_safety.profile_routes.allergies_confirmed.fish).toContain('RULE_ALLERGY_MAJOR_FOOD_STRICT_AVOIDANCE');
    expect(context.food_safety.context_routes.menstrual_cycle).toContain('RULE_LOW_IRON_OR_ANEMIA_CONTEXT');
    expect(context.food_safety.profile_notes.confirmed_allergies).toContain('not a genetic finding');
    expect(context.food_safety.recommendation_conflicts.some((item) => item.id === 'FISH_EXCLUSION')).toBe(true);
    expect(context.food_safety.source_registry.nih_ods_selenium).toBeDefined();
    expect(context.food_safety.conditional_questions.pmdd_cycle).toBeDefined();
    expect(context.cycle_support.relevant_domains.some((domain) => domain.id === 'pmdd_like_mood_symptoms')).toBe(true);
    expect(context.cycle_support.source_registry.acog_premenstrual_disorders).toBeDefined();
    expect(context.cycle_support.source_registry.cdc_usmec_2024).toBeDefined();
    expect(context.cycle_support.source_registry.adenomyosis_2026_gwas).toBeDefined();
    expect(context.cycle_support.context_options.some((option) => option.id === 'menstrual_cycle')).toBe(true);
    expect(context.cycle_support.context_options.some((option) => option.id === 'androgen_reproductive')).toBe(true);
    expect(context.condition_integrations.conditions.some((condition) => condition.id === 'pmdd_steroid_sensitivity')).toBe(false);
    expect(context.condition_integrations.conditions.some((condition) => condition.id === 'eds_spectrum_connective_tissue')).toBe(false);
    expect(context.cycle_support.selected_context_id).toBe('menstrual_cycle');
    expect(context.cycle_support.intake_schema.fields.some((field) => field.id === 'active_ingredients')).toBe(true);
    expect(context.cycle_support.intake_schema.fields.some((field) => field.id === 'hormone_lab_timing_context')).toBe(true);
    expect(context.cycle_support.intake_schema.do_not_infer.join(' ')).toContain('adenomyosis');
    expect(context.cycle_support.intake_schema.do_not_infer.join(' ')).toContain('fixed character trait');
    expect(context.cycle_support.diary_schema.fields.some((field) => field.id === 'mood_behavior_score')).toBe(true);
    expect(context.cycle_support.diary_schema.retention_limit).toBe(180);
    expect(context.cycle_support.review_schema.metrics.some((metric) => metric.field_id === 'mood_behavior_score')).toBe(true);
    expect(context.cycle_support.diary_review).toBeNull();
    expect(context.cycle_support.marker_contexts.menstrual_cycle).toContain('PANEL_PMDD_OVARIAN_STEROID_SENSITIVITY');
    expect(context.cycle_support.marker_contexts.shared_reproductive).toContain('rs2234693');
    expect(context.cycle_support.marker_context_packs.menstrual_cycle.cardiovascular).toContain('rs6025');
    expect(context.cycle_support.relevant_evidence_layers.map((layer) => layer.id)).toEqual([
      'current_hormone_state',
      'natural_cycle_timing',
      'genetic_pathway_context',
      'hormone_product_label',
      'thrombophilia_contraception_context',
      'adenomyosis_structural_workup',
    ]);
    expect(context.cycle_support.relevant_evidence_layers.find((layer) => layer.id === 'genetic_pathway_context')?.marker_pack_ids)
      .toContain('hormones_reproductive');
    const pmddDomain = context.cycle_support.relevant_domains.find((domain) => domain.id === 'pmdd_like_mood_symptoms');
    expect(pmddDomain?.support_options.join(' ')).toContain('SSRI');
    expect(pmddDomain?.support_options.join(' ')).toContain('not on a DNA marker');
    const contraceptiveDomain = context.cycle_support.relevant_domains.find((domain) => domain.id === 'contraceptive_product_context');
    expect(contraceptiveDomain?.support_options.join(' ')).toContain('no new adverse effects');
    expect(context.cycle_support.relevant_domains.some((domain) => domain.id === 'cycle_linked_pain_headache_context')).toBe(true);
    expect(context.cycle_support.relevant_domains.some((domain) => domain.id === 'cycle_nutrition_activity_context')).toBe(true);
    expect(context.cycle_support.relevant_domains.some((domain) => domain.id === 'measured_hormone_context')).toBe(true);
    const moodDomain = context.cycle_support.relevant_domains.find((domain) => domain.id === 'pmdd_like_mood_symptoms');
    expect(moodDomain?.support_options.join(' ')).toContain('request space');
    expect(moodDomain?.support_options.join(' ')).toContain('not a diagnosis');
  });

  it('routes cycle-linked pain and migraine to diary, aura, and safety resources', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive', 'pain_migraine_sensory'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'cycle_linked_pain_headache',
    });
    const domain = context.cycle_support.relevant_domains.find((item) => item.id === 'cycle_linked_pain_headache_context');

    expect(domain).toBeDefined();
    expect(domain?.questions.join(' ')).toContain('aura');
    expect(domain?.support_options.join(' ')).toContain('medication-use');
    expect(domain?.support_options.join(' ')).toContain('combined hormonal contraception');
    expect(context.cycle_support.source_registry.nice_menstrual_related_migraine).toBeDefined();
    expect(context.cycle_support.source_registry.cdc_migraine_contraception_safety).toBeDefined();
    expect(context.safety_guardrails.some((rule) => rule.id === 'CONTRACEPTIVE_COMPOSITION_NOT_IN_DNA')).toBe(true);
  });

  it('routes cyclic mood and avoidance symptoms to timing and communication support', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'cyclic_mood_symptoms',
    });

    expect(context.cycle_support.relevant_domains.map((domain) => domain.id)).toEqual([
      'cycle_phase_and_symptom_timing',
      'measured_hormone_context',
      'pmdd_like_mood_symptoms',
      'contraceptive_product_context',
      'contraception_thrombophilia_context',
      'general_symptom_day_support',
    ]);
    expect(context.cycle_support.relevant_domains.find((domain) => domain.id === 'pmdd_like_mood_symptoms')?.questions.join(' '))
      .toContain('avoidance');
    expect(context.cycle_support.relevant_domains.find((domain) => domain.id === 'pmdd_like_mood_symptoms')?.support_options.join(' '))
      .toContain('communication plan');
  });

  it('routes suspected adenomyosis to the imaging and bleeding workup overlay', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'suspected_adenomyosis',
    });
    const domain = context.cycle_support.relevant_domains.find((item) => item.id === 'heavy_bleeding_pelvic_pain');
    const overlay = context.lab_overlays.find((item) => item.domain === 'adenomyosis_heavy_bleeding_pelvic_pain');

    expect(domain?.context).toContain('not diagnosed');
    expect(domain?.confirm_with.join(' ')).toContain('transvaginal ultrasound');
    expect(overlay?.labs).toContain('transvaginal ultrasound');
    expect(overlay).not.toHaveProperty('labs_tests');
  });

  it('routes cycle-linked nutrition and activity support through food and safety guardrails', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive', 'nutrients'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'menstrual_cycle',
    });
    const domain = context.cycle_support.relevant_domains.find((item) => item.id === 'cycle_nutrition_activity_context');

    expect(domain?.support_options.join(' ')).toContain('CBC and ferritin');
    expect(domain?.support_options.join(' ')).toContain('megadose');
    expect(domain?.questions.join(' ')).toContain('exact supplement');
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'iron')).toBe(true);
    expect(context.supplement_safety.rules.some((rule) => rule.id === 'magnesium')).toBe(true);
  });

  it('routes exogenous hormone therapy context with product and monitoring sources', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'hormone_therapy_context',
    });

    expect(context.cycle_support.relevant_domains.map((domain) => domain.id)).toEqual([
      'exogenous_hormone_medication_context',
      'measured_hormone_context',
      'general_symptom_day_support',
    ]);
    expect(context.cycle_support.source_registry.endocrine_gender_affirming_hormone_therapy).toBeDefined();
    expect(context.cycle_support.source_registry.acog_transgender_gender_diverse_care).toBeDefined();
    expect(context.safety_guardrails.some((rule) => rule.id === 'HORMONE_THERAPY_COMPOSITION_NOT_IN_DNA')).toBe(true);
  });

  it('routes explicit pregnancy, postpartum, and lactation context to safety resources', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'pregnancy_postpartum',
    });

    expect(context.cycle_support.relevant_domains.map((domain) => domain.id)).toEqual([
      'pregnancy_postpartum_lactation_context',
      'postpartum_recovery_support',
      'general_symptom_day_support',
    ]);
    expect(context.cycle_support.source_registry.cdc_medicine_pregnancy).toBeDefined();
    expect(context.cycle_support.source_registry.ncbi_lactmed).toBeDefined();
    expect(context.safety_guardrails.some((rule) => rule.id === 'PREGNANCY_LACTATION_MEDICATION_REVIEW_NOT_IN_DNA')).toBe(true);
    expect(context.phenotype_prompts.some((domain) => domain.id === 'pregnancy_response_history')).toBe(true);
    expect(context.cycle_support.source_registry.acog_perinatal_mental_health_screening).toBeDefined();
    expect(context.cycle_support.source_registry.acog_gestational_diabetes).toBeDefined();
  });

  it('includes rare clinical-panel routes and their registered sources', () => {
    const context = buildSupportResourceContext({
      packIds: [
        'allergy_atopy_mast_cell',
        'kidney_fluid_electrolytes',
        'metabolic',
        'nutrients',
        'pain_migraine_sensory',
        'respiratory_airway',
      ],
      consultationMode: 'general',
    });
    const ruleIds = context.actionability_rules.map((rule) => rule.id);

    expect(ruleIds).toEqual(expect.arrayContaining([
      'mast_cell_mediator_clinical_context',
      'hereditary_angioedema_red_flag_context',
      'alpha1_antitrypsin_lung_liver_confirmation',
      'apol1_kidney_risk_context',
      'monogenic_renal_tubulopathy_context',
      'mody_monogenic_diabetes_context',
      'non_hfe_iron_overload_context',
      'wilson_copper_transport_confirmation',
      'rare_nutrient_transport_context',
      'monogenic_migraine_red_flag_context',
      'pain_channelopathy_red_flag_context',
    ]));
    expect(context.cycle_support.source_registry.wao_hae_guideline_2025).toBeDefined();
    expect(context.cycle_support.source_registry.gene_reviews_alpha1_antitrypsin).toBeDefined();
    expect(context.cycle_support.source_registry.gene_reviews_wilson).toBeDefined();
    expect(context.cycle_support.source_registry.gene_reviews_riboflavin_transport).toBeDefined();
    expect(context.allergy_sensitivity?.dna_contexts.map((context) => context.id)).toEqual(expect.arrayContaining([
      'atopy_ige',
      'food_allergy_context',
      'inhalant_atopy',
    ]));
    expect(context.allergy_sensitivity?.exposure_checklists.find((group) => group.id === 'foods')?.items.map((item) => item.label))
      .toEqual(expect.arrayContaining(['Peanut', 'Tree nuts', 'Sesame']));
    expect(context.allergy_sensitivity?.source_registry.fda_major_food_allergens).toBeDefined();
    expect(context.allergy_sensitivity?.source_registry.fda_pharmacogenomic_biomarkers).toBeDefined();
  });

  it('routes preconception and fertility context across body and partner factors', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'preconception_fertility',
    });

    expect(context.cycle_support.relevant_domains.map((domain) => domain.id)).toEqual([
      'preconception_fertility_context',
      'measured_hormone_context',
      'general_symptom_day_support',
    ]);
    expect(context.cycle_support.source_registry.acog_preconception_counseling).toBeDefined();
    expect(context.cycle_support.source_registry.asrm_fertility_evaluation_women_2021).toBeDefined();
    expect(context.cycle_support.source_registry.aua_asrm_male_infertility_2024).toBeDefined();
    expect(context.safety_guardrails.some((rule) => rule.id === 'PRECONCEPTION_MEDICATION_REVIEW_NOT_IN_DNA')).toBe(true);
  });

  it('keeps reproductive domains hidden until an explicit context is selected', () => {
    const hidden = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
    });
    const androgen = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'androgen_reproductive',
    });

    expect(hidden.cycle_support.relevant_domains).toHaveLength(0);
    expect(hidden.cycle_support.selected_context_id).toBeNull();
    expect(androgen.cycle_support.relevant_domains.map((domain) => domain.id)).toEqual(['androgen_reproductive_context']);
    expect(androgen.cycle_support.selected_context_id).toBe('androgen_reproductive');
  });

  it('routes self-reported reproductive intake when the selector is blank', () => {
    const context = buildSupportResourceContext({
      packIds: [],
      consultationMode: 'general',
      personalSafetyContext: {
        medications: [],
        supplements: [],
        allergies: [],
        symptoms: [],
        labObservations: [],
        reproductiveIntake: {
          active_ingredients: 'norethindrone 0.35 mg',
          hormone_lab_timing_context: 'cycle day 24',
        },
      },
    });

    expect(context.phenotype_prompts.some((domain) => domain.id === 'hormones_reproductive')).toBe(true);
    expect(context.cycle_support.selected_context_id).toBeNull();
    expect(context.cycle_support.context_activation).toBe('self_reported_context');
    expect(context.cycle_support.active_context_ids).toEqual(expect.arrayContaining([
      'menstrual_cycle',
      'hormone_therapy_context',
    ]));
    expect(context.cycle_support.relevant_domains.some((domain) => domain.id === 'measured_hormone_context')).toBe(true);
    expect(context.cycle_support.relevant_domains.some((domain) => domain.id === 'contraceptive_product_context')).toBe(true);
  });

  it('passes an observation-only diary review into the AI resource payload', () => {
    const context = buildSupportResourceContext({
      packIds: ['hormones_reproductive'],
      consultationMode: 'hormones_reproductive',
      reproductiveContext: 'cyclic_mood_symptoms',
      personalSafetyContext: {
        medications: [],
        supplements: [],
        allergies: [],
        symptoms: [],
        labObservations: [],
        cycleDiary: [
          { id: 'day-1', values: { entry_date: '2026-08-01', bleeding_level: '3', mood_behavior_score: '2' } },
        ],
      },
    });

    expect(context.cycle_support.diary_review?.entry_count).toBe(1);
    expect(context.cycle_support.diary_review?.co_occurrence.mood_behavior_with_bleeding_days).toBe(1);
    expect(JSON.stringify(context.cycle_support.diary_review)).not.toContain('genotype');
  });

  it('routes explicit user goals through taxonomy without inferring body or identity', () => {
    const context = buildSupportResourceContext({
      packIds: [],
      consultationMode: 'general',
      profileContext: 'I want to understand prostate screening and testosterone treatment questions.',
    });

    expect(context.phenotype_prompts.some((domain) => domain.id === 'hormones_reproductive')).toBe(true);
    expect(context.cycle_support.relevant_domains.map((domain) => domain.id)).toEqual(['androgen_reproductive_context']);
    expect(context.cycle_support.context_activation).toBe('profile_context');
    expect(context.cycle_support.active_context_ids).toEqual(['androgen_reproductive']);
    expect(context.context_routing.profile_category_ids).toContain('hormones_reproductive');
    expect(context.context_routing.profile_pack_ids).toContain('hormones_reproductive');
    expect(context.context_routing.profile_context_ids).toEqual(['androgen_reproductive']);
  });

  it('routes EBV and congenital-history goals to bounded clinical context prompts', () => {
    const ebv = buildSupportResourceContext({
      packIds: [],
      consultationMode: 'general',
      profileContext: 'I want to understand Epstein-Barr virus and possible reactivation.',
    });
    const congenital = buildSupportResourceContext({
      packIds: [],
      consultationMode: 'general',
      profileContext: 'There is a family history of congenital disorder; ask about carrier screening.',
    });

    expect(ebv.phenotype_prompts.some((domain) => domain.id === 'infectious_host_response')).toBe(true);
    expect(ebv.context_routing.profile_category_ids).toContain('infectious_host_response');
    expect(ebv.cycle_support.source_registry.cdc_ebv_lab_testing).toBeDefined();
    expect(ebv.cycle_support.source_registry.ebv_host_control_gwas_2026).toBeDefined();
    expect(congenital.phenotype_prompts.some((domain) => domain.id === 'congenital_conditions')).toBe(true);
    expect(congenital.context_routing.profile_category_ids).toContain('congenital_conditions');
    expect(congenital.cycle_support.source_registry.acmg_carrier_screening_2021).toBeDefined();
    expect(congenital.phenotype_prompts.find((domain) => domain.id === 'congenital_conditions')?.questions.join(' '))
      .toContain('consumer SNP file is not a comprehensive carrier screen');
  });

  it('lets an explicit context override a conflicting profile-text route', () => {
    const context = buildSupportResourceContext({
      packIds: [],
      reproductiveContext: 'menstrual_cycle',
      profileContext: 'prostate screening and testosterone questions',
    });

    expect(context.cycle_support.selected_context_id).toBe('menstrual_cycle');
    expect(context.cycle_support.active_context_ids).toEqual(['menstrual_cycle']);
    expect(context.cycle_support.relevant_domains.some((domain) => domain.id === 'androgen_reproductive_context')).toBe(false);
    expect(context.context_routing.profile_context_ids).toEqual(['androgen_reproductive']);
  });

  it('routes explicit reproductive and personal safety context into the AI activity resources', () => {
    const context = buildSupportResourceContext({
      packIds: [],
      reproductiveContext: 'menstrual_cycle',
      personalSafetyContext: {
        medications: [],
        supplements: [],
        allergies: [],
        symptoms: ['wheezing during exercise', 'daytime sleepiness'],
        labObservations: ['eGFR 45 mL/min/1.73 m²'],
      },
    });
    const activityDomainIds = context.activity_safety.relevant_domains.map((domain) => domain.id);

    expect(context.cycle_support.selected_context_id).toBe('menstrual_cycle');
    expect(context.cycle_support.relevant_domains.length).toBeGreaterThan(0);
    expect(activityDomainIds).toEqual(expect.arrayContaining([
      'hormones_reproductive',
      'respiratory_airway',
      'sleep_recovery',
      'kidney_fluid_electrolytes',
    ]));
  });

  it('selects PGx confirmation resources and retains medication safety priorities', () => {
    const context = buildSupportResourceContext({ packIds: ['pgx'], consultationMode: 'pgx' });

    expect(context.lab_overlays.some((overlay) => overlay.domain === 'pgx')).toBe(true);
    expect(context.callability_rules.some((rule) => rule.id === 'STAR_ALLELE_DIPLOTYPE_REQUIRED')).toBe(true);
    expect(context.callability_registry.pharmacogenomic_snp.scoring_policy).toBe('snp_allele_count');
    expect(context.callability_registry.star_allele?.scoring_policy).toBe('not_evaluated');
    expect(context.callability_registry.hla_tag.scoring_policy).toBe('not_evaluated');
    expect(context.safety_guardrails.some((rule) => rule.id === 'PGX_NO_MED_CHANGE')).toBe(true);
    const hlaPhenytoinRule = context.actionability_rules.find((rule) => rule.id === 'hla_b1502_phenytoin_safety');
    expect(hlaPhenytoinRule?.marker_ids).toContain('HLA-B*15:02');
    expect(context.food_safety.priority_order[1]).toContain('medication');
    expect(context.supplement_safety.do_not_do.some((item) => item.includes('common SNP'))).toBe(true);
    expect(context.food_safety.nutrient_matrix?.length).toBeGreaterThan(0);
    expect(context.pgx_diplotype?.relevant_genes.some((gene) => gene.id === 'CYP2D6')).toBe(true);
    expect(context.pgx_diplotype?.relevant_genes.some((gene) => gene.id === 'TPMT_NUDT15')).toBe(true);
    expect(context.pgx_diplotype?.source_registry.cpic_clopidogrel_2022).toBeDefined();
    expect(context.pgx_diplotype?.policy.display_rule).toMatch(/never assign/i);
  });

  it('keeps PRS and common-marker evidence probabilistic', () => {
    const context = buildSupportResourceContext({ packIds: ['cardiovascular'] });

    expect(context.evidence_policy.claim_policy.never_claim).toContain('diagnosis from raw DNA');
    expect(context.prs_policy.principle).toContain('Do not compute');
    expect(context.actionability_policy.safety_notes?.[0]).toContain('More markers increase coverage');
    expect(context.actionability_policy.confirm_with_cap).toBe(12);
    const apoeRule = context.actionability_rules.find((rule) => rule.id === 'apoe_lipid');
    expect(apoeRule?.interpretation_contains).toContain('APOE4');
    expect(apoeRule?.pack_hints).toContain('cardiovascular');
    expect(context.activity_safety.relevant_domains.some((domain) => domain.id === 'cardiovascular')).toBe(true);
    expect(context.activity_safety.stop_and_escalate.some((item) => item.includes('Chest pain'))).toBe(true);
  });

  it('routes neuropsych questions to symptom assessment without creating a DNA diagnosis or supplement action', () => {
    const context = buildSupportResourceContext({
      packIds: ['neuropsych'],
      matchedConditionIds: ['adhd_attention_research_context', 'bpd_symptom_research_context'],
      consultationMode: 'brain_mood',
    });
    const prompt = context.phenotype_prompts.find((domain) => domain.id === 'neuropsych');

    expect(prompt?.questions.join(' ')).toContain('earlier in life');
    expect(prompt?.confirmations.join(' ')).toContain('DNA markers do not establish psychiatric diagnoses');
    expect(prompt?.questions.join(' ')).not.toContain('asexuality');
    expect(context.bpd_symptom_context).toBeUndefined();
    expect(context.condition_integrations.conditions.some((condition) => condition.signal_type === 'research_context')).toBe(false);
    expect(context.condition_integrations.policy.prs).toContain('This app does not calculate PRS values');
    expect(context.food_safety.source_registry.pgs_catalog).toBeDefined();
    expect(context.food_safety.source_registry.nimh_adhd_adults).toBeDefined();
    expect(context.food_safety.source_registry.nimh_depression).toBeDefined();
    expect(context.food_safety.source_registry.nimh_generalized_anxiety).toBeDefined();
    expect(context.food_safety.source_registry).not.toHaveProperty('bpd_gwas_2026');
    expect(context.actionability_policy.safety_notes?.some((note) =>
      note.includes('Do not recommend dopamine-, serotonin-, or acetylcholine-targeting supplements'),
    )).toBe(true);
  });

  it('adds BPD research education only when the user asks, without tying it to matched DNA', () => {
    const context = buildSupportResourceContext({
      packIds: ['neuropsych'],
      matchedConditionIds: ['bpd_symptom_research_context'],
      matchedGenes: ['COMT'],
      matchedMarkerIds: ['rs4680'],
      consultationMode: 'brain_mood',
      profileContext: 'Please explain borderline personality disorder research.',
    });
    const bpd = context.condition_integrations.conditions.find((condition) => condition.id === 'bpd_symptom_research_context');

    expect(context.bpd_symptom_context?.display.title).toBe('BPD-related symptom research context');
    expect(context.bpd_symptom_context?.display.summary).not.toContain('matched DNA');
    expect(context.bpd_symptom_context?.domains.some((domain) => domain.id === 'sexual_behavior_context')).toBe(false);
    expect(bpd?.plain_meaning).toContain('These are population findings');
    expect(bpd).not.toHaveProperty('max_relative_signal');
    expect(bpd?.cross_condition_links?.[0]?.related_condition_ids).toEqual([
      'bipolar_spectrum_research_context',
      'depression_vulnerability_research_context',
      'adhd_attention_research_context',
    ]);
    expect(bpd?.cross_condition_links?.[0]?.summary).toContain('not evidence that a person has');
    expect(context.food_safety.source_registry.bpd_gwas_2026).toBeDefined();
    expect(context.food_safety.source_registry.bipolar_gwas_2025).toBeDefined();
  });

  it('keeps an explicit bipolar research request separate from BPD context', () => {
    const context = buildSupportResourceContext({
      packIds: ['neuropsych'],
      consultationMode: 'brain_mood',
      profileContext: 'Please explain bipolar disorder genetics.',
    });

    const bipolar = context.condition_integrations.conditions.find((condition) => condition.id === 'bipolar_spectrum_research_context');
    expect(bipolar).toBeDefined();
    expect(bipolar?.cross_condition_links?.[0]?.related_condition_ids).toEqual([
      'bpd_symptom_research_context',
      'depression_vulnerability_research_context',
      'adhd_attention_research_context',
    ]);
    expect(bipolar?.cross_condition_links?.[0]?.summary).toContain('not evidence of comorbidity');
    expect(context.food_safety.source_registry.bipolar_genetics_review_2026).toBeDefined();
    expect(context.food_safety.source_registry.bipolar_prs_allofus_2026).toBeDefined();
    expect(context.condition_integrations.conditions.some((condition) => condition.id === 'bpd_symptom_research_context'))
      .toBe(false);
    expect(context.bpd_symptom_context).toBeUndefined();
  });

  it('routes the inflammation domain schema and canonical lab IDs', () => {
    const context = buildSupportResourceContext({ packIds: ['core'] });
    const systemic = context.inflammation_support?.domains.find((domain) => domain.id === 'systemic_inflammatory_signaling');
    const actionability = context.actionability_rules.find((rule) => rule.id === 'inflammation_foundational_context');

    expect(systemic?.marker_ids).toEqual(['rs1800795', 'rs1800629', 'rs1205']);
    expect(systemic?.foundational_lifestyle?.food_pattern).toHaveLength(3);
    expect(systemic?.lab_ids).toEqual(expect.arrayContaining(['hs_crp', 'crp', 'esr']));
    expect(context.inflammation_support?.domains.find((domain) => domain.id === 'immune_autoimmune_context')?.lifestyle_recommendation)
      .toBeNull();
    expect(context.inflammation_support?.lab_ids.map((lab) => lab.id)).toEqual(expect.arrayContaining(['hs_crp', 'crp', 'esr', 'fecal_calprotectin']));
    expect(actionability?.marker_ids).toEqual(expect.arrayContaining(['rs1800795', 'rs1800629', 'rs1205']));
    expect(context.food_safety.source_registry.dietary_guidelines_2025_2030).toBeDefined();
  });

  it('routes metabolic consultation context to glucose, lipid, and activity resources', () => {
    const context = buildSupportResourceContext({ packIds: ['metabolic'], consultationMode: 'metabolic' });

    expect(context.actionability_rules.some((rule) => rule.id === 'glucose_insulin_context')).toBe(true);
    expect(context.actionability_rules.some((rule) => rule.id === 'triglyceride_liver_context')).toBe(true);
    expect(context.actionability_rules.some((rule) => rule.id === 'atherogenic_lipid_context')).toBe(true);
    expect(context.actionability_rules.find((rule) => rule.id === 'glucose_insulin_context')?.genes).toContain('KCNQ1');
    expect(context.actionability_rules.find((rule) => rule.id === 'triglyceride_liver_context')?.genes).toContain('LPL');
    expect(context.activity_safety.relevant_domains.some((domain) => domain.id === 'metabolic')).toBe(true);
    expect(context.food_safety.source_registry.cdc_prediabetes_lifestyle).toBeDefined();
    expect(context.food_safety.source_registry.aha_dyslipidemia_2026).toBeDefined();
  });

  it('routes bone and digestive consultation context to clinical follow-up resources', () => {
    const context = buildSupportResourceContext({
      packIds: ['bone_growth_mineral_density', 'digestive_gut_microbiome'],
    });
    const actionabilityIds = context.actionability_rules.map((rule) => rule.id);

    expect(actionabilityIds).toEqual(expect.arrayContaining([
      'bone_mineral_density_context',
      'bone_rare_disorder_panel_context',
      'hypophosphatasia_alpl_panel_context',
      'digestive_inflammatory_context',
      'celiac_hla_context',
      'hereditary_fructose_intolerance_panel_context',
    ]));
    expect(context.actionability_rules.find((rule) => rule.id === 'bone_mineral_density_context')?.genes)
      .toContain('WNT16');
    expect(context.actionability_rules.find((rule) => rule.id === 'digestive_inflammatory_context')?.genes)
      .toContain('NOD2');
    expect(context.food_safety.source_registry.niams_bone_density_tests).toBeDefined();
    expect(context.food_safety.source_registry.niddk_crohns_diagnosis).toBeDefined();
    expect(context.food_safety.source_registry.niddk_ulcerative_colitis_diagnosis).toBeDefined();
    expect(context.food_safety.source_registry.niddk_celiac_tests).toBeDefined();
  });

  it('routes high-impact cardiovascular and hereditary-cancer panels to their resource-authored rules', () => {
    const context = buildSupportResourceContext({
      packIds: ['cardiovascular', 'cancer_confirmation_only'],
    });
    const actionabilityIds = context.actionability_rules.map((rule) => rule.id);

    expect(actionabilityIds).toEqual(expect.arrayContaining([
      'ttr_val142ile_amyloid_confirmation',
      'arrhythmogenic_cardiomyopathy_panel_context',
      'chek2_cancer_confirmation',
      'mutyh_cancer_confirmation',
      'apc_i1307k_context',
      'hoxb13_prostate_cancer_context',
    ]));
    expect(context.food_safety.source_registry.gene_reviews_ttr_amyloidosis).toBeDefined();
    expect(context.food_safety.source_registry.aha_ttr_amyloid_cardiomyopathy).toBeDefined();
  });

  it('routes every phenotype domain and its source records from resource-authored pack IDs', () => {
    for (const domain of phenotypePrompts.domains) {
      const context = buildSupportResourceContext({ packIds: [domain.id] });

      expect(context.phenotype_prompts.some((item) => item.id === domain.id)).toBe(true);
      for (const sourceId of domain.sources) {
        expect(context.food_safety.source_registry[sourceId]).toBeDefined();
      }
    }

    const phenotypeIds = new Set(phenotypePrompts.domains.map((domain) => domain.id));
    for (const pack of manifest.packs) {
      if (pack.id === 'research_found') continue;
      expect(phenotypeIds.has(pack.id)).toBe(true);
    }
  });

  it('routes cross-domain activity safety from resource-authored pack signals', () => {
    const context = buildSupportResourceContext({
      packIds: ['bone_growth_mineral_density', 'sleep', 'kidney_fluid_electrolytes', 'pain_migraine_sensory'],
    });
    const domainIds = context.activity_safety.relevant_domains.map((domain) => domain.id);

    expect(domainIds).toContain('connective_tissue');
    expect(domainIds).toContain('respiratory_airway');
    expect(domainIds).toContain('sleep_recovery');
    expect(domainIds).toContain('kidney_fluid_electrolytes');
    expect(domainIds).toContain('pain_migraine_sensory');
  });

  it('routes every resource-authored conditional food prompt without a TypeScript map', () => {
    const signals = foodRequirementPrompts.conditional_prompt_signals as Record<string, string[]>;
    for (const [promptId, linkedPacks] of Object.entries(signals)) {
      const context = buildSupportResourceContext({ packIds: [linkedPacks[0]] });
      expect(context.food_safety.conditional_questions[promptId]).toEqual(
        foodRequirementPrompts.conditional_prompts[promptId as keyof typeof foodRequirementPrompts.conditional_prompts],
      );
    }
  });
});
