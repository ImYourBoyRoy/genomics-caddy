# Eligibility worklist triage (2026-12-14)

Triage of the worklist from the report-only four-axis eligibility audit
(`node ./scripts/audit_eligibility_axes.mjs --list all`, classifier
`scripts/lib/eligibilityAxes.mjs`; decision D1 in
`2026-12-13-product-vision-architecture-review.md`, section 9).

Rule followed: fixes were applied only where they change no production scoring, no displayed
wording or severity, no confirmation prompt, no tier shown to users and no promotion gate.
Everything else is a proposal below and needs the user's approval. No pack marker row was
edited. Evidence gates are unchanged.

## 1. Audit counts before and after

| Disagreement | Before | After |
| --- | ---: | ---: |
| `tier1_without_confirmation_flag` | 12 | 12 |
| `medication_statement_without_confirmation` | 3 | 3 |
| `replicated_snp_not_observable` | 16 | 16 |
| `directional_claim_on_tier3` | 17 | 17 |
| `tier_label_not_in_policy` | 231 | 77 |
| other kinds | 0 | 0 |
| **Rows with any disagreement** | **252** | **111** |

The axis counts are unchanged (T1 235, T2 343, T2 polygenic context 30, T3 423, guardrail 201;
1,232 assertions). New summary line: tier labels resolve as 1,001 canonical, 154 same-band alias,
77 undefined.

## 2. What each field affects at runtime (read from source)

| Field | Where it acts | Effect |
| --- | --- | --- |
| `evidence_tier` (full label) | `VariantCard.svelte` details ("Evidence tier"), full-report JSON, MCP report output (`report.rs` serialises it), AI raw report | Shown verbatim to users and tools |
| `evidence_tier` (first letter) | `evidence.ts` `getTierInfo`/`getSimpleTierLabel`/`getClaimFrame` (badge, claim frame); `report.rs` `compute_severity_class` (A/B "strong", D/E "weak"); `ReportView.svelte` A/B filter | Displayed tier band and claim frame; risk severity for `risk` rows |
| `clinical_confirmation_required` | `compute_severity_class` (returns `confirmation_required` before direction), risk-score suppression and confirmation counts in `report.rs`, claim frame, exports | Severity, confirmation prompts, score tallies |
| `effect_direction` | `compute_severity_class`, risk/protective tallies, direction labels | Severity and displayed direction |
| `effect_allele`, `expected_plus_alleles`, strand-basis fields | Engine orientation and allele counting | Whether a row is scored at all |
| `clinical_actionability` | `clinicianSummary.ts`, `reportAudienceExport.ts`, `viewModels.ts`, research UI | Exported and displayed wording |
| `evidence_policy.json` `tiers` | `supportResourceContext.ts` puts `tiers`, `claim_policy` and `display` into the AI context (`aiPrompt.ts`, `consultationContextPack.ts`) | Text sent to the AI model |
| `evidence_policy.json` `display.*` | `evidence.ts`, `contextIndicators.ts` | User-visible labels |
| `evidence_policy.json` other top-level keys | Nothing at runtime; validators and audits only | None |

Consequence: defining a label in `tiers` would change the AI payload, so the applied fix uses a
separate key that nothing at runtime reads.

## 3. Root cause per group

### 3.1 Tier labels not in policy (231 rows, 49 labels): data hygiene

`evidence_policy.json` `tiers` defines 9 canonical labels; packs use 58. Display and severity read
only the first letter, so the extra labels never changed behaviour, but nothing recorded which
canonical policy each one follows. Most labels are free-text descriptions of a canonical tier.
Some names conflict with their own letter band (for example `A_replicated_common_marker` and
`C_research_only`). Others describe a category the 9 tiers do not cover (moderate-penetrance gene
panels, small-effect replicated loci).

**Applied:** a `tier_label_aliases` map in `evidence_policy.json` (27 labels, 154 rows). An alias is
used only when the label clearly fits a canonical tier in the same letter band. Labels without a
clean fit stay undefined (77 rows) and are covered by proposals P5 to P9.

