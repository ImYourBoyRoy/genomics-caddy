import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Layout guards for the sidebar and the report-page status bar (layout audit and design pass 2026-12-19): one surface per
// sidebar group ("Your DNA" and "Reference data"), flat rows inside it, an "Update checks" fold that is closed by default (the
// per-database rows are on the Databases page), type from the design tokens, and a slim one-line reference-data bar
// that is gone when everything is ready.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const sidebarCss = read('../../styles/components/sidebar.css');
const databasesCss = read('../../styles/components/reference-databases.css');
const aboutCss = read('../../styles/components/reference-database-about.css');
const statusCss = read('../../styles/components/data-status-card.css');
const stripCss = read('../../styles/components/catalog-status-strip.css');
const strip = read('../common/CatalogStatusStrip.svelte');
const sidebar = read('./Sidebar.svelte');
const sampleList = read('../samples/SampleList.svelte');
const panel = read('./ReferenceDatabasesPanel.svelte');
const statusCard = read('./DataStatusCard.svelte');

/** The declarations of the first rule whose selector line is exactly `selector`, or '' when there is none. */
function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  const end = css.indexOf('\n}', start);
  return css.slice(start, end + 2);
}

const SURFACE = [
  'padding: var(--ds-s-4);',
  'border: 1px solid var(--border-color);',
  'border-radius: var(--ds-r-md);',
  'background: var(--surface-card);',
  'box-sizing: border-box;',
];

describe('sidebar groups are one surface each', () => {
  it('gives the profiles and the Reference data card the same surface, and the update checks none of their own', () => {
    const surfaces = {
      profiles: rule(sidebarCss, '.sidebar-profile-workspace'),
      referenceData: rule(databasesCss, '.refdb-panel'),
    };
    for (const [name, css] of Object.entries(surfaces)) {
      for (const line of SURFACE) expect(css, `${name}: ${line}`).toContain(line);
    }
    // The updates live inside the card's Details, so they are flat: no border, radius or fill of their own.
    const updates = rule(statusCss, '.data-status-card');
    expect(updates).toBeTruthy();
    expect(updates).not.toMatch(/border|background|padding/);
  });

  it('flattens the cards that sit inside the profiles surface', () => {
    const flat = rule(sidebarCss, '.sidebar-profile-workspace .samples-card.card,\n.sidebar-profile-workspace .import-card.card,\n.sidebar-profile-workspace .runtime-preview-note.card');
    for (const line of ['padding: 0;', 'border: 0;', 'background: none;', 'box-shadow: none;']) expect(flat).toContain(line);
  });

  it('shows one title for the profiles group, not a label plus a second heading', () => {
    expect(sidebar).not.toContain('<span class="sidebar-group-label">Profiles</span>');
    expect(sampleList).toContain('<h3>Your DNA</h3>');
    expect(sampleList).not.toContain('Active profiles');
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

describe('the Reference data card', () => {
  it('is one card: a status line, one primary action, a way to the Databases page, and folded update checks', () => {
    expect(panel).toContain('>Reference data</span>');
    expect(panel).toContain('class="refdb-headline"');
    expect(panel.match(/btn-primary/g) ?? []).toHaveLength(1);
    expect(panel).toContain('onclick={onOpen}>See all databases</button>');
    expect(panel).toContain('let checksOpen = $state(false);');
    expect(panel).toContain('aria-expanded={checksOpen}');
    expect(panel).toContain('aria-controls="refdb-details"');
  });

  it('leaves the per-database rows to the Databases page, so they exist once', () => {
    expect(panel).not.toContain('ReferenceDatabaseRow');
    expect(read('../databases/DatabasesPage.svelte')).toContain('<ReferenceDatabaseRow');
  });

  it('keeps the update checks mounted while folded, so a failed check still shows its dot', () => {
    expect(panel).toContain('id="refdb-details" hidden={!checksOpen}');
    expect(panel).toContain('{#if checkIssue && !checksOpen}');
  });

  it('shows no source, version or size line', () => {
    for (const text of ['sizeText', 'metaText', 'source_url', 'Source:', 'https://']) expect(panel).not.toContain(text);
  });

  it('holds the update checks (app, marker packs, databases, genome map) inside the card, with one Check now', () => {
    expect(sidebar).toMatch(/<ReferenceDatabasesPanel[\s\S]*?<DataStatusCard[\s\S]*?<\/ReferenceDatabasesPanel>/);
    expect(statusCard).not.toContain('Updates &amp; data');
    expect(statusCard.match(/'Check now'/g)?.length).toBe(1);
  });
});

describe('sidebar type and spacing follow the design tokens', () => {
  const files = { sidebarCss, databasesCss, aboutCss, statusCss, stripCss };

  it('uses no reading text under 14px (there is no smaller size token any more)', () => {
    for (const [name, css] of Object.entries(files)) {
      for (const match of css.matchAll(/font-size:\s*([^;]+);/g)) {
        const value = match[1].trim();
        if (value.startsWith('var(')) {
          expect(['var(--ds-fs-small)', 'var(--ds-fs-body)', 'var(--ds-fs-card-title)'], `${name}: ${value}`).toContain(value);
          continue;
        }
        const rem = value.endsWith('rem') ? Number.parseFloat(value) : value.endsWith('px') ? Number.parseFloat(value) / 16 : Number.NaN;
        expect(rem, `${name}: ${value}`).toBeGreaterThanOrEqual(0.875);
      }
    }
  });

  it('writes group labels in sentence case at the small token (no 12px uppercase label)', () => {
    for (const [name, css] of Object.entries(files)) {
      expect(css, name).not.toContain('--ds-fs-label');
      expect(css, name).not.toContain('text-transform: uppercase');
    }
    for (const selector of ['.sidebar-group-label', '.sidebar-profile-workspace .samples-card > h3']) {
      const start = sidebarCss.indexOf(`${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      expect(sidebarCss.slice(start, sidebarCss.indexOf('}', start)), selector).toContain('font-size: var(--ds-fs-small);');
    }
  });

  it('takes its spacing and radius from the tokens in the card and its rows', () => {
    for (const css of [databasesCss, statusCss]) {
      expect(css).toContain('var(--ds-s-3)');
      expect(css).not.toMatch(/border-radius:\s*0\.\d+rem/);
    }
    expect(databasesCss).toContain('var(--ds-fs-card-title)');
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
