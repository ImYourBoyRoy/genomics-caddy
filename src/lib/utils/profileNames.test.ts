import { describe, expect, it } from 'vitest';
import { friendlyProfileName, profileDisplayName, profileDisplayNames } from './profileNames';

describe('friendlyProfileName', () => {
  it.each([
    ['Pat_AncestryDNA', 'Pat'],
    ['Lee_Park_DNA', 'Lee Park'],
    ['AvaLynn-ancestry', 'AvaLynn'],
    ['NoraAncestryDNA', 'Nora'],
    ['kai_Ancestry', 'Kai'],
    ['Quinn_DNA', 'Quinn'],
    ['Sam_23andMe.txt', 'Sam'],
    ['Alex raw data', 'Alex'],
  ])('turns %s into %s', (stored, shown) => {
    expect(friendlyProfileName(stored)).toBe(shown);
  });

  it('keeps the stored name when nothing sensible is left', () => {
    expect(friendlyProfileName('DNA')).toBe('DNA');
    expect(friendlyProfileName('Ancestry_DNA')).toBe('Ancestry');
    expect(friendlyProfileName('   ')).toBe('   ');
    expect(friendlyProfileName('Mia')).toBe('Mia');
  });

  it('never removes a source word from the middle of a name', () => {
    expect(friendlyProfileName('Data_Dan')).toBe('Data Dan');
  });
});

describe('profileDisplayNames', () => {
  it('keeps the stored names when two profiles would draw the same name', () => {
    const names = profileDisplayNames([
      { id: 1, name: 'Pat_AncestryDNA' },
      { id: 2, name: 'Pat_23andMe' },
      { id: 3, name: 'Jo_DNA' },
    ]);
    expect(names.get(1)).toBe('Pat_AncestryDNA');
    expect(names.get(2)).toBe('Pat_23andMe');
    expect(names.get(3)).toBe('Jo');
  });

  it('names one profile among the others, and one that is not in the list', () => {
    const all = [{ id: 1, name: 'Pat_AncestryDNA' }];
    expect(profileDisplayName(all[0], all)).toBe('Pat');
    expect(profileDisplayName({ id: 9, name: 'Ana_DNA' }, all)).toBe('Ana');
  });
});
