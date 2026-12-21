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
  HOW_TO_READ,
  limitGroups,
  medicineCardLine,
  medicineCountText,
  sharedConfidence,
  sharedEvidenceLine,
  startHere,
  SUMMARY_TARGET_IDS,
} from './reportHome';
import { CONFIDENCE_GISTS, CONFIDENCE_MEANINGS, CONFIDENCE_PILL_LABELS } from './summaryLabels';

describe('hero wording', () => {
  it('counts what was really found, never the cap of five, and says where to start', () => {
    expect(heroHeadline(5, 10)).toBe('We found 15 results worth knowing about. Start with these 5.');
    expect(heroHeadline(5, 1)).toBe('We found 6 results worth knowing about. Start with these 5.');
    // Fewer than five shown can still leave more behind (two concerns per body area): the total is the real one.
    expect(heroHeadline(3, 4)).toBe('We found 7 results worth knowing about. Start with these 3.');
    expect(heroHeadline(1, 2)).toBe('We found 3 results worth knowing about. Start with this one.');
  });

  it('has no "start with" split when everything found is on screen, and keeps singular and plural right', () => {
    expect(heroHeadline(5)).toBe('We found 5 results worth knowing about.');
    expect(heroHeadline(5, 0)).toBe('We found 5 results worth knowing about.');
    expect(heroHeadline(2)).toBe('We found 2 results worth knowing about.');
    expect(heroHeadline(1)).toBe('We found 1 result worth knowing about.');
    for (const shown of [1, 2, 3, 4, 5]) expect(heroHeadline(shown, 0)).not.toContain('Start with');
  });

  it('never presents the cap of five as the number found when more exist', () => {
    for (const more of [1, 2, 10, 100]) {
      const text = heroHeadline(5, more);
      expect(text).toContain(`We found ${5 + more} results`);
      expect(text).not.toMatch(/^5 /);
      expect(text).not.toContain('We found 5 results');
    }
    expect(heroHeadline(5, 10)).not.toContain('worth talking to your doctor about');
  });

  it('handles zero concerns kindly, without a number and without a diagnosis claim', () => {
    expect(heroHeadline(0)).toBe('Nothing stood out as a top priority.');
    expect(heroHeadline(0, 0)).toBe('Nothing stood out as a top priority.');
    expect(heroLead(0)).toContain('does not mean nothing is there');
    expect(heroLead(0)).toContain('none of it is a diagnosis');
    expect(heroHeadline(-1)).toBe(heroHeadline(0));
    expect(heroHeadline(Number.NaN, -3)).toBe(heroHeadline(0));
  });

  it('says once, calmly, that these are possibilities and not diagnoses', () => {
    expect(heroLead(5)).toBe('These are possibilities from your DNA, not diagnoses.');
  });

  it('reads the real totals from the ranked summary', () => {
    expect(heroHeadline(FULL_SUMMARY.concerns.length, FULL_SUMMARY.more_concerns_count)).toBe(
      FULL_SUMMARY.more_concerns_count > 0
        ? `We found ${FULL_SUMMARY.concerns.length + FULL_SUMMARY.more_concerns_count} results worth knowing about. Start with these ${FULL_SUMMARY.concerns.length}.`
        : `We found ${FULL_SUMMARY.concerns.length} results worth knowing about.`,
    );
    expect(heroHeadline(EMPTY_SUMMARY.concerns.length, EMPTY_SUMMARY.more_concerns_count)).toBe('Nothing stood out as a top priority.');
    expect(heroHeadline(OVERFLOW_SUMMARY.concerns.length, 7)).toContain(`We found ${OVERFLOW_SUMMARY.concerns.length + 7} results`);
    expect(heroHeadline(GENERAL_ONLY_SUMMARY.concerns.length, GENERAL_ONLY_SUMMARY.more_concerns_count)).toContain('results worth knowing about');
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
    expect(Object.values(SUMMARY_TARGET_IDS)).toEqual(['summary-foods-eat', 'summary-foods-limit', 'summary-medicine', 'summary-nutrients']);
  });
});

