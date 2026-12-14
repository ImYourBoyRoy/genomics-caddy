# Genomics Caddy: product vision and scientific architecture review

Date: 2026-12-13. Status: **proposal for review. No implementation has begun.**
Scope: assessment of the current app, marker packs, evidence registry and promotion gates
against the proposed product vision (personal genomic intelligence, disease predisposition,
pharmacogenomics, wellness optimisation). Nothing here changes production behavior, marker
packs, scoring or the evidence gates, and nothing was pushed.

Method and limits: this review read `AGENTS.md`, `README.md`, `TASKS.md`, the marker-pack JSON
(counts below were computed from `src/lib/marker-packs/*.json` on 2026-12-13), the Rust module
tree, the profile-context code, `evidence_policy.json`, `callability_rules.json`,
`prs_registry.json` and the research registry. It did not run the app, the builders or any test.
Regulatory statements come from web searches of secondary law-firm summaries on 2026-12-13;
they are orientation, not legal advice, and each needs a primary-source and counsel check
(section 6). Statements I could not verify are marked **unverified**.

---

## 0. Summary and decisions needed

**What the app already is.** A local-first array and VCF interpreter with an unusually strict
claim discipline: strand and allele-orientation checking, ploidy-aware calls, a ClinVar
population-frequency guard, a gene screen that refuses to call uncovered genes negative,
separate fields for evidence tier, effect size, severity and clinical actionability, signed
pack updates and a synthetic-genotype oracle sweep. 1,232 marker assertions across 24 populated
packs, 947 discovery records, ClinVar, ClinGen, dbSNP, MANE, PharmGKB (ClinPGx), GWAS Catalog,
gnomAD and several live research adapters.

**What the vision adds that the app does not have.** Five things, in order of structural
importance:

1. **Quantitative prediction (Tier 4).** There is no polygenic score computation. `prs_registry.json`
   lists 13 modules as placeholders and the PGS matcher reports per-variant match rates only.
2. **A data layer beyond the genotype.** Medications, supplements, labs and a cycle diary exist
   as free text and small structured lists in browser `localStorage`, per profile. There is no
   longitudinal, coded, queryable record of labs, symptoms, adverse reactions or family history.
3. **Haplotype-aware pharmacogenomics.** The callability rules mark star alleles, haplotypes,
   CNVs, HLA alleles and indels `not_evaluated` for arrays, which is correct, but nothing yet
   resolves them from sequencing data (no phasing, no star-allele caller, no CPIC/PharmVar
   import).
4. **A hypothesis engine.** Cross-marker "convergence" and linked-condition views exist
   (deterministic, population-evidence only). There is no mechanism that compares competing
   explanations, joins labs to genotype, or proposes confirmatory tests.
5. **A regulatory posture.** The app is labelled research and education only. Several vision
   statements (disease risk prediction as a core objective, medication-response investigation,
   clinician-ready reports) are the kind of intended-use language that determines regulatory
   classification. That is a product decision, not an engineering one.

**The central architectural finding.** The current tier model (A to E in `evidence_policy.json`)
folds three different questions into one letter: how strong the *scientific evidence* is, how
valid the *assay* is for this data source, and what the *output is allowed to say*. The vision's
parallel tiers need those separated. Section 3 proposes four orthogonal axes and maps the
existing letters onto them without changing any pack today.

**Decisions** (sections 3, 6, 7, 9). D1, D3, D4, D5 and D6 were decided on 2026-12-14; D2 is open:

| # | Decision | Why it blocks work |
| --- | --- | --- |
| D1 | **Approved 2026-12-14:** four-axis eligibility model and the A to E to Tier 1 to 4 mapping (9, D1). | Closed. Phase 1 adds the axes as optional derived metadata and an audit; no reclassification. |
| D2 | Choose the regulatory posture: stay "research and education", or define intended-use statements per feature class and take counsel. | Determines whether Tier 4 and medication features may ship to end users at all. |
| D3 | **Decided 2026-12-14: local data storage and privacy (see below).** | Closed. Plaintext local storage is retained; no encryption work is planned. |
| D4 | **Approved 2026-12-14:** coronary artery disease is the Tier 4 pilot; type 2 diabetes is the alternate (9, D4). | Closed. Authorises research stream R6 for CAD only; no score code. |
| D5 | **Approved 2026-12-14:** PharmCAT and pgsc_calc as validation-only tools, never shipped, public or synthetic data only (9, D5). | Closed. Each download and run still needs a go-ahead at the time. |
| D6 | **Approved 2026-12-14:** per-send, category-level consent for remote AI, with a local send log (9, D6). | Closed. Designed in Phase 4; current behavior stays until then. |

**D3: Local data storage and privacy (approved 2026-12-14).** Retain plaintext local storage for
genomic data, medical context, laboratory results, medication histories and other profile
information. Genomics Caddy is a local-first personal utility; device security and filesystem
protection are the responsibility of the user's operating environment.

- No application-level database encryption.
- No encryption-related dependencies.
- No mandatory passwords or key management.
- No encryption-related database migrations.
- Preserve readable, interoperable local data formats.
- Maintain profile isolation and data integrity.
- Require explicit authorization before transmitting personal data to external AI providers.
- Use secure transport for external network communications.
- Allow users to export and share their results with healthcare professionals at their discretion.

Encryption of local databases is not a product requirement or a future roadmap item, and no
engineering effort goes to it. The security boundary is data leaving the device. Engineering
priority is scientific accuracy, deterministic computation, biological investigation, disease
prediction, pharmacogenomics and personalized wellness optimization.

---

## 1. Current-capability assessment

### 1.1 What was verified in the repository

