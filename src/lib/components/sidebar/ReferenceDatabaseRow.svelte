<!-- ./src/lib/components/sidebar/ReferenceDatabaseRow.svelte -->
<script lang="ts">
  /*
  Purpose: One reference database in the sidebar. The first line is the plain name (technical name as support) and a
  state chip; under it one plain sentence about the state with the next step, live progress that never looks frozen,
  an inline plain error with Details, and the actions allowed right now. One "About" disclosure (closed by default)
  holds what it is, what it adds to the report, what is lost without it, and the quiet facts (records, size, last
  updated, version, source), so the list is not a wall of text.
  Inputs: a derived row view and one callback. State wording is derived in referenceDatabases.ts and the about copy
  comes from referenceDatabaseInfo.ts (single source); both are unit-tested.
  Styling lives in styles/components/reference-databases.css (static sheet for WebKitGTK).
  */
  import ProgressTrack from './ProgressTrack.svelte';
  import { sourceHost, type DatabaseRowView, type RowAction } from './referenceDatabases';
  import { INFO_SENTENCE_LABELS } from './referenceDatabaseInfo';
  import '#lib/styles/components/reference-databases.css';
  import '#lib/styles/components/reference-database-about.css';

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
  const aboutCopy = $derived(
    (['what', 'adds', 'without'] as const)
      .map((key) => ({ key, label: INFO_SENTENCE_LABELS[key], text: row.info[key] }))
      .filter((item) => item.text !== ''),
  );
  const facts = $derived(row.info.sourceName ? [...row.facts, { label: 'Source', value: row.info.sourceName }] : row.facts);
  const sourceAddressHost = $derived(sourceHost(row.sourceUrl));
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

  <details class="refdb-about">
    <summary class="refdb-about-summary" aria-label={`About ${row.label}`}>About</summary>
    <div class="refdb-about-body">
      <dl class="refdb-about-copy">
        {#each aboutCopy as item (item.key)}
          <div>
            <dt>{item.label}</dt>
            <dd>{item.text}</dd>
          </div>
        {/each}
      </dl>
      {#if facts.length > 0}
        <dl class="refdb-facts">
          {#each facts as fact (fact.label)}
            <div>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          {/each}
        </dl>
      {/if}
      {#if row.sourceUrl}
        <details class="refdb-source">
          <summary>Source address{sourceAddressHost ? ` (${sourceAddressHost})` : ''}</summary>
          <p>{row.sourceUrl}</p>
        </details>
      {/if}
    </div>
  </details>
</li>
