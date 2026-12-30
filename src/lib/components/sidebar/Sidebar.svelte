<!-- ./src/lib/components/sidebar/Sidebar.svelte -->
<script lang="ts">
import { onMount, onDestroy, untrack } from 'svelte';
  import { isTauri } from '@tauri-apps/api/core';
  import { listen } from '@tauri-apps/api/event';
  import GenomeImportPanel from '../import/GenomeImportPanel.svelte';
  import SampleList from '../samples/SampleList.svelte';
  import type { GenomeSample, GeneratedReport } from '../../types/genomics';
  import type { BiologicalSexOverride } from '../../utils/profileContext';
  import type { OfflineUpdateCheck, OfflineTierStatus, OfflineAssetStatus, OfflineSyncResult } from '../../types/research';
  import {
    getCustomDownloadDir,
    setCustomDownloadDir,
    selectDirectory,
    checkOfflineDataUpdates,
    syncSingleOfflineAsset,
    syncAllOfflineMissing,
    getOfflineReferenceStatus,
    cancelOfflineImport,
    getGnomadReadiness,
    downloadGnomadIndexes,
    refreshGnomadFrequencyCache,
    deleteOfflineDatabase,
    removeOfflineDownload,
    cancelOfflineDownloads,
  } from '../../api/tauri';
  import type { ReferenceStatusDetails } from '../../api/tauri';
  import type { GnomadReadinessStatus } from '../../types/research';
  import { PRIMARY_CATALOG_IDS } from '../../utils/primaryCatalogs';
  import { autoRetryDelay, decideAutoMaintenance, effectiveCheckTiming, launchCheckDecision, referenceUpdateNote } from '../../utils/referenceAutoMaintain';
  import {
    clearAssetsRemoved,
    dismissModeNotice,
    getReferenceCheckTiming,
    getReferenceUpdateMode,
    loadRemovedAssets,
    markAssetsRemoved,
    setReferenceCheckTiming,
    setReferenceUpdateMode,
    shouldShowModeNotice,
    type ReferenceCheckTiming,
    type ReferenceUpdateMode,
  } from '../../utils/referenceAutoPrefs';
  import { getLocalInventoryForLaunch } from '../../api/offlineStorage';
  import ReferenceStoragePanel from '../settings/ReferenceStoragePanel.svelte';
  import { formatUpdateSummary, hasFreshProvenOfflineUpdate, hasTrustworthyUpdateFlags, isCompleteOfflineStatus, listOfflineUpdates, offlineStatusFailureMessage } from '../../utils/offlineUpdates';
  import CalmProgress from '../common/loading/CalmProgress.svelte';
  import Tooltip from '../common/Tooltip.svelte';
  import DownloadProgressDetails from './DownloadProgressDetails.svelte';
  import ProgressTrack from './ProgressTrack.svelte';
  import SettingsDialog, { type SettingsSection } from '../settings/SettingsDialog.svelte';
  import DataStatusCard from './DataStatusCard.svelte';
  import ReferenceDatabasesPanel from './ReferenceDatabasesPanel.svelte';
  import {
    REFERENCE_DATABASES,
    deleteConfirmation,
    deriveDatabaseRow,
    explainSyncError,
    indexAssets,
    type ActionLock,
    type AssetLive,
    type DatabaseRowView,
    type ErrorText,
    type RowAction,
  } from './referenceDatabases';
  import {
    buildActivity,
    startPlan,
    summarizeParallel,
    type ActivityPlan,
    type FinishingPhase,
    type PlanKind,
    type ReferenceActivity,
  } from './referenceActivity';
  import { dialogStore } from '../../utils/dialogState.svelte';
  import { packUpdateStore } from '../../utils/packUpdateState.svelte';
  import { classifyUpdateError, type ClassifiedUpdateError } from '../../utils/updateErrors';
  import { appUpdateState } from '../../utils/appUpdateState';
  import { formatTransferEta, formatTransferSize } from '../../utils/offlineDownloadProgress';
  import { referenceInventory } from '../../stores/referenceInventory.svelte';
  import { coalesced, mergeReferenceDetails } from '../../utils/referenceRefresh';
  import {
    assetIndexedFlag,
    isAssetInstalled,
    isAssetReady,
    referenceAssetKey,
    effectiveStage,
    retryRemainingSeconds,
    shownEtaSeconds,
    type AssetStateEvent,
    type ImportProgressEvent,
  } from '../../utils/referenceInventoryReducer';
  import {
    emptyResourceSync,
    reduceResourceSync,
    type ResourceSyncEvent,
    type ResourceSyncTelemetry,
  } from '../../utils/resourceSyncTelemetry';
  import type { DatabasesView, GuideActionId } from '../databases/databasesGuide';
  import '#lib/styles/components/sidebar.css';
  import '#lib/styles/components/sidebar-progress.css';
  import '#lib/styles/components/reference-data-panel.css';
  import '#lib/styles/components/reference-data-updates.css';
  import '#lib/styles/components/library-panel.css';

  /*
  Module Docstring:
  Purpose: Sidebar container for profiles and import; owns assembly and reference-DB sync state rendered in Settings.
  Responsibilities:
  - Render branding header.
  - Provide the Liftover and Reference Databases snippets rendered inside the Settings dialog:
      • Per-asset download progress bars showing % and MB/s.
      • Smart button labels: Download / Update (force) / Re-sync.
      • Force-redownload checkbox that persists while expanded.
      • "Sync All Missing" bulk download button.
      • Error callout when a download fails.
      • Accurate file sizes from manifest display_size field.
  - Mount GenomeImportPanel and SampleList components.
  - Own every reference-database download, update, delete and retry, and publish that state to the Databases page and
    the setup guide (onDatabasesChange). The sidebar itself shows a short "Reference data" card: status, one action, a
    way into the Databases page, and the folded update checks.
  */

  interface Props {
    isChainDownloaded: boolean;
    isDownloadingChain: boolean;
    filePath: string;
    sampleNameInput: string;
    isImportPreparing?: boolean;
    isImporting: boolean;
    progressPercent: number;
    progressStatus: string;
    importError: string;
    importSuccess: string;
    samples: GenomeSample[];
    profileSexOverrides: Record<number, BiologicalSexOverride>;
    selectedSample: GenomeSample | null;
    report: GeneratedReport | null;
    sweepRunning?: boolean;
    onReady?: (api: {
      syncAllMissing: () => Promise<void>;
      /** Same download as the sidebar button: progress shows in the sidebar and report strip, no full-screen overlay. */
      syncAllMissingInline: () => void;
      /** Open the Databases page. */
      showDatabases: () => void;
      /** The one-button steps on the Databases page and in the setup guide. */
      runGuideAction: (id: GuideActionId) => void;
      /** Index the files that are downloaded but not yet indexed. */
      indexDownloaded: () => void;
      /** One database's own button (download, update, try again, delete, stop). */
      runDatabaseAction: (rowId: string, actionId: RowAction['id']) => void;
      setUpdateMode: (mode: ReferenceUpdateMode) => void;
      openSettings: (section?: SettingsSection) => void;
    }) => void;
    /** Everything the Databases page and the setup guide show; the sidebar stays the owner. */
    onDatabasesChange?: (view: DatabasesView) => void;
    /** Open the Databases page in the main window. */
    onShowDatabases?: () => void;
    /** Real reference-data activity for the report-page strip, whichever button started it. */
    onActivityChange?: (activity: ReferenceActivity) => void;
    onOfflineStatusChange?: (status: OfflineUpdateCheck | null, fresh: boolean) => void;
    onDownloadChain: () => void;
    onBrowseFile: () => void;
    onImportGenome: (e: Event) => void;
    onSelectSample: (sample: GenomeSample) => void;
    onOpenSexEditor: (sample: GenomeSample) => void;
    onDeleteSample: (id: number) => void;
    onOpenConnections?: () => void;
    onResourcesUpdated?: () => void | Promise<void>;
    /** Report welcome-screen catalog sync progress to the detailed loader. */
    onResourceSyncStateChange?: (state: {
      active: boolean;
      message: string;
      telemetry?: ResourceSyncTelemetry | null;
    }) => void;
    runtimeAvailable?: boolean;
  }

  let {
    isChainDownloaded,
    isDownloadingChain,
    filePath = $bindable(),
    sampleNameInput = $bindable(),
    isImportPreparing = false,
    isImporting,
    progressPercent,
    progressStatus,
    importError,
    importSuccess,
    samples,
    profileSexOverrides,
    selectedSample,
    report = null,
    sweepRunning = false,
    onReady,
    onOfflineStatusChange,
    onActivityChange,
    onDatabasesChange,
    onShowDatabases,
    onDownloadChain,
    onBrowseFile,
    onImportGenome,
    onSelectSample,
    onOpenSexEditor,
    onDeleteSample,
    onOpenConnections,
    onResourcesUpdated,
    onResourceSyncStateChange,
    runtimeAvailable = true,
  }: Props = $props();

  let customDir = $state<string | null>(null);
  // One store holds what is on this computer and what is happening to it (see stores/referenceInventory.svelte.ts).
  // This is the same data in the older status shape; it is null only until the local files have been read.
  const offlineStatus = $derived<OfflineUpdateCheck | null>(referenceInventory.snapshot);
  let syncingAll = $state(false);
  /** Latest bulk Sync All status line (from `__bulk__` or active asset phases). */
  let bulkSyncMessage = $state('');
  let bulkActiveAssetId = $state<string | null>(null);
  let forceRedownload = $state(false);
  let syncErrors = $state<Record<string, string>>({});
  let syncMessages = $state<Record<string, string>>({});
  /** assetId -> in-progress download stats (from the shared inventory store) */
  const downloadProgress = $derived(referenceInventory.state.downloads);
  /** assetId -> currently syncing */
  let syncingAsset = $state<Record<string, boolean>>({});
  const importProgress = $derived(referenceInventory.state.imports);
  interface SyncPhaseInfo {
    phase: string;
    step: number;
    total_steps: number;
    message: string;
  }
  let syncPhase = $state<Record<string, SyncPhaseInfo>>({});
  let isCheckingStatus = $state(false);
  type ResourceUpdatePhase = 'idle' | 'checking' | 'available' | 'downloading' | 'validating' | 'installed' | 'reloading' | 'ready' | 'attention' | 'error';
  type UpdateRetryTarget =
    | { kind: 'status' }
    | { kind: 'asset'; assetId: string; force: boolean }
    | { kind: 'missing' }
    | { kind: 'outdated' };
  type StatusRefreshResult = 'ready' | 'stale' | 'error';
  let updatePhase = $state<ResourceUpdatePhase>('idle');
  let updateMessage = $state('');
  let updateRetry = $state<UpdateRetryTarget | null>(null);
  let lastSuccessfulUpdateAt = $state<number | null>(null);
  let resourceSyncOverlayActive = false;
  let resourceSyncTelemetry: ResourceSyncTelemetry = emptyResourceSync();
  /** Files the current run set out to handle; drives "Downloading 2 of 6" and the per-row "Waiting" state. */
  let activityPlan = $state<ActivityPlan | null>(null);
  /** Per file: the event `seq` when a single sync was pressed, so a stale terminal stage is not shown as this sync's result. */
  const syncStartSeq: Record<string, number> = {};
  /** Per file: the event `seq` when this run started, so an older "ready" or "failed" is not mistaken for this run's. */
  const planBaseline: Record<string, number> = {};
  let deletingDatabaseId = $state<string | null>(null);
  let databaseNotice = $state('');
  /** The last update check (app, marker packs or databases) failed; reported by the embedded update checks. */
  let dataChecksFailed = $state(false);
  let importPanelChoice = $state<boolean | null>(null);

  function beginPlan(kind: PlanKind, assetIds: readonly string[]): void {
    for (const id of assetIds) planBaseline[id] = referenceInventory.state.assets[id]?.seq ?? 0;
    activityPlan = startPlan(kind, assetIds);
  }

  function endPlan(): void {
    activityPlan = null;
  }

  /** A file of the current run is finished (ready, failed or stopped) by an event newer than the run's start. */
  function planAssetSettled(assetId: string): boolean {
    const asset = referenceInventory.state.assets[assetId];
    if (!asset || asset.seq <= (planBaseline[assetId] ?? 0)) return false;
    return asset.stage === 'ready' || asset.stage === 'failed' || asset.stage === 'cancelled';
  }

  /** The run's list with its finished files taken from the store, so "2 of 6 done" is never inferred from a guess. */
  const planView = $derived<ActivityPlan | null>(
    activityPlan ? { ...activityPlan, completed: activityPlan.assetIds.filter((id) => planAssetSettled(id)) } : null,
  );

  /** Fold one backend event into the overlay's structured telemetry. */
  function pushResourceSyncEvent(event: ResourceSyncEvent): void {
    if (!resourceSyncOverlayActive) return;
    resourceSyncTelemetry = reduceResourceSync(resourceSyncTelemetry, event);
    onResourceSyncStateChange?.({
      active: true,
      message: resourceSyncTelemetry.message,
      telemetry: resourceSyncTelemetry,
    });
  }
  // Do not present the previous probe's update flags while a new authoritative
  // status check is running or has failed (the flag lives in the shared inventory store).
  const offlineStatusFresh = $derived(referenceInventory.state.remote.fresh);
  // Why the last whole-check failed (not a partial one), in plain words; null when it worked.
  let offlineCheckError = $state<ClassifiedUpdateError | null>(null);
  const REFERENCE_STATUS_INTERVAL_MS = 24 * 60 * 60 * 1000;
  const REFERENCE_STATUS_RETRY_DELAYS_MS = [15 * 60 * 1000, 60 * 60 * 1000, 6 * 60 * 60 * 1000, 24 * 60 * 60 * 1000] as const;
  const REFERENCE_STATUS_BUSY_RETRY_MS = 5 * 60 * 1000;
  const REFERENCE_STATUS_HIDDEN_RETRY_MS = 60 * 60 * 1000;
  const REFERENCE_STATUS_VISIBLE_REFRESH_MS = 6 * 60 * 60 * 1000;
  let referenceStatusTimer: ReturnType<typeof setTimeout> | null = null;
  let packUpdateTimer: ReturnType<typeof setTimeout> | null = null;
  let referenceStatusFailures = 0;
  let lastReferenceStatusCheckAt = 0;
  // When the sources are checked: 'launch' = at most one check per 24 h when the app opens, 'manual' = only the Check button.
  let referenceCheckTiming = $state<ReferenceCheckTiming>(getReferenceCheckTiming());
  let referenceMode = $state<ReferenceUpdateMode>(getReferenceUpdateMode());

  /** The timing that applies: manual update mode never asks a publisher on its own. */
  function autoCheckTiming(): ReferenceCheckTiming {
    return effectiveCheckTiming(referenceMode, referenceCheckTiming);
  }

  /** Re-plan after the mode or the timing changed. */
  function rescheduleReferenceStatusCheck(): void {
    if (autoCheckTiming() === 'manual') {
      if (referenceStatusTimer) clearTimeout(referenceStatusTimer);
      referenceStatusTimer = null;
    } else {
      scheduleReferenceStatusCheck(Math.max(60_000, lastReferenceStatusCheckAt + REFERENCE_STATUS_INTERVAL_MS - Date.now()));
    }
  }

  function scheduleReferenceStatusCheck(delayMs: number): void {
    if (referenceStatusTimer) clearTimeout(referenceStatusTimer);
    referenceStatusTimer = null;
    if (autoCheckTiming() === 'manual') return; // manual mode or timing: nothing is ever scheduled
    referenceStatusTimer = setTimeout(() => {
      referenceStatusTimer = null;
      void runScheduledReferenceStatusCheck();
    }, delayMs);
  }

  function scheduleAfterReferenceStatusCheck(result: StatusRefreshResult): void {
    if (result === 'stale') return;
    lastReferenceStatusCheckAt = Date.now();
    if (autoCheckTiming() === 'manual') return; // a manual press never schedules the next check or a retry
    if (result === 'ready') {
      referenceStatusFailures = 0;
      scheduleReferenceStatusCheck(REFERENCE_STATUS_INTERVAL_MS);
      return;
    }
    const retryIndex = Math.min(referenceStatusFailures, REFERENCE_STATUS_RETRY_DELAYS_MS.length - 1);
    referenceStatusFailures += 1;
    scheduleReferenceStatusCheck(REFERENCE_STATUS_RETRY_DELAYS_MS[retryIndex]);
  }

  async function runScheduledReferenceStatusCheck(): Promise<void> {
    if (!isTauri() || autoCheckTiming() === 'manual') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      scheduleReferenceStatusCheck(REFERENCE_STATUS_RETRY_DELAYS_MS[0]);
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      scheduleReferenceStatusCheck(REFERENCE_STATUS_HIDDEN_RETRY_MS);
      return;
    }
    if (isCheckingStatus || syncingAll || updatingAllOutdated || Object.values(syncingAsset).some(Boolean)) {
      scheduleReferenceStatusCheck(REFERENCE_STATUS_BUSY_RETRY_MS);
      return;
    }
    await loadSettingsAndStatus();
  }

  function handleReferenceNetworkOnline(): void {
    if (autoCheckTiming() === 'manual') return;
    // Coming back online only re-checks when a check is due or the last one failed.
    if (referenceStatusFailures === 0 && Date.now() - lastReferenceStatusCheckAt < REFERENCE_STATUS_INTERVAL_MS) return;
    scheduleReferenceStatusCheck(0);
  }

  /**
   * The first check after launch. It reads the local inventory first (no network) and skips the remote check when every
   * installed asset was checked in the last 24 h, or when check timing is manual. One check at a time.
   */
  async function startFirstReferenceStatusCheck(): Promise<void> {
    if (isCheckingStatus) return;
    const inventory = await getLocalInventoryForLaunch();
    const decision = launchCheckDecision(
      autoCheckTiming(),
      (inventory?.tiers ?? []).flatMap((tier) => tier.assets),
      Date.now(),
    );
    // No local inventory (older backend): fall back to the normal check unless the person chose manual timing.
    if (decision.run || (!inventory && autoCheckTiming() === 'launch')) {
      await loadSettingsAndStatus();
      return;
    }
    if (!inventory) return;
    try {
      customDir = await getCustomDownloadDir();
    } catch {
      /* the folder control just shows the default */
    }
    // The local files are already in the shared inventory store (seeded at mount), so there is nothing to assign here.
    if (decision.lastCheckedMs > 0) lastReferenceStatusCheckAt = decision.lastCheckedMs;
    setUpdateState('ready', autoCheckTiming() === 'manual'
      ? 'Local resources loaded. Press Check for updates when you want to look for newer versions.'
      : 'Local resources loaded. Checked within the last day.');
    if (autoCheckTiming() === 'launch') scheduleReferenceStatusCheck(Math.max(60_000, decision.checkDueInMs));
  }

  function handleReferenceVisibilityChange(): void {
    if (autoCheckTiming() === 'manual') return;
    const elapsed = Date.now() - lastReferenceStatusCheckAt;
    if (
      document.visibilityState === 'visible'
      && (
        elapsed >= REFERENCE_STATUS_VISIBLE_REFRESH_MS
        || (referenceStatusFailures > 0 && elapsed >= REFERENCE_STATUS_RETRY_DELAYS_MS[0])
      )
    ) {
      scheduleReferenceStatusCheck(0);
    }
  }

  let referenceDetails = $state<ReferenceStatusDetails | null>(null);
  let gnomadReadiness = $state<GnomadReadinessStatus | null>(null);
  let gnomadBusy = $state(false);
  let gnomadHint = $state('');

  function updatePhaseLabel(phase: ResourceUpdatePhase): string {
    switch (phase) {
      case 'checking': return 'Checking resources';
      case 'available': return 'Updates available';
      case 'downloading': return 'Downloading resources';
      case 'validating': return 'Validating local resources';
      case 'installed': return 'Resources installed';
      case 'reloading': return 'Reloading report';
      case 'ready': return 'Resources ready';
      case 'attention': return 'Remote check incomplete';
      case 'error': return 'Update error';
      default: return '';
    }
  }

  function setUpdateState(
    phase: ResourceUpdatePhase,
    message = '',
    retry: UpdateRetryTarget | null = null,
  ) {
    updatePhase = phase;
    updateMessage = message;
    updateRetry = retry;
  }

  /** Let the desktop webview paint each public phase before advancing. */
  async function allowUpdateStatePaint(): Promise<void> {
    if (typeof requestAnimationFrame === 'function') {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      return;
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }

  // Derive active report rsids
  let reportRsids = $derived(
    report ? Object.keys(report.variants || {}) : []
  );

  let referenceDetailsSample: number | null = null;

  // Detail enrichment only — never gate Download buttons on this. One read at a time.
  const refreshReferenceDetails = coalesced(async () => {
    const sampleId = selectedSample?.id ?? null;
    try {
      const next = await getOfflineReferenceStatus(
        reportRsids.length > 0 ? reportRsids : null
      );
      // A field the app could not read keeps its last value, except across profiles (their hits differ).
      referenceDetails = mergeReferenceDetails(sampleId === referenceDetailsSample ? referenceDetails : null, next);
      referenceDetailsSample = sampleId;
    } catch (err) {
      console.error('Failed to get reference status details:', err);
    }
    // Reading gnomAD readiness asks the publisher for its newest release, so it waits until that section is open.
    if (!(settingsOpen && settingsSection === 'data')) return;
    try {
      gnomadReadiness = await getGnomadReadiness();
    } catch (err) {
      console.warn('Failed to get gnomAD readiness:', err);
      gnomadReadiness = null;
    }
  });

  async function handleDownloadGnomadIndexes() {
    if (gnomadBusy) return;
    gnomadBusy = true;
    gnomadHint = 'Downloading gnomAD index files…';
    try {
      const result = await downloadGnomadIndexes();
      gnomadHint = result.message || `Downloaded ${result.downloaded}, skipped ${result.skipped}`;
      gnomadReadiness = await getGnomadReadiness();
    } catch (e: unknown) {
      gnomadHint = String(e);
    } finally {
      gnomadBusy = false;
    }
  }

  async function handleRefreshGnomadFrequencyCache() {
    if (gnomadBusy || !selectedSample || reportRsids.length === 0) return;
    gnomadBusy = true;
    gnomadHint = 'Refreshing current-release gnomAD frequencies for this report…';
    try {
      const progress = await refreshGnomadFrequencyCache(selectedSample.id, reportRsids);
      gnomadHint = `Frequency refresh complete: ${progress.remote_queries + progress.local_queries + progress.cache_hits} resolved, ${progress.missing_coordinates} without a usable GRCh38 position, ${progress.errors} errors.`;
      gnomadReadiness = await getGnomadReadiness();
      await onResourcesUpdated?.();
      gnomadReadiness = await getGnomadReadiness();
    } catch (e: unknown) {
      gnomadHint = `Frequency refresh failed: ${String(e)}`;
    } finally {
      gnomadBusy = false;
    }
  }

  // Refresh details when the report's rsIDs or a file's presence or import changes (never on a progress tick).
  // Keep this off the download enable/disable path.
  const referenceDetailsKey = $derived(referenceAssetKey(offlineStatus));
  $effect(() => {
    const _ = reportRsids;
    if (referenceDetailsKey !== '') {
      untrack(() => void refreshReferenceDetails());
    }
  });

  // Tauri event listener cleanup
  let unlistenProgress: (() => void) | null = null;
  let unlistenImport: (() => void) | null = null;
  let unlistenPhase: (() => void) | null = null;
  let unlistenAssetState: (() => void) | null = null;
  let unwatchInventoryFocus: (() => void) | null = null;
  let statusRefreshGeneration = 0;

  /**
   * The slow remote check. It runs beside everything else and never locks a button: it only MERGES update flags,
   * remote errors, the check time and remote sizes into the shared inventory. Local presence and counts come from the
   * fast local inventory and the live events, never from this call.
   */
  async function loadSettingsAndStatus(): Promise<StatusRefreshResult> {
    const generation = ++statusRefreshGeneration;
    let result: StatusRefreshResult = 'error';
    isCheckingStatus = true;
    referenceInventory.beginRemoteCheck();
    setUpdateState('checking', 'Checking remote identities for newer versions…');
    try {
      customDir = await getCustomDownloadDir();
      const status = await checkOfflineDataUpdates();
      if (generation !== statusRefreshGeneration) return 'stale';
      offlineCheckError = null;
      // Updates found by the sources that answered stay visible even when another source could not be reached.
      referenceInventory.mergeRemote(status, hasTrustworthyUpdateFlags(status));
      if (!isCompleteOfflineStatus(status)) {
        setUpdateState(
          'attention',
          offlineStatusFailureMessage(status),
          { kind: 'status' },
        );
        return 'error';
      }
      const pendingCount = listOfflineUpdates(offlineStatus).length;
      setUpdateState(
        pendingCount > 0 ? 'available' : 'ready',
        pendingCount > 0
          ? `${pendingCount} newer remote resource version(s) available.`
          : 'Local resources are current.',
      );
      result = 'ready';
      return result;
    } catch (err) {
      if (generation !== statusRefreshGeneration) return 'stale';
      console.error('Failed to load custom download directory / offline status:', err);
      // What is on this computer is unchanged: only the update flags are no longer trusted.
      referenceInventory.failRemoteCheck();
      offlineCheckError = classifyUpdateError(err, 'databases');
      setUpdateState(
        'error',
        offlineCheckError.message,
        { kind: 'status' },
      );
      return 'error';
    } finally {
      if (generation === statusRefreshGeneration) {
        isCheckingStatus = false;
        scheduleAfterReferenceStatusCheck(result);
      }
    }
  }

  /** True when no download, import or removal started from this window is still running. */
  function noLocalRunActive(): boolean {
    return !syncingAll && !updatingAllOutdated && !autoRunning && !Object.values(syncingAsset).some(Boolean);
  }

  /**
   * Called when a run (or a storage change) finishes: re-read the files on disk (local only, no network) and let
   * anything still shown as mid-run show the truth. The slow remote check is NOT repeated here.
   */
  async function refreshStatusInBackground(): Promise<StatusRefreshResult> {
    // A failed read keeps what was known (the store reads again); it never turns into "missing".
    const ok = await referenceInventory.refreshLocal();
    if (noLocalRunActive()) referenceInventory.settleRun();
    return ok ? 'ready' : 'error';
  }

  function clearAssetProgress(assetId: string) {
    referenceInventory.clearProgress(assetId);
    const { [assetId]: _p, ...restP } = syncPhase;
    syncPhase = restP;
  }

  /** An installed update is no longer pending (the next remote check may add it back). */
  function markAssetCurrent(assetId: string) {
    referenceInventory.clearUpdateFlag(assetId);
  }

  async function runSyncAllMissing(options: { showOverlay?: boolean } = {}): Promise<void> {
    if (syncingAll || Object.values(syncingAsset).some(Boolean)) {
      // Never ignore a press silently: say what is already running and where its progress is.
      databaseNotice = 'A download is already running. Its progress is shown here.';
      showDatabases();
      return;
    }
    const showOverlay = options.showOverlay === true;
    let failureMessage: string | null = null;
    let failureRetry: UpdateRetryTarget | null = null;
    syncingAll = true;
    databaseNotice = '';
    beginPlan('download', referenceInventory.catalog.incompleteIds);
    resourceSyncOverlayActive = showOverlay;
    resourceSyncTelemetry = emptyResourceSync();
    if (showOverlay) {
      onResourceSyncStateChange?.({
        active: true,
        message: 'Syncing missing reference resources…',
        telemetry: resourceSyncTelemetry,
      });
    }
    setUpdateState('downloading', 'Syncing missing resources…');
    bulkSyncMessage = 'Sync All Missing · starting…';
    bulkActiveAssetId = null;
    syncErrors = {};
    syncMessages = {};
    syncPhase = {};
    try {
      const results = await syncAllOfflineMissing(selectedSample?.id ?? undefined);
      for (const assetId of results.flatMap((result) => result.assets_synced)) {
        markAssetCurrent(assetId);
      }
      const allErrors: string[] = [];
      const allMessages: string[] = [];
      results.forEach((r) => {
        if (r.errors?.length) allErrors.push(...r.errors);
        if (r.messages?.length) allMessages.push(...r.messages);
      });
      if (allErrors.length) {
        syncErrors = { __all__: allErrors.join('\n') };
        failureMessage = 'Some resources could not be synced. Review the error details and retry.';
        failureRetry = { kind: 'missing' };
        setUpdateState('error', failureMessage, failureRetry);
      }
      if (allMessages.length) {
        const skipped = allMessages.filter((m) => m.includes('up to date') || m.includes('already')).length;
        const worked = allMessages.length - skipped;
        syncMessages = {
          __all__: worked > 0
            ? `Synced/imported ${worked} · skipped ${skipped} already current`
            : `Nothing missing — ${skipped} asset(s) already current`,
        };
      }
      const stopped = results.some((r) => (r.cancelled?.length ?? 0) > 0);
      if (stopped && allErrors.length === 0) {
        setUpdateState('ready', 'Stopped. Partly saved files are kept and will resume.');
        if (results.some((r) => r.assets_synced.length > 0)) await onResourcesUpdated?.();
      } else if (allErrors.length === 0) {
        setUpdateState('validating', 'Validating synced resources…');
        await allowUpdateStatePaint();
        setUpdateState('installed', 'Resources installed and indexed.');
        await allowUpdateStatePaint();
        setUpdateState('reloading', 'Refreshing the selected profile report…');
        await onResourcesUpdated?.();
        lastSuccessfulUpdateAt = Date.now();
        setUpdateState('ready', 'Resources ready; report refreshed.');
      }
    } catch (err) {
      syncErrors = { __all__: String(err) };
      failureMessage = 'Sync failed. The previous local resources remain available.';
      failureRetry = { kind: 'missing' };
      setUpdateState('error', failureMessage, failureRetry);
    } finally {
      syncingAll = false;
      endPlan();
      if (resourceSyncOverlayActive) {
        resourceSyncOverlayActive = false;
        onResourceSyncStateChange?.({ active: false, message: '', telemetry: null });
      }
      bulkSyncMessage = '';
      bulkActiveAssetId = null;
      syncPhase = {};
      // Re-read the files on disk only; the remote check is not repeated after a run.
      await refreshStatusInBackground();
      if (failureMessage && failureRetry) setUpdateState('error', failureMessage, failureRetry);
    }
  }

  function handleSyncAllMissing(): void {
    if (removedAssets.size > 0) removedAssets = clearAssetsRemoved([...removedAssets]);
    void runSyncAllMissing();
  }

  /** Public entry for main-dashboard CTA. */
  function startSyncAllMissing(): Promise<void> {
    return runSyncAllMissing({ showOverlay: true });
  }

  onMount(async () => {
    if (!isTauri()) return;

    onReady?.({
      syncAllMissing: startSyncAllMissing,
      syncAllMissingInline: () => handleSyncAllMissing(),
      showDatabases,
      runGuideAction,
      indexDownloaded,
      runDatabaseAction: handleRowAction,
      setUpdateMode,
      openSettings: (section?: SettingsSection) => {
        if (section) settingsSection = section;
        settingsOpen = true;
      },
    });

    // The local files are read first (instant, no network) and `offline:asset_state` events patch them in place, so
    // the welcome card and the rows are truthful within a moment. The slow remote check runs after, beside them.
    unlistenAssetState = await listen<AssetStateEvent>('offline:asset_state', (event) => {
      referenceInventory.applyAssetState(event.payload);
    });
    unwatchInventoryFocus = referenceInventory.watchFocus();
    void referenceInventory.refreshLocal();

    void startFirstReferenceStatusCheck();
    // Outside manual mode, marker packs are checked once shortly after launch so the card is truthful without a click.
    // Manual mode only reads which packs are installed.
    if (runtimeAvailable) {
      if (autoCheckTiming() === 'launch') {
        packUpdateTimer = setTimeout(() => { packUpdateTimer = null; void packUpdateStore.run(); }, 4000);
      } else {
        void packUpdateStore.refreshInstalled();
      }
    }

    window.addEventListener('online', handleReferenceNetworkOnline);
    document.addEventListener('visibilitychange', handleReferenceVisibilityChange);

    // Subscribe to streaming progress events from the backend.
    unlistenProgress = await listen<{
      asset_id: string;
      label: string;
      bytes_downloaded: number;
      total_bytes: number;
      resumed_bytes?: number;
      speed_bps?: number | null;
      elapsed_secs?: number | null;
      host?: string | null;
    }>('offline:download_progress', (event) => {
      const { asset_id, label, bytes_downloaded, total_bytes, resumed_bytes } = event.payload;

      referenceInventory.applyDownloadProgress(event.payload);
      if (syncingAll || updatingAllOutdated) {
        bulkActiveAssetId = asset_id;
        bulkSyncMessage = `Downloading ${label}…`;
      }
      pushResourceSyncEvent({
        type: 'download',
        assetId: asset_id,
        label,
        bytesDone: bytes_downloaded,
        totalBytes: total_bytes,
        resumedBytes: resumed_bytes,
        at: Date.now(),
      });
    });

    unlistenImport = await listen<ImportProgressEvent>(
      'offline:import_progress',
      (event) => {
        const { asset_id, ...payload } = event.payload;
        // The store drops the download bar once import starts.
        referenceInventory.applyImportProgress(event.payload);
        if (syncingAll || updatingAllOutdated) {
          bulkActiveAssetId = asset_id;
          if (payload.message) {
            bulkSyncMessage = payload.message;
          }
        }
        pushResourceSyncEvent({
          type: 'import',
          assetId: asset_id,
          rowsProcessed: payload.rows_processed,
          rowsPerSecond: payload.rows_per_second,
          percent: payload.percent,
          etaSeconds: payload.eta_seconds,
          message: payload.message,
        });
      }
    );

    unlistenPhase = await listen<{
      asset_id: string;
      phase: string;
      step: number;
      total_steps: number;
      message: string;
      label?: string | null;
      state?: string | null;
      tier?: number | null;
      asset_count?: number | null;
    }>('offline:sync_phase', (event) => {
      const { asset_id, phase, step, total_steps, message, label, state, tier, asset_count } = event.payload;
      syncPhase = {
        ...syncPhase,
        [asset_id]: { phase, step, total_steps, message },
      };
      if (syncingAll || updatingAllOutdated) {
        bulkSyncMessage = message;
        if (asset_id !== '__bulk__' && phase !== 'skip') {
          bulkActiveAssetId = asset_id;
        }
      }
      pushResourceSyncEvent({
        type: 'phase',
        assetId: asset_id,
        label,
        phase,
        state,
        message,
        tier,
        assetCount: asset_count,
      });
    });
  });

  onDestroy(() => {
    if (referenceStatusTimer) clearTimeout(referenceStatusTimer);
    if (packUpdateTimer) clearTimeout(packUpdateTimer);
    if (autoTimer) clearTimeout(autoTimer);
    window.removeEventListener('online', handleReferenceNetworkOnline);
    document.removeEventListener('visibilitychange', handleReferenceVisibilityChange);
    unlistenProgress?.();
    unlistenImport?.();
    unlistenPhase?.();
    unlistenAssetState?.();
    unwatchInventoryFocus?.();
  });

  async function handleBrowseDir() {
    try {
      const selected = await selectDirectory();
      if (selected) {
        await setCustomDownloadDir(selected);
        customDir = selected;
        refreshStatusInBackground();
      }
    } catch (err) {
      console.error('Browse directory failed:', err);
    }
  }

  async function handleResetDir() {
    try {
      await setCustomDownloadDir(null);
      customDir = null;
      refreshStatusInBackground();
    } catch (err) {
      console.error('Reset directory failed:', err);
    }
  }

  async function handleSyncAsset(assetId: string, force: boolean, refreshAfter = true, automatic = false): Promise<boolean> {
    if (syncingAsset[assetId] || syncingAll) {
      // Never ignore a press silently: say what is already running (an automatic run just waits and retries later).
      if (!automatic) databaseNotice = 'A download is already running. Its progress is shown here.';
      return false;
    }
    // Asking for a database yourself undoes an earlier "delete it and do not bring it back".
    if (!automatic && removedAssets.has(assetId)) removedAssets = clearAssetsRemoved([assetId]);
    let failureMessage: string | null = null;
    let failureRetry: UpdateRetryTarget | null = null;
    let finalStatus: StatusRefreshResult = 'ready';
    syncingAsset = { ...syncingAsset, [assetId]: true };
    syncStartSeq[assetId] = referenceInventory.state.assets[assetId]?.seq ?? 0;
    databaseNotice = '';
    const ownsPlan = activityPlan === null;
    if (ownsPlan) beginPlan('download', [assetId]);
    clearAssetProgress(assetId);
    const { [assetId]: _e, ...restErrors } = syncErrors;
    syncErrors = restErrors;
    const { [assetId]: _m, ...restMessages } = syncMessages;
    syncMessages = restMessages;
    syncPhase = {
      ...syncPhase,
      [assetId]: {
        phase: 'prepare',
        step: 1,
        total_steps: 2,
        message: 'Step 1/2 · Starting…',
      },
    };
    setUpdateState('downloading', `Updating ${assetId}…`);

    try {
      const result = await syncSingleOfflineAsset(
        assetId,
        force,
        assetId === 'tier2_variant_locus' ? (selectedSample?.id ?? undefined) : undefined,
      );
      const stopped = (result.cancelled?.length ?? 0) > 0;
      if (stopped) stopRequests += 1;
      if (result.errors?.length) {
        syncErrors = { ...syncErrors, [assetId]: result.errors.join('\n') };
        failureMessage = `${assetId} failed validation or import. The previous local resource remains available.`;
        failureRetry = { kind: 'asset', assetId, force };
        setUpdateState('error', failureMessage, failureRetry);
      } else if (stopped) {
        setUpdateState('ready', 'Stopped. Partly saved files are kept and will resume.');
      } else {
        for (const syncedAssetId of result.assets_synced) {
          markAssetCurrent(syncedAssetId);
        }
        syncMessages = { ...syncMessages, [assetId]: result.messages.join('\n') };
        setUpdateState('validating', `Validating ${assetId}…`);
        await allowUpdateStatePaint();
        setUpdateState('installed', `${assetId} installed and indexed.`);
        await allowUpdateStatePaint();
        setUpdateState('reloading', 'Refreshing the selected profile report…');
        await onResourcesUpdated?.();
        lastSuccessfulUpdateAt = Date.now();
        setUpdateState('ready', 'Resource ready; report refreshed.');
        return true;
      }
    } catch (err) {
      syncErrors = { ...syncErrors, [assetId]: String(err) };
      failureMessage = `${assetId} update failed. The previous local resource remains available.`;
      failureRetry = { kind: 'asset', assetId, force };
      setUpdateState('error', failureMessage, failureRetry);
    } finally {
      // Clear busy state FIRST so other Download buttons unlock immediately.
      syncingAsset = { ...syncingAsset, [assetId]: false };
      clearAssetProgress(assetId);
      if (ownsPlan) endPlan();
      // Re-read the files on disk (local only). The slow remote check is not repeated after a single sync.
      if (refreshAfter) finalStatus = await refreshStatusInBackground();
      if (!failureMessage && finalStatus === 'error') {
        failureMessage = 'Update finished, but its final status could not be confirmed. Retry the status check.';
        failureRetry = { kind: 'status' };
        setUpdateState('error', failureMessage, failureRetry);
      }
      if (failureMessage && failureRetry) setUpdateState('error', failureMessage, failureRetry);
    }
    return false;
  }

  $effect(() => {
    onOfflineStatusChange?.(offlineStatus, offlineStatusFresh);
  });

  function findAsset(tierNum: number, assetId: string): OfflineAssetStatus | null {
    if (!offlineStatus) return null;
    const tier = offlineStatus.tiers.find((t: OfflineTierStatus) => t.tier === tierNum);
    if (!tier) return null;
    return tier.assets.find((a: OfflineAssetStatus) => a.asset_id === assetId) || null;
  }

  function findAssetById(assetId: string): OfflineAssetStatus | null {
    if (!offlineStatus) return null;
    for (const tier of offlineStatus.tiers) {
      const hit = tier.assets.find((a: OfflineAssetStatus) => a.asset_id === assetId);
      if (hit) return hit;
    }
    return null;
  }

  function companionNeedsUpdate(db: (typeof DB_DEFS)[number]): boolean {
    if (!('companions' in db)) return false;
    return db.companions.some((c) => hasFreshProvenOfflineUpdate(offlineStatusFresh, findAssetById(c.assetId)));
  }

  /** Show per-asset progress during single sync OR bulk Sync All / Update all. */
  function assetIsShowingProgress(assetId: string): boolean {
    if (syncingAsset[assetId]) return true;
    if (!syncingAll && !updatingAllOutdated) return false;
    if (downloadProgress[assetId] || importProgress[assetId]) return true;
    if (bulkActiveAssetId !== assetId) return false;
    const phase = syncPhase[assetId]?.phase;
    return phase === 'download' || phase === 'import' || phase === 'check';
  }

  function formatByteSize(n: number, approx = false): string {
    const prefix = approx ? '~' : '';
    const abs = Math.abs(n);
    if (abs >= 1024 * 1024 * 1024) return `${prefix}${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (abs >= 1024 * 1024) return `${prefix}${(n / (1024 * 1024)).toFixed(2)} MB`;
    if (abs >= 1024) return `${prefix}${(n / 1024).toFixed(2)} KB`;
    return `${prefix}${Math.round(n)} B`;
  }

  function formatRemoteSize(n: number): string {
    return formatByteSize(n, true);
  }

  function getAssetStatusLine(tierNum: number, assetId: string): string {
    const asset = findAsset(tierNum, assetId);
    if (!offlineStatus) return 'Checking…';
    if (!asset) return 'Unavailable';
    const phase = syncPhase[assetId];
    const imp = importProgress[assetId];
    if (imp && syncingAsset[assetId]) {
      const step = phase ? `Step ${phase.step}/${phase.total_steps} · ` : '';
      const pct = imp.percent != null && imp.percent >= 0 ? `${imp.percent}%` : 'indexing…';
      return `${step}${pct} · ${imp.message || 'Importing…'}`;
    }
    const prog = downloadProgress[assetId];
    if (prog && syncingAsset[assetId]) {
      const step = phase ? `Step ${phase.step}/${phase.total_steps} · ` : 'Step 1/2 · ';
      const pct = prog.percent >= 0 ? `${prog.percent}%` : formatByteSize(prog.bytesDone);
      const eta = prog.etaSeconds == null ? '' : ` · ${formatTransferEta(prog.etaSeconds)}`;
      return `${step}${pct}${eta}`;
    }
    if (syncingAsset[assetId]) {
      return phase?.message || 'Preparing sync…';
    }
    if (hasFreshProvenOfflineUpdate(offlineStatusFresh, asset)) {
      const remote = asset.remote_content_length
        ? formatRemoteSize(asset.remote_content_length)
        : asset.display_size;
      return `Update available${remote ? ` · ${remote}` : ''}`;
    }
    if (asset.local_present) {
      const sizeStr = formatByteSize(asset.local_bytes);
      if (asset.row_count > 0) {
        return `${asset.row_count.toLocaleString()} rows (${sizeStr})`;
      }
      if (asset.row_count === 0 && asset.local_bytes > 0) {
        return `Downloaded · not indexed yet (${sizeStr})`;
      }
      return `${sizeStr} on disk`;
    }
    if (isAssetReady({ ...asset, indexed: assetIndexedFlag(asset) })) {
      return `${asset.row_count.toLocaleString()} rows indexed (download file removed)`;
    }
    const remoteHint = asset.remote_content_length
      ? formatRemoteSize(asset.remote_content_length)
      : asset.display_size;
    return remoteHint ? `Not downloaded · ${remoteHint}` : 'Not downloaded';
  }

  function assetTooltip(db: (typeof DB_DEFS)[number]): string {
    const asset = findAsset(db.tierNum, db.assetId);
    const size = asset?.remote_content_length
      ? formatRemoteSize(asset.remote_content_length)
      : asset?.display_size || 'size unknown';
    const update = hasFreshProvenOfflineUpdate(offlineStatusFresh, asset) ? ' Update available on server.' : '';
    return `${db.blurb} Size: ${size}.${update}`;
  }

  /** Return the button label/variant for an asset.
   * Update = newer remote file proven (ETag/Last-Modified).
   * Re-sync = re-import local file into SQLite (no remote update).
   * Force checkbox alone does not relabel as Update.
   */
  function assetButtonState(tierNum: number, assetId: string): {
    label: string;
    variant: 'primary' | 'secondary' | 'warning';
    isForce: boolean;
  } {
    if (syncingAsset[assetId]) return { label: 'Syncing…', variant: 'secondary', isForce: false };
    const asset = findAsset(tierNum, assetId);
    if (!offlineStatus || !asset) return { label: 'Download', variant: 'primary', isForce: false };

    if (!asset.local_present) {
      return { label: '⬇ Download', variant: 'primary', isForce: false };
    }
    if (hasFreshProvenOfflineUpdate(offlineStatusFresh, asset)) {
      // Only show Update when the server has a newer identity (not merely force-checked).
      return { label: 'Update', variant: 'warning', isForce: true };
    }
    if (forceRedownload) {
      return { label: '⬇ Re-download', variant: 'warning', isForce: true };
    }
    return { label: '↺ Re-sync', variant: 'secondary', isForce: false };
  }

  const DB_DEFS = [
    {
      tierNum: 0, assetId: 'gwas_catalog', label: 'GWAS Catalog',
      blurb: 'Genome-wide association studies catalog. Links traits to SNPs.',
    },
    {
      tierNum: 1, assetId: 'clinvar_variant_summary', label: 'ClinVar',
      blurb: 'NCBI ClinVar variants plus condition-specific submitted classifications for broader local DNA discovery.',
      companions: [
        { assetId: 'clinvar_submission_summary', label: 'ClinVar condition-level submissions' },
      ],
    },
    {
      tierNum: 1, assetId: 'pharmgkb_clinical_variants', label: 'PharmGKB (+ ClinGen, MANE)',
      blurb: 'Primary: PharmGKB clinical variants. Also syncs PharmGKB genes, ClinGen gene validity, and MANE transcripts as companions (listed under this row).',
      companions: [
        { assetId: 'pharmgkb_genes', label: 'PharmGKB genes' },
        { assetId: 'clingen_gene_validity', label: 'ClinGen gene validity' },
        { assetId: 'mane_select_summary', label: 'MANE Select summary' },
      ],
    },
    {
      tierNum: 2, assetId: 'dbsnp_merged_json', label: 'dbSNP References',
      blurb: 'NCBI RefSNP merge + withdrawn map (old rsIDs → current). Not allele frequencies — those come from gnomAD. Large JSON → compact SQLite alias table is expected.',
      companions: [
        { assetId: 'dbsnp_withdrawn_json', label: 'dbSNP withdrawn rsIDs' },
      ],
    },
  ] as const;

  let pendingUpdates = $derived.by(() => offlineStatusFresh ? listOfflineUpdates(offlineStatus) : []);

  let liftoverUpdateAvailable = $derived(
    pendingUpdates.some((update) => update.asset_id === 'liftover_chain'),
  );

  let updatesAvailable = $derived.by(() => {
    // Derive from the named list so the badge cannot outlive an optimistic
    // completion while the authoritative post-sync probe is still running.
    return pendingUpdates.length;
  });

  let primaryUpdatesAvailable = $derived(
    pendingUpdates.filter((u) => u.primary).length
  );

  let updateBadgeTitle = $derived.by(() => formatUpdateSummary(pendingUpdates));

  let updatingAllOutdated = $state(false);

  /** `onlyIds` limits the run to those files (the Reference databases panel passes the model's update list). */
  async function handleUpdateAllOutdated(onlyIds?: readonly string[]) {
    if (updatingAllOutdated || syncingAll || Object.values(syncingAsset).some(Boolean)) return;
    const items = listOfflineUpdates(offlineStatusFresh ? offlineStatus : null)
      .filter((item) => !onlyIds || onlyIds.includes(item.asset_id));
    if (items.length === 0) return;
    updatingAllOutdated = true;
    databaseNotice = '';
    beginPlan('update', items.map((item) => item.asset_id));
    let failed = false;
    const stopsBefore = stopRequests;
    try {
      for (const item of items) {
        const done = await handleSyncAsset(item.asset_id, true, false);
        if (stopRequests !== stopsBefore) break;
        if (!done) failed = true;
      }
    } finally {
      updatingAllOutdated = false;
      endPlan();
      await refreshStatusInBackground();
      if (failed) setUpdateState('error', 'Some resource updates failed. Review the error details and retry.', { kind: 'outdated' });
    }
  }

  function handleRetryUpdate() {
    const retry = updateRetry;
    if (!retry || isCheckingStatus) return;
    if (retry.kind === 'status') void loadSettingsAndStatus();
    if (retry.kind === 'asset') void handleSyncAsset(retry.assetId, retry.force);
    if (retry.kind === 'missing') void handleSyncAllMissing();
    if (retry.kind === 'outdated') void handleUpdateAllOutdated();
  }
  /**
   * THE catalog model (nine files, one state each, one headline). Every number and phrase a person reads about
   * reference files comes from here; nothing in this component counts files itself. The 4-file "primary" list below
   * (`missingPrimaryIds`) only feeds Automatic upkeep and is never shown.
   */
  const catalog = $derived(referenceInventory.catalog);
  /** Names of the files that are not ready, for the screen-reader label of the attention pill. */
  const notReadyNames = $derived(catalog.catalogs.filter((entry) => !entry.ready).map((entry) => entry.technical));

  let importingAny = $derived(Object.values(syncingAsset).some(Boolean) || syncingAll);

  // ---- Automatic upkeep: download what is missing and update what is outdated, quietly, with backoff ----
  let modeNoticeVisible = $state(shouldShowModeNotice());
  let removedAssets = $state<Set<string>>(loadRemovedAssets());
  let autoRunning = $state(false);
  let autoFailures = $state(0);
  let autoRetryNotBefore = $state(0);
  let autoTick = $state(0);
  let autoTimer: ReturnType<typeof setTimeout> | null = null;
  const autoHandledAt: Record<string, number> = {};
  /** Counts Stop and Cancel presses, so a run of several files ends with the one that was stopped. */
  let stopRequests = 0;

  let missingPrimaryIds = $derived.by(() => {
    const ids: string[] = [];
    for (const id of PRIMARY_CATALOG_IDS) {
      const asset = findAssetById(id);
      if (asset && (!isAssetInstalled({ ...asset, indexed: assetIndexedFlag(asset) }) || asset.row_count === 0)) ids.push(id);
    }
    return ids;
  });

  /** Downloaded files still waiting for their import. Automatic upkeep finishes them without downloading again. */
  let pendingImportIds = $derived(
    (offlineStatus?.tiers ?? [])
      .flatMap((tier) => tier.assets)
      .filter((asset) => asset.import_pending && !syncErrors[asset.asset_id])
      .map((asset) => asset.asset_id),
  );

  /** One plain line saying what the automatic upkeep is doing or will do. */
  let autoNote = $derived(
    referenceUpdateNote({
      mode: referenceMode,
      running: autoRunning,
      failures: autoFailures,
      retryNotBefore: autoRetryNotBefore,
      now: Date.now(),
      updatesWaiting: pendingUpdates.filter((item) => item.asset_id !== 'liftover_chain').length,
    }),
  );

  function setUpdateMode(mode: ReferenceUpdateMode): void {
    referenceMode = mode;
    setReferenceUpdateMode(mode);
    modeNoticeVisible = false;
    autoFailures = 0;
    autoRetryNotBefore = 0;
    autoTick += 1;
    rescheduleReferenceStatusCheck();
  }

  function setCheckTiming(timing: ReferenceCheckTiming): void {
    referenceCheckTiming = timing;
    setReferenceCheckTiming(timing);
    rescheduleReferenceStatusCheck();
  }

  function dismissUpdateModeNotice(): void {
    dismissModeNotice();
    modeNoticeVisible = false;
  }

  async function runAutoMaintenance(download: string[], update: string[]): Promise<void> {
    autoRunning = true;
    beginPlan(download.length > 0 ? 'download' : 'update', [...download, ...update]);
    let failed = false;
    let anySucceeded = false;
    const stopsBefore = stopRequests;
    try {
      for (const id of [...download, ...update]) {
        autoHandledAt[id] = Date.now();
        // Only an update may replace an installed file; a missing one is fetched without force.
        const done = await handleSyncAsset(id, update.includes(id), false, true);
        if (stopRequests !== stopsBefore) {
          // The person stopped it: the rest must not start again on its own right away.
          for (const rest of [...download, ...update]) autoHandledAt[rest] = Date.now();
          break;
        }
        if (done) anySucceeded = true;
        else failed = true;
      }
    } finally {
      autoRunning = false;
      endPlan();
      await refreshStatusInBackground();
      if (anySucceeded) await onResourcesUpdated?.();
      autoFailures = failed ? autoFailures + 1 : 0;
      autoRetryNotBefore = failed ? Date.now() + autoRetryDelay(autoFailures) : 0;
      autoTick += 1;
    }
  }

  $effect(() => {
    void autoTick;
    const decision = decideAutoMaintenance({
      mode: referenceMode,
      runtimeAvailable,
      busy: autoRunning || isCheckingStatus || syncingAll || updatingAllOutdated || importingAny || sweepRunning,
      statusFresh: offlineStatusFresh,
      missing: [...missingPrimaryIds, ...pendingImportIds],
      outdated: pendingUpdates.filter((item) => item.asset_id !== 'liftover_chain').map((item) => item.asset_id),
      removedByUser: removedAssets,
      recentlyHandled: autoHandledAt,
      now: Date.now(),
      retryNotBefore: autoRetryNotBefore,
    });
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    if (decision.kind === 'wait') {
      autoTimer = setTimeout(() => (autoTick += 1), Math.max(1000, decision.untilMs - Date.now()));
    } else if (decision.kind === 'run') {
      const { download, update } = decision;
      untrack(() => void runAutoMaintenance(download, update));
    }
  });

  async function afterStorageChange(assetIds: string[]): Promise<void> {
    removedAssets = markAssetsRemoved(assetIds);
    await refreshStatusInBackground();
  }

  /** Stop active and queued downloads; partly saved files are kept and resume later. An import keeps running. */
  async function handleCancelDownloads() {
    stopRequests += 1;
    try {
      await cancelOfflineDownloads();
      databaseNotice = 'Stopping the downloads. Partly saved files are kept and will resume.';
    } catch (err) {
      console.error('Cancel downloads failed:', err);
      databaseNotice = `Could not stop the downloads. ${explainSyncError(err).message}`;
    }
  }

  async function handleCancelImport() {
    stopRequests += 1;
    try {
      await cancelOfflineImport();
    } catch (err) {
      console.error('Cancel import failed:', err);
    }
  }


  // ---- Sidebar "Reference databases" section: one row per database, derived from the state above -------------
  const assetsById = $derived(indexAssets(offlineStatus));

  function planQueued(assetId: string): boolean {
    if (!activityPlan || !(syncingAll || updatingAllOutdated || autoRunning)) return false;
    return activityPlan.assetIds.includes(assetId) && !planAssetSettled(assetId);
  }

  /** A terminal stage that belongs to the sync just pressed (newer than when it started), not to an older run. */
  function stageIsFromThisSync(assetId: string): boolean {
    const asset = referenceInventory.state.assets[assetId];
    return Boolean(asset && asset.seq > (syncStartSeq[assetId] ?? 0));
  }

  function liveFor(assetId: string, bulkError: ErrorText | null): AssetLive {
    const inventory = referenceInventory.state;
    const asset = assetsById[assetId];
    const stored = inventory.assets[assetId];
    const stage = effectiveStage(inventory, assetId);
    const imp = importProgress[assetId];
    const stageWorking = stage === 'checking' || stage === 'downloading' || stage === 'retrying' || stage === 'indexing';
    // Older backends send no stage: then the press and the progress events are the only signs, as before.
    const settled = stage === 'ready' || stage === 'failed' || stage === 'cancelled';
    const pressWaiting = assetIsShowingProgress(assetId) && !(settled && stageIsFromThisSync(assetId)) && stage !== 'queued' && stage !== 'downloaded';
    const syncing = stageWorking || pressWaiting;
    const raw = syncErrors[assetId];
    const cancelled = stage === 'cancelled' || (stage === 'failed' && stored?.errorKind === 'cancelled');
    const failed = stage === 'failed' && !cancelled;
    const stillMissing = asset ? !isAssetReady({ ...asset, indexed: assetIndexedFlag(asset) }) : false;
    const showError = !syncing && stage !== 'ready' && stage !== 'queued' && stage !== 'downloaded';
    let error: ErrorText | null = null;
    if (showError && !cancelled) {
      if (failed) error = explainSyncError(stored?.stageMessage || raw || '', stored?.errorKind);
      else if (raw) error = explainSyncError(raw);
      else if (stillMissing) error = bulkError;
    }
    return {
      syncing,
      queued: !syncing && (stage === 'queued' || stage === 'downloaded' || (stage === null && planQueued(assetId))),
      phase: syncPhase[assetId]?.phase ?? null,
      phaseMessage: syncPhase[assetId]?.message ?? null,
      stage: stage === 'checking' && syncing ? 'checking' : stage,
      cancelled: cancelled && !syncing,
      retry: stage === 'retrying' && stored
        ? { kind: stored.errorKind, attempt: stored.attempt, maxAttempts: stored.maxAttempts, secondsLeft: retryRemainingSeconds(stored, referenceInventory.now) }
        : null,
      etaShownSeconds: shownEtaSeconds(inventory, assetId),
      download: downloadProgress[assetId] ?? null,
      indexing: imp
        ? {
            percent: imp.percent,
            rowsProcessed: imp.rows_processed,
            rowsPerSecond: imp.rows_per_second,
            etaSeconds: imp.eta_seconds,
            message: imp.message,
          }
        : null,
      error,
    };
  }

  const assetLive = $derived.by(() => {
    const bulkRaw = syncErrors.__all__;
    const bulkError = bulkRaw && !syncingAll ? explainSyncError(bulkRaw) : null;
    const out: Record<string, AssetLive> = {};
    for (const db of REFERENCE_DATABASES) for (const id of db.assets) out[id] = liveFor(id, bulkError);
    return out;
  });

  let bulkBusy = $derived(syncingAll || updatingAllOutdated);
  /**
   * Why the row buttons are off, or null. A running remote update check is never a reason. The only wait is the first
   * read of the local files (well under a second). Single downloads may overlap; a bulk run or a removal may not.
   */
  const actionLock = $derived<ActionLock | null>(
    !runtimeAvailable ? 'no_runtime'
      : sweepRunning ? 'sweep'
      : !referenceInventory.seeded ? 'inventory'
      : bulkBusy || deletingDatabaseId !== null ? 'busy'
      : null,
  );
  /** Removing files needs every transfer and import to be idle, so it keeps the busy lock for real work. */
  const deleteLock = $derived<ActionLock | null>(actionLock ?? (importingAny || autoRunning || referenceInventory.busy ? 'busy' : null));

  const databaseRows = $derived<DatabaseRowView[]>(
    REFERENCE_DATABASES.map((def) => deriveDatabaseRow({
      def,
      assets: assetsById,
      live: assetLive,
      statusFresh: offlineStatusFresh,
      deleting: deletingDatabaseId === def.id,
      lock: actionLock,
      deleteLock,
      remoteChecking: isCheckingStatus || referenceInventory.state.remote.checking,
    })),
  );
  const finishingPhase = $derived<FinishingPhase>(
    updatePhase === 'validating' || updatePhase === 'installed' || updatePhase === 'reloading' ? updatePhase : null,
  );
  const referenceActivity = $derived<ReferenceActivity>(buildActivity({
    rows: databaseRows,
    parallel: summarizeParallel(referenceInventory.state, catalog),
    catalog,
    plan: planView,
    deleting: deletingDatabaseId ? (REFERENCE_DATABASES.find((db) => db.id === deletingDatabaseId)?.label ?? 'database') : null,
    finishing: finishingPhase,
  }));

  // Tell the report page what is really happening, whichever button started it.
  $effect(() => {
    onActivityChange?.(referenceActivity);
  });

  /** A database failed or needs another try. Missing or newer files are not failures: the card's action handles those. */
  const databaseNeedsAttention = $derived(databaseRows.some((row) => row.error !== null || row.state === 'needs_attention'));
  const updateCheckNeedsAttention = $derived(updatePhase === 'error' || updatePhase === 'attention' || dataChecksFailed);

  // The Databases page and the setup guide draw from the same facts as this sidebar.
  $effect(() => {
    onDatabasesChange?.({
      rows: databaseRows,
      catalog,
      checking: isCheckingStatus,
      lock: actionLock,
      mode: referenceMode,
      autoNote,
      notice: databaseNotice,
    });
  });

  /** The databases have their own page; Settings is the fallback when no page is wired up. */
  function showDatabases(): void {
    if (onShowDatabases) onShowDatabases();
    else openSettingsAt('data');
  }

  function runGuideAction(id: GuideActionId): void {
    if (id === 'download') handleSyncAllMissing();
    else if (id === 'index') indexDownloaded();
    else if (id === 'update') void handleUpdateAllOutdated(catalog.updateIds);
    else void loadSettingsAndStatus();
  }

  /** Index files that are already downloaded. Each one is synced on its own, which downloads nothing. */
  function indexDownloaded(): void {
    void runDatabaseAssets('download', [...referenceInventory.catalog.needsIndexIds], false);
  }

  async function runDatabaseAssets(kind: PlanKind, assetIds: string[], force: boolean): Promise<void> {
    if (assetIds.length === 0) return;
    if (bulkBusy || deletingDatabaseId !== null) {
      databaseNotice = 'Another download or removal is running. Try again when it finishes.';
      return;
    }
    // Another run (for example automatic upkeep) may own the list; then these files just run beside it.
    const ownsPlan = activityPlan === null;
    if (ownsPlan) beginPlan(kind, assetIds);
    let failed = false;
    const stopsBefore = stopRequests;
    try {
      for (const id of assetIds) {
        const done = await handleSyncAsset(id, force, false);
        if (stopRequests !== stopsBefore) break;
        if (!done) failed = true;
      }
    } finally {
      if (ownsPlan) endPlan();
      await refreshStatusInBackground();
      if (failed) {
        setUpdateState(
          'error',
          'Some downloads did not finish. Review the details and try again.',
          kind === 'update' ? { kind: 'outdated' } : { kind: 'missing' },
        );
      }
    }
  }

  function confirmDeleteDatabase(row: DatabaseRowView): void {
    const def = REFERENCE_DATABASES.find((db) => db.id === row.id);
    if (!def) return;
    const bytes = def.assets.reduce((sum, id) => sum + (assetsById[id]?.local_present ? assetsById[id]?.local_bytes ?? 0 : 0), 0);
    dialogStore.confirm(
      deleteConfirmation(row, bytes),
      () => runDeleteDatabase(def.id, def.assets, row.label),
      `Delete ${row.label}`,
    );
  }

  async function runDeleteDatabase(databaseId: string, assetIds: readonly string[], label: string): Promise<void> {
    if (deletingDatabaseId !== null) return;
    deletingDatabaseId = databaseId;
    databaseNotice = '';
    try {
      let freed = (await deleteOfflineDatabase(databaseId)).bytes_freed;
      for (const assetId of assetIds) {
        if (assetsById[assetId]?.local_present) freed += (await removeOfflineDownload(assetId)).bytes_freed;
      }
      databaseNotice = `Removed ${label} and freed ${formatTransferSize(freed)}. Your DNA profiles and reports were not touched.`;
      // An old failure must not stay attached to a database that was just removed on purpose.
      const { __all__: _bulk, ...keptErrors } = syncErrors;
      syncErrors = Object.fromEntries(Object.entries(keptErrors).filter(([id]) => !assetIds.includes(id)));
      await afterStorageChange([...assetIds]);
    } catch (err) {
      databaseNotice = `Could not remove ${label}. ${explainSyncError(err).message}`;
    } finally {
      deletingDatabaseId = null;
    }
  }

  function handleRowAction(rowId: string, actionId: RowAction['id']): void {
    const row = databaseRows.find((item) => item.id === rowId);
    const def = REFERENCE_DATABASES.find((item) => item.id === rowId);
    if (!row || !def) return;
    if (actionId === 'cancel') {
      void handleCancelDownloads();
    } else if (actionId === 'stop') {
      void handleCancelImport();
    } else if (actionId === 'delete') {
      confirmDeleteDatabase(row);
    } else if (actionId === 'update') {
      void runDatabaseAssets('update', row.assetsToUpdate, true);
    } else if (actionId === 'redownload') {
      void runDatabaseAssets('update', row.assetsToRedownload, true);
    } else if (row.assetsToFetch.length > 0) {
      void runDatabaseAssets('download', row.assetsToFetch, false);
    } else if (row.assetsToUpdate.length > 0) {
      void runDatabaseAssets('update', row.assetsToUpdate, true);
    } else {
      void runDatabaseAssets('download', [...def.assets], false);
    }
  }

  function toggleImportPanel(): void {
    importPanelChoice = !importPanelOpen;
  }

  let needsAttention = $derived(updatesAvailable > 0 || catalog.counts.missing > 0 || catalog.counts.needsIndex > 0);

  let collapsedStatusLabel = $derived.by(() => {
    if (isCheckingStatus || updatePhase === 'checking') return 'Checking…';
    if (updatePhase === 'attention' && updateRetry?.kind === 'status') return 'Remote check incomplete';
    if (updatePhase === 'error') return 'Update issue';
    if (offlineStatusFresh && updatesAvailable === 0 && !catalog.unknown && catalog.counts.missing === 0 && catalog.counts.needsIndex === 0) return 'Current';
    return '';
  });

  // Only block the same asset or bulk sync — allow parallel downloads of other DBs.
  // The add-profile form stays folded once there is a profile (so the databases are on the first screen),
  // but opens by itself while an import runs or fails, or once a file has been picked from the menu.
  // With no profile yet, the setup guide in the main window holds the form instead.
  let importPanelOpen = $derived(
    isImporting || isImportPreparing || importError !== '' || (importPanelChoice ?? filePath !== ''),
  );
  let settingsOpen = $state(false);
  let settingsSection = $state<SettingsSection>('general');
  function openSettingsAt(section: SettingsSection) {
    settingsSection = section;
    settingsOpen = true;
  }
  const dataSectionOpen = $derived(settingsOpen && settingsSection === 'data');
  $effect(() => {
    if (dataSectionOpen) untrack(() => void refreshReferenceDetails());
  });
  // Surface blockers that affect report quality (assembly, missing or outdated catalogs)
  // on the footer button so the sidebar stays quiet while Settings holds the details.
  let settingsNeedsAttention = $derived(
    !isChainDownloaded || liftoverUpdateAvailable || needsAttention,
  );
  /** Coarse resource status for the footer button (also read by the agent UI bridge). */
  let resourceStatusCategory = $derived.by(() => {
    if (collapsedStatusLabel === 'Current') return 'current';
    if (collapsedStatusLabel === 'Update issue') return 'error';
    if (collapsedStatusLabel === 'Remote check incomplete' || needsAttention) return 'attention';
    return 'checking';
  });
</script>

{#snippet liftoverSetting()}
  <div class="chain-status-card card liftover-status-card" class:liftover-needs-action={!isChainDownloaded || liftoverUpdateAvailable}>
    <div class="liftover-status-copy">
      <strong>Liftover assembly</strong>
      {#if isChainDownloaded}
        <span class="badge success">GRCh38 Active</span>
      {:else}
        <span class="badge warning">GRCh37 Only</span>
      {/if}
    </div>
    <div class="liftover-status-actions">
      <Tooltip
        label="Liftover assembly"
        description="The chain maps imported GRCh37 coordinates to GRCh38 for report context; it does not change your genotype calls."
      >
        <span class="info-icon" aria-label="Explain liftover assembly">ⓘ</span>
      </Tooltip>
      {#if !isChainDownloaded}
        <button type="button" class="btn btn-primary btn-sm" onclick={onDownloadChain} disabled={isDownloadingChain || sweepRunning || !runtimeAvailable}>
          {isDownloadingChain ? 'Downloading…' : 'Download chain'}
        </button>
      {/if}
      {#if liftoverUpdateAvailable}
        <Tooltip
          label="Liftover update"
          description="A newer UCSC GRCh37→GRCh38 chain is available. The current local chain remains available until the update finishes."
        >
          <span class="badge warning">Update available</span>
        </Tooltip>
        <button
          type="button"
          class="btn btn-warning btn-sm"
          disabled={!!syncingAsset['liftover_chain'] || bulkBusy || sweepRunning || updatingAllOutdated || !runtimeAvailable}
          onclick={() => handleSyncAsset('liftover_chain', true)}
        >
          {syncingAsset['liftover_chain'] ? 'Updating…' : 'Update chain'}
        </button>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet referenceDataSetting()}
  <div class="data-updates-card">
    <div class="data-updates-heading">
      <span class="data-updates-subtitle">Local copies of public research databases. Your DNA never leaves this computer; downloads only start when you ask.</span>
      {#if collapsedStatusLabel}
        <span
          class="resource-status-pill"
          class:resource-status-current={collapsedStatusLabel === 'Current'}
          class:resource-status-incomplete={collapsedStatusLabel === 'Remote check incomplete'}
          class:resource-status-error={collapsedStatusLabel === 'Update issue'}
          aria-label={`Reference data status: ${collapsedStatusLabel}`}
          aria-live="polite"
        >{collapsedStatusLabel}</span>
      {/if}
      {#if !catalog.unknown && (catalog.counts.missing > 0 || catalog.counts.needsIndex > 0)}
        <span
          class="missing-pill"
          aria-label="{catalog.headline}. Not ready: {notReadyNames.join(', ')}"
        >{catalog.headline}</span>
      {/if}
      {#if updatesAvailable > 0}
        <span
          class="update-pill"
          aria-label={updateBadgeTitle || `${updatesAvailable} newer remote version(s) available`}
        >
          {updatesAvailable} newer
          {#if pendingUpdates.length === 1}
            · {pendingUpdates[0].label}
          {/if}
        </span>
      {/if}
    </div>

  <div id="data-updates-panel" class="data-updates-body">

    {#if updatePhase !== 'idle'}
      <div class="resource-update-state" class:resource-update-state-attention={updatePhase === 'attention'} class:resource-update-state-error={updatePhase === 'error'} class:resource-update-state-ready={updatePhase === 'ready' || updatePhase === 'installed'} role="status" aria-live="polite">
        <div class="resource-update-state-heading">
          <span class="resource-update-state-dot" aria-hidden="true"></span>
          <strong>{updatePhase === 'attention' && updateRetry?.kind === 'status' ? 'Remote check incomplete' : updatePhaseLabel(updatePhase)}</strong>
        </div>
        {#if updateMessage}
          <div class="resource-update-state-message">{updateMessage}</div>
        {/if}
        {#if offlineStatus}
          <div class="resource-local-summary">
            <div><strong>Local catalogs:</strong> {catalog.summary}.</div>
            <div>Imported DNA profiles and remote freshness are checked separately.</div>
          </div>
        {/if}
        {#if (updatePhase === 'attention' || updatePhase === 'error') && updateRetry}
          <button
            type="button"
            class="btn btn-secondary btn-xs resource-update-retry"
            disabled={isCheckingStatus || syncingAll || updatingAllOutdated || Object.values(syncingAsset).some(Boolean)}
            onclick={handleRetryUpdate}
          >
            {isCheckingStatus ? 'Retrying…' : 'Retry'}
          </button>
        {/if}
        {#if lastSuccessfulUpdateAt}
          <div class="resource-update-state-time">Last successful update: {new Date(lastSuccessfulUpdateAt).toLocaleString()}</div>
        {/if}
      </div>
    {/if}

    {#if importingAny}
      <div class="db-attention-banner" role="status">Import in progress. Catalogs are processed in order while the database is busy.</div>
    {/if}

    {#if modeNoticeVisible}
      <div class="data-mode-notice" role="status">
        <span>Reference data now updates only when you choose. You can switch on automatic updates here.</span>
        <button type="button" class="btn btn-secondary btn-xs" onclick={dismissUpdateModeNotice}>Dismiss</button>
      </div>
    {/if}

    <fieldset class="data-mode-group" data-auto-toggle>
      <legend>How should reference data update?</legend>
      <label class="data-mode-option">
        <input type="radio" name="reference-update-mode" value="manual" checked={referenceMode === 'manual'} onchange={() => setUpdateMode('manual')} />
        <span><strong>Manual</strong><small>Nothing downloads until you press a button.</small></span>
      </label>
      <label class="data-mode-option">
        <input type="radio" name="reference-update-mode" value="notify" checked={referenceMode === 'notify'} onchange={() => setUpdateMode('notify')} />
        <span><strong>Tell me when updates are ready</strong><small>We show a message. You choose when to download.</small></span>
      </label>
      <label class="data-mode-option">
        <input type="radio" name="reference-update-mode" value="auto" checked={referenceMode === 'auto'} onchange={() => setUpdateMode('auto')} />
        <span><strong>Update automatically</strong><small>Missing and newer databases download in the background.</small></span>
      </label>
      <p class="data-mode-note" role="status" aria-live="polite">{autoNote}</p>
    </fieldset>

    <fieldset class="data-mode-group">
      <legend>When should the app look for updates?</legend>
      <label class="data-mode-option">
        <input type="radio" name="reference-check-timing" value="launch" checked={referenceCheckTiming === 'launch'} onchange={() => setCheckTiming('launch')} />
        <span><strong>When the app opens</strong><small>At most once a day. It only asks the sources what is newest. Manual mode never does this.</small></span>
      </label>
      <label class="data-mode-option">
        <input type="radio" name="reference-check-timing" value="manual" checked={referenceCheckTiming === 'manual'} onchange={() => setCheckTiming('manual')} />
        <span><strong>Only when I press Check for updates</strong><small>The app never looks on its own.</small></span>
      </label>
    </fieldset>

    <div class="data-actions">
      <button
        type="button"
        class="btn btn-sm"
        class:btn-primary={catalog.counts.missing > 0 || catalog.counts.needsIndex > 0}
        class:btn-secondary={catalog.counts.missing === 0 && catalog.counts.needsIndex === 0}
        onclick={() => (catalog.counts.missing === 0 && catalog.counts.needsIndex > 0 ? indexDownloaded() : handleSyncAllMissing())}
        disabled={bulkBusy || Object.values(syncingAsset).some(Boolean) || !offlineStatus || sweepRunning || !runtimeAvailable || (catalog.counts.missing === 0 && catalog.counts.needsIndex === 0 && !forceRedownload)}
      >
        {syncingAll ? 'Syncing…' : catalog.unknown ? 'Checking…' : catalog.counts.missing > 0 ? `Download ${catalog.counts.missing} missing` : catalog.counts.needsIndex > 0 ? `Index ${catalog.counts.needsIndex} downloaded` : 'Nothing missing'}
      </button>
      {#if pendingUpdates.length > 0}
        <button
          type="button"
          class="btn btn-primary btn-sm"
          disabled={bulkBusy || updatingAllOutdated || Object.values(syncingAsset).some(Boolean) || sweepRunning || !runtimeAvailable}
          onclick={() => void handleUpdateAllOutdated()}
        >
          {updatingAllOutdated ? 'Updating all…' : `Update all ${pendingUpdates.length} outdated`}
        </button>
      {/if}
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        disabled={isCheckingStatus || syncingAll || updatingAllOutdated || Object.values(syncingAsset).some(Boolean)}
        onclick={() => void loadSettingsAndStatus()}
      >
        {isCheckingStatus ? 'Checking…' : 'Check for updates'}
      </button>
      {#if importingAny}
        <button type="button" class="btn btn-secondary btn-sm" onclick={handleCancelImport}>Cancel import</button>
      {/if}
    </div>
    {#if pendingUpdates.length > 0}
      <p class="data-actions-note">Updating downloads the newer file and re-imports it. Re-sync re-imports the file you already have.</p>
    {/if}

    {#if syncingAll}
      <div class="bulk-sync-panel">
        <CalmProgress message={bulkSyncMessage || 'Sync All Missing · working…'} accent="var(--status-success-text)" />
        {#if bulkActiveAssetId && downloadProgress[bulkActiveAssetId]}
          {@const prog = downloadProgress[bulkActiveAssetId]}
          <DownloadProgressDetails progress={prog} compact label="Bulk download" />
        {:else if bulkActiveAssetId && importProgress[bulkActiveAssetId]}
          {@const imp = importProgress[bulkActiveAssetId]}
          <ProgressTrack percent={imp.percent ?? -1} variant="indexing" spaced label="Bulk indexing progress" />
          <div class="bulk-sync-meta bulk-sync-meta-indexing">
            <span>{imp.percent != null && imp.percent >= 0 ? `${imp.percent}%` : 'indexing…'}</span>
            {#if imp.eta_seconds != null}
              <span>{imp.eta_seconds}s remaining</span>
            {/if}
          </div>
        {:else if bulkActiveAssetId && syncPhase[bulkActiveAssetId]?.phase === 'download'}
          <ProgressTrack variant="preparing" spaced label="Preparing bulk download" />
          <div class="progress-preparing">Connecting to source · checking saved partial data…</div>
        {/if}
      </div>
    {/if}

    {#if syncMessages.__all__ && !syncingAll}
      <div class="bulk-sync-summary">{syncMessages.__all__}</div>
    {/if}

    {#if syncErrors.__all__}
      <div class="sync-error-block">
        <strong>Sync errors:</strong>
        <pre class="sidebar-error-detail">{syncErrors.__all__}</pre>
      </div>
    {/if}

    <!-- Individual Databases list -->
    <div class="db-list">
      {#each DB_DEFS as db (db.assetId)}
        {@const btnState = assetButtonState(db.tierNum, db.assetId)}
        {@const prog = downloadProgress[db.assetId]}
        {@const phase = syncPhase[db.assetId]}
        {@const isActive = assetIsShowingProgress(db.assetId)}
        <div class="db-item-wrap">
          <div class="db-item">
            <div class="db-item-meta">
              <span class="db-item-title">
                <strong>{db.label}</strong>
                {#if hasFreshProvenOfflineUpdate(offlineStatusFresh, findAsset(db.tierNum, db.assetId)) || companionNeedsUpdate(db)}
                  <Tooltip label="Update available" description="A newer file is available on the server for this catalog or one of its supporting files.">
                    <span class="update-pill">update</span>
                  </Tooltip>
                {/if}
                <Tooltip label={db.label} description={assetTooltip(db)}>
                  <span class="info-icon">ⓘ</span>
                </Tooltip>
              </span>
              <span class="db-item-status">
                {getAssetStatusLine(db.tierNum, db.assetId)}
              </span>
            </div>
            <button
              type="button"
              class="btn btn-xs db-action-button"
              aria-label={`${btnState.label} ${db.label}`}
              class:btn-primary={btnState.variant === 'primary'}
              class:btn-secondary={btnState.variant === 'secondary'}
              class:btn-warning={btnState.variant === 'warning'}
              onclick={() => handleSyncAsset(db.assetId, btnState.isForce || forceRedownload)}
              disabled={!!syncingAsset[db.assetId] || bulkBusy || isCheckingStatus || !offlineStatus || sweepRunning || !runtimeAvailable}
            >
              {btnState.label}
            </button>
          </div>

          <!-- Per-asset progress bar (shown while downloading or importing) -->
          {#if isActive}
            {#if prog && !importProgress[db.assetId]}
              <DownloadProgressDetails progress={prog} label={`${db.label} download`} />
            {:else if importProgress[db.assetId]}
              {@const imp = importProgress[db.assetId]}
              <ProgressTrack percent={imp.percent ?? -1} variant="indexing" label={`${db.label} indexing progress`} />
              <div class="progress-meta progress-meta-indexing">
                <span>{imp.percent != null && imp.percent >= 0 ? imp.percent + '%' : 'indexing…'}</span>
                {#if imp.eta_seconds !== undefined && imp.eta_seconds !== null}
                  <span>{imp.eta_seconds}s remaining</span>
                {/if}
              </div>
              <div class="import-status-line">
                <span class="import-dot"></span>
                <span>{imp.message}</span>
              </div>
            {:else if phase?.phase === 'download'}
              <ProgressTrack variant="preparing" label={`${db.label} download connection`} />
              <div class="progress-preparing">Connecting to source · checking whether a saved download can resume…</div>
            {:else}
              <ProgressTrack variant="preparing" label={`${db.label} import preparation`} />
              <div class="progress-preparing">
                Preparing import (no download needed)…
              </div>
            {/if}
          {/if}

          {#if 'companions' in db}
            <ul class="db-companions">
              {#each db.companions as c (c.assetId)}
                {@const companion = findAssetById(c.assetId)}
                {@const cBusy = assetIsShowingProgress(c.assetId)}
                <li class="db-companion">
                  <div class="db-companion-meta">
                    <span class="db-companion-label">
                      {c.label}
                      {#if hasFreshProvenOfflineUpdate(offlineStatusFresh, companion)}
                        <Tooltip label="Update available" description="A newer supporting file is available on the server.">
                          <span class="update-pill">update</span>
                        </Tooltip>
                      {/if}
                    </span>
                    <span class="db-companion-status">
                      {#if !companion}
                        Checking…
                      {:else if cBusy}
                        {syncPhase[c.assetId]?.message || importProgress[c.assetId]?.message || 'Updating…'}
                      {:else if hasFreshProvenOfflineUpdate(offlineStatusFresh, companion)}
                        Update available · {companion.display_size || companion.message}
                      {:else if companion.row_count > 0}
                        {companion.row_count.toLocaleString()} rows
                      {:else if companion.local_present}
                        On disk · not indexed
                      {:else}
                        Not downloaded
                      {/if}
                    </span>
                  </div>
                  <button
                    type="button"
                    class="btn btn-xs"
                    aria-label={`${hasFreshProvenOfflineUpdate(offlineStatusFresh, companion) || forceRedownload ? 'Update' : !companion?.local_present ? 'Download' : 'Re-sync'} ${c.label}`}
                    class:btn-warning={hasFreshProvenOfflineUpdate(offlineStatusFresh, companion) || forceRedownload}
                    class:btn-secondary={!hasFreshProvenOfflineUpdate(offlineStatusFresh, companion) && !forceRedownload}
                    disabled={cBusy || bulkBusy || isCheckingStatus || !offlineStatus || sweepRunning || updatingAllOutdated || !runtimeAvailable}
                    onclick={() => handleSyncAsset(c.assetId, forceRedownload || hasFreshProvenOfflineUpdate(offlineStatusFresh, companion))}
                  >
                    {#if cBusy}
                      …
                    {:else if !companion?.local_present}
                      Download
                    {:else if hasFreshProvenOfflineUpdate(offlineStatusFresh, companion) || forceRedownload}
                      Update
                    {:else}
                      Re-sync
                    {/if}
                  </button>
                </li>
                {#if cBusy && (downloadProgress[c.assetId] || importProgress[c.assetId])}
                  <li class="db-companion-progress">
                    {#if downloadProgress[c.assetId] && !importProgress[c.assetId]}
                      {@const cprog = downloadProgress[c.assetId]}
                      <ProgressTrack percent={cprog.percent} label={`${c.label} download progress`} />
                    {:else if importProgress[c.assetId]}
                      {@const cimp = importProgress[c.assetId]}
                      <ProgressTrack percent={cimp.percent ?? -1} variant="indexing" label={`${c.label} indexing progress`} />
                    {/if}
                  </li>
                {/if}
              {/each}
            </ul>
          {/if}

          <!-- Per-asset error display -->
          {#if syncErrors[db.assetId]}
            <div class="sync-error-block asset-feedback">
              <strong>Error:</strong>
              <span>{syncErrors[db.assetId]}</span>
            </div>
          {/if}

          <!-- Per-asset success message -->
          {#if syncMessages[db.assetId] && !isActive}
            <div class="sync-ok-block asset-feedback">
              <span>{syncMessages[db.assetId].split('\n')[0]}</span>
            </div>
          {/if}
        </div>
      {/each}
    </div>

    <details class="data-advanced">
      <summary>Download location and options</summary>
      <!-- Custom Directory Row -->
      <div class="dir-setting">
        <span class="setting-label">Download Location</span>
        <div class="setting-row">
          <input
            type="text"
            placeholder="Default App Directory"
            value={customDir || ''}
            readonly
            aria-label="Download location"
            class="download-location-input"
          />
          <button
            type="button"
            class="btn btn-secondary btn-sm compact-sidebar-button"
            onclick={handleBrowseDir}
          >
            Browse
          </button>
        </div>
        {#if customDir}
          <button
            type="button"
            onclick={handleResetDir}
            class="reset-dir-btn"
          >
            Reset to Default
          </button>
        {/if}
      </div>

      <!-- Force re-download checkbox -->
      <label class="force-redownload-label">
        <input type="checkbox" bind:checked={forceRedownload} />
        Force re-download existing files
      </label>


    </details>

    <ReferenceStoragePanel status={offlineStatus} busy={importingAny || autoRunning} onChanged={afterStorageChange} />

    {#if referenceDetails}
      <div class="ref-status-details">
        <div class="ref-status-heading">
          Catalog readiness
        </div>

        <div class="status-group">
          <div class="status-group-title">ClinVar</div>
          <div class="status-group-grid">
            <span>Status:</span>
            <strong class:status-ready={(referenceDetails.clinvar_indexed_rows ?? 0) > 0} class:status-pending={referenceDetails.clinvar_indexed_rows === 0 && referenceDetails.clinvar_raw_found === true} class:status-missing={referenceDetails.clinvar_indexed_rows === 0 && referenceDetails.clinvar_raw_found === false}>
              {#if referenceDetails.clinvar_indexed_rows === null || (referenceDetails.clinvar_indexed_rows === 0 && referenceDetails.clinvar_raw_found === null)}
                Checking…
              {:else if referenceDetails.clinvar_indexed_rows > 0}
                Ready · {referenceDetails.clinvar_indexed_rows.toLocaleString()} rows
              {:else if referenceDetails.clinvar_raw_found}
                Downloaded · not indexed
              {:else}
                Not downloaded
              {/if}
            </strong>
            {#if report}
              <span>Hits in current report:</span>
              <strong class:status-hit-active={(referenceDetails.clinvar_rsid_hits ?? 0) > 0} class:status-hit-empty={referenceDetails.clinvar_rsid_hits === 0}>
                {referenceDetails.clinvar_rsid_hits?.toLocaleString() ?? '—'}
              </strong>
            {/if}
            {#if referenceDetails.clinvar_last_indexed}
              <span>Last indexed:</span>
              <strong>{new Date(referenceDetails.clinvar_last_indexed * 1000).toLocaleDateString()}</strong>
            {/if}
          </div>
          {#if referenceDetails.clinvar_raw_found && referenceDetails.clinvar_indexed_rows === 0}
            <div class="status-warn">Raw ClinVar file is on disk but SQLite has 0 rows — use Re-sync to import (Update only if a newer remote file exists).</div>
          {/if}
        </div>

        <div class="status-group status-group-spaced">
          <div class="status-group-title">dbSNP (rsID merge map)</div>
          <div class="status-group-grid">
            <span>Status:</span>
            <strong class:status-ready={(referenceDetails.dbsnp_merge_mappings_indexed ?? 0) > 0} class:status-pending={referenceDetails.dbsnp_merge_mappings_indexed === 0 && referenceDetails.dbsnp_merged_raw_found === true} class:status-missing={referenceDetails.dbsnp_merge_mappings_indexed === 0 && referenceDetails.dbsnp_merged_raw_found === false}>
              {#if referenceDetails.dbsnp_merge_mappings_indexed === null || (referenceDetails.dbsnp_merge_mappings_indexed === 0 && referenceDetails.dbsnp_merged_raw_found === null)}
                Checking…
              {:else if referenceDetails.dbsnp_merge_mappings_indexed > 0}
                Ready · {referenceDetails.dbsnp_merge_mappings_indexed.toLocaleString()} mappings
              {:else if referenceDetails.dbsnp_merged_raw_found}
                Downloaded · not indexed
              {:else}
                Not downloaded
              {/if}
            </strong>
            {#if report}
              <span>rsIDs remapped in report:</span>
              <strong class:status-hit-active={(referenceDetails.dbsnp_rsids_normalized ?? 0) > 0} class:status-hit-empty={referenceDetails.dbsnp_rsids_normalized === 0}>
                {referenceDetails.dbsnp_rsids_normalized?.toLocaleString() ?? '—'}
              </strong>
            {/if}
          </div>
          {#if referenceDetails.dbsnp_merged_raw_found && referenceDetails.dbsnp_merge_mappings_indexed === 0}
            <div class="status-warn">Archive on disk but 0 merge mappings indexed — import still needed (large job).</div>
          {/if}
          <div class="status-note">Offline dbSNP here is the NCBI <em>refsnp-merged</em> + withdrawn catalog (rsID merge map + dates/citations). Alleles, placements, and AF live in the huge per-chromosome <em>refsnp-chr*.json</em> files — we do not ingest those yet. Report AF chips use the local gnomAD cache when present (not this merge DB).</div>
        </div>

        <div class="status-group status-group-more-spaced">
          <div class="status-group-title">gnomAD allele frequencies</div>
          <div class="status-group-grid">
            <span>Status:</span>
            <strong class:status-ready={gnomadReadiness?.ready === true && gnomadReadiness.frequency_cache_ready} class:status-pending={gnomadReadiness?.ready === true && !gnomadReadiness.frequency_cache_ready} class:status-missing={gnomadReadiness?.ready !== true && (gnomadReadiness?.indexes_cached ?? 0) === 0}>
              {#if gnomadReadiness?.ready && gnomadReadiness.frequency_cache_ready}
                Ready · gnomAD {gnomadReadiness.release} · {gnomadReadiness.frequency_cache_rows.toLocaleString()} frequency rows
              {:else if gnomadReadiness?.ready}
                Indexes ready · gnomAD {gnomadReadiness.release} · frequency cache needs refresh
              {:else if gnomadReadiness}
                {gnomadReadiness.indexes_cached}/{gnomadReadiness.indexes_expected} indexes · {gnomadReadiness.summary}
              {:else}
                Checking…
              {/if}
            </strong>
          </div>
          <div class="status-note">Indexes and allele-frequency rows are reported separately. {gnomadReadiness?.frequency_cache_summary || ''} Remote gnomAD follows the newest compatible public release when available; local/pinned sources stay unchanged.</div>
          {#if gnomadReadiness?.ready && selectedSample && reportRsids.length > 0}
            <button
              type="button"
              class="btn btn-secondary btn-sm download-gnomad-button"
              disabled={gnomadBusy || sweepRunning || !runtimeAvailable}
              onclick={handleRefreshGnomadFrequencyCache}
            >
              {gnomadBusy ? 'Refreshing frequencies…' : 'Refresh report frequencies'}
            </button>
          {/if}
          {#if gnomadReadiness && !gnomadReadiness.ready}
            <button
              type="button"
              class="btn btn-secondary btn-sm download-gnomad-button"
              disabled={gnomadBusy || sweepRunning || !runtimeAvailable}
              onclick={handleDownloadGnomadIndexes}
            >
              {gnomadBusy ? 'Downloading…' : 'Download gnomAD indexes'}
            </button>
          {/if}
          {#if gnomadHint}
            <div class="status-note">{gnomadHint}</div>
          {/if}
        </div>
      </div>
    {/if}

  </div>

  </div>
{/snippet}

<SettingsDialog
  bind:open={settingsOpen}
  bind:section={settingsSection}
  {runtimeAvailable}
  {samples}
  version={$appUpdateState.currentVersion || ''}
  liftover={liftoverSetting}
  referenceData={referenceDataSetting}
  {onOpenConnections}
/>

<aside id="data-sidebar" class="sidebar" aria-label="Profile and data controls">
  <div class="sidebar-scroll">
  <div class="brand">
    <img src="/logo.png" alt="Genomics Caddy Logo" class="brand-logo" />
    <h2>Genomics Caddy</h2>
  </div>

  <div class="sidebar-profile-workspace" aria-label="Genome profiles">
    {#if runtimeAvailable}
      {#if samples.length > 0}
      <SampleList
        {samples}
        {profileSexOverrides}
        {selectedSample}
        disabled={sweepRunning}
        disabledReason="Profile actions pause while a research sweep is running."
        selectionDisabled={!isChainDownloaded}
        selectionDisabledReason="Install the required coordinate map before viewing this profile."
        {onSelectSample}
        {onOpenSexEditor}
        {onDeleteSample}
      />

      <div class="sidebar-add-profile">
        <button
          type="button"
          class="sidebar-add-profile-toggle"
          aria-expanded={importPanelOpen}
          aria-controls="sidebar-import-panel"
          onclick={toggleImportPanel}
        >
          <span class="sidebar-add-profile-caret" aria-hidden="true">{importPanelOpen ? '−' : '+'}</span>
          Add a DNA profile
        </button>
        {#if importPanelOpen}
          <div id="sidebar-import-panel">
            <GenomeImportPanel
              bind:filePath
              bind:sampleNameInput
              {isImportPreparing}
              {isImporting}
              {progressPercent}
              {progressStatus}
              {importError}
              {importSuccess}
              disabled={sweepRunning}
              {isChainDownloaded}
              {isDownloadingChain}
              {onBrowseFile}
              {onImportGenome}
              {onDownloadChain}
            />
          </div>
        {/if}
      </div>
      {:else}
        <p class="sidebar-first-profile">No profile yet. Follow the steps in the main window to add one.</p>
      {/if}
    {:else}
      <div class="runtime-preview-note card" role="note">
        <h3>Desktop app needed</h3>
        <p>Import DNA and manage saved profiles in the desktop app.</p>
      </div>
    {/if}
  </div>

  {#if runtimeAvailable}
    <ReferenceDatabasesPanel
      {catalog}
      activity={referenceActivity}
      checking={isCheckingStatus}
      lock={actionLock}
      notice={databaseNotice}
      attention={databaseNeedsAttention}
      checkIssue={updateCheckNeedsAttention}
      onIndexDownloaded={indexDownloaded}
      onDownloadMissing={handleSyncAllMissing}
      onUpdateAll={() => void handleUpdateAllOutdated(catalog.updateIds)}
      onOpen={showDatabases}
    >
      <DataStatusCard
        bind:needsRetry={dataChecksFailed}
        databaseStatus={offlineStatus}
        databasesChecking={isCheckingStatus}
        databaseError={offlineCheckError}
        missingCount={catalog.counts.missing}
        needsIndexCount={catalog.counts.needsIndex}
        catalogHeadline={catalog.headline}
        assemblyKnown={true}
        assemblyPresent={isChainDownloaded}
        assemblyUpdateAvailable={liftoverUpdateAvailable}
        assemblyDownloading={isDownloadingChain}
        onCheckDatabases={loadSettingsAndStatus}
        onOpenSettings={openSettingsAt}
        autoMaintain={referenceMode === 'auto'}
      />
    </ReferenceDatabasesPanel>
  {/if}

  </div>

  <div class="sidebar-footer no-print" role="toolbar" aria-label="Settings and version">
    <button
      type="button"
      class="btn btn-secondary btn-sm sidebar-settings-button"
      aria-haspopup="dialog"
      data-resource-status={resourceStatusCategory}
      data-resource-update-phase={updatePhase}
      aria-label={settingsNeedsAttention ? 'Open settings — genome assembly or reference data needs attention' : 'Open settings'}
      onclick={() => (settingsOpen = true)}
    >
      <span aria-hidden="true">⚙</span>
      <span>Settings</span>
      {#if settingsNeedsAttention}<span class="sidebar-settings-dot" aria-hidden="true"></span>{/if}
    </button>
    <div class="sidebar-footer-meta" aria-label="Application version">
      <span class="sidebar-app-version">{$appUpdateState.currentVersion || 'Preview build'}</span>
    </div>
  </div>

</aside>
