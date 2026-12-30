# Deferred research and infrastructure

## Personal relevance contract

- Shipped in the AI context and report export: condition definitions and
  coverage rows are scoped to conditions with matched report evidence; generic
  condition-coverage gaps are omitted from user-facing consultations/exports.
- Shipped in AI support context: actionability rules, mood symptom domains,
  PGx genes, allergy pathways, inflammation domains, and broad dietary reference
  tables are scoped to matched marker IDs/genes or explicit profile context.
- Shipped in activity routing: DNA-derived activity guidance requires a
  verified, callable, interpretable finding with a non-benign signal. Reference
  calls alone cannot activate it. Explicitly supplied phenotype context may
  still activate a context route.
- Keep this invariant for new report, AI, discovery, and export surfaces:
  every personalized suggestion must identify a matched marker or explicit
  user context. Show generic education only on request and label it as general.
  Research overlap must state locus/gene scope and whether effect-allele
  alignment is verified. Do not use catalog presence alone as personal risk.
- **Claim-level source review remains open.** The 2026-12-01 live pass resolved
  240/240 distinct PubMed titles and checked 867 specific non-PubMed URLs
  (826 reachable, 0 confirmed dead, 41 blocked/transient); 0 title/name hints
  were raised. These checks do not establish that each paper supports its
  attached variant, counted allele, measured phenotype, population, or effect
  direction. Manually review the 228 `risk`/`protective`/`trait` assertions,
  prioritizing clinically actionable and high-stakes rows; record exactly what
  each source supports. The new resource gate already rejects directional
  claims with only a general catalog portal. The 118 portal links remaining
  occur on non-directional navigation/context rows, not personal risk claims.
- The latest marker audit found 836 matchable SNP rows lacking source-build
  metadata and 836 lacking expected forward-allele metadata (repo-wide; the
  queues may overlap). The report now fails closed for SNP assertions when
  neither the curated record nor installed dbSNP supplies the forward-allele
  set. Backfill verified metadata
  first for markers that can raise disease/actionability severity; until each
  row's build and forward alleles are sourced, keep its strand/build uncertainty
  visible and do not upgrade the claim. New GLP-1 research markers include this
  metadata and do not add to the disease-risk score.
- AI prompts and evidence payloads are scoped, but free-form generated sentences
  are not mechanically checked before display. Add a response-level check that
  can flag unsupported personalized claims and distinguish general education;
  preserve sourced explanations and let users request general information.
- Hair-health panel follow-up: externally validate ancestry portability and
  consumer-array coverage for the new pattern-loss, shaft-trait, density, and
  greying associations. Do not sum them into a hair PRS or use exploratory
  treatment interactions for medication selection. Keep the 2017 seborrheic
  dermatitis pilot GWAS and available beard/facial/body-hair studies in
  research-only context until independent replication, exact effect-allele and
  forward-strand/build verification, consumer-array coverage, and phenotype/
  population applicability are established. Do not label normal facial/body
  hair traits as carrier findings. rs10908366 (RSPO1 region) is now an unscored
  `research_gap` row; promote it only after Qian et al.'s effect allele and
  density endpoint are read from the paper's tables and a second study agrees.
  Candidates evaluated 2026-12-10 and not promoted: rs12565727 and rs2073963
  (Li 2012 and Hagenaars agree on direction in GWAS Catalog V2, non-palindromic;
  blocked only on verified consumer-array coverage and a dbSNP-set audit),
  rs2180439 (20p11; r2 with rs1160312 is about 0.56 in CEU/GBR, 0.11-0.14 in
  JPT/CHB and 0.19 in YRI per 1000 Genomes phase 3 via Ensembl, so it is
  correlated but not redundant, and is not independent evidence: promote only
  after a conditional analysis or a study treating them as separate signals,
  with the strand reporting reconciled), rs2497938 (Xq12/AR-EDA2R) and
  rs1511061 (no GWAS Catalog V2 association; Xq12), both held until
  ploidy-aware interpretation exists (see "Ploidy-aware interpretation").
  Evaluate the three PGS Catalog hair scores (PGS001987, PGS002204,
  PGS003558; all GRCh37, European development sample) separately and keep
  `PRS_MALE_PATTERN_HAIR_LOSS` unscored until overlap, calibration, harmonization,
  licensing and independent validation exist. Female-pattern
  candidate loci from small Korean/Japanese studies (including rs2163085,
  rs7814359, and rs4793158) need independent replication, exact study-allele
  verification, build mapping, and consumer-array coverage review before any
  marker is made matchable. Alopecia-areata common-locus results and rare PADI3
  variants reported in a subset of CCCA cases do not currently support a
  diagnosis or score from this consumer SNP panel; do not add marker claims
  without variant-level clinical validity and array coverage evidence.
  Evidence check 2026-12-11 (see the assay coverage section for the audit): confirmed in
  Li 2012 (PLoS Genet, open text): rs12565727 effect allele A, OR 1.33 (1.22-1.45), p 9.07e-11,
  rs2073963 effect allele G, OR 1.29 (1.20-1.38), p 1.08e-12, meta-analysis of 3,891 cases and
  8,915 controls; rs2497938 T, OR 2.20. rs1511061 is not named in Li's text, but Liu's Table 2
  (read directly 2026-12-13) lists Li's OR 2.38 for it. The Liu 2016 replication numbers
  (Rotterdam, Erasmus Rucphen; rs2073963 significant in only one) are now confirmed from the
  source; see `research/evidence/claims.jsonl`.
  Korean GWAS (Life 2024): the three female-pattern ORs and p values match, but it has a single
  Jeju clinic cohort and no independent replication (the paper says validation is needed), and
  it labels rs4793158's gene inconsistently. Keep rs2163085, rs7814359 and rs4793158 research
  only. Qian 2025: rs10908366 near RSPO1 is an HFU (hairs per follicular unit) locus; read from
  the full text on 2026-12-13 (see the third-pass bullet below). No second study agrees yet.
  rs2180439 vs rs1160312: no conditional analysis found. Do not add their odds ratios.

## Ploidy-aware interpretation (P1; updated 2026-12-11)

Done (2026-12-10/11, `report.rs`, covered by Rust tests with synthetic fixtures):
- A repeated letter on non-PAR X / Y / MT counts one copy and stays out of dosage tallies
  (`repeated_letter_ploidy_unresolved`); it understates a real female X homozygote on purpose.
- A single-letter haploid call (23andMe male X/Y/MT, stored as `G-`) is now a real call on a
  haploid region (`haploid_single_call`): scored as one exact copy, shown as the letter the
  file wrote, kept out of dosage tallies, with a note that sex is not inferred. The same shape
  on an autosome, inside PAR, or any other half call stays a missing call.
- PAR handling is positional and assembly-specific (`X_PAR_GRCH37/38`, `is_haploid_region`), so
  the parser mapping vendor chromosome 25 to X does not lose anything the report needs.
- The six X-placed curated markers (G6PD rs1050828/rs1050829, AR rs6152, EDA2R rs1385699,
  FOXP3 rs3761548, rs17878486) are all confirmation-required or context-dependent with
  count-independent text, so no severity class or risk tally depends on X dosage today.

Remaining, each with a trigger rather than a date:
- Replaced the planned `genotypes.ploidy` column (2026-12-11): a VCF diploid call on non-PAR X is not
  proof of two copies either (callers that are not ploidy-aware, such as default GATK, write male X
  as diploid), so a stored ploidy would not make it exact. Instead the report reads the file-wide
  chromosome-pattern label the import already stores (`samples.genetic_sex`, strong X
  heterozygosity or robust Y calls, never one genotype): two-X pattern counts a repeated X letter as
  two copies, one-X pattern as one copy (still out of dosage tallies), anything else fails closed
  to one copy. Y and MT never take the exemption. Revisit a ploidy column only if a caller-declared
  ploidy becomes trustworthy.
- Per-marker hemizygous / X-inactivation semantics (G6PD: a hemizygous male with the A- haplotype
  is affected, not a carrier). Add a pack field and validator rule when G6PD text or severity
  starts to depend on copy count; never infer sex from one genotype.
- Mitochondrial heteroplasmy versus single-letter calls (no curated MT marker today).
- Unblock rs2497938 and rs1511061 only after a second replicated study and array coverage are
  verified (see the assay registry task).

## Assay coverage and callability registry (P1; blocked on evidence, redesigned 2026-12-11)

Separate scientific validity of a marker, presence on a commercial array version,
and callability in the imported file (plus sequencing support).

Blocker found 2026-12-11: no vendor publishes a per-marker content list for its consumer
chip. 23andMe states only that v5 is built on Illumina's Global Screening Array (about
654,000 preselected variants plus about 50,000 custom ones) and treats custom content as
proprietary; AncestryDNA, MyHeritage, FamilyTreeDNA and Living DNA publish none that a
search could find. A "versioned registry of vendor manifests" therefore has nothing
legitimate to hold, and array content must never be inferred from a file's own marker list.

- 2026-12-14 done: Phase 2 evidence pass (R1-R4, R8, R6 follow-ups); findings in
  `docs/superpowers/specs/2026-12-14-phase2-evidence-findings.md`. R4: regulator probe evidence
  for 14 of 93 priority rsIDs, all 23andMe and version-specific (`C-R4-PROBE-VALIDITY-2026-12-14`);
  14 more are DEN180028 star alleles with protocols only; 65 have none. R1: vendor presence for
  14 (23andMe only), raw-export presence unverified for all (`C-R1-COVERAGE-2026-12-14`).
  R2: 92 priority markers normalised in both builds; rs9282861 is merged into rs1042028;
  rs776746 and rs6025 have build-dependent reference alleles. R3: no AncestryDNA, MyHeritage
  or Living DNA male-X/PAR statement exists; ploidy rule unchanged. R8: rs2180439/rs1160312
  untested conditionally (r2 ~0.56 EUR), treat as one locus; AR/EDA2R trio monomorphic in
  1000G East Asians; both rs10908366 baldness records are UK Biobank (one study).
- 2026-12-14 done: array manifest coverage (`docs/superpowers/specs/2026-12-14-array-manifest-coverage.md`):
  base-array membership measured for GSA-24 v1.0/v2.0/v3.0 and OmniExpress-24 v1.3. It is
  manifest membership only, never vendor-chip or raw-export presence. Open follow-ups:
  - Decide the GRS50 (M-CAD-PGS000011) missing-variant rule or drop the direct-genotype pilot:
    42 of 50 catalog-file variants are on every GSA revision, 22 on OmniExpress-24 v1.3; no
    source evaluates a reduced set or a lead-for-proxy swap.
  - Join the per-probe allele pairs (derived table, hash in C-PACKS-MANIFEST-MEMBERSHIP-2026-12-14)
    with each pack's expected_plus_alleles so multi-allelic sites show whether the pack's
    effect allele is the one assayed.
  - Review merged pack rsIDs for alias handling: rs8033037 (rs25458), rs368234815 (rs11322783),
    rs386833395 (rs80357914), rs8175347 (rs3064744), rs9282861 (rs1042028).
  - Hair: rs10908366 is on no GSA base revision; rs2163085, rs4793158 and rs6152 are on none of
    the four manifests. Keep them unpromoted until vendor presence is documented.
  - Still unknown: vendor chip content beyond the 14 FDA-documented 23andMe markers, raw-export
    presence for every marker, and 23andMe's strand statement (R139).
  - If the derived per-rsID table should be tracked, define a derived-data location in
    research/README.md and move the matching script into scripts/ with tests.
