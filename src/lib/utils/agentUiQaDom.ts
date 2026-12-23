// ./src/lib/utils/agentUiQaDom.ts
/*
Purpose: DOM side of the QA bridge's scroll, focus and key routes (the pure rules live in agentUiQa.ts).
Responsibilities:
- scrollMain: scroll the real scrolling container of the main area and report which bars are stuck at the top.
- focusNext / focusReport: move focus in tab order and describe the focused control.
- pressQaKey: send an allow-listed key and carry out the browser default that synthetic events skip.
Key Inputs: route arguments from window.__GENOMICS_CADDY_UI__ (see agentUiBridge.ts).
Key Outputs: geometry, roles, short control names and computed focus styles; never a form value, genotype
text, profile name or file content.
Operational Notes: QA only. Reached through the loopback bridge, which is off in release builds unless
GENOMICS_AGENT_UI=1. The bridge passes in its own "is this text public" test so every route shares one privacy rule.
*/

import {
  PRIVATE_UI_SELECTORS,
  QA_PRIVATE_NAME,
  QA_PROFILE_NAME,
  QA_PROFILE_NAME_SELECTORS,
  QA_STICKY_NEAR_TOP_PX,
  classifySticky,
  implicitRole,
  isScrollKey,
  nextTabStop,
  normalizeQaKey,
  parseFocusDirection,
  parseScrollRequest,
  redactTerms,
  resolveScrollTop,
  scrollKeyDelta,
  scrollTopForElement,
  summarizeSticky,
  tabOrder,
  trimAccessibleName,
  type StickySummaryItem,
  type TabStopInput,
} from './agentUiQa';

export interface QaDomDeps {
  /** True when a text node may be shown to a QA caller (hidden, private and closed-disclosure text is not). */
  isPublicTextNode: (node: Node) => boolean;
  /** Terms (the open profile's name) that must never appear in a returned control name. */
  redactions: () => string[];
}

export interface QaRect {
  top: number;
  bottom: number;
  left: number;
  height: number;
  width: number;
}

export interface QaElementRef {
  tag: string;
  id: string | null;
  classes: string[];
}

export interface QaStickyElement extends QaElementRef {
  position: string;
  top: string;
  stuck: boolean;
  rect: QaRect;
}

export interface QaStickyReport {
  nearTopPx: number;
  elements: QaStickyElement[];
  /** Separate bars that are pinned (a bar and what sits inside it count once). The lead asserts this is 1. */
  outermostStuckCount: number;
  /** Lowest edge of any pinned bar, in window pixels. */
  stuckBottom: number;
}

export interface QaScrollResult {
  ok: boolean;
  detail: string;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  maxScrollTop: number;
  atTop: boolean;
  atBottom: boolean;
  container: QaElementRef;
  sticky: QaStickyReport;
}

export interface QaFocusedElement extends QaElementRef {
  role: string | null;
  /** aria-label, label text or visible text, at most 60 characters; never an input value. */
  name: string;
  inputType: string | null;
  tabindex: number | null;
  focusVisible: boolean;
  outline: { width: string; style: string; color: string; offset: string };
  boxShadow: string;
  rect: QaRect;
  inViewport: boolean;
  /** True when something else is painted on top of the control's centre (for example a sticky bar). */
  covered: boolean;
  coveredBy: QaElementRef | null;
}

export interface QaFocusResult {
  ok: boolean;
  detail: string;
  moved?: boolean;
  wrapped?: boolean;
  /** The page's own Tab handler (a focus trap) took the key, so the page chose the next control. */
  handledByApp?: boolean;
  tabStopCount?: number;
  element: QaFocusedElement | null;
}

const STICKY_LIST_LIMIT = 12;

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function rectOf(element: Element): QaRect {
  const rect = element.getBoundingClientRect();
  return {
    top: round(rect.top),
    bottom: round(rect.bottom),
    left: round(rect.left),
    height: round(rect.height),
    width: round(rect.width),
  };
}

