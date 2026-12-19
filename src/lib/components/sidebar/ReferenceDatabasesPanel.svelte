<!-- ./src/lib/components/sidebar/ReferenceDatabasesPanel.svelte -->
<script lang="ts">
  /*
  Purpose: The sidebar's home for the downloadable reference databases. A summary that fits in the first screen
  (the one catalog headline "N of 9 ready", what is happening, one bulk button) and a list of the database groups with
  their state, size, live progress and Download / Update / Delete / Try again actions. The groups carry a state chip
  only, never a counter. Every number here comes from the catalog model.
  Inputs: derived rows, the catalog model, the current activity, lock state, and handlers owned by Sidebar.
  The element carries id="reference-databases" so the activity strip and the report-page strip can scroll to it.
  Styling lives in styles/components/reference-databases.css (static sheet for WebKitGTK).
  */
  import ReferenceDatabaseRow from './ReferenceDatabaseRow.svelte';
  import { isBusyState, LOCK_REASON, type ActionLock, type DatabaseRowView, type RowAction } from './referenceDatabases';
  import type { CatalogModel } from '../../utils/referenceCatalogModel';
  import type { ReferenceActivity } from './referenceActivity';
  import '#lib/styles/components/reference-databases.css';

  interface Props {
    rows: DatabaseRowView[];
    /** The one catalog model: headline, activity phrase, missing and update counts. */
    catalog: CatalogModel;
    activity: ReferenceActivity;
    checking: boolean;
    lock: ActionLock | null;
    /** One plain line about automatic upkeep. */
    autoNote: string;
    /** A short message after a button press (for example, "A download is already running"). */
    notice: string;
    expanded: boolean;
    onToggle: () => void;
    onRowAction: (rowId: string, actionId: RowAction['id']) => void;
    onDownloadMissing: () => void;
    onUpdateAll: () => void;
    onCheck: () => void;
    onOpenSettings: () => void;
    /** The section element, so the activity strip can scroll to and focus it. */
    element?: HTMLElement | null;
  }

  let {
    rows,
    catalog,
    activity,
    checking,
    lock,
    autoNote,
    notice,
    expanded,
    onToggle,
    onRowAction,
    onDownloadMissing,
    onUpdateAll,
    onCheck,
    onOpenSettings,
    element = $bindable(null),
  }: Props = $props();

  const working = $derived(catalog.active || rows.some((row) => isBusyState(row.state)) || activity.active);
  const missingCount = $derived(catalog.counts.missing);
  const updateCount = $derived(catalog.counts.updates);
</script>

<section class="refdb-panel" id="reference-databases" aria-labelledby="refdb-title" tabindex="-1" bind:this={element}>
  <div class="refdb-heading">
    <span class="sidebar-group-label" id="refdb-title">Reference databases</span>
    <button type="button" class="btn btn-secondary btn-xs" onclick={onCheck} disabled={checking || working} aria-busy={checking}>
      {checking ? 'Checking…' : 'Check for updates'}
    </button>
  </div>

  <p class="refdb-headline" data-tone={catalog.tone}>{catalog.headline}</p>
  {#if catalog.activity}
    <p class="refdb-runline">{catalog.activity}</p>
  {/if}

  <div class="refdb-segments" aria-hidden="true">
    {#each rows as row (row.id)}
      <span class="refdb-segment" data-state={row.state} data-tone={row.tone} title={`${row.label}: ${row.chip}`}></span>
    {/each}
  </div>

  <p class="refdb-privacy">These are public files. Your DNA never leaves this computer.</p>

  {#if missingCount > 0 || updateCount > 0}
    <div class="refdb-bulk">
      {#if missingCount > 0}
        <button type="button" class="btn btn-primary btn-sm" onclick={onDownloadMissing} disabled={lock !== null || working}>
          {working && activity.kind === 'download' ? 'Downloading…' : `Download ${missingCount} missing`}
        </button>
      {/if}
      {#if updateCount > 0}
        <button type="button" class="btn btn-secondary btn-sm" onclick={onUpdateAll} disabled={lock !== null || working}>
          {working && activity.kind === 'update' ? 'Updating…' : `Update ${updateCount}`}
        </button>
      {/if}
    </div>
  {/if}

  {#if lock && !working}
    <p class="refdb-lock">{LOCK_REASON[lock]}</p>
  {/if}
  {#if notice}
    <p class="refdb-notice" role="status">{notice}</p>
  {/if}

  <button type="button" class="refdb-toggle" aria-expanded={expanded} aria-controls="refdb-list" onclick={onToggle}>
    <span class="refdb-toggle-caret" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
    {expanded ? 'Hide the list' : 'Show the list'}
  </button>

  {#if expanded}
    <ul class="refdb-list" id="refdb-list">
      {#each rows as row (row.id)}
        <ReferenceDatabaseRow {row} onAction={onRowAction} />
      {/each}
    </ul>
  {/if}

  <p class="refdb-auto">
    {autoNote}
    <button type="button" class="refdb-link" onclick={onOpenSettings}>Change in Settings</button>
  </p>
</section>
