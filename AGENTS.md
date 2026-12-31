# Genomics Caddy project instructions

## Boundary and purpose

This repository contains the local Tauri/Rust + Svelte DNA analysis tool. Stay
inside this repository unless a task identifies a concrete external dependency.
Human and agent operator docs: root `README.md` (screenshots, download, getting started),
`docs/`, and `ARCHITECTURE.md` (file map). Durable shared backlog lives in `TASKS.md`; local
session notes live in `MEMORY.md` and must stay untracked.

Product goal (user, 2026-12-17): take raw DNA data from any source, not only AncestryDNA and
23andMe (the importer reads array layouts and sequencing VCFs), and turn it into viable,
honestly labelled findings that serve both biohacker exploration and disease awareness and
lifestyle support. Evidence tiers carry that split: A and B are replicated findings, C is a
visible low-confidence hypothesis, D is research mode. Move a row to the band its records
support instead of deleting it, and never present weak evidence in a stronger band.

Raw DNA fixtures and local app data are private; do not print genotype values,
copy them into logs, or commit secrets.

Local storage is plaintext by decision (2026-12-14). Genomic data, medical context,
labs, medications and other profile data stay in readable, interoperable local
formats; device and filesystem protection belong to the user's operating
environment. Do not add application-level database encryption, encryption
dependencies or migrations, mandatory passwords or key management, and do not
treat a privacy requirement as authorization to redesign local storage. Keep
profile isolation and data integrity. The security boundary is data leaving the
device: transmission to external AI providers needs explicit user authorization,
network calls use secure transport, and clinician exports happen only on the
user's action.

The Server_Manager WinServer guest now provides a separate native Windows
compilation lane. This proves source/dependency/build compatibility only; it
does not establish native UI launch, accessibility, installer signing, or
release acceptance. Do not generalize the existing Linux evidence to those
surfaces.

Generated release staging under repository-root `builds/` and `App/` is local
output and must remain untracked. Ignore app databases and SQLite sidecars in
any `App/Data/` tree. The curated runtime mirror at
`src-tauri/App/Data/marker-packs/` is source-managed and must remain tracked.

Remote Linux and Windows builds use the sibling `Remote_Build` toolkit's
`remote_build.cache` policy. This project declares only its exact
`src-tauri/target` and protected checkout; do not replace that with a global
Cargo, `/dev/shm`, or checkout-wide purge. The macOS guest retains its
platform-specific artifact-preserving cleanup.

Run compile, clippy, and svelte-check lanes on the builder with
`python scripts/build.py --target linux windows --skip-frontend` (add
`--skip-upgrade` after a toolchain refresh). `--skip-frontend` avoids a local
frontend build; Linux and Windows build their frontend on the builder. Add
`--test` to also run, on the builder, the Rust unit tests, vitest, type checks,
pack validation, the content/marker/resource audits, and the Python script tests
(`scripts/remote_build/checks.py` and `rusttests.py`).
Local disk and CPU are scarce: do not run builds or those tests locally. Only work
that needs a real profile stays local (the MCP real-data audit, profile exports and
reports, the DNA fixture audit). The Linux and Windows build scripts use a
dedicated `SCCACHE_SERVER_PORT`; the shared default sccache server broke builds
when another project's job had started it. Never upload private data: `scripts/remote_build/sync.py`
builds its archive from git's file list (tracked plus untracked-not-ignored,
plus the ignored `build/` frontend that Tauri embeds), applies a
case-insensitive private-path guard, re-checks the finished archive, and never
edits the working tree. It must not ship raw DNA, `.env`, `MEMORY*`, databases,
logs, or `App/` runtime data; only the tracked curated mirror
`src-tauri/App/Data/marker-packs/*.json` and synthetic `src-tauri/testdata/`
fixtures are allowed there. The builder workspace is mirrored on every sync
(everything except `node_modules` and `src-tauri/target` is replaced and the
path must end in `dna_tools`), so stale or leaked files cannot persist. Do not
run anything that needs real profiles (the MCP real-data audit, profile exports)
on the builder; keep those local and pin them to an authorized sample. Run
`pnpm run test:remote-build` after changing `scripts/remote_build/`. The
toolkit has no `cargo test` or vitest lane, so those stay local. Retired:
`scripts/sync_dna_to_server.py`.

## Build-cache lifecycle

Reuse the exact remote project target and dedicated sccache across ordinary
changes; do not purge after each build. A cold rebuild is for dependency or
toolchain changes, a confirmed cache fault, the configured target age/high-water
policy, or release acceptance. Any cleanup must use Remote_Build's guarded
remote_build.cache policy for this project's exact target after required
artifacts are verified. Never replace it with a global Cargo, shared /dev/shm,
checkout-wide, or local-cache purge. Preserve builds/, App/, app databases,
SQLite sidecars, and curated marker-pack source data.

## Resource workflow

- A successfully parsed GRCh37-to-GRCh38 liftover chain is a hard prerequisite
  before reading/importing a user's DNA or running any sample-based report,
  query, discovery, or research job. Validate the chain contents; file presence
  alone is not sufficient. Enforce the gate in the native command layer as well
  as the UI. Startup may load profile metadata but must not generate a DNA
  report before the validated chain is available.
- Start-up opens a profile only by the rule in `src/lib/utils/startupProfileChoice.ts` (pure, tested): no profile shows the
  welcome flow, exactly one opens directly, two or more open the remembered one when it still exists and otherwise show the
  `ProfileChooser` ("Whose results do you want to open?", remember box, Open) BEFORE any report is built; never open
  `samples[0]` or "the newest" by position. `runPageBootstrap` only loads metadata and returns a decision: it must never
  await a report (the window appears right after the checklist, db, stats, profile, and the Report tab shows its own progress
  after the person chooses), and a report is built only for a profile the person chose or that is the only one. The remembered
  choice is the profile id alone in localStorage `gc.startup.profileId` (never a name or genotype), forgotten when that
  profile is missing at start or deleted (`forgetRememberedProfileIf` in the delete callback), and editable in Settings, General,
  "Open at start" (`StartupProfileSetting.svelte`). `maybeOfferUnknownSexSelection` still runs only after a report exists
  (inside `selectSample`). `ProfileChooser.styles.test.ts` and `pageBootstrap.test.ts` pin this.
- Reference catalog downloads may run before liftover or DNA import. The local
  genotype-derived variant index must be skipped until liftover validates, and
  the UI must clearly offer the missing catalog downloads.
- Reference-data progress (download, update, index, delete) must stay visible outside
  Settings, on two surfaces only: the left bar's "Reference data" card (the detailed
  place) and the report-page `CatalogStatusStrip`, a slim one-line bar (about 36 px: text,
  one small progress track, the existing buttons) that is not rendered when everything is
  ready and never repeats the card's "N of 9 databases ready" line. Both derive their state from
  `src/lib/components/sidebar/referenceDatabases.ts` and `referenceActivity.ts`. The old
  sticky `ReferenceActivityBar` at the bottom of the sidebar was removed because it let the
  scrolling list show through; never pin a second progress surface over the sidebar, and do not
  add a download path that shows progress only in a dialog. A press on a download button while a
  sync runs must say so, never return silently. The left bar has two groups, each one surface with
  flat rows inside: "Your DNA" (profile list, select, delete, add) and ONE "Reference data" card
  (`ReferenceDatabasesPanel.svelte`). The card's collapsed view is a plain status line ("All set",
  "4 of 9 databases ready", "Downloading…"; wording in the pure, tested `referenceDataCard.ts`), one calm
  sentence that says the progress in words (no segmented bar: seven segments against "of 9" confused), a
  single primary action ("Download missing", or "Update" when only updates are waiting) and "See all databases". The per-database
  rows (sizes, source, version, live progress, delete) live once, on the Databases page (`databases/DatabasesPage.svelte`); the
  app/marker-pack/database/genome-map checks from `DataStatusCard.svelte` fold under "Update checks", closed by default but always
  mounted so a failed check still shows its dot. `Sidebar.svelte` owns every download and publishes one `DatabasesView`; the page, the
  setup guide (`common/EmptyState.svelte`) and the card word their one next step from it (`databases/databasesGuide.ts`), so never count
  databases or start a download anywhere else. Do not add a second "Check for updates" control.
  Sidebar type comes from `design-tokens.css` (nothing a person reads under 14px; group labels are sentence case, semibold); `sidebarSurfaces.styles.test.ts` pins the surfaces, the accordion and the type rules.
- The plain description of each reference database (what it is, what it adds to the report, what is
  lost without it, who publishes it) and the one-sentence state explanations live only in
  `src/lib/components/sidebar/referenceDatabaseInfo.ts`. The Details rows show them behind a per-row
  "About" disclosure (closed by default; the first line stays name plus state chip) together with quiet
  facts from the offline status (records, size, last updated, version, source address), and Settings >
  Data & updates > Storage reads the same one-line description. Add an entry there when a database or
  downloadable asset is added (`referenceDatabaseInfo.test.ts` checks every id, a grade-8 reading level,
  no jargon and no result, cure or dose claims). Do not invent a "used for N findings" figure; the report
  has no per-database count.
- `src/lib/marker-packs/` is the curated source of marker packs and support
  resources. Never remove a marker pack for cleanup or synchronization work.
- Keep every curated pack synchronized with its mirror under
  `src-tauri/App/Data/marker-packs/`. Keep `discovery_catalog.json` mirrored as
  well because the research UI uses it directly.
- A new curated rsID (including a `research_gap` row) needs a `discovery_catalog.json`
  row, a `layperson_translations.json` entry, and the `pack_counts`/`discovery_records`
  figures in `runtime_validation_summary.json`; `audit:resources` fails otherwise.
- Hair guidance (`hair_health_guidance.json` `topic_contexts`) reaches the AI context only when
  `supportResourceContext.ts` matches a topic's `activation_terms` in the user's profile text
  **and** the text first routes to the `hair_health` category in `research_taxonomy.json`
  (substring keywords). A topic term the taxonomy cannot route is dead; add the keyword
  and keep `hairDeltaPacks.test.ts` passing. Topic `sources` must be `source_registry.json` ids.
- Protein-consequence orientation for a coding SNP (an amino-acid letter pair) is checked on both
  strands against NCBI ClinVar/RefSeq, never by assuming the transcript letter is the forward
  letter; reverse-strand genes (SLC45A2) flip. Cite the verified change in `orientation_source`.
- Ploidy: a repeated letter ("GG") on X outside the pseudoautosomal regions, Y or MT is not proof of two
  copies (vendors duplicate haploid calls). `report.rs` counts one copy there and keeps it out of dosage
  tallies; do not remove that cap until the ploidy-aware task in `TASKS.md` replaces it, and never infer
  sex from one genotype. A one-letter haploid call (`G-`) on those regions is one exact copy (also kept
  out of dosage tallies); the same shape on an autosome or inside PAR stays a missing call. A repeated
  letter on X follows the file-wide chromosome-pattern label in `samples.genetic_sex` (two-X pattern = two
  copies, one-X pattern = one copy, anything else = one copy fail-closed); never use one genotype, and Y/MT
  never take the two-copy exemption.
- When a curation handoff from another model cites a paper, resolve the PMID/title/year and check each
  quoted number against the **full text and supplementary tables**, not only the abstract: a figure
  missing from an abstract is not thereby unsupported (the 2026-12 hair delta's Hagenaars counts, 52,874
  men and 287 loci, are in the PLOS Genetics full text and were wrongly dropped on an abstract-only
  check). Mark a figure unverified only when neither the full text nor its supplements state it.
- ClinVar condition matches must pass the population-frequency guard
  (`src-tauri/src/frequency_guard.rs`, resource
  `src/lib/marker-packs/clinvar_frequency_guard.json`, built by
  `scripts/build_clinvar_frequency_guard.py` from ClinVar's own VCF). The guard
  rejects rows whose reference equals the alternate, counts the REF base when
  ClinVar says the reference is the variant (Factor V Leiden) or the "alternate"
  is the common allele, and refuses to call two copies of a variant rarer than
  0.5% relevant (consumer arrays make ultra-rare homozygous calls that are almost
  always assay artifacts), and caps any variant at or above 10% frequency as
  `too_common_for_disease` (a paralog artifact such as PRSS1 at 47% matched almost
  everyone). With no frequency, one copy stays a labelled carrier
  and two copies are capped at `unclear`; never present either as "may be
  relevant" on frequency-unchecked homozygous data. Rebuild the resource when
  ClinVar is refreshed; absence of an rsID means "not checked", never "common".
- The report's gene screen (`src-tauri/src/gene_screen.rs`, UI
  `GeneScreenPanel.svelte`, wording in `src/lib/utils/geneScreen.ts`) screens
  every gene named by a `gene_panel` marker plus every gene ClinGen rates
  Definitive or Strong (one pass over ClinVar; never query ClinVar per gene,
  each query scans the whole table). Pack-named genes are always shown; add one
  by listing it in that panel's `gene` field (mirrored pack copies and
  `packs:shipped-hashes` updated). Never describe an unreadable or uncovered gene as a negative result:
  most pathogenic variants in these genes are rare, de novo or structural and are
  not on consumer chips. Emit counts and condition names only, never alleles.
