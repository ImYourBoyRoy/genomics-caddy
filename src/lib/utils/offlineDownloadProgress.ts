/** Speed and time left stay hidden until this much of the transfer has been seen (3 s or 1 MiB), then show a calm line. */
export const MIN_SAMPLE_SECONDS = 3;
export const MIN_SAMPLE_BYTES = 1024 * 1024;
/** Half-life of the speed average. A change in connection speed is half-way reflected after this many seconds. */
export const SPEED_HALF_LIFE_SECONDS = 8;
/** Below this the transfer counts as stalled and no time left is shown. */
export const MIN_USEFUL_SPEED_BPS = 1024;

export interface DownloadProgressSample {
  at: number;
  bytesDone: number;
  totalBytes: number;
  resumedBytes: number;
  transferBytes: number;
  speedBytesPerSecond: number | null;
  /** Number of progress events that moved bytes in this attempt. */
  speedSamples: number;
  percent: number;
  etaSeconds: number | null;
  /** Seconds of this attempt seen so far (the backend's `elapsed_secs` when it sends one). */
  sampledSeconds: number;
  /** Where `speedBytesPerSecond` came from. */
  speedSource: 'backend' | 'measured' | null;
  /** Source host reported by the backend, if any. */
  host: string | null;
}

export interface DownloadProgressInput {
  bytesDone: number;
  totalBytes: number;
  resumedBytes?: number;
  /** The backend's smoothed speed (bytes per second, resumed bytes excluded) when it sends one. */
  speedBps?: number | null;
  /** Seconds since this attempt started, from the backend. */
  elapsedSecs?: number | null;
  host?: string | null;
}

/** Weight of a new observation after `seconds` with a half-life: 1 - 2^(-dt / halfLife). */
export function ewmaWeight(seconds: number, halfLife = SPEED_HALF_LIFE_SECONDS): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return 1 - Math.pow(2, -seconds / halfLife);
}

/**
 * Build a download snapshot from backend byte counters. Speed prefers the backend's smoothed `speed_bps`; otherwise it
 * is an exponentially weighted average (half-life about 8 s) of bytes moved in this attempt, so resumed bytes never
 * count as speed. A quiet gap lowers the average instead of blanking it, so the readout never sticks on "Measuring".
 * The time left is remaining bytes over speed and is null for an unknown total.
 */
export function updateDownloadProgress(
  previous: DownloadProgressSample | undefined,
  input: DownloadProgressInput,
  at: number,
): DownloadProgressSample {
  const bytesDone = Math.max(0, input.bytesDone);
  const totalBytes = Math.max(0, input.totalBytes);
  const resumedBytes = Math.min(bytesDone, Math.max(0, input.resumedBytes ?? 0));
  const transferBytes = Math.max(0, bytesDone - resumedBytes);
  const percent = totalBytes > 0
    ? Math.min(99, Math.max(0, Math.round((bytesDone / totalBytes) * 100)))
    : -1;

  const epochChanged = previous != null && previous.resumedBytes !== resumedBytes;
  const rewound = previous != null && transferBytes < previous.transferBytes;
  const fresh = !previous || epochChanged || rewound;
  const base = fresh ? undefined : previous;

  const elapsedSeconds = base ? (at - base.at) / 1000 : 0;
  let measured = base?.speedBytesPerSecond ?? null;
  let speedSamples = base?.speedSamples ?? 0;
  let ownSeconds = base?.sampledSeconds ?? 0;
  if (base && elapsedSeconds > 0) {
    ownSeconds += elapsedSeconds;
    const observed = (transferBytes - base.transferBytes) / elapsedSeconds;
    if (elapsedSeconds >= 0.25 || observed > 0) {
      measured = measured == null ? observed : measured + (observed - measured) * ewmaWeight(elapsedSeconds);
      if (transferBytes > base.transferBytes) speedSamples += 1;
    }
  }

  const backendSpeed = typeof input.speedBps === 'number' && Number.isFinite(input.speedBps) && input.speedBps > 0 ? input.speedBps : null;
  const backendElapsed = typeof input.elapsedSecs === 'number' && Number.isFinite(input.elapsedSecs) && input.elapsedSecs >= 0 ? input.elapsedSecs : null;
  const speedBytesPerSecond = backendSpeed ?? measured;
  const sampledSeconds = backendElapsed ?? ownSeconds;

  const remainingBytes = totalBytes > bytesDone ? totalBytes - bytesDone : 0;
  const sampledEnough = sampledSeconds >= MIN_SAMPLE_SECONDS || transferBytes >= MIN_SAMPLE_BYTES;
  const etaSeconds = totalBytes > 0
    && remainingBytes > 0
    && sampledEnough
    && speedBytesPerSecond != null
    && speedBytesPerSecond >= MIN_USEFUL_SPEED_BPS
    ? Math.ceil(remainingBytes / speedBytesPerSecond)
    : null;

  return {
    at,
    bytesDone,
    totalBytes,
    resumedBytes,
    transferBytes,
    speedBytesPerSecond,
    speedSamples,
    percent,
    etaSeconds,
    sampledSeconds,
    speedSource: backendSpeed != null ? 'backend' : measured != null ? 'measured' : null,
    host: input.host ?? previous?.host ?? null,
  };
}

/** What a speed/ETA readout may say: nothing yet, a short calm "Measuring…", or real numbers. */
export type SpeedReadout = 'hidden' | 'measuring' | 'ready';

