//! What the imported data source can and cannot observe (Phase 1 of the approved eligibility model, decision D1 in
//! `docs/superpowers/specs/2026-12-13-product-vision-architecture-review.md`).
//!
//! Per-marker call state is already modelled by `report::CallStatus`, `CallabilityState` and `OrientationState`.
//! What those cannot say on their own is what a site *missing from the file* means. On a consumer array it means the
//! probe was not on the chip or the vendor filtered it, and the probe list is not shipped, so the engine cannot tell
//! which. In a VCF the importer keeps passing, called variants only, so a missing site may be the reference allele,
//! outside the sequenced region, filtered, or simply lacking an rsID. Neither case ever means "tested negative".
//!
//! This profile is derived from import provenance metadata only. It never reads genotype rows and it does not change
//! any interpretation: it travels with the report so later features (score coverage, gene-screen wording, hypothesis
//! reasoning) can state these limits instead of re-deriving them.

use serde::Serialize;

use crate::parser::ImportProvenance;

/// Broad technology class of the imported source.
#[derive(Debug, Serialize, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SourceDataKind {
    /// A recognised consumer genotyping-array export (`AncestryDNA`, `23andMe` layout, `MyHeritage` or
    /// `FamilyTreeDNA` result-column layout).
    ConsumerArray,
    /// A VCF. Usually sequencing, but an imputed or array-derived VCF looks the same to the importer.
    Vcf,
    Unknown,
}

/// What it means when a site is not present in the imported data.
#[derive(Debug, Serialize, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AbsentSiteMeaning {
    /// Array: the probe was not on this chip version, or the vendor dropped the call. Indistinguishable here.
    NotAssayedOrFiltered,
    /// VCF: the reference allele, outside the sequenced region, removed by the import filters, or no rsID.
    ReferenceUncoveredFilteredOrUnlabelled,
    Unknown,
}

/// How far the source can observe a class of variation for this engine.
#[derive(Debug, Serialize, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ObservationSupport {
    /// The source reports it and the engine reads it for curated markers.
    Observed,
    /// Reported and read only in part (the limits say which part).
    Limited,
    /// The source does not report it, or the engine does not read it.
    NotObserved,
    /// The source could not be identified.
    Unknown,
}

/// Per-class observation support. Field order is stable for deterministic serialization.
#[derive(Debug, Serialize, Clone, Copy, PartialEq, Eq)]
pub struct ObservableClasses {
    pub single_nucleotide_variants: ObservationSupport,
    pub small_insertions_deletions: ObservationSupport,
    pub structural_variants: ObservationSupport,
    pub copy_number: ObservationSupport,
    pub phase: ObservationSupport,
    pub repeat_expansions: ObservationSupport,
}

#[derive(Debug, Serialize, Clone, PartialEq, Eq)]
pub struct SourceCapability {
    pub data_kind: SourceDataKind,
    pub absent_site_meaning: AbsentSiteMeaning,
    /// Whether the engine knows which sites the source could have reported. Vendor probe lists and sequencing
    /// target regions are not available, so this is false for every source today.
    pub site_list_known: bool,
    pub observes: ObservableClasses,
    /// Plain-language limits for reports and exports, most important first.
    pub limits: Vec<String>,
}

const NOT_NEGATIVE: &str = "A marker missing from the file is unknown, never a negative result.";

/// Vendor label the array importer writes when it cannot identify the vendor.
const GENERIC_VENDOR: &str = "Generic genomic export";

/// True when the import came from a VCF. The single definition shared with the sequencing report.
#[must_use]
pub fn is_vcf_format(format: &str) -> bool {
    format.trim().eq_ignore_ascii_case("VCF")
}

impl SourceCapability {
    /// Derives the profile from import metadata. Unrecognised sources get a fully conservative profile.
    #[must_use]
    pub fn from_provenance(provenance: &ImportProvenance) -> Self {
        match classify(&provenance.diagnostics.format, &provenance.diagnostics.vendor) {
            SourceDataKind::Vcf => Self::vcf(),
            SourceDataKind::ConsumerArray => Self::consumer_array(),
            SourceDataKind::Unknown => Self::unknown(),
        }
    }

    /// Profile for a report without provenance, or with an unrecognised source.
    #[must_use]
    pub fn from_optional_provenance(provenance: Option<&ImportProvenance>) -> Self {
        provenance.map_or_else(Self::unknown, Self::from_provenance)
    }

