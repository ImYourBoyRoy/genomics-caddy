// ./src/lib/utils/consultationLabel.ts
/**
 * Readable, distinct labels for the consultation history rail.
 *
 * New consultations are auto-titled "Consultation with <name> - <date> <time>", so two of them
 * look identical in a list. The rail shows the date and time on its own first line and a short
 * preview of the first question on the second line instead. A title the reader typed is kept.
 * Presentation only: stored titles are never rewritten.
 */

import type { ChatMessage } from '../types/agent';

export interface ConsultationLabelInput {
  title: string;
  timestamp: number;
  messages: ChatMessage[];
}

export interface ConsultationLabel {
  /** First line: the date and time (auto-titled) or the reader's own title. */
  primary: string;
  /** Second line: a preview of the first question, the date (custom title) or "No questions yet". */
  secondary: string;
  /** True when the stored title is the auto-generated one. */
  autoTitled: boolean;
}

const AUTO_TITLE = /^Consultation with .+ - .+$/;
const PREVIEW_CHARS = 56;

export function isAutoConsultationTitle(title: string): boolean {
  return AUTO_TITLE.test(title.trim());
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "Today, 11:31 AM", "Yesterday, 10:35 AM" or "Dec 18, 10:35 AM". Empty when the time is unknown. */
export function formatConsultationWhen(timestamp: number, now: Date = new Date(), locale?: string): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
  const date = new Date(timestamp);
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date);
  const dayDiff = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (dayDiff === 0) return `Today, ${time}`;
  if (dayDiff === 1) return `Yesterday, ${time}`;
  const day = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date);
  return `${day}, ${time}`;
}

function firstQuestionPreview(messages: ChatMessage[]): string {
  const first = messages.find((m) => m.role === 'user' && m.content.trim());
  if (!first) return '';
  const text = first.content.replace(/\s+/g, ' ').trim();
  return text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS - 1).trimEnd()}…` : text;
}

export function consultationLabel(
  session: ConsultationLabelInput,
  now: Date = new Date(),
  locale?: string,
): ConsultationLabel {
  const when = formatConsultationWhen(session.timestamp, now, locale);
  const autoTitled = isAutoConsultationTitle(session.title);
  if (!autoTitled) {
    return { primary: session.title.trim() || 'Untitled consultation', secondary: when, autoTitled };
  }
  return {
    primary: when || 'Consultation',
    secondary: firstQuestionPreview(session.messages) || 'No questions yet',
    autoTitled,
  };
}
