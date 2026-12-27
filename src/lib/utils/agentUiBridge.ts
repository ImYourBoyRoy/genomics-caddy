// ./src/lib/utils/agentUiBridge.ts
/*
Purpose: Dev/agent UI control surface for MCP and automated QA.
Responsibilities:
- Register window.__GENOMICS_CADDY_UI__ with snapshot + action helpers.
- Listen for Tauri `agent-ui-request` events and reply via `agent-ui-response`.
Key Inputs: Page state accessors provided by +page.svelte.
Key Outputs: Structured UI snapshots and action acknowledgements.
Operational Notes: Active in all builds; actions are local-only (no network). Safe for agent QA.
*/

import { emit, listen, type UnlistenFn } from '@tauri-apps/api/event';
import { normalizeUiLabel } from './uiLabels';
import { PRIVATE_UI_SELECTORS } from './agentUiQa';
import {
  focusNext as qaFocusNext,
  focusReport as qaFocusReport,
  pressQaKey,
  scrollMain,
  type QaDomDeps,
  type QaFocusResult,
  type QaScrollResult,
} from './agentUiQaDom';

export type AgentUiTab =
  | 'report'
  | 'context'
  | 'diary'
  | 'map'
  | 'discovery'
  | 'legal'
  | 'browser'
  | 'mcp'
  | 'agent'
  | 'research'
  | 'ai';

export interface AgentUiLayoutMetrics {
  viewportWidth: number;
  viewportHeight: number;
  documentClientWidth: number;
  documentScrollWidth: number;
  mainContentWidth: number | null;
  mainContentScrollWidth: number | null;
  sidebarWidth: number | null;
  /** Navigation rail beside the report; 0 when it is a bottom bar (narrow windows). */
  navRailWidth: number;
  mobileDataControlsTogglePresent: boolean;
  profileNameCount: number;
  profileNameMinWidth: number | null;
  liftoverStatusHeight: number | null;
  markerGridWidth: number | null;
  markerGridColumnGap: number | null;
  markerGridColumnCount: number | null;
  markerCardMinWidth: number | null;
  markerCardMaxWidth: number | null;
  markerCardCount: number;
  expandedSectionNames: string[];
  clinicalTableCount: number;
  clinicalProvenanceCount: number;
  activePresentationMode: 'simple' | 'clinical' | 'compare' | null;
  focusMode: boolean;
  focusControlOverlapsContent: boolean;
  focusControlBottom: number | null;
  firstContentTop: number | null;
  sidebarFocusControlTop: number | null;
  sidebarFocusControlRightGap: number | null;
  sidebarFocusControlInsideSidebar: boolean;
  sidebarFocusControlOverlapsBrand: boolean;
  actionQueueWidth: number | null;
  actionQueueShellWidth: number | null;
  actionQueueColumnCount: number | null;
  actionQueueItemMaxWidth: number | null;
  actionQueueItemCount: number;
  /** Aggregate-only QA data; no visible titles, names, or genotype values. */
  actionQueueRanks: number[];
  actionQueueConcernTones: string[];
  reportOverviewWidth: number | null;
  dashboardGuidanceWidth: number | null;
  dashboardGuidanceCardMaxWidth: number | null;
  settingsButtonInSidebarFooter: boolean;
  topToolbarPresent: boolean;
  themeMenuOpen: boolean;
  appContextMenuInstalled: boolean;
  overflowingElements: Array<{
    tag: string;
    classes: string[];
    clientWidth: number;
    scrollWidth: number;
    boundingWidth: number;
    rightOverflow: number;
    parentWidth: number;
    parentWidthOverflow: number;
    parentClasses: string[];
  }>;
}

export interface AgentUiTooltipMetrics {
  openPanelCount: number;
  withinViewportCount: number;
  accessiblePanelCount: number;
  maxLeftOverflow: number;
  maxTopOverflow: number;
  maxRightOverflow: number;
  maxBottomOverflow: number;
}