| Alias | Target | Rows |
| --- | --- | ---: |
| `A_clinical_actionable` (all gene panels, all confirmation-flagged) | `A_clinically_actionable_gene_panel` | 22 |
| `A_clinically_actionable_variant_if_confirmed` (BRCA1/2, MUTYH founders) | `A_rare_high_effect_when_confirmed` | 6 |
| `A_clinically_relevant_rare_variant` (APOC3, APOB FDB, PCSK9 panels) | `A_rare_high_effect_when_confirmed` | 3 |
| `A_clinically_relevant_but_incomplete`, `A_clinically_relevant_common_variant` (HFE C282Y; EASL/ACG guideline_action) | `A_clinical_guideline` | 2 |
| `A_pharmacogenomic_actionable`, `A_pharmacogenomic_guideline` (all name a CPIC guideline) | `A_clinical_guideline` | 17 |
| `B_common_marker_indirect`, `B_functional_common_marker`, `B_pharmacogenomic_common_marker`, `B_replicated_ancestry_specific_marker`, `B_replicated_common_marker_with_confounding`, `B_replicated_locus` | `B_replicated_common_marker` | 19 |
| `B_polygenic_module`, `B_polygenic_trait_module` | `B_polygenic_trait` | 9 |
| `C_biohacker_hypothesis`, `C_biohacker_hypothesis_WITH_STRONG_GUARDRAIL`, `C_clinical_context`, `C_family_linkage_locus`, `C_indirect_sleep_marker`, `C_mechanistic_pathway`, `C_meta_analysis_candidate` | `C_candidate_OR_mechanistic` | 55 |
| `D_candidate_contextual`, `D_candidate_low_confidence`, `D_polygenic_research_only`, `D_research_only_WITH_STRONG_GUARDRAIL` | `D_research_only` | 19 |
| `E_no_claim_guardrail` | `E_negative_evidence_or_gap` | 2 |

An alias to `A_clinical_guideline` does not hide a missing confirmation flag. HFE in `core` and
`longevity_aging_resilience` is still listed under `tier1_without_confirmation_flag`.

### 3.2 Tier 1 rows without a confirmation flag (12): real, mostly inconsistency between packs

The same rsID sets the flag in one pack and not in another (HFE, ABCG2, APOE, celiac HLA). Two
common GWAS markers carry an `A_` label that policy reserves for clinical evidence (TCF7L2,
PNPLA3). ALDH2 is A in one pack and B in two others. Two guideline rows never got the flag
(CYP3A5, SERPINA1). None is an audit false positive. Every fix changes severity, a confirmation
prompt or the tier band shown, so all are proposals (P1).

### 3.3 Medication-related rows without confirmation (3): one real, two question the design

CYP3A5 rs776746 is a CPIC row whose own actionability says "needs clinical confirmation" but
which does not set the flag: real. CYP1A2 rs762551 and SULT1A1 rs9282861 count as
medication-related only because they sit in the `pgx` pack. Both are Tier 3 context rows, and
their `do_not_claim` already blocks dosing. Setting the confirmation flag would raise a
hypothesis to `confirmation_required` severity, which overclaims. The audit rule matches the
approved D1 design (the pgx pack is the medicines surface), so it was not loosened. P2 resolves
these rows through authored metadata.

### 3.4 Replicated SNPs the engine cannot score (16): real, four root causes

| Cause | Rows |
| --- | --- |
| Palindromic site, allele set verified, no strand basis | rs12934922 BCMO1 (A/T), rs4727338 CRHR2 (G/C) |
| Placeholder effect allele (study-reported text) | rs3740393 CNNM2, rs11046205 ABCC9, rs1823125 PAX8, rs10917469 CAPZB |
| No allele set. dbSNP (NCBI Variation API, fetched 2026-12-14, 10 public rsIDs) shows the curated allele is wrong, refused as common, or not an SNV | rs7212938, rs6756629, rs72613567, rs851056, rs10516526, rs2284746, rs2276109, rs7454108 |
| Suffixed duplicate ID that can never match a genotype (the engine looks up `m.rsid` exactly). The base rsID in the same pack is already scored | rs7574865_SLE_RA_CONTEXT, rs7412_APOE_E2_CONTEXT |

Each fix would enable scoring or change the callability shown, so all are proposals (P3).

### 3.5 Tier 3 rows tagged risk or protective (17): real, two kinds

1. Under-tiered, well-replicated markers whose directional claim is probably right but whose
   label is too low: CTLA4, PTPN22, TSHR, MC1R (3), FGFR2, MSMB, MITF E318K, CHEK2 I157T,
   BTBD9, HMGCR. Seven of these (`cancer_confirmation_only`) already set
   `clinical_confirmation_required`. For those, severity is `confirmation_required` and the risk
   tally excludes them, so the tag only affects the direction label.
