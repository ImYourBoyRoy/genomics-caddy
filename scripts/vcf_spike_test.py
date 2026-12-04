#!/usr/bin/env python3
# ./scripts/vcf_spike_test.py
"""
Spike-in test for sequencing (VCF) import: plant known ClinVar pathogenic variants in a public genome and check the
production scan finds them.

Everything here uses PUBLIC data only (ClinVar and ClinGen files already downloaded by the app, plus a public VCF
such as the Genome in a Bottle HG001 GRCh38 benchmark). Never point it at a private genome.

  prepare  Writes, into --out: a filtered ClinVar variant summary (GRCh38 pathogenic-class rows plus 20 benign
           controls), a filtered submission summary, the ClinGen CSV, `spike.vcf` (planted pathogenic variants of
           several types, some with no rsID, some in non-minimal form; wrong-allele decoys; benign controls) and
           `truth.tsv` / `native_hg001.tsv` (the answer key).
  score    Reads the ignored Rust test's output log and prints recall, false positives and the gene screen.

Run the Rust side on the Linux builder (never locally):
  GENOMICS_SPIKE_DIR=<out> GENOMICS_VCF_BENCH=<base vcf.gz> \\
    cargo test --release --lib spike_in_against_a_real_clinvar_index -- --ignored --nocapture > run.log
then:  python scripts/vcf_spike_test.py score --out <out> --log run.log
"""
from __future__ import annotations

import argparse
import gzip
import random
import shutil
from collections import Counter, defaultdict
from pathlib import Path

GOOD_REVIEW = {"criteria provided, multiple submitters, no conflicts", "reviewed by expert panel", "practice guideline"}
PLP = {"Pathogenic", "Likely pathogenic", "Pathogenic/Likely pathogenic"}
CHROMS = {str(n) for n in range(1, 23)} | {"X"}
NAMED = {"SYNGAP1": 4, "SCN2A": 3, "CHD8": 2, "SHANK3": 2, "STXBP1": 2, "ARID1B": 2, "MECP2": 2,
         "BRCA1": 2, "BRCA2": 2, "TSC2": 2, "CFTR": 2, "HBB": 1, "ANKRD11": 2, "SCN1A": 2}



def normalize(pos, ref, alt):
    """Same trimming as vcf.rs normalize_variant."""
    while len(ref) > 1 and len(alt) > 1 and ref[-1] == alt[-1]:
        ref, alt = ref[:-1], alt[:-1]
    while len(ref) > 1 and len(alt) > 1 and ref[0] == alt[0]:
        ref, alt, pos = ref[1:], alt[1:], pos + 1
    return pos, ref, alt


def kind(ref, alt):
    if len(ref) == 1 and len(alt) == 1:
        return "snv"
    if len(ref) > len(alt):
        return "deletion"
    if len(alt) > len(ref):
        return "insertion"
    return "mnv"




