import { describe, expect, it } from 'vitest';
import { SUMMARY_TARGET_IDS, concernCardId } from '../components/report/reportHome';
import { nutrientDetailId, type NutrientInsight } from './nutrientInsights';
import { chapterDomId, REPORT_CHAPTER_IDS } from './reportChapters';
import { REPORT_VIEWS, viewForChapter, viewForTarget } from './reportViews';

describe('report views', () => {
  it('puts every chapter in exactly one view', () => {
    const placed = REPORT_VIEWS.flatMap((view) => view.chapters);
    expect([...placed].sort()).toEqual([...REPORT_CHAPTER_IDS].sort());
    for (const id of REPORT_CHAPTER_IDS) expect(viewForTarget(chapterDomId(id))).toBe(viewForChapter(id));
  });

  it('opens on the short first screen', () => {
    expect(REPORT_VIEWS[0]).toMatchObject({ id: 'overview', chapters: [] });
  });

  it('knows which view holds each link target of the first screen', () => {
    expect(viewForTarget(SUMMARY_TARGET_IDS.medicine)).toBe('health');
    expect(viewForTarget(SUMMARY_TARGET_IDS.eat)).toBe('daily');
    expect(viewForTarget(SUMMARY_TARGET_IDS.limit)).toBe('daily');
    expect(viewForTarget(SUMMARY_TARGET_IDS.nutrients)).toBe('daily');
    expect(viewForTarget(nutrientDetailId('omega3' as NutrientInsight['id']))).toBe('daily');
    expect(viewForTarget(concernCardId({ rank: 1 }))).toBe('overview');
  });
});
