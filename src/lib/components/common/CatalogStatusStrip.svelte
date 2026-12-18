<!-- ./src/lib/components/common/CatalogStatusStrip.svelte -->
<script lang="ts">
  /*
  Purpose: One slim line on the report page that says whether the reference databases need attention,
  replacing two large banners that repeated what the sidebar status card and Settings already show.
  While anything downloads, updates, indexes or is removed it shows the real state ("Downloading 2 of 6 · 38%")
  whichever button started it, with a progress bar and a polite screen-reader announcement, so a press never looks
  like nothing happened.
  Inputs: how many catalogs exist, how many are missing or not indexed, how many have a newer version, the shared
  reference-data activity from the sidebar, and callbacks to download the missing ones, show the sidebar list, or
  open Settings on the data page.
  The strip hides itself when nothing needs doing, and can be dismissed until the numbers change (it always shows
  while something is running).
  Styling lives in styles/components/catalog-status-strip.css (static sheet for WebKitGTK).
  */
  import ProgressTrack from '../sidebar/ProgressTrack.svelte';
  import { IDLE_ACTIVITY, type ReferenceActivity } from '../sidebar/referenceActivity';
  import '#lib/styles/components/catalog-status-strip.css';

  interface Props {
    total: number;
    notDownloaded: number;
    notIndexed: number;
    updates: number;
    runtimeAvailable?: boolean;
    /** The full-screen overlay is showing the sync (welcome path). */
    downloading?: boolean;
    /** What the app is doing with reference data right now. */
    activity?: ReferenceActivity;
    onDownloadMissing: () => void;
    onOpenSettings: () => void;
    /** Scroll the sidebar's databases list into view. Falls back to Settings when it cannot be shown. */
    onShowDatabases?: () => void;
  }

  let {
    total,
    notDownloaded,
    notIndexed,
    updates,
    runtimeAvailable = true,
    downloading = false,
    activity = IDLE_ACTIVITY,
    onDownloadMissing,
    onOpenSettings,
    onShowDatabases,
  }: Props = $props();

  const missing = $derived(notDownloaded + notIndexed);
  const ready = $derived(Math.max(0, total - missing));
  const signature = $derived(`${notDownloaded}/${notIndexed}/${updates}`);
  let dismissedSignature = $state<string | null>(null);
  const busy = $derived(downloading || activity.active);
  const visible = $derived(busy || ((missing > 0 || updates > 0) && dismissedSignature !== signature));

  const summary = $derived.by(() => {
    if (activity.active) return activity.headline + (activity.percent == null ? '' : ` · ${activity.percent}%`);
    const parts: string[] = [];
    if (missing > 0) parts.push(`${ready} of ${total} ready`);
    if (updates > 0) parts.push(`${updates} newer ${updates === 1 ? 'version' : 'versions'} available`);
    return parts.join(' · ');
  });
  const consequence = $derived(
    activity.active
      ? activity.detail
      : missing > 0
        ? 'Missing databases mean fewer ClinVar, GWAS, drug-gene and population-frequency matches in your report.'
        : 'Your downloaded databases keep working. Update when it suits you.',
  );
  const buttonLabel = $derived(
    activity.active
      ? activity.buttonLabel || 'Working…'
      : downloading
        ? 'Downloading…'
        : `Download ${notDownloaded} missing`,
  );
  const trackVariant = $derived(
    activity.percent == null ? 'preparing' : activity.kind === 'indexing' ? 'indexing' : 'download',
  );
</script>

<p class="visually-hidden" role="status" aria-live="polite">{activity.active ? activity.liveText : downloading ? 'Downloading reference databases.' : ''}</p>

{#if visible}
  <section class="catalog-strip" data-tone={busy ? 'busy' : missing > 0 ? 'attention' : 'update'} aria-label="Reference data">
    <span class="catalog-strip-dot" aria-hidden="true"></span>
    <div class="catalog-strip-copy">
      <strong>Reference data</strong>
      <span class="catalog-strip-summary">{summary}</span>
      <span class="catalog-strip-consequence">{consequence}</span>
      {#if activity.active}
        <span class="catalog-strip-track">
          <ProgressTrack percent={activity.percent ?? -1} variant={trackVariant} label="Reference data progress" />
        </span>
      {/if}
    </div>
    <div class="catalog-strip-actions">
      {#if notDownloaded > 0 || busy}
        <button type="button" class="btn btn-primary btn-sm" disabled={!runtimeAvailable || busy} aria-busy={busy} onclick={onDownloadMissing}>
          {buttonLabel}
        </button>
      {/if}
      {#if busy}
        <button type="button" class="btn btn-secondary btn-sm" onclick={onShowDatabases ?? onOpenSettings}>
          Show details
        </button>
      {:else}
        <button type="button" class="btn btn-secondary btn-sm" disabled={!runtimeAvailable} onclick={onShowDatabases ?? onOpenSettings}>
          {updates > 0 && missing === 0 ? 'Review updates' : 'Manage databases'}
        </button>
        <button type="button" class="catalog-strip-dismiss" aria-label="Hide this notice until something changes" onclick={() => (dismissedSignature = signature)}>✕</button>
      {/if}
    </div>
  </section>
{/if}
