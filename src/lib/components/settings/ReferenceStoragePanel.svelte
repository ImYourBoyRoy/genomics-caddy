<!-- ./src/lib/components/settings/ReferenceStoragePanel.svelte -->
<script lang="ts">
  /*
  Purpose: Settings > Data & updates > "Storage". Shows how much each reference database takes on disk and lets the
  person free the space: delete just the downloaded source file (the indexed database keeps working) or delete the
  whole database. Anything deleted here is remembered so automatic upkeep never downloads it again until asked.
  Inputs: the latest reference status, whether another operation is running, and a callback after a change.
  Outputs: calls the existing maintenance commands; never touches DNA profiles, genotypes, reports or exports.
  Styling lives in styles/components/reference-storage-panel.css (static sheet for WebKitGTK).
  */
  import { deleteOfflineDatabase, removeOfflineDownload } from '../../api/tauri';
  import type { OfflineAssetStatus, OfflineUpdateCheck } from '../../types/research';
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

  let working = $state<string | null>(null);
  let notice = $state<{ ok: boolean; text: string } | null>(null);

  const byId = $derived.by(() => {
    const map = new Map<string, OfflineAssetStatus>();
    for (const tier of status?.tiers ?? []) for (const asset of tier.assets) map.set(asset.asset_id, asset);
    return map;
  });

  function formatBytes(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }

  const rows = $derived(
    DATABASES.map((database) => {
      const assets = database.assets.map((id) => byId.get(id)).filter((asset): asset is OfflineAssetStatus => !!asset);
      const rowCount = assets.reduce((total, asset) => total + asset.row_count, 0);
      const fileBytes = assets.reduce((total, asset) => total + (asset.local_present ? asset.local_bytes : 0), 0);
      return { ...database, rowCount, fileBytes, hasFile: fileBytes > 0, hasData: rowCount > 0 };
    }),
  );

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
  <ul class="ref-storage-list">
    {#each rows as row (row.id)}
      <li class="ref-storage-row">
        <div class="ref-storage-copy">
          <strong>{row.label}</strong>
          <span>
            {#if row.hasData}{row.rowCount.toLocaleString()} rows{:else}No indexed data{/if}
            {#if row.hasFile} · source file {formatBytes(row.fileBytes)}{/if}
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
  </ul>
  {#if notice}
    <p class="ref-storage-notice" class:ref-storage-error={!notice.ok} role="status">{notice.text}</p>
  {/if}
</details>
