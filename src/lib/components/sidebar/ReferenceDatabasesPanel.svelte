<!-- ./src/lib/components/sidebar/ReferenceDatabasesPanel.svelte -->
<script lang="ts">
  /*
  Purpose: The sidebar's ONE "Reference data" card: a plain status line ("All set", "4 of 9 databases ready",
  "Downloading…"), one calm sentence, a single primary action when something is missing or newer, and a way into the
  Databases page, which holds every per-database row and action. The checks for the app, marker packs, databases and
  genome map (the `children` snippet) fold under "Update checks", closed by default, with a dot when one needs attention.
  Every number here comes from the catalog model; the wording comes from `referenceDataCard.ts`.
  Inputs: the catalog model, the current activity, lock state, and handlers owned by Sidebar.
  Styling lives in styles/components/reference-databases.css (static sheet for WebKitGTK).
  */
  import type { Snippet } from 'svelte';
  import { LOCK_REASON, type ActionLock } from './referenceDatabases';
  import { referenceDataCardStatus } from './referenceDataCard';
  import type { CatalogModel } from '../../utils/referenceCatalogModel';
  import type { ReferenceActivity } from './referenceActivity';
  import '#lib/styles/components/reference-databases.css';

  interface Props {
    /** The one catalog model: headline, activity phrase, missing and update counts. */
    catalog: CatalogModel;
    activity: ReferenceActivity;
    checking: boolean;
    lock: ActionLock | null;
    /** A short message after a button press (for example, "A download is already running"). */
    notice: string;
    /** A database failed or needs another try. */
    attention?: boolean;
    /** The last update check did not finish. */
    checkIssue?: boolean;
    onDownloadMissing: () => void;
    /** Index files that are already downloaded. */
    onIndexDownloaded: () => void;
    onUpdateAll: () => void;
    /** Open the Databases page. */
    onOpen: () => void;
    /** The update checks (app, marker packs, databases, genome map). */
    children?: Snippet;
  }

  let {
    catalog,
    activity,
    checking,
    lock,
    notice,
    attention = false,
    checkIssue = false,
    onDownloadMissing,
    onIndexDownloaded,
    onUpdateAll,
    onOpen,
    children,
  }: Props = $props();

  let checksOpen = $state(false);
  const working = $derived(catalog.active || activity.active);
  const status = $derived(referenceDataCardStatus({ catalog, activity, checking, attention, checkIssue }));

  function runPrimary(): void {
    if (status.action?.kind === 'download') onDownloadMissing();
    else if (status.action?.kind === 'index') onIndexDownloaded();
    else if (status.action?.kind === 'update') onUpdateAll();
  }
</script>

<section class="refdb-panel" id="reference-databases" aria-labelledby="refdb-title">
  <span class="sidebar-group-label" id="refdb-title">Reference data</span>

  <div class="refdb-status" data-tone={status.tone}>
    <p class="refdb-headline" role="status" aria-live="polite">{status.title}</p>
    <p class="refdb-sub">{status.sub}</p>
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

  <button type="button" class="refdb-link" onclick={onOpen}>See all databases</button>

  {#if children}
    <button type="button" class="refdb-toggle" aria-expanded={checksOpen} aria-controls="refdb-details" onclick={() => (checksOpen = !checksOpen)}>
      <span class="refdb-toggle-caret" aria-hidden="true">{checksOpen ? '▾' : '▸'}</span>
      <span>Update checks</span>
      {#if checkIssue && !checksOpen}
        <span class="refdb-toggle-dot" aria-hidden="true"></span>
        <span class="visually-hidden">Something needs attention</span>
      {/if}
    </button>
    <!-- Always rendered (hidden while closed) so the checks inside keep running and keep reporting a failed check. -->
    <div class="refdb-details" id="refdb-details" hidden={!checksOpen}>
      {@render children()}
    </div>
  {/if}
</section>
