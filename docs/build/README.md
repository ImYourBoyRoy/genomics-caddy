# Building and packaging

Frontend-only `pnpm run build` writes static assets to `/build`. DNA import
and reports need the Tauri desktop binary.

## Production desktop build

```bash
pnpm run build:release
```

Windows:

```powershell
pwsh -NoLogo -NoProfile -ExecutionPolicy Bypass -File .\scripts\purge_and_build.ps1
```

The current agent-facing Windows build lane is driven from the sibling
Server_Manager project. Its `run-dna-build.ps1` wrapper invokes package entry
points through `node.exe` directly; keep that behavior because Windows
PowerShell shims such as `npx.ps1` cannot be spawned by Node with
`shell:false`. A successful Windows compile still needs separate native UI,
accessibility, installer-signing, and release-artifact verification.

Linux / macOS:

```bash
bash ./scripts/purge_and_build.sh
```

Flags (npm script or native wrappers): `--purge-only`, `--skip-purge`,
`--skip-checks`, `--dry-run`.

Output is a portable tree under **`App/`** with persistence in **`App/Data/`**.
Linux binary: `App/DNA-Tools`. Windows: `App/DNA-Tools.exe`. Cargo artifacts
stay in `src-tauri/target/` and are safe to wipe. `App/Data` is not.

Do not ship a binary from plain `cargo build --release` unless the
`custom-protocol` feature is enabled (it is the crate default). Without it
the window loads `http://127.0.0.1:1420` and shows Connection refused.
Prefer `pnpm run build:release-fast` or `pnpm run tauri build`.

NSIS **everyone** stores that account's library under
`%LOCALAPPDATA%\Genomics Caddy\Data`. The left-rail **Library** row can
point at another folder. Uninstall asks before deleting this account's
genomes; other Windows accounts are left alone.

## GitHub tagged release

Push a `v*` tag after `master` CI is green. The tag must match
`package.json` / `src-tauri/tauri.conf.json` (for example `v0.2.5`).
Actions runs the same Validate job as pull requests, then
`tauri-apps/tauri-action@v1` drafts **signed** installers: Windows NSIS
(`Install for me only` or `Install for everyone`), Ubuntu AppImage, and
macOS Universal DMG, plus `latest.json` for in-app updates. GitHub does not
ship MSI, RPM, or `.deb`. A Windows portable zip is attached after the NSIS
build. That zip is a PKZip of `DNA-Tools.exe` plus `Data/.keep` with no `./`
prefixes, so Windows Explorer can open it, and the job signs it with the
same minisign key (`GenomicsCaddy-portable-windows.zip.sig`). Do not create
it with `tar -a` (Windows bsdtar stores `./…` entries that look empty in
Explorer; GNU tar writes a tar archive named `.zip`). The macOS job rebuilds the DMG as a drag-to-install window with the
`.app` beside a link to `/Applications`. It has no `Data/` folder: the app keeps its
library in `~/Library/Application Support/Genomics Caddy/Data`. When the Apple
secrets are set the app and DMG are Developer ID signed and notarized. Tauri deletes the live `.app` after it writes the
DMG, so that rebuild unpacks `Genomics Caddy.app.tar.gz` (and falls back to
the just-built DMG) instead of looking only at `bundle/macos/*.app`.
`bundle.targets` includes `app` so macOS updater artifacts are first-class.
Other formats: [compile_instructions.md](../../compile_instructions.md).
Publish the draft from the GitHub Releases UI only after the run is green and
you have inspected the artifacts. The draft exists even when a later check
fails.

### What the release run verifies

- The tag matches `package.json`, `tauri.conf.json` and `Cargo.toml`
  (`scripts/check_release_version.mjs`), before anything is built.
- `verify-release.yml`: every `.sig` and every `latest.json` entry checks
  against the updater public key in `tauri.conf.json`, and that key is the one
  the previous release shipped (`scripts/verify_release_signatures.mjs`).
