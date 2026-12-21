// ./src/lib/utils/planRowCopy.ts
/*
Purpose: Plain display words for the rows on the Plan tab and in the report's "what to do" lists: a sentence-case
test name (with the clinical term in brackets when the short name needs one), a plain line for the lab tier
("counselor" and "discuss" are data keys, not words a reader uses), and a plain gene line.
Run: imported by planActions.ts (row text and tag) and PlanView.svelte (gene line); unit-tested by planRowCopy.test.ts.
Inputs: a raw lab name from the actionability rules or from a marker's "confirm with" list, a lab tier, gene symbols.
Outputs: display strings only. Pure functions; nothing here changes which actions appear or how they are ranked.
Notes: A name that is already a full plain phrase (the lab catalogue names) passes through with a capital first letter.
The map keys are lowercase raw names; add an entry when a short raw name would read as jargon.
*/

/** Short raw names that read as jargon, with the plain name a reader sees (clinical term in brackets). */
const PLAIN_TEST_NAMES: Record<string, string> = {
  'serum ferritin': 'Ferritin blood test (iron stores)',
  ferritin: 'Ferritin blood test (iron stores)',
  'ferritin/iron panel': 'Iron blood tests (ferritin and iron panel)',
  'transferrin saturation': 'Transferrin saturation (how full your iron carriers are)',
  'tibc/transferrin': 'Iron-carrying blood tests (TIBC and transferrin)',
  'serum b12': 'Vitamin B12 blood test',
  'b12 status': 'Vitamin B12 blood test',
  'b12/folate': 'Vitamin B12 and folate blood tests',
  'folate/b12': 'Vitamin B12 and folate blood tests',
  'b12/mma': 'Vitamin B12 blood test, with MMA as a second check',
  'methylmalonic acid': 'Methylmalonic acid (MMA), a second check on vitamin B12',
  'omega-3 index': 'Omega-3 index (omega-3 level in your blood cells)',
  'vitamin d': 'Vitamin D blood test',
  'vitamin d status': 'Vitamin D blood test',
  '25-oh vitamin d': 'Vitamin D blood test (25-OH vitamin D)',
  'serum 25-hydroxyvitamin d': 'Vitamin D blood test (25-hydroxyvitamin D)',
  'serum 25(oh)d': 'Vitamin D blood test (25-hydroxyvitamin D)',
  homocysteine: 'Homocysteine blood test (linked to B vitamins and folate)',
  'serum homocysteine': 'Homocysteine blood test (linked to B vitamins and folate)',
  'fasting homocysteine': 'Homocysteine blood test (linked to B vitamins and folate)',
  'alt/ast/ggt': 'Liver blood tests (ALT, AST and GGT)',
  'alt/ast liver enzymes': 'Liver blood tests (ALT and AST)',
  'ast/alt liver enzymes': 'Liver blood tests (ALT and AST)',
  'liver enzymes': 'Liver enzyme blood tests',
  'liver labs': 'Liver blood tests',
  'liver markers': 'Liver blood tests',
  lipids: 'Cholesterol blood tests (lipids)',
  'lipid panel': 'Cholesterol panel (lipid panel)',
  'lipid panels': 'Cholesterol panel (lipid panel)',
  'fasting lipid panel': 'Fasting cholesterol panel (lipid panel)',
  'basal lipid panel': 'Cholesterol panel (lipid panel)',
  'fasting triglycerides': 'Fasting triglycerides (a blood fat)',
  triglycerides: 'Triglycerides (a blood fat)',
  'fasting tg': 'Fasting triglycerides (a blood fat)',
  'apob levels': 'ApoB (a count of cholesterol-carrying particles)',
  'apob/ldl-c': 'ApoB and LDL cholesterol blood tests',
  'apob/ldl/lp(a)': 'ApoB, LDL cholesterol and Lp(a) blood tests',
  'lipids/apob': 'Cholesterol and ApoB blood tests',
  'lipids/glucose/inflammation labs': 'Cholesterol, blood sugar and inflammation blood tests',
  'hs-crp': 'hs-CRP (a low-level inflammation blood test)',
  'hs-crp if useful': 'hs-CRP (a low-level inflammation blood test), if useful',
  'high-sensitivity crp (hs-crp)': 'hs-CRP (a low-level inflammation blood test)',
  'fasting insulin': 'Fasting insulin blood test',
  'fasting blood glucose': 'Fasting blood sugar (glucose)',
  'fasting glucose': 'Fasting blood sugar (glucose)',
  'blood glucose': 'Blood sugar (glucose) test',
  'glucose labs': 'Blood sugar (glucose) tests',
  'glucose/a1c': 'Blood sugar and HbA1c tests',
  'hba1c/glucose': 'HbA1c and blood sugar tests',
  'thyroid labs': 'Thyroid blood tests',
  'thyroid status': 'Thyroid blood tests',
  'thyroid antibodies': 'Thyroid antibody blood tests',
  'anti-tpo': 'Thyroid antibody test (anti-TPO)',
  'anti-tg': 'Thyroid antibody test (anti-Tg)',
  'tsh/free t4': 'Thyroid blood tests (TSH and free T4)',
  'serum tsh': 'Thyroid blood test (TSH)',
  'egfr/creatinine': 'Kidney function blood tests (eGFR and creatinine)',
  'kidney function': 'Kidney function blood tests',
  'renal function': 'Kidney function blood tests',
  electrolytes: 'Electrolyte blood tests (blood salts)',
  autoantibodies: 'Autoantibody blood tests (immune proteins that can target your own body)',
  'uric acid': 'Uric acid blood test (linked to gout)',
  urinalysis: 'Urinalysis (a urine test)',
  spirometry: 'Spirometry (a breathing test)',
  polysomnography: 'Sleep study (polysomnography)',
  'reproductive hormone labs if indicated': 'Reproductive hormone blood tests, if your doctor advises',
  'blood pressure': 'Blood pressure check',
  'resting blood pressure': 'Blood pressure check at rest',
  'inflammatory markers': 'Inflammation blood tests',
  'selenium status': 'Selenium blood test',
  'plasma selenium': 'Selenium blood test',
  'serum calcium': 'Calcium blood test',
  'vitamin d/calcium/pth': 'Vitamin D, calcium and PTH blood tests (bone minerals)',
  'clinical sequencing': 'Clinical gene sequencing (a lab test that reads a gene for changes)',
  sequencing: 'Clinical gene sequencing (a lab test that reads a gene for changes)',
  'clinical sequencing panel': 'Clinical gene panel (a lab test that reads several genes)',
  'clinical genotype confirmation': 'Clinical gene test to confirm the result',
  'clinical pgx panel': 'Medicine-gene test (a clinical PGx panel)',
  'clinical pgx test': 'Medicine-gene test (a clinical PGx test)',
  'clinical pgx assay': 'Medicine-gene test (a clinical PGx test)',
  'clinical pgx screening': 'Medicine-gene test (a clinical PGx test)',
  'clinical pharmacogenomic test': 'Medicine-gene test (a clinical PGx test)',
  'clinical pgx where drug-specific': 'Medicine-gene test for the specific medicine (clinical PGx)',
  'clinical pgx/drug monitoring': 'Medicine-gene test and drug level checks (clinical PGx)',
  'pgx panel': 'Medicine-gene test (a PGx panel)',
  'pgx confirmation': 'Medicine-gene test to confirm the result (PGx)',
  'dxa when indicated': 'Bone density scan (DXA), if your doctor advises',
  'dxa bone density scan if clinically indicated': 'Bone density scan (DXA), if your doctor advises',
  'breath test': 'Breath test',
  'hydrogen breath test': 'Hydrogen breath test (checks how you digest certain sugars)',
  colonoscopy: 'Colonoscopy (a camera check of the colon)',
  'cbc/mcv and serum b12': 'Blood count (CBC) and vitamin B12 tests',
};

