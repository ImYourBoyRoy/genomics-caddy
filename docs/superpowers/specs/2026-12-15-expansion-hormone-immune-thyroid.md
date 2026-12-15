# Expansion dossier: hormone, thyroid, immune and haematology packs (2026-12-15)

Status: research dossier. **No pack, source, script or registry file was edited.** Everything below is a proposal for an integrator. Effect sizes are Catalog-derived and `unverified` (the primary papers were not read). All proposed rows keep `evidence_tier: "B_replicated_common_marker"`; any tier change needs user approval.

Domain: `hormones_reproductive`, `thyroid_autoimmune`, `immune_autoimmune_general`, `connective_tissue`, `hematology`, `blood_groups_transfusion`, `longevity_aging_resilience`, `core`.


## 1. Summary

| Measure | Count |
|---|---|
| GWAS Catalog associations screened (bulk file, release 2026-12-08) | 1,213,683 |
| Genome-wide significant (p <= 5e-8), single-SNP, domain-trait match | 270,079 |
| (rsID, trait) combinations with >= 2 PMIDs | 11,902 (8,247 rsIDs; 8,135 in no pack) |
| Of those on a GSA revision by probe name | 2,682 combinations (2,336 sign-concordant; 147 palindromic; 12 without a unique probe pair) |
| Combinations with >= 2 crude ancestry families | 1,068 (909 not in a pack) |
| Hand-shortlisted loci, then fully gate-checked with the V2 API, Ensembl and the manifest index | 38 (plus the same-locus and no-array rejections listed in 3.3) |
| **PROMOTE** | **18** |
| **RESEARCH-ONLY** | **58** (20 fully computed + 38 screened out earlier, see 3.2) |
| **REJECT** | **22** rsIDs listed in 3.3 (same-locus, already in a pack, or no GSA revision), plus 147 palindromic combinations excluded at screening |
| Existing rows with a gate failure (proposals only, Part 6) | 3 gate-1, 43 gate-3, plus strand-basis and thin-evidence flags |

### Top-line (PROMOTE)

| rsID | gene (Catalog) | trait | pack | effect allele | arrays carrying it | qualifying pair |
|---|---|---|---|---|---|---|
| rs3820282 | WNT4 | uterine fibroids (leiomyoma) | hormones_reproductive | T | GSAv1, GSAv2, GSAv3 | Pujol 2025 (EUR) + Sakaue 2021 (JPN) |
| rs10453225 | LINC01505 | age at first period (menarche) | hormones_reproductive | G | GSAv1, GSAv2, GSAv3 | Horikoshi 2018 (JPN) + Perry 2014 (EUR) |
| rs1400974 | PLCL1, RNU7-147P | age at first period (menarche) | hormones_reproductive | A | GSAv1, GSAv2, GSAv3 | Horikoshi 2018 (JPN) + Perry 2014 (EUR) |
| rs7759938 | LIN28B-AS1 | age at first period (menarche) | hormones_reproductive | C | GSAv1, GSAv2, GSAv3, OE24 | Horikoshi 2018 (JPN) + Perry 2014 (EUR) |
| rs2277339 | HSD17B6, PRIM1 | age at natural menopause | hormones_reproductive | T | GSAv1, GSAv2, GSAv3, OE24 | Huang 2022 (CHN) + Ruth 2021 (EUR) |
| rs3764147 | LACC1 | Crohn disease | immune_autoimmune_general | G | GSAv1, GSAv2, GSAv3, OE24 | Kim 2023 (KOR) + Jostins 2012 (EUR) |
| rs56167332 | IL12B-AS1 | Crohn disease | immune_autoimmune_general | A | GSAv2, GSAv3 | Kim 2023 (KOR) + Liu 2015 (EUR) |
| rs7731626 | ANKRD55 | rheumatoid arthritis (mainly seropositive) | immune_autoimmune_general | G | GSAv1, GSAv2, GSAv3 | Verma 2024 (EUR) + Ishigaki 2022 (EAS) |
| rs2431697 | MIR3142HG | systemic lupus erythematosus | immune_autoimmune_general | T | GSAv1, GSAv2, GSAv3, OE24 | Yin 2020 (EAS) + Bentham 2015 (EUR) |
| rs7097397 | WDFY4 | systemic lupus erythematosus | immune_autoimmune_general | G | GSAv1, GSAv2, GSAv3 | Zhu 2026 (EUR) + Yin 2020 (EAS) |
| rs7705526 | TERT | leukocyte telomere length | longevity_aging_resilience | A | GSAv1, GSAv2, GSAv3 | Wen 2025 (HISP) + Dorajoo 2019 (CHN) |
| rs13059321 | RPS17P9, TRH | blood thyroxine (T4) level | thyroid_autoimmune | A | GSAv1, GSAv2, GSAv3, OE24 | Liu 2026 (CHN) + Jacobs 2024 (SAS) |
| rs3184504 | ATXN2, SH2B3 | hypothyroidism (pleiotropic autoimmune locus) | thyroid_autoimmune | T | GSAv1, GSAv2, GSAv3, OE24 | Verma 2024 (HISP) + Figueredo 2024 (EUR) |
| rs10748781 | LINC01475 | blood TSH (thyroid-stimulating hormone) level | thyroid_autoimmune | C | GSAv1, GSAv2, GSAv3 | Liu 2026 (CHN) + Rand 2025 (EUR) |
| rs10799824 | MICOS10 | blood TSH (thyroid-stimulating hormone) level | thyroid_autoimmune | G | GSAv1, GSAv2, GSAv3, OE24 | Jacobs 2024 (SAS) + Porcu 2013 (EUR) |
| rs13015993 | TESHL | blood TSH (thyroid-stimulating hormone) level | thyroid_autoimmune | A | GSAv1, GSAv2, GSAv3, OE24 | Jacobs 2024 (SAS) + Porcu 2013 (EUR) |
| rs3813582 | LINC01229, MAFTRR | blood TSH (thyroid-stimulating hormone) level | thyroid_autoimmune | T | GSAv1, GSAv2, GSAv3 | Jee 2025 (KOR) + Porcu 2013 (EUR) |
| rs7955258 | B4GALNT3 | blood TSH (thyroid-stimulating hormone) level | thyroid_autoimmune | G | GSAv1, GSAv2, GSAv3, OE24 | Jacobs 2024 (SAS) + Rand 2025 (EUR) |

Read this before promoting:

* Independence is the weakest gate. The Catalog `cohort` field is blank for most studies, so cohort assignment relies on the V2 `discovery_ancestry` field, the cohort list where present, the sample text and author knowledge (details in Part 2). Every PROMOTE pairs a European-ancestry record with a single-ancestry non-European record from a different publication and disjoint listed cohorts, or two single-ancestry non-European records. Pairs that are only European-versus-European, or two ancestries inside one publication, were held at RESEARCH-ONLY (decision D1).
* Most proposed rows are continuous traits (menarche, menopause timing, TSH, thyroxine, telomere length) or disease-association loci with small per-allele effects. Per the severity rule they carry `effect_direction: "trait"` or `risk` with the effect in `effect_evidence`, never a tier-driven severity.
* No row is a diagnosis, a hormone or medication directive, or a polygenic score. Menarche, menopause and fibroid rows never infer anatomy, sex or hormone state.
* The `gene` field is the Catalog mapped gene. AGENTS.md requires checking labels against dbSNP/Ensembl; this was **not** done for gene labels (only alleles and positions). Several labels are non-coding or pseudogene names (for example `RPS17P9, TRH`); the integrator must verify and shorten them before applying.

## 2. Method and provenance

1. **Screening.** The Catalog `associations_ontology-annotated-full` file (release 2026-12-08, 73,553,699 bytes, sha256 `9b05ae5a97e4a6346ef7252a8822142d9fbb850fa45d9749a0977c9b948bc4ba`) was streamed once, restricted to p <= 5e-8, single-SNP records and domain traits (reproductive hormone and timing traits, thyroid and autoimmune diseases and biomarkers, blood-count and iron traits, telomere length and longevity). It was downloaded into the git-ignored `research/artifacts/exp-hormone-2026-12-15/gwas-bulk/`.
2. **Gate-check data.** For each shortlisted rsID: GWAS Catalog REST V2 `associations?rs_id=...&efo_trait=...&size=100` (effect allele, beta or OR, CI, PMID, accession); V2 `studies/{GCST}` (discovery ancestry, cohort, sample size); Ensembl REST `variation/homo_sapiens/{rsID}?pops=1` (GRCh38 position, forward alleles, gnomAD genomes allele frequencies). The common allele set is every single-base allele with `gnomADg:ALL` frequency >= 0.001 (1000 Genomes ALL as fallback); `allele_string` alone includes rare alleles and was not used.
3. **Direction (gate 4).** Computed from the V2 `beta` text ("increase"/"decrease") or `or_per_copy_num` of the record's `snp_effect_allele`, mapped to the forward strand by complement where the record names the opposite-strand letter. The curated effect allele is the allele that raises the trait or the disease odds. The reported "risk allele" text was not used. Any discordant record in the screened trait set blocks promotion (none of the 18 had one).
4. **Eligibility of a record (gate 1).** A concordant record counts only if its V2 study has exactly one discovery ancestry group, it is not MTAG-boosted, it did not use a different trait that merely matched the EFO term, and its size is at least 1,000 cases (case-control) or 5,000 individuals. Multi-ancestry meta-analyses (for example Kim 2014 Korean+European, Okada 2013, Fujimoto 2026, White 2026, Verma 2024 multi-ancestry accessions) are excluded from ancestry-specific evidence.
5. **Independence (gate 1).** Two eligible records qualify as independent if they are from different publications, share no listed cohort, and are either of different ancestry groups or, within one ancestry, both list explicit disjoint cohorts. **At least one of the pair must be non-European**; European-versus-European pairs (for example a classical consortium versus UK Biobank versus FinnGen) are not treated as independent here because overlap among European biobank and consortium samples cannot be resolved from Catalog metadata (decision D1). UK Biobank-derived records count as one family; the Million Veteran Program, BioBank Japan, KoGES/KCPS, Genes & Health and similar are each one family. Where the Catalog `cohort` field is blank the ancestry itself is the family key. This is a heuristic and is disclosed per row; an integrator who finds shared samples must demote the row.
6. **Palindromic (gate 2).** From the Ensembl common allele set (A/T or C/G). No PROMOTE or research-only candidate listed in 3.1 or 3.2 is palindromic.
7. **Array coverage (gate 3).** The vendor manifests already registered (S-ILLUMINA-GSA-V1/V2/V3, S-ILLUMINA-OMNIEXPRESS24-V13; retrievals R148, R149, R143, R147) were indexed into `manifest_index.sqlite` (sha256 `10300cb9491df7a59c35003b03180fefb8b332facf70cb9d277cbf3c25011ac3`). A marker is counted if a probe has the same name (N), a variant-name suffix containing the rsID (V), or the same GRCh37 position and compatible alleles (P). This is **base-array** membership. Vendor-chip content (23andMe, AncestryDNA, MyHeritage, etc.) is not proven by it, and the proposed rows must not claim it. Gate 3 required at least one GSA revision; the revisions carrying each marker are in the tables.
8. **Phenotype and population (gate 6).** The trait, sex or population scope and disease subtype appear in each proposed row. Evidence is from the populations named in each `effect_evidence` item and is not claimed for other ancestries.
9. **Not done.** Primary papers were not read (all `effect_evidence` is `verification_status: "unverified"`); per-ancestry allele-frequency differences were not examined beyond the Ensembl gnomAD ALL figure; linkage disequilibrium with existing pack rows was not computed (rejections for same-locus redundancy are by gene and proximity only); Europe PMC full-text retrieval was started and abandoned because of slow responses.

## 3. Candidate table (part a)

### 3.1 PROMOTE

| rsID | gene (Catalog) | trait | studies (eligible, concordant; bold = qualifying pair) | independence | palindromic | array coverage (base-array manifest) | allele set / build | gates | verdict |
|---|---|---|---|---|---|---|---|---|---|
| rs3820282 | WNT4 | uterine fibroids (leiomyoma) (effect allele T; risk) | **Pujol 2025 PMID 40069456 (GCST90454204); EUR; 51,378 European ancestry cases, 243,913 European; cohorts EB,FINNGEN; OR 1.15 (1.12-1.18)**<br>**Sakaue 2021 PMID 34594039 (GCST90018714); JPN; 14,475 East Asian ancestry cases, 65,733 East As; cohorts BBJ; beta +0.170805 (0.14-0.2) [unit]**<br>Sliz 2023 PMID 36726022 (GCST90239856); EUR; 38,466 European ancestry cases, 329,437 European; cohorts FINNGEN,WGHS,NFBC,QIMR (+1 more); OR 1.16 (1.13-1.18)<br>Ishigaki 2020 PMID 32514122 (GCST90013720); JPN; 5,954 Japanese ancestry cases, 95,010 Japanese a; cohorts BBJ; OR 1.18 (1.13-1.23) | bold pair: Pujol 2025 (EUR) + Sakaue 2021 (JPN): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 1:22141722, gnomADg:ALL: C 0.859, T 0.141) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs10453225 | LINC01505 | age at first period (menarche) (effect allele G; trait) | **Horikoshi 2018 PMID 29773799 (GCST005867); JPN; 67,029 Japanese ancestry women; cohorts cohort not listed; beta +0.058 (0.04-0.076) [year]**<br>**Perry 2014 PMID 25231870 (GCST002541); EUR; Up to 182,413 European ancestry females; cohorts cohort not listed; beta +0.09 (0.08-0.1) [unit]** | bold pair: Horikoshi 2018 (JPN) + Perry 2014 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | G/T (fwd, GRCh38 9:106157939, gnomADg:ALL: G 0.639, T 0.361) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs1400974 | PLCL1, RNU7-147P | age at first period (menarche) (effect allele A; trait) | **Horikoshi 2018 PMID 29773799 (GCST005867); JPN; 67,029 Japanese ancestry women; cohorts cohort not listed; beta +0.053 (0.035-0.071) [year]**<br>**Perry 2014 PMID 25231870 (GCST002541); EUR; Up to 182,413 European ancestry females; cohorts cohort not listed; beta +0.05 (0.04-0.06) [unit]** | bold pair: Horikoshi 2018 (JPN) + Perry 2014 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | A/G (fwd, GRCh38 2:198773966, gnomADg:ALL: A 0.653, G 0.346) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs7759938 | LIN28B-AS1 | age at first period (menarche) (effect allele C; trait) | **Horikoshi 2018 PMID 29773799 (GCST005867); JPN; 67,029 Japanese ancestry women; cohorts cohort not listed; beta +0.079 (0.059-0.099) [year]**<br>**Perry 2014 PMID 25231870 (GCST002541); EUR; Up to 182,413 European ancestry females; cohorts cohort not listed; beta +0.12 (0.11-0.13) [unit]**<br>Elks 2010 PMID 21102462 (GCST000880); EUR; 86,142 European ancestry female individuals, 557; cohorts cohort not listed; beta +6.4 (5.62-7.18) [week]<br>Perry 2009 PMID 19448620 (GCST000404); EUR; 17,510 European ancestry female individuals; cohorts cohort not listed; beta +0.09 (0.05-0.13) [years] | bold pair: Horikoshi 2018 (JPN) + Perry 2014 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 6:104931079, gnomADg:ALL: C 0.380, T 0.621) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs2277339 | HSD17B6, PRIM1 | age at natural menopause (effect allele T; trait) | **Huang 2022 PMID 35413122 (GCST90129317); CHN; 10,041 Chinese ancestry females; cohorts SCHS; beta +0.313271 (0.19-0.44) [unit]**<br>**Ruth 2021 PMID 34349265 (GCST90320256); EUR; 201,323 European ancestry individuals; cohorts ALSPAC,ARIC,CHS,CILENTO (+28 more); beta +0.3544 (0.33-0.38) [unit]**<br>Horikoshi 2018 PMID 29773799 (GCST005863); JPN; 43,861 Japanese ancestry women; cohorts cohort not listed; beta +0.29 (0.23-0.35) [year]<br>Day 2015 PMID 26414677 (GCST005312); EUR; up to 69,626 European ancestry women; cohorts cohort not listed; beta +0.31 (0.25-0.37) [years]<br>Stolk 2012 PMID 22267201 (GCST001381); EUR; 38,968 European ancestry female individuals; cohorts cohort not listed; beta +0.38 (0.3-0.46) [years] | bold pair: Huang 2022 (CHN) + Ruth 2021 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | G/T (fwd, GRCh38 12:56752285, gnomADg:ALL: G 0.140, T 0.860) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs3764147 | LACC1 | Crohn disease (effect allele G; risk) | **Kim 2023 PMID 37523193 (GCST90319897); KOR; 2,523 Korean ancestry cases, 76,598 Korean ances; cohorts KOGES; OR 1.25 (1.16-1.34)**<br>**Jostins 2012 PMID 23128233 (GCST001729); EUR; Up to 12,924 European ancestry cases, up to 21,4; cohorts cohort not listed; OR 1.16 (1.11-1.20)**<br>Barrett 2008 PMID 18587394 (GCST000207); EUR; 3,230 European ancestry cases, 4,829 European an; cohorts cohort not listed; OR 1.25<br>Franke 2010 PMID 21102463 (GCST000879); EUR; 6,333 European ancestry cases, 15,056 European a; cohorts cohort not listed; OR 1.17 (1.12-1.23) | bold pair: Kim 2023 (KOR) + Jostins 2012 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | A/G (fwd, GRCh38 13:43883789, gnomADg:ALL: A 0.731, G 0.269) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs56167332 | IL12B-AS1 | Crohn disease (effect allele A; risk) | **Kim 2023 PMID 37523193 (GCST90319897); KOR; 2,523 Korean ancestry cases, 76,598 Korean ances; cohorts KOGES; OR 1.30 (1.20-1.41)**<br>**Liu 2015 PMID 26192919 (GCST003044); EUR; 5,956 European ancestry cases, 14,927 European a; cohorts cohort not listed; OR 1.19 (1.16-1.21)**<br>Jung 2022 PMID 35512355 (GCST90103738); KOR; 1,621 Korean ancestry cases, 4,419 Korean ancest; cohorts cohort not listed; OR 1.32 | bold pair: Kim 2023 (KOR) + Liu 2015 (EUR): different publications, disjoint cohorts | no | on GSA v2(N), GSA v3(N); not on GSA v1, OE24 | A/C (fwd, GRCh38 5:159400761, gnomADg:ALL: A 0.290, C 0.710) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs7731626 | ANKRD55 | rheumatoid arthritis (mainly seropositive) (effect allele G; risk) | **Verma 2024 PMID 39024449 (GCST90476228); EUR; 13,760 European ancestry cases, 429,528 European; cohorts MVP; beta +0.09098 (0.066-0.116) [unit]**<br>**Ishigaki 2022 PMID 36333501 (GCST90132224); EAS; 11,025 East Asian ancestry cases, 162,608 East A; cohorts BBJ,IORRA; OR 1.26 (1.18-1.34)**<br>Ishigaki 2022 PMID 36333501 (GCST90132223); EUR; 22,350 European ancestry cases, 74,823 European ; cohorts EIRA,NARAC,NHS,VANDERBILT (+1 more); OR 1.20 (1.17-1.24)<br>Verma 2024 PMID 39024449 (GCST90476230); EUR; 10,479 European ancestry cases, 436,161 European; cohorts MVP; beta +0.113 (0.084-0.142) [unit]<br>Zeng 2023 PMID 37002690 (GCST90454274); EUR; 6,729 European ancestry cases, 370,142 European ; cohorts UKB; OR 1.11 | bold pair: Verma 2024 (EUR) + Ishigaki 2022 (EAS): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | A/G (fwd, GRCh38 5:56148856, gnomADg:ALL: A 0.299, G 0.701) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs2431697 | MIR3142HG | systemic lupus erythematosus (effect allele T; risk) | **Yin 2020 PMID 33272962 (GCST011956); EAS; 13,377 East Asian ancestry cases, 194,993 East A; cohorts cohort not listed; OR 1.24 (1.20-1.28)**<br>**Bentham 2015 PMID 26502338 (GCST003155); EUR; 5,201 European ancestry cases, 9,066 European an; cohorts cohort not listed; OR 1.26** | bold pair: Yin 2020 (EAS) + Bentham 2015 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 5:160452971, gnomADg:ALL: C 0.438, T 0.562) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs7097397 | WDFY4 | systemic lupus erythematosus (effect allele G; risk) | **Zhu 2026 PMID 42581184 (GCST90999828); EUR; 16,491 European ancestry cases, 1,202,106 Europe; cohorts UKB,FINNGEN,MVP; beta +0.1237 (0.091-0.156) [unit]**<br>**Yin 2020 PMID 33272962 (GCST011956); EAS; 13,377 East Asian ancestry cases, 194,993 East A; cohorts cohort not listed; OR 1.23 (1.19-1.28)**<br>Bentham 2015 PMID 26502338 (GCST003156); EUR; 5,201 European ancestry cases, 9,066 European an; cohorts cohort not listed; OR 1.20 | bold pair: Zhu 2026 (EUR) + Yin 2020 (EAS): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | A/G (fwd, GRCh38 10:48817351, gnomADg:ALL: A 0.320, G 0.680) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs7705526 | TERT | leukocyte telomere length (effect allele A; trait) | **Wen 2025 PMID 39948438 (GCST90558264); HISP; 9,598 Hispanic or Latin American individuals; cohorts MCPS; beta +0.067 (0.047-0.087) [unit]**<br>**Dorajoo 2019 PMID 31171785 (GCST008366); CHN; 16,759 Singaporean Han Chinese ancestry individu; cohorts cohort not listed; beta +0.107 [unit]**<br>Li 2020 PMID 32109421 (GCST009856); EUR; 78,592 European ancestry individuals; cohorts cohort not listed; beta +0.082 (0.07-0.094) [unit]<br>Allaire 2023 PMID 37216007 (GCST90278198); EUR; 62,271 European ancestry individuals; cohorts BIOVU; beta +0.0767 (0.064-0.089) [unit] | bold pair: Wen 2025 (HISP) + Dorajoo 2019 (CHN): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | A/C (fwd, GRCh38 5:1285859, gnomADg:ALL: A 0.292, C 0.708) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs13059321 | RPS17P9, TRH | blood thyroxine (T4) level (effect allele A; trait) | **Liu 2026 PMID 42509370 (GCST90837242); CHN; 72,569 Chinese ancestry individuals; cohorts cohort not listed; beta +0.0425 (0.027-0.058) [unit]**<br>**Jacobs 2024 PMID 39414775 (GCST90448630); SAS; 38,000 South Asian ancestry individuals; cohorts G&H; beta +0.057 (0.041-0.073) [unit]** | bold pair: Liu 2026 (CHN) + Jacobs 2024 (SAS): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | A/C (fwd, GRCh38 3:129987798, gnomADg:ALL: A 0.498, C 0.502) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs3184504 | ATXN2, SH2B3 | hypothyroidism (pleiotropic autoimmune locus) (effect allele T; context_dependent) | **Verma 2024 PMID 39024449 (GCST90475651); HISP; 5,823 Hispanic or Latin American cases, 52,964 H; cohorts MVP; beta +0.1519 (0.11-0.19) [unit]**<br>**Figueredo 2024 PMID 39067062 (GCST90319320); EUR; 58,783 European ancestry cases, 633,203 European; cohorts EB,FINNGEN,UKBB; OR 1.20 (1.18-1.22)**<br>Mathieu 2022 PMID 36093044 (GCST90204167); EUR; 51,194 European ancestry cases, 443,383 European; cohorts UKB,FINNGEN; beta +0.192156 (0.18-0.21) [unit]<br>Verma 2024 PMID 39024449 (GCST90475647); EUR; 62,814 European ancestry cases, 378,321 European; cohorts MVP; beta +0.131 (0.12-0.14) [unit]<br>Verma 2024 PMID 39024449 (GCST90475653); EUR; 60,573 European ancestry cases, 380,701 European; cohorts MVP; beta +0.1325 (0.12-0.14) [unit]<br>(+4 more eligible) | bold pair: Verma 2024 (HISP) + Figueredo 2024 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 12:111446804, gnomADg:ALL: C 0.676, T 0.324) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs10748781 | LINC01475 | blood TSH (thyroid-stimulating hormone) level (effect allele C; trait) | **Liu 2026 PMID 42509370 (GCST90837315); CHN; 73,346 Chinese ancestry individuals; cohorts cohort not listed; beta +0.0443 (0.027-0.062) [unit]**<br>**Rand 2025 PMID 41238958 (GCST90572789); EUR; 482,873 European ancestry individuals; cohorts CHB,DBDS,UKB,HUNT (+2 more); beta +0.059 (0.055-0.063) [unit]**<br>Williams 2023 PMID 37872160 (GCST90296333); EUR; 247,107 European ancestry individuals; cohorts UKB,EXCEED; beta +0.0524 (0.047-0.058) [unit]<br>Jee 2025 PMID 40436827 (GCST90662868); KOR; 153,950 Korean ancestry individuals; cohorts KCPS; beta +0.0672859 (0.059-0.076) [unit]<br>Figueredo 2024 PMID 39067062 (GCST90319321); EUR; 164,818 European ancestry individuals; cohorts EB,HUNT,MGI,THYROIDOMICS; beta +0.05 (0.042-0.058) [unit]<br>(+1 more eligible) | bold pair: Liu 2026 (CHN) + Rand 2025 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | A/C (fwd, GRCh38 10:99523573, gnomADg:ALL: A 0.672, C 0.328) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs10799824 | MICOS10 | blood TSH (thyroid-stimulating hormone) level (effect allele G; trait) | **Jacobs 2024 PMID 39414775 (GCST90448634); SAS; 38,000 South Asian ancestry individuals; cohorts G&H; beta +0.134 (0.11-0.16) [unit]**<br>**Porcu 2013 PMID 23408906 (GCST001856); EUR; up to 14,459 European ancestry females, up to 10; cohorts cohort not listed; beta +0.099 (0.066-0.132) [unit]**<br>Williams 2023 PMID 37872160 (GCST90296333); EUR; 247,107 European ancestry individuals; cohorts UKB,EXCEED; beta +0.1235 (0.12-0.13) [unit]<br>Jee 2025 PMID 40436827 (GCST90662868); KOR; 153,950 Korean ancestry individuals; cohorts KCPS; beta +0.137494 (0.13-0.15) [unit] | bold pair: Jacobs 2024 (SAS) + Porcu 2013 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | A/G (fwd, GRCh38 1:19514680, gnomADg:ALL: A 0.176, G 0.824) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs13015993 | TESHL | blood TSH (thyroid-stimulating hormone) level (effect allele A; trait) | **Jacobs 2024 PMID 39414775 (GCST90448634); SAS; 38,000 South Asian ancestry individuals; cohorts G&H; beta +0.089 (0.073-0.105) [unit]**<br>**Porcu 2013 PMID 23408906 (GCST001856); EUR; up to 14,459 European ancestry females, up to 10; cohorts cohort not listed; beta +0.095 (0.066-0.124) [unit]** | bold pair: Jacobs 2024 (SAS) + Porcu 2013 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | A/G (fwd, GRCh38 2:216760800, gnomADg:ALL: A 0.644, G 0.356) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs3813582 | LINC01229, MAFTRR | blood TSH (thyroid-stimulating hormone) level (effect allele T; trait) | **Jee 2025 PMID 40436827 (GCST90662868); KOR; 153,950 Korean ancestry individuals; cohorts KCPS; beta +0.126382 (0.12-0.14) [unit]**<br>**Porcu 2013 PMID 23408906 (GCST001856); EUR; up to 14,459 European ancestry females, up to 10; cohorts cohort not listed; beta +0.115 (0.088-0.142) [unit]** | bold pair: Jee 2025 (KOR) + Porcu 2013 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 16:79715456, gnomADg:ALL: C 0.281, T 0.719) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |
| rs7955258 | B4GALNT3 | blood TSH (thyroid-stimulating hormone) level (effect allele G; trait) | **Jacobs 2024 PMID 39414775 (GCST90448634); SAS; 38,000 South Asian ancestry individuals; cohorts G&H; beta +0.069 (0.055-0.083) [unit]**<br>**Rand 2025 PMID 41238958 (GCST90572789); EUR; 482,873 European ancestry individuals; cohorts CHB,DBDS,UKB,HUNT (+2 more); beta +0.041 (0.037-0.045) [unit]**<br>Williams 2023 PMID 37872160 (GCST90296333); EUR; 247,107 European ancestry individuals; cohorts UKB,EXCEED; beta +0.0477 (0.043-0.053) [unit]<br>Jee 2025 PMID 40436827 (GCST90662868); KOR; 153,950 Korean ancestry individuals; cohorts KCPS; beta +0.05047 (0.043-0.058) [unit] | bold pair: Jacobs 2024 (SAS) + Rand 2025 (EUR): different publications, disjoint cohorts | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | A/G (fwd, GRCh38 12:461781, gnomADg:ALL: A 0.464, G 0.536) | G1 PASS; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **PROMOTE** |


