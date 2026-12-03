// ./src-tauri/src/frequency_guard.rs
/*
Purpose: Keep ClinVar "pathogenic" matches honest by checking them against population frequency.
Why: Matching a genotype to a ClinVar row by rsID and alternate base is not enough. Real profiles
showed three failure modes, all fixed here:
  1. The reference genome carries the rare allele (for example Factor V Leiden), so ClinVar's
     "alternate" base is the common, harmless one and almost everyone matches.
  2. Rows whose reference equals the alternate base match any homozygous person.
  3. Ultra-rare variants called homozygous on a consumer array are almost always assay artifacts.
Resource: `src/lib/marker-packs/clinvar_frequency_guard.json` (built by
`scripts/build_clinvar_frequency_guard.py` from allele-frequency fields in ClinVar's GRCh37 VCF).
An rsID absent from the resource means the frequency was NOT checked; such a match can never be
presented as relevant.
*/

use std::borrow::Cow;
use std::collections::HashMap;
use std::sync::LazyLock;

/// A variant allele above this global frequency is the common allele, not a rare disease allele.
pub const MAJOR_ALLELE_FREQUENCY: f64 = 0.5;
/// Two copies of an allele rarer than this are not credible on a consumer array (expected
/// homozygote frequency below about 2.5 in 100,000).
pub const IMPLAUSIBLE_HOMOZYGOUS_FREQUENCY: f64 = 0.005;
/// A variant carried by this share of some population is too common to cause a rare Mendelian
/// disease (ACMG's standalone-benign cut-off is 5%; 10% on the highest-frequency cohort keeps
/// genuine common risk alleles such as HFE C282Y). Real profiles showed a "pathogenic" PRSS1 record
/// at 47% frequency, a paralog artifact that matched almost everyone.
pub const COMMON_VARIANT_FREQUENCY: f64 = 0.10;

static BUNDLED: LazyLock<FrequencyGuard> = LazyLock::new(|| {
    FrequencyGuard::from_json(include_str!("../../src/lib/marker-packs/clinvar_frequency_guard.json"))
        .expect("clinvar_frequency_guard.json must contain valid JSON")
});

/// Table keys are lowercase. Real rsIDs already are, so the common path allocates nothing.
fn lookup_key(rsid: &str) -> Cow<'_, str> {
    if rsid.bytes().any(|byte| byte.is_ascii_uppercase()) {
        Cow::Owned(rsid.to_ascii_lowercase())
    } else {
        Cow::Borrowed(rsid)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Plausibility {
    /// Frequency checked and consistent with the call.
    Plausible,
    /// One copy and no frequency: a carrier either way (the alternate or the reference), so the
    /// usual relevance logic applies, with the standard caution about consumer-array calls.
    SingleCopyUnchecked,
    /// Two copies and no frequency: two copies of a common allele and two copies of a rare
    /// disease allele look identical, so nothing can be said.
    FrequencyUnchecked,
    /// Two copies of a variant too rare to be homozygous in a consumer-array profile.
    ImplausibleHomozygousRare,
    /// The variant allele is common (at least `COMMON_VARIANT_FREQUENCY`), so a rare-disease
    /// claim about it is not credible whatever ClinVar's label says.
    TooCommonForDisease,
    /// A variant read from a sequencing file (exome or genome), where the consumer-array artifact caution does
    /// not apply and ClinVar's coordinates and alleles matched exactly. Frequency was not checked.
    SequencedCall,
}

impl Plausibility {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Plausible => "plausible",
            Self::SingleCopyUnchecked => "single_copy_frequency_unchecked",
            Self::FrequencyUnchecked => "frequency_unchecked",
            Self::ImplausibleHomozygousRare => "implausible_homozygous_rare",
            Self::TooCommonForDisease => "too_common_for_disease",
            Self::SequencedCall => "sequenced_call",
        }
    }

    /// Only these may be presented as relevant; the rest are capped at "unclear".
    pub fn can_be_relevant(self) -> bool {
        matches!(self, Self::Plausible | Self::SingleCopyUnchecked | Self::SequencedCall)
    }
}

