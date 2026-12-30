// ./src-tauri/src/parser.rs
/*
Module Docstring:
Purpose: Validated parser for raw genomic data files (AncestryDNA and 23andMe
formats), including CSV/TSV files and ZIP archives. Sequencing VCF files are read by `vcf.rs` and routed there
from `parse_dna_file_with_metadata`.
Responsibilities:
- Detect vendor format from an explicit header before parsing data rows.
- Preserve no-call values while reporting malformed and duplicate rows.
- Normalize chromosome aliases without silently accepting unknown contigs.
- Produce privacy-safe import diagnostics and provenance metadata.
- Hold the file check's parse in memory for the import that follows it (`CheckedImport`).
Coordinate contract:
- Vendor positions are 1-based inclusive and remain 1-based in SnpRecord.
- Liftover converts the input to 0-based half-open chain coordinates and
  converts the mapped result back to 1-based inclusive before database write.
*/

use csv::{ReaderBuilder, Trim};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::SystemTime;

const MAX_DETECTION_LINES: usize = 200;
const MAX_ZIP_ENTRIES: usize = 32;
const MAX_UNCOMPRESSED_BYTES: u64 = 250 * 1024 * 1024;

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct SnpRecord {
    pub rsid: String,
    pub chromosome: String,
    /// Source-export coordinate: 1-based inclusive. The database stores it in
    /// the assembly-specific column after import normalization.
    pub position: u64,
    pub allele1: String,
    pub allele2: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileFormat {
    AncestryDna,
    TwentyThreeAndMe,
    Unknown,
}

impl FileFormat {
    pub fn label(self) -> &'static str {
        match self {
            Self::AncestryDna => "AncestryDNA",
            Self::TwentyThreeAndMe => "23andMe",
            Self::Unknown => "Unknown",
        }
    }
}

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct ParseDiagnostics {
    pub format: String,
    pub vendor: String,
    pub delimiter: String,
    pub source_build: String,
    pub coordinate_system: String,
    pub allele_orientation: String,
    pub total_rows: usize,
    pub accepted_rows: usize,
    pub malformed_rows: usize,
    pub duplicate_rows: usize,
    pub warnings: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct ImportProvenance {
    pub import_id: String,
    pub source_file_name: String,
    pub source_file_sha256: String,
    pub diagnostics: ParseDiagnostics,
    pub liftover_mapped_rows: usize,
    pub liftover_unmapped_rows: usize,
}

impl ImportProvenance {
    pub fn new(import_id: String, source_file_name: String, source_file_sha256: String, diagnostics: ParseDiagnostics) -> Self {
        Self {
            import_id,
            source_file_name,
            source_file_sha256,
            diagnostics,
            liftover_mapped_rows: 0,
            liftover_unmapped_rows: 0,
        }
    }
}

#[derive(Debug, Clone)]
pub struct ParsedGenome {
    pub records: Vec<SnpRecord>,
    pub diagnostics: ParseDiagnostics,
    /// Carried SNVs and indels from a sequencing VCF. Empty for array exports.
    pub sequence_variants: Vec<crate::vcf::SequenceVariant>,
    pub structural_variants: Vec<crate::vcf::StructuralVariant>,
}

/// The exact file a check parsed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SourceIdentity {
    path: PathBuf,
    size: u64,
    modified: Option<SystemTime>,
    sha256: String,
}

impl SourceIdentity {
    /// `sha256` is the hash of the content the caller just read.
    pub fn of(path: &Path, sha256: String) -> Result<Self, String> {
        let metadata = std::fs::metadata(path).map_err(|e| format!("Failed to read the import file: {e}"))?;
        Ok(Self {
            path: path.to_path_buf(),
            size: metadata.len(),
            modified: metadata.modified().ok(),
            sha256,
        })
    }
}

/// The parse made by the last file check, so the import that follows does not read and parse the
/// file a second time. It holds genotypes: it lives in memory only, is never written or logged, and
/// is dropped when an import asks for it, the next check starts or the person cancels.
pub struct CheckedImport(Mutex<Option<(SourceIdentity, ParsedGenome)>>);

impl CheckedImport {
    pub const fn new() -> Self {
        Self(Mutex::new(None))
    }

    fn slot(&self) -> MutexGuard<'_, Option<(SourceIdentity, ParsedGenome)>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn store(&self, source: SourceIdentity, parsed: ParsedGenome) {
        *self.slot() = Some((source, parsed));
    }

    /// The stored parse when it is of exactly `source`. The slot is emptied either way.
    pub fn take(&self, source: &SourceIdentity) -> Option<ParsedGenome> {
        self.slot()
            .take()
            .filter(|(checked, _)| checked == source)
            .map(|(_, parsed)| parsed)
    }

    pub fn clear(&self) {
        *self.slot() = None;
    }
}

impl Default for CheckedImport {
    fn default() -> Self {
        Self::new()
    }
}

/// Import labels for array exports whose layout is recognised but whose producer the file does not state.
/// The layout is shared by many services, so these labels claim a layout, never a vendor.
pub const ANCESTRY_LAYOUT_LABEL: &str = "AncestryDNA-style layout (vendor not stated)";
pub const TWENTY_THREE_LAYOUT_LABEL: &str = "23andMe-style layout (vendor not stated)";

/// Every label the array importer can write into `ParseDiagnostics::format` and `vendor` for a recognised
/// consumer-array export. `source_capability` allow-lists these; keep the two in step. The first three are
/// the labels older imports were stored with.
pub const ARRAY_SOURCE_LABELS: [&str; 8] = [
    "AncestryDNA",
    "23andMe",
    RESULT_COLUMN_VENDOR,
    "MyHeritage",
    "FamilyTreeDNA",
    "Living DNA",
    ANCESTRY_LAYOUT_LABEL,
    TWENTY_THREE_LAYOUT_LABEL,
];

/// Vendor names recognised in a file's own comment lines, as (lower-case needle, label).
const DECLARED_VENDORS: [(&str, &str); 7] = [
    ("living dna", "Living DNA"),
    ("livingdna", "Living DNA"),
    ("myheritage", "MyHeritage"),
    ("familytreedna", "FamilyTreeDNA"),
    ("family tree dna", "FamilyTreeDNA"),
    ("ancestrydna", "AncestryDNA"),
    ("23andme", "23andMe"),
];

/// The vendor a file names in its `#` comment lines. Returns a vendor only when exactly one is named: a file
/// that mentions several (for example one converted from another service) does not state its producer.
fn declared_vendor(metadata_text: &str) -> Option<&'static str> {
    let comments = metadata_text
        .lines()
        .filter(|line| line.trim_start().starts_with('#'))
        .collect::<Vec<_>>()
        .join("\n")
        .to_ascii_lowercase();
    let mut found: Vec<&'static str> = Vec::new();
    for (needle, label) in DECLARED_VENDORS {
        if comments.contains(needle) && !found.contains(&label) {
            found.push(label);
        }
    }
    if found.len() == 1 { found.first().copied() } else { None }
}

