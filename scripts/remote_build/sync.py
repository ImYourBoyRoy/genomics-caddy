# ./scripts/remote_build/sync.py
"""
Source packaging and upload helpers.

Responsibilities:
  - Build the Svelte frontend locally (pnpm run build).
  - Create a filtered workspace tarball (no .git, target, node_modules, etc.).
  - Strip beforeBuildCommand from tauri.conf.json during packaging (remote
    builds must not re-trigger a frontend build inside the VM/host).
  - Upload the tarball to the Ubuntu builder host.
  - Extract + rsync to a target destination (builder filesystem or macOS guest).

Inputs:
  project_root: Path to the DNA_Tools workspace.
  settings:     Remote_Build Settings (host + guest credentials).

Outputs / side effects:
  Tarball at a temp path → uploaded to REMOTE_DIR on the builder.
  Returns the remote path where sources are ready for compilation.
"""
from __future__ import annotations

import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
import uuid
from pathlib import Path
from typing import Sequence

from remote_build.config import Settings, get_settings
from remote_build.upgrade.host import host_bash, host_ssh

# Names never included in the source tarball
_EXCLUDE_NAMES: frozenset[str] = frozenset(
    {".git", "target", "node_modules", "dist", ".svelte-kit", "builds", "App"}
)

# Top-level directories that hold local data or release output, never source.
_EXCLUDE_ROOT_DIRS: frozenset[str] = frozenset({"data", "output", "App"})

# Gitignored build outputs the compile needs (Tauri embeds `frontendDist`). They hold
# only the compiled app, so they are added from disk even though git ignores them.
_REQUIRED_BUILD_DIRS: tuple[str, ...] = ("build",)

# Known source trees. Curated resources live here (for example marker packs named
# "..._profiles.json"), so the name-keyword heuristic below must not apply to them;
# it exists to catch stray exports at the repo root and in unknown folders.
_SOURCE_ROOTS: frozenset[str] = frozenset(
    {"src", "src-tauri", "docs", "static", "scripts", "docker", "reference_files", ".github", ".cursor", ".vscode"}
)

# Synthetic parser fixtures are tracked on purpose and may use DNA-like names.
_SYNTHETIC_FIXTURE_PREFIX = "src-tauri/testdata/"

# The curated runtime mirror of the marker packs is source-managed and tracked. Everything
# else under an `App/` folder (samples, downloads, databases, logs) is local data.
_CURATED_MIRROR_PREFIX = "src-tauri/App/Data/marker-packs/"

# Data-like files whose path mentions any of these are treated as private.
_PRIVATE_KEYWORDS = ("dna", "ancestry", "report", "profile")
_DATA_SUFFIXES = (".txt", ".json", ".csv", ".tsv")
# Never needed to compile, and the usual containers for genotype data or secrets.
_ALWAYS_PRIVATE_SUFFIXES = (".zip", ".gz", ".tgz", ".bgz", ".vcf", ".db", ".sqlite", ".sqlite3", ".log")
_COMPILE_NEEDED_JSON = ("package.json", "tauri.conf.json")


def is_private_path(rel: str) -> bool:
    """
    True when a repo-relative path must never leave this machine.

    Matching is case-insensitive: a case-sensitive check once let
    `Roy_AncestryDNA.txt` through because of its capital "A". The builder runs
    only compile and lint steps, so excluding too much is safe and excluding too
    little leaks genotype data or secrets.
    """
    posix = rel.replace("\\", "/").removeprefix("./")
    if posix.startswith(_SYNTHETIC_FIXTURE_PREFIX):
        return False
    if posix.startswith(_CURATED_MIRROR_PREFIX) and posix.endswith(".json"):
        return False
    parts = Path(posix).parts
    if not parts:
        return True
    if any(part in _EXCLUDE_NAMES for part in parts) or parts[0] in _EXCLUDE_ROOT_DIRS:
        return True
    name = parts[-1].lower()
    if name == ".env" or (name.startswith(".env.") and name != ".env.example"):
        return True
    if name.startswith("memory"):
        return True
    if name.endswith(_ALWAYS_PRIVATE_SUFFIXES):
        return True
    if name.endswith(_DATA_SUFFIXES) and not name.endswith(_COMPILE_NEEDED_JSON) and parts[0] not in _SOURCE_ROOTS:
        return any(keyword in posix.lower() for keyword in _PRIVATE_KEYWORDS)
    return False


