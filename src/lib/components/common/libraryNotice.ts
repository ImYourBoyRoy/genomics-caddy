// ./src/lib/components/common/libraryNotice.ts
/**
 * Which library question to show, and in what words.
 * Inputs: the native `get_library_notice` answer, the profile count and past dismissals.
 * Output: one notice or null. No I/O here, so it is tested directly.
 */

/** Mirrors `LibraryNotice` in `library_notice.rs`. */
export interface LibraryNoticeState {
  move_error: string | null;
  move_pending: string | null;
  synced_folder: string | null;
  found_library: string | null;
  offer_older_library: boolean;
}

export type LibraryNoticeAction =
  | 'restart'
  | 'cancel-move'
  | 'move-into-app'
  | 'open-found'
  | 'choose-folder'
  | 'dismiss';

export interface LibraryNoticeView {
  tone: 'info' | 'warning';
  message: string;
  actions: { id: LibraryNoticeAction; label: string }[];
  /** Recorded when the person dismisses this notice. */
  key: string;
  /** Whether the dismissal outlasts this launch. Warnings come back at every start. */
  remember: boolean;
}

export function pickLibraryNotice(
  state: LibraryNoticeState,
  profileCount: number,
  dismissed: readonly string[],
): LibraryNoticeView | null {
  const notices: (LibraryNoticeView | null)[] = [
    state.move_error
      ? {
          tone: 'warning',
          message: state.move_error,
          actions: state.move_pending
            ? [
                { id: 'restart', label: 'Restart and try again' },
                { id: 'cancel-move', label: 'Leave it where it is' },
              ]
            : [
                { id: 'restart', label: 'Restart and try again' },
                { id: 'dismiss', label: 'Not now' },
              ],
          key: 'move-error',
          remember: false,
        }
      : null,
    state.synced_folder
      ? {
          tone: 'warning',
          message: `Your library is in ${state.synced_folder}, which iCloud can upload. Move it into the app's own folder to keep it on this Mac.`,
          actions: [
            { id: 'move-into-app', label: 'Move it and restart' },
            { id: 'dismiss', label: 'Not now' },
          ],
          key: 'synced-folder',
          remember: false,
        }
      : null,
    state.found_library
      ? {
          tone: 'info',
          message: `Another Genomics Caddy library with profiles is in ${state.found_library}.`,
          actions: [
            { id: 'open-found', label: 'Open that library' },
            { id: 'dismiss', label: 'Not now' },
          ],
          key: `found:${state.found_library}`,
          remember: true,
        }
      : null,
    state.offer_older_library && profileCount === 0
      ? {
          tone: 'info',
          message:
            'Used Genomics Caddy on this Mac before? Choose your old Genomics Caddy folder, or the Data folder inside it, to bring your profiles back.',
          actions: [
            { id: 'choose-folder', label: 'Choose old folder' },
            { id: 'dismiss', label: 'I have none' },
          ],
          key: 'older-library',
          remember: true,
        }
      : null,
  ];
  return notices.find((notice) => notice !== null && !dismissed.includes(notice.key)) ?? null;
}
