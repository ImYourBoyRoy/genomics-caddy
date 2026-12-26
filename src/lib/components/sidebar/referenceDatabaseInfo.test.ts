import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REFERENCE_CATALOG_IDS } from '../../utils/primaryCatalogs';
import { REFERENCE_DATABASES, STATE_CHIP, type DatabaseState } from './referenceDatabases';
import {
  attentionChip,
  DATABASE_INFO_IDS,
  EXTRA_ASSET_INFO_IDS,
  FALLBACK_INFO,
  INFO_SENTENCE_LABELS,
  REFERENCE_DATABASE_INFO,
  referenceInfoFor,
  stateExplanation,
  type StateExplanationContext,
} from './referenceDatabaseInfo';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// Words a reader at grade 5 to 8 should not meet in the three sentences. Product names stay in `technical`, not here.
const JARGON =
  /\b(alleles?|SNPs?|rsIDs?|phenotypes?|genotypes?|loci|locus|haplotypes?|diplotypes?|assembl(?:y|ies)|GRCh\d+|hg\d+|VCF|schema|tokens?|indexe[sd]|indexing|vectors?|pharmacogen\w*|genomic|genome-wide|annotations?|transcripts?|centromere|nucleotides?|polymorphisms?|alleles)\b/i;
// No result, cure, diagnosis or advice claims in the about copy.
const CLAIMS = /\b(diagnos\w*|cure[sd]?|prevent\w*|treat\w*|dose|dosage|you will|you have|you are at risk|guarantee\w*)\b/i;

function sentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).filter(Boolean);
}

function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Flesch-Kincaid grade, the same rough measure the other copy tests use. */
function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return w ? 1 : 0;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

function grade(text: string): number {
  const sents = sentences(text);
  const tokens = text.split(/\s+/).filter((token) => /[a-z]/i.test(token));
  const totalSyllables = tokens.reduce((sum, token) => sum + syllables(token), 0);
  return 0.39 * (tokens.length / sents.length) + 11.8 * (totalSyllables / tokens.length) - 15.59;
}

const ALL_IDS = [...DATABASE_INFO_IDS, ...EXTRA_ASSET_INFO_IDS];

describe('reference database info: coverage', () => {
  it('has copy for every sidebar database id, in the same order as the list', () => {
    expect([...DATABASE_INFO_IDS]).toEqual(REFERENCE_DATABASES.map((db) => db.id));
    for (const db of REFERENCE_DATABASES) expect(referenceInfoFor(db.id), db.id).toBe(REFERENCE_DATABASE_INFO[db.id as keyof typeof REFERENCE_DATABASE_INFO]);
  });

  it('also covers the liftover chain, the gnomAD indexes and the tier-2 locus index, with the backend asset ids', () => {
    expect([...EXTRA_ASSET_INFO_IDS]).toEqual(['liftover_chain', 'gnomad_index_manifest', 'tier2_variant_locus']);
    const manifest = read('../../../../src-tauri/src/offline/manifest.rs');
    for (const id of EXTRA_ASSET_INFO_IDS) expect(manifest, id).toContain(`"${id}"`);
    // The downloadable catalog ids are all covered by a database that has copy.
    const covered = new Set(REFERENCE_DATABASES.flatMap((db) => [...db.assets]));
    for (const id of REFERENCE_CATALOG_IDS) expect(covered.has(id), id).toBe(true);
  });

  it('knows nothing about an unknown id, and the fallback has no empty claims', () => {
    expect(referenceInfoFor('nope')).toBeNull();
    expect(referenceInfoFor('toString')).toBeNull();
    expect(FALLBACK_INFO.adds).toBe('');
    expect(FALLBACK_INFO.without).toBe('');
  });
});

