// ./src/lib/utils/geneScreen.ts
/**
 * Plain-language wording and search for the per-gene screen (SYNGAP1, SCN2A, BRCA1 and the other genes the
 * marker packs flag as important but that a consumer SNP file rarely covers).
 *
 * The rule the wording follows: "none found" is never "you do not have it". Most pathogenic variants in these
 * genes are rare, de novo or structural, so each gene states how much of it this file could actually read.
 * Pure functions, no I/O, so every status is unit-tested.
 */

import type { GeneScreen, GeneScreenEntry } from '../types/genomics';

export type GeneScreenTone = 'found' | 'covered' | 'limited' | 'blind';

export interface GeneScreenDescription {
  tone: GeneScreenTone;
  headline: string;
  detail: string;
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString()} ${count === 1 ? one : many}`;
}

/** Share of the gene's known pathogenic variants this file can read, as a whole percent (never 100 unless complete). */
export function coveragePercent(entry: Pick<GeneScreenEntry, 'known_variants' | 'testable_variants'>): number {
  if (entry.known_variants <= 0) return 0;
  const raw = (entry.testable_variants / entry.known_variants) * 100;
  if (entry.testable_variants > 0 && raw < 1) return 1;
  return Math.min(100, Math.round(raw));
}

export function describeGene(entry: GeneScreenEntry): GeneScreenDescription {
  const known = plural(entry.known_variants, 'known pathogenic variant');
  switch (entry.status) {
    case 'variant_found':
      if (entry.carrier_only) {
        return {
          tone: 'found',
          headline: 'Carrier pattern found',
          detail: 'Your file carries one copy of a variant ClinVar classes as pathogenic in a gene where disease needs two copies. That usually has no effect on you, but it matters for family planning. Confirm it with a clinical test.',
        };
      }
      return {
        tone: 'found',
        headline: `${plural(entry.carried_variants, 'variant')} found`,
        detail: 'Your file carries a variant ClinVar classes as pathogenic in this gene. Confirm it with a clinical test before drawing any conclusion.',
      };
    case 'screened':
      return {
        tone: 'covered',
        headline: 'None found',
        detail: `Your file can read ${entry.testable_variants.toLocaleString()} of ${known} (${coveragePercent(entry)}%). None are carried. This lowers but does not rule out a variant; a clinical test is the only way to be sure.`,
      };
    case 'limited':
      return {
        tone: 'limited',
        headline: 'None found, limited view',
        detail: `Your file can read only ${entry.testable_variants.toLocaleString()} of ${known} (${coveragePercent(entry)}%). Not finding one says little. Clinical exome or genome testing reads this gene properly.`,
      };
    case 'not_testable':
      return {
        tone: 'blind',
        headline: 'Not covered by your file',
        detail: `Your file has none of the ${known} for this gene, so this is not a negative result. Clinical exome or genome testing is how this gene is checked.`,
      };
    case 'sequenced':
      return {
        tone: 'covered',
        headline: 'None found in your sequencing',
        detail: `None of the ${known} for this gene is among your file's called variants. That only means something if the assay covered this gene with enough depth, and only large deletions and duplications the file lists are compared, while other copy-number changes and repeat expansions are not detected from a VCF. Check the lab report for coverage.`,
      };
    case 'coverage_unclear':
      return {
        tone: 'blind',
        headline: 'No calls here: coverage unclear',
        detail: `Your file lists no variant calls anywhere in the region of this gene's ${known}. Either the assay did not cover this gene, or your sequence matches the reference there; a variants-only file cannot tell which. That is unusual in a whole genome and common when an exome kit skips a gene. Check the lab report for coverage before reading "none found" as reassuring.`,
      };
    default:
      return {
        tone: 'blind',
        headline: 'Cannot be checked from this file',
        detail: 'ClinVar lists no pathogenic variants for this gene that this kind of file could look for. Copy-number or specialised testing is needed.',
      };
  }
}

/** Entries whose gene symbol or ClinGen condition contains the query (case-insensitive). Empty query keeps all. */
export function filterGeneScreen(entries: GeneScreenEntry[], query: string): GeneScreenEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return entries;
  return entries.filter(
    (entry) =>
      entry.gene.toLowerCase().includes(needle) ||
      entry.conditions.some((condition) => condition.toLowerCase().includes(needle)),
  );
}

export function geneScreenHeadline(screen: GeneScreen): string {
  if (screen.genes_with_findings > 0) {
    return `${plural(screen.genes_with_findings, 'gene')} with a pathogenic variant in your file`;
  }
  return `No pathogenic variants found across ${plural(screen.genes_screened, 'gene')}`;
}

export function geneScreenCaveat(screen: GeneScreen): string {
  if (screen.source === 'sequencing') {
    return 'Your sequencing file is checked against every known pathogenic variant, including insertions and deletions. "None found" is only reassuring where the test covered the gene with enough depth, and only large deletions and duplications the file lists are compared, while other copy-number changes and repeat expansions are not detected. The lab report states the coverage.';
  }
  const blind = screen.genes_not_testable;
  const lead = blind > 0 ? `Your file cannot see any known pathogenic variant in ${blind.toLocaleString()} of these genes. ` : '';
  return `${lead}Rare syndromes such as SYNGAP1-related disorder are usually caused by new, rare or structural changes that consumer DNA files do not capture, so "none found" never rules a syndrome out. Clinical exome or genome testing does.`;
}
