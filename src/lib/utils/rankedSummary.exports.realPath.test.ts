// ./src/lib/utils/rankedSummary.exports.realPath.test.ts
/*
Real-path check of the ranked "Your summary" in every export and in Ask AI.

The unit tests beside each module use a hand-written summary. This file instead builds a report from PUBLIC marker
metadata in the shipped packs (no person's data; the only invented part is a synthetic call so the markers are
evaluated), derives the summary the way the app does (`summaryForReport`), and runs EVERY export path with it:
personal / clinician / AI Markdown, the bundle files, the AI review JSON, the Ask AI system prompt, the consultation
pack, and the starter questions. It also runs a synthetic summary that carries the newer optional fields
(`signal_size`, `medicine_notes`) through the same paths, so they are checked whether or not the ranking engine
already fills them.

Run: pnpm test. Nothing is sent anywhere; no real DNA is read.
*/
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./markerPacksState.svelte', () => ({
  markerPacksStore: {
    manifest: {
      packs: [
        { id: 'metabolic', label: 'Metabolic Health & T2D' },
        { id: 'pgx', label: 'Pharmacogenomics' },
      ],
    },
    packs: {},
  },
}));

import metabolic from '../marker-packs/metabolic.json';
import pgx from '../marker-packs/pgx.json';
import type { EvaluatedMarker, EvaluatedSection, GeneratedReport, GenomeSample } from '../types/genomics';
import { buildClinicianSummary } from './clinicianSummary';
import { buildSystemPrompt, getDynamicQuestions } from './aiPrompt';
import { buildConsultationPack, CONSULTATION_BUDGETS, toProviderMessages } from './consultationContextPack';
import { EMPTY_PROFILE_CONTEXT } from './profileContext';
import {
  buildRankedSummaryBlock,
  buildRankedSummaryPayload,
  rankedSummaryRulesBlock,
  renderAiSummaryMarkdown,
  renderPersonalSummaryMarkdown,
} from './rankedSummaryContext';
import { SYNTHETIC_DISCLAIMER, syntheticReportSummary } from './rankedSummaryTestFixture';
import { buildReportAudienceMarkdown, personalContextLines, type ReportExportAudience } from './reportAudienceExport';
import { buildAiReviewJson, buildReportBundleFiles } from './reportBundleExport';
import { summaryForReport } from './reportSummaryCache';
import { GENOTYPE_LIKE_PATTERN } from './reportSummaryRules';
import type { ReportSummary, SummaryConcern } from './reportSummary.types';

// ---------------------------------------------------------------------------
// Synthetic report built from public pack metadata

interface PackMarker {
  rsid: string; gene?: string; variant_name?: string; effect_allele?: string; impact?: string;
  evidence_tier?: string; interpretation?: string; effect_direction?: string; confirm_with?: string[];
  clinical_confirmation_required?: boolean; clinical_semantics?: unknown; variant_type?: string;
}
type Pack = { markers: PackMarker[] };

function evaluated(raw: PackMarker, pack: string): EvaluatedMarker {
  const allele = raw.effect_allele || 'A';
  return {
    link_id: `real:${pack}:${raw.rsid}`, rsid: raw.rsid, gene: raw.gene ?? '', variant_name: raw.variant_name ?? '',
    chromosome: '1', position: null, user_genotype: `${allele}${allele}`, normalized_genotype: null,
    effect_allele: allele, effect_count: 2, impact: raw.impact ?? '', evidence_tier: raw.evidence_tier ?? '',
    interpretation: raw.interpretation ?? '', effect_direction: raw.effect_direction,
    severity_class: 'moderate_risk', assertion_status: 'Verified', interpretation_allowed: true,
    sources: [], db_enriched_sources: [], clinvar_significance: null, clinvar_conditions: null,
    clinvar_review_status: null, gwas_top_trait: null, gwas_best_pvalue: null, gwas_association_count: null,
    population_af: null, population_rarity: null, confirm_with: raw.confirm_with ?? [], do_not_claim: [],
    clinical_confirmation_required: raw.clinical_confirmation_required === true,
    clinical_semantics: raw.clinical_semantics, variant_type: raw.variant_type,
  } as unknown as EvaluatedMarker;
}

