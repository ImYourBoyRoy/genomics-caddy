// ./src/lib/utils/reportChapters.ts
/**
 * Chapter map for the Report tab.
 *
 * The Report used to stack about a dozen blocks and then 24 marker cards in one long scroll. Every block now
 * belongs to exactly one chapter, in reading order: what to act on first, then food, movement and labs, then
 * reference material. A chapter is a collapsible region with a count and one plain sentence saying what it is for.
 *
 * Which block lives in which chapter (every id below is an existing anchor and keeps working):
 *
 * | chapter    | blocks                                                                                          |
 * | ---------- | ----------------------------------------------------------------------------------------------- |
 * | review     | Review first list, "How to use suggestions", "Use your results" jump list (always open)        |
 * | health     | Where your results line up, Hair health, Matched condition context, Allergy & sensitivity      |
 * | food       | Food & supplements (`nutrition-guidance-group`)                                                 |
 * | movement   | Training & recovery (`training-guidance-group`)                                                 |
 * | labs       | Tests to discuss, Medication pathways, Lab follow-ups (`clinical-guidance-group`)               |
 * | databases  | What changed, Gene screen, Genome-wide condition discovery, Public database links              |
 * | markers    | Explore all health areas index, reading controls and filters, every marker section card         |
 * | reference  | Reference data notices, the reference index                                                     |
 *
 * This module is pure: the open/closed state lives in ReportView, which persists it per profile in
 * localStorage (same pattern as the per-section collapse state) through the helpers below.
 */

export const REPORT_CHAPTER_IDS = [
  'review',
  'health',
  'food',
  'movement',
  'labs',
  'databases',
  'markers',
  'reference',
] as const;

export type ReportChapterId = (typeof REPORT_CHAPTER_IDS)[number];

export type ReportChapterOpenState = Record<ReportChapterId, boolean>;

export interface ReportChapterDefinition {
  id: ReportChapterId;
  /** Short label for the sticky navigation chip. */
  navLabel: string;
  /** Heading shown on the chapter. */
  title: string;
  /** One plain sentence (reading level about grade 5-8) saying what the chapter is for. */
  purpose: string;
  /** What the count badge counts, singular and plural. */
  unit: { one: string; other: string };
  /** Review first is the entry point: always open, never collapsible. */
  collapsible: boolean;
  defaultOpen: boolean;
}

export const REPORT_CHAPTERS: readonly ReportChapterDefinition[] = [
  {
    id: 'review',
    navLabel: 'Review first',
    title: 'Review first',
    purpose: 'The results most worth a closer look, in the order to read them.',
    unit: { one: 'result', other: 'results' },
    collapsible: false,
    defaultOpen: true,
  },
  {
    id: 'health',
    navLabel: 'Health & medicines',
    title: 'Health and medicines',
    purpose: 'Health topics your DNA points to, including allergies and medicine safety.',
    unit: { one: 'topic', other: 'topics' },
    collapsible: true,
    defaultOpen: false,
  },
  {
    id: 'food',
    navLabel: 'Food & supplements',
    title: 'Food and supplements',
    purpose: 'Food and supplement ideas that match your DNA, and what to go easy on.',
    unit: { one: 'idea', other: 'ideas' },
    collapsible: true,
    defaultOpen: false,
  },
  {
    id: 'movement',
    navLabel: 'Movement',
    title: 'Movement and recovery',
    purpose: 'Ways to train and recover that fit your DNA and how your body feels.',
    unit: { one: 'area', other: 'areas' },
    collapsible: true,
    defaultOpen: false,
  },
  {
    id: 'labs',
    navLabel: 'Labs & checkups',
    title: 'Labs and checkups',
    purpose: 'Tests and checkups to talk about with your doctor, and medicine topics to ask about.',
    unit: { one: 'item', other: 'items' },
    collapsible: true,
    defaultOpen: false,
  },
  {
    id: 'databases',
    navLabel: 'Databases',
    title: 'Databases and discoveries',
    purpose: 'What public databases say about your markers, and what the whole-genome scan found.',
    unit: { one: 'link', other: 'links' },
    collapsible: true,
    defaultOpen: false,
  },
  {
    id: 'markers',
    navLabel: 'All markers',
    title: 'All markers by area',
    purpose: 'Every marker we checked, grouped by health area, with full detail and evidence.',
    unit: { one: 'marker', other: 'markers' },
    collapsible: true,
    defaultOpen: false,
  },
  {
    id: 'reference',
    navLabel: 'Reference',
    title: 'Reference',
    purpose: 'Sources and data notes behind this report.',
    unit: { one: 'source', other: 'sources' },
    collapsible: true,
    defaultOpen: false,
  },
];

const CHAPTER_BY_ID = new Map<ReportChapterId, ReportChapterDefinition>(
  REPORT_CHAPTERS.map((chapter) => [chapter.id, chapter]),
);

export function isReportChapterId(value: unknown): value is ReportChapterId {
  return typeof value === 'string' && (REPORT_CHAPTER_IDS as readonly string[]).includes(value);
}

export function chapterDefinition(id: ReportChapterId): ReportChapterDefinition {
  return CHAPTER_BY_ID.get(id)!;
}

/** DOM id of the chapter region (the scroll target of the navigation). */
export function chapterDomId(id: ReportChapterId): string {
  return `report-chapter-${id}`;
}

/** DOM id of the chapter's collapsible body (`aria-controls` target). */
export function chapterBodyId(id: ReportChapterId): string {
  return `report-chapter-body-${id}`;
}

