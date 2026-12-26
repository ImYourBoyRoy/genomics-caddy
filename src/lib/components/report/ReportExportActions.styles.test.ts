import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./ReportExportActions.svelte', import.meta.url), 'utf8');

/** The `{@render item('Label', 'hint', ...)}` line for one export. */
function hintFor(label: string): string {
  return source.match(new RegExp(`render item\\('${label}', '([^']*)'`))?.[1] ?? '';
}

describe('report export actions', () => {
  it('keeps every export reachable from the one Export button', () => {
    for (const label of ['Report PDF', 'Clinician PDF', 'Personal report', 'Clinician handoff', 'AI-ready JSON', 'AI review bundle', 'Curated pack JSON', 'Full catalog associations']) {
      expect(hintFor(label), label).not.toBe('');
    }
    expect(source.match(/<details/g)).toHaveLength(1);
  });

  it('says which files carry raw DNA letters before one is made', () => {
    for (const label of ['Clinician handoff', 'AI-ready JSON', 'AI review bundle', 'Curated pack JSON', 'Full catalog associations']) {
      expect(hintFor(label), label).toContain('Includes your raw DNA letters');
    }
    expect(hintFor('Personal report')).toContain('without raw DNA letters');
  });

  it('puts paper and sharing first, and technical files last', () => {
    const order = ['<h4>Print or PDF</h4>', "'Clinician PDF'", '<h4>Files to share</h4>', '<h4>For AI tools and research</h4>', "'Curated pack JSON'"].map((text) => source.indexOf(text));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(source).toContain('onPrintClinician');
  });

  it('closes with Escape and gives focus back to the button', () => {
    expect(source).toContain("event.key !== 'Escape'");
    expect(source).toContain("menu.querySelector('summary')?.focus();");
  });
});