| Area | Current state | Evidence |
| --- | --- | --- |
| Inputs | AncestryDNA, 23andMe, MyHeritage, FamilyTreeDNA and Living DNA array files; clinical VCF (SNV, indel, symbolic DEL/DUP/CNV 50 bases and up) in GRCh37 or GRCh38; liftover chain is a hard gate | `README.md` "What it does"; `AGENTS.md` resource workflow; `vcf.rs`, `liftover.rs`, `parser.rs` |
| Build and strand | Allele sets (`expected_plus_alleles`, forward strand, GRCh38) on 682 of 1,232 assertions; palindromic sites fail closed unless a strand basis is recorded; a synthetic-genotype oracle sweeps every shipped marker | `AGENTS.md`; `report_marker_fixtures.rs`; `markerPackAlleles.test.ts` |
| Ploidy | Repeated letter on non-PAR X, Y, MT counts one copy; one-letter haploid calls are exact single copies; file-wide chromosome pattern (never one genotype) decides X doubling; PAR is positional per assembly | `AGENTS.md`; `TASKS.md` ploidy section |
| Frequency safety | ClinVar matches must pass a population-frequency guard; gnomAD checked for sequencing hits; a gene with no calls in its span is `coverage_unclear` | `frequency_guard.rs`; `AGENTS.md` |
| Sequencing | VCF to ClinVar by exact (chr, pos, ref, alt); depth and quality filters; SV matching with 70% reciprocal overlap; spike-in test 59 of 59 found, 0 false positives (public HG001 genome) | `README.md`; `vcf_spike_test.py` |
| Evidence model | Tiers A to E; separate `effect_evidence` (structured, PMID-linked), `effect_magnitude`, `clinical_actionability`, `clinical_confirmation_required`, `do_not_claim`, `confirm_with`; severity is effect size, not tier | `evidence_policy.json`; `AGENTS.md` |
| Combination models | Authored, source-backed genotype combinations (APOE diplotype, F5 + F2 double heterozygote) produced only when every call is present, callable and strand-verified | `README.md` |
| Quantitative scores | **None.** `prs_registry.json` holds 13 placeholder modules (rule: compute only with weights, coverage, ancestry calibration and validation metadata). `pgs_match.rs` downloads a PGS scoring file and reports a per-variant match for one rsID | `prs_registry.json`; `pgs_match.rs` |
| Knowledge sources, imported or queried | ClinVar (variant and submissions), ClinGen gene validity, dbSNP, MANE, PharmGKB (ClinPGx), GWAS Catalog (API V2), gnomAD (remote GraphQL and local VCF); live adapters for PubMed, ClinVar E-utilities, GTEx (gene-id lookup path), Ensembl VEP, PGS Catalog, Reactome, Open Targets, OLS4 | `offline/*.rs`, `research/gnomad/`, `research/sources_config.rs`, `research/evidence/adapters.rs` |
| Not integrated as a data source | CPIC (guideline text is hand-transcribed into packs), PharmVar, Human Phenotype Ontology (the string appears in `condition_integrations.json`; no ontology import found), OMIM, Orphanet | grep of `src-tauri/src` found no CPIC, PharmVar or HPO client |
| User context | Goals, challenges, diagnoses, diet and supportive-test free text; structured medications, supplements and lab observations; reproductive context and a cycle diary. Saved with `localStorage.setItem` per profile, not in the sample database | `profileContext.ts` (`saveProfileContext`); `DiaryPanel.svelte` |
| Privacy | Local by default; genome DBs are plaintext on disk (documented; OS disk encryption advised); optional Ollama, ChatGPT, MCP and Qdrant paths can send selected findings or raw calls; export preferences control raw genotypes in clinician and AI exports | `db_crypto.rs`; `README.md` privacy section |
| Reproducibility | Marker-pack bundle hash (16 hex, identical in Rust and JS, golden vectors) stamped on every report; signed pack updates with rollback protection; lock-free dependency policy (no lockfiles) | `pack_bundle.rs`; `audit_reproducibility.mjs` |
| Evidence provenance | `research/evidence/` registry: 28 sources, 49 claims (all local), 71 retrieval receipts, append-only verification history, private and public bundles | `research/README.md` |

### 1.2 Marker-pack composition (computed 2026-12-13)

| Measure | Count |
| --- | ---: |
| Assertions in 24 populated packs (25 manifest entries, `research_found` empty) | 1,232 |
| Assertions keyed by an rsID | 931 (665 distinct rsIDs counted across packs) |
| Not an rsID (gene panels, guardrails, overlays, PRS placeholders, HLA, repeats) | 301 |
| `snp` 765, `gene_panel` 120, `research_gap` 145, `polygenic_panel` 37 | |
| Evidence tier A / B / C / D / E | 285 / 373 / 334 / 147 / 93 |
| `clinical_confirmation_required` | 375 |
| With a forward-strand allele set | 682 |
| With structured `effect_evidence` | 45 |
| `effect_magnitude: "large"` (curator gate) | 9 |
| Actionability: `confirm_then_discuss` 99, `guideline_action` 4, `monitoring_context` 1, `none_established` 7, none stated 1,121 | |
| Effect direction: `context_dependent` 718, `no_claim` 305, `risk` 140, `trait` 56, `protective` 9 | |
| Discovery-catalog records | 947 |

Reading: the catalogue is broad, but only 45 assertions carry a structured effect estimate and
9 are allowed to be called large-effect. Most of the content is correctly framed as context.
`TASKS.md` records that the claim-level source review of the 228 risk, protective and trait
assertions is still open (title and link checks passed; per-claim support has not been
verified).

### 1.3 Strengths to preserve

- Fail-closed behavior: unreadable, unassayed or ambiguous calls produce no claim.
- The separation of severity from evidence tier and of actionability from both.
- Deterministic, test-backed exports (not model output) and a personal-relevance contract
  (every personalized statement names its matched finding or user context).
- The ClinVar, gnomAD and callability guards against array artifacts.
- A registry that distinguishes "another model said so" from "read from the source".

### 1.4 Limits that matter for the vision

- **What a missing site means was not modelled.** Per-marker call state already exists
  (`report::CallStatus`, `CallabilityState`, `OrientationState`, and sample-level hemizygous-X
  handling), but nothing said what absence means per source. Vendor chip content is
  unpublished (`TASKS.md`, assay registry blocker), and a variants-only VCF cannot distinguish
  reference from not sequenced. (Corrected 2026-12-14; addressed by the source capability
  profile, 5.2.)
- **No haplotype layer**, no phase, no star-allele resolution, no copy-number calling.
- **No LD or imputation.** `grep` finds no imputation or LD code. That caps any future PRS at
  directly genotyped weights unless imputation is added.
- **Context data is not durable or coded.** `localStorage` is per browser profile and not part
  of the sample database, exports or pack bundle identity.
- **Build reproducibility is not claimed.** The lock-free policy means builds are not bit-for-bit
  reproducible; scientific reproducibility therefore has to come from versioned data, versioned
  models and golden vectors, not from the build.

---

## 2. Gap analysis against the product domains

Legend for "main constraint": **E** = scientific evidence, **A** = assay or data availability,
**V** = validation burden, **R** = regulatory exposure, **S** = software gap.

| # | Domain | Present today | Gap | Main constraint |
| --- | --- | --- | --- | --- |
| 1 | Disease predisposition and quantitative risk | Condition integrations (research-context separation), cancer confirmation-only pack (96), cardiovascular (79), ClinVar discovery, gene screen, APOE and F5+F2 combination models | No PRS, no absolute-risk framework, no calibration, no ancestry model, no model registry | E, A, V, R, S |
| 2 | Pharmacogenomics | `pgx` pack (76; 62 tier A), CYP2C19 `*2` to `*8` and `*17` components, NAT2, G6PD, HLA guardrails, diplotype guidance, PharmGKB import, CPIC text transcribed per drug | No phase, no copy number (CYP2D6), no star-allele caller, no CPIC/PharmVar machine-readable import, no phenotype translation tables, no medication-list linkage by design | A, V, R, S |
| 3 | Mental health and neurobiology | `neuropsych` pack (103; 62 tier D, 22 tier E), BPD context, psychiatric loci forced to `context_dependent` | By design no prediction. Gap is mechanism-level pathway context and measured-state linkage (sleep, labs, symptoms) | E, R |
| 4 | Endocrinology and reproductive health | `hormones_reproductive` (80), thyroid (66), cycle-support guidance (16 domains), cycle diary, anatomy and pregnancy non-inference rules | No hormone pathway model (synthesis, metabolism, receptors), no lab-driven interpretation, no longitudinal cycle store, no life-stage model | E, S |
| 5 | Nutrition and metabolic | `metabolic` (65), `nutrients` (66), food and supplement decision layers (supplement safety rules 18) | Lab linkage (e.g. B12, ferritin, 25-OH D), intervention tracking | S, V |
| 6 | Exercise, recovery, sleep, circadian | `muscle_performance_recovery` (48), `sleep` (48), activity guardrails | Wearable and measurement ingestion, outcome tracking | S |
| 7 | Healthy aging and longevity | `longevity_aging_resilience` (35), `PRS_LONGEVITY` marked "do not predict lifespan" | Biomarker-of-aging evidence review; no prediction by design | E, R |
| 8 | Gene-environment and gene-medication interactions | Gene-drug text, supplement-medication safety, hormone-context routes | No structured interaction model; drug-drug checker explicitly out of scope (`TASKS.md`) | E, V, R |
| 9 | Rare and high-impact variants | ClinVar + ClinGen gene screen, frequency guard, VCF SV matching, finding-change tracking | No CNV calling, repeat expansions, mitochondrial heteroplasmy; no clinical-lab report import | A, V |
| 10 | Pathway and phenotype investigation | Reactome, Open Targets, OLS4 adapters, linked conditions, research taxonomy | No HPO, no pathway-level evidence store joined to measured phenotypes; no hypothesis ranking | S, E |
| W | Women's hormonal and neuropsychiatric health (dedicated domain) | Hormones pack and cycle support; strong non-inference guardrails (no anatomy, hormone level, pregnancy, contraception or adenomyosis from DNA) | A dedicated research domain with hormone synthesis and metabolism, receptor sensitivity, cyclical symptoms and reproductive-stage changes does not exist as a structured model | E (thin and often candidate-gene), S |
| D | Data integration | Array and VCF only | Clinical genetic reports, labs, medication and supplement history, adverse reactions, longitudinal symptoms, hormone and cycle data, family history, sleep, exercise and nutrition measurements | S, R, D6 |

