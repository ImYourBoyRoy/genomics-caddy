import { describe, expect, it } from 'vitest';
import type { MarkerDefinition } from '../types/genomics';
import hormonePack from '../marker-packs/hormones_reproductive.json';
import cancerPack from '../marker-packs/cancer_confirmation_only.json';
import cardiovascularPack from '../marker-packs/cardiovascular.json';
import digestivePack from '../marker-packs/digestive_gut_microbiome.json';
import pgxPack from '../marker-packs/pgx.json';
import {
  DEFAULT_LAYPERSON_TRANSLATION,
  getCompactActionMeaning,
  getCompactGuidanceText,
  getCompactSimpleReviewAction,
  getCompactSimpleMeaning,
  getCompactSupplementName,
  getCompactSupplementReason,
  getSimpleEvidenceLabel,
  getSimpleDirectionLabel,
  getSimpleFindingCopy,
  getSimpleFindingTitle,
  getReportEffectDirection,
  getSimpleNextStep,
  getLaypersonTranslation,
  LAYPERSON_MAP,
} from './layperson';
import { describesOneAllele, statedFunctionDirection } from './functionDirection';

const typedPgxMarkers = pgxPack.markers as unknown as MarkerDefinition[];

describe('function direction labels', () => {
  const packs = { cancer: cancerPack, cardiovascular: cardiovascularPack, digestive: digestivePack, pgx: pgxPack };
  const toContext = (marker: MarkerDefinition) =>
    marker as unknown as Parameters<typeof getSimpleFindingCopy>[0] & Parameters<typeof getLaypersonTranslation>[0];
  const labelFor = (pack: keyof typeof packs, rsid: string) => {
    const marker = (packs[pack].markers as unknown as MarkerDefinition[]).find((item) => item.rsid === rsid);
    if (!marker) throw new Error(`${pack} has no ${rsid}`);
    return getSimpleDirectionLabel(toContext(marker), getLaypersonTranslation(toContext(marker)));
  };

  it.each([
    ['cardiovascular', 'rs12248560', 'Increased-function component'],
    ['digestive', 'rs12248560', 'Increased-function component'],
    ['cardiovascular', 'rs4244285', 'Reduced-function component'],
    ['cardiovascular', 'rs4986893', 'Reduced-function component'],
    ['pgx', 'rs4244285', 'Reduced-function component'],
    ['pgx', 'rs4986893', 'Reduced-function component'],
    ['cancer', 'rs1142345', 'Reduced-function component'],
    ['cancer', 'rs1800460', 'Reduced-function component'],
    // Normal alone; only the A- haplotype has reduced activity.
    ['pgx', 'rs1050829', 'Direction not established'],
    // Appears on both faster and slower haplotypes.
    ['pgx', 'rs1041983', 'Direction not established'],
    // A whole-gene panel is not one allele.
    ['pgx', 'PANEL_CYP2D6_DIPLOTYPE_CNV_HYBRID', 'Direction incomplete'],
  ] as const)('labels %s %s as %s', (pack, rsid, label) => {
    expect(labelFor(pack, rsid)).toBe(label);
  });

  it('ignores conditions on other alleles but keeps the allele\'s own direction', () => {
    expect(statedFunctionDirection('An increased-function allele when no-function alleles are absent.')).toBe('increased');
    expect(statedFunctionDirection('A no-function allele unless an increased-function allele is present.')).toBe('reduced');
    expect(statedFunctionDirection('When present in a reduced-function diplotype, exposure can rise.')).toBe('reduced');
    expect(statedFunctionDirection('Only matters when no-function alleles are absent.')).toBeNull();
  });

  it('does not guess when the text states both directions', () => {
    const marker = {
      interpretation: 'This allele has increased function in liver and reduced function in gut.',
      effect_direction: 'context_dependent' as const,
    };
    expect(getSimpleDirectionLabel(marker)).toBe('Direction not established');
    // A shared rsID translation must not supply the missing direction.
    expect(getSimpleDirectionLabel(marker, { direction: 'increased', simpleImpact: 'x', simpleMeaning: 'x' }))
      .toBe('Direction not established');
  });

  it('gives no direction to any panel, score, guardrail or research-gap row in any pack', () => {
    const packModules = import.meta.glob<{ markers?: MarkerDefinition[] }>(
      ['../marker-packs/*.json', '!../marker-packs/discovery_catalog.json', '!../marker-packs/research_found.json'],
      { eager: true, import: 'default' },
    );
    const rows = Object.values(packModules)
      .flatMap((pack) => pack.markers ?? [])
      .filter((marker) => !describesOneAllele(marker.variant_type));
    expect(rows.length).toBeGreaterThan(300);
    const directed = rows
      .map((marker) => {
        const translation = getLaypersonTranslation(toContext(marker));
        return `${marker.rsid}: ${getSimpleDirectionLabel(toContext(marker), translation)}`;
      })
      .filter((row) => !/: (?:Direction not established|Direction incomplete|Trait-associated)$/.test(row));
    expect(directed).toEqual([]);
  });

  it('does not let topic words or a shared translation point a panel row', () => {
    const interpretation = 'Loss-of-function variants lower LDL-C and coronary-disease risk; myopathy needs review.';
    const panel = { interpretation, variant_type: 'gene_panel', effect_direction: 'context_dependent' as const };
    expect(getSimpleDirectionLabel(panel)).toBe('Direction not established');
    expect(getSimpleDirectionLabel(
      { variant_type: 'gene_panel', effect_direction: 'context_dependent' as const },
      { direction: 'higher', simpleImpact: 'x', simpleMeaning: 'x' },
    )).toBe('Direction not established');
    // The same words on a single allele still give a direction.
    expect(getSimpleDirectionLabel({
      interpretation: 'This allele is associated with lower LDL-C levels.',
      variant_type: 'snp',
      effect_direction: 'context_dependent' as const,
    })).toBe('Lower outcome association in studies');
  });
});