export function speedReadout(sample: DownloadProgressSample | null | undefined): SpeedReadout {
  if (!sample) return 'hidden';
  const enough = sample.sampledSeconds >= MIN_SAMPLE_SECONDS || sample.transferBytes >= MIN_SAMPLE_BYTES;
  if (enough && sample.speedBytesPerSecond != null) return 'ready';
  if (sample.transferBytes <= 0 && sample.sampledSeconds <= 0) return 'hidden';
  return enough ? 'hidden' : 'measuring';
}

/** Show an ETA only once per second and let it count down and drift toward the raw estimate, so it does not jump. */
export interface EtaDisplay {
  shownAt: number;
  shown: number;
}

export const ETA_DISPLAY_INTERVAL_MS = 1000;
const ETA_DRIFT_PER_UPDATE = 0.25;

export function smoothEta(
  previous: EtaDisplay | null,
  rawSeconds: number | null,
  now: number,
): EtaDisplay | null {
  if (rawSeconds == null || !Number.isFinite(rawSeconds) || rawSeconds < 0) return null;
  if (!previous) return { shownAt: now, shown: rawSeconds };
  const sinceMs = now - previous.shownAt;
  if (sinceMs < ETA_DISPLAY_INTERVAL_MS) return previous;
  const countdown = Math.max(0, previous.shown - sinceMs / 1000);
  const next = countdown + (rawSeconds - countdown) * ETA_DRIFT_PER_UPDATE;
  return { shownAt: now, shown: Math.max(0, next) };
}

/** Compact time left: seconds under a minute, then minutes, then "1 h 5 min". Rounded so it does not flicker. */
export function formatEta(seconds: number): string {
  const total = Math.max(0, seconds);
  if (total < 60) {
    if (total < 10) return `${Math.max(1, Math.round(total))} s`;
    return `${Math.min(55, Math.round(total / 5) * 5)} s`;
  }
  const minutes = Math.round(total / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** "about 45 s left", "about 3 min left", "about 1 h 5 min left"; `atLeast` says "at least" instead of "about". */
export function formatEtaLeft(seconds: number | null | undefined, atLeast = false): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  return `${atLeast ? 'at least' : 'about'} ${formatEta(seconds)} left`;
}

export function formatSpeedText(bytesPerSecond: number | null | undefined): string | null {
  if (bytesPerSecond == null || !Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return null;
  if (bytesPerSecond >= 1_000_000) return `${(bytesPerSecond / 1_000_000).toFixed(1)} MB/s`;
  return `${Math.max(1, Math.round(bytesPerSecond / 1000))} kB/s`;
}

/** Per-file size line: "40.1 MB of 120.0 MB", or "40.1 MB received" when the total is unknown. */
export function formatFileProgress(sample: Pick<DownloadProgressSample, 'bytesDone' | 'totalBytes'>): string {
  return sample.totalBytes > 0
    ? `${formatTransferSize(sample.bytesDone)} of ${formatTransferSize(sample.totalBytes)}`
    : `${formatTransferSize(sample.bytesDone)} received`;
}

/** "resumed 38.0 MB" shown separately from the live numbers; empty when nothing was resumed. */
export function formatResumed(sample: Pick<DownloadProgressSample, 'resumedBytes'>): string {
  return sample.resumedBytes > 0 ? `resumed ${formatTransferSize(sample.resumedBytes)}` : '';
}

export interface AggregateDownload {
  /** Files transferring right now. */
  active: number;
  /** Files waiting for a turn. */
  queued: number;
  speedBytesPerSecond: number | null;
  etaSeconds: number | null;
  /** A queued file's size is unknown, so the time left is only a lower bound. */
  etaAtLeast: boolean;
}

export interface AggregateInput {
  /** Files transferring now: their live sample (null while connecting). */
  active: ReadonlyArray<DownloadProgressSample | null>;
  /** Total size of each waiting file, or null when it is not known. */
  queuedBytes: ReadonlyArray<number | null>;
}

/**
 * Whole-run time left across parallel downloads: remaining known bytes of the active and queued files over the
 * current combined speed. An unknown active total hides it; an unknown queued size makes it "at least".
 */
export function aggregateDownloads(input: AggregateInput): AggregateDownload {
  let speed = 0;
  let speedSeen = false;
  let remaining = 0;
  let activeUnknown = false;
  let notReady = false;
  for (const sample of input.active) {
    if (!sample) { activeUnknown = true; continue; }
    if (sample.totalBytes <= 0) activeUnknown = true;
    else remaining += Math.max(0, sample.totalBytes - sample.bytesDone);
    if (speedReadout(sample) !== 'ready') { notReady = true; continue; }
    if (sample.speedBytesPerSecond != null) { speed += sample.speedBytesPerSecond; speedSeen = true; }
  }
  let queuedUnknown = false;
  for (const bytes of input.queuedBytes) {
    if (bytes == null || bytes <= 0) queuedUnknown = true;
    else remaining += bytes;
  }
  const speedBytesPerSecond = speedSeen && speed > 0 ? speed : null;
  const etaSeconds = !activeUnknown && !notReady && speedBytesPerSecond != null && speedBytesPerSecond >= MIN_USEFUL_SPEED_BPS && remaining > 0
    ? Math.ceil(remaining / speedBytesPerSecond)
    : null;
  return {
    active: input.active.length,
    queued: input.queuedBytes.length,
    speedBytesPerSecond,
    etaSeconds,
    etaAtLeast: etaSeconds != null && queuedUnknown,
  };
}

export function formatTransferSize(bytes: number): string {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} kB`;
  return `${Math.round(bytes)} B`;
}

export function formatTransferEta(seconds: number): string {
  if (seconds < 60) return `About ${seconds}s left`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return `About ${minutes}m ${remainingSeconds}s left`;
  const hours = Math.floor(minutes / 60);
  return `About ${hours}h ${minutes % 60}m left`;
}