**Domain W note.** Women's hormonal and neuropsychiatric research is where unreplicated
candidate-gene claims are most common. The roadmap (4.7) therefore starts with phenotypes that
have large GWAS (age at menarche, age at natural menopause, polycystic ovary syndrome,
endometriosis, sex-hormone-binding globulin and sex-steroid levels) and treats premenstrual
dysphoric, perimenopausal and postpartum mood findings as Tier 3 until a review shows
otherwise. That prioritisation is my judgment about where replicated evidence is likely to
exist; it is **unverified** until the research stream reads the studies.

---

## 3. Evidence-tiered eligibility matrix

### 3.1 Problem with the current single-letter tier

The current letters answer different questions at once:

- `A_clinical_guideline`: evidence is a guideline.
- `A_clinically_actionable_gene_panel`: evidence is strong *only if* sequencing confirms.
- `A_clinical_guardrail`: a safety rule, not a finding at all.
- `E_negative_evidence_or_gap`: an anti-claim, not weak evidence.

The vision asks for four capabilities that run in parallel. Mixing evidence strength with
assay validity makes a Tier 1 claim impossible to express honestly ("strong evidence, but not
from this chip").

### 3.2 Proposed axes (additive; no pack changes required yet)

| Axis | Question | Values (proposed) | Where it lives today |
| --- | --- | --- | --- |
| Evidence tier | How strong is the scientific support for the claim? | T1 established; T2 replicated association; T3 exploratory; T4 validated quantitative model; `guardrail` (anti-claim) | `evidence_tier` letter |
| Assay validity | Can *this data source* observe the variant reliably? | per source type: `array_validated`, `array_unvalidated`, `array_proxy`, `sequencing_required`, `clinical_assay_required`, `not_observable` | `callability_rules.json`, `variant_type`, `clinical_confirmation_required` |
| Output class | What may the app say? | `context`, `confirm_then_discuss`, `quantitative_population_estimate`, `quantitative_personal_estimate`, `medication_related_statement` | `effect_direction`, `effect_magnitude`, display policy |
| Actionability | What is the established clinical action? | existing: `guideline_action`, `confirm_then_discuss`, `monitoring_context`, `none_established` | `clinical_actionability` |

### 3.3 Mapping the current letters to the vision's tiers

| Current | Vision tier | Notes |
| --- | --- | --- |
| A_clinical_guideline, A_rare_high_effect_when_confirmed, A_clinically_actionable_gene_panel | Tier 1 (subject to assay validity) | Gene panels and rare variants need sequencing or clinical confirmation; the assay axis, not the tier, expresses that. |
| A_clinical_guardrail, E_* | `guardrail` (orthogonal) | Do not rank them as strong or weak evidence. |
| B_replicated_common_marker | Tier 2 | Requires the existing GWAS gate (below). |
| B_polygenic_trait | Tier 2 context now; Tier 4 only through a registered model | Currently correctly blocked from scoring. |
| C_candidate_OR_mechanistic, D_research_only | Tier 3 | Display low-confidence or research mode only. |
| (none) | Tier 4 | Does not exist yet. |

Approximate current counts under that mapping: Tier 1 up to 285 (some tier A rows are
guardrails and would move out; a recount is part of Phase 1), Tier 2 about 373, Tier 3 about 481,
guardrail rows at least 93, Tier 4 zero.

### 3.4 Eligibility requirements per tier

All tiers keep the existing universal rules: known build, verified allele orientation, ploidy
awareness, no genotype-only diagnosis, direction stated or declared unresolved, provenance in
the evidence registry, and a named basis for every personalized statement.

| Requirement | Tier 1: established | Tier 2: replicated association | Tier 3: exploratory | Tier 4: quantitative prediction |
| --- | --- | --- | --- | --- |
| Evidence | Clinical guideline (CPIC, ACMG, ClinGen Definitive/Strong, FDA label) or established functional or pathogenic classification with non-conflicting submissions | **Existing gate:** at least two concordant independent studies, direction computed from OR or beta (not the reported risk allele), non-palindromic, present on common arrays | One study, mechanistic, candidate-gene, or cross-trait; or replication with conflicting direction | A published, versioned model with validation in an independent cohort; weights obtainable under a licence that permits local use |
| Replication independence | Not applicable (curated classification) | Independent cohorts, not shared biobank or overlapping samples; shared-cohort pairs count once | None required, but labelled | Independent validation cohort; ancestry-specific performance reported |
| Assay validity | Confirmed by validated sequencing or clinical assay before any personal statement; array result is a prompt to confirm, not a finding | Array call acceptable if the probe is on a validated platform and the genotype passes callability | Array call acceptable as context only | Sufficient directly genotyped coverage of the score's weight mass (threshold fixed per model from its validation), or documented imputation |
| Effect size | Structured `effect_evidence` where a magnitude is stated | Structured `effect_evidence` with exact phenotype, comparison, population and CI; severity capped by effect size (existing rule) | None stated | Calibrated absolute risk needs baseline incidence for the target population; otherwise relative standing only |
| Population | Stated | Stated; no extrapolation beyond the studied ancestry without evidence | Stated | Must be applicable to the user's ancestry or the app says it is not (see the PGS example below) |
| Uncertainty | Assay and classification limits | CI, heterogeneity, population limits | Explicit "hypothesis only" | Interval or percentile band, missingness, calibration status, model version |
| Permitted output | Context plus "confirm with" and, where guideline-backed, a named actionability class | Direction and population-level estimate, labelled as population evidence | Research mode or low-confidence context | Percentile or risk band labelled with model, version and applicability; never a diagnosis |
| Medication statements | Only with the complete clinical phenotype from a validated source; never from a single raw SNP | Not permitted | Not permitted | Not permitted without a validated clinical model |
| Clinician report | Yes, with confirmation prompts and provenance | Yes, as context | Listed as exploratory | Yes, with model card and limits |
| Regulatory exposure | High if framed as diagnosis or treatment guidance | Moderate | Low | High (disease-risk claims) |

**Why ancestry is a hard Tier 4 requirement (evidence from this project's registry).** The three
PGS Catalog hair/balding scores report partial correlation of 0.4662 (n=4,285, European) versus
0.1958 (n=261, East Asian) for PGS001987, and PGS003558 reports partial R2 0.23 (European)
versus 0.08 (East Asian) and 0.04 (African unspecified). A single score therefore performs very
differently by ancestry in the same cohort. The records contain no confidence intervals and no
AUC (registry claims `C-PGS*-performance`). A Tier 4 output with no applicability check would
be misleading.

**Palindromic and multiallelic sites.** Ensembl lists rs1160312, rs1385699, rs6152 and
rs10908366 as multiallelic (registry claim `C-ENSEMBL-COORDS`). Eligibility for any tier must
check the allele set, not just two alleles.

### 3.5 Promotion gates (retained and extended)

Existing gates stay exactly as they are. Proposed additions, all additive:

1. A pack assertion promoted to Tier 2 or above should cite one or more registry claim ids, and
   an audit should fail when a cited claim is missing, `external`, `unverified` or contradicted.
   (Today pack sources and the registry are separate.)
2. A claim used for promotion should record the independence of its studies (cohort overlap
   checked), not only their count. Registry example: GWAS Catalog lists two baldness
   associations for rs10908366; the catalog record does not name their cohorts, so independence
   is unverified.
3. Tier 4 models must have a registry source for weights, licence, validation, ancestry
   performance and the harmonisation protocol before any code is written for them.

---

## 4. Prioritised scientific research roadmap

Prioritisation rule: unblock claims that already sit in the packs before adding new domains,
and put assay and coding questions ahead of association questions because they gate everything.
Each stream produces registry claims (local, with locators), not packs. Effort: S ≤ 1 week
of focused research, M 2 to 4, L more.

| Pri | Stream | Question | Deliverable and gate | Effort |
| --- | --- | --- | --- | --- |
| P0 | R1 Vendor-version marker coverage | For each priority marker, which vendor array versions assay it, and is it in the raw export? Keep array family, exact revision, manifest membership, vendor presence and raw-export presence as separate fields. | Per-marker coverage claims citing a manifest, paper or vendor document; never inferred from a file's own contents. Prerequisite for the "present on common consumer arrays" gate. | L |
| P0 | R2 Canonical allele, strand, build | Reconcile each curated marker's alleles and positions across Ensembl (GRCh37 and GRCh38), the original paper's build (Han 2013 is NCBI 36.3; Qian prints no build) and each vendor | Coordinate and allele claims with original and normalised values kept separate (pattern already used in `C-CHINA2013-build`); multiallelic list | M |
| P0 | R3 Male X and PAR serialization | How do AncestryDNA, MyHeritage and Living DNA write male X and PAR (23andMe single allele and FamilyTreeDNA Y-file doubling are read) | Vendor-encoding claims; update ploidy task only on evidence. Never generalise one vendor's rule | M |
| P0 | R4 Probe-specific analytical validity | For markers that would carry Tier 1 or medication language, is there regulator or lab evidence that the probe is valid on the platform? | Only rs1050828 (FDA DEN160026, 23andMe BeadChip v4) has direct regulator evidence so far; list the rest as unvalidated | M |
| P1 | R5 PGx star alleles and phenotype translation | Which CPIC and PharmVar allele definitions are resolvable from an array, a VCF without phase, a phased VCF? | Allele-function tables as registry sources; a coverage matrix per gene (CYP2C19, CYP2D6, CYP2B6, NAT2, TPMT, NUDT15, DPYD, UGT1A1, SLCO1B1, G6PD, HLA) stating which calls are impossible without phase or copy number | L |
| P1 | R6 Tier 4 pilot evaluation | Which condition has a published, independently validated model that can run on directly genotyped data, with licence terms that allow local use? | Short list scored against the 4.3 criteria; no weights bundled until licences are verified | L |
| P1 | R7 Women's hormonal and neuropsychiatric health | Which sub-phenotypes have replicated, independent genetic evidence, and which are candidate-gene only? | Sub-domain evidence map (4.7); anything unreplicated stays Tier 3 and research-only | L |
| P2 | R8 Conditional independence and population specificity | Close known open items such as rs2180439 versus rs1160312 and population-specific negatives (rs1385699 monomorphic in the Han cohort) | Claims recording conditional analyses and population limits | M |
| P2 | R9 Score licensing and compatibility | Score-specific licence text and consumer-array overlap for the three hair scores and the Tier 4 pilot | Per-score licence claims; overlap measured against base-array manifests | M |
| P2 | R10 Claim-level review of the 228 directional assertions | Which pack assertions are actually supported by their cited paper for allele, phenotype, population and direction? | Pack-claim audit ledger, prioritised by clinical stakes (existing `TASKS.md` item) | L |
| P3 | R11 Knowledge-source evaluation | Value, licence, size and update cadence for ClinGen (full), CPIC, PharmVar, HPO, gnomAD (local), GTEx, Reactome | A one-page decision per source, below | M |

### 4.1 Knowledge-source evaluation (for R11)

| Source | Status in app | Proposed role | Open question |
| --- | --- | --- | --- |
| ClinVar | Imported, indexed, frequency-guarded | Keep. Tier 1 classification and discovery | Refresh cadence and RCV XML evaluation (`TASKS.md`) |
| ClinGen | Gene validity imported | Extend to dosage sensitivity and variant curation (VCEP) | Licence and data model fit |
| Ensembl | VEP adapter, coordinate checks | Canonical coordinates and consequence | Offline cache size |
| dbSNP | Imported; API robots disallow bulk use | Keep local import | Use of the NCBI API is disallowed for automated access by its robots.txt (observed 2026-12-13) |
| gnomAD | Remote GraphQL and local VCF | Population frequency guard; ancestry-specific frequencies for Tier 4 | Ancestry groups and build |
| GWAS Catalog | Imported, V2 API | Tier 2 evidence source; keep direction rule (OR/beta, not reported risk allele) | Cohort overlap not exposed by the API record |
| PGS Catalog | Metadata and per-variant matcher | Tier 4 weights, performance metadata | Score-specific licences; weights may not be bundled |
| CPIC | Hand-transcribed in packs | Machine-readable allele function and guideline tables | Licence and versioning |
| PharmVar | Not integrated | Star-allele definitions | Licence; copy-number handling |
| ClinPGx / PharmGKB | Imported | Keep; annotate evidence levels | Licence for redistribution |
| GTEx | Gene-id lookup only | Tissue expression and eQTL for mechanism (Tier 3) | Use of full eQTL data |
| Reactome | Live adapter | Pathway context for the hypothesis engine | Local copy and versioning |
| HPO | Not integrated | Phenotype coding for symptoms and condition mapping | Licence terms (verify); mapping effort |

### 4.2 Pharmacogenomics research focus (R5)

Principles stay as they are: never infer dose, drug choice or toxicity from one SNP; medication
statements require the complete clinical phenotype. The research produces a **coverage matrix**
so the app can say, per gene, exactly which part of the phenotype an array cannot see. A
reference implementation (for example a CPIC-aligned open-source star-allele caller) should be
used to cross-check outputs offline, not embedded. Its licence and current release must be
checked first (**unverified**); see D5.

### 4.3 Tier 4 pilot criteria (for R6)

A candidate condition qualifies only if all hold:

1. A published model with an independent validation cohort and reported discrimination and
   calibration, ideally in more than one ancestry.
2. Weights can be obtained under a licence that permits local, non-redistributed use.
3. At least a defined share of the weight mass is directly genotyped on common arrays (the
   threshold is set per model from its published sensitivity to missingness).
4. A clinical model exists that the score is meant to augment (so the app can say "does not
   replace" the clinical risk calculator, as `prs_registry.json` already requires for CAD).
5. The outcome has an established clinical response, so a result can lead to a useful
   conversation rather than only anxiety.

I deliberately do not name a model: the registry has no verified claim for any non-hair score
yet, and naming one from memory would break the rule that candidate models are verified before
use. Hair-loss PGS stays the reference test case for ancestry attenuation because the registry
already holds its performance records.

### 4.4 Validation research (feeds section 6)

Public truth sets for call accuracy: Genome in a Bottle (already used), the CDC GeT-RM reference
material set for pharmacogenes (existence and content **unverified** here), and 1000 Genomes
for population frequency. A concordance study on real paired array and sequencing data needs
consented data and stays local.

### 4.5 Hypothesis-engine research

What evidence structure would let the app compare explanations? Minimal design questions, all
research not build: which relations are curated (gene to pathway to phenotype to lab marker to
intervention), how contradictory evidence is stored, and how a ranking is made reproducible
without a model. Start with a manually curated pathway-to-lab map for a handful of well-studied
areas (iron handling, folate and B12, thyroid, lipid, vitamin D) because laboratory ranges give
an objective check.

### 4.6 Longevity and aging

Keep at Tier 3 with explicit "no lifespan prediction" (the existing `PRS_LONGEVITY` rule).
Research task: which aging biomarkers have validated reference ranges that a user could
measure, since a measurable outcome is a precondition for optimisation claims.

### 4.7 Women's hormonal and neuropsychiatric health (dedicated stream)

Sub-domains and the evidence type each needs:

| Sub-domain | Examples of what to map | Evidence expectation |
| --- | --- | --- |
| Hormone production | Steroid synthesis enzymes, aromatase, 17-hydroxylase, 5-alpha reductases | GWAS of circulating levels where they exist; otherwise Tier 3 |
| Hormone metabolism and transport | Catechol-O-methyltransferase (not as a mood predictor), cytochrome P450 oestrogen hydroxylation, SHBG | Levels GWAS; no mood or cancer claim from candidate genes |
| Receptor sensitivity | Oestrogen, progesterone and androgen receptors (CAG repeat in AR is not array-observable) | Mostly Tier 3; repeats need repeat-aware assays |
| Cyclical symptoms | Premenstrual dysphoric disorder, cycle-linked migraine | Thin; Tier 3; link to the existing diary for self-measurement |
| Reproductive stage | Menarche timing, menopause timing, PCOS, endometriosis, postpartum and perimenopausal mood | GWAS exists for several; mood evidence limited. **Unverified until the research stream reads it** |
| Measured context | Cycle day relative to bleeding or LH surge, labs with timing, medication and hormonal contraception history | Requires the new context store (section 5) |

Guardrails already in `AGENTS.md` carry over: no anatomy, identity, current hormone level,
pregnancy, contraception use or adenomyosis inferred from DNA; sex is never inferred from one
genotype; hormone-therapy and contraception decisions are routed to clinicians.

---

## 5. Data architecture and deterministic computation roadmap

### 5.1 Data sources: what each can and cannot support

| Source | Observed content | Cannot support | Provenance fields to keep |
| --- | --- | --- | --- |
| Consumer array | Genotyped probes only, vendor strand and build conventions, no-call encoding, haploid encodings that vary by vendor | Reference-state inference at unlisted sites, CNV, phase, rare-variant confirmation | vendor, chip family and revision (when known), file date, header-detected build, strand evidence, call rate |
| Whole-exome | Coding variants and splice regions, uneven coverage | Non-coding, many structural variants | caller, reference build, target regions, depth, genotype quality |
| Whole-genome | Genome-wide SNV and indel, some SV | Repeat expansions unless a dedicated caller was used | caller, depth, filters, gVCF versus variants-only |
| Clinical genetic report | Expert-reviewed classification of tested genes | Anything outside the tested panel | lab, test name, genes covered, date, classification scheme, whether VUS were reported |
| Laboratory measurements | Value, unit, date, method, reference interval, fasting state | Causality | code (LOINC), unit (UCUM), collection date, fasting, lab |
| Medications and supplements | Exact ingredient, dose, route, start and stop | Adherence, effect | coded product or ingredient, dates, source (user, prescriber, pharmacy) |
| Adverse reactions | Drug, reaction, timing, severity, outcome | Mechanism | dates, dechallenge or rechallenge, who attributed it |
| Longitudinal symptoms | Time series | Diagnosis | scale, timestamp, context (cycle day, medication) |
| Hormonal and cycle data | Cycle day, bleeding, test timing | Anatomy, hormone status from DNA | day definition, tracking method |
| Family history | Relatives and diagnoses | Inheritance assignment | relationship, age at diagnosis, source |
| Sleep, exercise, nutrition | Device or diary measurements | Medical state | device, algorithm version, wear time |

### 5.2 Proposed layers (compatible with the current engine)

1. **Source descriptor.** Extend `import_provenance` with an assay capability profile: data kind,
   technology, build, strand status, which sites the source can observe (array: probe list when
   known; VCF: variants-only or reference-block aware), filters applied. Absence of a probe
   list must be recorded as "unknown", never as "assayed".
2. **Observed state per site (revised 2026-12-14).** The engine already separates call status
   (found, no data, not in file, ambiguous), callability, orientation and haploid/hemizygous
   handling, so a second per-site enum would duplicate them. Reference versus alternate is
   assertion-relative, not a call property. What was missing is the meaning of absence per
   source, now `source_capability::SourceCapability` on every report (data kind, absent-site
   meaning, whether the site list is known, per-class observation support, plain-language
   limits). It is derived from provenance metadata only and changes no interpretation.
3. **Canonical variant identity.** Chromosome, position, ref, alt on GRCh38, left-aligned and
   normalised; rsIDs, HGVS and original coordinates as aliases; original build and position kept
   separate from normalised ones. The same pattern the evidence registry now uses.
4. **Evidence and model registry (extend, do not redesign).** The research registry already
   holds sources, claims, retrievals and history. Add a `models` file for Tier 4 and combination
   models with: id, version, purpose, required inputs, build, strand and allele-harmonisation
   rules, ancestry applicability, validation metrics, licence, content hash, and the registry
   claim ids that justify it.
5. **Context store.** A per-profile database for coded measurements, medications, symptoms,
   cycle days and family history, replacing `localStorage`. Storage is plaintext, readable and
   interoperable (D3: no application-level encryption, passwords or key management), isolated
   per profile and integrity-checked. It needs D6 (external AI policy) first. Migration from
   `localStorage` must be one-way, backed up and reversible.
6. **Interpretation layers.** Keep marker interpretation, combination models, PGx phenotype
   translation, PRS and the hypothesis engine as separate pure functions over the layers above,
   each emitting provenance (inputs, versions, hashes) so a report can be regenerated exactly.

### 5.3 Deterministic computation capabilities

| Capability | Status | Roadmap action |
| --- | --- | --- |
| Variant normalisation | Partial (VCF minimal form handled; ClinVar non-minimal in spike test) | Formalise canonical identity (5.2.3), property tests |
| Genome-build reconciliation | Done for GRCh37 to GRCh38 (liftover gate) | Add per-source original-build tracking in the registry and engine |
| Strand normalisation | Done with allele sets; palindromic fail-closed | Extend to multiallelic sites; reconcile per-vendor strand evidence (R2) |
| Multiallelic variants | **Gap.** Pack effect alleles are single-allele | Allow an allele set per assertion; test with rs1160312-like sites |
| Ploidy | Done for X, Y, MT with vendor-aware handling | Add per-marker hemizygous semantics when a marker needs it (`TASKS.md`) |
| Phasing and haplotypes | **Gap** | Parse phased GT; haplotype assertions require phased input or a validated assay |
| PGx star alleles | **Gap** | Allele definition tables from CPIC/PharmVar (R5), coverage matrix, cross-check offline |
| Copy-number and structural variants | Partial (symbolic DEL/DUP in VCF) | CYP2D6 copy number only via validated external call; do not infer from arrays |
| Missing and uncertain genotypes | Strong (fail-closed) | Add the observed-state enum |
| Source-specific analytical limits | Partial (callability rules) | Attach limits to the source descriptor, not only the marker |
| Linkage disequilibrium | **Gap** | Use a public reference panel for tagging and proxy reasoning, with its licence and ancestry labels recorded |
| Polygenic score | **Gap** | Score engine with allele harmonisation, X and ploidy handling, missingness reporting, versioned models, no bundled restricted weights |
| Ancestry-aware calibration | **Gap** | Project onto a public reference to estimate ancestry similarity; use only to flag applicability and normalise as the model's validation permits |
| Model versioning | Partial (pack bundle id) | Add engine version and model ids to every report; golden vectors across versions |
| Imputation | **Gap** | Defer; first measure how many pilot weights are directly genotyped |

**Reproducibility under the lock-free policy.** Build outputs are not bit-reproducible, so the
reproducibility claim has to be about results: stamp every report with engine version, pack
bundle id, reference-catalog versions and model ids, and keep golden-vector tests that fix
outputs for synthetic genotypes. This is consistent with the existing bundle-identity design.

---

## 6. Validation and regulatory-risk assessment

### 6.1 Validation layers

| Layer | Question | Today | Needed |
| --- | --- | --- | --- |
| Analytical validity | Is the call right? | ClinVar guard, spike-in test (public genome), array-artifact rules | Truth-set concordance per source type; array-versus-sequencing concordance on consented data; per-probe regulator evidence |
| Computational validity | Does the code do what the spec says? | Marker fixtures oracle, audits, golden vectors for bundle id | Property tests for normalisation; golden vectors for any score; independent re-implementation cross-check |
| Scientific validity | Is the association real and applicable? | Gates, registry, source audit (links and titles) | Claim-level review (R10); independence checks; ancestry applicability |
| Clinical validity and utility | Does the result predict or improve outcomes? | Out of scope; actionability separate | Required before any quantitative personal risk statement or medication language |
| Usability and comprehension | Do users understand the limits? | Layperson translations, strong disclaimers | User comprehension testing for risk bands and "not assayed" wording |
| Safety | What harm can wrong or misread output cause? | Fail-closed design, do-not-claim lists | A hazard analysis per output class; escalation rules for high-stakes findings |
| Change control | Can a report be reproduced after an update? | Pack bundle id, signed packs, rollback protection | Include model and engine versions; archive previous bundles |

### 6.2 Regulatory orientation (secondary sources, 2026-12-13; verify with primary sources and counsel)

- **Intended use drives classification.** A technology that only helps a person understand
  population evidence and talk to a clinician sits differently from software that states a
  personal disease probability or a medication recommendation. The vision's "disease risk
  prediction as a core objective" and "genetically influenced medication responses" move the
  product toward the second kind. This is the largest non-technical risk and needs D2.
- **FDA general wellness.** FDA's guidance page shows a January 2026 issue (content current as
  of 6 Jan 2026) and describes general wellness software as unrelated to the diagnosis, cure,
  mitigation, prevention or treatment of a disease. The full PDF did not render as text, so the
  exact two-factor wording was not read (secondary sources say the framework is unchanged).
  Disease-risk prediction is therefore unlikely to fit the wellness policy.
- **FDA clinical decision support.** FDA's guidance page shows a January 2026 issue (content
  current as of 29 Jan 2026). The page says FDA's existing digital health policies still apply
  to device software intended for patients or caregivers, so consumer-facing software is not
  outside FDA's view merely because the CDS criteria focus elsewhere (checked on the FDA page
  2026-12-14; the full guidance text was not read). Clinician-ready reports move the product
  toward this guidance.
