// ./src-tauri/src/gene_screen.rs
/*
Module Docstring:
Purpose: Per-gene "rare syndrome" screen for genes the marker packs flag as clinically important but that an
ordinary SNP file rarely covers (for example SYNGAP1, SCN2A, CHD8, BRCA1, TSC2).
Responsibilities:
- Collect the gene symbols named by gene-panel marker entries (one "no personal result" row per panel today).
- For each gene, count ClinVar's known pathogenic / likely pathogenic germline variants, how many of those this
  file actually contains a call for (so a person can see whether the gene was really screened), and how many are
  carried according to the exact-allele scan that already ran.
Key Inputs: an open report connection with `clinvar.clinvar_reference` attached and the `genotypes` table.
Key Outputs: `GeneScreen` (counts and plain status words only).
Operational Notes:
- Output contains counts, gene symbols and condition names. Never alleles, genotype values or rsIDs.
- "Not found" is never a negative result: most pathogenic variants in these genes are rare, de novo or structural and
  are not on consumer chips. `status` and `testable_variants` exist so the UI can say exactly that.
*/

use rusqlite::Connection;
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};

/// Plausible length range for an HGNC symbol; filters prose words out of panel `gene` fields.
const MIN_GENE_SYMBOL_LEN: usize = 2;
const MAX_GENE_SYMBOL_LEN: usize = 12;

#[derive(Debug, Serialize, Clone, PartialEq, Eq, Default)]
pub struct GeneScreenEntry {
    pub gene: String,
    /// ClinGen gene-disease curations (Definitive, Strong or Moderate), most useful first. May be empty.
    pub conditions: Vec<String>,
    /// Distinct ClinVar germline pathogenic / likely pathogenic variants with an rsID in this gene.
    pub known_variants: u32,
    /// How many of those this file has a called genotype for.
    pub testable_variants: u32,
    /// Exact-allele matches already found in this gene by the genome-wide scan.
    pub carried_variants: u32,
    /// `variant_found`, `screened`, `limited`, `not_testable`, `no_reference`, `sequenced` or `coverage_unclear`.
    pub status: String,
    /// Sequencing files only: how many variant calls the file lists inside this gene's known-variant region.
    /// `None` for an array export, or when ClinVar gives the gene no usable region.
    pub file_calls_in_gene: Option<u32>,
    /// Named by a marker pack (curated), as opposed to added because ClinGen rates the gene Definitive or Strong.
    pub curated: bool,
    /// Every carried variant is a one-copy carrier pattern (recessive inheritance), not a likely-affecting one.
    pub carrier_only: bool,
}

#[derive(Debug, Serialize, Clone, Default)]
pub struct GeneScreen {
    /// `array` (a consumer SNP export) or `sequencing` (an exome or genome VCF).
    pub source: String,
    pub genes_screened: u32,
    pub genes_with_findings: u32,
    /// Genes in which this file has no call for any known pathogenic variant, or no call at all in the gene's region.
    pub genes_not_testable: u32,
    pub entries: Vec<GeneScreenEntry>,
}

pub const STATUS_VARIANT_FOUND: &str = "variant_found";
pub const STATUS_SCREENED: &str = "screened";
pub const STATUS_LIMITED: &str = "limited";
pub const STATUS_NOT_TESTABLE: &str = "not_testable";
pub const STATUS_NO_REFERENCE: &str = "no_reference";
/// Sequencing file with no pathogenic variant found. Whether the assay covered the gene cannot be known from a
/// variants-only VCF, so this is never a negative result by itself.
pub const STATUS_SEQUENCED: &str = "sequenced";
/// Sequencing file that lists no variant call at all inside the gene's known-variant region. Either the assay did not
/// cover the gene or the person matches the reference throughout; a variants-only VCF cannot tell which, but an
/// entirely empty stretch is unusual in a genome and common when an exome kit skips a gene.
pub const STATUS_COVERAGE_UNCLEAR: &str = "coverage_unclear";
/// Shortest known-variant region over which an empty stretch is treated as informative. A gene whose known variants
/// all sit within a few hundred bases can legitimately have no common variant calls nearby.
pub const MIN_INFORMATIVE_SPAN: i64 = 1_000;

/// Words that appear in the `gene` field of panel entries but are not gene symbols.
fn looks_like_gene_symbol(token: &str) -> bool {
    let len = token.len();
    if !(MIN_GENE_SYMBOL_LEN..=MAX_GENE_SYMBOL_LEN).contains(&len) {
        return false;
    }
    let mut chars = token.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    first.is_ascii_uppercase()
        && token
            .chars()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '-')
        && token.chars().any(|c| c.is_ascii_digit() || len <= 6)
        && !matches!(
            token,
            "HLA" | "MMR" | "RBC" | "MULTI" | "GENE" | "GENES" | "ESC" | "METABOLIC" | "AND" | "THE"
        )
        && !token.starts_with("HLA-")
        && !token.ends_with('-')
}

/// Gene symbols named by the `gene` field of one marker, e.g. "CHD8/SCN2A/SYNGAP1" -> three genes.
pub fn gene_symbols_in(field: &str) -> Vec<String> {
    field
        .split(|c: char| matches!(c, '/' | ',' | ';' | '&' | '(' | ')') || c.is_whitespace())
        .map(str::trim)
        .filter(|token| looks_like_gene_symbol(token))
        .map(str::to_string)
        .collect()
}

/// Genes to screen: every symbol named by a gene-panel marker.
pub fn panel_genes<'a>(markers: impl IntoIterator<Item = (&'a str, Option<&'a str>)>) -> Vec<String> {
    let mut genes = BTreeSet::new();
    for (gene_field, variant_type) in markers {
        let is_panel = variant_type.is_some_and(|kind| kind.eq_ignore_ascii_case("gene_panel"));
        if !is_panel {
            continue;
        }
        for gene in gene_symbols_in(gene_field) {
            genes.insert(gene);
        }
    }
    genes.into_iter().collect()
}

