# ./scripts/remote_build/test_checks.py
"""Tests for the remote repository-checks lane. Run: pnpm run test:remote-build"""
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
class RemoteChecksTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("_dna_build_checks_under_test", _HERE / "checks.py")
        cls.lane = importlib.util.module_from_spec(spec)
        assert spec and spec.loader
        spec.loader.exec_module(cls.lane)

    def test_every_check_runs_and_a_single_failure_fails_the_lane(self):
        script = self.lane.build_script("/home/user/dna_tools")
        for label, command in self.lane.CHECKS:
            self.assertIn(f'step "{label}" {command}', script)
        self.assertIn(("audit-directional-copy", "pnpm run audit:directional-copy"), self.lane.CHECKS)
        self.assertIn("FAILED=1", script)
        self.assertIn("REMOTE_CHECKS_STATUS=FAIL", script)
        self.assertIn("cd '/home/user/dna_tools'", script)
        self.assertIn('export PATH="$(npm prefix -g 2>/dev/null)/bin:$PATH"', script)

    def test_no_check_needs_a_real_profile(self):
        commands = " ".join(command for _label, command in self.lane.CHECKS)
        for private in ("audit:dna-fixtures", "audit:mcp", "audit:tauri-ui"):
            self.assertNotIn(private, commands)

    def test_a_run_passes_only_with_a_zero_exit_and_the_pass_marker(self):
        self.assertTrue(self.lane.passed(0, "x\nREMOTE_CHECKS_STATUS=PASS\n"))
        self.assertFalse(self.lane.passed(1, "REMOTE_CHECKS_STATUS=PASS"))
        self.assertFalse(self.lane.passed(0, "CHECK_EXIT[vitest]=0"))
        self.assertFalse(self.lane.passed(0, None))


if __name__ == "__main__":
    unittest.main()
