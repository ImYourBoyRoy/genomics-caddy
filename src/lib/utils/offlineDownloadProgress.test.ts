import { describe, expect, it } from 'vitest';
import {
  aggregateDownloads,
  ewmaWeight,
  formatEta,
  formatEtaLeft,
  formatFileProgress,
  formatResumed,
  formatSpeedText,
  formatTransferEta,
  formatTransferSize,
  smoothEta,
  speedReadout,
  updateDownloadProgress,
  type DownloadProgressSample,
} from './offlineDownloadProgress';

describe('offline download progress', () => {
  it('does not invent a total, rate, or ETA before the server reports enough data', () => {
    const first = updateDownloadProgress(undefined, { bytesDone: 1024, totalBytes: 0 }, 1000);
    expect(first.percent).toBe(-1);
    expect(first.speedBytesPerSecond).toBeNull();
    expect(first.etaSeconds).toBeNull();
  });

  it('calculates a smoothed rate and ETA from transfer bytes, not resumed bytes', () => {
    const initial = updateDownloadProgress(undefined, {
      bytesDone: 80 * 1024 * 1024,
      totalBytes: 100 * 1024 * 1024,
      resumedBytes: 80 * 1024 * 1024,
    }, 1000);
    const next = updateDownloadProgress(initial, {
      bytesDone: 82 * 1024 * 1024,
      totalBytes: 100 * 1024 * 1024,
      resumedBytes: 80 * 1024 * 1024,
    }, 2000);
    expect(next.speedBytesPerSecond).toBe(2 * 1024 * 1024);
    expect(next.etaSeconds).toBe(9);
  });

  it('lets a long quiet gap pull the speed down instead of leaving a stuck "Measuring" state', () => {
    const initial = updateDownloadProgress(undefined, { bytesDone: 0, totalBytes: 10_000_000 }, 1000);
    const active = updateDownloadProgress(initial, { bytesDone: 5_000_000, totalBytes: 10_000_000 }, 2000);
    expect(active.speedBytesPerSecond).toBe(5_000_000);
    const afterPause = updateDownloadProgress(active, { bytesDone: 5_000_000, totalBytes: 10_000_000 }, 12000);
    // 10 s with nothing moving: the average falls (by the 8 s half-life) but stays a number.
    expect(afterPause.speedBytesPerSecond).not.toBeNull();
    expect(afterPause.speedBytesPerSecond!).toBeLessThan(active.speedBytesPerSecond!);
    expect(afterPause.speedBytesPerSecond!).toBeGreaterThan(0);
    // A stalled transfer (under 1 kB/s) shows no time left.
    let stalled = afterPause;
    for (let at = 22_000; at <= 202_000; at += 10_000) {
      stalled = updateDownloadProgress(stalled, { bytesDone: 5_000_000, totalBytes: 10_000_000 }, at);
    }
    expect(stalled.speedBytesPerSecond!).toBeLessThan(1024);
    expect(stalled.etaSeconds).toBeNull();
  });

  it('drops the previous attempt rate when an unsafe resume restarts from zero', () => {
    const resumed = updateDownloadProgress(undefined, {
      bytesDone: 500,
      totalBytes: 1000,
      resumedBytes: 400,
    }, 1000);
    const active = updateDownloadProgress(resumed, {
      bytesDone: 600,
      totalBytes: 1000,
      resumedBytes: 400,
    }, 2000);
    const restarted = updateDownloadProgress(active, {
      bytesDone: 0,
      totalBytes: 1000,
      resumedBytes: 0,
    }, 2500);

    expect(restarted.speedBytesPerSecond).toBeNull();
    expect(restarted.etaSeconds).toBeNull();
  });

  it('formats compact file sizes and ETA strings', () => {
    expect(formatTransferSize(1024 ** 2)).toBe('1.0 MB');
    expect(formatTransferEta(89)).toBe('About 1m 29s left');
    expect(formatTransferEta(3661)).toBe('About 1h 1m left');
  });
});


function sampleOf(over: Partial<DownloadProgressSample> = {}): DownloadProgressSample {
  return {
    at: 0, bytesDone: 5_000_000, totalBytes: 10_000_000, resumedBytes: 0, transferBytes: 5_000_000,
    speedBytesPerSecond: 1_000_000, speedSamples: 4, percent: 50, etaSeconds: 5, sampledSeconds: 6, speedSource: 'backend', host: null,
    ...over,
  };
}

