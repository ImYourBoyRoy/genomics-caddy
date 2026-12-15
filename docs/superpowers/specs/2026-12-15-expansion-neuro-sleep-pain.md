# Expansion dossier: neuropsych, sleep and pain_migraine_sensory (2026-12-15)

Status: COMPLETE for this pass. Research output only. No marker pack, script, source, registry file, `TASKS.md`, `AGENTS.md`, `README.md`, `ARCHITECTURE.md` or other spec was edited. Nothing was committed or pushed.

Author: claude (research subagent). Date: 2026-12-15. All numbers below were re-read from the stored artifacts in `research/artifacts/exp-neuro-2026-12-15/` (git-ignored) with `python3 -I`.

## 0. Bottom line

- **7 markers pass every gate (PROMOTE): six myopia / refractive-error markers and one hearing marker, all proposed for `pain_migraine_sensory`.** No sleep or neuropsych marker passes.
- The reason is structural, not a lack of effort. Nearly all chronotype, insomnia, sleep-duration, psychiatric, cognition and neurodegeneration GWAS records in the Catalog come from one of three shared data pools (UK Biobank, 23andMe, PGC), so two *independent* genome-wide-significant records almost never exist; and 3,633 of the 4,561 genome-wide-significant trait leads are on no retained Illumina manifest while another 441 are on OmniExpress only.
- The best sleep candidate, **rs10157197** (chronotype, CIART / C1orf54 region), has genuine independent evidence (UK Biobank discovery plus a separately genome-wide-significant 23andMe replication) but is on **no GSA revision** (OmniExpress-24 only, confirmed by name, alias and GRCh37 position), so it fails the array gate and is RESEARCH-ONLY.
- **Existing rows**: of the 69 existing SNP rows in the three packs, **29 fail a hard gate** (on no GSA revision, palindromic without a usable basis, missing allele set, no Catalog V2 record, or single-study / overlapping-cohort evidence), 2 need an independence review, and about 20 candidate-gene rows (tiers C and D) carry no GWAS gate claim at all; see section 6 (e). Proposed actions are demotion or removal proposals only; nothing was applied.
- Decisions needed from the user are in section 7.

## 1. Scope, method and honest limits

Domain: packs `neuropsych` (103 markers), `sleep` (48), `pain_migraine_sensory` (31); traits: chronotype, sleep duration, insomnia, restless legs, migraine, pain, hearing, vision (refractive error), taste, cognition/educational attainment context, ADHD / depression / schizophrenia / bipolar context, neurodegeneration context.

Pipeline (all sequential, honest user agent `GenomicsCaddyResearch/1.0`, about 0.6 s spacing; scripts in `research/artifacts/exp-neuro-2026-12-15/derived/method/*.py.txt`):

1. **Lead harvest.** GWAS Catalog REST V2 `associations?efo_id=...&size=100&sort=p_value&direction=asc`, the first two to three pages of 100 per trait sorted by P value (114 pages; chronotype `EFO_0008328` was also paged through unsorted, 14 pages), 47 trait sets (EFO / MONDO / HP / GO ids covering the traits above). 11,519 association records parsed; single-SNP, effect-allele-bearing, genome-wide-significant (P <= 5e-8) records gave **4,561 distinct lead rsIDs**. Because the harvest is p-sorted and capped, EFO level is a lead generator only; every gate was checked on per-rsID records.
2. **Array gate.** Each lead was name- and alias-scanned against the four retained base-array manifests (GSA-24 v1.0 C1, v2.0 A1, v3.0 A1, OmniExpress-24 v1.3 A1; all GRCh37). Result: 3,633 on none, 441 OmniExpress only, **487 on at least one GSA revision**, of which 20 palindromic by probe alleles and **467 non-palindromic**. 20 of those are already in a pack (kept for the existing-row audit); the other **447** went to step 3. Variant-token probe names (`V` codes, e.g. `GSA-rsNNN`) are counted as present; position-only matches were checked only for the four leads where it mattered. The lead scan matched by probe name, merged-rsID alias and variant-token name only. It did **not** search by position, except for four leads (rs10157197, rs9961653, rs12140153, rs1380703). The 2026-12-14 measurement showed that exact-name lookup alone misses a share of present markers (38, 44 and 33 of the pack hits on GSA v1.0, v2.0, v3.0), so some of the 3,633 and 441 failures below could be false negatives; that error direction only hides candidates (fail-closed) and never promotes one. The existing-row audit in section (e) uses the stronger name-plus-position measurement of 2026-12-14.
3. **Per-rsID gate check.** `associations?rs_id=<rsID>&size=200` for the 447 survivors, the 69 existing SNP rows and 8 extra chronotype leads (591 rsIDs in total). Effect alleles were normalised to the forward strand with the manifest probe alleles / Ensembl alleles (several studies report the complement letter for non-palindromic SNPs), direction was computed from the V2 OR / beta text per trait polarity (never the reported "risk allele"), and records were grouped by cohort. Cohort comes from the Catalog `studies/{GCST}` record (`cohort`, sample size, ancestry) where present and otherwise from the paper abstract (Europe PMC) or full text (PMC).
4. **Allele set / strand / gene.** Ensembl GRCh38 `/variation/human/{rs}?pops=1`, Ensembl VEP and NCBI dbSNP refsnp for every PROMOTE marker.
5. **Independence rules applied.** UK Biobank-derived records are one group (including Han 2020, Clark 2022, Guggenheim 2022, Xue 2022, Jones 2016/2019, Lane, Dashti, Jansen, Watanabe); 23andMe pooled with UKB (Jones 2019, Jansen 2019) overlaps both; PGC2/PGC3 and every trans-ancestry meta-analysis that includes PGC overlap; IHGC 2013/2016/2022 and the studies built on them overlap; MVP, CREAM, deCODE, NHS/HPFS, Biobank Japan, FinnGen, WGHS and GERA are separate pools. A record from a pooled multi-cohort meta-analysis (Cheng 2026) is shown but never counted. Cohort membership was taken from the Catalog `cohort` field or the paper abstract where stated (confirmed: Jones 2019 UKB + 23andMe, Lane 2019 UKB, Clark 2022 / Guggenheim 2022 / Xue 2022 UKB, Praveen 2022 includes UKB, Verma 2024 MVP). For Jansen 2019, Watanabe 2022 and Han 2020 the Catalog cohort field is empty and the abstracts retrieved do not name the cohorts; their UK Biobank (and 23andMe for Jansen) membership comes from the published study designs and is not confirmed from a stored artifact. This affects only RESEARCH-ONLY verdicts and the myopia count, where UKB is already represented by Clark / Guggenheim / Xue and the other two groups are independent of it.

Limits and unresolved items (fail-closed):

- **Europe PMC returned HTTP 503** for three `fullTextXML` requests and for two follow-up probes (search and full text) at about 02:00 MST on 2026-12-15, after earlier batches had succeeded. I stopped retrying Europe PMC and switched to NCBI PMC `efetch` (also an allowed source), which worked. The Jones 2019 supplementary workbook (per-cohort UKB / 23andMe effects) was **not downloaded**: a file download needs your explicit permission (see section 7). Unresolved consequence: chronotype loci found only in Jones 2019 / Jansen 2019 stay RESEARCH-ONLY.
- GWAS Catalog V2 per-record polarity conventions vary; the Solouki 2010 refractive-error record for rs634990 uses a sign convention that could not be reconciled with the other cohorts and was not counted.
- Effect sizes come from the Catalog V2 record, not a re-read of each paper, so no `effect_evidence` is proposed with `primary_source_checked`; numbers in `interpretation` text are marked as Catalog-record values.
- Vendor-chip presence is **not proven** for any marker. Membership was measured on four Illumina base-array manifests only (GSA v1.0 C1, v2.0 A1, v3.0 A1, OmniExpress-24 v1.3 A1); 23andMe, AncestryDNA, MyHeritage and other vendors use customised chips (`C-R1-COVERAGE-2026-12-14`, `C-PACKS-MANIFEST-MEMBERSHIP-2026-12-14`).
- No CAPTCHA, login, paywall or block was met on GWAS Catalog, Ensembl, dbSNP or NCBI. No logged-in browser was used.

## 2. (a) Candidate table

### 2.1 Screening funnel

| Stage | Count |
|---|---|
| Catalog trait sets harvested | 47 sets (plus per-PMID pulls for Gottlieb 2015 and Dashti 2019 sleep duration) |
| Association records parsed | 11,519 (+ 113 sleep-duration records) |
| Distinct genome-wide-significant lead rsIDs | 4,561 (+ 86 sleep-duration leads) |
| On no retained manifest (by name / alias) | 3,633 |
| OmniExpress-24 only (fails "on a GSA revision") | 441 |
| On at least one GSA revision | 487 (sleep-duration set: 3 of 86) |
| ... palindromic by probe alleles | 20 (fail) |
| ... non-palindromic | 467 (20 already in a pack, 447 new) |
| With >= 2 genome-wide-significant PMIDs in one trait family (any cohort) | 161 rsIDs |
| Per-rsID checks run | 591 rsIDs |
| **PROMOTE** | **7** |
| RESEARCH-ONLY (named below, some grouped) | 83 unique rsIDs (79 from the 447 new survivors; rs1380703 and rs13107325 from the sleep-duration set; others from chronotype follow-up) |
| REJECT (hard gate fail, counted not listed) | every other screened lead, by the counts in section 2.4 |

### 2.2 PROMOTE verdicts (all gates pass)

Gates: G1 two concordant independent studies; G2 non-palindromic; G3 on at least one GSA revision (measured membership, vendor chips not proven); G4 direction computed and recorded; G5 forward-strand GRCh38 allele set from dbSNP/Ensembl; G6 phenotype and population stated.

| rsID | Gene (dbSNP / Ensembl) | Trait | Effect allele and direction | Independent cohort groups with genome-wide-significant concordant records | Palindromic? | GSA-24 v1.0 / v2.0 / v3.0 / OmniExpress-24 | Allele set (GRCh38, forward) | Verdict |
|---|---|---|---|---|---|---|---|---|
| rs12193446 | LAMA2 | Refractive error / myopia | **G** = less myopic (A, 90.7% in Europeans, is more myopic) | CREAM+23andMe, UKB (3 papers), MVP (EUR + multi-ancestry); also axial-length CREAM | No (A / G) | present / present / present / absent | A / G (ref A), GRCh38 6:129498893, strand + | **PROMOTE** |
| rs7744813 | KCNQ5 | Refractive error / myopia | **A** = more myopic | CREAM, CREAM+23andMe, UKB (3 papers), MVP (2 analyses), TMM Japan axial length | No (A / C) | present / present / present / absent | A / C (ref C), GRCh38 6:72933566, strand + | **PROMOTE** |
| rs634990 | GJD2 region (intergenic) | Refractive error / myopia | **C** = more myopic | UKB, MVP (EUR + multi-ancestry); Rotterdam 2010 not counted (sign unresolved); pooled Cheng 2026 concordant | No (C / T) | present / present / present / present | C / T (ref T), GRCh38 15:34713872, strand + | **PROMOTE** |
| rs1550094 | PRSS56 (missense) | Refractive error / myopia | **G** = more myopic | CREAM+23andMe, UKB (3 papers), MVP (2 analyses) | No (A / G) | present / present / present / absent | A / G (ref G), GRCh38 2:232520686, strand + | **PROMOTE** |
| rs7042950 | RORB | Refractive error / myopia | **G** = more myopic | CREAM, CREAM+23andMe, UKB, MVP (2 analyses) | No (A / G) | present / present / present / present | A / G (ref A), GRCh38 9:74534921, strand + | **PROMOTE** |
| rs5442 | GNB3 (missense) / CDCA3 | Refractive error / myopia | **A** = more myopic | CREAM+23andMe, UKB (3 papers), MVP (EUR) | No (A / G) | present / present / present / absent | A / G (ref G), GRCh38 12:6845700, strand + | **PROMOTE** |
| rs9493627 | EYA4 (missense) | Age-related hearing impairment / hearing difficulty | **A** = higher odds (OR 1.04-1.05) | DHS+UKB+others, 14-cohort meta incl. UKB, UKB+NHS+HPFS, MVP (multi-ancestry; independent of UKB) | No (A / G) | present / present / present / present | A / G (ref G), GRCh38 6:133468590, strand + | **PROMOTE** |

Per-marker evidence follows. "Worse allele" in the last column is the forward-strand allele that the record associates with more myopia (or more hearing impairment) after polarity and strand normalisation; every listed record agrees. Rows labelled UKB are one cohort group however many papers; MVP, CREAM(+23andMe), TMM Japan and NHS/HPFS count as separate groups. Where the Catalog study record gives no cohort, the cohort is taken from the paper abstract (Han 2020 is UK Biobank per its abstract).

#### rs12193446 (LAMA2)