function refOf(element: Element): QaElementRef {
  const id = element.getAttribute('id');
  return {
    tag: element.tagName.toLowerCase(),
    id: id ? id.slice(0, 60) : null,
    classes: Array.from(element.classList).slice(0, 4),
  };
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => resolve();
    // A window that is hidden does not paint, so never wait on animation frames alone.
    window.setTimeout(done, 120);
    requestAnimationFrame(() => requestAnimationFrame(done));
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Scroll
// ---------------------------------------------------------------------------------------------------------------

function isScrollableY(element: Element): boolean {
  return ['auto', 'scroll', 'overlay'].includes(getComputedStyle(element).overflowY);
}

/** The element that really scrolls the main area: `main.main-content`, never the clipped outer frame. */
export function findScrollContainer(): HTMLElement {
  const main = document.querySelector<HTMLElement>('main.main-content');
  if (main && isScrollableY(main)) return main;
  const fallback = Array.from(document.querySelectorAll<HTMLElement>('main, [role="main"]')).find(isScrollableY);
  if (fallback) return fallback;
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

function containerTopOf(container: HTMLElement): number {
  return container === document.scrollingElement || container === document.documentElement
    ? 0
    : container.getBoundingClientRect().top;
}

function setScrollTopNow(container: HTMLElement, top: number) {
  // Smooth scrolling in CSS would only get part of the way before the report is read.
  const previous = container.style.scrollBehavior;
  container.style.scrollBehavior = 'auto';
  container.scrollTop = top;
  container.style.scrollBehavior = previous;
}

/** Every pinned (sticky or fixed) element at the top of the window, with its rectangle. */
export function collectStickyAtTop(container: HTMLElement): QaStickyReport {
  const containerTop = containerTopOf(container);
  const found: Array<{ element: HTMLElement; entry: QaStickyElement }> = [];
  for (const element of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
    const style = getComputedStyle(element);
    if (style.position !== 'sticky' && style.position !== 'fixed') continue;
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
    if (element.closest('[hidden], [inert]')) continue;
    const rect = element.getBoundingClientRect();
    const verdict = classifySticky({
      position: style.position,
      topCss: style.top,
      rectTop: rect.top,
      rectBottom: rect.bottom,
      rectWidth: rect.width,
      rectHeight: rect.height,
      containerTop,
    });
    if (!verdict.atTop) continue;
    found.push({
      element,
      entry: {
        ...refOf(element),
        position: style.position,
        top: style.top,
        stuck: verdict.stuck,
        rect: rectOf(element),
      },
    });
  }
  found.sort((a, b) => a.entry.rect.top - b.entry.rect.top || a.entry.rect.left - b.entry.rect.left);
  const items: StickySummaryItem[] = found.map(({ element, entry }) => ({
    stuck: entry.stuck,
    rectBottom: entry.rect.bottom,
    hasStuckAncestor: found.some((other) => other.entry.stuck && other.element !== element && other.element.contains(element)),
  }));
  const summary = summarizeSticky(items);
  return {
    nearTopPx: QA_STICKY_NEAR_TOP_PX,
    elements: found.slice(0, STICKY_LIST_LIMIT).map(({ entry }) => entry),
    outermostStuckCount: summary.outermostStuckCount,
    stuckBottom: summary.stuckBottom,
  };
}

function findVisibleTextElement(container: HTMLElement, text: string, deps: QaDomDeps): HTMLElement | null {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (parent && (node.textContent || '').replace(/\s+/g, ' ').trim() === text && deps.isPublicTextNode(node)) {
      if (parent.getClientRects().length > 0) return parent;
    }
    node = walker.nextNode();
  }
  return null;
}

function scrollReport(container: HTMLElement, ok: boolean, detail: string): QaScrollResult {
  const max = Math.max(0, container.scrollHeight - container.clientHeight);
  const top = Math.round(container.scrollTop);
  return {
    ok,
    detail,
    scrollTop: top,
    scrollHeight: container.scrollHeight,
    clientHeight: container.clientHeight,
    maxScrollTop: max,
    atTop: top <= 0,
    atBottom: top >= max - 1,
    container: refOf(container),
    sticky: collectStickyAtTop(container),
  };
}

/** `{to:"top"|"bottom"}`, `{by:pixels}` or `{toText:"exact visible text"}`. */
export async function scrollMain(args: unknown, deps: QaDomDeps): Promise<QaScrollResult> {
  const container = findScrollContainer();
  const request = parseScrollRequest(args);
  if ('error' in request) return scrollReport(container, false, request.error);

  const max = Math.max(0, container.scrollHeight - container.clientHeight);
  let target: number | null = resolveScrollTop(request, container.scrollTop, max);
  let detail = 'scrolled';
  if (request.kind === 'text') {
    const element = findVisibleTextElement(container, request.text, deps);
    if (!element) return scrollReport(container, false, 'no visible text in the main area equals the given text');
    const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
    const padding = Number.parseFloat(getComputedStyle(container).scrollPaddingTop) || 0;
    target = scrollTopForElement({
      elementTop: element.getBoundingClientRect().top,
      containerTop: containerTopOf(container),
      scrollTop: container.scrollTop,
      scrollMarginTop: margin,
      scrollPaddingTop: padding,
      maxScrollTop: max,
    });
    detail = `scrolled to <${element.tagName.toLowerCase()}> (scroll-margin ${Math.round(margin)}px, scroll-padding ${Math.round(padding)}px)`;
  }
  if (target !== null) setScrollTopNow(container, target);
  await nextPaint();
  return scrollReport(container, true, detail);
}

// ---------------------------------------------------------------------------------------------------------------
// Names and focus description
// ---------------------------------------------------------------------------------------------------------------

const SKIPPED_TEXT_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'SCRIPT', 'STYLE', 'OPTION']);

