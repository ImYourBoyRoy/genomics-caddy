import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const panel = readFileSync(new URL('./ReferenceStoragePanel.svelte', import.meta.url), 'utf8');
const settings = readFileSync(new URL('./SettingsDialog.svelte', import.meta.url), 'utf8');
const sidebar = readFileSync(new URL('../sidebar/Sidebar.svelte', import.meta.url), 'utf8');
const page = readFileSync(new URL('../../../routes/+page.svelte', import.meta.url), 'utf8');

describe('storage panel wiring', () => {
  it('shows free space, needed space, the low-space warning and partial cleanup from the report', () => {
    expect(panel).toContain('getOfflineStorageReport');
    expect(panel).toContain('Free space:');
    expect(panel).toContain('Still missing:');
    expect(panel).toContain('data-low-space');
    expect(panel).toContain('Clean up partial downloads');
    expect(panel).toContain('download_dir_same_volume');
    expect(panel).toContain('cleanupConfirmMessage(partialBytes)');
  });

  it('cleans up only when the person confirms, and shows the backend refusal text', () => {
    expect(panel).toMatch(/dialogStore\.confirm\(\s*cleanupConfirmMessage/);
    expect(panel).toContain('commandErrorMessage(error)');
    // No call to the cleanup command outside the confirmation callback.
    expect(panel.match(/cleanupOfflinePartials\(\)/g)).toHaveLength(1);
  });

  it('does not block the per-database buttons on low space', () => {
    expect(panel).not.toMatch(/disabled=\{[^}]*lowSpace/);
  });
});

describe('copy', () => {
  const copy = [panel, settings].join('\n');

  it('never says reference data automatically downloads in the manual wording', () => {
    expect(copy.toLowerCase()).not.toContain('automatically downloads');
    expect(settings).toContain('Nothing downloads on its own unless you choose automatic updates');
  });

  it('replaces the checkbox with the three-way radio group and the timing choice', () => {
    expect(sidebar).toContain('How should reference data update?');
    expect(sidebar).toContain('Tell me when updates are ready');
    expect(sidebar).toContain('Update automatically');
    expect(sidebar).toContain('name="reference-update-mode"');
    expect(sidebar).toContain('name="reference-check-timing"');
    expect(sidebar).toContain('data-auto-toggle');
    expect(sidebar).not.toContain('Keep reference data up to date automatically');
    expect(sidebar).not.toContain('autoEnabled');
    expect(sidebar).not.toContain('isAutoMaintainEnabled');
    expect(sidebar).toContain('Reference data now updates only when you choose. You can switch on automatic updates here.');
    expect(sidebar).toContain("autoMaintain={referenceMode === 'auto'}");
  });

  it('gates every scheduled check on the timing preference and starts launch through the skip rule', () => {
    expect(sidebar).toContain('void startFirstReferenceStatusCheck();');
    expect(sidebar).toContain("if (autoCheckTiming() === 'manual') return; // manual mode or timing: nothing is ever scheduled");
    expect(sidebar).toContain('launchCheckDecision(');
    expect(sidebar).not.toMatch(/onMount\(async \(\) => \{[\s\S]{0,400}\n    void loadSettingsAndStatus\(\);\n    \/\/ Marker packs/);
  });

  it('passes the storage summary to the welcome screen without an error banner', () => {
    expect(page).toContain('{storageSummary}');
    expect(page).toContain('summarizeStorage(await getOfflineStorageReport())');
  });
});
