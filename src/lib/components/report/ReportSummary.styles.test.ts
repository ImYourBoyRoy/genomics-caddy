import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  EMPTY_SUMMARY,
  FULL_SUMMARY,
  GENERAL_ONLY_SUMMARY,
  LEGACY_SUMMARY,
  OVERFLOW_SUMMARY,
} from '../../dev/summaryPreviewFixtures';
import {
  benefitText,
  CONFIDENCE_LABELS,
  CONFIDENCE_MARKS,
  KIND_LABELS,
  pluralize,
  REVIEW_ALL_NOTE,
  SIGNAL_LABELS,
  signalLabel,
} from './summaryLabels';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const summary = read('./ReportSummary.svelte');
const concern = read('./SummaryConcernCard.svelte');
const foods = read('./SummaryFoodLists.svelte');
const medicine = read('./SummaryMedicineNotes.svelte');
const mainCss = read('../../styles/components/report-summary.css');
const listsCss = read('../../styles/components/report-summary-lists.css');
const css = `${mainCss}\n${listsCss}`;
const preview = read('../../../routes/__summary-preview/+page.svelte');
const components = {
  ReportSummary: summary,
  SummaryConcernCard: concern,
  SummaryFoodLists: foods,
  SummaryMedicineNotes: medicine,
};

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('summary components: shape', () => {
  it('load the static stylesheet and never use a scoped style block or a store', () => {
    for (const [name, source] of Object.entries(components)) {
      expect(source, name).toContain("import '#lib/styles/components/report-summary.css';");
      if (name !== 'SummaryConcernCard') expect(source, name).toContain("import '#lib/styles/components/report-summary-lists.css';");
      expect(source, name).not.toContain('<style');
      expect(source, name).not.toMatch(/\$lib\/stores|svelte\/store|localStorage|invoke\(/);
    }
  });

  it('ReportSummary takes the three agreed props', () => {
    expect(summary).toContain('summary: ReportSummary;');
    expect(summary).toContain('onJumpToMarker?: (linkIds: string[]) => void;');
    expect(summary).toContain('onOpenFullReport?: (chapterId: string) => void;');
  });

  it('lays out title, narrative, ranked concerns, food lists, lenses and disclaimer in that order', () => {
    const order = [
      'Your summary',
      'summary-narrative',
      'What matters most',
      '<SummaryMedicineNotes',
      '<SummaryFoodLists',
      'summary-lens',
      'summary-disclaimer',
    ].map((marker) => summary.indexOf(marker, summary.indexOf('<section class="report-summary"')));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('shows an empty state in place of the ranked list and keeps every other result reachable', () => {
    expect(summary).toContain('{:else if hasConcerns}');
    expect(summary).toContain('class="summary-empty" role="status"');
    expect(summary).toContain('Nothing stood out as a top priority.');
    expect(summary).toContain("onOpenFullReport?.('review')");
    expect(summary).toContain("onOpenFullReport?.('food')");
    expect(summary).toContain('summary.more_concerns_count');
  });

  it('ends with the fixed disclaimer and keeps the one-line honesty note under a standalone title', () => {
    expect(summary).toContain('<p class="summary-disclaimer" role="note">{summary.disclaimer}</p>');
    expect(summary).toContain('Not a diagnosis.');
  });

  it('shows one subtitle line only: inside a chapter the chapter purpose is the subtitle, so the honesty header is title-only', () => {
    const header = summary.slice(summary.indexOf('{#if showTitle}\n    <header'), summary.indexOf('</header>'));
    expect(header).toContain('summary-title');
    expect(header).toContain('summary-honesty');
    expect(summary.match(/class="summary-honesty"/g)?.length).toBe(1);
  });

  it('can show only the medicine or only the food part, with no story and no second list of results', () => {
    expect(summary).toContain("part?: 'all' | 'medicine' | 'food';");
    expect(summary).toContain("{#if part === 'all' && summary.narrative.length > 0}");
    expect(summary).toContain("{#if part !== 'food'}");
    expect(summary).toContain("{#if part !== 'medicine'}");
  });

  it('gives each block a stable id the first screen links to (card, food lists, medicine notes)', () => {
    expect(concern).toContain('id={concernCardId(concern)}');
    expect(foods).toContain('id={SUMMARY_TARGET_IDS[list.key]}');
    expect(medicine).toContain('id={SUMMARY_TARGET_IDS.medicine}');
  });

  it('adds the blood sugar lens question and tags its blurb as general nutrition', () => {
    expect(summary).toContain('Watching blood sugar or weight? These habits help most.');
    const lens = summary.slice(summary.indexOf('<aside class="summary-lens"'));
    expect(lens).toContain('General nutrition');
  });
});

describe('SummaryConcernCard', () => {
  it('shows rank, headline, why, a separate What to do line and the applies-to row', () => {
    expect(concern).toContain('{concern.rank}');
    expect(concern).toContain('{concern.headline}');
    expect(concern).toContain('{concern.why}');
    expect(concern).toContain('<span class="summary-todo-label">What to do</span>');
    expect(concern).toContain('{#if concern.applies_when}');
    expect(concern).toContain('Applies to');
    expect(concern).toContain('{#if showClinicianNote}');
    expect(concern).toContain('Check with your doctor first.');
  });

  it('collapses the ranking reason behind an accessible disclosure and shows genes once', () => {
    expect(concern).toContain('let open = $state(false);');
    expect(concern).toContain('aria-expanded={open}');
    expect(concern).toContain('aria-controls={whyId}');
    expect(concern).toContain('<div class="summary-detail" id={whyId} hidden={!open}>');
    expect(concern).toContain('{concern.ranking_reason}');
    expect(concern).toContain('concern.basis_genes.join(');
    expect(concern.match(/basis_genes\.join/g)).toHaveLength(1);
    expect(concern).not.toContain('{#if open}');
  });

  it('jumps to all of the concern link ids', () => {
    expect(concern).toContain('onJumpToMarker?.([...concern.basis_marker_link_ids])');
    expect(concern).toContain('aria-label="View DNA basis for {concern.headline}"');
  });
});

describe('SummaryFoodLists', () => {
  it('orders specific picks first and keeps general picks in a collapsed disclosure with a count', () => {
    expect(foods.indexOf('Based on a specific DNA result')).toBeLessThan(
      foods.indexOf('General healthy habits your results lean toward'),
    );
    expect(foods).toContain('({ eat: false, limit: false })');
    expect(foods).toContain('aria-expanded={generalOpen[list.key]}');
    expect(foods).toContain('({general.length})');
    // The general tier stays in the page (hidden while closed) so aria-controls is valid and print can show it.
    expect(foods).toContain('hidden={!generalOpen[list.key]}');
    expect(foods).toContain('aria-controls="{baseId}-general"');
    expect(foods).not.toContain('{#if generalOpen[list.key]}');
  });

  it('shows name, concrete food chips, one line, confidence text, general nutrition and the DNA basis button', () => {
    expect(foods).toContain('{pick.name}');
    expect(foods).toContain('{#each pick.foods as food');
    expect(foods).toContain('{pick.one_line}');
    expect(foods).toContain('<ConfidencePill confidence={pick.confidence} />');
    expect(foods).toContain('General nutrition');
    expect(foods).toContain('Helps with: {helps}');
    expect(foods).toContain('View DNA basis');
    expect(foods).toContain('onJumpToMarker?.([...pick.basis_marker_link_ids])');
  });
});

describe('summary tiers and notes', () => {
  it('shows the stronger doctor notice by kind (confirm-first and medicine), never by needs_clinician', () => {
    // The engine sets needs_clinician on every concern, so only the kind can tell the cards apart.
    expect(concern).toContain("let showClinicianNote = $derived(concern.kind === 'confirm-first' || concern.kind === 'medicine');");
    expect(concern).toContain('{#if showClinicianNote}');
    expect(concern).not.toContain('{#if concern.needs_clinician}');
    expect(concern).not.toMatch(/showClinicianNote = \$derived\([^)]*needs_clinician/);
    expect(concern).toContain('Do not start, stop or change a medicine because of this alone.');
    expect(concern).toContain('A lab test should confirm this before you act on it.');
    for (const item of [...FULL_SUMMARY.concerns, ...(FULL_SUMMARY.medicine_notes ?? [])]) {
      expect(item.needs_clinician, item.concern_id).toBe(true);
    }
    expect(FULL_SUMMARY.concerns.some((item) => item.kind === 'confirm-first')).toBe(true);
  });

  it('says once, in one calm line above the ranked list, that every result is a tendency to review', () => {
    expect(REVIEW_ALL_NOTE).toBe('These are probable tendencies, not certainties. Review all of them with your doctor.');
    expect(summary).toContain('<p class="summary-review-note" role="note">{REVIEW_ALL_NOTE}</p>');
    const listStart = summary.indexOf('<ol class="summary-concerns">');
    expect(summary.indexOf('summary-review-note')).toBeGreaterThan(summary.indexOf('What matters most'));
    expect(summary.indexOf('summary-review-note')).toBeLessThan(listStart);
    // One line for the whole list, not one per card.
    expect(concern).not.toContain(REVIEW_ALL_NOTE);
    expect(summary.match(/REVIEW_ALL_NOTE/g)).toHaveLength(2);
  });

  it('shows the signal size as plain text and tolerates it being absent', () => {
    expect(SIGNAL_LABELS).toEqual({
      larger: 'Larger signal in studies',
      moderate: 'Moderate signal',
      smaller: 'Smaller signal',
    });
    expect(signalLabel('larger')).toBe('Larger signal in studies');
    expect(signalLabel(undefined)).toBeNull();
    expect(signalLabel('huge' as never)).toBeNull();
    expect(concern).toContain('let signal = $derived(signalLabel(concern.signal_size));');
    expect(concern).toContain('{#if signal}');
    expect(concern).toContain('<span class="summary-signal" data-signal={concern.signal_size}>{signal}</span>');
    // Never color only: the label is words, and the rule sets no color per size.
    expect(css).not.toMatch(/\.summary-signal\[data-signal/);
  });

  it('shows one tier label per list: no tier heading and no per-row tag when every pick is general', () => {
    expect(foods).toContain('{@const allGeneral = specific.length === 0}');
    const allGeneral = foods.slice(foods.indexOf('{#if allGeneral}'), foods.indexOf('{:else}', foods.indexOf('{#if allGeneral}')));
    expect(allGeneral).toContain('These are general healthy habits, not a specific DNA result.');
    expect(allGeneral).toContain('{@render row(pick, false)}');
    expect(allGeneral).not.toContain('summary-tier-title');
    expect(allGeneral).not.toContain('General healthy habits your results lean toward');
    // The label with the count lives only on the disclosure button, once in the whole component.
    expect(foods.match(/General healthy habits your results lean toward/g)).toHaveLength(1);
  });

  it('keeps the per-row Helps with text and drops only the General nutrition tag when asked', () => {
    expect(foods).toContain('{#snippet row(pick: SummaryFoodPick, showTag: boolean)}');
    expect(foods).toContain('{#if showTag}');
    expect(foods).toContain('Helps with: {helps}');
    expect(foods.match(/\{@render row\(pick, true\)\}/g)).toHaveLength(2);
  });

  it('renders an empty state, not an empty list, when there are no concerns', () => {
    expect(summary).toContain('{:else if hasConcerns}');
    expect(summary).toContain('class="summary-empty" role="status"');
    expect(EMPTY_SUMMARY.concerns).toHaveLength(0);
    expect(EMPTY_SUMMARY.eat).toHaveLength(0);
    expect(summary).toContain('{#if hasFood}');
  });
});

describe('accessibility', () => {
  it('uses real buttons and gives every disclosure aria-expanded', () => {
    for (const [name, source] of Object.entries(components)) {
      const buttons = source.match(/<button\b/g)?.length ?? 0;
      const typed = source.match(/<button\b[^>]*?type="button"/gs)?.length ?? 0;
      expect(typed, name).toBe(buttons);
    }
    expect(concern.match(/aria-expanded=/g)).toHaveLength(1);
    expect(foods.match(/aria-expanded=/g)).toHaveLength(1);
    // The only other buttons are plain actions (View DNA basis, See all), never toggles.
    expect(foods.match(/<button\b/g)).toHaveLength(2);
    expect(concern.match(/<button\b/g)).toHaveLength(2);
    expect(medicine.match(/<button\b/g)).toHaveLength(1);
    expect(medicine.match(/aria-expanded=/g)).toBeNull();
  });

  it('never skips a heading level: section +1, card +2, tier +1, row +2', () => {
    expect(summary).toContain('Math.min(headingLevel + 1, 6)');
    expect(summary).toContain('Math.min(headingLevel + 2, 6)');
    expect(summary).toContain('headingLevel={cardLevel}');
    expect(summary).toContain('headingLevel={sectionLevel}');
    expect(foods).toContain('Math.min(headingLevel + 1, 6)');
    expect(foods).toContain('Math.min(headingLevel + 2, 6)');
    expect(concern).toContain('<svelte:element this={`h${headingLevel}`}');
    expect(medicine).toContain('Math.min(headingLevel + 1, 6)');
    expect(summary).toContain('<SummaryMedicineNotes notes={medicineNotes} headingLevel={sectionLevel}');
    // The disclosure button sits inside a tier heading, so the heading tree stays intact when it is closed.
    expect(foods).toMatch(/<svelte:element this=\{`h\$\{tierLevel\}`\}[^>]*summary-tier-toggle-title">\s*<button/);
  });

  it('labels every region and list', () => {
    expect(summary).toContain('aria-labelledby={showTitle ? titleId : undefined}');
    expect(summary).toContain("aria-label={showTitle ? undefined : 'Your summary'}");
    expect(summary).toContain('{#if showTitle}');
    expect(concern).toContain('aria-labelledby={embedded ? undefined : titleId}');
    expect(concern).toContain('aria-label={embedded ? concern.headline : undefined}');
    expect(foods).toContain('aria-labelledby="{baseId}-title"');
    expect(foods).toContain('aria-label="Everyday foods for {pick.name}"');
  });

  it('never carries meaning by color alone: every confidence and kind is a text label', () => {
    expect(CONFIDENCE_LABELS).toEqual({
      strong: 'Strong evidence',
      moderate: 'Moderate evidence',
      early: 'Early evidence',
    });
    expect(new Set(Object.values(CONFIDENCE_MARKS)).size).toBe(3);
    expect(Object.values(KIND_LABELS).every((label) => label.length > 0)).toBe(true);
    // The evidence pill is its own component (ConfidencePill.svelte): its words come from CONFIDENCE_PILL_LABELS.
    expect(concern).toContain('<ConfidencePill confidence={concern.confidence} />');
    expect(concern).toContain('{KIND_LABELS[concern.kind]}');
    expect(concern).toContain('<span class="summary-sr-only">Priority </span>');
    // Decorative marks are hidden from screen readers; the text carries the meaning.
    expect(summary + concern + foods).not.toMatch(/aria-hidden="true">\s*\{CONFIDENCE_LABELS/);
    expect(read('./ConfidencePill.svelte')).toContain('aria-hidden="true">{CONFIDENCE_MARKS[confidence]}');
  });

  it('formats benefit areas and plurals in plain words', () => {
    expect(benefitText(['blood-sugar', 'weight'])).toBe('blood sugar, weight');
    expect(benefitText([])).toBe('');
    expect(pluralize(1, 'marker', 'markers')).toBe('marker');
    expect(pluralize(2, 'marker', 'markers')).toBe('markers');
  });
});

describe('report-summary.css', () => {
  it('is token-only (no hex, rgb or hsl, print sheet included) and within the 500-line budget', () => {
    const printCss = read('../../styles/components/report-summary-print.css');
    for (const sheet of [mainCss, listsCss, printCss]) {
      expect(sheet).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(sheet).not.toMatch(/\b(?:rgba?|hsla?)\(/i);
      expect(sheet.split('\n').length).toBeLessThanOrEqual(500);
    }
  });

  it('lets every flex or grid child shrink and wraps long text (no overflow at 640px or 1865px)', () => {
    for (const selector of [
      '.report-summary',
      '.summary-header',
      '.summary-narrative',
      '.summary-block,\n.summary-food-lists,\n.summary-food-list,\n.summary-tier',
      '.summary-concerns,\n.summary-food-rows',
      '.summary-concern-item',
      '.summary-concern',
      '.summary-concern-title',
      '.summary-chip',
      '.summary-applies',
      '.summary-applies-chips',
      '.summary-food-row',
      '.summary-food-main',
      '.summary-food-chips',
      '.summary-food-chip',
      '.summary-general',
      '.summary-lens',
      '.summary-lens-picks',
      '.summary-detail',
      '.summary-medicine',
      '.summary-medicine-list',
      '.summary-medicine-row',
    ]) {
      expect(rule(selector), selector).toContain('min-width: 0;');
    }
    for (const selector of [
      '.summary-concern-headline',
      '.summary-food-name',
      '.summary-food-chip',
      '.summary-chip',
      '.summary-todo',
      '.summary-detail',
      '.summary-note',
      '.summary-narrative-paragraph',
      '.summary-disclaimer',
      '.summary-lens-title',
      '.summary-lens-pick',
      '.summary-medicine-headline',
      '.summary-medicine-applies',
      '.summary-review-note',
      '.summary-signal',
    ]) {
      expect(rule(selector), selector).toContain('overflow-wrap: anywhere;');
    }
    expect(rule('.summary-concern')).toContain('box-sizing: border-box;');
    expect(rule('.summary-concerns,\n.summary-food-rows')).toContain('minmax(min(100%, 27rem), 1fr)');
    expect(rule('.summary-food-chips')).toContain('flex-wrap: wrap;');
    expect(rule('.summary-concerns,\n.summary-food-rows')).toContain('align-items: start;');
  });

  it('keeps reading lines at the shared reading width (about 68 characters)', () => {
    for (const selector of ['.summary-concern-why,\n.summary-food-line', '.summary-disclaimer', '.summary-lens-title', '.summary-review-note']) {
      expect(rule(selector), selector).toContain('max-width: var(--ds-measure);');
    }
  });

  it('sets every reading size on the shared type scale: body 16, small 14, nothing smaller (labels are sentence case at 14)', () => {
    const printCss = read('../../styles/components/report-summary-print.css');
    for (const sheet of [mainCss, listsCss]) {
      expect(sheet).not.toMatch(/font-size:\s*0\.\d+rem/);
      expect(sheet).not.toMatch(/font-size:\s*\d*\.?\d+px/);
    }
    expect(printCss).not.toMatch(/font-size:\s*0\.\d+rem/);
    expect(rule('.summary-concern-why,\n.summary-food-line')).toContain('font-size: var(--ds-fs-body);');
    expect(rule('.summary-concern-headline')).toContain('font-size: var(--ds-fs-card-title);');
    expect(rule('.summary-section-title')).toContain('font-size: var(--ds-fs-heading);');
    expect(rule('.summary-chip')).toContain('font-size: var(--ds-fs-small);');
    // Chips and small labels are sentence case, semibold, at the small token (no 12px label size, no all capitals).
    for (const selector of ['.summary-kind-chip', '.summary-general-tag', '.summary-todo-label,\n.summary-applies-label,\n.summary-detail-label']) {
      const label = rule(selector) || css.slice(css.indexOf(selector));
      const block = label.slice(0, label.indexOf('}'));
      expect(block, selector).toContain('font-size: var(--ds-fs-small);');
      expect(block, selector).toContain('font-weight: var(--ds-fw-semibold);');
      expect(block, selector).not.toContain('text-transform');
    }
    expect(css).not.toContain('--ds-fs-label');
  });

  it('spaces cards on the shared rhythm: 24px card padding, 16px between cards, 24px between groups', () => {
    expect(rule('.summary-concern')).toContain('padding: var(--ds-s-5);');
    expect(rule('.summary-concern')).toContain('border-radius: var(--ds-r-md);');
    expect(rule('.summary-concerns,\n.summary-food-rows')).toContain('gap: var(--ds-s-4);');
    expect(rule('.report-summary')).toContain('gap: var(--ds-s-5);');
  });

  it('flows the story into columns across the card, keeping a 68ch reading width per paragraph', () => {
    const story = rule('.summary-narrative');
    expect(story).toContain('column-width: 30rem;');
    expect(story).toContain('max-width: 100%;');
    expect(story).not.toContain('68ch');
    expect(rule('.summary-narrative-paragraph')).toContain('max-width: var(--ds-measure);');
    expect(rule('.summary-narrative-paragraph')).toContain('break-inside: avoid;');
    expect(rule('.summary-general-note')).toContain('max-width: var(--ds-measure);');
  });

  it('gives buttons a 44px touch target and a visible keyboard focus', () => {
    expect(rule('.summary-link-button,\n.summary-tier-toggle')).toContain('min-height: 2.75rem;');
    expect(rule('.summary-link-button,\n.summary-tier-toggle')).toContain('min-width: 2.75rem;');
    expect(css).toContain('.summary-link-button:focus-visible');
    expect(css).toContain('.summary-tier-toggle:focus-visible');
    expect(css).toContain('outline: 2px solid var(--focus-ring);');
  });

  it('respects reduced motion and tightens on narrow windows', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('@media (max-width: 720px)');
    expect(css).not.toMatch(/transition:\s+(?!none)/);
  });

  it('marks general nutrition with a dashed tag so it never reads as a DNA claim', () => {
    expect(rule('.summary-general-tag')).toContain('border: 1px dashed');
  });
});

describe('summary preview fixtures and route', () => {
  const all = [FULL_SUMMARY, EMPTY_SUMMARY, GENERAL_ONLY_SUMMARY, OVERFLOW_SUMMARY, LEGACY_SUMMARY];

  it('keeps the dev route gated to the Vite dev server and offers every state', () => {
    expect(preview).toContain('import.meta.env.DEV');
    for (const name of ['FULL_SUMMARY', 'EMPTY_SUMMARY', 'GENERAL_ONLY_SUMMARY', 'OVERFLOW_SUMMARY', 'LEGACY_SUMMARY', 'GUIDED_FOOD_THEMES', 'OVERFLOW_GUIDED_THEME']) {
      expect(preview, name).toContain(name);
    }
    expect(preview).toContain("'1865px'");
    expect(preview).toContain("'640px'");
    expect(preview).toContain("scheme = 'light'");
  });

  it('follows the contract: at most five ranked concerns, sequential ranks, bounded food lists', () => {
    for (const fixture of all) {
      expect(fixture.concerns.length).toBeLessThanOrEqual(5);
      fixture.concerns.forEach((item, index) => expect(item.rank).toBe(index + 1));
      expect(fixture.eat.length).toBeLessThanOrEqual(6);
      expect(fixture.limit.length).toBeLessThanOrEqual(5);
      for (const pick of [...fixture.eat, ...fixture.limit]) expect(pick.foods.length).toBeLessThanOrEqual(6);
    }
    expect(FULL_SUMMARY.concerns).toHaveLength(5);
    expect(FULL_SUMMARY.narrative.length).toBeGreaterThanOrEqual(3);
    expect(FULL_SUMMARY.narrative.length).toBeLessThanOrEqual(5);
    expect(EMPTY_SUMMARY.concerns).toHaveLength(0);
  });

  it('covers a medicine list, a confirm-first concern, both specificity tiers and a lens', () => {
    const kinds = new Set(FULL_SUMMARY.concerns.map((item) => item.kind));
    expect(kinds.has('confirm-first')).toBe(true);
    // Medicine results are kept apart from the ranked five and never fill a ranked slot.
    expect(kinds.has('medicine')).toBe(false);
    const notes = FULL_SUMMARY.medicine_notes ?? [];
    expect(notes.length).toBeGreaterThan(0);
    expect(notes.length).toBeLessThanOrEqual(3);
    for (const note of notes) {
      expect(note.kind).toBe('medicine');
      expect(note.applies_when, note.concern_id).toMatch(/^Only matters if you take or are offered /);
    }
    expect(FULL_SUMMARY.concerns.find((item) => item.kind === 'confirm-first')?.needs_clinician).toBe(true);
    const tiers = new Set([...FULL_SUMMARY.eat, ...FULL_SUMMARY.limit].map((pick) => pick.specificity));
    expect(tiers).toEqual(new Set(['specific', 'general']));
    expect(FULL_SUMMARY.lenses[0]?.lens_id).toBe('blood-sugar-weight');
    const pickIds = new Set([...FULL_SUMMARY.eat, ...FULL_SUMMARY.limit].map((pick) => pick.theme_id));
    for (const id of FULL_SUMMARY.lenses[0].theme_ids) expect(pickIds.has(id), id).toBe(true);
    expect(GENERAL_ONLY_SUMMARY.eat.every((pick) => pick.specificity === 'general')).toBe(true);
  });

  it('offers an older summary with no signal size and no medicine key, and an empty list that hides the block', () => {
    expect('medicine_notes' in LEGACY_SUMMARY).toBe(false);
    expect(LEGACY_SUMMARY.concerns.every((item) => item.signal_size === undefined)).toBe(true);
    expect(EMPTY_SUMMARY.medicine_notes).toEqual([]);
    expect(summary).toContain('summary.medicine_notes ?? []');
  });

  it('holds no genotype values and no cure or prevention claims', () => {
    const text = JSON.stringify(all);
    expect(text).not.toMatch(/\brs\d{3,}\b/i);
    expect(text).not.toMatch(/\b[ACGT]\s?[/|]\s?[ACGT]\b/);
    expect(text).not.toMatch(/\b(?:cures?|prevents?|treats?|reverses?)\b/i);
    expect(FULL_SUMMARY.disclaimer).toMatch(/not a diagnosis/i);
  });
});