/** Visible text under an element, leaving out form controls, hidden parts, private parts and profile names. */
function ownText(element: Element, depth = 0): string {
  if (depth > 8) return '';
  let out = '';
  for (const child of Array.from(element.childNodes)) {
    if (out.length > 200) break;
    if (child.nodeType === Node.TEXT_NODE) {
      out += ` ${child.textContent ?? ''}`;
      continue;
    }
    if (!(child instanceof HTMLElement)) continue;
    if (SKIPPED_TEXT_TAGS.has(child.tagName)) continue;
    if (child.hidden || child.getAttribute('aria-hidden') === 'true') continue;
    if (child.matches(PRIVATE_UI_SELECTORS)) {
      out += ` ${QA_PRIVATE_NAME}`;
      continue;
    }
    if (child.matches(QA_PROFILE_NAME_SELECTORS)) {
      out += ` ${QA_PROFILE_NAME}`;
      continue;
    }
    if (child.tagName === 'IMG') {
      out += ` ${child.getAttribute('alt') ?? ''}`;
      continue;
    }
    out += ` ${ownText(child, depth + 1)}`;
  }
  return out;
}

function labelledByText(element: Element): string {
  const ids = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean).slice(0, 6);
  return ids
    .map((id) => document.getElementById(id))
    .filter((node): node is HTMLElement => node !== null)
    .map((node) => ownText(node))
    .join(' ');
}

/** The name a screen reader would speak, as text. Never reads `value`, never returns private or profile text. */
export function accessibleNameOf(element: HTMLElement, deps: QaDomDeps): string {
  let raw = '';
  if (element.closest(PRIVATE_UI_SELECTORS)) {
    raw = QA_PRIVATE_NAME;
  } else if (element.closest(QA_PROFILE_NAME_SELECTORS)) {
    raw = QA_PROFILE_NAME;
  } else {
    const isField = element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;
    const labelled = labelledByText(element);
    const ariaLabel = element.getAttribute('aria-label') ?? '';
    if (labelled.trim()) {
      raw = labelled;
    } else if (ariaLabel.trim()) {
      raw = ariaLabel;
    } else if (isField) {
      const labels = Array.from((element as HTMLInputElement).labels ?? []);
      raw = labels.map((label) => ownText(label)).join(' ');
      if (!raw.trim()) raw = element.getAttribute('title') ?? '';
      if (!raw.trim()) raw = element.getAttribute('placeholder') ?? '';
    } else {
      raw = ownText(element);
      if (!raw.trim()) raw = element.getAttribute('title') ?? '';
    }
  }
  return trimAccessibleName(redactTerms(raw, deps.redactions()));
}

function describeElement(element: HTMLElement, deps: QaDomDeps): QaFocusedElement {
  const style = getComputedStyle(element);
  let focusVisible = false;
  try {
    focusVisible = element.matches(':focus-visible');
  } catch {
    focusVisible = false;
  }
  const rect = element.getBoundingClientRect();
  const inViewport = rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
  let coveredBy: QaElementRef | null = null;
  if (inViewport && rect.width > 0 && rect.height > 0) {
    const x = Math.min(Math.max(rect.left + rect.width / 2, 0), window.innerWidth - 1);
    const y = Math.min(Math.max(rect.top + rect.height / 2, 0), window.innerHeight - 1);
    const top = document.elementFromPoint(x, y);
    if (top && top !== element && !element.contains(top)) coveredBy = refOf(top);
  }
  const tabindexAttr = element.getAttribute('tabindex');
  const tabindex = tabindexAttr !== null && /^-?\d+$/.test(tabindexAttr.trim()) ? Number.parseInt(tabindexAttr, 10) : null;
  const type = element instanceof HTMLInputElement ? element.type : null;
  return {
    ...refOf(element),
    role: element.getAttribute('role') ?? implicitRole(element.tagName, type, element.hasAttribute('href')),
    name: accessibleNameOf(element, deps),
    inputType: type,
    tabindex,
    focusVisible,
    outline: {
      width: style.outlineWidth,
      style: style.outlineStyle,
      color: style.outlineColor,
      offset: style.outlineOffset,
    },
    boxShadow: style.boxShadow.slice(0, 120),
    rect: rectOf(element),
    inViewport,
    covered: coveredBy !== null,
    coveredBy,
  };
}

