// ./src-tauri/src/vcf.rs
/*
Module Docstring:
Purpose: Parse clinical exome / whole-genome VCF files (plain or gzip/bgzip) into the two shapes the app stores:
`SequenceVariant` rows (every carried SNV and indel, used for the indel-aware ClinVar scan) and `SnpRecord`
genotypes (single-base variants that carry an rsID, so curated marker packs keep working).
Responsibilities:
- Read the first sample column's genotype (GT), honouring ploidy (haploid X/Y/MT calls stay one copy).
- Keep only variants that passed filtering (FILTER PASS or "."), and drop calls whose depth or genotype quality is
  present and below the thresholds below. Counts of everything dropped are reported, never the values.
- Split multi-allelic sites, trim every variant to the minimal anchored VCF form that ClinVar's `PositionVCF`/
  `ReferenceAlleleVCF`/`AlternateAlleleVCF` use, and read symbolic deletions and duplications of 50 bases or more
  (`<DEL>`, `<DUP>`, and `<CNV>` with a `CN` value) as `StructuralVariant` rows. Other symbolic alleles (inversions,
  insertions, breakends, spanning `*`) are skipped and counted.
- Detect the assembly from the header (contig assembly, ##reference, or the chromosome 1 length).
Key Inputs: a .vcf or .vcf.gz path (or any BufRead). Key Outputs: `ParsedVcf`.
Operational Notes:
- A variants-only VCF cannot tell "reference" from "not sequenced". Curated markers therefore show no data at sites
  the file does not list, and the report states that absence is not a negative result.
- Inversions, translocations, insertions and repeat expansions are not read, and a deletion or duplication needs a
  stated size (`END` or `SVLEN`). Left-alignment against the reference genome is not performed; clinical pipelines normally emit left-aligned records, and only prefix/suffix trimming is
  applied here.
- Privacy: nothing here logs or serialises genotype values. Diagnostics hold counts only.
*/

use crate::parser::{ParseDiagnostics, SnpRecord, normalize_chromosome};
use flate2::read::MultiGzDecoder;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::File;
use std::io::{BufRead, BufReader, Read};
use std::path::Path;

/// Minimum read depth for a call that reports one. Calls without a DP value are kept.
pub const MIN_DEPTH: u32 = 8;
/// Minimum genotype quality for a call that reports one. Calls without a GQ value are kept.
pub const MIN_GENOTYPE_QUALITY: u32 = 20;
/// Hard ceiling so an unfiltered whole-genome file cannot exhaust memory.
pub const MAX_VARIANTS: usize = 6_000_000;

/// Chromosome 1 lengths that tell the two human assemblies apart when the header names neither.
const CHR1_LENGTH_GRCH38: &str = "248956422";
const CHR1_LENGTH_GRCH37: &str = "249250621";

/// One carried alternate allele, in the source file's assembly.
#[derive(Debug, Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct SequenceVariant {
    pub chromosome: String,
    /// 1-based position of the first base of `reference` (VCF convention).
    pub position: u64,
    pub reference: String,
    pub alternate: String,
    /// Copies of this alternate allele in the call: 1 or 2.
    pub copies: u8,
    /// Number of alleles in the call (1 for haploid X/Y/MT, otherwise 2).
    pub ploidy: u8,
    /// Lower-case rsID from the ID column, or empty.
    pub rsid: String,
}

/// Smallest deletion or duplication read as a structural variant; shorter events are ordinary indels.
pub const MIN_STRUCTURAL_LENGTH: u64 = 50;
/// Larger than any chromosome arm worth calling; a bigger stated size is treated as malformed.
pub const MAX_STRUCTURAL_LENGTH: u64 = 250_000_000;
/// Ceiling on structural records kept from one file.
pub const MAX_STRUCTURAL_VARIANTS: usize = 200_000;

#[derive(Debug, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Hash)]
pub enum StructuralKind {
    /// Deletion, or a copy-number loss.
    Loss,
    /// Duplication, or a copy-number gain.
    Gain,
}

impl StructuralKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Loss => "loss",
            Self::Gain => "gain",
        }
    }
}

/// A carried deletion or duplication, in the source file's assembly.
#[derive(Debug, Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct StructuralVariant {
    pub chromosome: String,
    /// First affected base, 1-based inclusive.
    pub start: u64,
    /// Last affected base, 1-based inclusive.
    pub end: u64,
    pub kind: StructuralKind,
    /// Copies of the event in the call: 1 (heterozygous) or 2 (homozygous).
    pub copies: u8,
    pub ploidy: u8,
}

#[derive(Debug, Clone)]
pub struct ParsedVcf {
    pub records: Vec<SnpRecord>,
    pub variants: Vec<SequenceVariant>,
    pub structural_variants: Vec<StructuralVariant>,
    pub diagnostics: ParseDiagnostics,
}

/// True for `.vcf` and `.vcf.gz` (also `.vcf.bgz`) names.
pub fn is_vcf_path(path: &Path) -> bool {
    let name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    name.ends_with(".vcf") || name.ends_with(".vcf.gz") || name.ends_with(".vcf.bgz")
}

