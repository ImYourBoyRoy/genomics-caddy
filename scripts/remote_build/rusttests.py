# ./scripts/remote_build/rusttests.py
"""
Run the Rust unit tests on the Ubuntu builder.

Local machines are short on disk and a Rust test build adds gigabytes, so tests run on
the builder like clippy and the release build do. Only synthetic fixtures are exercised;
real profiles never leave this machine.
"""
from __future__ import annotations

from remote_build.config import Settings, get_settings
from remote_build.upgrade.host import host_bash

_TEST_SCRIPT = """
set -uo pipefail
export PATH="$HOME/.cargo/bin:$PATH"
cd '{guest_dir}'

echo ""
echo "══════════════════════════════════════════"
echo "  TEST: cargo test (library unit tests)"
echo "══════════════════════════════════════════"
cargo test --manifest-path src-tauri/Cargo.toml --lib 2>&1
STATUS=$?
echo "CARGO_TEST_EXIT=$STATUS"
if [ $STATUS -ne 0 ]; then
  echo "RUST_TEST_STATUS=FAIL"
  exit 1
fi
echo "RUST_TEST_STATUS=PASS"
"""


def passed(returncode: int, stdout: str | None) -> bool:
    """A run passes only when cargo exited 0 and the script reached its PASS marker."""
    return returncode == 0 and "RUST_TEST_STATUS=PASS" in (stdout or "")


def run_rust_tests(guest_dir: str, *, settings: Settings | None = None) -> bool:
    """Run `cargo test --lib` on the builder. Returns True if every test passed."""
    s = settings or get_settings()
    print(f"[TEST] Running Rust unit tests on Linux host ({s.remote_host})")
    result = host_bash(_TEST_SCRIPT.format(guest_dir=guest_dir), settings=s, check=False, timeout=2400)
    ok = passed(result.returncode, result.stdout)
    print("[TEST] ✓ Rust unit tests passed." if ok else "[TEST] ✗ Rust unit tests failed.")
    return ok
