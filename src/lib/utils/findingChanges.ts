import type { FindingChangeRow, FindingChanges, ReclassifiedFindingRow } from '../types/genomics';

/**
 * Plain-language wording for "what changed since last time". ClinVar reclassifies variants every month, so a finding
 * can change meaning without the person's DNA changing. One model feeds the on-screen panel and the clinician handoff
 * so the two never disagree.
 */

export const FINDING_CHANGE_LINE_LIMIT = 6;

export interface FindingChangeSummary {
  headline: string;
  /** Short, ordered lines: reclassified first (most important), then new, then no longer listed. */
  lines: string[];
  hasChanges: boolean;
  /** At least one finding became more concerning or newly appeared. Drives emphasis, never alarm. */
  needsAttention: boolean;
}

/** Concern order of ClinVar's germline classifications; unknown wording ranks as uncertain. */
function concernRank(classification: string): number {
  const text = classification.toLowerCase();
  if (/likely benign/.test(text)) return 1;
  if (/benign/.test(text)) return 0;
  if (/likely pathogenic/.test(text)) return 3;
  if (/pathogenic/.test(text)) return 4;
  return 2;
}

function label(row: { gene: string; condition: string }): string {
  const gene = row.gene.trim() || 'Gene not recorded';
  const condition = row.condition.trim();
  return condition ? `${gene} · ${condition}` : gene;
}

function reclassifiedLine(row: ReclassifiedFindingRow): string {
  const rank = concernRank(row.after) - concernRank(row.before);
  const direction = rank > 0 ? ' (more concerning)' : rank < 0 ? ' (less concerning)' : '';
  return `${label(row)}: ${row.before || 'unrecorded'} → ${row.after || 'unrecorded'}${direction}`;
}

function newLine(row: FindingChangeRow): string {
  return `New: ${label(row)}${row.classification ? ` (${row.classification})` : ''}`;
}

function droppedLine(row: FindingChangeRow): string {
  return `No longer listed: ${label(row)}${row.classification ? ` (was ${row.classification})` : ''}`;
}

function capped(lines: string[], limit: number): string[] {
  return lines.length <= limit ? lines : [...lines.slice(0, limit), `+${lines.length - limit} more`];
}

function dateOf(value: string): string {
  return value.slice(0, 10) || 'your earlier report';
}

/** `null` when no ClinVar refresh has happened since the first report (nothing to compare yet). */
export function describeFindingChanges(changes: FindingChanges | null | undefined): FindingChangeSummary | null {
  if (!changes) return null;
  const since = dateOf(changes.compared_with);
  const counts = [
    changes.reclassified.length ? `${changes.reclassified.length} reclassified` : '',
    changes.new_findings.length ? `${changes.new_findings.length} new` : '',
    changes.no_longer_listed.length ? `${changes.no_longer_listed.length} no longer listed` : '',
  ].filter(Boolean);
  if (counts.length === 0) {
    return {
      headline: `ClinVar was updated since ${since}. None of your findings changed.`,
      lines: [],
      hasChanges: false,
      needsAttention: false,
    };
  }
  const attention =
    changes.new_findings.length > 0 ||
    changes.reclassified.some((row) => concernRank(row.after) > concernRank(row.before));
  return {
    headline: `Since ${since}, ClinVar's update changed your findings: ${counts.join(', ')}.`,
    lines: [
      ...capped(changes.reclassified.map(reclassifiedLine), FINDING_CHANGE_LINE_LIMIT),
      ...capped(changes.new_findings.map(newLine), FINDING_CHANGE_LINE_LIMIT),
      ...capped(changes.no_longer_listed.map(droppedLine), FINDING_CHANGE_LINE_LIMIT),
    ],
    hasChanges: true,
    needsAttention: attention,
  };
}

/** Said once under any change list so a downgrade is never read as proof the earlier result was wrong. */
export const FINDING_CHANGES_CAVEAT =
  'ClinVar changes as laboratories submit new evidence. A change here reflects ClinVar, not your DNA. Discuss any change with a genetic counselor or clinician before acting on it.';