export interface AgentUiTooltipProbeMetrics {
  visibleTriggerCount: number;
  testedTriggerCount: number;
  openedPanelCount: number;
  withinViewportCount: number;
  accessiblePanelCount: number;
  maxLeftOverflow: number;
  maxTopOverflow: number;
  maxRightOverflow: number;
  maxBottomOverflow: number;
  maxBottomOverflowSample: {
    triggerBottom: number;
    panelTop: number;
    panelBottom: number;
    panelHeight: number;
    panelMaxHeight: string;
    placement: string;
  } | null;
  triggerEdgeCounts: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

export interface AgentUiContrastProbeMetrics {
  checkedElementCount: number;
  checkedPairCount: number;
  passingPairCount: number;
  failingPairCount: number;
  minimumRatio: number | null;
  failingClassNames: string[];
}

export interface AgentUiAccessibilityMetrics {
  mainLandmarkCount: number;
  sidebarLandmarkCount: number;
  labelledToolbarCount: number;
  labelledTablistCount: number;
  activeTabCount: number;
  labelledTabpanelCount: number;
  labelledActionQueueCount: number;
  sectionToggleCount: number;
  boundSectionToggleCount: number;
  guidanceToggleCount: number;
  boundGuidanceToggleCount: number;
  expandedControlCount: number;
  boundExpandedControlCount: number;
  focusControlTargetsSidebar: boolean;
}

export interface AgentUiSimpleCardContractMetrics {
  cardCount: number;
  openCardCount: number;
  titleCount: number;
  signalCount: number;
  whyItMattersCount: number;
  reviewActionCount: number;
  evidenceCount: number;
  sectionFollowUpCount: number;
  detailsCount: number;
  technicalDataCount: number;
}

export interface AgentUiWarningMetrics {
  genericWarningPhraseCount: number;
  duplicateGenericWarningPhraseCount: number;
  actionableAlertCount: number;
  clinicalReviewAlertCount: number;
  reportGuideCount: number;
  footerReminderCount: number;
  legalPrivacyPageCount: number;
}

export interface AgentUiRecommendationMetrics {
  foodPanelExpanded: boolean | null;
  supplementPanelExpanded: boolean | null;
  foodTileCount: number;
  supplementTileCount: number;
  foodGridColumnCount: number | null;
  supplementGridColumnCount: number | null;
  foodSurfaceWidth: number | null;
  supplementSurfaceWidth: number | null;
  tileOverflowCount: number;
  readingOrderValid: boolean;
  geneTextQuieterThanInstruction: boolean;
  geneToneWarmAmber: boolean | null;
  actionCount: number;
  themedActionCount: number;
}

/** Aggregate counts for "Your summary" (never its text): how much rendered, and whether anything overflows. */
export interface AgentUiSummaryMetrics {
  summaryPresent: boolean;
  concernCount: number;
  /** Food rows currently rendered (the collapsed general tier renders none). */
  foodRowCount: number;
  generalTierToggleCount: number;
  /** Cards and rows wider than their parent. */
  overflowCount: number;
  confidenceChipCount: number;
  /** Confidence chips with no text label; must stay 0 (confidence is never color only). */
  confidenceChipsWithoutText: number;
  /** Disclosure buttons inside the summary without aria-expanded; must stay 0. */
  disclosureWithoutAriaExpanded: number;
}

export interface AgentUiSnapshot {
  title: string;
  activeTab: string;
  sample: { id: number; name: string; genetic_sex: string } | null;
  hasReport: boolean;
  reportScore: number | null;
  reportTitle: string | null;
  sectionCount: number;
  labFollowupsCollapsed: boolean | null;
  catalogAssociationPanelPresent: boolean;
  catalogAssociationPanelExpanded: boolean;
  catalogAssociationRowCount: number;
  riskAssociatedCopiesLabelPresent: boolean;
  dietaryAlignmentPresent: boolean;
  dualExportButtonsPresent: boolean;
  urgentBadgeCount: number;
  themeMode: 'system' | 'light' | 'dark' | null;
  resourceStatus: 'checking' | 'current' | 'attention' | 'error' | null;
  resourceUpdatePhase: AgentUiResourceUpdatePhase | null;
  visibleTextSample: string[];
  tooltip: AgentUiTooltipMetrics;
  accessibility: AgentUiAccessibilityMetrics;
  simpleCardContract: AgentUiSimpleCardContractMetrics;
  warningMetrics: AgentUiWarningMetrics;
  recommendationMetrics: AgentUiRecommendationMetrics;
  summaryMetrics: AgentUiSummaryMetrics;
  layout: AgentUiLayoutMetrics;
  href: string;
  capturedAt: string;
}

export type AgentUiResourceUpdatePhase =
  | 'checking'
  | 'available'
  | 'downloading'
  | 'validating'
  | 'installed'
  | 'reloading'
  | 'ready'
  | 'attention'
  | 'error';

export interface AgentUiControllers {
  getActiveTab: () => string;
  setActiveTab: (tab: string) => void;
  getSelectedSample: () => { id: number; name: string; genetic_sex: string } | null;
  getReport: () => {
    overall_signal_score?: number;
    title?: string;
    sections?: unknown[];
  } | null;
  expandLabFollowups?: () => void;
  collapseLabFollowups?: () => void;
}

declare global {
  interface Window {
    __GENOMICS_CADDY_UI__?: {
      snapshot: () => AgentUiSnapshot;
      setTab: (tab: string) => { ok: true; activeTab: string };
      expandLabs: () => { ok: boolean; detail: string };
      clickText: (text: string) => { ok: boolean; detail: string };
      focusText: (text: string) => { ok: boolean; detail: string };
      pressKey: (key: string) => { ok: boolean; detail: string };
      scroll: (args: unknown) => Promise<QaScrollResult>;
      focusNext: (args: unknown) => QaFocusResult;
      focusReport: () => QaFocusResult;
      probeTooltips: () => Promise<AgentUiTooltipProbeMetrics>;
      probeContrast: () => Promise<AgentUiContrastProbeMetrics>;
      clickSection: (sectionName: string) => Promise<{ ok: boolean; detail: string }>;
      queryText: (text: string) => { ok: boolean; count: number; samples: string[] };
    };
  }
}

function collectVisibleText(limit = 40): string[] {
  const out: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node && out.length < limit) {
    if (!isPublicUiTextNode(node)) {
      node = walker.nextNode();
      continue;
    }
    const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length >= 3) out.push(text.slice(0, 120));
    node = walker.nextNode();
  }
  return out;
}

/**
 * Keep automation output useful without exposing raw genetic values.
 * Technical disclosures and clinical finding rows can contain genotype calls,
 * including when a <details> element is collapsed or visually clipped.
 * The selector list (PRIVATE_UI_SELECTORS) lives in agentUiQa.ts so the scroll,
 * focus and key routes share the same privacy boundary.
 */
