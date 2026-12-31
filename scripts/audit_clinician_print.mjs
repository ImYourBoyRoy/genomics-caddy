#!/usr/bin/env node
/**
 * Renders the printable clinician summary (ClinicianPrintSheet.svelte) with synthetic data in headless
 * Chrome, prints it to PDF on Letter and A4, and checks page count and clipping.
 *
 *   node scripts/audit_clinician_print.mjs                 audit and print a table
 *   node scripts/audit_clinician_print.mjs --out <dir>     keep the PDFs and PNG previews in <dir>
 *   node scripts/audit_clinician_print.mjs --chrome <path> use a specific Chrome/Chromium
 *
 * Scenarios: empty, typical, heavy and worst (every capped table full, long real pack wording, long patient-reported
 * context). The sheet's contract is one to two pages for typical and heavy reports and at most three for the
 * extreme case; nothing may be silently cut (overflow is stated in the sheet itself).
 *
 * Needs Chrome or Chromium and poppler's `pdfinfo`; without them the audit says so and exits 0, because
 * it is a layout check, not a correctness gate. Synthetic data only; it never reads a genotype.
 * The Tauri webviews print through WebView2 (Chromium) on Windows, WKWebView on macOS and WebKitGTK on
 * Linux, so a Chrome pass is evidence for the Chromium path only.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const keepDir = value('--out');
// One to two pages for typical and heavy reports; the extreme case (every capped table full, long patient text) may
// take a third, and must still print every overflow note.
const MAX_PAGES = { empty: 1, typical: 2, heavy: 2, worst: 3 };

function findChrome() {
  const candidates = [value('--chrome'), process.env.CHROME_BIN, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']
    .filter(Boolean);
  for (const name of candidates) {
    const probe = spawnSync(name, ['--version'], { encoding: 'utf8' });
    if (probe.status === 0) return name;
  }
  return null;
}

const chrome = findChrome();
const havePdfinfo = spawnSync('pdfinfo', ['-v']).error == null;
if (!chrome || !havePdfinfo) {
  console.log(`Clinician print audit skipped: ${!chrome ? 'no Chrome/Chromium found' : 'pdfinfo (poppler-utils) not found'}.`);
  process.exit(0);
}

// --- synthetic summaries, built from real pack wording so line lengths are realistic -----------------------
const packDir = path.join(root, 'src', 'lib', 'marker-packs');
const manifest = JSON.parse(fs.readFileSync(path.join(packDir, 'manifest.json'), 'utf8'));
const markers = manifest.packs.flatMap((pack) => JSON.parse(fs.readFileSync(path.join(packDir, `${pack.id}.json`), 'utf8')).markers);
const wordy = markers
  .filter((m) => /^rs\d+$/.test(m.rsid) && Array.isArray(m.confirm_with) && m.confirm_with.length >= 2 && Array.isArray(m.do_not_claim) && m.do_not_claim.length >= 1)
  .sort((a, b) => (b.confirm_with.join('; ').length + b.do_not_claim[0].length) - (a.confirm_with.join('; ').length + a.do_not_claim[0].length));

const READING_GUIDE = [
  'A consumer-array call is an observation, not a diagnosis. Common variants are probabilistic context.',
  '“Not evaluated” means no scored conclusion was produced; it is not a negative result.',
  'The patient’s full report in Genomics Caddy gives the evidence, limits and sources behind each finding.',
  'Nothing in this document recommends starting, stopping, or changing a medication.',
];

function priorityRows(count) {
  const seen = new Set();
  const rows = [];
  for (const m of wordy) {
    if (seen.has(m.rsid)) continue;
    seen.add(m.rsid);
    rows.push({
      gene: m.gene,
      rsid: m.rsid,
      topic: m.variant_name || m.gene,
      copies: '1 copy of the T version (one copy, written twice)',
      evidence: 'Tier A: clinical guideline',
      confirmation: `${m.confirm_with.slice(0, 3).join('; ')}${m.confirm_with.length > 3 ? ` (+${m.confirm_with.length - 3} more in the full report)` : ''}`,
      limit: m.do_not_claim[0],
    });
    if (rows.length === count) break;
  }
  return rows;
}

const CONDITIONS = [
  'Hereditary breast and ovarian cancer syndrome; Fanconi anemia, complementation group D1; Breast-ovarian cancer, familial, susceptibility to, 2',
  'Cardiomyopathy, dilated, 1A; Left ventricular noncompaction; Familial hypertrophic cardiomyopathy and related disorders',
  'Lynch syndrome; Colorectal cancer, hereditary nonpolyposis, type 1; Endometrial carcinoma',
  'Hereditary hemochromatosis type 1',
  'Long QT syndrome 1; Jervell and Lange-Nielsen syndrome 1; Short QT syndrome 2',
];

function pgxRows(count) {
  const labels = ['CYP2C19 and clopidogrel', 'CYP2C9 and warfarin / NSAIDs', 'DPYD and fluoropyrimidines', 'TPMT / NUDT15 and thiopurines', 'SLCO1B1 and statins', 'CYP2D6 and opioids / tamoxifen', 'CYP3A5 and tacrolimus', 'UGT1A1 and irinotecan / atazanavir', 'CYP2B6 and efavirenz', 'VKORC1 and warfarin dosing', 'G6PD and oxidant drugs', 'NAT2 and hydralazine'];
  return labels.slice(0, count).map((label, i) => ({
    label,
    status: i % 3 === 0 ? 'Incomplete' : 'Components called; phenotype needs clinical interpretation',
    callable: 'rs1057910, rs1799853, rs4244285, rs4986893',
    unavailable: i % 2 ? 'none' : 'rs28371686, rs9332131, rs7900194, rs28371685',
  }));
}

function testRows(count) {
  const names = ['Targeted germline panel for hereditary cancer genes', 'Serum ferritin and transferrin saturation', 'Clinical CYP2C19 genotype (full diplotype)', 'Fasting lipid panel with lipoprotein(a)', 'Resting ECG with QTc', 'Homocysteine, B12 and folate', 'Thyroid antibodies with TSH', 'HbA1c with fasting glucose'];
  return names.slice(0, count).map((name) => ({ name, reason: 'The report lists a marker that a confirmed laboratory result would settle.', basis: 'HFE C282Y, BRCA2 K3326X, CYP2C19*2' }));
}

function clinvarRows(count) {
  return CONDITIONS.slice(0, count).map((conditions, i) => ({
    gene: ['BRCA2', 'MYH7', 'MSH6', 'HFE', 'KCNQ1'][i],
    rsid: `rs${28897000 + i * 1117}`,
    conditions,
    copies: i % 2 ? '2 copies' : '1 copy',
    classification: 'Pathogenic; criteria provided, multiple submitters, no conflicts',
  }));
}

const CONTEXT_LONG = [
  { label: 'Medications (self-reported)', value: 'Atorvastatin 40 mg nightly; metformin 1000 mg twice daily; levothyroxine 100 mcg each morning; sertraline 50 mg; lisinopril 10 mg; omeprazole 20 mg; albuterol inhaler as needed; clopidogrel 75 mg' },
  { label: 'Supplements / OTC products (self-reported)', value: 'Vitamin D3 4000 IU; magnesium glycinate 400 mg; omega-3 fish oil 2 g; methylfolate 1 mg; B12 sublingual 1000 mcg; creatine monohydrate 5 g; ashwagandha 600 mg; melatonin 3 mg' },
  { label: 'Selected reproductive context', value: 'Postpartum, breastfeeding' },
  { label: 'Allergies and sensitivities', value: 'Penicillin (rash), sulfa antibiotics (hives), shellfish, latex' },
  { label: 'Family history noted', value: 'Father: myocardial infarction at 52; maternal aunt: breast cancer at 46; maternal grandmother: colon cancer at 61' },
];

const QUESTIONS = [
  'Does this finding fit my symptoms or my family history?',
  'Which clinical test confirms it, and who orders it?',
  'Should relatives be offered testing if it is confirmed (cascade testing)?',
  'What does this mean for screening, surveillance or treatment, if it is confirmed?',
  'If the lab reports uncertain significance or a different result, what happens next?',
];

// The three call types have the longest lab requests; rows rotate through them so the worst case prints all of them.
const LAB_REQUESTS = [
  ['Sequencing file (exome or genome VCF) call', 'Targeted confirmation of this exact variant, or sequencing of the whole gene with deletion/duplication analysis, in a clinical laboratory'],
  ['Deletion or duplication read from a sequencing file', 'Deletion/duplication analysis (chromosomal microarray, MLPA or a clinical panel with copy-number calling) to confirm the exact breakpoints'],
  ['Consumer DNA array genotype', 'Targeted confirmation of this exact variant (for example single-site Sanger sequencing or a clinical gene panel) in a clinical laboratory'],
];

function counselor(count, overflow = 0, changes = 0) {
  return {
    confirmations: Array.from({ length: count }, (_, i) => ({
      gene: ['BRCA2', 'MYH7', 'MSH6', 'HFE', 'KCNQ1'][i % 5],
      marker: `rs${28897000 + i * 1117}`,
      callSource: LAB_REQUESTS[i % 3][0],
      labRequest: LAB_REQUESTS[i % 3][1],
    })),
    confirmationsOverflow: overflow,
    changesHeadline: changes ? `Since 2026-01-05, ClinVar's update changed your findings: ${changes} reclassified.` : '',
    changeLines: Array.from({ length: changes }, () => 'BRCA2 · Hereditary breast and ovarian cancer syndrome: Uncertain significance → Likely pathogenic (more concerning)'),
    questions: QUESTIONS,
  };
}

function summary(kind) {
  const base = {
    profileName: 'Synthetic Profile',
    sexLabel: 'Female-like (XX chromosome pattern; only isolated Y-probe calls, consistent with array cross-hybridization)',
    generatedAt: '2026-11-28T12:00:00.000Z',
    dataLine: 'AncestryDNA array file · build GRCh37 · allele orientation: forward strand (verified) · 601,431 rows lifted over, 1,204 unmapped',
    readingGuide: READING_GUIDE,
    counts: { evaluated: 612, priority: 3, notEvaluated: 310, notOnArray: 180, pgxIncomplete: 4, clinvar: 1 },
    priority: [], priorityOverflow: 0, clinvar: [], clinvarOverflow: 0, tests: [], testsOverflow: 0, pgx: [], context: [],
    callType: 'array',
    counselor: counselor(0),
  };
  if (kind === 'empty') return { ...base, counts: { ...base.counts, priority: 0, pgxIncomplete: 0, clinvar: 0 } };
  if (kind === 'typical') {
    return { ...base, priority: priorityRows(3), clinvar: clinvarRows(1), counselor: counselor(1), tests: testRows(4), pgx: pgxRows(4), context: CONTEXT_LONG.slice(0, 2) };
  }
  if (kind === 'heavy') {
    return {
      ...base,
      counts: { ...base.counts, priority: 14, pgxIncomplete: 6, clinvar: 6 },
      priority: priorityRows(6), priorityOverflow: 8,
      clinvar: clinvarRows(3), clinvarOverflow: 3,
      counselor: counselor(6, 0, 2),
      tests: testRows(6), testsOverflow: 2,
      pgx: pgxRows(8), context: CONTEXT_LONG.slice(0, 3),
    };
  }
  return {
    ...base,
    counts: { ...base.counts, priority: 27, pgxIncomplete: 9, clinvar: 11 },
    priority: priorityRows(10), priorityOverflow: 17,
    clinvar: clinvarRows(5), clinvarOverflow: 6,
    callType: 'sequencing',
    counselor: counselor(12, 2, 7),
    tests: testRows(8), testsOverflow: 6,
    pgx: pgxRows(12), context: CONTEXT_LONG,
  };
}

// --- render with the project's own Svelte pipeline ------------------------------------------------------------
const { createServer } = await import(pathToFileURL(path.join(root, 'node_modules', 'vite', 'dist', 'node', 'index.js')).href);
const { svelte } = await import(pathToFileURL(path.join(root, 'node_modules', '@sveltejs', 'vite-plugin-svelte', 'src', 'index.js')).href);

const server = await createServer({
  root,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  plugins: [svelte({ compilerOptions: { css: 'injected' }, })],
  ssr: { noExternal: [] },
});

const workDir = keepDir ? path.resolve(keepDir) : fs.mkdtempSync(path.join(os.tmpdir(), 'clinician-print-'));
fs.mkdirSync(workDir, { recursive: true });
const results = [];
try {
  const module = await server.ssrLoadModule('/src/lib/components/report/ClinicianPrintSheet.svelte');
  const { render: ssrRender } = await server.ssrLoadModule('svelte/server');
  for (const kind of ['empty', 'typical', 'heavy', 'worst']) {
    const output = ssrRender(module.default, { props: { summary: summary(kind) } });
    for (const paper of ['Letter', 'A4']) {
      const html = `<!doctype html><html lang="en" data-print-target="clinician"><head><meta charset="utf-8"><title>Clinician summary ${kind}</title>${output.head}<style>@media print { @page { size: ${paper}; margin: 0.55in; } }</style></head><body><div class="clinician-print-host">${output.body}</div></body></html>`;
      const file = path.join(workDir, `clinician-${kind}-${paper}.html`);
      const pdf = path.join(workDir, `clinician-${kind}-${paper}.pdf`);
      fs.writeFileSync(file, html);
      const printed = spawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, pathToFileURL(file).href], { encoding: 'utf8', timeout: 120000 });
      if (printed.status !== 0 || !fs.existsSync(pdf)) throw new Error(`Chrome could not print ${kind}/${paper}: ${printed.stderr?.slice(-300)}`);
      const info = spawnSync('pdfinfo', [pdf], { encoding: 'utf8' }).stdout;
      const pages = Number(/Pages:\s+(\d+)/.exec(info)?.[1] ?? NaN);
      const text = spawnSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' }).stdout || '';
      const flat = text.replace(/\s+/g, ' ');
      const handoffMissing = kind !== 'empty' && !(/Ask the lab for/.test(flat) && /Questions to bring to the counselor/.test(flat));
      results.push({ kind, paper, pages, pdf, text, handoffMissing, hasFooter: /How to read this summary/.test(text), hasHeading: /Review first/.test(text) });
      if (keepDir) spawnSync('pdftoppm', ['-png', '-r', '60', pdf, pdf.replace(/\.pdf$/, '')]);
    }
  }
} finally {
  await server.close();
}

let failed = false;
console.log('scenario  paper   pages  footer  sections');
for (const r of results) {
  const problems = [];
  if (!(r.pages >= 1 && r.pages <= MAX_PAGES[r.kind])) problems.push(`${r.pages} pages (limit ${MAX_PAGES[r.kind]})`);
  if (!r.hasFooter) problems.push('reading guide missing');
  if (!r.hasHeading) problems.push('Review first section missing');
  if (r.handoffMissing) problems.push('lab request or counselor questions not printed');
  if (r.kind === 'worst') {
    // Capped tables must say what they left out instead of silently dropping it.
    const notes = [['flagged findings? (is|are) not shown', 'priority overflow'], ['ClinVar variants? (is|are) not shown', 'ClinVar overflow'], ['more follow-up items? (is|are) not shown', 'follow-up overflow']];
    for (const [pattern, label] of notes) {
      if (!new RegExp(pattern, 'i').test(r.text.replace(/\s+/g, ' ').replace(/\s+/g, ' '))) problems.push(`${label} note not printed`);
    }
  }
  if (problems.length) failed = true;
  console.log(`${r.kind.padEnd(9)} ${r.paper.padEnd(6)} ${String(r.pages).padStart(5)}  ${r.hasFooter ? 'yes' : 'NO '}     ${problems.length ? 'FAIL: ' + problems.join('; ') : 'ok'}`);
}
if (!keepDir) fs.rmSync(workDir, { recursive: true, force: true });
else console.log(`PDFs and previews kept in ${workDir}`);
process.exit(failed ? 1 : 0);
