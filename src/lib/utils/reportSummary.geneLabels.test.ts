// ./src/lib/utils/reportSummary.geneLabels.test.ts
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  displayGenes,
  KNOWN_PSEUDOGENE_SYMBOLS,
  REAL_GENES_LIKE_PSEUDOGENES,
} from './reportSummaryWording';

const PACK_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'marker-packs');
const manifest = JSON.parse(readFileSync(join(PACK_DIR, 'manifest.json'), 'utf8')) as { packs: Array<{ id: string }> };
const SHAPE = /^[A-Z][A-Z0-9]{2,}P\d{1,3}$/;

/** Every symbol a pack puts in a gene label that looks like "parent gene + P + digits". */
function packSymbolsOfPseudogeneShape(): Set<string> {
  const found = new Set<string>();
  for (const { id } of manifest.packs) {
    const pack = JSON.parse(readFileSync(join(PACK_DIR, `${id}.json`), 'utf8')) as { markers?: Array<{ gene?: string }> };
    for (const marker of pack.markers ?? []) {
      for (const token of String(marker.gene ?? '').split(/[\s,;|/()-]+/)) {
        if (SHAPE.test(token)) found.add(token);
      }
    }
  }
  return found;
}

describe('gene labels: real genes that end like pseudogenes', () => {
  it('lists every pack symbol of that shape as either a real gene or a known pseudogene', () => {
    const unknown = [...packSymbolsOfPseudogeneShape()].filter(
      (symbol) => !REAL_GENES_LIKE_PSEUDOGENES.has(symbol) && !KNOWN_PSEUDOGENE_SYMBOLS.has(symbol) && !/^RN7S/.test(symbol),
    );
    expect(unknown, 'classify these symbols in reportSummaryWording.ts').toEqual([]);
  });

  it('keeps a real gene beside a catalog label and drops the pseudogene', () => {
    expect(displayGenes(['10q21 (ALDH7A1P4 - BRIP1)'])).toEqual(['BRIP1']);
    expect(displayGenes(['FOXP3 region (Catalog: PRDX4P1)'])).toEqual(['FOXP3']);
    expect(displayGenes(['TNFAIP3 - ZNF646P1'])).toEqual(['TNFAIP3']);
    expect(displayGenes(['GSTP1 - CISD1P1'])).toEqual(['GSTP1']);
  });

  it('never lists a gene as both real and pseudogene', () => {
    for (const symbol of REAL_GENES_LIKE_PSEUDOGENES) expect(KNOWN_PSEUDOGENE_SYMBOLS.has(symbol)).toBe(false);
  });
});
