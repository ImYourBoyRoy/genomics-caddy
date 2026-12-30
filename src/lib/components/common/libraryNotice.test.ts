import { describe, expect, it } from 'vitest';
import { pickLibraryNotice, type LibraryNoticeState } from './libraryNotice';

const quiet: LibraryNoticeState = {
  move_error: null,
  move_pending: null,
  synced_folder: null,
  found_library: null,
  offer_older_library: false,
};

const ids = (state: LibraryNoticeState, profiles = 0, dismissed: string[] = []) =>
  pickLibraryNotice(state, profiles, dismissed)?.actions.map((action) => action.id);

describe('library notice', () => {
  it('says nothing when nothing needs attention', () => {
    expect(pickLibraryNotice(quiet, 0, [])).toBeNull();
  });

  it('offers the old folder only while there are no profiles, until dismissed', () => {
    const state = { ...quiet, offer_older_library: true };
    expect(ids(state)).toEqual(['choose-folder', 'dismiss']);
    expect(ids(state, 1)).toBeUndefined();
    expect(ids(state, 0, ['older-library'])).toBeUndefined();
  });

  it('puts a failed move first and lets a waiting one be cancelled', () => {
    const state = {
      ...quiet,
      move_error: 'Could not move the library.',
      move_pending: '/Users/ada/Desktop/Data',
      synced_folder: '/Users/ada/Documents/Genomes',
      offer_older_library: true,
    };
    const notice = pickLibraryNotice(state, 0, []);
    expect(notice?.message).toBe('Could not move the library.');
    expect(ids(state)).toEqual(['restart', 'cancel-move']);
    expect(ids(state, 0, ['move-error'])).toEqual(['move-into-app', 'dismiss']);
  });

  it('warns about a synced folder again at the next start', () => {
    const notice = pickLibraryNotice({ ...quiet, synced_folder: '/Users/ada/Desktop/Data' }, 2, []);
    expect(notice?.remember).toBe(false);
    expect(notice?.message).toContain('iCloud');
  });

  it('remembers a dismissed found library by its folder', () => {
    const state = { ...quiet, found_library: '/Applications/Data' };
    expect(pickLibraryNotice(state, 3, [])?.remember).toBe(true);
    expect(ids(state, 3, ['found:/Applications/Data'])).toBeUndefined();
  });
});
