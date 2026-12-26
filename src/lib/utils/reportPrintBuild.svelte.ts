// ./src/lib/utils/reportPrintBuild.svelte.ts
/*
Purpose: Tell every report view and chapter to build its content because the page is about to be printed. Views and chapters
are built on first use, so paper needs the ones nobody opened too, including chapters inside a view that was never shown.
Notes: `flushSync` makes the content exist before the print engine lays the page out, also when `window.print()` is called
from code. The hidden "save this screen" shortcut (pagePdfExport.ts) prints only what is on screen, so it asks for nothing.
*/
import { flushSync } from 'svelte';

export const printBuild = $state({ requested: false });

export function requestPrintBuild(): void {
  if (document.documentElement.dataset.screenPrint === 'true') return;
  flushSync(() => {
    printBuild.requested = true;
  });
}

export function endPrintBuild(): void {
  printBuild.requested = false;
}
