import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const libDir = fileURLToPath(new URL('..', import.meta.url));

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(css|svelte)$/.test(name)) out.push(full);
  }
  return out;
}

const files = walk(libDir).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const definitions = files.map((f) => f.text).join('\n');

describe('custom properties that used to be undefined', () => {
  it('defines --font-mono once in the design tokens', () => {
    const tokens = readFileSync(new URL('./design-tokens.css', import.meta.url), 'utf8');
    expect(tokens).toMatch(/--font-mono:\s*ui-monospace/);
    expect(tokens).not.toMatch(/--font-mono:[^;]*(gradient|shadow)/);
  });

  it('never reads --btn-shadow or --space-6 (neither exists; use --ds-s-* spacing and no shadow)', () => {
    for (const { path, text } of files) {
      expect(text, path).not.toContain('var(--btn-shadow');
      expect(text, path).not.toContain('var(--space-6');
    }
    expect(definitions).not.toMatch(/--btn-shadow:|--space-6:/);
  });
});
