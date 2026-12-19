// ./src/lib/utils/reportSummaryPolish.test.ts
import { describe, expect, it } from 'vitest';
import manifest from '../marker-packs/manifest.json';
import taxonomy from '../marker-packs/research_taxonomy.json';
import type { TopFinding } from './actionabilityEngine';
import { buildReportSummary, type FindingPlainCopy } from './reportSummary';
import type { ReportSummary } from './reportSummary.types';
import { areaNameOf, areaNextStepOf, displayGenes, plainLocusWords, withoutVagueTail } from './reportSummaryWording';
import {
  AREA_BY_TOPIC,
  GENERAL_NEXT_STEP,
  isEmptyAdvice,
  PLAIN_BY_TOPIC,
} from './reportSummaryRules';

// Synthetic fixtures only. Gene names, ids and titles are invented placeholders; there is no genotype data here.

const MODERATE = ['B_replicated_common_marker'];
const STATED = 'Higher outcome association in studies';
/** Words a reader should never meet in an area name taken from a topic or a pack section label. */
const AREA_JARGON = /atopy|mast-cell|mast cell|hematolog|pharmacogen|dermatolog|microbiome|electrolyte|oxygenation|pmdd|\bt2d\b|hypertrophy|methylation|neurotransmitter|musculoskeletal|&/i;
const WORDS = (text: string): number => text.split(/\s+/).filter(Boolean).length;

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
    direction_label: STATED,
    priority_reason: 'Review this signal',
    priority_urgency: 'discussion',
    priority_tone: 'warning',
    ...overrides,
  };
}

function summarize(findings: TopFinding[], copy?: FindingPlainCopy): ReportSummary {
  return buildReportSummary({ topFindings: findings, foodThemes: [], copyFor: copy ? () => copy : undefined });
}

function medicineFinding(id: string): TopFinding {
  return finding(id, {
    topic_id: 'pharmacogenomics',
    topic_ids: ['pharmacogenomics'],
    evidence_tiers: ['A_clinical_guideline'],
    clinical_confirmation_required: true,
    actionability_level: 'clinical_confirmation',
    priority_group: 'clinical-medication:warfarin',
    priority_reason: 'Medication safety check',
    direction_label: 'Possible sensitivity signal',
  });
}

const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);

describe('summary headlines keep the subject and never end in "direction depends"', () => {
  const cases: [string, string, string, string, string][] = [
    ['Higher in studies — Blood sugar, insulin, appetite and weight — direction depends on the exact result', 'CDKN2A/B', 'metabolic', 'Blood sugar, insulin, appetite and weight (CDKN2A/B)', 'blood sugar, insulin, appetite and weight'],
    ['Higher in studies — Heart and blood vessels — not a personal heart risk', 'KCNN3', 'cardiovascular', 'Heart and blood vessels (KCNN3)', 'heart and blood vessels'],
    ['Higher in studies — Lungs and breathing — direction depends on the exact result', 'GENEL', 'respiratory_airway', 'Lungs and breathing (GENEL)', 'lungs and breathing'],
  ];

  it('puts the subject in the headline and the "depends on your exact result" sentence only in why', () => {
    for (const [title, gene, topic, headline, subject] of cases) {
      const [concern] = summarize([finding('u', { plain_title: title, gene, topic_id: topic })]).concerns;
      expect(concern.headline, title).toBe(headline);
      expect(concern.headline).not.toMatch(/direction|depends|varies/i);
      expect(concern.why).toBe(`Studies link this to ${subject}, but which way it points depends on your exact result. It shifts the odds; it does not decide the outcome.`);
    }
  });

  it('also drops "effect varies by situation" from the end of a headline', () => {
    const [concern] = summarize([finding('e', { plain_title: 'Effect varies by situation — Sleep and body clock', gene: 'GENES', topic_id: 'sleep', direction_label: STATED })]).concerns;
    expect(concern.headline).not.toMatch(/varies|depends|direction/i);
  });

  it('strips only a vague tail, and keeps a real claim and a bare subject', () => {
    expect(withoutVagueTail('Heart and blood vessels: direction depends on the result')).toBe('Heart and blood vessels');
    expect(withoutVagueTail('Blood sugar and weight — direction varies by context')).toBe('Blood sugar and weight');
    expect(withoutVagueTail('Higher diabetes odds in studies')).toBe('Higher diabetes odds in studies');
    expect(withoutVagueTail('Heart and blood vessels')).toBe('Heart and blood vessels');
  });

  it('keeps a long unclear topic readable and still within the length cap', () => {
    const title = 'Higher in studies — A very long topic name about many different body chemistry areas and habits — direction depends on the exact result';
    const [concern] = summarize([finding('l', { plain_title: title, gene: 'GENEL', topic_id: 'metabolic' })]).concerns;
    expect(concern.headline.length).toBeLessThanOrEqual(90);
    expect(concern.headline).not.toMatch(/direction depends|depends on the/i);
  });
});

