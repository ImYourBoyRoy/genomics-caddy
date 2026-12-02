<!-- ./src/lib/components/common/CatalogStatusStrip.svelte -->
<script lang="ts">
  /*
  Purpose: One slim line on the report page that says whether the reference databases need attention,
  replacing two large banners that repeated what the sidebar status card and Settings already show.
  Inputs: how many catalogs exist, how many are missing or not indexed, how many have a newer version,
  and callbacks to download the missing ones or open Settings on the data page.
  The strip hides itself when nothing needs doing, and can be dismissed until the numbers change.
  Styling lives in styles/components/catalog-status-strip.css (static sheet for WebKitGTK).
  */
  import '#lib/styles/components/catalog-status-strip.css';

  interface Props {
    total: number;
    notDownloaded: number;
    notIndexed: number;
    updates: number;
    runtimeAvailable?: boolean;
    downloading?: boolean;
    onDownloadMissing: () => void;
    onOpenSettings: () => void;
  }

  let { total, notDownloaded, notIndexed, updates, runtimeAvailable = true, downloading = false, onDownloadMissing, onOpenSettings }: Props = $props();

  const missing = $derived(notDownloaded + notIndexed);
  const ready = $derived(Math.max(0, total - missing));
  const signature = $derived(`${notDownloaded}/${notIndexed}/${updates}`);
  let dismissedSignature = $state<string | null>(null);
  const visible = $derived((missing > 0 || updates > 0) && dismissedSignature !== signature);

  const summary = $derived.by(() => {
    const parts: string[] = [];
    if (missing > 0) parts.push(`${ready} of ${total} ready`);
    if (updates > 0) parts.push(`${updates} newer ${updates === 1 ? 'version' : 'versions'} available`);
    return parts.join(' · ');
  });
  const consequence = $derived(
    missing > 0
      ? 'Missing databases mean fewer ClinVar, GWAS, drug-gene and population-frequency matches in your report.'
      : 'Your downloaded databases keep working. Update when it suits you.',
  );
</script>

{#if visible}
  <section class="catalog-strip" data-tone={missing > 0 ? 'attention' : 'update'} role="status" aria-live="polite">
    <span class="catalog-strip-dot" aria-hidden="true"></span>
    <div class="catalog-strip-copy">
      <strong>Reference data</strong>
      <span class="catalog-strip-summary">{summary}</span>
      <span class="catalog-strip-consequence">{consequence}</span>
    </div>
    <div class="catalog-strip-actions">
      {#if notDownloaded > 0}
        <button type="button" class="btn btn-primary btn-sm" disabled={!runtimeAvailable || downloading} onclick={onDownloadMissing}>
          {downloading ? 'Downloading…' : `Download ${notDownloaded} missing`}
        </button>
      {/if}
      <button type="button" class="btn btn-secondary btn-sm" disabled={!runtimeAvailable} onclick={onOpenSettings}>
        {updates > 0 && missing === 0 ? 'Review updates' : 'Open settings'}
      </button>
      <button type="button" class="catalog-strip-dismiss" aria-label="Hide this notice until something changes" onclick={() => (dismissedSignature = signature)}>✕</button>
    </div>
  </section>
{/if}
