<!-- ./src/lib/components/sidebar/ReferenceDatabasesPanel.svelte -->
<script lang="ts">
  /*
  Purpose: The sidebar's ONE "Reference data" card. Collapsed it shows a plain status line ("All set", "4 of 9 ready",
  "Downloading…"), one calm sentence and a single primary action when something is missing or newer. A "Details"
  accordion, closed by default, holds the per-database rows (state, size, live progress, Download / Update / Delete /
  Try again) and, through `children`, the update checks for the app, marker packs, databases and genome map. The parent
  opens it by itself only while a download or update runs in the foreground; a standing failure shows in the status line and as a dot on the toggle instead.
  Every number here comes from the catalog model; the wording comes from `referenceDataCard.ts`.
  Inputs: derived rows, the catalog model, the current activity, lock state, and handlers owned by Sidebar.
  The element carries id="reference-databases" so the report-page strip can scroll to it.
  Styling lives in styles/components/reference-databases.css (static sheet for WebKitGTK).
  */
  import type { Snippet } from 'svelte';
  import ReferenceDatabaseRow from './ReferenceDatabaseRow.svelte';
  import { isBusyState, LOCK_REASON, type ActionLock, type DatabaseRowView, type RowAction } from './referenceDatabases';
  import { referenceDataCardStatus } from './referenceDataCard';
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
    /** A database failed or needs another try. */
    attention?: boolean;
    /** The last update check did not finish. */
    checkIssue?: boolean;
    onToggle: () => void;
    onRowAction: (rowId: string, actionId: RowAction['id']) => void;
    onDownloadMissing: () => void;
    onUpdateAll: () => void;
    onOpenSettings: () => void;
    /** The section element, so the report-page strip can scroll to and focus it. */
    element?: HTMLElement | null;
    /** The update checks (app, marker packs, databases, genome map), shown inside Details. */
    children?: Snippet;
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
    attention = false,
    checkIssue = false,
    onToggle,
    onRowAction,
    onDownloadMissing,
    onUpdateAll,
    onOpenSettings,
    element = $bindable(null),
    children,
  }: Props = $props();

  const working = $derived(catalog.active || rows.some((row) => isBusyState(row.state)) || activity.active);
  const status = $derived(referenceDataCardStatus({ catalog, activity, checking, attention, checkIssue }));
  const updateCount = $derived(catalog.counts.updates);
  /** Updates also wait inside Details when the primary action is "Download missing". */
  const showUpdateInDetails = $derived(updateCount > 0 && status.action?.kind !== 'update' && !working);

  function runPrimary(): void {
    if (status.action?.kind === 'download') onDownloadMissing();
    else if (status.action?.kind === 'update') onUpdateAll();
  }
</script>

<section class="refdb-panel" id="reference-databases" aria-labelledby="refdb-title" tabindex="-1" bind:this={element}>
  <span class="sidebar-group-label" id="refdb-title">Reference data</span>

  <div class="refdb-status" data-tone={status.tone}>
    <p class="refdb-headline" role="status" aria-live="polite">{status.title}</p>
    <p class="refdb-sub">{status.sub}</p>
  </div>

  <div class="refdb-segments" aria-hidden="true">
    {#each rows as row (row.id)}
      <span class="refdb-segment" data-state={row.state} data-tone={row.tone} title={`${row.label}: ${row.chip}`}></span>
    {/each}
  </div>

  {#if status.action}
    <button type="button" class="btn btn-primary refdb-primary" onclick={runPrimary} disabled={lock !== null || working}>
      {status.action.label}
    </button>
  {/if}

  {#if lock && !working}
    <p class="refdb-lock">{LOCK_REASON[lock]}</p>
  {/if}
  {#if notice}
    <p class="refdb-notice" role="status">{notice}</p>
  {/if}

  <p class="refdb-privacy">These are public files. Your DNA never leaves this computer.</p>

  <button type="button" class="refdb-toggle" aria-expanded={expanded} aria-controls="refdb-details" onclick={onToggle}>
    <span class="refdb-toggle-caret" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
    <span>Details</span>
    {#if attention && !expanded}
      <span class="refdb-toggle-dot" aria-hidden="true"></span>
      <span class="visually-hidden">Something needs attention</span>
    {/if}
  </button>

  <!-- Always rendered (hidden while closed) so the update checks inside keep running and keep reporting a failed
       check to the card's status line; only the per-database rows are skipped while it is closed. -->
  <div class="refdb-details" id="refdb-details" hidden={!expanded}>
    {#if expanded}
      <span class="refdb-sublabel">Databases</span>
      <ul class="refdb-list" id="refdb-list">
        {#each rows as row (row.id)}
          <ReferenceDatabaseRow {row} onAction={onRowAction} />
        {/each}
      </ul>

      {#if showUpdateInDetails}
        <button type="button" class="btn btn-secondary refdb-secondary" onclick={onUpdateAll} disabled={lock !== null}>
          {updateCount === 1 ? 'Update 1 database' : `Update ${updateCount} databases`}
        </button>
      {/if}
    {/if}

    {#if children}
      <div class="refdb-updates">
        <span class="refdb-sublabel">Updates</span>
        {@render children()}
      </div>
    {/if}

    {#if expanded}
      <p class="refdb-auto">
        {autoNote}
        <button type="button" class="refdb-link" onclick={onOpenSettings}>Change in Settings</button>
      </p>
    {/if}
  </div>
</section>