/** Describe the element that has focus now (null element when focus is on the page itself). */
export function focusReport(deps: QaDomDeps): QaFocusResult {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body || active === document.documentElement) {
    return { ok: true, detail: 'nothing is focused (the page itself has focus)', element: null };
  }
  return { ok: true, detail: 'focus report', element: describeElement(active, deps) };
}

// ---------------------------------------------------------------------------------------------------------------
// Tab order
// ---------------------------------------------------------------------------------------------------------------

/** Controls a browser can focus without a tabindex. */
const NATIVE_FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  'audio[controls]',
  'video[controls]',
].join(', ');
const TABBABLE_SELECTOR = `${NATIVE_FOCUSABLE_SELECTOR}, [tabindex]`;

function isFirstSummary(element: Element): boolean {
  const parent = element.parentElement;
  return element.tagName === 'SUMMARY' && parent?.tagName === 'DETAILS' && parent.querySelector(':scope > summary') === element;
}

function isTabbableNow(element: HTMLElement): boolean {
  if (element.tagName === 'SUMMARY' && !isFirstSummary(element)) return false;
  try {
    if (element.matches(':disabled')) return false;
  } catch {
    /* :disabled is always supported; keep going */
  }
  if (element.closest('[inert]')) return false;
  const closedDetails = element.closest('details:not([open])');
  if (closedDetails && !(isFirstSummary(element) && element.parentElement === closedDetails)) return false;
  const style = getComputedStyle(element);
  if (style.visibility === 'hidden' || style.visibility === 'collapse' || style.display === 'none') return false;
  return element.getClientRects().length > 0;
}

function parseTabindex(element: Element): number | null {
  const raw = element.getAttribute('tabindex');
  return raw !== null && /^-?\d+$/.test(raw.trim()) ? Number.parseInt(raw, 10) : null;
}

function radioGroupOf(element: HTMLElement): string | null {
  if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || !element.name) return null;
  return `${element.form ? 'form' : 'page'}|${element.name}`;
}

function activeModalRoot(): ParentNode {
  try {
    const dialog = document.querySelector<HTMLElement>('dialog[open]:modal');
    if (dialog) return dialog;
  } catch {
    /* :modal is not supported everywhere */
  }
  return document.body;
}

/** Document position of the focused element among `all`, as a stop index or half a step before the next element. */
function currentPosition(all: readonly HTMLElement[], active: Element | null): number | null {
  if (!active || active === document.body || active === document.documentElement) return null;
  const index = all.indexOf(active as HTMLElement);
  if (index >= 0) return index;
  const next = all.findIndex((element) => Boolean(active.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING));
  return (next < 0 ? all.length : next) - 0.5;
}

/** What Tab (or Shift+Tab) would focus next, in tab order. Pure DOM read; moves nothing. */
export function tabStopsFor(root: ParentNode): { all: HTMLElement[]; order: number[]; positiveCount: number } {
  const all = Array.from(root.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR));
  const stops: TabStopInput[] = [];
  all.forEach((element, domIndex) => {
    if (!isTabbableNow(element)) return;
    const tabindex = parseTabindex(element);
    // A bare [tabindex] with a bad value is not a stop of its own.
    if (tabindex === null && !element.matches(NATIVE_FOCUSABLE_SELECTOR)) return;
    const group = radioGroupOf(element);
    stops.push({
      domIndex,
      tabindex,
      radioGroup: group,
      radioChecked: group ? (element as HTMLInputElement).checked : false,
    });
  });
  const order = tabOrder(stops);
  const byIndex = new Map(stops.map((stop) => [stop.domIndex, stop]));
  const positiveCount = order.filter((index) => (byIndex.get(index)?.tabindex ?? 0) > 0).length;
  return { all, order, positiveCount };
}

