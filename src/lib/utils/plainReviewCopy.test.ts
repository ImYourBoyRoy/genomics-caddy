// ./src/lib/utils/plainReviewCopy.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  PLAIN_DIRECTION_LABELS,
  REVIEW_FIRST_SUBTITLE,
  SECOND_GROUP_HINT,
  SECOND_GROUP_TITLE,
  plainConditionName,
  plainDirectionFor,
  READER_HEADLINE_MAX_CHARS,
  plainHeadlineFor,
  plainReviewHeadline,
  plainDirectionSentence,
  plainPolarityMark,
  technicalLine,
} from './plainReviewCopy';

const source = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');

/** Capitalised string literals (or only `return '...'` literals) found in a function body of a source file. */
function labelsReturnedBy(file: string, startMarker: string, endMarker: string, literal: RegExp): string[] {
  const text = source(file);
  const start = text.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = text.indexOf(endMarker, start + startMarker.length);
  expect(end).toBeGreaterThan(start);
  const body = text.slice(start, end);
  return [...body.matchAll(literal)].map((match) => match[1]);
}

describe('plain direction copy', () => {
  it('maps every direction label the layperson layer can produce', () => {
    const labels = labelsReturnedBy('./layperson.ts', 'export function getSimpleDirectionLabel(', '/** Direction badge only', /'([A-Z][^']+)'/g);
    expect(labels.length).toBeGreaterThanOrEqual(10);
    for (const label of labels) {
      expect(plainDirectionSentence(label), label).not.toBeNull();
    }
  });

  it('maps every grouped medication direction label the engine can produce', () => {
    const labels = labelsReturnedBy('./actionabilityEngine.ts', 'function medicationDirectionLabel(', 'function medicationPathwayLabel(', /return\s+'([^']+)'/g);
    expect(labels).toContain('Direction incomplete from these markers');
    for (const label of labels) {
      expect(plainDirectionSentence(label), label).not.toBeNull();
    }
  });

  it('keeps the explicit list in step with the mapping and matches without regard to case or spacing', () => {
    expect(PLAIN_DIRECTION_LABELS).toContain('reduced-function component');
    expect(plainDirectionSentence('  REDUCED-function   component ')).toBe(plainDirectionSentence('Reduced-function component'));
    for (const key of PLAIN_DIRECTION_LABELS) {
      expect(plainDirectionSentence(key)).not.toBeNull();
    }
  });

  it('writes short sentences that keep their hedges and never diagnose or promise', () => {
    for (const key of PLAIN_DIRECTION_LABELS) {
      const text = plainDirectionSentence(key) ?? '';
      const sentences = text.split(/(?<=[.!?])\s+/);
      expect(sentences.length, key).toBeLessThanOrEqual(3);
      for (const sentence of sentences) expect(sentence.split(/\s+/).length, `${key}: ${sentence}`).toBeLessThanOrEqual(26);
      expect(text, key).not.toMatch(/\byou will\b|\byou have\b|\bdiagnos|\bcauses?\b|\balways\b|\bprevents?\b|\bdetermines\b/i);
      expect(text, key).not.toMatch(/\b(?:allele|diplotype|acetylator|phenotype|exposure|susceptibility|locus|SNP|PGx|haplotype|metabolizer)\b/i);
    }
  });

  it('never tells the reader to change a medicine, and points medicine labels to a professional', () => {
    for (const key of ['possible sensitivity signal', 'lower-dose requirement tendency', 'higher-dose requirement tendency']) {
      const text = plainDirectionSentence(key) ?? '';
      expect(text).toMatch(/doctor/i);
      expect(text).not.toMatch(/\b(?:stop|start|skip|increase|decrease|switch)\b/i);
    }
    expect(plainDirectionSentence('Possible sensitivity signal')).toMatch(/Do not change a medicine/);
  });

  it('keeps unclear directions honest: no direction is claimed', () => {
    for (const label of ['Direction not established', 'Direction incomplete', 'Direction incomplete from these markers']) {
      expect(plainDirectionSentence(label)).toMatch(/not shown|cannot say|only part/i);
    }
  });

  it('falls back to the original label for an unknown label, never blank and never invented', () => {
    expect(plainDirectionSentence('Some brand new label')).toBeNull();
    expect(plainDirectionFor('Some brand new label').plain).toBe('Some brand new label');
    expect(plainDirectionFor('  Some brand new label  ').plain).toBe('Some brand new label');
    expect(plainDirectionFor('').plain.length).toBeGreaterThan(0);
    expect(plainDirectionFor(undefined as unknown as string).plain.length).toBeGreaterThan(0);
    expect(plainDirectionFor('Reduced-function component').plain).toBe(plainDirectionSentence('Reduced-function component'));
  });
});

