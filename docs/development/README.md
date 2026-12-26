# Development

For product usage see the [root README](../../README.md) and
[../usage/README.md](../usage/README.md). This page is for people and agents
changing the repo. Everyday installs come from GitHub Releases, not
`pnpm run tauri:dev`.

## Toolchain

Development uses Node.js 26 or newer, pnpm 12, and Rust 1.99.1 or newer.
SvelteKit 3 configuration lives in `vite.config.js`; do not restore a
`svelte.config.js` file, which SvelteKit 3 rejects. The app uses TypeScript 6,
as required by SvelteKit 3. `package.json` maps `#lib/*` imports to `src/lib/`;
keep those imports explicit with a module extension.

## Rules of the road

- Stay in this repository unless a task names an external dependency.
- Never print, log, or commit raw genotype values or user DNA files.
- `src/lib/marker-packs/` is curated source. Keep
  `src-tauri/App/Data/marker-packs/` mirrored. Never delete a pack for
  cleanup.
- Lockfiles are not tracked or committed. The unlocked install helper keeps its
  resolver lock outside the repository; pre-existing ignored local lockfiles
  are left alone. Install with `node ./scripts/pnpm_unlocked.mjs install`.
- Full agent workflow: [AGENTS.md](../../AGENTS.md).

## GitHub gates

Pull requests and pushes to `master` run `.github/workflows/ci.yml`
(packs, resource/marker audits, tests, `check`, frontend build, Clippy).
The same workflow also runs downloader contract fixtures on Windows and
macOS. Those jobs are required before a tagged desktop publish.

```bash
git tag v0.2.5
git push origin v0.2.5
```

Keep `CITATION.cff` `version` / `date-released` aligned with that tag so GitHub’s
**Cite this repository** prompt matches the signed release.

After changing `docs/images/github-social-preview.png`, upload it in GitHub
**Settings → General → Social preview** (1280×640 PNG, under 1 MB). GitHub does
not pick that file up from the repo automatically.

`.github/workflows/release.yml` waits for Validate, then uses
`tauri-apps/tauri-action@v1` to build signed Windows, Linux, and macOS
Universal installers as a **draft** GitHub Release and upload
`latest.json` for the in-app updater.

Desktop builds check GitHub quietly on launch and show a banner when a
newer signed release exists. Confirm before download; the updater does not
upload DNA. Connections still have a separate GitHub check for *Ollama*
and similar services.

`pnpm run audit:updater-config` is part of CI. Do not commit updater
private keys.

## Install

```bash
node ./scripts/pnpm_unlocked.mjs install
```

Use that Node entry when `node_modules` is missing. `pnpm run` can auto-install
and leave a lockfile.

## Everyday commands

| Command | Purpose |
| --- | --- |
| `pnpm run tauri:dev` | Desktop app (real DNA import) |
| `pnpm run dev` | Vite preview only; no Tauri import |
| `pnpm run loading-lab` | Dev-only scripted loader states at `/__loading-lab` (no DNA, no downloads) |
| `pnpm run mcp` | Headless MCP (see [../mcp/README.md](../mcp/README.md)) |
| `pnpm test` | Frontend tests |
| `pnpm run check` | Svelte / TypeScript |
| `pnpm run build` | Frontend production bundle |
| `pnpm run cargo:test` | Rust tests |
| `pnpm run cargo:clippy` | Strict Clippy |
| `pnpm run validate:packs` | Marker-pack and support-resource schemas |
| `pnpm run audit:direction-coverage` | Report-only: for every scoreable marker, whether the pack states which way it pushes the body (source-checked effect size, curator-authored `report_copy.direction`, an explicit unresolved note, a specific change word, or only a generic tag). Prints generic-only markers per pack (`--list <pack\|all>`); never fails unless `--max-generic <n>` is given. The prose check is a keyword check, not proof the direction is right |
| `pnpm run audit:directional-copy` | Directional effect or explicit uncertainty across every curated marker assertion, Simple/report copy, shared translation, discovery row, marker-linked actionability note, PGx phenotype guidance, condition route, hair association, and allergy context; rejects risk/protective labels on unscored panel/locus routes, checks discovery allele alignment and all bundled pack mirror parity |
| `pnpm run audit:markers` | Marker semantics; no genotype print |
| `pnpm run audit:resources` | Pack/resource quality; rejects PubMed home/search URLs attached to marker claims |
| `pnpm run audit:pack-sources` | Offline source inventory; reports broad portal references and explicitly says PubMed titles and live link status were not checked |
| `pnpm run audit:pack-sources -- --live` | Resolve PubMed and NCBI PMC ESummary titles for direct PMID/PMCID links and queue suspicious title/source links for manual allele-and-phenotype review; metadata resolution alone does not verify a claim |
| `pnpm run audit:pack-sources -- --live --links` | Also check HTTP reachability for unique non-PubMed citation URLs (retrying unsuccessful `HEAD` with a one-byte ranged `GET`); reachable links still require manual review to establish that the cited source supports the exact marker, allele, outcome, and direction |
| `pnpm run audit:content` | Copy quality; no DNA fixtures |
| `pnpm run audit:dna-fixtures` | Local ignored DNA files; counts only |
| `node ./scripts/audit_reproducibility.mjs` | Lock-free install contract |
| `pnpm run audit:updater-config` | Signed updater pubkey, endpoints, and release wiring |
| `pnpm run smoke` | Optional Ollama/Qdrant/NCBI reachability |

