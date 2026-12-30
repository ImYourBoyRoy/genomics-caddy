// ./src/lib/utils/printDialog.ts
/*
Purpose: The one way the app opens the system print dialog after preparing the page for paper.
Engines differ: WebView2 and WebKitGTK run `window.print()` as a plain call that returns nothing. On macOS Tauri
replaces it with an IPC call that returns a promise, which rejects without the `core:webview:allow-print` permission.
Neither the return nor `afterprint` means the dialog is closed (WebView2 can do both while it is open, WKWebView may
never fire the event), so the page is put back when the person uses the app again: a press or a key.
*/

const RETURN_EVENTS = ['pointerdown', 'keydown'] as const;
/** Input this soon after the dialog was asked for is a second click on the way to it, not a return. */
export const RETURN_ARM_DELAY_MS = 1000;

/**
 * Opens the print dialog. A failure runs `restore` at once and is thrown to the caller. Otherwise this resolves as soon
 * as the call returns, so no button waits for the dialog, and `restore` runs on the first input after the person is
 * back. `restore` may therefore run late: it must do nothing when another print has taken over.
 */
export async function printThenRestoreOnReturn(restore: () => void): Promise<void> {
  try {
    await (window.print() as unknown);
  } catch (error) {
    restore();
    throw error;
  }

  window.setTimeout(() => {
    const onReturn = () => {
      for (const type of RETURN_EVENTS) window.removeEventListener(type, onReturn, true);
      restore();
    };
    for (const type of RETURN_EVENTS) window.addEventListener(type, onReturn, true);
  }, RETURN_ARM_DELAY_MS);
}