describe('speed: backend value, otherwise a time-weighted average (half-life 8 s)', () => {
  it('weights a new observation by 1 - 2^(-dt/8)', () => {
    expect(ewmaWeight(8)).toBeCloseTo(0.5, 6);
    expect(ewmaWeight(16)).toBeCloseTo(0.75, 6);
    expect(ewmaWeight(0)).toBe(0);
  });

  it('moves half-way to a new rate after one half-life', () => {
    const a = updateDownloadProgress(undefined, { bytesDone: 0, totalBytes: 100_000_000 }, 0);
    const b = updateDownloadProgress(a, { bytesDone: 1_000_000, totalBytes: 100_000_000 }, 1000);
    expect(b.speedBytesPerSecond).toBe(1_000_000);
    // Rate drops to 0 for 8 s: the average halves.
    const c = updateDownloadProgress(b, { bytesDone: 1_000_000, totalBytes: 100_000_000 }, 9000);
    expect(c.speedBytesPerSecond).toBeCloseTo(500_000, -2);
  });

  it('prefers the backend speed and says where it came from', () => {
    const a = updateDownloadProgress(undefined, { bytesDone: 0, totalBytes: 100, speedBps: null }, 0);
    const b = updateDownloadProgress(a, { bytesDone: 50, totalBytes: 100, speedBps: 3_000_000, elapsedSecs: 4 }, 1000);
    expect(b.speedBytesPerSecond).toBe(3_000_000);
    expect(b.speedSource).toBe('backend');
    expect(b.sampledSeconds).toBe(4);
    const c = updateDownloadProgress(a, { bytesDone: 50, totalBytes: 100 }, 1000);
    expect(c.speedSource).toBe('measured');
  });

  it('excludes resumed bytes from the speed and the sampled bytes', () => {
    const start = updateDownloadProgress(undefined, { bytesDone: 800_000_000, totalBytes: 1_000_000_000, resumedBytes: 800_000_000 }, 0);
    expect(start.transferBytes).toBe(0);
    const next = updateDownloadProgress(start, { bytesDone: 802_000_000, totalBytes: 1_000_000_000, resumedBytes: 800_000_000 }, 1000);
    expect(next.transferBytes).toBe(2_000_000);
    expect(next.speedBytesPerSecond).toBe(2_000_000);
    expect(next.percent).toBe(80);
    expect(formatResumed(next)).toBe('resumed 800.0 MB');
    expect(formatResumed({ resumedBytes: 0 })).toBe('');
  });

  it('hides the time left until 3 s or 1 MiB were seen, shows "Measuring…" for that window, then numbers', () => {
    const first = updateDownloadProgress(undefined, { bytesDone: 0, totalBytes: 50_000_000 }, 0);
    expect(speedReadout(first)).toBe('hidden');
    const early = updateDownloadProgress(first, { bytesDone: 100_000, totalBytes: 50_000_000 }, 1000);
    expect(speedReadout(early)).toBe('measuring');
    expect(early.etaSeconds).toBeNull();
    const byBytes = updateDownloadProgress(early, { bytesDone: 1_200_000, totalBytes: 50_000_000 }, 1500);
    expect(speedReadout(byBytes)).toBe('ready');
    expect(byBytes.etaSeconds).not.toBeNull();
    const slowButOld = updateDownloadProgress(first, { bytesDone: 50_000, totalBytes: 50_000_000 }, 3000);
    expect(speedReadout(slowButOld)).toBe('ready');
    expect(speedReadout(null)).toBe('hidden');
  });

  it('never gives a percent or a time left for an unknown total', () => {
    const a = updateDownloadProgress(undefined, { bytesDone: 0, totalBytes: 0 }, 0);
    const b = updateDownloadProgress(a, { bytesDone: 5_000_000, totalBytes: 0, speedBps: 2_000_000, elapsedSecs: 10 }, 5000);
    expect(b.percent).toBe(-1);
    expect(b.etaSeconds).toBeNull();
    expect(formatFileProgress(b)).toBe('5.0 MB received');
  });

  it('updates the total when the remote size changes mid-download', () => {
    const a = updateDownloadProgress(undefined, { bytesDone: 1_000_000, totalBytes: 10_000_000 }, 0);
    const b = updateDownloadProgress(a, { bytesDone: 2_000_000, totalBytes: 12_000_000 }, 1000);
    expect(b.totalBytes).toBe(12_000_000);
    expect(formatFileProgress(b)).toBe('2.0 MB of 12.0 MB');
  });
});

