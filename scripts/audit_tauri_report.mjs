#!/usr/bin/env node
/*
Purpose: Exercise the running Tauri desktop report through its local UI bridge.
How to run: `pnpm run audit:tauri-ui` while `pnpm run tauri:dev` is running.
Outputs: Aggregate-only desktop mode, geometry, sex-label, medication-surface, public-copy, and rendered-theme contrast checks.
Privacy: Never prints sample names, genotype calls, technical disclosures, or raw UI text.
*/

import { setTimeout as sleep } from "node:timers/promises";

import { resolveAgentUiEndpoint } from "./lib/agentUiEndpoint.mjs";

let baseUrl = "";
let bridgeToken = "";
const timeoutMs = parsePositiveInteger(process.env.GENOMICS_TAURI_AUDIT_TIMEOUT_MS, 120_000);
const requireCatalogAssociations = process.env.GENOMICS_TAURI_REQUIRE_CATALOG_ASSOCIATIONS === "1";
const pollMs = 500;
const requestedViewportWidth = parsePositiveInteger(process.env.GENOMICS_TAURI_AUDIT_WIDTH, 0);
const requestedViewportHeight = parsePositiveInteger(
  process.env.GENOMICS_TAURI_AUDIT_HEIGHT,
  requestedViewportWidth > 0 ? Math.max(720, Math.round(requestedViewportWidth * 0.5625)) : 0,
);

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(bridgeToken ? { "X-Genomics-Agent-Ui-Token": bridgeToken } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.text();
  let payload;
  try {
    payload = body ? JSON.parse(body) : null;
  } catch {
    throw new Error(`Bridge returned non-JSON data for ${path}`);
  }
  if (!response.ok) {
    throw new Error(`Bridge request failed for ${path} (HTTP ${response.status})`);
  }
  return payload;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function layoutOf(snapshot) {
  assert(snapshot && typeof snapshot === "object", "Bridge snapshot is not an object");
  assert(snapshot.layout && typeof snapshot.layout === "object", "Bridge snapshot has no layout metrics");
  return snapshot.layout;
}

function validateDesktopSnapshot(snapshot, expectedMode) {
  assert(snapshot.hasReport === true, "Report is not ready");
  const rawSex = String(snapshot.sample?.genetic_sex || "");
  const sexMatch = rawSex.match(/^(Male|Female|Unknown|Uncertain)\b/i);
  assert(sexMatch, "Report did not expose a supported concise biological sex label");
  const sex = sexMatch[1][0].toUpperCase() + sexMatch[1].slice(1).toLowerCase();

  const layout = layoutOf(snapshot);
  assert(layout.activePresentationMode === expectedMode, `Expected ${expectedMode} mode`);
  assert(layout.viewportWidth > 0 && layout.viewportHeight > 0, "Desktop viewport is unavailable");
  assert(layout.documentScrollWidth <= layout.documentClientWidth + 1, "Desktop document overflows horizontally");
  if (layout.mainContentWidth !== null && layout.mainContentScrollWidth !== null) {
    assert(
      layout.mainContentScrollWidth <= layout.mainContentWidth + 1,
      "Desktop report content overflows horizontally"
    );
  }
  const sidebarVisible = (layout.sidebarWidth ?? 0) > 0;
  if (layout.profileNameCount > 0 && sidebarVisible) {
    assert(
      layout.profileNameMinWidth !== null && layout.profileNameMinWidth >= 80,
      "Active profile names do not have a readable sidebar text region",
    );
  }
  assert(layout.overflowingElements.length === 0, "Desktop bridge reported overflowing elements");
  assert(layout.focusControlOverlapsContent === false, "Focus Report control overlaps the first content block");
  if (layout.focusControlBottom !== null && layout.firstContentTop !== null) {
    assert(layout.focusControlBottom <= layout.firstContentTop, "Focus Report control is not above the first content block");
    assert(
      layout.firstContentTop - layout.focusControlBottom >= 4,
      "Focus Report control has no visual separation from the first content block",
    );
  }
  assert(layout.settingsButtonInSidebarFooter === true, "Settings button is not in the sidebar footer");
  assert(layout.topToolbarPresent === false, "Redundant top report toolbar is still present");
  assert(layout.themeMenuOpen === false, "Theme control still exposes a popover menu");
  assert(layout.appContextMenuInstalled === true, "Application context menu is not installed in the desktop app");
  if (sidebarVisible) {
    assert(layout.sidebarFocusControlInsideSidebar === true, "Sidebar hide control is not contained by the sidebar");
    assert(layout.sidebarFocusControlOverlapsBrand === false, "Sidebar hide control overlaps the sidebar brand");
    if (layout.sidebarFocusControlTop !== null) {
      assert(layout.sidebarFocusControlTop <= 24, "Sidebar hide control is not anchored near the sidebar top");
    }
    if (layout.sidebarFocusControlRightGap !== null) {
      assert(layout.sidebarFocusControlRightGap >= 4 && layout.sidebarFocusControlRightGap <= 20, "Sidebar hide control is not aligned to the sidebar edge");
    }
  } else if (layout.viewportWidth <= 720) {
    assert(layout.mobileDataControlsTogglePresent === true, "Mobile layout hides the data sidebar without exposing its launcher");
  }
  assert(layout.actionQueueItemCount <= 9, "Action queue exceeds the nine-item desktop contract");
  if (expectedMode === "simple" && layout.actionQueueItemCount > 0) {
    // Ranks arrive in on-screen reading order and must read 1, 2, 3... top to bottom (not sorted here).
    const actionQueueRanks = Array.isArray(layout.actionQueueRanks) ? [...layout.actionQueueRanks] : [];
    assert(
      actionQueueRanks.length === layout.actionQueueItemCount &&
        actionQueueRanks.every((rank, index) => rank === index + 1),
      "Simple action queue ranks are missing, duplicated, or not sequential in reading order",
    );
    assert(
      Array.isArray(layout.actionQueueConcernTones) &&
        layout.actionQueueConcernTones.length === layout.actionQueueItemCount &&
        layout.actionQueueConcernTones.every((tone) => ["high", "moderate", "low"].includes(tone)),
      "Simple action queue concern tones are missing or invalid",
    );
  }
  if (expectedMode === "simple" && layout.reportOverviewWidth !== null && layout.mainContentWidth !== null) {
    assert(
      layout.reportOverviewWidth >= Math.min(Math.round(layout.mainContentWidth * 0.9), 1100),
      "Simple report overview is not using the available desktop banner width",
    );
  }
  if (layout.actionQueueWidth !== null && layout.mainContentWidth !== null) {
    assert(layout.actionQueueWidth < layout.mainContentWidth, "Action queue still stretches across the full report pane");
  }
  if (layout.actionQueueShellWidth !== null && layout.mainContentWidth !== null) {
    assert(layout.actionQueueShellWidth < layout.mainContentWidth, "Action queue shell still stretches across the full report pane");
  }
  if (layout.actionQueueWidth !== null && layout.actionQueueItemMaxWidth !== null) {
    assert(layout.actionQueueItemMaxWidth <= layout.actionQueueWidth + 1, "Action queue item exceeds its reading surface");
  }
  if (layout.dashboardGuidanceWidth !== null && layout.mainContentWidth !== null) {
    assert(layout.dashboardGuidanceWidth < layout.mainContentWidth, "Dashboard guidance still stretches across the full report pane");
  }
  if (layout.dashboardGuidanceWidth !== null && layout.dashboardGuidanceCardMaxWidth !== null) {
    assert(
      layout.dashboardGuidanceCardMaxWidth <= layout.dashboardGuidanceWidth + 1,
      "Dashboard guidance card exceeds its measured guidance surface",
    );
  }
  if (layout.liftoverStatusHeight !== null) {
    assert(layout.liftoverStatusHeight <= 72, "Healthy Liftover status surface is too tall for the default sidebar");
  }
  if (layout.markerGridWidth !== null && layout.mainContentWidth !== null) {
    assert(layout.markerGridWidth < layout.mainContentWidth, "Finding grid still stretches across the full report pane");
  }
  if (layout.markerGridColumnCount !== null) {
    assert(layout.markerGridColumnCount <= 2, "Report finding grid exceeds the two-column desktop contract");
  }
  if (
    layout.markerGridWidth !== null &&
    layout.markerGridColumnCount !== null &&
    layout.markerGridColumnCount > 0 &&
    layout.markerCardMaxWidth !== null
  ) {
    const gap = layout.markerGridColumnGap ?? 0;
    const expectedColumnWidth = (layout.markerGridWidth - gap * (layout.markerGridColumnCount - 1)) / layout.markerGridColumnCount;
    assert(
      layout.markerCardMaxWidth <= Math.ceil(expectedColumnWidth + 1),
      "Finding card exceeds its grid column and may be spanning or stretching unexpectedly",
    );
  }

  if (expectedMode === "clinical") {
    assert(layout.clinicalTableCount === 1, "Clinical mode did not render its structured findings table");
    assert(layout.clinicalProvenanceCount === 1, "Clinical mode did not render its single provenance disclosure");
    assert(layout.markerCardCount === 0, "Clinical mode rendered duplicate marker cards");
  } else {
    assert(layout.clinicalTableCount === 0, `${expectedMode} mode rendered a clinical table`);
    assert(layout.clinicalProvenanceCount === 0, `${expectedMode} mode rendered Clinical provenance content`);
  }

  const warnings = snapshot.warningMetrics;
  assert(warnings && typeof warnings === "object", "Desktop bridge returned no warning-routing metrics");
  assert(warnings.duplicateGenericWarningPhraseCount === 0, "Visible report repeats a generic warning phrase");
  assert(warnings.reportGuideCount <= 1, "Report contains more than one interpretation guide");
  assert(warnings.footerReminderCount <= 1, "Report contains more than one shared footer reminder");
  assert(warnings.legalPrivacyPageCount === 0, "Legal & Privacy page is visible inside the Trait Report");
  if (expectedMode === "simple") {
    assert(warnings.genericWarningPhraseCount <= 2, "Simple mode exposes a generic warning wall");
  }

  if (expectedMode === "simple" && layout.markerCardCount > 0) {
    const contract = snapshot.simpleCardContract;
    assert(contract && typeof contract === "object", "Simple card contract metrics are missing");
    for (const [key, label] of [
      ["titleCount", "title"],
      ["evidenceCount", "evidence"],
    ]) {
      assert(contract[key] === contract.cardCount, `Simple cards are missing a ${label} contract surface`);
    }
    // Findings are rows; only the open one shows its content, and one opens at a time.
    assert(contract.openCardCount <= 1, "More than one Simple finding is open");
    for (const [key, label] of [
      ["signalCount", "signal"],
      ["reviewActionCount", "review-action"],
      ["detailsCount", "Details"],
      ["technicalDataCount", "Technical data"],
    ]) {
      assert(contract[key] === contract.openCardCount, `Open Simple cards are missing a ${label} contract surface`);
    }
    // Why-it-matters is omitted when it would repeat the card signal.
    assert(
      contract.whyItMattersCount <= contract.openCardCount,
      "Closed Simple findings show why-it-matters text",
    );
    // Follow-up is intentionally a section-level surface, not a repeated
    // per-card block. One section can cover many cards, and sections with no
    // concrete confirm_with route correctly have no follow-up line.
    assert(
      Number.isInteger(contract.sectionFollowUpCount) &&
        contract.sectionFollowUpCount >= 0 &&
        contract.sectionFollowUpCount <= contract.cardCount,
      "Simple section follow-up metrics are not aggregate and bounded",
    );
  }

  return {
    sex,
    markerCards: layout.markerCardCount,
    clinicalTables: layout.clinicalTableCount,
    clinicalProvenance: layout.clinicalProvenanceCount,
    columns: layout.markerGridColumnCount,
    gridWidth: layout.markerGridWidth,
    cardWidth: layout.markerCardMaxWidth,
    simpleCardContract: snapshot.simpleCardContract,
    warningMetrics: snapshot.warningMetrics,
    liftoverHeight: layout.liftoverStatusHeight,
  };
}

function validateResourceStatus(snapshot) {
  assert(
    snapshot.resourceStatus === "checking" ||
      snapshot.resourceStatus === "current" ||
      snapshot.resourceStatus === "attention" ||
      snapshot.resourceStatus === "error",
    "Settings button did not expose a settled or in-progress status category",
  );
  return snapshot.resourceStatus;
}

function validateResourceUpdatePhase(snapshot) {
  const phase = snapshot.resourceUpdatePhase;
  assert(
    phase === null || [
      "checking",
      "available",
      "downloading",
      "validating",
      "installed",
      "reloading",
      "ready",
      "attention",
      "error",
    ].includes(phase),
    "Desktop bridge returned an unknown resource update phase",
  );
  assert(phase !== "checking", "Resource update status remained in checking without reaching a terminal phase");
  if (snapshot.resourceStatus === "error") {
    assert(phase === "error", "Resource status error was not reflected by the update state machine");
  }
  return phase;
}

async function assertNoUnverifiedUpdateCopy(snapshot) {
  if (snapshot.resourceStatus !== "error" && snapshot.resourceStatus !== "attention") return;

  for (const text of ["newer remote", "Update available", "updates available"]) {
    const result = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    assert(
      result?.ok === true && result.count === 0,
      `Incomplete resource verification exposed actionable update copy: ${text}`,
    );
  }
}

async function selectTheme(label, expectedMode) {
  await clickText(label);
  const snapshot = await waitForSnapshot(
    (candidate) => candidate.themeMode === expectedMode && candidate.layout?.themeMenuOpen === false,
    `${expectedMode} theme mode`,
  );
  assert(snapshot.themeMode === expectedMode, `Expected ${expectedMode} theme mode`);
  assert(snapshot.layout?.themeMenuOpen === false, `Expected ${expectedMode} theme selection to close`);
  return snapshot;
}

function validateContrastSnapshot(contrast, theme) {
  assert(contrast && typeof contrast === "object", `${theme} contrast probe returned no metrics`);
  assert(contrast.checkedPairCount > 0, `${theme} contrast probe checked no rendered pairs`);
  assert(
    contrast.passingPairCount === contrast.checkedPairCount && contrast.failingPairCount === 0,
    `${theme} contrast probe found a low-contrast rendered pair`,
  );
  assert(contrast.minimumRatio >= 4.5, `${theme} contrast minimum is below normal-text AA`);
  return contrast;
}

async function probeContrast(theme) {
  const contrast = await request("/ui/probeContrast", {
    method: "POST",
    body: JSON.stringify({}),
  });
  return validateContrastSnapshot(contrast, theme);
}

function validateTooltipSnapshot(snapshot) {
  const tooltip = snapshot.tooltip;
  assert(tooltip && typeof tooltip === "object", "Bridge snapshot has no tooltip metrics");
  assert(tooltip.openPanelCount === 1, "Expected one open tooltip panel");
  assert(tooltip.withinViewportCount === tooltip.openPanelCount, "Tooltip panel is outside the desktop viewport");
  assert(tooltip.accessiblePanelCount === tooltip.openPanelCount, "Open tooltip lacks accessible name/description metadata");
  assert(
    tooltip.maxLeftOverflow === 0 &&
      tooltip.maxTopOverflow === 0 &&
      tooltip.maxRightOverflow === 0 &&
      tooltip.maxBottomOverflow === 0,
    "Tooltip panel exceeds the desktop viewport",
  );
}

function validateAccessibilitySnapshot(snapshot) {
  const accessibility = snapshot.accessibility;
  assert(accessibility && typeof accessibility === "object", "Bridge snapshot has no accessibility metrics");
  assert(accessibility.mainLandmarkCount === 1, "Report does not expose one main landmark");
  assert(accessibility.sidebarLandmarkCount === 1, "Data sidebar landmark is missing or unlabeled");
  assert(accessibility.labelledToolbarCount === 1, "Report toolbar is missing an accessible label");
  assert(accessibility.labelledTablistCount >= 1, "Report has no labelled tab list");
  assert(accessibility.activeTabCount === 1, "Report does not expose one selected tab");
  assert(accessibility.labelledTabpanelCount === 1, "Active report panel is missing its accessible relationship");
  assert(accessibility.labelledActionQueueCount === 1, "Action queue is missing its accessible heading relationship");
  assert(
    accessibility.sectionToggleCount === accessibility.boundSectionToggleCount,
    "At least one report section toggle points to a missing panel",
  );
  assert(
    accessibility.guidanceToggleCount === accessibility.boundGuidanceToggleCount,
    "At least one dashboard guidance toggle points to a missing panel",
  );
  assert(
    accessibility.expandedControlCount === accessibility.boundExpandedControlCount,
    "At least one expanded-state control points to a missing panel",
  );
  const mobileSidebarHidden = (snapshot.layout?.viewportWidth ?? 0) <= 720
    && snapshot.layout?.sidebarWidth === 0;
  if (mobileSidebarHidden) {
    assert(snapshot.layout?.mobileDataControlsTogglePresent === true, "Mobile data controls are not available from the report");
  } else {
    assert(accessibility.focusControlTargetsSidebar === true, "Focus Report control does not target the data sidebar");
  }
}

/** --nav-rail-width in styles/theme.css: 6rem. */
const NAV_RAIL_WIDTH = 96;

function validateFocusModeSnapshot(snapshot) {
  const layout = layoutOf(snapshot);
  assert(layout.focusMode === true, "Focus Report did not enter focus mode");
  assert(layout.sidebarWidth === 0, "Focus Report did not hide the data sidebar");
  // The navigation rail stays in focus mode (a bottom bar at 900px and below).
  const railWidth = layout.viewportWidth > 900 ? NAV_RAIL_WIDTH : 0;
  assert(Math.abs(layout.mainContentWidth + railWidth - layout.viewportWidth) <= 1, "Focus Report did not use the available desktop width");
  assert(layout.focusControlOverlapsContent === false, "Focus Report overlaps report content in focus mode");
  assert(layout.overflowingElements.length === 0, "Focus mode introduced desktop overflow");
}

async function waitForSnapshot(predicate, label, waitMs = timeoutMs) {
  const started = Date.now();
  let lastError = null;
  while (Date.now() - started < waitMs) {
    try {
      const snapshot = await request("/ui/snapshot");
      if (predicate(snapshot)) return snapshot;
    } catch (error) {
      lastError = error;
    }
    await sleep(pollMs);
  }
  const detail = lastError ? ` (${lastError.message})` : "";
  throw new Error(`Timed out waiting for ${label}${detail}`);
}

async function prepareRequestedViewport() {
  if (!requestedViewportWidth) return;
  const result = await request("/ui/resize", {
    method: "POST",
    body: JSON.stringify({ width: requestedViewportWidth, height: requestedViewportHeight }),
  });
  assert(result?.ok === true, "Could not resize the Tauri window for the requested desktop audit width");
  await waitForSnapshot(
    (snapshot) => {
      const width = snapshot.layout?.viewportWidth;
      const mobileSidebarSettled = requestedViewportWidth <= 720
        && snapshot.layout?.sidebarWidth === 0
        && snapshot.layout?.mobileDataControlsTogglePresent === true;
      const sidebarSettled = mobileSidebarSettled || snapshot.layout?.profileNameCount === 0 || (
        (snapshot.layout?.sidebarWidth ?? 0) > 0 &&
        (snapshot.layout?.profileNameMinWidth ?? 0) >= 80
      );
      return Number.isFinite(width) && Math.abs(width - requestedViewportWidth) <= 80 && sidebarSettled;
    },
    `${requestedViewportWidth}px desktop viewport`,
  );
}

async function clickText(text) {
  const result = await request("/ui/clickText", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
  assert(result?.ok === true, `Could not activate ${text}`);
}

async function focusText(text) {
  const result = await request("/ui/focusText", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
  assert(result?.ok === true, `Could not focus ${text}`);
}

async function pressKey(key) {
  const result = await request("/ui/pressKey", {
    method: "POST",
    body: JSON.stringify({ key }),
  });
  assert(result?.ok === true, `Could not press ${key}`);
}

async function waitForMode(mode) {
  return waitForSnapshot(
    (snapshot) => {
      const layout = snapshot.layout;
      if (layout?.activePresentationMode !== mode) return false;
      return mode === "clinical" ? layout.clinicalTableCount === 1 : layout.clinicalTableCount === 0;
    },
    `${mode} mode and settled report structure`,
  );
}

async function assertNoRedundantPublicCopy() {
  const result = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Evidence sources available" }),
  });
  assert(result?.ok === true && result.count === 0, "Redundant generic evidence warning is visible in the report");

  const genericFollowUp = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Review the suggested follow-up." }),
  });
  assert(
    genericFollowUp?.ok === true && genericFollowUp.count === 0,
    "Generic follow-up copy is visible instead of an authored next step",
  );

  const genericConfirmation = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Consider clinical confirmation." }),
  });
  assert(
    genericConfirmation?.ok === true && genericConfirmation.count === 0,
    "Generic confirmation copy is visible instead of an authored confirmation step",
  );
}

