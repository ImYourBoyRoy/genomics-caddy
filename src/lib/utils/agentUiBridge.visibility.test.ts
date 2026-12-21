import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./agentUiBridge.ts', import.meta.url), 'utf8');

describe('agent UI bridge visibility boundary', () => {
  it('keeps closed disclosure summaries visible but excludes their hidden bodies', () => {
    expect(source).toContain("const closedDetails = element.closest('details:not([open])');");
    expect(source).toContain('if (closedDetails && !element.closest(\'summary\')) return false;');
  });

  it('keeps single-character visual symbols queryable for desktop QA', () => {
    expect(source).toContain('profile sex symbols');
    expect(source).toContain('if (value.length >= 1 && value.toLowerCase().includes(needle))');
  });

  it('reports only safe width metadata for overflowing report descendants', () => {
    expect(source).toContain('overflowingElements: Array<{');
    expect(source).toContain('classes: Array.from(element.classList).slice(0, 4),');
    expect(source).toContain('rightOverflow: Math.max(0, Math.round(rightOverflow)),');
    expect(source).toContain('parentClasses,');
    expect(source).toContain("element.closest('details:not([open])')");
    expect(source).toContain("element.closest('.clinical-findings-table thead')");
    expect(source).toContain("element.classList.contains('sr-only')");
    expect(source).not.toContain('element.textContent');
    expect(source).not.toContain('element.id');
  });

  it('does not treat display-contents wrappers or fixed overlays as report bounds', () => {
    expect(source).toContain("if (style.position === 'fixed') return true;");
    expect(source).toContain("['hidden', 'clip'].includes(parentStyle.overflow)");
    expect(source).toContain('function getLayoutParent(element: HTMLElement, root: HTMLElement)');
    expect(source).toContain("getComputedStyle(parent).display === 'contents'");
    expect(source).toContain('const parent = getLayoutParent(element, root);');
    expect(source).toContain('parent?.getBoundingClientRect().width');
    expect(source).not.toContain('const parentWidth = parent?.clientWidth');
  });

  it('provides an unambiguous section-toggle action for local QA', () => {
    expect(source).toContain('clickSection: (sectionName: string)');
    expect(source).toContain("document.querySelectorAll<HTMLButtonElement>('.section-toggle')");
    expect(source).toContain('candidate.querySelector(\'.section-heading-label\')');
    expect(source).toContain('clickSectionByName(sectionName)');
    expect(source).toContain('const wasExpanded = button.getAttribute(\'aria-expanded\') === \'true\';');
    expect(source).toContain('${wasExpanded ? \'collapsed\' : \'expanded\'}: ${sectionName}');
  });

  it('supports privacy-safe keyboard interaction checks for local QA', () => {
    expect(source).toContain('focusText: (text: string)');
    expect(source).toContain('pressKey: (key: string)');
    expect(source).toContain('function focusByVisibleText(text: string)');
    expect(source).toContain('function pressAllowlistedKey(key: string)');
    expect(source).toContain("summary, input, select, textarea, [role=\"button\"]");
    expect(source).toContain('document.activeElement !== hit.el');
    expect(source).toContain("['Escape', 'Tab', 'Enter', ' '].includes(normalizedKey)");
    expect(source).toContain('activeElement.dispatchEvent(new KeyboardEvent');
  });

  it('can activate native disclosure summaries during fixture QA', () => {
    expect(source).toContain('button, a, summary, [role="button"], .tab-btn, .card-header');
    expect(source).toContain('button, a[href], summary, input, select, textarea');
  });

  it('exposes aggregate tooltip bounds without exposing tooltip content', () => {
    expect(source).toContain('export interface AgentUiTooltipMetrics');
    expect(source).toContain('export interface AgentUiTooltipProbeMetrics');
    expect(source).toContain('tooltip: AgentUiTooltipMetrics;');
    expect(source).toContain('function collectTooltipMetrics()');
    expect(source).toContain('async function probeVisibleTooltips()');
    expect(source).toContain("document.querySelectorAll<HTMLElement>('.tooltip-trigger')");
    expect(source).toContain('triggerEdgeCounts');
    expect(source).toContain('probeTooltips: () => Promise<AgentUiTooltipProbeMetrics>');
    expect(source).not.toContain('trigger.textContent');
    expect(source).toContain('withinViewportCount');
    expect(source).toContain('accessiblePanelCount');
    expect(source).toContain('maxRightOverflow');
    expect(source).toContain('maxBottomOverflowSample');
    expect(source).toContain('panelHeight: Math.round(panelRect.height)');
    expect(source).not.toContain('panel.innerText');
    expect(source).toContain('function dismissOpenTooltipForQa()');
    expect(source).toContain('dismissOpenTooltipForQa();');
    expect(source).toContain('finally {');
    expect(source).not.toContain('panel.textContent');
  });

  it('exposes only aggregate rendered contrast metrics', () => {
    expect(source).toContain('export interface AgentUiContrastProbeMetrics');
    expect(source).toContain('checkedElementCount: number;');
    expect(source).toContain('minimumRatio: number | null;');
    expect(source).toContain('failingClassNames: string[];');
    expect(source).toContain('function probeRenderedContrast()');
    expect(source).toContain('resolvedBackgroundColor(element)');
    expect(source).toContain('ratio >= 4.5');
    expect(source).toContain('probeContrast: () => Promise<AgentUiContrastProbeMetrics>');
    expect(source).not.toContain('failingClassNames.push(element.textContent');
  });

  it('exposes only aggregate landmark and ARIA relationship metrics', () => {
    expect(source).toContain('export interface AgentUiAccessibilityMetrics');
    expect(source).toContain('accessibility: AgentUiAccessibilityMetrics;');
    expect(source).toContain('function collectAccessibilityMetrics()');
    expect(source).toContain("document.querySelectorAll('main.main-content').length");
    expect(source).toContain("document.querySelectorAll('aside#data-sidebar[aria-label]').length");
    expect(source).toContain("document.querySelectorAll('.sidebar-footer[role=\"toolbar\"][aria-label]').length");
    expect(source).toContain("document.querySelectorAll('[role=\"tabpanel\"][aria-labelledby]').length");
    expect(source).toContain('boundSectionToggleCount');
    expect(source).toContain('guidanceToggleCount');
    expect(source).toContain('boundGuidanceToggleCount');
    expect(source).toContain('expandedControlCount');
    expect(source).toContain('boundExpandedControlCount');
    expect(source).toContain("focusControls.some((control) => control.getAttribute('aria-controls') === 'data-sidebar')");
    expect(source).not.toContain('accessibility.textContent');
  });

  it('reports the visible mobile data-controls launcher without exposing profile text', () => {
    expect(source).toContain('mobileDataControlsTogglePresent: boolean;');
    expect(source).toContain("document.querySelector<HTMLElement>('.mobile-sidebar-toggle')");
    expect(source).toContain('mobileDataControlsTogglePresent: !!mobileSidebarToggle');
  });

  it('exposes only aggregate Simple-card contract metrics', () => {
    expect(source).toContain('export interface AgentUiSimpleCardContractMetrics');
    expect(source).toContain('simpleCardContract: AgentUiSimpleCardContractMetrics;');
    expect(source).toContain('function collectSimpleCardContractMetrics()');
    expect(source).toContain("countCardsWith('.simple-finding-title')");
    expect(source).toContain("countCardsWith('.simple-copy-signal')");
    expect(source).toContain("countCardsWith('.simple-copy-field:not(.simple-copy-signal)')");
    expect(source).toContain("countCardsWith('.simple-next-step')");
    expect(source).toContain("countCardsWith('.marker-meta .tier-badge, .marker-meta .evidence-pill')");
    expect(source).toContain("document.querySelectorAll('.section-follow-up').length");
    expect(source).toContain("countCardsWith('.simple-details')");
    expect(source).toContain("countCardsWith('.technical-details')");
    expect(source).not.toContain('simpleCardContract.textContent');
  });

  it('exposes only aggregate warning-routing metrics', () => {
    expect(source).toContain('export interface AgentUiWarningMetrics');
    expect(source).toContain('warningMetrics: AgentUiWarningMetrics;');
    expect(source).toContain('function collectWarningMetrics()');
    expect(source).toContain('genericWarningPhraseCount');
    expect(source).toContain('duplicateGenericWarningPhraseCount');
    expect(source).toContain('actionableAlertCount');
    expect(source).toContain('clinicalReviewAlertCount');
    expect(source).toContain("document.querySelectorAll('[data-warning-kind=\"actionable_safety\"]')");
    expect(source).toContain("document.querySelectorAll('.report-legend-details').length");
    expect(source).toContain("document.querySelectorAll('.app-reference-note').length");
    expect(source).toContain("document.querySelectorAll('.legal-page').length");
    expect(source).not.toContain('genericWarningPhraseCount: genericPhrases.join');
  });

  it('exposes only aggregate food and supplement presentation metrics', () => {
    expect(source).toContain('export interface AgentUiRecommendationMetrics');
    expect(source).toContain('recommendationMetrics: AgentUiRecommendationMetrics;');
    expect(source).toContain('foodTileCount: foodRows.length');
    expect(source).toContain('supplementTileCount: supplementRows.length');
    expect(source).toContain('tileOverflowCount');
    expect(source).toContain('readingOrderValid: visibleRows.every(rowOrderIsValid)');
    expect(source).toContain('geneTextQuieterThanInstruction');
    expect(source).toContain('geneToneWarmAmber');
    expect(source).toContain('themedActionCount');
    expect(source).not.toContain('recommendationMetrics.textContent');
    expect(source).not.toContain('recommendationMetrics.innerText');
  });

  it('exposes only aggregate counts for Your summary, never its text', () => {
    expect(source).toContain('export interface AgentUiSummaryMetrics');
    expect(source).toContain('summaryMetrics: AgentUiSummaryMetrics;');
    expect(source).toContain('summaryMetrics: collectSummaryMetrics(),');
    expect(source).toContain("root.querySelectorAll<HTMLElement>('.summary-concern')");
    expect(source).toContain("'.summary-food-row'");
    expect(source).toContain('confidenceChipsWithoutText');
    expect(source).toContain('disclosureWithoutAriaExpanded');
    const body = source.slice(source.indexOf('function collectSummaryMetrics'), source.indexOf('function collectTooltipMetrics'));
    expect(body).not.toContain('innerText');
  });

  it('exposes aggregate focus geometry without exposing report content', () => {
    expect(source).toContain('focusControlOverlapsContent: boolean;');
    expect(source).toContain('focusControlBottom: number | null;');
    expect(source).toContain('firstContentTop: number | null;');
    expect(source).toContain('sidebarFocusControlTop: number | null;');
    expect(source).toContain('sidebarFocusControlRightGap: number | null;');
    expect(source).toContain('sidebarFocusControlInsideSidebar: boolean;');
    expect(source).toContain('sidebarFocusControlOverlapsBrand: boolean;');
    expect(source).toContain("document.querySelector<HTMLElement>('.focus-restore-toggle')");
    expect(source).toContain("document.querySelectorAll<HTMLElement>('.sidebar-focus-toggle, .focus-restore-toggle')");
    expect(source).toContain("document.querySelector<HTMLElement>('.sidebar-focus-toggle')");
    expect(source).toContain("document.querySelectorAll<HTMLElement>('.sidebar .brand-logo, .sidebar .brand h2')");
    expect(source).toContain('sidebarFocusControlInsideSidebar');
    expect(source).toContain('sidebarFocusControlOverlapsBrand');
    expect(source).toContain("document.querySelector<HTMLElement>('.main-content > *')");
  });

  it('exposes only aggregate toolbar and action-queue geometry plus the selected theme mode', () => {
    expect(source).toContain('actionQueueWidth: number | null;');
    expect(source).toContain('profileNameCount: number;');
    expect(source).toContain('profileNameMinWidth: number | null;');
    expect(source).toContain('actionQueueShellWidth: number | null;');
    expect(source).toContain('actionQueueColumnCount: number | null;');
    expect(source).toContain('actionQueueItemMaxWidth: number | null;');
    expect(source).toContain('actionQueueItemCount: number;');
    expect(source).toContain('actionQueueRanks: number[];');
    expect(source).toContain('actionQueueConcernTones: string[];');
    expect(source).toContain('reportOverviewWidth: number | null;');
    expect(source).toContain('dashboardGuidanceWidth: number | null;');
    expect(source).toContain('dashboardGuidanceCardMaxWidth: number | null;');
    expect(source).toContain('liftoverStatusHeight: number | null;');
    expect(source).toContain('markerGridWidth: number | null;');
    expect(source).toContain('markerGridColumnGap: number | null;');
    expect(source).toContain('markerCardMinWidth: number | null;');
    expect(source).toContain('markerCardMaxWidth: number | null;');
    expect(source).toContain('expandedSectionNames: string[];');
    expect(source).toContain('clinicalProvenanceCount: number;');
    expect(source).toContain('settingsButtonInSidebarFooter: boolean;');
    expect(source).toContain('topToolbarPresent: boolean;');
    expect(source).toContain('themeMenuOpen: boolean;');
    expect(source).toContain('appContextMenuInstalled: boolean;');
    expect(source).toContain("document.querySelector<HTMLElement>('.review-list')");
    expect(source).toContain("document.querySelectorAll<HTMLElement>('.review-row')");
    expect(source).toContain('item.dataset.priority');
    expect(source).toContain('item.dataset.concern');
    expect(source).toContain("document.querySelectorAll<HTMLElement>('.samples-card .sample-name-text')");
    expect(source).toContain('profileNameWidths.length ? Math.min(...profileNameWidths) : null');
    expect(source).toContain("document.querySelector<HTMLElement>('.action-queue')");
    expect(source).toContain("document.querySelector<HTMLElement>('.report-top')");
    expect(source).toContain("document.querySelector<HTMLElement>('.grid-layout')");
    expect(source).toContain("document.querySelector('.sidebar-footer .sidebar-settings-button') !== null");
    expect(source).toContain("document.querySelector('.focus-toolbar') !== null");
    expect(source).toContain("document.querySelector('.theme-options') !== null");
    expect(source).toContain("document.documentElement.dataset.contextMenu === 'genomics-caddy'");
    expect(source).toContain("themeMode: 'system' | 'light' | 'dark' | null;");
    expect(source).toContain('document.documentElement.dataset.theme');
    expect(source).not.toContain('actionQueue.textContent');
    expect(source).toContain('actionQueueItemCount: actionQueueItems.length');
    expect(source).toContain('markerGrid ? Math.round(markerGrid.getBoundingClientRect().width) : null');
    expect(source).toContain('getGridColumnGap(markerGrid)');
    expect(source).toContain("getWidthBounds('.marker-card')");
    expect(source).toContain("getWidthBounds('.review-row')");
    expect(source).toContain("getWidthBounds('.grid-layout .summary-card')");
    expect(source).toContain("document.querySelectorAll<HTMLButtonElement>('.section-toggle[aria-expanded=\"true\"]')");
    expect(source).toContain('expandedSectionNames,');
    expect(source).toContain("clinicalProvenanceCount: document.querySelectorAll('.clinical-provenance').length");
    expect(source).toContain('liftoverStatus ? Math.round(liftoverStatus.getBoundingClientRect().height) : null');
  });

  it('exposes only the aggregate collapsed resource-status category', () => {
    expect(source).toContain("resourceStatus: 'checking' | 'current' | 'attention' | 'error' | null;");
    expect(source).toContain('resourceUpdatePhase: AgentUiResourceUpdatePhase | null;');
    expect(source).toContain("document.querySelector<HTMLElement>('[data-resource-update-phase]')?.dataset.resourceUpdatePhase");
    expect(source).toContain("'reloading'");
    expect(source).toContain('resourceUpdatePhase: collectResourceUpdatePhase(),');
    expect(source).toContain('function collectResourceStatus()');
    expect(source).toContain("document.querySelector<HTMLElement>('.sidebar-settings-button')?.dataset.resourceStatus");
    expect(source).toContain('resourceStatus: collectResourceStatus(),');
    expect(source).not.toContain('statusPill.textContent');
    expect(source).not.toContain('.data-updates-toggle');
  });

  it('exposes only aggregate visibility metrics for catalog associations', () => {
    expect(source).toContain('catalogAssociationPanelPresent: catalogAssociationPanel !== null');
    expect(source).toContain('catalogAssociationPanelExpanded: catalogAssociationPanel?.open ?? false');
    expect(source).toContain("catalogAssociationPanel?.querySelectorAll('.catalog-association-row').length ?? 0");
    expect(source).not.toContain('catalogAssociationPanel.textContent');
  });
});
