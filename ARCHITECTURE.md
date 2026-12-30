# Architecture

Inventory of **non-gitignored** toolkit files (git-tracked plus local
untracked files that are not ignored). Local-only paths are omitted:
`MEMORY.md`, raw DNA, reports, `.env`, `App/`, `builds/`, and other gitignored data.

- Files: **1140**
- Total size: **40.0 MB** (41,974,368 bytes)
- Text lines (non-binary): **485,960**
- Directories: **89**

Sizes are on-disk bytes. Line counts are newline-based. Binary icons show `—`.
Use `docs/` for how to run the app. Regenerate with `python3 ./scripts/generate_architecture.py`.

## Directories

- [`(repository root)`](#repository-root) — 21 files, 489.3 KB
- [`.cursor/skills/connections-vector-providers`](#.cursor-skills-connections-vector-providers) — 2 files, 7.2 KB
- [`.cursor/skills/linux-portable-ui-refresh`](#.cursor-skills-linux-portable-ui-refresh) — 1 files, 4.1 KB
- [`.cursor/skills/tauri-ui-visual-capture`](#.cursor-skills-tauri-ui-visual-capture) — 1 files, 2.9 KB
- [`.cursor/skills/vector-research-sweep-qa`](#.cursor-skills-vector-research-sweep-qa) — 1 files, 5.3 KB
- [`.github/workflows`](#.github-workflows) — 4 files, 19.8 KB
- [`.vscode`](#.vscode) — 2 files, 168 B
- [`docker`](#docker) — 4 files, 5.9 KB
- [`docs`](#docs) — 3 files, 17.9 KB
- [`docs/ai-chat`](#docs-ai-chat) — 1 files, 6.5 KB
- [`docs/build`](#docs-build) — 1 files, 7.9 KB
- [`docs/development`](#docs-development) — 1 files, 13.0 KB
- [`docs/images`](#docs-images) — 10 files, 1.6 MB
- [`docs/mcp`](#docs-mcp) — 1 files, 5.5 KB
- [`docs/superpowers/specs`](#docs-superpowers-specs) — 14 files, 1.9 MB
- [`docs/usage`](#docs-usage) — 1 files, 37.9 KB
- [`reference_files`](#reference_files) — 3 files, 7.4 MB
- [`research`](#research) — 2 files, 11.2 KB
- [`research/evidence`](#research-evidence) — 5 files, 2.4 MB
- [`scripts`](#scripts) — 69 files, 747.6 KB
- [`scripts/lib`](#scripts-lib) — 11 files, 53.6 KB
- [`scripts/remote_build`](#scripts-remote_build) — 17 files, 88.5 KB
- [`src`](#src) — 1 files, 817 B
- [`src-tauri`](#src-tauri) — 6 files, 5.4 KB
- [`src-tauri/App/Data/marker-packs`](#src-tauri-app-data-marker-packs) — 58 files, 5.8 MB
- [`src-tauri/capabilities`](#src-tauri-capabilities) — 1 files, 317 B
- [`src-tauri/dev-bins`](#src-tauri-dev-bins) — 1 files, 800 B
- [`src-tauri/dev-bins/src`](#src-tauri-dev-bins-src) — 3 files, 7.3 KB
- [`src-tauri/dmg`](#src-tauri-dmg) — 1 files, 4.8 KB
- [`src-tauri/icons`](#src-tauri-icons) — 17 files, 3.0 MB
- [`src-tauri/icons/android/mipmap-anydpi-v26`](#src-tauri-icons-android-mipmap-anydpi-v26) — 1 files, 261 B
- [`src-tauri/icons/android/mipmap-hdpi`](#src-tauri-icons-android-mipmap-hdpi) — 3 files, 49.5 KB
- [`src-tauri/icons/android/mipmap-mdpi`](#src-tauri-icons-android-mipmap-mdpi) — 3 files, 29.0 KB
- [`src-tauri/icons/android/mipmap-xhdpi`](#src-tauri-icons-android-mipmap-xhdpi) — 3 files, 93.1 KB
- [`src-tauri/icons/android/mipmap-xxhdpi`](#src-tauri-icons-android-mipmap-xxhdpi) — 3 files, 189.6 KB
- [`src-tauri/icons/android/mipmap-xxxhdpi`](#src-tauri-icons-android-mipmap-xxxhdpi) — 3 files, 321.1 KB
- [`src-tauri/icons/android/values`](#src-tauri-icons-android-values) — 1 files, 115 B
- [`src-tauri/icons/ios`](#src-tauri-icons-ios) — 18 files, 1.4 MB
- [`src-tauri/linux`](#src-tauri-linux) — 2 files, 949 B
- [`src-tauri/src`](#src-tauri-src) — 40 files, 1.3 MB
- [`src-tauri/src/offline`](#src-tauri-src-offline) — 25 files, 676.9 KB
- [`src-tauri/src/report`](#src-tauri-src-report) — 2 files, 86.6 KB
- [`src-tauri/src/research`](#src-tauri-src-research) — 25 files, 411.3 KB
- [`src-tauri/src/research/evidence`](#src-tauri-src-research-evidence) — 22 files, 234.5 KB
- [`src-tauri/src/research/gnomad`](#src-tauri-src-research-gnomad) — 17 files, 156.5 KB
- [`src-tauri/src/research/vector_store`](#src-tauri-src-research-vector_store) — 4 files, 68.6 KB
- [`src-tauri/testdata`](#src-tauri-testdata) — 5 files, 14.3 KB
- [`src-tauri/testdata/pack_update`](#src-tauri-testdata-pack_update) — 2 files, 846 B
- [`src-tauri/testdata/pack_update/bundle`](#src-tauri-testdata-pack_update-bundle) — 4 files, 2.7 KB
- [`src-tauri/testdata/pack_update/src`](#src-tauri-testdata-pack_update-src) — 2 files, 1.9 KB
- [`src-tauri/tests`](#src-tauri-tests) — 1 files, 4.9 KB
- [`src-tauri/windows`](#src-tauri-windows) — 1 files, 3.7 KB
- [`src/lib/api`](#src-lib-api) — 4 files, 52.1 KB
- [`src/lib/components/agent`](#src-lib-components-agent) — 7 files, 64.8 KB
- [`src/lib/components/ai`](#src-lib-components-ai) — 18 files, 127.1 KB
- [`src/lib/components/ai/evidence`](#src-lib-components-ai-evidence) — 20 files, 103.2 KB
- [`src/lib/components/ai/settings`](#src-lib-components-ai-settings) — 9 files, 66.4 KB
- [`src/lib/components/common`](#src-lib-components-common) — 25 files, 129.2 KB
- [`src/lib/components/common/bootstrap`](#src-lib-components-common-bootstrap) — 7 files, 27.6 KB
- [`src/lib/components/common/loading`](#src-lib-components-common-loading) — 9 files, 24.8 KB
- [`src/lib/components/context`](#src-lib-components-context) — 3 files, 27.0 KB
- [`src/lib/components/databases`](#src-lib-components-databases) — 3 files, 14.4 KB
- [`src/lib/components/discovery`](#src-lib-components-discovery) — 1 files, 14.8 KB
- [`src/lib/components/genome`](#src-lib-components-genome) — 2 files, 25.0 KB
- [`src/lib/components/import`](#src-lib-components-import) — 1 files, 4.5 KB
- [`src/lib/components/layout`](#src-lib-components-layout) — 5 files, 18.3 KB
- [`src/lib/components/legal`](#src-lib-components-legal) — 2 files, 5.3 KB
- [`src/lib/components/mcp`](#src-lib-components-mcp) — 3 files, 26.5 KB
- [`src/lib/components/report`](#src-lib-components-report) — 76 files, 664.2 KB
- [`src/lib/components/research`](#src-lib-components-research) — 21 files, 156.3 KB
- [`src/lib/components/samples`](#src-lib-components-samples) — 3 files, 14.8 KB
- [`src/lib/components/search`](#src-lib-components-search) — 3 files, 26.8 KB
- [`src/lib/components/settings`](#src-lib-components-settings) — 8 files, 70.0 KB
- [`src/lib/components/sidebar`](#src-lib-components-sidebar) — 20 files, 258.3 KB
- [`src/lib/constants`](#src-lib-constants) — 3 files, 2.6 KB
- [`src/lib/dev`](#src-lib-dev) — 4 files, 39.1 KB
- [`src/lib/marker-packs`](#src-lib-marker-packs) — 58 files, 5.8 MB
- [`src/lib/research`](#src-lib-research) — 4 files, 13.8 KB
- [`src/lib/stores`](#src-lib-stores) — 1 files, 6.9 KB
- [`src/lib/styles`](#src-lib-styles) — 28 files, 322.0 KB
- [`src/lib/styles/components`](#src-lib-styles-components) — 73 files, 397.6 KB
- [`src/lib/types`](#src-lib-types) — 4 files, 58.9 KB
- [`src/lib/utils`](#src-lib-utils) — 253 files, 2.4 MB
- [`src/routes`](#src-routes) — 2 files, 62.4 KB
- [`src/routes/__helix-preview`](#src-routes-__helix-preview) — 1 files, 6.4 KB
- [`src/routes/__loading-lab`](#src-routes-__loading-lab) — 2 files, 3.1 KB
- [`src/routes/__summary-preview`](#src-routes-__summary-preview) — 1 files, 6.1 KB
- [`src/routes/__themes-preview`](#src-routes-__themes-preview) — 1 files, 5.2 KB
- [`static`](#static) — 5 files, 353.0 KB

## `(repository root)`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `.env.example` | 2.2 KB | 86 | Documented env keys; copy to local `.env`, never commit secrets. |
| `.gitattributes` | 143 B | 2 | Tracked file `.gitattributes`. |
| `.gitignore` | 2.2 KB | 113 | Ignore rules for DNA, reports, builds, env, and local memory. |
| `.npmrc` | 92 B | 3 | pnpm peer-dependency compatibility settings for SvelteKit 3. |
| `AGENTS.md` | 117.4 KB | 1,225 | Repo-local agent rules: packs, privacy, and validation gates. |
| `ARCHITECTURE.md` | 137.8 KB | 1,690 | Non-gitignored file map with sizes, line counts, and one-line roles. |
| `CHANGELOG.md` | 100.9 KB | 320 | Tracked file `CHANGELOG.md`. |
| `CITATION.cff` | 1.1 KB | 37 | Citation File Format 1.2 so GitHub shows Cite this repository. |
| `CLAUDE.md` | 2.4 KB | 55 | Tracked file `CLAUDE.md`. |
| `compile_instructions.md` | 3.1 KB | 97 | Tracked file `compile_instructions.md`. |
| `LICENSE` | 4.5 KB | 133 | Tracked file `LICENSE`. |
| `package.json` | 5.8 KB | 125 | Frontend package manifest and npm/pnpm scripts. |
| `paths.md` | 9.7 KB | 168 | Internal research-agent pathway map. |
| `plan.md` | 1.2 KB | 19 | Legacy enhancement checklist kept in the tree. |
| `pnpm-workspace.yaml` | 832 B | 23 | pnpm workspace definition. |
| `README.md` | 5.1 KB | 105 | GitHub-facing product page, kept short: screenshots, install, getting started, privacy. |
| `TASKS.md` | 87.1 KB | 1,062 | Tracked file `TASKS.md`. |
| `tsconfig.json` | 754 B | 21 | TypeScript compiler options for the Svelte app. |
| `vite.config.js` | 3.3 KB | 105 | Vite bundler config for the Tauri webview. |
| `vitest.config.ts` | 399 B | 11 | Vitest test runner config. |
| `walkthrough.md` | 3.3 KB | 31 | Internal notes on config loading and sweep UI safeguards. |

## `.cursor/skills/connections-vector-providers`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `reference.md` | 2.6 KB | 59 | Vector-store adapter dispatch notes for Connections providers. |
| `SKILL.md` | 4.5 KB | 92 | Genomics Caddy Advanced → Connections and multi-provider vector DB conventions (Qdrant, Pinecone, Chroma, Weaviate), Ollama model install/update-all, and research dense-path…. |

## `.cursor/skills/linux-portable-ui-refresh`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `SKILL.md` | 4.1 KB | 100 | Genomics Caddy Linux portable UI refresh: refresh the matching FreeDesktop launcher and DNA icon, clear WebKit/CacheStorage/GPU caches, verify splash/report assets, and relaunch…. |

## `.cursor/skills/tauri-ui-visual-capture`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `SKILL.md` | 2.9 KB | 64 | Genomics Caddy visual QA: relaunch the Tauri debug app, capture a timed series of window PNGs through the loopback agent UI bridge (/ui/capture), and tile them into a contact…. |

## `.cursor/skills/vector-research-sweep-qa`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `SKILL.md` | 5.3 KB | 118 | Genomics Caddy Vector Research sweep QA: start/pause/resume/cancel races, agent UI bridge (dynamic 127.0.0.1 port), SQLite research_jobs assertions, and known cancel wind-down…. |

## `.github/workflows`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ci.yml` | 4.2 KB | 153 | PR and master Validate workflow, including updater-config audit. |
| `publish-packs.yml` | 2.8 KB | 74 | GitHub Actions workflow. |
| `release.yml` | 7.9 KB | 224 | Tag publish: signed installers and latest.json for in-app updates. |
| `verify-release.yml` | 4.9 KB | 137 | GitHub Actions workflow. |

## `.vscode`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `extensions.json` | 127 B | 7 | Recommended VS Code / Cursor extensions. |
| `settings.json` | 41 B | 3 | Shared editor settings for this workspace. |

## `docker`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `docker-compose.yml` | 1.6 KB | 53 | Compose service for the sweep worker. |
| `Dockerfile` | 1.6 KB | 45 | Image for the headless sweep worker. |
| `nginx.conf` | 489 B | 19 | Optional nginx config for a static UI container. |
| `README.md` | 2.2 KB | 62 | Headless sweep worker and optional static UI container. |

## `docs`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `choosing-a-test.md` | 2.4 KB | 33 | DNA test types, approximate prices, and what each can find. |
| `features.md` | 14.0 KB | 219 | What the app does, how findings are stated, and their limits. |
| `README.md` | 1.6 KB | 26 | Index of operator docs for humans and agents. |

## `docs/ai-chat`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `README.md` | 6.5 KB | 154 | Ollama, vector connections, chat, and evidence workbench. |

## `docs/build`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `README.md` | 7.9 KB | 193 | Release builds, Linux launcher, remote compile, Docker. |

## `docs/development`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `README.md` | 13.0 KB | 231 | Tests, audits, layout, and lock-free install. |

## `docs/images`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `github-social-preview.png` | 95.3 KB | — | 1280×640 GitHub social-preview master (upload in repo Settings). |
| `readme-databases-dark.png` | 145.8 KB | — | Tracked file `readme-databases-dark.png`. |
| `readme-databases-light.png` | 145.9 KB | — | Tracked file `readme-databases-light.png`. |
| `readme-databases.webp` | 133.2 KB | — | README animated Dark/Light shot of the Databases page. |
| `readme-health-dark.png` | 208.1 KB | — | Tracked file `readme-health-dark.png`. |
| `readme-health-light.png` | 211.1 KB | — | Tracked file `readme-health-light.png`. |
| `readme-health.webp` | 183.0 KB | — | README animated Dark/Light shot of the Health & medicines view. |
| `readme-report-simple-dark.png` | 171.8 KB | — | Tracked file `readme-report-simple-dark.png`. |
| `readme-report-simple-light.png` | 173.1 KB | — | Tracked file `readme-report-simple-light.png`. |
| `readme-report-simple.webp` | 162.9 KB | — | README animated Dark/Light shot of the Report overview. |

## `docs/mcp`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `README.md` | 5.5 KB | 175 | MCP server flags, client configs, and tool catalog. |

## `docs/superpowers/specs`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `2026-09-18-portable-data-license-design.md` | 5.6 KB | 136 | Tracked file `2026-09-18-portable-data-license-design.md`. |
| `2026-12-13-product-vision-architecture-review.md` | 64.6 KB | 772 | Tracked file `2026-12-13-product-vision-architecture-review.md`. |
| `2026-12-14-array-manifest-coverage.md` | 29.2 KB | 509 | Tracked file `2026-12-14-array-manifest-coverage.md`. |
| `2026-12-14-eligibility-worklist-triage.md` | 23.7 KB | 245 | Tracked file `2026-12-14-eligibility-worklist-triage.md`. |
| `2026-12-14-p3-allele-fix-evidence.md` | 121.9 KB | 381 | Tracked file `2026-12-14-p3-allele-fix-evidence.md`. |
| `2026-12-14-phase2-evidence-findings.md` | 10.7 KB | 189 | Tracked file `2026-12-14-phase2-evidence-findings.md`. |
| `2026-12-15-expansion-hormone-immune-thyroid.md` | 324.1 KB | 2,923 | Tracked file `2026-12-15-expansion-hormone-immune-thyroid.md`. |
| `2026-12-15-expansion-metabolic-cardio-kidney.md` | 376.2 KB | 3,591 | Tracked file `2026-12-15-expansion-metabolic-cardio-kidney.md`. |
| `2026-12-15-expansion-neuro-sleep-pain.md` | 191.8 KB | 1,023 | Tracked file `2026-12-15-expansion-neuro-sleep-pain.md`. |
| `2026-12-15-expansion-nutrition-gut-muscle-respiratory.md` | 455.3 KB | 3,642 | Tracked file `2026-12-15-expansion-nutrition-gut-muscle-respiratory.md`. |
| `2026-12-15-expansion-skin-hair.md` | 203.8 KB | 1,865 | Tracked file `2026-12-15-expansion-skin-hair.md`. |
| `2026-12-15-p3-round2-evidence.md` | 59.6 KB | 371 | Tracked file `2026-12-15-p3-round2-evidence.md`. |
| `2026-12-17-hormone-immune-thyroid-verification.md` | 58.6 KB | 296 | Tracked file `2026-12-17-hormone-immune-thyroid-verification.md`. |
| `2026-12-17-metabolic-v2-reread.md` | 25.8 KB | 131 | Tracked file `2026-12-17-metabolic-v2-reread.md`. |

## `docs/usage`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `README.md` | 37.9 KB | 607 | How to import DNA, read reports, and share exports. |

## `reference_files`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `Logo.clean.png` | 1.7 MB | — | Source brand-logo master. |
| `Logo.png` | 1.6 MB | — | Source brand-logo master. |
| `Logo.svg` | 4.2 MB | 8,799 | Source brand-logo master. |

## `research`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `BENCHMARK_2026-12-13.md` | 5.1 KB | 79 | Tracked file `BENCHMARK_2026-12-13.md`. |
| `README.md` | 6.2 KB | 118 | Tracked file `README.md`. |

## `research/evidence`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `claims.jsonl` | 1.4 MB | 409 | Tracked file `claims.jsonl`. |
| `history.jsonl` | 227.9 KB | 454 | Tracked file `history.jsonl`. |
| `models.jsonl` | 5.7 KB | 2 | Tracked file `models.jsonl`. |
| `retrievals.jsonl` | 749.1 KB | 883 | Tracked file `retrievals.jsonl`. |
| `sources.jsonl` | 62.5 KB | 103 | Tracked file `sources.jsonl`. |

## `scripts`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `audit_clinician_print.mjs` | 14.6 KB | 256 | Operator script `audit_clinician_print.mjs`. |
| `audit_content_quality.mjs` | 6.4 KB | 101 | Privacy-safe aggregate audit for report-content quality. |
| `audit_direction_coverage.mjs` | 7.0 KB | 133 | Operator script `audit_direction_coverage.mjs`. |
| `audit_directional_copy.mjs` | 56.6 KB | 760 | Audit personalized copy in every curated marker pack. |
| `audit_dna_fixtures.py` | 10.1 KB | 288 | Read-only audit of local DNA fixtures against curated marker coverage. |
| `audit_eligibility_axes.mjs` | 8.1 KB | 182 | Report-only four-axis eligibility audit across the curated marker packs (decision D1, 2026-12-14). |
| `audit_inflammation.mjs` | 8.7 KB | 199 | Audit the inflammation support layer. |
| `audit_marker_inventory.mjs` | 6.6 KB | 127 | Operator script `audit_marker_inventory.mjs`. |
| `audit_marker_semantics.mjs` | 11.1 KB | 242 | Read-only audit of curated marker assertion semantics. |
| `audit_mcp_runtime.mjs` | 15.6 KB | 408 | Exercise the compiled Genomics Caddy MCP process without exposing private report or genotype content. |
| `audit_pack_sources.mjs` | 17.5 KB | 368 | Live-check PubMed identifiers used by curated marker packs. |
| `audit_reproducibility.mjs` | 3.5 KB | 102 | Enforce the repository's lock-free dependency contract. |
| `audit_resource_quality.mjs` | 39.2 KB | 750 | Audit curated marker and support resources for evidence, claim-boundary, callability, actionability, and source-registry coverage. |
| `audit_tauri_report.mjs` | 44.1 KB | 949 | Exercise the running Tauri desktop report through its local UI bridge. |
| `audit_tauri_update_flow.mjs` | 10.1 KB | 305 | Exercise the desktop Tauri update path against a disposable fixture. |
| `audit_updater_config.mjs` | 6.2 KB | 129 | Static audit of signed updater pubkey, endpoints, and release wiring. |
| `backfill_allele_sets.py` | 23.3 KB | 508 | Backfill forward-strand allele sets for curated SNP markers from NCBI dbSNP. |
| `benchmark_build.ps1` | 5.2 KB | 168 | Time Genomics Caddy build-cache purge and/or full production rebuild on Windows. |
| `benchmark_build.sh` | 5.3 KB | 210 | Time Genomics Caddy build-cache purge and/or full production rebuild on Linux/macOS. |
| `benchmark_sweep.ps1` | 2.2 KB | 60 | Prints resolved tuning knobs for the current machine (or GENOMICS_CPU_LIMIT) and optionally probes Qdrant/Ollama from .env. |
| `build.py` | 16.9 KB | 398 | DNA-Tools remote build engine — CLI entry point. |
| `build_clinvar_frequency_guard.py` | 7.9 KB | 174 | Build the ClinVar population-frequency guard from ClinVar's public GRCh37 VCF. |
| `build_pack_bundle.mjs` | 6.3 KB | 121 | Operator script `build_pack_bundle.mjs`. |
| `build_pack_bundle.test.ts` | 3.1 KB | 63 | Tests for `build_pack_bundle`. |
| `build_shipped_pack_hashes.mjs` | 2.8 KB | 70 | Record the hash of every marker-pack file shipped at each release tag, so the app can tell an untouched old pack (safe to replace on update) from one a user edited (kept and…. |
| `capture_readme_screenshots.mjs` | 6.6 KB | 192 | Capture README gallery frames (dark + light) and a looping WebP. |
| `check_release_version.mjs` | 2.0 KB | 52 | Stop a release whose git tag does not match the versions in the manifests. |
| `clean_deep.mjs` | 4.8 KB | 125 | Remove project-local, rebuildable frontend and Tauri artifacts. |
| `content_quality_metrics.mjs` | 31.9 KB | 766 | Privacy-safe content-quality metrics for curated genomic resources. |
| `generate_architecture.py` | 21.4 KB | 486 | Regenerate ARCHITECTURE.md from the non-gitignored tree. |
| `generate_synthetic_demo_fixture.mjs` | 4.5 KB | 123 | Build a parser-valid AncestryDNA-format fixture from curated pack rsIDs so docs screenshots can use a genome that is not a real person. |
| `Inspect-GenomicsRefs.ps1` | 20.2 KB | 664 | requires -Version 7.0. |
| `install_linux_desktop.sh` | 4.8 KB | 173 | Install FreeDesktop .desktop entry + hicolor icons so Genomics Caddy shows the DNA logo in the GNOME/Ubuntu dock (Wayland) instead of a generic gear. |
| `load_env.py` | 1.3 KB | 43 | Load key=value pairs from a `.env` file without third-party dependencies. |
| `make_dmg_background.py` | 2.1 KB | 66 | Draw the macOS disk-image window background: an arrow from the app to Applications. |
| `migrate_data_to_app.ps1` | 1.4 KB | 42 | One-time copy from legacy ./data to ./App/Data (does not delete source unless -Move). |
| `package_macos_folder_dmg.sh` | 10.4 KB | 322 | Rebuild the macOS DMG as the usual drag-to-install window: Genomics Caddy.app beside a link to /Applications. |
| `package_macos_folder_dmg.test.ts` | 721 B | 15 | Tests for `package_macos_folder_dmg`. |
| `package_windows_portable.mjs` | 8.7 KB | 255 | Build a USB-clean Windows zip (exe + Data/.keep) for GitHub. |
| `package_windows_portable.test.ts` | 977 B | 23 | Tests for `package_windows_portable`. |
| `pnpm_unlocked.mjs` | 3.4 KB | 105 | Resolve pnpm dependencies without retaining a project lockfile. |
| `prepare_apple_signing.sh` | 2.5 KB | 58 | On a macOS release runner, load the Developer ID certificate into a temporary keychain and export what Tauri and the DMG script need to sign and notarize. |
| `print_agent_ui_endpoint.mjs` | 1.4 KB | 41 | Print the live 127.0.0.1 agent-UI URL from the runtime endpoint file. |
| `purge_and_build.ps1` | 8.7 KB | 281 | Purges frontend/Rust *build caches* only, then compiles a production Tauri release. |
| `purge_and_build.sh` | 6.1 KB | 209 | Purges frontend/Rust *build caches* only, then compiles a production Tauri release. |
| `purge_git_secrets.ps1` | 3.9 KB | 110 | Safely preview (or explicitly rewrite) local Git history to remove sensitive paths. |
| `refresh_linux_portable_ui.sh` | 4.6 KB | 164 | Refresh the FreeDesktop launcher/icon to match the current portable binary, then clear WebKit UI caches. |
| `release_checks.test.ts` | 6.4 KB | 147 | Tests for `release_checks`. |
| `release_smoke.mjs` | 12.1 KB | 338 | Launch each packaged app for this OS and prove it starts, then upgrade the previous release in place and prove the new build keeps using that library. |
| `research_evidence.py` | 25.3 KB | 528 | Validate and bundle the research evidence registry (stdlib only, no network). |
| `run_benchmark_build.mjs` | 1.8 KB | 51 | Cross-platform entry for build purge/rebuild timing benchmarks. |
| `run_release_build.mjs` | 2.1 KB | 59 | Cross-platform entry for production Tauri release builds. |
| `run_svelte_check.mjs` | 1.6 KB | 42 | Run svelte-kit sync + svelte-check with the TypeScript 6 API required by SvelteKit 3. |
| `run_tsc.mjs` | 1.7 KB | 52 | Invoke the TypeScript 6 compiler required by SvelteKit 3. |
| `setup_linux_deps.sh` | 2.3 KB | 93 | One-time Linux/macOS prerequisite installer for Genomics Caddy (Tauri v2). |
| `sign_updater_artifact.sh` | 1.9 KB | 53 | Minisign one updater artifact without printing the private key. |
| `smoke_test.py` | 8.6 KB | 240 | Genomics Caddy — local integration smoke tests. |
| `smoketest_macos.sh` | 10.0 KB | 248 | Check a macOS Universal .app bundle built on the remote guest (architecture, structure, libraries, signing). |
| `sync_dna_to_server.py` | 1.0 KB | 31 | Operator script `sync_dna_to_server.py`. |
| `system_check.sh` | 2.1 KB | 66 | Quick environment diagnostic for Genomics Caddy builds (Linux/macOS). |
| `test_backfill_allele_sets.py` | 12.0 KB | 262 | Tests for the allele-set backfill and the ClinVar frequency-guard builder. |
| `test_research_evidence.py` | 16.3 KB | 372 | Tests for scripts/research_evidence.py. |
| `ui_capture_timeline.mjs` | 4.6 KB | 109 | Capture periodic PNG frames of the running Tauri window through the loopback agent UI bridge (POST /ui/capture) and optionally tile them into one labelled contact sheet for…. |
| `uninstall_linux_desktop.sh` | 1.5 KB | 44 | Remove FreeDesktop launcher + icons and clear WebKit asset caches so the portable DNA-Tools binary is not shadowed by a stale desktop registration. |
| `update_all.mjs` | 13.1 KB | 386 | One-shot “Update All” for Genomics Caddy toolchains and project dependencies. |
| `validate_marker_packs.mjs` | 104.0 KB | 1,878 | Validate the curated marker-pack contract and source/runtime parity. |
| `vcf_spike_test.py` | 15.6 KB | 314 | Spike-in test for sequencing (VCF) import: plant known ClinVar pathogenic variants in a public genome and check the. |
| `verify_release_signatures.mjs` | 7.7 KB | 183 | Check updater signatures against the public key the app embeds, so a wrong signing key or a stale `.sig` is caught before installed apps reject the update. |
| `verify_vite_css_load.mjs` | 5.3 KB | 162 | Fail if Vite emits "failed to load virtual css module" for our Svelte components. |

## `scripts/lib`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `agentUiEndpoint.mjs` | 7.4 KB | 227 | Discover and canonicalize loopback agent-UI / Vite endpoints. |
| `agentUiEndpoint.test.ts` | 4.5 KB | 134 | Tests for `agentUiEndpoint`. |
| `capture_window.py` | 2.4 KB | 68 | Capture one named X11 window to PNG and WebP. |
| `directionCoverage.mjs` | 2.4 KB | 27 | Classifies how a curated marker records "which way does it push the body". |
| `directionCoverage.test.ts` | 2.9 KB | 43 | Tests for `directionCoverage`. |
| `eligibilityAxes.mjs` | 10.4 KB | 186 | Operator script `eligibilityAxes.mjs`. |
| `eligibilityAxes.test.ts` | 10.1 KB | 172 | Tests for `eligibilityAxes`. |
| `make_github_social_preview.py` | 2.4 KB | 72 | Build the GitHub social-preview PNG (1280×640, under 1 MB). |
| `make_theme_webp.py` | 1.5 KB | 51 | Build a looping light/dark animated WebP from two still PNG frames. |
| `pack_bundle.mjs` | 3.5 KB | 73 | Deterministic marker-pack bundle: the files that define what the engine interprets (manifest.json plus every pack the manifest lists), hashed so a report can name exactly which…. |
| `write_explorer_zip.py` | 6.1 KB | 180 | Write a PKZip archive Windows Explorer can open. |

## `scripts/remote_build`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `__init__.py` | 227 B | 7 | DNA_Tools remote build package. |
| `_toolkit.py` | 2.7 KB | 77 | Remote_Build toolkit path shim + re-exports. |
| `cache.py` | 7.6 KB | 252 | Remote build cache purge. |
| `checks.py` | 3.1 KB | 82 | Run the repository's frontend tests, type checks, pack validation, audits, and Python script. |
| `collect.py` | 7.4 KB | 227 | Artifact download helpers. |
| `lint.py` | 10.0 KB | 282 | Lint runner for remote build pipelines. |
| `linux.py` | 5.5 KB | 145 | Linux x86_64 build phase. |
| `macos.py` | 7.0 KB | 189 | macOS Universal (arm64 + x86_64) build phase. |
| `rusttests.py` | 1.8 KB | 46 | Run the Rust unit tests on the Ubuntu builder. |
| `sign_env.py` | 1.4 KB | 38 | Stdin-only updater signing env for remote DNA builds. |
| `sync.py` | 11.8 KB | 316 | Source packaging and upload helpers. |
| `test_checks.py` | 2.0 KB | 48 | Tests for the remote repository-checks lane. |
| `test_lint.py` | 2.0 KB | 49 | The builder runs lint in a non-interactive shell. |
| `test_rusttests.py` | 1.6 KB | 40 | Tests for the remote Rust-test lane. |
| `test_sync.py` | 8.4 KB | 178 | Tests for the remote-build source packaging rules. |
| `toolchain.py` | 10.4 KB | 295 | Build environment upgrade & auto-healing runner — runs before every compile pass. |
| `windows.py` | 5.4 KB | 139 | Windows x86_64 cross-compile build phase. |

## `src`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `app.html` | 817 B | 33 | SvelteKit HTML shell: dark first paint and webview title. |

## `src-tauri`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `.gitignore` | 173 B | 7 | Ignore Cargo target/ and generated Tauri schemas. |
| `build.rs` | 43 B | 3 | Tauri build script hook. |
| `Cargo.toml` | 3.0 KB | 83 | Rust crate manifest, edition, dependencies, and production custom-protocol feature. |
| `desktop.template` | 180 B | 10 | Linux .desktop template for packaged builds. |
| `tauri.conf.json` | 1.9 KB | 66 | Tauri window, CSP, bundle, updater pubkey, and identifier config. |
| `tauri.macos.conf.json` | 111 B | 4 | macOS override: the Glass Providence bundle ID. |

## `src-tauri/App/Data/marker-packs`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `actionability_guidance.json` | 144.3 KB | 3,920 | Runtime mirror: food, supplement, lab, and medication prompt rules. |
| `activity_guardrails.json` | 21.6 KB | 567 | Runtime mirror of support resource `activity_guardrails`: Use genotype as a weak context modifier for training questions while keeping symptoms, medical history, progression, and professional clearance ahead of genetic optimization. |
| `agent_research_prompts.json` | 5.1 KB | 49 | Runtime mirror of curated pack `agent_research_prompts`: Agent Research Prompt Policy. |
| `ai_prompt_helpers.json` | 3.4 KB | 88 | Runtime mirror of curated pack `ai_prompt_helpers`: Dynamic AI Helper Prompts. |
| `ai_prompt_policy.json` | 14.6 KB | 69 | Runtime mirror: default AI instructions and forbidden-action policy. |
| `allergy_atopy_mast_cell.json` | 102.2 KB | 1,935 | Runtime mirror of curated pack `allergy_atopy_mast_cell`: Allergy, Atopy & Mast-Cell Context. |
| `allergy_sensitivity_catalog.json` | 16.4 KB | 456 | Runtime mirror of curated pack `allergy_sensitivity_catalog`: Allergy & Sensitivity Guidance Catalog. |
| `blood_groups_transfusion.json` | 88.1 KB | 1,557 | Runtime mirror: selected ABO and red-cell antigen loci with transfusion confirmation guardrails. |
| `bone_growth_mineral_density.json` | 91.7 KB | 1,825 | Runtime mirror of curated pack `bone_growth_mineral_density`: Bone Growth, Mineral Density & Skeletal Development. |
| `bpd_symptom_context.json` | 10.8 KB | 209 | Runtime mirror of curated pack `bpd_symptom_context`: BPD symptom research context. |
| `callability_rules.json` | 11.6 KB | 326 | Runtime mirror: when a consumer-array row can or cannot score an assertion. |
| `cancer_confirmation_only.json` | 264.1 KB | 5,231 | Runtime mirror of curated pack `cancer_confirmation_only`: High-Stakes Cancer Predisposition. |
| `cardiovascular.json` | 276.9 KB | 5,875 | Runtime mirror of curated pack `cardiovascular`: Cardiovascular & Lipid Transport. |
| `clinvar_frequency_guard.json` | 601.2 KB | 1 | Runtime mirror of curated pack `clinvar_frequency_guard`: ClinVar population-frequency guard. |
| `condition_integrations.json` | 27.7 KB | 517 | Runtime mirror of curated pack `condition_integrations`: condition_integrations. |
| `connective_tissue.json` | 133.9 KB | 2,816 | Runtime mirror of curated pack `connective_tissue`: Connective Tissue Laxity. |
| `consultation_modes.json` | 6.8 KB | 82 | Runtime mirror: specialty-mode labels and routing for Connected Chat. |
| `core.json` | 96.3 KB | 2,252 | Runtime mirror of curated pack `core`: Core Physiology Traits. |
| `cycle_support_guidance.json` | 92.1 KB | 1,838 | Runtime mirror of support resource `cycle_support_guidance`: Provide cycle-, hormone-, androgen-, pelvic-, and fertility-context questions, local symptom tracking, low-risk support options, safety escalation, and clinical follow-up prompts…. |
| `dental_oral_health.json` | 60.6 KB | 1,242 | Runtime mirror of curated pack `dental_oral_health`: Dental, Oral Health & Taste Context. |
| `diet_pattern_profiles.json` | 12.3 KB | 502 | Runtime mirror of support resource `diet_pattern_profiles`: Reusable diet-pattern templates for user-declared values, medical constraints, allergies/intolerances, and biohacking goals. |
| `dietary_requirements.json` | 62.8 KB | 2,042 | Runtime mirror of support resource `dietary_requirements`: Convert genetics, labs, symptoms, medical conditions, allergies, medications, values, religion/culture and user preference into food-level allow/avoid/emphasize/substitute…. |
| `digestive_gut_microbiome.json` | 160.3 KB | 2,859 | Runtime mirror of curated pack `digestive_gut_microbiome`: Digestive, Gut & Microbiome Context. |
| `discovery_catalog.json` | 616.0 KB | 10,232 | Runtime mirror: curated discovery targets for catalog scans and research UI. |
| `evidence_policy.json` | 19.3 KB | 386 | Runtime mirror: shared evidence-tier, severity, and claim-frame wording. |
| `food_nutrient_matrix.json` | 27.0 KB | 1,169 | Runtime mirror of support resource `food_nutrient_matrix`: Provide food-group tags, nutrient strengths, caution flags, and substitution logic for local meal filtering and food requirement reasoning. |
| `food_requirement_prompts.json` | 4.9 KB | 171 | Runtime mirror of support resource `food_requirement_prompts`: Structured questions to capture hard food requirements, values, allergies, symptoms, labs and goals before generating diet guidance. |
| `hair_health_guidance.json` | 40.9 KB | 665 | Runtime mirror: matched hair-trait context and symptom-led clinical follow-up boundaries. |
| `hematology.json` | 25.5 KB | 413 | Runtime mirror: hbS marker plus hemoglobinopathy, bleeding, thrombophilia, and hemolytic-disorder testing limits. |
| `hormones_reproductive.json` | 264.4 KB | 4,905 | Runtime mirror of curated pack `hormones_reproductive`: Hormones, Reproductive Biology & PMDD Context. |
| `immune_autoimmune_general.json` | 144.4 KB | 2,691 | Runtime mirror of curated pack `immune_autoimmune_general`: Immune & Autoimmune General Susceptibility. |
| `inflammation_support_guidance.json` | 12.2 KB | 399 | Runtime mirror of support resource `inflammation_support_guidance`: Connect inflammatory-pathway markers to plain-language context, a short set of foundational food and routine cues, and measured follow-up without treating DNA as a measure of…. |
| `kidney_fluid_electrolytes.json` | 96.6 KB | 1,944 | Runtime mirror of curated pack `kidney_fluid_electrolytes`: Kidney, Fluid Balance & Electrolytes. |
| `lab_overlays.json` | 6.6 KB | 226 | Runtime mirror of curated pack `lab_overlays`: Lab Overlay Map. |
| `layperson_translations.json` | 419.3 KB | 5,268 | Runtime mirror: plain-English marker copy for Simple mode. |
| `longevity_aging_resilience.json` | 110.3 KB | 2,114 | Runtime mirror of curated pack `longevity_aging_resilience`: Longevity, Aging Resilience & Healthspan Context. |
| `manifest.json` | 9.7 KB | 179 | Runtime mirror: pack catalog: ids, titles, and which JSON files load at runtime. |
| `meal_planning_rules.json` | 5.0 KB | 156 | Runtime mirror of support resource `meal_planning_rules`: Score, filter, and explain meal/food recommendations using hard requirements, soft goals, genetic context, lab context, and user preferences. |
| `metabolic.json` | 260.7 KB | 5,358 | Runtime mirror of curated pack `metabolic`: Metabolic Health & T2D. |
| `muscle_performance_recovery.json` | 107.4 KB | 2,155 | Runtime mirror of curated pack `muscle_performance_recovery`: Muscle Performance, Hypertrophy & Recovery. |
| `neuropsych.json` | 180.2 KB | 3,331 | Runtime mirror of curated pack `neuropsych`: Neurotransmitter & Mood Resiliency. |
| `nutrients.json` | 173.2 KB | 3,549 | Runtime mirror of curated pack `nutrients`: Nutrients & One-Carbon Methylation. |
| `pain_migraine_sensory.json` | 98.9 KB | 1,997 | Runtime mirror of curated pack `pain_migraine_sensory`: Pain, Migraine & Sensory Processing. |
| `pgx.json` | 208.9 KB | 3,929 | Runtime mirror of curated pack `pgx`: Pharmacogenomics (PGx). |
| `pgx_diplotype_guidance.json` | 21.9 KB | 394 | Runtime mirror of support resource `pgx_diplotype_guidance`: Explain when the curated PGx marker components are incomplete and identify the clinical inputs required before a drug-specific phenotype or prescribing decision can be considered. |
| `phenotype_prompts.json` | 40.3 KB | 885 | Runtime mirror of curated pack `phenotype_prompts`: Phenotype Prompt Library. |
| `prs_registry.json` | 3.8 KB | 146 | Runtime mirror of curated pack `prs_registry`: PRS Registry. |
| `research_found.json` | 69 B | 4 | Runtime mirror: protected pack for research-found drafts only. |
| `research_taxonomy.json` | 27.0 KB | 1,103 | Runtime mirror: shared discovery labels, keyword routing, pack links, consultation hints. |
| `respiratory_airway.json` | 101.3 KB | 1,854 | Runtime mirror of curated pack `respiratory_airway`: Respiratory, Airway & Oxygenation Context. |
| `runtime_validation_summary.json` | 6.1 KB | 150 | Runtime mirror of `runtime_validation_summary.json`. |
| `safety_guardrails.json` | 9.2 KB | 216 | Runtime mirror of curated pack `safety_guardrails`: Global Safety Guardrails. |
| `skin_hair_dermatology.json` | 195.9 KB | 3,739 | Runtime mirror of curated pack `skin_hair_dermatology`: Skin, Hair & Dermatology Context. |
| `sleep.json` | 88.5 KB | 2,076 | Runtime mirror of curated pack `sleep`: Sleep & Circadian Rhythms. |
| `source_registry.json` | 150.3 KB | 2,045 | Runtime mirror: registered citation sources for packs and support resources. |
| `supplement_safety.json` | 24.4 KB | 737 | Runtime mirror of support resource `supplement_safety`: Keep genotype-informed supplement prompts food-first, lab-aware, medication-aware, and bounded by nutrient safety limits. |
| `thyroid_autoimmune.json` | 158.6 KB | 3,514 | Runtime mirror of curated pack `thyroid_autoimmune`: Thyroid Hormone & Autoimmune Risk. |
| `user_diet_profile_schema.json` | 3.6 KB | 159 | Runtime mirror of curated pack `user_diet_profile_schema`: User Diet Profile Schema. |

## `src-tauri/capabilities`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `default.json` | 317 B | 13 | Tauri capability permissions including updater and relaunch. |

## `src-tauri/dev-bins`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `Cargo.toml` | 800 B | 28 | Tracked file `Cargo.toml`. |

## `src-tauri/dev-bins/src`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `inspect_db.rs` | 1.7 KB | 52 | CLI helper: print resolved data-dir and genome DB paths. |
| `seed_demo_profile.rs` | 4.3 KB | 119 | Rust `seed_demo_profile.rs`. |
| `seed_mcp_fixture.rs` | 1.3 KB | 34 | CLI helper: seed a disposable MCP test fixture database. |

## `src-tauri/dmg`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `background.png` | 4.8 KB | — | Tracked file `background.png`. |

## `src-tauri/icons`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `128x128.png` | 27.6 KB | — | Desktop/store icon asset (128x128.png). |
| `128x128@2x.png` | 90.2 KB | — | Desktop/store icon asset (128x128@2x.png). |
| `32x32.png` | 2.7 KB | — | Desktop/store icon asset (32x32.png). |
| `64x64.png` | 8.7 KB | — | Desktop/store icon asset (64x64.png). |
| `icon.icns` | 2.1 MB | — | Desktop/store icon asset (icon.icns). |
| `icon.ico` | 109.6 KB | — | Desktop/store icon asset (icon.ico). |
| `icon.png` | 327.9 KB | — | Desktop/store icon asset (icon.png). |
| `Square107x107Logo.png` | 20.5 KB | — | Desktop/store icon asset (Square107x107Logo.png). |
| `Square142x142Logo.png` | 32.8 KB | — | Desktop/store icon asset (Square142x142Logo.png). |
| `Square150x150Logo.png` | 35.9 KB | — | Desktop/store icon asset (Square150x150Logo.png). |
| `Square284x284Logo.png` | 108.3 KB | — | Desktop/store icon asset (Square284x284Logo.png). |
| `Square30x30Logo.png` | 2.4 KB | — | Desktop/store icon asset (Square30x30Logo.png). |
| `Square310x310Logo.png` | 127.1 KB | — | Desktop/store icon asset (Square310x310Logo.png). |
| `Square44x44Logo.png` | 4.7 KB | — | Desktop/store icon asset (Square44x44Logo.png). |
| `Square71x71Logo.png` | 10.3 KB | — | Desktop/store icon asset (Square71x71Logo.png). |
| `Square89x89Logo.png` | 15.1 KB | — | Desktop/store icon asset (Square89x89Logo.png). |
| `StoreLogo.png` | 5.7 KB | — | Desktop/store icon asset (StoreLogo.png). |

## `src-tauri/icons/android/mipmap-anydpi-v26`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ic_launcher.xml` | 261 B | 5 | Android mipmap-anydpi-v26 launcher icon. |

## `src-tauri/icons/android/mipmap-hdpi`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ic_launcher.png` | 4.3 KB | — | Android mipmap-hdpi launcher icon. |
| `ic_launcher_foreground.png` | 40.9 KB | — | Android mipmap-hdpi foreground icon. |
| `ic_launcher_round.png` | 4.2 KB | — | Android mipmap-hdpi round launcher icon. |

## `src-tauri/icons/android/mipmap-mdpi`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ic_launcher.png` | 4.1 KB | — | Android mipmap-mdpi launcher icon. |
| `ic_launcher_foreground.png` | 20.9 KB | — | Android mipmap-mdpi foreground icon. |
| `ic_launcher_round.png` | 4.0 KB | — | Android mipmap-mdpi round launcher icon. |

## `src-tauri/icons/android/mipmap-xhdpi`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ic_launcher.png` | 13.3 KB | — | Android mipmap-xhdpi launcher icon. |
| `ic_launcher_foreground.png` | 66.9 KB | — | Android mipmap-xhdpi foreground icon. |
| `ic_launcher_round.png` | 12.9 KB | — | Android mipmap-xhdpi round launcher icon. |

## `src-tauri/icons/android/mipmap-xxhdpi`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ic_launcher.png` | 26.3 KB | — | Android mipmap-xxhdpi launcher icon. |
| `ic_launcher_foreground.png` | 137.8 KB | — | Android mipmap-xxhdpi foreground icon. |
| `ic_launcher_round.png` | 25.5 KB | — | Android mipmap-xxhdpi round launcher icon. |

## `src-tauri/icons/android/mipmap-xxxhdpi`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ic_launcher.png` | 42.6 KB | — | Android mipmap-xxxhdpi launcher icon. |
| `ic_launcher_foreground.png` | 237.2 KB | — | Android mipmap-xxxhdpi foreground icon. |
| `ic_launcher_round.png` | 41.3 KB | — | Android mipmap-xxxhdpi round launcher icon. |

## `src-tauri/icons/android/values`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ic_launcher_background.xml` | 115 B | 4 | Android values launcher icon. |

## `src-tauri/icons/ios`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `AppIcon-20x20@1x.png` | 1.2 KB | — | iOS app-icon raster (AppIcon-20x20@1x.png). |
| `AppIcon-20x20@2x-1.png` | 3.8 KB | — | iOS app-icon raster (AppIcon-20x20@2x-1.png). |
| `AppIcon-20x20@2x.png` | 3.8 KB | — | iOS app-icon raster (AppIcon-20x20@2x.png). |
| `AppIcon-20x20@3x.png` | 7.6 KB | — | iOS app-icon raster (AppIcon-20x20@3x.png). |
| `AppIcon-29x29@1x.png` | 2.2 KB | — | iOS app-icon raster (AppIcon-29x29@1x.png). |
| `AppIcon-29x29@2x-1.png` | 7.1 KB | — | iOS app-icon raster (AppIcon-29x29@2x-1.png). |
| `AppIcon-29x29@2x.png` | 7.1 KB | — | iOS app-icon raster (AppIcon-29x29@2x.png). |
| `AppIcon-29x29@3x.png` | 14.1 KB | — | iOS app-icon raster (AppIcon-29x29@3x.png). |
| `AppIcon-40x40@1x.png` | 3.8 KB | — | iOS app-icon raster (AppIcon-40x40@1x.png). |
| `AppIcon-40x40@2x-1.png` | 12.2 KB | — | iOS app-icon raster (AppIcon-40x40@2x-1.png). |
| `AppIcon-40x40@2x.png` | 12.2 KB | — | iOS app-icon raster (AppIcon-40x40@2x.png). |
| `AppIcon-40x40@3x.png` | 24.2 KB | — | iOS app-icon raster (AppIcon-40x40@3x.png). |
| `AppIcon-512@2x.png` | 1.2 MB | — | iOS app-icon raster (AppIcon-512@2x.png). |
| `AppIcon-60x60@2x.png` | 24.2 KB | — | iOS app-icon raster (AppIcon-60x60@2x.png). |
| `AppIcon-60x60@3x.png` | 47.9 KB | — | iOS app-icon raster (AppIcon-60x60@3x.png). |
| `AppIcon-76x76@1x.png` | 11.3 KB | — | iOS app-icon raster (AppIcon-76x76@1x.png). |
| `AppIcon-76x76@2x.png` | 36.0 KB | — | iOS app-icon raster (AppIcon-76x76@2x.png). |
| `AppIcon-83.5x83.5@2x.png` | 42.2 KB | — | iOS app-icon raster (AppIcon-83.5x83.5@2x.png). |

## `src-tauri/linux`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `post_install.sh` | 737 B | 19 | After Linux package install: canonical FreeDesktop launcher. |
| `post_remove.sh` | 212 B | 8 | After Linux package removal: drop the canonical launcher. |

## `src-tauri/src`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `agent.rs` | 45.3 KB | 1,266 | Evidence-Grade Variant Validation & Safety QA Audit engine for Genomics Caddy. |
| `agent_commands.rs` | 6.2 KB | 200 | Tauri command handlers for variant evidence and safety audit workflows. |
| `agent_ui.rs` | 16.2 KB | 472 | Agent/MCP bridge to inspect and drive the live Svelte UI. |
| `agent_ui_capture.rs` | 3.0 KB | 78 | Capture the visible Genomics Caddy webview to PNG for local README/QA. |
| `agent_ui_endpoint.rs` | 9.7 KB | 273 | Discover and advertise the local agent-UI HTTP bridge securely. |
| `app_log.rs` | 1.9 KB | 63 | Provide robust file logging for the Genomics Caddy application. |
| `busy.rs` | 4.2 KB | 153 | Keep the library from being moved or erased while something is writing into it. |
| `chatgpt.rs` | 37.8 KB | 1,030 | "Continue with ChatGPT" for the Ask AI consultation chat, using the open-source ChatGPT plan-usage flow (OAuth 2.0 authorization code + PKCE + OIDC against auth.openai.com, then…. |
| `config.rs` | 34.4 KB | 1,039 | Application configuration, .env loading, and secure secret storage. |
| `db.rs` | 172.3 KB | 4,648 | Database management (SQLite) for storing standard genomes and clinical reference data. |
| `db_crypto.rs` | 3.9 KB | 110 | Legacy sealed-DB cleanup only (encryption removed). |
| `db_runtime.rs` | 1.0 KB | 33 | Run SQLite work on blocking threads so the Tauri webview stays responsive. |
| `file_utils.rs` | 2.9 KB | 83 | Rust backend `file_utils`. |
| `finding_changes.rs` | 16.1 KB | 370 | "What changed since last time" for a profile's ClinVar findings. |
| `frequency_guard.rs` | 15.7 KB | 350 | Keep ClinVar "pathogenic" matches honest by checking them against population frequency. |
| `gene_screen.rs` | 42.8 KB | 878 | Per-gene "rare syndrome" screen for genes the marker packs flag as clinically important but that an ordinary SNP file rarely covers (for example SYNGAP1, SCN2A, CHD8, BRCA1, TSC2). |
| `inference_host.rs` | 21.3 KB | 635 | Dynamic inference-host and Ollama model capability discovery. |
| `lib.rs` | 111.0 KB | 2,854 | Tauri library entry point and command handler declarations. |
| `library.rs` | 75.5 KB | 1,930 | Resolve, display, and relocate the personal Genomics Caddy library folder. |
| `library_lock.rs` | 7.2 KB | 202 | Notice another Genomics Caddy process that has a library folder open. |
| `library_notice.rs` | 9.1 KB | 228 | Tell the window when a macOS library needs the person's attention, and act on the answer. |
| `liftover.rs` | 15.8 KB | 435 | Memory-efficient coordinate liftover (GRCh37 → GRCh38) using UCSC chain files. |
| `main.rs` | 3.7 KB | 98 | Entry point for the Tauri app. |
| `mcp.rs` | 84.2 KB | 2,000 | Model Context Protocol (MCP) server implementation for genomic database interaction. |
| `pack_bundle.rs` | 12.1 KB | 299 | Rust backend `pack_bundle`. |
| `pack_refresh.rs` | 38.1 KB | 854 | Rust backend `pack_refresh`. |
| `pack_update.rs` | 36.7 KB | 877 | Rust backend `pack_update`. |
| `parser.rs` | 54.1 KB | 1,314 | Validated parser for raw genomic data files (AncestryDNA and 23andMe formats), including CSV/TSV files and ZIP archives. |
| `paths.rs` | 9.6 KB | 284 | Resolve portable application data paths for Genomics Caddy. |
| `portable_update.rs` | 21.9 KB | 581 | Rust backend `portable_update`. |
| `report.rs` | 286.3 KB | 6,860 | Direction-aware, template-based report generator for genetic trait profiling. |
| `report_cache.rs` | 56.5 KB | 1,290 | Keep the last generated report for each profile so opening it again is instant. |
| `report_marker_fixtures.rs` | 12.3 KB | 288 | Rust backend `report_marker_fixtures`. |
| `report_timing.rs` | 3.5 KB | 105 | Per-phase duration lines for report generation, written to the app log. |
| `service_ops.rs` | 15.2 KB | 428 | Ollama / vector-DB service operations for Advanced → Connections. |
| `shipped_pack_hashes.json` | 17.5 KB | 360 | JSON `shipped_pack_hashes.json`. |
| `source_capability.rs` | 14.2 KB | 300 | Rust backend `source_capability`. |
| `stream_control.rs` | 2.0 KB | 69 | Cooperative cancellation and namespaced events for Ollama streaming. |
| `vcf.rs` | 36.4 KB | 734 | Parse clinical exome / whole-genome VCF files (plain or gzip/bgzip) into the two shapes the app stores: `SequenceVariant` rows (every carried SNV and indel, used for the…. |
| `webview_storage.rs` | 6.7 KB | 168 | Carry the macOS webview's saved settings over to the new bundle ID. |

## `src-tauri/src/offline`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `asset_state.rs` | 14.2 KB | 416 | Rust offline catalog/update `asset_state`. |
| `commands.rs` | 19.6 KB | 529 | Rust offline catalog/update `commands`. |
| `compress.rs` | 7.2 KB | 204 | Rust offline catalog/update `compress`. |
| `discovery_export.rs` | 24.1 KB | 712 | Export marker-pack coverage vs genome-wide catalog hits for pack authoring. |
| `download.rs` | 108.5 KB | 2,861 | Rust offline catalog/update `download`. |
| `import_clingen.rs` | 7.9 KB | 215 | Import ClinGen gene–disease validity CSV into the clingen catalog DB. |
| `import_clinvar.rs` | 28.0 KB | 667 | Rust offline catalog/update `import_clinvar`. |
| `import_clinvar_submission.rs` | 16.7 KB | 417 | Rust offline catalog/update `import_clinvar_submission`. |
| `import_dbsnp.rs` | 51.7 KB | 1,522 | Import NCBI dbSNP merged/withdrawn RefSNP JSON into dbsnp.db. |
| `import_mane.rs` | 5.8 KB | 156 | Import MANE Select summary TSV into the mane catalog DB. |
| `import_pharmgkb.rs` | 15.1 KB | 409 | Rust offline catalog/update `import_pharmgkb`. |
| `inventory.rs` | 12.4 KB | 304 | Rust offline catalog/update `inventory`. |
| `lookup.rs` | 10.4 KB | 333 | Rust offline catalog/update `lookup`. |
| `maintenance.rs` | 24.7 KB | 662 | Rust offline catalog/update `maintenance`. |
| `manifest.rs` | 15.3 KB | 403 | Rust offline catalog/update `manifest`. |
| `mod.rs` | 1.3 KB | 45 | Offline genomics reference layer (Tiers 0–2). |
| `registry.rs` | 39.3 KB | 1,032 | Rust offline catalog/update `registry`. |
| `report_indexes.rs` | 13.5 KB | 298 | The two extra ClinVar indexes that keep a report's reads index-backed, and the one-time step that adds them to a ClinVar file that was built before they existed. |
| `scheduler.rs` | 21.4 KB | 587 | Rust offline catalog/update `scheduler`. |
| `schema.rs` | 10.0 KB | 281 | Offline/reference SQLite schema migrations that are safe when catalog DBs are absent. |
| `storage.rs` | 43.4 KB | 1,182 | Rust offline catalog/update `storage`. |
| `sync.rs` | 154.0 KB | 4,173 | Rust offline catalog/update `sync`. |
| `tier2.rs` | 5.0 KB | 151 | Rust offline catalog/update `tier2`. |
| `transfer.rs` | 26.8 KB | 721 | Rust offline catalog/update `transfer`. |
| `transfer_control.rs` | 650 B | 15 | Rust offline catalog/update `transfer_control`. |

## `src-tauri/src/report`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `perf_equivalence.rs` | 33.3 KB | 645 | Prove that the faster report queries return exactly what the slow ones returned. |
| `sequencing.rs` | 53.4 KB | 1,077 | Indel-aware ClinVar scan for profiles imported from a sequencing VCF (exome or genome). |

## `src-tauri/src/research`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `commands.rs` | 30.8 KB | 999 | Tauri command handlers for Qdrant research loop and related settings. |
| `crossmap.rs` | 8.2 KB | 266 | Trait taxonomy, marker-pack bridging, and cross-reference tags for vector enrichment. |
| `debug_log.rs` | 2.6 KB | 97 | Rust research/enrichment `debug_log`. |
| `embed.rs` | 5.9 KB | 213 | Rust research/enrichment `embed`. |
| `enrich.rs` | 30.3 KB | 929 | Rust research/enrichment `enrich`. |
| `headless.rs` | 3.6 KB | 118 | Headless sweep runner for Docker and server deployments. |
| `http.rs` | 7.0 KB | 202 | Shared HTTP clients and outbound rate limits for the research enrichment pipeline. |
| `job.rs` | 9.7 KB | 258 | Rust research/enrichment `job`. |
| `markers.rs` | 14.1 KB | 441 | Rust research/enrichment `markers`. |
| `mod.rs` | 2.1 KB | 70 | Autonomous marker research, enrichment sources, and Qdrant vector indexing. |
| `pack_draft.rs` | 26.2 KB | 771 | Export draft marker-pack JSON from vector research and merge into research_found only. |
| `prefetch.rs` | 9.7 KB | 286 | Rust research/enrichment `prefetch`. |
| `promote.rs` | 4.2 KB | 140 | Auto-promote high-confidence vector-enriched GWAS hits into SQLite for trait report display. |
| `qdrant.rs` | 50.3 KB | 1,769 | Rust research/enrichment `qdrant`. |
| `references.rs` | 29.4 KB | 802 | Download and load external reference catalogs into ./data/references. |
| `research_found_pack.rs` | 18.8 KB | 571 | Enrich, review, and manage the research_found marker pack. |
| `sources.rs` | 16.4 KB | 525 | Rust research/enrichment `sources`. |
| `sources_config.rs` | 3.6 KB | 131 | Rust research/enrichment `sources_config`. |
| `state.rs` | 4.2 KB | 112 | Rust research/enrichment `state`. |
| `sweep.rs` | 67.0 KB | 1,880 | Rust research/enrichment `sweep`. |
| `sweep_metrics.rs` | 13.1 KB | 456 | Rust research/enrichment `sweep_metrics`. |
| `sweep_runtime.rs` | 2.0 KB | 62 | Rust research/enrichment `sweep_runtime`. |
| `tuning.rs` | 15.8 KB | 523 | Runtime pipeline tuning for vector enrichment sweeps. |
| `types.rs` | 12.9 KB | 377 | Rust research/enrichment `types`. |
| `util.rs` | 23.1 KB | 701 | Rust research/enrichment `util`. |

## `src-tauri/src/research/evidence`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `adapters.rs` | 19.6 KB | 682 | Rust research/enrichment `adapters`. |
| `atlas.rs` | 9.0 KB | 300 | Rust research/enrichment `atlas`. |
| `backfill.rs` | 10.7 KB | 341 | Rust research/enrichment `backfill`. |
| `cache.rs` | 13.6 KB | 478 | Rust research/enrichment `cache`. |
| `card.rs` | 8.0 KB | 209 | Rust research/enrichment `card`. |
| `catalog.rs` | 9.0 KB | 265 | Rust research/enrichment `catalog`. |
| `commands.rs` | 10.6 KB | 361 | Rust research/enrichment `commands`. |
| `corpus.rs` | 12.8 KB | 349 | Rust research/enrichment `corpus`. |
| `dashboard.rs` | 19.2 KB | 533 | Rust research/enrichment `dashboard`. |
| `mod.rs` | 558 B | 27 | Rust research/enrichment `mod`. |
| `named_vectors.rs` | 9.1 KB | 301 | Rust research/enrichment `named_vectors`. |
| `ncbi_context.rs` | 10.3 KB | 354 | Rust research/enrichment `ncbi_context`. |
| `normalize.rs` | 12.8 KB | 355 | Rust research/enrichment `normalize`. |
| `ontology.rs` | 2.5 KB | 96 | Rust research/enrichment `ontology`. |
| `packet.rs` | 6.1 KB | 166 | Rust research/enrichment `packet`. |
| `pgs_match.rs` | 9.4 KB | 317 | Rust research/enrichment `pgs_match`. |
| `schema.rs` | 8.3 KB | 217 | Rust research/enrichment `schema`. |
| `scoring.rs` | 10.9 KB | 345 | Rust research/enrichment `scoring`. |
| `search.rs` | 12.5 KB | 398 | Rust research/enrichment `search`. |
| `source_records.rs` | 7.7 KB | 282 | Rust research/enrichment `source_records`. |
| `store.rs` | 21.9 KB | 632 | Rust research/enrichment `store`. |
| `types.rs` | 9.8 KB | 317 | Rust research/enrichment `types`. |

## `src-tauri/src/research/gnomad`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `allele_norm.rs` | 2.1 KB | 70 | Rust research/enrichment `allele_norm`. |
| `batch.rs` | 7.6 KB | 234 | Rust research/enrichment `batch`. |
| `cache.rs` | 22.2 KB | 665 | Rust research/enrichment `cache`. |
| `commands.rs` | 4.8 KB | 129 | Rust research/enrichment `commands`. |
| `config.rs` | 9.3 KB | 224 | Rust research/enrichment `config`. |
| `graphql.rs` | 9.5 KB | 269 | Rust research/enrichment `graphql`. |
| `lookup.rs` | 15.8 KB | 531 | Rust research/enrichment `lookup`. |
| `manifest.rs` | 13.5 KB | 382 | Rust research/enrichment `manifest`. |
| `mod.rs` | 809 B | 27 | Rust research/enrichment `mod`. |
| `readiness.rs` | 18.7 KB | 538 | Rust research/enrichment `readiness`. |
| `schema.rs` | 6.2 KB | 178 | Rust research/enrichment `schema`. |
| `types.rs` | 13.4 KB | 420 | Rust research/enrichment `types`. |
| `validate.rs` | 5.5 KB | 153 | Rust research/enrichment `validate`. |
| `variants.rs` | 4.1 KB | 110 | Look up gnomAD population frequency for exact variants identified by position and alleles, as opposed to the rsID-keyed array paths. |
| `vcf_local.rs` | 6.8 KB | 189 | Rust research/enrichment `vcf_local`. |
| `vcf_parse.rs` | 6.2 KB | 201 | Rust research/enrichment `vcf_parse`. |
| `vcf_remote.rs` | 10.3 KB | 321 | Rust research/enrichment `vcf_remote`. |

## `src-tauri/src/research/vector_store`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `chroma.rs` | 16.8 KB | 505 | Chroma HTTP dense vector adapter (self-host / cloud). |
| `mod.rs` | 19.3 KB | 580 | Provider-agnostic vector store facade for research dense indexing/search. |
| `pinecone.rs` | 15.6 KB | 453 | Pinecone dense vector adapter (index host + Api-Key). |
| `weaviate.rs` | 16.9 KB | 472 | Weaviate dense vector adapter (objects batch + GraphQL nearVector). |

## `src-tauri/testdata`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `synthetic_23andme_grch38.csv` | 180 B | 5 | Synthetic parser fixture; no user DNA. |
| `synthetic_23andme_grch38.txt` | 177 B | 5 | Synthetic parser fixture; no user DNA. |
| `synthetic_ancestry_grch37.csv` | 184 B | 5 | Synthetic parser fixture; no user DNA. |
| `synthetic_ancestry_grch37.tsv` | 183 B | 5 | Synthetic parser fixture; no user DNA. |
| `synthetic_demo_ancestry_grch37.csv` | 13.6 KB | 586 | Synthetic parser fixture; no user DNA. |

## `src-tauri/testdata/pack_update`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `README.md` | 694 B | 10 | Synthetic parser fixture; no user DNA. |
| `test-public-key.pub` | 152 B | 1 | Synthetic parser fixture; no user DNA. |

## `src-tauri/testdata/pack_update/bundle`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `core.json` | 1.8 KB | 44 | Synthetic parser fixture; no user DNA. |
| `manifest.json` | 114 B | 9 | Synthetic parser fixture; no user DNA. |
| `pack-bundle.json` | 462 B | 20 | Synthetic parser fixture; no user DNA. |
| `pack-bundle.json.sig` | 404 B | 1 | Synthetic parser fixture; no user DNA. |

## `src-tauri/testdata/pack_update/src`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `core.json` | 1.8 KB | 44 | Synthetic parser fixture; no user DNA. |
| `manifest.json` | 114 B | 9 | Synthetic parser fixture; no user DNA. |

## `src-tauri/tests`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `dna_import_timing.rs` | 4.9 KB | 135 | Rust `dna_import_timing.rs`. |

## `src-tauri/windows`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `hooks.nsh` | 3.7 KB | 97 | NSIS hooks: delete a library only on request; protect it from old uninstallers. |

## `src/lib/api`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `chatgpt.ts` | 1.2 KB | 33 | Tauri bindings for "Continue with ChatGPT" (ChatGPT plan usage). |
| `offlineStorage.test.ts` | 6.3 KB | 130 | Tests for `offlineStorage`. |
| `offlineStorage.ts` | 5.9 KB | 140 | Typed wrappers and pure helpers for the offline storage commands. |
| `tauri.ts` | 38.7 KB | 1,352 | Tauri command invocation wrapper API layer. |

## `src/lib/components/agent`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `AgentQuickLaunch.svelte` | 3.8 KB | 135 | Component to render shortcuts for high-impact genomic findings detected in the user's report. |
| `AgentReportView.svelte` | 7.2 KB | 261 | Svelte UI component `AgentReportView`. |
| `AgentResearchPanel.svelte` | 14.9 KB | 403 | Svelte UI component `AgentResearchPanel`. |
| `AgentRunner.svelte` | 4.4 KB | 168 | Svelte UI component `AgentRunner`. |
| `AgentSetupForm.svelte` | 10.5 KB | 352 | Advanced setup form for genomics research agent including dynamic target selectors. |
| `AutonomousScanSection.svelte` | 15.4 KB | 517 | Autonomous scanning controls and save path configurations for the Genomics Research Agent. |
| `DiscoveredVariantsList.svelte` | 8.5 KB | 302 | List view and checklist categorization for discovered genomic variants. |

## `src/lib/components/ai`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `AccessibleActions.test.ts` | 1.1 KB | 34 | Tests for `AccessibleActions`. |
| `AiAssistantPanel.svelte` | 24.6 KB | 593 | Svelte UI component `AiAssistantPanel`. |
| `askAiLayout.styles.test.ts` | 9.8 KB | 204 | Ask AI design guard (design round, 2026-12-19): the tab fills the viewport, the composer is pinned and always visible, the history rail is collapsible, suggested questions are a…. |
| `BiohackingProfileSection.svelte` | 2.6 KB | 55 | Svelte UI component `BiohackingProfileSection`. |
| `ChatInput.svelte` | 3.8 KB | 113 | Svelte UI component `ChatInput`. |
| `ChatMessages.svelte` | 6.7 KB | 177 | Svelte UI component `ChatMessages`. |
| `ChatModals.svelte` | 7.9 KB | 295 | Svelte UI component `ChatModals`. |
| `ChatPrivacyLine.svelte` | 2.9 KB | 76 | The one calm privacy line above the composer. |
| `ChatSettingsDrawer.svelte` | 5.6 KB | 189 | Svelte UI component `ChatSettingsDrawer`. |
| `ChatSidebar.svelte` | 4.8 KB | 140 | Svelte UI component `ChatSidebar`. |
| `ChatWindow.svelte` | 10.7 KB | 326 | Svelte UI component `ChatWindow`. |
| `CycleDiaryEditor.svelte` | 8.6 KB | 311 | Svelte UI component `CycleDiaryEditor`. |
| `EvidenceLibraryPanel.svelte` | 14.3 KB | 438 | Svelte UI component `EvidenceLibraryPanel`. |
| `ReproductiveContextEditor.svelte` | 6.5 KB | 220 | Svelte UI component `ReproductiveContextEditor`. |
| `ReproductiveEditors.styles.test.ts` | 1.2 KB | 27 | CSS/layout tests for `ReproductiveEditors`. |
| `VectorResearchCitations.svelte` | 10.2 KB | 343 | Svelte UI component `VectorResearchCitations`. |
| `VectorResearchCitations.tooltip.test.ts` | 675 B | 14 | Tests for `VectorResearchCitations.tooltip`. |
| `WelcomeChat.svelte` | 5.0 KB | 120 | Ask AI empty state: a friendly title, one lead sentence and the suggested questions as a card grid that fills the column. |

## `src/lib/components/ai/evidence`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ActionabilityMatrix.svelte` | 3.8 KB | 117 | Svelte UI component `ActionabilityMatrix`. |
| `ActionabilityMatrix.tooltip.test.ts` | 677 B | 14 | Tests for `ActionabilityMatrix.tooltip`. |
| `CandidateFindingsPanel.svelte` | 5.4 KB | 121 | Svelte UI component `CandidateFindingsPanel`. |
| `EvidenceCorpusOverview.svelte` | 3.4 KB | 100 | Svelte UI component `EvidenceCorpusOverview`. |
| `EvidenceQualityDashboard.svelte` | 9.1 KB | 320 | Svelte UI component `EvidenceQualityDashboard`. |
| `EvidenceResultsList.svelte` | 9.6 KB | 359 | Svelte UI component `EvidenceResultsList`. |
| `EvidenceResultsList.tooltip.test.ts` | 809 B | 16 | Tests for `EvidenceResultsList.tooltip`. |
| `EvidenceSearchForm.svelte` | 4.7 KB | 206 | Svelte UI component `EvidenceSearchForm`. |
| `EvidenceSearchToolbar.svelte` | 8.4 KB | 239 | Svelte UI component `EvidenceSearchToolbar`. |
| `EvidenceSearchToolbar.tooltip.test.ts` | 687 B | 13 | Tests for `EvidenceSearchToolbar.tooltip`. |
| `EvidenceSourcesSidebar.svelte` | 2.0 KB | 96 | Svelte UI component `EvidenceSourcesSidebar`. |
| `FindingsNavigator.svelte` | 11.5 KB | 365 | Svelte UI component `FindingsNavigator`. |
| `PathwayFlowPanel.svelte` | 3.3 KB | 111 | Svelte UI component `PathwayFlowPanel`. |
| `QdrantResultsList.svelte` | 4.5 KB | 123 | Svelte UI component `QdrantResultsList`. |
| `SimilarAssociationsPanel.svelte` | 2.9 KB | 95 | Svelte UI component `SimilarAssociationsPanel`. |
| `TraitClusterPanel.svelte` | 3.5 KB | 104 | Svelte UI component `TraitClusterPanel`. |
| `VectorAtlasPanel.svelte` | 11.8 KB | 365 | Svelte UI component `VectorAtlasPanel`. |
| `VectorAtlasPanel.tooltip.test.ts` | 1.3 KB | 24 | Tests for `VectorAtlasPanel.tooltip`. |
| `VectorEvidenceCard.svelte` | 14.5 KB | 453 | Svelte UI component `VectorEvidenceCard`. |
| `VectorEvidenceTooltip.test.ts` | 1.3 KB | 25 | Tests for `VectorEvidenceTooltip`. |

## `src/lib/components/ai/settings`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `AdvancedSettingsSection.svelte` | 15.2 KB | 386 | Svelte UI component `AdvancedSettingsSection`. |
| `AdvancedSettingsSection.tooltip.test.ts` | 1.3 KB | 27 | Tests for `AdvancedSettingsSection.tooltip`. |
| `ChatGptConnectionCard.svelte` | 3.4 KB | 110 | Svelte UI component `ChatGptConnectionCard`. |
| `ConnectionModelSection.svelte` | 16.1 KB | 518 | Svelte UI component `ConnectionModelSection`. |
| `GenomicContextSection.svelte` | 4.6 KB | 167 | Svelte UI component `GenomicContextSection`. |
| `InferenceSettingsSection.svelte` | 9.5 KB | 290 | Svelte UI component `InferenceSettingsSection`. |
| `QdrantResearchSettingsDetails.svelte` | 8.5 KB | 216 | Svelte UI component `QdrantResearchSettingsDetails`. |
| `SystemPromptSection.svelte` | 1.4 KB | 56 | Svelte UI component `SystemPromptSection`. |
| `VectorResearchSettingsSection.svelte` | 6.3 KB | 188 | Svelte UI component `VectorResearchSettingsSection`. |

## `src/lib/components/common`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `AppBootstrapScreen.styles.test.ts` | 8.4 KB | 144 | CSS/layout tests for `AppBootstrapScreen`. |
| `AppBootstrapScreen.svelte` | 20.2 KB | 644 | Full-screen startup / reference-sync / DNA-import loading surface. |
| `AppUpdateHost.svelte` | 7.0 KB | 202 | Launch-time updater host: banner, confirm, download, relaunch. |
| `CatalogStatusStrip.svelte` | 6.2 KB | 130 | One slim, single-line status bar on the report page for the reference databases. |
| `EmptyState.copy.test.ts` | 2.4 KB | 46 | Tests for `EmptyState.copy`. |
| `EmptyState.svelte` | 6.9 KB | 155 | The setup guide shown until the first DNA profile exists. |
| `GlobalDialogs.styles.test.ts` | 1.6 KB | 40 | CSS/layout tests for `GlobalDialogs`. |
| `GlobalDialogs.svelte` | 4.4 KB | 108 | Global dialog backdrop rendering alerts, confirms, and choices. |
| `HelpCenter.svelte` | 15.1 KB | 187 | Svelte UI component `HelpCenter`. |
| `ImportWorkspaceState.styles.test.ts` | 2.9 KB | 53 | CSS/layout tests for `ImportWorkspaceState`. |
| `ImportWorkspaceState.svelte` | 15.4 KB | 524 | Svelte UI component `ImportWorkspaceState`. |
| `LibraryNotice.svelte` | 3.7 KB | 111 | Ask about a macOS library that needs attention (failed move, iCloud folder, older library). |
| `libraryNotice.test.ts` | 2.0 KB | 52 | Tests for `libraryNotice`. |
| `libraryNotice.ts` | 3.1 KB | 97 | Which library question to show, and in what words. |
| `setupSteps.test.ts` | 1.3 KB | 22 | Tests for `setupSteps`. |
| `setupSteps.ts` | 1.4 KB | 43 | Which first-run step a person is on. |
| `TabLoadingState.svelte` | 1.4 KB | 38 | What a lazily loaded tab shows while its code loads (or after loading failed). |
| `ThemeToggle.styles.test.ts` | 3.3 KB | 69 | CSS/layout tests for `ThemeToggle`. |
| `ThemeToggle.svelte` | 3.2 KB | 98 | Svelte UI component `ThemeToggle`. |
| `Tooltip.accessibility.test.ts` | 4.5 KB | 82 | Tests for `Tooltip.accessibility`. |
| `Tooltip.styles.test.ts` | 1.0 KB | 23 | CSS/layout tests for `Tooltip`. |
| `Tooltip.svelte` | 9.5 KB | 335 | Svelte UI component `Tooltip`. |
| `UpdateBanner.styles.test.ts` | 1.9 KB | 37 | CSS/layout tests for `UpdateBanner`. |
| `UpdateBanner.svelte` | 1.5 KB | 47 | Dismissible signed-update notification strip. |
| `ViewBar.svelte` | 1.3 KB | 31 | The one way a page is split into views (the Report tab: utils/reportViews.ts). |

## `src/lib/components/common/bootstrap`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `bootstrapCountUp.ts` | 1.1 KB | 43 | Eased count-up helper for bootstrap stat cards. |
| `BootstrapHelixBackdrop.svelte` | 2.9 KB | 114 | Svelte UI component `BootstrapHelixBackdrop`. |
| `BootstrapOverlay.svelte` | 3.9 KB | 126 | Svelte UI component `BootstrapOverlay`. |
| `BootstrapPhaseOrb.svelte` | 2.3 KB | 93 | Svelte UI component `BootstrapPhaseOrb`. |
| `bootstrapPhases.ts` | 4.3 KB | 138 | Bootstrap phase metadata, step labels, and in-flight ticker copy. |
| `bootstrapPipeline.ts` | 10.1 KB | 282 | Pure builders that turn raw startup / import state into the PipelineStep view-model drawn by PipelineStepList. |
| `BootstrapStatReveal.svelte` | 3.1 KB | 110 | Svelte UI component `BootstrapStatReveal`. |

## `src/lib/components/common/loading`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `AnimatedNumber.svelte` | 1.2 KB | 38 | Eased count-up for headline numbers so a freshly loaded report feels like it is resolving rather than appearing. |
| `CalmProgress.styles.test.ts` | 7.9 KB | 157 | Guard for the one calm "working" pattern (round 9, user: the scanning animation "is not very good"). |
| `CalmProgress.svelte` | 2.3 KB | 74 | the one calm "something is working" pattern. |
| `LoadingTelemetryStrip.svelte` | 3.6 KB | 94 | Three-cell readout under the progress bar: a stopwatch (elapsed), the current step, and a time-remaining estimate. |
| `PanelLoadingState.svelte` | 1.1 KB | 51 | Svelte UI component `PanelLoadingState`. |
| `PipelineProgressBar.svelte` | 2.1 KB | 60 | Segmented progress bar, one segment per pipeline step. |
| `PipelineStepList.svelte` | 3.6 KB | 88 | Vertical step list for loading surfaces. |
| `pipelineTypes.ts` | 1.9 KB | 59 | Shared view-model for the loading telemetry components (PipelineStepList, PipelineProgressBar, LoadingTelemetryStrip) so startup, resource sync, and DNA import all describe their…. |
| `SequencingHelix.svelte` | 1.2 KB | 31 | A small rotating double helix used while a report is prepared. |

## `src/lib/components/context`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ContextPanel.svelte` | 16.7 KB | 356 | Svelte UI component `ContextPanel`. |
| `ContextWorkspace.contract.test.ts` | 5.7 KB | 96 | Tests for `ContextWorkspace.contract`. |
| `DiaryPanel.svelte` | 4.6 KB | 113 | Svelte UI component `DiaryPanel`. |

## `src/lib/components/databases`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `databasesGuide.test.ts` | 3.6 KB | 63 | Tests for `databasesGuide`. |
| `databasesGuide.ts` | 4.8 KB | 115 | Decide the ONE thing to tell a person about the reference databases right now, and the one button that does it. |
| `DatabasesPage.svelte` | 6.1 KB | 137 | The Databases screen. |

## `src/lib/components/discovery`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `DiscoveryPanel.svelte` | 14.8 KB | 424 | In-app browser for genome × catalog associations beyond curated packs. |

## `src/lib/components/genome`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `GenomeMap.svelte` | 22.8 KB | 621 | Live database-backed chromosome visualization with interactive zoom, overlays, and comparison views. |
| `GenomeMap.tooltip.test.ts` | 2.2 KB | 41 | Tests for `GenomeMap.tooltip`. |

## `src/lib/components/import`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `GenomeImportPanel.svelte` | 4.5 KB | 109 | DNA ingestion panel for selecting and processing raw genomic data. |

## `src/lib/components/layout`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `AppShell.accessibility.test.ts` | 4.4 KB | 80 | Tests for `AppShell.accessibility`. |
| `AppShell.svelte` | 6.1 KB | 183 | Main layout grid wrapper for the Genomics Caddy application. |
| `navGroups.test.ts` | 1.2 KB | 29 | Tests for `navGroups`. |
| `navGroups.ts` | 2.3 KB | 70 | The app's destinations, in one place: the navigation rail draws them, the page routes them, and tests check them. |
| `NavRail.svelte` | 4.2 KB | 94 | The app's always-visible navigation: one icon and one word per destination, in the same place on every screen. |

## `src/lib/components/legal`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `LegalPrivacyPanel.svelte` | 4.3 KB | 136 | Null before the first DNA profile exists. |
| `LegalPrivacyPanel.test.ts` | 1.1 KB | 24 | Tests for `LegalPrivacyPanel`. |

## `src/lib/components/mcp`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `McpInstructions.svelte` | 10.8 KB | 376 | Tabbed setup-instructions panel for MCP client integrations. |
| `McpPanel.svelte` | 9.6 KB | 375 | Model Context Protocol (MCP) dynamic integration center (container shell). |
| `McpToolCatalog.svelte` | 6.1 KB | 254 | Expandable catalog of active MCP tools and their parameter schemas. |

## `src/lib/components/report`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ClinicalFindingsTable.copy.test.ts` | 5.8 KB | 97 | Tests for `ClinicalFindingsTable.copy`. |
| `ClinicalFindingsTable.svelte` | 16.0 KB | 505 | Svelte UI component `ClinicalFindingsTable`. |
| `clinicianPrint.test.ts` | 2.3 KB | 62 | Tests for `clinicianPrint`. |
| `clinicianPrint.ts` | 2.3 KB | 55 | Print the clinician sheet from its own element under document.body, outside the report's component tree. |
| `ClinicianPrintSheet.styles.test.ts` | 3.4 KB | 72 | CSS/layout tests for `ClinicianPrintSheet`. |
| `ClinicianPrintSheet.svelte` | 13.2 KB | 488 | Printable clinician summary (paper / PDF): one to two pages for typical and heavy reports, at most three when every capped table is full. |
| `ConfidencePill.svelte` | 2.9 KB | 63 | The evidence label on a result, as a pill that explains itself. |
| `ConfirmWithList.styles.test.ts` | 2.9 KB | 59 | Guard for the "Ways to check this" block on a marker card (detail pages): plain title, chips at 14px or more in sentence case, a labelled list, and a "show more" button that says…. |
| `ConfirmWithList.svelte` | 1.7 KB | 50 | Displays follow-up laboratory testing suggestions for a variant. |
| `ContextSummary.styles.test.ts` | 1.8 KB | 36 | CSS/layout tests for `ContextSummary`. |
| `ContextSummary.svelte` | 4.3 KB | 183 | Svelte UI component `ContextSummary`. |
| `ConvergencePanel.svelte` | 2.6 KB | 62 | "Where your results line up": traits that several of this person's own variants, in different genes and different packs, point at in the same direction. |
| `DashboardSummaryPanel.styles.test.ts` | 26.6 KB | 465 | CSS/layout tests for `DashboardSummaryPanel`. |
| `DashboardSummaryPanel.svelte` | 95.1 KB | 2,863 | Svelte UI component `DashboardSummaryPanel`. |
| `DiscoveredFindingsBanner.styles.test.ts` | 2.0 KB | 41 | CSS/layout tests for `DiscoveredFindingsBanner`. |
| `DiscoveredFindingsBanner.svelte` | 7.0 KB | 260 | Svelte UI component `DiscoveredFindingsBanner`. |
| `EffectDirectionBadge.svelte` | 1.1 KB | 34 | Badge displaying effect direction with plain-language explanation. |
| `EvidenceBadge.svelte` | 1017 B | 31 | Badge displaying scientific evidence tier (Tiers A-D) with tooltip. |
| `EvidenceLegend.svelte` | 1.2 KB | 26 | The one line that says an evidence level once when every result in a list rests on the same level ("All five rest on moderate evidence (several studies agree, not yet strong)."),…. |
| `FindingChangesPanel.svelte` | 2.2 KB | 51 | Shows what a ClinVar update changed among this profile's findings (new, reclassified, no longer listed). |
| `GeneScreenPanel.svelte` | 6.9 KB | 151 | Rare-syndrome gene screen on the report. |
| `GenomeWideConditionDiscovery.styles.test.ts` | 2.7 KB | 48 | CSS/layout tests for `GenomeWideConditionDiscovery`. |
| `GenomeWideConditionDiscovery.svelte` | 15.8 KB | 291 | Svelte UI component `GenomeWideConditionDiscovery`. |
| `LinkedConditionsPanel.styles.test.ts` | 2.7 KB | 51 | CSS/layout tests for `LinkedConditionsPanel`. |
| `LinkedConditionsPanel.svelte` | 6.9 KB | 139 | Show, for one variant, which conditions, lab measures and traits published studies link it to, which way the reported allele pushes each one, how strongly, and how many copies of…. |
| `NutrientAttentionCard.svelte` | 4.6 KB | 107 | "Nutrients worth attention", the card under the hero. |
| `NutrientDetails.svelte` | 6.7 KB | 151 | The fuller "Nutrients" block inside "Details for each result". |
| `PlanView.svelte` | 14.7 KB | 315 | Svelte UI component `PlanView`. |
| `RecommendationThemeCard.styles.test.ts` | 10.2 KB | 224 | CSS/layout tests for `RecommendationThemeCard`. |
| `RecommendationThemeCard.svelte` | 9.3 KB | 245 | One grouped recommendation (a RecommendationTheme) as a single calm card: a polarity chip (Lean toward / Limit / Keep an eye on), a bold action-first headline, one plain…. |
| `RecommendationThemeGroupList.svelte` | 7.8 KB | 169 | Render grouped recommendation themes for one area (food, supplements or activity) as labelled groups of RecommendationThemeCard in a two-column responsive grid. |
| `RecommendationThemeGuide.styles.test.ts` | 10.4 KB | 200 | CSS/layout tests for `RecommendationThemeGuide`. |
| `ReferenceIndex.svelte` | 5.7 KB | 208 | Svelte UI component `ReferenceIndex`. |
| `ReportChapter.svelte` | 3.3 KB | 92 | One chapter of the Report tab. |
| `ReportChapters.styles.test.ts` | 4.2 KB | 87 | CSS/layout tests for `ReportChapters`. |
| `ReportContextLine.svelte` | 3.4 KB | 78 | One slim, muted line that replaces the old row of overview tiles: how many report markers were checked (with an info tooltip) and the four finding counts as plain text links ("9…. |
| `ReportEvidence.styles.test.ts` | 9.4 KB | 182 | Guards for the evidence pill that explains itself (ConfidencePill), where it is used, and the hero's two-column frame with its side column and secondary button…. |
| `ReportExportActions.styles.test.ts` | 5.9 KB | 106 | CSS/layout tests for `ReportExportActions`. |
| `ReportExportActions.svelte` | 9.5 KB | 300 | The report actions in the side column of the first-screen hero card (ReportHero): ONE primary "Save personal report" button and one quiet "Share or export" menu holding every…. |
| `ReportHeader.styles.test.ts` | 4.0 KB | 75 | CSS/layout tests for `ReportHeader`. |
| `ReportHeader.svelte` | 5.5 KB | 169 | The title row of the Report tab: the page's h2 ("Your DNA summary"). |
| `ReportHero.svelte` | 7.3 KB | 150 | The first card of the Report tab. |
| `ReportHome.styles.test.ts` | 16.9 KB | 301 | Guards for the first screen of the Report tab: the hero card with "Start here" and "At a glance", the three quick cards, the folded paragraph, the slim context line, and the way…. |
| `reportHome.test.ts` | 15.0 KB | 291 | Tests for `reportHome`. |
| `reportHome.ts` | 11.2 KB | 237 | Plain wording and small helpers for the first screen of the Report tab (the hero, the "At a glance" list, the three quick cards and the slim context line). |
| `ReportKeyboard.styles.test.ts` | 5.5 KB | 102 | Keyboard and focus guards for the round-7 report components (polish round, 2026-12-21): every control is a real button or a native disclosure (so Tab, Enter and Space work in DOM…. |
| `ReportLoadingState.svelte` | 4.2 KB | 112 | Svelte UI component `ReportLoadingState`. |
| `ReportNarrative.svelte` | 2.6 KB | 68 | Two quiet disclosures under the first screen. |
| `ReportNutrients.styles.test.ts` | 15.1 KB | 255 | Guards for the nutrient-first parts of the Report: the "Nutrients worth attention" card, the quick cards that now show the nutrient on every food and say why a food is on the…. |
| `ReportPrint.styles.test.ts` | 5.3 KB | 98 | Guards for the native print of the Report's first screen (polish round, 2026-12-21): the "How to read this" panel prints with the result, every evidence note is open on paper (it…. |
| `ReportQuickCards.svelte` | 6.7 KB | 140 | A row of three small cards under the nutrient card: "Foods that supply these" (everyday foods, each showing the nutrient it is for, such as "salmon (omega-3)"), "Go easy on" (a…. |
| `ReportSummary.styles.test.ts` | 24.5 KB | 491 | CSS/layout tests for `ReportSummary`. |
| `ReportSummary.svelte` | 8.5 KB | 197 | "Your summary" in full: a plain story of what stands out, the ranked concerns as numbered cards (with one calm "review with your doctor" line), a short "Before you take a…. |
| `ReportSummaryWiring.test.ts` | 7.0 KB | 133 | Tests for `ReportSummaryWiring`. |
| `ReportView.controls.test.ts` | 9.5 KB | 156 | Tests for `ReportView.controls`. |
| `ReportView.styles.test.ts` | 7.8 KB | 137 | CSS/layout tests for `ReportView`. |
| `ReportView.svelte` | 42.7 KB | 1,186 | Svelte UI component `ReportView`. |
| `ReportViewPane.svelte` | 1.1 KB | 30 | One view of the Report tab (Overview, Health & medicines, Food & movement, All findings; utils/reportViews.ts). |
| `ReportViews.styles.test.ts` | 3.0 KB | 54 | CSS/layout tests for `ReportViews`. |
| `ReviewFirstList.styles.test.ts` | 4.2 KB | 89 | CSS/layout tests for `ReviewFirstList`. |
| `ReviewFirstList.svelte` | 12.5 KB | 303 | Report "Review first" list. |
| `SectionCard.styles.test.ts` | 7.0 KB | 115 | CSS/layout tests for `SectionCard`. |
| `SectionCard.svelte` | 17.6 KB | 556 | Card representing a thematic section of the genetic report. |
| `SourcesList.styles.test.ts` | 999 B | 22 | CSS/layout tests for `SourcesList`. |
| `SourcesList.svelte` | 3.8 KB | 141 | Formatted list of academic/clinical sources for genomic markers. |
| `SummaryConcernCard.svelte` | 6.1 KB | 148 | One ranked concern of "Your summary" as a calm numbered card: rank, plain headline, one line of why, a clearly separated "What to do" line, who it applies to, an evidence pill…. |
| `SummaryFoodLists.svelte` | 7.0 KB | 158 | The "What to eat" and "What to go easy on" lists of "Your summary" as scannable rows: a plain name, the concrete everyday foods as chips, one plain line, a text confidence chip,…. |
| `summaryLabels.ts` | 4.0 KB | 96 | Plain-language labels shared by the "Your summary" components and the food theme card, so the confidence, kind and benefit wording is written once. |
| `SummaryMedicineNotes.styles.test.ts` | 3.9 KB | 73 | CSS/layout tests for `SummaryMedicineNotes`. |
| `SummaryMedicineNotes.svelte` | 3.3 KB | 69 | The short "Before you take a medicine" block of "Your summary". |
| `VariantCard.styles.test.ts` | 14.2 KB | 242 | Reference enrichment chips. |
| `VariantCard.svelte` | 25.8 KB | 540 | Svelte UI component `VariantCard`. |
| `VectorPromotedSection.styles.test.ts` | 1.6 KB | 39 | CSS/layout tests for `VectorPromotedSection`. |
| `VectorPromotedSection.svelte` | 8.9 KB | 265 | Svelte UI component `VectorPromotedSection`. |
| `WarningBlocks.svelte` | 3.1 KB | 86 | Aggregated safety warnings, diagnostic limitations, and clinical validation flags. |
| `WarningBlocks.test.ts` | 1.5 KB | 34 | Tests for `WarningBlocks`. |

## `src/lib/components/research`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `GnomadSetupPanel.svelte` | 15.0 KB | 507 | Svelte UI component `GnomadSetupPanel`. |
| `OfflineDataPanel.svelte` | 3.9 KB | 109 | A pointer from Research to the one Databases panel, where reference files are downloaded, updated and removed. |
| `OfflineDataPanel.update-state.test.ts` | 987 B | 27 | Tests for `OfflineDataPanel.update-state`. |
| `PackDraftPanel.svelte` | 6.8 KB | 221 | Export reviewable marker-pack drafts and merge into research_found only. |
| `ResearchConnectionCard.svelte` | 16.1 KB | 482 | Svelte UI component `ResearchConnectionCard`. |
| `ResearchConnectionEditForm.svelte` | 5.7 KB | 169 | Svelte UI component `ResearchConnectionEditForm`. |
| `ResearchConnectionTooltip.test.ts` | 1.2 KB | 24 | Tests for `ResearchConnectionTooltip`. |
| `ResearchFoundReviewPanel.svelte` | 11.5 KB | 371 | Curate research_found markers — fill alleles, edit, drop, opt-in to reports. |
| `ResearchJobActionsPanel.svelte` | 6.6 KB | 191 | Svelte UI component `ResearchJobActionsPanel`. |
| `ResearchJobCard.svelte` | 3.3 KB | 131 | Svelte UI component `ResearchJobCard`. |
| `ResearchJobControls.svelte` | 6.6 KB | 220 | Svelte UI component `ResearchJobControls`. |
| `ResearchJobProgressPanel.svelte` | 19.1 KB | 524 | Svelte UI component `ResearchJobProgressPanel`. |
| `ResearchJobProgressTooltip.test.ts` | 801 B | 15 | Tests for `ResearchJobProgressTooltip`. |
| `ResearchLiveFindings.svelte` | 5.3 KB | 139 | Svelte UI component `ResearchLiveFindings`. |
| `ResearchLiveLog.svelte` | 2.8 KB | 96 | Svelte UI component `ResearchLiveLog`. |
| `ResearchPanel.svelte` | 24.8 KB | 775 | Svelte UI component `ResearchPanel`. |
| `ResearchScopeSection.styles.test.ts` | 1.1 KB | 23 | CSS/layout tests for `ResearchScopeSection`. |
| `ResearchScopeSection.svelte` | 14.9 KB | 466 | Svelte UI component `ResearchScopeSection`. |
| `ResearchStandaloneTooltip.test.ts` | 780 B | 23 | Tests for `ResearchStandaloneTooltip`. |
| `ResearchSurfaceTooltip.test.ts` | 1023 B | 19 | Tests for `ResearchSurfaceTooltip`. |
| `VectorViewerPanel.svelte` | 8.0 KB | 261 | Browse indexed vectors + optional Qdrant named-vector semantic search. |

## `src/lib/components/samples`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ProfileChooser.styles.test.ts` | 5.4 KB | 96 | CSS/layout tests for `ProfileChooser`. |
| `ProfileChooser.svelte` | 5.0 KB | 120 | The calm "Whose results do you want to open?" screen shown at start when two or more profiles exist and no remembered choice applies. |
| `SampleList.svelte` | 4.4 KB | 115 | Displays a list of active imported genomic profiles. |

## `src/lib/components/search`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `exploreShells.styles.test.ts` | 3.8 KB | 72 | CSS/layout tests for `exploreShells`. |
| `LocalReferenceBrowser.svelte` | 11.2 KB | 286 | Svelte UI component `LocalReferenceBrowser`. |
| `VariantSearchPanel.svelte` | 11.8 KB | 306 | Premium raw genotype + local reference database browser. |

## `src/lib/components/settings`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `ConnectionsPanel.styles.test.ts` | 1013 B | 21 | CSS/layout tests for `ConnectionsPanel`. |
| `ConnectionsPanel.svelte` | 29.2 KB | 883 | Advanced Connections hub for Ollama + multi-provider vector DB. |
| `MarkerPacksPanel.styles.test.ts` | 1.4 KB | 28 | CSS/layout tests for `MarkerPacksPanel`. |
| `MarkerPacksPanel.svelte` | 12.7 KB | 309 | Settings panel for the marker packs installed on this computer. |
| `ReferenceStoragePanel.svelte` | 13.5 KB | 306 | Settings > Data & updates > "Storage". |
| `ReferenceStoragePanel.test.ts` | 3.4 KB | 65 | Tests for `ReferenceStoragePanel`. |
| `SettingsDialog.svelte` | 6.9 KB | 179 | One home for app-level preferences, split into three pages so nothing is a long scroll: General (appearance, library folder, connections), Data & updates (genome assembly and…. |
| `StartupProfileSetting.svelte` | 2.0 KB | 54 | Settings, General, "Open at start": ask which profile to open each time, or always open one. |

## `src/lib/components/sidebar`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `DataStatusCard.svelte` | 7.0 KB | 163 | The update checks inside the sidebar's "Reference data" card (Details): one answer to "is everything up to date?" for the app, the marker packs, the reference databases and the…. |
| `DownloadProgressDetails.styles.test.ts` | 1.5 KB | 31 | CSS/layout tests for `DownloadProgressDetails`. |
| `DownloadProgressDetails.svelte` | 4.4 KB | 150 | Svelte UI component `DownloadProgressDetails`. |
| `LibraryPanel.styles.test.ts` | 1.3 KB | 34 | CSS/layout tests for `LibraryPanel`. |
| `LibraryPanel.svelte` | 5.2 KB | 150 | Open, change, reset, and erase the resolved library folder. |
| `ProgressTrack.svelte` | 1.4 KB | 46 | Svelte UI component `ProgressTrack`. |
| `referenceActivity.test.ts` | 10.8 KB | 239 | Tests for `referenceActivity`. |
| `referenceActivity.ts` | 9.6 KB | 215 | Pure "what is the app doing with reference data right now?" model. |
| `referenceDatabaseInfo.test.ts` | 8.0 KB | 167 | Tests for `referenceDatabaseInfo`. |
| `referenceDatabaseInfo.ts` | 8.3 KB | 165 | The ONE source of plain copy about each reference database: what it is, what it adds to the report, what is lost without it, and who publishes it. |
| `ReferenceDatabaseRow.svelte` | 6.0 KB | 154 | One reference database in the sidebar. |
| `referenceDatabases.test.ts` | 24.1 KB | 531 | Tests for `referenceDatabases`. |
| `referenceDatabases.ts` | 31.0 KB | 683 | Pure state model for the sidebar's "Reference databases" section. |
| `ReferenceDatabases.wiring.test.ts` | 11.6 KB | 205 | Tests for `ReferenceDatabases.wiring`. |
| `ReferenceDatabasesPanel.svelte` | 4.1 KB | 103 | The sidebar's ONE "Reference data" card: a plain status line ("All set", "4 of 9 databases ready", "Downloading…"), one calm sentence, a single primary action when something is…. |
| `referenceDataCard.test.ts` | 5.2 KB | 109 | Tests for `referenceDataCard`. |
| `referenceDataCard.ts` | 3.8 KB | 100 | The plain wording of the sidebar's one "Reference data" card: a one-line status ("All set", "4 of 9 databases ready", "Downloading…"), one calm sentence under it, and the single…. |
| `Sidebar.svelte` | 97.2 KB | 2,272 | Svelte UI component `Sidebar`. |
| `Sidebar.update-state.test.ts` | 8.1 KB | 116 | Tests for `Sidebar.update-state`. |
| `sidebarSurfaces.styles.test.ts` | 9.6 KB | 194 | CSS/layout tests for `sidebarSurfaces`. |

## `src/lib/constants`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `chromosomeLayout.ts` | 779 B | 18 | GRCh38 chromosome lengths and display order for the genome map heatbar. |
| `traitCategories.test.ts` | 1.3 KB | 33 | Tests for `traitCategories`. |
| `traitCategories.ts` | 564 B | 18 | UI discovery categories derived from the shared research taxonomy resource. |

## `src/lib/dev`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `loadingLabScenarios.test.ts` | 1.8 KB | 46 | Unit tests for the permanent loading-lab fixtures. |
| `loadingLabScenarios.ts` | 5.4 KB | 195 | Scripted loader states for the permanent /__loading-lab route and its unit tests. |
| `summaryPreviewFixtures.ts` | 21.6 KB | 531 | Synthetic fixtures for the dev-only /__summary-preview route and for the component tests: a full "Your summary", an empty one, a general-only one, guided food themes (with…. |
| `themePreviewFixtures.ts` | 10.2 KB | 240 | Synthetic RecommendationTheme fixtures for the dev-only /__themes-preview route and for the component tests. |

## `src/lib/marker-packs`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `actionability_guidance.json` | 144.3 KB | 3,920 | Food, supplement, lab, and medication prompt rules. |
| `activity_guardrails.json` | 21.6 KB | 567 | Support resource `activity_guardrails`: Use genotype as a weak context modifier for training questions while keeping symptoms, medical history, progression, and professional clearance ahead of genetic optimization. |
| `agent_research_prompts.json` | 5.1 KB | 49 | Curated marker pack `agent_research_prompts`: Agent Research Prompt Policy. |
| `ai_prompt_helpers.json` | 3.4 KB | 88 | Curated marker pack `ai_prompt_helpers`: Dynamic AI Helper Prompts. |
| `ai_prompt_policy.json` | 14.6 KB | 69 | Default AI instructions and forbidden-action policy. |
| `allergy_atopy_mast_cell.json` | 102.2 KB | 1,935 | Curated marker pack `allergy_atopy_mast_cell`: Allergy, Atopy & Mast-Cell Context. |
| `allergy_sensitivity_catalog.json` | 16.4 KB | 456 | Curated marker pack `allergy_sensitivity_catalog`: Allergy & Sensitivity Guidance Catalog. |
| `blood_groups_transfusion.json` | 88.1 KB | 1,557 | Selected ABO and red-cell antigen loci with transfusion confirmation guardrails. |
| `bone_growth_mineral_density.json` | 91.7 KB | 1,825 | Curated marker pack `bone_growth_mineral_density`: Bone Growth, Mineral Density & Skeletal Development. |
| `bpd_symptom_context.json` | 10.8 KB | 209 | Curated marker pack `bpd_symptom_context`: BPD symptom research context. |
| `callability_rules.json` | 11.6 KB | 326 | When a consumer-array row can or cannot score an assertion. |
| `cancer_confirmation_only.json` | 264.1 KB | 5,231 | Curated marker pack `cancer_confirmation_only`: High-Stakes Cancer Predisposition. |
| `cardiovascular.json` | 276.9 KB | 5,875 | Curated marker pack `cardiovascular`: Cardiovascular & Lipid Transport. |
| `clinvar_frequency_guard.json` | 601.2 KB | 1 | Curated marker pack `clinvar_frequency_guard`: ClinVar population-frequency guard. |
| `condition_integrations.json` | 27.7 KB | 517 | Curated marker pack `condition_integrations`: condition_integrations. |
| `connective_tissue.json` | 133.9 KB | 2,816 | Curated marker pack `connective_tissue`: Connective Tissue Laxity. |
| `consultation_modes.json` | 6.8 KB | 82 | Specialty-mode labels and routing for Connected Chat. |
| `core.json` | 96.3 KB | 2,252 | Curated marker pack `core`: Core Physiology Traits. |
| `cycle_support_guidance.json` | 92.1 KB | 1,838 | Support resource `cycle_support_guidance`: Provide cycle-, hormone-, androgen-, pelvic-, and fertility-context questions, local symptom tracking, low-risk support options, safety escalation, and clinical follow-up prompts…. |
| `dental_oral_health.json` | 60.6 KB | 1,242 | Curated marker pack `dental_oral_health`: Dental, Oral Health & Taste Context. |
| `diet_pattern_profiles.json` | 12.3 KB | 502 | Support resource `diet_pattern_profiles`: Reusable diet-pattern templates for user-declared values, medical constraints, allergies/intolerances, and biohacking goals. |
| `dietary_requirements.json` | 62.8 KB | 2,042 | Support resource `dietary_requirements`: Convert genetics, labs, symptoms, medical conditions, allergies, medications, values, religion/culture and user preference into food-level allow/avoid/emphasize/substitute…. |
| `digestive_gut_microbiome.json` | 160.3 KB | 2,859 | Curated marker pack `digestive_gut_microbiome`: Digestive, Gut & Microbiome Context. |
| `discovery_catalog.json` | 616.0 KB | 10,232 | Curated discovery targets for catalog scans and research UI. |
| `evidence_policy.json` | 19.3 KB | 386 | Shared evidence-tier, severity, and claim-frame wording. |
| `food_nutrient_matrix.json` | 27.0 KB | 1,169 | Support resource `food_nutrient_matrix`: Provide food-group tags, nutrient strengths, caution flags, and substitution logic for local meal filtering and food requirement reasoning. |
| `food_requirement_prompts.json` | 4.9 KB | 171 | Support resource `food_requirement_prompts`: Structured questions to capture hard food requirements, values, allergies, symptoms, labs and goals before generating diet guidance. |
| `hair_health_guidance.json` | 40.9 KB | 665 | Matched hair-trait context and symptom-led clinical follow-up boundaries. |
| `hematology.json` | 25.5 KB | 413 | HbS marker plus hemoglobinopathy, bleeding, thrombophilia, and hemolytic-disorder testing limits. |
| `hormones_reproductive.json` | 264.4 KB | 4,905 | Curated marker pack `hormones_reproductive`: Hormones, Reproductive Biology & PMDD Context. |
| `immune_autoimmune_general.json` | 144.4 KB | 2,691 | Curated marker pack `immune_autoimmune_general`: Immune & Autoimmune General Susceptibility. |
| `inflammation_support_guidance.json` | 12.2 KB | 399 | Support resource `inflammation_support_guidance`: Connect inflammatory-pathway markers to plain-language context, a short set of foundational food and routine cues, and measured follow-up without treating DNA as a measure of…. |
| `kidney_fluid_electrolytes.json` | 96.6 KB | 1,944 | Curated marker pack `kidney_fluid_electrolytes`: Kidney, Fluid Balance & Electrolytes. |
| `lab_overlays.json` | 6.6 KB | 226 | Curated marker pack `lab_overlays`: Lab Overlay Map. |
| `layperson_translations.json` | 419.3 KB | 5,268 | Plain-English marker copy for Simple mode. |
| `longevity_aging_resilience.json` | 110.3 KB | 2,114 | Curated marker pack `longevity_aging_resilience`: Longevity, Aging Resilience & Healthspan Context. |
| `manifest.json` | 9.7 KB | 179 | Pack catalog: ids, titles, and which JSON files load at runtime. |
| `meal_planning_rules.json` | 5.0 KB | 156 | Support resource `meal_planning_rules`: Score, filter, and explain meal/food recommendations using hard requirements, soft goals, genetic context, lab context, and user preferences. |
| `metabolic.json` | 260.7 KB | 5,358 | Curated marker pack `metabolic`: Metabolic Health & T2D. |
| `muscle_performance_recovery.json` | 107.4 KB | 2,155 | Curated marker pack `muscle_performance_recovery`: Muscle Performance, Hypertrophy & Recovery. |
| `neuropsych.json` | 180.2 KB | 3,331 | Curated marker pack `neuropsych`: Neurotransmitter & Mood Resiliency. |
| `nutrients.json` | 173.2 KB | 3,549 | Curated marker pack `nutrients`: Nutrients & One-Carbon Methylation. |
| `pain_migraine_sensory.json` | 98.9 KB | 1,997 | Curated marker pack `pain_migraine_sensory`: Pain, Migraine & Sensory Processing. |
| `pgx.json` | 208.9 KB | 3,929 | Curated marker pack `pgx`: Pharmacogenomics (PGx). |
| `pgx_diplotype_guidance.json` | 21.9 KB | 394 | Support resource `pgx_diplotype_guidance`: Explain when the curated PGx marker components are incomplete and identify the clinical inputs required before a drug-specific phenotype or prescribing decision can be considered. |
| `phenotype_prompts.json` | 40.3 KB | 885 | Curated marker pack `phenotype_prompts`: Phenotype Prompt Library. |
| `prs_registry.json` | 3.8 KB | 146 | Curated marker pack `prs_registry`: PRS Registry. |
| `research_found.json` | 69 B | 4 | Protected pack for research-found drafts only. |
| `research_taxonomy.json` | 27.0 KB | 1,103 | Shared discovery labels, keyword routing, pack links, consultation hints. |
| `respiratory_airway.json` | 101.3 KB | 1,854 | Curated marker pack `respiratory_airway`: Respiratory, Airway & Oxygenation Context. |
| `runtime_validation_summary.json` | 6.1 KB | 150 | Curated source resource `runtime_validation_summary.json`. |
| `safety_guardrails.json` | 9.2 KB | 216 | Curated marker pack `safety_guardrails`: Global Safety Guardrails. |
| `skin_hair_dermatology.json` | 195.9 KB | 3,739 | Curated marker pack `skin_hair_dermatology`: Skin, Hair & Dermatology Context. |
| `sleep.json` | 88.5 KB | 2,076 | Curated marker pack `sleep`: Sleep & Circadian Rhythms. |
| `source_registry.json` | 150.3 KB | 2,045 | Registered citation sources for packs and support resources. |
| `supplement_safety.json` | 24.4 KB | 737 | Support resource `supplement_safety`: Keep genotype-informed supplement prompts food-first, lab-aware, medication-aware, and bounded by nutrient safety limits. |
| `thyroid_autoimmune.json` | 158.6 KB | 3,514 | Curated marker pack `thyroid_autoimmune`: Thyroid Hormone & Autoimmune Risk. |
| `user_diet_profile_schema.json` | 3.6 KB | 159 | Curated marker pack `user_diet_profile_schema`: User Diet Profile Schema. |

## `src/lib/research`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `liveProgress.svelte.ts` | 8.5 KB | 232 | Shared live sweep progress from Tauri `research:progress` events. |
| `mergeJobFromProgress.test.ts` | 1.9 KB | 65 | Tests for `mergeJobFromProgress`. |
| `mergeJobFromProgress.ts` | 1.9 KB | 60 | Merge a research:progress event into the UI job snapshot. |
| `researchEvents.ts` | 1.5 KB | 50 | Central Tauri event bridge for vector research progress + debug logs. |

## `src/lib/stores`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `referenceInventory.svelte.ts` | 6.9 KB | 199 | TypeScript `referenceInventory.svelte.ts`. |

## `src/lib/styles`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `a11yRound10.styles.test.ts` | 22.0 KB | 443 | CSS/layout tests for `a11yRound10`. |
| `bootstrap-animations.css` | 2.7 KB | 138 | Keyframes and motion tokens for the bootstrap splash screen. |
| `contrastPairs.styles.test.ts` | 23.3 KB | 426 | CSS/layout tests for `contrastPairs`. |
| `contrastTokensTestKit.ts` | 3.4 KB | 77 | Shared, pure colour maths for the static contrast tests (a11yRound10 and contrastPairs). |
| `design-tokens.css` | 4.3 KB | 162 | External stylesheet `design-tokens.css`. |
| `designPolish.styles.test.ts` | 11.1 KB | 237 | Guard for the design pass on the quieter tabs (Plan, Profile, More), the header and the tab bar (design round 4, 2026-12-19). |
| `layoutOverflow.styles.test.ts` | 5.0 KB | 104 | CSS/layout tests for `layoutOverflow`. |
| `motion.css` | 5.7 KB | 195 | Shared motion system for the main workspace. |
| `motion.styles.test.ts` | 1.9 KB | 50 | CSS/layout tests for `motion`. |
| `page-frame.css` | 3.0 KB | 82 | External stylesheet `page-frame.css`. |
| `pageFrame.styles.test.ts` | 7.9 KB | 170 | CSS/layout tests for `pageFrame`. |
| `polishRound8.styles.test.ts` | 7.0 KB | 147 | Guard for the round 8 polish: the Settings dialog, the Plan rows, Ask AI, the Explore sub-tabs and the More sub-tabs keep every reader-facing size at 14px or more, show no tiny…. |
| `polishRound9.styles.test.ts` | 13.5 KB | 282 | Guard for round 9 (legacy text sizes and emoji leftovers). |
| `print.css` | 9.8 KB | 393 | External stylesheet `print.css`. |
| `print.styles.test.ts` | 13.3 KB | 292 | Round 12: the printed report path, checked statically (the lead cannot print from the running app in QA). |
| `printReport.styles.test.ts` | 1.8 KB | 40 | CSS/layout tests for `printReport`. |
| `printSummary.styles.test.ts` | 7.0 KB | 127 | CSS/layout tests for `printSummary`. |
| `reportFrame.styles.test.ts` | 2.2 KB | 49 | CSS/layout tests for `reportFrame`. |
| `reportKeepAlive.styles.test.ts` | 2.7 KB | 53 | Coming back to the Report from another tab used to rebuild every marker card (seconds on a full report). |
| `reportLayout.styles.test.ts` | 5.7 KB | 119 | CSS/layout tests for `reportLayout`. |
| `reportSeverityTheme.test.ts` | 3.6 KB | 82 | Tests for `reportSeverityTheme`. |
| `sidebarTheme.test.ts` | 9.3 KB | 185 | Tests for `sidebarTheme`. |
| `skipLink.styles.test.ts` | 3.0 KB | 59 | CSS/layout tests for `skipLink`. |
| `stickyStack.styles.test.ts` | 8.7 KB | 159 | Guard for the lighter sticky stack (round 9, user 2026-12-21: at 900x1000 the profile header, the tab bar and the "Jump to" bar took about 200px). |
| `summaryTheme.styles.test.ts` | 11.7 KB | 217 | Light-theme guard for "Your summary", the food guide and the report chapters: every color comes from a theme token, every token those sheets use is defined for the light theme,…. |
| `theme.css` | 122.6 KB | 4,772 | Centralized CSS stylesheet for Genomics Caddy glassmorphic theme. |
| `themeControls.styles.test.ts` | 8.4 KB | 193 | CSS/layout tests for `themeControls`. |
| `undefinedVariables.styles.test.ts` | 1.3 KB | 34 | CSS/layout tests for `undefinedVariables`. |

## `src/lib/styles/components`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `advanced-settings-section.css` | 5.8 KB | 250 | External stylesheet `advanced-settings-section.css`. |
| `agent-research-panel.css` | 3.7 KB | 212 | External stylesheet `agent-research-panel.css`. |
| `ai-assistant-panel.css` | 1.3 KB | 42 | Ask AI shell: fills the viewport height under the page header (no page scroll for the chat itself), history rail \| chat column. |
| `calm-progress.css` | 2.1 KB | 96 | The one shared "working" pattern (CalmProgress.svelte, and the same track classes where a screen draws its own bar): a plain 14px status line above a thin 4px track. |
| `catalog-status-strip.css` | 3.3 KB | 151 | The reference-data status bar on the report page: ONE slim line (about 36px) of text, one small progress track and the action buttons. |
| `chat-messages.css` | 11.9 KB | 211 | Ask AI transcript: speaker rows, message bodies, reasoning and safety blocks, rendered markdown, loading and error states. |
| `chat-privacy.css` | 2.2 KB | 90 | The calm privacy line above the Ask AI composer (replaces the amber box) and its "Details" panel. |
| `chat-settings-drawer.css` | 1.8 KB | 64 | Ask AI right drawer shell and the shared accordion used by every settings section. |
| `chat-sidebar.css` | 6.8 KB | 223 | Ask AI history rail: Consults/Evidence switch, "New consultation" and the consultation list. |
| `chat-welcome.css` | 6.1 KB | 201 | Ask AI empty state: title and lead, model status cards, and the suggested-question card grid. |
| `chat-window.css` | 10.8 KB | 376 | Ask AI chat column: header, scroll area, follow-up chips and the pinned dock (privacy line + composer). |
| `chatgpt-connection.css` | 2.6 KB | 117 | "Continue with ChatGPT" connection card and the provider switch in Ask AI settings. |
| `connections-panel.css` | 8.3 KB | 445 | Advanced → Connections: Ollama + vector DB setup, host probe, model ops. |
| `context-panel.css` | 4.5 KB | 218 | Profile Context workspace: stacked field chrome that survives WebKitGTK first paint (do not keep these rules in a Svelte scoped <style> block). |
| `data-status-card.css` | 3.7 KB | 169 | The update checks inside the sidebar's "Reference data" card (Details): one row each for the app, marker packs, reference databases and genome map. |
| `databases-page.css` | 3.1 KB | 166 | The Databases screen: one "do this next" panel, then the list. |
| `diary-panel.css` | 1.8 KB | 79 | Diary tab: optional local tracker. |
| `discovery-panel.css` | 11.8 KB | 602 | Catalog discovery — premium findings browser. |
| `empty-state.css` | 4.1 KB | 208 | The setup guide: a numbered list with one open step. |
| `evidence-corpus-overview.css` | 2.3 KB | 138 | External stylesheet `evidence-corpus-overview.css`. |
| `evidence-library-panel.css` | 14.0 KB | 690 | External stylesheet `evidence-library-panel.css`. |
| `explore-help.css` | 1.1 KB | 37 | Collapsible "how to read this" notes on Explore surfaces. |
| `finding-rows.css` | 9.4 KB | 391 | Shared styling for compact finding rows, domain tags, polarity marks, and the evidence meter. |
| `findings-navigator.css` | 4.4 KB | 271 | External stylesheet `findings-navigator.css`. |
| `genome-map.css` | 18.6 KB | 957 | Chromosome Map — proportional karyotype visualization. |
| `global-dialogs.css` | 2.5 KB | 137 | Alert, confirm, and choice overlay using theme tokens. |
| `library-notice.css` | 969 B | 48 | Banner asking about a library that needs attention. |
| `library-panel.css` | 1.5 KB | 82 | Sidebar library-folder control using theme tokens. |
| `linked-conditions.css` | 4.4 KB | 223 | "What this variant is linked to" block on a marker card and the cross-marker "Where your results line up" list. |
| `loading-telemetry.css` | 6.1 KB | 330 | Loading telemetry: segmented progress bar + elapsed/step/remaining strip. |
| `local-reference-browser.css` | 6.5 KB | 328 | Local reference catalog browser (ClinVar / PharmGKB / ClinGen / GWAS / MANE). |
| `marker-packs-panel.css` | 3.5 KB | 181 | Marker packs section of the Settings dialog: bundle status, packs needing attention, update check, backups. |
| `marker-rows.css` | 2.2 KB | 95 | marker-rows.css: the findings inside one open health area, Simple mode. |
| `nav-rail.css` | 3.0 KB | 140 | The app's navigation: a rail on the far left, or a bar along the bottom at 900px and below (the same width at which the data sidebar becomes a drawer). |
| `page-header.css` | 2.4 KB | 85 | The shared page header for the quieter tabs (Plan, Profile: Context and Diary, More: Help). |
| `pipeline-steps.css` | 6.5 KB | 329 | Pipeline step list used by startup, reference sync, and DNA import. |
| `plan-view.css` | 9.9 KB | 405 | Layout for the "Your plan" tab: page header (shared page-header.css), the top-concerns rows, one tidy row of area filters, and one card per area with calm, readable action rows. |
| `profile-chooser.css` | 4.8 KB | 221 | "Whose results do you want to open?" (ProfileChooser.svelte). |
| `recommendation-theme-guide.css` | 6.0 KB | 253 | The plain food guide on RecommendationThemeCard (theme.guide: plain words, labelled food chips, Try this, Watch out, Why it helps tagged "General nutrition", word meanings) and…. |
| `recommendation-themes.css` | 8.0 KB | 372 | Styling for grouped recommendations: RecommendationThemeCard (one calm card per theme) and RecommendationThemeGroupList (labelled groups in a two-column responsive grid). |
| `reference-data-panel.css` | 8.7 KB | 477 | Settings > Data & updates: layout, catalog rows, readiness details, and the Liftover assembly card. |
| `reference-data-updates.css` | 5.5 KB | 241 | Settings > Data & updates: status pills, update-state callout, newer-version list, and bulk sync progress. |
| `reference-database-about.css` | 1.9 KB | 88 | the "About" disclosure inside one reference database row (sidebar Details). |
| `reference-databases.css` | 9.4 KB | 446 | The sidebar's ONE "Reference data" card: a plain status line, one calm sentence, a single primary action and a "Details" accordion (closed by default) holding the per-database…. |
| `reference-storage-panel.css` | 2.2 KB | 123 | Settings > Data & updates > Storage and removal. |
| `report-chapters.css` | 4.0 KB | 172 | Report tab chapters (ReportChapter.svelte). |
| `report-detail.css` | 13.5 KB | 570 | External stylesheet `report-detail.css`. |
| `report-evidence.css` | 3.2 KB | 89 | The evidence label that explains itself (ConfidencePill) and the one shared line above a list when every result rests on the same level ("All five rest on moderate evidence…. |
| `report-hero-layout.css` | 3.4 KB | 113 | The frame of the first-screen hero card (ReportHero): the headline block (words on the left, the "Start here" callout on the right, stacked on a narrow card), then the full-width…. |
| `report-home.css` | 12.0 KB | 478 | The first screen of the Report tab: the title row (ReportHeader), the hero card with "Start here" and the "At a glance" list (ReportHero), the three quick cards…. |
| `report-loading.css` | 2.2 KB | 110 | Trait-report preparation surface. |
| `report-nutrients.css` | 8.2 KB | 351 | The nutrient-first parts of the Report: the "Nutrients worth attention" card on the first screen (NutrientAttentionCard), the extra lines on the quick cards ("Foods that supply…. |
| `report-quick-cards.css` | 2.5 KB | 84 | The three quick cards under the nutrient card (ReportQuickCards): "Foods that supply these", "Go easy on" and "Before you take a medicine". |
| `report-summary-lists.css` | 6.4 KB | 272 | The food rows of "Your summary" (SummaryFoodLists: tiers, chips, General nutrition label), the short "Before you take a medicine" block (SummaryMedicineNotes) and the goal…. |
| `report-summary-print.css` | 3.1 KB | 93 | Native print (browser print dialog or preview) rules for "Your summary": ReportSummary, SummaryConcernCard, SummaryMedicineNotes and SummaryFoodLists. |
| `report-summary.css` | 12.7 KB | 498 | Styling for "Your summary": ReportSummary (the section), SummaryConcernCard (numbered ranked cards) and SummaryFoodLists (scannable eat / go-easy-on rows). |
| `report-views.css` | 1.3 KB | 52 | The four views of the Report tab and the bar that switches them (ViewBar.svelte inside .dashboard-v2). |
| `research-connection-card.css` | 6.2 KB | 355 | External stylesheet `research-connection-card.css`. |
| `research-job-controls.css` | 13.8 KB | 711 | External stylesheet `research-job-controls.css`. |
| `research-live-log.css` | 2.1 KB | 112 | External stylesheet `research-live-log.css`. |
| `research-panel.css` | 4.8 KB | 243 | External stylesheet `research-panel.css`. |
| `research-scope-section.css` | 5.7 KB | 322 | External stylesheet `research-scope-section.css`. |
| `sequencing-helix.css` | 5.7 KB | 152 | External stylesheet `sequencing-helix.css`. |
| `sequencingHelix.styles.test.ts` | 1.3 KB | 33 | CSS/layout tests for `sequencingHelix`. |
| `settings-dialog.css` | 4.4 KB | 209 | App settings modal (appearance, assembly, connections, library folder). |
| `sidebar-progress.css` | 1.7 KB | 92 | Progress track/fill, indexing and import status lines shared by the profile import card and the reference-data panel. |
| `sidebar.css` | 10.4 KB | 438 | Sidebar shell: the "Your DNA" profile list, the add-profile row and the footer (settings button + version). |
| `tab-loading.css` | 1.6 KB | 86 | Loading and failed states for a lazily loaded tab (TabLoadingState.svelte). |
| `theme-toggle.css` | 1.8 KB | 79 | Sidebar appearance switcher. |
| `update-banner.css` | 1.4 KB | 70 | Update banner and app-shell stack layout using theme tokens. |
| `variant-browser.css` | 8.4 KB | 406 | Raw genotype + reference catalog browser (the "Raw Browser" tab). |
| `vector-workbench.css` | 12.4 KB | 686 | Vector Research workbench: viewer, pack drafts, secondary tabs. |
| `view-bar.css` | 1.4 KB | 69 | The row that switches a page between its views, with page tools on the right. |

## `src/lib/types`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `agent.ts` | 2.5 KB | 104 | TypeScript interface definitions for Genomics Research Agent and Evidence-Grade Validation. |
| `api.ts` | 1.8 KB | 77 | Typed IPC payloads for Tauri commands in tauri.ts. |
| `genomics.ts` | 30.8 KB | 956 | Centralized TypeScript interface definitions for genetic data structures. |
| `research.ts` | 23.8 KB | 904 | TypeScript types for the Qdrant research loop and autonomous marker enrichment. |

## `src/lib/utils`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `actionabilityEngine.test.ts` | 66.7 KB | 1,545 | Tests for `actionabilityEngine`. |
| `actionabilityEngine.ts` | 85.6 KB | 2,176 | Derive dashboard diet / supplement / lab / activity / medication-safety guidance and top findings from a report. |
| `activityContext.ts` | 3.5 KB | 80 | Frontend logic `activityContext`. |
| `agentApis.ts` | 13.3 KB | 361 | Frontend logic `agentApis`. |
| `agentUiBridge.ts` | 54.9 KB | 1,328 | Dev/agent UI control surface for MCP and automated QA. |
| `agentUiBridge.visibility.test.ts` | 16.8 KB | 264 | Tests for `agentUiBridge.visibility`. |
| `agentUiQa.test.ts` | 17.4 KB | 404 | Tests for `agentUiQa`. |
| `agentUiQa.ts` | 15.4 KB | 404 | Pure helpers for the QA bridge's scroll, focus and key routes (no DOM access, unit-tested in agentUiQa.test.ts). |
| `agentUiQaDom.ts` | 24.2 KB | 620 | DOM side of the QA bridge's scroll, focus and key routes (the pure rules live in agentUiQa.ts). |
| `aiAssistantExportActions.ts` | 2.6 KB | 82 | Clipboard copy and markdown export actions for the AI consultation export modal. |
| `aiAssistantModelActions.ts` | 3.5 KB | 105 | Ollama model scan and detail loading for AiAssistantPanel. |
| `aiAssistantPreferences.ts` | 2.6 KB | 61 | Load persisted AI consultation UI preferences from localStorage. |
| `aiAssistantSendActions.ts` | 7.8 KB | 219 | Consultation prompt send/stop actions for AiAssistantPanel. |
| `aiAssistantSessionActions.test.ts` | 2.0 KB | 62 | Tests for `aiAssistantSessionActions`. |
| `aiAssistantSessionActions.ts` | 2.5 KB | 73 | Consultation session load/create/delete actions for AiAssistantPanel. |
| `aiAssistantVectorDiagnostics.ts` | 927 B | 29 | Vector research diagnostics loader for AiAssistantPanel. |
| `aiExport.test.ts` | 5.7 KB | 167 | Tests for `aiExport`. |
| `aiExport.ts` | 11.2 KB | 226 | Frontend logic `aiExport`. |
| `aiPrompt.test.ts` | 16.0 KB | 369 | Tests for `aiPrompt`. |
| `aiPrompt.ts` | 27.0 KB | 732 | Frontend logic `aiPrompt`. |
| `ancestryGroup.test.ts` | 1.9 KB | 52 | Tests for `ancestryGroup`. |
| `ancestryGroup.ts` | 2.8 KB | 56 | The optional "Ancestry background" a person can choose for a profile, and how it becomes the population group code the ranked summary reads. |
| `appUpdateState.ts` | 833 B | 29 | Why the last check failed, when it did; null otherwise. |
| `appVersion.test.ts` | 1.2 KB | 35 | Tests for `appVersion`. |
| `appVersion.ts` | 825 B | 22 | Frontend fallback used by preview builds and report exports outside Tauri. |
| `atlasColors.ts` | 939 B | 41 | Category → color mapping for the Vector Atlas scatter plot. |
| `auditMarkerSemantics.test.ts` | 1.7 KB | 41 | Tests for `auditMarkerSemantics`. |
| `callability.test.ts` | 2.1 KB | 41 | Tests for `callability`. |
| `callability.ts` | 7.0 KB | 174 | Frontend logic `callability`. |
| `catalogCategoryRouting.test.ts` | 3.0 KB | 78 | Tests for `catalogCategoryRouting`. |
| `catalogCategoryRouting.ts` | 4.1 KB | 119 | Dynamic routing for the research discovery catalog. |
| `chatParser.test.ts` | 1.9 KB | 52 | Tests for `chatParser`. |
| `chatParser.ts` | 8.3 KB | 238 | Frontend logic `chatParser`. |
| `chatProvider.test.ts` | 2.5 KB | 91 | Provider routing and disclosure tests for Ask AI. |
| `chatProvider.ts` | 2.0 KB | 49 | Which backend answers Ask AI consultations: a local/remote Ollama endpoint or the user's ChatGPT plan. |
| `chatSession.ts` | 1.6 KB | 60 | Consultation Chat Session Serialization & Persistence Helpers. |
| `clinicalPresentation.test.ts` | 850 B | 21 | Tests for `clinicalPresentation`. |
| `clinicalPresentation.ts` | 734 B | 17 | Keep the structured Clinical table actionable without making long follow-up lists widen or dominate a row. |
| `clinicianSummary.test.ts` | 17.9 KB | 402 | Tests for `clinicianSummary`. |
| `clinicianSummary.ts` | 29.6 KB | 654 | Frontend logic `clinicianSummary`. |
| `conditionEvidence.test.ts` | 27.5 KB | 695 | Tests for `conditionEvidence`. |
| `conditionEvidence.ts` | 47.2 KB | 1,104 | Frontend logic `conditionEvidence`. |
| `consultationChat.ts` | 10.7 KB | 344 | Ollama consultation streaming: RAG retrieval, primary response, optional safety review. |
| `consultationContextPack.test.ts` | 13.1 KB | 315 | Ask-scoped consultation context packer tests. |
| `consultationContextPack.ts` | 25.8 KB | 755 | Unified ask-scoped consultation context packer for Ollama and ChatGPT. |
| `consultationLabel.test.ts` | 2.3 KB | 53 | Tests for `consultationLabel`. |
| `consultationLabel.ts` | 2.8 KB | 73 | Readable, distinct labels for the consultation history rail. |
| `consultationSession.svelte.ts` | 3.6 KB | 92 | Manage active and historical chat sessions reactively. |
| `contentQualityAudit.test.ts` | 8.1 KB | 213 | Tests for `contentQualityAudit`. |
| `contextIndicators.test.ts` | 1.5 KB | 38 | Tests for `contextIndicators`. |
| `contextIndicators.ts` | 2.9 KB | 83 | Frontend logic `contextIndicators`. |
| `cycleDiary.test.ts` | 2.0 KB | 55 | Tests for `cycleDiary`. |
| `cycleDiary.ts` | 3.3 KB | 92 | Resource-backed local diary for explicitly selected menstrual/cycle contexts. |
| `cycleDiaryReview.test.ts` | 2.9 KB | 62 | Tests for `cycleDiaryReview`. |
| `cycleDiaryReview.ts` | 7.7 KB | 202 | Produce a bounded, observation-only summary of the local cycle diary. |
| `dataStatusSummary.test.ts` | 8.5 KB | 145 | Tests for `dataStatusSummary`. |
| `dataStatusSummary.ts` | 13.7 KB | 305 | Frontend logic `dataStatusSummary`. |
| `desktopContextMenu.test.ts` | 1.8 KB | 38 | Tests for `desktopContextMenu`. |
| `desktopContextMenu.ts` | 3.0 KB | 96 | Frontend logic `desktopContextMenu`. |
| `dialogState.svelte.ts` | 3.0 KB | 113 | Manage global alert, confirm, and multi-choice dialogs for Svelte 5. |
| `dialogState.test.ts` | 3.0 KB | 100 | Tests for `dialogState`. |
| `effectEvidence.test.ts` | 4.3 KB | 95 | Tests for `effectEvidence`. |
| `effectEvidence.ts` | 4.4 KB | 85 | Formats curated, source-checked effect sizes for exports. |
| `evidence.test.ts` | 4.3 KB | 112 | Tests for `evidence`. |
| `evidence.ts` | 9.9 KB | 243 | Evidence tier, direction, and severity display utility. |
| `evidenceSearch.ts` | 4.3 KB | 142 | Evidence library search orchestration (SQLite, Qdrant, workbench hybrid, corpus browse). |
| `exportInvariants.test.ts` | 8.5 KB | 216 | Tests for `exportInvariants`. |
| `exportTiers.ts` | 4.1 KB | 108 | One classification shared by every export so the personal report, clinician handoff, AI review, and JSON can never disagree about what a row means. |
| `findingChanges.test.ts` | 3.1 KB | 56 | Tests for `findingChanges`. |
| `findingChanges.ts` | 3.9 KB | 92 | Plain-language wording for "what changed since last time". |
| `findingIdentity.test.ts` | 8.0 KB | 235 | Tests for `findingIdentity`. |
| `findingIdentity.ts` | 13.2 KB | 372 | Canonical finding identity and topic grouping. |
| `findingsCatalog.ts` | 2.9 KB | 86 | Non-AI findings catalog: presets, labels, and sort options for individuals vs clinicians. |
| `findingSemantics.test.ts` | 8.5 KB | 206 | Tests for `findingSemantics`. |
| `findingSemantics.ts` | 6.7 KB | 150 | Frontend logic `findingSemantics`. |
| `foodGuide.test.ts` | 14.4 KB | 306 | Tests for `foodGuide`. |
| `foodGuide.ts` | 29.5 KB | 450 | Frontend logic `foodGuide`. |
| `foodGuide.types.ts` | 2.6 KB | 53 | Frontend logic `foodGuide.types`. |
| `functionDirection.ts` | 2.8 KB | 48 | Read the enzyme/transporter function direction a marker's own pack text states. |
| `geneScreen.test.ts` | 4.4 KB | 83 | Tests for `geneScreen`. |
| `geneScreen.ts` | 6.0 KB | 113 | Plain-language wording and search for the per-gene screen (SYNGAP1, SCN2A, BRCA1 and the other genes the marker packs flag as important but that a consumer SNP file rarely covers). |
| `genomewideConditionDiscovery.test.ts` | 7.0 KB | 177 | Tests for `genomewideConditionDiscovery`. |
| `genomewideConditionDiscovery.ts` | 9.9 KB | 250 | Frontend logic `genomewideConditionDiscovery`. |
| `genotype.test.ts` | 1.2 KB | 32 | Tests for `genotype`. |
| `genotype.ts` | 2.0 KB | 57 | Genotype extraction and normalization utility functions. |
| `hairDeltaPacks.test.ts` | 8.4 KB | 160 | Regression tests for the hair-pack curation delta (2026-12-10): corrected orientation/provenance, the unscored RSPO1 research gap, treatment-pharmacogenomics guardrails, and the…. |
| `image.ts` | 2.3 KB | 74 | Loads an image file, resizes it using HTML5 Canvas to a maximum dimension of 1024px, and converts it to a standard base64 JPEG format to prevent model context clutter. |
| `importProgress.test.ts` | 1.8 KB | 37 | Tests for `importProgress`. |
| `importProgress.ts` | 4.4 KB | 138 | Import progress vocabulary shared by the desktop import orchestrator and its full-screen pending view. |
| `keepInPlace.ts` | 1007 B | 19 | Keep a clicked row where it is on screen while something above it closes. |
| `keyboardActivation.ts` | 884 B | 24 | Make a click-only element (such as a selectable table row) work from the keyboard. |
| `layperson.test.ts` | 39.4 KB | 833 | Tests for `layperson`. |
| `layperson.ts` | 46.3 KB | 949 | Provide clear, plain-English translations for genetic marker impacts and meanings. |
| `linkedConditions.test.ts` | 16.1 KB | 276 | Tests for `linkedConditions`. |
| `linkedConditions.ts` | 22.6 KB | 465 | Frontend logic `linkedConditions`. |
| `loadingTelemetry.test.ts` | 3.0 KB | 73 | Unit tests for the loading telemetry formatters, ETA smoother, and step builders. |
| `loadingTelemetry.ts` | 6.3 KB | 165 | Pure helpers behind the loading telemetry UI (clock text, step durations, smoothed time-remaining estimates, and the monotonic report-step progress model). |
| `markerCardCopy.test.ts` | 7.6 KB | 161 | Tests for `markerCardCopy`. |
| `markerCardCopy.ts` | 7.3 KB | 151 | Plain, sentence-case copy for the small labels on the detail pages ("All markers by area"): the direction label, the "counts N DNA spots" label, the one status a card header…. |
| `markerPackAlleles.test.ts` | 28.3 KB | 481 | Regression tests for effect alleles that were curated backwards and later corrected against primary sources (GWAS Catalog, CPIC, ClinVar, dbSNP). |
| `markerPackDirections.test.ts` | 4.0 KB | 69 | Direction wording for tier A/B and clinically flagged pack rows that used to read "Direction not established". |
| `markerPackFrequencies.test.ts` | 8.3 KB | 156 | Pack data contract for the optional `effect_allele_frequency` field: the public frequency of the allele the engine COUNTS (the forward-strand effect allele), per population group. |
| `markerPacksState.svelte.ts` | 1.9 KB | 67 | Frontend logic `markerPacksState.svelte`. |
| `modalFocus.ts` | 2.9 KB | 77 | Keyboard focus rules for modal dialogs that are not native <dialog> elements. |
| `nutrientInsightRules.ts` | 18.9 KB | 388 | Frontend logic `nutrientInsightRules`. |
| `nutrientInsights.test.ts` | 22.7 KB | 455 | Tests for `nutrientInsights`. |
| `nutrientInsights.ts` | 14.0 KB | 308 | Frontend logic `nutrientInsights`. |
| `offlineDownloadProgress.test.ts` | 10.3 KB | 219 | Tests for `offlineDownloadProgress`. |
| `offlineDownloadProgress.ts` | 10.6 KB | 252 | Speed and time left stay hidden until this much of the transfer has been seen (3 s or 1 MiB), then show a calm line. |
| `offlineUpdates.test.ts` | 6.2 KB | 156 | Tests for `offlineUpdates`. |
| `offlineUpdates.ts` | 6.3 KB | 166 | Build a clear, named list of offline assets that need updates. |
| `ollamaSettings.test.ts` | 2.2 KB | 64 | Tests for `ollamaSettings`. |
| `ollamaSettings.ts` | 2.9 KB | 83 | Shared Ollama connection URL persistence for AI consultation and research panels. |
| `ollamaStream.isolation.test.ts` | 892 B | 25 | Tests for `ollamaStream.isolation`. |
| `ollamaStream.test.ts` | 622 B | 21 | Tests for `ollamaStream`. |
| `ollamaStream.ts` | 1.8 KB | 70 | Namespaced Ollama stream events — each stream uses a unique ID so concurrent consultation and agent runs cannot cross-contaminate chunks. |
| `packUpdateState.svelte.ts` | 2.2 KB | 56 | Shared result of the "is there a newer signed marker-pack update?" check. |
| `pageBootstrap.test.ts` | 4.9 KB | 132 | Tests for `pageBootstrap`. |
| `pageBootstrap.ts` | 4.8 KB | 127 | Application startup bootstrap sequence for the main dashboard page. |
| `pagePdfExport.test.ts` | 4.5 KB | 97 | Tests for `pagePdfExport`. |
| `pagePdfExport.ts` | 5.6 KB | 122 | Hidden "save this screen as a PDF" action for design reviews (Ctrl/Cmd+Shift+P). |
| `pageSampleHandlers.report.test.ts` | 13.2 KB | 393 | Tests for `pageSampleHandlers.report`. |
| `pageSampleHandlers.ts` | 15.8 KB | 499 | Sample import, deletion, and report generation handlers for the main dashboard page. |
| `personalSafetyContext.test.ts` | 2.5 KB | 78 | Tests for `personalSafetyContext`. |
| `personalSafetyContext.ts` | 5.1 KB | 150 | Structured, user-supplied context that can change how genomic findings are interpreted safely. |
| `pgxCoverage.ts` | 4.6 KB | 121 | Frontend logic `pgxCoverage`. |
| `pipelineClock.svelte.ts` | 4.0 KB | 122 | One reactive clock for a multi-step loading pipeline. |
| `plainConditionCopy.test.ts` | 4.0 KB | 80 | Tests for `plainConditionCopy`. |
| `plainConditionCopy.ts` | 5.8 KB | 116 | turn database labels (MedGen/HPO IDs, inheritance modes, review statuses, association types) into short sentences a non-medical reader can follow. |
| `plainReviewCopy.test.ts` | 15.7 KB | 280 | Tests for `plainReviewCopy`. |
| `plainReviewCopy.ts` | 14.6 KB | 287 | Plain-language display layer for the Report "Review first" list. |
| `planActions.test.ts` | 14.5 KB | 286 | Tests for `planActions`. |
| `planActions.ts` | 12.1 KB | 286 | Turn the existing ActionablePlan into one flat, domain-tagged action list so the Report rows and the Plan tab describe the same next steps. |
| `planRowCopy.test.ts` | 2.8 KB | 60 | Tests for `planRowCopy`. |
| `planRowCopy.ts` | 8.5 KB | 151 | Plain display words for the rows on the Plan tab and in the report's "what to do" lists: a sentence-case test name (with the clinical term in brackets when the short name needs…. |
| `presentationPreferences.test.ts` | 1.1 KB | 31 | Tests for `presentationPreferences`. |
| `presentationPreferences.ts` | 1.1 KB | 29 | Small, defensive preference boundary for report presentation mode. |
| `primaryCatalogs.ts` | 1018 B | 32 | Shared catalog ID lists for compact attention messaging and full sync status. |
| `printDialog.test.ts` | 2.9 KB | 86 | Tests for `printDialog`. |
| `printDialog.ts` | 1.6 KB | 34 | The one way the app opens the system print dialog after preparing the page for paper. |
| `printFlow.test.ts` | 2.4 KB | 65 | Tests for `printFlow`. |
| `printFlow.ts` | 1.6 KB | 31 | Keep the printed report readable on WebKit (macOS and Linux). |
| `profileContext.test.ts` | 8.9 KB | 189 | Tests for `profileContext`. |
| `profileContext.ts` | 11.3 KB | 328 | Canonical, profile-scoped user context. |
| `profileNames.test.ts` | 1.7 KB | 47 | Tests for `profileNames`. |
| `profileNames.ts` | 3.3 KB | 77 | A friendly name to draw for a profile. |
| `promptTemplates.test.ts` | 1.5 KB | 34 | Tests for `promptTemplates`. |
| `promptTemplates.ts` | 658 B | 9 | Render a resource-authored prompt template without silently dropping data. |
| `prsReadiness.ts` | 819 B | 28 | Frontend logic `prsReadiness`. |
| `qdrantRag.ts` | 4.8 KB | 130 | Format Qdrant vector hits for AI Consultation system prompts and UI citations. |
| `rankedSummary.exports.realPath.test.ts` | 25.8 KB | 489 | Tests for `rankedSummary.exports.realPath`. |
| `rankedSummaryContext.test.ts` | 14.3 KB | 247 | Ranked-summary rendering shared by Ask AI and the exports. |
| `rankedSummaryContext.ts` | 19.2 KB | 350 | Turn the ranked `ReportSummary` into the pieces Ask AI and the exports share, so the ranking is the backbone of both and nobody has to paste a raw marker dump into a chatbot to…. |
| `rankedSummaryTestFixture.ts` | 5.8 KB | 147 | a hand-written, synthetic `ReportSummary` for tests of Ask AI and the exports. |
| `recommendationThemeRules.ts` | 21.1 KB | 472 | Frontend logic `recommendationThemeRules`. |
| `recommendationThemes.test.ts` | 36.7 KB | 731 | Tests for `recommendationThemes`. |
| `recommendationThemes.ts` | 28.9 KB | 666 | Group the engine's one-per-rule recommendation items into a few de-duplicated themes (RecommendationTheme) for food, supplements and activity. |
| `recommendationThemes.types.ts` | 3.8 KB | 77 | Frontend logic `recommendationThemes.types`. |
| `referenceAutoMaintain.test.ts` | 10.7 KB | 213 | Tests for `referenceAutoMaintain`. |
| `referenceAutoMaintain.ts` | 6.3 KB | 127 | Frontend logic `referenceAutoMaintain`. |
| `referenceAutoPrefs.ts` | 4.7 KB | 119 | Frontend logic `referenceAutoPrefs`. |
| `referenceCatalogGuard.test.ts` | 6.6 KB | 115 | Guard: one catalog model, one denominator. |
| `referenceCatalogModel.test.ts` | 19.3 KB | 352 | Tests for `referenceCatalogModel`. |
| `referenceCatalogModel.ts` | 15.0 KB | 348 | THE one catalog model. |
| `referenceInventory.testkit.ts` | 2.8 KB | 84 | Frontend logic `referenceInventory.testkit`. |
| `referenceInventoryReducer.test.ts` | 15.7 KB | 295 | Tests for `referenceInventoryReducer`. |
| `referenceInventoryReducer.ts` | 25.7 KB | 644 | Pure reducer behind the single reference-data inventory store (`stores/referenceInventory.svelte.ts`). |
| `referenceProgressText.test.ts` | 10.2 KB | 178 | Tests for `referenceProgressText`. |
| `referenceProgressText.ts` | 8.2 KB | 223 | Pure wording for the welcome "Step 2 · Download missing catalogs" card, built from the ONE catalog model (`referenceCatalogModel.ts`, which owns the headline "N of 9 databases…. |
| `referenceRefresh.test.ts` | 2.5 KB | 71 | Tests for `referenceRefresh`. |
| `referenceRefresh.ts` | 2.2 KB | 55 | The rules for re-reading reference-data status without piling up work or losing what is known: one read at a time with one trailing re-read, the delays after a failed local read,…. |
| `reportAudienceExport.test.ts` | 36.4 KB | 810 | Tests for `reportAudienceExport`. |
| `reportAudienceExport.ts` | 60.8 KB | 1,214 | Frontend logic `reportAudienceExport`. |
| `reportBundleExport.test.ts` | 24.8 KB | 606 | Tests for `reportBundleExport`. |
| `reportBundleExport.ts` | 14.6 KB | 340 | Frontend logic `reportBundleExport`. |
| `reportChapters.test.ts` | 5.5 KB | 135 | Tests for `reportChapters`. |
| `reportChapters.ts` | 9.2 KB | 244 | Frontend logic `reportChapters`. |
| `reportOverview.test.ts` | 5.1 KB | 151 | Tests for `reportOverview`. |
| `reportOverview.ts` | 3.7 KB | 97 | Unique, called signals that have a meaningful review or context route. |
| `reportPrintBuild.svelte.ts` | 1.0 KB | 23 | Tell every report view and chapter to build its content because the page is about to be printed. |
| `reportPrintBuild.test.ts` | 1.0 KB | 31 | Tests for `reportPrintBuild`. |
| `reportReferences.test.ts` | 4.8 KB | 149 | Tests for `reportReferences`. |
| `reportReferences.ts` | 5.1 KB | 161 | Frontend logic `reportReferences`. |
| `reportReferenceScope.test.ts` | 3.0 KB | 77 | Tests for `reportReferenceScope`. |
| `reportReferenceScope.ts` | 3.0 KB | 65 | Markdown exports are read by people and chat models, so a finding lists its strongest sources and says how many more exist. |
| `reportStatuses.test.ts` | 2.1 KB | 56 | Tests for `reportStatuses`. |
| `reportStatuses.ts` | 2.4 KB | 78 | Report status compatibility helpers. |
| `reportSummary.accuracy.realPath.test.ts` | 17.1 KB | 326 | Tests for `reportSummary.accuracy.realPath`. |
| `reportSummary.accuracy.test.ts` | 13.8 KB | 263 | Tests for `reportSummary.accuracy`. |
| `reportSummary.geneLabels.test.ts` | 3.1 KB | 64 | Tests for `reportSummary.geneLabels`. |
| `reportSummary.realPath.test.ts` | 19.0 KB | 308 | Tests for `reportSummary.realPath`. |
| `reportSummary.selection.realPath.test.ts` | 13.3 KB | 232 | Tests for `reportSummary.selection.realPath`. |
| `reportSummary.selection.test.ts` | 31.3 KB | 607 | Tests for `reportSummary.selection`. |
| `reportSummary.test.ts` | 76.8 KB | 1,381 | Tests for `reportSummary`. |
| `reportSummary.ts` | 42.8 KB | 865 | build "Your summary" (ReportSummary, see reportSummary.types.ts): the top five concerns in plain language and ranked, ranked food picks, goal lenses and a short plain narrative. |
| `reportSummary.types.ts` | 7.0 KB | 150 | Frontend logic `reportSummary.types`. |
| `reportSummaryCache.test.ts` | 3.0 KB | 78 | Tests for `reportSummaryCache`. |
| `reportSummaryCache.ts` | 2.6 KB | 50 | One ranked "Your summary" per generated report, shared by every tab that shows or sends it. |
| `reportSummaryNarrative.ts` | 8.0 KB | 153 | the short plain story under "Your summary", written from fixed templates over the ranked result. |
| `reportSummaryPolish.test.ts` | 31.0 KB | 481 | Tests for `reportSummaryPolish`. |
| `reportSummaryRules.ts` | 35.6 KB | 535 | Frontend logic `reportSummaryRules`. |
| `reportSummarySelection.ts` | 10.0 KB | 178 | the pure helpers behind the "typical person" gate, the effect-size floor, the burden order and the two calm wording lines of "Your summary" (policy and thresholds:…. |
| `reportSummaryWording.ts` | 35.8 KB | 636 | the plain wording of one "Your summary" card: its headline and the first sentence of its "why". |
| `reportTemplate.ts` | 1.5 KB | 43 | Builds the merged marker-pack report template for Tauri report generation. |
| `reportViews.test.ts` | 1.3 KB | 26 | Tests for `reportViews`. |
| `reportViews.ts` | 2.1 KB | 45 | The four views of the Report tab. |
| `reproductiveContext.test.ts` | 15.1 KB | 303 | Tests for `reproductiveContext`. |
| `reproductiveContext.ts` | 14.9 KB | 379 | Frontend logic `reproductiveContext`. |
| `reproductiveIntake.test.ts` | 3.0 KB | 67 | Tests for `reproductiveIntake`. |
| `reproductiveIntake.ts` | 2.8 KB | 75 | Resource-backed normalization for optional cycle and hormone context. |
| `researchConnection.ts` | 2.1 KB | 56 | Helpers for Vector Research connection checks (localhost vs remote, invoke timeouts). |
| `researchJobMetrics.bootstrap.test.ts` | 993 B | 27 | Tests for `researchJobMetrics.bootstrap`. |
| `researchJobMetrics.ts` | 13.2 KB | 374 | Pure helpers for research sweep job progress UI (speed, ETA, pipeline phases). |
| `researchRunReadiness.test.ts` | 4.1 KB | 140 | Tests for `researchRunReadiness`. |
| `researchRunReadiness.ts` | 6.3 KB | 174 | Central readiness rules for vector research sweep actions. |
| `researchScopeHelpers.ts` | 2.5 KB | 86 | Pure helpers for research sweep scope configuration and enrichment source presets. |
| `resourceSyncTelemetry.test.ts` | 6.8 KB | 167 | Unit tests for the reference-sync reducer and its ledger/readout builders. |
| `resourceSyncTelemetry.ts` | 7.9 KB | 262 | Pure reducer that folds the backend's reference-resource events (`offline:sync_phase`, `offline:download_progress`, `offline:import_progress`) into one structured view-model for…. |
| `searchOrchestrator.ts` | 8.2 KB | 233 | Search Orchestration Engine for the AI Assistant. |
| `sectionAccordion.test.ts` | 1.3 KB | 31 | Tests for `sectionAccordion`. |
| `sectionAccordion.ts` | 1.1 KB | 26 | Keep at most one health area open in "All findings", so the list never becomes one long wall. |
| `severityGlyphs.ts` | 1.5 KB | 59 | Shared severity / association glyphs for Map, Report, and Browser. |
| `sharedInterpretations.test.ts` | 1.0 KB | 30 | Tests for `sharedInterpretations`. |
| `sharedInterpretations.ts` | 1.2 KB | 37 | Group exact marker interpretations that describe the same family-level context. |
| `skipToResults.test.ts` | 2.2 KB | 61 | Tests for `skipToResults`. |
| `skipToResults.ts` | 1.8 KB | 33 | Where the "Skip to your results" link sends keyboard focus. |
| `startupProfileChoice.test.ts` | 6.0 KB | 151 | Tests for `startupProfileChoice`. |
| `startupProfileChoice.ts` | 4.7 KB | 118 | Frontend logic `startupProfileChoice`. |
| `stickyHeader.test.ts` | 1.3 KB | 29 | Tests for `stickyHeader`. |
| `stickyHeader.ts` | 3.5 KB | 84 | Keep ONE thin sticky strip under the top of the window on every tab except the Report (the Report has its own view bar and its header scrolls away, see theme.css…. |
| `supportResourceContext.test.ts` | 34.2 KB | 604 | Tests for `supportResourceContext`. |
| `supportResourceContext.ts` | 34.4 KB | 754 | Selects the evidence, phenotype, laboratory, food-safety, and callability resources that belong in an AI consultation context. |
| `themePreference.test.ts` | 950 B | 20 | Tests for `themePreference`. |
| `themePreference.ts` | 894 B | 24 | Apply the saved light, dark or automatic theme when the app starts. |
| `tooltipPosition.test.ts` | 2.1 KB | 68 | Tests for `tooltipPosition`. |
| `tooltipPosition.ts` | 2.9 KB | 88 | Calculate a fixed tooltip panel position without allowing it outside the visible viewport. |
| `transferErrorText.ts` | 4.1 KB | 81 | Plain wording (about US grade 5-8) for a download that is reconnecting (calm, not an error) or has failed (an error, with the next step). |
| `uiLabels.test.ts` | 1.9 KB | 32 | Tests for `uiLabels`. |
| `uiLabels.ts` | 1.5 KB | 39 | Normalize user-facing labels for deterministic local UI automation. |
| `updateErrors.test.ts` | 2.7 KB | 49 | Tests for `updateErrors`. |
| `updateErrors.ts` | 5.4 KB | 149 | Turns a raw update or download failure into something a person can act on. |
| `updater.test.ts` | 8.1 KB | 216 | Tests for `updater`. |
| `updater.ts` | 7.5 KB | 241 | Quiet GitHub update check, dismissal, and confirm-to-install helpers. |
| `urlSafety.test.ts` | 1.3 KB | 33 | Tests for `urlSafety`. |
| `urlSafety.ts` | 974 B | 26 | Safe URL helpers for dynamic href attributes in the Tauri webview. |
| `userFinding.ts` | 7.2 KB | 173 | Converts normalized evidence cards into user-facing finding summaries. |
| `variantNavigation.ts` | 2.4 KB | 82 | Cross-tab variant navigation helpers for the main dashboard. |
| `viewModels.test.ts` | 5.0 KB | 138 | Tests for `viewModels`. |
| `viewModels.ts` | 8.0 KB | 212 | Derived view-model selector for genomics reports. |
| `warningTaxonomy.test.ts` | 2.1 KB | 49 | Tests for `warningTaxonomy`. |
| `warningTaxonomy.ts` | 3.9 KB | 109 | Presentation policy for caveats carried by genomic resources. |
| `yourResult.test.ts` | 10.6 KB | 188 | Tests for `yourResult`. |
| `yourResult.ts` | 6.5 KB | 121 | Frontend logic `yourResult`. |

## `src/routes`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `+layout.ts` | 295 B | 5 | SvelteKit route for the single-page desktop shell. |
| `+page.svelte` | 62.1 KB | 1,590 | SvelteKit route for the single-page desktop shell. |

## `src/routes/__helix-preview`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `+page.svelte` | 6.4 KB | 249 | Dev-only visual comparison for the Nov 2 and Nov 4 sequencing helix motion. |

## `src/routes/__loading-lab`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `+page.svelte` | 2.8 KB | 106 | Dev-only visual lab for loader states (startup, import, reference sync). |
| `+page.ts` | 320 B | 9 | Keep the loading-lab route client-only and out of static prerender. |

## `src/routes/__summary-preview`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `+page.svelte` | 6.1 KB | 172 | Dev-only visual check for "Your summary" and the plain food guide (synthetic fixtures, no DNA data). |

## `src/routes/__themes-preview`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `+page.svelte` | 5.2 KB | 155 | Dev-only visual check for grouped recommendation themes (synthetic fixtures, no DNA data). |

## `static`

| File | Size | Lines | Role |
| --- | ---: | ---: | --- |
| `favicon.png` | 8.2 KB | — | Webview favicon. |
| `logo.png` | 338.8 KB | — | App logo used for Tauri icon generation and Linux launcher. |
| `svelte.svg` | 1.9 KB | 1 | Static svg asset bundled with the webview. |
| `tauri.svg` | 2.5 KB | 6 | Static svg asset bundled with the webview. |
| `vite.svg` | 1.5 KB | 1 | Static svg asset bundled with the webview. |