- 2026-12-14 done: P3 allele fixes (`docs/superpowers/specs/2026-12-14-p3-allele-fix-evidence.md`):
  12 of 16 unscorable replicated rows resolved (alleles/strand verified against dbSNP, Ensembl and
  the cited studies; two cross-reference rows and one insertion retyped); audit
  `replicated_snp_not_observable` 16 to 4. Open (user decision / needs sources): rs851056 re-curate
  (wrong gene, impossible allele); rs2284746 (palindromic, conflicting study); rs11046205 and
  rs12934922 (paywalled full text); rs4727338 gene label CRHR2 to SLC25A13 together with the
  `actionability_guidance.json` bone entry; review rs3740393 tier label; retype
  `rs429358_APOE_KIDNEY_CONTEXT`, `rs2070744_NOS3_DUP_CONTEXT`, `rs523349_AR_CONTEXT` to `locus`;
  pgx rs9282861 merged-ID rename or importer merged-ID matching; rs1823125 copy contradicts
  itself on direction; registry rows for the P3 evidence (16 sources, 93 retrievals, 18 claims,
  18 history, placeholder IDs in the evidence doc; files kept in git-ignored
  `research/artifacts/p3-allele-fix-2026-12-14/`) still to be entered.
- 2026-12-15 done: P3 round 2 (`docs/superpowers/specs/2026-12-15-p3-round2-evidence.md`): the
  four remaining rows stay fail-closed because no open primary source supports scoring them
  (rs2284746 sign conflicts across studies; rs851056 is SOST, not TNFRSF11B, with conflicting
  candidate-gene studies; rs11046205 failed replication in two large GWAS; rs12934922 has no open
  stand-alone direction). Applied: two more cross-reference rows retyped `locus`, rs4727338 gene
  label SLC25A13 (+ guidance match), rs1823125 contradictory sentence removed. Proposals for the
  user (tier demotion of rs11046205, SOST relabel of rs851056, MFAP2 relabel and allele-only
  option for rs2284746, rs12934922 `context_dependent`, kidney APOE row) are in section 8-9 of
  that doc. Registry rows for round 2 are drafted there with placeholder IDs; still to be entered.
- 2026-12-15 done (research only, no pack edits): five pack-expansion dossiers
  (`docs/superpowers/specs/2026-12-15-expansion-{skin-hair,hormone-immune-thyroid,neuro-sleep-pain,metabolic-cardio-kidney,nutrition-gut-muscle-respiratory}.md`)
  screened candidates against the promotion gates. Proposed PROMOTE rows: skin/hair 13,
  hormone/immune/thyroid 18, neuro/sleep/pain 7 (all pain/sensory pack), metabolic/cardio/kidney 33,
  nutrition/gut/muscle/respiratory 29 (about 100 in total; rs3764147 is proposed by two dossiers and
  must live in one pack only). Integration is NOT started. Pre-integration checks still open:
  slow GWAS Catalog V2 re-read of the 33 metabolic/cardio pairs (the agent was rate-limited and used
  the bulk file); gene-label and LD check of the hormone/immune dossier (effects unverified, no paper
  read); X-linked rs2497938 / rs1804495 / rs5945326 handling; each dossier's decision list
  (D1..Dn) and existing-row demotion proposals need user approval. Integrate one dossier at a
  time (shared files collide), each with mirrors, layperson translations, discovery catalog,
  manifest counts, tests, registry rows, then a remote build.
- 2026-12-17 skin/hair integrated (first of the five): 10 rows in `skin_hair_dermatology`
  (47 to 57) and the discovery catalog, with layperson entries and `markerPackAlleles.test.ts`
  cases. Held back pending user decision: rs2497938 (X-linked; the engine already scores a single
  haploid X call as one copy per AGENTS.md, so D1 is now a judgement call on applicability, not
  engineering) and rs6010620 (RTEL1 cancer/telomere pleiotropy). REMOVED after the registry pass:
  rs12896399 (SLC24A4 hair colour): only the Sulem record gives a clear direction; Han 2008's own
  allele letters contradict its frequency and the Zhang/Eriksson/Han records use scales the Catalog
  does not orient, so there is no second verified concordant study. Revisit when Morgan/Hysi-type
  records or the Sulem/Han papers settle the orientation. rs12821256 kept (Sulem, Morgan, Lona-Durazo
  agree that C is the blond allele; frequencies match) but relabelled "KITLG region (12q21.32)" because
  the "upstream enhancer" wording is literature-level and was not retrieved. Open flags: the Li 2012
  Catalog frequencies for rs9287638 (A 0.562) and rs2073963 (G 0.530) do not match Ensembl European
  frequencies (A 0.32, G 0.39); direction is kept because Hagenaars (UK Biobank) agrees on the same
  letters, but check the Li paper's allele coding. Not done: upgrade of the existing rs1160312 row
  (D2), the 96 skin-cancer rsIDs (D4), rs12373124 (single GSA revision, D3). Registry: 15 sources,
  64 retrievals, 47 claims entered in `882e42d`.
- 2026-12-17 neuro/sleep/pain integrated (second of the five): 7 rows (six myopia, one hearing) in
  `pain_migraine_sensory` (31 to 38; discovery 957 to 964 after the rs12896399 removal), pack
  description widened to name refractive error and hearing. Gene labels and allele sets rechecked
  against Ensembl. Nothing in neuropsych or sleep passes the independence rule. Open: 29 existing-row
  demotion proposals, Jones 2019 supplement download, late-onset Parkinson/Alzheimer disclosure
  design, eye-disease pack placement, three marginal myopia loci. Registry entered in `25fbd0a`
  (2 sources, 112 retrievals, 17 claims). Corrections from that pass: rs634990 concordance is two
  groups only (UK Biobank, Million Veteran Program; Solouki 2010 has the opposite allele), rs9493627 is
  two groups not four, rs634990 has no gene in the retrieved Ensembl/VEP/dbSNP records (the pack label
  is region-level: GJD2 15q14), Han 2020 abstract does name UK Biobank.
- 2026-12-17 nutrition/gut/muscle/bone/respiratory/allergy integrated (third of the five): 29 rows
  (nutrients 7, digestive 12, muscle 2, bone 3, respiratory 3, allergy 2; discovery 964 to 993).
  Allele sets, palindromic status and gene labels rechecked against Ensembl and VEP (all consistent).
  Dossier defaults taken: tier C rows as proposed (rs34324219, rs61751507, rs12568930, rs16940186,
  rs7134599), rs3764147 owned by the digestive pack (drop it from the hormone/immune integration),
  Ensembl accepted as the allele source. NOT applied (need approval): the existing-row demotions and
  removals in dossier section 6 (rs12934922, rs7501331, rs6139591, rs1800566, rs3915499, rs3740393,
  rs6013897 and others), the three bone gene-label corrections (rs6426749 is ZBTB40, rs16945612 is
  ADAMTS18, rs13204965 is RSPO3 region), the held scope-limited families and same-locus rows.
  Registry entered in `f88c7b0` (3 sources, 127 retrievals, 46 claims). Caveats recorded there: most
  cohort labels (IIBDGC, GEFOS, CCGC, 23andMe, "UK Biobank-derived") are assumptions from published
  designs because Catalog study records have an empty cohort field (unverified claim); none of the 29
  gene labels has a retrieved Ensembl overlap record (literature-level); the dossier's account of the
  strand-flip fix is inconsistent (it says one row was removed in the summary and three in section 1.3).
- 2026-12-17 metabolic/cardiovascular/kidney integrated (fourth of the five): 32 of the 33 rows
  (metabolic 15, cardiovascular 15, kidney 2; discovery 993 to 1025) after the live V2 re-read
  (`docs/superpowers/specs/2026-12-17-metabolic-v2-reread.md`: 36 requests, all HTTP 200; 27
  confirmed, 5 label fixes, 1 downgrade). rs17730281 (WDR72) NOT added: the dossier's "eGFR, G raises"
  is inverted (G raises BUN and lowers eGFR); a correctly labelled BUN/eGFR row needs fresh review.
  Label fixes applied in the rows: rs676210 is HDL only (A also lowers triglycerides), rs11257655 is
  "blood glucose (random or fasting status unknown)", rs2066865 notes the partner is pulmonary
  embolism, rs16986953 notes the East Asian partner is myocardial infarction, rs1471633 cites the
  Catalog letter A and the complement step. Open flags from the re-read: rs2954038 has one MTAG record
  pointing the other way (excluded by gates); rs880315's CKB record frequency fits the other allele;
  Akiyama 2017 frequencies cannot confirm its East Asian label (partner in 7 BMI rows); studies-endpoint
  metadata (cohort, ancestry, N) was not re-derived. Not applied: the 7 held-back loci, 53 research-only
  rows, and the HbA1c rows' `trait` question. Registry entered in `b05d633` (103 retrievals,
  54 claims). Its caveats: cohort labels (MVP, BBJ, MAGIC) are dossier hints, not stored fields, so the
  independence of the AFR/HIS partner rows (rs676210, rs4846914, rs11257655, rs10968576, rs2066865)
  still needs the V2 `studies` cohort tags; Akiyama 2017's East Asian label is uncorroborated.
  The eligibility audit now also lists the three tier C IBD rows (rs12568930, rs16940186, rs7134599)
  under `directional_claim_on_tier3`, consistent with existing `C_replicated_low_effect_marker` cancer
  rows; review if tier C rows should carry a direction.