function isPublicUiTextNode(node: Node): boolean {
  const element = node.parentElement;
  if (!element || element.closest(PRIVATE_UI_SELECTORS)) return false;
  if (element.closest('[hidden], [aria-hidden="true"], [inert]')) return false;

  // A closed disclosure keeps its summary visible while hiding its body.
  const closedDetails = element.closest('details:not([open])');
  if (closedDetails && !element.closest('summary')) return false;

  const style = getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

function getGridColumnCount(element: HTMLElement | null): number | null {
  if (!element) return null;
  const template = getComputedStyle(element).gridTemplateColumns.trim();
  if (!template || template === 'none') return null;
  return template.split(/\s+/).length;
}

function getGridColumnGap(element: HTMLElement | null): number | null {
  if (!element) return null;
  const gap = Number.parseFloat(getComputedStyle(element).columnGap);
  return Number.isFinite(gap) ? Math.round(gap) : null;
}

function getWidthBounds(selector: string): { min: number | null; max: number | null } {
  const widths = Array.from(document.querySelectorAll<HTMLElement>(selector))
    .map((element) => element.getBoundingClientRect().width)
    .filter((width) => Number.isFinite(width) && width > 0);
  if (widths.length === 0) return { min: null, max: null };
  return {
    min: Math.round(Math.min(...widths)),
    max: Math.round(Math.max(...widths)),
  };
}

function getActivePresentationMode(): AgentUiLayoutMetrics['activePresentationMode'] {
  const activeButton = document.querySelector<HTMLElement>('.view-mode-btn[aria-pressed="true"]');
  const label = (activeButton?.textContent || '').toLowerCase();
  if (label.includes('simple')) return 'simple';
  if (label.includes('clinical')) return 'clinical';
  if (label.includes('compare')) return 'compare';
  return null;
}

function isIgnoredLayoutElement(element: HTMLElement): boolean {
  if (element.closest('[hidden], [aria-hidden="true"], [inert]')) return true;
  if (element.closest('details:not([open])') && !element.closest('summary')) return true;
  if (element.closest('.clinical-findings-table thead')) return true;
  if (element.classList.contains('sr-only')) return true;

  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return true;
  // Fixed overlays (tooltips, focus controls, and dialogs) are positioned
  // against the viewport rather than the report scroll container. They must
  // not be treated as report-content overflow.
  if (style.position === 'fixed') return true;
  // Decorative absolute layers are intentionally clipped by their layout
  // parent (for example the sliding bar inside CalmProgress). Their
  // transformed visual bounds are not scrollable report content.
  const parentStyle = element.parentElement ? getComputedStyle(element.parentElement) : null;
  if (style.position === 'absolute' && parentStyle && ['hidden', 'clip'].includes(parentStyle.overflow)) {
    return true;
  }
  return style.position === 'absolute' && element.clientWidth <= 1 && element.clientHeight <= 1;
}

function getLayoutParent(element: HTMLElement, root: HTMLElement): HTMLElement | null {
  let parent = element.parentElement;
  while (parent && parent !== root && getComputedStyle(parent).display === 'contents') {
    parent = parent.parentElement;
  }
  return parent;
}

function collectOverflowingElements(root: HTMLElement | null): AgentUiLayoutMetrics['overflowingElements'] {
  if (!root) return [];

  const rootRight = root.getBoundingClientRect().right;

  return Array.from(root.querySelectorAll<HTMLElement>('*'))
    .filter((element) => !isIgnoredLayoutElement(element))
    .map((element) => {
      const rect = element.getBoundingClientRect();
      const parent = getLayoutParent(element, root);
      const parentWidth = parent?.getBoundingClientRect().width ?? root.getBoundingClientRect().width;
      const overflow = element.scrollWidth - element.clientWidth;
      const rightOverflow = rect.right - rootRight;
      const parentWidthOverflow = rect.width - parentWidth;
      return { element, overflow, rightOverflow, boundingWidth: rect.width, parentWidth, parentWidthOverflow, parentClasses: parent ? Array.from(parent.classList).slice(0, 4) : [] };
    })
    .filter(({ overflow, rightOverflow, parentWidthOverflow }) => overflow > 1 || rightOverflow > 1 || parentWidthOverflow > 1)
    .sort((a, b) => Math.max(b.overflow, b.rightOverflow, b.parentWidthOverflow) - Math.max(a.overflow, a.rightOverflow, a.parentWidthOverflow))
    .slice(0, 12)
    .map(({ element, rightOverflow, boundingWidth, parentWidth, parentWidthOverflow, parentClasses }) => ({
      tag: element.tagName.toLowerCase(),
      classes: Array.from(element.classList).slice(0, 4),
      clientWidth: Math.round(element.clientWidth),
      scrollWidth: Math.round(element.scrollWidth),
      boundingWidth: Math.round(boundingWidth),
      rightOverflow: Math.max(0, Math.round(rightOverflow)),
      parentWidth: Math.round(parentWidth),
      parentWidthOverflow: Math.max(0, Math.round(parentWidthOverflow)),
      parentClasses,
    }));
}

function collectLayoutMetrics(): AgentUiLayoutMetrics {
  const mainContent = document.querySelector<HTMLElement>('.main-content');
  const sidebar = document.querySelector<HTMLElement>('.sidebar');
  const mobileSidebarToggle = document.querySelector<HTMLElement>('.mobile-sidebar-toggle');
  const liftoverStatus = document.querySelector<HTMLElement>('.liftover-status-card');
  const markerGrid = document.querySelector<HTMLElement>('.markers-grid');
  const focusControl = document.querySelector<HTMLElement>('.focus-restore-toggle');
  const sidebarFocusControl = document.querySelector<HTMLElement>('.sidebar-focus-toggle');
  const sidebarBrandParts = Array.from(
    document.querySelectorAll<HTMLElement>('.sidebar .brand-logo, .sidebar .brand h2'),
  );
  const profileNameWidths = Array.from(
    document.querySelectorAll<HTMLElement>('.samples-card .sample-name-text'),
  ).map((name) => Math.round(name.getBoundingClientRect().width));
  const actionQueue = document.querySelector<HTMLElement>('.review-list');
  const firstContent = document.querySelector<HTMLElement>('.main-content > *');
  const focusRect = focusControl?.getBoundingClientRect();
  const sidebarFocusRect = sidebarFocusControl?.getBoundingClientRect();
  const contentRect = firstContent?.getBoundingClientRect();
  const sidebarRect = sidebar?.getBoundingClientRect();
  const brandRects = sidebarBrandParts.map((part) => part.getBoundingClientRect());
  const markerCardWidths = getWidthBounds('.marker-card');
  const actionQueueItemWidths = getWidthBounds('.review-row');
  const actionQueueItems = Array.from(document.querySelectorAll<HTMLElement>('.review-row'));
  const actionQueueShell = document.querySelector<HTMLElement>('.action-queue');
  const reportOverview = document.querySelector<HTMLElement>('.report-top');
  const dashboardGuidance = document.querySelector<HTMLElement>('.grid-layout');
  const dashboardGuidanceCardWidths = getWidthBounds('.grid-layout .summary-card');
  const expandedSectionNames = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.section-toggle[aria-expanded="true"]'),
  )
    .map((toggle) => (toggle.querySelector('.section-heading-label')?.textContent || '').replace(/\s+/g, ' ').trim())
    .filter((name): name is string => name.length > 0);
  const focusControlOverlapsContent = !!focusRect && !!contentRect
    && focusRect.left < contentRect.right
    && focusRect.right > contentRect.left
    && focusRect.top < contentRect.bottom
    && focusRect.bottom > contentRect.top;
  const sidebarFocusControlInsideSidebar = !!sidebarFocusRect && !!sidebarRect
    && sidebarFocusRect.top >= sidebarRect.top
    && sidebarFocusRect.right <= sidebarRect.right
    && sidebarFocusRect.bottom <= sidebarRect.bottom;
  const sidebarFocusControlOverlapsBrand = !!sidebarFocusRect && brandRects.some((brandRect) =>
    sidebarFocusRect.left < brandRect.right
    && sidebarFocusRect.right > brandRect.left
    && sidebarFocusRect.top < brandRect.bottom
    && sidebarFocusRect.bottom > brandRect.top
  );

  return {
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    documentClientWidth: document.documentElement.clientWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    mainContentWidth: mainContent?.getBoundingClientRect().width ?? null,
    mainContentScrollWidth: mainContent?.scrollWidth ?? null,
    sidebarWidth: sidebar?.getBoundingClientRect().width ?? null,
    navRailWidth: railWidth(),
    mobileDataControlsTogglePresent: !!mobileSidebarToggle
      && mobileSidebarToggle.getBoundingClientRect().width > 0
      && mobileSidebarToggle.getBoundingClientRect().height > 0,
    profileNameCount: profileNameWidths.length,
    profileNameMinWidth: profileNameWidths.length ? Math.min(...profileNameWidths) : null,
    liftoverStatusHeight: liftoverStatus ? Math.round(liftoverStatus.getBoundingClientRect().height) : null,
    markerGridWidth: markerGrid ? Math.round(markerGrid.getBoundingClientRect().width) : null,
    markerGridColumnGap: getGridColumnGap(markerGrid),
    markerGridColumnCount: getGridColumnCount(markerGrid),
    markerCardMinWidth: markerCardWidths.min,
    markerCardMaxWidth: markerCardWidths.max,
    markerCardCount: document.querySelectorAll('.marker-card').length,
    expandedSectionNames,
    clinicalTableCount: document.querySelectorAll('.clinical-table-wrap').length,
    clinicalProvenanceCount: document.querySelectorAll('.clinical-provenance').length,
    activePresentationMode: getActivePresentationMode(),
    focusMode: document.querySelector('.app-layout.focus-mode') !== null,
    focusControlOverlapsContent,
    focusControlBottom: focusRect ? Math.round(focusRect.bottom) : null,
    firstContentTop: contentRect ? Math.round(contentRect.top) : null,
    sidebarFocusControlTop: sidebarFocusRect ? Math.round(sidebarFocusRect.top) : null,
    sidebarFocusControlRightGap: sidebarFocusRect && sidebarRect
      ? Math.round(sidebarRect.right - sidebarFocusRect.right)
      : null,
    sidebarFocusControlInsideSidebar,
    sidebarFocusControlOverlapsBrand,
    actionQueueWidth: actionQueue ? Math.round(actionQueue.getBoundingClientRect().width) : null,
    actionQueueShellWidth: actionQueueShell ? Math.round(actionQueueShell.getBoundingClientRect().width) : null,
    actionQueueColumnCount: getGridColumnCount(actionQueue),
    actionQueueItemMaxWidth: actionQueueItemWidths.max,
    actionQueueItemCount: actionQueueItems.length,
    actionQueueRanks: actionQueueItems
      .map((item) => Number.parseInt(item.dataset.priority || '', 10))
      .filter((rank) => Number.isInteger(rank)),
    actionQueueConcernTones: actionQueueItems
      .map((item) => item.dataset.concern || '')
      .filter(Boolean),
    reportOverviewWidth: reportOverview ? Math.round(reportOverview.getBoundingClientRect().width) : null,
    dashboardGuidanceWidth: dashboardGuidance ? Math.round(dashboardGuidance.getBoundingClientRect().width) : null,
    dashboardGuidanceCardMaxWidth: dashboardGuidanceCardWidths.max,
    settingsButtonInSidebarFooter: document.querySelector('.sidebar-footer .sidebar-settings-button') !== null,
    topToolbarPresent: document.querySelector('.focus-toolbar') !== null,
    themeMenuOpen: document.querySelector('.theme-options') !== null,
    appContextMenuInstalled: document.documentElement.dataset.contextMenu === 'genomics-caddy',
    overflowingElements: collectOverflowingElements(mainContent),
  };
}