Notes on the PROMOTE rows:

* `rs3184504` (SH2B3 R262W) is strongly pleiotropic (autoimmune, haematological, cardiometabolic). The proposed row is `context_dependent` and limited to the hypothyroidism phenotype in the evidence; it should not be read as a thyroid-specific marker.
* `rs7731626` (ANKRD55-IL6ST) RA evidence is seropositive-leaning in some studies and sign flips across ancestries are possible; the proposed row is `risk` for rheumatoid arthritis overall with the phenotype recorded per evidence item. Check the primary papers before publishing; the Catalog trait labels are not subtype-resolved.
* The menarche, menopause, TSH and thyroxine rows are `trait`; the effect is a small shift in a continuous measure. Evidence items mix Catalog units (for example years and weeks for menarche); each item states its unit.
* `rs13059321` (thyroxine) has no European record in the eligible set: it passes on two single-ancestry non-European records (Chinese, South Asian) from different publications and cohorts. It is the thinnest PROMOTE and the first to demote if D1 is read strictly as "needs a European replication".

### 3.2 RESEARCH-ONLY

Fully computed candidates (same table columns):

| rsID | gene (Catalog) | trait | studies (eligible, concordant; bold = qualifying pair) | independence | palindromic | array coverage (base-array manifest) | allele set / build | gates | verdict |
|---|---|---|---|---|---|---|---|---|---|
| rs1175550 | SMIM1 | blood hemoglobin and iron measures (effect allele G; trait) | Chen 2020 PMID 32888493 (GCST90002310); EUR; 563,946 European ancestry individuals; cohorts AIRWAVE,BIOME,CAPS,CHS (+22 more); beta +0.030902 (0.026-0.035) [SD unit]<br>Vuckovic 2020 PMID 32888494 (GCST90002384); EUR; 408,112 British individuals; cohorts UKB; beta +0.0319657 (0.027-0.037) [unit] | all eligible records share a cohort family or ancestry-less cohort; 2 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v3(N); not on GSA v2, OE24 | A/G (fwd, GRCh38 1:3774964, gnomADg:ALL: A 0.696, G 0.304) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs13007705 | ERFE, KLHL30-AS1 | blood hemoglobin and iron measures (effect allele T; trait) | Chen 2020 PMID 32888493 (GCST90002310); EUR; 563,946 European ancestry individuals; cohorts AIRWAVE,BIOME,CAPS,CHS (+22 more); beta +0.016649 (0.013-0.02) [SD unit]<br>Verma 2024 PMID 39024449 (GCST90475372); EUR; 407,887 European ancestry individuals; cohorts MVP; beta +0.02193 (0.017-0.027) [unit]<br>Verma 2024 PMID 39024449 (GCST90475376); EUR; 407,894 European ancestry individuals; cohorts MVP; beta +0.02089 (0.016-0.026) [unit]<br>(+4 more eligible) | the only disjoint-cohort pairs are within European ancestry or within one publication (decision D1); 1 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 2:238160555, gnomADg:ALL: C 0.541, T 0.459) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs3811444 | TRIM58 | blood hemoglobin and iron measures (effect allele T; trait) | Chen 2020 PMID 32888493 (GCST90002310); EUR; 563,946 European ancestry individuals; cohorts AIRWAVE,BIOME,CAPS,CHS (+22 more); beta +0.022497 (0.019-0.026) [SD unit]<br>Oskarsson 2020 PMID 32327693 (GCST010083); EUR; 684,122 European ancestry individuals; cohorts cohort not listed; beta +0.023 [unit]<br>Vuckovic 2020 PMID 32888494 (GCST90002384); EUR; 408,112 British individuals; cohorts UKB; beta +0.0236168 (0.019-0.028) [unit]<br>(+4 more eligible) | the only disjoint-cohort pairs are within European ancestry or within one publication (decision D1); 3 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 1:247876149, gnomADg:ALL: C 0.734, T 0.266) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs10069690 | TERT | uterine fibroids (leiomyoma) (effect allele T; risk) | Kim 2025 PMID 40050615 (GCST90461958); EUR; 53,711 European ancestry female cases, 380,441 E; cohorts BIOVU,EMERGE,NUGENE,MAYO (+4 more); beta +0.1069 (0.092-0.122) [unit]<br>Pujol 2025 PMID 40069456 (GCST90454204); EUR; 51,378 European ancestry cases, 243,913 European; cohorts EB,FINNGEN; OR 1.11 (1.10-1.14)<br>Sliz 2023 PMID 36726022 (GCST90239856); EUR; 38,466 European ancestry cases, 329,437 European; cohorts FINNGEN,WGHS,NFBC,QIMR (+1 more); OR 1.12 (1.10-1.14)<br>(+1 more eligible) | all eligible records share a cohort family or ancestry-less cohort; 2 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 5:1279675, gnomADg:ALL: C 0.651, T 0.349) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs3804984 | ITPR1 | uterine fibroids (leiomyoma) (effect allele T; risk) | Kim 2025 PMID 40050615 (GCST90461958); EUR; 53,711 European ancestry female cases, 380,441 E; cohorts BIOVU,EMERGE,NUGENE,MAYO (+4 more); beta +0.065 (0.051-0.079) [unit]<br>Pujol 2025 PMID 40069456 (GCST90454204); EUR; 51,378 European ancestry cases, 243,913 European; cohorts EB,FINNGEN; OR 1.06 (1.04-1.07)<br>Sliz 2023 PMID 36726022 (GCST90239856); EUR; 38,466 European ancestry cases, 329,437 European; cohorts FINNGEN,WGHS,NFBC,QIMR (+1 more); OR 1.06 (1.04-1.08) | all eligible records share a cohort family or ancestry-less cohort; 3 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 3:4674530, gnomADg:ALL: C 0.401, T 0.599) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs16991615 | MCM8 | age at natural menopause (effect allele A; trait) | Day 2015 PMID 26414677 (GCST005312); EUR; up to 69,626 European ancestry women; cohorts cohort not listed; beta +0.88 (0.8-0.96) [years]<br>Stolk 2012 PMID 22267201 (GCST001381); EUR; 38,968 European ancestry female individuals; cohorts cohort not listed; beta +0.948 (0.85-1.05) [years]<br>Ruth 2021 PMID 34349265 (GCST90320256); EUR; 201,323 European ancestry individuals; cohorts ALSPAC,ARIC,CHS,CILENTO (+28 more); beta +0.932 (0.9-0.97) [unit] | all eligible records share a cohort family or ancestry-less cohort; 1 discordant Catalog record(s) in the screened trait set; 1 excluded (no discovery ancestry in the V2 study record) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | A/G (fwd, GRCh38 20:5967581, gnomADg:ALL: A 0.041, G 0.959) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs727428 | ATP1B2, SHBG | blood SHBG (sex hormone-binding globulin) level (effect allele C; trait) | Harrison 2021 PMID 34321204 (GCST90027094); EUR; 36,203 British ancestry pre-menopausal women; cohorts UKB; beta +7.25 (6.61-7.89) [nmol/L] | only one eligible concordant record; 2 excluded (below size floor (1,000 cases / 5,000 individuals)) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 17:7634474, gnomADg:ALL: C 0.545, T 0.455) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs1183910 | HNF1A | blood C-reactive protein (CRP) level (effect allele G; trait) | Dehghan 2011 PMID 21300955 (GCST000965); EUR; 63,678 European ancestry individuals 1,792 Erasm; cohorts cohort not listed; beta +0.149 (0.14-0.16) [unit] | only one eligible concordant record; 3 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | A/G (fwd, GRCh38 12:120983004, gnomADg:ALL: A 0.282, G 0.718) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs1077667 | TNFSF14 | multiple sclerosis (effect allele C; risk) | Beecham 2013 PMID 24076602 (GCST005531); EUR; 14,498 European ancestry cases, 24,091 European ; cohorts cohort not listed; OR 1.16<br>Fujimoto 2026 PMID 42706308 (GCST91000630); EUR; 27,572 European ancestry cases, 1,436,801 Europe; cohorts UKB,FINNGEN,GEL,ALLOFUS (+1 more); OR 1.12 (1.10-1.15)<br>Sawcer 2011 PMID 21833088 (GCST001198); EUR; 9,772 European ancestry cases, 16,849 European a; cohorts cohort not listed; OR 1.16 (1.14-1.18)<br>(+1 more eligible) | all eligible records share a cohort family or ancestry-less cohort; 2 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 19:6668961, gnomADg:ALL: C 0.806, T 0.194) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs1800693 | TNFRSF1A | multiple sclerosis (effect allele C; risk) | Beecham 2013 PMID 24076602 (GCST005531); EUR; 14,498 European ancestry cases, 24,091 European ; cohorts cohort not listed; OR 1.14<br>Fujimoto 2026 PMID 42706308 (GCST91000630); EUR; 27,572 European ancestry cases, 1,436,801 Europe; cohorts UKB,FINNGEN,GEL,ALLOFUS (+1 more); OR 1.11 (1.09-1.13)<br>Zeng 2026 PMID 42706309 (GCST91000613); EUR; 19,865 European ancestry cases, 623,043 European; cohorts IMSGC,UKB,EMERGE,ALLOFUS; beta +0.048 (0.036-0.06) [unit]<br>(+3 more eligible) | all eligible records share a cohort family or ancestry-less cohort; 2 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 12:6330843, gnomADg:ALL: C 0.375, T 0.625) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs33980500 | TRAF3IP2, TRAF3IP2-AS1 | psoriasis (effect allele T; risk) | Tsoi 2012 PMID 23143594 (GCST005527); EUR; 10,588 European ancestry cases, 22,806 European ; cohorts cohort not listed; OR 1.52<br>Liu 2024 PMID 39883516 (GCST90624214); EUR; 20,105 European ancestry cases, 842,975 European; cohorts UKB,FINNGEN; beta +0.278 (0.23-0.33) [unit]<br>Verma 2024 PMID 39024449 (GCST90476187); EUR; 16,283 European ancestry cases, 428,468 European; cohorts MVP; beta +0.2068 (0.17-0.25) [unit]<br>(+2 more eligible) | the only disjoint-cohort pairs are within European ancestry or within one publication (decision D1); 2 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 6:111592059, gnomADg:ALL: C 0.905, T 0.095) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs1571878 | CCR6 | rheumatoid arthritis (mainly seropositive) (effect allele C; risk) | no eligible record | no eligible concordant record; 3 excluded (multi-ancestry or partly unresolved (NR) ancestry); 1 excluded (below size floor (1,000 cases / 5,000 individuals)) | no | on GSA v1(N), GSA v2(N); not on GSA v3, OE24 | C/T (fwd, GRCh38 6:167127354, gnomADg:ALL: C 0.393, T 0.607) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs1893592 | UBASH3A | rheumatoid arthritis (mainly seropositive) (effect allele A; risk) | Ishigaki 2022 PMID 36333501 (GCST90132223); EUR; 22,350 European ancestry cases, 74,823 European ; cohorts EIRA,NARAC,NHS,VANDERBILT (+1 more); OR 1.07 (1.04-1.10)<br>Ishigaki 2022 PMID 36333501 (GCST90132224); EAS; 11,025 East Asian ancestry cases, 162,608 East A; cohorts BBJ,IORRA; OR 1.09 (1.05-1.13) | the only disjoint-cohort pairs are within European ancestry or within one publication (decision D1); 4 excluded (multi-ancestry or partly unresolved (NR) ancestry); 1 excluded (below size floor (1,000 cases / 5,000 individuals)) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | A/C (fwd, GRCh38 21:42434957, gnomADg:ALL: A 0.776, C 0.224) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs2233424 | NFKBIE, TMEM151B | rheumatoid arthritis (mainly seropositive) (effect allele T; risk) | no eligible record | no eligible concordant record; 2 excluded (multi-ancestry or partly unresolved (NR) ancestry); 1 excluded (below size floor (1,000 cases / 5,000 individuals)) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 6:44266184, gnomADg:ALL: C 0.948, T 0.052) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs34695944 | REL | rheumatoid arthritis (mainly seropositive) (effect allele C; risk) | Eyre 2012 PMID 23143596 (GCST005568); EUR; up to 9,585 European ancestry cases, up to 33,74; cohorts cohort not listed; OR 1.13<br>Eyre 2012 PMID 23143596 (GCST005569); EUR; up to 13,838 European ancestry cases, up to 33,7; cohorts cohort not listed; OR 1.09 | all eligible records share a cohort family or ancestry-less cohort; 1 excluded (below size floor (1,000 cases / 5,000 individuals)); 2 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 2:60897715, gnomADg:ALL: C 0.258, T 0.743) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs8032939 | RASGRP1 | rheumatoid arthritis (mainly seropositive) (effect allele C; risk) | no eligible record | no eligible concordant record; 5 excluded (multi-ancestry or partly unresolved (NR) ancestry); 1 excluded (below size floor (1,000 cases / 5,000 individuals)) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 15:38541832, gnomADg:ALL: C 0.406, T 0.595) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs10488631 | IRF5, TNPO3 | systemic lupus erythematosus (effect allele C; risk) | Bentham 2015 PMID 26502338 (GCST003155); EUR; 5,201 European ancestry cases, 9,066 European an; cohorts cohort not listed; OR 1.92 | only one eligible concordant record; 2 excluded (below size floor (1,000 cases / 5,000 individuals)) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | C/T (fwd, GRCh38 7:128954129, gnomADg:ALL: C 0.090, T 0.910) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs1569723 | CD40, RPL13P2 | Graves disease (effect allele A; risk) | Ishigaki 2020 PMID 32514122 (GCST90013683); JPN; 2,176 Japanese ancestry cases, 210,277 Japanese ; cohorts BBJ; OR 1.20 (1.13-1.28)<br>Sakaue 2021 PMID 34594039 (GCST90018627); JPN; 2,809 East Asian ancestry cases, 172,656 East As; cohorts BBJ; beta +0.16323 (0.11-0.22) [unit] | all eligible records share a cohort family or ancestry-less cohort; 2 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N) | A/C (fwd, GRCh38 20:46113425, gnomADg:ALL: A 0.792, C 0.208) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs71508903 | ARID5B | hypothyroidism (pleiotropic autoimmune locus) (effect allele T; context_dependent) | White 2026 PMID 41644669 (GCST90627749); EUR; 221,596 European ancestry cases, 1,564,466 Europ; cohorts ALLOFUS,BIOME,BIOVU,CCPM (+9 more); beta +0.0793 (0.07-0.088) [unit]<br>Loya 2025 PMID 39789286 (GCST90468138); EUR; 394,626 European ancestry individuals; cohorts UKB; beta +0.133912 (0.11-0.16) [unit]<br>Mathieu 2022 PMID 36093044 (GCST90204167); EUR; 51,194 European ancestry cases, 443,383 European; cohorts UKB,FINNGEN; beta +0.098135 (0.078-0.118) [unit]<br>(+1 more eligible) | the only disjoint-cohort pairs are within European ancestry or within one publication (decision D1); 5 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24 | C/T (fwd, GRCh38 10:62020112, gnomADg:ALL: C 0.848, T 0.152) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |
| rs72928038 | BACH2 | hypothyroidism (pleiotropic autoimmune locus) (effect allele A; context_dependent) | Bujnis 2026 PMID 42527560 (GCST90998904); EUR; 42,490 European ancestry cases, 773,420 European; cohorts ALLOFUS,CROHT,DISCOVEHR,EB (+5 more); beta +0.1268 (0.11-0.15) [log odds ratio]<br>Fujimoto 2026 PMID 42706308 (GCST91000630); EUR; 27,572 European ancestry cases, 1,436,801 Europe; cohorts UKB,FINNGEN,GEL,ALLOFUS (+1 more); OR 1.14 (1.10-1.17)<br>Beecham 2013 PMID 24076602 (GCST005531); EUR; 14,498 European ancestry cases, 24,091 European ; cohorts cohort not listed; OR 1.14<br>(+4 more eligible) | all eligible records share a cohort family or ancestry-less cohort; 5 excluded (multi-ancestry or partly unresolved (NR) ancestry) | no | on GSA v2(N), GSA v3(N); not on GSA v1, OE24 | A/G (fwd, GRCh38 6:90267049, gnomADg:ALL: A 0.112, G 0.888) | G1 FAIL; G2 PASS; G3 PASS; G4 PASS(Catalog-derived); G5 PASS; G6 PASS | **RESEARCH-ONLY** |


Reasons are in the independence column (generated from the eligibility rules). Array notes: `rs72928038` is not on GSA v1; `rs1571878` is not on GSA v3; `rs56167332` (promoted) is not on GSA v1. Candidates with a single eligible record or only multi-ancestry non-European evidence stay research-only.

Screened out earlier (reasons stated; not every field of the full table was computed for these):

| rsID(s) | gene | trait | reason |
|---|---|---|---|
| rs1077667 / rs1014486 / rs1738074 | TNFSF14 / IL12A-AS1 / TAGAP | MS | Gate 1: same as rs1800693 (European consortium plus the Fujimoto 2026 trans-ancestry meta-analysis). rs1014486 is not on GSA v1; rs1738074 is on GSA v3/OE24 only. |
| rs13429458 / rs2479106 / rs10818854 | THADA / DENND1A | PCOS | Gate 1/population: Han Chinese only (Chen 2010, Shi 2012; overlap between the replication stage of one and discovery stage of the other is not resolvable from Catalog metadata); no concordant European record for these exact SNPs (the European THADA signal is rs7563201). On GSA by name. |
| rs7563201 / rs804279 | THADA / GATA4-NEIL2 | PCOS | European only (Day 2015, Day 2018, Hayes 2015, Pujol-Gualdo 2025); not on any GSA revision by name or by position-and-allele match (gate 3 fail) -- also research-only on gate 1. |
| rs1804495 | SERPINA7 | thyroxine (TBG) | X-linked (Xq22); the dossier treats X-linked candidates as research-only unless existing hemizygous handling is confirmed to cover them. Records: Finnish (Yin 2022) and TOPMed multi-ancestry (Feofanova 2023). On GSA v1-v3 and OE24 by name. |
| rs365132, rs4693089, rs2153157, rs1172822, rs12461110, rs4886238 | UIMC1, HELQ, SYCP2L, BRSK1, NLRP11, TDRD3 | age at natural menopause | Gate 1: ReproGen European-ancestry records only (He 2009, Stolk 2012, Day 2015; overlapping cohorts). On GSA v1/v2 by name for all six; rs4693089 and rs4886238 are not on GSA v3. |
| rs466639, rs7642134, rs2090409, rs6758290 | RXRG, VGLL3, LINC01505, GPR45-TGFBRAP1 | age at menarche | Gate 1: European ReproGen records (Perry 2009/2014, Elks 2010) only; rs6758290 has a multi-ancestry Tsai 2023 record. On GSA by name. |
| rs4804416, rs9497965, rs10415188, rs61938844, rs11130215, rs11830537 | INSR, SAMD5-SASH1, PTPRS, LINC02452, BHLHE40, RAPGEF3 | TSH; hypothyroidism | Gate 1: European biobank records and multi-ancestry meta-analyses; no single-ancestry non-European record found. rs11830537 and rs61938844 match GSA only by variant-suffixed name. |
| rs13136820 | RHOH | Graves; MS | Gate 1: Sakaue 2021 (UK Biobank/FinnGen European) and White 2026 (multi-ancestry); on GSA v2/v3 only. |
| rs11556924, rs3809627, rs128494, rs8887, rs1800961 | ZC3HC1, TBX6, CLDN14, PLIN4, HNF4A | haemoglobin / blood counts | Not carried forward: passed the screening funnel but were not fully gate-computed (independence not assessed); low-interpretability blood-count loci, and mass promotion of such loci was deliberately not proposed. rs3809627 is not on GSA v1. |
| rs2293607, rs7776744, rs12415148, rs2302588, rs8105767, rs2887399, rs11125529 | TERC region and other telomere loci | leukocyte telomere length | rs2293607/rs7776744/rs12415148/rs2302588/rs8105767: no GSA name match and GRCh37 position not looked up (gate 3 unresolved). rs2887399 (TCL1A) and rs11125529 (ACYP2) are on all GSA revisions by name but were not fully gate-computed (independence not assessed). |

### 3.3 REJECT

| rsID(s) | gene | trait | reason |
|---|---|---|---|
| rs11889341 | STAT4 | SLE / RA | Redundant: same locus as pack row rs7574865 (STAT4); LD not computed. |
| rs2736340 | BLK | SLE / RA | Redundant: same locus as pack row rs13277113 (BLK). |
| rs9888739 | ITGAM | SLE | Redundant: same locus as pack row rs1143679 (ITGAM). |
| rs2111485 | IFIH1 | psoriasis / T1D / hypothyroidism | Redundant: same locus as pack row rs1990760 (IFIH1). |
| rs6679677 | PHTF1-RSBN1 (PTPN22 locus) | RA, T1D, SLE, hypothyroidism | Redundant proxy of pack row rs2476601 (PTPN22 R620W); the Catalog gene label is not the causal gene. |
| rs1260326 | GCKR | CRP, SHBG, testosterone | Redundant: same locus as pack row rs780094 (GCKR) in thyroid_autoimmune; also pleiotropic (metabolic). |
| rs4129267, rs12083537 | IL6R | CRP | Redundant: same locus as pack row rs2228145 (IL6R, allergy_atopy_mast_cell); rs4129267 is OE24-only (gate 3). |
| rs2794520, rs3093059, rs7553007 | CRP | CRP | Redundant: same locus as pack row rs1205 (CRP); recommend reviewing which CRP tag to keep (see Part 6). |
| rs4820268, rs5756504 | TMPRSS6 | haemoglobin | Redundant: TMPRSS6 already represented by rs855791 (nutrients pack). |
| rs12150660 | SHBG | SHBG / testosterone | Redundant: SHBG promoter-region signal in strong LD with pack row rs1799941 (LD not computed here); on GSA v1 only. |
| rs4728142 | IRF5 | SLE / RA / UC | Same locus as rs10488631 (IRF5-TNPO3); only one SNP per locus should be carried. |
| rs2076756 | NOD2 | Crohn disease | Redundant: NOD2 already represented by pack row rs2066844. |
| rs225014, rs855791, rs7385804, rs2736100 | DIO2, TMPRSS6, TFR2, TERT | thyroxine, iron, telomere | Already in a pack (thyroid_autoimmune/core, nutrients, nutrients, longevity). |
| rs11031006 | FSHB (ARL14EP) | PCOS, fibroids, FSH | Gate 3: on OE24 only (no GSA revision by name, variant name or position+allele). |
| rs3219104 | PARN | telomere length | Gate 3: on OE24 only. |
| Palindromic A/T or C/G sites | 147 multi-study (rsID, trait) combinations | various | Gate 2 default exclusion: 147 of the 2,682 GSA-name-matched combinations had a palindromic forward pair (from the Illumina probe alleles and strand); none was promoted and none is proposed. |

