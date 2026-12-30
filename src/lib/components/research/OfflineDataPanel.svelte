<!-- ./src/lib/components/research/OfflineDataPanel.svelte -->
<script lang="ts">
  /*
  Purpose: A pointer from Research to the one Databases panel, where reference files are downloaded, updated and
  removed. It keeps the one action that belongs to the selected profile (rebuild its locus index). It never checks
  publishers or counts files itself.
  */
  import { buildOfflineTier2 } from "../../api/tauri";
  import Tooltip from "../common/Tooltip.svelte";

  interface Props {
    selectedSample: { id: number; name: string } | null;
    disabled?: boolean;
    onLog?: (msg: string) => void;
    onShowDatabases?: () => void;
  }

  let { selectedSample = null, disabled = false, onLog, onShowDatabases }: Props = $props();

  let rebuilding = $state(false);
  let rebuildError = $state('');

  async function rebuildLocusIndex() {
    if (!selectedSample || rebuilding) return;
    rebuilding = true;
    rebuildError = '';
    try {
      const result = await buildOfflineTier2(selectedSample.id);
      for (const message of [...result.messages, ...result.errors]) onLog?.(message);
      if (result.errors.length > 0) {
        rebuildError = `The locus index could not be rebuilt: ${result.errors.join(' ')}`;
      }
    } catch (e: unknown) {
      const reason = e instanceof Error ? e.message : String(e);
      onLog?.(`Locus index build failed: ${reason}`);
      rebuildError = `The locus index could not be rebuilt. The previous index remains available. ${reason}`;
    } finally {
      rebuilding = false;
    }
  }
</script>

<section class="offline-data-panel scope-subcard scope-subcard--full">
  <h3 class="subcard-title">Offline reference data</h3>
  <p class="offline-help">
    Download, update and remove reference databases on the Databases page. Storage and removal are in Settings, under
    Data &amp; updates.
  </p>

  <div class="offline-actions">
    {#if onShowDatabases}
      <button type="button" class="btn btn-primary btn-sm" onclick={onShowDatabases}>Open Databases</button>
    {/if}
    <Tooltip interactiveChildren interactiveClickBehavior="dismiss" label="Rebuild locus index" description="Rebuilds the local variant-locus index from the imported genome only.">
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        disabled={disabled || rebuilding || !selectedSample}
        onclick={rebuildLocusIndex}
      >
        {rebuilding ? "Rebuilding…" : "Rebuild locus index"}
      </button>
    </Tooltip>
  </div>

  {#if rebuildError}
    <p class="offline-operation-error" role="alert">{rebuildError}</p>
  {/if}

  <p class="clinpgx-guidance">
    The ClinPGx API is still under development. Its API schema version is not a data release number. CPIC publishes its database/API releases separately. Structured data may omit guideline-specific caveats, so for medication decisions consult the full
    <a href="https://api.clinpgx.org/" target="_blank" rel="noreferrer">ClinPGx API notes</a> and the relevant
    <a href="https://www.clinpgx.org/page/cpicResources" target="_blank" rel="noreferrer">CPIC guideline</a>. See the
    <a href="https://github.com/cpicpgx/cpic-data/releases" target="_blank" rel="noreferrer">CPIC database/API release history</a>.
  </p>
</section>

<style>
  .offline-data-panel {
    margin-top: 1rem;
  }
  .offline-help,
  .clinpgx-guidance {
    margin: 0.5rem 0 0.75rem;
    color: var(--text-muted);
    font-size: var(--ds-fs-small);
    line-height: 1.45;
  }
  .offline-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .offline-operation-error {
    margin-top: 0.65rem;
    padding: 0.55rem 0.7rem;
    border: 1px solid var(--status-danger-border);
    border-radius: 8px;
    background: var(--status-danger-bg);
    color: var(--status-danger-text);
    font-size: var(--ds-fs-small);
    overflow-wrap: anywhere;
  }
  .clinpgx-guidance a {
    color: var(--status-info-text);
    text-decoration: underline;
    text-underline-offset: 0.12em;
  }
</style>