async function assertAllergySurface() {
  const dnaContext = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Matched pathways" }),
  });
  if (dnaContext?.ok === true && dnaContext.count === 0) {
    const toggle = await request("/ui/clickText", {
      method: "POST",
      body: JSON.stringify({ text: "Allergy & sensitivity map" }),
    });
    assert(toggle?.ok === true, "Could not expand the allergy and sensitivity map for verification");
    await sleep(100);
  }

  for (const text of [
    "Allergy & sensitivity map",
    "Matched pathways",
  ]) {
    const result = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    assert(result?.ok === true && result.count > 0, `Allergy surface is missing ${text}`);
  }

  for (const text of [
    "Allergy & exposure",
    "Exposure history checklist",
    "almond, walnut, pecan, cashew, pistachio",
    "honeybee or bumblebee sting",
    "cold air, water, or cold objects",
    "sunlight or photosensitive rash",
  ]) {
    const result = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    assert(result?.ok === true && result.count === 0, `Non-DNA allergy checklist content is visible: ${text}`);
  }

  const showMore = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Show more" }),
  });
  assert(showMore?.ok === true && showMore.count === 0, "Allergy and dietary surfaces still use Show more truncation");
}

/** A view is built when it is first shown, so show each one before looking inside it; end where a report opens. */
async function buildEveryReportView() {
  for (const view of ["Health & medicines", "Food & movement", "All findings", "Overview"]) {
    await clickText(view);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}

async function assertReportOrganization() {
  for (const text of [
    // The view bar (reportViews.ts) is the one way to move between report areas.
    "Overview",
    "Health & medicines",
    "Food & movement",
    "All findings",
    "All markers by area",
    "Explore all health areas",
  ]) {
    const result = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    assert(result?.ok === true && result.count > 0, `Report organization is missing ${text}`);
  }
}

// The ranked summary is the Overview, the view a report opens on, so it must be on screen, bounded and honest.
function assertSummaryPresentation(metrics) {
  assert(metrics && typeof metrics === "object", "Snapshot has no Your summary metrics");
  assert(metrics.summaryPresent === true, "The ranked summary is not rendered on the Overview");
  assert(metrics.concernCount >= 0 && metrics.concernCount <= 5, `Your summary shows ${metrics.concernCount} concerns (expected 0 to 5)`);
  assert(metrics.overflowCount === 0, "A Your summary card or food row overflows its container");
  assert(metrics.confidenceChipsWithoutText === 0, "A Your summary confidence chip has no text label (never color only)");
  assert(metrics.disclosureWithoutAriaExpanded === 0, "A Your summary disclosure is missing aria-expanded");
  return metrics;
}

async function assertMedicationSurface() {
  const pathwayHeader = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Medication pathways" }),
  });
  assert(pathwayHeader?.ok === true && pathwayHeader.count > 0, "Medication pathway surface is missing");

  let pathwayIntro = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "DNA-linked medication and treatment topics found in this report." }),
  });
  if (pathwayIntro?.ok === true && pathwayIntro.count === 0) {
    const toggle = await request("/ui/clickText", {
      method: "POST",
      body: JSON.stringify({ text: "Medication pathways" }),
    });
    assert(toggle?.ok === true, "Could not expand the medication pathway surface for verification");
    await sleep(100);
    pathwayIntro = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text: "DNA-linked medication and treatment topics found in this report." }),
    });
  }
  assert(pathwayIntro?.ok === true && pathwayIntro.count > 0, "Medication pathway surface has no DNA-linked intro");

  for (const text of ["Ask for / record", "Do not do from raw DNA", "PGx completeness check"]) {
    const result = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    assert(result?.ok === true && result.count === 0, `Generic medication boilerplate is visible: ${text}`);
  }
}