No candidate on the shortlist was palindromic (A/T or C/G) after the Ensembl common-allele check. 147 multi-study combinations that were palindromic at the screening stage were dropped without individual review.

## 4. Proposed pack rows (part b)

**Dry-run validation (scratch copy only, repository untouched).** The rows in 4.1-4.4, the translations (4.x), the discovery rows (4.y) and the count deltas (4.z) were applied to a throw-away copy of `src/lib/marker-packs`, `src-tauri/App/Data/marker-packs`, `scripts` and `src/lib` placed in the session scratchpad. Results on that copy: `validate_marker_packs.mjs` passed (and the earlier 658/676 translation warning disappeared once translations were added); `audit_directional_copy.mjs` reported no issues (an earlier draft of the copy failed it for the age-at-first-period, menopause and telomere wording, now corrected); `audit_resource_quality.mjs` passed; `audit_marker_semantics.mjs`, `audit_content_quality.mjs`, `audit_marker_inventory.mjs`, `audit_direction_coverage.mjs`, `audit_eligibility_axes.mjs` and `audit_pack_sources.mjs` exited 0. `audit_pack_sources.mjs` prints review hints (for example generic or title-less source names); source titles are not retrieved in these rows, so the integrator should replace them with real PubMed titles. Not run: `backfill_allele_sets.py audit` (needs a cache), `research_evidence.py check`, Rust and Svelte tests.

Each row follows the neighbouring-row schema (`rs784420`, `rs2476601`, `rs2304256`). `accessed` dates are 2026-12-15. `effect_magnitude` was not set on any item (no row claims a large effect). Source titles were not retrieved (marked in the `name`); the integrator should replace them with the real titles from PubMed. `expected_plus_alleles` are the Ensembl forward common alleles; verify with `scripts/backfill_allele_sets.py audit` after applying.

### 4.1 `hormones_reproductive` (5 rows)

```json
[
  {
    "rsid": "rs3820282",
    "gene": "WNT4",
    "variant_name": "WNT4 region variant (uterine fibroids)",
    "effect_allele": "T",
    "impact": "Common variant associated with higher odds of uterine fibroids in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In large genome-wide case-control studies of uterine fibroids (leiomyoma), the T allele at this WNT4-region variant is associated with modestly higher odds of having fibroids. This is a population-level association, not a diagnosis, and does not say whether you have fibroids, how large they are or whether they cause symptoms.",
    "do_not_claim": [
      "a fibroid diagnosis or the presence, size or growth of fibroids",
      "symptoms such as heavy bleeding or pain",
      "a reason for imaging, medicine or surgery",
      "anatomy or sex"
    ],
    "confirm_with": [
      "pelvic examination or ultrasound if there is heavy bleeding, pain or pressure"
    ],
    "effect_direction": "risk",
    "raw_dna_limitation": "Fibroid risk depends on age, ancestry, body weight, reproductive history and many other genes; one variant changes the odds only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "T"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs3820282 (dbSNP import; GRCh38 1:22141722) forward alleles with global frequency >= 0.001 (C/T; gnomADg:ALL); T is the curated effect allele: it is the allele associated with higher odds of uterine fibroids (leiomyoma) in every eligible concordant GWAS Catalog V2 record (4 records from 4 publications, no discordant record in the screened trait set; cited PMIDs 40069456, 34594039, 36726022, 32514122); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "sex_scope": "uterine_context",
    "context_tags": [
      "uterine",
      "hormone_sensitive"
    ],
    "effect_evidence": [
      {
        "measure": "OR",
        "estimate": 1.149,
        "ci_low": 1.124,
        "ci_high": 1.176,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "ICD10 D25: Leiomyoma of uterus",
        "comparison": "Copies of the other allele",
        "population": "51,378 European ancestry cases, 243,913 European ancestry controls",
        "source_pmid": "40069456",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.186,
        "ci_low": 1.15,
        "ci_high": 1.221,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Uterine fibroids (odds ratio converted from the Catalog beta, assuming a log-odds scale; not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "14,475 East Asian ancestry cases, 65,733 East Asian ancestry controls",
        "source_pmid": "34594039",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.16,
        "ci_low": 1.13,
        "ci_high": 1.18,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Uterine leiomyomata",
        "comparison": "Copies of the other allele",
        "population": "38,466 European ancestry cases, 329,437 European ancestry controls",
        "source_pmid": "36726022",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.183,
        "ci_low": 1.135,
        "ci_high": 1.233,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Uterine fibroids",
        "comparison": "Copies of the other allele",
        "population": "5,954 Japanese ancestry cases, 95,010 Japanese ancestry controls",
        "source_pmid": "32514122",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs3820282",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs3820282; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Pujol Gualdo N et al. 2025 genome-wide association study of ICD10 D25: Leiomyoma of uterus (PMID 40069456; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/40069456/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90454204: 51,378 European ancestry cases, 243,913 European ancestry controls; T is the risk-raising allele in this record (reported letter C)."
      },
      {
        "name": "Sakaue S et al. 2021 genome-wide association study of Uterine fibroids (PMID 34594039; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/34594039/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90018714: 14,475 East Asian ancestry cases, 65,733 East Asian ancestry controls; T is the risk-raising allele in this record (reported letter T)."
      },
      {
        "name": "Sliz E et al. 2023 genome-wide association study of Uterine leiomyomata (PMID 36726022; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/36726022/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90239856: 38,466 European ancestry cases, 329,437 European ancestry controls; T is the risk-raising allele in this record (reported letter T)."
      },
      {
        "name": "Ishigaki K et al. 2020 genome-wide association study of Uterine fibroids (PMID 32514122; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/32514122/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90013720: 5,954 Japanese ancestry cases, 95,010 Japanese ancestry controls; T is the risk-raising allele in this record (reported letter T)."
      }
    ]
  },
  {
    "rsid": "rs10453225",
    "gene": "LINC01505",
    "variant_name": "LINC01505 region variant (age at first period)",
    "effect_allele": "G",
    "impact": "Common variant; the G allele is associated with a higher age at first period (a later-menarche trait value) in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In large genome-wide studies of age at first period, the G allele at this LINC01505-region variant is associated with a later age at menarche, by a small amount per copy. The effect does not tell you when your own first period happened, whether puberty was early or late, or anything about fertility or later hormone health.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a personal age at first period",
      "an early- or late-puberty diagnosis",
      "fertility, menopause timing or future disease risk",
      "anatomy, sex or hormone levels"
    ],
    "confirm_with": [
      "growth, puberty and menstrual history reviewed by a clinician if puberty timing is a concern"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Age at first period reflects nutrition, body weight, health and many other genes; one variant explains a very small share, and a consumer array result cannot show when it actually occurred.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "T",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs10453225 (dbSNP import; GRCh38 9:106157939) forward alleles with global frequency >= 0.001 (G/T; gnomADg:ALL); G is the curated effect allele: it is the allele associated with later age at first period (menarche) in every eligible concordant GWAS Catalog V2 record (2 records from 2 publications, no discordant record in the screened trait set; cited PMIDs 29773799, 25231870); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "sex_scope": "menstrual_cycle_context",
    "context_tags": [
      "age_sensitive"
    ],
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.058,
        "ci_low": 0.04,
        "ci_high": 0.076,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size in the Catalog-reported unit 'year'; unit not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "67,029 Japanese ancestry women",
        "source_pmid": "29773799",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.09,
        "ci_low": 0.08,
        "ci_high": 0.1,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "Up to 182,413 European ancestry females",
        "source_pmid": "25231870",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs10453225",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs10453225; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Horikoshi M et al. 2018 genome-wide association study of Menarche (age at onset) (PMID 29773799; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/29773799/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST005867: 67,029 Japanese ancestry women; G is the higher allele in this record (reported letter G)."
      },
      {
        "name": "Perry JR et al. 2014 genome-wide association study of Menarche (age at onset) (PMID 25231870; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/25231870/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST002541: Up to 182,413 European ancestry females; G is the higher allele in this record (reported letter G)."
      }
    ]
  },
  {
    "rsid": "rs1400974",
    "gene": "PLCL1, RNU7-147P",
    "variant_name": "PLCL1, RNU7-147P region variant (age at first period)",
    "effect_allele": "A",
    "impact": "Common variant; the A allele is associated with a higher age at first period (a later-menarche trait value) in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In large genome-wide studies of age at first period, the A allele at this PLCL1, RNU7-147P-region variant is associated with a later age at menarche, by a small amount per copy. The effect does not tell you when your own first period happened, whether puberty was early or late, or anything about fertility or later hormone health.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a personal age at first period",
      "an early- or late-puberty diagnosis",
      "fertility, menopause timing or future disease risk",
      "anatomy, sex or hormone levels"
    ],
    "confirm_with": [
      "growth, puberty and menstrual history reviewed by a clinician if puberty timing is a concern"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Age at first period reflects nutrition, body weight, health and many other genes; one variant explains a very small share, and a consumer array result cannot show when it actually occurred.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "G",
      "A"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs1400974 (dbSNP import; GRCh38 2:198773966) forward alleles with global frequency >= 0.001 (A/G; gnomADg:ALL); A is the curated effect allele: it is the allele associated with later age at first period (menarche) in every eligible concordant GWAS Catalog V2 record (2 records from 2 publications, no discordant record in the screened trait set; cited PMIDs 29773799, 25231870); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "sex_scope": "menstrual_cycle_context",
    "context_tags": [
      "age_sensitive"
    ],
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.053,
        "ci_low": 0.035,
        "ci_high": 0.071,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size in the Catalog-reported unit 'year'; unit not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "67,029 Japanese ancestry women",
        "source_pmid": "29773799",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.05,
        "ci_low": 0.04,
        "ci_high": 0.06,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "Up to 182,413 European ancestry females",
        "source_pmid": "25231870",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs1400974",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs1400974; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Horikoshi M et al. 2018 genome-wide association study of Menarche (age at onset) (PMID 29773799; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/29773799/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST005867: 67,029 Japanese ancestry women; A is the higher allele in this record (reported letter G)."
      },
      {
        "name": "Perry JR et al. 2014 genome-wide association study of Menarche (age at onset) (PMID 25231870; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/25231870/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST002541: Up to 182,413 European ancestry females; A is the higher allele in this record (reported letter A)."
      }
    ]
  },
  {
    "rsid": "rs7759938",
    "gene": "LIN28B-AS1",
    "variant_name": "LIN28B-AS1 region variant (age at first period)",
    "effect_allele": "C",
    "impact": "Common variant; the C allele is associated with a higher age at first period (a later-menarche trait value) in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In large genome-wide studies of age at first period, the C allele at this LIN28B-AS1-region variant is associated with a later age at menarche, by a small amount per copy. The effect does not tell you when your own first period happened, whether puberty was early or late, or anything about fertility or later hormone health.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a personal age at first period",
      "an early- or late-puberty diagnosis",
      "fertility, menopause timing or future disease risk",
      "anatomy, sex or hormone levels"
    ],
    "confirm_with": [
      "growth, puberty and menstrual history reviewed by a clinician if puberty timing is a concern"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Age at first period reflects nutrition, body weight, health and many other genes; one variant explains a very small share, and a consumer array result cannot show when it actually occurred.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "T",
      "C"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs7759938 (dbSNP import; GRCh38 6:104931079) forward alleles with global frequency >= 0.001 (C/T; gnomADg:ALL); C is the curated effect allele: it is the allele associated with later age at first period (menarche) in every eligible concordant GWAS Catalog V2 record (4 records from 4 publications, no discordant record in the screened trait set; cited PMIDs 29773799, 25231870, 21102462, 19448620); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "sex_scope": "menstrual_cycle_context",
    "context_tags": [
      "age_sensitive"
    ],
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.079,
        "ci_low": 0.059,
        "ci_high": 0.099,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size in the Catalog-reported unit 'year'; unit not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "67,029 Japanese ancestry women",
        "source_pmid": "29773799",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.12,
        "ci_low": 0.11,
        "ci_high": 0.13,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "Up to 182,413 European ancestry females",
        "source_pmid": "25231870",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 6.4,
        "ci_low": 5.62,
        "ci_high": 7.18,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size in the Catalog-reported unit 'week'; unit not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "86,142 European ancestry female individuals, 557 Old Order Amish (founder/genetic isolate) female individuals, 1,103 Erasmus Rucphen (founder/genetic ",
        "source_pmid": "21102462",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.09,
        "ci_low": 0.05,
        "ci_high": 0.13,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menarche (age at onset) (effect size in the Catalog-reported unit 'years'; unit not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "17,510 European ancestry female individuals",
        "source_pmid": "19448620",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs7759938",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs7759938; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Horikoshi M et al. 2018 genome-wide association study of Menarche (age at onset) (PMID 29773799; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/29773799/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST005867: 67,029 Japanese ancestry women; C is the higher allele in this record (reported letter C)."
      },
      {
        "name": "Perry JR et al. 2014 genome-wide association study of Menarche (age at onset) (PMID 25231870; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/25231870/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST002541: Up to 182,413 European ancestry females; C is the higher allele in this record (reported letter C)."
      },
      {
        "name": "Elks CE et al. 2010 genome-wide association study of Menarche (age at onset) (PMID 21102462; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/21102462/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST000880: 86,142 European ancestry female individuals, 557 Old Order Amish (founder/genetic isolate) female individuals,; C is the higher allele in this record (reported letter C)."
      },
      {
        "name": "Perry JR et al. 2009 genome-wide association study of Menarche (age at onset) (PMID 19448620; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/19448620/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST000404: 17,510 European ancestry female individuals; C is the higher allele in this record (reported letter C)."
      }
    ]
  },
  {
    "rsid": "rs2277339",
    "gene": "HSD17B6, PRIM1",
    "variant_name": "HSD17B6, PRIM1 region variant (age at natural menopause)",
    "effect_allele": "T",
    "impact": "Common variant; the T allele is associated with a higher age at natural menopause (a later-menopause trait value) in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In large genome-wide studies, the T allele at this HSD17B6, PRIM1-region variant is associated with a later age at natural menopause, by a small amount per copy. It does not predict when you will reach menopause, whether menopause has occurred, premature ovarian insufficiency or fertility.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "when you will reach menopause",
      "premature ovarian insufficiency or perimenopause status",
      "fertility, ovarian reserve or the need for hormone treatment",
      "anatomy, sex or hormone levels"
    ],
    "confirm_with": [
      "menstrual history and a clinician's assessment (for example FSH and estradiol) if symptoms or missed periods need evaluation"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Timing of menopause also depends on smoking, body weight, surgery, medicines and many other genes; DNA cannot show whether menopause has occurred.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "G",
      "T"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs2277339 (dbSNP import; GRCh38 12:56752285) forward alleles with global frequency >= 0.001 (G/T; gnomADg:ALL); T is the curated effect allele: it is the allele associated with later age at natural menopause in every eligible concordant GWAS Catalog V2 record (5 records from 5 publications, no discordant record in the screened trait set; cited PMIDs 35413122, 34349265, 29773799, 26414677); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "sex_scope": "ovarian_context",
    "context_tags": [
      "age_sensitive",
      "menopause"
    ],
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.3133,
        "ci_low": 0.19,
        "ci_high": 0.44,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Age at menopause (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "10,041 Chinese ancestry females",
        "source_pmid": "35413122",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.3544,
        "ci_low": 0.33,
        "ci_high": 0.38,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Age at natural menopause (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "201,323 European ancestry individuals",
        "source_pmid": "34349265",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.29,
        "ci_low": 0.23,
        "ci_high": 0.35,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menopause (age at onset) (effect size in the Catalog-reported unit 'year'; unit not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "43,861 Japanese ancestry women",
        "source_pmid": "29773799",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.31,
        "ci_low": 0.25,
        "ci_high": 0.37,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Menopause (age at onset) (effect size in the Catalog-reported unit 'years'; unit not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "up to 69,626 European ancestry women",
        "source_pmid": "26414677",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs2277339",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs2277339; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Huang Z et al. 2022 genome-wide association study of Age at menopause (PMID 35413122; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/35413122/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90129317: 10,041 Chinese ancestry females; T is the higher allele in this record (reported letter G)."
      },
      {
        "name": "Ruth KS et al. 2021 genome-wide association study of Age at natural menopause (PMID 34349265; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/34349265/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90320256: 201,323 European ancestry individuals; T is the higher allele in this record (reported letter T)."
      },
      {
        "name": "Horikoshi M et al. 2018 genome-wide association study of Menopause (age at onset) (PMID 29773799; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/29773799/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST005863: 43,861 Japanese ancestry women; T is the higher allele in this record (reported letter T)."
      },
      {
        "name": "Day FR et al. 2015 genome-wide association study of Menopause (age at onset) (PMID 26414677; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/26414677/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST005312: up to 69,626 European ancestry women; T is the higher allele in this record (reported letter G)."
      }
    ]
  }
]
```

### 4.2 `immune_autoimmune_general` (5 rows)

