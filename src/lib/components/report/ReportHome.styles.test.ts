import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Guards for the first screen of the Report tab: the hero card with "Start here" and "At a glance", the three quick cards,
the folded paragraph, the slim context line, and the way DashboardSummaryPanel and ReportView put them in order.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const hero = read('./ReportHero.svelte');
const quick = read('./ReportQuickCards.svelte');
const nutrientCard = read('./NutrientAttentionCard.svelte');
const narrative = read('./ReportNarrative.svelte');
const context = read('./ReportContextLine.svelte');
const panel = read('./DashboardSummaryPanel.svelte');
const view = read('./ReportView.svelte');
const css = read('../../styles/components/report-home.css');
const quickCss = read('../../styles/components/report-quick-cards.css');
const tokens = read('../../styles/design-tokens.css');
const markupOf = (source: string) => source.slice(source.indexOf('</script>'));

function rule(selector: string): string {
  // The quick-card rules live in their own sheet (report-quick-cards.css); everything else is in report-home.css.
  const sheet = css.includes(`\n${selector} {`) ? css : quickCss;
  const start = sheet.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return sheet.slice(start, sheet.indexOf('\n}', start) + 2);
}

describe('first screen: order and wiring', () => {
  it('puts title row, hero, nutrient card, quick cards, folded paragraph, context line, then "Jump to", then the chapters', () => {
    const order = [
      '<div class="report-home">',
      '<ReportHero',
      '<NutrientAttentionCard',
      '<ReportQuickCards',
      '<ReportNarrative',
      '{@render contextLine?.()}',
      '<ReportChapterNav',
      '<ReportChapter id="summary"',
      '<ReportChapter id="review"',
    ].map((marker) => panel.indexOf(marker));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(view.indexOf('<ReportHeader')).toBeLessThan(view.indexOf('<DashboardSummaryPanel'));
    // The report actions are a snippet of the panel (they sit in the hero's side column), not of the title row.
    expect(view.indexOf('{#snippet heroActions()}')).toBeGreaterThan(view.indexOf('<DashboardSummaryPanel'));
    expect(view.indexOf('<ReportExportActions')).toBeGreaterThan(view.indexOf('{#snippet heroActions()}'));
    expect(view.indexOf('{#snippet contextLine()}')).toBeGreaterThan(view.indexOf('<DashboardSummaryPanel'));
  });

  it('builds everything from the one ranked summary the panel already holds (nothing is derived twice)', () => {
    expect(panel).toContain('<ReportHero summary={rankedSummary}');
    expect(panel).toMatch(/<ReportQuickCards\s+summary=\{rankedSummary\}\s+nutrients=\{nutrientInsights\}/);
    expect(panel).toContain('<ReportNarrative paragraphs={rankedSummary.narrative} />');
    for (const source of [hero, quick, narrative, context]) {
      expect(source).not.toMatch(/deriveActionablePlan|summaryForReport|buildReportSummary/);
      expect(source).not.toMatch(/\$lib\/stores|svelte\/store|localStorage|invoke\(/);
    }
  });

  it('opens the details chapter before it scrolls to a card, and honours reduced motion', () => {
    expect(panel).toContain('async function jumpToSummaryTarget(domId: string): Promise<void> {');
    const fn = panel.slice(panel.indexOf('async function jumpToSummaryTarget'), panel.indexOf('const hairSourceRecords'));
    expect(fn.indexOf("onChapterToggle('summary', true)")).toBeGreaterThan(-1);
    expect(fn.indexOf('await tick()')).toBeGreaterThan(fn.indexOf("onChapterToggle('summary', true)"));
    expect(fn.indexOf('scrollIntoView')).toBeGreaterThan(fn.indexOf('await tick()'));
    expect(fn).toContain('scrollBehaviorForMotion()');
  });

  it('keeps the context line to the Report view, hidden on paper, with the same focus filter as before', () => {
    expect(view).toContain('<ReportContextLine');
    expect(view).toContain('onSelectFocus={focusFindings}');
    expect(view).toContain('activeFocus={severityFilter}');
    expect(markupOf(context)).toContain('class="report-context no-print"');
  });
});

describe('ReportHero', () => {
  it('is a raised hero card with an eyebrow, a display sentence, a calm lead and a Start here callout', () => {
    const markup = markupOf(hero);
    expect(markup).toContain('class="ds-card ds-card--hero report-hero-card"');
    expect(markup).toContain('<p class="ds-eyebrow">The short version</p>');
    expect(markup).toContain('class="ds-display report-hero-headline">{heroHeadline(count, moreCount)}</h3>');
    expect(markup).toContain('class="ds-lead report-hero-lead">{heroLead(count)}</p>');
    expect(markup).toContain('Start here');
    expect(markup).toContain('{start.todo}');
    expect(markup).toContain('About: {start.headline}');
    expect(markup).toContain('aria-labelledby={headlineId}');
  });

  it('lists the ranked concerns as rows: rank, plain title, one short line, an evidence label as text, and a Details link', () => {
    const markup = markupOf(hero);
    expect(markup).toContain('<h4 id={glanceId} class="report-glance-title">At a glance</h4>');
    expect(markup).toContain('<ol class="report-glance-list" aria-labelledby={glanceId}>');
    expect(markup).toContain('{#each concerns as concern (concern.concern_id)}');
    expect(markup).toContain('<span class="summary-sr-only">Priority </span>{concern.rank}');
    expect(markup).toContain('{concern.headline}');
    expect(markup).toContain('{firstSentence(concern.why)}');
    // The evidence label is a pill that explains itself (ConfidencePill), or one shared line when every result agrees.
    expect(markup).toContain('<ConfidencePill confidence={concern.confidence} />');
    expect(markup).toContain('{#if !sharedLevel}');
    expect(markup).toContain('<EvidenceLegend level={sharedLevel} line={sharedLine} />');
    expect(markup).toContain('aria-label="Details for {concern.headline}"');
    expect(markup).toContain('onJumpToTarget?.(concernCardId(concern))');
    // A confirm-first result says so in words, not only by position.
    expect(markup).toContain("{#if concern.kind === 'confirm-first'}");
    expect(markup).toContain('{KIND_LABELS[concern.kind]}');
  });

  it('makes Details, See all results and Open the full report clear secondary buttons, not bare text', () => {
    const markup = markupOf(hero);
    expect(markup).not.toContain('report-link-button');
    expect(markup.match(/class="report-button"/g)).toHaveLength(3);
    expect(markup).toMatch(/class="report-button"\s+aria-label="Details for \{concern\.headline\}"/);
    expect(markup).toContain('See all results');
    expect(markup).toContain('Open the full report');
  });

  it('lays the card out as one column: a top row with the actions, the headline beside "Start here", the list, then "How to read this"', () => {
    const markup = markupOf(hero);
    expect(hero).toContain('actions?: Snippet;');
    expect(markup).toContain('<div class="report-hero-layout">');
    expect(markup).toContain('<div class="report-hero-top">');
    expect(markup).toContain('<div class="report-hero-actions no-print">');
    expect(markup).toContain('{@render actions()}');
    expect(markup).toContain('<div class="report-hero-main">');
    expect(markup).toContain('<div class="report-hero-intro">');
    expect(markup).toContain('<section class="report-howto" aria-labelledby={howtoId}>');
    expect(markup).toContain('<h4 id={howtoId} class="report-howto-title">How to read this</h4>');
    expect(markup).toContain('{#each HOW_TO_READ as line (line.term)}');
    // Reading order is the layout order: the top row (eyebrow, actions), the headline block, the list, then "How to read this".
    const order = ['report-hero-top', 'report-hero-actions', 'report-hero-main', 'report-glance"', 'report-howto'].map((name) => markup.indexOf(`class="${name}`));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(panel).toContain('actions={heroActions}');
    expect(panel).toContain('heroActions?: Snippet;');
  });

  it('makes the whole result row the click area through its one Details button', () => {
    expect(rule('.report-glance-row')).toContain('position: relative;');
    expect(rule('.report-glance-side > .report-button::after')).toContain('inset: 0;');
    expect(rule('.report-glance-tags')).toContain('z-index: 1;');
    expect(css).toContain('.report-glance-row:hover,\n.report-glance-row:focus-within { background: var(--surface-subtle); }');
  });

  it('says so kindly when nothing was ranked, and keeps the other results reachable', () => {
    const markup = markupOf(hero);
    expect(markup).toContain("data-state={count > 0 ? 'ranked' : 'empty'}");
    expect(markup).toContain('{:else if onOpenFullReport}');
    expect(markup).toContain('Open the full report');
    expect(markup).toContain('{#if moreCount > 0}');
    expect(markup).toContain("onOpenFullReport?.('review')");
  });

  it('uses real buttons only, each typed', () => {
    for (const source of [hero, quick, context, nutrientCard]) {
      const buttons = markupOf(source).match(/<button\b/g)?.length ?? 0;
      const typed = markupOf(source).match(/<button\b[^>]*?type="button"/gs)?.length ?? 0;
      expect(typed).toBe(buttons);
    }
  });

  it('never skips a heading level (title row h2, hero h3, At a glance h4, quick cards h3)', () => {
    expect(markupOf(hero)).toContain('<h3 id={headlineId}');
    expect(markupOf(hero)).toContain('<h4 id={glanceId}');
    // Quick cards: the first card has two faces (nutrient foods, or the general list), so four titles for three cards.
    expect(markupOf(quick).match(/<h3 class="ds-card-title">/g)).toHaveLength(4);
    expect(markupOf(nutrientCard)).toContain('<h3 id={titleId} class="report-nutrients-title">Nutrients worth attention</h3>');
    expect(read('./ReportHeader.svelte')).toContain('<h2 class="ds-display report-top-heading">');
  });
});

describe('ReportQuickCards', () => {
  it('shows three cards: foods (from the nutrients, or the general list), Go easy on, Before you take a medicine', () => {
    const markup = markupOf(quick);
    const order = ['Foods that supply these', 'Foods to lean on', 'Go easy on', 'Before you take a medicine'].map((label) => markup.indexOf(`>${label}</h3>`));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(markup).toContain('data-card="eat"');
    expect(markup).toContain('data-card="limit"');
    expect(markup).toContain('data-card="medicine"');
  });

  it('links into the existing food and medicine blocks and only when they exist', () => {
    const markup = markupOf(quick);
    expect(markup).toContain('{#if onJumpToTarget && eatTarget}');
    expect(markup).toContain('{#if onJumpToTarget && limitTarget}');
    expect(markup).toContain('{#if onJumpToTarget && medicineCount > 0}');
    expect(markup).toContain('onJumpToTarget?.(SUMMARY_TARGET_IDS.medicine)');
    expect(markup).toContain('{medicineCountText(medicineCount)}');
    expect(markup).toContain('{medicineCardLine(medicineCount)}');
  });

  it('handles an empty list with a plain sentence, not an empty card', () => {
    const markup = markupOf(quick);
    expect(markup).toContain('No food ideas stood out.');
    expect(markup).toContain('Nothing in particular stood out.');
  });
});

describe('ReportNarrative', () => {
  it('keeps the story as a native details element, closed by default, under "Read this as a paragraph"', () => {
    const markup = markupOf(narrative);
    expect(markup).toContain('<details class="report-narrative" bind:open>');
    expect(markup).toContain('Read this as a paragraph');
    expect(narrative).toContain('let open = $state(false);');
    expect(markup).toContain('{#each paragraphs as paragraph');
    expect(markup).toContain('{#if paragraphs.length > 0}');
  });

  it('opens for a printed copy and puts the fold back afterwards', () => {
    expect(narrative).toContain('<svelte:window onbeforeprint={openForPrint} onafterprint={restoreAfterPrint} />');
    expect(narrative).toContain('wasOpen = open;');
    expect(narrative).toContain('open = wasOpen;');
  });

  it('is shown once: the chapter details no longer repeat the story', () => {
    expect(panel).toContain('detailsOnly={true}');
    expect(read('./ReportSummary.svelte')).toContain('{#if !detailsOnly && summary.narrative.length > 0}');
  });
});

describe('ReportContextLine', () => {
  it('is one slim line: markers checked with an info tooltip and the four counts as buttons', () => {
    const markup = markupOf(context);
    expect(markup).toContain('{coverageText(foundMarkersCount, totalMarkersChecked)}');
    expect(markup).toContain('<Tooltip');
    expect(markup).toContain('aria-label="Explain how many markers were checked"');
    expect(markup).toContain('not the share of your whole genome that was read or the chance of a disease');
    expect(markup).toContain('Missing results are unknown.');
    expect(markup).toContain('{#each counts as item (item.key)}');
    expect(markup).toContain('aria-pressed={activeFocus === item.key}');
    expect(markup).toContain('onclick={() => onSelectFocus?.(item.key)}');
    expect(context).toContain('Math.min(stats.priority, 9)');
  });

  it('shows no database totals, tiles or percentage meter', () => {
    expect(context).not.toMatch(/progressbar|AnimatedNumber|report-stat|4,101|8,733/);
  });
});

describe('report-home.css', () => {
  it('uses only the shared tokens for type, spacing and radius (no raw sizes), and no raw colour outside the print block', () => {
    const screen = css.slice(0, css.indexOf('@media print'));
    expect(screen.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
    expect(css).not.toMatch(/font-size:\s*(?:0?\.\d+|\d+(?:\.\d+)?)(?:rem|px)/);
    expect(css).not.toMatch(/border-radius:\s*(?!50%)\d/);
    expect(css.split('\n').length).toBeLessThanOrEqual(500);
    // Every --ds-* token the sheet reads exists in design-tokens.css.
    const missing = [...new Set([...css.matchAll(/var\((--ds-[a-z0-9-]+)/g)].map((match) => match[1]))].filter(
      (token) => !tokens.includes(`${token}:`),
    );
    expect(missing).toEqual([]);
  });

  it('marks only the Start here callout and the first rank with the accent colour', () => {
    expect(rule('.report-start')).toContain('border-left: 4px solid var(--accent-bright);');
    expect(rule('.report-start')).toContain('background: var(--accent-soft);');
    expect(css).toContain('.report-glance-row:first-child .report-glance-rank { color: var(--accent-bright); }');
    // Start here callout (2), the first rank (1), the quiet text links: Details and Read this as a paragraph (2), and the
    // row's Details button taking the accent while its row is hovered or focused (2).
    expect(css.match(/var\(--accent-bright\)/g)).toHaveLength(7);
    expect(css.match(/var\(--accent-soft\)/g)).toHaveLength(1);
  });

  it('sizes the hero on the display, lead and card-title steps and keeps prose to the reading width', () => {
    expect(css).toContain('font-size: var(--ds-fs-display);');
    expect(rule('.report-glance-name')).toContain('font-size: var(--ds-fs-card-title);');
    expect(rule('.report-glance-line')).toContain('font-size: var(--ds-fs-small);');
    expect(rule('.report-glance-line')).toContain('max-width: var(--ds-measure);');
    expect(rule('.report-narrative-paragraph')).toContain('max-width: var(--ds-measure);');
    expect(rule('.report-narrative-paragraph')).toContain('font-size: var(--ds-fs-body);');
    expect(rule('.report-start')).toContain('max-width: var(--ds-measure);');
  });

  it('fills the frame: rows and cards have no max-width of their own and the cards flow from 3 columns down to 1', () => {
    for (const selector of ['.report-home', '.report-glance', '.report-glance-list', '.report-glance-row', '.report-quick-grid']) {
      expect(rule(selector), selector).not.toMatch(/\n\s*max-width:/);
      expect(rule(selector), selector).toContain('min-width: 0;');
    }
    expect(rule('.report-quick-grid')).toContain('repeat(auto-fit, minmax(min(100%, 16rem), 1fr))');
    expect(css).not.toContain('--report-dashboard-surface-width');
    expect(css).not.toMatch(/margin-inline: auto;/);
  });

  it('lets every flex or grid child shrink and wraps long words', () => {
    for (const selector of ['.report-hero-card', '.report-glance-main', '.report-glance-side', '.report-quick-card', '.report-quick-chips', '.report-top-title', '.report-context']) {
      expect(rule(selector), selector).toContain('min-width: 0;');
    }
    for (const selector of ['.report-glance-name', '.report-glance-line', '.report-quick-chip', '.report-start-todo', '.report-narrative-paragraph', '.report-hero-headline']) {
      expect(rule(selector), selector).toContain('overflow-wrap: anywhere;');
    }
  });

  it('stacks the row chips under the text in a narrow card and below 900px stacks the title row', () => {
    expect(css).toContain('@container hero-main (max-width: 36rem)');
    expect(rule('.report-hero-card')).toContain('container-name: hero;');
    expect(rule('.report-hero-card')).toContain('container-type: inline-size;');
    expect(css).toContain('@media (max-width: 900px)');
  });

  it('gives buttons a 44px target and a visible focus ring, and respects reduced motion', () => {
    expect(rule('.report-link-button')).toContain('min-height: 2.75rem;');
    expect(css).toContain('outline: 2px solid var(--focus-ring);');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).not.toMatch(/transition:\s+(?!none)/);
  });

  it('prints flat, black on white, without the screen-only controls', () => {
    const print = css.slice(css.indexOf('@media print'));
    expect(print).toContain('background: white !important;');
    expect(print).toContain('color: black !important;');
    expect(print).toContain('.report-link-button');
    expect(print).toContain('break-inside: avoid;');
    expect(print).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(/i);
  });
});