/// Marker for "columns are separated by runs of spaces or tabs". The csv crate takes one byte, so rows in this
/// mode are split by hand.
const WHITESPACE_DELIMITER: u8 = b' ';
/// Data rows sampled after the header to confirm the separator.
const DELIMITER_SAMPLE_ROWS: usize = 8;

#[derive(Debug, Clone)]
struct DetectedFile {
    format: FileFormat,
    delimiter: u8,
    source_build: String,
    allele_orientation: String,
    has_header: bool,
    /// Text lines (not `#` comments) came before the column header; rows are skipped until the header is seen.
    junk_before_header: bool,
    /// Vendor name when the header identifies a vendor that shares the four-column 23andMe layout.
    vendor_name: Option<&'static str>,
    /// Vendor named in the file's own comment lines, when exactly one is named.
    declared_vendor: Option<&'static str>,
}

impl DetectedFile {
    /// The label written to both `format` and `vendor`. A vendor is named only when the file states it, or when
    /// the header is specific to that vendor; otherwise the label names the layout and says the vendor is not stated.
    fn source_label(&self) -> &'static str {
        if let Some(name) = self.declared_vendor {
            return name;
        }
        if let Some(name) = self.vendor_name {
            return name;
        }
        match self.format {
            FileFormat::AncestryDna if self.has_header => self.format.label(),
            FileFormat::AncestryDna => ANCESTRY_LAYOUT_LABEL,
            FileFormat::TwentyThreeAndMe => TWENTY_THREE_LAYOUT_LABEL,
            FileFormat::Unknown => "Generic genomic export",
        }
    }

    fn delimiter_label(&self) -> String {
        match self.delimiter {
            b'\t' => "TSV".to_string(),
            b',' => "CSV".to_string(),
            WHITESPACE_DELIMITER => "whitespace-separated text".to_string(),
            _ => "delimited text".to_string(),
        }
    }
}

fn normalize_header_field(value: &str) -> String {
    value
        .trim()
        .trim_start_matches('#')
        .trim_matches('"')
        .to_ascii_lowercase()
        .replace([' ', '_', '-'], "")
}

/// `normalize_header_field(value) == word` without allocating, for the check made on every row.
fn header_field_is(value: &str, word: &str) -> bool {
    value
        .trim()
        .trim_start_matches('#')
        .trim_matches('"')
        .chars()
        .filter(|c| !matches!(c, ' ' | '_' | '-'))
        .map(|c| c.to_ascii_lowercase())
        .eq(word.chars())
}

fn split_probe_line(line: &str) -> Vec<String> {
    let value = line.trim().trim_start_matches('#').trim();
    let delimiter = if value.contains('\t') {
        '\t'
    } else if value.contains(',') {
        ','
    } else {
        ' '
    };
    value
        .split(delimiter)
        .filter(|field| !field.trim().is_empty())
        .map(normalize_header_field)
        .collect()
}

fn delimiter_for_line(line: &str) -> u8 {
    if line.contains('\t') { b'\t' } else { b',' }
}

/// Field count of `line` under `delimiter`, ignoring empty trailing fields (a stray trailing tab or comma).
fn field_count_for(line: &str, delimiter: u8) -> usize {
    let fields: Vec<&str> = match delimiter {
        WHITESPACE_DELIMITER => line.split_whitespace().collect(),
        other => line.split(other as char).collect(),
    };
    let mut end = fields.len();
    while end > 0 && fields[end - 1].trim().is_empty() {
        end -= 1;
    }
    end
}

/// Chooses the separator the data rows actually use. The header line suggests one (`fallback`), but a header
/// edited or exported separately from its rows can disagree with them, which would make every row look like a
/// single column. Candidates are scored by how many sampled rows give the layout's column count; ties keep the
/// header's choice, then tab, comma, whitespace.
fn infer_delimiter(sample: &[String], expected_columns: usize, fallback: u8) -> u8 {
    if sample.is_empty() {
        return fallback;
    }
    let mut best = (fallback, 0usize);
    for candidate in [fallback, b'\t', b',', WHITESPACE_DELIMITER] {
        let matches = sample
            .iter()
            .filter(|line| field_count_for(line, candidate) == expected_columns)
            .count();
        if matches > best.1 {
            best = (candidate, matches);
        }
    }
    best.0
}

/// Drops a leading UTF-8 byte order mark so a file saved by an editor that adds one is still read from its
/// first character (a mark in front of `#` hides the comment marker and the header).
fn skip_utf8_bom<R: BufRead>(reader: &mut R) -> Result<(), String> {
    let starts_with_bom = reader
        .fill_buf()
        .map_err(|e| format!("Error reading file start: {e}"))?
        .starts_with(&[0xEF, 0xBB, 0xBF]);
    if starts_with_bom {
        reader.consume(3);
    }
    Ok(())
}

/// Reads one line as text. Bytes that are not valid UTF-8 (a copyright sign in a vendor comment saved as
/// Latin-1, for example) become replacement characters instead of failing the whole import.
fn read_text_line<R: BufRead>(reader: &mut R, buffer: &mut Vec<u8>) -> Result<Option<String>, String> {
    buffer.clear();
    let read = reader
        .read_until(b'\n', buffer)
        .map_err(|e| format!("Error reading header line: {e}"))?;
    if read == 0 {
        return Ok(None);
    }
    Ok(Some(String::from_utf8_lossy(buffer).into_owned()))
}

fn looks_like_ancestry_header(fields: &[String]) -> bool {
    fields.len() >= 5
        && fields.iter().any(|field| field == "rsid" || field == "marker")
        && fields.iter().any(|field| field == "allele1")
        && fields.iter().any(|field| field == "allele2")
        && fields.iter().any(|field| field == "chromosome" || field == "chr")
        && fields.iter().any(|field| field == "position" || field == "pos")
}

/// MyHeritage and FamilyTreeDNA export `RSID,CHROMOSOME,POSITION,RESULT` (comma-separated, quoted); the layout is
/// otherwise the same as 23andMe's four columns, so only the genotype column name differs.
const RESULT_COLUMN_VENDOR: &str = "MyHeritage / FamilyTreeDNA";

fn uses_result_column(fields: &[String]) -> bool {
    fields.iter().any(|field| field == "result") && !fields.iter().any(|field| field == "genotype" || field == "call")
}