describe('time left display', () => {
  it('rounds: seconds under a minute, then minutes, then hours and minutes', () => {
    expect(formatEta(3.2)).toBe('3 s');
    expect(formatEta(42)).toBe('40 s');
    expect(formatEta(58)).toBe('55 s');
    expect(formatEta(60)).toBe('1 min');
    expect(formatEta(95)).toBe('2 min');
    expect(formatEta(3900)).toBe('1 h 5 min');
    expect(formatEta(7200)).toBe('2 h');
    expect(formatEtaLeft(3900)).toBe('about 1 h 5 min left');
    expect(formatEtaLeft(300, true)).toBe('at least 5 min left');
    expect(formatEtaLeft(null)).toBeNull();
    expect(formatSpeedText(2_500_000)).toBe('2.5 MB/s');
    expect(formatSpeedText(0)).toBeNull();
  });

  it('shows a new value at most once a second and drifts toward the raw estimate instead of jumping', () => {
    const first = smoothEta(null, 100, 0)!;
    expect(first).toEqual({ shownAt: 0, shown: 100 });
    // Inside the second: unchanged, even if the raw estimate halves.
    expect(smoothEta(first, 50, 400)).toBe(first);
    expect(smoothEta(first, 50, 999)).toBe(first);
    // After a second: counts down 1 s, then moves a quarter of the way to the raw value.
    const next = smoothEta(first, 50, 1000)!;
    expect(next.shownAt).toBe(1000);
    expect(next.shown).toBeCloseTo(99 + (50 - 99) * 0.25, 6);
    // A noisy raw series never moves the shown value by more than the countdown plus a quarter of the gap.
    let shown = first;
    for (let t = 1000; t <= 20_000; t += 1000) {
      const raw = t % 2000 === 0 ? 20 : 200;
      const after = smoothEta(shown, raw, t)!;
      expect(Math.abs(after.shown - (shown.shown - 1))).toBeLessThanOrEqual(Math.abs(raw - (shown.shown - 1)) * 0.25 + 1e-9);
      shown = after;
    }
    expect(smoothEta(shown, null, 21_000)).toBeNull();
  });

  it('adds the time left of parallel downloads from the sum of remaining bytes over the combined speed', () => {
    const a = sampleOf({ bytesDone: 2_000_000, totalBytes: 10_000_000, speedBytesPerSecond: 1_000_000 });
    const b = sampleOf({ bytesDone: 1_000_000, totalBytes: 5_000_000, speedBytesPerSecond: 3_000_000 });
    expect(aggregateDownloads({ active: [a, b], queuedBytes: [4_000_000] })).toEqual({
      active: 2, queued: 1, speedBytesPerSecond: 4_000_000, etaSeconds: 4, etaAtLeast: false,
    });
    expect(aggregateDownloads({ active: [a, b], queuedBytes: [4_000_000, null] })).toMatchObject({ etaSeconds: 4, etaAtLeast: true });
    expect(aggregateDownloads({ active: [a, sampleOf({ totalBytes: 0 })], queuedBytes: [] }).etaSeconds).toBeNull();
    expect(aggregateDownloads({ active: [a, null], queuedBytes: [] }).etaSeconds).toBeNull();
    expect(aggregateDownloads({ active: [], queuedBytes: [] })).toMatchObject({ etaSeconds: null, speedBytesPerSecond: null });
  });

  it('hides the combined time while any download is still measuring but shows the speed of the others', () => {
    const ready = sampleOf();
    const measuring = sampleOf({ sampledSeconds: 1, transferBytes: 1000, bytesDone: 1000, speedBytesPerSecond: 900 });
    const result = aggregateDownloads({ active: [ready, measuring], queuedBytes: [] });
    expect(result.speedBytesPerSecond).toBe(1_000_000);
    expect(result.etaSeconds).toBeNull();
  });
});