/** Move focus like Tab ("forward") or Shift+Tab ("back"). The page's own Tab handlers run first. */
export function focusNext(args: unknown, deps: QaDomDeps): QaFocusResult {
  const direction = parseFocusDirection(args);
  if (!direction) return { ok: false, detail: 'direction must be "forward" or "back"', element: null };

  const before = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
  const keydown = new KeyboardEvent('keydown', {
    key: 'Tab',
    code: 'Tab',
    shiftKey: direction === 'back',
    bubbles: true,
    cancelable: true,
  });
  if (!before.dispatchEvent(keydown)) {
    // A focus trap (dialog, drawer) took the key and moved focus itself.
    const after = focusReport(deps);
    return { ...after, detail: 'the page handled Tab itself', moved: document.activeElement !== before, handledByApp: true };
  }

  const { all, order, positiveCount } = tabStopsFor(activeModalRoot());
  const current = currentPosition(all, document.activeElement);
  const next = nextTabStop(order, current, direction, positiveCount);
  if (!next) return { ok: false, detail: 'no tab stops on the page', tabStopCount: 0, element: null };

  const target = all[next.domIndex];
  const options: FocusOptions & { focusVisible?: boolean } = { focusVisible: true };
  target.focus(options);
  if (document.activeElement !== target) {
    return { ok: false, detail: 'the next control did not accept focus', tabStopCount: order.length, element: null };
  }
  return {
    ok: true,
    detail: direction === 'forward' ? 'focused the next tab stop' : 'focused the previous tab stop',
    moved: document.activeElement !== before,
    wrapped: next.wrapped,
    handledByApp: false,
    tabStopCount: order.length,
    element: describeElement(target, deps),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------------------------

const BUTTON_INPUT_TYPES = ['button', 'submit', 'reset', 'image'];

function isTextEntry(element: HTMLElement): boolean {
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true;
  if (element instanceof HTMLInputElement) {
    return !BUTTON_INPUT_TYPES.includes(element.type) && !['checkbox', 'radio'].includes(element.type);
  }
  return element.isContentEditable;
}

function isDisabled(element: HTMLElement): boolean {
  return element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true';
}

/** True when the browser itself would click this control for the key (Enter or Space). */
function activatesOn(element: HTMLElement, key: string): boolean {
  if (isDisabled(element)) return false;
  if (element.tagName === 'BUTTON') return true;
  if (element.tagName === 'SUMMARY') return isFirstSummary(element);
  if (element instanceof HTMLAnchorElement) return key === 'Enter' && element.hasAttribute('href');
  if (element instanceof HTMLInputElement) {
    if (BUTTON_INPUT_TYPES.includes(element.type)) return true;
    return key === ' ' && ['checkbox', 'radio'].includes(element.type);
  }
  return false;
}

function nearestScroller(start: HTMLElement): HTMLElement {
  for (let node: HTMLElement | null = start; node && node !== document.body; node = node.parentElement) {
    if (isScrollableY(node) && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return findScrollContainer();
}

/** Send an allow-listed key to the focused control, then do what the browser would do by default. */
export function pressQaKey(rawKey: string, deps: QaDomDeps): { ok: boolean; detail: string } {
  const parsed = normalizeQaKey(rawKey);
  if (!parsed) return { ok: false, detail: `key is not allowed for UI QA: ${rawKey}` };
  const label = parsed.key === ' ' ? 'Space' : `${parsed.shiftKey ? 'Shift+' : ''}${parsed.key}`;

  if (parsed.key === 'Tab') {
    const moved = focusNext({ direction: parsed.shiftKey ? 'back' : 'forward' }, deps);
    const where = moved.element ? ` -> <${moved.element.tag}> ${moved.element.role ?? 'no role'}: ${moved.element.name || '(no name)'}` : '';
    return { ok: moved.ok, detail: `pressed: ${label}; ${moved.detail}${where}` };
  }

  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return { ok: false, detail: 'no active element' };

  const init = { key: parsed.key, shiftKey: parsed.shiftKey, bubbles: true, cancelable: true } as const;
  const notPrevented = active.dispatchEvent(new KeyboardEvent('keydown', init));
  const keyupAllowed = active.dispatchEvent(new KeyboardEvent('keyup', init));
  let action = 'no default action';

  if (notPrevented) {
    if (parsed.key === 'Enter' && activatesOn(active, 'Enter')) {
      active.click();
      action = 'clicked the focused control';
    } else if (parsed.key === ' ' && keyupAllowed && activatesOn(active, ' ')) {
      active.click();
      action = 'clicked the focused control';
    } else if (isScrollKey(parsed.key) && !isTextEntry(active)) {
      const scroller = nearestScroller(active);
      const delta = scrollKeyDelta(parsed.key, parsed.shiftKey, scroller.clientHeight);
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const target =
        delta === 'top' ? 0 : delta === 'bottom' ? max : delta === null ? scroller.scrollTop : Math.min(max, Math.max(0, scroller.scrollTop + delta));
      setScrollTopNow(scroller, target);
      action = `scrolled <${scroller.tagName.toLowerCase()}> to ${Math.round(scroller.scrollTop)}`;
    }
  } else {
    action = 'the page handled the key';
  }
  return { ok: true, detail: `pressed: ${label}; ${action}` };
}
