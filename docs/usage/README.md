# Using Genomics Caddy

This page covers the desktop workflow after [first launch](../../README.md#first-launch).
It is not a medical guide.

## Reference catalogs

Signed GitHub builds do not ship ClinVar, dbSNP, GWAS, PharmGKB, or the
liftover chain. Install the coordinate map from the welcome screen or **Settings**
(left sidebar footer) → **Data & updates** → **Liftover assembly** before any DNA
file is checked or analyzed. The app validates the chain, not just its presence.

Curated SNP interpretations also require a forward-strand reference allele set
from the marker record or installed dbSNP data. If neither is available, that
marker is labeled not evaluated and contributes no genotype-derived result.

Download public reference catalogs from the welcome screen or **Settings** →
**Data & updates** → **Sync All Missing**. Catalog downloads can run before a
profile is imported; wait until each catalog is downloaded **and indexed**
before relying on its results. The current ClinVar variant and submission
summary downloads together are about 865 MB compressed; their local indexes
require extra disk space. Transfer estimates use reported file size and
observed speed; indexing reports processed rows and does not invent a
byte-based ETA for decompressed data.

The sidebar's **Updates & data** card shows the state of the app, the marker
packs, the reference databases and the genome map in one place. **Check now**
runs every check. When a check cannot finish, the row says why (for example no
connection, the publisher took too long, or nothing is published at that
address) and that your installed app, packs and databases keep working. If one
database source cannot be reached, updates found for the others are still
listed. **Open in Settings** goes to the panel where that item is changed.

If a profile was imported before the coordinate map was installed, reimport its
source file afterward when you need mapped genomic positions.

## Limits

- Personalized findings and follow-ups identify a matched DNA marker or
  user-provided symptom, lab, medication, goal, or history as their basis.
  Catalog locus/gene overlap is labeled as research when the study allele is
  not verified against the profile call. Unrelated conditions and generic
  recommendations are not presented as personal findings; general education
  is labeled separately when requested.
- Consumer-array DNA is probabilistic context, not a diagnosis.
- Hair-health cards appear only for exact matched hair-marker associations or
  when a user supplies a hair-health question. They keep pattern-loss,
  hair-shaft shape/thickness, density, and greying findings separate; they do
  not calculate a hair-loss score or choose a treatment. Hair-care, lab, and
  supplement follow-up is general symptom/history-led guidance, not derived
  from the matched allele. Explicit scalp questions route a symptom-level
  differential for dryness, dandruff/seborrheic dermatitis, psoriasis/eczema,
  product irritation, and possible infection; flakes or oiliness do not identify
  a cause. Facial/body-hair and beard traits are separated from clinical
  hirsutism and from scalp markers; population research is not presented as a
  carrier finding or personal prediction. For reported shedding/thinning, the
  AI can connect only user-supplied history or measured findings to potential
  contributors such as illness, rapid weight loss, nutrient deficiency,
  malabsorption, thyroid/hormone context, or medication timing. A DNA finding
  in a gut, nutrient, hormone, immune, or drug-response pack does not by itself
  establish a hair cause. Topic-specific female-pattern, alopecia-areata, CCCA,
  or hirsutism context is sent only when the user asks about that topic or
  describes the relevant pattern. No current hair marker diagnoses a scalp
  disorder, deficiency, hormone state, or hair-loss cause.
- Missing or uncalled markers stay **unknown**, not negative evidence.
- Chromosome-pattern output (`Female-like`, `Male-like`, `Unknown`, `Uncertain`,
  or `Inconclusive`) is a conservative consumer-array routing hint, not a
  clinical karyotype. Mixed X/Y calls do not diagnose mosaicism or chimerism;
  the display does not determine gender identity, anatomy, fertility,
  pregnancy, or hormone status.
- When the pattern is **Inconclusive**, the app may offer a one-time prompt to
  open the optional reproductive/hormone Context settings. The chromosome
  indicator in the profile header or Active profiles list can reopen that
  explanation at any time.
  Context is user-provided routing information; it never changes the DNA
  result. No biological-sex answer is required.
- Reproductive, cycle, contraceptive, menopause, postpartum, and pelvic-disease
  prompts require context you enter. DNA does not infer them.
- Fibroid prompts are clinician-workup context, not a DNA risk score, diagnosis,
  recurrence/growth prediction, or treatment selector. The app can organize
  user-entered imaging, symptoms, prior treatment/pathology, and goals; common
  inherited associations cannot establish whether a fibroid is present or
  explain a particular person's recurrence. Five selected GWAS loci may be
  reported separately as population research associations; they are not summed
  into a personal score and do not predict IUD suitability or response. A small
  number of specific hereditary syndromes require separate clinical genetics
  evaluation.
- Raw DNA never by itself changes medication, high-dose supplements, botanical
  products, or a permanent restrictive diet.
- The metabolic pack includes four exploratory GLP-1 medicine response or
  tolerability associations from a 2026 GWAS. They are reported only for an
  exact matched allele and remain population research: they do not predict a
  person's weight loss or side effects, establish "GLP-1 resistance," or guide
  medicine choice or dose. TCF7L2 diabetes susceptibility is not a GLP-1 drug
  response test.
- The app does not check drug-drug interactions or compare a user's medication
  list. That requires a separate current-medication and clinical-context
  review; DNA alone cannot establish an interaction or safety for a person.
- Common neuropsych SNPs do not diagnose ADHD, depression, anxiety, or another
  mental-health condition; they do not measure dopamine or other brain
  neurotransmitters. The app does not calculate a psychiatric polygenic score
  or choose a supplement or medication from these markers.

## Import

Supported inputs: AncestryDNA and 23andMe style `.txt`, `.csv`, `.tsv`, and
ZIP. A clean local check starts the import automatically. Skipped rows,
warnings, an unrecognized format/build, or an existing profile name pause for
review; replacing an existing profile always needs explicit confirmation.

1. Choose the file in the sidebar import panel.
2. Clean previews proceed directly to local import. If rows were skipped,
   warnings were found, or the format/build was unrecognized, review
   vendor/format, accepted vs skipped rows, source build, orientation evidence,
   liftover availability, and warnings before choosing **Import profile** or
   **Cancel**.
3. If the profile name already exists, choose **Replace profile** or **Cancel**.
4. The app reads, normalizes coordinates, ingests genotypes, and prepares the
   report. Replacing an existing profile always waits for confirmation. When
   preparation completes, the screen advances automatically; if it remains on
   the completed screen, choose **Continue to report**. During report
   preparation, the screen shows the active step, marker or genome-scan counts,
   exact matches found, and elapsed time. A current-step estimate appears after
   enough scan progress is available.

Empty files and conflicting duplicate marker rows are rejected. `NN` stays
no-data. Mixed `N` calls are blocked as ambiguous.

**Replace** rebuilds the existing profile ID after confirmation and keeps
entered Context/Diary. A **different name** creates a separate profile.
**Delete** removes that profile’s genotype database and profile-scoped
browser state.

GRCh37 sources map forward when the local UCSC chain is present. Explicit
GRCh38 sources keep source coordinates and use inverse mapping for GRCh37
when available. Unmapped positions stay explicit.

## Reading the report

| Mode | Purpose |
| --- | --- |
| **Simple** (default) | Plain-language findings, next steps, compact guidance |
| **Clinical** | Sources, claim boundaries, technical coverage |
| **Compare** | Simple and Clinical side by side |

Use Simple first. Filters can hide benign/uncalled markers; they do not turn
unknown coverage into a clean bill of health. Cancer and PGx sections that
require clinical confirmation suppress fake-precise risk percentages.

Findings with an authored biological or life-stage applicability show a compact
context badge, such as **Pregnancy**, **Postpartum**, **Menopause**, or
**Hormone therapy**. Cards show the primary badge; additional context stays
behind a `+N more` disclosure that expands in the page flow. These badges
describe why a finding may be relevant; they do not infer pregnancy, current
hormone levels, anatomy, or reproductive status from DNA.

When **Pregnancy / postpartum / lactation** context is explicitly selected, the
clinical prompt separates routine nausea from severe vomiting/hyperemesis,
gestational diabetes, gestational hypertension/preeclampsia, and perinatal mood
symptoms (including depression/anxiety, mania, and postpartum psychosis). It
asks about prior pregnancy timing, symptoms, diagnoses, measured tests, and
care. A small number of research-only GWAS lead variants provide pathway
context; they are not combined into a pregnancy score. GDF15 findings are
especially sensitive to maternal-versus-fetal contribution, and common DNA
cannot forecast an individual pregnancy. Standard prenatal glucose and blood
pressure monitoring and perinatal mental-health screening remain the clinical
routes. Severe vomiting/dehydration, preeclampsia warning signs, suicidality,
or postpartum psychosis need prompt clinical assessment.

The report separates **catalog-linked associations** on curated findings from
**potential disease associations** discovered by scanning the full imported
genome against the local ClinVar variant and condition-specific submission
indexes. The latter requires both ClinVar indexes, a known source build, and
verified allele orientation; only exact single-base matches are included. A
vendor header's strand statement is used when present (including "forward (+)
strand" wording); otherwise at least 200 strand-unambiguous calls must agree
with ClinVar's reference alleles at 98% or more.

Matches are shown as one **condition at one exact DNA marker** and grouped as
**May be relevant**, **One-copy carrier pattern**, or **Unclear or mixed
evidence**. Copy counts and inheritance are never combined across different
markers. If lab records for the same exact marker and condition disagree on the
copy count or relevance, the count is left unresolved and the entry is shown as
unclear. A ClinVar variant-wide conflict is identified as broader than the
condition-specific lab reports. Unnamed lab records stay separate rather than
being merged into an invented condition. The first two groups require ClinVar's
variant-wide summary to be Pathogenic or Likely pathogenic without conflicts,
plus Definitive, Strong, or Moderate ClinGen inheritance for the gene: dominant
conditions with one copy, or recessive/X-linked conditions with two copies (one
copy on X for XY-pattern profiles), are "may be relevant"; one copy of a
recessive or X-linked variant is a "carrier pattern". Uncertain, protective,
low-penetrance, and risk-factor-only records stay unclear. Variants whose
variant-wide summary is benign are dropped, as are records with explicit
somatic/oncogenic labels. Only copy counts are serialized, never allele bases.
GWAS rows remain locus–trait statistics, ClinGen entries gene-level
disease-validity context, and ClinPGx entries medication-response annotations.

Matched BRCA1/2 hereditary-cancer routes also show a sourced cross-site note
for clinically confirmed pathogenic/likely pathogenic results. Depending on
the specific gene and variant, age, history, and relevant tissues, counseling
may include male breast and prostate cancer and pancreatic cancer across sexes.
This is separate from the app's common-variant prostate research context;
neither a consumer-array match nor a prostate marker count establishes a
hereditary BRCA result. See [NCI BRCA guidance](https://www.cancer.gov/publications/pdq/information-summaries/genetics/brca-genes-hp-pdq).

When the Neurotransmitter & Mood Resiliency pack is present, a **Brain, mood &
attention** panel organizes symptom history, daily impact, sleep/medication
context, clinician assessment routes, and NIMH guides for ADHD, depression, and
generalized anxiety. When available, published GWAS links are labeled as
population locus associations; the local index does not align study effect
alleles to the person's genotype or estimate personal risk. The app does not
calculate a psychiatric polygenic score. The PGS Catalog is a directory of
published scoring models, not a personal result; candidate models require
model-specific validation, ancestry and platform review, allele harmonization,
and adequate coverage before any future score could be responsibly considered.
A dopamine-pathway result is not evidence of low dopamine or an indication for
a dopamine-targeting supplement. Assessment and support should follow the
person's symptoms, history, preferences, and clinical context.

The curated mood context also includes selected research-only loci from the
2026 premenstrual-symptom GWAS and a 2026 cross-trait study of premenstrual
disorder and postpartum depression, plus broader 2025 bipolar GWAS pathway
findings. These cohort-level associations are not interchangeable phenotypes
and are not a diagnostic marker combination. The gut-brain axis is active
research, but host DNA does not show a person's current gut microbiome,
inflammation, hormone/receptor activity, or neurotransmitter concentrations;
use symptoms, labs, medication history, and clinician assessment for those
questions.

POTS and dysautonomia appear as clinical context, not a DNA score. Standing-
related symptoms, positional heart rate/blood pressure, medication context, and
other possible causes are matters for clinical evaluation; the app does not
recommend salt loading, supplements, or medication changes from DNA.

EBV prompts distinguish a question about recent infection, past exposure,
symptoms, viral-load testing, or a diagnosed complication. Human SNP calls do
not show whether EBV is present, active, or reactivated. The linked host-control
GWAS used whole-genome sequencing reads as a population proxy for persistent
viral load; it is not a consumer-array EBV test. Clinician-directed serology
and, in selected settings, quantitative PCR answer different clinical
questions.

Congenital-condition prompts collect relevant diagnosis and family-history
context and point to clinical genetics, condition-specific carrier testing,
prenatal screening or diagnostic testing, and newborn screening as appropriate.
Common-SNP arrays cannot comprehensively assess chromosome changes, structural
variants, most pathogenic variants, or non-genetic causes, and a negative array
does not rule out a congenital condition or carrier status. Prenatal screening
and diagnostic testing are different and should be discussed with the treating
obstetric/genetics team.

For fibroids, the clinician discussion prompts distinguish symptom control
from treating the fibroid itself and include fibroid location and uterine-cavity
distortion as details to review with the treating clinician. For example,
ACOG describes a progestin-releasing IUD as an option for some people whose
fibroids do not distort the uterine cavity; it may reduce bleeding but does not
treat the fibroids themselves ([ACOG](https://www.acog.org/womens-health/faqs/uterine-fibroids),
[NICE NG88](https://www.nice.org.uk/guidance/ng88/chapter/Recommendations)).
This is general background, not an assessment of an individual's suitability.

For a bounded local report, the GWAS Catalog index retains up to the 24
strongest study records per rsID (ordered by reported p-value), including
available study title, authorship, sample descriptions, reported effect text,
and source identifiers. This cap does not imply that the catalog contains only
24 associations for that marker. Catalog-reported risk-allele strings are
population-study metadata and are not aligned to the profile's calls.
An index created by an earlier app version must be rebuilt to include these
details: open **Research → Research scope**, choose **Re-sync GWAS Catalog**,
then confirm the second click. The installed source file is re-indexed locally
when it is available; this step does not read or alter profile databases.

Long lab follow-up lists open with the highest-priority group; lower-priority
groups and the deep-dive health-area directory expand in place. Counts keep the
full scope visible without crowding the first report view.

Optional **Context** and **Diary** fields (medications, allergies, labs,
cycle/menopause/postpartum notes, diet, and product labels) stay per-profile.
They inform chat and dashboard prompts.
They never become genotype evidence.

## Exports and sharing

Use **Share this report** under the report header.

| Format | Raw genotype calls |
| --- | --- |
| Personal Simple / Report PDF | Presentation; not the technical trace |
| Clinician PDF | Findings to review first with the marker named; no full call table |
| AI-ready JSON, AI Review ZIP, Clinician Handoff | Included for the exported findings |

The **Clinician handoff** opens with a one-page summary: findings to review
first (each with its evidence tier, suggested confirmation, and limit),
pharmacogenomic coverage, follow-up to discuss, and only the context you
entered. Details follow, with unevaluated rows kept separate so they are never
read as negative results. **Clinician PDF** prints that same summary to hand to a
doctor: one to two pages for typical and heavy reports, up to three when every
section is full. Each flagged finding also shows its published effect size and
clinical actionability when the pack records them. Long patient-entered text is
shortened with a note pointing to the full handoff, and tables that are capped say
how many rows they left out. All of it is generated by the tool from your
matched findings; no AI writes it.

Clinician and AI bundles also carry import provenance, claim boundaries, and
a privacy note. Share them only with the intended clinician, counselor, or
AI endpoint. Connected Chat includes raw calls for whatever finding scope
that session saved. The chat handoff file lists raw calls only for the findings
it shows and marks AI replies as AI-generated; a remote Ollama URL or ChatGPT / OpenAI destination is
disclosed in the UI.

Audience ZIP bundles contain `report.md`, `dna_analysis.json`, `context.json`,
`diary.csv`, `manifest.json`, and `PRIVACY.txt`.

## Marker packs and updates

The marker packs that drive every interpretation live in `marker-packs/` under
the data folder. Settings → Marker packs shows which set produced your reports
and whether it matches the packs built into the app.

- **App updates refresh unedited packs.** On launch an untouched pack is
  replaced by the new built-in version after a backup (`marker-packs/.backups`,
  newest five kept). A pack you edited is kept and flagged. Your own
  `research_found` pack is never touched.
- **Reset to built-in** replaces one flagged pack after backing up your copy;
  **Restore** puts a backed-up file back (also backed up first).
- **Check for pack updates** downloads the public `pack-bundle.json` and pack
  files from the project's GitHub `pack-channel` release, verifies the signature
  against the app's updater key, checks each file's SHA-256, loads every pack
  with the engine's own strict reader, and only then shows what would change.
  Nothing is written until you press **Apply update**. Only an HTTPS GET of
  public files leaves your computer; no genotype, profile or setting is sent. A
  bundle older than the last one applied, built from source older than your app,
  or needing a newer app is refused or reported.

## Where data lives

Plaintext SQLite under `App/Data/` (next to a release binary, or the
configured data root):

- `user_genome.db` — profile registry and app settings
- `samples/<id>/genome.db` — that profile’s genotypes, chat, and research

Prefer full-disk encryption for at-rest protection. Deleting a profile in the
UI removes its `samples/<id>/` folder.

## Related

- MCP for agents: [../mcp/README.md](../mcp/README.md)
- Connected AI chat (Ollama or ChatGPT plan): [../ai-chat/README.md](../ai-chat/README.md)
