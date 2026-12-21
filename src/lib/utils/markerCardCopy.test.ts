import { describe, expect, it } from 'vitest';
import { getSimpleSectionSummaryParts } from './evidence';
import {
  directionChipHelp,
  plainDirectionChip,
  plainSectionCountPart,
  relatedSpotsHelp,
  relatedSpotsLabel,
  sectionCountSentence,
} from './markerCardCopy';
import type { SectionSummary } from '../types/genomics';

describe('plainDirectionChip', () => {
  it('turns the stored "not established" label into plain words and leaves other labels alone', () => {
    expect(plainDirectionChip('Direction not established')).toBe('Direction not known yet');
    expect(plainDirectionChip('  direction NOT established ')).toBe('Direction not known yet');
    expect(plainDirectionChip('Higher outcome association in studies')).toBe('Higher outcome association in studies');
    expect(plainDirectionChip('Direction incomplete')).toBe('Direction incomplete');
    expect(plainDirectionChip('')).toBe('');
  });

  it('explains only the label it renamed, without adding a claim', () => {
    expect(directionChipHelp('Direction not established')).toBe(
      'Studies have not shown whether this version raises or lowers the outcome.',
    );
    expect(directionChipHelp('Higher outcome association in studies')).toBe('');
  });
});

describe('related spots chip', () => {
  it('counts the DNA spots in plain words', () => {
    expect(relatedSpotsLabel(2)).toBe('Counts 2 DNA spots');
    expect(relatedSpotsLabel(5)).toBe('Counts 5 DNA spots');
    expect(relatedSpotsHelp(2)).toContain('2 related entries');
    expect(relatedSpotsHelp(2)).not.toMatch(/risk|diagnos|cause/i);
  });
});

describe('section count sentence', () => {
  it('rewrites the simple count parts as short plain phrases', () => {
    expect(plainSectionCountPart('1 possible association')).toBe('1 possible link');
    expect(plainSectionCountPart('3 possible associations')).toBe('3 possible links');
    expect(plainSectionCountPart('1 possible protective association')).toBe('1 possible protective link');
    expect(plainSectionCountPart('2 possible protective associations')).toBe('2 possible protective links');
    expect(plainSectionCountPart('2 need confirmation')).toBe('2 to confirm');
    expect(plainSectionCountPart('1 needs confirmation')).toBe('1 to confirm');
    expect(plainSectionCountPart('4 need review')).toBe('4 to review');
    expect(plainSectionCountPart('3 trait findings')).toBe('3 trait findings');
  });

  it('reads as one sentence and ends with the uncalled count', () => {
    expect(sectionCountSentence(['1 possible association', '2 need confirmation'], 21)).toBe(
      '1 possible link, 2 to confirm, 21 not called.',
    );
    expect(sectionCountSentence([], 4)).toBe('4 not called.');
    expect(sectionCountSentence(['1 trait finding'], 0)).toBe('1 trait finding.');
    expect(sectionCountSentence([], 0)).toBe('');
  });

  it('works on the real simple summary parts of a section', () => {
    const summary = {
      active_risk_marker_count: 1,
      active_protective_marker_count: 0,
      active_trait_marker_count: 0,
      active_context_marker_count: 0,
      blocked_unverified_count: 0,
      confirmation_required_count: 2,
      no_data_count: 21,
      total_markers: 30,
    } as unknown as SectionSummary;
    const parts = getSimpleSectionSummaryParts(summary).filter((part) => !part.endsWith('not called'));
    expect(sectionCountSentence(parts, 21)).toBe('1 possible link, 2 to confirm, 21 not called.');
  });

  it('keeps every phrase short and free of dot-separated strips', () => {
    const sentence = sectionCountSentence(['2 possible associations', '1 trait finding', '3 need confirmation'], 7);
    expect(sentence).not.toContain('·');
    expect(sentence.endsWith('.')).toBe(true);
    for (const phrase of sentence.slice(0, -1).split(', ')) {
      expect(phrase.split(' ').length).toBeLessThanOrEqual(5);
    }
  });
});