fn looks_like_23andme_header(fields: &[String]) -> bool {
    fields.len() >= 4
        && fields.iter().any(|field| field == "rsid" || field == "marker")
        && fields.iter().any(|field| matches!(field.as_str(), "genotype" | "call" | "result"))
        && fields.iter().any(|field| field == "chromosome" || field == "chr")
        && fields.iter().any(|field| field == "position" || field == "pos")
}

fn infer_build_and_orientation(text: &str, format: FileFormat) -> (String, String) {
    let lower = text.to_ascii_lowercase();
    let build = if lower.contains("grch38") || lower.contains("hg38") || lower.contains("build 38") {
        "GRCh38".to_string()
    } else if lower.contains("grch37") || lower.contains("hg19") || lower.contains("build 37") {
        "GRCh37".to_string()
    } else if matches!(format, FileFormat::AncestryDna | FileFormat::TwentyThreeAndMe) {
        "GRCh37 (vendor default; header did not state build)".to_string()
    } else {
        "Unknown".to_string()
    };

    // Vendors write "forward (+) strand", "plus strand", or "+ strand".
    let strand_text = lower
        .replace("(+)", " ")
        .replace("(-)", " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let orientation = if strand_text.contains("reverse strand")
        || strand_text.contains("minus strand")
        || strand_text.contains(" - strand")
    {
        "reverse-strand (vendor header)".to_string()
    } else if strand_text.contains("forward strand")
        || strand_text.contains("plus strand")
        || strand_text.contains(" + strand")
    {
        "forward-strand (vendor header)".to_string()
    } else {
        "Unknown (vendor strand not stated)".to_string()
    };
    (build, orientation)
}

fn coordinate_system_for_build(source_build: &str) -> String {
    if source_build.to_ascii_uppercase().contains("GRCH38") {
        "1-based inclusive GRCh38 source coordinates; GRCh37 is retained when inverse liftover maps".to_string()
    } else {
        "1-based inclusive input; GRCh37 database coordinates".to_string()
    }
}

fn detect_file_info_from_reader<R: BufRead>(mut reader: R) -> Result<DetectedFile, String> {
    skip_utf8_bom(&mut reader)?;
    let mut buffer = Vec::new();
    let mut metadata_text = String::new();
    let mut first_data_shape: Option<(usize, u8)> = None;
    let mut junk_lines = 0usize;
    // (format, vendor name, header line) once a column header has been found.
    let mut header: Option<(FileFormat, Option<&'static str>, String)> = None;
    let mut sample: Vec<String> = Vec::new();

    for _ in 0..MAX_DETECTION_LINES {
        let Some(line) = read_text_line(&mut reader, &mut buffer)? else {
            break;
        };
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let is_comment = trimmed.starts_with('#');
        if header.is_some() {
            // After the header: only collect data rows to confirm the separator.
            if !is_comment {
                sample.push(trimmed.to_string());
                if sample.len() >= DELIMITER_SAMPLE_ROWS {
                    break;
                }
            }
            continue;
        }
        metadata_text.push_str(trimmed);
        metadata_text.push('\n');

        let fields = split_probe_line(trimmed);
        if fields.is_empty() {
            continue;
        }
        if looks_like_ancestry_header(&fields) {
            header = Some((FileFormat::AncestryDna, None, trimmed.to_string()));
            continue;
        }
        if looks_like_23andme_header(&fields) {
            let vendor_name = uses_result_column(&fields).then_some(RESULT_COLUMN_VENDOR);
            header = Some((FileFormat::TwentyThreeAndMe, vendor_name, trimmed.to_string()));
            continue;
        }
        if !is_comment {
            junk_lines += 1;
            if first_data_shape.is_none() {
                first_data_shape = Some((fields.len(), delimiter_for_line(trimmed)));
            }
            if sample.len() < DELIMITER_SAMPLE_ROWS {
                sample.push(trimmed.to_string());
            }
        }
    }

    if let Some((format, vendor_name, header_line)) = header {
        let expected = if format == FileFormat::AncestryDna { 5 } else { 4 };
        let delimiter = infer_delimiter(&sample, expected, delimiter_for_line(&header_line));
        let (source_build, allele_orientation) = infer_build_and_orientation(&metadata_text, format);
        return Ok(DetectedFile {
            format,
            delimiter,
            source_build,
            allele_orientation,
            has_header: true,
            junk_before_header: junk_lines > 0,
            vendor_name,
            declared_vendor: declared_vendor(&metadata_text),
        });
    }

    let (field_count, fallback) = first_data_shape.unwrap_or((0, b'\t'));
    let format = if field_count >= 5 {
        FileFormat::AncestryDna
    } else if field_count == 4 {
        FileFormat::TwentyThreeAndMe
    } else {
        FileFormat::Unknown
    };
    let expected = if format == FileFormat::AncestryDna { 5 } else { 4 };
    let delimiter = infer_delimiter(&sample, expected, fallback);
    let (source_build, allele_orientation) = infer_build_and_orientation(&metadata_text, format);
    Ok(DetectedFile {
        format,
        delimiter,
        source_build,
        allele_orientation,
        has_header: false,
        junk_before_header: false,
        vendor_name: None,
        declared_vendor: declared_vendor(&metadata_text),
    })
}

/// Detects the file format from a buffered reader by inspecting an explicit
/// vendor header, with a conservative headerless fallback for 4/5-column data.
pub fn detect_format_from_reader<R: BufRead>(reader: R) -> Result<FileFormat, String> {
    Ok(detect_file_info_from_reader(reader)?.format)
}

pub(crate) fn normalize_chromosome(chr: &str) -> Option<String> {
    let mut clean = chr.trim().to_ascii_uppercase();
    if let Some(stripped) = clean.strip_prefix("CHR") {
        clean = stripped.to_string();
    }
    let normalized = match clean.as_str() {
        "23" => "X",
        "24" => "Y",
        // Ancestry's legacy numeric export uses 25 for the
        // pseudoautosomal/X-coordinate group and 26 for mitochondrial data.
        // PAR positions in that export are reported against the X reference
        // coordinates, so retaining them as X keeps liftover and coordinate
        // matching on the standard reference chromosome.
        "25" => "X",
        "26" => "MT",
        "M" => "MT",
        // Listed, not parsed, so "01" stays unknown; building 22 strings per row was slow.
        value @ ("1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "13"
        | "14" | "15" | "16" | "17" | "18" | "19" | "20" | "21" | "22" | "X" | "Y" | "MT") => value,
        _ => return None,
    };
    Some(normalized.to_string())
}

fn normalize_allele(value: &str) -> Option<String> {
    let clean = value.trim().to_ascii_uppercase();
    if clean.is_empty() {
        return Some("-".to_string());
    }
    if clean.len() > 4
        || !clean
            .chars()
            .all(|c| matches!(c, 'A' | 'C' | 'G' | 'T' | 'N' | 'I' | 'D' | '?' | '-' | '0'))
    {
        return None;
    }
    Some(clean)
}

/// Splits a 23andMe genotype string (e.g. AA, AG, -, --, or A) into two
/// allele fields while preserving no-call state.
fn parse_twenty_three_genotype(genotype: &str) -> Option<(String, String)> {
    let clean = genotype.trim().to_ascii_uppercase();
    if clean.is_empty() || clean == "-" || clean == "--" || clean == "00" || clean == "??" {
        return Some(("-".to_string(), "-".to_string()));
    }
    let chars: Vec<char> = clean.chars().collect();
    if chars.len() == 1 {
        return normalize_allele(&chars[0].to_string()).map(|allele| (allele, "-".to_string()));
    }
    if chars.len() == 2 {
        let first = normalize_allele(&chars[0].to_string())?;
        let second = normalize_allele(&chars[1].to_string())?;
        return Some((first, second));
    }
    None
}

fn field<'a>(fields: &'a [&'a str], index: usize) -> &'a str {
    fields.get(index).copied().unwrap_or("")
}

/// A line that is only a short text heading, such as the "Pre-verification SNPs" line Ancestry writes between its
/// main block of rows and a second block that repeats the column header. Letters, spaces and hyphens only: any
/// digit or other punctuation means it could be a damaged data row, which must still be reported as malformed.
fn is_section_label(fields: &[&str], delimiter: u8) -> bool {
    // Every data row has a digit and no heading does, so rows leave here without allocating.
    if fields.iter().any(|field| field.bytes().any(|byte| byte.is_ascii_digit())) {
        return false;
    }
    let non_empty: Vec<&str> = fields.iter().map(|field| field.trim()).filter(|field| !field.is_empty()).collect();
    if non_empty.is_empty() || (delimiter != WHITESPACE_DELIMITER && non_empty.len() != 1) {
        return false;
    }
    let text = non_empty.join(" ");
    (3..=60).contains(&text.len())
        && text.chars().any(char::is_alphabetic)
        && text.chars().all(|c| c.is_alphabetic() || c == ' ' || c == '-')
}

/// Drops empty fields past `keep` (a stray trailing tab or comma), so only real extra columns count.
fn without_trailing_empty<'a>(fields: &'a [&'a str], keep: usize) -> &'a [&'a str] {
    let mut end = fields.len();
    while end > keep && fields[end - 1].trim().is_empty() {
        end -= 1;
    }
    &fields[..end]
}

fn parse_record(fields: &[&str], format: FileFormat) -> Result<SnpRecord, String> {
    let fields = match format {
        FileFormat::AncestryDna => without_trailing_empty(fields, 5),
        FileFormat::TwentyThreeAndMe => without_trailing_empty(fields, 4),
        FileFormat::Unknown => fields,
    };
    let (rsid, chromosome, position_text, allele1, allele2) = match format {
        FileFormat::AncestryDna => {
            if fields.len() != 5 {
                return Err(format!("expected five columns, found {}", fields.len()));
            }
            (
                field(fields, 0),
                field(fields, 1),
                field(fields, 2),
                field(fields, 3),
                field(fields, 4),
            )
        }
        FileFormat::TwentyThreeAndMe => {
            if fields.len() != 4 {
                return Err(format!("expected four columns, found {}", fields.len()));
            }
            let alleles = parse_twenty_three_genotype(field(fields, 3))
                .ok_or_else(|| "invalid genotype field".to_string())?;
            // Store owned strings outside this match; these temporary values
            // are copied into the final record below.
            let (allele1, allele2) = alleles;
            let record = build_record(field(fields, 0), field(fields, 1), field(fields, 2), &allele1, &allele2)?;
            return Ok(record);
        }
        FileFormat::Unknown => {
            if fields.len() >= 5 {
                (field(fields, 0), field(fields, 1), field(fields, 2), field(fields, 3), field(fields, 4))
            } else if fields.len() >= 4 {
                let alleles = parse_twenty_three_genotype(field(fields, 3))
                    .ok_or_else(|| "invalid genotype field".to_string())?;
                let (allele1, allele2) = alleles;
                return build_record(field(fields, 0), field(fields, 1), field(fields, 2), &allele1, &allele2);
            } else {
                return Err("expected at least four columns".to_string());
            }
        }
    };
    build_record(rsid, chromosome, position_text, allele1, allele2)
}

fn build_record(
    rsid: &str,
    chromosome: &str,
    position_text: &str,
    allele1: &str,
    allele2: &str,
) -> Result<SnpRecord, String> {
    let rsid = rsid.trim().to_string();
    if rsid.is_empty() {
        return Err("missing marker identifier".to_string());
    }
    let chromosome = normalize_chromosome(chromosome)
        .ok_or_else(|| "unknown chromosome alias".to_string())?;
    let position = position_text
        .trim()
        .parse::<u64>()
        .map_err(|_| "position is not an unsigned integer".to_string())?;
    if position == 0 {
        return Err("position must be a positive 1-based coordinate".to_string());
    }
    let allele1 = normalize_allele(allele1).ok_or_else(|| "invalid allele1 field".to_string())?;
    let allele2 = normalize_allele(allele2).ok_or_else(|| "invalid allele2 field".to_string())?;
    Ok(SnpRecord { rsid, chromosome, position, allele1, allele2 })
}

/// Parses a reader with validated row diagnostics. Genotype values are never
/// included in diagnostics or error messages.
fn parse_reader_with_metadata<R: BufRead>(mut reader: R, detected: &DetectedFile) -> Result<ParsedGenome, String> {
    skip_utf8_bom(&mut reader)?;
    let mut records: Vec<SnpRecord> = Vec::with_capacity(700_000);
    // Marker id to its index in `records`, so duplicates are compared without a second copy of every row.
    let mut seen: HashMap<String, usize> = HashMap::new();
    let mut total_rows = 0usize;
    let mut malformed_rows = 0usize;
    let mut duplicate_rows = 0usize;
    let mut preamble_rows = 0usize;
    let mut header_seen = !detected.junk_before_header;
    let mut warnings = Vec::new();

    let mut handle_row = |fields: &[&str]| -> Result<(), String> {
        if fields.iter().all(|field| field.trim().is_empty()) {
            return Ok(());
        }
        let is_header = || {
            // Every header names a position column; only then is the whole row worth normalising.
            if !fields.iter().any(|field| header_field_is(field, "position") || header_field_is(field, "pos")) {
                return false;
            }
            let normalized: Vec<String> = fields.iter().map(|field| normalize_header_field(field)).collect();
            looks_like_ancestry_header(&normalized) || looks_like_23andme_header(&normalized)
        };
        if !header_seen {
            // Text before the column header (a banner, a note added when the file was copied) is not data.
            if is_header() {
                header_seen = true;
            } else {
                preamble_rows += 1;
            }
            return Ok(());
        }
        if detected.has_header && is_header() {
            return Ok(());
        }
        if is_section_label(fields, detected.delimiter) {
            // A heading between two blocks of rows (Ancestry writes "Pre-verification SNPs"); no data to lose.
            return Ok(());
        }
        total_rows += 1;
        let record = match parse_record(fields, detected.format) {
            Ok(record) => record,
            Err(error) => {
                malformed_rows += 1;
                if warnings.len() < 3 {
                    warnings.push(format!("Malformed row skipped: {error}"));
                }
                return Ok(());
            }
        };
        let key = record.rsid.to_ascii_lowercase();
        if let Some(&previous) = seen.get(&key) {
            duplicate_rows += 1;
            if records[previous] != record {
                return Err(format!("Conflicting duplicate marker rows detected for {key}; import was not written."));
            }
            return Ok(());
        }
        seen.insert(key, records.len());
        records.push(record);
        Ok(())
    };

    if detected.delimiter == WHITESPACE_DELIMITER {
        let mut buffer = Vec::new();
        while let Some(line) = read_text_line(&mut reader, &mut buffer)? {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }
            let fields: Vec<&str> = trimmed.split_whitespace().collect();
            handle_row(&fields)?;
        }
    } else {
        let mut csv_reader = ReaderBuilder::new()
            .delimiter(detected.delimiter)
            .has_headers(false)
            .flexible(true)
            .trim(Trim::None)
            .comment(Some(b'#'))
            .from_reader(reader);
        for result in csv_reader.byte_records() {
            let record = result.map_err(|e| format!("Error reading delimited row: {e}"))?;
            let owned: Vec<std::borrow::Cow<str>> = record.iter().map(String::from_utf8_lossy).collect();
            let fields: Vec<&str> = owned.iter().map(|field| field.as_ref()).collect();
            handle_row(&fields)?;
        }
    }

    if records.is_empty() {
        return Err(format!("The selected DNA file did not contain any valid genotype records (rows checked: {total_rows}, malformed: {malformed_rows}, read as {}).", detected.delimiter_label()));
    }
    if preamble_rows > 0 {
        warnings.push(format!("{preamble_rows} line(s) of text before the column header were ignored."));
    }
    if malformed_rows > 0 {
        warnings.push(format!("{malformed_rows} malformed row(s) were skipped."));
    }
    if duplicate_rows > 0 {
        warnings.push(format!("{duplicate_rows} duplicate row(s) were ignored after validation."));
    }

    Ok(ParsedGenome {
        sequence_variants: Vec::new(),
        structural_variants: Vec::new(),
        diagnostics: ParseDiagnostics {
            format: detected.source_label().to_string(),
            vendor: detected.source_label().to_string(),
            delimiter: detected.delimiter_label(),
            source_build: detected.source_build.clone(),
            coordinate_system: coordinate_system_for_build(&detected.source_build),
            allele_orientation: detected.allele_orientation.clone(),
            total_rows,
            accepted_rows: records.len(),
            malformed_rows,
            duplicate_rows,
            warnings,
        },
        records,
    })
}

/// Backward-compatible parser entry point returning only validated records.
pub fn parse_reader<R: BufRead>(reader: R, format: FileFormat) -> Result<Vec<SnpRecord>, String> {
    let detected = DetectedFile {
        format,
        delimiter: b'\t',
        source_build: "Unknown".to_string(),
        allele_orientation: "Unknown".to_string(),
        has_header: true,
        junk_before_header: false,
        vendor_name: None,
        declared_vendor: None,
    };
    Ok(parse_reader_with_metadata(reader, &detected)?.records)
}

/// Parses a ZIP by selecting the best recognized genomic text entry rather
/// than blindly taking the first `.txt` file.
pub fn parse_zip_file_with_metadata<P: AsRef<Path>>(
    path: P,
    progress_callback: &dyn Fn(&str),
) -> Result<ParsedGenome, String> {
    progress_callback("Unpacking ZIP archive...");
    let file = File::open(path).map_err(|e| format!("Failed to open ZIP file: {e}"))?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("Invalid ZIP archive: {e}"))?;
    if archive.len() > MAX_ZIP_ENTRIES {
        return Err(format!("ZIP archive exceeds maximum of {MAX_ZIP_ENTRIES} entries"));
    }

    let mut total_size = 0u64;
    let mut best: Option<(usize, i32)> = None;
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| format!("ZIP entry error: {e}"))?;
        total_size = total_size.checked_add(entry.size()).ok_or_else(|| "ZIP size overflow".to_string())?;
        if total_size > MAX_UNCOMPRESSED_BYTES {
            return Err(format!("ZIP archive exceeds maximum uncompressed size of {MAX_UNCOMPRESSED_BYTES} bytes"));
        }
        if entry.is_dir() || entry.size() > MAX_UNCOMPRESSED_BYTES {
            continue;
        }
        let name = entry
            .name()
            .map_err(|e| format!("ZIP entry name error: {e}"))?
            .to_ascii_lowercase();
        if !(name.ends_with(".txt") || name.ends_with(".csv") || name.ends_with(".tsv")) {
            continue;
        }
        // macOS adds `__MACOSX/._name.txt` resource-fork stubs to zips; they are binary and never the genome.
        let file_name = name.rsplit('/').next().unwrap_or(&name);
        if name.starts_with("__macosx/") || file_name.starts_with("._") {
            continue;
        }
        let Ok(detected) = detect_file_info_from_reader(BufReader::new(&mut entry)) else {
            continue;
        };
        if detected.format == FileFormat::Unknown {
            continue;
        }
        let mut score = if detected.has_header { 100 } else { 10 };
        if name.contains("genome") || name.contains("dna") || name.contains("raw") {
            score += 5;
        }
        if best.as_ref().map(|(_, current)| score > *current).unwrap_or(true) {
            best = Some((i, score));
        }
    }
    let index = best.map(|(index, _)| index).ok_or_else(|| "No recognized genomic CSV/TSV/TXT file found inside the ZIP archive".to_string())?;

    let detected = {
        let mut entry_header = archive
            .by_index(index)
            .map_err(|e| format!("Failed to read ZIP entry: {e}"))?;
        detect_file_info_from_reader(BufReader::new(&mut entry_header))?
    };
    progress_callback("Parsing genetic records...");
    let entry_data = archive.by_index(index).map_err(|e| format!("Failed to read ZIP entry: {e}"))?;
    parse_reader_with_metadata(BufReader::new(entry_data), &detected)
}