/// Trims a variant to the minimal anchored form: drop shared trailing bases, then shared leading bases while both
/// alleles keep at least one base, advancing the position for each leading base dropped.
pub fn normalize_variant(mut position: u64, reference: &str, alternate: &str) -> (u64, String, String) {
    let mut reference = reference.to_string();
    let mut alternate = alternate.to_string();
    while reference.len() > 1 && alternate.len() > 1 && reference.as_bytes().last() == alternate.as_bytes().last() {
        reference.pop();
        alternate.pop();
    }
    while reference.len() > 1 && alternate.len() > 1 && reference.as_bytes()[0] == alternate.as_bytes()[0] {
        reference.remove(0);
        alternate.remove(0);
        position += 1;
    }
    (position, reference, alternate)
}

fn is_dna(value: &str) -> bool {
    !value.is_empty() && value.bytes().all(|byte| matches!(byte, b'A' | b'C' | b'G' | b'T'))
}

fn detect_build(header_lines: &[String]) -> &'static str {
    let classify = |text: &str| -> Option<&'static str> {
        let lower = text.to_ascii_lowercase();
        if lower.contains("grch38") || lower.contains("hg38") || lower.contains("hs38") {
            Some("GRCh38")
        } else if lower.contains("grch37") || lower.contains("hg19") || lower.contains("b37") || lower.contains("hs37") {
            Some("GRCh37")
        } else {
            None
        }
    };
    for prefix in ["##reference", "##contig", "##assembly"] {
        for line in header_lines.iter().filter(|line| line.starts_with(prefix)) {
            if let Some(build) = classify(line) {
                return build;
            }
        }
    }
    for line in header_lines.iter().filter(|line| line.starts_with("##contig")) {
        let lower = line.to_ascii_lowercase();
        let is_chr1 = lower.contains("<id=1,") || lower.contains("<id=chr1,");
        if is_chr1 && line.contains(CHR1_LENGTH_GRCH38) {
            return "GRCh38";
        }
        if is_chr1 && line.contains(CHR1_LENGTH_GRCH37) {
            return "GRCh37";
        }
    }
    header_lines.iter().find_map(|line| classify(line)).unwrap_or("Unknown")
}

#[derive(Default)]
struct Counts {
    data_rows: usize,
    malformed: usize,
    not_passed: usize,
    low_quality: usize,
    no_call: usize,
    reference_only: usize,
    other_contig: usize,
    symbolic_alleles: usize,
    structural: usize,
    duplicate_genotypes: usize,
}

fn format_index(format: &str, key: &str) -> Option<usize> {
    format.split(':').position(|field| field == key)
}

/// Alleles of the call as indices into `[ref, alt1, alt2, ...]`, or `None` for a missing/partial call.
fn parse_genotype(text: &str) -> Option<Vec<usize>> {
    let mut alleles = Vec::with_capacity(2);
    for token in text.split(['/', '|']) {
        alleles.push(token.parse::<usize>().ok()?);
    }
    (!alleles.is_empty() && alleles.len() <= 2).then_some(alleles)
}

fn rsid_from(id: &str) -> String {
    let first = id.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    let digits = first.strip_prefix("rs").unwrap_or("");
    if !digits.is_empty() && digits.bytes().all(|byte| byte.is_ascii_digit()) {
        first
    } else {
        String::new()
    }
}

/// Value of one `KEY=value` entry in a VCF INFO column.
fn info_value<'a>(info: &'a str, key: &str) -> Option<&'a str> {
    info.split(';').find_map(|item| item.strip_prefix(key)?.strip_prefix('='))
}

/// Kind of a symbolic `<DEL>` or `<DUP>` allele (with optional `:SUBTYPE`), or `None` for anything else, including
/// mobile-element events and `<CNV>`, which needs the `CN` value to be read.
fn symbolic_kind(alternate: &str) -> Option<StructuralKind> {
    let upper = alternate.to_ascii_uppercase();
    let symbol = upper.strip_prefix('<')?.strip_suffix('>')?;
    if symbol.contains(":ME") {
        return None;
    }
    match symbol.split(':').next()? {
        "DEL" => Some(StructuralKind::Loss),
        "DUP" => Some(StructuralKind::Gain),
        _ => None,
    }
}

/// First and last affected base of a symbolic event. VCF puts POS on the padding base before the event, and `END` (or
/// `SVLEN`) gives its extent. `None` when no size is stated or it is outside the readable range.
fn structural_extent(position: u64, info: &str) -> Option<(u64, u64)> {
    let start = position.checked_add(1)?;
    let end = match info_value(info, "END").and_then(|text| text.parse::<u64>().ok()) {
        Some(end) => end,
        None => position.checked_add(info_value(info, "SVLEN")?.split(',').next()?.parse::<i64>().ok()?.unsigned_abs())?,
    };
    let length = end.checked_sub(start)?.checked_add(1)?;
    (MIN_STRUCTURAL_LENGTH..=MAX_STRUCTURAL_LENGTH).contains(&length).then_some((start, end))
}

