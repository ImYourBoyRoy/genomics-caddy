import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const frame = read('./page-frame.css');
const theme = read('./theme.css');
const page = read('../../routes/+page.svelte');
const loadingCss = read('./components/tab-loading.css');
const loading = read('../components/common/TabLoadingState.svelte');

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  const end = css.indexOf('\n}', start);
  return css.slice(start, end + 2);
}

describe('one page frame (layout audit 2026-12-19)', () => {
  it('defines the frame width once and reserves the scrollbar gutter', () => {
    expect(frame.match(/--page-frame-max:/g)).toHaveLength(1);
    expect(frame).toContain('--page-frame-max: 1400px;');
    expect(frame).toContain('--page-frame-width: min(100%, var(--page-frame-max));');
    expect(rule(frame, '.main-content')).toContain('scrollbar-gutter: stable;');
  });

  it('applies the frame to every direct child of the main column in one rule', () => {
    const child = rule(frame, '.main-content > *');
    expect(child).toContain('width: var(--page-frame-width);');
    expect(child).toContain('margin-inline: auto;');
    // The slim reference bar joins the frame instead of keeping its own narrower width.
    expect(rule(frame, '.main-content > .catalog-strip')).toContain('width: var(--page-frame-width);');
  });

  it('is imported once, after the theme, by the page', () => {
    expect(page.match(/page-frame\.css/g)).toHaveLength(1);
    expect(page.indexOf('page-frame.css')).toBeGreaterThan(page.indexOf('styles/theme.css'));
  });

  it('leaves no competing page-level width in the theme', () => {
    expect(theme).not.toContain('.main-content > *');
    expect(theme).not.toMatch(/width:\s*min\(100%,\s*1500px\)/);
  });
});

describe('panels do not set their own page-level max-width', () => {
  const sheets = [
    './components/context-panel.css',
    './components/research-panel.css',
    './components/agent-research-panel.css',
    './components/connections-panel.css',
    './components/discovery-panel.css',
    './components/plan-view.css',
    './components/variant-browser.css',
    './components/genome-map.css',
  ];
  const sources = [
    '../components/common/HelpCenter.svelte',
    '../components/legal/LegalPrivacyPanel.svelte',
    '../components/context/DiaryPanel.svelte',
    '../components/report/PlanView.svelte',
  ];
  // A page-level cap is a pixel width of four digits (1100px, 1400px, 1500px) or the old report width.
  const pageLevelCap = /max-width:\s*\d{4}px|report-dashboard-surface-width/;

  it.each(sheets)('%s has no page-level cap', (path) => {
    const lines = read(path).split('\n').filter((line) => !line.trim().startsWith('@media'));
    expect(lines.filter((line) => pageLevelCap.test(line))).toEqual([]);
  });

  it.each(sources)('%s has no page-level cap', (path) => {
    const lines = read(path).split('\n').filter((line) => !line.includes('@media'));
    expect(lines.filter((line) => pageLevelCap.test(line))).toEqual([]);
  });
});

describe('compact profile header', () => {
  it('shows the name without a "Profile:" prefix and keeps an accessible name', () => {
    // The header draws the friendly name ("Sam" for "Sam_AncestryDNA"); the stored name stays in the tooltip.
    expect(page).toContain('<h2 class="profile-name" title={selectedSample.name} aria-label="Profile {headerProfileName}">{headerProfileName}</h2>');
    expect(page).not.toContain('Profile: {selectedSample.name}');
    expect(page).not.toContain('Sex: <strong>');
  });

  it('keeps the sex Edit control a real button with an accessible name and a dialog hint', () => {
    const button = page.match(/<button[^>]*class="sex-edit-btn"[\s\S]*?<\/button>/)?.[0] ?? '';
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-haspopup="dialog"');
    expect(button).toContain('aria-label="Edit profile sex"');
    expect(button).toContain('openSexDialog(selectedSample)');
  });

  it('keeps the sex badge text label and its source note', () => {
    expect(page).toContain('<span class="sex-badge">{headerProfileSex}</span>');
    expect(page).toContain('"set by you" : "from DNA"');
  });
});

