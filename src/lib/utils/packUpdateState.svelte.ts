// ./src/lib/utils/packUpdateState.svelte.ts
/**
 * Shared result of the "is there a newer signed marker-pack update?" check.
 *
 * Why shared: the sidebar status card and Settings > Marker packs both need the same answer. Before, the Settings panel
 * kept it in a local variable, so the sidebar could not show it and a failure was an opaque string. The check only
 * downloads public pack files and verifies their signature; nothing is applied here.
 */

import { checkMarkerPackUpdate, getMarkerPackStatus, type MarkerPackStatus, type MarkerPackUpdateCheck } from '../api/tauri';
import { classifyUpdateError, type ClassifiedUpdateError } from './updateErrors';

class PackUpdateStore {
  check = $state<MarkerPackUpdateCheck | null>(null);
  error = $state<ClassifiedUpdateError | null>(null);
  checking = $state(false);
  checkedAt = $state<number | null>(null);
  /** Installed-pack summary (edited packs, matches the app); loaded with the check so the card can say more. */
  installed = $state<MarkerPackStatus | null>(null);

  /** Re-read which packs are installed and edited. Never throws; a failure just leaves the old value. */
  async refreshInstalled(): Promise<void> {
    try {
      this.installed = await getMarkerPackStatus();
    } catch (error) {
      console.error('Reading marker pack status failed:', error);
    }
  }

  /** Ask GitHub whether a newer signed pack set exists. Never throws; the outcome is on `check` or `error`. */
  async run(): Promise<void> {
    if (this.checking) return;
    this.checking = true;
    this.error = null;
    try {
      await this.refreshInstalled();
      this.check = await checkMarkerPackUpdate();
      this.checkedAt = Date.now();
    } catch (error) {
      const classified = classifyUpdateError(error, 'packs');
      console.error('Marker pack update check failed:', classified.kind, classified.detail);
      this.check = null;
      this.error = classified;
    } finally {
      this.checking = false;
    }
  }

  /** Forget the last check, e.g. after an update was applied, so a stale "available" is never shown. */
  clear(): void {
    this.check = null;
    this.error = null;
  }
}

export const packUpdateStore = new PackUpdateStore();
