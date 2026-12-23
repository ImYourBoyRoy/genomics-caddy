// ./src/lib/utils/agentUiQa.ts
/*
Purpose: Pure helpers for the QA bridge's scroll, focus and key routes (no DOM access, unit-tested in agentUiQa.test.ts).
Responsibilities:
- Parse and clamp scroll requests, and work out where a scroll should land.
- Decide which elements count as "stuck at the top" from measured numbers.
- Order tab stops the way a browser does and pick the next or previous one.
- Normalise allowed QA keys, trim and redact accessible names, and name implicit ARIA roles.
Key Inputs: plain numbers and strings measured by agentUiQaDom.ts.
Key Outputs: plain values the DOM layer acts on; nothing here reads a form value or any page text.
Operational Notes: QA only. The routes that use these helpers are served by the loopback bridge, which is
off unless GENOMICS_AGENT_UI=1 (release) or a debug build. Names of controls only: never input values,
genotype text, profile names or file contents.
*/

/** Longest accessible name the bridge ever returns. */
export const QA_NAME_MAX = 60;

/** Stand-in used where a name could carry private text. */
export const QA_PRIVATE_NAME = '[private]';
export const QA_PROFILE_NAME = '[profile name]';

/** How far below the top of the scroller a sticky element may sit and still count as "at the top". */
export const QA_STICKY_NEAR_TOP_PX = 8;

/** Controls whose text is a person's profile name; their names are never returned. */
export const QA_PROFILE_NAME_SELECTORS = [
  '.profile-name',
  '.profile-chooser-name',
  '.sample-name',
  '.sample-name-text',
  '[data-profile-name]',
].join(', ');

/** Genotype calls and similar technical disclosures. Shared by every QA route so none of them can return it. */
export const PRIVATE_UI_SELECTORS = [
  '.genotype-val',
  '.genotype-tag',
  '.technical-details',
  '.clinical-table-wrap',
  '[data-private-genetic-value="true"]',
  '[data-sensitive-genotype="true"]',
].join(', ');

// ---------------------------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------------------------

export interface QaKey {
  key: string;
  shiftKey: boolean;
}

const QA_KEY_NAMES: Record<string, string> = {
  tab: 'Tab',
  enter: 'Enter',
  return: 'Enter',
  space: ' ',
  spacebar: ' ',
  ' ': ' ',
  escape: 'Escape',
  esc: 'Escape',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown',
  home: 'Home',
  end: 'End',
  pagedown: 'PageDown',
  pageup: 'PageUp',
};

/**
 * Map what a QA caller typed ("Tab", "shift+tab", "Space", "PageDown"...) to a real KeyboardEvent key.
 * Returns null for anything outside the allow-list. Shift is only allowed with Tab.
 */
export function normalizeQaKey(input: string): QaKey | null {
  if (input === ' ') return { key: ' ', shiftKey: false };
  const text = input.trim().toLowerCase();
  if (!text) return null;
  const shifted = text.match(/^shift\s*\+\s*(.+)$/);
  const name = QA_KEY_NAMES[shifted ? shifted[1].trim() : text];
  if (!name) return null;
  if (shifted) return name === 'Tab' ? { key: 'Tab', shiftKey: true } : null;
  return { key: name, shiftKey: false };
}

export function isScrollKey(key: string): boolean {
  return ['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', ' '].includes(key);
}

