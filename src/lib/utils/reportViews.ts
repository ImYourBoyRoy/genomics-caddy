// ./src/lib/utils/reportViews.ts
/*
Purpose: The four views of the Report tab. One long page of chapters became four short ones: a first screen that answers
"what matters", then health, then food and movement, then every finding with its sources.
Every chapter (utils/reportChapters.ts) and every element the first screen links to belongs to exactly one view, so a jump
always knows which view to show first.
Outputs: view definitions and pure lookups. No DOM, no storage, no genotype values.
*/

import { nutrientDetailIdPrefix } from './nutrientInsights';
import { REPORT_CHAPTER_IDS, type ReportChapterId } from './reportChapters';

export type ReportViewId = 'overview' | 'health' | 'daily' | 'findings';

export interface ReportViewDefinition {
  id: ReportViewId;
  label: string;
  /** Chapters shown in this view, in reading order. The overview is the first screen and holds none. */
  chapters: readonly ReportChapterId[];
}

export const REPORT_VIEWS: readonly ReportViewDefinition[] = [
  { id: 'overview', label: 'Overview', chapters: [] },
  { id: 'health', label: 'Health & medicines', chapters: ['review', 'health', 'labs'] },
  { id: 'daily', label: 'Food & movement', chapters: ['food', 'movement'] },
  { id: 'findings', label: 'All findings', chapters: ['markers', 'databases', 'reference'] },
];

export const DEFAULT_REPORT_VIEW: ReportViewId = 'overview';

const VIEW_BY_CHAPTER = new Map<ReportChapterId, ReportViewId>(
  REPORT_VIEWS.flatMap((view) => view.chapters.map((chapter) => [chapter, view.id] as const)),
);

export function viewForChapter(id: ReportChapterId): ReportViewId {
  return VIEW_BY_CHAPTER.get(id) ?? DEFAULT_REPORT_VIEW;
}

/** The view that holds an element the first screen links to (a food list, the medicine notes, one nutrient). */
export function viewForTarget(domId: string): ReportViewId {
  if (domId === 'summary-medicine') return 'health';
  if (domId.startsWith('summary-foods-') || domId === 'summary-nutrients' || domId.startsWith(nutrientDetailIdPrefix)) return 'daily';
  const chapter = REPORT_CHAPTER_IDS.find((id) => domId === `report-chapter-${id}`);
  return chapter ? viewForChapter(chapter) : DEFAULT_REPORT_VIEW;
}
