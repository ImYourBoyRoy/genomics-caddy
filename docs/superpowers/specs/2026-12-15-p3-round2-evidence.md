# P3 round 2: the four rows still unscorable, and three small fixes

Date: 2026-12-15. Follows `2026-12-14-p3-allele-fix-evidence.md` (round 1, not edited by this pass). Scope: the four
rows round 1 left fail-closed (rs851056, rs2284746, rs11046205, rs12934922), plus the three cheap related fixes from its
section 9 (proposals 7, 2 and 10).

Nothing in `research/evidence/` was changed (another pass is entering the round 1 rows there). The registry rows this pass
would add are in section 7 with placeholder IDs (`S-R2-n`, `R2-R-n`, `C-R2-n`, `H-R2-n`); renumber them, then run
`python3 scripts/research_evidence.py check`. Retrieved files are in
`research/artifacts/p3b-2026-12-15/` (git-ignored). Scripts were kept in the session scratchpad, and every file was read with
`python3 -I`. No private DNA file was opened.

## 1. Outcome

| Row | Decision | One-line reason |
| --- | --- | --- |
| bone: rs851056 | Left fail-closed; re-scope proposed | The pack's claim (OPG/RANKL pathway, TNFRSF11B) is not supported by any source. The SNP is a SOST 5' candidate-gene marker whose published directions conflict, and G/C is 0.35/0.65 to 0.60/0.40 across populations |
| respiratory: rs2284746 | Left fail-closed; curator option written up | Soler Artigas 2011 states forward strand and codes the alphabetically higher allele (G), so the allele identity is settled. Five later records disagree on the sign for FEV1/FVC and were not reconciled |
| sleep: rs11046205 | Left unscorable; tier demotion proposed | No open source states the effect allele or direction in the original paper. The two largest later studies (N 47,180 and N 127,573) did not replicate it, which contradicts the row's `B_replicated_common_marker` tier |
| nutrients: rs12934922 | Left quarantined | Strand is settled (forward T is Ser267). No open primary source gives a stand-alone direction for 267S; the only open allele-and-direction statement is a review quoting a paywalled paper about plasma beta-carotene, not conversion |
| 3 cross-reference rows | 2 retyped to `locus`; 1 reported, not changed | `rs2070744_NOS3_DUP_CONTEXT` and `rs523349_AR_CONTEXT` are same-pack cross-references. `rs429358_APOE_KIDNEY_CONTEXT` is not: rs429358 is not scored anywhere in the kidney pack |
| bone: rs4727338 gene label | Applied | CRHR2 to SLC25A13 in the pack row, its discovery row, and the `bone_mineral_density_context` rule's gene list |
| sleep: rs1823125 copy | Applied | Removed the clause that said the direction was not established, directly after the sentence that states it |

No tier, effect magnitude, confirmation flag, promotion gate, `effect_direction`, allele set, effect allele or scoring code
was changed. Nothing was promoted.

Audit effect: `replicated_snp_not_observable` stays at 4 and the worklist stays at 99 (the four rows are unchanged).
The non-matchable SNP-like count stays at 70, so the two retyped rows were already not scored (see 4.1).

## 2. rs851056 (bone pack, labelled TNFRSF11B)

Site (round 1, Ensembl release 116 and dbSNP): 17:43759814 (GRCh38) / 17:41837182 (GRCh37), G/C palindromic, SOST
region (Ensembl calls it intergenic; Li 2021 places it about 1,100 bases upstream of the SOST start), not TNFRSF11B
(chromosome 8). Ensembl lists no phenotype annotation, the GWAS Catalog has no association (round 1) and Open Targets
has no credible set for it.

Population frequencies (forward alleles, Ensembl): gnomAD genomes C 0.641 / G 0.359 overall; East Asian G 0.612 /
C 0.388; non-Finnish European C 0.640 / G 0.360. 1000 Genomes: EAS C 0.402, EUR C 0.646, AFR C 0.674.

Studies found by an open full-text search for the rsID (Europe PMC, 9 hits) and read where open:

| Study | Population | Result for rs851056 | Allele and direction stated |
| --- | --- | --- | --- |
| Valero 2011, PMID 21441835 (abstract only; not in PMC) | Postmenopausal Spanish women, 1,043 and 342 | Associated with BMD in both cohorts (P 0.002, 0.005); combined genotype difference 47 mg/cm2, P below 0.001 | None in the abstract. Li 2021 says Valero found lower BMD with the G allele (second-hand) |
| Li 2021, PMID 34764662 (PMC8575445, open) | 136 Xinjiang postmenopausal women with and without T2DM | Allele C is 35.6 percent overall and more frequent in the T2DM groups (47.8 and 51.8 percent against 19.2 percent). In the T2DM plus osteoporosis group, GG had higher L1-4 BMD than GC/CC. In the non-diabetic osteoporosis group, GG had lower HDL, calcium and ALP | Genotype labels only; the authors call their result "significantly different" from Valero's and call the effect "contradictory" |
| Vazquez-Villegas 2021, PMID 33734895 (abstract) | 280 Mexican-Mestizo postmenopausal women | No association with osteoporosis | Null |
| Korea (Lee) and Australia (Sims) | cited inside Li 2021 only | Lee: not associated; Sims: associated with BMD | Not read; second-hand |

Strand: the East Asian frequency is the one place a reported frequency could resolve the strand. Li's C frequency
0.356 sits next to forward C 0.388 to 0.402 (EAS) and far from forward G 0.598 to 0.612, so Li's letters look
forward-strand. That settles Li's letters only, not the direction, which conflicts with Valero's. Nothing in any
paper is an explicit forward-strand statement.

Decision: fail-closed. No primary study supplies an effect allele with a direction that a second study confirms, and
two candidate-gene reports point in opposite directions. The row's text (OPG/RANKL pathway marker, bone resorption
signalling) is unsupported: SOST encodes sclerostin, an inhibitor of Wnt-driven bone formation, which is also how
the cited studies describe it. Tier `B_replicated_common_marker` is not supported either: the candidate-gene
literature is mixed (one null, two conflicting).

Proposal (not applied, section 8, item 1): keep the row unscored; relabel the gene as SOST and rewrite `variant_name`
and `impact` as "SOST 5' region candidate-gene BMD marker, direction conflicting"; move it to a `C_` candidate tier. All
of these change displayed copy or a tier and need approval.

## 3. rs2284746 (respiratory pack, labelled FAM13A)

Site (round 1): 1:16980180 (GRCh38) / 1:17306675 (GRCh37), C/G palindromic, MFAP2 intron (minus-strand gene); not
FAM13A (chromosome 4). Frequencies: gnomAD NFE G 0.522 / C 0.478; 1000 Genomes EUR 0.500/0.500; East Asian
G 0.249 to 0.256 / C 0.744 to 0.751; African G 0.14 to 0.20.