describe('reference database info: plain copy', () => {
  const entries = ALL_IDS.map((id) => [id, REFERENCE_DATABASE_INFO[id]] as const);

  it('gives every id the three sentences and a source, each starting as asked', () => {
    for (const [id, info] of entries) {
      for (const key of ['what', 'adds', 'without'] as const) {
        expect(info[key].length, `${id}.${key}`).toBeGreaterThan(10);
        expect(info[key].trim(), `${id}.${key}`).toBe(info[key]);
        expect(info[key].endsWith('.'), `${id}.${key}`).toBe(true);
      }
      expect(info.without.startsWith('Without it'), id).toBe(true);
      expect(info.adds.startsWith('Lets '), id).toBe(true);
      expect(info.sourceName.length, id).toBeGreaterThan(3);
    }
    expect(INFO_SENTENCE_LABELS).toEqual({ what: 'What it is', adds: 'What it adds to your report', without: 'Without it' });
  });

  it('keeps every sentence short and every field to a few sentences', () => {
    for (const [id, info] of entries) {
      for (const key of ['what', 'adds', 'without'] as const) {
        const list = sentences(info[key]);
        expect(list.length, `${id}.${key}`).toBeLessThanOrEqual(2);
        for (const sentence of list) expect(words(sentence), `${id}.${key}: ${sentence}`).toBeLessThanOrEqual(20);
      }
    }
  });

  it('uses no jargon and makes no result, cure, diagnosis or dose claim', () => {
    for (const [id, info] of entries) {
      const text = [info.what, info.adds, info.without].join(' ');
      expect(text, id).not.toMatch(JARGON);
      expect(text, id).not.toMatch(CLAIMS);
      expect(text, id).not.toMatch(/\d{3,}/);
    }
  });

  it('reads at about grade 8 or lower overall', () => {
    const all = entries.flatMap(([, info]) => [info.what, info.adds, info.without]).join(' ');
    expect(grade(all)).toBeLessThanOrEqual(8);
  });

  it('says the liftover chain is required and the profile index is private, and never invents a count', () => {
    expect(REFERENCE_DATABASE_INFO.liftover_chain.without).toContain('required');
    expect(REFERENCE_DATABASE_INFO.tier2_variant_locus.sourceName).toContain('this computer');
  });
});

describe('state explanations', () => {
  const ctx = (over: Partial<StateExplanationContext> = {}): StateExplanationContext => ({
    hasError: false,
    missingCount: 0,
    cancelled: false,
    downloadSize: null,
    stoppedText: 'Stopped.',
    ...over,
  });
  const STATES = Object.keys(STATE_CHIP) as DatabaseState[];

  it('names the next button for every state that needs one', () => {
    expect(stateExplanation('not_downloaded', ctx({ downloadSize: 'about 74 MB' }))).toBe('Not on this computer yet. Press Download to get it (about 74 MB).');
    expect(stateExplanation('partial', ctx({ missingCount: 1 }))).toContain('Press Finish download');
    expect(stateExplanation('partial', ctx({ missingCount: 2 }))).toContain('Some files are still missing');
    expect(stateExplanation('needs_attention', ctx())).toBe('The file is downloaded but not sorted yet. Press Index now (takes a few minutes).');
    expect(stateExplanation('update_available', ctx())).toContain('keeps working');
    expect(stateExplanation('update_available', ctx())).toContain('Press Update');
    expect(stateExplanation('ready', ctx())).toContain('ready');
  });

  it('leaves busy states to the live progress and a failure to the failure box', () => {
    for (const state of ['queued', 'downloading', 'retrying', 'indexing', 'deleting'] as const) expect(stateExplanation(state, ctx())).toBe('');
    for (const state of STATES) expect(stateExplanation(state, ctx({ hasError: true }))).toBe('');
  });

  it('keeps a stopped download as a calm note', () => {
    expect(stateExplanation('partial', ctx({ cancelled: true }))).toBe('Stopped.');
    expect(stateExplanation('ready', ctx({ cancelled: true }))).toContain('ready');
  });

  it('uses plain, short, jargon-free sentences', () => {
    for (const state of STATES) {
      const text = stateExplanation(state, ctx({ missingCount: 2, downloadSize: 'about 74 MB' }));
      for (const sentence of sentences(text)) expect(words(sentence), sentence).toBeLessThanOrEqual(20);
      expect(text).not.toMatch(JARGON);
      expect(text).not.toMatch(CLAIMS);
    }
  });

  it('writes the chips in words: Needs sorting when only the sorting is left, Problem when it failed', () => {
    expect(attentionChip(false)).toBe('Needs sorting');
    expect(attentionChip(true)).toBe('Problem');
    expect(STATE_CHIP.ready.label).toBe('Ready');
    expect(STATE_CHIP.not_downloaded.label).toBe('Not downloaded');
    expect(STATE_CHIP.update_available.label).toBe('Update available');
  });
});