The live source audit resolves direct PMID/PMCID references and retrieves their
PubMed/PMC title metadata. It flags source-name/title mismatches for curator
review and, with `--links`, checks unique non-PubMed URL reachability. These
checks establish identifier resolution and link availability only; they do not
prove that a source supports the exact marker, effect allele, measured outcome,
population, or direction. Review those claims against the primary paper or
clinical guideline and record the evidence limits in the pack. Record the exact
release filename/date for downloaded reference snapshots, and verify the source
provider checksum before generating a bundled resource. General catalog
directories are research pointers, not allele-level evidence.

Resource or marker-pack edits should run the pack/directional-copy/resource/DNA-fixture audits
plus `pnpm test`, `pnpm run check`, `pnpm run build`, `pnpm run cargo:test`,
and `git diff --check`.

Desktop UI fixture audit needs a running Tauri window. Discover the live
loopback URL with `pnpm run agent-ui:url` (never `localhost` or a guessed
port). `pnpm run audit:tauri-ui` reads the same 0600 runtime endpoint file.
Do not set `GENOMICS_AGENT_UI_ALLOW_UNAUTHENTICATED=1` except for disposable
local QA.

### QA bridge: scroll, keys and focus

The loopback QA bridge (see above; debug builds, or release with `GENOMICS_AGENT_UI=1`, and always behind the
session token) can scroll the page and move focus, so on-screen checks do not need a person at the keyboard.
Every route is `POST /ui/<name>` with a JSON body and returns JSON. Replace `$URL` and `$TOKEN` with the values from
`pnpm run agent-ui:url`.

```bash
curl -s -X POST "$URL/ui/scroll" -H "X-Genomics-Agent-Ui-Token: $TOKEN" -d '{"to":"bottom"}'
```

| Route | Body | What it does |
| --- | --- | --- |
| `/ui/scroll` | `{"to":"top"}` or `{"to":"bottom"}` | Scrolls the real scrolling container (`main.main-content`), never the clipped outer frame |
| `/ui/scroll` | `{"by":-300}` | Scrolls by a signed number of pixels, clamped to the scrollable range |
| `/ui/scroll` | `{"toText":"Your summary"}` | Scrolls so the element holding that exact visible text sits clear of its `scroll-margin-top` and the container's `scroll-padding-top` (the same offsets a Jump link uses). Hidden, private and collapsed text never matches. The text is not echoed back |
| `/ui/focusNext` | `{"direction":"forward"}` or `"back"` | Moves focus like Tab or Shift+Tab, in tab order (tabindex above zero first, then document order; skips disabled, hidden, inert and closed-disclosure controls and `tabindex="-1"`, so roving tab stops work; a radio group is one stop; wraps at the ends and says so). A modal `<dialog>` limits the stops to itself. The page's own Tab handler (a focus trap) runs first and, if it takes the key, the result says `handledByApp` |
| `/ui/focusReport` | none | Describes the element that has focus now |
| `/ui/pressKey` | `{"key":"PageDown"}` | Allowed keys: Tab, Shift+Tab, Enter, Space, Escape, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Home, End, PageDown, PageUp. Tab calls `focusNext`. After the key event, if the page did not cancel it, the bridge does the browser default that a synthetic event skips: Enter or Space clicks a focused button, summary, link (Enter) or checkbox/radio (Space), and the scroll keys scroll the nearest scrolling ancestor. Arrow keys on radio groups and tab lists reach only the page's own handlers |

