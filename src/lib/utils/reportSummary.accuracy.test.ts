// ./src/lib/utils/reportSummary.accuracy.test.ts
import { describe, expect, it } from 'vitest';
import type { TopFinding } from './actionabilityEngine';
import { buildReportSummary, classifyFinding } from './reportSummary';
import { displayGenes } from './reportSummaryWording';
import { LARGER_BY_COPY_COUNT, largerByCopyCount, signalSizeOfSeverity } from './reportSummaryRules';

/*
The three approved accuracy fixes (2026-12-19), as pure unit tests on synthetic findings and real label strings:
1. a clinically flagged, curator-large row is sized "larger" only at the copy count its own row names;
2. a thiopurine safety row filed under cancer is a medicine note, never a ranked card;
3. gene labels show real symbols, never "Catalog" or catalog-region noise.
No genotype is read: only copy counts and invented ids.
*/

const MODERATE = ['B_replicated_common_marker'];
const STRONG = ['A_clinically_actionable_common_variant'];

function finding(id: string, overrides: Partial<TopFinding> = {}): TopFinding {
  const topic = overrides.topic_id ?? 'cardiovascular';
  return {
    finding_id: id,
    source_marker_ids: [`link-${id}`],
    rsid: `rs-${id}`,
    gene: `GENE${id.toUpperCase()}`,
    variant_name: `Synthetic variant ${id}`,
    severity_class: 'moderate_risk',
    interpretation: 'Synthetic interpretation.',
    section_name: 'Synthetic section',
    link_id: `link-${id}`,
    topic_id: topic,
    topic_ids: [topic],
    health_area_ids: [topic],
    health_area_labels: ['Synthetic area'],
    evidence_tiers: MODERATE,
    effect_directions: ['risk'],
    condition_labels: [],
    interpretation_classes: [],
    inheritance_models: [],
    clinical_states: [],
    actionability_level: 'research_context',
    clinical_confirmation_required: false,
    applicability_scopes: [],
    call_state: 'called',
    reference_ids: [],
    plain_title: `Title for ${id}`,
    direction_label: 'Higher outcome association in studies',
    priority_reason: 'Review this signal',
    priority_urgency: 'discussion',
    priority_tone: 'warning',
    ...overrides,
  };
}

/** A flagged (confirmation required) personal-risk finding shaped like the real HFE, prothrombin and Factor V rows. */
function flagged(id: string, overrides: Partial<TopFinding> = {}): TopFinding {
  return finding(id, {
    severity_class: 'confirmation_required',
    clinical_confirmation_required: true,
    actionability_level: 'clinical_confirmation',
    evidence_tiers: STRONG,
    plain_title: 'Higher in studies — Synthetic clot risk factor',
    ...overrides,
  });
}

function summarize(findings: TopFinding[]) {
  return buildReportSummary({ topFindings: findings, foodThemes: [] });
}

