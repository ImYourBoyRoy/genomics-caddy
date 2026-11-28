import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
Regression tests for effect alleles that were curated backwards and later corrected against primary sources
(GWAS Catalog, CPIC, ClinVar, dbSNP). Alleles are checked in forward-strand terms, as the engine counts them.
*/

interface PackMarker {
  rsid: string;
  gene: string;
  variant_name?: string;
  effect_allele: string;
  effect_direction: string;
  evidence_tier?: string;
  clinical_confirmation_required?: boolean;
  expected_plus_alleles?: string[];
}

const PACK_DIR = join(__dirname, '..', 'marker-packs');
const COMPLEMENT: Record<string, string> = { A: 'T', C: 'G', G: 'C', T: 'A' };

function loadMarkers(): Array<PackMarker & { pack: string }> {
  const manifest = JSON.parse(readFileSync(join(PACK_DIR, 'manifest.json'), 'utf8')) as { packs: Array<{ id: string }> };
  return manifest.packs.flatMap(({ id }) =>
    (JSON.parse(readFileSync(join(PACK_DIR, `${id}.json`), 'utf8')) as { markers: PackMarker[] }).markers.map((marker) => ({ ...marker, pack: id })),
  );
}

/** The forward-strand allele the engine counts: the curated letter if it is in the plus set, else its complement. */
function forwardEffect(marker: PackMarker): string | null {
  const set = marker.expected_plus_alleles;
  const allele = marker.effect_allele.toUpperCase();
  if (!set || allele.length !== 1 || !(allele in COMPLEMENT)) return null;
  if (set.includes(allele)) return allele;
  return set.includes(COMPLEMENT[allele]) ? COMPLEMENT[allele] : null;
}

const markers = loadMarkers();
const entriesFor = (rsid: string) => markers.filter((marker) => marker.rsid === rsid);

describe('corrected effect alleles', () => {
  const expected: Array<[string, string, string]> = [
    ['rs10494366', 'G', 'NOS1AP G lengthens QT'],
    ['rs10741657', 'G', 'CYP2R1 G lowers 25(OH)D'],
    ['rs12785878', 'G', 'DHCR7 G lowers 25(OH)D'],
    ['rs2237897', 'T', 'KCNQ1 T is the protective allele'],
    ['rs1056836', 'C', 'CYP1B1 C encodes Val432'],
    ['rs2104772', 'A', 'TNC A is the reported tendinopathy allele'],
    ['rs9923231', 'T', 'VKORC1 T is the warfarin-sensitivity allele on the forward strand'],
    ['rs147390019', 'A', 'NUDT15*4 is the forward A allele'],
  ];
  it.each(expected)('%s counts forward allele %s (%s)', (rsid, allele) => {
    const entries = entriesFor(rsid);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) expect(forwardEffect(entry), `${entry.pack}:${rsid}`).toBe(allele);
  });

  it('writes the VKORC1 allele set on the forward strand', () => {
    for (const entry of entriesFor('rs9923231')) expect([...(entry.expected_plus_alleles ?? [])].sort()).toEqual(['C', 'T']);
  });

  it('treats KCNQ1 rs2237897 as protective because the risk allele is near-universal in Europeans', () => {
    for (const entry of entriesFor('rs2237897')) expect(entry.effect_direction).toBe('protective');
  });

  it('labels the NUDT15 and ESR1 markers with their real names', () => {
    expect(entriesFor('rs147390019')[0].variant_name).toMatch(/NUDT15\*4/);
    expect(entriesFor('rs186364861')[0].variant_name).toMatch(/NUDT15\*5/);
    expect(entriesFor('rs1801132').every((entry) => !/pvu?ll/i.test(entry.variant_name ?? ''))).toBe(true);
  });

  it('does not ask for clinical confirmation of BRCA2 K3326X, which the ENIGMA expert panel classifies as benign', () => {
    for (const entry of entriesFor('rs11571833')) expect(entry.clinical_confirmation_required).toBe(false);
  });
});

describe('cross-pack consistency', () => {
  it('counts the same forward allele wherever a marker makes a directional (risk or protective) claim', () => {
    const byRsid = new Map<string, Set<string>>();
    for (const marker of markers) {
      if (!['risk', 'protective'].includes(marker.effect_direction)) continue;
      const allele = forwardEffect(marker);
      if (!allele) continue;
      byRsid.set(marker.rsid, (byRsid.get(marker.rsid) ?? new Set()).add(`${marker.effect_direction}:${allele}`));
    }
    const conflicts = [...byRsid].filter(([, values]) => {
      const alleles = new Set([...values].map((value) => value.split(':')[1]));
      return alleles.size > 1;
    });
    expect(conflicts.map(([rsid]) => rsid)).toEqual([]);
  });
});