/// Genomic region spanned by a gene's known pathogenic variants in the profile's assembly.
#[derive(Debug, Clone, PartialEq, Eq)]
struct GeneSpan {
    chromosome: String,
    start: i64,
    end: i64,
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
struct GeneCounts {
    known: u32,
    testable: u32,
    span: Option<GeneSpan>,
}

fn status_for(
    known: u32,
    testable: u32,
    carried: u32,
    sequencing: bool,
    file_calls_in_gene: Option<u32>,
) -> &'static str {
    if carried > 0 {
        STATUS_VARIANT_FOUND
    } else if known > 0 && sequencing {
        if file_calls_in_gene == Some(0) {
            STATUS_COVERAGE_UNCLEAR
        } else {
            STATUS_SEQUENCED
        }
    } else if known == 0 {
        STATUS_NO_REFERENCE
    } else if testable == 0 {
        STATUS_NOT_TESTABLE
    } else if u64::from(testable) * 4 >= u64::from(known) {
        // A quarter or more of the known pathogenic variants can be read from this file.
        STATUS_SCREENED
    } else {
        STATUS_LIMITED
    }
}

/// The ClinVar rows the screen reads, with whether this profile has a called genotype for each, in a fixed order.
/// Columns: gene field, variation id, chromosome, VCF position, called flag.
///
/// Two plans matter, and both return the same rows:
/// - The `+c.assembly` keeps SQLite from walking the (assembly, chromosome, start) index and fetching each of six
///   million wide rows one by one (the old plan took minutes). With the partial covering index
///   `idx_clinvar_reference_screen` the screen reads a few hundred thousand narrow entries; without it (a ClinVar
///   file built before the index existed) it makes one sequential pass over the table.
/// - `called` is an `EXISTS` probe on the profile's `(sample_id, rsid)` key for each pathogenic row, instead of
///   loading every genotype rsID of the profile (millions) into a set first.
///
/// The `ORDER BY` reproduces the order the coordinates index gave: the first row of a gene decides which
/// chromosome its region is measured on, so the order must not depend on the plan.
fn screen_rows_sql(sequencing: bool, has_start_column: bool) -> String {
    // A ClinVar table without `start` never had the coordinates index either; order by what it has.
    let order = if has_start_column { "c.chromosome, c.start, c.rowid" } else { "c.chromosome, c.rowid" };
    let called = if sequencing {
        "1".to_string()
    } else {
        "EXISTS (SELECT 1 FROM main.genotypes AS g
                 WHERE g.sample_id = ?2 AND g.rsid = c.rsid
                   AND g.allele1 NOT IN ('', '-', '0') AND g.allele2 NOT IN ('', '-', '0'))"
            .to_string()
    };
    format!(
        "SELECT c.gene_symbol, c.variation_id, c.chromosome, c.position_vcf, {called}
         FROM clinvar.clinvar_reference AS c
         WHERE +c.assembly = ?1
           AND {predicate}
         ORDER BY {order}",
        predicate = crate::offline::report_indexes::pathogenic_screen_predicate("c.")
    )
}

/// Count known and testable pathogenic variants for every gene in one pass over ClinVar. A per-gene query would
/// re-scan the multi-gigabyte table for each gene; one pass over the qualifying rows (a few hundred thousand) is
/// seconds. Returns `(known, testable)` keyed by upper-case gene symbol.
fn count_known_and_testable(
    conn: &Connection,
    sample_id: i64,
    assembly: &str,
    sequencing: bool,
) -> Result<HashMap<String, GeneCounts>, String> {
    let has_start_column = conn
        .prepare("SELECT name FROM pragma_table_info('clinvar_reference', 'clinvar') WHERE name = 'start'")
        .and_then(|mut probe| probe.exists([]))
        .unwrap_or(false);
    let mut statement = conn
        .prepare(&screen_rows_sql(sequencing, has_start_column))
        .map_err(|error| format!("Prepare gene screen: {error}"))?;
    let map_row = |row: &rusqlite::Row<'_>| {
        Ok(ScreenRow {
            gene_field: row.get::<_, String>(0)?,
            variation_id: row.get::<_, String>(1)?,
            chromosome: row.get::<_, Option<String>>(2)?.unwrap_or_default(),
            position: row.get::<_, Option<i64>>(3)?,
            is_called: row.get::<_, i64>(4)? != 0,
        })
    };
    let rows = if sequencing {
        statement.query_map([assembly], map_row)
    } else {
        statement.query_map(rusqlite::params![assembly, sample_id], map_row)
    }
    .map_err(|error| format!("Run gene screen: {error}"))?;
    let mut collected = Vec::new();
    for row in rows {
        collected.push(row.map_err(|error| error.to_string())?);
    }
    Ok(tally_rows(collected))
}

/// One ClinVar row of the screen with the profile's call status already resolved.
struct ScreenRow {
    gene_field: String,
    variation_id: String,
    chromosome: String,
    position: Option<i64>,
    is_called: bool,
}

