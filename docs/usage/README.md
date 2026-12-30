# Using Genomics Caddy

This page covers the desktop workflow after [getting started](../../README.md#get-started).
It is not a medical guide.

## Reference databases

The app ships without ClinVar, dbSNP, GWAS, PharmGKB or the coordinate map. With
no profile yet, the main window walks you through three steps: the coordinate map,
the research databases, then your DNA file. You can add your DNA while downloads
run, or skip the databases for now.

**The coordinate map** (the liftover chain) comes first: no DNA file is checked or
analyzed until it is installed and passes validation. It is also in **Settings →
Data & updates → Liftover assembly**. If a profile was imported before the map was
installed, reimport its source file when you need mapped positions.

A curated marker is scored only with a forward-strand allele set from its record
or installed dbSNP data. Otherwise it is labeled not evaluated.

### The Databases page

**Databases** in the left rail says what to do next and offers one button for it
(download, update, try again or check). Below, each database shows what it adds,
its state (**Ready**, **Needs sorting**, **Not downloaded**, **Update available**
or **Problem**), the next step, and an **About** line with its size, date,
publisher and source address. The sidebar's **Reference data** card shows the
short summary; **Update checks** under it covers the app, marker packs, databases
and coordinate map.

A database counts as ready only once it is downloaded **and indexed**. Wait for
that before relying on its results: a missing database match is not evidence that
there is no association.

### Downloading

- Allow about 14 GB of free disk space for all nine. The two ClinVar summaries
  alone are about 865 MB compressed. The app checks free space before it starts.
- Up to three files download at once, never two from the same server, and each is
  indexed as soon as it lands. Size, speed and time estimate update as they go.
- A dropped connection is retried by itself, up to eight tries over about three
  minutes. **Cancel** keeps the partial file, and a later run continues from it
  when the saved file and the server's byte range still match.
- A percentage is bytes received, not progress of indexing or analysis.

### Updates

In **Settings → Data & updates** choose **Manual** (the default), **Tell me when
updates are ready** or **Update automatically**, and whether the app looks for
updates when it opens (at most once a day) or only when you press **Check for
updates**. A check only compares; only Automatic mode downloads, and never a file
you deleted. Installed data loads from disk without waiting for a check, and if
one source cannot be reached the others are still listed.

Changes are detected by file content hash when available, with server revision
metadata as a fallback. Some servers give no stable revision, so a check cannot
always prove a file is unchanged; **Force re-download** fetches a fresh copy. A
server's filename or date is not necessarily the publisher's release number, and
row totals before and after are database size, not record-by-record changes.

ClinPGx offers a live API and downloads; the API schema version is not the data
release. CPIC publishes its own [release history](https://github.com/cpicpgx/cpic-data/releases),
and structured data can omit caveats, so read the
[full CPIC guideline](https://www.clinpgx.org/page/cpicResources) for medicines.

### Freeing space

**Settings → Data & updates → Storage and removal** shows free space and what
missing databases still need, can clean up partial downloads (it asks first and
never touches a running one), and removes a source file, a single database, or
everything the app downloaded. Purging also removes the coordinate map and gnomAD
indexes. It keeps your DNA profiles, reports, exports, local VCF files and
settings.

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
- The profile header shows **Sex: Male**, **Female**, or **Unknown**; the Active
  profiles list uses the matching sex symbol. The DNA result is estimated from
  available sex-chromosome calls in a consumer array; it is not a clinical
  karyotype. Mixed X/Y calls do
  not diagnose mosaicism or chimerism and do not establish anatomy, fertility,
  pregnancy, or hormone status.
- Select **Edit** next to the sex in the header (or the profile list) to correct a DNA result that
  is wrong for the profile. Choose **Male**, **Female**, or **Use DNA result**.
  A correction is stored as user-provided profile context, affects sex-based
  suggestion ordering, and never changes the underlying DNA calls. If the DNA
  result is **Unknown**, the app may offer this editor once; it can always be
  reopened from the profile header or list.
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

Supported inputs are raw DNA files from any source that uses one of these layouts:

| Input | Layout the importer recognises | Notes |
| --- | --- | --- |
| AncestryDNA-style array export | `.txt`, `.csv` or `.tsv` with five columns: rsid, chromosome, position, allele1, allele2 | A file with five or more columns and no header is read this way |
| 23andMe-style array export | Four columns: rsid, chromosome, position, genotype (`call` is also accepted) | Living DNA files use this layout; they are labelled Living DNA when the file says so |
| MyHeritage / FamilyTreeDNA | Four columns with a `RESULT` genotype column, usually quoted CSV | Shown under its own vendor name |
| ZIP | A `.zip` holding one of the array files above (up to 32 entries, 250 MB uncompressed) | A VCF inside a ZIP is not read; extract it first |
| Sequencing VCF | `.vcf`, `.vcf.gz` or `.vcf.bgz`, exome or whole genome, GRCh37 or GRCh38 | First sample only; see [sequencing files](../features.md#sequencing-files). Curated markers need an rsID in the ID column |

The importer identifies a file by its layout, not by who produced it. It names a vendor (Format/vendor
in the import review and exports) only when the file's own comment lines name exactly one, or the header is
specific to that vendor (the AncestryDNA allele columns, the MyHeritage / FamilyTreeDNA `RESULT` column).
Otherwise the label says "23andMe-style layout (vendor not stated)" or "AncestryDNA-style layout (vendor not
stated)", and the file is still read as a consumer array. Compressed text (`.txt.gz`), BAM, CRAM and FASTQ
are not read. Genotypes may use `A C G T`, `N`, `I`/`D` (kept, but not matched to curated indel
alleles) and `-`, `--` or `00` for no-calls.

A clean local check starts the import automatically. Skipped rows,
warnings, an unrecognized format/build, or an existing profile name pause for
review; replacing an existing profile always needs explicit confirmation.

1. Choose **Add a DNA profile** in the sidebar (or step 3 on a first start) and pick the file.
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

If an import fails, the error screen says whether the profile was saved and offers
**Try again**. Closing the window during an import asks first. If the app is stopped
while replacing a profile, the previous data is put back at the next start.

Empty files and conflicting duplicate marker rows are rejected. `NN` stays
no-data. Mixed `N` calls are blocked as ambiguous.

**Replace** rebuilds the existing profile ID after confirmation and keeps
entered Context/Diary. A **different name** creates a separate profile.
**Delete** removes that profile’s genotype database and profile-scoped
browser state.

### Which profile opens at start

The window opens as soon as start-up finishes; start-up never builds a report. What happens next depends on how many profiles you have:

- **No profile:** the welcome and import screen.
- **One profile:** it opens by itself.
- **Two or more:** the app asks **Whose results do you want to open?** with one large row per profile (name, sex and imported date). Use the arrow keys or Tab to move, **Enter** or **Open** to open one. Nothing is calculated for a profile you did not pick. Tick **Remember my choice and open it next time** to skip the question on later starts.

The Report tab then shows its own progress while that one profile's report builds. You can switch profiles any time from **Your DNA** in the left bar. If the remembered profile is deleted, the choice is forgotten and the app asks again. Change it under **Settings → General → Open at start**: **Ask me each time**, or **Always open** a named profile. The setting is kept on this computer as the profile number only (no name and no DNA), and it does nothing while you have a single profile.

GRCh37 sources map forward when the local UCSC chain is present. Explicit
GRCh38 sources keep source coordinates and use inverse mapping for GRCh37
when available. Unmapped positions stay explicit.

## Reading the report

| Mode | Purpose |
| --- | --- |
| **Simple** (default) | Plain-language findings, next steps, compact guidance |
| **Clinical** | Sources, claim boundaries, technical coverage |
| **Compare** | Simple and Clinical side by side |

### How the Report is laid out

The **Report** tab (Simple mode) is four short views, so you can stop reading after
the first card or go as deep as you like: **Overview**, **Health & medicines**,
**Food & movement** and **All findings**. The bar at the top switches between them.

- **The short version** is the first card. It says how many results are worth
  knowing about and lists the top few under **At a glance**, ranked, each with a
  plain headline, one line of detail and an evidence tag. **Start here** points to
  the one to read first. Press anywhere on a row (or its **Details** button) to open
  the full write-up in place. **How to read this**, under the cards, explains the
  labels. **Save personal report** and **Share or export** sit in the bar at the top
  of every view; the AI files include raw genotype calls, so share them on
  purpose.
- Under the card, quick cards list foods that supply the nutrients you may be low
  on, foods to lean on, foods to go easy on, and what to check before taking a
  medicine. The food cards are general nutrition, not treatment, and the medicine
  card never tells you to start, stop or change a dose: ask your doctor or
  pharmacist.
- **Health & medicines** holds *Review first*, medicine notes, health topics and
  allergies, and labs. **Food & movement** holds nutrients, foods, supplements and
  training. **All findings** holds every marker by area, the public databases and the
  sources. There, one health area is open at a time, and in the Simple reading mode one
  finding inside it. Longer parts open and close, and your choice is remembered per profile.
- Profiles are shown by name in the sidebar and the header ("Pat", not
  "Pat_AncestryDNA.txt"). The name you imported is still what is stored, and it
  appears in tooltips, exports and the **Open at start** list.

Opening a profile you have opened before is fast: the app keeps the last report it
built for that profile and shows it as "Opened your saved report". It builds a new
one when your DNA data, the marker packs, a reference database, the genome map or
the app version changed, and **Refresh current report** (right-click menu) always
rebuilds it. A saved report that is damaged is ignored and rebuilt. While
reference databases are downloading or indexing, a new report can take longer; the
loading card says so. Where the time went is in the app log as
`[REPORT_TIMING]` lines (one per step, no DNA values).

A ClinVar file indexed by an older version gets two small extra indexes once, in
the background, at the next start. If you open a report while that runs, the
loading card says "Optimizing the ClinVar file for faster reports (runs once, takes
a minute or two)" and the report starts when it finishes; the step is skipped (and
reports still work, only slower) when the disk is nearly full or a download is
running, and tried again at the next start. Saved reports are rebuilt once after
it, because the ClinVar file changed. New or re-indexed ClinVar files get the
indexes as part of **Index now**.

Use Simple first. Filters can hide benign/uncalled markers; they do not turn
unknown coverage into a clean bill of health. Cancer and PGx sections that
require clinical confirmation suppress fake-precise risk percentages.

In Simple mode, **Context-dependent association** means the marker's relevance
may vary with other factors; it does not give a biological direction by itself.
Open **Marker-specific interpretation** to read the curated wording for that
matched marker. A higher/lower effect is stated only when the wording supports
it; otherwise direction is not established in this report. DNA does not measure
current hormone, nutrient, immune, or pathway levels.

Common BPD and bipolar GWAS lead loci are not shown as condition indicators or
match-count prompts in the personalized report. The symptom and literature
resource is available only when the user explicitly asks for that research
context. It is not a genetic score or diagnosis; absent research loci cannot
rule either condition in or out.

When asked for general psychiatric genetics, the assistant may also describe
published population-level genetic correlations among bipolar disorder,
borderline personality disorder, depression, and ADHD. These correlations vary
with study population, phenotype, subtype, and ascertainment. They do not show
that one person has a related diagnosis, and are not matched to that person's
DNA or used as a personal risk score.

Condition-linked model results require a complete, exact pattern defined by a
curated model. Current examples are the common APOE diplotypes and the F5
Factor V Leiden + F2 prothrombin double-heterozygous pattern. For the latter,
the report shows the published VTE odds ratio with its confidence interval,
comparison group, cohort, and adjustment; this is a population study estimate,
not a personal probability or lifetime forecast. Missing calls, mismatched
alleles, or unverified strand orientation suppress the combination result.
The personal report does not show unweighted panel fractions as condition
indicators. Technical coverage totals do not substitute for a validated model,
and a number of selected psychiatric research loci is not a BPD or bipolar
indicator.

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

**What this variant is linked to.** Each variant card lists the conditions, lab
measures and traits that published genome-wide studies tie to that variant. The
card shows the three most relevant lines and a "Show all N" button for the rest.
Under a card's title there is one evidence line (press "Evidence: ..." for what
the level means) and at most one plain status; the other labels sit in the card's
Technical details. For
each one it says which way the reported version of the variant pushes it
("higher odds", "lower"), how big the effect is, how many copies of that version
your file carries when the strand can be settled (heterozygous calls always can;
for some homozygous calls it says the answer assumes the study and your file use
the same strand, or that it cannot tell), and links the study. **Where your
results line up** on the dashboard lists traits that variants in more than one of
your genes point at the same way, counting each gene once and only carriers whose
strand is certain. These are population findings, not a diagnosis or a personal
probability. The direction and strength come from the GWAS Catalog download; if
your copy was downloaded with an older version, the card says so, and the
**Databases** page downloads a fresh one.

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
details: open **Explore → Vector Research**, choose **Re-sync GWAS** under the
research scope, then confirm the second click. The installed source file is re-indexed locally
when it is available; this step does not read or alter profile databases.

