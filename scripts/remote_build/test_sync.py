# ./scripts/remote_build/test_sync.py
"""
Tests for the remote-build source packaging rules.

Run: python -m unittest discover -s scripts/remote_build -p "test_*.py"
Uses only synthetic file names and a throwaway git repository; nothing is
uploaded and no private data is read.
"""
from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path

_HERE = Path(__file__).resolve().parent
_TOOLKIT = _HERE.parent.parent.parent / "Remote_Build"
if _TOOLKIT.is_dir() and str(_TOOLKIT) not in sys.path:
    sys.path.insert(0, str(_TOOLKIT))


def _load_sync():
    spec = importlib.util.spec_from_file_location("_dna_build_sync_under_test", _HERE / "sync.py")
    module = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(module)
    return module


@unittest.skipUnless(_TOOLKIT.is_dir(), "sibling Remote_Build toolkit not found")
class PrivatePathTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sync = _load_sync()

    def test_raw_dna_and_secrets_are_private_regardless_of_case(self):
        for name in (
            "Roy_AncestryDNA.txt",  # capital "A" slipped past the old case-sensitive filter
            "ClaraAncestryDNA.txt",
            "Taye_Smith_DNA.zip",
            "Quaelii_DNA.zip",
            "roy_report.json",
            "Some_Profile_Export.json",
            ".env",
            ".env.local",
            "MEMORY.md",
            "MEMORY.local.md",
            "App/Data/user_genome.db",
            "src-tauri/App/Data/samples/8/genome.db",  # runtime data under the same folder as the mirror
            "src-tauri/App/Data/genomics_caddy.log",
            "src-tauri/App/Data/marker-packs/user_notes.txt",  # only the curated .json mirror is allowed
            "data/anything.txt",
            "unknown_folder/someones_profile.json",  # keyword guard still covers unknown folders
            "node_modules/x/index.js",
            "tmp-vite-css-verify.log",
        ):
            with self.subTest(name=name):
                self.assertTrue(self.sync.is_private_path(name))

    def test_source_and_build_inputs_are_kept(self):
        for name in (
            "package.json",
            "src-tauri/tauri.conf.json",
            "src-tauri/Cargo.toml",
            "src/lib/marker-packs/core.json",
            "src/lib/utils/profileContext.ts",
            "src-tauri/src/report.rs",
            "README.md",
            ".env.example",
            ".gitignore",
            "src-tauri/testdata/synthetic_ancestry_fixture.txt",
            "src/lib/marker-packs/diet_pattern_profiles.json",  # curated resource, not a user profile
            "src/lib/marker-packs/user_diet_profile_schema.json",
            "build/_app/version.json",  # compiled frontend that Tauri embeds
            "build/index.html",
            "src-tauri/App/Data/marker-packs/core.json",  # tracked curated mirror
        ):
            with self.subTest(name=name):
                self.assertFalse(self.sync.is_private_path(name))


