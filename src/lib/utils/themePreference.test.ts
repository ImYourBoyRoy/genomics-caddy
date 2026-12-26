import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, storedTheme } from './themePreference';

const storage = (value: string | null) => ({ getItem: (key: string) => (key === THEME_STORAGE_KEY ? value : null) });

describe('saved theme', () => {
  it('reads only the three known themes and survives storage that throws', () => {
    expect(storedTheme(storage('light'))).toBe('light');
    expect(storedTheme(storage('system'))).toBe('system');
    expect(storedTheme(storage('neon'))).toBeNull();
    expect(storedTheme(storage(null))).toBeNull();
    expect(storedTheme({ getItem: () => { throw new Error('blocked'); } })).toBeNull();
  });

  it('is applied when the page starts, not when Settings is first opened', () => {
    const page = readFileSync(new URL('../../routes/+page.svelte', import.meta.url), 'utf8');
    expect(page).toContain('onMount(applyStoredTheme);');
  });
});