/** The pixel jump a browser makes for a scroll key, or 'top' / 'bottom' for Home and End. */
export function scrollKeyDelta(key: string, shiftKey: boolean, viewportHeight: number): number | 'top' | 'bottom' | null {
  const page = Math.max(1, Math.round(viewportHeight * 0.875));
  switch (key) {
    case 'ArrowDown':
      return 40;
    case 'ArrowUp':
      return -40;
    case 'PageDown':
      return page;
    case 'PageUp':
      return -page;
    case ' ':
      return shiftKey ? -page : page;
    case 'Home':
      return 'top';
    case 'End':
      return 'bottom';
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------------------------------------------

/** Collapse whitespace, trim and cut to `max` characters (an ellipsis counts toward the limit). */
export function trimAccessibleName(raw: string, max = QA_NAME_MAX): string {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/** Replace every case-insensitive occurrence of each term (two or more characters) with the profile placeholder. */
export function redactTerms(text: string, terms: readonly string[]): string {
  let out = text;
  for (const term of terms) {
    const clean = term.trim();
    if (clean.length < 2) continue;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), QA_PROFILE_NAME);
  }
  return out;
}

/** The ARIA role a tag has without a role attribute (only roles that matter for tab stops). */
export function implicitRole(tag: string, type: string | null, hasHref: boolean): string | null {
  const name = tag.toLowerCase();
  switch (name) {
    case 'a':
    case 'area':
      return hasHref ? 'link' : null;
    case 'button':
      return 'button';
    case 'summary':
      return 'button';
    case 'select':
      return 'combobox';
    case 'textarea':
      return 'textbox';
    case 'details':
      return 'group';
    case 'input': {
      const kind = (type ?? 'text').toLowerCase();
      if (['button', 'submit', 'reset', 'image'].includes(kind)) return 'button';
      if (kind === 'checkbox') return 'checkbox';
      if (kind === 'radio') return 'radio';
      if (kind === 'range') return 'slider';
      if (kind === 'number') return 'spinbutton';
      if (kind === 'search') return 'searchbox';
      if (kind === 'hidden') return null;
      return 'textbox';
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Tab order
// ---------------------------------------------------------------------------------------------------------------

export interface TabStopInput {
  /** Position in document order (any increasing number). */
  domIndex: number;
  /** The tabindex attribute as a number, or null when absent. */
  tabindex: number | null;
  /** `form|name` for a radio button, so a group is one tab stop; null for everything else. */
  radioGroup?: string | null;
  radioChecked?: boolean;
}

/** A radio group is one tab stop: the checked button, or the first one when none is checked. */
export function filterRadioStops(stops: readonly TabStopInput[]): TabStopInput[] {
  const keep = new Set<number>();
  const groups = new Map<string, TabStopInput[]>();
  for (const stop of stops) {
    if (!stop.radioGroup) {
      keep.add(stop.domIndex);
      continue;
    }
    const list = groups.get(stop.radioGroup) ?? [];
    list.push(stop);
    groups.set(stop.radioGroup, list);
  }
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => a.domIndex - b.domIndex);
    const checked = sorted.find((stop) => stop.radioChecked);
    keep.add((checked ?? sorted[0]).domIndex);
  }
  return stops.filter((stop) => keep.has(stop.domIndex));
}

/**
 * Sequential focus order as a browser builds it: tabindex above zero first (ascending, ties by document order),
 * then tabindex zero or no tabindex in document order. A negative tabindex is skipped (this is how roving tab
 * stops hide the inactive items). Returns domIndex values.
 */
export function tabOrder(stops: readonly TabStopInput[]): number[] {
  const usable = filterRadioStops(stops).filter((stop) => stop.tabindex === null || stop.tabindex >= 0);
  const positive = usable
    .filter((stop) => (stop.tabindex ?? 0) > 0)
    .sort((a, b) => (a.tabindex ?? 0) - (b.tabindex ?? 0) || a.domIndex - b.domIndex);
  const natural = usable
    .filter((stop) => (stop.tabindex ?? 0) === 0)
    .sort((a, b) => a.domIndex - b.domIndex);
  return [...positive, ...natural].map((stop) => stop.domIndex);
}

export interface NextStop {
  domIndex: number;
  /** True when focus ran off the end and came back round to the other end. */
  wrapped: boolean;
}

/**
 * Pick the next (or previous) stop from `order` (see tabOrder). `current` is the domIndex of the focused element,
 * or null when nothing useful is focused. A focused element that is not a tab stop (tabindex -1, or the page body)
 * is treated as sitting at its own place in document order.
 */
export function nextTabStop(
  order: readonly number[],
  current: number | null,
  direction: 'forward' | 'back',
  positiveCount = 0,
): NextStop | null {
  if (order.length === 0) return null;
  const step = direction === 'forward' ? 1 : -1;
  const first = order[0];
  const last = order[order.length - 1];
  let index: number;
  const at = current === null ? -1 : order.indexOf(current);
  if (at >= 0) {
    index = at + step;
  } else if (current === null) {
    index = direction === 'forward' ? 0 : order.length - 1;
  } else {
    // Not a stop: slot it in among the natural-order stops by document position.
    let slot = positiveCount;
    while (slot < order.length && order[slot] < current) slot += 1;
    index = direction === 'forward' ? slot : slot - 1;
  }
  if (index >= order.length) return { domIndex: first, wrapped: true };
  if (index < 0) return { domIndex: last, wrapped: true };
  return { domIndex: order[index], wrapped: false };
}

// ---------------------------------------------------------------------------------------------------------------
// Sticky detection
// ---------------------------------------------------------------------------------------------------------------

export function parsePx(value: string): number | null {
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)px$/);
  return match ? Number.parseFloat(match[1]) : null;
}

export interface StickyInput {
  /** Computed `position`. */
  position: string;
  /** Computed `top` ("auto" or "-120px" and the like). */
  topCss: string;
  rectTop: number;
  rectBottom: number;
  rectWidth: number;
  rectHeight: number;
  /** Top edge of the scrolling container (0 when the container is the page). */
  containerTop: number;
}

export interface StickyVerdict {
  /** Sticky or fixed, on screen, and at the top of the window. */
  atTop: boolean;
  /** Sitting where its `top` offset pins it (always true for fixed). */
  stuck: boolean;
}

