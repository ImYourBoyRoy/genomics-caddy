#!/usr/bin/env python3
# ./scripts/backfill_allele_sets.py
"""
Backfill forward-strand allele sets for curated SNP markers from NCBI dbSNP.

Why: a matchable SNP may only contribute to a personal result when its
forward-strand allele set is known (see AGENTS.md). Most curated markers had no
set, so the engine could not score them. This script supplies the set from the
same source the existing entries cite, and in the same pass audits each marker's
effect allele against it.

Privacy: it sends only public rsIDs to NCBI. It never reads a user profile.

Usage:
  python scripts/backfill_allele_sets.py fetch --cache PATH   # query NCBI (resumable)
  python scripts/backfill_allele_sets.py plan  --cache PATH   # classify, change nothing
  python scripts/backfill_allele_sets.py apply --cache PATH   # edit packs and mirrors (verified + reverse_notation)
  python scripts/backfill_allele_sets.py audit --cache PATH   # check every existing set against dbSNP

The allele set is the reference base plus every single-base alternate whose global
frequency is at least MIN_ALLELE_FREQUENCY. dbSNP lists every base anyone ever submitted
(often all four), which would let any genotype pass and hide strand flips, so a set built
from observed alleles is the useful one.

A marker whose effect allele (in forward notation) is itself 90% or more common is refused:
a named rare variant (a star allele, a stop-gain) cannot have an effect allele that nearly
everyone carries, so the curated allele is the reference base by mistake. Scoring it would
turn a normal genotype into a false "two copies" result. It stays unscored for a curator.

Classification per marker ("verified" and "reverse_notation" are written):
  verified           effect allele is in the forward set
  reverse_notation   effect allele is not in the set but its complement is: the curated
                     allele is written on the opposite strand (for example transcript
                     orientation). The engine counts its forward-strand complement.
  common_effect_allele  the effect allele is at least COMMON_EFFECT_ALLELE_FREQUENCY common: refused
  rare_or_unlisted   the effect allele is too rare to appear in the set, or is not listed
  no_snv_data        no usable single-base placement or no frequency data
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACK_DIR = ROOT / "src" / "lib" / "marker-packs"
MIRROR_DIR = ROOT / "src-tauri" / "App" / "Data" / "marker-packs"
NCBI_URL = "https://api.ncbi.nlm.nih.gov/variation/v0/refsnp/{number}"
BASES = ("A", "C", "G", "T")
COMPLEMENT = {"A": "T", "C": "G", "G": "C", "T": "A"}
RSID = re.compile(r"^rs(\d+)$")
# NCBI allows 3 requests per second without an API key; stay under it.
REQUEST_INTERVAL_SECONDS = 0.4
# An allele must be at least this common (globally) to belong to the expected set.
MIN_ALLELE_FREQUENCY = 0.001
# An effect allele this common is almost certainly the reference base entered by mistake.
COMMON_EFFECT_ALLELE_FREQUENCY = 0.90
STUDY_PREFERENCE = ("GnomAD_genomes", "ALFA", "1000Genomes")
# Markers named for a specific rare variant (a star allele, a stop-gain, a named missense) whose
# curated effect allele was the reference base or a coding-strand letter that the set check cannot
# tell apart from the forward strand. The curator-confirmed forward-strand variant allele is set
# here and must be the rare allele in dbSNP, or `apply` refuses. GWAS tag loci are deliberately
# absent: their risk allele comes from the study, not from rarity.
CURATED_FORWARD_EFFECT_ALLELES = {
    "rs28371686": "G",  # CYP2C9*5 (p.Asp360Glu)
    "rs28371685": "T",  # CYP2C9*11 (p.Arg335Trp)
    "rs10509681": "C",  # CYP2C8*3 component (K399R)
    "rs1058930": "C",  # CYP2C8*4 (p.Ile264Met)
    "rs1801272": "T",  # CYP2A6*2 (p.Leu160His); gene is on the reverse strand
    "rs11571833": "T",  # BRCA2 p.Lys3326Ter
    "rs17580": "A",  # SERPINA1 PI*S (p.Glu264Val); gene is on the reverse strand
    "rs1799807": "C",  # BCHE atypical variant (p.Asp70Gly); gene is on the reverse strand
    "rs1800440": "C",  # CYP1B1 p.Asn453Ser; gene is on the reverse strand
}


def complement(base: str) -> str:
    return COMPLEMENT[base]


def snp_variant_types() -> set[str]:
    """Types the engine scores as SNP allele counts, read from the shared registry."""
    registry = json.loads((PACK_DIR / "callability_rules.json").read_text(encoding="utf-8"))["variant_type_registry"]
    return {name.lower() for name, policy in registry.items() if policy.get("scoring_policy") == "snp_allele_count"}


def is_candidate(marker: dict, scoring_types: set[str]) -> bool:
    variant_type = (marker.get("variant_type") or "snp").strip().lower()
    effect = str(marker.get("effect_allele") or "").strip().upper()
    return (
        variant_type in scoring_types
        and bool(RSID.match(str(marker.get("rsid") or "")))
        and effect in BASES
        and not marker.get("expected_plus_alleles")
    )


def allele_frequencies(refsnp: dict) -> dict[str, float] | None:
    """Global single-base allele frequencies from the most preferred study that has them."""
    snapshot = refsnp.get("primary_snapshot_data")
    if not snapshot:
        return None
    best: dict[str, dict[str, tuple[int, float]]] = {}
    for annotation in snapshot.get("allele_annotations", []):
        for entry in annotation.get("frequency", []):
            study = entry.get("study_name")
            base = entry.get("observation", {}).get("inserted_sequence")
            total = entry.get("total_count") or 0
            if study not in STUDY_PREFERENCE or base not in BASES or total <= 0:
                continue
            bucket = best.setdefault(study, {})
            known = bucket.get(base)
            if known is None or total > known[0]:  # the largest cohort wins
                bucket[base] = (total, entry["allele_count"] / total)
    for study in STUDY_PREFERENCE:
        if best.get(study):
            return {base: round(value[1], 6) for base, value in sorted(best[study].items())}
    return None


def parse_forward_alleles(refsnp: dict) -> list[str] | None:
    """
    Reference base first, then each single-base alternate at least MIN_ALLELE_FREQUENCY common,
    on the GRCh38 forward strand. None when dbSNP has no usable placement or no frequency data.
    """
    snapshot = refsnp.get("primary_snapshot_data")
    frequencies = allele_frequencies(refsnp)
    if not snapshot or frequencies is None:
        return None  # merged, withdrawn, or no population data
    for placement in snapshot.get("placements_with_allele", []):
        seq_id = placement.get("seq_id", "")
        assemblies = [
            trait.get("assembly_name", "")
            for trait in placement.get("placement_annot", {}).get("seq_id_traits_by_assembly", [])
        ]
        if not seq_id.startswith("NC_0000") or not any(name.startswith("GRCh38") for name in assemblies):
            continue
        reference: str | None = None
        alternates: list[str] = []
        for allele in placement.get("alleles", []):
            spdi = allele.get("allele", {}).get("spdi")
            if not spdi:
                continue
            deleted, inserted = spdi.get("deleted_sequence", ""), spdi.get("inserted_sequence", "")
            if len(deleted) != 1 or deleted not in BASES:
                return None  # not a single-base reference: leave the marker unscored
            reference = deleted
            if len(inserted) == 1 and inserted in BASES and inserted != deleted and inserted not in alternates:
                alternates.append(inserted)
        if reference is None:
            return None
        common = [base for base in alternates if frequencies.get(base, 0.0) >= MIN_ALLELE_FREQUENCY]
        return [reference, *common] if common else None
    return None


def classify(effect: str, alleles: list[str] | None, frequencies: dict[str, float] | None = None) -> str:
    if not alleles:
        return "no_snv_data"
    if effect in alleles:
        kind, forward = "verified", effect
    elif complement(effect) in alleles:
        kind, forward = "reverse_notation", complement(effect)
    else:
        return "rare_or_unlisted"
    if frequencies is not None and frequencies.get(forward, 0.0) >= COMMON_EFFECT_ALLELE_FREQUENCY:
        return "common_effect_allele"
    return kind


def provenance(rsid: str, effect: str, kind: str = "verified") -> str:
    base = f"NCBI dbSNP {rsid} GRCh38.p14 forward alleles (global frequency >= {MIN_ALLELE_FREQUENCY:g})"
    if kind == "reverse_notation":
        return (
            f"{base}; the curated effect allele {effect} is written on the opposite strand, "
            f"so the forward-strand allele counted is {complement(effect)}"
        )
    return f"{base}; {effect} is the curated effect allele"


def fetch_one(rsid: str, retries: int = 3) -> dict:
    url = NCBI_URL.format(number=RSID.match(rsid).group(1))  # type: ignore[union-attr]
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(url, timeout=30) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return {"error": "not_found"}
            time.sleep(2 * (attempt + 1))
        except (urllib.error.URLError, TimeoutError):
            time.sleep(2 * (attempt + 1))
    return {"error": "unavailable"}


def manifest_pack_ids() -> list[str]:
    return [pack["id"] for pack in json.loads((PACK_DIR / "manifest.json").read_text(encoding="utf-8"))["packs"]]


def candidate_rsids() -> list[str]:
    scoring = snp_variant_types()
    found: set[str] = set()
    for pack_id in manifest_pack_ids():
        data = json.loads((PACK_DIR / f"{pack_id}.json").read_text(encoding="utf-8"))
        found.update(m["rsid"] for m in data["markers"] if is_candidate(m, scoring))
    return sorted(found, key=lambda value: int(value[2:]))


def load_cache(path: Path) -> dict[str, dict]:
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}


def command_fetch(args: argparse.Namespace) -> int:
    cache_path = Path(args.cache)
    cache = load_cache(cache_path)
    todo = [rsid for rsid in candidate_rsids() if rsid not in cache or cache[rsid].get("error") == "unavailable"]
    print(f"{len(todo)} rsIDs to fetch ({len(cache)} cached)")
    for index, rsid in enumerate(todo, 1):
        cache[rsid] = fetch_one(rsid)
        if index % 25 == 0 or index == len(todo):
            cache_path.write_text(json.dumps(cache), encoding="utf-8")
            print(f"  {index}/{len(todo)}", flush=True)
        time.sleep(REQUEST_INTERVAL_SECONDS)
    return 0


def plan_markers(cache: dict[str, dict]) -> tuple[Counter, dict[str, list[str]]]:
    scoring = snp_variant_types()
    counts: Counter = Counter()
    by_class: dict[str, list[str]] = {}
    for pack_id in manifest_pack_ids():
        data = json.loads((PACK_DIR / f"{pack_id}.json").read_text(encoding="utf-8"))
        for marker in data["markers"]:
            if not is_candidate(marker, scoring):
                continue
            rsid, effect = marker["rsid"], marker["effect_allele"].strip().upper()
            alleles = parse_forward_alleles(cache.get(rsid, {}))
            kind = classify(effect, alleles, allele_frequencies(cache.get(rsid, {})))
            counts[kind] += 1
            by_class.setdefault(kind, []).append(f"{pack_id}:{rsid}")
    return counts, by_class


def command_plan(args: argparse.Namespace) -> int:
    counts, by_class = plan_markers(load_cache(Path(args.cache)))
    print("marker classification:", dict(counts))
    if args.report:
        Path(args.report).write_text(json.dumps(by_class, indent=1), encoding="utf-8")
    return 0


def insertion_for(marker_text_indent: str, rsid: str, effect: str, alleles: list[str], kind: str = "verified") -> str:
    pad, inner = marker_text_indent, marker_text_indent + "  "
    lines = [f'{pad}"source_build": "GRCh38",', f'{pad}"expected_plus_alleles": [']
    lines += [f'{inner}"{base}"' + ("," if i < len(alleles) - 1 else "") for i, base in enumerate(alleles)]
    lines += [
        f"{pad}],",
        f'{pad}"allele_orientation_verified": true,',
        f'{pad}"orientation_source": {json.dumps(provenance(rsid, effect, kind), ensure_ascii=False)},',
    ]
    return "\n".join(lines) + "\n"


def marker_spans(text: str) -> list[tuple[int, int]]:
    """
    (start, end) offsets of each object in the top-level "markers" array.

    Scans real JSON structure (strings, escapes, brace depth). Counting `"rsid":` lines instead
    drifts as soon as a marker contains a nested object with its own `rsid`, which once put
    fields on the wrong marker.
    """
    spans: list[tuple[int, int]] = []
    depth = 0
    in_string = False
    escaped = False
    string_start = 0
    pending_key_at_root: str | None = None
    markers_array_depth: int | None = None
    object_start = 0
    i = 0
    while i < len(text):
        char = text[i]
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
                if depth == 1:
                    rest = text[i + 1 :].lstrip()
                    if rest.startswith(":"):
                        pending_key_at_root = text[string_start + 1 : i]
        elif char == '"':
            in_string = True
            string_start = i
        elif char in "{[":
            depth += 1
            if char == "[" and depth == 2 and pending_key_at_root == "markers":
                markers_array_depth = depth
            elif char == "{" and markers_array_depth is not None and depth == markers_array_depth + 1:
                object_start = i
        elif char in "}]":
            if char == "}" and markers_array_depth is not None and depth == markers_array_depth + 1:
                spans.append((object_start, i + 1))
            if char == "]" and markers_array_depth is not None and depth == markers_array_depth:
                markers_array_depth = None
            depth -= 1
        i += 1
    return spans


def own_variant_type_line_end(object_text: str) -> int:
    """Offset just after the newline that ends the marker's own (depth 1) `"variant_type"` line."""
    depth = 0
    in_string = False
    escaped = False
    string_start = 0
    i = 0
    while i < len(object_text):
        char = object_text[i]
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
                if depth == 1 and object_text[string_start + 1 : i] == "variant_type" and object_text[i + 1 :].lstrip().startswith(":"):
                    newline = object_text.index("\n", i)
                    if not object_text[:newline].rstrip().endswith(","):
                        raise ValueError("variant_type must not be the last property when inserting fields after it")
                    return newline + 1
        elif char == '"':
            in_string = True
            string_start = i
        elif char in "{[":
            depth += 1
        elif char in "}]":
            depth -= 1
        i += 1
    raise ValueError("marker has no variant_type property")


