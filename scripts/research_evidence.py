#!/usr/bin/env python3
"""Validate and bundle the research evidence registry (stdlib only, no network).

The registry lives in research/evidence/*.jsonl:
  sources.jsonl     what a document is, its identifiers and its redistribution terms
  claims.jsonl      one extracted fact per line, where it came from, how it was verified
  retrievals.jsonl  receipts for each fetch (method, status, hash, content check)

Retrieved artifacts live in research/artifacts/ (git-ignored, never committed).

Usage:
  python3 scripts/research_evidence.py check
  python3 scripts/research_evidence.py bundle research/evidence_bundle.zip

This tool reads only the registry and local artifacts. It never contacts the
network and never reads genotype or sample files.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
EVIDENCE = ROOT / "research" / "evidence"

SOURCE_KINDS = {"paper", "regulatory", "vendor_doc", "database", "manifest"}
REDISTRIBUTABLE = {"yes", "no", "unknown"}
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
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SHA = re.compile(r"^[0-9a-f]{64}$")
RSID = re.compile(r"^rs\d+$")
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

    counts = {"sources": len(sources), "claims": len(claims), "retrievals": len(retrievals)}
    for level in sorted(VERIFICATION):
        counts[f"claims_{level}"] = sum(1 for row in claims if row.get("verification") == level)
    return errors, counts


def bundle(destination: Path, root: Path = ROOT) -> list[str]:
    """Write a portable bundle. Artifacts are included only when the source terms allow it."""
    errors, counts = check(root)
    if errors:
        raise ValueError("registry does not validate; fix errors before bundling:\n" + "\n".join(errors))
    sources = {row["id"]: row for row in load("sources")}
    included: dict[str, bytes] = {}
    skipped: list[str] = []
    for row in load("retrievals"):
        stored = row.get("stored_at") or ""
        if not stored.startswith("research/artifacts/"):
            continue
        artifact = root / stored
        terms = sources[row["source"]].get("terms", {})
        if terms.get("redistributable") == "yes" and artifact.exists():
            included[f"artifacts/{artifact.name}"] = artifact.read_bytes()
        elif artifact.exists():
            skipped.append(row["id"])

    files: dict[str, bytes] = {}
    for name in ("sources", "claims", "retrievals"):
        files[f"{name}.jsonl"] = (EVIDENCE / f"{name}.jsonl").read_bytes()
    files.update(included)
    manifest = {
        "format": "genomics-caddy-evidence-bundle/1",
        "counts": counts,
        "artifacts_included": sorted(included),
        "artifacts_withheld_for_terms": sorted(skipped),
    }
    files["manifest.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    sums = "".join(f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in sorted(files.items()))
    files["SHA256SUMS"] = sums.encode()

    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in sorted(files.items()):
            archive.writestr(name, data)
    return skipped


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("check", help="validate the registry and any retained artifacts")
    bundle_parser = sub.add_parser("bundle", help="write a portable zip of the registry")
    bundle_parser.add_argument("destination", type=Path)
    args = parser.parse_args(argv)

    if args.command == "check":
        errors, counts = check()
        print(json.dumps(counts, sort_keys=True))
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1 if errors else 0
    try:
        skipped = bundle(args.destination)
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(f"wrote {args.destination}; artifacts withheld for terms: {len(skipped)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
