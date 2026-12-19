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
  it('lists concerns in rank order with the audit fields and the disclaimer', () => {
    const payload = buildRankedSummaryPayload(syntheticReportSummary()) as {
      concerns: Array<Record<string, unknown>>;
      eat: Array<Record<string, unknown>>;
      limit: Array<Record<string, unknown>>;
      lenses: Array<Record<string, unknown>>;
      disclaimer: string;
    };
    expect(payload.concerns.map((c) => c.rank)).toEqual([1, 2, 3]);
    expect(payload.concerns[1]).toMatchObject({
      kind: 'medicine',
      applies_when: SYNTHETIC_APPLIES_WHEN,
      confidence: 'moderate',
      evidence_label: 'Moderate evidence',
      needs_clinician: true,
      genes: ['GENEB', 'GENEC'],
      source_finding_ids: ['finding:example-b', 'finding:example-c'],
      ranking_reason: 'Medicine marker; ranked below personal signals.',
    });
    expect(payload.eat[0]).toMatchObject({ specificity: 'specific', foods: ['spinach', 'kale', 'asparagus', 'broccoli'] });
    expect(payload.limit[0].specificity).toBe('general');
    expect(payload.lenses[0].label).toBe('Blood sugar and weight');
    expect(payload.disclaimer).toBe(SYNTHETIC_DISCLAIMER);
  });

  it('caps lists defensively and carries no genotype-looking text', () => {
    const summary = syntheticReportSummary();
    summary.concerns = Array.from({ length: 9 }, (_, i) => ({ ...summary.concerns[0], rank: i + 1 }));
    summary.eat = Array.from({ length: 12 }, () => ({ ...summary.eat[0], foods: Array(10).fill('oats') }));
    const payload = buildRankedSummaryPayload(summary) as { concerns: unknown[]; eat: Array<{ foods: string[] }> };
    expect(payload.concerns).toHaveLength(5);
    expect(payload.eat).toHaveLength(6);
    expect(payload.eat[0].foods).toHaveLength(6);
    expect(buildRankedSummaryBlock(syntheticReportSummary())).not.toMatch(GENOTYPE_LOOKING);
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
});

describe('personal Markdown summary', () => {
  const text = renderPersonalSummaryMarkdown(syntheticReportSummary());
  it('opens with narrative, then ranked concerns, then eat and limit with concrete foods', () => {
    const order = ['## Your summary', 'Most of your results', '### What matters most', '### Foods to eat more of', '### Foods to go easy on', '### Goals these habits can help with']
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
  it('says a confirm-first concern needs a clinician and names no diagnosis', () => {
    expect(text).toContain('A clinician or lab test needs to confirm this first.');
    expect(text).not.toMatch(/\bdiagnos(?:ed|is) (?:with|of)\b/i);
  });
  it('is empty when the summary has nothing to say', () => {
    expect(renderPersonalSummaryMarkdown({ ...syntheticReportSummary(), concerns: [], eat: [], limit: [], narrative: [] })).toBe('');
  });
});

describe('AI Markdown summary', () => {
  const text = renderAiSummaryMarkdown(syntheticReportSummary());
  it('carries the audit fields and tells the model not to re-rank', () => {
    expect(text.startsWith('## Ranked summary')).toBe(true);
    expect(text).toContain('Treat this order as authoritative');
    expect(text).toContain('do not re-rank it');
    expect(text).toContain('kind: medicine; confidence: moderate; evidence: Moderate evidence; needs_clinician: yes');
    expect(text).toContain('genes: GENEB, GENEC');
    expect(text).toContain('source findings: finding:example-b, finding:example-c');
    expect(text).toContain('ranking reason: Medicine marker; ranked below personal signals.');
    expect(text).toContain('[general; early]');
    expect(text).not.toMatch(GENOTYPE_LOOKING);
  });
});

describe('starter questions', () => {
  it('builds three curated questions from the summary, and none without one', () => {
    const questions = rankedSummaryStarterQuestions(syntheticReportSummary());
    expect(questions.map((q) => q.text)).toEqual([
      expect.stringContaining('Explain my top concerns in simple words'),
      expect.stringContaining('What should I eat and avoid?'),
      expect.stringContaining('What does "only matters if you take or are offered a statin" mean for me?'),
    ]);
    expect(rankedSummaryStarterQuestions(undefined)).toEqual([]);
    expect(rankedSummaryStarterQuestions({ ...syntheticReportSummary(), concerns: syntheticReportSummary().concerns.slice(0, 1), eat: [], limit: [] })).toHaveLength(1);
  });
});