```json
[
  {
    "rsid": "rs3764147",
    "gene": "LACC1",
    "variant_name": "LACC1 region variant (Crohn disease)",
    "effect_allele": "G",
    "impact": "Common variant associated with higher odds of Crohn disease in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In genome-wide case-control studies the G allele at this LACC1-region variant is associated with modestly higher odds of Crohn disease. The evidence is specific to Crohn disease (not ulcerative colitis or other bowel conditions); it is not a diagnosis or a personal risk estimate.",
    "do_not_claim": [
      "a Crohn disease or inflammatory bowel disease diagnosis",
      "ulcerative colitis or other bowel conditions",
      "a treatment decision"
    ],
    "confirm_with": [
      "symptom review, fecal calprotectin, endoscopy and gastroenterology assessment if there are persistent bowel symptoms"
    ],
    "effect_direction": "risk",
    "raw_dna_limitation": "NOD2 and many other genes, smoking, the gut microbiome and diet matter; one variant changes the odds only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs3764147 (dbSNP import; GRCh38 13:43883789) forward alleles with global frequency >= 0.001 (A/G; gnomADg:ALL); G is the curated effect allele: it is the allele associated with higher odds of Crohn disease in every eligible concordant GWAS Catalog V2 record (4 records from 4 publications, no discordant record in the screened trait set; cited PMIDs 37523193, 23128233, 18587394, 21102463); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "OR",
        "estimate": 1.25,
        "ci_low": 1.16,
        "ci_high": 1.34,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Crohn's disease",
        "comparison": "Copies of the other allele",
        "population": "2,523 Korean ancestry cases, 76,598 Korean ancestry controls",
        "source_pmid": "37523193",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.155,
        "ci_low": 1.112,
        "ci_high": 1.199,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Crohn's disease",
        "comparison": "Copies of the other allele",
        "population": "Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls",
        "source_pmid": "23128233",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.25,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Crohn's disease",
        "comparison": "Copies of the other allele",
        "population": "3,230 European ancestry cases, 4,829 European ancestry controls",
        "source_pmid": "18587394",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.17,
        "ci_low": 1.12,
        "ci_high": 1.23,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Crohn's disease",
        "comparison": "Copies of the other allele",
        "population": "6,333 European ancestry cases, 15,056 European ancestry controls",
        "source_pmid": "21102463",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs3764147",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs3764147; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Kim K et al. 2023 genome-wide association study of Crohn's disease (PMID 37523193; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37523193/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90319897: 2,523 Korean ancestry cases, 76,598 Korean ancestry controls; G is the risk-raising allele in this record (reported letter G)."
      },
      {
        "name": "Jostins L et al. 2012 genome-wide association study of Crohn's disease (PMID 23128233; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST001729: Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls; G is the risk-raising allele in this record (reported letter G)."
      },
      {
        "name": "Barrett JC et al. 2008 genome-wide association study of Crohn's disease (PMID 18587394; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/18587394/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST000207: 3,230 European ancestry cases, 4,829 European ancestry controls; G is the risk-raising allele in this record (reported letter G)."
      },
      {
        "name": "Franke A et al. 2010 genome-wide association study of Crohn's disease (PMID 21102463; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/21102463/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST000879: 6,333 European ancestry cases, 15,056 European ancestry controls; G is the risk-raising allele in this record (reported letter G)."
      }
    ]
  },
  {
    "rsid": "rs56167332",
    "gene": "IL12B-AS1",
    "variant_name": "IL12B-AS1 region variant (Crohn disease)",
    "effect_allele": "A",
    "impact": "Common variant associated with higher odds of Crohn disease in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In genome-wide case-control studies the A allele at this IL12B-AS1-region variant is associated with modestly higher odds of Crohn disease. The evidence is specific to Crohn disease (not ulcerative colitis or other bowel conditions); it is not a diagnosis or a personal risk estimate.",
    "do_not_claim": [
      "a Crohn disease or inflammatory bowel disease diagnosis",
      "ulcerative colitis or other bowel conditions",
      "a treatment decision"
    ],
    "confirm_with": [
      "symptom review, fecal calprotectin, endoscopy and gastroenterology assessment if there are persistent bowel symptoms"
    ],
    "effect_direction": "risk",
    "raw_dna_limitation": "NOD2 and many other genes, smoking, the gut microbiome and diet matter; one variant changes the odds only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "A"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs56167332 (dbSNP import; GRCh38 5:159400761) forward alleles with global frequency >= 0.001 (A/C; gnomADg:ALL); A is the curated effect allele: it is the allele associated with higher odds of Crohn disease in every eligible concordant GWAS Catalog V2 record (3 records from 3 publications, no discordant record in the screened trait set; cited PMIDs 37523193, 26192919, 35512355); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "OR",
        "estimate": 1.3,
        "ci_low": 1.2,
        "ci_high": 1.41,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Crohn's disease",
        "comparison": "Copies of the other allele",
        "population": "2,523 Korean ancestry cases, 76,598 Korean ancestry controls",
        "source_pmid": "37523193",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.186,
        "ci_low": 1.16,
        "ci_high": 1.21,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Crohn's disease",
        "comparison": "Copies of the other allele",
        "population": "5,956 European ancestry cases, 14,927 European ancestry controls",
        "source_pmid": "26192919",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.32,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Crohn's disease",
        "comparison": "Copies of the other allele",
        "population": "1,621 Korean ancestry cases, 4,419 Korean ancestry controls",
        "source_pmid": "35512355",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs56167332",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs56167332; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Kim K et al. 2023 genome-wide association study of Crohn's disease (PMID 37523193; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37523193/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90319897: 2,523 Korean ancestry cases, 76,598 Korean ancestry controls; A is the risk-raising allele in this record (reported letter A)."
      },
      {
        "name": "Liu JZ et al. 2015 genome-wide association study of Crohn's disease (PMID 26192919; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/26192919/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST003044: 5,956 European ancestry cases, 14,927 European ancestry controls; A is the risk-raising allele in this record (reported letter A)."
      },
      {
        "name": "Jung S et al. 2022 genome-wide association study of Crohn's disease (PMID 35512355; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/35512355/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90103738: 1,621 Korean ancestry cases, 4,419 Korean ancestry controls; A is the risk-raising allele in this record (reported letter A)."
      }
    ]
  },
  {
    "rsid": "rs7731626",
    "gene": "ANKRD55",
    "variant_name": "ANKRD55 region variant (rheumatoid arthritis)",
    "effect_allele": "G",
    "impact": "Common variant associated with higher odds of rheumatoid arthritis in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In genome-wide case-control studies the G allele at this ANKRD55-region variant is associated with modestly higher odds of rheumatoid arthritis. The cited studies mainly describe seropositive (ACPA/rheumatoid-factor positive) disease; whether the association holds for seronegative arthritis is not established here. It is not a diagnosis or a personal risk estimate.",
    "do_not_claim": [
      "a rheumatoid arthritis diagnosis",
      "risk of seronegative arthritis (not established by these studies)",
      "a treatment decision",
      "HLA-DRB1 status"
    ],
    "confirm_with": [
      "rheumatoid factor, anti-CCP antibodies, CRP/ESR and a rheumatology assessment if there are joint symptoms"
    ],
    "effect_direction": "risk",
    "raw_dna_limitation": "HLA-DRB1 (not typed here), smoking and other exposures matter more; one variant changes the odds only slightly and cannot show whether arthritis is present.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs7731626 (dbSNP import; GRCh38 5:56148856) forward alleles with global frequency >= 0.001 (A/G; gnomADg:ALL); G is the curated effect allele: it is the allele associated with higher odds of rheumatoid arthritis (mainly seropositive) in every eligible concordant GWAS Catalog V2 record (5 records from 3 publications, no discordant record in the screened trait set; cited PMIDs 39024449, 36333501, 37002690); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "OR",
        "estimate": 1.095,
        "ci_low": 1.068,
        "ci_high": 1.123,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Rheumatoid arthritis and other inflammatory (PheCode 714) (odds ratio converted from the Catalog beta, assuming a log-odds scale; not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "13,760 European ancestry cases, 429,528 European ancestry controls",
        "source_pmid": "39024449",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.257,
        "ci_low": 1.179,
        "ci_high": 1.34,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Rheumatoid arthritis",
        "comparison": "Copies of the other allele",
        "population": "11,025 East Asian ancestry cases, 162,608 East Asian ancestry controls",
        "source_pmid": "36333501",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.111,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Rheumatoid arthritis",
        "comparison": "Copies of the other allele",
        "population": "6,729 European ancestry cases, 370,142 European ancestry controls",
        "source_pmid": "37002690",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs7731626",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs7731626; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Verma A et al. 2024 genome-wide association study of Rheumatoid arthritis and other inflammatory (PheCode 714) (PMID 39024449; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90476228: 13,760 European ancestry cases, 429,528 European ancestry controls; G is the risk-raising allele in this record (reported letter G)."
      },
      {
        "name": "Ishigaki K et al. 2022 genome-wide association study of Rheumatoid arthritis (PMID 36333501; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/36333501/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90132224: 11,025 East Asian ancestry cases, 162,608 East Asian ancestry controls; G is the risk-raising allele in this record (reported letter A)."
      },
      {
        "name": "Zeng Y et al. 2023 genome-wide association study of Rheumatoid arthritis (PMID 37002690; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37002690/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90454274: 6,729 European ancestry cases, 370,142 European ancestry controls; G is the risk-raising allele in this record (reported letter A)."
      }
    ]
  },
  {
    "rsid": "rs2431697",
    "gene": "MIR3142HG",
    "variant_name": "MIR3142HG region variant (systemic lupus erythematosus)",
    "effect_allele": "T",
    "impact": "Common variant associated with higher odds of systemic lupus erythematosus in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In genome-wide case-control studies the T allele at this MIR3142HG-region variant is associated with modestly higher odds of systemic lupus erythematosus (SLE). It is not a diagnosis or a personal risk estimate, and does not apply to other autoimmune diseases.",
    "do_not_claim": [
      "a lupus diagnosis",
      "other autoimmune conditions",
      "a treatment decision"
    ],
    "confirm_with": [
      "ANA, anti-dsDNA, complement and a clinical assessment if lupus is suspected"
    ],
    "effect_direction": "risk",
    "raw_dna_limitation": "Lupus depends on many genes (including HLA, not typed here), sex hormones, infections, sunlight and medicines; one variant changes the odds only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "T"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs2431697 (dbSNP import; GRCh38 5:160452971) forward alleles with global frequency >= 0.001 (C/T; gnomADg:ALL); T is the curated effect allele: it is the allele associated with higher odds of systemic lupus erythematosus in every eligible concordant GWAS Catalog V2 record (2 records from 2 publications, no discordant record in the screened trait set; cited PMIDs 33272962, 26502338); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "OR",
        "estimate": 1.241,
        "ci_low": 1.2,
        "ci_high": 1.28,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Systemic lupus erythematosus",
        "comparison": "Copies of the other allele",
        "population": "13,377 East Asian ancestry cases, 194,993 East Asian ancestry controls",
        "source_pmid": "33272962",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.26,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Systemic lupus erythematosus",
        "comparison": "Copies of the other allele",
        "population": "5,201 European ancestry cases, 9,066 European ancestry controls",
        "source_pmid": "26502338",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs2431697",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs2431697; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Yin X et al. 2020 genome-wide association study of Systemic lupus erythematosus (PMID 33272962; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/33272962/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST011956: 13,377 East Asian ancestry cases, 194,993 East Asian ancestry controls; T is the risk-raising allele in this record (reported letter T)."
      },
      {
        "name": "Bentham J et al. 2015 genome-wide association study of Systemic lupus erythematosus (PMID 26502338; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/26502338/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST003155: 5,201 European ancestry cases, 9,066 European ancestry controls; T is the risk-raising allele in this record (reported letter T)."
      }
    ]
  },
  {
    "rsid": "rs7097397",
    "gene": "WDFY4",
    "variant_name": "WDFY4 region variant (systemic lupus erythematosus)",
    "effect_allele": "G",
    "impact": "Common variant associated with higher odds of systemic lupus erythematosus in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In genome-wide case-control studies the G allele at this WDFY4-region variant is associated with modestly higher odds of systemic lupus erythematosus (SLE). It is not a diagnosis or a personal risk estimate, and does not apply to other autoimmune diseases.",
    "do_not_claim": [
      "a lupus diagnosis",
      "other autoimmune conditions",
      "a treatment decision"
    ],
    "confirm_with": [
      "ANA, anti-dsDNA, complement and a clinical assessment if lupus is suspected"
    ],
    "effect_direction": "risk",
    "raw_dna_limitation": "Lupus depends on many genes (including HLA, not typed here), sex hormones, infections, sunlight and medicines; one variant changes the odds only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs7097397 (dbSNP import; GRCh38 10:48817351) forward alleles with global frequency >= 0.001 (A/G; gnomADg:ALL); G is the curated effect allele: it is the allele associated with higher odds of systemic lupus erythematosus in every eligible concordant GWAS Catalog V2 record (3 records from 3 publications, no discordant record in the screened trait set; cited PMIDs 42581184, 33272962, 26502338); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "OR",
        "estimate": 1.132,
        "ci_low": 1.095,
        "ci_high": 1.169,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Systemic lupus erythematosus (odds ratio converted from the Catalog beta, assuming a log-odds scale; not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "16,491 European ancestry cases, 1,202,106 European ancestry controls",
        "source_pmid": "42581184",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.235,
        "ci_low": 1.19,
        "ci_high": 1.282,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Systemic lupus erythematosus",
        "comparison": "Copies of the other allele",
        "population": "13,377 East Asian ancestry cases, 194,993 East Asian ancestry controls",
        "source_pmid": "33272962",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.2,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Systemic lupus erythematosus",
        "comparison": "Copies of the other allele",
        "population": "5,201 European ancestry cases, 9,066 European ancestry controls",
        "source_pmid": "26502338",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs7097397",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs7097397; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Zhu G et al. 2026 genome-wide association study of Systemic lupus erythematosus (PMID 42581184; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/42581184/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90999828: 16,491 European ancestry cases, 1,202,106 European ancestry controls; G is the risk-raising allele in this record (reported letter A)."
      },
      {
        "name": "Yin X et al. 2020 genome-wide association study of Systemic lupus erythematosus (PMID 33272962; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/33272962/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST011956: 13,377 East Asian ancestry cases, 194,993 East Asian ancestry controls; G is the risk-raising allele in this record (reported letter A)."
      },
      {
        "name": "Bentham J et al. 2015 genome-wide association study of Systemic lupus erythematosus (PMID 26502338; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/26502338/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST003156: 5,201 European ancestry cases, 9,066 European ancestry controls; G is the risk-raising allele in this record (reported letter G)."
      }
    ]
  }
]
```

### 4.3 `longevity_aging_resilience` (1 rows)

```json
[
  {
    "rsid": "rs7705526",
    "gene": "TERT",
    "variant_name": "TERT region variant (leukocyte telomere length)",
    "effect_allele": "A",
    "impact": "Common variant; the A allele is associated with a longer leukocyte telomere length (a trait value) in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In population studies the A allele at this TERT-region variant is associated with longer leukocyte (white-blood-cell) telomere length. Telomere length is a research measure; this variant does not tell you your biological age, lifespan or disease risk.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "biological age or lifespan",
      "disease risk",
      "a reason to buy a telomere test or supplement"
    ],
    "confirm_with": [
      "no clinical test is based on this variant"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Telomere length varies with age, sex, smoking, stress and measurement method; this variant explains a small share and is a research marker only.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "A"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs7705526 (dbSNP import; GRCh38 5:1285859) forward alleles with global frequency >= 0.001 (A/C; gnomADg:ALL); A is the curated effect allele: it is the allele associated with longer leukocyte telomere length in every eligible concordant GWAS Catalog V2 record (4 records from 4 publications, no discordant record in the screened trait set; cited PMIDs 39948438, 31171785, 32109421, 37216007); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.067,
        "ci_low": 0.047,
        "ci_high": 0.087,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Leukocyte telomere length (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "9,598 Hispanic or Latin American individuals",
        "source_pmid": "39948438",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.107,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Leukocyte telomere length (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "16,759 Singaporean Han Chinese ancestry individuals",
        "source_pmid": "31171785",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.082,
        "ci_low": 0.07,
        "ci_high": 0.094,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Leukocyte telomere length (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "78,592 European ancestry individuals",
        "source_pmid": "32109421",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.0767,
        "ci_low": 0.064,
        "ci_high": 0.089,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Leukocyte telomere length (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "62,271 European ancestry individuals",
        "source_pmid": "37216007",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs7705526",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs7705526; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Wen S et al. 2025 genome-wide association study of Leukocyte telomere length (PMID 39948438; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39948438/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90558264: 9,598 Hispanic or Latin American individuals; A is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Dorajoo R et al. 2019 genome-wide association study of Leukocyte telomere length (PMID 31171785; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/31171785/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST008366: 16,759 Singaporean Han Chinese ancestry individuals; A is the higher allele in this record (reported letter C)."
      },
      {
        "name": "Li C et al. 2020 genome-wide association study of Leukocyte telomere length (PMID 32109421; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/32109421/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST009856: 78,592 European ancestry individuals; A is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Allaire P et al. 2023 genome-wide association study of Leukocyte telomere length (PMID 37216007; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37216007/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90278198: 62,271 European ancestry individuals; A is the higher allele in this record (reported letter A)."
      }
    ]
  }
]
```

### 4.4 `thyroid_autoimmune` (7 rows)

```json
[
  {
    "rsid": "rs13059321",
    "gene": "RPS17P9, TRH",
    "variant_name": "RPS17P9, TRH region variant (thyroxine level)",
    "effect_allele": "A",
    "impact": "Common variant; the A allele is associated with a higher blood thyroxine (T4) level in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In population studies the A allele at this RPS17P9, TRH-region variant is associated with a slightly higher blood thyroxine (T4) level. The cited studies are in South Asian and Chinese cohorts; the effect is small and does not diagnose thyroid disease or give your T4.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a thyroid diagnosis or thyroid function",
      "a thyroxine level",
      "a reason to start, stop or change thyroid medicine"
    ],
    "confirm_with": [
      "TSH with free T4 blood tests, interpreted by a clinician"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Thyroxine levels change with thyroid disease, medicines, binding-protein changes, pregnancy and illness; this common variant has a small effect and was found in non-European cohorts.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "A"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs13059321 (dbSNP import; GRCh38 3:129987798) forward alleles with global frequency >= 0.001 (A/C; gnomADg:ALL); A is the curated effect allele: it is the allele associated with higher blood thyroxine (T4) level in every eligible concordant GWAS Catalog V2 record (2 records from 2 publications, no discordant record in the screened trait set; cited PMIDs 42509370, 39414775); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.0425,
        "ci_low": 0.027,
        "ci_high": 0.058,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Free thyroxine in pregnancy (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "72,569 Chinese ancestry individuals",
        "source_pmid": "42509370",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.057,
        "ci_low": 0.041,
        "ci_high": 0.073,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "T4 levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "38,000 South Asian ancestry individuals",
        "source_pmid": "39414775",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs13059321",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs13059321; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Liu S et al. 2026 genome-wide association study of Free thyroxine in pregnancy (PMID 42509370; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/42509370/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90837242: 72,569 Chinese ancestry individuals; A is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Jacobs BM et al. 2024 genome-wide association study of T4 levels (PMID 39414775; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39414775/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90448630: 38,000 South Asian ancestry individuals; A is the higher allele in this record (reported letter A)."
      }
    ]
  },
  {
    "rsid": "rs3184504",
    "gene": "ATXN2, SH2B3",
    "variant_name": "ATXN2, SH2B3 region variant (hypothyroidism; multi-trait locus)",
    "effect_allele": "T",
    "impact": "Common variant associated with higher odds of hypothyroidism; direction is not established here for other conditions at this locus",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "Population studies link the T allele at this ATXN2, SH2B3-region variant to modestly higher odds of hypothyroidism (underactive thyroid) in large population studies of the conditions listed in the effect evidence. Other conditions and blood measures also map to this locus, but direction is not established here. It is research context, not a diagnosis or personal risk estimate.",
    "do_not_claim": [
      "an autoimmune or thyroid diagnosis",
      "thyroid antibody status",
      "a reason to start or stop treatment",
      "HLA type or full autoimmune risk"
    ],
    "confirm_with": [
      "TSH, free T4 and thyroid antibodies (TPO, TSH-receptor antibody) if there are symptoms or abnormal results",
      "symptoms, autoantibodies and specialist review"
    ],
    "effect_direction": "context_dependent",
    "raw_dna_limitation": "Autoimmune conditions depend on many genes (including HLA, which this array result does not type), sex, iodine, smoking, infections and pregnancy; one variant changes the odds only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "T"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs3184504 (dbSNP import; GRCh38 12:111446804) forward alleles with global frequency >= 0.001 (C/T; gnomADg:ALL); T is the curated effect allele: it is the allele associated with higher odds of hypothyroidism in every eligible concordant GWAS Catalog V2 record (9 records from 6 publications, no discordant record in the screened trait set; cited PMIDs 39024449, 39067062, 36093044, 39789286); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "OR",
        "estimate": 1.164,
        "ci_low": 1.116,
        "ci_high": 1.209,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Hypothyroidism NOS (PheCode 244.4) (odds ratio converted from the Catalog beta, assuming a log-odds scale; not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "5,823 Hispanic or Latin American cases, 52,964 Hispanic or Latin American controls",
        "source_pmid": "39024449",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.2,
        "ci_low": 1.18,
        "ci_high": 1.22,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Hypothyroidism",
        "comparison": "Copies of the other allele",
        "population": "58,783 European ancestry cases, 633,203 European ancestry controls",
        "source_pmid": "39067062",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.212,
        "ci_low": 1.197,
        "ci_high": 1.234,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Hypothyroidism (odds ratio converted from the Catalog beta, assuming a log-odds scale; not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "51,194 European ancestry cases, 443,383 European ancestry controls",
        "source_pmid": "36093044",
        "verification_status": "unverified"
      },
      {
        "measure": "OR",
        "estimate": 1.221,
        "ci_low": 1.197,
        "ci_high": 1.246,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Hypothyroidism (odds ratio converted from the Catalog beta, assuming a log-odds scale; not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "394,626 European ancestry individuals",
        "source_pmid": "39789286",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs3184504",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs3184504; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Verma A et al. 2024 genome-wide association study of Hypothyroidism NOS (PheCode 244.4) (PMID 39024449; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90475651: 5,823 Hispanic or Latin American cases, 52,964 Hispanic or Latin American controls; T is the risk-raising allele in this record (reported letter T)."
      },
      {
        "name": "Figueredo J et al. 2024 genome-wide association study of Hypothyroidism (PMID 39067062; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39067062/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90319320: 58,783 European ancestry cases, 633,203 European ancestry controls; T is the risk-raising allele in this record (reported letter T)."
      },
      {
        "name": "Mathieu S et al. 2022 genome-wide association study of Hypothyroidism (PMID 36093044; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/36093044/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90204167: 51,194 European ancestry cases, 443,383 European ancestry controls; T is the risk-raising allele in this record (reported letter T)."
      },
      {
        "name": "Loya H et al. 2025 genome-wide association study of Hypothyroidism (PMID 39789286; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39789286/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90468138: 394,626 European ancestry individuals; T is the risk-raising allele in this record (reported letter C)."
      }
    ]
  },
  {
    "rsid": "rs10748781",
    "gene": "LINC01475",
    "variant_name": "LINC01475 region variant (TSH level)",
    "effect_allele": "C",
    "impact": "Common variant; the C allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In population studies of people not selected for thyroid disease, the C allele at this LINC01475-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a thyroid diagnosis or thyroid function",
      "a TSH level",
      "a reason to start, stop or change thyroid medicine"
    ],
    "confirm_with": [
      "TSH with free T4 blood tests, interpreted by a clinician"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "TSH changes with thyroid disease, medicines, biotin supplements, illness, pregnancy and time of day; this common variant moves the typical level only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "C"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs10748781 (dbSNP import; GRCh38 10:99523573) forward alleles with global frequency >= 0.001 (A/C; gnomADg:ALL); C is the curated effect allele: it is the allele associated with higher blood TSH (thyroid-stimulating hormone) level in every eligible concordant GWAS Catalog V2 record (6 records from 6 publications, no discordant record in the screened trait set; cited PMIDs 42509370, 41238958, 37872160, 40436827); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.0443,
        "ci_low": 0.027,
        "ci_high": 0.062,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone in pregnancy (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "73,346 Chinese ancestry individuals",
        "source_pmid": "42509370",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.059,
        "ci_low": 0.055,
        "ci_high": 0.063,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "482,873 European ancestry individuals",
        "source_pmid": "41238958",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.0524,
        "ci_low": 0.047,
        "ci_high": 0.058,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "247,107 European ancestry individuals",
        "source_pmid": "37872160",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.0673,
        "ci_low": 0.059,
        "ci_high": 0.076,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid-stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "153,950 Korean ancestry individuals",
        "source_pmid": "40436827",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs10748781",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs10748781; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Liu S et al. 2026 genome-wide association study of Thyroid stimulating hormone in pregnancy (PMID 42509370; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/42509370/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90837315: 73,346 Chinese ancestry individuals; C is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Rand SA et al. 2025 genome-wide association study of Thyroid stimulating hormone levels (PMID 41238958; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/41238958/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90572789: 482,873 European ancestry individuals; C is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Williams AT et al. 2023 genome-wide association study of Thyroid stimulating hormone levels (PMID 37872160; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37872160/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90296333: 247,107 European ancestry individuals; C is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Jee YH et al. 2025 genome-wide association study of Thyroid-stimulating hormone levels (PMID 40436827; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90662868: 153,950 Korean ancestry individuals; C is the higher allele in this record (reported letter C)."
      }
    ]
  },
  {
    "rsid": "rs10799824",
    "gene": "MICOS10",
    "variant_name": "MICOS10 region variant (TSH level)",
    "effect_allele": "G",
    "impact": "Common variant; the G allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In population studies of people not selected for thyroid disease, the G allele at this MICOS10-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a thyroid diagnosis or thyroid function",
      "a TSH level",
      "a reason to start, stop or change thyroid medicine"
    ],
    "confirm_with": [
      "TSH with free T4 blood tests, interpreted by a clinician"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "TSH changes with thyroid disease, medicines, biotin supplements, illness, pregnancy and time of day; this common variant moves the typical level only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs10799824 (dbSNP import; GRCh38 1:19514680) forward alleles with global frequency >= 0.001 (A/G; gnomADg:ALL); G is the curated effect allele: it is the allele associated with higher blood TSH (thyroid-stimulating hormone) level in every eligible concordant GWAS Catalog V2 record (4 records from 4 publications, no discordant record in the screened trait set; cited PMIDs 39414775, 23408906, 37872160, 40436827); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.134,
        "ci_low": 0.11,
        "ci_high": 0.16,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "38,000 South Asian ancestry individuals",
        "source_pmid": "39414775",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.099,
        "ci_low": 0.066,
        "ci_high": 0.132,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "up to 14,459 European ancestry females, up to 10,936 European ancestry males, up to 433 Old Order Amish females, up to 592 Old Order Amish males",
        "source_pmid": "23408906",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.1235,
        "ci_low": 0.12,
        "ci_high": 0.13,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "247,107 European ancestry individuals",
        "source_pmid": "37872160",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.1375,
        "ci_low": 0.13,
        "ci_high": 0.15,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid-stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "153,950 Korean ancestry individuals",
        "source_pmid": "40436827",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs10799824",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs10799824; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Jacobs BM et al. 2024 genome-wide association study of Thyroid stimulating hormone levels (PMID 39414775; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39414775/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90448634: 38,000 South Asian ancestry individuals; G is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Porcu E et al. 2013 genome-wide association study of Thyroid hormone levels (PMID 23408906; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/23408906/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST001856: up to 14,459 European ancestry females, up to 10,936 European ancestry males, up to 433 Old Order Amish female; G is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Williams AT et al. 2023 genome-wide association study of Thyroid stimulating hormone levels (PMID 37872160; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37872160/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90296333: 247,107 European ancestry individuals; G is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Jee YH et al. 2025 genome-wide association study of Thyroid-stimulating hormone levels (PMID 40436827; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90662868: 153,950 Korean ancestry individuals; G is the higher allele in this record (reported letter A)."
      }
    ]
  },
  {
    "rsid": "rs13015993",
    "gene": "TESHL",
    "variant_name": "TESHL region variant (TSH level)",
    "effect_allele": "A",
    "impact": "Common variant; the A allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In population studies of people not selected for thyroid disease, the A allele at this TESHL-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a thyroid diagnosis or thyroid function",
      "a TSH level",
      "a reason to start, stop or change thyroid medicine"
    ],
    "confirm_with": [
      "TSH with free T4 blood tests, interpreted by a clinician"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "TSH changes with thyroid disease, medicines, biotin supplements, illness, pregnancy and time of day; this common variant moves the typical level only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "G",
      "A"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs13015993 (dbSNP import; GRCh38 2:216760800) forward alleles with global frequency >= 0.001 (A/G; gnomADg:ALL); A is the curated effect allele: it is the allele associated with higher blood TSH (thyroid-stimulating hormone) level in every eligible concordant GWAS Catalog V2 record (2 records from 2 publications, no discordant record in the screened trait set; cited PMIDs 39414775, 23408906); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.089,
        "ci_low": 0.073,
        "ci_high": 0.105,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "38,000 South Asian ancestry individuals",
        "source_pmid": "39414775",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.095,
        "ci_low": 0.066,
        "ci_high": 0.124,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "up to 14,459 European ancestry females, up to 10,936 European ancestry males, up to 433 Old Order Amish females, up to 592 Old Order Amish males",
        "source_pmid": "23408906",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs13015993",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs13015993; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Jacobs BM et al. 2024 genome-wide association study of Thyroid stimulating hormone levels (PMID 39414775; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39414775/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90448634: 38,000 South Asian ancestry individuals; A is the higher allele in this record (reported letter G)."
      },
      {
        "name": "Porcu E et al. 2013 genome-wide association study of Thyroid hormone levels (PMID 23408906; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/23408906/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST001856: up to 14,459 European ancestry females, up to 10,936 European ancestry males, up to 433 Old Order Amish female; A is the higher allele in this record (reported letter A)."
      }
    ]
  },
  {
    "rsid": "rs3813582",
    "gene": "LINC01229, MAFTRR",
    "variant_name": "LINC01229, MAFTRR region variant (TSH level)",
    "effect_allele": "T",
    "impact": "Common variant; the T allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In population studies of people not selected for thyroid disease, the T allele at this LINC01229, MAFTRR-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a thyroid diagnosis or thyroid function",
      "a TSH level",
      "a reason to start, stop or change thyroid medicine"
    ],
    "confirm_with": [
      "TSH with free T4 blood tests, interpreted by a clinician"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "TSH changes with thyroid disease, medicines, biotin supplements, illness, pregnancy and time of day; this common variant moves the typical level only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "T"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs3813582 (dbSNP import; GRCh38 16:79715456) forward alleles with global frequency >= 0.001 (C/T; gnomADg:ALL); T is the curated effect allele: it is the allele associated with higher blood TSH (thyroid-stimulating hormone) level in every eligible concordant GWAS Catalog V2 record (2 records from 2 publications, no discordant record in the screened trait set; cited PMIDs 40436827, 23408906); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.1264,
        "ci_low": 0.12,
        "ci_high": 0.14,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid-stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "153,950 Korean ancestry individuals",
        "source_pmid": "40436827",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.115,
        "ci_low": 0.088,
        "ci_high": 0.142,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "up to 14,459 European ancestry females, up to 10,936 European ancestry males, up to 433 Old Order Amish females, up to 592 Old Order Amish males",
        "source_pmid": "23408906",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs3813582",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs3813582; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Jee YH et al. 2025 genome-wide association study of Thyroid-stimulating hormone levels (PMID 40436827; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90662868: 153,950 Korean ancestry individuals; T is the higher allele in this record (reported letter C)."
      },
      {
        "name": "Porcu E et al. 2013 genome-wide association study of Thyroid hormone levels (PMID 23408906; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/23408906/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST001856: up to 14,459 European ancestry females, up to 10,936 European ancestry males, up to 433 Old Order Amish female; T is the higher allele in this record (reported letter T)."
      }
    ]
  },
  {
    "rsid": "rs7955258",
    "gene": "B4GALNT3",
    "variant_name": "B4GALNT3 region variant (TSH level)",
    "effect_allele": "G",
    "impact": "Common variant; the G allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "In population studies of people not selected for thyroid disease, the G allele at this B4GALNT3-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine.",
    "clinical_semantics": {
      "interpretation_class": "trait_context",
      "inheritance_model": "unknown",
      "clinical_state": "not_applicable"
    },
    "do_not_claim": [
      "a thyroid diagnosis or thyroid function",
      "a TSH level",
      "a reason to start, stop or change thyroid medicine"
    ],
    "confirm_with": [
      "TSH with free T4 blood tests, interpreted by a clinician"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "TSH changes with thyroid disease, medicines, biotin supplements, illness, pregnancy and time of day; this common variant moves the typical level only slightly.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "Ensembl REST variation record rs7955258 (dbSNP import; GRCh38 12:461781) forward alleles with global frequency >= 0.001 (A/G; gnomADg:ALL); G is the curated effect allele: it is the allele associated with higher blood TSH (thyroid-stimulating hormone) level in every eligible concordant GWAS Catalog V2 record (4 records from 4 publications, no discordant record in the screened trait set; cited PMIDs 39414775, 41238958, 37872160, 40436827); records that name the opposite-strand letter were mapped by complement. Non-palindromic site, so the strand is unambiguous.",
    "effect_evidence": [
      {
        "measure": "beta",
        "estimate": 0.069,
        "ci_low": 0.055,
        "ci_high": 0.083,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "38,000 South Asian ancestry individuals",
        "source_pmid": "39414775",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.041,
        "ci_low": 0.037,
        "ci_high": 0.045,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "482,873 European ancestry individuals",
        "source_pmid": "41238958",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.0477,
        "ci_low": 0.043,
        "ci_high": 0.053,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "247,107 European ancestry individuals",
        "source_pmid": "37872160",
        "verification_status": "unverified"
      },
      {
        "measure": "beta",
        "estimate": 0.0505,
        "ci_low": 0.043,
        "ci_high": 0.058,
        "contrast": "per_copy",
        "inheritance_model": "additive",
        "phenotype": "Thyroid-stimulating hormone levels (effect size on the Catalog's unspecified 'unit' scale; scale not checked in the paper)",
        "comparison": "Copies of the other allele",
        "population": "153,950 Korean ancestry individuals",
        "source_pmid": "40436827",
        "verification_status": "unverified"
      }
    ],
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs7955258",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped Catalog page for rs7955258; the associations used here were pulled through the Catalog REST API v2 and checked for effect-allele direction. Catalog associations are population evidence, not an individual risk estimate."
      },
      {
        "name": "Jacobs BM et al. 2024 genome-wide association study of Thyroid stimulating hormone levels (PMID 39414775; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/39414775/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90448634: 38,000 South Asian ancestry individuals; G is the higher allele in this record (reported letter G)."
      },
      {
        "name": "Rand SA et al. 2025 genome-wide association study of Thyroid stimulating hormone levels (PMID 41238958; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/41238958/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90572789: 482,873 European ancestry individuals; G is the higher allele in this record (reported letter G)."
      },
      {
        "name": "Williams AT et al. 2023 genome-wide association study of Thyroid stimulating hormone levels (PMID 37872160; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37872160/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90296333: 247,107 European ancestry individuals; G is the higher allele in this record (reported letter A)."
      },
      {
        "name": "Jee YH et al. 2025 genome-wide association study of Thyroid-stimulating hormone levels (PMID 40436827; title not retrieved)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed GWAS",
        "conflict_of_interest": "Review the paper’s disclosed funding and competing interests",
        "notes": "Catalog GCST90662868: 153,950 Korean ancestry individuals; G is the higher allele in this record (reported letter G)."
      }
    ]
  }
]
```

