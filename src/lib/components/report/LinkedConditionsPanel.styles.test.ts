import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(resolve(process.cwd(), 'src/lib/components/report/LinkedConditionsPanel.svelte'), 'utf8');
const sheet = readFileSync(resolve(process.cwd(), 'src/lib/styles/components/linked-conditions.css'), 'utf8');
const block = (selector: string) => {
  const start = sheet.indexOf(`${selector} {`);
  return start < 0 ? '' : sheet.slice(start, sheet.indexOf('\n}', start) + 2);
};

describe('"What this variant is linked to" block', () => {
  it('shows the first three lines and folds the rest behind a real Show all N toggle', () => {
    expect(source).toContain('const COMPACT_LIMIT = 3;');
    expect(source).toContain('folded: compact && index++ >= COMPACT_LIMIT');
    expect(source).toContain('hidden={folded && !showAll}');
    expect(source).toContain('aria-expanded={showAll}');
    expect(source).toContain('aria-controls={listId}');
    expect(source).toContain('id={listId}');
    expect(source).toContain('`Show all ${shown}`');
    expect(source).toContain("'Show fewer'");
  });

  it('says the published-studies note once per block, after the list, and keeps the privacy-safe wording', () => {
    expect(source.match(/From published population studies \(GWAS Catalog\)/g)).toHaveLength(1);
    expect(source.indexOf('From published population studies')).toBeGreaterThan(source.indexOf('class="linked-toggle"'));
    expect(source).toContain('It is not a diagnosis and not your personal risk.');
  });

  it('is flat: no box, no tinted panel, a ruled list and a plain direction word', () => {
    const panel = block('.linked-conditions');
    expect(panel).not.toContain('border');
    expect(panel).not.toContain('background');
    expect(panel).not.toContain('padding');
    expect(panel).toContain('max-width: var(--ds-measure);');
    expect(block('.linked-row')).toContain('border-top: 1px solid var(--border-color);');
    const direction = block('.linked-direction');
    expect(direction).not.toContain('border');
    expect(direction).not.toContain('border-radius');
    expect(direction).toContain('font-size: var(--ds-fs-small);');
    expect(sheet).toContain('.linked-row[hidden],');
  });

  it('gives its heading the same weight and colour as the other card headings, at 14px', () => {
    expect(block('.linked-title,\n.convergence-title')).toContain('font-weight: var(--ds-fw-semibold);');
    expect(block('.linked-title')).toContain('color: var(--text-secondary);');
    const small = [...sheet.matchAll(/font-size:\s*(0?\.\d+)rem/g)].filter((match) => Number(match[1]) < 0.875);
    expect(small).toEqual([]);
    expect(sheet).not.toMatch(/gradient|text-shadow|(?:#[0-9a-f]{3,8}\b|rgba?\()/i);
  });
});
