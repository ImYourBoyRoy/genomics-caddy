<script lang="ts">
  import {
    formatEtaLeft,
    formatFileProgress,
    formatResumed,
    formatSpeedText,
    speedReadout,
    type DownloadProgressSample,
  } from '../../utils/offlineDownloadProgress';
  import Tooltip from '../common/Tooltip.svelte';
  import ProgressTrack from './ProgressTrack.svelte';

  interface Props {
    progress: DownloadProgressSample;
    label: string;
    compact?: boolean;
    /** The smoothed time left as shown (once a second); falls back to the sample's own estimate. */
    shownEtaSeconds?: number | null;
  }

  let { progress, label, compact = false, shownEtaSeconds = null }: Props = $props();

  // Nothing before the first sample, a calm "Measuring…" for the first 3 s or 1 MiB, then real numbers.
  const readout = $derived(speedReadout(progress));
  const transferRate = $derived(
    readout === 'ready' ? (formatSpeedText(progress.speedBytesPerSecond) ?? '') : readout === 'measuring' ? 'Measuring…' : '',
  );

  const remaining = $derived(
    progress.totalBytes > 0 && progress.bytesDone >= progress.totalBytes
      ? 'Transfer complete · verifying file'
      : progress.totalBytes <= 0
        ? 'Total size unavailable · ETA unavailable'
        : readout === 'ready'
          ? (formatEtaLeft(shownEtaSeconds ?? progress.etaSeconds) ?? '')
          : '',
  );
  const resumed = $derived(formatResumed(progress));
</script>

<div class="download-progress-details" class:compact role="group" aria-label={label}>
  <ProgressTrack percent={progress.percent} label={`${label} progress`} spaced={compact} />
  <div class="download-progress-line">
    <span>
      {formatFileProgress(progress)}
    </span>
    <Tooltip
      label="Download percentage"
      description="This is the share of the known file size received so far. It includes safely resumed bytes, but speed and time estimates use only the current transfer. A finished download may still need verification and indexing. If the total size is unknown, no percentage is shown."
      interactiveChildren
    >
      <button
        type="button"
        class="download-progress-percent"
        aria-label={progress.percent >= 0 ? `Explain ${progress.percent}% downloaded` : 'Explain unknown download size'}
      >
        {progress.percent >= 0 ? `${progress.percent}%` : 'Size unknown'}<span class="download-progress-info" aria-hidden="true">ⓘ</span>
      </button>
    </Tooltip>
  </div>
  <div class="download-progress-line download-progress-estimate">
    <span>{transferRate}</span>
    <span>{remaining}</span>
  </div>
  {#if resumed}
    <div class="download-progress-resume">
      {resumed}
    </div>
  {/if}
</div>

<style>
  .download-progress-details {
    display: grid;
    gap: 0.22rem;
    min-width: 0;
    margin-top: 0.28rem;
    padding: 0.42rem 0.5rem;
    border: 1px solid var(--border-subtle, var(--border-strong));
    border-radius: 0.55rem;
    background: var(--surface-inset, var(--surface-subtle));
  }

  .download-progress-details.compact {
    gap: 0.16rem;
    padding: 0.32rem 0.42rem;
  }

  .download-progress-line {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    min-width: 0;
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
    line-height: 1.35;
    font-variant-numeric: tabular-nums;
  }

  .download-progress-line span:first-child {
    overflow-wrap: anywhere;
  }

  .download-progress-line span:last-child {
    flex: 0 0 auto;
    text-align: right;
  }

  .download-progress-percent {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: help;
    text-decoration: underline dotted var(--text-muted, var(--text-secondary));
    text-underline-offset: 0.16em;
  }

  .download-progress-percent:focus-visible {
    border-radius: 0.15rem;
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .download-progress-info {
    color: var(--accent-bright);
    font-size: var(--ds-fs-small);
    text-decoration: none;
  }

  .download-progress-estimate {
    color: var(--text-muted, var(--text-secondary));
  }

  .download-progress-resume {
    width: fit-content;
    max-width: 100%;
    margin-top: 0.05rem;
    padding: 0.12rem 0.34rem;
    border-radius: 999px;
    color: var(--status-accent-text);
    background: var(--status-accent-bg);
    font-size: var(--ds-fs-small);
    line-height: 1.3;
  }
</style>
