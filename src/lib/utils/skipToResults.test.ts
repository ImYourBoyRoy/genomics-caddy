import { describe, expect, it } from 'vitest';
import { pickSkipTarget, skipToResults, SKIP_TARGET_ID } from './skipToResults';

function fakeElement(attrs: Record<string, string> = {}, inner: HTMLElement | null = null) {
  const calls: string[] = [];
  const el = {
    attrs: { ...attrs },
    calls,
    selectors: [] as string[],
    hasAttribute(name: string) {
      return name in this.attrs;
    },
    setAttribute(name: string, value: string) {
      this.attrs[name] = value;
    },
    focus() {
      calls.push('focus');
    },
    querySelector(selector: string) {
      this.selectors.push(selector);
      return inner;
    },
  };
  return el as typeof el & HTMLElement;
}

describe('skip to results target', () => {
  it('prefers the first heading inside the open tab panel', () => {
    const heading = fakeElement();
    const main = fakeElement({ tabindex: '-1' }, heading);
    expect(pickSkipTarget(main)).toBe(heading);
    expect(main.selectors[0]).toContain('.tab-content');
    expect(main.selectors[0]).toContain('h1');
  });

  it('falls back to the main area while the panel has no heading', () => {
    const main = fakeElement({ tabindex: '-1' });
    expect(pickSkipTarget(main)).toBe(main);
    expect(pickSkipTarget(null)).toBeNull();
  });

  it('focuses the heading and makes it focusable without adding a tab stop', () => {
    const heading = fakeElement();
    const main = fakeElement({ tabindex: '-1' }, heading);
    const asked: string[] = [];
    const doc = { getElementById: (id: string) => (asked.push(id), main) } as Pick<Document, 'getElementById'>;
    expect(skipToResults(doc)).toBe(heading);
    expect(asked).toEqual([SKIP_TARGET_ID]);
    expect(heading.attrs.tabindex).toBe('-1');
    expect(heading.calls).toEqual(['focus']);
    expect(main.calls).toEqual([]);
  });

  it('keeps an existing tabindex and does nothing without a main area', () => {
    const main = fakeElement({ tabindex: '-1' });
    const doc = { getElementById: () => main } as unknown as Pick<Document, 'getElementById'>;
    expect(skipToResults(doc)).toBe(main);
    expect(main.attrs.tabindex).toBe('-1');
    expect(skipToResults({ getElementById: () => null })).toBeNull();
  });
});