async function setRecommendationPanel(label, key, expanded) {
  const current = await waitForSnapshot(
    (snapshot) => typeof snapshot.recommendationMetrics?.[key] === "boolean",
    `${label} panel state`,
  );
  if (current.recommendationMetrics[key] !== expanded) {
    await clickText(label);
    await waitForSnapshot(
      (snapshot) => snapshot.recommendationMetrics?.[key] === expanded,
      `${label} panel ${expanded ? "opening" : "closing"}`,
    );
  }
}

async function assertRecommendationPresentation(initialMetrics) {
  const panelTargets = [
    ["Food ideas", "foodPanelExpanded"],
    ["Supplement ideas", "supplementPanelExpanded"],
  ].filter(([, key]) => typeof initialMetrics?.[key] === "boolean");

  try {
    for (const [label, key] of panelTargets) {
      await setRecommendationPanel(label, key, true);
    }

    const snapshot = await waitForSnapshot(
      (candidate) => candidate.recommendationMetrics?.foodPanelExpanded === true ||
        candidate.recommendationMetrics?.supplementPanelExpanded === true,
      "expanded food or supplement recommendation content",
    );
    const metrics = snapshot.recommendationMetrics;
    const tileCount = metrics.foodTileCount + metrics.supplementTileCount;
    assert(tileCount > 0, "Food and supplement panels opened but no recommendation tiles rendered");
    assert(metrics.readingOrderValid, "A recommendation does not place instruction, evidence, and genes in the intended order");
    assert(metrics.tileOverflowCount === 0, "A food or supplement recommendation tile overflows its bounded card");
    if (metrics.geneToneWarmAmber !== null) {
      assert(metrics.geneToneWarmAmber, "Gene references are not rendered in the expected warm amber tone");
      assert(metrics.geneTextQuieterThanInstruction, "Gene references are not visually quieter than recommendation instructions");
    }
    if (metrics.actionCount > 0) {
      assert(metrics.themedActionCount === metrics.actionCount, "A View DNA basis action is not using the themed control style");
    }
    assert(metrics.foodSurfaceWidth === null || metrics.foodSurfaceWidth > 0, "Food recommendation group has no measurable layout width");
    assert(metrics.supplementSurfaceWidth === null || metrics.supplementSurfaceWidth > 0, "Supplement recommendation group has no measurable layout width");
    return metrics;
  } finally {
    for (const [label, key] of panelTargets) {
      await setRecommendationPanel(label, key, initialMetrics[key]);
    }
  }
}

