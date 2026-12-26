<!-- ./src/lib/components/sidebar/ReferenceDatabasesPanel.svelte -->
<script lang="ts">
  /*
  Purpose: The sidebar's short summary of the reference databases: how many are ready, "2 of 6 done" while a run is
  going, the one button that matters now (download, try again or update), and a way into the Databases page, which
  holds the full list and every per-database action.
  Inputs: derived rows and summary, the current activity, the shared next step, and two callbacks.
  Styling lives in styles/components/reference-databases.css (static sheet for WebKitGTK).
  */
  import type { DatabaseRowView, DatabaseSummary } from './referenceDatabases';
  import { isTransferring, type ReferenceActivity } from './referenceActivity';
  import type { DatabasesGuide, GuideActionId } from '../databases/databasesGuide';
  import '#lib/styles/components/reference-databases.css';

  interface Props {
    rows: DatabaseRowView[];
    summary: DatabaseSummary;
    activity: ReferenceActivity;
    /** The same next step the Databases page shows. */
    guide: DatabasesGuide;
    onGuideAction: (id: GuideActionId) => void;
    onOpen: () => void;
  }

  let { rows, summary, activity, guide, onGuideAction, onOpen }: Props = $props();

  const runLine = $derived(
    isTransferring(activity) && activity.total > 0 ? `${activity.done} of ${activity.total} done` : '',
  );
</script>

<section class="refdb-panel" id="reference-databases" aria-labelledby="refdb-title">
  <div class="refdb-heading">
    <span class="sidebar-group-label" id="refdb-title">Reference databases</span>
    <button type="button" class="refdb-link" onclick={onOpen}>Open</button>
  </div>

  <p class="refdb-headline" data-tone={summary.tone}>{summary.headline}</p>

  <div class="refdb-segments" aria-hidden="true">
    {#each rows as row (row.id)}
      <span class="refdb-segment" data-state={row.state} data-tone={row.tone} title={`${row.label}: ${row.chip}`}></span>
    {/each}
  </div>

  {#if runLine}
    <p class="refdb-runline">{runLine}</p>
  {/if}

  {#if guide.action && guide.kind !== 'ready'}
    {@const action = guide.action}
    <div class="refdb-bulk">
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        disabled={!action.enabled}
        title={action.disabledReason ?? undefined}
        onclick={() => onGuideAction(action.id)}
      >{action.label}</button>
    </div>
    {#if !action.enabled && action.disabledReason}
      <p class="refdb-lock">{action.disabledReason}</p>
    {/if}
  {/if}
</section>
