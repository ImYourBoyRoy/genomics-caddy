// ./src/lib/utils/reportReferenceScope.ts
import type { ReportReference } from './reportReferences';

/**
 * Markdown exports are read by people and chat models, so a finding lists its
 * strongest sources and says how many more exist. The JSON export keeps every
 * reference. Annotation provenance (gene models, allele-frequency releases) is
 * not evidence for a claim and is left out of the Markdown.
 */
export type ReferenceClass = 'curated' | 'clinical' | 'gwas' | 'provenance';

export const MARKDOWN_REFERENCE_CAPS = { clinical: 2, gwas: 1 } as const;

export function classifyReference(reference: Pick<ReportReference, 'organization'>): ReferenceClass {
  const organization = reference.organization.trim().toLowerCase();
  if (/^(mane|gnomad)/.test(organization)) return 'provenance';
  if (organization.startsWith('gwas')) return 'gwas';
  if (/^(clinvar|clingen|clinpgx|pharmgkb)/.test(organization)) return 'clinical';
  return 'curated';
}

const ID_LINE = /^(\s*- (?:Reference IDs|References): )(.+)$/gm;

/** Rewrite every "Reference IDs:" / "References:" line to the capped, evidence-first list. */
export function scopeReferenceLines(content: string, referencesById: ReadonlyMap<string, ReportReference>): string {
  return content.replace(ID_LINE, (line, prefix: string, list: string) => {
    const ids = list.split(',').map((id) => id.trim()).filter((id) => /^REF-[A-F0-9]{8}$/.test(id));
    if (ids.length === 0) return line;

    const kept: string[] = [];
    const used = { clinical: 0, gwas: 0 };
    for (const id of ids) {
      const reference = referencesById.get(id);
      const kind = reference ? classifyReference(reference) : 'curated';
      if (kind === 'provenance') continue;
      if (kind === 'curated') {
        kept.push(id);
      } else if (used[kind] < MARKDOWN_REFERENCE_CAPS[kind]) {
        used[kind] += 1;
        kept.push(id);
      }
    }
    const omitted = ids.length - kept.length;
    if (kept.length === 0) return `${prefix}Catalog records only (full list in the JSON export)`;
    return `${prefix}${kept.join(', ')}${omitted > 0 ? ` (+${omitted} more in the JSON export)` : ''}`;
  });
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** One line per source; fields that only repeat the title or a pipeline string are dropped. */
export function formatReferenceLine(reference: ReportReference): string {
  const title = oneLine(reference.title);
  const parts = [title];
  const organization = oneLine(reference.organization);
  if (organization && organization !== 'Not specified' && organization !== title) parts.push(organization);
  const date = oneLine(reference.date);
  if (date && date !== 'Local catalog record' && date !== 'Date not recorded') parts.push(date);
  const role = oneLine(reference.evidenceRole);
  if (role && role !== 'Catalog evidence' && role !== 'Evidence not recorded' && role !== title) parts.push(role);
  const link = reference.url ? ` <${reference.url}>` : '';
  return `- **${reference.id}** — ${parts.join(' · ')}${link}`;
}