- **Laboratory-developed tests.** A federal court vacated FDA's LDT rule on 31 March 2025 and
  FDA later formally vacated it; labs remain under CLIA. This concerns laboratory tests, not
  interpretation software, and does not change the position of a software-only product.
- **Consumer genetic tests.** FDA's direct-to-consumer tests page (content current as of
  20 Dec 2019, so possibly stale) names 21 CFR 866.5950 for genetic health risk tests (first
  test from a company needs clearance; most later ones may not need premarket review) and
  21 CFR 862.3364 for pharmacogenetic tests (premarket review). It lists one authorized DTC
  pharmacogenetic report (23andMe, DEN180028) whose entry says the information should not be
  used to start, stop or change treatment, while the same page also says FDA has not authorized
  any DTC pharmacogenetic test that predicts response to a specific drug. A 2025 classification
  order reported in secondary sources was not confirmed on the FDA page (**unverified**). These
  rules govern tests; how they apply to software interpreting a file the user already has is
  the counsel question in D2.
- **State genetic privacy laws are active.** Reports say Vermont Act 135 and South Dakota
  SB 49 take effect on 1 July 2026 and regulate direct-to-consumer genetic testing companies
  (consent for collection, use and disclosure); Virginia has had a chapter since 2023. Whether
  a local-only application is a "company" under each statute is a legal question.
