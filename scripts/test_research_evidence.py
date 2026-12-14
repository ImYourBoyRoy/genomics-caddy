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

    def make(self, sources=None, claims=None, retrievals=None, history=None) -> None:
        claims = claims if claims is not None else [CLAIM]
        write_rows(self.base, "sources", sources if sources is not None else [SOURCE])
        write_rows(self.base, "claims", claims)
        write_rows(self.base, "retrievals", retrievals or [])
        if history is None:
            history = [
                {
                    "id": f"H-{claim['id']}",
                    "claim": claim["id"],
                    "date": "2026-12-13",
                    "event": "recorded",
                    "actor": "test",
                    "verification_after": claim["verification"],
                }
                for claim in claims
                if claim.get("id")
            ]
        write_rows(self.base, "history", history)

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
        withheld = registry.bundle(destination, self.base, mode="public")
        self.assertEqual([item["retrieval"] for item in withheld], ["RS2"])
        self.assertIn("redistribution", withheld[0]["reason"])
        with zipfile.ZipFile(destination) as archive:
            names = set(archive.namelist())
            self.assertIn("artifacts/S1.bin", names)
            self.assertNotIn("artifacts/S2.bin", names)
            self.assertIn("SHA256SUMS", names)

    def _artifacts(self, answers: dict[str, str | None]) -> None:
        sources, receipts = [], []
        for sid, local in answers.items():
            data = sid.encode()
            artifact = self.base / "research" / "artifacts" / f"{sid}.bin"
            artifact.parent.mkdir(parents=True, exist_ok=True)
            artifact.write_bytes(data)
            terms = {"readable": True, "redistributable": "unknown", "external_ai_review": "unknown"}
            if local:
                terms["local_research"] = local
            sources.append(dict(SOURCE, id=sid, terms=terms))
            receipts.append(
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
            )
        receipts.append(
            {
                "id": "RBLOCKED",
                "source": "A",
                "method": "http",
                "requested_url": "https://example.org/x",
                "retrieved_at": "2026-12-13",
                "content_check": "error_status",
                "stored_at": "not retained",
            }
        )
        self.make(sources=sources, claims=[dict(CLAIM, source="A")], retrievals=receipts)

    def test_private_mode_keeps_unknown_public_terms_but_honours_prohibition(self) -> None:
        self._artifacts({"A": None, "B": "no", "C": "yes"})
        destination = self.base / "out" / "private.zip"
        withheld = registry.bundle(destination, self.base, mode="private")
        reasons = {item["retrieval"]: item["reason"] for item in withheld}
        self.assertEqual(set(reasons), {"RB", "RBLOCKED"})
        self.assertIn("prohibit", reasons["RB"])
        self.assertIn("no artifact retained", reasons["RBLOCKED"])
        with zipfile.ZipFile(destination) as archive:
            manifest = json.loads(archive.read("manifest.json"))
            self.assertEqual(manifest["mode"], "private")
            self.assertEqual(manifest["artifacts_included"], ["artifacts/A.bin", "artifacts/C.bin"])
            self.assertEqual(manifest["artifacts_index"][0]["external_ai_review"], "unknown")
            self.assertIn("notice", manifest)

    def test_public_mode_is_conservative_for_unknown_terms(self) -> None:
        self._artifacts({"A": None})
        withheld = registry.bundle(self.base / "out" / "public.zip", self.base, mode="public")
        self.assertEqual({item["retrieval"] for item in withheld}, {"RA", "RBLOCKED"})

    def test_claim_retrieval_links_are_validated(self) -> None:
        self.make(claims=[dict(CLAIM, retrieval_ids=["R-NOPE"])])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("unknown retrieval" in e for e in errors))

    def test_history_must_exist_and_agree_with_claim(self) -> None:
        self.make(history=[])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("no history entries" in e for e in errors))
        bad = [{"id": "H1", "claim": "C1", "date": "2026-12-13", "event": "recorded", "actor": "t", "verification_after": "external"}]
        self.make(history=bad)
        errors, _ = registry.check(self.base)
        self.assertTrue(any("differs from verification" in e for e in errors))

    def test_history_edits_are_detected_against_commit(self) -> None:
        import subprocess

        self.make()
        subprocess.run(["git", "init", "-q"], cwd=self.base, check=True)
        subprocess.run(["git", "add", "-A"], cwd=self.base, check=True)
        subprocess.run(
            ["git", "-c", "user.name=t", "-c", "user.email=t@example.org", "commit", "-qm", "x"], cwd=self.base, check=True
        )
        self.assertEqual(registry.history_not_rewritten("HEAD", self.base), [])
        path = self.base / "research" / "evidence" / "history.jsonl"
        path.write_text(path.read_text().replace("recorded", "verified"), encoding="utf-8")
        self.assertTrue(registry.history_not_rewritten("HEAD", self.base))

    MODEL = {
        "id": "M-TEST",
        "kind": "polygenic_score",
        "status": "candidate",
        "trait": "t",
        "purpose": "p",
        "version": "v1",
        "licence_claim": "C1",
        "output_policy": "context_only",
        "evidence_claims": ["C1"],
        "ancestry_applicability": [{"ancestry": "European", "status": "evaluated", "claim": "C1"}],
        "harmonisation": "not yet specified",
        "calibration": "not yet specified",
        "weights": {"bundled": False, "sha256": None},
    }

    def write_models(self, models: list[dict]) -> None:
        write_rows(self.base, "models", models)

    def test_candidate_model_with_gaps_passes(self) -> None:
        self.make()
        self.write_models([self.MODEL])
        errors, counts = registry.check(self.base)
        self.assertEqual(errors, [])
        self.assertEqual(counts["models"], 1)

    def test_model_must_cite_known_claims_and_valid_enums(self) -> None:
        self.make()
        self.write_models([dict(self.MODEL, id="bad id", kind="magic", status="maybe", evidence_claims=["C-NOPE"])])
        errors, _ = registry.check(self.base)
        for fragment in ("id must look like", "kind must be", "status must be", "unknown claim 'C-NOPE'"):
            self.assertTrue(any(fragment in e for e in errors), fragment)

    def test_model_id_may_not_reuse_a_claim_id(self) -> None:
        self.make()
        self.write_models([dict(self.MODEL, id="C1")])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("duplicate id" in e for e in errors))

    LICENCE_OK = dict(CLAIM, id="C-LIC", values={"licence_permits_local_use": True})

    def approved(self, **overrides) -> dict:
        model = dict(
            self.MODEL,
            status="approved",
            licence_claim="C-LIC",
            genome_build="GRCh38",
            inputs="directly genotyped SNPs",
            augments="pooled cohort equations",
            harmonisation={"summary": "pgsc_calc allele matching", "claim": "C1"},
            calibration={"summary": "baseline incidence", "claim": "C1"},
            array_coverage={"summary": "92% of weight mass genotyped", "claim": "C1"},
            weights={"bundled": False, "sha256": "a" * 64},
        )
        model.update(overrides)
        return model

    def test_complete_approved_model_passes(self) -> None:
        self.make(claims=[CLAIM, self.LICENCE_OK])
        self.write_models([self.approved()])
        errors, _ = registry.check(self.base)
        self.assertEqual(errors, [])

    def test_approval_requires_the_full_tier4_gate(self) -> None:
        self.make(claims=[CLAIM, dict(CLAIM, id="C2", verification="external"), dict(CLAIM, id="C-LIC")])
        self.write_models(
            [
                dict(
                    self.MODEL,
                    status="approved",
                    licence_claim="C-LIC",
                    evidence_claims=["C1", "C2"],
                    ancestry_applicability=[{"ancestry": "African", "status": "not_evaluated"}],
                    open_gaps=["papers not read"],
                    harmonisation="TBD",
                )
            ]
        )
        errors, _ = registry.check(self.base)
        for fragment in (
            "verified locally (C2)",
            "licence_permits_local_use",
            "at least one ancestry with status evaluated",
            "need harmonisation as",
            "need calibration as",
            "no open_gaps",
            "need genome_build",
            "need inputs",
            "need array_coverage",
            "need augments",
            "need weights.sha256",
        ):
            self.assertTrue(any(fragment in e for e in errors), fragment)

    def test_structured_records_must_cite_local_claims(self) -> None:
        self.make(claims=[CLAIM, self.LICENCE_OK, dict(CLAIM, id="C-EXT", verification="external")])
        self.write_models([self.approved(calibration={"summary": "s", "claim": "C-EXT"}, array_coverage={"summary": "s", "claim": "C-NOPE"})])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("unknown claim 'C-NOPE'" in e for e in errors))
        self.assertTrue(any("verified locally (C-EXT, C-NOPE)" in e for e in errors))

    def test_evaluated_ancestry_must_cite_a_claim(self) -> None:
        self.make()
        self.write_models([dict(self.MODEL, ancestry_applicability=[{"ancestry": "European", "status": "evaluated_weak"}])])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("European is evaluated_weak but cites no claim" in e for e in errors))

    def test_evidence_claims_must_be_a_non_empty_list(self) -> None:
        self.make()
        self.write_models([dict(self.MODEL, evidence_claims=[]), dict(self.MODEL, id="M-STR", evidence_claims="C1")])
        errors, _ = registry.check(self.base)
        self.assertEqual(sum("evidence_claims must be a non-empty list" in e for e in errors), 2)

    def test_malformed_entries_are_reported_not_crashed(self) -> None:
        self.make()
        self.write_models([dict(self.MODEL, ancestry_applicability=["European"], weights="none")])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("must be an object" in e for e in errors))

    def test_weights_cannot_be_bundled_before_approval(self) -> None:
        self.make()
        self.write_models([dict(self.MODEL, weights={"bundled": True, "sha256": "a" * 64})])
        errors, _ = registry.check(self.base)
        self.assertTrue(any("bundled only for an approved model" in e for e in errors))
        self.assertTrue(any("licence_permits_redistribution" in e for e in errors))

    def test_bundled_weights_need_redistribution_rights(self) -> None:
        self.make(claims=[CLAIM, self.LICENCE_OK])
        self.write_models([self.approved(weights={"bundled": True, "sha256": "a" * 64})])
        errors, _ = registry.check(self.base)
        self.assertEqual([e for e in errors if "bundled" in e], ["model M-TEST: weights may be bundled only when the licence claim records licence_permits_redistribution: true"])

    def test_prs_module_must_exist_when_the_registry_file_is_present(self) -> None:
        packs = self.base / "src" / "lib" / "marker-packs"
        packs.mkdir(parents=True)
        (packs / "prs_registry.json").write_text(json.dumps({"prs_modules": [{"id": "PRS_CAD"}]}), encoding="utf-8")
        self.make()
        self.write_models([dict(self.MODEL, prs_registry_module="PRS_NOPE"), dict(self.MODEL, id="M-OK", prs_registry_module="PRS_CAD")])
        errors, _ = registry.check(self.base)
        self.assertEqual([e for e in errors if "prs_registry_module" in e], ["model M-TEST: prs_registry_module 'PRS_NOPE' is not in prs_registry.json"])


if __name__ == "__main__":
    unittest.main()