`scroll` returns `scrollTop`, `scrollHeight`, `clientHeight`, `maxScrollTop`, `atTop`, `atBottom`, the container
(`tag`, `id`, `classes`) and `sticky`: every sticky or fixed element at the top of the window with `position`, its
computed `top`, `stuck` (it sits where its `top` pins it) and `rect` (`top`, `bottom`, `height`, `left`, `width`),
plus `outermostStuckCount` (separate pinned bars; a bar and the parts inside it count once, so assert it is 1) and
`stuckBottom` (the lowest edge of any pinned bar).

`focusNext` and `focusReport` return `element`: `tag`, `role`, `name` (aria-label, labelled-by, label or visible text,
at most 60 characters), `inputType`, `tabindex`, `focusVisible` (whether `:focus-visible` matches), `outline`
(`width`, `style`, `color`, `offset`), `boxShadow`, `rect`, `inViewport`, and `covered` / `coveredBy` (something such
as a sticky bar painted over the control's centre). `focusNext` also returns `moved`, `wrapped` and `tabStopCount`.

Privacy: these routes return control names and geometry only. They never read form values, selected options, file
names or genotype text; names inside genotype disclosures come back as `[private]`, profile names (and the open
profile's name anywhere in a control name) as `[profile name]`. Limits: the bridge sends untrusted key events, so the
browser's own `:focus-visible` heuristic may report `false` for script-moved focus (the bridge asks for it with
`focusVisible: true` where the engine supports that); read `outline` and `boxShadow` to judge the ring in that case.
The unit tests for the pure parts are in `src/lib/utils/agentUiQa.test.ts`.

### Loading lab (scripted overlays)

For loader animation and telemetry without DNA files or multi‑GB downloads:

```bash
pnpm run loading-lab
# → http://127.0.0.1:5199/__loading-lab?s=res-download
```

Scenarios (`s=`): `res-scan`, `res-download`, `res-index`, `startup`,
`import`. Source: `src/lib/dev/loadingLabScenarios.ts`. The route is
gated by `import.meta.env.DEV` so production / release builds show a
closed gate instead of fixtures. Prefer this before a full
`tauri-ui-visual-capture` pass when only the overlay design is in scope.

## `.env`

Copy `.env.example` → `.env`. UI-saved Connections override `.env`. Never
commit `.env`. ChatGPT plan sign-in needs no env vars and no API key —
details: [../ai-chat/README.md](../ai-chat/README.md).

Cursor machine-local MCP settings such as `.cursor/mcp.json` are ignored; the
reusable skill files under `.cursor/skills/` remain tracked. Before publishing,
inspect the staged diff and repository history for credentials. Local `.env`
settings are intentionally excluded from Git.

`scripts/purge_git_secrets.ps1` is a read-only preview by default. Its
`-Execute` mode requires a clean worktree, an installed `git-filter-repo`, and
typed confirmation before rewriting local history. Back up the repository
first. It never pushes or changes remote state; inspect all refs and
collaborators before any later publication.

## Layout (agents)

```
src/lib/marker-packs/          curated packs and support JSON
src-tauri/App/Data/marker-packs/  required runtime mirror
src-tauri/testdata/            synthetic import fixtures only
src-tauri/src/                 Rust: parser, liftover, db, report, MCP
src/lib/components/            Svelte UI
docs/                          human and AI operator docs
ARCHITECTURE.md                file-by-file size, lines, and role
```

Generated and private (gitignored): `App/`, `builds/`, `.env`, raw DNA,
reports, local SQLite, `MEMORY.md`.

File map: [../../ARCHITECTURE.md](../../ARCHITECTURE.md). Refresh it with
`python3 ./scripts/generate_architecture.py`.

Deep clean (preview first): `node ./scripts/clean_deep.mjs --dry-run`.
It does not delete `App/Data` or marker-pack trees.

## Dependency bumps

```bash
pnpm run update:all:dry
node ./scripts/update_all.mjs
```

That refreshes Node (fnm `latest`), npm, and pnpm unless you pass `--skip-node`
or `--skip-toolchains`. pnpm 12's native shim needs its install script; the
updater passes `--allow-scripts=pnpm` and stays on npm `latest` (not `next`).

No `--locked` Cargo flags. After manifest changes run
`node ./scripts/audit_reproducibility.mjs`.

## Publishing

Push only `master` to GitHub:

```bash
git push -u origin master
```

Do not `git push --mirror`. Local `refs/codex/*` recovery refs are not part of
the public history and must not be pushed.