async function assertProfileSexMarker(geneticSex) {
  const sex = String(geneticSex || "");
  const expectedSymbol = /^Female\b/i.test(sex) ? "♀" : /^Male\b/i.test(sex) ? "♂" : null;
  const initial = await request("/ui/snapshot");
  const mobileDrawerRequired =
    initial.layout?.viewportWidth <= 720 && initial.layout?.sidebarWidth === 0;
  let mobileDrawerOpened = false;

  if (mobileDrawerRequired) {
    await clickText("Data controls");
    mobileDrawerOpened = true;
    await waitForSnapshot(
      (snapshot) => (snapshot.layout?.sidebarWidth ?? 0) > 0,
      "mobile data controls drawer",
    );
  }

  try {
    if (expectedSymbol) {
      const result = await request("/ui/queryText", {
        method: "POST",
        body: JSON.stringify({ text: expectedSymbol }),
      });
      assert(result?.ok === true && result.count > 0, `Active Profiles is missing the ${expectedSymbol} sex symbol`);
    }

    const legacyIcon = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text: "👤" }),
    });
    assert(legacyIcon?.ok === true && legacyIcon.count === 0, "Active Profiles still uses the generic person icon");

    const profileHelp = await request("/ui/queryText", {
      method: "POST",
      body: JSON.stringify({ text: "Sex estimate from DNA" }),
    });
    assert(profileHelp?.ok === true && profileHelp.count === 0, "Active Profiles still exposes the delayed sex-estimate tooltip");
  } finally {
    if (mobileDrawerOpened) {
      await clickText("Close data");
      await waitForSnapshot(
        (snapshot) => snapshot.layout?.sidebarWidth === 0,
        "closed mobile data controls drawer",
      );
    }
  }
}