- Sequencing VCF profiles (`src-tauri/src/vcf.rs`) store carried SNVs and indels
  in `sequence_variants` in the file's own assembly and are matched to ClinVar by
  exact (chromosome, position, ref, alt) in `src-tauri/src/report/sequencing.rs`
  (one pass over a ClinVar locus map; never one query per variant). Profiles are
  recognised by import provenance format `VCF`. Matched records use plausibility
  `sequenced_call`; SNVs with an rsID still go through the frequency guard. Never
  treat a variants-only VCF as proof of reference at unlisted sites, and keep the
  "coverage depends on the assay; no copy-number or repeat-expansion detection"
  wording. The ClinVar importer keeps pathogenic-class variants without an rsID
  (empty `rsid`); array code only joins by rsID and is unaffected. To scale-test a real
  file, use the ignored `bench_real_vcf_import` test in `db.rs` (set `GENOMICS_VCF_BENCH`
  to a public VCF and run it on the builder; never upload a private genome). Last run, on the
  public GIAB HG001 GRCh38 benchmark VCF (3.9M variants): 7.7 s parse, 6.2 s import, about
  850 MB peak. For detection accuracy use the ignored `spike_in_against_a_real_clinvar_index`
  test in `report/sequencing.rs` with `scripts/vcf_spike_test.py` (`prepare`, run the test on the
  builder, then `score`): it plants known ClinVar pathogenic variants (some without an rsID,
  some in non-minimal form), decoys and benign controls into a public genome and runs the
  production importers, scan and gene screen. Last result: 59/59 found, 0 false positives,
  scan 5 s. Public data only.
- Saved report (`report_cache.rs`): `generate_report` keeps the last report of each profile in
  `<data dir>/samples/<id>/report_cache.json` so opening it again is instant ("Opened your saved report"). It is
  derived from private genotype data: it stays in the data directory beside the profile database, never in the
  repository, never exported, removed by `delete_sample` (`report_cache::delete`, before the DB delete) and by
  erase-all (it sits under `samples/`, covered by a `library.rs` test). A stale report must never be served: the
  key is a SHA-256 over every input the report reads (profile genotype/sequencing/structural/import content hash,
  registry sex label, template hash, pack bundle, app version and executable identity, size+mtime of each
  reference sidecar and its non-empty `-wal`, the registry rows written by imports/downloads, legacy fallback table
  counts, the liftover chain, gnomAD release and its cached frequency table). When the report starts reading a new
  input (a table, a sidecar, a setting), add it to `ReportKeyInputs` in the same change and extend the "any single
  input changes the key" test. Do not key on `-shm` or on registry probe columns (`checked_*`, `update_available`),
  which change on every read or update check. Any read error, bad checksum, other format, oversized entry
  (256 MiB) or key difference is a miss: rebuild and overwrite, never fail the report. The Refresh path passes
  `forceRefresh` and always rebuilds. The liftover gate still runs before the cache lookup.
- Report queries must be index-backed, and a report is never allowed to scan a large reference table. No
  `LOWER(col) IN (...)`, `LIKE`-only filter, `COUNT(*)` or other function-wrapped predicate on a ClinVar, GWAS,
  dbSNP or submission table: SQLite cannot use an index for it, so it reads millions of wide rows (the report took
  126 s in the gene screen, 81 s in the ClinVar join and 50 s in the marker lookup before this was fixed). Compare the
  stored column directly (`rsid IN (...)`, guarded by `stored_rsids_are_lower_case` when the stored case is not
  guaranteed), keep `+c.assembly = ?` where an index on a different column should drive the plan, join from the small
  side (the profile) and read wide tables only for rows that already passed every test that does not need them
  (ClinVar submissions are read per carried variant, `submission_candidates`). Extra indexes the report relies on live
  in `src-tauri/src/offline/report_indexes.rs` (`idx_clinvar_reference_screen` partial covering,
  `idx_clinvar_reference_join` covering): the importer builds them, `optimize_clinvar_file` adds them once to an older
  file in the background at start-up (never in `db.rs` on connect: a build takes a minute), and every query that uses
  one must also be correct, only slower, without it. A new report query needs an `EXPLAIN QUERY PLAN` test and, when it
  replaces another, an equivalence test against the old query kept as the oracle (`report/perf_equivalence.rs`,
  `gene_screen.rs` tests). The saved-report check reuses the profile hash only when the profile's files are
  unchanged and older than the hash by the racy margin (`profile_data_fingerprint_cached`); never shorten that to a
  file time alone.
- Report timing: `generate_report` and `report.rs` write `[REPORT_TIMING] sample=<id> phase=<name> ms=<n>` lines to
  the app log (`report_timing.rs`; phase names are `[a-z0-9_]+`, never genotype values or names). Add a phase
  line around any new slow step. `COUNT(*)` on reference or per-sample tables is banned in the report and connect
  paths (they scan tens of millions of rows); test presence with `EXISTS(... LIMIT 1)`. The gnomAD release check
  in `generate_report` is bounded (8 s) and falls back to the stored release.
- Sequencing frequency check: after the ClinVar scan the report can only use gnomAD data that is already
  cached. `generate_report` (`lib.rs`, `prefetch_sequencing_frequencies`) first calls
  `research::gnomad::prefetch_variant_frequencies` for the ClinVar-matched, GRCh38 hits (cap 250,
  `sequencing_hit_loci`), which fills `reference.gnomad_variant_cache`; the synchronous scan then reads it with
  `cached_frequency_for_variant` and never touches the network. A variant at 10% or more is screened out
  (`too_common_for_disease`); a cached rare frequency upgrades an rsID SNV to `plausible`; an uncached one stays
  `single_copy_frequency_unchecked`/`sequenced_call` with a "X of Y checked" warning. Only chromosome, position and
  alleles of ClinVar-matched variants are sent, and nothing when gnomAD is off in Settings; keep this stated in the
  README. GRCh37 files are not looked up (gnomAD 4 is GRCh38).
- Gene screen coverage: for a sequencing profile a gene whose known-variant span (at least 1,000 bases) holds no call
  anywhere in the file is `coverage_unclear` ("No calls here"), never `sequenced`. A carried variant always wins; an
  array profile never gets this status. Variant-calling order in `vcf.rs`: reference-only genotypes are counted before
  the depth/quality filter, because a gVCF is mostly reference blocks.
- Structural variants: `vcf.rs` keeps symbolic `<DEL>`, `<DUP>` and `<CNV>` (with `CN`, autosomes) records of 50 bases or
  more in `structural_variants` (N is accepted as the padding base for these only). The ClinVar importer writes
  pathogenic-class deletions and duplications into a separate `clinvar_structural` table (the `clinvar_reference` table is
  unchanged) and the scan matches same direction with at least 70% reciprocal overlap, labelled "Structural match" and
  asking for breakpoint confirmation. An index built before this has no such table: the report says "Refresh ClinVar".
  Inversions, translocations, mobile elements and CRAM are not supported.
- "What changed": `finding_changes.rs` keeps one row per ClinVar variation in `finding_snapshot` (sample database; ids,
  genes, conditions, classifications only, cleared on profile replacement). When the installed ClinVar file's identity
  (size and modification time) differs from the one stored, `track_changes` diffs the new findings against the snapshot
  (new, reclassified, no longer listed), stores the result until the next refresh, and puts it in
  `genomewide_clinvar.changes`. It records nothing when the assembly is unverified or the findings list was capped.
  The counselor handoff (`clinicianSummary.ts`, `counselor`) is deterministic: lab-confirmation wording per call type,
  changes, and questions. Never reword it into a diagnosis.
- CI's clippy gate is `-W clippy::pedantic -D warnings` (`pnpm run cargo:clippy`). The builder's strict lint
  (`scripts/remote_build/lint.py`, `build.py --lint-only`) now runs the same flags on every target, so a green
  builder lint means a green CI clippy step. Keep the two in step if either changes.
- Windows test lane: run the standard Rust tests in debug mode. A `--release` test build fails
  `portable_update::tests::debug_builds_use_the_installer_channel` by design.
- macOS keeps the library in `~/Library/Application Support/Genomics Caddy/Data`, never inside or beside
  the `.app` (`library.rs`): a downloaded app runs from a read-only App Translocation copy, and updates
  replace the bundle. The DMG holds only the app and an `/Applications` link. Only profiles make a
  library occupied (empty folders and downloads do not). "Move" needs an empty folder and copies through a
  staging folder; "Use" needs a library or an empty folder. Never reset the pointer before an adoption
  succeeds. Erase outside the default folders removes only `library_items`, so add new data there.
- Anything that writes into the library holds `busy::JobGuard` while it runs; Move, Use, Erase and
  adoption take `busy::LibraryChange`, which is refused while a guard is held.
- macOS signing: `scripts/prepare_apple_signing.sh` signs with the Glass Providence LLC Developer ID when
  all five `APPLE_*` secrets exist, builds unsigned when none do, and fails on a partial set. The macOS
  bundle ID lives in `tauri.macos.conf.json`; Linux and Windows keep `com.dna.explorer` (launchers,
  uninstall cleanup and webview storage depend on it). Change the macOS ID only with a
  `webview_storage.rs` migration: medications and the diary live in webview storage. Never commit a
  certificate or key.
- Windows uninstall (`windows/hooks.nsh`): delete a library only when "Delete app data" is ticked and not
  updating; read `uninstall-library.txt` as UTF-16LE; erase a chosen folder through `--erase-library`,
  never `RMDir /r`. A newer installer can run the previous version's uninstaller.
- A new database or folder at the top of the data folder must be added to `LIBRARY_DATABASES`,
  `LIBRARY_FILES` or `LIBRARY_DIRS` in `library.rs`, or "Move library" leaves it behind.
- macOS genome data must not sit where iCloud can sync it: libraries beside the app are moved into
  Application Support (except on `/Volumes`), and Desktop, Documents and iCloud Drive are refused. "Use this folder"
  on an older library there schedules a move into Application Support at the next start.
- Replacing or deleting a profile parks the old folder beside `samples/sample_N`; recovery
  (`db.rs`, at startup, before imports and deletes) keeps the new data only when it has its
  `import_provenance` row. Delete and erase-all must remove parked folders too.
- Never put `c.assembly = ?` beside a `variation_id` lookup in ClinVar SQL without `+c.assembly`:
  SQLite then walks the (assembly, chromosome, start) index and each lookup costs seconds (the
  sequencing scan took 215 s for 75 hits before this was fixed).
- Array header detection (`parser.rs`) covers AncestryDNA (`allele1`/`allele2`), 23andMe and
  Living DNA (`genotype`) and MyHeritage/FamilyTreeDNA (`result`, labelled
  "MyHeritage / FamilyTreeDNA"). Add a new vendor by extending the header check and a test,
  not the import or report code.