### 4.x Proposed `layperson_translations.json` entries

Append to the `translations` array (the integrator should place the rsIDs in the matching `translation_groups` if the file requires it):

```json
[
  {
    "rsid": "rs3820282",
    "simpleImpact": "Common variant linked to slightly higher odds of uterine fibroids.",
    "simpleMeaning": "The T allele is linked to slightly higher odds of uterine fibroids in large studies. It does not mean you have fibroids or will develop symptoms.",
    "plainTitle": "Uterine-fibroid locus (WNT4)",
    "signal": "Small increase in population odds of fibroids.",
    "whyItMatters": "Only an exam or imaging shows whether fibroids are present.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Discuss heavy bleeding, pain or pressure symptoms with a clinician; this result does not need action by itself."
  },
  {
    "rsid": "rs10453225",
    "simpleImpact": "Common variant linked to a slightly higher age-at-first-period trait value (a later first period).",
    "simpleMeaning": "The G allele is linked to a slightly higher age-at-first-period trait value (a later first period) in large studies. It does not tell you when yours happened, whether puberty was early or late, or anything about fertility.",
    "plainTitle": "Age-at-first-period locus (LINC01505)",
    "signal": "Small shift in the average age at first period.",
    "whyItMatters": "Age at first period is shaped by nutrition, health and many genes; DNA cannot tell you when it occurred.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with your own history; a clinician can review puberty timing if there is a concern."
  },
  {
    "rsid": "rs1400974",
    "simpleImpact": "Common variant linked to a slightly higher age-at-first-period trait value (a later first period).",
    "simpleMeaning": "The A allele is linked to a slightly higher age-at-first-period trait value (a later first period) in large studies. It does not tell you when yours happened, whether puberty was early or late, or anything about fertility.",
    "plainTitle": "Age-at-first-period locus (PLCL1, RNU7-147P)",
    "signal": "Small shift in the average age at first period.",
    "whyItMatters": "Age at first period is shaped by nutrition, health and many genes; DNA cannot tell you when it occurred.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with your own history; a clinician can review puberty timing if there is a concern."
  },
  {
    "rsid": "rs7759938",
    "simpleImpact": "Common variant linked to a slightly higher age-at-first-period trait value (a later first period).",
    "simpleMeaning": "The C allele is linked to a slightly higher age-at-first-period trait value (a later first period) in large studies. It does not tell you when yours happened, whether puberty was early or late, or anything about fertility.",
    "plainTitle": "Age-at-first-period locus (LIN28B-AS1)",
    "signal": "Small shift in the average age at first period.",
    "whyItMatters": "Age at first period is shaped by nutrition, health and many genes; DNA cannot tell you when it occurred.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with your own history; a clinician can review puberty timing if there is a concern."
  },
  {
    "rsid": "rs2277339",
    "simpleImpact": "Common variant linked to a slightly higher age-at-natural-menopause trait value (later menopause).",
    "simpleMeaning": "The T allele is linked to a slightly higher age-at-natural-menopause trait value (later menopause) in large studies. It does not predict when you will reach menopause or tell you about fertility.",
    "plainTitle": "Age-at-menopause locus (HSD17B6, PRIM1)",
    "signal": "Small shift in the average age at natural menopause.",
    "whyItMatters": "Menopause timing depends on many genes and life factors; DNA cannot tell you when it will happen.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with your own menstrual history; talk to a clinician about symptoms or concerns."
  },
  {
    "rsid": "rs3764147",
    "simpleImpact": "Common variant linked to slightly higher odds of Crohn disease.",
    "simpleMeaning": "The G allele is linked to slightly higher odds of Crohn disease in large studies. It does not mean you have or will develop it.",
    "plainTitle": "Crohn disease locus (LACC1)",
    "signal": "Small increase in population odds of Crohn disease.",
    "whyItMatters": "Only symptoms, stool tests, endoscopy and clinical assessment show Crohn disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Discuss persistent bowel symptoms with a clinician; this result does not need action by itself."
  },
  {
    "rsid": "rs56167332",
    "simpleImpact": "Common variant linked to slightly higher odds of Crohn disease.",
    "simpleMeaning": "The A allele is linked to slightly higher odds of Crohn disease in large studies. It does not mean you have or will develop it.",
    "plainTitle": "Crohn disease locus (IL12B-AS1)",
    "signal": "Small increase in population odds of Crohn disease.",
    "whyItMatters": "Only symptoms, stool tests, endoscopy and clinical assessment show Crohn disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Discuss persistent bowel symptoms with a clinician; this result does not need action by itself."
  },
  {
    "rsid": "rs7731626",
    "simpleImpact": "Common variant linked to slightly higher odds of rheumatoid arthritis.",
    "simpleMeaning": "The G allele is linked to slightly higher odds of rheumatoid arthritis (mainly the antibody-positive form) in large studies. It does not mean you have or will develop it.",
    "plainTitle": "Rheumatoid arthritis locus (ANKRD55)",
    "signal": "Small increase in population odds of rheumatoid arthritis.",
    "whyItMatters": "Only symptoms, antibody tests and clinical assessment show arthritis.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Discuss persistent joint pain or swelling with a clinician; this result does not need action by itself."
  },
  {
    "rsid": "rs2431697",
    "simpleImpact": "Common variant linked to slightly higher odds of lupus.",
    "simpleMeaning": "The T allele is linked to slightly higher odds of systemic lupus erythematosus in large studies. It does not mean you have or will develop lupus.",
    "plainTitle": "Lupus (SLE) locus (MIR3142HG)",
    "signal": "Small increase in population odds of lupus.",
    "whyItMatters": "Only symptoms, antibody tests and clinical assessment show lupus.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Discuss persistent unexplained symptoms with a clinician; this result does not need action by itself."
  },
  {
    "rsid": "rs7097397",
    "simpleImpact": "Common variant linked to slightly higher odds of lupus.",
    "simpleMeaning": "The G allele is linked to slightly higher odds of systemic lupus erythematosus in large studies. It does not mean you have or will develop lupus.",
    "plainTitle": "Lupus (SLE) locus (WDFY4)",
    "signal": "Small increase in population odds of lupus.",
    "whyItMatters": "Only symptoms, antibody tests and clinical assessment show lupus.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Discuss persistent unexplained symptoms with a clinician; this result does not need action by itself."
  },
  {
    "rsid": "rs7705526",
    "simpleImpact": "Common variant linked to slightly longer white-blood-cell telomere length (a trait value).",
    "simpleMeaning": "The A allele is linked to slightly longer white-blood-cell telomere length (a trait value) in large studies. It does not tell you your biological age or lifespan.",
    "plainTitle": "Telomere-length locus (TERT)",
    "signal": "Small increase in average telomere length.",
    "whyItMatters": "Telomere length is a research measure and does not predict an individual outcome.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "No action is needed; this is research context only."
  },
  {
    "rsid": "rs13059321",
    "simpleImpact": "Common variant linked to slightly higher thyroxine (T4) levels.",
    "simpleMeaning": "The A allele is linked to a slightly higher blood thyroxine level in large studies, mainly in South Asian and Chinese cohorts. It does not tell you your T4.",
    "plainTitle": "Thyroxine level locus (RPS17P9, TRH)",
    "signal": "Small increase in measured thyroxine.",
    "whyItMatters": "A blood test, not DNA, shows your actual thyroid hormone levels.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with measured TSH and free T4 and any symptoms."
  },
  {
    "rsid": "rs3184504",
    "simpleImpact": "Common variant linked to slightly higher odds of hypothyroidism.",
    "simpleMeaning": "The T allele is linked to slightly higher odds of hypothyroidism in large studies. Other conditions also map to this locus, but direction is not established here. It does not diagnose any condition.",
    "plainTitle": "Hypothyroidism-linked locus (ATXN2, SH2B3)",
    "signal": "Small increase in population odds of hypothyroidism.",
    "whyItMatters": "This locus is multi-trait and associations differ by condition and population; it does not diagnose or predict an individual outcome.",
    "direction": "context",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with symptoms, blood tests and health history."
  },
  {
    "rsid": "rs10748781",
    "simpleImpact": "Common variant linked to slightly higher TSH levels.",
    "simpleMeaning": "The C allele is linked to a slightly higher blood TSH level in large studies. It does not tell you your TSH or whether your thyroid works normally.",
    "plainTitle": "TSH level locus (LINC01475)",
    "signal": "Small increase in measured TSH.",
    "whyItMatters": "A blood test, not DNA, shows your actual TSH and thyroid function.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with measured TSH and free T4 and any symptoms."
  },
  {
    "rsid": "rs10799824",
    "simpleImpact": "Common variant linked to slightly higher TSH levels.",
    "simpleMeaning": "The G allele is linked to a slightly higher blood TSH level in large studies. It does not tell you your TSH or whether your thyroid works normally.",
    "plainTitle": "TSH level locus (MICOS10)",
    "signal": "Small increase in measured TSH.",
    "whyItMatters": "A blood test, not DNA, shows your actual TSH and thyroid function.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with measured TSH and free T4 and any symptoms."
  },
  {
    "rsid": "rs13015993",
    "simpleImpact": "Common variant linked to slightly higher TSH levels.",
    "simpleMeaning": "The A allele is linked to a slightly higher blood TSH level in large studies. It does not tell you your TSH or whether your thyroid works normally.",
    "plainTitle": "TSH level locus (TESHL)",
    "signal": "Small increase in measured TSH.",
    "whyItMatters": "A blood test, not DNA, shows your actual TSH and thyroid function.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with measured TSH and free T4 and any symptoms."
  },
  {
    "rsid": "rs3813582",
    "simpleImpact": "Common variant linked to slightly higher TSH levels.",
    "simpleMeaning": "The T allele is linked to a slightly higher blood TSH level in large studies. It does not tell you your TSH or whether your thyroid works normally.",
    "plainTitle": "TSH level locus (LINC01229, MAFTRR)",
    "signal": "Small increase in measured TSH.",
    "whyItMatters": "A blood test, not DNA, shows your actual TSH and thyroid function.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with measured TSH and free T4 and any symptoms."
  },
  {
    "rsid": "rs7955258",
    "simpleImpact": "Common variant linked to slightly higher TSH levels.",
    "simpleMeaning": "The G allele is linked to a slightly higher blood TSH level in large studies. It does not tell you your TSH or whether your thyroid works normally.",
    "plainTitle": "TSH level locus (B4GALNT3)",
    "signal": "Small increase in measured TSH.",
    "whyItMatters": "A blood test, not DNA, shows your actual TSH and thyroid function.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this signal with measured TSH and free T4 and any symptoms."
  }
]
```

### 4.y Proposed `discovery_catalog.json` rows

`pnpm run audit:resources` fails without these (it reports missing discovery rows for curated pack rsIDs). Append to the `markers` array of both copies:

```json
[
  {
    "rsid": "rs3820282",
    "gene": "WNT4",
    "category": "hormones_reproductive",
    "name": "WNT4 region variant (uterine fibroids)",
    "risk_allele": "T",
    "impact": "Common variant associated with higher odds of uterine fibroids in population studies",
    "description": "In large genome-wide case-control studies of uterine fibroids (leiomyoma), the T allele at this WNT4-region variant is associated with modestly higher odds of having fibroids. This is a population-level association, not a diagnosis, and does not say whether you have fibroids, how large they are or whether they cause symptoms."
  },
  {
    "rsid": "rs10453225",
    "gene": "LINC01505",
    "category": "hormones_reproductive",
    "name": "LINC01505 region variant (age at first period)",
    "risk_allele": "G",
    "impact": "Common variant; the G allele is associated with a higher age at first period (a later-menarche trait value) in population studies",
    "description": "In large genome-wide studies of age at first period, the G allele at this LINC01505-region variant is associated with a later age at menarche, by a small amount per copy. The effect does not tell you when your own first period happened, whether puberty was early or late, or anything about fertility or later hormone health."
  },
  {
    "rsid": "rs1400974",
    "gene": "PLCL1, RNU7-147P",
    "category": "hormones_reproductive",
    "name": "PLCL1, RNU7-147P region variant (age at first period)",
    "risk_allele": "A",
    "impact": "Common variant; the A allele is associated with a higher age at first period (a later-menarche trait value) in population studies",
    "description": "In large genome-wide studies of age at first period, the A allele at this PLCL1, RNU7-147P-region variant is associated with a later age at menarche, by a small amount per copy. The effect does not tell you when your own first period happened, whether puberty was early or late, or anything about fertility or later hormone health."
  },
  {
    "rsid": "rs7759938",
    "gene": "LIN28B-AS1",
    "category": "hormones_reproductive",
    "name": "LIN28B-AS1 region variant (age at first period)",
    "risk_allele": "C",
    "impact": "Common variant; the C allele is associated with a higher age at first period (a later-menarche trait value) in population studies",
    "description": "In large genome-wide studies of age at first period, the C allele at this LIN28B-AS1-region variant is associated with a later age at menarche, by a small amount per copy. The effect does not tell you when your own first period happened, whether puberty was early or late, or anything about fertility or later hormone health."
  },
  {
    "rsid": "rs2277339",
    "gene": "HSD17B6, PRIM1",
    "category": "hormones_reproductive",
    "name": "HSD17B6, PRIM1 region variant (age at natural menopause)",
    "risk_allele": "T",
    "impact": "Common variant; the T allele is associated with a higher age at natural menopause (a later-menopause trait value) in population studies",
    "description": "In large genome-wide studies, the T allele at this HSD17B6, PRIM1-region variant is associated with a later age at natural menopause, by a small amount per copy. It does not predict when you will reach menopause, whether menopause has occurred, premature ovarian insufficiency or fertility."
  },
  {
    "rsid": "rs3764147",
    "gene": "LACC1",
    "category": "immune_autoimmune_general",
    "name": "LACC1 region variant (Crohn disease)",
    "risk_allele": "G",
    "impact": "Common variant associated with higher odds of Crohn disease in population studies",
    "description": "In genome-wide case-control studies the G allele at this LACC1-region variant is associated with modestly higher odds of Crohn disease. The evidence is specific to Crohn disease (not ulcerative colitis or other bowel conditions); it is not a diagnosis or a personal risk estimate."
  },
  {
    "rsid": "rs56167332",
    "gene": "IL12B-AS1",
    "category": "immune_autoimmune_general",
    "name": "IL12B-AS1 region variant (Crohn disease)",
    "risk_allele": "A",
    "impact": "Common variant associated with higher odds of Crohn disease in population studies",
    "description": "In genome-wide case-control studies the A allele at this IL12B-AS1-region variant is associated with modestly higher odds of Crohn disease. The evidence is specific to Crohn disease (not ulcerative colitis or other bowel conditions); it is not a diagnosis or a personal risk estimate."
  },
  {
    "rsid": "rs7731626",
    "gene": "ANKRD55",
    "category": "immune_autoimmune_general",
    "name": "ANKRD55 region variant (rheumatoid arthritis)",
    "risk_allele": "G",
    "impact": "Common variant associated with higher odds of rheumatoid arthritis in population studies",
    "description": "In genome-wide case-control studies the G allele at this ANKRD55-region variant is associated with modestly higher odds of rheumatoid arthritis. The cited studies mainly describe seropositive (ACPA/rheumatoid-factor positive) disease; whether the association holds for seronegative arthritis is not established here. It is not a diagnosis or a personal risk estimate."
  },
  {
    "rsid": "rs2431697",
    "gene": "MIR3142HG",
    "category": "immune_autoimmune_general",
    "name": "MIR3142HG region variant (systemic lupus erythematosus)",
    "risk_allele": "T",
    "impact": "Common variant associated with higher odds of systemic lupus erythematosus in population studies",
    "description": "In genome-wide case-control studies the T allele at this MIR3142HG-region variant is associated with modestly higher odds of systemic lupus erythematosus (SLE). It is not a diagnosis or a personal risk estimate, and does not apply to other autoimmune diseases."
  },
  {
    "rsid": "rs7097397",
    "gene": "WDFY4",
    "category": "immune_autoimmune_general",
    "name": "WDFY4 region variant (systemic lupus erythematosus)",
    "risk_allele": "G",
    "impact": "Common variant associated with higher odds of systemic lupus erythematosus in population studies",
    "description": "In genome-wide case-control studies the G allele at this WDFY4-region variant is associated with modestly higher odds of systemic lupus erythematosus (SLE). It is not a diagnosis or a personal risk estimate, and does not apply to other autoimmune diseases."
  },
  {
    "rsid": "rs7705526",
    "gene": "TERT",
    "category": "longevity_aging_resilience",
    "name": "TERT region variant (leukocyte telomere length)",
    "risk_allele": "A",
    "impact": "Common variant; the A allele is associated with a longer leukocyte telomere length (a trait value) in population studies",
    "description": "In population studies the A allele at this TERT-region variant is associated with longer leukocyte (white-blood-cell) telomere length. Telomere length is a research measure; this variant does not tell you your biological age, lifespan or disease risk."
  },
  {
    "rsid": "rs13059321",
    "gene": "RPS17P9, TRH",
    "category": "thyroid_autoimmune",
    "name": "RPS17P9, TRH region variant (thyroxine level)",
    "risk_allele": "A",
    "impact": "Common variant; the A allele is associated with a higher blood thyroxine (T4) level in population studies",
    "description": "In population studies the A allele at this RPS17P9, TRH-region variant is associated with a slightly higher blood thyroxine (T4) level. The cited studies are in South Asian and Chinese cohorts; the effect is small and does not diagnose thyroid disease or give your T4."
  },
  {
    "rsid": "rs3184504",
    "gene": "ATXN2, SH2B3",
    "category": "thyroid_autoimmune",
    "name": "ATXN2, SH2B3 region variant (hypothyroidism; multi-trait locus)",
    "risk_allele": "T",
    "impact": "Common variant associated with higher odds of hypothyroidism; direction is not established here for other conditions at this locus",
    "description": "Population studies link the T allele at this ATXN2, SH2B3-region variant to modestly higher odds of hypothyroidism (underactive thyroid) in large population studies of the conditions listed in the effect evidence. Other conditions and blood measures also map to this locus, but direction is not established here. It is research context, not a diagnosis or personal risk estimate."
  },
  {
    "rsid": "rs10748781",
    "gene": "LINC01475",
    "category": "thyroid_autoimmune",
    "name": "LINC01475 region variant (TSH level)",
    "risk_allele": "C",
    "impact": "Common variant; the C allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "description": "In population studies of people not selected for thyroid disease, the C allele at this LINC01475-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine."
  },
  {
    "rsid": "rs10799824",
    "gene": "MICOS10",
    "category": "thyroid_autoimmune",
    "name": "MICOS10 region variant (TSH level)",
    "risk_allele": "G",
    "impact": "Common variant; the G allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "description": "In population studies of people not selected for thyroid disease, the G allele at this MICOS10-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine."
  },
  {
    "rsid": "rs13015993",
    "gene": "TESHL",
    "category": "thyroid_autoimmune",
    "name": "TESHL region variant (TSH level)",
    "risk_allele": "A",
    "impact": "Common variant; the A allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "description": "In population studies of people not selected for thyroid disease, the A allele at this TESHL-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine."
  },
  {
    "rsid": "rs3813582",
    "gene": "LINC01229, MAFTRR",
    "category": "thyroid_autoimmune",
    "name": "LINC01229, MAFTRR region variant (TSH level)",
    "risk_allele": "T",
    "impact": "Common variant; the T allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "description": "In population studies of people not selected for thyroid disease, the T allele at this LINC01229, MAFTRR-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine."
  },
  {
    "rsid": "rs7955258",
    "gene": "B4GALNT3",
    "category": "thyroid_autoimmune",
    "name": "B4GALNT3 region variant (TSH level)",
    "risk_allele": "G",
    "impact": "Common variant; the G allele is associated with a higher blood TSH (thyroid-stimulating hormone) level in population studies",
    "description": "In population studies of people not selected for thyroid disease, the G allele at this B4GALNT3-region variant is associated with a slightly higher blood TSH level. The effect is small and does not diagnose thyroid disease, give your TSH, or indicate any need for thyroid medicine."
  }
]
```

### 4.z `runtime_validation_summary.json` deltas

Measured on the current tree. `pack_counts`: `hormones_reproductive` 80 -> 85, `immune_autoimmune_general` 39 -> 44, `longevity_aging_resilience` 35 -> 36, `thyroid_autoimmune` 66 -> 73; `discovery_records` 947 -> 965 (assuming none of these rsIDs were already counted as duplicates; `audit:resources` confirms). Update both copies.

## 5. Draft registry rows (part c)

Placeholder IDs: sources `S-X-*`, retrievals `R-X-HI-nnn`, claims `C-X-HI-<rsID>-<kind>`, history `H-X-HI-...`. The integrator must allocate real IDs (the last existing retrieval ID was R296), copy each stored file into content-addressed `research/artifacts/<sha256>.bin`, and set `stored_at` accordingly. Hashes and byte counts below are of the locally stored responses. Existing sources `S-GWASCAT-V2`, `S-ENSEMBL`, `S-ILLUMINA-*` are reused. Retrieval counts: 106; claims: 54; history rows: 54. The V2 retrievals were made with the User-Agent `GenomicsCaddy-research/1.0 (local personal research; polite)` and no authentication.

Bulk-file and index cross-references: bulk zip is `R-X-HI-001`, the manifest index is `R-X-HI-002`.

### 5.1 sources

```jsonl
{"id": "S-X-GWAS-BULK", "kind": "bulk_file", "title": "NHGRI-EBI GWAS Catalog associations, ontology-annotated full file (release 2026-12-08)", "url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "doi": null, "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": true, "note": "EMBL-EBI open data; used for candidate screening only, never as the direction source", "local_research": true, "external_ai_review": true, "external_ai_note": "Public aggregate data; no private data involved."}}
{"id": "S-X-MANIFEST-INDEX", "kind": "derived_index", "title": "Local sqlite index of the Illumina GSA-24 v1/v2/v3 and OmniExpress-24 v1.3 manifests (name, chr, pos, snp, strand) built from the manifests already registered as S-ILLUMINA-GSA-V1/V2/V3 and S-ILLUMINA-OMNIEXPRESS24-V13", "url": "research/artifacts/exp-hormone-2026-12-15/manifest_index.sqlite", "doi": null, "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": true, "note": "Derived locally from registered manifest retrievals R148, R149, R143, R147; not independently redistributable", "local_research": true, "external_ai_review": true, "external_ai_note": "Public aggregate data; no private data involved."}}
```

