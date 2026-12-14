# Phase 2 evidence findings (2026-12-14)

Research streams R1, R2, R3, R4 and R8, plus R6 follow-ups for `M-CAD-PGS000011`, from
`docs/superpowers/specs/2026-12-13-product-vision-architecture-review.md` (section 4 and the
Phase 2 row). Everything below is recorded in `research/evidence/*.jsonl` with locators and
retrieval receipts; claim IDs are given per finding. Nothing here promotes a marker, edits a
pack, changes scoring or display, or approves a model.

Registry after this pass: 52 sources (+14), 106 claims (+32, all `local`), 140 retrievals
(+59), 136 history rows (+32). `python3 scripts/research_evidence.py check` exits 0 and
`python3 -m unittest scripts.test_research_evidence` passes (23 tests).

Priority set used for R1, R2 and R4: the 93 distinct rsIDs that `pnpm run audit:eligibility`
classes as Tier 1 or medication-language rows with an array-type assay axis
(`array_unvalidated` or `array_orientation_blocked`), plus the six hair-loss candidates.

## R4: probe-specific analytical validity

Established:

- FDA DEN160026 (23andMe BeadChip v4, HumanOmniExpress-24 format) names eight of the priority
  rsIDs: rs6025, rs1799963 (also written with the internal ID i3002432), rs28929474, rs17580,
  rs429358, rs1050828, rs1800562, rs1799945. APOE rs7412 is not named.
  `C-FDA-DEN160026-variants`
- Per-genotype Sanger agreement is tabulated for rs6025, rs1799963, rs28929474, rs17580 and
  rs429358, on samples picked from the 23andMe biobank by known genotype. APOE e4 had 2.0% no
  calls and one heterozygote called homozygous. `C-FDA-DEN160026-accuracy-tabulated` (read from
  page images rendered from the retained PDF)
- For G6PD rs1050828 and HFE rs1800562 and rs1799945, FDA records only that the manufacturer
  "affirmed" the comparison was done. The G6PD row says the hemizygous genotype was not
  included, so a male G6PD call was never part of the regulated comparison.
  `C-FDA-DEN160026-accuracy-affirmed`
- Possible interfering variants inside the probe-binding region were listed but not tested.
  `C-FDA-DEN160026-interfering`
- DEN180028 (23andMe pharmacogenetics) lists alleles by star name. FDA released analytical
  data for CYP2C19 *2, *3 and *17 only. For CYP2C9, CYP2D6, CYP3A5, DPYD, TPMT, UGT1A1 and
  SLCO1B1, only the test protocols were reviewed. FDA also notes selection bias and wide
  confidence intervals. `C-FDA-DEN180028-scope`, `C-FDA-DEN180028-CYP2C19-accuracy`
- K193492 links CYP2C19 *2, *3 and *17 to rs4244285, rs4986893 and rs12248560 on a "Global
  Screening Array customized for the PGS". Its precision section writes *3 as rs41291556, which
  does not match the rest of the document. `C-FDA-K193492-CYP2C19`
- K221885 covers SLCO1B1 rs4149056 on the same customised GSA; the probes were already on the
  chip. `C-FDA-K221885-SLCO1B1`
- K182784 covers MUTYH rs34612342 and rs36053993; the chip version is not stated. The Y179C
  precision study had no homozygous-rare sample. `C-FDA-K182784-MUTYH`
- 23andMe says only a subset of raw-data markers were individually validated.
  `C-23ME-RAW-VALIDATION`
- Two population studies set the limits. Array calls for very rare variants are mostly false
  (PPV 16% below 0.001% frequency; BRCA PPV 4.2%), and 40% of raw-data variants sent for
  clinical confirmation were false positives. `C-WEEDON2021-rare-variant-ppv`,
  `C-TANDYCONNOR2018-false-positives`

Summary claim `C-R4-PROBE-VALIDITY-2026-12-14`:

- 14 of the 93 priority rsIDs have regulator-reviewed evidence. All of it is for 23andMe only,
  and each piece applies to one chip generation.