2. Weak-evidence directional claims: AOC1 (one cohort), FCRL3 (D tier), SERPINE1 4G/5G
   (unscored promoter indel), FADS2 acne (one meta-analysis), HLA-DQB1*05:01 (unscored HLA
   allele).

Proposals P4a and P4b cover these. P4a needs a promotion gate check. Gates are unchanged.

## 4. Changes applied (uncommitted)

| File | Change |
| --- | --- |
| `src/lib/marker-packs/evidence_policy.json` and mirror `src-tauri/App/Data/marker-packs/evidence_policy.json` (byte-identical) | Added `tier_label_alias_policy` (note) and `tier_label_aliases` (27 entries); version 1.4.1 to 1.5.0, `last_updated` 2026-12-14. `tiers`, `claim_policy` and `display` are untouched, so the AI payload and all UI text are unchanged. Not a manifest pack, so `bundle_id` is unaffected. |
| `scripts/lib/eligibilityAxes.mjs` | New `policyTierIndex(policy)`: canonical tiers plus aliases whose target is a canonical tier in the same letter band. Malformed or cross-band aliases are ignored and stay flagged. `disagreementsFor` accepts the Map (a Set still works). |
| `scripts/audit_eligibility_axes.mjs` | Uses `policyTierIndex`; each row gains `evidence_tier_policy` (the canonical tier or null); the summary gains `tier_label_resolution` (canonical/alias/undefined). |
| `scripts/lib/eligibilityAxes.test.ts` | Tests: valid alias accepted; cross-band, non-canonical-target and canonical-override aliases rejected; missing table handled. |
| `scripts/validate_marker_packs.mjs` | Guard for the optional `tier_label_aliases`: object shape, A_ to E_ label, not already canonical, target canonical, same letter band. Negative-tested locally (a cross-band and a missing-target alias both fail). |

## 5. Proposals that need approval (not applied)

Each proposal names the exact change and its runtime effect. "Mirror" means: apply the same
edit to the `src-tauri/App/Data/marker-packs/` copy, run `pnpm run packs:shipped-hashes` before
the next release, and run `validate:packs`, `audit:directional-copy`, `audit:markers` and
`audit:resources`.

### P1. Tier 1 rows without a confirmation flag

| Pack:row | Current | Proposed exact change | Rationale | Runtime effect |
| --- | --- | --- | --- | --- |
| core:rs1800562 HFE | `A_clinically_relevant_but_incomplete`, risk, large, `guideline_action`, flag false | `"clinical_confirmation_required": true` | Same variant is true in `nutrients` and `cardiovascular`; EASL/ACG guideline evaluation is phenotype-driven | Carriers show `confirmation_required` instead of high/moderate risk; excluded from risk tally |
| longevity_aging_resilience:rs1800562 HFE | `A_clinically_relevant_but_not_diagnostic`, `guideline_action`, flag false | flag true; `evidence_tier` to `A_clinical_guideline` | As above; guideline_action is a guideline row | Confirmation prompt; label text changes, band unchanged |
| core:rs7903146 TCF7L2 | `A_polygenic_common_marker` | `evidence_tier` to `B_replicated_common_marker` (no flag) | Common GWAS allele (OR 1.37); `metabolic` and `longevity` already label it B; policy reserves A for clinical evidence | Band A to B; severity unchanged (context_dependent) |
| core:rs738409 PNPLA3 | `A_replicated_common_marker`, risk | `evidence_tier` to `B_replicated_common_marker` (no flag) | Measured phenotype is hepatic fat, not disease; `metabolic` labels it B | Band A to B; risk severity unchanged (A and B are both "strong") |
| pgx:rs776746 CYP3A5 | `A_clinical_guideline`, `confirm_then_discuss` (CPIC tacrolimus), flag false | flag true | Its own basis says a single array SNP needs clinical confirmation; every other CPIC pgx row sets it | Most people of European ancestry carry `*3` (C), so most reports would show `confirmation_required` here; decide knowingly |
| digestive_gut_microbiome:rs671 ALDH2 | `A_clinically_relevant_but_not_diagnostic`, no actionability | `evidence_tier` to `B_replicated_ancestry_specific_marker` (no flag) | `core` and `cardiovascular` label it B; no guideline action | Band A to B |
| kidney_fluid_electrolytes:rs2231142 ABCG2 | A label, `confirm_then_discuss` (CPIC statins), flag false | flag true | `pgx` and `cardiovascular` set true for the same CPIC basis | Confirmation prompt for carriers |
| respiratory_airway:rs28929474 SERPINA1 PI*Z | `A_clinical_guideline`, flag false | flag true; add `"serum alpha-1 antitrypsin level"` and `"clinical Pi phenotyping or genotyping"` to `confirm_with` | AAT deficiency is diagnosed by serum level plus phenotype; current `confirm_with` lists only spirometry/exposure | Confirmation prompt; new confirm_with text |
| respiratory_airway:rs17580 SERPINA1 PI*S | `A_clinical_guideline`, flag false; impact disclaims any effect | flag true (same confirm_with as PI*Z) | PI*S matters mainly with Z (PI*SZ); confirmation is the honest route | Confirmation prompt |
| immune_autoimmune_general:PANEL_CELIAC_AUTOIMMUNE_CONTEXT | hla_panel, flag false | flag true | Sibling `digestive_gut_microbiome:PANEL_CELIAC_HLA_DQ2_DQ8` sets true; unscored panel | Claim frame only (panel is not scored) |
| longevity_aging_resilience:rs429358 APOE | A label, `none_established`, flag false | flag true (match `cardiovascular`) | Same variant is confirmation-flagged in `cardiovascular`. AGENTS.md: APOE needs an explicit disclosure design before any automatic escalation | e4 carriers get a confirmation prompt; **user decision on the APOE disclosure design** |
| longevity_aging_resilience:rs7412 APOE | as above | flag true (match `cardiovascular`) | as above | as above |