/// Fold the screen rows (in the order the query returns them) into per-gene counts and regions.
fn tally_rows(rows: Vec<ScreenRow>) -> HashMap<String, GeneCounts> {
    let mut known: HashMap<String, HashSet<String>> = HashMap::new();
    let mut testable: HashMap<String, HashSet<String>> = HashMap::new();
    let mut spans: HashMap<String, GeneSpan> = HashMap::new();
    for row in rows {
        let ScreenRow { gene_field, variation_id, chromosome, position, is_called } = row;
        let chromosome = chromosome.trim().to_ascii_uppercase();
        // ClinVar lists overlapping genes as "A;B"; the variant counts for each.
        for gene in gene_field.split(';').map(|part| part.trim().to_ascii_uppercase()) {
            if gene.is_empty() {
                continue;
            }
            known.entry(gene.clone()).or_default().insert(variation_id.clone());
            if let Some(position) = position.filter(|value| *value > 0 && !chromosome.is_empty()) {
                // A gene sits on one chromosome; a stray record on another contig must not stretch its region.
                let span = spans.entry(gene.clone()).or_insert_with(|| GeneSpan {
                    chromosome: chromosome.clone(),
                    start: position,
                    end: position,
                });
                if span.chromosome == chromosome {
                    span.start = span.start.min(position);
                    span.end = span.end.max(position);
                }
            }
            if is_called {
                testable.entry(gene).or_default().insert(variation_id.clone());
            }
        }
    }
    let count = |set: &HashSet<String>| u32::try_from(set.len()).unwrap_or(u32::MAX);
    known
        .into_iter()
        .map(|(gene, ids)| {
            let readable = testable.get(&gene).map_or(0, count);
            let span = spans.remove(&gene);
            (gene, GeneCounts { known: count(&ids), testable: readable, span })
        })
        .collect()
}

/// Per-gene facts gathered by the report before the screen is built.
pub struct ScreenContext<'a> {
    /// The profile came from a sequencing VCF: every known variant is readable in principle.
    pub sequencing: bool,
    /// Genes a marker pack names; always shown.
    pub curated: &'a BTreeSet<String>,
    /// Exact-allele matches already found, per gene.
    pub carried: &'a HashMap<String, u32>,
    /// Genes where every carried variant is a one-copy carrier pattern.
    pub carrier_only: &'a HashSet<String>,
    /// ClinGen disease labels per gene.
    pub conditions: &'a HashMap<String, Vec<String>>,
}

