# Array manifest coverage (2026-12-14)

Follow-up to `docs/superpowers/specs/2026-12-14-phase2-evidence-findings.md` (R1 coverage, R2
strand, R6 GRS50). The user approved downloading Illumina's public product manifests so that
base-array content is measured instead of assumed. Everything below is recorded in
`research/evidence/*.jsonl` with locators and retrieval receipts; claim IDs are given per
finding. Nothing here promotes a marker, edits a pack, changes scoring or display, classes any
row `array_validated`, or approves a model.

Registry after this pass: 55 sources (+3), 119 claims (+13, all `local`), 156 retrievals (+16),
153 history rows (+17). `python3 scripts/research_evidence.py check` exits 0 and
`python3 -m unittest scripts.test_research_evidence` passes (23 tests).

## What a manifest hit means

The five coverage fields stay separate (array family, exact revision, manifest membership,
vendor presence, raw-export presence). This pass fills **manifest membership only**:

- A hit shows that Illumina's standard product of that exact revision carries a probe at the
  site.
- It does not show that any vendor's custom chip contains the probe.
- It never shows that a vendor writes the marker to a raw-data export.
- A miss does not show that a vendor chip lacks the marker either (see "Base manifest versus
  vendor chip").

Vendor presence and raw-export presence are unchanged from `C-R1-COVERAGE-2026-12-14`: vendor
presence is documented for 14 priority rsIDs on 23andMe only, and raw-export presence is
unverified for every marker.

## Sources and hashes

All files were retrieved on 2026-12-14 over plain HTTPS with the project user agent, one request
each. No login, licence click-through, CAPTCHA or rate limit was met. Artifacts are under
`research/artifacts/` (git-ignored, read-only), each download in its own directory, named by
SHA-256.

Illumina manifests (CSV inside a zip; read as text straight from the zip, never extracted or
executed):

| Manifest | Illumina label and date | Loci | Zip bytes | SHA-256 | Receipt |
| --- | --- | --- | --- | --- | --- |
| `GSA-24v1-0_C1.csv` | GSA v1.0, CSV, GRCh37, May 21, 2018 | 618,540 | 69,646,226 | `5ebca5d1081b859a9ccde310829011d818c1f68756361714a6540a5f4cfbb29d` | R148 |
| `GSA-24v2-0_A1.csv` | GSA v2.0, CSV, GRCh37, Apr 2, 2018 | 665,608 | 74,541,038 | `cb4f9fab5d7f271626db77af2fcc194cd5d27789c2955c2542bbff4e0592e9a2` | R149 |
| `GSA-24v3-0_A1.csv` | GSA v3.0, CSV, GRCh37, Aug 12, 2019 | 654,027 | 70,101,883 | `35036a85eb79db22bec068ef69caba68f8ba9cdd1b1eef0e3f901b259e3b49af` | R143 |
| `InfiniumOmniExpress-24v1-3_A1.csv` | OmniExpress-24 v1.3, CSV, May 24, 2018 | 714,238 | 78,439,839 | `bf2749dbefa380c7bfb7f54e21e257d7d1ae79885fef2f5e87f38c7354fd78ed` | R147 |

- URLs: GSA v3.0 from
  `https://support.illumina.com/content/dam/illumina-support/documents/downloads/productfiles/global-screening-array-24/v3-0/GSA-24v3-0-A1-manifest-file-csv.zip`;
  GSA v1.0, GSA v2.0 and OmniExpress-24 v1.3 from `https://webdata.illumina.com/downloads/productfiles/`
  (`global-screening-array/v1-0/infinium-global-screening-array-v1-0-c1-manifest-file-csv-build37.zip`,
  `global-screening-array/v2-0/gsa-24-v2-0-A1-manifest-file-csv.zip`,
  `humanomniexpress-24/v1-3/infinium-omniexpress-24-v1-3-a1-manifest-file-csv.zip`). The links
  come from Illumina's public download pages (R142, R144, R145).
- The GSA v3.0 zip is byte-identical to the copy checked on 2026-12-11 (R022, same SHA-256).
- Every row of all four files states GenomeBuild 37 (370 rows of GSA v2.0 say `37.2`), and all
  four carry `IlmnStrand`, `SNP`, `SourceStrand` and `RefStrand`.
- Claims: `C-ILMN-GSA-V1-MANIFEST`, `C-ILMN-GSA-V2-MANIFEST`, `C-ILMN-GSA-V3-MANIFEST`,
  `C-ILMN-OMNIEXPRESS24-V13-MANIFEST`.

PGS Catalog scoring files for PGS000011 (the one approved retry of R140; this time the host
answered):

| File | Bytes | SHA-256 | Receipt |
| --- | --- | --- | --- |
| `PGS000011_hmPOS_GRCh37.txt.gz` | 1,983 | `13b0ab02a40974ffb2ad73f4fb74ab8914fe661b60805cdca0a19ecd4b336cfe` | R150 |
| `PGS000011_hmPOS_GRCh38.txt.gz` | 1,979 | `c258514c3c908b8f4bf6e6d882d3f7ffb3d9b7bba529994e39072497f25900ea` | R151 |
| `PGS000011.txt.gz` | 1,329 | `912184e02919446f1c5549dbf3e3b369c7364ed2b61fb1eedd9ed95b80fd1cb0` | R152 |

These hold per-variant weights. They are local research artifacts only; no weight or odds ratio
was copied into the registry or this document.

Lookup data:

- Ensembl GRCh37 REST, three POST batches for the 557 pack and hair rsIDs that had no
  coordinates in the registry (R153 to R155, `C-ENSEMBL-PACK-COORDS-GRCH37`).
- NCBI E-utilities, one request for three IDs Ensembl does not hold (R156,
  `C-NCBI-MERGED-PACK-IDS`).

Derived tables (local, git-ignored, in
`research/artifacts/derived-array-manifest-coverage-2026-12-14/`). `research/README.md` defines
no tracked location for derived data, so they stay with the artifacts and are referenced by hash:

| File | Content | SHA-256 |
| --- | --- | --- |
| `pack_rsid_manifest_membership.tsv` | one row per pack rsID (658): position, pack files, status and probes per manifest | `98c3cd6b162b41574285735a55302c9f2b508e2f2cd4d797f8b6c9e23a8b71e5` |
| `priority_hair_grs50_probe_strand.tsv` | one row per probe for the priority, hair and GRS50 markers: Name, IlmnStrand, SourceStrand, SNP, RefStrand, forward alleles, Infinium type | `9c0dc75ed2c58a86151e560193eac154fb1e138c5f8876bb6800a76f04a4ba31` |
| `per_rsid_detail.json` | every matched manifest row for all 718 targets | `e9bc6544d337c1e721d5e6eab2523e2bb9f271027ebcf06b351da1ea7295c203` |
| `summary.json`, `derived_tables.json` | group counts and the tables in this document | `2d93e897374d60a8de47bfc26d11ba282f262d941222e6d9eb5e852b131464a3`, `4a88150ca7e45e9a2584ed2648a8f50262cf1e6a0e2c9dcfe277665cf76625df` |

The scripts that produced them are kept as text beside the tables (`method/*.py.txt`). They are
not part of the repository's `scripts/`.

Not downloaded (small value for the cost): the GRCh38 CSV manifests of all three GSA revisions,
every BPM and cluster file, and OmniExpress-24 v1.2 (GRCh37 and GRCh38). Other letter revisions
of the same products (for example GSA v1.0 A1) are not on Illumina's current pages and were not
looked for elsewhere.

## Method

- Targets: the 93 priority rsIDs of `C-R1-COVERAGE-2026-12-14` and
  `C-R4-PROBE-VALIDITY-2026-12-14`; the six hair candidates, the eight registry-only hair rsIDs
  and rs6152; the 50 PGS000011 file variants and the 9 Tada leads they stand in for; and every
  rsID-shaped value in `src/lib/marker-packs/*.json` at commit `edbadb1` (658 distinct rsIDs in
  58 files; only rsIDs were read). 718 targets in all.
- Each `[Assay]` row of each manifest was compared with each target in two ways:
  - **By name**: the Name equals the rsID (`N`); or equals a merged or synonym rsID from Ensembl
    or NCBI (`A`); or carries the rsID with a prefix or suffix, such as `GSA-rs7814359`,
    `seq-rs4244285` or `rs334.1` (`V`).
  - **By position**: same GRCh37 chromosome and position (Ensembl release 116, GRCh37 server;
    the manifests state build 37). For a SNP a position-only hit (`P`) counts only when the
    probe's forward-strand allele pair is among the Ensembl alleles. For the 16 non-SNP targets
    the window is plus or minus 1 base (plus or minus 2 for three with NCBI-only coordinates)
    and the hit is marked `W`: an indel probe is there, but its identity with the target is not
    established.
- `-` means absent by name and by position. A digit after the code is the number of probes for
  the site when there is more than one.
- Probe alleles are converted to the forward strand with `RefStrand` (as written when `+`,
  complemented when `-`). That rule is checked against Ensembl below, not assumed.
- No private genotype file was opened, and no user file was used to infer array content.

Why both checks matter: an exact-rsID lookup alone would have missed 38, 44 and 33 of the pack
hits on GSA v1.0, v2.0 and v3.0, and 15, 16 and 13 of the priority hits.

## Results

### Priority markers (93)

Cells are by name / by position only / absent (`C-R1-MANIFEST-MEMBERSHIP-2026-12-14`):

| Group (n) | GSA v1.0 | GSA v2.0 | GSA v3.0 | OmniExpress-24 v1.3 |
| --- | --- | --- | --- | --- |
| All priority rsIDs (93) | 64 / 8 / 21 | 74 / 8 / 11 | 72 / 7 / 14 | 34 / 0 / 59 |
| Regulator-reviewed on 23andMe (14) | 12 / 0 / 2 | 14 / 0 / 0 | 13 / 0 / 1 | 4 / 0 / 10 |
| Star allele named in DEN180028, protocol only (14) | 11 / 0 / 3 | 11 / 0 / 3 | 12 / 0 / 2 | 3 / 0 / 11 |
| No probe-level evidence (65) | 41 / 8 / 16 | 49 / 8 / 8 | 47 / 7 / 11 | 27 / 0 / 38 |

- 83 are on at least one GSA revision and 69 on all three. Membership differs between
  revisions for 14: for example rs429358 (APOE e4) is in v2.0 only, rs17580 in v2.0 and v3.0
  only, rs1799853 (CYP2C9*2) not in v1.0, rs28371706 not in v2.0.
- 10 are in none of the four manifests: rs676785, rs1065852, rs1801272, rs3892097, rs7658293,
  rs7682260, rs7687256, rs8176747, rs9282861 (also searched as rs1042028) and rs71647871.
- The position-only hits are blood-group sites that Illumina names by exome-chip or positional
  IDs (for example `exm792722` for rs1053878 and `9:136131316-CT` for rs41302905).
- Sites with more than one probe: 2 (v1.0), 15 (v2.0), 16 (v3.0), 0 (OmniExpress). At
  multi-allelic sites such as rs334, rs3918290, rs55886062, rs33950507, rs28371686 and
  rs9923231 the extra probes assay different alternate alleles.

Per marker (R4: `reg` = regulator-reviewed on 23andMe, `star` = star allele named in DEN180028
with protocols only; OE-24 = OmniExpress-24 v1.3):

| rsID | GRCh37 | R4 | v1.0 | v2.0 | v3.0 | OE-24 |
| --- | --- | --- | --- | --- | --- | --- |
| rs334 | 11:5248232 |  | - | V3 | V3 | - |
| rs671 | 12:112241766 |  | N | N | N | N |
| rs6025 | 1:169519049 | reg | N | N | N | - |
| rs7412 | 19:45412079 |  | N | N | N3 | N |
| rs12075 | 1:159175354 |  | N | N2 | N2 | N |
| rs17580 | 14:94847262 | reg | - | N | N | - |
| rs429358 | 19:45411941 | reg | - | N | - | - |
| rs609320 | 1:25717365 |  | P | P | P | - |
| rs676785 | 1:25735202 |  | - | - | - | - |
| rs738409 | 22:44324727 |  | N | N | N | - |
| rs762551 | 15:75041917 |  | N | N | N | - |
| rs776746 | 7:99270539 | star | N | N | N | N |
| rs887829 | 2:234668570 |  | N | N | N | N |
| rs1041983 | 8:18257795 |  | N | N | N | N |
| rs1050828 | X:153764217 | reg | N | N4 | N4 | - |
| rs1050829 | X:153763492 |  | N | N2 | N2 | - |
| rs1053878 | 9:136131651 |  | P | P | P | N |
| rs1057910 | 10:96741053 | star | N | N | N | - |
| rs1058396 | 18:43319519 |  | P | P | P | N |
| rs1058930 | 10:96818119 |  | N | N | N | N |
| rs1065852 | 22:42526694 | star | - | - | - | - |
| rs1142345 | 6:18130918 | star | N | N | N | - |
| rs1799807 | 3:165548529 |  | N | N | N | N |
| rs1799853 | 10:96702047 | star | - | N | N | - |
| rs1799930 | 8:18258103 |  | N | N | N | N |
| rs1799931 | 8:18258370 |  | N | N | N | N |
| rs1799945 | 6:26091179 | reg | N | N | N | N |
| rs1799963 | 11:46761055 | reg | N | N | N | - |
| rs1800460 | 6:18139228 |  | N | N | N | N |
| rs1800462 | 6:18143955 | star | N | N | N | - |
| rs1800562 | 6:26093141 | reg | N | N | N | - |
| rs1801272 | 19:41354533 |  | - | - | - | - |
| rs1801280 | 8:18257854 |  | N | N | N | N |
| rs2066847 | 16:50763779 |  | N | N | N | - |
| rs2108622 | 19:15990431 |  | N | N | N | N |
| rs2231142 | 4:89052323 |  | N | N2 | N2 | - |
| rs2244613 | 16:55844609 |  | N | N | N | N |
| rs2279343 | 19:41515263 |  | - | N | - | - |
| rs2306283 | 12:21329738 |  | - | N | N | N |
| rs2814778 | 1:159174683 |  | N | N2 | N2 | - |
| rs3745274 | 19:41512841 |  | N | N | N | - |
| rs3892097 | 22:42524947 | star | - | - | - | - |
| rs3918290 | 1:97915614 | star | N | N3 | N3 | N |
| rs4148323 | 2:234669144 | star | N | N | N | N |
| rs4149056 | 12:21331549 | reg | N | N | N | N |
| rs4244285 | 10:96541616 | reg | V | V3 | N3 | N |
| rs4363657 | 12:21368722 |  | N | N | N | N |
| rs4986893 | 10:96540410 | reg | N | N | N | N |
| rs7658293 | 4:145041707 |  | - | - | - | - |
| rs7682260 | 4:145041720 |  | - | - | - | - |
| rs7683365 | 4:144920596 |  | P | P | - | - |
| rs7687256 | 4:145041708 |  | - | - | - | - |
| rs7853989 | 9:136131592 |  | P | P | P | N |
| rs7900194 | 10:96702066 |  | - | V | V | - |
| rs7903146 | 10:114758349 |  | N | N | N | N |
| rs8176058 | 7:142655008 |  | P | P | P | - |
| rs8176743 | 9:136131415 |  | P | P | P | N |
| rs8176746 | 9:136131322 |  | N | N2 | N2 | N |
| rs8176747 | 9:136131315 |  | - | - | - | - |
| rs9282861 | 16:28617514 |  | - | - | - | - |
| rs9332131 | 10:96709039 | star | N | N | N | - |
| rs9923231 | 16:31107689 |  | V | V2 | N3 | N |
| rs10509681 | 10:96798749 |  | N | N | N | N |
| rs11045819 | 12:21329813 |  | N | N | - | - |
| rs11572080 | 10:96827030 |  | N | N | N | - |
| rs12248560 | 10:96521657 | reg | V | V3 | V2 | - |
| rs12979860 | 19:39738787 |  | N | N | N | N |
| rs28371685 | 10:96740981 |  | N | N | N | N |
| rs28371686 | 10:96741058 | star | N | N | N3 | - |
| rs28371706 | 22:42525772 | star | V | - | V2 | - |
| rs28371725 | 22:42523805 | star | N | N | N | - |
| rs28399504 | 10:96522463 |  | N | N | N | N |
| rs28897696 | 17:41215920 |  | - | N2 | N | - |
| rs28929474 | 14:94844947 | reg | N | N | N | - |
| rs33930165 | 11:5248233 |  | - | V | V | - |
| rs33950507 | 11:5248173 |  | V3 | V6 | N4 | - |
| rs34612342 | 1:45798475 | reg | N | N | N | - |
| rs35599367 | 7:99366316 |  | N | N | N | - |
| rs36053993 | 1:45797228 | reg | N | N | N | - |
| rs41291556 | 10:96535173 |  | N | N | N | - |
| rs41302905 | 9:136131316 |  | P | P | P | N |
| rs55886062 | 1:97981343 |  | V2 | V4 | V | - |
| rs56038477 | 1:98039419 |  | N | N | N | - |
| rs56337013 | 10:96612495 |  | N | N | N | - |
| rs67376798 | 1:97547947 | star | N | N | N | - |
| rs71647871 | 16:55857570 |  | - | - | - | - |
| rs72552267 | 10:96535210 |  | V | N3 | N2 | - |
| rs72558186 | 10:96541756 |  | N | N | N | - |
| rs75017182 | 1:98045449 |  | N | N | N | - |
| rs76992529 | 18:29178618 |  | N | N | N | - |
| rs116855232 | 13:48619855 |  | N | N | N | - |
| rs147390019 | 13:48619856 |  | - | N | N | - |
| rs186364861 | 13:48611934 |  | - | N | N | - |

### Base manifest versus vendor chip

`C-MANIFEST-NOT-VENDOR-CONTENT-2026-12-14`:

- FDA DEN160026 names eight priority rsIDs as assayed on 23andMe's BeadChip v4, an
  "OmniExpress-24 format chip". Only rs1799945 is in the OmniExpress-24 v1.3 base manifest. The
  other seven (rs6025, rs17580, rs429358, rs1050828, rs1799963, rs1800562, rs28929474) are
  absent by name and by position, so 23andMe assayed them through custom content or a different
  base revision.
- rs429358 is in GSA v2.0 but in neither v1.0 nor v3.0.
- DEN180028 lists CYP2D6 *4 and *10. The pack rsIDs this project maps to them (rs3892097,
  rs1065852) are in none of the GSA base manifests.
- So absence from a base manifest must never be read as "not on the vendor chip", and presence
  never as "on the vendor chip" or "in the raw export".

### Hair-loss candidates

`C-HAIR-MANIFEST-MEMBERSHIP-2026-12-14`:

| rsID | GRCh37 | Set | v1.0 | v2.0 | v3.0 | OE-24 | GSA v3.0 probe (IlmnStrand, SNP, RefStrand) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| rs6152 | X:66765627 | pack (AR) | - | - | - | - | none |
| rs1160312 | 20:22050503 | candidate | N | N | N | N | BOT [T/C] - |
| rs1385699 | X:65824986 | candidate | N | N2 | N2 | N | BOT [T/C] + |
| rs1511061 | X:66316124 | candidate, registry-only | - | N | N | - | BOT [T/C] + |
| rs2073963 | 7:18877874 | registry-only | N | N | N | N | BOT [T/G] + |
| rs2163085 | 7:90907134 | registry-only | - | - | - | - | none |
| rs2180439 | 20:21853100 | candidate, registry-only | N | N | N | N | BOT [T/C] + |
| rs2497938 | X:66563018 | candidate, registry-only | N | N | N | - | BOT [T/C] + |
| rs4793158 | 17:42900986 | registry-only | - | - | - | - | none |
| rs7814359 | 8:143436034 | registry-only | V | V | V | N | TOP [A/G] + |
| rs10908366 | 1:38121934 | candidate | - | - | - | N | none |
| rs12565727 | 1:11033082 | registry-only | N | N | N | - | TOP [A/G] + |

- rs10908366, never checked before, is in none of the three GSA manifests. It is in
  OmniExpress-24 v1.3 only.
- rs1511061 is missing from GSA v1.0; rs1511061 and rs2497938 are not in OmniExpress-24 v1.3.
- rs7814359 is named `GSA-rs7814359` on all three GSA manifests, so an exact-rsID lookup
  misses it.
- rs2163085 and rs4793158 are in none of the four manifests.
- rs6152 is in none, by name or by position. This confirms `C-GSA-PRESENCE` for v3.0 with the
  position check added; the nine rsIDs that claim lists as present were re-confirmed.
- Vendor presence is still unknown for every hair marker.

### GRS50 (PGS000011)

The catalog file (`C-PGS000011-harmonised-files`):

- All three files list the same 50 variants. Genome build is "NR"; the harmonised files give
  GRCh37 and GRCh38 positions from Ensembl, and all 50 agree with the Ensembl release 116
  positions already in the registry, in both builds. The files report no match statistics
  (`HmPOS_match_chr` and `HmPOS_match_pos` are null, because the authors gave no positions).
- The file lists the variants Tada genotyped, not the 50 leads: 41 leads plus the 9 proxies.
  This settles the open question in `C-TADA2016-variant-list` and `C-PGS000011-rest`.
- Six rows have a palindromic allele pair: rs17609940, rs12526453, rs12190287, rs964184,
  rs216172 and rs2954029.
- Licence: the file headers carry no licence or terms line. The only terms remain the catalog's
  default notice (`C-PGS000011-licence`), which grants no redistribution.

Manifest membership (`C-GRS50-MANIFEST-MEMBERSHIP-2026-12-14`):

| Measure | GSA v1.0 | GSA v2.0 | GSA v3.0 | OmniExpress-24 v1.3 |
| --- | --- | --- | --- | --- |
| Catalog-file variants present (of 50) | 42 | 42 | 42 | 22 |
| File variant absent, Tada lead present instead | 4 | 4 | 4 | 2 |
| Neither file variant nor its lead | 4 | 4 | 4 | 26 |
| Palindromic among those present | 4 | 4 | 4 | 0 |
| Tada leads present (of 50) | 44 | 44 | 43 | 22 |

- The same 42 file variants are on GSA v1.0, v2.0 and v3.0, each by rsID name at the harmonised
  position with one probe. None changed design strand between revisions.
- The 8 missing from every GSA revision are rs318090, rs2028900, rs2487928, rs11226029,
  rs12526453, rs12190287, rs1878406 and rs17514846.
  - For the first four the GSA carries the Tada lead (rs46522, rs1561198, rs2505083, rs974819)
    instead of the file's proxy. Using the lead would mean moving a weight and an effect allele
    across r2 0.88 to 1; no source read here does that.
  - The last four have neither lead nor proxy on any GSA revision. Two of them (rs12526453,
    rs12190287) are also palindromic.
- Four of the 42 present are palindromic (rs17609940, rs964184, rs216172, rs2954029).
- OmniExpress-24 v1.3 carries 22 of the 50.

Variants that are missing, proxied or palindromic (the full list of 50 is in the claim's
`values`):

| File variant | Role | GRCh37 | v1.0 | v2.0 | v3.0 | OE-24 | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| rs646776 | proxy for rs599839 | 1:109818530 | N | N | N | N | lead on GSA: N/N/-, OE-24: N |
| rs17609940 | lead | 6:35034800 | N | N | N | - | palindromic pair |
| rs12526453 | lead | 6:12927544 | - | - | - | - | palindromic pair |
| rs12190287 | lead | 6:134214525 | - | - | - | - | palindromic pair |
| rs1746048 | proxy for rs501120 | 10:44775824 | N | N | N | - | lead on GSA: -/-/-, OE-24: N |
| rs964184 | lead | 11:116648917 | N | N | N | - | palindromic pair |
| rs216172 | lead | 17:2126504 | N | N | N | - | palindromic pair |
| rs318090 | proxy for rs46522 | 17:46991752 | - | - | - | - | lead on GSA: N/N/N, OE-24: - |
| rs2028900 | proxy for rs1561198 | 2:85767735 | - | - | - | N | lead on GSA: N/N/N, OE-24: - |
| rs4299376 | proxy for rs6544713 | 2:44072576 | N | N | N | N | lead on GSA: N/N/N, OE-24: - |
| rs1878406 | lead | 4:148393664 | - | - | - | - |  |
| rs11984041 | proxy for rs2023938 | 7:19031935 | N | N | N | - | lead on GSA: N/N/N, OE-24: N |
| rs2954029 | lead | 8:126490972 | N | N | N | - | palindromic pair |
| rs2487928 | proxy for rs2505083 | 10:30323892 | - | - | - | - | lead on GSA: N/N/N, OE-24: - |
| rs1412444 | proxy for rs2246833 | 10:91002927 | N | N | N | - | lead on GSA: -/-/-, OE-24: - |
| rs11226029 | proxy for rs974819 | 11:103693627 | - | - | - | N | lead on GSA: N/N/N, OE-24: N |
| rs17514846 | lead | 15:91416550 | - | - | - | N |  |

What this means for a pilot on consumer arrays:

- 42 of 50 (84%) is what a chip carrying unmodified GSA base content could read directly. A
  vendor chip may carry fewer (dropped base content) or more (custom content), and raw-export
  presence is unverified, so the real number per vendor file is not known.
- A score built from 42 variants is not the published GRS50. The evaluations on record used all
  50 (Tada filled missing genotypes by random sampling; eMERGE used imputed data). No source
  read here evaluates a reduced set, so the pilot needs an explicit, evidenced rule for missing
  variants, or it must refuse.
- Unmodified OmniExpress-24 v1.3 content covers fewer than half the variants (22). Unless a
  vendor added the rest, a direct-genotype pilot is not credible on that family without
  imputation, which this engine does not do.
- `M-CAD-PGS000011` stays `candidate`; its `open_gaps` and `array_coverage` note were updated.

### Pack-wide (658 rsIDs)

`C-PACKS-MANIFEST-MEMBERSHIP-2026-12-14`; per-rsID rows are in
`pack_rsid_manifest_membership.tsv`:

| Result (658 rsIDs) | GSA v1.0 | GSA v2.0 | GSA v3.0 | OmniExpress-24 v1.3 |
| --- | --- | --- | --- | --- |
| Name equals the rsID | 401 | 445 | 448 | 327 |
| rsID inside a prefixed or suffixed name | 25 | 31 | 20 | 0 |
| Merged or synonym rsID name | 0 | 0 | 0 | 2 |
| Position only (SNP, alleles consistent) | 12 | 12 | 10 | 0 |
| Position only (indel window) | 1 | 1 | 3 | 0 |
| Probe at the position, does not fit (counted absent) | 1 | 1 | 1 | 0 |
| No probe by name or position | 218 | 168 | 176 | 329 |
| **Present (name or position)** | **439** (67%) | **489** (74%) | **481** (73%) | **329** (50%) |
| Sites with more than one probe | 7 | 26 | 27 | 1 |
| ...of which probes assay different allele pairs | 7 | 13 | 12 | 0 |

- 497 are on at least one GSA revision, 429 on all three, 546 in at least one of the four
  manifests and 112 in none.
- Indel-window hits: rs56392308 on all three GSA revisions; on v3.0 also rs5030655 and
  rs72552763 (probes named rs34305973, rs35167514 and rs35191146 sit in its span).
- rs368234815 (IFNL4, a two-base delins) is counted absent: the GSA carries only rs74597329,
  one of its component SNPs.
- On OmniExpress-24 v1.3, rs2228145 and rs2228570 appear under their merged names rs8192284
  and rs10735810, and rs601338 is listed with no genomic location (Chr 0).
- Merged pack IDs found while fetching coordinates: rs8033037 is now rs25458; rs368234815 is
  now rs11322783; rs386833395 is now rs80357914; rs8175347 is now rs3064744 (with rs9282861,
  now rs1042028, from the earlier pass). An rsID-only join can miss these.
- The count covers every rsID in the packs and support resources, including rows that are
  panels, research gaps or context only. It is not a count of scoreable markers.

## Strand observations

`C-MANIFEST-PROBE-STRAND-2026-12-14`. These describe Illumina's design files. They do not say
which strand any vendor writes to a raw-data export.

**RefStrand rule, checked.** Taking the `SNP` alleles as written when `RefStrand` is `+` and
complementing them when it is `-` gives a pair that is among the Ensembl forward-strand alleles
for every informative probe:

| Check | GSA v1.0 | GSA v2.0 | GSA v3.0 | OmniExpress-24 v1.3 |
| --- | --- | --- | --- | --- |
| Informative probes, forward pair among Ensembl alleles | 172 | 190 | 191 | 130 |
| Informative probes, not consistent | 0 | 0 | 0 | 0 |
| Uninformative (multi-allelic site or palindromic probe) | 315 | 378 | 364 | 224 |

So the `SNP` column is on Illumina's design strand, not the forward strand. Among probes for the
priority markers, `RefStrand` is `-` for 31 of 75 (GSA v1.0), 52 of 110 (v2.0), 47 of 105
(v3.0) and 16 of 34 (OmniExpress-24 v1.3). `IlmnStrand` (TOP/BOT) is a sequence-context label
and does not give the forward strand by itself.

**The design strand changes between GSA revisions.** For 7 of the 81 priority markers that can
be compared (and 11 of 483 pack rsIDs), the same marker is designed on the opposite strand in a
later revision. Cells are IlmnStrand, SNP, RefStrand:

| rsID | GSA v1.0 | GSA v2.0 | GSA v3.0 |
| --- | --- | --- | --- |
| rs1800460 | BOT [T/C] + | TOP [A/G] - | TOP [A/G] - |
| rs1800462 | BOT [G/C] + | BOT [G/C] + | TOP [C/G] - |
| rs4149056 | TOP [A/G] - | TOP [A/G] - | BOT [T/C] + |
| rs12248560 | TOP [A/G] - | (absent or several probes) | BOT [T/C] + |
| rs28371686 | BOT [G/C] - | TOP [C/G] + | (absent or several probes) |
| rs28897696 | (absent or several probes) | TOP [A/C] - | BOT [T/G] + |
| rs186364861 | (absent or several probes) | TOP [A/G] + | BOT [T/C] - |

A file written on the design strand would therefore differ by chip revision at these sites. No
GRS50 variant changed.

**Palindromic markers.** Alleles cannot reveal a strand flip at these sites:

| rsID | Group | GSA v1.0 | GSA v2.0 | GSA v3.0 | OE-24 |
| --- | --- | --- | --- | --- | --- |
| rs67376798 | priority | BOT [T/A] - | BOT [T/A] - | BOT [T/A] - | absent |
| rs1800462 | priority | BOT [G/C] + | BOT [G/C] + | TOP [C/G] - | absent |
| rs1801272 | priority | absent | absent | absent | absent |
| rs17580 | priority | absent | TOP [A/T] + | TOP [A/T] + | absent |
| rs12190287 | GRS50 | absent | absent | absent | absent |
| rs12526453 | GRS50 | absent | absent | absent | absent |
| rs17609940 | GRS50 | TOP [C/G] + | TOP [C/G] + | TOP [C/G] + | absent |
| rs216172 | GRS50 | BOT [G/C] - | BOT [G/C] - | BOT [G/C] - | absent |
| rs2954029 | GRS50 | TOP [A/T] + | TOP [A/T] + | TOP [A/T] + | absent |
| rs964184 | GRS50 | BOT [G/C] + | BOT [G/C] + | BOT [G/C] + | absent |

- rs67376798 (DPYD) is on the reverse strand in all three GSA revisions, and rs1800462 (TPMT)
  flips to the reverse strand in v3.0. A design-strand export would show the complement there
  and nothing in the letters would show it.
- All palindromic sites use Infinium I (two-probe) designs.

What is worth acting on:

- The engine's palindromic fail-closed rule is supported by this: keep it.
- If a vendor's strand statement is ever found to be "design strand" or TOP/BOT, the `RefStrand`
  column of the matching manifest revision is what converts it, and the revision matters.
- AncestryDNA and MyHeritage state the forward strand (`C-ANC-RAW-FORMAT`, `C-MYH-RAW-STRAND`).
  23andMe's statement is still not retrieved (R139).

## Limits

- Base products only, four revisions. No vendor publishes its chip content, and none was
  inferred.
- One manifest per product revision and build. Other letter revisions and the GRCh38 files were
  not read; content can differ between letter revisions.
- OmniExpress-24 v1.3 is a 2018 catalogue revision. 23andMe describes its OmniExpress-family
  chips as custom (`C-23ME-SUPP-ARRAYS`). The manifest is a reference point, not a stand-in for
  any vendor chip.
- A position-only hit shows a probe at the site with compatible alleles. At a multi-allelic
  site that does not show the pack's own effect allele is the one assayed. The per-probe allele
  pairs are in the derived table; they were not compared with the packs'
  `expected_plus_alleles`, because only rsIDs were read from the packs.
- Indel-window hits are leads, not matches.
- Manifest membership says nothing about assay quality. In the two manifests that have the
  column (GSA v2.0 and v3.0) none of the matched probes is marked `Intensity_Only`, but
  probe-level analytical validity is a separate question (R4), and nothing here supports
  `array_validated`.
- Positions are GRCh37 from Ensembl release 116 (three IDs from NCBI's previous-assembly
  field). The pack snapshot is commit `edbadb1`; packs edited later are not covered.

## What remains unknown

- Vendor chip content for every vendor and version, apart from the 14 FDA-documented 23andMe
  markers.
- Raw-export presence for every marker and vendor, and the export ID when a probe has a
  non-rsID name (23andMe's internal i-numbers; Illumina's `GSA-`, `exm`, `seq-` and positional
  names).
- Which GSA revision, if any, each vendor's chip derives from. 23andMe describes v5 as GSA-based
  (`C-23ME-SUPP-ARRAYS`) without a revision; nothing is recorded for other vendors.
- Whether each present probe assays the pack's effect allele at the 12 to 13 multi-allelic
  sites with several probes, and at single-probe multi-allelic sites.
- Any validated way to compute GRS50 from 42 variants, or to substitute a lead for a proxy.
- 23andMe's raw-data strand convention.

## Stop conditions and blocks

| Where | What happened | Receipt |
| --- | --- | --- |
| support.illumina.com, webdata.illumina.com | Public links; no login, terms click-through or challenge. `webdata.illumina.com` has no robots.txt (404) | R141 to R149 |
| ftp.ebi.ac.uk PGS000011 files | Reached on the one approved retry; three named files only, no listing or mirroring | R150 to R152 |
| Ensembl GRCh37 REST | Three POST batches, 3 s apart | R153 to R155 |
| NCBI E-utilities | One request | R156 |

No stop condition was hit. No CAPTCHA was solved, no login was used, no terms were accepted and
no rate-limit response was received. Illumina's site terms were not reviewed for redistribution,
so the manifest sources stay `redistributable: "unknown"`: they are kept for local research and
must not be committed, bundled publicly or uploaded to a third-party service.