### P2. Medication-related rows

| Pack:row | Proposed exact change | Rationale |
| --- | --- | --- |
| pgx:rs776746 CYP3A5 | see P1 | Genuine |
| pgx:rs762551 CYP1A2 | Do **not** set the flag. Add `"clinical_actionability": {"level": "none_established", "basis": "No CPIC or DPWG guideline acts on CYP1A2 rs762551 alone; caffeine and smoking-induction context only"}`. Then change the audit so a medication-related row with authored `none_established` actionability is not listed (with a test). Separately decide one tier for this SNP: `core`/`sleep` say B, `pgx`/`digestive` say C | Setting the flag would raise a Tier 3 hypothesis to `confirmation_required` severity. `clinical_actionability` is rendered in clinician exports, so the change needs approval |
| pgx:rs9282861 SULT1A1 | Same as CYP1A2: `{"level": "none_established", "basis": "No CPIC or DPWG guideline uses SULT1A1 rs9282861; minoxidil response and dosing are not inferred from it"}` | As above |

### P3. Replicated SNPs the engine cannot score

None of these may be applied without the AGENTS.md effect-allele checks (GWAS Catalog V2 or the
paper, orientation recorded in `orientation_source`). dbSNP data below are public and were fetched
2026-12-14.

| Pack:row | Finding | Proposed change |
| --- | --- | --- |
| nutrients:rs12934922 BCMO1 | Palindromic A/T (A 0.66, T 0.34); set verified | Verify R267S on both strands against ClinVar/RefSeq (AGENTS protein-consequence rule). If confirmed, add `effect_allele_strand_basis: "protein_consequence"` plus `effect_allele_strand_evidence`. Enables scoring |
| bone_growth_mineral_density:rs4727338 CRHR2 | Palindromic G/C (C 0.72, G 0.28) | Add `reported_allele_frequency` strand basis only if the study reports effect-allele frequency far from 0.5. Enables scoring |
| nutrients:rs3740393 CNNM2; sleep:rs11046205 ABCC9; sleep:rs1823125 PAX8; thyroid_autoimmune:rs10917469 CAPZB | Placeholder effect allele text | Curate the risk/trait allele from GWAS Catalog V2 (direction from OR/beta), then run the `backfill_allele_sets.py` fetch/plan/apply flow |
| allergy_atopy_mast_cell:rs7212938 GSDMA | dbSNP returns no SNV placement or frequency | Check whether the rsID was merged; use the current ID |
| digestive_gut_microbiome:rs6756629 ABCG5/8 | Curated G is the 93% allele, so backfill refuses it | Confirm the study risk allele; GWAS loci may carry a common risk allele, which needs an explicit curator decision |
| digestive_gut_microbiome:rs72613567 HSD17B13 | Insertion (TA), typed `snp`; `metabolic` types it `indel` | `variant_type: "indel"`, `effect_allele: "TA insertion"` (match `metabolic`). Still unscored; callability label changes |
| bone_growth_mineral_density:rs851056 TNFRSF11B | dbSNP alleles G/C (palindromic); curated A cannot occur on either strand | Curated allele is wrong; re-curate from source, then a strand basis is needed |
| respiratory_airway:rs10516526 HHIP | dbSNP A/G (A 0.947); curated T is the complement of the common allele | Confirm the study allele and strand |
| respiratory_airway:rs2284746 FAM13A | dbSNP C/G (palindromic); curated T cannot occur | Curated allele is wrong; re-curate, then a strand basis is needed |
| respiratory_airway:rs2276109 MMP12 | dbSNP T/C (T 0.908); curated A is the complement of the common allele | Literature reports the minor allele as protective; re-curate allele and direction |
| immune_autoimmune_general:rs7454108 HLA-DQ8 tag | dbSNP T/C (T 0.909); curated T is the common allele | DQ8 tagging normally uses the minor allele (C); verify against the tag-SNP source (Monsuur 2008; confirm PMID) before changing `effect_allele` to C |
| immune_autoimmune_general:rs7574865_SLE_RA_CONTEXT; longevity_aging_resilience:rs7412_APOE_E2_CONTEXT | Suffixed ID never matches a genotype; base rsID in the same pack is scored | Either fold the context copy into the base row, or retype the row to a non-SNP context type registered in `callability_rules.json`, so it stops presenting as an unobserved SNP |

