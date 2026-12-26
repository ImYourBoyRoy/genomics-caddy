// ./src/lib/utils/skipToResults.ts
/*
Module Docstring:
Purpose: Where the "Skip to your results" link sends keyboard focus.
Responsibilities:
- Pick the first heading inside the open tab's panel, so the person lands on a useful place and a screen reader
  announces one heading instead of the whole main area.
- Fall back to the main area itself (it is focusable with tabindex="-1") while the panel has no heading yet.
Operational Notes: Focus on a heading or on the main area does not trap anything: the next Tab moves to the first
  tabbable control after that point, because browsers start sequential focus navigation from the focused element.
  A heading gets tabindex="-1" (focusable by script, not a tab stop), so it never adds a tab stop. Pure helpers take
  a minimal DOM shape so they can be tested without a browser.
*/

export const SKIP_TARGET_ID = 'main-content';
// `:not([hidden])`: the Report stays mounted but hidden while another tab is open; a hidden heading cannot take focus.
const HEADING_SELECTOR = '.tab-content > :not([hidden]) :is(h1, h2, h3, h4)';

/** The element to focus: the first heading in the tab panel, else the main area. */
export function pickSkipTarget(main: HTMLElement | null): HTMLElement | null {
  if (!main) return null;
  return main.querySelector<HTMLElement>(HEADING_SELECTOR) ?? main;
}

/** Move focus for the skip link. Returns the element that took focus, or null when the main area is missing. */
export function skipToResults(doc: Pick<Document, 'getElementById'> = document): HTMLElement | null {
  const target = pickSkipTarget(doc.getElementById(SKIP_TARGET_ID));
  if (!target) return null;
  // A heading is not focusable by default; -1 allows focus() without adding a tab stop.
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus();
  return target;
}
