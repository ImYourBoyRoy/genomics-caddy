#!/usr/bin/env python3
"""Validate and bundle the research evidence registry (stdlib only, no network).

The registry lives in research/evidence/*.jsonl:
  sources.jsonl     what a document is, its identifiers and its redistribution terms
  claims.jsonl      one extracted fact per line, where it came from, how it was verified
  retrievals.jsonl  receipts for each fetch (method, status, hash, content check)
  history.jsonl     append-only log of verification events per claim
  models.jsonl      registered quantitative and combination models (Tier 4 candidates);
                    a model is approved only when its evidence, licence, ancestry
                    applicability, harmonisation and calibration are all recorded

Retrieved artifacts live in research/artifacts/ (git-ignored, never committed).

Source terms keep three questions apart (see research/README.md):
  terms.local_research      may we keep the file for private internal verification?
  terms.external_ai_review  may it be uploaded to a third-party AI service for review?
  terms.redistributable     may it be published or shipped to others?

Usage:
  python3 scripts/research_evidence.py check
  python3 scripts/research_evidence.py bundle research/evidence_bundle_private.zip --mode private
  python3 scripts/research_evidence.py bundle research/evidence_bundle.zip --mode public

This tool reads only the registry and local artifacts. It never contacts the
network and never reads genotype or sample files.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
EVIDENCE = ROOT / "research" / "evidence"

SOURCE_KINDS = {"paper", "regulatory", "vendor_doc", "database", "manifest"}
REDISTRIBUTABLE = {"yes", "no", "unknown"}
TERM_ANSWERS = {"yes", "no", "unknown"}
BUNDLE_MODES = {"private", "public"}
HISTORY_EVENTS = {"recorded", "verified", "corrected", "downgraded", "independent_review", "superseded"}
VERIFICATION = {"local", "external", "unverified", "contradicted"}
METHODS = {"http", "api", "toolkit_browser", "chrome_browser", "agent_fetch", "manual_user"}
CONTENT_CHECKS = {
    "ok_full_text",
    "ok_manifest",
    "abstract_only",
    "pdf_binary_unparsed",
    "challenge_page",
    "error_status",
    "content_missing_required",
    "skipped_robots_disallow",
    "exception",
    "ok_text_with_challenge_words",
    "challenge_or_wall",
}
MODEL_KINDS = {"polygenic_score", "combination_model", "phenotype_translation"}
MODEL_STATUSES = {"candidate", "approved", "rejected", "retired"}
APPLICABILITY = {"evaluated", "evaluated_weak", "not_evaluated", "not_applicable"}
UNSPECIFIED = {"", "not yet specified", "unknown", "not reported"}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SHA = re.compile(r"^[0-9a-f]{64}$")
RSID = re.compile(r"^rs\d+$")
MODEL_ID = re.compile(r"^M-[A-Z0-9][A-Z0-9-]*$")
# Genotype or sample data must never enter the registry.
FORBIDDEN_KEYS = {"genotype", "genotypes", "raw_dna", "sample", "sample_id", "allele_call", "user_genotype"}


def load(name: str) -> list[dict[str, Any]]:
    path = EVIDENCE / f"{name}.jsonl"
    rows: list[dict[str, Any]] = []
    if not path.exists():
        return rows
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"{path.name}:{number}: invalid JSON ({exc.msg})") from exc
        if not isinstance(row, dict):
            raise ValueError(f"{path.name}:{number}: each line must be a JSON object")
        rows.append(row)
    return rows


def forbidden_keys(value: Any, path: str = "") -> list[str]:
    found: list[str] = []
    if isinstance(value, dict):
        for key, inner in value.items():
            if key.lower() in FORBIDDEN_KEYS:
                found.append(f"{path}/{key}")
            found.extend(forbidden_keys(inner, f"{path}/{key}"))
    elif isinstance(value, list):
        for index, inner in enumerate(value):
            found.extend(forbidden_keys(inner, f"{path}[{index}]"))
    return found


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def require(row: dict[str, Any], keys: list[str], where: str, errors: list[str]) -> None:
    for key in keys:
        if row.get(key) in (None, ""):
            errors.append(f"{where}: missing required field '{key}'")


def check(root: Path = ROOT) -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    sources = load("sources")
    claims = load("claims")
    retrievals = load("retrievals")

    seen: dict[str, str] = {}
    for kind, rows in (("source", sources), ("claim", claims), ("retrieval", retrievals)):
        for row in rows:
            ident = row.get("id")
            where = f"{kind} {ident}"
            if not ident:
                errors.append(f"{kind}: row without id")
                continue
            if ident in seen:
                errors.append(f"{where}: duplicate id (also a {seen[ident]})")
            seen[ident] = kind
            for hit in forbidden_keys(row):
                errors.append(f"{where}: forbidden key {hit} (no genotype or sample data in the registry)")

    source_ids = {row["id"] for row in sources if row.get("id")}
    for row in sources:
        where = f"source {row.get('id')}"
        require(row, ["kind", "title", "url", "terms"], where, errors)
        if row.get("kind") not in SOURCE_KINDS:
            errors.append(f"{where}: kind must be one of {sorted(SOURCE_KINDS)}")
        terms = row.get("terms") or {}
        if terms.get("redistributable") not in REDISTRIBUTABLE:
            errors.append(f"{where}: terms.redistributable must be one of {sorted(REDISTRIBUTABLE)}")
        for key in ("local_research", "external_ai_review"):
            if key in terms and terms[key] not in TERM_ANSWERS:
                errors.append(f"{where}: terms.{key} must be one of {sorted(TERM_ANSWERS)}")

    for row in claims:
        where = f"claim {row.get('id')}"
        require(row, ["source", "locator", "statement", "verification", "verified_on", "verifier"], where, errors)
        if row.get("source") not in source_ids:
            errors.append(f"{where}: unknown source '{row.get('source')}'")
        if row.get("verification") not in VERIFICATION:
            errors.append(f"{where}: verification must be one of {sorted(VERIFICATION)}")
        if row.get("verified_on") and not DATE.match(str(row["verified_on"])):
            errors.append(f"{where}: verified_on must be YYYY-MM-DD")
        for marker in row.get("markers", []):
            if not RSID.match(marker):
                errors.append(f"{where}: marker '{marker}' is not an rsID")

    for row in retrievals:
        where = f"retrieval {row.get('id')}"
        require(row, ["source", "method", "requested_url", "retrieved_at", "content_check"], where, errors)
        if row.get("source") not in source_ids:
            errors.append(f"{where}: unknown source '{row.get('source')}'")
        if row.get("method") not in METHODS:
            errors.append(f"{where}: method must be one of {sorted(METHODS)}")
        if row.get("content_check") not in CONTENT_CHECKS:
            errors.append(f"{where}: content_check must be one of {sorted(CONTENT_CHECKS)}")
        sha = row.get("sha256")
        if sha is not None and not SHA.match(str(sha)):
            errors.append(f"{where}: sha256 must be 64 lowercase hex characters")
        stored = row.get("stored_at")
        if stored and stored.startswith("research/artifacts/"):
            artifact = root / stored
            if artifact.exists():
                if sha and sha256_file(artifact) != sha:
                    errors.append(f"{where}: artifact hash does not match its receipt ({stored})")
        elif stored and stored not in ("none", "not retained"):
            errors.append(f"{where}: stored_at must be under research/artifacts/, 'none' or 'not retained'")

    retrieval_source = {row["id"]: row.get("source") for row in retrievals if row.get("id")}
    for row in claims:
        where = f"claim {row.get('id')}"
        for rid in row.get("retrieval_ids", []):
            if rid not in retrieval_source:
                errors.append(f"{where}: unknown retrieval '{rid}'")
            elif retrieval_source[rid] != row.get("source") and rid not in row.get("cross_source_retrieval_ids", []):
                errors.append(f"{where}: retrieval {rid} belongs to source {retrieval_source[rid]}, not {row.get('source')}")

    history = load("history")
    errors.extend(check_history(claims, history))

    models = load("models")
    errors.extend(check_models(models, claims, set(seen), root))

    counts = {
        "sources": len(sources),
        "claims": len(claims),
        "retrievals": len(retrievals),
        "history": len(history),
        "models": len(models),
    }
    for level in sorted(VERIFICATION):
        counts[f"claims_{level}"] = sum(1 for row in claims if row.get("verification") == level)
    return errors, counts


def check_history(claims: list[dict[str, Any]], history: list[dict[str, Any]]) -> list[str]:
    """Every claim needs a history; the last event must agree with the claim's current verification."""
    errors: list[str] = []
    claim_ids = {row["id"] for row in claims if row.get("id")}
    by_claim: dict[str, list[dict[str, Any]]] = {}
    seen: set[str] = set()
    for row in history:
        where = f"history {row.get('id')}"
        require(row, ["id", "claim", "date", "event", "actor"], where, errors)
        if row.get("id") in seen:
            errors.append(f"{where}: duplicate id")
        seen.add(row.get("id"))
        if row.get("claim") not in claim_ids:
            errors.append(f"{where}: unknown claim '{row.get('claim')}'")
        if row.get("event") not in HISTORY_EVENTS:
            errors.append(f"{where}: event must be one of {sorted(HISTORY_EVENTS)}")
        if row.get("date") and not DATE.match(str(row["date"])):
            errors.append(f"{where}: date must be YYYY-MM-DD")
        if row.get("verification_after") is not None and row["verification_after"] not in VERIFICATION:
            errors.append(f"{where}: verification_after must be one of {sorted(VERIFICATION)}")
        by_claim.setdefault(str(row.get("claim")), []).append(row)
    current = {row["id"]: row.get("verification") for row in claims if row.get("id")}
    for claim_id in sorted(claim_ids):
        rows = by_claim.get(claim_id)
        if not rows:
            errors.append(f"claim {claim_id}: no history entries")
            continue
        dates = [str(r.get("date")) for r in rows]
        if dates != sorted(dates):
            errors.append(f"claim {claim_id}: history dates must not go backwards")
        levels = [r["verification_after"] for r in rows if r.get("verification_after")]
        if not levels or levels[-1] != current[claim_id]:
            errors.append(f"claim {claim_id}: last history level {levels[-1:] or None} differs from verification '{current[claim_id]}'")
    return errors


