"""Tests for scripts/research_evidence.py. Run: python3 -m unittest scripts.test_research_evidence"""

from __future__ import annotations

import hashlib
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import research_evidence as registry  # noqa: E402


def write_rows(base: Path, name: str, rows: list[dict]) -> None:
    (base / "research" / "evidence").mkdir(parents=True, exist_ok=True)
    (base / "research" / "evidence" / f"{name}.jsonl").write_text(
        "".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8"
    )


SOURCE = {
    "id": "S1",
    "kind": "paper",
    "title": "t",
    "url": "https://example.org/p",
    "terms": {"readable": True, "redistributable": "yes"},
}
CLAIM = {
    "id": "C1",
    "source": "S1",
    "locator": "Table 1",
    "statement": "s",
    "verification": "local",
    "verified_on": "2026-12-13",
    "verifier": "test",
    "markers": ["rs1"],
}


class RegistryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        self._root = registry.EVIDENCE
        registry.EVIDENCE = self.base / "research" / "evidence"

    def tearDown(self) -> None:
        registry.EVIDENCE = self._root
        self.tmp.cleanup()

    def make(self, sources=None, claims=None, retrievals=None) -> None:
        write_rows(self.base, "sources", sources if sources is not None else [SOURCE])
        write_rows(self.base, "claims", claims if claims is not None else [CLAIM])
        write_rows(self.base, "retrievals", retrievals or [])

    def test_valid_registry_passes(self) -> None:
        self.make()
        errors, counts = registry.check(self.base)
        self.assertEqual(errors, [])
        self.assertEqual(counts["claims_local"], 1)

    def test_unknown_source_and_bad_enum_fail(self) -> None:
        self.make(claims=[dict(CLAIM, source="NOPE", verification="maybe")])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("unknown source" in e for e in errors))
        self.assertTrue(any("verification must be" in e for e in errors))

    def test_genotype_keys_are_rejected(self) -> None:
        self.make(claims=[dict(CLAIM, values={"genotype": "AG"})])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("forbidden key" in e for e in errors))

    def test_duplicate_ids_and_bad_rsid_fail(self) -> None:
        self.make(claims=[CLAIM, dict(CLAIM, markers=["12345"])])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("duplicate id" in e for e in errors))
        self.assertTrue(any("not an rsID" in e for e in errors))

    def test_artifact_hash_mismatch_is_detected(self) -> None:
        artifact = self.base / "research" / "artifacts" / "a.bin"
        artifact.parent.mkdir(parents=True)
        artifact.write_bytes(b"real")
        receipt = {
            "id": "R1",
            "source": "S1",
            "method": "http",
            "requested_url": "https://example.org/p",
            "retrieved_at": "2026-12-13",
            "content_check": "ok_full_text",
            "sha256": hashlib.sha256(b"other").hexdigest(),
            "stored_at": "research/artifacts/a.bin",
        }
        self.make(retrievals=[receipt])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("hash does not match" in e for e in errors))

    def test_bundle_withholds_artifacts_without_redistribution_rights(self) -> None:
        for sid, terms, data in (("S1", "yes", b"open"), ("S2", "no", b"closed")):
            artifact = self.base / "research" / "artifacts" / f"{sid}.bin"
            artifact.parent.mkdir(parents=True, exist_ok=True)
            artifact.write_bytes(data)
        sources = [SOURCE, dict(SOURCE, id="S2", terms={"readable": True, "redistributable": "no"})]
        receipts = [
            {
                "id": f"R{sid}",
                "source": sid,
                "method": "http",
                "requested_url": "https://example.org/p",
                "retrieved_at": "2026-12-13",
                "content_check": "ok_full_text",
                "sha256": hashlib.sha256(data).hexdigest(),
                "stored_at": f"research/artifacts/{sid}.bin",
            }
            for sid, data in (("S1", b"open"), ("S2", b"closed"))
        ]
        self.make(sources=sources, retrievals=receipts)
        destination = self.base / "out" / "bundle.zip"
        skipped = registry.bundle(destination, self.base)
        self.assertEqual(skipped, ["RS2"])
        with zipfile.ZipFile(destination) as archive:
            names = set(archive.namelist())
            self.assertIn("artifacts/S1.bin", names)
            self.assertNotIn("artifacts/S2.bin", names)
            self.assertIn("SHA256SUMS", names)


if __name__ == "__main__":
    unittest.main()