- 2026-12-17 hormone/immune/thyroid verified and integrated (fifth of the five): live V2 re-read plus
  Ensembl gene/allele and LD check (`docs/superpowers/specs/2026-12-17-hormone-immune-thyroid-verification.md`:
  12 confirmed, 5 label/pair fixes, 1 downgrade; 19 V2 calls all HTTP 200; no paper read because Europe
  PMC returned 500/503). 13 rows added (hormones_reproductive 5, immune_autoimmune_general 4,
  thyroid_autoimmune 4; discovery 1025 to 1038): rs7759938, rs10453225, rs1400974, rs2277339, rs3820282,
  rs56167332, rs7731626, rs2431697, rs7097397, rs10748781, rs13015993, rs3813582, rs7955258. Fixes applied:
  rs1400974 relabelled intergenic PLCL1 region, rs2277339 and rs10748781 re-cited to their qualifying
  pairs, rs7731626 moved to the RA-specific Verma accession and "mainly seropositive" removed. NOT added
  (decisions yours): rs13059321 (thyroxine pair is T4 vs free T4 in pregnancy, gate fails, research-only),
  rs3764147 (already in the digestive pack; the internal "keep it in one pack only" sentence was removed
  from its shipped text and discovery description), rs10799824 (r2 = 1.00 proxy of the existing
  rs10917469, which is on no array; skip it or adopt it as the array-measurable stand-in), rs3184504
  (SH2B3 R262W; r2 0.95 to 1.00 with the kidney row rs653178 and strongly pleiotropic), rs7705526
  (542 bp from existing TERT rs2736100, r2 0.4 to 0.9 depending on ancestry; recommended hold).
  rs56167332 is on GSA v2/v3 only; it is kept under the user's "on a consumer array" gate but would fall
  below the nutrition dossier's three-of-four-manifest cut. rs3820282 is cross-referenced to the WNT4 row
  rs7521902 (r2 ~0.4-0.6, not independent). Re-run `scripts/backfill_allele_sets.py audit` (not run;
  rs2277339 T, rs10799824 G and rs7731626 G sit just under the 90 percent guard). Registry entered in
  `684c695` (141 retrievals, 41 claims; independence stays unverified: 12 of 18 pairs have a blank cohort field). The dossier's 43 existing rows on no GSA content list and the
  three UK Biobank-only testosterone rows remain proposals.
- 2026-12-17 overclaim demotions applied (user-approved, tier labels only; evidence-tier band moved to the
  one the evidence supports, nothing deleted). 20 rows, both pack mirrors. To `D_research_only` (0 supporting
  GWAS Catalog records, or none for the labelled trait): sleep rs11046205, rs5770917, rs3784709; pain rs6746030;
  bone rs851056; nutrients rs3740393, rs6013897, rs12934922, rs7501331. To `C_candidate_OR_mechanistic`
  (one study or one cohort family): sleep rs3756059, rs12752133, rs1823125; pain rs6790925, rs4379368,
  rs2651899; respiratory rs2276109; hormones rs784420, rs1171617, rs590097 (four UK Biobank analyses). Nutrients
  rs1800566 moved to `B_functional_common_marker` and `context_dependent` (no nutrient-trait record). Direction
  also set to `context_dependent` for rs12934922 and rs7501331, and the interpretation text rewritten for
  rs11046205, rs12934922, rs7501331, rs1800566, rs3740393 and rs6013897 so none claims more than the Catalog
  holds. Each count was re-read against the stored Catalog release (R360), not taken from the dossiers.
  **Dropped after the recount:** the dossier's neuro proposals for TAS2R38 rs1726866, rs10246939 and rs713598
  (the Catalog holds genome-wide bitter-taste records for all three, including PROP/PTC for rs1726866) and for
  rs4916723 (ten ADHD records; overlap not demonstrated). Audit effect: `replicated_snp_not_observable` 4 to 1;
  `directional_claim_on_tier3` 20 to 24 (rs5770917, rs3784709, rs3756059, rs12752133 keep a `risk` direction at
  tier C/D, severity at most moderate_risk (C, two copies) or low_risk (D)). **Not applied:** array-absence-only
  rows (rs12967855, rs516134, rs113851554, rs3793577, rs4772087, rs2488401, the 43 hormone rows), rs601338
  retier, removals (rs55694368, rs2229918, rs222747, rs1800544, rs13208321, rs6139591, rs3915499), allele-set
  fixes (rs4626664, rs6265), rs704061, the nutrition section 6.4 B-tier list (trait-mapping caveat), and the
  three bone gene-label corrections. Those still need a decision.
- 2026-12-17 held-row review (user asked for both held rows and vendor labels, "wise towards the goal").
  **Added (2):** skin rs2497938 (Xq12 male-pattern baldness; tier B, `trait`, `sex_scope: x_linked`, men-only wording,
  Ensembl says intergenic so the label is "Xq12 (AR region)"; Li 2012 T OR 2.04-2.37 and Hagenaars 2017 C lowers the
  score, both re-read live on V2) and allergy rs1438673 (WDR36 region, C raises allergic disease odds; Ensembl LD with
  the existing TSLP row rs1837253 is r2 0.06-0.18, so a separate signal; every allergic-disease V2 record that states an allele has C raising; an eosinophilic oesophagitis study lists C odds ratios on both sides of 1 and is not used).
  Discovery 1038 to 1040, skin 58, allergy 46. **Still held, with the reason:** rs6010620 (eczema G is also the
  glioma allele, five glioma records that state it, OR about 1.2-1.7, though their reported G frequencies split 0.23-0.26 versus 0.76-0.77, so allele labels may be swapped in some; so an eczema label buries the larger association; needs a
  disclosure design), rs13141641 (HHIP, r2 0.92 with existing rs13118928: proxy), rs102275/rs174528 (FADS cluster
  already carried by three rows), rs17050272 (INHBB: one allele moves urate, gout, LDL, total cholesterol, creatinine,
  eGFR and GGT, so no single-trait row is honest; the dossier's "discordant Zoodsma urate record" is not in the
  Catalog release), rs17730281 (eGFR records disagree on trait and allele coding), rs10799824 (r2 1.00 proxy of the
  array-less rs10917469; adds no evidence), rs3184504 (same SH2B3 signal as kidney rs653178, strongly pleiotropic),
  rs7705526 (542 bp from TERT rs2736100, cancer pleiotropy), rs13059321 (thyroxine pair fails the trait gate).
  **Metabolic outlier rule, proposal only:** for the six strong loci held for one discordant record, a frequency
  check against the concordant records finds rs35444 (SBP) clean: its lone discordant record (Giri 2018, "G raises")
  carries a reported frequency of 0.6147, close to the 0.6126-0.6131 A frequency in the Verma records (the 8 concordant records come from 5 PMIDs), so the
  record is probably mislabelled but this is an inference; promoting it needs your OK on dismissing a record whose own frequency contradicts its allele.
  Not provable that way: rs560887 (discordant record has no frequency, CI collapsed), rs10938397 (frequency 0.26 fits
  neither allele), rs6813195 and rs1359790 (East Asian records disagree; no East Asian allele frequency was retrieved, so whether direction really differs by
  ancestry is unchecked), rs9982601 (sample size).
- 2026-12-17 rs35444 promoted (cardiovascular, tier B, `trait`, A raises systolic BP) after the user approved treating
  the lone Giri 2018 record as a swapped allele label (its reported frequency 0.6147 matches A, about 0.61, not G, about
  0.38). Live V2 re-read of all 46 records (V2 files in the scratchpad, not yet in the evidence registry; the
  registry entry for this row is a follow-up). Gene label is the Catalog's TBX3-AS1; Ensembl VEP gives only an intron of
  the unnamed lncRNA ENSG00000305627. Array: GSA v1-3 and OE24. Discovery 1041, cardiovascular 95. The other five
  metabolic loci stay held (the approval covered rs35444 only).
- 2026-12-17 three-agent held-locus review (live V2 re-read per locus; reports in the session scratchpad, registry entry
  follows). **Added:** kidney rs17730281 (WDR72, tier B, `trait`: G lowers eGFR and raises BUN, creatinine, CKD odds; all
  23 kidney records agree once allele letters are aligned, so the earlier "mixed records" note was letter coding; G is
  about 78% common so a `risk` call would label most people) and cardiovascular rs9982601 (KCNE2/LINC00310/MRPS6, tier B,
  `risk`, European-ancestry wording: the 2011 consortium cluster and the Million Veteran Program are two independent
  studies, so the small Saudi partner is not needed). Discovery 1043, cardiovascular 96, kidney 35.
  **Held:** rs560887 and rs10938397 (lone discordant records cannot be dismissed by frequency: Zoodsma has none, Wong's
  0.2638 fits East Asian G); rs17050272 (98 records, tiny effects pointing opposite ways; INHBB is not a retrievable
  label); rs6010620 (G is also a glioma allele; an eczema headline is not acceptable, a both-trait cancer-pack row is the
  only honest form and needs a product decision); rs1359790 and rs6813195 (type 2 diabetes): Saito 2026 is
  sign-inverted at 104 of 104 comparable loci, which would clear rs1359790 (its 0.279 is the East Asian A frequency) and
  rs6813195 only under a study-level inversion test the user has not approved. The Giri 2018 record disagrees with other
  studies at 17 of 32 loci, independently supporting the rs35444 decision.
- 2026-12-17 rs1359790 promoted (metabolic, tier B, `trait`; G is about 72% common so a risk call would label half of
  people) after the user approved the study-level inversion rule for this locus only: Saito 2026's allele disagrees with
  other studies at 104 of 104 comparable loci and its 0.279 frequency is the East Asian A frequency. Gene label LINC01080
  from Ensembl VEP. Row text names the glucose/HbA1c and height associations. Discovery 1044, metabolic 81. rs6813195
  stays held (needs the same rule plus dismissing Elashi 2024).
- 2026-12-17 user decisions on the held metabolic loci (informed by an external review the user pasted; the review's
  claims about papers were not re-verified here except where noted). **Added (metabolic, tier B, `trait`):** rs6813195
  (Saito 2026 quarantined as a suspected systematic harmonization error, not proven; Elashi 2024 disclosed), rs560887
  (fasting glucose; the Zoodsma 2025 record is a metabolomics-study glucose measure not stated to be fasting, kept in
  view; lower glucose is not lower diabetes risk) and rs10938397 (BMI; Wong 2022 opposing direction disclosed, ancestry
  not claimed as the explanation; the gene label stays the Catalog's PRDX4P1 - THAP12P9 because an Ensembl overlap query
  finds only those two pseudogenes within 250 kb, while the review says the paper names a GNPDA2-GABRG1 region, which was
  not retrieved here). Discovery 1047, metabolic 84. **Held:** rs6010620 (keep the associations in the evidence registry;
  not shown to users; the review notes eczema ORs up to 1.17-1.25 in Sun 2011 cohorts and a possible Japanese PheWeb
  prostate-cancer association, both leads not yet checked) and rs17050272. Earlier brief error corrected: an allele
  frequency of 0.68 means about 90% of people carry the allele, not 68%.
  **Design follow-up (not built):** the review proposes making the variant-phenotype pair the unit of evidence, with
  evidence strength, directional consistency, effect size and actionability held as separate fields; the current
  `effect_evidence` and tier fields only partly separate them.