async function ensurePopulatedSection() {
  let snapshot = await request("/ui/snapshot");
  if (
    snapshot.layout?.markerCardCount > 0 &&
    snapshot.layout?.expandedSectionNames?.includes("Pharmacogenomics (PGx)")
  ) return snapshot;

  const result = await request("/ui/clickSection", {
    method: "POST",
    body: JSON.stringify({ section: "Pharmacogenomics (PGx)" }),
  });
  assert(result?.ok === true, "Could not activate the PGx report section");
  snapshot = await waitForSnapshot(
    (candidate) =>
      candidate.layout?.activePresentationMode === "simple" &&
      candidate.layout.markerCardCount > 0 &&
      candidate.layout.expandedSectionNames?.includes("Pharmacogenomics (PGx)"),
    "a populated Simple report section",
    5_000,
  );
  assert(snapshot.layout.markerGridColumnCount !== null, "Populated Simple section did not render a finding grid");
  return snapshot;
}

async function ensureCollapsedSections() {
  let snapshot = await request("/ui/snapshot");
  let expandedSections = snapshot.layout?.expandedSectionNames;
  if (!Array.isArray(expandedSections)) {
    throw new Error("Desktop bridge did not expose expanded report sections");
  }

  while (expandedSections.length > 0) {
    const sectionName = expandedSections[0];
    const result = await request("/ui/clickSection", {
      method: "POST",
      body: JSON.stringify({ section: sectionName }),
    });
    assert(result?.ok === true, `Could not collapse report section ${sectionName}`);
    assert(
      result.detail?.startsWith("collapsed:"),
      `Expected report section ${sectionName} to collapse`,
    );
    snapshot = await waitForSnapshot(
      (candidate) => !candidate.layout?.expandedSectionNames?.includes(sectionName),
      `report section ${sectionName} to collapse`,
      5_000,
    );
    expandedSections = snapshot.layout?.expandedSectionNames;
    if (!Array.isArray(expandedSections)) {
      throw new Error("Desktop bridge lost expanded report-section state");
    }
  }

  await waitForSnapshot(
    (candidate) => candidate.layout?.activePresentationMode === "simple" && candidate.layout.markerCardCount === 0,
    "all populated report sections to collapse",
    5_000,
  );
}

