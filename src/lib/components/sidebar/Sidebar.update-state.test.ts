import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const sidebarSource = readFileSync(resolve(process.cwd(), 'src/lib/components/sidebar/Sidebar.svelte'), 'utf8');

describe('Sidebar update-state ordering', () => {
  it('uses the installed-asset predicate for every visible update state', () => {
    expect(sidebarSource).toContain('hasFreshProvenOfflineUpdate');
    expect(sidebarSource).toContain('hasFreshProvenOfflineUpdate(offlineStatusFresh, findAsset(db.tierNum, db.assetId))');
    expect(sidebarSource).toContain('hasFreshProvenOfflineUpdate(offlineStatusFresh, companion)');
    expect(sidebarSource).not.toContain('hasProvenOfflineUpdate(findAsset(db.tierNum, db.assetId))');
    expect(sidebarSource).not.toContain('hasProvenOfflineUpdate(companion)');
    expect(sidebarSource).not.toContain('if (asset.update_available)');
    expect(sidebarSource).not.toContain('if (companion?.update_available)');
  });

  it('renders Data & updates inside the Settings dialog instead of the sidebar body', () => {
    expect(sidebarSource).toContain('{#snippet referenceDataSetting()}');
    expect(sidebarSource).toContain('referenceData={referenceDataSetting}');
    expect(sidebarSource).not.toContain('isPanelCollapsed');
    expect(sidebarSource).not.toContain('data-updates-toggle');
    expect(sidebarSource).toContain('data-resource-status={resourceStatusCategory}');
    expect(sidebarSource).toContain('data-resource-update-phase={updatePhase}');
  });

  it('ignores stale status probes and waits for one final bulk-update refresh', () => {
    expect(sidebarSource).toContain('let statusRefreshGeneration = 0;');
    expect(sidebarSource).toContain('const offlineStatusFresh = $derived(referenceInventory.state.remote.fresh);');
    expect(sidebarSource).toContain("type StatusRefreshResult = 'ready' | 'stale' | 'error';");
    expect(sidebarSource).toContain('referenceInventory.beginRemoteCheck();');
    expect(sidebarSource).toContain('referenceInventory.mergeRemote(status, hasTrustworthyUpdateFlags(status));');
    expect(sidebarSource).toContain('offlineStatusFailureMessage(status)');
    expect(sidebarSource).toContain('offlineStatusFresh ? listOfflineUpdates(offlineStatus) : []');
    expect(sidebarSource).toContain('listOfflineUpdates(offlineStatusFresh ? offlineStatus : null)');
    expect(sidebarSource).toContain('async function refreshStatusInBackground(): Promise<StatusRefreshResult>');
    expect(sidebarSource).toContain("if (!failureMessage && finalStatus === 'error')");
    expect(sidebarSource).toContain("failureRetry = { kind: 'status' };");
    expect(sidebarSource).toContain('const generation = ++statusRefreshGeneration;');
    expect(sidebarSource).toContain("if (generation !== statusRefreshGeneration) return 'stale';");
    expect(sidebarSource).toContain('async function handleSyncAsset(assetId: string, force: boolean, refreshAfter = true, automatic = false)');
    expect(sidebarSource).toContain('if (!await handleSyncAsset(item.asset_id, forceRedownload, false)) failed = true;');
    expect(sidebarSource).toContain('await refreshStatusInBackground();');
    expect(sidebarSource).toContain('onOfflineStatusChange?.(offlineStatus, offlineStatusFresh);');
  });

  it('never locks a row action while the remote check runs; only the first read of local files waits', () => {
    const lock = sidebarSource.slice(sidebarSource.indexOf('const actionLock = $derived'), sidebarSource.indexOf('const deleteLock = $derived'));
    expect(lock).toContain("!referenceInventory.seeded ? 'inventory'");
    expect(lock).not.toContain('isCheckingStatus');
    expect(lock).not.toContain("'checking'");
    expect(lock).not.toContain("'status_unknown'");
    expect(sidebarSource).toContain('remoteChecking: isCheckingStatus || referenceInventory.state.remote.checking');
  });

  it('re-reads only the local inventory after a run, never the full remote check', () => {
    const refresh = sidebarSource.slice(
      sidebarSource.indexOf('async function refreshStatusInBackground()'),
      sidebarSource.indexOf('function clearAssetProgress'),
    );
    expect(refresh).toContain('referenceInventory.refreshLocal()');
    expect(refresh).toContain('referenceInventory.settleRun()');
    const handleSync = sidebarSource.slice(sidebarSource.indexOf('async function handleSyncAsset'), sidebarSource.indexOf('$effect(() => {\n    onOfflineStatusChange'));
    expect(handleSync).not.toContain('loadSettingsAndStatus');
    expect(handleSync).not.toContain('checkOfflineDataUpdates');
  });

  it('shows a concise collapsed-row status after the authoritative probe settles', () => {
    expect(sidebarSource).toContain("if (isCheckingStatus || updatePhase === 'checking') return 'Checking…';");
    expect(sidebarSource).toContain("if (updatePhase === 'attention' && updateRetry?.kind === 'status') return 'Remote check incomplete';");
    expect(sidebarSource).toContain("if (updatePhase === 'error') return 'Update issue';");
    expect(sidebarSource).toContain("if (offlineStatusFresh && updatesAvailable === 0 && !catalog.unknown && catalog.counts.missing === 0 && catalog.counts.needsIndex === 0) return 'Current';");
    expect(sidebarSource).toContain('class="resource-status-pill"');
    expect(sidebarSource).toContain('class:resource-status-current={collapsedStatusLabel === \'Current\'}');
    expect(sidebarSource).toContain('class:resource-status-incomplete={collapsedStatusLabel === \'Remote check incomplete\'}');
    expect(sidebarSource).toContain('class:resource-status-error={collapsedStatusLabel === \'Update issue\'}');
    expect(sidebarSource).toContain("'attention',\n          offlineStatusFailureMessage(status)");
  });

  it('distinguishes local catalog availability from remote freshness', () => {
    expect(sidebarSource).toContain('const catalog = $derived(referenceInventory.catalog);');
    expect(sidebarSource).toContain('<strong>Local catalogs:</strong> {catalog.summary}');
    expect(sidebarSource).toContain('<strong>Local catalogs:</strong>');
    expect(sidebarSource).toContain('Imported DNA profiles and remote freshness are checked separately.');
    expect(sidebarSource).not.toContain('asset.local_bytes < 64 * 1024');
    expect(sidebarSource).toContain('Downloaded · not indexed yet (${sizeStr})');
  });

  it('keeps an explicit retry path for update failures without adding persistent warning copy', () => {
    expect(sidebarSource).toContain('type UpdateRetryTarget =');
    expect(sidebarSource).toContain('let updateRetry = $state<UpdateRetryTarget | null>(null);');
    expect(sidebarSource).toContain("{ kind: 'status' }");
    expect(sidebarSource).toContain("{ kind: 'asset', assetId, force }");
    expect(sidebarSource).toContain("{ kind: 'missing' }");
    expect(sidebarSource).toContain('function handleRetryUpdate()');
    expect(sidebarSource).toContain("{#if (updatePhase === 'attention' || updatePhase === 'error') && updateRetry}");
    expect(sidebarSource).toContain('aria-live="polite"');
    expect(sidebarSource).toContain('resource-update-retry');
    expect(sidebarSource).toContain('if (failureMessage && failureRetry) setUpdateState');
    expect(sidebarSource).toContain('if (!await handleSyncAsset(item.asset_id, forceRedownload, false)) failed = true;');
    expect(sidebarSource).toContain("{ kind: 'outdated' }");
  });

  it('allows each installed phase to paint before the next update phase replaces it', () => {
    expect(sidebarSource).toContain('async function allowUpdateStatePaint(): Promise<void>');
    expect(sidebarSource).toContain('requestAnimationFrame(() => requestAnimationFrame(() => resolve()))');
    expect(sidebarSource.match(/await allowUpdateStatePaint\(\);/g)?.length).toBe(4);
  });

  it('shows the updates and packs card in the sidebar and explains whole-check failures in plain words', () => {
    expect(sidebarSource).toContain("import DataStatusCard from './DataStatusCard.svelte';");
    expect(sidebarSource).toContain('<DataStatusCard');
    expect(sidebarSource).toContain("offlineCheckError = classifyUpdateError(err, 'databases');");
    expect(sidebarSource).not.toContain('Could not check offline resource status. Retry from Reference Databases.');
  });
});