/// Backward-compatible ZIP parser entry point returning only validated records.
pub fn parse_zip_file<P: AsRef<Path>>(
    path: P,
    progress_callback: &dyn Fn(&str),
) -> Result<Vec<SnpRecord>, String> {
    Ok(parse_zip_file_with_metadata(path, progress_callback)?.records)
}

/// Main parser entry point with diagnostics and provenance inputs.
pub fn parse_dna_file_with_metadata<P: AsRef<Path>, F: Fn(&str)>(
    path: P,
    progress_callback: F,
) -> Result<ParsedGenome, String> {
    let path_ref = path.as_ref();
    if crate::vcf::is_vcf_path(path_ref) {
        let parsed = crate::vcf::parse_vcf_file(path_ref, &progress_callback)?;
        return Ok(ParsedGenome {
            records: parsed.records,
            diagnostics: parsed.diagnostics,
            sequence_variants: parsed.variants,
            structural_variants: parsed.structural_variants,
        });
    }
    let is_zip = path_ref.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("zip"));
    if is_zip {
        return parse_zip_file_with_metadata(path_ref, &progress_callback);
    }

    progress_callback("Reading file...");
    let file = File::open(path_ref).map_err(|e| format!("Failed to open file: {e}"))?;
    let detected = detect_file_info_from_reader(BufReader::new(file))?;
    progress_callback("Parsing genetic records...");
    let file_parse = File::open(path_ref).map_err(|e| format!("Failed to open file: {e}"))?;
    parse_reader_with_metadata(BufReader::new(file_parse), &detected)
}

