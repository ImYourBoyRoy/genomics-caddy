<p align="center">
  <img src="src-tauri/icons/128x128.png" width="96" height="96" alt="Genomics Caddy">
</p>

<h1 align="center">Genomics Caddy</h1>

<p align="center">
  <strong>Local-first desktop DNA explorer.</strong><br>
  Import raw DNA data (consumer array exports from AncestryDNA, 23andMe, MyHeritage,
  FamilyTreeDNA, Living DNA and other files in the same layouts, or a sequencing VCF),
  read Simple-first trait, health-context and pharmacogenomics reports on this machine
  for lifestyle, disease awareness and self-experimentation, and optionally use local
  Ollama, your ChatGPT plan, or the built-in MCP server. Nothing is uploaded to us.
</p>

<p align="center">
  <a href="https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest"><img src="https://img.shields.io/github/v/release/ImYourBoyRoy/genomics-caddy?style=for-the-badge&color=2563eb" alt="Latest release"></a>
  <a href="https://github.com/ImYourBoyRoy/genomics-caddy/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/ImYourBoyRoy/genomics-caddy/ci.yml?branch=master&style=for-the-badge&label=CI" alt="CI"></a>
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux%20%7C%20macOS-0f766e?style=for-the-badge" alt="Windows, Linux, and macOS">
  <img src="https://img.shields.io/badge/runtime-Tauri%202%20%2B%20Rust-D97706?style=for-the-badge&logo=rust&logoColor=white" alt="Tauri 2 and Rust">
  <img src="https://img.shields.io/badge/privacy-local%20first-1d4ed8?style=for-the-badge" alt="Local-first privacy">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-15803D?style=for-the-badge" alt="PolyForm Noncommercial license"></a>
</p>

<p align="center">
  <a href="https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest"><strong>Download</strong></a>
  ·
  <a href="https://github.com/ImYourBoyRoy/genomics-caddy/issues">Issues</a>
  ·
  <a href="#install">Install</a>
  ·
  <a href="docs/usage/README.md">Usage</a>
  ·
  <a href="docs/mcp/README.md">MCP</a>
  ·
  <a href="LICENSE">License</a>
</p>

---

> **Research and education only — not a diagnostic or treatment product.** A
> consumer array call is an observation. It does not establish a disease, current
> hormone level, medication response, or care plan. High-stakes findings need
> validated clinical testing. AI chat and clinician/AI exports include the raw
> genotype calls behind the selected findings; share those files only with the
> person or system you intend.

<p align="center">
  <img src="docs/images/readme-report-simple.webp" alt="Simple trait report with data sidebar, looping dark and light themes" width="880">
</p>
<p align="center"><sub>Trait report · Simple mode · left rail is import, profiles, catalogs, and library</sub></p>

<p align="center">
  <img src="docs/images/readme-chromosome-map.webp" alt="Chromosome coverage map with data sidebar, looping dark and light themes" width="880">
</p>
<p align="center"><sub>Chromosome map · same synthetic example · loops Dark / Light</sub></p>

## Install

You do **not** need git, Node, or Rust. Open the
**[latest GitHub Release](https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest)**
and take **one** file for your OS.

### Windows

| | File | What you get |
| :--- | :--- | :--- |
| **Installer** | `*_x64-setup.exe` | Start Menu, uninstaller. *Install for me only* or *Install for everyone* (everyone needs administrator rights). |
| **Portable** | [`GenomicsCaddy-portable-windows.zip`](https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest/download/GenomicsCaddy-portable-windows.zip) | Unzip and run `DNA-Tools.exe`. Keep `Data/` next to the exe. |

SmartScreen may warn on a new publisher: *More info* → *Run anyway*. WebView2 is
required. From v0.2.3, a portable copy **replaces itself** on update and leaves
`Data/` in place.

### Linux

| | File | What you get |
| :--- | :--- | :--- |
| **Portable (GitHub)** | `*_amd64.AppImage` | The Linux download on Releases. `Data/` stays next to the AppImage. |
| **Installer (local)** | `.deb` / `.rpm` | Menu/dock entry under `/usr`. **Not attached to GitHub Releases.** Build it with [compile instructions](compile_instructions.md), then install the package you built. Genomes go to `~/.local/share/Genomics Caddy/Data`. |

```bash
chmod +x Genomics.Caddy_*_amd64.AppImage
./Genomics.Caddy_*_amd64.AppImage
```

