import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLOW_CLASS, FLOW_MIN_HEIGHT_PX, flowForPrint, needsPrintFlow } from './printFlow';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/60.5 Safari/605.1.15';
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0';

class FakeElement {
  classes = new Set<string>();
  classList = {
    add: (name: string) => this.classes.add(name),
    remove: (name: string) => this.classes.delete(name),
  };
  constructor(
    public display: string,
    public offsetHeight: number,
    private children: FakeElement[] = [],
  ) {}
  querySelectorAll(): FakeElement[] {
    return this.children.flatMap((child) => [child, ...child.querySelectorAll()]);
  }
}

beforeEach(() => {
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('getComputedStyle', (element: FakeElement) => ({ display: element.display }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('needsPrintFlow', () => {
  it('is for WebKit only', () => {
    expect(needsPrintFlow(MAC)).toBe(true);
    expect(needsPrintFlow(LINUX)).toBe(true);
    expect(needsPrintFlow(WINDOWS)).toBe(false);
  });
});

describe('flowForPrint', () => {
  const tallGrid = () => new FakeElement('grid', FLOW_MIN_HEIGHT_PX + 1);
  const tallRow = () => new FakeElement('flex', 900);
  const chipRow = () => new FakeElement('flex', 24);
  const tallBlock = () => new FakeElement('block', 900);

  it('marks only tall grid and flex boxes, then removes the marks', () => {
    const [grid, row, chips, block] = [tallGrid(), tallRow(), chipRow(), tallBlock()];
    const root = new FakeElement('block', 2000, [grid, new FakeElement('block', 1000, [row, chips]), block]);

    const restore = flowForPrint(root as unknown as Element, MAC);
    expect([grid, row, chips, block].map((element) => element.classes.has(FLOW_CLASS))).toEqual([true, true, false, false]);

    restore();
    expect(grid.classes.size + row.classes.size).toBe(0);
  });

  it('changes nothing on Windows or without a report', () => {
    const grid = tallGrid();
    flowForPrint(grid as unknown as Element, WINDOWS);
    flowForPrint(null, MAC)();
    expect(grid.classes.size).toBe(0);
  });
});
