import { describe, expect, it } from 'vitest';
import type { MarkerPackUpdateCheck } from '../api/tauri';
import type { OfflineAssetStatus, OfflineUpdateCheck } from '../types/research';
import { buildDataStatus, remoteFailureReasons, type DataStatusInput } from './dataStatusSummary';
import { classifyUpdateError } from './updateErrors';

function asset(overrides: Partial<OfflineAssetStatus> = {}): OfflineAssetStatus {
  return {
    asset_id: 'clinvar', tier: 1, label: 'ClinVar', source_url: null, local_present: true, local_bytes: 1, row_count: 1,
    synced_at: 1, downloaded_at: 1, indexed_at: 1, update_available: false, remote_content_length: null, version_label: null,
    remote_version_label: null, last_checked_at: 1, previous_row_count: null, previous_version_label: null, source_changed_at: null,
    message: '', display_size: '', ...overrides,
  };
}

function offline(assets: OfflineAssetStatus[], remote: Partial<OfflineUpdateCheck['remote_check']> = {}): OfflineUpdateCheck {
  return {
    checked_at: 1,
    tiers: [{ tier: 1, assets, ready: true, updates_available: assets.filter((a) => a.update_available).length }],
    total_updates_available: assets.filter((a) => a.update_available).length,
    indexed_summary: { gwas_rows: 0, clinvar_rows: 0, variant_locus_rows: 0 },
    remote_check: { assets_checked: assets.length, assets_failed: 0, head_fallbacks: 0, timed_out: false, ...remote },
    runtime_artifacts: { partial_download_files: 0, partial_download_bytes: 0, sqlite_sidecar_files: 0, rebuildable_cache_rows: 0 },
  };
}

function input(overrides: Partial<{ [K in keyof DataStatusInput]: Partial<DataStatusInput[K]> }> = {}): DataStatusInput {
  return {
    app: { isDesktop: true, status: 'current', currentVersion: '0.2.4', availableVersion: null, error: null, ...overrides.app },
    packs: { checking: false, check: null, error: null, matchesApp: true, editedCount: 0, ...overrides.packs },
    databases: { checking: false, status: offline([asset()]), error: null, missingCount: 0, ...overrides.databases },
    assembly: { known: true, present: true, updateAvailable: false, downloading: false, ...overrides.assembly },
  };
}

const row = (summary: ReturnType<typeof buildDataStatus>, id: string) => summary.rows.find((r) => r.id === id)!;

