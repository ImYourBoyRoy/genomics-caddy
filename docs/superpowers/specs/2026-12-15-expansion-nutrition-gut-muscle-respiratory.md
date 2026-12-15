# Expansion dossier: nutrition, gut, muscle, bone, dental, respiratory and allergy packs

Status: research dossier for integrators. Nothing in this document has been applied. No marker pack, registry file, script, `TASKS.md`, `AGENTS.md`, `README.md`, `ARCHITECTURE.md` or other spec was edited; the only repository file written is this one. Prepared 2026-12-15 by the nutrition / gut / muscle / bone / dental / respiratory / allergy expansion research agent. Placeholder registry IDs (`S-X-*`, `R-X-*`, `C-X-*`, `H-X-*`) must be renumbered by the integrator.

## 0. Summary

- Scope: packs `nutrients`, `digestive_gut_microbiome`, `muscle_performance_recovery`, `bone_growth_mineral_density`, `dental_oral_health`, `respiratory_airway`, `allergy_atopy_mast_cell`. Healthy-expansion brief: replicated common variants for vitamins and minerals, intake traits, gut, muscle, bone and growth, dental, lung and allergy traits.
- **29 PROMOTE, 32 RESEARCH-ONLY, 553 REJECT** among the 614 rsIDs that had two or more concordant GWAS Catalog papers in a screened trait family and were not already in a pack (breakdown in section 1.4). No dental-pack candidate passed (section 2.4).
- New rows by pack: nutrients 7, digestive_gut_microbiome 12, muscle_performance_recovery 2, bone_growth_mineral_density 3, respiratory_airway 3, allergy_atopy_mast_cell 2, dental_oral_health 0. `discovery_records` would rise by 29.
- All proposed rows were pre-validated in a throwaway copy of the packs (not the repository): `scripts/validate_marker_packs.mjs`, `audit_directional_copy.mjs`, `audit_resource_quality.mjs` pass (section 5). Cargo/Vitest tests and the registry validator were NOT run.
- Existing-row audit (section 6): 87 existing A/B/D/directional rows were checked against the GWAS Catalog. Hard failures include one palindromic `risk` row with no strand basis (rs12934922), one more `risk` row with only candidate-gene support (rs7501331), one `risk` row whose tier claims replication it does not have (rs1800566, functional evidence only), three palindromic or array-less rows asserting a locus effect (rs3740393, rs6013897, rs3915499), and **three bone rows whose gene label contradicts their GRCh38 position** (rs6426749 labelled WNT16, rs16945612 labelled MEF2C, rs13204965 labelled ESR1).
- Direction-handling note: an early version of the per-rsID analysis flipped the direction of records that report the reverse-strand letter (for example T instead of A). It was found during review, fixed (strand-aware alignment against the forward allele set), and the whole survivor analysis was re-run; six rows (rs12568930, rs12720356, rs3024493, rs16940186, rs7134599, rs118115924) were recovered and one (rs4233949) was removed as palindromic (section 1.3).

### 0.1 Top-line table (PROMOTE rows)

| rsID | Pack | Locus | Trait and effect allele | Independent clusters | Arrays (GSA v1 / v2 / v3 / OE24) | Tier |
| --- | --- | --- | --- | --- | --- | --- |
| rs2472297 | nutrients | CYP1A1/CYP1A2 | habitual coffee/caffeine intake: T allele is higher | CCGC, UK Biobank-derived, separate cohort (PMID 27702941) | - / N / N / N | B |
| rs4410790 | nutrients | AHR | habitual coffee/caffeine intake: T allele is lower | CCGC, UK Biobank-derived | N / N / N / - | B |
| rs34324219 | nutrients | TCN1 | serum vitamin B12: A allele is lower | separate cohort (PMID 25147783), separate cohort (PMID 28334792), separate cohort (PMID 39414775) | N / N / N / - | C |
| rs3925584 | nutrients | MPPED2/DCDC1 | serum magnesium: T allele is higher | separate cohort (PMID 20700443), separate cohort (PMID 39024449) | N / N / N / N | B |
| rs13146355 | nutrients | SHROOM3 | serum magnesium: A allele is higher | separate cohort (PMID 20700443), separate cohort (PMID 39024449) | N / N / N / - | B |
| rs4072037 | nutrients | MUC1 | serum magnesium: T allele is higher | separate cohort (PMID 20700443), separate cohort (PMID 26058915) | N / N / N / N | B |
| rs2229738 | nutrients | CPT1A | omega-3 share of total blood fatty acids: T allele is lower | Nightingale-33cohort-noUKB, UK Biobank-derived | V / V / N / A | B |
| rs10761659 | digestive_gut_microbiome | 10q21 (LINC02929/ALDH7A1P4 region) | inflammatory bowel disease (Crohn’s disease / IBD) odds: G allele is higher | IIBDGC, UK Biobank-derived | N / N / N / - | B |
| rs2836878 | digestive_gut_microbiome | 21q22 (LINC02940/RPL23AP12 region) | ulcerative colitis / IBD odds: G allele is higher | IIBDGC, UK Biobank-derived | N / N / N / N | B |
| rs6017342 | digestive_gut_microbiome | HNF4A region (Catalog: LINC01620) | ulcerative colitis odds: C allele is higher | IIBDGC, UK Biobank-derived | N / N / N / N | B |
| rs6426833 | digestive_gut_microbiome | RNF186/OTUD3 | ulcerative colitis odds: A allele is higher | IIBDGC, UK Biobank-derived, separate cohort (PMID 39024449) | N / N / N / N | B |
| rs3764147 | digestive_gut_microbiome | LACC1 | Crohn’s disease odds: G allele is higher | IIBDGC, separate cohort (PMID 37523193) | N / N / N / N | B |
| rs2816958 | digestive_gut_microbiome | NR5A2 | ulcerative colitis odds: G allele is higher | IIBDGC, UK Biobank-derived | N / N / N / N | B |
| rs7609897 | digestive_gut_microbiome | COLQ | diverticular disease odds: G allele is higher | UK Biobank-derived, separate cohort (PMID 28585551) | N / N / N / - | B |
| rs11559024 | muscle_performance_recovery | CKM | serum creatine kinase: C allele is lower | separate cohort (PMID 26838040), separate cohort (PMID 39024449) | N / N / N / N | B |
| rs61751507 | muscle_performance_recovery | CPN1 | serum creatine kinase: T allele is lower | separate cohort (PMID 26838040), separate cohort (PMID 39024449) | N / N / N / - | C |
| rs884205 | bone_growth_mineral_density | TNFRSF11A | bone mineral density: A allele is lower | GEFOS, UK Biobank-derived | N / N / N / N | B |
| rs1878526 | bone_growth_mineral_density | 2q14 (LINC01956/THORLNC region) | bone mineral density: A allele is higher | GEFOS, UK Biobank-derived | N / N / N / N | B |
| rs17280293 | respiratory_airway | ADGRG6 | FEV1/FVC ratio: G allele is higher | UK Biobank-derived, separate cohort (PMID 41565855) | V / V / V / N | B |
| rs1529672 | respiratory_airway | RARB | FEV1/FVC ratio: A allele is higher | UK Biobank-derived, separate cohort (PMID 21946350) | N / N / N / N | B |
| rs2571445 | respiratory_airway | TNS1 | FEV1: G allele is higher | UK Biobank-derived, separate cohort (PMID 20010834) | N / N / - / N | B |
| rs1059513 | allergy_atopy_mast_cell | STAT6 | allergic sensitization / allergic disease odds: T allele is higher | UK Biobank-derived, separate cohort (PMID 22075330), separate cohort (PMID 23817571) | N / N / N / N | B |
| rs2155219 | allergy_atopy_mast_cell | 11q13.5 (EMSY/LINC02757 region) | allergic disease / sensitization odds: T allele is higher | 23andMe, separate cohort (PMID 22036096), separate cohort (PMID 23817571) | N / N / N / N | B |
| rs12568930 | digestive_gut_microbiome | 1p36 (ZBTB40 region; Catalog: PPIAP34/ZBTB40) | inflammatory bowel disease odds: T allele is higher | IIBDGC, UK Biobank-derived | N / N / N / - | C |
| rs12720356 | digestive_gut_microbiome | TYK2 | inflammatory bowel disease odds: C allele is higher | IIBDGC, UK Biobank-derived | N / N / N / N | B |
| rs3024493 | digestive_gut_microbiome | IL10 | ulcerative colitis odds: A allele is higher | IIBDGC, UK Biobank/FinnGen-derived | N / N / N / - | B |
| rs16940186 | digestive_gut_microbiome | 16q24.1 (Catalog: LINC01082/LINC02132) | ulcerative colitis odds: C allele is higher | UK Biobank/FinnGen-derived, separate cohort (PMID 23511034) | N / N / N / N | C |
| rs7134599 | digestive_gut_microbiome | IFNG-AS1 region (12q15) | ulcerative colitis / inflammatory bowel disease odds: A allele is higher | IIBDGC, UK Biobank/FinnGen-derived | N / N / N / N | C |
| rs118115924 | bone_growth_mineral_density | DDN/WNT1 region (12q13.12) | bone mineral density: T allele is lower | GEFOS, UK Biobank-derived | V / V / V / - | B |

Array codes: N exact name, A alias, V name variant (vendor probe named `GSA-rsX` or `seq-rsX` at the same GRCh37 position with matching alleles), P position plus compatible probe alleles, `-` absent. Membership in a base manifest does not prove that a given vendor chip carries the marker.

## 1. Method, gate policy and conventions

### 1.1 Sources and access

All data came from public APIs, read sequentially with an honest user agent and a pause of about 1.5 s between requests: GWAS Catalog REST V2 (`/gwas/rest/api/v2`), Ensembl REST (GRCh38 and GRCh37 servers), NCBI E-utilities (PubMed esummary; PMC efetch for one full text), Europe PMC REST (search and full text). Illumina manifests were the copies already stored under `research/artifacts/` (read from the zips, nothing extracted into the repository). `robots.txt` was treated as advisory per the project owner. No CAPTCHA, login, paywall or challenge was met and no site blocked the run; one transient HTTP 429 and several HTTP 500s are listed in section 8. Raw responses are in the git-ignored `research/artifacts/exp-nutrition-2026-12-15/` (content-addressed `<sha256>.bin` plus `retrieval_log.jsonl`, 1029 logged requests). Raw DNA fixtures were never opened; no genotype or personal data appears anywhere in this document.

### 1.2 Gates applied (all mandatory, fail closed)

1. At least two concordant, independent studies. Different cohorts; every UK Biobank-derived record counts as one cluster; overlapping consortia are collapsed (IIBDGC meta-analyses, CELIAC UK/NL/IT, GIANT, GEFOS, the Coffee and Caffeine Genetics Consortium, COPDGene-ECLIPSE-GenKOLS, GABRIEL, 23andMe). Direction is computed from the GWAS Catalog V2 odds ratio or beta text for the reported allele, not from the reported "risk allele" label. Genome-wide significance (P <= 5e-8) per record.
2. Non-palindromic site. The test uses the forward allele set after discarding alleles below 0.1% in every Ensembl-served gnomAD/1000 Genomes population, so a nominal tri-allelic site whose third allele is rare is treated as the biallelic site it effectively is (this removed rs4233949, a C/G site, which the nominal allele string had let through).
3. On at least one of the base manifests GSA-24 v1.0, v2.0, v3.0 or OmniExpress-24 v1.3 (exact name, alias, name variant or position-plus-alleles match; same scan method as `research/artifacts/derived-array-manifest-coverage-2026-12-14/`; see claims `C-PACKS-MANIFEST-MEMBERSHIP-2026-12-14` and `C-R1-COVERAGE-2026-12-14`). A site on no GSA revision fails. **Curatorial cut added by this dossier:** a site on two or fewer of the four manifests is held at RESEARCH-ONLY (decision D3).
4. Effect-allele direction verified against the strand-aware record set and written in `orientation_source`.
5. Forward-strand GRCh38 allele set from Ensembl (dbSNP-derived), alleles at least 0.001 in gnomAD genomes or 1000 Genomes. dbSNP itself was not queried (Ensembl mirrors it); an NCBI cross-check at integration is recommended.
6. Phenotype and population applicability stated per row.

Other rules applied: severity is effect size, never tier (no row carries `high_risk` or `effect_magnitude`); continuous biomarkers and intake or lung-function traits are `trait`; disease-odds rows are `risk` with `susceptibility_context` semantics; single-study, MTAG, candidate-gene and small-sample hits stay out; no diagnosis, no supplement or medication directive from a SNP; no PRS sums. Effect allele convention for `trait` rows: the allele whose direction is stated in the interpretation text (sometimes the higher-trait allele, sometimes the rarer one); the row text and `orientation_source` always name the direction.

### 1.3 Pipeline

1. 75 GWAS Catalog trait sets (EFO/MONDO ids, p <= 5e-8, up to three pages of 200 sorted by P for very large traits) covering circulating vitamins, minerals and NMR metabolites, coffee/tea/alcohol intake, IBD, coeliac, gallstones, diverticular and peptic ulcer disease, grip strength and lean mass, creatine kinase, BMD, fracture, osteoporosis, height, dental caries and periodontitis, FEV1, FVC, FEV1/FVC, peak flow, COPD, asthma, allergic disease, sensitization, IgE and eosinophils: 15,113 usable single-SNP associations at 8,233 distinct rsIDs (102 already in some pack).
2. Families: 745 rsIDs had two or more papers in one trait family; 653 had two or more concordant papers (strand-aware alignment); 614 of those are in no pack.
3. Ensembl GRCh38 plus GRCh37 with population frequencies (batches of 40), then the manifest scan, for the 614 candidates plus further rsIDs examined during review (736 in all); dbSNP-style forward allele sets and the palindrome test from the frequency-filtered set.
4. Independence: Catalog study records (cohort, sample, ancestry) plus manual overlap groups. Open full text was read where overlap mattered: Ferreira 2017 (PMID 29083406; Europe PMC) includes UK Biobank and 23andMe; Karjalainen 2024 (PMID 38448586; NCBI PMC) excludes UK Biobank (used only as an independent look-up); Young 2021 calcium records reproduce the O'Seaghdha 2013 CHARGE betas and P values exactly; the 2024 dental-caries record includes the GLIDE data of Shungin 2019; Waage 2018 (PMID 30013184) is not open access, so its overlap with EAGLE/Ferreira was not checked and it is never counted toward gate 1.
5. Strand and frequency check: for each cited record the Catalog risk-allele frequency was compared with gnomAD in the matching ancestry (non-Finnish European, East Asian, African, South Asian). No European record differs by more than 0.12. Records that name the complementary letter (for example T for forward A) are mapped to the forward letter before directions are compared; this was the source of the analysis error described below.
6. **Error found and fixed during review.** The first per-rsID pass (`final.analyse`) flipped direction whenever the reported letter differed from the most common letter, so a record naming the reverse-strand letter was treated as the opposite allele. The first-stage family concordance already handled complements; the per-rsID stage did not. Strand-aware alignment against the Ensembl forward allele set was added and all survivors re-analysed. Effect: no previously accepted row changed direction (every cited letter of the 29 rows is a forward letter); rs12568930, rs12720356 and rs3024493 (which had been mislabelled "discordant") were recovered; the nominal-allele-string palindrome shortcut was replaced by the frequency-filtered set, which removed rs4233949, rs71390846 and rs1550532.

### 1.4 Funnel

| Stage | rsIDs | Verdict for those removed |
| --- | --- | --- |
| Distinct rsIDs with a usable GWS record in a screened family | 8,233 | |
| Already in some pack (not candidates) | 102 | not applicable |
| Fewer than two concordant papers in one screened family | 7,517 | REJECT (gate 1) |
| Two or more concordant papers, in no pack | 614 | |
| Palindromic (effective allele set A/T or C/G) | 66 | REJECT (gate 2) |
| Non-palindromic but on no GSA revision | 338 | REJECT (gate 3) |
| Pass gates 2 and 3 | 210 | |
| Fewer than two independent clusters, or discordant | 143 | REJECT (gate 1) |
| Survive gates 1-3 | 67 | |
| of which PROMOTE | 29 | |
| of which RESEARCH-ONLY (curation, scope, locus, array cut, unverified overlap) | 32 | |
| of which REJECT (gate 1 or 4 failure found on inspection) | 6 | |

Totals over the 614: **29 PROMOTE, 32 RESEARCH-ONLY, 553 REJECT**. Counts reconcile: 29+32+553=614. Appendix A lists the rsIDs removed at gates 2, 3 and 1 so a later reviewer can re-check them. The 7,517 single-paper rsIDs are not listed.

### 1.5 Existing-pack deduplication

No PROMOTE rsID is already in any pack, in `discovery_catalog.json`, or proposed by another expansion dossier as a PROMOTE: the metabolic-cardio-kidney dossier lists rs2472297, rs4410790, rs3925584, rs13146355, rs4072037, rs2229738 and rs2571445 only inside its "gate 1: independent replication not established" reject list (checked 2026-12-15); the hormone-immune-thyroid dossier proposes rs3764147 (Crohn disease, LACC1) for `immune_autoimmune_general`, which collides with this dossier; the same dossier lists rs56167332 and rs4728142 (see section 2.3). The neuro-sleep-pain and skin-hair dossiers do not mention any rsID in this document.

## 2. (a) Candidate table

### 2.1 PROMOTE: gate results

G1 independent replication, G2 non-palindromic, G3 on a GSA revision, G4 direction verified, G5 forward GRCh38 allele set, G6 applicability. All six pass for every row below; the table shows the evidence behind each gate.

| rsID | G1 clusters (papers) | G2 forward set (palindromic?) | G3 manifests | G5 position (GRCh38 / GRCh37) | Effect allele frequency (gnomAD all / non-Finnish European) | G6 applicability | Nearest existing pack rows |
| --- | --- | --- | --- | --- | --- | --- | --- |
| rs2472297 | CCGC (25288136,21357676); UK Biobank-derived (33287642); separate cohort (PMID 27702941) (27702941) | C/T (no) | GSA v1:- GSA v2:N GSA v3:N OE24:N | chr15:74735539 / chr15:75027880 | T: 0.152 / 0.243 | European ancestry (T about 24% in gnomAD non-Finnish Europeans, 15% across all gnomAD genomes); habitual coffee/caffeine intake, not caffeine tolerance. | rs762551 14.0 kb (core,digestive_gut_microbiome,pgx,sleep); rs1048943 14.9 kb (hormones_reproductive); rs4646903 16.2 kb (hormones_reproductive) |
| rs4410790 | CCGC (21490707,25288136); UK Biobank-derived (33287642,32193382) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr7:17244953 / chr7:17284577 | T: 0.459 / 0.374 | European ancestry (T about 37% in Europeans, 46% in the global gnomAD genome set); habitual coffee/caffeine intake. | none within 250 kb |
| rs34324219 | separate cohort (PMID 39414775) (39414775); separate cohort (PMID 25147783) (25147783); separate cohort (PMID 28334792) (28334792) | A/C (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr11:59855905 / chr11:59623378 | A: 0.0893 / 0.114 | South Asian (UK and India) and mostly European-ancestry stroke-case cohorts; the effect allele is about 11% in non-Finnish Europeans and 9% across gnomAD genomes. | none within 250 kb |
| rs3925584 | separate cohort (PMID 20700443) (20700443); separate cohort (PMID 39024449) (39024449) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr11:30738788 / chr11:30760335 | T: 0.648 / 0.546 | European ancestry (T about 55-65%); serum magnesium level, a blood test. | none within 250 kb |
| rs13146355 | separate cohort (PMID 20700443) (20700443); separate cohort (PMID 39024449) (39024449) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr4:76490987 / chr4:77412140 | A: 0.331 / 0.445 | European ancestry (A about 33-45%); serum magnesium level, a blood test. | none within 250 kb |
| rs4072037 | separate cohort (PMID 20700443) (20700443); separate cohort (PMID 26058915) (26058915) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr1:155192276 / chr1:155162067 | T: 0.586 / 0.533 | European and African American ancestry cohorts; serum magnesium level, a blood test. | rs12752133 43.3 kb (sleep); rs76763715 43.6 kb (sleep) |
| rs2229738 | Nightingale-33cohort-noUKB (38448586); UK Biobank-derived (41044249,35213538) | C/T (no) | GSA v1:V GSA v2:V GSA v3:N OE24:A | chr11:68794860 / chr11:68562328 | T: 0.0549 / 0.0747 | European ancestry (T about 5-7%); NMR-measured circulating omega-3 share, not dietary intake. | none within 250 kb |
| rs10761659 | IIBDGC (26192919,23128233,21102463); UK Biobank-derived (33608531) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr10:62685804 / chr10:64445564 | G: 0.438 / 0.541 | European ancestry (G about 44-54%). | none within 250 kb |
| rs2836878 | IIBDGC (26192919,23128233,21297633); UK Biobank-derived (33608531,37002690) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr21:39093608 / chr21:40465534 | G: 0.771 / 0.73 | European ancestry (G about 73-77%). | none within 250 kb |
| rs6017342 | IIBDGC (23128233,21297633); UK Biobank-derived (33608531,37002690) | A/C (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr20:44436388 / chr20:43065028 | C: 0.626 / 0.533 | European ancestry (C about 53-63%). | rs73598374 215.2 kb (sleep) |
| rs6426833 | IIBDGC (23128233,21297633); UK Biobank-derived (37002690); separate cohort (PMID 39024449) (39024449) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr1:19845367 / chr1:20171860 | A: 0.522 / 0.534 | European ancestry, with directionally concordant African American evidence (A about 52-53%). | none within 250 kb |
| rs3764147 | IIBDGC (23128233,18587394,21102463); separate cohort (PMID 37523193) (37523193) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr13:43883789 / chr13:44457925 | G: 0.269 / 0.231 | European and Korean ancestry (G about 23-27% in Europeans, 35% in the Korean cohort). | none within 250 kb |
| rs2816958 | IIBDGC (26192919,23128233); UK Biobank-derived (37002690) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr1:200132792 / chr1:200101920 | G: 0.847 / 0.887 | European ancestry (G about 85-89%). | none within 250 kb |
| rs7609897 | UK Biobank-derived (30177863); separate cohort (PMID 28585551) (28585551) | G/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr3:15461174 / chr3:15502681 | G: 0.779 / 0.77 | European ancestry (UK and Icelandic biobanks). | none within 250 kb |
| rs11559024 | separate cohort (PMID 39024449) (39024449); separate cohort (PMID 26838040) (26838040) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr19:45317925 / chr19:45821183 | C: 0.0104 / 0.0161 | European ancestry (C about 1-2%); serum creatine kinase level. | rs8111989 12.0 kb (muscle_performance_recovery); rs2229918 91.7 kb (sleep) |
| rs61751507 | separate cohort (PMID 39024449) (39024449); separate cohort (PMID 26838040) (26838040) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr10:100069757 / chr10:101829514 | T: 0.0346 / 0.0479 | European ancestry (T about 3-5%); serum creatine kinase level. | rs3740066 225.3 kb (thyroid_autoimmune) |
| rs884205 | GEFOS (22504420,19801982); UK Biobank-derived (30598549,28869591) | A/C (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr18:62387624 / chr18:60054857 | A: 0.188 / 0.251 | European ancestry (A about 19-25%); DXA and heel-ultrasound bone density. | none within 250 kb |
| rs1878526 | GEFOS (22504420); UK Biobank-derived (30598549,28869591,42432248) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr2:118281022 / chr2:119038598 | A: 0.242 / 0.211 | European ancestry (A about 21-24%); DXA and heel-ultrasound bone density. | none within 250 kb |
| rs17280293 | UK Biobank-derived (30804560,36914875); separate cohort (PMID 41565855) (41565855) | A/G (no) | GSA v1:V GSA v2:V GSA v3:V OE24:N | chr6:142367832 / chr6:142688969 | G: 0.0242 / 0.0284 | European and East Asian ancestry cohorts; lung function (FEV1/FVC), not disease. | none within 250 kb |
| rs1529672 | UK Biobank-derived (30804560,36914875); separate cohort (PMID 21946350) (21946350) | A/C (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr3:25479091 / chr3:25520582 | A: 0.192 / 0.166 | European ancestry; lung function (FEV1/FVC), not disease. | none within 250 kb |
| rs2571445 | separate cohort (PMID 20010834) (20010834); UK Biobank-derived (28166213,30804560,36914875) | A/G (no) | GSA v1:N GSA v2:N GSA v3:- OE24:N | chr2:217818431 / chr2:218683154 | G: 0.661 / 0.606 | European ancestry (G about 61-66%); lung function (FEV1), not disease. | none within 250 kb |
| rs1059513 | separate cohort (PMID 23817571) (23817571); separate cohort (PMID 22075330) (22075330); UK Biobank-derived (29083406) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr12:57095926 / chr12:57489709 | T: 0.92 / 0.895 | European ancestry (T about 90-92%). | rs11172113 37.6 kb (pain_migraine_sensory) |
| rs2155219 | 23andMe (23817569); separate cohort (PMID 23817571) (23817571); separate cohort (PMID 22036096) (22036096) | G/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr11:76588150 / chr11:76299194 | T: 0.522 / 0.505 | European ancestry (T about 50-52%). | rs10160518 2.5 kb (connective_tissue) |
| rs12568930 | IIBDGC (23128233,26192919); UK Biobank-derived (33608531) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr1:22375738 / chr1:22702231 | T: 0.793 / 0.829 | European ancestry (T about 79-83%). | rs6426749 9.2 kb (bone_growth_mineral_density); rs7521902 211.5 kb (hormones_reproductive,skin_hair_dermatology) |
| rs12720356 | IIBDGC (26192919,21102463); UK Biobank-derived (33608531) | A/C (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr19:10359299 / chr19:10469975 | C: 0.0573 / 0.0858 | European ancestry only (C about 6% in all gnomAD genomes, 9% in non-Finnish Europeans, absent in East Asians). | rs2304256 5.7 kb (immune_autoimmune_general); rs34536443 6.9 kb (immune_autoimmune_general); rs2305795 243.9 kb (sleep) |
| rs3024493 | IIBDGC (20228798); UK Biobank/FinnGen-derived (34594039,42355477) | A/C (no) | GSA v1:N GSA v2:N GSA v3:N OE24:- | chr1:206770623 / chr1:206943968 | A: 0.109 / 0.157 | European ancestry (A about 16% in non-Finnish Europeans, 11% across gnomAD genomes, 3% in East Asians). | rs1800872 2.4 kb (thyroid_autoimmune); rs1800896 2.9 kb (allergy_atopy_mast_cell,thyroid_autoimmune); rs3024505 4.1 kb (allergy_atopy_mast_cell,digestive_gut_microbiome,immune_autoimmune_general) |
| rs16940186 | UK Biobank/FinnGen-derived (42355477); separate cohort (PMID 23511034) (23511034) | C/T (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr16:85976134 / chr16:86009740 | C: 0.171 / 0.164 | European and Korean ancestry (C about 16% in non-Finnish Europeans, 25% in East Asians). | none within 250 kb |
| rs7134599 | IIBDGC (23128233,21297633); UK Biobank/FinnGen-derived (34594039) | A/G (no) | GSA v1:N GSA v2:N GSA v3:N OE24:N | chr12:68106295 / chr12:68500075 | A: 0.316 / 0.382 | European ancestry (A about 38%); the multi-biobank replication pools several ancestries. | none within 250 kb |
| rs118115924 | UK Biobank-derived (30598549,28869591,42432248); GEFOS (29304378) | G/T (no) | GSA v1:V GSA v2:V GSA v3:V OE24:- | chr12:48985754 / chr12:49379537 | T: 0.0071 / 0.0117 | European ancestry (T about 1.2% in non-Finnish Europeans); heel-ultrasound and total-body DXA bone density. | none within 250 kb |

### 2.2 PROMOTE: evidence per row

Each block lists the cited Catalog records (reported allele, effect as stored in the Catalog, P, risk-allele frequency, sample as listed in the Catalog study record) and the direction of the **curated effect allele** after strand-aware alignment. "Same cluster" records not cited are listed but not counted.

#### rs2472297 (CYP1A1/CYP1A2): CYP1A1-CYP1A2 intergenic variant (habitual coffee intake)

- Verdict: **PROMOTE** to `nutrients.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **higher** habitual coffee/caffeine intake.
- Site: GRCh38 chr15:74735539 (GRCh37 chr15:75027880); Ensembl allele string C/A/T; forward set used `['C', 'T']`; not palindromic. Arrays: GSA v1: absent; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (3 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 25288136 | GCST002650 (Cornelis MC; 2015) | CCGC | 91,462 European ancestry individuals | T | 0.14 unit increase | 2e-24 | 0.24 | higher |
| 21357676 | GCST000992 (Sulem P; 2011) | CCGC | 5,840 European ancestry individuals, 771 Sorbian (founder/genetic isolate) individuals | T | 0.31 cups per day increase | 5e-14 | 0.265 | higher |
| 33287642 | GCST011126 (Said MA; 2020) | UK Biobank-derived | 362,316 European ancestry individuals | C | 0.10487 unit decrease | <1e-300 | 0.731645 | higher |
| 27702941 | GCST003851 (Cornelis MC; 2016) | separate cohort (PMID 27702941) | 5,323 European ancestry individuals | T | 9.58 Z-score increase | 9e-22 | 0.27 | higher |

Other Catalog records for this family (not cited, not counted): 32193382 GCST90132984 (UK Biobank-derived, C, 0.0685684 unit decrease); 31046077 GCST008526 (UK Biobank-derived, T, 0.0447 unit increase); 31837886 GCST010108 (UK Biobank-derived, T, 0.136 cups per day increase); 35585065 GCST90094735 (UK Biobank-derived, T, 0.20304 unit increase); 35347128 GCST90140932 (separate cohort (PMID 35347128), T, 0.25 unit decrease); 37253714 GCST90299557 (separate cohort (PMID 37253714), T, 0.142 unit decrease).

Notes: Absent from GSA v1.0 (probe present on v2.0, v3.0, OE24). Same CYP1A locus as the existing rs762551 (CYP1A2*1F, 14.0 kb away; digestive pack, C-tier, no allele set); rs2472297 is the genome-wide-significant tag, so keep both or let it supersede the candidate-gene row. The plasma caffeine-metabolite record (Cornelis 2016) is a paraxanthine-to-caffeine ratio: T raises the ratio, i.e. faster caffeine clearance, the biologically expected counterpart of higher coffee intake. Catalog UKB records name C with a decrease, which flips to T raising intake.

#### rs4410790 (AHR): AHR region variant (habitual coffee intake)

- Verdict: **PROMOTE** to `nutrients.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **lower** habitual coffee/caffeine intake.
- Site: GRCh38 chr7:17244953 (GRCh37 chr7:17284577); Ensembl allele string T/C; forward set used `['T', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 21490707 | GCST001032 (Cornelis MC; 2011) | CCGC | 47,431 European ancestry individuals | T | 0.15 mg/day decrease | 2e-19 | 0.38 | lower |
| 25288136 | GCST002650 (Cornelis MC; 2015) | CCGC | 91,462 European ancestry individuals | T | 0.1 unit decrease | 3e-17 | 0.37 | lower |
| 33287642 | GCST011126 (Said MA; 2020) | UK Biobank-derived | 362,316 European ancestry individuals | T | 0.08137 unit decrease | 2e-249 | 0.364122 | lower |
| 32193382 | GCST90132984 (Cole JB; 2020) | UK Biobank-derived [UKB] | 448,204 European ancestry individuals | T | 0.0568791 unit decrease | 1e-150 | 0.367517 | lower |

Other Catalog records for this family (not cited, not counted): 31046077 GCST008526 (UK Biobank-derived, C, 0.0387 unit increase); 31837886 GCST010108 (UK Biobank-derived, C, 0.108 cups per day increase); 35347128 GCST90140932 (separate cohort (PMID 35347128), C, 0.17 unit decrease); 27702941 GCST003851 (separate cohort (PMID 27702941), T, 8.07 Z-score decrease); 40436827 GCST90662891 (UK Biobank-derived, C, 0.0176278 unit increase).

Notes: Absent from OE24 (present on all three GSA revisions). Two UKB records (Said 2020, Cole 2020) count as one cluster; the two CCGC records (Cornelis 2011 and the 2015 six-new-loci meta-analysis that extends it) count as one cluster. Independent clusters: UKB and CCGC.

#### rs34324219 (TCN1): TCN1 region variant (circulating vitamin B12)

- Verdict: **PROMOTE** to `nutrients.json`, `effect_direction: trait`, tier `C_replicated_in_specific_populations`. Curated effect allele **A** is associated with **lower** serum vitamin B12.
- Site: GRCh38 chr11:59855905 (GRCh37 chr11:59623378); Ensembl allele string C/A; forward set used `['C', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (3 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 39414775 | GCST90448636 (Jacobs BM; 2024) | separate cohort (PMID 39414775) [G&H] | 38,000 South Asian ancestry individuals | A | 0.275 unit decrease | 2e-51 | NR | lower |
| 25147783 | GCST002559 (Keene KL; 2014) | separate cohort (PMID 25147783) | 1,725 European ancestry cases, 258 African ancestry cases, 117 cases | A | 0.292 unit decrease | 5e-11 | 0.104 | lower |
| 28334792 | GCST004161 (Nongmaithem SS; 2017) | separate cohort (PMID 28334792) | 1,001 Indo-European ancestry adults | A | 0.34 pmol/l decrease | 4e-8 | NR | lower |

Notes: Evidence is population-specific: Genes & Health (38,000 British South Asian), an Indian cohort (Nongmaithem 2017, 1,001 adults) and an ischemic-stroke case cohort (Keene 2014, mostly European ancestry cases). The Catalog returned no general-population European GWAS record under this rsID, so the tier is `C_replicated_in_specific_populations`. TCN1 encodes haptocorrin, a B12 carrier; the shift may lower total serum B12 without implying low active B12. Absent from OE24.

#### rs3925584 (MPPED2/DCDC1): MPPED2-DCDC1 region variant (serum magnesium)

- Verdict: **PROMOTE** to `nutrients.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **higher** serum magnesium.
- Site: GRCh38 chr11:30738788 (GRCh37 chr11:30760335); Ensembl allele string T/C; forward set used `['T', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 20700443 | GCST000756 (Meyer TE; 2010) | separate cohort (PMID 20700443) | 15,366 European ancestry individuals | C | 0.01 mmol/L decrease | 5e-16 | 0.45 | higher |
| 39024449 | GCST90475480 (Verma A; 2024) | separate cohort (PMID 39024449) [MVP] | 145,571 European ancestry individuals | T | 0.07105 unit increase | 7e-70 | 0.5475 | higher |

Notes: Independent clusters: CHARGE (Meyer 2010, 15,366 + 8,463 replication) and the Million Veteran Program (Verma 2024, 145,571 European ancestry). Both lists use the same lead SNP. Catalog gives Meyer as C lowers; normalised, T raises.

#### rs13146355 (SHROOM3): SHROOM3 region variant (serum magnesium)

- Verdict: **PROMOTE** to `nutrients.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **A** is associated with **higher** serum magnesium.
- Site: GRCh38 chr4:76490987 (GRCh37 chr4:77412140); Ensembl allele string G/A; forward set used `['G', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 20700443 | GCST000756 (Meyer TE; 2010) | separate cohort (PMID 20700443) | 15,366 European ancestry individuals | G | 0.01 mmol/L decrease | 6e-13 | 0.56 | higher |
| 39024449 | GCST90475480 (Verma A; 2024) | separate cohort (PMID 39024449) [MVP] | 145,571 European ancestry individuals | G | 0.06525 unit decrease | 4e-59 | 0.5558 | higher |

Notes: Absent from OE24. Independent clusters: CHARGE (Meyer 2010) and MVP (Verma 2024). Both records name G with a decrease, so A is the higher-magnesium allele.

#### rs4072037 (MUC1): MUC1 region variant (serum magnesium)

- Verdict: **PROMOTE** to `nutrients.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **higher** serum magnesium.
- Site: GRCh38 chr1:155192276 (GRCh37 chr1:155162067); Ensembl allele string C/A/G/T; forward set used `['C', 'T']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 20700443 | GCST000756 (Meyer TE; 2010) | separate cohort (PMID 20700443) | 15,366 European ancestry individuals | C | 0.01 mmol/L decrease | 2e-36 | 0.46 | higher |
| 26058915 | GCST002933 (Tin A; 2015) | separate cohort (PMID 26058915) | 2,737 African American individuals | C | 0.012 mmol/L decrease | 9e-12 | 0.32 | higher |

Notes: Independent clusters: CHARGE European ancestry (Meyer 2010) and a 2,737-person African American cohort (Tin 2015). The two papers analyse different ancestry groups; the Catalog records list no cohorts for either, so cohort-level overlap between the two discovery samples was not verified from full text. Both records name C with a decrease, so T is the higher-magnesium allele.

#### rs2229738 (CPT1A): CPT1A region variant (omega-3 share of blood fatty acids)

- Verdict: **PROMOTE** to `nutrients.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **lower** omega-3 share of total blood fatty acids.
- Site: GRCh38 chr11:68794860 (GRCh37 chr11:68562328); Ensembl allele string C/G/T; forward set used `['C', 'T']`; not palindromic. Arrays: GSA v1: name variant (seq-rs2229738); GSA v2: name variant (seq-rs2229738); GSA v3: name; OE24: alias (rs17610395).
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 38448586 | GCST90301960 (Karjalainen MK; 2024) | Nightingale-33cohort-noUKB [Multiple] | 4,435 East Asian ancestry individuals, 11,340 South Asian ancestry individuals ... | T | 0.1637 unit decrease | 4e-109 | 0.1086 | lower |
| 41044249 | GCST90501222 (Zoodsma M; 2025) | UK Biobank-derived [UKB] | 434,646 British ancestry individuals, 8,796 British Central/South Asian individuals ... | T | 0.16 % decrease | <1e-300 | NR | lower |
| 35213538 | GCST90092932 (Richardson TG; 2022) | UK Biobank-derived [UKB] | 115,006 European ancestry individuals | C | 0.147282 unit increase | 2e-77 | 0.933986 | lower |

Other Catalog records for this family (not cited, not counted): 39091897 GCST90827908 (UK Biobank-derived, T, 0.267574 unit decrease).

Notes: GSA v1.0 and v2.0 carry the marker only as a probe named seq-rs2229738 (GRCh37 11:68562328, A/G, minus strand, position and alleles match); GSA v3.0 carries rs2229738; OE24 carries it through the alias rs17610395 at the same position. Vendor-chip presence is not proven. Independent clusters: Karjalainen 2024 (33 Nightingale NMR cohorts, UK Biobank excluded per the PMC full text; sample includes 4,435 East Asian and 11,340 South Asian ancestry participants plus Europeans) and the UK Biobank NMR studies (Zoodsma 2025, Richardson 2022; one dataset). Richardson names C with an increase, which flips to T lowering the ratio. Ensembl lists C/G/T; G is below 0.1% in every gnomAD/1000 Genomes population.

#### rs10761659 (10q21 (LINC02929/ALDH7A1P4 region)): 10q21 inflammatory bowel disease locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **G** is associated with **higher** inflammatory bowel disease (Crohn’s disease / IBD) odds.
- Site: GRCh38 chr10:62685804 (GRCh37 chr10:64445564); Ensembl allele string A/C/G; forward set used `['A', 'G']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 26192919 | GCST003043 (Liu JZ; 2015) | IIBDGC | 12,882 European ancestry cases, 21,770 European ancestry controls | G | OR 1.166 | 5e-53 | 0.54 | higher |
| 23128233 | GCST001725 (Jostins L; 2012) | IIBDGC | 12,924 European ancestry cases, 21,442 European ancestry controls | G | OR 1.166 (1.134-1.2) | 6e-46 | 0.543 | higher |
| 21102463 | GCST000879 (Franke A; 2010) | IIBDGC | 6,333 European ancestry cases, 15,056 European ancestry controls | G | OR 1.23 (1.18-1.29) | 4e-22 | 0.538 | higher |
| 33608531 | GCST011501 (Wu Y; 2021) | UK Biobank-derived | 7,045 European ancestry cases, 449,282 European ancestry controls | A | OR 0.89 | 1e-11 | 0.46 | higher |

Notes: Absent from OE24. IBD locus on 10q21 (Catalog maps it to a lncRNA/pseudogene region, not a clean protein-coding gene; the label is the locus). Independent clusters: IIBDGC (Franke 2010, Jostins 2012, Liu 2015 are overlapping IIBDGC meta-analyses, one cluster) and UK Biobank (Wu 2021, which names A with OR 0.89, so G raises). The UKB record has no CI or sample size in the Catalog beyond case/control counts.

#### rs2836878 (21q22 (LINC02940/RPL23AP12 region)): 21q22 inflammatory bowel disease locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **G** is associated with **higher** ulcerative colitis / IBD odds.
- Site: GRCh38 chr21:39093608 (GRCh37 chr21:40465534); Ensembl allele string G/A; forward set used `['G', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 26192919 | GCST003045 (Liu JZ; 2015) | IIBDGC | 6,968 European ancestry cases, 20,464 European ancestry controls | G | OR 1.253 | 7e-53 | 0.73 | higher |
| 23128233 | GCST001725 (Jostins L; 2012) | IIBDGC | 12,924 European ancestry cases, 21,442 European ancestry controls | G | OR 1.18 (1.142-1.219) | 5e-48 | 0.733 | higher |
| 21297633 | GCST000964 (Anderson CA; 2011) | IIBDGC | 6,687 European ancestry cases, 19,718 European ancestry controls | G | OR 1.25 (1.2-1.32) | 2e-22 | 0.74 | higher |
| 33608531 | GCST011501 (Wu Y; 2021) | UK Biobank-derived | 7,045 European ancestry cases, 449,282 European ancestry controls | G | OR 1.21 | 2e-21 | 0.73 | higher |
| 37002690 | GCST90454275 (Zeng Y; 2023) | UK Biobank-derived [UKB] | 3,788 European ancestry cases, 373,083 European ancestry controls | A | OR 0.8 | 2e-16 | NR | higher |

Other Catalog records for this family (not cited, not counted): 20228799 GCST000624 (IIBDGC, G, OR 1.27).

Notes: Independent clusters: IIBDGC (Anderson 2011, Jostins 2012, Liu 2015) and UK Biobank (Wu 2021; Zeng 2023 names A with OR 0.8, so G raises). Two UKB-derived records count as one cluster.

#### rs6017342 (HNF4A region (Catalog: LINC01620)): 20q13 (HNF4A region) ulcerative colitis locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **C** is associated with **higher** ulcerative colitis odds.
- Site: GRCh38 chr20:44436388 (GRCh37 chr20:43065028); Ensembl allele string A/C/G/T; forward set used `['A', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23128233 | GCST001728 (Jostins L; 2012) | IIBDGC | Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls | C | OR 1.228 (1.185-1.273) | 1e-43 | 0.53 | higher |
| 21297633 | GCST000964 (Anderson CA; 2011) | IIBDGC | 6,687 European ancestry cases, 19,718 European ancestry controls | C | OR 1.2 (1.15-1.26) | 1e-20 | 0.54 | higher |
| 33608531 | GCST011501 (Wu Y; 2021) | UK Biobank-derived | 7,045 European ancestry cases, 449,282 European ancestry controls | A | OR 0.88 | 2e-14 | 0.48 | higher |
| 37002690 | GCST90454275 (Zeng Y; 2023) | UK Biobank-derived [UKB] | 3,788 European ancestry cases, 373,083 European ancestry controls | A | OR 0.87 | 2e-9 | NR | higher |

Other Catalog records for this family (not cited, not counted): 19915572 GCST000527 (IIBDGC, C, OR 1.17 (1.09-1.26)); 34594039 GCST90018933 (UK Biobank/FinnGen-derived, C, 0.1285 unit increase); 42355477 GCST90996212 (UK Biobank/FinnGen-derived, A, 7.564E-4 unit decrease).

Notes: Independent clusters: IIBDGC (Jostins 2012, Anderson 2011) and UK Biobank (Wu 2021 and Zeng 2023 both name A with OR below 1, so C raises). The nearest HNF4A-region signal; the Catalog maps rs6017342 to LINC01620.

#### rs6426833 (RNF186/OTUD3): RNF186-OTUD3 ulcerative colitis locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **A** is associated with **higher** ulcerative colitis odds.
- Site: GRCh38 chr1:19845367 (GRCh37 chr1:20171860); Ensembl allele string G/A/C/T; forward set used `['G', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (3 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23128233 | GCST001728 (Jostins L; 2012) | IIBDGC | Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls | A | OR 1.265 (1.221-1.31) | 2e-68 | 0.542 | higher |
| 21297633 | GCST000964 (Anderson CA; 2011) | IIBDGC | 6,687 European ancestry cases, 19,718 European ancestry controls | A | OR 1.3 (1.25-1.35) | 4e-35 | 0.54 | higher |
| 37002690 | GCST90454275 (Zeng Y; 2023) | UK Biobank-derived [UKB] | 3,788 European ancestry cases, 373,083 European ancestry controls | G | OR 0.85 | 7e-12 | NR | higher |
| 39024449 | GCST90480319 (Verma A; 2024) | separate cohort (PMID 39024449) [MVP] | 857 African American or Afro-Caribbean cases ... | G | 0.1318 unit decrease | 5e-13 | 0.4789 | higher |

Other Catalog records for this family (not cited, not counted): 26192919 GCST003045 (IIBDGC, A, OR 1.262); 20228799 GCST000624 (IIBDGC, A, OR 1.3); 19122664 GCST000311 (IIBDGC, G, OR 1.37).

Notes: Independent clusters: IIBDGC (Jostins 2012, Anderson 2011), UK Biobank (Zeng 2023: G with OR 0.85, so A raises) and MVP African American / Afro-Caribbean cases (Verma 2024: G decreases, so A raises). The IIBDGC Silverberg 2009 record in the Catalog names G as the risk allele at frequency 0.54, which contradicts every other record and gnomAD (A 0.53); treated as a curation inconsistency and not counted.

#### rs3764147 (LACC1): LACC1 (C13orf31) Crohn’s disease locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **G** is associated with **higher** Crohn’s disease odds.
- Site: GRCh38 chr13:43883789 (GRCh37 chr13:44457925); Ensembl allele string A/G; forward set used `['A', 'G']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23128233 | GCST001729 (Jostins L; 2012) | IIBDGC | Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls | G | OR 1.155 (1.112-1.199) | 2e-21 | 0.248 | higher |
| 18587394 | GCST000207 (Barrett JC; 2008) | IIBDGC | 3,230 European ancestry cases, 4,829 European ancestry controls | G | OR 1.25 | 2e-13 | 0.22 | higher |
| 21102463 | GCST000879 (Franke A; 2010) | IIBDGC | 6,333 European ancestry cases, 15,056 European ancestry controls | G | OR 1.17 (1.12-1.23) | 1e-10 | 0.245 | higher |
| 37523193 | GCST90319897 (Kim K; 2024) | separate cohort (PMID 37523193) [KoGES, NR] | 2,523 Korean ancestry cases, 76,598 Korean ancestry controls | G | OR 1.25 (1.16-1.34) | 4e-10 | 0.348 | higher |

Other Catalog records for this family (not cited, not counted): 26192919 GCST003043 (IIBDGC, G, OR 1.099 (1.08-1.12)).

Notes: Contested with the hormone-immune-thyroid dossier (it proposes the same marker for immune_autoimmune_general). Keep it in one pack only. Independent clusters: IIBDGC (Barrett 2008, Franke 2010, Jostins 2012) and a Korean cohort (Kim 2023, 2,523 cases; G risk frequency 0.348 against 0.23-0.27 in Europeans, concordant direction).

#### rs2816958 (NR5A2): NR5A2 ulcerative colitis locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **G** is associated with **higher** ulcerative colitis odds.
- Site: GRCh38 chr1:200132792 (GRCh37 chr1:200101920); Ensembl allele string A/G; forward set used `['A', 'G']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 26192919 | GCST003045 (Liu JZ; 2015) | IIBDGC | 6,968 European ancestry cases, 20,464 European ancestry controls | G | OR 1.198 | 1e-18 | 0.89 | higher |
| 23128233 | GCST001728 (Jostins L; 2012) | IIBDGC | Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls | G | OR 1.23 (1.161-1.302) | 2e-17 | 0.887 | higher |
| 37002690 | GCST90454275 (Zeng Y; 2023) | UK Biobank-derived [UKB] | 3,788 European ancestry cases, 373,083 European ancestry controls | A | OR 0.78 | 1e-9 | NR | higher |

Notes: Independent clusters: IIBDGC (Liu 2015, Jostins 2012) and UK Biobank (Zeng 2023 names A with OR 0.78, so G raises). Only one non-IIBDGC record exists, so this is the thinnest IBD row; it passes gate 1 but with a single UKB confirmation.

#### rs7609897 (COLQ): COLQ region diverticular disease locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **G** is associated with **higher** diverticular disease odds.
- Site: GRCh38 chr3:15461174 (GRCh37 chr3:15502681); Ensembl allele string G/C/T; forward set used `['G', 'T']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30177863 | GCST006479 (Maguire LH; 2018) | UK Biobank-derived | 27,444 British ancestry cases, 382,284 British ancestry controls | T | 0.0059783 unit decrease | 3e-18 | 0.214190295958241 | higher |
| 28585551 | GCST008257 (Sigurdsson S; 2017) | separate cohort (PMID 28585551) | 5,426 Icelandic ancestry cases ... | G | OR 1.149 (1.1-1.2) | 2e-10 | 0.753 | higher |

Notes: Absent from OE24. Independent clusters: UK Biobank (Maguire 2018, linear beta on the T allele, negative) and deCODE Iceland (Sigurdsson 2017, OR 1.15 for G). UKB beta unit is not a log-OR; only the sign is used. Alleles G/C/T; C is below 0.1%. The reference set is [G, T].

#### rs11559024 (CKM): CKM variant (serum creatine kinase)

- Verdict: **PROMOTE** to `muscle_performance_recovery.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **C** is associated with **lower** serum creatine kinase.
- Site: GRCh38 chr19:45317925 (GRCh37 chr19:45821183); Ensembl allele string T/C; forward set used `['T', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 39024449 | GCST90476413 (Verma A; 2024) | separate cohort (PMID 39024449) [MVP] | 82,594 European ancestry individuals | T | 0.6024 unit increase | 5e-216 | 0.9838 | lower |
| 26838040 | GCST010070 (Kristjansson RP; 2016) | separate cohort (PMID 26838040) | 63,159 Icelandic ancestry individuals | C | 0.446 unit decrease | 2e-115 | 0.0215 | lower |

Other Catalog records for this family (not cited, not counted): 34648354 GCST90247040 (separate cohort (PMID 34648354), T, 0.691 unit increase); 29875488 GCST90240800 (separate cohort (PMID 29875488), C, 0.68 unit decrease).

Notes: Allele frequency about 1-2% (C), so the effect is large per allele but few carriers. 12.0 kb from the existing rs8111989 (CKM, C-tier, on no array, no allele set); rs11559024 could replace it. Independent clusters: MVP (Verma 2024; names T with an increase, so C lowers) and deCODE (Kristjansson 2016, names C with a decrease).

#### rs61751507 (CPN1): CPN1 region variant (serum creatine kinase)

- Verdict: **PROMOTE** to `muscle_performance_recovery.json`, `effect_direction: trait`, tier `C_replicated_low_effect_marker`. Curated effect allele **T** is associated with **lower** serum creatine kinase.
- Site: GRCh38 chr10:100069757 (GRCh37 chr10:101829514); Ensembl allele string C/T; forward set used `['C', 'T']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 39024449 | GCST90480709 (Verma A; 2024) | separate cohort (PMID 39024449) [MVP] | 25,017 African American or Afro-Caribbean individuals ... | C | 0.1052 unit increase | 7e-22 | 0.9602 | lower |
| 26838040 | GCST010070 (Kristjansson RP; 2016) | separate cohort (PMID 26838040) | 63,159 Icelandic ancestry individuals | T | 0.091 unit decrease | 5e-11 | 0.0406 | lower |

Notes: Absent from OE24. T allele about 3-5%. Independent clusters: MVP (names C with an increase, so T lowers) and deCODE (names T with a decrease).

#### rs884205 (TNFRSF11A): TNFRSF11A (RANK) bone mineral density locus

- Verdict: **PROMOTE** to `bone_growth_mineral_density.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **A** is associated with **lower** bone mineral density.
- Site: GRCh38 chr18:62387624 (GRCh37 chr18:60054857); Ensembl allele string A/C/T; forward set used `['A', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22504420 | GCST001482 (Estrada K; 2012) | GEFOS | Up to 32,961 European and East Asian ancestry individuals | A | 0.05 unit decrease | 2e-17 | 0.27 | lower |
| 19801982 | GCST000494 (Rivadeneira F; 2009) | GEFOS | 19,195 European ancestry individuals | A | 0.08 s.d. decrease | 9e-9 | 0.27 | lower |
| 30598549 | GCST006979 (Morris JA; 2019) | UK Biobank-derived | 426,824 British ancestry individuals | A | 0.0277399 unit decrease | 6e-38 | 0.2495 | lower |
| 28869591 | GCST006288 (Kemp JP; 2017) | UK Biobank-derived | 76,067 European ancestry women, 66,420 European ancestry men | A | 0.0331999 unit decrease | 1e-18 | 0.249016 | lower |

Other Catalog records for this family (not cited, not counted): 42432248 GCST90726625 (UK Biobank-derived, A, 0.02 unit decrease); 29304378 GCST005348 (GEFOS, A, 0.0531 unit decrease); 41206123 GCST90568452 (UK Biobank-derived, A, 0.069 unit decrease); 29499414 GCST005796 (GEFOS, A, 0.0643 unit decrease); 24945404 GCST002493 (separate cohort (PMID 24945404), C, 0.104 unit increase).

Notes: Independent clusters: GEFOS (Rivadeneira 2009 and Estrada 2012 overlap, one cluster; lumbar spine, A decreases) and UK Biobank heel BMD (Morris 2019, Kemp 2017; one cluster). Kemp 2017 is UKB-based and is counted with UKB.

#### rs1878526 (2q14 (LINC01956/THORLNC region)): 2q14 bone mineral density locus

- Verdict: **PROMOTE** to `bone_growth_mineral_density.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **A** is associated with **higher** bone mineral density.
- Site: GRCh38 chr2:118281022 (GRCh37 chr2:119038598); Ensembl allele string G/A; forward set used `['G', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22504420 | GCST001482 (Estrada K; 2012) | GEFOS | Up to 32,961 European and East Asian ancestry individuals | A | 0.04 unit increase | 1e-10 | 0.22 | higher |
| 30598549 | GCST006979 (Morris JA; 2019) | UK Biobank-derived | 426,824 British ancestry individuals | G | 0.0456913 unit decrease | 9e-71 | 0.782523 | higher |
| 28869591 | GCST006288 (Kemp JP; 2017) | UK Biobank-derived | 76,067 European ancestry women, 66,420 European ancestry men | G | 0.0644874 unit decrease | 6e-64 | 0.780953 | higher |
| 42432248 | GCST90726625 (Chai RC; 2026) | UK Biobank-derived [UKB] | 448,010 European ancestry individuals | G | 0.06 unit decrease | 1e-201 | 0.78 | higher |

Notes: Independent clusters: GEFOS (Estrada 2012 names A with an increase) and UK Biobank (Morris 2019, Kemp 2017, Chai 2026; the UKB records name G with a decrease, so A raises).

#### rs17280293 (ADGRG6): ADGRG6 (GPR126) lung function locus

- Verdict: **PROMOTE** to `respiratory_airway.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **G** is associated with **higher** FEV1/FVC ratio.
- Site: GRCh38 chr6:142367832 (GRCh37 chr6:142688969); Ensembl allele string A/G; forward set used `['A', 'G']`; not palindromic. Arrays: GSA v1: name variant (GSA-rs17280293); GSA v2: name variant (GSA-rs17280293); GSA v3: name variant (GSA-rs17280293); OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30804560 | GCST007431 (Shrine N; 2019) | UK Biobank-derived | 321,047 European ancestry individuals | A | 0.1803 unit decrease | 2e-131 | 0.973 | higher |
| 36914875 | GCST90244094 (Shrine N; 2023) | UK Biobank-derived | 475,645 European ancestry individuals, 8,590 African ancestry individuals ... | A | 19.259 z score decrease | 1e-82 | 0.973 | higher |
| 41565855 | GCST90705069 (He Y; 2026) | separate cohort (PMID 41565855) [KCPS, TWB] | 129,680 East Asian ancestry individuals | G | 0.0931 unit increase | 1e-11 | NR | higher |

Other Catalog records for this family (not cited, not counted): 39789286 GCST90468167 (UK Biobank-derived, G, 0.04804251 unit increase).

Notes: All three GSA revisions carry the probe as GSA-rs17280293 (GRCh37 6:142688969, A/G, plus strand; position and alleles match) and OE24 carries rs17280293. Vendor-chip presence is not proven. Independent clusters: UK Biobank-dominated analyses (Shrine 2019, Shrine 2023, both name A with a decrease, so G raises) and an East Asian cohort (He 2026, 129,680 Korean and Taiwanese participants, names G with an increase). Shrine 2019 and 2023 pool UKB with SpiroMeta/other cohorts, so they count as one cluster. G is about 2.4% of gnomAD genomes.

#### rs1529672 (RARB): RARB lung function locus

- Verdict: **PROMOTE** to `respiratory_airway.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **A** is associated with **higher** FEV1/FVC ratio.
- Site: GRCh38 chr3:25479091 (GRCh37 chr3:25520582); Ensembl allele string C/A/G/T; forward set used `['C', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30804560 | GCST007431 (Shrine N; 2019) | UK Biobank-derived | 321,047 European ancestry individuals | A | 0.0423 unit increase | 2e-41 | 0.1736 | higher |
| 36914875 | GCST90244094 (Shrine N; 2023) | UK Biobank-derived | 475,645 European ancestry individuals, 8,590 African ancestry individuals ... | A | 14.928 z score increase | 2e-50 | 0.199 | higher |
| 21946350 | GCST001248 (Soler Artigas M; 2011) | separate cohort (PMID 21946350) | 48,201 European ancestry individuals | C | 0.048 unit decrease | 4e-14 | 0.83 | higher |

Other Catalog records for this family (not cited, not counted): 39789286 GCST90468165 (UK Biobank-derived, A, 0.034860145 unit decrease).

Notes: Independent clusters: UK Biobank-dominated (Shrine 2019, Shrine 2023) and the earlier CHARGE/SpiroMeta meta-analysis (Soler Artigas 2011, 48,201 European ancestry; names C with a decrease, so A raises). The later pooled analyses re-use SpiroMeta cohorts, so independence rests on UKB being absent from the 2011 discovery sample. A 2024 UKB-derived Catalog record (Loya) lists the opposite sign for the same allele; treated as a labelling inconsistency in that record and not counted.

#### rs2571445 (TNS1): TNS1 lung function locus

- Verdict: **PROMOTE** to `respiratory_airway.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **G** is associated with **higher** FEV1.
- Site: GRCh38 chr2:217818431 (GRCh37 chr2:218683154); Ensembl allele string A/G/T; forward set used `['A', 'G']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: absent; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 20010834 | GCST000544 (Repapi E; 2010) | separate cohort (PMID 20010834) | 20,288 European ancestry individuals | G | 0.035 s.d. increase | 1e-12 | 0.60 | higher |
| 28166213 | GCST004183 (Wain LV; 2017) | UK Biobank-derived | 48,943 European ancestry individuals. | G | 0.043 unit increase | 2e-10 | 0.6 | higher |
| 30804560 | GCST007432 (Shrine N; 2019) | UK Biobank-derived | 321,047 European ancestry individuals | A | 0.0285 unit decrease | 7e-33 | 0.3971 | higher |
| 36914875 | GCST90244092 (Shrine N; 2023) | UK Biobank-derived | 475,645 European ancestry individuals, 8,590 African ancestry individuals ... | A | 14.722 z score decrease | 5e-49 | 0.391 | higher |

Other Catalog records for this family (not cited, not counted): 39789286 GCST90468166 (UK Biobank-derived, G, 0.022514878 unit decrease); 40374629 GCST90565844 (UK Biobank-derived, A, 0.0162411 unit decrease).

Notes: Absent from GSA v3.0 (present v1.0, v2.0, OE24). Independent clusters: Repapi 2010 (SpiroMeta, 20,288 European ancestry; G increases) and UK Biobank-dominated analyses (Shrine 2019, Shrine 2023, Wain 2017; they name A with a decrease or G with an increase). The later pooled analyses re-use SpiroMeta cohorts, so independence rests on UKB being absent from the 2010 discovery sample.

#### rs1059513 (STAT6): STAT6 allergic sensitization locus

- Verdict: **PROMOTE** to `allergy_atopy_mast_cell.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **higher** allergic sensitization / allergic disease odds.
- Site: GRCh38 chr12:57095926 (GRCh37 chr12:57489709); Ensembl allele string T/C; forward set used `['T', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (3 independent clusters, Waage 2018 not counted), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23817571 | GCST002084 (Bonnelykke K; 2013) | separate cohort (PMID 23817571) | 5,789 European ancestry cases, 10,056 European ancestry controls | T | OR 1.3 (1.21-1.39) | 1e-14 | 0.9 | higher |
| 22075330 | GCST001316 (Granada M; 2012) | separate cohort (PMID 22075330) | 6,819 European ancestry individuals | C | 0.12 unit decrease | 2e-12 | NR | higher |
| 29083406 | GCST005038 (Ferreira MA; 2017) | UK Biobank-derived | 180,129 European ancestry cases, 180,709 European ancestry controls | T | OR 1.084 (1.07-1.1) | 1e-22 | 0.89 | higher |
| 30013184 | GCST006408 (Waage J; 2018) | separate cohort (PMID 30013184) | 8,040 European or unknown ancestry cases, 16,441 European or unknown ancestry controls | T | OR 1.266 (1.18-1.37) | 1e-9 | 0.9 | higher |

Notes: Independent clusters: EAGLE (Bonnelykke 2013), CHARGE IgE (Granada 2012: names C with a decrease in IgE, so T raises IgE) and Ferreira 2017 (UK Biobank + 23andMe + others, confirmed from Europe PMC full text; counts as one cluster). Waage 2018 is a further concordant record whose cohort overlap could not be checked (full text not open access), so it is cited but not counted toward gate 1. T is the common allele (about 90%).

#### rs2155219 (11q13.5 (EMSY/LINC02757 region)): 11q13.5 allergic disease locus

- Verdict: **PROMOTE** to `allergy_atopy_mast_cell.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **higher** allergic disease / sensitization odds.
- Site: GRCh38 chr11:76588150 (GRCh37 chr11:76299194); Ensembl allele string G/T; forward set used `['G', 'T']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (3 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23817569 | GCST002083 (Hinds DA; 2013) | 23andMe | 53,862 European ancestry individuals | T | 0.1081 unit increase | 2e-19 | 0.5146 | higher |
| 23817571 | GCST002084 (Bonnelykke K; 2013) | separate cohort (PMID 23817571) | 5,789 European ancestry cases, 10,056 European ancestry controls | T | OR 1.18 (1.13-1.22) | 1e-18 | 0.47 | higher |
| 22036096 | GCST001303 (Ramasamy A; 2011) | separate cohort (PMID 22036096) | 2,315 European ancestry cases, 10,032 European ancestry controls | T | OR 1.22 (1.14-1.31) | 1e-8 | 0.47 | higher |

Notes: Within 2.5 kb of the existing rs10160518 (connective_tissue pack). Independent clusters: 23andMe self-reported allergy (Hinds 2013, 53,862), EAGLE (Bonnelykke 2013) and Ramasamy 2011 (grass sensitization; cohort overlap with EAGLE not verified, so it is a supporting record). 23andMe and EAGLE already satisfy gate 1.

#### rs12568930 (1p36 (ZBTB40 region; Catalog: PPIAP34/ZBTB40)): 1p36 inflammatory bowel disease locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `C_replicated_low_effect_marker`. Curated effect allele **T** is associated with **higher** inflammatory bowel disease odds.
- Site: GRCh38 chr1:22375738 (GRCh37 chr1:22702231); Ensembl allele string T/C; forward set used `['T', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23128233 | GCST001725 (Jostins L; 2012) | IIBDGC | 12,924 European ancestry cases, 21,442 European ancestry controls | T | OR 1.095 (1.054-1.138) | 1e-17 | 0.821 | higher |
| 26192919 | GCST003045 (Liu JZ; 2015) | IIBDGC | 6,968 European ancestry cases, 20,464 European ancestry controls | A | OR 1.136 | 4e-13 | 0.84 | higher |
| 33608531 | GCST011501 (Wu Y; 2021) | UK Biobank-derived | 7,045 European ancestry cases, 449,282 European ancestry controls | T | OR 1.14 | 3e-8 | 0.82 | higher |

Notes: Absent from OE24 (N on GSA v1-v3). Independent clusters: IIBDGC (Jostins 2012 names T with OR 1.095; Liu 2015 names A with a risk frequency of 0.84, which matches the forward T frequency and is therefore the reverse-strand letter for T, same direction) and UK Biobank (Wu 2021, T, OR 1.14). 9.0 kb from the existing bone row rs6426749 (which is itself mislabelled WNT16; see section 6). Tier C because the odds ratios are about 1.1.

#### rs12720356 (TYK2): TYK2 inflammatory bowel disease locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **C** is associated with **higher** inflammatory bowel disease odds.
- Site: GRCh38 chr19:10359299 (GRCh37 chr19:10469975); Ensembl allele string A/C/G; forward set used `['A', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 26192919 | GCST003043 (Liu JZ; 2015) | IIBDGC | 12,882 European ancestry cases, 21,770 European ancestry controls | C | OR 1.16 (1.12-1.2) | 4e-16 | 0.08572 | higher |
| 21102463 | GCST000879 (Franke A; 2010) | IIBDGC | 6,333 European ancestry cases, 15,056 European ancestry controls | G | OR 1.12 (1.06-1.19) | 1e-12 | 0.084 | higher |
| 33608531 | GCST011501 (Wu Y; 2021) | UK Biobank-derived | 7,045 European ancestry cases, 449,282 European ancestry controls | A | OR 0.86 | 2e-8 | 0.9 | higher |

Notes: On all four manifests. C is absent from East Asian gnomAD genomes, so the evidence and the row apply to European ancestry only. Independent clusters: IIBDGC (Liu 2015 names C, OR 1.16; Franke 2010 names G with a risk frequency of 0.084, matching forward C, so G is the reverse-strand letter for C, same direction) and UK Biobank (Wu 2021 names A with OR 0.86, so C raises). Sits 5.7 kb from rs2304256 and 6.9 kb from rs34536443 (TYK2 P1104A), both already in immune_autoimmune_general; TYK2 carries several independent autoimmune signals, so no claim is made that rs12720356 tags them.

#### rs3024493 (IL10): IL10 ulcerative colitis locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `B_replicated_common_marker`. Curated effect allele **A** is associated with **higher** ulcerative colitis odds.
- Site: GRCh38 chr1:206770623 (GRCh37 chr1:206943968); Ensembl allele string C/A/T; forward set used `['C', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 20228798 | GCST000623 (Franke A; 2010) | IIBDGC | 1,043 European ancestry cases, 1,703 European ancestry controls | T | OR 1.35 (1.22-1.5) | 1e-12 | 0.16 | higher |
| 34594039 | GCST90018933 (Sakaue S; 2021) | UK Biobank/FinnGen-derived [BBJ, UKB, FinnGen] | 5,371 European ancestry cases, 412,561 European ancestry controls ... | A | 0.1847 unit increase | 1e-11 | NR | higher |
| 42355477 | GCST90996212 (Zhao R; 2026) | UK Biobank/FinnGen-derived [FinnGen, NR] | 9,207 European ancestry cases, 953,183 European ancestry controls | A | 0.255784 unit increase | 1e-31 | 0.1562 | higher |

Notes: Absent from OE24. Independent clusters: IIBDGC German UC cohort (Franke 2010, names T with a risk frequency of 0.16 that matches forward A, so T is the reverse-strand letter for A, same direction, OR 1.35) and two very large biobank meta-analyses (Sakaue 2021: BBJ/UKB/FinnGen; Zhao 2026, N 962,390), which very probably share cohorts with each other and are counted as one group. Sits 2.4-4.1 kb from existing IL10 context rows rs1800872, rs1800896 and rs3024505 (no allele sets); rs3024493 is the genome-wide-significant tag and could replace them.

#### rs16940186 (16q24.1 (Catalog: LINC01082/LINC02132)): 16q24 ulcerative colitis locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `C_replicated_low_effect_marker`. Curated effect allele **C** is associated with **higher** ulcerative colitis odds.
- Site: GRCh38 chr16:85976134 (GRCh37 chr16:86009740); Ensembl allele string T/C; forward set used `['T', 'C']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 42355477 | GCST90996212 (Zhao R; 2026) | UK Biobank/FinnGen-derived [FinnGen, NR] | 9,207 European ancestry cases, 953,183 European ancestry controls | T | 0.18092 unit decrease | 2e-15 | 0.8545 | higher |
| 23511034 | GCST001938 (Yang SK; 2013) | separate cohort (PMID 23511034) | 388 Korean ancestry cases, 739 Korean ancestry controls | G | OR 1.56 (1.36-1.8) | 4e-10 | 0.21 | higher |

Notes: On all four manifests. Independent clusters: Zhao 2026 (European ancestry, 9,207 cases and 953,183 controls; T decreases, so C raises) and Yang 2013 (388 Korean cases; names G with OR 1.56 and risk frequency 0.21, which matches forward C in East Asians (0.25) and is the reverse-strand letter for C). The Korean arm is thin, so tier C.

#### rs7134599 (IFNG-AS1 region (12q15)): IFNG-AS1 region ulcerative colitis locus

- Verdict: **PROMOTE** to `digestive_gut_microbiome.json`, `effect_direction: risk`, tier `C_replicated_low_effect_marker`. Curated effect allele **A** is associated with **higher** ulcerative colitis / inflammatory bowel disease odds.
- Site: GRCh38 chr12:68106295 (GRCh37 chr12:68500075); Ensembl allele string G/A; forward set used `['G', 'A']`; not palindromic. Arrays: GSA v1: name; GSA v2: name; GSA v3: name; OE24: name.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (4 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23128233 | GCST001725 (Jostins L; 2012) | IIBDGC | 12,924 European ancestry cases, 21,442 European ancestry controls | A | OR 1.096 (1.064-1.128) | 9e-32 | 0.378 | higher |
| 21297633 | GCST000964 (Anderson CA; 2011) | IIBDGC | 6,687 European ancestry cases, 19,718 European ancestry controls | A | OR 1.19 (1.19-1.24) | 1e-16 | 0.39 | higher |
| 34594039 | GCST90018933 (Sakaue S; 2021) | UK Biobank/FinnGen-derived [BBJ, UKB, FinnGen] | 5,371 European ancestry cases, 412,561 European ancestry controls ... | A | 0.113 unit increase | 4e-8 | NR | higher |

Notes: On all four manifests. Clusters: IIBDGC (Jostins 2012 IBD OR 1.096; Anderson 2011 UC OR 1.19, one cluster) and Sakaue 2021 (GCST90018933; Biobank Japan + UK Biobank + FinnGen ulcerative colitis meta-analysis, 5,371 European and 314 East Asian cases; beta 0.113 with no confidence interval in the Catalog record). The second cluster is independent of IIBDGC because it is built from biobank cohorts; its pooled beta is not used for effect size. Tier C because the effect is small and the second record carries no confidence interval.

#### rs118115924 (DDN/WNT1 region (12q13.12)): 12q13 bone mineral density locus

- Verdict: **PROMOTE** to `bone_growth_mineral_density.json`, `effect_direction: trait`, tier `B_replicated_common_marker`. Curated effect allele **T** is associated with **lower** bone mineral density.
- Site: GRCh38 chr12:48985754 (GRCh37 chr12:49379537); Ensembl allele string G/A/T; forward set used `['G', 'T']`; not palindromic. Arrays: GSA v1: name variant (GSA-rs118115924); GSA v2: name variant (GSA-rs118115924); GSA v3: name variant (GSA-rs118115924); OE24: absent.
- Gates: G1 PASS (2 independent clusters), G2 PASS, G3 PASS (3 of 4 manifests), G4 PASS, G5 PASS, G6 PASS.

| PMID | Catalog record | Cluster [cohort] | Sample (Catalog) | Reported allele | Effect | P | RAF | Curated allele ea is |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30598549 | GCST006979 (Morris JA; 2019) | UK Biobank-derived | 426,824 British ancestry individuals | G | 0.221785 unit increase | 8e-144 | 0.98785 | lower |
| 28869591 | GCST006288 (Kemp JP; 2017) | UK Biobank-derived | 76,067 European ancestry women, 66,420 European ancestry men | G | 0.186451 unit increase | 3e-36 | 0.98816 | lower |
| 29304378 | GCST005348 (Medina-Gomez C; 2018) | GEFOS | 56,284 European ancestry individuals, up to 1,333 African American individuals ... | T | 0.2822 unit decrease | 7e-21 | 0.0139 | lower |
| 42432248 | GCST90726625 (Chai RC; 2026) | UK Biobank-derived [UKB] | 448,010 European ancestry individuals | G | 0.2 unit increase | 6e-132 | 0.99 | lower |

Other Catalog records for this family (not cited, not counted): 41206123 GCST90568450 (UK Biobank-derived, T, 0.5352 unit decrease).

Notes: GSA v1.0, v2.0 and v3.0 carry the marker only as a probe named GSA-rs118115924 (position and alleles match); OE24 does not carry it. Vendor-chip presence is not proven. Low-frequency T (1.2% in non-Finnish Europeans) with a large effect per allele. Independent clusters: UK Biobank heel BMD (Morris 2019, Kemp 2017, Chai 2026; one cluster, all name G with an increase or T with a decrease) and GEFOS life-course total-body BMD (Medina-Gomez 2018, T decrease). Catalog maps it to DDN and WNT1; WNT1 variants cause rare bone disease, but no claim about that is made.

### 2.3 RESEARCH-ONLY (pass the mechanical gates or nearly so, but not proposed for a pack row)

Each of these has at least two concordant papers on a non-palindromic site present on at least one GSA revision (unless the reason says otherwise). They are held back for the stated judgement reason. None is already in a pack. Reasons are specific; none is a generic "weak evidence" label. Study-level numbers for all of them are in `research/artifacts/exp-nutrition-2026-12-15/` (Catalog `rs_id=` pages).

| rsID | Site (GRCh38, forward alleles) | Catalog gene(s) | Family | Arrays (GSA v1/v2/v3/OE24) | Reason held back |
| --- | --- | --- | --- | --- | --- |
| rs102275 | chr11:61790331 T/C | TMEM258 | PUFA / omega-3 (FADS cluster) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Same FADS1/FADS2/TMEM258 cluster already represented in the nutrients, digestive and muscle packs (rs174547, rs1535, rs174537). Supported by two non-UKB PUFA studies and two UKB NMR studies but adds no new locus. |
| rs10491003 | chr10:9286688 C/G/T | LINC00709 | Serum calcium (LINC00709) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Passes the gates (UKB-derived cluster plus O'Seaghdha 2013 CHARGE) but is held back: no pack asks a serum-calcium question and a shift of a few hundredths of a mmol/L has no consumer-actionable meaning. |
| rs1059091 | chr11:309127 A/C/G/T | IFITM2 | Eosinophil count (IFITM2) | GSA v1:V GSA v2:V GSA v3:N OE24:- | Passes gates (UKB-derived plus MVP) but is a haematology lab trait; absent from OE24. |
| rs11205303 | chr1:149934520 T/C | MTMR11 | Adult height (1q21) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes gates (several independent cohorts). Height is highly polygenic and one locus moves adult height by millimetres; a single-locus height claim risks being read as a prediction. |
| rs117213754 | chr12:3897628 G/A | PARP11-AS1 | Serum calcium (PARP11-AS1) | GSA v1:V GSA v2:V GSA v3:V OE24:- | Passes gates (UKB-derived plus MVP) but is scope-limited, as for the other calcium loci; absent from OE24. |
| rs13141641 | chr4:144585304 T/A/C | HHIP-AS1, KRT18P51 | COPD / FEV1-FVC | GSA v1:N GSA v2:N GSA v3:N OE24:- | Locus duplicate of an existing row (HHIP). Support is COPDGene-ECLIPSE-GenKOLS records (overlapping cohorts, one cluster) plus UK Biobank-derived records; absent from OE24. Held back so the HHIP locus is not carried twice; the integrator could swap the existing rs13118928 (B-tier, one cluster) for this SNP. |
| rs1421085 | chr16:53767042 T/C | FTO | Lean mass (FTO) | GSA v1:N GSA v2:N GSA v3:N OE24:N | FTO intron-1 locus already carried by rs9939609 in the muscle pack; the lean-mass association is a secondary phenotype of a well-known obesity locus, and the evidence is one non-UKB study plus UKB. |
| rs142714816 | chr4:73408646 A/C/G | ALB | Serum calcium (ALB) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Passes gates (UKB-derived plus MVP) but is scope-limited. ALB variants change albumin-bound calcium, so the signal may be an albumin effect rather than calcium handling. |
| rs143384 | chr20:35437976 G/A | GDF5 | Adult height (GDF5) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Passes gates (GIANT, UKB-derived and other studies) but is scope-limited as a height row; GDF5 is also reported for osteoarthritis (not evaluated here); absent from OE24. |
| rs1438673 | chr5:111131801 C/T | RPS3AP21, WDR36 | Allergic disease / asthma | GSA v1:N GSA v2:N GSA v3:N OE24:- | Best-supported unadded allergy locus (four clusters: 23andMe, Ferreira 2014, UK Biobank-derived records, Waage 2018), absent from OE24 only. Held back because it sits 65 kb from the existing rs1837253 (TSLP) in the same 5q22 TSLP-WDR36 locus; whether these are one signal or two was not tested (no LD or conditional analysis). Decision D5. |
| rs1461729 | chr8:9329732 A/C/G | PPP1R3B-DT | Omega-6 NMR traits (PPP1R3B-DT) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Evidence is an omega-6 NMR ratio in Karjalainen 2024 plus one UKB record; the PPP1R3B locus is a multi-trait lipid/glycaemic locus, so a nutrient-specific row would mislead; absent from OE24. |
| rs17294280 | chr15:67175947 A/G | SMAD3 | Allergic disease (SMAD3) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Support is Ferreira 2014 plus Waage 2018; Waage overlap with Ferreira's cohorts is unverified; absent from OE24. |
| rs17342717 | chr6:25821542 C/T | SLC17A1 | Ferritin (SLC17A1) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Two 2011 studies with modest effects at a locus near HFE; nutrients already carries HFE and TF/TMPRSS6 ferritin rows; no recent replication. |
| rs174528 | chr11:61776027 T/C | MYRF, TMEM258 | DHA ratio (FADS cluster) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Same FADS cluster as rs102275 and the existing FADS rows; supported by UKB NMR plus one non-UKB study; absent from OE24. |
| rs17467825 | chr4:71739800 A/G | GC | 25-hydroxyvitamin D (GC) | GSA v1:N GSA v2:N GSA v3:- OE24:- | On GSA v1.0 and v2.0 only (2 of 4 manifests); UKB plus one non-UKB study. The nutrients pack already holds the GC marker rs2282679. |
| rs17616434 | chr4:38811255 T/C | TLR1 | Allergic sensitization (TLR1) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Second record is Waage 2018, whose cohort composition is not in an open-access text, so overlap with the EAGLE discovery set (Bonnelykke 2013) is unverified. Fails gate 1 until verified. |
| rs1858800 | chr16:72990377 C/T | ZFHX3 | Serum calcium (ZFHX3) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes gates (UKB-derived plus MVP) but is scope-limited, as for the other calcium loci. |
| rs2395185 | chr6:32465390 G/T | HLA-DRB9 | Ulcerative colitis (HLA-DRB region) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes the mechanical gates (IIBDGC 2010 OR 1.49, and a 376-case Japanese study OR 1.92; direction concordant), all four manifests. Held back as a judgement call: it is a single tag SNP inside the HLA class II region, where LD with the causal HLA-DRB1 alleles differs by ancestry and the replication is a small Japanese cohort with a much larger effect size. |
| rs3184504 | chr12:111446804 T/A/C/G | ATXN2, SH2B3 | Eosinophil count (SH2B3) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes gates (UKB, MVP, several non-UKB studies) but blood eosinophil count is a haematology lab trait; the SH2B3 locus is strongly pleiotropic, so a single-trait row would mislead. |
| rs34210653 | chr17:4632019 G/A | ALOX15 | Eosinophil count (ALOX15) | GSA v1:V GSA v2:V GSA v3:V OE24:- | Passes gates (UKB-derived plus MVP) but is a haematology lab trait; absent from OE24. |
| rs3791679 | chr2:55869757 A/C/G/T | EFEMP1 | Adult height (EFEMP1) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes gates (GIANT, MVP, UKB-derived) but is scope-limited as a height row. |
| rs445 | chr7:92779056 C/T | CDK6 | Eosinophil count (CDK6) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes gates (UKB-derived plus MVP) but is a haematology lab trait. |
| rs4728142 | chr7:128933913 G/A | IRF5 | Ulcerative colitis (IRF5) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes the mechanical gates (three IIBDGC records, one cluster, OR 1.07-1.10; plus a 705-case Korean study, OR 1.4, whose A frequency 0.11 matches East Asian gnomAD), all four manifests. Held back as a judgement call: IRF5/TNPO3 is a shared SLE/RA/UC locus, the effect is the smallest in this set, and the hormone-immune-thyroid dossier already decides which single SNP represents it (rs10488631). Decide in one place. |
| rs56167332 | chr5:159400761 C/A/T | IL12B-AS1 | Crohn disease (IL12B-AS1) | GSA v1:- GSA v2:N GSA v3:N OE24:- | Passes the gates (IIBDGC 2015 OR 1.17, plus two independent Korean cohorts, OR 1.30-1.32) but sits on GSA v2.0 and v3.0 only (2 of 4 manifests) and is triallelic C/A/T. The hormone-immune-thyroid dossier proposes it for immune_autoimmune_general; adding it there avoids a duplicate. |
| rs74480102 | chr17:7839283 G/A | KDM6B | Eosinophil count (6p21 region) | GSA v1:V GSA v2:V GSA v3:V OE24:- | Passes gates but is a haematology lab trait; absent from OE24. |
| rs7742369 | chr6:34197944 A/G/T | CYCSP55, KRT18P9 | Serum calcium / height (6p21) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Passes gates for both calcium and height (MVP plus UKB-derived) but is scope-limited and has no clean gene label (CYCSP55/KRT18P pseudogene region). |
| rs77960347 | chr18:49583585 A/C/G | LIPG | Omega-3 / omega-6 NMR traits (LIPG) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Direction depends on the fatty-acid measure: the same allele raises one omega measure and lowers another, so no single effect statement is possible; absent from OE24. |
| rs8040868 | chr15:78618839 T/A/C | CHRNA3 | COPD / lung (15q25 CHRNA3) | GSA v1:N GSA v2:N GSA v3:N OE24:N | Same 15q25 CHRNA3/CHRNA5 locus as the existing rs16969968, rs8034191 and rs1051730 rows; MVP plus UKB support; nothing new. |
| rs8089099 | chr18:10078074 G/A | LINC01254, VAPA | Peak expiratory flow | GSA v1:N GSA v2:N GSA v3:N OE24:N | PEF is a niche spirometry trait with no consumer meaning beyond the FEV1/FVC rows; UK Biobank-dominated records plus an East Asian record pass the gates. Scope decision only. |
| rs9271366 | chr6:32619077 G/A/C/T | HLA-DQA1, HLA-DRB1 | Ulcerative colitis / Crohn (HLA-DQ region) | GSA v1:- GSA v2:N GSA v3:N OE24:N | East Asian cohorts only (two Korean, one Japanese). The Korean Crohn record and the Korean ulcerative colitis records name opposite alleles as the risk allele (disease-specific effects at an HLA-DQ tag); HLA region; absent from GSA v1.0. |
| rs962993 | chr10:9011169 C/T | LINC00709, LINC02676 | Allergic disease (LINC00709) | GSA v1:N GSA v2:- GSA v3:- OE24:- | On GSA v1.0 only (1 of 4 manifests); 23andMe plus UKB-derived records. |
| rs9865818 | chr3:188354725 A/C/G | LPP | Allergic sensitization (LPP) | GSA v1:N GSA v2:N GSA v3:N OE24:- | Same as rs17616434: only Waage 2018 and Bonnelykke 2013; Waage overlap unverified; absent from OE24. |

### 2.4 REJECT among survivors of gates 2-3 and the dental result

| rsID | Site | Family | Arrays | Failed gate and reason |
| --- | --- | --- | --- | --- |
| rs10048146 | chr16:86677054 A/G/T | Dental caries (FOXL1/LINC02188 region) | GSA v1:N GSA v2:N GSA v3:N OE24:N | GATE 1 FAIL: the 2024 dental-caries record (Nogawa, GCST90565218) includes the GLIDE data already used by Shungin 2019, so the two are not independent. |
| rs1550532 | chr2:233356202 C/A/G | Serum calcium (DGKD) | GSA v1:N GSA v2:N GSA v3:N OE24:- | GATE 2 FAIL (palindromic) and gate 1 (the Young 2021 record reuses the O'Seaghdha 2013 CHARGE values). |
| rs1570669 | chr20:54157888 A/C/G/T | Serum calcium (CYP24A1) | GSA v1:N GSA v2:N GSA v3:N OE24:N | GATE 1 FAIL: Young 2021 calcium entries reproduce the O'Seaghdha 2013 CHARGE betas and P values exactly, so the two records are one cohort. |
| rs217181 | chr16:72080103 C/A/T | Ferritin (HPR/TXNL4B) | GSA v1:N GSA v2:N GSA v3:N OE24:N | GATE 1 FAIL: both ferritin records are proteomic aptamer (pQTL) measurements of serum proteins, not clinical ferritin; not independent evidence for a circulating-ferritin trait. |
| rs4233949 | chr2:54432570 C/A/G | Bone mineral density (SPTBN1 region) | GSA v1:N GSA v2:N GSA v3:N OE24:- | GATE 2 FAIL: effective allele set is C/G (palindromic); the third dbSNP allele A is below 0.1%. C frequency 0.39 (not far from 50%) and no forward-strand statement was found, so default exclusion applies. Otherwise it would PROMOTE (three clusters: GEFOS plus two UKB heel-BMD studies, concordant direction, on GSA v1-v3). |
| rs453639 | chr6:131728517 C/A/G | Serum phosphate (ENPP3) | GSA v1:N GSA v2:N GSA v3:N OE24:- | GATE 4 FAIL: the UKB-derived record (Loya 2025) and the G&H record (Jacobs 2024) give opposite directions for the same allele after alignment. |
| rs71390846 | chr16:86681109 G/A/C | Bone mineral density (FOXL1/LINC02188 region) | GSA v1:N GSA v2:N GSA v3:- OE24:- | GATE 2 FAIL: effective allele set is palindromic. Also on GSA v1.0 and v2.0 only. |
| rs7336933 | chr13:41984940 G/A | Serum calcium (RPS28P8/VWA8-AS1) | GSA v1:N GSA v2:N GSA v3:N OE24:N | GATE 1 FAIL: Young 2021 reuses the CHARGE O'Seaghdha 2013 values (one cluster). |
| rs7481584 | chr11:3007859 G/A | Serum calcium (CARS1) | GSA v1:N GSA v2:N GSA v3:N OE24:- | GATE 1 FAIL: Young 2021 reuses the CHARGE O'Seaghdha 2013 values (one cluster). |

**Dental/oral health (`dental_oral_health`): no new row.** Catalog dental caries records overlap (the 2024 caries record includes the GLIDE data that Shungin 2019 also uses, so they are one cluster). The existing dental pack has 25 rows; section 6 lists the one FUT2 row with an evidence problem.

**Per-family funnel (stage 2).** A rsID can appear in several families, so rows do not sum to 614. "Concordant, not in pack" is the number of rsIDs with two or more papers that agree on direction in that family and are in no marker pack.

| Family (Catalog trait set) | rsIDs with 2+ papers | Concordant, not in pack | PROMOTE rsIDs |
| --- | --- | --- | --- |
| calcium | 118 | 108 | 0 |
| IBD | 90 | 83 | rs10761659, rs2836878, rs6017342, rs6426833, rs3764147, rs2816958, rs12568930, rs12720356, rs3024493, rs16940186, rs7134599 |
| eosinophils | 46 | 45 | 0 |
| lean_mass | 67 | 44 | 0 |
| asthma | 40 | 38 | 0 |
| allergic_disease | 51 | 38 | rs2155219 |
| omega6 | 41 | 31 | 0 |
| FEV1_FVC | 54 | 29 | rs17280293, rs1529672 |
| grip | 25 | 21 | 0 |
| DHA | 26 | 20 | 0 |
| omega3 | 23 | 19 | 0 |
| COPD | 20 | 19 | 0 |
| PUFA | 23 | 18 | 0 |
| gallstone | 19 | 16 | 0 |
| BMD | 18 | 15 | rs884205, rs1878526, rs118115924 |
| PEF | 16 | 15 | 0 |
| vitD | 21 | 14 | 0 |
| caries | 13 | 13 | 0 |
| FVC | 28 | 13 | 0 |
| coffee_caffeine | 11 | 10 | rs2472297, rs4410790 |
| tea_caffeine | 10 | 10 | 0 |
| FEV1 | 25 | 10 | rs2571445 |
| diverticular | 9 | 8 | rs7609897 |
| celiac | 8 | 7 | 0 |
| height | 5 | 5 | 0 |
| ferritin | 6 | 4 | 0 |
| magnesium | 4 | 4 | rs3925584, rs13146355, rs4072037 |
| peptic_ulcer | 4 | 4 | 0 |
| creatine_kinase | 4 | 4 | rs11559024, rs61751507 |
| fracture | 3 | 3 | 0 |
| sensitization | 3 | 3 | rs1059513 |
| IBS | 2 | 2 | 0 |
| B12 | 3 | 1 | rs34324219 |
| homocysteine | 2 | 1 | 0 |
| phosphate | 2 | 1 | 0 |
| osteoporosis | 1 | 1 | 0 |
| iron_TSAT | 3 | 0 | 0 |
| transferrin | 3 | 0 | 0 |
| TIBC | 1 | 0 | 0 |
| sTfR | 1 | 0 | 0 |
| alcohol | 5 | 0 | 0 |

Dental caries (`caries`): all 13 concordant rsIDs come from the same two papers (31235808, Shungin 2019, and 39192244, Nogawa 2024; the 2024 record includes the GLIDE data and both records list the same 77,714 UK Biobank denture cases and 383,317 controls), so they are one cluster at best; 12 of the 13 are also on no GSA revision, and the 13th (rs10048146, FOXL1/LINC02188 region) is rejected for the same overlap (section 2.4). No dental row is proposed.

## Appendix A. rsIDs removed before curation (for re-checking)

These are the rsIDs among the 614 that fail a gate. Gate 1 (independence) failures are the 143 sites that pass gates 2-3 but show only one independent cluster after overlap collapsing, or an internal discordance.

**Gate 2: palindromic effective allele set (66).** rs10498672, rs10914204, rs11010067, rs111529171, rs11169225, rs112401631, rs11621587, rs11644920, rs11743466, rs11894956, rs12983362, rs13226583, rs1416685, rs142888784, rs1497826, rs150420714, rs1550532, rs17531405, rs175705, rs1763519, rs1883711, rs190424317, rs2229742, rs2271494, rs2274224, rs227728, rs2521501, rs2741856, rs28601761, rs2955083, rs3011, rs35441874, rs3771175, rs3812316, rs3843503, rs3851228, rs4233949, rs4308141, rs4704210, rs4744854, rs4782568, rs4837613, rs4860987, rs5112, rs543711028, rs56117721, rs6127099, rs6863411, rs7090277, rs71390846, rs714583, rs7252372, rs72782676, rs72789541, rs72801843, rs72823641, rs72836346, rs7481951, rs75895430, rs774735, rs78442819, rs7971536, rs8018720, rs8082036, rs964184, rs9648346

**Gate 3: on no GSA revision (338).** rs1000571, rs1002687, rs10037493, rs1008723, rs1008833, rs1011082, rs10156602, rs10208293, rs10455025, rs10500661, rs10519067, rs1065853, rs10808565, rs1081105, rs10819178, rs10883723, rs10910095, rs10931982, rs10942734, rs10983184, rs10993350, rs10995248, rs11125803, rs11144001, rs111632154, rs11172256, rs11187838, rs11204682, rs112174050, rs11218721, rs1122171, rs11234768, rs11242779, rs112567314, rs112875651, rs114949263, rs115008099, rs115242848, rs115378818, rs11545169, rs11555542, rs11581607, rs11621792, rs11629876, rs11632520, rs11644510, rs116970203, rs11723621, rs11755689, rs1176815, rs117710327, rs117913124, rs11854242, rs11934731, rs12051245, rs12123821, rs12132412, rs12337706, rs12378991, rs12440045, rs12470864, rs1249096, rs12514566, rs12515180, rs12519940, rs12522114, rs12530946, rs12583851, rs12591786, rs12613807, rs1262217, rs12698403, rs12790261, rs12918968, rs12922549, rs1294417, rs12975366, rs13108218, rs13132308, rs13138355, rs13280055, rs1342062, rs1352846, rs138726443, rs139974673, rs1414660, rs142158911, rs1434282, rs1441358, rs1444782, rs1444789, rs1448208, rs144829310, rs145568234, rs147233090, rs148833559, rs149326061, rs150260898, rs150813342, rs1569414, rs1610265, rs1612986, rs1672991, rs16940904, rs1695315, rs17005891, rs17138478, rs17216707, rs174567, rs17666332, rs17759204, rs17884869, rs187429064, rs1888693, rs1888909, rs1896797, rs192084998, rs199602679, rs2027761, rs2046850, rs2047409, rs2070901, rs2117137, rs2119568, rs2194411, rs2238651, rs2242886, rs2269928, rs2280028, rs2290846, rs2298615, rs2327774, rs2343592, rs2419886, rs2431112, rs2518134, rs2566752, rs261290, rs2632513, rs2740488, rs2784255, rs2806356, rs28383314, rs28383454, rs2871960, rs2988277, rs3024556, rs3024971, rs3091842, rs3113037, rs3118903, rs3122929, rs34004019, rs34074411, rs34108746, rs34121855, rs34290285, rs343478, rs34372369, rs34559440, rs34712979, rs34776209, rs34914463, rs35154162, rs35246838, rs35387386, rs3540, rs35496032, rs35535570, rs35570272, rs35852840, rs36000545, rs36086195, rs36104352, rs36225067, rs369298568, rs374532236, rs3749833, rs3751837, rs3764002, rs3771498, rs3787184, rs3787267, rs3820640, rs3822742, rs3857708, rs4073717, rs410867, rs41271299, rs41271951, rs412884, rs41311445, rs4308051, rs4320103, rs4423214, rs4505759, rs4588, rs4621706, rs4647903, rs4681515, rs4704834, rs4739738, rs4740965, rs4763297, rs4788218, rs4809221, rs4816017, rs4817505, rs4871849, rs4926604, rs496475, rs4971099, rs4976647, rs498490, rs540639423, rs55646091, rs55838622, rs55932961, rs55983207, rs56088284, rs561830, rs56188862, rs56238630, rs56322906, rs56330463, rs56363382, rs56375023, rs56950588, rs5743618, rs575837367, rs5760495, rs6011033, rs60227565, rs60946162, rs61192126, rs61210140, rs61741855, rs61907765, rs62129966, rs62269092, rs62372052, rs62408225, rs62621197, rs633695, rs635538, rs638714, rs6501455, rs6505216, rs6547409, rs6570509, rs6576983, rs6594499, rs66723169, rs673335, rs6734367, rs6782812, rs68049170, rs6828540, rs6841258, rs686030, rs6882345, rs6899623, rs6949391, rs7106434, rs7129320, rs7137828, rs71472433, rs7196917, rs7209460, rs7217268, rs7221118, rs72743461, rs72748935, rs72924290, rs73075609, rs73186030, rs7323058, rs73632745, rs7422339, rs75128958, rs7559013, rs7599, rs76364830, rs7646596, rs76798800, rs76895963, rs7714574, rs7717955, rs7733410, rs77542162, rs7786368, rs7794796, rs77972916, rs78101726, rs7838717, rs7840212, rs78459074, rs7849060, rs78520297, rs7852129, rs7924036, rs7936070, rs7936312, rs7936323, rs79641193, rs7977418, rs79898473, rs8054556, rs8056750, rs8191981, rs838717, rs838718, rs841572, rs878471, rs891058, rs9273410, rs9275511, rs928760, rs9295128, rs9302635, rs9304381, rs9350191, rs9350850, rs9385988, rs9388490, rs9389268, rs9399401, rs9420589, rs955277, rs9581957, rs9624470, rs9661802, rs9807989, rs983812, rs992969, rs993082, rs996865, rs9977672

**Gate 1: fewer than two independent clusters, or discordant (143).** rs10059996, rs1023518, rs1043515, rs10495903, rs1057868, rs10758669, rs10781499, rs11071559, rs11078597, rs11150589, rs11230563, rs11236797, rs1143633, rs114485238, rs11564258, rs11712165, rs11722554, rs11741861, rs11742570, rs117576073, rs11879191, rs1192415, rs12103, rs12365699, rs12413578, rs1250546, rs12619285, rs12914385, rs1292053, rs12942547, rs12946510, rs12994997, rs13003464, rs13389219, rs13430465, rs1354034, rs1363907, rs1456896, rs1464510, rs150330307, rs1517352, rs1532085, rs1558744, rs17085007, rs17119, rs17229285, rs17293632, rs17454584, rs17694108, rs17758695, rs17810546, rs1800888, rs1800961, rs183130, rs1893217, rs2024092, rs2070895, rs2072114, rs2076295, rs2076756, rs212388, rs2126259, rs2188962, rs2284553, rs2305479, rs2345443, rs2413583, rs2488389, rs2566755, rs259964, rs261291, rs26528, rs2823286, rs2838519, rs28929470, rs2908007, rs2945412, rs301806, rs3091315, rs3197999, rs34060476, rs34093919, rs34517439, rs34778574, rs35107139, rs3749171, rs3764261, rs3810291, rs41278174, rs4240624, rs4246905, rs4252548, rs4256159, rs4380874, rs4409764, rs4416442, rs4418728, rs4784329, rs479844, rs4845604, rs499974, rs516246, rs55884799, rs56113850, rs561722, rs59985551, rs602633, rs6062504, rs61937878, rs62106258, rs62466318, rs6556412, rs6580981, rs660240, rs6651252, rs672889, rs6822844, rs6871626, rs6977081, rs708686, rs71329269, rs7282490, rs73232881, rs7554511, rs755547, rs7563362, rs7608910, rs7657746, rs7744020, rs7753012, rs78378222, rs79429216, rs798502, rs8005161, rs848, rs879394, rs921720, rs925255, rs9388399, rs941823, rs9806062, rs9895661, rs9987289

## 3. (b) Proposed pack rows and companion entries

All JSON below was generated programmatically from the verified evidence and was applied to a throwaway copy of the packs (never the repository) to run the validators; see section 5. Append each row to the `markers` array of the named pack in `src/lib/marker-packs/` and mirror it byte-for-byte into `src-tauri/App/Data/marker-packs/`. The `accessed` date is the retrieval date, 2026-12-15. Every `sources[].url` is a PubMed PMID path. No `effect_magnitude` is set and no row is `high_risk`.

### 3.1 `nutrients.json` (+7 rows)

#### rs2472297

Independence: CCGC: PMID 25288136, 21357676; UK Biobank-derived: PMID 33287642; separate cohort (PMID 27702941): PMID 27702941. Applicability: European ancestry (T about 24% in gnomAD non-Finnish Europeans, 15% across all gnomAD genomes); habitual coffee/caffeine intake, not caffeine tolerance.

```json
{
  "rsid": "rs2472297",
  "gene": "CYP1A1/CYP1A2",
  "variant_name": "CYP1A1-CYP1A2 intergenic variant (habitual coffee intake)",
  "effect_allele": "T",
  "impact": "Common variant associated with drinking slightly more coffee, a behavioural trait",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In large European-ancestry studies the T allele at this CYP1A1-CYP1A2 variant is associated with drinking slightly more coffee (about 0.1 to 0.3 cups per day per allele in the Coffee and Caffeine Genetics Consortium and UK Biobank analyses) and with a higher caffeine-metabolism ratio (plasma paraxanthine to caffeine) in a metabolite study, in keeping with faster caffeine clearance. The effect is small and does not show how caffeine affects you or how much is right for you.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "a caffeine tolerance or safety verdict",
    "a recommended caffeine dose",
    "a diagnosis of any sleep, anxiety, or heart condition"
  ],
  "confirm_with": [
    "your actual intake and how caffeine affects your sleep or heart rate",
    "a clinician for caffeine-related symptoms or medication interactions"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Coffee intake is driven mainly by habit, culture, work, and sleep; one variant explains a very small share, and the studies measured cups or caffeine per day, not personal tolerance.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs2472297 (dbSNP-derived; chr15:74735539): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 25288136, 21357676, 33287642, 27702941): T is the allele associated with higher habitual coffee/caffeine intake, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide meta-analysis identifies six novel loci associated with habitual coffee consumption.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/25288136/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST002650 (Coffee and Caffeine Genetics Consortium; 91,462 European ancestry individuals): reported T allele, 0.14 unit increase, P 2e-24, for 'Coffee consumption (cups per day)'. After allele alignment, T is the allele associated with higher habitual coffee/caffeine intake."
    },
    {
      "name": "Sequence variants at CYP1A1-CYP1A2 and AHR associate with coffee consumption.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21357676/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000992 (Coffee and Caffeine Genetics Consortium; 5,840 European ancestry individuals, 771 Sorbian (founder/genetic isolate) individuals): reported T allele, 0.31 cups per day increase, P 5e-14, for 'Coffee consumption'. After allele alignment, T is the allele associated with higher habitual coffee/caffeine intake."
    },
    {
      "name": "Associations of Observational and Genetically Determined Caffeine Intake With Coronary Artery Disease and Diabetes Mellitus.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/33287642/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST011126 (UK Biobank-derived; 362,316 European ancestry individuals): reported C allele, 0.10487 unit decrease, P <1e-300, for 'Caffeine consumption from coffee or tea'. After allele alignment, T is the allele associated with higher habitual coffee/caffeine intake."
    },
    {
      "name": "Genome-wide association study of caffeine metabolites provides new insights to caffeine metabolism and dietary caffeine-consumption behavior.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/27702941/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST003851 (cohort not listed in the Catalog record; 5,323 European ancestry individuals): reported T allele, 9.58 Z-score increase, P 9e-22, for 'Caffeine metabolism (plasma 1,7-dimethylxanthine (paraxanthi'. After allele alignment, T is the allele associated with higher habitual coffee/caffeine intake."
    }
  ]
}
```

#### rs4410790

Independence: CCGC: PMID 21490707, 25288136; UK Biobank-derived: PMID 33287642, 32193382. Applicability: European ancestry (T about 37% in Europeans, 46% in the global gnomAD genome set); habitual coffee/caffeine intake.

```json
{
  "rsid": "rs4410790",
  "gene": "AHR",
  "variant_name": "AHR region variant (habitual coffee intake)",
  "effect_allele": "T",
  "impact": "Common variant associated with drinking slightly less coffee, a behavioural trait",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In large European-ancestry studies the T allele near AHR is associated with lower habitual coffee and caffeine intake (about 0.06 to 0.1 cups per day per allele). The effect is small and does not show how caffeine affects you or how much is right for you.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "a caffeine tolerance or safety verdict",
    "a recommended caffeine dose",
    "a diagnosis of any sleep, anxiety, or heart condition"
  ],
  "confirm_with": [
    "your actual intake and how caffeine affects your sleep or heart rate",
    "a clinician for caffeine-related symptoms or medication interactions"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Coffee intake is driven mainly by habit, culture, work, and sleep; one variant explains a very small share, and the studies measured cups or caffeine per day, not personal tolerance.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs4410790 (dbSNP-derived; chr7:17244953): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 21490707, 25288136, 33287642, 32193382): T is the allele associated with lower habitual coffee/caffeine intake, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide meta-analysis identifies regions on 7p21 (AHR) and 15q24 (CYP1A2) as determinants of habitual caffeine consumption.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21490707/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001032 (Coffee and Caffeine Genetics Consortium; 47,431 European ancestry individuals): reported T allele, 0.15 mg/day decrease, P 2e-19, for 'Caffeine consumption'. After allele alignment, T is the allele associated with lower habitual coffee/caffeine intake."
    },
    {
      "name": "Genome-wide meta-analysis identifies six novel loci associated with habitual coffee consumption.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/25288136/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST002650 (Coffee and Caffeine Genetics Consortium; 91,462 European ancestry individuals): reported T allele, 0.1 unit decrease, P 3e-17, for 'Coffee consumption (cups per day)'. After allele alignment, T is the allele associated with lower habitual coffee/caffeine intake."
    },
    {
      "name": "Associations of Observational and Genetically Determined Caffeine Intake With Coronary Artery Disease and Diabetes Mellitus.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/33287642/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST011126 (UK Biobank-derived; 362,316 European ancestry individuals): reported T allele, 0.08137 unit decrease, P 2e-249, for 'Caffeine consumption from coffee or tea'. After allele alignment, T is the allele associated with lower habitual coffee/caffeine intake."
    },
    {
      "name": "Comprehensive genomic analysis of dietary habits in UK Biobank identifies hundreds of genetic associations.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/32193382/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90132984 (UKB; 448,204 European ancestry individuals): reported T allele, 0.0568791 unit decrease, P 1e-150, for 'Coffee consumption (cups per day)'. After allele alignment, T is the allele associated with lower habitual coffee/caffeine intake."
    }
  ]
}
```

#### rs34324219

Independence: separate cohort (PMID 39414775): PMID 39414775; separate cohort (PMID 25147783): PMID 25147783; separate cohort (PMID 28334792): PMID 28334792. Applicability: South Asian (UK and India) and mostly European-ancestry stroke-case cohorts; the effect allele is about 11% in non-Finnish Europeans and 9% across gnomAD genomes.

```json
{
  "rsid": "rs34324219",
  "gene": "TCN1",
  "variant_name": "TCN1 region variant (circulating vitamin B12)",
  "effect_allele": "A",
  "impact": "Common variant associated with lower circulating vitamin B12",
  "evidence_tier": "C_replicated_in_specific_populations",
  "interpretation": "In three independent cohorts (UK South Asians in Genes & Health, an Indian cohort, and a stroke cohort of mostly European ancestry) the A allele near TCN1, which encodes the B12-binding protein haptocorrin, is associated with lower circulating vitamin B12. The effect is moderate in size for a blood level, but this variant does not show deficiency, absorption problems, or any need for supplements.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "vitamin B12 deficiency or pernicious anaemia",
    "a need for B12 supplements or injections",
    "a diagnosis of any neurological or blood condition"
  ],
  "confirm_with": [
    "a serum B12 test, with methylmalonic acid or holotranscobalamin if borderline",
    "a clinician or registered dietitian for symptoms or a restricted diet"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Blood B12 depends on diet, absorption, medicines such as metformin and acid reducers, and other genes (for example FUT2); this variant explains a small share. Haptocorrin-bound B12 is not the active fraction, so a low total value can be misleading.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs34324219 (dbSNP-derived; chr11:59855905): [A,C], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 39414775, 25147783, 28334792): A is the allele associated with lower serum vitamin B12, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/C), so strand is unambiguous",
  "sources": [
    {
      "name": "Genetic architecture of routinely acquired blood tests in a British South Asian cohort.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39414775/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90448636 (G&H; 38,000 South Asian ancestry individuals): reported A allele, 0.275 unit decrease, P 2e-51, for 'Vitamin B12 levels'. After allele alignment, A is the allele associated with lower serum vitamin B12."
    },
    {
      "name": "Genetic Associations with Plasma B12, B6, and Folate Levels in an Ischemic Stroke Population from the Vitamin Intervention for Stroke Prevention (VISP) Trial.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/25147783/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST002559 (cohort not listed in the Catalog record; 1,725 European ancestry cases, 258 African ancestry cases, 117 cases): reported A allele, 0.292 unit decrease, P 5e-11, for 'Vitamin B levels in ischemic stroke'. After allele alignment, A is the allele associated with lower serum vitamin B12."
    },
    {
      "name": "GWAS identifies population-specific new regulatory variants in FUT6 associated with plasma B12 concentrations in Indians.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/28334792/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST004161 (cohort not listed in the Catalog record; 1,001 Indo-European ancestry adults): reported A allele, 0.34 pmol/l decrease, P 4e-8, for 'Vitamin B12 levels'. After allele alignment, A is the allele associated with lower serum vitamin B12."
    }
  ]
}
```

#### rs3925584

Independence: separate cohort (PMID 20700443): PMID 20700443; separate cohort (PMID 39024449): PMID 39024449. Applicability: European ancestry (T about 55-65%); serum magnesium level, a blood test.

```json
{
  "rsid": "rs3925584",
  "gene": "MPPED2/DCDC1",
  "variant_name": "MPPED2-DCDC1 region variant (serum magnesium)",
  "effect_allele": "T",
  "impact": "Common variant associated with higher serum magnesium levels",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In two independent European-ancestry studies (a CHARGE-consortium meta-analysis and the Million Veteran Program) the T allele at this locus is associated with higher serum magnesium levels. The shift is small and does not show whether your magnesium intake or body stores are adequate.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "magnesium deficiency or excess",
    "a need for magnesium supplements",
    "a kidney or heart diagnosis"
  ],
  "confirm_with": [
    "a serum magnesium test if symptoms or medicines make it relevant",
    "a clinician or registered dietitian for any medical concern"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Blood magnesium is tightly regulated and reflects only a small share of body magnesium; diet, kidney function, and medicines such as diuretics and acid reducers matter more than one variant.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs3925584 (dbSNP-derived; chr11:30738788): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 20700443, 39024449): T is the allele associated with higher serum magnesium, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide association studies of serum magnesium, potassium, and sodium concentrations identify six Loci influencing serum magnesium levels.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/20700443/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000756 (cohort not listed in the Catalog record; 15,366 European ancestry individuals): reported C allele, 0.01 mmol/L decrease, P 5e-16, for 'Magnesium levels'. After allele alignment, T is the allele associated with higher serum magnesium."
    },
    {
      "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90475480 (MVP; 145,571 European ancestry individuals): reported T allele, 0.07105 unit increase, P 7e-70, for 'magnesium (Mg, mean, inv-norm transformed)'. After allele alignment, T is the allele associated with higher serum magnesium."
    }
  ]
}
```

#### rs13146355

Independence: separate cohort (PMID 20700443): PMID 20700443; separate cohort (PMID 39024449): PMID 39024449. Applicability: European ancestry (A about 33-45%); serum magnesium level, a blood test.

```json
{
  "rsid": "rs13146355",
  "gene": "SHROOM3",
  "variant_name": "SHROOM3 region variant (serum magnesium)",
  "effect_allele": "A",
  "impact": "Common variant associated with higher serum magnesium levels",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In two independent European-ancestry studies (a CHARGE-consortium meta-analysis and the Million Veteran Program) the A allele at this SHROOM3 variant is associated with higher serum magnesium levels (the G allele with lower). The shift is small and does not show whether your magnesium intake or body stores are adequate.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "magnesium deficiency or excess",
    "a need for magnesium supplements",
    "a kidney or heart diagnosis"
  ],
  "confirm_with": [
    "a serum magnesium test if symptoms or medicines make it relevant",
    "a clinician or registered dietitian for any medical concern"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Blood magnesium is tightly regulated and reflects only a small share of body magnesium; diet, kidney function, and medicines such as diuretics and acid reducers matter more than one variant.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs13146355 (dbSNP-derived; chr4:76490987): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 20700443, 39024449): A is the allele associated with higher serum magnesium, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide association studies of serum magnesium, potassium, and sodium concentrations identify six Loci influencing serum magnesium levels.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/20700443/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000756 (cohort not listed in the Catalog record; 15,366 European ancestry individuals): reported G allele, 0.01 mmol/L decrease, P 6e-13, for 'Magnesium levels'. After allele alignment, A is the allele associated with higher serum magnesium."
    },
    {
      "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90475480 (MVP; 145,571 European ancestry individuals): reported G allele, 0.06525 unit decrease, P 4e-59, for 'magnesium (Mg, mean, inv-norm transformed)'. After allele alignment, A is the allele associated with higher serum magnesium."
    }
  ]
}
```

#### rs4072037

Independence: separate cohort (PMID 20700443): PMID 20700443; separate cohort (PMID 26058915): PMID 26058915. Applicability: European and African American ancestry cohorts; serum magnesium level, a blood test.

```json
{
  "rsid": "rs4072037",
  "gene": "MUC1",
  "variant_name": "MUC1 region variant (serum magnesium)",
  "effect_allele": "T",
  "impact": "Common variant associated with higher serum magnesium levels",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In a CHARGE-consortium meta-analysis of European-ancestry adults and in an independent African American cohort, the T allele at this MUC1 variant is associated with higher serum magnesium levels (the C allele with lower). The shift is small and does not show whether your magnesium intake or body stores are adequate.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "magnesium deficiency or excess",
    "a need for magnesium supplements",
    "a kidney or heart diagnosis"
  ],
  "confirm_with": [
    "a serum magnesium test if symptoms or medicines make it relevant",
    "a clinician or registered dietitian for any medical concern"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Blood magnesium is tightly regulated and reflects only a small share of body magnesium; diet, kidney function, and medicines such as diuretics and acid reducers matter more than one variant.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs4072037 (dbSNP-derived; chr1:155192276): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 20700443, 26058915): T is the allele associated with higher serum magnesium, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide association studies of serum magnesium, potassium, and sodium concentrations identify six Loci influencing serum magnesium levels.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/20700443/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000756 (cohort not listed in the Catalog record; 15,366 European ancestry individuals): reported C allele, 0.01 mmol/L decrease, P 2e-36, for 'Magnesium levels'. After allele alignment, T is the allele associated with higher serum magnesium."
    },
    {
      "name": "Genetic loci for serum magnesium among African-Americans and gene-environment interaction at MUC1 and TRPM6 in European-Americans: the Atherosclerosis Risk in Communities (ARIC) study.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26058915/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST002933 (cohort not listed in the Catalog record; 2,737 African American individuals): reported C allele, 0.012 mmol/L decrease, P 9e-12, for 'Magnesium levels'. After allele alignment, T is the allele associated with higher serum magnesium."
    }
  ]
}
```

#### rs2229738

Independence: Nightingale-33cohort-noUKB: PMID 38448586; UK Biobank-derived: PMID 41044249, 35213538. Applicability: European ancestry (T about 5-7%); NMR-measured circulating omega-3 share, not dietary intake.

```json
{
  "rsid": "rs2229738",
  "gene": "CPT1A",
  "variant_name": "CPT1A region variant (omega-3 share of blood fatty acids)",
  "effect_allele": "T",
  "impact": "Common variant associated with a lower omega-3 ratio (omega-3 as a share of all circulating fatty acids)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In a 33-cohort NMR metabolomics meta-analysis that excluded UK Biobank and in several UK Biobank NMR analyses (which share one dataset), the T allele near CPT1A is associated with a lower omega-3 ratio (the omega-3 fatty-acid share of total blood fatty acids). This is a blood measurement, not what you eat, and it does not show whether more fish or supplements would help you.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "an omega-3 deficiency",
    "a recommended fish-oil or omega-3 dose",
    "a cardiovascular or brain-health prediction"
  ],
  "confirm_with": [
    "your actual diet (oily fish, algae or supplement intake)",
    "a clinician or registered dietitian for any medical concern"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Circulating omega-3 depends mainly on diet and supplements, with FADS1/FADS2 and other loci also contributing; one variant explains a small share, and NMR-measured ratios are not clinical omega-3 index values.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs2229738 (dbSNP-derived; chr11:68794860): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 38448586, 41044249, 35213538): T is the allele associated with lower omega-3 share of total blood fatty acids, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide characterization of circulating metabolic biomarkers.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/38448586/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90301960 (Multiple; 4,435 East Asian ancestry individuals, 11,340 South Asian ancestry individuals (and others)): reported T allele, 0.1637 unit decrease, P 4e-109, for 'Ratio of omega-3 fatty acids to total fatty acids'. After allele alignment, T is the allele associated with lower omega-3 share of total blood fatty acids."
    },
    {
      "name": "A genetic map of human metabolism across the allele frequency spectrum.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/41044249/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90501222 (UKB; 434,646 British ancestry individuals, 8,796 British Central/South Asian individuals (and others)): reported T allele, 0.16 % decrease, P <1e-300, for 'Omega-3 fatty acids to total fatty acids percentage'. After allele alignment, T is the allele associated with lower omega-3 share of total blood fatty acids."
    },
    {
      "name": "Characterising metabolomic signatures of lipid-modifying therapies through drug target mendelian randomisation.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/35213538/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90092932 (UKB; 115,006 European ancestry individuals): reported C allele, 0.147282 unit increase, P 2e-77, for 'Ratio of omega-3 fatty acids to total fatty acids'. After allele alignment, T is the allele associated with lower omega-3 share of total blood fatty acids."
    }
  ]
}
```
### 3.2 `digestive_gut_microbiome.json` (+12 rows)

#### rs10761659

Independence: IIBDGC: PMID 26192919, 23128233, 21102463; UK Biobank-derived: PMID 33608531. Applicability: European ancestry (G about 44-54%).

```json
{
  "rsid": "rs10761659",
  "gene": "10q21 (LINC02929/ALDH7A1P4 region)",
  "variant_name": "10q21 inflammatory bowel disease locus",
  "effect_allele": "G",
  "impact": "Common variant associated with modestly higher inflammatory bowel disease odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In very large European-ancestry studies of inflammatory bowel disease the G allele at this 10q21 variant is associated with modestly higher odds of Crohn’s disease and inflammatory bowel disease overall (odds ratio about 1.17 to 1.23), replicated in an independent UK Biobank analysis. Most people with the allele never develop the disease; this does not diagnose or predict it.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs10761659 (dbSNP-derived; chr10:62685804): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; G is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 26192919, 23128233, 21102463, 33608531): G is the allele associated with higher inflammatory bowel disease (Crohn’s disease / IBD) odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Association analyses identify 38 susceptibility loci for inflammatory bowel disease and highlight shared genetic risk across populations.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26192919/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST003043 (International IBD Genetics Consortium; 12,882 European ancestry cases, 21,770 European ancestry controls): reported G allele, OR 1.166, P 5e-53, for 'Inflammatory bowel disease'. After allele alignment, G is the allele associated with higher inflammatory bowel disease (Crohn’s disease / IBD) odds."
    },
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001725 (International IBD Genetics Consortium; 12,924 European ancestry cases, 21,442 European ancestry controls): reported G allele, OR 1.166 (95% CI 1.134-1.2), P 6e-46, for 'Inflammatory bowel disease'. After allele alignment, G is the allele associated with higher inflammatory bowel disease (Crohn’s disease / IBD) odds."
    },
    {
      "name": "Genome-wide meta-analysis increases to 71 the number of confirmed Crohn's disease susceptibility loci.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21102463/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000879 (International IBD Genetics Consortium; 6,333 European ancestry cases, 15,056 European ancestry controls): reported G allele, OR 1.23 (95% CI 1.18-1.29), P 4e-22, for 'Crohn's disease'. After allele alignment, G is the allele associated with higher inflammatory bowel disease (Crohn’s disease / IBD) odds."
    },
    {
      "name": "GWAS of peptic ulcer disease implicates Helicobacter pylori infection, other gastrointestinal disorders and depression.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/33608531/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST011501 (UK Biobank-derived; 7,045 European ancestry cases, 449,282 European ancestry controls): reported A allele, OR 0.89, P 1e-11, for 'Inflammatory bowel disease'. After allele alignment, G is the allele associated with higher inflammatory bowel disease (Crohn’s disease / IBD) odds."
    }
  ]
}
```

#### rs2836878

Independence: IIBDGC: PMID 26192919, 23128233, 21297633; UK Biobank-derived: PMID 33608531, 37002690. Applicability: European ancestry (G about 73-77%).

```json
{
  "rsid": "rs2836878",
  "gene": "21q22 (LINC02940/RPL23AP12 region)",
  "variant_name": "21q22 inflammatory bowel disease locus",
  "effect_allele": "G",
  "impact": "Common variant associated with modestly higher ulcerative colitis and inflammatory bowel disease odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In very large European-ancestry studies the G allele at this 21q22 variant is associated with modestly higher odds of ulcerative colitis and inflammatory bowel disease (odds ratio about 1.18 to 1.25), replicated in two independent UK Biobank analyses. Most people with the allele never develop the disease; this does not diagnose or predict it.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs2836878 (dbSNP-derived; chr21:39093608): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; G is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 26192919, 23128233, 21297633, 33608531, 37002690): G is the allele associated with higher ulcerative colitis / IBD odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Association analyses identify 38 susceptibility loci for inflammatory bowel disease and highlight shared genetic risk across populations.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26192919/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST003045 (International IBD Genetics Consortium; 6,968 European ancestry cases, 20,464 European ancestry controls): reported G allele, OR 1.253, P 7e-53, for 'Ulcerative colitis'. After allele alignment, G is the allele associated with higher ulcerative colitis / IBD odds."
    },
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001725 (International IBD Genetics Consortium; 12,924 European ancestry cases, 21,442 European ancestry controls): reported G allele, OR 1.18 (95% CI 1.142-1.219), P 5e-48, for 'Inflammatory bowel disease'. After allele alignment, G is the allele associated with higher ulcerative colitis / IBD odds."
    },
    {
      "name": "Meta-analysis identifies 29 additional ulcerative colitis risk loci, increasing the number of confirmed associations to 47.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21297633/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000964 (International IBD Genetics Consortium; 6,687 European ancestry cases, 19,718 European ancestry controls): reported G allele, OR 1.25 (95% CI 1.2-1.32), P 2e-22, for 'Ulcerative colitis'. After allele alignment, G is the allele associated with higher ulcerative colitis / IBD odds."
    },
    {
      "name": "GWAS of peptic ulcer disease implicates Helicobacter pylori infection, other gastrointestinal disorders and depression.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/33608531/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST011501 (UK Biobank-derived; 7,045 European ancestry cases, 449,282 European ancestry controls): reported G allele, OR 1.21, P 2e-21, for 'Inflammatory bowel disease'. After allele alignment, G is the allele associated with higher ulcerative colitis / IBD odds."
    },
    {
      "name": "Genetic Associations Between Stress-Related Disorders and Autoimmune Disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/37002690/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90454275 (UKB; 3,788 European ancestry cases, 373,083 European ancestry controls): reported A allele, OR 0.8, P 2e-16, for 'Ulcerative colitis'. After allele alignment, G is the allele associated with higher ulcerative colitis / IBD odds."
    }
  ]
}
```

#### rs6017342

Independence: IIBDGC: PMID 23128233, 21297633; UK Biobank-derived: PMID 33608531, 37002690. Applicability: European ancestry (C about 53-63%).

```json
{
  "rsid": "rs6017342",
  "gene": "HNF4A region (Catalog: LINC01620)",
  "variant_name": "20q13 (HNF4A region) ulcerative colitis locus",
  "effect_allele": "C",
  "impact": "Common variant associated with modestly higher ulcerative colitis odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In European-ancestry studies of ulcerative colitis the C allele at this 20q13 variant is associated with modestly higher odds (odds ratio about 1.2 to 1.23), replicated in independent UK Biobank analyses (where the A allele is the protective one). Most people with the allele never develop the disease; this does not diagnose or predict it.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs6017342 (dbSNP-derived; chr20:44436388): [A,C], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; C is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 23128233, 21297633, 33608531, 37002690): C is the allele associated with higher ulcerative colitis odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/C), so strand is unambiguous",
  "sources": [
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001728 (International IBD Genetics Consortium; Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls): reported C allele, OR 1.228 (95% CI 1.185-1.273), P 1e-43, for 'Ulcerative colitis'. After allele alignment, C is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Meta-analysis identifies 29 additional ulcerative colitis risk loci, increasing the number of confirmed associations to 47.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21297633/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000964 (International IBD Genetics Consortium; 6,687 European ancestry cases, 19,718 European ancestry controls): reported C allele, OR 1.2 (95% CI 1.15-1.26), P 1e-20, for 'Ulcerative colitis'. After allele alignment, C is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "GWAS of peptic ulcer disease implicates Helicobacter pylori infection, other gastrointestinal disorders and depression.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/33608531/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST011501 (UK Biobank-derived; 7,045 European ancestry cases, 449,282 European ancestry controls): reported A allele, OR 0.88, P 2e-14, for 'Inflammatory bowel disease'. After allele alignment, C is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Genetic Associations Between Stress-Related Disorders and Autoimmune Disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/37002690/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90454275 (UKB; 3,788 European ancestry cases, 373,083 European ancestry controls): reported A allele, OR 0.87, P 2e-9, for 'Ulcerative colitis'. After allele alignment, C is the allele associated with higher ulcerative colitis odds."
    }
  ]
}
```

#### rs6426833

Independence: IIBDGC: PMID 23128233, 21297633; UK Biobank-derived: PMID 37002690; separate cohort (PMID 39024449): PMID 39024449. Applicability: European ancestry, with directionally concordant African American evidence (A about 52-53%).

```json
{
  "rsid": "rs6426833",
  "gene": "RNF186/OTUD3",
  "variant_name": "RNF186-OTUD3 ulcerative colitis locus",
  "effect_allele": "A",
  "impact": "Common variant associated with modestly higher ulcerative colitis odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In European-ancestry studies the A allele at this RNF186-OTUD3 variant is associated with higher odds of ulcerative colitis (odds ratio about 1.27 to 1.30), replicated in a UK Biobank analysis and in a Million Veteran Program African American analysis (where G is the lower-risk allele). Most people with the allele never develop the disease.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs6426833 (dbSNP-derived; chr1:19845367): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 23128233, 21297633, 37002690, 39024449): A is the allele associated with higher ulcerative colitis odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001728 (International IBD Genetics Consortium; Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls): reported A allele, OR 1.265 (95% CI 1.221-1.31), P 2e-68, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Meta-analysis identifies 29 additional ulcerative colitis risk loci, increasing the number of confirmed associations to 47.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21297633/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000964 (International IBD Genetics Consortium; 6,687 European ancestry cases, 19,718 European ancestry controls): reported A allele, OR 1.3 (95% CI 1.25-1.35), P 4e-35, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Genetic Associations Between Stress-Related Disorders and Autoimmune Disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/37002690/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90454275 (UKB; 3,788 European ancestry cases, 373,083 European ancestry controls): reported G allele, OR 0.85, P 7e-12, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90480319 (MVP; 857 African American or Afro-Caribbean cases, 119,909 African American or Afro-Caribbean controls (and others)): reported G allele, 0.1318 unit decrease, P 5e-13, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis odds."
    }
  ]
}
```

#### rs3764147

Independence: IIBDGC: PMID 23128233, 18587394, 21102463; separate cohort (PMID 37523193): PMID 37523193. Applicability: European and Korean ancestry (G about 23-27% in Europeans, 35% in the Korean cohort).

```json
{
  "rsid": "rs3764147",
  "gene": "LACC1",
  "variant_name": "LACC1 (C13orf31) Crohn’s disease locus",
  "effect_allele": "G",
  "impact": "Common variant associated with modestly higher Crohn’s disease odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In European-ancestry studies and an independent Korean cohort, the G allele at this LACC1 variant is associated with modestly higher odds of Crohn’s disease (odds ratio about 1.15 to 1.25). Most people with the allele never develop the disease; this does not diagnose or predict it. The hormone-immune expansion dossier proposes the same marker for immune_autoimmune_general; keep it in one pack only.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs3764147 (dbSNP-derived; chr13:43883789): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; G is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 23128233, 18587394, 21102463, 37523193): G is the allele associated with higher Crohn’s disease odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001729 (International IBD Genetics Consortium; Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls): reported G allele, OR 1.155 (95% CI 1.112-1.199), P 2e-21, for 'Crohn's disease'. After allele alignment, G is the allele associated with higher Crohn’s disease odds."
    },
    {
      "name": "Genome-wide association defines more than 30 distinct susceptibility loci for Crohn's disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/18587394/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000207 (International IBD Genetics Consortium; 3,230 European ancestry cases, 4,829 European ancestry controls): reported G allele, OR 1.25, P 2e-13, for 'Crohn's disease'. After allele alignment, G is the allele associated with higher Crohn’s disease odds."
    },
    {
      "name": "Genome-wide meta-analysis increases to 71 the number of confirmed Crohn's disease susceptibility loci.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21102463/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000879 (International IBD Genetics Consortium; 6,333 European ancestry cases, 15,056 European ancestry controls): reported G allele, OR 1.17 (95% CI 1.12-1.23), P 1e-10, for 'Crohn's disease'. After allele alignment, G is the allele associated with higher Crohn’s disease odds."
    },
    {
      "name": "Regulatory Variants on the Leukocyte Immunoglobulin-Like Receptor Gene Cluster are Associated with Crohn's Disease and Interact with Regulatory Variants for TAP2.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/37523193/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90319897 (KoGES, NR; 2,523 Korean ancestry cases, 76,598 Korean ancestry controls): reported G allele, OR 1.25 (95% CI 1.16-1.34), P 4e-10, for 'Crohn's disease'. After allele alignment, G is the allele associated with higher Crohn’s disease odds."
    }
  ]
}
```

#### rs2816958

Independence: IIBDGC: PMID 26192919, 23128233; UK Biobank-derived: PMID 37002690. Applicability: European ancestry (G about 85-89%).

```json
{
  "rsid": "rs2816958",
  "gene": "NR5A2",
  "variant_name": "NR5A2 ulcerative colitis locus",
  "effect_allele": "G",
  "impact": "Common variant associated with modestly higher ulcerative colitis odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In European-ancestry studies the G allele at this NR5A2 variant is associated with higher odds of ulcerative colitis (odds ratio about 1.2 to 1.23), replicated in an independent UK Biobank analysis (where A is the lower-risk allele). Most people with the allele never develop the disease; this does not diagnose or predict it.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs2816958 (dbSNP-derived; chr1:200132792): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; G is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 26192919, 23128233, 37002690): G is the allele associated with higher ulcerative colitis odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Association analyses identify 38 susceptibility loci for inflammatory bowel disease and highlight shared genetic risk across populations.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26192919/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST003045 (International IBD Genetics Consortium; 6,968 European ancestry cases, 20,464 European ancestry controls): reported G allele, OR 1.198, P 1e-18, for 'Ulcerative colitis'. After allele alignment, G is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001728 (International IBD Genetics Consortium; Up to 12,924 European ancestry cases, up to 21,442 European ancestry controls): reported G allele, OR 1.23 (95% CI 1.161-1.302), P 2e-17, for 'Ulcerative colitis'. After allele alignment, G is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Genetic Associations Between Stress-Related Disorders and Autoimmune Disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/37002690/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90454275 (UKB; 3,788 European ancestry cases, 373,083 European ancestry controls): reported A allele, OR 0.78, P 1e-9, for 'Ulcerative colitis'. After allele alignment, G is the allele associated with higher ulcerative colitis odds."
    }
  ]
}
```

#### rs7609897

Independence: UK Biobank-derived: PMID 30177863; separate cohort (PMID 28585551): PMID 28585551. Applicability: European ancestry (UK and Icelandic biobanks).

```json
{
  "rsid": "rs7609897",
  "gene": "COLQ",
  "variant_name": "COLQ region diverticular disease locus",
  "effect_allele": "G",
  "impact": "Common variant associated with modestly higher diverticular disease odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In two independent European-ancestry biobank studies (UK Biobank and deCODE Iceland) the G allele near COLQ is associated with modestly higher odds of diverticular disease (odds ratio about 1.15 in the Icelandic study). G is the common allele (about 78%), so most people carry it; this does not diagnose or predict diverticular disease.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diverticulitis or diverticular disease diagnosis",
    "a prediction that you will develop diverticular disease",
    "a diet or treatment recommendation"
  ],
  "confirm_with": [
    "a clinician for persistent abdominal pain, fever, or bowel changes",
    "colonoscopy or imaging when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Diverticular disease depends strongly on age, fibre intake, obesity, and smoking; this variant changes odds only slightly and is carried by most people.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "G",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs7609897 (dbSNP-derived; chr3:15461174): [G,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; G is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 30177863, 28585551): G is the allele associated with higher diverticular disease odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (G/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide association analyses identify 39 new susceptibility loci for diverticular disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30177863/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006479 (UK Biobank-derived; 27,444 British ancestry cases, 382,284 British ancestry controls): reported T allele, 0.0059783 unit decrease, P 3e-18, for 'Diverticular disease'. After allele alignment, G is the allele associated with higher diverticular disease odds."
    },
    {
      "name": "Sequence variants in ARHGAP15, COLQ and FAM155A associate with diverticular disease and diverticulitis.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/28585551/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST008257 (cohort not listed in the Catalog record; 5,426 Icelandic ancestry cases, 245,951 Icelandic ancestry controls (includes non-array genotyped (and others)): reported G allele, OR 1.149 (95% CI 1.1-1.2), P 2e-10, for 'Diverticular disease'. After allele alignment, G is the allele associated with higher diverticular disease odds."
    }
  ]
}
```

#### rs12568930

Independence: IIBDGC: PMID 23128233, 26192919; UK Biobank-derived: PMID 33608531. Applicability: European ancestry (T about 79-83%).

```json
{
  "rsid": "rs12568930",
  "gene": "1p36 (ZBTB40 region; Catalog: PPIAP34/ZBTB40)",
  "variant_name": "1p36 inflammatory bowel disease locus",
  "effect_allele": "T",
  "impact": "Common variant associated with slightly higher inflammatory bowel disease odds",
  "evidence_tier": "C_replicated_low_effect_marker",
  "interpretation": "In very large European-ancestry studies of inflammatory bowel disease the T allele at this 1p36 variant is associated with slightly higher odds of inflammatory bowel disease and ulcerative colitis (odds ratio about 1.1 to 1.14), replicated in an independent UK Biobank analysis. T is the common allele (about 80%), so most people carry it; this does not diagnose or predict the disease.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs12568930 (dbSNP-derived; chr1:22375738): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 23128233, 26192919, 33608531): T is the allele associated with higher inflammatory bowel disease odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001725 (International IBD Genetics Consortium; 12,924 European ancestry cases, 21,442 European ancestry controls): reported T allele, OR 1.095 (95% CI 1.054-1.138), P 1e-17, for 'Inflammatory bowel disease'. After allele alignment, T is the allele associated with higher inflammatory bowel disease odds."
    },
    {
      "name": "Association analyses identify 38 susceptibility loci for inflammatory bowel disease and highlight shared genetic risk across populations.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26192919/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST003045 (International IBD Genetics Consortium; 6,968 European ancestry cases, 20,464 European ancestry controls): reported A allele, OR 1.136, P 4e-13, for 'Ulcerative colitis'. After allele alignment, T is the allele associated with higher inflammatory bowel disease odds."
    },
    {
      "name": "GWAS of peptic ulcer disease implicates Helicobacter pylori infection, other gastrointestinal disorders and depression.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/33608531/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST011501 (UK Biobank-derived; 7,045 European ancestry cases, 449,282 European ancestry controls): reported T allele, OR 1.14, P 3e-8, for 'Inflammatory bowel disease'. After allele alignment, T is the allele associated with higher inflammatory bowel disease odds."
    }
  ]
}
```

#### rs12720356

Independence: IIBDGC: PMID 26192919, 21102463; UK Biobank-derived: PMID 33608531. Applicability: European ancestry only (C about 6% in all gnomAD genomes, 9% in non-Finnish Europeans, absent in East Asians).

```json
{
  "rsid": "rs12720356",
  "gene": "TYK2",
  "variant_name": "TYK2 inflammatory bowel disease locus",
  "effect_allele": "C",
  "impact": "Less common variant associated with modestly higher inflammatory bowel disease odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In very large European-ancestry studies the C allele at this TYK2 variant (about 6-9%) is associated with modestly higher odds of inflammatory bowel disease and Crohn’s disease (odds ratio about 1.12 to 1.16), replicated in an independent UK Biobank analysis. The C allele is absent from East Asian reference populations. Most carriers never develop the disease; this does not diagnose or predict it.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation",
    "a prediction of response to any immune-modulating medicine"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs12720356 (dbSNP-derived; chr19:10359299): [A,C], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; C is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 26192919, 21102463, 33608531): C is the allele associated with higher inflammatory bowel disease odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/C), so strand is unambiguous",
  "sources": [
    {
      "name": "Association analyses identify 38 susceptibility loci for inflammatory bowel disease and highlight shared genetic risk across populations.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26192919/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST003043 (International IBD Genetics Consortium; 12,882 European ancestry cases, 21,770 European ancestry controls): reported C allele, OR 1.16 (95% CI 1.12-1.2), P 4e-16, for 'Inflammatory bowel disease'. After allele alignment, C is the allele associated with higher inflammatory bowel disease odds."
    },
    {
      "name": "Genome-wide meta-analysis increases to 71 the number of confirmed Crohn's disease susceptibility loci.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21102463/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000879 (International IBD Genetics Consortium; 6,333 European ancestry cases, 15,056 European ancestry controls): reported G allele, OR 1.12 (95% CI 1.06-1.19), P 1e-12, for 'Crohn's disease'. After allele alignment, C is the allele associated with higher inflammatory bowel disease odds."
    },
    {
      "name": "GWAS of peptic ulcer disease implicates Helicobacter pylori infection, other gastrointestinal disorders and depression.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/33608531/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST011501 (UK Biobank-derived; 7,045 European ancestry cases, 449,282 European ancestry controls): reported A allele, OR 0.86, P 2e-8, for 'Inflammatory bowel disease'. After allele alignment, C is the allele associated with higher inflammatory bowel disease odds."
    }
  ]
}
```

#### rs3024493

Independence: IIBDGC: PMID 20228798; UK Biobank/FinnGen-derived: PMID 34594039, 42355477. Applicability: European ancestry (A about 16% in non-Finnish Europeans, 11% across gnomAD genomes, 3% in East Asians).

```json
{
  "rsid": "rs3024493",
  "gene": "IL10",
  "variant_name": "IL10 ulcerative colitis locus",
  "effect_allele": "A",
  "impact": "Common variant associated with higher ulcerative colitis odds",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In a German case-control study and in two very large European-ancestry biobank meta-analyses, the A allele at this IL10 variant (about 16%) is associated with higher odds of ulcerative colitis (odds ratio about 1.35 in the first study). Most carriers never develop the disease; this does not diagnose or predict it. Several older IL10 candidate-gene markers already sit within 5 kb of this variant.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs3024493 (dbSNP-derived; chr1:206770623): [A,C], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 20228798, 34594039, 42355477): A is the allele associated with higher ulcerative colitis odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/C), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide association study for ulcerative colitis identifies risk loci at 7q22 and 22q13 (IL17REL).",
      "url": "https://pubmed.ncbi.nlm.nih.gov/20228798/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000623 (International IBD Genetics Consortium; 1,043 European ancestry cases, 1,703 European ancestry controls): reported T allele, OR 1.35 (95% CI 1.22-1.5), P 1e-12, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "A cross-population atlas of genetic associations for 220 human phenotypes.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/34594039/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90018933 (BBJ, UKB, FinnGen; 5,371 European ancestry cases, 412,561 European ancestry controls, 314 East Asian ancestry cases (and others)): reported A allele, 0.1847 unit increase, P 1e-11, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Multi-Omics Integrative Analysis Identifies the NK Cell-STAT3 Axis as a Shared Immunogenetic Hub Underlying the Comorbidity of Primary Sclerosing Cholangitis and Ulcerative Colitis.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/42355477/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90996212 (FinnGen, NR; 9,207 European ancestry cases, 953,183 European ancestry controls): reported A allele, 0.255784 unit increase, P 1e-31, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis odds."
    }
  ]
}
```

#### rs16940186

Independence: UK Biobank/FinnGen-derived: PMID 42355477; separate cohort (PMID 23511034): PMID 23511034. Applicability: European and Korean ancestry (C about 16% in non-Finnish Europeans, 25% in East Asians).

```json
{
  "rsid": "rs16940186",
  "gene": "16q24.1 (Catalog: LINC01082/LINC02132)",
  "variant_name": "16q24 ulcerative colitis locus",
  "effect_allele": "C",
  "impact": "Common variant associated with higher ulcerative colitis odds",
  "evidence_tier": "C_replicated_low_effect_marker",
  "interpretation": "In a very large European-ancestry meta-analysis and in an independent Korean case-control study, the C allele at this 16q24 variant (about 16% in Europeans, 25% in East Asians) is associated with higher odds of ulcerative colitis (odds ratio about 1.56 in the Korean study). The Korean arm is small (388 cases), so this is a thin replication. Most carriers never develop the disease; this does not diagnose or predict it.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs16940186 (dbSNP-derived; chr16:85976134): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; C is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 42355477, 23511034): C is the allele associated with higher ulcerative colitis odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Multi-Omics Integrative Analysis Identifies the NK Cell-STAT3 Axis as a Shared Immunogenetic Hub Underlying the Comorbidity of Primary Sclerosing Cholangitis and Ulcerative Colitis.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/42355477/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90996212 (FinnGen, NR; 9,207 European ancestry cases, 953,183 European ancestry controls): reported T allele, 0.18092 unit decrease, P 2e-15, for 'Ulcerative colitis'. After allele alignment, C is the allele associated with higher ulcerative colitis odds."
    },
    {
      "name": "Genome-wide association study of ulcerative colitis in Koreans suggests extensive overlapping of genetic susceptibility with Caucasians.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23511034/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001938 (cohort not listed in the Catalog record; 388 Korean ancestry cases, 739 Korean ancestry controls): reported G allele, OR 1.56 (95% CI 1.36-1.8), P 4e-10, for 'Ulcerative colitis'. After allele alignment, C is the allele associated with higher ulcerative colitis odds."
    }
  ]
}
```

#### rs7134599

Independence: IIBDGC: PMID 23128233, 21297633; UK Biobank/FinnGen-derived: PMID 34594039. Applicability: European ancestry (A about 38%); the multi-biobank replication pools several ancestries.

```json
{
  "rsid": "rs7134599",
  "gene": "IFNG-AS1 region (12q15)",
  "variant_name": "IFNG-AS1 region ulcerative colitis locus",
  "effect_allele": "A",
  "impact": "Common variant associated with slightly higher ulcerative colitis and inflammatory bowel disease odds",
  "evidence_tier": "C_replicated_low_effect_marker",
  "interpretation": "In very large European-ancestry studies the A allele at this 12q15 variant (near IFNG-AS1) is associated with slightly higher odds of ulcerative colitis and inflammatory bowel disease (odds ratio about 1.1 to 1.19), replicated in a multi-biobank meta-analysis (Biobank Japan, UK Biobank, FinnGen). Most carriers never develop the disease; this does not diagnose or predict it.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "a diagnosis of Crohn's disease, ulcerative colitis, or inflammatory bowel disease",
    "a prediction that you will develop inflammatory bowel disease",
    "a treatment or diet recommendation"
  ],
  "confirm_with": [
    "a gastroenterologist for persistent diarrhoea, blood in the stool, weight loss, or abdominal pain",
    "faecal calprotectin, blood tests, and endoscopy when clinically indicated"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Inflammatory bowel disease is a clinical diagnosis driven by many genes plus environment; most people who carry this allele never develop it, and the odds ratio is small.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs7134599 (dbSNP-derived; chr12:68106295): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 23128233, 21297633, 34594039): A is the allele associated with higher ulcerative colitis / inflammatory bowel disease odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Host-microbe interactions have shaped the genetic architecture of inflammatory bowel disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23128233/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001725 (International IBD Genetics Consortium; 12,924 European ancestry cases, 21,442 European ancestry controls): reported A allele, OR 1.096 (95% CI 1.064-1.128), P 9e-32, for 'Inflammatory bowel disease'. After allele alignment, A is the allele associated with higher ulcerative colitis / inflammatory bowel disease odds."
    },
    {
      "name": "Meta-analysis identifies 29 additional ulcerative colitis risk loci, increasing the number of confirmed associations to 47.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21297633/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000964 (International IBD Genetics Consortium; 6,687 European ancestry cases, 19,718 European ancestry controls): reported A allele, OR 1.19 (95% CI 1.19-1.24), P 1e-16, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis / inflammatory bowel disease odds."
    },
    {
      "name": "A cross-population atlas of genetic associations for 220 human phenotypes.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/34594039/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90018933 (BBJ, UKB, FinnGen; 5,371 European ancestry cases, 412,561 European ancestry controls, 314 East Asian ancestry cases (and others)): reported A allele, 0.113 unit increase, P 4e-8, for 'Ulcerative colitis'. After allele alignment, A is the allele associated with higher ulcerative colitis / inflammatory bowel disease odds."
    }
  ]
}
```
### 3.3 `muscle_performance_recovery.json` (+2 rows)

#### rs11559024

Independence: separate cohort (PMID 39024449): PMID 39024449; separate cohort (PMID 26838040): PMID 26838040. Applicability: European ancestry (C about 1-2%); serum creatine kinase level.

```json
{
  "rsid": "rs11559024",
  "gene": "CKM",
  "variant_name": "CKM variant (serum creatine kinase)",
  "effect_allele": "C",
  "impact": "Lower-frequency variant associated with lower serum creatine kinase",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In the Million Veteran Program and in an independent Icelandic study, the C allele at this CKM variant (about 1% frequency) is associated with lower serum creatine kinase, with a large shift in the measured level (about 0.4 to 0.6 standard deviations per allele). It reduces the usual resting creatine kinase level but does not show whether your muscles are healthy.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "a muscle disease or myopathy diagnosis",
    "a prediction of statin intolerance or muscle injury",
    "exercise performance or recovery ability"
  ],
  "confirm_with": [
    "a creatine kinase blood test interpreted in clinical context",
    "a clinician for muscle pain, weakness, or dark urine"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Creatine kinase rises with exercise, injury, medicines, and illness; this variant shifts the usual resting level but does not show whether any given result is abnormal.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs11559024 (dbSNP-derived; chr19:45317925): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; C is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 39024449, 26838040): C is the allele associated with lower serum creatine kinase, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90476413 (MVP; 82,594 European ancestry individuals): reported T allele, 0.6024 unit increase, P 5e-216, for 'total creatine kinase (mean, inv-norm transformed)'. After allele alignment, C is the allele associated with lower serum creatine kinase."
    },
    {
      "name": "Common and rare variants associating with serum levels of creatine kinase and lactate dehydrogenase.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26838040/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST010070 (cohort not listed in the Catalog record; 63,159 Icelandic ancestry individuals): reported C allele, 0.446 unit decrease, P 2e-115, for 'Creatine kinase levels'. After allele alignment, C is the allele associated with lower serum creatine kinase."
    }
  ]
}
```

#### rs61751507

Independence: separate cohort (PMID 39024449): PMID 39024449; separate cohort (PMID 26838040): PMID 26838040. Applicability: European ancestry (T about 3-5%); serum creatine kinase level.

```json
{
  "rsid": "rs61751507",
  "gene": "CPN1",
  "variant_name": "CPN1 region variant (serum creatine kinase)",
  "effect_allele": "T",
  "impact": "Lower-frequency variant associated with slightly lower serum creatine kinase",
  "evidence_tier": "C_replicated_low_effect_marker",
  "interpretation": "In the Million Veteran Program and in an independent Icelandic study, the T allele near CPN1 (about 4% frequency) is associated with slightly lower serum creatine kinase. It reduces the usual resting creatine kinase level but does not show whether your muscles are healthy.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "a muscle disease or myopathy diagnosis",
    "a prediction of statin intolerance or muscle injury",
    "exercise performance or recovery ability"
  ],
  "confirm_with": [
    "a creatine kinase blood test interpreted in clinical context",
    "a clinician for muscle pain, weakness, or dark urine"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Creatine kinase rises with exercise, injury, medicines, and illness; this variant shifts the usual resting level but does not show whether any given result is abnormal.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs61751507 (dbSNP-derived; chr10:100069757): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 39024449, 26838040): T is the allele associated with lower serum creatine kinase, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Diversity and scale: Genetic architecture of 2068 traits in the VA Million Veteran Program.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90480709 (MVP; 25,017 African American or Afro-Caribbean individuals, 10,635 Hispanic or Latin American individuals (and others)): reported C allele, 0.1052 unit increase, P 7e-22, for 'total creatine kinase (mean, inv-norm transformed)'. After allele alignment, T is the allele associated with lower serum creatine kinase."
    },
    {
      "name": "Common and rare variants associating with serum levels of creatine kinase and lactate dehydrogenase.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26838040/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST010070 (cohort not listed in the Catalog record; 63,159 Icelandic ancestry individuals): reported T allele, 0.091 unit decrease, P 5e-11, for 'Creatine kinase levels'. After allele alignment, T is the allele associated with lower serum creatine kinase."
    }
  ]
}
```
### 3.4 `bone_growth_mineral_density.json` (+3 rows)

#### rs884205

Independence: GEFOS: PMID 22504420, 19801982; UK Biobank-derived: PMID 30598549, 28869591. Applicability: European ancestry (A about 19-25%); DXA and heel-ultrasound bone density.

```json
{
  "rsid": "rs884205",
  "gene": "TNFRSF11A",
  "variant_name": "TNFRSF11A (RANK) bone mineral density locus",
  "effect_allele": "A",
  "impact": "Common variant associated with lower bone mineral density",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In bone-density consortium studies (GEFOS) and in independent UK Biobank analyses, the A allele near TNFRSF11A (RANK) is associated with lower bone mineral density at the lumbar spine and heel (about 0.03 to 0.08 standard deviations per allele). The shift is small and does not diagnose osteoporosis or predict fractures.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "an osteoporosis diagnosis",
    "a fracture risk prediction",
    "a need for bone-protective medication"
  ],
  "confirm_with": [
    "a DXA bone density scan when clinically indicated",
    "a clinician fracture-risk assessment"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Bone density depends on age, sex, hormones, nutrition, activity, medicines, and many genes; one variant shifts average bone density by a very small amount.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs884205 (dbSNP-derived; chr18:62387624): [A,C], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 22504420, 19801982, 30598549, 28869591): A is the allele associated with lower bone mineral density, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/C), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide meta-analysis identifies 56 bone mineral density loci and reveals 14 loci associated with risk of fracture.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/22504420/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001482 (GEFOS consortium; Up to 32,961 European and East Asian ancestry individuals): reported A allele, 0.05 unit decrease, P 2e-17, for 'Lumbar spine bone mineral density'. After allele alignment, A is the allele associated with lower bone mineral density."
    },
    {
      "name": "Twenty bone-mineral-density loci identified by large-scale meta-analysis of genome-wide association studies.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/19801982/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000494 (GEFOS consortium; 19,195 European ancestry individuals): reported A allele, 0.08 s.d. decrease, P 9e-9, for 'Bone mineral density (spine)'. After allele alignment, A is the allele associated with lower bone mineral density."
    },
    {
      "name": "An atlas of genetic influences on osteoporosis in humans and mice.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30598549/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006979 (UK Biobank-derived; 426,824 British ancestry individuals): reported A allele, 0.0277399 unit decrease, P 6e-38, for 'Heel bone mineral density'. After allele alignment, A is the allele associated with lower bone mineral density."
    },
    {
      "name": "Identification of 153 new loci associated with heel bone mineral density and functional involvement of GPC6 in osteoporosis.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/28869591/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006288 (UK Biobank-derived; 76,067 European ancestry women, 66,420 European ancestry men): reported A allele, 0.0331999 unit decrease, P 1e-18, for 'Heel bone mineral density'. After allele alignment, A is the allele associated with lower bone mineral density."
    }
  ]
}
```

#### rs1878526

Independence: GEFOS: PMID 22504420; UK Biobank-derived: PMID 30598549, 28869591, 42432248. Applicability: European ancestry (A about 21-24%); DXA and heel-ultrasound bone density.

```json
{
  "rsid": "rs1878526",
  "gene": "2q14 (LINC01956/THORLNC region)",
  "variant_name": "2q14 bone mineral density locus",
  "effect_allele": "A",
  "impact": "Common variant associated with higher bone mineral density",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In bone-density consortium studies (GEFOS) and in independent UK Biobank analyses, the A allele at this 2q14 variant is associated with higher bone mineral density (the G allele with lower, about 0.05 to 0.06 standard deviations per allele). The shift is small and does not diagnose osteoporosis or predict fractures.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "an osteoporosis diagnosis",
    "a fracture risk prediction",
    "a need for bone-protective medication"
  ],
  "confirm_with": [
    "a DXA bone density scan when clinically indicated",
    "a clinician fracture-risk assessment"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Bone density depends on age, sex, hormones, nutrition, activity, medicines, and many genes; one variant shifts average bone density by a very small amount.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs1878526 (dbSNP-derived; chr2:118281022): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 22504420, 30598549, 28869591, 42432248): A is the allele associated with higher bone mineral density, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide meta-analysis identifies 56 bone mineral density loci and reveals 14 loci associated with risk of fracture.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/22504420/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001482 (GEFOS consortium; Up to 32,961 European and East Asian ancestry individuals): reported A allele, 0.04 unit increase, P 1e-10, for 'Lumbar spine bone mineral density'. After allele alignment, A is the allele associated with higher bone mineral density."
    },
    {
      "name": "An atlas of genetic influences on osteoporosis in humans and mice.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30598549/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006979 (UK Biobank-derived; 426,824 British ancestry individuals): reported G allele, 0.0456913 unit decrease, P 9e-71, for 'Heel bone mineral density'. After allele alignment, A is the allele associated with higher bone mineral density."
    },
    {
      "name": "Identification of 153 new loci associated with heel bone mineral density and functional involvement of GPC6 in osteoporosis.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/28869591/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006288 (UK Biobank-derived; 76,067 European ancestry women, 66,420 European ancestry men): reported G allele, 0.0644874 unit decrease, P 6e-64, for 'Heel bone mineral density'. After allele alignment, A is the allele associated with higher bone mineral density."
    },
    {
      "name": "Multiscale analysis and functional validation of the cellular and genetic determinants of skeletal disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/42432248/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90726625 (UKB; 448,010 European ancestry individuals): reported G allele, 0.06 unit decrease, P 1e-201, for 'Estimated bone mineral density'. After allele alignment, A is the allele associated with higher bone mineral density."
    }
  ]
}
```

#### rs118115924

Independence: UK Biobank-derived: PMID 30598549, 28869591, 42432248; GEFOS: PMID 29304378. Applicability: European ancestry (T about 1.2% in non-Finnish Europeans); heel-ultrasound and total-body DXA bone density.

```json
{
  "rsid": "rs118115924",
  "gene": "DDN/WNT1 region (12q13.12)",
  "variant_name": "12q13 bone mineral density locus",
  "effect_allele": "T",
  "impact": "Low-frequency variant associated with lower bone mineral density",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In independent European-ancestry studies (UK Biobank heel ultrasound and the GEFOS life-course total-body analysis) the T allele at this 12q13 variant (about 1.2% frequency) is associated with lower bone mineral density, with a large shift per allele (about 0.2 to 0.5 standard deviations). Few people carry it; it does not diagnose osteoporosis or predict fractures.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "an osteoporosis diagnosis",
    "a fracture risk prediction",
    "a need for bone-protective medication"
  ],
  "confirm_with": [
    "a DXA bone density scan when clinically indicated",
    "a clinician fracture-risk assessment"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Bone density depends on age, sex, hormones, nutrition, activity, medicines, and many genes; one variant shifts average bone density by a very small amount.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "G",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs118115924 (dbSNP-derived; chr12:48985754): [G,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 30598549, 28869591, 29304378, 42432248): T is the allele associated with lower bone mineral density, the same direction in every cited study after aligning the reported alleles; non-palindromic site (G/T), so strand is unambiguous",
  "sources": [
    {
      "name": "An atlas of genetic influences on osteoporosis in humans and mice.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30598549/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006979 (UK Biobank-derived; 426,824 British ancestry individuals): reported G allele, 0.221785 unit increase, P 8e-144, for 'Heel bone mineral density'. After allele alignment, T is the allele associated with lower bone mineral density."
    },
    {
      "name": "Identification of 153 new loci associated with heel bone mineral density and functional involvement of GPC6 in osteoporosis.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/28869591/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006288 (UK Biobank-derived; 76,067 European ancestry women, 66,420 European ancestry men): reported G allele, 0.186451 unit increase, P 3e-36, for 'Heel bone mineral density'. After allele alignment, T is the allele associated with lower bone mineral density."
    },
    {
      "name": "Life-Course Genome-wide Association Study Meta-analysis of Total Body BMD and Assessment of Age-Specific Effects.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/29304378/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST005348 (GEFOS consortium; 56,284 European ancestry individuals, up to 1,333 African American individuals (and others)): reported T allele, 0.2822 unit decrease, P 7e-21, for 'Total body bone mineral density'. After allele alignment, T is the allele associated with lower bone mineral density."
    },
    {
      "name": "Multiscale analysis and functional validation of the cellular and genetic determinants of skeletal disease.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/42432248/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90726625 (UKB; 448,010 European ancestry individuals): reported G allele, 0.2 unit increase, P 6e-132, for 'Estimated bone mineral density'. After allele alignment, T is the allele associated with lower bone mineral density."
    }
  ]
}
```
### 3.5 `respiratory_airway.json` (+3 rows)

#### rs17280293

Independence: UK Biobank-derived: PMID 30804560, 36914875; separate cohort (PMID 41565855): PMID 41565855. Applicability: European and East Asian ancestry cohorts; lung function (FEV1/FVC), not disease.

```json
{
  "rsid": "rs17280293",
  "gene": "ADGRG6",
  "variant_name": "ADGRG6 (GPR126) lung function locus",
  "effect_allele": "G",
  "impact": "Less common variant associated with a higher FEV1/FVC ratio",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In UK Biobank-based analyses (one shared dataset) and in an independent East Asian cohort (Korea and Taiwan), the G allele at this ADGRG6 variant (about 2-3% in Europeans) is associated with a higher FEV1/FVC ratio, a measure of airflow. It is a population-level shift in spirometry, not a diagnosis.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "a COPD or asthma diagnosis",
    "a lung-function test result",
    "a verdict that smoking or vaping exposure is safe"
  ],
  "confirm_with": [
    "spirometry",
    "a clinician for breathlessness, wheeze, or persistent cough"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Lung function is shaped by height, age, sex, smoking and vaping, infections, air quality, and occupational exposure; one variant explains a very small share of the variation.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs17280293 (dbSNP-derived; chr6:142367832): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; G is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 30804560, 36914875, 41565855): G is the allele associated with higher FEV1/FVC ratio, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "New genetic signals for lung function highlight pathways and chronic obstructive pulmonary disease associations across multiple ancestries.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30804560/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST007431 (UK Biobank-derived; 321,047 European ancestry individuals): reported A allele, 0.1803 unit decrease, P 2e-131, for 'Lung function (FEV1/FVC)'. After allele alignment, G is the allele associated with higher FEV1/FVC ratio."
    },
    {
      "name": "Multi-ancestry genome-wide association analyses improve resolution of genes and pathways influencing lung function and chronic obstructive pulmonary disease risk.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/36914875/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90244094 (UK Biobank-derived; 475,645 European ancestry individuals, 8,590 African ancestry individuals (and others)): reported A allele, 19.259 z score decrease, P 1e-82, for 'Lung function (FEV1/FVC)'. After allele alignment, G is the allele associated with higher FEV1/FVC ratio."
    },
    {
      "name": "Multi-trait and multi-ancestry genetic analysis of comorbid lung diseases and traits improves genetic discovery and polygenic risk prediction.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/41565855/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90705069 (KCPS, TWB; 129,680 East Asian ancestry individuals): reported G allele, 0.0931 unit increase, P 1e-11, for 'FEV1/FVC ratio'. After allele alignment, G is the allele associated with higher FEV1/FVC ratio."
    }
  ]
}
```

#### rs1529672

Independence: UK Biobank-derived: PMID 30804560, 36914875; separate cohort (PMID 21946350): PMID 21946350. Applicability: European ancestry; lung function (FEV1/FVC), not disease.

```json
{
  "rsid": "rs1529672",
  "gene": "RARB",
  "variant_name": "RARB lung function locus",
  "effect_allele": "A",
  "impact": "Common variant associated with a higher FEV1/FVC ratio",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In UK Biobank-based analyses and in an earlier independent consortium (Soler Artigas 2011), the A allele at this RARB variant (about 17-19%) is associated with a higher FEV1/FVC ratio, a measure of airflow. It is a population-level shift in spirometry, not a diagnosis.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "a COPD or asthma diagnosis",
    "a lung-function test result",
    "a verdict that smoking or vaping exposure is safe"
  ],
  "confirm_with": [
    "spirometry",
    "a clinician for breathlessness, wheeze, or persistent cough"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Lung function is shaped by height, age, sex, smoking and vaping, infections, air quality, and occupational exposure; one variant explains a very small share of the variation.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs1529672 (dbSNP-derived; chr3:25479091): [A,C], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; A is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 30804560, 36914875, 21946350): A is the allele associated with higher FEV1/FVC ratio, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/C), so strand is unambiguous",
  "sources": [
    {
      "name": "New genetic signals for lung function highlight pathways and chronic obstructive pulmonary disease associations across multiple ancestries.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30804560/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST007431 (UK Biobank-derived; 321,047 European ancestry individuals): reported A allele, 0.0423 unit increase, P 2e-41, for 'Lung function (FEV1/FVC)'. After allele alignment, A is the allele associated with higher FEV1/FVC ratio."
    },
    {
      "name": "Multi-ancestry genome-wide association analyses improve resolution of genes and pathways influencing lung function and chronic obstructive pulmonary disease risk.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/36914875/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90244094 (UK Biobank-derived; 475,645 European ancestry individuals, 8,590 African ancestry individuals (and others)): reported A allele, 14.928 z score increase, P 2e-50, for 'Lung function (FEV1/FVC)'. After allele alignment, A is the allele associated with higher FEV1/FVC ratio."
    },
    {
      "name": "Genome-wide association and large-scale follow up identifies 16 new loci influencing lung function.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/21946350/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001248 (cohort not listed in the Catalog record; 48,201 European ancestry individuals): reported C allele, 0.048 unit decrease, P 4e-14, for 'Pulmonary function'. After allele alignment, A is the allele associated with higher FEV1/FVC ratio."
    }
  ]
}
```

#### rs2571445

Independence: separate cohort (PMID 20010834): PMID 20010834; UK Biobank-derived: PMID 28166213, 30804560, 36914875. Applicability: European ancestry (G about 61-66%); lung function (FEV1), not disease.

```json
{
  "rsid": "rs2571445",
  "gene": "TNS1",
  "variant_name": "TNS1 lung function locus",
  "effect_allele": "G",
  "impact": "Common variant associated with higher FEV1 lung function",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In an early consortium study (Repapi 2010) and in several UK Biobank-based analyses, the G allele at this TNS1 variant is associated with higher FEV1, a measure of how much air you can breathe out in one second (about 0.03 to 0.04 standard deviations per allele). It is a population-level shift in spirometry, not a diagnosis.",
  "clinical_semantics": {
    "interpretation_class": "trait_context",
    "inheritance_model": "unknown",
    "clinical_state": "not_applicable"
  },
  "do_not_claim": [
    "a COPD or asthma diagnosis",
    "a lung-function test result",
    "a verdict that smoking or vaping exposure is safe"
  ],
  "confirm_with": [
    "spirometry",
    "a clinician for breathlessness, wheeze, or persistent cough"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Lung function is shaped by height, age, sex, smoking and vaping, infections, air quality, and occupational exposure; one variant explains a very small share of the variation.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs2571445 (dbSNP-derived; chr2:217818431): [A,G], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; G is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 20010834, 28166213, 30804560, 36914875): G is the allele associated with higher FEV1, the same direction in every cited study after aligning the reported alleles; non-palindromic site (A/G), so strand is unambiguous",
  "sources": [
    {
      "name": "Genome-wide association study identifies five loci associated with lung function.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/20010834/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST000544 (cohort not listed in the Catalog record; 20,288 European ancestry individuals): reported G allele, 0.035 s.d. increase, P 1e-12, for 'Pulmonary function'. After allele alignment, G is the allele associated with higher FEV1."
    },
    {
      "name": "Genome-wide association analyses for lung function and chronic obstructive pulmonary disease identify new loci and potential druggable targets.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/28166213/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST004183 (UK Biobank-derived; 48,943 European ancestry individuals.): reported G allele, 0.043 unit increase, P 2e-10, for 'Lung function (FEV1)'. After allele alignment, G is the allele associated with higher FEV1."
    },
    {
      "name": "New genetic signals for lung function highlight pathways and chronic obstructive pulmonary disease associations across multiple ancestries.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30804560/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST007432 (UK Biobank-derived; 321,047 European ancestry individuals): reported A allele, 0.0285 unit decrease, P 7e-33, for 'FEV1'. After allele alignment, G is the allele associated with higher FEV1."
    },
    {
      "name": "Multi-ancestry genome-wide association analyses improve resolution of genes and pathways influencing lung function and chronic obstructive pulmonary disease risk.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/36914875/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST90244092 (UK Biobank-derived; 475,645 European ancestry individuals, 8,590 African ancestry individuals (and others)): reported A allele, 14.722 z score decrease, P 5e-49, for 'Lung function (FEV1)'. After allele alignment, G is the allele associated with higher FEV1."
    }
  ]
}
```
### 3.6 `allergy_atopy_mast_cell.json` (+2 rows)

#### rs1059513

Independence: separate cohort (PMID 23817571): PMID 23817571; separate cohort (PMID 22075330): PMID 22075330; UK Biobank-derived: PMID 29083406. Waage 2018 (30013184) is a cited source but not counted toward gate 1. Applicability: European ancestry (T about 90-92%).

```json
{
  "rsid": "rs1059513",
  "gene": "STAT6",
  "variant_name": "STAT6 allergic sensitization locus",
  "effect_allele": "T",
  "impact": "Common variant associated with modestly higher odds of allergic sensitization and allergic disease",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In independent European-ancestry studies (an allergic-sensitization consortium, a CHARGE IgE meta-analysis, and large allergic-disease meta-analyses) the T allele at this STAT6 variant is associated with modestly higher odds of allergic sensitization and allergic disease (odds ratio about 1.08 for disease and 1.2 to 1.3 for sensitization). T is the common allele (about 90%), so most people carry it; this does not diagnose an allergy or predict one.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "an allergy diagnosis",
    "which allergen you react to",
    "a food-allergy or anaphylaxis risk estimate"
  ],
  "confirm_with": [
    "allergy testing (skin prick or specific IgE) arranged by a clinician",
    "your own symptom and exposure history"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Allergic disease depends on early-life exposures, infections, and many genes; this variant changes odds only slightly and does not predict symptoms in an individual.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs1059513 (dbSNP-derived; chr12:57095926): [C,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 23817571, 22075330, 29083406, 30013184): T is the allele associated with higher allergic sensitization / allergic disease odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (C/T), so strand is unambiguous",
  "sources": [
    {
      "name": "Meta-analysis of genome-wide association studies identifies ten loci influencing allergic sensitization.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23817571/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST002084 (cohort not listed in the Catalog record; 5,789 European ancestry cases, 10,056 European ancestry controls): reported T allele, OR 1.3 (95% CI 1.21-1.39), P 1e-14, for 'Allergic sensitization'. After allele alignment, T is the allele associated with higher allergic sensitization / allergic disease odds."
    },
    {
      "name": "A genome-wide association study of plasma total IgE concentrations in the Framingham Heart Study.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/22075330/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001316 (cohort not listed in the Catalog record; 6,819 European ancestry individuals): reported C allele, 0.12 unit decrease, P 2e-12, for 'IgE levels'. After allele alignment, T is the allele associated with higher allergic sensitization / allergic disease odds."
    },
    {
      "name": "Shared genetic origin of asthma, hay fever and eczema elucidates allergic disease biology.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/29083406/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST005038 (UK Biobank-derived; 180,129 European ancestry cases, 180,709 European ancestry controls): reported T allele, OR 1.084 (95% CI 1.07-1.1), P 1e-22, for 'Allergic disease (asthma, hay fever or eczema)'. After allele alignment, T is the allele associated with higher allergic sensitization / allergic disease odds."
    },
    {
      "name": "Genome-wide association and HLA fine-mapping studies identify risk loci and genetic pathways underlying allergic rhinitis.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30013184/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST006408 (cohort not listed in the Catalog record; 8,040 European or unknown ancestry cases, 16,441 European or unknown ancestry controls): reported T allele, OR 1.266 (95% CI 1.18-1.37), P 1e-9, for 'Allergic sensitization'. After allele alignment, T is the allele associated with higher allergic sensitization / allergic disease odds."
    }
  ]
}
```

#### rs2155219

Independence: 23andMe: PMID 23817569; separate cohort (PMID 23817571): PMID 23817571; separate cohort (PMID 22036096): PMID 22036096. Applicability: European ancestry (T about 50-52%).

```json
{
  "rsid": "rs2155219",
  "gene": "11q13.5 (EMSY/LINC02757 region)",
  "variant_name": "11q13.5 allergic disease locus",
  "effect_allele": "T",
  "impact": "Common variant associated with modestly higher odds of allergic disease and sensitization",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "In independent European-ancestry studies (23andMe self-reported allergy, an allergic-sensitization consortium, and an IgE grass-sensitization study) the T allele at this 11q13.5 variant is associated with modestly higher odds of allergic disease and sensitization (odds ratio about 1.18 to 1.22 in the consortium studies). This does not diagnose an allergy or predict one. A marker 2.5 kb away (rs10160518) already sits in the connective_tissue pack.",
  "clinical_semantics": {
    "interpretation_class": "susceptibility_context",
    "inheritance_model": "unknown",
    "clinical_state": "unknown"
  },
  "do_not_claim": [
    "an allergy diagnosis",
    "which allergen you react to",
    "a food-allergy or anaphylaxis risk estimate"
  ],
  "confirm_with": [
    "allergy testing (skin prick or specific IgE) arranged by a clinician",
    "your own symptom and exposure history"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Allergic disease depends on early-life exposures, infections, and many genes; this variant changes odds only slightly and does not predict symptoms in an individual.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "G",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl REST variation GRCh38 forward alleles for rs2155219 (dbSNP-derived; chr11:76588150): [G,T], each at frequency >= 0.001 in gnomAD genomes or 1000 Genomes; dbSNP itself was not queried directly; T is the curated effect allele; checked against GWAS Catalog V2 associations (PMIDs 23817569, 23817571, 22036096): T is the allele associated with higher allergic disease / sensitization odds, the same direction in every cited study after aligning the reported alleles; non-palindromic site (G/T), so strand is unambiguous",
  "sources": [
    {
      "name": "A genome-wide association meta-analysis of self-reported allergy identifies shared and allergy-specific susceptibility loci.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23817569/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST002083 (cohort not listed in the Catalog record; 53,862 European ancestry individuals): reported T allele, 0.1081 unit increase, P 2e-19, for 'Self-reported allergy'. After allele alignment, T is the allele associated with higher allergic disease / sensitization odds."
    },
    {
      "name": "Meta-analysis of genome-wide association studies identifies ten loci influencing allergic sensitization.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23817571/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST002084 (cohort not listed in the Catalog record; 5,789 European ancestry cases, 10,056 European ancestry controls): reported T allele, OR 1.18 (95% CI 1.13-1.22), P 1e-18, for 'Allergic sensitization'. After allele alignment, T is the allele associated with higher allergic disease / sensitization odds."
    },
    {
      "name": "A genome-wide meta-analysis of genetic variants associated with allergic rhinitis and grass sensitization and their interaction with birth order.",
      "url": "https://pubmed.ncbi.nlm.nih.gov/22036096/",
      "accessed": "2026-12-15",
      "evidence_type": "Peer-reviewed GWAS",
      "conflict_of_interest": "Review the paper’s disclosed funding and competing interests.",
      "notes": "GWAS Catalog GCST001303 (cohort not listed in the Catalog record; 2,315 European ancestry cases, 10,032 European ancestry controls): reported T allele, OR 1.22 (95% CI 1.14-1.31), P 1e-8, for 'IgE grass sensitization'. After allele alignment, T is the allele associated with higher allergic disease / sensitization odds."
    }
  ]
}
```

### 3.7 `layperson_translations.json` entries (append to `translations`; mirror)

```json
[
  {
    "rsid": "rs2472297",
    "simpleImpact": "Common variant linked to slightly higher caffeine intake from coffee.",
    "simpleMeaning": "The T allele is linked to a higher caffeine intake from coffee on average. It does not show whether a higher or lower caffeine intake is right for you.",
    "plainTitle": "Coffee intake tendency (CYP1A1/CYP1A2)",
    "signal": "Small increase in typical coffee intake.",
    "whyItMatters": "Context for habits only; it is not a caffeine safety or tolerance test.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this with how much caffeine you actually have and how it affects your sleep."
  },
  {
    "rsid": "rs4410790",
    "simpleImpact": "Common variant linked to slightly lower caffeine intake from coffee.",
    "simpleMeaning": "The T allele is linked to a lower caffeine intake from coffee on average. It does not show whether a higher or lower caffeine intake is right for you.",
    "plainTitle": "Coffee intake tendency (AHR)",
    "signal": "Small decrease in typical coffee intake.",
    "whyItMatters": "Context for habits only; it is not a caffeine safety or tolerance test.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Compare this with how much caffeine you actually have and how it affects your sleep."
  },
  {
    "rsid": "rs34324219",
    "simpleImpact": "Common variant linked to somewhat lower blood vitamin B12.",
    "simpleMeaning": "The A allele is linked to a lower blood B12 reading on average. It does not mean you are deficient or need a supplement.",
    "plainTitle": "Vitamin B12 level tendency (TCN1)",
    "signal": "Small to moderate decrease in blood B12.",
    "whyItMatters": "May help explain a low-normal B12 result; it does not replace testing.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Check a B12 blood result with a clinician if you have symptoms or a restricted diet."
  },
  {
    "rsid": "rs3925584",
    "simpleImpact": "Common variant linked to slightly higher blood magnesium levels.",
    "simpleMeaning": "The T allele is linked to a slightly higher blood magnesium level on average. It does not show how much magnesium your body holds.",
    "plainTitle": "Blood magnesium level tendency (MPPED2/DCDC1)",
    "signal": "Small increase in the blood magnesium level.",
    "whyItMatters": "Context for a blood result only; diet and kidney function matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Interpret any magnesium result with a clinician, not from this variant."
  },
  {
    "rsid": "rs13146355",
    "simpleImpact": "Common variant linked to slightly higher blood magnesium levels.",
    "simpleMeaning": "The A allele is linked to a slightly higher blood magnesium level on average. It does not show how much magnesium your body holds.",
    "plainTitle": "Blood magnesium level tendency (SHROOM3)",
    "signal": "Small increase in the blood magnesium level.",
    "whyItMatters": "Context for a blood result only; diet and kidney function matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Interpret any magnesium result with a clinician, not from this variant."
  },
  {
    "rsid": "rs4072037",
    "simpleImpact": "Common variant linked to slightly higher blood magnesium levels.",
    "simpleMeaning": "The T allele is linked to a slightly higher blood magnesium level on average. It does not show how much magnesium your body holds.",
    "plainTitle": "Blood magnesium level tendency (MUC1)",
    "signal": "Small increase in the blood magnesium level.",
    "whyItMatters": "Context for a blood result only; diet and kidney function matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Interpret any magnesium result with a clinician, not from this variant."
  },
  {
    "rsid": "rs2229738",
    "simpleImpact": "Common variant linked to a slightly lower omega-3 ratio in blood.",
    "simpleMeaning": "The T allele is linked to a lower omega-3 ratio (share of all blood fats) on average. It does not show what you eat or what you need.",
    "plainTitle": "Blood omega-3 share tendency (CPT1A)",
    "signal": "Small decrease in the blood omega-3 ratio.",
    "whyItMatters": "Context for a lab-style measure only; diet matters much more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Look at your actual oily-fish and supplement intake rather than this variant."
  },
  {
    "rsid": "rs10761659",
    "simpleImpact": "Common variant linked to slightly higher odds of inflammatory bowel disease.",
    "simpleMeaning": "The G allele is linked to a small increase in the odds of Crohn’s disease or ulcerative colitis in population studies. Most carriers never develop either condition.",
    "plainTitle": "Inflammatory bowel disease risk locus (10q21)",
    "signal": "Small increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs2836878",
    "simpleImpact": "Common variant linked to slightly higher odds of ulcerative colitis.",
    "simpleMeaning": "The G allele is linked to a small increase in the odds of ulcerative colitis or inflammatory bowel disease in population studies. Most carriers never develop either condition.",
    "plainTitle": "Ulcerative colitis risk locus (21q22)",
    "signal": "Small increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs6017342",
    "simpleImpact": "Common variant linked to slightly higher odds of ulcerative colitis.",
    "simpleMeaning": "The C allele is linked to a small increase in the odds of ulcerative colitis in population studies. Most carriers never develop the condition.",
    "plainTitle": "Ulcerative colitis risk locus (20q13)",
    "signal": "Small increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs6426833",
    "simpleImpact": "Common variant linked to slightly higher odds of ulcerative colitis.",
    "simpleMeaning": "The A allele is linked to a modest increase in the odds of ulcerative colitis in population studies. Most carriers never develop the condition.",
    "plainTitle": "Ulcerative colitis risk locus (RNF186)",
    "signal": "Modest increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs3764147",
    "simpleImpact": "Common variant linked to slightly higher odds of Crohn’s disease.",
    "simpleMeaning": "The G allele is linked to a small increase in the odds of Crohn’s disease in population studies. Most carriers never develop the condition.",
    "plainTitle": "Crohn’s disease risk locus (LACC1)",
    "signal": "Small increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs2816958",
    "simpleImpact": "Common variant linked to slightly higher odds of ulcerative colitis.",
    "simpleMeaning": "The G allele is linked to a modest increase in the odds of ulcerative colitis in population studies. Most carriers (about 85%) never develop the condition.",
    "plainTitle": "Ulcerative colitis risk locus (NR5A2)",
    "signal": "Modest increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs7609897",
    "simpleImpact": "Common variant linked to slightly higher odds of diverticular disease.",
    "simpleMeaning": "The G allele, carried by most people, is linked to a small increase in the odds of diverticular disease in population studies.",
    "plainTitle": "Diverticular disease risk locus (COLQ)",
    "signal": "Small increase in disease odds.",
    "whyItMatters": "Context only; age, fibre intake, and weight matter more.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent abdominal pain or fever regardless of this result."
  },
  {
    "rsid": "rs11559024",
    "simpleImpact": "Uncommon variant linked to a lower resting creatine kinase level.",
    "simpleMeaning": "The C allele is linked to a lower creatine kinase level on average. It does not show muscle health or injury risk.",
    "plainTitle": "Creatine kinase level tendency (CKM)",
    "signal": "Noticeable decrease in the usual CK level.",
    "whyItMatters": "May help explain a low CK result; it says nothing about muscle disease.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Interpret any CK result with a clinician, in the context of exercise and medicines."
  },
  {
    "rsid": "rs61751507",
    "simpleImpact": "Uncommon variant linked to a slightly lower resting creatine kinase level.",
    "simpleMeaning": "The T allele is linked to a slightly lower creatine kinase level on average. It does not show muscle health or injury risk.",
    "plainTitle": "Creatine kinase level tendency (CPN1)",
    "signal": "Small decrease in the usual CK level.",
    "whyItMatters": "May help explain a low CK result; it says nothing about muscle disease.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Interpret any CK result with a clinician, in the context of exercise and medicines."
  },
  {
    "rsid": "rs884205",
    "simpleImpact": "Common variant linked to slightly lower bone mineral density.",
    "simpleMeaning": "The A allele is linked to a slightly lower bone density on average. It does not show osteoporosis or fracture risk.",
    "plainTitle": "Bone density tendency (TNFRSF11A)",
    "signal": "Small decrease in bone density.",
    "whyItMatters": "Context only; age, hormones, nutrition, and activity matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Ask a clinician about a bone density scan if you have bone-health risk factors."
  },
  {
    "rsid": "rs1878526",
    "simpleImpact": "Common variant linked to slightly higher bone mineral density.",
    "simpleMeaning": "The A allele is linked to a slightly higher bone density on average. It does not show that your bones are strong.",
    "plainTitle": "Bone density tendency (2q14)",
    "signal": "Small increase in bone density.",
    "whyItMatters": "Context only; age, hormones, nutrition, and activity matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Ask a clinician about a bone density scan if you have bone-health risk factors."
  },
  {
    "rsid": "rs17280293",
    "simpleImpact": "Uncommon variant linked to a slightly higher FEV1/FVC lung-function ratio.",
    "simpleMeaning": "The G allele is linked to a slightly higher airflow ratio on spirometry on average. It does not diagnose or rule out any lung condition.",
    "plainTitle": "Lung function tendency (ADGRG6)",
    "signal": "Small increase in a lung-function measure.",
    "whyItMatters": "Context only; smoking, height, and age matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Use spirometry, not this variant, to assess lung function."
  },
  {
    "rsid": "rs1529672",
    "simpleImpact": "Common variant linked to a slightly higher FEV1/FVC lung-function ratio.",
    "simpleMeaning": "The A allele is linked to a slightly higher airflow ratio on spirometry on average. It does not diagnose or rule out any lung condition.",
    "plainTitle": "Lung function tendency (RARB)",
    "signal": "Small increase in a lung-function measure.",
    "whyItMatters": "Context only; smoking, height, and age matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Use spirometry, not this variant, to assess lung function."
  },
  {
    "rsid": "rs2571445",
    "simpleImpact": "Common variant linked to slightly higher FEV1 lung function.",
    "simpleMeaning": "The G allele is linked to higher FEV1 lung function on spirometry on average. It does not diagnose or rule out any lung condition.",
    "plainTitle": "Lung function tendency (TNS1)",
    "signal": "Small increase in a lung-function measure.",
    "whyItMatters": "Context only; smoking, height, and age matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Use spirometry, not this variant, to assess lung function."
  },
  {
    "rsid": "rs1059513",
    "simpleImpact": "Common variant linked to slightly higher odds of allergic sensitization.",
    "simpleMeaning": "The T allele, carried by most people, is linked to a small increase in the odds of allergic sensitization in population studies. It does not show whether you have an allergy.",
    "plainTitle": "Allergic sensitization locus (STAT6)",
    "signal": "Small increase in allergy odds.",
    "whyItMatters": "Context only; exposures and many other genes matter more.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Use allergy testing arranged by a clinician, not this variant, to investigate symptoms."
  },
  {
    "rsid": "rs2155219",
    "simpleImpact": "Common variant linked to slightly higher odds of allergic disease.",
    "simpleMeaning": "The T allele is linked to a modest increase in the odds of allergic disease and sensitization in population studies. It does not show whether you have an allergy.",
    "plainTitle": "Allergic disease locus (11q13.5)",
    "signal": "Modest increase in allergy odds.",
    "whyItMatters": "Context only; exposures and many other genes matter more.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "Use allergy testing arranged by a clinician, not this variant, to investigate symptoms."
  },
  {
    "rsid": "rs12568930",
    "simpleImpact": "Common variant linked to slightly higher odds of inflammatory bowel disease.",
    "simpleMeaning": "The T allele, carried by most people, is linked to a small increase in the odds of inflammatory bowel disease in population studies. Most carriers never develop it.",
    "plainTitle": "Inflammatory bowel disease risk locus (1p36)",
    "signal": "Small increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs12720356",
    "simpleImpact": "Uncommon variant linked to slightly higher odds of inflammatory bowel disease.",
    "simpleMeaning": "The C allele is linked to a modest increase in the odds of inflammatory bowel disease in European-ancestry studies. Most carriers never develop it.",
    "plainTitle": "Inflammatory bowel disease risk locus (TYK2)",
    "signal": "Modest increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs3024493",
    "simpleImpact": "Common variant linked to higher odds of ulcerative colitis.",
    "simpleMeaning": "The A allele is linked to a higher chance of ulcerative colitis in population studies. Most carriers never develop the condition.",
    "plainTitle": "Ulcerative colitis risk locus (IL10)",
    "signal": "Increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs16940186",
    "simpleImpact": "Common variant linked to higher odds of ulcerative colitis.",
    "simpleMeaning": "The C allele is linked to a higher chance of ulcerative colitis in European and Korean studies. Most carriers never develop the condition.",
    "plainTitle": "Ulcerative colitis risk locus (16q24)",
    "signal": "Increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs7134599",
    "simpleImpact": "Common variant linked to slightly higher odds of ulcerative colitis.",
    "simpleMeaning": "The A allele is linked to a small increase in the odds of ulcerative colitis and inflammatory bowel disease in population studies. Most carriers never develop either condition.",
    "plainTitle": "Ulcerative colitis risk locus (12q15)",
    "signal": "Small increase in disease odds.",
    "whyItMatters": "Context only; it cannot diagnose or predict bowel disease.",
    "direction": "risk",
    "evidenceLabel": "Research context",
    "reviewAction": "See a clinician for persistent bowel symptoms regardless of this result."
  },
  {
    "rsid": "rs118115924",
    "simpleImpact": "Uncommon variant linked to lower bone mineral density.",
    "simpleMeaning": "The T allele, carried by about 1 in 40 people, is linked to a lower bone density on average. It does not show osteoporosis or fracture risk.",
    "plainTitle": "Bone density tendency (12q13, DDN/WNT1 region)",
    "signal": "Noticeable decrease in bone density.",
    "whyItMatters": "Context only; age, hormones, nutrition, and activity matter more.",
    "direction": "trait",
    "evidenceLabel": "Research context",
    "reviewAction": "Ask a clinician about a bone density scan if you have bone-health risk factors."
  }
]
```

### 3.8 `discovery_catalog.json` rows (append to `markers`; mirror)

```json
[
  {
    "rsid": "rs2472297",
    "gene": "CYP1A1/CYP1A2",
    "category": "nutrients",
    "name": "CYP1A1-CYP1A2 intergenic variant (habitual coffee intake)",
    "risk_allele": "T",
    "impact": "Common variant associated with drinking slightly more coffee, a behavioural trait",
    "description": "In large European-ancestry studies the T allele at this CYP1A1-CYP1A2 variant is associated with drinking slightly more coffee (about 0.1 to 0.3 cups per day per allele in the Coffee and Caffeine Genetics Consortium and UK Biobank analyses) and with a higher caffeine-metabolism ratio (plasma paraxanthine to caffeine) in a metabolite study, in keeping with faster caffeine clearance. The effect is small and does not show how caffeine affects you or how much is right for you."
  },
  {
    "rsid": "rs4410790",
    "gene": "AHR",
    "category": "nutrients",
    "name": "AHR region variant (habitual coffee intake)",
    "risk_allele": "T",
    "impact": "Common variant associated with drinking slightly less coffee, a behavioural trait",
    "description": "In large European-ancestry studies the T allele near AHR is associated with lower habitual coffee and caffeine intake (about 0.06 to 0.1 cups per day per allele). The effect is small and does not show how caffeine affects you or how much is right for you."
  },
  {
    "rsid": "rs34324219",
    "gene": "TCN1",
    "category": "nutrients",
    "name": "TCN1 region variant (circulating vitamin B12)",
    "risk_allele": "A",
    "impact": "Common variant associated with lower circulating vitamin B12",
    "description": "In three independent cohorts (UK South Asians in Genes & Health, an Indian cohort, and a stroke cohort of mostly European ancestry) the A allele near TCN1, which encodes the B12-binding protein haptocorrin, is associated with lower circulating vitamin B12. The effect is moderate in size for a blood level, but this variant does not show deficiency, absorption problems, or any need for supplements."
  },
  {
    "rsid": "rs3925584",
    "gene": "MPPED2/DCDC1",
    "category": "nutrients",
    "name": "MPPED2-DCDC1 region variant (serum magnesium)",
    "risk_allele": "T",
    "impact": "Common variant associated with higher serum magnesium levels",
    "description": "In two independent European-ancestry studies (a CHARGE-consortium meta-analysis and the Million Veteran Program) the T allele at this locus is associated with higher serum magnesium levels. The shift is small and does not show whether your magnesium intake or body stores are adequate."
  },
  {
    "rsid": "rs13146355",
    "gene": "SHROOM3",
    "category": "nutrients",
    "name": "SHROOM3 region variant (serum magnesium)",
    "risk_allele": "A",
    "impact": "Common variant associated with higher serum magnesium levels",
    "description": "In two independent European-ancestry studies (a CHARGE-consortium meta-analysis and the Million Veteran Program) the A allele at this SHROOM3 variant is associated with higher serum magnesium levels (the G allele with lower). The shift is small and does not show whether your magnesium intake or body stores are adequate."
  },
  {
    "rsid": "rs4072037",
    "gene": "MUC1",
    "category": "nutrients",
    "name": "MUC1 region variant (serum magnesium)",
    "risk_allele": "T",
    "impact": "Common variant associated with higher serum magnesium levels",
    "description": "In a CHARGE-consortium meta-analysis of European-ancestry adults and in an independent African American cohort, the T allele at this MUC1 variant is associated with higher serum magnesium levels (the C allele with lower). The shift is small and does not show whether your magnesium intake or body stores are adequate."
  },
  {
    "rsid": "rs2229738",
    "gene": "CPT1A",
    "category": "nutrients",
    "name": "CPT1A region variant (omega-3 share of blood fatty acids)",
    "risk_allele": "T",
    "impact": "Common variant associated with a lower omega-3 ratio (omega-3 as a share of all circulating fatty acids)",
    "description": "In a 33-cohort NMR metabolomics meta-analysis that excluded UK Biobank and in several UK Biobank NMR analyses (which share one dataset), the T allele near CPT1A is associated with a lower omega-3 ratio (the omega-3 fatty-acid share of total blood fatty acids). This is a blood measurement, not what you eat, and it does not show whether more fish or supplements would help you."
  },
  {
    "rsid": "rs10761659",
    "gene": "10q21 (LINC02929/ALDH7A1P4 region)",
    "category": "digestive_gut_microbiome",
    "name": "10q21 inflammatory bowel disease locus",
    "risk_allele": "G",
    "impact": "Common variant associated with modestly higher inflammatory bowel disease odds",
    "description": "In very large European-ancestry studies of inflammatory bowel disease the G allele at this 10q21 variant is associated with modestly higher odds of Crohn’s disease and inflammatory bowel disease overall (odds ratio about 1.17 to 1.23), replicated in an independent UK Biobank analysis. Most people with the allele never develop the disease; this does not diagnose or predict it."
  },
  {
    "rsid": "rs2836878",
    "gene": "21q22 (LINC02940/RPL23AP12 region)",
    "category": "digestive_gut_microbiome",
    "name": "21q22 inflammatory bowel disease locus",
    "risk_allele": "G",
    "impact": "Common variant associated with modestly higher ulcerative colitis and inflammatory bowel disease odds",
    "description": "In very large European-ancestry studies the G allele at this 21q22 variant is associated with modestly higher odds of ulcerative colitis and inflammatory bowel disease (odds ratio about 1.18 to 1.25), replicated in two independent UK Biobank analyses. Most people with the allele never develop the disease; this does not diagnose or predict it."
  },
  {
    "rsid": "rs6017342",
    "gene": "HNF4A region (Catalog: LINC01620)",
    "category": "digestive_gut_microbiome",
    "name": "20q13 (HNF4A region) ulcerative colitis locus",
    "risk_allele": "C",
    "impact": "Common variant associated with modestly higher ulcerative colitis odds",
    "description": "In European-ancestry studies of ulcerative colitis the C allele at this 20q13 variant is associated with modestly higher odds (odds ratio about 1.2 to 1.23), replicated in independent UK Biobank analyses (where the A allele is the protective one). Most people with the allele never develop the disease; this does not diagnose or predict it."
  },
  {
    "rsid": "rs6426833",
    "gene": "RNF186/OTUD3",
    "category": "digestive_gut_microbiome",
    "name": "RNF186-OTUD3 ulcerative colitis locus",
    "risk_allele": "A",
    "impact": "Common variant associated with modestly higher ulcerative colitis odds",
    "description": "In European-ancestry studies the A allele at this RNF186-OTUD3 variant is associated with higher odds of ulcerative colitis (odds ratio about 1.27 to 1.30), replicated in a UK Biobank analysis and in a Million Veteran Program African American analysis (where G is the lower-risk allele). Most people with the allele never develop the disease."
  },
  {
    "rsid": "rs3764147",
    "gene": "LACC1",
    "category": "digestive_gut_microbiome",
    "name": "LACC1 (C13orf31) Crohn’s disease locus",
    "risk_allele": "G",
    "impact": "Common variant associated with modestly higher Crohn’s disease odds",
    "description": "In European-ancestry studies and an independent Korean cohort, the G allele at this LACC1 variant is associated with modestly higher odds of Crohn’s disease (odds ratio about 1.15 to 1.25). Most people with the allele never develop the disease; this does not diagnose or predict it. The hormone-immune expansion dossier proposes the same marker for immune_autoimmune_general; keep it in one pack only."
  },
  {
    "rsid": "rs2816958",
    "gene": "NR5A2",
    "category": "digestive_gut_microbiome",
    "name": "NR5A2 ulcerative colitis locus",
    "risk_allele": "G",
    "impact": "Common variant associated with modestly higher ulcerative colitis odds",
    "description": "In European-ancestry studies the G allele at this NR5A2 variant is associated with higher odds of ulcerative colitis (odds ratio about 1.2 to 1.23), replicated in an independent UK Biobank analysis (where A is the lower-risk allele). Most people with the allele never develop the disease; this does not diagnose or predict it."
  },
  {
    "rsid": "rs7609897",
    "gene": "COLQ",
    "category": "digestive_gut_microbiome",
    "name": "COLQ region diverticular disease locus",
    "risk_allele": "G",
    "impact": "Common variant associated with modestly higher diverticular disease odds",
    "description": "In two independent European-ancestry biobank studies (UK Biobank and deCODE Iceland) the G allele near COLQ is associated with modestly higher odds of diverticular disease (odds ratio about 1.15 in the Icelandic study). G is the common allele (about 78%), so most people carry it; this does not diagnose or predict diverticular disease."
  },
  {
    "rsid": "rs11559024",
    "gene": "CKM",
    "category": "muscle_performance_recovery",
    "name": "CKM variant (serum creatine kinase)",
    "risk_allele": "C",
    "impact": "Lower-frequency variant associated with lower serum creatine kinase",
    "description": "In the Million Veteran Program and in an independent Icelandic study, the C allele at this CKM variant (about 1% frequency) is associated with lower serum creatine kinase, with a large shift in the measured level (about 0.4 to 0.6 standard deviations per allele). It reduces the usual resting creatine kinase level but does not show whether your muscles are healthy."
  },
  {
    "rsid": "rs61751507",
    "gene": "CPN1",
    "category": "muscle_performance_recovery",
    "name": "CPN1 region variant (serum creatine kinase)",
    "risk_allele": "T",
    "impact": "Lower-frequency variant associated with slightly lower serum creatine kinase",
    "description": "In the Million Veteran Program and in an independent Icelandic study, the T allele near CPN1 (about 4% frequency) is associated with slightly lower serum creatine kinase. It reduces the usual resting creatine kinase level but does not show whether your muscles are healthy."
  },
  {
    "rsid": "rs884205",
    "gene": "TNFRSF11A",
    "category": "bone_growth_mineral_density",
    "name": "TNFRSF11A (RANK) bone mineral density locus",
    "risk_allele": "A",
    "impact": "Common variant associated with lower bone mineral density",
    "description": "In bone-density consortium studies (GEFOS) and in independent UK Biobank analyses, the A allele near TNFRSF11A (RANK) is associated with lower bone mineral density at the lumbar spine and heel (about 0.03 to 0.08 standard deviations per allele). The shift is small and does not diagnose osteoporosis or predict fractures."
  },
  {
    "rsid": "rs1878526",
    "gene": "2q14 (LINC01956/THORLNC region)",
    "category": "bone_growth_mineral_density",
    "name": "2q14 bone mineral density locus",
    "risk_allele": "A",
    "impact": "Common variant associated with higher bone mineral density",
    "description": "In bone-density consortium studies (GEFOS) and in independent UK Biobank analyses, the A allele at this 2q14 variant is associated with higher bone mineral density (the G allele with lower, about 0.05 to 0.06 standard deviations per allele). The shift is small and does not diagnose osteoporosis or predict fractures."
  },
  {
    "rsid": "rs17280293",
    "gene": "ADGRG6",
    "category": "respiratory_airway",
    "name": "ADGRG6 (GPR126) lung function locus",
    "risk_allele": "G",
    "impact": "Less common variant associated with a higher FEV1/FVC ratio",
    "description": "In UK Biobank-based analyses (one shared dataset) and in an independent East Asian cohort (Korea and Taiwan), the G allele at this ADGRG6 variant (about 2-3% in Europeans) is associated with a higher FEV1/FVC ratio, a measure of airflow. It is a population-level shift in spirometry, not a diagnosis."
  },
  {
    "rsid": "rs1529672",
    "gene": "RARB",
    "category": "respiratory_airway",
    "name": "RARB lung function locus",
    "risk_allele": "A",
    "impact": "Common variant associated with a higher FEV1/FVC ratio",
    "description": "In UK Biobank-based analyses and in an earlier independent consortium (Soler Artigas 2011), the A allele at this RARB variant (about 17-19%) is associated with a higher FEV1/FVC ratio, a measure of airflow. It is a population-level shift in spirometry, not a diagnosis."
  },
  {
    "rsid": "rs2571445",
    "gene": "TNS1",
    "category": "respiratory_airway",
    "name": "TNS1 lung function locus",
    "risk_allele": "G",
    "impact": "Common variant associated with higher FEV1 lung function",
    "description": "In an early consortium study (Repapi 2010) and in several UK Biobank-based analyses, the G allele at this TNS1 variant is associated with higher FEV1, a measure of how much air you can breathe out in one second (about 0.03 to 0.04 standard deviations per allele). It is a population-level shift in spirometry, not a diagnosis."
  },
  {
    "rsid": "rs1059513",
    "gene": "STAT6",
    "category": "allergy_atopy_mast_cell",
    "name": "STAT6 allergic sensitization locus",
    "risk_allele": "T",
    "impact": "Common variant associated with modestly higher odds of allergic sensitization and allergic disease",
    "description": "In independent European-ancestry studies (an allergic-sensitization consortium, a CHARGE IgE meta-analysis, and large allergic-disease meta-analyses) the T allele at this STAT6 variant is associated with modestly higher odds of allergic sensitization and allergic disease (odds ratio about 1.08 for disease and 1.2 to 1.3 for sensitization). T is the common allele (about 90%), so most people carry it; this does not diagnose an allergy or predict one."
  },
  {
    "rsid": "rs2155219",
    "gene": "11q13.5 (EMSY/LINC02757 region)",
    "category": "allergy_atopy_mast_cell",
    "name": "11q13.5 allergic disease locus",
    "risk_allele": "T",
    "impact": "Common variant associated with modestly higher odds of allergic disease and sensitization",
    "description": "In independent European-ancestry studies (23andMe self-reported allergy, an allergic-sensitization consortium, and an IgE grass-sensitization study) the T allele at this 11q13.5 variant is associated with modestly higher odds of allergic disease and sensitization (odds ratio about 1.18 to 1.22 in the consortium studies). This does not diagnose an allergy or predict one. A marker 2.5 kb away (rs10160518) already sits in the connective_tissue pack."
  },
  {
    "rsid": "rs12568930",
    "gene": "1p36 (ZBTB40 region; Catalog: PPIAP34/ZBTB40)",
    "category": "digestive_gut_microbiome",
    "name": "1p36 inflammatory bowel disease locus",
    "risk_allele": "T",
    "impact": "Common variant associated with slightly higher inflammatory bowel disease odds",
    "description": "In very large European-ancestry studies of inflammatory bowel disease the T allele at this 1p36 variant is associated with slightly higher odds of inflammatory bowel disease and ulcerative colitis (odds ratio about 1.1 to 1.14), replicated in an independent UK Biobank analysis. T is the common allele (about 80%), so most people carry it; this does not diagnose or predict the disease."
  },
  {
    "rsid": "rs12720356",
    "gene": "TYK2",
    "category": "digestive_gut_microbiome",
    "name": "TYK2 inflammatory bowel disease locus",
    "risk_allele": "C",
    "impact": "Less common variant associated with modestly higher inflammatory bowel disease odds",
    "description": "In very large European-ancestry studies the C allele at this TYK2 variant (about 6-9%) is associated with modestly higher odds of inflammatory bowel disease and Crohn’s disease (odds ratio about 1.12 to 1.16), replicated in an independent UK Biobank analysis. The C allele is absent from East Asian reference populations. Most carriers never develop the disease; this does not diagnose or predict it."
  },
  {
    "rsid": "rs3024493",
    "gene": "IL10",
    "category": "digestive_gut_microbiome",
    "name": "IL10 ulcerative colitis locus",
    "risk_allele": "A",
    "impact": "Common variant associated with higher ulcerative colitis odds",
    "description": "In a German case-control study and in two very large European-ancestry biobank meta-analyses, the A allele at this IL10 variant (about 16%) is associated with higher odds of ulcerative colitis (odds ratio about 1.35 in the first study). Most carriers never develop the disease; this does not diagnose or predict it. Several older IL10 candidate-gene markers already sit within 5 kb of this variant."
  },
  {
    "rsid": "rs16940186",
    "gene": "16q24.1 (Catalog: LINC01082/LINC02132)",
    "category": "digestive_gut_microbiome",
    "name": "16q24 ulcerative colitis locus",
    "risk_allele": "C",
    "impact": "Common variant associated with higher ulcerative colitis odds",
    "description": "In a very large European-ancestry meta-analysis and in an independent Korean case-control study, the C allele at this 16q24 variant (about 16% in Europeans, 25% in East Asians) is associated with higher odds of ulcerative colitis (odds ratio about 1.56 in the Korean study). The Korean arm is small (388 cases), so this is a thin replication. Most carriers never develop the disease; this does not diagnose or predict it."
  },
  {
    "rsid": "rs7134599",
    "gene": "IFNG-AS1 region (12q15)",
    "category": "digestive_gut_microbiome",
    "name": "IFNG-AS1 region ulcerative colitis locus",
    "risk_allele": "A",
    "impact": "Common variant associated with slightly higher ulcerative colitis and inflammatory bowel disease odds",
    "description": "In very large European-ancestry studies the A allele at this 12q15 variant (near IFNG-AS1) is associated with slightly higher odds of ulcerative colitis and inflammatory bowel disease (odds ratio about 1.1 to 1.19), replicated in a multi-biobank meta-analysis (Biobank Japan, UK Biobank, FinnGen). Most carriers never develop the disease; this does not diagnose or predict it."
  },
  {
    "rsid": "rs118115924",
    "gene": "DDN/WNT1 region (12q13.12)",
    "category": "bone_growth_mineral_density",
    "name": "12q13 bone mineral density locus",
    "risk_allele": "T",
    "impact": "Low-frequency variant associated with lower bone mineral density",
    "description": "In independent European-ancestry studies (UK Biobank heel ultrasound and the GEFOS life-course total-body analysis) the T allele at this 12q13 variant (about 1.2% frequency) is associated with lower bone mineral density, with a large shift per allele (about 0.2 to 0.5 standard deviations). Few people carry it; it does not diagnose osteoporosis or predict fractures."
  }
]
```

### 3.9 `runtime_validation_summary.json` changes

Values are relative to the files at the time of writing (2026-12-15); other expansion agents are adding rows concurrently, so the integrator must recompute the final numbers from the merged files (`pack_counts` equals the marker count of each pack file; `discovery_records` equals the number of rows in `discovery_catalog.json`).

| Field | Now | Delta from this dossier | If only this dossier is applied |
| --- | --- | --- | --- |
| pack_counts.nutrients | 66 | +7 | 73 |
| pack_counts.digestive_gut_microbiome | 47 | +12 | 59 |
| pack_counts.muscle_performance_recovery | 48 | +2 | 50 |
| pack_counts.bone_growth_mineral_density | 31 | +3 | 34 |
| pack_counts.respiratory_airway | 30 | +3 | 33 |
| pack_counts.allergy_atopy_mast_cell | 43 | +2 | 45 |
| pack_counts.dental_oral_health | 25 | +0 | 25 |
| discovery_records | 947 | +29 | 976 |

Total marker count reported by the validator rises by 29 in the source copy (and the mirror holds the same rows).

## 4. (c) Draft registry rows (not applied)

Placeholder IDs `S-X-n`, `R-X-n`, `C-X-n`, `H-X-n`; existing sources are reused by their real IDs (`S-GWASCAT-V2`, `S-ENSEMBL`, `S-EUROPEPMC`, `S-ILLUMINA-GSA-V3`). The integrator assigns real IDs, copies the stored responses from `research/artifacts/exp-nutrition-2026-12-15/<sha256>.bin` (git-ignored; each row's `sha256` names the file) into `research/artifacts/<sha256>.bin` as the existing rows do, and runs `python3 scripts/research_evidence.py check`. Claims are all `local`: each states what the retrieved bytes say. Retrievals for the manifests reuse the existing rows R143, R147, R148 and R149 (GSA v3.0, OmniExpress-24 v1.3, GSA v1.0, GSA v2.0 manifest zips retrieved 2026-12-14); no new manifest was downloaded. The other retrievals listed in `retrieval_log.jsonl` (about 1029 requests including trait-set pages and `efo-traits` lookups) are not all entered here, only those a claim cites.

### 4.1 sources.jsonl

```jsonl
{"id": "S-X-NCBI-EUTILS-PUBMED", "kind": "database", "title": "NCBI E-utilities esummary, PubMed records", "url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed", "doi": null, "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": "unknown", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher or vendor terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}}
{"id": "S-X-NCBI-EUTILS-PMC", "kind": "database", "title": "NCBI E-utilities efetch, PMC full-text records", "url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc", "doi": null, "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": "unknown", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher or vendor terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}}
{"id": "S-X-FERREIRA2017", "kind": "paper", "title": "Shared genetic origin of asthma, hay fever and eczema elucidates allergic disease biology.", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5989923/", "doi": "10.1038/ng.3985", "pmid": "29083406", "pmcid": "PMC5989923", "terms": {"readable": true, "redistributable": "unknown", "note": "PMC record; licence not checked", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}}
{"id": "S-X-KARJALAINEN2024", "kind": "paper", "title": "Genome-wide characterization of circulating metabolic biomarkers.", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC10990933/", "doi": "10.1038/s41586-024-07148-y", "pmid": "38448586", "pmcid": "PMC10990933", "terms": {"readable": true, "redistributable": "unknown", "note": "PMC record; licence not checked", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}}
```

### 4.2 retrievals.jsonl

```jsonl
{"id": "R-X-1", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2472297&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "5f57b92c4e14034db81f07427c957ea972f5db32b2a9d7c09f32cfbcef591ad1", "bytes": 89535, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/5f57b92c4e14034db81f07427c957ea972f5db32b2a9d7c09f32cfbcef591ad1.bin", "note": "GWAS Catalog V2 associations for rs2472297, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-2", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002650", "http_status": 200, "sha256": "f9432797f526ed2b94e40250edf9b8946e8ad4523e987a73add43515ada59859", "bytes": 1321, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/f9432797f526ed2b94e40250edf9b8946e8ad4523e987a73add43515ada59859.bin", "note": "Study record GCST002650 (PMID 25288136): cohort, initial sample size, ancestry."}
{"id": "R-X-3", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000992", "http_status": 200, "sha256": "0ce51a1a3fa83c16374c19b56ea4c1a65640b0142224997f0c07df4ae90e2911", "bytes": 1114, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0ce51a1a3fa83c16374c19b56ea4c1a65640b0142224997f0c07df4ae90e2911.bin", "note": "Study record GCST000992 (PMID 21357676): cohort, initial sample size, ancestry."}
{"id": "R-X-4", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST011126", "http_status": 200, "sha256": "0079b64feafd7f03e60a80bb3e154455901a679fff0c414cd883a4aefe363103", "bytes": 1025, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0079b64feafd7f03e60a80bb3e154455901a679fff0c414cd883a4aefe363103.bin", "note": "Study record GCST011126 (PMID 33287642): cohort, initial sample size, ancestry."}
{"id": "R-X-5", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003851", "http_status": 200, "sha256": "12958d4f8eb668a8fdf49974310ae21a1fb452b489d4f036c65e9bc396fbcafb", "bytes": 1106, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/12958d4f8eb668a8fdf49974310ae21a1fb452b489d4f036c65e9bc396fbcafb.bin", "note": "Study record GCST003851 (PMID 27702941): cohort, initial sample size, ancestry."}
{"id": "R-X-6", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "75911f150a1748f76bc9cf918c47fef34d84eebe8f609cbb26ed7531dca07e7c", "bytes": 1188999, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/75911f150a1748f76bc9cf918c47fef34d84eebe8f609cbb26ed7531dca07e7c.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs2472297 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-7", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "e3b6d9017c45b5d6a166e9ad8cb9995980d0e6630c68734399cba9a8ddf1f8e8", "bytes": 62419, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/e3b6d9017c45b5d6a166e9ad8cb9995980d0e6630c68734399cba9a8ddf1f8e8.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs2472297 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-8", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4410790&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "834e245af5c2fc9296ea083bdeff3cd96d5e3036d4439a96d9bc1f05e4d41275", "bytes": 70116, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/834e245af5c2fc9296ea083bdeff3cd96d5e3036d4439a96d9bc1f05e4d41275.bin", "note": "GWAS Catalog V2 associations for rs4410790, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-9", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001032", "http_status": 200, "sha256": "5dc19c456b03696119aae5d747a0ff6bdf0b553e850c030346f0bb4081eda5c4", "bytes": 961, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/5dc19c456b03696119aae5d747a0ff6bdf0b553e850c030346f0bb4081eda5c4.bin", "note": "Study record GCST001032 (PMID 21490707): cohort, initial sample size, ancestry."}
{"id": "R-X-10", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90132984", "http_status": 200, "sha256": "ddfe6534e6d77ed13fe89fc371ff870db3a08070ae1f4a4917b80e4e70ebbbbd", "bytes": 972, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/ddfe6534e6d77ed13fe89fc371ff870db3a08070ae1f4a4917b80e4e70ebbbbd.bin", "note": "Study record GCST90132984 (PMID 32193382): cohort, initial sample size, ancestry."}
{"id": "R-X-11", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs34324219&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "898bfa48d4355529247ddd23e874dd1899e2df3a8f5c21e058af12391cbeb9dd", "bytes": 14109, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/898bfa48d4355529247ddd23e874dd1899e2df3a8f5c21e058af12391cbeb9dd.bin", "note": "GWAS Catalog V2 associations for rs34324219, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-12", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90448636", "http_status": 200, "sha256": "3b797b7d5871559431ab6ce43b3e06fed94f12bd49e81e433fae22d0c52744dd", "bytes": 1054, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/3b797b7d5871559431ab6ce43b3e06fed94f12bd49e81e433fae22d0c52744dd.bin", "note": "Study record GCST90448636 (PMID 39414775): cohort, initial sample size, ancestry."}
{"id": "R-X-13", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002559", "http_status": 200, "sha256": "a214af33a007ecbd90cc9661185271d51ba42837fa4b4e4d16ed1a2fa1d00d66", "bytes": 1107, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/a214af33a007ecbd90cc9661185271d51ba42837fa4b4e4d16ed1a2fa1d00d66.bin", "note": "Study record GCST002559 (PMID 25147783): cohort, initial sample size, ancestry."}
{"id": "R-X-14", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST004161", "http_status": 200, "sha256": "0d64419d4ac18d0b8df810e24397d15167da9182dcfade419b1b889baffccba3", "bytes": 1088, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0d64419d4ac18d0b8df810e24397d15167da9182dcfade419b1b889baffccba3.bin", "note": "Study record GCST004161 (PMID 28334792): cohort, initial sample size, ancestry."}
{"id": "R-X-15", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3925584&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "7499db870f7ef03a95224898f45ab864de4982b97e1be30714e17f2fae7bb9fc", "bytes": 57152, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/7499db870f7ef03a95224898f45ab864de4982b97e1be30714e17f2fae7bb9fc.bin", "note": "GWAS Catalog V2 associations for rs3925584, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-16", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000756", "http_status": 200, "sha256": "8fdc7548456d712060844a927c5b71912e41f4d880897330cf2105a43e3dfac6", "bytes": 1018, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/8fdc7548456d712060844a927c5b71912e41f4d880897330cf2105a43e3dfac6.bin", "note": "Study record GCST000756 (PMID 20700443): cohort, initial sample size, ancestry."}
{"id": "R-X-17", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90475480", "http_status": 200, "sha256": "403761ca330a82fecf5aff792a529d2c0564b48feddb393f91cab38007bef9ec", "bytes": 1049, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/403761ca330a82fecf5aff792a529d2c0564b48feddb393f91cab38007bef9ec.bin", "note": "Study record GCST90475480 (PMID 39024449): cohort, initial sample size, ancestry."}
{"id": "R-X-18", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs13146355&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "b4813fde6b1164a12823d9e67d3a4032f8611f10e54dce173bd24996dfec5053", "bytes": 44214, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/b4813fde6b1164a12823d9e67d3a4032f8611f10e54dce173bd24996dfec5053.bin", "note": "GWAS Catalog V2 associations for rs13146355, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-19", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "24f860fb34924356658b45e6fe0331ab652868bb4083588d02c510bd1d4239c7", "bytes": 1181000, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/24f860fb34924356658b45e6fe0331ab652868bb4083588d02c510bd1d4239c7.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs13146355 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-20", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "03cbbeb35b37f35f979fa1bc1cd4e9d0b58f8260ff592c16c4dca1df78e9a7d8", "bytes": 66120, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/03cbbeb35b37f35f979fa1bc1cd4e9d0b58f8260ff592c16c4dca1df78e9a7d8.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs13146355 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-21", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4072037&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "fb09eca18bcb1aadd79d4ecc81dbdeb5c5d4e235c43b6d2693f8ee8f1aa1836b", "bytes": 12252, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/fb09eca18bcb1aadd79d4ecc81dbdeb5c5d4e235c43b6d2693f8ee8f1aa1836b.bin", "note": "GWAS Catalog V2 associations for rs4072037, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-22", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002933", "http_status": 200, "sha256": "7e08680f73a1b189903f7a5ae09eda2381d5c481cd0eba54de30ee060d7b6f1b", "bytes": 1024, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/7e08680f73a1b189903f7a5ae09eda2381d5c481cd0eba54de30ee060d7b6f1b.bin", "note": "Study record GCST002933 (PMID 26058915): cohort, initial sample size, ancestry."}
{"id": "R-X-23", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2229738&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "bf7d8b2562c6fafb3d821435a026d1b346348bc94541c0be5c55b7abb0d8b0ea", "bytes": 186828, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/bf7d8b2562c6fafb3d821435a026d1b346348bc94541c0be5c55b7abb0d8b0ea.bin", "note": "GWAS Catalog V2 associations for rs2229738, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-24", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90301960", "http_status": 200, "sha256": "bc64a90808a0e6c4d99e2427d3af27c818d0b5f7b1e9c3ab96ef5acc7fc64292", "bytes": 1333, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/bc64a90808a0e6c4d99e2427d3af27c818d0b5f7b1e9c3ab96ef5acc7fc64292.bin", "note": "Study record GCST90301960 (PMID 38448586): cohort, initial sample size, ancestry."}
{"id": "R-X-25", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90501222", "http_status": 200, "sha256": "8b1db72fe89e8a0d34400f062bfcac9b975c5750acd25a0a31441f53e60736b7", "bytes": 1255, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/8b1db72fe89e8a0d34400f062bfcac9b975c5750acd25a0a31441f53e60736b7.bin", "note": "Study record GCST90501222 (PMID 41044249): cohort, initial sample size, ancestry."}
{"id": "R-X-26", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90092932", "http_status": 200, "sha256": "ce0623e8cf68cb50e1a2a61dc5cdb2ea124b9c83610fa99263fc02a37d333987", "bytes": 1063, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/ce0623e8cf68cb50e1a2a61dc5cdb2ea124b9c83610fa99263fc02a37d333987.bin", "note": "Study record GCST90092932 (PMID 35213538): cohort, initial sample size, ancestry."}
{"id": "R-X-27", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10761659&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "d13e257a8db97bdaf7ebff5574e6d1008e1b283ef77933e0744048b4b13fcbbf", "bytes": 15011, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/d13e257a8db97bdaf7ebff5574e6d1008e1b283ef77933e0744048b4b13fcbbf.bin", "note": "GWAS Catalog V2 associations for rs10761659, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-28", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003043", "http_status": 200, "sha256": "5dab5afca980297180e3c805c8d8edb9de3e92ac2e769610aaec35a508117ca3", "bytes": 1564, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/5dab5afca980297180e3c805c8d8edb9de3e92ac2e769610aaec35a508117ca3.bin", "note": "Study record GCST003043 (PMID 26192919): cohort, initial sample size, ancestry."}
{"id": "R-X-29", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001725", "http_status": 200, "sha256": "de6ad105550085caf3eeea0e4cf55b6c9e96c50b63f96a13f12a7b51dd874711", "bytes": 1251, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/de6ad105550085caf3eeea0e4cf55b6c9e96c50b63f96a13f12a7b51dd874711.bin", "note": "Study record GCST001725 (PMID 23128233): cohort, initial sample size, ancestry."}
{"id": "R-X-30", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000879", "http_status": 200, "sha256": "e72ad7930045d3226e17a7aee8f9df96801215510de0577eda27fd21ac2a5417", "bytes": 1287, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/e72ad7930045d3226e17a7aee8f9df96801215510de0577eda27fd21ac2a5417.bin", "note": "Study record GCST000879 (PMID 21102463): cohort, initial sample size, ancestry."}
{"id": "R-X-31", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST011501", "http_status": 200, "sha256": "666bf3c3ee6365c2823f955daad20e02e31cb5be3f6fbce0fd08e8403e0b5a1f", "bytes": 949, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/666bf3c3ee6365c2823f955daad20e02e31cb5be3f6fbce0fd08e8403e0b5a1f.bin", "note": "Study record GCST011501 (PMID 33608531): cohort, initial sample size, ancestry."}
{"id": "R-X-32", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2836878&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "3e5b3e550fb11ae81d8160f2b4013b466aa84c24621ee040aa82ea868b0cabbd", "bytes": 24679, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/3e5b3e550fb11ae81d8160f2b4013b466aa84c24621ee040aa82ea868b0cabbd.bin", "note": "GWAS Catalog V2 associations for rs2836878, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-33", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST003045", "http_status": 200, "sha256": "e4be70b091389d43a481028dbad36be8e65b0127fc8293310d811d6e0fc34bd3", "bytes": 1647, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/e4be70b091389d43a481028dbad36be8e65b0127fc8293310d811d6e0fc34bd3.bin", "note": "Study record GCST003045 (PMID 26192919): cohort, initial sample size, ancestry."}
{"id": "R-X-34", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000964", "http_status": 200, "sha256": "0e5a2e86d09c8684bf3877682006304d2fd2fffb72527afe77242c6ff95b9820", "bytes": 1197, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0e5a2e86d09c8684bf3877682006304d2fd2fffb72527afe77242c6ff95b9820.bin", "note": "Study record GCST000964 (PMID 21297633): cohort, initial sample size, ancestry."}
{"id": "R-X-35", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90454275", "http_status": 200, "sha256": "36ec048c969366e99419b37272fc5dc2fb275c77c93ade3c4808d698c564114b", "bytes": 899, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/36ec048c969366e99419b37272fc5dc2fb275c77c93ade3c4808d698c564114b.bin", "note": "Study record GCST90454275 (PMID 37002690): cohort, initial sample size, ancestry."}
{"id": "R-X-36", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6017342&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "7cc41da69e0149f54227cb590eca8548f57c21ba5746ab51d199274e540afb0e", "bytes": 12099, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/7cc41da69e0149f54227cb590eca8548f57c21ba5746ab51d199274e540afb0e.bin", "note": "GWAS Catalog V2 associations for rs6017342, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-37", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001728", "http_status": 200, "sha256": "02ab2020ca64fa35e8379e3adb56440eff15bc78b5aa55ea0c67d43330b696d1", "bytes": 1259, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/02ab2020ca64fa35e8379e3adb56440eff15bc78b5aa55ea0c67d43330b696d1.bin", "note": "Study record GCST001728 (PMID 23128233): cohort, initial sample size, ancestry."}
{"id": "R-X-38", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "08b76b12b92d0443d203db92e2a5f1a2283bcbd124c2abe67f4ce19c8a9ffe45", "bytes": 465535, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/08b76b12b92d0443d203db92e2a5f1a2283bcbd124c2abe67f4ce19c8a9ffe45.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs6017342 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-39", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "26b66d513aa04485ca39dee6de7ae5ca8bc6d14e789ea6ab6871d3122c974923", "bytes": 23106, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/26b66d513aa04485ca39dee6de7ae5ca8bc6d14e789ea6ab6871d3122c974923.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs6017342 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-40", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6426833&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "0f1f56d8a928c2bb4c0003c9e1949f7c2e0bca7fc41bc5e277eedf2ff0165b04", "bytes": 15000, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0f1f56d8a928c2bb4c0003c9e1949f7c2e0bca7fc41bc5e277eedf2ff0165b04.bin", "note": "GWAS Catalog V2 associations for rs6426833, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-41", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90480319", "http_status": 200, "sha256": "1c016a3c41f31b4879f84849339bb48f674acc26aefdc8482e736fd8cfbe3a2c", "bytes": 1326, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/1c016a3c41f31b4879f84849339bb48f674acc26aefdc8482e736fd8cfbe3a2c.bin", "note": "Study record GCST90480319 (PMID 39024449): cohort, initial sample size, ancestry."}
{"id": "R-X-42", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3764147&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "470a2c2ee8fdd4de85c4c7f2910644ce05cbbbe18fe0b406ab36e7d2599080c8", "bytes": 8285, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/470a2c2ee8fdd4de85c4c7f2910644ce05cbbbe18fe0b406ab36e7d2599080c8.bin", "note": "GWAS Catalog V2 associations for rs3764147, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-43", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001729", "http_status": 200, "sha256": "e73da649308c8617befb38a798bc7423081843fb598b48d3b6e3c69800e1427e", "bytes": 1253, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/e73da649308c8617befb38a798bc7423081843fb598b48d3b6e3c69800e1427e.bin", "note": "Study record GCST001729 (PMID 23128233): cohort, initial sample size, ancestry."}
{"id": "R-X-44", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000207", "http_status": 200, "sha256": "63187802e19be992ee7ee049e095e1d3ff8cbeafd2e54b1b3b14a5425b881b23", "bytes": 1135, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/63187802e19be992ee7ee049e095e1d3ff8cbeafd2e54b1b3b14a5425b881b23.bin", "note": "Study record GCST000207 (PMID 18587394): cohort, initial sample size, ancestry."}
{"id": "R-X-45", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90319897", "http_status": 200, "sha256": "a82e4c24e21f49b39de26f01493a7d7c1903f3e9512f9e3a190f24a2d5f2d0da", "bytes": 941, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/a82e4c24e21f49b39de26f01493a7d7c1903f3e9512f9e3a190f24a2d5f2d0da.bin", "note": "Study record GCST90319897 (PMID 37523193): cohort, initial sample size, ancestry."}
{"id": "R-X-46", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "368a7fcd593038c558938ff040ee415895a24775d04d4bb479215b7eb7ea75db", "bytes": 484825, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/368a7fcd593038c558938ff040ee415895a24775d04d4bb479215b7eb7ea75db.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs3764147 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-47", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "5fa04c578230c5f3510d94975b74cc16b09ba57fb018e9d35ea447e73e5a64aa", "bytes": 22479, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/5fa04c578230c5f3510d94975b74cc16b09ba57fb018e9d35ea447e73e5a64aa.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs3764147 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-48", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2816958&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "61f2d99436960b3c0ef492ee09298a3f1cb2c8436438d391cb823b4b733d44fb", "bytes": 6731, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/61f2d99436960b3c0ef492ee09298a3f1cb2c8436438d391cb823b4b733d44fb.bin", "note": "GWAS Catalog V2 associations for rs2816958, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-49", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "acf1ebb88bc13cdb02abfbbca8a0c06c04fdef74a3806fd143f1a27952f921ab", "bytes": 1196869, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/acf1ebb88bc13cdb02abfbbca8a0c06c04fdef74a3806fd143f1a27952f921ab.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs2816958 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-50", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "d37518be7f6c2a035a08bc8c0b7847e403b35240c38bdeaa8eb0114167d938ee", "bytes": 26659, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/d37518be7f6c2a035a08bc8c0b7847e403b35240c38bdeaa8eb0114167d938ee.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs2816958 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-51", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7609897&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "32ea075e1b221fff361b985d5942342403d8ad6535be08c860b55a85123e00dd", "bytes": 9555, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/32ea075e1b221fff361b985d5942342403d8ad6535be08c860b55a85123e00dd.bin", "note": "GWAS Catalog V2 associations for rs7609897, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-52", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006479", "http_status": 200, "sha256": "431ce84e42b8dbc19a3d5955d8040601d2c795fef49cfcc48427f4a0f9e0d2df", "bytes": 1062, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/431ce84e42b8dbc19a3d5955d8040601d2c795fef49cfcc48427f4a0f9e0d2df.bin", "note": "Study record GCST006479 (PMID 30177863): cohort, initial sample size, ancestry."}
{"id": "R-X-53", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST008257", "http_status": 200, "sha256": "243711ad2fba679ad22696fa5f7b6e9125e5ee235cdb960817fe52775893e6ec", "bytes": 1130, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/243711ad2fba679ad22696fa5f7b6e9125e5ee235cdb960817fe52775893e6ec.bin", "note": "Study record GCST008257 (PMID 28585551): cohort, initial sample size, ancestry."}
{"id": "R-X-54", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "b012cb39477536c55ec5dbc61f4fb11385a7a554190e21257af95debee0a8a34", "bytes": 451369, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/b012cb39477536c55ec5dbc61f4fb11385a7a554190e21257af95debee0a8a34.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs7609897 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-55", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "a12d002f261877fd7402e8831ae14638c6382dba4f822381d2ecd2675665cb18", "bytes": 22388, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/a12d002f261877fd7402e8831ae14638c6382dba4f822381d2ecd2675665cb18.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs7609897 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-56", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs11559024&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "602a1823b248c7df8d3e0c6cbf34dd49ba9753ca4e51bbf5721767dd44089838", "bytes": 12499, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/602a1823b248c7df8d3e0c6cbf34dd49ba9753ca4e51bbf5721767dd44089838.bin", "note": "GWAS Catalog V2 associations for rs11559024, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-57", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90476413", "http_status": 200, "sha256": "51831c99196bd8f8f769cd81270bd5cd773e6c107cd18648c08eb1d15955e76c", "bytes": 1061, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/51831c99196bd8f8f769cd81270bd5cd773e6c107cd18648c08eb1d15955e76c.bin", "note": "Study record GCST90476413 (PMID 39024449): cohort, initial sample size, ancestry."}
{"id": "R-X-58", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST010070", "http_status": 200, "sha256": "8404eeb3e73837da5f4572886e10daf94055d1f993c88b0f90a0a6fb47d1e9a8", "bytes": 967, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/8404eeb3e73837da5f4572886e10daf94055d1f993c88b0f90a0a6fb47d1e9a8.bin", "note": "Study record GCST010070 (PMID 26838040): cohort, initial sample size, ancestry."}
{"id": "R-X-59", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "c46f5ca21e2d044bd6672d7a8979f44d9276911a961ecb5cfe6f5b174c65d95d", "bytes": 1188680, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/c46f5ca21e2d044bd6672d7a8979f44d9276911a961ecb5cfe6f5b174c65d95d.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs11559024 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-60", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "9e9680047a8de5d5ad62cfb6963c251c018168dc34d4a716e2c933dbcb3788fc", "bytes": 23179, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/9e9680047a8de5d5ad62cfb6963c251c018168dc34d4a716e2c933dbcb3788fc.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs11559024 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-61", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs61751507&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "fe87ac0b41038e4bdb921a752929c63ae66293e3d4b62e5b92f267e562b1ae1e", "bytes": 20909, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/fe87ac0b41038e4bdb921a752929c63ae66293e3d4b62e5b92f267e562b1ae1e.bin", "note": "GWAS Catalog V2 associations for rs61751507, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-62", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90480709", "http_status": 200, "sha256": "d898ad5526695c657ae86ea9ca1effe7fd1800778701987be0a878dc980862f3", "bytes": 1319, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/d898ad5526695c657ae86ea9ca1effe7fd1800778701987be0a878dc980862f3.bin", "note": "Study record GCST90480709 (PMID 39024449): cohort, initial sample size, ancestry."}
{"id": "R-X-63", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs884205&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "200cfcbb39fe72e05e22714cc4288a9ed6738d73030d0fbe87f3a0a51ea181fe", "bytes": 43924, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/200cfcbb39fe72e05e22714cc4288a9ed6738d73030d0fbe87f3a0a51ea181fe.bin", "note": "GWAS Catalog V2 associations for rs884205, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-64", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001482", "http_status": 200, "sha256": "0b8b0aef2bc0a0e369831e300adb907d6d258a9553daa205476418413069a7c2", "bytes": 1315, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0b8b0aef2bc0a0e369831e300adb907d6d258a9553daa205476418413069a7c2.bin", "note": "Study record GCST001482 (PMID 22504420): cohort, initial sample size, ancestry."}
{"id": "R-X-65", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000494", "http_status": 200, "sha256": "aee2a07aad03f65eab5d4db54b9c9ed6e1602a88a07e5d215281f1df7fbe02dd", "bytes": 965, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/aee2a07aad03f65eab5d4db54b9c9ed6e1602a88a07e5d215281f1df7fbe02dd.bin", "note": "Study record GCST000494 (PMID 19801982): cohort, initial sample size, ancestry."}
{"id": "R-X-66", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006979", "http_status": 200, "sha256": "3e58df4a9d7be12ab4eb27b0d1b3c0792826825bcbab92e59841975e71652685", "bytes": 1005, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/3e58df4a9d7be12ab4eb27b0d1b3c0792826825bcbab92e59841975e71652685.bin", "note": "Study record GCST006979 (PMID 30598549): cohort, initial sample size, ancestry."}
{"id": "R-X-67", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006288", "http_status": 200, "sha256": "aa31994f951a5bfb76b3343909c412c9e4d6d9d1af67bc1c3176c0ce0ae70817", "bytes": 1030, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/aa31994f951a5bfb76b3343909c412c9e4d6d9d1af67bc1c3176c0ce0ae70817.bin", "note": "Study record GCST006288 (PMID 28869591): cohort, initial sample size, ancestry."}
{"id": "R-X-68", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human?content-type=application/json&pops=1 (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "c2cd3ac189fada21ab073763c64387d0d27f3ea1b92328574ce6cd744d592622", "bytes": 472010, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/c2cd3ac189fada21ab073763c64387d0d27f3ea1b92328574ce6cd744d592622.bin", "note": "Ensembl variation POST batch (GRCh38 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs884205 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-69", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "b6048f9620fd86707e138ef560340d5b0a4c593ab442712fac8fc1a9de8975c4", "bytes": 27431, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/b6048f9620fd86707e138ef560340d5b0a4c593ab442712fac8fc1a9de8975c4.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs884205 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-70", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1878526&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "46f644420fe37f48c994bdf2903be74e714de286634e43f2e84d3dad7e8e32c7", "bytes": 7612, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/46f644420fe37f48c994bdf2903be74e714de286634e43f2e84d3dad7e8e32c7.bin", "note": "GWAS Catalog V2 associations for rs1878526, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-71", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90726625", "http_status": 200, "sha256": "ae2aff423ce6b32fd460cc4828c378a24dee5833ea9fe3f339ab83f100b40a31", "bytes": 1064, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/ae2aff423ce6b32fd460cc4828c378a24dee5833ea9fe3f339ab83f100b40a31.bin", "note": "Study record GCST90726625 (PMID 42432248): cohort, initial sample size, ancestry."}
{"id": "R-X-72", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs17280293&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "c72e12f9a677875850318b89d14edca116c6d7e5efe8614c4213f993bc06e049", "bytes": 11119, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/c72e12f9a677875850318b89d14edca116c6d7e5efe8614c4213f993bc06e049.bin", "note": "GWAS Catalog V2 associations for rs17280293, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-73", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST007431", "http_status": 200, "sha256": "c2700d600d8b1494f7db6ca55a8deecfe9be3ea4d1c6d72d716b9d71dc89833c", "bytes": 1066, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/c2700d600d8b1494f7db6ca55a8deecfe9be3ea4d1c6d72d716b9d71dc89833c.bin", "note": "Study record GCST007431 (PMID 30804560): cohort, initial sample size, ancestry."}
{"id": "R-X-74", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90244094", "http_status": 200, "sha256": "d0be87652249ba7850ba0a0dc385f81deeb7733221e4308facff9dfb61e2f5cc", "bytes": 1659, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/d0be87652249ba7850ba0a0dc385f81deeb7733221e4308facff9dfb61e2f5cc.bin", "note": "Study record GCST90244094 (PMID 36914875): cohort, initial sample size, ancestry."}
{"id": "R-X-75", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90705069", "http_status": 200, "sha256": "be94d32afd64ebdfa82fbe6a8c5ffff13c259df1bf5cc3f360b845ec4e672527", "bytes": 1031, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/be94d32afd64ebdfa82fbe6a8c5ffff13c259df1bf5cc3f360b845ec4e672527.bin", "note": "Study record GCST90705069 (PMID 41565855): cohort, initial sample size, ancestry."}
{"id": "R-X-76", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "dd65f68f38d225528a1d8ba958d7b1e0c1ade5ae0e8fe429b7d2a5c86d290c6e", "bytes": 24143, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/dd65f68f38d225528a1d8ba958d7b1e0c1ade5ae0e8fe429b7d2a5c86d290c6e.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs17280293 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-77", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1529672&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "5d21297f3ab408e121d976460e0d507b6db469dbc65c55f71a7ed1c63b7a0ae1", "bytes": 12228, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/5d21297f3ab408e121d976460e0d507b6db469dbc65c55f71a7ed1c63b7a0ae1.bin", "note": "GWAS Catalog V2 associations for rs1529672, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-78", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001248", "http_status": 200, "sha256": "9d38d875c1d05c25685a167555ccd2c64b114af405fd64eb69093b050a2f4d55", "bytes": 1135, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/9d38d875c1d05c25685a167555ccd2c64b114af405fd64eb69093b050a2f4d55.bin", "note": "Study record GCST001248 (PMID 21946350): cohort, initial sample size, ancestry."}
{"id": "R-X-79", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2571445&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "db8329a9661614ba4e1c365e1ca8118b2019f07a609d29fe65caf0bef39da632", "bytes": 47640, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/db8329a9661614ba4e1c365e1ca8118b2019f07a609d29fe65caf0bef39da632.bin", "note": "GWAS Catalog V2 associations for rs2571445, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-80", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000544", "http_status": 200, "sha256": "64a9445b4559e92f6208df33818cb8070d4fd258148750ddb1d568a77fde4534", "bytes": 1098, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/64a9445b4559e92f6208df33818cb8070d4fd258148750ddb1d568a77fde4534.bin", "note": "Study record GCST000544 (PMID 20010834): cohort, initial sample size, ancestry."}
{"id": "R-X-81", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST004183", "http_status": 200, "sha256": "624e4ea02b3ef0fc0adb00346f9d7ff18b316161bc799357f4243f846729e901", "bytes": 1053, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/624e4ea02b3ef0fc0adb00346f9d7ff18b316161bc799357f4243f846729e901.bin", "note": "Study record GCST004183 (PMID 28166213): cohort, initial sample size, ancestry."}
{"id": "R-X-82", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST007432", "http_status": 200, "sha256": "e7f12e2a77037dc555c98b0d049a71000e82f82f4f69debda2000d81283ce1dd", "bytes": 1057, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/e7f12e2a77037dc555c98b0d049a71000e82f82f4f69debda2000d81283ce1dd.bin", "note": "Study record GCST007432 (PMID 30804560): cohort, initial sample size, ancestry."}
{"id": "R-X-83", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90244092", "http_status": 200, "sha256": "812f8e14c56e7b22bea0824b56331825fdedbe77d7343b616fe03fd9412eff57", "bytes": 1666, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/812f8e14c56e7b22bea0824b56331825fdedbe77d7343b616fe03fd9412eff57.bin", "note": "Study record GCST90244092 (PMID 36914875): cohort, initial sample size, ancestry."}
{"id": "R-X-84", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1059513&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "d976496f3741d488fb518ff0e7ad069dde321ab8af388cb0737e6f189a71556a", "bytes": 28349, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/d976496f3741d488fb518ff0e7ad069dde321ab8af388cb0737e6f189a71556a.bin", "note": "GWAS Catalog V2 associations for rs1059513, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-85", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002084", "http_status": 200, "sha256": "0b0840245a700c227a76a01c0914afad2c470271e190da2420c5a19c141fb563", "bytes": 1184, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0b0840245a700c227a76a01c0914afad2c470271e190da2420c5a19c141fb563.bin", "note": "Study record GCST002084 (PMID 23817571): cohort, initial sample size, ancestry."}
{"id": "R-X-86", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001316", "http_status": 200, "sha256": "51dca61717720d8cf6a57e7949440fb51c02078bb9be907e04d2e18482b380f3", "bytes": 972, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/51dca61717720d8cf6a57e7949440fb51c02078bb9be907e04d2e18482b380f3.bin", "note": "Study record GCST001316 (PMID 22075330): cohort, initial sample size, ancestry."}
{"id": "R-X-87", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005038", "http_status": 200, "sha256": "cd5228d021bf862e89ea4f96aafbea55df74e03405d1ee11256bbc8fdd008b15", "bytes": 1148, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/cd5228d021bf862e89ea4f96aafbea55df74e03405d1ee11256bbc8fdd008b15.bin", "note": "Study record GCST005038 (PMID 29083406): cohort, initial sample size, ancestry."}
{"id": "R-X-88", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST006408", "http_status": 200, "sha256": "86032a5d64e2f28a4b0df88d750a685877bed0526bb44c84425211e702bd4239", "bytes": 1062, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/86032a5d64e2f28a4b0df88d750a685877bed0526bb44c84425211e702bd4239.bin", "note": "Study record GCST006408 (PMID 30013184): cohort, initial sample size, ancestry."}
{"id": "R-X-89", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "7ad4e67047acc4e1657d02f28ad9b5b49df9b8016b086b8c7b971152fca69595", "bytes": 24207, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/7ad4e67047acc4e1657d02f28ad9b5b49df9b8016b086b8c7b971152fca69595.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs1059513 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-90", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2155219&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "cc792a3b13f846586988981671f7b4b9ef7b5fd9d2b62762eebfbdbb8cccfc8c", "bytes": 13268, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/cc792a3b13f846586988981671f7b4b9ef7b5fd9d2b62762eebfbdbb8cccfc8c.bin", "note": "GWAS Catalog V2 associations for rs2155219, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-91", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST002083", "http_status": 200, "sha256": "257297f05c8a9dccb4ed576e6fe9ab312da5c4cb30eeaaaca620f8b3a86dd7ec", "bytes": 920, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/257297f05c8a9dccb4ed576e6fe9ab312da5c4cb30eeaaaca620f8b3a86dd7ec.bin", "note": "Study record GCST002083 (PMID 23817569): cohort, initial sample size, ancestry."}
{"id": "R-X-92", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001303", "http_status": 200, "sha256": "34904dbf992a04ff8cc49595376e96ad6a3b850b74b1b935f803bc50b9653612", "bytes": 1006, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/34904dbf992a04ff8cc49595376e96ad6a3b850b74b1b935f803bc50b9653612.bin", "note": "Study record GCST001303 (PMID 22036096): cohort, initial sample size, ancestry."}
{"id": "R-X-93", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12568930&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "5db35f10fe670d2f64d4f7bd1dec3427a534ee973737eb9969a9349ba09b8a7f", "bytes": 14861, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/5db35f10fe670d2f64d4f7bd1dec3427a534ee973737eb9969a9349ba09b8a7f.bin", "note": "GWAS Catalog V2 associations for rs12568930, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-94", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12720356&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "a4ad73ed7dbd7812963a877c89a6a27c2327dabd17e78357310bb31b112e1273", "bytes": 22870, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/a4ad73ed7dbd7812963a877c89a6a27c2327dabd17e78357310bb31b112e1273.bin", "note": "GWAS Catalog V2 associations for rs12720356, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-95", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3024493&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "66b72a37381c973064121237645ebff59a66f91ffff68a2f15181de69a909a35", "bytes": 9560, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/66b72a37381c973064121237645ebff59a66f91ffff68a2f15181de69a909a35.bin", "note": "GWAS Catalog V2 associations for rs3024493, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-96", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST000623", "http_status": 200, "sha256": "a7df15cf37e34bfe308f7ff1fcbad616a539a3690b60cbddb9c1c185af873a83", "bytes": 1080, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/a7df15cf37e34bfe308f7ff1fcbad616a539a3690b60cbddb9c1c185af873a83.bin", "note": "Study record GCST000623 (PMID 20228798): cohort, initial sample size, ancestry."}
{"id": "R-X-97", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90018933", "http_status": 200, "sha256": "7d69af958493c28fa374ef0ca2c6910f546ec01ef33527b67bc421bb9dd94caf", "bytes": 1223, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/7d69af958493c28fa374ef0ca2c6910f546ec01ef33527b67bc421bb9dd94caf.bin", "note": "Study record GCST90018933 (PMID 34594039): cohort, initial sample size, ancestry."}
{"id": "R-X-98", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST90996212", "http_status": 200, "sha256": "16f4548f66c1df268eac9344e575901d9ba4a335e88fbf348c5cc9c6b33ab3bc", "bytes": 939, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/16f4548f66c1df268eac9344e575901d9ba4a335e88fbf348c5cc9c6b33ab3bc.bin", "note": "Study record GCST90996212 (PMID 42355477): cohort, initial sample size, ancestry."}
{"id": "R-X-99", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/human?content-type=application/json (POST; body: {\"ids\":[...40 rsIDs]})", "http_status": 200, "sha256": "5c8ffb6f90c3ed9d4bc55d7689f98f1077c1bf3eb3d0265d6f77166626787b4c", "bytes": 24708, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/5c8ffb6f90c3ed9d4bc55d7689f98f1077c1bf3eb3d0265d6f77166626787b4c.bin", "note": "Ensembl variation POST batch (GRCh37 server, pops=1) of up to 40 rsIDs; the response is keyed by rsID and rs3024493 is one key. Request body (list of rsIDs) was not logged."}
{"id": "R-X-100", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs16940186&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "007fa577503778fe71e1aa66da7df4e8ba3abd014e14e0e337a8fe71b4255d20", "bytes": 5788, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/007fa577503778fe71e1aa66da7df4e8ba3abd014e14e0e337a8fe71b4255d20.bin", "note": "GWAS Catalog V2 associations for rs16940186, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-101", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST001938", "http_status": 200, "sha256": "85b928ddfad8bfbe59edc1e334dd3078b14c6146efeaa9d0ef89c1188da197e7", "bytes": 1031, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/85b928ddfad8bfbe59edc1e334dd3078b14c6146efeaa9d0ef89c1188da197e7.bin", "note": "Study record GCST001938 (PMID 23511034): cohort, initial sample size, ancestry."}
{"id": "R-X-102", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7134599&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "3186e808819142bade1ba6d25c07d7bf3d9bf8e8504d5cadc234871fbae173e7", "bytes": 3011, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/3186e808819142bade1ba6d25c07d7bf3d9bf8e8504d5cadc234871fbae173e7.bin", "note": "GWAS Catalog V2 associations for rs7134599, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-103", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs118115924&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "c5f4aea3a3710ed118da9e13d0527e395b3997b3f3f2204422aefdbab8ab1c98", "bytes": 21482, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/c5f4aea3a3710ed118da9e13d0527e395b3997b3f3f2204422aefdbab8ab1c98.bin", "note": "GWAS Catalog V2 associations for rs118115924, first page sorted by P; all records for the rsID (pages <= 1)."}
{"id": "R-X-104", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/studies/GCST005348", "http_status": 200, "sha256": "8346676c019ce085f8d7c5bf98da0fee0e4b2b7c0e4261d1c5d19fb0d28e45b8", "bytes": 1305, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/8346676c019ce085f8d7c5bf98da0fee0e4b2b7c0e4261d1c5d19fb0d28e45b8.bin", "note": "Study record GCST005348 (PMID 29304378): cohort, initial sample size, ancestry."}
{"id": "R-X-105", "source": "S-X-FERREIRA2017", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5989923/fullTextXML", "http_status": 200, "sha256": "7252bbb860509cacd13afd230c69acef2ee1613f779d9e2dda2afb6cb6815025", "bytes": 150716, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/7252bbb860509cacd13afd230c69acef2ee1613f779d9e2dda2afb6cb6815025.bin", "note": "Ferreira 2017 (PMID 29083406) full text from Europe PMC; the first request for the PMC record returned HTTP 500 and is listed separately."}
{"id": "R-X-106", "source": "S-X-NCBI-EUTILS-PMC", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=PMC10990933&rettype=xml", "http_status": 200, "sha256": "1975a96a6bd89b7fc21c42614a4997b4eb2b8e42487ec2818dfad7c5739db700", "bytes": 225421, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/1975a96a6bd89b7fc21c42614a4997b4eb2b8e42487ec2818dfad7c5739db700.bin", "note": "Karjalainen 2024 (PMID 38448586) full text via NCBI PMC efetch, used because the Europe PMC full-text request returned HTTP 500."}
{"id": "R-X-107", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1570669&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "b92f8ed7f3d74477b7e71392ae31fe8c154a6807deed920f9bc60c18916387df", "bytes": 2034, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/b92f8ed7f3d74477b7e71392ae31fe8c154a6807deed920f9bc60c18916387df.bin", "note": "Catalog records for rs1570669; shows identical P and beta in GCST002201 (O'Seaghdha 2013) and GCST012398 (Young 2021)."}
{"id": "R-X-108", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7336933&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "b9f2c6a9b3994cb944d5b71e90681881d3d340f59da6c5e4f874ef64b574979b", "bytes": 2052, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/b9f2c6a9b3994cb944d5b71e90681881d3d340f59da6c5e4f874ef64b574979b.bin", "note": "Catalog records for rs7336933; shows identical P and beta in GCST002201 (O'Seaghdha 2013) and GCST012398 (Young 2021)."}
{"id": "R-X-109", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7481584&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "11ce1ee6dbefec14a6e45335240ecb850249f25304517b897482ee09d95f4a8c", "bytes": 2027, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/11ce1ee6dbefec14a6e45335240ecb850249f25304517b897482ee09d95f4a8c.bin", "note": "Catalog records for rs7481584; shows identical P and beta in GCST002201 (O'Seaghdha 2013) and GCST012398 (Young 2021)."}
{"id": "R-X-110", "source": "S-X-NCBI-EUTILS-PUBMED", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&tool=genomicscaddy_research&id=18587394,19801982,20010834,20700443,21102463,21297633,21357676,21490707,21946350,22036096,22075330,22504420,23128233,23817569,23817571,25147783,25288136,26058915,26192919,26838040,27702941,28166213,28334792,28585551,28869591,29083406,30013184,30177863,30598549,30804560,32193382,33287642,33608531,35213538,36914875,37002690,37523193,38448586,39024449,39414775,41044249,41565855,42432248", "http_status": 200, "sha256": "565bf30bd717cfba3b67f13b574e1d51ee03180d99df16bc99c80ad362c02bcb", "bytes": 211623, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/565bf30bd717cfba3b67f13b574e1d51ee03180d99df16bc99c80ad362c02bcb.bin", "note": "PubMed esummary for 43 PMIDs (titles, year, DOI, PMCID) used for the `sources[].name` fields; the full id list is in the retrieval log."}
{"id": "R-X-111", "source": "S-X-NCBI-EUTILS-PUBMED", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&tool=genomicscaddy_research&id=20228798,34594039,42355477,23511034,29304378", "http_status": 200, "sha256": "f185d356b4b17821f50ee220c37e671309778ae002ab0588482cec8cc8ae4722", "bytes": 19213, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/f185d356b4b17821f50ee220c37e671309778ae002ab0588482cec8cc8ae4722.bin", "note": "PubMed esummary for PMIDs 20228798, 34594039, 42355477 (added after the strand-aware re-analysis); a later call added 23511034 and 29304378."}
{"id": "R-X-112", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/6:126345927-127345927?feature=gene;biotype=protein_coding;content-type=application/json", "http_status": 200, "sha256": "6c7708a1c2098ad2685e55950c675491b5356b03925b62fabf0a2fbe2478f154", "bytes": 1694, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/6c7708a1c2098ad2685e55950c675491b5356b03925b62fabf0a2fbe2478f154.bin", "note": "Ensembl overlap/region: protein-coding genes within 500 kb of the GRCh38 position of rs13204965 (used to test the gene label of the existing pack row)."}
{"id": "R-X-113", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/16:76895075-77895075?feature=gene;biotype=protein_coding;content-type=application/json", "http_status": 200, "sha256": "0ea089b152ea6f44c6974ef55876cc808bda24e0aff72ce604008d4eb1694f2c", "bytes": 2198, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/0ea089b152ea6f44c6974ef55876cc808bda24e0aff72ce604008d4eb1694f2c.bin", "note": "Ensembl overlap/region: protein-coding genes within 500 kb of the GRCh38 position of rs16945612 (used to test the gene label of the existing pack row)."}
{"id": "R-X-114", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/1:21884980-22884980?feature=gene;biotype=protein_coding;content-type=application/json", "http_status": 200, "sha256": "55e58f264127b3ebc29135f7231dd1baebdf66b0dc1b7cf60cfac50d929a506f", "bytes": 5310, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/55e58f264127b3ebc29135f7231dd1baebdf66b0dc1b7cf60cfac50d929a506f.bin", "note": "Ensembl overlap/region: protein-coding genes within 500 kb of the GRCh38 position of rs6426749 (used to test the gene label of the existing pack row)."}
{"id": "R-X-115", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=EFO_0006941&size=200&page=1&sort=p_value&direction=asc", "http_status": 429, "sha256": "95a111e3185eb0061df633d8079c0e156c0a311679c168b6dec0f0887db0a938", "bytes": 19, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/95a111e3185eb0061df633d8079c0e156c0a311679c168b6dec0f0887db0a938.bin", "note": "HTTP 429 from the Catalog on the first page of trait EFO_0006941; recorded, the fetch stopped for that trait page and the run moved on at a slower rate. Not a block: later requests succeeded."}
{"id": "R-X-116", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:29083406%20AND%20SRC:MED&format=json&resultType=core", "http_status": 500, "sha256": "06f8556e0bbe7d04b5a318061e3726b181ecc55c3247a67ac3ffcfc0cb056a1f", "bytes": 19606, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/06f8556e0bbe7d04b5a318061e3726b181ecc55c3247a67ac3ffcfc0cb056a1f.bin", "note": "Transient HTTP 500 from Europe PMC; retried later or replaced by NCBI efetch."}
{"id": "R-X-117", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC10990933/fullTextXML", "http_status": 500, "sha256": "06f8556e0bbe7d04b5a318061e3726b181ecc55c3247a67ac3ffcfc0cb056a1f", "bytes": 19606, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/06f8556e0bbe7d04b5a318061e3726b181ecc55c3247a67ac3ffcfc0cb056a1f.bin", "note": "Transient HTTP 500 from Europe PMC; retried later or replaced by NCBI efetch."}
{"id": "R-X-118", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:38448586%20AND%20SRC:MED&format=json&resultType=core", "http_status": 500, "sha256": "06f8556e0bbe7d04b5a318061e3726b181ecc55c3247a67ac3ffcfc0cb056a1f", "bytes": 19606, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/06f8556e0bbe7d04b5a318061e3726b181ecc55c3247a67ac3ffcfc0cb056a1f.bin", "note": "Transient HTTP 500 from Europe PMC; retried later or replaced by NCBI efetch."}
{"id": "R-X-119", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6426749&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "7194dfa5c43b5b9f3a6a716de1ccbe526e28ab11974ba5d7eec22dcbf9b40a5e", "bytes": 15230, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/7194dfa5c43b5b9f3a6a716de1ccbe526e28ab11974ba5d7eec22dcbf9b40a5e.bin", "note": "Catalog records for rs6426749 (existing pack row; mapped-gene field)."}
{"id": "R-X-120", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs16945612&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "cc89549146f79b9f494d9120726b9582e6141c8d1461744f6d686418e52f4809", "bytes": 1071, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/cc89549146f79b9f494d9120726b9582e6141c8d1461744f6d686418e52f4809.bin", "note": "Catalog records for rs16945612 (existing pack row; mapped-gene field)."}
{"id": "R-X-121", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs13204965&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "47bd921ce21017db22f594e6647301b4f6037d59c9d2f524a464da9acc3b40ba", "bytes": 6508, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/47bd921ce21017db22f594e6647301b4f6037d59c9d2f524a464da9acc3b40ba.bin", "note": "Catalog records for rs13204965 (existing pack row; mapped-gene field)."}
{"id": "R-X-122", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12934922&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "2faed35bf9ed1863fa32c04684d0bef35f575afffeeba7595098b6c84b77b173", "bytes": 206, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/2faed35bf9ed1863fa32c04684d0bef35f575afffeeba7595098b6c84b77b173.bin", "note": "Catalog records for rs12934922 (zero records returned)."}
{"id": "R-X-123", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7501331&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "d8f9b458b62b5b0619aab0404dd8bda8a04453d9054d5111a6b5d84d6295e727", "bytes": 205, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/d8f9b458b62b5b0619aab0404dd8bda8a04453d9054d5111a6b5d84d6295e727.bin", "note": "Catalog records for rs7501331 (zero records returned)."}
{"id": "R-X-124", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3915499&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "ce46d664bc663eb3ee9b7a9ace26abb459e5b5d7e866243c14673375c7e76c17", "bytes": 4660, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/ce46d664bc663eb3ee9b7a9ace26abb459e5b5d7e866243c14673375c7e76c17.bin", "note": "Catalog records for rs3915499 (5 records)."}
{"id": "R-X-125", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1800566&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "31d35ebd7bebbac1d693ea5a7c1d2d5bd6422b7f8e912b4eeb6fba7c27609317", "bytes": 4929, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/31d35ebd7bebbac1d693ea5a7c1d2d5bd6422b7f8e912b4eeb6fba7c27609317.bin", "note": "Catalog records for rs1800566 (5 records)."}
{"id": "R-X-126", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs3740393&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "b5cd8feade575d71c56b246528a4450f82266b6fcc706fe6ee9a2872e3e85e06", "bytes": 8239, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/b5cd8feade575d71c56b246528a4450f82266b6fcc706fe6ee9a2872e3e85e06.bin", "note": "Catalog records for rs3740393 (9 records)."}
{"id": "R-X-127", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6013897&size=200&page=0&sort=p_value&direction=asc", "http_status": 200, "sha256": "cde3675cecd92cab8c0e2c556a266dadf3a75cae8031141b63e0ae1a969c2ab4", "bytes": 1226, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/exp-nutrition-2026-12-15/cde3675cecd92cab8c0e2c556a266dadf3a75cae8031141b63e0ae1a969c2ab4.bin", "note": "Catalog records for rs6013897 (1 record)."}
```

### 4.3 claims.jsonl

```jsonl
{"id": "C-X-rs2472297-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2472297 page 0; studies/GCST002650, GCST000992, GCST011126, GCST003851; Ensembl variation batch response key rs2472297", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs2472297 in 3 independent clusters (CCGC, UK Biobank-derived, separate cohort (PMID 27702941)); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr15:74735539), allele T is associated with higher habitual coffee/caffeine intake in every cited record (PMID 25288136 GCST002650: reported T, 0.14 unit increase, P 2e-24; PMID 21357676 GCST000992: reported T, 0.31 cups per day increase, P 5e-14; PMID 33287642 GCST011126: reported C, 0.10487 unit decrease, P <1e-300; PMID 27702941 GCST003851: reported T, 9.58 Z-score increase, P 9e-22). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=-, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-1", "R-X-2", "R-X-3", "R-X-4", "R-X-5"], "cross_source_retrieval_ids": ["R-X-6", "R-X-7"], "markers": ["rs2472297"], "values": {"rsid": "rs2472297", "chr38": "15", "pos38": 74735539, "pos37": 75027880, "ensembl_alleles": ["C", "A", "T"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "higher", "trait": "habitual coffee/caffeine intake", "records": [{"pmid": "25288136", "gcst": "GCST002650", "cluster": "CCGC", "reported_allele": "T", "effect": "0.14 unit increase", "p": 2e-24, "risk_allele_frequency": "0.24", "curated_allele_is": "higher"}, {"pmid": "21357676", "gcst": "GCST000992", "cluster": "CCGC", "reported_allele": "T", "effect": "0.31 cups per day increase", "p": 5e-14, "risk_allele_frequency": "0.265", "curated_allele_is": "higher"}, {"pmid": "33287642", "gcst": "GCST011126", "cluster": "UK Biobank-derived", "reported_allele": "C", "effect": "0.10487 unit decrease", "p": 0.0, "risk_allele_frequency": "0.731645", "curated_allele_is": "higher"}, {"pmid": "27702941", "gcst": "GCST003851", "cluster": "separate cohort (PMID 27702941)", "reported_allele": "T", "effect": "9.58 Z-score increase", "p": 9e-22, "risk_allele_frequency": "0.27", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "-", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs4410790-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs4410790 page 0; studies/GCST001032, GCST002650, GCST011126, GCST90132984; Ensembl variation batch response key rs4410790", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs4410790 in 2 independent clusters (CCGC, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr7:17244953), allele T is associated with lower habitual coffee/caffeine intake in every cited record (PMID 21490707 GCST001032: reported T, 0.15 mg/day decrease, P 2e-19; PMID 25288136 GCST002650: reported T, 0.1 unit decrease, P 3e-17; PMID 33287642 GCST011126: reported T, 0.08137 unit decrease, P 2e-249; PMID 32193382 GCST90132984: reported T, 0.0568791 unit decrease, P 1e-150). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-8", "R-X-9", "R-X-2", "R-X-4", "R-X-10"], "cross_source_retrieval_ids": ["R-X-6", "R-X-7"], "markers": ["rs4410790"], "values": {"rsid": "rs4410790", "chr38": "7", "pos38": 17244953, "pos37": 17284577, "ensembl_alleles": ["T", "C"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "lower", "trait": "habitual coffee/caffeine intake", "records": [{"pmid": "21490707", "gcst": "GCST001032", "cluster": "CCGC", "reported_allele": "T", "effect": "0.15 mg/day decrease", "p": 2e-19, "risk_allele_frequency": "0.38", "curated_allele_is": "lower"}, {"pmid": "25288136", "gcst": "GCST002650", "cluster": "CCGC", "reported_allele": "T", "effect": "0.1 unit decrease", "p": 3e-17, "risk_allele_frequency": "0.37", "curated_allele_is": "lower"}, {"pmid": "33287642", "gcst": "GCST011126", "cluster": "UK Biobank-derived", "reported_allele": "T", "effect": "0.08137 unit decrease", "p": 2e-249, "risk_allele_frequency": "0.364122", "curated_allele_is": "lower"}, {"pmid": "32193382", "gcst": "GCST90132984", "cluster": "UK Biobank-derived", "reported_allele": "T", "effect": "0.0568791 unit decrease", "p": 1e-150, "risk_allele_frequency": "0.367517", "curated_allele_is": "lower"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs34324219-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs34324219 page 0; studies/GCST90448636, GCST002559, GCST004161; Ensembl variation batch response key rs34324219", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs34324219 in 3 independent clusters (separate cohort (PMID 25147783), separate cohort (PMID 28334792), separate cohort (PMID 39414775)); after strand-aware alignment against the Ensembl forward allele set ['A', 'C'] (GRCh38 chr11:59855905), allele A is associated with lower serum vitamin B12 in every cited record (PMID 39414775 GCST90448636: reported A, 0.275 unit decrease, P 2e-51; PMID 25147783 GCST002559: reported A, 0.292 unit decrease, P 5e-11; PMID 28334792 GCST004161: reported A, 0.34 pmol/l decrease, P 4e-8). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-11", "R-X-12", "R-X-13", "R-X-14"], "cross_source_retrieval_ids": ["R-X-6", "R-X-7"], "markers": ["rs34324219"], "values": {"rsid": "rs34324219", "chr38": "11", "pos38": 59855905, "pos37": 59623378, "ensembl_alleles": ["C", "A"], "forward_set_ge_0_001": ["A", "C"], "curated_effect_allele": "A", "effect_direction": "lower", "trait": "serum vitamin B12", "records": [{"pmid": "39414775", "gcst": "GCST90448636", "cluster": "separate cohort (PMID 39414775)", "reported_allele": "A", "effect": "0.275 unit decrease", "p": 2e-51, "risk_allele_frequency": "NR", "curated_allele_is": "lower"}, {"pmid": "25147783", "gcst": "GCST002559", "cluster": "separate cohort (PMID 25147783)", "reported_allele": "A", "effect": "0.292 unit decrease", "p": 4.9999999999999995e-11, "risk_allele_frequency": "0.104", "curated_allele_is": "lower"}, {"pmid": "28334792", "gcst": "GCST004161", "cluster": "separate cohort (PMID 28334792)", "reported_allele": "A", "effect": "0.34 pmol/l decrease", "p": 4e-08, "risk_allele_frequency": "NR", "curated_allele_is": "lower"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs3925584-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs3925584 page 0; studies/GCST000756, GCST90475480; Ensembl variation batch response key rs3925584", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs3925584 in 2 independent clusters (separate cohort (PMID 20700443), separate cohort (PMID 39024449)); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr11:30738788), allele T is associated with higher serum magnesium in every cited record (PMID 20700443 GCST000756: reported C, 0.01 mmol/L decrease, P 5e-16; PMID 39024449 GCST90475480: reported T, 0.07105 unit increase, P 7e-70). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-15", "R-X-16", "R-X-17"], "cross_source_retrieval_ids": ["R-X-6", "R-X-7"], "markers": ["rs3925584"], "values": {"rsid": "rs3925584", "chr38": "11", "pos38": 30738788, "pos37": 30760335, "ensembl_alleles": ["T", "C"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "higher", "trait": "serum magnesium", "records": [{"pmid": "20700443", "gcst": "GCST000756", "cluster": "separate cohort (PMID 20700443)", "reported_allele": "C", "effect": "0.01 mmol/L decrease", "p": 5e-16, "risk_allele_frequency": "0.45", "curated_allele_is": "higher"}, {"pmid": "39024449", "gcst": "GCST90475480", "cluster": "separate cohort (PMID 39024449)", "reported_allele": "T", "effect": "0.07105 unit increase", "p": 7e-70, "risk_allele_frequency": "0.5475", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs13146355-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs13146355 page 0; studies/GCST000756, GCST90475480; Ensembl variation batch response key rs13146355", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs13146355 in 2 independent clusters (separate cohort (PMID 20700443), separate cohort (PMID 39024449)); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr4:76490987), allele A is associated with higher serum magnesium in every cited record (PMID 20700443 GCST000756: reported G, 0.01 mmol/L decrease, P 6e-13; PMID 39024449 GCST90475480: reported G, 0.06525 unit decrease, P 4e-59). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-18", "R-X-16", "R-X-17"], "cross_source_retrieval_ids": ["R-X-19", "R-X-20"], "markers": ["rs13146355"], "values": {"rsid": "rs13146355", "chr38": "4", "pos38": 76490987, "pos37": 77412140, "ensembl_alleles": ["G", "A"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "A", "effect_direction": "higher", "trait": "serum magnesium", "records": [{"pmid": "20700443", "gcst": "GCST000756", "cluster": "separate cohort (PMID 20700443)", "reported_allele": "G", "effect": "0.01 mmol/L decrease", "p": 6.000000000000001e-13, "risk_allele_frequency": "0.56", "curated_allele_is": "higher"}, {"pmid": "39024449", "gcst": "GCST90475480", "cluster": "separate cohort (PMID 39024449)", "reported_allele": "G", "effect": "0.06525 unit decrease", "p": 4e-59, "risk_allele_frequency": "0.5558", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs4072037-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs4072037 page 0; studies/GCST000756, GCST002933; Ensembl variation batch response key rs4072037", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs4072037 in 2 independent clusters (separate cohort (PMID 20700443), separate cohort (PMID 26058915)); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr1:155192276), allele T is associated with higher serum magnesium in every cited record (PMID 20700443 GCST000756: reported C, 0.01 mmol/L decrease, P 2e-36; PMID 26058915 GCST002933: reported C, 0.012 mmol/L decrease, P 9e-12). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-21", "R-X-16", "R-X-22"], "cross_source_retrieval_ids": ["R-X-6", "R-X-7"], "markers": ["rs4072037"], "values": {"rsid": "rs4072037", "chr38": "1", "pos38": 155192276, "pos37": 155162067, "ensembl_alleles": ["C", "A", "G", "T"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "higher", "trait": "serum magnesium", "records": [{"pmid": "20700443", "gcst": "GCST000756", "cluster": "separate cohort (PMID 20700443)", "reported_allele": "C", "effect": "0.01 mmol/L decrease", "p": 2e-36, "risk_allele_frequency": "0.46", "curated_allele_is": "higher"}, {"pmid": "26058915", "gcst": "GCST002933", "cluster": "separate cohort (PMID 26058915)", "reported_allele": "C", "effect": "0.012 mmol/L decrease", "p": 9e-12, "risk_allele_frequency": "0.32", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs2229738-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2229738 page 0; studies/GCST90301960, GCST90501222, GCST90092932; Ensembl variation batch response key rs2229738", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs2229738 in 2 independent clusters (Nightingale-33cohort-noUKB, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr11:68794860), allele T is associated with lower omega-3 share of total blood fatty acids in every cited record (PMID 38448586 GCST90301960: reported T, 0.1637 unit decrease, P 4e-109; PMID 41044249 GCST90501222: reported T, 0.16 % decrease, P <1e-300; PMID 35213538 GCST90092932: reported C, 0.147282 unit increase, P 2e-77). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=V, GSA v2=V, GSA v3=N, OE24=A.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-23", "R-X-24", "R-X-25", "R-X-26"], "cross_source_retrieval_ids": ["R-X-6", "R-X-7"], "markers": ["rs2229738"], "values": {"rsid": "rs2229738", "chr38": "11", "pos38": 68794860, "pos37": 68562328, "ensembl_alleles": ["C", "G", "T"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "lower", "trait": "omega-3 share of total blood fatty acids", "records": [{"pmid": "38448586", "gcst": "GCST90301960", "cluster": "Nightingale-33cohort-noUKB", "reported_allele": "T", "effect": "0.1637 unit decrease", "p": 4e-109, "risk_allele_frequency": "0.1086", "curated_allele_is": "lower"}, {"pmid": "41044249", "gcst": "GCST90501222", "cluster": "UK Biobank-derived", "reported_allele": "T", "effect": "0.16 % decrease", "p": 0.0, "risk_allele_frequency": "NR", "curated_allele_is": "lower"}, {"pmid": "35213538", "gcst": "GCST90092932", "cluster": "UK Biobank-derived", "reported_allele": "C", "effect": "0.147282 unit increase", "p": 2e-77, "risk_allele_frequency": "0.933986", "curated_allele_is": "lower"}], "manifest_codes": {"GSA v1": "V", "GSA v2": "V", "GSA v3": "N", "OE24": "A"}}}
{"id": "C-X-rs10761659-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs10761659 page 0; studies/GCST003043, GCST001725, GCST000879, GCST011501; Ensembl variation batch response key rs10761659", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs10761659 in 2 independent clusters (IIBDGC, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr10:62685804), allele G is associated with higher inflammatory bowel disease (Crohn’s disease / IBD) odds in every cited record (PMID 26192919 GCST003043: reported G, OR 1.166, P 5e-53; PMID 23128233 GCST001725: reported G, OR 1.166 (1.134-1.2), P 6e-46; PMID 21102463 GCST000879: reported G, OR 1.23 (1.18-1.29), P 4e-22; PMID 33608531 GCST011501: reported A, OR 0.89, P 1e-11). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-27", "R-X-28", "R-X-29", "R-X-30", "R-X-31"], "cross_source_retrieval_ids": ["R-X-19", "R-X-20"], "markers": ["rs10761659"], "values": {"rsid": "rs10761659", "chr38": "10", "pos38": 62685804, "pos37": 64445564, "ensembl_alleles": ["A", "C", "G"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "G", "effect_direction": "higher", "trait": "inflammatory bowel disease (Crohn’s disease / IBD) odds", "records": [{"pmid": "26192919", "gcst": "GCST003043", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.166", "p": 5e-53, "risk_allele_frequency": "0.54", "curated_allele_is": "higher"}, {"pmid": "23128233", "gcst": "GCST001725", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.166 (1.134-1.2)", "p": 6.0000000000000005e-46, "risk_allele_frequency": "0.543", "curated_allele_is": "higher"}, {"pmid": "21102463", "gcst": "GCST000879", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.23 (1.18-1.29)", "p": 4e-22, "risk_allele_frequency": "0.538", "curated_allele_is": "higher"}, {"pmid": "33608531", "gcst": "GCST011501", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "OR 0.89", "p": 1e-11, "risk_allele_frequency": "0.46", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs2836878-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2836878 page 0; studies/GCST003045, GCST001725, GCST000964, GCST011501, GCST90454275; Ensembl variation batch response key rs2836878", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs2836878 in 2 independent clusters (IIBDGC, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr21:39093608), allele G is associated with higher ulcerative colitis / IBD odds in every cited record (PMID 26192919 GCST003045: reported G, OR 1.253, P 7e-53; PMID 23128233 GCST001725: reported G, OR 1.18 (1.142-1.219), P 5e-48; PMID 21297633 GCST000964: reported G, OR 1.25 (1.2-1.32), P 2e-22; PMID 33608531 GCST011501: reported G, OR 1.21, P 2e-21; PMID 37002690 GCST90454275: reported A, OR 0.8, P 2e-16). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-32", "R-X-33", "R-X-29", "R-X-34", "R-X-31", "R-X-35"], "cross_source_retrieval_ids": ["R-X-6", "R-X-7"], "markers": ["rs2836878"], "values": {"rsid": "rs2836878", "chr38": "21", "pos38": 39093608, "pos37": 40465534, "ensembl_alleles": ["G", "A"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "G", "effect_direction": "higher", "trait": "ulcerative colitis / IBD odds", "records": [{"pmid": "26192919", "gcst": "GCST003045", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.253", "p": 7e-53, "risk_allele_frequency": "0.73", "curated_allele_is": "higher"}, {"pmid": "23128233", "gcst": "GCST001725", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.18 (1.142-1.219)", "p": 5e-48, "risk_allele_frequency": "0.733", "curated_allele_is": "higher"}, {"pmid": "21297633", "gcst": "GCST000964", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.25 (1.2-1.32)", "p": 2e-22, "risk_allele_frequency": "0.74", "curated_allele_is": "higher"}, {"pmid": "33608531", "gcst": "GCST011501", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "OR 1.21", "p": 2e-21, "risk_allele_frequency": "0.73", "curated_allele_is": "higher"}, {"pmid": "37002690", "gcst": "GCST90454275", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "OR 0.8", "p": 2e-16, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs6017342-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs6017342 page 0; studies/GCST001728, GCST000964, GCST011501, GCST90454275; Ensembl variation batch response key rs6017342", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs6017342 in 2 independent clusters (IIBDGC, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'C'] (GRCh38 chr20:44436388), allele C is associated with higher ulcerative colitis odds in every cited record (PMID 23128233 GCST001728: reported C, OR 1.228 (1.185-1.273), P 1e-43; PMID 21297633 GCST000964: reported C, OR 1.2 (1.15-1.26), P 1e-20; PMID 33608531 GCST011501: reported A, OR 0.88, P 2e-14; PMID 37002690 GCST90454275: reported A, OR 0.87, P 2e-9). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-36", "R-X-37", "R-X-34", "R-X-31", "R-X-35"], "cross_source_retrieval_ids": ["R-X-38", "R-X-39"], "markers": ["rs6017342"], "values": {"rsid": "rs6017342", "chr38": "20", "pos38": 44436388, "pos37": 43065028, "ensembl_alleles": ["A", "C", "G", "T"], "forward_set_ge_0_001": ["A", "C"], "curated_effect_allele": "C", "effect_direction": "higher", "trait": "ulcerative colitis odds", "records": [{"pmid": "23128233", "gcst": "GCST001728", "cluster": "IIBDGC", "reported_allele": "C", "effect": "OR 1.228 (1.185-1.273)", "p": 1e-43, "risk_allele_frequency": "0.53", "curated_allele_is": "higher"}, {"pmid": "21297633", "gcst": "GCST000964", "cluster": "IIBDGC", "reported_allele": "C", "effect": "OR 1.2 (1.15-1.26)", "p": 1e-20, "risk_allele_frequency": "0.54", "curated_allele_is": "higher"}, {"pmid": "33608531", "gcst": "GCST011501", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "OR 0.88", "p": 2e-14, "risk_allele_frequency": "0.48", "curated_allele_is": "higher"}, {"pmid": "37002690", "gcst": "GCST90454275", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "OR 0.87", "p": 2e-09, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs6426833-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs6426833 page 0; studies/GCST001728, GCST000964, GCST90454275, GCST90480319; Ensembl variation batch response key rs6426833", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs6426833 in 3 independent clusters (IIBDGC, UK Biobank-derived, separate cohort (PMID 39024449)); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr1:19845367), allele A is associated with higher ulcerative colitis odds in every cited record (PMID 23128233 GCST001728: reported A, OR 1.265 (1.221-1.31), P 2e-68; PMID 21297633 GCST000964: reported A, OR 1.3 (1.25-1.35), P 4e-35; PMID 37002690 GCST90454275: reported G, OR 0.85, P 7e-12; PMID 39024449 GCST90480319: reported G, 0.1318 unit decrease, P 5e-13). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-40", "R-X-37", "R-X-34", "R-X-35", "R-X-41"], "cross_source_retrieval_ids": ["R-X-38", "R-X-39"], "markers": ["rs6426833"], "values": {"rsid": "rs6426833", "chr38": "1", "pos38": 19845367, "pos37": 20171860, "ensembl_alleles": ["G", "A", "C", "T"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "A", "effect_direction": "higher", "trait": "ulcerative colitis odds", "records": [{"pmid": "23128233", "gcst": "GCST001728", "cluster": "IIBDGC", "reported_allele": "A", "effect": "OR 1.265 (1.221-1.31)", "p": 2e-68, "risk_allele_frequency": "0.542", "curated_allele_is": "higher"}, {"pmid": "21297633", "gcst": "GCST000964", "cluster": "IIBDGC", "reported_allele": "A", "effect": "OR 1.3 (1.25-1.35)", "p": 4e-35, "risk_allele_frequency": "0.54", "curated_allele_is": "higher"}, {"pmid": "37002690", "gcst": "GCST90454275", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "OR 0.85", "p": 7e-12, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}, {"pmid": "39024449", "gcst": "GCST90480319", "cluster": "separate cohort (PMID 39024449)", "reported_allele": "G", "effect": "0.1318 unit decrease", "p": 5e-13, "risk_allele_frequency": "0.4789", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs3764147-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs3764147 page 0; studies/GCST001729, GCST000207, GCST000879, GCST90319897; Ensembl variation batch response key rs3764147", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs3764147 in 2 independent clusters (IIBDGC, separate cohort (PMID 37523193)); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr13:43883789), allele G is associated with higher Crohn’s disease odds in every cited record (PMID 23128233 GCST001729: reported G, OR 1.155 (1.112-1.199), P 2e-21; PMID 18587394 GCST000207: reported G, OR 1.25, P 2e-13; PMID 21102463 GCST000879: reported G, OR 1.17 (1.12-1.23), P 1e-10; PMID 37523193 GCST90319897: reported G, OR 1.25 (1.16-1.34), P 4e-10). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-42", "R-X-43", "R-X-44", "R-X-30", "R-X-45"], "cross_source_retrieval_ids": ["R-X-46", "R-X-47"], "markers": ["rs3764147"], "values": {"rsid": "rs3764147", "chr38": "13", "pos38": 43883789, "pos37": 44457925, "ensembl_alleles": ["A", "G"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "G", "effect_direction": "higher", "trait": "Crohn’s disease odds", "records": [{"pmid": "23128233", "gcst": "GCST001729", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.155 (1.112-1.199)", "p": 2e-21, "risk_allele_frequency": "0.248", "curated_allele_is": "higher"}, {"pmid": "18587394", "gcst": "GCST000207", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.25", "p": 2e-13, "risk_allele_frequency": "0.22", "curated_allele_is": "higher"}, {"pmid": "21102463", "gcst": "GCST000879", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.17 (1.12-1.23)", "p": 1e-10, "risk_allele_frequency": "0.245", "curated_allele_is": "higher"}, {"pmid": "37523193", "gcst": "GCST90319897", "cluster": "separate cohort (PMID 37523193)", "reported_allele": "G", "effect": "OR 1.25 (1.16-1.34)", "p": 4e-10, "risk_allele_frequency": "0.348", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs2816958-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2816958 page 0; studies/GCST003045, GCST001728, GCST90454275; Ensembl variation batch response key rs2816958", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs2816958 in 2 independent clusters (IIBDGC, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr1:200132792), allele G is associated with higher ulcerative colitis odds in every cited record (PMID 26192919 GCST003045: reported G, OR 1.198, P 1e-18; PMID 23128233 GCST001728: reported G, OR 1.23 (1.161-1.302), P 2e-17; PMID 37002690 GCST90454275: reported A, OR 0.78, P 1e-9). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-48", "R-X-33", "R-X-37", "R-X-35"], "cross_source_retrieval_ids": ["R-X-49", "R-X-50"], "markers": ["rs2816958"], "values": {"rsid": "rs2816958", "chr38": "1", "pos38": 200132792, "pos37": 200101920, "ensembl_alleles": ["A", "G"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "G", "effect_direction": "higher", "trait": "ulcerative colitis odds", "records": [{"pmid": "26192919", "gcst": "GCST003045", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.198", "p": 1e-18, "risk_allele_frequency": "0.89", "curated_allele_is": "higher"}, {"pmid": "23128233", "gcst": "GCST001728", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.23 (1.161-1.302)", "p": 2e-17, "risk_allele_frequency": "0.887", "curated_allele_is": "higher"}, {"pmid": "37002690", "gcst": "GCST90454275", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "OR 0.78", "p": 1e-09, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs7609897-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs7609897 page 0; studies/GCST006479, GCST008257; Ensembl variation batch response key rs7609897", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs7609897 in 2 independent clusters (UK Biobank-derived, separate cohort (PMID 28585551)); after strand-aware alignment against the Ensembl forward allele set ['G', 'T'] (GRCh38 chr3:15461174), allele G is associated with higher diverticular disease odds in every cited record (PMID 30177863 GCST006479: reported T, 0.0059783 unit decrease, P 3e-18; PMID 28585551 GCST008257: reported G, OR 1.149 (1.1-1.2), P 2e-10). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-51", "R-X-52", "R-X-53"], "cross_source_retrieval_ids": ["R-X-54", "R-X-55"], "markers": ["rs7609897"], "values": {"rsid": "rs7609897", "chr38": "3", "pos38": 15461174, "pos37": 15502681, "ensembl_alleles": ["G", "C", "T"], "forward_set_ge_0_001": ["G", "T"], "curated_effect_allele": "G", "effect_direction": "higher", "trait": "diverticular disease odds", "records": [{"pmid": "30177863", "gcst": "GCST006479", "cluster": "UK Biobank-derived", "reported_allele": "T", "effect": "0.0059783 unit decrease", "p": 3.0000000000000002e-18, "risk_allele_frequency": "0.214190295958241", "curated_allele_is": "higher"}, {"pmid": "28585551", "gcst": "GCST008257", "cluster": "separate cohort (PMID 28585551)", "reported_allele": "G", "effect": "OR 1.149 (1.1-1.2)", "p": 2e-10, "risk_allele_frequency": "0.753", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs11559024-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs11559024 page 0; studies/GCST90476413, GCST010070; Ensembl variation batch response key rs11559024", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs11559024 in 2 independent clusters (separate cohort (PMID 26838040), separate cohort (PMID 39024449)); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr19:45317925), allele C is associated with lower serum creatine kinase in every cited record (PMID 39024449 GCST90476413: reported T, 0.6024 unit increase, P 5e-216; PMID 26838040 GCST010070: reported C, 0.446 unit decrease, P 2e-115). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-56", "R-X-57", "R-X-58"], "cross_source_retrieval_ids": ["R-X-59", "R-X-60"], "markers": ["rs11559024"], "values": {"rsid": "rs11559024", "chr38": "19", "pos38": 45317925, "pos37": 45821183, "ensembl_alleles": ["T", "C"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "C", "effect_direction": "lower", "trait": "serum creatine kinase", "records": [{"pmid": "39024449", "gcst": "GCST90476413", "cluster": "separate cohort (PMID 39024449)", "reported_allele": "T", "effect": "0.6024 unit increase", "p": 5e-216, "risk_allele_frequency": "0.9838", "curated_allele_is": "lower"}, {"pmid": "26838040", "gcst": "GCST010070", "cluster": "separate cohort (PMID 26838040)", "reported_allele": "C", "effect": "0.446 unit decrease", "p": 2e-115, "risk_allele_frequency": "0.0215", "curated_allele_is": "lower"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs61751507-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs61751507 page 0; studies/GCST90480709, GCST010070; Ensembl variation batch response key rs61751507", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs61751507 in 2 independent clusters (separate cohort (PMID 26838040), separate cohort (PMID 39024449)); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr10:100069757), allele T is associated with lower serum creatine kinase in every cited record (PMID 39024449 GCST90480709: reported C, 0.1052 unit increase, P 7e-22; PMID 26838040 GCST010070: reported T, 0.091 unit decrease, P 5e-11). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-61", "R-X-62", "R-X-58"], "cross_source_retrieval_ids": ["R-X-38", "R-X-39"], "markers": ["rs61751507"], "values": {"rsid": "rs61751507", "chr38": "10", "pos38": 100069757, "pos37": 101829514, "ensembl_alleles": ["C", "T"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "lower", "trait": "serum creatine kinase", "records": [{"pmid": "39024449", "gcst": "GCST90480709", "cluster": "separate cohort (PMID 39024449)", "reported_allele": "C", "effect": "0.1052 unit increase", "p": 7e-22, "risk_allele_frequency": "0.9602", "curated_allele_is": "lower"}, {"pmid": "26838040", "gcst": "GCST010070", "cluster": "separate cohort (PMID 26838040)", "reported_allele": "T", "effect": "0.091 unit decrease", "p": 4.9999999999999995e-11, "risk_allele_frequency": "0.0406", "curated_allele_is": "lower"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs884205-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs884205 page 0; studies/GCST001482, GCST000494, GCST006979, GCST006288; Ensembl variation batch response key rs884205", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs884205 in 2 independent clusters (GEFOS, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'C'] (GRCh38 chr18:62387624), allele A is associated with lower bone mineral density in every cited record (PMID 22504420 GCST001482: reported A, 0.05 unit decrease, P 2e-17; PMID 19801982 GCST000494: reported A, 0.08 s.d. decrease, P 9e-9; PMID 30598549 GCST006979: reported A, 0.0277399 unit decrease, P 6e-38; PMID 28869591 GCST006288: reported A, 0.0331999 unit decrease, P 1e-18). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-63", "R-X-64", "R-X-65", "R-X-66", "R-X-67"], "cross_source_retrieval_ids": ["R-X-68", "R-X-69"], "markers": ["rs884205"], "values": {"rsid": "rs884205", "chr38": "18", "pos38": 62387624, "pos37": 60054857, "ensembl_alleles": ["A", "C", "T"], "forward_set_ge_0_001": ["A", "C"], "curated_effect_allele": "A", "effect_direction": "lower", "trait": "bone mineral density", "records": [{"pmid": "22504420", "gcst": "GCST001482", "cluster": "GEFOS", "reported_allele": "A", "effect": "0.05 unit decrease", "p": 2e-17, "risk_allele_frequency": "0.27", "curated_allele_is": "lower"}, {"pmid": "19801982", "gcst": "GCST000494", "cluster": "GEFOS", "reported_allele": "A", "effect": "0.08 s.d. decrease", "p": 9.000000000000001e-09, "risk_allele_frequency": "0.27", "curated_allele_is": "lower"}, {"pmid": "30598549", "gcst": "GCST006979", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "0.0277399 unit decrease", "p": 6e-38, "risk_allele_frequency": "0.2495", "curated_allele_is": "lower"}, {"pmid": "28869591", "gcst": "GCST006288", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "0.0331999 unit decrease", "p": 1e-18, "risk_allele_frequency": "0.249016", "curated_allele_is": "lower"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs1878526-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs1878526 page 0; studies/GCST001482, GCST006979, GCST006288, GCST90726625; Ensembl variation batch response key rs1878526", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs1878526 in 2 independent clusters (GEFOS, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr2:118281022), allele A is associated with higher bone mineral density in every cited record (PMID 22504420 GCST001482: reported A, 0.04 unit increase, P 1e-10; PMID 30598549 GCST006979: reported G, 0.0456913 unit decrease, P 9e-71; PMID 28869591 GCST006288: reported G, 0.0644874 unit decrease, P 6e-64; PMID 42432248 GCST90726625: reported G, 0.06 unit decrease, P 1e-201). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-70", "R-X-64", "R-X-66", "R-X-67", "R-X-71"], "cross_source_retrieval_ids": ["R-X-49", "R-X-50"], "markers": ["rs1878526"], "values": {"rsid": "rs1878526", "chr38": "2", "pos38": 118281022, "pos37": 119038598, "ensembl_alleles": ["G", "A"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "A", "effect_direction": "higher", "trait": "bone mineral density", "records": [{"pmid": "22504420", "gcst": "GCST001482", "cluster": "GEFOS", "reported_allele": "A", "effect": "0.04 unit increase", "p": 1e-10, "risk_allele_frequency": "0.22", "curated_allele_is": "higher"}, {"pmid": "30598549", "gcst": "GCST006979", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "0.0456913 unit decrease", "p": 8.999999999999999e-71, "risk_allele_frequency": "0.782523", "curated_allele_is": "higher"}, {"pmid": "28869591", "gcst": "GCST006288", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "0.0644874 unit decrease", "p": 6e-64, "risk_allele_frequency": "0.780953", "curated_allele_is": "higher"}, {"pmid": "42432248", "gcst": "GCST90726625", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "0.06 unit decrease", "p": 1e-201, "risk_allele_frequency": "0.78", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs17280293-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs17280293 page 0; studies/GCST007431, GCST90244094, GCST90705069; Ensembl variation batch response key rs17280293", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs17280293 in 2 independent clusters (UK Biobank-derived, separate cohort (PMID 41565855)); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr6:142367832), allele G is associated with higher FEV1/FVC ratio in every cited record (PMID 30804560 GCST007431: reported A, 0.1803 unit decrease, P 2e-131; PMID 36914875 GCST90244094: reported A, 19.259 z score decrease, P 1e-82; PMID 41565855 GCST90705069: reported G, 0.0931 unit increase, P 1e-11). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=V, GSA v2=V, GSA v3=V, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-72", "R-X-73", "R-X-74", "R-X-75"], "cross_source_retrieval_ids": ["R-X-49", "R-X-76"], "markers": ["rs17280293"], "values": {"rsid": "rs17280293", "chr38": "6", "pos38": 142367832, "pos37": 142688969, "ensembl_alleles": ["A", "G"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "G", "effect_direction": "higher", "trait": "FEV1/FVC ratio", "records": [{"pmid": "30804560", "gcst": "GCST007431", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "0.1803 unit decrease", "p": 2e-131, "risk_allele_frequency": "0.973", "curated_allele_is": "higher"}, {"pmid": "36914875", "gcst": "GCST90244094", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "19.259 z score decrease", "p": 1e-82, "risk_allele_frequency": "0.973", "curated_allele_is": "higher"}, {"pmid": "41565855", "gcst": "GCST90705069", "cluster": "separate cohort (PMID 41565855)", "reported_allele": "G", "effect": "0.0931 unit increase", "p": 1e-11, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "V", "GSA v2": "V", "GSA v3": "V", "OE24": "N"}}}
{"id": "C-X-rs1529672-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs1529672 page 0; studies/GCST007431, GCST90244094, GCST001248; Ensembl variation batch response key rs1529672", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs1529672 in 2 independent clusters (UK Biobank-derived, separate cohort (PMID 21946350)); after strand-aware alignment against the Ensembl forward allele set ['A', 'C'] (GRCh38 chr3:25479091), allele A is associated with higher FEV1/FVC ratio in every cited record (PMID 30804560 GCST007431: reported A, 0.0423 unit increase, P 2e-41; PMID 36914875 GCST90244094: reported A, 14.928 z score increase, P 2e-50; PMID 21946350 GCST001248: reported C, 0.048 unit decrease, P 4e-14). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-77", "R-X-73", "R-X-74", "R-X-78"], "cross_source_retrieval_ids": ["R-X-49", "R-X-76"], "markers": ["rs1529672"], "values": {"rsid": "rs1529672", "chr38": "3", "pos38": 25479091, "pos37": 25520582, "ensembl_alleles": ["C", "A", "G", "T"], "forward_set_ge_0_001": ["A", "C"], "curated_effect_allele": "A", "effect_direction": "higher", "trait": "FEV1/FVC ratio", "records": [{"pmid": "30804560", "gcst": "GCST007431", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "0.0423 unit increase", "p": 2e-41, "risk_allele_frequency": "0.1736", "curated_allele_is": "higher"}, {"pmid": "36914875", "gcst": "GCST90244094", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "14.928 z score increase", "p": 2e-50, "risk_allele_frequency": "0.199", "curated_allele_is": "higher"}, {"pmid": "21946350", "gcst": "GCST001248", "cluster": "separate cohort (PMID 21946350)", "reported_allele": "C", "effect": "0.048 unit decrease", "p": 4e-14, "risk_allele_frequency": "0.83", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs2571445-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2571445 page 0; studies/GCST000544, GCST004183, GCST007432, GCST90244092; Ensembl variation batch response key rs2571445", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs2571445 in 2 independent clusters (UK Biobank-derived, separate cohort (PMID 20010834)); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr2:217818431), allele G is associated with higher FEV1 in every cited record (PMID 20010834 GCST000544: reported G, 0.035 s.d. increase, P 1e-12; PMID 28166213 GCST004183: reported G, 0.043 unit increase, P 2e-10; PMID 30804560 GCST007432: reported A, 0.0285 unit decrease, P 7e-33; PMID 36914875 GCST90244092: reported A, 14.722 z score decrease, P 5e-49). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=-, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-79", "R-X-80", "R-X-81", "R-X-82", "R-X-83"], "cross_source_retrieval_ids": ["R-X-49", "R-X-50"], "markers": ["rs2571445"], "values": {"rsid": "rs2571445", "chr38": "2", "pos38": 217818431, "pos37": 218683154, "ensembl_alleles": ["A", "G", "T"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "G", "effect_direction": "higher", "trait": "FEV1", "records": [{"pmid": "20010834", "gcst": "GCST000544", "cluster": "separate cohort (PMID 20010834)", "reported_allele": "G", "effect": "0.035 s.d. increase", "p": 1e-12, "risk_allele_frequency": "0.60", "curated_allele_is": "higher"}, {"pmid": "28166213", "gcst": "GCST004183", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "0.043 unit increase", "p": 2e-10, "risk_allele_frequency": "0.6", "curated_allele_is": "higher"}, {"pmid": "30804560", "gcst": "GCST007432", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "0.0285 unit decrease", "p": 7e-33, "risk_allele_frequency": "0.3971", "curated_allele_is": "higher"}, {"pmid": "36914875", "gcst": "GCST90244092", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "14.722 z score decrease", "p": 5e-49, "risk_allele_frequency": "0.391", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "-", "OE24": "N"}}}
{"id": "C-X-rs1059513-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs1059513 page 0; studies/GCST002084, GCST001316, GCST005038, GCST006408; Ensembl variation batch response key rs1059513", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs1059513 in 3 independent clusters (UK Biobank-derived, separate cohort (PMID 22075330), separate cohort (PMID 23817571)); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr12:57095926), allele T is associated with higher allergic sensitization / allergic disease odds in every cited record (PMID 23817571 GCST002084: reported T, OR 1.3 (1.21-1.39), P 1e-14; PMID 22075330 GCST001316: reported C, 0.12 unit decrease, P 2e-12; PMID 29083406 GCST005038: reported T, OR 1.084 (1.07-1.1), P 1e-22; PMID 30013184 GCST006408: reported T, OR 1.266 (1.18-1.37), P 1e-9). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-84", "R-X-85", "R-X-86", "R-X-87", "R-X-88"], "cross_source_retrieval_ids": ["R-X-59", "R-X-89"], "markers": ["rs1059513"], "values": {"rsid": "rs1059513", "chr38": "12", "pos38": 57095926, "pos37": 57489709, "ensembl_alleles": ["T", "C"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "higher", "trait": "allergic sensitization / allergic disease odds", "records": [{"pmid": "23817571", "gcst": "GCST002084", "cluster": "separate cohort (PMID 23817571)", "reported_allele": "T", "effect": "OR 1.3 (1.21-1.39)", "p": 1e-14, "risk_allele_frequency": "0.9", "curated_allele_is": "higher"}, {"pmid": "22075330", "gcst": "GCST001316", "cluster": "separate cohort (PMID 22075330)", "reported_allele": "C", "effect": "0.12 unit decrease", "p": 2e-12, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}, {"pmid": "29083406", "gcst": "GCST005038", "cluster": "UK Biobank-derived", "reported_allele": "T", "effect": "OR 1.084 (1.07-1.1)", "p": 1e-22, "risk_allele_frequency": "0.89", "curated_allele_is": "higher"}, {"pmid": "30013184", "gcst": "GCST006408", "cluster": "separate cohort (PMID 30013184)", "reported_allele": "T", "effect": "OR 1.266 (1.18-1.37)", "p": 1e-09, "risk_allele_frequency": "0.9", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs2155219-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2155219 page 0; studies/GCST002083, GCST002084, GCST001303; Ensembl variation batch response key rs2155219", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs2155219 in 3 independent clusters (23andMe, separate cohort (PMID 22036096), separate cohort (PMID 23817571)); after strand-aware alignment against the Ensembl forward allele set ['G', 'T'] (GRCh38 chr11:76588150), allele T is associated with higher allergic disease / sensitization odds in every cited record (PMID 23817569 GCST002083: reported T, 0.1081 unit increase, P 2e-19; PMID 23817571 GCST002084: reported T, OR 1.18 (1.13-1.22), P 1e-18; PMID 22036096 GCST001303: reported T, OR 1.22 (1.14-1.31), P 1e-8). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-90", "R-X-91", "R-X-85", "R-X-92"], "cross_source_retrieval_ids": ["R-X-49", "R-X-50"], "markers": ["rs2155219"], "values": {"rsid": "rs2155219", "chr38": "11", "pos38": 76588150, "pos37": 76299194, "ensembl_alleles": ["G", "T"], "forward_set_ge_0_001": ["G", "T"], "curated_effect_allele": "T", "effect_direction": "higher", "trait": "allergic disease / sensitization odds", "records": [{"pmid": "23817569", "gcst": "GCST002083", "cluster": "23andMe", "reported_allele": "T", "effect": "0.1081 unit increase", "p": 2e-19, "risk_allele_frequency": "0.5146", "curated_allele_is": "higher"}, {"pmid": "23817571", "gcst": "GCST002084", "cluster": "separate cohort (PMID 23817571)", "reported_allele": "T", "effect": "OR 1.18 (1.13-1.22)", "p": 1e-18, "risk_allele_frequency": "0.47", "curated_allele_is": "higher"}, {"pmid": "22036096", "gcst": "GCST001303", "cluster": "separate cohort (PMID 22036096)", "reported_allele": "T", "effect": "OR 1.22 (1.14-1.31)", "p": 1e-08, "risk_allele_frequency": "0.47", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs12568930-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs12568930 page 0; studies/GCST001725, GCST003045, GCST011501; Ensembl variation batch response key rs12568930", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs12568930 in 2 independent clusters (IIBDGC, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr1:22375738), allele T is associated with higher inflammatory bowel disease odds in every cited record (PMID 23128233 GCST001725: reported T, OR 1.095 (1.054-1.138), P 1e-17; PMID 26192919 GCST003045: reported A, OR 1.136, P 4e-13; PMID 33608531 GCST011501: reported T, OR 1.14, P 3e-8). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-93", "R-X-29", "R-X-33", "R-X-31"], "cross_source_retrieval_ids": ["R-X-59", "R-X-60"], "markers": ["rs12568930"], "values": {"rsid": "rs12568930", "chr38": "1", "pos38": 22375738, "pos37": 22702231, "ensembl_alleles": ["T", "C"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "T", "effect_direction": "higher", "trait": "inflammatory bowel disease odds", "records": [{"pmid": "23128233", "gcst": "GCST001725", "cluster": "IIBDGC", "reported_allele": "T", "effect": "OR 1.095 (1.054-1.138)", "p": 1e-17, "risk_allele_frequency": "0.821", "curated_allele_is": "higher"}, {"pmid": "26192919", "gcst": "GCST003045", "cluster": "IIBDGC", "reported_allele": "A", "effect": "OR 1.136", "p": 4e-13, "risk_allele_frequency": "0.84", "curated_allele_is": "higher"}, {"pmid": "33608531", "gcst": "GCST011501", "cluster": "UK Biobank-derived", "reported_allele": "T", "effect": "OR 1.14", "p": 3.0000000000000004e-08, "risk_allele_frequency": "0.82", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs12720356-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs12720356 page 0; studies/GCST003043, GCST000879, GCST011501; Ensembl variation batch response key rs12720356", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs12720356 in 2 independent clusters (IIBDGC, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'C'] (GRCh38 chr19:10359299), allele C is associated with higher inflammatory bowel disease odds in every cited record (PMID 26192919 GCST003043: reported C, OR 1.16 (1.12-1.2), P 4e-16; PMID 21102463 GCST000879: reported G, OR 1.12 (1.06-1.19), P 1e-12; PMID 33608531 GCST011501: reported A, OR 0.86, P 2e-8). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-94", "R-X-28", "R-X-30", "R-X-31"], "cross_source_retrieval_ids": ["R-X-59", "R-X-60"], "markers": ["rs12720356"], "values": {"rsid": "rs12720356", "chr38": "19", "pos38": 10359299, "pos37": 10469975, "ensembl_alleles": ["A", "C", "G"], "forward_set_ge_0_001": ["A", "C"], "curated_effect_allele": "C", "effect_direction": "higher", "trait": "inflammatory bowel disease odds", "records": [{"pmid": "26192919", "gcst": "GCST003043", "cluster": "IIBDGC", "reported_allele": "C", "effect": "OR 1.16 (1.12-1.2)", "p": 4e-16, "risk_allele_frequency": "0.08572", "curated_allele_is": "higher"}, {"pmid": "21102463", "gcst": "GCST000879", "cluster": "IIBDGC", "reported_allele": "G", "effect": "OR 1.12 (1.06-1.19)", "p": 1e-12, "risk_allele_frequency": "0.084", "curated_allele_is": "higher"}, {"pmid": "33608531", "gcst": "GCST011501", "cluster": "UK Biobank-derived", "reported_allele": "A", "effect": "OR 0.86", "p": 2e-08, "risk_allele_frequency": "0.9", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs3024493-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs3024493 page 0; studies/GCST000623, GCST90018933, GCST90996212; Ensembl variation batch response key rs3024493", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs3024493 in 2 independent clusters (IIBDGC, UK Biobank/FinnGen-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'C'] (GRCh38 chr1:206770623), allele A is associated with higher ulcerative colitis odds in every cited record (PMID 20228798 GCST000623: reported T, OR 1.35 (1.22-1.5), P 1e-12; PMID 34594039 GCST90018933: reported A, 0.1847 unit increase, P 1e-11; PMID 42355477 GCST90996212: reported A, 0.255784 unit increase, P 1e-31). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-95", "R-X-96", "R-X-97", "R-X-98"], "cross_source_retrieval_ids": ["R-X-49", "R-X-99"], "markers": ["rs3024493"], "values": {"rsid": "rs3024493", "chr38": "1", "pos38": 206770623, "pos37": 206943968, "ensembl_alleles": ["C", "A", "T"], "forward_set_ge_0_001": ["A", "C"], "curated_effect_allele": "A", "effect_direction": "higher", "trait": "ulcerative colitis odds", "records": [{"pmid": "20228798", "gcst": "GCST000623", "cluster": "IIBDGC", "reported_allele": "T", "effect": "OR 1.35 (1.22-1.5)", "p": 1e-12, "risk_allele_frequency": "0.16", "curated_allele_is": "higher"}, {"pmid": "34594039", "gcst": "GCST90018933", "cluster": "UK Biobank/FinnGen-derived", "reported_allele": "A", "effect": "0.1847 unit increase", "p": 1e-11, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}, {"pmid": "42355477", "gcst": "GCST90996212", "cluster": "UK Biobank/FinnGen-derived", "reported_allele": "A", "effect": "0.255784 unit increase", "p": 1e-31, "risk_allele_frequency": "0.1562", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}}}
{"id": "C-X-rs16940186-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs16940186 page 0; studies/GCST90996212, GCST001938; Ensembl variation batch response key rs16940186", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs16940186 in 2 independent clusters (UK Biobank/FinnGen-derived, separate cohort (PMID 23511034)); after strand-aware alignment against the Ensembl forward allele set ['C', 'T'] (GRCh38 chr16:85976134), allele C is associated with higher ulcerative colitis odds in every cited record (PMID 42355477 GCST90996212: reported T, 0.18092 unit decrease, P 2e-15; PMID 23511034 GCST001938: reported G, OR 1.56 (1.36-1.8), P 4e-10). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-100", "R-X-98", "R-X-101"], "cross_source_retrieval_ids": ["R-X-49", "R-X-76"], "markers": ["rs16940186"], "values": {"rsid": "rs16940186", "chr38": "16", "pos38": 85976134, "pos37": 86009740, "ensembl_alleles": ["T", "C"], "forward_set_ge_0_001": ["C", "T"], "curated_effect_allele": "C", "effect_direction": "higher", "trait": "ulcerative colitis odds", "records": [{"pmid": "42355477", "gcst": "GCST90996212", "cluster": "UK Biobank/FinnGen-derived", "reported_allele": "T", "effect": "0.18092 unit decrease", "p": 2e-15, "risk_allele_frequency": "0.8545", "curated_allele_is": "higher"}, {"pmid": "23511034", "gcst": "GCST001938", "cluster": "separate cohort (PMID 23511034)", "reported_allele": "G", "effect": "OR 1.56 (1.36-1.8)", "p": 4e-10, "risk_allele_frequency": "0.21", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs7134599-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs7134599 page 0; studies/GCST001725, GCST000964, GCST90018933; Ensembl variation batch response key rs7134599", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs7134599 in 2 independent clusters (IIBDGC, UK Biobank/FinnGen-derived); after strand-aware alignment against the Ensembl forward allele set ['A', 'G'] (GRCh38 chr12:68106295), allele A is associated with higher ulcerative colitis / inflammatory bowel disease odds in every cited record (PMID 23128233 GCST001725: reported A, OR 1.096 (1.064-1.128), P 9e-32; PMID 21297633 GCST000964: reported A, OR 1.19 (1.19-1.24), P 1e-16; PMID 34594039 GCST90018933: reported A, 0.113 unit increase, P 4e-8). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=N, GSA v2=N, GSA v3=N, OE24=N.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-102", "R-X-29", "R-X-34", "R-X-97"], "cross_source_retrieval_ids": ["R-X-54", "R-X-55"], "markers": ["rs7134599"], "values": {"rsid": "rs7134599", "chr38": "12", "pos38": 68106295, "pos37": 68500075, "ensembl_alleles": ["G", "A"], "forward_set_ge_0_001": ["A", "G"], "curated_effect_allele": "A", "effect_direction": "higher", "trait": "ulcerative colitis / inflammatory bowel disease odds", "records": [{"pmid": "23128233", "gcst": "GCST001725", "cluster": "IIBDGC", "reported_allele": "A", "effect": "OR 1.096 (1.064-1.128)", "p": 9e-32, "risk_allele_frequency": "0.378", "curated_allele_is": "higher"}, {"pmid": "21297633", "gcst": "GCST000964", "cluster": "IIBDGC", "reported_allele": "A", "effect": "OR 1.19 (1.19-1.24)", "p": 1e-16, "risk_allele_frequency": "0.39", "curated_allele_is": "higher"}, {"pmid": "34594039", "gcst": "GCST90018933", "cluster": "UK Biobank/FinnGen-derived", "reported_allele": "A", "effect": "0.113 unit increase", "p": 4e-08, "risk_allele_frequency": "NR", "curated_allele_is": "higher"}], "manifest_codes": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}}}
{"id": "C-X-rs118115924-EVIDENCE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs118115924 page 0; studies/GCST006979, GCST006288, GCST005348, GCST90726625; Ensembl variation batch response key rs118115924", "statement": "GWAS Catalog V2 holds genome-wide-significant records for rs118115924 in 2 independent clusters (GEFOS, UK Biobank-derived); after strand-aware alignment against the Ensembl forward allele set ['G', 'T'] (GRCh38 chr12:48985754), allele T is associated with lower bone mineral density in every cited record (PMID 30598549 GCST006979: reported G, 0.221785 unit increase, P 8e-144; PMID 28869591 GCST006288: reported G, 0.186451 unit increase, P 3e-36; PMID 29304378 GCST005348: reported T, 0.2822 unit decrease, P 7e-21; PMID 42432248 GCST90726625: reported G, 0.2 unit increase, P 6e-132). The site is not palindromic once alleles below 0.001 are discarded. Manifest membership (name/alias/variant-probe codes, GSA v1/v2/v3/OE24): GSA v1=V, GSA v2=V, GSA v3=V, OE24=-.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-103", "R-X-66", "R-X-67", "R-X-104", "R-X-71"], "cross_source_retrieval_ids": ["R-X-59", "R-X-60"], "markers": ["rs118115924"], "values": {"rsid": "rs118115924", "chr38": "12", "pos38": 48985754, "pos37": 49379537, "ensembl_alleles": ["G", "A", "T"], "forward_set_ge_0_001": ["G", "T"], "curated_effect_allele": "T", "effect_direction": "lower", "trait": "bone mineral density", "records": [{"pmid": "30598549", "gcst": "GCST006979", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "0.221785 unit increase", "p": 8e-144, "risk_allele_frequency": "0.98785", "curated_allele_is": "lower"}, {"pmid": "28869591", "gcst": "GCST006288", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "0.186451 unit increase", "p": 2.9999999999999998e-36, "risk_allele_frequency": "0.98816", "curated_allele_is": "lower"}, {"pmid": "29304378", "gcst": "GCST005348", "cluster": "GEFOS", "reported_allele": "T", "effect": "0.2822 unit decrease", "p": 6.999999999999999e-21, "risk_allele_frequency": "0.0139", "curated_allele_is": "lower"}, {"pmid": "42432248", "gcst": "GCST90726625", "cluster": "UK Biobank-derived", "reported_allele": "G", "effect": "0.2 unit increase", "p": 6e-132, "risk_allele_frequency": "0.99", "curated_allele_is": "lower"}], "manifest_codes": {"GSA v1": "V", "GSA v2": "V", "GSA v3": "V", "OE24": "-"}}}
{"id": "C-X-FERREIRA2017-INCLUDES-UKB-23ANDME", "source": "S-X-FERREIRA2017", "locator": "Results, first paragraph on quality control and the set of SNPs analysed", "statement": "Ferreira 2017 states that results were restricted to SNPs present in at least the two largest studies (UK Biobank and 23andMe, combined n = 256,623). Its allergic-disease records therefore contain UK Biobank and 23andMe data, so a later UK Biobank-derived or 23andMe record for the same locus is not an independent replication of it.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-105"], "cross_source_retrieval_ids": [], "markers": ["rs1059513", "rs2155219", "rs1438673"], "values": {"pmid": "29083406", "pmcid": "PMC5989923"}}
{"id": "C-X-KARJALAINEN2024-EXCLUDES-UKB", "source": "S-X-KARJALAINEN2024", "locator": "Results, section 'Associations in UK Biobank'", "statement": "Karjalainen 2024 (Nightingale NMR meta-analysis) tested its lead variants in UK Biobank NMR data 'in an independent population' (up to 115,078 European-ancestry participants), so its discovery meta-analysis does not contain UK Biobank. Its CPT1A rs2229738 record can therefore be counted as a separate cluster from UK Biobank-derived omega-3 records.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-106"], "cross_source_retrieval_ids": [], "markers": ["rs2229738"], "values": {"pmid": "38448586", "pmcid": "PMC10990933"}}
{"id": "C-X-YOUNG2021-REUSES-CHARGE-CALCIUM", "source": "S-GWASCAT-V2", "locator": "associations?rs_id= for rs1570669, rs7336933, rs7481584: records GCST002201 and GCST012398", "statement": "For rs1570669, rs7336933 and rs7481584 the Catalog records of Young 2021 (GCST012398) carry exactly the same P values and effect sizes as O'Seaghdha 2013 (GCST002201): 9e-12 and 0.018 mmol/L decrease; 9e-10 and 0.022; 1e-10 and 0.018. The Young 2021 calcium records therefore reproduce the CHARGE values and are not an independent replication.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-107", "R-X-108", "R-X-109"], "cross_source_retrieval_ids": [], "markers": ["rs1570669", "rs7336933", "rs7481584"], "values": {"records": [{"rsid": "rs1570669", "gcst": "GCST002201", "pmid": "24068962", "p": 9e-12, "beta": "0.018 unit decrease"}, {"rsid": "rs1570669", "gcst": "GCST012398", "pmid": "33887147", "p": 9e-12, "beta": "0.018 mmol/L decrease"}, {"rsid": "rs7336933", "gcst": "GCST002201", "pmid": "24068962", "p": 9e-10, "beta": "0.022 unit decrease"}, {"rsid": "rs7336933", "gcst": "GCST012398", "pmid": "33887147", "p": 9e-10, "beta": "0.022 mmol/L decrease"}, {"rsid": "rs7481584", "gcst": "GCST002201", "pmid": "24068962", "p": 1e-10, "beta": "0.018 unit decrease"}, {"rsid": "rs7481584", "gcst": "GCST012398", "pmid": "33887147", "p": 1e-10, "beta": "0.018 mmol/L decrease"}]}}
{"id": "C-X-STRAND-ALIGNMENT-RS12720356", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs12720356 page 0 (records GCST000879 and GCST003043); Ensembl variation batch, key rs12720356", "statement": "Example of the strand-aware alignment rule: rs12720356 has Ensembl forward alleles A/C/G; the Franke 2010 Catalog record (GCST000879, PMID 21102463) names G as the reported allele with OR 1.12 and a risk-allele frequency of 0.084, which equals the forward C frequency (0.0858 in non-Finnish Europeans), so G is the reverse-strand letter for C and the record supports C as the higher-risk allele, in the same direction as the Liu 2015 record (GCST003043, PMID 26192919; reported C, OR 1.16, frequency 0.0857). Without this rule the same record is misread as discordant.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-94"], "cross_source_retrieval_ids": ["R-X-59"], "markers": ["rs12720356"], "values": {"note": "see section 1.3"}}
{"id": "C-X-MANIFEST-SCAN-2026-12-15", "source": "S-ILLUMINA-GSA-V3", "locator": "Name, Chr and MapInfo columns of the four retained manifests (GSA-24 v1.0, v2.0, v3.0; OmniExpress-24 v1.3), one pass each, for the 29 PROMOTE rsIDs and 620 other candidate rsIDs", "statement": "Manifest membership for the 29 PROMOTE rsIDs (codes N exact name, A alias, V name variant with position and alleles matching, P position plus alleles, - absent): rs2472297 -/N/N/N; rs4410790 N/N/N/-; rs34324219 N/N/N/-; rs3925584 N/N/N/N; rs13146355 N/N/N/-; rs4072037 N/N/N/N; rs2229738 V/V/N/A; rs10761659 N/N/N/-; rs2836878 N/N/N/N; rs6017342 N/N/N/N; rs6426833 N/N/N/N; rs3764147 N/N/N/N; rs2816958 N/N/N/N; rs7609897 N/N/N/-; rs11559024 N/N/N/N; rs61751507 N/N/N/-; rs884205 N/N/N/N; rs1878526 N/N/N/N; rs17280293 V/V/V/N; rs1529672 N/N/N/N; rs2571445 N/N/-/N; rs1059513 N/N/N/N; rs2155219 N/N/N/N; rs12568930 N/N/N/-; rs12720356 N/N/N/N; rs3024493 N/N/N/-; rs16940186 N/N/N/N; rs7134599 N/N/N/N; rs118115924 V/V/V/-. Order is GSA v1, v2, v3, OmniExpress-24. Membership in a base manifest does not prove that a given vendor chip carries the marker; V rows (rs2229738, rs17280293, rs118115924 and others noted in section 2) are probes whose name embeds the rsID.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: manifest_scan.py (python3 -I) over the retained manifest zips", "retrieval_ids": ["R143", "R147", "R148", "R149"], "cross_source_retrieval_ids": [], "markers": ["rs2472297", "rs4410790", "rs34324219", "rs3925584", "rs13146355", "rs4072037", "rs2229738", "rs10761659", "rs2836878", "rs6017342", "rs6426833", "rs3764147", "rs2816958", "rs7609897", "rs11559024", "rs61751507", "rs884205", "rs1878526", "rs17280293", "rs1529672", "rs2571445", "rs1059513", "rs2155219", "rs12568930", "rs12720356", "rs3024493", "rs16940186", "rs7134599", "rs118115924"], "values": {"rs2472297": {"GSA v1": "-", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs4410790": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs34324219": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs3925584": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs13146355": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs4072037": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs2229738": {"GSA v1": "V", "GSA v2": "V", "GSA v3": "N", "OE24": "A"}, "rs10761659": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs2836878": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs6017342": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs6426833": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs3764147": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs2816958": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs7609897": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs11559024": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs61751507": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs884205": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs1878526": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs17280293": {"GSA v1": "V", "GSA v2": "V", "GSA v3": "V", "OE24": "N"}, "rs1529672": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs2571445": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "-", "OE24": "N"}, "rs1059513": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs2155219": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs12568930": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs12720356": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs3024493": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "-"}, "rs16940186": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs7134599": {"GSA v1": "N", "GSA v2": "N", "GSA v3": "N", "OE24": "N"}, "rs118115924": {"GSA v1": "V", "GSA v2": "V", "GSA v3": "V", "OE24": "-"}}}
{"id": "C-X-EXIST-GENELABEL-rs6426749", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs6426749 (mapped_genes); Ensembl overlap/region for chr1:21884980-22884980", "statement": "The existing bone_growth_mineral_density row for rs6426749 is labelled WNT16, but the variant sits at GRCh38 chr1:22384980, where the nearest locus is ZBTB40 (Catalog mapped genes PPIAP34, ZBTB40); WNT4 and ZBTB40 lie within 500 kb, WNT16 (chromosome 7) does not. The row makes no directional claim (effect_direction context_dependent), so the label is a curation defect, not a wrong effect; the label and variant_name should be corrected.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-119"], "cross_source_retrieval_ids": ["R-X-114"], "markers": ["rs6426749"], "values": {"pack_label": "WNT16", "grch38": "chr1:22384980"}}
{"id": "C-X-EXIST-GENELABEL-rs16945612", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs16945612 (mapped_genes); Ensembl overlap/region for chr16:76895075-77895075", "statement": "The existing bone_growth_mineral_density row for rs16945612 is labelled MEF2C, but the variant sits at GRCh38 chr16:77395075, where the nearest locus is ADAMTS18 (Catalog mapped gene ADAMTS18); no MEF2C (chromosome 5) within 500 kb. The row makes no directional claim (effect_direction context_dependent), so the label is a curation defect, not a wrong effect; the label and variant_name should be corrected.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-120"], "cross_source_retrieval_ids": ["R-X-113"], "markers": ["rs16945612"], "values": {"pack_label": "MEF2C", "grch38": "chr16:77395075"}}
{"id": "C-X-EXIST-GENELABEL-rs13204965", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs13204965 (mapped_genes); Ensembl overlap/region for chr6:126345927-127345927", "statement": "The existing bone_growth_mineral_density row for rs13204965 is labelled ESR1, but the variant sits at GRCh38 chr6:126845927, where the nearest locus is RSPO3 region (Catalog mapped genes RPS4XP9, RSPO3; nearest protein-coding gene in the Ensembl window is RSPO3 at 313 kb); no ESR1 within 500 kb. The row makes no directional claim (effect_direction context_dependent), so the label is a curation defect, not a wrong effect; the label and variant_name should be corrected.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-121"], "cross_source_retrieval_ids": ["R-X-112"], "markers": ["rs13204965"], "values": {"pack_label": "ESR1", "grch38": "chr6:126845927"}}
{"id": "C-X-EXIST-BCMO1-RS12934922-NO-GWS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs12934922", "statement": "The Catalog returns no association record at all for rs12934922. The existing nutrients row asserts effect_direction risk at tier B with one source (a 2009 candidate-gene paper), a palindromic A/T allele set with no strand basis, and no probe on any of the four manifests. The P3 round-2 pass already left it fail-closed.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-122"], "cross_source_retrieval_ids": [], "markers": ["rs12934922"], "values": {"manifests": "nnnn"}}
{"id": "C-X-EXIST-BCMO1-RS7501331-NO-GWS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs7501331", "statement": "The Catalog returns no association record for rs7501331. The existing nutrients row asserts effect_direction risk at tier B on one candidate-gene source; the site is on GSA v3.0 and OmniExpress-24 only.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-123"], "cross_source_retrieval_ids": [], "markers": ["rs7501331"], "values": {"manifests": "GSA v3, OE24"}}
{"id": "C-X-EXIST-MYH11-RS3915499-HEARTRATE", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs3915499", "statement": "The five Catalog records for rs3915499 are resting heart rate (PMIDs 27798624, 29769521), systolic blood pressure (30595370, 39134668) and pulse pressure (27841878); none is a muscle or performance trait. The row sits in muscle_performance_recovery as a trait row at tier C with no probe on any manifest.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-124"], "cross_source_retrieval_ids": [], "markers": ["rs3915499"], "values": {"manifests": "nnnn"}}
{"id": "C-X-EXIST-NQO1-RS1800566-NO-REPLICATION", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs1800566", "statement": "The five Catalog records for rs1800566 are an NQO1 protein level in a kidney-disease subgroup, three drug-response phenotypes (one paper, 34437536) and alcohol consumption; none replicates a nutrient or detoxification trait. The nutrients row claims effect_direction risk at tier B_replicated_common_marker on a functional (Pro187Ser) basis and two mechanistic sources.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-125"], "cross_source_retrieval_ids": [], "markers": ["rs1800566"], "values": {"manifests": "GSA v1,v2,v3,OE24"}}
{"id": "C-X-EXIST-PALINDROMIC-NO-ARRAY-RS3740393-RS6013897", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs3740393; associations?rs_id=rs6013897", "statement": "rs3740393 (CNNM2 label; G/C allele set) has nine Catalog records, none for serum magnesium (they are reticulocyte volume, neuroticism, worry, cortical thickness, medication use and similar), and sits on no manifest. rs6013897 (CYP24A1 label; T/A) has one Catalog record, for femoral-neck bone mineral density (PMID 41206123), none for vitamin D, and sits on no manifest. Both rows are palindromic with a stated strand basis but are context-only and their stated 'replicated locus' tier is not supported by the Catalog records for these SNPs.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: re-read retrieved artifacts (python3 -I)", "retrieval_ids": ["R-X-126", "R-X-127"], "cross_source_retrieval_ids": [], "markers": ["rs3740393", "rs6013897"], "values": {"manifests": "nnnn"}}
```

### 4.4 history.jsonl

```jsonl
{"id": "H-X-1", "claim": "C-X-rs2472297-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-2", "claim": "C-X-rs4410790-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-3", "claim": "C-X-rs34324219-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-4", "claim": "C-X-rs3925584-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-5", "claim": "C-X-rs13146355-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-6", "claim": "C-X-rs4072037-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-7", "claim": "C-X-rs2229738-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-8", "claim": "C-X-rs10761659-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-9", "claim": "C-X-rs2836878-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-10", "claim": "C-X-rs6017342-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-11", "claim": "C-X-rs6426833-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-12", "claim": "C-X-rs3764147-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-13", "claim": "C-X-rs2816958-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-14", "claim": "C-X-rs7609897-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-15", "claim": "C-X-rs11559024-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-16", "claim": "C-X-rs61751507-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-17", "claim": "C-X-rs884205-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-18", "claim": "C-X-rs1878526-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-19", "claim": "C-X-rs17280293-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-20", "claim": "C-X-rs1529672-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-21", "claim": "C-X-rs2571445-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-22", "claim": "C-X-rs1059513-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-23", "claim": "C-X-rs2155219-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-24", "claim": "C-X-rs12568930-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-25", "claim": "C-X-rs12720356-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-26", "claim": "C-X-rs3024493-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-27", "claim": "C-X-rs16940186-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-28", "claim": "C-X-rs7134599-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-29", "claim": "C-X-rs118115924-EVIDENCE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-30", "claim": "C-X-FERREIRA2017-INCLUDES-UKB-23ANDME", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-31", "claim": "C-X-KARJALAINEN2024-EXCLUDES-UKB", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-32", "claim": "C-X-YOUNG2021-REUSES-CHARGE-CALCIUM", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-33", "claim": "C-X-STRAND-ALIGNMENT-RS12720356", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-34", "claim": "C-X-MANIFEST-SCAN-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-35", "claim": "C-X-EXIST-GENELABEL-rs6426749", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-36", "claim": "C-X-EXIST-GENELABEL-rs16945612", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-37", "claim": "C-X-EXIST-GENELABEL-rs13204965", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-38", "claim": "C-X-EXIST-BCMO1-RS12934922-NO-GWS", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-39", "claim": "C-X-EXIST-BCMO1-RS7501331-NO-GWS", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-40", "claim": "C-X-EXIST-MYH11-RS3915499-HEARTRATE", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-41", "claim": "C-X-EXIST-NQO1-RS1800566-NO-REPLICATION", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
{"id": "H-X-42", "claim": "C-X-EXIST-PALINDROMIC-NO-ARRAY-RS3740393-RS6013897", "date": "2026-12-15", "event": "recorded", "actor": "claude: expansion research agent (nutrition/gut/muscle/bone/respiratory/allergy); re-read retrieved artifacts with python3 -I", "verification_after": "local", "note": "New entry from the 2026-12-15 expansion dossier (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md, section 4). Not applied; integrator renumbers."}
```

Counts: 4 new sources, 127 retrievals, 42 claims, 42 history rows. Claims by kind: 29 per-rsID evidence claims, 1 manifest-scan claim, 1 strand-alignment example, 3 independence claims (Ferreira overlap, Karjalainen exclusion, Young reuse), 8 existing-row claims.

## 5. (d) Files an integrator must touch, and verification performed

All paths exist in the repository as of 2026-12-15 (checked).

1. Append the rows in section 3 to `src/lib/marker-packs/{nutrients,digestive_gut_microbiome,muscle_performance_recovery,bone_growth_mineral_density,respiratory_airway,allergy_atopy_mast_cell}.json` and mirror each file byte-for-byte to `src-tauri/App/Data/marker-packs/` (the two directories are identical today).
2. Append the section 3.7 entries to `src/lib/marker-packs/layperson_translations.json` and the section 3.8 rows to `src/lib/marker-packs/discovery_catalog.json`; mirror both.
3. Update `src/lib/marker-packs/runtime_validation_summary.json` (`pack_counts`, `discovery_records`; section 3.9) and mirror it. Recompute from the merged files: the other expansion agents add rows to other packs and to the same discovery/layperson/runtime files, so the final numbers depend on merge order.
4. `src/lib/utils/markerPackAlleles.test.ts` has corrected-allele and cross-pack-consistency tests (including a test that a forward allele counted for a directional claim is the same wherever it appears). Run it; add the new directional rows to its table only if the integrator wants them pinned. Not run here.
5. `research/evidence/{sources,retrievals,claims,history}.jsonl` receive the section 4 rows with real IDs; copy the stored responses named by each `sha256` from the git-ignored `research/artifacts/exp-nutrition-2026-12-15/` into `research/artifacts/`; validate with `python3 scripts/research_evidence.py check`.
6. Verification commands (with `tauri:dev` stopped): `pnpm run validate:packs`, `pnpm run audit:resources`, `pnpm run audit:directional-copy`, `pnpm run audit:pack-sources`, `pnpm run audit:markers`, `pnpm run audit:direction-coverage`, `pnpm test`, `pnpm run check`. `python3 scripts/backfill_allele_sets.py audit` also applies. Before a release only: `pnpm run packs:shipped-hashes` (regenerates `src-tauri/src/shipped_pack_hashes.json`).
7. Conflicts to settle before merging: rs3764147 (LACC1, Crohn disease) is also proposed for `immune_autoimmune_general` by the hormone-immune-thyroid dossier; keep it in exactly one pack. This dossier recommends `digestive_gut_microbiome` (gut disease) with a `confirm_with` pointing at gastroenterology, but accepts either (decision D6). The rows rs56167332 and rs4728142 are held at RESEARCH-ONLY here so the immune pack can own them.
8. `README.md`, `ARCHITECTURE.md`, `AGENTS.md`: no layout, workflow or invariant changes are required by these rows. `TASKS.md` should record the existing-row proposals (section 6) and decisions (section 7). Pack counts quoted in README prose, if any, need a refresh; none were checked.

### 5.1 Verification performed (scratch copies only; the repository was not touched)

The 29 rows, 29 layperson entries, 29 discovery rows and the count changes were applied to a throwaway copy of the packs and scripts (outside the repository, in the session scratchpad). Results on that copy:

- `node scripts/validate_marker_packs.mjs`: passed (25 packs; the new rows appear in both the source and mirror directories).
- `node scripts/audit_directional_copy.mjs`: `Issues: none`. The first draft had 35+ flagged fields; the copy was reworded until each directional field also names its target trait (for example "lower bone mineral density", "FEV1 lung function", "creatine kinase level").
- `node scripts/audit_resource_quality.mjs`: passed, with the updated `pack_counts` and `discovery_records`.
- `node scripts/audit_pack_sources.mjs`, `audit_marker_semantics.mjs`, `audit_direction_coverage.mjs`: ran without errors; no review hint was printed for any new rsID (existing review hints for older rows were present and unchanged).
- **Not run:** `pnpm test` / Vitest (including `markerPackAlleles.test.ts`), `pnpm run check`, `scripts/research_evidence.py check`, `scripts/backfill_allele_sets.py audit`, Rust tests, the pack-bundle build. Do not treat the rows as release-ready until these pass.
- Evidence in this document comes from live public APIs on 2026-12-15 (GWAS Catalog V2, Ensembl REST, NCBI E-utilities, Europe PMC), one pass; nothing is simulated. Papers were not read except Ferreira 2017 and Karjalainen 2024 (overlap statements); all other study facts are the Catalog's records of those papers and should be spot-checked against the papers at integration.

## 6. (e) Gate failures in existing rows of these packs

Scope: 232 SNP rows in the seven packs (`context_dependent` 222, `risk` 5, `trait` 5; tiers A 9, B 84, C 136, D 3). Proposals only; nothing was changed. Structural counts: 60 rows have no `expected_plus_alleles` set, 22 are palindromic (21 carry a recorded strand basis, one does not), 56 are tier B with a single source, 41 are on no GSA revision (22 are on none of the four manifests). Of these, 87 rows with a directional or tier-B assertion were checked against the Catalog in the screened trait families; 36 of the 87 sit in traits outside the screened families and were not assessed. Where the existing row is `context_dependent` it makes no directional claim, so a failed gate is a tier/labelling problem rather than a wrong effect.

### 6.1 Hard failures (directional claim without support)

| rsID | Pack | Row asserts | Evidence found | Proposal |
| --- | --- | --- | --- | --- |
| rs12934922 (BCMO1) | nutrients | `risk`, tier B, effect T; A/T palindromic, no strand basis | 0 Catalog records at all; one 2009 candidate-gene source; on none of the four manifests (claim `C-X-EXIST-BCMO1-RS12934922-NO-GWS`). Already left fail-closed by P3 round 2 | Remove the `risk` assertion: convert to `context_dependent`, tier D, or delete the row. Gates 1, 2, 3 and 4 all fail |
| rs7501331 (BCMO1) | nutrients | `risk`, tier B, effect T | 0 Catalog records; one candidate-gene source; on GSA v3.0 and OE24 only | Demote to `context_dependent`, tier D_candidate. Gate 1 fails |
| rs6139591 (SLC23A2) | nutrients | `trait`, tier D, effect string `study_reported_trait_allele` (not a nucleotide) | 0 Catalog records; no manifest; no allele set | Remove, or convert to `context_dependent` with a real allele. Gates 1, 3, 4, 5 fail |
| rs1800566 (NQO1) | nutrients | `risk`, tier `B_replicated_common_marker`, T (Pro187Ser) | 5 Catalog records, none for a nutrient trait (NQO1 level, three drug responses, alcohol; claim `C-X-EXIST-NQO1-RS1800566-NO-REPLICATION`); on all four manifests; the same SNP is a separate `core.json` row with a functional tier | Retype the nutrients row to `context_dependent` and tier `B_functional_common_marker` (functional, not replicated-association, evidence), or drop it as a duplicate of the `core.json` row. Gate 1 fails for the stated tier |
| rs3915499 (MYH11) | muscle_performance_recovery | `trait`, tier C, A raises resting heart rate | 5 Catalog records, all resting heart rate, blood pressure or pulse pressure (claim `C-X-EXIST-MYH11-RS3915499-HEARTRATE`); no manifest; the trait is cardiovascular, not muscle | Remove from the muscle pack or move to `cardiovascular`; gate 3 fails |
| rs3754855 (EN1) | bone_growth_mineral_density | `trait`, tier C, G raises BMD | 3 Catalog BMD records resolve to one cluster in the overlap map (UK Biobank-derived records 30598549 and 42432248; 37500982 is a third record whose cohort overlap was not resolved); all four manifests | Keep, but state in the row that replication is a single cluster (tier C is defensible only with that note). Gate 1 fails on the evidence found |

### 6.2 Tier or label problems (no directional claim)

| rsID | Pack | Problem | Proposal |
| --- | --- | --- | --- |
| rs3740393 (CNNM2) | nutrients | Palindromic G/C with a recorded strand basis; no manifest; 9 Catalog records, none for serum magnesium (claim `C-X-EXIST-PALINDROMIC-NO-ARRAY-RS3740393-RS6013897`); tier `B_replicated_locus` unsupported for this SNP | Remove, or retier to D and replace by a verified magnesium lead SNP if the integrator wants a CNNM2 row |
| rs6013897 (CYP24A1) | nutrients | Palindromic T/A; no manifest; 1 Catalog record, for femoral-neck BMD not vitamin D; tier B unsupported | Remove, or retier to D |
| rs851056 (TNFRSF11B) | bone | Tier B, 0 Catalog records, no manifest, no allele set; P3 round 2 left it fail-closed | Remove or retier to D |
| rs2276109 (MMP12) | respiratory | Tier B; the 4 Catalog records are protein-level QTLs plus one COPDGene record (one cluster); no manifest | Retier to C/D |
| rs601338 (FUT2) | nutrients, digestive, dental | Tier B in three packs; on OmniExpress-24 only (none of the three GSA revisions); the nutrients copy cites one paper for B12; 205 Catalog records exist, many of them protein-level QTLs | Keep (functional stop-gain, `core.json` carries the mechanism) but retier the nutrient/dental/digestive copies to C and state GSA absence |
| rs1801181 (CBS) | nutrients | Tier D, 0 Catalog records, no manifest, `context_dependent` | Fine as D; consider removing as it can never be scored on GSA |
| rs8111989 (CKM) | muscle | `context_dependent` C-tier, no manifest | Replace by rs11559024 (section 3.2; on all four manifests and replicated for creatine kinase) |
| rs2284746 (labelled FAM13A) | respiratory | Tier B; allele set missing; the SNP is at chr1:16980180 (MFAP2 locus), palindromic C/G, curated T cannot occur; already known (P3 round 2) | Re-curate or demote; separate from this dossier |
| rs2066847 (NOD2) | digestive | Tier A, no allele set | Add the allele set (fix, not a demotion) |

### 6.3 Gene-label mismatches found during the audit (new)

| rsID | Pack | Label in pack | Position (GRCh38) and nearest locus | Proposal |
| --- | --- | --- | --- | --- |
| rs6426749 | bone | WNT16 ("WNT16 cortical bone locus") | chr1:22384980, ZBTB40 locus (WNT4 and ZBTB40 within 500 kb; WNT16 is on chromosome 7). It is 9 kb from the proposed rs12568930 | Relabel ZBTB40; claim `C-X-EXIST-GENELABEL-rs6426749` |
| rs16945612 | bone | MEF2C ("BMD locus") | chr16:77395075, ADAMTS18 locus (no MEF2C; MEF2C is on chromosome 5) | Relabel ADAMTS18; claim `C-X-EXIST-GENELABEL-rs16945612` |
| rs13204965 | bone | ESR1 ("Estrogen receptor bone locus") | chr6:126845927, RSPO3 locus (RSPO3 is 313 kb away; ESR1 is not within 500 kb) | Relabel RSPO3 region; claim `C-X-EXIST-GENELABEL-rs13204965` |

Other labels in the audit pointed at adjacent genes of the same locus (for example rs12785878 DHCR7/NADSYN1, rs641738 MBOAT7/TMC4, rs4794820 GSDMB/LRRC3C) and were not treated as errors.

### 6.4 B-tier rows with fewer than two independent clusters in the labelled trait

The audit found fewer than two independent Catalog clusters in the row's own trait for these tier-B rows, so the tier label is unsupported even though no direction is claimed: bone rs3736228, rs599083, rs3801387, rs4792909, rs2016266, rs13245690, rs7117858, rs4727338, rs430727; respiratory rs7216389, rs3771166, rs3939286, rs2305480, rs13118928, rs7671167; allergy rs2251746, rs7212938 and others. The Catalog's mapping of a record to a trait set depends on the EFO term, so each should be rechecked by hand before changing its tier; this dossier does not propose changes for them.

Rows confirmed adequate in the audit include rs1800562 (HFE; four clusters), rs3779381 (WNT16; two clusters), rs838133 (FGF21; three sources, GSA v1-v3) and rs13266634 (SLC30A8; T2D locus, outside the screened families and deferred to the metabolic dossier).

## 7. Decisions needed

- **D1.** Scope-limited families (serum calcium, eosinophil count, height) pass the gates for several loci but are not healthy-expansion traits for these packs; they are held at RESEARCH-ONLY. Say if any should become rows.
- **D2.** Independence rules are strict (UK Biobank-derived records are one cluster; IIBDGC, GEFOS, COPDGene-ECLIPSE-GenKOLS, 23andMe and CCGC overlaps are collapsed). For lung function the later UK Biobank-pooled analyses re-use SpiroMeta samples; rs17280293, rs1529672 and rs2571445 are accepted because the earlier consortium discovery samples did not contain UK Biobank. Confirm or tighten.
- **D3.** Curatorial cut: a site on two or fewer of the four manifests is held at RESEARCH-ONLY, even if it passes gate 3. Eleven PROMOTE rows are on three of the four manifests (rs2472297, rs4410790, rs34324219, rs13146355, rs10761659, rs7609897, rs61751507, rs2571445, rs12568930, rs3024493, rs118115924); none is on fewer than three. rs56167332 (GSA v2/v3 only) and rs962993 and rs17467825 (GSA v1 only, GSA v1/v2 only) fall below the cut. Confirm.
- **D4.** Same-locus rows. Held back to avoid carrying a locus twice: rs13141641 vs existing rs13118928 (HHIP), rs1438673 vs existing rs1837253 (TSLP), rs102275/rs174528 vs the FADS rows. Promoted although near an existing row: rs2472297 (14 kb from rs762551), rs11559024 (12 kb from rs8111989), rs2155219 (2.5 kb from rs10160518), rs3024493 (2.4-4.1 kb from three IL10 rows), rs12568930 (9 kb from the mislabelled rs6426749), rs12720356 (5.7 and 6.9 kb from two TYK2 rows). Decide whether to replace or keep the older SNP in each case.
- **D5.** rs1438673 is the strongest unadded allergy locus (four clusters, absent from OE24). It is held only because of the 65 kb distance to existing rs1837253 and no LD or conditional analysis was done. Promote if the integrator accepts it as a separate signal.
- **D6.** Cross-agent duplicates: rs3764147 (immune dossier also PROMOTE), rs56167332 and rs4728142 (immune dossier owns IRF5 through rs10488631). Choose one owner each.
- **D7.** Existing rows: apply, defer or reject the removals and demotions in section 6 (the hard failures in 6.1 are the priority).
- **D8.** Tier choices: tier C (`C_replicated_low_effect_marker`) is used where the second record lacks a sample size or confidence interval, is a small cohort, or the effect is below about OR 1.1: rs61751507, rs16940186, rs7134599, rs12568930. rs34324219 uses `C_replicated_in_specific_populations`. Confirm.
- **D9.** rs1059513 (STAT6) cites Waage 2018 for context but counts three clusters toward gate 1: Bønnelykke 2013 (allergic sensitization), Granada 2012 (Framingham IgE) and Ferreira 2017 (UK Biobank + 23andMe + others). Waage 2018's overlap could not be checked (not open access). Smaller cohorts inside Ferreira 2017 may also appear in the EAGLE studies; the Catalog sample descriptions of Bønnelykke 2013 and Granada 2012 are different cohorts, so the gate holds without Ferreira, but the full cohort lists of the three papers were not compared. Confirm the row stands on these clusters.
- **D10.** Allele sets come from Ensembl (dbSNP-derived) rather than a direct dbSNP query (robots.txt on the dbSNP API disallows automated access, and the project's own registry records that). Accept, or run an NCBI cross-check at integration.

## 8. Limits and blocked sources

- One HTTP 429 from the GWAS Catalog (first page of EFO_0006941), recorded as `R-X-115`; the request loop stops on any 403/429 and the run proceeded with slower requests afterwards. No other block, CAPTCHA, login, paywall or challenge was met. Unresolved: none caused by a block.
- Transient HTTP 500s from Europe PMC (search for PMIDs 29083406 and 38448586, and a full-text request for PMC10990933), recorded as R-X-116, R-X-117, R-X-118. Karjalainen 2024 was read through NCBI PMC efetch instead; Ferreira 2017 was read from Europe PMC after a retry.
- Waage 2018 (PMID 30013184) is not open access; its overlap with the other allergy cohorts is unverified and it is never counted toward gate 1.
- For very large traits the Catalog bulk pages were capped at three pages of 200 associations sorted by P; loci with weaker P values in those traits may be missed (the funnel is a lower bound, not exhaustive).
- dbSNP was not queried directly; Ensembl REST allele strings and frequencies stand in for it.
- No linkage-disequilibrium data was consulted: same-locus judgements use physical distance only.
- The per-record Catalog direction depends on how the Catalog stores each record; the one earlier misreading of reverse-strand letters (section 1.3) is the only systematic error found, and it was corrected, but individual curation errors in the Catalog cannot be excluded.
- No raw DNA fixture was opened, and no genotype value or personal health detail appears in this document.

## Appendix B. Re-running the screen

The scratch scripts (not committed) were: a polite client that writes every request to `retrieval_log.jsonl`; trait-set fetch; family aggregation; Ensembl batch lookups; the Illumina manifest scan (one pass per manifest zip, name/alias/variant/position matching); strand-aware per-rsID analysis; row generation; validator run on a scratch copy. Everything needed to audit a claim is in the retrieval log and the stored responses under `research/artifacts/exp-nutrition-2026-12-15/` (git-ignored, 1029 logged requests).