def apply_to_text(text: str, edits: dict[int, tuple[str, str, list[str], str]]) -> str:
    """
    Insert fields after each selected marker's own `"variant_type"` line, in the packs' style.
    `edits` maps a marker's index in the "markers" array to (rsid, effect, alleles, classification).
    Each target is re-read as JSON and its rsid must match, so a misplaced edit raises.
    """
    spans = marker_spans(text)
    for index in sorted(edits, reverse=True):  # back to front so earlier offsets stay valid
        rsid, effect, alleles, kind = edits[index]
        start, end = spans[index]
        object_text = text[start:end]
        if json.loads(object_text).get("rsid") != rsid:
            raise ValueError(f"marker {index} is not {rsid}; refusing to edit the wrong marker")
        line_end = own_variant_type_line_end(object_text)
        line_start = object_text.rindex("\n", 0, line_end - 1) + 1
        line = object_text[line_start:line_end]
        indent = line[: len(line) - len(line.lstrip())]
        insertion = insertion_for(indent, rsid, effect, alleles, kind)
        text = text[: start + line_end] + insertion + text[start + line_end :]
    return text


def verify_edits(before: str, after: str, edits: dict[int, tuple[str, str, list[str], str]]) -> None:
    """Every edited marker gained exactly the intended fields; every other marker is unchanged."""
    old_markers = json.loads(before)["markers"]
    new_markers = json.loads(after)["markers"]
    if len(old_markers) != len(new_markers):
        raise ValueError("marker count changed")
    added_keys = {"source_build", "expected_plus_alleles", "allele_orientation_verified", "orientation_source"}
    for index, (old, new) in enumerate(zip(old_markers, new_markers)):
        if index in edits:
            rsid, _effect, alleles, _kind = edits[index]
            stripped = {key: value for key, value in new.items() if key not in added_keys}
            if stripped != {key: value for key, value in old.items() if key not in added_keys}:
                raise ValueError(f"{rsid}: existing fields changed")
            if new.get("rsid") != rsid or new.get("expected_plus_alleles") != alleles:
                raise ValueError(f"{rsid}: wrong fields written")
            if rsid not in new.get("orientation_source", ""):
                raise ValueError(f"{rsid}: provenance names a different variant")
        elif new != old:
            raise ValueError(f"marker {index} ({old.get('rsid')}) changed but was not selected")