Records for the FEV1/FVC ratio (and height, which fixes the letters):

| Record | Allele and frequency | FEV1/FVC | Notes |
| --- | --- | --- | --- |
| Soler Artigas 2011, PMID 21946350 (full text, read in round 1) | Coded G, 0.516 and 0.522 | beta -0.04, P 7.5E-16 | Methods: effects "oriented to the forward strand of the NCBI build 36 reference sequence ... consistently using the alphabetically higher allele as the coded allele". Text: G lowers FEV1/FVC and raises height |
| Wain 2017, GCST004185 (PMID 28166213) | G, 0.5218 | decrease 0.042, P 1E-10 | GWAS Catalog record, same direction |
| He 2026, PMID 41565855 (East Asian and multi-ancestry; abstract only) | Open Targets alt allele G, frequency 0.447 | beta -0.0312, P 2E-75 | Catalog effect allele is "?" (GCST90705072); FVC for G is +0.0181 (GCST90705068) |
| Loya 2025, PMID 39789286 (Quickdraws, UK Biobank N 405,088) | G, 0.5229 | increase 0.0314 (Z score, UK Biobank field 20258), P 9E-59 | GWAS Catalog record GCST90468165. The paper is a methods paper and never mentions this SNP or FEV1/FVC (full text searched) |
| Engstrom 2024, PMID 38165527 (SCAPIS, N about 29,600; abstract only) | Open Targets alt allele G | beta +0.0258, P 6.5E-42 (never smokers +0.027); FVC +0.034 | Beta is Open Targets' harmonised sign; the study's own allele coding was not read |
| Height records (GIANT 2010 and 2014, Fernandez-Rhodes 2022, He M 2014) | C (decreasing height) | not applicable | He M 2014 (East Asian): C frequency 0.72 against forward C 0.744 (EAS), not forward G 0.256. So the Catalog letters are forward letters, and G raises height, as Soler Artigas says |

What is settled: the effect letter is G on the forward strand (explicit statement plus the East Asian frequency
check on the height record). `T` in the pack cannot occur at the site, and the gene is MFAP2.

What is not: the sign. Soler Artigas, Wain 2017 and He 2026 say G lowers FEV1/FVC. Loya 2025 and Engstrom 2024 say G
raises it. Loya and Wain 2017 both include UK Biobank participants and Engstrom is a separate Swedish cohort, so the
disagreement is not confined to one dataset. G raises height (all height records) and FVC (He 2026 and Engstrom 2024),
so the ratio's sign could depend on how FEV1 and FVC are each adjusted (height, in particular). That is a hypothesis,
and no paper read discusses it. The instruction was to reconcile both studies, and this was not possible from open sources, so the row is
not scored.

Curator option (not applied): the displayed copy already says "allele-specific direction unresolved". If the curator
accepts Soler Artigas's explicit forward-strand statement as the strand basis for the allele only, the row could carry
`effect_allele: "G"`, `expected_plus_alleles: ["C","G"]`, `effect_allele_strand_basis: "primary_source"` and an
evidence sentence quoting the Methods text above, with the direction left unresolved. That would count G copies without
claiming a direction. It is a promotion-class decision (it makes the row scorable), so it was not made here.
Proposal (section 8, item 2) also relabels the gene from FAM13A to MFAP2.

## 4. rs11046205 (sleep pack, ABCC9) and rs12934922 (nutrients pack, BCMO1)

### 4.1 rs11046205

Site: 12:21839392 (GRCh38) G/A, not palindromic; ABCC9 is a minus-strand gene, so the original paper may have written
C/T. A is the minor allele in every population (gnomAD overall 0.188; EUR 0.196; AFR 0.232; EAS 0.117).

| Source | What it says | Value |
| --- | --- | --- |
| Allebrandt 2013, PMID 22105623 | Abstract only on every open route (round 1) | No allele, no direction |
| GWAS Catalog, Open Targets, Ensembl phenotypes | Nothing for this rsID (credible sets: 0) | None |
| Gottlieb 2015, PMC4430294 (read, open author manuscript) | "rs11046205 in ABCC9, previously reported ... approximately 10 minutes longer sleep per night per copy of the minor allele [11]; had an estimated effect in the present analysis of only 0.9 minutes longer sleep per night per copy of the minor allele (p=0.11)". In that manuscript's reference list, number 11 is a 2007 Framingham paper and the Allebrandt paper is number 12 | Direction (minor allele, longer sleep), second-hand, and not significant in 47,180 people |
| Jones 2016, PMC4975467 (read, open) | "We did not replicate the association of a previously reported variant in ABCC9 with sleep duration (rs11046205, 0.1mins, 95% CI [-0.6, 0.7], P = 0.83)" in 127,573 White British individuals | Non-replication |
| Allebrandt 2017, PMC5496883 (read, open) | Restates the original signal; says studies that do not adjust for season and chronotype may not replicate it | Context for the non-replications |

Decision: unscorable, and do not make it scorable. Even though the minor allele (forward A) is the likely effect
allele with a longer-sleep direction, that rests on a second-hand sentence, and the two largest later studies found
no effect. The row's tier `B_replicated_common_marker` and its copy ("reported in a GWAS ... small-effect duration
marker") overstate this. Proposal (section 8, item 3): demote to a candidate tier or `research_gap`; and, if a curator
wants the allele recorded, use `A`, set `[G, A]`, with the Gottlieb 2015 statement as the only primary text.

### 4.2 rs12934922

Site: 16:81268089 (GRCh38) A/T palindromic. Ensembl VEP (round 1): forward T changes agA to agT, p.Arg267Ser, so
the Ser267 allele is forward T regardless of strand. Strand is therefore not the obstacle.

The obstacle is the direction of one SNP. Open routes tried and what they hold:

| Route | Result |
| --- | --- |
| GWAS Catalog, Open Targets | No association for the rsID |
| Leung 2009, PMID 19103647 (Wiley, not in PMC) | Abstract only (round 1): 267S frequency 42 percent; 379V alone lowers conversion by 32 percent; 267S plus 379V by 69 percent; in vitro only the double mutant (57 percent lower). No stand-alone 267S effect |
| Hendrickson 2012, PMID 23134893 (PMC3497927) | Europe PMC fullTextXML is HTTP 500; efetch returns front matter only ("publisher does not allow"); the abstract names no SNP. Stopped |
| Suzuki 2022 review, PMC9096837 (open) | "In their model, the rs12934922 T allele and rs4889286 T allele predict higher plasma beta-carotene [Hendrickson 2012]" and repeats Leung's combined-genotype result |
| Han Chinese lung cancer study (PMC5909209), colorectal cancer study (PMC6627526), other reviews (PMC8465379, PMC5372909, PMC3653731, PMC7363307) | rs12934922 null for the cancers; reviews say R267S "is associated with reduced activity" and quote Leung. None gives a stand-alone allele effect |
| Lietz 2012 (PMID 22113863, abstract) | Tests four upstream SNPs, not rs12934922 |

