<script lang="ts">
  /*
  Purpose: One slim, single-line status bar on the report page for the reference databases. It is the only live
  reference-data surface outside the sidebar's "Reference data" card, and it never repeats that card's
  "N of 9 databases ready" line: it says what is happening or what to do, with one small progress track and the action buttons.
  While anything downloads, updates, indexes or is removed it shows the real state ("Downloading" and the file's own
  line), whichever button started it, with a polite screen-reader announcement, so a press never looks like nothing
  happened.
  Inputs: the ONE catalog model (missing, needs-indexing and update counts: this component counts nothing itself), the
  shared reference-data activity from the sidebar, and callbacks to download the missing ones, index the downloaded ones,
  show the sidebar list, or open Settings on the data page.
  The bar is not rendered at all when everything is ready and nothing runs. It can be dismissed until the numbers
  change (it always shows while something is running).
  Styling lives in styles/components/catalog-status-strip.css (static sheet for WebKitGTK).
  */
  import ProgressTrack from '../sidebar/ProgressTrack.svelte';
  import { IDLE_ACTIVITY, type ReferenceActivity } from '../sidebar/referenceActivity';
  import type { CatalogModel } from '../../utils/referenceCatalogModel';
  import '#lib/styles/components/catalog-status-strip.css';

  interface Props {
    catalog: CatalogModel;
    runtimeAvailable?: boolean;
    /** The full-screen overlay is showing the sync (welcome path). */
    downloading?: boolean;
    /** What the app is doing with reference data right now. */
    activity?: ReferenceActivity;
    onDownloadMissing: () => void;
    /** Index files that are already downloaded. */
    onIndexDownloaded: () => void;
    onOpenSettings: () => void;
    /** Scroll the sidebar's databases list into view. Falls back to Settings when it cannot be shown. */
    onShowDatabases?: () => void;
  }

  let {
    catalog,
    runtimeAvailable = true,
    downloading = false,
    activity = IDLE_ACTIVITY,
    onDownloadMissing,
    onIndexDownloaded,
    onOpenSettings,
    onShowDatabases,
  }: Props = $props();

  const missing = $derived(catalog.unknown ? 0 : catalog.counts.missing);
  const needsIndex = $derived(catalog.unknown ? 0 : catalog.counts.needsIndex);
  const updates = $derived(catalog.unknown ? 0 : catalog.counts.updates);
  const incomplete = $derived(missing > 0 || needsIndex > 0);
  const signature = $derived(`${missing}/${needsIndex}/${updates}`);
  let dismissedSignature = $state<string | null>(null);
  const busy = $derived(downloading || activity.active);
  const visible = $derived(busy || ((incomplete || updates > 0) && dismissedSignature !== signature));

  const ACTIVITY_LEAD: Partial<Record<ReferenceActivity['kind'], string>> = {
    download: 'Downloading',
    update: 'Updating',
    indexing: 'Getting ready',
  };
  /** The short bold lead. It carries the verb only: the sidebar panel owns the "N of 9 databases ready" line. */
  const lead = $derived.by(() => {
    if (activity.active) return ACTIVITY_LEAD[activity.kind] ?? activity.headline;
    if (downloading) return 'Downloading';
    if (missing > 0) return 'Databases missing';
    return needsIndex > 0 ? 'Indexing needed' : 'Updates available';
  });
  const detail = $derived.by(() => {
    if (activity.active) return activity.detail;
    if (downloading) return 'Reference data';
    const parts: string[] = [];
    if (missing > 0) parts.push(`${missing} not downloaded, so your report finds fewer matches.`);
    if (needsIndex > 0) parts.push(`${needsIndex} downloaded but not indexed yet.`);
    if (updates > 0) parts.push(`${updates} newer ${updates === 1 ? 'version is' : 'versions are'} available.`);
    return parts.join(' ');
  });
  const consequence = $derived(
    activity.active || downloading
      ? 'Reference data keeps working while this runs.'
      : incomplete
        ? 'Databases that are missing or not indexed mean fewer matches in your report.'
        : 'Your downloaded databases keep working. Update when it suits you.',
  );
  const buttonLabel = $derived(
    activity.active
      ? activity.buttonLabel || 'Working…'
      : downloading
        ? 'Downloading…'
        : missing > 0
          ? `Download ${missing} missing`
          : `Index ${needsIndex} ${needsIndex === 1 ? 'file' : 'files'}`,
  );
  const trackVariant = $derived(
    activity.percent == null ? 'preparing' : activity.kind === 'indexing' ? 'indexing' : 'download',
  );
</script>

<p class="visually-hidden" role="status" aria-live="polite">{activity.active ? activity.liveText : downloading ? 'Downloading reference databases.' : ''}</p>

{#if visible}
  <section class="catalog-strip" data-tone={busy ? 'busy' : incomplete ? 'attention' : 'update'} aria-label="Reference data" title={consequence}>
    <span class="catalog-strip-dot" aria-hidden="true"></span>
    <p class="catalog-strip-text">
      <strong class="catalog-strip-lead">{lead}</strong>
      <span class="catalog-strip-detail" title={detail}>{detail}</span>
    </p>
    {#if activity.active}
      <span class="catalog-strip-track">
        <ProgressTrack percent={activity.percent ?? -1} variant={trackVariant} label="Reference data progress" />
      </span>
    {/if}
    <div class="catalog-strip-actions">
      {#if incomplete || busy}
        <button type="button" class="btn btn-primary btn-sm" disabled={!runtimeAvailable || busy} aria-busy={busy} onclick={missing === 0 && needsIndex > 0 ? onIndexDownloaded : onDownloadMissing}>
          {buttonLabel}
        </button>
      {/if}
      {#if busy}
        <button type="button" class="btn btn-secondary btn-sm" onclick={onShowDatabases ?? onOpenSettings}>
          Show details
        </button>
      {:else}
        <button type="button" class="btn btn-secondary btn-sm" disabled={!runtimeAvailable} onclick={onShowDatabases ?? onOpenSettings}>
          {updates > 0 && !incomplete ? 'Review updates' : 'Manage databases'}
        </button>
        <button type="button" class="catalog-strip-dismiss" aria-label="Hide this notice until something changes" onclick={() => (dismissedSignature = signature)}>✕</button>
      {/if}
    </div>
  </section>
{/if}