- The importer confirms the column separator from the data rows, not only the header
  (`infer_delimiter`: tab, comma, or runs of spaces), drops a UTF-8 byte order mark, reads comment
  text that is not valid UTF-8 without failing, ignores non-`#` text before the header (reported as
  a warning), tolerates stray trailing empty columns, and skips `__MACOSX/._*` stubs in zips.
  A heading-only line between row blocks (Ancestry's "Pre-verification SNPs") is not a malformed row: any
  malformed row, duplicate or warning sends the import to the "Review DNA import" confirmation screen
  (`pageSampleHandlers.ts` `requiresReview`), which looks like a stall at "Validate DNA export".
  A malformed-row warning states the column count found, never a genotype; a failed import says how
  the file was read. Test with synthetic text only.
- New GWAS trait markers need at least two concordant independent studies
  (direction computed from the GWAS Catalog V2 OR/beta, not from the reported
  "risk allele", which can be the lower-odds allele), a non-palindromic site,
  presence on common consumer arrays, and the verified direction recorded in
  `orientation_source`. Psychiatric and behavioural loci use
  `effect_direction: "context_dependent"` with `research_context` semantics and
  state that one variant cannot predict an individual; continuous biomarkers
  (hormones, bone density, heart rate) use `trait`. Single-study or
  MTAG/cross-disorder hits, candidate-gene claims (5-HTTLPR, COMT mood) and
  small-sample findings stay out or research-only. Add plain-English entries to
  `layperson_translations.json` for every new standard rsID.
- Curated SNP markers carry `expected_plus_alleles` (forward strand, GRCh38,
  alleles at least 0.1% common) with `orientation_source` provenance, produced
  by `scripts/backfill_allele_sets.py` from NCBI dbSNP. The engine decides the
  effect allele's orientation from that set (`forward_strand_effect_allele`): an
  effect allele already in the set is forward; one whose complement is in the
  set was written on the opposite strand and its complement is counted. The
  MANE gene-strand fallback needs strand data this install lacks and applies only
  when no set exists. Palindromic (A/T, C/G) sites cannot be resolved this way.
  New SNP markers must have a set or they will be reported as not evaluated. Never
  give a marker a set when its forward-strand effect allele is 90% or more common
  (it is the reference base entered by mistake and would turn a normal genotype
  into a false result). Named rare variants with a wrong curated letter are fixed through `CURATED_FORWARD_EFFECT_ALLELES` in that script (verified against dbSNP), not by hand; GWAS loci take the study's risk allele. Run `scripts/backfill_allele_sets.py audit` after editing
  effect alleles or sets, and keep `validate:packs` passing (it checks every set).
  A nonmatchable `research_gap` with `effect_direction: "no_claim"` has no aligned
  effect allele by design, but must carry `"effect_allele": ""` explicitly:
  the strict Rust pack reader requires the field, and the empty value stays
  unscored. The pack validator rejects an omitted field and any nonempty allele
  on this gap row.
- An effect allele must be checked against a primary source, not just an allele
  set: allele sets catch strand and base mismatches but cannot catch a curated
  allele that is simply the wrong one (five inversions were found this way). For a
  new or edited GWAS marker, confirm the risk allele and its strand against the
  GWAS Catalog (V2 API, `associations?rs_id=`), the paper, or CPIC, and record the
  source in `orientation_source`. The same rsID in several packs must count the
  same forward allele wherever it makes a risk or protective claim
  (`markerPackAlleles.test.ts` enforces this, and freezes the known context-only
  framing differences). Palindromic (A/T, C/G) sites cannot be strand-checked from
  alleles, so they fail closed: the engine scores one only when the pack carries
  `effect_allele_strand_basis` (`protein_consequence`, `gene_strand_nomenclature`
  for a forward-strand gene, `reported_allele_frequency`, or `primary_source`) plus
  `effect_allele_strand_evidence`; otherwise the raw genotype shows and nothing is
  scored. New unsourced palindromic markers fail `markerPackAlleles.test.ts`.
  Never write an amino-acid letter (A=Ala, T=Thr, G=Gly, C=Cys) as `effect_allele`:
  the engine reads it as a base (DIO2 and AGT were inverted this way).
- When refreshing a bundled reference snapshot, record its exact provider release filename/date in the resource and source registry, verify the provider-published checksum before generation, and preserve the source coverage limits (for example, ClinVar VCF is summary-only and excludes imprecisely located variants). Check live metadata before using GWAS Catalog data; this project uses API V2, not retired V1. Prefer canonical current source domains when an older citation redirects, and verify the redirect target.
- Run `pnpm run audit:pack-sources -- --live --links` when verifying pack
  citations. It resolves PubMed IDs/titles and checks unique non-PubMed URL
  reachability, retrying non-successful HEAD responses with a one-byte ranged
  GET before labeling a link dead; neither check alone proves that a paper supports the exact
  rsID, allele, measured outcome, or direction, so manually inspect sources for
  every new or materially edited claim. The resource-quality audit may exempt
  a source-less `research_gap`, `prs_panel`, or `no_claim_guardrail` only when
  its copy explicitly says it is not evaluated/scored and gives no personal
  result; those rows remain listed as unverified no-claim placeholders.
  Every `risk`, `protective`, or `trait` marker assertion must also carry at
  least one specific variant/claim URL; a broad ClinVar, GWAS Catalog, or
  ClinGen portal may be a navigation aid on a non-scored context/panel row, but
  it cannot be the sole source for a directional claim.
  A marker-level PubMed citation must link to one specific PMID path such as
  `/12345678/`,
  never the PubMed home page or a query/search result; `audit:resources` rejects
  those non-specific marker citations. General catalog directories can remain
  only as clearly labeled research context, not allele-level claim evidence.
- Effect sizes are structured data, never inferred. A marker may carry
  `effect_evidence` (measure incl. `penetrance`/`absolute_risk` proportions with a
  required `follow_up`, estimate, CI, contrast, `estimate_allele` when the paper
  states it for the other allele, exact phenotype, comparison, population,
  PMID/DOI, `verification_status`); with none, no effect size is stated.
  `effect_magnitude: "large"` is the curator gate and requires a
  `primary_source_checked` OR/RR/HR record of about 2 or more (validator and
  `markerPackAlleles.test.ts`). With the gate set, the engine
  (`resolved_effect_magnitude`) calls a copy count large only if a checked record
  for that contrast (CI excluding 1, same allele) backs it, so one copy is not
  promoted by a two-copy estimate; evidence alone never raises severity. APOE
  carries evidence but no gate on purpose: late-onset-disease markers need an
  explicit disclosure design before any automatic escalation. Keep the measured
  phenotype in the record (PTPN22's OR 4.57 is rheumatoid-factor-positive
  rheumatoid arthritis only; PNPLA3's twofold is hepatic fat, not disease risk).
- `effect_allele_frequency` (optional pack row field): `{populations: {EUR, AFR, EAS, SAS, AMR}, source, retrieved}` is the public
  frequency (0 to 1) of the allele the engine COUNTS (the forward-strand effect allele: the curated letter if it is in
  `expected_plus_alleles`, else its complement), never of the other allele and never of the letter as written on a reverse-strand gene.
  Take it from a public population source (1000 Genomes Phase 3 via Ensembl REST; gnomAD genomes only where 1000 Genomes has none) and
  say which in `source`. A/T and C/G rows get it only with `effect_allele_strand_basis`; when orientation, multi-allelic status or
  agreement with independent studies is doubtful, omit the field rather than guess (a row without it is "frequency unknown" and no
  frequency rule hides it). It orders and words results only: it never changes severity, tier, `impact` or a clinically flagged row's
  visibility, and it is never shown as a risk number. The validator checks the five keys (0..1), a source and a date;
  `markerPackFrequencies.test.ts` checks orientation anchors, cross-pack agreement and the known omissions. The Rust `MarkerDefinition`
  (`deny_unknown_fields`) and the TypeScript pack types carry it as optional; `report.rs` passes it to the link unchanged.
- `clinical_actionability` (`guideline_action` needs a named guideline with PMID,
  `confirm_then_discuss`, `monitoring_context`, `none_established`, plus a basis)
  is separate from effect size and evidence tier; never infer it from either.
- Marker-pack bundle identity. `scripts/lib/pack_bundle.mjs` and
  `src-tauri/src/pack_bundle.rs` hash `manifest.json` plus every manifest pack
  (CRLF normalised) into a 16-hex `bundle_id`; both test the same golden vectors
  (computed independently with Python), so change the algorithm only together,
  bump `BUNDLE_SCHEMA_VERSION`, and regenerate the vectors. Every report carries
  `pack_bundle` (installed id, built-in id, `matches_app`/`differs_from_app`,
  differing files) and clinician/AI exports print it, so a stale or edited pack is
  visible. The release workflow signs `pack-bundle.json` with the updater key and
  attaches it (`publish-pack-bundle`); `pnpm run packs:bundle` builds it locally.
  Reading is separate from refreshing: the stamp itself never changes a pack.
- Installed packs are refreshed on start-up (`src-tauri/src/pack_refresh.rs`).
  The engine still serves the on-disk copy under `marker-packs/` in the data
  directory, so on launch each built-in pack file is compared with its installed
  copy: identical means nothing to do; identical to what the app last wrote
  (`.pack-state`), or with no record of the app ever writing it (a seed from an
  older or development build), means nobody edited it, so it is replaced after a
  backup under `marker-packs/.backups/` (newest 5 kept); a copy that differs from
  the recorded one, or that the user restored from a backup (`pinned` in
  `.pack-state`), is theirs: kept, and flagged in the pack warnings and the report
  stamp. Do not report packs as "edited" just because they differ from the built-in
  copy: signed pack updates make them legitimately newer. `manifest.json` is merged (built-in entries from this version,
  unknown entries kept) and `research_found.json` is the user's own data and is
  never touched or compared (`USER_OWNED_PACKS`). No network, nothing deleted.
  Before tagging a release run `pnpm run packs:shipped-hashes` and commit the
  result (it no longer decides replacement, but keeps the release history).
  Replacement always backs the old file up first; never skip the backup.
- Reference-data update mode (`src/lib/utils/referenceAutoPrefs.ts`,
  `referenceAutoMaintain.ts`, wired in `Sidebar.svelte`). Reference data updates only when
  the user chooses. The mode is `manual` (default), `notify` or `auto`, stored in
  localStorage `gc.referenceData.mode`. Migration from the legacy `gc.referenceData.auto`
  key: a stored new value wins; legacy `on` becomes `auto`; legacy `off` and no stored
  value become `manual`; the legacy key is read only, never written. `decideAutoMaintenance`
  acts only in `auto` (downloads missing primaries and updates outdated assets with
  backoff, skips anything the person deleted and anything handled in the last 12 h);
  `notify` and `manual` never download. `gc.referenceData.checkTiming` (`launch` default,
  `manual`) controls remote checks in `notify` and `auto` modes; manual mode never checks databases or
  marker packs by itself. Only Update, "Download again" and auto mode may replace an installed file. A
  download keeps the installed record, and `import_pending` marks a newer file awaiting import. Stop
  applies to running and queued runs; `launch` means at most one check per 24 h, skipped
  when every installed asset's `last_checked_at` is newer (`launchCheckDecision`, read
  from the local inventory first); `manual` schedules no check at all, only the Check
  button. A one-time dismissible notice tells people with no stored choice that the
  default changed. Only public files; never loops on a stale remote flag. A GWAS catalog
  with rows but no `reported_risk_allele` is flagged by `asset_semantic_refresh_required`
  and re-imported from the local file.
- Reference-data status path (`offline/sync.rs` `check_offline_updates`,
  `offline/inventory.rs`). The status check and `get_local_offline_inventory` use a
  registry-only connection (`db::connect_registry_status` / `connect_registry_inventory`);
  they never open `user_genome.db` or a profile database and never scan a table: counts
  are the registry `row_count` (a constant-time `EXISTS` only zeroes an emptied table).
  dbSNP merged and withdrawn share one table, so each is "indexed" by its own
  `indexed_at`, never by the table (status and sync planning). A recorded import is installed
  even after "Delete downloaded file" (`local_present`, 0 bytes); a downloaded file without one
  is "needs indexing", not missing; an unreadable value is unknown and keeps the previous state.
- An importer records completion as soon as its import commits, before compressing or hashing,
  and never replaces a good database after zero rows, an insert error or over 1% unreadable
  lines. Probes are HEAD first on one shared client with a
  `GenomicsCaddy/<version>` User-Agent; the ranged GET runs only when HEAD gives neither
  ETag nor Last-Modified. Update flags are never cleared before probing: a source that
  fails keeps its previous flag and gets a `remote_error`. Concurrent checks share one
  run (single-flight). The locus index count is the registry value; only the sync path
  may open sample databases. A HEAD that fails to connect or gets a 5xx is repeated up to
  three times within about 2.5 s; a timeout or a 4xx is not repeated.
- A catalog sidecar can be attached with no tables (first ClinVar indexing builds in a
  staging file, and a stopped run leaves `clinvar.db` empty). `migrate_offline_schema`
  runs on every registry write, so it must skip a missing table instead of altering it.
- Downloads (`offline/download.rs`, pure rules in `offline/transfer.rs`).
  `download_to_path_with` sends one GET (no HEAD pre-flight); resume sends `Range` plus
  `If-Range` from the saved `.part.meta` validators and still requires a validated byte
  range. One shared client: 30 s connect, 60 s idle, no total timeout. Up to 8 attempts
  with jittered backoff of 2/4/8/16/32 s then 60 s (about 3 minutes in all), honouring
  `Retry-After` up to 300 s; only network, timeout, 5xx
  and 429 retry (never 404/401/403, disk full, size ceiling or cancel). A server with no
  validator gets at most one restart from zero for files over 100 MiB. The `.md5`
  sidecar is fetched before the body and a mismatch never deletes a good `dest`. The
  cancel flag is process-wide (`request_download_cancel`, reset at run start) and keeps
  `.part` files. Errors are typed (`TransferErrorKind`) with plain-language messages; the
  gnomAD index download uses the same engine (512 MiB ceiling).
- Sync scheduling and storage (`offline/scheduler.rs`, `asset_state.rs`, `storage.rs`,
  `transfer_control.rs`). One run holds `resource_operation_mutex`. At most 3 downloads
  at once and 1 per host family (`scheduler::host_family`; both NCBI hosts are one);
  one import worker takes the lowest manifest-order file that has landed, so imports
  never overlap. Import dependencies live in `scheduler::import_dependencies` (today only
  the variant-locus index, which waits for the liftover chain). A failed asset never
  stops the others. Every stage change emits `offline:asset_state` (monotonic `seq`, full
  snapshot, built without table scans); the frontend applies a snapshot only if its `seq`
  is higher. Free space is checked before any download (typed `disk_full`) and each
  active download reserves its bytes. `cancel_offline_downloads` stops downloads within
  about a second (imports finish unless `cancel_offline_import`). Storage cleanup
  (`cleanup_offline_partials`) is user-triggered, limited to `*.part` / `*.part.meta` in
  the known download folders, never follows symlinks and refuses while a run is active;
  nothing is ever deleted automatically. `windows-sys` is a Windows-only dependency for
  free space.
- One catalog model for every count the user reads
  (`src/lib/utils/referenceCatalogModel.ts`, exposed as `referenceInventory.catalog`).
  The denominator is always 9 (`REFERENCE_CATALOG_IDS`); the liftover chain is the Step 1
  gate and the gnomAD indexes are optional, both outside the 9. "Ready" means that
  asset's own `indexed` flag, never a table row count. The welcome card, sidebar rows,
  activity strip, `CatalogStatusStrip` and `DataStatusCard` render the model and never
  count from the id lists (`referenceCatalogGuard.test.ts` enforces it); groups show a
  state chip, no number. `PRIMARY_CATALOG_IDS` now only feeds Automatic upkeep. The
  local inventory seeds the store at launch, `offline:asset_state` patches it, and the
  remote check only merges update flags, errors and remote sizes. Remote checks never
  lock the Download buttons.
- Signed pack updates (`src-tauri/src/pack_update.rs`, `scripts/build_pack_bundle.mjs`,
  `.github/workflows/publish-packs.yml`). Installed apps fetch `pack-bundle.json` +
  `.sig` from the rolling `pack-channel` GitHub pre-release (a pre-release so it never
  becomes `/releases/latest`, which the app updater uses) only when the user presses
  Check. The signature (updater key, `portable_update::verify_minisign`) is checked
  before the manifest is read; then schema, `min_app_version`, `app_version` (never
  older than the app's own packs), `sequence` (never at or below the last applied: no
  rollback), per-file SHA-256/size, recomputed `bundle_id`, and a strict parse of every
  pack with `MarkerDefinition` (`deny_unknown_fields`). Any failure rejects the whole
  bundle. The verified bundle is held in memory; Apply goes through
  `pack_refresh::refresh_with` (backup, atomic write, edited packs kept) and records a
  `RemoteMark` so start-up refresh does not roll back to the older built-in copy until a
  newer app ships. Fetching is HTTPS to github.com / githubusercontent.com only. New
  pack field types need an app release; publishing packs that older apps cannot read is
  prevented by `min_app_version` = the publishing commit's package version. Tests use a
  throwaway key under `src-tauri/testdata/pack_update/`; never commit the real key.
- Update and download checks must never surface a bare "Could not check". Classify the
  failure with `src/lib/utils/updateErrors.ts` (`classifyUpdateError`), keep the technical
  detail behind a Details disclosure, and say installed data keeps working. The sidebar
  `DataStatusCard.svelte` is fed by the pure `src/lib/utils/dataStatusSummary.ts`
  (unit-tested, one row per app/packs/databases/assembly), the shared `appUpdateState`
  store and `packUpdateState.svelte.ts`. A missing pack channel (HTTP 404) is
  `not_published`, not an error. In `offline/sync.rs` the remote probe records a plain
  reason per source (`remote_error`) and keeps updates found by sources that answered; do
  not make one unreachable source hide every update.
- Settings → Marker packs (`MarkerPacksPanel.svelte`) exposes status, reset, restore and
  the update check through `get_marker_pack_status`, `reset_marker_pack`,
  `restore_marker_pack_backup`, `check_marker_pack_update`, `apply_marker_pack_update`.
  Reset and restore always back up the current copy and refuse `research_found` and
  `manifest.json`.
- `src-tauri/src/report_marker_fixtures.rs` sweeps every shipped marker with synthetic
  genotypes (both homozygotes, heterozygote, reversed strand, invalid, missing) against a
  simple oracle that shares no code with the engine. It proves the engine and pack format
  agree across the catalogue; it cannot show that a curated effect allele is biologically
  right (that needs the strand-basis fields, `markerPackAlleles.test.ts` and primary
  sources). Keep it passing; do not loosen it to make a pack pass.
- Run cross-platform tests on the macOS and Windows guests, not only Linux: the macOS run
  caught a real symlink bug in `library.rs`. `build.py --test` covers the Linux builder only;
  for the others sync a disposable workspace (macOS: the toolkit's tarball, builder, rsync and
  `vm_ssh`; Windows: Server_Manager's `windows` adapter under `C:\rb-work\dna_tools\<stamp>`
  with `CARGO_HOME`, `CARGO_TARGET_DIR` and the pnpm store inside it, and the Common
  Controls manifest `RUSTFLAGS` from ci.yml), then remove the workspace and purge caches.
- Linked conditions (`src/lib/utils/linkedConditions.ts`): direction always describes the catalog-reported allele, never
  the person. State "your copies" only when strand is settled (heterozygous call, an allele that cannot match on either
  strand, or the marker's `expected_plus_alleles` is not A/T or C/G); a homozygous one-strand match is "assumed" and the
  cross-marker convergence list counts only "certain" carriers, one vote per gene. Never read direction from a bare
  number on a lab measure or trait; only conditions get a binary odds-ratio reading. Never show these as probabilities.
- `scripts/audit_direction_coverage.mjs` (`pnpm run audit:direction-coverage`, classifier in
  `scripts/lib/directionCoverage.mjs`) is a report-only worklist of scoreable markers that
  carry only a generic tag instead of a stated direction. Do not make it a hard gate without
  the user's say; `prose_direction` is a keyword check, not proof the direction is correct.
- `scripts/audit_eligibility_axes.mjs` (`pnpm run audit:eligibility`, classifier in
  `scripts/lib/eligibilityAxes.mjs`; runs on the builder) derives the four approved
  eligibility axes (evidence tier, consumer-array assay validity, output class,
  actionability) from existing pack fields and lists disagreements. It is report-only:
  it never edits packs or changes display, and no row is ever T4 (Tier 4 comes only from
  a registered model). Never classify a SNP `array_validated` without probe-specific
  validity evidence in the research registry. Do not make it a hard gate without the
  user's say.
- `evidence_policy.json` `tier_label_aliases` maps a pack `evidence_tier` label to the
  canonical tier whose handling it follows. It is curator metadata: nothing at runtime
  reads it, and it is deliberately not under `tiers` (which the AI context includes). An
  alias must stay in the same letter band, because display and severity read only the
  letter (`validate:packs` enforces this). Alias a label only when it clearly fits; never
  alias across bands to quiet the audit. Changing a row's label or band is a
  displayed-tier change and needs the user's approval.
- When editing a curated allele, also check the row's gene label against dbSNP/Ensembl (four
  of sixteen P3 rows named a gene on another chromosome or locus). A same-pack context
  cross-reference that uses a suffixed ID is typed `locus`, never `snp`.
- `src-tauri/src/source_capability.rs` puts a `source_capability` profile on every report
  (what the source can observe; what a missing site means; the conservative `unknown` profile
  without provenance or for an unrecognised source). Classification is an allow-list of the
  format labels the importers write; add a label there when an importer gains a vendor. It is
  metadata only: never use it to call a missing marker negative. It travels in the full-report
  JSON save and MCP report output (whole `GeneratedReport`); the curated personal, clinician
  and AI exports do not include it unless an export decision says otherwise.
- `scripts/audit_marker_inventory.mjs` (`pnpm run audit:marker-inventory`) is the
  machine-readable marker inventory: every assertion lands in exactly one scoring
  outcome (`scored`, `scored_strand_verified`, `quarantined_strand`,
  `no_allele_set`, `not_matchable`) and the counts must sum to the total.
- Severity is effect size, not evidence tier. `high_risk` requires a curator-set
  `effect_magnitude: "large"` (a published genotype-level odds ratio of about 2 or
  more); every other risk marker caps at `moderate_risk`/`low_risk`
  (`compute_severity_class`). Never raise a common GWAS allele to high risk
  because its association replicates.
- Treat common SNPs as probabilistic context, not diagnoses or certainties.
  Preserve evidence tiers, `do_not_claim`, `confirm_with`, raw-DNA limitations,
  actionability classes, and clinical-confirmation requirements.
- A matchable SNP must have a forward-strand reference allele set from the
  curated assertion or installed dbSNP data before its genotype can contribute
  to a personal interpretation or score. If neither supplies the allele set,
  mark the assertion not evaluated; never infer a genotype match from the
  effect allele alone.
- Every personalized report, AI, and export statement must name its basis in a
  matched finding (link ID/rsID/gene plus evidence/allele limits) or explicit
  user-provided context (symptoms, labs, medications, goals, or history). Keep
  population/locus research labeled as research and distinct from allele-level
  personal evidence. Do not surface unrelated catalog-wide conditions, gaps,
  or generic recommendations as personalized guidance. General education is
  shown only on request and labeled as general.
- The card's direction label is read from the row's own `interpretation` text (`layperson.ts` `findingDirection`), not from `impact`:
  write "higher" or "lower" next to "risk" or "odds" ("is associated with higher venous clot risk"). "It increases venous clot risk" reads
  as no direction, and a risk row whose direction is not read is dropped from "Your summary" (Factor V Leiden was, until 2026-12-19).
- Every personalized marker interpretation must give the direction for the
  measured outcome (for example, higher/lower level or odds, reduced/increased
  activity or exposure) or plainly say that the allele-specific direction is
  unresolved. Avoid vague claims such as “affects metabolism” when the copy can
  name the functional direction; separate a known molecular effect from an
  unestablished disease or medication outcome. Run
  `scripts/audit_directional_copy.mjs` after marker-copy changes; it checks all
  curated assertions, shared translations, discovery rows and allele alignment,
  PGx phenotype guidance, actionability notes, condition-route boundaries,
  hair/allergy copy, CYP2C19 star-allele mapping, and source/runtime pack parity.
  It also fails when the reduced/increased function direction read from an interpretation
  contradicts that marker's name, impact, or headline. Report and audit share one matcher,
  `src/lib/utils/functionDirection.ts` (keep it import-free so Node can load it); a clause about
  other alleles must not set the direction, and mixed text stays unresolved.
  Rows whose `variant_type` is a panel, score, guardrail, overlay or research gap
  (`describesOneAllele` is false) never get a direction label; `layperson.test.ts` checks every pack.
  Unscored non-RSID panels, PRS placeholders, and research loci must not carry a
  personal `risk` or `protective` direction; use `no_claim` until a validated
  individual genotype or calibrated model result exists. Direction-bearing
  non-RSID HLA, rare-variant, and repeat entries still need explicit measured
  direction or an explicit uncertainty statement.
- A specific pack statement must not be hidden behind a catch-all translation group. `layperson_translations.json`
  `translation_groups` (for example `cardiovascular_context`) serve only rows whose own text states no outcome or
  direction; a row that says "higher atrial-fibrillation odds" or similar gets its own `translations` entry in the
  row's words (the 2026-12-20 KCNN3 card read "heart and blood vessels, direction depends" until it was split out).
  The summary also lists a card that names only a body area and says its direction depends on the exact result after
  same-size cards that name a condition (`VAGUE_SUBJECT_ORDER`, `vagueSubjectOf`); never hide it.
- `condition_integrations.json` entries with `signal_type: research_context`
  are population research, not personal condition evidence. Exclude them from
  personalized condition summaries, reports, AI handoffs, and exports unless
  the user explicitly asks for general information; never connect their
  symptom context to matched genes or loci. Raw matched-locus counts (including
  BPD/bipolar lead-locus overlap) are not risk scores at any count. Counts for
  other condition groups are panel coverage only; do not convert their fraction
  into a risk tier or probability. Only display an individualized risk estimate
  when the app has a validated, weighted model with its population and
  calibration limits recorded.
- Keep `src/lib/marker-packs/research_taxonomy.json` as the shared source of
  truth for discovery category labels, keyword routing, pack links, and
  consultation-mode hints. The Svelte UI and Rust crossmap must consume this
  resource rather than maintaining parallel biomedical keyword lists.
- Full-genome ClinVar condition discovery joins the local variant summary to
  condition-specific submission assertions. Require a known source build and
  allele orientation, preserve the exact `association_is`, SCV/review/source
  provenance, distinguish variant-wide summaries from condition assertions,
  exclude explicitly somatic/oncogenic records, and never serialize genotype
  alleles in the discovery summary.
- Discovery groups (`may_be_relevant`, `carrier`, `unclear`) combine the
 matched copy count with ClinGen Definitive/Strong/Moderate inheritance and
 require a non-conflicting variant-wide Pathogenic/Likely pathogenic summary;
 benign-consensus variants are dropped and a lone per-submission call never
 promotes a condition. Serialize only the copy count, never bases. Do not infer
 phase or penetrance. Unstated vendor strand may be verified only against
 reference alleles at strand-unambiguous sites. POTS/dysautonomia remain
 clinical-context routes unless validated consumer-array evidence exists.
- Download resumes are safe only when the saved object identity and returned
  byte range validate. Progress rates exclude resumed bytes; unknown sizes or
  row-index imports must not display fabricated percentages or ETAs. The ETA is shown
  only after 3 s or 1 MiB were sampled, at most once a second, and aggregate ETAs
  need every queued size known.
- Reproductive and hormone resources must not infer anatomy, identity, current
  hormone levels, pregnancy, contraception, or adenomyosis from raw DNA.
  Route cycle symptoms, medication composition, and suspected pelvic disease to
  user-supplied context, labs, clinical history, and appropriate care.
- Research-found drafts may target only the protected `research_found` pack;
  curated packs are not valid draft-merge targets.
- Report tab layout (user, 2026-12-18: "chaotic when reviewing results"). Every block belongs to one chapter
  in `src/lib/utils/reportChapters.ts` (the file holds the block-to-chapter table), and chapters are grouped into the four views of
  `utils/reportViews.ts`: Overview (the first screen, no chapters), Health & medicines, Food & movement, All findings.
  `DashboardSummaryPanel.svelte` renders the one `ViewBar` and a `ReportViewPane` per view; `ReportView.svelte` owns the open view (back to
  Overview for a new profile), supplies the markers and reference chapter bodies as snippets and owns the open/closed state, saved per
  profile under `report-chapters-v2-<id>`.
  Rules: Review first never collapses, and the marker list starts open; a view and a chapter body are built when first shown (or before print, `reportPrintBuild.svelte.ts`) and then hidden with `hidden`, never removed
  (print CSS and `printReport` reveal it); any jump to a marker, section or anchor must show its view and open its chapter first
  (`openChapter` in `ReportView.svelte`, `viewForTarget` for first-screen links); a new report block needs a chapter. The view bar is the one way to
  move between views: do not add a second jump list, a repeated chapter intro, or a block that restates another view's list. Keep chapter styling in the static sheet
  `styles/components/report-chapters.css`. All findings is a one-at-a-time list (user, 2026-12-26: "we should only ever have one of the windows expanded"): one health area
  open (`utils/sectionAccordion.ts`), and in Simple one finding open inside it (`marker-rows.css`); no "Expand all". Print shows every finding (`printBuild`), and a click must
  not move the clicked row (`utils/keepInPlace.ts`). The Food, Supplement and Training cards in the dashboard render
  `plan.diet.themes`, `plan.supplementThemes` and `plan.activity.themes` through `RecommendationThemeGroupList`; the
  Plan tab does the same from its own plan. The Tauri UI audit bridge (`agentUiBridge.ts`) measures `.theme-card`.
- Grouped recommendations (`RecommendationTheme`, contract in `src/lib/utils/recommendationThemes.types.ts`) render through
  `RecommendationThemeCard.svelte` and `RecommendationThemeGroupList.svelte` (plain props, no store access, styles in
  `recommendation-themes.css`, token-only). A card shows the DNA basis once (markers, at most three genes then "+N", evidence)
  and must keep every merged idea reachable behind "Show the N ideas behind this"; never hide `merged_names`, `conflicts` or
  the `needs_clinician` note. Check layout at 640 px and 1865 px on the dev route `/__themes-preview` (synthetic fixtures in
  `src/lib/dev/themePreviewFixtures.ts`).
- One ranked summary per report: `summaryForReport(report, plan?)` in `utils/reportSummaryCache.ts` (cached by report object)
  is what the Report chapter, the Plan tab's folded "Your top five (from your summary)" strip, Ask AI (`buildConsultationPack`,
  `getDynamicQuestions`, `sendConsultationPrompt`) and the personal/AI exports (`audienceBundleOptions`) all read; never
  rebuild it per component, and never import it in `+page.svelte` (the panels are lazy chunks). Without a summary every
  consumer behaves as before. Print makes the summary the first page. The UI audit reads aggregate counts from
  `agentUiBridge.ts` `summaryMetrics` (no text).
