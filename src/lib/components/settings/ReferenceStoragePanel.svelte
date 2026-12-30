<!-- ./src/lib/components/settings/ReferenceStoragePanel.svelte -->
<script lang="ts">
  /*
  Purpose: Settings > Data & updates > "Storage". Shows how much each reference database takes on disk and lets the
  person free the space: delete just the downloaded source file (the indexed database keeps working) or delete the
  whole database. Anything deleted here is remembered so automatic upkeep never downloads it again until asked.
  It also shows free disk space, the space still-missing databases will need (with a low-space warning), each database's
  file versus index footprint, and leftover partial downloads with a user-triggered cleanup.
  Inputs: the latest reference status, whether another operation is running, and a callback after a change.
  Outputs: calls the existing maintenance commands and the storage report/cleanup commands; never touches DNA
  profiles, genotypes, reports or exports. Cleanup is never silent and never runs on its own.
  Styling lives in styles/components/reference-storage-panel.css (static sheet for WebKitGTK).
  */
  import { deleteOfflineDatabase, purgeOfflineDownloads, removeOfflineDownload } from '../../api/tauri';
  import {
    cleanupConfirmMessage,
    cleanupDoneMessage,
    cleanupOfflinePartials,
    commandErrorMessage,
    databaseFootprint,
    formatStorageBytes,
    getOfflineStorageReport,
    lowSpaceMessage,
    summarizeStorage,
    type OfflineStorageReport,
  } from '../../api/offlineStorage';
  import type { OfflineAssetStatus, OfflineUpdateCheck } from '../../types/research';
  import { referenceInfoFor } from '../sidebar/referenceDatabaseInfo';
  import { referenceAssetKey } from '../../utils/referenceInventoryReducer';
  import { coalesced } from '../../utils/referenceRefresh';
  import { dialogStore } from '../../utils/dialogState.svelte';
  import '#lib/styles/components/reference-storage-panel.css';

  interface Props {
    status: OfflineUpdateCheck | null;
    busy?: boolean;
    /** Called after something was deleted, with the asset ids it covered. */
    onChanged: (assetIds: string[]) => void | Promise<void>;
  }

  let { status, busy = false, onChanged }: Props = $props();

  const DATABASES = [
    { id: 'gwas', label: 'GWAS Catalog', assets: ['gwas_catalog'] },
    { id: 'clinvar', label: 'ClinVar variants', assets: ['clinvar_variant_summary'] },
    { id: 'clinvar_submissions', label: 'ClinVar condition-level submissions', assets: ['clinvar_submission_summary'] },
    { id: 'clinpgx', label: 'PharmGKB drug-gene data', assets: ['pharmgkb_clinical_variants', 'pharmgkb_genes'] },
    { id: 'clingen', label: 'ClinGen gene validity', assets: ['clingen_gene_validity'] },
    { id: 'mane', label: 'MANE Select transcripts', assets: ['mane_select_summary'] },
    { id: 'dbsnp', label: 'dbSNP rsID map', assets: ['dbsnp_merged_json', 'dbsnp_withdrawn_json'] },
  ] as const;

  // Downloads that are not one of the databases above.
  const EXTRA_FILES = [
    {
      id: 'liftover_chain',
      label: 'Genome coordinate map',
      confirm: 'Delete the downloaded genome coordinate map? DNA files on an older assembly cannot be converted until you download it again. Your DNA profiles are not affected.',
    },
    {
      id: 'gnomad_index_manifest',
      label: 'gnomAD index downloads',
      confirm: 'Clear downloaded gnomAD tabix index files, release metadata, and cached frequency lookups? This does not delete local VCF files, DNA profiles, or genotype databases.',
    },
  ] as const;

  let working = $state<string | null>(null);
  let notice = $state<{ ok: boolean; text: string } | null>(null);

  const byId = $derived.by(() => {
    const map = new Map<string, OfflineAssetStatus>();
    for (const tier of status?.tiers ?? []) for (const asset of tier.assets) map.set(asset.asset_id, asset);
    return map;
  });

  const formatBytes = formatStorageBytes;

  // The storage report is read-only and local. It may be unavailable (older backend): then the extra figures just hide.
  let report = $state<OfflineStorageReport | null>(null);
  let cleaning = $state(false);

  const loadReport = coalesced(async () => {
    report = await getOfflineStorageReport();
  });

  // Load on open and again after a file appears, goes or is indexed, or an operation ends (busy goes false).
  // Keyed on those facts, not on the status object, which is rebuilt on every progress tick.
  const assetKey = $derived(referenceAssetKey(status));
  $effect(() => {
    void assetKey;
    void busy;
    void loadReport();
  });

  const summary = $derived(summarizeStorage(report));
  const lowSpace = $derived(lowSpaceMessage(summary));
  const partialBytes = $derived(report?.partial_total_bytes ?? 0);

  const rows = $derived(
    DATABASES.map((database) => {
      const assets = database.assets.map((id) => byId.get(id)).filter((asset): asset is OfflineAssetStatus => !!asset);
      const rowCount = assets.reduce((total, asset) => total + asset.row_count, 0);
      const fileBytes = assets.reduce((total, asset) => total + (asset.local_present ? asset.local_bytes : 0), 0);
      const footprint = databaseFootprint(report, database.assets, fileBytes);
      // The one plain sentence on what this database is comes from the shared copy, never written here.
      const what = referenceInfoFor(database.id)?.what ?? '';
      return { ...database, what, rowCount, fileBytes, footprint, hasFile: fileBytes > 0, hasData: rowCount > 0 };
    }),
  );

  const extraRows = $derived(
    EXTRA_FILES.map((file) => {
      const asset = byId.get(file.id);
      return { ...file, fileBytes: asset?.local_present ? asset.local_bytes : 0 };
    }),
  );

  function confirmDeleteExtra(row: (typeof extraRows)[number]) {
    dialogStore.confirm(
      row.confirm,
      async () => {
        working = row.id;
        notice = null;
        try {
          const result = await removeOfflineDownload(row.id);
          notice = { ok: true, text: `Freed ${formatBytes(result.bytes_freed)} from the ${row.label}.` };
          await onChanged([row.id]);
        } catch (error) {
          notice = { ok: false, text: `Could not delete the ${row.label}: ${String(error)}` };
        } finally {
          working = null;
        }
      },
      `Delete ${row.label}`,
    );
  }

  function confirmPurge() {
    dialogStore.confirm(
      'Remove all app-managed reference downloads and catalog databases, including the coordinate map and gnomAD index downloads? This keeps DNA profiles, genotype databases, reports, exports, local VCF files, and app settings. Files outside known app-managed locations are left alone.',
      async () => {
        working = 'purge';
        notice = null;
        try {
          const result = await purgeOfflineDownloads();
          notice = { ok: true, text: `Removed ${result.files_removed} reference file(s) and ${result.databases_removed} database(s); freed ${formatBytes(result.bytes_freed)}.` };
          await onChanged([
            ...DATABASES.flatMap((database): string[] => [...database.assets]),
            ...EXTRA_FILES.map((file) => file.id),
          ]);
        } catch (error) {
          notice = { ok: false, text: `Could not finish removing reference data; some items may already be gone. ${String(error)}` };
        } finally {
          working = null;
        }
      },
      'Purge reference downloads',
    );
  }

  function confirmCleanup() {
    dialogStore.confirm(
      cleanupConfirmMessage(partialBytes),
      async () => {
        cleaning = true;
        notice = null;
        try {
          const result = await cleanupOfflinePartials();
          notice = { ok: true, text: cleanupDoneMessage(result) };
          await loadReport();
          await onChanged([]);
        } catch (error) {
          // The backend refuses while a sync or import runs; its message says so in plain words.
          notice = { ok: false, text: commandErrorMessage(error) };
        } finally {
          cleaning = false;
        }
      },
      'Clean up partial downloads',
    );
  }

  function confirmDeleteFile(row: (typeof rows)[number]) {
    dialogStore.confirm(
      `Delete the downloaded ${row.label} file (${formatBytes(row.fileBytes)})? Its indexed data stays and keeps working. The app will not download it again unless you ask.`,
      async () => {
        working = row.id;
        notice = null;
        try {
          let freed = 0;
          for (const assetId of row.assets) freed += (await removeOfflineDownload(assetId)).bytes_freed;
          notice = { ok: true, text: `Freed ${formatBytes(freed)} from the ${row.label} download.` };
          await onChanged([...row.assets]);
        } catch (error) {
          notice = { ok: false, text: `Could not delete the ${row.label} download: ${String(error)}` };
        } finally {
          working = null;
        }
      },
      `Delete ${row.label} download`,
    );
  }

  function confirmDeleteDatabase(row: (typeof rows)[number]) {
    dialogStore.confirm(
      `Delete the ${row.label} database and its ${row.rowCount.toLocaleString()} indexed rows? Reports lose that source until you download it again. Your DNA profiles, genotypes and reports are not affected, and the app will not download it again unless you ask.`,
      async () => {
        working = row.id;
        notice = null;
        try {
          const result = await deleteOfflineDatabase(row.id);
          notice = { ok: true, text: `Deleted ${row.label} and freed ${formatBytes(result.bytes_freed)}.` };
          await onChanged([...row.assets]);
        } catch (error) {
          notice = { ok: false, text: `Could not delete ${row.label}: ${String(error)}` };
        } finally {
          working = null;
        }
      },
      `Delete ${row.label} database`,
    );
  }
