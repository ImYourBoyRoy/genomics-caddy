import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  PRIVATE_UI_SELECTORS,
  QA_NAME_MAX,
  QA_PROFILE_NAME,
  classifySticky,
  clampScrollTop,
  filterRadioStops,
  implicitRole,
  isScrollKey,
  nextTabStop,
  normalizeQaKey,
  parseFocusDirection,
  parsePx,
  parseScrollRequest,
  redactTerms,
  resolveScrollTop,
  scrollKeyDelta,
  scrollTopForElement,
  summarizeSticky,
  tabOrder,
  trimAccessibleName,
  type StickyInput,
  type TabStopInput,
} from './agentUiQa';

const stop = (domIndex: number, tabindex: number | null = null, extra: Partial<TabStopInput> = {}): TabStopInput => ({
  domIndex,
  tabindex,
  ...extra,
});

describe('QA key allow-list', () => {
  it('accepts every key the lead needs, in any case and with common aliases', () => {
    const wanted: Array<[string, string]> = [
      ['Tab', 'Tab'],
      ['enter', 'Enter'],
      ['Return', 'Enter'],
      ['Space', ' '],
      ['Spacebar', ' '],
      [' ', ' '],
      ['Escape', 'Escape'],
      ['Esc', 'Escape'],
      ['ArrowLeft', 'ArrowLeft'],
      ['arrowright', 'ArrowRight'],
      ['ArrowUp', 'ArrowUp'],
      ['ArrowDown', 'ArrowDown'],
      ['Home', 'Home'],
      ['End', 'End'],
      ['PageDown', 'PageDown'],
      ['pageup', 'PageUp'],
    ];
    for (const [input, key] of wanted) {
      expect(normalizeQaKey(input), input).toEqual({ key, shiftKey: false });
    }
  });

  it('treats Shift+Tab as Tab with shift, and allows shift with nothing else', () => {
    expect(normalizeQaKey('Shift+Tab')).toEqual({ key: 'Tab', shiftKey: true });
    expect(normalizeQaKey('shift + tab')).toEqual({ key: 'Tab', shiftKey: true });
    expect(normalizeQaKey('Shift+Enter')).toBeNull();
  });

  it('rejects keys that could type, delete or run shortcuts', () => {
    for (const key of ['a', 'Backspace', 'Delete', 'Control', 'Ctrl+C', 'F5', 'Meta', '', '   ']) {
      expect(normalizeQaKey(key), key).toBeNull();
    }
  });

  it('knows which keys scroll and by how much', () => {
    expect(isScrollKey('PageDown')).toBe(true);
    expect(isScrollKey('Enter')).toBe(false);
    expect(scrollKeyDelta('PageDown', false, 800)).toBe(700);
    expect(scrollKeyDelta('PageUp', false, 800)).toBe(-700);
    expect(scrollKeyDelta(' ', false, 800)).toBe(700);
    expect(scrollKeyDelta(' ', true, 800)).toBe(-700);
    expect(scrollKeyDelta('ArrowDown', false, 800)).toBe(40);
    expect(scrollKeyDelta('ArrowUp', false, 800)).toBe(-40);
    expect(scrollKeyDelta('Home', false, 800)).toBe('top');
    expect(scrollKeyDelta('End', false, 800)).toBe('bottom');
    expect(scrollKeyDelta('Enter', false, 800)).toBeNull();
  });
});