/// Parses a VCF from any buffered reader.
pub fn parse_vcf_reader<R: BufRead>(reader: R) -> Result<ParsedVcf, String> {
    let mut header_lines: Vec<String> = Vec::new();
    let mut have_columns = false;
    let mut sample_count = 0usize;
    let mut counts = Counts::default();
    let mut variants: Vec<SequenceVariant> = Vec::new();
    let mut structural_variants: Vec<StructuralVariant> = Vec::new();
    let mut records: Vec<SnpRecord> = Vec::new();
    let mut seen_rsids: HashSet<String> = HashSet::new();
    let mut saw_fileformat = false;

    for line in reader.lines() {
        let line = line.map_err(|error| format!("Failed to read the VCF: {error}"))?;
        if line.is_empty() {
            continue;
        }
        if let Some(rest) = line.strip_prefix("##") {
            if rest.to_ascii_lowercase().starts_with("fileformat=vcf") {
                saw_fileformat = true;
            }
            header_lines.push(line);
            continue;
        }
        if line.starts_with("#CHROM") {
            let columns: Vec<&str> = line.split('\t').collect();
            if columns.len() < 10 {
                return Err(
                    "This VCF has no sample genotype column, so it cannot be read as a person's genome.".to_string(),
                );
            }
            sample_count = columns.len() - 9;
            have_columns = true;
            continue;
        }
        if !have_columns {
            return Err("This does not look like a VCF: the #CHROM header line is missing.".to_string());
        }
        counts.data_rows += 1;

        let fields: Vec<&str> = line.split('\t').collect();
        if fields.len() < 10 {
            counts.malformed += 1;
            continue;
        }
        let Some(chromosome) = normalize_chromosome(fields[0]) else {
            counts.other_contig += 1;
            continue;
        };
        let Ok(position) = fields[1].parse::<u64>() else {
            counts.malformed += 1;
            continue;
        };
        let reference = fields[3].to_ascii_uppercase();
        // Structural callers often write N as the padding base, so N is allowed here and refused for small variants
        // below.
        if reference.is_empty() || !reference.bytes().all(|byte| matches!(byte, b'A' | b'C' | b'G' | b'T' | b'N')) {
            counts.malformed += 1;
            continue;
        }
        let filter = fields[6];
        if !(filter == "PASS" || filter == ".") {
            counts.not_passed += 1;
            continue;
        }
        let format = fields[8];
        let sample: Vec<&str> = fields[9].split(':').collect();
        let Some(gt_index) = format_index(format, "GT") else {
            counts.no_call += 1;
            continue;
        };
        let Some(genotype) = sample.get(gt_index).and_then(|text| parse_genotype(text)) else {
            counts.no_call += 1;
            continue;
        };
        let low = |key: &str, minimum: u32| {
            format_index(format, key)
                .and_then(|index| sample.get(index))
                .and_then(|text| text.parse::<f64>().ok())
                .is_some_and(|value| value < f64::from(minimum))
        };
        // Reference calls come first: a gVCF is mostly reference blocks, and counting those as "low-quality calls"
        // would bury the real count of dropped variant calls under millions of rows.
        if genotype.iter().all(|allele| *allele == 0) {
            counts.reference_only += 1;
            continue;
        }
        if low("DP", MIN_DEPTH) || low("GQ", MIN_GENOTYPE_QUALITY) {
            counts.low_quality += 1;
            continue;
        }

        let alternates: Vec<String> = fields[4].split(',').map(str::to_ascii_uppercase).collect();
        let rsid = rsid_from(fields[2]);
        let ploidy = u8::try_from(genotype.len()).unwrap_or(2);
        let mut distinct: Vec<usize> = genotype.iter().copied().filter(|allele| *allele > 0).collect();
        distinct.sort_unstable();
        distinct.dedup();

        let mut all_snv = reference.len() == 1 && is_dna(&reference);
        let mut genotype_bases: Vec<char> = Vec::with_capacity(2);
        for allele in &genotype {
            if *allele == 0 {
                genotype_bases.push(reference.as_bytes()[0] as char);
                continue;
            }
            match alternates.get(allele - 1) {
                Some(alt) if alt.len() == 1 && is_dna(alt) => genotype_bases.push(alt.as_bytes()[0] as char),
                _ => all_snv = false,
            }
        }

        for allele in distinct {
            let Some(alternate) = alternates.get(allele - 1) else {
                counts.malformed += 1;
                continue;
            };
            if !is_dna(alternate) {
                let kind = symbolic_kind(alternate).or_else(|| {
                    // `<CNV>` carries its direction in the sample's CN value; autosomes only, where 2 is normal.
                    let is_cnv = alternate.eq_ignore_ascii_case("<CNV>");
                    let copy_number = format_index(format, "CN")
                        .and_then(|index| sample.get(index))
                        .and_then(|text| text.parse::<u32>().ok())?;
                    (is_cnv && chromosome != "X" && chromosome != "Y" && chromosome != "MT" && copy_number != 2)
                        .then_some(if copy_number < 2 { StructuralKind::Loss } else { StructuralKind::Gain })
                });
                let extent = kind.and_then(|_| structural_extent(position, fields[7]));
                match (kind, extent) {
                    (Some(kind), Some((start, end))) if structural_variants.len() < MAX_STRUCTURAL_VARIANTS => {
                        let copies = u8::try_from(genotype.iter().filter(|value| **value == allele).count()).unwrap_or(1);
                        structural_variants.push(StructuralVariant {
                            chromosome: chromosome.clone(),
                            start,
                            end,
                            kind,
                            copies: copies.max(1),
                            ploidy,
                        });
                        counts.structural += 1;
                    }
                    _ => counts.symbolic_alleles += 1,
                }
                continue;
            }
            let copies = u8::try_from(genotype.iter().filter(|value| **value == allele).count()).unwrap_or(1);
            if !is_dna(&reference) {
                counts.malformed += 1;
                continue;
            }
            let (position, reference, alternate) = normalize_variant(position, &reference, alternate);
            if variants.len() >= MAX_VARIANTS {
                return Err(format!(
                    "This VCF lists more than {MAX_VARIANTS} variants. Import an exome or a PASS-filtered, quality-filtered file instead."
                ));
            }
            variants.push(SequenceVariant {
                chromosome: chromosome.clone(),
                position,
                reference,
                alternate,
                copies,
                ploidy,
                rsid: rsid.clone(),
            });
        }

        if all_snv && !rsid.is_empty() && !genotype_bases.is_empty() {
            if seen_rsids.insert(rsid.clone()) {
                let allele1 = genotype_bases[0].to_string();
                let allele2 = genotype_bases.get(1).copied().unwrap_or(genotype_bases[0]).to_string();
                records.push(SnpRecord {
                    rsid: rsid.clone(),
                    chromosome: chromosome.clone(),
                    position,
                    allele1,
                    allele2,
                });
            } else {
                counts.duplicate_genotypes += 1;
            }
        }
    }

    if !have_columns {
        return Err("This does not look like a VCF: the #CHROM header line is missing.".to_string());
    }
    if !saw_fileformat {
        return Err("This does not look like a VCF: the ##fileformat line is missing.".to_string());
    }
    if variants.is_empty() && structural_variants.is_empty() {
        return Err(
            "This VCF has no passing variant calls for the first sample, so there is nothing to import.".to_string(),
        );
    }

    let source_build = detect_build(&header_lines);
    let mut warnings = vec![
        "Sequencing file: sites the file does not list are not read as reference. Absence of a variant is only meaningful where the assay covered the gene with enough depth.".to_string(),
        if counts.structural > 0 {
            "Only deletions and duplications of 50 or more bases that the file lists are read as structural variants. Inversions, translocations, insertions, repeat expansions and events without a stated size are not detected.".to_string()
        } else {
            "Copy-number changes, structural variants and repeat expansions are not detected from a VCF of small variants.".to_string()
        },
    ];
    if counts.structural > 0 {
        warnings.push(format!("{} deletions or duplications of 50 or more bases were read as structural variants.", counts.structural));
    }
    if sample_count > 1 {
        warnings.push(format!("The VCF has {sample_count} samples; only the first sample was imported."));
    }
    for (count, text) in [
        (counts.not_passed, "variants that did not pass the file's filters were skipped"),
        (counts.low_quality, "calls below the depth or genotype-quality thresholds were skipped"),
        (counts.no_call, "missing or partial genotype calls were skipped"),
        (counts.other_contig, "variants on other contigs (alternate or decoy sequences) were skipped"),
        (counts.symbolic_alleles, "symbolic, structural or spanning alleles were skipped"),
    ] {
        if count > 0 {
            warnings.push(format!("{count} {text}."));
        }
    }
    if source_build == "Unknown" {
        warnings.push("The genome build could not be read from the VCF header, so variant matching is unavailable until it is known.".to_string());
    }

    let diagnostics = ParseDiagnostics {
        format: "VCF".to_string(),
        vendor: "Sequencing (VCF)".to_string(),
        delimiter: "TSV".to_string(),
        source_build: source_build.to_string(),
        coordinate_system: format!("1-based inclusive VCF positions; {source_build} source coordinates"),
        allele_orientation: "forward-strand (VCF reference)".to_string(),
        total_rows: counts.data_rows,
        accepted_rows: variants.len(),
        malformed_rows: counts.malformed,
        duplicate_rows: counts.duplicate_genotypes,
        warnings,
    };
    Ok(ParsedVcf { records, variants, structural_variants, diagnostics })
}

