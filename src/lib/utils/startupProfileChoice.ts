// ./src/lib/utils/startupProfileChoice.ts
/**
 * Which profile the app opens at start, and the one small preference behind it.
 *
 * Rules (user, 2026-12-19: "if more than one profile exists, we should offer to select before just loading the
 * last one ... an option to remember selection ... if that remembered is missing then offer to select unless
 * only one exists then just load that"):
 * - no profile: the welcome and import flow;
 * - exactly one profile: open it, no question;
 * - two or more: open the remembered one when it still exists, otherwise ask. A remembered profile that is gone
 *   is forgotten and the person is asked.
 *
 * Nothing here builds a report. The remembered value is only the profile's numeric id, kept per computer in
 * browser storage like the other small UI preferences (never a name, never DNA data). Storage can be missing or
 * throw, so every read and write is guarded and "ask me each time" applies when it is unavailable.
 */

export interface StartupProfile {
  id: number;
}

export type StartupDecision<T extends StartupProfile = StartupProfile> =
  | { kind: 'welcome' }
  | { kind: 'open'; sample: T; reason: 'only-profile' | 'remembered' }
  | { kind: 'choose'; forgetRemembered: boolean };

/** The newest import first, as the native list returns it. */
export function decideStartupProfile<T extends StartupProfile>(
  samples: readonly T[],
  rememberedId: number | null,
): StartupDecision<T> {
  if (samples.length === 0) return { kind: 'welcome' };
  if (samples.length === 1) return { kind: 'open', sample: samples[0], reason: 'only-profile' };
  if (rememberedId !== null) {
    const remembered = samples.find((sample) => sample.id === rememberedId);
    if (remembered) return { kind: 'open', sample: remembered, reason: 'remembered' };
    return { kind: 'choose', forgetRemembered: true };
  }
  return { kind: 'choose', forgetRemembered: false };
}

/** The value of the "Open at start" select that means "ask me each time". */
export const ASK_EACH_TIME = 'ask';

/** What the "Open at start" select shows: a remembered profile that still exists, otherwise "ask". */
export function startupSelectValue(samples: readonly StartupProfile[], rememberedId: number | null): string {
  if (rememberedId !== null && samples.some((sample) => sample.id === rememberedId)) return String(rememberedId);
  return ASK_EACH_TIME;
}

/** Turn a select value back into a profile id; "ask" and anything unreadable mean no remembered profile. */
export function parseStartupSelection(value: string): number | null {
  return parseProfileId(value);
}

/**
 * "Imported Dec 18, 2026" from the native local-time stamp ("2026-12-18 09:30:00").
 * Empty text when the stamp cannot be read, so a row never shows "Invalid Date".
 */
export function formatImportedOn(importedAt: string | null | undefined, locale?: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec((importedAt ?? '').trim());
  if (!match) return '';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return '';
  const text = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  return `Imported ${text}`;
}

// --- the remembered choice -------------------------------------------------

export const STARTUP_PROFILE_KEY = 'gc.startup.profileId';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function parseProfileId(value: string | null | undefined): number | null {
  if (value == null || !/^[1-9]\d{0,14}$/.test(value.trim())) return null;
  return Number(value.trim());
}

export function readRememberedProfileId(storage: StorageLike | null = defaultStorage()): number | null {
  try {
    return parseProfileId(storage?.getItem(STARTUP_PROFILE_KEY));
  } catch {
    return null;
  }
}

export function rememberProfileId(id: number, storage: StorageLike | null = defaultStorage()): void {
  if (!Number.isSafeInteger(id) || id < 1) return;
  try {
    storage?.setItem(STARTUP_PROFILE_KEY, String(id));
  } catch {
    /* the choice just does not persist */
  }
}

export function forgetRememberedProfile(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(STARTUP_PROFILE_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** Clear the remembered choice only when it is this profile (used when a profile is deleted). */
export function forgetRememberedProfileIf(id: number, storage: StorageLike | null = defaultStorage()): boolean {
  if (readRememberedProfileId(storage) !== id) return false;
  forgetRememberedProfile(storage);
  return true;
}