def prepare(raw: Path, base: Path, out: Path) -> None:
    """`raw` is the app's raw_downloads folder (with clinvar/ and clingen/ inside)."""
    random.seed(20261203)
    out.mkdir(parents=True, exist_ok=True)
    # ---- pass 1: filter ClinVar variant_summary to GRCh38 pathogenic-class rows, collect candidate pools ----------------
    kept_lines, loci = [], defaultdict(list)
    plp_pool, benign_pool = [], []
    with gzip.open(raw / "clinvar/variant_summary.txt.gz", "rt") as handle:
        header = handle.readline()
        cols = header.rstrip("\n").split("\t")
        ix = {name: i for i, name in enumerate(cols)}
        for line in handle:
            p = line.rstrip("\n").split("\t")
            if len(p) < len(cols) or p[ix["Assembly"]] != "GRCh38":
                continue
            sig, chrom = p[ix["ClinicalSignificance"]], p[ix["Chromosome"]]
            pos, ref, alt = p[ix["PositionVCF"]], p[ix["ReferenceAlleleVCF"]], p[ix["AlternateAlleleVCF"]]
            usable = pos.isdigit() and ref not in ("na", "") and alt not in ("na", "") and ref.isalpha() and alt.isalpha()
            row = {"vid": p[ix["VariationID"]], "gene": p[ix["GeneSymbol"]], "sig": sig, "chrom": chrom,
                   "pos": int(pos) if pos.isdigit() else 0, "ref": ref.upper(), "alt": alt.upper(),
                   "rs": p[ix["RS# (dbSNP)"]], "review": p[ix["ReviewStatus"]], "origin": p[ix["OriginSimple"]], "line": line}
            if "athogenic" in sig:
                kept_lines.append(line)
                if usable:
                    n = normalize(row["pos"], row["ref"], row["alt"])
                    loci[(chrom.upper(), *n)].append(row["vid"])
                if (usable and sig in PLP and row["review"] in GOOD_REVIEW and row["origin"] == "germline"
                        and chrom in CHROMS and ";" not in row["gene"] and row["gene"]):
                    plp_pool.append(row)
            elif usable and sig in ("Benign", "Likely benign") and row["review"] in GOOD_REVIEW and chrom in CHROMS:
                if len(benign_pool) < 4000 or random.random() < 0.01:
                    benign_pool.append(row)
    print("GRCh38 P/LP-class rows kept:", len(kept_lines), "locus keys:", len(loci), "plp pool:", len(plp_pool))

    # ---- choose spikes ------------------------------------------------------------------------------------------------
    chosen, used = [], set()


    def take(row, label):
        if row["vid"] in used:
            return False
        used.add(row["vid"])
        chosen.append({**row, "label": label})
        return True


    by_gene = defaultdict(list)
    for row in plp_pool:
        by_gene[row["gene"]].append(row)
    for gene, count in NAMED.items():
        pool = by_gene.get(gene, [])
        random.shuffle(pool)
        if gene == "CFTR":
            for row in pool:
                if "Phe508del" in row["line"]:
                    take(row, "named")
                    break
        got = sum(1 for c in chosen if c["gene"] == gene)
        # half of each gene's picks come from variants with no rsID (the path arrays can never read); indels before SNVs
        pool.sort(key=lambda r: (kind(r["ref"], r["alt"]) == "snv"))
        for row in [r for r in pool if r["rs"] == "-1"]:
            if got >= count // 2 + (1 if gene == "SYNGAP1" else 0) + (got if False else 0):
                break
            got += take(row, "named")
        for row in pool:
            if got >= count:
                break
            got += take(row, "named")
        print(f"  {gene}: pool {len(pool)}, chose {sum(1 for c in chosen if c['gene'] == gene)}")

    remaining = [r for r in plp_pool if r["vid"] not in used]
    random.shuffle(remaining)
    quota = {"deletion": 10, "insertion": 8, "snv": 10, "mnv": 2}
    rsless_first = sorted(remaining, key=lambda r: r["rs"] != "-1")
    taken_rsless = 0
    for row in rsless_first:
        k = kind(row["ref"], row["alt"])
        if quota.get(k, 0) > 0 and taken_rsless < 15:
            quota[k] -= 1
            taken_rsless += 1
            take(row, "random")
    for row in remaining:
        k = kind(row["ref"], row["alt"])
        if quota.get(k, 0) > 0:
            quota[k] -= 1
            take(row, "random")

    spikes = chosen
    for i, row in enumerate(spikes):
        row["gt"] = "1/1" if i % 4 == 3 else "0/1"
        row["padded"] = False
    # non-minimal (caller-style) representations: pad some indels with shared trailing bases
    padded = [r for r in spikes if kind(r["ref"], r["alt"]) in ("deletion", "insertion")][:6]
    for row in padded:
        row["padded"] = True
        row["vcf_ref"], row["vcf_alt"] = row["ref"] + "CA", row["alt"] + "CA"
    for row in spikes:
        row.setdefault("vcf_ref", row["ref"])
        row.setdefault("vcf_alt", row["alt"])

    # ---- decoys (wrong alt at a known P/LP SNV) and benign controls ---------------------------------------------------
    decoys = []
    for row in [r for r in spikes if kind(r["ref"], r["alt"]) == "snv"]:
        if len(decoys) >= 8:
            break
        other = next(b for b in "ACGT" if b not in (row["ref"], row["alt"]) and (row["chrom"].upper(), row["pos"], row["ref"], b) not in loci)
        decoys.append({"vid": row["vid"], "gene": row["gene"], "chrom": row["chrom"], "pos": row["pos"], "ref": row["ref"],
                       "vcf_ref": row["ref"], "vcf_alt": other, "gt": "0/1", "label": "decoy", "padded": False})
    random.shuffle(benign_pool)
    controls = []
    for row in benign_pool:
        key = (row["chrom"].upper(), *normalize(row["pos"], row["ref"], row["alt"]))
        if key in loci:
            continue
        controls.append({**row, "vcf_ref": row["ref"], "vcf_alt": row["alt"], "gt": "0/1", "label": "control_benign", "padded": False})
        if len(controls) >= 20:
            break

    # ---- write filtered ClinVar summary (header + P/LP-class rows + the benign controls) ------------------------------
    with gzip.open(out / "variant_summary.txt.gz", "wt") as handle:
        handle.write(header)
        handle.writelines(kept_lines)
        handle.writelines(row["line"] for row in controls)

    # ---- spike VCF and answer key -------------------------------------------------------------------------------------
    with open(out / "spike.vcf", "w") as handle:
        handle.write("##fileformat=VCFv4.2\n##reference=GRCh38\n##contig=<ID=chr1,length=248956422>\n")
        handle.write("#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tSPIKE\n")
        for row in spikes + decoys + controls:
            handle.write(f"chr{row['chrom']}\t{row['pos']}\t.\t{row['vcf_ref']}\t{row['vcf_alt']}\t50\tPASS\t.\tGT\t{row['gt']}\n")
    with open(out / "truth.tsv", "w") as handle:
        handle.write("label\tvariation_id\tgene\tchrom\tpos\ttype\tgt\trsid_less\tpadded\n")
        for row in spikes + decoys + controls:
            k = kind(row["ref"], row.get("alt", row["vcf_alt"]) if row["label"] != "decoy" else row["vcf_alt"])
            handle.write("\t".join([row["label"], row["vid"], row["gene"], row["chrom"], str(row["pos"]), k, row["gt"],
                                    str(row.get("rs", "") in ("-1", "")), str(row["padded"])]) + "\n")
    print("spikes:", len(spikes), "decoys:", len(decoys), "controls:", len(controls),
          "rsID-less spikes:", sum(1 for r in spikes if r["rs"] in ("-1", "")), "padded:", len(padded))

    # ---- oracle: which ClinVar loci does HG001 itself carry? --------------------------------------------------------------
    native = {}
    with gzip.open(base, "rt") as handle:
        for line in handle:
            if line.startswith("#"):
                continue
            p = line.split("\t", 10)
            chrom = p[0][3:] if p[0].startswith("chr") else p[0]
            ref, alts = p[3].upper(), p[4].upper().split(",")
            gt = p[9].split(":")[0].replace("|", "/")
            present = {int(a) for a in gt.split("/") if a.isdigit()}
            for index in present:
                if index == 0 or index > len(alts):
                    continue
                key = (chrom.upper(), *normalize(int(p[1]), ref, alts[index - 1]))
                for vid in loci.get(key, ()):
                    native[vid] = gt
    print("HG001 natively carries", len(native), "ClinVar pathogenic-class loci")
    (out / "native_hg001.tsv").write_text("".join(f"{v}\t{g}\n" for v, g in native.items()))

    # ---- filtered submission summary: only variants the test can touch ---------------------------------------------------
    wanted = {r["vid"] for r in spikes + decoys + controls} | set(native)
    with gzip.open(raw / "clinvar/submission_summary.txt.gz", "rt") as src, gzip.open(out / "submission_summary.txt.gz", "wt") as dst:
        written = 0
        for line in src:
            if line.startswith("#"):
                dst.write(line)
                continue
            if line.split("\t", 1)[0] in wanted:
                dst.write(line)
                written += 1
    print("submission rows kept:", written)
    shutil.copy(raw / "clingen/gene-validity.csv", out / "gene-validity.csv")
    for f in sorted(out.iterdir()):
        print(f.name, f.stat().st_size)


