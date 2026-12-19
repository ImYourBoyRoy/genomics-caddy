import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Layout guards for the sidebar and the report-page status bar (layout audit 2026-12-19): one surface per sidebar group,
// flat rows inside it, and a slim one-line reference-data bar that is gone when everything is ready.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const sidebarCss = read('../../styles/components/sidebar.css');
const databasesCss = read('../../styles/components/reference-databases.css');
const statusCss = read('../../styles/components/data-status-card.css');
const stripCss = read('../../styles/components/catalog-status-strip.css');
const strip = read('../common/CatalogStatusStrip.svelte');
const sidebar = read('./Sidebar.svelte');
const sampleList = read('../samples/SampleList.svelte');

/** The declarations of the first rule whose selector line is exactly `selector`, or '' when there is none. */
function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  const end = css.indexOf('\n}', start);
  return css.slice(start, end + 2);
}

const SURFACE = [
  'padding: 0.75rem;',
  'border: 1px solid var(--border-color);',
  'border-radius: 0.7rem;',
  'background: var(--surface-card);',
  'box-sizing: border-box;',
];

describe('sidebar groups are one surface each', () => {
  it('gives profiles, reference databases and updates the same surface', () => {
    const surfaces = {
      profiles: rule(sidebarCss, '.sidebar-profile-workspace'),
      databases: rule(databasesCss, '.refdb-panel'),
      updates: rule(statusCss, '.data-status-card'),
    };
    for (const [name, css] of Object.entries(surfaces)) {
      for (const line of SURFACE) expect(css, `${name}: ${line}`).toContain(line);
    }
  });

  it('flattens the cards that sit inside the profiles surface', () => {
    const flat = rule(sidebarCss, '.sidebar-profile-workspace .samples-card.card,\n.sidebar-profile-workspace .import-card.card,\n.sidebar-profile-workspace .runtime-preview-note.card');
    for (const line of ['padding: 0;', 'border: 0;', 'background: none;', 'box-shadow: none;']) expect(flat).toContain(line);
  });

  it('shows one title for the profiles group, not a label plus a second heading', () => {
    expect(sidebar).not.toContain('<span class="sidebar-group-label">Profiles</span>');
    expect(sampleList).toContain('<h3>Active profiles</h3>');
    expect(sidebarCss).toContain('.sidebar-profile-workspace .samples-card > h3');
  });

  it('draws rows as flat lines, never as a box with its own border and fill', () => {
    const rows = [
      rule(databasesCss, '.refdb-row'),
      rule(statusCss, '.data-status-row'),
      rule(sidebarCss, '.samples-card .sample-item'),
    ];
    for (const css of rows) {
      expect(css).toBeTruthy();
      expect(css).not.toMatch(/border:\s*1px/);
      expect(css).not.toContain('var(--surface-control)');
      expect(css).not.toContain('var(--surface-subtle)');
    }
    // Live progress is plain lines inside a row, not another bordered box.
    expect(rule(databasesCss, '.refdb-progress')).not.toMatch(/border:|background:/);
    // The add-profile control is a text row, not a dashed box.
    expect(rule(sidebarCss, '.sidebar-add-profile-toggle')).not.toContain('dashed');
  });

  it('keeps delete, select and sex-edit controls on every profile row', () => {
    expect(sampleList).toContain('aria-label={`Delete profile ${s.name}`}');
    expect(sampleList).toContain('onclick={() => onSelectSample(s)}');
    expect(sampleList).toContain('onclick={() => onOpenSexEditor(s)}');
    expect(sampleList).toContain('onclick={() => onDeleteSample(s.id)}');
  });
});

describe('no progress surface overlays the scrolling sidebar', () => {
  it('has no sticky or fixed positioning left in the sidebar-owned sheets', () => {
    for (const css of [sidebarCss, databasesCss, statusCss]) expect(css).not.toMatch(/position:\s*(?:sticky|fixed)/);
  });
});

describe('report-page reference-data bar is one slim line', () => {
  it('is a single row of about 36px with a nowrap text, one small track and compact buttons', () => {
    const bar = rule(stripCss, '.catalog-strip');
    expect(bar).toContain('display: flex;');
    expect(bar).toContain('min-height: 2.25rem;');
    expect(bar).toContain('width: 100%;');
    expect(bar).not.toMatch(/max-width|width:\s*min\(/);
    expect(rule(stripCss, '.catalog-strip-text')).toContain('white-space: nowrap;');
    expect(rule(stripCss, '.catalog-strip-detail')).toContain('text-overflow: ellipsis;');
    expect(rule(stripCss, '.catalog-strip-track')).toContain('flex: 0 0 7rem;');
    expect(stripCss).toContain('.catalog-strip .btn {');
    expect(stripCss).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('is not rendered when everything is ready and nothing runs, and keeps the existing actions', () => {
    expect(strip).toContain('const visible = $derived(busy || ((missing > 0 || updates > 0) && dismissedSignature !== signature));');
    expect(strip).toContain('{#if visible}');
    for (const text of ['onDownloadMissing', 'onShowDatabases ?? onOpenSettings', 'Review updates', 'Manage databases', 'Show details', 'Hide this notice until something changes']) {
      expect(strip).toContain(text);
    }
  });

  it('does not repeat the sidebar count line or stack a second paragraph under the text', () => {
    expect(strip).not.toContain('catalog.headline');
    expect(strip).not.toContain('activity.headline +');
    expect(strip).not.toContain('catalog-strip-consequence');
    expect(strip).not.toContain('catalog-strip-copy');
    expect(strip.match(/<ProgressTrack/g) ?? []).toHaveLength(1);
  });
});
