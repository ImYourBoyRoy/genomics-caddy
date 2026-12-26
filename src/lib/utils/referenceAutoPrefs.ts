/**
 * Small per-computer preferences for reference-data updates:
 *
 * - the update mode: 'manual' (default), 'notify' (tell me when updates are ready) or 'auto' (update by itself);
 * - when the app checks the sources: 'launch' (at most one check per 24 hours when the app opens) or 'manual';
 * - a one-time notice that the default changed, and
 * - which databases the person deliberately deleted, so the app never quietly downloads them again.
 *
 * Migration from the older on/off key: a new-style choice always wins; otherwise an explicit earlier 'on' stays
 * automatic, an explicit earlier 'off' becomes manual, and no stored choice at all becomes manual (the changed default).
 *
 * Browser storage can be missing or throw (private windows, cleared site data), so every read and write is guarded and
 * the defaults apply when it is unavailable.
 */

export type ReferenceUpdateMode = 'manual' | 'notify' | 'auto';
export type ReferenceCheckTiming = 'launch' | 'manual';

export const REFERENCE_UPDATE_MODES: readonly ReferenceUpdateMode[] = ['manual', 'notify', 'auto'];
export const DEFAULT_REFERENCE_UPDATE_MODE: ReferenceUpdateMode = 'manual';
export const DEFAULT_REFERENCE_CHECK_TIMING: ReferenceCheckTiming = 'launch';

const MODE_KEY = 'gc.referenceData.mode';
/** The pre-mode on/off key. Read for migration only; never written any more. */
const LEGACY_AUTO_KEY = 'gc.referenceData.auto';
const TIMING_KEY = 'gc.referenceData.checkTiming';
const NOTICE_KEY = 'gc.referenceData.modeNoticeSeen';
const REMOVED_KEY = 'gc.referenceData.removed';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function read(storage: StorageLike | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(storage: StorageLike | null, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    /* the preference just does not persist */
  }
}

function isMode(value: string | null): value is ReferenceUpdateMode {
  return value === 'manual' || value === 'notify' || value === 'auto';
}

export function getReferenceUpdateMode(storage: StorageLike | null = defaultStorage()): ReferenceUpdateMode {
  const stored = read(storage, MODE_KEY);
  if (isMode(stored)) return stored;
  const legacy = read(storage, LEGACY_AUTO_KEY);
  if (legacy === 'on') return 'auto';
  return DEFAULT_REFERENCE_UPDATE_MODE; // legacy 'off', unknown, or no stored choice at all
}

export function setReferenceUpdateMode(mode: ReferenceUpdateMode, storage: StorageLike | null = defaultStorage()): void {
  write(storage, MODE_KEY, mode);
}

export function getReferenceCheckTiming(storage: StorageLike | null = defaultStorage()): ReferenceCheckTiming {
  return read(storage, TIMING_KEY) === 'manual' ? 'manual' : DEFAULT_REFERENCE_CHECK_TIMING;
}

export function setReferenceCheckTiming(timing: ReferenceCheckTiming, storage: StorageLike | null = defaultStorage()): void {
  write(storage, TIMING_KEY, timing);
}

/**
 * True once, for people who never made a choice (no stored mode, no older on/off choice) and have not dismissed the
 * notice: their behaviour changed from "update by itself" to "only when you choose".
 */
export function shouldShowModeNotice(storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  if (read(storage, NOTICE_KEY) !== null) return false;
  return read(storage, MODE_KEY) === null && read(storage, LEGACY_AUTO_KEY) === null;
}

export function dismissModeNotice(storage: StorageLike | null = defaultStorage()): void {
  write(storage, NOTICE_KEY, '1');
}

export function loadRemovedAssets(storage: StorageLike | null = defaultStorage()): Set<string> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(REMOVED_KEY) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveRemoved(ids: Set<string>, storage: StorageLike | null): void {
  write(storage, REMOVED_KEY, JSON.stringify([...ids].sort()));
}

export function markAssetsRemoved(assetIds: readonly string[], storage: StorageLike | null = defaultStorage()): Set<string> {
  const ids = loadRemovedAssets(storage);
  for (const id of assetIds) ids.add(id);
  saveRemoved(ids, storage);
  return ids;
}

export function clearAssetsRemoved(assetIds: readonly string[], storage: StorageLike | null = defaultStorage()): Set<string> {
  const ids = loadRemovedAssets(storage);
  for (const id of assetIds) ids.delete(id);
  saveRemoved(ids, storage);
  return ids;
}
