<!-- ./src/lib/components/sidebar/ReferenceDatabaseRow.svelte -->
<script lang="ts">
  /*
  Purpose: One reference database in the sidebar: plain name (technical name as support), one sentence on what it adds
  to the report, a state chip, size and source lines, live progress that never looks frozen, an inline plain error
  with Details, and the actions allowed right now.
  Inputs: a derived row view and one callback. All wording is derived in referenceDatabases.ts and unit-tested.
  Styling lives in styles/components/reference-databases.css (static sheet for WebKitGTK).
  */
  import ProgressTrack from './ProgressTrack.svelte';
  import type { DatabaseRowView, RowAction } from './referenceDatabases';
  import '#lib/styles/components/reference-databases.css';

  interface Props {
    row: DatabaseRowView;
    onAction: (rowId: string, actionId: RowAction['id']) => void;
  }

  let { row, onAction }: Props = $props();

  const progress = $derived(row.progress);
  const trackVariant = $derived(
    progress?.stage === 'indexing' ? 'indexing' : progress?.stage === 'download' && progress.percent != null ? 'download' : 'preparing',
  );
  const trackPercent = $derived(progress?.stage === 'queued' ? 0 : (progress?.percent ?? -1));
  const progressLabel = $derived(
    `${row.label} ${progress?.stage === 'indexing' ? 'indexing' : progress?.stage === 'removing' ? 'removal' : progress?.stage === 'retrying' ? 'reconnecting' : 'download'} progress`,
  );
  const mainActions = $derived(row.actions.filter((action) => action.id !== 'delete'));
  const deleteAction = $derived(row.actions.find((action) => action.id === 'delete') ?? null);
</script>

<li class="refdb-row" id={`refdb-${row.id}`} data-state={row.state} data-tone={row.tone} aria-busy={row.tone === 'busy'}>
  <div class="refdb-head">
    <div class="refdb-title">
      <strong class="refdb-name">{row.label}</strong>
      <span class="refdb-tech">{row.technical}</span>
    </div>
    <span class="refdb-chip" data-tone={row.tone}>
      <span class="refdb-chip-dot" aria-hidden="true"></span>{row.chip}
    </span>
  </div>

  <p class="refdb-plain">{row.plain}</p>

  {#if row.sizeText}
    <p class="refdb-meta">{row.sizeText}</p>
  {/if}
  {#if row.metaText}
    <p class="refdb-meta refdb-meta-quiet">{row.metaText}</p>
  {/if}
  {#if row.note && !progress}
    <p class="refdb-note">{row.note}</p>
  {/if}
  {#if row.checkingNote}
    <p class="refdb-meta refdb-meta-quiet">{row.checkingNote}</p>
  {/if}

  {#if progress}
    <div class="refdb-progress" data-stage={progress.stage} role="group" aria-label={progressLabel}>
      {#if progress.fileLabel}
        <span class="refdb-progress-file">{progress.fileLabel}</span>
      {/if}
      {#if progress.stage !== 'queued'}
        <ProgressTrack percent={trackPercent} variant={trackVariant} label={progressLabel} />
      {/if}
      <div class="refdb-progress-line">
        <span>{progress.primary}</span>
        {#if progress.percent != null}
          <span class="refdb-percent" aria-hidden="true">{progress.percent}%</span>
        {/if}
      </div>
      {#if progress.secondary}
        <div class="refdb-progress-sub">{progress.secondary}</div>
      {/if}
      {#if progress.extra}
        <div class="refdb-progress-sub">{progress.extra}</div>
      {/if}
    </div>
  {/if}

  {#if row.error && !progress}
    <div class="refdb-error" role="alert">
      <p>{row.error.message}</p>
      {#if row.error.detail}
        <details class="refdb-error-details">
          <summary>Details</summary>
          <pre>{row.error.detail}</pre>
        </details>
      {/if}
    </div>
  {/if}

  {#if row.actions.length > 0}
    <div class="refdb-actions">
      {#each mainActions as action (action.id)}
        <button
          type="button"
          class="btn btn-xs"
          class:btn-primary={action.emphasis === 'primary'}
          class:btn-secondary={action.emphasis !== 'primary'}
          disabled={!action.enabled}
          title={action.disabledReason ?? action.hint ?? undefined}
          aria-label={`${action.label} ${row.label}`}
          onclick={() => onAction(row.id, action.id)}
        >{action.label}</button>
      {/each}
      {#if deleteAction}
        <button
          type="button"
          class="refdb-delete"
          disabled={!deleteAction.enabled}
          title={deleteAction.disabledReason ?? 'Remove the downloaded file and search index from this computer'}
          aria-label={`Delete ${row.label}`}
          onclick={() => onAction(row.id, 'delete')}
        >Delete…</button>
      {/if}
    </div>
  {/if}
</li>
