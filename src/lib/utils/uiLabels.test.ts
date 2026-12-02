import { describe, expect, it } from 'vitest';
import { formatGeneticSexLabel, formatProfileSexLabel, normalizeUiLabel } from './uiLabels';

describe('UI label normalization', () => {
  it('treats emoji and punctuation as presentation details', () => {
    expect(normalizeUiLabel('🏥 Clinical')).toBe('clinical');
    expect(normalizeUiLabel('Data & updates')).toBe('data updates');
  });

  it('keeps labels deterministic across whitespace and case changes', () => {
    expect(normalizeUiLabel('  Highest   Priority FIRST  ')).toBe('highest priority first');
  });

  it('uses concise sex labels while preserving inconclusive DNA states', () => {
    expect(formatGeneticSexLabel('Female-like (XX chromosome pattern; no Y calls observed)')).toBe('Female');
    expect(formatGeneticSexLabel('Female')).toBe('Female');
    expect(formatGeneticSexLabel('Male')).toBe('Male');
    expect(formatGeneticSexLabel('Unknown (Y chromosome not observed)')).toBe('Unknown');
    expect(formatGeneticSexLabel('Uncertain (limited sex-chromosome calls)')).toBe('Inconclusive');
    expect(formatGeneticSexLabel('Inconclusive (mixed X/Y chromosome calls)')).toBe('Inconclusive');
    expect(formatGeneticSexLabel('XX chromosome pattern; no Y calls observed')).toBe('Unknown');
  });

  it('uses a manual profile sex correction without treating anatomy as sex', () => {
    expect(formatProfileSexLabel('Female-like (XX chromosome pattern)')).toBe('Female');
    expect(formatProfileSexLabel('Male-like (XY chromosome pattern)')).toBe('Male');
    expect(formatProfileSexLabel('Inconclusive (mixed X/Y chromosome calls)')).toBe('Unknown');
    expect(formatProfileSexLabel('Inconclusive (mixed X/Y chromosome calls)', 'female')).toBe('Female');
    expect(formatProfileSexLabel('Female-like (XX chromosome pattern)', 'male')).toBe('Male');
    expect(formatProfileSexLabel('Male-like (XY chromosome pattern)', 'other')).toBe('Male');
  });
});