### P4. Tier 3 rows tagged risk or protective

**P4a. Promotion candidates.** These need the promotion gate (two or more concordant
independent studies with direction from OR/beta, non-palindromic, on common arrays, direction in
`orientation_source`) before any retier to `B_replicated_common_marker`. Keep the direction tag
meanwhile.

| Pack:row | Note |
| --- | --- |
| thyroid_autoimmune:rs231775 CTLA4, rs179247 TSHR | Long-replicated AITD loci |
| thyroid_autoimmune:rs2476601 PTPN22 | **Hazard:** the row has `effect_magnitude: "large"` from an OR 4.57 that applies to RF-positive RA only. Under B, two copies would become `high_risk`. Remove the large gate, or confirm the contrast, before any retier |
| cardiovascular:rs12916 HMGCR (protective) | LDL GWAS and Mendelian-randomisation instrument |
| sleep:rs9296249 BTBD9 | RLS GWAS; check replication outside the original populations |
| cancer_confirmation_only:rs1805007, rs1805008, rs1805009 MC1R; rs2981582 FGFR2; rs10993994 MSMB; rs149617956 MITF; rs17879961 CHEK2 | Already confirmation-flagged, so severity is unaffected; a retier changes the band shown only |

**P4b. Remove directional tags on weak evidence.** Exact change: `effect_direction` from risk or
protective to `context_dependent`. Keep the impact text, which already states the measured
direction (the AGENTS.md direction-in-copy rule stays satisfied). Effect: severity moves from
low/moderate risk to `context_dependent`, and the row leaves the risk tally.

| Pack:row | Why |
| --- | --- |
| core:rs10156191 AOC1 | One German cohort |
| thyroid_autoimmune:rs7528684 FCRL3 | D tier (research only) |
| cardiovascular:rs1799889 SERPINE1 4G/5G | Unscored promoter indel; AGENTS.md says unscored research loci must not carry a personal direction (`no_claim` is also acceptable) |
| skin_hair_dermatology:rs174594 FADS2 (acne) | One meta-analysis, small effect |
| sleep:HLA-DQB1*05:01 | Unscored HLA allele; the frequency-difference direction is already in the copy |

### P5 to P9. The 77 rows whose labels remain undefined

Adding a canonical tier to `tiers` changes the AI context text. Relabelling changes the label
shown in VariantCard, and the band when the letter changes. Both need approval.

