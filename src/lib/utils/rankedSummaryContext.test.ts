// ./src/lib/utils/rankedSummaryContext.test.ts
/* Ranked-summary rendering shared by Ask AI and the exports. Synthetic fixture only. Run: pnpm test */
import { describe, expect, it } from 'vitest';
import {
  RANKED_SUMMARY_MODEL_RULES,
  buildRankedSummaryBlock,
  buildRankedSummaryPayload,
  rankedSummaryRulesBlock,
  rankedSummaryStarterQuestions,
  renderAiSummaryMarkdown,
  renderPersonalSummaryMarkdown,
} from './rankedSummaryContext';
import {
  GENOTYPE_LOOKING,
  SYNTHETIC_APPLIES_WHEN,
  SYNTHETIC_DISCLAIMER,
  syntheticReportSummary,
} from './rankedSummaryTestFixture';

describe('ranked summary payload', () => {
  type Payload = {
    concerns: Array<Record<string, unknown>>;
    medicine_notes?: Array<Record<string, unknown>>;
    medicine_notes_note?: string;
    nothing_ranked?: string;
    eat: Array<Record<string, unknown>>;
    limit: Array<Record<string, unknown>>;
    lenses: Array<Record<string, unknown>>;
    disclaimer: string;
  };
  it('lists concerns in rank order with the audit fields and the disclaimer', () => {
    const payload = buildRankedSummaryPayload(syntheticReportSummary()) as Payload;
    expect(payload.concerns.map((c) => c.rank)).toEqual([1, 2, 3]);
    expect(payload.concerns[0]).toMatchObject({
      kind: 'confirm-first',
      confidence: 'moderate',
      evidence_label: 'Moderate evidence',
      needs_clinician: true,
      signal_size: 'larger',
      genes: ['GENEA'],
      source_finding_ids: ['finding:example-a'],
      ranking_reason: 'Needs confirmation; ranked above personal signals.',
    });
    expect(payload.concerns.map((c) => c.signal_size)).toEqual(['larger', 'moderate', 'smaller']);
    expect(payload.eat[0]).toMatchObject({ specificity: 'specific', foods: ['spinach', 'kale', 'asparagus', 'broccoli'] });
    expect(payload.limit[0].specificity).toBe('general');
    expect(payload.lenses[0].label).toBe('Blood sugar and weight');
    expect(payload.disclaimer).toBe(SYNTHETIC_DISCLAIMER);
  });

  it('lists medicine notes apart from the ranked concerns, with no rank, and says what they are not', () => {
    const payload = buildRankedSummaryPayload(syntheticReportSummary()) as Payload;
    expect(payload.concerns.some((c) => c.kind === 'medicine')).toBe(false);
    expect(payload.medicine_notes).toHaveLength(1);
    expect(payload.medicine_notes![0]).toMatchObject({ kind: 'medicine', applies_when: SYNTHETIC_APPLIES_WHEN, signal_size: 'larger' });
    expect(payload.medicine_notes![0]).not.toHaveProperty('rank');
    expect(payload.medicine_notes![0]).not.toHaveProperty('ranking_reason');
    expect(payload.medicine_notes_note).toContain('not ranked risks and not personal risks');
    expect(payload.medicine_notes_note).toContain('Never give a dose');
  });

  it('tolerates a summary with no signal_size and no medicine_notes (an older engine)', () => {
    const summary = syntheticReportSummary();
    delete summary.medicine_notes;
    summary.concerns = summary.concerns.map((c) => ({ ...c, signal_size: undefined }));
    const payload = buildRankedSummaryPayload(summary) as Payload;
    expect(payload).not.toHaveProperty('medicine_notes');
    expect(payload).not.toHaveProperty('medicine_notes_note');
    expect(() => JSON.parse(buildRankedSummaryBlock(summary).replace(/^\[RANKED SUMMARY\]\n/, ''))).not.toThrow();
    expect(renderPersonalSummaryMarkdown(summary)).not.toContain('Signal size');
    expect(renderPersonalSummaryMarkdown(summary)).not.toContain('Before you take a medicine');
  });

  it('never repeats a concern: a duplicate id is dropped, and a medicine note already ranked is not listed twice', () => {
    const summary = syntheticReportSummary();
    summary.concerns = [summary.concerns[0], summary.concerns[0], summary.concerns[1]];
    summary.medicine_notes = [summary.medicine_notes![0], summary.medicine_notes![0], { ...summary.concerns[1] }];
    const payload = buildRankedSummaryPayload(summary) as Payload;
    expect(payload.concerns).toHaveLength(2);
    expect(payload.medicine_notes).toHaveLength(1);
  });

  it('caps lists defensively and carries no genotype-looking text', () => {
    const summary = syntheticReportSummary();
    summary.concerns = Array.from({ length: 9 }, (_, i) => ({ ...summary.concerns[0], concern_id: `c${i}`, rank: i + 1 }));
    summary.medicine_notes = Array.from({ length: 6 }, (_, i) => ({ ...summary.medicine_notes![0], concern_id: `m${i}` }));
    summary.eat = Array.from({ length: 12 }, () => ({ ...summary.eat[0], foods: Array(10).fill('oats') }));
    const payload = buildRankedSummaryPayload(summary) as Payload & { eat: Array<{ foods: string[] }> };
    expect(payload.concerns).toHaveLength(5);
    expect(payload.medicine_notes).toHaveLength(3);
    expect(payload.eat).toHaveLength(6);
    expect(payload.eat[0].foods).toHaveLength(6);
    expect(buildRankedSummaryBlock(syntheticReportSummary())).not.toMatch(GENOTYPE_LOOKING);
  });

  it('says plainly that nothing was ranked when there are no concerns and no medicine notes', () => {
    const payload = buildRankedSummaryPayload({ ...syntheticReportSummary(), concerns: [], medicine_notes: [], more_concerns_count: 0 }) as Payload;
    expect(payload.concerns).toEqual([]);
    expect(payload.nothing_ranked).toContain('Do not invent a ranking');
  });
});

