import { describe, expect, it } from 'vitest';
import {
  assayValidityAxis,
  classifyEligibility,
  disagreementsFor,
  evidenceTierAxis,
  indexClaimsByMarker,
  outputClassAxis,
  policyTierIndex,
  // @ts-expect-error plain ESM script helper without type declarations
} from './eligibilityAxes.mjs';

type Marker = Record<string, unknown>;
const classify = (marker: Marker, packId = 'core', scoringOutcome = 'scored') =>
  classifyEligibility(marker, { packId, scoringOutcome }) as Record<string, string>;
const disagreements = (marker: Marker, packId = 'core', scoringOutcome = 'scored'): string[] =>
  disagreementsFor(marker, classify(marker, packId, scoringOutcome));

describe('evidence tier axis', () => {
  it('maps the current letters to the vision tiers without inventing Tier 4', () => {
    expect(evidenceTierAxis({ evidence_tier: 'A_clinical_guideline' })).toBe('T1');
    expect(evidenceTierAxis({ evidence_tier: 'A_clinically_actionable_gene_panel' })).toBe('T1');
    expect(evidenceTierAxis({ evidence_tier: 'B_replicated_common_marker' })).toBe('T2');
    expect(evidenceTierAxis({ evidence_tier: 'B_polygenic_trait' })).toBe('T2_polygenic_context');
    expect(evidenceTierAxis({ evidence_tier: 'C_candidate_OR_mechanistic' })).toBe('T3');
    expect(evidenceTierAxis({ evidence_tier: 'D_research_only' })).toBe('T3');
    expect(evidenceTierAxis({ evidence_tier: 'Z_made_up' })).toBe('unclassified');
  });

  it('keeps guardrails orthogonal to evidence strength', () => {
    expect(evidenceTierAxis({ evidence_tier: 'A_clinical_guardrail' })).toBe('guardrail');
    expect(evidenceTierAxis({ evidence_tier: 'E_negative_evidence_or_gap' })).toBe('guardrail');
    expect(evidenceTierAxis({ evidence_tier: 'C_candidate_OR_mechanistic', variant_type: 'research_gap' })).toBe('guardrail');
  });
});