async function assertClinicalCollapsedHint() {
  await clickText("Clinical");
  await waitForSnapshot(
    (snapshot) => snapshot.layout?.activePresentationMode === "clinical" && snapshot.layout.clinicalTableCount === 0,
    "Clinical mode with collapsed sections",
  );
  const result = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Clinical view is ready." }),
  });
  assert(result?.ok === true && result.count > 0, "Collapsed Clinical mode does not explain how to reveal findings");
  await clickText("Simple");
  await waitForMode("simple");
}

async function assertCatalogAssociationPanel() {
  let snapshot = await request("/ui/snapshot");
  if (!snapshot.catalogAssociationPanelPresent) {
    assert(!requireCatalogAssociations, "Synthetic catalog fixture did not produce any linked association rows");
    return { present: false, rows: 0, overflow: 0 };
  }

  assert(snapshot.catalogAssociationPanelExpanded === false, "Catalog association panel should start collapsed");
  assert(snapshot.catalogAssociationRowCount > 0, "Catalog association panel has no linked rows");
  const opened = await request("/ui/clickText", {
    method: "POST",
    body: JSON.stringify({ text: "Other database links for curated markers" }),
  });
  assert(opened?.ok === true, "Could not expand the catalog association panel");
  snapshot = await waitForSnapshot(
    (candidate) => candidate.catalogAssociationPanelExpanded === true,
    "catalog association panel expansion",
  );
  assert(snapshot.layout?.overflowingElements?.length === 0, "Expanded catalog associations overflow the report surface");
  const expandedRows = snapshot.catalogAssociationRowCount;

  const closed = await request("/ui/clickText", {
    method: "POST",
    body: JSON.stringify({ text: "Other database links for curated markers" }),
  });
  assert(closed?.ok === true, "Could not collapse the catalog association panel");
  snapshot = await waitForSnapshot(
    (candidate) => candidate.catalogAssociationPanelExpanded === false,
    "catalog association panel collapse",
  );
  return { present: true, rows: expandedRows, overflow: snapshot.layout?.overflowingElements?.length ?? 0 };
}