describe('place names in the DNA are dropped from a subject', () => {
  it('removes locus, region and chromosome-band words and keeps the subject', () => {
    expect(plainLocusWords('Allergic disease locus (11q13.5)')).toBe('Allergic disease');
    expect(plainLocusWords('Allergic disease locus (WDR36 region)')).toBe('Allergic disease');
    expect(plainLocusWords('Allergic sensitization locus')).toBe('Allergic sensitization');
    expect(plainLocusWords('Blood sugar, insulin, appetite and weight')).toBe('Blood sugar, insulin, appetite and weight');
    expect(plainLocusWords('')).toBe('');
  });

  it('keeps a locus word out of a card headline and why', () => {
    const [concern] = summarize([finding('a', { gene: 'GENEA', plain_title: 'Higher in studies — Allergic disease locus (11q13.5)', topic_id: 'allergy_atopy_mast_cell' })]).concerns;
    expect(concern.headline).toBe('Allergic disease: higher in studies (GENEA)');
    expect(concern.why).toBe('Studies link this to a higher tendency for allergic disease. It shifts the odds; it does not decide the outcome.');
  });
});

describe('gene display', () => {
  it('never takes a label word such as "region" for a gene symbol', () => {
    expect(displayGenes(['WDR36 region'])).toEqual(['WDR36']);
    expect(displayGenes(['11q13.5 (EMSY/LINC02757 region)'])).not.toContain('REGION');
    expect(displayGenes(['CDKN2A/B'])).toEqual(['CDKN2A/B']);
  });
});

describe('area words are plain, lower-case and cover the whole topic taxonomy', () => {
  const taxonomyIds = [
    ...taxonomy.categories.map((category) => category.id),
    ...taxonomy.discovery_categories.map((category) => category.id),
    ...Object.keys(AREA_BY_TOPIC),
  ];

  it('has a plain area for every taxonomy, discovery and body-area topic id', () => {
    for (const id of new Set(taxonomyIds)) {
      expect(PLAIN_BY_TOPIC[id], id).toBeDefined();
      const { area } = PLAIN_BY_TOPIC[id];
      expect(area, id).toBe(area.toLowerCase());
      expect(area, id).not.toMatch(AREA_JARGON);
      expect(area.length, id).toBeGreaterThan(3);
    }
  });

  it('turns the allergy topic into plain words, from the topic id and from the section label alone', () => {
    const byTopic = areaNameOf({ topic_id: 'allergy_atopy_mast_cell', topic_ids: ['allergy_atopy_mast_cell'], health_area_labels: ['Allergy, Atopy & Mast-Cell Context'] });
    expect(byTopic).toBe('allergy and hay fever-type reactions');
    const byLabel = areaNameOf({ topic_id: 'synthetic_topic', topic_ids: [], health_area_labels: ['Allergy, Atopy & Mast-Cell Context'] });
    expect(byLabel).toBe('allergy and hay fever-type reactions');
    const [concern] = summarize([finding('a', { gene: 'STAT6', plain_title: 'Higher in studies', topic_id: 'allergy_atopy_mast_cell', health_area_labels: ['Allergy, Atopy & Mast-Cell Context'] })]).concerns;
    expect(concern.why).toBe('Studies link this to a higher tendency related to allergy and hay fever-type reactions. It shifts the odds; it does not decide the outcome.');
    expect(concern.why).not.toMatch(/atopy|mast/i);
  });

  it('prefers a specific topic over a broad one and never returns a raw pack section name', () => {
    expect(areaNameOf({ topic_id: 'core', topic_ids: ['core', 'metabolic'], health_area_labels: ['Core Physiology Traits'] })).toBe('blood sugar, insulin, appetite and weight');
    expect(areaNameOf({ topic_id: 'constructor', topic_ids: [], health_area_labels: [] })).toBe('');
    for (const pack of manifest.packs) {
      const area = areaNameOf({ topic_id: 'synthetic_topic', topic_ids: [], health_area_labels: [pack.label] });
      expect(area, pack.label).not.toMatch(AREA_JARGON);
      expect(area, pack.label).toBe(area.toLowerCase());
    }
  });
});