/// Why a ClinVar row cannot be evidence about a person at all.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rejection {
    /// Reference equals alternate: any matching genotype is a false match.
    MalformedRow,
    /// The person does not carry the variant allele.
    NotCarried,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Assessment {
    /// The allele that ClinVar's assertion is about, after the reference-is-rare correction.
    pub variant_allele: char,
    /// Copies of that allele in the call (1 or 2); never the bases themselves.
    pub copies: u8,
    pub allele_frequency: Option<f64>,
    pub plausibility: Plausibility,
}

/// `rsid -> [(reference, alternate, global alternate-allele frequency)]`, plus the rsIDs whose
/// ClinVar variant is the reference allele itself (ClinVar records those with ALT ".").
#[derive(Debug, Default, Clone)]
pub struct FrequencyGuard {
    variants: HashMap<String, Vec<(char, char, f64)>>,
    reference_is_variant: HashMap<String, Vec<char>>,
}

impl FrequencyGuard {
    pub fn bundled() -> &'static FrequencyGuard {
        &BUNDLED
    }

    pub fn from_json(text: &str) -> Result<Self, String> {
        let value: serde_json::Value = serde_json::from_str(text).map_err(|error| error.to_string())?;
        let mut variants: HashMap<String, Vec<(char, char, f64)>> = HashMap::new();
        if let Some(entries) = value.get("variants").and_then(serde_json::Value::as_object) {
            for (rsid, records) in entries {
                let Some(records) = records.as_array() else { continue };
                let parsed: Vec<(char, char, f64)> = records
                    .iter()
                    .filter_map(|record| {
                        let items = record.as_array()?;
                        let reference = items.first()?.as_str()?.chars().next()?;
                        let alternate = items.get(1)?.as_str()?.chars().next()?;
                        let frequency = items.get(2)?.as_f64()?;
                        Some((reference, alternate, frequency))
                    })
                    .collect();
                if !parsed.is_empty() {
                    variants.insert(rsid.to_ascii_lowercase(), parsed);
                }
            }
        }
        let mut reference_is_variant: HashMap<String, Vec<char>> = HashMap::new();
        if let Some(entries) = value.get("reference_is_variant").and_then(serde_json::Value::as_object) {
            for (rsid, bases) in entries {
                let parsed: Vec<char> = bases
                    .as_array()
                    .map(|items| items.iter().filter_map(|b| b.as_str()?.chars().next()).collect())
                    .unwrap_or_default();
                if !parsed.is_empty() {
                    reference_is_variant.insert(rsid.to_ascii_lowercase(), parsed);
                }
            }
        }
        Ok(Self { variants, reference_is_variant })
    }

    /// Test helper: a guard holding exactly these `(rsid, reference, alternate, alternate frequency)`.
    pub fn with_entries(entries: &[(&str, char, char, f64)]) -> Self {
        let mut variants: HashMap<String, Vec<(char, char, f64)>> = HashMap::new();
        for (rsid, reference, alternate, frequency) in entries {
            variants
                .entry(rsid.to_ascii_lowercase())
                .or_default()
                .push((*reference, *alternate, *frequency));
        }
        Self { variants, reference_is_variant: HashMap::new() }
    }

    /// Test helper: also mark these `(rsid, reference)` pairs as "the reference allele is the variant".
    #[must_use]
    pub fn with_reference_variants(mut self, entries: &[(&str, char)]) -> Self {
        for (rsid, reference) in entries {
            self.reference_is_variant
                .entry(rsid.to_ascii_lowercase())
                .or_default()
                .push(*reference);
        }
        self
    }

    pub fn len(&self) -> usize {
        self.variants.len() + self.reference_is_variant.len()
    }

    pub fn is_empty(&self) -> bool {
        self.variants.is_empty() && self.reference_is_variant.is_empty()
    }

    fn reference_is_flagged_variant(&self, rsid: &str, reference: char) -> bool {
        self.reference_is_variant
            .get(lookup_key(rsid).as_ref())
            .is_some_and(|bases| bases.contains(&reference))
    }

    fn alternate_frequency(&self, rsid: &str, reference: char, alternate: char) -> Option<f64> {
        self.variants
            .get(lookup_key(rsid).as_ref())?
            .iter()
            .find(|(r, a, _)| *r == reference && *a == alternate)
            .map(|(_, _, frequency)| *frequency)
    }

    /// Decide what a call means for one ClinVar row. `exempt_homozygous_check` says whether the
    /// locus is hemizygous or haploid (male X/Y, mitochondrial), where two identical letters are
    /// normal. It is a closure because it is only needed for two-copy calls, and this runs once
    /// per ClinVar submission row.
    pub fn assess(
        &self,
        rsid: &str,
        reference: char,
        alternate: char,
        calls: [char; 2],
        exempt_homozygous_check: impl FnOnce() -> bool,
    ) -> Result<Assessment, Rejection> {
        if reference == alternate {
            return Err(Rejection::MalformedRow);
        }
        let alternate_frequency = self.alternate_frequency(rsid, reference, alternate);

        // When ClinVar's "alternate" is the common allele, the reference is the rare one and the
        // record describes the reverse change: the disease allele is the reference base.
        let flagged = self.reference_is_flagged_variant(rsid, reference);
        let reference_is_variant = flagged || alternate_frequency.is_some_and(|f| f >= MAJOR_ALLELE_FREQUENCY);
        let variant_allele = if reference_is_variant { reference } else { alternate };

        let copies = calls.iter().filter(|&&call| call == variant_allele).count() as u8;
        if copies == 0 {
            return Err(Rejection::NotCarried);
        }

        let allele_frequency = alternate_frequency.map(|f| if reference_is_variant { 1.0 - f } else { f });
        // A flag alone proves which base is the variant, not how common it is.
        let exempt_homozygous_check = copies >= 2 && exempt_homozygous_check();
        let plausibility = match allele_frequency {
            Some(f) if f >= COMMON_VARIANT_FREQUENCY => Plausibility::TooCommonForDisease,
            None if copies >= 2 && !exempt_homozygous_check => Plausibility::FrequencyUnchecked,
            None => Plausibility::SingleCopyUnchecked,
            Some(f) if copies >= 2 && f < IMPLAUSIBLE_HOMOZYGOUS_FREQUENCY && !exempt_homozygous_check => {
                Plausibility::ImplausibleHomozygousRare
            }
            Some(_) => Plausibility::Plausible,
        };
        Ok(Assessment { variant_allele, copies, allele_frequency, plausibility })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn guard() -> FrequencyGuard {
        FrequencyGuard::with_entries(&[
            // Reference (T) is the rare allele; ClinVar's alternate (C) is the common one.
            ("rs6025", 'T', 'C', 0.983),
            // A rare-enough but real carrier allele.
            ("rs1805007", 'C', 'T', 0.0465),
            // Ultra-rare variant.
            ("rs137854557", 'A', 'G', 0.000001),
        ])
    }

    #[test]
    fn rows_with_identical_reference_and_alternate_never_match() {
        assert_eq!(
            guard().assess("rs730881495", 'C', 'C', ['C', 'C'], || false),
            Err(Rejection::MalformedRow)
        );
    }

    #[test]
    fn when_the_reference_is_the_rare_allele_the_disease_allele_is_the_reference_base() {
        // Homozygous for the common base: not a carrier at all (the old logic reported 2 copies).
        assert_eq!(guard().assess("rs6025", 'T', 'C', ['C', 'C'], || false), Err(Rejection::NotCarried));

        // One copy of the rare base is a genuine, plausible carrier, and its frequency is 1 - 0.983.
        let carrier = guard().assess("rs6025", 'T', 'C', ['C', 'T'], || false).unwrap();
        assert_eq!((carrier.variant_allele, carrier.copies), ('T', 1));
        assert_eq!(carrier.plausibility, Plausibility::Plausible);
        assert!((carrier.allele_frequency.unwrap() - 0.017).abs() < 1e-9);
    }

    #[test]
    fn a_clinvar_flag_that_the_reference_is_the_variant_works_without_any_frequency() {
        // ClinVar's VCF records Factor V Leiden with ALT "." (the reference genome carries it).
        let flagged = FrequencyGuard::default().with_reference_variants(&[("rs6025", 'T')]);

        assert_eq!(flagged.assess("rs6025", 'T', 'C', ['C', 'C'], || false), Err(Rejection::NotCarried));
        let carrier = flagged.assess("rs6025", 'T', 'C', ['C', 'T'], || false).unwrap();
        assert_eq!((carrier.variant_allele, carrier.copies), ('T', 1));
        assert_eq!(carrier.plausibility, Plausibility::SingleCopyUnchecked);
        // A different reference base at the same rsID is not covered by the flag.
        assert!(flagged.assess("rs6025", 'A', 'C', ['C', 'C'], || false).is_ok());
    }

    #[test]
    fn a_normal_rare_alternate_is_counted_as_before() {
        let carrier = guard().assess("rs1805007", 'C', 'T', ['C', 'T'], || false).unwrap();
        assert_eq!((carrier.variant_allele, carrier.copies), ('T', 1));
        assert_eq!(carrier.plausibility, Plausibility::Plausible);
        assert_eq!(carrier.allele_frequency, Some(0.0465));
    }

    #[test]
    fn two_copies_of_an_ultra_rare_variant_are_implausible_on_an_array() {
        let call = guard().assess("rs137854557", 'A', 'G', ['G', 'G'], || false).unwrap();
        assert_eq!(call.copies, 2);
        assert_eq!(call.plausibility, Plausibility::ImplausibleHomozygousRare);
        assert!(!call.plausibility.can_be_relevant());
    }

    #[test]
    fn a_common_allele_is_never_credible_as_a_rare_disease_variant() {
        let common = FrequencyGuard::with_entries(&[("rs111033566", 'A', 'G', 0.475)]);
        for calls in [['A', 'G'], ['G', 'G']] {
            let call = common.assess("rs111033566", 'A', 'G', calls, || false).unwrap();
            assert_eq!(call.plausibility, Plausibility::TooCommonForDisease);
            assert!(!call.plausibility.can_be_relevant());
        }
        // Just under the cut-off stays a credible carrier allele (HFE C282Y-like frequencies).
        let carrier = FrequencyGuard::with_entries(&[("rs1800562", 'G', 'A', 0.07)])
            .assess("rs1800562", 'G', 'A', ['G', 'A'], || false)
            .unwrap();
        assert_eq!(carrier.plausibility, Plausibility::Plausible);
    }

    #[test]
    fn identical_letters_are_normal_at_haploid_loci() {
        let call = guard().assess("rs137854557", 'A', 'G', ['G', 'G'], || true).unwrap();
        assert_eq!(call.plausibility, Plausibility::Plausible);
    }

    #[test]
    fn without_a_frequency_one_copy_stays_a_carrier_but_two_copies_say_nothing() {
        let one = guard().assess("rs999999999", 'A', 'G', ['A', 'G'], || false).unwrap();
        assert_eq!(one.variant_allele, 'G');
        assert_eq!(one.plausibility, Plausibility::SingleCopyUnchecked);
        assert!(one.plausibility.can_be_relevant());
        assert_eq!(one.allele_frequency, None);

        let two = guard().assess("rs999999999", 'A', 'G', ['G', 'G'], || false).unwrap();
        assert_eq!(two.plausibility, Plausibility::FrequencyUnchecked);
        assert!(!two.plausibility.can_be_relevant());
    }

    #[test]
    fn a_frequency_for_a_different_allele_pair_is_not_reused() {
        // rs6025 is known for T>C only; a different ALT at the same rsID is unchecked.
        let call = guard().assess("rs6025", 'T', 'G', ['T', 'G'], || false).unwrap();
        assert_eq!(call.plausibility, Plausibility::SingleCopyUnchecked);
    }

    #[test]
    fn the_bundled_resource_parses_and_has_entries() {
        assert!(!FrequencyGuard::bundled().is_empty());
    }
}