describe('model rules', () => {
  const rules = rankedSummaryRulesBlock();
  it('says the order is authoritative and must not be re-ranked or upgraded', () => {
    expect(rules).toContain('authoritative ordering');
    expect(rules).toContain('Do not re-rank it');
    expect(rules).toContain('raise or lower any confidence label');
  });
  it('keeps the conditional, confirm-first, general-food and no-dose rules in plain words', () => {
    expect(rules).toContain('applies_when');
    expect(rules).toContain('confirmed by a clinician or a lab test');
    expect(rules).toContain('general healthy-eating habits');
    expect(rules).toContain('Do not give a diagnosis, a dose, or a medicine or supplement change');
    expect(RANKED_SUMMARY_MODEL_RULES.length).toBeGreaterThanOrEqual(5);
  });
  it('says plainly that nothing is guaranteed and that everything is worth reviewing with a clinician', () => {
    expect(rules).toContain('Nothing is guaranteed');
    expect(rules).toContain('probable or possible tendency');
    expect(rules).toContain('worth reviewing with a clinician');
  });
  it('tells the model what medicine_notes and signal_size are, and what never to do with them', () => {
    expect(rules).toContain('medicine_notes are listed apart from the ranked concerns');
    expect(rules).toContain('not ranked risks and not personal risks');
    expect(rules).toContain('Do not rank them');
    expect(rules).toContain('never give a dose or tell anyone to start, stop or change a medicine');
    expect(rules).toContain('signal_size');
    expect(rules).toContain('Never turn it into a percentage or a probability');
  });
});

describe('personal Markdown summary', () => {
  const text = renderPersonalSummaryMarkdown(syntheticReportSummary());
  it('opens with narrative, then ranked concerns, then medicine, then eat and limit with concrete foods', () => {
    const order = ['## Your summary', 'Most of your results', '### What matters most', '### Before you take a medicine', '### Foods to eat more of', '### Foods to go easy on', '### Goals these habits can help with']
      .map((needle) => text.indexOf(needle));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(text).toContain('1. **Ask a clinician to confirm one clinical-grade result**');
    expect(text).toContain('What to do: Bring this report to your doctor');
    expect(text).toContain(`Applies to: ${SYNTHETIC_APPLIES_WHEN}`);
    expect(text).toContain('spinach, kale, asparagus, broccoli');
    expect(text).toContain('general healthy-eating habit');
    expect(text).toContain('4 more items are covered');
    expect(text).toContain(SYNTHETIC_DISCLAIMER);
    expect(text).not.toMatch(GENOTYPE_LOOKING);
  });
  it('lists the ranked concerns in rank order, each with why, what to do and how sure', () => {
    const at = ['1. **Ask a clinician', '2. **Blood sugar tends', '3. **Eat more fiber-rich']
      .map((needle) => text.indexOf(needle));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(text).toContain('Why: Studies link this result to a higher tendency');
    expect(text).toContain('How sure: Strong evidence. Not certain. Worth reviewing with your doctor.');
    expect(text).not.toContain('Moderate (Moderate evidence)');
  });
  it('shows the signal size in plain words', () => {
    expect(text).toContain('Signal size: Larger. Studies saw a bigger effect for this kind of result.');
    expect(text).toContain('Signal size: Medium.');
    expect(text).toContain('Signal size: Smaller.');
  });
  it('says a confirm-first concern needs a clinician and names no diagnosis', () => {
    expect(text).toContain('A clinician or lab test needs to confirm this first.');
    expect(text).not.toMatch(/\bdiagnos(?:ed|is) (?:with|of)\b/i);
  });
  it('lists medicine notes under their own heading as things that apply only if a medicine is taken', () => {
    const section = text.slice(text.indexOf('### Before you take a medicine'), text.indexOf('### Foods to eat more of'));
    expect(section).toContain('These are not risks you have.');
    expect(section).toContain('do not change a medicine on your own');
    expect(section).toContain('**Tell your pharmacist if you take a statin**');
    expect(section).toContain(`Applies to: ${SYNTHETIC_APPLIES_WHEN}`);
    expect(section).toContain('A clinician or lab test needs to confirm this first.');
    // A medicine note is not numbered and not in the ranked list.
    expect(text.slice(0, text.indexOf('### Before you take a medicine'))).not.toContain('statin');
    expect(section).not.toMatch(/^\d+\. /m);
  });
  it('still reads fine when only medicine notes exist (no ranked concerns)', () => {
    const only = renderPersonalSummaryMarkdown({ ...syntheticReportSummary(), concerns: [], more_concerns_count: 0, eat: [], limit: [], lenses: [], narrative: [] });
    expect(only.startsWith('## Your summary')).toBe(true);
    expect(only).not.toContain('### What matters most');
    expect(only).toContain('### Before you take a medicine');
    expect(only).not.toContain('No single result stood out');
  });
  it('says plainly that nothing was ranked when the summary is empty, and never claims there is nothing there', () => {
    const empty = renderPersonalSummaryMarkdown({ ...syntheticReportSummary(), concerns: [], medicine_notes: [], more_concerns_count: 0, eat: [], limit: [], lenses: [], narrative: [] });
    expect(empty.startsWith('## Your summary')).toBe(true);
    expect(empty).toContain('No single result stood out enough to rank');
    expect(empty).toContain('not a certainty');
    expect(empty).toContain(SYNTHETIC_DISCLAIMER);
    expect(empty).not.toContain('### What matters most');
  });
  it('is empty only when there is no content and no disclaimer', () => {
    expect(renderPersonalSummaryMarkdown({ ...syntheticReportSummary(), concerns: [], medicine_notes: [], eat: [], limit: [], lenses: [], narrative: [], disclaimer: '' })).toBe('');
  });
});

