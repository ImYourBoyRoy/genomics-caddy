# Changelog

## Unreleased

### Added

- Settings now has a Marker packs section. It shows whether your reports use the packs built into the app, flags packs you edited, resets a pack to the built-in copy or restores a backup (the current copy is always backed up first), and checks GitHub for signed pack updates. A pack update is verified (signature, file hashes, the engine's own strict reader, no rollback to older bundles) and shown before anything changes; you press Apply to install it. A maintainer-run workflow signs and publishes new packs, so corrections no longer need an app release.
- Updating the app now updates the marker packs already installed on your computer. Before this, a pack was copied once on first launch and never refreshed, so corrections (allele fixes, severity rules, effect sizes) reached only new installs. On start-up an untouched pack is replaced by the new built-in version after a backup (kept under `marker-packs/.backups`), a pack you edited is kept and flagged, and your Research Found pack is never touched. Reports say when your installed packs differ from the app's built-in set.
- Every report now names the marker packs that produced it (a 16-character bundle id) in the clinician and AI exports and the AI JSON, and says so when the installed packs differ from the ones built into the app. The release workflow now signs and attaches a reproducible marker-pack bundle (`pack-bundle.json` with per-file SHA-256 hashes) to each draft release, the groundwork for updating packs without an app update.
- The clinician handoff now opens with a one-page summary (findings to review first, pharmacogenomic coverage, follow-up to discuss, patient-reported context) and a Clinician PDF prints the same summary on one to two pages.

### Changed

- Exports are far shorter and clearer. Across three real profiles the clinician handoff is about 3,000 lines (it was about 35,000), the personal report about 1,000 (it was about 27,500), and the AI Markdown about 600 KB (it was about 1.1 MB after the extra markers were scored). Only findings that ask for attention get a full card (high risk, confirmation required, moderate or low risk, protective). Common, context-dependent variants become one table row in the clinician and AI files and one line per area in the personal report, and results that share identical wording list their genes once instead of repeating the sentence. Unscored and absent markers are counted instead of printed as repeated blocks, a variant asserted by several packs appears once, references are capped per finding, and the personal report no longer shows raw database labels or placeholder rows.
- The consultation handoff lists raw calls only for the findings it shows and labels AI replies as AI-generated text.
- ClinVar condition matches now pass a population-frequency check. Factor V Leiden-style records (where the reference genome carries the rare allele), rows whose reference equals their alternate, and implausible two-copy calls of very rare variants no longer appear as "may be relevant". On a real profile, "may be relevant" records went from dozens to zero, and the guard explains each demoted record.
- Forward-strand allele sets were added for 690 curated SNP markers from dbSNP, so about 2.5 times as many markers are now scored on a real profile (unscored dropped from 306 to under 100), with 100% agreement between the sets and the file's calls. The engine now decides an effect allele's strand from the verified set. Nine more named-variant markers (CYP2C9*5/*11, CYP2C8*3/*4, CYP2A6*2, BRCA2 K3326X, SERPINA1 PI*S, BCHE, CYP1B1 N453S) were corrected to their forward-strand variant allele and are now scored; the BCHE marker is relabelled to its true variant (Asp70Gly, not the K variant). Six GWAS tag loci whose risk allele is unknown stay unscored for review. Added reviewed plain-English copy for 22 research-only markers.
- Updated frontend and Rust dependencies; removed the obsolete SvelteKit patch and three unused crates; kept GTK-linked crates on Tauri's supported line.

### Fixed

- Moving the data library into a folder inside itself was not refused when the library path went through a symlink (macOS reaches its temp and some home folders through one), so Move could copy the library into itself. The check now compares real paths. Found by running the tests on the macOS VM.
- Seven of the 14 quarantined strand-ambiguous markers are scored again after Ensembl and GWAS Catalog evidence settled their strand (CDKAL1, CYP24A1, FADS2, TAS2R38, TP53 Arg72Pro, PON1 L55M, ADRA2A); seven stay unscored for lack of a named source (BCMO1, HTR1A, NR3C1 BclI, PCDH9, COL1A2, CRHR2, TRPV1). NR3C1's published minor allele matches forward C, so its curated G is probably inverted.
- Six SNPs that different packs counted on opposite alleles (IL10 -1082, ESR1 PvuII, SOD2 Ala16Val, COMT rs6269, CYP1A2*1F, TNFSF11) now count the same allele everywhere; only ADORA2A differs, deliberately (T for caffeine anxiety, C for caffeine and sleep). TNFSF11's counted allele is the lower-bone-density T (GWAS Catalog).
- Pharmacogenomic markers in genes with a CPIC guideline (CYP2C19, CYP2C9, CYP2D6, DPYD, TPMT, NUDT15, SLCO1B1, UGT1A1, VKORC1, CYP4F2, CYP3A5, G6PD, NAT2, ABCG2, IFNL3, HLA-B) now record clinical actionability as "confirm, then discuss", citing the CPIC guideline titles and PMIDs, because the guidelines apply to the full genotype, not one array SNP.
- Effect sizes now cover Factor V Leiden (odds ratio 4.22 one copy, 11.45 two copies for a first venous clot), prothrombin G20210A (2.79 and 6.74), HFE C282Y (penetrance in two copies: iron-overload disease 28% of men and 1.2% of women over about 12 years; diagnosed haemochromatosis 21.7% of men and 9.8% of women in UK Biobank), TCF7L2 (odds ratio 1.37 per T) and KCNQ1 (1.23 for the risk allele C), plus APOE (Alzheimer odds ratios stated for the full genotype, deliberately not escalated). The engine now judges "large" per copy count from the records, so one copy is no longer promoted by a two-copy estimate. Markers can also record clinical actionability separately from effect size; HFE C282Y cites the EASL 2022 and ACG 2019 guidelines.
- Markers can now carry structured, source-checked effect sizes (`effect_evidence`: measure, estimate, confidence interval, copies contrast, exact outcome, population, PMID/DOI). Clinician and AI finding cards print them with the outcome the study measured (PTPN22 R620W: odds ratio 4.57 for rheumatoid-factor-positive rheumatoid arthritis; PNPLA3 I148M: more than twofold hepatic fat). A "large" effect flag now fails validation unless a checked ratio estimate of about 2 or more backs it, and unknown magnitudes stay unstated.
- A/T and C/G (palindromic) markers now fail closed. Their allele sets cannot show which strand the curated effect letter is on, so a marker is scored only when the pack names how that was established (protein consequence, forward-strand gene nomenclature, a frequency match, or a primary source). 14 markers without one (including CDKAL1, HTR1A, TP53 Arg72Pro, TAS2R38) now show the raw genotype and no interpretation until a curator sources them. `pnpm run audit:marker-inventory` lists every assertion with exactly one scoring outcome.
- DIO2 rs225014 and AGT rs699 were counting the wrong allele in the core, nutrients and kidney packs because a curated letter was an amino acid (Ala, Thr) read as a base. They now count Ala92 and Thr235.
- CYP3A5*3 (non-expression, the normal state for most people of European ancestry) is a context row instead of a flagged risk finding, and says it only matters for tacrolimus dosing. PNPLA3 I148M now quotes the measured liver-fat difference (more than twofold in G homozygotes, Romeo 2008) instead of implying a liver-disease risk, and PTPN22 R620W states that its roughly 4.6-fold odds applies to rheumatoid-factor-positive rheumatoid arthritis only (Lee 2005).
- Seven curated effect alleles were counted backwards and are corrected against GWAS Catalog, CPIC, ClinVar and dbSNP: NOS1AP rs10494366 (G lengthens QT, not T), CYP2R1 rs10741657 and DHCR7 rs12785878 (G lowers 25(OH)D, not A or T), KCNQ1 rs2237897 (the risk allele is near-universal in Europeans, so it is now a protective-T marker), CYP1B1 rs1056836 (C encodes Val432), TNC rs2104772 (A, now research-only) and VKORC1 rs9923231 (the allele set is C/T on the forward strand, T is counted). People with the common, favourable genotype at these sites were being shown the opposite result. NUDT15 rs147390019 and rs186364861 are relabelled *4 and *5, the ESR1 PvuII/rs1801132 labels are corrected, and BRCA2 K3326X no longer asks for clinical confirmation (ENIGMA classifies it benign).
- Severity no longer comes from evidence tier alone. Two copies of a common risk allele (per-allele odds ratio about 1.1 to 1.4) used to be `high_risk` because the evidence was replicated. Now only a curator-confirmed `effect_magnitude: "large"` marker (PTPN22 R620W) can be high risk; other risk markers cap at `moderate_risk` (two copies) or `low_risk`, matching the ClinGen low-penetrance recommendation of a 2 to 3 fold minimum for reporting a risk allele. The clinician summary now leads only with large-effect and confirmation findings, and common variants become compact table rows.
- A female profile with a few isolated Y-probe calls (4 to 73 of about 1,700 Y probes, array cross-hybridization) is now read as XX instead of "Inconclusive" or "Unknown". A meaningful share of called Y probes still stays inconclusive.
- Condition headlines for Factor V Leiden and prothrombin G20210A now say "venous clot risk factor" instead of "thrombophilia".
- A ClinVar "pathogenic" record on a variant that is common in some population (10% or more) is no longer shown as "may be relevant". Real profiles showed a hereditary-pancreatitis PRSS1 record at 47% frequency, a paralog artifact that matched almost everyone; such records now say the variant is too common to fit a rare disease.
- The clinician summary now lists ClinVar variants that may be relevant (with copies, condition and review status) instead of leaving them to the detailed section, and ranks tier-A disease variants (for example Factor V Leiden, HFE C282Y) ahead of homozygous common risk alleles, so a profile with many common risk pairs no longer pushes a pathogenic variant out of the short "review first" list.
- A ClinGen gene-disease label is no longer used as the condition of a medicine-response marker or a common low-effect GWAS locus. Real profiles showed the VKORC1 warfarin marker headed "vitamin K-dependent clotting factors, combined deficiency of", an ATM metformin marker headed "ATM-related cancer predisposition", and the FGFR2 breast-cancer locus headed "Apert syndrome".
- Remote builds no longer upload private data. The source archive is now built from git's file list with a case-insensitive private-path guard (the old filter let raw DNA files, `.env`, and local notes through), the builder workspace is mirrored on every sync so stale files cannot persist, and the Windows-target lint finds an unused import that Linux lint could not see. Clippy output is now shown when lint fails, and `pnpm` is found on the builder.
- The MCP audit no longer depends on a pointer file inside `src-tauri/target`, and the test suite no longer prints Node's experimental `localStorage` warning.

## 0.2.12 — 2026-11-07

### Fixed

- Keep the startup helix smooth: each strand node now runs one sampled transform animation, the glow is a gradient instead of a blurred shadow, and the strand is layout/paint contained so loading updates no longer make it stutter or freeze near 100%.
- Render the main workspace only after the startup overlay closes, so the report no longer paints behind the loading screen and stalls its animation.
- Resolve a Rust clippy error in offline catalog maintenance so the CI lint gate passes.

### Changed

- Offline reference-catalog sync, registry, and maintenance updates; marker-pack and discovery-catalog updates (pgx, discovery catalog) mirrored into the runtime resources; AI chat and research panel refinements; dependency and tooling updates.
- Added `CLAUDE.md` (defers to `AGENTS.md` and keeps it current) and an expanded `TASKS.md` backlog, including bring-your-own-AI, MCP hardening, and a proposed two-profile comparison with strict carrier/risk limits.

## 0.2.11 — 2026-11-04

### Added

- Expanded the digestive and skin marker packs with carefully qualified research context and clearer limits on what DNA can and cannot say.
- Added plain-language explanations for startup, report coverage, and download progress percentages.
- Added a first-run setup sequence that requires a valid liftover chain before DNA import or analysis and calls out the reference catalogs that still need downloading.
- Added Windows and macOS downloader contract checks to CI.

### Fixed

- Verify catalog checksums before replacing an existing file, preserving the last known-good copy when a new download fails validation.
- Ignore Cursor machine-local MCP and settings files that may contain access tokens.
- Stabilize the loading helix by synchronizing both strands on one animation timeline and removing forced per-dot compositor layers.
