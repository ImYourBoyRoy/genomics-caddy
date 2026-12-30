import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { printThenRestoreOnReturn, RETURN_ARM_DELAY_MS } from './printDialog';

function stubWindow(print: () => unknown): EventTarget {
  const target = Object.assign(new EventTarget(), {
    print,
    setTimeout: (handler: () => void, delay: number) => setTimeout(handler, delay),
  });
  vi.stubGlobal('window', target);
  return target;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('print permission', () => {
  it('lets the main window print: macOS routes window.print through the webview print command', () => {
    const capability = JSON.parse(
      readFileSync(new URL('../../../src-tauri/capabilities/default.json', import.meta.url), 'utf8'),
    ) as { windows: string[]; permissions: string[] };

    expect(capability.windows).toContain('main');
    expect(capability.permissions).toContain('core:webview:allow-print');
  });
});

describe('printThenRestoreOnReturn', () => {
  it('leaves the page prepared after a synchronous print, whatever afterprint does, until the person is back', async () => {
    const target = stubWindow(() => undefined);
    const restore = vi.fn();

    await printThenRestoreOnReturn(restore);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('afterprint'));
    vi.advanceTimersByTime(RETURN_ARM_DELAY_MS);
    target.dispatchEvent(new Event('afterprint'));
    expect(restore).not.toHaveBeenCalled();

    target.dispatchEvent(new Event('keydown'));
    target.dispatchEvent(new Event('pointerdown'));
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it('waits for a promise-returning print before arming the return', async () => {
    let finishPrint!: () => void;
    const printed = new Promise<void>((resolve) => {
      finishPrint = resolve;
    });
    const target = stubWindow(() => printed);
    const restore = vi.fn();
    let settled = false;

    const run = printThenRestoreOnReturn(restore).then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(RETURN_ARM_DELAY_MS * 2);
    target.dispatchEvent(new Event('pointerdown'));
    expect(settled).toBe(false);
    expect(restore).not.toHaveBeenCalled();

    finishPrint();
    await run;
    vi.advanceTimersByTime(RETURN_ARM_DELAY_MS);
    target.dispatchEvent(new Event('pointerdown'));
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it('restores at once and throws when print is rejected', async () => {
    const target = stubWindow(() => Promise.reject(new Error('webview.print not allowed')));
    const restore = vi.fn();

    await expect(printThenRestoreOnReturn(restore)).rejects.toThrow('not allowed');
    expect(restore).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(RETURN_ARM_DELAY_MS);
    target.dispatchEvent(new Event('pointerdown'));
    expect(restore).toHaveBeenCalledTimes(1);
  });
});