describe('fix 1: larger by copy count', () => {
  const row = (overrides: Record<string, unknown> = {}) => ({
    rsid: 'rs1800562',
    effect_magnitude: 'large',
    effect_count: 2,
    evidence_tier: 'A_clinically_relevant_common_variant',
    severity_class: 'confirmation_required',
    clinical_confirmation_required: true,
    ...overrides,
  });

  it('keeps the reviewed threshold table small and explicit', () => {
    expect(LARGER_BY_COPY_COUNT).toEqual({
      rs1800562: { minCopies: 2 },
      rs1799963: { minCopies: 1 },
      rs6025: { minCopies: 1 },
    });
  });

  it('HFE C282Y is larger at two copies and not at one (its own text says one copy alone is not the risk state)', () => {
    expect(largerByCopyCount(row({ rsid: 'rs1800562', effect_count: 2 }))).toBe(true);
    expect(largerByCopyCount(row({ rsid: 'rs1800562', effect_count: 1 }))).toBe(false);
    expect(largerByCopyCount(row({ rsid: 'rs1800562', effect_count: 0 }))).toBe(false);
  });

  it('prothrombin G20210A and Factor V Leiden are larger from one copy', () => {
    for (const rsid of ['rs1799963', 'rs6025']) {
      expect(largerByCopyCount(row({ rsid, effect_count: 1 }))).toBe(true);
      expect(largerByCopyCount(row({ rsid, effect_count: 2 }))).toBe(true);
      expect(largerByCopyCount(row({ rsid, effect_count: 0 }))).toBe(false);
    }
  });

  it('needs every condition: clinical flag, the curator large flag, tier A or B, a table row and a known copy count', () => {
    expect(largerByCopyCount(row({ clinical_confirmation_required: false, severity_class: 'moderate_risk' }))).toBe(false);
    expect(largerByCopyCount(row({ clinical_confirmation_required: undefined }))).toBe(true); // severity class carries the flag
    expect(largerByCopyCount(row({ effect_magnitude: undefined }))).toBe(false);
    expect(largerByCopyCount(row({ effect_magnitude: null }))).toBe(false);
    expect(largerByCopyCount(row({ effect_magnitude: 'moderate' }))).toBe(false);
    expect(largerByCopyCount(row({ evidence_tier: 'C_biohacker_hypothesis' }))).toBe(false);
    expect(largerByCopyCount(row({ evidence_tier: 'B_replicated_common_marker' }))).toBe(true);
    expect(largerByCopyCount(row({ evidence_tier: undefined }))).toBe(false);
    expect(largerByCopyCount(row({ effect_count: null }))).toBe(false);
    expect(largerByCopyCount(row({ effect_count: undefined }))).toBe(false);
  });

  it('never promotes a row the table does not list: LPA, APOE e4, PTPN22 or any new large row', () => {
    for (const rsid of ['rs10455872', 'rs429358', 'rs2476601', 'rs0000000', undefined]) {
      expect(largerByCopyCount(row({ rsid, effect_count: 2 }))).toBe(false);
    }
  });

  it('sizes a flagged card larger only when the engine marks it, and otherwise follows the severity class', () => {
    expect(signalSizeOfSeverity('confirmation_required')).toBe('smaller');
    const plain = summarize([flagged('a')]).concerns[0];
    expect(plain.signal_size).toBe('smaller');
    const promoted = summarize([flagged('a', { larger_by_copy_count: true })]).concerns[0];
    expect(promoted.signal_size).toBe('larger');
  });

  it('ranks a promoted card above moderate cards and keeps it a "needs confirming" card, never a diagnosis', () => {
    const moderate = ['m1', 'm2', 'm3', 'm4', 'm5'].map((id) => finding(id, {
      topic_id: `area_${id}`, topic_ids: [`area_${id}`], evidence_tiers: MODERATE,
      plain_title: `Higher in studies — Synthetic condition ${id}`,
    }));
    const summary = summarize([...moderate, flagged('hfe', { larger_by_copy_count: true })]);
    const [first] = summary.concerns;
    expect(first.concern_id).toBe('concern:hfe');
    expect(first.signal_size).toBe('larger');
    expect(summary.concerns).toHaveLength(5);
    expect(first.why).toMatch(/still needs confirming/);
    expect(first.what_to_do).toMatch(/confirm/i);
    expect(`${first.headline} ${first.why} ${first.what_to_do}`).not.toMatch(/diagnos(?:is|ed) (?:with|of|you)|you have /i);
    // The same finding without the mark stays below the moderate cards.
    const unpromoted = summarize([...moderate, flagged('hfe')]);
    expect(unpromoted.concerns.map((concern) => concern.concern_id)).not.toContain(first.concern_id);
  });

  it('changes no other size: only the marked finding differs', () => {
    const others = [
      finding('hi', { severity_class: 'high_risk' }),
      finding('mo', { severity_class: 'moderate_risk' }),
      finding('lo', { severity_class: 'low_risk' }),
      flagged('fl'),
    ];
    const sizes = (items: TopFinding[]) => Object.fromEntries(summarize(items).concerns.map((concern) => [concern.concern_id, concern.signal_size]));
    const before = sizes(others);
    expect(Object.values(before).sort()).toEqual(['larger', 'moderate', 'smaller', 'smaller']);
    const after = sizes([...others.slice(0, 3), flagged('fl', { larger_by_copy_count: true })]);
    expect(after).toEqual({ ...before, 'concern:fl': 'larger' });
  });
});