describe('assay validity axis', () => {
  it('never calls an array SNP validated without probe evidence', () => {
    expect(assayValidityAxis({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp' }, 'scored')).toBe('array_unvalidated');
    expect(assayValidityAxis({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp' }, 'scored_strand_verified')).toBe('array_unvalidated');
  });

  it('marks SNPs the engine refuses to score as orientation blocked', () => {
    expect(assayValidityAxis({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp' }, 'quarantined_strand')).toBe('array_orientation_blocked');
    expect(assayValidityAxis({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp' }, 'no_allele_set')).toBe('array_orientation_blocked');
  });

  it('routes constructs an array cannot observe to the assay they need', () => {
    expect(assayValidityAxis({ evidence_tier: 'A_clinically_actionable_gene_panel', variant_type: 'gene_panel' }, 'not_matchable')).toBe('sequencing_required');
    expect(assayValidityAxis({ evidence_tier: 'A_clinical_guideline', variant_type: 'star_allele' }, 'not_matchable')).toBe('sequencing_required');
    expect(assayValidityAxis({ evidence_tier: 'A_clinical_guideline', variant_type: 'hla_allele' }, 'not_matchable')).toBe('clinical_assay_required');
    expect(assayValidityAxis({ evidence_tier: 'C_candidate_OR_mechanistic', variant_type: 'proxy_snp' }, 'scored')).toBe('array_proxy');
    expect(assayValidityAxis({ evidence_tier: 'B_polygenic_trait', variant_type: 'prs_module' }, 'not_matchable')).toBe('model_required');
    expect(assayValidityAxis({ evidence_tier: 'E_negative_evidence_or_gap', variant_type: 'snp' }, 'scored')).toBe('not_applicable');
  });
});

describe('output class axis', () => {
  it('treats pharmacogenomic content as medication-related', () => {
    expect(outputClassAxis({ evidence_tier: 'A_clinical_guideline', variant_type: 'snp' }, 'pgx')).toBe('medication_related_statement');
    expect(outputClassAxis({ evidence_tier: 'A_clinical_guideline', variant_type: 'pharmacogenomic_snp' }, 'core')).toBe('medication_related_statement');
  });

  it('uses confirmation flags and authored actionability', () => {
    expect(outputClassAxis({ evidence_tier: 'B_replicated_common_marker', clinical_confirmation_required: true }, 'core')).toBe('confirm_then_discuss');
    expect(outputClassAxis({ evidence_tier: 'B_replicated_common_marker', clinical_actionability: { level: 'guideline_action' } }, 'core')).toBe('confirm_then_discuss');
    expect(outputClassAxis({ evidence_tier: 'C_candidate_OR_mechanistic' }, 'core')).toBe('context');
    expect(outputClassAxis({ evidence_tier: 'E_negative_evidence_or_gap' }, 'pgx')).toBe('guardrail');
  });
});

describe('classification and disagreements', () => {
  it('returns all four axes, reading actionability from either shape', () => {
    expect(classify({ evidence_tier: 'A_clinical_guideline', variant_type: 'snp', clinical_actionability: { level: 'confirm_then_discuss' } })).toEqual({
      evidence_tier: 'T1',
      assay_validity: 'array_unvalidated',
      output_class: 'confirm_then_discuss',
      actionability: 'confirm_then_discuss',
    });
    expect(classify({ evidence_tier: 'C_candidate_OR_mechanistic', variant_type: 'snp' }).actionability).toBe('not_stated');
  });

  it('flags a Tier 1 row without a confirmation requirement', () => {
    expect(disagreements({ evidence_tier: 'A_clinical_guideline', variant_type: 'snp' })).toContain('tier1_without_confirmation_flag');
    expect(disagreements({ evidence_tier: 'A_clinical_guideline', variant_type: 'snp', clinical_confirmation_required: true })).toEqual([]);
  });

  it('flags guideline actions, large effects and medication rows that lack their safeguards', () => {
    expect(disagreements({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp', clinical_actionability: { level: 'guideline_action' } })).toContain(
      'guideline_action_outside_tier1',
    );
    expect(disagreements({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp', effect_magnitude: 'large' })).toContain(
      'large_effect_without_checked_estimate',
    );
    expect(
      disagreements({
        evidence_tier: 'B_replicated_common_marker',
        variant_type: 'snp',
        effect_magnitude: 'large',
        effect_evidence: [{ verification_status: 'primary_source_checked' }],
      }),
    ).not.toContain('large_effect_without_checked_estimate');
    expect(disagreements({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp' }, 'pgx')).toContain(
      'medication_statement_without_confirmation',
    );
  });

  it('flags unobservable replicated SNPs and directional claims on exploratory evidence', () => {
    expect(disagreements({ evidence_tier: 'B_replicated_common_marker', variant_type: 'snp' }, 'core', 'quarantined_strand')).toContain(
      'replicated_snp_not_observable',
    );
    expect(disagreements({ evidence_tier: 'D_research_only', variant_type: 'snp', effect_direction: 'risk' })).toContain('directional_claim_on_tier3');
    expect(disagreements({ evidence_tier: 'D_research_only', variant_type: 'snp', effect_direction: 'context_dependent' })).toEqual([]);
  });

  it('flags tier labels the evidence policy does not define, only when the policy is supplied', () => {
    const marker = { evidence_tier: 'C_biohacker_hypothesis', variant_type: 'snp' };
    const axes = classify(marker);
    expect(axes.evidence_tier).toBe('T3');
    expect(disagreementsFor(marker, axes, new Set(['C_candidate_OR_mechanistic']))).toEqual(['tier_label_not_in_policy']);
    expect(disagreementsFor(marker, axes)).toEqual([]);
  });

  it('admits same-band aliases to canonical tiers and rejects malformed ones', () => {
    const index = policyTierIndex({
      tiers: { C_candidate_OR_mechanistic: 'x', B_replicated_common_marker: 'y' },
      tier_label_aliases: {
        C_biohacker_hypothesis: 'C_candidate_OR_mechanistic', // valid
        A_replicated_common_marker: 'B_replicated_common_marker', // crosses a letter band: display would disagree
        C_research_only: 'D_research_only', // target is not a canonical tier
        C_candidate_OR_mechanistic: 'B_replicated_common_marker', // canonical tiers cannot be re-pointed
      },
    }) as Map<string, string>;
    expect(index.get('C_biohacker_hypothesis')).toBe('C_candidate_OR_mechanistic');
    expect(index.get('C_candidate_OR_mechanistic')).toBe('C_candidate_OR_mechanistic');
    expect(index.has('A_replicated_common_marker')).toBe(false);
    expect(index.has('C_research_only')).toBe(false);

    const aliased = { evidence_tier: 'C_biohacker_hypothesis', variant_type: 'snp' };
    expect(disagreementsFor(aliased, classify(aliased), index)).toEqual([]);
    const crossBand = { evidence_tier: 'A_replicated_common_marker', variant_type: 'snp', clinical_confirmation_required: true };
    expect(disagreementsFor(crossBand, classify(crossBand), index)).toEqual(['tier_label_not_in_policy']);
  });

  it('treats a missing or empty alias table as no aliases', () => {
    expect([...(policyTierIndex({ tiers: { D_research_only: 'x' } }) as Map<string, string>).keys()]).toEqual(['D_research_only']);
    expect((policyTierIndex(null) as Map<string, string>).size).toBe(0);
  });
});

describe('research-registry links', () => {
  const claims = [
    { id: 'C-B', verification: 'local', markers: ['rs1', 'rs2'] },
    { id: 'C-A', verification: 'external', markers: ['rs1'] },
    { id: 'C-NONE', verification: 'local' },
  ];

  it('indexes claims by the rsIDs they name, in stable id order', () => {
    const index = indexClaimsByMarker(claims) as Map<string, { id: string; verification: string }[]>;
    expect(index.get('rs1')?.map((claim) => claim.id)).toEqual(['C-A', 'C-B']);
    expect(index.get('rs2')?.map((claim) => claim.id)).toEqual(['C-B']);
    expect(index.has('rs3')).toBe(false);
  });

  it('flags a marker whose registry record includes a claim not read from its source', () => {
    const index = indexClaimsByMarker(claims) as Map<string, { id: string; verification: string }[]>;
    const marker = { evidence_tier: 'B_replicated_common_marker', variant_type: 'snp', rsid: 'rs1' };
    expect(disagreementsFor(marker, classify(marker), null, index.get('rs1'))).toEqual(['registry_claim_not_local']);
    expect(disagreementsFor(marker, classify(marker), null, index.get('rs2'))).toEqual([]);
    expect(disagreementsFor(marker, classify(marker))).toEqual([]);
  });
});