- Plain summary and food guide components (presentation only, contracts `reportSummary.types.ts` and `foodGuide.types.ts`):
  `ReportSummary.svelte` (ranked concerns, food lists, lens callouts, disclaimer), `SummaryConcernCard.svelte` and
  `SummaryFoodLists.svelte` in `components/report/`, styled by `report-summary.css` and `report-summary-lists.css`; labels live in `summaryLabels.ts`.
  `RecommendationThemeCard.svelte` renders `theme.guide` (plain words, labelled food chips, Try this, Watch out, a
  "General nutrition" Why it helps, word meanings) and falls back to the example chips without one;
  `RecommendationThemeGroupList.svelte` goes two-tier (specific first, general collapsed) only for a flat list whose themes
  carry `specificity`. Rules: confidence, specificity and kind are always a text label (never color only); the "Helps with"
  line is general nutrition and is labelled so, never a DNA claim; every disclosure has `aria-expanded`; headings never skip
  a level; guide and tier styles live in `recommendation-theme-guide.css` (the base sheet has a 500-line budget). Check
  640 px and 1865 px, dark and light, on `/__summary-preview` (fixtures in `src/lib/dev/summaryPreviewFixtures.ts`, synthetic).
  Medicine results render in their own calm "Before you take a medicine" block (`SummaryMedicineNotes.svelte`, from the optional
  `medicine_notes`; hidden when absent or empty; never a rank number, never the amber notice). Every concern is a tendency to
  review with a clinician, so `needs_clinician` is true on all of them and is never used to pick the card style: one calm line
  (`REVIEW_ALL_NOTE`) sits above the ranked list, and the amber "Check with your doctor first" notice follows `kind`
  (confirm-first, medicine). `signal_size` shows as a text label (`SIGNAL_LABELS`) and is simply absent when missing. Light and print
  (`styles/summaryTheme.styles.test.ts` measures contrast in light, system-light and dark; `styles/printSummary.styles.test.ts`):
  the summary, food-guide and chapter sheets use theme tokens only (no hex or rgb, print sheet uses named black and white); text
  needs 4.5:1, focus ring and icons 3:1. Anything collapsed on screen stays in the page with the `hidden` attribute (never `{#if}`)
  and the print sheets reopen it, because a class `display` beats `hidden` unless a rule says otherwise; print is black on white,
  cards never split (`break-inside: avoid`), the chip bar and buttons are hidden, and the summary chapter ends its page.
