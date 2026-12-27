<!-- ./src/lib/components/common/EmptyState.svelte -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { AppPaths } from '../../types/genomics';
  import type { ReferenceActivity } from '../sidebar/referenceActivity';
  import { storageLine, type StorageSummary } from '../../utils/referenceProgressText';
  import ProgressTrack from '../sidebar/ProgressTrack.svelte';
  import { databasesGuide, type DatabasesView, type GuideActionId } from '../databases/databasesGuide';
  import { SETUP_STATE_LABEL, setupSteps, type SetupStepId } from './setupSteps';
  import '#lib/styles/components/empty-state.css';

  /*
  Purpose: The setup guide shown until the first DNA profile exists.
  Responsibilities:
  - Walk through three steps, one open at a time, each with one main button: coordinate map, databases, DNA file.
  - Show database progress in place, and let people go on while it runs.
  - Host the import form (a snippet from the page) so nobody has to hunt for it.
  Inputs: coordinate-map state, the published databases view and activity, callbacks, and the import form.
  */

  interface Props {
    appPaths: AppPaths | null;
    databases: DatabasesView | null;
    activity: ReferenceActivity;
    /** Free space and what the missing files need; null when it is not known. */
    storageSummary?: StorageSummary | null;
    isChainDownloaded?: boolean;
    isDownloadingChain?: boolean;
    runtimeAvailable?: boolean;
    importForm: Snippet;
    /** The person chose to go on without waiting for the databases. */
    movedOn?: boolean;
    onGuideAction: (id: GuideActionId) => void;
    onOpenDatabases: () => void;
    onDownloadChain: () => void;
    onOpenHelp: () => void;
  }

  let {
    appPaths,
    databases,
    activity,
    storageSummary = null,
    isChainDownloaded = false,
    isDownloadingChain = false,
    runtimeAvailable = true,
    importForm,
    movedOn = $bindable(false),
    onGuideAction,
    onOpenDatabases,
    onDownloadChain,
    onOpenHelp,
  }: Props = $props();

  const guide = $derived(databasesGuide(databases, activity));
  const storage = $derived(storageLine(storageSummary));
  const states = $derived(setupSteps({
    mapReady: isChainDownloaded,
    databasesReady: guide.kind === 'ready' || guide.kind === 'update',
    databasesRunning: activity.active,
    movedOn,
  }));
  const trackVariant = $derived(activity.percent == null ? 'preparing' : activity.kind === 'indexing' ? 'indexing' : 'download');

  const STEPS: readonly { id: SetupStepId; title: string }[] = [
    { id: 'map', title: 'Install the coordinate map' },
    { id: 'databases', title: 'Get the research databases' },
    { id: 'import', title: 'Add your DNA file' },
  ];
</script>

<div class="setup-guide">
  <header class="setup-head">
    <h1 class="ds-title">Set up Genomics Caddy</h1>
    <p>Three steps, one at a time. Your DNA stays on this computer.</p>
  </header>

  {#if !runtimeAvailable}
    <p class="setup-note" role="note">
      This is a browser preview. Local DNA import, catalogs, and saved profiles are available in the desktop app.
    </p>
  {/if}

  <ol class="setup-steps">
    {#each STEPS as step, index (step.id)}
      {@const state = states[step.id]}
      <li class="setup-step" data-step={step.id} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
        <span class="setup-number" aria-hidden="true">{state === 'done' ? '✓' : index + 1}</span>
        <div class="setup-body">
          <div class="setup-title">
            <h2>{step.title}</h2>
            <span class="setup-state">{SETUP_STATE_LABEL[state]}</span>
          </div>

          {#if step.id === 'map' && state === 'current'}
            <p>This small file lines up the positions in your DNA file with the research databases. It is required, and it does not change your DNA calls.</p>
            <div class="setup-actions">
              <button type="button" class="btn btn-primary" disabled={!runtimeAvailable || isDownloadingChain} onclick={() => onDownloadChain()}>
                {isDownloadingChain ? 'Installing…' : 'Install coordinate map'}
              </button>
            </div>
          {:else if step.id === 'databases' && (state === 'current' || state === 'running')}
            {#if activity.active}
              <p class="setup-progress"><strong>{activity.headline}</strong> {activity.detail}</p>
              <ProgressTrack percent={activity.percent ?? -1} variant={trackVariant} label="Reference data progress" />
            {:else}
              <p>
                Public research files such as ClinVar and the GWAS Catalog. Your report finds more with them.
                {#if databases}<strong>{databases.catalog.headline}.</strong>{/if}
              </p>
            {/if}
            <p>{guide.body}</p>
            {#if storage && !activity.active}<p class:setup-lock={storage.warning}>{storage.text}</p>{/if}
            {#if guide.action && !guide.action.enabled && guide.action.disabledReason}
              <p class="setup-lock">{guide.action.disabledReason}</p>
            {/if}
            {#if state === 'current'}
              <div class="setup-actions">
                {#if guide.action}
                  {@const action = guide.action}
                  <button type="button" class="btn btn-primary" disabled={!action.enabled} onclick={() => onGuideAction(action.id)}>{action.label}</button>
                {/if}
                <button
                  type="button"
                  class="btn"
                  class:btn-primary={activity.active}
                  class:btn-secondary={!activity.active}
                  disabled={!runtimeAvailable}
                  onclick={() => (movedOn = true)}
                >{activity.active ? 'Add my DNA while this runs' : 'Skip for now'}</button>
                <button type="button" class="setup-link" onclick={() => onOpenDatabases()}>{guide.kind === 'fix' ? 'See what went wrong' : 'See what each one is'}</button>
              </div>
            {/if}
          {:else if step.id === 'databases' && state === 'skipped'}
            <p>Your report will have fewer matches until you get them. <button type="button" class="setup-link" onclick={() => (movedOn = false)}>Go back to this step</button></p>
          {:else if step.id === 'import' && state === 'current'}
            <p>Choose the file you downloaded from AncestryDNA or 23andMe, or an exome or genome VCF. The file is checked before anything is saved.</p>
            {@render importForm()}
          {/if}
        </div>
      </li>
    {/each}
  </ol>

  <footer class="setup-foot">
    <button type="button" class="setup-link" onclick={() => onOpenHelp()}>Help &amp; app info</button>
    {#if appPaths}
      <details class="app-paths-info">
        <summary>Storage paths</summary>
        <p><strong>Database</strong>: <code>{appPaths.db_path}</code></p>
        <p><strong>Liftover chain</strong>: <code>{appPaths.chain_path}</code></p>
      </details>
    {/if}
  </footer>
</div>