</script>

<details class="ref-storage">
  <summary>Storage and removal</summary>
  <p class="ref-storage-note">
    Free disk space here. Deleting never touches your DNA profiles, genotypes, reports or exports, and nothing you delete is downloaded again until you ask.
  </p>
  {#if report}
    <div class="ref-storage-space">
      <p>
        <strong>Free space:</strong>
        {report.data_dir_free_bytes === null ? 'unknown' : formatBytes(report.data_dir_free_bytes)} on the app data drive{#if !report.download_dir_same_volume && report.download_dir_free_bytes !== null},
        {formatBytes(report.download_dir_free_bytes)} on the download folder's drive{/if}.
      </p>
      <p>
        <strong>Still missing:</strong>
        {#if report.required_for_missing_bytes > 0}about {formatBytes(report.required_for_missing_bytes)} of space is needed for what is not downloaded yet.{:else}nothing, so no extra space is needed.{/if}
        <span class="ref-storage-subtle">In use now: {formatBytes(report.installed_total_bytes)}.</span>
      </p>
      {#if lowSpace}
        <p class="ref-storage-warning" role="alert" data-low-space>{lowSpace}</p>
      {/if}
    </div>
    {#if partialBytes > 0}
      <div class="ref-storage-partials" data-partials>
        <span>Leftover partial downloads use {formatBytes(partialBytes)}. Partial files for a download in progress are never touched.</span>
        <button type="button" class="btn btn-secondary btn-xs" disabled={busy || cleaning || working !== null} onclick={confirmCleanup}>
          {cleaning ? 'Cleaning up…' : 'Clean up partial downloads'}
        </button>
      </div>
    {/if}
  {/if}
  <ul class="ref-storage-list">
    {#each rows as row (row.id)}
      <li class="ref-storage-row">
        <div class="ref-storage-copy">
          <strong>{row.label}</strong>
          {#if row.what}<span class="ref-storage-what">{row.what}</span>{/if}
          <span>
            {#if row.hasData}{row.rowCount.toLocaleString()} rows{:else}No indexed data{/if}
            {#if row.hasFile} · source file {formatBytes(row.fileBytes)}{/if}
            {#if report && row.footprint.indexBytes > 0} · index {formatBytes(row.footprint.indexBytes)}{/if}
            {#if report && row.footprint.partialBytes > 0} · partial {formatBytes(row.footprint.partialBytes)}{/if}
          </span>
        </div>
        <div class="ref-storage-actions">
          <button type="button" class="btn btn-secondary btn-xs" disabled={busy || working !== null || !row.hasFile} onclick={() => confirmDeleteFile(row)}>
            Delete file
          </button>
          <button type="button" class="btn btn-secondary btn-xs" disabled={busy || working !== null || !row.hasData} onclick={() => confirmDeleteDatabase(row)}>
            Delete database
          </button>
        </div>
      </li>
    {/each}
    {#each extraRows as row (row.id)}
      <li class="ref-storage-row">
        <div class="ref-storage-copy">
          <strong>{row.label}</strong>
          <span>{#if row.fileBytes > 0}file {formatBytes(row.fileBytes)}{:else}No downloaded file{/if}</span>
        </div>
        <div class="ref-storage-actions">
          <button
            type="button"
            class="btn btn-secondary btn-xs"
            disabled={busy || working !== null || (row.id === 'liftover_chain' && row.fileBytes === 0)}
            onclick={() => confirmDeleteExtra(row)}
          >
            Delete file
          </button>
        </div>
      </li>
    {/each}
  </ul>
  <div class="ref-storage-partials">
    <span>Start over: remove every reference download and database this app manages. DNA profiles stay.</span>
    <button type="button" class="btn btn-danger btn-xs" disabled={busy || working !== null} onclick={confirmPurge}>
      {working === 'purge' ? 'Removing…' : 'Purge all downloads'}
    </button>
  </div>
  {#if notice}
    <p class="ref-storage-notice" class:ref-storage-error={!notice.ok} role="status">{notice.text}</p>
  {/if}
</details>