- Nutrients on the Report (2026-12-19). `utils/nutrientInsights.ts` (pure) builds the ranked nutrient list from the report's evaluated markers
  through the rsID rule table in `utils/nutrientInsightRules.ts`; it never changes ranking, tiers or scoring and never re-scores evidence: the
  label comes from the marker's existing tier (A strong, B moderate, C early; D and E never single a nutrient out). A nutrient is singled out
  only by a marker with a STATED direction (a lower level, or iron overload) that the person carries (`effect_count` at least 1, two copies where
  the rule says so, `interpretation_allowed`); `unclear` rows (most nutrient markers, FUT2, VDR, FADS, magnesium, selenium, zinc, choline,
  vitamin A) only appear in a "looked at, not singled out" note. Copy is plain (reading grade 8 or lower), says "your DNA suggests", never a
  deficiency, cure, dose or supplement recommendation; iron overload gives foods to go easy on and "do not take iron pills unless a blood test
  shows you need them", never "eat more iron". Foods come only from `foodGuide.ts` groups named in the rule table (the test fails on an unknown
  group or food). Add a nutrient or rule only with a pack row that states its direction. `NutrientDetails` ("Nutrients", id
  `SUMMARY_TARGET_IDS.nutrients`) sits in Food & movement; styles in `styles/components/report-nutrients.css`.
- Report first screen and page frame (2026-12-19). Report blocks set no page-level width of their own: the shared page frame (applied once in
  `+page.svelte`) sets it, so `ReportHeader`, `ReportExportActions`, `ViewBar`, chapters, `.review-first`, the hero and the dashboard cards
  must not use `min(100%, var(--report-dashboard-surface-width))` or `margin-inline: auto` (`styles/reportFrame.styles.test.ts` and the
  component style tests fail on it). Prose keeps `var(--ds-measure)` inside the frame (text only). Top to bottom the Report shows: the title row
  (`ReportHeader`, class `report-top`, not the global `.report-header`; eyebrow "Your results" and the display title only); the view bar,
  with `ReportExportActions` (one primary "Save personal report", a quiet "Share or export" menu) on its right in every view; then on the Overview
  the hero (`ReportHero`: "The short version" sentence from `heroHeadline`, "Start here" callout from the first concern, "At a glance" rows whose
  "Details" opens the full `SummaryConcernCard` in place); `NutrientAttentionCard` ("Nutrients worth attention");
  `ReportQuickCards` (foods that supply those nutrients, go easy on with why, before you take a medicine); `ReportNarrative` (two closed
  `<details>`, "How to read this" from `HOW_TO_READ` and "Read this as a paragraph", that open themselves for print); the slim
  `ReportContextLine` ("N of M markers checked", tooltip, four counts as buttons that set the Markers filter). The hero frame
  (`styles/components/report-hero-layout.css`) follows the HERO-CARD width through a named container query (`hero`), not the window. The evidence label never repeats five identical pills: `ConfidencePill` (a real button, `aria-expanded`, a `hidden` note that print opens;
  text from `CONFIDENCE_PILL_LABELS` and `CONFIDENCE_MEANINGS` in `summaryLabels.ts`) is used on hero rows, full cards and food rows, and when every
  listed result shares one level `sharedEvidenceLine` shows one line under "At a glance" and the hero rows drop their pills. Details, See all results and
  "Open the full report" are `.report-button` (outlined with `--accent`, 44px, focus ring), not bare text; never add hover-only explanations.
  Everything on the first screen is built from the same ranked `ReportSummary` the cards
  use (pure helpers in `reportHome.ts`, styles in `styles/components/report-home.css`); never rank, score or reword there, never derive the
  plan a second time. The hero headline counts real totals (`concerns.length + more_concerns_count`, never the cap of five). Links from the hero and cards go through `jumpToSummaryTarget` in `DashboardSummaryPanel.svelte` (shows the view that holds the target,
  awaits `tick()`, then scrolls; ids come from `SUMMARY_TARGET_IDS`). The export menu has one doctor option (the searchable Clinician
  PDF), then Report PDF under "Full report", AI-ready JSON, AI review bundle and the technical files; the raw-genotype privacy line stays beside the
  technical files and inside the menu. `ReportSummary` takes `part` ('medicine' or 'food') outside the Overview; its honesty header shows only with `showTitle`. Sizes in these files come from the `--ds-*` type scale (nothing under 14px).

- One sticky strip on every tab (round 9 for the Report, round 10 for the rest; user 2026-12-21 and 2026-12-22: the stuck profile header,
  tab bar and "Jump to" row took about 200px at 900x1000, and Explore and Plan still stuck about 150px). On the Report tab only the
  view bar (`ViewBar`, `report-views.css`) stays stuck, and in a window 900px wide or less nothing does: `+page.svelte` adds `content-header-scrolls`
  to the header there, so the name row and menu scroll away. On the other tabs the header stays fully stuck in a wide, tall window; in a
  window 900px wide or less, or 800px tall or less, it sticks with a negative `top` (`--header-scroll-away`, measured by
  `utils/stickyHeader.ts` through `use:trackStickyHeader`, never hard-coded) so only ONE thin strip stays: the sub-bar on a tab that has
  one (Explore, Profile, More), the name row on a single-view tab (Plan, Ask AI). The same
  action publishes `--page-strip-height`, which `scroll-padding-top` on `.main-content` uses so a link, an anchor or a focus change
  never lands under what stays stuck (both variables are 0 on the Report, whose targets use `--report-chapter-scroll-offset`; do not
  stack the two). Never add a second sticky bar to a page; table headers inside their own scroll boxes are fine. `report-views.css` publishes the room the bar takes as
  `--report-chapter-scroll-offset` on `.dashboard-v2`; EVERY `scroll-margin-top` on the Report must use that variable (no literal rem
  left over from an older stack). The narrow "Data controls" button
  has its own 3.25rem band (`--data-toggle-band`, the top padding of `.main-slot`, which does not scroll), so it never covers content or
  the strip; in focus mode the "Show data sidebar" button sits in the same band (narrow) or in a 3.25rem left gutter
  (`--focus-restore-gutter`, the left padding of `.main-slot`, wide) and never floats over the page. `styles/stickyStack.styles.test.ts`,
  `utils/stickyHeader.test.ts` and `layoutOverflow.styles.test.ts` pin this.

- Page frame and header (layout audit, user 2026-12-19). One frame governs the page: `styles/page-frame.css` defines
  `--page-frame-max` (1400px) and applies it once to every direct child of `.main-content` (reference bar, `.content-header`,
  `.tab-content`, footer note) with `scrollbar-gutter: stable`, so the menu never shifts between tabs. A panel root must not set its
  own page-level `max-width` (or the old `--report-dashboard-surface-width`); cards, grids and toolbars fill the frame and only
  prose keeps a reading width (about 70ch) inside it. `pageFrame.styles.test.ts` guards this. The header shows the profile name
  (`h2.profile-name`, `aria-label="Profile <name>"`), a sex badge and a keyboard-reachable Edit button; the primary menu is
  the navigation rail (`layout/NavRail.svelte`, `--nav-rail-width`, a bottom bar at 900px and below; groups in `components/layout/navGroups.ts`) and
  `.tabs-advanced-*` is the sub-tab strip (both keep their roles, ids, `aria-controls` and arrow-key handlers). Tabs and chips mark the current view with an underline
  (`--accent-bright`), never colour alone, and wrap instead of clipping. Lazily loaded tabs render `TabLoadingState.svelte` (visible
  spinner, polite status, "Try again" on failure) while their chunk loads; `+page.svelte` waits one paint before mounting a heavy panel
  and retries a failed chunk only on request.

- Design standard for the quieter tabs (design round 4, user 2026-12-19: not a 10/10 for non-technical, non-medical readers). Plan,
  Profile (Context, Diary), More (Help, Legal, Connections, MCP) and the header use the shared tokens in `styles/design-tokens.css`:
  display 32, title 24, heading 20, card title 17, lead 18, body 16, small 14 (the smallest size; there is no label size and no all-capital label),
  spacing `--ds-s-*`, radius `--ds-r-*`. Nothing a reader has to read is under 14px (`styles/designPolish.styles.test.ts` fails on a
  literal size below `0.875rem` in those sheets). A tab opens with the shared page header (`styles/components/page-header.css`:
  `.pg-header` with `ds-eyebrow`, `ds-title`, `ds-lead`; `.pg-scope` sizes buttons, `.pg-card` and `.pg-helper` are the one card and
  helper text), not its own kicker and heading. Header: name 20px semibold, sex badge 14px, primary tab 15px semibold with a 2px accent
  underline (`--hdr-fs-tab` is the only local size token), second level 14px. Plan shows the top concerns as one folded line ("Your top five (from your summary)", opens in place, links back to
  the Report) holding compact rows (rank, plain headline, one short line, tags; the accent marks only the "Start here" row). Plain wording wins over database words in these
  tabs ("Your background", "See the DNA behind this"); the raw-genotype disclosure on the Context tab is written once. Do not add
  gradient or glow decoration, or a third surface level, to these screens.

- Polish round 8 (user, 2026-12-21). The 14px floor now covers Settings, Ask AI, the Explore tabs and the More tabs, not only the quieter tabs: the shared `.btn`, `.btn-sm`, `.btn-xs`, `.badge`, `.pill`,
  `.card-hint` and form labels use `--ds-fs-small`, and `styles/polishRound8.styles.test.ts` fails on a literal font size under 14px in those sheets and components, on a tiny all-capital label, and on any emoji under
  `src/lib/components` (text symbols such as a check mark are fine; icon-only buttons say what they do in words). Test names on the Plan tab come from `utils/planRowCopy.ts` (`plainTestName`, `plainLabTier`,
  `plainGeneLine`): add an entry there when a short lab name reads as jargon; never change which actions appear or their order from the display layer.