describe('accessible name trimming and redaction', () => {
  it('collapses whitespace and trims', () => {
    expect(trimAccessibleName('  Open \n  the   report \t')).toBe('Open the report');
  });

  it('keeps names of 60 characters or fewer exactly as they are', () => {
    const exactly = 'x'.repeat(QA_NAME_MAX);
    expect(trimAccessibleName(exactly)).toBe(exactly);
  });

  it('cuts longer names to 60 characters including the ellipsis', () => {
    const out = trimAccessibleName('word '.repeat(40));
    expect(out.length).toBeLessThanOrEqual(QA_NAME_MAX);
    expect(out.endsWith('…')).toBe(true);
  });

  it('returns an empty string for blank input', () => {
    expect(trimAccessibleName('   \n ')).toBe('');
  });

  it('replaces the profile name wherever it appears, ignoring case and regex characters', () => {
    expect(redactTerms('Open results for Jo (test)', ['jo (test)'])).toBe(`Open results for ${QA_PROFILE_NAME}`);
    expect(redactTerms('Ada and ADA again', ['Ada'])).toBe(`${QA_PROFILE_NAME} and ${QA_PROFILE_NAME} again`);
    expect(redactTerms('a.b', ['a.b'])).toBe(QA_PROFILE_NAME);
    expect(redactTerms('axb', ['a.b'])).toBe('axb');
  });

  it('ignores empty and one-character terms so ordinary words survive', () => {
    expect(redactTerms('Open a profile', ['', ' ', 'a'])).toBe('Open a profile');
  });

  it('redacts before trimming, so a cut-off name cannot leak a prefix', () => {
    const redacted = redactTerms(`${'x'.repeat(50)} Bartholomew`, ['Bartholomew']);
    expect(trimAccessibleName(redacted)).not.toContain('Bart');
  });

  it('names the implicit role of the controls that are tab stops', () => {
    expect(implicitRole('BUTTON', null, false)).toBe('button');
    expect(implicitRole('a', null, true)).toBe('link');
    expect(implicitRole('a', null, false)).toBeNull();
    expect(implicitRole('summary', null, false)).toBe('button');
    expect(implicitRole('input', 'checkbox', false)).toBe('checkbox');
    expect(implicitRole('input', 'radio', false)).toBe('radio');
    expect(implicitRole('input', 'submit', false)).toBe('button');
    expect(implicitRole('input', null, false)).toBe('textbox');
    expect(implicitRole('select', null, false)).toBe('combobox');
    expect(implicitRole('div', null, false)).toBeNull();
  });
});

describe('tab order', () => {
  it('follows document order for ordinary controls', () => {
    expect(tabOrder([stop(0), stop(1), stop(2)])).toEqual([0, 1, 2]);
  });

  it('puts positive tabindex first, ascending, then the natural stops', () => {
    expect(tabOrder([stop(0), stop(1, 2), stop(2, 1), stop(3, 0), stop(4, 2)])).toEqual([2, 1, 4, 0, 3]);
  });

  it('skips tabindex -1, which is how a roving tab stop hides the inactive items', () => {
    const tabs = [stop(0, -1), stop(1, 0), stop(2, -1), stop(3, -1)];
    expect(tabOrder(tabs)).toEqual([1]);
  });

  it('makes a radio group one stop: the checked button, or the first when none is checked', () => {
    const group = (checkedIndex: number | null): TabStopInput[] =>
      [1, 2, 3].map((index) => stop(index, null, { radioGroup: 'page|size', radioChecked: index === checkedIndex }));
    expect(tabOrder([stop(0), ...group(2), stop(4)])).toEqual([0, 2, 4]);
    expect(tabOrder([stop(0), ...group(null), stop(4)])).toEqual([0, 1, 4]);
    expect(filterRadioStops(group(3)).map((s) => s.domIndex)).toEqual([3]);
  });

  it('keeps separate radio groups separate', () => {
    const stops = [
      stop(0, null, { radioGroup: 'page|a', radioChecked: true }),
      stop(1, null, { radioGroup: 'page|a' }),
      stop(2, null, { radioGroup: 'page|b' }),
      stop(3, null, { radioGroup: 'page|b' }),
    ];
    expect(tabOrder(stops)).toEqual([0, 2]);
  });
});