describe('the "what to do" line is concrete, by area, with a general fallback', () => {
  const EMPTY = 'Compare this signal with the relevant measurements and health history.';

  it('replaces an empty "compare this signal" action with a test or check for the area', () => {
    const steps: [string, RegExp][] = [
      ['metabolic', /HbA1c test.*fasting glucose test/],
      ['cardiovascular', /cholesterol and blood pressure/],
      ['allergy_atopy_mast_cell', /allergy testing arranged by a clinician/],
      ['thyroid_autoimmune', /thyroid blood test/],
      ['bone_density', /bone density scan/],
    ];
    for (const [topic, expected] of steps) {
      const [concern] = summarize([finding('w', { topic_id: topic })], { review_action: EMPTY }).concerns;
      expect(concern.what_to_do, topic).toMatch(expected);
      expect(concern.what_to_do).not.toMatch(/compare this/i);
    }
  });

  it('falls back to a general line that is still concrete when the topic is not known', () => {
    const [concern] = summarize([finding('w', { topic_id: 'synthetic_topic' })], { review_action: EMPTY }).concerns;
    expect(concern.what_to_do).toBe('Ask your doctor which test or check fits this result.');
    expect(concern.what_to_do).toBe(GENERAL_NEXT_STEP);
    const [none] = summarize([finding('n', { topic_id: 'synthetic_topic' })]).concerns;
    expect(none.what_to_do).toBe(GENERAL_NEXT_STEP);
    // A lifestyle (habit) topic with no area step keeps its fixed food and activity line.
    const [core] = summarize([finding('c', { topic_id: 'core' })], { review_action: EMPTY }).concerns;
    expect(core.kind).toBe('habit');
    expect(core.what_to_do).toBe('Try the food and activity ideas that match it, and ask your doctor before you start a supplement.');
    const [habit] = summarize([finding('h', { topic_id: 'nutrients' })], { review_action: EMPTY }).concerns;
    expect(habit.kind).toBe('habit');
    expect(habit.what_to_do).toBe('Ask your doctor about a blood test for the vitamin or mineral you are unsure about.');
  });

  it('keeps a specific action the pack already wrote', () => {
    const [kept] = summarize([finding('k', { topic_id: 'metabolic' })], { review_action: 'Compare this signal with a measured fasting glucose or HbA1c and health history. Then ask.' }).concerns;
    expect(kept.what_to_do).toBe('Compare this signal with a measured fasting glucose or HbA1c and health history.');
    const [own] = summarize([finding('o', { topic_id: 'metabolic' })], { review_action: 'Ask your doctor about a glucose test.' }).concerns;
    expect(own.what_to_do).toBe('Ask your doctor about a glucose test.');
  });

  it('recognises empty advice only when no concrete check is named', () => {
    expect(isEmptyAdvice('Compare this signal with relevant symptoms, measurements, and health history.')).toBe(true);
    expect(isEmptyAdvice('Compare it with the related trait and your current health data.')).toBe(true);
    expect(isEmptyAdvice('Compare this signal with measured TSH and free T4 and any symptoms.')).toBe(false);
    expect(isEmptyAdvice('Compare this with your own cholesterol test results.')).toBe(false);
    expect(isEmptyAdvice('Ask your doctor about a fasting lipid blood test.')).toBe(false);
  });

  it('gives every area step short sentences, no dose and no empty "compare" wording', () => {
    for (const [id, plain] of Object.entries(PLAIN_BY_TOPIC)) {
      if (!plain.next_step) continue;
      for (const sentence of sentencesOf(plain.next_step)) expect(WORDS(sentence), id).toBeLessThanOrEqual(28);
      expect(plain.next_step, id).not.toMatch(/compare this|\d+\s*(?:mg|mcg|iu)\b/i);
      expect(areaNextStepOf({ topic_id: id, topic_ids: [id] }), id).toBe(plain.next_step);
    }
    expect(areaNextStepOf({ topic_id: 'synthetic_topic', topic_ids: [] })).toBe('');
  });
});

describe('the narrative says each thing once, in plain words', () => {
  it('tells the reader to tell the doctor or pharmacist before any medicine decision', () => {
    const narrative = summarize([finding('a'), medicineFinding('m')]).narrative.join(' ');
    expect(narrative).toContain('If one of them applies to you, tell your doctor or pharmacist before any medicine decision.');
    expect(narrative).not.toMatch(/show them to your doctor|If that happens/);
    expect(narrative.match(/Do not start, stop or change a medicine on your own\./g)).toHaveLength(1);
  });

  it('never puts "point the same way" on a card, and says it at most once in the narrative', () => {
    const merged = summarize([finding('a', { gene: 'GENEX' }), finding('b', { gene: 'GENEX' }), finding('c', { topic_id: 'metabolic' })]);
    expect(merged.concerns.some((concern) => concern.basis_marker_count > 1)).toBe(true);
    for (const concern of merged.concerns) expect(concern.why).not.toMatch(/Several results|points? the same way/);
    expect(merged.narrative.join(' ').match(/points? the same way/g)).toHaveLength(1);
    const single = summarize([finding('a'), finding('c', { topic_id: 'metabolic' })]);
    expect(single.narrative.join(' ')).not.toMatch(/points? the same way/);
  });

  it('repeats no sentence inside the narrative and keeps each sentence at grade 5 to 8 length', () => {
    const summary = summarize([finding('a', { gene: 'GENEX' }), finding('b', { gene: 'GENEX' }), finding('c', { topic_id: 'metabolic' }), medicineFinding('m')]);
    const sentences = summary.narrative.flatMap(sentencesOf);
    expect(new Set(sentences).size).toBe(sentences.length);
    for (const sentence of sentences) expect(WORDS(sentence), sentence).toBeLessThanOrEqual(28);
  });
});
