import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getSimpleDirectionLabel, getLaypersonTranslation } from './layperson';
import { isStatelessDirectionLabel } from './actionabilityEngine';

/*
Direction wording for tier A/B and clinically flagged pack rows that used to read "Direction not established".
A row's direction is stated only where its own cited sources and interpretation already state it; the rows below that
still read as unresolved are unresolved on purpose (their own text says so, or only a carrier or conditional state is
sourced) and are pinned here so a later edit cannot change them silently.
*/

const PACK_DIR = join(__dirname, '..', 'marker-packs');
const readPack = (name: string) => JSON.parse(readFileSync(join(PACK_DIR, `${name}.json`), 'utf8')) as { markers: Array<Record<string, any>> };
const row = (pack: string, rsid: string) => {
  const found = readPack(pack).markers.find((marker) => marker.rsid === rsid);
  if (!found) throw new Error(`${pack} ${rsid} missing`);
  return found;
};
type LabelMarker = Parameters<typeof getSimpleDirectionLabel>[0];
type TranslationMarker = Parameters<typeof getLaypersonTranslation>[0];
const labelOf = (pack: string, rsid: string) => {
  const marker = row(pack, rsid);
  return getSimpleDirectionLabel(marker as LabelMarker, getLaypersonTranslation(marker as TranslationMarker));
};

describe('pack rows whose own sources state a direction', () => {
  it('states the CRY1 splice variant direction from its own cited association with familial delayed sleep phase', () => {
    expect(row('sleep', 'CRY1_c.1657+3A>C').interpretation).toContain('is associated with a higher likelihood of delayed sleep phase in families');
    expect(isStatelessDirectionLabel(labelOf('sleep', 'CRY1_c.1657+3A>C'))).toBe(false);
    // The usual caution stays.
    expect(row('sleep', 'CRY1_c.1657+3A>C').interpretation).toContain('requires clinical confirmation');
    expect(row('sleep', 'CRY1_c.1657+3A>C').do_not_claim).toContain('sleep disorder diagnosis without phenotype');
  });

  it('words the Factor V Leiden discovery summary as an association, matching the pack row', () => {
    const catalog = readPack('discovery_catalog').markers.find((marker) => marker.rsid === 'rs6025');
    const packRow = row('cardiovascular', 'rs6025');
    expect(catalog?.description).toBe(packRow.interpretation);
    expect(catalog?.description).toContain('associated with higher venous clot risk');
    expect(catalog?.description).not.toMatch(/\bincreases venous clot risk\b/);
  });
});

describe('pack rows left unresolved on purpose', () => {
  const unresolved: Array<[string, string, string]> = [
    ['metabolic', 'rs11212617', 'its own text says the evidence does not establish a better or worse metformin response'],
    ['muscle_performance_recovery', 'rs17602729', 'its own text says studies show no consistent direction'],
    ['nutrients', 'rs1799945', 'H63D alone has low penetrance; only the compound C282Y/H63D state may add to iron loading'],
    ['longevity_aging_resilience', 'rs1800562', 'its own text says the direction for lifespan or healthspan is unresolved'],
    ['hematology', 'rs334', 'a single copy is a carrier finding; disease needs a second HBB allele, so no single-allele direction is sourced'],
    ['hematology', 'rs33930165', 'a single copy is a carrier finding; disease depends on the other HBB allele'],
  ];
  for (const [pack, rsid, why] of unresolved) {
    it(`${rsid} (${pack}) keeps its unresolved direction: ${why}`, () => {
      expect(row(pack, rsid).effect_direction).toBe('context_dependent');
      expect(isStatelessDirectionLabel(labelOf(pack, rsid))).toBe(true);
    });
  }

  it('never words a one-copy HBB result as disease', () => {
    for (const rsid of ['rs334', 'rs33930165']) {
      const marker = row('hematology', rsid);
      expect(marker.interpretation).toMatch(/carrier finding/);
      expect(marker.do_not_claim.join(' ')).toMatch(/one (?:variant|copy)|single/i);
    }
  });
});