describe('naming the condition in a higher or lower outcome sentence', () => {
  it('names the condition when the finding has one', () => {
    expect(plainDirectionSentence('Higher outcome association in studies', 'prostate cancer')).toBe(
      'In studies, this is linked to a higher likelihood of prostate cancer. It shifts the odds. It does not decide the outcome.',
    );
    expect(plainDirectionFor('Lower outcome association in studies', 'type 2 diabetes').plain).toContain('a lower likelihood of type 2 diabetes.');
  });

  it('says "the condition this marker is studied for" when no condition is available', () => {
    for (const label of ['Higher outcome association in studies', 'Lower outcome association in studies']) {
      expect(plainDirectionSentence(label)).toContain('of the condition this marker is studied for.');
      expect(plainDirectionSentence(label, '   ')).toContain('the condition this marker is studied for');
      expect(plainDirectionSentence(label)).not.toContain('{condition}');
      expect(plainDirectionSentence(label)).not.toMatch(/\bchance\b|named below/);
    }
  });

  it('keeps hedges and avoids the wording the directional-copy audit rejects ("chance", "change")', () => {
    for (const key of PLAIN_DIRECTION_LABELS) {
      const text = plainDirectionSentence(key, 'prostate cancer') ?? '';
      expect(text, key).not.toMatch(/\bchance\b|\bchang(?:e|es|ed|ing)\b(?! a medicine)/i);
    }
    expect(plainDirectionSentence('Higher outcome association in studies')).toMatch(/In studies/);
    expect(plainDirectionSentence('Higher outcome association in studies')).toMatch(/does not decide the outcome/);
  });

  it('reads a usable condition label and rejects missing, generic or technical ones', () => {
    expect(plainConditionName(['Prostate cancer'])).toBe('prostate cancer');
    expect(plainConditionName(['Type 2 diabetes'])).toBe('type 2 diabetes');
    expect(plainConditionName(["Crohn's disease"])).toBe("Crohn's disease");
    expect(plainConditionName(['ADHD'])).toBe('ADHD');
    expect(plainConditionName(['', 'unknown', 'Breast cancer'])).toBe('breast cancer');
    expect(plainConditionName([])).toBeNull();
    expect(plainConditionName(undefined)).toBeNull();
    expect(plainConditionName(['x'.repeat(61)])).toBeNull();
    expect(plainConditionName(['Phenotype: see note'])).toBeNull();
  });
});