describe('AI Markdown summary', () => {
  const text = renderAiSummaryMarkdown(syntheticReportSummary());
  it('carries the audit fields and tells the model not to re-rank', () => {
    expect(text.startsWith('## Ranked summary')).toBe(true);
    expect(text).toContain('Treat this order as authoritative');
    expect(text).toContain('do not re-rank it');
    expect(text).toContain('kind: confirm-first; confidence: moderate; evidence: Moderate evidence; needs_clinician: yes; signal_size: larger');
    expect(text).toContain('genes: GENEA');
    expect(text).toContain('source findings: finding:example-a');
    expect(text).toContain('ranking reason: Needs confirmation; ranked above personal signals.');
    expect(text).toContain('Everything here is probable or potential, nothing is guaranteed');
    expect(text).toContain('[general; early]');
    expect(text).not.toMatch(GENOTYPE_LOOKING);
  });
  it('lists medicine notes separately, unranked, with the rules for them', () => {
    const ranked = text.slice(text.indexOf('### Ranked concerns'), text.indexOf('### Medicine notes (not ranked)'));
    const notes = text.slice(text.indexOf('### Medicine notes (not ranked)'), text.indexOf('### Eat (general nutrition)'));
    expect(ranked).not.toContain('statin');
    expect(notes).toContain('not ranked risks and not personal risks');
    expect(notes).toContain('Never give a dose');
    expect(notes).toContain('- Tell your pharmacist if you take a statin');
    expect(notes).toContain('applies when: Only matters if you take or are offered a statin.');
    expect(notes).not.toContain('ranking reason');
    expect(notes).not.toMatch(/^\d+\. /m);
  });
  it('says plainly that nothing was ranked and not to invent a ranking', () => {
    const empty = renderAiSummaryMarkdown({ ...syntheticReportSummary(), concerns: [], medicine_notes: [], more_concerns_count: 0 });
    expect(empty).toContain('Do not invent a ranking');
    expect(empty).toContain('### Eat (general nutrition)');
  });
});

describe('starter questions', () => {
  it('builds curated questions from the summary, and none without one', () => {
    const questions = rankedSummaryStarterQuestions(syntheticReportSummary());
    expect(questions.map((q) => q.text)).toEqual([
      expect.stringContaining('Explain my top concerns in simple words'),
      expect.stringContaining('What should I eat and avoid?'),
      expect.stringContaining('Which of my results matter if I take, or am offered, a medicine?'),
    ]);
    expect(questions[2].text).toContain('Do not give a dose');
    expect(rankedSummaryStarterQuestions(undefined)).toEqual([]);
    expect(rankedSummaryStarterQuestions({ ...syntheticReportSummary(), concerns: syntheticReportSummary().concerns.slice(0, 1), eat: [], limit: [], medicine_notes: [] })).toHaveLength(1);
  });
  it('asks what "only if" means when a ranked concern carries applies_when', () => {
    const summary = syntheticReportSummary();
    summary.concerns[1] = { ...summary.concerns[1], applies_when: SYNTHETIC_APPLIES_WHEN };
    const texts = rankedSummaryStarterQuestions(summary).map((q) => q.text);
    expect(texts.some((t) => t.includes('What does "only matters if you take or are offered a statin" mean for me?'))).toBe(true);
  });
});