Long lab follow-up lists open with the highest-priority group; lower-priority
groups and the deep-dive health-area directory expand in place. Counts keep the
full scope visible without crowding the first report view.

Optional **Context** and **Diary** fields under **Profile** (medications, allergies, labs,
cycle/menopause/postpartum notes, diet, and product labels) stay per-profile.
They inform chat and dashboard prompts.
They never become genotype evidence.

**Ancestry background** (Context tab, optional, default **Not sure**) lets you pick
European, African, East Asian, South Asian, or Latin American or mixed. It is used
only to show how common a result is for people like you, so the summary can say
whether a version of a gene is common in your group. It is your own choice, is
never guessed from your DNA, is saved only on this computer with the rest of
that profile's context, is not included in any export, and is removed when you
delete the profile. Changing it recomputes the summary right away.

## Exports and sharing

Use **Save personal report** or **Share or export** at the top of the report.

| Format | Raw genotype calls |
| --- | --- |
| Personal Simple / Report PDF | Presentation; not the technical trace |
| Clinician PDF | Findings to review first with the marker named; no full call table |
| AI-ready JSON, AI Review ZIP | Included for the exported findings |

**Clinician PDF** is the one export for your doctor. It opens the print window;
choose **Save as PDF** (or **Microsoft Print to PDF** on Windows) to get a file
with searchable text. It holds findings to review first (each with its evidence
tier, suggested confirmation, and limit), ClinVar variants to confirm,
pharmacogenomic coverage, follow-up to discuss, and only the context you
entered: one to two pages for typical and heavy reports, up to three when every
section is full. Each flagged finding also shows its published effect size and
clinical actionability when the pack records them. Long patient-entered text is
marked where it is shortened, and tables that are capped say how many rows they
left out. All of it is generated by the tool from your matched findings; no AI
writes it. **Report PDF**, listed separately, prints the full on-screen report.

