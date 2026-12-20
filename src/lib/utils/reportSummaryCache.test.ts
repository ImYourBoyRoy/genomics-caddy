import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GeneratedReport } from '../types/genomics';

const { derive, buildCalls } = vi.hoisted(() => ({
  derive: vi.fn(() => ({ topFindings: [], diet: { themes: [] } })),
  buildCalls: [] as unknown[],
}));
vi.mock('./actionabilityEngine', () => ({ deriveActionablePlan: derive }));
// Wrap the real builder so a test can see exactly what the cache hands it.
vi.mock('./reportSummary', async (importOriginal) => {
  const original = await importOriginal<typeof import('./reportSummary')>();
  return {
    ...original,
    buildReportSummary: (input: Parameters<typeof original.buildReportSummary>[0]) => {
      buildCalls.push(input);
      return original.buildReportSummary(input);
    },
  };
});

import { summaryForReport } from './reportSummaryCache';

const emptyReport = () => ({ sections: [] }) as unknown as GeneratedReport;

describe('summaryForReport', () => {
  beforeEach(() => {
    derive.mockClear();
    buildCalls.length = 0;
  });

  it('returns null without a report and never derives a plan for it', () => {
    expect(summaryForReport(null)).toBeNull();
    expect(summaryForReport(undefined)).toBeNull();
    expect(derive).not.toHaveBeenCalled();
  });

  it('builds the summary once per report object and returns the same object every time', () => {
    const report = emptyReport();
    const first = summaryForReport(report);
    expect(first).not.toBeNull();
    expect(first?.concerns).toEqual([]);
    expect(summaryForReport(report)).toBe(first);
    expect(derive).toHaveBeenCalledTimes(1);
  });

  it('uses a plan the caller already derived instead of deriving another', () => {
    const report = emptyReport();
    summaryForReport(report, { topFindings: [], diet: { themes: [] } } as never);
    expect(derive).not.toHaveBeenCalled();
  });

  it('treats a new report object as a new report', () => {
    const first = summaryForReport(emptyReport());
    const second = summaryForReport(emptyReport());
    expect(second).not.toBe(first);
    expect(derive).toHaveBeenCalledTimes(2);
  });

  it('keeps one summary per population group and recomputes when the group changes', () => {
    const report = emptyReport();
    const none = summaryForReport(report);
    const eur = summaryForReport(report, undefined, 'EUR');
    const afr = summaryForReport(report, undefined, 'AFR');
    expect(eur).not.toBe(none);
    expect(afr).not.toBe(eur);
    expect(summaryForReport(report, undefined, 'EUR')).toBe(eur);
    expect(summaryForReport(report, undefined, 'AFR')).toBe(afr);
    // "No group" is one entry whether it arrives as undefined or null.
    expect(summaryForReport(report, undefined, null)).toBe(none);
    expect(summaryForReport(report, undefined, undefined)).toBe(none);
  });

  it('hands the chosen group to the summary builder as `ancestry`', () => {
    summaryForReport(emptyReport(), undefined, 'EAS');
    summaryForReport(emptyReport());
    expect(buildCalls.map((input) => (input as { ancestry?: unknown }).ancestry)).toEqual(['EAS', null]);
  });
});
