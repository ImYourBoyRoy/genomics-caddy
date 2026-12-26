import { describe, expect, it } from 'vitest';
import {
  ASK_EACH_TIME,
  STARTUP_PROFILE_KEY,
  decideStartupProfile,
  forgetRememberedProfile,
  forgetRememberedProfileIf,
  formatImportedOn,
  parseStartupSelection,
  readRememberedProfileId,
  rememberProfileId,
  startupSelectValue,
} from './startupProfileChoice';

// Synthetic profiles only: the list is newest first, as the native command returns it.
const profile = (id: number) => ({ id, name: `Fixture ${id}` });

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const brokenStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('decideStartupProfile', () => {
  it('shows the welcome flow with no profile, whatever was remembered', () => {
    expect(decideStartupProfile([], null)).toEqual({ kind: 'welcome' });
    expect(decideStartupProfile([], 4)).toEqual({ kind: 'welcome' });
  });

  it('opens a single profile directly, with or without a remembered value', () => {
    const only = profile(3);
    expect(decideStartupProfile([only], null)).toEqual({ kind: 'open', sample: only, reason: 'only-profile' });
    expect(decideStartupProfile([only], 99)).toEqual({ kind: 'open', sample: only, reason: 'only-profile' });
  });

  it('asks which profile to open when there are two or more and nothing is remembered', () => {
    expect(decideStartupProfile([profile(3), profile(2)], null)).toEqual({ kind: 'choose', forgetRemembered: false });
    expect(decideStartupProfile([profile(3), profile(2), profile(1)], null)).toEqual({
      kind: 'choose',
      forgetRemembered: false,
    });
  });

  it('opens the remembered profile when it still exists, even if it is not the newest', () => {
    const list = [profile(3), profile(2), profile(1)];
    expect(decideStartupProfile(list, 1)).toEqual({ kind: 'open', sample: list[2], reason: 'remembered' });
    expect(decideStartupProfile(list, 3)).toEqual({ kind: 'open', sample: list[0], reason: 'remembered' });
  });

  it('forgets a remembered profile that is gone and asks instead of opening another one', () => {
    expect(decideStartupProfile([profile(3), profile(2)], 1)).toEqual({ kind: 'choose', forgetRemembered: true });
  });

  it('never picks a profile by position when two or more exist', () => {
    const decision = decideStartupProfile([profile(9), profile(8)], null);
    expect(decision.kind).toBe('choose');
  });
});

describe('the Open at start select', () => {
  const list = [profile(3), profile(2)];

  it('shows the remembered profile only while it exists', () => {
    expect(startupSelectValue(list, 2)).toBe('2');
    expect(startupSelectValue(list, 7)).toBe(ASK_EACH_TIME);
    expect(startupSelectValue(list, null)).toBe(ASK_EACH_TIME);
    expect(startupSelectValue([], 2)).toBe(ASK_EACH_TIME);
  });

  it('reads "ask me each time" and unreadable values as no remembered profile', () => {
    expect(parseStartupSelection(ASK_EACH_TIME)).toBeNull();
    expect(parseStartupSelection('')).toBeNull();
    expect(parseStartupSelection('abc')).toBeNull();
    expect(parseStartupSelection('0')).toBeNull();
    expect(parseStartupSelection('-4')).toBeNull();
    expect(parseStartupSelection('2.5')).toBeNull();
    expect(parseStartupSelection('12')).toBe(12);
  });
});

describe('remembered profile storage', () => {
  it('stores only the numeric id and reads it back', () => {
    const storage = fakeStorage();
    rememberProfileId(42, storage);
    expect(storage.data.get(STARTUP_PROFILE_KEY)).toBe('42');
    expect([...storage.data.values()]).toEqual(['42']);
    expect(readRememberedProfileId(storage)).toBe(42);
  });

  it('ignores junk and unsafe ids', () => {
    for (const junk of ['', 'abc', '0', '-1', '1.5', '7 8', '1e3', '99999999999999999999']) {
      expect(readRememberedProfileId(fakeStorage({ [STARTUP_PROFILE_KEY]: junk }))).toBeNull();
    }
    const storage = fakeStorage();
    rememberProfileId(0, storage);
    rememberProfileId(-3, storage);
    rememberProfileId(1.5, storage);
    rememberProfileId(Number.NaN, storage);
    expect(storage.data.size).toBe(0);
  });

  it('forgets the choice, and forgets it for one profile only when it matches', () => {
    const storage = fakeStorage({ [STARTUP_PROFILE_KEY]: '5' });
    expect(forgetRememberedProfileIf(4, storage)).toBe(false);
    expect(readRememberedProfileId(storage)).toBe(5);
    expect(forgetRememberedProfileIf(5, storage)).toBe(true);
    expect(readRememberedProfileId(storage)).toBeNull();
    rememberProfileId(6, storage);
    forgetRememberedProfile(storage);
    expect(readRememberedProfileId(storage)).toBeNull();
  });

  it('falls back to "ask me each time" when storage is missing or throws', () => {
    expect(readRememberedProfileId(null)).toBeNull();
    expect(readRememberedProfileId(brokenStorage)).toBeNull();
    expect(() => rememberProfileId(1, brokenStorage)).not.toThrow();
    expect(() => rememberProfileId(1, null)).not.toThrow();
    expect(() => forgetRememberedProfile(brokenStorage)).not.toThrow();
    expect(forgetRememberedProfileIf(1, brokenStorage)).toBe(false);
  });
});

describe('formatImportedOn', () => {
  it('formats the native local-time stamp without shifting the day', () => {
    expect(formatImportedOn('2026-12-18 23:59:59', 'en-US')).toBe('Imported Dec 18, 2026');
    expect(formatImportedOn('2026-01-02T00:00:01Z', 'en-US')).toBe('Imported Jan 2, 2026');
  });

  it('is empty for an unreadable stamp, never "Invalid Date"', () => {
    expect(formatImportedOn('', 'en-US')).toBe('');
    expect(formatImportedOn(null, 'en-US')).toBe('');
    expect(formatImportedOn('yesterday', 'en-US')).toBe('');
    expect(formatImportedOn('2026-13-45', 'en-US')).not.toContain('Invalid');
  });
});
