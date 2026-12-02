<!-- ./src/routes/+page.svelte -->
<script lang="ts">
  import { onMount } from "svelte";
  import { listen } from "@tauri-apps/api/event";
  import { isTauri } from "@tauri-apps/api/core";

  // API wrappers
  import {
    selectFile,
    checkChainStatus,
    downloadChain as apiDownloadChain,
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
  import Sidebar from "#lib/components/sidebar/Sidebar.svelte";
  import EmptyState from "#lib/components/common/EmptyState.svelte";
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
  import { formatGeneticSexLabel, formatProfileSexLabel } from "#lib/utils/uiLabels.js";
  import {
    hasSeenReproductiveContextPrompt,
    markReproductiveContextPromptSeen,
  } from "#lib/utils/reproductiveContext.js";
  import type { Component } from "svelte";

  // Stylesheet imports
  import "#lib/styles/theme.css";
  import "#lib/styles/motion.css";
  import "#lib/styles/print.css";
  import "#lib/styles/components/context-panel.css";

  import type { GenomeSample, AppPaths, AppBootstrapStatus, GeneratedReport, NormalizedReport, DbSnpRecord, GenomeImportPreview, ReportGenerationProgress } from "#lib/types/genomics.js";
  import type { ResourceSyncTelemetry } from "#lib/utils/resourceSyncTelemetry.js";
  import { REFERENCE_CATALOG_IDS } from "#lib/utils/primaryCatalogs.js";
  import { countFreshInstalledUpdates } from "#lib/utils/offlineUpdates.js";
  import type { VariantNavTarget } from "#lib/constants/traitCategories.js";
  import {
    EMPTY_PROFILE_CONTEXT,
    loadProfileContext,
    saveProfileContext,
    type BiologicalSexOverride,
    type ProfileContext,
  } from "#lib/utils/profileContext.js";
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

  let pendingReportJump = $state("");
  let activeTab = $state("report"); // report | plan | context | diary | map | discovery | help | legal | browser | mcp | agent | research | ai | connections
const NAV_LAST_TAB_PREFIX = "genomics_caddy_last_tab_";

  /** Five task-first destinations plus a quiet "More"; every tab id stays routable. */
  const NAV_GROUPS = [
    { id: "report", label: "Report", tabs: [{ id: "report", label: "Trait Report" }] },
    { id: "plan", label: "Plan", tabs: [{ id: "plan", label: "Plan" }] },
    { id: "ai", label: "Ask AI", tabs: [{ id: "ai", label: "AI Consultation" }] },
    {
      id: "explore",
      label: "Explore",
      tabs: [
        { id: "discovery", label: "Discovery" },
        { id: "map", label: "Chromosome Map" },
        { id: "browser", label: "Raw Browser" },
        { id: "research", label: "Vector Research" },
        { id: "agent", label: "Research Agent" },
      ],
    },
    {
      id: "profile",
      label: "Profile",
      tabs: [
        { id: "context", label: "Context" },
        { id: "diary", label: "Diary" },
      ],
    },
    {
      id: "more",
      label: "More",
      tabs: [
        { id: "help", label: "Help" },
        { id: "connections", label: "Connections" },
        { id: "mcp", label: "MCP Integration" },
        { id: "legal", label: "Legal & Privacy" },
      ],
    },
  ] as const;

  let activeGroup = $derived(NAV_GROUPS.find((g) => g.tabs.some((t) => t.id === activeTab)));

  type DeferredPanel = Component<Record<string, unknown>>;
  let deferredPanels = $state<Record<string, DeferredPanel>>({});
  let deferredPanelLoading = $state<string | null>(null);
  let deferredPanelErrors = $state<Record<string, string>>({});

  async function loadDeferredPanel(tab: string): Promise<void> {
    if (deferredPanels[tab] || deferredPanelLoading === tab) return;
    const deferredTabs = new Set([
      "report",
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
      if (module) deferredPanels[tab] = module.default as DeferredPanel;
    } catch (error) {
      deferredPanelErrors[tab] = error instanceof Error ? error.message : String(error);
    } finally {
      if (deferredPanelLoading === tab) deferredPanelLoading = null;
    }
  }

  $effect(() => {
    void loadDeferredPanel(activeTab);
  });

  function deferredPanelStatus(tab: string, label: string): string {
    if (deferredPanelErrors[tab] && deferredPanelLoading === null) {
      return `Could not load ${label}. Select it again to retry.`;
    }
    return `Loading ${label}…`;
  }

  $effect(() => {
    const contextKey = selectedSample?.id == null ? "none" : String(selectedSample.id);
    if (loadedProfileContextKey === contextKey) return;
    loadedProfileContextKey = contextKey;
    profileContext = loadProfileContext(selectedSample?.id);
  });

function selectTab(tab: string) {
    activeTab = tab;
    const group = NAV_GROUPS.find((g) => g.tabs.some((t) => t.id === tab));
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

  function openGroup(group: (typeof NAV_GROUPS)[number]) {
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

  function onGroupKeydown(e: KeyboardEvent) {
    const i = NAV_GROUPS.findIndex((g) => g.id === activeGroup?.id);
    if (i < 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      openGroup(NAV_GROUPS[(i + 1) % NAV_GROUPS.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      openGroup(NAV_GROUPS[(i - 1 + NAV_GROUPS.length) % NAV_GROUPS.length]);
    }
  }


  let generatedReport = $state<GeneratedReport | null>(null);
  let rawReport = $state<NormalizedReport | null>(null);
  let isGeneratingReport = $state(false);
  let reportProgress = $state<ReportGenerationProgress | null>(null);
  let reportProgressSampleId = $state<number | null>(null);
  let reportError = $state("");
  let reportRequestGeneration = 0;
  // While the startup report is generating, show the backend's live status instead of a static line.
  let overlayMessage = $derived(
    bootstrapPhase === "report" && reportProgress?.status ? reportProgress.status : bootstrapMessage,
  );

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
  let offlineStatusForWelcome = $state<import("#lib/types/research.js").OfflineUpdateCheck | null>(null);
  let offlineStatusFreshForWelcome = $state(false);
  let referenceCatalogSetup = $derived.by(() => {
    const status = offlineStatusForWelcome;
    if (!status) return null;
    const assets = new Map(status.tiers.flatMap((tier) => tier.assets).map((asset) => [asset.asset_id, asset]));
    let notDownloaded = 0;
    let notIndexed = 0;
    for (const id of REFERENCE_CATALOG_IDS) {
      const asset = assets.get(id);
      if (!asset?.local_present) notDownloaded += 1;
      else if (asset.row_count <= 0) notIndexed += 1;
    }
    return { notDownloaded, notIndexed, needsAttention: notDownloaded + notIndexed };
  });
  let missingReferenceCatalogCount = $derived(referenceCatalogSetup?.needsAttention ?? null);
  let availableReferenceCatalogUpdates = $derived(
    countFreshInstalledUpdates(offlineStatusForWelcome, offlineStatusFreshForWelcome, REFERENCE_CATALOG_IDS),
  );
  let sidebarApi = $state<{
    syncAllMissing: () => Promise<void>;
    openSettings: () => void;
  } | null>(null);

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
    void browseFile();
  }

  function handleWelcomeDownloadDatabases() {
    // Progress is shown by the startup overlay; Settings stays closed.
    sidebarApi?.syncAllMissing();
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
      stopResearchEventListeners();
    };
  });

  async function runBootstrap() {
    isBootstrapping = true;
    bootstrapPhase = "db";
    bootstrapMessage = DB_TICKER_MESSAGES[0];
    bootstrapError = "";

    const { pendingSample } = await runPageBootstrap({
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
      warmReport,
    });

    if (pendingSample) {
      selectedSample = pendingSample;
      // warmReport was already called inside bootstrap — only re-trigger if it
      // failed to produce a report (e.g. due to an error path that cleared the state).
      if (isChainDownloaded && !generatedReport && !isGeneratingReport) {
        void triggerReport();
      }
    }
    isBootstrapping = false;
    if (pendingSample) maybeOfferUnknownSexSelection(pendingSample, generatedReport != null);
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
      selectedSampleId: selectedSample?.id ?? null,
      onConfirmationRequired: (onConfirm, replacingExisting) => {
        pendingImportConfirmation = onConfirm;
        importReplacingExisting = replacingExisting;
      },
      onState: (patch) => {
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
        if (patch.filePath !== undefined) filePath = patch.filePath;
        if (patch.sampleNameInput !== undefined) sampleNameInput = patch.sampleNameInput;
      },
      refreshSamples: async () => {
        // Refresh without selecting the first row implicitly. The import
        // waterfall selects and warms the exact returned profile next.
        const loaded = await fetchSamples();
        samples = loaded;
        return loaded;
      },
      selectSample,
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
  }

  function continueToImportedReport() {
    isImportPreparing = false;
    isImporting = false;
    importPhase = "idle";
    importFailedStep = null;
    importOverlayDismissed = true;
  }

  async function warmReport(sampleId: number) {
    const generation = ++reportRequestGeneration;
    await runWarmReport({
      sampleId,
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

  async function triggerReport() {
    if (!isChainDownloaded) return;
    await runTriggerReport({ selectedSample, generatedReport, warmReportFn: warmReport });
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
    onContinue={() => {
      importOverlayDismissed = true;
    }}
  />
{:else if showBootstrapOverlay}
  <BootstrapOverlay
    phase={bootstrapPhase}
    message={overlayMessage}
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

<AppShell>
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
      onOfflineStatusChange={(status, fresh) => {
        offlineStatusForWelcome = status;
        offlineStatusFreshForWelcome = fresh;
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
    <main class="main-content">
      <!-- The startup helix animates on the same main thread that renders the report, so
           keep the workspace out of the DOM until the overlay is gone; otherwise the helix
           freezes while the report paints behind it. -->
      {#if !isBootstrapping}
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
      {:else if selectedSample === null}
        {#if activeTab === "help"}
          <div class="welcome-help-return">
            <button type="button" class="btn btn-secondary btn-sm" onclick={() => activeTab = "report"}>← Back to welcome</button>
          </div>
          {#if deferredPanels.help}
            {@const WelcomeHelpPanel = deferredPanels.help}
            <WelcomeHelpPanel />
          {:else}
            <div class="tab-loading-state" role="status">{deferredPanelStatus("help", "Help & app info")}</div>
          {/if}
        {:else}
          <EmptyState
            {appPaths}
            offlineStatus={offlineStatusForWelcome}
            offlineStatusFresh={offlineStatusFreshForWelcome}
            {isChainDownloaded}
            {runtimeAvailable}
            onImportGenome={handleWelcomeImport}
            onDownloadDatabases={handleWelcomeDownloadDatabases}
            onOpenSettings={() => sidebarApi?.openSettings()}
            onDownloadChain={downloadChain}
            onOpenHelp={() => activeTab = "help"}
          />
        {/if}
      {:else}
        {#if !isChainDownloaded}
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
        {#if missingReferenceCatalogCount !== null && missingReferenceCatalogCount > 0}
          <section class="catalog-reminder" role="status" aria-live="polite">
            <div>
              <strong>{missingReferenceCatalogCount} of {REFERENCE_CATALOG_IDS.length} reference catalogs need setup</strong>
              <p>{#if referenceCatalogSetup?.notDownloaded}{referenceCatalogSetup.notDownloaded} not downloaded.{/if}{#if (referenceCatalogSetup?.notDownloaded ?? 0) > 0 && (referenceCatalogSetup?.notIndexed ?? 0) > 0}{' '}{/if}{#if referenceCatalogSetup?.notIndexed}{referenceCatalogSetup.notIndexed} downloaded but not indexed.{/if}{' '}Ready catalogs add ClinVar, GWAS, ClinPGx, ClinGen, MANE, and dbSNP results. DNA stays local during catalog downloads.</p>
            </div>
            <div class="catalog-reminder-actions">
              {#if (referenceCatalogSetup?.notDownloaded ?? 0) > 0}
                <button type="button" class="btn btn-secondary btn-sm" disabled={!runtimeAvailable || isResourceSyncing} onclick={handleWelcomeDownloadDatabases}>
                  {isResourceSyncing ? 'Downloading…' : 'Download missing catalogs'}
                </button>
              {/if}
              {#if (referenceCatalogSetup?.notIndexed ?? 0) > 0}
                <button type="button" class="btn btn-secondary btn-sm" disabled={!runtimeAvailable} onclick={() => sidebarApi?.openSettings()}>
                  Review indexing
                </button>
              {/if}
            </div>
          </section>
        {/if}
        {#if availableReferenceCatalogUpdates > 0}
          <section class="catalog-reminder catalog-update-reminder" role="status" aria-live="polite">
            <div>
              <strong>{availableReferenceCatalogUpdates} newer reference catalog {availableReferenceCatalogUpdates === 1 ? 'version is' : 'versions are'} available</strong>
              <p>The app checks for catalog changes at launch, periodically, and after network access returns. Your installed local data stays available until you choose to update it.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" disabled={!runtimeAvailable} onclick={() => sidebarApi?.openSettings()}>
              Review catalog updates
            </button>
          </section>
        {/if}
        <header class="content-header">
          <div class="content-header-top">
            <div class="profile-summary">
              <h2>Profile: {selectedSample.name}</h2>
              <div class="sex-summary">
                <span class="sex-summary-value">
                  Sex: <strong>{headerProfileSex}</strong>
                  <span class="sex-summary-source">{headerProfileSexIsManual ? "set by you" : "from DNA"}</span>
                </span>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm sex-change-btn"
                  aria-haspopup="dialog"
                  aria-label="Edit profile sex"
                  onclick={() => {
                    if (selectedSample) openSexDialog(selectedSample);
                  }}
                >
                  ✎ Edit sex
                </button>
              </div>
            </div>
<div class="tabs" role="tablist" aria-label="Primary views">
              {#each NAV_GROUPS as group (group.id)}
                {@const single = group.tabs.length === 1}
                {@const groupActive = activeGroup?.id === group.id}
                <button
                  type="button"
                  class="tab-btn"
                  class:active={groupActive}
                  role="tab"
                  id={single ? `tab-${group.tabs[0].id}` : `group-${group.id}`}
                  aria-selected={groupActive}
                  aria-controls={single ? `panel-${group.tabs[0].id}` : groupActive ? "nav-subtabs" : undefined}
                  tabindex={groupActive ? 0 : -1}
                  onclick={() => openGroup(group)}
                  onkeydown={onGroupKeydown}
                >
                  {group.label}
                  {#if group.id === "explore" && researchJob?.status === "running" && researchJob.loop_active !== false}
                    <span class="tab-status-pill running">{researchJob.enriched_count}/{researchJob.total_markers}</span>
                  {:else if group.id === "explore" && (researchJob?.status === "paused" || researchJob?.status === "running")}
                    <span class="tab-status-pill paused">{researchJob.status === "paused" ? "paused" : "interrupted"}</span>
                  {/if}
                </button>
              {/each}
            </div>
          </div>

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

        <div class="tab-content" role="tabpanel" id="panel-{activeTab}" aria-labelledby="tab-{activeTab}">
          {#if activeTab === "report"}
            {#if deferredPanels.report}
              {@const ReportPanel = deferredPanels.report}
              <ReportPanel
                {generatedReport}
                {rawReport}
                {isGeneratingReport}
                {reportProgress}
                {selectedSample}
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
              <div class="tab-loading-state" role="status">{deferredPanelStatus("report", "Trait Report")}</div>
            {/if}
          {:else if activeTab === "plan"}
            {#if deferredPanels.plan}
              {@const PlanPanel = deferredPanels.plan}
              <PlanPanel
                {generatedReport}
                {isGeneratingReport}
                onViewProof={(linkId: string) => {
                  pendingReportJump = linkId;
                  selectTab("report");
                }}
                onOpenReport={() => selectTab("report")}
              />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("plan", "Plan")}</div>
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
              <div class="tab-loading-state" role="status">{deferredPanelStatus("context", "Context")}</div>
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
              <div class="tab-loading-state" role="status">{deferredPanelStatus("diary", "Diary")}</div>
            {/if}
          {:else if activeTab === "map"}
            {#if deferredPanels.map}
              {@const GenomeMapPanel = deferredPanels.map}
              <GenomeMapPanel {selectedSample} {generatedReport} focusRsid={mapFocusRsid} onNavigateToVariant={navigateToVariant} />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("map", "Chromosome Map")}</div>
            {/if}
          {:else if activeTab === "discovery"}
            {#if deferredPanels.discovery}
              {@const DiscoveryPanel = deferredPanels.discovery}
              <DiscoveryPanel
                {selectedSample}
                onNavigate={(rsid: string) => navigateToVariant(rsid, "report")}
              />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("discovery", "Discovery")}</div>
            {/if}
          {:else if activeTab === "help"}
            {#if deferredPanels.help}
              {@const HelpPanel = deferredPanels.help}
              <HelpPanel />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("help", "Help & app info")}</div>
            {/if}
          {:else if activeTab === "legal"}
            {#if deferredPanels.legal}
              {@const LegalPrivacyPanel = deferredPanels.legal}
              <LegalPrivacyPanel {selectedSample} />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("legal", "Legal & Privacy")}</div>
            {/if}
          {:else if activeTab === "connections"}
            {#if deferredPanels.connections}
              {@const ConnectionsPanel = deferredPanels.connections}
              <ConnectionsPanel
                bind:ollamaUrl={aiOllamaUrl}
                bind:ollamaToken={aiOllamaToken}
              />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("connections", "Connections")}</div>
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
              <div class="tab-loading-state" role="status">{deferredPanelStatus("browser", "Variant browser")}</div>
            {/if}
          {:else if activeTab === "mcp"}
            {#if deferredPanels.mcp}
              {@const McpPanel = deferredPanels.mcp}
              <McpPanel {appPaths} />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("mcp", "MCP Integration")}</div>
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
              <div class="tab-loading-state" role="status">{deferredPanelStatus("agent", "Research Agent")}</div>
            {/if}
          {:else if activeTab === "research"}
            {#if deferredPanels.research}
              {@const ResearchPanel = deferredPanels.research}
              <ResearchPanel
                {selectedSample}
                bind:ollamaUrl={aiOllamaUrl}
                bind:ollamaToken={aiOllamaToken}
                bind:job={researchJob}
              />
            {:else}
              <div class="tab-loading-state" role="status">{deferredPanelStatus("research", "Vector Research")}</div>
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
              <div class="tab-loading-state" role="status">{deferredPanelStatus("ai", "AI Consultation")}</div>
            {/if}
          {/if}
        </div>
        {/if}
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
  .catalog-reminder,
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

  .catalog-reminder {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  .catalog-reminder-actions {
    display: flex;
    flex: 0 0 auto;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .catalog-reminder strong,
  .liftover-required-state h2 {
    color: var(--text-primary);
  }

  .catalog-reminder p,
  .liftover-required-state p {
    margin: 0.35rem 0 0;
    color: var(--text-secondary);
    font-size: 0.86rem;
    line-height: 1.5;
  }

  .liftover-required-state {
    margin-top: clamp(1.5rem, 5vh, 4rem);
    text-align: center;
  }

  .liftover-required-kicker {
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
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
    font-size: 0.78rem;
  }

  .liftover-required-state button {
    margin-top: 1rem;
  }

  @media (max-width: 700px) {
    .catalog-reminder {
      align-items: stretch;
      flex-direction: column;
    }

    .catalog-reminder-actions {
      justify-content: flex-start;
    }
  }

  .sex-summary {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-secondary);
  }

  .sex-summary-value strong {
    color: var(--text-primary);
  }

  .sex-summary-source {
    margin-left: 0.35rem;
    font-size: 0.8em;
    color: var(--text-secondary);
    opacity: 0.8;
  }
</style>
