// ./src/lib/utils/updateErrors.ts
/**
 * Turns a raw update or download failure into something a person can act on.
 *
 * Every place that checks for something newer (the app, marker packs, reference databases) used to show the same
 * bare "Could not check for updates", so a person could not tell "you are offline" from "nothing is published yet"
 * from "GitHub refused the request". This classifier keeps the technical detail for support and gives the user a plain
 * reason, what it means for their data, and what to do next. Pure: no I/O, no secrets, nothing is logged here.
 */

export type UpdateSubject = 'app' | 'packs' | 'databases';

export type UpdateErrorKind =
  | 'offline'
  | 'timeout'
  | 'not_published'
  | 'blocked'
  | 'signature'
  | 'server'
  | 'busy'
  | 'unknown';

export interface ClassifiedUpdateError {
  kind: UpdateErrorKind;
  /** Short heading, e.g. "No connection". */
  title: string;
  /** Plain-language reason and next step; safe to show as the main message. */
  message: string;
  /** The original error text (trimmed), for a "Details" disclosure and support. */
  detail: string;
  /** Whether trying again later is a sensible action. */
  retryable: boolean;
}

const SUBJECT_NOUN: Record<UpdateSubject, string> = {
  app: 'app updates',
  packs: 'marker-pack updates',
  databases: 'database updates',
};

const SAFE_TO_KEEP: Record<UpdateSubject, string> = {
  app: 'The version you have keeps working.',
  packs: 'Your current marker packs keep working.',
  databases: 'Your downloaded databases keep working.',
};

function rawText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

/** Collapses whitespace and removes URL query strings (signed download links) so details stay short and tidy. */
function tidy(text: string): string {
  return text
    .replace(/\?[^\s)'"]*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

export function classifyUpdateError(error: unknown, subject: UpdateSubject): ClassifiedUpdateError {
  const detail = tidy(rawText(error));
  const text = detail.toLowerCase();
  const noun = SUBJECT_NOUN[subject];
  const keep = SAFE_TO_KEEP[subject];

  if (/signature|minisign|pubkey|public key|failed signature|hash mismatch|does not match the signed/.test(text)) {
    return {
      kind: 'signature',
      title: 'Update rejected',
      message: `The downloaded ${noun.replace(' updates', '')} update did not pass its safety check, so it was not applied. ${keep} Try again later; if it keeps happening, report it.`,
      detail,
      retryable: true,
    };
  }
  if (/could not fetch a valid release|no published|not published|http 404|status: 404|\b404\b|not found/.test(text)) {
    return {
      kind: 'not_published',
      title: subject === 'packs' ? 'No pack update published yet' : 'Nothing published to check against',
      message: subject === 'packs'
        ? `No marker-pack update has been published yet. ${keep}`
        : `The project has not published a downloadable release at the address this app checks. This is not a problem on your computer. ${keep}`,
      detail,
      retryable: false,
    };
  }
  if (/rate limit|\b429\b|\b403\b|forbidden|access denied/.test(text)) {
    return {
      kind: 'blocked',
      title: 'Request refused',
      message: `The update server refused the request (often a temporary rate limit, or a network filter). Wait a while and try again. ${keep}`,
      detail,
      retryable: true,
    };
  }
  if (/timed out|timeout|deadline/.test(text)) {
    return {
      kind: 'timeout',
      title: 'Took too long',
      message: `The server did not answer in time. Your connection may be slow or busy. Try again in a moment. ${keep}`,
      detail,
      retryable: true,
    };
  }
  if (/error sending request|eai_again|enotfound|econnrefused|econnreset|enetunreach|dns|resolve|connection refused|connection reset|network|offline|unreachable|no route|tls|ssl|certificate|failed to connect|could not reach|dns error/.test(text)) {
    return {
      kind: 'offline',
      title: 'No connection',
      message: `Could not reach the server to check for ${noun}. Check your internet connection (or a VPN or firewall), then try again. Nothing was changed. ${keep}`,
      detail,
      retryable: true,
    };
  }
  if (/\b5\d\d\b|bad gateway|service unavailable|server error|internal error/.test(text)) {
    return {
      kind: 'server',
      title: 'Server problem',
      message: `The update server had a problem. This is usually temporary, so try again later. ${keep}`,
      detail,
      retryable: true,
    };
  }
  if (/busy|in progress|already running|locked|being imported|import/.test(text)) {
    return {
      kind: 'busy',
      title: 'Busy right now',
      message: `Another download or import is running, so the check could not finish. Try again when it is done. ${keep}`,
      detail,
      retryable: true,
    };
  }
  return {
    kind: 'unknown',
    title: 'Check did not finish',
    message: `The check for ${noun} did not finish. Try again; if it keeps failing, open Details and share them with support. ${keep}`,
    detail,
    retryable: true,
  };
}

/** One line for a compact status row: the title, and the reason when there is room. */
export function updateErrorSummary(error: ClassifiedUpdateError): string {
  return error.title;
}
