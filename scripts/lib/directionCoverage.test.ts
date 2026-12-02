import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script helper without type declarations
import { classifyDirection } from './directionCoverage.mjs';

type Marker = Record<string, unknown>;
const classify = (marker: Marker): string => classifyDirection(marker);

describe('direction coverage classification', () => {
  it('prefers a source-checked effect size, then a curator-authored direction', () => {
    expect(classify({ effect_evidence: [{ verification_status: 'primary_source_checked', estimate: 1.4 }], interpretation: 'x' })).toBe('quantified');
    expect(classify({ effect_evidence: [{ verification_status: 'unverified', estimate: 1.4 }], report_copy: { direction: 'lower' }, interpretation: 'x' })).toBe('structured');
  });

  it('does not count an unchecked effect size as quantified', () => {
    expect(classify({ effect_evidence: [{ verification_status: 'unverified', estimate: 2 }], interpretation: 'Associated with something.' })).toBe('generic');
  });

  it('treats an explicitly unresolved direction as honest but not directional', () => {
    expect(classify({ report_copy: { direction: 'unresolved' }, interpretation: 'x' })).toBe('explicit_unresolved');
    expect(classify({ interpretation: 'The effect direction is not established for this marker.', effect_direction: 'risk' })).toBe('explicit_unresolved');
    expect(classify({ interpretation: 'Depends on diet.', effect_direction: 'context_dependent' })).toBe('explicit_unresolved');
  });

  it('accepts a specific change word in the interpretation as prose direction', () => {
    expect(classify({ interpretation: 'The T allele is a replicated triglyceride-raising allele.', effect_direction: 'risk' })).toBe('prose_direction');
    expect(classify({ interpretation: 'CYP2C19*4 is a no-function allele.', effect_direction: 'risk' })).toBe('prose_direction');
    expect(classify({ interpretation: 'Lowers enzyme activity.', effect_direction: 'risk' })).toBe('prose_direction');
  });

  it('flags the vague wording the product is trying to remove', () => {
    expect(classify({ interpretation: 'This gene is associated with metabolism.', effect_direction: 'risk' })).toBe('generic');
  });

  it('treats a trait marker that maps its allele to a named category as complete, but not a vague one', () => {
    expect(classify({ effect_direction: 'trait', interpretation: 'KEL rs8176058 distinguishes the common K and k sequence alleles.' })).toBe('categorical_trait');
    expect(classify({ effect_direction: 'trait', interpretation: 'ESR1 variants have candidate-study links to PMDD.' })).toBe('generic');
    expect(classify({ effect_direction: 'risk', interpretation: 'This gene is associated with metabolism.' })).toBe('generic');
  });

  it('leaves deliberate no-claim markers out of the worklist', () => {
    expect(classify({ interpretation: 'Research gap.', effect_direction: 'no_claim' })).toBe('guardrail');
  });
});