- One "working" pattern (round 9, user 2026-12-21: the scan animation looked like a glitch). Every scan, loading or progress bar is `components/common/loading/CalmProgress.svelte` (sheet `styles/components/calm-progress.css`): a 14px status
  line over a thin 4px track with a short solid bar that slides (unknown share) or fills (`percent`). No gradient, skew, glow, spinning border or shimmer; only `transform` animates; `prefers-reduced-motion` stops the bar and shows
  "Working…"; one visually hidden polite status is read out once, so do not wrap it in another `role="status"`/`aria-live`. A screen that draws its own track reuses the `calm-progress-slide` keyframes. `ActivityPulse` is retired.
  `components/common/loading/CalmProgress.styles.test.ts` guards it, and `styles/polishRound9.styles.test.ts` extends the 14px, print (10pt notes, 11pt body) and no-emoji rules to `theme.css`, the loading and import sheets and `utils/`. Since round 10 it sweeps every stylesheet and every component (no allow-list): a literal size under 14px fails. Round 11 removed the 12px `--ds-fs-label` and `--ds-tracking-label` tokens: eyebrows, chips, pills, group labels and count marks are sentence case, semibold, at `--ds-fs-small`, `text-transform: uppercase` is gone from every on-screen sheet (the same sweep fails on it, on `em`/percent sizes and on unknown size variables, with an empty allow-list), and print keeps its own point sizes; a new card or tile uses `--ds-fs-small` for notes and `--ds-fs-body` for titles, never `opacity` to fade text.
  Pack files still hold pictures in some labels (category list, Welcome prompts, specialty modes); the interface shows them as words (`plainCategoryLabel`, `splitLabel`), never edit the packs for that.

- Keyboard, focus and contrast rules (round 10, static audit; `styles/a11yRound10.styles.test.ts` guards them, and since round 12 `styles/contrastPairs.styles.test.ts` proves the named text/background pairs in dark, light and system-light, sharing the token reader `styles/contrastTokensTestKit.ts`). A new colour pair (a chip, label, tint or fill with text on it) goes into that test's `FAMILIES`, `ON_FILL` or `LABELS` list, a new text token or a new local `color: var(--alias)` must be listed there too (the scan fails otherwise), and a text colour never reads an undefined variable (a `var(--x, #hex)` fallback on an undefined name hides a pale colour from the light theme). Text colour is never the brand fill: use `--accent-bright` (`--accent` is a fill and is 3.4:1 as text on dark). Never hard-code a pale text colour,
  white, or a near-black panel in a screen stylesheet; use the status, tier, badge and surface tokens (the splash and print sheets are the only own-surface files, listed in the test). Every focus ring is 2px in `--focus-ring`; `theme.css` ships a zero-specificity
  baseline `:where(...):focus-visible` ring, so never write `outline: none` (the chat box is the one exception: its wrapper draws the ring on `:focus-within`). A text field, select or composer edge uses `--control-border` (3:1), cards keep the quiet `--border-color`. The "Skip to your results" link (`.skip-link` in `page-frame.css`, `skipLink.styles.test.ts`) stays the first tab stop, before the sidebar; do not put another control before it. It shows at the top left of the main area (never over the sidebar title or profile list) and focuses the first heading of the open tab via `skipToResults.ts` (main area as fallback). Use only defined custom properties (`undefinedVariables.styles.test.ts` guards `--font-mono`, `--btn-shadow`, `--space-6`).
  A click-only element (table row) needs `tabindex="0"` and `onkeydown={activateOnKey(...)}` (`utils/keyboardActivation.ts`); a modal that is not a native `<dialog>` needs `role="dialog"`, `aria-modal`, a label and `{@attach modalFocus({ onEscape })}`
  (`utils/modalFocus.ts`: focus in, Tab trap, Escape, focus back); an icon-only button needs `aria-label`; a plain-text `Tooltip` trigger is a focusable press-to-explain button (Enter or Space), never hover only. The print palette in `theme.css` must repeat every
  `-text` token the light theme defines, so a page printed from the dark theme never prints a pale colour on white.

- Tab switching (round 12, user 2026-12-23): the Report stays mounted but `hidden` (`div.report-keepalive` in `routes/+page.svelte`) after it has been opened, because rebuilding its hundreds of controls took 5 to 13 seconds on every return. Every other tab still mounts only while active. `reportKept` resets when the report or profile changes while another tab is open, so a hidden report is never built in the background. Anything that queries the page for headings or controls must ignore `[hidden]` subtrees (the skip link does); never give `.report-keepalive` a `display` value, since that would override `hidden`.
- First open of a full report (round 13, user 2026-12-24): opening a full report took about 4 seconds of blocked screen on a fast machine. Measured with timing marks in the real app: reading the report through Svelte's deep state proxy was about 40% of it, and building every closed chapter was most of the rest. Two rules follow. (1) `generatedReport` and `rawReport` in `routes/+page.svelte` are `$state.raw`: always replace the whole report object, never edit it in place (an in-place edit will not update the screen). (2) A collapsible chapter body (`ReportChapter.svelte`) is built the first time the chapter is open or the browser fires `beforeprint`, then kept and hidden; a chapter nobody opened costs nothing. This replaces the older "always rendered, hidden" rule. Anything that jumps into a chapter must open it first (`openChapter`), and anything that looks for content inside a chapter (the QA bridge's `clickSection` does this) must open it and wait a frame. Do not guess where time goes in the Report: add temporary timing marks, read them in the running app, then remove them.
- First screen composition (round 14, user 2026-12-24 "main screen does not feel premium or intentional"): the Report's first card is ONE column: the headline beside the "Start here" callout, then the full-width "At a glance" list (`ReportHero.svelte`, `report-hero-layout.css`). Rules: nothing on screen is said twice (the page `h2` "Your DNA summary" stays in the outline but is not drawn, and the profile header names whose results these are); each result row is one click area through its single Details button's `::after` (a tint on hover and focus, an evidence pill stays its own button above it, same on the nutrient rows); `.report-button` is a neutral 3:1 outline that turns accent on hover, the accent is kept for the one primary action and the first result; the four counts under the cards are quiet pill buttons; an open chapter has a neutral edge (never the violet status edge). Profile names are drawn through `utils/profileNames.ts` (the stored file-style name "Sam_AncestryDNA" is drawn "Sam"; trailing source words only, a clash keeps the stored names); the stored name stays in the tooltip and the delete button's accessible name, and the sidebar trash can shows on hover, focus or the chosen row (always on a touch screen). Do not put real profile names in tests, docs or fixtures.

- Detail pages ("All markers by area", detail round 7, user 2026-12-20). A Simple marker card is three levels in order: what it is (title
  and chips), `What your DNA says`, `What to do` (the next step and `ConfirmWithList`, titled "Ways to check this"), then ONE
  `Technical details` disclosure (`details.mk-technical`) holding the marker-specific interpretation, the technical data and the sources
  (`SourcesList` with `embedded`). The header under the title is ONE line (markers round 9, user 2026-12-21): the evidence level as the shared
  press-to-explain `ConfidencePill` (tier A strong, B moderate, C early; tiers D, E and unknown keep the `EvidenceBadge` tier badge because "early"
  would soften them) plus at most one plain-text status chosen by `cardLabelModel` in `utils/markerCardCopy.ts` ("Confirm with a clinical test"
  first, then the direction label when the title does not already say it, then "Counts N DNA spots" only when N > 1). Every other label (the kind,
  "Trait association detected", the direction, the combined-entries note) moves into the Technical data list of the same card, so a fact is moved,
  never dropped; a card with no body (benign or no data) keeps its severity label as its one status. Words are sentence case at 14px or more,
  never ALL-CAPS, come from `markerCardCopy.ts` and `getSimpleTierLabel`, and a renamed label keeps its tooltip and does not change what it claims.
  `LinkedConditionsPanel` ("What this variant is linked to") is flat (no box inside the card): a ruled list, the direction as plain text beside
  each line, the first three lines in the existing order with the rest folded behind "Show all N" (`aria-expanded` and `aria-controls` on a real
  element), and the "From published population studies" note once per block. One rhythm separates the parts (`--ds-s-4` above and below each
  hairline); body text stops at `--ds-measure`. The sheet is `styles/components/report-detail.css` (static; tokens only, no emoji, no gradient or glow);
  do not dim benign or uncalled cards with `opacity` (it breaks contrast). Keep the classes the agent UI bridge counts
  (`.simple-finding-title`, `.simple-copy-signal`, `.simple-next-step`, `.simple-details`, `.technical-details`, `.marker-meta .tier-badge`).

Ancestry background (Context tab, `ContextPanel.svelte`): an optional per-profile select ("Not sure", European, African, East
Asian, South Asian, Latin American or mixed) stored as `ProfileContext.ancestry` (`''` or `EUR|AFR|EAS|SAS|AMR`,
`utils/ancestryGroup.ts`) in the existing local profile context. It is only the person's own choice: never infer it from
genotypes, never export it (export code picks profile-context fields by name; `reportBundleExport.test.ts` fails if it
appears), and it does not count as shareable context (`profileContextHasContent`). `summaryForReport(report, plan,
ancestry)` keys its per-report cache by group and passes it to the summary builder as `ancestry`, so every consumer
(`DashboardSummaryPanel`, `ReportView` exports, `PlanView`, `AiAssistantPanel`) must pass `ancestryGroupFor(profileContext.ancestry)`
or the tabs and exports would show different summaries (`ReportSummaryWiring.test.ts` pins this).

## Research evidence registry

- `research/evidence/*.jsonl` (sources, claims, retrievals, history) is the shared record of
  externally sourced facts used to promote markers, scores or format rules. See
  `research/README.md`. Another model's summary is never evidence: record it as
  `verification: "external"` until a claim is read from the source and marked `local`
  with a date, locator and verifier. Link each claim to its `retrieval_ids`; every
  verification change appends a row to `history.jsonl` (append-only: never edit or delete
  earlier rows; `check` compares against the committed copy). A claim read from
  image-only PDF pages must say so in `verifier` (rendered and read visually).
- Retrieved artifacts go in `research/artifacts/` (git-ignored, immutable once stored: do not
  re-fetch or overwrite them without need). Never commit full-text articles, vendor pages,
  manifests, score weights, or any research ZIP. Source terms keep three questions apart:
  `local_research`, `external_ai_review` and `redistributable`. `bundle --mode private`
  includes every artifact retained lawfully for internal research (unknown public terms do
  not exclude it) and refuses a destination that is not git-ignored; `--mode public` keeps
  only `redistributable: "yes"`. Check `external_ai_review` before uploading a private bundle
  to any third-party AI service.
- No genotype, sample or profile data in the registry (the checker rejects those keys).
- `research/evidence/models.jsonl` is the Tier 4 gate. Never mark a model `approved` by
  hand-waving: `check` enforces locally verified claims, ancestry applicability, harmonisation,
  calibration and a weights hash. No score code may ship for a model that is not approved.
- Fetch politely: honest user agent, low request rates with pauses, no parallel crawling,
  and no bulk mirroring. Stop at any CAPTCHA, challenge page, login, paywall, rate-limit
  response or explicit block; do not solve or evade them. Prefer official APIs, then plain
  HTTP, then an ordinary browser session. Check a retrieved page really holds the requested
  passage (not a challenge or abstract) before recording a claim.
- robots.txt (user decision, 2026-12-14): this is a low-volume personal research project, and
  robots.txt mainly targets large crawlers. Read it and prefer allowed paths, but a disallow
  rule does not by itself block targeted, rate-limited use of a public scientific API that
  the project needs (for example the PGS Catalog `/rest/` API, which its robots.txt disallows
  except the docs page). Record the path used in the retrieval. The stop conditions above
  still apply in full.
- Observation only (2026-12-13, not a judgement of the toolkit): in one benchmark, WebScraperToolkit's
  browser path ran a Cloudflare challenge click routine even with its stealth, fallback and retry
  options off, so it was not used for evidence collection. The methods that worked were plain HTTP,
  official APIs and an ordinary browser session. Never modify WebScraperToolkit from this repository.
  Details in `research/BENCHMARK_2026-12-13.md`.
- Promoting rows from a research dossier (lessons from the 2026-12-17 expansion): re-read every
  promoted rsID against live GWAS Catalog V2 before editing a pack if the dossier worked from the
  bulk release file; the partner study must be genome-wide significant (P <= 5e-8) for the stated
  trait, not a related trait (T4 versus free T4 in pregnancy, VTE versus pulmonary embolism, eGFR
  versus BUN all failed or needed relabelling). Compare the Catalog effect-allele frequency with
  the Ensembl population frequency and treat a mismatch as a possible flipped allele. A gene label
  must come from a retrieved Ensembl/VEP overlap, otherwise label the region. Do not add a row
  that is an r2 >= 0.9 proxy of an existing row (cross-reference it instead) and note partial
  overlap (r2 about 0.4 to 0.9) in the row text. Never leave internal coordination notes in
  shipped copy, and keep new plain-English text free of "you will" (`layperson.test.ts`).
  Reading level (user, 2026-12-18): text people see in the report must work for a reader at about a US grade 5-8.
  Say in plain words what a result is and why it matters to that person first, then keep the technical term
  (gene, drug, variant, "PGx") as support with a short explanation; medicine lines keep a plain "do not start, stop or
  change a medicine because of this alone". Applies to `layperson_translations.json`, the `layperson.ts` templates and
  the action lines in `actionability_guidance.json`, `activity_guardrails.json` and `condition_integrations.json`.
  `pgx.json` `report_copy` overrides translations at runtime, so edit both. Display-only label mapping for the
  Review-first rows lives in `plainReviewCopy.ts` (engine labels such as "Direction not established" must not change:
  the engine matches them). A reader-facing finding headline goes through `plainReviewHeadline` (the Review-first rows and the
  Simple marker card), which turns the generated "Higher in studies — <topic>" title into "<Topic>: higher in studies" within
  80 characters and never states more than the title did; `plainHeadlineFor` stays unchanged because the summary engine reads it. Lab names carry category keywords (`planActions`/engine derive the lab category from the
  name), so check the category after renaming one; `audit_directional_copy.mjs` rejects the noun "change" or
  "higher chance" in directional clauses (use "version"/"spot" and "risk").
  The "You:" line (`yourResult.ts`) must count the forward-strand allele exactly as `report.rs`
  (`forward_strand_effect_allele`) does; 142 pack markers are written on the opposite strand.
  Before adding a locus, list every Catalog record for the rsID without a trait filter: a variant whose
  allele moves several unrelated traits (INHBB rs17050272: urate, LDL, creatinine, eGFR) has no honest single-trait
  row, and a locus whose other phenotype is larger than the labelled one (RTEL1 rs6010620: glioma versus eczema)
  needs a disclosure design first. A lone discordant record is dismissed only with evidence that it is mislabelled
  (its reported frequency matches the other allele); otherwise the locus stays held. Check overlap with an existing
  row by Ensembl pairwise LD before adding a neighbouring SNP. A dossier's claim that a demotion or hold is needed
  is a lead: recount it against the Catalog first (TAS2R38 rows were dossier "no record" but have several).
  A record that contradicts a locus's direction is never deleted and never dropped because it is outnumbered. It is
  either quarantined as a suspected data-integrity error (evidence: the study's allele/direction disagrees with other
  studies at nearly every comparable locus, or its reported frequency matches the other allele) with the original
  record kept in the audit trail, or it is disclosed in the row text. Each dismissal is approved by the user per
  locus; an approval does not extend to the next locus. Quote carrier prevalence correctly: an allele frequency p
  gives 1-(1-p)^2 carriers under Hardy-Weinberg (0.68 gives about 0.90, not 0.68), and entering a common allele
  as `risk` labels most people, so common-allele rows with small effects are `trait`.

