import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./DashboardSummaryPanel.svelte', import.meta.url), 'utf8');
const styleBlock = source.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
const theme = readFileSync(new URL('../../styles/theme.css', import.meta.url), 'utf8');

describe('DashboardSummaryPanel semantic styling', () => {
  it('keeps report-panel colors in shared semantic tokens', () => {
    expect(styleBlock).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(styleBlock).not.toMatch(/\brgba?\(/i);
  });

  it('retains explicit semantic states for the primary guidance surfaces', () => {
    const requiredTokens = [
      '--status-warning-bg',
      '--status-info-bg',
      '--status-success-bg',
      '--status-danger-bg',
      '--status-accent-bg',
      '--surface-card',
      '--surface-subtle',
      '--border-color',
      '--text-primary',
      '--text-secondary',
    ];

    for (const token of requiredTokens) {
      expect(styleBlock).toContain(`var(${token})`);
    }
  });

  it('separates broader research links from condition-specific ClinVar lab records', () => {
    expect(source).toContain('Other database links for curated markers');
    expect(source).toContain('These links come from curated research references.');
    expect(source).toContain('may not identify a lab report for the exact condition');
    expect(source).toContain('.catalog-associations-summary::after');
    expect(source).toContain(".catalog-associations[open] > .catalog-associations-summary::after { content: '▾'; }");
    expect(source).toContain('.catalog-associations-summary:focus-visible');
  });

  it('does not present population GWAS overlap as a personal mood or BPD risk', () => {
    expect(source).not.toContain('Published research at your loci');
    expect(source).not.toContain('Potential BPD-adjacent symptom patterns');
    expect(source).not.toContain('bpdStudyLocusCountLabel');
    expect(source).not.toContain('potential symptom domains');
    expect(source).toContain('Other database links for curated markers');
  });

  it('keeps repeated guidance boundaries compact and keeps personal context out of the report', () => {
    expect(source).toContain('Food choices linked to the pathways found in this profile.');
    expect(source).toContain('Options linked to the pathways found in this profile.');
    expect(source).toContain('DNA-informed starting points for training, recovery, and self-tracking.');
    expect(source).toContain('DNA-linked medication and treatment topics found in this report.');
    expect(source).toContain('Medication pathways');
    expect(source).toContain('plan.medicationPathways');
    expect(source).toContain('Grouped by priority');
    expect(source).not.toContain('Conditional prompts, not permanent food rules.');
    expect(source).not.toContain('Review interactions and health context before use.');
    expect(source).not.toContain('Planning prompts for training and recovery — not activity clearance.');
    expect(source).not.toContain('Compare this with current medications and past responses.');
    expect(source).not.toContain('Grouped by priority for clinician discussion.');
    expect(source).not.toContain('A genotype match is not a permanent food restriction;');
    expect(source).not.toContain('This selection is self-reported, stored per DNA profile, and is never inferred');
    expect(source).not.toContain('Every supplement item is a discussion prompt, not a prescription.');
    expect(source).not.toContain('Genotype may provide weak context for training questions.');
    expect(source).not.toContain('Raw consumer DNA is not a complete clinical PGx result');
    expect(source).not.toContain('DNA cannot measure current hormones or diagnose a condition or medication response.');
    expect(source).not.toContain('Ask for / record');
    expect(source).not.toContain('Do not do from raw DNA');
    expect(source).not.toContain('medication-columns');
    expect(source).not.toContain('Grouped by priority for clinician discussion; seek care promptly for acute symptoms.');
    expect(source).not.toContain('{Math.min(plan.topFindings.length, 5)} of 5');
    expect(source).toContain("{#if presentationMode !== 'simple' && plan.safetyNotes.length > 0}");
    expect(source).toContain('<summary>Safety details</summary>');
    expect(source).not.toContain('Profile context only; kept separate from DNA findings.');
    expect(source).not.toContain('Optional reproductive & hormone context');
    expect(source).not.toContain('Optional cycle and hormone context');
    expect(source).not.toContain('personalSafetyContext');
    expect(source).not.toContain('CycleDiaryEditor');
    expect(source).not.toContain('ReproductiveContextEditor');
  });

  it('renders supplement ideas as grouped themes without the per-idea card markup', () => {
    expect(source).toContain('<RecommendationThemeGroupList themes={plan.supplementThemes}');
    expect(source).not.toContain('getCompactSupplementName');
    expect(source).not.toContain('supplement-item');
    expect(source).toContain('plan.supplementAvoid');
  });

  it('renders food ideas and foods to limit as grouped themes, one card per theme', () => {
    expect(source).toContain("import RecommendationThemeGroupList from './RecommendationThemeGroupList.svelte';");
    expect(source).toContain('<RecommendationThemeGroupList themes={plan.diet.themes}');
    expect(source).toContain('onJumpToMarker={jumpToThemeMarkers}');
    expect(source).toContain('function jumpToThemeMarkers(linkIds: string[]): void');
    // The old per-idea card markup, helpers and styles are gone.
    for (const dead of [
      'getCompactGuidanceText',
      'recommendationBasis',
      'recommendationGenes',
      'viewRecommendationMarkers',
      'recommendation-row',
      'dietary-items',
      'diet-column',
      'supplement-columns',
      '{#each plan.diet.favorItems',
      '{#each plan.diet.avoidItems',
      '{#each plan.supplements as s',
      '{#each plan.supplementAvoid as s',
    ]) {
      expect(source, dead).not.toContain(dead);
    }
    expect(source).toContain('<summary>Food safety checks ({plan.foodSafety.relevantRules.length})</summary>');
    expect(source).toContain('<summary>Safety details</summary>');
  });

  it('renders a compact DNA-linked allergy map without the generic exposure checklist', () => {
    expect(source).toContain('Allergy &amp; sensitivity map');
    expect(source).toContain('Matched pathways');
    expect(source).toContain('Medication safety routes');
    expect(source).toContain('allergySensitivityCatalog.display.dna_intro');
    expect(source).toContain('context.relevance');
    expect(source).toContain('context.matched_genes');
    expect(source).toContain('matched DNA {context.matched_marker_link_ids.length === 1 ?');
    expect(source).not.toContain('Exposure history');
    expect(source).not.toContain('plan.allergy.exposureChecklists');
    expect(source).not.toContain('allergySensitivityCatalog.display.exposure_intro');
    expect(source).not.toContain('allergy-next-line');
    expect(styleBlock).not.toContain('.allergy-map-grid');
    expect(styleBlock).not.toContain('.allergy-exposure-grid');
    expect(styleBlock).toContain('.insight-tile-relevance');
  });

  it('renders complete guidance lists without Show more controls', () => {
    expect(source).toContain('simpleFramework');
    expect(source).toContain('activity-framework');
    expect(source).toContain('activity-domain-grid');
    expect(source).toContain('Build around');
    expect(source).toContain('Watch for');
    expect(source).toContain('Verify when relevant');
    expect(source).toContain('Pause and get prompt care for');
    expect(styleBlock.match(/\.activity-domain-grid \{[\s\S]*?\n  \}/)?.[0]).toContain('grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));');
    expect(source).toContain('{#each plan.activity.principles as principle (principle)}');
    expect(source).toContain("function activityItems(domain: ActivityDomain, kind: ActivityListKey): string[]");
    expect(source).toContain("const compactKey = kind === 'favor'");
    expect(source).toContain("activityItems(domain, 'favor')");
    expect(source).toContain("activityItems(domain, 'confirm_with')");
    expect(source).not.toContain('Show 1 more');
    expect(source).not.toContain('guidance-more');
    expect(source).not.toContain('previewGuidance');
    expect(source).not.toContain('remainingGuidance');
    expect(styleBlock).toContain('.guidance-details > summary');
    expect(styleBlock).toContain('min-height: 32px;');
  });

  it('keeps repeated action steps concise instead of repeating warning copy', () => {
    expect(source).toContain('<ReviewFirstList');
    expect(source).not.toContain('<strong>Next helpful step:</strong>');
    expect(source).not.toContain('Ask a qualified clinician whether medical-grade confirmation');
  });

  it('keeps collapsible guidance titles as real headings outside button descendants', () => {
    expect(source).toContain('<h3 class="card-header-heading">');
    expect(source).toContain('<span class="card-header-title">Food ideas</span>');
    expect(source).not.toContain('class="card-header-title" role="heading" aria-level="3"');
    expect(styleBlock).toContain('.card-header-heading {');
  });

  it('bounds long guidance titles beside the collapse control', () => {
    const title = styleBlock.match(/\.card-header-title \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const chevron = styleBlock.match(/\.chevron \{[\s\S]*?\n  \}/)?.[0] ?? '';

    expect(title).toContain('min-width: 0;');
    expect(title).toContain('overflow-wrap: anywhere;');
    expect(chevron).toContain('flex: 0 0 auto;');
  });

  it('provides a compact health-area index that targets report section headers', () => {
    expect(source).toContain('Explore all health areas');
    expect(source).toContain('healthAreaSections');
    expect(source).toContain('<details class="health-area-index summary-card card">');
    expect(source).toContain('<summary class="health-area-index-heading">');
    expect(source).toContain('<nav aria-labelledby="health-area-index-title">');
    expect(source).not.toContain('<details class="health-area-index summary-card card" open');
    expect(source).toContain("href={'#' + sectionAnchorId(section.name)}");
    expect(source).toContain('onJumpToSection?.(section.name)');
    expect(source).toContain('{section.markers.length} markers');
    expect(source).toContain('Jump to a health area for complete findings, evidence, and technical details.');
    expect(styleBlock).toContain('.health-area-index[open] > .health-area-index-heading::before');
    expect(theme).toContain('.main-content .dashboard-v2 .health-area-index[open] > .health-area-index-heading::before');

    const index = styleBlock.match(/\.health-area-index \{[\s\S]*?\.actionability-safety/)?.[0] ?? '';
    expect(index).toContain('grid-template-columns: repeat(auto-fit');
    expect(index).toContain('min-height: 44px;');
    expect(index).toContain('overflow-wrap: anywhere;');
    expect(index).not.toMatch(/(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i);
  });

  it('scopes collapsed dashboard preferences per profile and keeps review/labs open', () => {
    expect(source).toContain('sampleId: number;');
    expect(source).toContain('let loadedCollapseProfileId = $state<number | null>(null);');
    expect(source).toContain('genomics_dashboard_collapsed_v4_${profileId}');
    expect(source).toContain('labTests: false');
    expect(source).toContain('topFindings: false');
    expect(source).toContain('const defaults = {');
    expect(source).toContain('loadedCollapseProfileId === sampleId');
    expect(source).not.toContain("localStorage.getItem('genomics_dashboard_collapsed')");
  });

  it('visually segregates marker association references from narrative copy', () => {
    expect(styleBlock).toContain('var(--report-marker-ref-text)');
    expect(theme).toContain('--report-marker-ref-text: #e7c27d;');
  });

  it('keeps personal-context controls out of the report surface', () => {
    expect(source).not.toContain('geneticSex?: string;');
    expect(source).not.toContain('Suggested for this profile');
    expect(source).not.toContain('Other contexts — select if relevant');
    expect(source).not.toContain('reproductiveContextOptionIsSuggestedForGeneticSex');
  });

  it('keeps the guidance groups and their anchor ids, with the chapter bar as the one way to navigate', () => {
    // The old "Use your results / Jump to a section" list duplicated the sticky chapter bar and is gone.
    expect(source).not.toContain('guidance-index');
    expect(source).not.toContain('Use your results');
    expect(source).not.toContain('Jump to a section');
    expect(source).toContain('id="allergy-guidance-group"');
    expect(source).toContain('id="nutrition-guidance-group"');
    expect(source).toContain('id="training-guidance-group"');
    expect(source).toContain('id="clinical-guidance-group"');
    expect(source).toContain('let hasAllergyGuidance = $derived(');
    expect(source).toContain('let hasNutritionGuidance = $derived(');
    expect(source).toContain('let hasTrainingGuidance = $derived(');
    expect(source).toContain('let hasClinicalGuidance = $derived(');
    expect(styleBlock).toContain('.guidance-flow {');
    expect(styleBlock).toContain('.guidance-group {');
    expect(styleBlock).toContain('scroll-margin-top:');
  });

  it('uses the wide desktop surface for clinical follow-up without forcing a single long stack', () => {
    expect(source).toContain('class="grid-layout clinical-guidance-grid"');
    expect(styleBlock).toContain('.clinical-guidance-grid {');
    // The grid fits the room the page really has (the sidebar takes some of the window), so it needs no window breakpoint.
    expect(styleBlock.match(/\.clinical-guidance-grid \{[\s\S]*?\n  \}/)?.[0]).toContain('grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));');
    expect(styleBlock).not.toContain('.clinical-guidance-grid {\n      grid-template-columns: 1fr;');
  });

  it('progressively discloses lower-priority follow-ups and keeps the list visually quiet', () => {
    expect(source).toContain('{#each plan.labGroups as group, groupIndex (group.label)}');
    // On screen only the first tier starts open; paper shows every tier and every folded panel.
    expect(source).toContain('<details class="lab-tier-block" open={groupIndex === 0 || printBuild.requested}>');
    expect(source).toContain('let shut = $derived(printBuild.requested');
    expect(source).not.toMatch(/\{#if collapsed\./);
    expect(source).toContain('aria-label={`${group.tests.length} follow-ups`}');
    expect(styleBlock).toContain('.lab-tier-toggle:focus-visible');
    expect(styleBlock).toContain('.lab-tier-content {');
    expect(styleBlock).toContain('border-bottom: 1px solid var(--border-color);');
    expect(styleBlock).toContain('background: transparent;');
    expect(styleBlock).not.toContain('border-radius: 0.55rem;\n    background: var(--surface-card);');
    expect(theme).toContain('.main-content .dashboard-v2 .lab-tier-block {\n  display: block;');
    expect(theme).toContain('.main-content .dashboard-v2 .lab-chip {\n  min-width: 0;\n  min-height: 0;');
    expect(theme).toContain('background: transparent;');
  });

  it('sends lab links to the lab list and keeps medication gene references below their titles', () => {
    // The chip preview of the first eight tests ("Tests to discuss") repeated the full list right below it.
    expect(source).not.toContain('lab-spotlight');
    expect(source).not.toContain('Full lab list');
    expect(source).toContain('id="lab-followups-card"');
    expect(source).toContain('class="medication-pathway-genes"');
    expect(source).not.toContain('href="#clinical-guidance-group">Full lab list');
    expect(theme).toContain('.main-content .dashboard-v2 .medication-pathway-heading {\n  display: grid;');
    expect(theme).toContain('.main-content .dashboard-v2 .lab-chip-grid {\n  display: grid;');
    expect(source).toContain('Genetic counselor advised');
    expect(source).not.toContain('🧑‍⚕️');
  });

  it('keeps medication guidance focused on matched pathways without a warning block', () => {
    expect(source).toContain('hasMedicationGuidance');
    expect(source).toContain('class="medication-pathways"');
    expect(source).toContain('class="medication-pathway"');
    expect(source).toContain('pathway.matchedMarkerLinkIds');
    expect(source).toContain('View matching DNA');
    expect(styleBlock).toContain('.medication-pathways {');
    expect(styleBlock).toContain('.medication-pathway {');
    expect(source).not.toContain('pgx-readiness');
    expect(source).not.toContain('Coverage details');
  });

  it('allows long guidance text to wrap inside narrow cards', () => {
    const cardBody = styleBlock.match(/\.card-body \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const dietaryProfile = styleBlock.match(/\.dietary-profile-list span \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const insightTile = styleBlock.match(/\.insight-tile \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const supplementReason = styleBlock.match(/\.supp-reason \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const supplementSafetyDetails = styleBlock.match(/\.supplement-safety-details > summary \{[\s\S]*?\n  \}/)?.[0] ?? '';

    expect(cardBody).toContain('min-width: 0;');
    expect(dietaryProfile).toContain('overflow-wrap: anywhere;');
    expect(dietaryProfile).toContain('word-break: break-word;');
    expect(styleBlock.match(/\.allergy-context-grid,\n  \.allergy-medication-grid \{[\s\S]*?\n  \}/)?.[0]).toContain('repeat(auto-fit, minmax(min(100%, 18rem), 1fr))');
    expect(styleBlock).toContain('word-break: break-word;');
    expect(insightTile).toContain('box-sizing: border-box;');
    expect(supplementReason).toContain('display: block;');
    expect(supplementReason).toContain('overflow-wrap: anywhere;');
    expect(supplementSafetyDetails).toContain('min-height: 44px;');
  });

  it('bounds the optional context selector and dashboard containers', () => {
    const dashboard = styleBlock.match(/\.dashboard-v2 \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const grid = styleBlock.match(/\.grid-layout \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const summaryCard = styleBlock.match(/\.summary-card \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const labCard = styleBlock.match(/\.card-lab-followups \{[\s\S]*?\n  \}/)?.[0] ?? '';

    expect(dashboard).toContain('box-sizing: border-box;');
    expect(grid).toContain('min-width: 0;');
    expect(summaryCard).toContain('box-sizing: border-box;');
    expect(labCard).toContain('max-width: 100%;');
  });

  it('shows condition-linked DNA findings without treating panel coverage as risk', () => {
    const conditionGrid = styleBlock.match(/\.condition-evidence-grid \{[\s\S]*?\n  \}/)?.[0] ?? '';

    expect(source).toContain('Condition-linked DNA findings');
    expect(source).toContain('conditionMatchLabel(summary)');
    expect(source).toContain('not diagnoses or personal disease probabilities');
    expect(source).toContain('Matched markers alone do not establish a condition or estimate personal risk');
    expect(source).not.toContain('matched_indicator_count');
    expect(source).not.toContain('coded_indicator_count');
    expect(source).not.toContain('callable_indicator_count');
    expect(source).not.toContain('relative_signal_label');
    expect(source).not.toContain('data-signal={conditionTone(summary)}');
    expect(source).toContain('conditionDiagnosticCapabilityLabel');
    expect(conditionGrid).toContain('grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));');
    expect(source).not.toContain('.condition-evidence-grid {\n      grid-template-columns:');
  });

  it('keeps database-linked conditions discoverable without adding a wall of cards or chips', () => {
    expect(source).toContain('<details class="catalog-associations summary-card card">');
    expect(source).toContain('Other database links for curated markers');
    expect(source).toContain('readableCatalogAssociations.slice(0, 6)');
    expect(source).toContain('association.association_is');
    expect(source).toContain('association.association_scope');
    expect(source).toContain('Exact allele match not verified');
    expect(styleBlock).toContain('.catalog-associations-list {');
    expect(styleBlock).not.toContain('.catalog-associations-list {\n    display: grid;\n    grid-template-columns:');
  });

  it('keeps population mood GWAS out of the personalized report', () => {
    expect(source).not.toContain('hasNeuropsychSection && brainMoodCatalogAssociations.length > 0');
    expect(source).not.toContain('Published research at your loci');
    expect(source).not.toContain('bpd-symptom-context');
    expect(source).toContain('<details class="catalog-associations summary-card card">');
    expect(source).toContain('Other database links for curated markers');
  });

  it('fills the shared page frame: no report-specific page-level width on the dashboard surfaces', () => {
    const grid = styleBlock.match(/\.grid-layout \{[\s\S]*?\n  \}/)?.[0] ?? '';

    expect(grid).not.toContain('--report-dashboard-surface-width');
    expect(grid).not.toContain('margin-inline: auto;');
    expect(styleBlock).not.toContain('--report-dashboard-surface-width');
    const healthAreaIndex = styleBlock.match(/\.health-area-index \{[\s\S]*?\n  \}/)?.[0] ?? '';

    expect(healthAreaIndex).not.toContain('width:');
    expect(healthAreaIndex).toContain('box-sizing: border-box;');
  });

  it('keeps the native fallback composition bounded and visibly grouped', () => {
    expect(theme).toContain('.main-content .report-header');
    expect(theme).toContain('.main-content .dashboard-v2 .condition-evidence-item');
    expect(theme).toContain('.main-content .sections-container .marker-card');
    expect(theme).not.toMatch(/\.main-content \.reference-index \{[^}]*--report-dashboard-surface-width/);
    expect(theme).toContain('@media screen and (max-width: 720px)');
  });

  it('gives the food chapter a one-column body and themes its native-renderer controls', () => {
    expect(source).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(theme).toContain('.main-content .dashboard-v2 .nutrition-action-row');
    expect(theme).not.toContain('.main-content .dashboard-v2 .recommendation-row');
    expect(theme).not.toContain('.main-content .dashboard-v2 .recommendation-link');
    expect(theme).toContain('-webkit-appearance: none;');
  });

  it('leaves context labels and stable context IDs to the Context workspace', () => {
    expect(source).not.toContain("const contextOptionLabels: Record<string, string>");
    expect(source).not.toContain("menstrual_cycle: 'Menstrual cycle / PMS'");
    expect(source).not.toContain("suspected_adenomyosis: 'Adenomyosis / heavy bleeding'");
    expect(source).not.toContain('<option value="">Not specified</option>');
    expect(source).not.toContain('contextOptionLabel(option.id, option.label)');
  });

  it('keeps guidance card aria-controls targets present while collapsed', () => {
    for (const id of [
      'dietary-alignment-body',
      'supplements-body',
      'activity-body',
      'medication-body',
      'lab-followups-body',
    ]) {
      expect(source).toContain(`id="${id}" hidden aria-hidden="true"`);
    }
  });
  it('places every dashboard block in exactly one report chapter, in reading order', () => {
    const order = ['review', 'health', 'labs', 'food', 'movement', 'markers', 'databases', 'reference'];
    const positions = order.map((id) => source.indexOf(`<ReportChapter id="${id}"`));
    expect(positions.every((position) => position > -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);

    const chapterText = (id: string): string => {
      const start = source.indexOf(`<ReportChapter id="${id}"`);
      return source.slice(start, source.indexOf('</ReportChapter>', start));
    };
    expect(chapterText('review')).toContain('<ReviewFirstList');
    expect(chapterText('review')).not.toContain('guidance-index');
    expect(chapterText('health')).toContain('<ConvergencePanel');
    expect(chapterText('health')).toContain('hair-health-context');
    expect(chapterText('health')).toContain('condition-evidence');
    expect(chapterText('health')).toContain('id="allergy-guidance-group"');
    expect(chapterText('food')).toContain('id="nutrition-guidance-group"');
    expect(chapterText('movement')).toContain('id="training-guidance-group"');
    expect(chapterText('labs')).not.toContain('lab-spotlight');
    expect(chapterText('labs')).toContain('id="clinical-guidance-group"');
    expect(chapterText('labs')).toContain('id="lab-followups-card"');
    expect(chapterText('databases')).toContain('<GeneScreenPanel');
    expect(chapterText('databases')).toContain('<GenomeWideConditionDiscovery');
    expect(chapterText('databases')).toContain('catalog-associations');
    expect(chapterText('markers')).toContain('Explore all health areas');
    expect(chapterText('markers')).toContain('{@render markersChapter?.()}');
    expect(chapterText('reference')).toContain('{@render referenceChapter?.()}');
  });

  it('does not repeat a chapter intro inside single-block chapters', () => {
    // Food, Movement and Labs chapters already carry a title and a purpose sentence; their group wrappers keep
    // the section ids but no second heading and no second intro paragraph.
    for (const [id, label] of [
      ['nutrition', 'Food and supplements'],
      ['training', 'Movement and recovery'],
      ['clinical', 'Labs and checkups'],
    ]) {
      expect(source).toContain(`<section id="${id}-guidance-group" class="guidance-group" aria-label="${label}">`);
    }
    expect(source).not.toContain('Concrete food ideas and DNA-linked supplement pathways.');
    expect(source).not.toContain('onRevealAnchor');
    // The allergy group shares its chapter with other blocks, so it keeps its own heading.
    expect(source).toContain('<h3 id="allergy-guidance-group-title">Allergy &amp; sensitivity</h3>');
  });

  it('starts guidance cards open inside an open chapter and re-keys the stored preference', () => {
    const defaults = source.match(/let collapsed = \$state\(\{[\s\S]*?\n  \}\);/)?.[0] ?? '';
    expect(defaults).not.toContain('true');
    expect(source).not.toContain('collapsed_v3_');
  });

  it('replaces the three card grids with the grouped theme list, keeping every theme reachable', () => {
    expect(source).not.toContain('PHASE2-SLOT');
    expect(source).toContain('<RecommendationThemeGroupList themes={plan.activity.themes}');
    expect(source).toContain('<RecommendationThemeGroupList themes={plan.diet.themes}');
    expect(source).toContain('<RecommendationThemeGroupList themes={plan.supplementThemes}');
    expect(source).not.toContain('activity-provenance-details');
    // The domain guidance lists (build around, watch for, verify) stay.
    expect(source).toContain("activityItems(domain, 'favor')");
  });

  it('keeps width-capped dashboard cards capped when they sit inside a chapter body', () => {
    expect(theme).toContain('.main-content .dashboard-v2 .report-chapter-body > .summary-card');
    expect(theme).not.toContain('guidance-index');
  });
});
