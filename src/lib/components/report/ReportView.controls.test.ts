import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./ReportView.svelte', import.meta.url), 'utf8');
const theme = readFileSync(new URL('../../styles/theme.css', import.meta.url), 'utf8');

describe('Simple-first report controls', () => {
  it('keeps advanced filters in a disclosure that starts closed in every reading mode', () => {
    expect(source).toContain('<div class="report-controls no-print">');
    expect(source).toContain('let reportFiltersOpen = $state(false);');
    expect(source).toContain('<details class="report-filter-details" bind:open={reportFiltersOpen}>');
    expect(source).toContain('<summary>Filters &amp; ordering</summary>');
  });

  it('keeps the reading-mode group available outside the advanced filter disclosure', () => {
    const detailsStart = source.indexOf('<details class="report-filter-details"');
    const detailsEnd = source.indexOf('</details>', detailsStart);
    const filterDetails = source.slice(detailsStart, detailsEnd);
    const modeGroupIndex = source.indexOf('<div class="mode-group"');

    expect(filterDetails).toContain('bind:checked={showBenign}');
    expect(filterDetails).toContain('bind:value={tierFilter}');
    expect(filterDetails).toContain('bind:value={sortBy}');
    expect(filterDetails).not.toContain('class="mode-group"');
    expect(modeGroupIndex).toBeLessThan(detailsStart);
  });

  it('starts the report reading flow with mode selection, then optional filters', () => {
    const modeGroupIndex = source.indexOf('<div class="mode-group"');
    const filterDetailsIndex = source.indexOf('<details class="report-filter-details"');
    expect(modeGroupIndex).toBeGreaterThan(-1);
    expect(filterDetailsIndex).toBeGreaterThan(modeGroupIndex);
    expect(theme).toContain('.mode-group {\n  margin-left: 0;\n}');
  });

  it('gives the disclosure a keyboard-sized target and preserves narrow mode controls', () => {
    const filterSummary = theme.match(/\.report-filter-details > summary \{[\s\S]*?\n\}/)?.[0] ?? '';
    const narrow = theme.match(/@media \(max-width: 720px\) \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(filterSummary).toContain('min-height: 44px;');
    expect(filterSummary).toContain('var(--surface-subtle)');
    expect(theme).toContain('.report-filter-details[open] .filter-bar');
    expect(narrow).toContain('.report-controls');
    expect(narrow).toContain('.report-controls .view-mode-buttons');
    expect(narrow).toContain('.report-controls .view-mode-btn');
  });

  it('routes section collapse changes through an explicit parent updater', () => {
    expect(source).toContain('function setSectionCollapsed(sectionName: string, isCollapsed: boolean)');
    expect(source).toContain('collapsed={collapsedSections[section.name]}');
    expect(source).toContain('onCollapsedChange={(isCollapsed) => void toggleSectionInPlace(section.name, isCollapsed)}');
    expect(source).not.toContain('bind:collapsed={collapsedSections[section.name]}');
  });

  it('keeps one health area open at a time and offers no way to open them all', () => {
    expect(source).toContain('collapsedSections = withSectionCollapsed(previous, sectionName, isCollapsed);');
    expect(source).toContain('collapsedSections = keepOneOpen(initial, sections.map((section) => section.name));');
    expect(source).not.toMatch(/Expand all|Collapse all|expandAll|collapseAll/);
    expect(source).not.toMatch(/for \(const sec of filteredSections\) setSectionCollapsed|uniqueSections\.forEach/);
  });

  it('owns and scopes section-collapse persistence per profile', () => {
    expect(source).toContain('function sectionCollapseStorageKey(sampleId: number, sectionName: string)');
    expect(source).toContain('return `section-collapsed-v2-${sampleId}-${sectionName}`;');
    expect(source).toContain('let loadedCollapseProfileId = $state<number | null>(null);');
    expect(source).toContain('const profileChanged = loadedCollapseProfileId !== profileId;');
    expect(source).toContain('persistSectionCollapsed(name, value);');
    expect(source).not.toContain('section-collapsed-${sec.name}');
  });

  it('keeps the Simple landing focused on the profile and action queue', () => {
    const reportHeaderIndex = source.indexOf('<ReportHeader');
    const summaryIndex = source.indexOf('<DashboardSummaryPanel');
    const heroIndex = source.indexOf('<header class="report-hero no-print">');

    expect(source).toContain('{#if presentationMode !== \'simple\'}\n    <header class="report-hero no-print">');
    expect(reportHeaderIndex).toBeGreaterThan(-1);
    expect(summaryIndex).toBeGreaterThan(reportHeaderIndex);
    expect(heroIndex).toBeGreaterThan(summaryIndex);
  });

  it('explains how to reveal Clinical tables when report sections are collapsed', () => {
    expect(source).toContain("let clinicalSectionsExpanded = $derived(");
    expect(source).toContain('Clinical view is ready.');
    expect(source).toContain('Open a health area below to see its structured findings table. One area is open at a time.');
    expect(source).toContain('class="clinical-empty-hint" role="status"');
  });

  it('shows Clinical data provenance once at the report level', () => {
    expect(source).toContain("let clinicalProvenanceExpanded = $state(false);");
    expect(source).toContain('{#if presentationMode === \'clinical\'}\n    <details class="clinical-provenance" bind:open={clinicalProvenanceExpanded}>');
    expect(source).toContain('<summary>About the data in Clinical view</summary>');
    expect(source).toContain('<strong>DNA array</strong> Genotype calls shown in the tables.');
    expect(source).toContain('<strong>Personal context</strong> Symptoms, medications, and goals are not DNA findings.');
    expect(source).toContain('const previousClinicalProvenanceExpanded = clinicalProvenanceExpanded;');
    expect(source).toContain('if (presentationMode === \'clinical\') clinicalProvenanceExpanded = true;');
  });
  it('owns chapter open state per profile and persists it through the chapter helpers', () => {
    expect(source).toContain('let chapterOpen = $state<ReportChapterOpenState>(defaultChapterOpen());');
    expect(source).toContain('chapterOpen = readChapterOpen(localStorage, profileId);');
    expect(source).toContain('writeChapterOpen(localStorage, selectedSample.id, next);');
    expect(source).toContain('onChapterToggle={setChapterOpen}');
    expect(source).toContain('onSelectView={selectView}');
    expect(source).not.toContain('revealAnchor');
    expect(source).toContain('markerCount={visibleMarkerCount}');
  });

  it('opens the markers chapter before every marker, section and focus jump', () => {
    const jumpToSection = source.slice(source.indexOf('function handleJumpToSection'), source.indexOf('function handleJumpToMarker('));
    const jumpToMarker = source.slice(source.indexOf('function handleJumpToMarker('), source.indexOf('$effect(() => {\n    if (!generatedReport || !selectedSample?.id) return;'));
    const jumpToMarkers = source.slice(source.indexOf('function handleJumpToMarkers'), source.indexOf('function setSectionCollapsed'));
    const focus = source.slice(source.indexOf('async function focusFindings'), source.indexOf('function clearReportFilters'));
    expect(jumpToSection).toContain("openChapter('markers');");
    expect(jumpToMarker).toContain("openChapter('markers');");
    expect(jumpToMarkers).toContain("openChapter('markers');");
    expect(focus).toContain("openChapter('markers');");
  });

  it('loads chapter state before the Plan "View proof" jump effect runs', () => {
    const load = source.indexOf('chapterOpen = readChapterOpen(localStorage, profileId);');
    const jump = source.indexOf('const target = jumpToLinkId;');
    expect(load).toBeGreaterThan(-1);
    expect(jump).toBeGreaterThan(load);
  });

  it('puts the reading controls and marker cards in the markers chapter and the notices in the reference chapter', () => {
    const markers = source.indexOf('{#snippet markersChapter()}');
    const reference = source.indexOf('{#snippet referenceChapter()}');
    expect(markers).toBeGreaterThan(source.indexOf('<DashboardSummaryPanel'));
    expect(reference).toBeGreaterThan(markers);
    const markersBody = source.slice(markers, reference);
    expect(markersBody).toContain('<div class="report-controls no-print">');
    expect(markersBody).toContain('<div class="sections-container">');
    expect(markersBody).toContain('<header class="report-hero no-print">');
    const referenceBody = source.slice(reference, source.indexOf('</DashboardSummaryPanel>'));
    expect(referenceBody).toContain('<ReferenceIndex report={generatedReport} />');
    expect(referenceBody).toContain('catalog-warnings-banner');
    expect(source).toContain('<VectorPromotedSection');
    expect(source).toContain('<DiscoveredFindingsBanner');
  });

  it('opens every chapter for printing and restores the on-screen choice without saving it', () => {
    const print = source.slice(source.indexOf('async function printReport()'), source.indexOf('async function printClinicianSummary'));
    expect(print).toContain('const previousChapterOpen = { ...chapterOpen };');
    expect(print).toContain('chapterOpen = allChaptersOpen();');
    expect(print).toContain('chapterOpen = previousChapterOpen;');
    expect(print).not.toContain('writeChapterOpen');
  });

  it('does not restate the chapter title and purpose in the markers chapter hero', () => {
    expect(source).not.toContain('report-hero-title');
    expect(source).not.toContain('Curated genetic context for');
    expect(source).toContain('Looking beyond packs?');
    expect(source).toContain('Open Discovery');
  });
});