describe('fix 2: a thiopurine row under another topic is a medicine note', () => {
  const cancerRow = (id: string, title: string, overrides: Partial<TopFinding> = {}) => finding(id, {
    topic_id: 'cancer_risk',
    topic_ids: ['cancer_risk'],
    gene: 'TPMT',
    variant_name: 'TPMT*3C c.719A>G',
    plain_title: title,
    evidence_tiers: STRONG,
    severity_class: 'confirmation_required',
    clinical_confirmation_required: true,
    actionability_level: 'clinical_confirmation',
    interpretation_classes: ['clinically_actionable_variant'],
    direction_label: 'Reduced-function component',
    effect_directions: ['context_dependent'],
    ...overrides,
  });

  it('classifies a finding as medicine when its own title or variant name names a thiopurine drug', () => {
    expect(classifyFinding(cancerRow('a', 'TPMT*3C — gene version that may slow thiopurine processing'))).toBe('medicine');
    expect(classifyFinding(cancerRow('b', 'Thiopurines — weaker TPMT may raise the risk of side effects', { variant_name: 'TPMT*3B c.460G>A' }))).toBe('medicine');
    for (const drug of ['azathioprine', 'mercaptopurine', 'thioguanine']) {
      expect(classifyFinding(cancerRow('c', `Lower ${drug} tolerance`, { gene: 'GENEC', variant_name: 'Synthetic variant c' }))).toBe('medicine');
    }
    expect(classifyFinding(cancerRow('d', 'Possible side effects', { variant_name: 'TPMT*2 c.238G>C' }))).toBe('medicine');
  });

  it('gives it no ranked slot and one medicine note that names the medicine', () => {
    const summary = summarize([
      cancerRow('a', 'TPMT*3C — gene version that may slow thiopurine processing'),
      cancerRow('b', 'Thiopurines — weaker TPMT may raise the risk of side effects', { variant_name: 'TPMT*3B c.460G>A' }),
    ]);
    expect(summary.concerns).toEqual([]);
    expect(summary.medicine_notes).toHaveLength(1);
    const [note] = summary.medicine_notes ?? [];
    expect(note.kind).toBe('medicine');
    expect(note.applies_when).toBe('Only matters if you take or are offered a thiopurine medicine (used for some bowel and immune conditions).');
    expect(note.what_to_do).toBe('Tell your doctor or pharmacist about this result before you start or change a thiopurine medicine.');
  });

  it('adds no second note when the same variants also arrive from the pharmacogenomics pack', () => {
    const pgx = (id: string, title: string) => cancerRow(id, title, { topic_id: 'pharmacogenomics', topic_ids: ['pharmacogenomics'], direction_label: 'Possible sensitivity signal' });
    const pgxOnly = summarize([pgx('p1', 'TPMT*3C — gene version that may slow thiopurine processing')]);
    const both = summarize([
      pgx('p1', 'TPMT*3C — gene version that may slow thiopurine processing'),
      cancerRow('a', 'TPMT*3C — gene version that may slow thiopurine processing'),
    ]);
    expect(pgxOnly.medicine_notes).toHaveLength(1);
    expect(both.medicine_notes).toHaveLength(1);
    expect(both.medicine_notes?.[0].concern_id).toBe(pgxOnly.medicine_notes?.[0].concern_id);
    expect(both.concerns).toEqual([]);
  });

  it('does not turn other flagged cancer rows, HLA rows or hypersensitivity words into medicine', () => {
    const plainCancer = cancerRow('x', 'Higher in studies — Synthetic hereditary cancer risk', { gene: 'GENEX', variant_name: 'Synthetic variant x' });
    expect(classifyFinding(plainCancer)).not.toBe('medicine');
    const hla = finding('h', { variant_name: 'HLA-DQ2.5 tag', plain_title: 'Celiac HLA-DQ2.5 tag — higher odds in studies', topic_id: 'immune_autoimmune_general', topic_ids: ['immune_autoimmune_general'] });
    expect(classifyFinding(hla)).not.toBe('medicine');
    const allergy = finding('s', { plain_title: 'Severe skin allergy hypersensitivity — higher odds in studies', topic_id: 'allergy_atopy_mast_cell', topic_ids: ['allergy_atopy_mast_cell'] });
    expect(classifyFinding(allergy)).not.toBe('medicine');
  });

  it('reads the title and variant name only, never a condition label alone', () => {
    const labelled = finding('l', { condition_labels: ['Reaction to thiopurine treatment'], plain_title: 'Higher in studies — Synthetic gut condition', gene: 'GENEL' });
    expect(classifyFinding(labelled)).not.toBe('medicine');
  });
});