## Release verification

`release.yml` checks the tag against the version, then `verify-release.yml` verifies every updater signature
and launches, upgrades and uninstalls the packages. Publish a draft only when that run is green. It depends on
the startup log line and data layout checked by `scripts/release_smoke.mjs`; change them together. Both dbSNP
imports build in staging and replace `dbsnp.db` only on success.

## Required verification

Before broad exploration, inspect Git status, this file, `README.md`, and
`ARCHITECTURE.md`. Read local `MEMORY.md` when it exists; do not commit it.
Then read only the files relevant to the task. Preserve unrelated dirty
worktree changes.

For resource changes, run at minimum:

```text
pnpm run validate:packs
pnpm run audit:directional-copy
pnpm run audit:markers
pnpm run audit:resources
pnpm run audit:dna-fixtures
pnpm test
pnpm run check
pnpm run build
pnpm run cargo:test
git diff --check
```

For changes under `research/` or `scripts/research_evidence.py`, run
`python3 scripts/research_evidence.py check` and
`python3 -m unittest scripts.test_research_evidence`.

The dependency workflow is intentionally lock-free for local build testing:
direct dependencies use stable version ranges in `package.json`; npm/pnpm and
Cargo lockfiles must not be tracked or committed. The audit preserves existing
ignored local lockfiles. Rust validation/release commands must not use
`--locked`. Use `node ./scripts/pnpm_unlocked.mjs install` for frontend
dependency resolution; pnpm 12's resolver lock is kept in a temporary directory
outside the repository and removed on exit. Run
`node ./scripts/audit_reproducibility.mjs` when changing manifests or release
workflow; it checks version-range policy, untracked/ignored lockfiles, and
unlocked Cargo metadata. SvelteKit 3's current tooling requires TypeScript 6;
keep the TypeScript range within 6.x until the project explicitly migrates.

Validation-only tools (approved 2026-12-14: PharmCAT, pgsc_calc) are reference
cross-checks, not dependencies. Never vendor them, add them to `package.json` or
Cargo, or call them from the app. Run them only on the remote builder or a
throwaway environment with public (Genome in a Bottle, 1000 Genomes) or synthetic
data, never a private profile, and record each tool version and output hash in
the research evidence registry.

Personal, clinician, and AI exports are generated deterministically by the tool
(`reportAudienceExport.ts`, `reportBundleExport.ts`); they are not model output,
so enforce the relevance contract with tests (`exportInvariants.test.ts`), not a
runtime checker.
All printing goes through `utils/printDialog.ts`: `window.print()` is a promise on macOS (it needs
`core:webview:allow-print`), so await it and never restore on `afterprint`.
WebKit splits tall grid and flex boxes badly across pages: the full report print runs `utils/printFlow.ts` first
(restored with the rest of the screen). Check report layout changes by printing on macOS or Linux, not only Chromium. The clinician sheet words VCF
sources as sequencing. The only clinician export is the printable sheet
(`ClinicianPrintSheet.svelte`, mounted into its own `body` host by `clinicianPrint.ts` and kept
until the user is back in the app, because WebView2 returns from `print()` early). It renders
`clinicianSummary.ts` (review first, PGx coverage, follow-up for discussion, only
patient-reported context) and keeps lifestyle/food/supplement advice and machine assertion keys
out. Keyed `{#each}` blocks there must use keys that stay unique when two findings share an rsID
or two lines read the same: a duplicate key throws and replaces the app with the error page. Measure the sheet with
`pnpm run audit:clinician-print` (headless Chrome, Letter and A4; needs Chrome and
poppler's `pdfinfo`, otherwise it skips): empty 1 page, typical and heavy at most 2,
the extreme case at most 3, every capped table must print its overflow note, and
nothing may be cut silently. Change the page limits only on purpose. CI does not run
this audit, so run it after changing the sheet, its fixtures or the wording of a row
(a longer row once pushed the heavy case to 3 pages unnoticed). Chrome stands
in for WebView2; WKWebView and WebKitGTK print through other engines. The consultation chat
handoff (`aiExport.ts`) lists raw calls only for the findings it shows, labels
assistant replies as AI-generated text, and must not carry informal or
outdated model framing.

Food, supplement and activity recommendations are grouped into themes by
`recommendationThemes.ts` (curated concepts and plain copy in `recommendationThemeRules.ts`; type in
`recommendationThemes.types.ts`). The engine exposes `plan.diet.themes`, `plan.supplementThemes` and
`plan.activity.themes` next to the unchanged item lists. Invariant (property-tested): every
`recommendation_id` is in exactly one theme's `merged_recommendation_ids`, and a theme's genes, markers and
topics are the union of its members; two curated concepts never merge and an item no concept names never
joins a concept theme. The Plan tab (`planActions.ts`) renders one row per theme; the personal and AI Markdown
list themes, and `dna_analysis.json` carries `recommendations.themes` in addition to the full item lists.
Theme gene lists are cleaned (`cleanGeneSymbols`: marker gene fields can read "(A, B)" or "-"), activity
domains that give one piece of advice share a curated group (`ACTIVITY_CONCEPT_GROUPS`), every activity theme
in a group has its own summary, and examples are never clipped (only merged_names has the full list).
Theme copy is presentation only: never change scoring, evidence levels or gates there, and add a concept
only with plain, hedged wording (no dosage or diagnosis).
Every food concept has a plain food guide in `foodGuide.ts` (`FOOD_GUIDE`, `getFoodGuide(conceptId, polarity)`; limit
concepts are keyed `limit:<id>` because `dairy-and-lactose` is both a lean-in and a go-easy idea). A guide holds
everyday foods in at most 4 groups of at most 8 (plant, animal and budget options, leafy greens naming spinach, kale,
romaine, arugula and collard greens), one-line meanings for every technical word the concept copy uses, a plain reason,
`helps_with` areas and `watch_out` cautions (vitamin K and blood thinners, nut and seed allergy, grapefruit, iron,
alcohol, diabetes medicine). It is general nutrition, never a DNA result: no dose, no cure, prevention or treatment
claim. Add a food concept only with a guide; `foodGuide.test.ts` fails on a missing guide, an empty group, a term not
used or a technical word without a term, a long sentence, or a claim or dose. A themed food card gets `guide`,
`helps_with` and group-line `examples` ("Leafy greens: spinach, kale, ..."); the authored sentences stay in
`merged_names`. A fallback food theme (no curated concept) has no guide.
`specificity` rule (presentation only, evidence tiers untouched): a food theme is `specific` only when its concept
lists `definingGenes` in `recommendationThemeRules.ts` (a single-topic, well-studied finding: lactose, caffeine,
alcohol, iron, folate and B12, omega-3, calcium and vitamin D, uric acid) AND the theme's cleaned basis genes include
one of them AND the theme's evidence is at least "Moderate evidence" (tier B; early or limited evidence is `general`
even with a defining gene); everything else, including fiber, protein, olive oil and nuts, sugary drinks, refined carbs and every
fallback theme, is `general`. Verify any gene you add against the marker packs and the recommendation rules first.
`cleanGeneSymbols` also drops chromosome bands such as 1P36, 21Q22 and 2Q14.

"Your summary" (`reportSummary.ts`, contract `reportSummary.types.ts`, rules as data in `reportSummaryRules.ts`,
story in `reportSummaryNarrative.ts`) ranks the engine's existing findings with fixed rules; no AI model decides
rank, and it never changes scoring, tiers, confirmation flags or gates. It reads every reviewable finding
(`plan.reviewableFindings`, the uncapped list behind `topFindings`), so a medicine-heavy top nine cannot hide personal
findings. Rules (`RANKING_RULES_PLAIN`): a result counts only with tier A or B evidence, a risk direction and a stated direction
(a genuinely clinical result needs no stated direction). Trait-only results never count, chosen by field: a blood-group
topic, a trait-only interpretation class, or no risk direction. `confirm-first` is only for clinical results
(`clinically_actionable_variant`, `carrier_possibility` or a confirmed/carrier clinical state). A marker the pack flags
"needs confirmation" without a clinical class is NOT hidden by default: `isConditionRisk` (in `reportSummary.ts`, words in
`reportSummaryRules.ts`) shows it as a personal risk, with the plain sentence "This result still needs confirming before it
means anything for you" in `why` and a "ask your doctor how to confirm" next step, only when it has a risk direction, a
non-lifestyle topic, no trait class, no behaviour or addiction word (nicotine, alcohol, caffeine, cravings and so on) in its title
or condition labels, and a health-condition word or a named condition in them; everything else flagged stays in the Report. A
title that is only a group label such as "see the exact result" also stays in the Report. Order is kind (confirm-first,
personal-risk, habit), then SIGNAL SIZE (`signal_size` from the finding's `severity_class`: high_risk larger, moderate_risk
moderate, else smaller; a merged concern takes its largest; ONE exception: a clinically flagged row (`confirmation_required`, which reads
as smaller) whose pack row carries the curator flag `effect_magnitude: "large"` at evidence tier A or B is larger once the person carries the
copies its own row names, from the table `LARGER_BY_COPY_COUNT` in `reportSummaryRules.ts` (HFE C282Y two copies, prothrombin G20210A and
Factor V Leiden one). `report.rs` passes the flag through unchanged on the link (`effect_magnitude`, never read by scoring), the engine sets
`TopFinding.larger_by_copy_count` through `largerByCopyCount`, and the card stays a "needs confirming" card, never a diagnosis. A `large`
row that is not in the table is never promoted (fail closed), so a new `large` and flagged row needs a reviewed entry
(`reportSummary.accuracy.realPath.test.ts` compares the table with the shipped packs and each row's checked effect evidence; PTPN22 is
`large` but not clinically flagged, LPA and APOE e4 are not `large`, so none is promoted), then evidence, then independent marker count, then id, so
severity is never outvoted by marker count and shuffled input gives the same output. The size only orders results that
already passed the tier A or B gate, and `ranking_reason` names it only when it decided the place. Never change this order
without a test that a strong many-marker smaller-signal concern stays below a moderate-evidence larger-signal one. Every concern
has `needs_clinician: true` (all results are probable or potential tendencies worth reviewing with a doctor; the narrative says
so once, cards stay short); the UI tells "check first" cards apart by `kind`. Medicine means a pharmacogenomics topic, one of the
engine's NAMED medicine groups, a drug or drug class named in the finding's OWN title or variant name (`MEDICINE_OWN_TITLE_NAMES`: never
its gene or condition labels, and without the broad HLA-drug-safety words, so the cancer pack's TPMT thiopurine rows are medicine notes
and never ranked), or a dose or sensitivity direction with a named drug; the gene-named fallback group
`clinical-medication:<gene>` and the "Medication safety check" reason also tag non-drug results and must never make a medicine.
Medicine results never take a ranked slot: the top three go to `ReportSummary.medicine_notes` (named high-stakes medicines and
larger signals first, then size, evidence, markers, id), each saying it only matters if you take or are offered the named medicine
(never "this medicine" without a name, never a personal risk, never a dose), with a short next step; the shared "do not start,
stop or change a medicine on your own" line and one sentence about the medicine list are said once in the narrative. A habit
never outranks a personal risk; results for one condition and direction merge (the direction is compared as higher or lower, and the subject is read from the condition label or the title's claim with the odds/risk wording removed, `subjectKeyOf`, so "atrial fibrillation odds" and "atrial fibrillation risk" are one card); at most two concerns per body area (a skipped one
yields only to the same kind at most one size step smaller and one evidence step weaker; confirm-first is never skipped); at
most five ranked concerns shown, the rest counted in `more_concerns_count`, never padded. Food picks (eat 6, limit 5) sort
specific before general, then evidence, marker count, id; a theme is `specific` only with a defining gene AND at least moderate
evidence (`themeSpecificity`); a lens (`LENS_RULES`) shows only when two food themes help its goal and a non-medicine concern
matches. Wording lives in `reportSummaryWording.ts`: the headline starts from `plainReviewHeadline` (subject first, direction after
it), reads the claim out of a cut-off "was associated with ..." title, moves a gene-first label to a bracket at the end
("Higher diabetes odds in studies (SLC30A8)"), keeps a slash gene such as CDKN2A/B whole (`displayGenes`, because
`cleanGeneSymbols` drops the "B"; it shows real gene symbols only: "Catalog", LINC/LOC/RN7S names and, inside a compound catalog label,
pseudogene names are dropped when a real symbol shares the label, a label with none names its region, "10q21 region", and a label made
only of noise symbols with no band ("LINC01808 - CISD1P1") is "a region with no named gene" (`GENE_POOR_REGION_LABEL`, never printed as a bracketed
gene); display only, grouping keys still use `cleanGeneSymbols`), spells out T2D and BMI, and falls back to condition, topic, area, then the fixed kind headline;
the headline of a merged card lists up to three real gene symbols of the whole card, the lead first ("Higher atrial fibrillation odds in studies (KCNN3, TBX5)"), and only the lead gene when there are more. The sub-line `why` ADDS to the headline and never repeats it (`riskWhy` in `reportSummaryWording.ts`; the At a glance list shows only its first sentence): for a personal-risk or habit card the first applicable of "N spots in your DNA are linked to this", "Which way it points depends on your exact result" (vague cards), "Most people carry this version." or "Area of health: ..." (left out when the headline already names the area), then one sentence on what the pack's effect size means for the odds (smaller "nudges the odds up a little", moderate "by a moderate amount", larger "the shift is larger"; always "does not decide the outcome"); a confirm-first card says a doctor or lab must confirm it first; a medicine card or a card that names nothing keeps the finding's own plain sentence or the fixed template. Never the phrase "the condition this marker is studied for". `ranking_reason` is plain sentence case ("A health tendency with moderate evidence and 2 DNA spots. ...", no "pack", "marker" or "signal size").
A headline never ends in "direction depends on the result" or "effect varies by situation" (`withoutVagueTail`): it keeps
the subject and "which way it points depends on your exact result" lives only in `why`. Area words come from the topic id
through `PLAIN_BY_TOPIC` in `reportSummaryRules.ts` (lower-case plain words, one entry per taxonomy, discovery and
`AREA_BY_TOPIC` id, checked by `reportSummaryPolish.test.ts`; add an entry with any new topic) and only an unmapped topic falls
back to its section label with the jargon translated; a pack section name such as "Allergy, Atopy & Mast-Cell Context" is never
shown raw. A "compare this signal with ..." next step is not advice (`isEmptyAdvice`): it is replaced by the topic's concrete
step (a blood sugar test, cholesterol and blood pressure, allergy testing arranged by a doctor) or "Ask your doctor which test
or check fits this result.". The narrative says each idea once ("point the same way" only there, never on a card).
Selection rules (`SELECTION_RULES`, `SELECTION_RULES_PLAIN`, helpers in `reportSummarySelection.ts`) decide which qualifying personal-risk and
habit cards may fill a slot and in what order; they never decide whether a result exists and never change a tier, `impact`, flag or gate.
Inputs are optional pack data read through `TopFinding.selection_markers` (copy count, the row's `effect_allele_frequency`, a comparable
curated odds ratio, the curator `large` flag, European-only evidence text; the engine emits it only when some marker has such data, and a
finding without it is "unknown"): (a) typical-person gate: a card is ranked only if some carried marker has `copies - 2p >= 0.5`, p being the
frequency in the person's `ancestry` group (the AVERAGE of the listed groups when none is chosen, never EUR assumed); (b) effect-size floor: a
marker whose checked per-copy or one-copy curated OR (measure OR, `primary_source_checked`, own allele, above 1, no "more_than", not recessive,
never a GWAS Catalog median) is below 1.2 does not count; a marker must pass both together. A merged concern is built only from the findings
that pass (a typical or small-effect marker lends it neither marker count, evidence nor lead; the full report still lists every marker), and
when none pass the group is ONE card that is not offered a slot. A marker with no frequency or no usable OR is never held back. A card that
is not offered a slot stays in `more_concerns_count` and the full report,
fewer than five is shown as fewer (never padded), and a confirm-first, flagged ("needs confirmation"), `larger_by_copy_count`, curator-`large`
or high-risk card is NEVER gated. (c) Among personal-risk cards of one size the order is excess copies x ln(OR) (rows with both a frequency and
an OR first, then the old order): ORDERING ONLY, not a risk estimate or polygenic score; never display, export or word any number from it and
never add one to the summary types. (d) "Most people carry this version." is added once to `why` when the lead marker's frequency in the
person's group is 0.5 or more; (e) "Most of the studies behind this were in people of European ancestry." only when the person chose a non-EUR
group and the lead row's OWN evidence text (study populations, source names and notes) names European ancestry only (`studiesEuropeanOnly`, fails
closed on any other or mixed ancestry word). `ancestry?: 'EUR'|'AFR'|'EAS'|'SAS'|'AMR'|null` on `ReportSummaryInput` is the person's own choice,
never guessed from DNA, and must be part of the summary cache key. Change a threshold only in `reportSummaryRules.ts` with a stated reason and
a synthetic-population check; pin changes in `reportSummary.selection.test.ts` and `reportSummary.selection.realPath.test.ts`.
Findings merge into one concern when they share a gene, a plain condition and direction, or a body-area topic, direction and the
same advice sentence (this last needs the real copy resolver). Pin any headline, `why`, flagged-result or severity change with a
test that runs real pack markers through `deriveActionablePlan` and the real resolver (`reportSummary.realPath.test.ts`), because
hand-written titles hide this class of bug. Copy reuses the
existing plain fields, falls back to fixed templates, drops any text shaped like a genotype, and stays at grade 5 to 8
(sentences under about 28 words). Change the policy only in `reportSummaryRules.ts` with a stated reason, and keep
`reportSummary.test.ts` (synthetic findings only) passing.

