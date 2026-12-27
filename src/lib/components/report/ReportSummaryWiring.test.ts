import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const panel = read('./DashboardSummaryPanel.svelte');
const view = read('./ReportView.svelte');
const plan = read('./PlanView.svelte');
const ai = read('../ai/AiAssistantPanel.svelte');
const sendActions = read('../../utils/aiAssistantSendActions.ts');
const chat = read('../../utils/consultationChat.ts');
const cache = read('../../utils/reportSummaryCache.ts');
const page = read('../../../routes/+page.svelte');
const viewsCss = read('../../styles/components/report-views.css');
const summaryCss = read('../../styles/components/report-summary.css');
const planCss = read('../../styles/components/plan-view.css');
const audit = readFileSync(new URL('../../../../scripts/audit_tauri_report.mjs', import.meta.url), 'utf8');

function chapterText(id: string): string {
  const start = panel.indexOf(`<ReportChapter id="${id}"`);
  return panel.slice(start, panel.indexOf('</ReportChapter>', start));
}

describe('the ranked summary in the Report', () => {
  it('is the Overview, and its medicine and food details sit in the views that hold those topics', () => {
    expect(panel).toContain('<ReportHero summary={rankedSummary}');
    const health = panel.slice(panel.indexOf('view="health"'), panel.indexOf('view="daily"'));
    const daily = panel.slice(panel.indexOf('view="daily"'), panel.indexOf('view="findings"'));
    expect(health).toContain('part="medicine"');
    expect(daily).toContain('part="food"');
  });

  it('opens the real chapter for "See all results" and "See all food ideas"', () => {
    expect(panel).toMatch(/onSelectChapter\w*\(isReportChapterId\(chapterId\) \? chapterId : 'review'\)/);
    expect(panel).toContain('isReportChapterId,');
  });

  it('keeps Review first and every evidence list in place (nothing is removed)', () => {
    expect(chapterText('review')).toContain('<ReviewFirstList');
    expect(chapterText('review')).toContain('How to use suggestions');
    expect(panel).toContain('<ReportChapter id="markers"');
  });

  it('takes the summary from the per-report cache so it is built once', () => {
    expect(panel).toContain('summaryForReport(report, plan, ancestry)');
    expect(view).toContain('summaryForReport(generatedReport, undefined, ancestryGroupFor(profileContext?.ancestry))');
    expect(cache).toContain('new WeakMap<object, Map<string, ReportSummary>>()');
    expect(cache).toContain('byGroup.set(key, summary);');
  });

  it('keeps the page from importing the plan engine just to build a summary (panels stay lazy)', () => {
    expect(page).not.toContain('reportSummary');
    expect(page).not.toContain('actionabilityEngine');
  });

  it('prints the overview as the first page and keeps its cards whole', () => {
    expect(viewsCss).toMatch(/\[data-report-view='overview'\] \{\s*break-after: page;/);
    expect(summaryCss).toMatch(/@media print \{[^@]*\.summary-concern,[^}]*break-inside: avoid;/);
  });

  it('uses the two-tier food list in the food chapter, and the supplement and activity lists as before', () => {
    expect(chapterText('food')).toContain('<RecommendationThemeGroupList themes={plan.diet.themes} labelLevel={4}');
    expect(chapterText('food')).toContain('themes={plan.supplementThemes}');
  });
});

describe('exports', () => {
  it('pass the ranked summary through audienceBundleOptions and still work without one', () => {
    const options = view.slice(view.indexOf('function audienceBundleOptions'), view.indexOf('async function exportAiReviewJson'));
    expect(options).toContain('summary: summaryForReport(generatedReport, undefined, ancestryGroupFor(profileContext?.ancestry)) ?? undefined,');
    expect(options).toContain('profileContext: profileContext || EMPTY_PROFILE_CONTEXT,');
  });
});

describe('Plan tab', () => {
  it('shows a compact top-concerns strip that links back to Your summary', () => {
    expect(plan).toContain('summaryForReport(generatedReport, plan, ancestry)');
    expect(plan).toContain('(from your summary)');
    expect(plan).not.toContain('Your top concerns');
    expect(plan).toContain('See why in Your summary');
    expect(plan).toContain('{#each summary.concerns as concern, index (concern.concern_id)}');
    // No concerns, no strip: the whole section is behind this guard.
    expect(plan).toContain('{#if summary && summary.concerns.length > 0}');
    expect(plan).toContain('{KIND_LABELS[concern.kind]}');
    expect(plan).toContain('<ol class="plan-concerns-list">');
    expect(plan).toContain('aria-labelledby="plan-concerns-title"');
  });

  it('folds the concerns strip by default and keeps it a real button with aria-expanded (round 7)', () => {
    expect(plan).toContain('let concernsOpen = $state(false);');
    expect(plan).toContain('aria-expanded={concernsOpen}');
    expect(plan).toContain('aria-controls="plan-concerns-body"');
    expect(plan).toContain('{#if concernsOpen}');
    expect(plan).toContain('Starts with: {summary.concerns[0].headline}');
    expect(planCss).toContain('.plan-concerns-toggle:focus-visible');
  });

  it('keeps the strip static, wrapping and keyboard reachable, and keeps the themes it already passes', () => {
    expect(planCss).toContain('.plan-concerns-link:focus-visible');
    expect(planCss).toMatch(/\.plan-concern \{[^}]*overflow-wrap: anywhere;/);
    expect(planCss).toMatch(/\.plan-concerns \{[^}]*min-width: 0;/);
    expect(planCss).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(/i);
    expect(plan).toContain('{ diet: plan.diet.themes, exercise: plan.activity.themes, supplements: plan.supplementThemes }');
  });
});

describe('Ask AI', () => {
  it('feeds the ranked summary to the context preview, the starter questions and every sent turn', () => {
    expect(ai).toContain('let rankedSummary = $derived(summaryForReport(generatedReport, undefined, ancestryGroupFor(profileContext.ancestry)));');
    expect(ai).toContain('summary: rankedSummary ?? undefined,');
    expect(ai).toContain('getDynamicQuestions(activeCategories, rankedSummary)');
    expect(ai).toContain('summary: rankedSummary,');
    expect(sendActions).toContain('summary?: ReportSummary | null;');
    expect(sendActions).toContain('summary: params.summary ?? undefined,');
    expect(chat).toContain('summary?: ReportSummary;');
    expect(chat.match(/^\s+summary,$/gm)?.length).toBe(2);
  });
});

describe('UI audit', () => {
  it('checks the report views and the summary aggregate metrics', () => {
    expect(audit).toContain('"Food & movement"');
    expect(audit).toContain('assertSummaryPresentation(ready.summaryMetrics)');
  });
});

describe('Ancestry background', () => {
  it('reaches every consumer of the summary so the Report, Plan, Ask AI and exports agree', () => {
    expect(view).toContain('ancestry={ancestryGroupFor(profileContext?.ancestry)}');
    expect(page).toContain('ancestry={ancestryGroupFor(profileContext.ancestry)}');
    expect(panel).toContain('ancestry?: AncestryGroup | null;');
    expect(plan).toContain('ancestry?: AncestryGroup | null;');
  });
});