/// Opens a `.vcf` or gzip/bgzip `.vcf.gz` file and parses it.
pub fn parse_vcf_file(path: &Path, progress: &dyn Fn(&str)) -> Result<ParsedVcf, String> {
    progress("Reading sequencing file...");
    let mut file = File::open(path).map_err(|error| format!("Failed to open the VCF: {error}"))?;
    let mut magic = [0u8; 2];
    let read = file.read(&mut magic).map_err(|error| format!("Failed to read the VCF: {error}"))?;
    drop(file);
    let file = File::open(path).map_err(|error| format!("Failed to open the VCF: {error}"))?;
    progress("Parsing variant calls...");
    if read == 2 && magic == [0x1f, 0x8b] {
        parse_vcf_reader(BufReader::with_capacity(1 << 20, MultiGzDecoder::new(file)))
    } else {
        parse_vcf_reader(BufReader::with_capacity(1 << 20, file))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::{Compression, write::GzEncoder};
    use std::io::{Cursor, Write};

    const HEADER: &str = "##fileformat=VCFv4.2\n##contig=<ID=1,length=248956422>\n##reference=file:///refs/GRCh38.fa\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tS1\n";

    fn parse(body: &str) -> Result<ParsedVcf, String> {
        parse_vcf_reader(Cursor::new(format!("{HEADER}{body}")))
    }

    #[test]
    fn trims_to_the_minimal_anchored_form_clinvar_uses() {
        assert_eq!(normalize_variant(100, "CTT", "CT"), (100, "CT".to_string(), "C".to_string()));
        // A repeated base collapses to the anchored insertion; no reference genome is needed for this trim.
        assert_eq!(normalize_variant(100, "GAC", "GAAC"), (100, "G".to_string(), "GA".to_string()));
        // A shared leading base is dropped and the position advances with it.
        assert_eq!(normalize_variant(100, "CAT", "CGT"), (101, "A".to_string(), "G".to_string()));
        assert_eq!(normalize_variant(100, "A", "G"), (100, "A".to_string(), "G".to_string()));
        // Anchored insertion and deletion are already minimal.
        assert_eq!(normalize_variant(5, "T", "TA"), (5, "T".to_string(), "TA".to_string()));
        assert_eq!(normalize_variant(5, "TA", "T"), (5, "TA".to_string(), "T".to_string()));
    }

    #[test]
    fn keeps_a_frameshift_deletion_and_a_snv_with_their_copy_counts() {
        let parsed = parse(
            "1\t1000\t.\tAGT\tA\t50\tPASS\t.\tGT:DP:GQ\t0/1:30:99\n1\t2000\trs12\tC\tT\t50\tPASS\t.\tGT:DP:GQ\t1/1:30:99\n",
        )
        .unwrap();
        assert_eq!(parsed.diagnostics.source_build, "GRCh38");
        assert_eq!(parsed.variants.len(), 2);
        assert_eq!(parsed.variants[0].reference, "AGT");
        assert_eq!(parsed.variants[0].alternate, "A");
        assert_eq!(parsed.variants[0].copies, 1);
        assert_eq!(parsed.variants[1].copies, 2);
        // Only the SNV with an rsID becomes a curated-marker genotype.
        assert_eq!(parsed.records.len(), 1);
        assert_eq!(parsed.records[0].rsid, "rs12");
        assert_eq!((parsed.records[0].allele1.as_str(), parsed.records[0].allele2.as_str()), ("T", "T"));
    }

    #[test]
    fn heterozygous_snv_records_reference_and_alternate() {
        let parsed = parse("1\t10\trs5\tA\tG\t.\t.\t.\tGT\t0|1\n").unwrap();
        assert_eq!((parsed.records[0].allele1.as_str(), parsed.records[0].allele2.as_str()), ("A", "G"));
    }

    #[test]
    fn splits_multiallelic_sites_and_keeps_both_alternates_of_a_compound_call() {
        let parsed = parse("1\t10\trs7\tA\tG,T\t.\tPASS\t.\tGT\t1/2\n").unwrap();
        assert_eq!(parsed.variants.len(), 2);
        assert!(parsed.variants.iter().all(|variant| variant.copies == 1));
        assert_eq!((parsed.records[0].allele1.as_str(), parsed.records[0].allele2.as_str()), ("G", "T"));
    }

    #[test]
    fn haploid_calls_stay_one_copy_with_ploidy_one() {
        let parsed = parse("X\t500\t.\tC\tT\t.\tPASS\t.\tGT\t1\n").unwrap();
        assert_eq!((parsed.variants[0].copies, parsed.variants[0].ploidy), (1, 1));
    }

    #[test]
    fn drops_filtered_low_quality_reference_and_no_call_rows_and_counts_them() {
        let parsed = parse(concat!(
            "1\t1\t.\tA\tG\t.\tLowQual\t.\tGT\t0/1\n",
            "1\t2\t.\tA\tG\t.\tPASS\t.\tGT:DP\t0/1:3\n",
            "1\t3\t.\tA\tG\t.\tPASS\t.\tGT:GQ\t0/1:5\n",
            "1\t4\t.\tA\tG\t.\tPASS\t.\tGT\t0/0\n",
            "1\t5\t.\tA\tG\t.\tPASS\t.\tGT\t./.\n",
            "1\t6\t.\tA\t<DEL>\t.\tPASS\t.\tGT\t0/1\n",
            "GL000220.1\t7\t.\tA\tG\t.\tPASS\t.\tGT\t0/1\n",
            "1\t8\t.\tA\tG\t.\tPASS\t.\tGT:DP:GQ\t0/1:20:60\n",
        ))
        .unwrap();
        assert_eq!(parsed.variants.len(), 1);
        assert_eq!(parsed.variants[0].position, 8);
        let warnings = parsed.diagnostics.warnings.join(" ");
        assert!(warnings.contains("1 variants that did not pass"));
        assert!(warnings.contains("2 calls below the depth"));
        assert!(warnings.contains("1 missing or partial"));
        assert!(warnings.contains("1 variants on other contigs"));
        assert!(warnings.contains("1 symbolic"));
    }

    #[test]
    fn detects_the_build_from_contig_assembly_reference_or_chromosome_one_length() {
        let g37 = "##fileformat=VCFv4.2\n##reference=hs37d5.fa\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tS\n1\t5\t.\tA\tG\t.\tPASS\t.\tGT\t0/1\n";
        assert_eq!(parse_vcf_reader(Cursor::new(g37)).unwrap().diagnostics.source_build, "GRCh37");
        let by_length = "##fileformat=VCFv4.2\n##contig=<ID=chr1,length=249250621>\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tS\nchr1\t5\t.\tA\tG\t.\tPASS\t.\tGT\t0/1\n";
        assert_eq!(parse_vcf_reader(Cursor::new(by_length)).unwrap().diagnostics.source_build, "GRCh37");
        let unknown = "##fileformat=VCFv4.2\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tS\n1\t5\t.\tA\tG\t.\tPASS\t.\tGT\t0/1\n";
        assert_eq!(parse_vcf_reader(Cursor::new(unknown)).unwrap().diagnostics.source_build, "Unknown");
    }

    #[test]
    fn rejects_files_that_are_not_a_vcf_or_have_nothing_to_import() {
        assert!(parse_vcf_reader(Cursor::new("rsid\tchromosome\tposition\tallele1\tallele2\n")).is_err());
        let sites_only = "##fileformat=VCFv4.2\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n1\t5\t.\tA\tG\t.\tPASS\t.\n";
        assert!(parse_vcf_reader(Cursor::new(sites_only)).unwrap_err().contains("no sample genotype column"));
        assert!(parse("1\t4\t.\tA\tG\t.\tPASS\t.\tGT\t0/0\n").unwrap_err().contains("nothing to import"));
    }

    /// Real GATK HaplotypeCaller gVCF output (excerpt of a public nf-core test file, human chr22): reference blocks
    /// with `<NON_REF>` and `END=`, multi-allelic sites, rsIDs and low-depth calls. Expected outcome worked out by
    /// hand: three confident variant calls, two low-quality calls dropped and counted, the reference blocks ignored.
    #[test]
    fn reads_real_gatk_gvcf_output_keeping_confident_calls_and_dropping_low_quality_ones() {
        let text = concat!(
        "##fileformat=VCFv4.2\n",
        "##note=Excerpt of a GATK HaplotypeCaller gVCF from the public nf-core/test-datasets repository (human chr22 test region); kept to exercise real caller output.\n",
        "##ALT=<ID=NON_REF,Description=\"Represents any possible alternative allele not already represented at this location by REF and ALT\">\n",
        "##FILTER=<ID=LowQual,Description=\"Low quality\">\n",
        "##FORMAT=<ID=AD,Number=R,Type=Integer,Description=\"Allelic depths for the ref and alt alleles in the order listed\">\n",
        "##FORMAT=<ID=DP,Number=1,Type=Integer,Description=\"Approximate read depth (reads with MQ=255 or with bad mates are filtered)\">\n",
        "##FORMAT=<ID=GQ,Number=1,Type=Integer,Description=\"Genotype Quality\">\n",
        "##FORMAT=<ID=GT,Number=1,Type=String,Description=\"Genotype\">\n",
        "##FORMAT=<ID=MIN_DP,Number=1,Type=Integer,Description=\"Minimum DP observed within the GVCF block\">\n",
        "##FORMAT=<ID=PGT,Number=1,Type=String,Description=\"Physical phasing haplotype information, describing how the alternate alleles are phased in relation to one another; will always be heterozygous and is not intended to describe called alleles\">\n",
        "##FORMAT=<ID=PID,Number=1,Type=String,Description=\"Physical phasing ID information, where each unique ID within a given sample (but not across samples) connects records within a phasing group\">\n",
        "##FORMAT=<ID=PL,Number=G,Type=Integer,Description=\"Normalized, Phred-scaled likelihoods for genotypes as defined in the VCF specification\">\n",
        "##FORMAT=<ID=PS,Number=1,Type=Integer,Description=\"Phasing set (typically the position of the first variant in the set)\">\n",
        "##FORMAT=<ID=SB,Number=4,Type=Integer,Description=\"Per-sample component statistics which comprise the Fisher's Exact Test to detect strand bias.\">\n",
        "##INFO=<ID=DB,Number=0,Type=Flag,Description=\"dbSNP Membership\">\n",
        "##INFO=<ID=DP,Number=1,Type=Integer,Description=\"Approximate read depth; some reads may have been filtered\">\n",
        "##INFO=<ID=END,Number=1,Type=Integer,Description=\"Stop position of the interval\">\n",
        "##INFO=<ID=MLEAC,Number=A,Type=Integer,Description=\"Maximum likelihood expectation (MLE) for the allele counts (not necessarily the same as the AC), for each ALT allele, in the same order as listed\">\n",
        "##INFO=<ID=MLEAF,Number=A,Type=Float,Description=\"Maximum likelihood expectation (MLE) for the allele frequency (not necessarily the same as the AF), for each ALT allele, in the same order as listed\">\n",
        "##contig=<ID=chr22,length=40001>\n",
        "##source=HaplotypeCaller\n",
        "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\ttestN\n",
        "chr22\t1\t.\tA\t<NON_REF>\t.\t.\tEND=1951\tGT:DP:GQ:MIN_DP:PL\t0/0:0:0:0:0,0,0\n",
        "chr22\t1952\t.\tT\t<NON_REF>\t.\t.\tEND=1953\tGT:DP:GQ:MIN_DP:PL\t0/0:1:3:1:0,3,25\n",
        "chr22\t1954\t.\tT\t<NON_REF>\t.\t.\tEND=1954\tGT:DP:GQ:MIN_DP:PL\t0/0:1:0:1:0,0,0\n",
        "chr22\t1955\t.\tT\t<NON_REF>\t.\t.\tEND=1956\tGT:DP:GQ:MIN_DP:PL\t0/0:1:3:1:0,3,33\n",
        "chr22\t1982\trs7287620\tA\tG,<NON_REF>\t176.64\t.\tBaseQRankSum=0.000;DB;DP=211;ExcessHet=3.0103;MLEAC=1,0;MLEAF=0.500,0.00;MQRankSum=0.000;RAW_MQandDP=759600,211;ReadPosRankSum=1.092\tGT:AD:DP:GQ:PL:SB\t0/1:155,30,0:185:99:184,0,3246,648,3335,3984:77,78,15,15\n",
        "chr22\t2123\t.\tC\tG,<NON_REF>\t33.97\t.\tBaseQRankSum=0.967;DP=4;ExcessHet=3.0103;MLEAC=1,0;MLEAF=0.500,0.00;MQRankSum=0.000;RAW_MQandDP=14400,4;ReadPosRankSum=0.967\tGT:AD:DP:GQ:PL:SB\t0/1:1,2,0:3:1:41,0,1,43,7,50:0,1,1,1\n",
        "chr22\t3140\t.\tA\tG,<NON_REF>\t37.31\t.\tDP=2;ExcessHet=3.0103;MLEAC=1,0;MLEAF=0.500,0.00;RAW_MQandDP=7200,2\tGT:AD:DP:GQ:PL:SB\t1/1:0,2,0:2:6:49,6,0,49,6,49:0,0,1,1\n",
        "chr22\t3266\trs4008589\tT\tC,<NON_REF>\t481.06\t.\tDB;DP=20;ExcessHet=3.0103;MLEAC=2,0;MLEAF=1.00,0.00;RAW_MQandDP=72000,20\tGT:AD:DP:GQ:PL:SB\t1/1:0,20,0:20:60:495,60,0,495,60,495:0,0,10,10\n",
        "chr22\t3413\t.\tT\tG,TG,<NON_REF>\t78.64\t.\tBaseQRankSum=-1.318;DP=17;ExcessHet=3.0103;MLEAC=1,0,0;MLEAF=0.500,0.00,0.00;MQRankSum=0.000;RAW_MQandDP=61200,17;ReadPosRankSum=2.365\tGT:AD:DP:GQ:PL:SB\t0/1:8,5,2,0:15:44:86,0,108,44,85,250,107,136,225,271:6,2,6,1\n",
        );
        let parsed = parse_vcf_reader(Cursor::new(text)).unwrap();
        let calls: Vec<(u64, &str, &str, u8)> = parsed
            .variants
            .iter()
            .map(|item| (item.position, item.reference.as_str(), item.alternate.as_str(), item.copies))
            .collect();
        assert_eq!(calls, vec![(1982, "A", "G", 1), (3266, "T", "C", 2), (3413, "T", "G", 1)]);
        assert!(parsed.variants.iter().all(|item| item.chromosome == "22"));
        // Both rsID-bearing SNVs also feed the array-style genotype table; the rsID-less one does not.
        assert_eq!(parsed.records.len(), 2);
        let warnings = parsed.diagnostics.warnings.join(" ");
        assert!(warnings.contains("2 calls below the depth or genotype-quality thresholds were skipped"), "{warnings}");
        // <NON_REF> is a GATK placeholder allele, never a variant.
        assert!(!warnings.contains("symbolic"), "{warnings}");
    }

    /// DeepVariant-style records: phased genotypes, a `RefCall` filter, a spanning-deletion `*` allele in a compound
    /// call, and a haploid male X call, all with the rich FORMAT fields callers emit.
    #[test]
    fn reads_deepvariant_style_phased_spanning_and_haploid_records() {
        let parsed = parse(concat!(
            "chr1\t100\t.\tA\tG\t30\tPASS\t.\tGT:GQ:DP:AD:VAF:PL\t1|0:50:30:15,15:0.5:50,0,60\n",
            "chr1\t200\t.\tAT\tA,*\t28\tPASS\t.\tGT:GQ:DP:AD:VAF:PL\t1/2:45:40:5,20,15:0.5,0.4:60,10,0,30,5,80\n",
            "chrX\t300\trs555\tC\tT\t40\tPASS\t.\tGT:GQ:DP\t1:60:25\n",
            "chr1\t400\t.\tA\tG\t5\tRefCall\t.\tGT:GQ:DP\t0/0:10:30\n",
        ))
        .unwrap();
        let calls: Vec<(&str, u64, &str, &str, u8, u8)> = parsed
            .variants
            .iter()
            .map(|item| {
                (item.chromosome.as_str(), item.position, item.reference.as_str(), item.alternate.as_str(), item.copies, item.ploidy)
            })
            .collect();
        assert_eq!(calls, vec![("1", 100, "A", "G", 1, 2), ("1", 200, "AT", "A", 1, 2), ("X", 300, "C", "T", 1, 1)]);
        let warnings = parsed.diagnostics.warnings.join(" ");
        assert!(warnings.contains("1 symbolic, structural or spanning"), "{warnings}");
        assert!(warnings.contains("1 variants that did not pass"), "{warnings}");
    }

    #[test]
    fn reads_symbolic_deletions_and_duplications_as_structural_variants_and_skips_the_rest() {
        let parsed = parse(concat!(
            "1\t1000\t.\tN\t<DEL>\t50\tPASS\tSVTYPE=DEL;END=2000\tGT\t0/1\n",
            "2\t5000\t.\tA\t<DUP:TANDEM>\t50\tPASS\tEND=9000;SVLEN=4000\tGT\t1/1\n",
            "3\t100\t.\tA\t<CNV>\t50\tPASS\tEND=500\tGT:CN\t0/1:1\n",
            "5\t700\t.\tA\t<DEL>\t50\tPASS\tSVLEN=-300\tGT\t0/1\n",
            // Skipped: normal copy number, too short, inversion, mobile element, no stated size.
            "3\t900\t.\tA\t<CNV>\t50\tPASS\tEND=1500\tGT:CN\t0/1:2\n",
            "1\t3000\t.\tA\t<DEL>\t50\tPASS\tSVLEN=-30\tGT\t0/1\n",
            "1\t4000\t.\tA\t<INV>\t50\tPASS\tEND=9000\tGT\t0/1\n",
            "1\t5000\t.\tA\t<DEL:ME:ALU>\t50\tPASS\tEND=6000\tGT\t0/1\n",
            "1\t6000\t.\tA\t<DUP>\t50\tPASS\t.\tGT\t0/1\n",
        ))
        .unwrap();
        assert!(parsed.variants.is_empty(), "a structural-only file has no small variants");
        let found: Vec<(&str, u64, u64, StructuralKind, u8)> = parsed
            .structural_variants
            .iter()
            .map(|item| (item.chromosome.as_str(), item.start, item.end, item.kind, item.copies))
            .collect();
        assert_eq!(
            found,
            vec![
                ("1", 1001, 2000, StructuralKind::Loss, 1),
                ("2", 5001, 9000, StructuralKind::Gain, 2),
                ("3", 101, 500, StructuralKind::Loss, 1),
                ("5", 701, 1000, StructuralKind::Loss, 1),
            ]
        );
        let warnings = parsed.diagnostics.warnings.join(" ");
        assert!(warnings.contains("4 deletions or duplications"), "{warnings}");
        assert!(warnings.contains("5 symbolic, structural or spanning alleles were skipped"), "{warnings}");
        assert!(warnings.contains("Only deletions and duplications"), "{warnings}");
        assert!(!warnings.contains("Copy-number changes, structural variants and repeat expansions are not detected"));
    }

    #[test]
    fn reads_gzip_files_including_multi_member_bgzip() {
        let text = format!("{HEADER}1\t9\t.\tA\tG\t.\tPASS\t.\tGT\t0/1\n");
        let (first, second) = text.split_at(text.len() / 2);
        let mut bytes = Vec::new();
        for part in [first, second] {
            let mut encoder = GzEncoder::new(Vec::new(), Compression::fast());
            encoder.write_all(part.as_bytes()).unwrap();
            bytes.extend(encoder.finish().unwrap());
        }
        let dir = std::env::temp_dir().join(format!("dna_tools_vcf_gz_{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("sample.vcf.gz");
        std::fs::write(&path, bytes).unwrap();
        assert!(is_vcf_path(&path));
        let parsed = parse_vcf_file(&path, &|_| {}).unwrap();
        assert_eq!(parsed.variants.len(), 1);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
