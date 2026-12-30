import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const panelSource = readFileSync(resolve(process.cwd(), 'src/lib/components/research/OfflineDataPanel.svelte'), 'utf8');

describe('OfflineDataPanel is a pointer, not a second database manager', () => {
  it('never asks a publisher or starts a download, update or removal of its own', () => {
    for (const call of [
      'checkOfflineDataUpdates',
      'syncOfflineDataTier',
      'syncAllOfflineData',
      'syncSingleOfflineAsset',
      'removeOfflineDownload',
      'deleteOfflineDatabase',
      'purgeOfflineDownloads',
      '$effect',
    ]) {
      expect(panelSource, call).not.toContain(call);
    }
  });

  it('opens the Databases panel and keeps the per-profile index rebuild', () => {
    expect(panelSource).toContain('onclick={onShowDatabases}');
    expect(panelSource).toContain('await buildOfflineTier2(selectedSample.id)');
  });
});