- 14 more match star alleles that DEN180028 names but has no per-variant data for. Matching
  star names to rsIDs is this project's inference; check it against PharmVar.
- The other 65 have no probe-level evidence and stay `array_unvalidated`.
- No other vendor has any probe-level evidence.

Unresolved: a vendor- and version-specific rule would be needed before any row could be
classed `array_validated`. The audit currently has no such axis.

## R1: vendor-version marker coverage

`C-R1-COVERAGE-2026-12-14` records, per marker, array family, exact revision, manifest
membership, vendor presence and raw-export presence as separate fields:

- Vendor presence is documented for 14 priority rsIDs, all on 23andMe:
  - 8 on BeadChip v4 (DEN160026)
  - 4 on the customised GSA (K193492 and K221885; FDA does not give 23andMe's version number)
  - 2 on a chip whose version is not stated (K182784)
- Raw-export presence is unverified for every marker. The F2 internal ID (i3002432) suggests the
  export may not use the rsID.
- Hair candidates: five have base-array manifest evidence only (GSA-24 v3.0,
  `C-GSA-PRESENCE`). rs10908366 was never checked. Vendor presence is unknown for all six.
- Every other priority rsID is unknown on every axis.

Blocked: the GSA v3.0 manifest from 2026-12-11 was not kept (R022, "not retained"), so no
new manifest lookups could be run. Re-downloading it (about 70 MB), or OmniExpress-24 / GSA v2
manifests, needs the user's approval. Even then a manifest only shows base-array content, not
what a vendor kept on its chip.

## R2: canonical allele, strand and build

- `C-ENSEMBL-PRIORITY-COORDS` holds Ensembl release 116 positions and allele strings in GRCh37
  and GRCh38 for 92 of the 93 priority rsIDs:
  - All 92 map to one position per build, under their current names.
  - 62 are multiallelic in Ensembl.
  - Four are biallelic palindromic: rs67376798, rs1800462, rs1801272 and rs17580.
  - Two are indels: rs9332131 and rs2066847.
  - For rs776746 (CYP3A5*3) and rs6025 (F5) the first-listed (reference) allele differs
    between builds. Confirm against the reference FASTA before any rule treats the
    reference base as "normal".
- `C-DBSNP-rs9282861-merged`: the pgx pack's SULT1A1 ID rs9282861 is not in Ensembl. dbSNP
  merged it into rs1042028 (GRCh38 16:28606193 C>T, p.Arg213His). An rsID-only join can miss
  it.
- Vendor strand statements (from vendor documents):
  - AncestryDNA: forward strand on GRCh37 (`C-ANC-RAW-FORMAT`).
  - MyHeritage: forward strand on the reference genome, build not named in that sentence
    (`C-MYH-RAW-STRAND`).
- The original-build pattern (`C-CHINA2013-build`, `C-ENSEMBL-QIAN-POSITION`,
  `C-ENSEMBL-LIU-POSITIONS`) already covers the hair papers. No new paper-build conversions
  were needed.

Blocked: 23andMe's "Which Reference Genome and Strand" article returned a Cloudflare challenge
(HTTP 403). It was not retried and no browser fallback was tried (receipt R139).

## R3: male X and PAR serialisation

`C-R3-VENDOR-MALE-X-STATUS`:

- No document from AncestryDNA, MyHeritage or Living DNA says how male X or the
  pseudoautosomal regions are written.
- AncestryDNA documents only that X and Y are coded 23 and 24 "in some cases"
  (`C-ANC-RAW-FORMAT`).
- Third-party descriptions (SNPedia code list, blogs, the `snps` library) are leads, not vendor
  evidence, and were not recorded as claims.
- The only vendor evidence is still 23andMe (single-allele calls) and FamilyTreeDNA (doubled
  Y-file placeholders). FDA's G6PD comparison left out hemizygous genotypes.
- No change to the ploidy rule is supported.

Next evidence to look for: a vendor support reply or a vendor-published sample file. A user's
own file must not be used for this.

## R8: conditional independence and population specificity

- 20p11:
  - No study read conditions rs2180439 on rs1160312 or the reverse. Han 2013 did not genotype
    rs1160312. Richards 2008 does not name rs2180439 and reports no conditional analysis
    (`C-RICHARDS2008-20p11`).
  - Hillmer 2008 (PMID 18849994) is subscription-only with no PMC copy, so it was not read.
  - In 1000 Genomes, r2 is about 0.56 in Europeans and 0.11 to 0.14 in East Asians
    (`C-ENSEMBL-LD-HAIR-PAIRS`).
  - Treat the two as one locus: do not add their odds ratios and do not use one as a proxy for
    the other (`C-R8-20p11-status`).
- AR/EDA2R:
  - rs1385699, rs2497938 and rs1511061 are monomorphic in 1000 Genomes CHB, CHS and JPT, and
    nearly monomorphic in YRI. This independently confirms the Han monomorphism of rs1385699
    and extends it to the other two (`C-ENSEMBL-POPFREQ-AR-EDA2R`).
  - rs1511061 and rs2497938 have r2 0.58 to 0.68 (D' 1.0) in Europeans, so they are not
    independent.
- rs10908366:
  - Both GWAS Catalog baldness records come from UK Biobank (Yap 2018: 205,327 European men,
    severity score 1 to 4; Kichaev 2019: a re-analysis of UK Biobank), so they count as one
    study (`C-YAP2018-design`, `C-KICHAEV2019-ukb`, `C-R8-rs10908366-independence`).
  - The per-SNP sign sits in Yap's Supplementary Data, which was not retrieved, so direction
    is still not verified at the paper level. The two-independent-studies gate is not met.

## R6 follow-ups: M-CAD-PGS000011 (GRS50)

- `C-PGS000011-rest`: the REST record lists harmonised GRCh37 and GRCh38 files for this score.
  Fetching them from `ftp.ebi.ac.uk` failed (connection refused from this environment; receipt
  R140), so their content is unverified.
- `C-TADA2016-design`, development paper, Malmo Diet and Cancer:
  - 23,595 participants; Luminex panel, not a consumer array.
  - HR 1.92 for the top versus bottom quintile; continuous NRI 0.17.
  - No calibration reported.
  - Missing genotypes were filled by random sampling within the CHD-event and non-event groups.
  - Article licence CC BY-NC 4.0.
- `C-TADA2016-variant-list`:
  - Supplementary Table 1 lists 50 lead SNPs. Nine were genotyped through proxies (r2 0.86 to
    1).
  - Six leads have palindromic modelled/other allele pairs.
  - Weights were not copied into the registry.
- `C-ENSEMBL-GRS50-COORDS`: all 59 IDs map uniquely in both builds; 29 leads are multiallelic in
  Ensembl.
- `C-DIKILITAS2020-design`: the eMERGE external evaluation used HRC-imputed data and reports no
  calibration.
- `C-GRS50-ARRAY-COVERAGE-UNMEASURED`: consumer-array coverage is not measured. This needs a
  manifest download and user approval.
- `research/evidence/models.jsonl`: `M-CAD-PGS000011` stays `candidate`. Its `open_gaps` and
  `evidence_claims` were updated to these findings.

## Stop conditions and blocks

| Where | What happened | Receipt |
| --- | --- | --- |
| customercare.23andme.com strand article | Cloudflare challenge (403); stopped | R139 |
| ftp.ebi.ac.uk harmonised GRS50 file | Connection refused; not retried | R140 |
| Europe PMC full text for Richards 2008 and Dikilitas 2020 | HTTP 500 (not in the open-access subset); read from PMC pages instead | R133, R130 (PMC reads R134, R135) |
| Hillmer 2008 (Nat Genet) | Subscription only; not attempted | none |
| GSA v3.0 and other Illumina manifests | Not retained; download needs user approval | R022 |

No CAPTCHA was solved, no login was used, and no rate-limit response was received. PGS Catalog
`/rest/` and NCBI E-utilities were each used for one targeted request, under the 2026-12-14
robots.txt decision; the paths are recorded in the receipts. No private genotype file was
opened.
