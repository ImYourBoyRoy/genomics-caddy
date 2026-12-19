import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDED_FOOD_THEMES, OVERFLOW_GUIDED_THEME } from '../../dev/summaryPreviewFixtures';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const card = read('./RecommendationThemeCard.svelte');
const list = read('./RecommendationThemeGroupList.svelte');
const css = read('../../styles/components/recommendation-theme-guide.css');
const baseCss = read('../../styles/components/recommendation-themes.css');

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('RecommendationThemeCard with a food guide', () => {
  it('loads both static stylesheets', () => {
    for (const source of [card, list]) {
      expect(source).toContain("import '#lib/styles/components/recommendation-themes.css';");
      expect(source).toContain("import '#lib/styles/components/recommendation-theme-guide.css';");
      expect(source).not.toContain('<style');
    }
  });

  it('leads with the plain words and shows foods as labelled chip groups', () => {
    expect(card).toContain('{guide.in_plain_words}');
    expect(card).toContain('{#each foodGroups as group');
    expect(card).toContain('class="theme-food-group-label"');
    expect(card).toContain('aria-labelledby="{uid}-group-{groupIndex}"');
    expect(card.indexOf('guide.in_plain_words')).toBeLessThan(card.indexOf('{#each foodGroups'));
  });

  it('keeps the existing example chips as the fallback when there is no guide or no foods', () => {
    expect(card).toContain('{#if guide && foodGroups.length > 0}');
    expect(card).toContain('{:else if examples.length > 0}');
    expect(card).toContain('<ul class="theme-examples" aria-label="Examples">');
    // Every guide-only block is gated on the guide, so a theme without one renders as before.
    for (const gate of ['{#if guide?.in_plain_words}', '{#if guide?.easy_start}', '{#if guide?.watch_out}', '{#if guide?.why_it_helps}', '{#if terms.length > 0}']) {
      expect(card, gate).toContain(gate);
    }
    expect(card).toContain("let terms = $derived(guide?.terms ?? []);");
  });

  it('puts the word meanings behind an accessible disclosure, one line each', () => {
    expect(card).toContain('What do these words mean?');
    expect(card).toContain('aria-expanded={termsOpen}');
    expect(card).toContain('aria-controls={termsId}');
    expect(card).toContain('<dl class="theme-terms" id={termsId} hidden={!termsOpen}>');
    expect(card).toContain('<dl class="theme-terms"');
    expect(card).toContain('<dt>{entry.term}</dt>');
    expect(card).toContain('<dd>{entry.plain}</dd>');
    // Both disclosures (word meanings and "ideas behind this") carry aria-expanded.
    expect(card.match(/aria-expanded=/g)).toHaveLength(2);
    expect(card.match(/<button\b/g)).toHaveLength(3);
    expect(card.match(/<button\b[^>]*?type="button"/gs)).toHaveLength(3);
  });

  it('tags the benefit line as general nutrition, never as a DNA claim', () => {
    const why = card.slice(card.indexOf('<p class="theme-why">'), card.indexOf('{#if terms.length > 0}'));
    expect(why).toContain('Why it helps');
    expect(why).toContain('General nutrition');
    expect(why).toContain('Helps with: {helpsWith}');
    expect(rule('.theme-general-tag')).toContain('border: 1px dashed');
  });

  it('shows Try this and a visible Watch out caution, and keeps the DNA basis, clinician and idea notes', () => {
    expect(card).toContain('Try this');
    expect(card).toContain('data-kind="watch-out"');
    expect(card).toContain('<strong>Watch out.</strong>');
    expect(card).toContain('Check with your doctor first.');
    expect(card).toContain('Based on {theme.basis_marker_count} {markerWord}');
    expect(card).toContain('View DNA basis');
    expect(card).toContain('Show the ${ideaCount} ideas behind this');
    expect(card).toContain('{#each theme.merged_names as name');
  });

  it('adds a specificity chip with a text label', () => {
    expect(card).toContain("specific: 'Based on a specific DNA result'");
    expect(card).toContain("general: 'General healthy habit'");
    expect(card).toContain('{#if theme.specificity}');
    expect(card).toContain('data-specificity={theme.specificity}');
    expect(rule('.theme-specificity-chip[data-specificity="general"]')).toContain('border-style: dashed;');
  });

  it('keeps one DNA basis line and real headings', () => {
    expect(card.match(/class="theme-basis"/g)).toHaveLength(1);
    expect(card).toContain('<svelte:element this={`h${headingLevel}`}');
  });
});

