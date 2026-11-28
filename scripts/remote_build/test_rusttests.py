# ./scripts/remote_build/test_rusttests.py
"""Tests for the remote Rust-test lane. Run: pnpm run test:remote-build"""
from __future__ import annotations

import importlib.util
import sys
import unittest
from pathlib import Path

_HERE = Path(__file__).resolve().parent
_TOOLKIT = _HERE.parent.parent.parent / "Remote_Build"
if _TOOLKIT.is_dir() and str(_TOOLKIT) not in sys.path:
    sys.path.insert(0, str(_TOOLKIT))


@unittest.skipUnless(_TOOLKIT.is_dir(), "sibling Remote_Build toolkit not found")
class RustTestLaneTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("_dna_build_rusttests_under_test", _HERE / "rusttests.py")
        cls.lane = importlib.util.module_from_spec(spec)
        assert spec and spec.loader
        spec.loader.exec_module(cls.lane)

    def test_script_runs_cargo_with_the_users_toolchain_and_reports_a_clear_marker(self):
        script = self.lane._TEST_SCRIPT
        self.assertIn('export PATH="$HOME/.cargo/bin:$PATH"', script)
        self.assertIn("cargo test --manifest-path src-tauri/Cargo.toml --lib", script)
        self.assertIn("RUST_TEST_STATUS=PASS", script)
        self.assertIn("RUST_TEST_STATUS=FAIL", script)

    def test_a_run_passes_only_with_a_zero_exit_and_the_pass_marker(self):
        self.assertTrue(self.lane.passed(0, "ok\nRUST_TEST_STATUS=PASS\n"))
        self.assertFalse(self.lane.passed(1, "RUST_TEST_STATUS=PASS"))   # non-zero exit
        self.assertFalse(self.lane.passed(0, "test result: ok."))          # marker never printed
        self.assertFalse(self.lane.passed(0, None))


if __name__ == "__main__":
    unittest.main()
