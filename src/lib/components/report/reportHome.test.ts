import { describe, expect, it } from 'vitest';
import { EMPTY_SUMMARY, FULL_SUMMARY, GENERAL_ONLY_SUMMARY, LEGACY_SUMMARY, OVERFLOW_SUMMARY } from '../../dev/summaryPreviewFixtures';
import {
  concernCardId,
  contextCountLabels,
  coverageText,
  firstSentence,
  foodExamples,
  foodTargetId,
  heroHeadline,
  heroLead,
  medicineCardLine,
  medicineCountText,
  startHere,
  SUMMARY_TARGET_IDS,
} from './reportHome';

describe('hero wording', () => {
  it('builds the display sentence from the count, singular and plural', () => {
    expect(heroHeadline(5)).toBe('5 things are worth talking to your doctor about.');
    expect(heroHeadline(2)).toBe('2 things are worth talking to your doctor about.');
    expect(heroHeadline(1)).toBe('1 thing is worth talking to your doctor about.');
  });

  it('handles zero concerns kindly, without a number and without a diagnosis claim', () => {
    expect(heroHeadline(0)).toBe('Nothing stood out as a top priority.');
    expect(heroLead(0)).toContain('does not mean nothing is there');
    expect(heroLead(0)).toContain('none of it is a diagnosis');
    expect(heroHeadline(-1)).toBe(heroHeadline(0));
  });

  it('says once, calmly, that these are possibilities and not diagnoses', () => {
    expect(heroLead(5)).toBe('These are possibilities from your DNA, not diagnoses.');
  });

  it('reads the count from the real ranked summary (never more than five)', () => {
    expect(heroHeadline(FULL_SUMMARY.concerns.length)).toBe('5 things are worth talking to your doctor about.');
    expect(heroHeadline(EMPTY_SUMMARY.concerns.length)).toBe('Nothing stood out as a top priority.');
    expect(heroHeadline(GENERAL_ONLY_SUMMARY.concerns.length)).toContain('things are worth');
  });
});

