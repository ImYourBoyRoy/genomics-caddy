import { describe, expect, it } from 'vitest';
import { buildClinicalHandoffMarkdown } from './aiExport';
import type { PersonalSafetyContext } from './personalSafetyContext';

describe('clinical handoff export', () => {
  it('includes structured cycle and hormone context as self-reported, non-genetic context', () => {
    const personalSafetyContext: PersonalSafetyContext = {
      medications: [],
      supplements: [],
      allergies: [],
      symptoms: [],
      labObservations: [],
      dietaryProfile: {
        hard_exclusions: ['pork'],
        allergies_confirmed: ['fish'],
        allergies_suspected: [],
        religious_cultural_profiles: ['halal_compatible'],
        ethical_preference_profiles: [],
        medical_diet_profiles: [],
        goals: ['PMDD_cycle'],
      },
      reproductiveIntake: {
        active_ingredients: 'norethindrone 0.35 mg',
        symptom_onset_timing: 'at the end of the luteal phase',
        question_or_belief_to_verify: 'I think estrogen spikes; please verify',
        clinical_questions_or_findings: 'possible adenomyosis; ask about appropriate evaluation',
      },
      cycleDiary: [{
        id: 'day-1',
        values: {
          entry_date: '2026-08-01',
          mood_behavior_score: '3',
          mood_behavior_notes: 'needs quiet',
        },
      }],
    };

    const markdown = buildClinicalHandoffMarkdown(
      [],
      { name: 'Example', genetic_sex: 'unknown' } as never,
      'test-model',
      {},
      personalSafetyContext,
      'system prompt',
      { sections: [] },
    );

    expect(markdown).toContain('Structured cycle and hormone context (self-reported)');
    expect(markdown).toContain('Explicit food requirements (self-reported)');
    expect(markdown).toContain('pork');
    expect(markdown).toContain('fish');
    expect(markdown).toContain('Active ingredient(s) exactly as labeled');
    expect(markdown).toContain('norethindrone 0.35 mg');
    expect(markdown).toContain('possible adenomyosis');
    expect(markdown).not.toContain('does not establish a diagnosis');
    expect(markdown).toContain('Daily cycle and symptom diary (self-reported)');
    expect(markdown).toContain('needs quiet');
    expect(markdown).toContain('Missing diary days are unrecorded, not symptom-free.');
  });

  it('exports sex as Male, Female, or Unknown when stored data uses a legacy description', () => {
    const markdown = buildClinicalHandoffMarkdown(
      [],
      { name: 'Example', genetic_sex: 'Male-like (XY chromosome pattern)' } as never,
      'test-model',
      {},
      undefined,
      'system prompt',
      { sections: [] },
    );

    expect(markdown).toContain('* **Sex (DNA):** Male');
    expect(markdown).not.toContain('Male-like');
  });

  it('includes the raw calls behind each listed finding in the consultation handoff', () => {
    const markdown = buildClinicalHandoffMarkdown(
      [],
      { name: 'Example', genetic_sex: 'unknown' } as never,
      'test-model',
      {},
      undefined,
      'system prompt without a genotype section',
      {
        sections: [{
          name: 'Technical findings',
          markers: [{
            rsid: 'rs-raw',
            gene: 'RAW1',
            user_genotype: 'AG',
            normalized_genotype: 'AG',
            effect_allele: 'G',
            effect_count: 1,
            severity_class: 'moderate_risk',
            clinical_confirmation_required: true,
            interpretation_allowed: true,
          }],
        }],
      },
    );

    expect(markdown).toContain('## Exact raw genotype calls');
    expect(markdown).toContain('raw call: AG');
  });

  it('keeps unrelated and not-evaluated calls out of the handoff', () => {
    const base = {
      effect_allele: 'G',
      effect_count: 1,
      severity_class: 'moderate_risk',
      clinical_confirmation_required: true,
      interpretation_allowed: true,
    };
    const markdown = buildClinicalHandoffMarkdown(
      [],
      { name: 'Example', genetic_sex: 'unknown' } as never,
      'test-model',
      {},
      undefined,
      'system prompt',
      {
        sections: [{
          name: 'Technical findings',
          markers: [
            { ...base, rsid: 'rs-listed', gene: 'LISTED1', user_genotype: 'AG', normalized_genotype: 'AG' },
            { rsid: 'rs-unrelated', gene: 'UNREL1', user_genotype: 'TT', normalized_genotype: 'TT', severity_class: 'benign', effect_count: 0 },
            {
              ...base,
              rsid: 'rs-not-evaluated',
              gene: 'NOEVAL1',
              user_genotype: 'CC',
              normalized_genotype: 'CC',
              effect_count: null,
              severity_class: 'not_evaluated',
              interpretation_allowed: false,
            },
          ],
        }],
      },
    );

    expect(markdown).toContain('rs-listed');
    expect(markdown).toContain('raw call: AG');
    expect(markdown).not.toContain('rs-unrelated');
    expect(markdown).not.toContain('rs-not-evaluated');
    expect(markdown).not.toContain('raw call: TT');
    expect(markdown).not.toContain('raw call: CC');
  });

  it('labels AI replies as generated text and avoids outdated or informal framing', () => {
    const markdown = buildClinicalHandoffMarkdown(
      [{ role: 'user', content: 'Question' }, { role: 'assistant', content: 'Answer' }],
      { name: 'Example', genetic_sex: 'unknown' } as never,
      'test-model',
      {},
      undefined,
      'system prompt',
      { sections: [] },
    );

    expect(markdown).toContain('The replies below are AI-generated text');
    expect(markdown).not.toMatch(/biohack/i);
    expect(markdown).not.toContain('GPT-4o');
    expect(markdown).not.toContain('Claude 3.5');
    expect(markdown).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