EFFECT_ALLELE_LINE = re.compile(r'("effect_allele"\s*:\s*)"[^"\n]*"')


def apply_curated_effect_alleles(text: str, cache: dict[str, dict]) -> tuple[str, int]:
    """Rewrite effect_allele for CURATED_FORWARD_EFFECT_ALLELES, after checking dbSNP says it is the rare allele."""
    changed = 0
    for index, (start, end) in reversed(list(enumerate(marker_spans(text)))):
        object_text = text[start:end]
        rsid = json.loads(object_text).get("rsid")
        wanted = CURATED_FORWARD_EFFECT_ALLELES.get(rsid)
        if wanted is None or json.loads(object_text).get("effect_allele") == wanted:
            continue
        record = cache.get(rsid, {})
        alleles = parse_forward_alleles(record)
        frequencies = allele_frequencies(record) or {}
        if not alleles or wanted not in alleles or frequencies.get(wanted, 1.0) >= 0.5:
            raise ValueError(f"{rsid}: curated effect allele {wanted} is not the rare forward allele in dbSNP")
        new_object, count = EFFECT_ALLELE_LINE.subn(lambda match: f'{match.group(1)}"{wanted}"', object_text, count=1)
        if count != 1 or json.loads(new_object).get("rsid") != rsid:
            raise ValueError(f"{rsid}: could not rewrite effect_allele safely")
        text = text[:start] + new_object + text[end:]
        changed += 1
    return text, changed


