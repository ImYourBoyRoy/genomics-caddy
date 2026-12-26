import { describe, expect, it } from 'vitest';
import { getSimpleSectionSummaryParts } from './evidence';
import {
  cardEvidenceLevel,
  cardLabelModel,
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

describe('cardEvidenceLevel', () => {
  it('maps tiers A to C to the three plain levels and leaves research-only, boundary and unknown tiers alone', () => {
    expect(cardEvidenceLevel('A_clinical')).toBe('strong');
    expect(cardEvidenceLevel('B_replicated')).toBe('moderate');
    expect(cardEvidenceLevel(' c_preliminary')).toBe('early');
    expect(cardEvidenceLevel('D_research')).toBeNull();
    expect(cardEvidenceLevel('E_guardrail')).toBeNull();
    expect(cardEvidenceLevel('')).toBeNull();
  });
});

describe('cardLabelModel: one status in the header, the rest in Technical details', () => {
  const base = {
    severityClass: 'trait',
    severityLabel: 'Trait association detected',
    directionLabel: '',
    relatedCount: 1,
    hasDetails: true,
  };

  it('shows no status when nothing needs saying, and keeps the kind label in the details', () => {
    const model = cardLabelModel(base);
    expect(model.status).toBeNull();
    expect(model.details).toEqual([{ term: 'Result type', text: 'Trait association detected' }]);
  });

  it('shows the direction label as the only status and does not repeat it in the details', () => {
    const model = cardLabelModel({ ...base, directionLabel: 'Direction not established', relatedCount: 3 });
    expect(model.status).toEqual({
      kind: 'direction',
      text: 'Direction not known yet',
      help: 'Studies have not shown whether this version raises or lowers the outcome.',
    });
    // Counts 3 DNA spots lost its header slot but stays on the card.
    expect(model.details.map((fact) => fact.term)).toEqual(['Result type', 'Combined entries']);
    expect(model.details.find((fact) => fact.term === 'Combined entries')?.text).toContain('3 related entries');
  });

  it('shows "Counts N DNA spots" only when the card really combines several entries', () => {
    expect(cardLabelModel({ ...base, relatedCount: 1 }).status).toBeNull();
    expect(cardLabelModel({ ...base, relatedCount: 2 }).status).toMatchObject({ kind: 'spots', text: 'Counts 2 DNA spots' });
  });

  it('keeps "confirm with a clinical test" in the header ahead of every other label', () => {
    const model = cardLabelModel({
      severityClass: 'confirmation_required',
      severityLabel: 'Confirm with a clinical test',
      directionLabel: 'Direction not established',
      relatedCount: 2,
      hasDetails: true,
    });
    expect(model.status).toEqual({ kind: 'confirm', text: 'Confirm with a clinical test', help: '' });
    expect(model.details.map((fact) => fact.term)).toEqual(['Direction in studies', 'Combined entries']);
  });

  it('never returns more than one status and drops no fact', () => {
    for (const directionLabel of ['', 'Direction not established', 'Higher outcome association in studies']) {
      for (const relatedCount of [1, 4]) {
        for (const severityClass of ['trait', 'confirmation_required']) {
          const model = cardLabelModel({ severityClass, severityLabel: 'Some kind', directionLabel, relatedCount, hasDetails: true });
          const shown = [model.status?.text ?? '', ...model.details.map((fact) => fact.text)].join(' ');
          expect(shown).toContain('Some kind');
          if (directionLabel) expect(shown).toContain(plainDirectionChip(directionLabel));
          if (relatedCount > 1) expect(shown).toMatch(/Counts 4 DNA spots|4 related entries/);
        }
      }
    }
  });

  it('keeps the severity label in the header of a card with no body, where there is no details block', () => {
    const model = cardLabelModel({ ...base, severityClass: 'benign', severityLabel: 'Normal / Benign', directionLabel: 'Direction not established', relatedCount: 2, hasDetails: false });
    expect(model.status).toEqual({ kind: 'severity', text: 'Normal / Benign', help: '' });
    expect(model.details).toEqual([]);
  });
});
