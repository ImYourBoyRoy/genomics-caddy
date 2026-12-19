import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_THEMES,
  FOOD_GROUPS,
  FOOD_THEMES,
  OVERFLOW_THEME,
  SUPPLEMENT_THEMES,
} from '../../dev/themePreviewFixtures';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const card = read('./RecommendationThemeCard.svelte');
const list = read('./RecommendationThemeGroupList.svelte');
const plan = read('./PlanView.svelte');
const preview = read('../../../routes/__themes-preview/+page.svelte');
const css = read('../../styles/components/recommendation-themes.css');

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('\n}', start) + 2);
}

describe('RecommendationThemeCard', () => {
  it('loads its stylesheet the same way the sibling report components do', () => {
    expect(card).toContain("import '#lib/styles/components/recommendation-themes.css';");
    expect(list).toContain("import '#lib/styles/components/recommendation-themes.css';");
    expect(card).not.toContain('<style');
    expect(list).not.toContain('<style');
  });

  it('takes plain props and never touches a store', () => {
    expect(card).toContain('theme: RecommendationTheme;');
    expect(card).toContain('onJumpToMarker?: (linkIds: string[]) => void;');
    expect(list).toContain('groups?: RecommendationThemeGroup[];');
    expect(list).toContain('themes?: RecommendationTheme[];');
    for (const source of [card, list]) {
      expect(source).not.toMatch(/\$lib\/stores|svelte\/store|get\(\w*Store\)|localStorage|invoke\(/);
    }
  });

  it('labels polarity in plain words', () => {
    expect(card).toContain("do: 'Lean toward'");
    expect(card).toContain("limit: 'Limit'");
    expect(card).toContain("watch: 'Keep an eye on'");
  });

  it('shows the DNA basis once, with at most three genes then +N', () => {
    expect(card).toContain('const MAX_GENES_SHOWN = 3;');
    expect(card).toContain('const MAX_EXAMPLES = 6;');
    expect(card).toContain('Based on {theme.basis_marker_count} {markerWord}');
    expect(card).toContain('+{hiddenGeneCount}');
    expect(card.match(/class="theme-basis"/g)).toHaveLength(1);
    expect(card).toContain('View DNA basis');
    expect(card).toContain('onJumpToMarker?.([...theme.basis_marker_link_ids])');
  });

  it('keeps every merged idea reachable behind an accessible expander', () => {
    expect(card).toContain('Show the ${ideaCount} ideas behind this');
    expect(card).toContain('aria-expanded={open}');
    expect(card).toContain('aria-controls={detailId}');
    expect(card).toContain('hidden={!open}');
    expect(card).toContain('{#each theme.merged_names as name');
    expect(card).toContain('theme.basis_genes.join(');
  });

  it('shows conflicts gently and flags clinician dependence', () => {
    expect(card).toContain('Check with your doctor first.');
    expect(card).toContain('Mixed signals.');
    expect(card).toContain('data-kind="conflict"');
    expect(card).not.toMatch(/not a diagnosis|consult a (?:doctor|clinician)/i);
  });

  it('uses a real heading, buttons and a labelled article', () => {
    expect(card).toContain('<svelte:element this={`h${headingLevel}`}');
    expect(card).toContain('aria-labelledby={titleId}');
    expect(card).toContain('type="button"');
  });
});

describe('RecommendationThemeGroupList', () => {
  it('splits flat themes by polarity in a fixed order', () => {
    const lean = list.indexOf("polarity: 'do'");
    const limit = list.indexOf("polarity: 'limit'");
    const watch = list.indexOf("polarity: 'watch'");
    expect(lean).toBeGreaterThan(-1);
    expect(limit).toBeGreaterThan(lean);
    expect(watch).toBeGreaterThan(limit);
  });

  it('caps each group at six cards with a Show N more toggle', () => {
    expect(list).toContain('maxPerGroup = 6');
    expect(list).toContain('`Show ${hidden} more`');
    expect(list).toContain("'Show fewer'");
    expect(list).toContain('aria-expanded={!!expanded[group.group_id]}');
    expect(list).toContain('aria-controls={gridId}');
  });

  it('labels each group and renders nothing for an empty list', () => {
    expect(list).toContain('aria-labelledby="{gridId}-label"');
    expect(list).toContain('{:else if shownGroups.length > 0}');
    expect(list).toContain('group.themes.length > 0');
  });
});

describe('recommendation-themes.css', () => {
  it('is token-only and within the 500-line budget', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\brgba?\(/i);
    expect(css.split('\n').length).toBeLessThanOrEqual(500);
  });

  it('lets every card and grid child shrink and wraps long text (no overflow at 640px or 1865px)', () => {
    for (const selector of [
      '.theme-groups',
      '.theme-group',
      '.theme-grid',
      '.theme-grid-item',
      '.theme-card',
      '.theme-card-head',
      '.theme-examples',
      '.theme-example',
      '.theme-basis',
      '.theme-detail',
    ]) {
      expect(rule(selector), selector).toContain('min-width: 0;');
    }
    for (const selector of ['.theme-headline', '.theme-summary', '.theme-example', '.theme-basis-part', '.theme-detail', '.theme-note']) {
      expect(rule(selector), selector).toContain('overflow-wrap: anywhere;');
    }
    expect(rule('.theme-card')).toContain('box-sizing: border-box;');
    expect(rule('.theme-grid')).toContain('minmax(min(100%, 27rem), 1fr)');
  });

  it('keeps each card at its own content height so a short card leaves no blank gap', () => {
    expect(rule('.theme-grid')).toContain('align-items: start;');
    expect(rule('.theme-card')).not.toMatch(/min-height|height: 100%/);
    // The footer still sits under the content and the basis line keeps its own wrapping row.
    expect(rule('.theme-card-foot')).toContain('flex-wrap: wrap;');
    expect(rule('.theme-basis')).toContain('flex: 1 1 14rem;');
  });

  it('never turns the basis line flex-basis into a tall blank gap in the stacked footer', () => {
    const narrow = css.slice(css.indexOf('@media (max-width: 720px)'), css.indexOf('@media (prefers-reduced-motion'));
    // The footer becomes a column at 720px and below; a column's flex-basis is a height, so the row-only
    // 14rem basis must be reset there (the lead saw ~200px of blank space at 640px).
    expect(narrow).toMatch(/\.theme-card-foot \{[^}]*flex-direction: column;/);
    expect(narrow).toMatch(/\.theme-basis \{[^}]*flex: 0 1 auto;/);
    expect(rule('.theme-card-foot')).not.toMatch(/min-height|height:/);
    expect(rule('.theme-card-foot')).toContain('margin-top: auto;');
    expect(rule('.theme-card')).not.toMatch(/(?<![\w-])(?:min-)?height:/);
    expect(rule('.theme-detail')).not.toMatch(/(?<![\w-])(?:min-)?height:/);
  });

  it('reads well with one to three example chips and wraps them on narrow windows', () => {
    expect(rule('.theme-examples-row')).toContain('flex-wrap: wrap;');
    expect(rule('.theme-examples-row')).toContain('min-width: 0;');
    expect(card).toContain("examples.length === 1 ? 'For example' : 'Examples'");
    expect(rule('.theme-example')).toContain('max-width: 100%;');
    // One column below the grid's two-column threshold, so 640px never needs a second column.
    expect(rule('.theme-grid')).toContain('minmax(min(100%, 27rem), 1fr)');
  });

  it('says when more ideas are merged than the chips shown', () => {
    expect(card).toContain('Show the ${ideaCount} ideas behind this');
    expect(card).toContain('let canExpand = $derived(ideaCount > 1 || hiddenGeneCount > 0);');
  });

  it('gives each polarity its own tone and keeps keyboard focus visible', () => {
    expect(css).toContain('.theme-card[data-polarity="limit"]');
    expect(css).toContain('.theme-card[data-polarity="watch"]');
    expect(css).toContain('.theme-more-button:focus-visible');
    expect(css).toContain('.theme-link-button:focus-visible');
    expect(css).toContain('var(--focus-ring)');
  });

  it('stacks the footer on narrow windows and respects reduced motion', () => {
    expect(css).toContain('@media (max-width: 720px)');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});

describe('PlanView grouped themes', () => {
  it('renders themes for an area that has them and keeps rows and markers for the rest', () => {
    expect(plan).toContain("import RecommendationThemeGroupList from './RecommendationThemeGroupList.svelte';");
    expect(plan).toContain('themesByDomain?:');
    expect(plan).toContain('<RecommendationThemeGroupList');
    expect(plan).toContain('{#each rowsFor(domain) as item (item.id)}');
    expect(plan).toContain('return plainPolarityMark(item.polarity);');
    expect(plan).toContain('aria-pressed={activeDomain === domain}');
  });
});

describe('preview fixtures and route', () => {
  const all = [...FOOD_THEMES, ...SUPPLEMENT_THEMES, ...ACTIVITY_THEMES, OVERFLOW_THEME];

  it('keeps the dev route gated to the Vite dev server', () => {
    expect(preview).toContain('import.meta.env.DEV');
    expect(preview).toContain('RecommendationThemeGroupList');
    expect(preview).toContain('OVERFLOW_THEME');
  });

  it('follows the theme contract: unique ids, at most six examples, provenance present', () => {
    expect(new Set(all.map((theme) => theme.theme_id)).size).toBe(all.length);
    for (const theme of all) {
      expect(theme.examples.length, theme.theme_id).toBeLessThanOrEqual(6);
      expect(theme.merged_names.length, theme.theme_id).toBeGreaterThan(0);
      expect(theme.basis_marker_link_ids.length, theme.theme_id).toBeGreaterThan(0);
    }
  });

  it('covers every polarity, clinician and conflict state, and more than six food cards', () => {
    expect(new Set(FOOD_THEMES.map((theme) => theme.polarity))).toEqual(new Set(['do', 'limit', 'watch']));
    expect(all.some((theme) => theme.needs_clinician)).toBe(true);
    expect(all.some((theme) => theme.conflicts.length > 0)).toBe(true);
    expect(FOOD_THEMES.filter((theme) => theme.polarity === 'do').length).toBeGreaterThan(6);
  });

  it('puts the same themes in named groups without dropping any', () => {
    const grouped = FOOD_GROUPS.flatMap((group) => group.themes.map((theme) => theme.theme_id));
    expect(grouped.length).toBe(FOOD_THEMES.length);
    expect(new Set(grouped).size).toBe(FOOD_THEMES.length);
  });
});
