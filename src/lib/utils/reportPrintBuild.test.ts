import { afterEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('$state', <T>(value: T): T => value);
vi.mock('svelte', () => ({ flushSync: (run: () => void) => run() }));
const { printBuild, requestPrintBuild, endPrintBuild } = await import('./reportPrintBuild.svelte');

function stubDataset(dataset: Record<string, string>): void {
  vi.stubGlobal('document', { documentElement: { dataset } });
}

afterEach(() => {
  endPrintBuild();
});

describe('report print build', () => {
  it('builds the hidden report for an ordinary print and lets it go afterwards', () => {
    stubDataset({});
    requestPrintBuild();
    expect(printBuild.requested).toBe(true);
    endPrintBuild();
    expect(printBuild.requested).toBe(false);
  });

  it('builds nothing when only the clinician sheet or the live screen is printed', () => {
    for (const dataset of [{ printTarget: 'clinician' }, { screenPrint: 'true' }] as Record<string, string>[]) {
      stubDataset(dataset);
      requestPrintBuild();
      expect(printBuild.requested).toBe(false);
    }
  });
});