@unittest.skipUnless(_TOOLKIT.is_dir(), "sibling Remote_Build toolkit not found")
class MirrorScriptTests(unittest.TestCase):
    def test_script_refuses_other_directories_and_keeps_only_build_caches(self):
        script = _load_sync().mirror_extract_script("/home/user/dna_tools", "src.tar.gz")

        self.assertIn("*/dna_tools) ;;", script)
        self.assertIn("refusing to mirror", script)
        self.assertIn("! -name 'node_modules'", script)
        self.assertIn("! -name 'src-tauri'", script)
        self.assertIn("! -name 'src.tar.gz'", script)
        self.assertIn("find src-tauri -mindepth 1 -maxdepth 1 ! -name 'target'", script)
        # The wipe must run before extraction, and nothing may recurse into the caches.
        self.assertLess(script.index("rm -rf"), script.index("tar -xzf"))

    def test_the_wipe_really_leaves_caches_and_removes_stale_and_private_files(self):
        sync = _load_sync()
        with tempfile.TemporaryDirectory() as raw_root:
            workspace = Path(raw_root) / "dna_tools"
            (workspace / "src-tauri" / "target").mkdir(parents=True)
            (workspace / "src-tauri" / "src").mkdir()
            (workspace / "node_modules").mkdir()
            for stale in ("svelte.config.js", "Roy_AncestryDNA.txt", "MEMORY.md", "old.tar.gz", "src-tauri/src/stale.rs"):
                (workspace / stale).write_text("x", encoding="utf-8")
            (workspace / "src-tauri" / "target" / "cache.o").write_text("x", encoding="utf-8")
            (workspace / "node_modules" / "pkg.js").write_text("x", encoding="utf-8")

            archive = workspace / "src.tar.gz"
            with tempfile.TemporaryDirectory() as src_raw:
                (Path(src_raw) / "package.json").write_text("{}", encoding="utf-8")
                with tarfile.open(archive, "w:gz") as tar:
                    tar.add(Path(src_raw) / "package.json", arcname="package.json")

            subprocess.run(["bash", "-c", sync.mirror_extract_script(str(workspace), "src.tar.gz")], check=True, capture_output=True)

            self.assertTrue((workspace / "package.json").exists())
            self.assertTrue((workspace / "src-tauri" / "target" / "cache.o").exists())
            self.assertTrue((workspace / "node_modules" / "pkg.js").exists())
            for gone in ("svelte.config.js", "Roy_AncestryDNA.txt", "MEMORY.md", "old.tar.gz", "src.tar.gz"):
                self.assertFalse((workspace / gone).exists(), gone)
            self.assertFalse((workspace / "src-tauri" / "src").exists())

    def test_script_refuses_to_run_in_a_directory_that_is_not_a_dna_tools_workspace(self):
        sync = _load_sync()
        with tempfile.TemporaryDirectory() as raw_root:
            other = Path(raw_root) / "nomos"
            other.mkdir()
            (other / "keep.txt").write_text("x", encoding="utf-8")
            result = subprocess.run(["bash", "-c", sync.mirror_extract_script(str(other), "x.tar.gz")], capture_output=True, text=True)

            self.assertNotEqual(result.returncode, 0)
            self.assertTrue((other / "keep.txt").exists())


@unittest.skipUnless(_TOOLKIT.is_dir(), "sibling Remote_Build toolkit not found")
class TarballTests(unittest.TestCase):
    def test_tarball_keeps_new_source_drops_private_files_and_never_edits_the_working_tree(self):
        sync = _load_sync()
        with tempfile.TemporaryDirectory() as raw_root:
            root = Path(raw_root)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            (root / ".gitignore").write_text("*DNA*.txt\n.env\n", encoding="utf-8")
            (root / "src-tauri").mkdir()
            conf = {"build": {"beforeBuildCommand": "pnpm build"}}
            original = json.dumps(conf)
            (root / "src-tauri" / "tauri.conf.json").write_text(original, encoding="utf-8")
            (root / "package.json").write_text("{}", encoding="utf-8")
            (root / "tracked.ts").write_text("export {};", encoding="utf-8")
            (root / "Roy_AncestryDNA.txt").write_text("private", encoding="utf-8")  # gitignored
            (root / "OtherAncestryDNA.txt").write_text("private", encoding="utf-8")  # not ignored: denylist must catch
            (root / ".env").write_text("SECRET=1", encoding="utf-8")
            (root / "MEMORY.md").write_text("notes", encoding="utf-8")
            subprocess.run(["git", "add", ".gitignore", "package.json", "tracked.ts", "src-tauri/tauri.conf.json"], cwd=root, check=True)
            (root / "new_untracked_source.ts").write_text("export const x = 1;", encoding="utf-8")

            tarball = sync.create_tarball(root)
            try:
                with tarfile.open(tarball, "r:gz") as tar:
                    names = set(tar.getnames())
                    shipped_conf = json.loads(tar.extractfile("src-tauri/tauri.conf.json").read())
            finally:
                sync.cleanup_local_tarball(tarball)

            self.assertIn("tracked.ts", names)
            self.assertIn("new_untracked_source.ts", names)
            for private in ("Roy_AncestryDNA.txt", "OtherAncestryDNA.txt", ".env", "MEMORY.md"):
                self.assertNotIn(private, names)
            self.assertEqual(shipped_conf["build"]["beforeBuildCommand"], "")
            self.assertEqual((root / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"), original)
            self.assertFalse(tarball.exists())


if __name__ == "__main__":
    unittest.main()