Every export classifies markers with `exportTiers.ts` (notable, quiet,
not_evaluated, no_data) and gives full detail only to notable findings;
unscored and absent markers are counted (and listed by ID where a model can use
them), never printed as filler blocks. Count distinct markers, not pack
assertions, and check `no_data` before the generic "interpretation not
allowed" case, since an absent marker has both. Markdown lists at most the
capped, evidence-first references per finding (`reportReferenceScope.ts`) and a
source index of only what the document cites; JSON keeps every reference the
emitted content cites. Within notable findings, a full card goes only to those that ask for attention;
common or context-dependent variants (`isContextOnlyMarker`: severity
`context_dependent` or `trait` without a confirmation request) are one table row
(clinician, AI) or one line per area (personal), and identical lay wording is
printed once with its genes listed. A ClinGen disease label never becomes the
condition of a medicine-response marker or a common GWAS locus
(`isMedicineResponseMarker`, `isCommonAssociationMarker` in
`findingSemantics.ts`). Personal reports stay compact and plain: no raw
enums, accession dumps, placeholder rows, or count-only ClinVar labels. When
changing an export, run it on a real authorized profile (not only fixtures)
and read the output; fixtures hid every defect found in the 2026-11-26 audit.
A debug binary resolves its data folder beside itself, so run MCP tools with
`GENOMICS_DATA_DIR` set; `audit:mcp` now defaults to the repository's
`App/Data`, and the audit's report step must be pinned to an authorized sample
with `GENOMICS_MCP_SAMPLE_ID`.

AI and clinician technical handoffs always include the exact raw calls used by
their findings; the deprecated profile export toggles must not be reintroduced
as suppression controls. Connected AI Chat includes raw calls for the findings
selected by its persisted context mode and must disclose the destination when
the Ollama endpoint is remote or when the ChatGPT plan provider is selected
(OpenAI `api.openai.com`). ChatGPT uses browser OAuth + PKCE with no client
secret and no API key; tokens stay in the OS credential manager and never
enter the webview. Do not invent ChatGPT env secrets for release. Session context mode is persisted with chat
history so reopening a session cannot silently change its genotype scope.

The ranked `ReportSummary` (`reportSummary.types.ts`, "Your summary") is the backbone of Ask AI and the exports, so
nobody pastes a raw marker dump into a chatbot to learn what matters. `summary?` is optional on `buildSystemPrompt`,
`getDynamicQuestions`, `buildConsultationPack` and `ReportExportOptions` (read by `buildReportAudienceMarkdown`,
`buildReportBundleFiles`, `buildAiReviewJson`); shared rendering and the model rules live in `rankedSummaryContext.ts`
(not in the mirrored `ai_prompt_policy.json`). The ranked block leads the context and the token budget never trims it
(only the marker pool shrinks); the model must treat its order as authoritative and never re-rank, upgrade confidence,
diagnose, or give doses or medicine changes, and the existing safety wording stays. AI JSON gets a top-level
`ranked_summary`; personal Markdown opens with "Your summary"; AI Markdown carries the block first; the clinician
handoff and print sheet ignore it (no food advice). No summary means byte-for-byte unchanged output. Optional
`medicine_notes` are listed apart (personal Markdown "Before you take a medicine", AI `medicine_notes` with no rank), never
ranked and never a personal risk; optional `signal_size` is shown in plain words and never as a chance; both fields may be
absent. Every concern is "probable, nothing guaranteed, worth reviewing with a clinician" (`needs_clinician` is true for all),
so the firm "a clinician or lab test needs to confirm this first" line follows `kind` (confirm-first, medicine), not
`needs_clinician`. The model rules say plainly that nothing is guaranteed and never to give a dose or change a medicine; a
summary that ranked nothing is stated as such, never rendered as silence. Unit tests use the hand-written
`rankedSummaryTestFixture.ts`; `rankedSummary.exports.realPath.test.ts` runs real pack markers through `summaryForReport`
and EVERY export and Ask AI path (and prints the rendered text to the test log), so extend it when an export gains a field. Reader-facing titles in the personal export and the AI `simple_impact` go through `plainReviewHeadline`, never the raw "Higher in studies — ..." `plain_title`; that test fails on a raw lead-in in any export.

Ask AI layout (design round 2026-12-19, guarded by `components/ai/askAiLayout.styles.test.ts`): the shell
(`.ai-consultation-container`, `ai-assistant-panel.css`) takes the height the main column has left, so the page does not
scroll for the chat; only `.chat-box` scrolls and the `.chat-dock` (privacy line, then the composer) is pinned below it and
never moved into the scroll area. The history rail is about 260px, collapsible, `inert` when collapsed, starts collapsed
below 1100px and floats over a narrow shell. The suggested questions are a card grid whose columns follow the chat column
width (`@container ai-chat`: 1, 2 at 700px, 3 at 1040px). The privacy disclosure (including that selected findings and raw
genotype calls leave the device on a remote or cloud route) is ONE neutral line in `ChatPrivacyLine.svelte` above the
composer with "Change" to the model settings; the ChatGPT plan line merges into it, and the technical context line (counts,
tokens, omitted findings) shows only behind its "Details" control. Do not bring back an amber box, a second plan strip or
a context banner. The rail labels consultations through `utils/consultationLabel.ts` (date and time first, then the first
question) because auto-titles are identical; stored titles are never rewritten. The Ask AI sheets use only `--ds-*` type
tokens and theme variables (the guard test fails on raw colours, gradients and ad-hoc font sizes). Loading, error and
no-model states live in `WelcomeChat.svelte` (`modelsLoading`/`modelError` from the panel) and the connection-error
card in `ChatMessages.svelte`, which keys on the "Error connecting to AI:" text the send path writes. Presentation only:
what is sent to the model is unchanged.

GRCh37 and explicit GRCh38 imports are supported under the parser's
1-based-inclusive contract. GRCh37 sources map forward when the local chain is
available; GRCh38 sources retain their source coordinates and use validated
inverse mapping for GRCh37 when available, leaving unmapped values explicit.

For report/sidebar or other desktop UI changes, also run `pnpm run audit:tauri-ui`
while the Tauri window is running. The audit discovers `http://127.0.0.1:<port>`
from the user-only runtime endpoint file (or `GENOMICS_AGENT_UI_URL` if that URL
is loopback). Do not use `localhost` or guess port 17321. The debug bridge
requires a session token for `/ui/*`; use
`GENOMICS_AGENT_UI_ALLOW_UNAUTHENTICATED=1` only for disposable debug QA.
To exercise the narrow responsive layout, run
`GENOMICS_TAURI_AUDIT_WIDTH=640 GENOMICS_TAURI_AUDIT_HEIGHT=720 pnpm run audit:tauri-ui`;
the audit opens and closes **Data controls** before checking sidebar profile
labels when the mobile layout hides the sidebar.
Stop `tauri:dev` before running `pnpm test`, `pnpm run check`, or
`pnpm run build`, since SvelteKit sync/build output can trigger transient
HMR/IPC reloads in the live window. Restart Tauri afterward for the native UI
audit.

The fixture audit is read-only and must not emit or persist raw genotype values.
Report source/runtime drift, unverified external behavior, warnings, and
remaining coverage limits explicitly. Update the docs for externally
visible behavior. Keep `README.md` short (about 120 lines, user 2026-12-28):
feature detail and limits go in `docs/features.md`, workflow detail in
`docs/usage/README.md`. Screenshots come from `scripts/capture_readme_screenshots.mjs`
with the synthetic example only. After file-layout changes, regenerate `ARCHITECTURE.md`.
Write a concise handoff to local `MEMORY.md` after meaningful work.
GitHub pull requests and `master` pushes must pass `.github/workflows/ci.yml`.
The Windows downloader contract runs the Rust unit tests on the Windows CI
runner. Tauri embeds its Common Controls v6 manifest for Tauri-linked test
executables; do not add another global `/MANIFESTINPUT` with `RUSTFLAGS`, since
it duplicates the embedded manifest resource. If Tauri's test-manifest behavior
changes, inspect the generated resource and verify the Windows lane before
changing this boundary. Cargo's `rustc-link-arg-tests` applies to integration-
test targets, not in-module unit tests.
Tagged `v*` publishes reuse that gate, then draft signed desktop installers
and `latest.json` for in-app updates. Never commit the updater private key;
GitHub secrets `TAURI_SIGNING_PRIVATE_KEY` and
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` sign release artifacts.
