import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FULL_SUMMARY, LEGACY_SUMMARY, OVERFLOW_SUMMARY } from '../../dev/summaryPreviewFixtures';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const medicine = read('./SummaryMedicineNotes.svelte');
const summary = read('./ReportSummary.svelte');
const lists = read('../../styles/components/report-summary-lists.css');

describe('SummaryMedicineNotes: the "Before you take a medicine" block', () => {
  it('renders nothing without notes, and ReportSummary passes an empty list when the field is absent', () => {
    expect(medicine).toContain('{#if notes.length > 0}');
    expect(medicine).toContain('notes = [],');
    expect(summary).toContain('let medicineNotes = $derived(summary.medicine_notes ?? []);');
    expect('medicine_notes' in LEGACY_SUMMARY).toBe(false);
  });

  it('sits after the ranked concerns and before the food lists, under its own plain title', () => {
    const concerns = summary.indexOf('What matters most');
    const block = summary.indexOf('<SummaryMedicineNotes');
    const food = summary.indexOf('<SummaryFoodLists');
    expect(concerns).toBeGreaterThan(-1);
    expect(block).toBeGreaterThan(concerns);
    expect(food).toBeGreaterThan(block);
    expect(medicine).toContain('Before you take a medicine');
  });

  it('shows one row per note with headline, applies-when, what to do and a DNA basis button', () => {
    expect(medicine).toContain('{#each notes as note (note.concern_id)}');
    expect(medicine).toContain('{note.headline}');
    expect(medicine).toContain('{#if note.applies_when}');
    expect(medicine).toContain('{note.applies_when}');
    expect(medicine).toContain('<span class="summary-todo-label">What to do</span>');
    expect(medicine).toContain('{note.what_to_do}');
    expect(medicine).toContain('onJumpToMarker?.([...note.basis_marker_link_ids])');
    expect(medicine).toContain('aria-label="View DNA basis for {note.headline}"');
    expect(medicine).toContain('type="button"');
  });

  it('never shows a rank number, a confidence-by-color mark or the amber check-first notice', () => {
    expect(medicine).not.toMatch(/note\.rank|summary-rank|Priority/);
    expect(medicine).not.toContain('summary-note');
    expect(medicine).not.toContain('Check with your doctor first');
    expect(medicine).not.toMatch(/\$lib\/stores|svelte\/store|localStorage|invoke\(/);
    expect(medicine).not.toContain('<style');
  });

  it('says once, in plain words, not to start, stop or change a medicine because of this alone', () => {
    expect(medicine).toContain('Do not start, stop or change a medicine');
    expect(medicine).toContain('because of this alone.');
    expect(medicine.match(/Do not start, stop or change/g)).toHaveLength(1);
  });

  it('lists a named medicine in every fixture note (never "this medicine" without a name)', () => {
    for (const note of [...(FULL_SUMMARY.medicine_notes ?? []), ...(OVERFLOW_SUMMARY.medicine_notes ?? [])]) {
      expect(note.applies_when, note.concern_id).toMatch(/^Only (?:matters )?if you take (?:or are offered )?\S+/);
      expect(note.applies_when ?? '').not.toMatch(/this medicine/i);
    }
  });

  it('labels the list and keeps the row heading one level under the block title', () => {
    expect(medicine).toContain('aria-labelledby={titleId}');
    expect(medicine).toContain('aria-label="Medicine notes"');
    expect(medicine).toContain('Math.min(headingLevel + 1, 6)');
  });

  it('uses a calm info tint, not the amber warning tokens', () => {
    const start = lists.indexOf('.summary-medicine-row {');
    const rowCss = lists.slice(start, lists.indexOf('\n}', start));
    expect(rowCss).toContain('var(--status-info-border)');
    expect(lists.slice(lists.indexOf('/* ===== Before you take a medicine'), lists.indexOf('/* ===== Lenses'))).not.toContain('--status-warning');
  });
});