async function assertGenomeWideDiseasePanel() {
  const heading = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "Condition links found at your DNA markers" }),
  });
  assert(heading?.ok === true && heading.count === 1, "Report is missing its single genome-wide disease discovery section");

  const opened = await request("/ui/clickText", {
    method: "POST",
    body: JSON.stringify({ text: "Condition links found at your DNA markers" }),
  });
  assert(opened?.ok === true, "Could not expand genome-wide disease discovery");
  const sectionTitles = ["May be relevant", "One-copy carrier pattern", "Unclear or mixed evidence"];
  let relevanceSections = 0;
  for (const text of sectionTitles) {
    const found = await request("/ui/queryText", { method: "POST", body: JSON.stringify({ text }) });
    if (found?.ok === true && found.count > 0) relevanceSections += 1;
  }
  const unverified = await request("/ui/queryText", {
    method: "POST",
    body: JSON.stringify({ text: "strand could not be confirmed" }),
  });
  const strandUnverified = unverified?.ok === true && unverified.count > 0;
  let snapshot = await request("/ui/snapshot");
  assert(snapshot.layout?.overflowingElements?.length === 0, "Expanded genome-wide disease discovery overflows the report surface");

  const closed = await request("/ui/clickText", {
    method: "POST",
    body: JSON.stringify({ text: "Condition links found at your DNA markers" }),
  });
  assert(closed?.ok === true, "Could not collapse genome-wide disease discovery");
  snapshot = await request("/ui/snapshot");
  assert(snapshot.layout?.overflowingElements?.length === 0, "Collapsing disease discovery introduced report overflow");
  return {
    present: true,
    relevanceSections,
    strandUnverified,
    overflow: snapshot.layout?.overflowingElements?.length ?? 0,
  };
}