- 2026-12-17 registry re-check corrections (`affddb3`): Saito 2026 is mixed East Asian plus European (so its 0.279 also
  fits European A; the pack text now says so and rs6813195 no longer leans on that frequency); rs1359790 has 6
  genome-wide-significant concordant studies (Mahajan 2014 is P 6e-6); rs17730281's Sakaue records are East Asian only;
  rs6010620 has a third allele (C, TOPMed 0.0025) above the 0.001 floor, to settle before it ever ships. The registry
  still lists rs560887, rs10938397 and rs6813195 as held (written before they shipped): a follow-up entry records the
  shipped decisions.
- 2026-12-17 importer labels: `format` and `vendor` now name a vendor only when the file's comment lines name exactly
  one (or the header is vendor-specific); otherwise "23andMe-style layout (vendor not stated)" or
  "AncestryDNA-style layout (vendor not stated)". `source_capability` reads the allow-list from `parser.rs`.
- Next (needs approval): read Yap 2018 Supplementary Data
  for the rs10908366 sign; verify the star-allele-to-rsID mapping against PharmVar; decide
  whether `array_validated` needs a vendor- and version-specific rule; fix the pgx pack's
  rs9282861 join (merged ID) through the normal pack workflow.

Revised design (build only when evidence exists, not as an empty scaffold):
- Record array presence per marker as cited evidence, not a vendor manifest: a peer-reviewed
  paper or vendor document that genotyped the rsID on that platform, or a public Illumina
  manifest for the base array, labelled as "base array content, vendor inclusion not
  confirmed". Store source, date and platform version; unknown is the default.
- Keep "valid but not on this array" separate from "no call in this file" and from sequencing
  support; the export key `not_on_array` currently means "absent from the file", which is
  weaker than it sounds and should be renamed or explained when this lands.
- AGENTS.md promotion rules then require that evidence field instead of a manual check.
- Base-array check done 2026-12-11 (user-approved download): Illumina Infinium Global
  Screening Array-24 v3.0 `GSA-24v3-0-A1-manifest-file-csv.zip` (70,101,883 bytes, sha256
  `35036a85eb79db22bec068ef69caba68f8ba9cdd1b1eef0e3f901b259e3b49af`, from
  `support.illumina.com/downloads/infinium-global-screening-array-v3-0-product-files.html`,
  GRCh37, dated 2019-08-12). Exact `Name` matches: PRESENT rs12565727 (1:11033082), rs2073963
  (7:18877874), rs2180439 (20:21853100), rs1160312, rs1385699, rs1511061, rs2497938,
  rs1050828, rs1805007; NOT FOUND rs6152. This is base-array content only: whether 23andMe v5
  or any other vendor kept each probe is unconfirmed, so it does not by itself satisfy the
  "presence on common consumer arrays" promotion rule. No marker was promoted on it. Next
  evidence to look for: a paper or vendor document naming the rsID on a vendor platform.
- External research audit received 2026-12-11 (ChatGPT deep research; 112-row marker by
  platform table). Treat it as leads. What was checked against the primary documents the same
  day, and what was not:
  - Confirmed from the FDA De Novo summary DEN160026 (read locally as text): it names the G6PD
    Val68Met variant as rs1050828, says the test runs on the BeadChip v4 assay (Illumina
    HumanOmniExpress-24 format, more than 500,000 markers), and lists rs138687036 as a
    potentially interfering variant that was not tested. That is the only DIRECT row: rs1050828
    on 23andMe v4. It proves assay presence for the regulated report, not export inclusion.
  - Confirmed from the 23andMe v5 package insert: it reports the G6PD V68M and S188F variants
    and says the test does not include N126D (rs1050829, which the pgx pack carries). It does
    not print rsIDs, so v5 stays BASE_ARRAY_ONLY. Consider noting in the rs1050829 card that
    23andMe does not report N126D.
  - Confirmed from the 23andMe supplement (Revision 1.1): v3 is OmniExpress-based, v4 is a fully
    custom array of about 570,000 variants, v5 is GSA-based (about 654,000 preselected plus
    about 50,000 custom). So v4 and v5 are different designs and GSA results apply to v5 only.
  - NOT confirmed (rows left as leads): MyHeritage and FamilyTreeDNA "historical GSA" links,
    AncestryDNA v2 chip identity, the MyHeritage move to sequencing (Oct 2025) and FamilyTreeDNA
    ending Family Finder arrays (Mar 2026), and every NOT_FOUND row (those mean "no evidence
    found", not "absent"). Do not copy BASE_ARRAY_ONLY onto those vendors.
  - Superseded 2026-12-13: the "not reachable" blocks were specific to the earlier fetch
    agent. Plain HTTP with an honest user agent read Liu 2016 (PMC), 23andMe, FamilyTreeDNA and
    MyHeritage pages. Still unobtainable: Qian 2025 full text (subscription) and any
    Cloudflare-challenged page via plain HTTP (an ordinary Chrome session did load Living DNA's
    article). See `research/BENCHMARK_2026-12-13.md`.
  - Still no per-marker vendor list exists, so no marker meets "present on common consumer
    arrays". Nothing promoted.
- Evidence delta 2026-12-12 (reviewer follow-up via ChatGPT using alternative copies). Status
  labels: LOCAL = read by this project from the source on the date shown; EXTERNAL = reported by
  another AI from a copy this project could not open, pending local artifact inspection. No
  CAPTCHA or access wall was bypassed.
  - LOCAL 2026-12-12: MyHeritage's WGS help article (myheritage.com/help/en/articles/12852457)
    says the previous "GSA chip" examined about 700,000 markers and that from January 2026 all
    new samples use whole-genome sequencing (Ultima Genomics). So MyHeritage historical = GSA
    family, current = WGS; a file's source technology depends on the kit date.
  - LOCAL 2026-12-12: the MyHeritage raw-data help article describes a tab-delimited file with
    rsID, chromosome, position and two allele columns (indels I/D). It says nothing about
    no-call notation or X, Y or MT haploid calls.
  - LOCAL 2026-12-13 (read from retrieved pages): FamilyTreeDNA NGS FAQ (custom GSA of about
    700,000 SNPs, targeted NGS from 2026-03-02); 23andMe "How 23andMe Reports Genotypes"
    (single allele for MT and, for the most part, male X and Y); Living DNA raw-data article
    (two-letter genotype, `--` not detected, separate Y/MT positive-marker files). The
    FamilyTreeDNA download page lists a Build 37 autosomal+X file and a Y-SNP file for genetic
    males and states that the Y-SNP file shows doubled values (DD, II, AA, CC, GG, TT) as
    placeholders for single Y alleles: the reviewer claim is CONFIRMED (my first reading on
    2026-12-13 missed it and wrongly called it unsupported; corrected the same day). It covers
    the Y file only. AncestryDNA's page has no
    encoding rules. Record array family, exact revision, reference manifest membership, vendor
    marker presence and raw-export presence as separate fields; never infer one from another.
    Do not make a vendor's Y-file convention a rule for X.
  - LOCAL 2026-12-13: Liu 2016 Table 2 read from the PMC author manuscript (GRCh37.p13;
    Rotterdam N=1,161 and Erasmus Rucphen N=567 stated independent of discovery; whether Bonn
    overlaps was not read). rs12565727 A: RS OR 1.35 p 2.71e-4, ERF
    OR 1.64 p 1.37e-3; rs2073963 G: RS OR 1.15 p 0.703, ERF OR 1.50 p 9.63e-4; rs1511061 T: RS
    OR 2.68, ERF OR 2.85; rs2497938 T: RS OR 2.73, ERF OR 2.35. Also: rs6152 loses significance
    after conditioning on rs1511061, and rs1511061/rs2497938 are in high LD. Consequence to
    enforce when these are ever scored: never add rs1511061, rs2497938 and rs6152 as
    independent contributions. The
    rs2073963 Rotterdam result is not significant, so replication is one cohort for that SNP.
  - LOCAL 2026-12-13 (was EXTERNAL): Qian 2025 Table 1 (advance-access page 5) read from a
    ResearchGate-hosted full-text PDF: rs10908366 T>C, endpoint HFU, meta beta 0.03 P 4.17e-9
    (TZL 8.01e-6, NSPT 1.77e-4), N=5,735 East Asian; position 38121934 equals Ensembl GRCh37 but
    the table prints no build; no second publication. It reached genome-wide significance only
    in the meta-analysis. Keep it a hair-morphology candidate, not an androgenetic alopecia
    marker. The retained PDF is private (OUP copyright; the uploader's right to share is
    unverified).
  - 23andMe v5 insert excludes N126D from its named G6PD report only; that does not show
    rs1050829 is absent from the array or raw data. Do not read report exclusion as raw absence.
  - PGS: when recording performance, keep the Catalog's original metric (partial correlation
    for PGS001987 and PGS002204, partial R2 for PGS003558), the exact population labels and the
    PPM/PSS ids, not derived percentages. The records carry no confidence intervals and no AUC;
    do not add any, and do not add ancestry labels the records lack.
  - LOCAL 2026-12-12: Turkish severe male-pattern baldness model (Genes 2026, 17(10):1200,
    DOI 10.3390/genes17101200): 144 unrelated men aged 50+, SNaPshot panel of 23 SNPs, nine-SNP
    model held-out AUC 0.777 (training 0.879, 5-fold CV 0.786, CI 0.696-0.868), only rs7349332
    (WNT10A) significant per the abstract. Same-cohort split, exploratory; not array coverage
    or external validation of any PGS. It does name rs12565727, rs2073963, rs2180439,
    rs1385699, rs1511061 and rs2497938 (checked 2026-12-13).
  - LOCAL 2026-12-13 (second pass, plain HTTP and web search): PGS Catalog performance records
    confirm the reviewer's numbers: PGS001987 and PGS002204 report partial correlation (British
    0.4662 / 0.4597, East Asian 0.1958 / 0.1848, African unspecified 0.1792 / 0.1836), PGS003558
    reports partial R2 (European 0.23, East Asian 0.08, African unspecified 0.04). The records
    carry no confidence intervals and no AUC; the reviewer's "Ashkenazi" label for one n=1,045
    set is not in the record. The Turkish study's SNP panel does include rs12565727, rs2073963,
    rs2180439, rs1385699, rs1511061 and rs2497938 (held-out calibration slope 0.492, so
    overfit). The 2013 Han Chinese study shows rs2180439 explains four other 20p11 SNPs but
    did not test rs1160312, so conditional independence of rs2180439 vs rs1160312 is still
    unanswered. Europe PMC lists Qian 2025 as not in PMC and no preprint was found; the full text
    was later read from a ResearchGate-hosted copy (next bullet).
  - Built 2026-12-13: `research/` evidence registry (sources, claims, retrievals, history as
    JSONL, local git-ignored artifacts) with `scripts/research_evidence.py check|bundle` and
    tests. WebScraperToolkit benchmark recorded as observations only
    (`research/BENCHMARK_2026-12-13.md`); no toolkit work is planned or authorized.
  - Third pass 2026-12-13 (after the independent audit of the first bundle, which accepted it as
    a research snapshot): added Korean Table 2 rows for rs2073963 and rs1160312 (all, male and
    female ORs with CIs and nominal p; the paper describes no multiple-testing correction;
    rs2073963 is female-carried and heterogeneous, I2 74.66); Han Chinese rs1385699 was
    monomorphic in that cohort (population-specific negative, not general), the paper's
    positions are NCBI Build 36.3 and are kept separate from Ensembl GRCh37/GRCh38 values;
    marker-specific genotyped counts differ from the recruited totals (rs2180439 444/540 versus
    445/546); Han Tables 2 and 3 print different control frequencies (Table 3 control column is
    a C frequency under a "risk T" label for rs2180439, rs6137444 and rs1998076; the OR is
    unaffected; flagged for reconciliation). Liu's candidate results are Table 1 (the earlier
    "Table 2" locator was wrong; Table 2 is the prediction analysis). 23andMe uses `--` both
    when describing an indel genotype and as the explicit no-call convention, so a parser must
    know the marker type. rs1050828 keeps DIRECT physical-assay evidence (FDA DEN160026, BeadChip
    v4); raw-export inclusion stays unverified. All four Liu positions equal Ensembl GRCh37.
    dbSNP's API was not used (robots.txt disallows it). The two 23andMe PDFs were re-fetched
    once because the 2026-12-12 copies had not been kept.
  - 2026-12-13 hair follow-up: GWAS Catalog API V2 lists two "balding measurement" associations
    for rs10908366 (Yap 2018, PMID 30573740, effect allele C, beta "0.0196282 unit decrease", P 2e-10;
    a second record, PMID 30595370, effect allele "?"). The catalog does not name cohorts and the
    phenotype coding of "unit decrease" was not read, so direction and independence are unresolved;
    still not promotable (registry claim `C-GWASCAT-rs10908366`). Next: read Yap's phenotype and cohort.
  - Product-vision review: `docs/superpowers/specs/2026-12-13-product-vision-architecture-review.md`.
    Decided 2026-12-14: D1 four-axis eligibility model, D3 plaintext local storage, D4 coronary
    artery disease Tier 4 pilot (type 2 diabetes alternate), D5 PharmCAT and pgsc_calc as
    validation-only tools, D6 per-send category-level consent for remote AI. Open: D2 regulatory
    posture. Next, when authorised: Phase 1 (optional derived tier-axis metadata plus a
    disagreement audit, starting with the 12 Tier 1 rows lacking a confirmation flag) and
    research stream R6 for CAD (register candidate scores, performance and licences).
  - 2026-12-14 done: Phase 1 eligibility axes (`pnpm run audit:eligibility`, report-only, on the
    builder). Worklist: 12 Tier 1 rows without a confirmation flag, 3 medication rows without
    one, 16 replicated SNPs the engine cannot score, 17 Tier 3 risk/protective tags, 231 tier
    labels not defined in `evidence_policy.json`.
  - 2026-12-14 done (Phase 1 complete): `source_capability` profile on every report; rsID-overlap
    links from pack rows to registry claims in the eligibility audit; `research/evidence/models.jsonl`
    with an enforced Tier 4 approval gate (two CAD candidates). Independent review: 10 findings,
    all fixed. Open follow-ups: per-assertion claim citations (claims naming the pack/assertion
    they support).
  - 2026-12-14 done: eligibility worklist triage (`docs/superpowers/specs/2026-12-14-eligibility-worklist-triage.md`).
    Tier-label aliases in `evidence_policy.json` 1.5.0 bring the audit from 252 to 111 rows
    (undefined labels 231 to 77); nothing displayed or scored changed. Open, needs user
    approval: P1 confirmation flags and A-to-B relabels (12 Tier 1 rows; the APOE disclosure
    design decides rs429358/rs7412), P2 CYP1A2/SULT1A1 actionability, P3 allele fixes for 16
    unscorable SNPs (dbSNP shows wrong curated alleles at rs851056 and rs2284746, likely
    rs7454108), P4 Tier 3 direction tags (the PTPN22 "large" gate must be fixed before any
    retier), P5-P9 the remaining 77 tier labels.
  - 2026-12-14 done: R6 CAD shortlist (registry `C-PGS-CAD-SHORTLIST-R6`): lead PGS000011
    (GRS50), alternate PGS000018 (metaGRS, needs imputation), PGS000013 excluded (academic
    licence). Next: read the papers, check harmonised files and consumer-array coverage of the
    50 GRS50 variants against base-array manifests, and find calibration data.
  - Still open (nothing promoted): second study for rs10908366 and build/strand for Qian;
    per-marker vendor array evidence (exact revision, manifest membership, vendor presence, raw
    export presence kept separate); male X/PAR serialization for AncestryDNA, MyHeritage and
    Living DNA (only FamilyTreeDNA's Y-file doubling and 23andMe's single-allele statement are
    read); strand reconciliation per vendor; analytical validity per probe (only rs1050828 has
    a regulatory source); rs2180439 versus rs1160312 conditional independence; Bonn overlap in
    Liu; score-specific PGS licences and consumer-array compatibility of the scores; verifying
    the original Liu article numbering at the publisher.