### 5.2 retrievals

```jsonl
{"id": "R-X-HI-001", "source": "S-X-GWAS-BULK", "method": "download", "requested_url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "final_url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "http_status": 200, "content_type": "application/zip", "sha256": "9b05ae5a97e4a6346ef7252a8822142d9fbb850fa45d9749a0977c9b948bc4ba", "bytes": 73553699, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/gwas-bulk/assoc_onto_full.zip", "note": "Bulk associations file (1,213,683 rows, release 2026-12-08), streamed for candidate screening; stored git-ignored, not content-addressed yet."}
{"id": "R-X-HI-002", "source": "S-X-MANIFEST-INDEX", "method": "derived", "requested_url": "(local derivation; no URL)", "final_url": "(local derivation; no URL)", "http_status": null, "content_type": "application/vnd.sqlite3", "sha256": "10300cb9491df7a59c35003b03180fefb8b332facf70cb9d277cbf3c25011ac3", "bytes": 224256000, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/manifest_index.sqlite", "note": "Derived sqlite index; GSAv1 618,540 / GSAv2 665,608 / GSAv3 654,027 / OE24 714,238 probe rows."}
{"id": "R-X-HI-003", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3820282&efo_trait=<uterine corpus leiomyoma>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3820282&efo_trait=<uterine corpus leiomyoma>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "0d6c43d95d5425a2e960dd625c38d834c982a139f942d6e80f1fc3b44c169e13", "bytes": 7784, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs3820282__uterine_corpus_leiomyoma.json", "note": "GWAS Catalog V2 associations for rs3820282 filtered to EFO trait 'uterine corpus leiomyoma' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-004", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90013720", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90013720", "http_status": 200, "content_type": "application/json", "sha256": "1b79d4217b9429bc6fd8d5dbd79a8e9ab3c2fc856a57086a0ef719561d765a2f", "bytes": 978, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90013720.json", "note": "GWAS Catalog V2 study record GCST90013720: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-005", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90018714", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90018714", "http_status": 200, "content_type": "application/json", "sha256": "daa514b12dfa08486640e1ba3d91eac21cd69a64116207fa1d8ffd1f936c4ee1", "bytes": 1087, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90018714.json", "note": "GWAS Catalog V2 study record GCST90018714: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-006", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90239856", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90239856", "http_status": 200, "content_type": "application/json", "sha256": "d83a305f1e8c8af49c7ca18367c1c22c48028c6328487e18d1929e4a3ff7bb2a", "bytes": 1078, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90239856.json", "note": "GWAS Catalog V2 study record GCST90239856: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-007", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90454204", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90454204", "http_status": 200, "content_type": "application/json", "sha256": "665836126c39aacad6e238685d4361ae1438d874535e73590c6ceb13f72f6e72", "bytes": 1120, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90454204.json", "note": "GWAS Catalog V2 study record GCST90454204: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-008", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3820282?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3820282?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "5855a496972791239fc9c6029a8d7a56c48598ef68da7914746969a0b865ae8f", "bytes": 10509, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs3820282.json", "note": "Ensembl variation record for rs3820282 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-009", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10453225&efo_trait=<age at menarche>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10453225&efo_trait=<age at menarche>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "8da539e3a859257011c6cd823d2f6fe7d2ad58ccb93b05cd9799aebc5e660e82", "bytes": 1934, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs10453225__age_at_menarche.json", "note": "GWAS Catalog V2 associations for rs10453225 filtered to EFO trait 'age at menarche' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-010", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002541", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002541", "http_status": 200, "content_type": "application/json", "sha256": "ae38176fd7adc4c2d741e86a2a3fa1b2ae5b9409c968e123faad437953f410b9", "bytes": 945, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST002541.json", "note": "GWAS Catalog V2 study record GCST002541: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-011", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005867", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005867", "http_status": 200, "content_type": "application/json", "sha256": "77cdc28d7a0a8fe02dfd3ec90a76b5931968fcab46f31ab03493f17e376b43cb", "bytes": 997, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST005867.json", "note": "GWAS Catalog V2 study record GCST005867: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-012", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs10453225?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs10453225?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "21a574f2abb95badb5e29b8dd92108436ed64ea9148872a6df4b248a1be72d00", "bytes": 12069, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs10453225.json", "note": "Ensembl variation record for rs10453225 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-013", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1400974&efo_trait=<age at menarche>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1400974&efo_trait=<age at menarche>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "404a21fbcd8bd8c0d957b50c85bbc29792b9dd1c38c25a3b09013ee688cef31d", "bytes": 1949, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs1400974__age_at_menarche.json", "note": "GWAS Catalog V2 associations for rs1400974 filtered to EFO trait 'age at menarche' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-014", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002541", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002541", "http_status": 200, "content_type": "application/json", "sha256": "ae38176fd7adc4c2d741e86a2a3fa1b2ae5b9409c968e123faad437953f410b9", "bytes": 945, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST002541.json", "note": "GWAS Catalog V2 study record GCST002541: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-015", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005867", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005867", "http_status": 200, "content_type": "application/json", "sha256": "77cdc28d7a0a8fe02dfd3ec90a76b5931968fcab46f31ab03493f17e376b43cb", "bytes": 997, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST005867.json", "note": "GWAS Catalog V2 study record GCST005867: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-016", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs1400974?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs1400974?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "6e78ff41b85f69527c8a1a9a6ee80e0938b6ce5412074204132e8866089b8495", "bytes": 12149, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs1400974.json", "note": "Ensembl variation record for rs1400974 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-017", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7759938&efo_trait=<age at menarche>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7759938&efo_trait=<age at menarche>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "af50f63eb42599638c5c4a38fd64abb344d367f2e4c1a2358d4f0629bdf169e0", "bytes": 4825, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs7759938__age_at_menarche.json", "note": "GWAS Catalog V2 associations for rs7759938 filtered to EFO trait 'age at menarche' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-018", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000404", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000404", "http_status": 200, "content_type": "application/json", "sha256": "bb4c9903dcc8843af298c9fe4e79d0b2519dfbb1791a36dd425cdc0f065f0ef8", "bytes": 994, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST000404.json", "note": "GWAS Catalog V2 study record GCST000404: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-019", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000880", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000880", "http_status": 200, "content_type": "application/json", "sha256": "149ff29c50c17cbe0e2e605ff3902ef2a18941fb2d6bdf234117b07b39412844", "bytes": 1533, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST000880.json", "note": "GWAS Catalog V2 study record GCST000880: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-020", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002541", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002541", "http_status": 200, "content_type": "application/json", "sha256": "ae38176fd7adc4c2d741e86a2a3fa1b2ae5b9409c968e123faad437953f410b9", "bytes": 945, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST002541.json", "note": "GWAS Catalog V2 study record GCST002541: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-021", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005867", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005867", "http_status": 200, "content_type": "application/json", "sha256": "77cdc28d7a0a8fe02dfd3ec90a76b5931968fcab46f31ab03493f17e376b43cb", "bytes": 997, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST005867.json", "note": "GWAS Catalog V2 study record GCST005867: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-022", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7759938?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7759938?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "779aae6bc99da4846fe85cf12f77f0c65c3ea0a7949f553e3ec486f2f2d99b58", "bytes": 11237, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs7759938.json", "note": "Ensembl variation record for rs7759938 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-023", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2277339&efo_trait=<age at menopause>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2277339&efo_trait=<age at menopause>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "ae62f609b0ee31926a3f4c60e7e4389a8a220fa033626ba963f9b17597c320e5", "bytes": 6786, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs2277339__age_at_menopause.json", "note": "GWAS Catalog V2 associations for rs2277339 filtered to EFO trait 'age at menopause' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-024", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001381", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001381", "http_status": 200, "content_type": "application/json", "sha256": "37d2978599c9187abe264483ef523766b22b42499aa3941f74844fdadacc3580", "bytes": 1177, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST001381.json", "note": "GWAS Catalog V2 study record GCST001381: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-025", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005312", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005312", "http_status": 200, "content_type": "application/json", "sha256": "18cd3b5b412cfc1fd7b15b22ba282b0c162e1306db40a4162a92de816e26fd64", "bytes": 961, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST005312.json", "note": "GWAS Catalog V2 study record GCST005312: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-026", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005863", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005863", "http_status": 200, "content_type": "application/json", "sha256": "252f432398ce3be17c3596ccb189825cf4fe4ae733b034519157e10a2d4490b2", "bytes": 999, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST005863.json", "note": "GWAS Catalog V2 study record GCST005863: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-027", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90129317", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90129317", "http_status": 200, "content_type": "application/json", "sha256": "648568412e7c9a0adb67e89f9352e11c693ce3c142baa235908c62ce1bcdb6ad", "bytes": 980, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90129317.json", "note": "GWAS Catalog V2 study record GCST90129317: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-028", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90320256", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90320256", "http_status": 200, "content_type": "application/json", "sha256": "07963bc8400908717a6e313fb72308dd22356613840a6713c9e63aa69b44e73a", "bytes": 1395, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90320256.json", "note": "GWAS Catalog V2 study record GCST90320256: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-029", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs2277339?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs2277339?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "84f841ea30a0fef2ec0e90de55ed10b17392a78588b1e390431bd593f3984661", "bytes": 13395, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs2277339.json", "note": "Ensembl variation record for rs2277339 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-030", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3764147&efo_trait=<Crohn disease>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3764147&efo_trait=<Crohn disease>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "646301f1ab5dd4c40318c504717ffb084acdd61777ea7ae3d11a1724cb25cbcb", "bytes": 4739, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs3764147__Crohn_disease.json", "note": "GWAS Catalog V2 associations for rs3764147 filtered to EFO trait 'Crohn disease' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-031", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000207", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000207", "http_status": 200, "content_type": "application/json", "sha256": "63187802e19be992ee7ee049e095e1d3ff8cbeafd2e54b1b3b14a5425b881b23", "bytes": 1135, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST000207.json", "note": "GWAS Catalog V2 study record GCST000207: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-032", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000879", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000879", "http_status": 200, "content_type": "application/json", "sha256": "e72ad7930045d3226e17a7aee8f9df96801215510de0577eda27fd21ac2a5417", "bytes": 1287, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST000879.json", "note": "GWAS Catalog V2 study record GCST000879: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-033", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001729", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001729", "http_status": 200, "content_type": "application/json", "sha256": "e73da649308c8617befb38a798bc7423081843fb598b48d3b6e3c69800e1427e", "bytes": 1253, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST001729.json", "note": "GWAS Catalog V2 study record GCST001729: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-034", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319897", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319897", "http_status": 200, "content_type": "application/json", "sha256": "a82e4c24e21f49b39de26f01493a7d7c1903f3e9512f9e3a190f24a2d5f2d0da", "bytes": 941, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90319897.json", "note": "GWAS Catalog V2 study record GCST90319897: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-035", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3764147?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3764147?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "bf1c853d59d01288658f094e3fd2912944aac6abe2068e1bab8698e2c5be6e38", "bytes": 14204, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs3764147.json", "note": "Ensembl variation record for rs3764147 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-036", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs56167332&efo_trait=<Crohn disease>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs56167332&efo_trait=<Crohn disease>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "de72e9d37cbee2e88db30955e716590fc171198f96878eda86f93eaa0a0bd840", "bytes": 7999, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs56167332__Crohn_disease.json", "note": "GWAS Catalog V2 associations for rs56167332 filtered to EFO trait 'Crohn disease' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-037", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003044", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003044", "http_status": 200, "content_type": "application/json", "sha256": "fa896f9de396ad3167a0e478631ec711443b5389d06a899358938835be150664", "bytes": 1615, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST003044.json", "note": "GWAS Catalog V2 study record GCST003044: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-038", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90103738", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90103738", "http_status": 200, "content_type": "application/json", "sha256": "43089a8c5835b863eaeb6b98b2fb5bdabeb77c2930892cf750987dff4cf56196", "bytes": 1147, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90103738.json", "note": "GWAS Catalog V2 study record GCST90103738: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-039", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319897", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319897", "http_status": 200, "content_type": "application/json", "sha256": "a82e4c24e21f49b39de26f01493a7d7c1903f3e9512f9e3a190f24a2d5f2d0da", "bytes": 941, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90319897.json", "note": "GWAS Catalog V2 study record GCST90319897: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-040", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs56167332?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs56167332?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "eb48b1d822c0f76197a704bc820cfdbf8dd89cf02e096142417ab3200e40540e", "bytes": 11856, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs56167332.json", "note": "Ensembl variation record for rs56167332 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-041", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7731626&efo_trait=<rheumatoid arthritis>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7731626&efo_trait=<rheumatoid arthritis>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "66672f56de86142f09fa41415328020d215ac88b07aa666c1b4640ee62e7b0ad", "bytes": 24068, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs7731626__rheumatoid_arthritis.json", "note": "GWAS Catalog V2 associations for rs7731626 filtered to EFO trait 'rheumatoid arthritis' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-042", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90132223", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90132223", "http_status": 200, "content_type": "application/json", "sha256": "218e5546d56a2b47cf5d20f4d1894ffd45b45c805fdf8471bb14bd6cf4a4a75a", "bytes": 1157, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90132223.json", "note": "GWAS Catalog V2 study record GCST90132223: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-043", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90132224", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90132224", "http_status": 200, "content_type": "application/json", "sha256": "177e88af9497f6d3981e950c5ff1c91cb0477a42010e3e8d322cf5e874406a46", "bytes": 1105, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90132224.json", "note": "GWAS Catalog V2 study record GCST90132224: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-044", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90454274", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90454274", "http_status": 200, "content_type": "application/json", "sha256": "f21a9862c343ddefe2dce9cf47054ac371abed5db9246068c26f3249043638f2", "bytes": 903, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90454274.json", "note": "GWAS Catalog V2 study record GCST90454274: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-045", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90476228", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90476228", "http_status": 200, "content_type": "application/json", "sha256": "73c82fc4755ad12c95c00befc8ac202d04912ab0dc7ef55d50eacbfbf51e1246", "bytes": 1094, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90476228.json", "note": "GWAS Catalog V2 study record GCST90476228: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-046", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90476230", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90476230", "http_status": 200, "content_type": "application/json", "sha256": "fd4ed9c1a2ec0da44715d4f76029a76095cf1f6fdc937afe35a71be885297804", "bytes": 1073, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90476230.json", "note": "GWAS Catalog V2 study record GCST90476230: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-047", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7731626?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7731626?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "ba15ffa8f0970df24c4799d28b72e1d89dccfd6e07893c7423606c2a8ea0c60b", "bytes": 12048, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs7731626.json", "note": "Ensembl variation record for rs7731626 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-048", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2431697&efo_trait=<systemic lupus erythematosus>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2431697&efo_trait=<systemic lupus erythematosus>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "2b278db7889db9e6b56febd65ffdcbb4f441b7254627c96627d71446820326d7", "bytes": 8045, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs2431697__systemic_lupus_erythematosus.json", "note": "GWAS Catalog V2 associations for rs2431697 filtered to EFO trait 'systemic lupus erythematosus' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-049", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003155", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003155", "http_status": 200, "content_type": "application/json", "sha256": "ca50d3d63392d86d507ec6e1797fdf72c70dfe4a6c7fa7722feca9e97d5c9b41", "bytes": 1106, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST003155.json", "note": "GWAS Catalog V2 study record GCST003155: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-050", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST011956", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST011956", "http_status": 200, "content_type": "application/json", "sha256": "0de38cb7df3aeaca1b0c884e9317c5f55bc40c988a55ff78b31d21c50fbbd8be", "bytes": 1005, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST011956.json", "note": "GWAS Catalog V2 study record GCST011956: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-051", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs2431697?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs2431697?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "a398cee4b6149340a7cc4f3912e87ba0d1b1a3d168df9fcdee19dccefc3bc88b", "bytes": 12075, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs2431697.json", "note": "Ensembl variation record for rs2431697 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-052", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7097397&efo_trait=<systemic lupus erythematosus>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7097397&efo_trait=<systemic lupus erythematosus>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "7e528ca081537f838b309c1b244e5838e0349139ef50b31cfa83b0eef9a7fb7f", "bytes": 6867, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs7097397__systemic_lupus_erythematosus.json", "note": "GWAS Catalog V2 associations for rs7097397 filtered to EFO trait 'systemic lupus erythematosus' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-053", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003156", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003156", "http_status": 200, "content_type": "application/json", "sha256": "4f245b9383b6ddeee6aa5bb2bf57c2b6e8a0c85ee2202d8fc6ee4d6cf574685e", "bytes": 1109, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST003156.json", "note": "GWAS Catalog V2 study record GCST003156: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-054", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST011956", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST011956", "http_status": 200, "content_type": "application/json", "sha256": "0de38cb7df3aeaca1b0c884e9317c5f55bc40c988a55ff78b31d21c50fbbd8be", "bytes": 1005, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST011956.json", "note": "GWAS Catalog V2 study record GCST011956: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-055", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90999828", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90999828", "http_status": 200, "content_type": "application/json", "sha256": "0478acfb2d37b45cce2d080f3bf217556963ca42f1d17883a5ad6a1cef18a6dc", "bytes": 1112, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90999828.json", "note": "GWAS Catalog V2 study record GCST90999828: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-056", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7097397?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7097397?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "76a2488122c0f70eb8b319d59dbe728a64f3be6088a920860820b98567488139", "bytes": 14069, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs7097397.json", "note": "Ensembl variation record for rs7097397 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-057", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7705526&efo_trait=<leukocyte telomere length>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7705526&efo_trait=<leukocyte telomere length>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "9a9b44145b4333308502ffdf1fadfa49b0f4cffb1d64050fd466de3a2fd11793", "bytes": 4810, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs7705526__leukocyte_telomere_length.json", "note": "GWAS Catalog V2 associations for rs7705526 filtered to EFO trait 'leukocyte telomere length' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-058", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7705526&efo_trait=<telomere length>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7705526&efo_trait=<telomere length>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945", "bytes": 2, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs7705526__telomere_length.json", "note": "GWAS Catalog V2 associations for rs7705526 filtered to EFO trait 'telomere length' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-059", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST008366", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST008366", "http_status": 200, "content_type": "application/json", "sha256": "911f1a8f16a01ee6241fe10afc31066c6642b90ce859e8a86dba07838edcce9a", "bytes": 1102, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST008366.json", "note": "GWAS Catalog V2 study record GCST008366: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-060", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST009856", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST009856", "http_status": 200, "content_type": "application/json", "sha256": "f7c038740c370c95b6a970b7591f834ca3193b8fcad4c6fc3a6a4310561dbbb6", "bytes": 1092, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST009856.json", "note": "GWAS Catalog V2 study record GCST009856: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-061", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90278198", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90278198", "http_status": 200, "content_type": "application/json", "sha256": "49fe5e2e120f9f5d49a910e07ca515b2ae054f6de55d52f57b44ac6146d65782", "bytes": 940, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90278198.json", "note": "GWAS Catalog V2 study record GCST90278198: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-062", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90558264", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90558264", "http_status": 200, "content_type": "application/json", "sha256": "7aa53bb5ee2ae5e0b8569b4abc09de9fba6342f4e61ecee1b204e17dcafe017b", "bytes": 1070, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90558264.json", "note": "GWAS Catalog V2 study record GCST90558264: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-063", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7705526?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7705526?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "3c5b58eec21b9f08998bf9cc746568375f1bf6f1d5a606f4a5a93acf75c654be", "bytes": 12081, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs7705526.json", "note": "Ensembl variation record for rs7705526 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-064", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs13059321&efo_trait=<amount of thyroxine>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs13059321&efo_trait=<amount of thyroxine>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "20b2aec1a83232f644092764bf265a71347dce76a45fcf4f2552daa31a388025", "bytes": 2016, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs13059321__amount_of_thyroxine.json", "note": "GWAS Catalog V2 associations for rs13059321 filtered to EFO trait 'amount of thyroxine' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-065", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448630", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448630", "http_status": 200, "content_type": "application/json", "sha256": "f4fe46a2f2b83f90b972282a3faabb40561b2ae8bb9c8ce566b6694d7eb07a12", "bytes": 1041, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90448630.json", "note": "GWAS Catalog V2 study record GCST90448630: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-066", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90837242", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90837242", "http_status": 200, "content_type": "application/json", "sha256": "a2b6bb3886521311296994af383ceb20006cc99f87e77da4dd1134dd4609dfdc", "bytes": 1124, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90837242.json", "note": "GWAS Catalog V2 study record GCST90837242: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-067", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs13059321?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs13059321?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "a2040fec6d206530964bc3c2f0a0dca279175f38d20e51ad15bd98b39ea62b2b", "bytes": 12103, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs13059321.json", "note": "Ensembl variation record for rs13059321 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-068", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3184504&efo_trait=<hypothyroidism>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3184504&efo_trait=<hypothyroidism>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "4d5020acb88d17007f0c0e9160042160a5d8868f36a00dd88e6931f428964a8d", "bytes": 13650, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs3184504__hypothyroidism.json", "note": "GWAS Catalog V2 associations for rs3184504 filtered to EFO trait 'hypothyroidism' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-069", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001474", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001474", "http_status": 200, "content_type": "application/json", "sha256": "712b3705fe3934c4699a95737c2a36e7240ea2b80dbcf8e327e1de31d98094e8", "bytes": 926, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST001474.json", "note": "GWAS Catalog V2 study record GCST001474: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-070", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90204167", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90204167", "http_status": 200, "content_type": "application/json", "sha256": "c07aa086e0ae6a64c80c5c050ac809043db4b48613dfec1d6fe3546ac325d021", "bytes": 1134, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90204167.json", "note": "GWAS Catalog V2 study record GCST90204167: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-071", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319320", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319320", "http_status": 200, "content_type": "application/json", "sha256": "fad01d106426bc91a138d2a08cf5d31e9ac90c221e82247387b6ed2710d5d477", "bytes": 1090, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90319320.json", "note": "GWAS Catalog V2 study record GCST90319320: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-072", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90468138", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90468138", "http_status": 200, "content_type": "application/json", "sha256": "3086c3825cf9a97d1b60e9637f987e41ae094d48771c652c4ed0b16053dcd035", "bytes": 1001, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90468138.json", "note": "GWAS Catalog V2 study record GCST90468138: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-073", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475645", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475645", "http_status": 200, "content_type": "application/json", "sha256": "fbe48b1d4e3e8f59bc4dfb4067cc8adca375290ede6dbe357cfa2209c2ccd64d", "bytes": 1092, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90475645.json", "note": "GWAS Catalog V2 study record GCST90475645: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-074", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475647", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475647", "http_status": 200, "content_type": "application/json", "sha256": "eede47303584e67c534d85c20171370670373a8d7a98fbd11e5cb58c7ed4bb94", "bytes": 1059, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90475647.json", "note": "GWAS Catalog V2 study record GCST90475647: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-075", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475651", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475651", "http_status": 200, "content_type": "application/json", "sha256": "a3c6583143280880c82225102e8783bf18c7a7d0b24c82e80506720666f285fc", "bytes": 1098, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90475651.json", "note": "GWAS Catalog V2 study record GCST90475651: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-076", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475653", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475653", "http_status": 200, "content_type": "application/json", "sha256": "54861c926733aa85a25a5ab04dbf81981316f86c1d6a9e10a7c36e00c14a81a2", "bytes": 1065, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90475653.json", "note": "GWAS Catalog V2 study record GCST90475653: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-077", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90627747", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90627747", "http_status": 200, "content_type": "application/json", "sha256": "df86a8f1ab0dd431612ab1ebaf3a2453231c025c15227cffd632eb1b61ad7ac2", "bytes": 1176, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90627747.json", "note": "GWAS Catalog V2 study record GCST90627747: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-078", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3184504?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3184504?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "b5638917de71dbfa13bc8ac4f65463ab72fe9aea19db8e856588ff4c62b5e770", "bytes": 12881, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs3184504.json", "note": "Ensembl variation record for rs3184504 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-079", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10748781&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10748781&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "76ab69da097698c2e917f0aebebd5373bb1717a9686cb0f187aaaaaf0440a670", "bytes": 7242, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs10748781__amount_of_Thyroid_stimulating_hormone.json", "note": "GWAS Catalog V2 associations for rs10748781 filtered to EFO trait 'amount of Thyroid stimulating hormone' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-080", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90296333", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90296333", "http_status": 200, "content_type": "application/json", "sha256": "c6f518211793403c1544601a59ea898b4ce3a148322c9712a43998a142545327", "bytes": 1308, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90296333.json", "note": "GWAS Catalog V2 study record GCST90296333: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-081", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319321", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319321", "http_status": 200, "content_type": "application/json", "sha256": "12652643c830d3172a004e0340835543fbbc3d7538dcd3110e73354577cc89e0", "bytes": 1131, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90319321.json", "note": "GWAS Catalog V2 study record GCST90319321: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-082", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90435195", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90435195", "http_status": 200, "content_type": "application/json", "sha256": "b18705142df890e067ec47bc5a06e0b3ed92534dc023e298ae8937c37d617e2b", "bytes": 1117, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90435195.json", "note": "GWAS Catalog V2 study record GCST90435195: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-083", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90572789", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90572789", "http_status": 200, "content_type": "application/json", "sha256": "71525fc470709cb9cb31adcc82d1b4c2be0a752a1825ad3a0737bf0eba130ab8", "bytes": 1147, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90572789.json", "note": "GWAS Catalog V2 study record GCST90572789: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-084", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "http_status": 200, "content_type": "application/json", "sha256": "ee07ae2272ad5f723e7161b060650186a13cebcbfda2489e8eceb5b0dfddc743", "bytes": 952, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90662868.json", "note": "GWAS Catalog V2 study record GCST90662868: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-085", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90837315", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90837315", "http_status": 200, "content_type": "application/json", "sha256": "ec40fda09e21ef656624c2d8cb2ebb706b488cbccae740b679be9b3ac2c4d3bd", "bytes": 1155, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90837315.json", "note": "GWAS Catalog V2 study record GCST90837315: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-086", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs10748781?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs10748781?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "e5ab6e2f3ba28c6345cde7263393fbfe1d0e590d1669d2d9d55041b5c62f6887", "bytes": 12113, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs10748781.json", "note": "Ensembl variation record for rs10748781 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-087", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10799824&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10799824&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "6c9db4a83ec3353ae655c7334b5aa21422f638db9bdc969e749d8e1d0a5b696d", "bytes": 6136, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs10799824__amount_of_Thyroid_stimulating_hormone.json", "note": "GWAS Catalog V2 associations for rs10799824 filtered to EFO trait 'amount of Thyroid stimulating hormone' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-088", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001856", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001856", "http_status": 200, "content_type": "application/json", "sha256": "67260c9f5ff41689adbe86469c743bcef08ca080c4835e180827846859aaf349", "bytes": 1128, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST001856.json", "note": "GWAS Catalog V2 study record GCST001856: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-089", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90296333", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90296333", "http_status": 200, "content_type": "application/json", "sha256": "c6f518211793403c1544601a59ea898b4ce3a148322c9712a43998a142545327", "bytes": 1308, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90296333.json", "note": "GWAS Catalog V2 study record GCST90296333: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-090", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448634", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448634", "http_status": 200, "content_type": "application/json", "sha256": "d4294639a2f1e3c33759996b42f243a9cb9f0261794e0389e6bb084d921d5682", "bytes": 1084, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90448634.json", "note": "GWAS Catalog V2 study record GCST90448634: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-091", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "http_status": 200, "content_type": "application/json", "sha256": "ee07ae2272ad5f723e7161b060650186a13cebcbfda2489e8eceb5b0dfddc743", "bytes": 952, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90662868.json", "note": "GWAS Catalog V2 study record GCST90662868: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-092", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs10799824?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs10799824?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "4fffe20f2369b90a6941ea4504890c4f8bc7ebeba8e6c49d77d59525a949d250", "bytes": 12059, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs10799824.json", "note": "Ensembl variation record for rs10799824 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-093", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs13015993&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs13015993&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "23a6e73f1acd5cfe157d88eb03265f0f6dc9a24a2358eda92d246117f836e9f2", "bytes": 4138, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs13015993__amount_of_Thyroid_stimulating_hormone.json", "note": "GWAS Catalog V2 associations for rs13015993 filtered to EFO trait 'amount of Thyroid stimulating hormone' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-094", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001856", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001856", "http_status": 200, "content_type": "application/json", "sha256": "67260c9f5ff41689adbe86469c743bcef08ca080c4835e180827846859aaf349", "bytes": 1128, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST001856.json", "note": "GWAS Catalog V2 study record GCST001856: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-095", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448634", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448634", "http_status": 200, "content_type": "application/json", "sha256": "d4294639a2f1e3c33759996b42f243a9cb9f0261794e0389e6bb084d921d5682", "bytes": 1084, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90448634.json", "note": "GWAS Catalog V2 study record GCST90448634: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-096", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs13015993?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs13015993?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "ab4d6080386ffad131ffefa476780ea062fe016b8cd1a57e38038ba5e0a45887", "bytes": 12101, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs13015993.json", "note": "Ensembl variation record for rs13015993 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-097", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3813582&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3813582&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "b4d1688ec5fde00eb44a9c7b746f804acdf38d7b5fa05e7a72154c3e2c009bdc", "bytes": 3119, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs3813582__amount_of_Thyroid_stimulating_hormone.json", "note": "GWAS Catalog V2 associations for rs3813582 filtered to EFO trait 'amount of Thyroid stimulating hormone' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-098", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001856", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001856", "http_status": 200, "content_type": "application/json", "sha256": "67260c9f5ff41689adbe86469c743bcef08ca080c4835e180827846859aaf349", "bytes": 1128, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST001856.json", "note": "GWAS Catalog V2 study record GCST001856: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-099", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "http_status": 200, "content_type": "application/json", "sha256": "ee07ae2272ad5f723e7161b060650186a13cebcbfda2489e8eceb5b0dfddc743", "bytes": 952, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90662868.json", "note": "GWAS Catalog V2 study record GCST90662868: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-100", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3813582?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs3813582?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "07a924b4ae63a455d473a8a3e015fdedf76df7a436eaf58580eb652dbe621fae", "bytes": 12264, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs3813582.json", "note": "Ensembl variation record for rs3813582 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
{"id": "R-X-HI-101", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7955258&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7955258&efo_trait=<amount of Thyroid stimulating hormone>&size=100", "http_status": 200, "content_type": "application/json", "sha256": "791e9d68cd024b03663f8366cc0bb8995219b4074c37e581cc635850512025ea", "bytes": 4045, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_rs_trait/rs7955258__amount_of_Thyroid_stimulating_hormone.json", "note": "GWAS Catalog V2 associations for rs7955258 filtered to EFO trait 'amount of Thyroid stimulating hormone' (exact efo_trait string stored in the file name); used for effect-allele direction and per-study effect size."}
{"id": "R-X-HI-102", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90296333", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90296333", "http_status": 200, "content_type": "application/json", "sha256": "c6f518211793403c1544601a59ea898b4ce3a148322c9712a43998a142545327", "bytes": 1308, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90296333.json", "note": "GWAS Catalog V2 study record GCST90296333: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-103", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448634", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448634", "http_status": 200, "content_type": "application/json", "sha256": "d4294639a2f1e3c33759996b42f243a9cb9f0261794e0389e6bb084d921d5682", "bytes": 1084, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90448634.json", "note": "GWAS Catalog V2 study record GCST90448634: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-104", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90572789", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90572789", "http_status": 200, "content_type": "application/json", "sha256": "71525fc470709cb9cb31adcc82d1b4c2be0a752a1825ad3a0737bf0eba130ab8", "bytes": 1147, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90572789.json", "note": "GWAS Catalog V2 study record GCST90572789: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-105", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90662868", "http_status": 200, "content_type": "application/json", "sha256": "ee07ae2272ad5f723e7161b060650186a13cebcbfda2489e8eceb5b0dfddc743", "bytes": 952, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/v2_studies/GCST90662868.json", "note": "GWAS Catalog V2 study record GCST90662868: discovery_ancestry, cohort and sample size used for the independence assessment."}
{"id": "R-X-HI-106", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7955258?pops=1;content-type=application/json", "final_url": "https://rest.ensembl.org/variation/homo_sapiens/rs7955258?pops=1;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "386fb91339187a5fc51f224cea184cf83c7af5683726af4090850b24562982d1", "bytes": 12138, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/ens_pops/rs7955258.json", "note": "Ensembl variation record for rs7955258 with population frequencies (GRCh38 location, forward allele_string, gnomADg:ALL frequencies)."}
```