def command_apply(args: argparse.Namespace) -> int:
    cache = load_cache(Path(args.cache))
    scoring = snp_variant_types()
    total = 0
    for pack_id in manifest_pack_ids():
        path = PACK_DIR / f"{pack_id}.json"
        raw = path.read_bytes().decode("utf-8")
        newline_crlf = "\r\n" in raw
        text = raw.replace("\r\n", "\n")
        text, curated = apply_curated_effect_alleles(text, cache)
        if curated:
            print(f"  {pack_id}: {curated} curated effect alleles rewritten")
            path.write_bytes((text.replace("\n", "\r\n") if newline_crlf else text).encode("utf-8"))
        markers = json.loads(text)["markers"]
        edits: dict[int, tuple[str, str, list[str], str]] = {}
        for index, marker in enumerate(markers):
            if not is_candidate(marker, scoring):
                continue
            effect = marker["effect_allele"].strip().upper()
            alleles = parse_forward_alleles(cache.get(marker["rsid"], {}))
            kind = classify(effect, alleles, allele_frequencies(cache.get(marker["rsid"], {})))
            if kind in ("verified", "reverse_notation"):
                edits[index] = (marker["rsid"], effect, alleles, kind)  # type: ignore[assignment]
        if not edits:
            continue
        new_text = apply_to_text(text, edits)
        verify_edits(text, new_text, edits)  # raises on any misplaced or unintended change
        if newline_crlf:
            new_text = new_text.replace("\n", "\r\n")
        path.write_bytes(new_text.encode("utf-8"))
        mirror = MIRROR_DIR / f"{pack_id}.json"
        if mirror.is_file():
            shutil.copyfile(path, mirror)
        total += len(edits)
        print(f"  {pack_id}: {len(edits)} markers")
    print(f"backfilled {total} markers")
    return 0