    fn vcf() -> Self {
        Self {
            data_kind: SourceDataKind::Vcf,
            absent_site_meaning: AbsentSiteMeaning::ReferenceUncoveredFilteredOrUnlabelled,
            site_list_known: false,
            observes: ObservableClasses {
                single_nucleotide_variants: ObservationSupport::Observed,
                small_insertions_deletions: ObservationSupport::Limited,
                structural_variants: ObservationSupport::Limited,
                copy_number: ObservationSupport::Limited,
                phase: ObservationSupport::NotObserved,
                repeat_expansions: ObservationSupport::NotObserved,
            },
            limits: vec![
                format!(
                    "Only passing, called variants are kept (FILTER PASS, depth at least {}, genotype quality at least {} where reported), so a missing site may be the reference allele, outside the sequenced region, filtered, or listed without an rsID.",
                    crate::vcf::MIN_DEPTH,
                    crate::vcf::MIN_GENOTYPE_QUALITY
                ),
                NOT_NEGATIVE.to_string(),
                "Curated markers are read only from single-base variants that carry an rsID in the ID column; insertions and deletions are read by the ClinVar scan and gene screen, not by curated markers.".to_string(),
                format!(
                    "Structural and copy-number changes are read only from symbolic deletion, duplication and copy-number records of {} bases or more.",
                    crate::vcf::MIN_STRUCTURAL_LENGTH
                ),
                "Phase is not read, so haplotypes and star alleles that need phase cannot be resolved.".to_string(),
                "Repeat expansions are not evaluated. An imputed or array-derived VCF carries the limits of its original data.".to_string(),
            ],
        }
    }

    fn consumer_array() -> Self {
        Self {
            data_kind: SourceDataKind::ConsumerArray,
            absent_site_meaning: AbsentSiteMeaning::NotAssayedOrFiltered,
            site_list_known: false,
            observes: ObservableClasses {
                single_nucleotide_variants: ObservationSupport::Observed,
                small_insertions_deletions: ObservationSupport::NotObserved,
                structural_variants: ObservationSupport::NotObserved,
                copy_number: ObservationSupport::NotObserved,
                phase: ObservationSupport::NotObserved,
                repeat_expansions: ObservationSupport::NotObserved,
            },
            limits: vec![
                "Only the chip's probes are reported, and the probe list is not available, so a missing marker may be unassayed or filtered.".to_string(),
                NOT_NEGATIVE.to_string(),
                "Rare variants on arrays need confirmation by a validated clinical test.".to_string(),
                "Vendor insertion and deletion codes are kept but not matched to curated indel alleles; copy number, phase and repeat expansions are not observed.".to_string(),
            ],
        }
    }

    /// Profile for a report with no import metadata, or a source the importer could not identify.
    #[must_use]
    pub fn unknown() -> Self {
        let unknown = ObservationSupport::Unknown;
        Self {
            data_kind: SourceDataKind::Unknown,
            absent_site_meaning: AbsentSiteMeaning::Unknown,
            site_list_known: false,
            observes: ObservableClasses {
                single_nucleotide_variants: unknown,
                small_insertions_deletions: unknown,
                structural_variants: unknown,
                copy_number: unknown,
                phase: unknown,
                repeat_expansions: unknown,
            },
            limits: vec![
                "The data source could not be identified, so what it can observe is unknown.".to_string(),
                NOT_NEGATIVE.to_string(),
            ],
        }
    }
}