The only open statement of allele and direction is the review's quote: T predicts higher plasma beta-carotene, a
different outcome from "reduced conversion" and part of a multi-SNP gene score in a paper that could not be read.
Decision: stays quarantined (palindromic, no strand basis recorded). Proposal (section 8, item 4): when a curator is
ready, record `effect_allele_strand_basis: "protein_consequence"` (Ser267 is forward T), change `effect_direction` from
`risk` to `context_dependent`, and rewrite the copy to say what was shown (the 267S plus 379V combination lowers
conversion; T predicts higher plasma beta-carotene in Hendrickson 2012 as quoted by a review) rather than "reduces
conversion".

## 5. Small fixes applied

### 5.1 Cross-reference rows typed `locus` (2 of 3)

Round 1 proposal 7 named three rows typed `snp` with a suffixed identifier that can never match a genotype row. Each
was checked in the pack file, not from memory:

| Row | Base rsID in the same pack | Result |
| --- | --- | --- |
| `muscle_performance_recovery:rs2070744_NOS3_DUP_CONTEXT` | `rs2070744`, scored (set [C,T], effect C) | Retyped to `locus`; limitation sentence added |
| `hormones_reproductive:rs523349_AR_CONTEXT` | `rs523349`, scored (set [G,C], effect G, checked on the forward strand in round 1) | Retyped to `locus`; limitation sentence added |
| `kidney_fluid_electrolytes:rs429358_APOE_KIDNEY_CONTEXT` | None: `rs429358` is not in the kidney pack at all | Not changed. It is not a cross-reference to a scored row, so the "scored beside it" wording would be false |