describe('plain headline', () => {
  const headline = (plain_title: string, gene = '', direction_label = '') => plainHeadlineFor({ plain_title, gene, direction_label });

  it('rewrites a reduced or increased function allele title using the gene', () => {
    expect(headline('NAT2*5 decreased-function allele component', 'NAT2')).toBe('NAT2*5 — slower breakdown of some medicines');
    expect(headline('CYP2D6*10 decreased-function allele component', 'CYP2D6')).toBe('CYP2D6*10 — slower breakdown of some medicines');
    expect(headline('CYP2C19*17 increased-function allele', 'CYP2C19')).toBe('CYP2C19*17 — faster breakdown of some medicines');
    expect(headline('SLCO1B1*5 reduced-function allele component', 'SLCO1B1')).toBe('SLCO1B1*5 — a gene version that works less well');
  });

  it('drops a leading direction label so the topic leads', () => {
    expect(headline('Higher association in studies — prostate cancer', 'X')).toBe('Prostate cancer');
    expect(headline('Lower association in studies — type 2 diabetes', 'X')).toBe('Type 2 diabetes');
    expect(headline('Trait-associated — ABO blood group', 'ABO')).toBe('ABO blood group');
    expect(headline('Direction varies by context — sleep timing', 'X')).toBe('Sleep timing');
  });

  it('drops a trailing "direction unresolved" style suffix because the next line says it', () => {
    expect(headline('ADRB2 Arg16Gly — direction varies by outcome', 'ADRB2')).toBe('ADRB2 Arg16Gly');
    expect(headline('Warfarin dosing — direction incomplete from this result', 'CYP2C9')).toBe('Warfarin dosing');
    expect(headline('Clopidogrel — response direction incomplete', 'CYP2C19')).toBe('Clopidogrel');
    expect(headline('FOO1 — bone density direction not known', 'FOO1')).toBe('FOO1');
  });

  it('composes a plain headline from the gene when the title is generic medicine processing', () => {
    expect(headline('Medication processing — direction incomplete from this result', 'NAT2')).toBe('NAT2 — how your body handles some medicines');
    expect(headline('NAT2 — direction unresolved from this SNP', 'NAT2')).toBe('NAT2 — how your body handles some medicines');
    expect(headline('Medicine processing — reduced-function component', 'CYP2D6')).toBe('CYP2D6 — slower breakdown of some medicines');
    expect(headline('Medicine processing — increased-function component', 'CYP2D6')).toBe('CYP2D6 — faster breakdown of some medicines');
    expect(headline('Medication processing — direction incomplete from this result', '')).toBe('How your body handles some medicines');
  });

  it('explains named-drug component and sensitivity suffixes in plain words', () => {
    expect(headline('Clopidogrel — reduced-function component', 'CYP2C19')).toBe('Clopidogrel — slower processing in your body');
    expect(headline('Siponimod — possible sensitivity signal', 'CYP2C9')).toBe('Siponimod — a possible stronger reaction');
  });

  it('keeps titles that are already plain, never returns blank text for a real title, and keeps gene and drug names', () => {
    for (const title of [
      'Warfarin dosing — lower-dose requirement signal',
      'FTO — higher body mass index',
      'Statins — higher muscle-symptom susceptibility',
      'Research finding',
    ]) {
      expect(headline(title, 'GENE')).toBe(title);
    }
    expect(headline('', 'NAT2')).toBe('');
    expect(headline('  ', 'NAT2')).toBe('');
    expect(plainHeadlineFor({})).toBe('');
  });

  it('gives different findings different headlines even when the direction sentence is the same', () => {
    const a = headline('ADRB2 Arg16Gly — direction varies by outcome', 'ADRB2', 'Direction not established');
    const b = headline('Medication processing — direction incomplete from this result', 'NAT2', 'Direction incomplete');
    expect(a).not.toBe(b);
  });
});

