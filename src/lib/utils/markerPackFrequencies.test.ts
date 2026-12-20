import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
Pack data contract for the optional `effect_allele_frequency` field: the public frequency of the allele the engine
COUNTS (the forward-strand effect allele), per population group. These tests guard orientation (a frequency for the
wrong allele would flip a result from rare to common), completeness of the field, and consistency between packs.
They use pack data only: no genotype, profile or private file is read.
*/

interface Frequency {
  populations: Record<string, number>;
  source: string;
  retrieved?: string;
}

interface PackMarker {
  rsid: string;
  gene: string;
  effect_allele: string;
  variant_type?: string;
  expected_plus_alleles?: string[];
  effect_allele_strand_basis?: string;
  effect_allele_strand_evidence?: string;
  effect_allele_frequency?: Frequency;
}

const GROUPS = ['EUR', 'AFR', 'EAS', 'SAS', 'AMR'] as const;
const PACK_DIR = join(__dirname, '..', 'marker-packs');
const RUNTIME_DIR = join(__dirname, '..', '..', '..', 'src-tauri', 'App', 'Data', 'marker-packs');
const COMPLEMENT: Record<string, string> = { A: 'T', C: 'G', G: 'C', T: 'A' };
/** Variant types the engine counts as a single-base allele (callability_rules.json `snp_allele_count`). */
const COUNTED_TYPES = new Set([undefined, 'snp', 'pharmacogenomic_snp']);

type Row = PackMarker & { pack: string };

const manifest = JSON.parse(readFileSync(join(PACK_DIR, 'manifest.json'), 'utf8')) as { packs: Array<{ id: string }> };
const markers: Row[] = manifest.packs.flatMap(({ id }) =>
  (JSON.parse(readFileSync(join(PACK_DIR, `${id}.json`), 'utf8')) as { markers: PackMarker[] }).markers.map((marker) => ({ ...marker, pack: id })),
);

function forwardEffect(marker: PackMarker): string | null {
  const set = marker.expected_plus_alleles;
  const allele = marker.effect_allele.trim().toUpperCase();
  if (!set || allele.length !== 1 || !(allele in COMPLEMENT)) return null;
  if (set.includes(allele)) return allele;
  return set.includes(COMPLEMENT[allele]) ? COMPLEMENT[allele] : null;
}

const isPalindromic = (set: string[] | undefined) =>
  !!set && set.length === 2 && ((set.includes('A') && set.includes('T')) || (set.includes('C') && set.includes('G')));

const withFrequency = markers.filter((marker) => marker.effect_allele_frequency !== undefined);
const firstFor = (rsid: string) => withFrequency.find((marker) => marker.rsid === rsid)?.effect_allele_frequency;