function section(name: string, key: string, pack: Pack, rsids: string[]): EvaluatedSection {
  const markers = rsids.map((rsid) => {
    const raw = pack.markers.find((marker) => marker.rsid === rsid);
    if (!raw) throw new Error(`pack ${key} has no ${rsid}`);
    return evaluated(raw, key);
  });
  return { name, markers, section_signal_score: 0, summary: {} } as unknown as EvaluatedSection;
}

function reportOf(sections: EvaluatedSection[]): GeneratedReport {
  return {
    schema_version: '2.0.0', export_format: 'normalized_sparse', generated_at: '2026-12-19T00:00:00.000Z',
    title: 'Synthetic export check', description: 'Synthetic export check', overall_signal_score: 0, variants: {},
    user_calls: {}, category_links: {}, enrichment: {}, sections,
  } as unknown as GeneratedReport;
}

const METABOLIC = 'Metabolic Health & T2D';
const PGX = 'Pharmacogenomics';
const metabolicSection = () => section(METABOLIC, 'metabolic', metabolic as Pack, ['rs13266634', 'rs17782313', 'rs10811661']);
const pgxSection = () => section(PGX, 'pgx', pgx as Pack, ['rs4149056', 'rs9923231', 'rs4244285']);

const sample = { id: 1, name: 'Example', genetic_sex: 'unknown' } as unknown as GenomeSample;

// ---------------------------------------------------------------------------
// Cases: every export path runs against each of these.

const fullReport = reportOf([metabolicSection(), pgxSection()]);
const medicineReport = reportOf([pgxSection()]);
const emptyReport = reportOf([]);

function emptySynthetic(): ReportSummary {
  return { ...syntheticReportSummary(), concerns: [], medicine_notes: [], more_concerns_count: 0, eat: [], limit: [], lenses: [], narrative: [] };
}
function medicineOnlySynthetic(): ReportSummary {
  return { ...syntheticReportSummary(), concerns: [], more_concerns_count: 0, eat: [], limit: [], lenses: [], narrative: [] };
}

interface Case { name: string; report: GeneratedReport; summary: ReportSummary; }

const cases: Case[] = [
  { name: 'full report, real ranking', report: fullReport, summary: summaryForReport(fullReport)! },
  { name: 'medicine-only report, real ranking', report: medicineReport, summary: summaryForReport(medicineReport)! },
  { name: 'report with no results, real ranking', report: emptyReport, summary: summaryForReport(emptyReport)! },
  { name: 'full report, summary with signal_size and medicine_notes', report: fullReport, summary: syntheticReportSummary() },
  { name: 'full report, zero concerns', report: fullReport, summary: emptySynthetic() },
  { name: 'full report, medicine notes only', report: fullReport, summary: medicineOnlySynthetic() },
];

// ---------------------------------------------------------------------------
// Helpers

const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
const allOf = (summary: ReportSummary): SummaryConcern[] => [...summary.concerns, ...(summary.medicine_notes ?? [])];

function optionsFor(report: GeneratedReport, summary: ReportSummary | undefined, audience: ReportExportAudience) {
  return {
    audience, report, sample, summary,
    includeRawGenotypes: audience !== 'personal',
    profileContext: EMPTY_PROFILE_CONTEXT,
  };
}

/** The text of one `## ` section, from its heading to the next `## ` heading. */
function sectionOf(markdown: string, heading: string): string {
  const start = markdown.indexOf(`\n${heading}\n`);
  if (start < 0) return '';
  const next = markdown.indexOf('\n## ', start + heading.length + 2);
  return markdown.slice(start + 1, next < 0 ? undefined : next);
}

