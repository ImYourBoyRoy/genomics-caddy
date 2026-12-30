import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClinicianSummary } from '../../utils/clinicianSummary';

vi.mock('svelte', () => ({ flushSync: vi.fn(), mount: vi.fn(() => ({})), unmount: vi.fn(() => Promise.resolve()) }));
vi.mock('./ClinicianPrintSheet.svelte', () => ({ default: {} }));
const { printClinicianSheet, releaseClinicianPrintSheet } = await import('./clinicianPrint');

const summary = {} as ClinicianSummary;

function stubPage(print: () => unknown) {
  const target = Object.assign(new EventTarget(), {
    print,
    setTimeout: (handler: () => void, delay: number) => setTimeout(handler, delay),
  });
  const host = { className: '', remove: vi.fn() };
  const dataset: Record<string, string> = {};
  vi.stubGlobal('window', target);
  vi.stubGlobal('document', { createElement: () => host, body: { appendChild: vi.fn() }, documentElement: { dataset } });
  return { target, host, dataset };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  releaseClinicianPrintSheet();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('printClinicianSheet', () => {
  it.each([
    ['returns nothing (WebView2, WebKitGTK)', () => undefined],
    ['returns a promise (macOS)', () => Promise.resolve()],
  ])('finishes and keeps the sheet until the person is back when print %s', async (_name, print) => {
    const { target, host, dataset } = stubPage(print);

    const run = printClinicianSheet(summary);
    await vi.advanceTimersByTimeAsync(150);
    await run;
    target.dispatchEvent(new Event('afterprint'));
    expect(dataset.printTarget).toBe('clinician');
    expect(host.remove).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    target.dispatchEvent(new Event('pointerdown'));
    expect(dataset.printTarget).toBeUndefined();
    expect(host.remove).toHaveBeenCalledTimes(1);
  });

  it('removes the sheet and throws when print is rejected', async () => {
    const { host, dataset } = stubPage(() => Promise.reject(new Error('webview.print not allowed')));

    const failure = expect(printClinicianSheet(summary)).rejects.toThrow('not allowed');
    await vi.advanceTimersByTimeAsync(150);
    await failure;

    expect(dataset.printTarget).toBeUndefined();
    expect(host.remove).toHaveBeenCalledTimes(1);
  });
});
