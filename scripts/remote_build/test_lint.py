# ./scripts/remote_build/test_lint.py
"""
The builder runs lint in a non-interactive shell. pnpm is installed under npm's
global prefix, which such a shell does not have on PATH, so each lint script
must add it before it looks for pnpm. Run:
  python -m unittest discover -s scripts/remote_build -p "test_*.py"
"""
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
class LintScriptPathTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("_dna_build_lint_under_test", _HERE / "lint.py")
        cls.lint = importlib.util.module_from_spec(spec)
        assert spec and spec.loader
        spec.loader.exec_module(cls.lint)

    def test_linux_and_windows_target_scripts_add_npm_global_bin_before_looking_for_pnpm(self):
        for name in ("_LINUX_LINT_SCRIPT", "_WINDOWS_LINT_SCRIPT"):
            script = getattr(self.lint, name)
            with self.subTest(script=name):
                self.assertIn('npm prefix -g', script)
                self.assertLess(script.index('npm prefix -g'), script.index('command -v pnpm'))


@unittest.skipUnless(_TOOLKIT.is_dir(), "sibling Remote_Build toolkit not found")
class DedicatedCacheServerTests(unittest.TestCase):
    def test_build_scripts_use_a_project_specific_sccache_server(self):
        for name in ("linux", "windows"):
            source = (_HERE / f"{name}.py").read_text(encoding="utf-8")
            with self.subTest(script=name):
                self.assertIn("export SCCACHE_SERVER_PORT=", source)
                self.assertLess(source.index("{cache_exports}"), source.index("export SCCACHE_SERVER_PORT="))


if __name__ == "__main__":
    unittest.main()