```bash
# after you built a .deb locally — not a Release asset
sudo apt install ./Genomics.Caddy_*_amd64.deb
```

### macOS

| | File | What you get |
| :--- | :--- | :--- |
| **Disk image** | `*_universal.dmg` | Folder with `Genomics Caddy.app` and `Data/` beside it. Tauri-signed, not Apple-notarized. |

Right-click the app → **Open** (or allow it under Privacy & Security).

Reference catalogs are **not** inside any of these files. Download them in the
app after it starts.

## First launch

1. Install the required GRCh37-to-GRCh38 coordinate map from the welcome
   screen or **Settings → Data & updates → Liftover assembly**. The app checks
   that the map can be parsed before it enables DNA import or analysis.
2. Choose **Download all reference catalogs** on the welcome screen, or open
   **Settings → Data & updates → Sync All Missing**. Downloads work before a DNA
   profile is imported. The welcome card and the sidebar show one count, "N of 9
   ready", where ready means downloaded **and indexed**; wait for 9 of 9 before
   relying on catalog-backed results. The two current ClinVar summary downloads
   total about 865 MB compressed; the local SQLite indexes need additional disk
   space, and the app checks free space before it starts and says so early if
   there is not enough. Up to three files download at once (never two from the
   same server) and each file is indexed as soon as it lands. The downloader
   shows size, speed and a time estimate that adjusts as the speed changes. If
   the connection drops it reconnects and resumes by itself (up to eight tries over
   about three minutes), and **Cancel** on a downloading row keeps the partial file
   so a later run continues from it. It resumes
   only when the saved file and remote byte range still match. A notice in the
   workspace shows when one or more reference catalogs still need installation.
3. After the coordinate map is installed, choose your `.txt`, `.csv`, `.tsv`, or
   ZIP export in the left sidebar. A clean local check starts the import
   automatically; skipped rows, warnings, an unrecognized format/build, or an
   existing profile name pause for review and confirmation. The completed
   import screen advances automatically; if it remains visible, choose
   **Continue to report**. Report preparation shows its current step, completed
   marker or genome-scan counts, and exact match counts. It also shows elapsed
   time and an estimate for the active scan after enough progress has been
   measured.
   With two or more profiles the app asks which one to open at start
   ("Whose results do you want to open?"), with an optional "Remember my choice"
   box; **Settings → General → Open at start** changes it. One profile opens by
   itself, and start-up never builds a report for a profile you did not pick.