def prs_module_ids(root: Path) -> set[str] | None:
    path = root / "src" / "lib" / "marker-packs" / "prs_registry.json"
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    return {module["id"] for module in data.get("prs_modules", []) if module.get("id")}


def check_models(
    models: list[dict[str, Any]], claims: list[dict[str, Any]], other_ids: set[str], root: Path = ROOT
) -> list[str]:
    """Models cite registry claims for everything they assert; approval requires the full Tier 4 gate.

    A `candidate` may have gaps (listed in `open_gaps`). `approved` requires, all backed by locally verified claims:
    evidence, a licence claim whose values say local use is permitted, at least one evaluated ancestry (every
    evaluated entry citing its claim), and structured harmonisation and calibration records; for a polygenic score
    also a stated genome build, inputs, measured array coverage, the clinical model it augments and a weights hash.
    `open_gaps` must be empty. Weights may be bundled only for an approved model whose licence claim says
    redistribution is permitted.
    """
    errors: list[str] = []
    by_id = {row["id"]: row for row in claims if row.get("id")}
    modules = prs_module_ids(root)
    seen: set[str] = set()

    def claim_values(claim_id: Any) -> dict[str, Any]:
        claim = by_id.get(claim_id) or {}
        values = claim.get("values")
        return values if isinstance(values, dict) else {}

    def structured(value: Any) -> bool:
        return isinstance(value, dict) and bool(str(value.get("summary", "")).strip()) and bool(value.get("claim"))

    for row in models:
        ident = row.get("id")
        where = f"model {ident}"
        require(row, ["id", "kind", "status", "trait", "purpose", "version", "licence_claim", "output_policy"], where, errors)
        if ident and not MODEL_ID.match(str(ident)):
            errors.append(f"{where}: id must look like M-UPPER-CASE")
        if ident in seen or ident in other_ids:
            errors.append(f"{where}: duplicate id")
        seen.add(str(ident))
        for hit in forbidden_keys(row):
            errors.append(f"{where}: forbidden key {hit} (no genotype or sample data in the registry)")
        if row.get("kind") not in MODEL_KINDS:
            errors.append(f"{where}: kind must be one of {sorted(MODEL_KINDS)}")
        status = row.get("status")
        if status not in MODEL_STATUSES:
            errors.append(f"{where}: status must be one of {sorted(MODEL_STATUSES)}")

        evidence = row.get("evidence_claims")
        if not isinstance(evidence, list) or not evidence or not all(isinstance(c, str) for c in evidence):
            errors.append(f"{where}: evidence_claims must be a non-empty list of claim ids")
            evidence = []
        cited: list[str] = list(evidence)
        licence = row.get("licence_claim")
        if isinstance(licence, str) and licence:
            cited.append(licence)

        applicability = row.get("ancestry_applicability", [])
        if not isinstance(applicability, list):
            errors.append(f"{where}: ancestry_applicability must be a list")
            applicability = []
        evaluated = 0
        for entry in applicability:
            if not isinstance(entry, dict):
                errors.append(f"{where}: each ancestry_applicability entry must be an object")
                continue
            state = entry.get("status")
            if state not in APPLICABILITY:
                errors.append(f"{where}: ancestry_applicability status must be one of {sorted(APPLICABILITY)}")
            if not entry.get("ancestry"):
                errors.append(f"{where}: ancestry_applicability entry without an ancestry")
            if state in ("evaluated", "evaluated_weak"):
                evaluated += state == "evaluated"
                if not entry.get("claim"):
                    errors.append(f"{where}: {entry.get('ancestry')} is {state} but cites no claim")
            if entry.get("claim"):
                cited.append(str(entry["claim"]))

        for key in ("harmonisation", "calibration", "array_coverage"):
            if isinstance(row.get(key), dict) and row[key].get("claim"):
                cited.append(str(row[key]["claim"]))

        for claim_id in cited:
            if claim_id not in by_id:
                errors.append(f"{where}: unknown claim '{claim_id}'")

        module = row.get("prs_registry_module")
        if module and modules is not None and module not in modules:
            errors.append(f"{where}: prs_registry_module '{module}' is not in prs_registry.json")

        weights = row.get("weights") or {}
        if not isinstance(weights, dict):
            errors.append(f"{where}: weights must be an object")
            weights = {}
        if weights.get("sha256") is not None and not SHA.match(str(weights["sha256"])):
            errors.append(f"{where}: weights.sha256 must be 64 lowercase hex characters")
        if weights.get("bundled"):
            if status != "approved":
                errors.append(f"{where}: weights may be bundled only for an approved model")
            if claim_values(licence).get("licence_permits_redistribution") is not True:
                errors.append(f"{where}: weights may be bundled only when the licence claim records licence_permits_redistribution: true")
            if not weights.get("sha256"):
                errors.append(f"{where}: bundled weights need weights.sha256")

        if status == "approved":
            unread = sorted({c for c in cited if by_id.get(c, {}).get("verification") != "local"})
            if unread:
                errors.append(f"{where}: approved models need every cited claim verified locally ({', '.join(unread)})")
            if claim_values(licence).get("licence_permits_local_use") is not True:
                errors.append(f"{where}: approved models need a licence claim recording licence_permits_local_use: true")
            if evaluated == 0:
                errors.append(f"{where}: approved models need at least one ancestry with status evaluated")
            for key in ("harmonisation", "calibration"):
                if not structured(row.get(key)):
                    errors.append(f"{where}: approved models need {key} as {{summary, claim}}")
            if row.get("open_gaps"):
                errors.append(f"{where}: approved models must have no open_gaps")
            if row.get("kind") == "polygenic_score":
                if str(row.get("genome_build", "")).strip().lower() in UNSPECIFIED:
                    errors.append(f"{where}: approved polygenic scores need genome_build")
                if not str(row.get("inputs", "")).strip():
                    errors.append(f"{where}: approved polygenic scores need inputs")
                if not structured(row.get("array_coverage")):
                    errors.append(f"{where}: approved polygenic scores need array_coverage as {{summary, claim}}")
                if not str(row.get("augments", "")).strip():
                    errors.append(f"{where}: approved polygenic scores need augments (the clinical model they sit beside)")
                if not weights.get("sha256"):
                    errors.append(f"{where}: approved polygenic scores need weights.sha256")
    return errors