/// Builds the screen. `carried` maps gene symbol to the number of exact-allele matches already found,
/// `conditions` maps gene symbol to ClinGen disease labels, and `curated` holds the genes a marker pack names.
/// Genes outside `curated` that ClinVar has nothing checkable for are left out; curated genes are always kept so
/// a person looking up a named syndrome always gets an answer.
pub fn build_gene_screen(
    conn: &Connection,
    sample_id: i64,
    assembly: &str,
    genes: &[String],
    context: &ScreenContext<'_>,
) -> Result<GeneScreen, String> {
    if genes.is_empty() {
        return Ok(GeneScreen::default());
    }
    let counts = count_known_and_testable(conn, sample_id, assembly, context.sequencing)?;
    let mut calls_in_span = if context.sequencing {
        Some(
            conn.prepare(
                "SELECT COUNT(*) FROM sequence_variants
                 WHERE sample_id = ?1 AND chromosome = ?2 AND position BETWEEN ?3 AND ?4",
            )
            .map_err(|error| format!("Prepare gene coverage evidence: {error}"))?,
        )
    } else {
        None
    };
    let mut entries = BTreeMap::new();
    for gene in genes {
        let gene_counts = counts.get(gene).cloned().unwrap_or_default();
        let (known, testable) = (gene_counts.known, gene_counts.testable);
        let carried_variants = context.carried.get(gene).copied().unwrap_or(0);
        // Only a region wide enough that an empty stretch means something is judged.
        let file_calls_in_gene = match (&mut calls_in_span, &gene_counts.span) {
            (Some(statement), Some(span)) if span.end - span.start >= MIN_INFORMATIVE_SPAN => statement
                .query_row(rusqlite::params![sample_id, span.chromosome, span.start, span.end], |row| {
                    row.get::<_, i64>(0)
                })
                .ok()
                .map(|count| u32::try_from(count.max(0)).unwrap_or(u32::MAX)),
            _ => None,
        };
        let status = status_for(known, testable, carried_variants, context.sequencing, file_calls_in_gene);
        let is_curated = context.curated.contains(gene);
        if status == STATUS_NO_REFERENCE && !is_curated {
            continue;
        }
        entries.insert(
            gene.clone(),
            GeneScreenEntry {
                gene: gene.clone(),
                conditions: context.conditions.get(gene).cloned().unwrap_or_default(),
                known_variants: known,
                testable_variants: testable,
                carried_variants,
                status: status.to_string(),
                file_calls_in_gene,
                curated: is_curated,
                carrier_only: carried_variants > 0 && context.carrier_only.contains(gene),
            },
        );
    }
    // Findings first, then pack-named genes, then by how much of the gene the file can actually see.
    let mut entries: Vec<GeneScreenEntry> = entries.into_values().collect();
    entries.sort_by(|a, b| {
        (b.carried_variants > 0)
            .cmp(&(a.carried_variants > 0))
            .then_with(|| b.curated.cmp(&a.curated))
            .then_with(|| b.testable_variants.cmp(&a.testable_variants))
            .then_with(|| a.gene.cmp(&b.gene))
    });
    Ok(GeneScreen {
        source: if context.sequencing { "sequencing" } else { "array" }.to_string(),
        genes_screened: u32::try_from(entries.len()).unwrap_or(u32::MAX),
        genes_with_findings: u32::try_from(entries.iter().filter(|e| e.carried_variants > 0).count())
            .unwrap_or(u32::MAX),
        genes_not_testable: u32::try_from(
            entries
                .iter()
                .filter(|e| {
                    e.status == STATUS_NOT_TESTABLE
                        || e.status == STATUS_NO_REFERENCE
                        || e.status == STATUS_COVERAGE_UNCLEAR
                })
                .count(),
        )
        .unwrap_or(u32::MAX),
        entries,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ctx<'a>(
        curated: &'a BTreeSet<String>,
        carried: &'a HashMap<String, u32>,
        carrier_only: &'a HashSet<String>,
        conditions: &'a HashMap<String, Vec<String>>,
    ) -> ScreenContext<'a> {
        ScreenContext { sequencing: false, curated, carried, carrier_only, conditions }
    }

    fn conn_with_clinvar() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "ATTACH DATABASE ':memory:' AS clinvar;
             CREATE TABLE clinvar.clinvar_reference (
                 rsid TEXT NOT NULL, variation_id TEXT NOT NULL DEFAULT '', gene_symbol TEXT NOT NULL DEFAULT '',
                 clinical_significance TEXT NOT NULL DEFAULT '', review_status TEXT NOT NULL DEFAULT '',
                 origin_simple TEXT NOT NULL DEFAULT '', assembly TEXT NOT NULL DEFAULT '',
                 chromosome TEXT, start INTEGER, position_vcf INTEGER,
                 reference_allele_vcf TEXT NOT NULL DEFAULT '', alternate_allele_vcf TEXT NOT NULL DEFAULT ''
             );
             CREATE INDEX clinvar.idx_clinvar_reference_coords ON clinvar_reference(assembly, chromosome, start);
             CREATE TABLE sequence_variants (
                 sample_id INTEGER NOT NULL, chromosome TEXT NOT NULL, position INTEGER NOT NULL,
                 ref_allele TEXT NOT NULL DEFAULT 'A', alt_allele TEXT NOT NULL DEFAULT 'G', copies INTEGER NOT NULL DEFAULT 1,
                 PRIMARY KEY (sample_id, chromosome, position, ref_allele, alt_allele)
             ) WITHOUT ROWID;
             CREATE TABLE genotypes (
                 sample_id INTEGER NOT NULL, rsid TEXT NOT NULL, chromosome TEXT NOT NULL DEFAULT '1',
                 position_grch37 INTEGER, position_grch38 INTEGER,
                 allele1 TEXT NOT NULL, allele2 TEXT NOT NULL, PRIMARY KEY (sample_id, rsid)
             );",
        )
        .unwrap();
        conn
    }

    fn clinvar(conn: &Connection, rsid: &str, var: &str, gene: &str, sig: &str, review: &str, origin: &str) {
        conn.execute(
            "INSERT INTO clinvar.clinvar_reference
             (rsid, variation_id, gene_symbol, clinical_significance, review_status, origin_simple, assembly)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'GRCh38')",
            rusqlite::params![rsid, var, gene, sig, review, origin],
        )
        .unwrap();
    }

    fn call(conn: &Connection, rsid: &str, a1: &str, a2: &str) {
        conn.execute(
            "INSERT INTO genotypes (sample_id, rsid, allele1, allele2) VALUES (1, ?1, ?2, ?3)",
            rusqlite::params![rsid, a1, a2],
        )
        .unwrap();
    }

    #[test]
    fn extracts_gene_symbols_and_ignores_prose_labels() {
        assert_eq!(
            gene_symbols_in("CHD8/SCN2A/SYNGAP1/SHANK3/MECP2/ADNP"),
            ["CHD8", "SCN2A", "SYNGAP1", "SHANK3", "MECP2", "ADNP"]
        );
        assert_eq!(gene_symbols_in("TSC1, TSC2"), ["TSC1", "TSC2"]);
        assert!(gene_symbols_in("MULTI_GENE additional genes loci").is_empty());
        assert!(gene_symbols_in("HLA-DQA1 HLA-DRB1").is_empty());
    }

    #[test]
    fn only_gene_panel_markers_contribute_genes() {
        let genes = panel_genes([
            ("SYNGAP1", Some("gene_panel")),
            ("MTHFR", Some("snp")),
            ("BRCA1/BRCA2", Some("GENE_PANEL")),
            ("APOE", None),
        ]);
        assert_eq!(genes, ["BRCA1", "BRCA2", "SYNGAP1"]);
    }

    #[test]
    fn reports_how_much_of_a_gene_the_file_can_see_without_calling_absence_a_negative() {
        let conn = conn_with_clinvar();
        let crit = "criteria provided, single submitter";
        // SYNGAP1: three qualifying variants, none on the chip.
        for (i, rsid) in ["rs1", "rs2", "rs3"].iter().enumerate() {
            clinvar(&conn, rsid, &format!("v{i}"), "SYNGAP1", "Pathogenic", crit, "germline");
        }
        // Rows that must not count: benign, conflicting, somatic, no criteria.
        clinvar(&conn, "rs4", "v4", "SYNGAP1", "Benign", crit, "germline");
        clinvar(&conn, "rs5", "v5", "SYNGAP1", "Conflicting classifications of pathogenicity", crit, "germline");
        clinvar(&conn, "rs6", "v6", "SYNGAP1", "Pathogenic", crit, "somatic");
        clinvar(&conn, "rs7", "v7", "SYNGAP1", "Pathogenic", "no assertion criteria provided", "germline");
        // TSC2: two variants, one on the chip.
        clinvar(&conn, "rs10", "v10", "TSC2", "Likely pathogenic", crit, "germline");
        clinvar(&conn, "rs11", "v11", "TSC2", "Pathogenic/Likely pathogenic", crit, "germline");
        call(&conn, "rs10", "A", "A");
        // A no-call does not count as testable.
        call(&conn, "rs11", "-", "-");

        let genes = vec!["SYNGAP1".to_string(), "TSC2".to_string(), "ZZZ9".to_string()];
        let curated: BTreeSet<String> = genes.iter().cloned().collect();
        let screen = build_gene_screen(&conn, 1, "GRCh38", &genes, &ctx(&curated, &HashMap::new(), &HashSet::new(), &HashMap::new())).unwrap();
        let by = |g: &str| screen.entries.iter().find(|e| e.gene == g).unwrap().clone();
        assert_eq!((by("SYNGAP1").known_variants, by("SYNGAP1").testable_variants), (3, 0));
        assert_eq!(by("SYNGAP1").status, STATUS_NOT_TESTABLE);
        assert_eq!((by("TSC2").known_variants, by("TSC2").testable_variants), (2, 1));
        assert_eq!(by("TSC2").status, STATUS_SCREENED);
        assert_eq!(by("ZZZ9").status, STATUS_NO_REFERENCE);
        assert_eq!(screen.genes_not_testable, 2);
    }

    #[test]
    fn a_carried_variant_sorts_first_and_wins_the_status() {
        let conn = conn_with_clinvar();
        clinvar(&conn, "rs1", "v1", "SCN2A", "Pathogenic", "criteria provided, multiple submitters, no conflicts", "germline");
        call(&conn, "rs1", "A", "G");
        let genes = vec!["APC".to_string(), "SCN2A".to_string()];
        let carried = HashMap::from([("SCN2A".to_string(), 1u32)]);
        let conditions = HashMap::from([("SCN2A".to_string(), vec!["complex neurodevelopmental disorder".to_string()])]);
        let curated = BTreeSet::from(["APC".to_string()]);
        let screen = build_gene_screen(&conn, 1, "GRCh38", &genes, &ctx(&curated, &carried, &HashSet::from(["SCN2A".to_string()]), &conditions)).unwrap();
        assert!(screen.entries[0].carrier_only);
        // The uncurated APC has nothing checkable in ClinVar, so only the carried gene remains.
        assert_eq!(screen.entries.len(), 2);
        assert_eq!(screen.entries[0].gene, "SCN2A");
        assert_eq!(screen.entries[0].status, STATUS_VARIANT_FOUND);
        assert_eq!(screen.entries[0].conditions, ["complex neurodevelopmental disorder"]);
        assert_eq!(screen.genes_with_findings, 1);
        assert!(screen.entries[1].curated && screen.entries[1].status == STATUS_NO_REFERENCE);
    }

    #[test]
    fn uncurated_genes_without_anything_checkable_are_left_out_and_overlapping_genes_both_count() {
        let conn = conn_with_clinvar();
        let crit = "criteria provided, single submitter";
        clinvar(&conn, "rs1", "v1", "GENEA;GENEB", "Pathogenic", crit, "germline");
        call(&conn, "rs1", "A", "G");
        let genes = vec!["GENEA".to_string(), "GENEB".to_string(), "GENEC".to_string()];
        let screen = build_gene_screen(&conn, 1, "GRCh38", &genes, &ctx(&BTreeSet::new(), &HashMap::new(), &HashSet::new(), &HashMap::new())).unwrap();
        let names: Vec<&str> = screen.entries.iter().map(|e| e.gene.as_str()).collect();
        assert_eq!(names, ["GENEA", "GENEB"]);
        assert!(screen.entries.iter().all(|e| e.known_variants == 1 && e.testable_variants == 1));
    }

    #[test]
    fn low_coverage_is_called_limited() {
        assert_eq!(status_for(100, 3, 0, false, None), STATUS_LIMITED);
        assert_eq!(status_for(100, 30, 0, false, None), STATUS_SCREENED);
        assert_eq!(status_for(0, 0, 0, false, None), STATUS_NO_REFERENCE);
        assert_eq!(status_for(5, 0, 0, false, None), STATUS_NOT_TESTABLE);
        // A sequencing file reads every known variant in principle, so no gene is "not covered" by the file type.
        assert_eq!(status_for(5, 0, 0, true, None), STATUS_SEQUENCED);
        assert_eq!(status_for(5, 0, 1, true, None), STATUS_VARIANT_FOUND);
        assert_eq!(status_for(0, 0, 0, true, None), STATUS_NO_REFERENCE);
    }

    #[test]
    fn a_sequencing_profile_counts_every_known_variant_as_readable() {
        let conn = conn_with_clinvar();
        let crit = "criteria provided, single submitter";
        clinvar(&conn, "", "v1", "SYNGAP1", "Pathogenic", crit, "germline");
        clinvar(&conn, "rs2", "v2", "SYNGAP1", "Likely pathogenic", crit, "germline");
        let genes = vec!["SYNGAP1".to_string()];
        let curated = BTreeSet::from(["SYNGAP1".to_string()]);
        let (carried, carrier_only, conditions) = (HashMap::new(), HashSet::new(), HashMap::new());
        let mut context = ctx(&curated, &carried, &carrier_only, &conditions);
        context.sequencing = true;
        let screen = build_gene_screen(&conn, 1, "GRCh38", &genes, &context).unwrap();
        assert_eq!(screen.source, "sequencing");
        assert_eq!(screen.entries[0].known_variants, 2);
        assert_eq!(screen.entries[0].testable_variants, 2);
        assert_eq!(screen.entries[0].status, STATUS_SEQUENCED);
    }

    fn clinvar_at(conn: &Connection, var: &str, gene: &str, chromosome: &str, position: i64) {
        conn.execute(
            "INSERT INTO clinvar.clinvar_reference
             (rsid, variation_id, gene_symbol, clinical_significance, review_status, origin_simple, assembly,
              chromosome, position_vcf)
             VALUES ('', ?1, ?2, 'Pathogenic', 'criteria provided, single submitter', 'germline', 'GRCh38', ?3, ?4)",
            rusqlite::params![var, gene, chromosome, position],
        )
        .unwrap();
    }

    fn sequencing_context<'a>(
        curated: &'a BTreeSet<String>,
        carried: &'a HashMap<String, u32>,
        carrier_only: &'a HashSet<String>,
        conditions: &'a HashMap<String, Vec<String>>,
    ) -> ScreenContext<'a> {
        let mut context = ctx(curated, carried, carrier_only, conditions);
        context.sequencing = true;
        context
    }

    #[test]
    fn a_sequencing_gene_with_no_calls_anywhere_in_its_region_is_coverage_unclear_not_sequenced() {
        let conn = conn_with_clinvar();
        // GENEA spans 10 kb and the file has calls inside it; GENEB spans 10 kb and the file has none.
        clinvar_at(&conn, "a1", "GENEA", "7", 100_000);
        clinvar_at(&conn, "a2", "GENEA", "7", 110_000);
        clinvar_at(&conn, "b1", "GENEB", "9", 500_000);
        clinvar_at(&conn, "b2", "GENEB", "9", 510_000);
        conn.execute("INSERT INTO sequence_variants (sample_id, chromosome, position) VALUES (1, '7', 104500)", []).unwrap();
        // A call on the right contig but outside the region, and one inside the region on another contig, prove nothing.
        conn.execute("INSERT INTO sequence_variants (sample_id, chromosome, position) VALUES (1, '9', 900000)", []).unwrap();
        conn.execute("INSERT INTO sequence_variants (sample_id, chromosome, position) VALUES (1, '8', 505000)", []).unwrap();
        let genes = vec!["GENEA".to_string(), "GENEB".to_string()];
        let curated: BTreeSet<String> = genes.iter().cloned().collect();
        let (carried, carrier_only, conditions) = (HashMap::new(), HashSet::new(), HashMap::new());
        let screen =
            build_gene_screen(&conn, 1, "GRCh38", &genes, &sequencing_context(&curated, &carried, &carrier_only, &conditions))
                .unwrap();
        let by_gene = |name: &str| screen.entries.iter().find(|entry| entry.gene == name).unwrap();
        assert_eq!(by_gene("GENEA").status, STATUS_SEQUENCED);
        assert_eq!(by_gene("GENEA").file_calls_in_gene, Some(1));
        assert_eq!(by_gene("GENEB").status, STATUS_COVERAGE_UNCLEAR);
        assert_eq!(by_gene("GENEB").file_calls_in_gene, Some(0));
    }

    #[test]
    fn a_short_region_is_never_judged_and_a_carried_variant_always_wins() {
        let conn = conn_with_clinvar();
        // Both known variants within 200 bases: an empty stretch means nothing, so the gene stays "sequenced".
        clinvar_at(&conn, "c1", "TINY", "3", 1_000);
        clinvar_at(&conn, "c2", "TINY", "3", 1_200);
        // A wide gene with no calls, but a variant was found by the exact scan: the finding wins.
        clinvar_at(&conn, "d1", "FOUND", "4", 10_000);
        clinvar_at(&conn, "d2", "FOUND", "4", 90_000);
        let genes = vec!["TINY".to_string(), "FOUND".to_string()];
        let curated: BTreeSet<String> = genes.iter().cloned().collect();
        let carried = HashMap::from([("FOUND".to_string(), 1u32)]);
        let (carrier_only, conditions) = (HashSet::new(), HashMap::new());
        let screen =
            build_gene_screen(&conn, 1, "GRCh38", &genes, &sequencing_context(&curated, &carried, &carrier_only, &conditions))
                .unwrap();
        let by_gene = |name: &str| screen.entries.iter().find(|entry| entry.gene == name).unwrap();
        assert_eq!(by_gene("TINY").status, STATUS_SEQUENCED);
        assert_eq!(by_gene("TINY").file_calls_in_gene, None);
        assert_eq!(by_gene("FOUND").status, STATUS_VARIANT_FOUND);
    }

    #[test]
    fn an_array_profile_never_gets_a_sequencing_coverage_status() {
        assert_eq!(status_for(5, 0, 0, false, Some(0)), STATUS_NOT_TESTABLE);
        assert_eq!(status_for(5, 2, 0, true, Some(0)), STATUS_COVERAGE_UNCLEAR);
        assert_eq!(status_for(5, 2, 0, true, Some(4)), STATUS_SEQUENCED);
    }

    // ----- Equivalence with the query this replaced -----------------------------------------------------

    /// The previous implementation, kept as the oracle: load every called rsID of the profile into a set, then
    /// walk the ClinVar rows through the coordinates index, a row at a time. The optimizer chose that index on a
    /// real ClinVar file (checked with EXPLAIN QUERY PLAN); `INDEXED BY` pins it so the oracle's row order is
    /// the shipped one on any SQLite build.
    fn old_count_known_and_testable(
        conn: &Connection,
        sample_id: i64,
        assembly: &str,
        sequencing: bool,
    ) -> Result<HashMap<String, GeneCounts>, String> {
        let mut called: HashSet<String> = HashSet::new();
        if !sequencing {
            let mut statement = conn
                .prepare(
                    "SELECT rsid FROM genotypes
                     WHERE sample_id = ?1
                       AND allele1 NOT IN ('', '-', '0') AND allele2 NOT IN ('', '-', '0')",
                )
                .map_err(|error| error.to_string())?;
            let rows = statement.query_map([sample_id], |row| row.get::<_, String>(0)).map_err(|e| e.to_string())?;
            for row in rows {
                called.insert(row.map_err(|error| error.to_string())?);
            }
        }
        let mut statement = conn
            .prepare(
                "SELECT c.gene_symbol, c.variation_id, c.rsid, c.chromosome, c.position_vcf
                 FROM clinvar.clinvar_reference AS c INDEXED BY idx_clinvar_reference_coords
                 WHERE c.assembly = ?1
                   AND (c.clinical_significance LIKE 'Pathogenic%'
                        OR c.clinical_significance LIKE 'Likely pathogenic%')
                   AND c.clinical_significance NOT LIKE '%onflict%'
                   AND c.review_status <> ''
                   AND c.review_status NOT LIKE '%no assertion%'
                   AND c.review_status NOT LIKE '%no classification%'
                   AND LOWER(c.origin_simple) NOT IN ('somatic')",
            )
            .map_err(|error| error.to_string())?;
        let rows = statement
            .query_map([assembly], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, Option<String>>(3)?.unwrap_or_default(),
                    row.get::<_, Option<i64>>(4)?,
                ))
            })
            .map_err(|error| error.to_string())?;
        let mut collected = Vec::new();
        for row in rows {
            let (gene_field, variation_id, rsid, chromosome, position) = row.map_err(|error| error.to_string())?;
            collected.push(ScreenRow {
                gene_field,
                variation_id,
                chromosome,
                position,
                is_called: sequencing || called.contains(&rsid),
            });
        }
        // The folding of rows into counts is unchanged code (`tally_rows`); what is under test is which rows
        // come back, in which order, and with which call flag.
        Ok(tally_rows(collected))
    }

    #[allow(clippy::too_many_arguments)]
    fn clinvar_full(
        conn: &Connection,
        rsid: &str,
        var: &str,
        gene: &str,
        sig: &str,
        review: &str,
        origin: &str,
        assembly: &str,
        chromosome: Option<&str>,
        start: Option<i64>,
        position: Option<i64>,
    ) {
        conn.execute(
            "INSERT INTO clinvar.clinvar_reference
             (rsid, variation_id, gene_symbol, clinical_significance, review_status, origin_simple, assembly,
              chromosome, start, position_vcf)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            rusqlite::params![rsid, var, gene, sig, review, origin, assembly, chromosome, start, position],
        )
        .unwrap();
    }

    /// A ClinVar table that exercises every branch of the screen's filter and of the region logic.
    #[allow(clippy::type_complexity)]
    fn varied_clinvar(conn: &Connection) {
        let rev = "criteria provided, single submitter";
        let rows: &[(&str, &str, &str, &str, &str, &str, &str, Option<&str>, Option<i64>, Option<i64>)] = &[
            ("rs1", "1", "GENEA", "Pathogenic", rev, "germline", "GRCh38", Some("5"), Some(500), Some(500)),
            ("rs2", "2", "GENEA", "Likely pathogenic", rev, "germline", "GRCh38", Some("5"), Some(900), Some(900)),
            // Mixed-case significance still matches LIKE.
            ("rs3", "3", "GENEA", "pathogenic/likely pathogenic", rev, "germline", "GRCh38", Some("5"), Some(700), Some(700)),
            // A stray record of the same gene on another contig, listed before the real ones by coordinates.
            ("rs4", "4", "GENEA", "Pathogenic", rev, "germline", "GRCh38", Some("10"), Some(1), Some(1)),
            ("rs5", "5", "GENEA", "Pathogenic", rev, "germline", "GRCh38", Some("X"), Some(50), Some(50)),
            // Excluded rows.
            ("rs6", "6", "GENEB", "Conflicting classifications of pathogenicity", rev, "germline", "GRCh38", Some("7"), Some(10), Some(10)),
            ("rs7", "7", "GENEB", "Pathogenic", "", "germline", "GRCh38", Some("7"), Some(11), Some(11)),
            ("rs8", "8", "GENEB", "Pathogenic", "no assertion criteria provided", "germline", "GRCh38", Some("7"), Some(12), Some(12)),
            ("rs9", "9", "GENEB", "Pathogenic", "no classification provided", "germline", "GRCh38", Some("7"), Some(13), Some(13)),
            ("rs10", "10", "GENEB", "Pathogenic", rev, "somatic", "GRCh38", Some("7"), Some(14), Some(14)),
            ("rs11", "11", "GENEB", "Pathogenic", rev, "Somatic", "GRCh38", Some("7"), Some(15), Some(15)),
            ("rs12", "12", "GENEB", "Benign", rev, "germline", "GRCh38", Some("7"), Some(16), Some(16)),
            ("rs13", "13", "GENEB", "Uncertain significance", rev, "germline", "GRCh38", Some("7"), Some(17), Some(17)),
            // Another assembly is never read.
            ("rs14", "14", "GENEC", "Pathogenic", rev, "germline", "GRCh37", Some("3"), Some(100), Some(100)),
            // Overlapping genes, empty gene, no position, zero position, empty chromosome, no rsID.
            ("rs15", "15", "GENED;GENEE", "Pathogenic", rev, "germline", "GRCh38", Some("2"), Some(20), Some(20)),
            ("rs16", "16", "", "Pathogenic", rev, "germline", "GRCh38", Some("2"), Some(21), Some(21)),
            ("rs17", "17", "GENEF", "Pathogenic", rev, "germline", "GRCh38", Some("2"), None, None),
            ("rs18", "18", "GENEF", "Pathogenic", rev, "germline", "GRCh38", Some("2"), Some(0), Some(0)),
            ("rs19", "19", "GENEF", "Pathogenic", rev, "germline", "GRCh38", None, None, Some(77)),
            ("", "20", "GENEG", "Pathogenic", rev, "germline", "GRCh38", Some("4"), Some(30), Some(30)),
            // The same variation on two rows (two genes) and an rsID with different letter case in ClinVar.
            ("rs21", "21", "GENEH", "Pathogenic", rev, "germline", "GRCh38", Some("6"), Some(40), Some(40)),
            ("rs21", "21", "GENEI", "Pathogenic", rev, "germline", "GRCh38", Some("6"), Some(40), Some(40)),
            ("RS22", "22", "GENEJ", "Pathogenic", rev, "germline", "GRCh38", Some("8"), Some(60), Some(1060)),
            ("rs23", "23", "GENEJ", "Likely pathogenic", rev, "germline", "GRCh38", Some("8"), Some(2000), Some(2000)),
        ];
        for (rsid, var, gene, sig, review, origin, assembly, chromosome, start, position) in rows {
            clinvar_full(conn, rsid, var, gene, sig, review, origin, assembly, *chromosome, *start, *position);
        }
    }

    fn varied_calls(conn: &Connection) {
        for (rsid, a1, a2) in [
            ("rs1", "A", "G"),
            ("rs2", "-", "-"),
            ("rs3", "0", "0"),
            ("rs4", "", "A"),
            ("rs5", "C", "T"),
            ("rs15", "A", "A"),
            ("rs16", "A", "G"),
            ("rs17", "A", "G"),
            ("rs19", "G", "G"),
            ("", "A", "A"),
            ("rs21", "A", "G"),
            // Letter case differs from ClinVar's "RS22": an exact comparison, so it is not a call for it.
            ("rs22", "A", "G"),
            ("rs23", "A", "G"),
            ("rs999", "A", "G"),
        ] {
            call(conn, rsid, a1, a2);
        }
        // Another profile's calls never count.
        conn.execute("INSERT INTO genotypes (sample_id, rsid, allele1, allele2) VALUES (2, 'rs5', 'A', 'G')", [])
            .unwrap();
    }

    #[test]
    fn the_screen_returns_what_the_old_query_returned_with_and_without_the_new_indexes() {
        for (with_indexes, sequencing) in [(false, false), (true, false), (false, true), (true, true)] {
            let conn = conn_with_clinvar();
            varied_clinvar(&conn);
            varied_calls(&conn);
            if with_indexes {
                for (_, sql) in crate::offline::report_indexes::create_statements("clinvar.") {
                    conn.execute_batch(&sql).unwrap();
                }
            }
            let old = old_count_known_and_testable(&conn, 1, "GRCh38", sequencing).unwrap();
            let new = count_known_and_testable(&conn, 1, "GRCh38", sequencing).unwrap();
            assert!(!old.is_empty());
            assert_eq!(new, old, "indexes: {with_indexes}, sequencing: {sequencing}");
            // A profile with no calls and an assembly with no rows agree too.
            for (sample, assembly) in [(9, "GRCh38"), (1, "GRCh37"), (1, "none")] {
                assert_eq!(
                    count_known_and_testable(&conn, sample, assembly, sequencing).unwrap(),
                    old_count_known_and_testable(&conn, sample, assembly, sequencing).unwrap(),
                    "sample {sample} assembly {assembly}"
                );
            }
        }
    }

    #[test]
    fn the_varied_table_really_exercises_the_region_and_call_logic() {
        let conn = conn_with_clinvar();
        varied_clinvar(&conn);
        varied_calls(&conn);
        let counts = count_known_and_testable(&conn, 1, "GRCh38", false).unwrap();
        // Rows come in coordinate order, so GENEA's region starts on contig "10" (the stray record sorts first
        // as text) and the later contigs are ignored; the old order did the same.
        let gene_a = &counts["GENEA"];
        assert_eq!(gene_a.known, 5);
        assert_eq!(gene_a.span.as_ref().unwrap().chromosome, "10");
        // rs1 has a call, rs2 and rs3 are missing calls, rs4 half-missing, rs5 called.
        assert_eq!(gene_a.testable, 2);
        assert!(!counts.contains_key("GENEC"), "other assemblies are not read");
        assert!(counts.contains_key("GENEE") && counts.contains_key("GENED"));
        assert_eq!(counts["GENEF"].span, None, "no usable position");
        // A ClinVar "RS22" is not the profile's "rs22".
        assert_eq!(counts["GENEJ"].testable, 1);
        assert_eq!(counts["GENEG"].testable, 1, "an empty rsID matches an empty called rsID exactly as before");
    }

    fn plan_of(conn: &Connection, sequencing: bool) -> String {
        let sql = format!("EXPLAIN QUERY PLAN {}", screen_rows_sql(sequencing, true));
        let mut statement = conn.prepare(&sql).unwrap();
        let rows = if sequencing {
            statement.query_map(["GRCh38"], |row| row.get::<_, String>(3)).unwrap().flatten().collect::<Vec<_>>()
        } else {
            statement.query_map(rusqlite::params!["GRCh38", 1], |row| row.get::<_, String>(3)).unwrap().flatten().collect()
        };
        rows.join(" | ")
    }

    #[test]
    fn the_screen_never_walks_the_coordinates_index_and_uses_the_partial_index_when_it_exists() {
        let conn = conn_with_clinvar();
        varied_clinvar(&conn);
        let without = plan_of(&conn, false);
        assert!(!without.contains("idx_clinvar_reference_coords"), "random row fetches: {without}");
        assert!(without.contains("SCAN c"), "one sequential pass: {without}");
        // The profile's calls are looked up by their key, never loaded as a set.
        assert!(without.contains("sqlite_autoindex_genotypes_1"), "{without}");

        for (_, sql) in crate::offline::report_indexes::create_statements("clinvar.") {
            conn.execute_batch(&sql).unwrap();
        }
        for sequencing in [false, true] {
            let with = plan_of(&conn, sequencing);
            assert!(with.contains("idx_clinvar_reference_screen"), "partial covering index: {with}");
            assert!(!with.contains("idx_clinvar_reference_coords"), "{with}");
        }
    }
}