- The downloaded AppImage, DMG, `app.tar.gz`, portable zip and NSIS installer
  are launched on clean runners (`scripts/release_smoke.mjs`). Each must create
  its library, including the database that only the loaded interface creates,
  and stay up. The AppImage, `app.tar.gz` and portable zip are also upgraded
  from the previous release in place.

Run **Verify Release** by hand (Actions, with a tag) to repeat these checks on
an existing draft or published release.

A Windows portable update that cannot replace a file (usually a second window
still open) keeps the old version, shows a message and writes
`portable-update-error.txt` beside the exe.

The desktop app checks that endpoint quietly on launch. A dismissible banner
offers the new version; confirm then downloads the signed artifact. Windows
NSIS, Linux AppImage, and macOS use the plugin updater. A Windows portable
zip copy downloads the signed zip, verifies it, replaces files next to the
exe, and leaves `Data/` alone. Closing the window is blocked while an update
is in progress so the process cannot keep running after the UI is gone. It
does not upload DNA or reports.

`tauri dev` and debug builds may check GitHub but do not apply artifacts.
Copies built before v0.2.3 still follow the NSIS plugin path until someone
replaces them with a newer zip or installer. The first signed release is the
baseline; older unsigned copies will not self-update until someone installs
a signed build once.

Signing uses repo secrets `TAURI_SIGNING_PRIVATE_KEY` and
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The public key lives in
`src-tauri/tauri.conf.json`. Never commit the private key. If either secret
is missing, the publish job fails instead of shipping unsigned updater
artifacts. Platform jobs run one at a time so `latest.json` can merge.

`pnpm run audit:updater-config` checks this wiring without secrets.

Faster iteration (skip cache purge): `pnpm run build:release-fast`.

## Linux desktop

One-time WebKitGTK 4.1 + GTK headers:

```bash
pnpm run setup:linux
```

Optional dock launcher (not created by running the portable binary):

```bash
pnpm run desktop:linux
pnpm run desktop:linux:refresh   # after a rebuild; quit the app first
pnpm run desktop:linux:uninstall # launcher + WebKit UI cache; keeps App/Data
```

`desktop:linux` registers `App/DNA-Tools` when that portable binary exists
(so the dock opens `App/Data`). It falls back to `builds/linux/DNA-Tools`.

## Remote / Docker / headless

Cross-compile from a configured builder:

```bash
pnpm run build:remote:all
python scripts/build.py --target all --create-bundle
```

### Remote build-cache lifecycle

Reuse the project's warm target and dedicated sccache across ordinary changes;
do not force a cold build or purge after each edit. Use a cold build after
dependency/toolchain changes, a confirmed cache fault, the configured
age/high-water threshold, or for release acceptance. Before cleanup, verify
required artifacts have been collected. Never remove App/Data or user profile
data as part of build-cache maintenance.

The remote build adapter uses the shared sibling
`Remote_Build/remote_build/cache.py` policy. Linux and Windows builds set
`CARGO_INCREMENTAL=0`, use the persistent builder sccache path with a 10 GiB
cap, and perform a guarded 40 GiB high-water check against the exact
`src-tauri/target` directory after artifacts are collected. A failed build
retains its target for diagnosis. The macOS guest uses the same incremental
setting and its existing platform-local cleanup; it is not the Ubuntu host
cache.

The shared guard refuses symlinks, unexpected realpaths, active compilers, and
target working-directory or open-file references. It never removes `App/Data`,
the project checkout, the persistent sccache directory, or a global cache
parent. Do not substitute `cargo clean` or a global `/dev/shm` purge for this
project-scoped lifecycle.

Headless enrichment worker and optional static UI: [../../docker/README.md](../../docker/README.md).

Same binary, no Docker:

```bash
export GENOMICS_DATA_DIR=/path/to/App/Data
./App/DNA-Tools --headless-sweep --sample-id=1
```

## Data migration

Legacy `data/` tree:

```powershell
pwsh -File .\scripts\migrate_data_to_app.ps1
```

## Timing (optional)

```bash
pnpm run bench:purge
pnpm run bench:rebuild
```

Reports write under `App/Data/benchmarks/`.