describe('reader headline for generated "Higher in studies" titles', () => {
  const read = (plain_title: string, gene = '', direction_label = '') => plainReviewHeadline({ plain_title, gene, direction_label });

  it('puts the topic first and the direction after, in plain words', () => {
    expect(read('Higher in studies — Gallstone tendency', 'ABCG8')).toBe('Gallstone tendency: higher in studies');
    expect(read('Lower in studies — Type 2 diabetes', 'TCF7L2')).toBe('Type 2 diabetes: lower in studies');
    expect(read('Higher in studies - Bone density', 'X')).toBe('Bone density: higher in studies');
    expect(read('Effect varies by situation — Sleep timing', 'X')).toBe('Sleep timing: effect varies by situation');
    expect(read('Linked to a trait — Earwax type', 'ABCC11')).toBe('Earwax type: linked to a trait');
  });

  it('never states more than the title: an unclear direction stays unclear', () => {
    const out = read('Higher in studies — Blood sugar, insulin, appetite and weight — direction depends on the exact result', 'CDKN2A');
    expect(out).toBe('Blood sugar, insulin, appetite and weight: direction depends on the result');
    expect(out).not.toMatch(/higher/i);
  });

  it('shortens a long or already truncated topic at a word, keeps the direction, and stays within the limit', () => {
    const long = 'Higher in studies — Blood sugar, insulin, appetite, weight, body fat, waist size, hunger and appetite control after meals';
    const out = read(long, 'MC4R');
    expect(out.length).toBeLessThanOrEqual(READER_HEADLINE_MAX_CHARS);
    expect(out).toMatch(/^Blood sugar, insulin, appetite.*… — higher in studies$/);
    const truncated = read('Higher in studies — Obesity, body mass, appetite, hunger, snacking, and the way the brain senses feeling full after a…', 'MC4R');
    expect(truncated.length).toBeLessThanOrEqual(READER_HEADLINE_MAX_CHARS);
    expect(truncated).toMatch(/….*higher in studies$/);
    expect(truncated).not.toMatch(/\b(?:and|the|a|of)…/);
  });

  it('uses the title\'s own short claim and drops a gene-only topic into the support line', () => {
    expect(read('Higher in studies — SORT1 region — lower LDL cholesterol in studies', 'SORT1')).toBe('Lower LDL cholesterol in studies');
    expect(read('Higher in studies — Heart health — lower LDL cholesterol in studies', 'SORT1')).toBe(
      'Heart health: lower LDL cholesterol in studies',
    );
  });

  it('leaves gene-first and dash-free titles as the shared headline helper returns them', () => {
    for (const title of ['FTO — higher body mass index', 'SLC30A8 C — higher diabetes odds in studies', 'Higher diabetes odds in studies', 'Research finding']) {
      expect(read(title, 'GENE')).toBe(plainHeadlineFor({ plain_title: title, gene: 'GENE' }));
    }
    expect(read('Higher association in studies — prostate cancer', 'X')).toBe('Prostate cancer');
    expect(read('NAT2*5 decreased-function allele component', 'NAT2')).toBe('NAT2*5 — slower breakdown of some medicines');
  });

  it('never returns blank for a real title and never returns a bare direction when the topic is missing', () => {
    expect(read('Higher in studies', 'X')).toBe('Higher in studies');
    expect(read('Higher in studies — higher in studies', 'X')).toBe('Higher in studies — higher in studies');
    expect(read('', 'X')).toBe('');
    expect(plainReviewHeadline({})).toBe('');
    for (const title of [
      'Higher in studies — A',
      'Lower in studies — ' + 'word '.repeat(60),
      'Higher in studies — ' + 'x'.repeat(200),
      'Linked to a trait — Hair curl — direction not established',
    ]) {
      const out = read(title, 'G');
      expect(out.trim().length, title).toBeGreaterThan(0);
      expect(out.length, title).toBeLessThanOrEqual(Math.max(READER_HEADLINE_MAX_CHARS, 1));
    }
  });

  it('keeps the unchanged shared helper for the summary engine', () => {
    expect(plainHeadlineFor({ plain_title: 'Higher in studies — Gallstone tendency', gene: 'ABCG8' })).toBe('Higher in studies — Gallstone tendency');
  });
});

describe('plain action markers', () => {
  it('uses plain visible words for every polarity', () => {
    expect(plainPolarityMark('discuss')).toBe('Ask your doctor');
    expect(plainPolarityMark('do')).toBe('Good habit to lean into');
    expect(plainPolarityMark('avoid')).toBe('Best to avoid');
  });
});

describe('technical supporting line', () => {
  it('keeps gene, variant and rsID visible, joined once, without blanks or repeats', () => {
    expect(technicalLine(['NAT2', 'NAT2*5 decreased-function allele component', 'rs1801280'])).toBe(
      'NAT2 · NAT2*5 decreased-function allele component · rs1801280',
    );
    expect(technicalLine(['NAT2', '', undefined, null, 'nat2', ' rs1 '])).toBe('NAT2 · rs1');
    expect(technicalLine([])).toBe('');
  });
});

describe('section copy', () => {
  it('is honest and plain', () => {
    expect(REVIEW_FIRST_SUBTITLE).not.toMatch(/strongest/i);
    expect(REVIEW_FIRST_SUBTITLE).toMatch(/worth a closer look/);
    expect(SECOND_GROUP_TITLE).toMatch(/can't tell yet which way it points/);
    expect(SECOND_GROUP_HINT).toMatch(/nothing is hidden/);
  });
});
