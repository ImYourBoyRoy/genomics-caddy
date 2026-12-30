// ./src/lib/utils/pagePdfExport.ts
/*
Purpose: Hidden "save this screen as a PDF" action for design reviews (Ctrl/Cmd+Shift+P). It has no button on purpose:
people already have Report PDF and Clinician PDF, which use the paper layout. This one keeps the app exactly as it looks on
screen (sidebar, tabs, colours, open and closed panels) and unrolls the scrolling pane so the whole page is visible.
How: the app's paper rules live in `@media print` blocks that hide the sidebar and turn everything white, so those blocks
are switched off, and window-size rules are pinned, for this one print and restored afterwards. A small added style removes the fixed heights.
Inputs: a KeyboardEvent, or a direct call. Outputs: the system print dialog; the person picks "Save as PDF".
Privacy: nothing is written or sent by the app. The page can show DNA letters, so the file is as private as the report.
The screen layout comes back when the person uses the app again (utils/printDialog.ts).
Notes: one tall page when the print engine honours the @page size (Chromium/WebView2). WebKit engines may split it into
normal pages instead.
*/

import { printThenRestoreOnReturn } from './printDialog';

const STYLE_ID = 'page-pdf-export-style';
/** Chromium refuses pages taller than 200 inches (19,200 CSS px); longer screens continue on a second page. */
export const MAX_PAGE_HEIGHT_PX = 19_000;

export function isPagePdfShortcut(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): boolean {
  return (event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'p';
}

/** Rules that let the whole screen flow onto paper, sized to the real content. */
export function screenPrintCss(widthPx: number, heightPx: number): string {
  const width = Math.max(1, Math.ceil(widthPx));
  const height = Math.min(MAX_PAGE_HEIGHT_PX, Math.max(1, Math.ceil(heightPx)));
  return `@media print {
  @page { size: ${width}px ${height}px; margin: 0; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body, body > div, .app-shell-stack, .app-layout, .main-slot, .main-content, .nav-region, .nav-rail, .sidebar-region, .sidebar, .sidebar-scroll {
    height: auto !important; max-height: none !important; overflow: visible !important;
  }
  .content-header, .dashboard-v2 > .view-bar { position: static !important; }
  .skip-link { display: none !important; }
}`;
}

/**
 * Turn off every existing `@media print` block, and pin window-size rules to what they are right now: print engines test
 * them against a paper-sized page, which would swap in the narrow layout. Returns a function that puts everything back.
 */
export function suspendPrintRules(
  sheets: Iterable<CSSStyleSheet>,
  matches: (query: string) => boolean = (query) => window.matchMedia(query).matches,
): () => void {
  const changed: { media: MediaList; text: string }[] = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      const media = (rule as CSSMediaRule).media;
      if (media && /\bprint\b/.test(media.mediaText)) {
        changed.push({ media, text: media.mediaText });
        media.mediaText = 'not all';
        continue;
      }
      if (media && /\b(?:width|height)\b/.test(media.mediaText)) {
        const text = media.mediaText;
        const applies = matches(text);
        changed.push({ media, text });
        media.mediaText = applies ? 'all' : 'not all';
        if (!applies) continue;
      }
      if ((rule as CSSGroupingRule).cssRules) visit((rule as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of sheets) {
    try {
      visit(sheet.cssRules);
    } catch {
      // A sheet from another origin cannot be read; the app ships none.
    }
  }
  return () => {
    for (const entry of changed) entry.media.mediaText = entry.text;
  };
}

let restoreActive: (() => void) | null = null;

/** Prepare the document so the next print shows the live screen. Exported so the layout can be checked without a dialog. */
export function prepareScreenPrint(doc: Document = document): () => void {
  if (restoreActive) return restoreActive;
  const main = doc.querySelector<HTMLElement>('.main-content');
  const sidebar = doc.querySelector<HTMLElement>('.sidebar-scroll');
  const footerRoom = 96;
  const height = Math.max(main?.scrollHeight ?? 0, (sidebar?.scrollHeight ?? 0) + footerRoom, doc.documentElement.clientHeight);
  const restoreRules = suspendPrintRules(Array.from(doc.styleSheets));
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = screenPrintCss(doc.documentElement.clientWidth, height + footerRoom);
  doc.head.append(style);
  // AppShell reads this so a paper-sized viewport does not flip the app into its narrow layout mid-print.
  doc.documentElement.dataset.screenPrint = 'true';
  restoreActive = () => {
    restoreActive = null;
    delete doc.documentElement.dataset.screenPrint;
    style.remove();
    restoreRules();
  };
  return restoreActive;
}

export async function exportScreenAsPdf(onError: (message: string) => void): Promise<void> {
  if (restoreActive) return;
  try {
    await printThenRestoreOnReturn(prepareScreenPrint());
  } catch (error) {
    onError('Page PDF failed: ' + String(error));
  }
}

/** Install the hidden shortcut. Returns the uninstall function. */
export function installPagePdfShortcut(onError: (message: string) => void): () => void {
  const onKeydown = (event: KeyboardEvent) => {
    if (!isPagePdfShortcut(event)) return;
    event.preventDefault();
    void exportScreenAsPdf(onError);
  };
  window.addEventListener('keydown', onKeydown);
  return () => window.removeEventListener('keydown', onKeydown);
}