describe('go easy on, with why', () => {
  const limit = FULL_SUMMARY.limit;

  it('gives each idea its name, a couple of foods and a reason, at most three ideas', () => {
    const groups = limitGroups(limit, []);
    expect(groups.length).toBeGreaterThan(0);
    expect(groups.length).toBeLessThanOrEqual(3);
    for (const group of groups) {
      expect(group.name.length).toBeGreaterThan(0);
      expect(group.foods.length).toBeGreaterThan(0);
      expect(group.foods.length).toBeLessThanOrEqual(2);
      expect(group.reason.length).toBeGreaterThan(20);
    }
    expect(limitGroups(limit, [], 1)).toHaveLength(1);
    expect(limitGroups([], [])).toEqual([]);
  });

  it('names the genes already on the food theme for a specific pick, with its evidence label', () => {
    const pick = { ...limit[0], specificity: 'specific' as const, confidence: 'moderate' as const };
    const [group] = limitGroups([pick], [{ theme_id: pick.theme_id, basis_genes: ['ALDH2', 'ADH1B'] }]);
    expect(group.reason).toBe('From your results for ALDH2 and ADH1B. Moderate evidence.');
    const many = limitGroups([pick], [{ theme_id: pick.theme_id, basis_genes: ['A', 'B', 'C', 'D', 'E'] }])[0];
    expect(many.reason).toBe('From your results for A, B, C and 2 more. Moderate evidence.');
    const noTheme = limitGroups([pick], [])[0];
    expect(noTheme.reason).toBe('From a specific result of yours. Moderate evidence.');
  });

  it('says plainly that a general pick is a habit several results lean toward, not one result', () => {
    const pick = { ...limit[0], specificity: 'general' as const, confidence: 'early' as const };
    const [group] = limitGroups([pick], [{ theme_id: pick.theme_id, basis_genes: ['ALDH2'] }]);
    expect(group.reason).toBe('A general habit that several of your results lean toward, not one specific result. Early evidence.');
    expect(group.reason).not.toContain('ALDH2');
  });

  it('skips a pick with no foods and trims blanks and repeats', () => {
    const empty = { ...limit[0], theme_id: 'empty', foods: [' ', ''] };
    const full = { ...limit[1], foods: ['Soda', 'soda', ' Juice ', 'Candy'] };
    const groups = limitGroups([empty, full], []);
    expect(groups.map((group) => group.theme_id)).toEqual([full.theme_id]);
    expect(groups[0].foods).toEqual(['Soda', 'Juice']);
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

describe('evidence: one shared line or a pill on each row', () => {
  const at = (...levels: ('strong' | 'moderate' | 'early')[]) => levels.map((confidence) => ({ confidence }));

  it('finds the level every listed result shares, and nothing when they differ or there is only one', () => {
    expect(sharedConfidence(at('moderate', 'moderate', 'moderate', 'moderate', 'moderate'))).toBe('moderate');
    expect(sharedConfidence(at('strong', 'strong'))).toBe('strong');
    expect(sharedConfidence(at('moderate', 'moderate', 'early'))).toBeNull();
    expect(sharedConfidence(at('moderate'))).toBeNull();
    expect(sharedConfidence([])).toBeNull();
  });

  it('says it once, in plain words, with the count and what the level means', () => {
    expect(sharedEvidenceLine(at('moderate', 'moderate', 'moderate', 'moderate', 'moderate'))).toBe(
      'All five rest on moderate evidence (several studies agree, not yet strong).',
    );
    expect(sharedEvidenceLine(at('early', 'early'))).toBe('Both rest on early evidence (a first sign from a few studies).');
    expect(sharedEvidenceLine(at('strong', 'strong', 'strong'))).toBe('All three rest on strong evidence (many studies agree).');
    expect(sharedEvidenceLine(at('strong', 'strong', 'strong', 'strong'))).toContain('All four');
    expect(sharedEvidenceLine(at('moderate', 'early'))).toBeNull();
  });

  it('has a short label, a one-line meaning and a gist for every level, and the meaning is never a personal chance', () => {
    for (const level of ['strong', 'moderate', 'early'] as const) {
      expect(CONFIDENCE_PILL_LABELS[level]).toMatch(/^Evidence: \w+$/);
      expect(CONFIDENCE_MEANINGS[level].length).toBeGreaterThan(20);
      expect(CONFIDENCE_GISTS[level].length).toBeGreaterThan(5);
      expect(CONFIDENCE_MEANINGS[level]).not.toMatch(/\b(diagnos\w*|cure[sd]?|prevent\w*|treat\w*|dose|you will|you have|probability|risk of)\b/i);
    }
    expect(CONFIDENCE_MEANINGS.moderate).toContain('not yet strong');
  });
});

describe('How to read this', () => {
  /** Flesch-Kincaid grade, the same rough measure the other copy tests use. */
  function syllables(word: string): number {
    const w = word.toLowerCase().replace(/[^a-z]/g, '');
    if (w.length <= 3) return w ? 1 : 0;
    const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
    return Math.max(1, groups?.length ?? 1);
  }
  function grade(text: string): number {
    const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
    const tokens = text.split(/\s+/).filter((token) => /[a-z]/i.test(token));
    const total = tokens.reduce((sum, token) => sum + syllables(token), 0);
    return 0.39 * (tokens.length / sentences.length) + 11.8 * (total / tokens.length) - 15.59;
  }

  it('is three short lines: what a result is, what evidence means, and that it is not a diagnosis', () => {
    expect(HOW_TO_READ).toHaveLength(3);
    expect(HOW_TO_READ.map((line) => line.term)).toEqual(['A result', 'Evidence', 'Not a diagnosis.']);
    expect(HOW_TO_READ[1].text).toContain('strong, moderate or early');
    expect(HOW_TO_READ[1].text).toContain('not your own chance');
    expect(HOW_TO_READ[2].text).toContain('doctor or pharmacist');
  });

  it('reads at about grade 8 or lower, with short sentences and no cure, dose or "you will" wording', () => {
    const all = [...HOW_TO_READ.map((line) => `${line.term} ${line.text}`), ...Object.values(CONFIDENCE_MEANINGS)].join(' ');
    expect(grade(all)).toBeLessThanOrEqual(8);
    for (const line of HOW_TO_READ) {
      for (const sentence of `${line.term} ${line.text}`.split(/(?<=[.!?])\s+/)) expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(24);
    }
    expect(all).not.toMatch(/\b(cure[sd]?|prevent\w*|treat\w*|dose|you will)\b/i);
  });
});
