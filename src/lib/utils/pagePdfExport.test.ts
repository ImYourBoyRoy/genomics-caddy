import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_PAGE_HEIGHT_PX, isPagePdfShortcut, screenPrintCss, suspendPrintRules } from './pagePdfExport';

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
