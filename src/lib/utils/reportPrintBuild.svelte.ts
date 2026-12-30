// ./src/lib/utils/reportPrintBuild.svelte.ts
/*
Purpose: Tell every report view and chapter to build its content because the page is about to be printed. Views and chapters
are built on first use, so paper needs the ones nobody opened too, including chapters inside a view that was never shown.
Notes: `flushSync` makes the content exist before the print engine lays the page out, also when `window.print()` is called
from code. The hidden "save this screen" shortcut (pagePdfExport.ts) prints only what is on screen, and the clinician sheet
prints alone (clinicianPrint.ts), so neither asks for anything.
*/
import { flushSync } from 'svelte';

export const printBuild = $state({ requested: false });

export function requestPrintBuild(): void {
  const { screenPrint, printTarget } = document.documentElement.dataset;
  if (screenPrint === 'true' || printTarget === 'clinician') return;
  flushSync(() => {
    printBuild.requested = true;
  });
}

export function endPrintBuild(): void {
  printBuild.requested = false;
}
