// ./src/lib/utils/printFlow.ts
/*
Purpose: Keep the printed report readable on WebKit (macOS and Linux). WebKit splits tall grid and flex boxes badly
across pages: lines are sliced, headings overlap and large parts of a page stay blank.
How it works: just before printing, every tall grid or column box becomes a plain block (styles/print.css
`.print-flow`); the returned function puts the screen layout back. Short rows (chips, labels) are left alone.
Notes: Chromium (WebView2 on Windows) paginates these boxes correctly and is not touched.
*/

/** Boxes shorter than this stay as they are: they fit on a page and are kept whole. */
export const FLOW_MIN_HEIGHT_PX = 240;
export const FLOW_CLASS = 'print-flow';

export function needsPrintFlow(userAgent: string): boolean {
  return userAgent.includes('AppleWebKit') && !/Chrome|Chromium|Edg\//.test(userAgent);
}

/** Marks the boxes under `root` that must print as blocks. Returns the function that removes the marks. */
export function flowForPrint(root: Element | null, userAgent = navigator.userAgent): () => void {
  if (!root || !needsPrintFlow(userAgent)) return () => {};
  // Measure everything before changing anything, so one change does not move the next measurement.
  const tall = [root, ...root.querySelectorAll('*')].filter((element) => {
    if (!(element instanceof HTMLElement) || element.offsetHeight <= FLOW_MIN_HEIGHT_PX) return false;
    const { display } = getComputedStyle(element);
    return /^(inline-)?(grid|flex)$/.test(display);
  });
  for (const element of tall) element.classList.add(FLOW_CLASS);
  return () => {
    for (const element of tall) element.classList.remove(FLOW_CLASS);
  };
}