The two retyped rows use the same sentence as the two rows retyped in round 1 ("Context cross-reference to <rsID>,
which is scored under its own rsID in this pack; this entry has no genotype call of its own and is not an independent
result."), placed first in `raw_dna_limitation`. Tier, direction, text and sources are otherwise unchanged. The
`effect_allele` value `study_reported_allele` was left as it was.

For the kidney row, the choices are a real `rs429358` row in the pack (needs the full curation: set, strand, source,
discovery and translation entries) or leaving it as a research context row with a different limitation sentence. This was
not decided here.

### 5.2 rs4727338 gene label

`actionabilityEngine.ts` (`actionabilityRuleMatchesMarker`) matches a rule to a marker by exact upper-case gene
symbol (`normalizedGeneSymbols(marker.gene)` against the rule's `genes`). The only guidance reference to the old
symbol was `bone_mineral_density_context` in `actionability_guidance.json` (`SOST` and `TNFRSF11B` were already in its
list). Changed together: `gene` to `SLC25A13` in `bone_growth_mineral_density.json` and `discovery_catalog.json`, the
discovery description sentence, and `CRHR2` to `SLC25A13` in that rule. No other pack, translation, test, script or
Rust file named CRHR2 (searched). SLC25A13 is Estrada 2012's closest gene for the 7q21.3 locus; dbSNP annotates SEM1
and an lncRNA, so the label stays a locus label, not a causal-gene claim.

### 5.3 rs1823125 copy

Exact contradictory text, in `sleep.json`:

> The rs1823125 minor allele was associated with slightly longer usual sleep duration in CHARGE sleep-duration GWAS. The
> effect is minutes per allele, not hours; The direction and size of the associated population trait are not established
> here; this is not an individual prediction.

The direction is verified (G, minor, about 3 minutes longer per copy; Gottlieb 2015 Tables 2 and 3). The clause was
removed, leaving "... not hours; this is not an individual prediction." Checked against the code that could turn the
change into a visible difference: the `explicitDirectionGap` regex in `layperson.ts` `findingDirection` was extracted and
run on the text before and after, and returns false for both (its wording needs "is not established"; the clause says
"are not established"), so the direction badge for this `trait` row is unchanged. Severity and tier do not depend on this
text. `audit_directional_copy.mjs` reports no issues. One report-only side effect: the keyword classifier in
`scripts/lib/directionCoverage.mjs` moves this row from `explicit_unresolved` (the removed clause matched its
unresolved pattern) to `categorical_trait` ("associated with"; its change-word list has no "longer"). The direction
coverage audit now reads explicit_unresolved 143 (was 144), categorical_trait 21 (was 20), generic 0, and it is not a gate.

## 6. Verification

| Check | Where | Result |
| --- | --- | --- |
| `validate_marker_packs.mjs` | local | exit 0; 25 packs, 1232 markers; non-matchable SNP-like rows 70 (unchanged) |
| `audit_directional_copy.mjs` | local | exit 0; Issues: none |
| `audit_marker_semantics.mjs` | local | exit 0 |
| `audit_resource_quality.mjs` | local | exit 0; no review warnings |
| `audit_marker_inventory.mjs` | local | exit 0; scored 613, strand-verified 73, no allele set 16, quarantined 4 (unchanged) |
| `audit_eligibility_axes.mjs` | local | exit 0; `replicated_snp_not_observable` 4, worklist 99 (unchanged) |
| `audit_direction_coverage.mjs` | local | report-only; 686 scoreable markers, generic 0; one row moves between two non-generic classes (section 5.3) |
| `git diff --check` | local | clean |
| `python scripts/build.py --target linux --skip-frontend --lint-only --test` | remote Linux builder | exit 0; `LINT_STATUS=PASS` (svelte-check 0 errors, 0 warnings), `RUST_TEST_STATUS=PASS` (316 passed, 0 failed, 2 ignored), vitest 136 files and 1015 tests passed (1008 before; 7 added in `markerPackAlleles.test.ts`), `REMOTE_CHECKS_STATUS=PASS` |

Not run: `pnpm run audit:dna-fixtures` (reads private raw DNA), the full `scripts/backfill_allele_sets.py audit`
(about 680 NCBI requests, and no allele set was changed), `pnpm run audit:pack-sources -- --live --links` (no source
URL was added or changed), `pnpm run build` and a full compile (the remote run was lint and tests only). The local
`pnpm test` was not run, per `AGENTS.md`.

Tests added to `src/lib/utils/markerPackAlleles.test.ts`: the two new cross-reference rows join the existing
"locus, base rsID scored beside it, limitation sentence present" test; the kidney APOE row is pinned as not a
cross-reference; rs4727338 must carry SLC25A13 in every pack and in the bone guidance rule (and not CRHR2); rs1823125's
copy must state "longer usual sleep duration" and must not say "not established"; the four fail-closed rows are pinned
to have no strand basis and to be either allele-set-less or palindromic (so a later edit cannot start scoring them
without evidence).

### 6.1 Blocked or unavailable sources (nothing was retried through another route)

| Source | What happened |
| --- | --- |
| Europe PMC `fullTextXML` for PMC3497927 (Hendrickson 2012), PMC4887136, PMC6398392, PMC3818361, PMC5511083, PMC4661124 | HTTP 500 (not in the open-access subset). Not retried |
| NCBI efetch `db=pmc` for PMC3497927 | 9.7 KB of front matter; the publisher does not allow the full text as XML. Stopped |
| Europe PMC `fullTextXML` for PMC2791518, PMC4402192, PMC4470170 (rs851056 search hits) | HTTP 503 HTML (transient or not served). Not retried; these are candidate-gene papers not needed for the decision |
| Wiley (Leung 2009), Nature (Allebrandt 2013), Menopause (Valero 2011) | Not requested again; round 1 and the abstract records show no open full text |
| Europe PMC search, one request | One HTTP 500 and one HTTP 503 (transient); each repeated once after a pause and returned 200 |
| Open Targets variant id `16_81268089_A_T` | Not found (null). rs12934922 has no Open Targets record under that id |
| Any CAPTCHA, challenge, login or paywall page | None served by a route used this round. No browser session of the user's was used |

## 7. Proposed registry rows (not applied)

Existing source IDs are reused (`S-ENSEMBL`, `S-GWASCAT-V2`, `S-EUROPEPMC`). Papers read in round 1 keep their round 1
placeholders (`S-NEW-2` Gottlieb 2015, `S-NEW-9` Soler Artigas 2011, `S-NEW-12` Leung 2009, `S-NEW-13` Allebrandt 2013,
`S-NEW-16` Wain 2017, `R-NEW-60` GWAS Catalog rs2284746). Every claim is `local` and says what the retrieved bytes
hold, including where they hold no allele or direction.

### 7.1 sources.jsonl

```jsonl
{"id": "S-OPENTARGETS", "kind": "database", "title": "Open Targets Platform GraphQL API (variant, credible sets)", "url": "https://api.platform.opentargets.org/api/v4/graphql", "terms": {"readable": true, "redistributable": "unknown", "note": "Public API; terms not reviewed by this project", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Not reviewed; treat as not permitted until checked."}}
{"id": "S-R2-1", "kind": "paper", "title": "Valero et al. 2011, Relationship of sclerostin and secreted frizzled protein polymorphisms with bone mineral density: an association study with replication in postmenopausal women (Menopause)", "url": "https://pubmed.ncbi.nlm.nih.gov/21441835/", "pmid": "21441835", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Abstract read through Europe PMC; not in PMC", "local_research": "unknown", "external_ai_review": "unknown", "external_ai_note": "Not retrieved in full."}}
{"id": "S-R2-2", "kind": "paper", "title": "Li et al. 2021, Relationship Between Sclerostin (SOST) Expression and Genetic Loci rs851056, rs1230399 Polymorphisms and Bone Mineral Density in Postmenopausal Women with Type 2 Diabetes in Xinjiang (Diabetes Metab Syndr Obes)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC8575445/", "doi": "10.2147/DMSO.S305831", "pmid": "34764662", "pmcid": "PMC8575445", "terms": {"readable": true, "redistributable": "unknown", "note": "Dove Press open access; licence text not checked in the XML", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence not reviewed; treat as not permitted until checked."}}
{"id": "S-R2-3", "kind": "paper", "title": "Vazquez-Villegas et al. 2021, Genotypic Analyses of the Sclerostin rs851056 and Dickkopf rs1569198 Polymorphisms in Mexican-Mestizo Postmenopausal Osteoporosis (Genet Test Mol Biomarkers)", "url": "https://pubmed.ncbi.nlm.nih.gov/33734895/", "pmid": "33734895", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Abstract read through Europe PMC", "local_research": "unknown", "external_ai_review": "unknown", "external_ai_note": "Not retrieved in full."}}
{"id": "S-R2-5", "kind": "paper", "title": "Jones et al. 2016, Genome-Wide Association Analyses in 128,266 Individuals Identifies New Morningness and Sleep Duration Loci (PLoS Genet)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4975467/", "pmid": "27494321", "pmcid": "PMC4975467", "terms": {"readable": true, "redistributable": "unknown", "note": "PLoS open access; licence text not checked in the XML", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence not reviewed; treat as not permitted until checked."}}
{"id": "S-R2-6", "kind": "paper", "title": "Allebrandt et al. 2017, Identifying pathways modulating sleep duration: from genomics to transcriptomics (Sci Rep)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5496883/", "pmid": "28676676", "pmcid": "PMC5496883", "terms": {"readable": true, "redistributable": "unknown", "note": "Open access; licence text not checked in the XML", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence not reviewed; treat as not permitted until checked."}}
{"id": "S-R2-7", "kind": "paper", "title": "Loya et al. 2025, A scalable variational inference approach for increased mixed-model association power (Nat Genet)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC11821521/", "doi": "10.1038/s41588-024-02044-7", "pmid": "39789286", "pmcid": "PMC11821521", "terms": {"readable": true, "redistributable": "unknown", "note": "Open access; licence text not checked in the XML", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence not reviewed; treat as not permitted until checked."}, "note": "Methods paper; the text does not mention rs2284746 or FEV1/FVC. Used only through its GWAS Catalog record GCST90468165."}
{"id": "S-R2-8", "kind": "paper", "title": "He et al. 2026, Multi-trait and multi-ancestry genetic analysis of comorbid lung diseases and traits improves genetic discovery and polygenic risk prediction (Nat Genet)", "url": "https://pubmed.ncbi.nlm.nih.gov/41565855/", "doi": "10.1038/s41588-025-02470-1", "pmid": "41565855", "pmcid": "PMC13284852", "terms": {"readable": false, "redistributable": "no", "note": "Abstract and GWAS Catalog / Open Targets records only", "local_research": "unknown", "external_ai_review": "unknown", "external_ai_note": "Not retrieved in full."}}
{"id": "S-R2-9", "kind": "paper", "title": "Engstrom et al. 2024, Pulmonary function and atherosclerosis in the general population: causal associations and clinical implications (Nat Commun)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC10811042/", "pmid": "38165527", "pmcid": "PMC10811042", "terms": {"readable": false, "redistributable": "unknown", "note": "Abstract and Open Targets record only; the SNP-level sign is Open Targets' harmonised value", "local_research": "unknown", "external_ai_review": "unknown", "external_ai_note": "Not read in full."}}
{"id": "S-R2-10", "kind": "paper", "title": "Suzuki et al. 2022, Genetic Variations of Vitamin A-Absorption and Storage-Related Genes, and Their Potential Contribution to Vitamin A Deficiency Risks Among Different Ethnic Groups (Front Nutr)", "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC9096837/", "doi": "10.3389/fnut.2022.861619", "pmid": "35571879", "pmcid": "PMC9096837", "terms": {"readable": true, "redistributable": "unknown", "note": "Frontiers open access; licence text not checked in the XML", "local_research": "yes", "external_ai_review": "unknown", "external_ai_note": "Licence not reviewed; treat as not permitted until checked."}, "note": "A review: it quotes Hendrickson 2012 for the rs12934922 T allele. It is a secondary source."}
{"id": "S-R2-11", "kind": "paper", "title": "Hendrickson et al. 2012, Beta-carotene 15,15'-monooxygenase 1 single nucleotide polymorphisms in relation to plasma carotenoid and retinol concentrations in women of European descent (Am J Clin Nutr)", "url": "https://pubmed.ncbi.nlm.nih.gov/23134893/", "doi": "10.3945/ajcn.112.034934", "pmid": "23134893", "pmcid": "PMC3497927", "terms": {"readable": false, "redistributable": "no", "note": "Abstract read; full text blocked (Europe PMC 500, efetch front matter only)", "local_research": "unknown", "external_ai_review": "unknown", "external_ai_note": "Not retrieved in full."}}
{"id": "S-R2-12", "kind": "paper", "title": "Lietz et al. 2012, Single nucleotide polymorphisms upstream from the beta-carotene 15,15'-monoxygenase gene influence provitamin A conversion efficiency in female volunteers (J Nutr)", "url": "https://pubmed.ncbi.nlm.nih.gov/22113863/", "pmid": "22113863", "pmcid": null, "terms": {"readable": false, "redistributable": "no", "note": "Abstract read through Europe PMC", "local_research": "unknown", "external_ai_review": "unknown", "external_ai_note": "Not retrieved in full."}}
```

### 7.2 retrievals.jsonl

`http_status` is 200 for every row except those with `content_check` `error_status`, which are written as 500 (the 503 cases
are described in section 6.1). `method` is `api` for REST, GraphQL and E-utilities. Content types were not recorded at
fetch time. The SHA-256 values are of the stored files and can be checked with `sha256sum`.

```jsonl
{"id": "R2-R-1", "source": "S-R2-11", "method": "api", "requested_url": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=3497927&rettype=xml&tool=genomicscaddy_research", "http_status": 200, "sha256": "d1bb8afa0bd13673eb13fd7df0d6cc140d92f85048897c49a754463802eb1bb7", "bytes": 9689, "retrieved_at": "2026-12-15", "content_check": "content_missing_required", "stored_at": "research/artifacts/p3b-2026-12-15/efetch_PMC3497927.xml", "note": "Front matter only; publisher does not allow the full text as XML. Stopped."}
{"id": "R2-R-2", "source": "S-ENSEMBL", "method": "api", "requested_url": "https://rest.ensembl.org/variation/human/rs851056?content-type=application/json;phenotypes=1", "http_status": 200, "sha256": "c6279c2a45e242d6321151748ba964fef77775fd20d346ab33f601ec4df853e1", "bytes": 523, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/ensembl38_phenotype_rs851056.json", "note": "GRCh38 server; phenotypes list is empty."}
{"id": "R2-R-3", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC10404332/fullTextXML", "http_status": 200, "sha256": "39679ef22123aaed4cc09edb71992ba528805a36ad36128571ff546c05a3a8c1", "bytes": 66881, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC10404332.xml", "note": "Review that names the Mexican-Mestizo null result."}
{"id": "R2-R-4", "source": "S-R2-7", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC11821521/fullTextXML", "http_status": 200, "sha256": "0f01c910e63e0e5b439c784187182b610330f71832198ac3d71e41dfd42b0f67", "bytes": 288133, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC11821521.xml", "note": "Loya 2025 (Quickdraws) full text; does not mention rs2284746 or FEV1/FVC."}
{"id": "R2-R-5", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC2791518/fullTextXML", "http_status": 500, "sha256": "b429e25e7813a9e2b90dcec11d9cb5287751246128dd6c76a7349774829c5554", "bytes": 190, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC2791518.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-6", "source": "S-R2-11", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC3497927/fullTextXML", "http_status": 500, "sha256": "ec2fc28ecf15497976b7b11e27177dd205e45a7fe2546a161b8b7e2bc578bc5a", "bytes": 150, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC3497927.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-7", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC3653731/fullTextXML", "http_status": 200, "sha256": "7e5f29e575b07a3c3a0510d7d4cdfad7785e7a01c24055865e0e8bd33bbfeff2", "bytes": 138734, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC3653731.xml", "note": "Lists rs12934922 among tested SNPs; no allele-level result for it."}
{"id": "R2-R-8", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC3818361/fullTextXML", "http_status": 500, "sha256": "d09d07776e5c2ebca3b4fa122a1346032ae0348f85dba5e700fe2969815331de", "bytes": 150, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC3818361.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-9", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC3948173/fullTextXML", "http_status": 500, "sha256": "c5d545f269b963a029ad46d19ce535e0202aa9dd22bd8245475395fedc96bddb", "bytes": 150, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC3948173.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-10", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4402192/fullTextXML", "http_status": 500, "sha256": "b429e25e7813a9e2b90dcec11d9cb5287751246128dd6c76a7349774829c5554", "bytes": 190, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC4402192.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-11", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4470170/fullTextXML", "http_status": 500, "sha256": "b429e25e7813a9e2b90dcec11d9cb5287751246128dd6c76a7349774829c5554", "bytes": 190, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC4470170.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-12", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4661124/fullTextXML", "http_status": 500, "sha256": "4761632db51063fab2b5e3bb289bc268b03888d929357dd5e144ede40ccb973c", "bytes": 150, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC4661124.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-13", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4887136/fullTextXML", "http_status": 500, "sha256": "883e4280b0e76d0db0ed3dbfbbdbe40796e49196b74e7f27b5f33b60378148c9", "bytes": 150, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC4887136.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-14", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4950339/fullTextXML", "http_status": 200, "sha256": "d035fad5a9bdf249563d5dd20a0909cc0df5c6ff7054074c55e9dc637e059f4e", "bytes": 119755, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC4950339.xml", "note": "Sleep paralysis twin/molecular study; lists rs11046205 genotypes, no sleep-duration direction."}
{"id": "R2-R-15", "source": "S-R2-5", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC4975467/fullTextXML", "http_status": 200, "sha256": "926586da82dbffff6dd919dfa65f61b122698aaf992983b312f2bf8355494f87", "bytes": 152980, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC4975467.xml", "note": "Jones 2016 full text."}
{"id": "R2-R-16", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5049662/fullTextXML", "http_status": 200, "sha256": "19e2875ac03e5be1257735bc66e3bb019e4fd508f23f2e2d853220389af89511", "bytes": 111266, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC5049662.xml", "note": "Coriell sleep GWAS; rs11046205 absent from its data."}
{"id": "R2-R-17", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5187578/fullTextXML", "http_status": 200, "sha256": "b7b2588721135974afc442458d5f5b570d09289d1493555bf1bba5b56ab5d7f6", "bytes": 181342, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC5187578.xml", "note": "Insomnia genetics review; no allele or direction for rs11046205."}
{"id": "R2-R-18", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5372909/fullTextXML", "http_status": 200, "sha256": "25ec3bacc3f3f5abbc9c6cf68b7eb04433736b43727c65157dc78c9705a2f9ca", "bytes": 206145, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC5372909.xml", "note": "Review table of BCO1 SNPs; no direction for rs12934922."}
{"id": "R2-R-19", "source": "S-R2-6", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5496883/fullTextXML", "http_status": 200, "sha256": "3d68409125043d3bb9246084dbede1fc79d6134d673f07abafea9c32847ea3e9", "bytes": 113993, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC5496883.xml", "note": "Allebrandt follow-up full text."}
{"id": "R2-R-20", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5511083/fullTextXML", "http_status": 500, "sha256": "ba9fe588fafe2395a331819e186834d212009737561d5bb6279713c371b73d99", "bytes": 150, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC5511083.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-21", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5909209/fullTextXML", "http_status": 200, "sha256": "fa7f144d17cf12e3f3ef761f82741ea0a98d5fb026aa77e01a76e71788dc1f37", "bytes": 132216, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC5909209.xml", "note": "Han Chinese lung cancer study; rs12934922 null; quotes the double-mutant 57 percent reduction."}
{"id": "R2-R-22", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC6398392/fullTextXML", "http_status": 500, "sha256": "96e62e7bf35610d04f1d6cf442f85aaf79c895da5ac5169ec0405fcdf011f4d2", "bytes": 150, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC6398392.xml", "note": "Europe PMC fullTextXML not served (HTTP 500 or 503; not in the open-access subset or transient). Not retried through any other route."}
{"id": "R2-R-23", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC6627526/fullTextXML", "http_status": 200, "sha256": "e3066d1bd9328de1918a19ac603e74af5047aa49d48631ccab7725a48c367436", "bytes": 218215, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC6627526.xml", "note": "Colorectal cancer study; rs12934922 null."}
{"id": "R2-R-24", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC7363307/fullTextXML", "http_status": 200, "sha256": "8fb3a8ddcd0c430cb9706a58cc80719cd6580affe1f184b1fc131460daecf638", "bytes": 91226, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC7363307.xml", "note": "Lycopene response study; no stand-alone rs12934922 result."}
{"id": "R2-R-25", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC8465379/fullTextXML", "http_status": 200, "sha256": "e390cea547e886a5a559ad3904c85dd9fd543c61b3021702f6d566c6f6e735ac", "bytes": 394260, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC8465379.xml", "note": "Review; states R267S reduces activity; no stand-alone effect."}
{"id": "R2-R-26", "source": "S-R2-2", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC8575445/fullTextXML", "http_status": 200, "sha256": "ece5622d2d807d2d509299edfbf64a57b835a475571074355b5209e00c6fdd1d", "bytes": 71689, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC8575445.xml", "note": "Li 2021 full text."}
{"id": "R2-R-27", "source": "S-R2-10", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC9096837/fullTextXML", "http_status": 200, "sha256": "176383253c64ff47f7aaf8ef1fed51678d3e86746d459bb19496b2d889b8de4b", "bytes": 167645, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_PMC9096837.xml", "note": "Review that quotes Hendrickson 2012 for rs12934922 T."}
{"id": "R2-R-28", "source": "S-R2-1", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A21441835%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "f5ab72f40c7bb6a1d0233045a82dc3547616f5eb387416740fa98110deec5ded", "bytes": 7262, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_21441835.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-29", "source": "S-R2-12", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A22113863%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "8f2762165985bc1f4bbccc411fdb53d2c3be04498d3a3bdd11988f4038d86795", "bytes": 5537, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_22113863.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-30", "source": "S-R2-11", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A23134893%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "dbcadd2fbc5fcabfde8f5878ce677b376e316df6ad55fc054f485c14943271d2", "bytes": 9188, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_23134893.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-31", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A25201307%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "8b0b5460549739725b11740f489a8c0be8011e721c092dcbce1c6b8f1ebfdc8b", "bytes": 9008, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_25201307.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-32", "source": "S-R2-3", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A33734895%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "c2660f1b50e7b514d00fd0d73cdc906846147b09403b5d3c58573bd939329b7d", "bytes": 13894, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_33734895.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-33", "source": "S-R2-9", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A38165527%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "98583efccb877b062d5ec9cf7443b1551a5642eccf095c37556216b9f3c8e02a", "bytes": 21056, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_38165527.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-34", "source": "S-R2-7", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A39789286%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "34468796159ba0bef0972d8afdddeb8a29cde8d7fa4c091996f778c4c4e51d62", "bytes": 6293, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_39789286.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-35", "source": "S-R2-8", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID%3A41565855%20AND%20SRC%3AMED&resultType=core&format=json", "http_status": 200, "sha256": "a954c5d1d4635e5dcf54271fbac563874a085ae68d8a09a1f6566b0b1dd8508e", "bytes": 19453, "retrieved_at": "2026-12-15", "content_check": "abstract_only", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_core_41565855.json", "note": "Europe PMC core record (abstract)."}
{"id": "R2-R-36", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%22rs11046205%22&resultType=lite&format=json&pageSize=100", "http_status": 200, "sha256": "1e263ffff7616659cabe1860a5bb3f81949c8a4f2c73244c9c6a6edcdc295f93", "bytes": 12225, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_rs11046205.json", "note": "Full-text search for the rsID; 12 hits."}
{"id": "R2-R-37", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%22rs12934922%22&resultType=lite&format=json&pageSize=100", "http_status": 200, "sha256": "0cff193dd7ddee5783a12d577314b95f727592526f6895c8891994162c8e39c3", "bytes": 46748, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_rs12934922.json", "note": "Full-text search for the rsID; 50 hits, first page of 100."}
{"id": "R2-R-38", "source": "S-EUROPEPMC", "method": "api", "requested_url": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%22rs851056%22&resultType=lite&format=json&pageSize=50", "http_status": 200, "sha256": "b05f7511c5dcb0ecec13cc9ec9c32ffe31399f5ffc8f017b1ccb80abfb27217e", "bytes": 9069, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/epmc_rs851056.json", "note": "Full-text search for the rsID; 9 hits."}
{"id": "R2-R-39", "source": "S-OPENTARGETS", "method": "api", "requested_url": "https://api.platform.opentargets.org/api/v4/graphql", "http_status": 200, "sha256": "5d82b17c8a198c66f09c0637cd885509ceef766247e46f2d12dde44aab65b29a", "bytes": 105, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/ot_credsets_12_21839392_G_A.json", "note": "GraphQL: no credible sets for rs11046205."}
{"id": "R2-R-40", "source": "S-OPENTARGETS", "method": "api", "requested_url": "https://api.platform.opentargets.org/api/v4/graphql", "http_status": 500, "sha256": "9445bde2e638533045a43727a871c8b1d1673d44ba80032e001106cdd834f94c", "bytes": 25, "retrieved_at": "2026-12-15", "content_check": "error_status", "stored_at": "research/artifacts/p3b-2026-12-15/ot_credsets_16_81268089_A_T.json", "note": "Variant id not found (null); rs12934922 is not an Open Targets variant under this id."}
{"id": "R2-R-41", "source": "S-OPENTARGETS", "method": "api", "requested_url": "https://api.platform.opentargets.org/api/v4/graphql", "http_status": 200, "sha256": "edd83d0f0edb571aa5417ab34c185b5c3308fccd31f0bd0a2a49e4f9106d0b55", "bytes": 103, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/ot_credsets_17_43759814_G_C.json", "note": "GraphQL: no credible sets for rs851056."}
{"id": "R2-R-42", "source": "S-OPENTARGETS", "method": "api", "requested_url": "https://api.platform.opentargets.org/api/v4/graphql", "http_status": 200, "sha256": "3e01ff3a10367fe5fbd86ef037e7667f416f13b2f94a9b2a7aabe9facff741e3", "bytes": 32259, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/ot_credsets_rs2284746.json", "note": "GraphQL credibleSets(studyTypes gwas) for 1_16980180_C_G: 131 sets; betas are oriented to the alternate allele G."}
{"id": "R2-R-43", "source": "S-OPENTARGETS", "method": "api", "requested_url": "https://api.platform.opentargets.org/api/v4/graphql", "http_status": 200, "sha256": "1ba31f105963e303b883018be22f0fc98e8ef8eefbe1344a9cfac123357c2889", "bytes": 888, "retrieved_at": "2026-12-15", "content_check": "ok_full_text", "stored_at": "research/artifacts/p3b-2026-12-15/ot_variant_rs2284746.json", "note": "GraphQL variant 1_16980180_C_G: ref C, alt G, population frequencies."}
```

### 7.3 claims.jsonl

```jsonl
{"id": "C-R2-1", "source": "S-R2-2", "locator": "Abstract; Results (Table 3, Table 4, Table 7); Discussion", "statement": "rs851056 (SOST, about 1,100 bases upstream of the transcription start; alleles G/C) in 136 Xinjiang postmenopausal women: C allele frequency 0.356 overall; C more frequent in the T2DM groups (47.8 and 51.8 percent against 19.2 percent in the controls); in the T2DM plus osteoporosis group, GG carriers had higher L1-4 BMD than GC/CC; in the non-diabetic osteoporosis group GG carriers had lower HDL, calcium and ALP; the authors call the results contradictory and say Valero 2011 found lower BMD with the G allele, 'significantly different' from theirs. A Mexican-Mestizo study (n 280) found no association with osteoporosis and Li reports a Korean null result and an Australian positive one (second-hand). No study states a forward-strand statement. Population frequencies are G 0.359 / C 0.641 overall (gnomAD), G 0.612 / C 0.388 East Asian, G 0.360 / C 0.640 non-Finnish European; Li's C 0.356 sits next to forward C in East Asians. The GWAS Catalog, Ensembl phenotypes and Open Targets hold no record. The pack's OPG/RANKL pathway and TNFRSF11B label is unsupported by any source read.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R2-R (the epmc_PMC8575445, epmc_core_21441835, epmc_core_33734895, epmc_rs851056, ensembl38_phenotype_rs851056 and ot_credsets_17_43759814_G_C rows)"], "cross_source_retrieval_ids": ["R-NEW-9", "R-NEW-25", "R-NEW-41", "R-NEW-57"], "markers": ["rs851056"], "values": {"gene_at_site": "SOST", "pack_gene": "TNFRSF11B", "strand_statement_in_any_paper": false, "directions_conflict": true}}
{"id": "C-R2-2", "source": "S-NEW-9", "locator": "Methods, Stage 1 and Stage 2 meta-analysis paragraphs; Table 1; Results on height", "statement": "Soler Artigas 2011: all study estimates 'were oriented to the forward strand of the NCBI build 36 reference sequence of the human genome, consistently using the alphabetically higher allele as the coded allele'. For rs2284746 (MFAP2, C/G) the coded allele is therefore forward G (frequency 0.516 and 0.522; FEV1/FVC beta -0.04, P 7.50E-16), and the text says the G allele lowers FEV1/FVC and raises height. Records that disagree on the FEV1/FVC sign: GWAS Catalog GCST90468165 (Loya 2025, UK Biobank, G, frequency 0.5229, increase 0.0314 in the field 20258 Z score); Open Targets betas on the alternate allele G of +0.0258 (Engstrom 2024, FEV1/FVC, P 6.5E-42) and -0.0312 (He 2026, FEV1/FVC, P 2E-75). Concordant with Soler Artigas: Wain 2017 GCST004185 (G, decrease 0.042). The Loya paper text never mentions the SNP. Height records name C for lower height (frequency 0.72 in East Asians in He M 2014, against forward C 0.744 and forward G 0.256), which fixes the Catalog letters as forward letters. The conflict between the lung-function signs was not reconciled.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I); the Soler Artigas passage was read in round 1 from the Europe PMC full text and re-read for this claim", "retrieval_ids": ["R-NEW-67", "R-NEW-60", "R2-R (the ot_credsets_rs2284746, ot_variant_rs2284746, epmc_core_39789286, epmc_core_41565855, epmc_core_38165527 and epmc_PMC11821521 rows)"], "markers": ["rs2284746"], "values": {"forward_coded_allele": "G", "strand_statement": "forward strand of NCBI build 36", "sign_conflict": true, "gene": "MFAP2"}}
{"id": "C-R2-3", "source": "S-R2-5", "locator": "Results, sleep duration paragraph after Table 2", "statement": "Jones 2016, 127,573 White British UK Biobank participants: 'We did not replicate the association of a previously reported variant in ABCC9 with sleep duration (rs11046205, 0.1mins, 95% CI [-0.6, 0.7], P = 0.83)'. Gottlieb 2015 (47,180 people, Discussion): rs11046205 'previously reported ... approximately 10 minutes longer sleep per night per copy of the minor allele' and 'only 0.9 minutes longer sleep per night per copy of the minor allele (p=0.11)'. Neither names a letter; A is the minor allele on the forward strand in every population (gnomAD overall 0.188). The original Allebrandt 2013 result (abstract, round 1) gives P 3.99E-08 in seven European populations (N 4,251) with no allele or direction. The GWAS Catalog and Open Targets hold no record. The row's replicated tier is contradicted by the two largest later studies.", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R2-R (the epmc_PMC4975467 and epmc_PMC5496883 rows)"], "cross_source_retrieval_ids": ["R-NEW-65", "R-NEW-91", "R-NEW-3", "R-NEW-51"], "markers": ["rs11046205"], "values": {"jones_2016_minutes": 0.1, "jones_2016_p": 0.83, "gottlieb_2015_minutes": 0.9, "gottlieb_2015_p": 0.11, "minor_forward_allele": "A", "replicated": false}}
{"id": "C-R2-4", "source": "S-R2-10", "locator": "Discussion paragraph on BCO1 polymorphisms (reference 42 is Hendrickson 2012)", "statement": "A review states that, in Hendrickson 2012's model, the rs12934922 T allele and the rs4889286 T allele predict higher plasma beta-carotene, and repeats Leung 2009's finding that 379V and 267S plus 379V reduce the ability to convert beta-carotene. This is a secondary statement of a paper whose full text could not be retrieved (Europe PMC 500; efetch front matter only), about plasma concentration rather than conversion, inside a multi-SNP score. No open source read gives a stand-alone 267S effect. Strand is settled by protein consequence (round 1: forward T is Ser267).", "verification": "local", "verified_on": "2026-12-15", "verifier": "claude: read retrieved artifact (python3 -I)", "retrieval_ids": ["R2-R (the epmc_PMC9096837, efetch_PMC3497927, epmc_core_23134893 and epmc_rs12934922 rows)"], "cross_source_retrieval_ids": ["R-NEW-63", "R-NEW-90", "R-NEW-49"], "markers": ["rs12934922", "rs4889286", "rs7501331"], "values": {"quoted_allele": "T", "quoted_outcome": "higher plasma beta-carotene", "primary_read": false, "standalone_direction_for_267S_found": false}}
```

### 7.4 history.jsonl

```jsonl
{"id": "H-R2-1", "claim": "C-R2-1", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; P3 round 2 (docs/superpowers/specs/2026-12-15-p3-round2-evidence.md)."}
{"id": "H-R2-2", "claim": "C-R2-2", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; P3 round 2 (docs/superpowers/specs/2026-12-15-p3-round2-evidence.md)."}
{"id": "H-R2-3", "claim": "C-R2-3", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; P3 round 2 (docs/superpowers/specs/2026-12-15-p3-round2-evidence.md)."}
{"id": "H-R2-4", "claim": "C-R2-4", "date": "2026-12-15", "event": "recorded", "actor": "claude: read retrieved artifact (python3 -I)", "verification_after": "local", "note": "New entry; P3 round 2 (docs/superpowers/specs/2026-12-15-p3-round2-evidence.md)."}
```

The `retrieval_ids` entries above that begin `R2-R (the ... rows)` are shorthand: replace them with the real IDs of the
named files from section 7.2 when the rows are renumbered.

## 8. Proposals not applied

1. **rs851056 (bone).** Keep unscored. Relabel `gene` as SOST; rewrite `variant_name` and `impact` ("SOST 5' region
   candidate-gene BMD marker; published directions conflict"); move the tier to a `C_` candidate band; replace the
   generic GWAS Catalog source with Valero 2011 and Li 2021. Tier, copy and label changes need approval.
2. **rs2284746 (respiratory).** Relabel `gene` as MFAP2 and `variant_name` accordingly (the label is a verified
   fact: Ensembl, dbSNP, Soler Artigas and the Catalog all say MFAP2). Separately, the curator may choose to score the
   allele only: `effect_allele` G, set [C,G], `effect_allele_strand_basis` `primary_source`, evidence quoting the Soler
   Artigas Methods sentence, direction left unresolved (section 3). Do not state a direction until the UK Biobank and
   SCAPIS records are explained.
3. **rs11046205 (sleep).** Demote from `B_replicated_common_marker`: two later studies with 47,180 and 127,573
   participants did not replicate it. If a curator wants the allele recorded, A with set [G,A] and Gottlieb 2015 as
   the only primary text; the copy should say the result did not replicate.
4. **rs12934922 (nutrients).** On approval: `effect_allele_strand_basis: "protein_consequence"` (forward T is
   Ser267), `effect_direction` from `risk` to `context_dependent`, and copy that states what is shown (combined 267S
   plus 379V lowers conversion; T predicts higher plasma beta-carotene in Hendrickson 2012). Remove it from
   `QUARANTINED_PALINDROMIC` in the same change.
5. **rs429358_APOE_KIDNEY_CONTEXT.** Not a cross-reference (rs429358 is not scored in the kidney pack). Either add a
   real rs429358 row through the full curation path, or keep it a research context row with a limitation sentence
   that does not claim a scored base row.
6. **Resource gap noted by the audit.** `audit_eligibility_axes` lists 62 registry-named rsIDs that are in no pack
   (for example rs1042028, which round 1 proposal 9 covers). Not touched.

### 8.1 Proposed `AGENTS.md` text (not applied; this pass does not edit it)

Add under the allele-fix bullet that starts "When editing a curated allele":

> - A candidate-gene association needs more than one study before it can carry a direction: rs851056 (SOST) and
>   rs11046205 (ABCC9) were each published as a hit, then conflicted or failed to replicate (CHARGE 2015, UK Biobank
>   2016). Search the open literature for non-replication before keeping a `B_replicated` tier. When a GWAS Catalog
>   record and a second large cohort disagree on the sign of a palindromic locus (rs2284746), do not score it until
>   a paper explains the difference; allele identity from an explicit forward-strand Methods statement and the
>   direction are separate questions.
> - A paper that codes "the alphabetically higher allele" on the forward strand names the letter without needing a
>   frequency (C/G gives G); Open Targets betas appear to be oriented to the alternate allele (the He 2026 FVC beta matches the Catalog's
>   value for G), not to the study's reported allele; check a record against the Catalog before using its sign.

### 8.2 Proposed `TASKS.md` text (not applied)

> - P3 round 2 (2026-12-15), evidence in `docs/superpowers/specs/2026-12-15-p3-round2-evidence.md`. Remaining
>   curator decisions: rs851056 re-scope (SOST) and tier; rs2284746 allele-only scoring option and the MFAP2 label;
>   rs11046205 tier demotion; rs12934922 strand basis, direction and copy; rs429358 kidney context row. Register the
>   round 2 evidence rows after the round 1 rows are entered.
