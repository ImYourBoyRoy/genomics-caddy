# ./scripts/test_backfill_allele_sets.py
"""
Tests for the allele-set backfill and the ClinVar frequency-guard builder.
Uses synthetic dbSNP responses and temporary files only. Run: python scripts/test_backfill_allele_sets.py
"""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import backfill_allele_sets as backfill  # noqa: E402
import build_clinvar_frequency_guard as guard  # noqa: E402


def refsnp(reference: str, alternates: list[str], frequencies: dict[str, float] | None, assembly: str = "GRCh38.p14") -> dict:
    allele_annotations = []
    if frequencies is not None:
        allele_annotations = [{
            "frequency": [
                {"study_name": "GnomAD_genomes", "observation": {"inserted_sequence": base},
                 "allele_count": round(value * 1_000_000), "total_count": 1_000_000}
                for base, value in frequencies.items()
            ],
        }]
    return {"primary_snapshot_data": {
        "placements_with_allele": [{
            "seq_id": "NC_000010.11",
            "placement_annot": {"seq_id_traits_by_assembly": [{"assembly_name": assembly}]},
            "alleles": [{"allele": {"spdi": {"deleted_sequence": reference, "inserted_sequence": base}}}
                        for base in [reference, *alternates]],
        }],
        "allele_annotations": allele_annotations,
    }}


class ParseTests(unittest.TestCase):
    def test_only_observed_alleles_enter_the_set(self):
        # dbSNP lists A as an alternate, but nobody carries it.
        site = refsnp("C", ["A", "T"], {"C": 0.98, "T": 0.02, "A": 0.0})
        self.assertEqual(backfill.parse_forward_alleles(site), ["C", "T"])

    def test_sites_without_frequency_data_or_a_placement_are_left_unscored(self):
        self.assertIsNone(backfill.parse_forward_alleles(refsnp("C", ["T"], None)))
        self.assertIsNone(backfill.parse_forward_alleles({"merged_snapshot_data": {"merged_into": ["rs1"]}}))
        self.assertIsNone(backfill.parse_forward_alleles(refsnp("CA", ["C"], {"C": 0.5})))  # not a single base

    def test_the_grch38_placement_is_used(self):
        self.assertIsNone(backfill.parse_forward_alleles(refsnp("C", ["T"], {"C": 0.9, "T": 0.1}, assembly="GRCh37.p13")))


class ClassifyTests(unittest.TestCase):
    def test_each_class(self):
        self.assertEqual(backfill.classify("T", ["C", "T"]), "verified")
        self.assertEqual(backfill.classify("A", ["C", "T"]), "reverse_notation")  # complement T is in the set
        self.assertEqual(backfill.classify("G", ["C", "T"]), "reverse_notation")  # complement C is in the set
        self.assertEqual(backfill.classify("A", ["C", "G"]), "rare_or_unlisted")
        self.assertEqual(backfill.classify("T", None), "no_snv_data")

    def test_an_effect_allele_that_is_nearly_everyone_is_refused(self):
        # CYP2C9*5: the curated effect allele C is the 99.7% common reference base.
        frequencies = {"C": 0.9968, "G": 0.0032}
        self.assertEqual(backfill.classify("C", ["C", "G"], frequencies), "common_effect_allele")
        self.assertEqual(backfill.classify("G", ["C", "G"], frequencies), "verified")
        # The opposite-strand form is judged on its forward-strand complement.
        self.assertEqual(backfill.classify("G", ["C", "T"], {"C": 0.95, "T": 0.05}), "common_effect_allele")
        # A common allele is only refused when frequencies are known.
        self.assertEqual(backfill.classify("C", ["C", "G"]), "verified")

    def test_provenance_names_the_strand_decision(self):
        self.assertIn("is the curated effect allele", backfill.provenance("rs1", "T"))
        reverse = backfill.provenance("rs1", "A", "reverse_notation")
        self.assertIn("opposite strand", reverse)
        self.assertIn("counted is T", reverse)


class CandidateTests(unittest.TestCase):
    types = {"snp", "pharmacogenomic_snp"}

    def test_only_unset_scorable_snps_with_a_single_base_effect_are_candidates(self):
        good = {"rsid": "rs1", "variant_type": "snp", "effect_allele": "A"}
        self.assertTrue(backfill.is_candidate(good, self.types))
        self.assertTrue(backfill.is_candidate({**good, "variant_type": None}, self.types))  # legacy default
        self.assertFalse(backfill.is_candidate({**good, "expected_plus_alleles": ["A", "G"]}, self.types))
        self.assertFalse(backfill.is_candidate({**good, "variant_type": "indel"}, self.types))
        self.assertFalse(backfill.is_candidate({**good, "effect_allele": "AG"}, self.types))
        self.assertFalse(backfill.is_candidate({**good, "rsid": "chr1:100"}, self.types))


