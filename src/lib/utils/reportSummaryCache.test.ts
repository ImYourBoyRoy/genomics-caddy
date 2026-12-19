import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GeneratedReport } from '../types/genomics';

const { derive } = vi.hoisted(() => ({ derive: vi.fn(() => ({ topFindings: [], diet: { themes: [] } })) }));
vi.mock('./actionabilityEngine', () => ({ deriveActionablePlan: derive }));

import { summaryForReport } from './reportSummaryCache';

const emptyReport = () => ({ sections: [] }) as unknown as GeneratedReport;

describe('summaryForReport', () => {
  beforeEach(() => derive.mockClear());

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
});
