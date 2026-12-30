// ./src/lib/components/report/clinicianPrint.ts
/*
Purpose: Print the clinician sheet from its own element under document.body, outside the report's component tree.
Why: print CSS hides every other top-level element, and a render error in the sheet must reach the caller as a normal
error instead of replacing the whole app with the error page.
Lifetime: neither the return of `window.print()` nor `afterprint` means the dialog is closed (utils/printDialog.ts),
so neither removes the sheet. It stays mounted, invisible on screen, until the person uses the app again (a press or a
key) or another print starts.
*/
import { flushSync, mount, unmount } from 'svelte';
import type { ClinicianSummary } from '../../utils/clinicianSummary';
import { printThenRestoreOnReturn } from '../../utils/printDialog';
import ClinicianPrintSheet from './ClinicianPrintSheet.svelte';

export const CLINICIAN_PRINT_HOST_CLASS = 'clinician-print-host';
/** Let layout settle before the print engine reads the page. */
const LAYOUT_DELAY_MS = 150;

let releaseCurrent: (() => void) | null = null;

/** Removes the mounted sheet and the clinician print target. Safe to call when nothing is mounted. */
export function releaseClinicianPrintSheet(): void {
  releaseCurrent?.();
}

/** Mounts the sheet, opens the print dialog and leaves the sheet in place until the person is back. Throws on failure. */
export async function printClinicianSheet(summary: ClinicianSummary): Promise<void> {
  releaseClinicianPrintSheet();

  const host = document.createElement('div');
  host.className = CLINICIAN_PRINT_HOST_CLASS;
  document.body.appendChild(host);
  let sheet: Record<string, unknown> | null = null;

  const release = () => {
    if (releaseCurrent !== release) return;
    releaseCurrent = null;
    delete document.documentElement.dataset.printTarget;
    if (sheet) void unmount(sheet);
    host.remove();
  };
  releaseCurrent = release;

  try {
    sheet = mount(ClinicianPrintSheet, { target: host, props: { summary } });
    flushSync();
    document.documentElement.dataset.printTarget = 'clinician';
    await new Promise<void>((resolve) => window.setTimeout(resolve, LAYOUT_DELAY_MS));
    if (releaseCurrent !== release) return;
    await printThenRestoreOnReturn(release);
  } catch (error) {
    release();
    throw error;
  }
}
