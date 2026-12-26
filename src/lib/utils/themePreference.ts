// ./src/lib/utils/themePreference.ts
/*
Purpose: Apply the saved light, dark or automatic theme when the app starts. The switch itself lives in Settings
(ThemeToggle.svelte) and mounts only when Settings opens, so without this a saved light theme was dark on every start.
With nothing saved the app keeps its own first look (dark) until a theme is chosen.
*/

export const THEME_STORAGE_KEY = 'genomics_theme_mode';

export type ThemeMode = 'system' | 'light' | 'dark';

export function storedTheme(storage: Pick<Storage, 'getItem'>): ThemeMode | null {
  try {
    const stored = storage.getItem(THEME_STORAGE_KEY);
    return stored === 'system' || stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

export function applyStoredTheme(): void {
  const theme = storedTheme(localStorage);
  if (theme) document.documentElement.dataset.theme = theme;
}