/** Decide from measurements whether an element is a bar pinned at the top of the window. */
export function classifySticky(input: StickyInput, tolerance = QA_STICKY_NEAR_TOP_PX): StickyVerdict {
  const none = { atTop: false, stuck: false };
  if (input.position !== 'sticky' && input.position !== 'fixed') return none;
  if (input.rectWidth <= 0 || input.rectHeight <= 0) return none;
  if (input.rectBottom <= 0) return none;
  const edge = Math.max(0, input.containerTop);
  if (input.rectTop > edge + tolerance) return none;
  if (input.position === 'fixed') return { atTop: true, stuck: true };
  const offset = parsePx(input.topCss);
  // `top: auto` on a sticky element means it only sticks to the bottom, so it is not a top bar.
  if (offset === null) return none;
  const pinned = Math.abs(input.rectTop - (input.containerTop + offset)) <= 1.5;
  return { atTop: true, stuck: pinned };
}

export interface StickySummaryItem {
  stuck: boolean;
  /** True when another stuck element in the same list contains this one. */
  hasStuckAncestor: boolean;
  rectBottom: number;
}

/** How many separate bars are stuck (a bar and the things inside it count once) and how far down they reach. */
export function summarizeSticky(items: readonly StickySummaryItem[]): { outermostStuckCount: number; stuckBottom: number } {
  let count = 0;
  let bottom = 0;
  for (const item of items) {
    if (!item.stuck) continue;
    if (!item.hasStuckAncestor) count += 1;
    bottom = Math.max(bottom, item.rectBottom);
  }
  return { outermostStuckCount: count, stuckBottom: Math.round(bottom) };
}

// ---------------------------------------------------------------------------------------------------------------
// Scroll requests
// ---------------------------------------------------------------------------------------------------------------

export type ScrollRequest =
  | { kind: 'top' }
  | { kind: 'bottom' }
  | { kind: 'by'; pixels: number }
  | { kind: 'text'; text: string };

export const QA_SCROLL_BY_LIMIT = 1_000_000;

/** Validate `{ to }`, `{ by }` or `{ toText }` (exactly one). */
export function parseScrollRequest(args: unknown): ScrollRequest | { error: string } {
  if (typeof args !== 'object' || args === null) return { error: 'scroll needs {"to":"top"|"bottom"}, {"by":pixels} or {"toText":"..."}' };
  const body = args as Record<string, unknown>;
  const given = ['to', 'by', 'toText'].filter((name) => body[name] !== undefined && body[name] !== null);
  if (given.length !== 1) return { error: 'give exactly one of "to", "by" or "toText"' };
  if (given[0] === 'to') {
    if (body.to === 'top') return { kind: 'top' };
    if (body.to === 'bottom') return { kind: 'bottom' };
    return { error: '"to" must be "top" or "bottom"' };
  }
  if (given[0] === 'by') {
    const pixels = typeof body.by === 'number' ? body.by : Number.NaN;
    if (!Number.isFinite(pixels) || Math.abs(pixels) > QA_SCROLL_BY_LIMIT) return { error: '"by" must be a finite number of pixels' };
    return { kind: 'by', pixels };
  }
  const text = typeof body.toText === 'string' ? body.toText.replace(/\s+/g, ' ').trim() : '';
  if (!text) return { error: '"toText" must be non-empty text' };
  return { kind: 'text', text };
}

export function clampScrollTop(target: number, maxScrollTop: number): number {
  if (!Number.isFinite(target)) return 0;
  return Math.min(Math.max(0, maxScrollTop), Math.max(0, target));
}

/** The scrollTop that puts an element at the top of the scroller, clear of its scroll-margin and the scroller's scroll-padding. */
export function scrollTopForElement(input: {
  elementTop: number;
  containerTop: number;
  scrollTop: number;
  scrollMarginTop: number;
  scrollPaddingTop: number;
  maxScrollTop: number;
}): number {
  const offsetInContent = input.elementTop - input.containerTop + input.scrollTop;
  return clampScrollTop(offsetInContent - input.scrollMarginTop - input.scrollPaddingTop, input.maxScrollTop);
}

export function resolveScrollTop(request: ScrollRequest, current: number, maxScrollTop: number): number | null {
  switch (request.kind) {
    case 'top':
      return 0;
    case 'bottom':
      return Math.max(0, maxScrollTop);
    case 'by':
      return clampScrollTop(current + request.pixels, maxScrollTop);
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Focus direction
// ---------------------------------------------------------------------------------------------------------------

export function parseFocusDirection(args: unknown): 'forward' | 'back' | null {
  const raw =
    typeof args === 'string'
      ? args
      : typeof args === 'object' && args !== null
        ? ((args as { direction?: unknown }).direction ?? (args as { arg?: unknown }).arg)
        : undefined;
  if (typeof raw !== 'string') return null;
  const text = raw.trim().toLowerCase();
  if (text === 'forward' || text === 'next') return 'forward';
  if (text === 'back' || text === 'backward' || text === 'previous' || text === 'prev') return 'back';
  return null;
}