describe('next and previous tab stop', () => {
  const order = [10, 20, 30];

  it('moves forward and back one stop at a time', () => {
    expect(nextTabStop(order, 10, 'forward')).toEqual({ domIndex: 20, wrapped: false });
    expect(nextTabStop(order, 30, 'back')).toEqual({ domIndex: 20, wrapped: false });
  });

  it('wraps at either end and says so', () => {
    expect(nextTabStop(order, 30, 'forward')).toEqual({ domIndex: 10, wrapped: true });
    expect(nextTabStop(order, 10, 'back')).toEqual({ domIndex: 30, wrapped: true });
  });

  it('starts at the first stop going forward and the last going back when nothing is focused', () => {
    expect(nextTabStop(order, null, 'forward')).toEqual({ domIndex: 10, wrapped: false });
    expect(nextTabStop(order, null, 'back')).toEqual({ domIndex: 30, wrapped: false });
  });

  it('continues from a focused element that is not a tab stop, by its place in the document', () => {
    // A tabindex -1 heading between stops 20 and 30.
    expect(nextTabStop(order, 25, 'forward')).toEqual({ domIndex: 30, wrapped: false });
    expect(nextTabStop(order, 25, 'back')).toEqual({ domIndex: 20, wrapped: false });
    // Before the first, and after the last.
    expect(nextTabStop(order, 5, 'back')).toEqual({ domIndex: 30, wrapped: true });
    expect(nextTabStop(order, 99, 'forward')).toEqual({ domIndex: 10, wrapped: true });
  });

  it('places a non-stop among the natural stops when positive tabindex stops come first', () => {
    // Order: [40 (tabindex 1), 10, 20, 30]; focus sits at 15, between the natural stops 10 and 20.
    expect(nextTabStop([40, 10, 20, 30], 15, 'forward', 1)).toEqual({ domIndex: 20, wrapped: false });
    expect(nextTabStop([40, 10, 20, 30], 15, 'back', 1)).toEqual({ domIndex: 10, wrapped: false });
  });

  it('returns null when there is nothing to focus', () => {
    expect(nextTabStop([], 3, 'forward')).toBeNull();
  });

  it('reads the direction argument in the shapes the bridge receives', () => {
    expect(parseFocusDirection({ direction: 'forward' })).toBe('forward');
    expect(parseFocusDirection({ direction: 'back' })).toBe('back');
    expect(parseFocusDirection({ arg: 'Next' })).toBe('forward');
    expect(parseFocusDirection('previous')).toBe('back');
    expect(parseFocusDirection({ direction: 'sideways' })).toBeNull();
    expect(parseFocusDirection({})).toBeNull();
    expect(parseFocusDirection(null)).toBeNull();
  });
});

describe('sticky detection', () => {
  const base: StickyInput = {
    position: 'sticky',
    topCss: '0px',
    rectTop: 0,
    rectBottom: 44,
    rectWidth: 900,
    rectHeight: 44,
    containerTop: 0,
  };

  it('parses pixel offsets only', () => {
    expect(parsePx('-120px')).toBe(-120);
    expect(parsePx('0px')).toBe(0);
    expect(parsePx('12.5px')).toBe(12.5);
    expect(parsePx('auto')).toBeNull();
    expect(parsePx('10%')).toBeNull();
  });

  it('counts a sticky bar sitting at its top offset as stuck', () => {
    expect(classifySticky(base)).toEqual({ atTop: true, stuck: true });
  });

  it('counts a bar with a negative top that has scrolled partly away, and measures from the container', () => {
    const header = { ...base, topCss: '-96px', rectTop: -96, rectBottom: 44, rectHeight: 140 };
    expect(classifySticky(header)).toEqual({ atTop: true, stuck: true });
    const inFrame = { ...base, containerTop: 30, rectTop: 30, rectBottom: 74 };
    expect(classifySticky(inFrame)).toEqual({ atTop: true, stuck: true });
  });

  it('sees a sticky bar near the top that is not pinned yet', () => {
    expect(classifySticky({ ...base, topCss: '0px', rectTop: 6, rectBottom: 50 })).toEqual({ atTop: true, stuck: false });
  });

  it('ignores a bar further down the page, one above the window, and an empty box', () => {
    expect(classifySticky({ ...base, rectTop: 400, rectBottom: 444 }).atTop).toBe(false);
    expect(classifySticky({ ...base, rectTop: -200, rectBottom: -10 }).atTop).toBe(false);
    expect(classifySticky({ ...base, rectHeight: 0, rectBottom: 0 }).atTop).toBe(false);
    expect(classifySticky({ ...base, rectWidth: 0 }).atTop).toBe(false);
  });

  it('ignores elements that are not sticky or fixed, and bottom-only sticky bars', () => {
    expect(classifySticky({ ...base, position: 'relative' }).atTop).toBe(false);
    expect(classifySticky({ ...base, position: 'absolute' }).atTop).toBe(false);
    expect(classifySticky({ ...base, topCss: 'auto' }).atTop).toBe(false);
  });

  it('treats a fixed element at the top as pinned', () => {
    expect(classifySticky({ ...base, position: 'fixed', topCss: 'auto' })).toEqual({ atTop: true, stuck: true });
  });

  it('counts a bar and the sticky parts inside it once', () => {
    const summary = summarizeSticky([
      { stuck: true, hasStuckAncestor: false, rectBottom: 44.4 },
      { stuck: true, hasStuckAncestor: true, rectBottom: 40 },
      { stuck: false, hasStuckAncestor: false, rectBottom: 200 },
    ]);
    expect(summary).toEqual({ outermostStuckCount: 1, stuckBottom: 44 });
  });

  it('counts two separate stuck bars as two, so the lead can assert only one is stuck', () => {
    const summary = summarizeSticky([
      { stuck: true, hasStuckAncestor: false, rectBottom: 40 },
      { stuck: true, hasStuckAncestor: false, rectBottom: 90 },
    ]);
    expect(summary.outermostStuckCount).toBe(2);
    expect(summary.stuckBottom).toBe(90);
    expect(summarizeSticky([])).toEqual({ outermostStuckCount: 0, stuckBottom: 0 });
  });
});