def command_audit(args: argparse.Namespace) -> int:
    """Check every marker that has an allele set (hand-curated or backfilled) against dbSNP."""
    cache_path = Path(args.cache)
    cache = load_cache(cache_path)
    scoring = snp_variant_types()
    targets: list[tuple[str, str, dict]] = []
    for pack_id in manifest_pack_ids():
        for marker in json.loads((PACK_DIR / f"{pack_id}.json").read_text(encoding="utf-8"))["markers"]:
            variant_type = (marker.get("variant_type") or "snp").strip().lower()
            if marker.get("expected_plus_alleles") and variant_type in scoring and RSID.match(str(marker["rsid"])):
                targets.append((pack_id, marker["rsid"], marker))
    missing = sorted({rsid for _p, rsid, _m in targets if rsid not in cache}, key=lambda value: int(value[2:]))
    print(f"{len(targets)} markers with allele sets; fetching {len(missing)} not yet cached")
    for index, rsid in enumerate(missing, 1):
        cache[rsid] = fetch_one(rsid)
        time.sleep(REQUEST_INTERVAL_SECONDS)
    if missing:
        cache_path.write_text(json.dumps(cache), encoding="utf-8")
    problems: Counter = Counter()
    for pack_id, rsid, marker in targets:
        effect = marker["effect_allele"].strip().upper()
        record = cache.get(rsid, {})
        frequencies = allele_frequencies(record)
        alleles = parse_forward_alleles(record)
        if alleles is None:
            problems["no_dbsnp_data"] += 1
            continue
        kind = classify(effect, alleles, frequencies)
        problems[kind] += 1
        if kind in ("common_effect_allele", "rare_or_unlisted"):
            print(f"  REVIEW {kind}: {pack_id}:{rsid} {marker.get('gene')} {marker.get('variant_name', '')[:40]}")
    print("audit result:", dict(problems))
    return 0


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    for name, func in (("fetch", command_fetch), ("plan", command_plan), ("apply", command_apply), ("audit", command_audit)):
        item = sub.add_parser(name)
        item.add_argument("--cache", required=True, help="JSON cache of NCBI responses (keep outside the repo)")
        if name == "plan":
            item.add_argument("--report", help="write rsIDs per class to this JSON file")
        item.set_defaults(func=func)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