function collectResourceStatus(): AgentUiSnapshot['resourceStatus'] {
  const status = document.querySelector<HTMLElement>('.sidebar-settings-button')?.dataset.resourceStatus;
  return status === 'current' || status === 'error' || status === 'attention' || status === 'checking'
    ? status
    : null;
}

function collectResourceUpdatePhase(): AgentUiSnapshot['resourceUpdatePhase'] {
  const phase = document.querySelector<HTMLElement>('[data-resource-update-phase]')?.dataset.resourceUpdatePhase;
  const phases: AgentUiResourceUpdatePhase[] = [
    'checking',
    'available',
    'downloading',
    'validating',
    'installed',
    'reloading',
    'ready',
    'attention',
    'error',
  ];
  return phases.includes(phase as AgentUiResourceUpdatePhase)
    ? phase as AgentUiResourceUpdatePhase
    : null;
}

function collectWarningMetrics(): AgentUiWarningMetrics {
  const visibleText = document.body.innerText || '';
  const genericPhrases = Array.from(
    visibleText.matchAll(/\b(?:not a diagnosis|raw DNA|genotype alone|do not (?:start|stop|change) [^.!?]{0,100})\b/gi),
  ).map((match) => (match[0] || '').replace(/\s+/g, ' ').trim().toLowerCase());
  const uniqueGenericPhrases = new Set(genericPhrases);

  return {
    genericWarningPhraseCount: genericPhrases.length,
    duplicateGenericWarningPhraseCount: Math.max(0, genericPhrases.length - uniqueGenericPhrases.size),
    actionableAlertCount: document.querySelectorAll('[data-warning-kind="actionable_safety"]').length,
    clinicalReviewAlertCount: document.querySelectorAll('[data-warning-kind="clinical_review"]').length,
    reportGuideCount: document.querySelectorAll('.report-legend-details').length,
    footerReminderCount: document.querySelectorAll('.app-reference-note').length,
    legalPrivacyPageCount: document.querySelectorAll('.legal-page').length,
  };
}

function collectRecommendationMetrics(): AgentUiRecommendationMetrics {
  const expanded = (id: string): boolean | null => {
    const toggle = document.querySelector<HTMLButtonElement>(`button[aria-controls="${id}"]`);
    const value = toggle?.getAttribute('aria-expanded');
    return value === 'true' ? true : value === 'false' ? false : null;
  };
  // Food and supplement advice renders as grouped theme cards (RecommendationThemeGroupList).
  const foodRows = Array.from(document.querySelectorAll<HTMLElement>('#dietary-alignment-body .theme-card'))
    .filter((row) => !isIgnoredLayoutElement(row));
  const supplementRows = Array.from(document.querySelectorAll<HTMLElement>('#supplements-body .theme-card'))
    .filter((row) => !isIgnoredLayoutElement(row));
  const visibleRows = [...foodRows, ...supplementRows];
  // Reading order inside a card: headline, then the DNA basis in the footer.
  const rowOrderIsValid = (row: HTMLElement): boolean => {
    const headline = row.querySelector<HTMLElement>('.theme-headline');
    const basis = row.querySelector<HTMLElement>('.theme-basis');
    if (!headline || !basis) return false;
    return Boolean(headline.compareDocumentPosition(basis) & Node.DOCUMENT_POSITION_FOLLOWING);
  };
  const tileOverflowCount = visibleRows.filter((row) => {
    const rowRect = row.getBoundingClientRect();
    const parentRect = row.parentElement?.getBoundingClientRect();
    return row.scrollWidth > row.clientWidth + 1 || (!!parentRect && rowRect.right > parentRect.right + 1);
  }).length;
  const actions = Array.from(document.querySelectorAll<HTMLButtonElement>(
    '#dietary-alignment-body .theme-link-button, #supplements-body .theme-link-button',
  )).filter((button) => !isIgnoredLayoutElement(button));
  const themedActionCount = actions.filter((button) => {
    const style = getComputedStyle(button);
    const borderWidth = Number.parseFloat(style.borderTopWidth);
    const radius = Number.parseFloat(style.borderTopLeftRadius);
    return style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.borderStyle !== 'none' && borderWidth > 0 && radius > 0;
  }).length;
  const foodGrid = document.querySelector<HTMLElement>('#dietary-alignment-body .theme-grid');
  const supplementGrid = document.querySelector<HTMLElement>('#supplements-body .theme-grid');
  const foodSurface = document.querySelector<HTMLElement>('#dietary-alignment-body .theme-groups');
  const supplementSurface = document.querySelector<HTMLElement>('#supplements-body .theme-groups');

  return {
    foodPanelExpanded: expanded('dietary-alignment-body'),
    supplementPanelExpanded: expanded('supplements-body'),
    foodTileCount: foodRows.length,
    supplementTileCount: supplementRows.length,
    foodGridColumnCount: foodGrid ? getGridColumnCount(foodGrid) : null,
    supplementGridColumnCount: supplementGrid ? getGridColumnCount(supplementGrid) : null,
    foodSurfaceWidth: foodSurface ? Math.round(foodSurface.getBoundingClientRect().width) : null,
    supplementSurfaceWidth: supplementSurface ? Math.round(supplementSurface.getBoundingClientRect().width) : null,
    tileOverflowCount,
    readingOrderValid: visibleRows.every(rowOrderIsValid),
    // Theme cards show genes once in the footer; the old per-row gene tone checks no longer apply.
    geneTextQuieterThanInstruction: true,
    geneToneWarmAmber: null,
    actionCount: actions.length,
    themedActionCount,
  };
}

