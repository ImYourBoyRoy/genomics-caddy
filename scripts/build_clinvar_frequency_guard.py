#!/usr/bin/env python3
# ./scripts/build_clinvar_frequency_guard.py
"""
Build the ClinVar population-frequency guard from ClinVar's public GRCh37 VCF.

Why: matching a genotype to a ClinVar "pathogenic" row by rsID and alternate base is not
enough. Three failure modes were found on real profiles:
  1. The reference genome carries the rare allele (for example Factor V Leiden), so ClinVar's
     "alternate" base is the common, harmless one and nearly everyone matches.
  2. Rows whose reference equals the alternate base match any homozygous person.
  3. Ultra-rare variants called homozygous on a consumer array are almost always assay
     artifacts, not real carriage.
The report engine reads this resource to avoid all three.

Sources, both from the VCF:
  * Allele frequencies (AF_EXAC from ExAC, AF_TGP from 1000 Genomes, AF_ESP from the NHLBI
    Exome Sequencing Project). The largest available value is the global frequency of the ALT
    allele. A variant with none of the three has no entry, which the engine treats as "frequency
    not checked".
  * Records whose ALT is "." mean ClinVar's variant IS the reference allele (the reference genome
    carries it). These are listed under "reference_is_variant" so the engine counts the REF base,
    not the harmless base the summary table uses as a stand-in alternate.

Privacy: this script reads only the public VCF. It never touches a user profile.

Usage:
  curl -O https://ftp.ncbi.nlm.nih.gov/pub/clinvar/vcf_GRCh37/clinvar.vcf.gz
  python scripts/build_clinvar_frequency_guard.py --clinvar-vcf clinvar.vcf.gz
Output: src/lib/marker-packs/clinvar_frequency_guard.json
  {"variants": {"rs137854557": [["A", "G", 2e-05]]},   # [REF, ALT, global ALT allele frequency]
   "reference_is_variant": {"rs6025": ["T"]}}           # the REF base is the variant allele
"""
from __future__ import annotations

import argparse
import gzip
import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT / "src" / "lib" / "marker-packs" / "clinvar_frequency_guard.json"
BASES = ("A", "C", "G", "T")
AF_FIELDS = ("AF_EXAC", "AF_TGP", "AF_ESP")
# Anything the report scan can present as a condition record; benign and uncertain-only rows are skipped.
RELEVANT_CLASSIFICATION = re.compile(r"athogenic|risk_factor|drug_response|association|protective|affects", re.IGNORECASE)
EXCLUDED_ONLY = re.compile(r"^(benign|likely_benign|uncertain_significance|conflicting[^|]*)(/(benign|likely_benign))*$", re.IGNORECASE)


def parse_info(info: str) -> dict[str, str]:
    fields: dict[str, str] = {}
    for item in info.split(";"):
        key, _, value = item.partition("=")
        fields[key] = value
    return fields


def alt_frequency(info: dict[str, str]) -> float | None:
    """Largest ALT allele frequency among the cohorts that report one."""
    values: list[float] = []
    for name in AF_FIELDS:
        raw = info.get(name)
        if raw:
            try:
                values.append(float(raw.split(",")[0]))
            except ValueError:
                continue
    return max(values) if values else None


def entry_from_line(line: str) -> tuple[str, str, str, float] | None:
    """(rsid, ref, alt, alt frequency) for a relevant single-base ClinVar record with a frequency."""
    if line.startswith("#"):
        return None
    columns = line.rstrip("\n").split("\t")
    if len(columns) < 8:
        return None
    reference, alternate = columns[3], columns[4]
    if reference not in BASES or alternate not in BASES or reference == alternate:
        return None
    info = parse_info(columns[7])
    classification = info.get("CLNSIG", "")
    if not RELEVANT_CLASSIFICATION.search(classification) or EXCLUDED_ONLY.match(classification):
        return None
    frequency = alt_frequency(info)
    rs = info.get("RS", "").split("|")[0].strip()
    if frequency is None or not rs.isdigit():
        return None
    return f"rs{rs}", reference, alternate, round(frequency, 6)


def reference_variant_from_line(line: str) -> tuple[str, str] | None:
    """(rsid, ref) when ClinVar's variant is the reference allele itself (ALT is ".")."""
    if line.startswith("#"):
        return None
    columns = line.rstrip("\n").split("\t")
    if len(columns) < 8 or columns[4] != "." or columns[3] not in BASES:
        return None
    rs = parse_info(columns[7]).get("RS", "").split("|")[0].strip()
    return (f"rs{rs}", columns[3]) if rs.isdigit() else None


def build(vcf_path: Path) -> tuple[dict[str, list[list]], dict[str, list[str]]]:
    variants: dict[str, list[list]] = {}
    reference_variants: dict[str, list[str]] = {}
    opener = gzip.open if vcf_path.suffix == ".gz" else open
    with opener(vcf_path, "rt", encoding="utf-8", errors="replace") as handle:  # type: ignore[operator]
        for line in handle:
            ref_entry = reference_variant_from_line(line)
            if ref_entry is not None:
                bases = reference_variants.setdefault(ref_entry[0], [])
                if ref_entry[1] not in bases:
                    bases.append(ref_entry[1])
                continue
            entry = entry_from_line(line)
            if entry is None:
                continue
            rsid, reference, alternate, frequency = entry
            records = variants.setdefault(rsid, [])
            if not any(item[0] == reference and item[1] == alternate for item in records):
                records.append([reference, alternate, frequency])
    return variants, reference_variants


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--clinvar-vcf", type=Path, required=True, help="ClinVar GRCh37 VCF (clinvar.vcf.gz)")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument(
        "--source-release",
        help="Exact ClinVar VCF release filename used (defaults to the input filename)",
    )
    args = parser.parse_args(argv)

    variants, reference_variants = build(args.clinvar_vcf)
    source_release = args.source_release or args.clinvar_vcf.name
    release_date_match = re.search(r"(\d{4})(\d{2})(\d{2})", source_release)
    source_release_date = (
        f"{release_date_match.group(1)}-{release_date_match.group(2)}-{release_date_match.group(3)}"
        if release_date_match
        else None
    )
    document = {
        "name": "ClinVar population-frequency guard",
        "version": "2.1.0",
        "last_updated": date.today().isoformat(),
        "purpose": (
            "Global ALT allele frequencies for ClinVar single-base variants that can appear as condition "
            "records. Used to reject reference-carries-the-rare-allele rows, reject ref==alt rows, and "
            "refuse to present an implausible homozygous rare call as relevant. Absence means the "
            "frequency was not checked."
        ),
        "source": "ClinVar GRCh37 VCF INFO: largest of AF_EXAC (ExAC), AF_TGP (1000 Genomes), AF_ESP (NHLBI ESP)",
        "source_release": source_release,
        "source_release_date": source_release_date,
        "source_url": f"https://ftp.ncbi.nlm.nih.gov/pub/clinvar/vcf_GRCh37/{source_release}",
        "entry_format": "variants: [REF, ALT, global ALT allele frequency]; reference_is_variant: [REF bases that are the variant]",
        "variants": {rsid: variants[rsid] for rsid in sorted(variants, key=lambda value: int(value[2:]))},
        "reference_is_variant": {
            rsid: sorted(reference_variants[rsid]) for rsid in sorted(reference_variants, key=lambda value: int(value[2:]))
        },
    }
    args.out.write_text(json.dumps(document, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        f"wrote {len(document['variants'])} rsIDs with frequencies and "
        f"{len(document['reference_is_variant'])} reference-is-variant rsIDs to {args.out} "
        f"({args.out.stat().st_size / 1e6:.2f} MB)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