describe('scroll requests', () => {
  it('accepts to, by and toText, one at a time', () => {
    expect(parseScrollRequest({ to: 'top' })).toEqual({ kind: 'top' });
    expect(parseScrollRequest({ to: 'bottom' })).toEqual({ kind: 'bottom' });
    expect(parseScrollRequest({ by: -250 })).toEqual({ kind: 'by', pixels: -250 });
    expect(parseScrollRequest({ toText: '  Your   summary ' })).toEqual({ kind: 'text', text: 'Your summary' });
  });

  it('rejects empty, ambiguous and out-of-range requests with a reason', () => {
    for (const bad of [null, undefined, 'top', {}, { to: 'middle' }, { by: 'ten' }, { by: Number.NaN }, { by: 5_000_000 }, { toText: '   ' }, { to: 'top', by: 5 }]) {
      const out = parseScrollRequest(bad);
      expect('error' in out, JSON.stringify(bad)).toBe(true);
    }
  });

  it('clamps targets into the scrollable range', () => {
    expect(clampScrollTop(-40, 900)).toBe(0);
    expect(clampScrollTop(5000, 900)).toBe(900);
    expect(clampScrollTop(300, 900)).toBe(300);
    expect(clampScrollTop(Number.NaN, 900)).toBe(0);
    expect(clampScrollTop(10, -5)).toBe(0);
  });

  it('resolves top, bottom and relative scrolls', () => {
    expect(resolveScrollTop({ kind: 'top' }, 500, 900)).toBe(0);
    expect(resolveScrollTop({ kind: 'bottom' }, 0, 900)).toBe(900);
    expect(resolveScrollTop({ kind: 'by', pixels: 300 }, 700, 900)).toBe(900);
    expect(resolveScrollTop({ kind: 'by', pixels: -300 }, 100, 900)).toBe(0);
    expect(resolveScrollTop({ kind: 'text', text: 'x' }, 0, 900)).toBeNull();
  });

  it('lands an element below the strip by subtracting its scroll-margin and the scroller padding', () => {
    const target = scrollTopForElement({
      elementTop: 700,
      containerTop: 100,
      scrollTop: 200,
      scrollMarginTop: 120,
      scrollPaddingTop: 0,
      maxScrollTop: 5000,
    });
    // 700 - 100 + 200 = 800 from the top of the content, minus 120 of margin.
    expect(target).toBe(680);
    expect(
      scrollTopForElement({ elementTop: 700, containerTop: 100, scrollTop: 200, scrollMarginTop: 0, scrollPaddingTop: 48, maxScrollTop: 5000 }),
    ).toBe(752);
    expect(
      scrollTopForElement({ elementTop: 90000, containerTop: 0, scrollTop: 0, scrollMarginTop: 0, scrollPaddingTop: 0, maxScrollTop: 800 }),
    ).toBe(800);
  });
});