describe('pack effect_allele_frequency data', () => {
  it('is present on most evaluable rows and shaped exactly as the contract says', () => {
    expect(withFrequency.length).toBeGreaterThan(700);
    for (const marker of withFrequency) {
      const frequency = marker.effect_allele_frequency as Frequency;
      const at = `${marker.pack} ${marker.rsid}`;
      expect(Object.keys(frequency.populations).sort(), at).toEqual([...GROUPS].sort());
      for (const group of GROUPS) {
        const value = frequency.populations[group];
        expect(Number.isFinite(value) && value >= 0 && value <= 1, `${at} ${group}`).toBe(true);
      }
      expect(frequency.source.trim().length, at).toBeGreaterThan(0);
      expect(frequency.retrieved, at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Object.keys(frequency).filter((key) => !['populations', 'source', 'retrieved'].includes(key)), at).toEqual([]);
    }
  });

  it('only appears on rows the engine can count, and palindromic rows carry their strand basis', () => {
    for (const marker of withFrequency) {
      const at = `${marker.pack} ${marker.rsid}`;
      expect(forwardEffect(marker), `${at}: forward effect allele`).not.toBeNull();
      expect(COUNTED_TYPES.has(marker.variant_type), `${at}: variant type`).toBe(true);
      if (isPalindromic(marker.expected_plus_alleles)) {
        expect(marker.effect_allele_strand_basis?.trim().length ?? 0, `${at}: strand basis`).toBeGreaterThan(0);
        expect(marker.effect_allele_strand_evidence?.trim().length ?? 0, `${at}: strand evidence`).toBeGreaterThan(0);
      }
    }
  });

  it('never states a frequency on the protected research_found pack', () => {
    expect(withFrequency.filter((marker) => marker.pack === 'research_found')).toEqual([]);
  });

  it('agrees between packs: the same counted allele has the same numbers, the other allele the complement', () => {
    const byRsid = new Map<string, Row[]>();
    for (const marker of withFrequency) byRsid.set(marker.rsid, [...(byRsid.get(marker.rsid) ?? []), marker]);
    for (const [rsid, rows] of byRsid) {
      const [first, ...rest] = rows;
      for (const other of rest) {
        const sameAllele = forwardEffect(first) === forwardEffect(other);
        for (const group of GROUPS) {
          const a = first.effect_allele_frequency!.populations[group];
          const b = other.effect_allele_frequency!.populations[group];
          if (sameAllele) expect(b, `${rsid} ${group} in ${first.pack} vs ${other.pack}`).toBeCloseTo(a, 4);
          else expect(a + b, `${rsid} ${group} (opposite alleles) in ${first.pack} vs ${other.pack}`).toBeCloseTo(1, 1);
        }
      }
    }
  });

  it('matches well-known allele frequencies, which proves the strand and the allele were resolved correctly', () => {
    // HFE C282Y (A, forward) is a northern-European allele, absent in East Asians.
    expect(firstFor('rs1800562')!.populations.EUR).toBeGreaterThan(0.02);
    expect(firstFor('rs1800562')!.populations.EUR).toBeLessThan(0.09);
    expect(firstFor('rs1800562')!.populations.EAS).toBeLessThan(0.005);
    // Factor V Leiden: counted on the opposite strand to the curated letter; a few percent in Europeans at most.
    expect(firstFor('rs6025')!.populations.EUR).toBeLessThan(0.05);
    expect(firstFor('rs6025')!.populations.AFR).toBeLessThan(0.01);
    // Sickle haemoglobin (A/T palindromic, resolved from the protein change) is common only in people of African descent.
    expect(firstFor('rs334')!.populations.AFR).toBeGreaterThan(0.05);
    expect(firstFor('rs334')!.populations.AFR).toBeLessThan(0.15);
    expect(firstFor('rs334')!.populations.EUR).toBeLessThan(0.005);
    // MTHFR C677T (T): about a third of Europeans, fewer in African ancestry.
    expect(firstFor('rs1801133')!.populations.EUR).toBeGreaterThan(0.3);
    expect(firstFor('rs1801133')!.populations.EUR).toBeLessThan(0.45);
    expect(firstFor('rs1801133')!.populations.AFR).toBeLessThan(0.15);
    // ALDH2 rs671 is an East Asian allele only.
    expect(firstFor('rs671')!.populations.EAS).toBeGreaterThan(0.1);
    expect(firstFor('rs671')!.populations.EUR).toBeLessThan(0.005);
  });

  it('leaves only a short, known list of evaluable single-base rows without a frequency', () => {
    // Each of these was omitted on purpose: no public frequency, a multi-allelic site that the verified forward
    // allele set does not describe, or a public frequency that disagrees with many independent studies.
    const knownOmissions = new Set([
      'rs72558186', // no public frequency record
      'rs7212938', // multi-allelic in the public data; forward allele set lists two
      'rs1056836', // public record has no frequency for the counted allele
      'rs10993994', // public record disagrees with 16 independent European studies
      'rs7946', // public record conflicts between studies
      'rs2488401', // public record disagrees with the published study
      'rs9287638', // public record disagrees with the published study
    ]);
    const missing = markers.filter((marker) => {
      if (marker.pack === 'research_found' || marker.effect_allele_frequency !== undefined) return false;
      if (!COUNTED_TYPES.has(marker.variant_type)) return false;
      if (forwardEffect(marker) === null) return false;
      // A palindromic row without a strand basis is not scored, so it has no counted allele to give a frequency for.
      if (isPalindromic(marker.expected_plus_alleles) && !marker.effect_allele_strand_basis) return false;
      return !knownOmissions.has(marker.rsid);
    });
    expect(missing.map((marker) => `${marker.pack} ${marker.rsid}`)).toEqual([]);
  });

  it('keeps the packaged mirror byte-identical for every pack that carries a frequency', () => {
    for (const pack of new Set(withFrequency.map((marker) => marker.pack))) {
      expect(readFileSync(join(RUNTIME_DIR, `${pack}.json`), 'utf8'), pack).toBe(readFileSync(join(PACK_DIR, `${pack}.json`), 'utf8'));
    }
  });
});
