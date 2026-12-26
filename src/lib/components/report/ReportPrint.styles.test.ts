import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Guards for the native print of the Report's first screen (polish round, 2026-12-21): the "How to read this" panel prints with the
result, every evidence note is open on paper (it is `hidden` on screen), and the hero's Save and Share buttons, the Details
buttons and the sidebar do not print. Static CSS and markup only; the lead checks the printed page on screen.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const hero = read('./ReportHero.svelte');
const pill = read('./ConfidencePill.svelte');
const legend = read('./EvidenceLegend.svelte');
const exportActions = read('./ReportExportActions.svelte');
const nutrientCard = read('./NutrientAttentionCard.svelte');
const nutrientDetails = read('./NutrientDetails.svelte');
const layout = read('../../styles/components/report-hero-layout.css');
const evidence = read('../../styles/components/report-evidence.css');
const home = read('../../styles/components/report-home.css');
const printCss = read('../../styles/print.css');
const theme = read('../../styles/theme.css');
const shell = read('../layout/AppShell.svelte');
const markupOf = (source: string) => source.slice(source.indexOf('</script>'));
const printBlockOf = (css: string) => css.slice(css.indexOf('@media print'));

describe('print: "How to read this" is part of the printed first screen', () => {
  it('renders every fixed line inside the hero card and never marks the panel as screen-only', () => {
    const markup = markupOf(hero);
    expect(markup).toContain('<section class="report-howto" aria-labelledby={howtoId}>');
    expect(markup).toContain('{#each HOW_TO_READ as line (line.term)}');
    expect(markup).toContain('<span class="report-howto-term">{line.term}</span> {line.text}');
    const panel = markup.slice(markup.indexOf('<section class="report-howto"'));
    expect(panel.slice(0, panel.indexOf('</section>'))).not.toMatch(/no-print|hidden/);
  });

  it('keeps the panel on paper (bordered, never split) and does not hide it in any print block', () => {
    const print = printBlockOf(layout);
    expect(print).toContain('.report-howto {');
    expect(print).toContain('border: 1px solid black !important;');
    expect(print).toContain('break-inside: avoid;');
    for (const css of [layout, home, evidence, printCss]) {
      for (const block of css.split('@media print').slice(1)) expect(block).not.toMatch(/\.report-howto[^{]*\{[^}]*display:\s*none/);
    }
  });

  it('prints on one column: the hero frame is a plain block whatever the paper width', () => {
    expect(printBlockOf(layout)).toContain('.report-hero-layout { display: block; }');
  });
});

describe('print: the evidence note is open on paper', () => {
  it('opens the hidden note with an !important display and hides only the caret', () => {
    const print = printBlockOf(evidence);
    expect(print).toContain('.evidence-pill-meaning[hidden] { display: block !important; }');
    expect(print).toContain('.evidence-pill-caret { display: none !important; }');
    // The screen rule that hides it is outside the print block, so print is the only place that overrides it.
    expect(evidence.slice(0, evidence.indexOf('@media print'))).toContain('.evidence-pill-meaning[hidden] { display: none; }');
  });

  it('prints the pill as a plain outlined label, black on white', () => {
    const print = printBlockOf(evidence);
    expect(print).toContain('.summary-chip.evidence-pill { border: 1px solid black !important;');
    expect(print).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(/i);
  });

  it('keeps the note in the page (the hidden attribute, never an {#if}) so print can open it', () => {
    expect(markupOf(pill)).toContain('hidden={!open}');
    expect(markupOf(pill)).not.toContain('{#if open}');
  });

  it('loads the sheet wherever a pill or the shared line is used, including both nutrient surfaces', () => {
    expect(pill).toContain("import '#lib/styles/components/report-evidence.css';");
    expect(legend).toContain("import '#lib/styles/components/report-evidence.css';");
    expect(nutrientCard).toContain("import ConfidencePill from './ConfidencePill.svelte';");
    expect(nutrientDetails).toContain("import ConfidencePill from './ConfidencePill.svelte';");
  });

  it('forces black on white inside the hero and nutrient cards so a dark theme prints readably', () => {
    expect(printBlockOf(home)).toContain('.report-hero-card *');
    expect(printBlockOf(home)).toContain('color: black !important;');
    expect(printBlockOf(read('../../styles/components/report-nutrients.css'))).toContain('.nutrient-detail * {');
  });
});

describe('print: no buttons and no sidebar', () => {
  it('hides the hero actions column and every secondary button (Save, Share, Details, See all)', () => {
    const print = printBlockOf(layout);
    expect(print).toMatch(/\.report-hero-actions,\s*\.report-button \{ display: none !important; \}/);
    expect(markupOf(hero)).toContain('<div class="report-hero-actions no-print">');
    expect(markupOf(exportActions)).toContain('<section class="report-actions no-print"');
  });

  it('hides the sidebar in both print sheets and the slot is the one the shell renders', () => {
    expect(shell).toContain('<div class="sidebar-region">');
    expect(shell).toContain('class="sidebar-slot"');
    expect(printBlockOf(printCss)).toMatch(/\.sidebar-region,\s*\.sidebar,[^}]*display: none !important;/);
    expect(theme).toMatch(/\.sidebar-region,\s*\.sidebar-slot,[^}]*display: none !important;/);
  });
});