function collectSummaryMetrics(): AgentUiSummaryMetrics {
  // The ranked cards are on the Overview view and the food lists on another, so read the whole report.
  const root = document.querySelector<HTMLElement>('.dashboard-v2');
  if (!root) {
    return {
      summaryPresent: false,
      concernCount: 0,
      foodRowCount: 0,
      generalTierToggleCount: 0,
      overflowCount: 0,
      confidenceChipCount: 0,
      confidenceChipsWithoutText: 0,
      disclosureWithoutAriaExpanded: 0,
    };
  }
  const concerns = Array.from(root.querySelectorAll<HTMLElement>('.summary-concern'));
  const foodRows = Array.from(root.querySelectorAll<HTMLElement>('.summary-food-row'));
  const chips = Array.from(root.querySelectorAll<HTMLElement>('.summary-confidence-chip'));
  const overflowCount = [...concerns, ...foodRows].filter((row) => {
    const parentRect = row.parentElement?.getBoundingClientRect();
    return row.scrollWidth > row.clientWidth + 1 || (!!parentRect && row.getBoundingClientRect().right > parentRect.right + 1);
  }).length;
  return {
    summaryPresent: true,
    concernCount: concerns.length,
    foodRowCount: foodRows.length,
    generalTierToggleCount: root.querySelectorAll('.summary-tier-toggle').length,
    overflowCount,
    confidenceChipCount: chips.length,
    confidenceChipsWithoutText: chips.filter((chip) => !(chip.textContent ?? '').replace(/[\u25CF\u25CB\s]/g, '')).length,
    disclosureWithoutAriaExpanded: root.querySelectorAll('.summary-tier-toggle:not([aria-expanded])').length
      + Array.from(root.querySelectorAll<HTMLButtonElement>('.summary-concern-foot button'))
        .filter((button) => /why it ranks here/i.test(button.textContent ?? '') && !button.hasAttribute('aria-expanded')).length,
  };
}

function collectTooltipMetrics(): AgentUiTooltipMetrics {
  const panels = Array.from(document.querySelectorAll<HTMLElement>('.tooltip-panel'));
  const rects = panels.map((panel) => panel.getBoundingClientRect());
  const withinViewportCount = rects.filter(
    (rect) => rect.left >= 0 && rect.top >= 0 && rect.right <= window.innerWidth && rect.bottom <= window.innerHeight,
  ).length;

  return {
    openPanelCount: panels.length,
    withinViewportCount,
    accessiblePanelCount: panels.filter(
      (panel) => !!panel.getAttribute('aria-labelledby') && !!panel.getAttribute('aria-describedby'),
    ).length,
    maxLeftOverflow: Math.max(0, ...rects.map((rect) => Math.round(-rect.left))),
    maxTopOverflow: Math.max(0, ...rects.map((rect) => Math.round(-rect.top))),
    maxRightOverflow: Math.max(0, ...rects.map((rect) => Math.round(rect.right - window.innerWidth))),
    maxBottomOverflow: Math.max(0, ...rects.map((rect) => Math.round(rect.bottom - window.innerHeight))),
  };
}

function isVisibleQaElement(element: HTMLElement): boolean {
  if (element.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
    && rect.right > 0
    && rect.bottom > 0
    && rect.left < window.innerWidth
    && rect.top < window.innerHeight;
}

function waitForQaPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

function dismissOpenTooltipForQa() {
  if (!document.querySelector('.tooltip-panel')) return;
  document.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
  }));
}

async function probeVisibleTooltips(): Promise<AgentUiTooltipProbeMetrics> {
  const triggers = Array.from(document.querySelectorAll<HTMLElement>('.tooltip-trigger'))
    .filter(isVisibleQaElement);
  const triggerEdgeCounts = { top: 0, right: 0, bottom: 0, left: 0 };
  let testedTriggerCount = 0;
  let openedPanelCount = 0;
  let withinViewportCount = 0;
  let accessiblePanelCount = 0;
  let maxLeftOverflow = 0;
  let maxTopOverflow = 0;
  let maxRightOverflow = 0;
  let maxBottomOverflow = 0;
  let maxBottomOverflowSample: AgentUiTooltipProbeMetrics['maxBottomOverflowSample'] = null;

  for (const trigger of triggers) {
    dismissOpenTooltipForQa();
    await waitForQaPaint();
    trigger.click();
    await waitForQaPaint();
    const metrics = collectTooltipMetrics();
    const panel = document.querySelector<HTMLElement>('.tooltip-panel');
    try {
      if (metrics.openPanelCount !== 1 || !panel) continue;

      testedTriggerCount += 1;
      openedPanelCount += metrics.openPanelCount;
      withinViewportCount += metrics.withinViewportCount;
      accessiblePanelCount += metrics.accessiblePanelCount;
      maxLeftOverflow = Math.max(maxLeftOverflow, metrics.maxLeftOverflow);
      maxTopOverflow = Math.max(maxTopOverflow, metrics.maxTopOverflow);
      maxRightOverflow = Math.max(maxRightOverflow, metrics.maxRightOverflow);
      maxBottomOverflow = Math.max(maxBottomOverflow, metrics.maxBottomOverflow);
      const rect = trigger.getBoundingClientRect();
      if (metrics.maxBottomOverflow > 0) {
        const panelRect = panel.getBoundingClientRect();
        const panelStyle = getComputedStyle(panel);
        maxBottomOverflowSample = {
          triggerBottom: Math.round(rect.bottom),
          panelTop: Math.round(panelRect.top),
          panelBottom: Math.round(panelRect.bottom),
          panelHeight: Math.round(panelRect.height),
          panelMaxHeight: panelStyle.maxHeight,
          placement: ['top', 'right', 'bottom', 'left'].find((side) => panel.classList.contains(`tooltip-${side}`)) || 'unknown',
        };
      }
      const edgeThreshold = 80;
      if (rect.top <= edgeThreshold) triggerEdgeCounts.top += 1;
      if (window.innerWidth - rect.right <= edgeThreshold) triggerEdgeCounts.right += 1;
      if (window.innerHeight - rect.bottom <= edgeThreshold) triggerEdgeCounts.bottom += 1;
      if (rect.left <= edgeThreshold) triggerEdgeCounts.left += 1;
    } finally {
      dismissOpenTooltipForQa();
      await waitForQaPaint();
    }
  }

  return {
    visibleTriggerCount: triggers.length,
    testedTriggerCount,
    openedPanelCount,
    withinViewportCount,
    accessiblePanelCount,
    maxLeftOverflow,
    maxTopOverflow,
    maxRightOverflow,
    maxBottomOverflow,
    maxBottomOverflowSample,
    triggerEdgeCounts,
  };
}

type CssColor = { r: number; g: number; b: number; a: number };