- **Other regimes to assess with counsel, not verified here:** GINA scope limits (it does not
  cover life, disability or long-term-care insurance), GDPR special-category data if the app is
  offered in the EU, EU medical-device and in-vitro-diagnostic regulation for software
  intended for diagnosis, and health-data rules if the app ever transmits data to a clinician
  or service.
- **Local storage (D3).** Plaintext local storage is a deliberate product decision. Whether any
  statute or regulator expects on-device safeguards for a local-only tool is a question for the
  same counsel review; it does not create an engineering task.
- **Current mitigations already in the product:** research-and-education labelling, no
  diagnosis, no medication changes, local processing by default, MCP and AI export controls,
  PolyForm Noncommercial licence. These reduce exposure but do not replace an intended-use
  analysis if the claims grow.

### 6.3 Risk register (top items)

| # | Risk | Likelihood and impact | Mitigation |
| --- | --- | --- | --- |
| 1 | A consumer-array call for a rare high-impact variant is a false positive and drives action | Moderate likelihood, high impact | Keep frequency guard and confirmation prompts; add per-probe validity evidence (R4); never present as finding without confirmation |
| 2 | A PRS is shown outside its validated ancestry | High likelihood if built carelessly, high impact | Tier 4 requires applicability check; refuse or label |
| 3 | Medication statement inferred from partial genotype | Moderate, high | Medication statements gated on complete phenotype; star-allele coverage matrix |
| 4 | Context data leaves the device without the user intending it | Moderate, high | Local-only default; explicit authorization before any external AI transmission (D3, D6); secure transport; exports only on the user's action. On-device protection is the operating environment's job (D3) |
| 5 | A hypothesis engine converts association into implied diagnosis | Moderate, high | Deterministic rule engine with evidence links; contradictory evidence displayed; no free-form generation of claims |
| 6 | Unreplicated candidate-gene findings in women's mood and hormone domains | High, moderate | Tier 3 only; replicated GWAS first |
| 7 | Silent drift when packs or models update | Moderate, moderate | Version stamps, golden vectors, archived bundles |
| 8 | Licence breach by bundling PGS weights or paywalled papers | Moderate, moderate | Registry terms (`local_research`, `external_ai_review`, `redistributable`); no restricted weights in packs |
| 9 | Regulatory reclassification as claims grow | Moderate, high | D2 decision; intended-use statements per feature; counsel review before Tier 4 and medication features ship |
| 10 | Overreach of vendor-specific assumptions (for example X encoding) | High, moderate | Per-vendor evidence (R3); never generalise |
| 11 | Duplicate or conflicting evidence labels between packs and registry | Moderate, low to moderate | Promotion audit linking pack assertions to registry claims |
| 12 | Cohort overlap inflates apparent replication | Moderate, moderate | Independence recorded in claims |