export function chapterCountLabel(id: ReportChapterId, count: number): string {
  const unit = chapterDefinition(id).unit;
  return `${count.toLocaleString('en-US')} ${count === 1 ? unit.one : unit.other}`;
}

/** Existing anchor ids that live inside a chapter other than the markers one. */
const ANCHOR_CHAPTERS: Readonly<Record<string, ReportChapterId>> = {
  'allergy-guidance-group': 'health',
  'nutrition-guidance-group': 'food',
  'training-guidance-group': 'movement',
  'clinical-guidance-group': 'labs',
  'lab-followups-card': 'labs',
  'health-area-index-title': 'markers',
};

const PREFIX_CHAPTERS: readonly (readonly [string, ReportChapterId])[] = [
  ['report-section-', 'markers'],
  ['section-body-', 'markers'],
  ['variant-', 'markers'],
  ['reference-', 'reference'],
];

/**
 * Which chapter holds the element with this id, or null for an unknown id. Used to open the right chapter before
 * scrolling to an anchor ("View DNA basis", "Full lab list", guidance links, Plan "View proof").
 */
export function chapterForElementId(elementId: string): ReportChapterId | null {
  const id = elementId.replace(/^#/, '');
  if (isReportChapterId(id)) return id;
  if (id.startsWith('report-chapter-body-')) {
    const chapter = id.slice('report-chapter-body-'.length);
    return isReportChapterId(chapter) ? chapter : null;
  }
  if (id.startsWith('report-chapter-')) {
    const chapter = id.slice('report-chapter-'.length);
    return isReportChapterId(chapter) ? chapter : null;
  }
  const exact = ANCHOR_CHAPTERS[id];
  if (exact) return exact;
  for (const [prefix, chapter] of PREFIX_CHAPTERS) {
    if (id.startsWith(prefix)) return chapter;
  }
  return null;
}

export function defaultChapterOpen(): ReportChapterOpenState {
  return Object.fromEntries(
    REPORT_CHAPTERS.map((chapter) => [chapter.id, chapter.defaultOpen]),
  ) as ReportChapterOpenState;
}

/** Versioned like the section keys so an older preference shape can never reopen a long page by surprise. */
export function chapterStorageKey(sampleId: number): string {
  return `report-chapters-v1-${sampleId}`;
}

/** Tolerant parse: unknown ids and non-boolean values are ignored; Review first always stays open. */
export function parseChapterOpen(raw: string | null | undefined): ReportChapterOpenState {
  const state = defaultChapterOpen();
  if (!raw) return state;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const chapter of REPORT_CHAPTERS) {
        const value = (parsed as Record<string, unknown>)[chapter.id];
        if (chapter.collapsible && typeof value === 'boolean') state[chapter.id] = value;
      }
    }
  } catch {
    // A damaged preference falls back to the defaults.
  }
  return state;
}

export function readChapterOpen(
  storage: Pick<Storage, 'getItem'>,
  sampleId: number,
): ReportChapterOpenState {
  try {
    return parseChapterOpen(storage.getItem(chapterStorageKey(sampleId)));
  } catch {
    return defaultChapterOpen();
  }
}

export function writeChapterOpen(
  storage: Pick<Storage, 'setItem'>,
  sampleId: number,
  state: ReportChapterOpenState,
): void {
  try {
    const collapsible = Object.fromEntries(
      REPORT_CHAPTERS.filter((chapter) => chapter.collapsible).map((chapter) => [chapter.id, state[chapter.id]]),
    );
    storage.setItem(chapterStorageKey(sampleId), JSON.stringify(collapsible));
  } catch {
    // The in-memory state remains usable when localStorage is unavailable.
  }
}

/** Same state with one chapter set. A non-collapsible chapter stays open. */
export function withChapterOpen(
  state: ReportChapterOpenState,
  id: ReportChapterId,
  open: boolean,
): ReportChapterOpenState {
  return { ...state, [id]: chapterDefinition(id).collapsible ? open : true };
}

/** Same state with every collapsible chapter opened or closed (Review first is never closed). */
export function withAllChapters(state: ReportChapterOpenState, open: boolean): ReportChapterOpenState {
  const next = { ...state };
  for (const chapter of REPORT_CHAPTERS) next[chapter.id] = chapter.collapsible ? open : true;
  return next;
}

/** Every chapter open, used while printing so nothing is left behind a collapsed heading. */
export function allChaptersOpen(): ReportChapterOpenState {
  return withAllChapters(defaultChapterOpen(), true);
}

/** True when every chapter in `ids` that can collapse is open (drives the Expand all / Collapse all label). */
export function allCollapsibleOpen(
  state: ReportChapterOpenState,
  ids: readonly ReportChapterId[] = REPORT_CHAPTER_IDS,
): boolean {
  return ids.every((id) => !chapterDefinition(id).collapsible || state[id]);
}

export interface ReportChapterSummary extends ReportChapterDefinition {
  /** Null means "no number to show" (nothing countable). */
  count: number | null;
}

/**
 * The chapters to show, in reading order, with their counts. A chapter whose `present` entry is false is dropped
 * (for example Food when this profile has no nutrition guidance); chapters without an entry are kept.
 */
export function buildChapterList(
  counts: Partial<Record<ReportChapterId, number | null>>,
  present: Partial<Record<ReportChapterId, boolean>> = {},
): ReportChapterSummary[] {
  return REPORT_CHAPTERS.filter((chapter) => present[chapter.id] !== false).map((chapter) => ({
    ...chapter,
    count: counts[chapter.id] ?? null,
  }));
}