function parseCssColor(value: string): CssColor | null {
  const normalized = value.trim().toLowerCase();
  const match = normalized.match(/^rgba?\((.*)\)$/);
  if (!match) return null;
  const components = match[1].replace('/', ' ').split(/[ ,]+/).filter(Boolean);
  if (components.length < 3) return null;
  const channels = components.slice(0, 3).map((component) => Number.parseFloat(component));
  if (channels.some((channel) => !Number.isFinite(channel))) return null;
  const alpha = components[3] === undefined ? 1 : Number.parseFloat(components[3]);
  if (!Number.isFinite(alpha)) return null;
  return {
    r: Math.max(0, Math.min(255, channels[0])),
    g: Math.max(0, Math.min(255, channels[1])),
    b: Math.max(0, Math.min(255, channels[2])),
    a: Math.max(0, Math.min(1, alpha)),
  };
}

function compositeCssColor(foreground: CssColor, background: CssColor): CssColor {
  const alpha = foreground.a + background.a * (1 - foreground.a);
  if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: (foreground.r * foreground.a + background.r * background.a * (1 - foreground.a)) / alpha,
    g: (foreground.g * foreground.a + background.g * background.a * (1 - foreground.a)) / alpha,
    b: (foreground.b * foreground.a + background.b * background.a * (1 - foreground.a)) / alpha,
    a: alpha,
  };
}

function resolvedBackgroundColor(element: HTMLElement): CssColor | null {
  const ancestors: HTMLElement[] = [];
  let current: HTMLElement | null = element;
  while (current) {
    ancestors.push(current);
    current = current.parentElement;
  }

  let background: CssColor = { r: 0, g: 0, b: 0, a: 0 };
  for (let index = ancestors.length - 1; index >= 0; index -= 1) {
    const layer = parseCssColor(getComputedStyle(ancestors[index]).backgroundColor);
    if (layer) background = compositeCssColor(layer, background);
  }
  return background.a >= 0.99 ? background : null;
}

