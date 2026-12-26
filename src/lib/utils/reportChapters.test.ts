import { describe, expect, it } from 'vitest';
import {
  REPORT_CHAPTERS,
  REPORT_CHAPTER_IDS,
  allChaptersOpen,
  allCollapsibleOpen,
  buildChapterList,
  chapterBodyId,
  chapterCountLabel,
  chapterDefinition,
  chapterDomId,
  chapterStorageKey,
  defaultChapterOpen,
  parseChapterOpen,
  readChapterOpen,
  withAllChapters,
  withChapterOpen,
  writeChapterOpen,
} from './reportChapters';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('report chapter map', () => {
  it('lists the chapters in reading order with one plain sentence each', () => {
    expect(REPORT_CHAPTERS.map((chapter) => chapter.id)).toEqual([...REPORT_CHAPTER_IDS]);
    expect(REPORT_CHAPTER_IDS).toEqual([
      'summary', 'review', 'health', 'food', 'movement', 'labs', 'databases', 'markers', 'reference',
    ]);
    for (const chapter of REPORT_CHAPTERS) {
      expect(chapter.purpose.trim().length, chapter.id).toBeGreaterThan(10);
      expect(chapter.purpose.split('. ').length, `${chapter.id} is one sentence`).toBe(1);
      expect(chapter.purpose.endsWith('.'), chapter.id).toBe(true);
    }
  });

  it('opens only Your summary and Review first by default, and never lets Review first collapse', () => {
    const open = defaultChapterOpen();
    expect(open.review).toBe(true);
    expect(open.summary).toBe(true);
    expect(chapterDefinition('summary').collapsible).toBe(true);
    expect(REPORT_CHAPTER_IDS[0]).toBe('summary');
    expect(REPORT_CHAPTER_IDS[1]).toBe('review');
    for (const chapter of REPORT_CHAPTERS.filter((entry) => entry.id !== 'review' && entry.id !== 'summary')) {
      expect(open[chapter.id], chapter.id).toBe(false);
      expect(chapter.collapsible, chapter.id).toBe(true);
    }
    expect(chapterDefinition('review').collapsible).toBe(false);
    expect(withChapterOpen(open, 'review', false).review).toBe(true);
  });

  it('builds stable DOM ids for the region and its body', () => {
    expect(chapterDomId('food')).toBe('report-chapter-food');
    expect(chapterBodyId('food')).toBe('report-chapter-body-food');
  });

  it('formats counts with the chapter unit', () => {
    expect(chapterCountLabel('markers', 1)).toBe('1 marker');
    expect(chapterCountLabel('markers', 1234)).toBe('1,234 markers');
    expect(chapterCountLabel('food', 0)).toBe('0 ideas');
  });
});

describe('chapter open state', () => {
  it('opens and closes one chapter without touching the others', () => {
    const next = withChapterOpen(defaultChapterOpen(), 'labs', true);
    expect(next.labs).toBe(true);
    expect(next.food).toBe(false);
    expect(withChapterOpen(next, 'labs', false).labs).toBe(false);
  });

  it('expands and collapses all while keeping Review first open', () => {
    const open = withAllChapters(defaultChapterOpen(), true);
    expect(Object.values(open).every(Boolean)).toBe(true);
    const closed = withAllChapters(open, false);
    expect(closed.review).toBe(true);
    expect(REPORT_CHAPTERS.filter((c) => c.id !== 'review').every((c) => closed[c.id] === false)).toBe(true);
    expect(closed.summary).toBe(false);
    expect(allChaptersOpen()).toEqual(open);
  });

  it('reports whether every shown chapter is open, ignoring the ones that are not shown', () => {
    const state = withChapterOpen(defaultChapterOpen(), 'food', true);
    expect(allCollapsibleOpen(state)).toBe(false);
    expect(allCollapsibleOpen(state, ['review', 'food'])).toBe(true);
    expect(allCollapsibleOpen(defaultChapterOpen(), ['review'])).toBe(true);
  });
});

describe('chapter persistence per profile', () => {
  it('scopes the key to the profile and versions it', () => {
    expect(chapterStorageKey(7)).toBe('report-chapters-v1-7');
    expect(chapterStorageKey(8)).not.toBe(chapterStorageKey(7));
  });

  it('round-trips what the reader opened', () => {
    const storage = memoryStorage();
    const state = withChapterOpen(withChapterOpen(defaultChapterOpen(), 'food', true), 'markers', true);
    writeChapterOpen(storage, 3, state);
    expect(readChapterOpen(storage, 3)).toEqual(state);
    // Another profile starts from the defaults.
    expect(readChapterOpen(storage, 4)).toEqual(defaultChapterOpen());
  });

  it('never stores the always-open chapter', () => {
    const storage = memoryStorage();
    writeChapterOpen(storage, 1, defaultChapterOpen());
    expect(JSON.parse(storage.data.get(chapterStorageKey(1)) ?? '{}')).not.toHaveProperty('review');
  });

  it('falls back to the defaults for damaged or hostile values', () => {
    expect(parseChapterOpen(null)).toEqual(defaultChapterOpen());
    expect(parseChapterOpen('not json')).toEqual(defaultChapterOpen());
    expect(parseChapterOpen('[1,2]')).toEqual(defaultChapterOpen());
    expect(parseChapterOpen('{"food":"yes","bogus":true,"review":false}')).toEqual(defaultChapterOpen());
    expect(parseChapterOpen('{"food":true}').food).toBe(true);
  });

  it('reads a state saved before Your summary existed with the summary open, and keeps a saved fold', () => {
    expect(parseChapterOpen('{"food":true}').summary).toBe(true);
    expect(parseChapterOpen('{"summary":false}').summary).toBe(false);
    expect(chapterStorageKey(2)).toBe('report-chapters-v1-2');
  });

  it('survives storage that throws', () => {
    const broken = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(readChapterOpen(broken, 1)).toEqual(defaultChapterOpen());
    expect(() => writeChapterOpen(broken, 1, defaultChapterOpen())).not.toThrow();
  });
});

describe('chapter list', () => {
  it('keeps reading order, attaches counts and drops chapters this profile has no content for', () => {
    const list = buildChapterList({ summary: 4, review: 5, food: 12, markers: 80 }, { food: false, labs: false });
    expect(list.map((chapter) => chapter.id)).toEqual([
      'summary', 'review', 'health', 'movement', 'databases', 'markers', 'reference',
    ]);
    expect(list.find((chapter) => chapter.id === 'summary')?.count).toBe(4);
    expect(list.find((chapter) => chapter.id === 'review')?.count).toBe(5);
    expect(list.find((chapter) => chapter.id === 'health')?.count).toBeNull();
    expect(list.find((chapter) => chapter.id === 'markers')?.count).toBe(80);
  });
});
