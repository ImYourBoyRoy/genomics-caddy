# ./scripts/remote_build/checks.py
"""
Run the repository's frontend tests, type checks, pack validation, audits, and Python script
tests on the Ubuntu builder.

Everything here reads only files that are in the repository, so it is safe to run remotely and
should be: local machines are short on disk and CPU. Work that needs a real profile (the MCP
real-data audit, profile exports, the DNA fixture audit) is deliberately NOT here and must stay
on the machine that holds the data.
"""
from __future__ import annotations

from remote_build.config import Settings, get_settings
from remote_build.upgrade.host import host_bash

# (label, command). Order is cheapest and most informative first.
CHECKS: tuple[tuple[str, str], ...] = (
    ("vitest", "pnpm test"),
    ("typecheck", "pnpm run typecheck"),
    ("validate-packs", "pnpm run validate:packs"),
    ("audit-directional-copy", "pnpm run audit:directional-copy"),
    ("audit-markers", "pnpm run audit:markers"),
    ("audit-content", "pnpm run audit:content"),
    ("audit-inflammation", "pnpm run audit:inflammation"),
    ("audit-resources", "pnpm run audit:resources"),
    ("audit-eligibility", "pnpm run audit:eligibility"),
    ("python-scripts", "python3 scripts/test_backfill_allele_sets.py"),
)

_HEADER = """
set -uo pipefail
if [ -d "$HOME/.local/share/fnm" ] || [ -f "$HOME/.local/bin/fnm" ]; then
    export PATH="$HOME/.local/bin:$HOME/.local/share/fnm:$PATH"
    eval "$(fnm env 2>/dev/null || true)"
fi
export PATH="$HOME/.cargo/bin:$PATH"
if command -v npm >/dev/null 2>&1; then
    export PATH="$(npm prefix -g 2>/dev/null)/bin:$PATH"
fi
cd '{guest_dir}'
FAILED=0
step() {{
  local name="$1"; shift
  echo ""
  echo "══════════════════════════════════════════"
  echo "  CHECK: $name"
  echo "══════════════════════════════════════════"
  "$@" 2>&1 | tail -n 30
  local rc=${{PIPESTATUS[0]}}
  echo "CHECK_EXIT[$name]=$rc"
  if [ $rc -ne 0 ]; then FAILED=1; fi
}}
"""

_FOOTER = """
echo ""
if [ $FAILED -ne 0 ]; then
  echo "REMOTE_CHECKS_STATUS=FAIL"
  exit 1
fi
echo "REMOTE_CHECKS_STATUS=PASS"
"""


def build_script(guest_dir: str) -> str:
    steps = "\n".join(f'step "{label}" {command}' for label, command in CHECKS)
    return _HEADER.format(guest_dir=guest_dir) + steps + "\n" + _FOOTER


def passed(returncode: int, stdout: str | None) -> bool:
    """A run passes only when the script exited 0 and reached its PASS marker."""
    return returncode == 0 and "REMOTE_CHECKS_STATUS=PASS" in (stdout or "")


def run_remote_checks(guest_dir: str, *, settings: Settings | None = None) -> bool:
    """Run every check on the builder. Returns True only if all of them passed."""
    s = settings or get_settings()
    print(f"[CHECKS] Running {len(CHECKS)} repository checks on Linux host ({s.remote_host})")
    result = host_bash(build_script(guest_dir), settings=s, check=False, timeout=2400)
    ok = passed(result.returncode, result.stdout)
    print("[CHECKS] ✓ All repository checks passed." if ok else "[CHECKS] ✗ A repository check failed.")
    return ok
