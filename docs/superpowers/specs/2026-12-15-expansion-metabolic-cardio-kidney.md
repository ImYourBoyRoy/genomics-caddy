# Marker-pack expansion dossier: metabolic, cardiovascular, kidney and electrolytes (2026-12-15)

Status: COMPLETE (research dossier; nothing was applied). Domain: packs `metabolic`, `cardiovascular`, `kidney_fluid_electrolytes`.
This is a proposal for an integrator. No pack, test, script, registry file, translation file, `TASKS.md`, `AGENTS.md`, `README.md`
or `ARCHITECTURE.md` was changed by this pass; the only writes are this file, git-ignored artifacts under
`research/artifacts/exp-metabolic-2026-12-15/`, and scratch files outside the repository.

## 0. Result in one screen

- 2370 candidates received a verdict: **33 PROMOTE, 68 RESEARCH-ONLY, 2269 REJECT** (of the REJECTs, 73 are already in a pack).
  They are 389 hand-named candidates (recalled lead SNPs per locus) plus 2,097 further rsIDs found by a funnel over the whole
  GWAS Catalog release; the two sets overlap.
- The 33 PROMOTE rows: 15 for `metabolic` (4 glycaemic or HbA1c loci, 2 type 2 diabetes loci, 9 body-mass-index loci),
  15 for `cardiovascular` (7 lipid, 5 blood pressure, 1 coronary artery disease, 1 atrial fibrillation, 1 venous thromboembolism) and
  3 for `kidney_fluid_electrolytes` (2 urate, 1 eGFR). Seven more strong loci are held back as RESEARCH-ONLY (section 4.1): six carry one discordant Catalog record
  (rs560887, rs10938397, rs1359790, rs6813195, rs35444, rs17050272) and rs9982601 rests on a small partner study. Every row is a single non-palindromic SNP with a small per-allele effect, tier label `B_replicated_common_marker`,
  `effect_direction` `trait` for continuous measures and `risk` for disease outcomes, `clinical_confirmation_required: false`, no
  `effect_magnitude` (nothing here approaches OR 2), and a `none_established` actionability note on the 5 disease rows.
- Independence pairs: AFR+EUR: 4, EAS+EUR: 27, EAS+SAS: 1, HIS+EUR: 1. In most rows the pair is an East Asian single-ancestry study plus a European study; the rest are
  African, Hispanic/Latino or South Asian single-ancestry studies paired with a European or other study.
- **Two limits matter before anything is merged** (details in section 1.2 and 12): (1) the GWAS Catalog V2 API answered HTTP 429 on the
  first studies-metadata request, so the V2 cohort tags and a V2 re-read of each direction were **not** done; directions come from the
  official Catalog release file of 2026-12-08 (same records) and independence was judged from ancestry, paper and consortium
  rather than from V2 `cohort` tags. (2) Array membership comes from the four retained manifests and is not proof that a given
  vendor chip carries the marker.
- Checks run against a throw-away copy of the repository with the rows applied (section 11): `validate:packs`, `audit:resources`,
  `audit:directional-copy`, `audit:markers`, `audit:direction-coverage`, `audit:content-quality`, `audit:pack-sources` (offline),
  `research_evidence.py check`, the allele-set `classify` logic of `scripts/backfill_allele_sets.py`, and `markerPackAlleles.test.ts` all pass.
  `audit:pack-sources --live`, the Rust tests and the full vitest/`pnpm run check` suite were not run.

## 1. Method, sources and limits

### 1.1 What was read

| Source | Use |
|---|---|
| GWAS Catalog `gwas-catalog-associations_ontology-annotated-full.zip`, release 2026-12-08 (73,553,699 bytes, sha256 `9b05ae5a...bc4ba`, 1,213,683 rows) | discovery and, because V2 was blocked, the direction/size/N/P of every cited record. Read from the hormone agent's artifact directory, not copied. |
| Ensembl REST (GRCh38 and GRCh37 servers) | site, strand, alleles, gnomAD genome frequencies, consequence |
| NCBI dbSNP Variation API (`refsnp`) | GRCh38.p14 forward-allele cross-check for the 33 PROMOTE rsIDs |
| NCBI E-utilities esummary (PubMed) | titles for the cited PMIDs |
| Illumina manifests retained under `research/artifacts/illumina-*` (GSA 24 v1.0 C1, v2.0 A1, v3.0 A1; OmniExpress-24 v1.3 A1; GRCh37) | gate 3 |
| `src/lib/marker-packs/*.json` (read only) | existing rsIDs and field conventions |

Honest user agent `GenomicsCaddyResearch/1.0 (local personal research; low-volume, rate-limited)`, at least 0.7 s between requests. No raw DNA
file was opened. Every response is cached with its SHA-256 in `research/artifacts/exp-metabolic-2026-12-15/` (`receipts.jsonl`, `cache/`).

### 1.2 Blocked or unresolved sources

- **GWAS Catalog REST V2, rate limit.** `GET /gwas/rest/api/v2/studies/GCST001400` returned HTTP 429 on 2026-12-15 02:03 (logged in
  `research/artifacts/exp-metabolic-2026-12-15/blocked.jsonl`). It followed 441 recorded V2 requests earlier in the session (per-rsID, per-trait and study-metadata pulls at about 0.8 s spacing; the cache holds them). Per the stop rule it was **not retried and V2 was not used again**. Consequences:
  the V2 `cohort` field and a V2 re-read of direction were not obtained for any finalist. Direction in this dossier is computed from
  the same Catalog records as published in the 2026-12-08 release file. The first integrator step is to re-read the 33 pairs (66
  accession lookups) through V2 `associations?rs_id=` at a slow rate once the limit has cleared; any pair whose V2 direction or
  cohort tag disagrees must be demoted.
- No other block (403, CAPTCHA, login, paywall, challenge) was met. Ensembl batch calls were slow (30 to 120 s) but never refused.
- Paper full texts were **not** read. Every `effect_evidence` record is therefore `verification_status: unverified`, which the
  validator and engine allow; nothing claims `primary_source_checked`.

### 1.3 Funnel

| Stage | Count |
|---|---|
| Rows in the Catalog release file | 1,213,683 |
| Single-rsID rows with P <= 5E-8 for the domain traits (lipids, glucose, HbA1c, insulin, T2D, BMI/obesity/WHR, BP, CAD, MI, AF, VTE, stroke, urate/gout, eGFR/CKD, Mg/Na/K/Ca, liver enzymes), pleiotropy/MTAG/ratio/interaction rows removed | 120,638 |
| Distinct rsIDs | 5,417 |
| rsIDs with at least 2 concordant publications in one trait group | 4,744 |
| After the volume cut (3+ concordant papers, or 2+ for low-volume traits AF, VTE, gout, CAD, eGFR, HTN, Mg, Na, K, Ca, stroke, Lp(a), insulin, apoB, obesity, pulse pressure) | 2,162 (65 already in a pack) |
| Hand-named candidates recalled from the literature (not all verified by the funnel) | 389 (15 already in a pack) |
| Union given a verdict | 2370 |
| Not found in Ensembl GRCh38 / not a simple SNV | 7 / 2 |
| SNVs on at least one GSA revision (gate 3) examined for gate 1 (palindromic sites are removed at verdict time) | 848 |
| Concordant in at least two independent ancestry groups (gate 1), no discordant record, and not redundant with a pack locus | 89 sites carried to selection (seven further loci were examined by hand and held back, section 4.1) |
| Selected as locus lead and written up as a row | 33 |

## 2. How each gate was applied

1. **Two concordant independent studies.** A record counts only if it is a single-ancestry study (initial-sample text names exactly one
   ancestry group) with a genome-wide significant (P <= 5E-8) effect and a readable direction. **A pair needs two different ancestry groups
   and two different papers, all records of each ancestry concordant, and no discordant record anywhere for the trait.** All European
   records count as one family (UK Biobank, MVP, GLGC, FinnGen, GIANT overlap too much to separate without V2 cohort tags); an
   East Asian record cannot share participants with a European one. Multi-ancestry and mixed-cohort studies never serve as the
   independent partner, and a partner study with fewer than 5,000 participants is treated as a small-sample finding and not used. Where both partners were non-European from the same consortium paper (e.g. two Verma 2024 ancestry strata)
   the pair was rejected. European-only replication (including the many UKB/MVP/GLGC rediscoveries) is therefore **not** accepted,
   which is why many classic loci are REJECT at gate 1 although they are real. Direction is the sign of the beta or OR of the record
   allele; the Catalog "risk allele" field is never used. Alleles are mapped onto the dbSNP forward set (complement flipped only where
   unambiguous). For every PROMOTE row both pair members independently give the same raising allele (asserted in the generator).
2. **Non-palindromic.** Palindromic sites (A/T or C/G only, no third common allele) are rejected outright (no explicit forward-strand
   evidence plus frequency far from 50% was pursued). 14 palindromic candidates were found and rejected.
3. **Array coverage.** Probe by exact name, or name variant, or GRCh37 position plus alleles, on GSA v1, v2, v3 and OmniExpress-24.
   A marker on no GSA revision fails (1,440 REJECTs). This is manifest membership, **not** proof that any vendor chip
   (23andMe, AncestryDNA, MyHeritage and others) includes the marker.
4. **Effect-allele direction.** Recorded in `orientation_source` as the sign of the record beta/OR, with both GCST accessions.
5. **Forward-strand GRCh38 allele set.** From Ensembl (GRCh38, plus strand, gnomAD genomes frequency >= 0.001) and cross-checked against
   dbSNP GRCh38.p14: the sets are identical for all 33, and the repository's `classify()` returns `verified` for every proposed
   effect allele. The effect allele is below 90% common at all 33 sites (highest rs1552224 A 0.883 and rs13021737 G 0.852).
   These two sit close to that guard, so the effect-allele frequencies were compared between gnomAD genomes (via Ensembl) and dbSNP and agree.
6. **Phenotype and population applicability.** Stated per row in the table and in the pack `interpretation` (ancestries of the pair).
   Every PROMOTE row is a population-level association for the named trait; none is a diagnosis or treatment claim.

Single SNPs are not summed into scores and are not Tier 4 (`prs_registry.json` / `models.jsonl` untouched). Severity is effect size,
not tier; all effects here are small. Rows use existing tier label `B_replicated_common_marker`.

## 3. Candidate table (a): the 33 PROMOTE rows

Columns: rsID | gene or Catalog locus label | trait | proposed pack | effect allele (direction) | study 1 | study 2 | independence assessment |
palindromic? | arrays (membership by probe name, vendor chips not proven) | allele set, build, strand, effect-allele frequency | gates 1-6 | verdict.
"Million Veteran Program", "GIANT", etc. are cohort hints from author/paper knowledge, **not** V2 cohort tags.
Beta units are as recorded by the Catalog ("unit" is usually a standard-deviation unit of a normalised trait; kg/m2, mmHg, mg/dL as stated).

| rsID | gene | trait | pack | effect allele | study 1 | study 2 | independence | palindromic? | arrays | alleles / build / strand / frequency | gates | verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| rs29941 | KCTD15 - SUNO1 | body mass index | metabolic | G (raises) | Huang 2022 (PMID 36581621; GCST90255621; Million Veteran Program (VA); European; N 1,122,049; allele G 0.0135 beta up; P 2e-21) | Akiyama 2017 (PMID 28892062; GCST004904; BioBank Japan; East Asian; N 158,284; allele G 0.017 beta up; P 2e-10) | East Asian (BioBank Japan) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | A/G/T; GRCh38 19:33818627; plus strand; effect-allele gnomAD freq 0.696; NFE 0.68; EAS 0.24; AFR 0.82; SAS 0.61 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs676210 | APOB | HDL cholesterol and triglycerides | cardiovascular | A (raises) | Graham 2021 (PMID 34887591; GCST90239652; Global Lipids Genetics Consortium (multi-ancestry release); European; N 1,320,016; allele A 0.0604574 beta up; P 5e-168) | Verma 2024 (PMID 39024449; GCST90475351; Million Veteran Program (VA); African/African American; N 113,085; allele G 0.05894 beta down; P 5e-22) | African/African American (Million Veteran Program (VA)) vs European (Global Lipids Genetics Consortium (multi-ancestry release)): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | G/A/T; GRCh38 2:21008652; plus strand; effect-allele gnomAD freq 0.230; NFE 0.22; EAS 0.73; AFR 0.15; SAS 0.53 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs880315 | CASZ1 | diastolic blood pressure | cardiovascular | C (raises) | Verma 2024 (PMID 39024449; GCST90475255; Million Veteran Program (VA); European; N 425,743; allele T 0.03522 beta down; P 4e-43) | Pozarickij 2024 (PMID 39048560; GCST90335164; China Kadoorie Biobank; East Asian; N 100,453; allele C 0.5285 beta up; P 2e-21) | East Asian (China Kadoorie Biobank) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | T/C/G; GRCh38 1:10736809; plus strand; effect-allele gnomAD freq 0.330; NFE 0.35; EAS 0.62; AFR 0.19; SAS 0.40 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs883079 | TBX5 | atrial fibrillation | cardiovascular | T (risk) | Nielsen 2018 (PMID 30061737; GCST006414; HUNT, UK Biobank, DiscovEHR and others; European; N 60,620 cases / 970,216 controls; allele T 1.1 OR; P 3e-40) | Low 2017 (PMID 28416822; GCST004373; BioBank Japan; East Asian; N 8,180 cases / 28,612 controls; allele T 1.184 OR; P 5e-15) | East Asian (BioBank Japan) vs European (HUNT, UK Biobank, DiscovEHR and others): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | C/G/T; GRCh38 12:114355435; plus strand; effect-allele gnomAD freq 0.666; NFE 0.73; EAS 0.42; AFR 0.67; SAS 0.52 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs1046896 | FN3KRP | HbA1c (a blood glucose measure) | metabolic | T (raises) | Wheeler 2017 (PMID 28898252; GCST007954; MAGIC; European; N 88,355; allele T 0.028 beta up; P 4e-64) | Hachiya 2017 (PMID 29170429; GCST005145; Japanese cohorts (Nagahama, JPHC and others); East Asian; N 7,704; allele T 0.0399 beta up; P 2e-16) | East Asian (Japanese cohorts (Nagahama, JPHC and others)) vs European (MAGIC): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | C/T; GRCh38 17:82727657; plus strand; effect-allele gnomAD freq 0.308; NFE 0.32; EAS 0.50; AFR 0.24; SAS 0.39 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs1173771 | NPR3 - LINC02120 | systolic blood pressure | cardiovascular | G (raises) | Ehret 2011 (PMID 21909115; GCST001227; International Consortium for Blood Pressure; European; N 69,395; allele G 0.504 beta up; P 2e-16) | Takeuchi 2018 (PMID 30487518; GCST007703; BioBank Japan and Japanese cohorts; East Asian; N 130,777; allele A 0.4162 beta down; P 4e-08) | East Asian (BioBank Japan and Japanese cohorts) vs European (International Consortium for Blood Pressure): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | A/G; GRCh38 5:32814922; plus strand; effect-allele gnomAD freq 0.648; NFE 0.60; EAS 0.65; AFR 0.77; SAS 0.60 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs1327235 | LINC02871 | diastolic blood pressure | cardiovascular | G (raises) | Ehret 2016 (PMID 27618452; GCST006258; International Consortium for Blood Pressure; European; N 201,529; allele A 0.308 beta down; P 2e-17) | Takeuchi 2018 (PMID 30487518; GCST007704; BioBank Japan and Japanese cohorts; East Asian; N 130,777; allele A 0.2736 beta down; P 1e-08) | East Asian (BioBank Japan and Japanese cohorts) vs European (International Consortium for Blood Pressure): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | A/G; GRCh38 20:10988382; plus strand; effect-allele gnomAD freq 0.461; NFE 0.47; EAS 0.55; AFR 0.51; SAS 0.48 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs1471633 | PDZK1 | serum urate | kidney_fluid_electrolytes | T (raises) | Gill 2020 (PMID 33356394; GCST011119; UK Biobank; European; N 454,183; allele T 0.0413 beta up; P 7e-114) | Nakatochi 2019 (PMID 30993211; GCST007725; Japanese cohorts; East Asian; N 121,745; allele T 0.0533 beta up; P 6e-14) | East Asian (Japanese cohorts) vs European (UK Biobank): different papers and ancestry groups | No (G/T) | GSA v1, GSA v2, GSA v3; by probe name | T/C/G; GRCh38 1:145711327; plus strand; effect-allele gnomAD freq 0.572; NFE 0.47; EAS 0.84; AFR 0.71; SAS 0.68 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs1552224 | ARAP1 | type 2 diabetes | metabolic | A (risk) | Voight 2010 (PMID 20581827; GCST000712; DIAGRAM; European; N 8,130 cases / 38,987 controls; allele A 1.14 OR; P 1e-22) | Ishigaki 2020 (PMID 32514122; GCST90013693; BioBank Japan; East Asian; N 40,250 cases / 170,615 controls; allele C 0.8700702 OR; P 1e-10) | East Asian (BioBank Japan) vs European (DIAGRAM): different papers and ancestry groups | No (A/C) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | A/C; GRCh38 11:72722053; plus strand; effect-allele gnomAD freq 0.883; NFE 0.85; EAS 0.93; AFR 0.97; SAS 0.82 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs1799884 | GCK | HbA1c (a blood glucose measure) | metabolic | T (raises) | Soranzo 2010 (PMID 20858683; GCST000803; MAGIC; European; N 46,368; allele T 0.04 beta up; P 1e-20) | Chen 2021 (PMID 34059833; GCST90002243; MAGIC; East Asian; N 33,307; allele T 0.0333 beta up; P 2e-23) | East Asian (MAGIC) vs European (MAGIC): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3; by probe name | C/T; GRCh38 7:44189469; plus strand; effect-allele gnomAD freq 0.170; NFE 0.17; EAS 0.18; AFR 0.17; SAS 0.14 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs1883025 | ABCA1 | HDL cholesterol | cardiovascular | C (raises) | Willer 2013 (PMID 24097068; GCST002223; Global Lipids Genetics Consortium; European; N 94,595; allele T 0.07 beta down; P 2e-65) | Sakaue 2021 (PMID 34594039; GCST90018736; BioBank Japan (East Asian subset of a multi-biobank atlas); East Asian; N 74,970; allele T 0.100492 beta down; P 9e-83) | East Asian (BioBank Japan (East Asian subset of a multi-biobank atlas)) vs European (Global Lipids Genetics Consortium): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | C/T; GRCh38 9:104902020; plus strand; effect-allele gnomAD freq 0.723; NFE 0.75; EAS 0.76; AFR 0.67; SAS 0.63 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs2066865 | FGG | venous thromboembolism | cardiovascular | A (risk) | Germain 2015 (PMID 25772935; GCST002808; not identified; European; N 7,507 cases / 52,632 controls; allele A 1.24 OR; P 1e-16) | Verma 2024 (PMID 39024449; GCST90475945; Million Veteran Program (VA); African/African American; N 3,545 cases / 117,335 controls; allele G 0.2089 beta down; P 1e-15) | African/African American (Million Veteran Program (VA)) vs European (not identified): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | G/A/C; GRCh38 4:154604124; plus strand; effect-allele gnomAD freq 0.266; NFE 0.24; EAS 0.45; AFR 0.30; SAS 0.29 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs2068888 | CYP26A1 | fasting triglycerides | cardiovascular | G (raises) | Verma 2024 (PMID 39024449; GCST90476435; Million Veteran Program (VA); European; N 391,626; allele G 0.05334 beta up; P 3e-80) | Jee 2025 (PMID 40436827; GCST90662857; Korean cohort (Korean ancestry); East Asian; N 153,950; allele G 0.0414625 beta up; P 3e-28) | East Asian (Korean cohort (Korean ancestry)) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | G/A/C; GRCh38 10:93079885; plus strand; effect-allele gnomAD freq 0.573; NFE 0.55; EAS 0.22; AFR 0.71; SAS 0.35 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs2954038 | TRIB1AL | HDL cholesterol | cardiovascular | A (raises) | Verma 2024 (PMID 39024449; GCST90475356; Million Veteran Program (VA); European; N 404,121; allele C 0.09272 beta down; P 2e-197) | Jee 2025 (PMID 40436827; GCST90662858; Korean cohort (Korean ancestry); East Asian; N 153,950; allele C 0.0351565 beta down; P 4e-21) | East Asian (Korean cohort (Korean ancestry)) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (A/C) | GSA v1, GSA v2, GSA v3; by probe name | C/A/G; GRCh38 8:125495147; plus strand; effect-allele gnomAD freq 0.759; NFE 0.70; EAS 0.71; AFR 0.90; SAS 0.78 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs3101336 | LINC02796 | body mass index | metabolic | C (raises) | Pulit 2018 (PMID 30239722; GCST009004; GIANT consortium and UK Biobank; European; N 806,834; allele T 0.0254 beta down; P 5e-54) | Akiyama 2017 (PMID 28892062; GCST004904; BioBank Japan; East Asian; N 158,284; allele C 0.032 beta up; P 1e-29) | East Asian (BioBank Japan) vs European (GIANT consortium and UK Biobank): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | T/C; GRCh38 1:72285502; plus strand; effect-allele gnomAD freq 0.625; NFE 0.62; EAS 0.92; AFR 0.54; SAS 0.67 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs3817334 | MTCH2 | body mass index | metabolic | T (raises) | Huang 2022 (PMID 36581621; GCST90255621; Million Veteran Program (VA); European; N 1,122,049; allele C 0.0257 beta down; P 1e-78) | Akiyama 2017 (PMID 28892062; GCST004904; BioBank Japan; East Asian; N 158,284; allele T 0.025 beta up; P 1e-24) | East Asian (BioBank Japan) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3; by probe name | C/A/T; GRCh38 11:47629441; plus strand; effect-allele gnomAD freq 0.364; NFE 0.41; EAS 0.31; AFR 0.26; SAS 0.32 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs4737009 | ANK1 | HbA1c (a blood glucose measure) | metabolic | A (raises) | Wheeler 2017 (PMID 28898252; GCST007954; MAGIC; European; N 88,355; allele A 0.0212 beta up; P 4e-27) | Chen 2021 (PMID 34059833; GCST90002243; MAGIC; East Asian; N 33,307; allele A 0.022 beta up; P 2e-16) | East Asian (MAGIC) vs European (MAGIC): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | G/A/T; GRCh38 8:41772887; plus strand; effect-allele gnomAD freq 0.332; NFE 0.24; EAS 0.51; AFR 0.54; SAS 0.17 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs4846914 | GALNT2 | HDL cholesterol | cardiovascular | A (raises) | Willer 2013 (PMID 24097068; GCST002223; Global Lipids Genetics Consortium; European; N 94,595; allele G 0.048 beta down; P 4e-41) | Petty 2025 (PMID 40210677; GCST90528076; Hispanic/Latino cohorts; Hispanic/Latino; N 62,138; allele G 0.0329689 beta down; P 1e-09) | Hispanic/Latino (Hispanic/Latino cohorts) vs European (Global Lipids Genetics Consortium): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | G/A; GRCh38 1:230159944; plus strand; effect-allele gnomAD freq 0.448; NFE 0.60; EAS 0.23; AFR 0.14; SAS 0.42 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs6021247 | NFATC2 | systolic blood pressure | cardiovascular | A (raises) | Evangelou 2018 (PMID 30224653; GCST006624; International Consortium for Blood Pressure, UK Biobank and others; European; N 757,601; allele A 0.2041 beta up; P 4e-17) | Pozarickij 2024 (PMID 39048560; GCST90335163; China Kadoorie Biobank; East Asian; N 100,453; allele A 0.7005 beta up; P 1e-13) | East Asian (China Kadoorie Biobank) vs European (International Consortium for Blood Pressure, UK Biobank and others): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | G/A; GRCh38 20:51492442; plus strand; effect-allele gnomAD freq 0.644; NFE 0.54; EAS 0.52; AFR 0.91; SAS 0.61 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs7138803 | BCDIN3D - RPL35AP28 | body mass index | metabolic | A (raises) | Huang 2022 (PMID 36581621; GCST90255621; Million Veteran Program (VA); European; N 1,122,049; allele G 0.0271 beta down; P 4e-90) | Akiyama 2017 (PMID 28892062; GCST004904; BioBank Japan; East Asian; N 158,284; allele A 0.023 beta up; P 2e-21) | East Asian (BioBank Japan) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | G/A/T; GRCh38 12:49853685; plus strand; effect-allele gnomAD freq 0.309; NFE 0.38; EAS 0.28; AFR 0.17; SAS 0.38 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs9895661 | BCAS3 | serum urate | kidney_fluid_electrolytes | T (raises) | Major 2024 (PMID 39406924; GCST90455669; Urate/gout meta-analysis (UK Biobank and others); European; N 630,117; allele T 0.0395 beta up; P 2e-38) | Jee 2025 (PMID 40436827; GCST90662871; Korean cohort (Korean ancestry); East Asian; N 153,950; allele C 0.0555049 beta down; P 7e-78) | East Asian (Korean cohort (Korean ancestry)) vs European (Urate/gout meta-analysis (UK Biobank and others)): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3; by probe name | C/A/T; GRCh38 17:61379228; plus strand; effect-allele gnomAD freq 0.691; NFE 0.82; EAS 0.48; AFR 0.53; SAS 0.61 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs9958734 | LIPG | HDL cholesterol | cardiovascular | C (raises) | Jacobs 2024 (PMID 39414775; GCST90448615; British South Asian cohort; South Asian; N 38,000; allele C 0.116 beta up; P 5e-26) | Jee 2025 (PMID 40436827; GCST90662858; Korean cohort (Korean ancestry); East Asian; N 153,950; allele C 0.0621461 beta up; P 4e-75) | East Asian (Korean cohort (Korean ancestry)) vs South Asian (British South Asian cohort): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | T/C; GRCh38 18:49592028; plus strand; effect-allele gnomAD freq 0.088; NFE 0.04; EAS 0.42; AFR 0.11; SAS 0.10 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs10128711 | SPTY2D1 | total cholesterol | cardiovascular | C (raises) | Willer 2013 (PMID 24097068; GCST002221; Global Lipids Genetics Consortium; European; N 94,595; allele T 0.031 beta down; P 1e-11) | Jee 2025 (PMID 40436827; GCST90662859; Korean cohort (Korean ancestry); East Asian; N 153,950; allele C 0.0310386 beta up; P 1e-17) | East Asian (Korean cohort (Korean ancestry)) vs European (Global Lipids Genetics Consortium): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | T/A/C; GRCh38 11:18611437; plus strand; effect-allele gnomAD freq 0.559; NFE 0.73; EAS 0.50; AFR 0.20; SAS 0.61 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs10182181 | ADCY3 - DNAJC27 | body mass index | metabolic | G (raises) | Wood 2016 (PMID 26961502; GCST006802; UK Biobank-derived and Exeter cohorts; European; N 29,925 cases / 89,763 controls; allele G 0.033 beta up; P 6e-16) | Jee 2025 (PMID 40436827; GCST90662887; Korean cohort (Korean ancestry); East Asian; N 153,950; allele G 0.0410271 beta up; P 3e-34) | East Asian (Korean cohort (Korean ancestry)) vs European (UK Biobank-derived and Exeter cohorts): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | A/G; GRCh38 2:24927427; plus strand; effect-allele gnomAD freq 0.560; NFE 0.47; EAS 0.43; AFR 0.84; SAS 0.48 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs10968576 | LINGO2 | body mass index | metabolic | G (raises) | Speliotes 2010 (PMID 20935630; GCST000830; GIANT consortium; European; N 123,865; allele G 0.11 beta up; P 3e-13) | Verma 2024 (PMID 39024449; GCST90475158; Million Veteran Program (VA); African/African American; N 118,992; allele A 0.04496 beta down; P 3e-13) | African/African American (Million Veteran Program (VA)) vs European (GIANT consortium): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | A/G; GRCh38 9:28414341; plus strand; effect-allele gnomAD freq 0.256; NFE 0.32; EAS 0.18; AFR 0.16; SAS 0.19 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs11257655 | CDC123 - RN7SL198P | fasting glucose | metabolic | T (raises) | Lagou 2023 (PMID 37679419; GCST90271557; MAGIC (UK Biobank and others); European; N 458,862; allele T 0.0032 beta up; P 2e-18) | Verma 2024 (PMID 39024449; GCST90475331; Million Veteran Program (VA); African/African American; N 118,233; allele C 0.04741 beta down; P 3e-15) | African/African American (Million Veteran Program (VA)) vs European (MAGIC (UK Biobank and others)): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | C/A/T; GRCh38 10:12265895; plus strand; effect-allele gnomAD freq 0.238; NFE 0.20; EAS 0.53; AFR 0.26; SAS 0.25 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs12429545 | ZNF646P1 - LINC00558 | body mass index | metabolic | A (raises) | Verma 2024 (PMID 39024449; GCST90475153; Million Veteran Program (VA); European; N 424,231; allele G 0.06233 beta down; P 5e-48) | Akiyama 2017 (PMID 28892062; GCST004904; BioBank Japan; East Asian; N 158,284; allele A 0.032 beta up; P 1e-24) | East Asian (BioBank Japan) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | G/A/C/T; GRCh38 13:53528071; plus strand; effect-allele gnomAD freq 0.128; NFE 0.13; EAS 0.24; AFR 0.04; SAS 0.19 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs12454712 | BCL2 | body mass index | metabolic | C (raises) | Verma 2024 (PMID 39024449; GCST90475153; Million Veteran Program (VA); European; N 424,231; allele T 0.03207 beta down; P 1e-26) | Akiyama 2017 (PMID 28892062; GCST004904; BioBank Japan; East Asian; N 158,284; allele C 0.018 beta up; P 3e-11) | East Asian (BioBank Japan) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | T/A/C; GRCh38 18:63178651; plus strand; effect-allele gnomAD freq 0.350; NFE 0.38; EAS 0.48; AFR 0.23; SAS 0.56 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs12578595 | RN7SKP15 - PTHLH | type 2 diabetes | metabolic | C (risk) | Mahajan 2022 (PMID 35551307; GCST90132184; DIAGRAM and other T2D consortia; European; N 251,740; allele C 0.074 beta up; P 3e-20) | Ishigaki 2020 (PMID 32514122; GCST90013693; BioBank Japan; East Asian; N 40,250 cases / 170,615 controls; allele T 0.9333884 OR; P 8e-15) | East Asian (BioBank Japan) vs European (DIAGRAM and other T2D consortia): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | C/A/T; GRCh38 12:27812063; plus strand; effect-allele gnomAD freq 0.812; NFE 0.80; EAS 0.64; AFR 0.85; SAS 0.85 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs13021737 | LINC01875 - TMEM18 | body mass index | metabolic | G (raises) | Pulit 2018 (PMID 30239722; GCST009004; GIANT consortium and UK Biobank; European; N 806,834; allele A 0.0578 beta down; P 3e-161) | Akiyama 2017 (PMID 28892062; GCST004904; BioBank Japan; East Asian; N 158,284; allele G 0.057 beta up; P 4e-65) | East Asian (BioBank Japan) vs European (GIANT consortium and UK Biobank): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | A/C/G/T; GRCh38 2:632348; plus strand; effect-allele gnomAD freq 0.852; NFE 0.83; EAS 0.92; AFR 0.89; SAS 0.86 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs16986953 | LINC01808 - CISD1P1 | coronary artery disease | cardiovascular | A (risk) | Aragam 2022 (PMID 36474045; GCST90132314; CARDIoGRAMplusC4D, UK Biobank and others; European; N 181,522 cases / 984,168 controls; allele A 1.086 OR; P 7e-20) | Sakaue 2021 (PMID 34594039; GCST90018657; BioBank Japan (East Asian subset of a multi-biobank atlas); East Asian; N 14,992 cases / 146,214 controls; allele A 0.0804001 beta up; P 1e-08) | East Asian (BioBank Japan (East Asian subset of a multi-biobank atlas)) vs European (CARDIoGRAMplusC4D, UK Biobank and others): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | G/A; GRCh38 2:19742712; plus strand; effect-allele gnomAD freq 0.115; NFE 0.07; EAS 0.35; AFR 0.14; SAS 0.18 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs17477177 | CCDC71L - LINC02577 | pulse pressure (a blood pressure measure) | cardiovascular | C (raises) | Wain 2017 (PMID 28739976; GCST004775; International Consortium for Blood Pressure and UK Biobank; European; N 150,134; allele C 0.549 beta up; P 4e-22) | Takeuchi 2018 (PMID 30487518; GCST007705; BioBank Japan and Japanese cohorts; East Asian; N 130,777; allele T 0.5068 beta down; P 1e-09) | East Asian (BioBank Japan and Japanese cohorts) vs European (International Consortium for Blood Pressure and UK Biobank): different papers and ancestry groups | No (C/T) | GSA v1, GSA v2, GSA v3, OmniExpress-24; by probe name | T/A/C; GRCh38 7:106771412; plus strand; effect-allele gnomAD freq 0.173; NFE 0.21; EAS 0.13; AFR 0.07; SAS 0.30 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |
| rs17730281 | WDR72 | kidney function (eGFR) | kidney_fluid_electrolytes | G (raises) | Verma 2024 (PMID 39024449; GCST90475165; Million Veteran Program (VA); European; N 418,647; allele G 0.04089 beta up; P 7e-49) | Okada 2012 (PMID 22797727; GCST001610; BioBank Japan and Asian consortia; East Asian; N 39,717; allele G 0.0051 beta up; P 3e-11) | East Asian (BioBank Japan and Asian consortia) vs European (Million Veteran Program (VA)): different papers and ancestry groups | No (A/G) | GSA v1, GSA v2, GSA v3; by probe name | G/A; GRCh38 15:53615751; plus strand; effect-allele gnomAD freq 0.780; NFE 0.78; EAS 0.54; AFR 0.85; SAS 0.76 | G1 PASS; G2 PASS; G3 PASS; G4 PASS; G5 PASS; G6 PASS | **PROMOTE** |