PACK = """{
  "name": "Test",
  "markers": [
    {
      "rsid": "rs1",
      "effect_allele": "T",
      "variant_type": "snp",
      "sources": []
    },
    {
      "rsid": "rs2",
      "effect_allele": "A",
      "variant_type": "snp",
      "sources": []
    }
  ]
}
"""


class ApplyTests(unittest.TestCase):
    def test_fields_are_inserted_in_the_packs_style_only_for_selected_markers(self):
        out = backfill.apply_to_text(PACK, {1: ("rs2", "A", ["C", "T"], "reverse_notation")})
        data = json.loads(out)
        self.assertNotIn("expected_plus_alleles", data["markers"][0])
        second = data["markers"][1]
        self.assertEqual(second["expected_plus_alleles"], ["C", "T"])
        self.assertEqual(second["source_build"], "GRCh38")
        self.assertTrue(second["allele_orientation_verified"])
        self.assertIn("opposite strand", second["orientation_source"])
        # Two-space style, one allele per line, exactly like the existing curated entries.
        self.assertIn('      "expected_plus_alleles": [\n        "C",\n        "T"\n      ],\n', out)
        # Everything else is untouched: removing the inserted block restores the original text.
        block = backfill.insertion_for("      ", "rs2", "A", ["C", "T"], "reverse_notation")
        self.assertEqual(out.replace(block, ""), PACK)

    def test_a_marker_with_a_nested_rsid_does_not_shift_later_edits(self):
        # This exact shape once put fields on the wrong marker.
        pack = """{
  "name": "Test",
  "markers": [
    {
      "rsid": "rs1",
      "effect_allele": "T",
      "variant_type": "snp",
      "clinical_semantics": {
        "proxy": {
          "rsid": "rs999",
          "note": "a nested \\"rsid\\": value with a quote"
        }
      },
      "sources": []
    },
    {
      "rsid": "rs2",
      "effect_allele": "A",
      "variant_type": "snp",
      "sources": []
    }
  ]
}
"""
        out = backfill.apply_to_text(pack, {1: ("rs2", "A", ["A", "G"], "verified")})
        markers = json.loads(out)["markers"]
        self.assertNotIn("expected_plus_alleles", markers[0])
        self.assertEqual(markers[1]["expected_plus_alleles"], ["A", "G"])
        self.assertIn("rs2", markers[1]["orientation_source"])
        backfill.verify_edits(pack, out, {1: ("rs2", "A", ["A", "G"], "verified")})

    def test_an_edit_aimed_at_the_wrong_marker_is_refused(self):
        with self.assertRaises(ValueError):
            backfill.apply_to_text(PACK, {0: ("rs2", "A", ["C", "T"], "verified")})  # index 0 is rs1

    def test_verification_catches_an_unintended_change_to_another_marker(self):
        broken = PACK.replace('"effect_allele": "T"', '"effect_allele": "G"', 1)
        with self.assertRaises(ValueError):
            backfill.verify_edits(PACK, broken, {})

    def test_no_edits_leaves_the_text_identical(self):
        self.assertEqual(backfill.apply_to_text(PACK, {}), PACK)


def vcf_line(ref: str, alt: str, info: str) -> str:
    return "\t".join(["1", "100", "1", ref, alt, ".", ".", info]) + "\n"