## Hair-marker expansion and treatment pharmacogenomics

- P1 Expand replicated hair-loss markers only through the gates above; do not
  raise marker counts with unsupported candidates.
- P2 Rare-variant research (EDA2R, WNT10A, HEPH, CEPT1, EIF3F) belongs in
  sequencing support, not the array SNP pack.
- PGS Catalog metadata checked 2026-12-11 (REST records, no scoring files downloaded):
  PGS001987 (23,692 variants), PGS002204 (593,179) and PGS003558 (979,739) are GRCh37
  UK Biobank European models of "Hair/balding pattern"; the record license reads: use "in
  accordance with any licensing restrictions set by the authors", plus the EBI terms. Treat
  redistribution as not cleared: do not bundle weights in packs or releases. No AUC is in the
  records; ChatGPT's per-ancestry partial R2 table is unverified.
- P2 Validated polygenic scoring infrastructure (overlap, calibration,
  harmonization, licensing, independent validation); PGS001987, PGS002204 and
  PGS003558 stay unscored.
- P3 Emerging hair-treatment pharmacogenomics: keep the six evidence layers in
  `hair_treatment_response_research` separate; add a prescribing marker only when
  guideline-grade (CPIC-type) guidance exists.

## Export follow-ups (from the clinician-handoff redesign)

- Shipped: the clinician handoff leads with a deterministic summary
  (`clinicianSummary.ts`), a one-to-two page Clinician PDF renders the same
  model, and `exportInvariants.test.ts` enforces the relevance contract across
  all three audiences. The consultation chat handoff now lists raw calls only
  for the findings it shows.
- Lab-request data has clinically redundant canonical IDs (for example several
  separate homocysteine and folate/B12 entries for one pathway). Consolidate
  them in the resource data into panels rather than string-matching names in
  the exporter, then keep one request per clinical question.
- Some PGx `clinical_next_step` text embeds a single-medication anecdote
  (an SSRI side-effect example). Replace it with neutral wording unless the
  profile context names that medicine or symptom.
- The AI export now tiers rows (full detail only for notable findings;
  compact rows for quiet and unscored markers; marker IDs for absent ones).
  Still open: a lead summary for it, and whether lifestyle items belong in it.

## Linked conditions per marker (planned 2026-12-02)

Goal: for each marker the user carries, show which diseases, lab measures and traits it is linked to and which way the
allele pushes them, readable without a clinician. Cards currently say what one hand-written condition does; the local
GWAS Catalog holds far more.

- Feasibility (counts only, from the local catalog download): 388 of 649 curated rsIDs have genome-wide-significant
  links; 364 also give a risk allele plus an odds ratio or beta; about 9,200 distinct marker-trait links (median 4 per
  marker, 65 markers with 25 or more, one with 973). 261 curated rsIDs are not in the catalog and stay hand-written.
- **Status 2026-12-02:** built at runtime instead of as a generated shipped file (`src/lib/utils/linkedConditions.ts`,
  `LinkedConditionsPanel.svelte`, `ConvergencePanel.svelte`). The importer already stores risk allele, effect size and CI
  per catalog row, so this covers every variant (not only the 649 curated) with no data to ship and no pack-schema
  change. Local gwas.db files built before this version have no allele or effect, so the cards ask for a re-download.
  Remaining: show the linked list in the clinician/AI exports, ClinVar-sourced links for rare high-effect variants, and
  a per-trait explanatory glossary. The generated-file plan below is superseded.
- (Superseded) Build a generated `marker_associations` layer- Build a generated `marker_associations` layer beside the packs (never edit pack JSON for it): trait grouped as
  disease / lab measure / physical trait, effect allele aligned to the counted allele with the existing strand rules
  (drop anything that cannot be aligned), direction from OR or beta, size with CI, p-value, PMID, ancestry.
