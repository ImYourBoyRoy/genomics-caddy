# Expansion dossier: skin, hair and dermatology (2026-12-15)

Status: research dossier for integrators. Nothing in this document has been applied. No marker pack, registry, script, `TASKS.md` or other shared file was edited; the only repository file written is this one. Prepared 2026-12-15 by the skin/hair expansion research agent.

## 0. Summary

- Domain: pack `skin_hair_dermatology` (47 rows today), `hair_health_guidance.json`, the hair-loss backlog in `TASKS.md`, plus trait-level discovery for baldness, hair colour/shape/greying, atopic dermatitis, psoriasis, acne, pigmentation/tanning/sunburn, skin ageing, rosacea, vitiligo, alopecia areata, hidradenitis and keloid.
- Screened: the GWAS Catalog release file (21,878 skin/hair-related association rows; about 1,000 rsID/trait pairs with two or more distinct PMIDs at P <= 5e-8, about 440 of them on at least one array manifest) was auto-screened; **51 candidate rows** (many are locus groups) were then gate-checked individually with live GWAS Catalog V2 `?rs_id=`, Ensembl GRCh38/GRCh37 and the measured manifest index.
- Verdicts in the table below: **13 PROMOTE**, **23 RESEARCH-ONLY**, **13 REJECT**, 2 already in the pack (no action unless the integrator upgrades them). Rows that group several rsIDs count once.
- All 13 PROMOTE rows are new rsIDs; none duplicates an existing pack or discovery row (checked against every pack, `discovery_catalog.json` and `layperson_translations.json`).
- Single biggest decision needed: **D1** (rs2497938, X-linked), see section 7.

## 1. Method, gate policy and conventions

- Direction was recomputed from the GWAS Catalog V2 beta/CI of the stated effect allele, never from the published 'risk allele' label. A study with allele '?' gives no direction. Binary-trait betas can be log-odds; hair-colour beta coding is arbitrary so the odds-ratio contrasts (blond vs brown) were used.
- Independence: UK Biobank-derived baldness records (Hagenaars, Yap, Kichaev, Pirastu, Jiang) count as ONE cohort family. EAGLE (Paternoster 2011, 2015, Marenholz 2015) counts as ONE. Jin 2010/2012/2016 (vitiligo) and Petukhova/Betz (alopecia areata) are treated as overlapping.
- Array membership is the measured manifest index (GSA-24 v1/v2/v3 and OmniExpress-24 v1.3; row counts equal the published manifest locus counts; positions cross-checked to Ensembl GRCh37). It is manifest-level only: presence on a vendor chip file is NOT proven. Policy applied in this dossier: a marker must be on at least two GSA revisions to PROMOTE; single-revision markers (rs12373124 on v3 only, rs1511061 on v2/v3) stay research-only and are flagged as decision D3.
- Counted-allele rule: non-palindromic sites decide strand from the allele set; where the risk allele is >= 90% common the minor allele is counted with the direction reversed (applied to rs12720356 and rs2066808 and rs9988642 analyses; none of the 13 PROMOTE rows needs it). `expected_plus_alleles` lists forward-strand GRCh38 alleles with frequency >= 0.001 in gnomAD or 1000 Genomes (Ensembl).
- Severity is effect size, never tier. No `effect_magnitude: large` is proposed for any row (the largest estimate, rs2497938 OR 2.20, is an extreme-phenotype case-control OR and would need a judgement call, see D1). No PRS sums are created.
- New rows follow the `rs9818870` template (GRCh38, `allele_orientation_verified: true`, dbSNP-style `orientation_source`). `effect_evidence` is `primary_source_checked` only where the paper text was actually read (Li 2012 via the registry, Yin 2015 full text); other point estimates come from the GWAS Catalog record and are marked `unverified` so the integrator can upgrade them after reading the paper.
- Evidence for all numbers is in `research/artifacts/exp-skin-hair-2026-12-15/` (git-ignored; `receipts.jsonl` holds URL, status, size and sha256 of every request). Scripts were kept in the session scratchpad, not the repo.

## 2. (a) Candidate table

Gate legend: G1 two independent concordant studies with catalog-derived direction; G2 non-palindromic; G3 on a measured GSA revision; G4 effect-allele direction recorded; G5 forward-strand GRCh38 allele set and count rule; G6 phenotype/population stated. P pass, F fail, U unresolved.