/** Words that start lowercase on purpose (units, gene-style tokens): the first letter is left alone. */
const KEEP_LOWERCASE_START = /^[a-z]+[A-Z0-9]|^[a-z]+[-/(]\w*[A-Z]/;

function capitaliseFirst(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  if (KEEP_LOWERCASE_START.test(trimmed)) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * A reader-facing test name: a plain name when the raw one is short jargon, otherwise the raw name with a
 * capital first letter. Names that already read as a full phrase (the lab catalogue) are not rewritten.
 */
export function plainTestName(raw: string): string {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return name;
  const mapped = PLAIN_TEST_NAMES[name.toLowerCase()];
  if (mapped) return mapped;
  return capitaliseFirst(name);
}

const PLAIN_LAB_TIER: Record<string, string> = {
  counselor: 'Talk to a genetic counselor first',
  discuss: 'Bring this up at a routine visit',
  optional: 'Optional, or if you have symptoms',
};

/** The plain line for a lab tier ("counselor", "discuss", "optional"); anything else passes through as written. */
export function plainLabTier(tier: string): string {
  const key = String(tier ?? '').trim().toLowerCase();
  return PLAIN_LAB_TIER[key] ?? String(tier ?? '').trim();
}

/** Genes as a short sentence part: "Genes: HFE, TMPRSS6" (at most four, then "and N more"), or an empty string. */
export function plainGeneLine(genes: readonly string[], limit = 4): string {
  const list = genes.map((gene) => String(gene ?? '').trim()).filter(Boolean);
  if (list.length === 0) return '';
  const shown = list.slice(0, limit).join(', ');
  const rest = list.length - limit;
  const label = list.length === 1 ? 'Gene' : 'Genes';
  return rest > 0 ? `${label}: ${shown} and ${rest} more` : `${label}: ${shown}`;
}