4. Read **Simple** mode first. Its first card, "The short version", ranks your top
   results with a **Start here** pick; the bar above it switches to health and
   medicines, food and movement, and every finding (see
   [Usage](docs/usage/README.md#how-the-report-is-laid-out)). Use **Clinical** or
   **Compare** for sources and technical detail.
5. Fill **Context** / **Diary** yourself if you want food, gut, cycle, menopause,
   postpartum, supplement, or medication prompts. DNA does not infer those.
   Report cards use compact, authored context badges when a finding is
   biologically or life-stage relevant; extra badges stay behind `+N more`.

The coordinate map is required before any profile file is checked or analyzed.
Catalog-backed annotations and all-call Discovery results are unavailable until
their required indexes finish. A missing database result is not evidence that
there is no association. Catalog downloads can run before DNA import; the
curated marker-pack report and local DNA browsing still require the coordinate
map to be installed and validated.
Research scope previews also work before the optional ClinVar database is
downloaded; ClinVar-specific annotations appear after that catalog is installed.

The desktop shell adapts to the available WebView viewport, including high-DPI
display scaling. Long startup, import, welcome, and data-control content scroll
within their own panes instead of being clipped; Library, appearance, and
version controls stay in the sidebar footer.

Use **Help** in the top navigation for plain-language guidance, the installed
app version, and a manual signed-update check. Confirm before installing; app
updates and reference-catalog updates are separate. The updater does not upload
DNA.

Reference data updates only when you choose. In **Settings → Data & updates**,
pick **Manual** (default), **Tell me when updates are ready**, or **Update
automatically**, and whether the app looks for updates when it opens (at most
once a day) or only when you press **Check for updates**. Checks only compare
local and remote status; only Automatic mode downloads, and only for files you
have not deleted. Incomplete checks retry with increasing delays. Installed
data shows instantly at launch from local files; the slower remote check runs
beside it and never locks the Download buttons. **Settings → Data & updates →
Storage** (which also says in one line what each database is) shows free disk space, the space missing databases still need, and a
**Clean up partial downloads** button that asks first and never touches a
download in progress. When a complete check finds newer installed sources, the workspace
shows the available update count and the report offers a review banner;
**Settings → Data & updates** lists the updates.
To check reference data manually, open **Research → Offline reference data**.
Each catalog links to its source and shows the server's file marker, separate
downloaded/indexed times, and last check time. Source changes are detected by
file content hash when available, with server revision metadata as a fallback.
When the downloaded file changes, row totals before and after an index refresh
are shown as database size, not record-by-record differences. Some download servers do not
provide a stable revision identifier, so update checks cannot always prove the
contents are unchanged; **Force re-download** fetches a fresh copy. A filename
or date from a server is not necessarily the publisher's dataset release
number.

ClinPGx provides a live API and downloadable files. The API schema version is
not the data release version, and its file endpoints may not include a release
number. CPIC publishes a separate [database/API release history](https://github.com/cpicpgx/cpic-data/releases).
The structured data can omit guideline-specific caveats, so consult the
relevant [full CPIC guideline](https://www.clinpgx.org/page/cpicResources) for
medication guidance. You can remove an individual downloaded source while
keeping its index, delete an
individual catalog database while keeping its source files, or purge all
app-managed reference downloads and indexes. Purging also removes the
coordinate map and downloaded gnomAD indexes, but keeps DNA profiles, genotype
databases, reports, exports, local VCF files, and app settings.

## Where genomes live

| How you launched it | Default library |
| :--- | :--- |
| Windows portable zip | `Data/` next to `DNA-Tools.exe` |
| Windows *Install for me only* | `Data/` next to the installed exe |
| Windows *Install for everyone* | `%LOCALAPPDATA%\Genomics Caddy\Data` |
| Linux AppImage | `Data/` next to the AppImage |
| Linux `.deb` / `.rpm` | `~/.local/share/Genomics Caddy/Data` |
| macOS DMG | `Data/` next to the `.app` |

The library keeps the profile list and settings in `user_genome.db`, and each
profile's genotypes and derived index in its own `samples/<id>/genome.db` file.
Downloaded catalogs are separate rebuildable SQLite databases. This keeps a
profile deletion scoped to that profile and lets catalog data be removed
without deleting DNA. Profile IDs restart from the first slot after the last
local profile is deleted when no external vector store is configured. With an
external vector store configured, IDs remain monotonic so old remote vectors
cannot be mistaken for a new profile. Profile databases use SQLite WAL with
full commit sync; rebuildable catalog databases use the faster normal sync
setting. The database files are plaintext, so use BitLocker, FileVault, or
LUKS to protect them at rest.

Change it from **Settings → Library folder** (sidebar footer). To wipe a portable copy, use
**Erase** there, or delete the folder that contains the app and `Data/`.

## Choosing a DNA test

Prices are approximate for December 2026, change often (holiday sales are common), and were
read from each seller's own page where it would load. Confirm before buying.

| Source | Typical price | What you get | What it can and cannot find |
| --- | --- | --- | --- |
| AncestryDNA | about $99, often $25–$75 on sale | Array raw-data text file | Common variants only. Most rare-disease variants and all indels are not on the chip. |
| MyHeritage, FamilyTreeDNA, Living DNA | not verified (arrays usually run about $50–$100) | Array raw-data CSV or text file | Same limits as any array. Living DNA states it needs GRCh37 data. |
| 23andMe | not verified; availability of new kits unknown | Existing raw-data file | The company went bankrupt in 2025 and is run by a nonprofit (TTAM Research Institute). Raw-data download is reported as still available in account settings; download before you change or delete an account. |
| Whole-genome sequencing, 30x (Dante Labs, DNA Complete, Sequencing.com) | about $200–$500, often on sale | A VCF (plus BAM/CRAM/FASTQ) | The cheapest way to check rare variants and indels in this tool. Choose 30x or higher. |
| Low-pass sequencing (about 1x) | about $245 (DNA Complete Essential) | Raw genotype data | Too thin to trust for rare variants. |
| Clinical exome or gene panel | set by the lab and insurer | A lab VCF | The route when a specific syndrome is suspected. |

Notes that affect accuracy:

- This app reads **VCF** (`.vcf`, `.vcf.gz`, `.vcf.bgz`; extract a VCF from a ZIP first). It cannot read raw reads (FASTQ, BAM) or **CRAM**, which
  some sellers supply instead (MyHeritage whole-genome kits supply a CRAM); a VCF comes from a
  variant caller.
- A variants-only VCF lists differences from the reference, so it cannot tell "reference" from "not
  sequenced". Reports therefore treat "none found" as meaningful only where the test covered the gene,
  and never as a clinical all-clear.
- Copy-number changes and repeat expansions (for example Fragile X) are not detected.
- Sequencing prices were read from the sellers' own pages on 2026-12-03 and are sale prices
  (Dante Labs from $199, DNA Complete Pro $595 for 30x, Sequencing.com about $399). Nebula Genomics
  now trades as DNA Complete. The Ancestry, 23andMe and FamilyTreeDNA pages blocked automated reads,
  so their prices and file layouts are unverified here. Confirm which tier includes the VCF download.

## What it does

- Imports AncestryDNA, 23andMe, MyHeritage, FamilyTreeDNA and Living DNA array files
  (text, CSV, or a `.zip` containing one) locally after validating the required
  coordinate map; clean checks start the
  import automatically, while skipped rows, warnings, or profile replacement
  require review
- Imports clinical **exome or whole-genome VCF files** (`.vcf` or `.vcf.gz`,
  GRCh37 or GRCh38, first sample). Each carried SNV and indel is matched to ClinVar by
  exact position and alleles, so frameshift and other pathogenic variants that array
  files cannot read are found, including ClinVar variants that have no rsID. Only
  PASS-filtered calls with depth of at least 8 and genotype quality of at least 20
  (when the file reports them) are kept. A variants-only VCF cannot tell reference
  from "not sequenced", so the report treats "none found" as meaningful only where the
  test covered the gene; large deletions and duplications are compared only if the file
  lists them, and other copy-number changes and repeat expansions are not detected. Curated markers are scored only at sites the file lists. ClinVar must be
  refreshed once (Settings) to include variants without rsIDs; the report says when it
  has not been. Files up to 16 GiB are accepted and capped at 6 million variants, so
  exomes are the intended size. Scale-tested on the public Genome in a Bottle HG001
  GRCh38 benchmark VCF (126 MB, 3.9 million variants, no rsIDs): the header's build was
  detected, 0 rows were malformed, parsing took 7.7 s and the import 6.2 s on the Linux
  builder, with about 850 MB peak memory. That file is a curated truth set, not raw caller
  output. A spike-in test then planted 59 known ClinVar pathogenic variants into that
  genome (30 with no rsID, 31 deletions, 14 insertions, 12 SNVs, 2 multi-base changes, 6 written
  in a non-minimal caller style, homozygous and heterozygous) and matched them against a ClinVar
  index built by the app's own importer: all 59 were found with the right gene and copy count,
  none of 20 planted benign variants or 8 wrong-allele decoys was reported, and nothing else
  was reported that the genome did not already carry. The whole scan took about 5 s. This shows
  the matching is sound for variants ClinVar can describe; it is not a measure of how many
  real disease-causing variants a file will contain, and structural variants, copy-number
  changes and repeat expansions are still not detected.
- Scores curated marker packs into Simple, Clinical, and Compare reports
- States the evidence-supported direction for each personalized marker finding
  (for example, higher or lower measured outcomes, or reduced enzyme activity).
  When studies do not establish direction for the matched allele and outcome,
  the report says so and keeps that result out of a personal disease-risk claim.
  Shared translations are checked against marker-specific copy, CYP2C19 star
  labels are cross-checked, and CI audits the built-in pack mirror against its
  curated source. The same copy audit covers discovery summaries, phenotype-level
  PGx guidance, cross-condition routes, hair associations, and medication-safety
  summaries so that those support panels also state direction or uncertainty.
  If a marker lacks verified interpretation copy, the report says that no
  marker-specific direction or outcome is available and does not treat it as a
  personal risk finding. Unscored clinical panels, placeholder PRS modules, and
  research loci without a matched allele or calculated score remain no-claim
  context, not personal risk findings.
- Shows, on every variant card, what published studies link it to (conditions, lab
  measures, traits), which way the reported variant pushes each, how strongly and
  how many copies you carry when the strand is settled; the dashboard lists traits
  several of your genes point at the same way. Population evidence only, never a
  score or diagnosis.
- Keeps population-level GWAS overlap separate from personal risk. Research-only
  mood and psychiatric loci, including the selected BPD and bipolar study loci,
  do not appear as condition indicators in the personalized report, AI handoff,
  or export. Research details stay in the user-opened research/discovery views;
  AI gives general research context only when the user asks. The personal
  report does not show unweighted panel fractions as condition indicators;
  technical coverage totals are not weighted or calibrated disease-risk scores.
  No raw count threshold (such as 8 of 11) is treated as a risk estimate.
  When explicitly requested, mood research can link published population-level
  genetic correlations among bipolar disorder, borderline personality disorder,
  depression, and ADHD. These links are not a match to the user's DNA, do not
  imply comorbidity, and do not create an individual risk estimate.
- Supports explicitly authored, source-backed genotype-combination models.
  Current examples include the two-SNP APOE ε2/ε3/ε4 diplotype and the exact
  F5 Factor V Leiden + F2 prothrombin double-heterozygous pattern. A result is
  produced only when every required call is present, callable, allele-aligned,
  and strand-verified. Where a primary study reports a cohort estimate, the
  report names the measured outcome, comparison group, study population, and
  confidence interval, and labels it as population evidence rather than a
  personal probability or lifetime risk. Missing or ambiguous calls produce no
  combination result. The model records live in signed marker packs and can be
  refreshed independently after the app supports their schema; adding a new
  model format still requires an app update. Common psychiatric loci remain
  research context: neither a small nor a large unweighted marker count
  produces a BPD or bipolar risk claim.
- Adds separate **Blood Groups & Transfusion** and **Hematology** packs. They
  show four common B-associated ABO exon-7 SNPs, A2/O2-associated sequence
  components, the O1/A2 deletion loci (listed but not scoreable by the SNP
  engine), selected Duffy, Kell, Kidd, three GYPA M/N-family and GYPB S/s
  components, one RHCE E/e sequence clue, and a known RHCE C/c site that is
  explicitly unevaluated because it lacks a scoreable allele set. HbS/HbC/HbE
  loci provide limited genetic context, with research-qualified Duffy-null
  blood-count and malaria context. A consumer array cannot establish a complete
  ABO/RhD blood type, a clinical RhCE phenotype, transfusion safety, or rule out
  blood disorders; clinical serology, antibody screening, and condition-specific
  testing remain necessary. Bleeding, rare clotting, and hemolytic disorders
  receive explicit testing guardrails. Existing thrombosis, G6PD, and iron
  markers stay in their original packs and are cross-linked rather than copied.
  The deduplicated discovery index links each shared rsID to every pack that
  contains it; pack-specific evidence and interpretation stay with the source
  marker.
  When a related finding is selected for consultation, source-backed prompts ask
  about measured blood counts, iron studies, known red-cell antibodies,
  transfusion history, or confirmed results; they do not infer blood type,
  anemia, compatibility, pregnancy, or a blood disorder. The profile header
  offers an optional type the owner believes or has been told; it is never
  prefilled, inferred from DNA, or treated as clinical confirmation.
- Metabolic Health includes four exact, forward-strand-checked GLP-1 treatment
  response variants from a 2026 GWAS. They appear only as exploratory research
  context when the relevant allele is matched; they do not diagnose obesity,
  predict a person's response or side effects, establish "GLP-1 resistance," or
  guide medication choice or dose. The TCF7L2/type 2 diabetes marker is kept
  separate from drug response: endogenous incretin biology does not establish
  response to GLP-1 medicines.
- The Digestive & Gut pack includes food-digestion markers and selected
  PPI-metabolism context. Research-level IBS associations are labeled as
  context; they do not diagnose digestive conditions, measure natural
  stomach-acid production, or prescribe diet or medication.
- Skin & Hair includes matched-marker research for pattern hair loss, hair-shaft
  shape and thickness, follicular-unit density, pigmentation, and limited
  greying context. Each displayed hair association must match an interpretable
  DNA marker and names its study population; loci are not summed into a
  validated hair-loss score or used to select a medicine, supplement, or
  product. Explicit hair questions can also route symptom-specific context for
  dry/oily/flaky/irritated scalp, facial/body hair traits, and reported
  shedding/thinning contributors such as illness, rapid weight change,
  measured nutrient status, gut/malabsorption history, thyroid/hormone context,
  medication timing, or scalp inflammation. Those cross-domain links are
  history/lab-led, not inferred from unrelated DNA markers. The pack has no
  validated common-SNP test for dandruff, scalp dryness/oiliness, fungal causes,
  beard/body-hair pattern, or hirsutism; limited population GWAS findings are
  labeled as research and are not a carrier section or diagnosis. Relevant
  female-pattern, alopecia-areata, CCCA, or hirsutism context is routed only
  when the user asks about that topic or supplies a related pattern. The pack
  also includes a small-effect acne marker; DNA cannot identify a makeup/
  skincare allergen or predict a product-triggered acne or rosacea reaction.
- Adds a compact, expandable index of broader ClinVar, GWAS, ClinGen, and
  pharmacogenomic references. It labels these separately from condition-specific
  ClinVar lab reports because some links describe a gene or marker broadly.
- Provides a Discovery view that joins imported rsID calls with installed
  ClinVar, GWAS Catalog, and PharmGKB/ClinPGx indexes. It defaults to matches
  beyond curated packs, with an option to show pack-covered matches too. GWAS
  entries show catalog study records with available authorship, study title,
  sample descriptions, effect text, source links, and the Catalog-reported allele.
  The local index retains at most 24 strongest records per rsID, while its
  association count reflects the full indexed count. Catalog-reported alleles
  are not matched to a person's genotype and never substitute for a
  ClinVar-reported clinically relevant allele. Treat these as population research
  associations, not a personal risk estimate. This view covers imported rsID
  calls, not every genomic position.
  Curated discovery entries state an allele direction only when the linked
  marker evidence supports it; otherwise they identify the direction as
  unresolved and do not present a personal risk.
- Pharmacogenomics shows selected DNA-marker components and gene–medicine
  research context. It is not a drug–drug interaction checker: the app does not
  compare a person's current medication list or recommend a medicine or dose.
  A raw SNP also cannot establish the complete clinical metabolizer result that
  some prescribing guidelines require.
  NAT2 copy states the actual allele direction: the *5/*6/*7 components lower
  acetylation activity, while rs1041983 alone has no faster/slower direction.
  Higher same-dose isoniazid or hydralazine exposure is described only for a
  clinically confirmed poor-metabolizer phenotype; it is not a personal dosing
  recommendation. Signed marker packs can carry reviewed plain-language report
  copy and a curator-authored direction so reviewed corrections can arrive
  without rebuilding the app. The G6PD 376A>G marker is normal-activity alone;
  reduced activity requires the A− combination with c.202G>A. IFNL4 ΔG has a
  lower spontaneous HCV-clearance association in studies, but it is not a
  general immunity score or a guide to current antiviral treatment.
  CPIC guidance is medicine-specific: CYP2C19 for citalopram, escitalopram, and
  sertraline; CYP2B6 also for sertraline; and CYP2D6 for paroxetine, fluvoxamine,
  venlafaxine, and vortioxetine. Only a complete clinical result can be used for
  that guidance; the app's individual consumer-array markers cannot establish
  those results. The selected CYP2C19 pack includes *2 through *8 components
  and *17; CYP2B6 includes both core *6-associated loci, but *6 requires phase
  and neither array panel assigns a full clinical phenotype. CPIC gives no
  gene-based fluoxetine dosing recommendation, and DNA testing is not validated
  to predict an individual's full response to a medicine. A person's past
  reaction remains important history to discuss with a prescriber. The 2026
  CPIC CYP2D6 antiemetic update reports increased metabolism and reduced
  ondansetron/tropisetron response in confirmed ultrarapid metabolizers and
  recommends considering an alternative such as granisetron; it makes no
  recommendation for intermediate or poor metabolizers. A single consumer SNP
  cannot establish that phenotype or predict an individual's response.
- Scans imported calls locally against ClinVar variant and condition-specific
  submission indexes. Each result is one condition at one exact DNA marker, so
  copy counts and inheritance are not combined across different variants.
  The report groups matches into **May be relevant**, **One-copy carrier
  pattern**, and **Unclear or mixed evidence**. It keeps unnamed lab records
  separate, shows all lab reports on demand, and identifies variant-wide
  conflicts as broader than any one condition. These database matches are not
  diagnoses. Variants ClinVar calls benign overall and somatic/oncogenic records
  are excluded. When a vendor header does not state the strand, it is verified
  by comparing strand-unambiguous calls with ClinVar reference alleles before
  any matching.
- **Sequencing frequency check, deletions/duplications and what changed.** For a VCF, each
  ClinVar match is checked against gnomAD population frequency (a variant at 10% or more is
  screened out as too common for a rare disease). This is the one place a sequencing profile makes
  a network request: only the chromosome, position and alleles of the ClinVar-matched variants
  (never the rest of the genome) are sent to gnomAD, up to 250 per report, for GRCh38 files, and
  none when gnomAD lookups are switched off in Settings. Deletions and duplications of 50 bases or
  more are compared with ClinVar's pathogenic ones (same direction, 70% overlap both ways) after a
  one-time ClinVar refresh; breakpoints still need clinical confirmation. A gene with no calls in
  its known-variant region reads "coverage unclear", not "none found". After a ClinVar update the
  report lists which of your findings are new, reclassified or no longer listed, and the clinician
  handoff carries a genetic-counselor section naming the confirmation test to ask a clinical lab
  for. Verified on the Linux, macOS and Windows build machines with synthetic and public data; the
  desktop screens and live gnomAD lookups were not exercised end to end here.
- **Rare syndromes & gene screen.** For every gene the marker packs name plus every
  gene ClinGen rates Definitive or Strong (about 2,300, for example SYNGAP1, SCN2A,
  CHD8, MECP2, TSC2, BRCA1), the report shows whether a ClinVar pathogenic or likely
  pathogenic variant is carried and how many of that gene's known pathogenic
  variants your file could read at all. A search box finds a gene or syndrome by
  name. "None found" is never a negative result: most pathogenic variants in these
  genes are rare, de novo or structural and are not on consumer chips, so only
  clinical sequencing rules them out. Needs the ClinVar and ClinGen downloads and
  a known source build; the screen holds counts and condition names, not alleles.
- Labels report DNA-call percentages as the share of curated marker checks with
  a call, not whole-genome coverage. Clinical-mode risk percentages show the
  share of possible risk-associated copies found among scorable curated markers;
  they are not disease probabilities, and sections with clinical-confirm-first
  risk markers do not show a percentage.
- Personal findings and recommendations are tied to matched report markers or
  context the user entered. Database overlap is labeled by its scope and allele
  match status; unrelated condition catalogs and generic health suggestions are
  not presented as personalized results. General education is separate and
  available when requested.
- A SNP finding is not interpreted or counted unless a forward-strand allele
  set is available from its curated record or installed dbSNP reference data.
  Markers without that allele reference are shown as not evaluated, reducing
  risk of strand-related false matches.
- Download percentages show bytes received out of a known catalog file size.
  They do not mean that indexing or analysis is finished; the download panel
  explains the percentage and its time estimate.
- Keeps POTS/dysautonomia as symptom and clinician-evaluation context in the
  AI/clinician exports; it does not score a consumer-DNA POTS risk model.
- Adds symptom-led Brain, Mood & Attention support with research links and
  trusted assessment guides for ADHD, depression, and anxiety; common variants
  do not diagnose these conditions, and the app calculates no psychiatric PRS
  or genotype-based neurotransmitter supplement/medication recommendations.
- Adds a BPD-adjacent symptom-context crosswalk over the existing neuropsych and
  hormone pathways, including potential symptom patterns involving emotion
  regulation, rejection sensitivity, interpersonal anger escalation and recovery,
  impulsivity/reward, dissociation or low mood, and cycle-linked changes. It
  distinguishes a baseline symptom pattern that worsens premenstrually from a
  mostly cycle-specific PMDD assessment route and includes optional distressing
  sexual-behavior context.
  The research resource is available only on explicit request and is excluded
  from personalized condition findings and marker-count prompts. It does not
  infer BPD, current
  neurotransmitter or hormone levels, sexual behavior, or sexual orientation;
  asexuality is kept outside symptom interpretation.
- Refreshes mood-related research context with the 2025 multi-ancestry bipolar
  GWAS and 2026 premenstrual-symptom / premenstrual-postpartum cross-trait
  studies. These findings inform pathway and symptom-context links only: the
  app does not score psychiatric loci, infer current gut microbiome or hormone
  state, or predict anger, bipolar disorder, BPD, PMDD, or postpartum depression.
- Adds EBV history and congenital/family-history routes. EBV infection or
  reactivation is not inferred from human SNP calls; the new host-control GWAS
  is sequencing-based population research, not an EBV test. Congenital and
  carrier-screening prompts route to clinical genetics and prenatal testing;
  a consumer array cannot screen for or rule out congenital disorders.
- Makes a sourced BRCA1/2 cross-site link visible in matched hereditary-cancer
  summaries, including male breast/prostate and pancreatic cancer context.
  This link does not merge prostate research-marker counts or imply a diagnosis;
  a clinical pathogenic/likely pathogenic result is needed for syndrome-level
  counseling.
- Keeps food, gut, supplement, medication, menopause, and postpartum prompts
  conditional on context *you* enter. Pregnancy context separates severe
  nausea/hyperemesis, gestational diabetes, hypertensive disorders, and
  perinatal mood history; research-only genetic loci do not predict an
  individual pregnancy.
- Shows sex as **Male**, **Female**, or **Unknown** from conservative X/Y
  evidence; when the DNA result is Unknown the app asks which reproductive
  organs your body has by default, and a **Change** button lets you set or
  reset this for any profile (anatomy is never inferred from DNA)
- Keeps fibroid prompts tied to clinical history, imaging, symptoms, and goals;
  five selected common GWAS loci are shown only as separate research
  associations—not a personal risk score—and cannot diagnose fibroids or
  predict recurrence or treatment response
- Prioritizes clinical follow-ups and expands deeper lists only when needed
- Adds quick report search and concern filters, with a compact Clinical view
  that reveals extra fields only when requested; click a Report overview tile
  (Review first, Worth a closer look, Background findings, Possible positives) to
  filter the findings to that group
- Lifestyle-linked findings offer an "Add diet, medications, or habits" button
  that opens Context, rather than asking you to interpret them unaided
- Includes a top-level Help & app info hub with an app version/update check
- Optional [Ollama or ChatGPT plan chat](docs/ai-chat/README.md)
- Optional [MCP server](docs/mcp/README.md) for agents: `DNA-Tools --mcp`

Screenshots above use a **synthetic** example genome, not a real person’s DNA.
Simple mode is the public-safe view (no raw calls on the cards). It keeps each
card's next step focused and places the shared reminder about medication
decisions in one footer instead of repeating it on every finding.

## Privacy and security

Standard profile import, reports, and reference-catalog indexing run locally.
DNA is not automatically uploaded. Profile genotypes are stored in separate
local SQLite databases; the app does not encrypt these files. Use your
operating system's full-disk encryption to protect data at rest. If you connect
an external AI or research service, selected findings or raw calls may be sent
to that provider. Profile deletion removes the local profile, but copies in a
connected external vector database must be cleared there separately. Review the
[AI chat data-flow notes](docs/ai-chat/README.md) before sending selected
findings or raw calls to an AI provider. To open a profile quickly, the app
also saves the last report it built for each profile (`report_cache.json`, in
that profile's folder under `samples/`). It is derived from your DNA, so it is
as private as the profile database: it stays in the data folder, is not
encrypted, is removed when you delete the profile or erase all data, and is
rebuilt automatically whenever your data, the marker packs, a reference database
or the app changes. "Refresh current report" always rebuilds it. Do not put DNA exports, local
databases, `.env` values, or access tokens in GitHub commits. Development setup
and repository-secret handling are documented in
[Development](docs/development/README.md).

## Docs

| If you want to… | Read |
| :--- | :--- |
| Import DNA, read reports, export | [Usage](docs/usage/README.md) |
| Wire Claude / Cursor / another agent | [MCP](docs/mcp/README.md) |
| Connect Ollama, ChatGPT plan, or vector research | [AI chat](docs/ai-chat/README.md) |
| Build from source or ship a signed update | [Build](docs/build/README.md) |
| Clone the repo, tests, lock-free install | [Development](docs/development/README.md) |
| Build a `.deb` / `.rpm` or extra OS package | [Compile instructions](compile_instructions.md) |
| File map | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Cite this software | [CITATION.cff](CITATION.cff) |

## License

People may use and share this for **noncommercial** purposes. Companies may not
use it commercially. See [LICENSE](LICENSE)
([PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)).

---

Created by **Roy Dawson IV** · <Roy.Dawson.IV@gmail.com> · [Personal site](https://imyourboyroy.com) · [GitHub](https://github.com/imyourboyroy) · [PyPI](https://pypi.org/user/ImYourBoyRoy/) · [Support via Venmo](https://venmo.com/itsyourboyroy)