| rsID | Gene / locus | Trait | Studies (PMID/GCST, cohort, N, ancestry, allele, effect, direction) | Independence | Palindromic? (alleles) | Array (measured manifest) | Allele set / build / strand | Gates | Verdict | Reasons |
|---|---|---|---|---|---|---|---|---|---|---|
| rs12565727 | CIROZ | Male-pattern baldness (androgenetic alopecia) | Lead allele A, OR 1.33 (1.22-1.45), P 9.07e-11.; G allele lowers the baldness score (beta -0.11), so A raises it; the same cohort family is counted once with other UK Biobank baldness studies.; Replication of the Li et al. loci in independent cohorts (registry C-LIU2016-*). | Li 2012 (Bonn, CoLaus, TwinsUK, Nijmegen, 23andMe, Iceland, Australian twins; 2012 meta-analysis) and Hagenaars 2017 (UK Biobank) are different cohorts; Liu 2016 adds RS/ERF replication. All UK Biobank baldness studies (Hagenaars, Yap, Kichaev, Pirastu, Jiang) count as one. | no (A/G) | GSA v1, GSA v2, GSA v3 | GRCh38 1:10973025-10973025; set ['A', 'G']; A/G; gnomAD G 0.305 / A 0.695; 1KG EUR A 0.762; effect allele A is the major allele but below 90% in every continental group, so it is counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs2073963 | HDAC9 | Male-pattern baldness (androgenetic alopecia) | Lead allele G, OR 1.29 (1.20-1.38), P 1.08e-12.; G allele raises the baldness score (beta +0.10). | Li 2012 (seven non-UK-Biobank cohorts) and Hagenaars 2017 (UK Biobank). Liu 2016 ERF replicated (OR 1.50) but Rotterdam did not. | no (T/G) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 7:18838251-18838251; set ['T', 'G']; T/G; gnomAD G 0.431 / T 0.569; 1KG EUR G 0.39; effect allele G counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs2497938 | AR/EDA2R region | Male-pattern baldness (androgenetic alopecia) | Risk allele T, OR 2.20 (2.04-2.37), P 2.4e-91.; C allele lowers the baldness score (beta -0.53), so T raises it.; Independent cohort replication (registry C-LIU2016-rs2497938). | Li 2012, Hagenaars 2017 (UK Biobank) and Liu 2016 RS/ERF are distinct cohorts. Brockschmidt 2011 reports the locus with allele '?' and is not used for direction. | no (T/C) | GSA v1, GSA v2, GSA v3 | GRCh38 X:67343176-67343176; set ['T', 'C']; T/C on chrX; gnomAD T 0.640 / C 0.359; NFE T 0.816; EAS T 0.999 (monomorphic); AFR C 0.952. Effect allele T is below 90% globally and in Europeans (counted directly) but is above 90% in East Asian groups, where the site is monomorphic and uninformative. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P (caveats) | PROMOTE | All six gates pass. X-linked, estimated in men, European ancestry; see decision D1. |
| rs9287638 | 2q37 locus | Male-pattern baldness (androgenetic alopecia) | Catalog record GCST001548, A allele.; A allele raises the baldness score (beta +0.08). | Li 2012 versus UK Biobank (Hagenaars); no further independent cohort was read for this marker. | no (C/A/T) | GSA v1, GSA v2, GSA v3 | GRCh38 2:238785990-238785990; set ['C', 'A']; C/A (rare T below 0.1%); gnomAD A 0.402 / C 0.598; effect allele A counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs6945541 | 7q11.22 locus | Male-pattern baldness (androgenetic alopecia) | Catalog record GCST001548, C allele.; T allele lowers the baldness score (beta -0.08), so C raises it. | Li 2012 versus UK Biobank (Hagenaars); no third cohort read. | no (C/T) | GSA v1, GSA v2, GSA v3 | GRCh38 7:69146973-69146973; set ['C', 'T']; C/T; gnomAD C 0.321 / T 0.679; NFE C 0.449; EAS C 0.030; effect allele C counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs10502861 | SLC14A2 | Male-pattern baldness (androgenetic alopecia) | Catalog record GCST001548, C allele.; T allele lowers the baldness score (beta -0.07), so C raises it. | Li 2012 versus UK Biobank (Hagenaars; Kichaev reports the same UK Biobank cohort with allele '?'). | no (C/T) | GSA v1, GSA v2, GSA v3 | GRCh38 18:45220183-45220183; set ['C', 'T']; C/T; gnomAD C 0.682 / T 0.318; NFE C 0.728; effect allele C counted directly (below 90% everywhere). | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs12821256 | KITLG (upstream enhancer) | Hair colour (blond versus brown/black) | Blond versus brown hair, C allele, P 4e-30.; C allele associated with blond (versus brown/black) hair, P below 1e-300 in the catalog record.; Concordant direction; cohort overlaps with older NHS work so counted separately from the two above only for direction. | Sulem 2007 (Iceland/Netherlands) and Morgan 2018 (UK Biobank) are independent; Hysi 2018 (UK Biobank plus others) and Lona-Durazo 2021 (Canadian/European, allele T beta -0.47 for blond) agree on direction. | no (T/A/C/G) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 12:88934558-88934558; set ['T', 'C']; T/C (forward); gnomAD C 0.068 / T 0.931; NFE C 0.109; EAS and AFR monomorphic T. Counted allele C is the minor allele. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs12896399 | SLC24A4 (upstream region) | Hair colour (blond versus brown/black) | Blond versus brown hair, T allele (frequency 0.44), P 1e-48.; Direction read from the paper table: the G (variant) allele has a positive beta on a black-to-blonde score on which the lighter-hair HERC2 variant has a negative beta, so T is the lighter-hair allele; coding is inferred by calibration in the same table. | Sulem 2007 versus Han 2008 (US nurses cohorts); Zhang 2013 overlaps Han's cohort and Eriksson 2010 (23andMe, T beta -0.31 on an unlabelled scale) is not used for direction. | no (G/A/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 14:92307319-92307319; set ['G', 'T']; T/G (forward; Ensembl lists G/A/T with rare A below 0.1%); gnomAD T 0.318 / G 0.682; NFE T 0.441; counted allele T is not above 90% anywhere except AFR G. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs33980500 | TRAF3IP2 | Psoriasis and psoriatic arthritis | T allele, psoriatic arthritis, P 1e-20 (catalog record).; C allele lowers psoriasis (beta about -0.19 to -0.21), so T raises it.; T allele, psoriasis record P 1e-24 (catalog). | Huffmeier 2010 (German PsA), Verma 2024 (MVP, a US veteran biobank not overlapping the European case-control collections) and Loya 2025 (UK Biobank) are separate. Tsoi 2012 and Stuart 2015 add European meta-analysis support but overlap each other and earlier case-control sets. | no (C/A/T) | GSA v1, GSA v2, GSA v3 | GRCh38 6:111592059-111592059; set ['C', 'T']; C/T; gnomAD T 0.095 / C 0.905; NFE T 0.074; EAS T 0.007; AFR T 0.143. Effect allele T is the minor allele and is counted directly (the reference allele C is above 90%). | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs7709212 | IL12B region | Psoriasis | T allele, OR 1.38, P 2.4e-30 in the combined discovery samples; independent of two other IL12B signals.; T allele, psoriasis vulgaris, P 2e-42 (catalog record). | Yin 2015 includes a Han Chinese sample that cannot overlap Stuart 2015 (European Immunochip). European-sample overlap between Yin and Stuart was not checked. | no (T/C) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 5:159337169-159337169; set ['T', 'C']; T/C (forward); gnomAD T 0.658 / C 0.342; NFE T 0.664; effect allele T counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs13015714 | IL18R1 | Atopic dermatitis (eczema) | G allele, OR 1.10 (1.07-1.14), P 2e-12 (catalog).; G allele, OR 1.27 (1.20-1.34), P 8e-18 (catalog). | EAGLE European component versus Hirota 2012 (Japanese) are independent ancestries. Note that EAGLE 2015 also contains Hirota's 1,472 Japanese discovery cases, so the Japanese data are not counted twice. | no (G/A/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 2:102355405-102355405; set ['G', 'T']; G/T (Ensembl lists rare A below 0.1%); gnomAD G 0.232 / T 0.768; NFE G 0.231; EAS G 0.437; effect allele G counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs479844 | OVOL1 region | Atopic dermatitis (eczema) | G allele, CI 1.10-1.18, P 1e-13 (catalog).; A allele OR 0.93 (0.91-0.95), P 2e-12, so G raises.; A allele beta -0.081, P 4e-20, so G raises. | EAGLE (Paternoster 2011/2015, Marenholz 2015 are one consortium), FinnGen-led Sliz 2021 and Chen 2022 are different collections; EAGLE is counted once. | no (A/C/G) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 11:65784486-65784486; set ['A', 'G']; A/G (Ensembl lists rare C below 0.1%); gnomAD G 0.445 / A 0.555; NFE G 0.439; EAS G 0.256; effect allele G counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs6010620 | RTEL1-TNFRSF6B / RTEL1 | Atopic dermatitis (eczema) | G allele, CI 1.06-1.13, P 2e-09 (catalog).; G allele beta +0.15 to +0.17, P 5e-18 and 7e-10 (catalog). | EAGLE versus Biobank Japan (Sakaue 2021) are different cohorts. | no (A/C/G/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 20:63678486-63678486; set ['A', 'G']; A/G (Ensembl lists T below 0.1%); gnomAD G 0.801 / A 0.199; NFE G 0.773; EAS G 0.293; effect allele G is below 90% everywhere and counted directly. | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | PROMOTE | All six gates pass. |
| rs2180439 | 20p11.22 locus | Male-pattern baldness | Hillmer 2008 (T, OR 1.82); Brockschmidt 2011 (allele '?'); Hagenaars 2017 UKB (T beta +0.12, GCST006661) | Distinct cohorts for direction (Hillmer vs UKB) | no (C/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 20:21872462-21872462; set ['C', 'T'] | G1 P / G2 P / G3 P / G4 P / G5 P / G6 P | RESEARCH-ONLY | Same 20p11 locus as the pack's rs1160312 (r2 0.56 CEU, 0.56 GBR, 0.14 CHB per C-ENSEMBL-LD-HAIR-PAIRS); no conditional analysis shows an independent signal, so adding it would double-count one locus. Passes the gates as a proxy; promote only on a user decision to carry a second 20p11 tag. |
| rs1160312 | 20p11.22 locus | Male-pattern baldness | Richards 2008 (A, OR 1.6, PMID 18849991); Hagenaars (G beta -0.13, so A raises); Galvan-Femenia '?' | n/a (already in pack) | no (A/C/G/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 20:22069865-22069865; set ['A', 'G'] | existing | EXISTING | Already in skin_hair_dermatology.json (context_dependent, GRCh37, set [A,C,G,T]). Ensembl GRCh38 forward alleles are A/G only; the pack set is Ensembl's multi-allele string. Direction is now verifiable (A raises); the integrator may upgrade the existing row rather than add a new one. |
| rs10908366 | 1p34.3 locus | Male-pattern baldness | Yap 2018 (C beta -0.0196) and Kichaev 2018 (allele '?'), both UK Biobank; Qian 2025 is a different phenotype (hair follicle units, East Asian) | Single UKB cohort counted once; no independent baldness study | no (T/C/G) | OE24 | GRCh38 1:37656262-37656262; set ['T', 'C'] | G1 F / G2 P / G3 F / G4 U / G5 n/a / G6 n/a | REJECT | One cohort family; present only on OmniExpress-24, on no GSA revision. Already carried as a research_gap / no_claim row in the pack. |
| rs1511061 | Xq12 AR/EDA2R region | Male-pattern baldness | No GWAS Catalog V2 record. Liu 2016 replication ORs 2.68 / 2.85 (registry C-LIU2016-rs1511061) | Liu 2016 only | no (C/T) | GSA v2, GSA v3 | GRCh38 X:67096282-67096282; set ['C', 'T'] | G1 U / G2 P / G3 P (v2, v3 only) / G4 F / G5 U / G6 P | RESEARCH-ONLY | No catalog effect allele, so direction cannot be recomputed per the gate; in high LD with rs2497938 (r2 0.58 CEU, 0.68 GBR; Liu calls it a proxy). Missing: a second independent study with a stated effect allele. rs2497938 is the better-evidenced tag of the same signal. |
| rs1385699 | Xq12 AR/EDA2R region | Male-pattern baldness | No GWAS Catalog V2 record; Chinese Han cohort monomorphic | none | no (C/A/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 X:66605144-66605144; set ['C', 'T'] | existing | EXISTING | Already in pack. Not re-promoted; r2 with rs2497938 only 0.29 CEU / 0.08 GBR. |
| rs4793158 | 17q21.31 (MAPT region) | Male-pattern baldness (Korean) | No V2 record; single Korean cohort (Life 2024, registry C-KOREA2024-*) | single cohort | yes (G/C) | none of GSA v1/v2/v3, OE24 | GRCh38 17:44823618-44823618; set ['G', 'C'] | G1 F / G3 F | REJECT | Fails the replication and array gates; no catalog record. |
| rs2163085 | 7q21.11 | Male-pattern baldness (Korean) | No V2 record; single Korean cohort | single cohort | no (T/C) | none of GSA v1/v2/v3, OE24 | GRCh38 7:91277819-91277819; set ['T', 'C'] | G1 F / G3 F | REJECT | Same as rs4793158. |
| rs7814359 | 8q24.3 | Male-pattern baldness (Korean) | No V2 record; single Korean cohort | single cohort | no (A/G/T) | GSA v1/v2/v3 as 'GSA-rs7814359' (A/G at 8:143436034, a name variant) and OE24 as rs7814359 | GRCh38 8:142354673-142354673; set ['A', 'G'] | G1 F / G2 P / G3 P (name-variant) / G4 U | RESEARCH-ONLY | Array membership is real but the name variant needs integrator confirmation; direction and a second independent cohort are missing (no catalog record). Missing: replicated non-Korean association. |
| rs6152 | AR (Xq12) | Male-pattern baldness (candidate gene) | No V2 record; candidate-gene studies; becomes non-significant after conditioning on rs1511061 (C-LIU2016-rs6152-conditional) | n/a | no (G/A/T) | none of the four manifests | GRCh38 X:67545785-67545785; set ['G', 'A'] | G1 F / G3 F | REJECT | Already in pack as a context row; fails array gate and conditional independence. |
| rs12373124 | MAPT 17q21.31 (synonymous) | Male-pattern baldness | Li 2012 (T OR 1.33, 1.21-1.45); Hagenaars 2017 (C beta -0.08, so T raises) | Li vs UKB, concordant | no (T/C) | GSA v3 only | GRCh38 17:45846853-45846853; set ['T', 'C'] | G1 P / G2 P / G3 borderline / G4 P / G5 P / G6 P | RESEARCH-ONLY | Present on a single GSA revision (v3), so most GSA v1/v2 files will not carry it. Dossier policy: a marker present on one revision only stays research-only; flag for the user (the stated gate allows 'any GSA revision'). Also on the H1/H2 MAPT haplotype, a Parkinson-disease-linked region, so copy would need care. |
| rs7534070 | SYF2 1p36 | Male-pattern baldness | Heilmann-Heimbach 2017 (T, frequency 0.35 reported) | unchecked vs UKB | no (G/A/T) | GSA v1, GSA v2, GSA v3 | GRCh38 1:25171684-25171684; set ['G', 'T'] | G1 U / G4 F | RESEARCH-ONLY | The reported effect-allele letter is inconsistent with forward-strand frequencies (forward T is about 0.65), so direction/strand is unresolved; manifest A/C on minus strand. Missing: a catalog-resolved effect allele. |
| rs6047844 | 20p11.22 | Male-pattern baldness | Li 2012 lead SNP, OR 1.60 | same locus as rs1160312 | no (T/C) | GSA v1/v2/v3 | GRCh38 20:22056937-22056937; set ['T', 'C'] | redundant | REJECT | Same locus as the pack's rs1160312; duplicate. |
| rs6625163 | Xq12 | Male-pattern baldness | same AR signal | same locus as rs2497938 | no (G/A/C) | GSA v1/v2/v3 | GRCh38 X:67291142-67291142; set ['G', 'A'] | redundant | REJECT | Same signal as rs2497938; duplicate. |
| rs3781458 | MPB locus | Male-pattern baldness | Li/Heilmann-Heimbach | - | - | OE24 only | - | G3 F | REJECT | Fails the array gate (no GSA revision). |
| rs7974900 | MPB locus | Male-pattern baldness | Li/Heilmann-Heimbach | - | - | OE24 only | - | G3 F | REJECT | Fails the array gate. |
| rs1667394 | HERC2/OCA2 15q13 | Hair/eye colour | Han 2008 and many pigmentation GWAS | same locus as pack's rs12913832 | no (C/A/T) | GSA v1/v2/v3 + OE24 | GRCh38 15:28285036-28285036; set ['C', 'T'] | redundant | REJECT | Same HERC2/OCA2 haplotype as the pack's rs12913832; no independent information (pairwise LD not measured here). |
| rs12720356 | TYK2 I684S 19p13.2 | Psoriasis | Strange 2010 (A OR 1.40); Tsoi 2012 (A OR 1.25, probably includes Strange's collections; not verified); Jo 2026 (allele '?', beta decrease, 41,983 cases) | Strange and Tsoi probably overlap (unverified); Jo is independent but gives no allele | no (A/C/G) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 19:10359299-10359299; set ['A', 'C'] | G1 U / G2 P / G3 P / G4 U / G5 P | RESEARCH-ONLY | Risk allele A is 91-94% common, so the counted allele would be the minor C, protective; only one catalog study with a stated allele that is independent in direction (Jo 2026 has allele '?'). Missing: Jo 2026 effect allele or a second independent study. The pack already holds TYK2 P1104A (rs34536443) in the immune pack; LD between them was not measured here. |
| rs17716942 | KCNH7 2q24 | Psoriasis | Strange 2010 (A OR 1.29), Tsoi 2012 (T OR 1.27), Baurecht 2015 (T OR 1.31) | concordant; but Yin 2015 shows the association is abolished by conditioning on rs1990760 (IFIH1) | no (T/C) | GSA v1, GSA v2, GSA v3 | GRCh38 2:162404181-162404181; set ['T', 'C'] | G1 P / G2 P / G3 P / G4 P | RESEARCH-ONLY | Yin 2015 (PMC4423213) reports that conditioning on rs1990760 removes the rs2111485 and rs17716942 associations, so it is not an independent signal. It is also the IFIH1 region already represented by rs1990760 in the pack. |
| rs6677595 | LCE3B/LCE3C 1q21.3 | Psoriasis | Tsoi 2012 (T OR 1.26, P 2e-33); Patrick 2020 psoriasis-T2D (T OR 1.08, overlaps) | Patrick is a psoriasis meta-analysis from overlapping European collections | no (C/A/G/T) | GSA v1, GSA v2, GSA v3, OE24 (name variant GSAv1:GSA-rs6677595;GSAv2:GSA-rs6677595;GSAv3:GSA-rs6677595) | GRCh38 1:152617711-152617711; set ['C', 'T'] | G1 U / G2 P / G3 P ('GSA-rs6677595')  | RESEARCH-ONLY | Only one clearly independent study in the catalog; the LCE3 deletion is the better tag of this locus and is not a SNP. Missing: independent cohort (the Han Chinese LCE3 studies are not in V2 for this rsID). |
| rs27524 | ERAP1 5q15 | Psoriasis | Strange 2010 (A OR 1.13), Baurecht 2015 (A OR 1.20) | Independence not verified | no (A/C/G/T) | GSA v1, GSA v2, GSA v3 | GRCh38 5:96766240-96766240; set ['A', 'G'] | G1 P / G2 P / G3 P / G4 P | RESEARCH-ONLY | Intronic tag at a locus with several coding ERAP1 signals and HLA-C epistasis; independence of the two collections was not checked and the effect is small (OR 1.13). Missing: cohort-overlap check. |
| rs2066808 | STAT2 12q13.3 | Psoriasis | Nair 2009 (A OR 1.34, A 0.93), Baurecht 2015 (A OR 1.48) | Not verified | no (A/G/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 12:56344189-56344189; set ['A', 'G'] | G1 P / G2 P / G3 P / G5 borderline | RESEARCH-ONLY | Risk allele A is 93% common in Europeans, so it would be counted as the minor G with reversed direction; independence unchecked. Missing: cohort-overlap check. |
| rs495337 | RNF114 20q13.13 | Psoriasis | Capon 2008 (allele '?', OR 1.25), Baurecht 2015 (A OR 1.19) | - | no (G/A/C) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 20:49905793-49905793; set ['G', 'A'] | G1 U / G4 F | RESEARCH-ONLY | Capon reports no effect allele; only one study with a stated allele. |
| rs9988642 | IL23R region 1p31 | Psoriasis | Tsoi 2012 (T OR 1.52, 0.93), Stuart 2015 (T OR 1.40) | Tsoi and Stuart share European Immunochip data (not verified) | no (T/C) | GSA v1, GSA v2, GSA v3 | GRCh38 1:67260421-67260421; set ['T', 'C'] | G1 U / G5 borderline | RESEARCH-ONLY | Risk allele T is 87-93% common (minor C protective); IL23R is represented in the immune pack (rs11209026 and others); independence unverified. |
| rs11652075 | CARD14 17q25.3 | Psoriasis | Tsoi 2012 (C OR 1.11, P 3e-8); Zhang 2025 (T beta -0.059, so C raises) | Zhang 2025 cohort composition not read | no (C/T) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 17:80205094-80205094; set ['C', 'T'] | G1 U | RESEARCH-ONLY | Small effect; CARD14 has rare coding signals that dominate the locus; cohort independence unread. |
| rs4795067 | NOS2 17q11.2 | Psoriasis | Yin 2015 (G, P 6e-10 / 3e-6), Stuart 2010 (G, P 4e-11), Stuart 2015 (P 8e-6) | unverified | no (A/G) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 17:27779649-27779649; set ['A', 'G'] | G1 U (only 2 genome-wide-significant records) | RESEARCH-ONLY | Weak and unverified replication. |
| rs2082412 / rs3213094 | IL12B 5q33.3 | Psoriasis | Yin 2015: three conditionally independent IL12B signals (rs7709212, rs4921493, rs2853694) | same locus as rs7709212 | - | see reason | - | not examined individually | RESEARCH-ONLY | Additional IL12B signals; not promoted without conditional-analysis review. |
| rs10484554 | HLA-C region 6p21.3 | Psoriasis | Strange 2010, Tsoi 2012 | same locus as pack rs12191877 | no (C/T) | GSA v1/v2/v3 + OE24 | GRCh38 6:31306778-31306778; set ['C', 'T'] | redundant | REJECT | Same HLA-C/PSORS1 signal as rs12191877 already in the pack. |
| rs2233278 / rs12188300 / rs34536443 | TNIP1 / IL12B-AS1 / TYK2 P1104A | Psoriasis | various | - | - | see reason | - | G2 F (palindromic: G/C, A/T, C/G) | REJECT | Palindromic sites are excluded (rs34536443 is also already in the immune pack). |
| rs12153855 | TNXB 6p21.33 | Atopic dermatitis | Weidinger 2013 (T OR 1.58), Budu-Aggrey 2023 (C OR 0.96, so T raises) | German vs UKB/biobank meta-analysis | no (T/C) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 6:32107027-32107027; set ['T', 'C'] | G1 P / G2 P / G3 P / G4 P / G5 P (T 0.887) | RESEARCH-ONLY | MHC class III region: the signal is probably a proxy for HLA haplotypes and sits in extended LD; effect-allele T is 88.7% common (just under 90%, but a minor-allele count would be cleaner). Missing: conditional analysis against HLA/other pack MHC rows. |
| rs12144049 | LCE5A region 1q21.3 | Atopic dermatitis | Schaarschmidt 2015 (C OR 1.39), Baurecht 2015 ('?'), Chen 2022 (T beta -0.118, so C raises) | German cohorts likely overlap EAGLE-based Chen 2022 (unverified) | no (C/A/G/T) | GSA v1, GSA v2, GSA v3 | GRCh38 1:152468434-152468434; set ['C', 'T'] | G1 U / G4 P | RESEARCH-ONLY | Concordant direction, but independence of Chen 2022 from the German collections is not demonstrated; same 1q21.3 epidermal-differentiation complex as other loci. |
| rs59039403 | NLRP10 11p15.4 | Atopic dermatitis | Chen 2022 (A positive), BBJ/FinnGen (A negative) | - | no (G/A/C/T) | GSA v1, GSA v2, GSA v3 | GRCh38 11:7960885-7960885; set ['G', 'A'] | G1 F (sign conflict) | RESEARCH-ONLY | Direction conflicts across studies. |
| rs909341 / rs2164983 / rs7927894 | various | Atopic dermatitis | EAGLE-only or German-overlap evidence | - | - | rs2164983 manifest position mismatch (GRCh37 maps to a patch); rs7927894 GSA v2/v3 only | - | G1 F | REJECT | Evidence is one consortium; array membership partial or inconsistent. |
| rs10791824 / rs7127307 | 11q13 | Atopic dermatitis | EAGLE | - | - | OE24 only | - | G3 F | REJECT | Fails the array gate. |
| rs229527 | C1QTNF6 22q12.3 | Vitiligo | Jin 2010 (T, OR 1.38), Jin 2016 (A, OR 1.32) | Jin 2010 and Jin 2016 overlap (same consortium, 2016 extends 2010) | no (C/A/G) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 22:37185445-37185445; set ['C', 'A'] | G1 F | RESEARCH-ONLY | Not independent. Missing: a non-overlapping vitiligo GWAS (for example Han Chinese) that is in the catalog with an effect allele. Missense; C/A on forward strand (not palindromic). |
| rs8192917 / rs706779 / rs2111485 | GZMB / IL2RA / IFIH1 | Vitiligo | Jin 2010 and 2016 (same group) | overlap | - | see reason | - | G1 F | RESEARCH-ONLY | Same overlap problem; rs2111485 is also removed by conditioning on rs1990760. |
| rs3118470 | IL2RA 10p15.1 | Alopecia areata | Petukhova 2010 (G OR 1.41), Betz 2015 (C OR 1.41) | Betz 2015 builds on the Petukhova collection | no (T/A/C) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 10:6059750-6059750; set ['T', 'C'] | G1 F | RESEARCH-ONLY | Overlapping cohorts and the same IL2RA region as the vitiligo/baldness-adjacent loci; missing a non-overlapping study. |
| rs10512572 | 17q24 hidradenitis suppurativa | Hidradenitis suppurativa | Sun 2023 (A OR 1.19, P 2e-11); Argyropoulou 2026 (allele '?') | second study has no catalog allele | no (G/A) | GSA v1, GSA v2, GSA v3, OE24 | GRCh38 17:71515958-71515958; set ['G', 'A'] | G1 U / G4 F | RESEARCH-ONLY | Direction only available from one study. Missing: effect allele for Argyropoulou 2026 or a third study. |
| rs35383942 | PHLDA3 1q32.1 (missense) | Keloid / excessive scarring | Greene 2025 (T OR 1.50), Dand 2024 (T OR 1.46) | Both are multi-biobank analyses with likely UKB/FinnGen overlap (unverified) | no (C/T) | GSA v1, GSA v2, GSA v3 | GRCh38 1:201468704-201468704; set ['C', 'T'] | G1 U | RESEARCH-ONLY | T allele is 4-6% (rare-ish). Missing: confirmation that Greene 2025 and Dand 2024 do not share cohorts, and an earlier independent keloid GWAS (East Asian). |

Study identifiers behind the PROMOTE rows: Li 2012 PMID 22693459 GCST001548 (3,891 cases / 8,915 controls, European, seven cohorts); Hagenaars 2017 PMID 28196072 GCST006661 (UK Biobank, 52,874 men); Liu 2016 PMID 26508577; Sulem 2007 PMID 17952075 GCST000118; Han 2008 PMID 18483556 GCST000190; Morgan 2018 PMID 30531825 GCST006988/6989; Huffmeier 2010 PMID 20953186 GCST000835; Verma 2024 PMID 39024449; Yin 2015 PMID 25903422 GCST002874 (3,496 EUR + 1,588 Chinese discovery cases); Stuart 2015 PMID 26626624 GCST003268 (4,007 cases / 4,934 controls discovery); Paternoster 2011 PMID 22197932 GCST001363; Paternoster 2015 PMID 26482879 GCST003184; Hirota 2012 PMID 23042114 GCST001709; Sliz 2021 PMID 34454985 GCST90027161; Chen 2022 PMID 35577104 GCST90244002; Sakaue 2021 PMID 34594039 GCST90018784/90018564.

### Trait groups with no promotable candidate

- Hair greying: no replicated, catalog-derived locus beyond rows already in the pack (IRF4 rs12203592, MC1R, etc.).
- Hair shape/curliness and density: every replicated locus (TCHH rs11803731, WNT10A rs7349332, FRAS1 rs1268789, EDAR rs3827760, PRSS53 rs11150606, EDA2R, etc.) is already in the pack.
- Tanning, sunburn, skin pigmentation, freckles: loci found are already in the pack (MC1R, ASIP, TYR, SLC45A2, OCA2/HERC2, IRF4, TYRP1, SLC24A5 ...). Not re-proposed.
- Acne, rosacea, skin ageing: each had at most one multi-study rsID after screening and none passed the array/independence gates (no row proposed).
- Skin cancers (96 multi-study, on-array rsIDs in the screen) belong to an unassigned oncology/cancer domain, not this pack; deferred (decision D4).

## 3. Hair backlog results (TASKS.md)

| Backlog item | Verdict | What is missing / why |
|---|---|---|
| rs12565727 | PROMOTE | Passes all gates (Li 2012 OR 1.33; Hagenaars concordant; Liu 2016 replication). Present on GSA v1/v2/v3, not on OmniExpress. |
| rs2073963 | PROMOTE | Passes all gates (Li 2012 OR 1.29; Hagenaars concordant). All four manifests. Rotterdam replication was not significant, ERF was. |
| rs2180439 / rs1160312 | RESEARCH-ONLY (rs2180439); rs1160312 already in pack | One 20p11 locus, r2 0.56 CEU; no conditional analysis. Direction of rs1160312 is now catalog-verified (A raises) and the existing row can be upgraded from context_dependent. |
| rs10908366 | REJECT | Single UK Biobank cohort family; OmniExpress-only (no GSA). |
| rs1511061 | RESEARCH-ONLY | No catalog effect allele; Liu 2016 replication only; v2/v3 only; high LD with rs2497938. |
| rs2497938 | PROMOTE (flagged D1) | Li OR 2.20 (T), Hagenaars concordant, Liu replication OR 2.73/2.35; GSA v1/v2/v3; X-linked, European men. |
| rs1385699 | EXISTING | Already in pack; no catalog record; r2 with rs2497938 0.29 CEU. |
| rs4793158, rs2163085 | REJECT | No catalog record, on none of the four manifests, single Korean cohort. |
| rs7814359 | RESEARCH-ONLY | Manifest presence under a name variant on GSA; no catalog record; single Korean cohort. Missing: replicated direction. |
| rs6152 | REJECT | Candidate-gene evidence only; not significant after conditioning on rs1511061; on no manifest. |

## 4. (b) Proposed pack rows (PROMOTE)

All rows target `src/lib/marker-packs/skin_hair_dermatology.json` and use fields accepted by `MarkerDefinition` (`deny_unknown_fields`). `clinical_confirmation_required` is false for every row (no guideline requires confirmation). `effect_magnitude` is omitted on every row. `effect_direction` `risk` is used where the catalog direction is verified in two independent cohorts; `trait` for hair colour. Decision D5 covers using `risk` where the existing psoriasis rows use `context_dependent`.

### rs12565727 (CIROZ): Male-pattern baldness (androgenetic alopecia)

Independence: Li 2012 (Bonn, CoLaus, TwinsUK, Nijmegen, 23andMe, Iceland, Australian twins; 2012 meta-analysis) and Hagenaars 2017 (UK Biobank) are different cohorts; Liu 2016 adds RS/ERF replication. All UK Biobank baldness studies (Hagenaars, Yap, Kichaev, Pirastu, Jiang) count as one.

```json
{
  "rsid": "rs12565727",
  "gene": "CIROZ",
  "variant_name": "CIROZ-region androgenetic-alopecia association",
  "effect_allele": "A",
  "impact": "Replicated population association with male pattern hair loss",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The A allele at rs12565727 (CIROZ region, 1p36.22) is associated with higher odds of male-pattern baldness in European-ancestry men: a seven-cohort early-onset case-control meta-analysis and, independently, the UK Biobank male baldness scale agree on direction. It is a population association with a modest effect, not a personal risk estimate, and it does not select treatment.",
  "do_not_claim": [
    "hair-loss diagnosis or certainty",
    "a personal hair-loss, thickness, density, texture, or greying prediction",
    "a validated hair polygenic risk score",
    "hair medicine or treatment choice, dose, safety, or response",
    "a need for iron, biotin, or another supplement",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair phenotype, onset, pattern, and change over time",
    "family history and relevant scalp or styling history",
    "dermatologist or clinician evaluation if hair loss, scalp symptoms, or rapid change is present"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (A/G; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; A is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Male-pattern baldness (androgenetic alopecia)",
    "interpretation_class": "research_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.33,
      "ci_low": 1.22,
      "ci_high": 1.45,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Early-onset male-pattern baldness",
      "population": "3,891 cases and 8,915 controls, European ancestry (seven cohorts)",
      "source_pmid": "22693459",
      "source_doi": "10.1371/journal.pgen.1002746",
      "verification_status": "primary_source_checked",
      "estimate_allele": "A"
    }
  ],
  "sources": [
    {
      "name": "Li et al. Six novel susceptibility loci for early-onset androgenetic alopecia",
      "url": "https://journals.plos.org/plosgenetics/article?id=10.1371/journal.pgen.1002746",
      "accessed": "2026-12-15",
      "evidence_type": "Seven-cohort GWAS meta-analysis (n 12,806)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Lead allele A, OR 1.33 (1.22-1.45), P 9.07e-11."
    },
    {
      "name": "Hagenaars et al. Genetic prediction of male pattern baldness",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5308812/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank GWAS (52,874 men)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "G allele lowers the baldness score (beta -0.11), so A raises it; the same cohort family is counted once with other UK Biobank baldness studies."
    },
    {
      "name": "Liu et al. Prediction of male-pattern baldness from genotypes",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4867459/",
      "accessed": "2026-12-15",
      "evidence_type": "Replication in Rotterdam and Erasmus Rucphen cohorts",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Replication of the Li et al. loci in independent cohorts (registry C-LIU2016-*)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12565727",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs12565727?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs2073963 (HDAC9): Male-pattern baldness (androgenetic alopecia)

Independence: Li 2012 (seven non-UK-Biobank cohorts) and Hagenaars 2017 (UK Biobank). Liu 2016 ERF replicated (OR 1.50) but Rotterdam did not.

```json
{
  "rsid": "rs2073963",
  "gene": "HDAC9",
  "variant_name": "HDAC9 androgenetic-alopecia association",
  "effect_allele": "G",
  "impact": "Replicated population association with male pattern hair loss",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The G allele at rs2073963 (HDAC9, 7p21.1) is associated with higher odds of male-pattern baldness in European-ancestry men in an early-onset case-control meta-analysis and, independently, in the UK Biobank male baldness scale. Population association with a modest effect; not a personal risk estimate. The Rotterdam replication cohort in Liu 2016 was not significant for this marker.",
  "do_not_claim": [
    "hair-loss diagnosis or certainty",
    "a personal hair-loss, thickness, density, texture, or greying prediction",
    "a validated hair polygenic risk score",
    "hair medicine or treatment choice, dose, safety, or response",
    "a need for iron, biotin, or another supplement",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair phenotype, onset, pattern, and change over time",
    "family history and relevant scalp or styling history",
    "dermatologist or clinician evaluation if hair loss, scalp symptoms, or rapid change is present"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "T",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (T/G; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; G is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Male-pattern baldness (androgenetic alopecia)",
    "interpretation_class": "research_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.29,
      "ci_low": 1.2,
      "ci_high": 1.38,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Early-onset male-pattern baldness",
      "population": "3,891 cases and 8,915 controls, European ancestry (seven cohorts)",
      "source_pmid": "22693459",
      "source_doi": "10.1371/journal.pgen.1002746",
      "verification_status": "primary_source_checked",
      "estimate_allele": "G"
    }
  ],
  "sources": [
    {
      "name": "Li et al. Six novel susceptibility loci for early-onset androgenetic alopecia",
      "url": "https://journals.plos.org/plosgenetics/article?id=10.1371/journal.pgen.1002746",
      "accessed": "2026-12-15",
      "evidence_type": "Seven-cohort GWAS meta-analysis (n 12,806)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Lead allele G, OR 1.29 (1.20-1.38), P 1.08e-12."
    },
    {
      "name": "Hagenaars et al. Genetic prediction of male pattern baldness",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5308812/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank GWAS (52,874 men)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "G allele raises the baldness score (beta +0.10)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2073963",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs2073963?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs2497938 (AR/EDA2R region): Male-pattern baldness (androgenetic alopecia)

Independence: Li 2012, Hagenaars 2017 (UK Biobank) and Liu 2016 RS/ERF are distinct cohorts. Brockschmidt 2011 reports the locus with allele '?' and is not used for direction.

```json
{
  "rsid": "rs2497938",
  "gene": "AR/EDA2R region",
  "variant_name": "Xq12 AR-EDA2R androgenetic-alopecia association",
  "effect_allele": "T",
  "impact": "Replicated population association with male pattern hair loss (X-linked locus)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The T allele at rs2497938 (Xq12, near AR and EDA2R) is associated with higher odds of male-pattern baldness in European-ancestry men; it is the strongest common baldness locus in the early-onset meta-analysis and replicates in independent cohorts. The marker is on the X chromosome and the effect was estimated in men; it is a population association, not a personal risk estimate, and does not apply to ancestries in which the site is nearly monomorphic.",
  "do_not_claim": [
    "hair-loss diagnosis or certainty",
    "a personal hair-loss, thickness, density, texture, or greying prediction",
    "a validated hair polygenic risk score",
    "hair medicine or treatment choice, dose, safety, or response",
    "a need for iron, biotin, or another supplement",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair phenotype, onset, pattern, and change over time",
    "family history and relevant scalp or styling history",
    "dermatologist or clinician evaluation if hair loss, scalp symptoms, or rapid change is present"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "T",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (T/C; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; T is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Male-pattern baldness (androgenetic alopecia)",
    "interpretation_class": "research_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 2.2,
      "ci_low": 2.04,
      "ci_high": 2.37,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Early-onset male-pattern baldness (men)",
      "population": "3,891 cases and 8,915 controls, European ancestry (seven cohorts)",
      "source_pmid": "22693459",
      "source_doi": "10.1371/journal.pgen.1002746",
      "verification_status": "primary_source_checked",
      "estimate_allele": "T"
    }
  ],
  "sources": [
    {
      "name": "Li et al. Six novel susceptibility loci for early-onset androgenetic alopecia",
      "url": "https://journals.plos.org/plosgenetics/article?id=10.1371/journal.pgen.1002746",
      "accessed": "2026-12-15",
      "evidence_type": "Seven-cohort GWAS meta-analysis (n 12,806)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Risk allele T, OR 2.20 (2.04-2.37), P 2.4e-91."
    },
    {
      "name": "Hagenaars et al. Genetic prediction of male pattern baldness",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5308812/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank GWAS (52,874 men)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "C allele lowers the baldness score (beta -0.53), so T raises it."
    },
    {
      "name": "Liu et al. Prediction of male-pattern baldness from genotypes",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4867459/",
      "accessed": "2026-12-15",
      "evidence_type": "Replication in Rotterdam (OR 2.73) and Erasmus Rucphen (OR 2.35)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Independent cohort replication (registry C-LIU2016-rs2497938)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2497938",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs2497938?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs9287638 (2q37 locus): Male-pattern baldness (androgenetic alopecia)

Independence: Li 2012 versus UK Biobank (Hagenaars); no further independent cohort was read for this marker.

```json
{
  "rsid": "rs9287638",
  "gene": "2q37 locus",
  "variant_name": "2q37 androgenetic-alopecia association",
  "effect_allele": "A",
  "impact": "Replicated population association with male pattern hair loss",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The A allele at rs9287638 (2q37.3 intergenic locus) is associated with higher odds of male-pattern baldness in European-ancestry men in two independent analyses (an early-onset case-control meta-analysis and the UK Biobank male baldness scale). Modest effect, population association only; not a personal risk estimate.",
  "do_not_claim": [
    "hair-loss diagnosis or certainty",
    "a personal hair-loss, thickness, density, texture, or greying prediction",
    "a validated hair polygenic risk score",
    "hair medicine or treatment choice, dose, safety, or response",
    "a need for iron, biotin, or another supplement",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair phenotype, onset, pattern, and change over time",
    "family history and relevant scalp or styling history",
    "dermatologist or clinician evaluation if hair loss, scalp symptoms, or rapid change is present"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "A"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (C/A/T; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; A is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Male-pattern baldness (androgenetic alopecia)",
    "interpretation_class": "research_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.31,
      "ci_low": 1.21,
      "ci_high": 1.41,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Early-onset male-pattern baldness",
      "population": "3,891 cases and 8,915 controls, European ancestry (seven cohorts)",
      "source_pmid": "22693459",
      "verification_status": "unverified",
      "estimate_allele": "A"
    }
  ],
  "sources": [
    {
      "name": "Li et al. Six novel susceptibility loci for early-onset androgenetic alopecia",
      "url": "https://journals.plos.org/plosgenetics/article?id=10.1371/journal.pgen.1002746",
      "accessed": "2026-12-15",
      "evidence_type": "Seven-cohort GWAS meta-analysis (n 12,806)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Catalog record GCST001548, A allele."
    },
    {
      "name": "Hagenaars et al. Genetic prediction of male pattern baldness",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5308812/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank GWAS (52,874 men)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "A allele raises the baldness score (beta +0.08)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9287638",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs9287638?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs6945541 (7q11.22 locus): Male-pattern baldness (androgenetic alopecia)

Independence: Li 2012 versus UK Biobank (Hagenaars); no third cohort read.

```json
{
  "rsid": "rs6945541",
  "gene": "7q11.22 locus",
  "variant_name": "7q11.22 androgenetic-alopecia association",
  "effect_allele": "C",
  "impact": "Replicated population association with male pattern hair loss",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The C allele at rs6945541 (7q11.22 locus) is associated with higher odds of male-pattern baldness in European-ancestry men in an early-onset case-control meta-analysis and in the UK Biobank male baldness scale (where the T allele lowers the score). Modest effect; the C allele is rare in East Asian and African ancestries, so the result does not transfer. Population association only.",
  "do_not_claim": [
    "hair-loss diagnosis or certainty",
    "a personal hair-loss, thickness, density, texture, or greying prediction",
    "a validated hair polygenic risk score",
    "hair medicine or treatment choice, dose, safety, or response",
    "a need for iron, biotin, or another supplement",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair phenotype, onset, pattern, and change over time",
    "family history and relevant scalp or styling history",
    "dermatologist or clinician evaluation if hair loss, scalp symptoms, or rapid change is present"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (C/T; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; C is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Male-pattern baldness (androgenetic alopecia)",
    "interpretation_class": "research_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.27,
      "ci_low": 1.18,
      "ci_high": 1.38,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Early-onset male-pattern baldness",
      "population": "3,891 cases and 8,915 controls, European ancestry (seven cohorts)",
      "source_pmid": "22693459",
      "verification_status": "unverified",
      "estimate_allele": "C"
    }
  ],
  "sources": [
    {
      "name": "Li et al. Six novel susceptibility loci for early-onset androgenetic alopecia",
      "url": "https://journals.plos.org/plosgenetics/article?id=10.1371/journal.pgen.1002746",
      "accessed": "2026-12-15",
      "evidence_type": "Seven-cohort GWAS meta-analysis (n 12,806)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Catalog record GCST001548, C allele."
    },
    {
      "name": "Hagenaars et al. Genetic prediction of male pattern baldness",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5308812/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank GWAS (52,874 men)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "T allele lowers the baldness score (beta -0.08), so C raises it."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6945541",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs6945541?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs10502861 (SLC14A2): Male-pattern baldness (androgenetic alopecia)

Independence: Li 2012 versus UK Biobank (Hagenaars; Kichaev reports the same UK Biobank cohort with allele '?').

```json
{
  "rsid": "rs10502861",
  "gene": "SLC14A2",
  "variant_name": "SLC14A2 androgenetic-alopecia association",
  "effect_allele": "C",
  "impact": "Replicated population association with male pattern hair loss",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The C allele at rs10502861 (SLC14A2 region, 18q12.3) is associated with higher odds of male-pattern baldness in European-ancestry men in an early-onset case-control meta-analysis and in the UK Biobank male baldness scale (where T lowers the score). Modest effect; population association only.",
  "do_not_claim": [
    "hair-loss diagnosis or certainty",
    "a personal hair-loss, thickness, density, texture, or greying prediction",
    "a validated hair polygenic risk score",
    "hair medicine or treatment choice, dose, safety, or response",
    "a need for iron, biotin, or another supplement",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair phenotype, onset, pattern, and change over time",
    "family history and relevant scalp or styling history",
    "dermatologist or clinician evaluation if hair loss, scalp symptoms, or rapid change is present"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (C/T; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; C is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Male-pattern baldness (androgenetic alopecia)",
    "interpretation_class": "research_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.28,
      "ci_low": 1.18,
      "ci_high": 1.39,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Early-onset male-pattern baldness",
      "population": "3,891 cases and 8,915 controls, European ancestry (seven cohorts)",
      "source_pmid": "22693459",
      "verification_status": "unverified",
      "estimate_allele": "C"
    }
  ],
  "sources": [
    {
      "name": "Li et al. Six novel susceptibility loci for early-onset androgenetic alopecia",
      "url": "https://journals.plos.org/plosgenetics/article?id=10.1371/journal.pgen.1002746",
      "accessed": "2026-12-15",
      "evidence_type": "Seven-cohort GWAS meta-analysis (n 12,806)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Catalog record GCST001548, C allele."
    },
    {
      "name": "Hagenaars et al. Genetic prediction of male pattern baldness",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5308812/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank GWAS (52,874 men)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "T allele lowers the baldness score (beta -0.07), so C raises it."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10502861",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs10502861?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs12821256 (KITLG (upstream enhancer)): Hair colour (blond versus brown/black)

Independence: Sulem 2007 (Iceland/Netherlands) and Morgan 2018 (UK Biobank) are independent; Hysi 2018 (UK Biobank plus others) and Lona-Durazo 2021 (Canadian/European, allele T beta -0.47 for blond) agree on direction.

```json
{
  "rsid": "rs12821256",
  "gene": "KITLG (upstream enhancer)",
  "variant_name": "KITLG enhancer hair-colour association",
  "effect_allele": "C",
  "impact": "Hair-colour trait association (lighter hair); not a disease marker",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The C allele at rs12821256 (upstream KITLG enhancer region) is associated with lighter, blond hair colour in European-ancestry cohorts. It is a hair-colour trait association, not a disease marker, and does not predict an individual's hair colour. The C allele is rare outside European ancestry.",
  "do_not_claim": [
    "a personal hair-colour prediction or a forensic phenotype call",
    "hair-loss, greying, or scalp-health prediction",
    "skin-cancer or sunburn risk from this single marker",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair colour (the trait is directly visible)",
    "family history and ancestry context"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "T",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (T/A/C/G; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; C is the curated effect allele per GWAS Catalog V2 records (the lighter-hair direction); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Hair colour (blond versus brown/black)",
    "interpretation_class": "trait_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 2.32,
      "ci_low": 1.86,
      "ci_high": 2.92,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Blond versus brown hair colour",
      "population": "Icelandic and European (Dutch, Australian) cohorts",
      "source_pmid": "17952075",
      "verification_status": "unverified",
      "estimate_allele": "C"
    }
  ],
  "sources": [
    {
      "name": "Sulem et al. Genetic determinants of hair, eye and skin pigmentation in Europeans",
      "url": "https://doi.org/10.1038/ng.2007.13",
      "accessed": "2026-12-15",
      "evidence_type": "GWAS discovery and replication (Iceland, Netherlands)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Blond versus brown hair, C allele, P 4e-30."
    },
    {
      "name": "Morgan et al. Genome-wide study of hair colour in UK Biobank explains most of the SNP heritability",
      "url": "https://pubmed.ncbi.nlm.nih.gov/30531825/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank hair-colour GWAS",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "C allele associated with blond (versus brown/black) hair, P below 1e-300 in the catalog record."
    },
    {
      "name": "Zhang et al. Genome-wide association study identifies pigmentation loci (hair colour)",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23548203/",
      "accessed": "2026-12-15",
      "evidence_type": "US cohort (NHS/HPFS-derived); allele C beta +0.18",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Concordant direction; cohort overlaps with older NHS work so counted separately from the two above only for direction."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12821256",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs12821256?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs12896399 (SLC24A4 (upstream region)): Hair colour (blond versus brown/black)

Independence: Sulem 2007 versus Han 2008 (US nurses cohorts); Zhang 2013 overlaps Han's cohort and Eriksson 2010 (23andMe, T beta -0.31 on an unlabelled scale) is not used for direction.

```json
{
  "rsid": "rs12896399",
  "gene": "SLC24A4 (upstream region)",
  "variant_name": "SLC24A4-region hair-colour association",
  "effect_allele": "T",
  "impact": "Hair-colour trait association (lighter hair); not a disease marker",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The T allele at rs12896399 (SLC24A4 region) is associated with lighter, blond hair colour in European-ancestry cohorts (it is also associated with lighter eye colour). It is a hair-colour trait association, not a disease marker, and does not predict an individual's hair colour.",
  "do_not_claim": [
    "a personal hair-colour prediction or a forensic phenotype call",
    "hair-loss, greying, or scalp-health prediction",
    "skin-cancer or sunburn risk from this single marker",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "observed hair colour (the trait is directly visible)",
    "family history and ancestry context"
  ],
  "effect_direction": "trait",
  "raw_dna_limitation": "Hair traits are polygenic and vary with ancestry, age, hormones, illness, medications, scalp conditions, nutrition, styling, and hair-care exposures. A matched common SNP is a population association, not a measurement, diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "G",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (G/A/T; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; T is the curated effect allele per GWAS Catalog V2 records (the lighter-hair direction); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Hair colour (blond versus brown/black)",
    "interpretation_class": "trait_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 2.56,
      "ci_low": 2.12,
      "ci_high": 3.09,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Blond versus brown hair colour",
      "population": "Icelandic and European (Dutch, Australian) cohorts",
      "source_pmid": "17952075",
      "verification_status": "unverified",
      "estimate_allele": "T"
    }
  ],
  "sources": [
    {
      "name": "Sulem et al. Genetic determinants of hair, eye and skin pigmentation in Europeans",
      "url": "https://doi.org/10.1038/ng.2007.13",
      "accessed": "2026-12-15",
      "evidence_type": "GWAS discovery and replication (Iceland, Netherlands)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Blond versus brown hair, T allele (frequency 0.44), P 1e-48."
    },
    {
      "name": "Han et al. A genome-wide association study identifies novel alleles associated with hair color and skin pigmentation",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC2367449/",
      "accessed": "2026-12-15",
      "evidence_type": "Nurses' Health Study GWAS (2,287 women) and three replication studies",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "Direction read from the paper table: the G (variant) allele has a positive beta on a black-to-blonde score on which the lighter-hair HERC2 variant has a negative beta, so T is the lighter-hair allele; coding is inferred by calibration in the same table."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12896399",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs12896399?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs33980500 (TRAF3IP2): Psoriasis and psoriatic arthritis

Independence: Huffmeier 2010 (German PsA), Verma 2024 (MVP, a US veteran biobank not overlapping the European case-control collections) and Loya 2025 (UK Biobank) are separate. Tsoi 2012 and Stuart 2015 add European meta-analysis support but overlap each other and earlier case-control sets.

```json
{
  "rsid": "rs33980500",
  "gene": "TRAF3IP2",
  "variant_name": "TRAF3IP2 D10N psoriasis association",
  "effect_allele": "T",
  "impact": "Replicated missense association with psoriasis and psoriatic arthritis",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The T allele at rs33980500 (TRAF3IP2 p.Asp10Asn, a missense variant in the IL-17 pathway) is associated with higher odds of psoriasis and psoriatic arthritis in European-ancestry cohorts, and the same direction is seen in a US Million Veteran Program analysis that includes African American participants. The T allele is uncommon (about 7 to 9 percent in Europeans). Population association only; it is not a diagnosis or a treatment selector.",
  "do_not_claim": [
    "a psoriasis, eczema, or other skin-disease diagnosis or prediction",
    "a personal disease-risk, severity, flare, or complication estimate",
    "treatment, biologic, or topical therapy choice, dose, safety, or response",
    "a validated polygenic risk score",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "clinical skin examination and history by a dermatologist or clinician",
    "personal and family history, triggers, and observed course",
    "condition-specific clinical testing where a clinician advises it"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Pigmentation, skin inflammation, acne, scarring and hair traits are strongly affected by ancestry, hormones, UV exposure, skincare, infections, and medications. A matched common SNP is a small population association, not a diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "C",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (C/A/T; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; T is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Psoriasis and psoriatic arthritis",
    "interpretation_class": "susceptibility_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.95,
      "ci_low": 1.69,
      "ci_high": 2.24,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Psoriatic arthritis",
      "population": "German psoriatic arthritis cases and controls (discovery plus replication), European ancestry",
      "source_pmid": "20953186",
      "verification_status": "unverified",
      "estimate_allele": "T"
    }
  ],
  "sources": [
    {
      "name": "Huffmeier et al. Common variants at TRAF3IP2 are associated with susceptibility to psoriatic arthritis and psoriasis",
      "url": "https://pubmed.ncbi.nlm.nih.gov/20953186/",
      "accessed": "2026-12-15",
      "evidence_type": "German GWAS-era association study",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "T allele, psoriatic arthritis, P 1e-20 (catalog record)."
    },
    {
      "name": "Verma et al. Diversity and scale: genetic architecture of 2068 traits in the VA Million Veteran Program",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/",
      "accessed": "2026-12-15",
      "evidence_type": "MVP PheWAS GWAS including African American and European cohorts",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "C allele lowers psoriasis (beta about -0.19 to -0.21), so T raises it."
    },
    {
      "name": "Loya et al. 2025, psoriasis record GCST90468147 (PMID 39789286)",
      "url": "https://pubmed.ncbi.nlm.nih.gov/39789286/",
      "accessed": "2026-12-15",
      "evidence_type": "UK Biobank",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "T allele, psoriasis record P 1e-24 (catalog)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs33980500",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs33980500?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs7709212 (IL12B region): Psoriasis

Independence: Yin 2015 includes a Han Chinese sample that cannot overlap Stuart 2015 (European Immunochip). European-sample overlap between Yin and Stuart was not checked.

```json
{
  "rsid": "rs7709212",
  "gene": "IL12B region",
  "variant_name": "IL12B-region psoriasis association",
  "effect_allele": "T",
  "impact": "Replicated population association with psoriasis (IL12B region)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The T allele at rs7709212 (IL12B region, 5q33.3, intergenic/IL12B-AS1) is associated with higher odds of psoriasis in European- and Han Chinese-ancestry cohorts; it is one of three conditionally independent signals at this locus. Modest effect; population association only.",
  "do_not_claim": [
    "a psoriasis, eczema, or other skin-disease diagnosis or prediction",
    "a personal disease-risk, severity, flare, or complication estimate",
    "treatment, biologic, or topical therapy choice, dose, safety, or response",
    "a validated polygenic risk score",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "clinical skin examination and history by a dermatologist or clinician",
    "personal and family history, triggers, and observed course",
    "condition-specific clinical testing where a clinician advises it"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Pigmentation, skin inflammation, acne, scarring and hair traits are strongly affected by ancestry, hormones, UV exposure, skincare, infections, and medications. A matched common SNP is a small population association, not a diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "T",
    "C"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (T/C; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; T is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Psoriasis",
    "interpretation_class": "susceptibility_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.38,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Psoriasis",
      "population": "Combined European and Han Chinese discovery samples",
      "source_pmid": "25903422",
      "source_doi": "10.1038/ncomms7916",
      "verification_status": "primary_source_checked",
      "estimate_allele": "T"
    }
  ],
  "sources": [
    {
      "name": "Yin et al. Genome-wide meta-analysis identifies multiple novel associations and ethnic heterogeneity of psoriasis susceptibility",
      "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4423213/",
      "accessed": "2026-12-15",
      "evidence_type": "European and Han Chinese meta-analysis",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "T allele, OR 1.38, P 2.4e-30 in the combined discovery samples; independent of two other IL12B signals."
    },
    {
      "name": "Stuart et al. Genome-wide association analysis of psoriatic arthritis and cutaneous psoriasis",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26626624/",
      "accessed": "2026-12-15",
      "evidence_type": "European Immunochip case-control study",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "T allele, psoriasis vulgaris, P 2e-42 (catalog record)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7709212",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs7709212?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs13015714 (IL18R1): Atopic dermatitis (eczema)

Independence: EAGLE European component versus Hirota 2012 (Japanese) are independent ancestries. Note that EAGLE 2015 also contains Hirota's 1,472 Japanese discovery cases, so the Japanese data are not counted twice.

```json
{
  "rsid": "rs13015714",
  "gene": "IL18R1",
  "variant_name": "IL18R1-region atopic dermatitis association",
  "effect_allele": "G",
  "impact": "Replicated population association with atopic dermatitis",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The G allele at rs13015714 (IL18R1 region, 2q12.1) is associated with higher odds of atopic dermatitis (eczema) in European-ancestry and, separately, Japanese cohorts. Modest effect; population association only; it does not diagnose or predict eczema.",
  "do_not_claim": [
    "a psoriasis, eczema, or other skin-disease diagnosis or prediction",
    "a personal disease-risk, severity, flare, or complication estimate",
    "treatment, biologic, or topical therapy choice, dose, safety, or response",
    "a validated polygenic risk score",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "clinical skin examination and history by a dermatologist or clinician",
    "personal and family history, triggers, and observed course",
    "condition-specific clinical testing where a clinician advises it"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Pigmentation, skin inflammation, acne, scarring and hair traits are strongly affected by ancestry, hormones, UV exposure, skincare, infections, and medications. A matched common SNP is a small population association, not a diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "G",
    "T"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (G/A/T; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; G is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Atopic dermatitis (eczema)",
    "interpretation_class": "susceptibility_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.1,
      "ci_low": 1.07,
      "ci_high": 1.14,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Atopic dermatitis",
      "population": "EAGLE multi-ancestry meta-analysis (18,900 European-ancestry discovery cases)",
      "source_pmid": "26482879",
      "verification_status": "unverified",
      "estimate_allele": "G"
    }
  ],
  "sources": [
    {
      "name": "Paternoster et al. Multi-ancestry genome-wide association study of 21,000 cases and 95,000 controls identifies new risk loci for atopic dermatitis",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26482879/",
      "accessed": "2026-12-15",
      "evidence_type": "EAGLE multi-ancestry meta-analysis",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "G allele, OR 1.10 (1.07-1.14), P 2e-12 (catalog)."
    },
    {
      "name": "Hirota et al. Genome-wide association study identifies eight new susceptibility loci for atopic dermatitis in the Japanese population",
      "url": "https://pubmed.ncbi.nlm.nih.gov/23042114/",
      "accessed": "2026-12-15",
      "evidence_type": "Japanese GWAS (1,472 discovery cases)",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "G allele, OR 1.27 (1.20-1.34), P 8e-18 (catalog)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs13015714",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs13015714?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs479844 (OVOL1 region): Atopic dermatitis (eczema)

Independence: EAGLE (Paternoster 2011/2015, Marenholz 2015 are one consortium), FinnGen-led Sliz 2021 and Chen 2022 are different collections; EAGLE is counted once.

```json
{
  "rsid": "rs479844",
  "gene": "OVOL1 region",
  "variant_name": "OVOL1-region atopic dermatitis association",
  "effect_allele": "G",
  "impact": "Replicated population association with atopic dermatitis and allergic disease",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The G allele at rs479844 (OVOL1 region, 11q13.1) is associated with higher odds of atopic dermatitis (eczema) in European-ancestry cohorts, and the same direction is seen in a Finnish biobank and a UK Biobank allergic-disease analysis. The same allele is also associated with higher odds of asthma and other allergic conditions. Modest effect; population association only.",
  "do_not_claim": [
    "a psoriasis, eczema, or other skin-disease diagnosis or prediction",
    "a personal disease-risk, severity, flare, or complication estimate",
    "treatment, biologic, or topical therapy choice, dose, safety, or response",
    "a validated polygenic risk score",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "clinical skin examination and history by a dermatologist or clinician",
    "personal and family history, triggers, and observed course",
    "condition-specific clinical testing where a clinician advises it"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Pigmentation, skin inflammation, acne, scarring and hair traits are strongly affected by ancestry, hormones, UV exposure, skincare, infections, and medications. A matched common SNP is a small population association, not a diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (A/C/G; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; G is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Atopic dermatitis (eczema)",
    "interpretation_class": "susceptibility_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Atopic dermatitis",
      "population": "EAGLE European-ancestry discovery and replication",
      "source_pmid": "22197932",
      "verification_status": "unverified",
      "estimate_allele": "G"
    }
  ],
  "sources": [
    {
      "name": "Paternoster et al. Meta-analysis of genome-wide association studies identifies three new risk loci for atopic dermatitis",
      "url": "https://pubmed.ncbi.nlm.nih.gov/22197932/",
      "accessed": "2026-12-15",
      "evidence_type": "EAGLE discovery and replication",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "G allele, CI 1.10-1.18, P 1e-13 (catalog)."
    },
    {
      "name": "Sliz et al. Uniting biobank resources reveals novel genetic pathways modulating susceptibility for atopic dermatitis",
      "url": "https://pubmed.ncbi.nlm.nih.gov/34454985/",
      "accessed": "2026-12-15",
      "evidence_type": "FinnGen / Estonian / UK biobanks",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "A allele OR 0.93 (0.91-0.95), P 2e-12, so G raises."
    },
    {
      "name": "Chen et al. atopic dermatitis GWAS (European and East Asian)",
      "url": "https://pubmed.ncbi.nlm.nih.gov/35577104/",
      "accessed": "2026-12-15",
      "evidence_type": "Large multi-biobank European meta-analysis with East Asian replication",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "A allele beta -0.081, P 4e-20, so G raises."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs479844",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs479844?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### rs6010620 (RTEL1-TNFRSF6B / RTEL1): Atopic dermatitis (eczema)

Independence: EAGLE versus Biobank Japan (Sakaue 2021) are different cohorts.

```json
{
  "rsid": "rs6010620",
  "gene": "RTEL1-TNFRSF6B / RTEL1",
  "variant_name": "RTEL1-TNFRSF6B atopic dermatitis association",
  "effect_allele": "G",
  "impact": "Replicated population association with atopic dermatitis (locus is pleiotropic)",
  "evidence_tier": "B_replicated_common_marker",
  "interpretation": "The G allele at rs6010620 (RTEL1 / TNFRSF6B region, 20q13.33) is associated with higher odds of atopic dermatitis (eczema) in European-ancestry and Japanese/East Asian cohorts. The same locus has unrelated associations (for example telomere length and glioma), so the signal should not be read as an eczema-specific mechanism. Modest effect; population association only.",
  "do_not_claim": [
    "a psoriasis, eczema, or other skin-disease diagnosis or prediction",
    "a personal disease-risk, severity, flare, or complication estimate",
    "treatment, biologic, or topical therapy choice, dose, safety, or response",
    "a validated polygenic risk score",
    "sex, anatomy, pregnancy, postpartum state, hormone level, or reproductive status from DNA"
  ],
  "confirm_with": [
    "clinical skin examination and history by a dermatologist or clinician",
    "personal and family history, triggers, and observed course",
    "condition-specific clinical testing where a clinician advises it"
  ],
  "effect_direction": "risk",
  "raw_dna_limitation": "Pigmentation, skin inflammation, acne, scarring and hair traits are strongly affected by ancestry, hormones, UV exposure, skincare, infections, and medications. A matched common SNP is a small population association, not a diagnosis, personal risk estimate, or treatment selector.",
  "clinical_confirmation_required": false,
  "variant_type": "snp",
  "source_build": "GRCh38",
  "expected_plus_alleles": [
    "A",
    "G"
  ],
  "allele_orientation_verified": true,
  "orientation_source": "Ensembl GRCh38 variation record (A/C/G/T; gnomAD and 1000 Genomes), forward alleles with frequency >= 0.001; G is the curated effect allele per GWAS Catalog V2 records (higher odds of the phenotype); dbSNP cross-check recommended at integration",
  "clinical_semantics": {
    "condition_label": "Atopic dermatitis (eczema)",
    "interpretation_class": "susceptibility_context",
    "clinical_state": "unknown",
    "inheritance_model": "unknown"
  },
  "effect_evidence": [
    {
      "measure": "OR",
      "estimate": 1.09,
      "ci_low": 1.06,
      "ci_high": 1.13,
      "contrast": "per_copy",
      "inheritance_model": "additive",
      "phenotype": "Atopic dermatitis",
      "population": "EAGLE multi-ancestry meta-analysis",
      "source_pmid": "26482879",
      "verification_status": "unverified",
      "estimate_allele": "G"
    }
  ],
  "sources": [
    {
      "name": "Paternoster et al. Multi-ancestry genome-wide association study of 21,000 cases and 95,000 controls identifies new risk loci for atopic dermatitis",
      "url": "https://pubmed.ncbi.nlm.nih.gov/26482879/",
      "accessed": "2026-12-15",
      "evidence_type": "EAGLE multi-ancestry meta-analysis",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "G allele, CI 1.06-1.13, P 2e-09 (catalog)."
    },
    {
      "name": "Sakaue et al. A cross-population atlas of genetic associations for 220 human phenotypes",
      "url": "https://pubmed.ncbi.nlm.nih.gov/34594039/",
      "accessed": "2026-12-15",
      "evidence_type": "Biobank Japan and European biobank meta-analysis",
      "conflict_of_interest": "Peer-reviewed population association study",
      "notes": "G allele beta +0.15 to +0.17, P 5e-18 and 7e-10 (catalog)."
    },
    {
      "name": "NHGRI-EBI GWAS Catalog REST API v2 (associations by rsID)",
      "url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6010620",
      "accessed": "2026-12-15",
      "evidence_type": "Curated GWAS association records",
      "conflict_of_interest": "Public curated database",
      "notes": "Effect allele and direction were taken from the catalog record (beta or odds-ratio direction of the stated effect allele), not from the reported risk-allele label."
    },
    {
      "name": "Ensembl REST variation record (GRCh38)",
      "url": "https://rest.ensembl.org/variation/homo_sapiens/rs6010620?pops=1",
      "accessed": "2026-12-15",
      "evidence_type": "Variant database record with gnomAD and 1000 Genomes frequencies",
      "conflict_of_interest": "Public database",
      "notes": "Forward-strand alleles and population frequencies used for expected_plus_alleles."
    }
  ]
}
```

### Proposed `layperson_translations.json` entries (append to `translations`)

```json
[
  {
    "rsid": "rs12565727",
    "simpleImpact": "A is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "simpleMeaning": "The A allele has been associated with higher androgenetic-alopecia odds in European-ancestry men in more than one independent cohort. This common marker does not predict an individual hair-loss pattern or treatment response.",
    "plainTitle": "A is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "signal": "A is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "whyItMatters": "Use observed hair and scalp changes, family history, and clinician assessment to guide care.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "risk"
  },
  {
    "rsid": "rs2073963",
    "simpleImpact": "G is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "simpleMeaning": "The G allele has been associated with higher androgenetic-alopecia odds in European-ancestry men in more than one independent cohort. This common marker does not predict an individual hair-loss pattern or treatment response.",
    "plainTitle": "G is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "signal": "G is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "whyItMatters": "Use observed hair and scalp changes, family history, and clinician assessment to guide care.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "risk"
  },
  {
    "rsid": "rs2497938",
    "simpleImpact": "T is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "simpleMeaning": "The T allele has been associated with higher androgenetic-alopecia odds in European-ancestry men in more than one independent cohort. This common marker does not predict an individual hair-loss pattern or treatment response.",
    "plainTitle": "T is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "signal": "T is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "whyItMatters": "Use observed hair and scalp changes, family history, and clinician assessment to guide care.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "risk"
  },
  {
    "rsid": "rs9287638",
    "simpleImpact": "A is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "simpleMeaning": "The A allele has been associated with higher androgenetic-alopecia odds in European-ancestry men in more than one independent cohort. This common marker does not predict an individual hair-loss pattern or treatment response.",
    "plainTitle": "A is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "signal": "A is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "whyItMatters": "Use observed hair and scalp changes, family history, and clinician assessment to guide care.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "risk"
  },
  {
    "rsid": "rs6945541",
    "simpleImpact": "C is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "simpleMeaning": "The C allele has been associated with higher androgenetic-alopecia odds in European-ancestry men in more than one independent cohort. This common marker does not predict an individual hair-loss pattern or treatment response.",
    "plainTitle": "C is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "signal": "C is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "whyItMatters": "Use observed hair and scalp changes, family history, and clinician assessment to guide care.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "risk"
  },
  {
    "rsid": "rs10502861",
    "simpleImpact": "C is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "simpleMeaning": "The C allele has been associated with higher androgenetic-alopecia odds in European-ancestry men in more than one independent cohort. This common marker does not predict an individual hair-loss pattern or treatment response.",
    "plainTitle": "C is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "signal": "C is associated with higher male pattern-hair-loss odds in some European-ancestry cohorts.",
    "whyItMatters": "Use observed hair and scalp changes, family history, and clinician assessment to guide care.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "risk"
  },
  {
    "rsid": "rs12821256",
    "simpleImpact": "C is associated with lighter hair colour in some European-ancestry cohorts.",
    "simpleMeaning": "The C allele is associated with lighter (blond) hair colour in European-ancestry studies. This is a population trend, not a prediction of any individual's hair colour, and not a health result.",
    "plainTitle": "C is associated with lighter hair colour in some European-ancestry cohorts.",
    "signal": "C is associated with lighter hair colour in some European-ancestry cohorts.",
    "whyItMatters": "Hair colour is observed directly; this marker does not predict hair loss, greying, or scalp health.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "trait"
  },
  {
    "rsid": "rs12896399",
    "simpleImpact": "T is associated with lighter hair colour in some European-ancestry cohorts.",
    "simpleMeaning": "The T allele is associated with lighter (blond) hair colour in European-ancestry studies. This is a population trend, not a prediction of any individual's hair colour, and not a health result.",
    "plainTitle": "T is associated with lighter hair colour in some European-ancestry cohorts.",
    "signal": "T is associated with lighter hair colour in some European-ancestry cohorts.",
    "whyItMatters": "Hair colour is observed directly; this marker does not predict hair loss, greying, or scalp health.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Hair-trait research context",
    "direction": "trait"
  },
  {
    "rsid": "rs33980500",
    "simpleImpact": "T is associated with higher psoriasis and psoriatic arthritis odds in some cohorts.",
    "simpleMeaning": "The T allele has been associated with higher odds of psoriasis and psoriatic arthritis in more than one independent cohort. This is a small population-level association; it does not diagnose the condition, predict whether it will occur, or choose a treatment.",
    "plainTitle": "T is associated with higher psoriasis and psoriatic arthritis odds in some cohorts.",
    "signal": "T is associated with higher psoriasis and psoriatic arthritis odds in some cohorts.",
    "whyItMatters": "Skin conditions are assessed by examination and history; this common marker does not tell you whether you have or will develop one.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Research context",
    "direction": "risk"
  },
  {
    "rsid": "rs7709212",
    "simpleImpact": "T is associated with higher psoriasis odds in some cohorts.",
    "simpleMeaning": "The T allele has been associated with higher odds of psoriasis in more than one independent cohort. This is a small population-level association; it does not diagnose the condition, predict whether it will occur, or choose a treatment.",
    "plainTitle": "T is associated with higher psoriasis odds in some cohorts.",
    "signal": "T is associated with higher psoriasis odds in some cohorts.",
    "whyItMatters": "Skin conditions are assessed by examination and history; this common marker does not tell you whether you have or will develop one.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Research context",
    "direction": "risk"
  },
  {
    "rsid": "rs13015714",
    "simpleImpact": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "simpleMeaning": "The G allele has been associated with higher odds of atopic dermatitis in more than one independent cohort. This is a small population-level association; it does not diagnose the condition, predict whether it will occur, or choose a treatment.",
    "plainTitle": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "signal": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "whyItMatters": "Skin conditions are assessed by examination and history; this common marker does not tell you whether you have or will develop one.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Research context",
    "direction": "risk"
  },
  {
    "rsid": "rs479844",
    "simpleImpact": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "simpleMeaning": "The G allele has been associated with higher odds of atopic dermatitis in more than one independent cohort. This is a small population-level association; it does not diagnose the condition, predict whether it will occur, or choose a treatment.",
    "plainTitle": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "signal": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "whyItMatters": "Skin conditions are assessed by examination and history; this common marker does not tell you whether you have or will develop one.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Research context",
    "direction": "risk"
  },
  {
    "rsid": "rs6010620",
    "simpleImpact": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "simpleMeaning": "The G allele has been associated with higher odds of atopic dermatitis in more than one independent cohort. This is a small population-level association; it does not diagnose the condition, predict whether it will occur, or choose a treatment.",
    "plainTitle": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "signal": "G is associated with higher atopic dermatitis odds in some cohorts.",
    "whyItMatters": "Skin conditions are assessed by examination and history; this common marker does not tell you whether you have or will develop one.",
    "reviewAction": "If you have symptoms, compare with your history and seek clinician evaluation when appropriate.",
    "evidenceLabel": "Research context",
    "direction": "risk"
  }
]
```

### Proposed `discovery_catalog.json` rows (append to `markers`)

```json
[
  {
    "rsid": "rs12565727",
    "gene": "CIROZ",
    "category": "skin_hair_dermatology",
    "name": "CIROZ-region androgenetic-alopecia association",
    "risk_allele": "A",
    "impact": "Replicated population association with male pattern hair loss",
    "description": "For CIROZ-region androgenetic-alopecia association (A), population studies in more than one independent cohort associate the A allele with higher odds of early-onset male-pattern baldness. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs2073963",
    "gene": "HDAC9",
    "category": "skin_hair_dermatology",
    "name": "HDAC9 androgenetic-alopecia association",
    "risk_allele": "G",
    "impact": "Replicated population association with male pattern hair loss",
    "description": "For HDAC9 androgenetic-alopecia association (G), population studies in more than one independent cohort associate the G allele with higher odds of early-onset male-pattern baldness. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs2497938",
    "gene": "AR/EDA2R region",
    "category": "skin_hair_dermatology",
    "name": "Xq12 AR-EDA2R androgenetic-alopecia association",
    "risk_allele": "T",
    "impact": "Replicated population association with male pattern hair loss (X-linked locus)",
    "description": "For Xq12 AR-EDA2R androgenetic-alopecia association (T), population studies in more than one independent cohort associate the T allele with higher odds of early-onset male-pattern baldness. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs9287638",
    "gene": "2q37 locus",
    "category": "skin_hair_dermatology",
    "name": "2q37 androgenetic-alopecia association",
    "risk_allele": "A",
    "impact": "Replicated population association with male pattern hair loss",
    "description": "For 2q37 androgenetic-alopecia association (A), population studies in more than one independent cohort associate the A allele with higher odds of early-onset male-pattern baldness. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs6945541",
    "gene": "7q11.22 locus",
    "category": "skin_hair_dermatology",
    "name": "7q11.22 androgenetic-alopecia association",
    "risk_allele": "C",
    "impact": "Replicated population association with male pattern hair loss",
    "description": "For 7q11.22 androgenetic-alopecia association (C), population studies in more than one independent cohort associate the C allele with higher odds of early-onset male-pattern baldness. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs10502861",
    "gene": "SLC14A2",
    "category": "skin_hair_dermatology",
    "name": "SLC14A2 androgenetic-alopecia association",
    "risk_allele": "C",
    "impact": "Replicated population association with male pattern hair loss",
    "description": "For SLC14A2 androgenetic-alopecia association (C), population studies in more than one independent cohort associate the C allele with higher odds of early-onset male-pattern baldness. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs12821256",
    "gene": "KITLG (upstream enhancer)",
    "category": "skin_hair_dermatology",
    "name": "KITLG enhancer hair-colour association",
    "risk_allele": "C",
    "impact": "Hair-colour trait association (lighter hair); not a disease marker",
    "description": "For KITLG enhancer hair-colour association (C), population studies in more than one independent cohort associate the C allele with lighter (blond) hair colour. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs12896399",
    "gene": "SLC24A4 (upstream region)",
    "category": "skin_hair_dermatology",
    "name": "SLC24A4-region hair-colour association",
    "risk_allele": "T",
    "impact": "Hair-colour trait association (lighter hair); not a disease marker",
    "description": "For SLC24A4-region hair-colour association (T), population studies in more than one independent cohort associate the T allele with lighter (blond) hair colour. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs33980500",
    "gene": "TRAF3IP2",
    "category": "skin_hair_dermatology",
    "name": "TRAF3IP2 D10N psoriasis association",
    "risk_allele": "T",
    "impact": "Replicated missense association with psoriasis and psoriatic arthritis",
    "description": "For TRAF3IP2 D10N psoriasis association (T), population studies in more than one independent cohort associate the T allele with higher odds of psoriasis and psoriatic arthritis. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs7709212",
    "gene": "IL12B region",
    "category": "skin_hair_dermatology",
    "name": "IL12B-region psoriasis association",
    "risk_allele": "T",
    "impact": "Replicated population association with psoriasis (IL12B region)",
    "description": "For IL12B-region psoriasis association (T), population studies in more than one independent cohort associate the T allele with higher odds of psoriasis. It is population research, not a personal risk estimate or diagnosis."
  },
  {
    "rsid": "rs13015714",
    "gene": "IL18R1",
    "category": "skin_hair_dermatology",
    "name": "IL18R1-region atopic dermatitis association",
    "risk_allele": "G",
    "impact": "Replicated population association with atopic dermatitis",
    "description": "For IL18R1-region atopic dermatitis association (G), population studies in more than one independent cohort associate the G allele with higher odds of atopic dermatitis. It is population research, not a personal risk estimate or diagnosis.",
    "categories": [
      "skin_hair_dermatology",
      "allergy_atopy_mast_cell"
    ]
  },
  {
    "rsid": "rs479844",
    "gene": "OVOL1 region",
    "category": "skin_hair_dermatology",
    "name": "OVOL1-region atopic dermatitis association",
    "risk_allele": "G",
    "impact": "Replicated population association with atopic dermatitis and allergic disease",
    "description": "For OVOL1-region atopic dermatitis association (G), population studies in more than one independent cohort associate the G allele with higher odds of atopic dermatitis. It is population research, not a personal risk estimate or diagnosis.",
    "categories": [
      "skin_hair_dermatology",
      "allergy_atopy_mast_cell"
    ]
  },
  {
    "rsid": "rs6010620",
    "gene": "RTEL1-TNFRSF6B / RTEL1",
    "category": "skin_hair_dermatology",
    "name": "RTEL1-TNFRSF6B atopic dermatitis association",
    "risk_allele": "G",
    "impact": "Replicated population association with atopic dermatitis (locus is pleiotropic)",
    "description": "For RTEL1-TNFRSF6B atopic dermatitis association (G), population studies in more than one independent cohort associate the G allele with higher odds of atopic dermatitis. It is population research, not a personal risk estimate or diagnosis.",
    "categories": [
      "skin_hair_dermatology",
      "allergy_atopy_mast_cell"
    ]
  }
]
```

Row-level cautions for integrators:

- rs2497938 sits on chrX: confirm how the report engine counts hemizygous/male single-allele calls on X rows before shipping (existing X rows rs1385699 and rs6152 are the precedent) and that no copy implies sex.
- rs6010620 is pleiotropic (telomere length, glioma, atopic dermatitis); the proposed copy names only atopic dermatitis and says so.
- rs479844 and rs13015714 also associate with asthma/allergic disease; the discovery rows carry a second category `allergy_atopy_mast_cell` (verify the field name `categories` against existing multi-category rows such as rs20541).
- Hair-colour rows describe an observable trait; per the pack's existing do_not_claim wording no forensic or ancestry use is implied.

## 5. (c) Draft registry rows

Placeholder IDs only; `research/evidence/*.jsonl` was not edited. The integrator assigns real IDs (S-, R-, C-, H- numbering) and, per the registry convention, should copy each stored file to a content-addressed `research/artifacts/<sha256>.bin` (the files here live in the git-ignored `research/artifacts/exp-skin-hair-2026-12-15/` with the sha256 recorded). Existing sources reused: S-LI2012, S-LIU2016, S-GWASCAT-V2, S-ENSEMBL, S-EUROPEPMC, S-ILLUMINA-GSA-V1/V2/V3, S-ILLUMINA-OMNIEXPRESS24-V13. Claims already in the registry that this dossier relies on: C-LI2012-rs12565727, C-LI2012-rs2073963, C-LI2012-rs2497938, C-LIU2016-rs2497938, C-LIU2016-rs6152-conditional, C-ENSEMBL-LD-HAIR-PAIRS, C-ENSEMBL-LIU-POSITIONS, C-HAIR-MANIFEST-MEMBERSHIP-2026-12-14.

### Sources (new)
```jsonl
{"id": "S-X-GWASCAT-RELEASE", "kind": "dataset", "title": "NHGRI-EBI GWAS Catalog release file gwas-catalog-associations_ontology-annotated-full.zip (2026-12-08)", "url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/", "pmid": null, "pmcid": null, "terms": {"readable": true, "redistributable": "no", "note": "Public release file; used locally", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-HAGENAARS2017", "kind": "paper", "title": "Hagenaars et al. 2017, Genetic prediction of male pattern baldness (PLoS Genet)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5308812/", "pmid": "28196072", "pmcid": "PMC5308812", "terms": {"readable": true, "redistributable": "no", "note": "Read via Europe PMC open-access full text", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": "10.1371/journal.pgen.1006594"}
{"id": "S-X-HAN2008", "kind": "paper", "title": "Han et al. 2008, A genome-wide association study identifies novel alleles associated with hair color and skin pigmentation (PLoS Genet)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC2367449/", "pmid": "18483556", "pmcid": "PMC2367449", "terms": {"readable": true, "redistributable": "no", "note": "Read via Europe PMC open-access full text", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": "10.1371/journal.pgen.1000074"}
{"id": "S-X-YIN2015", "kind": "paper", "title": "Yin et al. 2015, Genome-wide meta-analysis identifies multiple novel associations and ethnic heterogeneity of psoriasis susceptibility (Nat Commun)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4423213/", "pmid": "25903422", "pmcid": "PMC4423213", "terms": {"readable": true, "redistributable": "no", "note": "Read via Europe PMC open-access full text", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": "10.1038/ncomms7916"}
{"id": "S-X-SULEM2007", "kind": "paper", "title": "Sulem et al. 2007, Genetic determinants of hair, eye and skin pigmentation in Europeans (Nat Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/17952075/", "pmid": "17952075", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": "10.1038/ng.2007.13"}
{"id": "S-X-MORGAN2018", "kind": "paper", "title": "Morgan et al. 2018, Genome-wide study of hair colour in UK Biobank explains most of the SNP heritability (Nat Commun)", "url": "https://pubmed.ncbi.nlm.nih.gov/30531825/", "pmid": "30531825", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-HUFFMEIER2010", "kind": "paper", "title": "Huffmeier et al. 2010, Common variants at TRAF3IP2 are associated with susceptibility to psoriatic arthritis and psoriasis (Nat Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/20953186/", "pmid": "20953186", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-VERMA2024", "kind": "paper", "title": "Verma et al. 2024, Diversity and scale: genetic architecture of 2068 traits in the VA Million Veteran Program (Science)", "url": "https://pubmed.ncbi.nlm.nih.gov/39024449/", "pmid": "39024449", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-STUART2015", "kind": "paper", "title": "Stuart et al. 2015, Genome-wide association analysis of psoriatic arthritis and cutaneous psoriasis (Am J Hum Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/26626624/", "pmid": "26626624", "pmcid": "PMC4678416", "terms": {"readable": true, "redistributable": "no", "note": "Read via Europe PMC open-access full text", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": "10.1016/j.ajhg.2015.10.019"}
{"id": "S-X-PATERNOSTER2011", "kind": "paper", "title": "Paternoster et al. 2011, Meta-analysis of genome-wide association studies identifies three new risk loci for atopic dermatitis (Nat Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/22197932/", "pmid": "22197932", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-PATERNOSTER2015", "kind": "paper", "title": "Paternoster et al. 2015, Multi-ancestry GWAS of atopic dermatitis (Nat Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/26482879/", "pmid": "26482879", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-HIROTA2012", "kind": "paper", "title": "Hirota et al. 2012, GWAS of atopic dermatitis in the Japanese population (Nat Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/23042114/", "pmid": "23042114", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-SLIZ2021", "kind": "paper", "title": "Sliz et al. 2021, Uniting biobank resources reveals novel genetic pathways modulating susceptibility for atopic dermatitis", "url": "https://pubmed.ncbi.nlm.nih.gov/34454985/", "pmid": "34454985", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-CHEN2022", "kind": "paper", "title": "Chen et al. 2022, atopic dermatitis GWAS, GCST90244002", "url": "https://pubmed.ncbi.nlm.nih.gov/35577104/", "pmid": "35577104", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
{"id": "S-X-SAKAUE2021", "kind": "paper", "title": "Sakaue et al. 2021, A cross-population atlas of genetic associations for 220 human phenotypes (Nat Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/34594039/", "pmid": "34594039", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Catalog values only; full text not read", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Publisher terms on third-party AI processing were not reviewed by this project; treat as not permitted until checked."}, "doi": null}
```

### Retrievals
```jsonl
{"id": "R-X-001", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=alopecia&size=5", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=alopecia&size=5", "http_status": 200, "content_type": "application/json", "sha256": "f839eda51647c9417496b2c6d3effa9119adacc1df08c68c94d130203f7b41d3", "bytes": 1486, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/gwas_v2_efo_search.json", "note": "exploratory"}
{"id": "R-X-002", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=hair&size=30", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=hair&size=30", "http_status": 200, "content_type": "application/json", "sha256": "36323c7a827b2271ae054351e4dd46d6bbfa6d03ca70b4a69bca663b900e86ee", "bytes": 2510, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/efosearch_hair.json", "note": "EFO trait search used to find trait identifiers; discovery only."}
{"id": "R-X-003", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=baldness&size=30", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=baldness&size=30", "http_status": 200, "content_type": "application/json", "sha256": "3cb87d3931bb31477c8bd10621f9da18a2398e493671a02f3967b1517a5ddaf1", "bytes": 173, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/efosearch_baldness.json", "note": "EFO trait search used to find trait identifiers; discovery only."}
{"id": "R-X-004", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=pigmentation&size=30", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=pigmentation&size=30", "http_status": 200, "content_type": "application/json", "sha256": "3631ed8055e194267377f7de2554c1a89cc968e1425ec332c2ddad5cfbf8ae13", "bytes": 1227, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/efosearch_pigmentation.json", "note": "EFO trait search used to find trait identifiers; discovery only."}
{"id": "R-X-005", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=psoriasis&size=30", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=psoriasis&size=30", "http_status": 200, "content_type": "application/json", "sha256": "11a78af1b8a86fd4eea6f5e46ace5b3016b0726b22d7d3b33ae432b6a07afb99", "bytes": 1844, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/efosearch_psoriasis.json", "note": "EFO trait search used to find trait identifiers; discovery only."}
{"id": "R-X-006", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=dermatitis&size=30", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=dermatitis&size=30", "http_status": 200, "content_type": "application/json", "sha256": "3ee38f8a3f33991d1493fda1db04c9df0b9c088549fc906ad691ca1785530d56", "bytes": 3346, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/efosearch_dermatitis.json", "note": "EFO trait search used to find trait identifiers; discovery only."}
{"id": "R-X-007", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=eczema&size=30", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=eczema&size=30", "http_status": 200, "content_type": "application/json", "sha256": "9e326173f16ec8ce8fee3a04efd0a21156ba14c8e2f525cde14ec043db6464e6", "bytes": 788, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/efosearch_eczema.json", "note": "EFO trait search used to find trait identifiers; discovery only."}
{"id": "R-X-008", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=acne&size=30", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/efo-traits?trait=acne&size=30", "http_status": 200, "content_type": "application/json", "sha256": "4a0b42c3a81795f66b60d227fb81af408aa763ea5b4a8f8e33bdcfa567230422", "bytes": 390, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/efosearch_acne.json", "note": "EFO trait search used to find trait identifiers; discovery only."}
{"id": "R-X-009", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=0", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=0", "http_status": 200, "content_type": "application/json", "sha256": "19838e4076c906924ca4bc1ac6496462dec8f450ea0624da6463ae30b2fb1f81", "bytes": 182004, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/assoc_MONDO_0005083_p0.json", "note": "Partial psoriasis (MONDO_0005083) EFO association pages 0-3; paging was too slow to finish (about 22 s per 50 rows) and was replaced by the bulk release; not used for any verdict."}
{"id": "R-X-010", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=1", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=1", "http_status": 200, "content_type": "application/json", "sha256": "d6a9e73d7b7219f91b6635ce2616ebf94535dabafa78e7851e6b5309d46417db", "bytes": 181043, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/assoc_MONDO_0005083_p1.json", "note": "Partial psoriasis (MONDO_0005083) EFO association pages 0-3; paging was too slow to finish (about 22 s per 50 rows) and was replaced by the bulk release; not used for any verdict."}
{"id": "R-X-011", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=2", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=2", "http_status": 200, "content_type": "application/json", "sha256": "1aa1e6633aebc051ab36bedfe9e9206fb627584ddd7f2032d680aee7f024b4d2", "bytes": 180297, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/assoc_MONDO_0005083_p2.json", "note": "Partial psoriasis (MONDO_0005083) EFO association pages 0-3; paging was too slow to finish (about 22 s per 50 rows) and was replaced by the bulk release; not used for any verdict."}
{"id": "R-X-012", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=3", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?efo_id=MONDO_0005083&size=200&page=3", "http_status": 200, "content_type": "application/json", "sha256": "1c535c1128db2573c65411a7aebddc18da4aac620c7a20d6d3ed650abf7247e7", "bytes": 180356, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/assoc_MONDO_0005083_p3.json", "note": "Partial psoriasis (MONDO_0005083) EFO association pages 0-3; paging was too slow to finish (about 22 s per 50 rows) and was replaced by the bulk release; not used for any verdict."}
{"id": "R-X-013", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12565727&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12565727&size=200", "http_status": 200, "content_type": "application/json", "sha256": "02668476e96e63e6597e711dee92c2141977b3f219020122426fb60a1a27720b", "bytes": 2893, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs12565727.json", "note": "GWAS Catalog REST V2 associations for rs12565727 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-014", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2073963&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2073963&size=200", "http_status": 200, "content_type": "application/json", "sha256": "e5e1ae821e8a35d46a75492112b4ed67e436efaee7bafd04025b46643b81d199", "bytes": 1975, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs2073963.json", "note": "GWAS Catalog REST V2 associations for rs2073963 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-015", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2180439&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2180439&size=200", "http_status": 200, "content_type": "application/json", "sha256": "199eb4a1a22cad8c29bb2ed48a56c2ecc0a51a291dedb8b964236a949abe903a", "bytes": 2966, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs2180439.json", "note": "GWAS Catalog REST V2 associations for rs2180439 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-016", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1160312&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1160312&size=200", "http_status": 200, "content_type": "application/json", "sha256": "34067b8978eb4ad42b3db245df423d96c3376de8b5d1d1dbebae3c02ea8189a6", "bytes": 3954, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs1160312.json", "note": "GWAS Catalog REST V2 associations for rs1160312 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-017", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10908366&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10908366&size=200", "http_status": 200, "content_type": "application/json", "sha256": "258a50245f947c39884c7df1c57b2cc8d053b931fec6081c0582807f24f5cdaa", "bytes": 3757, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs10908366.json", "note": "GWAS Catalog REST V2 associations for rs10908366 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-018", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1511061&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1511061&size=200", "http_status": 200, "content_type": "application/json", "sha256": "f7dd9f673954be691bf8bc24b92caa53fdba985095e0909547dc2df50929f78b", "bytes": 178, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs1511061.json", "note": "GWAS Catalog REST V2 associations for rs1511061 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-019", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2497938&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2497938&size=200", "http_status": 200, "content_type": "application/json", "sha256": "a1bab81e2ff1f76a74864fb813fdf9ec61aab238a8714687c5693907dcbbddc3", "bytes": 4820, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs2497938.json", "note": "GWAS Catalog REST V2 associations for rs2497938 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-020", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1385699&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs1385699&size=200", "http_status": 200, "content_type": "application/json", "sha256": "aa8ef05062e9cb92ba3fc3f26502a433eb18f5d60dea34911704e2d5c3b126e6", "bytes": 178, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs1385699.json", "note": "GWAS Catalog REST V2 associations for rs1385699 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-021", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4793158&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4793158&size=200", "http_status": 200, "content_type": "application/json", "sha256": "19c1962a1e894514a00f72694e8704682eb1bd5ef677e3a4686eb0fe811788f0", "bytes": 178, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs4793158.json", "note": "GWAS Catalog REST V2 associations for rs4793158 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-022", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2163085&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs2163085&size=200", "http_status": 200, "content_type": "application/json", "sha256": "7262ccc873ab3653a94bef7d39cc0ce82c2c8770fb7b6cbf1d17e84628047c85", "bytes": 178, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs2163085.json", "note": "GWAS Catalog REST V2 associations for rs2163085 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-023", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7814359&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7814359&size=200", "http_status": 200, "content_type": "application/json", "sha256": "1a5f5a97c186cb120e8c2337b5d0a36bc51a0f752480984449955622fb86ec4a", "bytes": 178, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs7814359.json", "note": "GWAS Catalog REST V2 associations for rs7814359 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-024", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6152&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6152&size=200", "http_status": 200, "content_type": "application/json", "sha256": "4783ff9195517e925343be74661f7eeb16a7df9ed9d75115695db10777e2e927", "bytes": 175, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs6152.json", "note": "GWAS Catalog REST V2 associations for rs6152 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-025", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/homo_sapiens?pops=1", "final_url": "https://rest.ensembl.org/variation/homo_sapiens?pops=1", "http_status": 200, "content_type": null, "sha256": "9a5ddd1b5310a0ffa7ac54560dc25819a923ad5cb798b8bf38943a64e572c42d", "bytes": 646886, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ens38_cand1.json", "note": "Ensembl GRCh38 batch variation POST with pops=1 for the 53-rsID shortlist; forward alleles and gnomAD/1000G/ALFA frequencies."}
{"id": "R-X-026", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9287638&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs9287638&size=200", "http_status": 200, "content_type": "application/json", "sha256": "b7671469d0173d5ccfdc6cf3d3dd327d66da368963c5e343b20067d4d904586d", "bytes": 2005, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs9287638.json", "note": "GWAS Catalog REST V2 associations for rs9287638 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-027", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6945541&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6945541&size=200", "http_status": 200, "content_type": "application/json", "sha256": "0e1fe0b3fbbe12cb8ca32d3c1081762d529e33a418064710f42cc50a378d5d4d", "bytes": 2005, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs6945541.json", "note": "GWAS Catalog REST V2 associations for rs6945541 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-028", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10502861&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs10502861&size=200", "http_status": 200, "content_type": "application/json", "sha256": "591d03e2a8b911cbae297e64a9896c547c4fd8ec91ad70fe074b2748e7f75dd7", "bytes": 2842, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs10502861.json", "note": "GWAS Catalog REST V2 associations for rs10502861 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-029", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12373124&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12373124&size=200", "http_status": 200, "content_type": "application/json", "sha256": "fcde58e67d4ca736e77ef49b1d50a7b1cde0e16dab6143131ab917677b09a3c7", "bytes": 2010, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs12373124.json", "note": "GWAS Catalog REST V2 associations for rs12373124 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-030", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12821256&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12821256&size=200", "http_status": 200, "content_type": "application/json", "sha256": "5a496e13e218e12d289a3c5986c2e7c410e0eb9d9f876fcd7730984fc98a12b3", "bytes": 8528, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs12821256.json", "note": "GWAS Catalog REST V2 associations for rs12821256 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-031", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12896399&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12896399&size=200", "http_status": 200, "content_type": "application/json", "sha256": "572013c2f7acc442fdd6d5cea1aac25f5e9b124b072149f7629473186b2975c4", "bytes": 15932, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs12896399.json", "note": "GWAS Catalog REST V2 associations for rs12896399 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-032", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs33980500&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs33980500&size=200", "http_status": 200, "content_type": "application/json", "sha256": "24e2e18d401b64507e6bc51c09d1eb06bb26dc171d9afcb883774b9e3853de90", "bytes": 16889, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs33980500.json", "note": "GWAS Catalog REST V2 associations for rs33980500 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-033", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7709212&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs7709212&size=200", "http_status": 200, "content_type": "application/json", "sha256": "24abbf6ddee65b406ac5cd6e958378cf03cc922881152eea5cef7c659a70e1f0", "bytes": 4734, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs7709212.json", "note": "GWAS Catalog REST V2 associations for rs7709212 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-034", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4795067&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs4795067&size=200", "http_status": 200, "content_type": "application/json", "sha256": "b25fa7556bbad4a8c199a3b129ddc21007daaff850d0e67ae47a5b2731066429", "bytes": 6429, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs4795067.json", "note": "GWAS Catalog REST V2 associations for rs4795067 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-035", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs479844&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs479844&size=200", "http_status": 200, "content_type": "application/json", "sha256": "923d7ccd6ea421390a520c047ef2b544692b4bf2449308b77f6cdf2e4477a666", "bytes": 26415, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs479844.json", "note": "GWAS Catalog REST V2 associations for rs479844 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-036", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6010620&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs6010620&size=200", "http_status": 200, "content_type": "application/json", "sha256": "1cd80d603a55f32b47234f5199f4b5a6f5dc03afcb24c713199d72577aa2af68", "bytes": 9403, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs6010620.json", "note": "GWAS Catalog REST V2 associations for rs6010620 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-037", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12153855&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12153855&size=200", "http_status": 200, "content_type": "application/json", "sha256": "9356e7bf84672431c6bae8a8b1d6c13123bd36d6a7565f573c6f61d1fb0181d4", "bytes": 2997, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs12153855.json", "note": "GWAS Catalog REST V2 associations for rs12153855 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-038", "source": "S-GWASCAT-V2", "method": "api", "requested_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12144049&size=200", "final_url": "https://www.ebi.ac.uk/gwas/rest/api/v2/associations?rs_id=rs12144049&size=200", "http_status": 200, "content_type": "application/json", "sha256": "87c7244feff8e1db5abdf692274f411c0aa49a0e1179ef5ac8d12362c19fd39c", "bytes": 6528, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/snpassoc_rs12144049.json", "note": "GWAS Catalog REST V2 associations for rs12144049 (all pages up to size 200); effect alleles and betas read per record."}
{"id": "R-X-039", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://grch37.rest.ensembl.org/variation/homo_sapiens?pops=1", "final_url": "https://grch37.rest.ensembl.org/variation/homo_sapiens?pops=1", "http_status": 200, "content_type": null, "sha256": "e1cf9b2c9538b0840f2e3d070ac87acab6700bc199e2a6e83fc942aece84cf0a", "bytes": 405422, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ens37_cand1.json", "note": "Ensembl GRCh37 batch variation POST for the same shortlist; used to check manifest positions."}
{"id": "R-X-040", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:25903422%20AND%20SRC:MED&format=json&resultType=core", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:25903422%20AND%20SRC:MED&format=json&resultType=core", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "d43a1b3a371b69830f36e5e385168466c4178bdbe6579846e203c38c87ac1035", "bytes": 24236, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_search_25903422.json", "note": "Europe PMC core record lookup by PMID (open-access status and PMCID)."}
{"id": "R-X-041", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4423213/fullTextXML", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4423213/fullTextXML", "http_status": 200, "content_type": "application/xml", "sha256": "bf98c2f9f4aca6a71eefba320723b6cf6743e841f32bbdda6e89ff064db6c038", "bytes": 168892, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_ft_25903422.xml", "note": "Europe PMC open-access full text XML."}
{"id": "R-X-042", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:28196072%20AND%20SRC:MED&format=json&resultType=core", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:28196072%20AND%20SRC:MED&format=json&resultType=core", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "295e6d254748371265e75b7f6c774218805fc10e2a7979e1a98e2aec2a9a5ef0", "bytes": 10817, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_search_28196072.json", "note": "Europe PMC core record lookup by PMID (open-access status and PMCID)."}
{"id": "R-X-043", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5308812/fullTextXML", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5308812/fullTextXML", "http_status": 200, "content_type": "application/xml", "sha256": "730c527de760c6375a03feb43b562ee2a7d5d86f364e3f65ec82d6f94158120f", "bytes": 151714, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_ft_28196072.xml", "note": "Europe PMC open-access full text XML."}
{"id": "R-X-044", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:26626624%20AND%20SRC:MED&format=json&resultType=core", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:26626624%20AND%20SRC:MED&format=json&resultType=core", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "542279c42851bac0ddfa770280f64f08ac77612ac5e18492e610e67b170d8125", "bytes": 22438, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_search_26626624.json", "note": "Europe PMC core record lookup by PMID (open-access status and PMCID)."}
{"id": "R-X-045", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:22197932%20AND%20SRC:MED&format=json&resultType=core", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:22197932%20AND%20SRC:MED&format=json&resultType=core", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "69fe87e81d6d90890f4311686582f1a06a1bf4711fda29741c0274c42e354efb", "bytes": 25719, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_search_22197932.json", "note": "Europe PMC core record lookup by PMID (open-access status and PMCID)."}
{"id": "R-X-046", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC3272375/fullTextXML", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC3272375/fullTextXML", "http_status": 200, "content_type": "application/xml", "sha256": "370fd0bd76447c4d3387e7e6b4d14501034640b8d1b35cbdeee5e14a77c01f69", "bytes": 113468, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_ft_22197932.xml", "note": "Europe PMC open-access full text XML."}
{"id": "R-X-047", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:34454985%20AND%20SRC:MED&format=json&resultType=core", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:34454985%20AND%20SRC:MED&format=json&resultType=core", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "1e1d8c0dfb9875f1e6f418c34c478a550dbcee13ae60860781e293937fdad5c4", "bytes": 10929, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_search_34454985.json", "note": "Europe PMC core record lookup by PMID (open-access status and PMCID)."}
{"id": "R-X-048", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:18483556%20AND%20SRC:MED&format=json&resultType=core", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:18483556%20AND%20SRC:MED&format=json&resultType=core", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "e1518c5d5ed1d3c581cec9692ffd293c444fd9624c88937e65065ae209ca3084", "bytes": 9886, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_search_18483556.json", "note": "Europe PMC core record lookup by PMID (open-access status and PMCID)."}
{"id": "R-X-049", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:17952075%20AND%20SRC:MED&format=json&resultType=core", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:17952075%20AND%20SRC:MED&format=json&resultType=core", "http_status": 200, "content_type": "application/json;charset=UTF-8", "sha256": "9d49d537780404f663bbc17c5a42825c29d0d5de9ee410e73afd904e673a0a8b", "bytes": 8829, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_search_17952075.json", "note": "Europe PMC core record lookup by PMID (open-access status and PMCID)."}
{"id": "R-X-050", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC2367449/fullTextXML", "final_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC2367449/fullTextXML", "http_status": 200, "content_type": "application/xml", "sha256": "210aec9856dfb4f9585b9df6e6029989999b816b2f8ad94471b328047b683145", "bytes": 200174, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/epmc_ft_18483556b.xml", "note": "Europe PMC open-access full text XML. The first attempt for PMC2367449 returned HTTP 504; the body in this file (18483556b) is the successful retry."}
{"id": "R-X-051", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/1:10973025-10973025?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/1:10973025-10973025?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "efb56b25e112d5b23d91144b1ddb0a4f37c8e4a86c3d2a5eaffe82166029fca3", "bytes": 462, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs12565727.json", "note": "Ensembl overlap/region (genes) for rs12565727 GRCh38; gene label check."}
{"id": "R-X-052", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/7:18838251-18838251?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/7:18838251-18838251?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "8fe78d1164b7c46d1e932a5d91df6ef414c9108cea72daee78f97378a7854a02", "bytes": 421, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs2073963.json", "note": "Ensembl overlap/region (genes) for rs2073963 GRCh38; gene label check."}
{"id": "R-X-053", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/X:67343176-67343176?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/X:67343176-67343176?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945", "bytes": 2, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs2497938.json", "note": "Ensembl overlap/region (genes) for rs2497938 GRCh38; gene label check."}
{"id": "R-X-054", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/2:238785990-238785990?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/2:238785990-238785990?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945", "bytes": 2, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs9287638.json", "note": "Ensembl overlap/region (genes) for rs9287638 GRCh38; gene label check."}
{"id": "R-X-055", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/7:69146973-69146973?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/7:69146973-69146973?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "a246ad1ec89d3de187690154cbd74be3d95b40ac19b54472de2b19fc8655de8f", "bytes": 327, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs6945541.json", "note": "Ensembl overlap/region (genes) for rs6945541 GRCh38; gene label check."}
{"id": "R-X-056", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/18:45220183-45220183?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/18:45220183-45220183?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "4db2bb02429cc7c4538ac7cbcfe1d5c748a4eafcf70fe61a04d8cfd1edd28bb9", "bytes": 416, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs10502861.json", "note": "Ensembl overlap/region (genes) for rs10502861 GRCh38; gene label check."}
{"id": "R-X-057", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/12:88934558-88934558?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/12:88934558-88934558?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945", "bytes": 2, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs12821256.json", "note": "Ensembl overlap/region (genes) for rs12821256 GRCh38; gene label check."}
{"id": "R-X-058", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/14:92307319-92307319?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/14:92307319-92307319?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "fa414090c0a15b9397130c9a1ca6615896f8b863f43d51b9fe9a971b71c40071", "bytes": 341, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs12896399.json", "note": "Ensembl overlap/region (genes) for rs12896399 GRCh38; gene label check."}
{"id": "R-X-059", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/6:111592059-111592059?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/6:111592059-111592059?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "d474ee19b95bb1684e49bbd1cc4e2645e2c54ed293cb6f749ee5fc4113cf655a", "bytes": 836, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs33980500.json", "note": "Ensembl overlap/region (genes) for rs33980500 GRCh38; gene label check."}
{"id": "R-X-060", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/5:159337169-159337169?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/5:159337169-159337169?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "b8c40f57e2c46fb1387ad098aaa50e9a7732d3352f2672a773b6cf2103d398ea", "bytes": 398, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs7709212.json", "note": "Ensembl overlap/region (genes) for rs7709212 GRCh38; gene label check."}
{"id": "R-X-061", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/2:102355405-102355405?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/2:102355405-102355405?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "55abc25c654c99995e282feb829b3af3e17aed5e4b134698bf80d915d4d2f0b2", "bytes": 427, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs13015714.json", "note": "Ensembl overlap/region (genes) for rs13015714 GRCh38; gene label check."}
{"id": "R-X-062", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/11:65784486-65784486?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/11:65784486-65784486?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945", "bytes": 2, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs479844.json", "note": "Ensembl overlap/region (genes) for rs479844 GRCh38; gene label check."}
{"id": "R-X-063", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/overlap/region/human/20:63678486-63678486?feature=gene;content-type=application/json", "final_url": "https://rest.ensembl.org/overlap/region/human/20:63678486-63678486?feature=gene;content-type=application/json", "http_status": 200, "content_type": "application/json", "sha256": "d36a540e13ee5fd3fe1c7626984063fdfb6b8fb84eaaac3fe5c1e007fa277d93", "bytes": 875, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/ensov_rs6010620.json", "note": "Ensembl overlap/region (genes) for rs6010620 GRCh38; gene label check."}
{"id": "R-X-REL", "source": "S-X-GWASCAT-RELEASE", "method": "download", "requested_url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "final_url": "https://ftp.ebi.ac.uk/pub/databases/gwas/releases/latest/gwas-catalog-associations_ontology-annotated-full.zip", "http_status": 200, "content_type": "application/zip", "sha256": "9b05ae5a97e4a6346ef7252a8822142d9fbb850fa45d9749a0977c9b948bc4ba", "bytes": 73553699, "retrieved_at": "2026-12-15", "content_check": "ok_manifest", "stored_at": "research/artifacts/exp-skin-hair-2026-12-15/gwas-release/gwas-catalog-associations_ontology-annotated-full.zip", "note": "Release file (last modified 2026-12-08), 1,213,683 association rows. First attempt truncated at about 18 MB (SSL EOF) and was resumed with curl -C - to the full length. Filtered locally to 21,878 skin/hair-related rows (skin_hair_extract.tsv) for trait-level discovery only; every verdict was re-checked against V2 ?rs_id= records."}
```

### Claims
```jsonl
{"id": "C-X-rs12565727-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs12565727", "statement": "rs12565727 effect allele A (early-onset male-pattern baldness): Lead allele A, OR 1.33 (1.22-1.45), P 9.07e-11. | G allele lowers the baldness score (beta -0.11), so A raises it; the same cohort family is counted once with other UK Biobank baldness studies. | Replication of the Li et al. loci in independent cohorts (registry C-LIU2016-*).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "A", "direction": "risk"}, "markers": ["rs12565727"], "retrieval_ids": ["R-X-013"]}
{"id": "C-X-rs12565727-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs12565727 GRCh38 1:10973025-10973025, Ensembl alleles A/G; alleles with frequency >= 0.001: ['A', 'G']. A/G; gnomAD G 0.305 / A 0.695; 1KG EUR A 0.762; effect allele A is the major allele but below 90% in every continental group, so it is counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["A", "G"]}, "markers": ["rs12565727"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs2073963-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2073963", "statement": "rs2073963 effect allele G (early-onset male-pattern baldness): Lead allele G, OR 1.29 (1.20-1.38), P 1.08e-12. | G allele raises the baldness score (beta +0.10).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "G", "direction": "risk"}, "markers": ["rs2073963"], "retrieval_ids": ["R-X-014"]}
{"id": "C-X-rs2073963-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs2073963 GRCh38 7:18838251-18838251, Ensembl alleles T/G; alleles with frequency >= 0.001: ['T', 'G']. T/G; gnomAD G 0.431 / T 0.569; 1KG EUR G 0.39; effect allele G counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["T", "G"]}, "markers": ["rs2073963"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs2497938-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs2497938", "statement": "rs2497938 effect allele T (early-onset male-pattern baldness): Risk allele T, OR 2.20 (2.04-2.37), P 2.4e-91. | C allele lowers the baldness score (beta -0.53), so T raises it. | Independent cohort replication (registry C-LIU2016-rs2497938).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "T", "direction": "risk"}, "markers": ["rs2497938"], "retrieval_ids": ["R-X-019"]}
{"id": "C-X-rs2497938-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs2497938 GRCh38 X:67343176-67343176, Ensembl alleles T/C; alleles with frequency >= 0.001: ['T', 'C']. T/C on chrX; gnomAD T 0.640 / C 0.359; NFE T 0.816; EAS T 0.999 (monomorphic); AFR C 0.952. Effect allele T is below 90% globally and in Europeans (counted directly) but is above 90% in East Asian groups, where the site is monomorphic and uninformative.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["T", "C"]}, "markers": ["rs2497938"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs9287638-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs9287638", "statement": "rs9287638 effect allele A (early-onset male-pattern baldness): Catalog record GCST001548, A allele. | A allele raises the baldness score (beta +0.08).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "A", "direction": "risk"}, "markers": ["rs9287638"], "retrieval_ids": ["R-X-026"]}
{"id": "C-X-rs9287638-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs9287638 GRCh38 2:238785990-238785990, Ensembl alleles C/A/T; alleles with frequency >= 0.001: ['C', 'A']. C/A (rare T below 0.1%); gnomAD A 0.402 / C 0.598; effect allele A counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["C", "A"]}, "markers": ["rs9287638"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs6945541-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs6945541", "statement": "rs6945541 effect allele C (early-onset male-pattern baldness): Catalog record GCST001548, C allele. | T allele lowers the baldness score (beta -0.08), so C raises it.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "C", "direction": "risk"}, "markers": ["rs6945541"], "retrieval_ids": ["R-X-027"]}
{"id": "C-X-rs6945541-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs6945541 GRCh38 7:69146973-69146973, Ensembl alleles C/T; alleles with frequency >= 0.001: ['C', 'T']. C/T; gnomAD C 0.321 / T 0.679; NFE C 0.449; EAS C 0.030; effect allele C counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["C", "T"]}, "markers": ["rs6945541"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs10502861-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs10502861", "statement": "rs10502861 effect allele C (early-onset male-pattern baldness): Catalog record GCST001548, C allele. | T allele lowers the baldness score (beta -0.07), so C raises it.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "C", "direction": "risk"}, "markers": ["rs10502861"], "retrieval_ids": ["R-X-028"]}
{"id": "C-X-rs10502861-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs10502861 GRCh38 18:45220183-45220183, Ensembl alleles C/T; alleles with frequency >= 0.001: ['C', 'T']. C/T; gnomAD C 0.682 / T 0.318; NFE C 0.728; effect allele C counted directly (below 90% everywhere).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["C", "T"]}, "markers": ["rs10502861"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs12821256-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs12821256", "statement": "rs12821256 effect allele C (blond versus brown hair colour): Blond versus brown hair, C allele, P 4e-30. | C allele associated with blond (versus brown/black) hair, P below 1e-300 in the catalog record. | Concordant direction; cohort overlaps with older NHS work so counted separately from the two above only for direction.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "C", "direction": "trait"}, "markers": ["rs12821256"], "retrieval_ids": ["R-X-030"]}
{"id": "C-X-rs12821256-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs12821256 GRCh38 12:88934558-88934558, Ensembl alleles T/A/C/G; alleles with frequency >= 0.001: ['T', 'C']. T/C (forward); gnomAD C 0.068 / T 0.931; NFE C 0.109; EAS and AFR monomorphic T. Counted allele C is the minor allele.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["T", "C"]}, "markers": ["rs12821256"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs12896399-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs12896399", "statement": "rs12896399 effect allele T (blond versus brown hair colour): Blond versus brown hair, T allele (frequency 0.44), P 1e-48. | Direction read from the paper table: the G (variant) allele has a positive beta on a black-to-blonde score on which the lighter-hair HERC2 variant has a negative beta, so T is the lighter-hair allele; coding is inferred by calibration in the same table.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "T", "direction": "trait"}, "markers": ["rs12896399"], "retrieval_ids": ["R-X-031"]}
{"id": "C-X-rs12896399-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs12896399 GRCh38 14:92307319-92307319, Ensembl alleles G/A/T; alleles with frequency >= 0.001: ['G', 'T']. T/G (forward; Ensembl lists G/A/T with rare A below 0.1%); gnomAD T 0.318 / G 0.682; NFE T 0.441; counted allele T is not above 90% anywhere except AFR G.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["G", "T"]}, "markers": ["rs12896399"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs33980500-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs33980500", "statement": "rs33980500 effect allele T (psoriasis and psoriatic arthritis): T allele, psoriatic arthritis, P 1e-20 (catalog record). | C allele lowers psoriasis (beta about -0.19 to -0.21), so T raises it. | T allele, psoriasis record P 1e-24 (catalog).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "T", "direction": "risk"}, "markers": ["rs33980500"], "retrieval_ids": ["R-X-032"]}
{"id": "C-X-rs33980500-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs33980500 GRCh38 6:111592059-111592059, Ensembl alleles C/A/T; alleles with frequency >= 0.001: ['C', 'T']. C/T; gnomAD T 0.095 / C 0.905; NFE T 0.074; EAS T 0.007; AFR T 0.143. Effect allele T is the minor allele and is counted directly (the reference allele C is above 90%).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["C", "T"]}, "markers": ["rs33980500"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs7709212-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs7709212", "statement": "rs7709212 effect allele T (psoriasis): T allele, OR 1.38, P 2.4e-30 in the combined discovery samples; independent of two other IL12B signals. | T allele, psoriasis vulgaris, P 2e-42 (catalog record).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "T", "direction": "risk"}, "markers": ["rs7709212"], "retrieval_ids": ["R-X-033"]}
{"id": "C-X-rs7709212-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs7709212 GRCh38 5:159337169-159337169, Ensembl alleles T/C; alleles with frequency >= 0.001: ['T', 'C']. T/C (forward); gnomAD T 0.658 / C 0.342; NFE T 0.664; effect allele T counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["T", "C"]}, "markers": ["rs7709212"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs13015714-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs13015714", "statement": "rs13015714 effect allele G (atopic dermatitis): G allele, OR 1.10 (1.07-1.14), P 2e-12 (catalog). | G allele, OR 1.27 (1.20-1.34), P 8e-18 (catalog).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "G", "direction": "risk"}, "markers": ["rs13015714"], "retrieval_ids": []}
{"id": "C-X-rs13015714-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs13015714 GRCh38 2:102355405-102355405, Ensembl alleles G/A/T; alleles with frequency >= 0.001: ['G', 'T']. G/T (Ensembl lists rare A below 0.1%); gnomAD G 0.232 / T 0.768; NFE G 0.231; EAS G 0.437; effect allele G counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["G", "T"]}, "markers": ["rs13015714"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs479844-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs479844", "statement": "rs479844 effect allele G (atopic dermatitis): G allele, CI 1.10-1.18, P 1e-13 (catalog). | A allele OR 0.93 (0.91-0.95), P 2e-12, so G raises. | A allele beta -0.081, P 4e-20, so G raises.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "G", "direction": "risk"}, "markers": ["rs479844"], "retrieval_ids": ["R-X-035"]}
{"id": "C-X-rs479844-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs479844 GRCh38 11:65784486-65784486, Ensembl alleles A/C/G; alleles with frequency >= 0.001: ['A', 'G']. A/G (Ensembl lists rare C below 0.1%); gnomAD G 0.445 / A 0.555; NFE G 0.439; EAS G 0.256; effect allele G counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["A", "G"]}, "markers": ["rs479844"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-rs6010620-GWAS", "source": "S-GWASCAT-V2", "locator": "associations?rs_id=rs6010620", "statement": "rs6010620 effect allele G (atopic dermatitis): G allele, CI 1.06-1.13, P 2e-09 (catalog). | G allele beta +0.15 to +0.17, P 5e-18 and 7e-10 (catalog).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"effect_allele": "G", "direction": "risk"}, "markers": ["rs6010620"], "retrieval_ids": ["R-X-036"]}
{"id": "C-X-rs6010620-ALLELES", "source": "S-ENSEMBL", "locator": "POST /variation/homo_sapiens?pops=1 (GRCh38)", "statement": "rs6010620 GRCh38 20:63678486-63678486, Ensembl alleles A/C/G/T; alleles with frequency >= 0.001: ['A', 'G']. A/G (Ensembl lists T below 0.1%); gnomAD G 0.801 / A 0.199; NFE G 0.773; EAS G 0.293; effect allele G is below 90% everywhere and counted directly.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"expected_plus_alleles": ["A", "G"]}, "markers": ["rs6010620"], "retrieval_ids": ["R-X-025"]}
{"id": "C-X-ARRAY-MEMBERSHIP-2026-12-15", "source": "S-ILLUMINA-GSA-V3", "locator": "Name/Chr/MapInfo of the four retained manifests, queried through the read-only index built by the hormone expansion agent (research/artifacts/exp-hormone-2026-12-15/manifest_index.sqlite); positions checked to Ensembl GRCh37", "statement": "Manifest membership for the 53-rsID skin/hair shortlist (per revision, names including 'GSA-' and '.n' variants). Index row counts equal the published locus counts (618,540 / 665,608 / 654,027 / 714,238). Positions agree with Ensembl GRCh37 except rs2164983 (GRCh37 maps to a patch). Manifest presence only: vendor-chip presence is not proven.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "values": {"rs12565727": ["GSAv1", "GSAv2", "GSAv3"], "rs2073963": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs2497938": ["GSAv1", "GSAv2", "GSAv3"], "rs9287638": ["GSAv1", "GSAv2", "GSAv3"], "rs6945541": ["GSAv1", "GSAv2", "GSAv3"], "rs10502861": ["GSAv1", "GSAv2", "GSAv3"], "rs12373124": ["GSAv3"], "rs7534070": ["GSAv1", "GSAv2", "GSAv3"], "rs2180439": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs6047844": ["GSAv1", "GSAv2", "GSAv3"], "rs6625163": ["GSAv1", "GSAv2", "GSAv3"], "rs12821256": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs12896399": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs1667394": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs33980500": ["GSAv1", "GSAv2", "GSAv3"], "rs12720356": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs17716942": ["GSAv1", "GSAv2", "GSAv3"], "rs6677595": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs27524": ["GSAv1", "GSAv2", "GSAv3"], "rs12586317": ["GSAv1", "GSAv2", "GSAv3"], "rs495337": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs2066808": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs7709212": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs9988642": ["GSAv1", "GSAv2", "GSAv3"], "rs2082412": ["GSAv1", "GSAv2", "GSAv3"], "rs3213094": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs4795067": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs10484554": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs11652075": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs13015714": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs479844": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs6010620": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs12153855": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs12144049": ["GSAv1", "GSAv2", "GSAv3"], "rs59039403": ["GSAv1", "GSAv2", "GSAv3"], "rs909341": ["GSAv1", "GSAv2", "GSAv3"], "rs2164983": ["GSAv1", "GSAv2", "GSAv3"], "rs10888499": ["GSAv1", "GSAv2", "GSAv3"], "rs229527": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs8192917": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs706779": ["GSAv1", "GSAv2", "GSAv3"], "rs2111485": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs3118470": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs10512572": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs35383942": ["GSAv1", "GSAv2", "GSAv3"], "rs1511061": ["GSAv2", "GSAv3"], "rs1385699": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs4793158": [], "rs2163085": [], "rs7814359": ["GSAv1", "GSAv2", "GSAv3", "OE24"], "rs6152": [], "rs10908366": ["OE24"], "rs1160312": ["GSAv1", "GSAv2", "GSAv3", "OE24"]}, "markers": ["rs10484554", "rs10502861", "rs10512572", "rs10888499", "rs10908366", "rs1160312", "rs11652075", "rs12144049", "rs12153855", "rs12373124", "rs12565727", "rs12586317", "rs12720356", "rs12821256", "rs12896399", "rs13015714", "rs1385699", "rs1511061", "rs1667394", "rs17716942", "rs2066808", "rs2073963", "rs2082412", "rs2111485", "rs2163085", "rs2164983", "rs2180439", "rs229527", "rs2497938", "rs27524", "rs3118470", "rs3213094", "rs33980500", "rs35383942", "rs4793158", "rs4795067", "rs479844", "rs495337", "rs59039403", "rs6010620", "rs6047844", "rs6152", "rs6625163", "rs6677595", "rs6945541", "rs706779", "rs7534070", "rs7709212", "rs7814359", "rs8192917", "rs909341", "rs9287638", "rs9988642"], "retrieval_ids": ["R-X-039"]}
{"id": "C-X-HAIR-BACKLOG-NO-CATALOG", "source": "S-GWASCAT-V2", "locator": "associations?rs_id= returned an empty list", "statement": "GWAS Catalog V2 holds no association record for rs1511061, rs1385699, rs4793158, rs2163085, rs7814359 or rs6152. Direction cannot be recomputed for these markers from the catalog.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "markers": ["rs1511061", "rs1385699", "rs4793158", "rs2163085", "rs7814359", "rs6152"], "retrieval_ids": ["R-X-018", "R-X-020", "R-X-021", "R-X-022", "R-X-023", "R-X-024"]}
{"id": "C-X-YIN2015-IFIH1-CONDITIONAL", "source": "S-X-YIN2015", "locator": "Results, conditional analysis paragraph", "statement": "Conditioning on rs1990760 abolished the previously reported independent associations at rs2111485 and rs17716942; IL12B harbours three independent signals (rs7709212 OR 1.38 P 2.44e-30, rs4921493, rs2853694).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "markers": ["rs17716942", "rs2111485", "rs7709212"], "retrieval_ids": ["R-X-041"]}
{"id": "C-X-HAN2008-RS12896399-DIRECTION", "source": "S-X-HAN2008", "locator": "Table 1 (hair colour, black to blonde) and Table 4", "statement": "On the black-to-blonde score the HERC2 variant allele rs12913832-A has beta -0.37 (lighter hair) while SLC24A4 rs12896399 variant allele G has beta +0.14 to +0.18, so on the same scale G is the darker-hair allele and T the lighter-hair allele; this is a calibration inference within the table, not an explicit coding statement.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "markers": ["rs12896399", "rs12913832"], "retrieval_ids": ["R-X-050"]}
{"id": "C-X-GWAS-RELEASE-SCREEN", "source": "S-X-GWASCAT-RELEASE", "locator": "TSV columns MAPPED_TRAIT, SNPS, STUDY ACCESSION, PUBMEDID, P-VALUE", "statement": "1,213,683 rows; 21,878 skin/hair rows kept. Screen: at least two distinct PMIDs at P <= 5e-8 within a trait group and presence on at least one manifest, giving about 1,000 pairs (about 440 on arrays). Group counts (on-array multi-study rsIDs): skin cancers 96, psoriasis 69, atopic dermatitis 59, baldness 53, hair colour 37, other skin 26, skin pigmentation 21, tanning/sunburn 7, vitiligo 5, hair shape 2, rosacea 2, keloid 2, facial/body hair 1, alopecia areata 1, acne 1, hidradenitis 1.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R-X-REL"]}
```

### History
```jsonl
{"id": "H-X-001", "claim": "C-X-rs12565727-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-002", "claim": "C-X-rs12565727-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-003", "claim": "C-X-rs2073963-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-004", "claim": "C-X-rs2073963-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-005", "claim": "C-X-rs2497938-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-006", "claim": "C-X-rs2497938-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-007", "claim": "C-X-rs9287638-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-008", "claim": "C-X-rs9287638-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-009", "claim": "C-X-rs6945541-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-010", "claim": "C-X-rs6945541-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-011", "claim": "C-X-rs10502861-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-012", "claim": "C-X-rs10502861-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-013", "claim": "C-X-rs12821256-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-014", "claim": "C-X-rs12821256-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-015", "claim": "C-X-rs12896399-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-016", "claim": "C-X-rs12896399-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-017", "claim": "C-X-rs33980500-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-018", "claim": "C-X-rs33980500-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-019", "claim": "C-X-rs7709212-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-020", "claim": "C-X-rs7709212-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-021", "claim": "C-X-rs13015714-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-022", "claim": "C-X-rs13015714-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-023", "claim": "C-X-rs479844-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-024", "claim": "C-X-rs479844-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-025", "claim": "C-X-rs6010620-GWAS", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-026", "claim": "C-X-rs6010620-ALLELES", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-027", "claim": "C-X-ARRAY-MEMBERSHIP-2026-12-15", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-028", "claim": "C-X-HAIR-BACKLOG-NO-CATALOG", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-029", "claim": "C-X-YIN2015-IFIH1-CONDITIONAL", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-030", "claim": "C-X-HAN2008-RS12896399-DIRECTION", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
{"id": "H-X-031", "claim": "C-X-GWAS-RELEASE-SCREEN", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry drafted by the skin/hair expansion dossier (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md). Values re-read against the stored artifacts."}
```

The rs12565727/rs2073963/rs2497938 Li 2012 effect-evidence entries rely on the existing registry claims (read earlier from R023); the study-level statements above for the other rows rest on GWAS Catalog records and are marked `unverified` in `effect_evidence` where the paper text was not read.

## 6. (d) Files an integrator must touch for the PROMOTE rows

Per `AGENTS.md`, for the new rows in `skin_hair_dermatology`:

1. `src/lib/marker-packs/skin_hair_dermatology.json`: append the 13 rows from section 4.
2. `src-tauri/App/Data/marker-packs/skin_hair_dermatology.json`: mirror the pack byte-for-byte (the packs are mirrored; do not edit one without the other).
3. `src/lib/marker-packs/discovery_catalog.json` and its mirror: append the 13 discovery rows.
4. `src/lib/marker-packs/layperson_translations.json` and its mirror: append the 13 entries to `translations`.
5. `src/lib/marker-packs/runtime_validation_summary.json` (and mirror): `pack_counts.skin_hair_dermatology` 47 to 60 and `discovery_records` 947 to 960; recompute from the files because other expansion agents are adding rows to other packs and to `discovery_records` at the same time.
6. `src/lib/markerPackAlleles.test.ts` (locate with `grep -rn markerPackAlleles src`): add each rsID with its expected forward alleles and counted allele (the effect-allele tests for new GRCh38 rows).
7. Hair guidance: not required for correctness. If the integrator also wants the AGA rows named in `hair_health_guidance.json` (`androgenetic_alopecia_genetic_architecture` topic context), edit it together with `research_taxonomy.json` and re-run `src/lib/hairDeltaPacks.test.ts`.
8. Verification commands (check `package.json` scripts first): `pnpm run audit:resources`, `pnpm run validate:packs`, `pnpm run audit:directional-copy` (the new `risk`/`trait` rows with stated direction are the likeliest to trip it), then `pnpm test` and `pnpm run check` with `tauri:dev` stopped.
Pre-validation already done (in a throwaway copy under the session scratchpad, not the repo): the 13 rows, 13 layperson entries and 13 discovery rows were appended to copies of both the source and mirror packs and run through `scripts/validate_marker_packs.mjs` (passed: 25 packs, 1245 markers), `scripts/audit_directional_copy.mjs` (Issues: none) and `scripts/audit_resource_quality.mjs` (the only errors were the expected stale `runtime_validation_summary.json` counts: `pack_counts.skin_hair_dermatology` expects 60 and `discovery_records` expects 960). Cargo/Vitest tests, `markerPackAlleles.test.ts` and the registry validator were NOT run.
9. `pnpm run packs:shipped-hashes`: pre-release only, after the pack content is final.
10. `ARCHITECTURE.md`: regenerate with `scripts/generate_architecture.py` only if the file layout changes (it should not).
11. Evidence registry: add the sources/retrievals/claims/history from section 5 (the registry is only edited by integrators) and run the registry validation used by the project.
12. `TASKS.md`: close or re-scope the hair-loss backlog items according to section 3 (rs12565727 and rs2073963 and rs2497938 promoted; rs1511061 and rs7814359 stay unresolved with the stated missing evidence; rs10908366, rs4793158, rs2163085, rs6152 rejected).

Do not apply `effect_magnitude: large` to any row.

## 7. Decisions needed from the user

- **D1 rs2497938 (X-linked, strongest baldness locus).** It passes the six gates, but (i) the effect is an early-onset case-control OR (2.20) in European men, T is near-fixed in East Asian groups, and AFR frequency is 0.05, so applicability is narrow; (ii) how the app should count a single-allele (male) X call needs engineering confirmation; (iii) it is in LD with the already-held proxies rs1511061 (r2 0.58 CEU) and weakly with rs1385699 (r2 0.29 CEU). Options: promote as drafted, promote only after the X handling is confirmed, or keep research-only. No `large` magnitude is proposed.
- **D2 20p11 locus.** Add rs2180439 as a second tag, or only upgrade the existing rs1160312 row to a verified direction (A raises) and leave rs2180439 research-only (current recommendation).
- **D3 Array policy.** The brief's gate allows any GSA revision; this dossier required at least two revisions. rs12373124 (GSA v3 only) would become a PROMOTE candidate under the looser reading.
- **D4 Skin cancers.** 96 multi-study on-array skin-cancer rsIDs were found; they are not in this domain's pack scope. Decide which pack and agent should own them.
- **D5 Direction labelling.** Existing psoriasis/AGA rows use `context_dependent` because direction was unverified; the new rows verify direction and use `risk`. Confirm this is wanted and that `audit:directional-copy` accepts the proposed copy.
- **D6 rs6010620 pleiotropy.** Keep (copy names atopic dermatitis only) or drop because of its unrelated cancer and telomere associations.

## 8. Limits, blocked sources and open items

- No CAPTCHA, challenge, login, paywall, HTTP 403 or 429 was encountered, and nothing was evaded. GWAS Catalog V2 deep EFO paging was very slow (about 22 s per 50 rows) and one deep psoriasis page returned HTTP 500 after about two minutes; that approach was abandoned in favour of the bulk release file plus targeted `?rs_id=` calls (partial pages kept but not used). One Europe PMC full-text request returned a transient HTTP 504 and succeeded on retry.
- Full texts not read (not open access): Sulem 2007, Huffmeier 2010, Stuart 2015, Verma 2024, Paternoster 2011/2015 point estimates, Hirota 2012. Their numbers come from GWAS Catalog records and the corresponding `effect_evidence` entries are `unverified`.
- Array membership comes from another agent's read-only manifest index over the same retained manifests; it was spot-checked against the 2026-12-14 derived TSV for rs1160312, rs10908366 and rs1385699. It does not show that a given vendor chip contains the marker.
- dbSNP was not queried directly; forward alleles and frequencies are from Ensembl (which mirrors dbSNP, gnomAD and 1000 Genomes). A dbSNP/ALFA cross-check is recommended at integration.
- Unread items that could still change verdicts: Heilmann-Heimbach 2017 (PMID 28272467) and Pickrell 2016 independence from Li/UK Biobank for the other baldness loci; Jo 2026 effect allele for rs12720356; cohort overlap among the psoriasis meta-analyses for rs27524, rs2066808, rs9988642, rs11652075; Chen 2022 versus the German AD collections for rs12144049.
- Raw DNA fixtures were never opened; no personal data is included.
