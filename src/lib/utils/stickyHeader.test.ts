import { describe, expect, it } from 'vitest';
import { headerScrollAway, MIN_STRIP_PX, type HeaderGeometry } from './stickyHeader';

// Numbers are header-relative pixels, like a 700px-wide window: a 12px top padding, a 40px name row, then the sub-bar.
const explore: HeaderGeometry = { scrolls: false, headerHeight: 98, stripTop: 61 };

describe('headerScrollAway', () => {
  it('is 0 on the Report, whose header is static', () => {
    expect(headerScrollAway({ ...explore, scrolls: true })).toBe(0);
  });

  it('keeps only the sub-bar on a tab that has one (Explore, Profile, More)', () => {
    expect(headerScrollAway(explore)).toBe(61);
  });

  it('keeps the profile name row on a tab without a sub-bar', () => {
    expect(headerScrollAway({ ...explore, headerHeight: 57, stripTop: null })).toBe(0);
  });

  it('never hides so much that less than a usable strip remains', () => {
    const away = headerScrollAway({ ...explore, headerHeight: 60, stripTop: 59 });
    expect(60 - away).toBeGreaterThanOrEqual(MIN_STRIP_PX);
    expect(headerScrollAway({ ...explore, headerHeight: 10, stripTop: 9 })).toBe(0);
  });

  it('rounds to whole pixels so no sliver of the hidden row peeks out', () => {
    expect(Number.isInteger(headerScrollAway({ ...explore, stripTop: 55.6 }))).toBe(true);
  });
});