/// Backward-compatible parser entry point returning only records.
pub fn parse_dna_file<P: AsRef<Path>, F: Fn(&str)>(path: P, progress_callback: F) -> Result<Vec<SnpRecord>, String> {
    Ok(parse_dna_file_with_metadata(path, progress_callback)?.records)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Cursor, Write};
    use zip::ZipWriter;
    use zip::write::SimpleFileOptions;

    #[test]
    fn the_checked_parse_is_handed_over_once_and_only_for_the_same_content() {
        let path = std::env::temp_dir().join(format!("genomics_caddy_checked_import_{}.txt", std::process::id()));
        std::fs::write(&path, b"synthetic").expect("write fixture");
        let identity = |sha: &str| SourceIdentity::of(&path, sha.to_string()).expect("read fixture");
        let parsed = || parse_text(b"rs123\t1\t101\tA\tG\n").expect("parse fixture");
        let cache = CheckedImport::new();

        cache.store(identity("first"), parsed());
        assert_eq!(cache.take(&identity("first")).map(|p| p.records.len()), Some(1));
        assert!(cache.take(&identity("first")).is_none(), "a parse is used once");

        cache.store(identity("first"), parsed());
        assert!(cache.take(&identity("changed")).is_none());
        assert!(cache.take(&identity("first")).is_none(), "a mismatch drops the old parse");

        cache.store(identity("first"), parsed());
        cache.clear();
        assert!(cache.take(&identity("first")).is_none());

        cache.store(identity("first"), parsed());
        std::fs::write(&path, b"synthetic, but longer").expect("rewrite fixture");
        assert!(cache.take(&identity("first")).is_none(), "a rewritten file is parsed again");
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn the_row_shortcuts_agree_with_the_full_header_and_chromosome_rules() {
        for value in ["position", "# Position ", "\"POS\"", "po_s", "pos", "101", "rs1", "positions", ""] {
            for word in ["position", "pos"] {
                assert_eq!(header_field_is(value, word), normalize_header_field(value) == word, "{value:?} {word}");
            }
        }
        for number in 1..=22 {
            assert_eq!(normalize_chromosome(&format!("chr{number}")), Some(number.to_string()));
        }
        for unknown in ["0", "01", "27", "+1", ""] {
            assert_eq!(normalize_chromosome(unknown), None, "{unknown:?}");
        }
    }

    #[test]
    fn detects_ancestry_header_before_five_column_fallback() {
        let input = b"rsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\n";
        assert_eq!(detect_format_from_reader(Cursor::new(input)).unwrap(), FileFormat::AncestryDna);
    }

    #[test]
    fn detects_23andme_grch38_metadata_and_records_source_coordinate_contract() {
        let input = b"# This export uses genome build 38\n# rsid\tchromosome\tposition\tgenotype\nrs123\t1\t710\tAG\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.diagnostics.vendor, TWENTY_THREE_LAYOUT_LABEL, "no producer is named, so only the layout is claimed");
        assert_eq!(parsed.diagnostics.source_build, "GRCh38");
        assert!(parsed.diagnostics.coordinate_system.contains("GRCh38 source"));
        assert_eq!(parsed.records[0].position, 710);
    }

    #[test]
    fn reads_myheritage_and_familytreedna_quoted_result_files() {
        let input = b"\"RSID\",\"CHROMOSOME\",\"POSITION\",\"RESULT\"\n\"rs123\",\"1\",\"710\",\"AG\"\n\"rs456\",\"23\",\"900\",\"--\"\n\"rs789\",\"MT\",\"15\",\"A\"\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        assert!(file.has_header, "the header must be recognised, not read as data");
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.diagnostics.vendor, "MyHeritage / FamilyTreeDNA");
        assert_eq!(parsed.diagnostics.format, "MyHeritage / FamilyTreeDNA");
        assert_eq!(parsed.diagnostics.delimiter, "CSV");
        assert_eq!(parsed.diagnostics.malformed_rows, 0);
        assert_eq!(parsed.records.len(), 3);
        assert_eq!(parsed.records[1].chromosome, "X");
        assert_eq!(parsed.records[0].allele1, "A");
        assert_eq!(parsed.records[0].allele2, "G");
    }

    #[test]
    fn reads_living_dna_tab_separated_genotype_files_as_the_four_column_layout() {
        let input = b"# Living DNA\n# rsid\tchromosome\tposition\tgenotype\nrs123\t1\t710\tAG\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        assert!(file.has_header);
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.records.len(), 1);
        assert_eq!(parsed.diagnostics.malformed_rows, 0);
        assert_eq!(parsed.diagnostics.vendor, "Living DNA", "a file that names its producer is labelled with it");
        assert_eq!(parsed.diagnostics.format, "Living DNA");
    }

    fn label_for(input: &[u8]) -> String {
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.diagnostics.format, parsed.diagnostics.vendor);
        parsed.diagnostics.vendor
    }

    #[test]
    fn names_a_vendor_only_when_the_file_states_exactly_one() {
        let stated = b"# This data file generated by 23andMe at: Tue Jan 01 00:00:00 2019\n# rsid\tchromosome\tposition\tgenotype\nrs123\t1\t710\tAG\n";
        assert_eq!(label_for(stated), "23andMe");
        let ancestry = b"#AncestryDNA raw data download\nrsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\n";
        assert_eq!(label_for(ancestry), "AncestryDNA");
        // Two producers named, as in a converted file: nothing is stated, so only the layout is claimed.
        let converted = b"# Converted from AncestryDNA to 23andMe format\n# rsid\tchromosome\tposition\tgenotype\nrs123\t1\t710\tAG\n";
        assert_eq!(label_for(converted), TWENTY_THREE_LAYOUT_LABEL);
        // A producer named only in a data row or a header field is not a statement.
        let bare = b"rsid\tchromosome\tposition\tgenotype\nrs23andme\t1\t710\tAG\n";
        assert_eq!(label_for(bare), TWENTY_THREE_LAYOUT_LABEL);
    }

    #[test]
    fn headerless_files_claim_only_their_layout() {
        assert_eq!(label_for(b"rs123\t1\t101\tA\tG\n"), ANCESTRY_LAYOUT_LABEL);
        assert_eq!(label_for(b"rs123\t1\t710\tAG\n"), TWENTY_THREE_LAYOUT_LABEL);
    }

    #[test]
    fn every_label_the_importer_writes_for_an_array_is_allow_listed() {
        for label in [
            "AncestryDNA",
            "23andMe",
            "Living DNA",
            "MyHeritage",
            "FamilyTreeDNA",
            RESULT_COLUMN_VENDOR,
            ANCESTRY_LAYOUT_LABEL,
            TWENTY_THREE_LAYOUT_LABEL,
        ] {
            assert!(ARRAY_SOURCE_LABELS.contains(&label), "{label}");
        }
    }

    #[test]
    fn parses_ancestry_csv_with_explicit_build_and_orientation_headers() {
        let input = b"# build 37; forward strand\nrsid,chromosome,position,allele1,allele2\nrs123,1,101,A,G\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.diagnostics.vendor, "AncestryDNA");
        assert_eq!(parsed.diagnostics.delimiter, "CSV");
        assert_eq!(parsed.diagnostics.allele_orientation, "forward-strand (vendor header)");
        assert_eq!(parsed.records.len(), 1);
    }

    fn parse_text(input: &[u8]) -> Result<ParsedGenome, String> {
        let file = detect_file_info_from_reader(Cursor::new(input))?;
        parse_reader_with_metadata(Cursor::new(input), &file)
    }

    #[test]
    fn reads_an_ancestry_file_that_starts_with_a_byte_order_mark_and_extra_text() {
        let mut input = vec![0xEF, 0xBB, 0xBF];
        input.extend_from_slice(
            b"#AncestryDNA raw data download\n#This file was saved again\nDownloaded copy for sharing\nrsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\nrs124\t2\t202\tC\tT\n",
        );
        let parsed = parse_text(&input).unwrap();
        assert_eq!(parsed.records.len(), 2);
        assert_eq!(parsed.diagnostics.malformed_rows, 0);
        assert_eq!(parsed.diagnostics.vendor, "AncestryDNA");
        assert!(parsed.diagnostics.warnings.iter().any(|w| w.contains("before the column header were ignored")));
    }

    #[test]
    fn reads_ancestry_rows_separated_by_spaces_even_when_the_header_uses_tabs() {
        let input = b"#AncestryDNA raw data download\nrsid\tchromosome\tposition\tallele1\tallele2\nrs123 1 101 A G\nrs124   2   202   C   T\n";
        let parsed = parse_text(input).unwrap();
        assert_eq!(parsed.records.len(), 2);
        assert_eq!(parsed.diagnostics.malformed_rows, 0);
        assert_eq!(parsed.diagnostics.delimiter, "whitespace-separated text");
    }

    #[test]
    fn reads_an_ancestry_file_whose_header_and_rows_are_all_space_separated() {
        let input = b"rsid chromosome position allele1 allele2\nrs123 1 101 A G\nrs124 2 202 C T\n";
        let parsed = parse_text(input).unwrap();
        assert_eq!(parsed.records.len(), 2);
        assert_eq!(parsed.diagnostics.malformed_rows, 0);
    }

    #[test]
    fn ignores_a_stray_trailing_tab_but_not_a_real_extra_column() {
        let input = b"rsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\t\nrs124\t2\t202\tC\tT\tX\n";
        let parsed = parse_text(input).unwrap();
        assert_eq!(parsed.records.len(), 1);
        assert_eq!(parsed.diagnostics.malformed_rows, 1);
        assert!(parsed.diagnostics.warnings.iter().any(|w| w.contains("expected five columns, found 6")));
    }

    #[test]
    fn malformed_row_message_gives_the_column_count_and_never_the_genotype() {
        let input = b"rsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\nrs777\t3\t303\tC\n";
        let parsed = parse_text(input).unwrap();
        let message = parsed.diagnostics.warnings.join(" ");
        assert!(message.contains("expected five columns, found 4"));
        assert!(!message.contains("rs777") && !message.contains("303"));
    }

    #[test]
    fn reads_an_ancestry_file_with_a_pre_verification_second_block_without_review_warnings() {
        let input = b"#AncestryDNA raw data download\nrsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\n\nPre-verification SNPs\nrsid\tchromosome\tposition\tallele1\tallele2\nrs124\t2\t202\tC\tT\n";
        let parsed = parse_text(input).unwrap();
        assert_eq!(parsed.records.len(), 2);
        assert_eq!(parsed.diagnostics.malformed_rows, 0);
        assert_eq!(parsed.diagnostics.total_rows, parsed.diagnostics.accepted_rows);
        assert!(parsed.diagnostics.warnings.is_empty(), "{:?}", parsed.diagnostics.warnings);
    }

    #[test]
    fn a_damaged_single_column_row_is_still_malformed_not_a_heading() {
        let input = b"rsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\nrs124\n";
        let parsed = parse_text(input).unwrap();
        assert_eq!(parsed.diagnostics.malformed_rows, 1);
    }

    #[test]
    fn reads_a_file_whose_comment_line_is_not_valid_utf8() {
        let mut input = b"#AncestryDNA raw data download \xA9 2026\n".to_vec();
        input.extend_from_slice(b"rsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\n");
        let parsed = parse_text(&input).unwrap();
        assert_eq!(parsed.records.len(), 1);
    }

    #[test]
    fn a_failed_import_says_how_the_file_was_read() {
        let error = parse_text(b"rsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\n").unwrap_err();
        assert!(error.contains("read as TSV"), "{error}");
    }

    #[test]
    fn skips_macos_resource_fork_entries_when_reading_a_zip() {
        let path = std::env::temp_dir().join(format!(
            "genomics_caddy_zip_macos_stub_{}_{}",
            std::process::id(),
            std::thread::current()
                .name()
                .unwrap_or("test")
                .replace(|c: char| !c.is_ascii_alphanumeric(), "_")
        ));
        let file = File::create(&path).expect("create ZIP fixture");
        let mut archive = ZipWriter::new(file);
        archive
            .start_file("__MACOSX/._AncestryDNA.txt", SimpleFileOptions::default())
            .expect("start stub entry");
        archive.write_all(&[0x00, 0x05, 0x16, 0x07, 0xFF, 0xFE, 0x80, 0x81]).expect("write stub entry");
        archive
            .start_file("AncestryDNA.txt", SimpleFileOptions::default())
            .expect("start genome entry");
        archive
            .write_all(b"#AncestryDNA raw data download\nrsid\tchromosome\tposition\tallele1\tallele2\nrs123\t1\t101\tA\tG\n")
            .expect("write genome entry");
        archive.finish().expect("finish ZIP fixture");

        let parsed = parse_zip_file_with_metadata(&path, &|_| {}).expect("parse ZIP fixture");
        assert_eq!(parsed.records.len(), 1);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn recognizes_vendor_strand_wording_with_symbols() {
        for header in [
            "#Genotypes are reported on the forward (+) strand with respect to build 37",
            "# reported on the plus (+) strand",
            "# alleles are on the + strand",
        ] {
            let (_, orientation) = infer_build_and_orientation(header, FileFormat::AncestryDna);
            assert_eq!(orientation, "forward-strand (vendor header)", "{header}");
        }
        let (_, orientation) =
            infer_build_and_orientation("# reported on the reverse (-) strand", FileFormat::AncestryDna);
        assert_eq!(orientation, "reverse-strand (vendor header)");
    }

    #[test]
    fn parses_representative_synthetic_vendor_fixture_files() {
        let fixtures = [
            include_str!("../testdata/synthetic_23andme_grch38.txt"),
            include_str!("../testdata/synthetic_ancestry_grch37.csv"),
            include_str!("../testdata/synthetic_23andme_grch38.csv"),
            include_str!("../testdata/synthetic_ancestry_grch37.tsv"),
        ];
        let parsed = fixtures
            .iter()
            .map(|fixture| {
                let file = detect_file_info_from_reader(Cursor::new(fixture.as_bytes())).unwrap();
                parse_reader_with_metadata(Cursor::new(fixture.as_bytes()), &file).unwrap()
            })
            .collect::<Vec<_>>();

        assert_eq!(parsed[0].diagnostics.vendor, "23andMe");
        assert_eq!(parsed[0].diagnostics.source_build, "GRCh38");
        assert_eq!(parsed[0].records.len(), 2);
        assert_eq!(parsed[1].diagnostics.vendor, "AncestryDNA");
        assert_eq!(parsed[1].diagnostics.source_build, "GRCh37");
        assert_eq!(parsed[1].records.len(), 2);
        assert_eq!(parsed[2].diagnostics.vendor, "23andMe");
        assert_eq!(parsed[2].diagnostics.delimiter, "CSV");
        assert_eq!(parsed[2].records.len(), 2);
        assert_eq!(parsed[3].diagnostics.vendor, "AncestryDNA");
        assert_eq!(parsed[3].diagnostics.delimiter, "TSV");
        assert_eq!(parsed[3].records.len(), 2);
    }

    #[test]
    fn parses_csv_and_reports_malformed_and_duplicate_rows_without_genotype_logging() {
        let input = b"# build 37\nrsid,chromosome,position,genotype\nrs123,chr1,101,AG\nrs123,chr1,101,AG\nnot-a-row,chr?,bad,ZZ\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.records.len(), 1);
        assert_eq!(parsed.diagnostics.duplicate_rows, 1);
        assert_eq!(parsed.diagnostics.malformed_rows, 1);
        assert!(parsed.diagnostics.warnings.iter().all(|warning| !warning.contains("AG")));
    }

    #[test]
    fn preserves_one_based_position_and_no_call_state() {
        let input = b"rsid\tchromosome\tposition\tgenotype\nrs123\t23\t1\t--\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.records[0].position, 1);
        assert_eq!(parsed.records[0].chromosome, "X");
        assert_eq!(parsed.records[0].allele1, "-");
        assert_eq!(parsed.records[0].allele2, "-");
    }

    #[test]
    fn maps_ancestry_numeric_par_and_mitochondrial_aliases() {
        let input = b"rsid\tchromosome\tposition\tallele1\tallele2\nrspar\t25\t101\tA\tG\nrsmt\t26\t102\tC\tT\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        let parsed = parse_reader_with_metadata(Cursor::new(input), &file).unwrap();
        assert_eq!(parsed.records.len(), 2);
        assert_eq!(parsed.records[0].chromosome, "X");
        assert_eq!(parsed.records[1].chromosome, "MT");
        assert_eq!(parsed.diagnostics.malformed_rows, 0);
    }

    #[test]
    fn rejects_conflicting_duplicate_marker_rows() {
        let input = b"rsid\tchromosome\tposition\tgenotype\nrs123\t1\t101\tAG\nrs123\t1\t102\tAA\n";
        let file = detect_file_info_from_reader(Cursor::new(input)).unwrap();
        let error = parse_reader_with_metadata(Cursor::new(input), &file).unwrap_err();
        assert!(error.contains("Conflicting duplicate marker rows"));
    }

    #[test]
    fn selects_a_recognized_genome_entry_instead_of_the_first_text_entry() {
        let path = std::env::temp_dir().join(format!(
            "genomics_caddy_zip_parser_test_{}_{}",
            std::process::id(),
            // A test thread is named `parser::tests::...`; `:` is not a legal Windows file name character.
            std::thread::current()
                .name()
                .unwrap_or("test")
                .replace(|c: char| !c.is_ascii_alphanumeric(), "_")
        ));
        let file = File::create(&path).expect("create ZIP fixture");
        let mut archive = ZipWriter::new(file);
        archive
            .start_file("README.txt", SimpleFileOptions::default())
            .expect("start readme entry");
        archive.write_all(b"not a genome export").expect("write readme entry");
        archive
            .start_file("raw_genome.csv", SimpleFileOptions::default())
            .expect("start genome entry");
        archive
            .write_all(b"rsid,chromosome,position,genotype\nrs123,1,101,AG\n")
            .expect("write genome entry");
        archive.finish().expect("finish ZIP fixture");

        let parsed = parse_zip_file_with_metadata(&path, &|_| {}).expect("parse ZIP fixture");
        assert_eq!(parsed.diagnostics.vendor, TWENTY_THREE_LAYOUT_LABEL);
        assert_eq!(parsed.records.len(), 1);
        let _ = std::fs::remove_file(path);
    }
}