describe('RecommendationThemeGroupList two tiers', () => {
  it('only tiers a flat list whose themes carry specificity', () => {
    expect(list).toContain('let tiered = $derived(!groups && themes.some((theme) => !!theme.specificity));');
    expect(list).toContain('{:else if shownGroups.length > 0}');
    expect(list).toContain("themes.filter((theme) => theme.specificity === 'specific')");
    expect(list).toContain("themes.filter((theme) => theme.specificity !== 'specific')");
  });

  it('shows specific first, then general in a collapsed disclosure with a count', () => {
    expect(list.indexOf('Based on a specific DNA result')).toBeLessThan(
      list.indexOf('General healthy habits your results lean toward ({generalThemes.length})'),
    );
    expect(list).toContain('let generalOpen = $state(false);');
    expect(list).toContain('aria-expanded={generalOpen}');
    expect(list).toContain('aria-controls="{uid}-tier-general-body"');
    expect(list).toContain('let showGeneral = $derived(generalOpen || specificThemes.length === 0);');
  });

  it('keeps the polarity groups and Show N more inside each tier', () => {
    expect(list).toContain("polarityGroups(specificThemes, 'specific-')");
    expect(list).toContain("polarityGroups(generalThemes, 'general-')");
    expect(list).toContain('`Show ${hidden} more`');
    expect(list).toContain('aria-expanded={!!expanded[group.group_id]}');
    expect(list).toContain("{ polarity: 'do', label: 'Lean toward'");
  });

  it('never skips a heading level when tiered', () => {
    expect(list).toContain('tiered ? Math.min(labelLevel + 1, 6) : labelLevel');
    expect(list).toContain('Math.min(groupLevel + 1, 6)');
    expect(list).toMatch(/<svelte:element this=\{`h\$\{labelLevel\}`\} id="\{uid\}-tier-specific"/);
    expect(list).toMatch(/<svelte:element this=\{`h\$\{groupLevel\}`\}/);
    // The disclosure button lives inside the tier heading.
    expect(list).toMatch(/id="\{uid\}-tier-general" class="theme-tier-title">\s*<button/);
  });

  it('uses real buttons only', () => {
    expect(list.match(/<button\b/g)).toHaveLength(2);
    expect(list.match(/<button\b[^>]*?type="button"/gs)).toHaveLength(2);
  });
});

describe('recommendation-theme-guide.css', () => {
  it('is token-only and the base sheet stays within the 500-line budget', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\brgba?\(/i);
    expect(css.split('\n').length).toBeLessThanOrEqual(500);
    expect(baseCss.split('\n').length).toBeLessThanOrEqual(500);
  });

  it('wraps long food lists and lets every new flex child shrink (no overflow at 640px)', () => {
    for (const selector of ['.theme-food-groups', '.theme-food-group', '.theme-food-chips', '.theme-try,\n.theme-why', '.theme-terms-block', '.theme-terms', '.theme-term', '.theme-tier,\n.theme-tier-body', '.theme-tier-title']) {
      expect(rule(selector), selector).toContain('min-width: 0;');
    }
    expect(rule('.theme-food-chips')).toContain('flex-wrap: wrap;');
    expect(rule('.theme-food-group')).toContain('flex-wrap: wrap;');
    for (const selector of ['.theme-plain', '.theme-food-group-label', '.theme-try,\n.theme-why', '.theme-terms']) {
      expect(rule(selector), selector).toContain('overflow-wrap: anywhere;');
    }
    expect(rule('.theme-terms')).toContain('box-sizing: border-box;');
    expect(rule('.theme-tier-toggle')).toContain('overflow-wrap: anywhere;');
    expect(rule('.theme-tier-toggle')).toContain('max-width: 100%;');
  });

  it('keeps touch targets and keyboard focus on the new controls', () => {
    expect(rule('.theme-tier-toggle')).toContain('min-height: 2.75rem;');
    expect(css).toContain('.theme-tier-toggle:focus-visible');
    expect(css).toContain('var(--focus-ring)');
    expect(baseCss).toMatch(/\.theme-link-button \{[^}]*min-height: 2\.5rem;/);
    expect(baseCss).toMatch(/\.theme-more-button \{[^}]*min-height: 2\.5rem;/);
  });

  it('respects reduced motion', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).not.toMatch(/transition:\s+(?!none)/);
  });

  it('shows the watch-out caution as a visible note, not color alone', () => {
    expect(css).toContain('.theme-note[data-kind="watch-out"]');
    expect(card).toContain('<strong>Watch out.</strong>');
  });
});

describe('guided fixtures', () => {
  it('cover specific and general themes, guided and unguided, and respect the guide limits', () => {
    expect(GUIDED_FOOD_THEMES.some((theme) => theme.specificity === 'specific')).toBe(true);
    expect(GUIDED_FOOD_THEMES.some((theme) => theme.specificity === 'general')).toBe(true);
    expect(GUIDED_FOOD_THEMES.some((theme) => theme.guide)).toBe(true);
    expect(GUIDED_FOOD_THEMES.some((theme) => !theme.guide)).toBe(true);
    expect(new Set(GUIDED_FOOD_THEMES.map((theme) => theme.theme_id)).size).toBe(GUIDED_FOOD_THEMES.length);
    for (const theme of GUIDED_FOOD_THEMES) {
      if (!theme.guide) continue;
      expect(theme.guide.concept_id).toBe(theme.theme_id);
      expect(theme.helps_with).toEqual(theme.guide.helps_with);
      expect(theme.guide.food_groups.length).toBeLessThanOrEqual(4);
      for (const group of theme.guide.food_groups) expect(group.foods.length).toBeLessThanOrEqual(8);
      expect(theme.guide.terms.length).toBeGreaterThan(0);
    }
    expect(OVERFLOW_GUIDED_THEME.guide?.food_groups[0].foods.length).toBeGreaterThan(0);
  });

  it('says the well-known cautions as watch-outs and makes no cure or prevention claim', () => {
    const text = JSON.stringify(GUIDED_FOOD_THEMES.map((theme) => theme.guide));
    expect(text).toMatch(/warfarin/i);
    expect(text).toMatch(/allerg/i);
    expect(text).not.toMatch(/\b(?:cures?|prevents?|treats?|reverses?)\b/i);
    expect(text).not.toMatch(/\b\d+\s?(?:mg|mcg|g|grams?)\b/i);
    expect(JSON.stringify(GUIDED_FOOD_THEMES)).not.toMatch(/\brs\d{3,}\b/i);
  });
});
