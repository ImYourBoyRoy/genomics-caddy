import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REFERENCE_DATABASE_INFO } from './referenceDatabaseInfo';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const sidebar = read('./Sidebar.svelte');
const panel = read('./ReferenceDatabasesPanel.svelte');
const row = read('./ReferenceDatabaseRow.svelte');
const cardText = read('./referenceDataCard.ts');
const strip = read('../common/CatalogStatusStrip.svelte');
const page = read('../../../routes/+page.svelte');
const databasesCss = read('../../styles/components/reference-databases.css');
const stripCss = read('../../styles/components/catalog-status-strip.css');
const sidebarCss = read('../../styles/components/sidebar.css');
const dataStatusCss = read('../../styles/components/data-status-card.css');
const aboutCss = read('../../styles/components/reference-database-about.css');
const infoText = read('./referenceDatabaseInfo.ts');
const modelText = read('./referenceDatabases.ts');
const storagePanel = read('../settings/ReferenceStoragePanel.svelte');

const COLOR_LITERAL = /(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i;

describe('sidebar reference databases wiring', () => {
  it('mounts the update checks inside the one Reference data card, with no second sticky progress bar over the list', () => {
    expect(sidebar).toContain('<ReferenceDatabasesPanel');
    expect(sidebar.indexOf('<ReferenceDatabasesPanel')).toBeLessThan(sidebar.indexOf('<DataStatusCard'));
    expect(sidebar.indexOf('<DataStatusCard')).toBeLessThan(sidebar.indexOf('</ReferenceDatabasesPanel>'));
    // The old bottom "Indexing - x of 9 ready" bar repeated the panel and the report strip, and let the scrolling list show through.
    expect(sidebar).not.toContain('ReferenceActivityBar');
    expect(sidebar).not.toContain('refact');
    expect(existsSync(new URL('./ReferenceActivityBar.svelte', import.meta.url))).toBe(false);
    expect(existsSync(new URL('../../styles/components/reference-activity-bar.css', import.meta.url))).toBe(false);
    expect(sidebar).toMatch(/<\/ReferenceDatabasesPanel>\s*\{\/if\}\s*<\/div>\s*<div class="sidebar-footer/);
    expect(sidebar).toContain('<div class="sidebar-footer no-print" role="toolbar" aria-label="Settings and version">');
    expect(sidebar).toContain('sidebar-settings-button');
  });

  it('folds the add-profile form so the databases are on the first screen, but opens it for imports and when empty', () => {
    expect(sidebar).toContain('Add a DNA profile');
    expect(sidebar).toContain('aria-controls="sidebar-import-panel"');
    expect(sidebar).toContain('isImporting || isImportPreparing || importError !== \'\' || (importPanelChoice ?? samples.length === 0)');
    expect(sidebarCss).toContain('.sidebar-add-profile .import-card > h3');
  });

  it('keeps the Settings > Data & updates panel and the existing sync entry points', () => {
    expect(sidebar).toContain('{#snippet referenceDataSetting()}');
    expect(sidebar).toContain('referenceData={referenceDataSetting}');
    expect(sidebar).toContain('function handleSyncAllMissing(): void');
    expect(sidebar).toContain('function startSyncAllMissing(): Promise<void>');
    expect(sidebar).toContain('syncAllMissing: startSyncAllMissing,');
    expect(sidebar).toContain('syncAllMissingInline: () => handleSyncAllMissing(),');
  });

  it('follows every run with a plan so any button, and automatic upkeep, shows what is happening', () => {
    expect(sidebar).toContain("beginPlan('download', referenceInventory.catalog.missingIds);");
    expect(sidebar).toContain("beginPlan('update', items.map((item) => item.asset_id));");
    expect(sidebar).toContain("beginPlan(download.length > 0 ? 'download' : 'update', [...download, ...update]);");
    expect(sidebar).toContain('const ownsPlan = activityPlan === null;');
    expect(sidebar).toContain('referenceInventory.applyImportProgress(event.payload);');
    expect(sidebar).toContain('function planAssetSettled(assetId: string): boolean');
    expect(sidebar).toContain("plan: planView,");
    expect(sidebar).toContain('onActivityChange?.(referenceActivity);');
  });

  it('never ignores a press while another download runs', () => {
    expect(sidebar).toContain("databaseNotice = 'A download is already running. Its progress is shown here.';");
    expect(sidebar).toContain('showDatabases();');
  });

  it('confirms a delete in plain words and removes both the index and the downloaded file', () => {
    expect(sidebar).toContain('deleteConfirmation(row, bytes)');
    expect(sidebar).toContain('await deleteOfflineDatabase(databaseId)');
    expect(sidebar).toContain('await removeOfflineDownload(assetId)');
    expect(sidebar).toContain('await afterStorageChange([...assetIds]);');
    expect(sidebar).toContain('Your DNA profiles and reports were not touched.');
  });

  it('exposes the section to the report strip by id', () => {
    expect(panel).toContain('id="reference-databases"');
    expect(panel).toContain('tabindex="-1"');
    expect(sidebar).toContain("document.getElementById('reference-databases')");
    expect(sidebar).toContain("openSettingsAt('data');");
  });
});

describe('sidebar reference databases presentation', () => {
  it('writes every state in words and keeps technical names as support', () => {
    expect(row).toContain('class="refdb-name"');
    expect(row).toContain('class="refdb-tech"');
    expect(row).toContain('class="refdb-chip"');
    expect(row).toContain('{row.chip}');
    expect(row).toContain('<summary>Details</summary>');
    expect(row).toContain('role="alert"');
    expect(row).toContain("aria-label={`Delete ${row.label}`}");
  });

  it('shows progress without ever looking frozen, and the report strip has the one stable live region', () => {
    expect(row).toContain('<ProgressTrack');
    expect(row).toContain("'preparing'");
    expect(strip).toContain('<p class="visually-hidden" role="status" aria-live="polite">');
    expect(panel).toContain('aria-expanded={expanded}');
    // The card shows the model's headline and activity phrase (through referenceDataCard.ts), never the run's own
    // "x of y done" or a group count.
    expect(panel).toContain('referenceDataCardStatus({');
    expect(panel).toContain('{status.title}');
    expect(cardText).toContain('catalog.headline');
    expect(cardText).toContain('catalog.activity');
    expect(cardText).toContain("label: 'Download missing'");
    expect(panel).not.toContain('of ${activity.total}');
    expect(panel).not.toContain('rows.length');
  });

  it('uses theme tokens only and respects reduced motion', () => {
    for (const css of [databasesCss, stripCss]) expect(css).not.toMatch(COLOR_LITERAL);
    for (const token of ['var(--status-success-text)', 'var(--status-warning-bg)', 'var(--status-accent-border)', 'var(--status-danger-border)', 'var(--focus-ring)', 'var(--surface-card)']) {
      expect(databasesCss).toContain(token);
    }
    expect(databasesCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(stripCss).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('has no sticky or overlaid progress surface left in the sidebar styles', () => {
    for (const css of [databasesCss, sidebarCss, dataStatusCss]) {
      expect(css).not.toMatch(/position:\s*sticky/);
    }
    expect(sidebar).not.toContain('surface-sticky');
  });

  it('lets long text wrap inside the narrow sidebar', () => {
    expect(databasesCss).toContain('overflow-wrap: anywhere;');
    expect(databasesCss).toContain('min-width: 0;');
    expect(databasesCss.split('\n').length).toBeLessThanOrEqual(500);
  });
});

describe('reference database About disclosure', () => {
  it('keeps each row compact: name and chip first, one About disclosure that is closed by default, after the actions', () => {
    expect(row.match(/<details class="refdb-about"/g)).toHaveLength(1);
    expect(row).not.toMatch(/<details class="refdb-about"[^>]*\bopen\b/);
    expect(row.indexOf('class="refdb-head"')).toBeLessThan(row.indexOf('class="refdb-note"'));
    expect(row.indexOf('class="refdb-actions"')).toBeLessThan(row.indexOf('<details class="refdb-about"'));
    expect(row).toContain('<summary class="refdb-about-summary" aria-label={`About ${row.label}`}>About</summary>');
    // The old always-visible purpose line and the size and source lines are gone from the row's first view.
    for (const gone of ['refdb-plain', '{row.plain}', '{row.sizeText}', '{row.metaText}']) expect(row).not.toContain(gone);
  });

  it('shows what it is, what it adds, what is lost without it, the quiet facts and the source address inside it', () => {
    for (const piece of ['row.info[key]', 'INFO_SENTENCE_LABELS', '{#each facts as fact', 'row.facts', 'row.info.sourceName', '<details class="refdb-source">', 'Source address', '{row.sourceUrl}']) {
      expect(row, piece).toContain(piece);
    }
    // It never opens the address (a file download); it only shows it.
    expect(row).not.toContain('openUrl');
    expect(row).not.toMatch(/<a\s/);
  });

  it('keeps every existing action, the failure box and the live progress', () => {
    for (const piece of ['mainActions', "aria-label={`${action.label} ${row.label}`}", '>Delete…</button>', 'role="alert"', '<summary>Details</summary>', '<ProgressTrack']) {
      expect(row, piece).toContain(piece);
    }
  });

  it('writes the database copy in one place only', () => {
    expect(modelText).not.toMatch(/^\s+plain:/m);
    for (const info of Object.values(REFERENCE_DATABASE_INFO)) {
      for (const sentence of [info.what, info.adds, info.without]) {
        for (const [name, text] of [['row', row], ['model', modelText], ['storage panel', storagePanel], ['card text', cardText]] as const) {
          expect(text.includes(sentence), `${name} repeats: ${sentence}`).toBe(false);
        }
        expect(infoText).toContain(sentence);
      }
    }
    // Settings > Data & updates reads the same copy.
    expect(storagePanel).toContain("import { referenceInfoFor } from '../sidebar/referenceDatabaseInfo';");
    expect(storagePanel).toContain('referenceInfoFor(database.id)');
    expect(storagePanel).toContain('class="ref-storage-what"');
  });

  it('uses theme tokens, no sub-14px text and a visible focus ring', () => {
    expect(aboutCss).not.toMatch(COLOR_LITERAL);
    expect(aboutCss).not.toMatch(/font-size:(?!\s*var\(--ds-fs-small\))/);
    expect(aboutCss).toContain('var(--focus-ring)');
    expect(aboutCss).toContain('overflow-wrap: anywhere;');
    expect(row).toContain("import '#lib/styles/components/reference-database-about.css';");
  });
});

describe('report-page catalog strip', () => {
  it('reflects real activity whichever code path started it, with a live region', () => {
    expect(strip).toContain('activity = IDLE_ACTIVITY');
    expect(strip).toContain('const busy = $derived(downloading || activity.active);');
    expect(strip).toContain('activity.buttonLabel');
    expect(strip).toContain('role="status" aria-live="polite"');
    expect(strip).toContain('activity.liveText');
    expect(strip).toContain("data-tone={busy ? 'busy'");
    expect(strip).toContain('const visible = $derived(busy ||');
  });

  it('is wired to the sidebar: inline download, the shared activity, and the databases list', () => {
    expect(page).toContain('syncAllMissingInline: () => void;');
    expect(page).toContain('showDatabases: () => void;');
    expect(page).toContain('activity={referenceActivity}');
    expect(page).toContain('onDownloadMissing={handleStripDownloadMissing}');
    expect(page).toContain('onShowDatabases={() => sidebarApi?.showDatabases()}');
    expect(page).toContain('onActivityChange={(activity) => {');
    // The welcome screen keeps the full-screen overlay path.
    expect(page).toContain('sidebarApi?.syncAllMissing();');
  });
});
