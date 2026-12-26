// ./src/lib/components/report/ReviewFirstList.styles.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTION_DOMAINS } from '../../utils/planActions';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const rows = read('./ReviewFirstList.svelte');
const plan = read('./PlanView.svelte');
const rowsCss = read('../../styles/components/finding-rows.css');
const planCss = read('../../styles/components/plan-view.css');

describe('Review-first rows and Plan view', () => {
  it('renders disclosure rows with accessible expansion state', () => {
    expect(rows).toContain('aria-expanded={open}');
    expect(rows).toContain('aria-controls={open ? `review-detail-${finding.finding_id}` : undefined}');
    expect(rows).toContain('aria-labelledby="review-first-title"');
    expect(rows).toContain('data-priority={position}');
    expect(rows).toContain('data-concern={reviewConcernFor(finding)}');
    expect(rows).toContain('This points you to');
  });

  it('numbers rows by reading position, not by global rank', () => {
    expect(rows).not.toContain('data-priority={rank}');
    expect(rows).toContain('{ finding, position }');
  });

  it('puts findings that cannot say which way they point in a collapsed second group', () => {
    expect(rows).toContain('let showUnclear = $state(false);');
    expect(rows).toContain('aria-expanded={showUnclear}');
    expect(rows).toContain('splitReviewFirst(plan.topFindings, MAX_ROWS)');
    expect(rows).toContain('{#if showUnclear}');
    expect(rowsCss).toContain('.review-row[data-unclear="true"]');
  });

  it('leads each row with the finding headline, then the plain sentence, then the technical support', () => {
    const headline = rows.indexOf('<span class="review-title">{headlineFor(finding)}</span>');
    const why = rows.indexOf('<span class="review-why">{whyFor(finding)}</span>');
    const tech = rows.indexOf('<span class="review-tech">{technicalFor(finding)}</span>');
    const term = rows.indexOf('Technical term: {directionFor(finding)}');
    expect(headline).toBeGreaterThan(-1);
    expect(why).toBeGreaterThan(headline);
    expect(tech).toBeGreaterThan(why);
    expect(term).toBeGreaterThan(tech);
    expect(rows).toContain('plainReviewHeadline({ plain_title: titleFor(finding)');
    expect(rows).toContain('plainDirectionFor(directionFor(finding), plainConditionName(finding.condition_labels)).plain');
    expect(rows).toContain('Why this matters to you');
    expect(rows).not.toContain('The strongest DNA-linked signals');
    expect(rowsCss).toContain('.review-why');
  });

  it('keeps the unclear-group heading visible with its count and the honest plain title', () => {
    expect(rows).toContain('{SECOND_GROUP_TITLE}');
    expect(rows).toContain('{sections.unclearCount}');
    expect(rows).toContain('aria-controls={showUnclear ?');
  });

  it('uses the same plain action markers in the Plan tab', () => {
    expect(plan).toContain("import { plainPolarityMark } from '../../utils/plainReviewCopy';");
    expect(plan).toContain('return plainPolarityMark(item.polarity);');
    expect(plan).not.toContain("return 'Lean in';");
  });

  it('never repeats safety boilerplate inside rows or plan items', () => {
    for (const source of [rows, plan]) {
      expect(source).not.toMatch(/not a diagnosis|talk to your doctor|consult a (?:doctor|clinician)/i);
    }
  });

  it('keeps stylesheets token-only and under the 500-line budget', () => {
    for (const css of [rowsCss, planCss]) {
      expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(css).not.toMatch(/\brgba?\(/i);
      expect(css.split('\n').length).toBeLessThanOrEqual(500);
    }
  });

  it('styles a tag for every action domain', () => {
    for (const domain of ACTION_DOMAINS) {
      expect(rowsCss).toContain(`.domain-tag[data-domain="${domain}"]`);
    }
  });

  it('exposes filters as a labelled pressed-state group and keeps proof navigation', () => {
    expect(plan).toContain('role="group" aria-label="Filter plan by area"');
    expect(plan).toContain('aria-pressed={activeDomain === domain}');
    expect(plan).toContain('See the DNA behind this');
    expect(plan).toContain('buildLabRequestListText(plan.labTests)');
  });
});