- Cards show the top ranked links with a "show all N" control; a cross-pack view inverts it by trait ("your markers that
  point toward X"). Evidence summary only: never a probability, never a diagnosis; label as population association.
- Needs a Rust/TS type change (packs use `deny_unknown_fields`), so it ships with an app release; read the latest catalog
  download at build time, the local copy is from September.
- Phase 1: build script, generated file, types, tests, audit for unalignable links. Phase 2: card and cross-pack UI.

## Visual audit of the native app (2026-12-18, two real profiles; P1-P4 fixed same day, see the end of this section)

Run on a fresh remote Linux build against an isolated copy of the data folder; two profiles loaded (one male, one
female); Report, Context, Explore tabs, Settings, Plan, dark and light, 1600 px and 640 px. Screenshots stay out of the
repo (they show genotypes). The list below is the audit as found; the fix status is at the end of the section.

- **P1: the "You:" line can contradict the engine on strand-flipped markers.** `describeYourResult`
  (`src/lib/utils/yourResult.ts`) counts the curated `effect_allele` letter against the forward-strand call, but the Rust
  report counts the forward-strand equivalent (`forward_strand_effect_allele`, `src-tauri/src/report.rs`) and the payload
  still carries the curated letter. Seen live: a prostate-GWAS card whose orientation note says the counted allele is the
  complement, showing "none of the T version" for a heterozygous call that the engine counted as one copy. 142 of 790
  pack markers with a single-letter effect allele and a forward set are written on the opposite strand, so the line is
  wrong in both directions (shows 0 when 1 or 2, and 1 or 2 when 0). Only `ReviewFirstList.svelte` calls it today. Fix:
  pass the forward allele (or the set) into `describeYourResult`, or emit the forward allele in the payload; add a test.
- **P2: "Review first" says "the strongest DNA-linked signals" but fills with unresolved rows.** In both profiles several
  of the nine rows are direction-not-established, direction-incomplete or trait-only (blood-group traits, a
  high-stakes-cancer card whose own text says direction and risk are unresolved). Ranking and header copy disagree. Decide
  whether to filter, re-label ("Worth reviewing") or rank unresolved rows lower. Needs your call (tier and ranking
  semantics), not a silent change.
- **P3: Discovery and Raw Browser panels overflow the main column at 1600 px.** `.discovery-panel` and `.variant-browser`
  are 1256 px inside a 1208 px `.tab-content` (right edge 12 px past the column, panel border clipped).
- **P3: Plan tab overflows horizontally at 640 px.** `.plan-items` scroll width 895 in a 566 px box; a horizontal
  scrollbar appears.
- **P3: at 640 px the floating "Data controls" button covers the end of the reference-data banner text.**
- **P4: rank numbers in grouped "Review first" read 1, 2, 3, 8, 9, 4, 5, 6, 7** (global rank, grouped by category).
- **Checked and fine:** Context tab, chromosome map, Ask AI shell, Settings, light theme, 640 px report; no horizontal
  overflow on those. Not covered: Clinical/Compare below the fold, narrow Explore tabs, import flow (needs the native
  file dialog), the two profiles not yet loaded.
- **Environment, not bugs:** the copied data had no reference catalogs ("0 of 9 ready") and carried LAN vector-database
  settings, so Vector Research showed live connection states; nothing was sent or indexed.
- **Fixed 2026-12-18 (remote lint and tests pass; visual re-check after the rebuild noted below):**
  P1 `describeYourResult` now counts the forward-strand allele like `report.rs` and prefers the engine's `effect_count`.
  P2 "Review first" lists only findings that can say which way they point (medicine-safety rows with an unclear direction
  too now go to the second group, 2026-12-18 follow-up); unresolved ones sit in
  a collapsed second group ("Worth knowing, but we can't tell yet which way it points"); neutral and unresolved rows are
  not drawn as high concern. P3 `box-sizing`/`min-width` on the Discovery and Raw Browser panels, wrapping on Plan rows
  (the exact 640 px culprit was inferred, not measured), top padding so "Data controls" no longer covers the banner.
  P4 visible row numbers follow reading order. Plain-language pass (grade 5-8 goal, user request): 199 marker
  explanations and all templates in `layperson_translations.json`/`layperson.ts`, 330 action lines in three packs, and a
  display layer `plainReviewCopy.ts`. Median grade of touched explanations 11.3 to 7.3, action lines 14.2 to 9.3; first
  sentences still average about grade 9, so more rewriting is open. About 200 translation entries are untouched
  (some pinned by tests). Plan tab now uses the same plain markers (Ask your doctor / Good habit to lean into / Best to avoid).
  Left bar (user request 2026-12-18): new "Reference databases" section (download, update, delete, retry, live
  progress per database), a sticky activity strip, a folded "Add a DNA profile" card, and real progress in the report-page
  strip; seen working in the native app (progress, bytes, 640 px layout), delete and update were not exercised.
  Open: the 20-35 s first report after a profile switch has no loading hint; the speed readout stays "Measuring speed" on
  some downloads; the code-generated
  medicine label "Clopidogrel - direction incomplete from these markers" (`MEDICATION_PATHWAY_LABELS`) is still technical;
  `.content-header` is sticky and slides under the floating "Data controls" button at narrow widths; Clinical/Compare,
  narrow Explore tabs and the import flow are still unaudited; Clara and Taye profiles not yet loaded.

## Findings from running the real profiles (2026-11-26)

These came from generating exports for two real profiles; synthetic fixtures
had not exposed them. Counts only; no genotype values are recorded here.

- **ClinVar false positives: fixed in the engine; follow-ups remain.** Cause
  was a bare rsID plus alternate-base match with three failure modes (reference
  carries the rare allele, ref equals alt, ultra-rare homozygous array calls).
  The frequency guard now handles all three (see AGENTS.md). Follow-ups: (1)
  frequency coverage comes from ClinVar's VCF (ExAC, 1000 Genomes, ESP) and covers
  about 19,000 rsIDs, so many variants stay "unchecked"; add gnomAD v4 for
  broader coverage. (2) Reference-is-variant flags cover only records ClinVar
  marks with ALT "."; verify other swapped records against HGVS. (3) Revisit
  one-copy rare calls: arrays still produce many false heterozygous rare calls.
- **Allele sets backfilled for 699 of 724 curated SNP markers** from dbSNP
  (690 by the bulk pass, 9 more after a curator pass). The 9 are markers named for
  one rare variant whose curated effect allele was the reference base or a
  coding-strand letter: CYP2C9*5 and *11, CYP2C8*3 and *4, CYP2A6*2, BRCA2 K3326X,
  SERPINA1 PI*S, BCHE (relabelled "atypical variant (Asp70Gly)": rs1799807 is
  D70G, not the K variant), CYP1B1 N453S. Their forward-strand variant allele is
  pinned in `CURATED_FORWARD_EFFECT_ALLELES` and `apply` refuses it unless dbSNP
  also shows it as the rare allele (each checked against the dbSNP HGVS change).
  Still unscored, for a curator: 6 GWAS tag loci whose study risk allele is not in
  the pack and may legitimately be common (TIMP2, HHIP, ABCG5/ABCG8 rs6756629,
  HLA-DQ8 tag, MMP12, RAD50/IL13 region): take the risk allele from the GWAS
  Catalog study, not from rarity. Also unscored: 15 with no usable dbSNP placement
  or frequency (including BRCA1 pathogenic variants, NUDT15*6, CYP2C9*6, the MMP3
  5A/6A site) and 4 whose effect allele is too rare to place; roughly 100 more
  have a placeholder effect allele (`study_reported_allele`) and cannot be scored
  until a curator names the allele. `scripts/backfill_allele_sets.py audit`
  re-checks every existing allele set against dbSNP. The 169 opposite-strand
  effect alleles may be worth rewriting in forward notation so the prose and the
  data agree.
- **Palindromic strand audit (53 rsIDs, 80 assertions scored, 8 quarantined).**
  A/T and C/G sites fail closed (`effect_allele_strand_basis`). 46 rsIDs are
  sourced by protein consequence (dbSNP/RefSeq or Ensembl VEP vs the marker name),
  forward-strand gene nomenclature, GWAS-reported frequency vs Ensembl/dbSNP
  frequency, or a paper. Seven stay quarantined (raw genotype shown, nothing
  scored): BCMO1 rs12934922 (needs the named conversion paper), NR3C1 rs41423247
  BclI (minus-strand gene; published minor G matches forward C, so the curated G is
  probably inverted), COL1A2 rs42524, CRHR2 rs4727338 (GWAS counts C, the pack
  counts G), HTR1A rs6295 (EUR G 0.458 vs C 0.542 too close for frequency),
  TRPV1 rs222747 and PCDH9 rs9540745. Source each, add the basis and remove it from
  `QUARANTINED_PALINDROMIC` in `markerPackAlleles.test.ts`. SLC16A1 rs1049434:
  strand resolved, direction unresolved. FTO rs9939609 and TAS2R38 rs713598 passed the
  frequency test narrowly; a second source would help.
- **Cross-pack allele disagreement.** Resolved for IL10, ESR1 PvuII, SOD2, COMT,
  CYP1A2 and TNFSF11 (one counted allele per SNP); ADORA2A rs5751876 stays
  phenotype-specific by design. The test fails on any new disagreement.

- **GWAS Catalog screen of the 519 scored markers.** (519 was a count of unique
  rsIDs with an allele set at screening time; `pnpm run audit:marker-inventory`
  now gives the exclusive per-assertion breakdown.) 303 had usable
  associations; 207 had none, and the screen cannot judge trait polarity for 131
  more. It confirmed the corrections above and found no other clear inversion, but
  it is not proof for the unscreened markers. Many single-association rows
  (n of 1 to 3) need a human read of the paper.
- **Windows and macOS test lanes.** On 2026-11-28 the full Rust and vitest suites
  ran on the macOS and Windows VMs (disposable workspaces, removed afterwards).
  macOS found a real symlink bug in `relocate_library` (fixed). Windows found test
  bugs (UTF-16 uninstall hint, `:` in a thread-named fixture file, an open database
  during profile replacement, a `URL.pathname` path, a bash-only DMG test) and one real
  race (`writeLoopbackEndpoint` renaming over a file another writer is replacing),
  all fixed. `offline::download::tests::failed_download_preserves_known_good_file_and_retry_recovers_from_fixture`
  is timing-sensitive: it passed alone and failed once under parallel load on the VM.
  Still open: fold the macOS and Windows runs into `scripts/build.py --test`
  (today a scratch driver does it), add the full Rust and vitest suites to the
  Windows and macOS CI jobs (they run only the downloader tests), and make that
  download fixture wait longer.
- **Pack channel follow-ups.** Settings has reset, restore and a manual signed
  update check; the `Publish Marker Packs` workflow publishes the channel. Still
  open: run the workflow once to create the `pack-channel` release and try Check on
  a real install; an opt-in "check on launch" setting (default off, because it is
  network traffic); a "what changed" note per published bundle (release notes text
  in the manifest); a documented key-rotation plan (the app trusts only the
  updater key compiled in); and a hard ceiling on how many bundles are kept
  (assets are overwritten per publish, so history lives in git).

- **Effect-size and actionability coverage.** `effect_evidence` is populated for 49
  assertions (PTPN22, PNPLA3, FVL, prothrombin, HFE, TCF7L2, KCNQ1, APOE plus the 20
  markers imported 2026-11-28 from a ChatGPT-assisted pass that was re-checked against the
  GWAS Catalog and PubMed). `clinical_actionability` is recorded for 84 (HFE, FVL,
  prothrombin, TCF7L2, APOE and CPIC pharmacogenes). Still without a source-checked
  estimate: the other risk/protective markers. ChatGPT proposed 16 more figures whose
  numbers I could not match to a Catalog row or abstract, so they were not imported
  (LPA rs10455872, SLC30A8, CDKN2A/B, rs11708067, MBOAT7, FUT2 B12 beta, rs113851554,
  rs5770917, PCSK9, CXCL12 allele, ZFHX3, MTHFR homocysteine units and four
  vitamin D/ascorbate/cortical-bone betas with unclear units); fetch each from the paper
  table, state units and the counted allele, then add. 41 markers had no suitable
  outcome match (functional claims such as enzyme activity have no per-copy estimate).
  Absolute risk is a proportion with a follow-up window; there is no lifetime-risk model.
  APOE stays unescalated until a disclosure design exists.

- **Export size grows with scored markers.** After 690 markers became scorable the AI JSON is about 3 MB and the AI Markdown about 600 KB per profile. A budgeted AI export (a lean priority file plus the full JSON as an appendix, sized for a chat context window) would let a model read all of it. Also review lay titles built from direction labels, which can mismatch the marker (for example a glucose-pathway meaning under a "Statins" title for LEPR).
- **Separate "source verified", "strand verified", "array detected" and "clinically
  confirmed" in the UI and exports.** The words "confirmed" and "confirmation"
  currently mix curator checks with the lab confirmation a user needs.
- **ClinVar matching is per rsID.** A multiallelic rsID can carry a different
  ClinVar record per allele. Match on the exact allele (and transcript change)
  before attaching a condition, with a regression test for multiallelic rsIDs. The
  APC/TGFB1/TCN2 "defects" ChatGPT reported came from a scratch audit export that
  kept the first ClinVar row per rsID, not from the packs.
- **Pharmacogenomic presentation.** CYP3A5*3 is now a context row (non-expression
  is normal; only tacrolimus dosing uses it). Apply the same split everywhere:
  standard-prescribing results as compact rows, dosing or drug changes as
  expanded medication-specific findings, and never infer a normal diplotype from
  missing array coverage. Re-check NUDT15/TPMT definitions against each PharmVar
  and CPIC release (CPIC API currently lists NUDT15 *4 no function, *5 decreased).
- **Independent genotype fixtures.** Generate synthetic genotypes for every scored
  marker (both homozygotes, heterozygote, missing, reversed strand, invalid) with
  expected results from independent evidence, not from the pack under test.
- **Condition labels from ClinGen are a fallback, not a curated headline.** The
  worst mislabels (VKORC1 warfarin, ATM metformin, FGFR2 breast-cancer locus) are
  fixed by excluding medicine-response and common GWAS markers, but any other
  confirmation-required marker with a ClinGen gene-disease label still headlines
  that disease. Author `clinical_semantics.condition_label` for disease-variant
  markers and drop the fallback when coverage allows.
- **Catalog associations are ordered alphabetically, then capped.** The first
  30 shown in Markdown are not the most relevant. Rank by notable-marker link,
  clinical source, then evidence before capping.
- **Raw ClinVar labels leak through** (`not specified`, `Inborn genetic
  diseases`, `Condition name not supplied by the lab`). The personal report
  skips the last; consider normalizing the others in the engine.
- **Reference index mapping.** Enrichment sources store the title in the
  organization field and a pipeline string in the evidence role; the exports
  now hide those, but the registry should map them correctly.
- **Intermittent `get_offline_update_status` hang on real data.** Twice it
  did not return within 240 to 900 s against the real `App/Data`, then returned
  in 4 s and passed the audit on a later run. Its 8 s and 4 s `tokio` timeouts
  cannot fire across a blocking SQLite call; run the blocking work in
  `spawn_blocking` and bound it, then add a regression test.
- **Remote builder housekeeping.** Old artifacts (for example a September
  AppImage and installers at version 0.2.0) sit in the builder's
  `src-tauri/target` and are re-collected as if current; `collect` should list
  only files newer than the build. A macOS lane run with the new sync has not
  been verified.
- **Severity wording on weak GWAS markers.** A Tier B psychiatric GWAS variant
  can surface as `high_risk` from a homozygous effect count. Cap severity by
  evidence tier and effect size.
- Add golden-snapshot fixtures (synthetic only) for the three export audiences
  once the layouts settle, and a rendered-PDF visual check in CI.

## Report overhaul (user feedback 2026-09-26)

Shipped: disease links (strand verification, ClinVar consensus gating,
grouped results); copy cleanup in report and AI/clinician exports; themed
report controls (root cause: Tauri CSP nonce blocked Svelte runtime style
injection, now emitted as CSS files in production builds); small coverage
note; "Lifestyle-linked" plus add-context prompts; clickable overview tiles;
Male / Female / Unknown sex with a user-supplied anatomy prompt. Remaining:

- Dependencies: once 24 h have passed (after 2026-09-27T23:00Z), bump Tauri
  plugins (opener 2.6.0, process 2.4.0, updater 2.13.0) together on npm and
  Cargo, and drop the `@tauri-apps/*@2.12.0` age exclusions.

## Follow-ups from the premium-discovery work (2026-12-04)

- Measure real-world sensitivity: the spike-in test proves the matching, not the share of true diagnoses a
  consumer or exome VCF yields. Needs consented real exome/genome files with known diagnoses.
- Live gnomAD check for exact variants on the builder (ignored network test, for example CFTR F508del); the GraphQL
  source mode was not verified with the `chrom:pos:ref:alt` placeholder the prefetch passes as the rsID.
- A command and screen to add a structural-variant VCF to an existing profile (today deletions and duplications are
  read from the same file as the small variants).
- CRAM support (needs a reference genome and a decoder dependency); inversions and translocations.
- Per-sample "what changed" history beyond the latest comparison, and a notification when a refresh changes a finding.
- Windows Authenticode signing. macOS builds are Developer ID signed and notarized when the Apple secrets
  are set, and updater artifacts carry minisign signatures that `verify-release.yml` checks.
- Release verification gaps: the NSIS installer upgrade path is not exercised (its uninstall hook can show a
  dialog), only the arm64 slice of the macOS binary is launched, and the Windows ARM and Linux ARM
  platforms are not built.
- In-app (desktop) walk-through of the gene screen, "What changed" panel and counselor handoff; only unit tests and
  type checks ran.

## gnomAD local-versus-remote source

- Keep the current remote indexed-VCF query path as the default until a local
  service is sized and tested.
- Prototype an explicit source mode: remote gnomAD versus a user-configured,
  authenticated local/server endpoint. Keep release/build selection and source
  provenance visible in results.
- Before adopting local hosting, benchmark import/query latency, concurrent
  access, storage, indexing, backup/upgrade, and operational/security costs.
  gnomAD reports roughly 1.4 TB for v4 exomes plus genomes short-variant VCFs;
  confirm current release artifacts and requirements before sizing. See the
  [gnomAD toolbox note](https://gnomad.broadinstitute.org/news/2025-01-gnomad-toolbox/).
- Compare privacy properties: remote range queries disclose requested genomic
  regions to the remote host; a private local endpoint avoids that lookup but
  introduces server exposure, access control, and maintenance responsibilities.

## Full ClinVar RCV XML evaluation

- The condition-specific `submission_summary.txt.gz` is the first local source
  for condition-level discovery. Keep full RCV XML optional until a benchmark
  shows material additional value beyond per-submission classifications.
- Benchmark full RCV import time, expanded storage, query latency, and useful
  added fields (including phenotype/observation detail) against the submission
  summary. Use only synthetic fixtures for routine CI; any private-genome
  comparison stays on-device and reports aggregate counts only.
- Revisit the decision if users/professionals need per-condition RCV assertions
  or richer observation provenance not retained by the tab-delimited source.

## GWAS detail in the existing all-call Discovery view

- The in-app Discovery view already joins all imported sample rsIDs against the
  local GWAS, ClinVar, and PharmGKB/ClinPGx reference indexes. GWAS results are
  research context and are separate from the curated clinical report.
- Shipped: the importer counts all Catalog rows but retains up to 24 strongest
  per-rsID study records with available publication, sample, effect, reported
  allele, mapped-trait, and source-link metadata. Report cards and Discovery
  expose the details. Re-sync an existing catalog to rebuild its local index.
- Do not turn association counts into a personal risk score. Preserve the
  study/source link and distinguish Catalog inclusion from genome-wide
  significance. Benchmark extra storage, query time, and report usefulness
  before importing full summary-statistics datasets.
- Rework full Catalog import as bounded-memory/SQLite-streaming aggregation.
  A full local re-index exceeded available process memory in the November 2026
  audit before it committed; the existing installed index remained intact.
- Use profile-to-Catalog overlap to prioritize evidence review only. Presence
  of a typed rsID is not evidence that the person carries the reported risk
  allele; do not promote sample-specific matches into shared curated packs
  without independent population-level evidence and verified allele/build
  alignment.
- Explore opt-in polygenic discovery using compatible full GWAS summary
  statistics, not Catalog lead hits alone. Require exact build/variant/allele
  alignment, study and ancestry provenance, a defined and independently
  validated model, calibration and portability review, and explicit limits on
  phenotype/age/population applicability before exposing any score. Keep
  psychiatric conditions research-only unless clinical utility is established;
  never infer diagnosis, behavior, or treatment from a PRS. Prototype and
  validate with synthetic fixtures and aggregate-only private-genome checks.
- Add a distinct condition-model layer for genuine multi-locus and cross-domain
  evidence. Initial app support is now implemented for exact APOE
  ε2/ε3/ε4 diplotypes and the F5 Leiden + F2 G20210A double-heterozygous VTE
  pattern. It requires every member call to be callable, allele-aligned, and
  strand-verified; the exact genotype is shown separately from the primary
  study's population estimate, comparison group, and confidence interval.
  `condition_integrations.marker_ids` still groups findings for
  coverage/navigation; `cross_condition_links` are sourced context routes.
  Research-context links describe population correlations only and are included
  only when the user explicitly asks for general information, and never assert
  an individual's comorbidity or transfer risk. `prs_registry.json` remains
  metadata only; GWAS Catalog overlap remains research discovery without
  effect-allele alignment. Do not create an interaction by combining pathway
  labels or counting matched markers.
  - Model types must be explicit: exact genotype/haplotype, compound genotype,
    replicated gene-gene or gene-exposure interaction, or weighted PRS. Store
    the required alleles/dosage/phase, formula or interaction term, outcome and
    phenotype definition, population, source-build/strand evidence, effect and
    uncertainty, validation cohorts, applicability, and clinical follow-up.
    Fail closed for missing inputs; never treat missing variants as reference.
  - Remaining source-review candidates: F5/F2 plus explicitly user-reported
    estrogen/pregnancy context (the current model does not infer exposures);
    HFE C282Y/H63D with phase and iron-study context; and APOL1 G1/G2 two-risk
    genotypes with exact haplotype/callability and ancestry limits. These need
    their own source, population, and product-specific validation before they
    can produce a result.
  - For broad disease discovery, use complete compatible PGS Catalog scoring
    files and validated reference/calibration models, not lead-locus overlap.
    Prefer conditions where the score adds demonstrated utility over clinical
    factors; do not surface a percentile or absolute risk without matching
    validation, ancestry, assay coverage, and required clinical inputs.
  - Keep shared loci and cross-condition genetic correlation as linked
    population research. A blood, brain, or hormone pathway annotation is not
    an additional personal risk contribution unless a validated model tested
    that combination.
- Add structured sex-stratified study metadata to the existing GWAS path when
  source records explicitly provide it: cohort stratum, sample counts, effect
  estimate, phenotype definition, ancestry, build, and allele provenance. Keep
  male, female, combined, and unknown strata distinct; do not infer a study's
  stratum from its title or use combined-sex associations as sex-specific
  evidence. Treat comparisons as research context until independently
  replicated and clinically validated.
- Replace the loose `sex_scope` string convention with validated applicability
  contexts for chromosome dosage, relevant organs/tissues, hormone exposure,
  reproductive life stage, and pregnancy/lactation. Keep chromosome-pattern
  output as presentation-only; unknown or absent context must not be treated as
  either exclusion or evidence that an organ/status is present. Only suppress
  or elevate a finding after explicit context selection and a reviewed rule.
- Do not treat any variant in a ClinGen-valid gene as a disease finding;
  require the variant mechanism and inheritance evidence for that relationship.
  Keep PGx calls limited to interpretable gene/allele models.

## Autonomic/POTS evidence

- Reassess only when replicated, clinically curated evidence supports a useful
  consumer-array model. Until then, keep POTS/dysautonomia in explicit clinical
  symptom-context routing; do not add candidate-gene scores or genotype-based
  diet, supplement, or medication advice.

## Pharmacogenomic gene-drug coverage

- Keep DNA-derived medication guidance focused on curated gene-drug pairs with
  current CPIC, DPWG, FDA-label, or equivalent clinical evidence. For each pair,
  show the exact matched marker basis, evidence strength, assay coverage gaps,
  phenotype/diplotype requirements, and medicine-specific limits. Never infer
  dose, medication choice, toxicity, or a named side effect from a single raw
  SNP.
- Antidepressant PGx currently shows CYP2C19 components relevant to selected
  SSRI guidance and two CYP2B6 *6-associated components. CYP2B6 *6 requires
  phase; the consumer array does not assign either clinical phenotype. Future
  expansion should prioritize sourced allele definitions and assay coverage,
  not candidate-gene mood-response claims.
- Keep emerging medication-response genetics such as GLP-1 treatment GWAS in a
  separate exploratory tier until prospectively validated and shown to improve
  clinical decisions. Do not call a common variant "resistance."

## Drug-drug interactions

- This is outside the DNA report's core scope. Do not infer current drug
  combinations from DNA. If a separate, opt-in medication-list feature is later
  requested, base it on exact active ingredients, route, dose, and timing plus
  authoritative versioned interaction sources; show provenance, update date,
  seriousness, and uncertainty. Do not recommend starting, stopping, or changing
  medicine, and prototype only with synthetic medication lists.

## Two-profile health comparison (couple / family) — proposed

- Goal: let a user open two local profiles side by side and see (a) shared
  carrier-status overlap for recessive conditions where both profiles carry
  one copy of a Pathogenic/Likely pathogenic variant in the same ClinGen
  Definitive/Strong/Moderate gene, (b) relatedness/shared-segment context
  (genome-wide identity-by-state summary, not a paternity or kinship verdict),
  and (c) pharmacogenomic and trait differences worth discussing separately.
- Reuse the Discovery rules: known source build and allele orientation,
  non-conflicting variant-wide ClinVar summary, benign-consensus variants
  dropped, somatic/oncogenic records excluded. Serialize copy counts only,
  never bases, in any export, MCP result, or AI handoff.
- Required limits, shown in the UI and exports: a consumer array covers a
  small fraction of known carrier variants, so "no overlap found" never means
  "not at risk" and never means "compatible". Do not output offspring risk
  percentages, do not infer phase, penetrance, anatomy, fertility,
  pregnancy, or hormone status, and route reproductive planning to clinical
  carrier screening and genetic counseling.
- Treat "compatibility" only as a user-friendly entry point to a consented
  health comparison, never as a relationship score. Do not infer that one
  person's DNA offsets, worsens, or protects the other person's disease or
  mood risk. Keep shared traits, carrier overlap, and individual clinical
  findings separate; only explain established inheritance models with clinical
  confirmation and genetic-counseling context.
- Explore pregnancy-response context as a separate maternal/fetal question:
  capture prior pregnancy symptoms/outcomes, conditions, medications, labs,
  and care history; distinguish the pregnant person's genotype from the fetal
  genotype and inherited contributions from both parents. Investigate nausea /
  hyperemesis, gestational diabetes, hypertensive disorders, and perinatal mood
  only where robust, phenotype-specific evidence and validated models exist.
  Keep GDF15/GFRAL and other emerging loci research-only until array coverage,
  allele alignment, ancestry portability, and clinical utility are established.
  Never infer pregnancy, predict an individual's reaction, or recommend
  treatment from either partner's common-SNP matches.
- Consent: both profiles are local, but treat the comparison as sensitive.
  Require an explicit acknowledgement that both people agreed, label the
  report with both profile names, and keep it out of AI chat context unless
  the user selects it.
- Prototype with synthetic profile pairs only; any private-genome check
  reports aggregate counts and stays on-device.

## Upgrade backlog from the 2026-11-07 review (items marked "inferred" were
not verified in the running UI)

AI chat
- "Bring your own AI": a `custom` provider for any OpenAI-compatible
  `/v1/chat/completions` SSE endpoint (OpenRouter, LM Studio, vLLM, llama.cpp,
  Together, Groq, OpenAI API keys). Add a Rust streaming command beside
  `stream_ollama_chat`, a settings card beside `ChatGptConnectionCard.svelte`
  (base URL, model, key), keep the key in the OS credential manager only, reuse
  `validate_service_url`, and disclose the exact origin unless the host is
  loopback. Anthropic Messages as a second adapter later. Wire the secondary
  model review path to the provider.
- Persist the provider per chat session, as context mode already is, so a
  reopened session cannot silently route DNA to a different host.
- Per-provider context budgets for `consultationContextPack` (user-supplied
  context-window size for `custom`). Document that embeddings stay on Ollama.

MCP server
- Constant-time token compare; prefer an env var over `--mcp-auth-token` (it
  shows in process listings); document that most clients do not send
  `params._meta`.
- A no-genotype mode (counts and metadata only), result caps, and a tool-name
  audit log that never records values.
- Add `resources/list` (evidence policy, prohibited claims) and `prompts/list`
  (consult-with-evidence-tiers), and `readOnlyHint`/`destructiveHint`
  annotations. Verify `notifications/initialized` gets no reply.
- Stop accepting `ollama_token` as a call argument (use the keyring) and limit
  `scan_ollama_models` to the configured endpoint.
- Generate the README tool table from `tools/list` in `audit:mcp`; state that
  "read-only" tools still return genotype values.

UX and research
- First-run checklist card (liftover chain, catalogs, import, optional AI) and
  a "Connected services" status strip (Ollama, ChatGPT, Qdrant) — inferred.
- Command palette / keyboard tab switching — inferred; check responsive
  overflow of research and agent panels with `audit:tauri-ui` at 640px.
- Per-job research report export with provenance and source build; "what
  changed since last sync" in the evidence library; inline `explain_vector_match`
  in the vector atlas; saved Discovery queries and watchlists (counts only, no
  GWAS-count risk scores); show the gnomAD remote-query disclosure in setup.


## Downloader overhaul follow-ups (2026-12-18)

Landed on `integrate/downloader-overhaul`: fast local inventory and registry-only status check, resumable retrying transfer engine, parallel host-capped scheduler with per-asset `offline:asset_state` events, storage report and cleanup, update modes (Manual default), one catalog model.

- Run the real nine-catalog flow once on a live connection (up to three overlapping downloads, cancel within about a second, retry and resume, disk-full preflight); the builder lane only covers compile, clippy and unit tests. The Windows lane cross-compiles; the downloader tests have not run on a native Windows host yet (CI does).
- Measure status-check and inventory timings on Windows (the original report); the Linux numbers were 20+ s mostly from dbSNP table counts, now removed.
- The storage report's `on_disk_bytes` is the downloaded file only, so the per-database "index" footprint in Settings stays hidden. Report per-database index size if wanted.
- The 15 s connect timeout in the status probe may be tight for EBI (TLS handshakes of 10 to 20 s were seen); raise it if checks to EBI fail.
- `offlineUpdates.ts` has a stale comment saying the backend clears update flags first; it no longer does.
- Optional: show the required versus optional flag in catalog rows, and per-source Check buttons.

## Report tab mount time (measured 2026-12-23, round 12; returning to the Report fixed the same day by keeping it mounted, first open still builds everything)

Switching back to the Report tab from another tab showed no content for roughly 5 to 13 seconds on the Linux audit app (machine was loaded by other builds, so treat the absolute numbers as an upper bound). The same app switches between the lighter tabs (More, Explore) in about 0.2 seconds. The Report is unmounted on every tab switch (`{#if activeTab === "report"}` in `src/routes/+page.svelte`) and remounts every marker card in each expanded chapter (about 825 tab stops on a full report).

- Re-measure on an idle machine with `scratchpad`-style timing (click tab, poll for the heading text) before changing anything.
- Candidates, cheapest first: keep the Report mounted but hidden (`hidden`/`inert`) while another tab is open; `content-visibility: auto` with `contain-intrinsic-size` on `.section-card` and `.marker-card`; mount expanded chapter bodies in slices (idle callback) with a visible "Opening your report" state; show the tab as active immediately with a calm placeholder. Printing and find-in-page must keep working (print expands every chapter today).
- Do not change what the report contains or its order.

- Fixed 2026-12-23: `div.report-keepalive` keeps the Report mounted but hidden after the first visit (AGENTS.md "Tab switching"). Still open: the FIRST open of a full report (or a profile switch while on the Report) builds every expanded chapter in one go; consider `content-visibility: auto` on `.section-card` and mounting expanded chapter bodies in idle-time slices.
- Fixed 2026-12-24 (round 14): Report first screen composition (see AGENTS.md "First screen composition"). Still open: the quick cards (foods, go easy on, medicine) are top-aligned with uneven heights on a wide screen (a two-column masonry would balance them); the sidebar "Reference data" card is tall for what it says; friendly profile names are drawn in the header and sidebar only (Ask AI, Plan and exports still use the stored name); a rename control would let a person choose the name instead of the file-name rule.
- Fixed 2026-12-24 (round 13): first open of a full report. Measured with timing marks (kaiden-sized report, idle machine): plan derivation 1.3 s, ranked summary 0.55 s, chapter counts 0.4 s, then rendering about 1.3 s, 3.9 s in all. Report held as `$state.raw` (about -1.5 s) and closed chapter bodies are built on first open (`ReportChapter.svelte`). Still open, cheapest first: `buildCatalogAssociationSummaries` still costs about 0.3 s and is needed up front only for the "Databases" count (compute the count lazily or off the critical path); the ranked summary (about 0.26 s) and the pack-rule loop in `deriveActionablePlan` (about 0.16 s); memoise `deriveActionablePlan` per report so the Plan tab and the exports stop deriving it again (callers must not mutate the result, like `summaryForReport`); the 5 to 7 seconds before the report arrives on a profile switch is the backend load, not the screen.
