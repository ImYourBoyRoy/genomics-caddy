<!-- ./src/lib/components/sidebar/ReferenceActivityBar.svelte -->
<script lang="ts">
  /*
  Purpose: A compact strip pinned to the bottom of the sidebar's scroll area (always visible without scrolling the
  profile cards) while any reference download, update, removal or report refresh is running. It names the current
  database, the real percent when one is known, and "x of y"; pressing it jumps to the databases list.
  Inputs: the shared activity summary and a callback. The screen-reader text is a separate, stable live region so
  the percent does not chatter.
  Styling lives in styles/components/reference-activity-bar.css (static sheet for WebKitGTK).
  */
  import ProgressTrack from './ProgressTrack.svelte';
  import type { ReferenceActivity } from './referenceActivity';
  import '#lib/styles/components/reference-activity-bar.css';

  interface Props {
    activity: ReferenceActivity;
    onShow: () => void;
  }

  let { activity, onShow }: Props = $props();

  const variant = $derived(
    activity.percent == null ? 'preparing' : activity.kind === 'indexing' ? 'indexing' : 'download',
  );
</script>

<div class="refact-host" data-active={activity.active ? 'true' : 'false'}>
  <p class="visually-hidden" role="status" aria-live="polite">{activity.active ? activity.liveText : ''}</p>
  {#if activity.active}
    <div class="refact" data-kind={activity.kind}>
      <button
        type="button"
        class="refact-button"
        aria-label={`${activity.headline}. ${activity.detail}. Show the databases list.`}
        onclick={onShow}
      >
        <span class="refact-top">
          <span class="refact-dot" aria-hidden="true"></span>
          <strong class="refact-headline">{activity.headline}</strong>
          {#if activity.percent != null}
            <span class="refact-percent" aria-hidden="true">{activity.percent}%</span>
          {/if}
        </span>
        <span class="refact-detail">{activity.detail}</span>
      </button>
      <ProgressTrack percent={activity.percent ?? -1} {variant} label="Reference data progress" />
    </div>
  {/if}
</div>
