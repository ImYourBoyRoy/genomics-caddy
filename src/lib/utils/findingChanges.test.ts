import { describe, expect, it } from 'vitest';
import type { FindingChanges } from '../types/genomics';
import { describeFindingChanges, FINDING_CHANGE_LINE_LIMIT } from './findingChanges';

const row = (id: string, gene: string, condition: string, classification: string) => ({ variation_id: id, gene, condition, classification });

describe('finding change wording', () => {
  it('says nothing to compare when no ClinVar refresh has happened', () => {
    expect(describeFindingChanges(null)).toBeNull();
    expect(describeFindingChanges(undefined)).toBeNull();
  });

  it('reports an honest "nothing changed" after a refresh', () => {
    const summary = describeFindingChanges({ compared_with: '2026-01-05T10:00:00Z', new_findings: [], reclassified: [], no_longer_listed: [] });
    expect(summary?.hasChanges).toBe(false);
    expect(summary?.needsAttention).toBe(false);
    expect(summary?.headline).toBe('ClinVar was updated since 2026-01-05. None of your findings changed.');
  });

  it('lists reclassifications first and marks the direction of concern', () => {
    const changes: FindingChanges = {
      compared_with: '2026-01-05',
      reclassified: [
        { variation_id: '1', gene: 'SYNGAP1', condition: 'syndrome', before: 'Uncertain significance', after: 'Likely pathogenic' },
        { variation_id: '2', gene: 'BRCA2', condition: 'cancer', before: 'Pathogenic', after: 'Uncertain significance' },
      ],
      new_findings: [row('3', 'TSC2', 'tuberous sclerosis', 'Pathogenic')],
      no_longer_listed: [row('4', 'CFTR', 'cystic fibrosis', 'Likely pathogenic')],
    };
    const summary = describeFindingChanges(changes)!;
    expect(summary.headline).toBe("Since 2026-01-05, ClinVar's update changed your findings: 2 reclassified, 1 new, 1 no longer listed.");
    expect(summary.lines[0]).toBe('SYNGAP1 · syndrome: Uncertain significance → Likely pathogenic (more concerning)');
    expect(summary.lines[1]).toContain('(less concerning)');
    expect(summary.lines[2]).toBe('New: TSC2 · tuberous sclerosis (Pathogenic)');
    expect(summary.lines[3]).toBe('No longer listed: CFTR · cystic fibrosis (was Likely pathogenic)');
    expect(summary.needsAttention).toBe(true);
  });

  it('does not flag attention for a downgrade or a dropped finding alone', () => {
    const summary = describeFindingChanges({
      compared_with: '2026-01-05',
      reclassified: [{ variation_id: '2', gene: 'BRCA2', condition: 'cancer', before: 'Pathogenic', after: 'Likely benign' }],
      new_findings: [],
      no_longer_listed: [row('4', 'CFTR', 'cf', 'Pathogenic')],
    })!;
    expect(summary.hasChanges).toBe(true);
    expect(summary.needsAttention).toBe(false);
  });

  it('caps long lists and says how many were left out', () => {
    const many = Array.from({ length: FINDING_CHANGE_LINE_LIMIT + 3 }, (_, index) => row(String(index), 'G', 'c', 'Pathogenic'));
    const summary = describeFindingChanges({ compared_with: '2026-01-05', reclassified: [], new_findings: many, no_longer_listed: [] })!;
    expect(summary.lines).toHaveLength(FINDING_CHANGE_LINE_LIMIT + 1);
    expect(summary.lines.at(-1)).toBe('+3 more');
  });
});
