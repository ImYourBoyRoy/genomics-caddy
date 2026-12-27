import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Guards for the nutrient-first parts of the Report: the "Nutrients worth attention" card, the quick cards that now show the
nutrient on every food and say why a food is on the go-easy list, the "Nutrients" block in "Details for each result", and the
static sheet they share. Presentation only: nothing here may touch ranking, scoring or tiers.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const card = read('./NutrientAttentionCard.svelte');
const details = read('./NutrientDetails.svelte');
const quick = read('./ReportQuickCards.svelte');
const summary = read('./ReportSummary.svelte');
const panel = read('./DashboardSummaryPanel.svelte');
const insights = read('../../utils/nutrientInsights.ts');
const rules = read('../../utils/nutrientInsightRules.ts');
const css = read('../../styles/components/report-nutrients.css');
const tokens = read('../../styles/design-tokens.css');
const markupOf = (source: string) => source.slice(source.indexOf('</script>'));

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('wiring on the first screen', () => {
  it('derives the nutrients once from the report markers and hands the same list to all three consumers', () => {
    expect(panel).toContain('let nutrientInsights = $derived(buildNutrientInsights(markersOfReport(report)));');
    expect(panel).toContain('<NutrientAttentionCard nutrients={nutrientInsights} onJumpToTarget={jumpToSummaryTarget} />');
    expect(panel).toMatch(/<ReportQuickCards\s+summary=\{rankedSummary\}\s+nutrients=\{nutrientInsights\}\s+limitThemes=\{plan\.diet\.themes\}/);
    expect(panel).toMatch(/<ReportSummarySection\s+summary=\{rankedSummary\}\s+nutrients=\{nutrientInsights\}/);
    expect(panel.indexOf('<ReportHero')).toBeLessThan(panel.indexOf('<NutrientAttentionCard'));
    expect(panel.indexOf('<NutrientAttentionCard')).toBeLessThan(panel.indexOf('<ReportQuickCards'));
  });

  it('does not touch the ranking: the summary is still the one cached object and the plan is derived once', () => {
    expect(panel).toContain('summaryForReport(report, plan, ancestry)');
    expect(panel.match(/deriveActionablePlan\(report\)/g)).toHaveLength(1);
    for (const source of [card, details, quick, insights, rules]) {
      expect(source).not.toMatch(/buildReportSummary|summaryForReport|deriveActionablePlan|rankConcerns|selectConcerns/);
    }
  });

  it('puts the Nutrients block after the medicine notes and before the food lists in the details', () => {
    expect(summary).toContain('<NutrientDetails {nutrients} headingLevel={sectionLevel} {onJumpToMarker} />');
    expect(summary).toContain('{#if nutrients}');
    expect(summary.indexOf('<SummaryMedicineNotes')).toBeLessThan(summary.indexOf('<NutrientDetails'));
    expect(summary.indexOf('<NutrientDetails')).toBeLessThan(summary.indexOf('<SummaryFoodLists'));
  });

  it('is plain props and pure helpers: no store, network, storage or genotype field is read', () => {
    for (const source of [card, details, quick, insights, rules]) {
      expect(source).not.toMatch(/\$lib\/stores|svelte\/store|localStorage|sessionStorage|invoke\(|fetch\(|XMLHttpRequest/);
      expect(source).not.toMatch(/user_genotype|normalized_genotype|\.genotype\b|effect_allele\b/);
    }
  });
});

describe('NutrientAttentionCard', () => {
  const markup = markupOf(card);

  it('is a labelled card with an eyebrow and a title one level under the page heading', () => {
    expect(markup).toContain('class="ds-card report-nutrients"');
    expect(markup).toContain('aria-labelledby={titleId}');
    expect(markup).toContain('<p class="ds-eyebrow">From your DNA</p>');
    expect(markup).toContain('<h3 id={titleId} class="report-nutrients-title">Nutrients worth attention</h3>');
  });

  it('lists each nutrient with its DNA tendency, an evidence label as text, and a Details link to its block', () => {
    expect(markup).toContain('{#each shown as nutrient (nutrient.id)}');
    expect(markup).toContain('{nutrient.name}');
    expect(markup).toContain('{nutrient.tendency}');
    expect(markup).toContain('<ConfidencePill confidence={nutrient.confidence} />');
    expect(markup).toContain('aria-label="Details for {nutrient.name}"');
    expect(markup).toContain('onJumpToTarget?.(nutrientDetailId(nutrient.id))');
    expect(markup).toContain('onJumpToTarget?.(SUMMARY_TARGET_IDS.nutrients)');
    expect(card).toContain('let shown = $derived(cardNutrients(nutrients));');
  });

  it('says the honesty line once and the supplement caveat once, and has an honest fallback', () => {
    expect(markup).toContain('{NUTRIENT_HONESTY}');
    expect(markup.match(/\{SUPPLEMENT_CAVEAT\}/g)).toHaveLength(1);
    expect(markup).toContain('role="note">{SUPPLEMENT_CAVEAT}</p>');
    expect(markup).toContain('{NUTRIENT_FALLBACK_TITLE}');
    expect(markup).toContain('{NUTRIENT_FALLBACK_LINE}');
    expect(markup).toContain("data-state={shown.length > 0 ? 'singled-out' : 'none'}");
  });

  it('uses real, typed buttons and no food list of its own (foods live in their own card)', () => {
    const buttons = markup.match(/<button\b/g)?.length ?? 0;
    expect(buttons).toBeGreaterThan(0);
    expect(markup.match(/<button\b[^>]*?type="button"/gs)?.length ?? 0).toBe(buttons);
    expect(markup).not.toMatch(/\.foods\b|food-chip|report-quick-chip/);
  });
});

describe('nutrient evidence labels work like the first screen (shared pill, one shared line)', () => {
  it('both surfaces use ConfidencePill and the shared line helpers, not a second copy of the chip or the logic', () => {
    for (const source of [card, details]) {
      expect(source).toContain("import ConfidencePill from './ConfidencePill.svelte';");
      expect(source).toContain("import EvidenceLegend from './EvidenceLegend.svelte';");
      expect(source).toMatch(/import \{ sharedConfidence, sharedEvidenceLine, SUMMARY_TARGET_IDS \} from '\.\/reportHome';/);
      expect(markupOf(source)).toMatch(/\{#if !sharedLevel\}\s*(?:<p class="report-nutrient-tags">\s*)?<ConfidencePill/);
      expect(markupOf(source)).toContain('<EvidenceLegend level={sharedLevel} line={sharedLine} />');
      // The old per-row "Moderate evidence" chip and its own label table are gone.
      expect(source).not.toContain('CONFIDENCE_LABELS');
      expect(markupOf(source)).not.toContain('summary-confidence-chip');
    }
    expect(card).toContain('let sharedLevel = $derived(sharedConfidence(shown));');
    expect(details).toContain('let sharedLevel = $derived(sharedConfidence(nutrients.items));');
  });

  it('the nutrient rows are items of a wrapping row that gives the pill note a whole line', () => {
    expect(rule('.report-nutrient-tags')).toContain('flex-wrap: wrap;');
    expect(rule('.report-nutrient-tags')).toContain('min-width: 0;');
  });
});

describe('ReportQuickCards: the nutrient is on every food', () => {
  const markup = markupOf(quick);

  it('shows "Foods that supply these" with the nutrient on each chip, and links to the Nutrients block', () => {
    expect(markup).toContain('<h3 class="ds-card-title">Foods that supply these</h3>');
    expect(markup).toContain('{#each nutrientChips.slice(0, 5) as chip (chip.food)}');
    expect(markup).toContain('{nutrientChipText(chip)}');
    expect(markup).toContain('onJumpToTarget?.(SUMMARY_TARGET_IDS.nutrients)');
    expect(quick).toContain('let nutrientChips = $derived(nutrientFoodChips(shownNutrients));');
    expect(quick).toContain('let shownNutrients = $derived(cardNutrients(nutrients));');
  });

  it('falls back to the general list, labelled as not from the DNA, and only from picks that are not tied to a result', () => {
    expect(markup).toContain('<h3 class="ds-card-title">Foods to lean on</h3>');
    expect(markup).toContain('{GENERAL_FOODS_LABEL}');
    expect(quick).toContain("summary.eat.filter((pick) => pick.specificity !== 'specific')");
    expect(markup).toContain("data-source={hasNutrientFoods ? 'nutrients' : 'general'}");
  });

  it('says why each go-easy idea is there, as general nutrition', () => {
    expect(markup).toContain('<h3 class="ds-card-title">Go easy on</h3>');
    expect(markup).toContain('{#each limitList as group (group.theme_id)}');
    expect(markup).toContain('<p class="ds-small report-quick-why">{group.reason}</p>');
    expect(markup).toContain('General nutrition, with the result each idea comes from.');
    expect(quick).toContain('let limitList = $derived(limitGroups(summary.limit, limitThemes, 2));');
  });
});

describe('NutrientDetails', () => {
  const markup = markupOf(details);

  it('is one labelled section with the id the first screen links to, and one item per nutrient with its own id', () => {
    expect(markup).toContain('<section id={SUMMARY_TARGET_IDS.nutrients} class="summary-block nutrient-details" aria-labelledby={titleId}>');
    expect(markup).toContain('<li id={nutrientDetailId(nutrient.id)} class="nutrient-detail"');
    expect(markup).toContain('<svelte:element this={`h${headingLevel}`} id={titleId} class="summary-section-title">Nutrients</svelte:element>');
    expect(markup).toContain('<svelte:element this={`h${rowLevel}`} class="nutrient-detail-name">{nutrient.name}</svelte:element>');
    expect(details).toContain('let rowLevel = $derived(Math.min(headingLevel + 1, 6) as 3 | 4 | 5);');
  });

  it('gives, per nutrient, what it does, what the DNA suggests, how to find out, the basis and the foods', () => {
    for (const text of ['What it does', 'What your DNA suggests', 'How to find out']) expect(markup).toContain(`<dt>${text}</dt>`);
    expect(markup).toContain('{nutrient.role}');
    expect(markup).toContain('{nutrient.tendency}');
    expect(markup).toContain('{nutrient.find_out}');
    expect(markup).toContain('{nutrientBasisLine(nutrient)}');
    expect(markup).toContain('aria-label="View DNA basis for {nutrient.name}"');
    expect(markup).toContain('aria-label="Foods that supply {nutrient.name}"');
    expect(markup).toContain('<ConfidencePill confidence={nutrient.confidence} />');
  });

  it('labels foods as general nutrition, keeps the iron go-easy list apart, and shows a caution where there is one', () => {
    expect(markup.match(/<span class="summary-general-tag">General nutrition<\/span>/g)).toHaveLength(2);
    expect(markup).toContain('{#if nutrient.go_easy.length > 0}');
    expect(markup).toContain('aria-label="Foods to go easy on for {nutrient.name}"');
    expect(markup).toContain('{#if nutrient.caution}');
    expect(markup).toContain('role="note">{nutrient.caution}</p>');
  });

  it('closes with the one supplement line and says what was checked but not singled out; the fallback is honest', () => {
    expect(markup).toContain('role="note">{SUPPLEMENT_CAVEAT}</p>');
    expect(markup).toContain('{nutrientNamesText(nutrients.looked_at)}');
    expect(markup).toContain('so we did not single them out');
    expect(markup).toContain('{NUTRIENT_FALLBACK_TITLE}');
    expect(markup).toContain('{NUTRIENT_FALLBACK_LINE}');
  });

  it('uses typed buttons only', () => {
    const buttons = markup.match(/<button\b/g)?.length ?? 0;
    expect(buttons).toBeGreaterThan(0);
    expect(markup.match(/<button\b[^>]*?type="button"/gs)?.length ?? 0).toBe(buttons);
  });
});

describe('report-nutrients.css', () => {
  it('uses only the shared tokens for type, spacing and radius, and no raw colour outside the print block', () => {
    const screen = css.slice(0, css.indexOf('@media print'));
    expect(screen.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
    expect(css).not.toMatch(/font-size:\s*(?:0?\.\d+|\d+(?:\.\d+)?)(?:rem|px)/);
    expect(css).not.toMatch(/border-radius:\s*(?!50%)\d/);
    expect(css.split('\n').length).toBeLessThanOrEqual(500);
    const missing = [...new Set([...css.matchAll(/var\((--ds-[a-z0-9-]+)/g)].map((match) => match[1]))].filter(
      (token) => !tokens.includes(`${token}:`),
    );
    expect(missing).toEqual([]);
  });

  it('keeps the accent colour for "Start here" (none here), and gives no card a max-width of its own', () => {
    expect(css).not.toMatch(/--accent/);
    for (const selector of ['.report-nutrients', '.report-nutrient-list', '.report-nutrient-row', '.report-quick-reasons', '.nutrient-detail-list', '.nutrient-detail']) {
      expect(rule(selector), selector).not.toMatch(/\n\s*max-width:/);
      expect(rule(selector), selector).toContain('min-width: 0;');
    }
    expect(css).not.toContain('--report-dashboard-surface-width');
    expect(css).not.toMatch(/margin-inline: auto;/);
  });

  it('lets every flex or grid child shrink and wraps long words', () => {
    for (const selector of ['.report-nutrient-main', '.report-nutrient-side', '.report-quick-reason', '.nutrient-detail-head', '.nutrient-detail-facts', '.nutrient-detail-fact', '.nutrient-detail-foods']) {
      expect(rule(selector), selector).toContain('min-width: 0;');
    }
    for (const selector of ['.report-nutrient-name', '.report-nutrient-line', '.report-quick-why', '.nutrient-detail-name', '.nutrient-detail-fact dd', '.report-nutrients-none']) {
      expect(rule(selector), selector).toContain('overflow-wrap: anywhere;');
    }
  });

  it('keeps prose to the reading width and sizes text on the type scale (nothing a reader needs under 14px)', () => {
    expect(rule('.report-nutrient-line')).toContain('max-width: var(--ds-measure);');
    expect(rule('.nutrient-detail-fact dd')).toContain('max-width: var(--ds-measure);');
    expect(rule('.report-nutrient-name')).toContain('font-size: var(--ds-fs-card-title);');
    expect(rule('.report-nutrient-line')).toContain('font-size: var(--ds-fs-small);');
    expect(rule('.nutrient-detail-fact dd')).toContain('font-size: var(--ds-fs-body);');
    // The fact labels ("What it does") are sentence case at 14px; no 12px uppercase label is left in this sheet.
    expect(css).not.toContain('var(--ds-fs-label)');
    expect(rule('.nutrient-detail-fact dt')).toContain('font-size: var(--ds-fs-small);');
    expect(rule('.nutrient-detail-fact dt')).not.toContain('text-transform');
  });

  it('stacks in a narrow card, shows a focus ring, respects reduced motion and prints flat black on white', () => {
    expect(rule('.report-nutrients')).toContain('container-type: inline-size;');
    expect(css).toContain('@container (max-width: 40rem)');
    expect(css).toContain('outline: 2px solid var(--focus-ring);');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).not.toMatch(/transition:\s+(?!none)/);
    const print = css.slice(css.indexOf('@media print'));
    expect(print).toContain('border: 1px solid black !important;');
    expect(print).toContain('background: white !important;');
    expect(print).toContain('break-inside: avoid;');
    expect(print).toContain('.report-nutrients .report-link-button { display: none !important; }');
    expect(print.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
  });

  it('is imported by the components that use it', () => {
    for (const source of [card, details, quick]) expect(source).toContain("import '#lib/styles/components/report-nutrients.css';");
  });
});
