import { describe, expect, it } from 'vitest';
import { headerScrollAway, MIN_STRIP_PX, type HeaderGeometry } from './stickyHeader';

// Numbers are header-relative pixels, like a 700px-wide window: a 12px top padding, a 40px name row, then the tab bar.
const stackedPlan: HeaderGeometry = {
  scrolls: false,
  headerHeight: 101,
  tabsTop: 56,
  summaryBottom: 52,
  stripTop: null,
};

describe('headerScrollAway', () => {
  it('is 0 on the Report, whose header is static', () => {
    expect(headerScrollAway({ ...stackedPlan, scrolls: true })).toBe(0);
    expect(headerScrollAway({ ...stackedPlan, scrolls: true, stripTop: 100 })).toBe(0);
  });

  it('lets the profile name row scroll away on a single-view tab and keeps the tab bar', () => {
    expect(headerScrollAway(stackedPlan)).toBe(56);
  });

  it('keeps the whole row when the name and the tab bar share one line', () => {
    expect(headerScrollAway({ ...stackedPlan, headerHeight: 57, tabsTop: 12, summaryBottom: 52 })).toBe(0);
  });

  it('keeps only the sub-bar on a tab that has one (Explore, Profile, More)', () => {
    const explore: HeaderGeometry = { ...stackedPlan, headerHeight: 142, stripTop: 105 };
    expect(headerScrollAway(explore)).toBe(105);
    // Same on one shared line: the main bar scrolls away too.
    expect(headerScrollAway({ ...explore, headerHeight: 98, tabsTop: 12, stripTop: 61 })).toBe(61);
  });

  it('never hides so much that less than a usable strip remains', () => {
    const away = headerScrollAway({ ...stackedPlan, headerHeight: 60, stripTop: 59 });
    expect(60 - away).toBeGreaterThanOrEqual(MIN_STRIP_PX);
    expect(headerScrollAway({ ...stackedPlan, headerHeight: 10, stripTop: 9 })).toBe(0);
  });

  it('rounds to whole pixels so no sliver of the hidden row peeks out', () => {
    expect(Number.isInteger(headerScrollAway({ ...stackedPlan, tabsTop: 55.6, summaryBottom: 52.2 }))).toBe(true);
  });
});