def score(out: Path, log_path: Path) -> None:
    log = log_path.read_text().splitlines()
    rows = [l.rstrip("\n").split("\t") for l in (out / "truth.tsv").read_text().splitlines()]
    cols, rows = rows[0], rows[1:]
    truth = [dict(zip(cols, r)) for r in rows]
    native = {l.split("\t")[0]: l.split("\t")[1] for l in (out / "native_hg001.tsv").read_text().splitlines() if l}

    hits = defaultdict(list)
    screen = []
    for line in log:
        if line.startswith("HIT\t"):
            _, vid, gene, copies, relevance, plaus = line.split("\t")
            hits[vid].append((gene, copies, relevance, plaus))
        elif line.startswith("SCREEN\t"):
            screen.append(line.split("\t")[1:])
        elif line.startswith("SPIKE"):
            print(line[:300])

    spikes = [t for t in truth if t["label"] in ("named", "random")]
    found = [t for t in spikes if t["variation_id"] in hits]
    missed = [t for t in spikes if t["variation_id"] not in hits]
    print(f"\nPLANTED pathogenic variants found: {len(found)}/{len(spikes)}")
    for label in ("named", "random"):
        sub = [t for t in spikes if t["label"] == label]
        print(f"  {label}: {sum(1 for t in sub if t['variation_id'] in hits)}/{len(sub)}")
    for key in ("rsid_less", "padded"):
        sub = [t for t in spikes if t[key] == "True"]
        print(f"  {key}: {sum(1 for t in sub if t['variation_id'] in hits)}/{len(sub)}")
    for kind in ("snv", "deletion", "insertion", "mnv"):
        sub = [t for t in spikes if t["type"] == kind]
        if sub:
            print(f"  {kind}: {sum(1 for t in sub if t['variation_id'] in hits)}/{len(sub)}")
    print("\nMISSED:")
    for t in missed:
        print("  ", t["variation_id"], t["gene"], t["type"], "rsid_less=" + t["rsid_less"], "padded=" + t["padded"], "gt=" + t["gt"])

    copies_wrong = [t for t in found if t["gt"] == "1/1" and all(c[1] != "2" for c in hits[t["variation_id"]])]
    print(f"\nHomozygous planted variants reported with 1 copy: {len(copies_wrong)}")

    decoys = [t for t in truth if t["label"] == "decoy"]
    controls = [t for t in truth if t["label"] == "control_benign"]
    # a decoy shares its variation_id with a real planted variant, so judge decoys by whether that id was reported only
    # through the planted call: report separately the ids reported that were NOT planted as pathogenic
    planted_ids = {t["variation_id"] for t in spikes}
    print(f"Benign controls reported as findings: {sum(1 for t in controls if t['variation_id'] in hits)}/{len(controls)} (want 0)")
    print(f"Decoy (wrong allele) ids also planted correctly: {sum(1 for t in decoys if t['variation_id'] in planted_ids)}/{len(decoys)}")

    unexpected = [v for v in hits if v not in planted_ids and v not in native]
    print(f"\nReported variants that were neither planted nor natively in HG001: {len(unexpected)}")
    for v in unexpected[:20]:
        print("  ", v, hits[v][0])
    nat_found = [v for v in native if v in hits]
    print(f"HG001's own {len(native)} ClinVar pathogenic-class loci: {len(nat_found)} reported (the rest are almost all conflicting-classification entries, which the report mostly does not surface)")
    print("\nRelevance of planted hits:", Counter(h[2] for t in found for h in hits[t["variation_id"]][:1]))
    print("Plausibility of planted hits:", Counter(h[3] for t in found for h in hits[t["variation_id"]][:1]))
    print("\nGene screen (curated genes): gene, status, known, testable, carried, carrier_only")
    for row in screen:
        print("  ", row)



def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    prep = sub.add_parser("prepare")
    prep.add_argument("--raw-downloads", type=Path, required=True, help="the app's Data/raw_downloads folder")
    prep.add_argument("--base-vcf", type=Path, required=True, help="a PUBLIC GRCh38 VCF (.vcf.gz)")
    prep.add_argument("--out", type=Path, required=True)
    sc_parser = sub.add_parser("score")
    sc_parser.add_argument("--out", type=Path, required=True)
    sc_parser.add_argument("--log", type=Path, required=True)
    args = parser.parse_args()
    if args.command == "prepare":
        prepare(args.raw_downloads, args.base_vcf, args.out)
    else:
        score(args.out, args.log)


if __name__ == "__main__":
    main()