/** Every use of "diagnos..." in a ranked text must be a denial ("not a diagnosis", "never ... a diagnosis"). */
function expectNoDiagnosisClaim(label: string, text: string): void {
  for (const match of text.matchAll(/diagnos\w*/gi)) {
    const before = text.slice(Math.max(0, (match.index ?? 0) - 70), match.index ?? 0);
    expect(before, `${label}: "${text.slice(Math.max(0, (match.index ?? 0) - 40), (match.index ?? 0) + 20)}"`)
      .toMatch(/\b(?:not|no|never|neither|nor|without)\b/i);
  }
  expect(text, label).not.toMatch(/\b(?:diagnosed with|diagnosis of|you (?:are|have been) diagnosed|this is a diagnosis)\b/i);
}

function emptyProfile() {
  return {
    goals: '', challenges: '', relevantBodySystems: '', reproductiveHormoneContext: '', diet: '',
    supplements: '', medications: '', bloodwork: '', diagnoses: '', supportiveTests: '', injectProfile: false,
  };
}

function promptParams(report: GeneratedReport, summary: ReportSummary | undefined) {
  return {
    selectedSample: sample,
    generatedReport: report,
    selectedPacks: { metabolic: true, pgx: true },
    onlyActiveFindings: true,
    contextMode: 'active_findings' as const,
    consultationMode: 'general' as const,
    userProfile: emptyProfile(),
    systemInstructions: 'Be careful with claims.',
    laypersonMap: {},
    summary,
  };
}

function packInput(report: GeneratedReport, summary: ReportSummary | undefined, provider: 'chatgpt' | 'ollama') {
  return {
    askText: 'Explain my top concerns in simple words',
    selectedSample: sample,
    generatedReport: report,
    selectedPacks: { metabolic: true, pgx: true },
    contextMode: 'full_selected' as const,
    consultationMode: 'general' as const,
    userProfile: emptyProfile(),
    systemInstructions: 'Be careful with claims.',
    laypersonMap: {},
    history: [],
    provider,
    summary,
  };
}

const parseJsonContext = (prompt: string) => JSON.parse(prompt.slice(prompt.indexOf('[JSON CONTEXT]') + '[JSON CONTEXT]'.length));
const parseBlock = (block: string) => JSON.parse(block.replace(/^\[RANKED SUMMARY\]\n/, ''));

// ---------------------------------------------------------------------------
// Preconditions: the real ranking gives the cases something to check

describe('the real ranking feeds the export checks', () => {
  it('ranks something for the full report and keeps medicine results out of the personal-risk list', () => {
    const summary = cases[0].summary;
    expect(summary.concerns.length).toBeGreaterThan(0);
    expect(summary.concerns.length).toBeLessThanOrEqual(5);
  });

  it('gives a medicine-only report no personal-risk or habit concern', () => {
    const summary = cases[1].summary;
    expect(allOf(summary).length).toBeGreaterThan(0);
    for (const concern of allOf(summary)) expect(['medicine', 'confirm-first']).toContain(concern.kind);
  });

  it('gives a report with no results no concern', () => {
    expect(cases[2].summary.concerns).toEqual([]);
    expect(cases[2].summary.medicine_notes ?? []).toEqual([]);
  });

  it('is the same object the app reuses for the same report', () => {
    expect(summaryForReport(fullReport)).toBe(cases[0].summary);
  });
});

// ---------------------------------------------------------------------------
// Invariants for every export path, for every case