AI bundles also carry import provenance, claim boundaries, and a privacy note.
Share them only with the intended AI endpoint. Connected Chat includes raw calls for whatever finding scope
that session saved. The chat handoff file lists raw calls only for the findings
it shows and marks AI replies as AI-generated; a remote Ollama URL or ChatGPT / OpenAI destination is
disclosed in the UI.

Audience ZIP bundles contain `report.md`, `dna_analysis.json`, `context.json`,
`diary.csv`, `manifest.json`, and `PRIVACY.txt`.

## Marker packs and updates

The marker packs that drive every interpretation live in `marker-packs/` under
the data folder. Settings → Marker packs shows which set produced your reports
and whether it matches the packs built into the app.

**Blood Groups & Transfusion** contains selected ABO, Duffy, Kell, Kidd, and MNS
sequence markers, including three GYPA M/N-family components and GYPB S/s. ABO
coverage includes four common B-associated exon-7 SNPs, an A2-associated c.467
component that is not specific to A2, an O2-associated c.802 SNP, and the O1 and
A2 deletion loci, which this SNP engine cannot score. The pack also includes one
RHCE rs609320 sequence clue for the common E/e polymorphism. The RHCE C/c site
rs676785 is listed but remains unevaluated because it has no frequency-verified
allele set under the app's scoring rules. These are component clues only: common
and rare ABO haplotypes, phasing, and subgroups prevent a
consumer array from establishing an A, B, AB, or O result. The RHCE clue does not
establish an E/e phenotype, and RhD or C/c is not called because RHD/RHCE deletions,
copy number, pseudogenes, hybrids, and weak/partial variants need variant-aware
testing. These markers must not guide donor selection or transfusion decisions.
Use laboratory ABO/RhD serology, antibody screening, and crossmatch; a transfusion
service may use validated molecular red-cell typing when clinically indicated.
The ISBT November 2026 release lists 49 blood-group systems, 400 antigens, and
2,075 alleles; this pack covers selected sequence components rather than that
full clinical catalogue ([ISBT release record](https://blooddatabase.isbtweb.org/release)).
The Duffy-null marker also carries qualified blood-count and *P. vivax*
susceptibility context: homozygous calls are associated
with lower average neutrophil counts and reduced malaria susceptibility, but do
not confer immunity or define an individual's normal CBC range.

**Hematology** includes selected HBB HbS, HbC, and HbE variants and points to
clinical hemoglobinopathy testing. These consumer-array markers cannot
determine sickle-cell disease, trait, or the full hemoglobin genotype. Related
findings remain canonical in their existing packs: F5/F2 thrombosis in
Cardiovascular, G6PD in PGx, and HFE/iron/B12/folate context in Nutrients.
The taxonomy cross-links these areas, and report grouping deduplicates repeated
rsIDs while retaining their evidence sources. Additional guardrails describe
phenotype-led testing for inherited bleeding disorders, rare thrombophilia, and
red-cell hemolytic disorders that arrays do not comprehensively detect. A missing
marker or uncalled array site does not rule out a blood disorder. When a related
finding is selected for consultation, source-backed prompts ask about measured
blood counts, iron studies, documented antibodies, transfusion history, or
confirmed results. These prompts do not infer a diagnosis, blood type,
compatibility, or pregnancy from DNA.

The research discovery catalogue has one row per distinct identifier; every
standard rsID in the marker packs is indexed once. Pack-specific evidence,
source citations, and claim limits remain with each originating marker. A shared
rsID is filterable under every marker-pack category that contains it, so the
catalogue is a discovery index rather than a replacement for those records.
Curated catalogue copy states a directional effect only where the linked marker
evidence supports one; otherwise the direction is marked unresolved and no
individual risk is implied.
The O1 and A2 deletion rows are indexed for context but remain explicitly
unevaluated by the SNP engine.

The profile header has an optional **believed or reported blood type** field. It
starts empty, can be changed or cleared by the profile owner, and is labeled as
user-entered context. Current consumer-array markers do not establish a complete
ABO/RhD type, and the field is not a DNA estimate or transfusion record.

- **App updates refresh packs you have not customised.** On launch a pack the
  app wrote, or an older copy it has no record of, is replaced by the new built-in
  version after a backup (`marker-packs/.backups`, newest five kept). A pack you
  changed, or restored from a backup, is kept and shown as "Customised by you".
  Your own `research_found` pack is never touched. Settings opens on three pages:
  General, Data & updates, and Marker packs.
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

| How you launched it | Default library |
| :--- | :--- |
| Windows portable zip | `Data/` next to `DNA-Tools.exe` |
| Windows *Install for me only* | `Data/` next to the installed exe |
| Windows *Install for everyone* | `%LOCALAPPDATA%\Genomics Caddy\Data` |
| Linux AppImage | `Data/` next to the AppImage |
| Linux `.deb` / `.rpm` | `~/.local/share/Genomics Caddy/Data` |
| macOS | `~/Library/Application Support/Genomics Caddy/Data` |

On macOS, a library that version 0.2.17 or earlier created next to the app is
moved to Application Support on first launch, so it is not left on the Desktop or
in `/Applications`. A library on an external drive, or in a folder you chose,
stays where it is. If you put the new app somewhere else (for example
`/Applications`) and your profiles are missing, choose **Use this folder** on the
old app's folder before importing anything: the app restarts and moves that
library into Application Support. iCloud does not sync Application Support; Time Machine does
back it up. macOS does not let you choose Desktop, Documents or iCloud Drive as
the library folder.

Change it under **Settings → General → Library folder**: **Move library** moves
your profiles, reference databases and exports into an empty folder, **Use this folder** opens a library you already have or
starts a new one. To wipe a portable copy,
use **Erase** there, or delete the folder holding the app and `Data/`.

- `user_genome.db`: profile list and app settings
- `samples/<id>/genome.db`: one profile's genotypes, chat and research
- `samples/<id>/report_cache.json`: the last report built for that profile. It is
  derived from the DNA, so it is as private as the database; safe to delete
- reference databases: separate, rebuildable SQLite files, so removing them never
  touches DNA

**Nothing is encrypted by the app.** Use BitLocker, FileVault or LUKS. Deleting a
profile removes its `samples/<id>/` folder, including the saved report; copies in
a connected external vector database must be cleared there. Profile numbers start
again after the last profile is deleted, unless an external vector store is
configured (then they only increase, so old vectors cannot be mistaken for a new
profile). Profile databases use SQLite WAL with full commit sync; rebuildable
databases use normal sync.

## Related

- MCP for agents: [../mcp/README.md](../mcp/README.md)
- Connected AI chat (Ollama or ChatGPT plan): [../ai-chat/README.md](../ai-chat/README.md)