/// Allow-list classification: only labels the importers actually write are recognised. The array labels are
/// defined in `parser.rs` (`ARRAY_SOURCE_LABELS`), which also keeps the labels older imports were stored with.
fn classify(format: &str, vendor: &str) -> SourceDataKind {
    if is_vcf_format(format) {
        SourceDataKind::Vcf
    } else if crate::parser::ARRAY_SOURCE_LABELS.contains(&format.trim()) && vendor.trim() != GENERIC_VENDOR {
        SourceDataKind::ConsumerArray
    } else {
        SourceDataKind::Unknown
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::parser::ParseDiagnostics;

    fn provenance(format: &str, vendor: &str) -> ImportProvenance {
        ImportProvenance::new(
            "import".to_string(),
            "synthetic.txt".to_string(),
            "0".repeat(64),
            ParseDiagnostics {
                format: format.to_string(),
                vendor: vendor.to_string(),
                delimiter: "TSV".to_string(),
                source_build: "GRCh37".to_string(),
                coordinate_system: "1-based".to_string(),
                allele_orientation: "Unknown".to_string(),
                total_rows: 0,
                accepted_rows: 0,
                malformed_rows: 0,
                duplicate_rows: 0,
                warnings: Vec::new(),
            },
        )
    }

    #[test]
    fn recognised_array_exports_mark_absent_sites_as_unassayed_or_filtered() {
        for (format, vendor) in [
            ("AncestryDNA", "AncestryDNA"),
            ("23andMe", "23andMe"),
            ("MyHeritage / FamilyTreeDNA", "MyHeritage / FamilyTreeDNA"),
            ("Living DNA", "Living DNA"),
            (crate::parser::TWENTY_THREE_LAYOUT_LABEL, crate::parser::TWENTY_THREE_LAYOUT_LABEL),
            (crate::parser::ANCESTRY_LAYOUT_LABEL, crate::parser::ANCESTRY_LAYOUT_LABEL),
        ] {
            let profile = SourceCapability::from_provenance(&provenance(format, vendor));
            assert_eq!(profile.data_kind, SourceDataKind::ConsumerArray, "{format}");
            assert_eq!(profile.absent_site_meaning, AbsentSiteMeaning::NotAssayedOrFiltered);
            assert!(!profile.site_list_known);
            assert_eq!(profile.observes.small_insertions_deletions, ObservationSupport::NotObserved);
            assert_eq!(profile.observes.copy_number, ObservationSupport::NotObserved);
            assert_eq!(profile.observes.phase, ObservationSupport::NotObserved);
        }
    }

    #[test]
    fn vcf_profile_states_what_curated_markers_can_read() {
        for format in ["VCF", " vcf "] {
            let profile = SourceCapability::from_provenance(&provenance(format, "Sequencing (VCF)"));
            assert_eq!(profile.data_kind, SourceDataKind::Vcf, "{format:?}");
            assert_eq!(profile.absent_site_meaning, AbsentSiteMeaning::ReferenceUncoveredFilteredOrUnlabelled);
            assert_eq!(profile.observes.single_nucleotide_variants, ObservationSupport::Observed);
            assert_eq!(profile.observes.small_insertions_deletions, ObservationSupport::Limited);
            assert_eq!(profile.observes.structural_variants, ObservationSupport::Limited);
            assert_eq!(profile.observes.phase, ObservationSupport::NotObserved);
        }
        let limits = SourceCapability::from_provenance(&provenance("VCF", "Sequencing (VCF)")).limits.join(" ");
        assert!(limits.contains(&format!("depth at least {}", crate::vcf::MIN_DEPTH)));
        assert!(limits.contains(&format!("quality at least {}", crate::vcf::MIN_GENOTYPE_QUALITY)));
        assert!(limits.contains("without an rsID"));
    }

    #[test]
    fn unrecognised_or_generic_sources_get_the_conservative_profile() {
        for (format, vendor) in [
            ("", ""),
            ("Unknown", "Generic genomic export"),
            ("  unknown ", "x"),
            ("23andMe", "Generic genomic export"),
            ("SomeFutureVendor", "SomeFutureVendor"),
        ] {
            let profile = SourceCapability::from_provenance(&provenance(format, vendor));
            assert_eq!(profile, SourceCapability::unknown(), "{format:?} / {vendor:?}");
            assert_eq!(profile.observes.single_nucleotide_variants, ObservationSupport::Unknown);
        }
    }

    #[test]
    fn missing_provenance_yields_the_unknown_profile() {
        assert_eq!(SourceCapability::from_optional_provenance(None), SourceCapability::unknown());
        let array = provenance("AncestryDNA", "AncestryDNA");
        assert_eq!(SourceCapability::from_optional_provenance(Some(&array)).data_kind, SourceDataKind::ConsumerArray);
    }

    #[test]
    fn every_profile_says_missing_is_not_negative() {
        for profile in [SourceCapability::vcf(), SourceCapability::consumer_array(), SourceCapability::unknown()] {
            assert!(profile.limits.iter().any(|limit| limit == NOT_NEGATIVE), "{:?}", profile.data_kind);
        }
    }

    #[test]
    fn serializes_with_stable_snake_case_values() {
        let json = serde_json::to_value(SourceCapability::from_provenance(&provenance("23andMe", "23andMe"))).expect("serializes");
        assert_eq!(json["data_kind"], "consumer_array");
        assert_eq!(json["absent_site_meaning"], "not_assayed_or_filtered");
        assert_eq!(json["observes"]["small_insertions_deletions"], "not_observed");
        assert_eq!(json["site_list_known"], false);
        let vcf = serde_json::to_value(SourceCapability::vcf()).expect("serializes");
        assert_eq!(vcf["data_kind"], "vcf");
        assert_eq!(vcf["absent_site_meaning"], "reference_uncovered_filtered_or_unlabelled");
        let unknown = serde_json::to_value(SourceCapability::unknown()).expect("serializes");
        assert_eq!(unknown["observes"]["phase"], "unknown");
    }
}