### 5.3 claims

```jsonl
{"id": "C-X-HI-rs3820282-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "T is the effect allele with the direction stated in the proposed row in 4 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Pujol 2025 + Sakaue 2021.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-003", "R-X-HI-004", "R-X-HI-005", "R-X-HI-006", "R-X-HI-007"], "cross_source_retrieval_ids": [], "markers": ["rs3820282"], "values": {"effect_allele": "T", "records": [{"accession": "GCST90454204", "pmid": "40069456", "ancestry": ["EUR"], "cohorts": ["EB", "FINNGEN"], "effect": "OR 1.15 (1.12-1.18)", "p_value": 9e-44}, {"accession": "GCST90018714", "pmid": "34594039", "ancestry": ["JPN"], "cohorts": ["BBJ"], "effect": "beta +0.170805 (0.14-0.2) [unit]", "p_value": 9e-35}, {"accession": "GCST90239856", "pmid": "36726022", "ancestry": ["EUR"], "cohorts": ["FINNGEN", "WGHS", "NFBC", "QIMR", "UKB"], "effect": "OR 1.16 (1.13-1.18)", "p_value": 4e-41}, {"accession": "GCST90013720", "pmid": "32514122", "ancestry": ["JPN"], "cohorts": ["BBJ"], "effect": "OR 1.18 (1.13-1.23)", "p_value": 2e-15}]}}
{"id": "C-X-HI-rs3820282-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are C/T at 1:22141722; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-008"], "cross_source_retrieval_ids": [], "markers": ["rs3820282"], "values": {"grch38_location": "1:22141722-22141722", "strand": 1, "allele_string": "C/G/T", "common_alleles": ["C", "T"], "frequency_source": "gnomADg:ALL", "frequencies": {"T": 0.1407, "C": 0.8593}}}
{"id": "C-X-HI-rs3820282-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs3820282"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs10453225-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "G is the effect allele with the direction stated in the proposed row in 2 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Horikoshi 2018 + Perry 2014.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-009", "R-X-HI-010", "R-X-HI-011"], "cross_source_retrieval_ids": [], "markers": ["rs10453225"], "values": {"effect_allele": "G", "records": [{"accession": "GCST005867", "pmid": "29773799", "ancestry": ["JPN"], "cohorts": [], "effect": "beta +0.058 (0.04-0.076) [year]", "p_value": 3e-11}, {"accession": "GCST002541", "pmid": "25231870", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.09 (0.08-0.1) [unit]", "p_value": 6e-66}]}}
{"id": "C-X-HI-rs10453225-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are G/T at 9:106157939; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-012"], "cross_source_retrieval_ids": [], "markers": ["rs10453225"], "values": {"grch38_location": "9:106157939-106157939", "strand": 1, "allele_string": "G/C/T", "common_alleles": ["G", "T"], "frequency_source": "gnomADg:ALL", "frequencies": {"T": 0.3606, "G": 0.6394}}}
{"id": "C-X-HI-rs10453225-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs10453225"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs1400974-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "A is the effect allele with the direction stated in the proposed row in 2 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Horikoshi 2018 + Perry 2014.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-013", "R-X-HI-014", "R-X-HI-015"], "cross_source_retrieval_ids": [], "markers": ["rs1400974"], "values": {"effect_allele": "A", "records": [{"accession": "GCST005867", "pmid": "29773799", "ancestry": ["JPN"], "cohorts": [], "effect": "beta +0.053 (0.035-0.071) [year]", "p_value": 4e-09}, {"accession": "GCST002541", "pmid": "25231870", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.05 (0.04-0.06) [unit]", "p_value": 8e-20}]}}
{"id": "C-X-HI-rs1400974-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/G at 2:198773966; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-016"], "cross_source_retrieval_ids": [], "markers": ["rs1400974"], "values": {"grch38_location": "2:198773966-198773966", "strand": 1, "allele_string": "G/A/C", "common_alleles": ["A", "G"], "frequency_source": "gnomADg:ALL", "frequencies": {"G": 0.3465, "A": 0.6535}}}
{"id": "C-X-HI-rs1400974-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs1400974"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs7759938-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "C is the effect allele with the direction stated in the proposed row in 4 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Horikoshi 2018 + Perry 2014.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-017", "R-X-HI-018", "R-X-HI-019", "R-X-HI-020", "R-X-HI-021"], "cross_source_retrieval_ids": [], "markers": ["rs7759938"], "values": {"effect_allele": "C", "records": [{"accession": "GCST005867", "pmid": "29773799", "ancestry": ["JPN"], "cohorts": [], "effect": "beta +0.079 (0.059-0.099) [year]", "p_value": 4e-16}, {"accession": "GCST002541", "pmid": "25231870", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.12 (0.11-0.13) [unit]", "p_value": 8e-110}, {"accession": "GCST000880", "pmid": "21102462", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +6.4 (5.62-7.18) [week]", "p_value": 5e-60}, {"accession": "GCST000404", "pmid": "19448620", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.09 (0.05-0.13) [years]", "p_value": 7.000000000000001e-09}]}}
{"id": "C-X-HI-rs7759938-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are C/T at 6:104931079; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-022"], "cross_source_retrieval_ids": [], "markers": ["rs7759938"], "values": {"grch38_location": "6:104931079-104931079", "strand": 1, "allele_string": "C/A/G/T", "common_alleles": ["C", "T"], "frequency_source": "gnomADg:ALL", "frequencies": {"T": 0.6205, "C": 0.3795}}}
{"id": "C-X-HI-rs7759938-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs7759938"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs2277339-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "T is the effect allele with the direction stated in the proposed row in 5 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Huang 2022 + Ruth 2021.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-023", "R-X-HI-024", "R-X-HI-025", "R-X-HI-026", "R-X-HI-027", "R-X-HI-028"], "cross_source_retrieval_ids": [], "markers": ["rs2277339"], "values": {"effect_allele": "T", "records": [{"accession": "GCST90129317", "pmid": "35413122", "ancestry": ["CHN"], "cohorts": ["SCHS"], "effect": "beta +0.313271 (0.19-0.44) [unit]", "p_value": 8e-07}, {"accession": "GCST90320256", "pmid": "34349265", "ancestry": ["EUR"], "cohorts": ["ALSPAC", "ARIC", "CHS", "CILENTO", "COLAUS", "EGCUT", "EPIC-NORFOLK", "FHS", "INGI-FVG", "GS:SFHS", "HEALTHABC", "HRS", "INCHIANTI", "INTERACT", "KORA", "LIFELINES", "NEO", "NHS", "NTR", "ORCADES", "QIMR", "RS", "SARDINIA", "SHIP", "SHIP-TREND", "TWINGENE", "TWINSUK", "INGI-VAL_BORBERA", "WGHS", "WHI", "BCAC", "UKB"], "effect": "beta +0.3544 (0.33-0.38) [unit]", "p_value": 2e-136}, {"accession": "GCST005863", "pmid": "29773799", "ancestry": ["JPN"], "cohorts": [], "effect": "beta +0.29 (0.23-0.35) [year]", "p_value": 8e-20}, {"accession": "GCST005312", "pmid": "26414677", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.31 (0.25-0.37) [years]", "p_value": 2e-19}]}}
{"id": "C-X-HI-rs2277339-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are G/T at 12:56752285; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-029"], "cross_source_retrieval_ids": [], "markers": ["rs2277339"], "values": {"grch38_location": "12:56752285-56752285", "strand": 1, "allele_string": "T/A/G", "common_alleles": ["G", "T"], "frequency_source": "gnomADg:ALL", "frequencies": {"T": 0.8603, "G": 0.1397}}}
{"id": "C-X-HI-rs2277339-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs2277339"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs3764147-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "G is the effect allele with the direction stated in the proposed row in 4 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Kim 2023 + Jostins 2012.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-030", "R-X-HI-031", "R-X-HI-032", "R-X-HI-033", "R-X-HI-034"], "cross_source_retrieval_ids": [], "markers": ["rs3764147"], "values": {"effect_allele": "G", "records": [{"accession": "GCST90319897", "pmid": "37523193", "ancestry": ["KOR"], "cohorts": ["KOGES"], "effect": "OR 1.25 (1.16-1.34)", "p_value": 4e-10}, {"accession": "GCST001729", "pmid": "23128233", "ancestry": ["EUR"], "cohorts": [], "effect": "OR 1.16 (1.11-1.20)", "p_value": 2e-21}, {"accession": "GCST000207", "pmid": "18587394", "ancestry": ["EUR"], "cohorts": [], "effect": "OR 1.25", "p_value": 2e-13}, {"accession": "GCST000879", "pmid": "21102463", "ancestry": ["EUR"], "cohorts": [], "effect": "OR 1.17 (1.12-1.23)", "p_value": 1e-10}]}}
{"id": "C-X-HI-rs3764147-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/G at 13:43883789; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-035"], "cross_source_retrieval_ids": [], "markers": ["rs3764147"], "values": {"grch38_location": "13:43883789-43883789", "strand": 1, "allele_string": "A/G", "common_alleles": ["A", "G"], "frequency_source": "gnomADg:ALL", "frequencies": {"G": 0.2687, "A": 0.7313}}}
{"id": "C-X-HI-rs3764147-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs3764147"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs56167332-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "A is the effect allele with the direction stated in the proposed row in 3 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Kim 2023 + Liu 2015.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-036", "R-X-HI-037", "R-X-HI-038", "R-X-HI-039"], "cross_source_retrieval_ids": [], "markers": ["rs56167332"], "values": {"effect_allele": "A", "records": [{"accession": "GCST90319897", "pmid": "37523193", "ancestry": ["KOR"], "cohorts": ["KOGES"], "effect": "OR 1.30 (1.20-1.41)", "p_value": 6e-11}, {"accession": "GCST003044", "pmid": "26192919", "ancestry": ["EUR"], "cohorts": [], "effect": "OR 1.19 (1.16-1.21)", "p_value": 2e-41}, {"accession": "GCST90103738", "pmid": "35512355", "ancestry": ["KOR"], "cohorts": [], "effect": "OR 1.32", "p_value": 1e-10}]}}
{"id": "C-X-HI-rs56167332-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/C at 5:159400761; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-040"], "cross_source_retrieval_ids": [], "markers": ["rs56167332"], "values": {"grch38_location": "5:159400761-159400761", "strand": 1, "allele_string": "C/A/T", "common_alleles": ["A", "C"], "frequency_source": "gnomADg:ALL", "frequencies": {"A": 0.2905, "C": 0.7095}}}
{"id": "C-X-HI-rs56167332-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v2(N), GSA v3(N); not on GSA v1, OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R149", "R143"], "markers": ["rs56167332"], "values": {"membership": {"GSAv1": null, "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs7731626-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "G is the effect allele with the direction stated in the proposed row in 5 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Verma 2024 + Ishigaki 2022.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-041", "R-X-HI-042", "R-X-HI-043", "R-X-HI-044", "R-X-HI-045", "R-X-HI-046"], "cross_source_retrieval_ids": [], "markers": ["rs7731626"], "values": {"effect_allele": "G", "records": [{"accession": "GCST90476228", "pmid": "39024449", "ancestry": ["EUR"], "cohorts": ["MVP"], "effect": "beta +0.09098 (0.066-0.116) [unit]", "p_value": 9e-13}, {"accession": "GCST90132224", "pmid": "36333501", "ancestry": ["EAS"], "cohorts": ["BBJ", "IORRA"], "effect": "OR 1.26 (1.18-1.34)", "p_value": 3e-12}, {"accession": "GCST90454274", "pmid": "37002690", "ancestry": ["EUR"], "cohorts": ["UKB"], "effect": "OR 1.11", "p_value": 1e-08}]}}
{"id": "C-X-HI-rs7731626-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/G at 5:56148856; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-047"], "cross_source_retrieval_ids": [], "markers": ["rs7731626"], "values": {"grch38_location": "5:56148856-56148856", "strand": 1, "allele_string": "G/A/C", "common_alleles": ["A", "G"], "frequency_source": "gnomADg:ALL", "frequencies": {"A": 0.2993, "G": 0.7007}}}
{"id": "C-X-HI-rs7731626-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs7731626"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs2431697-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "T is the effect allele with the direction stated in the proposed row in 2 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Yin 2020 + Bentham 2015.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-048", "R-X-HI-049", "R-X-HI-050"], "cross_source_retrieval_ids": [], "markers": ["rs2431697"], "values": {"effect_allele": "T", "records": [{"accession": "GCST011956", "pmid": "33272962", "ancestry": ["EAS"], "cohorts": [], "effect": "OR 1.24 (1.20-1.28)", "p_value": 1e-28}, {"accession": "GCST003155", "pmid": "26502338", "ancestry": ["EUR"], "cohorts": [], "effect": "OR 1.26", "p_value": 8e-28}]}}
{"id": "C-X-HI-rs2431697-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are C/T at 5:160452971; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-051"], "cross_source_retrieval_ids": [], "markers": ["rs2431697"], "values": {"grch38_location": "5:160452971-160452971", "strand": 1, "allele_string": "T/C", "common_alleles": ["C", "T"], "frequency_source": "gnomADg:ALL", "frequencies": {"C": 0.4384, "T": 0.5616}}}
{"id": "C-X-HI-rs2431697-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs2431697"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs7097397-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "G is the effect allele with the direction stated in the proposed row in 3 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Zhu 2026 + Yin 2020.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-052", "R-X-HI-053", "R-X-HI-054", "R-X-HI-055"], "cross_source_retrieval_ids": [], "markers": ["rs7097397"], "values": {"effect_allele": "G", "records": [{"accession": "GCST90999828", "pmid": "42581184", "ancestry": ["EUR"], "cohorts": ["UKB", "FINNGEN", "MVP"], "effect": "beta +0.1237 (0.091-0.156) [unit]", "p_value": 5e-14}, {"accession": "GCST011956", "pmid": "33272962", "ancestry": ["EAS"], "cohorts": [], "effect": "OR 1.23 (1.19-1.28)", "p_value": 2e-40}, {"accession": "GCST003156", "pmid": "26502338", "ancestry": ["EUR"], "cohorts": [], "effect": "OR 1.20", "p_value": 9e-12}]}}
{"id": "C-X-HI-rs7097397-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/G at 10:48817351; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-056"], "cross_source_retrieval_ids": [], "markers": ["rs7097397"], "values": {"grch38_location": "10:48817351-48817351", "strand": 1, "allele_string": "G/A/C/T", "common_alleles": ["A", "G"], "frequency_source": "gnomADg:ALL", "frequencies": {"G": 0.6799, "A": 0.3201}}}
{"id": "C-X-HI-rs7097397-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs7097397"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs7705526-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "A is the effect allele with the direction stated in the proposed row in 4 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Wen 2025 + Dorajoo 2019.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-057", "R-X-HI-058", "R-X-HI-059", "R-X-HI-060", "R-X-HI-061", "R-X-HI-062"], "cross_source_retrieval_ids": [], "markers": ["rs7705526"], "values": {"effect_allele": "A", "records": [{"accession": "GCST90558264", "pmid": "39948438", "ancestry": ["HISP"], "cohorts": ["MCPS"], "effect": "beta +0.067 (0.047-0.087) [unit]", "p_value": 1e-10}, {"accession": "GCST008366", "pmid": "31171785", "ancestry": ["CHN"], "cohorts": [], "effect": "beta +0.107 [unit]", "p_value": 4e-67}, {"accession": "GCST009856", "pmid": "32109421", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.082 (0.07-0.094) [unit]", "p_value": 5e-45}, {"accession": "GCST90278198", "pmid": "37216007", "ancestry": ["EUR"], "cohorts": ["BIOVU"], "effect": "beta +0.0767 (0.064-0.089) [unit]", "p_value": 8e-32}]}}
{"id": "C-X-HI-rs7705526-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/C at 5:1285859; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-063"], "cross_source_retrieval_ids": [], "markers": ["rs7705526"], "values": {"grch38_location": "5:1285859-1285859", "strand": 1, "allele_string": "C/A/G/T", "common_alleles": ["A", "C"], "frequency_source": "gnomADg:ALL", "frequencies": {"T": 0.0, "A": 0.2919, "C": 0.7081}}}
{"id": "C-X-HI-rs7705526-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs7705526"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs13059321-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "A is the effect allele with the direction stated in the proposed row in 2 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Liu 2026 + Jacobs 2024.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-064", "R-X-HI-065", "R-X-HI-066"], "cross_source_retrieval_ids": [], "markers": ["rs13059321"], "values": {"effect_allele": "A", "records": [{"accession": "GCST90837242", "pmid": "42509370", "ancestry": ["CHN"], "cohorts": [], "effect": "beta +0.0425 (0.027-0.058) [unit]", "p_value": 5e-08}, {"accession": "GCST90448630", "pmid": "39414775", "ancestry": ["SAS"], "cohorts": ["G&H"], "effect": "beta +0.057 (0.041-0.073) [unit]", "p_value": 1e-13}]}}
{"id": "C-X-HI-rs13059321-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/C at 3:129987798; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-067"], "cross_source_retrieval_ids": [], "markers": ["rs13059321"], "values": {"grch38_location": "3:129987798-129987798", "strand": 1, "allele_string": "C/A/T", "common_alleles": ["A", "C"], "frequency_source": "gnomADg:ALL", "frequencies": {"A": 0.498, "C": 0.502}}}
{"id": "C-X-HI-rs13059321-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs13059321"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs3184504-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "T is the effect allele with the direction stated in the proposed row in 9 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Verma 2024 + Figueredo 2024.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-068", "R-X-HI-069", "R-X-HI-070", "R-X-HI-071", "R-X-HI-072", "R-X-HI-073", "R-X-HI-074", "R-X-HI-075", "R-X-HI-076", "R-X-HI-077"], "cross_source_retrieval_ids": [], "markers": ["rs3184504"], "values": {"effect_allele": "T", "records": [{"accession": "GCST90475651", "pmid": "39024449", "ancestry": ["HISP"], "cohorts": ["MVP"], "effect": "beta +0.1519 (0.11-0.19) [unit]", "p_value": 3e-12}, {"accession": "GCST90319320", "pmid": "39067062", "ancestry": ["EUR"], "cohorts": ["EB", "FINNGEN", "UKBB"], "effect": "OR 1.20 (1.18-1.22)", "p_value": 6.0000000000000005e-117}, {"accession": "GCST90204167", "pmid": "36093044", "ancestry": ["EUR"], "cohorts": ["UKB", "FINNGEN"], "effect": "beta +0.192156 (0.18-0.21) [unit]", "p_value": 1e-127}, {"accession": "GCST90468138", "pmid": "39789286", "ancestry": ["EUR"], "cohorts": ["UKB"], "effect": "beta +0.199933 (0.18-0.22) [unit]", "p_value": 5e-103}]}}
{"id": "C-X-HI-rs3184504-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are C/T at 12:111446804; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-078"], "cross_source_retrieval_ids": [], "markers": ["rs3184504"], "values": {"grch38_location": "12:111446804-111446804", "strand": 1, "allele_string": "T/A/C/G", "common_alleles": ["C", "T"], "frequency_source": "gnomADg:ALL", "frequencies": {"C": 0.6763, "T": 0.3237}}}
{"id": "C-X-HI-rs3184504-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs3184504"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs10748781-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "C is the effect allele with the direction stated in the proposed row in 6 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Liu 2026 + Rand 2025.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-079", "R-X-HI-080", "R-X-HI-081", "R-X-HI-082", "R-X-HI-083", "R-X-HI-084", "R-X-HI-085"], "cross_source_retrieval_ids": [], "markers": ["rs10748781"], "values": {"effect_allele": "C", "records": [{"accession": "GCST90837315", "pmid": "42509370", "ancestry": ["CHN"], "cohorts": [], "effect": "beta +0.0443 (0.027-0.062) [unit]", "p_value": 5e-07}, {"accession": "GCST90572789", "pmid": "41238958", "ancestry": ["EUR"], "cohorts": ["CHB", "DBDS", "UKB", "HUNT", "MGI", "THYROIDOMICS"], "effect": "beta +0.059 (0.055-0.063) [unit]", "p_value": 2e-163}, {"accession": "GCST90296333", "pmid": "37872160", "ancestry": ["EUR"], "cohorts": ["UKB", "EXCEED"], "effect": "beta +0.0524 (0.047-0.058) [unit]", "p_value": 3e-83}, {"accession": "GCST90662868", "pmid": "40436827", "ancestry": ["KOR"], "cohorts": ["KCPS"], "effect": "beta +0.0672859 (0.059-0.076) [unit]", "p_value": 4.9999999999999996e-57}]}}
{"id": "C-X-HI-rs10748781-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/C at 10:99523573; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-086"], "cross_source_retrieval_ids": [], "markers": ["rs10748781"], "values": {"grch38_location": "10:99523573-99523573", "strand": 1, "allele_string": "C/A/G", "common_alleles": ["A", "C"], "frequency_source": "gnomADg:ALL", "frequencies": {"A": 0.6719, "C": 0.3281}}}
{"id": "C-X-HI-rs10748781-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs10748781"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs10799824-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "G is the effect allele with the direction stated in the proposed row in 4 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Jacobs 2024 + Porcu 2013.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-087", "R-X-HI-088", "R-X-HI-089", "R-X-HI-090", "R-X-HI-091"], "cross_source_retrieval_ids": [], "markers": ["rs10799824"], "values": {"effect_allele": "G", "records": [{"accession": "GCST90448634", "pmid": "39414775", "ancestry": ["SAS"], "cohorts": ["G&H"], "effect": "beta +0.134 (0.11-0.16) [unit]", "p_value": 6e-34}, {"accession": "GCST001856", "pmid": "23408906", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.099 (0.066-0.132) [unit]", "p_value": 1e-08}, {"accession": "GCST90296333", "pmid": "37872160", "ancestry": ["EUR"], "cohorts": ["UKB", "EXCEED"], "effect": "beta +0.1235 (0.12-0.13) [unit]", "p_value": 8e-271}, {"accession": "GCST90662868", "pmid": "40436827", "ancestry": ["KOR"], "cohorts": ["KCPS"], "effect": "beta +0.137494 (0.13-0.15) [unit]", "p_value": 3e-139}]}}
{"id": "C-X-HI-rs10799824-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/G at 1:19514680; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-092"], "cross_source_retrieval_ids": [], "markers": ["rs10799824"], "values": {"grch38_location": "1:19514680-19514680", "strand": 1, "allele_string": "G/A", "common_alleles": ["A", "G"], "frequency_source": "gnomADg:ALL", "frequencies": {"A": 0.1762, "G": 0.8238}}}
{"id": "C-X-HI-rs10799824-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs10799824"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs13015993-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "A is the effect allele with the direction stated in the proposed row in 2 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Jacobs 2024 + Porcu 2013.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-093", "R-X-HI-094", "R-X-HI-095"], "cross_source_retrieval_ids": [], "markers": ["rs13015993"], "values": {"effect_allele": "A", "records": [{"accession": "GCST90448634", "pmid": "39414775", "ancestry": ["SAS"], "cohorts": ["G&H"], "effect": "beta +0.089 (0.073-0.105) [unit]", "p_value": 5e-31}, {"accession": "GCST001856", "pmid": "23408906", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.095 (0.066-0.124) [unit]", "p_value": 8e-11}]}}
{"id": "C-X-HI-rs13015993-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/G at 2:216760800; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-096"], "cross_source_retrieval_ids": [], "markers": ["rs13015993"], "values": {"grch38_location": "2:216760800-216760800", "strand": 1, "allele_string": "G/A/C", "common_alleles": ["A", "G"], "frequency_source": "gnomADg:ALL", "frequencies": {"A": 0.6443, "G": 0.3557}}}
{"id": "C-X-HI-rs13015993-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs13015993"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
{"id": "C-X-HI-rs3813582-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "T is the effect allele with the direction stated in the proposed row in 2 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Jee 2025 + Porcu 2013.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-097", "R-X-HI-098", "R-X-HI-099"], "cross_source_retrieval_ids": [], "markers": ["rs3813582"], "values": {"effect_allele": "T", "records": [{"accession": "GCST90662868", "pmid": "40436827", "ancestry": ["KOR"], "cohorts": ["KCPS"], "effect": "beta +0.126382 (0.12-0.14) [unit]", "p_value": 5e-177}, {"accession": "GCST001856", "pmid": "23408906", "ancestry": ["EUR"], "cohorts": [], "effect": "beta +0.115 (0.088-0.142) [unit]", "p_value": 6e-17}]}}
{"id": "C-X-HI-rs3813582-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are C/T at 16:79715456; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-100"], "cross_source_retrieval_ids": [], "markers": ["rs3813582"], "values": {"grch38_location": "16:79715456-79715456", "strand": 1, "allele_string": "T/C/G", "common_alleles": ["C", "T"], "frequency_source": "gnomADg:ALL", "frequencies": {"T": 0.7191, "C": 0.2809}}}
{"id": "C-X-HI-rs3813582-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N); not on OE24. Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143"], "markers": ["rs3813582"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": null}}}
{"id": "C-X-HI-rs7955258-DIRECTION", "source": "S-GWASCAT-V2", "locator": "associations[].snp_effect_allele with beta or or_per_copy_num", "statement": "G is the effect allele with the direction stated in the proposed row in 4 eligible concordant GWAS Catalog V2 records; no screened record is discordant. Qualifying independent pair: Jacobs 2024 + Rand 2025.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-101", "R-X-HI-102", "R-X-HI-103", "R-X-HI-104", "R-X-HI-105"], "cross_source_retrieval_ids": [], "markers": ["rs7955258"], "values": {"effect_allele": "G", "records": [{"accession": "GCST90448634", "pmid": "39414775", "ancestry": ["SAS"], "cohorts": ["G&H"], "effect": "beta +0.069 (0.055-0.083) [unit]", "p_value": 6e-22}, {"accession": "GCST90572789", "pmid": "41238958", "ancestry": ["EUR"], "cohorts": ["CHB", "DBDS", "UKB", "HUNT", "MGI", "THYROIDOMICS"], "effect": "beta +0.041 (0.037-0.045) [unit]", "p_value": 5.9999999999999996e-77}, {"accession": "GCST90296333", "pmid": "37872160", "ancestry": ["EUR"], "cohorts": ["UKB", "EXCEED"], "effect": "beta +0.0477 (0.043-0.053) [unit]", "p_value": 5.999999999999999e-76}, {"accession": "GCST90662868", "pmid": "40436827", "ancestry": ["KOR"], "cohorts": ["KCPS"], "effect": "beta +0.05047 (0.043-0.058) [unit]", "p_value": 2e-35}]}}
{"id": "C-X-HI-rs7955258-ALLELES", "source": "S-ENSEMBL", "locator": "mappings[] allele_string, populations[] gnomADg:ALL", "statement": "Forward-strand GRCh38 alleles with frequency >= 0.001 are A/G at 12:461781; the site is non-palindromic.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-106"], "cross_source_retrieval_ids": [], "markers": ["rs7955258"], "values": {"grch38_location": "12:461781-461781", "strand": 1, "allele_string": "A/G/T", "common_alleles": ["A", "G"], "frequency_source": "gnomADg:ALL", "frequencies": {"A": 0.4636, "G": 0.5364}}}
{"id": "C-X-HI-rs7955258-ARRAY", "source": "S-X-MANIFEST-INDEX", "locator": "table p, matched by probe name (N), variant-name suffix (V) or GRCh37 position+allele (P)", "statement": "Base-array manifest membership: on GSA v1(N), GSA v2(N), GSA v3(N), OE24(N). Vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "expansion-research-subagent", "retrieval_ids": ["R-X-HI-002"], "cross_source_retrieval_ids": ["R148", "R149", "R143", "R147"], "markers": ["rs7955258"], "values": {"membership": {"GSAv1": "N", "GSAv2": "N", "GSAv3": "N", "OE24": "N"}}}
```

