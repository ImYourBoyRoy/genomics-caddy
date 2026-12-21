// ./src/lib/utils/reportSummaryPolish.test.ts
import { describe, expect, it } from 'vitest';
import laypersonTranslations from '../marker-packs/layperson_translations.json';
import manifest from '../marker-packs/manifest.json';
import taxonomy from '../marker-packs/research_taxonomy.json';
import type { TopFinding } from './actionabilityEngine';
import { buildReportSummary, type FindingPlainCopy } from './reportSummary';
import type { ReportSummary } from './reportSummary.types';
import { areaNameOf, areaNextStepOf, conditionPhraseFrom, directionKeyOf, displayGenes, plainLocusWords, riskWhy, specificAreaOf, subjectKeyOf, withoutVagueTail } from './reportSummaryWording';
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
      // The headline already names the subject, so the sub-line adds what the headline cannot say.
      expect(subject.length).toBeGreaterThan(0);
      expect(concern.why).toBe('Which way it points depends on your exact result. In studies it moves the odds by a moderate amount; it does not decide the outcome.');
      expect(concern.why.toLowerCase()).not.toContain(subject);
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
    expect(concern.why).toBe('Area of health: allergy and hay fever-type reactions. In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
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
    // The headline already names the area, so the sub-line does not repeat it.
    expect(concern.why).toBe('In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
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
      ['allergy_atopy_mast_cell', /allergy testing arranged by a doctor/],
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

describe('one condition is one card, however the title words the claim', () => {
  const SHIFT_UP = 'In studies it moves the odds up by a moderate amount; it does not decide the outcome.';
  const af = (id: string, word: string, gene: string, overrides: Partial<TopFinding> = {}): TopFinding =>
    finding(id, { gene, plain_title: `${gene} — higher atrial fibrillation ${word} in studies`, ...overrides });

  it('normalises the direction and the subject for grouping only', () => {
    expect(directionKeyOf({ direction_label: 'Higher outcome association in studies' })).toBe('higher');
    expect(directionKeyOf({ direction_label: 'Lower outcome association in studies' })).toBe('lower');
    expect(directionKeyOf({ direction_label: 'Possible sensitivity signal' })).toBe('possible sensitivity signal');
    expect(directionKeyOf({ direction_label: '' })).toBe('');
    expect(subjectKeyOf(af('a', 'odds', 'KCNN3'))).toBe('atrial fibrillation');
    expect(subjectKeyOf(af('b', 'risk', 'TBX5'))).toBe('atrial fibrillation');
    expect(subjectKeyOf(finding('c', { condition_labels: ['Atrial fibrillation'] }))).toBe('atrial fibrillation');
    expect(subjectKeyOf(finding('d', { gene: 'GENED', plain_title: 'GENED — higher type 2 diabetes odds in studies' }))).toBe('type 2 diabetes');
    expect(subjectKeyOf(finding('e', { plain_title: 'Title for e' }))).toBe('');
  });

  it('merges an "odds" title and a "risk" title for the same condition into one card with both genes', () => {
    const summary = summarize([af('a', 'odds', 'KCNN3'), af('b', 'risk', 'TBX5')]);
    expect(summary.concerns).toHaveLength(1);
    const [card] = summary.concerns;
    expect(card.basis_marker_count).toBe(2);
    expect(card.basis_genes).toEqual(['KCNN3', 'TBX5']);
    expect(card.source_finding_ids).toEqual(['a', 'b']);
    expect(card.headline).toBe('Higher atrial fibrillation odds in studies (KCNN3, TBX5)');
    expect(card.why).toBe(`Two spots in your DNA are linked to this. ${SHIFT_UP}`);
    expect(summary.more_concerns_count).toBe(0);
    // The input order does not matter.
    expect(summarize([af('b', 'risk', 'TBX5'), af('a', 'odds', 'KCNN3')])).toEqual(summary);
  });

  it('merges a condition label with a title claim for the same condition', () => {
    const labelled = finding('l', { gene: 'GENEL', plain_title: 'Higher in studies', condition_labels: ['Atrial fibrillation'] });
    expect(summarize([labelled, af('a', 'risk', 'KCNN3')]).concerns).toHaveLength(1);
  });

  it('does not merge a different condition, the other direction or a different kind', () => {
    const other = af('t', 'odds', 'GENET', { plain_title: 'GENET — higher type 2 diabetes odds in studies', topic_id: 'metabolic' });
    expect(summarize([af('a', 'odds', 'KCNN3'), other]).concerns).toHaveLength(2);
    const lower = af('m', 'risk', 'GENEM', { plain_title: 'GENEM — lower atrial fibrillation risk in studies', direction_label: 'Lower outcome association in studies' });
    expect(summarize([af('a', 'odds', 'KCNN3'), lower]).concerns).toHaveLength(2);
  });

  it('lists up to three genes of a merged card in the headline, and only the lead gene when there are more', () => {
    const three = summarize([af('a', 'odds', 'GENEA'), af('b', 'risk', 'GENEB'), af('c', 'odds', 'GENEC')]).concerns[0];
    expect(three.headline).toBe('Higher atrial fibrillation odds in studies (GENEA, GENEB, GENEC)');
    expect(three.why.startsWith('Three spots in your DNA are linked to this.')).toBe(true);
    const four = summarize([af('a', 'odds', 'GENEA'), af('b', 'risk', 'GENEB'), af('c', 'odds', 'GENEC'), af('d', 'risk', 'GENED')]).concerns[0];
    expect(four.headline).toBe('Higher atrial fibrillation odds in studies (GENEA)');
    expect(four.basis_genes).toEqual(['GENEA', 'GENEB', 'GENEC', 'GENED']);
  });

  it('names in the headline only the genes about the same subject; a card merged by body area and advice keeps the others in basis_genes', () => {
    const diabetes = finding('p', { gene: 'GENEP', plain_title: 'GENEP — higher diabetes odds in studies', topic_id: 'metabolic' });
    const weight = finding('q', { gene: 'GENEQ', plain_title: 'GENEQ — higher body weight in studies', topic_id: 'metabolic' });
    const [card] = summarize([diabetes, weight], { review_action: 'Ask your doctor about a blood sugar test.' }).concerns;
    expect(card.basis_genes).toEqual(['GENEP', 'GENEQ']);
    expect(card.headline).toBe('Higher diabetes odds in studies (GENEP)');
  });

  it('does not change the size, the evidence or the order: a merge only joins cards', () => {
    const merged = summarize([af('a', 'odds', 'KCNN3', { severity_class: 'low_risk' }), af('b', 'risk', 'TBX5', { severity_class: 'moderate_risk' })]).concerns[0];
    expect(merged.signal_size).toBe('moderate');
    expect(merged.confidence).toBe('moderate');
  });
});

describe('the sub-line adds to the headline and never repeats it', () => {
  const base = { headline: 'Higher diabetes odds in studies (GENEA)', size: 'smaller' as const, markerCount: 1, common: false, kind: 'personal-risk' as const };
  const named = (overrides: Partial<TopFinding> = {}) => finding('a', { condition_labels: ['Type 2 diabetes'], topic_id: 'metabolic', ...overrides });

  it('says what the size of the effect means, in words that match the direction', () => {
    expect(riskWhy(named(), base)?.text).toBe('Area of health: blood sugar, insulin, appetite and weight. In studies it nudges the odds up a little; it does not decide the outcome.');
    expect(riskWhy(named(), { ...base, size: 'moderate' })?.text).toContain('In studies it moves the odds up by a moderate amount; it does not decide the outcome.');
    expect(riskWhy(named(), { ...base, size: 'larger' })?.text).toContain('In studies the shift in the odds is larger, but it does not decide the outcome.');
    expect(riskWhy(named({ direction_label: 'Lower outcome association in studies' }), base)?.text).toContain('nudges the odds down a little');
  });

  it('leads with the most useful new fact: how many DNA spots, that it is common, that the direction depends, or the area', () => {
    expect(riskWhy(named(), { ...base, markerCount: 2 })?.text.startsWith('Two spots in your DNA are linked to this. ')).toBe(true);
    expect(riskWhy(named(), { ...base, markerCount: 11 })?.text.startsWith('11 spots in your DNA are linked to this. ')).toBe(true);
    const common = riskWhy(named(), { ...base, common: true });
    expect(common?.text.startsWith('Most people carry this version. ')).toBe(true);
    expect(common?.usedCommonLine).toBe(true);
    // With several spots the common line is not promoted, so the caller adds it once at the end.
    expect(riskWhy(named(), { ...base, markerCount: 2, common: true })?.usedCommonLine).toBe(false);
    const vague = finding('v', { plain_title: 'Higher in studies — Heart and blood vessels — direction depends on the exact result' });
    expect(riskWhy(vague, { ...base, headline: 'Heart and blood vessels (GENEV)' })?.text.startsWith('Which way it points depends on your exact result. ')).toBe(true);
  });

  it('leaves the body area out when the headline already names it, and for a broad or unknown topic', () => {
    expect(riskWhy(named(), { ...base, headline: 'Blood sugar, insulin, appetite and weight: higher in studies' })?.text.startsWith('In studies')).toBe(true);
    expect(specificAreaOf({ topic_id: 'core', topic_ids: ['core'] })).toBe('');
    expect(specificAreaOf({ topic_id: 'synthetic_topic', topic_ids: [] })).toBe('');
    expect(specificAreaOf({ topic_id: 'core', topic_ids: ['core', 'sleep'] })).toBe('sleep');
  });

  it('is a nudge, not a warning, for a habit, and is null when the finding names nothing', () => {
    expect(riskWhy(named(), { ...base, kind: 'habit' })?.text).toContain('In studies it is a nudge, not a warning.');
    const nothing = finding('n', { plain_title: '', direction_label: 'Some label nobody mapped', topic_id: 'synthetic_topic', health_area_labels: [] });
    expect(riskWhy(nothing, base)).toBeNull();
  });

  it('never repeats the headline subject, uses no jargon and keeps every sentence short, across a mix of cards', () => {
    const summary = summarize([
      named(),
      finding('b', { plain_title: 'GENEB — higher atrial fibrillation odds in studies' }),
      finding('c', { plain_title: 'Higher in studies — Lungs and breathing — direction depends on the exact result', topic_id: 'respiratory_airway' }),
      finding('d', { plain_title: 'Higher in studies — Allergic disease locus (11q13.5)', topic_id: 'allergy_atopy_mast_cell' }),
    ]);
    expect(summary.concerns.length).toBeGreaterThan(2);
    for (const concern of summary.concerns) {
      expect(concern.why, concern.headline).not.toMatch(/^Studies link this/);
      expect(concern.why).not.toMatch(/\bmarkers?\b|signal size|locus|odds ratio/i);
      const subject = concern.headline.replace(/\s*\([^)]*\)\s*$/, '').replace(/:.*$/, '').toLowerCase();
      for (const sentence of sentencesOf(concern.why)) {
        expect(WORDS(sentence), sentence).toBeLessThanOrEqual(28);
        expect(sentence.toLowerCase(), concern.headline).not.toContain(subject);
      }
    }
  });

  it('keeps a confirm-first card to who must confirm it, never a diagnosis', () => {
    const [card] = summarize([finding('c', { interpretation_classes: ['clinically_actionable_variant'], clinical_confirmation_required: true, actionability_level: 'clinical_confirmation', condition_labels: ['Hemochromatosis'], topic_id: 'hematology' })]).concerns;
    expect(card.kind).toBe('confirm-first');
    expect(card.why).toBe('A doctor or lab needs to confirm this result before it means anything for you. It is not a diagnosis.');
  });
});

describe('the ranking reason is plain sentence case', () => {
  it('has no jargon such as pack, marker or signal size, and short sentences', () => {
    const summary = summarize([
      finding('a'),
      finding('b', { topic_id: 'metabolic', severity_class: 'high_risk' }),
      finding('c', { topic_id: 'cancer_risk', severity_class: 'low_risk', evidence_tiers: ['A_clinical_guideline'] }),
      medicineFinding('m'),
    ]);
    const reasons = [...summary.concerns, ...(summary.medicine_notes ?? [])].map((concern) => concern.ranking_reason);
    expect(reasons.length).toBeGreaterThan(2);
    for (const reason of reasons) {
      expect(reason).not.toMatch(/\bpack\b|\bmarkers?\b|signal size|burden|ranks (?:above|below)/i);
      expect(reason).toMatch(/^[A-Z]/);
      for (const sentence of sentencesOf(reason)) expect(WORDS(sentence), sentence).toBeLessThanOrEqual(28);
    }
  });
});

describe('the sub-line says the condition the row\'s own translation names in full', () => {
  const LUPUS_TEXT = 'The T allele is linked to slightly higher odds of systemic lupus erythematosus in large studies. It does not mean you have or will develop lupus.';
  const lupus = (): TopFinding => finding('lupus', { plain_title: 'Lupus (SLE) locus (MIR3142HG)', gene: 'MIR3142HG', topic_id: 'immune_autoimmune_general' });

  it('reads only the claim from the translation: no allele letter, no study setting, nothing added', () => {
    expect(conditionPhraseFrom([LUPUS_TEXT])?.sentence).toBe('Linked to slightly higher odds of systemic lupus erythematosus.');
    expect(conditionPhraseFrom(['The C allele has been associated with higher odds of hyperemesis gravidarum in population studies.'])?.sentence)
      .toBe('Linked to higher odds of hyperemesis gravidarum.');
    expect(conditionPhraseFrom(['It is linked to a higher risk of blood clots in the veins (venous thromboembolism).'])?.sentence)
      .toBe('Linked to higher risk of blood clots in the veins (venous thromboembolism).');
    expect(conditionPhraseFrom([undefined, LUPUS_TEXT])?.condition).toBe('systemic lupus erythematosus');
    // An aside after a comma is not part of the condition; a list of conditions is kept whole.
    expect(conditionPhraseFrom(['One version is linked to higher odds of atrial fibrillation (AFib), a common irregular heartbeat.'])?.sentence)
      .toBe('Linked to higher odds of atrial fibrillation (AFib).');
    expect(conditionPhraseFrom(['It is linked to a higher risk of breast, ovarian, prostate and pancreatic cancer that runs in families.'])?.condition)
      .toBe('breast, ovarian, prostate and pancreatic cancer that runs in families');
  });

  it('says nothing for a side effect, a figure, a copy count or text with no such claim', () => {
    expect(conditionPhraseFrom(['Linked to a higher risk of side effects from irinotecan.'])).toBeNull();
    expect(conditionPhraseFrom(['Linked to slightly higher odds of hearing loss with age (about 4 to 5 percent more per copy).'])).toBeNull();
    expect(conditionPhraseFrom(['Linked to higher odds of two copies than no copies.'])).toBeNull();
    expect(conditionPhraseFrom(['This version slows an enzyme that breaks down some medicines.', ''])).toBeNull();
  });

  it('puts the full condition first, then the common-version line, and keeps the closing honesty line', () => {
    const copy: FindingPlainCopy = { condition_phrase: conditionPhraseFrom([LUPUS_TEXT]) };
    const [card] = summarize([lupus()], copy).concerns;
    expect(card.headline).toContain('Lupus (SLE)');
    expect(card.why).toMatch(/^Linked to slightly higher odds of systemic lupus erythematosus\. /);
    expect(card.why).toContain('It does not decide the outcome.');
    expect(card.why).not.toContain('Area of health');
    expect(card.why).not.toMatch(/\bT allele\b/);
  });

  it('prefers the translation condition to the generic "Area of health" fallback and never repeats the headline', () => {
    const base = summarize([lupus()]).concerns[0].why;
    const withPhrase = summarize([lupus()], { condition_phrase: conditionPhraseFrom([LUPUS_TEXT]) }).concerns[0].why;
    expect(withPhrase).not.toBe(base);
    // A headline that already names the condition keeps the old sub-line.
    const named = finding('lupus2', { plain_title: 'GENEQ T — higher systemic lupus erythematosus odds in studies', gene: 'GENEQ' });
    const [card] = summarize([named], { condition_phrase: conditionPhraseFrom([LUPUS_TEXT]) }).concerns;
    expect(card.headline.toLowerCase()).toContain('systemic lupus erythematosus');
    expect(card.why.toLowerCase()).not.toContain('linked to slightly higher odds of systemic lupus erythematosus');
  });

  it('keeps the shift sentence when the translation gives no size word', () => {
    const phrase = conditionPhraseFrom(['It is linked to higher risk of heart disease.']);
    const [card] = summarize([lupus()], { condition_phrase: phrase }).concerns;
    expect(card.why).toMatch(/^Linked to higher risk of heart disease\. /);
    expect(card.why).toMatch(/In studies it (?:nudges|moves)/);
  });

  it('is built from the shipped translation of a real lupus row through the report resolver', () => {
    const translation = laypersonTranslations.translations.find((row) => row.rsid === 'rs2431697');
    expect(conditionPhraseFrom([translation?.simpleMeaning, translation?.simpleImpact, translation?.signal])?.sentence)
      .toBe('Linked to slightly higher odds of systemic lupus erythematosus.');
  });
});

describe('conditionPhraseFrom: study-setting tails and unclear phrases', () => {
  it('drops a ", best shown in ..." tail and refuses phrases that talk about alleles, GWAS or a second direction', () => {
    expect(conditionPhraseFrom(['The APC I1307K version is linked to a somewhat higher risk of colon cancer, best shown in people of Ashkenazi Jewish ancestry.'])?.sentence)
      .toBe('Linked to somewhat higher risk of colon cancer.');
    expect(conditionPhraseFrom(['Linked to lower odds of myopia, and the common A allele with higher odds.'])).toBeNull();
    expect(conditionPhraseFrom(['Associated with higher odds of preeclampsia in a maternal GWAS.'])).toBeNull();
    expect(conditionPhraseFrom(['Linked to slightly higher odds of ADHD and slightly higher alcohol consumption.'])).toBeNull();
  });
});