describe('Start here and the at-a-glance line', () => {
  it('uses the first ranked concern next step, and nothing when nothing was ranked', () => {
    const start = startHere(FULL_SUMMARY.concerns);
    expect(start?.todo).toBe(FULL_SUMMARY.concerns[0].what_to_do);
    expect(start?.headline).toBe(FULL_SUMMARY.concerns[0].headline);
    expect(startHere(EMPTY_SUMMARY.concerns)).toBeNull();
  });

  it('shows the first sentence of the concern reason, never new words', () => {
    expect(firstSentence('A home DNA test can miss a change. This one needs a second look.')).toBe('A home DNA test can miss a change.');
    expect(firstSentence('  One sentence only  ')).toBe('One sentence only');
    expect(firstSentence('')).toBe('');
    for (const concern of FULL_SUMMARY.concerns) {
      const line = firstSentence(concern.why);
      expect(line.length).toBeGreaterThan(0);
      expect(concern.why.startsWith(line.replace(/…$/, '')), concern.concern_id).toBe(true);
    }
  });

  it('cuts a very long sentence at a word with an ellipsis, so a row stays short', () => {
    const long = `${'word '.repeat(60)}end.`;
    const line = firstSentence(long, 80);
    expect(line.length).toBeLessThanOrEqual(81);
    expect(line.endsWith('…')).toBe(true);
    expect(line).not.toMatch(/\s…$/);
    const unbroken = firstSentence(OVERFLOW_SUMMARY.concerns[0].why, 90);
    expect(unbroken.length).toBeLessThanOrEqual(91);
  });

  it('gives every ranked concern a unique, stable card id', () => {
    const ids = FULL_SUMMARY.concerns.map(concernCardId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('summary-concern-1');
    expect(LEGACY_SUMMARY.concerns.map(concernCardId)).toEqual(['summary-concern-1', 'summary-concern-2', 'summary-concern-3']);
  });
});

describe('quick cards', () => {
  it('takes a few everyday foods, one from each pick in turn, with no repeats', () => {
    const foods = foodExamples(FULL_SUMMARY.eat);
    expect(foods.length).toBeGreaterThanOrEqual(3);
    expect(foods.length).toBeLessThanOrEqual(4);
    expect(new Set(foods.map((food) => food.toLowerCase())).size).toBe(foods.length);
    // Variety: the first examples come from different picks.
    expect(foods[0]).toBe(FULL_SUMMARY.eat[0].foods[0]);
    expect(foods[1]).toBe(FULL_SUMMARY.eat[1].foods[0]);
    expect(foodExamples(FULL_SUMMARY.limit).length).toBeGreaterThanOrEqual(3);
    expect(foodExamples([])).toEqual([]);
  });

  it('never returns more than the limit and ignores empty foods and case-only repeats', () => {
    const picks = [
      { ...FULL_SUMMARY.eat[0], foods: ['Spinach', ' ', 'Kale'] },
      { ...FULL_SUMMARY.eat[1], foods: ['spinach', 'Lentils'] },
    ];
    expect(foodExamples(picks, 3)).toEqual(['Spinach', 'Lentils', 'Kale']);
    expect(foodExamples(picks, 1)).toEqual(['Spinach']);
  });

  it('counts medicine notes in plain words and never says a medicine is safe or unsafe', () => {
    expect(medicineCountText(1)).toBe('1 medicine note');
    expect(medicineCountText(3)).toBe('3 medicine notes');
    expect(medicineCardLine(2)).toContain('Only matters if you take or are offered a medicine');
    expect(medicineCardLine(2)).toContain('Ask your doctor or pharmacist first');
    expect(medicineCardLine(0)).toContain('ask your doctor or pharmacist');
    for (const text of [medicineCardLine(0), medicineCardLine(2)]) {
      expect(text).not.toMatch(/\b(?:safe|unsafe|dangerous|harmless)\b/i);
      expect(text).not.toMatch(/\b(?:cures?|prevents?|treats?)\b/i);
    }
    expect(FULL_SUMMARY.medicine_notes?.length).toBeGreaterThan(0);
  });

  it('links only to blocks that exist: no list, no link', () => {
    expect(foodTargetId(FULL_SUMMARY, 'eat')).toBe(SUMMARY_TARGET_IDS.eat);
    expect(foodTargetId(FULL_SUMMARY, 'limit')).toBe(SUMMARY_TARGET_IDS.limit);
    expect(foodTargetId(EMPTY_SUMMARY, 'eat')).toBeNull();
    expect(foodTargetId(EMPTY_SUMMARY, 'limit')).toBeNull();
    expect(Object.values(SUMMARY_TARGET_IDS)).toEqual(['summary-foods-eat', 'summary-foods-limit', 'summary-medicine']);
  });
});

describe('slim context line', () => {
  it('writes the coverage and the four counts as plain text with correct plurals', () => {
    expect(coverageText(800, 1332)).toBe('800 of 1,332 markers checked');
    expect(coverageText(0, 0)).toBe('No report markers available');
    expect(contextCountLabels({ priority: 9, higherConcern: 21, context: 198, protective: 4 }).map((item) => item.text)).toEqual([
      '9 to review first',
      '21 worth a closer look',
      '198 background findings',
      '4 possible positives',
    ]);
    const single = contextCountLabels({ priority: 1, higherConcern: 1, context: 1, protective: 1 }).map((item) => item.text);
    expect(single).toEqual(['1 to review first', '1 worth a closer look', '1 background finding', '1 possible positive']);
  });

  it('keeps the focus keys the Markers filter understands', () => {
    expect(contextCountLabels({ priority: 0, higherConcern: 0, context: 0, protective: 0 }).map((item) => item.key)).toEqual([
      'priority',
      'higher_concern',
      'context',
      'protective',
    ]);
  });

  it('shows no database totals or jargon in any label', () => {
    const text = JSON.stringify(contextCountLabels({ priority: 9, higherConcern: 2, context: 3, protective: 4 }));
    expect(text).not.toMatch(/4,101|8,733|signals|tokens|pool|catalog/i);
  });
});