describe('plain-English claim framing', () => {
  it('avoids personal certainty while allowing explicit measured effect directions', () => {
    const deterministicPatterns = [
      /\b(?:this|your) (?:DNA(?: result)?|genotype|marker|allele) (?:will|always|guarantees?|determines?|causes?|prevents?)\b/i,
      /\b(?:you will|you are guaranteed to|this result proves you have)\b/i,
    ];

    for (const [rsid, translation] of Object.entries(LAYPERSON_MAP)) {
      for (const pattern of deterministicPatterns) {
        expect(`${rsid}: ${translation.simpleMeaning}`).not.toMatch(pattern);
      }
    }
  });

  it('frames hormone translations as research context rather than current hormone measurement', () => {
    expect(LAYPERSON_MAP.rs1801132.simpleMeaning).toContain('measure current estrogen');
    expect(LAYPERSON_MAP.rs2234693.simpleMeaning).toContain('does not measure estrogen');
    expect(LAYPERSON_MAP.rs8079626.simpleMeaning).toContain('does not measure progesterone');
  });

  it('keeps every numeric hormone-pack marker understandable in plain English', () => {
    const hormoneRsids = hormonePack.markers
      .map((marker) => marker.rsid)
      .filter((rsid) => /^rs\d+$/i.test(rsid));

    expect(hormoneRsids.length).toBeGreaterThan(0);
    for (const rsid of hormoneRsids) {
      expect(LAYPERSON_MAP[rsid]?.simpleMeaning, rsid).toBeTruthy();
    }
    expect(DEFAULT_LAYPERSON_TRANSLATION.simpleMeaning).toContain('probabilistic association');
  });

  it('explains fibroid GWAS loci with their per-locus direction and limits', () => {
    for (const rsid of ['rs4785384', 'rs1812264', 'rs7907606', 'rs7124615', 'rs10835889']) {
      const meaning = LAYPERSON_MAP[rsid]?.simpleMeaning || '';
      expect(meaning, rsid).toContain('group-level association');
      expect(meaning, rsid).toMatch(/not (?:a )?personal (?:risk estimate|protection)/i);
      expect(meaning, rsid).toMatch(/cannot confirm or rule out fibroids|does not establish[^.]*confirm or rule out fibroids/i);
      expect(meaning, rsid).toMatch(/higher|lower/);
      expect(meaning, rsid).not.toMatch(/IUD|treatment response/i);
    }
  });

  it('covers high-value bone and digestive markers with dedicated boundaries', () => {
    for (const rsid of [
      'rs3736228',
      'rs6426749',
      'rs2066844',
      'rs2066847',
      'rs2241880',
      'rs738409',
    ]) {
      expect(LAYPERSON_MAP[rsid]?.simpleMeaning, rsid).toBeTruthy();
    }
    expect(LAYPERSON_MAP.rs3736228.simpleMeaning).toContain('does not diagnose osteoporosis');
    expect(LAYPERSON_MAP.rs2066844.simpleMeaning).toContain('does not diagnose Crohn disease');
    expect(LAYPERSON_MAP.rs738409.simpleMeaning).toContain('does not diagnose fatty liver');
  });

  it('covers high-impact cardiovascular and hereditary-cancer markers with confirmation boundaries', () => {
    for (const rsid of [
      'rs76992529',
      'rs6025',
      'rs1799963',
      'rs11591147',
      'rs6511720',
      'rs599839',
      'rs116843064',
      'rs12190287',
    ]) {
      expect(LAYPERSON_MAP[rsid]?.simpleMeaning, rsid).toBeTruthy();
    }
    expect(LAYPERSON_MAP.rs76992529.simpleMeaning).toContain('not a diagnosis');
    expect(LAYPERSON_MAP.rs6025.simpleMeaning).toContain('current clot');
    expect(LAYPERSON_MAP.rs11591147.simpleMeaning).toContain('lower LDL cholesterol');
    expect(LAYPERSON_MAP.rs12190287.simpleMeaning).toContain('not a standalone personal risk estimate');
  });

  it('uses authored pack-scoped copy for markers without marker-specific wording', () => {
    const metabolic = getLaypersonTranslation({
      rsid: 'rs7754840',
      gene: 'CDKAL1',
      impact: 'Beta-cell insulin secretion risk locus',
      interpretation: 'Association context only.',
      raw_dna_limitation: 'Clinical context is required.',
      clinical_confirmation_required: false,
    });
    const reproductive = getLaypersonTranslation({
      rsid: 'rs4704397',
      gene: 'TPO',
      impact: 'Thyroid regulation context',
      interpretation: 'Association context only.',
      raw_dna_limitation: 'Clinical context is required.',
      clinical_confirmation_required: false,
    });

    expect(metabolic.simpleImpact).toBe('Blood sugar, insulin, appetite and weight — direction depends on the exact result');
    expect(reproductive.simpleImpact).toBe('Thyroid and immune system — no hormone or disease result');
    expect(metabolic.whyItMatters).toContain('glucose or HbA1c');
    expect(reproductive.whyItMatters).toContain('measured thyroid or immune tests');
    expect(metabolic.simpleMeaning).toContain('does not show whether a particular version raises or lowers');
    expect(reproductive.simpleMeaning).toContain('does not show current hormone levels');
    expect(metabolic.isFallback).not.toBe(true);
    expect(reproductive.isFallback).not.toBe(true);
  });

  it('uses a safe non-clinical fallback when no dedicated translation exists', () => {
    const translation = getLaypersonTranslation({
      rsid: 'rs-untranslated',
      gene: 'EXAMPLE',
      impact: 'Example pathway context',
      interpretation: 'This marker has been studied in pathway research.',
      raw_dna_limitation: 'This marker does not measure current pathway activity.',
      clinical_confirmation_required: true,
    });

    expect(translation.simpleImpact).toBe('Effect direction unavailable');
    expect(translation.simpleMeaning).toContain('does not know which way this result points');
    expect(translation.simpleMeaning).toContain('not a personal risk finding');
    expect(translation.reviewAction).toContain('confirming test for a specific condition');
    expect(translation.evidenceLabel).toBe('Clinical follow-up');
    expect(translation.simpleMeaning).not.toContain('This marker has been studied in pathway research.');
    expect(translation.simpleMeaning).not.toContain('does not measure current pathway activity');
  });

  it('uses an identifier-aware template for non-rsid clinical panels', () => {
    const translation = getLaypersonTranslation({
      rsid: 'PANEL_EXAMPLE_CLINICAL_ROUTE',
      gene: 'EXAMPLE',
      variant_name: 'Example hereditary condition panel',
      variant_type: 'gene_panel',
      impact: 'Clinical panel context',
      interpretation: 'A targeted clinical panel may be relevant.',
      raw_dna_limitation: 'A consumer array does not provide the full panel result.',
      clinical_confirmation_required: true,
    });

    expect(translation.simpleImpact).toBe('Gene panel — clinical question only');
    expect(translation.plainTitle).toBe('Gene panel — clinical question only');
    expect(translation.signal).toContain('Example hereditary condition panel');
    expect(translation.whyItMatters).toContain('genetic counseling');
    expect(translation.reviewAction).toContain('targeted clinical testing');
    expect(translation.simpleMeaning).not.toContain('dedicated plain-English explanation');
    expect(translation.isFallback).not.toBe(true);
  });

  it('keeps Simple cards concise while retaining the full authored meaning for details and exports', () => {
    const translation = {
      simpleImpact: 'Blood sugar research context',
      simpleMeaning: 'This marker has been studied in insulin signaling. It does not diagnose diabetes.',
    };

    expect(getCompactSimpleMeaning(translation)).toBe('This marker has been studied in insulin signaling.');
  });

  it('keeps the useful association when a claim boundary trails the same sentence', () => {
    expect(getCompactSimpleMeaning({
      simpleImpact: 'Heart rhythm research context',
      simpleMeaning: 'This marker has been associated with cardiac conduction, but it does not diagnose an arrhythmia.',
    })).toBe('This marker has been associated with cardiac conduction.');
  });

  it('keeps the dashboard action reason to one plain-language sentence', () => {
    expect(getCompactActionMeaning({
      simpleImpact: 'SLC30A8 beta-cell association marker',
      simpleMeaning: 'This SLC30A8 marker is studied in zinc transport and pancreatic beta-cell function. Any association is probabilistic; it does not measure insulin release or diagnose diabetes.',
    })).toBe('This finding is studied in zinc transport and pancreatic beta-cell function.');
  });

  it('removes repeated DNA-based medication cautions from per-finding next steps', () => {
    expect(getCompactSimpleReviewAction(
      'Discuss prior medicine effects with the prescriber; do not change a medicine based on this marker.',
    )).toBe('Discuss prior medicine effects with the prescriber.');
    expect(getCompactSimpleReviewAction(
      'Share the medicine name and timing with the prescriber; do not change treatment from this marker.',
    )).toBe('Share the medicine name and timing with the prescriber.');
  });

  it('keeps medication cautions that are not generic DNA-only warnings', () => {
    expect(getCompactSimpleReviewAction(
      'Do not change a prescribed medicine without discussing it with your prescriber.',
    )).toBe('Do not change a prescribed medicine without discussing it with your prescriber.');
  });

  it('falls back to the plain title when a meaning contains only generic guardrails', () => {
    const translation = {
      simpleImpact: 'Research pathway context',
      simpleMeaning: 'This DNA result does not predict whether you have a condition or tell you what treatment to use.',
    };

    expect(getCompactSimpleMeaning(translation)).toBe('Research pathway context');
  });

  it('drops measurement-limit caveats from the visible Simple meaning', () => {
    const translation = {
      simpleImpact: 'Steroid-signaling research context',
      simpleMeaning: 'This marker is studied in steroid signaling. It does not measure current estrogen.',
    };

    expect(getCompactSimpleMeaning(translation)).toBe('This marker is studied in steroid signaling.');
  });

  it('keeps technical gene names out of the primary Simple finding title', () => {
    expect(getSimpleFindingTitle('Altered DNA repair (BRCA1 gene)')).toBe('Altered DNA repair');
    expect(getSimpleFindingTitle('ESR1 hormone-response research marker')).toBe('Hormone response research context');
    expect(getSimpleFindingTitle('9p21 cardiovascular-association marker')).toBe('Cardiovascular research context');
    expect(getSimpleFindingTitle('FBN1/connective-tissue association marker')).toBe('Connective tissue research context');
    expect(getSimpleFindingTitle('CYP2D6*4 no-function allele component')).toBe('Medication processing context');
    expect(getSimpleFindingTitle('A biological pathway studied in genetic research.')).toBe('A biological pathway studied in genetic research.');
  });

  it('puts the direction before a concise topic instead of repeating research-context boilerplate', () => {
    const copy = getSimpleFindingCopy(
      {
        gene: 'TCF7L2',
        variant_name: 'TCF7L2 glucose association marker',
        impact: 'Higher glucose susceptibility research signal',
        evidence_tier: 'B_replicated_common_marker',
        effect_direction: 'risk',
        clinical_confirmation_required: false,
        severity_class: 'moderate_risk',
        confirm_with: [],
      },
      {
        simpleImpact: 'Blood sugar and metabolism research context',
        simpleMeaning: 'This marker has been studied in glucose and insulin-related traits.',
        plainTitle: 'Blood sugar and metabolism research context',
      },
    );

    expect(copy.plain_title).toBe('Blood sugar and metabolism');
    expect(copy.direction_label).toBe('Direction not established');
  });

  it('shows a risk direction only when the result copy names a higher outcome', () => {
    const marker = {
      gene: 'TCF7L2',
      variant_name: 'TCF7L2 glucose association marker',
      interpretation: 'The T allele is associated with higher type 2 diabetes risk in population studies; this is not a personal probability.',
      evidence_tier: 'B_replicated_common_marker',
      effect_direction: 'risk' as const,
      clinical_confirmation_required: false,
      severity_class: 'moderate_risk' as const,
      confirm_with: [],
    };
    const translation = {
      simpleImpact: 'Blood sugar and metabolism research context',
      simpleMeaning: 'The T allele is associated with higher type 2 diabetes risk in population studies; this is not a personal probability.',
      signal: 'The T allele is associated with higher type 2 diabetes risk in population studies.',
      plainTitle: 'Blood sugar and metabolism research context',
    };

    expect(getSimpleFindingCopy(marker, translation).direction_label).toBe('Higher outcome association in studies');
    expect(getReportEffectDirection(marker, translation)).toBe('risk');

    const vagueMarker = { ...marker, interpretation: 'This marker has been studied in glucose and insulin traits.' };
    const vagueTranslation = { ...translation, simpleMeaning: 'This marker has been studied in glucose and insulin traits.', signal: 'This marker has been studied in glucose and insulin traits.' };
    expect(getSimpleFindingCopy(vagueMarker, vagueTranslation).direction_label).toBe('Direction not established');
    expect(getReportEffectDirection(vagueMarker, vagueTranslation)).toBe('unknown');
  });

  it('does not treat a shared translation as the direction of another pack assertion', () => {
    const marker = {
      gene: 'Example',
      variant_name: 'Example context marker',
      interpretation: 'This pack does not establish a consistent allele-specific direction for this outcome.',
      evidence_tier: 'C_candidate_gene_or_single_cohort',
      effect_direction: 'context_dependent' as const,
      clinical_confirmation_required: false,
      severity_class: 'context_dependent' as const,
      confirm_with: [],
    };
    const translation = {
      direction: 'risk' as const,
      simpleImpact: 'Shared risk wording',
      simpleMeaning: 'The allele has been associated with higher disease odds in another pack context.',
      signal: 'The allele has been associated with higher disease odds in another pack context.',
      plainTitle: 'Example context',
    };

    expect(getSimpleFindingCopy(marker, translation).direction_label).toBe('Direction not established');
    expect(getReportEffectDirection(marker, translation)).toBe('unknown');
  });

  it('labels higher measured outcomes as associations, not medication dose directions', () => {
    const marker = {
      gene: 'CETP',
      variant_name: 'CETP HDL-C context',
      interpretation: 'The A allele is associated with higher HDL-C levels in population studies; this is not proof of cardiovascular benefit.',
      evidence_tier: 'B_replicated_common_marker',
      effect_direction: 'context_dependent' as const,
      clinical_confirmation_required: false,
      severity_class: 'context_dependent' as const,
      confirm_with: [],
    };
    const translation = {
      direction: 'context' as const,
      simpleImpact: 'CETP HDL-C association',
      simpleMeaning: 'The A allele is associated with higher HDL-C levels in population studies.',
    };

    expect(getSimpleFindingCopy(marker, translation).direction_label).toBe('Higher outcome association in studies');
  });

  it('strips trailing caveat clauses from authored Simple signals', () => {
    const copy = getSimpleFindingCopy(
      {
        gene: 'TCF7L2',
        variant_name: 'TCF7L2 glucose association marker',
        impact: 'Higher glucose susceptibility research signal',
        evidence_tier: 'B_replicated_common_marker',
        effect_direction: 'risk',
        clinical_confirmation_required: false,
        severity_class: 'moderate_risk',
        confirm_with: [],
      },
      {
        simpleImpact: 'Blood sugar and metabolism research context',
        simpleMeaning: 'This marker has been studied in glucose and insulin-related traits.',
        signal: 'This is a well-studied common association with type 2 diabetes risk, but it is not a diagnosis or a personal probability estimate.',
      },
    );

    expect(copy.signal).toBe('This is a well-studied common association with type 2 diabetes risk.');
  });

  it('does not relabel a trait marker as medication processing because of a PharmGKB enrichment', () => {
    const copy = getSimpleFindingCopy(
      {
        gene: 'TCF7L2',
        variant_name: 'TCF7L2 glucose association marker',
        impact: 'Higher glucose susceptibility research signal',
        evidence_tier: 'B_replicated_common_marker',
        effect_direction: 'risk',
        clinical_confirmation_required: false,
        severity_class: 'moderate_risk',
        confirm_with: [],
        pharmgkb: { drug: 'metformin', phenotype: 'drug dose response', evidence_level: '3' } as never,
      },
      {
        simpleImpact: 'Blood sugar and metabolism research context',
        simpleMeaning: 'This marker has been studied in glucose and insulin-related traits.',
        plainTitle: 'Blood sugar and metabolism research context',
      },
    );

    expect(copy.plain_title).toBe('Blood sugar and metabolism');
  });

  it('keeps the technical word marker out of Simple titles', () => {
    const titles = Object.values(LAYPERSON_MAP).map((translation) => getSimpleFindingTitle(translation.simpleImpact));
    expect(titles.some((title) => /\bmarker\b/i.test(title))).toBe(false);
    expect(titles.some((title) => /[-_]/.test(title))).toBe(false);
    expect(getSimpleFindingTitle('research-only marker')).toBe('Research only finding');
  });

  it('keeps dashboard and card next steps direction-aware and concise', () => {
    const base = {
      clinical_confirmation_required: false,
      severity_class: 'benign' as const,
      confirm_with: [],
    };

    expect(getSimpleNextStep({ ...base, effect_direction: 'context_dependent' })).toBe('Think about your food, medicines, and daily habits alongside this.');
    expect(getSimpleNextStep({ ...base, effect_direction: 'trait' })).toBe('Compare this with what you notice in your own body and life.');
    expect(getSimpleNextStep({ ...base, effect_direction: 'protective' })).toBe('Keep this as background information about your health.');
    expect(getSimpleNextStep({ ...base, effect_direction: 'risk', severity_class: 'low_risk' })).toBe('Compare this with your symptoms, health history, and lab results.');
    expect(getSimpleNextStep({ ...base, effect_direction: 'trait', clinical_confirmation_required: true })).toBe('Ask your doctor which test could confirm this.');
  });

  it('normalizes legacy translations into the complete Simple finding contract', () => {
    const copy = getSimpleFindingCopy(
      {
        evidence_tier: 'Tier B — replicated association',
        effect_direction: 'risk',
        clinical_confirmation_required: false,
        severity_class: 'moderate_risk',
        confirm_with: ['HbA1c'],
      },
      {
        simpleImpact: 'Blood sugar pathway',
        simpleMeaning: 'This marker is associated with insulin signaling. Pair it with measured glucose and HbA1c.',
      },
    );

    expect(copy).toEqual({
      plain_title: 'Blood sugar pathway',
      direction_label: 'Direction not established',
      signal: 'This marker is associated with insulin signaling.',
      why_it_matters: 'Pair it with measured glucose and HbA1c.',
      review_action: 'Ask about HbA1c.',
      evidence_label: 'Replicated research signal',
      is_fallback: false,
    });
  });

  it('prefers authored structured Simple fields and keeps evidence labels compact', () => {
    const copy = getSimpleFindingCopy(
      {
        evidence_tier: 'Tier A — clinical confirmation',
        effect_direction: 'risk',
        clinical_confirmation_required: true,
        severity_class: 'confirmation_required',
        confirm_with: ['validated testing'],
      },
      {
        simpleImpact: 'Technical legacy title',
        simpleMeaning: 'Legacy meaning that should not replace authored copy.',
        plainTitle: 'Medication safety signal',
        signal: 'A medication-related safety signal is present.',
        whyItMatters: 'It may affect how a specific medicine is reviewed.',
        reviewAction: 'Check the matching medication before use.',
        evidenceLabel: 'Clinical safety route',
      },
    );

    expect(copy).toMatchObject({
      plain_title: 'Medication safety signal',
      signal: 'This result may be linked to a stronger reaction to some medicines.',
      why_it_matters: 'It may affect how a specific medicine is reviewed.',
      review_action: 'Check the matching medication before use.',
      evidence_label: 'Clinical safety route',
    });
    expect(getSimpleEvidenceLabel('Tier E — exploratory')).toBe('Early or limited research');
  });

  it('makes named warfarin direction visible instead of using a generic response title', () => {
    const lower = getSimpleFindingCopy(
      {
        gene: 'VKORC1',
        variant_name: 'VKORC1 -1639G>A warfarin sensitivity marker',
        impact: 'Lower VKORC1 expression / lower warfarin dose requirement',
        interpretation: 'A-carriers generally require lower initial doses.',
        evidence_tier: 'A_pharmacogenomic_actionable',
        effect_direction: 'risk',
        clinical_confirmation_required: true,
        severity_class: 'confirmation_required',
        confirm_with: ['INR', 'clinical dosing algorithm'],
      },
      {
        simpleImpact: 'Warfarin response context',
        simpleMeaning: 'This DNA finding is one part of how warfarin response can vary.',
        plainTitle: 'Warfarin response context',
        signal: 'This DNA finding is one part of how warfarin response can vary.',
      },
    );

    expect(lower.plain_title).toBe('Warfarin dosing — may need a lower dose');
    expect(lower.direction_label).toBe('Lower-dose requirement tendency');
    expect(lower.signal).toContain('needing a lower dose of warfarin');
    expect(lower.why_it_matters).toContain('CYP2C9, VKORC1, and CYP4F2');
  });

  it('shows a higher-dose warfarin direction when the authored marker supports it', () => {
    const higher = getSimpleFindingCopy(
      {
        gene: 'CYP4F2',
        variant_name: 'CYP4F2 V433M warfarin dose marker',
        impact: 'Reduced vitamin K oxidation / higher warfarin dose requirement tendency',
        interpretation: 'The T allele can increase warfarin dose requirements modestly.',
        evidence_tier: 'A_pharmacogenomic_actionable',
        effect_direction: 'risk',
        clinical_confirmation_required: true,
        severity_class: 'confirmation_required',
        confirm_with: ['INR'],
      },
      {
        simpleImpact: 'Warfarin response context',
        simpleMeaning: 'This DNA finding is one part of how warfarin response can vary.',
      },
    );

    expect(higher.plain_title).toBe('Warfarin dosing — may need a higher dose');
    expect(higher.direction_label).toBe('Higher-dose requirement tendency');
  });

  it('does not call an undirected medication component a susceptibility finding', () => {
    const copy = getSimpleFindingCopy(
      {
        gene: 'CYP2C9',
        variant_name: 'Clinical PGx allele component',
        impact: 'Medication dose component',
        interpretation: 'A complete clinical result is needed.',
        evidence_tier: 'A_pharmacogenomic_actionable',
        effect_direction: 'risk',
        clinical_confirmation_required: true,
        severity_class: 'confirmation_required',
        confirm_with: ['clinical PGx panel'],
      },
      {
        simpleImpact: 'Medication processing context',
        simpleMeaning: 'This DNA finding may influence how some medicines are processed.',
      },
    );

    expect(copy.plain_title).toBe('CYP2C9 — this DNA spot does not show which way it points');
    expect(copy.direction_label).toBe('Direction not established');
  });

  it('keeps the ten audited PGx translations specific in Simple mode', () => {
    const cases = [
      ['rs35742686', 'CYP2D6', 'CYP2D6*3'],
      ['rs5030655', 'CYP2D6', 'CYP2D6*6'],
      ['rs56337013', 'CYP2C19', 'CYP2C19*5'],
      ['rs72558186', 'CYP2C19', 'CYP2C19*6'],
      ['rs72552267', 'CYP2C19', 'CYP2C19*7'],
      ['rs41291556', 'CYP2C19', 'CYP2C19*8'],
      ['rs11045819', 'SLCO1B1', 'SLCO1B1'],
      ['rs186364861', 'NUDT15', 'NUDT15'],
      ['rs1801280', 'NAT2', 'NAT2'],
      ['rs1799930', 'NAT2', 'NAT2'],
    ] as const;

    for (const [rsid, gene, pathway] of cases) {
      const translation = LAYPERSON_MAP[rsid];
      const copy = getSimpleFindingCopy({
        gene,
        variant_name: `${pathway} allele component`,
        impact: `${gene} reduced-function component`,
        evidence_tier: 'A_clinical_guideline',
        effect_direction: 'risk',
        clinical_confirmation_required: true,
        severity_class: 'confirmation_required',
        confirm_with: ['clinical PGx panel'],
        variant_type: 'pharmacogenomic_snp',
      }, translation);

      expect(copy.plain_title, rsid).toContain(gene);
      expect(copy.plain_title, rsid).not.toMatch(/medication processing context|medication safety context/i);
      expect(copy.signal, rsid).toContain(gene);
      expect(copy.review_action, rsid).toMatch(/PGx|testing/i);
    }
  });

  it('states NAT2 enzyme and drug-exposure directions without assigning phenotype from one SNP', () => {
    const tagCopy = LAYPERSON_MAP.rs1041983;
    expect(tagCopy.signal).toMatch(/synonymous/i);
    expect(tagCopy.signal).toMatch(/both faster and slower versions of the NAT2 gene/i);
    expect(tagCopy.signal).toMatch(/cannot show the direction/i);
    expect(tagCopy.direction).toBe('unresolved');

    for (const rsid of ['rs1801280', 'rs1799930', 'rs1799931']) {
      const translation = LAYPERSON_MAP[rsid];
      expect(translation?.signal, rsid).toMatch(/slows NAT2|slow acetylation|slower acetylation|acetylation/i);
      expect(translation?.signal, rsid).toMatch(/higher isoniazid and hydralazine levels in the blood at the same dose/i);
      expect(translation?.whyItMatters, rsid).toMatch(/higher isoniazid levels/i);
      expect(translation?.whyItMatters, rsid).toMatch(/higher hydralazine levels/i);
    }

    const nat2 = typedPgxMarkers.filter((marker) => marker.gene === 'NAT2');
    expect(nat2.find((marker) => marker.rsid === 'rs1041983')?.effect_direction).toBe('context_dependent');
    for (const marker of nat2) {
      expect(marker.report_copy, marker.rsid).toBeTruthy();
      if (marker.rsid === 'rs1041983') expect(marker.report_copy?.direction).toBe('unresolved');
      else expect(marker.report_copy?.direction).toBe('reduced');
    }
    const tag = nat2.find((marker) => marker.rsid === 'rs1041983')!;
    const tagTranslation = getLaypersonTranslation({
      rsid: tag.rsid,
      gene: tag.gene,
      variant_name: tag.variant_name,
      variant_type: tag.variant_type,
      impact: tag.impact,
      interpretation: tag.interpretation,
      raw_dna_limitation: tag.raw_dna_limitation ?? undefined,
      clinical_confirmation_required: true,
      report_copy: tag.report_copy,
    });
    expect(getSimpleDirectionLabel({
      gene: tag.gene,
      variant_name: tag.variant_name ?? undefined,
      variant_type: tag.variant_type,
      impact: tag.impact,
      interpretation: tag.interpretation,
      evidence_tier: tag.evidence_tier,
      effect_direction: tag.effect_direction,
      clinical_confirmation_required: true,
      severity_class: 'context_dependent',
      confirm_with: tag.confirm_with,
    }, tagTranslation)).toBe('Direction not established');

    for (const [rsid, direction, expectedSignal] of [
      ['rs1050829', 'context', /(?:usually normal on its own|normal-activity alone).*A−/i],
      ['rs368234815', 'context', /ΔG.*IFN-λ4.*(?:HCV|hepatitis C)/i],
    ] as const) {
      const marker = typedPgxMarkers.find((candidate) => candidate.rsid === rsid)!;
      const translation = getLaypersonTranslation({
        rsid: marker.rsid,
        gene: marker.gene,
        variant_name: marker.variant_name,
        variant_type: marker.variant_type,
        impact: marker.impact,
        interpretation: marker.interpretation,
        raw_dna_limitation: marker.raw_dna_limitation ?? undefined,
        clinical_confirmation_required: marker.clinical_confirmation_required ?? undefined,
        report_copy: marker.report_copy,
      });
      expect(translation.direction, rsid).toBe(direction);
      expect(translation.signal, rsid).toMatch(expectedSignal);
    }
  });

  it('uses copy delivered by an updated marker pack ahead of stale bundled wording', () => {
    const translation = getLaypersonTranslation({
      rsid: 'rs1041983',
      gene: 'NAT2',
      impact: 'Older generic wording',
      interpretation: 'Older generic wording',
      raw_dna_limitation: 'A full haplotype is needed.',
      clinical_confirmation_required: true,
      report_copy: {
        direction: 'unresolved',
        simple_impact: 'NAT2 direction unresolved from this SNP',
        simple_meaning: 'This synonymous marker occurs on haplotypes with different function; it cannot show faster or slower acetylation alone.',
        signal: 'This SNP does not establish the direction of NAT2 activity.',
      },
    });

    expect(translation.simpleImpact).toBe('NAT2 direction unresolved from this SNP');
    expect(translation.signal).toContain('does not establish the direction');
    expect(translation.simpleMeaning).not.toContain('Older generic wording');
  });

  it('keeps high-visibility medication and neurobiology findings specific', () => {
    const marker = (gene: string, variant_name: string, impact: string, effect_direction: 'risk' | 'context_dependent') => ({
      gene,
      variant_name,
      impact,
      evidence_tier: 'A_clinical_guideline',
      effect_direction,
      clinical_confirmation_required: gene === 'CYP2C9',
      severity_class: 'confirmation_required' as const,
      confirm_with: ['clinical review'],
      variant_type: gene === 'CYP2C9' ? 'pharmacogenomic_snp' : 'snp',
    });

    const cyp2c9 = getSimpleFindingCopy(
      marker('CYP2C9', 'CYP2C9*3 reduced-function warfarin marker', 'Reduced CYP2C9 enzyme clearance', 'risk'),
      LAYPERSON_MAP.rs1057910,
    );
    expect(cyp2c9.plain_title).toBe('CYP2C9*3 — slower breakdown of some medicines');
    expect(cyp2c9.signal).toContain('CYP2C9*3 version makes the CYP2C9 enzyme work less well');

    const maoa = getSimpleFindingCopy(
      marker('MAOA', 'MAOA coding variant', 'Lower monoamine oxidase A enzyme activity', 'context_dependent'),
      LAYPERSON_MAP.rs6323,
    );
    expect(maoa.plain_title).toBe('MAOA lower-activity stress-response signal');
    expect(maoa.signal).toContain('lower-activity MAOA');

    const drd3 = getSimpleFindingCopy(
      marker('DRD3', 'Ser9Gly', 'Dopamine D3 receptor binding/limbic reward candidate', 'context_dependent'),
      LAYPERSON_MAP.rs6280,
    );
    expect(drd3.plain_title).toBe('DRD3 Ser9Gly — direction not established');
    expect(drd3.signal).toContain('allele-specific direction for reward, medication response, or movement side effects is not established');
  });

  it('surfaces a bounded summary of the authored follow-up items', () => {
    const base = {
      clinical_confirmation_required: false,
      severity_class: 'benign' as const,
      confirm_with: [],
    };

    expect(getSimpleNextStep({
      ...base,
      effect_direction: 'risk',
      confirm_with: ['baseline serum tryptase', 'event tryptase', 'allergist/immunologist review', 'extra item'],
    })).toBe('Ask about baseline serum tryptase, event tryptase, or allergist/immunologist review (+1 more in details).');
    expect(getSimpleNextStep({
      ...base,
      effect_direction: 'risk',
      confirm_with: ['ferritin;'],
    })).toBe('Ask about ferritin.');
    expect(getSimpleNextStep({
      ...base,
      clinical_confirmation_required: true,
      effect_direction: 'risk',
      confirm_with: ['validated clinical laboratory test', 'genetic counseling'],
    })).toBe('Ask your doctor to confirm this with validated clinical laboratory test, or genetic counseling.');
    expect(getSimpleNextStep({
      ...base,
      effect_direction: 'risk',
      confirm_with: ['a very long authored follow-up label that should remain readable in the first-screen action queue', 'second check', 'third check'],
    })).toContain('more in details');
  });

  it('removes repeated actionability framing from secondary guidance text', () => {
    expect(getCompactGuidanceText(
      'Do not make this change unless symptoms, labs, or clinician guidance support it: Starting a restrictive diet',
    )).toBe('Starting a restrictive diet');
    expect(getCompactGuidanceText(
      'General low-risk option, not a genotype prescription: Eat a varied diet',
    )).toBe('Eat a varied diet');
    expect(getCompactGuidanceText(
      '• Consider only if symptoms, labs, or personal goals support it: Track the pattern\n• Confirm clinically before another step',
    )).toBe('• Track the pattern\n• Confirm clinically before another step');
  });

  it('rewrites long dietary prompts into concise Simple-view labels', () => {
    expect(getCompactGuidanceText(
      "Iron-containing foods that fit the person's diet while the reason for an abnormal iron result is clarified",
    )).toBe('Iron-rich foods, if they fit your diet');
    expect(getCompactGuidanceText(
      'Treating an iron-status marker as proof of iron deficiency, iron overload, or anemia',
    )).toBe("Don't treat an iron marker as a diagnosis");
    expect(getCompactGuidanceText(
      'Review measured Lp(a), ApoB, LDL-C, triglycerides, blood pressure, and family history together rather than reading one SNP in isolation',
    )).toBe('Review lipids, blood pressure, and family history together');
  });

  it('compacts supplement labels and attribution for Simple rows', () => {
    expect(getCompactSupplementName('Iron supplementation only after reviewing ferritin and clinician guidance'))
      .toBe('Iron supplementation');
    expect(getCompactSupplementName('Review calcium, vitamin D, magnesium, vitamin K, and any bone-health product against measured status'))
      .toBe('Bone-health supplement review');

    expect(getCompactSupplementReason(
      'Based on your TMPRSS6/TF variant (rs3811647); Discuss with a clinician or pharmacist before starting: Iron supplementation only after reviewing ferritin, and clinician or pharmacist guidance',
    )).toBe('Iron supplementation only after reviewing ferritin');
  });
});