| # | Labels (rows) | Proposed change |
| --- | --- | --- |
| P5 | `A_polygenic_common_marker` (1), `A_replicated_common_marker` (1), `A_clinically_relevant_but_not_diagnostic` on rs671 (1) | Relabel to B (see P1) |
| P5 | `A_clinically_relevant_but_not_diagnostic` on HFE longevity (1) | Relabel to `A_clinical_guideline` (see P1) |
| P6 | `A_clinically_relevant_but_not_diagnostic` remaining 9 (HLA-DQB1*06:02, both celiac HLA panels, NOD2 rs2066847, ABCG2 kidney, APOL1 panel, HLA-B27 panel, APOE x2) | New canonical tier `"A_clinically_relevant_but_not_diagnostic": "Established association with clinical relevance, but the genotype is neither diagnostic nor guideline-actionable on its own (for example HLA risk haplotypes valued for their negative predictive value). Confirm with the named clinical test."` |
| P6 | `A_clinically_actionable_common_variant` (F5 Leiden, F2 G20210A), `A_clinically_actionable_ancestry_enriched_variant` (TTR V122I) | Name a guideline with PMID in `clinical_actionability` and then alias to `A_clinical_guideline`; otherwise alias to the P6 canonical tier above |
| P7 | `B_clinically_relevant_gene_panel` (10), `B_clinically_relevant_moderate_penetrance` (8), `B_clinical_gene_emerging` (3), `B_clinically_relevant_structural_variant` (1), `B_clinically_relevant_locus` (1, GBA N370S) | New canonical tier `"B_moderate_penetrance_or_emerging_gene": "Moderate-penetrance or emerging gene-disease evidence, or a single variant of moderate effect. Meaningful only when confirmed by validated sequencing or a clinical assay; raw DNA is not sufficient."` plus 5 aliases |
| P7 | `B_clinical_context` (2 overlays) | New canonical tier `"B_clinical_context": "Clinical co-occurrence overlay (for example autoimmune clustering). Not genotype evidence; route to labs and history."` |
| P7 | `B_pharmacogenomic_guideline` (UGT1A1*28 repeat, CYP2D6 tamoxifen panel) | Relabel to `A_pharmacogenomic_guideline` after naming the CPIC/DPWG guideline with PMID (consistent with DPYD/TPMT rows; both are already confirmation-flagged and unscored). Band B to A |
| P7 | `B_rare_variant_family_evidence` (GRM1, SIK3 N783Y; single-family evidence) | Relabel to `C_candidate_OR_mechanistic`. Band B to C; both are unscored rare variants |
| P8 | `C_replicated_autoimmune_locus` (4), `C_replicated_in_specific_populations` (2), `C_replicated_locus_direction_sensitive` (3), `C_replicated_locus_small_effect` (1), `C_replicated_low_effect_marker` (9), `C_replicated_moderate_modifier` (1), `C_variant_specific_low_penetrance` (1), `C_evolving_or_contested_clinical_relevance` (1) | New canonical tier `"C_replicated_small_effect_or_contested": "Replicated association whose effect is small, population-specific, direction-sensitive or contested. Weak context only; promotion to B needs the full gate."` plus 8 aliases. Alternatively evaluate individual rows for B (P4a) |
| P9 | `C_research_only` (10; all context_dependent or no_claim) | Relabel to `D_research_only` (the label says research only). Band C to D changes the badge and claim frame; no severity change |

If P5 to P9 are all approved, `tier_label_not_in_policy` drops to 0.

## 6. Validation

- Local (light scripts only): `node scripts/validate_marker_packs.mjs` passed (25 packs, 1,232
  markers, 25 mirrors, 28 support resources); `audit_resource_quality.mjs` passed with no review
  warnings; `audit_directional_copy.mjs` found no issues; `audit_marker_semantics.mjs` ran;
  `git diff --check` clean. The source and mirror of `evidence_policy.json` are byte-identical.
- Remote Linux builder: `python scripts/build.py --target linux --skip-frontend --lint-only --test`
  exited 0. Status lines: `LINT_STATUS=PASS` (clippy STRICT; svelte-check 0 errors, 0 warnings),
  `RUST_TEST_STATUS=PASS` (316 passed, 2 ignored, including
  `every_shipped_marker_behaves_on_synthetic_genotypes`), vitest 136 files and 997 tests passed,
  and `REMOTE_CHECKS_STATUS=PASS` (typecheck, validate-packs, directional-copy, markers, content,
  inflammation parity, resources, eligibility at 111 rows, python-scripts). The builder synced
  the code changes; this document was written afterwards.
- Not run: CI's pedantic clippy (no Rust was changed); Windows and macOS lanes; export or MCP
  real-profile audits (no runtime behaviour changed). `ARCHITECTURE.md` lists tracked files only,
  so regenerate it after this document is committed.
