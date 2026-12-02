import { describe, expect, it } from 'vitest';
import { clearOfflineUpdate, countFreshInstalledUpdates, hasFreshProvenOfflineUpdate, hasProvenOfflineUpdate,
  hasTrustworthyUpdateFlags, isCompleteOfflineStatus, listOfflineUpdates, offlineStatusFailureMessage } from './offlineUpdates';
import type { OfflineUpdateCheck } from '../types/research';

function makeStatus(): OfflineUpdateCheck {
  return {
    checked_at: 1,
    total_updates_available: 2,
    indexed_summary: { gwas_rows: 0, clinvar_rows: 0, variant_locus_rows: 0 },
    remote_check: { assets_checked: 1, assets_failed: 0, head_fallbacks: 0, timed_out: false },
    runtime_artifacts: {
      partial_download_files: 0,
      partial_download_bytes: 0,
      sqlite_sidecar_files: 0,
      rebuildable_cache_rows: 0,
    },
    tiers: [
      {
        tier: 0,
        ready: true,
        updates_available: 2,
        assets: [
          {
            asset_id: 'gwas_catalog',
            tier: 0,
            label: 'GWAS Catalog',
            source_url: 'https://example.invalid/gwas',
            local_present: true,
            local_bytes: 100,
            row_count: 10,
            synced_at: 1,
            downloaded_at: 1,
            indexed_at: 1,
            update_available: true,
            remote_content_length: 200,
            version_label: null,
            remote_version_label: null,
            last_checked_at: 1,
            previous_row_count: null,
            previous_version_label: null,
            source_changed_at: null,
            message: 'Update available on server',
            display_size: '200 B',
          },
          {
            asset_id: 'clinvar_variant_summary',
            tier: 0,
            label: 'ClinVar',
            source_url: 'https://example.invalid/clinvar',
            local_present: false,
            local_bytes: 0,
            row_count: 0,
            synced_at: null,
            downloaded_at: null,
            indexed_at: null,
            update_available: true,
            remote_content_length: 300,
            version_label: null,
            remote_version_label: null,
            last_checked_at: null,
            previous_row_count: null,
            previous_version_label: null,
            source_changed_at: null,
            message: 'Not downloaded',
            display_size: '300 B',
          },
        ],
      },
    ],
  };
}

describe('listOfflineUpdates', () => {
  it('only treats a completed remote probe as authoritative', () => {
    const complete = makeStatus();
    expect(isCompleteOfflineStatus(complete)).toBe(true);
    expect(isCompleteOfflineStatus({
      ...complete,
      remote_check: { assets_checked: 1, assets_failed: 1, head_fallbacks: 0, timed_out: false },
    })).toBe(false);
    expect(isCompleteOfflineStatus({
      ...complete,
      remote_check: { assets_checked: 0, assets_failed: 0, head_fallbacks: 0, timed_out: true },
    })).toBe(false);
    expect(offlineStatusFailureMessage({
      ...complete,
      remote_check: { assets_checked: 3, assets_failed: 3, head_fallbacks: 0, timed_out: false },
    })).toContain('Could not reach 3 of 3 sources');
    expect(offlineStatusFailureMessage({
      ...complete,
      remote_check: { assets_checked: 0, assets_failed: 0, head_fallbacks: 0, timed_out: true },
    })).toContain('took too long');
  });

  it('puts the reason a source could not be reached into the message and says local data keeps working', () => {
    const complete = makeStatus();
    const message = offlineStatusFailureMessage({
      ...complete,
      tiers: [{ ...complete.tiers[0], assets: [{ ...complete.tiers[0].assets[0], remote_error: 'The publisher no longer lists this file (HTTP 404)' }] }],
      remote_check: { assets_checked: 2, assets_failed: 1, head_fallbacks: 0, timed_out: false },
    });
    expect(message).toContain('Could not reach 1 of 2 sources (The publisher no longer lists this file (HTTP 404))');
    expect(message).toContain('keep working');
  });

  it('trusts update flags whenever a status came back, even if some sources failed', () => {
    const complete = makeStatus();
    expect(hasTrustworthyUpdateFlags(null)).toBe(false);
    expect(hasTrustworthyUpdateFlags({
      ...complete,
      remote_check: { assets_checked: 2, assets_failed: 1, head_fallbacks: 0, timed_out: false },
    })).toBe(true);
  });

  it('requires a local asset before treating a remote flag as an update', () => {
    expect(hasProvenOfflineUpdate({ local_present: true, update_available: true })).toBe(true);
    expect(hasProvenOfflineUpdate({ local_present: false, update_available: true })).toBe(false);
    expect(hasProvenOfflineUpdate(null)).toBe(false);
  });

  it('requires a fresh status probe before exposing a visible update', () => {
    const asset = { local_present: true, update_available: true };

    expect(hasFreshProvenOfflineUpdate(false, asset)).toBe(false);
    expect(hasFreshProvenOfflineUpdate(true, asset)).toBe(true);
    expect(hasFreshProvenOfflineUpdate(true, { local_present: false, update_available: true })).toBe(false);
  });

  it('lists only installed assets with a remote update flag', () => {
    const items = listOfflineUpdates(makeStatus());

    expect(items.map((item) => item.asset_id)).toEqual(['gwas_catalog']);
    expect(items[0]?.local_present).toBe(true);
  });

  it('never counts persisted update flags while the status probe is stale, but keeps proven updates when only some sources failed', () => {
    const complete = makeStatus();
    expect(countFreshInstalledUpdates(complete, true, ['gwas_catalog'])).toBe(1);
    expect(countFreshInstalledUpdates(complete, false, ['gwas_catalog'])).toBe(0);
    expect(countFreshInstalledUpdates({
      ...complete,
      remote_check: { assets_checked: 1, assets_failed: 1, head_fallbacks: 0, timed_out: false },
    }, true, ['gwas_catalog'])).toBe(1);
  });

  it('clears a completed asset from the optimistic snapshot without touching other assets', () => {
    const status = makeStatus();
    const cleared = clearOfflineUpdate(status, 'gwas_catalog');

    expect(cleared?.total_updates_available).toBe(0);
    expect(cleared?.tiers[0]?.updates_available).toBe(0);
    expect(listOfflineUpdates(cleared).map((item) => item.asset_id)).toEqual([]);
    expect(cleared?.tiers[0]?.assets[1]?.update_available).toBe(true);
  });
});
