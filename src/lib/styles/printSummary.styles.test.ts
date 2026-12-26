import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const printSheet = read('./components/report-summary-print.css');
const summaryCss = read('./components/report-summary.css');
const chaptersCss = read('./components/report-chapters.css');
const guideCss = read('./components/recommendation-theme-guide.css');
const printCss = read('./print.css');
const theme = read('./theme.css');
const reportSummary = read('../components/report/ReportSummary.svelte');
const concern = read('../components/report/SummaryConcernCard.svelte');
const foods = read('../components/report/SummaryFoodLists.svelte');
const themeCard = read('../components/report/RecommendationThemeCard.svelte');
const themeList = read('../components/report/RecommendationThemeGroupList.svelte');
const nav = read('../components/report/ReportChapterNav.svelte');

/** The body of the first rule whose selector list contains `selector`, inside the print sheet's @media block. */
function printRule(css: string, selector: string): string {
  const printStart = css.indexOf('@media print');
  const at = css.indexOf(selector, printStart);
  if (at < 0) return '';
  return css.slice(at, css.indexOf('}', at) + 1);
}

describe('native print: Your summary', () => {
  it('is loaded with the summary and holds no hex or rgb color (named black and white only)', () => {
    expect(reportSummary).toContain("import '#lib/styles/components/report-summary-print.css';");
    expect(printSheet).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(printSheet).not.toMatch(/\b(?:rgba?|hsla?)\(/i);
    expect(printSheet).toContain('@media print');
  });

  it('prints black on white whatever the theme, with no tints or shadows', () => {
    const rule = printRule(printSheet, '.report-summary *');
    expect(rule).toContain('background: white !important;');
    expect(rule).toContain('color: black !important;');
    expect(rule).toContain('box-shadow: none !important;');
  });

  it('keeps every card, food row, medicine row, lens and empty state whole across pages', () => {
    const rule = printRule(printSheet, '.summary-concern,');
    for (const selector of ['.summary-concern', '.summary-food-row', '.summary-medicine-row', '.summary-lens', '.summary-empty']) {
      expect(rule, selector).toContain(selector);
    }
    expect(rule).toContain('break-inside: avoid;');
    expect(rule).toContain('page-break-inside: avoid;');
    // The screen sheet repeats the guard, so a card never splits even if the print sheet is not loaded.
    expect(summaryCss).toMatch(/@media print \{[^@]*\.summary-medicine-row,[^}]*break-inside: avoid;/);
  });

  it('hides the buttons and prints the general-habits toggle as a plain heading', () => {
    const hide = printRule(printSheet, '.summary-link-button,');
    expect(hide).toContain('.summary-concern-foot');
    expect(hide).toContain('.summary-tier-caret');
    expect(hide).toContain('display: none !important;');
    const toggle = printRule(printSheet, '.summary-tier-toggle {');
    expect(toggle).toContain('border: 0 !important;');
  });

  it('opens what is collapsed on screen (the why-it-ranks panel and the general food tier)', () => {
    expect(printSheet).toContain('.summary-detail[hidden] { display: flex !important; }');
    expect(printSheet).toContain('.summary-collapsed[hidden] { display: block !important; }');
    // On screen a class display value would beat the hidden attribute, so the screen sheet says it.
    expect(summaryCss).toContain('.summary-detail[hidden],\n.summary-collapsed[hidden] { display: none; }');
    // The collapsed content is in the page, not removed with {#if}.
    expect(concern).toContain('hidden={!open}');
    expect(concern).not.toContain('{#if open}');
    expect(foods).toContain('class="summary-collapsed"');
    expect(foods).toContain('hidden={!generalOpen[list.key]}');
    expect(foods).not.toContain('{#if generalOpen[list.key]}');
  });

  it('keeps a heading with what follows it', () => {
    const rule = printRule(printSheet, '.summary-section-title,');
    expect(rule).toContain('break-after: avoid;');
    for (const selector of ['.summary-tier-title', '.summary-lens-title', '.summary-concern-headline', '.summary-medicine-headline']) {
      expect(rule, selector).toContain(selector);
    }
  });
});

describe('native print: chapters and the food guide', () => {
  const chapterPrint = chaptersCss.slice(chaptersCss.indexOf('@media print'));

  it('drops the sticky chapter bar and its buttons, and opens every chapter body', () => {
    expect(nav).toContain('class="report-chapter-nav no-print"');
    expect(chapterPrint).toMatch(/\.report-chapter-nav,\s*\.report-chapter-expand-all \{\s*display: none !important;/);
    expect(chapterPrint).toContain('.report-chapter-body[hidden] {\n    display: flex !important;');
  });

  it('prints the summary chapter first and gives it its own page', () => {
    expect(chapterPrint).toContain('.report-chapter[data-report-chapter="summary"]');
    expect(chapterPrint).toContain('break-after: page;');
    expect(chapterPrint).toContain('page-break-after: always;');
  });

  it('uses named black and white only in the chapter print block, and keeps chapter titles with their body', () => {
    expect(chapterPrint).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(/i);
    expect(chapterPrint).toContain('.report-chapter-heading {\n    break-after: avoid;');
  });

  it('prints the food-guide cards whole and open: terms, merged ideas, extra cards and the general tier', () => {
    for (const selector of ['.theme-grid-item[hidden]', '.theme-terms[hidden]', '.theme-detail[hidden]', '.theme-tier-body[hidden]']) {
      expect(guideCss, selector).toContain(selector);
    }
    const printStart = guideCss.indexOf('@media print');
    expect(guideCss.slice(printStart)).toContain('display: flex !important;');
    expect(guideCss.slice(printStart)).toMatch(/\.theme-card \{[^}]*break-inside: avoid;/);
    expect(guideCss.slice(printStart)).toMatch(/\.theme-link-button,\s*\.theme-more-button,[^}]*display: none !important;/);
    expect(guideCss.slice(guideCss.indexOf('@media print'))).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(/i);
    expect(themeCard).toContain('<dl class="theme-terms" id={termsId} hidden={!termsOpen}>');
    expect(themeCard).toContain('<div class="theme-detail" id={detailId} hidden={!open}>');
    expect(themeList).toContain('<li class="theme-grid-item" hidden={isHiddenCard(group, index)}>');
    expect(themeList).toContain('<div class="theme-tier-body" id="{uid}-tier-general-body" hidden={!showGeneral}>');
    expect(themeList).not.toContain('{#if showGeneral}');
  });
});

describe('native print: shared sheets stay in place', () => {
  it('hides screen chrome and keeps links readable on paper', () => {
    expect(printCss).toMatch(/\.no-print\s*\{\s*display: none !important;/);
    const printBlock = theme.match(/@media print \{[\s\S]*$/)?.[0] ?? '';
    expect(printBlock).toMatch(/\ba \{\s*color: #075985;\s*text-decoration: underline;/);
    expect(printBlock).toContain('.no-print');
  });

  it('gives print its own text and surface palette, so the summary tokens resolve to dark-on-white', () => {
    const printBlock = theme.match(/@media print \{[\s\S]*$/)?.[0] ?? '';
    for (const token of ['--text-primary: #111827;', '--surface-card: #ffffff;', '--status-warning-text: #9a3412;', '--focus-ring: #0f766e;']) {
      expect(printBlock, token).toContain(token);
    }
  });
});