function relativeLuminance(color: CssColor): number {
  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function contrastRatio(first: CssColor, second: CssColor): number {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function probeRenderedContrast(): AgentUiContrastProbeMetrics {
  const selector = [
    '.btn-primary',
    '.btn-accent',
    '.view-mode-active',
    '.sidebar-focus-toggle, .focus-restore-toggle',
    '.theme-toggle',
    '.theme-toggle-options button',
    '.update-pill',
    '.missing-pill',
    '.badge',
    '.action-queue-next',
  ].join(', ');
  const elements = Array.from(document.querySelectorAll<HTMLElement>(selector))
    .filter(isVisibleQaElement);
  let checkedPairCount = 0;
  let passingPairCount = 0;
  let failingPairCount = 0;
  let minimumRatio: number | null = null;
  const failingClassNames: string[] = [];

  for (const element of elements) {
    const style = getComputedStyle(element);
    const foreground = parseCssColor(style.color);
    const background = resolvedBackgroundColor(element);
    if (!foreground || !background) continue;
    const opacity = Number.parseFloat(style.opacity);
    foreground.a *= Number.isFinite(opacity) ? Math.max(0, Math.min(1, opacity)) : 1;
    const ratio = contrastRatio(foreground, background);
    checkedPairCount += 1;
    minimumRatio = minimumRatio === null ? ratio : Math.min(minimumRatio, ratio);
    if (ratio >= 4.5) {
      passingPairCount += 1;
    } else {
      failingPairCount += 1;
      if (failingClassNames.length < 12) {
        failingClassNames.push(Array.from(element.classList).slice(0, 4).join('.'));
      }
    }
  }

  return {
    checkedElementCount: elements.length,
    checkedPairCount,
    passingPairCount,
    failingPairCount,
    minimumRatio: minimumRatio === null ? null : Math.round(minimumRatio * 100) / 100,
    failingClassNames,
  };
}

function collectAccessibilityMetrics(): AgentUiAccessibilityMetrics {
  const sectionToggles = Array.from(document.querySelectorAll<HTMLButtonElement>('.section-toggle'));
  const boundSectionToggles = sectionToggles.filter((toggle) => {
    const controlsId = toggle.getAttribute('aria-controls');
    return !!controlsId && !!document.getElementById(controlsId);
  });
  const guidanceToggles = Array.from(document.querySelectorAll<HTMLButtonElement>('.card-header[aria-controls]'));
  const boundGuidanceToggles = guidanceToggles.filter((toggle) => {
    const controlsId = toggle.getAttribute('aria-controls');
    return !!controlsId && !!document.getElementById(controlsId);
  });
  const expandedControls = Array.from(document.querySelectorAll<HTMLElement>('[aria-expanded][aria-controls]'));
  const boundExpandedControls = expandedControls.filter((control) => {
    const controlsId = control.getAttribute('aria-controls');
    return !!controlsId && !!document.getElementById(controlsId);
  });
  const focusControls = Array.from(
    document.querySelectorAll<HTMLElement>('.sidebar-focus-toggle, .focus-restore-toggle'),
  );

  return {
    mainLandmarkCount: document.querySelectorAll('main.main-content').length,
    sidebarLandmarkCount: document.querySelectorAll('aside#data-sidebar[aria-label]').length,
    labelledToolbarCount: document.querySelectorAll('.sidebar-footer[role="toolbar"][aria-label]').length,
    labelledTablistCount: document.querySelectorAll('[role="tablist"][aria-label]').length,
    activeTabCount: document.querySelectorAll('[role="tab"][aria-selected="true"]').length,
    labelledTabpanelCount: document.querySelectorAll('[role="tabpanel"][aria-labelledby]').length,
    labelledActionQueueCount: document.querySelectorAll('.action-queue[aria-labelledby]').length,
    sectionToggleCount: sectionToggles.length,
    boundSectionToggleCount: boundSectionToggles.length,
    guidanceToggleCount: guidanceToggles.length,
    boundGuidanceToggleCount: boundGuidanceToggles.length,
    expandedControlCount: expandedControls.length,
    boundExpandedControlCount: boundExpandedControls.length,
    focusControlTargetsSidebar: focusControls.some((control) => control.getAttribute('aria-controls') === 'data-sidebar'),
  };
}

function collectSimpleCardContractMetrics(): AgentUiSimpleCardContractMetrics {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.marker-card'));
  const countCardsWith = (selector: string): number => cards.filter((card) => card.querySelector(selector) !== null).length;

  return {
    cardCount: cards.length,
    openCardCount: cards.filter((card) => card.classList.contains('marker-card-open')).length,
    titleCount: countCardsWith('.simple-finding-title'),
    signalCount: countCardsWith('.simple-copy-signal'),
    whyItMattersCount: countCardsWith('.simple-copy-field:not(.simple-copy-signal)'),
    reviewActionCount: countCardsWith('.simple-next-step'),
    evidenceCount: countCardsWith('.marker-meta .tier-badge, .marker-meta .evidence-pill'),
    sectionFollowUpCount: document.querySelectorAll('.section-follow-up').length,
    detailsCount: countCardsWith('.simple-details'),
    technicalDataCount: countCardsWith('.technical-details'),
  };
}

function railWidth(): number {
  const rect = document.querySelector('.nav-region')?.getBoundingClientRect();
  return rect && rect.height > rect.width ? rect.width : 0;
}

function clickByVisibleText(text: string): { ok: boolean; detail: string } {
  const needle = normalizeUiLabel(text);
  if (!needle) return { ok: false, detail: 'empty text' };

  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>('button, a, summary, [role="button"], .tab-btn, .card-header')
  );
  // Prefer enabled matches so automation does not "click" disabled Start/Cancel shells.
  const ranked = candidates
    .map((el) => {
      const visibleLabel = el.closest(PRIVATE_UI_SELECTORS)
        ? ''
        : (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      const accessibleLabel = el.getAttribute('aria-label')?.replace(/\s+/g, ' ').trim() || '';
      const label = [visibleLabel, accessibleLabel]
        .filter(Boolean)
        .join(' · ')
        .toLowerCase();
      const exact = normalizeUiLabel(visibleLabel) === needle || normalizeUiLabel(accessibleLabel) === needle;
      if (!normalizeUiLabel(label).includes(needle)) return null;
      const disabled =
        (el as HTMLButtonElement).disabled === true ||
        el.getAttribute('aria-disabled') === 'true' ||
        el.hasAttribute('disabled');
      return { el, label, disabled, exact };
    })
    .filter((x): x is { el: HTMLElement; label: string; disabled: boolean; exact: boolean } => !!x)
    .sort((a, b) => Number(a.disabled) - Number(b.disabled) || Number(b.exact) - Number(a.exact));

  const hit = ranked[0];
  if (!hit) return { ok: false, detail: `no clickable element containing "${text}"` };
  if (hit.disabled) {
    return { ok: false, detail: `matched disabled control: ${hit.label.slice(0, 80)}` };
  }
  hit.el.click();
  return { ok: true, detail: `clicked: ${hit.label.slice(0, 80)}` };
}

function focusByVisibleText(text: string): { ok: boolean; detail: string } {
  const needle = normalizeUiLabel(text);
  if (!needle) return { ok: false, detail: 'empty text' };

  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      'button, a[href], summary, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])',
    )
  );
  const hit = candidates
    .map((el) => {
      const visibleLabel = el.closest(PRIVATE_UI_SELECTORS)
        ? ''
        : (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      const accessibleLabel = el.getAttribute('aria-label')?.replace(/\s+/g, ' ').trim() || '';
      const label = [visibleLabel, accessibleLabel]
        .filter(Boolean)
        .join(' · ')
        .toLowerCase();
      const exact = normalizeUiLabel(visibleLabel) === needle || normalizeUiLabel(accessibleLabel) === needle;
      if (!normalizeUiLabel(label).includes(needle)) return null;
      const disabled =
        (el as HTMLButtonElement).disabled === true ||
        el.getAttribute('aria-disabled') === 'true' ||
        el.hasAttribute('disabled');
      return { el, label, disabled, exact };
    })
    .filter((x): x is { el: HTMLElement; label: string; disabled: boolean; exact: boolean } => !!x)
    .sort((a, b) => Number(a.disabled) - Number(b.disabled) || Number(b.exact) - Number(a.exact))[0];

  if (!hit) return { ok: false, detail: `no focusable element containing "${text}"` };
  if (hit.disabled) return { ok: false, detail: `matched disabled control: ${hit.label.slice(0, 80)}` };
  const style = getComputedStyle(hit.el);
  const bounds = hit.el.getBoundingClientRect();
  if (style.display === 'none' || style.visibility === 'hidden' || bounds.width === 0 || bounds.height === 0) {
    return { ok: false, detail: `matched hidden control: ${hit.label.slice(0, 80)}` };
  }
  hit.el.focus();
  if (document.activeElement !== hit.el) return { ok: false, detail: 'control did not accept focus' };
  return { ok: true, detail: `focused: ${hit.label.slice(0, 80)}` };
}

function pressAllowlistedKey(key: string): { ok: boolean; detail: string } {
  // Tab, Shift+Tab, Enter, Space, Escape, arrows, Home, End, PageUp and PageDown (see agentUiQa.ts normalizeQaKey).
  return pressQaKey(key, qaDomDeps);
}

async function clickSectionByName(sectionName: string): Promise<{ ok: boolean; detail: string }> {
  const needle = normalizeUiLabel(sectionName);
  if (!needle) return { ok: false, detail: 'empty section name' };

  const findToggle = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.section-toggle')).find((candidate) =>
    normalizeUiLabel(candidate.querySelector('.section-heading-label')?.textContent || '') === needle
  );
  let button = findToggle();
  if (!button) {
    // A view or chapter nobody has opened is not built yet, so show "All findings" and open "All markers" first, as a reader would.
    document.querySelector<HTMLButtonElement>('.view-bar-item[data-view="findings"]')?.click();
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    button = findToggle();
    const chapterToggle = document.querySelector<HTMLButtonElement>('[data-report-chapter="markers"] .report-chapter-toggle');
    if (!button && chapterToggle && chapterToggle.getAttribute('aria-expanded') !== 'true') {
      chapterToggle.click();
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      button = findToggle();
    }
  }
  if (!button) return { ok: false, detail: `section not found: ${sectionName}` };
  const wasExpanded = button.getAttribute('aria-expanded') === 'true';
  button.click();
  return {
    ok: true,
    detail: `${wasExpanded ? 'collapsed' : 'expanded'}: ${sectionName}`,
  };
}

let qaRedactions: () => string[] = () => [];

const qaDomDeps: QaDomDeps = {
  isPublicTextNode: isPublicUiTextNode,
  redactions: () => qaRedactions(),
};

