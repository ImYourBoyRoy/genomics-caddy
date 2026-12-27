import { describe, expect, it } from 'vitest';
import { keepOneOpen, withSectionCollapsed } from './sectionAccordion';

const openNames = (state: Record<string, boolean>) => Object.keys(state).filter((name) => state[name] === false);

describe('one open health area at a time', () => {
  it('closes the open section when another one opens', () => {
    const state = withSectionCollapsed({ a: false, b: true, c: true }, 'c', false);
    expect(state).toEqual({ a: true, b: true, c: false });
  });

  it('can close the open section and leave none open', () => {
    expect(openNames(withSectionCollapsed({ a: false, b: true }, 'a', true))).toEqual([]);
  });

  it('opens a section it has not seen before', () => {
    expect(openNames(withSectionCollapsed({ a: false }, 'new', false))).toEqual(['new']);
  });

  it('reduces several saved open sections to the first in report order', () => {
    expect(openNames(keepOneOpen({ c: false, b: false, a: true }, ['a', 'b', 'c']))).toEqual(['b']);
    expect(openNames(keepOneOpen({ a: true, b: true }, ['a', 'b']))).toEqual([]);
  });

  it('does not change the state it is given', () => {
    const state = { a: false, b: true };
    withSectionCollapsed(state, 'b', false);
    keepOneOpen(state, ['a', 'b']);
    expect(state).toEqual({ a: false, b: true });
  });
});