describe('fix 3b: gene labels show real symbols', () => {
  it('drops "Catalog" and catalog-region noise when a real symbol is in the same label', () => {
    expect(displayGenes(['HNF4A region (Catalog: LINC01620)'])).toEqual(['HNF4A']);
    expect(displayGenes(['RN7SKP15 - PTHLH'])).toEqual(['PTHLH']);
    expect(displayGenes(['CDC123 - RN7SL198P'])).toEqual(['CDC123']);
    expect(displayGenes(['LINC01875 - TMEM18'])).toEqual(['TMEM18']);
    expect(displayGenes(['BCDIN3D - RPL35AP28'])).toEqual(['BCDIN3D']);
    expect(displayGenes(['1p36 (ZBTB40 region; Catalog: PPIAP34/ZBTB40)'])).toEqual(['ZBTB40']);
    expect(displayGenes(['11q13.5 (EMSY/LINC02757 region)'])).toEqual(['EMSY']);
    expect(displayGenes(['2q14 (LINC01956/THORLNC region)'])).toEqual(['THORLNC']);
    expect(displayGenes(['KCNE2/LINC00310/MRPS6'])).toEqual(['KCNE2', 'MRPS6']);
    expect(displayGenes(['LINC00970/LOC101928596/ATP1B1/NME7'])).toEqual(['ATP1B1', 'NME7']);
  });

  it('names the region in plain words when no real gene symbol is left, and never prints CATALOG', () => {
    expect(displayGenes(['10q21 (LINC02929/ALDH7A1P4 region)'])).toEqual(['10q21 region']);
    expect(displayGenes(['16q24.1 (Catalog: LINC01082/LINC02132)'])).toEqual(['16q24.1 region']);
    expect(displayGenes(['21q22 (LINC02940/RPL23AP12 region)'])).toEqual(['21q22 region']);
    for (const label of ['HNF4A region (Catalog: LINC01620)', '16q24.1 (Catalog: LINC01082/LINC02132)', '1p36 (ZBTB40 region; Catalog: PPIAP34/ZBTB40)']) {
      expect(displayGenes([label]).join(' ')).not.toMatch(/catalog/i);
    }
  });

  it('keeps real genes that end like a pseudogene, slash pairs and ordinary symbols as they were', () => {
    expect(displayGenes(['FKBP5'])).toEqual(['FKBP5']);
    expect(displayGenes(['GSTP1'])).toEqual(['GSTP1']);
    expect(displayGenes(['FKBP10/PLOD2'])).toEqual(['FKBP10/PLOD2']);
    expect(displayGenes(['CDKN2A/B'])).toEqual(['CDKN2A/B']);
    expect(displayGenes(['ADCY3 - DNAJC27'])).toEqual(['ADCY3', 'DNAJC27']);
    expect(displayGenes(['WDR36 region'])).toEqual(['WDR36']);
    expect(displayGenes(['SLC30A8', 'CDKN2A/B', 'SLC30A8'])).toEqual(['CDKN2A/B', 'SLC30A8']);
  });
});
