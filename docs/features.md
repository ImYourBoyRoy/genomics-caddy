# What Genomics Caddy does

Detail behind the short list in the [README](../README.md). For the day-to-day
workflow see [Usage](usage/README.md). This is not a medical guide.

## Importing

- Reads AncestryDNA, 23andMe, MyHeritage, FamilyTreeDNA and Living DNA array
  files (text, CSV, or a `.zip` containing one) locally, after the coordinate map
  is installed. A clean check starts the import by itself; skipped rows, warnings
  or replacing a profile ask first.
- Reads clinical **exome or whole-genome VCF files** (`.vcf`, `.vcf.gz`,
  `.vcf.bgz`; GRCh37 or GRCh38; first sample). See [Sequencing files](#sequencing-files).
- Shows sex as **Male**, **Female** or **Unknown** from conservative X/Y
  evidence. When the DNA result is Unknown the app asks which reproductive organs
  your body has by default, and **Change** sets or resets this for any profile.
  Anatomy is never inferred from DNA.

## How findings are stated

- Curated marker packs are scored into Simple, Clinical and Compare reports.
- Each personalized finding states the direction the evidence supports (for
  example higher or lower measured outcomes, or reduced enzyme activity). When
  studies do not establish a direction for your allele and outcome, the report
  says so and keeps it out of any personal disease-risk claim.
- A marker with no verified interpretation copy says that no marker-specific
  direction is available. Unscored clinical panels, placeholder polygenic modules
  and research loci without a matched allele are context, not personal findings.
- A marker is scored only when a forward-strand allele set is available from its
  curated record or installed dbSNP data. Otherwise it shows as not evaluated,
  which reduces strand-related false matches.
- Shared translations are checked against marker-specific copy, CYP2C19 star
  labels are cross-checked, and CI audits the built-in pack mirror against its
  curated source. The same copy audit covers discovery summaries,
  phenotype-level PGx guidance, cross-condition routes, hair associations and
  medication-safety summaries.
- Every variant card lists what published studies link it to (conditions, lab
  measures, traits), which way the reported variant pushes each, how strongly, and
  how many copies you carry when the strand is settled. The dashboard lists traits
  several of your genes point at the same way. This is population evidence, never
  a score or diagnosis.
- Call percentages are the share of curated marker checks with a call, not
  whole-genome coverage. Clinical-mode risk percentages are the share of possible
  risk-associated copies found among scorable curated markers; they are not
  disease probabilities, and sections with clinical-confirm-first risk markers
  show none. No raw count (such as 8 of 11) is treated as a risk estimate.
- Personal findings are tied to matched markers or to context you entered.
  Database overlap is labeled by scope and allele match status. General education
  is separate and shown when asked.
- Some results need a combination of calls, using source-backed models (today the
  two-SNP APOE ε2/ε3/ε4 diplotype and the F5 Factor V Leiden + F2 prothrombin
  double-heterozygous pattern). A result appears only when every call is present,
  aligned and strand-verified. Cohort estimates name the outcome, comparison
  group, population and confidence interval, and are labeled as population
  evidence. Model records live in signed marker packs; a new model format needs an
  app update.

## Database matches

- The app scans your calls locally against ClinVar variant and condition-specific
  submission indexes. Each result is one condition at one exact DNA marker, so
  copy counts and inheritance are never combined across variants. Matches are
  grouped as **May be relevant**, **One-copy carrier pattern** and **Unclear or
  mixed evidence**. Unnamed lab records stay separate and variant-wide conflicts
  are marked as broader than any one condition. Variants ClinVar calls benign and
  somatic/oncogenic records are excluded. When a vendor header does not state the
  strand, it is verified against ClinVar reference alleles before matching. These
  are database matches, not diagnoses.
- **Discovery** joins your rsID calls with ClinVar, GWAS Catalog and
  PharmGKB/ClinPGx. It defaults to matches beyond the curated packs. GWAS entries
  show authorship, study title, sample descriptions, effect text, source links
  and the Catalog-reported allele. The index keeps at most 24 strongest records
  per rsID while the count reflects all of them. Catalog-reported alleles are not
  matched to your genotype. It covers imported rsID calls, not every position.
- A compact index of broader ClinVar, GWAS, ClinGen and pharmacogenomic
  references is labeled separately from condition-specific ClinVar lab reports.
- **Rare syndromes and gene screen.** For every gene the packs name plus every
  gene ClinGen rates Definitive or Strong (about 2,300, for example SYNGAP1,
  SCN2A, CHD8, MECP2, TSC2, BRCA1), the report shows whether a ClinVar pathogenic
  or likely pathogenic variant is carried and how many of that gene's known
  pathogenic variants your file could read at all. A search box finds a gene or
  syndrome. **"None found" is never a negative result:** most pathogenic variants
  in these genes are rare, de novo or structural and are not on consumer chips,
  so only clinical sequencing rules them out. Needs the ClinVar and ClinGen
  downloads and a known source build.

## Sequencing files

- Each carried SNV and indel is matched to ClinVar by exact position and alleles,
  so frameshift and other pathogenic variants that arrays cannot read are found,
  including variants with no rsID. Only PASS calls with depth of at least 8 and
  genotype quality of at least 20 (when reported) are kept. Curated markers are
  scored only at sites the file lists.
- A variants-only VCF cannot tell reference from "not sequenced", so "none found"
  means something only where the test covered the gene. A gene with no calls in
  its known-variant region reads "coverage unclear".
- Files up to 16 GiB are accepted and capped at 6 million variants, so exomes are
  the intended size. ClinVar must be refreshed once to include variants without
  rsIDs; the report says when it has not been.
- Each ClinVar match is checked against gnomAD population frequency (10% or more
  is screened out as too common for a rare disease). **This is the one network
  request a sequencing profile makes:** the chromosome, position and alleles of
  the ClinVar-matched variants only, up to 250 per report, for GRCh38 files, and
  none when gnomAD lookups are off in Settings.
- Deletions and duplications of 50 bases or more are compared with ClinVar's
  pathogenic ones (same direction, 70% overlap both ways) after a one-time ClinVar
  refresh. Breakpoints still need clinical confirmation. Other copy-number changes
  and repeat expansions are not detected.
- After a ClinVar update the report lists findings that are new, reclassified or
  no longer listed, and the clinician handoff adds a genetic-counselor section
  naming the confirmation test to ask a lab for.

### How it was tested

On the public Genome in a Bottle HG001 GRCh38 benchmark VCF (126 MB, 3.9 million
variants, no rsIDs) the header's build was detected, no rows were malformed,
parsing took 7.7 s and import 6.2 s on the Linux builder, with about 850 MB peak
memory. That file is a curated truth set, not raw caller output. A spike-in test
then planted 59 known ClinVar pathogenic variants into that genome (30 with no
rsID; 31 deletions, 14 insertions, 12 SNVs, 2 multi-base changes; 6 written in a
non-minimal style; homozygous and heterozygous) and matched them against a ClinVar
index built by the app's own importer. All 59 were found with the right gene and
copy count, none of 20 planted benign variants or 8 wrong-allele decoys was
reported, and nothing else was reported that the genome did not already carry.
The scan took about 5 s. This shows the matching is sound for variants ClinVar can
describe, not how many real disease-causing variants a file will contain.

The desktop screens and live gnomAD lookups for this path were not exercised end
to end; the Linux, macOS and Windows checks used synthetic and public data.

## Pharmacogenomics

- Shows selected marker components and gene–medicine research context. It is not
  a drug–drug interaction checker: it does not compare your current medicines or
  recommend a medicine or dose. A raw SNP cannot establish the complete clinical
  metabolizer result some prescribing guidelines require.
- NAT2: the *5/*6/*7 components lower acetylation activity; rs1041983 alone has
  no faster/slower direction. Higher isoniazid or hydralazine exposure is
  described only for a clinically confirmed poor-metabolizer phenotype.
- The G6PD 376A>G marker alone is normal activity; reduced activity needs the A−
  combination with c.202G>A. IFNL4 ΔG has a lower spontaneous HCV-clearance
  association in studies, but is not an immunity score or a guide to treatment.
- CPIC guidance is medicine-specific: CYP2C19 for citalopram, escitalopram and
  sertraline; CYP2B6 also for sertraline; CYP2D6 for paroxetine, fluvoxamine,
  venlafaxine and vortioxetine. Only a complete clinical result can be used for
  it. The CYP2C19 pack includes *2 through *8 components and *17; CYP2B6 includes
  both core *6 loci, but *6 requires phase and neither panel assigns a clinical
  phenotype. CPIC gives no gene-based fluoxetine dosing recommendation, and DNA
  testing is not validated to predict your full response. A past reaction stays
  important history for a prescriber.
- The 2026 CPIC CYP2D6 antiemetic update reports increased metabolism and reduced
  ondansetron/tropisetron response in confirmed ultrarapid metabolizers and
  suggests considering an alternative such as granisetron; it makes no
  recommendation for intermediate or poor metabolizers.
- Signed marker packs can carry reviewed plain-language copy and a
  curator-authored direction, so corrections arrive without rebuilding the app.

## By health area

- **Blood groups and hematology.** Separate packs show four common B-associated
  ABO exon-7 SNPs, A2/O2-associated components, the O1/A2 deletion loci (listed,
  not scoreable), selected Duffy, Kell, Kidd, GYPA M/N-family and GYPB S/s
  components, one RHCE E/e clue and a known RHCE C/c site that is unevaluated.
  HbS/HbC/HbE loci give limited context, with research-qualified Duffy-null
  blood-count and malaria notes. A consumer array cannot establish ABO/RhD type,
  RhCE phenotype or transfusion safety, or rule out blood disorders. You can add a
  blood type you believe or were told; it is never filled in or inferred.
- **Metabolic.** Four exact GLP-1 response variants from a 2026 GWAS appear only
  as exploratory research when matched. They do not diagnose obesity, predict
  response or side effects, establish "GLP-1 resistance" or guide medicine choice
  or dose. TCF7L2 (type 2 diabetes) is kept separate from drug response.
- **Digestive and gut.** Food-digestion markers and selected PPI-metabolism
  context. IBS associations are research context; they do not diagnose, measure
  stomach acid or prescribe diet or medication.
- **Skin and hair.** Matched-marker research for pattern hair loss, shaft shape
  and thickness, follicular-unit density, pigmentation and limited greying. Loci
  are not summed into a hair-loss score or used to pick a product. Questions about
  scalp, facial or body hair, or shedding route to history- and lab-led context,
  not to unrelated DNA markers. There is no validated common-SNP test for
  dandruff, scalp dryness, fungal causes, beard pattern or hirsutism. A
  small-effect acne marker cannot identify an allergen or predict a reaction.
- **Brain, mood and attention.** Symptom-led support with research links and
  assessment guides for ADHD, depression and anxiety. Common variants do not
  diagnose these, and there is no psychiatric polygenic score or genotype-based
  supplement or medication advice. A BPD-adjacent symptom crosswalk and the 2025
  bipolar and 2026 premenstrual/postpartum studies are pathway context only.
  Mood and psychiatric research loci, including selected BPD and bipolar loci,
  never appear as condition indicators in the report, AI handoff or export. When
  you ask, the app can show published population-level genetic correlations among
  bipolar disorder, borderline personality disorder, depression and ADHD; these
  are not matched to your DNA. Nothing infers hormone or neurotransmitter levels,
  sexual behavior or orientation, and asexuality is kept out of symptom
  interpretation.
- **POTS/dysautonomia** is symptom and clinician-evaluation context only.
- **EBV, congenital and family history.** EBV infection is not inferred from
  human SNP calls. Congenital and carrier questions route to clinical genetics and
  prenatal testing; an array cannot screen for or rule them out.
- **BRCA1/2** matches note the cross-site link, including male breast, prostate
  and pancreatic cancer. A clinical pathogenic or likely pathogenic result is
  needed for syndrome-level counseling.
- **Fibroids** prompts are tied to history, imaging, symptoms and goals. Five
  common GWAS loci appear only as separate research associations.
- **Pregnancy** context separates severe nausea, gestational diabetes,
  hypertensive disorders and perinatal mood history. Research loci do not predict
  a pregnancy.

## In the app

- Food, gut, supplement, medication, menopause and postpartum prompts depend on
  context **you** enter; DNA does not infer it. Cards with a life-stage relevance
  carry a small badge, with the rest behind `+N more`.
- Quick report search and concern filters; a compact Clinical view reveals extra
  fields on request; follow-ups are prioritized and longer lists open on demand.
- Download percentages are bytes of a known file size, not progress of indexing
  or analysis.
- Help holds plain-language guidance, the app version and a signed-update check.
- The window adapts to the display, including high-DPI scaling.
- Optional [Ollama or ChatGPT chat](ai-chat/README.md) and an
  [MCP server](mcp/README.md) for agents (`DNA-Tools --mcp`).
