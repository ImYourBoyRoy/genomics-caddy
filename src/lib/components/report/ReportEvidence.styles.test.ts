import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Guards for the evidence pill that explains itself (ConfidencePill), where it is used, and the hero's two-column frame with its
side column and secondary button (report-hero-layout.css, report-evidence.css).
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const pill = read('./ConfidencePill.svelte');
const hero = read('./ReportHero.svelte');
const concern = read('./SummaryConcernCard.svelte');
const foods = read('./SummaryFoodLists.svelte');
const nutrientCard = read('./NutrientAttentionCard.svelte');
const layout = read('../../styles/components/report-hero-layout.css');
const evidence = read('../../styles/components/report-evidence.css');
const summaryCss = read('../../styles/components/report-summary.css');
const tokens = read('../../styles/design-tokens.css');
const markupOf = (source: string) => source.slice(source.indexOf('</script>'));
const noComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('ConfidencePill: an evidence label that explains itself', () => {
  const markup = markupOf(pill);

  it('is a real, typed button that says the level in words and controls a note about what the level means', () => {
    expect(markup).toContain('<button');
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-expanded={open}');
    expect(markup).toContain('aria-controls={meaningId}');
    expect(markup).toContain('onclick={() => (open = !open)}');
    expect(markup).toContain('{CONFIDENCE_PILL_LABELS[confidence]}');
    expect(markup).toContain('{CONFIDENCE_MEANINGS[confidence]}');
    // Works with the keyboard and by touch, never by hover alone.
    expect(markup).not.toMatch(/onmouseenter|onmouseover|onpointerenter|title=/);
  });

  it('keeps the note in the page with the hidden attribute (print opens it) and the dots as decoration only', () => {
    expect(markup).toContain('<span id={meaningId} class="evidence-pill-meaning" role="note" hidden={!open}>');
    expect(markup).toContain('aria-hidden="true">{CONFIDENCE_MARKS[confidence]}</span>');
    expect(markup).toContain('<span class="evidence-pill-caret" aria-hidden="true"></span>');
    expect(evidence).toContain('.evidence-pill-meaning[hidden] { display: block !important; }');
    expect(evidence).toContain('.evidence-pill-meaning[hidden] { display: none; }');
  });

  it('keeps the chip classes, so the level colours, the text check and the agent checks still apply', () => {
    expect(markup).toContain('class="summary-chip summary-confidence-chip evidence-pill"');
    expect(markup).toContain('data-confidence={confidence}');
  });

  it('loads static sheets, has no scoped style block and no store access', () => {
    expect(pill).toContain("import '#lib/styles/components/report-evidence.css';");
    expect(pill).not.toContain('<style');
    expect(pill).not.toMatch(/\$lib\/stores|svelte\/store|localStorage|invoke\(/);
  });

  it('is used by the hero rows (only when the levels differ), the full cards and the food rows', () => {
    expect(markupOf(hero)).toMatch(/\{#if !sharedLevel\}\s*<ConfidencePill/);
    expect(markupOf(concern)).toContain('<ConfidencePill confidence={concern.confidence} />');
    expect(markupOf(foods)).toContain('<ConfidencePill confidence={pick.confidence} />');
    // The five identical "Moderate evidence" pills are gone from those three places.
    for (const source of [hero, concern, foods]) expect(markupOf(source)).not.toContain('{CONFIDENCE_LABELS[');
  });
});

describe('report-evidence.css', () => {
  const css = noComments(evidence);

  it('uses only tokens: no raw colour, no raw size, no transition, and stays under the line budget', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
    expect(css).not.toMatch(/font-size:\s*(?:0?\.\d+|\d+(?:\.\d+)?)(?:rem|px)/);
    expect(css).not.toMatch(/transition:\s+(?!none)/);
    expect(css).not.toMatch(/gradient|box-shadow:\s*0/);
    expect(evidence.split('\n').length).toBeLessThanOrEqual(500);
    const missing = [...new Set([...css.matchAll(/var\((--ds-[a-z0-9-]+)/g)].map((match) => match[1]))].filter(
      (token) => !tokens.includes(`${token}:`),
    );
    expect(missing).toEqual([]);
  });

  it('makes the pill a clear control: a visible focus ring, a hover state and a 32px height', () => {
    expect(evidence).toContain('.summary-chip.evidence-pill:focus-visible');
    expect(evidence).toContain('outline: 2px solid var(--focus-ring);');
    expect(evidence).toContain('.summary-chip.evidence-pill:hover');
    expect(rule(evidence, '.summary-chip.evidence-pill')).toContain('min-height: 2rem;');
  });

  it('lets the pill and its note be items of the row that holds them, the note taking a whole line under the chips', () => {
    expect(rule(evidence, '.evidence-pill-wrap')).toContain('display: contents;');
    const note = rule(evidence, '.evidence-pill-meaning');
    expect(note).toContain('flex: 1 0 100%;');
    expect(note).toContain('min-width: 0;');
    expect(note).toContain('overflow-wrap: anywhere;');
    expect(note).toContain('font-size: var(--ds-fs-small);');
  });

  it('draws the one shared line on the small type step and wraps it', () => {
    const line = rule(evidence, '.evidence-legend');
    expect(line).toContain('font-size: var(--ds-fs-small);');
    expect(line).toContain('min-width: 0;');
    expect(line).toContain('overflow-wrap: anywhere;');
  });
});

describe('report-hero-layout.css', () => {
  const css = noComments(layout);

  it('is token-only (no raw colour or size, no gradient, glow or transition) and within the line budget', () => {
    expect(css.slice(0, css.indexOf('@media print'))).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
    expect(css).not.toMatch(/font-size:\s*(?:0?\.\d+|\d+(?:\.\d+)?)(?:rem|px)/);
    expect(css).not.toMatch(/border-radius:\s*(?!50%)\d/);
    expect(css).not.toMatch(/gradient|box-shadow|transition:\s+(?!none)/);
    expect(layout.split('\n').length).toBeLessThanOrEqual(500);
    const missing = [...new Set([...css.matchAll(/var\((--ds-[a-z0-9-]+)/g)].map((match) => match[1]))].filter(
      (token) => !tokens.includes(`${token}:`),
    );
    expect(missing).toEqual([]);
  });

  it('is one column: a top row, the headline block, the list and "How to read this"; wider cards put the callout and the three lines side by side', () => {
    const base = rule(layout, '.report-hero-layout');
    expect(base).toContain('flex-direction: column;');
    expect(layout).not.toContain('grid-template-areas');
    expect(rule(layout, '.report-hero-top')).toContain('justify-content: space-between;');
    expect(layout).toContain('@container hero (min-width: 36rem) {');
    expect(layout).toContain('@container hero (min-width: 48rem) {');
    const wide = layout.slice(layout.indexOf('@container hero (min-width: 48rem) {'), layout.indexOf('/* ---------- The secondary button'));
    expect(wide).toContain('.report-hero-intro { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); }');
    expect(wide).toContain('.report-howto-list { grid-template-columns: repeat(3, minmax(0, 1fr)); }');
    // The actions sit at the right edge and the menu opens leftwards, inside the card.
    const top = layout.slice(layout.indexOf('@container hero (min-width: 36rem) {'), layout.indexOf('@container hero (min-width: 48rem) {'));
    expect(top).toContain('.report-export-more-menu { right: 0; left: auto; }');
  });

  it('lets every flex or grid child shrink, and the side column never sets a page width', () => {
    for (const selector of ['.report-hero-layout', '.report-hero-top', '.report-hero-actions', '.report-hero-main', '.report-hero-intro', '.report-hero-words', '.report-howto', '.report-howto-list']) {
      expect(rule(layout, selector), selector).toContain('min-width: 0;');
    }
    expect(rule(layout, '.report-howto-item')).toContain('overflow-wrap: anywhere;');
    expect(layout).not.toContain('--report-dashboard-surface-width');
    expect(layout).not.toMatch(/margin-inline: auto;/);
  });

  it('names the headline block as a container so the rows stack by the room they really have', () => {
    const main = rule(layout, '.report-hero-main');
    expect(main).toContain('container-name: hero-main;');
    expect(main).toContain('container-type: inline-size;');
  });

  it('keeps the How to read this panel quiet: one surface step, sentence-case title, 14px lines', () => {
    const panel = rule(layout, '.report-howto');
    expect(panel).toContain('background: var(--surface-subtle);');
    expect(panel).not.toContain('accent');
    expect(rule(layout, '.report-howto-title')).toContain('font-size: var(--ds-fs-card-title);');
    expect(rule(layout, '.report-howto-title')).not.toContain('uppercase');
    expect(rule(layout, '.report-howto-item')).toContain('font-size: var(--ds-fs-small);');
  });

  it('makes the secondary button a clear control: a neutral outline at 3:1, 44px target, hover and a visible focus ring', () => {
    const button = rule(layout, '.report-button');
    expect(button).toContain('min-height: 2.75rem;');
    expect(button).toContain('min-width: 2.75rem;');
    expect(button).toContain('border: 1px solid var(--control-border);');
    expect(button).toContain('font-size: var(--ds-fs-small);');
    expect(layout).toContain('.report-button:hover');
    expect(layout).toContain('.report-button:focus-visible');
    expect(layout).toContain('outline: 2px solid var(--focus-ring);');
  });

  it('prints flat: no buttons, the panel in black on white', () => {
    const print = layout.slice(layout.indexOf('@media print'));
    expect(print).toContain('.report-button');
    expect(print).toContain('display: none !important;');
    expect(print).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(/i);
  });
});

describe('the secondary button is used where a clear button is wanted', () => {
  it('Details, See all results, Open the full report and the nutrient Details are buttons, not bare text', () => {
    expect(markupOf(hero).match(/class="report-button"/g)).toHaveLength(3);
    expect(markupOf(nutrientCard).match(/class="report-button"/g)).toHaveLength(2);
    expect(nutrientCard).toContain("import '#lib/styles/components/report-hero-layout.css';");
  });

  it('the footer actions of a full card are outlined buttons with a hover state', () => {
    const foot = rule(summaryCss, '.summary-concern-foot .summary-link-button');
    expect(foot).toContain('border: 1px solid var(--accent);');
    expect(foot).toContain('padding: var(--ds-s-2) var(--ds-s-4);');
    expect(summaryCss).toContain('.summary-concern-foot .summary-link-button:hover');
  });
});