export function installAgentUiBridge(controllers: AgentUiControllers): () => void {
  // The open profile's name is the one profile text the bridge knows; it never appears in a returned control name.
  qaRedactions = () => {
    const name = controllers.getSelectedSample()?.name;
    return name ? [name] : [];
  };
  const api = {
    snapshot(): AgentUiSnapshot {
      const report = controllers.getReport();
      const sample = controllers.getSelectedSample();
      const labHeader = Array.from(document.querySelectorAll('.card-header h3')).find((h) =>
        (h.textContent || '').includes('Lab & screening')
      );
      const labCard = labHeader?.closest('.summary-card');
      const labCollapsed = labCard ? labCard.classList.contains('collapsed') : null;
      const catalogAssociationPanel = document.querySelector<HTMLDetailsElement>('.catalog-associations');

      return {
        title: document.title,
        activeTab: controllers.getActiveTab(),
        sample,
        hasReport: !!report,
        reportScore: report?.overall_signal_score ?? null,
        reportTitle: report?.title ?? null,
        sectionCount: report?.sections?.length ?? 0,
        labFollowupsCollapsed: labCollapsed,
        catalogAssociationPanelPresent: catalogAssociationPanel !== null,
        catalogAssociationPanelExpanded: catalogAssociationPanel?.open ?? false,
        catalogAssociationRowCount: catalogAssociationPanel?.querySelectorAll('.catalog-association-row').length ?? 0,
        riskAssociatedCopiesLabelPresent: !!document.body.innerText.match(/Risk-associated copies:/i),
        dietaryAlignmentPresent: !!document.body.innerText.match(/Dietary Alignment/i),
        dualExportButtonsPresent:
          !!document.body.innerText.match(/Export curated report JSON/i) &&
          !!document.body.innerText.match(/Export full catalog associations/i),
        urgentBadgeCount: Array.from(document.querySelectorAll('*')).filter((el) => {
          const direct = Array.from(el.childNodes)
            .filter((n) => n.nodeType === Node.TEXT_NODE)
            .map((n) => (n.textContent || '').trim())
            .join(' ');
          return /^\s*URGENT\s*$/i.test(direct);
        }).length,
        themeMode: document.documentElement.dataset.theme === 'light' || document.documentElement.dataset.theme === 'dark' || document.documentElement.dataset.theme === 'system'
          ? document.documentElement.dataset.theme
          : null,
        resourceStatus: collectResourceStatus(),
        resourceUpdatePhase: collectResourceUpdatePhase(),
        visibleTextSample: collectVisibleText(30),
        tooltip: collectTooltipMetrics(),
        accessibility: collectAccessibilityMetrics(),
        simpleCardContract: collectSimpleCardContractMetrics(),
        warningMetrics: collectWarningMetrics(),
        recommendationMetrics: collectRecommendationMetrics(),
        summaryMetrics: collectSummaryMetrics(),
        layout: collectLayoutMetrics(),
        href: location.href,
        capturedAt: new Date().toISOString(),
      };
    },
    setTab(tab: string) {
      controllers.setActiveTab(tab);
      return { ok: true as const, activeTab: controllers.getActiveTab() };
    },
    expandLabs() {
      if (controllers.expandLabFollowups) {
        controllers.expandLabFollowups();
        return { ok: true, detail: 'expandLabFollowups called' };
      }
      const labHeader = Array.from(document.querySelectorAll('.card-header h3')).find((h) =>
        (h.textContent || '').includes('Lab & screening')
      );
      const labCard = labHeader?.closest('.summary-card');
      if (!labCard) {
        return { ok: false, detail: 'Lab follow-ups card not found' };
      }
      if (labCard.classList.contains('collapsed')) {
        return clickByVisibleText('Lab & screening');
      }
      return { ok: true, detail: 'labs already expanded' };
    },
    clickText(text: string) {
      return clickByVisibleText(text);
    },
    focusText(text: string) {
      return focusByVisibleText(text);
    },
    pressKey(key: string) {
      return pressAllowlistedKey(key);
    },
    scroll(args: unknown) {
      return scrollMain(args, qaDomDeps);
    },
    focusNext(args: unknown) {
      return qaFocusNext(args, qaDomDeps);
    },
    focusReport() {
      return qaFocusReport(qaDomDeps);
    },
    probeTooltips() {
      return probeVisibleTooltips();
    },
    async probeContrast() {
      await waitForQaPaint();
      return probeRenderedContrast();
    },
    clickSection(sectionName: string) {
      return clickSectionByName(sectionName);
    },
    queryText(text: string) {
      const needle = text.toLowerCase();
      const hits: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        if (!isPublicUiTextNode(node)) {
          node = walker.nextNode();
          continue;
        }
        const value = (node.textContent || '').replace(/\s+/g, ' ').trim();
        // Keep one-character visual symbols queryable for desktop QA (for example, profile sex symbols).
        if (value.length >= 1 && value.toLowerCase().includes(needle)) {
          hits.push(value.slice(0, 160));
          if (hits.length >= 25) break;
        }
        node = walker.nextNode();
      }
      return { ok: true, count: hits.length, samples: hits.slice(0, 10) };
    },
  };

  window.__GENOMICS_CADDY_UI__ = api;

  let unlisten: UnlistenFn | null = null;
  void listen<{ id: string; method: string; args?: Record<string, unknown> }>(
    'agent-ui-request',
    async (event) => {
      const { id, method, args } = event.payload || ({} as { id: string; method: string; args?: unknown });
      try {
        let result: unknown;
        switch (method) {
          case 'snapshot':
            result = api.snapshot();
            break;
          case 'setTab': {
            const tab =
              typeof args === 'string'
                ? args
                : String((args as { tab?: string; arg?: string } | null)?.tab
                    ?? (args as { arg?: string } | null)?.arg
                    ?? '');
            result = api.setTab(tab);
            break;
          }
          case 'expandLabs':
            result = api.expandLabs();
            break;
          case 'clickText': {
            const text =
              typeof args === 'string'
                ? args
                : String((args as { text?: string; arg?: string } | null)?.text
                    ?? (args as { arg?: string } | null)?.arg
                    ?? '');
            result = api.clickText(text);
            break;
          }
          case 'focusText': {
            const text =
              typeof args === 'string'
                ? args
                : String((args as { text?: string; arg?: string } | null)?.text
                    ?? (args as { arg?: string } | null)?.arg
                    ?? '');
            result = api.focusText(text);
            break;
          }
          case 'pressKey': {
            const key =
              typeof args === 'string'
                ? args
                : String((args as { key?: string; arg?: string } | null)?.key
                    ?? (args as { arg?: string } | null)?.arg
                    ?? '');
            result = api.pressKey(key);
            break;
          }
          case 'scroll':
            result = await api.scroll(args ?? {});
            break;
          case 'focusNext':
            result = api.focusNext(args ?? {});
            break;
          case 'focusReport':
            result = api.focusReport();
            break;
          case 'probeTooltips':
            result = await api.probeTooltips();
            break;
          case 'probeContrast':
            result = await api.probeContrast();
            break;
          case 'clickSection': {
            const sectionName =
              typeof args === 'string'
                ? args
                : String((args as { section?: string; name?: string; arg?: string } | null)?.section
                    ?? (args as { name?: string } | null)?.name
                    ?? (args as { arg?: string } | null)?.arg
                    ?? '');
            result = await api.clickSection(sectionName);
            break;
          }
          case 'queryText': {
            const text =
              typeof args === 'string'
                ? args
                : String((args as { text?: string; arg?: string } | null)?.text
                    ?? (args as { arg?: string } | null)?.arg
                    ?? '');
            result = api.queryText(text);
            break;
          }
          default:
            await emit('agent-ui-response', {
              id,
              ok: false,
              error: `Unknown UI method: ${method}`,
            });
            return;
        }
        await emit('agent-ui-response', { id, ok: true, result });
      } catch (e) {
        await emit('agent-ui-response', {
          id,
          ok: false,
          error: String(e),
        });
      }
    }
  ).then((fn) => {
    unlisten = fn;
  });

  return () => {
    unlisten?.();
    if (window.__GENOMICS_CADDY_UI__ === api) {
      delete window.__GENOMICS_CADDY_UI__;
    }
  };
}