| PMID / GCST | Cohort group | Sample | Reported trait | Catalog effect allele (fwd) and effect | Worse allele |
|---|---|---|---|---|---|
| 24144296 / GCST002115 | CREAM | - | Axial length | A 0.1219 unit increase, P 1e-08 | **A** |
| 29808027 / GCST006290 | CREAM+23andMe | 104,293 European ancestry individuals | Myopia (age of diagnosis) | A 0.2514 unit decrease, P 4e-86 | **A** |
| 29808027 / GCST006291 | CREAM+23andMe | 145,366 European ancestry individuals, 2,610 Erasmus Rucphen | Spherical equivalent or myopia (age  | A 19.431 z score decrease, P 4e-84 | **A** |
| 29808027 / GCST006289 | CREAM+23andMe | 41,073 European ancestry individuals, 2,610 Erasmus Rucphen  | Spherical equivalent | A 0.2167 unit decrease, P 1e-16 | **A** |
| 39024449 / GCST90475880 | MVP [MVP] | 65,574 European ancestry cases, 333,242 European ancestry co | Myopia (PheCode 367.1) | A 0.1558 unit increase, P 1e-43 | **A** |
| 39024449 / GCST90480074 | MVP [MVP] | 20,300 African American or Afro-Caribbean cases, 84,944 Afri | Myopia (PheCode 367.1) | A 0.1523 unit increase, P 1e-33 | **A** |
| 39024449 / GCST90475882 | MVP [MVP] | 73,817 European ancestry cases, 320,870 European ancestry co | Hypermetropia (PheCode 367.8) | A 0.1139 unit decrease, P 3e-29 | **A** |
| 39024449 / GCST90480076 | MVP | - | Hypermetropia (PheCode 367.8) | A 0.1183 unit decrease, P 4e-25 | **A** |
| 42009823 / GCST90841193 | POOLED (UKB+GERA+FinnGen+23andMe+MVP+AllofUs; not counted) [UKB,GERA,FinnGen,23andMe,MVP,AllofUs] | 1,495,159 European ancestry individuals | Refractive error | A 0.1130653 SD unit decrease, P 1e-300 | **A** |
| 32352494 / GCST010378 | UKB | 95,827 European ancestry individuals | Spherical equivalent | G 0.42 unit increase, P 4e-107 | **A** |
| 36395078 / GCST90244789 | UKB [UKB] | 88,334 European ancestry individuals | Refractive error (autorefraction mea | A 0.414 unit decrease, P 7e-85 | **A** |
| 35841873 / GCST90134549 | UKB [UKB] | 27,993 European ancestry cases, 36,275 European ancestry con | Myopia | G 0.3336283 unit decrease, P 6e-62 | **A** |
| 31816047 / GCST009962 | UKB | 2,737 British ancestry cases, 47,635 British ancestry contro | High myopia | A OR 1.72, P 7e-23 | **A** |
| 37351342 / GCST90301672 | axial-length meta | - | Axial length | G 0.1698 unit decrease, P 5e-14 | **A** |

- Array: GSA v1.0 C1: `rs12193446` [A/G] fwd A/G GRCh37 6:129820038; GSA v2.0 A1: `rs12193446` [A/G] fwd A/G GRCh37 6:129820038; GSA v3.0 A1: `rs12193446` [A/G] fwd A/G GRCh37 6:129820038; OmniExpress-24 v1.3: absent. Present on a GSA revision by exact name, probe alleles consistent with the Ensembl set, not palindromic. Vendor-chip presence is not proven.
- Allele facts: see (c) claim `C-X-NEURO-ALLELESETS-2026-12-15`; Ensembl GRCh38 `6:129498893`; dbSNP gene label and VEP consequence agree with the gene shown in the table.

#### rs7744813 (KCNQ5)

| PMID / GCST | Cohort group | Sample | Reported trait | Catalog effect allele (fwd) and effect | Worse allele |
|---|---|---|---|---|---|
| 23396134 / GCST001858 | CREAM | 37,382 European ancestry individuals, 3,995 Chinese ancestry | Refractive error | C 0.112 unit increase, P 4e-09 | **A** |
| 29808027 / GCST006291 | CREAM+23andMe | 145,366 European ancestry individuals, 2,610 Erasmus Rucphen | Spherical equivalent or myopia (age  | A 14.555 z score decrease, P 5e-48 | **A** |
| 29808027 / GCST006290 | CREAM+23andMe | 104,293 European ancestry individuals | Myopia (age of diagnosis) | A 0.0928 unit decrease, P 7e-38 | **A** |
| 39024449 / GCST90475880 | MVP [MVP] | 65,574 European ancestry cases, 333,242 European ancestry co | Myopia (PheCode 367.1) | C 0.09043 unit decrease, P 2e-48 | **A** |
| 39024449 / GCST90480074 | MVP [MVP] | 20,300 African American or Afro-Caribbean cases, 84,944 Afri | Myopia (PheCode 367.1) | C 0.0805 unit decrease, P 8e-37 | **A** |
| 39024449 / GCST90475882 | MVP [MVP] | 73,817 European ancestry cases, 320,870 European ancestry co | Hypermetropia (PheCode 367.8) | C 0.069 unit increase, P 4e-31 | **A** |
| 39024449 / GCST90480076 | MVP | - | Hypermetropia (PheCode 367.8) | C 0.06438 unit increase, P 2e-25 | **A** |
| 42009823 / GCST90841193 | POOLED (UKB+GERA+FinnGen+23andMe+MVP+AllofUs; not counted) [UKB,GERA,FinnGen,23andMe,MVP,AllofUs] | 1,495,159 European ancestry individuals | Refractive error | A 0.0538441 SD unit decrease, P 6e-188 | **A** |
| 36246171 / GCST90239583 | TMM Japan | - | Axial length | A 0.061 unit increase, P 3e-10 | **A** |
| 32352494 / GCST010378 | UKB | 95,827 European ancestry individuals | Spherical equivalent | C 0.2 unit increase, P 3e-72 | **A** |
| 36395078 / GCST90244789 | UKB [UKB] | 88,334 European ancestry individuals | Refractive error (autorefraction mea | A 0.218 unit decrease, P 8e-64 | **A** |
| 35841873 / GCST90134549 | UKB [UKB] | 27,993 European ancestry cases, 36,275 European ancestry con | Myopia | C 0.1455045 unit decrease, P 2e-35 | **A** |
| 37351342 / GCST90301672 | axial-length meta | - | Axial length | A 0.1002 unit increase, P 9e-15 | **A** |

- Array: GSA v1.0 C1: `rs7744813` [A/C] fwd A/C GRCh37 6:73643289; GSA v2.0 A1: `rs7744813` [A/C] fwd A/C GRCh37 6:73643289; GSA v3.0 A1: `rs7744813` [A/C] fwd A/C GRCh37 6:73643289; OmniExpress-24 v1.3: absent. Present on a GSA revision by exact name, probe alleles consistent with the Ensembl set, not palindromic. Vendor-chip presence is not proven.
- Allele facts: see (c) claim `C-X-NEURO-ALLELESETS-2026-12-15`; Ensembl GRCh38 `6:72933566`; dbSNP gene label and VEP consequence agree with the gene shown in the table.

#### rs634990 (GJD2 region (intergenic))

| PMID / GCST | Cohort group | Sample | Reported trait | Catalog effect allele (fwd) and effect | Worse allele |
|---|---|---|---|---|---|
| 39024449 / GCST90480074 | MVP [MVP] | 20,300 African American or Afro-Caribbean cases, 84,944 Afri | Myopia (PheCode 367.1) | T 0.0713 unit decrease, P 3e-38 | **C** |
| 39024449 / GCST90475882 | MVP [MVP] | 73,817 European ancestry cases, 320,870 European ancestry co | Hypermetropia (PheCode 367.8) | T 0.05838 unit increase, P 2e-26 | **C** |
| 42009823 / GCST90841193 | POOLED (UKB+GERA+FinnGen+23andMe+MVP+AllofUs; not counted) [UKB,GERA,FinnGen,23andMe,MVP,AllofUs] | 1,495,159 European ancestry individuals | Refractive error | T 0.05702467 SD unit increase, P 2e-221 | **C** |
| 42009823 / GCST90841194 | POOLED (UKB+GERA+FinnGen+23andMe+MVP+AllofUs; not counted) | - | Refractive error | T 0.069203556 SD unit increase, P 6e-62 | **C** |
| 20835239 / GCST000795 | Rotterdam/CREAM | 5,328 European ancestry individuals | Refractive error | C 0.23 diopter increase, P 2e-14 | **T** |
| 36395078 / GCST90244789 | UKB [UKB] | 88,334 European ancestry individuals | Refractive error (autorefraction mea | C 0.251 unit decrease, P 7e-90 | **C** |
| 37351342 / GCST90301672 | axial-length meta | - | Axial length | C 0.1151 unit increase, P 1e-19 | **C** |

- Array: GSA v1.0 C1: `rs634990` [T/C] fwd C/T GRCh37 15:35006073; GSA v2.0 A1: `rs634990` [T/C] fwd C/T GRCh37 15:35006073; GSA v3.0 A1: `rs634990` [T/C] fwd C/T GRCh37 15:35006073; OmniExpress-24 v1.3: `rs634990` [T/C] fwd C/T GRCh37 15:35006073. Present on a GSA revision by exact name, probe alleles consistent with the Ensembl set, not palindromic. Vendor-chip presence is not proven.
- Allele facts: see (c) claim `C-X-NEURO-ALLELESETS-2026-12-15`; Ensembl GRCh38 `15:34713872`; dbSNP gene label and VEP consequence agree with the gene shown in the table.

#### rs1550094 (PRSS56 (missense))

| PMID / GCST | Cohort group | Sample | Reported trait | Catalog effect allele (fwd) and effect | Worse allele |
|---|---|---|---|---|---|
| 29808027 / GCST006291 | CREAM+23andMe | 145,366 European ancestry individuals, 2,610 Erasmus Rucphen | Spherical equivalent or myopia (age  | A 12.738 z score increase, P 4e-37 | **G** |
| 29808027 / GCST006290 | CREAM+23andMe | 104,293 European ancestry individuals | Myopia (age of diagnosis) | A 0.0861 unit increase, P 6e-30 | **G** |
| 39024449 / GCST90480074 | MVP [MVP] | 20,300 African American or Afro-Caribbean cases, 84,944 Afri | Myopia (PheCode 367.1) | G 0.06541 unit increase, P 2e-30 | **G** |
| 39024449 / GCST90480076 | MVP | - | Hypermetropia (PheCode 367.8) | G 0.04387 unit decrease, P 2e-13 | **G** |
| 39024449 / GCST90475882 | MVP [MVP] | 73,817 European ancestry cases, 320,870 European ancestry co | Hypermetropia (PheCode 367.8) | G 0.04437 unit decrease, P 2e-13 | **G** |
| 32352494 / GCST010378 | UKB | 95,827 European ancestry individuals | Spherical equivalent | A 0.19 unit increase, P 2e-61 | **G** |
| 36395078 / GCST90244789 | UKB [UKB] | 88,334 European ancestry individuals | Refractive error (autorefraction mea | G 0.196 unit decrease, P 2e-47 | **G** |
| 35841873 / GCST90134549 | UKB [UKB] | 27,993 European ancestry cases, 36,275 European ancestry con | Myopia | G 0.12771577 unit increase, P 1e-25 | **G** |
| 35022715 / GCST90104407 | UKB [UKB] | 51,624 European ancestry individuals | Refractive error | G 0.068 unit decrease, P 1e-24 | **G** |

- Array: GSA v1.0 C1: `rs1550094` [T/C] fwd A/G GRCh37 2:233385396; GSA v2.0 A1: `rs1550094` [T/C] fwd A/G GRCh37 2:233385396; GSA v3.0 A1: `rs1550094` [T/C] fwd A/G GRCh37 2:233385396; OmniExpress-24 v1.3: absent. Present on a GSA revision by exact name, probe alleles consistent with the Ensembl set, not palindromic. Vendor-chip presence is not proven.
- Allele facts: see (c) claim `C-X-NEURO-ALLELESETS-2026-12-15`; Ensembl GRCh38 `2:232520686`; dbSNP gene label and VEP consequence agree with the gene shown in the table.

#### rs7042950 (RORB)

| PMID / GCST | Cohort group | Sample | Reported trait | Catalog effect allele (fwd) and effect | Worse allele |
|---|---|---|---|---|---|
| 23396134 / GCST001858 | CREAM | 37,382 European ancestry individuals, 3,995 Chinese ancestry | Refractive error | G 0.096 unit decrease, P 4e-08 | **G** |
| 29808027 / GCST006291 | CREAM+23andMe | 145,366 European ancestry individuals, 2,610 Erasmus Rucphen | Spherical equivalent or myopia (age  | A 6.797 z score increase, P 1e-11 | **G** |
| 39024449 / GCST90480074 | MVP [MVP] | 20,300 African American or Afro-Caribbean cases, 84,944 Afri | Myopia (PheCode 367.1) | A 0.0481 unit decrease, P 3e-14 | **G** |
| 39024449 / GCST90475880 | MVP [MVP] | 65,574 European ancestry cases, 333,242 European ancestry co | Myopia (PheCode 367.1) | A 0.04568 unit decrease, P 4e-11 | **G** |
| 32352494 / GCST010378 | UKB | 95,827 European ancestry individuals | Spherical equivalent | A 0.1 unit increase, P 7e-16 | **G** |

- Array: GSA v1.0 C1: `rs7042950` [T/C] fwd A/G GRCh37 9:77149837; GSA v2.0 A1: `rs7042950` [T/C] fwd A/G GRCh37 9:77149837; GSA v3.0 A1: `rs7042950` [T/C] fwd A/G GRCh37 9:77149837; OmniExpress-24 v1.3: `rs7042950` [T/C] fwd A/G GRCh37 9:77149837. Present on a GSA revision by exact name, probe alleles consistent with the Ensembl set, not palindromic. Vendor-chip presence is not proven.
- Allele facts: see (c) claim `C-X-NEURO-ALLELESETS-2026-12-15`; Ensembl GRCh38 `9:74534921`; dbSNP gene label and VEP consequence agree with the gene shown in the table.

#### rs5442 (GNB3 (missense) / CDCA3)

| PMID / GCST | Cohort group | Sample | Reported trait | Catalog effect allele (fwd) and effect | Worse allele |
|---|---|---|---|---|---|
| 29808027 / GCST006291 | CREAM+23andMe | 145,366 European ancestry individuals, 2,610 Erasmus Rucphen | Spherical equivalent or myopia (age  | A 7.815 z score decrease, P 5e-15 | **A** |
| 29808027 / GCST006290 | CREAM+23andMe | 104,293 European ancestry individuals | Myopia (age of diagnosis) | A 0.0977 unit decrease, P 9e-13 | **A** |
| 39024449 / GCST90475882 | MVP [MVP] | 73,817 European ancestry cases, 320,870 European ancestry co | Hypermetropia (PheCode 367.8) | G 0.07907 unit increase, P 3e-12 | **A** |
| 39024449 / GCST90475880 | MVP [MVP] | 65,574 European ancestry cases, 333,242 European ancestry co | Myopia (PheCode 367.1) | G 0.07582 unit decrease, P 8e-12 | **A** |
| 39024449 / GCST90480076 | MVP | - | Hypermetropia (PheCode 367.8) | G 0.08525 unit increase, P 2e-11 | **A** |
| 32352494 / GCST010378 | UKB | 95,827 European ancestry individuals | Spherical equivalent | G 0.29 unit increase, P 8e-40 | **A** |
| 35841873 / GCST90134549 | UKB [UKB] | 27,993 European ancestry cases, 36,275 European ancestry con | Myopia | A 0.1945383 unit increase, P 6e-19 | **A** |
| 35022715 / GCST90104407 | UKB [UKB] | 51,624 European ancestry individuals | Refractive error | A 0.097 unit decrease, P 4e-16 | **A** |

- Array: GSA v1.0 C1: `rs5442` [A/G] fwd A/G GRCh37 12:6954864; GSA v2.0 A1: `rs5442` [A/G] fwd A/G GRCh37 12:6954864; GSA v3.0 A1: `rs5442` [A/G] fwd A/G GRCh37 12:6954864; OmniExpress-24 v1.3: absent. Present on a GSA revision by exact name, probe alleles consistent with the Ensembl set, not palindromic. Vendor-chip presence is not proven.
- Allele facts: see (c) claim `C-X-NEURO-ALLELESETS-2026-12-15`; Ensembl GRCh38 `12:6845700`; dbSNP gene label and VEP consequence agree with the gene shown in the table.

#### rs9493627 (EYA4 (missense))

| PMID / GCST | Cohort group | Sample | Reported trait | Catalog effect allele (fwd) and effect | Worse allele |
|---|---|---|---|---|---|
| 35580588 / GCST90105058 | 14-cohort meta incl. UKB [AGES,DTR,EGCUT,FinnGen,FHS,HABC,INGI-FVG,RS,Apulia,SALTY,STAGE,TwinsUK,UKB,WGHS] | 147,997 European ancestry cases, 575,269 European ancestry c | Age-related hearing impairment | A 0.0085 unit increase, P 1e-17 | **A** |
| 34108613 / GCST012442 | Catalog cohorts DHS, UKB, others [DHS,UKB,Others] | 121,934 European ancestry cases, 591,699 European ancestry c | Age-related hearing impairment | A OR 1.05, P 1e-17 | **A** |
| 39024449 / GCST90479646 | MVP [MVP] | 7,719 African American or Afro-Caribbean cases, 47,786 Afric | Severe hearing loss or partial deafn | G 0.05158 unit decrease, P 5e-18 | **A** |
| 37165447 / GCST90292534 | UKB+NHS+HPFS [UKB,NHS,HPFS] | 501,825 European ancestry individuals | Hearing problems | A OR 1.04, P 1e-17 | **A** |

- Array: GSA v1.0 C1: `rs9493627` [T/C] fwd A/G GRCh37 6:133789728; GSA v2.0 A1: `rs9493627` [T/C] fwd A/G GRCh37 6:133789728; GSA v3.0 A1: `rs9493627` [T/C] fwd A/G GRCh37 6:133789728; OmniExpress-24 v1.3: `rs9493627` [T/C] fwd A/G GRCh37 6:133789728. Present on a GSA revision by exact name, probe alleles consistent with the Ensembl set, not palindromic. Vendor-chip presence is not proven.
- Allele facts: see (c) claim `C-X-NEURO-ALLELESETS-2026-12-15`; Ensembl GRCh38 `6:133468590`; dbSNP gene label and VEP consequence agree with the gene shown in the table.


Independence assessment common to the myopia markers: three separate pools show concordant genome-wide-significant records for every marker (CREAM or CREAM+23andMe; UK Biobank; Million Veteran Program). Pooled analyses (Cheng 2026) are concordant but excluded. Phenotype caveat: records mix measured spherical equivalent, self-reported or coded myopia (MVP PheCode 367.1) and age at myopia diagnosis; polarity was normalised per trait and the three types agree. Population: European ancestry for CREAM / UKB / MVP-EUR; MVP multi-ancestry records agree in direction for rs12193446, rs7744813, rs634990, rs1550094, rs7042950. Allele frequencies differ strongly by ancestry (rs12193446 G and rs5442 A are near absent in East Asian gnomAD groups).

### 2.3 RESEARCH-ONLY verdicts

Array code = GSA v1.0 / v2.0 / v3.0 / OmniExpress-24 (`N` exact name, `V` variant-token probe name, `-` absent). Every row passes G2 (non-palindromic by probe alleles) unless stated.

| rsID(s) | Gene / locus | Trait | What the evidence shows | Gate failed and why | What would change it |
|---|---|---|---|---|---|
| rs10157197 (rs10157197 ---N) | C1orf54 / CIART region (Catalog: PRPF3, TARS2, APH1A) | Chronotype | Lane 2016 UKB (PMID 26955885, GCST003453: P 1e-9 / 1e-11); Jones 2016 UKB discovery P 1e-9 and **23andMe replication P 1e-8 in the same direction** (PMC4975467 Table 1; G = morningness, G/A set, 60% G); combined P 6e-17. | G3 FAIL: OmniExpress-24 only; absent from GSA v1.0 / v2.0 / v3.0 by name, alias (rs17586758, rs60244774) and GRCh37 position (`C-X-NEURO-CHRONO-RS10157197-2026-12-15`). | Would pass G1-G6; PROMOTE immediately if a retained GSA revision is shown to carry it. |
| rs9961653 (rs9961653 ---N) | RAX / CPLX4 / LMAN1 region | Chronotype | Jones 2016 UKB P 1e-8; 23andMe replication P 6e-3 only (nominal). | G1 (second cohort nominal), G3 (OmniExpress only). | Needs a genome-wide-significant independent record and a GSA revision. |
| rs12140153 (rs12140153 NNN-) | PATJ / INADL | Chronotype | Jones 2016 UKB P 7e-9; 23andMe replication P 0.08 (not significant); Jones 2019 pooled UKB+23andMe P 7e-19. Array GSA v1-v3. | G1. | Needs an independent genome-wide-significant record. |
| rs11545787 (rs11545787 NNN-) | RASD1 | Chronotype | Hu 2016 23andMe only (PMID 26835600, G OR 1.08 morning, P 1e-8); Jones 2019 pooled UKB+23andMe P 4e-30. No UKB-only record. Array GSA v1-v3. | G1 unresolved: the per-cohort (UKB vs 23andMe) effects are in the Jones 2019 supplementary workbook, which was not downloaded. | Download the supplementary table (needs your permission) and check per-cohort P. |
| rs2653349, rs1064213, rs56411893, rs2910032, rs1421085 (rs2653349 NNNN, rs1064213 NNNN, rs56411893 NNN-, rs2910032 NNN-, rs1421085 NNNN) | HCRTR2, PLCL1, IP6K2, LINC01470, FTO | Chronotype | Records only from Jones 2019 (UKB + 23andMe, PMID 30696823) and a 'Morningness' record in Jansen 2019 (PMID 30804565, UKB-based by design, not confirmed from a stored artifact); concordant. rs1421085 is the FTO adiposity locus (pleiotropic; also Wu 2023 chronotype-breast cancer records). | G1 (single pooled data set). | Independent cohort record needed. |
| rs10947690, rs1064213, rs4702, rs11149313, rs12951067, rs4260410, rs4643373, rs544978 (rs10947690 NNNN, rs1064213 NNNN, rs4702 NNNN, rs11149313 NNNN, rs12951067 NNN-, rs4260410 NNN- ...) | MDGA1, PLCL1, FURIN, LINC00333, CA10, KCNMB2, IGF2BP1, CHRM1 | Insomnia | Jansen 2019 (PMID 30804565; UKB-based by design), Lane 2019 (PMID 30804566, UKB confirmed), Watanabe 2022 (PMID 35835914, extends Jansen). Directions concordant after strand normalisation (e.g. rs10947690 G OR 1.05, P 4e-12 in Jansen and OR 1.02, P 3e-8 in Lane; rs1064213 G OR 1.04 in Jansen). | G1 (every record shares the UKB pool). | Independent non-UKB insomnia GWAS record (e.g. MVP-only) needed. |
| rs1380703 (rs1380703 NNN-) | VRK2 locus (existing placeholder `VRK2_SLEEP_DURATION_LOCUS`) | Sleep duration | Jones 2016 UKB P 8e-9, 23andMe replication P 1e-2 (nominal; Table 2, PMC4975467); Dashti 2019 (UKB-based) short-sleep G OR 1.036, P 2e-11. Array GSA v1-v3 by name. No per-rsID Catalog file was stored for this marker. | G1. | Would let the VRK2 locus placeholder become a real rsID row once a second genome-wide-significant cohort exists. |
| rs13107325 (rs13107325 NNNN) | SLC39A8 (Ala391Thr) | Sleep duration | Dashti 2019 only (short sleep, T P 3e-13). Strongly pleiotropic; the rsID is **already in `kidney_fluid_electrolytes.json`** (another agent's domain), so it must not be duplicated here. Array all four. | G1. | Independent record needed. |
| rs6478241 (rs6478241 NNNN) | ASTN2 | Migraine | Freilinger 2012, Anttila 2013, Gormley 2016 (A OR 1.05-1.16, P 4e-8 to 1e-12): all IHGC-derived by design (not confirmed from a stored artifact). | G1. | Non-IHGC record (e.g. MVP, 23andMe-only, deCODE) needed. |
| rs4909945 (rs4909945 VVVN) | IRAG1 | Migraine / headache | Meng 2018 (UKB) and Choquet 2021 (GERA+UKB+IHGC) share UKB; probes are variant-token names only (VVVN), alleles not checked. | G1, G3 (not exact-name). | Independent record and exact-name probe. |
| rs9834970 (rs9834970 NNNN) | TRANK1 region (Catalog: HSPD1P6, LINC02033) | Bipolar disorder (research context) | Stahl 2019 (PGC-BD, P 4e-14), Mullins 2021 (PGC-BD, P 1e-21), Chen 2013 (European + Asian samples, P 1e-12; overlap with PGC-BD not checked), Ikeda 2018 (Japanese + PGC-BD meta-analysis, P 2e-9), Li 2021 (Han Chinese, P 4e-12; PGC2 summary statistics used for a meta-analysis per its abstract). C OR 1.08-1.12 (T OR 0.90-0.93) in these records; Hou 2016 (P 5e-10) reports T OR 1.14, the opposite sign, probably allele coding, unresolved and not counted. Array all four, non-palindromic (C/T). | G1: every genome-wide-significant record is PGC-based or a meta-analysis with PGC data; which Catalog records (if any) are population-only analyses could not be told apart from abstracts, so fail-closed (`C-X-NEURO-PSYCH-OVERLAP-2026-12-15`). | Would be a `context_dependent` research_context row if an East-Asian-only or MVP-only genome-wide record is found. |
| rs2514218 (rs2514218 NNNN) | DRD2 region | Schizophrenia (research context) | Ripke 2014 (PGC2, P 3e-11), Goes 2015 (Ashkenazi; its abstract reports no genome-wide-significant locus in the Ashkenazi samples alone, only after meta-analysis with PGC2; P 2e-10), Li 2017 (Chinese + trans-ancestry with PGC2, P 5e-11), Ikeda 2019 (Japanese + PGC meta-analysis, P 1e-10), Lam 2019 (East Asian + European, P 2e-11), Pardinas 2018 (CLOZUK, allele not recorded in the Catalog, P 2e-12). C OR 1.075-1.09. Array all four, non-palindromic (C/T). | G1 (PGC-based or PGC-meta-analysed in every genome-wide-significant record; population-only vs meta-analysis not separable at record level). | As above. |
| rs4129585, rs4702, rs7893279, rs4766428, rs778371, rs75968099, rs10994415 (rs4129585 NNNN, rs4702 NNNN, rs7893279 NNN-, rs4766428 NNN-, rs778371 NNN-, rs75968099 NNN- ...) | TSNARE1, FURIN, CACNB2, ATP2A2, SNORC, TRANK1-region, ANK3 | Schizophrenia / bipolar (research context) | PGC2, PGC3, Goes 2015, Ikeda 2019, Li 2017 or Mullins 2021 / Muhleisen 2014; concordant ORs 1.07-1.09. | G1 (PGC overlap). | As above. |
| rs10149470, rs11682175, rs11643192, rs7617480, rs102275, rs200484 (rs10149470 NNN-, rs11682175 NNN-, rs11643192 NNNN, rs7617480 NNNN, rs102275 NNNN, rs200484 NNNN) | BAG5, EIF2S2P7, PMFBP1, KLHDC8B, TMEM258, H2BC13 | Depression (research context) | Wray 2018, Howard 2019, Coleman 2020, Als 2023, Meng 2024: all use UKB, 23andMe and / or PGC samples. | G1. | Independent (non-UKB / non-PGC) record needed. |
| rs10189857, rs13126505, rs12089815, rs6704768, rs11039182, rs2269426 (rs10189857 NNNN, rs13126505 NNN-, rs12089815 NNNN, rs6704768 NNN-, rs11039182 VVV-, rs2269426 NNNN) | BCL11A, BANK1, BARHL2, GIGYF2, MADD, TNXB | Educational attainment, cognition, neuroticism | Lee 2018 and Okbay 2022 overlap; Savage 2018 / Davies 2018 and Nagel 2018 are UKB-based. | G1 and policy: ethically sensitive, behavioural and socioeconomic confounding. | Recommend never promoting (decision 3). |
| rs2242416, rs6545432, rs143282422, rs141952919, rs6453022 (rs2242416 NNNN, rs6545432 NNNN, rs143282422 NNN-, rs141952919 NNN-, rs6453022 NNNN) | CRIP3, SPTBN1, CDH23, SLC26A5, ARHGEF28 | Hearing | Ivarsdottir 2021, Trpchevska 2022, De Angelis 2023, Jiang 2021, Liu 2021 and Cornejo-Sanchez 2023 contain UKB (Catalog cohort field); Praveen 2022 (GHS, MDC-CC, BioMe, UKB, FinnGen) also contains UKB; no MVP or other UKB-free record found. | G1. | Independent record needed. |
| rs4793501, rs17400325, rs10089517 (rs4793501 NNNN, rs17400325 NNN-, rs10089517 NNN-) | CASC17 region, PDE11A, TOX | Refractive error / myopia | **Pass G1-G6** (CREAM(+23andMe) plus UKB or MVP, concordant) but per-copy effect is about 0.06-0.1 diopter. | Not a gate failure; withheld to keep the panel small. | Can be promoted on request with the same row template. |
| rs7829127, rs11145465 (rs7829127 NNN-, rs11145465 NNN-) | ZMAT4, TJP2 | Refractive error / myopia | Only CREAM-pool records (Verhoeven 2013, Tedja 2018). | G1. | Independent record needed. |
| rs62067167, rs12965607 (rs62067167 VVV-, rs12965607 VVV-) | MYO1D-DT / TMEM98, MYO5B | Refractive error / myopia | CREAM+23andMe plus UKB concordant; probes are variant-token names (VVV-), allele compatibility not checked. | G3 not established. | Check the probe names and alleles. |
| rs356220, rs356182, rs34311866, rs34637584, rs76904798, rs12456492, rs823118, rs11158026, rs6430538 (rs356220 NNNN, rs356182 NNN-, rs34311866 NNN-, rs34637584 NNN-, rs76904798 NN--, rs12456492 NNN- ...) | SNCA, TMEM175, LRRK2, RIT2, NUCKS1/RAB29, GCH1, CCNT2-AS1 | Parkinson disease (late-onset neurodegeneration) | 4-26 PMIDs per locus carry a genome-wide-significant record in any trait family (Catalog count; the Parkinson subset was not separately tabulated); several non-UKB Parkinson consortia exist, so independence is plausible but was not adjudicated. | Policy hold: AGENTS.md requires an explicit disclosure design before late-onset-disease markers; the sleep pack already carries RBD/PD loci. | Decision 2. |
| rs6733839, rs10792832, rs157580, rs2075650, rs6857, rs6859, rs679515, rs9331896, rs12453, rs75932628, rs143332484 (rs6733839 NNN-, rs10792832 NNN-, rs157580 NNNN, rs2075650 -NNN, rs6857 NNN-, rs6859 NNNN ...) | BIN1, PICALM region, TOMM40 / APOE region, NECTIN2, CR1, CLU, MS4A6A, TREM2 | Alzheimer disease (late-onset neurodegeneration) | 5-46 PMIDs per locus carry a genome-wide-significant record in any trait family (Catalog count; e.g. Lambert 2013 PMID 24162737, Kunkle 2019 PMID 30617256 and Bellenguez 2022 PMID 35379992 are among the Alzheimer meta-analyses; their overlap was not adjudicated). rs157580 / rs2075650 / rs6857 / rs6859 sit in the APOE region and are APOE-confounded; APOE itself is carried elsewhere. | Policy hold as above; APOE-region proxies are not independent of APOE. | Decision 2. |
| rs10490924, rs1061170, rs1329424, rs429608, rs13278062 (rs10490924 NNNN, rs1061170 N---, rs1329424 NNNN, rs429608 NNNN, rs13278062 NNN-) | ARMS2/HTRA1, CFH, SKIC2, TNFRSF10A-DT | Age-related macular degeneration | ARMS2 rs10490924: 13 PMIDs with genome-wide-significant AMD records (e.g. IAMDGC-type, Asian-cohort and MVP analyses), T OR about 1.25-3.7 per copy across records, Catalog-mapped genes ARMS2 / HTRA1-AS1; array all four (name match). rs1061170 (CFH Y402H) is on GSA v1.0 only. | Out of domain: the three packs have no eye-disease home; late-onset-disease rule applies. | Decision 4. |
| rs9913911, rs2472493, rs74315329, rs12150284, rs1192415, rs6475604 (rs9913911 NNN-, rs2472493 NNN-, rs74315329 -NN-, rs12150284 NNNN, rs1192415 NNN-, rs6475604 VVV-) | GAS7, ABCA1, MYOC, GAS7, HSP90B3P/WDR82P2 region, CDKN2B-AS1 | Glaucoma / intraocular pressure | 7-21 PMIDs per locus carry a genome-wide-significant record in any trait family (Catalog count); the glaucoma and IOP subset and the directions were not tabulated. rs74315329 is a MYOC variant whose frequency was not checked here. | Out of domain (ophthalmic disease; no pack). | Decision 4. |

Named or grouped RESEARCH-ONLY rsIDs: **83** (unique). All other leads that survived the array filter but have a single genome-wide-significant PMID, or only shared-cohort records, are REJECT by G1 and are not listed individually; the 4,000+ leads absent from every GSA revision are REJECT by G3. Complete per-rsID records are in `research/artifacts/exp-neuro-2026-12-15/rsid/` and the screen output in the derived folder.

### 2.4 REJECT summary (counted, not enumerated)

| Reason | Leads |
|---|---|
| On no retained manifest | 3,633 |
| OmniExpress-24 only (no GSA revision) | 441 |
| On a GSA revision but palindromic by probe alleles | 20 |
| On a GSA revision, non-palindromic, but single genome-wide-significant PMID or only shared-cohort records | 361 of the 447 new survivors (79 are RESEARCH-ONLY above, 7 PROMOTE) |
| MTAG / cross-disorder / interaction-only records | dropped at parse time (multi-SNP, interaction and `MTAG` records are excluded from direction calls) |
| Candidate-gene hits (5-HTTLPR, COMT mood, BDNF Val66Met, DRD2 TaqIA) | not harvested as candidates; existing rows audited in section (e) |

## 3. (b) Proposed pack rows (PROMOTE only)

Target pack: `pain_migraine_sensory` (all seven). Append after `rs10246939`; mirror byte-identically to `src-tauri/App/Data/marker-packs/pain_migraine_sensory.json`. The pack description in `manifest.json` ("Migraine loci, pain sensitivity, opioid/endocannabinoid context, taste/sensory traits, channelopathy red-flag guardrails") should add vision and hearing. Fields follow neighbouring rows (`rs10166942`, `rs516134`): `evidence_tier` `B_replicated_common_marker`; severity is effect size (no `effect_magnitude`, never "large"); no `effect_evidence` is proposed because values were read from Catalog records, not the papers (add `primary_source_checked` records after a paper read). The myopia rows are `trait` (continuous refraction); the hearing row is `risk` with a very small effect. No psychiatric or behavioural locus is proposed, so none needs `clinical_semantics`.

```json
[
  {
    "rsid": "rs12193446",
    "gene": "LAMA2",
    "variant_name": "LAMA2 intron variant (refractive error / myopia)",
    "effect_allele": "G",
    "impact": "Refractive error (myopia) trait signal",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "LAMA2 rs12193446: the less-common G allele is associated with a less myopic (more far-sighted) refractive error, and the common A allele with a more myopic refractive error (about 0.4 diopter per A copy in UK Biobank) and higher odds of myopia in European-ancestry studies; it is the largest per-copy effect among the six myopia markers proposed here but is still one contributor among many. The G allele is near absent in East Asian gnomAD groups, so this marker is informative mainly for European-ancestry users. It does not diagnose myopia or predict a glasses prescription.",
    "do_not_claim": [
      "myopia diagnosis",
      "prediction of eyesight or glasses prescription",
      "eye-health clearance",
      "myopia-control treatment advice"
    ],
    "confirm_with": [
      "eye examination with refraction by an optometrist or ophthalmologist",
      "family eye history",
      "near-work, outdoor-time and schooling history"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Refractive error is shaped by many loci together with schooling, near work, outdoor time and age; one variant explains a very small share of an individual's refraction, and a raw-DNA call says nothing about current eyesight.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "NCBI dbSNP rs12193446 GRCh38 (NC_000006.12:129498893, reference A) and Ensembl GRCh38 forward alleles A/G (global gnomAD frequency >= 0.001); G is the curated effect allele. Direction computed from GWAS Catalog V2 betas: the common A allele lowers spherical equivalent / raises myopia in CREAM+23andMe (GCST006290), UK Biobank (GCST90244789) and Million Veteran Program (GCST90475880), so G is the less-myopic allele. A is 90.7% common in Europeans, so A is not used as the effect allele.",
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs12193446",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped GWAS Catalog page. Concordant records in three independent cohort groups: CREAM+23andMe (Tedja 2018, PMID 29808027), UK Biobank (Clark 2022, PMID 36395078; Han 2020, PMID 32352494) and Million Veteran Program (Verma 2024, PMID 39024449, European-only and multi-ancestry analyses). Population evidence, not an individual estimate."
      },
      {
        "name": "Genome-wide association meta-analysis highlights light-induced signaling as a driver for refractive error",
        "url": "https://pubmed.ncbi.nlm.nih.gov/29808027/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "CREAM + 23andMe, 160,420 discovery participants; Nature Genetics 2018."
      },
      {
        "name": "Education interacts with genetic variants near GJD2, RBFOX1, LAMA2, KCNQ5 and LRRC4C to confer susceptibility to myopia",
        "url": "https://pubmed.ncbi.nlm.nih.gov/36395078/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "UK Biobank autorefraction, 88,334 Europeans; A allele beta -0.414 diopter."
      }
    ]
  },
  {
    "rsid": "rs7744813",
    "gene": "KCNQ5",
    "variant_name": "KCNQ5 intron variant (refractive error / myopia)",
    "effect_allele": "A",
    "impact": "Refractive error (myopia) trait signal",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "KCNQ5 rs7744813: the A allele is associated with a more myopic refractive error (about 0.2 diopter per copy) and higher odds of myopia in European-ancestry studies and with consistent direction in the multi-ancestry Million Veteran Program analysis. It is one small contributor to refraction and does not diagnose myopia or predict a prescription.",
    "do_not_claim": [
      "myopia diagnosis",
      "prediction of eyesight or glasses prescription",
      "eye-health clearance",
      "myopia-control treatment advice"
    ],
    "confirm_with": [
      "eye examination with refraction by an optometrist or ophthalmologist",
      "family eye history",
      "near-work, outdoor-time and schooling history"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Refractive error is shaped by many loci together with schooling, near work, outdoor time and age; one variant explains a very small share of an individual's refraction, and a raw-DNA call says nothing about current eyesight.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "C"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "NCBI dbSNP rs7744813 GRCh38 (NC_000006.12:72933566, reference C) and Ensembl GRCh38 forward alleles A/C (global gnomAD frequency >= 0.001); A is the curated effect allele. Direction computed from GWAS Catalog V2: A lowers spherical equivalent / raises myopia in CREAM (GCST001858), UK Biobank (GCST90244789, GCST010378, GCST90134549) and Million Veteran Program (GCST90475880), and lengthens the eye in Japanese and other axial-length studies. Probe [A/C] on the Illumina arrays is not palindromic.",
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs7744813",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped GWAS Catalog page. Concordant records in CREAM (Verhoeven 2013, PMID 23396134), UK Biobank (Clark 2022 PMID 36395078; Han 2020 PMID 32352494; Xue 2022 PMID 35841873) and Million Veteran Program (Verma 2024 PMID 39024449); axial-length records in Fuse 2022 (PMID 36246171). Population evidence."
      },
      {
        "name": "Education interacts with genetic variants near GJD2, RBFOX1, LAMA2, KCNQ5 and LRRC4C to confer susceptibility to myopia",
        "url": "https://pubmed.ncbi.nlm.nih.gov/36395078/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "UK Biobank autorefraction, 88,334 Europeans; A allele beta -0.218 diopter."
      }
    ]
  },
  {
    "rsid": "rs634990",
    "gene": "GJD2",
    "variant_name": "GJD2 15q14 region variant (refractive error / myopia)",
    "effect_allele": "C",
    "impact": "Refractive error (myopia) trait signal",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "GJD2-region rs634990: the C allele is associated with a more myopic refractive error (about 0.25 diopter per copy) and higher odds of myopia; the T allele with the opposite. The 15q14 locus was the first replicated common myopia signal. A single variant does not diagnose myopia or predict a prescription.",
    "do_not_claim": [
      "myopia diagnosis",
      "prediction of eyesight or glasses prescription",
      "eye-health clearance",
      "myopia-control treatment advice"
    ],
    "confirm_with": [
      "eye examination with refraction by an optometrist or ophthalmologist",
      "family eye history",
      "near-work, outdoor-time and schooling history"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Refractive error is shaped by many loci together with schooling, near work, outdoor time and age; one variant explains a very small share of an individual's refraction, and a raw-DNA call says nothing about current eyesight.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "C",
      "T"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "NCBI dbSNP rs634990 GRCh38 (NC_000015.10:34713872, reference T; no dbSNP gene annotation, intergenic upstream of GJD2) and Ensembl GRCh38 forward alleles C/T (global gnomAD frequency >= 0.001); C is the curated effect allele. Direction computed from GWAS Catalog V2: C lowers refractive error in UK Biobank (GCST90244789) and the T allele is protective for myopia and raises hyperopia in the Million Veteran Program (GCST90480074 multi-ancestry, GCST90475882 European); axial length increases with C (GCST90301672). The Solouki 2010 record (GCST000795) uses a sign convention that could not be reconciled and was not counted.",
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs634990",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped GWAS Catalog page. Independent concordant records in UK Biobank (Clark 2022, PMID 36395078) and the Million Veteran Program (Verma 2024, PMID 39024449), both genome-wide significant; pooled multi-cohort refractive-error record (Cheng 2026, PMID 42009823) concordant but not counted as independent. Population evidence."
      },
      {
        "name": "Education interacts with genetic variants near GJD2, RBFOX1, LAMA2, KCNQ5 and LRRC4C to confer susceptibility to myopia",
        "url": "https://pubmed.ncbi.nlm.nih.gov/36395078/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "UK Biobank autorefraction, 88,334 Europeans; C allele beta -0.251 diopter."
      }
    ]
  },
  {
    "rsid": "rs1550094",
    "gene": "PRSS56",
    "variant_name": "PRSS56 missense variant (refractive error / myopia)",
    "effect_allele": "G",
    "impact": "Refractive error (myopia) trait signal",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "PRSS56 rs1550094: the G allele is associated with a more myopic refractive error (about 0.2 diopter per copy) and higher odds of myopia in European-ancestry studies. This common coding variant is one small contributor and does not diagnose myopia or predict a prescription.",
    "do_not_claim": [
      "myopia diagnosis",
      "prediction of eyesight or glasses prescription",
      "eye-health clearance",
      "myopia-control treatment advice"
    ],
    "confirm_with": [
      "eye examination with refraction by an optometrist or ophthalmologist",
      "family eye history",
      "near-work, outdoor-time and schooling history"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Refractive error is shaped by many loci together with schooling, near work, outdoor time and age; one variant explains a very small share of an individual's refraction, and a raw-DNA call says nothing about current eyesight.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "NCBI dbSNP rs1550094 GRCh38 (NC_000002.12:232520686, reference G; PRSS56 plus strand) and Ensembl GRCh38 forward alleles A/G (global gnomAD frequency >= 0.001); G is the curated effect allele. Ensembl VEP: missense_variant in PRSS56. Direction computed from GWAS Catalog V2: G lowers refractive error / raises myopia in UK Biobank (GCST90104407, GCST90244789, GCST90134549) and Million Veteran Program (GCST90480074), and the A allele raises age at myopia diagnosis in CREAM+23andMe (GCST006290).",
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs1550094",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped GWAS Catalog page. Concordant genome-wide significant records in CREAM+23andMe (Tedja 2018 PMID 29808027), UK Biobank (Clark 2022 PMID 36395078; Guggenheim 2022 PMID 35022715; Xue 2022 PMID 35841873) and Million Veteran Program (Verma 2024 PMID 39024449). Population evidence."
      },
      {
        "name": "Education interacts with genetic variants near GJD2, RBFOX1, LAMA2, KCNQ5 and LRRC4C to confer susceptibility to myopia",
        "url": "https://pubmed.ncbi.nlm.nih.gov/36395078/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "UK Biobank autorefraction, 88,334 Europeans; G allele beta -0.196 diopter."
      }
    ]
  },
  {
    "rsid": "rs7042950",
    "gene": "RORB",
    "variant_name": "RORB intron variant (refractive error / myopia)",
    "effect_allele": "G",
    "impact": "Refractive error (myopia) trait signal",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "RORB rs7042950: the G allele is associated with a more myopic refractive error (about 0.1 diopter per copy) and slightly higher odds of myopia in European-ancestry studies. This is a small-effect signal; it does not diagnose myopia or predict a prescription.",
    "do_not_claim": [
      "myopia diagnosis",
      "prediction of eyesight or glasses prescription",
      "eye-health clearance",
      "myopia-control treatment advice"
    ],
    "confirm_with": [
      "eye examination with refraction by an optometrist or ophthalmologist",
      "family eye history",
      "near-work, outdoor-time and schooling history"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Refractive error is shaped by many loci together with schooling, near work, outdoor time and age; one variant explains a very small share of an individual's refraction, and a raw-DNA call says nothing about current eyesight.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "NCBI dbSNP rs7042950 GRCh38 (NC_000009.12:74534921, reference A) and Ensembl GRCh38 forward alleles A/G (global gnomAD frequency >= 0.001); G is the curated effect allele. Direction computed from GWAS Catalog V2: G lowers refractive error in CREAM (GCST001858) and, via the opposite A allele, raises spherical equivalent in UK Biobank (GCST010378) and lowers myopia in the Million Veteran Program (GCST90475880 European, GCST90480074 multi-ancestry).",
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs7042950",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped GWAS Catalog page. Concordant records in CREAM (Verhoeven 2013 PMID 23396134), CREAM+23andMe (Tedja 2018 PMID 29808027), UK Biobank (Han 2020 PMID 32352494) and Million Veteran Program (Verma 2024 PMID 39024449). Population evidence."
      },
      {
        "name": "Genome-wide association meta-analysis highlights light-induced signaling as a driver for refractive error",
        "url": "https://pubmed.ncbi.nlm.nih.gov/29808027/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "CREAM + 23andMe, 160,420 discovery participants."
      }
    ]
  },
  {
    "rsid": "rs5442",
    "gene": "GNB3 / CDCA3",
    "variant_name": "GNB3 missense variant (refractive error / myopia)",
    "effect_allele": "A",
    "impact": "Refractive error (myopia) trait signal",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "GNB3 rs5442: the less-common A allele (allele frequency about 5-7% in Europeans) is associated with a more myopic refractive error and higher odds of myopia in European-ancestry studies. It is rare in East Asian and African-ancestry groups, so it carries little information outside European ancestry. It does not diagnose myopia or predict a prescription.",
    "do_not_claim": [
      "myopia diagnosis",
      "prediction of eyesight or glasses prescription",
      "eye-health clearance",
      "myopia-control treatment advice"
    ],
    "confirm_with": [
      "eye examination with refraction by an optometrist or ophthalmologist",
      "family eye history",
      "near-work, outdoor-time and schooling history"
    ],
    "effect_direction": "trait",
    "raw_dna_limitation": "Refractive error is shaped by many loci together with schooling, near work, outdoor time and age; one variant explains a very small share of an individual's refraction, and a raw-DNA call says nothing about current eyesight.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "NCBI dbSNP rs5442 GRCh38 (NC_000012.12:6845700, reference G; GNB3 plus strand, CDCA3 minus strand) and Ensembl GRCh38 forward alleles A/G (global gnomAD frequency >= 0.001); A is the curated effect allele (4.5% globally, 6.6% in non-Finnish Europeans, 1.2% in the African gnomAD group, 0.02% in East Asian). Ensembl VEP: missense_variant in GNB3, 3_prime_UTR in CDCA3. Direction computed from GWAS Catalog V2: A raises myopia / lowers refractive error in UK Biobank (GCST90104407, GCST90134549) and CREAM+23andMe (GCST006290), and the G allele protects in the Million Veteran Program (GCST90475880).",
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs5442",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped GWAS Catalog page. Concordant records in CREAM+23andMe (Tedja 2018 PMID 29808027), UK Biobank (Guggenheim 2022 PMID 35022715; Xue 2022 PMID 35841873; Han 2020 PMID 32352494) and Million Veteran Program (Verma 2024 PMID 39024449, European stratum). Population evidence; European-ancestry applicability only."
      },
      {
        "name": "Whole exome sequence analysis in 51 624 participants identifies novel genes and variants associated with refractive error and myopia",
        "url": "https://pubmed.ncbi.nlm.nih.gov/35022715/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "UK Biobank exome sequencing; A allele beta -0.097 diopter."
      }
    ]
  },
  {
    "rsid": "rs9493627",
    "gene": "EYA4",
    "variant_name": "EYA4 missense variant (hearing difficulty / age-related hearing impairment)",
    "effect_allele": "A",
    "impact": "Hearing difficulty and age-related hearing impairment signal",
    "evidence_tier": "B_replicated_common_marker",
    "interpretation": "EYA4 rs9493627: the A allele is associated with slightly higher odds of age-related hearing impairment or self-reported hearing difficulty (odds ratio about 1.04-1.05 per copy) in large European-ancestry meta-analyses and in the multi-ancestry Million Veteran Program. The effect is very small, rare variants in other genes can cause inherited hearing loss and this common variant does not test for them, and the result is not a hearing test.",
    "do_not_claim": [
      "hearing-loss diagnosis",
      "prediction of hearing decline",
      "inherited deafness result",
      "hearing-aid or implant advice"
    ],
    "confirm_with": [
      "audiogram by an audiologist",
      "clinician review for sudden, one-sided or progressive hearing change",
      "noise-exposure and medication history"
    ],
    "effect_direction": "risk",
    "raw_dna_limitation": "Age-related hearing impairment depends mostly on age, noise exposure, ototoxic medicines and many other loci; a single common variant changes the odds only slightly and cannot show current hearing.",
    "clinical_confirmation_required": false,
    "variant_type": "snp",
    "source_build": "GRCh38",
    "expected_plus_alleles": [
      "A",
      "G"
    ],
    "allele_orientation_verified": true,
    "orientation_source": "NCBI dbSNP rs9493627 GRCh38 (NC_000006.12:133468590, reference G; EYA4 plus strand) and Ensembl GRCh38 forward alleles A/G (global gnomAD frequency >= 0.001; a third C allele is below 0.1%); A is the curated effect allele. Direction computed from GWAS Catalog V2: A raises odds in UK Biobank-based meta-analyses (GCST012442 OR 1.05; GCST90105058 beta +0.0085; GCST90292534 OR 1.04) and the G allele lowers odds in the Million Veteran Program (GCST90479646, severe hearing loss or partial deafness). Ensembl VEP: missense_variant in EYA4.",
    "sources": [
      {
        "name": "NHGRI-EBI GWAS Catalog",
        "url": "https://www.ebi.ac.uk/gwas/variants/rs9493627",
        "accessed": "2026-12-15",
        "evidence_type": "Curated GWAS Catalog",
        "conflict_of_interest": "Public academic/NIH-EBI resource",
        "notes": "Variant-scoped GWAS Catalog page. Concordant genome-wide significant records in UK Biobank-containing meta-analyses (Ivarsdottir 2021 PMID 34108613; Trpchevska 2022 PMID 35580588; De Angelis 2023 PMID 37165447, UKB+NHS+HPFS) and an independent Million Veteran Program analysis (Verma 2024 PMID 39024449). Population evidence, small effect."
      },
      {
        "name": "Sex differences in the polygenic architecture of hearing problems in adults",
        "url": "https://pubmed.ncbi.nlm.nih.gov/37165447/",
        "accessed": "2026-12-15",
        "evidence_type": "Peer-reviewed Paper",
        "conflict_of_interest": "None declared",
        "notes": "UK Biobank + Nurses' Health Study + Health Professionals Follow-up Study; A allele OR 1.04."
      }
    ]
  }
]
```

### 3.1 Proposed `layperson_translations.json` entries (append to `translations`)

```json
[
  {
    "rsid": "rs12193446",
    "simpleImpact": "LAMA2 G: lower odds of myopia (nearsightedness) in large studies",
    "simpleMeaning": "The less-common G allele is associated with lower odds of myopia (nearsightedness), and the common A allele with higher odds in large European-ancestry studies. It is one small contributor among many; it cannot say whether you are nearsighted or predict a glasses prescription.",
    "plainTitle": "LAMA2 G: lower odds of myopia",
    "signal": "The G allele is associated with lower odds of myopia in several independent cohorts.",
    "whyItMatters": "Your eye exam, not this marker, tells you your actual refraction.",
    "reviewAction": "If you have vision concerns, see an eye-care professional; do not use this marker for diagnosis or prescriptions.",
    "evidenceLabel": "Research context",
    "direction": "trait"
  },
  {
    "rsid": "rs7744813",
    "simpleImpact": "KCNQ5 A: higher odds of myopia (nearsightedness) in large studies",
    "simpleMeaning": "The A allele is associated with higher odds of myopia (nearsightedness) in large European-ancestry studies. It is one small contributor among many; it cannot say whether you are nearsighted or predict a glasses prescription.",
    "plainTitle": "KCNQ5 A: higher odds of myopia",
    "signal": "The A allele is associated with higher odds of myopia in several independent cohorts.",
    "whyItMatters": "Your eye exam, not this marker, tells you your actual refraction.",
    "reviewAction": "If you have vision concerns, see an eye-care professional; do not use this marker for diagnosis or prescriptions.",
    "evidenceLabel": "Research context",
    "direction": "trait"
  },
  {
    "rsid": "rs634990",
    "simpleImpact": "GJD2-region C: higher odds of myopia (nearsightedness) in large studies",
    "simpleMeaning": "The C allele is associated with higher odds of myopia (nearsightedness) in large European-ancestry studies. It is one small contributor among many; it cannot say whether you are nearsighted or predict a glasses prescription.",
    "plainTitle": "GJD2-region C: higher odds of myopia",
    "signal": "The C allele is associated with higher odds of myopia in several independent cohorts.",
    "whyItMatters": "Your eye exam, not this marker, tells you your actual refraction.",
    "reviewAction": "If you have vision concerns, see an eye-care professional; do not use this marker for diagnosis or prescriptions.",
    "evidenceLabel": "Research context",
    "direction": "trait"
  },
  {
    "rsid": "rs1550094",
    "simpleImpact": "PRSS56 G: higher odds of myopia (nearsightedness) in large studies",
    "simpleMeaning": "The G allele is associated with higher odds of myopia (nearsightedness) in large European-ancestry studies. It is one small contributor among many; it cannot say whether you are nearsighted or predict a glasses prescription.",
    "plainTitle": "PRSS56 G: higher odds of myopia",
    "signal": "The G allele is associated with higher odds of myopia in several independent cohorts.",
    "whyItMatters": "Your eye exam, not this marker, tells you your actual refraction.",
    "reviewAction": "If you have vision concerns, see an eye-care professional; do not use this marker for diagnosis or prescriptions.",
    "evidenceLabel": "Research context",
    "direction": "trait"
  },
  {
    "rsid": "rs7042950",
    "simpleImpact": "RORB G: slightly higher odds of myopia (nearsightedness) in large studies",
    "simpleMeaning": "The G allele is associated with slightly higher odds of myopia (nearsightedness) in large European-ancestry studies. It is one small contributor among many; it cannot say whether you are nearsighted or predict a glasses prescription.",
    "plainTitle": "RORB G: slightly higher odds of myopia",
    "signal": "The G allele is associated with slightly higher odds of myopia in several independent cohorts.",
    "whyItMatters": "Your eye exam, not this marker, tells you your actual refraction.",
    "reviewAction": "If you have vision concerns, see an eye-care professional; do not use this marker for diagnosis or prescriptions.",
    "evidenceLabel": "Research context",
    "direction": "trait"
  },
  {
    "rsid": "rs5442",
    "simpleImpact": "GNB3 A: higher odds of myopia (nearsightedness) in large studies",
    "simpleMeaning": "The less-common A allele is associated with higher odds of myopia (nearsightedness) (it has a frequency of about 5-7% in Europeans and is rare in East Asian and African-ancestry groups, so it says little outside European ancestry) in large European-ancestry studies. It is one small contributor among many; it cannot say whether you are nearsighted or predict a glasses prescription.",
    "plainTitle": "GNB3 A: higher odds of myopia",
    "signal": "The A allele is associated with higher odds of myopia in several independent cohorts.",
    "whyItMatters": "Your eye exam, not this marker, tells you your actual refraction.",
    "reviewAction": "If you have vision concerns, see an eye-care professional; do not use this marker for diagnosis or prescriptions.",
    "evidenceLabel": "Research context",
    "direction": "trait"
  },
  {
    "rsid": "rs9493627",
    "simpleImpact": "EYA4 A: slightly higher odds of age-related hearing difficulty",
    "simpleMeaning": "The A allele is associated with slightly higher odds (about 4-5% per copy) of age-related hearing difficulty in large studies. Age, noise and many other factors matter far more; this does not show whether your hearing is changing.",
    "plainTitle": "EYA4 A: slightly higher odds of hearing difficulty",
    "signal": "The A allele is associated with slightly higher odds of age-related hearing impairment in independent cohorts.",
    "whyItMatters": "A hearing test, not this marker, shows how well you hear.",
    "reviewAction": "If you notice hearing change, see an audiologist or clinician; do not use this marker for diagnosis.",
    "evidenceLabel": "Research context",
    "direction": "risk"
  }
]
```

### 3.2 Proposed `discovery_catalog.json` rows (append to `markers`)

```json
[
  {
    "rsid": "rs12193446",
    "gene": "LAMA2",
    "category": "pain_migraine_sensory",
    "name": "LAMA2 intron variant (refractive error / myopia)",
    "risk_allele": "G",
    "impact": "Refractive error (myopia) trait signal",
    "description": "LAMA2 rs12193446: the less-common G allele is associated with a less myopic (more far-sighted) refractive error, and the common A allele with a more myopic refractive error (about 0.4 diopter per A copy in UK Biobank) and higher odds of myopia in European-ancestry studies; it is the largest per-copy effect among the six myopia markers proposed here but is still one contributor among many. The G allele is near absent in East Asian gnomAD groups, so this marker is informative mainly for European-ancestry users. It does not diagnose myopia or predict a glasses prescription."
  },
  {
    "rsid": "rs7744813",
    "gene": "KCNQ5",
    "category": "pain_migraine_sensory",
    "name": "KCNQ5 intron variant (refractive error / myopia)",
    "risk_allele": "A",
    "impact": "Refractive error (myopia) trait signal",
    "description": "KCNQ5 rs7744813: the A allele is associated with a more myopic refractive error (about 0.2 diopter per copy) and higher odds of myopia in European-ancestry studies and with consistent direction in the multi-ancestry Million Veteran Program analysis. It is one small contributor to refraction and does not diagnose myopia or predict a prescription."
  },
  {
    "rsid": "rs634990",
    "gene": "GJD2",
    "category": "pain_migraine_sensory",
    "name": "GJD2 15q14 region variant (refractive error / myopia)",
    "risk_allele": "C",
    "impact": "Refractive error (myopia) trait signal",
    "description": "GJD2-region rs634990: the C allele is associated with a more myopic refractive error (about 0.25 diopter per copy) and higher odds of myopia; the T allele with the opposite. The 15q14 locus was the first replicated common myopia signal. A single variant does not diagnose myopia or predict a prescription."
  },
  {
    "rsid": "rs1550094",
    "gene": "PRSS56",
    "category": "pain_migraine_sensory",
    "name": "PRSS56 missense variant (refractive error / myopia)",
    "risk_allele": "G",
    "impact": "Refractive error (myopia) trait signal",
    "description": "PRSS56 rs1550094: the G allele is associated with a more myopic refractive error (about 0.2 diopter per copy) and higher odds of myopia in European-ancestry studies. This common coding variant is one small contributor and does not diagnose myopia or predict a prescription."
  },
  {
    "rsid": "rs7042950",
    "gene": "RORB",
    "category": "pain_migraine_sensory",
    "name": "RORB intron variant (refractive error / myopia)",
    "risk_allele": "G",
    "impact": "Refractive error (myopia) trait signal",
    "description": "RORB rs7042950: the G allele is associated with a more myopic refractive error (about 0.1 diopter per copy) and slightly higher odds of myopia in European-ancestry studies. This is a small-effect signal; it does not diagnose myopia or predict a prescription."
  },
  {
    "rsid": "rs5442",
    "gene": "GNB3 / CDCA3",
    "category": "pain_migraine_sensory",
    "name": "GNB3 missense variant (refractive error / myopia)",
    "risk_allele": "A",
    "impact": "Refractive error (myopia) trait signal",
    "description": "GNB3 rs5442: the less-common A allele (allele frequency about 5-7% in Europeans) is associated with a more myopic refractive error and higher odds of myopia in European-ancestry studies. It is rare in East Asian and African-ancestry groups, so it carries little information outside European ancestry. It does not diagnose myopia or predict a prescription."
  },
  {
    "rsid": "rs9493627",
    "gene": "EYA4",
    "category": "pain_migraine_sensory",
    "name": "EYA4 missense variant (hearing difficulty / age-related hearing impairment)",
    "risk_allele": "A",
    "impact": "Hearing difficulty and age-related hearing impairment signal",
    "description": "EYA4 rs9493627: the A allele is associated with slightly higher odds of age-related hearing impairment or self-reported hearing difficulty (odds ratio about 1.04-1.05 per copy) in large European-ancestry meta-analyses and in the multi-ancestry Million Veteran Program. The effect is very small, rare variants in other genes can cause inherited hearing loss and this common variant does not test for them, and the result is not a hearing test."
  }
]
```

### 3.3 Count bumps

- `runtime_validation_summary.json`: `pack_counts.pain_migraine_sensory` 31 -> 38; `discovery_records` 947 -> 954 (if all seven are integrated; adjust if fewer).
- No change to `neuropsych` or `sleep` counts from additions (existing-row demotions in (e) are proposals; removing a row lowers its pack count and `discovery_records` by one each, and requires removing its discovery and translation rows).

## 4. (c) Draft registry rows

Placeholder IDs `S-X-*`, `R-X-*`, `C-X-*`, `H-X-*`; the integrator renumbers into the registry sequence and sets `terms` after reviewing publisher terms. Existing sources reused: `S-GWASCAT-V2`, `S-ENSEMBL`, `S-DBSNP-API`, `S-EUROPEPMC`, `S-ILLUMINA-GSA-V3`. All artifacts live under `research/artifacts/exp-neuro-2026-12-15/` (git-ignored; `stored_at` is relative to the repo root). Retrieval hashes are the SHA-256 of the stored bytes recorded at fetch time. Only the per-rsID retrievals cited by a claim are drafted here (the PROMOTE markers, the named RESEARCH-ONLY ones and the audited existing rows); the other per-rsID files stay in the artifact folder with their receipts in the scratch receipts log. Derived analysis files are not registered as retrievals (the registry records fetches only); they appear as `derived_artifacts` with SHA-256 inside the claims that rest on them, as in `C-PACKS-MANIFEST-MEMBERSHIP-2026-12-14`. `R143` (GSA v3.0 A1), `R148` (GSA v1.0 C1), `R149` (GSA v2.0 A1) and `R147` (OmniExpress-24 v1.3 A1) are the four manifest zip retrievals already in the registry, checked against `retrievals.jsonl`. Europe PMC returned 503 for the full-text requests (not stored, so not listed as retrievals).

### 4.1 Sources

```jsonl
{"id": "S-X-NCBI-EUTILS", "kind": "database", "title": "NCBI E-utilities efetch (db=pmc, full-text XML)", "url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi", "doi": null, "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": "unknown", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "NCBI and journal terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}}
{"id": "S-X-PMC-JONES2016", "kind": "paper", "title": "Genome-Wide Association Analyses in 128,266 Individuals Identifies New Morningness and Sleep Duration Loci (PLoS Genet 2016)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4975467/", "doi": "10.1371/journal.pgen.1006125", "pmid": "27494321", "pmcid": "PMC4975467", "terms": {"readable": true, "redistributable": "unknown", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence on the PMC copy was not read; treat as not permitted until checked."}}
{"id": "S-X-PMC-HU2016", "kind": "paper", "title": "GWAS of 89,283 individuals identifies genetic variants associated with self-reporting of being a morning person (Nat Commun 2016)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4740817/", "doi": "10.1038/ncomms10448", "pmid": "26835600", "pmcid": "PMC4740817", "terms": {"readable": true, "redistributable": "unknown", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence not read; treat as not permitted until checked."}}
{"id": "S-X-PMC-LANE2016", "kind": "paper", "title": "Genome-wide association analysis identifies novel loci for chronotype in 100,420 individuals from the UK Biobank (Nat Commun 2016)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4786869/", "doi": "10.1038/ncomms10889", "pmid": "26955885", "pmcid": "PMC4786869", "terms": {"readable": true, "redistributable": "unknown", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence not read; treat as not permitted until checked."}}
```

### 4.2 Retrievals

```jsonl
{"id": "R-X-001", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12193446&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12193446&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "e01d29bf4876b4d345134550480b927249682100a8759bc2ec7236b13ebb64f6", "bytes": 29489, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs12193446_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-002", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7744813&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7744813&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "daa0a759d82240bc21771ea4dea64154a3a6cc23847c49456ac5de00802920e6", "bytes": 25634, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs7744813_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-003", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs634990&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs634990&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "700aa3a2b8daea5879b308f949f703c644dff8dad74d5f842480860c8f92be10", "bytes": 11145, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs634990_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-004", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1550094&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1550094&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "ed982b8ba31e436c06b2dbb083b839f508eedb091b4b0f4cbb70613606683ff0", "bytes": 17525, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs1550094_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-005", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7042950&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7042950&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "1f9faefec7f27c4a05b8a0dbfe13119bf12bf55bd0c935e3c1e03a28250a06b9", "bytes": 9289, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs7042950_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-006", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs5442&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs5442&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "239da6b4e24460871fd9c27acf6dca24312a51f3f38c01d9b732b060ffff5ee7", "bytes": 24891, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs5442_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-007", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9493627&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9493627&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "4cf0de0866ccc4cc8b1dc95c580125c631c7c3f2429bab8545fb3813512890b3", "bytes": 8404, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs9493627_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-008", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10157197&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10157197&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "3e72b0c13f5fc903d0cb1bef181f6fcc5c5d63256659895dae8e920ece122a3f", "bytes": 3862, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs10157197_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-009", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9961653&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9961653&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "f3c06db30dcd92f8d14ba197ce4296e8e535a6ee0a317a2cfa4094ff3c51931f", "bytes": 2062, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs9961653_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-010", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs11545787&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs11545787&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "85d4ab64142dafdbb0af2f88681bf14a883a44475357e9eda4d69be1ddc74ac9", "bytes": 2921, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs11545787_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-011", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12140153&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12140153&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "23e6eefefa7935d821a1d8613bad208120e0dfe950561f63ec182b8bc18e1c0d", "bytes": 60838, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs12140153_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-012", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9834970&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9834970&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "83775c013bb36065e5f62a1804b44ec13ce1edd3d4b8632275309060d79e3ae7", "bytes": 25888, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs9834970_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-013", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2514218&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2514218&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "de7ac8e87135f077e534250bfd6beeb7adf684d0eb2a80bff0f115c954fa63e4", "bytes": 21363, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs2514218_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-014", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4129585&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4129585&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "168266b6d9e4577df7ce5365d6b18863a351b88d537144c3e3ca306cb7eddc19", "bytes": 32199, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs4129585_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-015", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6478241&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6478241&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "e9983e5411e9c2e219547c998ad795b393106bc9a208a1efb8b945960c856494", "bytes": 16473, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs6478241_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-016", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4909945&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4909945&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "953300ee6a4dfa50987bb769f012c6b22281426590ad896990c7009d99575cfe", "bytes": 33630, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs4909945_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-017", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10490924&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10490924&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "6c184f609cdb8930b4dc0a6c7726f8656e0f9bfdf4651c0b60306051515b6847", "bytes": 18436, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs10490924_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-018", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10166942&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10166942&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "8ca02253ede009b056a238f293671f435d1b012b6c4a939a4b6402b1444e6b93", "bytes": 8297, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs10166942_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-019", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs11172113&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs11172113&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "5faabf587debd4d4cfc723ce30a01986aa4127015dc5c1538bbdc5ae9afd159b", "bytes": 77267, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs11172113_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-020", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9349379&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9349379&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "e086e018b6f56b84ff97255dceed443cd8fb88c28ddba5f9aa045653f2ef44cc", "bytes": 125998, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs9349379_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-021", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2651899&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2651899&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "41f7a02d2264daced19bf4d2e8cc2d1a6cc3e6fb1de700e6cf4c62572052e006", "bytes": 2014, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs2651899_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-022", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6790925&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6790925&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "159c649e256801963b4422b95ca23575cc1ed04d93d2c2f4eacfab5b484118b0", "bytes": 2876, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs6790925_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-023", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4379368&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4379368&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "aa6290a7d6c5e9b331061efc5a377c63068b51436776b8fdf274223f6e94a3d7", "bytes": 2952, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs4379368_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-024", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1823125&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1823125&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "8cc71955e516907895bd9af6d6a45abe6c876d19b845eea3f67042bb7cdc17b2", "bytes": 1072, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs1823125_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-025", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3923809&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3923809&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "3a713c7e8dfd221ad9af155b9110d4cf28372b12707e3664e089294356278b24", "bytes": 3873, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs3923809_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-026", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2300478&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2300478&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "e32d297251c77f85aee03a3ec07b446e5ffb1e9f7f364304b52bac6e2fd06d41", "bytes": 3854, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs2300478_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-027", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9296249&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9296249&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "24baebe0b10fd3c2beeac9b203cf8b4d4034d80f34a05032a1e10b30b91cac71", "bytes": 1131, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs9296249_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-028", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4916723&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4916723&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "df29d53a8268e0ca10817e08d6fa932804b3a6a35310655836af07d27448c8e8", "bytes": 22842, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs4916723_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-029", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12967855&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12967855&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "77d091b0fe3e83d641ca0f18813d556e3af5d2c7f5b9851653fed3f82199862e", "bytes": 17626, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs12967855_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-030", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1726866&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1726866&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "2f668ebe83d6498c3e4ff2423a700e9dea64741ca230ef2aac851b53e2aed276", "bytes": 4970, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs1726866_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-031", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs713598&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs713598&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "1acd2bb9ac4f5841abb8f14fbb228af216a2690adb9f41b6b8baa4b536810ad4", "bytes": 6630, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs713598_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-032", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10246939&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10246939&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "29543efd07efd893f2c610eb92958b001dfdbca6ed37576acf0bc1b163183988", "bytes": 4881, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs10246939_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-033", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs704061&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs704061&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "ad5f96516406f81939829c536f2c036f944f99f06d06e1cccf4cdc485d5fee68", "bytes": 16302, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs704061_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-034", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3793577&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3793577&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "561c6004ee50650b5da0a0131874a44530c0af2aa6fbdb860d3a44b5cfc3701e", "bytes": 15628, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs3793577_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-035", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4772087&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4772087&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "3aa3d48bc0ab99132a116c33426701de16ffea87a97d61b25eeabc048435624c", "bytes": 4683, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs4772087_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-036", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2488401&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2488401&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "259a36d5eb7df0246bfd486c4a6a2b653182095ae88afb1d35dc83903c01f70e", "bytes": 7322, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs2488401_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-037", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1568452&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1568452&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "8e0fb4dc649fa8a90a27da38ed787badbbe3bb4115e80eb39464fdb97810550b", "bytes": 3914, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs1568452_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-038", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs516134&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs516134&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "3890df09b8125d45c16b707aad8d715c2b7c16b817e9a220dd2db0356ecc7fe1", "bytes": 2025, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs516134_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-039", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs76763715&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs76763715&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "1e0a6815d03c0dd80284e6e1babe0ca365392a676faaa0fbe572c876dc1b458f", "bytes": 4000, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs76763715_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-040", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3756059&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3756059&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "6461ec1960c2d997b0e8833259da85a08c16d9e84f32f085213883a6e8c1c278", "bytes": 1174, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs3756059_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-041", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12752133&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12752133&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "c87adde260fe9252835156fd4c21e97c7ab8db84088c6b966ef66af85f780009", "bytes": 1180, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs12752133_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-042", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6746030&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6746030&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "1050ee18aa65fdf307c240f5f91a864e2dad1140683334ec1f5828cbbba2b78c", "bytes": 178, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs6746030_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-043", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs16969968&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs16969968&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "022fcbf55d12e772648423df67153b9ca2a25c363bf5c481d898697b7e4fe680", "bytes": 14306, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/rsid/rs16969968_p0.json", "note": "GWAS Catalog V2 associations for one rsID (size=200)"}
{"id": "R-X-044", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs12193446?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs12193446?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "98fa18776a9d13756b13c482947655f6954a814a9152e9bc715e7c100bd6ccef", "bytes": 9525, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/ens_one38/rs12193446.json", "note": "Ensembl GRCh38 /variation/human/{rsID}?pops=1"}
{"id": "R-X-045", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/vep/human/id/rs12193446?content-type=application/json&canonical=1&mane=1", "final_url": "https://rest.ensembl.org/vep/human/id/rs12193446?content-type=application/json&canonical=1&mane=1", "http_status": 200, "content_type": "application/json", "sha256": "0de7da98f057b42de864087de2d5dac1ffc14a977e4ecb519678c20b10bf52be", "bytes": 5493, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/vep/rs12193446.json", "note": "Ensembl VEP /vep/human/id/{rsID} (canonical, MANE)"}
{"id": "R-X-046", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12193446", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12193446", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "2dbd242cff0238ff598e3222e56f31dad6dfdc7b77ab74e3a85c2ba4f5ab3a37", "bytes": 49302, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/dbsnp/rs12193446.json", "note": "NCBI dbSNP refsnp API"}
{"id": "R-X-047", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs7744813?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs7744813?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "3e5de642daad2e7fd8cf1840f6edb1718b7651f7a141e4063e273329f026d1dc", "bytes": 11204, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/ens_one38/rs7744813.json", "note": "Ensembl GRCh38 /variation/human/{rsID}?pops=1"}
{"id": "R-X-048", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/vep/human/id/rs7744813?content-type=application/json&canonical=1&mane=1", "final_url": "https://rest.ensembl.org/vep/human/id/rs7744813?content-type=application/json&canonical=1&mane=1", "http_status": 200, "content_type": "application/json", "sha256": "723fb80b074bcda76bd8436dd665d7eb11cf8a94397019109a4860f76fb0ff56", "bytes": 6526, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/vep/rs7744813.json", "note": "Ensembl VEP /vep/human/id/{rsID} (canonical, MANE)"}
{"id": "R-X-049", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/7744813", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/7744813", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "25da9af0afc94dbcc56807ebd94552dbb92b8eff06a621b1528a3867f7745b18", "bytes": 66425, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/dbsnp/rs7744813.json", "note": "NCBI dbSNP refsnp API"}
{"id": "R-X-050", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs634990?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs634990?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "ebb4ceb90a167f3db6034c3e76593a8655eaabf20be4c59d28b615359643d9ca", "bytes": 12069, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/ens_one38/rs634990.json", "note": "Ensembl GRCh38 /variation/human/{rsID}?pops=1"}
{"id": "R-X-051", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/vep/human/id/rs634990?content-type=application/json&canonical=1&mane=1", "final_url": "https://rest.ensembl.org/vep/human/id/rs634990?content-type=application/json&canonical=1&mane=1", "http_status": 200, "content_type": "application/json", "sha256": "8d1cf5a9fcb9a3a8aa67bc00e3c7541cbf89163547446841d4a04085c9a44692", "bytes": 1668, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/vep/rs634990.json", "note": "Ensembl VEP /vep/human/id/{rsID} (canonical, MANE)"}
{"id": "R-X-052", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/634990", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/634990", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "1c67e73300ab257b420a61e4333288eb32a79e41db6c69ab05b4a36af0db5015", "bytes": 60927, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/dbsnp/rs634990.json", "note": "NCBI dbSNP refsnp API"}
{"id": "R-X-053", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1550094?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1550094?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "44132d2c1210f1eaf1616d67b49c93e5d7f9c8533c2e12cf4aae412804ebe1f1", "bytes": 13765, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/ens_one38/rs1550094.json", "note": "Ensembl GRCh38 /variation/human/{rsID}?pops=1"}
{"id": "R-X-054", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/vep/human/id/rs1550094?content-type=application/json&canonical=1&mane=1", "final_url": "https://rest.ensembl.org/vep/human/id/rs1550094?content-type=application/json&canonical=1&mane=1", "http_status": 200, "content_type": "application/json", "sha256": "c99e05149a3ce6d2a8e78903e70636c3bbfe97ae73dd6c77babf24b429c296b7", "bytes": 4225, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/vep/rs1550094.json", "note": "Ensembl VEP /vep/human/id/{rsID} (canonical, MANE)"}
{"id": "R-X-055", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1550094", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1550094", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "2685636eacc3c606451e08d48c31b89efbb13f6228a8a345c25028d5072e9f7b", "bytes": 77067, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/dbsnp/rs1550094.json", "note": "NCBI dbSNP refsnp API"}
{"id": "R-X-056", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs7042950?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs7042950?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "865f1dae5abdda568d8bb4af147ebb4cbc6c8e9c5dbc1dab387d87af6d050290", "bytes": 12083, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/ens_one38/rs7042950.json", "note": "Ensembl GRCh38 /variation/human/{rsID}?pops=1"}
{"id": "R-X-057", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/vep/human/id/rs7042950?content-type=application/json&canonical=1&mane=1", "final_url": "https://rest.ensembl.org/vep/human/id/rs7042950?content-type=application/json&canonical=1&mane=1", "http_status": 200, "content_type": "application/json", "sha256": "28a223ec2d8199c03794713a1ab673385cfcfd301612d134af452a76668cb7fe", "bytes": 2721, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/vep/rs7042950.json", "note": "Ensembl VEP /vep/human/id/{rsID} (canonical, MANE)"}
{"id": "R-X-058", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/7042950", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/7042950", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "758274a3be3b8250116583567e8484d700acf4365c5e3aa97597ffa9eef2ba07", "bytes": 60863, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/dbsnp/rs7042950.json", "note": "NCBI dbSNP refsnp API"}
{"id": "R-X-059", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs5442?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs5442?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "525c8dea55135d5c97c4affc55cbd9605c3d96e80cdedbb91ee6fb1fe7456ec8", "bytes": 12326, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/ens_one38/rs5442.json", "note": "Ensembl GRCh38 /variation/human/{rsID}?pops=1"}
{"id": "R-X-060", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/vep/human/id/rs5442?content-type=application/json&canonical=1&mane=1", "final_url": "https://rest.ensembl.org/vep/human/id/rs5442?content-type=application/json&canonical=1&mane=1", "http_status": 200, "content_type": "application/json", "sha256": "2b18df1ef6c61074cd39542acefd0026cb693febf7dbb7c74acb4e31354fca8d", "bytes": 13916, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/vep/rs5442.json", "note": "Ensembl VEP /vep/human/id/{rsID} (canonical, MANE)"}
{"id": "R-X-061", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/5442", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/5442", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "2d97f48f9586b947272c26cbe67ba61711f9c01106907674d01b6abf9b68943f", "bytes": 82889, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/dbsnp/rs5442.json", "note": "NCBI dbSNP refsnp API"}
{"id": "R-X-062", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs9493627?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs9493627?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "c02b1fd549ac20c0dcf1bd8e3463d05cc84802e526976ced6708868db2aee7ec", "bytes": 14310, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/ens_one38/rs9493627.json", "note": "Ensembl GRCh38 /variation/human/{rsID}?pops=1"}
{"id": "R-X-063", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/vep/human/id/rs9493627?content-type=application/json&canonical=1&mane=1", "final_url": "https://rest.ensembl.org/vep/human/id/rs9493627?content-type=application/json&canonical=1&mane=1", "http_status": 200, "content_type": "application/json", "sha256": "656c9bf064160cbf5278de20db18e9135fea4912afc2677df43c5272a97245a6", "bytes": 32928, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/vep/rs9493627.json", "note": "Ensembl VEP /vep/human/id/{rsID} (canonical, MANE)"}
{"id": "R-X-064", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/9493627", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/9493627", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "874d34203939ce109110c80b45b599aceef378a721beccff37d837166bef0f60", "bytes": 237746, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/dbsnp/rs9493627.json", "note": "NCBI dbSNP refsnp API"}
{"id": "R-X-065", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000795", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000795", "http_status": 200, "content_type": "application/json", "sha256": "56a9371b5a5e904fdb090f048f82ff2b01bff019282422b6b9810fb87bc9a266", "bytes": 1014, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST000795.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-066", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001105", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001105", "http_status": 200, "content_type": "application/json", "sha256": "8f73373acf34334c9162fe5b5173bab6f901fa936e65834dde30f5896d0bf4dd", "bytes": 1068, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST001105.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-067", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001858", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001858", "http_status": 200, "content_type": "application/json", "sha256": "b52fee03efbabdfb24c825b77ded85504d35191698856cf410d2ab68c9b3c1c1", "bytes": 1227, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST001858.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-068", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002081", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002081", "http_status": 200, "content_type": "application/json", "sha256": "cbb3c52b0f6f449e6312c8fe143a94673860fea7d429cfd2dcb713a6283095a0", "bytes": 1045, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST002081.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-069", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002711", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002711", "http_status": 200, "content_type": "application/json", "sha256": "8f8f337dd9ce5db0735a24150d69d84189ae4473220faa4fc96aabde606b7ab6", "bytes": 1073, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST002711.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-070", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003429", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003429", "http_status": 200, "content_type": "application/json", "sha256": "eebe3925ca77596611f67e30bb72f4980df8d656449c5ac6296714a1e54b7d31", "bytes": 1000, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST003429.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-071", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003453", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003453", "http_status": 200, "content_type": "application/json", "sha256": "34bc85f6a53b4c643c288e9cbaae7d445d2c992e4efde1020b6009857d70c027", "bytes": 932, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST003453.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-072", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003720", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003720", "http_status": 200, "content_type": "application/json", "sha256": "7e049b656f54c100f5e3fb72a271a27e18648148733a587645ce1b017bcfe0e4", "bytes": 1078, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST003720.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-073", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003837", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003837", "http_status": 200, "content_type": "application/json", "sha256": "e8b92b50a1fff4decfcfcdfdcc8be2a6aed4a146739ac7afd9a7006bfe9fc38a", "bytes": 1002, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST003837.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-074", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006289", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006289", "http_status": 200, "content_type": "application/json", "sha256": "302f26097fe247aba189e2472138bf0be55daedf0b001d3fd375095f18060517", "bytes": 1447, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST006289.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-075", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006290", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006290", "http_status": 200, "content_type": "application/json", "sha256": "0d8198df0f58b4567d69371cf5173e51bf422fce3287880d2078e52f431d6be0", "bytes": 950, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST006290.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-076", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006291", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006291", "http_status": 200, "content_type": "application/json", "sha256": "17ab701569b036582e5b3536b9ec621df41c68ae5e355304f218dc1825f0e3d3", "bytes": 1563, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST006291.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-077", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST009962", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST009962", "http_status": 200, "content_type": "application/json", "sha256": "0ef8bd190f020ad350159c49f045823d80592ed29577817aebad66dfd0ecce5b", "bytes": 987, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST009962.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-078", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST010378", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST010378", "http_status": 200, "content_type": "application/json", "sha256": "a407c27090ab77b2b71e12faf6f72d8d74f1df6570b0d419fd3f9742b3fb7b2b", "bytes": 869, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST010378.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-079", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST012442", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST012442", "http_status": 200, "content_type": "application/json", "sha256": "4c9477a637bafb0b9218e52aa195e01bc230939b5654dc9f72e9805ecd7216a7", "bytes": 1072, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST012442.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-080", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90042882", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90042882", "http_status": 200, "content_type": "application/json", "sha256": "9409f965c49ace3e989c4927dbc841803d50fd444419d2b1d4120b964d271088", "bytes": 1104, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90042882.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-081", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90044775", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90044775", "http_status": 200, "content_type": "application/json", "sha256": "4a3af3db4048511352956debc6ca9745f96126a8e5082e53d4b111bb95fe262e", "bytes": 1062, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90044775.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-082", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90102553", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90102553", "http_status": 200, "content_type": "application/json", "sha256": "874ea4b9f557dcabd4f504f30a368eb0ec52b7e08836dce08f4afb5ea1eeab92", "bytes": 1015, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90102553.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-083", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90104407", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90104407", "http_status": 200, "content_type": "application/json", "sha256": "92e31b2f0bf141795767949e7f06caf2cfd1cc5f3a8c0f4ebbab839600471c53", "bytes": 904, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90104407.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-084", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90105058", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90105058", "http_status": 200, "content_type": "application/json", "sha256": "bb655ea6490b4d40a42d1d2cbcbad2cabb331240b02f7da70360e4aa4efbc70e", "bytes": 1134, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90105058.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-085", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90132906", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90132906", "http_status": 200, "content_type": "application/json", "sha256": "ef945e71b3305c274e94ddb0fe5f35e2316c0c05964e7630632eafde711d813a", "bytes": 974, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90132906.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-086", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90134549", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90134549", "http_status": 200, "content_type": "application/json", "sha256": "e3d6023e0d4fd73ba6d0e734bcd716af96c90954dac7d8bdf72e71a5e46b0ef5", "bytes": 898, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90134549.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-087", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90244789", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90244789", "http_status": 200, "content_type": "application/json", "sha256": "7aeb9bfc3f2f83a22b61af6d68473fc6cb47647d01182f05d5eb9bef7d579705", "bytes": 918, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90244789.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-088", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90245776", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90245776", "http_status": 200, "content_type": "application/json", "sha256": "454a872c0486dd298d5d54803ce10b33f70f761f5a67ac78397b98a85c925f88", "bytes": 1109, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90245776.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-089", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90292534", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90292534", "http_status": 200, "content_type": "application/json", "sha256": "796d0f5ae46624940c130e9fc93884d1c3dd59ea8d88510921571c245bf754c7", "bytes": 1422, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90292534.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-090", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90429186", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90429186", "http_status": 200, "content_type": "application/json", "sha256": "ba37dc2a587ef5b3b04d8a4405c0d42e3b0142fcf94b68f589a1cdab97a67f6c", "bytes": 951, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90429186.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-091", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475546", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475546", "http_status": 200, "content_type": "application/json", "sha256": "be89b2844885e15ef2d96f7272c9c17d6beb03e3f91f5cf4c2c505bbeff0c631", "bytes": 1052, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90475546.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-092", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475880", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475880", "http_status": 200, "content_type": "application/json", "sha256": "9080bfcbc4e5229d52ff19ec7b793a9b33edca95c10de2d37c93d217fe5b9347", "bytes": 1042, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90475880.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-093", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475882", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475882", "http_status": 200, "content_type": "application/json", "sha256": "9af01a68a732f7c2609c044dd3d70ed11f057556f2c2c27ed7849b508fee41cd", "bytes": 1055, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90475882.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-094", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90479646", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90479646", "http_status": 200, "content_type": "application/json", "sha256": "14b1219fddec38af09d431336d0f87c93d9c11ea5ef72b30725701e497f7b365", "bytes": 1537, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90479646.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-095", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90480074", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90480074", "http_status": 200, "content_type": "application/json", "sha256": "fb5b28a0da1d03611ad4b098042dcb7437f672fa39a196091d084a71aad23193", "bytes": 1414, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90480074.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-096", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90841193", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90841193", "http_status": 200, "content_type": "application/json", "sha256": "d17f2ccab8f685d0dc9b13cca33b2848ff87ea24557a550d25bb3f3476734e8e", "bytes": 949, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/studies/GCST90841193.json", "note": "GWAS Catalog V2 study record (cohort, sample size, ancestry)"}
{"id": "R-X-097", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=25469926&size=100&page=0&sort=p_value&direction=asc", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=25469926&size=100&page=0&sort=p_value&direction=asc", "http_status": 200, "content_type": "application/json", "sha256": "0036a77b491441e59cecabd35c09095bad288e8cd12e5fc9e82ae7cbcf5e1026", "bytes": 11946, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/pm_assoc/25469926_p0.json", "note": "GWAS Catalog V2 associations by PubMed ID (p-sorted)"}
{"id": "R-X-098", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=25469926&size=100&page=1&sort=p_value&direction=asc", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=25469926&size=100&page=1&sort=p_value&direction=asc", "http_status": 200, "content_type": "application/json", "sha256": "c18c0495054cec5b297f50e7179cb615ab79840b16dfabee17c8458d420cc852", "bytes": 606, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/pm_assoc/25469926_p1.json", "note": "GWAS Catalog V2 associations by PubMed ID (p-sorted)"}
{"id": "R-X-099", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=30846698&size=100&page=0&sort=p_value&direction=asc", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=30846698&size=100&page=0&sort=p_value&direction=asc", "http_status": 200, "content_type": "application/json", "sha256": "521df1aa2c465bdd13a39c25f7a8563d61376d2018419492a3c80c6db1f162dd", "bytes": 88286, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/pm_assoc/30846698_p0.json", "note": "GWAS Catalog V2 associations by PubMed ID (p-sorted)"}
{"id": "R-X-100", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=30846698&size=100&page=1&sort=p_value&direction=asc", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?pubmed_id=30846698&size=100&page=1&sort=p_value&direction=asc", "http_status": 200, "content_type": "application/json", "sha256": "66f29ed15a74abe89704479314901b9d75e694e906ccba32229ddb78b3bfac21", "bytes": 6650, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/pm_assoc/30846698_p1.json", "note": "GWAS Catalog V2 associations by PubMed ID (p-sorted)"}
{"id": "R-X-101", "source": "S-X-NCBI-EUTILS", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=4740817&retmode=xml", "final_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=4740817&retmode=xml", "http_status": 200, "content_type": "text/xml; charset=UTF-8", "sha256": "fb0ed566f6a48f44186496b7ed388189f84f10b9971c516a01ae8e8a36b255f2", "bytes": 182952, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/pmc_ft/PMC4740817.xml", "note": "NCBI PMC efetch full-text XML (tables read with python3 -I)"}
{"id": "R-X-102", "source": "S-X-NCBI-EUTILS", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=4786869&retmode=xml", "final_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=4786869&retmode=xml", "http_status": 200, "content_type": "text/xml; charset=UTF-8", "sha256": "01f39dfb85f48a531dddf4a458fcd06241c72bed2e22eb453c72a5075e4bb862", "bytes": 123186, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/pmc_ft/PMC4786869.xml", "note": "NCBI PMC efetch full-text XML (tables read with python3 -I)"}
{"id": "R-X-103", "source": "S-X-NCBI-EUTILS", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=4975467&retmode=xml", "final_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=4975467&retmode=xml", "http_status": 200, "content_type": "text/xml; charset=UTF-8", "sha256": "c292e48248e7c158e8137bd55c227b51155c7ee73de7bce0e772ff116e622820", "bytes": 152213, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/pmc_ft/PMC4975467.xml", "note": "NCBI PMC efetch full-text XML (tables read with python3 -I)"}
{"id": "R-X-104", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A20711177%20OR%20EXT_ID%3A20861866%20OR%20EXT_ID%3A21044948%20OR%20EXT_ID%3A21084426%20OR%20EXT_ID%3A21665990%20OR%20EXT_ID%3A21738487%20OR%20EXT_ID%3A22694956%20OR%20EXT_ID%3A22705344%20OR%20EXT_ID%3A23396134%20OR%20EXT_ID%3A23577725%20OR%20EXT_ID%3A24144296%20OR%20EXT_ID%3A24162737%20OR%20EXT_ID%3A24511991%20OR%20EXT_ID%3A25064009%20OR%20EXT_ID%3A25173105%20OR%20EXT_ID%3A25173106%20OR%20EXT_ID%3A25778476%20OR%20EXT_ID%3A26567291%20OR%20EXT_ID%3A27089180%20OR%20EXT_ID%3A28073927%20OR%20EXT_ID%3A28703135%20OR%20EXT_ID%3A28892059%20OR%20EXT_ID%3A29617998%20OR%20EXT_ID%3A29785010%20OR%20EXT_ID%3A29891935%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A20711177%20OR%20EXT_ID%3A20861866%20OR%20EXT_ID%3A21044948%20OR%20EXT_ID%3A21084426%20OR%20EXT_ID%3A21665990%20OR%20EXT_ID%3A21738487%20OR%20EXT_ID%3A22694956%20OR%20EXT_ID%3A22705344%20OR%20EXT_ID%3A23396134%20OR%20EXT_ID%3A23577725%20OR%20EXT_ID%3A24144296%20OR%20EXT_ID%3A24162737%20OR%20EXT_ID%3A24511991%20OR%20EXT_ID%3A25064009%20OR%20EXT_ID%3A25173105%20OR%20EXT_ID%3A25173106%20OR%20EXT_ID%3A25778476%20OR%20EXT_ID%3A26567291%20OR%20EXT_ID%3A27089180%20OR%20EXT_ID%3A28073927%20OR%20EXT_ID%3A28703135%20OR%20EXT_ID%3A28892059%20OR%20EXT_ID%3A29617998%20OR%20EXT_ID%3A29785010%20OR%20EXT_ID%3A29891935%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "cc0a8cf71b5d11b8cc59c091c1a0a7378864903e61e779331033b3e8e62d9289", "bytes": 690508, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_1840b7bb75.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-105", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A29844566%20OR%20EXT_ID%3A29942085%20OR%20EXT_ID%3A29942086%20OR%20EXT_ID%3A30038396%20OR%20EXT_ID%3A30120083%20OR%20EXT_ID%3A30261039%20OR%20EXT_ID%3A30285260%20OR%20EXT_ID%3A30626913%20OR%20EXT_ID%3A30643256%20OR%20EXT_ID%3A30718901%20OR%20EXT_ID%3A30747904%20OR%20EXT_ID%3A30867560%20OR%20EXT_ID%3A31005965%20OR%20EXT_ID%3A31043756%20OR%20EXT_ID%3A31194737%20OR%20EXT_ID%3A31754094%20OR%20EXT_ID%3A31816047%20OR%20EXT_ID%3A31926635%20OR%20EXT_ID%3A31972866%20OR%20EXT_ID%3A32352494%20OR%20EXT_ID%3A32428537%20OR%20EXT_ID%3A32970095%20OR%20EXT_ID%3A33263727%20OR%20EXT_ID%3A33414549%20OR%20EXT_ID%3A33479212%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A29844566%20OR%20EXT_ID%3A29942085%20OR%20EXT_ID%3A29942086%20OR%20EXT_ID%3A30038396%20OR%20EXT_ID%3A30120083%20OR%20EXT_ID%3A30261039%20OR%20EXT_ID%3A30285260%20OR%20EXT_ID%3A30626913%20OR%20EXT_ID%3A30643256%20OR%20EXT_ID%3A30718901%20OR%20EXT_ID%3A30747904%20OR%20EXT_ID%3A30867560%20OR%20EXT_ID%3A31005965%20OR%20EXT_ID%3A31043756%20OR%20EXT_ID%3A31194737%20OR%20EXT_ID%3A31754094%20OR%20EXT_ID%3A31816047%20OR%20EXT_ID%3A31926635%20OR%20EXT_ID%3A31972866%20OR%20EXT_ID%3A32352494%20OR%20EXT_ID%3A32428537%20OR%20EXT_ID%3A32970095%20OR%20EXT_ID%3A33263727%20OR%20EXT_ID%3A33414549%20OR%20EXT_ID%3A33479212%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "b13e010e43402cca960e6286346a854569ea7d9d32e8286e76798e7a6ad8a9d2", "bytes": 704078, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_1f1202c258.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-106", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A37106081%20OR%20EXT_ID%3A37380357%20OR%20EXT_ID%3A38839884%20OR%20EXT_ID%3A39024449%20OR%20EXT_ID%3A39078117%20OR%20EXT_ID%3A39789286%20OR%20EXT_ID%3A41922918%20OR%20EXT_ID%3A42352890%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A37106081%20OR%20EXT_ID%3A37380357%20OR%20EXT_ID%3A38839884%20OR%20EXT_ID%3A39024449%20OR%20EXT_ID%3A39078117%20OR%20EXT_ID%3A39789286%20OR%20EXT_ID%3A41922918%20OR%20EXT_ID%3A42352890%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "fcb584eadd51d3c7b5276da7ded7b83fe401fef34b3179d52be0482f86d2a4f9", "bytes": 128931, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_2256a89d05.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-107", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A22182935%20OR%20EXT_ID%3A22883433%20OR%20EXT_ID%3A24618891%20OR%20EXT_ID%3A25056061%20OR%20EXT_ID%3A26198764%20OR%20EXT_ID%3A26835600%20OR%20EXT_ID%3A26955885%20OR%20EXT_ID%3A27020472%20OR%20EXT_ID%3A27067015%20OR%20EXT_ID%3A27089181%20OR%20EXT_ID%3A27225129%20OR%20EXT_ID%3A27329760%20OR%20EXT_ID%3A27479909%20OR%20EXT_ID%3A27494321%20OR%20EXT_ID%3A27918536%20OR%20EXT_ID%3A28115744%20OR%20EXT_ID%3A28540026%20OR%20EXT_ID%3A28991256%20OR%20EXT_ID%3A29121268%20OR%20EXT_ID%3A29255261%20OR%20EXT_ID%3A29326435%20OR%20EXT_ID%3A29397368%20OR%20EXT_ID%3A29500382%20OR%20EXT_ID%3A29700475%20OR%20EXT_ID%3A29808027%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A22182935%20OR%20EXT_ID%3A22883433%20OR%20EXT_ID%3A24618891%20OR%20EXT_ID%3A25056061%20OR%20EXT_ID%3A26198764%20OR%20EXT_ID%3A26835600%20OR%20EXT_ID%3A26955885%20OR%20EXT_ID%3A27020472%20OR%20EXT_ID%3A27067015%20OR%20EXT_ID%3A27089181%20OR%20EXT_ID%3A27225129%20OR%20EXT_ID%3A27329760%20OR%20EXT_ID%3A27479909%20OR%20EXT_ID%3A27494321%20OR%20EXT_ID%3A27918536%20OR%20EXT_ID%3A28115744%20OR%20EXT_ID%3A28540026%20OR%20EXT_ID%3A28991256%20OR%20EXT_ID%3A29121268%20OR%20EXT_ID%3A29255261%20OR%20EXT_ID%3A29326435%20OR%20EXT_ID%3A29397368%20OR%20EXT_ID%3A29500382%20OR%20EXT_ID%3A29700475%20OR%20EXT_ID%3A29808027%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "3e97b7733432538351c511cc13bf17a47dd15c328a3bd2f484b4774d7b174991", "bytes": 862317, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_232b5fadef.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-108", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A33742053%20OR%20EXT_ID%3A33830993%20OR%20EXT_ID%3A33859377%20OR%20EXT_ID%3A34002096%20OR%20EXT_ID%3A34262104%20OR%20EXT_ID%3A34404248%20OR%20EXT_ID%3A34446935%20OR%20EXT_ID%3A34586374%20OR%20EXT_ID%3A34737426%20OR%20EXT_ID%3A34782712%20OR%20EXT_ID%3A34976021%20OR%20EXT_ID%3A35022715%20OR%20EXT_ID%3A35110524%20OR%20EXT_ID%3A35396580%20OR%20EXT_ID%3A35841873%20OR%20EXT_ID%3A36395078%20OR%20EXT_ID%3A36702997%20OR%20EXT_ID%3A36788145%20OR%20EXT_ID%3A37165447%20OR%20EXT_ID%3A37464041%20OR%20EXT_ID%3A37467357%20OR%20EXT_ID%3A38154582%20OR%20EXT_ID%3A38177345%20OR%20EXT_ID%3A38242899%20OR%20EXT_ID%3A38250258%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A33742053%20OR%20EXT_ID%3A33830993%20OR%20EXT_ID%3A33859377%20OR%20EXT_ID%3A34002096%20OR%20EXT_ID%3A34262104%20OR%20EXT_ID%3A34404248%20OR%20EXT_ID%3A34446935%20OR%20EXT_ID%3A34586374%20OR%20EXT_ID%3A34737426%20OR%20EXT_ID%3A34782712%20OR%20EXT_ID%3A34976021%20OR%20EXT_ID%3A35022715%20OR%20EXT_ID%3A35110524%20OR%20EXT_ID%3A35396580%20OR%20EXT_ID%3A35841873%20OR%20EXT_ID%3A36395078%20OR%20EXT_ID%3A36702997%20OR%20EXT_ID%3A36788145%20OR%20EXT_ID%3A37165447%20OR%20EXT_ID%3A37464041%20OR%20EXT_ID%3A37467357%20OR%20EXT_ID%3A38154582%20OR%20EXT_ID%3A38177345%20OR%20EXT_ID%3A38242899%20OR%20EXT_ID%3A38250258%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "839315653c7477f0268aa5903b792cfebad9d3082212ca9da8fec2626ad287bc", "bytes": 713905, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_57ba756252.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-109", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A17634447%20OR%20EXT_ID%3A17637780%20OR%20EXT_ID%3A20802479%20OR%20EXT_ID%3A21666692%20OR%20EXT_ID%3A21779176%20OR%20EXT_ID%3A22683712%20OR%20EXT_ID%3A23793025%20OR%20EXT_ID%3A27322543%20OR%20EXT_ID%3A27992416%20OR%20EXT_ID%3A28604731%20OR%20EXT_ID%3A29029846%20OR%20EXT_ID%3A30696823%20OR%20EXT_ID%3A30804565%20OR%20EXT_ID%3A30804566%20OR%20EXT_ID%3A32332799%20OR%20EXT_ID%3A33075057%20OR%20EXT_ID%3A33239738%20OR%20EXT_ID%3A34294844%20OR%20EXT_ID%3A34594039%20OR%20EXT_ID%3A35115687%20OR%20EXT_ID%3A35489115%20OR%20EXT_ID%3A35835914%20OR%20EXT_ID%3A36292730%20OR%20EXT_ID%3A36519390%20OR%20EXT_ID%3A36808568%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A17634447%20OR%20EXT_ID%3A17637780%20OR%20EXT_ID%3A20802479%20OR%20EXT_ID%3A21666692%20OR%20EXT_ID%3A21779176%20OR%20EXT_ID%3A22683712%20OR%20EXT_ID%3A23793025%20OR%20EXT_ID%3A27322543%20OR%20EXT_ID%3A27992416%20OR%20EXT_ID%3A28604731%20OR%20EXT_ID%3A29029846%20OR%20EXT_ID%3A30696823%20OR%20EXT_ID%3A30804565%20OR%20EXT_ID%3A30804566%20OR%20EXT_ID%3A32332799%20OR%20EXT_ID%3A33075057%20OR%20EXT_ID%3A33239738%20OR%20EXT_ID%3A34294844%20OR%20EXT_ID%3A34594039%20OR%20EXT_ID%3A35115687%20OR%20EXT_ID%3A35489115%20OR%20EXT_ID%3A35835914%20OR%20EXT_ID%3A36292730%20OR%20EXT_ID%3A36519390%20OR%20EXT_ID%3A36808568%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "415dbfdf4610f6628dfa9aad0a28408ddad666d7a6a134869f9c4005bf311345", "bytes": 457650, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_89cbce4c04.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-110", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A34127677%20OR%20EXT_ID%3A34211149%20OR%20EXT_ID%3A34426668%20OR%20EXT_ID%3A34560273%20OR%20EXT_ID%3A34648354%20OR%20EXT_ID%3A34743558%20OR%20EXT_ID%3A34887591%20OR%20EXT_ID%3A34910505%20OR%20EXT_ID%3A34929384%20OR%20EXT_ID%3A35078996%20OR%20EXT_ID%3A35192695%20OR%20EXT_ID%3A35361970%20OR%20EXT_ID%3A35379992%20OR%20EXT_ID%3A35446358%20OR%20EXT_ID%3A35729600%20OR%20EXT_ID%3A36071172%20OR%20EXT_ID%3A36171425%20OR%20EXT_ID%3A36224396%20OR%20EXT_ID%3A36246171%20OR%20EXT_ID%3A36450729%20OR%20EXT_ID%3A36470867%20OR%20EXT_ID%3A36477530%20OR%20EXT_ID%3A36757925%20OR%20EXT_ID%3A36759515%20OR%20EXT_ID%3A36777996%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A34127677%20OR%20EXT_ID%3A34211149%20OR%20EXT_ID%3A34426668%20OR%20EXT_ID%3A34560273%20OR%20EXT_ID%3A34648354%20OR%20EXT_ID%3A34743558%20OR%20EXT_ID%3A34887591%20OR%20EXT_ID%3A34910505%20OR%20EXT_ID%3A34929384%20OR%20EXT_ID%3A35078996%20OR%20EXT_ID%3A35192695%20OR%20EXT_ID%3A35361970%20OR%20EXT_ID%3A35379992%20OR%20EXT_ID%3A35446358%20OR%20EXT_ID%3A35729600%20OR%20EXT_ID%3A36071172%20OR%20EXT_ID%3A36171425%20OR%20EXT_ID%3A36224396%20OR%20EXT_ID%3A36246171%20OR%20EXT_ID%3A36450729%20OR%20EXT_ID%3A36470867%20OR%20EXT_ID%3A36477530%20OR%20EXT_ID%3A36757925%20OR%20EXT_ID%3A36759515%20OR%20EXT_ID%3A36777996%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "7be149898c6705dd24f8d705de92a1a06ef165c5f1059e6b8b27f5be70e89a53", "bytes": 1276612, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_9353eb3461.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-111", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A30054594%20OR%20EXT_ID%3A30104761%20OR%20EXT_ID%3A30239722%20OR%20EXT_ID%3A30617256%20OR%20EXT_ID%3A30643258%20OR%20EXT_ID%3A30698716%20OR%20EXT_ID%3A30926973%20OR%20EXT_ID%3A30957308%20OR%20EXT_ID%3A31015401%20OR%20EXT_ID%3A31660654%20OR%20EXT_ID%3A31701892%20OR%20EXT_ID%3A31798171%20OR%20EXT_ID%3A31809533%20OR%20EXT_ID%3A31959993%20OR%20EXT_ID%3A32042192%20OR%20EXT_ID%3A32193382%20OR%20EXT_ID%3A32514122%20OR%20EXT_ID%3A33097823%20OR%20EXT_ID%3A33311554%20OR%20EXT_ID%3A33589841%20OR%20EXT_ID%3A33627673%20OR%20EXT_ID%3A33740410%20OR%20EXT_ID%3A33979322%20OR%20EXT_ID%3A34021172%20OR%20EXT_ID%3A34064523%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A30054594%20OR%20EXT_ID%3A30104761%20OR%20EXT_ID%3A30239722%20OR%20EXT_ID%3A30617256%20OR%20EXT_ID%3A30643258%20OR%20EXT_ID%3A30698716%20OR%20EXT_ID%3A30926973%20OR%20EXT_ID%3A30957308%20OR%20EXT_ID%3A31015401%20OR%20EXT_ID%3A31660654%20OR%20EXT_ID%3A31701892%20OR%20EXT_ID%3A31798171%20OR%20EXT_ID%3A31809533%20OR%20EXT_ID%3A31959993%20OR%20EXT_ID%3A32042192%20OR%20EXT_ID%3A32193382%20OR%20EXT_ID%3A32514122%20OR%20EXT_ID%3A33097823%20OR%20EXT_ID%3A33311554%20OR%20EXT_ID%3A33589841%20OR%20EXT_ID%3A33627673%20OR%20EXT_ID%3A33740410%20OR%20EXT_ID%3A33979322%20OR%20EXT_ID%3A34021172%20OR%20EXT_ID%3A34064523%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "b4ef732197cfd9076176924964cda2c79b915acd712eecee5ad59f2d0f658c49", "bytes": 917953, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_ac3e9feeb0.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
{"id": "R-X-112", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A39543288%20OR%20EXT_ID%3A40374629%20OR%20EXT_ID%3A40736211%20OR%20EXT_ID%3A40962958%20OR%20EXT_ID%3A42009823%20OR%20EXT_ID%3A42092107%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%28EXT_ID%3A39543288%20OR%20EXT_ID%3A40374629%20OR%20EXT_ID%3A40736211%20OR%20EXT_ID%3A40962958%20OR%20EXT_ID%3A42009823%20OR%20EXT_ID%3A42092107%29%20AND%20SRC%3AMED&resultType=core&format=json&pageSize=50", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "4e1e0c319ccca3b87488bcb139db397b2894028619ec5bbf6e955a098bc1ce59", "bytes": 153020, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-neuro-2026-12-15/epmc_meta/core_f504d050b2.json", "note": "Europe PMC search (core records incl. abstracts) for a batch of PMIDs"}
```

### 4.3 Claims

```jsonl
{"id": "C-X-NEURO-MYOPIA-DIRECTION-2026-12-15", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=<rsID>&size=200 for rs12193446, rs7744813, rs634990, rs1550094, rs7042950, rs5442, and studies/{GCST} cohort, sample and ancestry fields for the cited accessions", "statement": "For each of six refractive-error markers the Catalog V2 records are concordant in at least three separate cohort groups after polarity (SE and age-at-diagnosis betas inverted, axial length and myopia not) and strand normalisation, all with P <= 5e-8: CREAM or CREAM+23andMe, UK Biobank (Han 2020, Clark 2022, Guggenheim 2022, Xue 2022 counted once), and the Million Veteran Program (Verma 2024). The proposed effect allele is the more-myopic allele except at rs12193446, where that allele (A) is 90.7% common in non-Finnish Europeans and the less-common G is proposed instead. Pooled multi-cohort records (Cheng 2026) are concordant but not counted; GCST000795 (Solouki 2010) for rs634990 has an unreconciled sign convention and is not counted.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-001", "R-X-002", "R-X-003", "R-X-004", "R-X-005", "R-X-006", "R-X-065", "R-X-066", "R-X-067", "R-X-068", "R-X-069", "R-X-070", "R-X-071", "R-X-072", "R-X-073", "R-X-074", "R-X-075", "R-X-076", "R-X-077", "R-X-078", "R-X-079", "R-X-080", "R-X-081", "R-X-082", "R-X-083", "R-X-084", "R-X-085", "R-X-086", "R-X-087", "R-X-088", "R-X-089", "R-X-090", "R-X-091", "R-X-092", "R-X-093", "R-X-094", "R-X-095", "R-X-096"], "cross_source_retrieval_ids": [], "markers": ["rs12193446", "rs7744813", "rs634990", "rs1550094", "rs7042950", "rs5442"], "values": {"rs12193446": {"proposed_effect_allele": "G", "more_myopic_allele": "A", "groups": {"CREAM+23andMe": "GCST006290 A beta -0.2514 (age at myopia dx) P 4e-86", "UKB": "GCST90244789 A beta -0.414 D P 7e-85", "MVP": "GCST90475880 A beta +0.1558 myopia P 1e-43 (EUR); GCST90480074 multi-ancestry P 1e-33"}}, "rs7744813": {"proposed_effect_allele": "A", "more_myopic_allele": "A", "groups": {"CREAM": "GCST001858 C beta +0.112 D P 4e-9", "UKB": "GCST90244789 A beta -0.218 D P 8e-64", "MVP": "GCST90475880 C beta -0.0904 myopia P 2e-48", "TMM Japan": "GCST90239583 A axial length +0.061 P 3e-10"}}, "rs634990": {"proposed_effect_allele": "C", "more_myopic_allele": "C", "groups": {"UKB": "GCST90244789 C beta -0.251 D P 7e-90", "MVP": "GCST90475882 T hyperopia +0.0584 P 2e-26 (EUR); GCST90480074 T myopia -0.0713 P 3e-38 (multi-ancestry)"}, "not_counted": "GCST000795 (Solouki 2010) sign convention unresolved; GCST90841193 pooled"}, "rs1550094": {"proposed_effect_allele": "G", "more_myopic_allele": "G", "groups": {"CREAM+23andMe": "GCST006290 A age at dx +0.0861 P 6e-30 (A less myopic)", "UKB": "GCST90244789 G beta -0.196 D P 2e-47", "MVP": "GCST90480074 G myopia +0.0654 P 2e-30"}}, "rs7042950": {"proposed_effect_allele": "G", "more_myopic_allele": "G", "groups": {"CREAM": "GCST001858 G beta -0.096 D P 4e-8", "CREAM+23andMe": "GCST006291 A z +6.797 P 1e-11 (A less myopic)", "UKB": "GCST010378 A SE +0.10 D P 7e-16 (A less myopic)", "MVP": "GCST90475880 A myopia -0.0457 P 4e-11"}}, "rs5442": {"proposed_effect_allele": "A", "more_myopic_allele": "A", "groups": {"CREAM+23andMe": "GCST006290 A age at dx -0.0977 P 9e-13", "UKB": "GCST90104407 A beta -0.097 D P 4e-16; GCST90134549 A myopia +0.1945 P 6e-19", "MVP": "GCST90475880 G myopia -0.0758 P 8e-12 (EUR)"}}}}
{"id": "C-X-NEURO-HEARING-RS9493627-2026-12-15", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs9493627&size=200; studies GCST012442, GCST90105058, GCST90292534, GCST90479646", "statement": "rs9493627 (EYA4 missense): the A allele raises odds of age-related hearing impairment or hearing difficulty in three UK Biobank-containing meta-analyses (Ivarsdottir 2021 OR 1.05, P 1e-17; Trpchevska 2022 beta +0.0085, P 1e-17; De Angelis 2023 UKB+NHS+HPFS OR 1.04, P 1e-17) and the G allele lowers odds of severe hearing loss or partial deafness in an independent multi-ancestry Million Veteran Program analysis (beta -0.0516, P 5e-18). Other loci (rs2242416, rs6545432, rs143282422, rs141952919, rs6453022) have only UKB-containing records.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-007", "R-X-065", "R-X-066", "R-X-067", "R-X-068", "R-X-069", "R-X-070", "R-X-071", "R-X-072", "R-X-073", "R-X-074", "R-X-075", "R-X-076", "R-X-077", "R-X-078", "R-X-079", "R-X-080", "R-X-081", "R-X-082", "R-X-083", "R-X-084", "R-X-085", "R-X-086", "R-X-087", "R-X-088", "R-X-089", "R-X-090", "R-X-091", "R-X-092", "R-X-093", "R-X-094", "R-X-095", "R-X-096"], "cross_source_retrieval_ids": [], "markers": ["rs9493627"], "values": {"effect_allele": "A", "groups": {"DHS+UKB+others": "GCST012442 OR 1.05 P 1e-17", "14-cohort meta incl. UKB": "GCST90105058 beta +0.0085 P 1e-17", "UKB+NHS+HPFS": "GCST90292534 OR 1.04 P 1e-17", "MVP multi-ancestry": "GCST90479646 G beta -0.05158 P 5e-18"}}}
{"id": "C-X-NEURO-ALLELESETS-2026-12-15", "source": "S-ENSEMBL", "locator": "/variation/human/{rsID}?pops=1 (GRCh38) for the seven PROMOTE rsIDs; VEP canonical/MANE consequences; dbSNP refsnp placements and gene annotation", "statement": "Forward-strand GRCh38 allele sets (alleles at least 0.1% common in gnomAD genomes), dbSNP reference alleles, positions and gene labels for the seven proposed markers. None is palindromic. No proposed effect allele is 90% or more common in any gnomAD group shown (rs12193446 G is the rare allele by design). Gene labels agree between dbSNP and VEP except rs634990 (no dbSNP gene; intergenic upstream of GJD2 per the studies) and rs5442 (GNB3 missense, CDCA3 3-prime UTR).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-044", "R-X-047", "R-X-050", "R-X-053", "R-X-056", "R-X-059", "R-X-062", "R-X-045", "R-X-048", "R-X-051", "R-X-054", "R-X-057", "R-X-060", "R-X-063"], "cross_source_retrieval_ids": ["R-X-046", "R-X-049", "R-X-052", "R-X-055", "R-X-058", "R-X-061", "R-X-064"], "markers": ["rs12193446", "rs7744813", "rs634990", "rs1550094", "rs7042950", "rs5442", "rs9493627"], "values": {"rs12193446": {"chr": "6", "pos_grch38": 129498893, "dbsnp_reference_allele": "A", "ensembl_alleles": "A/G", "forward_set_ge_0.1pct": ["A", "G"], "consequence": "intron_variant", "gnomadg_all": {"A": 0.9367, "G": 0.0633}, "gnomadg_nfe": {"A": 0.9067, "G": 0.0933}, "gnomadg_eas": {"A": 0.9996, "G": 0.0004}, "gnomadg_afr": {"G": 0.0149, "A": 0.9851}}, "rs7744813": {"chr": "6", "pos_grch38": 72933566, "dbsnp_reference_allele": "C", "ensembl_alleles": "C/A/G/T", "forward_set_ge_0.1pct": ["A", "C"], "consequence": "intron_variant", "gnomadg_all": {"C": 0.3438, "A": 0.6562}, "gnomadg_nfe": {"A": 0.5922, "C": 0.4078}, "gnomadg_eas": {"A": 0.7901, "C": 0.2099}, "gnomadg_afr": {"A": 0.7644, "C": 0.2356}}, "rs634990": {"chr": "15", "pos_grch38": 34713872, "dbsnp_reference_allele": "T", "ensembl_alleles": "T/C", "forward_set_ge_0.1pct": ["C", "T"], "consequence": "intron_variant", "gnomadg_all": {"T": 0.5192, "C": 0.4808}, "gnomadg_nfe": {"T": 0.5204, "C": 0.4796}, "gnomadg_eas": {"C": 0.4506, "T": 0.5494}, "gnomadg_afr": {"C": 0.5165, "T": 0.4835}}, "rs1550094": {"chr": "2", "pos_grch38": 232520686, "dbsnp_reference_allele": "G", "ensembl_alleles": "G/A/C/T", "forward_set_ge_0.1pct": ["A", "G"], "consequence": "missense_variant", "gnomadg_all": {"G": 0.3517, "A": 0.6483}, "gnomadg_nfe": {"G": 0.3057, "A": 0.6943}, "gnomadg_eas": {"A": 0.9005, "G": 0.0995}, "gnomadg_afr": {"A": 0.4842, "G": 0.5158}}, "rs7042950": {"chr": "9", "pos_grch38": 74534921, "dbsnp_reference_allele": "A", "ensembl_alleles": "A/C/G/T", "forward_set_ge_0.1pct": ["A", "G"], "consequence": "intron_variant", "gnomadg_all": {"A": 0.7264, "G": 0.2735}, "gnomadg_nfe": {"A": 0.7785, "G": 0.2216}, "gnomadg_eas": {"A": 0.2464, "G": 0.7556}, "gnomadg_afr": {"A": 0.6962, "G": 0.303}}, "rs5442": {"chr": "12", "pos_grch38": 6845700, "dbsnp_reference_allele": "G", "ensembl_alleles": "G/A", "forward_set_ge_0.1pct": ["A", "G"], "consequence": "missense_variant", "gnomadg_all": {"G": 0.9549, "A": 0.0451}, "gnomadg_nfe": {"G": 0.9343, "A": 0.0658}, "gnomadg_eas": {"A": 0.0002, "G": 0.9998}, "gnomadg_afr": {"A": 0.0116, "G": 0.9884}}, "rs9493627": {"chr": "6", "pos_grch38": 133468590, "dbsnp_reference_allele": "G", "ensembl_alleles": "G/A/C", "forward_set_ge_0.1pct": ["A", "G"], "consequence": "missense_variant", "gnomadg_all": {"G": 0.623, "A": 0.377}, "gnomadg_nfe": {"A": 0.3202, "G": 0.6798}, "gnomadg_eas": {"A": 0.3447, "G": 0.6553}, "gnomadg_afr": {"G": 0.4616, "A": 0.5384}}}}
{"id": "C-X-NEURO-MANIFEST-COVERAGE-2026-12-15", "source": "S-ILLUMINA-GSA-V3", "locator": "Name and alias scan of the four retained manifests (GSA-24 v1.0 C1, v2.0 A1, v3.0 A1, OmniExpress-24 v1.3 A1; GRCh37) for the seven PROMOTE rsIDs; derived scan output", "statement": "Measured manifest membership of the seven proposed markers by exact probe name. Vendor-chip presence is not measured and not proven; raw-export presence is not measured. rs12193446, rs7744813, rs1550094 and rs5442 are on GSA v1.0, v2.0 and v3.0 but not OmniExpress-24; rs634990, rs7042950 and rs9493627 are on all four. Probe alleles agree with the Ensembl forward sets and no probe is palindromic. Same method and manifests as C-PACKS-MANIFEST-MEMBERSHIP-2026-12-14.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R143", "R147", "R148", "R149"], "cross_source_retrieval_ids": ["R143", "R147", "R148", "R149"], "markers": ["rs12193446", "rs7744813", "rs634990", "rs1550094", "rs7042950", "rs5442", "rs9493627"], "values": {"derived_artifacts": {"derived/scan_all_names.json": {"stored_at": "research/artifacts/exp-neuro-2026-12-15/derived/scan_all_names.json", "sha256": "ef887c108e4805cbd4478416a27592c86918bf2aea6597643eeae6d542a8ed90", "bytes": 357979, "note": "Name/alias scan of 4,561 trait-lead rsIDs against the four retained Illumina manifests (probe SNP, forward alleles via RefStrand, GRCh37 position)"}}, "fields": {"array_family": "Illumina Infinium base product (no vendor)", "manifest_membership": "measured here, per revision", "vendor_presence": "not measured here", "raw_export_presence": "not measured here"}, "per_rsid": {"rs12193446": {"GSA-v1.0": {"name": "rs12193446", "probe": "[A/G]", "forward_alleles": ["A", "G"], "grch37": "6:129820038"}, "GSA-v2.0": {"name": "rs12193446", "probe": "[A/G]", "forward_alleles": ["A", "G"], "grch37": "6:129820038"}, "GSA-v3.0": {"name": "rs12193446", "probe": "[A/G]", "forward_alleles": ["A", "G"], "grch37": "6:129820038"}, "OmniExpress-24 v1.3": "absent"}, "rs7744813": {"GSA-v1.0": {"name": "rs7744813", "probe": "[A/C]", "forward_alleles": ["A", "C"], "grch37": "6:73643289"}, "GSA-v2.0": {"name": "rs7744813", "probe": "[A/C]", "forward_alleles": ["A", "C"], "grch37": "6:73643289"}, "GSA-v3.0": {"name": "rs7744813", "probe": "[A/C]", "forward_alleles": ["A", "C"], "grch37": "6:73643289"}, "OmniExpress-24 v1.3": "absent"}, "rs634990": {"GSA-v1.0": {"name": "rs634990", "probe": "[T/C]", "forward_alleles": ["C", "T"], "grch37": "15:35006073"}, "GSA-v2.0": {"name": "rs634990", "probe": "[T/C]", "forward_alleles": ["C", "T"], "grch37": "15:35006073"}, "GSA-v3.0": {"name": "rs634990", "probe": "[T/C]", "forward_alleles": ["C", "T"], "grch37": "15:35006073"}, "OmniExpress-24 v1.3": {"name": "rs634990", "probe": "[T/C]", "forward_alleles": ["C", "T"], "grch37": "15:35006073"}}, "rs1550094": {"GSA-v1.0": {"name": "rs1550094", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "2:233385396"}, "GSA-v2.0": {"name": "rs1550094", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "2:233385396"}, "GSA-v3.0": {"name": "rs1550094", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "2:233385396"}, "OmniExpress-24 v1.3": "absent"}, "rs7042950": {"GSA-v1.0": {"name": "rs7042950", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "9:77149837"}, "GSA-v2.0": {"name": "rs7042950", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "9:77149837"}, "GSA-v3.0": {"name": "rs7042950", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "9:77149837"}, "OmniExpress-24 v1.3": {"name": "rs7042950", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "9:77149837"}}, "rs5442": {"GSA-v1.0": {"name": "rs5442", "probe": "[A/G]", "forward_alleles": ["A", "G"], "grch37": "12:6954864"}, "GSA-v2.0": {"name": "rs5442", "probe": "[A/G]", "forward_alleles": ["A", "G"], "grch37": "12:6954864"}, "GSA-v3.0": {"name": "rs5442", "probe": "[A/G]", "forward_alleles": ["A", "G"], "grch37": "12:6954864"}, "OmniExpress-24 v1.3": "absent"}, "rs9493627": {"GSA-v1.0": {"name": "rs9493627", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "6:133789728"}, "GSA-v2.0": {"name": "rs9493627", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "6:133789728"}, "GSA-v3.0": {"name": "rs9493627", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "6:133789728"}, "OmniExpress-24 v1.3": {"name": "rs9493627", "probe": "[T/C]", "forward_alleles": ["A", "G"], "grch37": "6:133789728"}}}}}
{"id": "C-X-NEURO-CHRONO-RS10157197-2026-12-15", "source": "S-X-PMC-JONES2016", "locator": "Table 1 of PMC4975467 (UK Biobank discovery and 23andMe replication columns); Table 1 of PMC4786869 (Lane 2016); manifest name, alias and position scan", "statement": "rs10157197 (dbSNP gene C1orf54; study labels PRPF3/TARS2 and APH1A): G (60%) is the morningness allele; UKB discovery beta 0.025 P 1e-9 (Jones 2016) and 0.028 P 1.5e-9 (Lane 2016, A allele = evening); 23andMe replication beta 0.064 P 1e-8 same direction; combined P 6e-17. It is present on OmniExpress-24 v1.3 only and absent from GSA v1.0, v2.0 and v3.0 by name (also rs17586758, rs60244774) and GRCh37 position 1:150250636. It therefore fails the array gate.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-103", "R-X-102", "R-X-008", "R143", "R147", "R148", "R149"], "cross_source_retrieval_ids": ["R143", "R147", "R148", "R149"], "markers": ["rs10157197"], "values": {"derived_artifacts": {"derived/scan_pos.json": {"stored_at": "research/artifacts/exp-neuro-2026-12-15/derived/scan_pos.json", "sha256": "da61001c0ff3e44587c8661b1b8cf1881260bb4aab12dac39e727f717459914a", "bytes": 2872, "note": "Name, alias and GRCh37 position scan for rs10157197, rs1380703, rs12140153, rs9961653 (manifest_scan.py)"}}, "jones2016_table1": {"A1/A2": "G/A", "A1_freq": 0.6, "UKB_beta": 0.025, "UKB_P": "1e-9", "replication_beta": 0.064, "replication_P": "1e-8", "combined_P": "6e-17"}, "lane2016_table1": {"E/A": "A/G", "EAF": 0.4, "beta": 0.028, "P": "1.48e-9", "OR_extreme": 1.13, "OR_P": "1.27e-11"}, "arrays": {"GSA-v1.0": "absent", "GSA-v2.0": "absent", "GSA-v3.0": "absent", "OmniExpress-24 v1.3": "rs10157197 [A/G] 1:150250636"}}}
{"id": "C-X-NEURO-PSYCH-OVERLAP-2026-12-15", "source": "S-EUROPEPMC", "locator": "Abstracts of PMIDs 28115744, 33263727, 28991256, 30285260, 26198764, 27329760 in the Europe PMC core records", "statement": "Abstracts (Europe PMC core records) state that the non-PGC schizophrenia and bipolar studies cited for rs9834970 and rs2514218 are meta-analysed with PGC data: Ikeda 2018 (bipolar) meta-analyses Japanese samples with PGC-BD; Li 2021 (bipolar, Han Chinese) uses PGC2 BD summary statistics for a trans-ancestry meta-analysis; Li 2017 (schizophrenia) reports transancestry meta-analyses with PGC2; Ikeda 2019 (schizophrenia) meta-analyses with PGC European samples; Goes 2015 reports no genome-wide-significant locus in the Ashkenazi samples alone and genome-wide significance only after meta-analysis with PGC2. Hou 2016 (bipolar) does not state PGC overlap in its abstract and its rs9834970 record has the opposite sign to the other records, so it is not counted. Which individual Catalog records are population-only analyses could not be determined from abstracts, so no independent genome-wide-significant psychiatric record was established and every psychiatric candidate fails G1 (fail-closed).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-104", "R-X-105", "R-X-106", "R-X-107", "R-X-108", "R-X-109", "R-X-110", "R-X-111", "R-X-112"], "cross_source_retrieval_ids": [], "values": {"derived_artifacts": {"derived/pmid_meta.json": {"stored_at": "research/artifacts/exp-neuro-2026-12-15/derived/pmid_meta.json", "sha256": "2759611cb7940bbd7aca77efa4692cd5df030081571c3399e36f55f2b60f0dcc", "bytes": 323250, "note": "Europe PMC core records (title, year, authors, abstract) for 114 PMIDs"}}, "pmids": ["28115744", "33263727", "28991256", "30285260", "26198764", "27329760"]}}
{"id": "C-X-NEURO-SCREEN-2026-12-15", "source": "S-GWASCAT-V2", "locator": "47 trait harvests; scan_all_names.json; leads_pass.json; per-rsID records for 591 rsIDs", "statement": "Screening funnel: 11,519 association records parsed, 4,561 distinct genome-wide-significant lead rsIDs; by name or alias 3,633 are on no retained manifest, 441 on OmniExpress-24 only, 487 on at least one GSA revision (20 palindromic, 467 non-palindromic; 20 already in a pack, 447 new). 161 rsIDs have at least two genome-wide-significant PMIDs in one trait family. Seven pass every gate. Sleep-duration set (Gottlieb 2015, Dashti 2019): 86 genome-wide-significant rsIDs, 15 on any array, 3 on a GSA revision.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R143", "R147", "R148", "R149", "R-X-001", "R-X-002", "R-X-003", "R-X-004", "R-X-005", "R-X-006", "R-X-007", "R-X-008", "R-X-009", "R-X-010", "R-X-011", "R-X-012", "R-X-013", "R-X-014", "R-X-015", "R-X-016", "R-X-017", "R-X-018", "R-X-019", "R-X-020", "R-X-021", "R-X-022", "R-X-023", "R-X-024", "R-X-025", "R-X-026", "R-X-027", "R-X-028", "R-X-029", "R-X-030", "R-X-031", "R-X-032", "R-X-033", "R-X-034", "R-X-035", "R-X-036", "R-X-037", "R-X-038", "R-X-039", "R-X-040", "R-X-041", "R-X-042", "R-X-043"], "cross_source_retrieval_ids": ["R143", "R147", "R148", "R149"], "values": {"derived_artifacts": {"derived/scan_all_names.json": {"stored_at": "research/artifacts/exp-neuro-2026-12-15/derived/scan_all_names.json", "sha256": "ef887c108e4805cbd4478416a27592c86918bf2aea6597643eeae6d542a8ed90", "bytes": 357979, "note": "Name/alias scan of 4,561 trait-lead rsIDs against the four retained Illumina manifests (probe SNP, forward alleles via RefStrand, GRCh37 position)"}, "derived/leads_pass.json": {"stored_at": "research/artifacts/exp-neuro-2026-12-15/derived/leads_pass.json", "sha256": "83a2dde1aaddd7063a0d31701dcc4eca557f4398babbb07e35fb7ec9327c5eac", "bytes": 75016, "note": "467 leads on at least one GSA revision and non-palindromic by probe alleles"}, "derived/scan_sleepdur.json": {"stored_at": "research/artifacts/exp-neuro-2026-12-15/derived/scan_sleepdur.json", "sha256": "b495e60f900a0ecb3830f8966c63c1ce13b2462bb01fe2b289fdb75e31255001", "bytes": 4448, "note": "Same scan for 86 sleep-duration lead rsIDs (Gottlieb 2015, Dashti 2019)"}}, "leads": 4561, "no_manifest": 3633, "omni_only": 441, "gsa_any": 487, "gsa_palindromic": 20, "gsa_nonpalindromic": 467, "already_in_pack": 20, "new_survivors": 447, "ge2_pmids": 161, "promote": 7, "per_rsid_checks": 591}}
{"id": "C-X-NEURO-EXISTING-ROWS-2026-12-15", "source": "S-ILLUMINA-GSA-V3", "locator": "Existing neuropsych, sleep and pain_migraine_sensory SNP rows against C-PACKS-MANIFEST-MEMBERSHIP-2026-12-14 (derived/existing_cov.json) and per-rsID Catalog V2 records", "statement": "Gate audit of the 69 existing SNP rows in the three packs: array membership, palindromic status, allele-set presence and, where checked, Catalog V2 record counts and independent-cohort support. Per-row results are in section (e) of the dossier. No marker list is attached on purpose: the eligibility audit joins claims to packs by rsID.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-018", "R-X-019", "R-X-020", "R-X-021", "R-X-022", "R-X-023", "R-X-024", "R-X-025", "R-X-026", "R-X-027", "R-X-028", "R-X-029", "R-X-030", "R-X-031", "R-X-032", "R-X-033", "R-X-034", "R-X-035", "R-X-036", "R-X-037", "R-X-038", "R-X-039", "R-X-040", "R-X-041", "R-X-042", "R-X-043", "R143", "R147", "R148", "R149"], "cross_source_retrieval_ids": ["R143", "R147", "R148", "R149"], "values": {"derived_artifacts": {"derived/existing_cov.json": {"stored_at": "research/artifacts/exp-neuro-2026-12-15/derived/existing_cov.json", "sha256": "e8a0ed410a64395da569ff85010a87c77f2d10b436019acda468b4ca948268d8", "bytes": 6786, "note": "Existing neuropsych, sleep and pain_migraine_sensory SNP rows: manifest membership code, palindromic flag, allele-set presence"}}, "rows_audited": 69}}
```

### 4.4 History

```jsonl
{"id": "H-X-001", "claim": "C-X-NEURO-MYOPIA-DIRECTION-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
{"id": "H-X-002", "claim": "C-X-NEURO-HEARING-RS9493627-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
{"id": "H-X-003", "claim": "C-X-NEURO-ALLELESETS-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
{"id": "H-X-004", "claim": "C-X-NEURO-MANIFEST-COVERAGE-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
{"id": "H-X-005", "claim": "C-X-NEURO-CHRONO-RS10157197-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
{"id": "H-X-006", "claim": "C-X-NEURO-PSYCH-OVERLAP-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
{"id": "H-X-007", "claim": "C-X-NEURO-SCREEN-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
{"id": "H-X-008", "claim": "C-X-NEURO-EXISTING-ROWS-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry from docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md; locators and numbers re-read against the stored artifacts before entry."}
```

## 5. (d) Files an integrator must touch

Only if the PROMOTE rows are accepted. Do these in one change; everything is mirrored or count-checked.

| # | File | Change |
|---|---|---|
| 1 | `src/lib/marker-packs/pain_migraine_sensory.json` | Append the seven rows from section 3 (after `rs10246939`). |
| 2 | `src-tauri/App/Data/marker-packs/pain_migraine_sensory.json` | Byte-identical mirror of #1. |
| 3 | `src/lib/marker-packs/discovery_catalog.json` (+ `src-tauri/App/Data/marker-packs/` mirror) | Append the seven discovery rows (section 3.2). |
| 4 | `src/lib/marker-packs/layperson_translations.json` (+ mirror) | Append the seven entries (section 3.1); keep the file's key order. |
| 5 | `src/lib/marker-packs/runtime_validation_summary.json` (+ mirror) | `pack_counts.pain_migraine_sensory` 31 -> 38 and `discovery_records` 947 -> 954 (adjust if rows are dropped or demotions in (e) are applied; `audit:resources` enforces both). |
| 6 | `src/lib/marker-packs/manifest.json` (+ mirror) | Update the `pain_migraine_sensory` description to mention vision (refractive error) and hearing; check any per-pack marker-count field there. |
| 7 | `src/lib/marker-packs/research_taxonomy.json` (+ mirror) | Add query hints for refractive error / myopia / hearing to the `pain_migraine_sensory` entries (around lines 517 and 1067); confirm the taxonomy audit still passes. |
| 8 | `src/lib/marker-packs/phenotype_prompts.json`, `activity_guardrails.json`, `actionability_guidance.json` | Review the `pain_migraine_sensory` entries so vision/hearing wording is not contradicted by pack-level text; no row-level edits are required. |
| 9 | `src/lib/constants/traitCategories.test.ts`, `src/lib/markerPackAlleles.test.ts` (and any test that asserts pack or discovery counts) | Update counts or add the seven rsIDs to allele-set expectations where the tests enumerate rows. Do not weaken tests. |
| 10 | `research/evidence/sources.jsonl`, `retrievals.jsonl`, `claims.jsonl`, `history.jsonl` | Add the rows from section 4 with real IDs. Add `S-X-NCBI-EUTILS` and the three paper sources. Run `python3 scripts/research_evidence.py check`. |
| 11 | `docs/superpowers/specs/` | This dossier is the evidence note; cite it in the history note. |
| 12 | `ARCHITECTURE.md` | Regenerate with `python3 scripts/generate_architecture.py` only if files were added or renamed (none are, so likely unchanged). |
| 13 | `README.md`, `TASKS.md`, `MEMORY.md` (local) | Mention new refractive-error and hearing markers in the pack summary; record the demotion proposals and open decisions in `TASKS.md`; add a handoff in local `MEMORY.md`. |

Required verification after integrating (all in `package.json` or `scripts/`): `pnpm run validate:packs`, `audit:resources`, `audit:pack-sources`, `audit:directional-copy`, `audit:content`, `audit:markers`, `audit:marker-inventory`, `audit:direction-coverage`, `audit:eligibility`, `packs:bundle`, `packs:shipped-hashes`, `pnpm test` (vitest, incl. `markerPackAlleles.test.ts`), `python3 scripts/backfill_allele_sets.py audit`, `python3 scripts/research_evidence.py check`. Stop `tauri:dev` before test or build. I ran the validator, `audit:resources`, `audit:directional-copy`, `audit:content`, `audit:markers`, `audit:marker-inventory`, `audit:direction-coverage`, `audit:eligibility`, `audit:pack-sources` and `markerPackAlleles.test.ts` against a scratch copy (outside the repo) with the section 3 rows, translations, discovery rows and count bumps applied: all passed. The other commands, `pnpm test` in full, bundle and hash steps and `research_evidence.py check` were not run.

## 6. (e) Existing-row gate failures in neuropsych, sleep and pain_migraine_sensory

Method: all 69 existing SNP rows (rows, not unique rsIDs: a few rsIDs sit in two packs) were queried per rsID in Catalog V2; array membership comes from `research/artifacts/derived-array-manifest-coverage-2026-12-14/pack_rsid_manifest_membership.tsv` (same four manifests) and the 2026-12-15 re-scan in `derived/existing_cov.json`. "GWS PMIDs" counts distinct PubMed IDs with a genome-wide-significant record in any trait family. Coverage code is GSA v1.0 / v2.0 / v3.0 / OmniExpress-24 (`Y` present, `-` absent). Proposals only; nothing was changed.

### 6.1 Hard gate failures (29 rows): propose demote to research-only or remove

| Pack | rsID | Gene | Tier | Array | Gate failed and evidence | Proposed action |
|---|---|---|---|---|---|---|
| neuropsych | rs1800544 | ADRA2A | D | ---- | G3: on no manifest; G2: palindromic (C/G) with only a gene-strand nomenclature basis; no GWAS record | Remove from analysis path or keep research-only without an allele set |
| neuropsych | rs4916723 | MIR9-2HG | B | ---Y | G3: OmniExpress only. G1: ADHD records overlap iPSYCH/PGC (11 GWS PMIDs mostly depression, neuroticism, ADHD) | Demote to research-only |
| neuropsych | rs12967855 | CELF4 | B | ---- | G3: on no manifest (10 GWS PMIDs, depression) | Demote to research-only |
| neuropsych | rs3793577 | ELAVL2 | B | ---Y | G3: OmniExpress only (8 GWS PMIDs) | Demote to research-only |
| neuropsych | rs4772087 | STK24 | B | ---Y | G3: OmniExpress only (4 GWS PMIDs) | Demote to research-only |
| neuropsych | rs2488401 | DENND1B | C | ---Y | G3: OmniExpress only (4 GWS PMIDs, neuroticism) | Demote to research-only |
| neuropsych | rs704061 | DUSP6 | C | YYYY | G1: one ADHD GWS record plus one educational-attainment record; tier C label should be `unknown` strength | Demote to research-only or `no_claim` |
| sleep | rs516134 | RGS16 | B | ---- | G3: absent from all four manifests by name and by position. G1 is probably met on paper (Jones 2016 Table 1: UKB P 9e-13 and an independent 23andMe replication P 2e-17, combined 7e-28; Catalog V2 holds one GWS PMID for this rsID) | Demote to research-only on G3; keep the evidence for re-promotion if an array carries it |
| sleep | rs55694368 | PER2 | C | ---- | G3: on no manifest; no allele set and no orientation evidence; one record | Remove |
| sleep | rs11046205 | ABCC9 | B | -YY- | G1: no Catalog V2 record; non-replicated (P3 round 2); no allele set | Remove or research-only |
| sleep | rs113851554 | MEIS1 | B | ---- | G3: absent from all four manifests by name and by position (16 GWS PMIDs, so strong biology, but not measured on the retained arrays) | Demote to research-only |
| sleep | rs5770917 | CPT1B / CHKB | B | ---Y | G3: OmniExpress only; no GWS record | Remove or research-only |
| sleep | rs3784709 | MAP2K5 / SKOR1 | B | ---Y | G3: OmniExpress only; no Catalog V2 record | Remove or research-only |
| sleep | rs3756059 | SNCA | B | ---- | G3: on no manifest; G1: one study (Krohn 2022) | Demote to research-only |
| sleep | rs12752133 | GBA | B | ---- | G3: on no manifest; G1: one study (Krohn 2022) | Demote to research-only |
| sleep | rs2229918 | ERCC1 / CD3E | C | ---- | G3: on no manifest; no allele set; no Catalog record | Remove |
| sleep | rs9296249 | BTBD9 | C | YYY- | G1: one GWS record (RLS, Winkelmann-type) | Demote to research-only |
| sleep | rs1823125 | PAX8 | B | YYY- | G1: only the Gottlieb 2015 record carries this rsID; Jones 2016 and Dashti 2019 report different lead SNPs at the locus | Demote to research-only |
| sleep | rs4626664 | PTPRD | C | YYYY | Missing allele set and orientation evidence; 5 records, 2 GWS PMIDs, candidate-gene tier | Add allele set or demote |
| sleep | rs6265 | BDNF | C | YYYY | Missing allele set; candidate-gene tier (the neuropsych copy has a set) | Add allele set or demote to `no_claim` |
| pain_migraine_sensory | rs13208321 | FHL5 | B | ---- | G3: on no manifest; no Catalog record | Remove or research-only |
| pain_migraine_sensory | rs222747 | TRPV1 | C | ---- | G3: on no manifest; G2: palindromic | Remove |
| pain_migraine_sensory | rs6746030 | SCN9A | B | YYY- | No Catalog V2 record; tier B unsupported | Re-tier to C or research-only |
| pain_migraine_sensory | rs6790925 | TGFBR2 | B | YYY- | G1: single Anttila 2013 (IHGC) | Demote to research-only |
| pain_migraine_sensory | rs4379368 | C7orf10 | B | YYY- | G1: single Anttila 2013 (IHGC) | Demote to research-only |
| pain_migraine_sensory | rs2651899 | PRDM16 | B | YYYY | G1: WGHS is a subset of IHGC, not independent | Demote to research-only |
| pain_migraine_sensory | rs1726866 | TAS2R38 | B | YYYY | G1: single small study (Coltell 2019); no PROP/PTC GWS support elsewhere | Demote to research-only |
| pain_migraine_sensory | rs10246939 | TAS2R38 | B | YYYY | No PROP/PTC record in V2 | Demote to research-only |
| pain_migraine_sensory | rs713598 | TAS2R38 | B | YYY- | G2: palindromic C/G with only an allele-frequency strand basis; V2 direction unverifiable (3 GWS PMIDs, none PROP/PTC) | Demote to research-only |

Note on `rs113851554` and `rs516134`: both loci are real, replicated GWAS signals; they fail only because none of the four retained base-array manifests carries the site (absent by name and by GRCh37 position in the 2026-12-14 measurement). A vendor chip with custom content might still carry them (not measured), so demote rather than delete.

### 6.2 Review (independence indeterminate)

| Pack | rsID | Gene | Array | Issue |
|---|---|---|---|---|
| neuropsych | rs1568452 | VRK2 | YYYY | Two depression GWS PMIDs; cohort overlap not resolved (UKB/23andMe pooling likely) |
| sleep | rs2300478 | MEIS1 | YYYY | RLS: Winkelmann 2007 and 2011 overlap; Tilch 2022 only partly independent |

### 6.3 Pass or lower concern

| Pack | rsID | Note |
|---|---|---|
| pain_migraine_sensory | rs10166942 (TRPM8) | WGHS, GERA+UKB and IHGC-Hautakangas records; separate pools; pass |
| pain_migraine_sensory | rs11172113 (LRP1), rs9349379 (PHACTR1) | 8 migraine PMIDs each, include MVP; pass |
| sleep | rs3923809 (BTBD9) | Stefansson 2007 vs Tilch 2022: separate pools; pass |
| neuropsych | rs11940694 (KLB) | 21 GWS PMIDs; pass; the evidence family is alcohol / coffee, check the stated phenotype |
| sleep | rs76763715 (GBA, N370S) | Clinical-grade variant, late-onset PD; needs the disclosure design (decision 2) rather than a gate change |

### 6.4 Other flags (no hard gate failure, but worth a review)

- **Behavioural trait typed as risk**: neuropsych `rs16969968` (CHRNA5) is `risk` for a smoking-behaviour trait; consider `context_dependent`/`research_context` per the psychiatric/behavioural rule.
- **Indirect or palindromic**: sleep `rs8050136` and `rs9939609` (FTO) carry adiposity signals, not sleep; `rs9939609` is palindromic (A/T) with only a reported-allele-frequency basis (G2 is met only because an explicit basis exists; the sleep link is indirect). pain `rs4818` (COMT, C/G palindromic, gene-strand basis) and `rs6295` (HTR1A, C/G palindromic) are candidate-gene rows.
- **Candidate-gene rows (tiers C and D) with no GWAS gate claim**: neuropsych `rs4680` (COMT; 12 GWS PMIDs but none for mood), `rs1800497` (ANKK1), `rs6277` (DRD2), `rs1360780`, `rs324420` (FAAH), `rs5751876` (ADORA2A), `rs1799971` (OPRM1), `rs1611115` (DBH); sleep `rs762551` (CYP1A2), `rs1800629` (TNF), `rs73598374` (ADA); pain `rs4633`, `rs6269` (COMT), `rs806368` (CNR1), `rs8065080` (TRPV1), `rs41268673` (SCN10A), `rs2952768` (CREB1), `rs1801133` (MTHFR; 27 GWS PMIDs but for homocysteine and unrelated traits, none for pain), `rs6311`, `rs5443` (GNB3 rs5443; no V2 record; do not confuse with rs5442 proposed above). These are labelled C/D and `context_dependent`; none claims two independent studies. Recommend a review pass to set `no_claim` / research-only where the row text implies more than the evidence supports. Rows with no V2 record at all: rs1360780, rs1800497, rs5751876, rs1800544, rs73598374, rs806368, rs6269, rs4818, rs222747, rs8065080, rs6746030, rs41268673, rs6311, rs6295, rs5443, rs11046205, rs2229918, rs3784709, rs13208321.

## 7. Blocked sources, decisions needed and follow-up

### 7.1 Blocked or unresolved sources

| Source | What happened | Status |
|---|---|---|
| Europe PMC `fullTextXML` and search | HTTP 503 on 3 full-text requests and 2 follow-up probes at about 02:00 MST, 2026-12-15, after earlier batches succeeded | Transient, no retries after the first failures, switched to NCBI PMC efetch (allowed). Unresolved: no Europe PMC full text stored. |
| Jones 2019 (PMID 30696823) supplementary workbook | Not requested: a file download needs your approval | Open (decision 1) |
| GWAS Catalog V2 | `size=1000` returned 400 and `size=500` timed out; used `size=100` | Resolved by smaller pages |
| CAPTCHA, login, paywall, 429, block | None encountered on any source | - |

### 7.2 Decisions needed from you

1. **Download the Jones 2019 supplementary data** (chronotype per-cohort UKB / 23andMe effects) to try to settle rs11545787 (RASD1), rs12140153 (PATJ) and similar loci? It is a spreadsheet from a publisher site (Nature Communications supplementary); size not checked. Without it no chronotype row can pass G1.
2. **Late-onset neurodegeneration design.** PD (SNCA, TMEM175, LRRK2) and AD loci have independent evidence, but `AGENTS.md` requires an explicit disclosure design before any such marker. Do you want that design (opt-in reveal, no APOE-style default exposure) before more rows are added? The existing sleep GBA/SNCA rows already sit near this line.
3. **Cognition and educational attainment.** Recommend a standing policy hold (socioeconomic confounding, misuse risk) even if a future independent record is found. Confirm.
4. **Eye disease domain (AMD, glaucoma/IOP).** ARMS2 rs10490924 and several glaucoma loci pass independence and are on GSA, but no pack covers ophthalmic disease and they are late-onset. Create a `vision_eye` pack, route them to `pain_migraine_sensory`, or exclude?
5. **Pack description and name.** `pain_migraine_sensory` would hold myopia and hearing rows. Accept the wider description, or open a separate `sensory_vision_hearing` pack (more integration work, cleaner UI)?
6. **Three marginal myopia loci** (rs4793501, rs17400325, rs10089517) pass the gates but have effects of about 0.1 diopter or less. Add or skip?
7. **Psychiatric loci.** All fail independence because every genome-wide-significant record shares PGC, UKB or 23andMe data. Agree to keep them out until a truly independent record exists, or relax independence for PGC-based studies as a documented exception? (Relaxing is not recommended.)
8. **Existing-row demotions.** Approve the 29 hard-failure proposals in section 6.1? Several (rs113851554 MEIS1, rs516134 RGS16) are strong replicated signals that fail only the array-membership measurement (absent by name and position on all four retained manifests); demote rather than delete.
9. **rs13107325 (SLC39A8)** already exists in `kidney_fluid_electrolytes.json`; it is not proposed here.

## 8. Limitations and what was not executed

- Everything here is documentation of research; no repo file was changed. The section 3 rows were run through the validator, the listed audits and `markerPackAlleles.test.ts` in a scratch copy of the pack files (see section 5), not in the repo, so the integrator must re-run the full verification list after applying them. The draft registry rows were checked for field shape against the existing registry files but not run through `research_evidence.py check` (placeholder IDs).
- Direction and effect sizes come from Catalog V2 records. The Catalog can contain mis-signed or allele-coding errors (see rs634990 Solouki 2010 and rs9834970 Hou 2016); each PROMOTE marker is concordant in at least three separate cohort groups, which limits this risk but does not remove it.
- The cohort-independence call for each myopia study relies on the Catalog `cohort` field and paper abstracts. Where the Catalog lists no cohort (Han 2020 and others), UK Biobank was assumed from the abstract and Europe PMC record; Verma 2024 (MVP) is a US veteran cohort, mostly male.
- Name-only manifest scans can miss position-only probes (conservative). The four retained manifests are Illumina base products, not vendor chips; consumer-array membership is not proven.
- No clinical claim, medication advice, diagnosis or polygenic score is made or implied. The myopia rows are small-effect population associations; the EYA4 row is an odds ratio of about 1.04-1.05 and is the weakest PROMOTE.
- No private DNA fixture was opened and no genotype value appears in this document.
