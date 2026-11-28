import { describe, expect, it } from 'vitest';
import {
  classifyReference,
  formatReferenceLine,
  scopeReferenceLines,
} from './reportReferenceScope';
import type { ReportReference } from './reportReferences';

function ref(id: string, organization: string, overrides: Partial<ReportReference> = {}): ReportReference {
  return {
    id,
    title: `Title ${id}`,
    organization,
    date: 'Local catalog record',
    evidenceRole: 'Catalog evidence',
    url: null,
    ...overrides,
  };
}

const refs = [
  ref('REF-00000001', 'Example guideline', { date: '2026-06-07', evidenceRole: 'Peer-reviewed Paper' }),
  ref('REF-00000002', 'ClinVar'),
  ref('REF-00000003', 'ClinGen'),
  ref('REF-00000004', 'ClinPGx'),
  ref('REF-00000005', 'GWAS'),
  ref('REF-00000006', 'GWAS'),
  ref('REF-00000007', 'MANE'),
  ref('REF-00000008', 'gnomAD'),
];
const byId = new Map(refs.map((reference) => [reference.id, reference]));

describe('reference scoping for Markdown exports', () => {
  it('classifies evidence sources apart from annotation provenance', () => {
    expect(classifyReference(refs[0])).toBe('curated');
    expect(classifyReference(refs[1])).toBe('clinical');
    expect(classifyReference(refs[4])).toBe('gwas');
    expect(classifyReference(refs[6])).toBe('provenance');
    expect(classifyReference(refs[7])).toBe('provenance');
  });

  it('keeps curated sources, caps database records, drops provenance, and says how many more exist', () => {
    const line = `- Reference IDs: ${refs.map((reference) => reference.id).join(', ')}`;
    const scoped = scopeReferenceLines(line, byId);

    expect(scoped).toContain('REF-00000001');
    expect(scoped).toContain('REF-00000002');
    expect(scoped).toContain('REF-00000003');
    expect(scoped).not.toContain('REF-00000004');
    expect(scoped).toContain('REF-00000005');
    expect(scoped).not.toContain('REF-00000006');
    expect(scoped).not.toContain('REF-00000007');
    expect(scoped).not.toContain('REF-00000008');
    expect(scoped).toContain('(+4 more in the JSON export)');
  });

  it('does not claim a finding has no sources when only catalog provenance exists', () => {
    const scoped = scopeReferenceLines('- Reference IDs: REF-00000007, REF-00000008', byId);
    expect(scoped).toBe('- Reference IDs: Catalog records only (full list in the JSON export)');
  });

  it('leaves lines without reference IDs untouched', () => {
    expect(scopeReferenceLines('- Reference IDs: None recorded', byId)).toBe('- Reference IDs: None recorded');
    expect(scopeReferenceLines('- Evidence: Tier B', byId)).toBe('- Evidence: Tier B');
  });

  it('formats one compact line per source without repeating the title or pipeline text', () => {
    const line = formatReferenceLine(ref('REF-0000000A', 'Release 4.1.1', {
      title: 'Release 4.1.1',
      date: 'Local catalog record',
      evidenceRole: 'Catalog evidence',
      url: 'https://example.test/x',
    }));
    expect(line).toBe('- **REF-0000000A** — Release 4.1.1 <https://example.test/x>');
    expect(line.split('\n')).toHaveLength(1);
  });
});