async function main() {
  const endpoint = await resolveAgentUiEndpoint();
  baseUrl = endpoint.url;
  bridgeToken = endpoint.token || "";
  await prepareRequestedViewport();
  let ready = await waitForSnapshot(
    (snapshot) => snapshot.hasReport === true && snapshot.sample && snapshot.layout?.activePresentationMode && snapshot.resourceStatus !== null && snapshot.resourceUpdatePhase !== "checking",
    "a loaded Tauri report"
  );

  if (ready.layout.activePresentationMode !== "simple") {
    await clickText("Simple");
    ready = await waitForMode("simple");
  }

  const modes = {};
  const resourceStatus = validateResourceStatus(ready);
  const resourceUpdatePhase = validateResourceUpdatePhase(ready);
  await assertNoUnverifiedUpdateCopy(ready);
  validateDesktopSnapshot(ready, "simple");
  validateAccessibilitySnapshot(ready);
  await buildEveryReportView();
  const diseasePanel = await assertGenomeWideDiseasePanel();
  const catalogPanel = await assertCatalogAssociationPanel();
  await assertNoRedundantPublicCopy();
  await assertAllergySurface();
  await assertReportOrganization();
  const summaryMetrics = assertSummaryPresentation(ready.summaryMetrics);
  const recommendationMetrics = await assertRecommendationPresentation(ready.recommendationMetrics);
  await assertMedicationSurface();
  await assertProfileSexMarker(ready.sample?.genetic_sex);
  await ensureCollapsedSections();
  await assertClinicalCollapsedHint();
  modes.simple = validateDesktopSnapshot(await ensurePopulatedSection(), "simple");

  const tooltipProbe = await request("/ui/probeTooltips", {
    method: "POST",
    body: JSON.stringify({}),
  });
  if (tooltipProbe.visibleTriggerCount > 0) {
    assert(
      tooltipProbe.testedTriggerCount === tooltipProbe.visibleTriggerCount,
      "At least one visible non-interactive tooltip trigger did not open a single panel",
    );
    assert(
      tooltipProbe.openedPanelCount === tooltipProbe.withinViewportCount &&
        tooltipProbe.openedPanelCount === tooltipProbe.accessiblePanelCount,
      `A visible tooltip panel is clipped or lacked accessible metadata${tooltipProbe.maxBottomOverflowSample ? ` (position=${JSON.stringify(tooltipProbe.maxBottomOverflowSample)})` : ""}`,
    );
  }

  await clickText("Clinical");
  modes.clinical = validateDesktopSnapshot(await waitForMode("clinical"), "clinical");

  await clickText("Compare");
  modes.compare = validateDesktopSnapshot(await waitForMode("compare"), "compare");

  await clickText("Simple");
  const restored = validateDesktopSnapshot(await waitForMode("simple"), "simple");

  if (ready.layout.viewportWidth > 720) {
    await clickText("Hide data sidebar");
    validateFocusModeSnapshot(await waitForSnapshot((snapshot) => snapshot.layout?.focusMode === true, "Focus Report mode"));
    await clickText("Show data sidebar");
    validateDesktopSnapshot(await waitForSnapshot((snapshot) => snapshot.layout?.focusMode === false, "the restored data sidebar"), "simple");
  } else {
    assert(ready.layout.mobileDataControlsTogglePresent, "Mobile data-controls launcher disappeared after report checks");
  }

  // Theme lives in the Settings dialog now; the dialog itself is part of each contrast probe.
  if (ready.layout.viewportWidth <= 720) await clickText("Data controls");
  await clickText("Open settings");
  await waitForSnapshot(() => true, "the Settings dialog");
  await selectTheme("Light mode", "light");
  const lightContrast = await probeContrast("light");
  await selectTheme("Dark mode", "dark");
  const darkContrast = await probeContrast("dark");
  await selectTheme("System default", "system");
  const systemContrast = await probeContrast("system");
  await clickText("Close settings");
  if (ready.layout.viewportWidth <= 720) await clickText("Close data");

  console.log("PASS: Tauri desktop report audit");
  console.log(`  viewport=${ready.layout.viewportWidth}x${ready.layout.viewportHeight}; requested_viewport=${requestedViewportWidth || "current"}x${requestedViewportHeight || "current"}; sex=${restored.sex}; modes=simple,clinical,compare; simple_columns=${modes.simple.columns ?? "n/a"}; compare_columns=${modes.compare.columns ?? "n/a"}`);
  console.log(`  simple_cards=${modes.simple.markerCards}; simple_grid=${modes.simple.gridWidth ?? "n/a"}px; card_max=${modes.simple.cardWidth ?? "n/a"}px; overview=${ready.layout.reportOverviewWidth ?? "n/a"}px; action_queue=${ready.layout.actionQueueWidth ?? "n/a"}px; action_queue_shell=${ready.layout.actionQueueShellWidth ?? "n/a"}px; action_queue_columns=${ready.layout.actionQueueColumnCount ?? "n/a"}; guidance_grid=${ready.layout.dashboardGuidanceWidth ?? "n/a"}px; profiles=${ready.layout.profileNameCount}; profile_name_min_width=${ready.layout.profileNameMinWidth ?? "n/a"}px; liftover=${modes.simple.liftoverHeight ?? "n/a"}px; sidebar_hide_top=${ready.layout.sidebarFocusControlTop ?? "n/a"}px; sidebar_hide_edge_gap=${ready.layout.sidebarFocusControlRightGap ?? "n/a"}px; clinical_tables=${modes.clinical.clinicalTables}; compare_cards=${modes.compare.markerCards}; medication_surface=clean; public_copy=clean`);
  const simpleContract = modes.simple.simpleCardContract;
  console.log(`  simple_contract=${simpleContract?.cardCount ?? "n/a"}; title=${simpleContract?.titleCount ?? "n/a"}; signal=${simpleContract?.signalCount ?? "n/a"}; why_it_matters=${simpleContract?.whyItMattersCount ?? "n/a"}; review_action=${simpleContract?.reviewActionCount ?? "n/a"}; evidence=${simpleContract?.evidenceCount ?? "n/a"}; section_follow_up=${simpleContract?.sectionFollowUpCount ?? "n/a"}; details=${simpleContract?.detailsCount ?? "n/a"}; technical=${simpleContract?.technicalDataCount ?? "n/a"}`);
  console.log(`  summary=concerns:${summaryMetrics.concernCount};food_rows:${summaryMetrics.foodRowCount};general_toggles:${summaryMetrics.generalTierToggleCount};overflow:${summaryMetrics.overflowCount}`);
  console.log(`  recommendations=food:${recommendationMetrics.foodTileCount};supplements:${recommendationMetrics.supplementTileCount};food_columns:${recommendationMetrics.foodGridColumnCount ?? "n/a"};supplement_columns:${recommendationMetrics.supplementGridColumnCount ?? "n/a"};bounded_overflow:${recommendationMetrics.tileOverflowCount};reading_order:${recommendationMetrics.readingOrderValid};genes=warm:${recommendationMetrics.geneToneWarmAmber ?? "n/a"},quieter:${recommendationMetrics.geneTextQuieterThanInstruction};themed_actions:${recommendationMetrics.themedActionCount}/${recommendationMetrics.actionCount}`);
  console.log(`  tooltip_triggers=${tooltipProbe.visibleTriggerCount}; tooltip_opened=${tooltipProbe.openedPanelCount}; tooltip_viewport_safe=${tooltipProbe.withinViewportCount}; tooltip_accessible=${tooltipProbe.accessiblePanelCount}`);
  console.log(`  contrast_pairs=light:${lightContrast.checkedPairCount};dark:${darkContrast.checkedPairCount};system:${systemContrast.checkedPairCount}; minimum=light:${lightContrast.minimumRatio};dark:${darkContrast.minimumRatio};system:${systemContrast.minimumRatio}`);
  const warningMetrics = restored.warningMetrics;
  console.log(`  warnings=generic:${warningMetrics?.genericWarningPhraseCount ?? "n/a"};duplicates:${warningMetrics?.duplicateGenericWarningPhraseCount ?? "n/a"};actionable:${warningMetrics?.actionableAlertCount ?? "n/a"};clinical_review:${warningMetrics?.clinicalReviewAlertCount ?? "n/a"};guide:${warningMetrics?.reportGuideCount ?? "n/a"};footer:${warningMetrics?.footerReminderCount ?? "n/a"};legal:${warningMetrics?.legalPrivacyPageCount ?? "n/a"}`);
  console.log(`  genomewide_disease=${diseasePanel.present ? "present" : "missing"};relevance_sections=${diseasePanel.relevanceSections};strand=${diseasePanel.strandUnverified ? "unverified" : "verified"};overflow=${diseasePanel.overflow}`);
  console.log(`  catalog_associations=${catalogPanel.present ? `present:${catalogPanel.rows}` : "not-present"};collapsed_after_audit=${catalogPanel.present};overflow=${catalogPanel.overflow}`);
  console.log(`  resource_status=${resourceStatus}; update_phase=${resourceUpdatePhase ?? "idle"}; app_context_menu=installed`);
}

main().catch((error) => {
  console.error(`FAIL: ${error.message}`);
  process.exitCode = 1;
});