def history_not_rewritten(ref: str = "HEAD", root: Path = ROOT) -> list[str]:
    """History is append-only: the committed copy at `ref` must be a prefix of the working copy."""
    relative = "research/evidence/history.jsonl"
    try:
        committed = subprocess.run(
            ["git", "show", f"{ref}:{relative}"], cwd=root, capture_output=True, text=True, check=False
        )
    except OSError:
        return []
    if committed.returncode != 0:
        return []  # not tracked yet (first commit) or git unavailable
    old = [line for line in committed.stdout.splitlines() if line.strip()]
    path = root / relative
    new = [line for line in path.read_text(encoding="utf-8").splitlines() if line.strip()] if path.exists() else []
    if new[: len(old)] != old:
        return [f"history.jsonl: committed entries at {ref} were edited or removed (history is append-only)"]
    return []


def bundle(destination: Path, root: Path = ROOT, mode: str = "public") -> list[dict[str, str]]:
    """Write a portable bundle and return the withheld artifacts with the reason for each.

    public:  only artifacts whose source has terms.redistributable == "yes".
    private: every artifact that was lawfully retrieved and is on disk, unless its source
             says terms.local_research == "no". Unknown public terms do not exclude a file
             from private research. Each manifest entry carries the external-AI-review answer.
    """
    if mode not in BUNDLE_MODES:
        raise ValueError(f"mode must be one of {sorted(BUNDLE_MODES)}")
    errors, counts = check(root)
    if errors:
        raise ValueError("registry does not validate; fix errors before bundling:\n" + "\n".join(errors))
    sources = {row["id"]: row for row in load("sources")}
    included: dict[str, bytes] = {}
    index: list[dict[str, Any]] = []
    withheld: list[dict[str, str]] = []
    for row in load("retrievals"):
        stored = row.get("stored_at") or ""
        terms = sources[row["source"]].get("terms", {})
        if not stored.startswith("research/artifacts/"):
            check_name = row["content_check"]
            if check_name == "skipped_robots_disallow":
                why = "not retrieved: robots.txt disallows automated access"
            elif check_name.startswith("ok") or check_name == "abstract_only":
                why = f"content was read ({check_name}) but no copy was retained locally"
            else:
                why = f"retrieval failed or was blocked ({check_name}); nothing to keep"
            withheld.append({"retrieval": row["id"], "source": row["source"], "reason": f"no artifact retained: {why}"})
            continue
        artifact = root / stored
        if not artifact.exists():
            withheld.append({"retrieval": row["id"], "source": row["source"], "reason": "artifact file missing on this machine"})
            continue
        if mode == "public" and terms.get("redistributable") != "yes":
            withheld.append({"retrieval": row["id"], "source": row["source"], "reason": f"public redistribution not permitted (redistributable={terms.get('redistributable')})"})
            continue
        if mode == "private" and terms.get("local_research") == "no":
            withheld.append({"retrieval": row["id"], "source": row["source"], "reason": "source terms prohibit local research retention"})
            continue
        name = f"artifacts/{artifact.name}"
        included[name] = artifact.read_bytes()
        index.append(
            {
                "path": name,
                "retrieval": row["id"],
                "source": row["source"],
                "requested_url": row["requested_url"],
                "retrieved_at": row["retrieved_at"],
                "sha256": row.get("sha256"),
                "bytes": len(included[name]),
                "redistributable": terms.get("redistributable"),
                "external_ai_review": terms.get("external_ai_review", "unknown"),
            }
        )

    files: dict[str, bytes] = {}
    for name in ("sources", "claims", "retrievals", "history", "models"):
        path = EVIDENCE / f"{name}.jsonl"
        files[f"{name}.jsonl"] = path.read_bytes() if path.exists() else b""
    files.update(included)
    manifest: dict[str, Any] = {
        "format": "genomics-caddy-evidence-bundle/2",
        "mode": mode,
        "counts": counts,
        "artifacts_included": sorted(item["path"] for item in index),
        "artifacts_index": sorted(index, key=lambda item: item["path"]),
        "artifacts_withheld": withheld,
    }
    if mode == "private":
        manifest["notice"] = (
            "Private research bundle. Not for redistribution, publication, application builds or release "
            "assets. Check each artifact's external_ai_review before uploading it to a third-party service."
        )
    files["manifest.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    sums = "".join(f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in sorted(files.items()))
    files["SHA256SUMS"] = sums.encode()

    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in sorted(files.items()):
            archive.writestr(name, data)
    return withheld


def is_git_ignored(path: Path, root: Path = ROOT) -> bool:
    try:
        result = subprocess.run(["git", "check-ignore", "-q", str(path)], cwd=root, check=False)
    except OSError:
        return False
    return result.returncode == 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("check", help="validate the registry and any retained artifacts")
    bundle_parser = sub.add_parser("bundle", help="write a zip of the registry (public or private mode)")
    bundle_parser.add_argument("destination", type=Path)
    bundle_parser.add_argument("--mode", choices=sorted(BUNDLE_MODES), default="public")
    args = parser.parse_args(argv)

    if args.command == "check":
        errors, counts = check()
        errors.extend(history_not_rewritten())
        print(json.dumps(counts, sort_keys=True))
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1 if errors else 0
    destination = args.destination.resolve()
    if args.mode == "private" and not is_git_ignored(destination):
        print(f"ERROR: refusing to write a private bundle to {destination}: path is not git-ignored", file=sys.stderr)
        return 1
    try:
        withheld = bundle(destination, mode=args.mode)
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(f"wrote {destination} ({args.mode}); artifacts withheld: {len(withheld)}")
    for item in withheld:
        print(f"  withheld {item['retrieval']} ({item['source']}): {item['reason']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
