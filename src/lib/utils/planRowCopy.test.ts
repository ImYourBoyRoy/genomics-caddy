import { describe, expect, it } from 'vitest';
import { plainGeneLine, plainLabTier, plainTestName } from './planRowCopy';

describe('plainTestName', () => {
  it('gives short jargon a plain sentence-case name with the clinical term in brackets', () => {
    expect(plainTestName('serum ferritin')).toBe('Ferritin blood test (iron stores)');
    expect(plainTestName('clinical PGx/drug monitoring')).toBe('Medicine-gene test and drug level checks (clinical PGx)');
    expect(plainTestName('B12/MMA')).toContain('Vitamin B12');
    expect(plainTestName('spirometry')).toBe('Spirometry (a breathing test)');
  });

  it('is not case sensitive for the lookup and trims spaces', () => {
    expect(plainTestName('  Serum Ferritin ')).toBe('Ferritin blood test (iron stores)');
  });

  it('puts a capital on a lowercase first word that is not mapped, and leaves gene-style and acronym starts alone', () => {
    expect(plainTestName('colonoscopy plan')).toBe('Colonoscopy plan');
    expect(plainTestName('eGFR/creatinine and urine albumin')).toBe('eGFR/creatinine and urine albumin');
    expect(plainTestName('hs-CRP repeated when well')).toBe('hs-CRP repeated when well');
    expect(plainTestName('tTG-IgA and total IgA blood tests')).toBe('tTG-IgA and total IgA blood tests');
  });

  it('leaves a full plain phrase (the lab catalogue names) as it is', () => {
    const name = 'Ferritin (a measure of your iron stores)';
    expect(plainTestName(name)).toBe(name);
    expect(plainTestName('')).toBe('');
  });

  it('never returns a name that starts with a lowercase letter for a plain word', () => {
    for (const raw of ['fasting insulin', 'thyroid labs', 'liver enzymes', 'lipid panel', 'sleep study if indicated', 'urinalysis']) {
      expect(plainTestName(raw).charAt(0)).toBe(plainTestName(raw).charAt(0).toUpperCase());
    }
  });
});

describe('plainLabTier', () => {
  it('turns the data keys into words a reader uses', () => {
    expect(plainLabTier('counselor')).toBe('Talk to a genetic counselor first');
    expect(plainLabTier('discuss')).toBe('Bring this up at a routine visit');
    expect(plainLabTier('optional')).toBe('Optional, or if you have symptoms');
    for (const tier of ['counselor', 'discuss', 'optional']) {
      expect(plainLabTier(tier)).not.toBe(tier);
    }
  });

  it('passes an unknown label through as written', () => {
    expect(plainLabTier('Higher signal')).toBe('Higher signal');
    expect(plainLabTier('')).toBe('');
  });
});

describe('plainGeneLine', () => {
  it('names the genes in a short sentence part', () => {
    expect(plainGeneLine(['HFE'])).toBe('Gene: HFE');
    expect(plainGeneLine(['HFE', 'TMPRSS6'])).toBe('Genes: HFE, TMPRSS6');
    expect(plainGeneLine(['A', 'B', 'C', 'D', 'E', 'F'])).toBe('Genes: A, B, C, D and 2 more');
    expect(plainGeneLine([])).toBe('');
    expect(plainGeneLine(['', ' '])).toBe('');
  });
});