class GuardBuilderTests(unittest.TestCase):
    def test_a_pathogenic_single_base_record_with_a_frequency_is_kept(self):
        line = vcf_line("A", "G", "CLNSIG=Pathogenic;RS=137854557;AF_EXAC=0.00002;AF_TGP=0.0")
        self.assertEqual(guard.entry_from_line(line), ("rs137854557", "A", "G", 2e-05))

    def test_the_largest_available_frequency_is_used(self):
        line = vcf_line("C", "T", "CLNSIG=Pathogenic/Likely_pathogenic;RS=1;AF_EXAC=0.001;AF_TGP=0.04;AF_ESP=0.02")
        self.assertEqual(guard.entry_from_line(line)[3], 0.04)

    def test_rows_that_cannot_matter_are_skipped(self):
        for line in (
            vcf_line("A", "G", "CLNSIG=Benign;RS=1;AF_EXAC=0.4"),                      # benign only
            vcf_line("A", "G", "CLNSIG=Uncertain_significance;RS=1;AF_EXAC=0.4"),       # uncertain only
            vcf_line("A", "G", "CLNSIG=Pathogenic;RS=1"),                              # no frequency at all
            vcf_line("A", "G", "CLNSIG=Pathogenic;AF_EXAC=0.4"),                       # no rsID
            vcf_line("AT", "A", "CLNSIG=Pathogenic;RS=1;AF_EXAC=0.4"),                 # not a single base
            vcf_line("C", "C", "CLNSIG=Pathogenic;RS=1;AF_EXAC=0.4"),                  # ref equals alt
            "#header line\n",
        ):
            with self.subTest(line=line):
                self.assertIsNone(guard.entry_from_line(line))

    def test_risk_factor_and_drug_response_records_are_kept(self):
        for classification in ("risk_factor", "drug_response", "Pathogenic|risk_factor"):
            with self.subTest(classification=classification):
                self.assertIsNotNone(guard.entry_from_line(vcf_line("A", "G", f"CLNSIG={classification};RS=7;AF_TGP=0.1")))

    def test_a_record_whose_alt_is_dot_marks_the_reference_as_the_variant(self):
        line = vcf_line("T", ".", "CLNSIG=drug_response;RS=6025")
        self.assertEqual(guard.reference_variant_from_line(line), ("rs6025", "T"))
        self.assertIsNone(guard.reference_variant_from_line(vcf_line("T", "C", "RS=6025")))
        self.assertIsNone(guard.reference_variant_from_line(vcf_line("TA", ".", "RS=6025")))

    def test_build_reads_a_whole_file_and_merges_alternates(self):
        with tempfile.TemporaryDirectory() as raw_dir:
            path = Path(raw_dir) / "tiny.vcf"
            path.write_text(
                "##fileformat=VCFv4.1\n"
                + vcf_line("A", "G", "CLNSIG=Pathogenic;RS=10;AF_EXAC=0.01")
                + vcf_line("A", "T", "CLNSIG=Pathogenic;RS=10;AF_EXAC=0.002")
                + vcf_line("A", "G", "CLNSIG=Pathogenic;RS=10;AF_EXAC=0.01")  # duplicate
                + vcf_line("T", ".", "CLNSIG=Pathogenic;RS=6025"),
                encoding="utf-8",
            )
            variants, reference_variants = guard.build(path)
        self.assertEqual(variants, {"rs10": [["A", "G", 0.01], ["A", "T", 0.002]]})
        self.assertEqual(reference_variants, {"rs6025": ["T"]})

    def test_frequencies_for_the_allele_backfill_come_from_the_preferred_study(self):
        site = refsnp("C", ["T"], {"C": 0.983, "T": 0.017})
        self.assertEqual(backfill.allele_frequencies(site), {"C": 0.983, "T": 0.017})
        self.assertIsNone(backfill.allele_frequencies({"merged_snapshot_data": {}}))


class CuratedEffectAlleleTests(unittest.TestCase):
    PACK = (
        '{\n  "markers": [\n    {\n      "rsid": "rs28371686",\n      "effect_allele": "C",\n'
        '      "variant_type": "snp"\n    }\n  ]\n}\n'
    )

    def test_rewrites_the_effect_allele_to_the_rare_forward_variant(self):
        cache = {"rs28371686": refsnp("C", ["G"], {"C": 0.9968, "G": 0.0032})}
        text, changed = backfill.apply_curated_effect_alleles(self.PACK, cache)
        self.assertEqual(changed, 1)
        self.assertEqual(json.loads(text)["markers"][0]["effect_allele"], "G")

    def test_refuses_an_allele_that_is_not_rare_in_dbsnp(self):
        cache = {"rs28371686": refsnp("C", ["G"], {"C": 0.4, "G": 0.6})}
        with self.assertRaises(ValueError):
            backfill.apply_curated_effect_alleles(self.PACK, cache)

    def test_refuses_when_dbsnp_has_no_data(self):
        with self.assertRaises(ValueError):
            backfill.apply_curated_effect_alleles(self.PACK, {})

    def test_curated_list_covers_only_named_variants_with_single_base_alleles(self):
        for rsid, allele in backfill.CURATED_FORWARD_EFFECT_ALLELES.items():
            self.assertRegex(rsid, r"^rs\d+$")
            self.assertIn(allele, backfill.BASES)


if __name__ == "__main__":
    unittest.main()
