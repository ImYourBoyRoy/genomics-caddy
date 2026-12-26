<!-- ./src/lib/components/common/TabLoadingState.svelte -->
<script lang="ts">
  /**
   * What a lazily loaded tab shows while its code loads (or after loading failed).
   * Plain props, no store access. Styles: styles/components/tab-loading.css.
   */
  import "#lib/styles/components/tab-loading.css";

  interface Props {
    /** Name of the tab, for example "Ask AI". */
    label: string;
    /** True when the code for this tab could not be loaded. */
    failed?: boolean;
    onRetry?: () => void;
  }

  let { label, failed = false, onRetry }: Props = $props();
</script>

{#if failed}
  <div class="tab-loading-state tab-loading-failed" role="alert">
    <p class="tab-loading-title">Could not load {label}.</p>
    <p class="tab-loading-note">Nothing was lost. Please try again.</p>
    {#if onRetry}
      <button type="button" class="btn btn-secondary btn-sm" onclick={onRetry}>Try again</button>
    {/if}
  </div>
{:else}
  <div class="tab-loading-state" role="status" aria-live="polite" aria-busy="true">
    <span class="tab-loading-spinner" aria-hidden="true"></span>
    <p class="tab-loading-title">Loading {label}…</p>
    <div class="tab-loading-skeleton" aria-hidden="true">
      <span class="tab-loading-bar tab-loading-bar-wide"></span>
      <span class="tab-loading-bar"></span>
      <span class="tab-loading-bar tab-loading-bar-short"></span>
    </div>
  </div>
{/if}
