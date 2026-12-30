import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_PAGE_HEIGHT_PX, exportScreenAsPdf, isPagePdfShortcut, screenPrintCss, suspendPrintRules } from './pagePdfExport';

const key = (over: Partial<KeyboardEvent> = {}) => ({ key: 'P', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, ...over });

describe('hidden page PDF export', () => {
  it('answers only to Ctrl/Cmd+Shift+P, so ordinary printing still uses the paper layout', () => {
    expect(isPagePdfShortcut(key())).toBe(true);
    expect(isPagePdfShortcut(key({ ctrlKey: false, metaKey: true }))).toBe(true);
    expect(isPagePdfShortcut(key({ shiftKey: false }))).toBe(false);
    expect(isPagePdfShortcut(key({ altKey: true }))).toBe(false);
    expect(isPagePdfShortcut(key({ ctrlKey: false }))).toBe(false);
  });

  it('sizes the page to the screen and stays inside the print engine limit', () => {
    expect(screenPrintCss(1440.2, 2000)).toContain('size: 1441px 2000px');
    expect(screenPrintCss(1440, 90_000)).toContain(`${MAX_PAGE_HEIGHT_PX}px`);
  });

  it('switches print rules off, nested ones too, and puts them back exactly', () => {
    const print = { media: { mediaText: 'print' } };
    const nested = { media: { mediaText: 'print and (min-width: 1px)' } };
    const theme = { media: { mediaText: '(prefers-color-scheme: light)' }, cssRules: [nested] };
    const blocked = { get cssRules(): never { throw new Error('cross-origin'); } };
    const restore = suspendPrintRules([{ cssRules: [print, theme] }, blocked] as unknown as CSSStyleSheet[], () => true);
    expect([print.media.mediaText, nested.media.mediaText, theme.media.mediaText]).toEqual(['not all', 'not all', '(prefers-color-scheme: light)']);
    restore();
    expect([print.media.mediaText, nested.media.mediaText]).toEqual(['print', 'print and (min-width: 1px)']);
  });

  it('pins the layout the person is looking at, so paper width cannot swap in the narrow one', () => {
    const narrow = { media: { mediaText: '(max-width: 900px)' }, cssRules: [] };
    const wide = { media: { mediaText: '(min-width: 901px)' }, cssRules: [] };
    const restore = suspendPrintRules([{ cssRules: [narrow, wide] }] as unknown as CSSStyleSheet[], (query) => query.includes('min-width'));
    expect([narrow.media.mediaText, wide.media.mediaText]).toEqual(['not all', 'all']);
    restore();
    expect([narrow.media.mediaText, wide.media.mediaText]).toEqual(['(max-width: 900px)', '(min-width: 901px)']);
  });

  it('has no visible control: only the page installs it', () => {
    const root = new URL('../../', import.meta.url);
    const users = (readdirSync(root, { recursive: true }) as string[])
      .filter((file) => /\.(?:svelte|ts)$/.test(file) && !/pagePdfExport/.test(file))
      .filter((file) => readFileSync(new URL(file, root), 'utf8').match(/import[^;]*pagePdfExport/));
    expect(users.map((file) => file.replaceAll('\\', '/'))).toEqual(['routes/+page.svelte']);
  });
});

describe('hidden page PDF export and the print call', () => {
  function stubPage(print: () => unknown) {
    const target = Object.assign(new EventTarget(), {
      print,
      setTimeout: (handler: () => void, delay: number) => setTimeout(handler, delay),
    });
    const dataset: Record<string, string> = {};
    vi.stubGlobal('window', target);
    vi.stubGlobal('document', {
      querySelector: () => null,
      styleSheets: [],
      createElement: () => ({ remove: vi.fn() }),
      head: { append: vi.fn() },
      documentElement: { dataset, clientWidth: 1200, clientHeight: 800 },
    });
    return { target, dataset };
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps the screen layout after a promise-returning print until the person is back', async () => {
    vi.useFakeTimers();
    const { target, dataset } = stubPage(() => Promise.resolve());
    const onError = vi.fn();

    await exportScreenAsPdf(onError);
    target.dispatchEvent(new Event('afterprint'));
    expect(dataset.screenPrint).toBe('true');

    vi.advanceTimersByTime(1000);
    target.dispatchEvent(new Event('keydown'));
    expect(dataset.screenPrint).toBeUndefined();
    expect(onError).not.toHaveBeenCalled();
  });

  it('restores the page and reports a rejected print', async () => {
    const { dataset } = stubPage(() => Promise.reject(new Error('webview.print not allowed')));
    const onError = vi.fn();

    await exportScreenAsPdf(onError);

    expect(dataset.screenPrint).toBeUndefined();
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('not allowed'));
  });
});
