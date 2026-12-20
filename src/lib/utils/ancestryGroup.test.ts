import { describe, expect, it } from 'vitest';
import {
  ANCESTRY_GROUPS,
  ANCESTRY_HINT,
  ANCESTRY_OPTIONS,
  ancestryGroupFor,
  ancestryLabel,
  normalizeStoredAncestry,
} from './ancestryGroup';

describe('ancestry background choices', () => {
  it('offers "Not sure" first and exactly the five plain-language groups', () => {
    expect(ANCESTRY_OPTIONS.map((option) => option.label)).toEqual([
      'Not sure',
      'European',
      'African',
      'East Asian',
      'South Asian',
      'Latin American or mixed',
    ]);
    expect(ANCESTRY_OPTIONS[0].value).toBe('');
    expect(ANCESTRY_OPTIONS.slice(1).map((option) => option.value)).toEqual(['EUR', 'AFR', 'EAS', 'SAS', 'AMR']);
    expect([...ANCESTRY_GROUPS]).toEqual(['EUR', 'AFR', 'EAS', 'SAS', 'AMR']);
  });

  it('maps a stored choice to the summary group code and "Not sure" to null', () => {
    expect(ancestryGroupFor('')).toBeNull();
    expect(ancestryGroupFor(undefined)).toBeNull();
    expect(ancestryGroupFor(null)).toBeNull();
    expect(ancestryGroupFor('eur')).toBeNull();
    expect(ancestryGroupFor('nonsense')).toBeNull();
    for (const group of ANCESTRY_GROUPS) expect(ancestryGroupFor(group)).toBe(group);
  });

  it('keeps only valid codes when reading back from storage', () => {
    expect(normalizeStoredAncestry('AMR')).toBe('AMR');
    expect(normalizeStoredAncestry(7)).toBe('');
    expect(normalizeStoredAncestry({})).toBe('');
  });

  it('labels every stored value in plain words', () => {
    expect(ancestryLabel('')).toBe('Not sure');
    expect(ancestryLabel('AMR')).toBe('Latin American or mixed');
    expect(ancestryLabel('bogus')).toBe('Not sure');
  });

  it('states that it is the person\'s own choice and is never guessed from DNA', () => {
    expect(ANCESTRY_HINT).toBe(
      'Used only to show how common a result is for people like you. It is your own choice and never guessed from your DNA.',
    );
  });
});