describe('unboxed underline tab bar and matching second-level strip', () => {
  it('keeps every role, id and keyboard hook on the tabs', () => {
    expect(page).toContain('role="tablist" aria-label="Primary views"');
    expect(page).toContain('id="nav-subtabs"');
    expect(page).toContain('aria-label="{activeGroup.label} views"');
    expect(page).toContain('aria-controls={single ? `panel-${group.tabs[0].id}` : groupActive ? "nav-subtabs" : undefined}');
    expect(page).toContain('tabindex={groupActive ? 0 : -1}');
    expect(page).toContain('onkeydown={onGroupKeydown}');
    expect(page).toContain('aria-controls="panel-{tab.id}"');
    expect(page).toContain('onkeydown={(e) => onTabKeydown(e, activeGroup.tabs.map((t) => t.id))}');
  });

  it('draws the primary bar with no box, no fill and no radius', () => {
    const tabs = rule(theme, '.tabs');
    expect(tabs).not.toMatch(/background:\s*var\(--control-group-bg\)/);
    expect(tabs).not.toMatch(/\bborder:\s*1px/);
    expect(tabs).toContain('padding: 0;');
    expect(tabs).not.toContain('border-radius: 12px');
  });

  it('marks the current tab with a text-independent underline in both levels', () => {
    expect(rule(theme, '.tab-btn')).toContain('border-bottom: 2px solid transparent;');
    expect(rule(theme, '.tab-btn.active')).toContain('border-bottom-color: var(--accent-bright);');
    expect(rule(theme, '.tabs-advanced-chip')).toContain('border-bottom: 2px solid transparent;');
    expect(rule(theme, '.tabs-advanced-chip.active')).toContain('border-bottom-color: var(--accent-bright);');
  });

  it('makes the second level smaller than the first and removes its box', () => {
    // Sizes come from the shared tokens (or a variable the rule declares itself), so resolve them to rem.
    const tokens = read('./design-tokens.css');
    const size = (css: string) => {
      const literal = css.match(/font-size:\s*([\d.]+)rem/)?.[1];
      if (literal) return Number(literal);
      const name = css.match(/font-size:\s*var\((--[\w-]+)\)/)?.[1] ?? '';
      return Number((css + tokens).match(new RegExp(`${name}:\\s*([\\d.]+)rem`))?.[1]);
    };
    expect(size(rule(theme, '.tabs-advanced-chip'))).toBeLessThan(size(rule(theme, '.tab-btn')));
    const strip = rule(theme, '.tabs-advanced-strip');
    expect(strip).not.toMatch(/background:/);
    expect(strip).not.toMatch(/\bborder:\s*1px/);
  });

  it('wraps instead of clipping and moves the menu to its own line when the header is narrow', () => {
    expect(rule(theme, '.tabs')).toContain('flex-wrap: wrap;');
    expect(rule(theme, '.tabs-advanced-strip')).toContain('flex-wrap: wrap;');
    expect(theme).toContain('@container page-header (max-width: 46rem)');
    expect(rule(theme, '.content-header')).toContain('container-name: page-header;');
  });

  it('keeps the sticky header selector the chapter bar measures', () => {
    expect(rule(theme, '.content-header')).toContain('position: sticky;');
    expect(read('../components/report/ReportChapterNav.svelte')).toContain("document.querySelector<HTMLElement>('.content-header')");
  });

  it('does not bring the box back in the light theme', () => {
    expect(theme).not.toMatch(/:root\[data-theme="light"\] \.tabs[,\s{]/);
    expect(theme).not.toMatch(/:root\[data-theme="system"\] \.tabs[,\s{]/);
    expect(theme).toContain(':root[data-theme="light"] .tab-btn:not(.active)');
    expect(theme).toContain(':root[data-theme="system"] .tab-btn:not(.active)');
  });
});

describe('lazy tab loading state', () => {
  it('shows a visible loading state for every lazy tab, including Ask AI', () => {
    expect(page).not.toContain('class="tab-loading-state"');
    expect(page).toContain('<TabLoadingState label="Ask AI" failed={panelFailed("ai")} onRetry={() => retryDeferredPanel("ai")} />');
    const placeholders = page.match(/<TabLoadingState /g) ?? [];
    expect(placeholders.length).toBeGreaterThanOrEqual(14);
  });

  it('announces the wait politely, labels it, and offers Try again on failure', () => {
    expect(loading).toContain('role="status"');
    expect(loading).toContain('aria-live="polite"');
    expect(loading).toContain('Loading {label}…');
    expect(loading).toContain('role="alert"');
    expect(loading).toContain('Try again');
  });

  it('lets the browser paint the loading state before a heavy panel mounts and never retries in a loop', () => {
    expect(page).toContain('await nextPaint();');
    expect(page).toContain('if (deferredPanelErrors[tab] && !retry) return;');
  });

  it('is token-only and respects reduced motion', () => {
    expect(loadingCss).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    expect(loadingCss).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none;/);
  });
});
