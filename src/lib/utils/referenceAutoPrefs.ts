// ./src/lib/utils/referenceAutoPrefs.ts
/**
 * Two small per-computer preferences for automatic reference-data upkeep: whether it is on (default on), and which
 * databases the person deliberately deleted so the app never quietly downloads them again.
 *
 * Browser storage can be missing or throw (private windows, cleared site data), so every read and write is guarded and
 * the defaults apply when it is unavailable.
 */

const ENABLED_KEY = 'gc.referenceData.auto';
const REMOVED_KEY = 'gc.referenceData.removed';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function isAutoMaintainEnabled(storage: StorageLike | null = defaultStorage()): boolean {
  try {
    return storage?.getItem(ENABLED_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setAutoMaintainEnabled(enabled: boolean, storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(ENABLED_KEY, enabled ? 'on' : 'off');
  } catch {
    /* the preference just does not persist */
  }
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
  try {
    storage?.setItem(REMOVED_KEY, JSON.stringify([...ids].sort()));
  } catch {
    /* the preference just does not persist */
  }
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
