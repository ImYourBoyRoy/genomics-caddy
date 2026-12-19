import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const sidebar = read('./Sidebar.svelte');
const panel = read('./ReferenceDatabasesPanel.svelte');
const row = read('./ReferenceDatabaseRow.svelte');
const bar = read('./ReferenceActivityBar.svelte');
const strip = read('../common/CatalogStatusStrip.svelte');
const page = read('../../../routes/+page.svelte');
const databasesCss = read('../../styles/components/reference-databases.css');
const barCss = read('../../styles/components/reference-activity-bar.css');
const stripCss = read('../../styles/components/catalog-status-strip.css');
const sidebarCss = read('../../styles/components/sidebar.css');

const COLOR_LITERAL = /(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i;

describe('sidebar reference databases wiring', () => {
  it('mounts the databases section before the status card and the activity strip last in the scroll area', () => {
    expect(sidebar).toContain('<ReferenceDatabasesPanel');
    expect(sidebar).toContain('<ReferenceActivityBar activity={referenceActivity} onShow={showDatabases} />');
    expect(sidebar.indexOf('<ReferenceDatabasesPanel')).toBeLessThan(sidebar.indexOf('<DataStatusCard'));
    // The activity strip lives inside .sidebar-scroll (sticky), so the footer contract in AppShell stays intact.
    expect(sidebar).toMatch(/<div class="sidebar-scroll">[\s\S]*<ReferenceActivityBar[\s\S]*?\n\s*<\/div>\s*<div class="sidebar-footer/);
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

  it('exposes the section to the activity strip and the report strip by id', () => {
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

  it('shows progress without ever looking frozen, and the strip has a stable live region', () => {
    expect(row).toContain('<ProgressTrack');
    expect(row).toContain("'preparing'");
    expect(bar).toContain('role="status" aria-live="polite"');
    expect(bar).toContain('class="visually-hidden"');
    expect(bar).toContain('onclick={onShow}');
    expect(panel).toContain('aria-expanded={expanded}');
    expect(panel).toContain('Download ${missingCount} missing');
    // The panel shows the model's headline and activity phrase, never the run's own "x of y done" or a group count.
    expect(panel).toContain('{catalog.headline}');
    expect(panel).toContain('{catalog.activity}');
    expect(panel).not.toContain('of ${activity.total}');
    expect(panel).not.toContain('rows.length');
  });

  it('uses theme tokens only and respects reduced motion', () => {
    for (const css of [databasesCss, barCss, stripCss]) expect(css).not.toMatch(COLOR_LITERAL);
    for (const token of ['var(--status-success-text)', 'var(--status-warning-bg)', 'var(--status-accent-border)', 'var(--status-danger-border)', 'var(--focus-ring)', 'var(--surface-card)']) {
      expect(databasesCss).toContain(token);
    }
    expect(barCss).toContain('var(--surface-sticky)');
    expect(databasesCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(barCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(stripCss).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('pins the activity strip to the bottom of the sidebar scroll area without taking space when idle', () => {
    expect(barCss).toContain('position: sticky;');
    expect(barCss).toContain('bottom: 0;');
    expect(barCss).toMatch(/\.refact-host\[data-active='false'\] \{[^}]*height: 0;/);
  });

  it('lets long text wrap inside the narrow sidebar', () => {
    expect(databasesCss).toContain('overflow-wrap: anywhere;');
    expect(databasesCss).toContain('min-width: 0;');
    expect(databasesCss.split('\n').length).toBeLessThanOrEqual(450);
    expect(barCss.split('\n').length).toBeLessThanOrEqual(450);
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
