/*
Guard: one catalog model, one denominator. A UI file must not import the catalog id lists (`PRIMARY_CATALOG_IDS`,
`REFERENCE_CATALOG_IDS`) or the seven-group table (`REFERENCE_DATABASES`) to COMPUTE a number a person reads. Counts,
the headline and the "Download N missing" label come from `referenceCatalogModel.ts` (`referenceInventory.catalog`).
Reading these lists to iterate rows or to feed Automatic upkeep is fine and listed below with its reason.
*/
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..');
const SCAN_DIRS = ['src/lib/components', 'src/routes'];
const LISTS = ['PRIMARY_CATALOG_IDS', 'REFERENCE_CATALOG_IDS', 'REFERENCE_DATABASES'] as const;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

/** UI source: Svelte components and plain component modules, without tests, test helpers or fixtures. */
function uiFiles(): Array<{ path: string; text: string }> {
  return SCAN_DIRS.flatMap((dir) => walk(join(ROOT, dir)))
    .filter((file) => /\.(svelte|ts)$/.test(file) && !/\.(test|spec|testkit)\.ts$/.test(file))
    .map((file) => ({ path: relative(ROOT, file), text: readFileSync(file, 'utf8') }));
}

/**
 * Files that may mention the lists, and why. Anything not here may not.
 * - referenceDatabases.ts DEFINES the seven-group table and checks it covers the catalog (`isCatalogCovered`).
 * - Sidebar.svelte iterates REFERENCE_DATABASES to build one row per group, and keeps PRIMARY_CATALOG_IDS only for
 *   the Automatic upkeep block (`missingPrimaryIds`), which no user-facing text reads.
 */
const ALLOWED: Record<string, string> = {
  'src/lib/components/sidebar/referenceDatabases.ts': 'defines the group table and its coverage check',
  'src/lib/components/sidebar/Sidebar.svelte': 'row iteration and the Automatic upkeep block',
};

describe('one catalog model guard', () => {
  const files = uiFiles();

  it('scans a real set of UI files', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.some((file) => file.path.endsWith('EmptyState.svelte'))).toBe(true);
    expect(files.some((file) => file.path.endsWith('CatalogStatusStrip.svelte'))).toBe(true);
  });

  it('keeps the catalog id lists and the group table out of every UI file except the allowed ones', () => {
    const offenders = files
      .filter((file) => !ALLOWED[file.path])
      .filter((file) => LISTS.some((name) => new RegExp(`\\b${name}\\b`).test(file.text)))
      .map((file) => file.path);
    expect(offenders, 'compute displayed counts from referenceCatalogModel, not from the id lists').toEqual([]);
  });

  it('never derives a number from the lists, even in the allowed files', () => {
    for (const file of files) {
      for (const name of LISTS) {
        // `.length`, `.filter`, `.reduce`, `.every`, `.some` over a list are how a competing counter gets built.
        const counting = new RegExp(`\\b${name}\\s*\\.\\s*(length|filter|reduce|every|some)\\b`);
        if (file.path === 'src/lib/components/sidebar/referenceDatabases.ts' && name === 'REFERENCE_CATALOG_IDS') continue; // isCatalogCovered: a consistency check, not shown
        expect(counting.test(file.text), `${file.path} counts with ${name}`).toBe(false);
      }
    }
  });

  it('limits the allowed Sidebar to row iteration and the Automatic upkeep block', () => {
    const sidebar = files.find((file) => file.path === 'src/lib/components/sidebar/Sidebar.svelte')!.text;
    expect(sidebar).not.toMatch(/\bREFERENCE_CATALOG_IDS\b/);
    // PRIMARY_CATALOG_IDS: the import and the single loop inside missingPrimaryIds (Automatic upkeep).
    const primary = sidebar.split('\n').filter((line) => /\bPRIMARY_CATALOG_IDS\b/.test(line)).map((line) => line.trim());
    expect(primary).toEqual([
      "import { PRIMARY_CATALOG_IDS } from '../../utils/primaryCatalogs';",
      'for (const id of PRIMARY_CATALOG_IDS) {',
    ]);
    const missingPrimaryIds = sidebar.slice(sidebar.indexOf('let missingPrimaryIds'));
    expect(missingPrimaryIds.slice(0, 300)).toContain('for (const id of PRIMARY_CATALOG_IDS) {');
    // REFERENCE_DATABASES: only the import and row/lookup iteration (map, find, for-of).
    for (const line of sidebar.split('\n').filter((l) => /\bREFERENCE_DATABASES\b/.test(l)).map((l) => l.trim())) {
      expect(line, 'REFERENCE_DATABASES may only be iterated or looked up').toMatch(/^(REFERENCE_DATABASES,|.*\bREFERENCE_DATABASES\.(map|find)\(|for \(const db of REFERENCE_DATABASES\))/);
    }
  });

  it('has no leftover competing counters or their old names in any UI file', () => {
    const banned = ['missingPrimaryCount', 'localPrimarySummary', 'notDownloadedPrimary', 'notIndexedPrimary', 'summarizeDatabases', 'missingAssetIds', 'missingDownloadCount', 'catalogCounts('];
    for (const file of files) {
      for (const name of banned) expect(file.text.includes(name), `${file.path} still uses ${name}`).toBe(false);
    }
  });

  it('shows no "N of M" built from the activity plan or the seven groups', () => {
    for (const file of files) {
      expect(file.text, file.path).not.toMatch(/\$\{activity\.(done|total|step)\}/);
      expect(file.text, file.path).not.toMatch(/Show all \$\{rows\.length\}/);
    }
  });

  it('wires every surface to the one model', () => {
    const byName = (suffix: string) => files.find((file) => file.path.endsWith(suffix))!.text;
    expect(byName('common/EmptyState.svelte')).toContain('databases.catalog.headline');
    expect(byName('databases/databasesGuide.ts')).toContain('view.catalog.counts');
    // The slim report bar never repeats the sidebar's "N of 9 databases ready" line; it still reads the model's missing and update counts.
    expect(byName('common/CatalogStatusStrip.svelte')).not.toContain('catalog.headline');
    expect(byName('common/CatalogStatusStrip.svelte')).toContain('catalog.counts.missing');
    expect(byName('sidebar/referenceDataCard.ts')).toContain('title: catalog.headline,');
    expect(byName('sidebar/ReferenceDatabasesPanel.svelte')).toContain('referenceDataCardStatus({ catalog,');
    expect(byName('sidebar/Sidebar.svelte')).toContain('const catalog = $derived(referenceInventory.catalog);');
    expect(byName('sidebar/Sidebar.svelte')).toContain('`Download ${catalog.counts.missing} missing`');
    expect(byName('sidebar/Sidebar.svelte')).toContain('catalogHeadline={catalog.headline}');
    expect(byName('routes/+page.svelte')).toContain('catalog={referenceCatalog}');
  });
});