---

## 7. Phased implementation plan (preserves working functionality)

Principles for every phase: additive schema fields with backward-compatible defaults; new pack
field types need an app release and `min_app_version` (existing signed-pack rule); nothing is
removed or reinterpreted until the new path is proven by tests that run the old path; each
phase ends with the existing gates passing on the builders (never locally); feature flags
default off; synthetic fixtures only; no private-profile upload; no push without your say.

| Phase | Goal | Deliverables | Exit gate | Effort |
| --- | --- | --- | --- | --- |
| 0 | Review and decisions | This document; answers to D1 to D6 | You approve scope and order | S |
| 1 | Foundations, no behavior change | Four-axis fields added to the pack schema as optional metadata derived from current fields; observed-state enum and source capability profile (internal); promotion audit linking assertions to registry claim ids; model-registry schema (empty) | All existing audits and fixtures unchanged; new fields default to current behavior | M |
| 2 | Evidence and assay closure | Streams R1 to R4 and R8 results into the registry; first per-marker coverage claims; X and PAR evidence per vendor | Coverage claims reviewed; only then update the assay-coverage task | L |
| 3 | PGx coverage and cross-check | R5 allele tables; coverage matrix shown in the PGx view; offline cross-check against a reference caller (D5) | Matrix reviewed; no new medication wording | L |
| 4 | Context store | New per-profile store with migration from `localStorage`, lab and medication schemas, cycle days, adverse reactions, family history; clinician export extended | D6 settled; plaintext storage per D3; profile-isolation and integrity tests; migration test with synthetic profiles; reversible | L |
| 5 | Tier 4 pilot | Score engine and model card for one model (R6), applicability check, coverage reporting, flagged as research-only | Validation against published example scores on public data; ancestry applicability refusal tested; licence verified | XL |
| 6 | Hypothesis engine v1 | Deterministic rule engine over curated pathway-to-lab relations; explanation, contradicting evidence, suggested confirmatory discussion topics; source-backed clinician report | Review of each rule's evidence; no diagnosis wording; golden tests | XL |
| 7 | Domain expansion | Women's health model on the context store; more Tier 4 models only through the same gate; optional imputation evaluation | Per-domain evidence map approved | L each |