describe('privacy boundary of the QA routes', () => {
  const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
  const dom = read('./agentUiQaDom.ts');
  const pure = read('./agentUiQa.ts');
  const bridge = read('./agentUiBridge.ts');
  const codeOnly = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('never reads a field value, selection, file name or full page text in the DOM routes', () => {
    const code = codeOnly(dom);
    expect(code).not.toMatch(/\.value\b/);
    expect(code).not.toMatch(/\.valueAsNumber|\.files\b|\.selectedOptions|\.defaultValue|\.innerHTML|\.outerHTML|innerText/);
    expect(code).not.toContain('document.body.textContent');
  });

  it('reads names only from labels, aria attributes, titles and visible control text', () => {
    expect(dom).toContain("element.getAttribute('aria-label')");
    expect(dom).toContain("element.getAttribute('aria-labelledby')");
    expect(dom).toContain('SKIPPED_TEXT_TAGS');
    expect(dom).toContain("new Set(['INPUT', 'SELECT', 'TEXTAREA', 'SCRIPT', 'STYLE', 'OPTION'])");
    expect(dom).toContain('trimAccessibleName(redactTerms(raw, deps.redactions()))');
  });

  it('hides genotype disclosures and profile names behind placeholders', () => {
    expect(PRIVATE_UI_SELECTORS).toContain('.genotype-val');
    expect(PRIVATE_UI_SELECTORS).toContain('.technical-details');
    expect(PRIVATE_UI_SELECTORS).toContain('.clinical-table-wrap');
    expect(dom).toContain('element.closest(PRIVATE_UI_SELECTORS)');
    expect(dom).toContain('element.closest(QA_PROFILE_NAME_SELECTORS)');
    expect(dom).toContain('deps.isPublicTextNode(node)');
    expect(pure).toContain("'.profile-chooser-name'");
    expect(pure).toContain("'.sample-name-text'");
  });

  it('does not echo the requested text back from the scroll route', () => {
    expect(dom).toContain("'no visible text in the main area equals the given text'");
    expect(codeOnly(dom)).not.toMatch(/detail:[^\n]*request\.text/);
  });

  it('scrolls the real scrolling container, never the clipped frame, and asks for no smooth scroll', () => {
    expect(dom).toContain("document.querySelector<HTMLElement>('main.main-content')");
    expect(dom).toContain("container.style.scrollBehavior = 'auto';");
    expect(dom).not.toContain('scrollIntoView');
    expect(dom).not.toContain('.main-slot');
  });

  it('is wired into the bridge as scroll, focusNext and focusReport behind the same gate as every other route', () => {
    expect(bridge).toContain("case 'scroll':");
    expect(bridge).toContain("case 'focusNext':");
    expect(bridge).toContain("case 'focusReport':");
    expect(bridge).toContain('scroll: (args: unknown) => Promise<QaScrollResult>;');
    expect(bridge).toContain('focusReport: () => QaFocusResult;');
    // Routes reach the page only through the loopback HTTP bridge or the agent-ui-request event.
    expect(bridge).toContain("'agent-ui-request'");
    expect(bridge).toContain('qaRedactions = () => {');
  });

  it('lists the new routes on the Rust bridge', () => {
    const rust = readFileSync(new URL('../../../src-tauri/src/agent_ui.rs', import.meta.url), 'utf8');
    for (const route of ['POST /ui/scroll', 'POST /ui/focusNext', 'POST /ui/focusReport']) {
      expect(rust).toContain(`"${route}"`);
    }
    // Still gated: every /ui/ path is authorised and the whole bridge is off unless enabled.
    expect(rust).toContain('if path.starts_with("/ui/") {\n        if let Err(e) = authorize_ui(req) {');
    expect(rust).toContain('if !agent_ui_enabled() {');
  });
});
