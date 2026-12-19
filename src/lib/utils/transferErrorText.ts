// ./src/lib/utils/transferErrorText.ts
/*
Purpose: Plain wording (about US grade 5-8) for a download that is reconnecting (calm, not an error) or has failed
(an error, with the next step). Pure; the raw technical text is kept for a Details disclosure by the caller.
AGENTS.md rules kept here: never a bare "Could not check", the technical detail stays behind Details, and every
failure says installed data keeps working.
*/

import type { TransferErrorKind } from './referenceInventoryReducer';

export const KEEPS_WORKING = 'What you already have still works.';

export const TRANSFER_ERROR_KINDS: readonly TransferErrorKind[] = [
  'network', 'timeout', 'server', 'rate_limited', 'not_found', 'refused', 'disk_full', 'checksum', 'size_ceiling', 'cancelled', 'other',
];

export function isTransferErrorKind(value: unknown): value is TransferErrorKind {
  return typeof value === 'string' && (TRANSFER_ERROR_KINDS as readonly string[]).includes(value);
}

const FAILURE_TEXT: Record<Exclude<TransferErrorKind, 'cancelled'>, string> = {
  network: 'The connection dropped and the download could not finish. Check your internet, then press Try again.',
  timeout: 'The server took too long to answer. Try again in a moment.',
  server: 'The server had a problem. That is on their side, not yours. Try again later.',
  rate_limited: 'The server asked us to slow down. Wait a few minutes, then try again.',
  not_found: 'The file was not found at its usual address. It may have moved. Try again later; if it keeps happening, open Details.',
  refused: 'The server refused the request. A VPN or network filter may be blocking it. Try another network, or try again later.',
  disk_full: 'There is not enough free disk space. Free some space, then try again.',
  checksum: 'The downloaded file did not pass its check, so it was not used. Try again.',
  size_ceiling: 'The file was much bigger than expected, so the download was stopped to protect your disk. Try again later; if it keeps happening, open Details.',
  other: 'This did not finish. Try again; if it keeps happening, open Details.',
};

/** The line a stopped download shows. Exact wording is part of the product contract. */
export const STOPPED_TEXT = 'Stopped. Your partial download is kept and will resume.';

/** Plain sentence plus next step for a `failed` stage. */
export function failureMessage(kind: TransferErrorKind | null | undefined): string {
  if (kind === 'cancelled') return STOPPED_TEXT;
  return `${FAILURE_TEXT[kind ?? 'other'] ?? FAILURE_TEXT.other} ${KEEPS_WORKING}`;
}

const RETRY_HEAD: Record<TransferErrorKind, string> = {
  network: 'Connection dropped.',
  timeout: 'The server was slow to answer.',
  server: 'The server had a problem.',
  rate_limited: 'The server asked us to slow down.',
  not_found: 'The file was not found yet.',
  refused: 'The server refused the request.',
  disk_full: 'The disk is nearly full.',
  checksum: 'The file did not pass its check.',
  size_ceiling: 'The file was bigger than expected.',
  cancelled: 'Stopped.',
  other: 'Something interrupted the download.',
};

export interface RetryInfo {
  kind: TransferErrorKind | null;
  attempt: number | null;
  maxAttempts: number | null;
  /** Seconds until the next try, already counted down; null when unknown. */
  secondsLeft: number | null;
  /** Percent of the file already saved, when its size is known. */
  resumePercent: number | null;
}

/**
 * One calm line, never an error: "Connection dropped. Reconnecting in 8 s (try 2 of 5) · resuming at 41%".
 * The resume percent is shown only when the total size is known.
 */
export function retryLine(info: RetryInfo): string {
  const head = RETRY_HEAD[info.kind ?? 'other'] ?? RETRY_HEAD.other;
  const when = info.secondsLeft == null
    ? 'Reconnecting'
    : info.secondsLeft <= 0
      ? 'Reconnecting now'
      : `Reconnecting in ${Math.ceil(info.secondsLeft)} s`;
  const tries = info.attempt != null && info.maxAttempts != null ? ` (try ${info.attempt} of ${info.maxAttempts})` : '';
  const resume = info.resumePercent != null ? ` · resuming at ${info.resumePercent}%` : '';
  return `${head} ${when}${tries}${resume}`;
}
