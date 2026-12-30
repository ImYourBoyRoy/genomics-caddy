<!-- ./src/lib/components/sidebar/DataStatusCard.svelte -->
<script lang="ts">
  /*
  Purpose: The update checks inside the sidebar's "Reference data" card (Details): one answer to "is everything up to
  date?" for the app, the marker packs, the reference databases and the genome map, with a single "Check now" button
  and, for anything that needs action, a plain reason and a button that goes straight to where it is handled.
  It has no surface of its own; the card around it is the one box. It reports through `needsRetry` when a check
  failed, so the card can open its Details by itself.
  Inputs: the databases/assembly state owned by Sidebar, plus callbacks for the checks. The app and pack state come from
  the shared stores so Settings and this card never disagree.
  Styling lives in styles/components/data-status-card.css (static sheet for WebKitGTK).
  */
  import { appUpdateState } from '../../utils/appUpdateState';
  import { buildDataStatus, type DataStatusId, type DataStatusRow } from '../../utils/dataStatusSummary';
  import { packUpdateStore } from '../../utils/packUpdateState.svelte';
  import type { OfflineUpdateCheck } from '../../types/research';
  import type { ClassifiedUpdateError } from '../../utils/updateErrors';
  import '#lib/styles/components/data-status-card.css';

  interface Props {
    databaseStatus: OfflineUpdateCheck | null;
    databasesChecking: boolean;
    databaseError: ClassifiedUpdateError | null;
    /** Missing among the nine catalogs (the catalog model's count). */
    missingCount: number;
    /** Downloaded files still waiting to be indexed. */
    needsIndexCount?: number;
    /** The catalog model's headline, "4 of 9 databases ready". */
    catalogHeadline?: string;
    assemblyKnown: boolean;
    assemblyPresent: boolean;
    assemblyUpdateAvailable: boolean;
    assemblyDownloading: boolean;
    /** Re-check the reference databases (and the genome map). */
    onCheckDatabases: () => void | Promise<unknown>;
    onOpenSettings: (section: 'general' | 'data' | 'packs') => void;
    /** True only in the 'Update automatically' mode. Manual and 'Tell me' never download by themselves, so this stays false. */
    autoMaintain?: boolean;
    /** True while any check failed and offers a retry (a missing database or an available update is not a failure). */
    needsRetry?: boolean;
  }

  let {
    databaseStatus,
    databasesChecking,
    databaseError,
    missingCount,
    needsIndexCount = 0,
    catalogHeadline,
    assemblyKnown,
    assemblyPresent,
    assemblyUpdateAvailable,
    assemblyDownloading,
    onCheckDatabases,
    onOpenSettings,
    autoMaintain = false,
    needsRetry = $bindable(false),
  }: Props = $props();

  const summary = $derived(
    buildDataStatus({
      app: {
        isDesktop: $appUpdateState.isDesktop,
        status: $appUpdateState.status,
        currentVersion: $appUpdateState.currentVersion,
        availableVersion: $appUpdateState.availableVersion,
        error: $appUpdateState.error,
      },
      packs: {
        checking: packUpdateStore.checking,
        check: packUpdateStore.check,
        error: packUpdateStore.error,
        matchesApp: packUpdateStore.installed ? packUpdateStore.installed.bundle.status === 'matches_app' : null,
        editedCount: (packUpdateStore.installed?.packs ?? []).filter((pack) => pack.status === 'edited').length,
      },
      databases: { checking: databasesChecking, status: databaseStatus, error: databaseError, missingCount, needsIndexCount, catalogHeadline, autoMaintain },
      assembly: { known: assemblyKnown, present: assemblyPresent, updateAvailable: assemblyUpdateAvailable, downloading: assemblyDownloading },
    }),
  );

  const anyChecking = $derived(summary.rows.some((row) => row.tone === 'checking'));
  const failed = $derived(summary.rows.some((row) => row.tone === 'attention' && row.action === 'retry'));
  $effect(() => {
    needsRetry = failed;
  });
  let expanded = $state<DataStatusId | null>(null);

  function checkAll() {
    $appUpdateState.checkNow?.();
    void packUpdateStore.run();
    void onCheckDatabases();
  }

  function retry(row: DataStatusRow) {
    if (row.id === 'app') $appUpdateState.checkNow?.();
    else if (row.id === 'packs') void packUpdateStore.run();
    else void onCheckDatabases();
  }

  function act(row: DataStatusRow) {
    if (row.action === 'install_app') $appUpdateState.installAvailable?.();
    else if (row.action === 'open_settings') onOpenSettings(row.id === 'packs' ? 'packs' : row.id === 'app' ? 'general' : 'data');
    else if (row.action === 'retry') retry(row);
  }

  const ACTION_LABELS: Record<NonNullable<DataStatusRow['action']>, string> = {
    install_app: 'Update now',
    open_settings: 'Open in Settings',
    retry: 'Try again',
  };
</script>

<section class="data-status-card" aria-label="Updates and data">
  <div class="data-status-heading">
    <p class="data-status-headline" data-tone={summary.tone} role="status" aria-live="polite">{summary.headline}</p>
    <button type="button" class="btn btn-secondary btn-sm" onclick={checkAll} disabled={anyChecking} aria-busy={anyChecking}>
      {anyChecking ? 'Checking…' : 'Check now'}
    </button>
  </div>

  <ul class="data-status-rows">
    {#each summary.rows as row (row.id)}
      <li class="data-status-row" data-tone={row.tone}>
        <div class="data-status-line">
          <span class="data-status-dot" aria-hidden="true"></span>
          <span class="data-status-label">{row.label}</span>
          <span class="data-status-state">{row.headline}</span>
        </div>
        {#if row.detail}
          <p class="data-status-detail">{row.detail}</p>
        {/if}
        {#if row.action}
          <button type="button" class="data-status-action" onclick={() => act(row)}>{ACTION_LABELS[row.action]}</button>
        {/if}
        {#if row.id === 'app' && $appUpdateState.error}
          <button
            type="button"
            class="data-status-more"
            aria-expanded={expanded === 'app'}
            onclick={() => (expanded = expanded === 'app' ? null : 'app')}
          >Details</button>
          {#if expanded === 'app'}<p class="data-status-technical">{$appUpdateState.error.detail}</p>{/if}
        {:else if row.id === 'packs' && packUpdateStore.error}
          <button
            type="button"
            class="data-status-more"
            aria-expanded={expanded === 'packs'}
            onclick={() => (expanded = expanded === 'packs' ? null : 'packs')}
          >Details</button>
          {#if expanded === 'packs'}<p class="data-status-technical">{packUpdateStore.error.detail}</p>{/if}
        {:else if row.id === 'databases' && databaseError}
          <button
            type="button"
            class="data-status-more"
            aria-expanded={expanded === 'databases'}
            onclick={() => (expanded = expanded === 'databases' ? null : 'databases')}
          >Details</button>
          {#if expanded === 'databases'}<p class="data-status-technical">{databaseError.detail}</p>{/if}
        {/if}
      </li>
    {/each}
  </ul>
</section>
