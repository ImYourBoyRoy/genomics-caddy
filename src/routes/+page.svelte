<!-- ./src/routes/+page.svelte -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { listen } from "@tauri-apps/api/event";
  import { isTauri } from "@tauri-apps/api/core";

  // API wrappers
  import {
    selectFile,
    checkChainStatus,
    downloadChain as apiDownloadChain,
    closeDuringImport,
    discardGenomeCheck,
    getResearchJobStatus,
    getOllamaToken,
    logJsError,
  } from "#lib/api/tauri.js";
  import type { ChatMessage } from "#lib/types/agent.js";
  import type { ResearchJob } from "#lib/types/research.js";
  import {
    startResearchEventListeners,
    stopResearchEventListeners,
  } from "#lib/research/researchEvents.js";
  import {
    jobRefs,
    researchEventContext,
    applyLiveFieldsFromJob,
  } from "#lib/research/liveProgress.svelte.js";

  // Svelte 5 components
  import AppShell from "#lib/components/layout/AppShell.svelte";
  import NavRail from "#lib/components/layout/NavRail.svelte";
  import { PROFILE_FREE_TABS, groupForTab, type NavGroup } from "#lib/components/layout/navGroups.js";
  import GenomeImportPanel from "#lib/components/import/GenomeImportPanel.svelte";
  import type { DatabasesView, GuideActionId } from "#lib/components/databases/databasesGuide.js";
  import type { RowAction } from "#lib/components/sidebar/referenceDatabases.js";
  import type { ReferenceUpdateMode } from "#lib/utils/referenceAutoPrefs.js";
  import Sidebar from "#lib/components/sidebar/Sidebar.svelte";
  import EmptyState from "#lib/components/common/EmptyState.svelte";
  import LibraryNotice from "#lib/components/common/LibraryNotice.svelte";
  import ProfileChooser from "#lib/components/samples/ProfileChooser.svelte";
  import { forgetRememberedProfileIf, rememberProfileId } from "#lib/utils/startupProfileChoice.js";
  import { trackStickyHeader } from "#lib/utils/stickyHeader.js";
  import { applyStoredTheme } from "#lib/utils/themePreference.js";
  import { skipToResults } from "#lib/utils/skipToResults.js";
  import { getOfflineStorageReport, summarizeStorage, type StorageSummary } from "#lib/api/offlineStorage.js";
  import CatalogStatusStrip from "#lib/components/common/CatalogStatusStrip.svelte";
  import TabLoadingState from "#lib/components/common/TabLoadingState.svelte";
  import { referenceInventory } from "#lib/stores/referenceInventory.svelte.js";
  import { IDLE_ACTIVITY, type ReferenceActivity } from "#lib/components/sidebar/referenceActivity.js";
  import ImportWorkspaceState from "#lib/components/common/ImportWorkspaceState.svelte";
  import BootstrapOverlay from "#lib/components/common/bootstrap/BootstrapOverlay.svelte";
  import {
    DB_TICKER_MESSAGES,
    PHASE_ORDER,
    type BootstrapPhase,
  } from "#lib/components/common/bootstrap/bootstrapPhases.js";
  import { dialogStore } from "#lib/utils/dialogState.svelte.js";
  import GlobalDialogs from "#lib/components/common/GlobalDialogs.svelte";
  import { runPageBootstrap } from "#lib/utils/pageBootstrap.js";
  import {
    runImportGenome,
    loadImportedProfile,
    type ImportGenomeParams,
    warmReport as runWarmReport,
    triggerReport as runTriggerReport,
    reloadReport as runReloadReport,
    deleteSampleWithConfirm,
    fetchSamples,
    searchVariants,
    computeReportMarkerCounts,
    browseGenomeFile,
    downloadReferenceChain,
  } from "#lib/utils/pageSampleHandlers.js";
  import { navigateToVariant as goToVariant } from "#lib/utils/variantNavigation.js";
  import { resolveInitialOllamaUrl } from "#lib/utils/ollamaSettings.js";
  import { installAgentUiBridge } from "#lib/utils/agentUiBridge.js";
  import { installDesktopContextMenu } from "#lib/utils/desktopContextMenu.js";
  import { installPagePdfShortcut } from "#lib/utils/pagePdfExport.js";
  import { formatGeneticSexLabel, formatProfileSexLabel } from "#lib/utils/uiLabels.js";
  import {
    hasSeenReproductiveContextPrompt,
    markReproductiveContextPromptSeen,
  } from "#lib/utils/reproductiveContext.js";
  import type { Component } from "svelte";

  // Stylesheet imports
  import "#lib/styles/theme.css";
  import "#lib/styles/design-tokens.css";
  import "#lib/styles/page-frame.css";
  import "#lib/styles/motion.css";
  import "#lib/styles/print.css";
  import "#lib/styles/components/context-panel.css";
  import "#lib/styles/components/page-header.css";

  import type { GenomeSample, AppPaths, AppBootstrapStatus, GeneratedReport, NormalizedReport, DbSnpRecord, GenomeImportPreview, ReportGenerationProgress } from "#lib/types/genomics.js";
  import type { ResourceSyncTelemetry } from "#lib/utils/resourceSyncTelemetry.js";
  import type { VariantNavTarget } from "#lib/constants/traitCategories.js";
  import {
    EMPTY_PROFILE_CONTEXT,
    loadProfileContext,
    saveProfileContext,
    type BiologicalSexOverride,
    type ProfileContext,
  } from "#lib/utils/profileContext.js";
  import { ancestryGroupFor } from "#lib/utils/ancestryGroup.js";
  import { profileDisplayName } from "#lib/utils/profileNames.js";
  import {
    importPhaseForProgress,
    importStepForPhase,
    type ImportPhase,
    type ImportStepId,
  } from "#lib/utils/importProgress.js";

  // State Runes (Svelte 5)
  let samples = $state<GenomeSample[]>([]);
  let profileSexOverrides = $state<Record<number, BiologicalSexOverride>>({});
  let selectedSample = $state<GenomeSample | null>(null);
  let profileContext = $state<ProfileContext>({
    ...EMPTY_PROFILE_CONTEXT,
    notes: { ...EMPTY_PROFILE_CONTEXT.notes },
    safety: { ...EMPTY_PROFILE_CONTEXT.safety },
    exportPreferences: { ...EMPTY_PROFILE_CONTEXT.exportPreferences },
  });
  let loadedProfileContextKey = $state("");
  let filePath = $state("");
  let sampleNameInput = $state("");
  let appPaths = $state<AppPaths | null>(null);

  let isBootstrapping = $state(true);
  // Two or more profiles and no remembered choice: ask which one to open before any report is built.
  let choosingProfile = $state(false);
  let showProfileChooser = $derived(choosingProfile && selectedSample === null && samples.length > 0);
  let bootstrapPhase = $state<BootstrapPhase>("db");
  let bootstrapMessage = $state("Opening local database…");
  let bootstrapError = $state("");
  let bootstrapStatus = $state<AppBootstrapStatus | null>(null);
  let runtimeAvailable = $state(true);
  let isResourceSyncing = $state(false);
  let resourceSyncTelemetry = $state.raw<ResourceSyncTelemetry | null>(null);
  let resourceSyncOverlayDismissed = $state(false);
  let isImportPreparing = $state(false);
  let importPhase = $state<ImportPhase>("idle");
  let importPreview = $state<GenomeImportPreview | null>(null);
  let importProfileName = $state("");
  let importReplacingExisting = $state(false);
  let pendingImportConfirmation = $state<(() => void | Promise<void>) | null>(null);
  let importFailedStep = $state<ImportStepId | null>(null);
  let importOverlayDismissed = $state(false);
  let importSavedSampleId = $state<number | null>(null);
  let isChainDownloaded = $state(false);
  let isDownloadingChain = $state(false);

  let isImporting = $state(false);
  let progressPercent = $state(0);
  let progressStatus = $state("");
  let importError = $state("");
  let importSuccess = $state("");
  const NATIVE_IMPORT_PHASES = new Set<ImportPhase>([
    "reading",
    "parsing",
    "liftover",
    "ingesting",
    "indexing",
  ]);

  let showImportOverlay = $derived(
    // Full-screen import overlay only for failures that need an explicit dismiss.
    // Live import progress belongs in the sidebar card (right of the dock / left panel).
    importPhase === "error" && !importOverlayDismissed,
  );
  let showBootstrapOverlay = $derived(
    isBootstrapping ||
      (isResourceSyncing && !resourceSyncOverlayDismissed) ||
      (bootstrapPhase === "error" && samples.length === 0),
  );

  function bootstrapPhaseForImport(phase: ImportPhase): BootstrapPhase {
    if (phase === "error") return "error";
    if (phase === "ready") return "ready";
    if (phase === "report") return "report";
    if (phase === "profile") return "profile";
    if (phase === "liftover" || phase === "ingesting" || phase === "indexing") return "profile";
    return "stats";
  }

  let importOverlayPhase = $derived(bootstrapPhaseForImport(importPhase));
  let importOverlayProgress = $derived({ percentage: progressPercent, status: progressStatus });

  // Set once a person chose to add DNA without waiting for the databases; survives a failed import.
  let setupMovedOn = $state(false);
  let pendingReportJump = $state("");
  let activeTab = $state("report"); // every id in navGroups.ts
  // True once the Report has been opened: it then stays mounted (hidden) while another tab is open, so coming back is
  // instant. A new report or profile resets it while another tab is open, so nothing heavy is built out of sight.
  let reportKept = $state(false);
  $effect(() => {
    if (activeTab === "report") reportKept = true;
  });
  $effect(() => {
    void generatedReport;
    void selectedSample?.id;
    untrack(() => {
      if (activeTab !== "report") reportKept = false;
    });
  });
  const NAV_LAST_TAB_PREFIX = "genomics_caddy_last_tab_";

  let activeGroup = $derived(groupForTab(activeTab));

  type DeferredPanel = Component<Record<string, unknown>>;
  let deferredPanels = $state<Record<string, DeferredPanel>>({});
  let deferredPanelLoading = $state<string | null>(null);
  let deferredPanelErrors = $state<Record<string, string>>({});

  /** Lets the browser paint the loading state once before a heavy panel mounts and blocks the thread. */
  function nextPaint(): Promise<void> {
    return new Promise((resolve) => {
      const fallback = setTimeout(resolve, 80);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        clearTimeout(fallback);
        resolve();
      }));
    });
  }

  async function loadDeferredPanel(tab: string, retry = false): Promise<void> {
    if (deferredPanels[tab] || deferredPanelLoading === tab) return;
    // A failed chunk is retried on request (Try again, or selecting the tab again), never in a tight loop.
    if (deferredPanelErrors[tab] && !retry) return;
    const deferredTabs = new Set([
      "report",
      "databases",
      "plan",
      "context",
      "diary",
      "map",
      "discovery",
      "help",
      "connections",
      "browser",
      "mcp",
      "agent",
      "research",
      "ai",
      "legal",
    ]);
    if (!deferredTabs.has(tab)) return;

    deferredPanelLoading = tab;
    delete deferredPanelErrors[tab];
    try {
      const module = await (async () => {
        switch (tab) {
          case "report": return import("#lib/components/report/ReportView.svelte");
          case "databases": return import("#lib/components/databases/DatabasesPage.svelte");
          case "plan": return import("#lib/components/report/PlanView.svelte");
          case "context": return import("#lib/components/context/ContextPanel.svelte");
          case "diary": return import("#lib/components/context/DiaryPanel.svelte");
          case "map": return import("#lib/components/genome/GenomeMap.svelte");
          case "discovery": return import("#lib/components/discovery/DiscoveryPanel.svelte");
          case "help": return import("#lib/components/common/HelpCenter.svelte");
          case "connections": return import("#lib/components/settings/ConnectionsPanel.svelte");
          case "browser": return import("#lib/components/search/VariantSearchPanel.svelte");
          case "mcp": return import("#lib/components/mcp/McpPanel.svelte");
          case "agent": return import("#lib/components/agent/AgentResearchPanel.svelte");
          case "research": return import("#lib/components/research/ResearchPanel.svelte");
          case "ai": return import("#lib/components/ai/AiAssistantPanel.svelte");
          case "legal": return import("#lib/components/legal/LegalPrivacyPanel.svelte");
          default: return null;
        }
      })();
      if (module) {
        await nextPaint();
        deferredPanels[tab] = module.default as DeferredPanel;
      }
    } catch (error) {
      deferredPanelErrors[tab] = error instanceof Error ? error.message : String(error);
    } finally {
      if (deferredPanelLoading === tab) deferredPanelLoading = null;
    }
  }

  $effect(() => {
    void loadDeferredPanel(activeTab);
  });

  /** True when the chunk for this tab failed to load and nothing is loading now. */
  function panelFailed(tab: string): boolean {
    return Boolean(deferredPanelErrors[tab]) && deferredPanelLoading === null;
  }

  function retryDeferredPanel(tab: string): void {
    delete deferredPanelErrors[tab];
    void loadDeferredPanel(tab, true);
  }

  $effect(() => {
    const contextKey = selectedSample?.id == null ? "none" : String(selectedSample.id);
    if (loadedProfileContextKey === contextKey) return;
    loadedProfileContextKey = contextKey;
    profileContext = loadProfileContext(selectedSample?.id);
  });

  function selectTab(tab: string) {
    if (deferredPanelErrors[tab]) delete deferredPanelErrors[tab];
    activeTab = tab;
    const group = groupForTab(tab);
    // A new page starts at its top, not wherever the last one was scrolled to.
    document.querySelector(".main-content")?.scrollTo({ top: 0 });
    if (group && group.tabs.length > 1) {
      try {
        localStorage.setItem(`${NAV_LAST_TAB_PREFIX}${group.id}`, tab);
      } catch {
        /* ignore */
      }
    }
  }

  function onTabKeydown(e: KeyboardEvent, tabIds: string[]) {
    const i = tabIds.indexOf(activeTab);
    if (i < 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      selectTab(tabIds[(i + 1) % tabIds.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectTab(tabIds[(i - 1 + tabIds.length) % tabIds.length]);
    }
  }

  function openGroup(group: NavGroup) {
    if (activeGroup?.id === group.id) return;
    let target: string = group.tabs[0].id;
    if (group.tabs.length > 1) {
      try {
        const last = localStorage.getItem(`${NAV_LAST_TAB_PREFIX}${group.id}`);
        if (last && group.tabs.some((t) => t.id === last)) target = last;
      } catch {
        /* ignore */
      }
    }
    selectTab(target);
  }

  // Raw (not deeply proxied) on purpose: the report holds thousands of markers and every derived view reads them all.
  // Reading through Svelte's state proxy made the first open of a report about 40% slower. Always replace the whole
  // report object; never edit it in place (an in-place edit would not update the screen).
  let generatedReport = $state.raw<GeneratedReport | null>(null);
  let rawReport = $state.raw<NormalizedReport | null>(null);
  let isGeneratingReport = $state(false);
  let reportProgress = $state<ReportGenerationProgress | null>(null);
  let reportProgressSampleId = $state<number | null>(null);
  let reportError = $state("");
  let reportRequestGeneration = 0;

  let searchRsid = $state("");
  let browseChr = $state("1");
  let browseStart = $state(1);
  let browseEnd = $state(5000000);
  let browserResults = $state<DbSnpRecord[]>([]);
  let isBrowsing = $state(false);

  // Persistent AI Consultation State (Lifts state from AiAssistantPanel to survive tab unmounts)
  let aiOllamaUrl = $state("");
  let aiOllamaToken = $state("");
  let aiSelectedModel = $state("");
  let aiMessages = $state<ChatMessage[]>([]);
  let aiSelectedPacks = $state<Record<string, boolean>>({});
  let aiOnlyActiveFindings = $state(true);
  let aiTemperature = $state(0.0);
  let researchJob = $state<import("#lib/types/research.js").ResearchJob | null>(null);

  let aiInitialSearchQuery = $state("");
  let aiActiveView = $state<"chat" | "evidence">("chat");

  let highlightRsid = $state("");
  let mapFocusRsid = $state("");
  let activeSampleId = $state<number | null>(null);
  // --- storageSummary (settings/storage session): free vs needed space for the welcome screen ---
  let storageSummary = $state<StorageSummary | null>(null);
  let storageSummaryRequest = 0;
  async function refreshStorageSummary(): Promise<void> {
    const request = ++storageSummaryRequest;
    const summary = summarizeStorage(await getOfflineStorageReport());
    if (request === storageSummaryRequest) storageSummary = summary; // null when the command is unavailable: no banner
  }
  // The welcome card, the report strip and the sidebar all render the ONE catalog model (referenceInventory.catalog).
  let referenceCatalog = $derived(referenceInventory.catalog);
  // Refresh when the welcome screen shows, after a run ends (sync flag falls), and when a file's state changes (not on
  // every progress tick).
  const catalogFileStates = $derived(referenceCatalog.catalogs.map((entry) => entry.state).join());
  $effect(() => {
    void isResourceSyncing;
    void catalogFileStates;
    if (runtimeAvailable && !isBootstrapping && (selectedSample === null || activeTab === "databases")) void refreshStorageSummary();
  });
  // --- end storageSummary ---

  // The sidebar owns every download; it publishes one view that the setup guide and the Databases page share.
  let databasesView = $state.raw<DatabasesView | null>(null);
  let sidebarApi = $state<{
    syncAllMissing: () => Promise<void>;
    syncAllMissingInline: () => void;
    showDatabases: () => void;
    runGuideAction: (id: GuideActionId) => void;
    indexDownloaded: () => void;
    runDatabaseAction: (rowId: string, actionId: RowAction['id']) => void;
    setUpdateMode: (mode: ReferenceUpdateMode) => void;
    openSettings: (section?: 'general' | 'data' | 'packs') => void;
  } | null>(null);
  // What the app is really doing with reference data (any button, or automatic upkeep); feeds the report strip.
  let referenceActivity = $state.raw<ReferenceActivity>(IDLE_ACTIVITY);

  const SEX_DIALOG_TITLE = "Profile sex";
  const USE_DNA_RESULT_CHOICE = "use-dna-result";

  let headerSexOverride = $derived(
    selectedSample
      ? profileSexOverrides[selectedSample.id] ?? (
          loadedProfileContextKey === String(selectedSample.id) ? profileContext.biologicalSexOverride : ""
        )
      : "",
  );
  let headerProfileSex = $derived(formatProfileSexLabel(selectedSample?.genetic_sex, headerSexOverride));
  let headerProfileSexIsManual = $derived(headerSexOverride !== "");
  // The name drawn in the header: the file-style stored name ("Sam_AncestryDNA") read as a person would say it ("Sam").
  let headerProfileName = $derived(selectedSample ? profileDisplayName(selectedSample, samples) : "");

  $effect(() => {
    const next: Record<number, BiologicalSexOverride> = {};
    for (const sample of samples) {
      const context = loadProfileContext(sample.id);
      next[sample.id] = context.biologicalSexOverride;
    }
    profileSexOverrides = next;
  });

  function sexDialogMessage(sample: GenomeSample): string {
    const dnaSex = formatGeneticSexLabel(sample.genetic_sex);
    return `DNA result: ${dnaSex}. The app estimates sex from the available sex-chromosome calls. Choose Male or Female if that result is wrong for this profile. Your choice changes the profile sex context and related suggestion ordering; it does not alter the DNA calls. Choose Use DNA result to clear your correction.`;
  }

  function saveBiologicalSexOverride(sample: GenomeSample, override: BiologicalSexOverride): void {
    const next = { ...loadProfileContext(sample.id), biologicalSexOverride: override };
    saveProfileContext(sample.id, next);
    profileSexOverrides = { ...profileSexOverrides, [sample.id]: override };
    if (selectedSample?.id === sample.id) profileContext = loadProfileContext(sample.id);
  }

  function openSexDialog(sample: GenomeSample): void {
    markReproductiveContextPromptSeen(sample.id);
    const current = loadProfileContext(sample.id).biologicalSexOverride;
    dialogStore.choice(
      sexDialogMessage(sample),
      [
        { id: "male", label: "Male", variant: current === "male" ? "accent" : "secondary" },
        { id: "female", label: "Female", variant: current === "female" ? "accent" : "secondary" },
        { id: USE_DNA_RESULT_CHOICE, label: "Use DNA result", variant: current === "" ? "accent" : "secondary" },
      ],
      (choice) => {
        if (choice === USE_DNA_RESULT_CHOICE) saveBiologicalSexOverride(sample, "");
        else if (choice === "male" || choice === "female") saveBiologicalSexOverride(sample, choice);
      },
      SEX_DIALOG_TITLE,
    );
  }

  function maybeOfferUnknownSexSelection(sample: GenomeSample, reportReady: boolean): void {
    const saved = loadProfileContext(sample.id);
    if (
      !reportReady ||
      formatProfileSexLabel(sample.genetic_sex, saved.biologicalSexOverride) !== "Unknown" ||
      saved.biologicalSexOverride !== "" ||
      hasSeenReproductiveContextPrompt(sample.id) ||
      dialogStore.state.show
    ) return;

    markReproductiveContextPromptSeen(sample.id);
    setTimeout(() => {
      if (selectedSample?.id === sample.id && !dialogStore.state.show) {
        openSexDialog(sample);
      }
    }, 0);
  }

  $effect(() => {
    activeSampleId = selectedSample?.id ?? null;
  });

  function handleWelcomeImport() {
    // Without a profile the form lives in the setup guide; with one it opens in the sidebar once a file is picked.
    if (selectedSample === null) {
      setupMovedOn = true;
      selectTab("report");
    }
    void browseFile();
  }

  function handleStripDownloadMissing() {
    // The report stays visible: progress shows in this strip, the sidebar and on the Databases page.
    sidebarApi?.syncAllMissingInline();
  }

  function handleExploreResearch(rsid: string) {
    aiInitialSearchQuery = rsid;
    aiActiveView = "evidence";
    activeTab = "ai";
  }

  function navigateToVariant(rsid: string, target: VariantNavTarget) {
    if (target === "report") {
      // Route through the same mount-safe jump used by Plan "View proof" so the
      // report can expand the section and scroll once its cards exist.
      const normalized = rsid.trim().toLowerCase();
      const linkId = generatedReport?.sections
        .flatMap((section) => section.markers)
        .find((marker) => marker.rsid.toLowerCase() === normalized)?.link_id;
      if (linkId) {
        highlightRsid = normalized;
        pendingReportJump = linkId;
        activeTab = "report";
        return;
      }
    }
    goToVariant(rsid, target, {
      getSelectedSample: () => selectedSample,
      setState: (patch) => {
        if (patch.activeTab !== undefined) activeTab = patch.activeTab;
        if (patch.highlightRsid !== undefined) highlightRsid = patch.highlightRsid;
        if (patch.mapFocusRsid !== undefined) mapFocusRsid = patch.mapFocusRsid;
        if (patch.searchRsid !== undefined) searchRsid = patch.searchRsid;
        if (patch.browserResults !== undefined) browserResults = patch.browserResults;
        if (patch.isBrowsing !== undefined) isBrowsing = patch.isBrowsing;
        if (patch.aiInitialSearchQuery !== undefined) aiInitialSearchQuery = patch.aiInitialSearchQuery;
        if (patch.aiActiveView !== undefined) aiActiveView = patch.aiActiveView;
      },
      onExploreResearch: handleExploreResearch,
      onSearchError: (message) => dialogStore.alert("Search failed: " + message),
    });
  }

  let unlistenProgress: () => void;
  let unlistenReportProgress: (() => void) | null = null;

  $effect(() => {
    const sampleId = selectedSample?.id;
    if (!sampleId) {
      researchJob = null;
      return;
    }
    void getResearchJobStatus(sampleId)
      .then((job) => { researchJob = job; })
      .catch((e) => {
        console.warn("Research job status load failed:", e);
        researchJob = null;
      });
  });

  $effect(() => {
    const sampleId = selectedSample?.id;
    const shouldPoll =
      sampleId != null &&
      activeTab !== "research" &&
      (researchJob?.status === "running" ||
        (researchJob?.status === "paused" && researchJob?.loop_active === true));

    if (!shouldPoll || sampleId == null) {
      return;
    }

    const interval = setInterval(() => {
      void getResearchJobStatus(sampleId)
        .then((job) => {
          if (job) {
            researchJob = job;
            applyLiveFieldsFromJob(job);
          }
        })
        .catch((e) => {
          console.warn("Research job poll failed:", e);
        });
    }, 2000);

    return () => clearInterval(interval);
  });

  $effect(() => {
    researchEventContext.sampleId = selectedSample?.id ?? null;
    jobRefs.getJob = () => researchJob;
    jobRefs.setJob = (j) => {
      researchJob = j;
    };
  });

  // Hidden design-review shortcut (Ctrl/Cmd+Shift+P); it also works in the browser preview.
  onMount(applyStoredTheme);
  onMount(() => installPagePdfShortcut((message) => dialogStore.alert(message)));

  onMount(() => {
    runtimeAvailable = isTauri();
    if (!runtimeAvailable) {
      isBootstrapping = false;
      bootstrapPhase = "ready";
      bootstrapMessage = "Web preview mode — the desktop database is unavailable.";
      return;
    }

    // Intercept and route global webview JS errors to the persistent file log
    window.onerror = (message, source, lineno, colno, error) => {
      const msg = typeof message === "string" ? message : (message as any).message || "Unknown error";
      const stack = error?.stack || "";
      void logJsError(msg, source || "unknown", lineno || null, colno || null, stack || null);
    };

    window.onunhandledrejection = (event) => {
      const reason = event.reason;
      const msg = reason?.message || String(reason) || "Unhandled promise rejection";
      const stack = reason?.stack || "";
      void logJsError(msg, "unhandled_rejection", null, null, stack || null);
    };

    const uninstallAgentUi = installAgentUiBridge({
      getActiveTab: () => activeTab,
      setActiveTab: (tab) => {
        activeTab = tab;
      },
      getSelectedSample: () =>
        selectedSample
          ? {
              id: selectedSample.id,
              name: selectedSample.name,
              genetic_sex: selectedSample.genetic_sex,
            }
          : null,
      getReport: () => generatedReport,
    });

    const uninstallDesktopContextMenu = installDesktopContextMenu({
      hasReport: () => generatedReport !== null,
      onReloadReport: reloadReport,
      onOpenDiscovery: () => selectTab("discovery"),
      onOpenAiConsultation: () => selectTab("ai"),
      onImportGenome: handleWelcomeImport,
    });

    async function init() {
      if (typeof localStorage !== "undefined") {
        aiOllamaUrl = await resolveInitialOllamaUrl();
      }
      aiOllamaToken = (await getOllamaToken()) || "";
      await runBootstrap();
    }

    const reportProgressListenerReady = listen<ReportGenerationProgress>("report-progress", (event) => {
      if (event.payload.sampleId !== reportProgressSampleId) return;
      reportProgress = event.payload;
    }).then((unlisten) => {
      unlistenReportProgress = unlisten;
    }).catch((error) => {
      console.error("Could not subscribe to report progress", error);
    });

    listen<{ percentage: number; status: string }>("import-progress", (event) => {
      progressPercent = event.payload.percentage;
      progressStatus = event.payload.status;
      if (isImporting && NATIVE_IMPORT_PHASES.has(importPhase)) {
        importPhase = importPhaseForProgress(event.payload.status, event.payload.percentage);
        importFailedStep = null;
      }
    }).then(unlisten => {
      unlistenProgress = unlisten;
    });

    let unlistenCloseRequest: (() => void) | null = null;
    listen("import-close-requested", () => {
      dialogStore.choice(
        "A DNA import is still running. If you close now it stops: an unfinished new profile is not saved, and a profile being replaced keeps its previous data.",
        [
          { id: "keep", label: "Keep importing", variant: "accent" },
          { id: "close", label: "Close anyway", variant: "danger" },
        ],
        async (choice) => {
          if (choice === "close") await closeDuringImport();
        },
        "Import still running",
      );
    }).then(unlisten => {
      unlistenCloseRequest = unlisten;
    });

    let unlistenBootstrap: (() => void) | null = null;
    listen<string>("bootstrap-progress", (event) => {
      bootstrapMessage = event.payload;
    }).then(unlisten => {
      unlistenBootstrap = unlisten;
    });

    // Register before bootstrap starts because its selected profile can trigger
    // report generation immediately.
    void reportProgressListenerReady.then(() => init());

    void startResearchEventListeners();

    return () => {
      uninstallDesktopContextMenu();
      uninstallAgentUi();
      if (unlistenProgress) unlistenProgress();
      if (unlistenReportProgress) unlistenReportProgress();
      if (unlistenBootstrap) unlistenBootstrap();
      if (unlistenCloseRequest) unlistenCloseRequest();
      stopResearchEventListeners();
    };
  });

  async function runBootstrap() {
    isBootstrapping = true;
    bootstrapPhase = "db";
    bootstrapMessage = DB_TICKER_MESSAGES[0];
    bootstrapError = "";

    // Startup only loads profile metadata and decides which profile to open. It never builds a report, so the
    // interface appears right after the checklist; the Report tab shows its own progress while a report builds.
    const { decision } = await runPageBootstrap({
      onPhase: (phase, message) => {
        // Startup progress only moves forward; a late ticker or event must never
        // rewind the checklist to an earlier step.
        if (phase !== "error" && PHASE_ORDER.indexOf(phase) < PHASE_ORDER.indexOf(bootstrapPhase)) return;
        bootstrapPhase = phase;
        bootstrapMessage = message;
      },
      onStatus: (status) => {
        bootstrapStatus = status;
      },
      onPaths: (paths) => {
        appPaths = paths;
      },
      onChainPresent: (present) => {
        isChainDownloaded = present;
      },
      onSamples: (loaded) => {
        samples = loaded;
      },
      onError: (message) => {
        bootstrapError = message;
      },
    });

    choosingProfile = decision.kind === "choose";
    isBootstrapping = false;
    // One profile, or the remembered one: open it now (this builds only its report, in the background).
    // selectSample offers the unknown-sex question once that report exists.
    if (decision.kind === "open") void selectSample(decision.sample);
  }

  async function refreshChainStatus() {
    try {
      isChainDownloaded = await checkChainStatus();
      if (isChainDownloaded && selectedSample && !generatedReport && !isGeneratingReport) {
        await warmReport(selectedSample.id);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function downloadChain() {
    await downloadReferenceChain(
      apiDownloadChain,
      checkChainStatus,
      (patch) => {
        if (patch.isDownloadingChain !== undefined) isDownloadingChain = patch.isDownloadingChain;
        if (patch.isChainDownloaded !== undefined) isChainDownloaded = patch.isChainDownloaded;
      },
      (message) => dialogStore.alert(message),
    );
    if (isChainDownloaded && selectedSample) {
      await warmReport(selectedSample.id);
      maybeOfferUnknownSexSelection(selectedSample, generatedReport != null);
    }
  }

  async function refreshSamples() {
    const loaded = await fetchSamples();
    samples = loaded;
    return loaded;
  }

  async function selectSample(sample: GenomeSample): Promise<void> {
    choosingProfile = false;
    selectedSample = sample;
    generatedReport = null;
    if (!isChainDownloaded) return;
    await runTriggerReport({
      selectedSample: sample,
      generatedReport: null,
      warmReportFn: (id) => warmReport(id),
    });
    maybeOfferUnknownSexSelection(sample, generatedReport != null);
  }

  /** Sidebar clicks on the already-open profile must not restart report generation. */
  async function selectSampleFromList(sample: GenomeSample): Promise<void> {
    if (selectedSample?.id === sample.id && (generatedReport || isGeneratingReport)) return;
    await selectSample(sample);
  }

  /** The chooser's "Open": remember the id only when asked, then open that profile like a sidebar click. */
  async function openChosenProfile(sample: GenomeSample, remember: boolean): Promise<void> {
    if (remember) rememberProfileId(sample.id);
    await selectSample(sample);
  }

  async function openSampleSexEditor(sample: GenomeSample): Promise<void> {
    if (!isChainDownloaded) return;
    if (selectedSample?.id !== sample.id) await selectSample(sample);
    openSexDialog(sample);
  }

  async function browseFile() {
    await browseGenomeFile(selectFile, (patch) => {
      if (patch.filePath !== undefined) filePath = patch.filePath;
      if (patch.sampleNameInput !== undefined) sampleNameInput = patch.sampleNameInput;
    });
  }

  async function importGenome(e: Event) {
    pendingImportConfirmation = null;
    importReplacingExisting = false;
    if (!isChainDownloaded) {
      importError = "Install the liftover chain before checking or importing a DNA file.";
      return;
    }
    await runImportGenome(e, {
      filePath,
      sampleNameInput,
      existingSamples: samples,
      reportFailure: () => reportError,
      selectedSampleId: selectedSample?.id ?? null,
      onConfirmationRequired: (onConfirm, replacingExisting) => {
        pendingImportConfirmation = onConfirm;
        importReplacingExisting = replacingExisting;
      },
      onState: applyImportState,
      // Refresh without selecting the first row implicitly. The import
      // waterfall selects and warms the exact returned profile next.
      refreshSamples,
      selectSample,
    });
  }

  function applyImportState(patch: Parameters<ImportGenomeParams["onState"]>[0]) {
    if (patch.importPhase === "error") {
      importFailedStep = importStepForPhase(importPhase) ?? "validate";
      importOverlayDismissed = false;
    } else if (patch.importPhase !== undefined) {
      importFailedStep = null;
      if (patch.importPhase !== "awaiting-confirmation") importOverlayDismissed = false;
    }
    if (patch.isImportPreparing !== undefined) isImportPreparing = patch.isImportPreparing;
    if (patch.isImporting !== undefined) {
      isImporting = patch.isImporting;
      if (patch.isImporting) importOverlayDismissed = false;
    }
    if (patch.importError !== undefined) importError = patch.importError;
    if (patch.importSuccess !== undefined) importSuccess = patch.importSuccess;
    if (patch.progressPercent !== undefined) progressPercent = patch.progressPercent;
    if (patch.progressStatus !== undefined) progressStatus = patch.progressStatus;
    if (patch.importPhase !== undefined) importPhase = patch.importPhase;
    if (patch.importPreview !== undefined) importPreview = patch.importPreview;
    if (patch.importProfileName !== undefined) importProfileName = patch.importProfileName;
    if (patch.importSavedSampleId !== undefined) importSavedSampleId = patch.importSavedSampleId;
    if (patch.filePath !== undefined) filePath = patch.filePath;
    if (patch.sampleNameInput !== undefined) sampleNameInput = patch.sampleNameInput;
  }

  /** "Try again": a saved profile is only reopened; otherwise the same file is checked and imported again. */
  function retryImport() {
    if (importSavedSampleId === null) {
      void importGenome(new Event("submit"));
      return;
    }
    void loadImportedProfile({
      sampleId: importSavedSampleId,
      successMessage: `Profile ${importProfileName} is ready.`,
      onState: applyImportState,
      refreshSamples,
      selectSample,
      reportFailure: () => reportError,
    });
  }

  function confirmImportReview() {
    const confirm = pendingImportConfirmation;
    pendingImportConfirmation = null;
    importReplacingExisting = false;
    if (confirm) void confirm();
  }

  function cancelImportReview() {
    pendingImportConfirmation = null;
    importReplacingExisting = false;
    isImportPreparing = false;
    isImporting = false;
    importPhase = "idle";
    importPreview = null;
    importFailedStep = null;
    importOverlayDismissed = true;
    importError = "";
    progressPercent = 0;
    progressStatus = "";
    void discardGenomeCheck().catch((error) => console.error("Could not release the checked DNA file", error));
  }

  function continueToImportedReport() {
    isImportPreparing = false;
    isImporting = false;
    importPhase = "idle";
    importFailedStep = null;
    importOverlayDismissed = true;
  }

  async function warmReport(sampleId: number, forceRefresh = false) {
    const generation = ++reportRequestGeneration;
    await runWarmReport({
      sampleId,
      forceRefresh,
      onState: (patch) => {
        if (generation !== reportRequestGeneration) return;
        if (patch.isGeneratingReport !== undefined) isGeneratingReport = patch.isGeneratingReport;
        if (patch.reportError !== undefined) reportError = patch.reportError;
        if (patch.generatedReport !== undefined) generatedReport = patch.generatedReport;
        if (patch.rawReport !== undefined) rawReport = patch.rawReport;
        if (patch.reportProgress !== undefined) reportProgress = patch.reportProgress;
        if (patch.reportProgressSampleId !== undefined) reportProgressSampleId = patch.reportProgressSampleId;
      },
    });
  }

  async function reloadReport() {
    if (!isChainDownloaded) return;
    await runReloadReport({ selectedSample, warmReportFn: warmReport });
  }

  async function deleteSample(id: number) {
    await deleteSampleWithConfirm({
      id,
      selectedSample,
      confirm: (message, onConfirm, title) => dialogStore.confirm(message, onConfirm, title),
      alert: (message) => dialogStore.alert(message),
      onState: (patch) => {
        if (patch.selectedSample !== undefined) selectedSample = patch.selectedSample;
        if (patch.generatedReport !== undefined) generatedReport = patch.generatedReport;
      },
      refreshSamples,
      selectSample,
      removeSampleFromList: (sampleId) => {
        // A deleted profile can no longer be the "open at start" choice.
        forgetRememberedProfileIf(sampleId);
        samples = samples.filter((profile) => profile.id !== sampleId);
      },
    });
  }

  async function searchVariant(e: Event) {
    await searchVariants(e, {
      selectedSample,
      searchRsid,
      browseChr,
      browseStart,
      browseEnd,
      onState: (patch) => {
        if (patch.isBrowsing !== undefined) isBrowsing = patch.isBrowsing;
        if (patch.browserResults !== undefined) browserResults = patch.browserResults;
      },
      alert: (message) => dialogStore.alert(message),
    });
  }

  /** Small status marks on the navigation rail: research progress and databases that need a person. */
  let navPills = $derived.by(() => {
    const pills: Record<string, { text: string; tone: "running" | "paused" | "attention"; title: string }> = {};
    if (researchJob?.status === "running" && researchJob.loop_active !== false) {
      const percent = researchJob.total_markers > 0 ? Math.floor((researchJob.enriched_count / researchJob.total_markers) * 100) : 0;
      pills.explore = { text: `${percent}%`, tone: "running", title: `Research running: ${researchJob.enriched_count} of ${researchJob.total_markers} markers` };
    } else if (researchJob?.status === "paused" || researchJob?.status === "running") {
      pills.explore = { text: "II", tone: "paused", title: researchJob.status === "paused" ? "Research paused" : "Research interrupted" };
    }
    if (referenceActivity.active) {
      pills.databases = { text: referenceActivity.percent == null ? "…" : `${referenceActivity.percent}%`, tone: "running", title: referenceActivity.headline };
    } else if (!referenceCatalog.unknown && referenceCatalog.counts.missing > 0) {
      const count = referenceCatalog.counts.missing;
      pills.databases = { text: String(count), tone: "attention", title: `${count} ${count === 1 ? "database" : "databases"} to download` };
    } else if (!referenceCatalog.unknown && referenceCatalog.counts.needsIndex > 0) {
      const count = referenceCatalog.counts.needsIndex;
      pills.databases = { text: String(count), tone: "attention", title: `${count} downloaded ${count === 1 ? "database" : "databases"} to index` };
    }
    return pills;
  });

  let reportMarkerCounts = $derived(computeReportMarkerCounts(generatedReport));
  let totalMarkersChecked = $derived(reportMarkerCounts.totalMarkersChecked);
  let foundMarkersCount = $derived(reportMarkerCounts.foundMarkersCount);
</script>

{#if showImportOverlay}
  <BootstrapOverlay
    phase={importOverlayPhase}
    message={progressStatus || "Preparing DNA import…"}
    status={null}
    error={importError}
    mode="import"
    importPhase={importPhase}
    importProgress={importOverlayProgress}
    importPreview={importPreview}
    importProfileName={importProfileName}
    importFailedStep={importFailedStep}
    showWorkspaceAction={importPhase === "error"}
    workspaceActionLabel="Return to workspace"
    errorLead={importSavedSampleId === null
      ? "The import did not finish. No new data was saved; any profile you already had is kept."
      : "Your profile was saved. Only opening it or building its report failed."}
    onRetry={retryImport}
    onContinue={() => {
      importOverlayDismissed = true;
    }}
  />
{:else if showBootstrapOverlay}
  <BootstrapOverlay
    phase={bootstrapPhase}
    message={bootstrapMessage}
    reportProgress={reportProgress}
    resourceSync={resourceSyncTelemetry}
    status={bootstrapStatus}
    error={bootstrapError}
    mode={isResourceSyncing ? "resources" : "startup"}
    showWorkspaceAction={isResourceSyncing}
    onContinue={() => {
      resourceSyncOverlayDismissed = true;
    }}
  />
{/if}

<a
  class="skip-link no-print"
  href="#main-content"
  onclick={(event) => {
    // A plain hash link would change the route; move focus to the first heading of the open tab instead
    // (or to the main area while the tab has none). The next Tab then reaches the first control after it.
    event.preventDefault();
    skipToResults();
  }}>Skip to your results</a
>

{#snippet importForm()}
  <GenomeImportPanel
    bind:filePath
    bind:sampleNameInput
    {isImportPreparing}
    {isImporting}
    {progressPercent}
    {progressStatus}
    {importError}
    {importSuccess}
    disabled={!runtimeAvailable}
    {isChainDownloaded}
    {isDownloadingChain}
    onBrowseFile={browseFile}
    onImportGenome={importGenome}
    onDownloadChain={downloadChain}
  />
{/snippet}

<AppShell>
  {#snippet nav()}
    <NavRail activeGroupId={selectedSample === null && !PROFILE_FREE_TABS.has(activeTab) ? "report" : activeGroup?.id} hasProfile={selectedSample !== null} pills={navPills} onOpen={openGroup} />
  {/snippet}
  {#snippet sidebar()}
    <Sidebar
      {isChainDownloaded}
      {isDownloadingChain}
      bind:filePath
      bind:sampleNameInput
      {isImportPreparing}
      {isImporting}
      {progressPercent}
      {progressStatus}
      {importError}
      {importSuccess}
      {samples}
      {selectedSample}
      report={generatedReport}
      {runtimeAvailable}
      sweepRunning={researchJob?.status === "running" && researchJob.loop_active !== false}
      onReady={(api) => {
        sidebarApi = api;
      }}
      onDatabasesChange={(view) => {
        databasesView = view;
      }}
      onShowDatabases={() => selectTab("databases")}
      onActivityChange={(activity) => {
        referenceActivity = activity;
      }}
      onDownloadChain={downloadChain}
      onBrowseFile={browseFile}
      onImportGenome={importGenome}
      onSelectSample={selectSampleFromList}
      {profileSexOverrides}
      onOpenSexEditor={openSampleSexEditor}
      onDeleteSample={deleteSample}
      onOpenConnections={() => selectTab("connections")}
      onResourcesUpdated={async () => {
        await reloadReport();
      }}
      onResourceSyncStateChange={({ active, message, telemetry }) => {
        isResourceSyncing = active;
        resourceSyncTelemetry = active ? (telemetry ?? null) : null;
        if (active) {
          resourceSyncOverlayDismissed = false;
          bootstrapPhase = "stats";
          bootstrapMessage = message;
          bootstrapError = "";
        }
      }}
    />
  {/snippet}
  {#snippet children()}
    <main class="main-content" id="main-content" tabindex="-1">
      <!-- The startup helix animates on the same main thread that renders the report, so
           keep the workspace out of the DOM until the overlay is gone; otherwise the helix
           freezes while the report paints behind it. -->
      {#if !isBootstrapping}
      <LibraryNotice profileCount={samples.length} />
      {#if isImportPreparing || isImporting || importPhase === "awaiting-confirmation"}
        <ImportWorkspaceState
          phase={importPhase}
          percentage={progressPercent}
          status={progressStatus}
          profileName={importProfileName || sampleNameInput}
          preview={importPreview}
          failedStep={importFailedStep}
          replacingExisting={importReplacingExisting}
          onConfirmImport={confirmImportReview}
          onCancelImport={cancelImportReview}
          onContinueToReport={continueToImportedReport}
        />
      {:else if selectedSample === null && !PROFILE_FREE_TABS.has(activeTab)}
        {#if showProfileChooser}
          <ProfileChooser {samples} {profileSexOverrides} onOpen={openChosenProfile} />
        {:else}
          <EmptyState
            {appPaths}
            databases={databasesView}
            activity={referenceActivity}
            {storageSummary}
            {isChainDownloaded}
            {isDownloadingChain}
            {runtimeAvailable}
            {importForm}
            bind:movedOn={setupMovedOn}
            onGuideAction={(id) => sidebarApi?.runGuideAction(id)}
            onOpenDatabases={() => selectTab("databases")}
            onDownloadChain={downloadChain}
            onOpenHelp={() => selectTab("help")}
          />
        {/if}
      {:else if !isChainDownloaded && !PROFILE_FREE_TABS.has(activeTab)}
          <section class="liftover-required-state card" role="status" aria-live="polite" aria-labelledby="liftover-required-title">
            <span class="liftover-required-kicker">One setup step left</span>
            <h2 id="liftover-required-title">Install the coordinate map to continue</h2>
            <p>
              This reference file lets the app line up DNA positions with its research databases. It does not change your DNA calls.
            </p>
            <p class="liftover-required-note">
              A profile imported before this file was installed may need to be imported again afterward so its positions can be mapped.
            </p>
            <button
              type="button"
              class="btn btn-primary"
              disabled={isDownloadingChain || !runtimeAvailable}
              onclick={downloadChain}
            >
              {isDownloadingChain ? 'Installing coordinate map…' : 'Install coordinate map'}
            </button>
          </section>
      {:else}
        {#if selectedSample !== null && activeTab !== "databases"}
        <CatalogStatusStrip
          catalog={referenceCatalog}
          {runtimeAvailable}
          downloading={isResourceSyncing}
          activity={referenceActivity}
          onDownloadMissing={handleStripDownloadMissing}
          onIndexDownloaded={() => sidebarApi?.indexDownloaded()}
          onOpenSettings={() => sidebarApi?.openSettings('data')}
          onShowDatabases={() => sidebarApi?.showDatabases()}
        />
        {/if}
        {#if (selectedSample !== null && !PROFILE_FREE_TABS.has(activeTab)) || (activeGroup && activeGroup.tabs.length > 1)}
        <header
          class="content-header"
          class:content-header-scrolls={activeTab === "report"}
          use:trackStickyHeader={{ scrolls: activeTab === "report", tab: activeTab }}
        >
          {#if selectedSample !== null && !PROFILE_FREE_TABS.has(activeTab)}
            <div class="profile-summary">
              <h2 class="profile-name" title={selectedSample.name} aria-label="Profile {headerProfileName}">{headerProfileName}</h2>
              <div class="sex-summary">
                <span class="sex-badge">{headerProfileSex}</span>
                <span class="sex-summary-source">{headerProfileSexIsManual ? "set by you" : "from DNA"}</span>
                <button
                  type="button"
                  class="sex-edit-btn"
                  aria-haspopup="dialog"
                  aria-label="Edit profile sex"
                  onclick={() => {
                    if (selectedSample) openSexDialog(selectedSample);
                  }}
                >
                  Edit
                </button>
              </div>
            </div>
          {/if}

          {#if activeGroup && activeGroup.tabs.length > 1}
            <div
              class="tabs-advanced-strip"
              id="nav-subtabs"
              role="tablist"
              aria-label="{activeGroup.label} views"
            >
              {#each activeGroup.tabs as tab (tab.id)}
                <button
                  type="button"
                  class="tabs-advanced-chip"
                  class:active={activeTab === tab.id}
                  role="tab"
                  id="tab-{tab.id}"
                  aria-selected={activeTab === tab.id}
                  aria-controls="panel-{tab.id}"
                  tabindex={activeTab === tab.id ? 0 : -1}
                  onclick={() => selectTab(tab.id)}
                  onkeydown={(e) => onTabKeydown(e, activeGroup.tabs.map((t) => t.id))}
                >
                  {tab.label}
                  {#if tab.id === "research"}
                    {#if researchJob?.status === "running" && researchJob.loop_active !== false}
                      <span class="tab-status-pill running">{researchJob.enriched_count}/{researchJob.total_markers}</span>
                    {:else if researchJob?.status === "running"}
                      <span class="tab-status-pill paused">interrupted</span>
                    {:else if researchJob?.status === "paused"}
                      <span class="tab-status-pill paused">paused</span>
                    {/if}
                  {/if}
                </button>
              {/each}
            </div>
          {/if}
        </header>
        {/if}

        <div class="tab-content" role="tabpanel" id="panel-{activeTab}" aria-labelledby="tab-{activeTab}">
          <!-- The Report stays mounted (hidden) after the first visit: building its hundreds of controls again took
               seconds every time the person came back from another tab. `hidden` removes it from view, the tab order
               and the accessibility tree; print and the skip link ignore it. It is dropped when the report changes
               while another tab is open, so a new profile never builds a hidden report in the background. -->
          {#if selectedSample !== null && (activeTab === "report" || reportKept)}
            <div class="report-keepalive" hidden={activeTab !== "report"}>
            {#if deferredPanels.report}
              {@const ReportPanel = deferredPanels.report}
              <ReportPanel
                {generatedReport}
                {rawReport}
                {isGeneratingReport}
                {reportProgress}
                {selectedSample}
                displayName={headerProfileName}
                {foundMarkersCount}
                {totalMarkersChecked}
                {reportError}
                {profileContext}
                {highlightRsid}
                onExploreResearch={handleExploreResearch}
                onNavigateToVariant={navigateToVariant}
                onOpenDiscovery={() => selectTab("discovery")}
                onOpenHelp={() => selectTab("help")}
                onOpenContext={() => selectTab("context")}
                onOpenPlan={() => selectTab("plan")}
                jumpToLinkId={pendingReportJump}
                onJumpHandled={() => (pendingReportJump = "")}
              />
            {:else}
              <TabLoadingState label="Trait Report" failed={panelFailed("report")} onRetry={() => retryDeferredPanel("report")} />
            {/if}
            </div>
          {/if}
          {#if activeTab === "databases"}
            {#if deferredPanels.databases}
              {@const DatabasesPanel = deferredPanels.databases}
              <DatabasesPanel
                view={databasesView}
                activity={referenceActivity}
                {storageSummary}
                {isChainDownloaded}
                {isDownloadingChain}
                {runtimeAvailable}
                hasProfile={selectedSample !== null}
                onGuideAction={(id: GuideActionId) => sidebarApi?.runGuideAction(id)}
                onRowAction={(rowId: string, actionId: RowAction['id']) => sidebarApi?.runDatabaseAction(rowId, actionId)}
                onModeChange={(mode: ReferenceUpdateMode) => sidebarApi?.setUpdateMode(mode)}
                onDownloadChain={downloadChain}
                onOpenReport={() => selectTab("report")}
                onOpenSettings={() => sidebarApi?.openSettings('data')}
              />
            {:else}
              <TabLoadingState label="Databases" failed={panelFailed("databases")} onRetry={() => retryDeferredPanel("databases")} />
            {/if}
          {:else if activeTab === "plan"}
            {#if deferredPanels.plan}
              {@const PlanPanel = deferredPanels.plan}
              <PlanPanel
                {generatedReport}
                {isGeneratingReport}
                ancestry={ancestryGroupFor(profileContext.ancestry)}
                onViewProof={(linkId: string) => {
                  pendingReportJump = linkId;
                  selectTab("report");
                }}
                onOpenReport={() => selectTab("report")}
              />
            {:else}
              <TabLoadingState label="Plan" failed={panelFailed("plan")} onRetry={() => retryDeferredPanel("plan")} />
            {/if}
          {:else if activeTab === "context"}
            {#if deferredPanels.context}
              {@const ContextPanel = deferredPanels.context}
              <ContextPanel
                {selectedSample}
                bind:profileContext
                onOpenDiary={() => selectTab("diary")}
              />
            {:else}
              <TabLoadingState label="Context" failed={panelFailed("context")} onRetry={() => retryDeferredPanel("context")} />
            {/if}
          {:else if activeTab === "diary"}
            {#if deferredPanels.diary}
              {@const DiaryPanel = deferredPanels.diary}
              <DiaryPanel
                {selectedSample}
                bind:profileContext
                onOpenContext={() => selectTab("context")}
              />
            {:else}
              <TabLoadingState label="Diary" failed={panelFailed("diary")} onRetry={() => retryDeferredPanel("diary")} />
            {/if}
          {:else if activeTab === "map"}
            {#if deferredPanels.map}
              {@const GenomeMapPanel = deferredPanels.map}
              <GenomeMapPanel {selectedSample} {generatedReport} focusRsid={mapFocusRsid} onNavigateToVariant={navigateToVariant} />
            {:else}
              <TabLoadingState label="Chromosome Map" failed={panelFailed("map")} onRetry={() => retryDeferredPanel("map")} />
            {/if}
          {:else if activeTab === "discovery"}
            {#if deferredPanels.discovery}
              {@const DiscoveryPanel = deferredPanels.discovery}
              <DiscoveryPanel
                {selectedSample}
                onNavigate={(rsid: string) => navigateToVariant(rsid, "report")}
              />
            {:else}
              <TabLoadingState label="Discovery" failed={panelFailed("discovery")} onRetry={() => retryDeferredPanel("discovery")} />
            {/if}
          {:else if activeTab === "help"}
            {#if deferredPanels.help}
              {@const HelpPanel = deferredPanels.help}
              <HelpPanel />
            {:else}
              <TabLoadingState label="Help & app info" failed={panelFailed("help")} onRetry={() => retryDeferredPanel("help")} />
            {/if}
          {:else if activeTab === "legal"}
            {#if deferredPanels.legal}
              {@const LegalPrivacyPanel = deferredPanels.legal}
              <LegalPrivacyPanel {selectedSample} />
            {:else}
              <TabLoadingState label="Legal & Privacy" failed={panelFailed("legal")} onRetry={() => retryDeferredPanel("legal")} />
            {/if}
          {:else if activeTab === "connections"}
            {#if deferredPanels.connections}
              {@const ConnectionsPanel = deferredPanels.connections}
              <ConnectionsPanel
                bind:ollamaUrl={aiOllamaUrl}
                bind:ollamaToken={aiOllamaToken}
              />
            {:else}
              <TabLoadingState label="Connections" failed={panelFailed("connections")} onRetry={() => retryDeferredPanel("connections")} />
            {/if}
          {:else if activeTab === "browser"}
            {#if deferredPanels.browser}
              {@const VariantSearchPanel = deferredPanels.browser}
              <VariantSearchPanel
                {selectedSample}
                bind:searchRsid
                bind:browseChr
                bind:browseStart
                bind:browseEnd
                {browserResults}
                {isBrowsing}
                {highlightRsid}
                onSearch={searchVariant}
                onNavigateToVariant={navigateToVariant}
              />
            {:else}
              <TabLoadingState label="Variant browser" failed={panelFailed("browser")} onRetry={() => retryDeferredPanel("browser")} />
            {/if}
          {:else if activeTab === "mcp"}
            {#if deferredPanels.mcp}
              {@const McpPanel = deferredPanels.mcp}
              <McpPanel {appPaths} />
            {:else}
              <TabLoadingState label="MCP Integration" failed={panelFailed("mcp")} onRetry={() => retryDeferredPanel("mcp")} />
            {/if}
          {:else if activeTab === "agent"}
            {#if deferredPanels.agent}
              {@const AgentResearchPanel = deferredPanels.agent}
              <AgentResearchPanel
                {selectedSample}
                {generatedReport}
                bind:ollamaUrl={aiOllamaUrl}
                bind:ollamaToken={aiOllamaToken}
                bind:selectedModel={aiSelectedModel}
              />
            {:else}
              <TabLoadingState label="Research Agent" failed={panelFailed("agent")} onRetry={() => retryDeferredPanel("agent")} />
            {/if}
          {:else if activeTab === "research"}
            {#if deferredPanels.research}
              {@const ResearchPanel = deferredPanels.research}
              <ResearchPanel
                {selectedSample}
                bind:ollamaUrl={aiOllamaUrl}
                bind:ollamaToken={aiOllamaToken}
                bind:job={researchJob}
                onShowDatabases={() => selectTab("databases")}
              />
            {:else}
              <TabLoadingState label="Vector Research" failed={panelFailed("research")} onRetry={() => retryDeferredPanel("research")} />
            {/if}
          {:else if activeTab === "ai"}
            {#if deferredPanels.ai}
              {@const AiAssistantPanel = deferredPanels.ai}
              <AiAssistantPanel
                {selectedSample}
                {generatedReport}
                bind:profileContext
                onOpenContext={() => selectTab("context")}
                bind:ollamaUrl={aiOllamaUrl}
                bind:ollamaToken={aiOllamaToken}
                bind:selectedModel={aiSelectedModel}
                bind:messages={aiMessages}
                bind:selectedPacks={aiSelectedPacks}
                bind:onlyActiveFindings={aiOnlyActiveFindings}
                bind:temperature={aiTemperature}
                bind:initialSearchQuery={aiInitialSearchQuery}
                bind:activeView={aiActiveView}
                onNavigateToVariant={navigateToVariant}
              />
            {:else}
              <TabLoadingState label="Ask AI" failed={panelFailed("ai")} onRetry={() => retryDeferredPanel("ai")} />
            {/if}
          {/if}
        </div>
      {/if}
      {#if selectedSample !== null}
        <footer class="app-reference-note" role="note">
          DNA associations are possibilities, not diagnoses or prescriptions. Do not start, stop, or change a medicine based on DNA alone. Use them to guide questions and tests, and review decisions with a qualified healthcare professional.
        </footer>
      {/if}
      {/if}
    </main>
  {/snippet}
</AppShell>

<GlobalDialogs />

<style>
  .liftover-required-state {
    width: min(100%, 52rem);
    margin: 0 auto 1rem;
    padding: clamp(1rem, 2vw, 1.4rem);
    box-sizing: border-box;
    border: 1px solid var(--status-warning-border);
    border-radius: 0.9rem;
    background: var(--status-warning-bg);
    color: var(--status-warning-text);
  }

  .liftover-required-state h2 {
    color: var(--text-primary);
  }

  .liftover-required-state p {
    margin: 0.35rem 0 0;
    color: var(--text-secondary);
    font-size: var(--ds-fs-body);
    line-height: 1.5;
  }

  .liftover-required-state {
    margin-top: clamp(1.5rem, 5vh, 4rem);
    text-align: center;
  }

  .liftover-required-kicker {
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
  }

  .liftover-required-state h2 {
    margin: 0.45rem 0 0;
    font-size: clamp(1.35rem, 2.5vw, 1.8rem);
  }

  .liftover-required-state p {
    max-width: 40rem;
    margin-right: auto;
    margin-left: auto;
  }

  .liftover-required-state .liftover-required-note {
    margin-top: 0.75rem;
    font-size: var(--ds-fs-small);
  }

  .liftover-required-state button {
    margin-top: 1rem;
  }

  .sex-summary {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ds-s-1) var(--ds-s-2);
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
  }

  .sex-badge {
    display: inline-block;
    padding: 2px var(--ds-s-3);
    border: 1px solid var(--border-color);
    border-radius: var(--ds-r-pill);
    background: var(--surface-subtle);
    color: var(--text-primary);
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
    line-height: 1.4;
  }

  .sex-summary-source {
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
  }

  .sex-edit-btn {
    min-height: 32px;
    padding: var(--ds-s-1) var(--ds-s-2);
    border: 0;
    border-radius: var(--ds-r-sm);
    background: transparent;
    color: var(--accent-bright);
    font: inherit;
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }

  .sex-edit-btn:hover {
    background: var(--control-hover-bg);
  }

  .sex-edit-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }
</style>