### 5.4 history

```jsonl
{"id": "H-X-HI-rs3820282-DIRECTION", "claim": "C-X-HI-rs3820282-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3820282-ALLELES", "claim": "C-X-HI-rs3820282-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3820282-ARRAY", "claim": "C-X-HI-rs3820282-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10453225-DIRECTION", "claim": "C-X-HI-rs10453225-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10453225-ALLELES", "claim": "C-X-HI-rs10453225-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10453225-ARRAY", "claim": "C-X-HI-rs10453225-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs1400974-DIRECTION", "claim": "C-X-HI-rs1400974-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs1400974-ALLELES", "claim": "C-X-HI-rs1400974-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs1400974-ARRAY", "claim": "C-X-HI-rs1400974-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7759938-DIRECTION", "claim": "C-X-HI-rs7759938-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7759938-ALLELES", "claim": "C-X-HI-rs7759938-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7759938-ARRAY", "claim": "C-X-HI-rs7759938-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs2277339-DIRECTION", "claim": "C-X-HI-rs2277339-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs2277339-ALLELES", "claim": "C-X-HI-rs2277339-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs2277339-ARRAY", "claim": "C-X-HI-rs2277339-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3764147-DIRECTION", "claim": "C-X-HI-rs3764147-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3764147-ALLELES", "claim": "C-X-HI-rs3764147-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3764147-ARRAY", "claim": "C-X-HI-rs3764147-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs56167332-DIRECTION", "claim": "C-X-HI-rs56167332-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs56167332-ALLELES", "claim": "C-X-HI-rs56167332-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs56167332-ARRAY", "claim": "C-X-HI-rs56167332-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7731626-DIRECTION", "claim": "C-X-HI-rs7731626-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7731626-ALLELES", "claim": "C-X-HI-rs7731626-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7731626-ARRAY", "claim": "C-X-HI-rs7731626-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs2431697-DIRECTION", "claim": "C-X-HI-rs2431697-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs2431697-ALLELES", "claim": "C-X-HI-rs2431697-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs2431697-ARRAY", "claim": "C-X-HI-rs2431697-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7097397-DIRECTION", "claim": "C-X-HI-rs7097397-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7097397-ALLELES", "claim": "C-X-HI-rs7097397-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7097397-ARRAY", "claim": "C-X-HI-rs7097397-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7705526-DIRECTION", "claim": "C-X-HI-rs7705526-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7705526-ALLELES", "claim": "C-X-HI-rs7705526-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7705526-ARRAY", "claim": "C-X-HI-rs7705526-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs13059321-DIRECTION", "claim": "C-X-HI-rs13059321-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs13059321-ALLELES", "claim": "C-X-HI-rs13059321-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs13059321-ARRAY", "claim": "C-X-HI-rs13059321-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3184504-DIRECTION", "claim": "C-X-HI-rs3184504-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3184504-ALLELES", "claim": "C-X-HI-rs3184504-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3184504-ARRAY", "claim": "C-X-HI-rs3184504-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10748781-DIRECTION", "claim": "C-X-HI-rs10748781-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10748781-ALLELES", "claim": "C-X-HI-rs10748781-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10748781-ARRAY", "claim": "C-X-HI-rs10748781-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10799824-DIRECTION", "claim": "C-X-HI-rs10799824-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10799824-ALLELES", "claim": "C-X-HI-rs10799824-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs10799824-ARRAY", "claim": "C-X-HI-rs10799824-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs13015993-DIRECTION", "claim": "C-X-HI-rs13015993-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs13015993-ALLELES", "claim": "C-X-HI-rs13015993-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs13015993-ARRAY", "claim": "C-X-HI-rs13015993-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3813582-DIRECTION", "claim": "C-X-HI-rs3813582-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3813582-ALLELES", "claim": "C-X-HI-rs3813582-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs3813582-ARRAY", "claim": "C-X-HI-rs3813582-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7955258-DIRECTION", "claim": "C-X-HI-rs7955258-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7955258-ALLELES", "claim": "C-X-HI-rs7955258-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
{"id": "H-X-HI-rs7955258-ARRAY", "claim": "C-X-HI-rs7955258-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "expansion-research-subagent", "verification_after": "local", "note": "Recorded from locally stored API responses; effect sizes are Catalog-derived and not checked against the primary papers."}
```

## 6. Existing-row gate failures (part e; proposals only, nothing applied)

Gate wording applies to promotion; rows already in a pack at tier C or D were curated under looser rules, so the list distinguishes how each row fails. Position-and-allele lookup against the manifest index was run for every existing row that had no GSA revision by name. No tier or content change has been made; tier-label changes need user approval.

### 6.1 Gate 1 failures at tier B (single cohort family)

| rsID | pack | trait | problem | proposal |
|---|---|---|---|---|
| rs784420 (LHFPL2) | hormones_reproductive | testosterone | Both cited sources (PMIDs 32042192, 40229599) are UK Biobank-derived; one cohort family. | Demote to a lower tier or hold until an independent cohort replicates. |
| rs1171617 (SLC16A9) | hormones_reproductive | testosterone | Both cited sources (32042192, 34321204) are UK Biobank-derived. | Same. |
| rs590097 (MIR4435-2HG) | hormones_reproductive | testosterone | Same two UK Biobank-derived sources; also on no GSA revision (OE24 only). | Same, plus gate 3 below. |

### 6.2 Gate 3 failures: no GSA revision by probe name, variant name or position+allele

| rsID | pack | gene (pack) | tier | OmniExpress-24 | note |
|---|---|---|---|---|---|
| rs10895068 | hormones_reproductive | PGR | D | no |  |
| rs6259 | hormones_reproductive | SHBG | B | yes |  |
| rs1799941 | hormones_reproductive | SHBG | B | yes |  |
| rs6165 | hormones_reproductive | FSHR | C | yes |  |
| rs523349 | hormones_reproductive | SRD5A2 | C | no |  |
| rs9282858 | hormones_reproductive | SRD5A2 | C | yes |  |
| rs9282861 | hormones_reproductive | SULT1A1 | C | no | no GRCh37 position found; position lookup not possible |
| rs4757144 | hormones_reproductive | RGS7 | D | yes |  |
| rs114741500 | hormones_reproductive | ESC_EZ_COM | D | no |  |
| rs184700 | hormones_reproductive | HRH1 | D | no |  |
| rs4141819 | hormones_reproductive | INTERGENIC | D | yes |  |
| rs4785384 | hormones_reproductive | HEATR3 loc | D | no |  |
| rs1812264 | hormones_reproductive | LOC1053759 | D | no |  |
| rs7907606 | hormones_reproductive | OBFC1 locu | D | no |  |
| rs7124615 | hormones_reproductive | SCGB1C1 / | D | no |  |
| rs10835889 | hormones_reproductive | WT1 locus | D | no |  |
| rs7318880 | hormones_reproductive | FLT1 | D | no |  |
| rs590097 | hormones_reproductive | MIR4435-2H | B | yes |  |
| rs179247 | thyroid_autoimmune | TSHR | C | yes |  |
| rs10917469 | thyroid_autoimmune | CAPZB | B | no |  |
| rs5742909 | thyroid_autoimmune | CTLA4 | D | no |  |
| rs907715 | thyroid_autoimmune | IL21 | D | no |  |
| rs713041 | thyroid_autoimmune | GPX4 | C | yes |  |
| rs28665122 | thyroid_autoimmune | SELENOS | D | no |  |
| rs853326 | thyroid_autoimmune | TG | D | yes |  |
| rs2071400 | thyroid_autoimmune | TG | D | no |  |
| rs3783949 | thyroid_autoimmune | TPO | D | yes |  |
| rs11650354 | immune_autoimmune_general | HLA-C | B | yes |  |
| rs1107946 | connective_tissue | COL1A1 | C | no |  |
| rs13946 | connective_tissue | COL5A1 | C | yes |  |
| rs2104772 | connective_tissue | TNC | D | yes |  |
| rs8176747 | blood_groups_transfusion | ABO | A | no |  |
| rs7682260 | blood_groups_transfusion | GYPA | A | no |  |
| rs7687256 | blood_groups_transfusion | GYPA | A | no |  |
| rs7658293 | blood_groups_transfusion | GYPA | A | no |  |
| rs676785 | blood_groups_transfusion | RHCE | A | no |  |
| rs2802292 | longevity_aging_resilience | FOXO3 | B | no |  |
| rs1935949 | longevity_aging_resilience | FOXO3 | B | yes |  |
| rs9527025 | longevity_aging_resilience | KL | C | no |  |
| rs854560 | longevity_aging_resilience | PON1 | C | no |  |
| rs10156191 | core | AOC1 | C | yes |  |
| rs601338 | core | FUT2 | B | yes |  |
| rs1801198 | core | TCN2 | C | yes |  |

Proposal: rows at tier A or B in this list (for example rs1799941 and rs6259 in SHBG, rs8176747 ABO, the GYPA/RHCE blood-group rows rs7682260, rs7687256, rs7658293, rs676785, the FOXO3 rows rs2802292 and rs1935949, rs601338 FUT2, rs10917469, rs11650354) either need an array-coverage caveat in `raw_dna_limitation` ("not on the Illumina GSA arrays; may be absent from your file") or demotion pending a documented array source. A row can still be valid for an array that carries it (OmniExpress-24 carries some), so removal is not recommended; the user must decide the policy (decision D3). The blood-group rows may be intended for typing from imputed or other-vendor data; confirm intent.

### 6.3 Strand and evidence flags

| rsID | pack | issue | proposal |
|---|---|---|---|
| rs42524 (COL1A2) | connective_tissue | C/G palindromic, tier D, `orientation_source` cites dbSNP only with no strand basis; `audit:marker-inventory` already lists it as quarantined (strand unverified) together with rs12934922, rs222747 and rs6295 | Fail closed: add explicit forward-strand evidence plus an allele frequency far from 50% or remove the row. |
| rs34536443 (TYK2), rs9939609 (FTO) | immune / core | Tier B but palindromic or ambiguous-strand pair; strand basis needs re-verification | Verify forward-strand basis and record it in `orientation_source`. |
| rs2476601 (PTPN22) | immune_autoimmune_general | `effect_magnitude: "large"` rests on OR 4.57 for RF-positive RA only; hazard recorded in AGENTS.md | Keep the phenotype in the evidence record; confirm the magnitude is not shown without the subtype. |
| rs4704397, rs2395029, rs10516487, rs7675998, rs1205, rs708272, rs6259 | various | Only one Catalog PMID in the domain-filtered scan (single-study at tier B); the domain filter may hide other studies | Re-verify with a non-filtered rs_id query; demote if truly single-study. |
| rs1800012, rs1815739, rs755017, rs3798220, rs762551, rs5751876, rs1800566 | various | Zero hits in the domain-filtered Catalog scan | Verify against the Catalog without the domain filter before keeping tier B. |
| rs9273363, rs2187668, rs7454108, rs660895, rs3135388, rs2395029, rs11650354, rs12191877 | immune / hla | HLA tag SNPs | Confirm the copy never presents them as HLA typing (AGENTS.md rule). rs7454108 was already fixed by P3. |

Also: some existing rows are same-locus neighbours of better-supported array proxies (for example rs1205 versus other CRP-locus signals). That is a redundancy point only; no removal is proposed without a measured LD check.

## 7. Integrator file list (part d)

For each applied PROMOTE row the integrator must touch:

* `src/lib/marker-packs/` (source) and `src-tauri/App/Data/marker-packs/` (runtime mirror) for the four affected packs (`hormones_reproductive`, `thyroid_autoimmune`, `immune_autoimmune_general`, `longevity_aging_resilience`); keep the two copies identical. Rows go in the `markers` array.
* `layperson_translations.json` (and `translation_groups` if used).
* `discovery_catalog.json` (both copies): required, see 4.y.
* `runtime_validation_summary.json` (both copies): `pack_counts` and `discovery_records`, see 4.z.
* `research/evidence/sources.jsonl`, `retrievals.jsonl`, `claims.jsonl`, `history.jsonl` using Part 5 as a template, with content-addressed artifact copies under `research/artifacts/`.
* `pnpm run packs:shipped-hashes` after the pack content is final.
* `README.md` (marker counts if stated) and `ARCHITECTURE.md` via `scripts/generate_architecture.py` if the file layout changed (it should not).
* `TASKS.md` / local `MEMORY.md` handoff.

Verification to run after applying: `pnpm run validate:packs`, `pnpm run audit:directional-copy`, `pnpm run audit:markers`, `pnpm run audit:resources`, `pnpm run audit:content`, `pnpm run audit:marker-inventory`, `python3 scripts/backfill_allele_sets.py audit --cache <cache>` (needs a cache argument; not run here), `python3 scripts/research_evidence.py check` after registry rows are entered (not run here), `pnpm run packs:shipped-hashes`, then `pnpm test` and `pnpm run check` (stop `tauri:dev` first). The six `node` audits named first were run on a scratch copy (below); the others were not.

Packs that need no change from this dossier: `connective_tissue`, `blood_groups_transfusion`, `hematology`, `core` (no PROMOTE candidate; the haematology candidates are research-only under D1).

## 8. Blocked sources and limitations

* **Blocked:** `ftp.ebi.ac.uk:443` refused connections after the 73.5 MB associations download completed, so the companion studies file download failed. Per the stop rule it was not retried or evaded; study ancestry and cohort data were taken from the V2 `studies/{GCST}` endpoint instead (a few hundred polite single requests).
* No CAPTCHA, login, paywall or rate-limit challenge was met. The `robots.txt` stance recorded by the user (advisory for polite targeted research) was applied.
* **Europe PMC** requests were very slow (about 22 s each) and were abandoned; no full-text paper was read.
* **Unverified:** effect sizes and units (Catalog-derived), gene labels (Catalog mapped genes), cohort-overlap beyond the listed cohorts, LD with existing rows, and vendor-chip (non-Illumina) presence.
* Ensembl `pops=1` responses were fetched individually (about 15 s each under load); batch POST does not return populations.
* The bulk TSV is in the git-ignored `research/artifacts/exp-hormone-2026-12-15/` and is not content-addressed yet.

## 9. Decisions needed from the user

* **D1: European-versus-European independence.** Does a classical pre-2016 consortium versus UK Biobank versus MVP versus FinnGen count as independent? This dossier says no (held at RESEARCH-ONLY): `rs71508903`, `rs33980500`, `rs13007705`, `rs3811444` (EUR-only pairs) and `rs1893592` (EUR and Japanese inside one paper) would otherwise promote. Say yes and they are promotable with the same rows format, subject to the same array checks.
* **D2: X-linked candidates.** `rs1804495` (SERPINA7) stays research-only until the hemizygous handling is confirmed to cover it.
* **D3: array-coverage policy for existing rows** (Part 6.2): caveat, demote, or leave.
* **D4: UK Biobank-only testosterone rows** (rs784420, rs1171617, rs590097): demote or keep.
* **D5: Chinese-only PCOS loci** (rs13429458, rs2479106, rs10818854): remain research-only without a European replication of the same SNP.
* **D6: tier policy.** All rows are proposed at B. Any change to the tier labels needs approval.
* **D7: gene-label check.** Approve an Ensembl/dbSNP gene-label check pass before integration.