def build_frontend(project_root: Path) -> None:
    """Run `pnpm run build` in the project root."""
    print("[SYNC] Building Svelte frontend locally…")
    res = subprocess.run(
        ["pnpm", "run", "build"],
        cwd=str(project_root),
        capture_output=True,
        text=True,
    )
    if res.stdout:
        print(res.stdout.rstrip())
    if res.returncode != 0:
        print(res.stderr, file=sys.stderr)
        raise SystemExit(f"[FAIL] pnpm run build exited {res.returncode}")
    print("[SYNC] Frontend build OK.")


def _candidate_files(project_root: Path) -> list[str]:
    """
    Files that belong to the project: tracked plus untracked-but-not-ignored, so
    .gitignore (which already covers raw DNA, secrets, and local notes) decides
    first and `is_private_path` is a second, independent guard. Falls back to a
    pruned directory walk outside a git checkout.
    """
    names: set[str] = set()
    try:
        listing = subprocess.run(
            ["git", "-C", str(project_root), "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
            capture_output=True,
            check=True,
        ).stdout.decode("utf-8")
        names.update(name for name in listing.split("\0") if name)
    except (OSError, subprocess.CalledProcessError):
        for current, dirs, files in os.walk(project_root):
            dirs[:] = [d for d in dirs if d not in _EXCLUDE_NAMES]
            names.update(Path(current, f).relative_to(project_root).as_posix() for f in files)
    for build_dir in _REQUIRED_BUILD_DIRS:
        base = project_root / build_dir
        if base.is_dir():
            names.update(p.relative_to(project_root).as_posix() for p in base.rglob("*") if p.is_file())
    return sorted(names)


def _stripped_tauri_conf(path: Path) -> bytes:
    """tauri.conf.json without beforeBuildCommand, so the remote side skips the frontend build."""
    conf = json.loads(path.read_text(encoding="utf-8"))
    if "build" in conf and "beforeBuildCommand" in conf["build"]:
        conf["build"]["beforeBuildCommand"] = ""
    return json.dumps(conf, indent=2).encode("utf-8")


def create_tarball(project_root: Path) -> Path:
    """
    Package the workspace into a compressed tarball and return its local path.

    The working tree is never modified: the stripped tauri.conf.json is written
    into the archive from memory. Private files are skipped and the finished
    archive is re-checked before it is returned.
    """
    tarball = Path(tempfile.gettempdir()) / f"dna_tools_src_{uuid.uuid4().hex[:8]}.tar.gz"
    print(f"[SYNC] Creating workspace tarball → {tarball}")

    included = skipped = 0
    try:
        with tarfile.open(tarball, "w:gz") as tar:
            for rel in _candidate_files(project_root):
                path = project_root / rel
                if is_private_path(rel):
                    skipped += 1
                    continue
                if not path.is_file():  # tracked file deleted in the working tree
                    continue
                if rel == "src-tauri/tauri.conf.json":
                    data = _stripped_tauri_conf(path)
                    info = tarfile.TarInfo(rel)
                    info.size = len(data)
                    info.mtime = int(path.stat().st_mtime)
                    info.mode = 0o644
                    tar.addfile(info, io.BytesIO(data))
                else:
                    tar.add(path, arcname=rel, recursive=False)
                included += 1

        with tarfile.open(tarball, "r:gz") as check:
            leaked = [name for name in check.getnames() if is_private_path(name)]
        if leaked:
            raise SystemExit(f"[FAIL] Refusing to upload: {len(leaked)} private path(s) in the tarball.")
    except BaseException:
        tarball.unlink(missing_ok=True)
        raise

    size_mb = tarball.stat().st_size / 1024 / 1024
    print(f"[SYNC] Tarball ready: {size_mb:.1f} MB ({included} files, {skipped} private/local files skipped)")
    return tarball


def upload_to_host(
    tarball: Path,
    remote_dir: str,
    *,
    settings: Settings | None = None,
) -> None:
    """SCP the tarball to the Ubuntu builder host."""
    s = settings or get_settings()
    key = s.ssh_key_expanded
    dest = f"{s.remote_user}@{s.remote_host}:{remote_dir}/{tarball.name}"
    print(f"[SYNC] Uploading {tarball.name} to {s.remote_host}:{remote_dir}…")
    cmd = [
        "scp",
        "-i", key,
        "-o", "StrictHostKeyChecking=no",
        "-o", "BatchMode=yes",
        str(tarball),
        dest,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(res.stderr, file=sys.stderr)
        raise SystemExit(f"[FAIL] SCP upload failed: {res.returncode}")
    print("[SYNC] Upload complete.")


# Kept across syncs so builds stay incremental; everything else is owned by the archive.
_REMOTE_CACHE_DIRS = ("node_modules",)
_REMOTE_TAURI_CACHE_DIRS = ("target",)


def mirror_extract_script(remote_dir: str, tarball_name: str) -> str:
    """
    Bash that makes the builder workspace an exact copy of the archive.

    Extracting over an old tree leaves files you have since deleted or
    ignored (a stale svelte.config.js broke SvelteKit 3 lint; copies of private
    files from older, leakier syncs stayed on the builder). Clearing everything
    the archive owns first, like `rsync --delete`, prevents both. Only the build
    caches survive, and the path must end in `dna_tools`.
    """
    top_keep = " ".join(f"! -name '{name}'" for name in (*_REMOTE_CACHE_DIRS, "src-tauri", tarball_name))
    tauri_keep = " ".join(f"! -name '{name}'" for name in _REMOTE_TAURI_CACHE_DIRS)
    return f"""
set -euo pipefail
cd '{remote_dir}'
case "$(pwd -P)" in
  */dna_tools) ;;
  *) echo "[FAIL] refusing to mirror into $(pwd -P): not a dna_tools workspace" >&2; exit 1 ;;
esac
find . -mindepth 1 -maxdepth 1 {top_keep} -exec rm -rf -- {{}} +
if [ -d src-tauri ]; then find src-tauri -mindepth 1 -maxdepth 1 {tauri_keep} -exec rm -rf -- {{}} +; fi
tar -xzf '{tarball_name}'
rm -f '{tarball_name}'
echo "EXTRACTED OK"
"""


def extract_on_host(remote_dir: str, tarball_name: str, *, settings: Settings | None = None) -> None:
    """Replace the builder's source tree with the archive (keeping build caches) and delete the archive."""
    print(f"[SYNC] Mirroring workspace on host at {remote_dir}…")
    host_bash(
        mirror_extract_script(remote_dir, tarball_name),
        settings=settings,
        check=True,
        timeout=120,
    )


def rsync_host_to_guest(
    remote_dir: str,
    guest_dir: str,
    *,
    settings: Settings | None = None,
) -> None:
    """
    Rsync source tree from the Ubuntu builder host into the macOS guest.
    Runs as a command on the host (via host_bash) so we only need one SSH hop.
    """
    s = settings or get_settings()
    key = "~/.ssh/id_ed25519"  # key on the builder host, not local
    print(f"[SYNC] Rsyncing host:{remote_dir} → guest:{guest_dir}…")
    host_bash(
        f"""
set -euo pipefail
rsync -az --delete \\
  --exclude 'target' --exclude '.git' --exclude 'node_modules' \\
  -e 'ssh -i {key} -o StrictHostKeyChecking=no -o BatchMode=yes' \\
  '{remote_dir}/' '{s.vm_user}@{s.vm_host}:{guest_dir}/'
echo "RSYNC OK"
""",
        settings=settings,
        check=True,
        timeout=300,
    )


def prepare_host_workspace(
    tarball: Path,
    remote_dir: str,
    *,
    settings: Settings | None = None,
) -> None:
    """Full sequence: mkdir → upload → extract on host."""
    s = settings or get_settings()
    host_bash(
        f"mkdir -p '{remote_dir}'",
        settings=s,
        check=True,
        timeout=30,
    )
    upload_to_host(tarball, remote_dir, settings=s)
    extract_on_host(remote_dir, tarball.name, settings=s)


def cleanup_local_tarball(tarball: Path) -> None:
    if tarball.exists():
        tarball.unlink()
        print(f"[SYNC] Deleted local tarball {tarball.name}")