Notes on specific rows:
- rs9958734 pairs East Asian (Korean) with South Asian (British South Asian cohort) records because no European record exists in the release file.
- rs4846914, rs10968576, rs676210, rs11257655 and rs2066865 use an African or Hispanic/Latino partner (record from a diaspora cohort); the
  independence argument rests on separate papers and ancestry groups, with overlap of admixed cohorts across consortia not excluded
  without V2 cohort tags. Priority order for V2 re-checking.
- rs1552224: the effect (risk) allele A is the major allele (0.883 global); a reviewer should consider whether a high-frequency
  risk allele helps users; the row is correct but near the repository's 90% guard.
- Gene labels that start with `LINC`, `RN7SK` or similar are the Catalog's "mapped gene" strings for intergenic records; the
  `variant_name` text names the nearest locus from the Catalog label or the Ensembl consequence only and asserts no mechanism.

## 4. RESEARCH-ONLY (68)

Passes gates 1 to 3 but not taken forward: another SNP was chosen as the locus lead, or the trait is a liver enzyme (outside the
requested scope), or a specific caution applies. An integrator may promote any of these on the same evidence by repeating the row
generation; none needs new research.

| rsID | reason |
|---|---|
| rs445 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |
| rs35444 | otherwise passes the gates but held back (fail closed): one discordant Catalog record: Giri 2018 (PMID 30578418, GCST007267) records G as raising SBP, opposite to 6 other records |
| rs247616 | passes gates 1-3 (HDL; AFR+EUR+HIS) but not selected as the locus lead or lower priority; integrator may promote |
| rs261334 | passes gates 1-3 (HDL/TC; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs339969 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |
| rs344560 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |
| rs560887 | otherwise passes the gates but held back (fail closed): one discordant Catalog record: Zoodsma 2025 (PMID 41044249, GCST90501109) records the C allele as lowering glucose, opposite to 21 other records |
| rs645040 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |
| rs657452 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs668948 | passes gates 1-3 (TC; AFR+HIS) but not selected as the locus lead or lower priority; integrator may promote |
| rs871606 | passes gates 1-3 (PP; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs1042034 | passes gates 1-3 (TG; AFR+EUR+SAS) but not selected as the locus lead or lower priority; integrator may promote |
| rs1167827 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs1215468 | passes gates 1-3 (T2D; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs1333049 | passes gates 1-3 (CAD; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs1359790 | otherwise passes the gates but held back (fail closed): one discordant Catalog record: Saito 2026 (PMID 42816531, GCST90854295, East Asian, 92,392 cases) records G as lowering T2D odds, opposite to the other East Asian, South Asian and European records |
| rs1497406 | passes gates 1-3 (LDL/LIVER; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs1884897 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs1887320 | passes gates 1-3 (DBP/SBP; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs2033529 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs2075252 | passes gates 1-3 (URATE; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs2080454 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs2228213 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs2357760 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs2365389 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs2575876 | passes gates 1-3 (TC; EAS+EUR+SAS) but not selected as the locus lead or lower priority; integrator may promote |
| rs2925979 | passes gates 1-3 (TG; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs3211938 | passes gates 1-3 (HDL; AFR+HIS) but not selected as the locus lead or lower priority; integrator may promote; African and Hispanic records only; admixed cohorts may overlap, independence unproven |
| rs3887925 | passes gates 1-3 (T2D; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote; T2D, passes by one discordant record; hold |
| rs4418728 | passes gates 1-3 (HDL; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs4607517 | passes gates 1-3 (HBA1C; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs4631704 | passes gates 1-3 (TG; EUR+HIS) but not selected as the locus lead or lower priority; integrator may promote |
| rs4740619 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs4939883 | passes gates 1-3 (HDL; EUR+SAS) but not selected as the locus lead or lower priority; integrator may promote |
| rs5945326 | passes gates 1-3 (T2D; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote; X chromosome (non-PAR): ploidy rules apply; hold until the ploidy-aware task lands |
| rs6477694 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs6813195 | otherwise passes the gates but held back (fail closed): one discordant Catalog record: Elashi 2024 (PMID 38685053, GCST90693212) and Saito 2026 (GCST90854295) both oppose the other 9 records |
| rs6982502 | passes gates 1-3 (LDL/TC; EAS+HIS+SAS) but not selected as the locus lead or lower priority; integrator may promote |
| rs7132908 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs7141420 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs7200543 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs7599312 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs7865362 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |
| rs8192675 | passes gates 1-3 (T2D; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote; T2D, one discordant record; hold |
| rs9376090 | passes gates 1-3 (TC; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs9540493 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs9568867 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs9913936 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |
| rs9982601 | otherwise passes the gates but held back (fail closed): small-sample partner: the only non-European study is a Saudi case-control GWAS (2,563 cases, 1,868 controls, 4,431 participants), below the 5,000-participant floor used here |
| rs10132280 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs10150332 | passes gates 1-3 (BMI; AFR+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs10277115 | passes gates 1-3 (URATE; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs10438978 | passes gates 1-3 (TC; EUR+HIS) but not selected as the locus lead or lower priority; integrator may promote |
| rs10733608 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |
| rs10938397 | otherwise passes the gates but held back (fail closed): one discordant Catalog record: Wong 2022 (PMID 35051171, GCST90103755) records G as lowering BMI, opposite to 20 other records |
| rs11126666 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs11525873 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs12236219 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs12987661 | passes gates 1-3 (URATE; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs13130484 | passes gates 1-3 (BMI/OBES; AFR+EAS+EUR+HIS) but not selected as the locus lead or lower priority; integrator may promote |
| rs13389219 | passes gates 1-3 (T2D; EUR+SAS) but not selected as the locus lead or lower priority; integrator may promote |
| rs16851483 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs16907751 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs17050272 | otherwise passes the gates but held back (fail closed): one discordant Catalog record: Zoodsma 2025 (PMID 41044249, GCST90501221) records A as lowering urate, opposite to 12 other records |
| rs17094222 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs17405819 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs17724992 | passes gates 1-3 (BMI; EAS+EUR) but not selected as the locus lead or lower priority; integrator may promote |
| rs17855739 | passes gates for liver-enzyme traits only; outside the requested scope, not selected |

### 4.1 Seven strong loci held back

Each of these has two concordant independent records (East Asian plus European or similar) that nearly satisfy every gate. Six have at least one
other genome-wide significant record in the Catalog that gives the **opposite** direction for the same trait; the project rule is that direction is
verified, so they fail closed. The seventh (rs9982601) rests on a small non-European study. For the six, most probably the conflicting records carry a mis-coded effect allele, but that cannot be shown from the release
file alone. Promote each one as soon as the V2 re-read shows the conflicting record is an allele-coding error (the rows can be regenerated from the same pipeline; the evidence
for each is already in `research/artifacts/exp-metabolic-2026-12-15/`).

| rsID | trait | why held back |
|---|---|---|
| rs560887 | fasting glucose | one discordant Catalog record: Zoodsma 2025 (PMID 41044249, GCST90501109) records the C allele as lowering glucose, opposite to 21 other records |
| rs1359790 | type 2 diabetes | one discordant Catalog record: Saito 2026 (PMID 42816531, GCST90854295, East Asian, 92,392 cases) records G as lowering T2D odds, opposite to the other East Asian, South Asian and European records |
| rs6813195 | type 2 diabetes | one discordant Catalog record: Elashi 2024 (PMID 38685053, GCST90693212) and Saito 2026 (GCST90854295) both oppose the other 9 records |
| rs10938397 | body mass index | one discordant Catalog record: Wong 2022 (PMID 35051171, GCST90103755) records G as lowering BMI, opposite to 20 other records |
| rs35444 | systolic blood pressure | one discordant Catalog record: Giri 2018 (PMID 30578418, GCST007267) records G as raising SBP, opposite to 6 other records |
| rs17050272 | serum urate | one discordant Catalog record: Zoodsma 2025 (PMID 41044249, GCST90501221) records A as lowering urate, opposite to 12 other records |
| rs9982601 | coronary artery disease | small-sample partner: the only non-European study is a Saudi case-control GWAS (2,563 cases, 1,868 controls, 4,431 participants), below the 5,000-participant floor used here |

## 5. REJECT (2269): every rsID by failing gate

- **gate 3: on no GSA revision** (1440): rs2764, rs3011, rs4760, rs5112, rs5117, rs5471, rs6271, rs7118, rs7255, rs7444, rs7599, rs10770, rs10858, rs12904, rs40270, rs123378, rs123698, rs132631, rs152048, rs157934, rs159032, rs162185, rs163160, rs164009, rs167479, rs174559, rs174564, rs174566, rs177045, rs180803, rs181673, rs185244, rs193220, rs208015, rs217184, rs217669, rs217672, rs219779, rs231361, rs231708, rs234864, rs235314, rs241597, rs243018, rs247975, rs255751, rs256904, rs261290, rs267738, rs273505, rs284227, rs287621, rs300143, rs329118, rs329120, rs329122, rs329124, rs333947, rs337705, rs337711, rs348330, rs349088, rs351978, rs354532, rs360153, rs361834, rs367070, rs416867, rs422068, rs438568, rs438811, rs445754, rs455213, rs455527, rs459552, rs464901, rs472495, rs483082, rs484084, rs487152, rs494144, rs494207, rs498490, rs500802, rs505151, rs505922, rs507666, rs520354, rs525028, rs529565, rs539515, rs553427, rs556107, rs557933, rs558971, rs561830, rs563290, rs563296, rs563694, rs569550, rs580063, rs582384, rs584007, rs592373, rs604723, rs651386, rs673335, rs675849, rs684773, rs686030, rs687621, rs700750, rs703037, rs703859, rs704191, rs705379, rs709400, rs719148, rs719802, rs721156, rs730497, rs730506, rs730831, rs737338, rs738408, rs740406, rs744103, rs750090, rs751984, rs756717, rs760077, rs763561, rs765302, rs765875, rs778147, rs781663, rs784257, rs799157, rs821840, rs832890, rs833805, rs836968, rs838717, rs838718, rs841572, rs845084, rs868155, rs869202, rs869400, rs876435, rs881858, rs882624, rs885150, rs887912, rs890578, rs891387, rs891511, rs897300, rs900776, rs901630, rs907866, rs921919, rs928760, rs934295, rs934515, rs939584, rs947088, rs954244, rs956006, rs963837, rs972540, rs998394, rs1002436, rs1002687, rs1004467, rs1006896, rs1009360, rs1014290, rs1035010, rs1036336, rs1038088, rs1048303, rs1048483, rs1048932, rs1050362, rs1051921, rs1064939, rs1065853, rs1075901, rs1114347, rs1127215, rs1132274, rs1152591, rs1169284, rs1176815, rs1215112, rs1250259, rs1262217, rs1275609, rs1275988, rs1278493, rs1296328, rs1320496, rs1320903, rs1322639, rs1333047, rs1336486, rs1340819, rs1359232, rs1365298, rs1379871, rs1407040, rs1412234, rs1412445, rs1426371, rs1434282, rs1436138, rs1440371, rs1448208, rs1449544, rs1458156, rs1484873, rs1497826, rs1522569, rs1546924, rs1558519, rs1563788, rs1565765, rs1567353, rs1570350, rs1582931, rs1630736, rs1658820, rs1661052, rs1663626, rs1672991, rs1689437, rs1730858, rs1730859, rs1731249, rs1760940, rs1763519, rs1771582, rs1779823, rs1788808, rs1789171, rs1800977, rs1807214, rs1819844, rs1822273, rs1828911, rs1840660, rs1852006, rs1853021, rs1867312, rs1870634, rs1883711, rs1886603, rs1891215, rs1899689, rs1905505, rs1907240, rs1917368, rs1927790, rs1928496, rs1933182, rs1941697, rs1955163, rs1955512, rs1966248, rs1967604, rs1967772, rs1973765, rs2001846, rs2012714, rs2012809, rs2019090, rs2024385, rs2030291, rs2035816, rs2039424, rs2051559, rs2063177, rs2066864, rs2070971, rs2072518, rs2072560, rs2073547, rs2076308, rs2102397, rs2107118, rs2107732, rs2108635, rs2110552, rs2110944, rs2120436, rs2127015, rs2128739, rs2137537, rs2145274, rs2156552, rs2169387, rs2183947, rs2185027, rs2193172, rs2199936, rs2203452, rs2219647, rs2229357, rs2229742, rs2232698, rs2241003, rs2246833, rs2246942, rs2247627, rs2254303, rs2255805, rs2263329, rs2267375, rs2268374, rs2270204, rs2270445, rs2271494, rs2274115, rs2274224, rs2275354, rs2277923, rs2277998, rs2280141, rs2281721, rs2288327, rs2289125, rs2289379, rs2291160, rs2292318, rs2292662, rs2298058, rs2298615, rs2301597, rs2302593, rs2306363, rs2306593, rs2306899, rs2307022, rs2322622, rs2327426, rs2327774, rs2332036, rs2343592, rs2354862, rs2356864, rs2359171, rs2383206, rs2392929, rs2419886, rs2421016, rs2436969, rs2466076, rs2466077, rs2466103, rs2487928, rs2491441, rs2493121, rs2493298, rs2494748, rs2518134, rs2519093, rs2528787, rs2540949, rs2586886, rs2611742, rs2613765, rs2616192, rs2618566, rs2618567, rs2618568, rs2624847, rs2642438, rs2643826, rs2678379, rs2680648, rs2681485, rs2723064, rs2737245, rs2738413, rs2738464, rs2740488, rs2788146, rs2792735, rs2792751, rs2800290, rs2800733, rs2817188, rs2823139, rs2834310, rs2834317, rs2834618, rs2837398, rs2842700, rs2843152, rs2851436, rs2860482, rs2861685, rs2862954, rs2862996, rs2870111, rs2885697, rs2886722, rs2891168, rs2899663, rs2908279, rs2910953, rs2928148, rs2941465, rs2943654, rs2954021, rs2971670, rs2972144, rs2978456, rs2980755, rs2980888, rs3002417, rs3012060, rs3091842, rs3110641, rs3111316, rs3134358, rs3135766, rs3176326, rs3176336, rs3209570, rs3731600, rs3731714, rs3735080, rs3737883, rs3743887, rs3746471, rs3746915, rs3747207, rs3747973, rs3751859, rs3757354, rs3760782, rs3769598, rs3774372, rs3775228, rs3775946, rs3779273, rs3780181, rs3783347, rs3786876, rs3787267, rs3790227, rs3790604, rs3791760, rs3794748, rs3798232, rs3798519, rs3803286, rs3803487, rs3806114, rs3808477, rs3812036, rs3820888, rs3821843, rs3825016, rs3842752, rs3850625, rs3857708, rs3861491, rs3918291, rs4073778, rs4074793, rs4074995, rs4082793, rs4149307, rs4239436, rs4253417, rs4266144, rs4288356, rs4307732, rs4308481, rs4320103, rs4355822, rs4372836, rs4441044, rs4444878, rs4450871, rs4461138, rs4468717, rs4473241, rs4477562, rs4482463, rs4484649, rs4503880, rs4530754, rs4553000, rs4575545, rs4590817, rs4593108, rs4634932, rs4642101, rs4647903, rs4653125, rs4655772, rs4656292, rs4665710, rs4665972, rs4666821, rs4671328, rs4684242, rs4704834, rs4709746, rs4711750, rs4722398, rs4737010, rs4738684, rs4740965, rs4744854, rs4751996, rs4759228, rs4763297, rs4773141, rs4776793, rs4782568, rs4788102, rs4805881, rs4810426, rs4814512, rs4819852, rs4820408, rs4821764, rs4846921, rs4855075, rs4871603, rs4876611, rs4880341, rs4883201, rs4886755, rs4896104, rs4897160, rs4918722, rs4929965, rs4936098, rs4951258, rs4951261, rs4969179, rs4971100, rs4976647, rs4977397, rs4979373, rs4984496, rs4986044, rs4986970, rs5752776, rs5756931, rs5760495, rs6006426, rs6018185, rs6031431, rs6050446, rs6055748, rs6059662, rs6072249, rs6073958, rs6090040, rs6102343, rs6108787, rs6123685, rs6127099, rs6141479, rs6443750, rs6456350, rs6458869, rs6461992, rs6490029, rs6519133, rs6542680, rs6546620, rs6560886, rs6565191, rs6576983, rs6577584, rs6580277, rs6595838, rs6596717, rs6602909, rs6602911, rs6689306, rs6699701, rs6708784, rs6710871, rs6731373, rs6736334, rs6741055, rs6742276, rs6747542, rs6762415, rs6771054, rs6777684, rs6780171, rs6790396, rs6792725, rs6805417, rs6820343, rs6821438, rs6829664, rs6831006, rs6841258, rs6874202, rs6878122, rs6882345, rs6891790, rs6907805, rs6909752, rs6913325, rs6916318, rs6918311, rs6920309, rs6924387, rs6927301, rs6930689, rs6934962, rs6994744, rs6998692, rs7009170, rs7011846, rs7018885, rs7023828, rs7024334, rs7029757, rs7093087, rs7107356, rs7117339, rs7123876, rs7129220, rs7134628, rs7134677, rs7140110, rs7144011, rs7161194, rs7172038, rs7177289, rs7209484, rs7211567, rs7221118, rs7226020, rs7236548, rs7238896, rs7240767, rs7247349, rs7247977, rs7260465, rs7298123, rs7305678, rs7323058, rs7359623, rs7442885, rs7485656, rs7500448, rs7529220, rs7535528, rs7550711, rs7553325, rs7559013, rs7560871, rs7561278, rs7574892, rs7578393, rs7604735, rs7621025, rs7622114, rs7623687, rs7650482, rs7659024, rs7674402, rs7678555, rs7704653, rs7713317, rs7714712, rs7730898, rs7732130, rs7734476, rs7739842, rs7746081, rs7763558, rs7766070, rs7766436, rs7766720, rs7770062, rs7780562, rs7786368, rs7787720, rs7817574, rs7821812, rs7834797, rs7846485, rs7857345, rs7859905, rs7893571, rs7924036, rs7946552, rs7970695, rs7975187, rs7978685, rs7983505, rs8013933, rs8016418, rs8025505, rs8037894, rs8042271, rs8043085, rs8046696, rs8067305, rs8071043, rs8073894, rs8081039, rs8092503, rs8102624, rs8102873, rs8105174, rs8108722, rs8110055, rs8110285, rs8126001, rs8176749, rs9284324, rs9296736, rs9297994, rs9304381, rs9337951, rs9347737, rs9350271, rs9368222, rs9411377, rs9420446, rs9420589, rs9426886, rs9442380, rs9457951, rs9463175, rs9471972, rs9471975, rs9481816, rs9481842, rs9496567, rs9506925, rs9508495, rs9514131, rs9515905, rs9517448, rs9549328, rs9579775, rs9591012, rs9604045, rs9610329, rs9616810, rs9652589, rs9653945, rs9662255, rs9675122, rs9682041, rs9708177, rs9782984, rs9812100, rs9817452, rs9859616, rs9873519, rs9873618, rs9880162, rs9880232, rs9884390, rs9905274, rs9953366, rs9963878, rs10011838, rs10012624, rs10018743, rs10048404, rs10057188, rs10075805, rs10092900, rs10131894, rs10139550, rs10163551, rs10164853, rs10184004, rs10185199, rs10192119, rs10196304, rs10197031, rs10206899, rs10213171, rs10223666, rs10224210, rs10243434, rs10260606, rs10260816, rs10265221, rs10269783, rs10405423, rs10406431, rs10409243, rs10421262, rs10437954, rs10448340, rs10458662, rs10460960, rs10499276, rs10513801, rs10520260, rs10732433, rs10741807, rs10742752, rs10744146, rs10744777, rs10749053, rs10750766, rs10753933, rs10761785, rs10773112, rs10775406, rs10776752, rs10782230, rs10787429, rs10794579, rs10804493, rs10811660, rs10811662, rs10811901, rs10819178, rs10821905, rs10826337, rs10832954, rs10840293, rs10840606, rs10842383, rs10845620, rs10849448, rs10851885, rs10857147, rs10863565, rs10873298, rs10883451, rs10883543, rs10886117, rs10886430, rs10888700, rs10896012, rs10901812, rs10916784, rs10920678, rs10923724, rs10923931, rs10929925, rs10938398, rs10942734, rs10947793, rs10953298, rs10955991, rs10965247, rs10971930, rs10991925, rs10993350, rs10994860, rs10995527, rs11001963, rs11010905, rs11045171, rs11045172, rs11074446, rs11076175, rs11079418, rs11079849, rs11080107, rs11105352, rs11107903, rs11109717, rs11115176, rs11123169, rs11136341, rs11144001, rs11144134, rs11150745, rs11150911, rs11156751, rs11158204, rs11163481, rs11168250, rs11170319, rs11172256, rs11191416, rs11206374, rs11206517, rs11218721, rs11239549, rs11240351, rs11248862, rs11254464, rs11264280, rs11527634, rs11557154, rs11577094, rs11592107, rs11598047, rs11601507, rs11611246, rs11621792, rs11629876, rs11632520, rs11635675, rs11636087, rs11636251, rs11636952, rs11642015, rs11644601, rs11657440, rs11658278, rs11664106, rs11670056, rs11672660, rs11683692, rs11687520, rs11688682, rs11690961, rs11692326, rs11693363, rs11718633, rs11721261, rs11728350, rs11739877, rs11743466, rs11751347, rs11755689, rs11759026, rs11759438, rs11770163, rs11781222, rs11810571, rs11833579, rs11841562, rs11855853, rs11866815, rs11880613, rs11911615, rs11915371, rs11953630, rs11997161, rs12001437, rs12031188, rs12033257, rs12037987, rs12046278, rs12050260, rs12078363, rs12130333, rs12132412, rs12138136, rs12147845, rs12150495, rs12151108, rs12154315, rs12189178, rs12190285, rs12195276, rs12202017, rs12203179, rs12204590, rs12231235, rs12239737, rs12245149, rs12245788, rs12264186, rs12316047, rs12335452, rs12337706, rs12360521, rs12364470, rs12369179, rs12378991, rs12415501, rs12439798, rs12445050, rs12445804, rs12483959, rs12485003, rs12485478, rs12488237, rs12500824, rs12507026, rs12509595, rs12510382, rs12517431, rs12519940, rs12522567, rs12526453, rs12538229, rs12543287, rs12579302, rs12581220, rs12583851, rs12602912, rs12613807, rs12625671, rs12641981, rs12656497, rs12680217, rs12680842, rs12686780, rs12692596, rs12693302, rs12705390, rs12712928, rs12718462, rs12798851, rs12807220, rs12809354, rs12810346, rs12824533, rs12880341, rs12897285, rs12906962, rs12908437, rs12918968, rs12920022, rs12921195, rs12922549, rs12928099, rs12929303, rs12932445, rs12940887, rs12948394, rs12975319, rs12975366, rs12978472, rs12983362, rs13059257, rs13072540, rs13076933, rs13094957, rs13098031, rs13108218, rs13110266, rs13112725, rs13125101, rs13154066, rs13157326, rs13174863, rs13195459, rs13209747, rs13230625, rs13246993, rs13263601, rs13275089, rs13290326, rs13294683, rs13298062, rs13411042, rs13420463, rs13427822, rs13432055, rs16867574, rs16871902, rs16903285, rs16906845, rs16940823, rs16978350, rs17005647, rs17010957, rs17011002, rs17029617, rs17035646, rs17060685, rs17105272, rs17138478, rs17145884, rs17168118, rs17216707, rs17237465, rs17258904, rs17261179, rs17263917, rs17309930, rs17358295, rs17380837, rs17476364, rs17514846, rs17535443, rs17551974, rs17581137, rs17585887, rs17608766, rs17616063, rs17632159, rs17663700, rs17678683, rs17679259, rs17680741, rs17681451, rs17710008, rs17725246, rs17770336, rs17789218, rs17843797, rs17884869, rs28362901, rs28383314, rs28406364, rs28451064, rs28499105, rs28510484, rs28601761, rs28642213, rs28680305, rs28817415, rs34042070, rs34080181, rs34121855, rs34234296, rs34298980, rs34372369, rs34515871, rs34584161, rs34631529, rs34712273, rs34715063, rs34720381, rs34783010, rs34811474, rs34861762, rs34965774, rs34969716, rs34991912, rs35006907, rs35081008, rs35154162, rs35198068, rs35352848, rs35364449, rs35387386, rs35479618, rs35493868, rs35496032, rs35535570, rs35544454, rs35570672, rs35680304, rs35700460, rs35722922, rs35851183, rs35852840, rs35882350, rs35889227, rs35895680, rs36047283, rs36086195, rs36104352, rs36225067, rs41271951, rs41272086, rs41274050, rs41279633, rs41279738, rs41280463, rs41290587, rs41310284, rs55678414, rs55714927, rs55726687, rs55730499, rs55734480, rs55747707, rs55754224, rs55781197, rs55848327, rs55850202, rs55921103, rs55944332, rs55953905, rs55985730, rs56062135, rs56094641, rs56105022, rs56130071, rs56156922, rs56170783, rs56240036, rs56249585, rs56322906, rs56325564, rs56337234, rs56360131, rs56376587, rs56393506, rs56803094, rs56810541, rs56844452, rs57301765, rs57400569, rs57590313, rs57633992, rs57652769, rs58473820, rs58477215, rs58895965, rs59104589, rs59379014, rs60154123, rs60772526, rs60902112, rs61352607, rs61659434, rs61679753, rs61741855, rs61754230, rs61776719, rs61805076, rs61813324, rs61830291, rs61903695, rs61930810, rs61993685, rs62012629, rs62035088, rs62052380, rs62052820, rs62053102, rs62073542, rs62076103, rs62076439, rs62084237, rs62107261, rs62269092, rs62270945, rs62271373, rs62427982, rs62435145, rs62466318, rs62486442, rs62492368, rs62521286, rs66887589, rs67050321, rs67180937, rs67257650, rs67329386, rs67507374, rs67890964, rs68082079, rs71454237, rs72663045, rs72689147, rs72700114, rs72729582, rs72743461, rs72799341, rs72801474, rs72802342, rs72802365, rs72805692, rs72823013, rs72823014, rs72848251, rs72926475, rs72926932, rs72951506, rs72997616, rs73013176, rs73015024, rs73029563, rs73032363, rs73036520, rs73045269, rs73046792, rs73075609, rs73174306, rs73186030, rs73221948, rs73241997, rs73243877, rs73347525, rs73349296, rs73366713, rs73436803, rs73545546, rs73563812, rs73632745, rs73724866, rs73728279, rs74022964, rs74181299, rs74328314, rs74397112, rs74563318, rs75160195, rs75234242, rs75398587, rs75418188, rs75460349, rs75627662, rs75766425, rs75895430, rs76097649, rs76206723, rs76273615, rs76428106, rs76823979, rs76866386, rs76895963, rs76967117, rs77303550, rs77403571, rs77464186, rs77542162, rs77792157, rs77924615, rs78058190, rs78332318, rs78408340, rs78425119, rs78707713, rs78946096, rs79105258, rs79187193, rs79202680, rs79220007, rs79287178, rs79412885, rs79598313, rs79687284, rs79717953, rs79719909, rs79949326, rs79953491, rs80082351, rs80120242, rs80133433, rs80234489, rs80282103, rs80309268, rs111514504, rs112001035, rs112174050, rs112275793, rs112557609, rs112566467, rs112771035, rs112875651, rs112913898, rs113177823, rs113373052, rs113397893, rs114139997, rs114165349, rs114285050, rs114670539, rs114697502, rs114949263, rs115478735, rs115740542, rs115849089, rs115912456, rs115986297, rs116394958, rs116401167, rs116734477, rs116873087, rs117113213, rs117139027, rs117230571, rs117390891, rs117488242, rs117624659, rs117632017, rs117643180, rs117809958, rs117870289, rs117984853, rs118039278, rs118093992, rs118147862, rs138643143, rs139262716, rs139491786, rs139974673, rs140107293, rs140185678, rs140584594, rs140733155, rs141117801, rs141687379, rs142158911, rs142351376, rs142385484, rs142888784, rs143020224, rs143167197, rs143378550, rs145730801, rs146392472, rs146433259, rs146518726, rs146886108, rs147233090, rs147301839, rs147350387, rs147730268, rs149142833, rs149336329, rs149394327, rs149453951, rs149615216, rs150090666, rs150262789, rs150474434, rs150622725, rs150844304, rs151068477, rs151193009, rs151235402, rs181513970, rs185139895, rs186021206, rs186696265, rs186905001, rs187355703, rs187585530, rs188238483, rs188273166, rs188308962, rs190543502, rs193084249, rs200489612, rs200999181, rs529326506, rs540639423, rs562281690, rs571848809, rs575837367, rs577721086
- **gate 1: independent replication not established** (618): rs264, rs326, rs693, rs704, rs4524, rs5167, rs6048, rs6054, rs6857, rs7508, rs8904, rs9299, rs13538, rs13702, rs28350, rs42235, rs46522, rs102275, rs133902, rs143384, rs150353, rs151245, rs163184, rs173539, rs174546, rs174550, rs181362, rs205262, rs206936, rs215607, rs219781, rs231362, rs242557, rs261291, rs261332, rs261342, rs261967, rs267733, rs267734, rs295114, rs347685, rs365990, rs381815, rs419076, rs439401, rs442177, rs492400, rs492602, rs499974, rs505802, rs514230, rs515135, rs516246, rs516946, rs552976, rs562338, rs571312, rs576674, rs581080, rs605066, rs606452, rs632057, rs673548, rs675209, rs686364, rs687289, rs702485, rs702634, rs703980, rs718314, rs729761, rs731839, rs734553, rs737337, rs742493, rs757110, rs757210, rs769449, rs805303, rs838880, rs849134, rs849135, rs849140, rs863750, rs867186, rs879620, rs889398, rs932764, rs946824, rs974819, rs980329, rs983309, rs987237, rs1000940, rs1018827, rs1036477, rs1037117, rs1045241, rs1045411, rs1057868, rs1061808, rs1064213, rs1077834, rs1106766, rs1122608, rs1128249, rs1133400, rs1171614, rs1178977, rs1187352, rs1199334, rs1250229, rs1344653, rs1354034, rs1367117, rs1371614, rs1387153, rs1394125, rs1409818, rs1412444, rs1424233, rs1441264, rs1452075, rs1460676, rs1513275, rs1514175, rs1532085, rs1534696, rs1550532, rs1555543, rs1564348, rs1570669, rs1654425, rs1746048, rs1797052, rs1800574, rs1800775, rs1800961, rs1801214, rs1801689, rs1805123, rs1858800, rs1967017, rs1983864, rs2000999, rs2028299, rs2036914, rs2040862, rs2065418, rs2066827, rs2070895, rs2071518, rs2072183, rs2074356, rs2075650, rs2081687, rs2111485, rs2123536, rs2126259, rs2131925, rs2144300, rs2145587, rs2160994, rs2161967, rs2168101, rs2191349, rs2195525, rs2206277, rs2207132, rs2207139, rs2229738, rs2233580, rs2237892, rs2237895, rs2239222, rs2241423, rs2245368, rs2255141, rs2261181, rs2266788, rs2271293, rs2277862, rs2279463, rs2281135, rs2282978, rs2287019, rs2288904, rs2289252, rs2289702, rs2290203, rs2290547, rs2293889, rs2293941, rs2296610, rs2298428, rs2298632, rs2304130, rs2306374, rs2307111, rs2307394, rs2327429, rs2328223, rs2383208, rs2384550, rs2412710, rs2453580, rs2472297, rs2479409, rs2481665, rs2498323, rs2505083, rs2534596, rs2568958, rs2571445, rs2605100, rs2627316, rs2642442, rs2650000, rs2710642, rs2728125, rs2762353, rs2796441, rs2814982, rs2815752, rs2820443, rs2836411, rs2836754, rs2867125, rs2890652, rs2895811, rs2923084, rs2932538, rs2941484, rs2943634, rs2943640, rs2943645, rs2967605, rs2971669, rs2972146, rs3007727, rs3135506, rs3136441, rs3136516, rs3177928, rs3184504, rs3732356, rs3732359, rs3736485, rs3741298, rs3741414, rs3746778, rs3756011, rs3766160, rs3768321, rs3786897, rs3791675, rs3791679, rs3803800, rs3807989, rs3810291, rs3820897, rs3822072, rs3846662, rs3849570, rs3903239, rs3904323, rs3905000, rs3918226, rs3925584, rs4072037, rs4073582, rs4077189, rs4129767, rs4135247, rs4142995, rs4148155, rs4237150, rs4239651, rs4240624, rs4252193, rs4273371, rs4299376, rs4409766, rs4410790, rs4430796, rs4457053, rs4458523, rs4607103, rs4650994, rs4660293, rs4722551, rs4731702, rs4744712, rs4759375, rs4765127, rs4771122, rs4773144, rs4790881, rs4812829, rs4820599, rs4835265, rs4909945, rs4917014, rs4921913, rs4929923, rs4929949, rs4942486, rs4976033, rs4977574, rs5015480, rs6015450, rs6017317, rs6021276, rs6026584, rs6029526, rs6040060, rs6065906, rs6091540, rs6420094, rs6450176, rs6465825, rs6475606, rs6486122, rs6495122, rs6544713, rs6548238, rs6556301, rs6569648, rs6580981, rs6589566, rs6589939, rs6600191, rs6666258, rs6695321, rs6725887, rs6734238, rs6740731, rs6795735, rs6801957, rs6804842, rs6805251, rs6808574, rs6834314, rs6841581, rs6864049, rs6882076, rs6926458, rs6934973, rs6993266, rs7027304, rs7083450, rs7084454, rs7124681, rs7134375, rs7134594, rs7154553, rs7162542, rs7164727, rs7164883, rs7173743, rs7178572, rs7178762, rs7189522, rs7195386, rs7205804, rs7224610, rs7239114, rs7239883, rs7241918, rs7243357, rs7255436, rs7308864, rs7336933, rs7350481, rs7359397, rs7377083, rs7442295, rs7481584, rs7499892, rs7515577, rs7536458, rs7570971, rs7578326, rs7578597, rs7612445, rs7631606, rs7640978, rs7642977, rs7647305, rs7692387, rs7715256, rs7725218, rs7742369, rs7756992, rs7776054, rs7789146, rs7805747, rs7819412, rs7899106, rs7901695, rs7941030, rs7961581, rs7998202, rs8017377, rs8023580, rs8041057, rs8042680, rs8090011, rs9282541, rs9298506, rs9356744, rs9379084, rs9388399, rs9399137, rs9515203, rs9636391, rs9650069, rs9686661, rs9687846, rs9806062, rs9815354, rs9847710, rs9936385, rs9937296, rs9945890, rs9987289, rs10033464, rs10069690, rs10102164, rs10109414, rs10116277, rs10127775, rs10195252, rs10305492, rs10404726, rs10468017, rs10480300, rs10491003, rs10503669, rs10750397, rs10757274, rs10758593, rs10767873, rs10770612, rs10774625, rs10821415, rs10821944, rs10824026, rs10838681, rs10842994, rs10889353, rs10903129, rs10910845, rs10953541, rs10974438, rs11012732, rs11047543, rs11057405, rs11057830, rs11065987, rs11066015, rs11066280, rs11067763, rs11075253, rs11078597, rs11099098, rs11099493, rs11122450, rs11165643, rs11191593, rs11205303, rs11206510, rs11220462, rs11246602, rs11264341, rs11556924, rs11583200, rs11603334, rs11613352, rs11634397, rs11671664, rs11676272, rs11688816, rs11725926, rs11727676, rs11755724, rs11773845, rs11789603, rs11847697, rs11868441, rs11977526, rs11984041, rs11992444, rs12042959, rs12044963, rs12129861, rs12140153, rs12208357, rs12258967, rs12286929, rs12328675, rs12413409, rs12444979, rs12445022, rs12446632, rs12460876, rs12493885, rs12571751, rs12608504, rs12670798, rs12691088, rs12708477, rs12712955, rs12721054, rs12748152, rs12779790, rs12801636, rs12885454, rs12908004, rs12936587, rs12970134, rs13066793, rs13078807, rs13082711, rs13129697, rs13143308, rs13146355, rs13191362, rs13306194, rs13379043, rs16849225, rs16856934, rs16861329, rs16861990, rs16926246, rs16940212, rs16942887, rs16948048, rs16951275, rs17024393, rs17036085, rs17036160, rs17114036, rs17114046, rs17145738, rs17157266, rs17168486, rs17173637, rs17203016, rs17326656, rs17362588, rs17367504, rs17391694, rs17465637, rs17522122, rs17582155, rs17695224, rs17786744, rs17791513, rs28362286, rs28929470, rs34311866, rs34517439, rs34931250, rs35538872, rs41278174, rs41292412, rs45524632, rs45551835, rs55707100, rs55791371, rs56113850, rs56131196, rs56181519, rs56388530, rs61735998, rs62065796, rs62106258, rs62116988, rs62165726, rs62294340, rs62524579, rs71329269, rs71423566, rs72681869, rs72959041, rs73017544, rs73033340, rs73041705, rs73045960, rs73382439, rs73885319, rs74896528, rs75536691, rs76186504, rs76602912, rs77375493, rs77666400, rs77849807, rs77870048, rs77960347, rs78378222, rs79390766, rs111285143, rs112635299, rs114485238, rs116183010, rs117213754, rs117267808, rs117310449, rs117623631, rs118146573, rs121907892, rs142714816, rs144787122, rs146534110, rs149793040, rs150420714
- **redundant locus: within 500 kb of an existing pack marker or same gene as one** (77): rs5215, rs6689, rs15285, rs103294, rs183130, rs247617, rs459193, rs506338, rs508487, rs543874, rs629301, rs633185, rs633715, rs635634, rs646776, rs651821, rs660240, rs780092, rs780093, rs998584, rs1077835, rs1165196, rs1378942, rs1421085, rs1458038, rs1461729, rs1470579, rs1495741, rs1516725, rs1532624, rs1928295, rs2043085, rs2078267, rs2112347, rs2244608, rs2278426, rs2681492, rs3026101, rs3764261, rs3775948, rs3802177, rs3853445, rs3888190, rs3923113, rs3936510, rs4245791, rs4273712, rs4420638, rs4776970, rs6567160, rs6601299, rs6817105, rs6843082, rs6905288, rs7254892, rs7528419, rs9989419, rs10096633, rs10401969, rs10440833, rs10965250, rs11030104, rs11191580, rs11558471, rs11717195, rs12678919, rs12740374, rs12940622, rs17231506, rs17249754, rs17482753, rs34872471, rs62117160, rs72836561, rs73596816, rs76850691, rs77697917
- **already in a pack** (73): rs328, rs334, rs671, rs699, rs5219, rs5882, rs6025, rs6265, rs7412, rs12916, rs17580, rs35767, rs174547, rs340874, rs429358, rs599839, rs653178, rs662799, rs738409, rs780094, rs838133, rs855791, rs864745, rs1047891, rs1050828, rs1111875, rs1169288, rs1171617, rs1229984, rs1260326, rs1799945, rs1799963, rs1800437, rs1800562, rs1800588, rs1800795, rs1801222, rs1801282, rs1801725, rs2106261, rs2107595, rs2200733, rs2231142, rs2237897, rs2681472, rs3798220, rs4149056, rs4293393, rs4402960, rs4841132, rs6511720, rs7498665, rs7754840, rs7903146, rs8050136, rs8176719, rs9349379, rs10455872, rs10811661, rs10830963, rs11172113, rs11191548, rs11591147, rs11708067, rs11940694, rs12190287, rs12917707, rs13107325, rs13266634, rs16998073, rs28929474, rs58542926, rs116843064
- **gate 1: no usable two-study evidence in the bulk release** (38): rs5896, rs448378, rs478607, rs742132, rs879324, rs1011731, rs1044498, rs1055144, rs1183201, rs1294421, rs1443512, rs1613662, rs1799809, rs1801239, rs2048327, rs2143571, rs2228603, rs2274924, rs2383207, rs2641348, rs3127599, rs3825214, rs4252120, rs4823006, rs4846567, rs6449213, rs6784615, rs6903956, rs7593730, rs7965584, rs9465871, rs10885122, rs11071657, rs11231825, rs11605924, rs11942223, rs12124078, rs17319721
- **not found in Ensembl GRCh38** (7): rs2457480, rs7422339, rs8176750, rs9411489, rs60572254, rs149326061, rs759171552
- **gate 2: palindromic G/C** (6): rs964184, rs6087685, rs10501320, rs11869286, rs17080102, rs147998249
- **gate 2: palindromic A/T** (4): rs2954029, rs11222084, rs11646213, rs12027135
- **gate 2: palindromic T/A** (3): rs1558902, rs1886512, rs11959928
- **gate 2: not a simple SNP** (2): rs36002015, rs200748895
- **gate 2: palindromic C/G** (1): rs3812316

Reading this list: "gate 3: on no GSA revision" is the largest group because most genome-wide significant hits from the
huge UK Biobank/MVP analyses are imputed variants absent from the arrays. "gate 1: independent replication not established" includes
European-only replication, discordant records, and records that were multi-ancestry or unclassifiable; it fails closed pending V2
cohort tags. "already in a pack" means the rsID is already curated in some pack, "redundant locus" means a pack marker lies within 500 kb
(GRCh37) or shares the gene symbol with an `rs` row of any pack (the pack-rsID positions came from the manifests, 527 of 963 resolved by name;
the rest were matched by gene symbol only), so this class can contain a distinct second signal that an integrator may wish to review.

## 6. Proposed pack rows (b)

Rows are complete `MarkerDefinition` JSON. They were appended to a throw-away copy of the three packs and their mirrors and
passed the validators listed in section 11. Counts if all rows are applied: metabolic 65 to 80, cardiovascular 79 to
94, kidney_fluid_electrolytes 32 to 35.

Field notes: `effect_allele` is the allele that raises the trait or the disease odds in both pair members; `orientation_source` records
the dbSNP set and the GCST accessions; `effect_evidence` is a single `per_copy` record from the larger of the two studies with
`verification_status: "unverified"` (beta in the Catalog unit, or an OR); `sources` carry specific PubMed URLs plus the GWAS Catalog
variant page; titles come from the PubMed esummary retrieval. `clinical_confirmation_required` is false because no guideline
requires confirmation of a GWAS association.

### 6.1 `metabolic` (15 rows)

```json
[
 {
  "rsid": "rs29941",
  "gene": "KCTD15 - SUNO1",
  "variant_name": "KCTD15 region (GWAS Catalog label)",
  "effect_allele": "G",
  "impact": "KCTD15 - SUNO1 G — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs29941 sits at the KCTD15 region (GWAS Catalog label) (GRCh38 19:33818627). In genome-wide association studies of East Asian and European-ancestry cohorts, the G allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs29941 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004904 and GCST90255621, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0135,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "1,122,049 European ancestry individuals",
    "source_pmid": "36581621",
    "verification_status": "unverified",
    "ci_low": 0.011,
    "ci_high": 0.016
   }
  ],
  "sources": [
   {
    "name": "Genomics and phenomics of body mass index reveals a complex disease network.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/36581621/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90255621 (European ancestry; 1,122,049 European ancestry individuals): effect allele G (raising); 0.0135 [0.011-0.016] unit increase; P 2e-21. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association study identifies 112 new loci for body mass index in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28892062/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004904 (East Asian ancestry; up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry m): effect allele G (raising); 0.017 [0.011-0.023] unit increase; P 2e-10. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs29941",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs29941",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs1046896",
  "gene": "FN3KRP",
  "variant_name": "FN3KRP locus",
  "effect_allele": "T",
  "impact": "FN3KRP T — associated with higher HbA1c (a blood glucose measure)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs1046896 sits at the FN3KRP locus (GRCh38 17:82727657). In genome-wide association studies of East Asian and European-ancestry cohorts, the T allele is associated with higher HbA1c (a blood glucose measure). This is a common, small-effect, population-level association; it does not diagnose diabetes or prediabetes or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of diabetes or prediabetes",
   "a personal HbA1c (a blood glucose measure) prediction from one variant"
  ],
  "confirm_with": [
   "fasting glucose",
   "HbA1c"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs1046896 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); T is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST005145 and GCST007954, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.028,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HbA1c (a blood glucose measure) (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "88,355 European ancestry individuals",
    "source_pmid": "28898252",
    "verification_status": "unverified",
    "ci_low": 0.025,
    "ci_high": 0.031
   }
  ],
  "sources": [
   {
    "name": "Impact of common genetic determinants of Hemoglobin A1c on type 2 diabetes risk and diagnosis in ancestrally diverse populations: A transethnic genome-wide meta-analysis.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28898252/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST007954 (European ancestry; 88,355 European ancestry individuals): effect allele T (raising); 0.028 [0.025-0.031] unit increase; P 4e-64. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide meta-analysis in Japanese populations identifies novel variants at the TMC6-TMC8 and SIX3-SIX2 loci associated with HbA(1c).",
    "url": "https://pubmed.ncbi.nlm.nih.gov/29170429/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST005145 (East Asian ancestry; 7,704 Japanese ancestry individuals): effect allele T (raising); 0.0399 [0.03-0.049] unit increase; P 2e-16. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs1046896",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs1046896",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs1552224",
  "gene": "ARAP1",
  "variant_name": "ARAP1 locus",
  "effect_allele": "A",
  "impact": "ARAP1 A — higher odds of type 2 diabetes in population studies",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs1552224 sits at the ARAP1 locus (GRCh38 11:72722053). In genome-wide association studies of East Asian and European-ancestry cohorts, the A allele is associated with higher odds of type 2 diabetes. This is a common, small-effect, population-level association; it does not diagnose type 2 diabetes or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of type 2 diabetes",
   "a personal type 2 diabetes prediction from one variant"
  ],
  "confirm_with": [
   "fasting glucose",
   "HbA1c"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs1552224 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90013693 and GCST000712, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "OR",
    "estimate": 1.14,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Type 2 diabetes (odds ratio per allele)",
    "population": "8,130 European ancestry cases, 38,987 European ancestry controls",
    "source_pmid": "20581827",
    "verification_status": "unverified",
    "ci_low": 1.11,
    "ci_high": 1.17
   }
  ],
  "sources": [
   {
    "name": "Twelve type 2 diabetes susceptibility loci identified through large-scale association analysis.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/20581827/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST000712 (European ancestry; 8,130 European ancestry cases, 38,987 European ancestry controls): effect allele A (raising); 1.14 [1.11-1.17]; P 1e-22. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Large-scale genome-wide association study in a Japanese population identifies novel susceptibility loci across different diseases.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/32514122/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90013693 (East Asian ancestry; 40,250 Japanese ancestry cases, 170,615 Japanese ancestry controls): effect allele C (complement partner of the raising allele); 0.8700702 [0.834060832-0.907634201]; P 1e-10. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs1552224",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs1552224",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ],
  "clinical_actionability": {
   "level": "none_established",
   "basis": "Common-variant association; standard screening and care do not depend on this genotype"
  }
 },
 {
  "rsid": "rs1799884",
  "gene": "GCK",
  "variant_name": "GCK locus",
  "effect_allele": "T",
  "impact": "GCK T — associated with higher HbA1c (a blood glucose measure)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs1799884 sits at the GCK locus (GRCh38 7:44189469). In genome-wide association studies of East Asian and European-ancestry cohorts, the T allele is associated with higher HbA1c (a blood glucose measure). This is a common, small-effect, population-level association; it does not diagnose diabetes, prediabetes or monogenic GCK diabetes or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of diabetes, prediabetes or monogenic GCK diabetes",
   "a personal HbA1c (a blood glucose measure) prediction from one variant"
  ],
  "confirm_with": [
   "HbA1c",
   "fasting glucose"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs1799884 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); T is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90002243 and GCST000803, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.04,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HbA1c (a blood glucose measure) (per-allele difference, GWAS Catalog unit: %; source paper not re-read)",
    "population": "up to 46,368 European ancestry individuals",
    "source_pmid": "20858683",
    "verification_status": "unverified",
    "ci_low": 0.03,
    "ci_high": 0.05
   }
  ],
  "sources": [
   {
    "name": "Common variants at 10 genomic loci influence hemoglobin A₁(C) levels via glycemic and nonglycemic pathways.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/20858683/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST000803 (European ancestry; up to 46,368 European ancestry individuals): effect allele T (raising); 0.04 [0.03-0.05] % increase; P 1e-20. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "The trans-ancestral genomic architecture of glycemic traits.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/34059833/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90002243 (East Asian ancestry; 33,307 East Asian ancestry individuals): effect allele T (raising); 0.0333 [0.027-0.04] unit increase; P 2e-23. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs1799884",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs1799884",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs3101336",
  "gene": "LINC02796",
  "variant_name": "NEGR1 region (Ensembl: intron variant; GWAS Catalog label LINC02796)",
  "effect_allele": "C",
  "impact": "LINC02796 C — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs3101336 sits at the NEGR1 region (Ensembl: intron variant; GWAS Catalog label LINC02796) (GRCh38 1:72285502). In genome-wide association studies of East Asian and European-ancestry cohorts, the C allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs3101336 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004904 and GCST009004, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0254,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "806,834 European ancestry individuals",
    "source_pmid": "30239722",
    "verification_status": "unverified",
    "ci_low": 0.022,
    "ci_high": 0.029
   }
  ],
  "sources": [
   {
    "name": "Meta-analysis of genome-wide association studies for body fat distribution in 694 649 individuals of European ancestry.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30239722/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST009004 (European ancestry; 806,834 European ancestry individuals): effect allele T (complement partner of the raising allele); 0.0254 [0.022-0.029] unit decrease; P 5e-54. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association study identifies 112 new loci for body mass index in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28892062/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004904 (East Asian ancestry; up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry m): effect allele C (raising); 0.032 [0.026-0.038] unit increase; P 1e-29. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs3101336",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs3101336",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs3817334",
  "gene": "MTCH2",
  "variant_name": "MTCH2 locus",
  "effect_allele": "T",
  "impact": "MTCH2 T — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs3817334 sits at the MTCH2 locus (GRCh38 11:47629441). In genome-wide association studies of East Asian and European-ancestry cohorts, the T allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs3817334 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); T is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004904 and GCST90255621, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0257,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "1,122,049 European ancestry individuals",
    "source_pmid": "36581621",
    "verification_status": "unverified",
    "ci_low": 0.023,
    "ci_high": 0.028
   }
  ],
  "sources": [
   {
    "name": "Genomics and phenomics of body mass index reveals a complex disease network.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/36581621/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90255621 (European ancestry; 1,122,049 European ancestry individuals): effect allele C (complement partner of the raising allele); 0.0257 [0.023-0.028] unit decrease; P 1e-78. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association study identifies 112 new loci for body mass index in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28892062/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004904 (East Asian ancestry; up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry m): effect allele T (raising); 0.025 [0.021-0.029] unit increase; P 1e-24. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs3817334",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs3817334",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs4737009",
  "gene": "ANK1",
  "variant_name": "ANK1 locus",
  "effect_allele": "A",
  "impact": "ANK1 A — associated with higher HbA1c (a blood glucose measure)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs4737009 sits at the ANK1 locus (GRCh38 8:41772887). In genome-wide association studies of East Asian and European-ancestry cohorts, the A allele is associated with higher HbA1c (a blood glucose measure). This is a common, small-effect, population-level association; it does not diagnose diabetes, prediabetes or a red-cell disorder or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of diabetes, prediabetes or a red-cell disorder",
   "a personal HbA1c (a blood glucose measure) prediction from one variant"
  ],
  "confirm_with": [
   "fasting glucose",
   "HbA1c",
   "blood count"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs4737009 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90002243 and GCST007954, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0212,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HbA1c (a blood glucose measure) (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "88,355 European ancestry individuals",
    "source_pmid": "28898252",
    "verification_status": "unverified",
    "ci_low": 0.017,
    "ci_high": 0.025
   }
  ],
  "sources": [
   {
    "name": "Impact of common genetic determinants of Hemoglobin A1c on type 2 diabetes risk and diagnosis in ancestrally diverse populations: A transethnic genome-wide meta-analysis.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28898252/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST007954 (European ancestry; 88,355 European ancestry individuals): effect allele A (raising); 0.0212 [0.017-0.025] unit increase; P 4e-27. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "The trans-ancestral genomic architecture of glycemic traits.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/34059833/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90002243 (East Asian ancestry; 33,307 East Asian ancestry individuals): effect allele A (raising); 0.022 [0.017-0.027] unit increase; P 2e-16. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs4737009",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs4737009",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs7138803",
  "gene": "BCDIN3D - RPL35AP28",
  "variant_name": "FAIM2/BCDIN3D region (GWAS Catalog label)",
  "effect_allele": "A",
  "impact": "BCDIN3D - RPL35AP28 A — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs7138803 sits at the FAIM2/BCDIN3D region (GWAS Catalog label) (GRCh38 12:49853685). In genome-wide association studies of East Asian and European-ancestry cohorts, the A allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs7138803 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004904 and GCST90255621, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0271,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "1,122,049 European ancestry individuals",
    "source_pmid": "36581621",
    "verification_status": "unverified",
    "ci_low": 0.025,
    "ci_high": 0.03
   }
  ],
  "sources": [
   {
    "name": "Genomics and phenomics of body mass index reveals a complex disease network.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/36581621/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90255621 (European ancestry; 1,122,049 European ancestry individuals): effect allele G (complement partner of the raising allele); 0.0271 [0.025-0.03] unit decrease; P 4e-90. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association study identifies 112 new loci for body mass index in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28892062/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004904 (East Asian ancestry; up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry m): effect allele A (raising); 0.023 [0.019-0.027] unit increase; P 2e-21. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs7138803",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs7138803",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs10182181",
  "gene": "ADCY3 - DNAJC27",
  "variant_name": "ADCY3 region (GWAS Catalog label)",
  "effect_allele": "G",
  "impact": "ADCY3 - DNAJC27 G — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs10182181 sits at the ADCY3 region (GWAS Catalog label) (GRCh38 2:24927427). In genome-wide association studies of East Asian and European-ancestry cohorts, the G allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs10182181 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90662887 and GCST006802, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.033,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "29,925 British ancestry cases, 89,763 British ancestry controls",
    "source_pmid": "26961502",
    "verification_status": "unverified",
    "ci_low": 0.025,
    "ci_high": 0.041
   }
  ],
  "sources": [
   {
    "name": "PMID 26961502",
    "url": "https://pubmed.ncbi.nlm.nih.gov/26961502/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST006802 (European ancestry; 29,925 British ancestry cases, 89,763 British ancestry controls): effect allele G (raising); 0.033 [0.025-0.041] unit increase; P 6e-16. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association studies in a large Korean cohort identify quantitative trait loci for 36 traits and illuminate their genetic architectures.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90662887 (East Asian ancestry; 153,950 Korean ancestry individuals): effect allele G (raising); 0.0410271 [0.034-0.048] unit increase; P 3e-34. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs10182181",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs10182181",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs10968576",
  "gene": "LINGO2",
  "variant_name": "LINGO2 locus",
  "effect_allele": "G",
  "impact": "LINGO2 G — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs10968576 sits at the LINGO2 locus (GRCh38 9:28414341). In genome-wide association studies of African/African American and European-ancestry cohorts, the G allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs10968576 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90475158 and GCST000830, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.11,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: kg/m2; source paper not re-read)",
    "population": "Up to 123,865 European ancestry individuals",
    "source_pmid": "20935630",
    "verification_status": "unverified",
    "ci_low": 0.07,
    "ci_high": 0.15
   }
  ],
  "sources": [
   {
    "name": "PMID 20935630",
    "url": "https://pubmed.ncbi.nlm.nih.gov/20935630/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST000830 (European ancestry; Up to 123,865 European ancestry individuals): effect allele G (raising); 0.11 [0.07-0.15] kg/m2 increase; P 3e-13. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475158 (African/African American ancestry; 118,992 African American or Afro-Caribbean individuals): effect allele A (complement partner of the raising allele); 0.04496 [0.033-0.057] unit decrease; P 3e-13. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs10968576",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs10968576",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs11257655",
  "gene": "CDC123 - RN7SL198P",
  "variant_name": "CDC123/CAMK1D region (GWAS Catalog label)",
  "effect_allele": "T",
  "impact": "CDC123 - RN7SL198P T — associated with higher fasting glucose",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs11257655 sits at the CDC123/CAMK1D region (GWAS Catalog label) (GRCh38 10:12265895). In genome-wide association studies of African/African American and European-ancestry cohorts, the T allele is associated with higher fasting glucose. This is a common, small-effect, population-level association; it does not diagnose diabetes or prediabetes or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of diabetes or prediabetes",
   "a personal fasting glucose prediction from one variant"
  ],
  "confirm_with": [
   "fasting glucose",
   "HbA1c"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs11257655 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); T is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90475331 and GCST90271557, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0032,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Fasting glucose (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "458,862 European ancestry individuals",
    "source_pmid": "37679419",
    "verification_status": "unverified",
    "ci_low": 0.0025,
    "ci_high": 0.0039
   }
  ],
  "sources": [
   {
    "name": "PMID 37679419",
    "url": "https://pubmed.ncbi.nlm.nih.gov/37679419/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90271557 (European ancestry; 458,862 European ancestry individuals): effect allele T (raising); 0.0032 [0.0025-0.0039] unit increase; P 2e-18. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475331 (African/African American ancestry; 118,233 African American or Afro-Caribbean individuals): effect allele C (complement partner of the raising allele); 0.04741 [0.036-0.059] unit decrease; P 3e-15. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs11257655",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs11257655",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs12429545",
  "gene": "ZNF646P1 - LINC00558",
  "variant_name": "intergenic locus (GWAS Catalog label)",
  "effect_allele": "A",
  "impact": "ZNF646P1 - LINC00558 A — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs12429545 sits at the intergenic locus (GWAS Catalog label) (GRCh38 13:53528071). In genome-wide association studies of East Asian and European-ancestry cohorts, the A allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs12429545 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004904 and GCST90475153, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0623,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "424,231 European ancestry individuals",
    "source_pmid": "39024449",
    "verification_status": "unverified",
    "ci_low": 0.054,
    "ci_high": 0.071
   }
  ],
  "sources": [
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475153 (European ancestry; 424,231 European ancestry individuals): effect allele G (complement partner of the raising allele); 0.06233 [0.054-0.071] unit decrease; P 5e-48. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association study identifies 112 new loci for body mass index in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28892062/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004904 (East Asian ancestry; up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry m): effect allele A (raising); 0.032 [0.026-0.038] unit increase; P 1e-24. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs12429545",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs12429545",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs12454712",
  "gene": "BCL2",
  "variant_name": "BCL2 locus",
  "effect_allele": "C",
  "impact": "BCL2 C — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs12454712 sits at the BCL2 locus (GRCh38 18:63178651). In genome-wide association studies of East Asian and European-ancestry cohorts, the C allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs12454712 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004904 and GCST90475153, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0321,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "424,231 European ancestry individuals",
    "source_pmid": "39024449",
    "verification_status": "unverified",
    "ci_low": 0.026,
    "ci_high": 0.038
   }
  ],
  "sources": [
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475153 (European ancestry; 424,231 European ancestry individuals): effect allele T (complement partner of the raising allele); 0.03207 [0.026-0.038] unit decrease; P 1e-26. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association study identifies 112 new loci for body mass index in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28892062/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004904 (East Asian ancestry; up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry m): effect allele C (raising); 0.018 [0.012-0.024] unit increase; P 3e-11. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs12454712",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs12454712",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs12578595",
  "gene": "RN7SKP15 - PTHLH",
  "variant_name": "PTHLH region (GWAS Catalog label)",
  "effect_allele": "C",
  "impact": "RN7SKP15 - PTHLH C — higher odds of type 2 diabetes in population studies",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs12578595 sits at the PTHLH region (GWAS Catalog label) (GRCh38 12:27812063). In genome-wide association studies of East Asian and European-ancestry cohorts, the C allele is associated with higher odds of type 2 diabetes. This is a common, small-effect, population-level association; it does not diagnose type 2 diabetes or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of type 2 diabetes",
   "a personal type 2 diabetes prediction from one variant"
  ],
  "confirm_with": [
   "fasting glucose",
   "HbA1c"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs12578595 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90013693 and GCST90132184, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.074,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Type 2 diabetes (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "251,740 European ancestry individuals",
    "source_pmid": "35551307",
    "verification_status": "unverified",
    "ci_low": 0.058,
    "ci_high": 0.09
   }
  ],
  "sources": [
   {
    "name": "Multi-ancestry genetic study of type 2 diabetes highlights the power of diverse populations for discovery and translation.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/35551307/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90132184 (European ancestry; 251,740 European ancestry individuals): effect allele C (raising); 0.074 [0.058-0.09] unit increase; P 3e-20. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Large-scale genome-wide association study in a Japanese population identifies novel susceptibility loci across different diseases.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/32514122/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90013693 (East Asian ancestry; 40,250 Japanese ancestry cases, 170,615 Japanese ancestry controls): effect allele T (complement partner of the raising allele); 0.9333884 [0.917287373-0.949772025]; P 8e-15. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs12578595",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs12578595",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ],
  "clinical_actionability": {
   "level": "none_established",
   "basis": "Common-variant association; standard screening and care do not depend on this genotype"
  }
 },
 {
  "rsid": "rs13021737",
  "gene": "LINC01875 - TMEM18",
  "variant_name": "TMEM18 region (GWAS Catalog label)",
  "effect_allele": "G",
  "impact": "LINC01875 - TMEM18 G — associated with higher body mass index",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs13021737 sits at the TMEM18 region (GWAS Catalog label) (GRCh38 2:632348). In genome-wide association studies of East Asian and European-ancestry cohorts, the G allele is associated with higher body mass index. This is a common, small-effect, population-level association; it does not diagnose obesity or any weight-related condition or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of obesity or any weight-related condition",
   "a personal body mass index prediction from one variant"
  ],
  "confirm_with": [
   "measured weight and height",
   "waist circumference"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs13021737 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004904 and GCST009004, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0578,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Body mass index (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "806,834 European ancestry individuals",
    "source_pmid": "30239722",
    "verification_status": "unverified",
    "ci_low": 0.054,
    "ci_high": 0.062
   }
  ],
  "sources": [
   {
    "name": "Meta-analysis of genome-wide association studies for body fat distribution in 694 649 individuals of European ancestry.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30239722/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST009004 (European ancestry; 806,834 European ancestry individuals): effect allele A (complement partner of the raising allele); 0.0578 [0.054-0.062] unit decrease; P 3e-161. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association study identifies 112 new loci for body mass index in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28892062/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004904 (East Asian ancestry; up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry m): effect allele G (raising); 0.057 [0.051-0.063] unit increase; P 4e-65. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs13021737",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs13021737",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 }
]
```

### 6.2 `cardiovascular` (15 rows)

```json
[
 {
  "rsid": "rs676210",
  "gene": "APOB",
  "variant_name": "APOB locus (Ensembl: missense variant)",
  "effect_allele": "A",
  "impact": "APOB A — associated with higher HDL cholesterol and triglycerides",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs676210 sits at the APOB locus (Ensembl: missense variant) (GRCh38 2:21008652). In genome-wide association studies of African/African American and European-ancestry cohorts, the A allele is associated with higher HDL cholesterol and triglycerides. This is a common, small-effect, population-level association; it does not diagnose familial hypobetalipoproteinemia or any APOB disorder or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of familial hypobetalipoproteinemia or any APOB disorder",
   "a personal HDL cholesterol and triglycerides prediction from one variant"
  ],
  "confirm_with": [
   "fasting lipid panel",
   "ApoB"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs676210 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90475351 and GCST90239652, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0605,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HDL cholesterol and triglycerides (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "1,320,016 European ancestry individuals",
    "source_pmid": "34887591",
    "verification_status": "unverified",
    "ci_low": 0.057,
    "ci_high": 0.064
   }
  ],
  "sources": [
   {
    "name": "The power of genetic diversity in genome-wide association studies of lipids.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/34887591/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90239652 (European ancestry; 1,320,016 European ancestry individuals): effect allele A (raising); 0.0604574 [0.057-0.064] unit increase; P 5e-168. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475351 (African/African American ancestry; 113,085 African American or Afro-Caribbean individuals): effect allele G (complement partner of the raising allele); 0.05894 [0.047-0.071] unit decrease; P 5e-22. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs676210",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs676210",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs880315",
  "gene": "CASZ1",
  "variant_name": "CASZ1 locus",
  "effect_allele": "C",
  "impact": "CASZ1 C — associated with higher diastolic blood pressure",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs880315 sits at the CASZ1 locus (GRCh38 1:10736809). In genome-wide association studies of East Asian and European-ancestry cohorts, the C allele is associated with higher diastolic blood pressure. This is a common, small-effect, population-level association; it does not diagnose hypertension or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of hypertension",
   "a personal diastolic blood pressure prediction from one variant"
  ],
  "confirm_with": [
   "repeated blood-pressure measurements"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs880315 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90335164 and GCST90475255, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0352,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Diastolic blood pressure (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "425,743 European ancestry individuals",
    "source_pmid": "39024449",
    "verification_status": "unverified",
    "ci_low": 0.03,
    "ci_high": 0.04
   }
  ],
  "sources": [
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475255 (European ancestry; 425,743 European ancestry individuals): effect allele T (complement partner of the raising allele); 0.03522 [0.03-0.04] unit decrease; P 4e-43. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Causal relevance of different blood pressure traits on risk of cardiovascular diseases: GWAS and Mendelian randomisation in 100,000 Chinese adults.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39048560/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90335164 (East Asian ancestry; 100,453 Chinese Han ancestry individuals): effect allele C (raising); 0.5285 [0.42-0.64] unit increase; P 2e-21. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs880315",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs880315",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs883079",
  "gene": "TBX5",
  "variant_name": "TBX5 locus",
  "effect_allele": "T",
  "impact": "TBX5 T — higher odds of atrial fibrillation in population studies",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs883079 sits at the TBX5 locus (GRCh38 12:114355435). In genome-wide association studies of East Asian and European-ancestry cohorts, the T allele is associated with higher odds of atrial fibrillation. This is a common, small-effect, population-level association; it does not diagnose atrial fibrillation or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of atrial fibrillation",
   "a personal atrial fibrillation prediction from one variant"
  ],
  "confirm_with": [
   "ECG or rhythm monitoring when symptomatic"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs883079 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); T is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST004373 and GCST006414, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "OR",
    "estimate": 1.1,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Atrial fibrillation (odds ratio per allele)",
    "population": "60,620 European ancestry cases, 970,216 European ancestry controls",
    "source_pmid": "30061737",
    "verification_status": "unverified",
    "ci_low": 1.09,
    "ci_high": 1.12
   }
  ],
  "sources": [
   {
    "name": "Biobank-driven genomic discovery yields new insight into atrial fibrillation biology.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30061737/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST006414 (European ancestry; 60,620 European ancestry cases, 970,216 European ancestry controls): effect allele T (raising); 1.1 [1.09-1.12]; P 3e-40. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Identification of six new genetic loci associated with atrial fibrillation in the Japanese population.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28416822/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004373 (East Asian ancestry; 8,180 Japanese ancestry cases, 28,612 Japanese ancestry controls): effect allele T (raising); 1.184 [1.134-1.236]; P 5e-15. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs883079",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs883079",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ],
  "clinical_actionability": {
   "level": "none_established",
   "basis": "Common-variant association; standard screening and care do not depend on this genotype"
  }
 },
 {
  "rsid": "rs1173771",
  "gene": "NPR3 - LINC02120",
  "variant_name": "NPR3 region (GWAS Catalog label)",
  "effect_allele": "G",
  "impact": "NPR3 - LINC02120 G — associated with higher systolic blood pressure",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs1173771 sits at the NPR3 region (GWAS Catalog label) (GRCh38 5:32814922). In genome-wide association studies of East Asian and European-ancestry cohorts, the G allele is associated with higher systolic blood pressure. This is a common, small-effect, population-level association; it does not diagnose hypertension or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of hypertension",
   "a personal systolic blood pressure prediction from one variant"
  ],
  "confirm_with": [
   "repeated blood-pressure measurements"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs1173771 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST007703 and GCST001227, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.504,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Systolic blood pressure (per-allele difference, GWAS Catalog unit: mmHg; source paper not re-read)",
    "population": "69,395 European ancestry individuals",
    "source_pmid": "21909115",
    "verification_status": "unverified"
   }
  ],
  "sources": [
   {
    "name": "Genetic variants in novel pathways influence blood pressure and cardiovascular disease risk.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/21909115/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST001227 (European ancestry; 69,395 European ancestry individuals): effect allele G (raising); 0.504 [NR] mmHg increase; P 2e-16. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Interethnic analyses of blood pressure loci in populations of East Asian and European descent.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30487518/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST007703 (East Asian ancestry; 130,777 Japanese ancestry individuals): effect allele A (complement partner of the raising allele); 0.4162 [0.27-0.56] unit decrease; P 4e-08. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs1173771",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs1173771",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs1327235",
  "gene": "LINC02871",
  "variant_name": "intergenic locus near JAG1 (GWAS Catalog label LINC02871)",
  "effect_allele": "G",
  "impact": "LINC02871 G — associated with higher diastolic blood pressure",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs1327235 sits at the intergenic locus near JAG1 (GWAS Catalog label LINC02871) (GRCh38 20:10988382). In genome-wide association studies of East Asian and European-ancestry cohorts, the G allele is associated with higher diastolic blood pressure. This is a common, small-effect, population-level association; it does not diagnose hypertension or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of hypertension",
   "a personal diastolic blood pressure prediction from one variant"
  ],
  "confirm_with": [
   "repeated blood-pressure measurements"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs1327235 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST007704 and GCST006258, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.308,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Diastolic blood pressure (per-allele difference, GWAS Catalog unit: mm Hg; source paper not re-read)",
    "population": "up to 201,529 European ancestry individuals",
    "source_pmid": "27618452",
    "verification_status": "unverified",
    "ci_low": 0.24,
    "ci_high": 0.38
   }
  ],
  "sources": [
   {
    "name": "PMID 27618452",
    "url": "https://pubmed.ncbi.nlm.nih.gov/27618452/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST006258 (European ancestry; up to 201,529 European ancestry individuals): effect allele A (complement partner of the raising allele); 0.308 [0.24-0.38] mm Hg decrease; P 2e-17. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Interethnic analyses of blood pressure loci in populations of East Asian and European descent.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30487518/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST007704 (East Asian ancestry; 130,777 Japanese ancestry individuals): effect allele A (complement partner of the raising allele); 0.2736 [0.18-0.37] unit decrease; P 1e-08. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs1327235",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs1327235",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs1883025",
  "gene": "ABCA1",
  "variant_name": "ABCA1 locus",
  "effect_allele": "C",
  "impact": "ABCA1 C — associated with higher HDL cholesterol",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs1883025 sits at the ABCA1 locus (GRCh38 9:104902020). In genome-wide association studies of East Asian and European-ancestry cohorts, the C allele is associated with higher HDL cholesterol. This is a common, small-effect, population-level association; it does not diagnose a lipid disorder or cardiovascular risk or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of a lipid disorder or cardiovascular risk",
   "a personal HDL cholesterol prediction from one variant"
  ],
  "confirm_with": [
   "fasting lipid panel (HDL-C)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs1883025 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90018736 and GCST002223, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.07,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HDL cholesterol (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "94,595 European ancestry individuals",
    "source_pmid": "24097068",
    "verification_status": "unverified"
   }
  ],
  "sources": [
   {
    "name": "Discovery and refinement of loci associated with lipid levels.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/24097068/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST002223 (European ancestry; 94,595 European ancestry individuals): effect allele T (complement partner of the raising allele); 0.07 [NR] unit decrease; P 2e-65. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "A cross-population atlas of genetic associations for 220 human phenotypes.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/34594039/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90018736 (East Asian ancestry; 74,970 East Asian ancestry individuals): effect allele T (complement partner of the raising allele); 0.100492 [0.09-0.111] unit decrease; P 9e-83. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs1883025",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs1883025",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs2066865",
  "gene": "FGG",
  "variant_name": "FGA/FGG fibrinogen locus",
  "effect_allele": "A",
  "impact": "FGG A — higher odds of venous thromboembolism in population studies",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs2066865 sits at the FGA/FGG fibrinogen locus (GRCh38 4:154604124). In genome-wide association studies of African/African American and European-ancestry cohorts, the A allele is associated with higher odds of venous thromboembolism. This is a common, small-effect, population-level association; it does not diagnose venous thromboembolism or any clotting disorder or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of venous thromboembolism or any clotting disorder",
   "a personal venous thromboembolism prediction from one variant"
  ],
  "confirm_with": [
   "clinical assessment of clotting history"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs2066865 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90475945 and GCST002808, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "OR",
    "estimate": 1.24,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Venous thromboembolism (odds ratio per allele)",
    "population": "7,507 European ancestry cases, 52,632 European ancestry controls",
    "source_pmid": "25772935",
    "verification_status": "unverified",
    "ci_low": 1.18,
    "ci_high": 1.31
   }
  ],
  "sources": [
   {
    "name": "PMID 25772935",
    "url": "https://pubmed.ncbi.nlm.nih.gov/25772935/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST002808 (European ancestry; 7,507 European ancestry cases, 52,632 European ancestry controls): effect allele A (raising); 1.24 [1.18-1.31]; P 1e-16. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475945 (African/African American ancestry; 3,545 African American or Afro-Caribbean cases, 117,335 African Americ): effect allele G (complement partner of the raising allele); 0.2089 [0.16-0.26] unit decrease; P 1e-15. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs2066865",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs2066865",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ],
  "clinical_actionability": {
   "level": "none_established",
   "basis": "Common-variant association; standard screening and care do not depend on this genotype"
  }
 },
 {
  "rsid": "rs2068888",
  "gene": "CYP26A1",
  "variant_name": "CYP26A1 locus",
  "effect_allele": "G",
  "impact": "CYP26A1 G — associated with higher fasting triglycerides",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs2068888 sits at the CYP26A1 locus (GRCh38 10:93079885). In genome-wide association studies of East Asian and European-ancestry cohorts, the G allele is associated with higher fasting triglycerides. This is a common, small-effect, population-level association; it does not diagnose hypertriglyceridemia or lipid disorders or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of hypertriglyceridemia or lipid disorders",
   "a personal fasting triglycerides prediction from one variant"
  ],
  "confirm_with": [
   "fasting lipid panel (triglycerides)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs2068888 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90662857 and GCST90476435, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0533,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Fasting triglycerides (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "391,626 European ancestry individuals",
    "source_pmid": "39024449",
    "verification_status": "unverified",
    "ci_low": 0.048,
    "ci_high": 0.059
   }
  ],
  "sources": [
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90476435 (European ancestry; 391,626 European ancestry individuals): effect allele G (raising); 0.05334 [0.048-0.059] unit increase; P 3e-80. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association studies in a large Korean cohort identify quantitative trait loci for 36 traits and illuminate their genetic architectures.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90662857 (East Asian ancestry; 153,950 Korean ancestry individuals): effect allele G (raising); 0.0414625 [0.034-0.049] unit increase; P 3e-28. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs2068888",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs2068888",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs2954038",
  "gene": "TRIB1AL",
  "variant_name": "TRIB1 region (GWAS Catalog label TRIB1AL)",
  "effect_allele": "A",
  "impact": "TRIB1AL A — associated with higher HDL cholesterol",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs2954038 sits at the TRIB1 region (GWAS Catalog label TRIB1AL) (GRCh38 8:125495147). In genome-wide association studies of East Asian and European-ancestry cohorts, the A allele is associated with higher HDL cholesterol. This is a common, small-effect, population-level association; it does not diagnose a lipid disorder or cardiovascular risk or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of a lipid disorder or cardiovascular risk",
   "a personal HDL cholesterol prediction from one variant"
  ],
  "confirm_with": [
   "fasting lipid panel (HDL-C, triglycerides)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs2954038 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90662858 and GCST90475356, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0927,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HDL cholesterol (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "404,121 European ancestry individuals",
    "source_pmid": "39024449",
    "verification_status": "unverified",
    "ci_low": 0.087,
    "ci_high": 0.099
   }
  ],
  "sources": [
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475356 (European ancestry; 404,121 European ancestry individuals): effect allele C (complement partner of the raising allele); 0.09272 [0.087-0.099] unit decrease; P 2e-197. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association studies in a large Korean cohort identify quantitative trait loci for 36 traits and illuminate their genetic architectures.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90662858 (East Asian ancestry; 153,950 Korean ancestry individuals): effect allele C (complement partner of the raising allele); 0.0351565 [0.028-0.042] unit decrease; P 4e-21. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs2954038",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs2954038",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs4846914",
  "gene": "GALNT2",
  "variant_name": "GALNT2 locus",
  "effect_allele": "A",
  "impact": "GALNT2 A — associated with higher HDL cholesterol",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs4846914 sits at the GALNT2 locus (GRCh38 1:230159944). In genome-wide association studies of Hispanic/Latino and European-ancestry cohorts, the A allele is associated with higher HDL cholesterol. This is a common, small-effect, population-level association; it does not diagnose a lipid disorder or cardiovascular risk or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of a lipid disorder or cardiovascular risk",
   "a personal HDL cholesterol prediction from one variant"
  ],
  "confirm_with": [
   "fasting lipid panel (HDL-C)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs4846914 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90528076 and GCST002223, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.048,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HDL cholesterol (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "94,595 European ancestry individuals",
    "source_pmid": "24097068",
    "verification_status": "unverified"
   }
  ],
  "sources": [
   {
    "name": "Discovery and refinement of loci associated with lipid levels.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/24097068/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST002223 (European ancestry; 94,595 European ancestry individuals): effect allele G (complement partner of the raising allele); 0.048 [NR] unit decrease; P 4e-41. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Large-scale multi-omics analyses in Hispanic/Latino populations identify genes for cardiometabolic traits.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/40210677/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90528076 (Hispanic/Latino ancestry; 62,138 Hispanic or Latino individuals): effect allele G (complement partner of the raising allele); 0.0329689 [0.016-0.05] unit decrease; P 1e-09. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs4846914",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs4846914",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs6021247",
  "gene": "NFATC2",
  "variant_name": "NFATC2 locus",
  "effect_allele": "A",
  "impact": "NFATC2 A — associated with higher systolic blood pressure",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs6021247 sits at the NFATC2 locus (GRCh38 20:51492442). In genome-wide association studies of East Asian and European-ancestry cohorts, the A allele is associated with higher systolic blood pressure. This is a common, small-effect, population-level association; it does not diagnose hypertension or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of hypertension",
   "a personal systolic blood pressure prediction from one variant"
  ],
  "confirm_with": [
   "repeated blood-pressure measurements"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs6021247 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90335163 and GCST006624, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.2041,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Systolic blood pressure (per-allele difference, GWAS Catalog unit: mmHg; source paper not re-read)",
    "population": "757,601 European ancestry individuals",
    "source_pmid": "30224653",
    "verification_status": "unverified",
    "ci_low": 0.16,
    "ci_high": 0.25
   }
  ],
  "sources": [
   {
    "name": "Genetic analysis of over 1 million people identifies 535 new loci associated with blood pressure traits.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30224653/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST006624 (European ancestry; 757,601 European ancestry individuals): effect allele A (raising); 0.2041 [0.16-0.25] mmHg increase; P 4e-17. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Causal relevance of different blood pressure traits on risk of cardiovascular diseases: GWAS and Mendelian randomisation in 100,000 Chinese adults.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39048560/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90335163 (East Asian ancestry; 100,453 Chinese Han ancestry individuals): effect allele A (raising); 0.7005 [0.52-0.88] unit increase; P 1e-13. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs6021247",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs6021247",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs9958734",
  "gene": "LIPG",
  "variant_name": "LIPG locus",
  "effect_allele": "C",
  "impact": "LIPG C — associated with higher HDL cholesterol",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs9958734 sits at the LIPG locus (GRCh38 18:49592028). In genome-wide association studies of East Asian and South Asian-ancestry cohorts, the C allele is associated with higher HDL cholesterol. This is a common, small-effect, population-level association; it does not diagnose a lipid disorder or cardiovascular risk or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of a lipid disorder or cardiovascular risk",
   "a personal HDL cholesterol prediction from one variant"
  ],
  "confirm_with": [
   "fasting lipid panel (HDL-C)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs9958734 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90662858 and GCST90448615, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.116,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "HDL cholesterol (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "38,000 South Asian ancestry individuals",
    "source_pmid": "39414775",
    "verification_status": "unverified",
    "ci_low": 0.094,
    "ci_high": 0.138
   }
  ],
  "sources": [
   {
    "name": "Genetic architecture of routinely acquired blood tests in a British South Asian cohort.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39414775/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90448615 (South Asian ancestry; 38,000 South Asian ancestry individuals): effect allele C (raising); 0.116 [0.094-0.138] unit increase; P 5e-26. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association studies in a large Korean cohort identify quantitative trait loci for 36 traits and illuminate their genetic architectures.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90662858 (East Asian ancestry; 153,950 Korean ancestry individuals): effect allele C (raising); 0.0621461 [0.056-0.069] unit increase; P 4e-75. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs9958734",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs9958734",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs10128711",
  "gene": "SPTY2D1",
  "variant_name": "SPTY2D1 locus",
  "effect_allele": "C",
  "impact": "SPTY2D1 C — associated with higher total cholesterol",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs10128711 sits at the SPTY2D1 locus (GRCh38 11:18611437). In genome-wide association studies of East Asian and European-ancestry cohorts, the C allele is associated with higher total cholesterol. This is a common, small-effect, population-level association; it does not diagnose hypercholesterolemia or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of hypercholesterolemia",
   "a personal total cholesterol prediction from one variant"
  ],
  "confirm_with": [
   "fasting lipid panel (total cholesterol, LDL-C)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs10128711 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90662859 and GCST002221, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.031,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Total cholesterol (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "94,595 European ancestry individuals",
    "source_pmid": "24097068",
    "verification_status": "unverified"
   }
  ],
  "sources": [
   {
    "name": "Discovery and refinement of loci associated with lipid levels.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/24097068/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST002221 (European ancestry; 94,595 European ancestry individuals): effect allele T (complement partner of the raising allele); 0.031 [NR] unit decrease; P 1e-11. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association studies in a large Korean cohort identify quantitative trait loci for 36 traits and illuminate their genetic architectures.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90662859 (East Asian ancestry; 153,950 Korean ancestry individuals): effect allele C (raising); 0.0310386 [0.024-0.038] unit increase; P 1e-17. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs10128711",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs10128711",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs16986953",
  "gene": "LINC01808 - CISD1P1",
  "variant_name": "intergenic locus (GWAS Catalog label)",
  "effect_allele": "A",
  "impact": "LINC01808 - CISD1P1 A — higher odds of coronary artery disease in population studies",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs16986953 sits at the intergenic locus (GWAS Catalog label) (GRCh38 2:19742712). In genome-wide association studies of East Asian and European-ancestry cohorts, the A allele is associated with higher odds of coronary artery disease. This is a common, small-effect, population-level association; it does not diagnose coronary artery disease or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of coronary artery disease",
   "a personal coronary artery disease prediction from one variant"
  ],
  "confirm_with": [
   "lipid panel",
   "blood pressure",
   "clinical cardiovascular assessment"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs16986953 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); A is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90018657 and GCST90132314, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "OR",
    "estimate": 1.086,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Coronary artery disease (odds ratio per allele)",
    "population": "181,522 European ancestry, unknown cases, 984,168 European ancestry, unknown controls",
    "source_pmid": "36474045",
    "verification_status": "unverified",
    "ci_low": 1.067,
    "ci_high": 1.105
   }
  ],
  "sources": [
   {
    "name": "Discovery and systematic characterization of risk variants and genes for coronary artery disease in over a million participants.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/36474045/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90132314 (European ancestry; 181,522 European ancestry, unknown cases, 984,168 European ancestry, u): effect allele A (raising); 1.086 [1.067-1.105]; P 7e-20. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "A cross-population atlas of genetic associations for 220 human phenotypes.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/34594039/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90018657 (East Asian ancestry; 14,992 East Asian ancestry cases, 146,214 East Asian ancestry controls): effect allele A (raising); 0.0804001 [0.053-0.108] unit increase; P 1e-08. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs16986953",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs16986953",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ],
  "clinical_actionability": {
   "level": "none_established",
   "basis": "Common-variant association; standard screening and care do not depend on this genotype"
  }
 },
 {
  "rsid": "rs17477177",
  "gene": "CCDC71L - LINC02577",
  "variant_name": "intergenic locus (GWAS Catalog label)",
  "effect_allele": "C",
  "impact": "CCDC71L - LINC02577 C — associated with higher pulse pressure (a blood pressure measure)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs17477177 sits at the intergenic locus (GWAS Catalog label) (GRCh38 7:106771412). In genome-wide association studies of East Asian and European-ancestry cohorts, the C allele is associated with higher pulse pressure (a blood pressure measure). This is a common, small-effect, population-level association; it does not diagnose hypertension or arterial stiffness or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of hypertension or arterial stiffness",
   "a personal pulse pressure (a blood pressure measure) prediction from one variant"
  ],
  "confirm_with": [
   "repeated blood-pressure measurements"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs17477177 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); C is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST007705 and GCST004775, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.549,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Pulse pressure (a blood pressure measure) (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "150,134 European ancestry individuals",
    "source_pmid": "28739976",
    "verification_status": "unverified",
    "ci_low": 0.44,
    "ci_high": 0.66
   }
  ],
  "sources": [
   {
    "name": "Novel Blood Pressure Locus and Gene Discovery Using Genome-Wide Association Study and Expression Data Sets From Blood and the Kidney.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/28739976/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST004775 (European ancestry; 150,134 European ancestry individuals): effect allele C (raising); 0.549 [0.44-0.66] unit increase; P 4e-22. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Interethnic analyses of blood pressure loci in populations of East Asian and European descent.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30487518/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST007705 (East Asian ancestry; 130,777 Japanese ancestry individuals): effect allele T (complement partner of the raising allele); 0.5068 [0.34-0.67] unit decrease; P 1e-09. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs17477177",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs17477177",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 }
]
```

### 6.3 `kidney_fluid_electrolytes` (3 rows)

```json
[
 {
  "rsid": "rs1471633",
  "gene": "PDZK1",
  "variant_name": "PDZK1 locus",
  "effect_allele": "T",
  "impact": "PDZK1 T — associated with higher serum urate",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs1471633 sits at the PDZK1 locus (GRCh38 1:145711327). In genome-wide association studies of East Asian and European-ancestry cohorts, the T allele is associated with higher serum urate. This is a common, small-effect, population-level association; it does not diagnose gout or kidney disease or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of gout or kidney disease",
   "a personal serum urate prediction from one variant"
  ],
  "confirm_with": [
   "serum urate",
   "kidney function (eGFR)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "G",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs1471633 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); T is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST007725 and GCST011119, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0413,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Serum urate (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "454,183 European ancestry individuals",
    "source_pmid": "33356394",
    "verification_status": "unverified",
    "ci_low": 0.038,
    "ci_high": 0.045
   }
  ],
  "sources": [
   {
    "name": "Urate, Blood Pressure, and Cardiovascular Disease: Evidence From Mendelian Randomization and Meta-Analysis of Clinical Trials.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/33356394/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST011119 (European ancestry; 454,183 European ancestry individuals): effect allele T (raising); 0.0413 [0.038-0.045] unit increase; P 7e-114. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide meta-analysis identifies multiple novel loci associated with serum uric acid levels in Japanese individuals.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/30993211/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST007725 (East Asian ancestry; 121,745 Japanese ancestry individuals): effect allele T (raising); 0.0533 [0.039-0.067] unit increase; P 6e-14. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs1471633",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs1471633",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs9895661",
  "gene": "BCAS3",
  "variant_name": "BCAS3 locus",
  "effect_allele": "T",
  "impact": "BCAS3 T — associated with higher serum urate",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs9895661 sits at the BCAS3 locus (GRCh38 17:61379228). In genome-wide association studies of East Asian and European-ancestry cohorts, the T allele is associated with higher serum urate. This is a common, small-effect, population-level association; it does not diagnose gout or kidney disease or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of gout or kidney disease",
   "a personal serum urate prediction from one variant"
  ],
  "confirm_with": [
   "serum urate",
   "kidney function (eGFR)"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "C",
   "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs9895661 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); T is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST90662871 and GCST90455669, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0395,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Serum urate (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "630,117 European ancestry individuals",
    "source_pmid": "39406924",
    "verification_status": "unverified",
    "ci_low": 0.034,
    "ci_high": 0.045
   }
  ],
  "sources": [
   {
    "name": "A genome-wide association analysis reveals new pathogenic pathways in gout.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39406924/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90455669 (European ancestry; 630,117 European ancestry individuals): effect allele T (raising); 0.0395 [0.034-0.045] unit increase; P 2e-38. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Genome-wide association studies in a large Korean cohort identify quantitative trait loci for 36 traits and illuminate their genetic architectures.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/40436827/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90662871 (East Asian ancestry; 153,950 Korean ancestry individuals): effect allele C (complement partner of the raising allele); 0.0555049 [0.05-0.061] unit decrease; P 7e-78. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs9895661",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs9895661",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 },
 {
  "rsid": "rs17730281",
  "gene": "WDR72",
  "variant_name": "WDR72 locus (Ensembl: missense variant)",
  "effect_allele": "G",
  "impact": "WDR72 G — associated with higher kidney function (eGFR)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "rs17730281 sits at the WDR72 locus (Ensembl: missense variant) (GRCh38 15:53615751). In genome-wide association studies of East Asian and European-ancestry cohorts, the G allele is associated with higher kidney function (eGFR). This is a common, small-effect, population-level association; it does not diagnose chronic kidney disease or predict an individual result.",
  "do_not_claim": [
   "a diagnosis or exclusion of chronic kidney disease",
   "a personal kidney function (eGFR) prediction from one variant"
  ],
  "confirm_with": [
   "serum creatinine and eGFR",
   "urine albumin-to-creatinine ratio"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Common variant with a small per-allele effect; measured values, medications, age, sex, ancestry, lifestyle and the rest of the genome usually dominate the raw genotype.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
   "A",
   "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "NCBI dbSNP rs17730281 GRCh38.p14 forward alleles (global frequency >= 0.001; Ensembl release 116 gnomAD genomes agree); G is the curated effect allele, taken from the sign of the GWAS Catalog beta/OR in GCST001610 and GCST90475165, not from a reported risk allele",
  "effect_evidence": [
   {
    "measure": "beta",
    "estimate": 0.0409,
    "contrast": "per_copy",
    "inheritance_model": "additive",
    "phenotype": "Kidney function (eGFR) (per-allele difference, GWAS Catalog unit: unit; source paper not re-read)",
    "population": "418,647 European ancestry individuals",
    "source_pmid": "39024449",
    "verification_status": "unverified",
    "ci_low": 0.035,
    "ci_high": 0.046
   }
  ],
  "sources": [
   {
    "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST90475165 (European ancestry; 418,647 European ancestry individuals): effect allele G (raising); 0.04089 [0.035-0.046] unit increase; P 7e-49. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "Meta-analysis identifies multiple loci associated with kidney function-related traits in east Asian populations.",
    "url": "https://pubmed.ncbi.nlm.nih.gov/22797727/",
    "accessed": "2026-12-15",
    "evidence_type": "Peer-reviewed GWAS (record read from GWAS Catalog)",
    "conflict_of_interest": "See the publication for disclosures.",
    "notes": "GWAS Catalog GCST001610 (East Asian ancestry; 39,717 East Asian ancestry individuals): effect allele G (raising); 0.0051 [0.0035-0.0067] mg/dl increase; P 3e-11. The paper text was not re-read; this is the Catalog record."
   },
   {
    "name": "GWAS Catalog variant page for rs17730281",
    "url": "https://www.ebi.ac.uk/gwas/variants/rs17730281",
    "accessed": "2026-12-15",
    "evidence_type": "Curated database (GWAS Catalog)",
    "conflict_of_interest": "Not applicable (curated database).",
    "notes": "Lists every association for the variant; the two records above were chosen from the 2026-12-08 release file as the independent pair (different ancestry groups, different papers)."
   }
  ]
 }
]
```


## 7. `layperson_translations.json` entries (33)

Append to the `translations` array of both copies (mirror byte-identical). `direction` is `trait` or `risk`, as used by neighbouring entries.

```json
[
 {
  "rsid": "rs29941",
  "simpleImpact": "KCTD15 - SUNO1 G — associated with higher body mass index",
  "simpleMeaning": "In population studies the G allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "KCTD15 - SUNO1 G — higher body mass index",
  "signal": "G is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs676210",
  "simpleImpact": "APOB A — associated with higher HDL cholesterol and triglycerides",
  "simpleMeaning": "In population studies the A allele is associated with higher HDL cholesterol and triglycerides. The effect of one variant is small, and it does not diagnose familial hypobetalipoproteinemia or any APOB disorder or tell you your measured result.",
  "plainTitle": "APOB A — higher HDL cholesterol and triglycerides",
  "signal": "A is associated with higher HDL cholesterol and triglycerides in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs880315",
  "simpleImpact": "CASZ1 C — associated with higher diastolic blood pressure",
  "simpleMeaning": "In population studies the C allele is associated with higher diastolic blood pressure. The effect of one variant is small, and it does not diagnose hypertension or tell you your measured result.",
  "plainTitle": "CASZ1 C — higher diastolic blood pressure",
  "signal": "C is associated with higher diastolic blood pressure in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs883079",
  "simpleImpact": "TBX5 T — higher odds of atrial fibrillation in population studies",
  "simpleMeaning": "In population studies the T allele is associated with higher odds of atrial fibrillation. The effect of one variant is small, and it does not diagnose atrial fibrillation or predict whether you will develop it.",
  "plainTitle": "TBX5 T — higher odds of atrial fibrillation in studies",
  "signal": "T is associated with higher odds of atrial fibrillation in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "risk"
 },
 {
  "rsid": "rs1046896",
  "simpleImpact": "FN3KRP T — associated with higher HbA1c (a blood glucose measure)",
  "simpleMeaning": "In population studies the T allele is associated with higher HbA1c (a blood glucose measure). The effect of one variant is small, and it does not diagnose diabetes or prediabetes or tell you your measured result.",
  "plainTitle": "FN3KRP T — higher HbA1c (a blood glucose measure)",
  "signal": "T is associated with higher HbA1c (a blood glucose measure) in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs1173771",
  "simpleImpact": "NPR3 - LINC02120 G — associated with higher systolic blood pressure",
  "simpleMeaning": "In population studies the G allele is associated with higher systolic blood pressure. The effect of one variant is small, and it does not diagnose hypertension or tell you your measured result.",
  "plainTitle": "NPR3 - LINC02120 G — higher systolic blood pressure",
  "signal": "G is associated with higher systolic blood pressure in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs1327235",
  "simpleImpact": "LINC02871 G — associated with higher diastolic blood pressure",
  "simpleMeaning": "In population studies the G allele is associated with higher diastolic blood pressure. The effect of one variant is small, and it does not diagnose hypertension or tell you your measured result.",
  "plainTitle": "LINC02871 G — higher diastolic blood pressure",
  "signal": "G is associated with higher diastolic blood pressure in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs1471633",
  "simpleImpact": "PDZK1 T — associated with higher serum urate",
  "simpleMeaning": "In population studies the T allele is associated with higher serum urate. The effect of one variant is small, and it does not diagnose gout or kidney disease or tell you your measured result.",
  "plainTitle": "PDZK1 T — higher serum urate",
  "signal": "T is associated with higher serum urate in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs1552224",
  "simpleImpact": "ARAP1 A — higher odds of type 2 diabetes in population studies",
  "simpleMeaning": "In population studies the A allele is associated with higher odds of type 2 diabetes. The effect of one variant is small, and it does not diagnose type 2 diabetes or predict whether you will develop it.",
  "plainTitle": "ARAP1 A — higher odds of type 2 diabetes in studies",
  "signal": "A is associated with higher odds of type 2 diabetes in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "risk"
 },
 {
  "rsid": "rs1799884",
  "simpleImpact": "GCK T — associated with higher HbA1c (a blood glucose measure)",
  "simpleMeaning": "In population studies the T allele is associated with higher HbA1c (a blood glucose measure). The effect of one variant is small, and it does not diagnose diabetes, prediabetes or monogenic GCK diabetes or tell you your measured result.",
  "plainTitle": "GCK T — higher HbA1c (a blood glucose measure)",
  "signal": "T is associated with higher HbA1c (a blood glucose measure) in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs1883025",
  "simpleImpact": "ABCA1 C — associated with higher HDL cholesterol",
  "simpleMeaning": "In population studies the C allele is associated with higher HDL cholesterol. The effect of one variant is small, and it does not diagnose a lipid disorder or cardiovascular risk or tell you your measured result.",
  "plainTitle": "ABCA1 C — higher HDL cholesterol",
  "signal": "C is associated with higher HDL cholesterol in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs2066865",
  "simpleImpact": "FGG A — higher odds of venous thromboembolism in population studies",
  "simpleMeaning": "In population studies the A allele is associated with higher odds of venous thromboembolism. The effect of one variant is small, and it does not diagnose venous thromboembolism or any clotting disorder or predict whether you will develop it.",
  "plainTitle": "FGG A — higher odds of venous thromboembolism in studies",
  "signal": "A is associated with higher odds of venous thromboembolism in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "risk"
 },
 {
  "rsid": "rs2068888",
  "simpleImpact": "CYP26A1 G — associated with higher fasting triglycerides",
  "simpleMeaning": "In population studies the G allele is associated with higher fasting triglycerides. The effect of one variant is small, and it does not diagnose hypertriglyceridemia or lipid disorders or tell you your measured result.",
  "plainTitle": "CYP26A1 G — higher fasting triglycerides",
  "signal": "G is associated with higher fasting triglycerides in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs2954038",
  "simpleImpact": "TRIB1AL A — associated with higher HDL cholesterol",
  "simpleMeaning": "In population studies the A allele is associated with higher HDL cholesterol. The effect of one variant is small, and it does not diagnose a lipid disorder or cardiovascular risk or tell you your measured result.",
  "plainTitle": "TRIB1AL A — higher HDL cholesterol",
  "signal": "A is associated with higher HDL cholesterol in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs3101336",
  "simpleImpact": "LINC02796 C — associated with higher body mass index",
  "simpleMeaning": "In population studies the C allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "LINC02796 C — higher body mass index",
  "signal": "C is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs3817334",
  "simpleImpact": "MTCH2 T — associated with higher body mass index",
  "simpleMeaning": "In population studies the T allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "MTCH2 T — higher body mass index",
  "signal": "T is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs4737009",
  "simpleImpact": "ANK1 A — associated with higher HbA1c (a blood glucose measure)",
  "simpleMeaning": "In population studies the A allele is associated with higher HbA1c (a blood glucose measure). The effect of one variant is small, and it does not diagnose diabetes, prediabetes or a red-cell disorder or tell you your measured result.",
  "plainTitle": "ANK1 A — higher HbA1c (a blood glucose measure)",
  "signal": "A is associated with higher HbA1c (a blood glucose measure) in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs4846914",
  "simpleImpact": "GALNT2 A — associated with higher HDL cholesterol",
  "simpleMeaning": "In population studies the A allele is associated with higher HDL cholesterol. The effect of one variant is small, and it does not diagnose a lipid disorder or cardiovascular risk or tell you your measured result.",
  "plainTitle": "GALNT2 A — higher HDL cholesterol",
  "signal": "A is associated with higher HDL cholesterol in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs6021247",
  "simpleImpact": "NFATC2 A — associated with higher systolic blood pressure",
  "simpleMeaning": "In population studies the A allele is associated with higher systolic blood pressure. The effect of one variant is small, and it does not diagnose hypertension or tell you your measured result.",
  "plainTitle": "NFATC2 A — higher systolic blood pressure",
  "signal": "A is associated with higher systolic blood pressure in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs7138803",
  "simpleImpact": "BCDIN3D - RPL35AP28 A — associated with higher body mass index",
  "simpleMeaning": "In population studies the A allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "BCDIN3D - RPL35AP28 A — higher body mass index",
  "signal": "A is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs9895661",
  "simpleImpact": "BCAS3 T — associated with higher serum urate",
  "simpleMeaning": "In population studies the T allele is associated with higher serum urate. The effect of one variant is small, and it does not diagnose gout or kidney disease or tell you your measured result.",
  "plainTitle": "BCAS3 T — higher serum urate",
  "signal": "T is associated with higher serum urate in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs9958734",
  "simpleImpact": "LIPG C — associated with higher HDL cholesterol",
  "simpleMeaning": "In population studies the C allele is associated with higher HDL cholesterol. The effect of one variant is small, and it does not diagnose a lipid disorder or cardiovascular risk or tell you your measured result.",
  "plainTitle": "LIPG C — higher HDL cholesterol",
  "signal": "C is associated with higher HDL cholesterol in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs10128711",
  "simpleImpact": "SPTY2D1 C — associated with higher total cholesterol",
  "simpleMeaning": "In population studies the C allele is associated with higher total cholesterol. The effect of one variant is small, and it does not diagnose hypercholesterolemia or tell you your measured result.",
  "plainTitle": "SPTY2D1 C — higher total cholesterol",
  "signal": "C is associated with higher total cholesterol in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs10182181",
  "simpleImpact": "ADCY3 - DNAJC27 G — associated with higher body mass index",
  "simpleMeaning": "In population studies the G allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "ADCY3 - DNAJC27 G — higher body mass index",
  "signal": "G is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs10968576",
  "simpleImpact": "LINGO2 G — associated with higher body mass index",
  "simpleMeaning": "In population studies the G allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "LINGO2 G — higher body mass index",
  "signal": "G is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs11257655",
  "simpleImpact": "CDC123 - RN7SL198P T — associated with higher fasting glucose",
  "simpleMeaning": "In population studies the T allele is associated with higher fasting glucose. The effect of one variant is small, and it does not diagnose diabetes or prediabetes or tell you your measured result.",
  "plainTitle": "CDC123 - RN7SL198P T — higher fasting glucose",
  "signal": "T is associated with higher fasting glucose in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs12429545",
  "simpleImpact": "ZNF646P1 - LINC00558 A — associated with higher body mass index",
  "simpleMeaning": "In population studies the A allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "ZNF646P1 - LINC00558 A — higher body mass index",
  "signal": "A is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs12454712",
  "simpleImpact": "BCL2 C — associated with higher body mass index",
  "simpleMeaning": "In population studies the C allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "BCL2 C — higher body mass index",
  "signal": "C is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs12578595",
  "simpleImpact": "RN7SKP15 - PTHLH C — higher odds of type 2 diabetes in population studies",
  "simpleMeaning": "In population studies the C allele is associated with higher odds of type 2 diabetes. The effect of one variant is small, and it does not diagnose type 2 diabetes or predict whether you will develop it.",
  "plainTitle": "RN7SKP15 - PTHLH C — higher odds of type 2 diabetes in studies",
  "signal": "C is associated with higher odds of type 2 diabetes in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "risk"
 },
 {
  "rsid": "rs13021737",
  "simpleImpact": "LINC01875 - TMEM18 G — associated with higher body mass index",
  "simpleMeaning": "In population studies the G allele is associated with higher body mass index. The effect of one variant is small, and it does not diagnose obesity or any weight-related condition or tell you your measured result.",
  "plainTitle": "LINC01875 - TMEM18 G — higher body mass index",
  "signal": "G is associated with higher body mass index in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs16986953",
  "simpleImpact": "LINC01808 - CISD1P1 A — higher odds of coronary artery disease in population studies",
  "simpleMeaning": "In population studies the A allele is associated with higher odds of coronary artery disease. The effect of one variant is small, and it does not diagnose coronary artery disease or predict whether you will develop it.",
  "plainTitle": "LINC01808 - CISD1P1 A — higher odds of coronary artery disease in studies",
  "signal": "A is associated with higher odds of coronary artery disease in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "risk"
 },
 {
  "rsid": "rs17477177",
  "simpleImpact": "CCDC71L - LINC02577 C — associated with higher pulse pressure (a blood pressure measure)",
  "simpleMeaning": "In population studies the C allele is associated with higher pulse pressure (a blood pressure measure). The effect of one variant is small, and it does not diagnose hypertension or arterial stiffness or tell you your measured result.",
  "plainTitle": "CCDC71L - LINC02577 C — higher pulse pressure (a blood pressure measure)",
  "signal": "C is associated with higher pulse pressure (a blood pressure measure) in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 },
 {
  "rsid": "rs17730281",
  "simpleImpact": "WDR72 G — associated with higher kidney function (eGFR)",
  "simpleMeaning": "In population studies the G allele is associated with higher kidney function (eGFR). The effect of one variant is small, and it does not diagnose chronic kidney disease or tell you your measured result.",
  "plainTitle": "WDR72 G — higher kidney function (eGFR)",
  "signal": "G is associated with higher kidney function (eGFR) in population studies.",
  "whyItMatters": "A small, common-variant association; measured results and clinical context matter far more than this marker.",
  "reviewAction": "Compare this signal with the relevant measurements and health history.",
  "evidenceLabel": "Research context",
  "direction": "trait"
 }
]
```

## 8. `discovery_catalog.json` rows (33)

Append to the `markers` array of both copies. `category` is the first listed category; the full list is in `categories`.

```json
[
 {
  "rsid": "rs29941",
  "gene": "KCTD15 - SUNO1",
  "category": "metabolic",
  "name": "KCTD15 region (GWAS Catalog label)",
  "risk_allele": "G",
  "impact": "Higher body mass index association (G)",
  "description": "KCTD15 region (GWAS Catalog label): the G allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs676210",
  "gene": "APOB",
  "category": "metabolic",
  "name": "APOB locus (Ensembl: missense variant)",
  "risk_allele": "A",
  "impact": "Higher HDL cholesterol and triglycerides association (A)",
  "description": "APOB locus (Ensembl: missense variant): the A allele is associated with higher HDL cholesterol and triglycerides in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic",
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs880315",
  "gene": "CASZ1",
  "category": "cardiovascular",
  "name": "CASZ1 locus",
  "risk_allele": "C",
  "impact": "Higher diastolic blood pressure association (C)",
  "description": "CASZ1 locus: the C allele is associated with higher diastolic blood pressure in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs883079",
  "gene": "TBX5",
  "category": "cardiovascular",
  "name": "TBX5 locus",
  "risk_allele": "T",
  "impact": "Higher odds of atrial fibrillation association (T)",
  "description": "TBX5 locus: the T allele is associated with higher odds of atrial fibrillation in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs1046896",
  "gene": "FN3KRP",
  "category": "metabolic",
  "name": "FN3KRP locus",
  "risk_allele": "T",
  "impact": "Higher HbA1c (a blood glucose measure) association (T)",
  "description": "FN3KRP locus: the T allele is associated with higher HbA1c (a blood glucose measure) in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs1173771",
  "gene": "NPR3 - LINC02120",
  "category": "cardiovascular",
  "name": "NPR3 region (GWAS Catalog label)",
  "risk_allele": "G",
  "impact": "Higher systolic blood pressure association (G)",
  "description": "NPR3 region (GWAS Catalog label): the G allele is associated with higher systolic blood pressure in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs1327235",
  "gene": "LINC02871",
  "category": "cardiovascular",
  "name": "intergenic locus near JAG1 (GWAS Catalog label LINC02871)",
  "risk_allele": "G",
  "impact": "Higher diastolic blood pressure association (G)",
  "description": "intergenic locus near JAG1 (GWAS Catalog label LINC02871): the G allele is associated with higher diastolic blood pressure in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs1471633",
  "gene": "PDZK1",
  "category": "kidney_fluid_electrolytes",
  "name": "PDZK1 locus",
  "risk_allele": "T",
  "impact": "Higher serum urate association (T)",
  "description": "PDZK1 locus: the T allele is associated with higher serum urate in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "kidney_fluid_electrolytes",
   "metabolic"
  ]
 },
 {
  "rsid": "rs1552224",
  "gene": "ARAP1",
  "category": "metabolic",
  "name": "ARAP1 locus",
  "risk_allele": "A",
  "impact": "Higher odds of type 2 diabetes association (A)",
  "description": "ARAP1 locus: the A allele is associated with higher odds of type 2 diabetes in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs1799884",
  "gene": "GCK",
  "category": "metabolic",
  "name": "GCK locus",
  "risk_allele": "T",
  "impact": "Higher HbA1c (a blood glucose measure) association (T)",
  "description": "GCK locus: the T allele is associated with higher HbA1c (a blood glucose measure) in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs1883025",
  "gene": "ABCA1",
  "category": "metabolic",
  "name": "ABCA1 locus",
  "risk_allele": "C",
  "impact": "Higher HDL cholesterol association (C)",
  "description": "ABCA1 locus: the C allele is associated with higher HDL cholesterol in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic",
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs2066865",
  "gene": "FGG",
  "category": "cardiovascular",
  "name": "FGA/FGG fibrinogen locus",
  "risk_allele": "A",
  "impact": "Higher odds of venous thromboembolism association (A)",
  "description": "FGA/FGG fibrinogen locus: the A allele is associated with higher odds of venous thromboembolism in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs2068888",
  "gene": "CYP26A1",
  "category": "metabolic",
  "name": "CYP26A1 locus",
  "risk_allele": "G",
  "impact": "Higher fasting triglycerides association (G)",
  "description": "CYP26A1 locus: the G allele is associated with higher fasting triglycerides in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic",
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs2954038",
  "gene": "TRIB1AL",
  "category": "metabolic",
  "name": "TRIB1 region (GWAS Catalog label TRIB1AL)",
  "risk_allele": "A",
  "impact": "Higher HDL cholesterol association (A)",
  "description": "TRIB1 region (GWAS Catalog label TRIB1AL): the A allele is associated with higher HDL cholesterol in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic",
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs3101336",
  "gene": "LINC02796",
  "category": "metabolic",
  "name": "NEGR1 region (Ensembl: intron variant; GWAS Catalog label LINC02796)",
  "risk_allele": "C",
  "impact": "Higher body mass index association (C)",
  "description": "NEGR1 region (Ensembl: intron variant; GWAS Catalog label LINC02796): the C allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs3817334",
  "gene": "MTCH2",
  "category": "metabolic",
  "name": "MTCH2 locus",
  "risk_allele": "T",
  "impact": "Higher body mass index association (T)",
  "description": "MTCH2 locus: the T allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs4737009",
  "gene": "ANK1",
  "category": "metabolic",
  "name": "ANK1 locus",
  "risk_allele": "A",
  "impact": "Higher HbA1c (a blood glucose measure) association (A)",
  "description": "ANK1 locus: the A allele is associated with higher HbA1c (a blood glucose measure) in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs4846914",
  "gene": "GALNT2",
  "category": "metabolic",
  "name": "GALNT2 locus",
  "risk_allele": "A",
  "impact": "Higher HDL cholesterol association (A)",
  "description": "GALNT2 locus: the A allele is associated with higher HDL cholesterol in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic",
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs6021247",
  "gene": "NFATC2",
  "category": "cardiovascular",
  "name": "NFATC2 locus",
  "risk_allele": "A",
  "impact": "Higher systolic blood pressure association (A)",
  "description": "NFATC2 locus: the A allele is associated with higher systolic blood pressure in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs7138803",
  "gene": "BCDIN3D - RPL35AP28",
  "category": "metabolic",
  "name": "FAIM2/BCDIN3D region (GWAS Catalog label)",
  "risk_allele": "A",
  "impact": "Higher body mass index association (A)",
  "description": "FAIM2/BCDIN3D region (GWAS Catalog label): the A allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs9895661",
  "gene": "BCAS3",
  "category": "kidney_fluid_electrolytes",
  "name": "BCAS3 locus",
  "risk_allele": "T",
  "impact": "Higher serum urate association (T)",
  "description": "BCAS3 locus: the T allele is associated with higher serum urate in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "kidney_fluid_electrolytes",
   "metabolic"
  ]
 },
 {
  "rsid": "rs9958734",
  "gene": "LIPG",
  "category": "metabolic",
  "name": "LIPG locus",
  "risk_allele": "C",
  "impact": "Higher HDL cholesterol association (C)",
  "description": "LIPG locus: the C allele is associated with higher HDL cholesterol in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic",
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs10128711",
  "gene": "SPTY2D1",
  "category": "metabolic",
  "name": "SPTY2D1 locus",
  "risk_allele": "C",
  "impact": "Higher total cholesterol association (C)",
  "description": "SPTY2D1 locus: the C allele is associated with higher total cholesterol in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic",
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs10182181",
  "gene": "ADCY3 - DNAJC27",
  "category": "metabolic",
  "name": "ADCY3 region (GWAS Catalog label)",
  "risk_allele": "G",
  "impact": "Higher body mass index association (G)",
  "description": "ADCY3 region (GWAS Catalog label): the G allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs10968576",
  "gene": "LINGO2",
  "category": "metabolic",
  "name": "LINGO2 locus",
  "risk_allele": "G",
  "impact": "Higher body mass index association (G)",
  "description": "LINGO2 locus: the G allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs11257655",
  "gene": "CDC123 - RN7SL198P",
  "category": "metabolic",
  "name": "CDC123/CAMK1D region (GWAS Catalog label)",
  "risk_allele": "T",
  "impact": "Higher fasting glucose association (T)",
  "description": "CDC123/CAMK1D region (GWAS Catalog label): the T allele is associated with higher fasting glucose in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs12429545",
  "gene": "ZNF646P1 - LINC00558",
  "category": "metabolic",
  "name": "intergenic locus (GWAS Catalog label)",
  "risk_allele": "A",
  "impact": "Higher body mass index association (A)",
  "description": "intergenic locus (GWAS Catalog label): the A allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs12454712",
  "gene": "BCL2",
  "category": "metabolic",
  "name": "BCL2 locus",
  "risk_allele": "C",
  "impact": "Higher body mass index association (C)",
  "description": "BCL2 locus: the C allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs12578595",
  "gene": "RN7SKP15 - PTHLH",
  "category": "metabolic",
  "name": "PTHLH region (GWAS Catalog label)",
  "risk_allele": "C",
  "impact": "Higher odds of type 2 diabetes association (C)",
  "description": "PTHLH region (GWAS Catalog label): the C allele is associated with higher odds of type 2 diabetes in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs13021737",
  "gene": "LINC01875 - TMEM18",
  "category": "metabolic",
  "name": "TMEM18 region (GWAS Catalog label)",
  "risk_allele": "G",
  "impact": "Higher body mass index association (G)",
  "description": "TMEM18 region (GWAS Catalog label): the G allele is associated with higher body mass index in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "metabolic"
  ]
 },
 {
  "rsid": "rs16986953",
  "gene": "LINC01808 - CISD1P1",
  "category": "cardiovascular",
  "name": "intergenic locus (GWAS Catalog label)",
  "risk_allele": "A",
  "impact": "Higher odds of coronary artery disease association (A)",
  "description": "intergenic locus (GWAS Catalog label): the A allele is associated with higher odds of coronary artery disease in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs17477177",
  "gene": "CCDC71L - LINC02577",
  "category": "cardiovascular",
  "name": "intergenic locus (GWAS Catalog label)",
  "risk_allele": "C",
  "impact": "Higher pulse pressure (a blood pressure measure) association (C)",
  "description": "intergenic locus (GWAS Catalog label): the C allele is associated with higher pulse pressure (a blood pressure measure) in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "cardiovascular"
  ]
 },
 {
  "rsid": "rs17730281",
  "gene": "WDR72",
  "category": "kidney_fluid_electrolytes",
  "name": "WDR72 locus (Ensembl: missense variant)",
  "risk_allele": "G",
  "impact": "Higher kidney function (eGFR) association (G)",
  "description": "WDR72 locus (Ensembl: missense variant): the G allele is associated with higher kidney function (eGFR) in replicated genome-wide association studies. This is a population-level association, not a personal risk estimate or diagnosis.",
  "categories": [
   "kidney_fluid_electrolytes"
  ]
 }
]
```

## 9. Draft registry rows (c)

Placeholder IDs use the prefix `X-MCK` so they cannot collide with the other expansion dossiers (renumber on integration:
`S-X-MCK-n` to `S-NEW-n`/real source ids, `R-X-MCK-n` to the next `R###`, `C-X-MCK-*` and `H-X-MCK-n` likewise). All rows pass
`python3 scripts/research_evidence.py check` when appended to a copy of `research/evidence/*.jsonl` (183 claims, 364 retrievals, 85 sources after append,
all claims `verification: local`). The retrieval `stored_at` paths point at the local cache wrapper files (JSON with url, status, SHA-256 of the raw body
and the parsed body), not at content-addressed `.bin` copies; run `research_evidence.py fetch` for the 67 URLs if content-addressed storage is wanted.
`S-X-MCK-1` is the same file as `S-X-GWAS-BULK` in the hormone dossier: merge them. The array claim reuses existing retrievals `R143`, `R148`, `R149`, `R147`.

### 9.1 Sources
```json
{"id": "S-X-MCK-1", "kind": "database", "title": "NHGRI-EBI GWAS Catalog associations, ontology-annotated full file (release 2026-12-08); same file as S-X-GWAS-BULK in the hormone dossier, merge on integration", "url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "doi": null, "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": "yes", "note": "EMBL-EBI open data; here it is also the direction source because the V2 API answered HTTP 429 during this pass", "local_research": "yes", "external_ai_review": "yes", "external_ai_note": "Public aggregate data; no private data involved."}}
{"id": "S-X-MCK-2", "kind": "database", "title": "NCBI E-utilities esummary, PubMed records (titles of the cited GWAS papers)", "url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed", "doi": null, "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": "unknown", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher or vendor terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}}
```

### 9.2 Retrievals
```json
{"id": "R-X-MCK-1", "source": "S-X-MCK-1", "method": "http", "requested_url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "final_url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "http_status": 200, "content_type": "application/zip", "sha256": "9b05ae5a97e4a6346ef7252a8822142d9fbb850fa45d9749a0977c9b948bc4ba", "bytes": 73553699, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-hormone-2026-12-15/gwas-bulk/assoc_onto_full.zip", "note": "Downloaded by the hormone agent in this expansion; read here without copying. Streamed once, filtered to p <= 5e-8 single-SNP records of the domain traits (120,638 of 1,213,683 rows)."}
{"id": "R-X-MCK-2", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs29941?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs29941?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "cc1da91182078aef1af9bcc8d4a993e22ad3440d327d092eceefc766cd9ce7d7", "bytes": 12090, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/e45c55713e199c30fbb69fe02b1aa121b94bf2d5.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-3", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs676210?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs676210?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "8a98604657beb704f0d5835d30007a72bb439ea8817badffc7a316c1d00a87ef", "bytes": 14758, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/481fafc6cfdd5976479587811ac513c5bdc7200c.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-4", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs880315?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs880315?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "045caaffb0a5c2bb7d0c52d611671b0f7dbc15f1caa01cd0fde10458741a578a", "bytes": 12099, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/1ea85aa8df7e25462d03d55b054a2349a775394e.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-5", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs883079?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs883079?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "00cf357d45f6c461d02850a59ad04fc2348e4bf4a6ba58bbb9480436c6e15909", "bytes": 13443, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/a9eb3577878d03b5b1a14192a4c8d626e2a35921.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-6", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1046896?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1046896?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "9059025bd923692eeb7d1569f7a6eb7124e90dee4f564e0167c59e67d0d4c22c", "bytes": 12828, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/ca2565c5254ed2b09505cf3692a5b7989b260742.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-7", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1173771?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1173771?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "5cdea6d2d3730f8af219bef7800a1913207d2775cdbc25b2d28e436ec69ff117", "bytes": 12064, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/0ed511eb3414d38d92ff33179d7bc97d96074753.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-8", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1327235?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1327235?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "8cc51217aefab01098e0b699fd577e56f6ec1535a169c105f0477aa70922c883", "bytes": 12056, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/45cd901f624be03d31a4b32e9e1c807897cebaa5.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-9", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1471633?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1471633?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "10326e53a29bdfdbde918b5b9ccfff307fb1e0e447c06dbbbbc724df5d5194cf", "bytes": 8844, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/5685d00475a663fe11aceae550ac305da1edc76c.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-10", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1552224?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1552224?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "ababa96a0d95dd2eafd5b21b3e18b5e1395ce9604c53c9e3726e81f4fdd2d5b8", "bytes": 12426, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/9cafed6fbb831bc53f48c50ebfa3b8781af91343.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-11", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1799884?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1799884?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "6c11fe522aab900f55bfdd5d1f26f7486b716457f719e4d4bd13997c00cd8cad", "bytes": 12912, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/4ec0f3a2101b735793a50dea6e19b1033c633ed7.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-12", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs1883025?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs1883025?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "2a2e8d3bbf0bc65a319dd639d27858c5c08b8047abd338e04b6b9b6e07482439", "bytes": 12094, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/4362ca8fe9a313dac7322ef640a88752002e5f2f.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-13", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs2066865?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs2066865?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "a443a11ad462dfd878fddd1ab51b8ce032e5ee95168875d6c840946826167749", "bytes": 13821, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/6a2c613818366e387b7b4ce34df1602775cb1ff0.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-14", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs2068888?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs2068888?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "cd0adfffc46a732d658207bd0d9907e84ea90cd2f6dd45c34ec74b6dbb3bdd20", "bytes": 12081, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/340fba0f9f629bc83daf897f6b181174fd79152e.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-15", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs2954038?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs2954038?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "62fdf9b191b94eb5bef61e55751721acbef7608ef095d995fc586fbf5e62aade", "bytes": 12037, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/68b42e9e91ae45c2c06b97b1ee6f9f121750e667.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-16", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs3101336?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs3101336?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "cc58f9648cf621fe6ae3c4fb37518dfe76e62ddd4f288c9f8eb7253475a8f8c8", "bytes": 12094, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/60891cbf3bbd880d2c00b0d5acb0326cb7a706dc.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-17", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs3817334?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs3817334?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "b152887342238717027102dcf6d4f9699da96247af99cb6b1b86ea2ea150d60c", "bytes": 13956, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/29fe9df4dd88a2524ace2da9a6ba419c3119c912.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-18", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs4737009?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs4737009?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "6baadc5800ecfce0d083a433f9aec479e6f722bce84e7636c4f83c83e4f2e211", "bytes": 12110, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/796e120481deb9a46d4740de36ebf08b782a03da.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-19", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs4846914?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs4846914?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "938695d908e7c713b44cef43c8270bc8c68863744280a23ed9c15f5e284eee9e", "bytes": 12147, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/53b160e14a0f293f2e5260b1f184b8574863482e.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-20", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs6021247?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs6021247?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "e83780c3de93a1f73c5717c267e9dc981457074b18b2bc103e777b15512fe211", "bytes": 11353, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/3599286fa17a3cf7395a3772d3340b77104a3955.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-21", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs7138803?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs7138803?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "3b38fa2ed52d79e87530e1c20d19884cd2701ebbcfb1fa30acdc99bfe108f3c9", "bytes": 11473, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/3945116ccbbdf6672941add0b566dbc39fc102eb.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-22", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs9895661?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs9895661?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "1ffc9248dc45afe16bc2901030a1ea5680bc541d1fdd949c1aaebdccc53cedc4", "bytes": 12182, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/a2584e49f1fc65f89f72c2dd452fb9406cdd0102.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-23", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs9958734?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs9958734?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "d05e5a3d49bcaa45a9baf7576f5e09d29bfd4583458be8049cdad76f8c6df080", "bytes": 11377, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/83b7a30789f304143152306c147ec64a644f39a7.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-24", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs10128711?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs10128711?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "2a060be65ab800be32f3df34bbc0dbb0aed6107a8531a34ca4e5177e468bc699", "bytes": 14079, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/64c89d1222a373a2eddb62853e574a60c7df24ed.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-25", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs10182181?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs10182181?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "5b92f7ac64c2e9306582000178894e10448e67ee14c13c0abf56518f4851e25e", "bytes": 12093, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/067ee020426006a4ca940668c1612cf47dcf7a83.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-26", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs10968576?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs10968576?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "7fe1d035d3c40585fc028da2aa38cd96ede5425d3251a32ce48d1e67ae2f867b", "bytes": 12114, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/48c3a83a15582a88d0b63d862747e9d6998cfa46.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-27", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs11257655?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs11257655?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "7436d80086eb4b5dfb22144d202b4e9efb4577aacf64199f649099f55a7e4100", "bytes": 12102, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/9959f1e3cf140da221a701246ea5d2a98388f041.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-28", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs12429545?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs12429545?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "313d5704205565b7cb2205dc3ba834e237e79d421fde80795e1c1d022c2c94e8", "bytes": 12000, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/d8326726fb13467db917b5eb90ded9af2f084b92.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-29", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs12454712?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs12454712?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "d3146fbdac59979723aa785a0ca8e13bbec599a0fedc07207a2dda63d3ec559d", "bytes": 11289, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/11ab1fb72755c3b1dc68352f4fbbad250fca91ec.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-30", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs12578595?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs12578595?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "35eb7e02c4de3bb3daf040278c1c66973c66e876860874e975ca1de7439127d0", "bytes": 12055, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/765ebdeedb783dc1d3dba8ff8ef608819d2f64de.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-31", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs13021737?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs13021737?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "3c8a077da30799d80d0a5703e1cf414ac24619f3eec9104f10cd42aac56da3e3", "bytes": 12033, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/074ae3cd850ae81f578907695e6596b1e8db53f5.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-32", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs16986953?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs16986953?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "e8f1ce83ad82c793d02660a9cba41aac0f55de856b7b20d55ae96b0d239ae2c4", "bytes": 12106, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/7a4af6fdec90b18d622c6e2ee22b1dc4337901ed.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-33", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs17477177?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs17477177?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "811490b3de5bf36e551b6f9b2ed8a43f9fae23a26e7791b42c13809d62a07314", "bytes": 11196, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/fc20958324a8b7ae624e681ceec2c67529534bc7.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-34", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs17730281?content-type=application/json&pops=1", "final_url": "https://rest.ensembl.org/variation/human/rs17730281?content-type=application/json&pops=1", "http_status": 200, "content_type": "application/json", "sha256": "f09694498b364f592f88793576266d18cff328bc487e6fbef127996c6244de69", "bytes": 14113, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/a8b9b33df26386e248b0f6e47bffbafb864ee2fc.json", "note": "GRCh38 server; population frequencies requested with pops=1."}
{"id": "R-X-MCK-35", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/29941", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/29941", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "a8470255f164a47ab81e75955e1bb77e38775f04dc079cb3c881741987208dcb", "bytes": 61967, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/db052decd41ae55eecadf010801c4246786c5942.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-36", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/676210", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/676210", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "a6547add8fdd7306b4eb57121c4885f445aeb5326ac4c5541fa3271f196b6df1", "bytes": 103033, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/3c49ab9397bdaca9dfe02a9eb9cc6a6982bb0b86.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-37", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/880315", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/880315", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "92c982140ff7c1b3a9348f705738b70b4871dfca9bb94203a4b2ba7b2767c00c", "bytes": 72013, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/35299c266484782ee2ec958a95183c880c4cff5a.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-38", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/883079", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/883079", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "0b28e454d54bd70f67b5aa3606226497845a6d45b7dc49afd96b89978bd09f9a", "bytes": 96201, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/1301c1ddd3c947a3536f3cb1ad6e2749fa849f44.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-39", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1046896", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1046896", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "636d24f92bd91d1515d48319948979a656544b634aef9810d2aac1b5752cd1bc", "bytes": 68482, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/75c939df880b6ea56a6ae57ddef31fa915c25192.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-40", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1173771", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1173771", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "aeaff4d62935e859b01eacab05b03635720e8118b6593c0ba34ec17309e81218", "bytes": 59000, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/213375ff7e26aab319ce833db40748893c28f43e.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-41", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1327235", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1327235", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "3e722522bc7d3b1b1147bb216473c8666bbf4a692381ee4c9bec4f65b24208c2", "bytes": 49484, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/31ba6aec951ad002c937eb805cdcb69923ea5745.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-42", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1471633", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1471633", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "8540010c5ca3e1e86a8c109dc1e4b1b9437754b877c38d83d4009279e01f5707", "bytes": 49969, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/ab10f92a1cc9027a37e2870e3ba81a4b709626e4.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-43", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1552224", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1552224", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "a54d2d54ad3aa060c6b970415f4f22d93dbe72b90e55415bc34209c7e22dcf74", "bytes": 80214, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/75d1264524e6fe5cc66650594352cf5e23b84d40.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-44", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1799884", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1799884", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "9408cefaa0932ee6d7568b7de1b1bec24678aaa8757ca2a510c7f1aca0fcd90a", "bytes": 62612, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/31fe7db2ae4cde0743a28686a45d1ec6b0b642a5.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-45", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1883025", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/1883025", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "51830d927542b715f6aa2b17cffe25ab61d56ea09d9aa3dc6bd73e2269986d8b", "bytes": 65822, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/17b1bfb1d8015e406c5a48840f8918788bb00f1a.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-46", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/2066865", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/2066865", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "3f5bcb7e92a4ea2672029e4d230ee50104848c6479129bf729db2d47d288c858", "bytes": 67771, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/086e099f5a95c839a3c420de4c088477735b3ae6.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-47", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/2068888", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/2068888", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "9b95890e13e20f1416e21005263acd5f7bed7960aa9730d6a2d83d6e76891843", "bytes": 66860, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/607cd787c7652ce0622575cc4e77ad33a880d601.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-48", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/2954038", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/2954038", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "59333542c6f5973c65ee3af4ba0d1ddf448e530e987e8ad21e3784ee1ffd2373", "bytes": 51253, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/f227195b7d8840e7eb1c24112f5f5d31dc2a9107.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-49", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/3101336", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/3101336", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "7586f16ef94bdecca4c9a6e3056b19a32cde6413ee54527d7160cfd176578811", "bytes": 66832, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/d50493253c7c8e59187ea52fe9d8afef823f3096.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-50", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/3817334", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/3817334", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "e109c1845e2640c44e198998716e85f1f1eec8e4856d77ca67888e3571d0beb0", "bytes": 65044, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/c72c6ad3e0db24ab2a9cea2f50e3edc183dc404f.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-51", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/4737009", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/4737009", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "75c7e4e4b9f35f4eb0db1ebf21feb2159d8e204a1194f6597997300ea130c2c1", "bytes": 61966, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/0ba7e703e383edd2ff70811e0fd8bba84ddc5943.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-52", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/4846914", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/4846914", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "41978fccbc4f4cd6fd3f1ce2184ae28f5997d9e301e3b6aeb2718c397bfc9544", "bytes": 57212, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/f6ebfe3de4771808faa6a533930189f34377128d.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-53", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/6021247", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/6021247", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "f7141de0398a41571542a84662b8bf19fc1d5c9cb20c0d21ec0d810ad1155773", "bytes": 65492, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/ad39500aa6d1bad39f3237b6f00fd6b7adced85e.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-54", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/7138803", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/7138803", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "17c6816854fcbd20c69192f426281785f5cc6971c7d2d1e72649b27d976ba957", "bytes": 67629, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/be360b501d16807b83218ef9cb873d4647b9c5f0.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-55", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/9895661", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/9895661", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "e856ea515d484de7f7c3097a79a0f8237f24cfe32a42e3c46b02d4ae5664ed13", "bytes": 64353, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/b71ef92425678c5f1a0bee1e2c1f1f5b552f80e3.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-56", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/9958734", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/9958734", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "f1cf3eefe2ac68812b0c8279d33df837d4e940fe76b00bcf3084202a74794577", "bytes": 54444, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/89c7ef2569ad4b4e705c5a6c45ab41ec0a6f5326.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-57", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/10128711", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/10128711", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "14bdd5a286253858f0ad8b85b4c8ed2963df6396006c5d1c36e63169bf04d2cc", "bytes": 69045, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/21b3c50693f4849c54395f880d9e4050f4f4882c.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-58", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/10182181", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/10182181", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "717b75f745d4c1f5b0ed4ae4d93362439c9101e6ae961bbf4ad98ebd9a49535b", "bytes": 57032, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/7d0cd32e7c3dd3345c5f199a03b181e9d9c431a2.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-59", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/10968576", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/10968576", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "78e7f77ecc5789844c2183dc8835b2e3843ea8162be74b415985d5fabded12a6", "bytes": 66609, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/1268a7f8667f4042859d9ab4c04245b0854bfa78.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-60", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/11257655", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/11257655", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "804d70973090d3d78a041e7cc58b80597d2b8e3851a5d3df344a86087310683c", "bytes": 59608, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/1034db4e6157d6e851d9ac069baa48a304bf4075.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-61", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12429545", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12429545", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "b0c362ea1cb92cad45c1d7ae71853c1c01589527b24242731aec705888c80ee2", "bytes": 64530, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/2d92db7eec39c05b7f8c5cdc8b88b682f80f9eed.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-62", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12454712", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12454712", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "b2fcd2921353e0c88ec3e43306b92c2e3c057e9f414e671660501fc30d161416", "bytes": 61773, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/9706e8e9aa76231defada8f8c142488d768ec3f4.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-63", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12578595", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/12578595", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "9c7ed50fadea9478c52889af7f1749f652579a0c47170874f2b2c0c136299a48", "bytes": 57224, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/f459cded80f3decf8251a7ad2f0f4d2e98dff137.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-64", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/13021737", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/13021737", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "3fbda8b6e151b3a4ffb63e118e3ee9e70fc65b4628456ac96e1c406852b5da19", "bytes": 45703, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/5e30d08af5118dcfec570ba338fa0d875d0bbe5e.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-65", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/16986953", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/16986953", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "f98d09dcbbe3dcff11aad47b80608ae7e19af8f9ed1526dc6b5b77bb69969fc2", "bytes": 52189, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/c46723cf97faf1e4d9af15c00d345081a6d1e5ac.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-66", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/17477177", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/17477177", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "2c6bfed1bd382be424747d8545c4057c45659a01ff099e8f8d0df39273d41155", "bytes": 50027, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/b3360004a6db02ab3f1ecf3c91f2ee4f6ac5e4b9.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-67", "source": "S-DBSNP-API", "method": "api", "requested_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/17730281", "final_url": "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/17730281", "http_status": 200, "content_type": "application/json; charset=utf-8", "sha256": "70bcfd952e3947f65f141ccc9fb037d895ac6ea0f583601e0f6d9cb92a0d5e2d", "bytes": 93005, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/852c5a4f98660e2612d9f866d72027b36a3d8086.json", "note": "Local cache wrapper JSON (url, status, sha256 of the raw body, parsed body); re-fetch with research_evidence.py fetch to obtain a content-addressed copy."}
{"id": "R-X-MCK-68", "source": "S-X-MCK-2", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=20581827,20858683,20862305,21909115,22797727,24097068,26708285,28416822,28739976,28892062,28898252,29170429,30061737,30224653,30239722,30297969,30487518,30993211,32514122,33356394,34059833,34594039,34887591,34951656,35551307,35762941,36474045,36581621,37076872,39024449,39048560,39375568,39406924,39414775,39789286,40210677,40436827", "final_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=20581827,20858683,20862305,21909115,22797727,24097068,26708285,28416822,28739976,28892062,28898252,29170429,30061737,30224653,30239722,30297969,30487518,30993211,32514122,33356394,34059833,34594039,34887591,34951656,35551307,35762941,36474045,36581621,37076872,39024449,39048560,39375568,39406924,39414775,39789286,40210677,40436827", "http_status": 200, "content_type": "application/json; charset=UTF-8", "sha256": "25f96b6f9aaeb90e1e7b2a15e7c948fa67c303a4ee83c7e198d84c0627626387", "bytes": 302931, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-metabolic-2026-12-15/cache/e524d5642c394da7eaa8b7fa0f38aefd31b5d897.json", "note": "Titles for the PMIDs cited in the proposed rows (the id list also contains a few PMIDs of records that were not used)."}
```

### 9.3 Claims
```json
{"id": "C-X-MCK-SITE", "source": "S-ENSEMBL", "locator": "GET /variation/human/{rsid}?pops=1: 'mappings' (GRCh38 primary-chromosome entry), 'allele_string', 'var_class', 'most_severe_consequence', 'populations' (gnomADg:ALL); NCBI dbSNP refsnp placements_with_allele (GRCh38.p14) and allele_annotations", "statement": "Site facts for the 33 PROMOTE rsIDs. Every record maps to the plus strand of one primary chromosome position and is a single-nucleotide variant. Forward alleles are those at least 0.1% common in gnomAD genomes (Ensembl) and agree with the dbSNP forward-allele set produced by scripts/backfill_allele_sets.py logic (parse_forward_alleles/classify returned 'verified' for all 33 with the proposed effect alleles; no set differs). No site is palindromic. The proposed effect allele is below 90% global frequency at every site (highest: rs1552224 A 0.883).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-2", "R-X-MCK-3", "R-X-MCK-4", "R-X-MCK-5", "R-X-MCK-6", "R-X-MCK-7", "R-X-MCK-8", "R-X-MCK-9", "R-X-MCK-10", "R-X-MCK-11", "R-X-MCK-12", "R-X-MCK-13", "R-X-MCK-14", "R-X-MCK-15", "R-X-MCK-16", "R-X-MCK-17", "R-X-MCK-18", "R-X-MCK-19", "R-X-MCK-20", "R-X-MCK-21", "R-X-MCK-22", "R-X-MCK-23", "R-X-MCK-24", "R-X-MCK-25", "R-X-MCK-26", "R-X-MCK-27", "R-X-MCK-28", "R-X-MCK-29", "R-X-MCK-30", "R-X-MCK-31", "R-X-MCK-32", "R-X-MCK-33", "R-X-MCK-34"], "cross_source_retrieval_ids": ["R-X-MCK-35", "R-X-MCK-36", "R-X-MCK-37", "R-X-MCK-38", "R-X-MCK-39", "R-X-MCK-40", "R-X-MCK-41", "R-X-MCK-42", "R-X-MCK-43", "R-X-MCK-44", "R-X-MCK-45", "R-X-MCK-46", "R-X-MCK-47", "R-X-MCK-48", "R-X-MCK-49", "R-X-MCK-50", "R-X-MCK-51", "R-X-MCK-52", "R-X-MCK-53", "R-X-MCK-54", "R-X-MCK-55", "R-X-MCK-56", "R-X-MCK-57", "R-X-MCK-58", "R-X-MCK-59", "R-X-MCK-60", "R-X-MCK-61", "R-X-MCK-62", "R-X-MCK-63", "R-X-MCK-64", "R-X-MCK-65", "R-X-MCK-66", "R-X-MCK-67"], "markers": ["rs29941", "rs676210", "rs880315", "rs883079", "rs1046896", "rs1173771", "rs1327235", "rs1471633", "rs1552224", "rs1799884", "rs1883025", "rs2066865", "rs2068888", "rs2954038", "rs3101336", "rs3817334", "rs4737009", "rs4846914", "rs6021247", "rs7138803", "rs9895661", "rs9958734", "rs10128711", "rs10182181", "rs10968576", "rs11257655", "rs12429545", "rs12454712", "rs12578595", "rs13021737", "rs16986953", "rs17477177", "rs17730281"], "values": {"rs29941": {"GRCh38": "19:33818627", "forward_alleles": ["A", "G"], "frequency_gnomAD_genomes": {"A": 0.304, "G": 0.696}, "class": "SNV", "consequence": "intergenic_variant", "palindromic": false, "backfill_classify": "verified"}, "rs676210": {"GRCh38": "2:21008652", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"G": 0.77, "A": 0.23}, "class": "SNV", "consequence": "missense_variant", "palindromic": false, "backfill_classify": "verified"}, "rs880315": {"GRCh38": "1:10736809", "forward_alleles": ["T", "C"], "frequency_gnomAD_genomes": {"T": 0.67, "C": 0.33}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs883079": {"GRCh38": "12:114355435", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"T": 0.666, "C": 0.334}, "class": "SNV", "consequence": "3_prime_UTR_variant", "palindromic": false, "backfill_classify": "verified"}, "rs1046896": {"GRCh38": "17:82727657", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"T": 0.308, "C": 0.692}, "class": "SNV", "consequence": "3_prime_UTR_variant", "palindromic": false, "backfill_classify": "verified"}, "rs1173771": {"GRCh38": "5:32814922", "forward_alleles": ["A", "G"], "frequency_gnomAD_genomes": {"G": 0.648, "A": 0.352}, "class": "SNV", "consequence": "regulatory_region_variant", "palindromic": false, "backfill_classify": "verified"}, "rs1327235": {"GRCh38": "20:10988382", "forward_alleles": ["A", "G"], "frequency_gnomAD_genomes": {"A": 0.539, "G": 0.461}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs1471633": {"GRCh38": "1:145711327", "forward_alleles": ["T", "G"], "frequency_gnomAD_genomes": {"G": 0.428, "T": 0.572}, "class": "SNV", "consequence": "regulatory_region_variant", "palindromic": false, "backfill_classify": "verified"}, "rs1552224": {"GRCh38": "11:72722053", "forward_alleles": ["A", "C"], "frequency_gnomAD_genomes": {"A": 0.883, "C": 0.117}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs1799884": {"GRCh38": "7:44189469", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"C": 0.83, "T": 0.17}, "class": "SNV", "consequence": "intergenic_variant", "palindromic": false, "backfill_classify": "verified"}, "rs1883025": {"GRCh38": "9:104902020", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"C": 0.723, "T": 0.277}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs2066865": {"GRCh38": "4:154604124", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"G": 0.734, "A": 0.266}, "class": "SNV", "consequence": "intergenic_variant", "palindromic": false, "backfill_classify": "verified"}, "rs2068888": {"GRCh38": "10:93079885", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"A": 0.427, "G": 0.573}, "class": "SNV", "consequence": "regulatory_region_variant", "palindromic": false, "backfill_classify": "verified"}, "rs2954038": {"GRCh38": "8:125495147", "forward_alleles": ["C", "A"], "frequency_gnomAD_genomes": {"C": 0.241, "A": 0.759}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs3101336": {"GRCh38": "1:72285502", "forward_alleles": ["T", "C"], "frequency_gnomAD_genomes": {"C": 0.625, "T": 0.375}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs3817334": {"GRCh38": "11:47629441", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"T": 0.364, "C": 0.636}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs4737009": {"GRCh38": "8:41772887", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"A": 0.332, "G": 0.668}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs4846914": {"GRCh38": "1:230159944", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"G": 0.552, "A": 0.448}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs6021247": {"GRCh38": "20:51492442", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"A": 0.644, "G": 0.356}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs7138803": {"GRCh38": "12:49853685", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"G": 0.69, "A": 0.309}, "class": "SNV", "consequence": "intergenic_variant", "palindromic": false, "backfill_classify": "verified"}, "rs9895661": {"GRCh38": "17:61379228", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"T": 0.691, "C": 0.309}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs9958734": {"GRCh38": "18:49592028", "forward_alleles": ["T", "C"], "frequency_gnomAD_genomes": {"C": 0.088, "T": 0.912}, "class": "SNV", "consequence": "3_prime_UTR_variant", "palindromic": false, "backfill_classify": "verified"}, "rs10128711": {"GRCh38": "11:18611437", "forward_alleles": ["T", "C"], "frequency_gnomAD_genomes": {"C": 0.559, "T": 0.441}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs10182181": {"GRCh38": "2:24927427", "forward_alleles": ["A", "G"], "frequency_gnomAD_genomes": {"A": 0.44, "G": 0.56}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs10968576": {"GRCh38": "9:28414341", "forward_alleles": ["A", "G"], "frequency_gnomAD_genomes": {"A": 0.744, "G": 0.256}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs11257655": {"GRCh38": "10:12265895", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"T": 0.238, "C": 0.762}, "class": "SNV", "consequence": "regulatory_region_variant", "palindromic": false, "backfill_classify": "verified"}, "rs12429545": {"GRCh38": "13:53528071", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"G": 0.872, "A": 0.128}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs12454712": {"GRCh38": "18:63178651", "forward_alleles": ["T", "C"], "frequency_gnomAD_genomes": {"T": 0.65, "C": 0.35}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs12578595": {"GRCh38": "12:27812063", "forward_alleles": ["C", "T"], "frequency_gnomAD_genomes": {"T": 0.188, "C": 0.812}, "class": "SNV", "consequence": "intron_variant", "palindromic": false, "backfill_classify": "verified"}, "rs13021737": {"GRCh38": "2:632348", "forward_alleles": ["A", "G"], "frequency_gnomAD_genomes": {"G": 0.852, "A": 0.148}, "class": "SNV", "consequence": "intergenic_variant", "palindromic": false, "backfill_classify": "verified"}, "rs16986953": {"GRCh38": "2:19742712", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"G": 0.885, "A": 0.115}, "class": "SNV", "consequence": "intergenic_variant", "palindromic": false, "backfill_classify": "verified"}, "rs17477177": {"GRCh38": "7:106771412", "forward_alleles": ["T", "C"], "frequency_gnomAD_genomes": {"T": 0.827, "C": 0.173}, "class": "SNV", "consequence": "intergenic_variant", "palindromic": false, "backfill_classify": "verified"}, "rs17730281": {"GRCh38": "15:53615751", "forward_alleles": ["G", "A"], "frequency_gnomAD_genomes": {"G": 0.78, "A": 0.22}, "class": "SNV", "consequence": "missense_variant", "palindromic": false, "backfill_classify": "verified"}}}
{"id": "C-X-MCK-ARRAY", "source": "S-ILLUMINA-GSA-V3", "locator": "Name, Chr and MapInfo columns of the GSA v1.0 C1, v2.0 A1, v3.0 A1 and OmniExpress-24 v1.3 A1 manifests (GRCh37), looked up by exact probe name (position+allele fallback checked for the rest of the funnel)", "statement": "All 33 PROMOTE rsIDs are carried by exact probe name on at least one GSA revision: 20 on all four manifests, 13 on GSA v1, v2 and v3 but not OmniExpress-24, and 0 on GSA v2 and v3 only. Manifest membership is not proof that any vendor chip (23andMe, AncestryDNA, MyHeritage and others) includes the marker.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R143"], "cross_source_retrieval_ids": ["R148", "R149", "R147"], "markers": ["rs29941", "rs676210", "rs880315", "rs883079", "rs1046896", "rs1173771", "rs1327235", "rs1471633", "rs1552224", "rs1799884", "rs1883025", "rs2066865", "rs2068888", "rs2954038", "rs3101336", "rs3817334", "rs4737009", "rs4846914", "rs6021247", "rs7138803", "rs9895661", "rs9958734", "rs10128711", "rs10182181", "rs10968576", "rs11257655", "rs12429545", "rs12454712", "rs12578595", "rs13021737", "rs16986953", "rs17477177", "rs17730281"], "values": {"rs2068888": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs1883025": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs676210": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs4846914": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs9958734": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs2954038": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs10128711": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs11257655": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs1799884": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs1552224": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs12578595": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs1046896": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs4737009": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs13021737": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs3101336": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs29941": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs3817334": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs7138803": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs10182181": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs12429545": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs12454712": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs10968576": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs880315": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs1327235": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs6021247": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs17477177": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs1173771": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs16986953": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs883079": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs2066865": {"revisions": ["GSA v1", "GSA v2", "GSA v3", "OmniExpress-24"], "match": ["name"]}, "rs9895661": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs1471633": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}, "rs17730281": {"revisions": ["GSA v1", "GSA v2", "GSA v3"], "match": ["name"]}}}
{"id": "C-X-MCK-GWAS-rs29941", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs29941, STUDY ACCESSION in (GCST90255621, GCST004904); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs29941: the G allele raises body mass index in two records from different papers and ancestry groups: GCST90255621 (European, record allele G, 0.0135 [0.011-0.016] unit increase, P 2e-21) and GCST004904 (East Asian, record allele G, 0.017 [0.011-0.023] unit increase, P 2e-10). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-2", "R-X-MCK-35"], "markers": ["rs29941"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "36581621", "gcst": "GCST90255621", "author_year": "Huang J 2022", "ancestry": "European", "initial_sample": "1,122,049 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.0135", "ci_text": "[0.011-0.016] unit increase", "p": 2e-21, "reported_effect_allele_frequency": "NR"}, {"pmid": "28892062", "gcst": "GCST004904", "author_year": "Akiyama M 2017", "ancestry": "East Asian", "initial_sample": "up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry men", "record_allele": "G", "or_or_beta": "0.017", "ci_text": "[0.011-0.023] unit increase", "p": 2e-10, "reported_effect_allele_frequency": "0.68"}]}}
{"id": "C-X-MCK-GWAS-rs676210", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs676210, STUDY ACCESSION in (GCST90239652, GCST90475351); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs676210: the A allele raises HDL cholesterol and triglycerides in two records from different papers and ancestry groups: GCST90239652 (European, record allele A, 0.0604574 [0.057-0.064] unit increase, P 5e-168) and GCST90475351 (African/African American, record allele G, 0.05894 [0.047-0.071] unit decrease, P 5e-22). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-3", "R-X-MCK-36"], "markers": ["rs676210"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "34887591", "gcst": "GCST90239652", "author_year": "Graham SE 2021", "ancestry": "European", "initial_sample": "1,320,016 European ancestry individuals", "record_allele": "A", "or_or_beta": "0.0604574", "ci_text": "[0.057-0.064] unit increase", "p": 5e-168, "reported_effect_allele_frequency": "0.214148"}, {"pmid": "39024449", "gcst": "GCST90475351", "author_year": "Verma A 2024", "ancestry": "African/African American", "initial_sample": "113,085 African American or Afro-Caribbean individuals", "record_allele": "G", "or_or_beta": "0.05894", "ci_text": "[0.047-0.071] unit decrease", "p": 5e-22, "reported_effect_allele_frequency": "0.8485"}]}}
{"id": "C-X-MCK-GWAS-rs880315", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs880315, STUDY ACCESSION in (GCST90475255, GCST90335164); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs880315: the C allele raises diastolic blood pressure in two records from different papers and ancestry groups: GCST90475255 (European, record allele T, 0.03522 [0.03-0.04] unit decrease, P 4e-43) and GCST90335164 (East Asian, record allele C, 0.5285 [0.42-0.64] unit increase, P 2e-21). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-4", "R-X-MCK-37"], "markers": ["rs880315"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "39024449", "gcst": "GCST90475255", "author_year": "Verma A 2024", "ancestry": "European", "initial_sample": "425,743 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.03522", "ci_text": "[0.03-0.04] unit decrease", "p": 4e-43, "reported_effect_allele_frequency": "0.6544"}, {"pmid": "39048560", "gcst": "GCST90335164", "author_year": "Pozarickij A 2024", "ancestry": "East Asian", "initial_sample": "100,453 Chinese Han ancestry individuals", "record_allele": "C", "or_or_beta": "0.5285", "ci_text": "[0.42-0.64] unit increase", "p": 2e-21, "reported_effect_allele_frequency": "0.373"}]}}
{"id": "C-X-MCK-GWAS-rs883079", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs883079, STUDY ACCESSION in (GCST006414, GCST004373); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs883079: the T allele increases the odds of atrial fibrillation in two records from different papers and ancestry groups: GCST006414 (European, record allele T, 1.1 [1.09-1.12], P 3e-40) and GCST004373 (East Asian, record allele T, 1.184 [1.134-1.236], P 5e-15). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-5", "R-X-MCK-38"], "markers": ["rs883079"], "values": {"effect_allele_raising": "T", "studies": [{"pmid": "30061737", "gcst": "GCST006414", "author_year": "Nielsen JB 2018", "ancestry": "European", "initial_sample": "60,620 European ancestry cases, 970,216 European ancestry controls", "record_allele": "T", "or_or_beta": "1.1", "ci_text": "[1.09-1.12]", "p": 3e-40, "reported_effect_allele_frequency": "0.707"}, {"pmid": "28416822", "gcst": "GCST004373", "author_year": "Low SK 2017", "ancestry": "East Asian", "initial_sample": "8,180 Japanese ancestry cases, 28,612 Japanese ancestry controls", "record_allele": "T", "or_or_beta": "1.184", "ci_text": "[1.134-1.236]", "p": 5e-15, "reported_effect_allele_frequency": "0.42"}]}}
{"id": "C-X-MCK-GWAS-rs1046896", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs1046896, STUDY ACCESSION in (GCST007954, GCST005145); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs1046896: the T allele raises HbA1c (a blood glucose measure) in two records from different papers and ancestry groups: GCST007954 (European, record allele T, 0.028 [0.025-0.031] unit increase, P 4e-64) and GCST005145 (East Asian, record allele T, 0.0399 [0.03-0.049] unit increase, P 2e-16). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-6", "R-X-MCK-39"], "markers": ["rs1046896"], "values": {"effect_allele_raising": "T", "studies": [{"pmid": "28898252", "gcst": "GCST007954", "author_year": "Wheeler E 2017", "ancestry": "European", "initial_sample": "88,355 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.028", "ci_text": "[0.025-0.031] unit increase", "p": 4e-64, "reported_effect_allele_frequency": "0.3162"}, {"pmid": "29170429", "gcst": "GCST005145", "author_year": "Hachiya T 2017", "ancestry": "East Asian", "initial_sample": "7,704 Japanese ancestry individuals", "record_allele": "T", "or_or_beta": "0.0399", "ci_text": "[0.03-0.049] unit increase", "p": 2e-16, "reported_effect_allele_frequency": "0.423"}]}}
{"id": "C-X-MCK-GWAS-rs1173771", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs1173771, STUDY ACCESSION in (GCST001227, GCST007703); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs1173771: the G allele raises systolic blood pressure in two records from different papers and ancestry groups: GCST001227 (European, record allele G, 0.504 [NR] mmHg increase, P 2e-16) and GCST007703 (East Asian, record allele A, 0.4162 [0.27-0.56] unit decrease, P 4e-08). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-7", "R-X-MCK-40"], "markers": ["rs1173771"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "21909115", "gcst": "GCST001227", "author_year": "Ehret GB 2011", "ancestry": "European", "initial_sample": "69,395 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.504", "ci_text": "[NR] mmHg increase", "p": 2e-16, "reported_effect_allele_frequency": "0.60"}, {"pmid": "30487518", "gcst": "GCST007703", "author_year": "Takeuchi F 2018", "ancestry": "East Asian", "initial_sample": "130,777 Japanese ancestry individuals", "record_allele": "A", "or_or_beta": "0.4162", "ci_text": "[0.27-0.56] unit decrease", "p": 4e-08, "reported_effect_allele_frequency": "0.42"}]}}
{"id": "C-X-MCK-GWAS-rs1327235", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs1327235, STUDY ACCESSION in (GCST006258, GCST007704); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs1327235: the G allele raises diastolic blood pressure in two records from different papers and ancestry groups: GCST006258 (European, record allele A, 0.308 [0.24-0.38] mm Hg decrease, P 2e-17) and GCST007704 (East Asian, record allele A, 0.2736 [0.18-0.37] unit decrease, P 1e-08). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-8", "R-X-MCK-41"], "markers": ["rs1327235"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "27618452", "gcst": "GCST006258", "author_year": "Ehret GB 2016", "ancestry": "European", "initial_sample": "up to 201,529 European ancestry individuals", "record_allele": "A", "or_or_beta": "0.308", "ci_text": "[0.24-0.38] mm Hg decrease", "p": 2e-17, "reported_effect_allele_frequency": "0.542"}, {"pmid": "30487518", "gcst": "GCST007704", "author_year": "Takeuchi F 2018", "ancestry": "East Asian", "initial_sample": "130,777 Japanese ancestry individuals", "record_allele": "A", "or_or_beta": "0.2736", "ci_text": "[0.18-0.37] unit decrease", "p": 1e-08, "reported_effect_allele_frequency": "0.5068"}]}}
{"id": "C-X-MCK-GWAS-rs1471633", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs1471633, STUDY ACCESSION in (GCST011119, GCST007725); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs1471633: the T allele raises serum urate in two records from different papers and ancestry groups: GCST011119 (European, record allele T, 0.0413 [0.038-0.045] unit increase, P 7e-114) and GCST007725 (East Asian, record allele T, 0.0533 [0.039-0.067] unit increase, P 6e-14). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-9", "R-X-MCK-42"], "markers": ["rs1471633"], "values": {"effect_allele_raising": "T", "studies": [{"pmid": "33356394", "gcst": "GCST011119", "author_year": "Gill D 2020", "ancestry": "European", "initial_sample": "454,183 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.0413", "ci_text": "[0.038-0.045] unit increase", "p": 7e-114, "reported_effect_allele_frequency": "0.46"}, {"pmid": "30993211", "gcst": "GCST007725", "author_year": "Nakatochi M 2019", "ancestry": "East Asian", "initial_sample": "121,745 Japanese ancestry individuals", "record_allele": "T", "or_or_beta": "0.0533", "ci_text": "[0.039-0.067] unit increase", "p": 6e-14, "reported_effect_allele_frequency": "0.9161"}]}}
{"id": "C-X-MCK-GWAS-rs1552224", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs1552224, STUDY ACCESSION in (GCST000712, GCST90013693); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs1552224: the A allele increases the odds of type 2 diabetes in two records from different papers and ancestry groups: GCST000712 (European, record allele A, 1.14 [1.11-1.17], P 1e-22) and GCST90013693 (East Asian, record allele C, 0.8700702 [0.834060832-0.907634201], P 1e-10). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-10", "R-X-MCK-43"], "markers": ["rs1552224"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "20581827", "gcst": "GCST000712", "author_year": "Voight BF 2010", "ancestry": "European", "initial_sample": "8,130 European ancestry cases, 38,987 European ancestry controls", "record_allele": "A", "or_or_beta": "1.14", "ci_text": "[1.11-1.17]", "p": 1e-22, "reported_effect_allele_frequency": "NR"}, {"pmid": "32514122", "gcst": "GCST90013693", "author_year": "Ishigaki K 2020", "ancestry": "East Asian", "initial_sample": "40,250 Japanese ancestry cases, 170,615 Japanese ancestry controls", "record_allele": "C", "or_or_beta": "0.8700702", "ci_text": "[0.834060832-0.907634201]", "p": 1e-10, "reported_effect_allele_frequency": "0.039030794"}]}}
{"id": "C-X-MCK-GWAS-rs1799884", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs1799884, STUDY ACCESSION in (GCST000803, GCST90002243); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs1799884: the T allele raises HbA1c (a blood glucose measure) in two records from different papers and ancestry groups: GCST000803 (European, record allele T, 0.04 [0.03-0.05] % increase, P 1e-20) and GCST90002243 (East Asian, record allele T, 0.0333 [0.027-0.04] unit increase, P 2e-23). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-11", "R-X-MCK-44"], "markers": ["rs1799884"], "values": {"effect_allele_raising": "T", "studies": [{"pmid": "20858683", "gcst": "GCST000803", "author_year": "Soranzo N 2010", "ancestry": "European", "initial_sample": "up to 46,368 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.04", "ci_text": "[0.03-0.05] % increase", "p": 1e-20, "reported_effect_allele_frequency": "0.18"}, {"pmid": "34059833", "gcst": "GCST90002243", "author_year": "Chen J 2021", "ancestry": "East Asian", "initial_sample": "33,307 East Asian ancestry individuals", "record_allele": "T", "or_or_beta": "0.0333", "ci_text": "[0.027-0.04] unit increase", "p": 2e-23, "reported_effect_allele_frequency": "0.1941"}]}}
{"id": "C-X-MCK-GWAS-rs1883025", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs1883025, STUDY ACCESSION in (GCST002223, GCST90018736); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs1883025: the C allele raises HDL cholesterol in two records from different papers and ancestry groups: GCST002223 (European, record allele T, 0.07 [NR] unit decrease, P 2e-65) and GCST90018736 (East Asian, record allele T, 0.100492 [0.09-0.111] unit decrease, P 9e-83). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-12", "R-X-MCK-45"], "markers": ["rs1883025"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "24097068", "gcst": "GCST002223", "author_year": "Willer CJ 2013", "ancestry": "European", "initial_sample": "94,595 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.07", "ci_text": "[NR] unit decrease", "p": 2e-65, "reported_effect_allele_frequency": "0.25"}, {"pmid": "34594039", "gcst": "GCST90018736", "author_year": "Sakaue S 2021", "ancestry": "East Asian", "initial_sample": "74,970 East Asian ancestry individuals", "record_allele": "T", "or_or_beta": "0.100492", "ci_text": "[0.09-0.111] unit decrease", "p": 9e-83, "reported_effect_allele_frequency": "0.278842"}]}}
{"id": "C-X-MCK-GWAS-rs2066865", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs2066865, STUDY ACCESSION in (GCST002808, GCST90475945); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs2066865: the A allele increases the odds of venous thromboembolism in two records from different papers and ancestry groups: GCST002808 (European, record allele A, 1.24 [1.18-1.31], P 1e-16) and GCST90475945 (African/African American, record allele G, 0.2089 [0.16-0.26] unit decrease, P 1e-15). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-13", "R-X-MCK-46"], "markers": ["rs2066865"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "25772935", "gcst": "GCST002808", "author_year": "Germain M 2015", "ancestry": "European", "initial_sample": "7,507 European ancestry cases, 52,632 European ancestry controls", "record_allele": "A", "or_or_beta": "1.24", "ci_text": "[1.18-1.31]", "p": 1e-16, "reported_effect_allele_frequency": "0.244"}, {"pmid": "39024449", "gcst": "GCST90475945", "author_year": "Verma A 2024", "ancestry": "African/African American", "initial_sample": "3,545 African American or Afro-Caribbean cases, 117,335 African American or Afro-Caribbean controls", "record_allele": "G", "or_or_beta": "0.2089", "ci_text": "[0.16-0.26] unit decrease", "p": 1e-15, "reported_effect_allele_frequency": "0.6965"}]}}
{"id": "C-X-MCK-GWAS-rs2068888", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs2068888, STUDY ACCESSION in (GCST90476435, GCST90662857); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs2068888: the G allele raises fasting triglycerides in two records from different papers and ancestry groups: GCST90476435 (European, record allele G, 0.05334 [0.048-0.059] unit increase, P 3e-80) and GCST90662857 (East Asian, record allele G, 0.0414625 [0.034-0.049] unit increase, P 3e-28). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-14", "R-X-MCK-47"], "markers": ["rs2068888"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "39024449", "gcst": "GCST90476435", "author_year": "Verma A 2024", "ancestry": "European", "initial_sample": "391,626 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.05334", "ci_text": "[0.048-0.059] unit increase", "p": 3e-80, "reported_effect_allele_frequency": "0.5425"}, {"pmid": "40436827", "gcst": "GCST90662857", "author_year": "Jee YH 2025", "ancestry": "East Asian", "initial_sample": "153,950 Korean ancestry individuals", "record_allele": "G", "or_or_beta": "0.0414625", "ci_text": "[0.034-0.049] unit increase", "p": 3e-28, "reported_effect_allele_frequency": "0.270894"}]}}
{"id": "C-X-MCK-GWAS-rs2954038", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs2954038, STUDY ACCESSION in (GCST90475356, GCST90662858); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs2954038: the A allele raises HDL cholesterol in two records from different papers and ancestry groups: GCST90475356 (European, record allele C, 0.09272 [0.087-0.099] unit decrease, P 2e-197) and GCST90662858 (East Asian, record allele C, 0.0351565 [0.028-0.042] unit decrease, P 4e-21). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-15", "R-X-MCK-48"], "markers": ["rs2954038"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "39024449", "gcst": "GCST90475356", "author_year": "Verma A 2024", "ancestry": "European", "initial_sample": "404,121 European ancestry individuals", "record_allele": "C", "or_or_beta": "0.09272", "ci_text": "[0.087-0.099] unit decrease", "p": 2e-197, "reported_effect_allele_frequency": "0.3062"}, {"pmid": "40436827", "gcst": "GCST90662858", "author_year": "Jee YH 2025", "ancestry": "East Asian", "initial_sample": "153,950 Korean ancestry individuals", "record_allele": "C", "or_or_beta": "0.0351565", "ci_text": "[0.028-0.042] unit decrease", "p": 4e-21, "reported_effect_allele_frequency": "0.287013"}]}}
{"id": "C-X-MCK-GWAS-rs3101336", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs3101336, STUDY ACCESSION in (GCST009004, GCST004904); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs3101336: the C allele raises body mass index in two records from different papers and ancestry groups: GCST009004 (European, record allele T, 0.0254 [0.022-0.029] unit decrease, P 5e-54) and GCST004904 (East Asian, record allele C, 0.032 [0.026-0.038] unit increase, P 1e-29). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-16", "R-X-MCK-49"], "markers": ["rs3101336"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "30239722", "gcst": "GCST009004", "author_year": "Pulit SL 2018", "ancestry": "European", "initial_sample": "806,834 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.0254", "ci_text": "[0.022-0.029] unit decrease", "p": 5e-54, "reported_effect_allele_frequency": "0.3825"}, {"pmid": "28892062", "gcst": "GCST004904", "author_year": "Akiyama M 2017", "ancestry": "East Asian", "initial_sample": "up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry men", "record_allele": "C", "or_or_beta": "0.032", "ci_text": "[0.026-0.038] unit increase", "p": 1e-29, "reported_effect_allele_frequency": "0.63"}]}}
{"id": "C-X-MCK-GWAS-rs3817334", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs3817334, STUDY ACCESSION in (GCST90255621, GCST004904); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs3817334: the T allele raises body mass index in two records from different papers and ancestry groups: GCST90255621 (European, record allele C, 0.0257 [0.023-0.028] unit decrease, P 1e-78) and GCST004904 (East Asian, record allele T, 0.025 [0.021-0.029] unit increase, P 1e-24). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-17", "R-X-MCK-50"], "markers": ["rs3817334"], "values": {"effect_allele_raising": "T", "studies": [{"pmid": "36581621", "gcst": "GCST90255621", "author_year": "Huang J 2022", "ancestry": "European", "initial_sample": "1,122,049 European ancestry individuals", "record_allele": "C", "or_or_beta": "0.0257", "ci_text": "[0.023-0.028] unit decrease", "p": 1e-78, "reported_effect_allele_frequency": "NR"}, {"pmid": "28892062", "gcst": "GCST004904", "author_year": "Akiyama M 2017", "ancestry": "East Asian", "initial_sample": "up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry men", "record_allele": "T", "or_or_beta": "0.025", "ci_text": "[0.021-0.029] unit increase", "p": 1e-24, "reported_effect_allele_frequency": "0.42"}]}}
{"id": "C-X-MCK-GWAS-rs4737009", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs4737009, STUDY ACCESSION in (GCST007954, GCST90002243); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs4737009: the A allele raises HbA1c (a blood glucose measure) in two records from different papers and ancestry groups: GCST007954 (European, record allele A, 0.0212 [0.017-0.025] unit increase, P 4e-27) and GCST90002243 (East Asian, record allele A, 0.022 [0.017-0.027] unit increase, P 2e-16). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-18", "R-X-MCK-51"], "markers": ["rs4737009"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "28898252", "gcst": "GCST007954", "author_year": "Wheeler E 2017", "ancestry": "European", "initial_sample": "88,355 European ancestry individuals", "record_allele": "A", "or_or_beta": "0.0212", "ci_text": "[0.017-0.025] unit increase", "p": 4e-27, "reported_effect_allele_frequency": "0.2531"}, {"pmid": "34059833", "gcst": "GCST90002243", "author_year": "Chen J 2021", "ancestry": "East Asian", "initial_sample": "33,307 East Asian ancestry individuals", "record_allele": "A", "or_or_beta": "0.022", "ci_text": "[0.017-0.027] unit increase", "p": 2e-16, "reported_effect_allele_frequency": "0.5074"}]}}
{"id": "C-X-MCK-GWAS-rs4846914", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs4846914, STUDY ACCESSION in (GCST002223, GCST90528076); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs4846914: the A allele raises HDL cholesterol in two records from different papers and ancestry groups: GCST002223 (European, record allele G, 0.048 [NR] unit decrease, P 4e-41) and GCST90528076 (Hispanic/Latino, record allele G, 0.0329689 [0.016-0.05] unit decrease, P 1e-09). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-19", "R-X-MCK-52"], "markers": ["rs4846914"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "24097068", "gcst": "GCST002223", "author_year": "Willer CJ 2013", "ancestry": "European", "initial_sample": "94,595 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.048", "ci_text": "[NR] unit decrease", "p": 4e-41, "reported_effect_allele_frequency": "0.41"}, {"pmid": "40210677", "gcst": "GCST90528076", "author_year": "Petty LE 2025", "ancestry": "Hispanic/Latino", "initial_sample": "62,138 Hispanic or Latino individuals", "record_allele": "G", "or_or_beta": "0.0329689", "ci_text": "[0.016-0.05] unit decrease", "p": 1e-09, "reported_effect_allele_frequency": "0.463224"}]}}
{"id": "C-X-MCK-GWAS-rs6021247", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs6021247, STUDY ACCESSION in (GCST006624, GCST90335163); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs6021247: the A allele raises systolic blood pressure in two records from different papers and ancestry groups: GCST006624 (European, record allele A, 0.2041 [0.16-0.25] mmHg increase, P 4e-17) and GCST90335163 (East Asian, record allele A, 0.7005 [0.52-0.88] unit increase, P 1e-13). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-20", "R-X-MCK-53"], "markers": ["rs6021247"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "30224653", "gcst": "GCST006624", "author_year": "Evangelou E 2018", "ancestry": "European", "initial_sample": "757,601 European ancestry individuals", "record_allele": "A", "or_or_beta": "0.2041", "ci_text": "[0.16-0.25] mmHg increase", "p": 4e-17, "reported_effect_allele_frequency": "0.5327"}, {"pmid": "39048560", "gcst": "GCST90335163", "author_year": "Pozarickij A 2024", "ancestry": "East Asian", "initial_sample": "100,453 Chinese Han ancestry individuals", "record_allele": "A", "or_or_beta": "0.7005", "ci_text": "[0.52-0.88] unit increase", "p": 1e-13, "reported_effect_allele_frequency": "0.529"}]}}
{"id": "C-X-MCK-GWAS-rs7138803", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs7138803, STUDY ACCESSION in (GCST90255621, GCST004904); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs7138803: the A allele raises body mass index in two records from different papers and ancestry groups: GCST90255621 (European, record allele G, 0.0271 [0.025-0.03] unit decrease, P 4e-90) and GCST004904 (East Asian, record allele A, 0.023 [0.019-0.027] unit increase, P 2e-21). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-21", "R-X-MCK-54"], "markers": ["rs7138803"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "36581621", "gcst": "GCST90255621", "author_year": "Huang J 2022", "ancestry": "European", "initial_sample": "1,122,049 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.0271", "ci_text": "[0.025-0.03] unit decrease", "p": 4e-90, "reported_effect_allele_frequency": "NR"}, {"pmid": "28892062", "gcst": "GCST004904", "author_year": "Akiyama M 2017", "ancestry": "East Asian", "initial_sample": "up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry men", "record_allele": "A", "or_or_beta": "0.023", "ci_text": "[0.019-0.027] unit increase", "p": 2e-21, "reported_effect_allele_frequency": "0.34"}]}}
{"id": "C-X-MCK-GWAS-rs9895661", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs9895661, STUDY ACCESSION in (GCST90455669, GCST90662871); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs9895661: the T allele raises serum urate in two records from different papers and ancestry groups: GCST90455669 (European, record allele T, 0.0395 [0.034-0.045] unit increase, P 2e-38) and GCST90662871 (East Asian, record allele C, 0.0555049 [0.05-0.061] unit decrease, P 7e-78). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-22", "R-X-MCK-55"], "markers": ["rs9895661"], "values": {"effect_allele_raising": "T", "studies": [{"pmid": "39406924", "gcst": "GCST90455669", "author_year": "Major TJ 2024", "ancestry": "European", "initial_sample": "630,117 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.0395", "ci_text": "[0.034-0.045] unit increase", "p": 2e-38, "reported_effect_allele_frequency": "0.8262"}, {"pmid": "40436827", "gcst": "GCST90662871", "author_year": "Jee YH 2025", "ancestry": "East Asian", "initial_sample": "153,950 Korean ancestry individuals", "record_allele": "C", "or_or_beta": "0.0555049", "ci_text": "[0.05-0.061] unit decrease", "p": 7e-78, "reported_effect_allele_frequency": "0.479205"}]}}
{"id": "C-X-MCK-GWAS-rs9958734", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs9958734, STUDY ACCESSION in (GCST90448615, GCST90662858); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs9958734: the C allele raises HDL cholesterol in two records from different papers and ancestry groups: GCST90448615 (South Asian, record allele C, 0.116 [0.094-0.138] unit increase, P 5e-26) and GCST90662858 (East Asian, record allele C, 0.0621461 [0.056-0.069] unit increase, P 4e-75). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-23", "R-X-MCK-56"], "markers": ["rs9958734"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "39414775", "gcst": "GCST90448615", "author_year": "Jacobs BM 2024", "ancestry": "South Asian", "initial_sample": "38,000 South Asian ancestry individuals", "record_allele": "C", "or_or_beta": "0.116", "ci_text": "[0.094-0.138] unit increase", "p": 5e-26, "reported_effect_allele_frequency": "NR"}, {"pmid": "40436827", "gcst": "GCST90662858", "author_year": "Jee YH 2025", "ancestry": "East Asian", "initial_sample": "153,950 Korean ancestry individuals", "record_allele": "C", "or_or_beta": "0.0621461", "ci_text": "[0.056-0.069] unit increase", "p": 4e-75, "reported_effect_allele_frequency": "0.454127"}]}}
{"id": "C-X-MCK-GWAS-rs10128711", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs10128711, STUDY ACCESSION in (GCST002221, GCST90662859); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs10128711: the C allele raises total cholesterol in two records from different papers and ancestry groups: GCST002221 (European, record allele T, 0.031 [NR] unit decrease, P 1e-11) and GCST90662859 (East Asian, record allele C, 0.0310386 [0.024-0.038] unit increase, P 1e-17). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-24", "R-X-MCK-57"], "markers": ["rs10128711"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "24097068", "gcst": "GCST002221", "author_year": "Willer CJ 2013", "ancestry": "European", "initial_sample": "94,595 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.031", "ci_text": "[NR] unit decrease", "p": 1e-11, "reported_effect_allele_frequency": "0.3"}, {"pmid": "40436827", "gcst": "GCST90662859", "author_year": "Jee YH 2025", "ancestry": "East Asian", "initial_sample": "153,950 Korean ancestry individuals", "record_allele": "C", "or_or_beta": "0.0310386", "ci_text": "[0.024-0.038] unit increase", "p": 1e-17, "reported_effect_allele_frequency": "0.448789"}]}}
{"id": "C-X-MCK-GWAS-rs10182181", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs10182181, STUDY ACCESSION in (GCST006802, GCST90662887); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs10182181: the G allele raises body mass index in two records from different papers and ancestry groups: GCST006802 (European, record allele G, 0.033 [0.025-0.041] unit increase, P 6e-16) and GCST90662887 (East Asian, record allele G, 0.0410271 [0.034-0.048] unit increase, P 3e-34). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-25", "R-X-MCK-58"], "markers": ["rs10182181"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "26961502", "gcst": "GCST006802", "author_year": "Wood AR 2016", "ancestry": "European", "initial_sample": "29,925 British ancestry cases, 89,763 British ancestry controls", "record_allele": "G", "or_or_beta": "0.033", "ci_text": "[0.025-0.041] unit increase", "p": 6e-16, "reported_effect_allele_frequency": "NR"}, {"pmid": "40436827", "gcst": "GCST90662887", "author_year": "Jee YH 2025", "ancestry": "East Asian", "initial_sample": "153,950 Korean ancestry individuals", "record_allele": "G", "or_or_beta": "0.0410271", "ci_text": "[0.034-0.048] unit increase", "p": 3e-34, "reported_effect_allele_frequency": "0.448857"}]}}
{"id": "C-X-MCK-GWAS-rs10968576", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs10968576, STUDY ACCESSION in (GCST000830, GCST90475158); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs10968576: the G allele raises body mass index in two records from different papers and ancestry groups: GCST000830 (European, record allele G, 0.11 [0.07-0.15] kg/m2 increase, P 3e-13) and GCST90475158 (African/African American, record allele A, 0.04496 [0.033-0.057] unit decrease, P 3e-13). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-26", "R-X-MCK-59"], "markers": ["rs10968576"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "20935630", "gcst": "GCST000830", "author_year": "Speliotes EK 2010", "ancestry": "European", "initial_sample": "Up to 123,865 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.11", "ci_text": "[0.07-0.15] kg/m2 increase", "p": 3e-13, "reported_effect_allele_frequency": "0.31"}, {"pmid": "39024449", "gcst": "GCST90475158", "author_year": "Verma A 2024", "ancestry": "African/African American", "initial_sample": "118,992 African American or Afro-Caribbean individuals", "record_allele": "A", "or_or_beta": "0.04496", "ci_text": "[0.033-0.057] unit decrease", "p": 3e-13, "reported_effect_allele_frequency": "0.836"}]}}
{"id": "C-X-MCK-GWAS-rs11257655", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs11257655, STUDY ACCESSION in (GCST90271557, GCST90475331); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs11257655: the T allele raises fasting glucose in two records from different papers and ancestry groups: GCST90271557 (European, record allele T, 0.0032 [0.0025-0.0039] unit increase, P 2e-18) and GCST90475331 (African/African American, record allele C, 0.04741 [0.036-0.059] unit decrease, P 3e-15). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-27", "R-X-MCK-60"], "markers": ["rs11257655"], "values": {"effect_allele_raising": "T", "studies": [{"pmid": "37679419", "gcst": "GCST90271557", "author_year": "Lagou V 2023", "ancestry": "European", "initial_sample": "458,862 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.0032", "ci_text": "[0.0025-0.0039] unit increase", "p": 2e-18, "reported_effect_allele_frequency": "0.21"}, {"pmid": "39024449", "gcst": "GCST90475331", "author_year": "Verma A 2024", "ancestry": "African/African American", "initial_sample": "118,233 African American or Afro-Caribbean individuals", "record_allele": "C", "or_or_beta": "0.04741", "ci_text": "[0.036-0.059] unit decrease", "p": 3e-15, "reported_effect_allele_frequency": "0.7444"}]}}
{"id": "C-X-MCK-GWAS-rs12429545", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs12429545, STUDY ACCESSION in (GCST90475153, GCST004904); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs12429545: the A allele raises body mass index in two records from different papers and ancestry groups: GCST90475153 (European, record allele G, 0.06233 [0.054-0.071] unit decrease, P 5e-48) and GCST004904 (East Asian, record allele A, 0.032 [0.026-0.038] unit increase, P 1e-24). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-28", "R-X-MCK-61"], "markers": ["rs12429545"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "39024449", "gcst": "GCST90475153", "author_year": "Verma A 2024", "ancestry": "European", "initial_sample": "424,231 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.06233", "ci_text": "[0.054-0.071] unit decrease", "p": 5e-48, "reported_effect_allele_frequency": "0.8733"}, {"pmid": "28892062", "gcst": "GCST004904", "author_year": "Akiyama M 2017", "ancestry": "East Asian", "initial_sample": "up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry men", "record_allele": "A", "or_or_beta": "0.032", "ci_text": "[0.026-0.038] unit increase", "p": 1e-24, "reported_effect_allele_frequency": "0.12"}]}}
{"id": "C-X-MCK-GWAS-rs12454712", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs12454712, STUDY ACCESSION in (GCST90475153, GCST004904); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs12454712: the C allele raises body mass index in two records from different papers and ancestry groups: GCST90475153 (European, record allele T, 0.03207 [0.026-0.038] unit decrease, P 1e-26) and GCST004904 (East Asian, record allele C, 0.018 [0.012-0.024] unit increase, P 3e-11). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-29", "R-X-MCK-62"], "markers": ["rs12454712"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "39024449", "gcst": "GCST90475153", "author_year": "Verma A 2024", "ancestry": "European", "initial_sample": "424,231 European ancestry individuals", "record_allele": "T", "or_or_beta": "0.03207", "ci_text": "[0.026-0.038] unit decrease", "p": 1e-26, "reported_effect_allele_frequency": "0.6276"}, {"pmid": "28892062", "gcst": "GCST004904", "author_year": "Akiyama M 2017", "ancestry": "East Asian", "initial_sample": "up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry men", "record_allele": "C", "or_or_beta": "0.018", "ci_text": "[0.012-0.024] unit increase", "p": 3e-11, "reported_effect_allele_frequency": "0.4"}]}}
{"id": "C-X-MCK-GWAS-rs12578595", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs12578595, STUDY ACCESSION in (GCST90132184, GCST90013693); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs12578595: the C allele increases the odds of type 2 diabetes in two records from different papers and ancestry groups: GCST90132184 (European, record allele C, 0.074 [0.058-0.09] unit increase, P 3e-20) and GCST90013693 (East Asian, record allele T, 0.9333884 [0.917287373-0.949772025], P 8e-15). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-30", "R-X-MCK-63"], "markers": ["rs12578595"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "35551307", "gcst": "GCST90132184", "author_year": "Mahajan A 2022", "ancestry": "European", "initial_sample": "251,740 European ancestry individuals", "record_allele": "C", "or_or_beta": "0.074", "ci_text": "[0.058-0.09] unit increase", "p": 3e-20, "reported_effect_allele_frequency": "0.803"}, {"pmid": "32514122", "gcst": "GCST90013693", "author_year": "Ishigaki K 2020", "ancestry": "East Asian", "initial_sample": "40,250 Japanese ancestry cases, 170,615 Japanese ancestry controls", "record_allele": "T", "or_or_beta": "0.9333884", "ci_text": "[0.917287373-0.949772025]", "p": 8e-15, "reported_effect_allele_frequency": "0.315771011"}]}}
{"id": "C-X-MCK-GWAS-rs13021737", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs13021737, STUDY ACCESSION in (GCST009004, GCST004904); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs13021737: the G allele raises body mass index in two records from different papers and ancestry groups: GCST009004 (European, record allele A, 0.0578 [0.054-0.062] unit decrease, P 3e-161) and GCST004904 (East Asian, record allele G, 0.057 [0.051-0.063] unit increase, P 4e-65). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-31", "R-X-MCK-64"], "markers": ["rs13021737"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "30239722", "gcst": "GCST009004", "author_year": "Pulit SL 2018", "ancestry": "European", "initial_sample": "806,834 European ancestry individuals", "record_allele": "A", "or_or_beta": "0.0578", "ci_text": "[0.054-0.062] unit decrease", "p": 3e-161, "reported_effect_allele_frequency": "0.1567"}, {"pmid": "28892062", "gcst": "GCST004904", "author_year": "Akiyama M 2017", "ancestry": "East Asian", "initial_sample": "up to 72,390 Japanese ancestry women, up to 85,894 Japanese ancestry men", "record_allele": "G", "or_or_beta": "0.057", "ci_text": "[0.051-0.063] unit increase", "p": 4e-65, "reported_effect_allele_frequency": "0.82"}]}}
{"id": "C-X-MCK-GWAS-rs16986953", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs16986953, STUDY ACCESSION in (GCST90132314, GCST90018657); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs16986953: the A allele increases the odds of coronary artery disease in two records from different papers and ancestry groups: GCST90132314 (European, record allele A, 1.086 [1.067-1.105], P 7e-20) and GCST90018657 (East Asian, record allele A, 0.0804001 [0.053-0.108] unit increase, P 1e-08). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-32", "R-X-MCK-65"], "markers": ["rs16986953"], "values": {"effect_allele_raising": "A", "studies": [{"pmid": "36474045", "gcst": "GCST90132314", "author_year": "Aragam KG 2022", "ancestry": "European", "initial_sample": "181,522 European ancestry, unknown cases, 984,168 European ancestry, unknown controls", "record_allele": "A", "or_or_beta": "1.086", "ci_text": "[1.067-1.105]", "p": 7e-20, "reported_effect_allele_frequency": "0.084"}, {"pmid": "34594039", "gcst": "GCST90018657", "author_year": "Sakaue S 2021", "ancestry": "East Asian", "initial_sample": "14,992 East Asian ancestry cases, 146,214 East Asian ancestry controls", "record_allele": "A", "or_or_beta": "0.0804001", "ci_text": "[0.053-0.108] unit increase", "p": 1e-08, "reported_effect_allele_frequency": "0.389107451"}]}}
{"id": "C-X-MCK-GWAS-rs17477177", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs17477177, STUDY ACCESSION in (GCST004775, GCST007705); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs17477177: the C allele raises pulse pressure (a blood pressure measure) in two records from different papers and ancestry groups: GCST004775 (European, record allele C, 0.549 [0.44-0.66] unit increase, P 4e-22) and GCST007705 (East Asian, record allele T, 0.5068 [0.34-0.67] unit decrease, P 1e-09). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-33", "R-X-MCK-66"], "markers": ["rs17477177"], "values": {"effect_allele_raising": "C", "studies": [{"pmid": "28739976", "gcst": "GCST004775", "author_year": "Wain LV 2017", "ancestry": "European", "initial_sample": "150,134 European ancestry individuals", "record_allele": "C", "or_or_beta": "0.549", "ci_text": "[0.44-0.66] unit increase", "p": 4e-22, "reported_effect_allele_frequency": "0.211"}, {"pmid": "30487518", "gcst": "GCST007705", "author_year": "Takeuchi F 2018", "ancestry": "East Asian", "initial_sample": "130,777 Japanese ancestry individuals", "record_allele": "T", "or_or_beta": "0.5068", "ci_text": "[0.34-0.67] unit decrease", "p": 1e-09, "reported_effect_allele_frequency": "0.8907"}]}}
{"id": "C-X-MCK-GWAS-rs17730281", "source": "S-X-MCK-1", "locator": "Release file rows with SNPS = rs17730281, STUDY ACCESSION in (GCST90475165, GCST001610); columns OR or BETA, 95% CI (TEXT), STRONGEST SNP-RISK ALLELE, P-VALUE, INITIAL SAMPLE SIZE, PUBMEDID", "statement": "rs17730281: the G allele raises kidney function (eGFR) in two records from different papers and ancestry groups: GCST90475165 (European, record allele G, 0.04089 [0.035-0.046] unit increase, P 7e-49) and GCST001610 (East Asian, record allele G, 0.0051 [0.0035-0.0067] mg/dl increase, P 3e-11). Direction is computed from the sign of the beta or OR of the record allele after mapping it onto the dbSNP forward allele set (complement flipped only where the set makes that unambiguous), not from the reported risk-allele field. Read from the release file, not the V2 API (HTTP 429 on the studies endpoint, see the dossier). Paper text not read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-MCK-1"], "cross_source_retrieval_ids": ["R-X-MCK-34", "R-X-MCK-67"], "markers": ["rs17730281"], "values": {"effect_allele_raising": "G", "studies": [{"pmid": "39024449", "gcst": "GCST90475165", "author_year": "Verma A 2024", "ancestry": "European", "initial_sample": "418,647 European ancestry individuals", "record_allele": "G", "or_or_beta": "0.04089", "ci_text": "[0.035-0.046] unit increase", "p": 7e-49, "reported_effect_allele_frequency": "0.7787"}, {"pmid": "22797727", "gcst": "GCST001610", "author_year": "Okada Y 2012", "ancestry": "East Asian", "initial_sample": "39,717 East Asian ancestry individuals", "record_allele": "G", "or_or_beta": "0.0051", "ci_text": "[0.0035-0.0067] mg/dl increase", "p": 3e-11, "reported_effect_allele_frequency": "0.58"}]}}
```

### 9.4 History
```json
{"id": "H-X-MCK-1", "claim": "C-X-MCK-SITE", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-2", "claim": "C-X-MCK-ARRAY", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-3", "claim": "C-X-MCK-GWAS-rs29941", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-4", "claim": "C-X-MCK-GWAS-rs676210", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-5", "claim": "C-X-MCK-GWAS-rs880315", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-6", "claim": "C-X-MCK-GWAS-rs883079", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-7", "claim": "C-X-MCK-GWAS-rs1046896", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-8", "claim": "C-X-MCK-GWAS-rs1173771", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-9", "claim": "C-X-MCK-GWAS-rs1327235", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-10", "claim": "C-X-MCK-GWAS-rs1471633", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-11", "claim": "C-X-MCK-GWAS-rs1552224", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-12", "claim": "C-X-MCK-GWAS-rs1799884", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-13", "claim": "C-X-MCK-GWAS-rs1883025", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-14", "claim": "C-X-MCK-GWAS-rs2066865", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-15", "claim": "C-X-MCK-GWAS-rs2068888", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-16", "claim": "C-X-MCK-GWAS-rs2954038", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-17", "claim": "C-X-MCK-GWAS-rs3101336", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-18", "claim": "C-X-MCK-GWAS-rs3817334", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-19", "claim": "C-X-MCK-GWAS-rs4737009", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-20", "claim": "C-X-MCK-GWAS-rs4846914", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-21", "claim": "C-X-MCK-GWAS-rs6021247", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-22", "claim": "C-X-MCK-GWAS-rs7138803", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-23", "claim": "C-X-MCK-GWAS-rs9895661", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-24", "claim": "C-X-MCK-GWAS-rs9958734", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-25", "claim": "C-X-MCK-GWAS-rs10128711", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-26", "claim": "C-X-MCK-GWAS-rs10182181", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-27", "claim": "C-X-MCK-GWAS-rs10968576", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-28", "claim": "C-X-MCK-GWAS-rs11257655", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-29", "claim": "C-X-MCK-GWAS-rs12429545", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-30", "claim": "C-X-MCK-GWAS-rs12454712", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-31", "claim": "C-X-MCK-GWAS-rs12578595", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-32", "claim": "C-X-MCK-GWAS-rs13021737", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-33", "claim": "C-X-MCK-GWAS-rs16986953", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-34", "claim": "C-X-MCK-GWAS-rs17477177", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
{"id": "H-X-MCK-35", "claim": "C-X-MCK-GWAS-rs17730281", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; metabolic/cardiovascular/kidney expansion pass (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md)."}
```

## 10. Files an integrator must touch (d)

For the 33 rows (15 metabolic, 15 cardiovascular, 3 kidney):

1. `src/lib/marker-packs/metabolic.json`, `cardiovascular.json`, `kidney_fluid_electrolytes.json`: append the rows of section 6; and the byte-identical mirrors under `src-tauri/App/Data/marker-packs/`.
2. `src/lib/marker-packs/discovery_catalog.json` and its mirror: 33 rows (section 8).
3. `src/lib/marker-packs/layperson_translations.json` and its mirror: 33 entries (section 7). `audit:resources` fails without them.
4. `src/lib/marker-packs/runtime_validation_summary.json` and its mirror: `pack_counts.metabolic` 65 to 80,
   `pack_counts.cardiovascular` 79 to 94, `pack_counts.kidney_fluid_electrolytes` 32 to 35, `discovery_records` 947 to 980. If other
   expansion dossiers are merged too, add their deltas to the same fields (these figures are the baseline at commit `55df39e`).
5. `src/lib/utils/markerPackAlleles.test.ts`: add regression tuples to the `expected` array (the engine-forward effect allele per new row):
```ts
    ['rs29941', 'G', 'KCTD15 - SUNO1 G raises body mass index'],
    ['rs676210', 'A', 'APOB A raises HDL cholesterol and triglycerides'],
    ['rs880315', 'C', 'CASZ1 C raises diastolic blood pressure'],
    ['rs883079', 'T', 'TBX5 T increases the odds of atrial fibrillation'],
    ['rs1046896', 'T', 'FN3KRP T raises HbA1c (a blood glucose measure)'],
    ['rs1173771', 'G', 'NPR3 - LINC02120 G raises systolic blood pressure'],
    ['rs1327235', 'G', 'LINC02871 G raises diastolic blood pressure'],
    ['rs1471633', 'T', 'PDZK1 T raises serum urate'],
    ['rs1552224', 'A', 'ARAP1 A increases the odds of type 2 diabetes'],
    ['rs1799884', 'T', 'GCK T raises HbA1c (a blood glucose measure)'],
    ['rs1883025', 'C', 'ABCA1 C raises HDL cholesterol'],
    ['rs2066865', 'A', 'FGG A increases the odds of venous thromboembolism'],
    ['rs2068888', 'G', 'CYP26A1 G raises fasting triglycerides'],
    ['rs2954038', 'A', 'TRIB1AL A raises HDL cholesterol'],
    ['rs3101336', 'C', 'LINC02796 C raises body mass index'],
    ['rs3817334', 'T', 'MTCH2 T raises body mass index'],
    ['rs4737009', 'A', 'ANK1 A raises HbA1c (a blood glucose measure)'],
    ['rs4846914', 'A', 'GALNT2 A raises HDL cholesterol'],
    ['rs6021247', 'A', 'NFATC2 A raises systolic blood pressure'],
    ['rs7138803', 'A', 'BCDIN3D - RPL35AP28 A raises body mass index'],
    ['rs9895661', 'T', 'BCAS3 T raises serum urate'],
    ['rs9958734', 'C', 'LIPG C raises HDL cholesterol'],
    ['rs10128711', 'C', 'SPTY2D1 C raises total cholesterol'],
    ['rs10182181', 'G', 'ADCY3 - DNAJC27 G raises body mass index'],
    ['rs10968576', 'G', 'LINGO2 G raises body mass index'],
    ['rs11257655', 'T', 'CDC123 - RN7SL198P T raises fasting glucose'],
    ['rs12429545', 'A', 'ZNF646P1 - LINC00558 A raises body mass index'],
    ['rs12454712', 'C', 'BCL2 C raises body mass index'],
    ['rs12578595', 'C', 'RN7SKP15 - PTHLH C increases the odds of type 2 diabetes'],
    ['rs13021737', 'G', 'LINC01875 - TMEM18 G raises body mass index'],
    ['rs16986953', 'A', 'LINC01808 - CISD1P1 A increases the odds of coronary artery disease'],
    ['rs17477177', 'C', 'CCDC71L - LINC02577 C raises pulse pressure (a blood pressure measure)'],
    ['rs17730281', 'G', 'WDR72 G raises kidney function (eGFR)'],
```
6. `research/evidence/sources.jsonl`, `retrievals.jsonl`, `claims.jsonl`, `history.jsonl`: section 9, then `python3 scripts/research_evidence.py check`.
7. Release-time only: `pnpm run packs:shipped-hashes` (shipped pack hashes change). `src/lib/marker-packs/manifest.json` carries no per-pack counts and needs no edit.
8. Not affected: `ARCHITECTURE.md` (no file layout change), `prs_registry.json`, `models.jsonl`, `source_registry.json`.
9. `README.md`/`TASKS.md`: only if the public marker count is quoted; none was found in the files grepped (no occurrence of 1,232 or 947).
10. Verification to run after applying: `pnpm run validate:packs`, `pnpm run audit:resources`, `pnpm run audit:directional-copy`, `pnpm run audit:markers`, `pnpm run audit:pack-sources -- --live --links`,
    `python3 scripts/backfill_allele_sets.py audit --cache <cache>` (this script fetches every uncached set rsID from NCBI at its own pace; use an existing cache), `pnpm test`, `python3 scripts/research_evidence.py check`.
    Stop `tauri:dev` first.

## 11. Validation performed and what was not

Performed (local, on a copy at `/tmp/.../scratchpad/exp-metabolic/tmp2` of `scripts/`, `src/`, `src-tauri/App/`, `research/evidence/`, with the rows applied; the live repository was not touched):

- `node scripts/validate_marker_packs.mjs`: passes (1,265 curated markers = 1,232 + 33; mirrors identical; layperson warning gone).
- `audit_resource_quality.mjs`, `audit_directional_copy.mjs` (first run found 4 rows whose trait word was not in its vocabulary: HbA1c and pulse pressure; copy fixed to name the measured quantity; second run `Issues: none`), `audit_marker_semantics.mjs`, `audit_direction_coverage.mjs`, `audit_content_quality.mjs` (same one pre-existing warning as the baseline), `audit_pack_sources.mjs` (offline; 132 source records attributed to the new rows, none flagged).
- `python3 scripts/research_evidence.py check` with the section-9 rows appended: no errors (a first draft failed on source kind, terms values, retrieval method and cross-source ids; fixed).
- The `classify()`/`parse_forward_alleles()` logic of `scripts/backfill_allele_sets.py` run offline on the 33 dbSNP records: `verified` for all 33; computed sets equal the proposed sets. (The script's own `audit` command was **not** run: it would fetch ~1,000 uncached rsIDs from NCBI.)
- `npx vitest run src/lib/utils/markerPackAlleles.test.ts` in the copy: 48 passed.

Not performed: the V2 re-read (blocked, section 1.2), `audit:pack-sources --live`, the Rust test suite, the full vitest suite and `pnpm run check/build`, paper full-text reading (so no `primary_source_checked` evidence), and any check that a specific vendor chip contains a marker.

## 12. Risks, warnings and decisions needed

Red-team of this recommendation:

- **Independence is argued, not proven.** The V2 `cohort` tags were not read. East Asian vs European pairs are safe from sample overlap;
  the African/Hispanic-partner pairs (rs676210, rs4846914, rs11257655, rs10968576, rs2066865) are the weakest.
  Decision: hold those five until V2 cohort tags are read, or accept them as listed.
- **Directions were read from the release file, not V2.** The two are the same curated records; a V2 re-read is still the project rule
  and should be completed before merge (66 lookups at a slow rate). Decision: authorise a slow V2 pass now or after the rate limit clears.
- **Small effects, many near-identical rows.** Nine BMI loci, five BP loci and seven lipid loci each move a trait by a small amount. The
  copy is deliberately modest, but the user may prefer fewer rows. Cut order if trimming: the BMI rows beyond TMEM18, NEGR1, ADCY3 and
  MTCH2, then BP rows with a Japanese-only partner of P near 1E-8 (rs1173771, rs1327235, rs17477177).
- **Heterogeneous effect-evidence units.** Betas use the Catalog "unit"; kg/m2, mmHg and mg/dL appear for some records only. The row text avoids numbers; units are in `effect_evidence.phenotype`.
- **HbA1c rows with non-glycaemic biology.** rs4737009 (ANK1) and rs1046896 (FN3KRP) shift HbA1c largely through red-cell or glycation biology, not glucose;
  the `confirm_with` lists fasting glucose and, for ANK1, a blood count. Decision: keep as `trait` rows or move them to research-only.
- **Locus-redundancy test is coarse.** 500 kb on GRCh37 positions plus gene symbol; 527 of 963 pack rsIDs had positions from the manifests
  (the rest are gene-symbol only). A few distinct second signals may sit in the 77 "redundant locus" rejects.
- **Not covered by this pass:** Lp(a), apoB, TG-rich lipoprotein SNPs beyond the listed loci (no common GSA marker passed gate 1), electrolytes
  (Mg, Na, K, Ca: only European UK Biobank/MVP records, rejected at gate 1), stroke, gout-specific loci (single European family), fatty-liver
  loci other than the already-curated PNPLA3/TM6SF2 family, and X-chromosome sites (rs5945326 held).
- **Raw array handling:** none of the proposed sites is multi-allelic with a common third allele, none is an indel, none is on a sex chromosome.

Exact next action: (1) authorise or run the slow V2 re-read of the 33 pairs; (2) apply sections 6 to 9 to the repository in one change with
the mirrors, then run the verification list in section 10 item 10; (3) renumber the registry placeholders.