Rollback for each phase: feature flags off; schema additions are optional columns; pack
bundles are signed and rollback-protected; `localStorage` data is kept until migration is
verified.

What I will not do without your approval: begin Phase 1 coding, add dependencies, change a
pack, add weights, alter any gate, or touch WebScraperToolkit.

---

## 8. Continuing the hair-loss research (evidence requirements unchanged)

Registry state as of 2026-12-13 (49 claims, all local):

- **rs10908366 (RSPO1).** Verified from the Qian 2025 full text: a hairs-per-follicular-unit
  locus (T>C, meta P 4.17e-9), genome-wide only in the meta-analysis. GWAS Catalog lists two
  male-pattern-baldness associations for the same variant (Yap, effect allele C, beta "0.0196
  unit decrease", P 2e-10; a second record with no effect allele), but the catalog record does
  not name cohorts and the phenotype coding of the "unit decrease" was not read, so
  independence and direction are unresolved. **Not promoted; the two-concordant-independent-
  studies gate is not met.** Next: read Yap's phenotype definition and cohort, and whether the
  second record shares samples.
- **rs12565727 and rs2073963.** Concordance across Li 2012, Liu 2016, the Korean study and the
  Turkish panel is recorded; rs2073963 is female-carried and heterogeneous in the Korean
  study; both are present on GSA v3.0 but vendor-version evidence (R1) and a dbSNP-set audit
  remain. Not promoted.
- **rs1511061 and rs2497938 (X, AR/EDA2R).** Liu 2016 replicated the Li 2012 signal in two
  cohorts stated independent of discovery (Rotterdam, Erasmus Rucphen) and both SNPs are
  non-palindromic and present on the GSA v3.0 manifest. Remaining blockers: strong LD between
  the two (they must not count as independent), male hemizygous semantics, Bonn overlap with
  discovery samples, and per-vendor array evidence. The independent-study count may now be
  satisfiable, **pending your or a reviewer's sign-off**; nothing is promoted.
- **rs2180439 and rs1160312 (20p11).** Conditional analyses found in the Han Chinese study did
  not test rs1160312; no study found that tests the pair directly. Do not add their odds
  ratios.
- **rs1385699.** Monomorphic in the Han cohort (population-specific negative) and multiallelic
  in Ensembl; keep research-only. Separately, the same Han paper's Tables 2 and 3 print
  inconsistent control frequencies for three 20p11 loci (registry claim
  `C-CHINA2013-table2-table3-frequency-inconsistency`).
- **Hair PGS (PGS001987, PGS002204, PGS003558).** Performance records verified (no CI, no
  AUC); licences defer to the authors; weights not bundled.

Hair-loss work continues inside streams R1, R2, R3, R8 and R9; it needs no new tooling.

---

## 9. Decision brief for D1, D2, D4, D5 and D6 (2026-12-14)

Each item gives a recommendation and the evidence gathered for it. You approved D1, D4, D5 and
D6 as written on 2026-12-14; D2 remains open. Nothing below changes code, packs or gates.

### D1: four-axis eligibility model (approved 2026-12-14)

Recount of the current packs under the 3.3 mapping (computed 2026-12-14; a row is a guardrail
if its tier is `A_clinical_guardrail` or `E_*`, or its `variant_type` is `guardrail`):

| Proposed tier | Assertions |
| --- | ---: |
| Tier 1 (other `A_*`) | 235 |
| Tier 2 (`B_replicated_common_marker`) | 343 |
| Tier 2 context only (`B_polygenic_trait`, Tier 4 only through a registered model) | 30 |
| Tier 3 (`C_*`, `D_*`) | 481 |
| Guardrail (orthogonal) | 143 |
| Tier 4 | 0 |

**Phase 1 completed (2026-12-14):** eligibility axes and audit; the source capability profile
on every report (Rust `source_capability.rs`, TS `SourceCapability`); registry-claim links in
the audit (rsID overlap, not a per-assertion citation: 7 assertions share an rsID with registry
claims, and 8 registry rsIDs are hair candidates not in any pack); and
`research/evidence/models.jsonl` with an enforced Tier 4 approval gate (licence permitting local
use, evaluated ancestry, structured harmonisation, calibration and array coverage backed by local
claims, no open gaps, weights hash), holding the two coronary disease candidates. An independent
code review found ten issues (VCF wording overstated indel reading, approval-gate gaps, export
wording, rsID over-linking, format allow-list); all were fixed before commit. Details of the first part follow.

**Phase 1 implementation (2026-12-14).** `scripts/lib/eligibilityAxes.mjs` and the report-only
`pnpm run audit:eligibility` now derive all four axes. They also count `research_gap` and
`no_claim_guardrail` rows as guardrails, so the audit reports T1 235, T2 343, T2 polygenic
context 30, T3 423, guardrail 201. Consumer-array assay validity: 677 callable but unvalidated
SNPs, 106 SNPs the engine refuses to score, 158 needing sequencing, 11 needing a clinical assay,
62 needing a registered model, 2 proxies, 15 not observable, 201 not applicable; none
validated. Disagreements to review (252 rows): 12 Tier 1 rows without a confirmation flag,
3 medication-related rows without one, 16 replicated SNPs the engine cannot score, 17 Tier 3
rows tagged risk or protective, and 231 rows whose tier label is not defined in
`evidence_policy.json` (for example `C_biohacker_hypothesis` 41, `A_clinical_actionable` 22;
they display by letter only, and a few A-labelled rows such as `A_replicated_common_marker`
describe replicated common markers that would fit Tier 2). No pack was changed.

Of the 235 Tier 1 rows, 223 already set `clinical_confirmation_required` and 102 are gene
panels. That supports the design: most Tier 1 content is strong evidence that an array cannot
confirm, which is exactly what the separate assay-validity axis expresses. The 12 Tier 1 rows
without a confirmation flag are the first rows to review under the new axes.

What approval authorises: Phase 1 adds the axes as optional, derived metadata (no displayed
wording changes, no pack reclassification) plus an audit that reports disagreements. It does
not authorise any promotion or demotion.

### D2: regulatory posture (recommend: stay "research and education" until counsel review; the choice is yours)

Primary-source checks (section 6.2, corrected above): the wellness policy excludes software
related to disease prevention or diagnosis; FDA says its digital-health policies apply to
patient-facing device software; DTC pharmacogenetic reports are tied to "do not change
treatment" language. The vision's disease-risk and medication-response goals are the features
that most change the analysis.

Recommended posture:
1. Keep the current labelling and the existing no-diagnosis and no-medication-change rules.
2. Build Tier 4 and PGx work behind research-mode flags so the science can progress without a
   change in intended use.
3. Before any of those leave research mode, obtain a written intended-use analysis from
   regulatory counsel (US first; EU only if you plan to offer it there).
I cannot choose this for you: it depends on your distribution and commercial plans (today the
licence is PolyForm Noncommercial).

### D4: Tier 4 pilot condition (approved 2026-12-14: coronary artery disease; type 2 diabetes alternate)

**Correction:** the PGS Catalog's robots.txt (read 2026-12-14) disallows its `/rest/` API paths,
so this snapshot, and the earlier hair-score retrievals R012, R029 and R030, were fetched from
paths that robots.txt disallows. R6 re-derived them from the allowed pages (claim
`C-PGS-TRAIT-MONDO0005010-counts`): 89 coronary artery disorder scores, 22 with ≤500
variants and 7 flagged for licence terms match; "≥3 ancestry groups" depends on the definition
(14 by distinct single-ancestry labels, 25 counting mixed-sample components).

**R6 result (2026-12-14, registry claim `C-PGS-CAD-SHORTLIST-R6`; catalog metadata only, papers
not read).** Seven scores shortlisted. Lead candidate PGS000011 (GRS50; Tada 2015; 50 variants;
default catalog terms): the only shortlisted score small enough for the app's direct-genotype
pipeline, with independent results in European (OR 1.28 per SD, n=45,645), Hispanic (OR 1.05)
and African ancestry (OR 1.05, interval includes 1), so the pilot would have to refuse or label
African-ancestry results. Alternate PGS000018 (metaGRS; 1.7 million variants): strongest
independent effects in every ancestry tested but needs imputation. PGS000013 (GPS_CAD) is
excluded because its licence is academic research only. Gaps: no calibration reported for any
score, no independent East or South Asian evaluation outside PGS000013, harmonised-file
availability and consumer-array coverage not checked, default terms grant no redistribution.

PGS Catalog snapshot (REST API, 2026-12-14; catalog metadata only, no performance metrics or
licences of individual scores were read, and the snapshot is not yet a registry claim):

| Condition (catalog trait id) | Scores | ≤500 variants | Evaluated in ≥3 ancestry groups | Non-default licence terms |
| --- | ---: | ---: | ---: | ---: |
| Coronary artery disorder (MONDO_0005010) | 89 | 22 | 15 | 7 |
| Type 2 diabetes (MONDO_0005148) | 252 | 58 | 70 | 10 |
| Breast carcinoma (MONDO_0004989) | 145 | 67 | 14 | 1 |
| Prostate carcinoma (MONDO_0005159) | 93 | 51 | 15 | 1 |
| Atrial fibrillation (MONDO_0004981) | 83 | 12 | 22 | 3 |
| Colorectal cancer (MONDO_0005575) | 54 | 36 | 6 | 0 |

"Non-default licence terms" counts scores whose licence text differs from the catalog's standard
citation notice (for example non-commercial no-derivatives or academic-only terms); those need
per-score review.

Why coronary artery disease: it best meets criterion 4 in 4.3 (an established clinical risk
calculator the score augments, already written into `prs_registry.json` as "does not replace"),
it has an established clinical conversation (lipids and prevention), and the catalog has
multi-ancestry evaluations. Type 2 diabetes has far more multi-ancestry evaluations and a
low-risk lifestyle response, so it is the alternate. I advise against a cancer pilot first:
sex-specific, screening-linked results carry the highest anxiety and regulatory weight.
Approval authorises research stream R6 for the chosen condition only (registering candidate
scores, performance and licences); no score code.

### D5: offline validation tools (approved 2026-12-14: validation only, never shipped)

| Tool | Purpose | Licence (GitHub API) | Latest release | Activity |
| --- | --- | --- | --- | --- |
| PharmCAT (PharmGKB) | CPIC-aligned star-allele and phenotype calls from VCF | MPL-2.0 | v3.4.0, 14 Jul 2026 | pushed 9 Dec 2026 |
| pgsc_calc (PGS Catalog) | Reference polygenic score calculation with harmonisation | Apache-2.0 | v2.3.0, 3 Jun 2026 | pushed 1 Dec 2026 |

Both licences permit local use. Recommended conditions: run them only on the remote builder or
in a throwaway environment with synthetic or public data (Genome in a Bottle, 1000 Genomes),
never on private profiles; do not vendor them or add them to app dependencies, so the lock-free
policy is untouched; record each tool version and output hash in the registry. Downloading and
running them still needs your go-ahead when the time comes.

### D6: external AI processing (approved 2026-12-14: per-send, category-level consent)

What the code does today (read 2026-12-14, not a full audit): AI and consultation exports always
include raw genotypes for the AI audience (`reportBundleExport.ts`, `audienceRequiresRawGenotypes`;
`aiPrompt.ts` sets `raw_genotypes_included: true`); profile context, including medications, is
added to prompts when the profile's inject setting is on (`aiPrompt.ts`, `injectProfile`); the
ChatGPT path requires an explicit OAuth sign-in (`chatgpt.rs`); Ollama is local.

Recommended policy, consistent with D3 (leaving the device is the boundary):
1. Local models (Ollama on the same machine) need no extra consent.
2. Any remote provider gets a pre-send preview naming each category being sent (findings, raw
   genotypes, medications, labs, symptoms, cycle data, family history), each default off except
   findings, confirmed per send or per conversation.
3. Remote clinician-report drafting sends findings and the user's chosen context only, never raw
   genotypes unless ticked.
4. Record what was sent, when and to which provider, in a local log the user can read.
5. Secure transport only (already true for the HTTPS endpoints seen).
Approval authorises designing this in Phase 4 alongside the context store; the current behavior
stays until then.

---

## Appendix A: what the review did and did not inspect

Inspected: repository docs and instructions, marker-pack JSON (counts), the Rust module list,
selected source files (profile context, PGS matcher, offline registry), evidence registry and
its bundle design, `evidence_policy.json`, `callability_rules.json`, `prs_registry.json`,
`runtime_validation_summary.json`, the GWAS Catalog API response for rs10908366 (now registry
claim `C-GWASCAT-rs10908366`), and web summaries of FDA and state-law developments.

Not inspected: the running app, UI behavior, the builders' latest test results, per-assertion
source correctness (the 228-assertion review is still open), licences of CPIC, PharmVar, HPO and
reference panels, the primary FDA and statute texts, and any non-hair PRS model.

## Appendix B: assumptions to confirm

1. The A to E letters are the only tier encoding in use (the report engine may read other
   fields; the mapping in 3.3 is a proposal, not an audit of every code path).
2. `localStorage` is the only store of the structured context (verified for save; a one-time
   check of export paths is part of Phase 4).
3. No CPIC, PharmVar or HPO integration exists beyond text (based on a code search, not an
   exhaustive review).
4. Regulatory summaries are orientation only.
