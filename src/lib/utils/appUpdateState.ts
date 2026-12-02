import { writable } from 'svelte/store';
import type { UpdateUiState } from './updater';
import type { ClassifiedUpdateError } from './updateErrors';

export interface AppUpdateState {
  isDesktop: boolean;
  currentVersion: string;
  status: UpdateUiState;
  availableVersion: string | null;
  message: string;
  /** Why the last check failed, when it did; null otherwise. */
  error: ClassifiedUpdateError | null;
  checkedAt: number | null;
  checkNow: (() => void) | null;
  installAvailable: (() => void) | null;
}

/** Shared by the global update banner and the Help & app info view. */
export const appUpdateState = writable<AppUpdateState>({
  isDesktop: false,
  currentVersion: '',
  status: 'idle',
  availableVersion: null,
  message: '',
  error: null,
  checkedAt: null,
  checkNow: null,
  installAvailable: null,
});