describe.each(cases)('every export path: $name', ({ report, summary }) => {
  const personal = () => buildReportAudienceMarkdown(optionsFor(report, summary, 'personal'));
  const ai = () => buildReportAudienceMarkdown(optionsFor(report, summary, 'ai'));

  it('opens the personal Markdown with Your summary, once, before every other section', () => {
    const markdown = personal();
    expect(markdown.match(/^## .*/m)?.[0]).toBe('## Your summary');
    expect(markdown.match(/^## Your summary$/gm)).toHaveLength(1);
    expect(markdown).not.toContain('## Ranked summary');
  });

  it('lists the ranked concerns in rank order with headline, why, what to do and how sure', () => {
    const text = sectionOf(personal(), '## Your summary');
    const shown = summary.concerns.slice(0, 5);
    let last = -1;
    shown.forEach((concern, index) => {
      const at = text.indexOf(`${index + 1}. **${flat(concern.headline)}**`);
      expect(at, `concern ${index + 1} is listed`).toBeGreaterThan(last);
      last = at;
      expect(text).toContain(`Why: ${flat(concern.why)}`);
      expect(text).toContain(`What to do: ${flat(concern.what_to_do)}`);
      expect(text).toContain(`How sure: `);
      expect(text).toContain(flat(concern.evidence_label));
      if (concern.applies_when) expect(text).toContain(`Applies to: ${flat(concern.applies_when)}`);
      if (concern.signal_size) expect(text).toMatch(/Signal size: (?:Larger|Medium|Smaller)\./);
    });
    if (shown.length === 0) expect(text).not.toContain('### What matters most');
  });

  it('shows "Before you take a medicine" exactly when there are medicine notes, apart from the ranked list', () => {
    const text = sectionOf(personal(), '## Your summary');
    const notes = summary.medicine_notes ?? [];
    if (notes.length === 0) {
      expect(text).not.toContain('### Before you take a medicine');
      return;
    }
    const block = text.slice(text.indexOf('### Before you take a medicine'));
    for (const note of notes.slice(0, 3)) expect(block).toContain(`**${flat(note.headline)}**`);
    expect(block).toContain('These are not risks you have.');
    // A medicine note never sits in the numbered, ranked list above it.
    const ranked = text.slice(0, text.indexOf('### Before you take a medicine'));
    for (const note of notes) expect(ranked).not.toContain(`**${flat(note.headline)}**`);
  });

  it('reads plainly when there is nothing to rank: it says so and never claims there is nothing there', () => {
    const text = sectionOf(personal(), '## Your summary');
    if (summary.concerns.length > 0 || (summary.medicine_notes ?? []).length > 0) return;
    expect(text).toMatch(/stood out|No single result/);
    expect(text).not.toContain('### What matters most');
    expect(text).not.toContain('### Before you take a medicine');
  });

  it('puts ranked_summary at the top level of the AI review JSON, once, with no duplicates and no genotype-like text', () => {
    const raw = buildAiReviewJson({ ...optionsFor(report, summary, 'ai'), profileContext: EMPTY_PROFILE_CONTEXT });
    const parsed = JSON.parse(raw);
    expect(Object.keys(parsed)).toContain('ranked_summary');
    expect(parsed.ranked_summary).toEqual(JSON.parse(JSON.stringify(summary)));
    expect(parsed.dna_analysis).not.toHaveProperty('ranked_summary');
    expect(raw.split('"ranked_summary"')).toHaveLength(2);
    const items = allOf(parsed.ranked_summary as ReportSummary);
    expect(new Set(items.map((item) => item.concern_id)).size).toBe(items.length);
    expect(new Set(items.map((item) => flat(item.headline))).size).toBe(items.length);
    const findingIds = items.flatMap((item) => item.source_finding_ids);
    expect(new Set(findingIds).size).toBe(findingIds.length);
    expect(JSON.stringify(parsed.ranked_summary)).not.toMatch(GENOTYPE_LIKE_PATTERN);
  });

  it('puts the summary in the personal and AI bundle files, and not in the clinician ones', () => {
    for (const audience of ['personal', 'clinician', 'ai'] as const) {
      const files = buildReportBundleFiles(optionsFor(report, summary, audience));
      const analysis = JSON.parse(files.find((file) => file.filename === 'dna_analysis.json')!.content);
      const markdown = files.find((file) => file.filename === 'report.md')!.content;
      if (audience === 'clinician') {
        expect(analysis).not.toHaveProperty('ranked_summary');
        expect(markdown).not.toContain('Your summary');
        expect(markdown).not.toContain('Ranked summary');
      } else {
        expect(analysis.ranked_summary).toEqual(JSON.parse(JSON.stringify(summary)));
        expect(markdown).toContain(audience === 'personal' ? '## Your summary' : '## Ranked summary');
      }
    }
  });

  it('leaves the clinician handoff and the print sheet exactly as they are without a summary', () => {
    const withSummary = buildReportAudienceMarkdown(optionsFor(report, summary, 'clinician'));
    const without = buildReportAudienceMarkdown(optionsFor(report, undefined, 'clinician'));
    expect(withSummary).toBe(without);
    // Same files and bytes in the bundle (the manifest carries a clock, so it is left out).
    const bundle = (value: ReportSummary | undefined) => buildReportBundleFiles(optionsFor(report, value, 'clinician'))
      .filter((file) => file.filename !== 'manifest.json');
    expect(bundle(summary)).toEqual(bundle(undefined));
    // The print sheet reads the clinician summary only; it takes no ranked summary at all.
    const contextLines = personalContextLines(optionsFor(report, summary, 'clinician'));
    const print = JSON.stringify(buildClinicianSummary({ report, sample, contextLines }));
    expect(print).not.toContain('Your summary');
    expect(print).not.toContain('Foods to eat');
    const sheet = readFileSync(new URL('../components/report/ClinicianPrintSheet.svelte', import.meta.url), 'utf8');
    expect(sheet).not.toMatch(/rankedSummary|reportSummary|ranked_summary/);
  });

  it('keeps AI Markdown to its own ranked block, after the review instructions', () => {
    const markdown = ai();
    const block = sectionOf(markdown, '## Ranked summary');
    expect(markdown.indexOf('## AI review instructions')).toBeLessThan(markdown.indexOf('## Ranked summary'));
    expect(block).toContain('Everything here is probable or potential, nothing is guaranteed');
    expect(block).not.toMatch(GENOTYPE_LIKE_PATTERN);
    if ((summary.medicine_notes ?? []).length > 0) expect(block).toContain('### Medicine notes (not ranked)');
    else expect(block).not.toContain('Medicine notes');
  });

  it('shows no raw "Higher in studies —" or "Lower in studies —" title in any export or in Ask AI', () => {
    // The engine's generated lead-in is capitalised and sits at the start of a title; a sentence that merely says "higher in studies" is fine.
    const raw = /\b(?:Higher|Lower) in studies\s+[—-]\s+\S/g;
    const hits: string[] = [];
    const scan = (where: string, text: string) => {
      for (const match of text.matchAll(raw)) {
        const at = match.index ?? 0;
        hits.push(`${where}: ...${flat(text.slice(Math.max(0, at - 40), at + 90))}...`);
      }
    };
    for (const audience of ['personal', 'clinician', 'ai'] as const) {
      scan(`${audience} Markdown`, buildReportAudienceMarkdown(optionsFor(report, summary, audience)));
      for (const file of buildReportBundleFiles(optionsFor(report, summary, audience))) scan(`${audience} bundle ${file.filename}`, file.content);
    }
    scan('AI review JSON', buildAiReviewJson({ ...optionsFor(report, summary, 'ai'), profileContext: EMPTY_PROFILE_CONTEXT }));
    scan('system prompt', buildSystemPrompt(promptParams(report, summary)));
    scan('consultation turn', buildConsultationPack(packInput(report, summary, 'chatgpt')).turnBlock);
    expect(hits.join(' || ')).toBe('');
  });

  it('never says "diagnosis" as a claim, in any ranked text', () => {
    expectNoDiagnosisClaim('personal summary', sectionOf(personal(), '## Your summary'));
    expectNoDiagnosisClaim('ai summary', sectionOf(ai(), '## Ranked summary'));
    expectNoDiagnosisClaim('payload', JSON.stringify(buildRankedSummaryPayload(summary)));
    expectNoDiagnosisClaim('rules', rankedSummaryRulesBlock());
    expectNoDiagnosisClaim('markdown render', renderPersonalSummaryMarkdown(summary) + renderAiSummaryMarkdown(summary));
  });

  it('leads the Ask AI system prompt context with ranked_summary and never changes the rest', () => {
    const prompt = buildSystemPrompt(promptParams(report, summary));
    const parsed = parseJsonContext(prompt);
    expect(Object.keys(parsed)[0]).toBe('ranked_summary');
    expect(parsed.ranked_summary).toEqual(JSON.parse(JSON.stringify(buildRankedSummaryPayload(summary))));
    expect(prompt).toContain(rankedSummaryRulesBlock());
    expect(prompt).toContain('Nothing is guaranteed');
    expect(JSON.stringify(parsed.ranked_summary)).not.toMatch(GENOTYPE_LIKE_PATTERN);
    const ids = (parsed.ranked_summary.concerns as Array<{ headline: string }>).map((concern) => flat(concern.headline));
    expect(new Set(ids).size).toBe(ids.length);
    // Without a summary the prompt carries neither the block nor the rules.
    const plain = buildSystemPrompt(promptParams(report, undefined));
    expect(plain).not.toContain('ranked_summary');
    expect(plain).not.toContain('[RANKED SUMMARY RULES]');
  });

  it('sends the same ranked block through the consultation pack for both providers, first and whole', () => {
    for (const provider of ['chatgpt', 'ollama'] as const) {
      const pack = buildConsultationPack(packInput(report, summary, provider));
      expect(pack.summaryBlock).toBe(buildRankedSummaryBlock(summary));
      expect(parseBlock(pack.summaryBlock!)).toEqual(JSON.parse(JSON.stringify(buildRankedSummaryPayload(summary))));
      const messages = toProviderMessages(pack);
      expect(messages[1].content).toContain('[RANKED SUMMARY]');
      expect(messages[2].content).toContain('[SESSION CONTEXT]');
      expect(pack.instructions).toContain(rankedSummaryRulesBlock());
      // At the default budgets nothing is cut: the existing safety wording survives next to the new rules.
      expect(pack.report.notices.join(' ')).not.toMatch(/truncated/i);
      expect(pack.instructions).toContain('Do not diagnose diseases or conditions.');
      expect(pack.instructions.length).toBeLessThanOrEqual(CONSULTATION_BUDGETS[provider].instructionsMaxChars);
    }
  });

  it('never trims the summary block or its rules, even when the token budget is tiny', () => {
    const saved = { ...CONSULTATION_BUDGETS.chatgpt };
    try {
      CONSULTATION_BUDGETS.chatgpt.turnContextChars = 300;
      CONSULTATION_BUDGETS.chatgpt.instructionsMaxChars = 400;
      const pack = buildConsultationPack(packInput(report, summary, 'chatgpt'));
      expect(pack.summaryBlock).toBe(buildRankedSummaryBlock(summary));
      expect(() => parseBlock(pack.summaryBlock!)).not.toThrow();
      expect(pack.instructions).toContain(rankedSummaryRulesBlock());
      expect(pack.report.charCounts.summary).toBe(pack.summaryBlock!.length);
    } finally {
      Object.assign(CONSULTATION_BUDGETS.chatgpt, saved);
    }
  });

  it('adds starter questions only when there is something to ask about', () => {
    const plain = getDynamicQuestions({});
    const questions = getDynamicQuestions({}, summary);
    const extra = questions.length - plain.length;
    const wants = (summary.concerns.length > 0 ? 1 : 0)
      + (summary.eat.length > 0 || summary.limit.length > 0 ? 1 : 0)
      + (summary.concerns.some((concern) => concern.applies_when) ? 1 : 0)
      + ((summary.medicine_notes ?? []).length > 0 ? 1 : 0);
    expect(extra).toBe(wants);
    expect(questions.slice(extra)).toEqual(plain);
    expect(getDynamicQuestions({}, null)).toEqual(plain);
    for (const question of questions.slice(0, extra)) expectNoDiagnosisClaim(question.label, question.text);
  });
});

// ---------------------------------------------------------------------------
// The newer optional fields, end to end

describe('signal_size and medicine_notes', () => {
  const summary = syntheticReportSummary();

  it('carry through the personal Markdown in plain words, with the medicine list after the ranked one', () => {
    const text = sectionOf(buildReportAudienceMarkdown(optionsFor(fullReport, summary, 'personal')), '## Your summary');
    expect(text).toContain('Signal size: Larger. Studies saw a bigger effect for this kind of result.');
    expect(text.indexOf('### What matters most')).toBeLessThan(text.indexOf('### Before you take a medicine'));
    expect(text.indexOf('### Before you take a medicine')).toBeLessThan(text.indexOf('### Foods to eat more of'));
    expect(text).toContain('do not change a medicine on your own');
  });

  it('carry through the AI JSON, the system prompt context and the consultation block as separate, unranked notes', () => {
    const json = JSON.parse(buildAiReviewJson({ ...optionsFor(fullReport, summary, 'ai'), profileContext: EMPTY_PROFILE_CONTEXT }));
    expect(json.ranked_summary.medicine_notes).toHaveLength(1);
    const prompt = parseJsonContext(buildSystemPrompt(promptParams(fullReport, summary)));
    expect(prompt.ranked_summary.concerns.map((concern: { kind: string }) => concern.kind)).not.toContain('medicine');
    expect(prompt.ranked_summary.medicine_notes).toHaveLength(1);
    expect(prompt.ranked_summary.medicine_notes[0]).not.toHaveProperty('rank');
    expect(prompt.ranked_summary.medicine_notes_note).toContain('not ranked risks and not personal risks');
    expect(prompt.ranked_summary.concerns[0].signal_size).toBe('larger');
    const pack = buildConsultationPack(packInput(fullReport, summary, 'chatgpt'));
    expect(parseBlock(pack.summaryBlock!).medicine_notes[0].applies_when).toContain('statin');
  });

  it('tell the model nothing is guaranteed, not to rank or diagnose medicine notes, and never to give a dose', () => {
    const rules = rankedSummaryRulesBlock();
    expect(rules).toContain('Nothing is guaranteed');
    expect(rules).toContain('medicine_notes are listed apart from the ranked concerns');
    expect(rules).toContain('Do not rank them, do not call them a diagnosis');
    expect(rules).toContain('never give a dose or tell anyone to start, stop or change a medicine');
    expect(rules).toContain('probable, not certain, and worth reviewing with a doctor or pharmacist');
  });

  it('are tolerated when both are absent', () => {
    const old = syntheticReportSummary();
    delete old.medicine_notes;
    old.concerns = old.concerns.map((concern) => ({ ...concern, signal_size: undefined }));
    const personal = buildReportAudienceMarkdown(optionsFor(fullReport, old, 'personal'));
    expect(personal).not.toContain('Signal size');
    expect(personal).not.toContain('Before you take a medicine');
    const prompt = parseJsonContext(buildSystemPrompt(promptParams(fullReport, old)));
    expect(prompt.ranked_summary).not.toHaveProperty('medicine_notes');
  });
});

// ---------------------------------------------------------------------------
// Script test: prints what a reader and a model actually get, so it can be read from the builder log.

describe('script: print the rendered summary', () => {
  it('prints the personal Markdown summary and the compact AI block for the full report and the medicine-only report', () => {
    for (const item of [cases[0], cases[1], cases[3]]) {
      const personal = sectionOf(buildReportAudienceMarkdown(optionsFor(item.report, item.summary, 'personal')), '## Your summary');
      const block = buildRankedSummaryBlock(item.summary);
      const pack = buildConsultationPack(packInput(item.report, item.summary, 'chatgpt'));
      // eslint-disable-next-line no-console
      console.log([
        '',
        `===== PERSONAL MARKDOWN "Your summary": ${item.name} =====`,
        personal,
        '',
        `===== COMPACT AI BLOCK: ${item.name} (${block.length} characters) =====`,
        block,
        '',
        `===== MODEL RULES in the pack instructions: ${item.name} (${pack.instructions.length} of ${CONSULTATION_BUDGETS.chatgpt.instructionsMaxChars} characters) =====`,
        pack.instructions.slice(pack.instructions.indexOf('[RANKED SUMMARY RULES]')),
        '',
      ].join('\n'));
    }
    expect(SYNTHETIC_DISCLAIMER.length).toBeGreaterThan(0);
  });
});
