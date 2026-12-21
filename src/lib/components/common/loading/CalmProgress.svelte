<!-- ./src/lib/components/common/loading/CalmProgress.svelte -->
<script lang="ts">
  /*
  Purpose: the one calm "something is working" pattern. A plain status line above a thin 4px track.
  With a known share (`percent`, 0 to 100) the bar is determinate; without one a short solid bar
  slides along the track. No gradient, skew, glow or spinning border. With reduced motion the bar
  stops and the line says "Working…".
  Announcements: the text is read out once (a polite status that is filled after mount), not on
  every message or percent change. A new error message is announced when it appears.
  Inputs: message, optional percent, accent colour token, error flag, max width.
  */
  import "../../../styles/components/calm-progress.css";

  interface Props {
    message: string;
    percent?: number | null;
    accent?: string;
    isError?: boolean;
    maxWidth?: string;
  }

  let {
    message,
    percent = null,
    accent = "var(--accent)",
    isError = false,
    maxWidth = "100%",
  }: Props = $props();

  let share = $derived(
    typeof percent === "number" && Number.isFinite(percent) ? Math.min(100, Math.max(0, Math.round(percent))) : null,
  );

  let announcement = $state("");
  let announced = false;
  $effect(() => {
    const text = message;
    if (!announced || isError) {
      announcement = text;
      announced = true;
    }
  });
</script>

<div
  class="calm-progress"
  class:calm-progress-error={isError}
  style="--calm-accent: {accent}; max-width: {maxWidth};"
>
  <p class="calm-progress-line">
    <span class="calm-progress-label">{message}</span>
    {#if !isError}
      {#if share !== null}
        <span class="calm-progress-value">{share}%</span>
      {:else}
        <span class="calm-progress-working" aria-hidden="true">Working…</span>
      {/if}
    {/if}
  </p>
  {#if !isError}
    <div
      class="calm-progress-track"
      role="progressbar"
      aria-label={message}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={share ?? undefined}
      aria-valuetext={share === null ? "In progress" : `${share}%`}
    >
      <span class="calm-progress-bar" class:calm-progress-slide={share === null} style={share === null ? undefined : `width: ${share}%`}></span>
    </div>
  {/if}
  <span class="visually-hidden" role="status">{announcement}</span>
</div>