describe('data status summary', () => {
  it('says everything is up to date only when every part has been confirmed', () => {
    const summary = buildDataStatus(input({ packs: { check: { state: 'up_to_date', reason: null, message: '', bundle_id: null, sequence: null, changes: [] } } }));
    expect(summary.tone).toBe('ok');
    expect(summary.headline).toBe('Everything is up to date');
  });

  it('does not claim up to date while the packs have never been checked', () => {
    const summary = buildDataStatus(input());
    expect(summary.headline).toBe('Nothing needs your attention');
    expect(row(summary, 'packs').headline).toBe('Not checked yet');
  });

  it('does not call databases up to date when no publisher has been asked', () => {
    const summary = buildDataStatus(input({ databases: { status: offline([asset()], { assets_checked: 0 }) } }));
    expect(row(summary, 'databases').headline).toBe('Not checked yet');
    expect(row(summary, 'databases').tone).toBe('neutral');
  });

  it('says the app handles it itself when automatic upkeep is on', () => {
    const summary = buildDataStatus(input({
      databases: { autoMaintain: true, status: offline([asset({ update_available: true, label: 'ClinGen' })]) },
    }));
    expect(row(summary, 'databases').headline).toBe('Updating 1 database automatically');
    expect(row(summary, 'databases').action).toBeNull();

    const missing = buildDataStatus(input({ databases: { autoMaintain: true, missingCount: 2, catalogHeadline: '7 of 9 databases ready' } }));
    expect(row(missing, 'databases').tone).toBe('update');
    expect(row(missing, 'databases').headline).toBe('7 of 9 databases ready · downloading the rest automatically');
    // Without automatic upkeep the same state is still a request to the person.
    expect(row(buildDataStatus(input({ databases: { missingCount: 2, catalogHeadline: '7 of 9 databases ready' } })), 'databases').tone).toBe('attention');
  });

  it('shows a detected database update even when another source could not be reached', () => {
    const summary = buildDataStatus(input({
      databases: { status: offline([asset({ update_available: true, label: 'ClinVar' }), asset({ asset_id: 'gwas', label: 'GWAS Catalog', remote_error: 'The publisher took too long to answer' })], { assets_failed: 1 }) },
    }));
    const databases = row(summary, 'databases');
    expect(databases.tone).toBe('update');
    expect(databases.headline).toBe('1 update available');
    expect(databases.detail).toContain('ClinVar');
    expect(databases.detail).toContain('Could not reach 1 of 2 sources: The publisher took too long to answer');
  });

  it('names the reason a source failed and reassures that downloaded data keeps working', () => {
    const summary = buildDataStatus(input({
      databases: { status: offline([asset({ remote_error: 'Could not reach the publisher; check the internet connection' })], { assets_failed: 1 }) },
    }));
    const databases = row(summary, 'databases');
    expect(databases.tone).toBe('neutral');
    expect(databases.headline).toBe('Could not confirm every source');
    expect(databases.detail).toContain('internet connection');
    expect(databases.detail).toContain('keep working');
    expect(databases.action).toBe('retry');
  });

  it('reports a whole-check failure with the classified reason, not a bare error', () => {
    const error = classifyUpdateError('error sending request for url (https://ftp.ncbi.nlm.nih.gov/): dns error', 'databases');
    const databases = row(buildDataStatus(input({ databases: { status: null, error } })), 'databases');
    expect(databases.tone).toBe('attention');
    expect(databases.headline).toBe('No connection');
    expect(databases.detail).toContain('Your downloaded databases keep working');
  });

  it('treats "nothing published" as calm information for the app and the packs', () => {
    const notPublished = classifyUpdateError('Could not fetch a valid release JSON from the remote', 'app');
    const app = row(buildDataStatus(input({ app: { status: 'error', error: notPublished } })), 'app');
    expect(app.tone).toBe('neutral');
    expect(app.action).toBeNull();

    const check: MarkerPackUpdateCheck = { state: 'not_published', reason: null, message: '', bundle_id: null, sequence: null, changes: [] };
    const packs = row(buildDataStatus(input({ packs: { check } })), 'packs');
    expect(packs.tone).toBe('ok');
    expect(packs.headline).toBe('Using the built-in set');
  });

  it('flags missing databases ahead of updates, with the catalog model headline', () => {
    const databases = row(buildDataStatus(input({ databases: { missingCount: 2, catalogHeadline: '7 of 9 databases ready' } })), 'databases');
    expect(databases.tone).toBe('attention');
    expect(databases.headline).toBe('7 of 9 databases ready');
    // Without the model headline it still says plainly what is wrong, never a 4-file "primary" count.
    expect(row(buildDataStatus(input({ databases: { missingCount: 2 } })), 'databases').headline).toBe('2 catalogs not ready');
  });

  it('shows a pack update and an edited pack distinctly', () => {
    const check: MarkerPackUpdateCheck = {
      state: 'available', reason: null, message: '', bundle_id: 'b', sequence: 2,
      changes: [{ id: 'core', label: 'Core', change: 'changed', markers_before: 1, markers_after: 2, added: 1, removed: 0, changed: 0, examples: [], will_apply: true }],
    };
    expect(row(buildDataStatus(input({ packs: { check } })), 'packs').headline).toBe('Update for 1 pack');
    expect(row(buildDataStatus(input({ packs: { editedCount: 2 } })), 'packs').headline).toBe('2 packs customised by you');
  });

  it('shows the app update with the new version and the one worst indicator', () => {
    const summary = buildDataStatus(input({ app: { status: 'available', availableVersion: '0.3.0' }, assembly: { present: false } }));
    expect(row(summary, 'app').headline).toBe('Version 0.3.0 is available');
    expect(summary.tone).toBe('attention');
    expect(summary.headline).toBe('1 item needs attention');
  });

  it('lists distinct failure reasons most common first', () => {
    const status = offline([
      asset({ remote_error: 'B' }), asset({ asset_id: 'x', remote_error: 'A' }), asset({ asset_id: 'y', remote_error: 'A' }),
    ], { assets_failed: 3 });
    expect(remoteFailureReasons(status)).toEqual(['A', 'B']);
    expect(remoteFailureReasons(null)).toEqual([]);
  });
});
