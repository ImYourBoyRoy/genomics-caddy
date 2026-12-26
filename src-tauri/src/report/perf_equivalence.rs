// ./src-tauri/src/report/perf_equivalence.rs
/*
Purpose: Prove that the faster report queries return exactly what the slow ones returned.
Method: the previous SQL and row handling are kept here as the oracle; the shipped code runs on the same
synthetic data, with and without the new indexes, and the results must be identical. Every test uses invented
rsIDs and genotypes; nothing here reads a real profile or reference file.
Covers: the ClinVar enrichment lookup (`LOWER(rsid) IN` versus the index form, mixed-case rsIDs, duplicate and
two-assembly rows, merged ids, missing rows) and the genome-wide join scan (benign consensus, allele
mismatches, hom-ref calls, every submission class, review and somatic filters, missing or empty condition text,
duplicate rows, haploid calls, the frequency guard).
*/

use super::*;
use crate::frequency_guard::FrequencyGuard;

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/// The real column set and keys of `clinvar.clinvar_reference` (see `db.rs`).
const CLINVAR_SCHEMA: &str = "CREATE TABLE clinvar.clinvar_reference (
    rsid TEXT NOT NULL, allele_id TEXT NOT NULL DEFAULT '', variation_id TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', gene_symbol TEXT NOT NULL DEFAULT '',
    clinical_significance TEXT NOT NULL DEFAULT '', clin_sig_simple TEXT NOT NULL DEFAULT '',
    last_evaluated TEXT NOT NULL DEFAULT '', rcv_accession TEXT NOT NULL DEFAULT '',
    phenotype_ids TEXT NOT NULL DEFAULT '', phenotype_list TEXT NOT NULL DEFAULT '',
    origin_simple TEXT NOT NULL DEFAULT '', assembly TEXT NOT NULL DEFAULT '',
    chromosome TEXT NOT NULL DEFAULT '', start INTEGER, stop INTEGER,
    review_status TEXT NOT NULL DEFAULT '', number_submitters INTEGER, position_vcf INTEGER,
    reference_allele_vcf TEXT NOT NULL DEFAULT '', alternate_allele_vcf TEXT NOT NULL DEFAULT '',
    scvs_for_aggregate_germline_classification TEXT NOT NULL DEFAULT '',
    gene TEXT NOT NULL DEFAULT '', conditions TEXT NOT NULL DEFAULT '', relevant_allele TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (rsid, assembly, gene_symbol, variation_id)
);
CREATE INDEX clinvar.idx_clinvar_reference_rsid ON clinvar_reference(rsid);
CREATE INDEX clinvar.idx_clinvar_reference_gene ON clinvar_reference(gene_symbol);
CREATE INDEX clinvar.idx_clinvar_reference_varid ON clinvar_reference(variation_id);
CREATE INDEX clinvar.idx_clinvar_reference_coords ON clinvar_reference(assembly, chromosome, start);";

const SUBMISSIONS_SCHEMA: &str = "CREATE TABLE clinvar_submissions.clinvar_submissions (
    scv TEXT PRIMARY KEY, variation_id TEXT NOT NULL, clinical_significance TEXT NOT NULL DEFAULT '',
    date_last_evaluated TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
    submitted_phenotype_info TEXT NOT NULL DEFAULT '', reported_phenotype_info TEXT NOT NULL DEFAULT '',
    review_status TEXT NOT NULL DEFAULT '', collection_method TEXT NOT NULL DEFAULT '',
    origin_counts TEXT NOT NULL DEFAULT '', submitter TEXT NOT NULL DEFAULT '',
    gene_symbol TEXT NOT NULL DEFAULT '', explanation_of_interpretation TEXT NOT NULL DEFAULT '',
    somatic_clinical_impact TEXT NOT NULL DEFAULT '', oncogenicity TEXT NOT NULL DEFAULT ''
);
CREATE INDEX clinvar_submissions.idx_clinvar_submissions_variation ON clinvar_submissions(variation_id);
CREATE INDEX clinvar_submissions.idx_clinvar_submissions_classification ON clinvar_submissions(clinical_significance);";

fn empty_profile_and_reference() -> Connection {
    let conn = Connection::open_in_memory().unwrap();
    conn.execute_batch(
        "CREATE TABLE samples (id INTEGER PRIMARY KEY, name TEXT NOT NULL, genetic_sex TEXT DEFAULT 'Unknown');
         CREATE TABLE genotypes (
             sample_id INTEGER NOT NULL, rsid TEXT NOT NULL, chromosome TEXT NOT NULL,
             position_grch37 INTEGER, position_grch38 INTEGER, allele1 TEXT NOT NULL, allele2 TEXT NOT NULL,
             PRIMARY KEY (sample_id, rsid)
         );
         INSERT INTO samples (id, name, genetic_sex) VALUES (1, 'synthetic', 'Female');
         ATTACH DATABASE ':memory:' AS clinvar;
         ATTACH DATABASE ':memory:' AS clinvar_submissions;",
    )
    .unwrap();
    conn.execute_batch(CLINVAR_SCHEMA).unwrap();
    conn.execute_batch(SUBMISSIONS_SCHEMA).unwrap();
    conn
}

fn add_report_indexes(conn: &Connection) {
    for (_, sql) in crate::offline::report_indexes::create_statements("clinvar.") {
        conn.execute_batch(&sql).unwrap();
    }
}

#[allow(clippy::too_many_arguments)]
fn clinvar_row(
    conn: &Connection,
    rsid: &str,
    variation_id: &str,
    allele_id: &str,
    gene: &str,
    significance: &str,
    assembly: &str,
    reference: &str,
    alternate: &str,
    conditions: &str,
) {
    conn.execute(
        "INSERT INTO clinvar.clinvar_reference
         (rsid, allele_id, variation_id, gene_symbol, clinical_significance, assembly,
          reference_allele_vcf, alternate_allele_vcf, conditions, phenotype_list, review_status,
          chromosome, start, name)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, 'criteria provided, single submitter', '1', 100, 'row')",
        rusqlite::params![rsid, allele_id, variation_id, gene, significance, assembly, reference, alternate, conditions],
    )
    .unwrap();
}

#[allow(clippy::too_many_arguments)]
fn submission(
    conn: &Connection,
    scv: &str,
    variation_id: &str,
    significance: &str,
    submitted: &str,
    reported: &str,
    review: &str,
    origin: &str,
    somatic_impact: &str,
    oncogenicity: &str,
) {
    conn.execute(
        "INSERT INTO clinvar_submissions.clinvar_submissions
         (scv, variation_id, clinical_significance, submitted_phenotype_info, reported_phenotype_info,
          review_status, origin_counts, somatic_clinical_impact, oncogenicity, date_last_evaluated, description)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, '2026-01-01', 'a long free-text description')",
        rusqlite::params![scv, variation_id, significance, submitted, reported, review, origin, somatic_impact, oncogenicity],
    )
    .unwrap();
}

fn call(conn: &Connection, rsid: &str, chromosome: &str, a1: &str, a2: &str) {
    conn.execute(
        "INSERT INTO genotypes (sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2)
         VALUES (1, ?1, ?2, 1, 1, ?3, ?4)",
        rusqlite::params![rsid, chromosome, a1, a2],
    )
    .unwrap();
}

// ---------------------------------------------------------------------------
// ClinVar enrichment (`LOWER(rsid) IN (...)` against the index form)
// ---------------------------------------------------------------------------

fn enrichment_fixture(mixed_case_in_clinvar: bool) -> Connection {
    let conn = empty_profile_and_reference();
    conn.execute_batch(
        "CREATE TABLE gwas_reference (
             rsid TEXT PRIMARY KEY, top_trait TEXT, best_pvalue REAL, association_count INTEGER,
             associations_json TEXT
         );
         INSERT INTO gwas_reference VALUES ('rs100', 'Trait one', 1e-9, 2, '[{\"trait\":\"x\"}]');
         INSERT INTO gwas_reference VALUES ('rs200', 'Trait two', 1e-7, 1, '[]');",
    )
    .unwrap();
    // Two assemblies of one allele, inserted in both orders, so ties on every sort key are exercised.
    clinvar_row(&conn, "rs100", "11", "a1", "GENE1", "Pathogenic", "GRCh38", "A", "G", "Condition A");
    clinvar_row(&conn, "rs100", "11", "a1", "GENE1", "Pathogenic", "GRCh37", "A", "G", "Condition A");
    clinvar_row(&conn, "rs200", "22", "a2", "GENE2", "Likely pathogenic", "GRCh37", "C", "T", "Condition B");
    clinvar_row(&conn, "rs200", "22", "a2", "GENE2", "Likely pathogenic", "GRCh38", "C", "T", "Condition B");
    // The same variation under two genes, and two variations on one rsID.
    clinvar_row(&conn, "rs300", "33", "a3", "GENE3", "Benign", "GRCh38", "A", "T", "Condition C");
    clinvar_row(&conn, "rs300", "33", "a3", "GENE4", "Benign", "GRCh38", "A", "T", "Condition C");
    clinvar_row(&conn, "rs300", "34", "a4", "GENE3", "Uncertain significance", "GRCh38", "A", "C", "Condition D");
    // A row with no rsID (kept by the importer for pathogenic variants) and an empty-ish row.
    clinvar_row(&conn, "", "44", "a5", "GENE5", "Pathogenic", "GRCh38", "G", "A", "No rsID");
    clinvar_row(&conn, "rs400", "55", "a6", "GENE6", "Pathogenic", "GRCh38", "G", "A", "");
    if mixed_case_in_clinvar {
        clinvar_row(&conn, "RS500", "66", "a7", "GENE7", "Pathogenic", "GRCh38", "C", "G", "Upper case row");
        clinvar_row(&conn, "rs500", "67", "a8", "GENE7", "Pathogenic", "GRCh38", "C", "G", "Lower case row");
    }
    conn
}

fn enrichment_candidates() -> (Vec<String>, HashMap<String, String>) {
    // Mixed-case candidates, a merged id (rs150 became rs200), one that is not in ClinVar, a duplicate, an
    // empty-looking one, and the ids of the mixed-case rows.
    let rsids = ["rs100", "RS100", "rs150", "rs300", "rs400", "rs999", "RS500", "rs500", "rsUnknown"]
        .into_iter()
        .map(str::to_string)
        .collect::<Vec<_>>();
    let mut merged = HashMap::new();
    merged.insert("rs150".to_string(), "rs200".to_string());
    (rsids, merged)
}

/// Stable text of a result map for comparison (the maps are unordered, so sort by key).
fn rendered(map: &HashMap<String, LocalEnrichment>) -> String {
    let ordered: std::collections::BTreeMap<_, _> = map.iter().collect();
    format!("{ordered:#?}")
}

#[test]
fn the_index_form_of_the_clinvar_lookup_returns_what_the_lower_case_form_returned() {
    let conn = enrichment_fixture(false);
    let (rsids, merged) = enrichment_candidates();
    let old = fetch_local_enrichment_using(&conn, &rsids, &merged, ClinvarRsidLookup::LowerCaseColumn);
    let exact = fetch_local_enrichment_using(&conn, &rsids, &merged, ClinvarRsidLookup::ExactColumn);
    let auto = fetch_local_enrichment_using(&conn, &rsids, &merged, ClinvarRsidLookup::Auto);
    assert!(old.contains_key("rs100") && old.contains_key("rs150") && old.contains_key("rs300"));
    assert!(!old.contains_key("rs999") && !old.contains_key("rsunknown"));
    assert_eq!(rendered(&exact), rendered(&old));
    assert_eq!(rendered(&auto), rendered(&old), "lower-case data takes the index form and agrees");
    // Both assembly rows of a tie are returned, in the table's order, by both forms.
    assert_eq!(old["rs100"].clinvar_annotations.len(), 2);
    assert_eq!(old["rs100"].clinvar_annotations[0].assembly.as_deref(), Some("GRCh38"));
    assert_eq!(old["rs150"].clinvar_annotations[0].assembly.as_deref(), Some("GRCh37"));
}

#[test]
fn stored_mixed_case_rsids_keep_the_lower_case_form_so_nothing_is_lost() {
    let conn = enrichment_fixture(true);
    assert!(!stored_rsids_are_lower_case(&conn, "clinvar", "clinvar_reference"));
    let (rsids, merged) = enrichment_candidates();
    let old = fetch_local_enrichment_using(&conn, &rsids, &merged, ClinvarRsidLookup::LowerCaseColumn);
    let auto = fetch_local_enrichment_using(&conn, &rsids, &merged, ClinvarRsidLookup::Auto);
    assert_eq!(rendered(&auto), rendered(&old));
    // The old form finds both rows of rs500 (stored as RS500 and rs500); the index form alone would miss one.
    assert_eq!(old["rs500"].clinvar_annotations.len(), 2);
    let exact = fetch_local_enrichment_using(&conn, &rsids, &merged, ClinvarRsidLookup::ExactColumn);
    assert_eq!(exact["rs500"].clinvar_annotations.len(), 1, "why the guard exists");
}

#[test]
fn a_lower_case_clinvar_file_is_recognised_and_an_empty_or_missing_table_is_not_trusted() {
    let clean = enrichment_fixture(false);
    assert!(stored_rsids_are_lower_case(&clean, "clinvar", "clinvar_reference"));
    assert!(!stored_rsids_are_lower_case(&clean, "clinvar", "no_such_table"));
    assert!(!stored_rsids_are_lower_case(&clean, "no_such_schema", "clinvar_reference"));
}

#[test]
fn the_index_form_of_the_clinvar_lookup_is_planned_as_a_search_not_a_scan() {
    let conn = enrichment_fixture(false);
    for (exact, expect_search) in [(true, true), (false, false)] {
        let sql = format!(
            "EXPLAIN QUERY PLAN {}",
            clinvar_enrichment_sql("rcv_accession", "?1, ?2, ?3", exact)
        );
        let mut statement = conn.prepare(&sql).unwrap();
        let plan: Vec<String> = statement
            .query_map(["rs100", "rs200", "rs300"], |row| row.get::<_, String>(3))
            .unwrap()
            .flatten()
            .collect();
        let plan = plan.join(" | ");
        let searched = plan.contains("SEARCH") && plan.contains("rsid=?");
        assert_eq!(searched, expect_search, "exact={exact}: {plan}");
    }
}

// ---------------------------------------------------------------------------
// The genome-wide join scan
// ---------------------------------------------------------------------------

const REVIEWED: &str = "criteria provided, single submitter";

fn scan_fixture() -> Connection {
    let conn = empty_profile_and_reference();
    // 1. A plain pathogenic variant the person carries once, with a mix of submission classes.
    clinvar_row(&conn, "rs1", "101", "x", "GENE1", "Pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs1", "1", "A", "G");
    for (scv, class, submitted, reported, review, origin, impact, onc) in [
        ("SCV1", "Pathogenic", "Condition one", "MedGen:1 (One)", REVIEWED, "germline:1", "NA", "-"),
        ("SCV2", "Likely pathogenic", "", "MedGen:2 (Two)", REVIEWED, "germline:1", "NA", "-"),
        ("SCV3", "Uncertain significance", "VUS condition", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV4", "Conflicting classifications of pathogenicity", "x", "x", REVIEWED, "germline:1", "NA", "-"),
        ("SCV5", "Benign", "Benign condition", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV6", "risk factor", "Risk condition", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV7", "Low penetrance", "Penetrance condition", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV8", "Pathogenic/Likely pathogenic", "Both", "", REVIEWED, "germline:2", "NA", "-"),
        ("SCV9", "  pathogenic  ", "Spaced", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV10", "", "Empty class", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV11", "not pathogenic", "Not", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV12", "Pathogenic", "No criteria", "", "no assertion criteria provided", "germline:1", "NA", "-"),
        ("SCV13", "Pathogenic", "No class", "", "no classification provided", "germline:1", "NA", "-"),
        ("SCV14", "Pathogenic", "Empty review", "", "", "germline:1", "NA", "-"),
        ("SCV15", "Pathogenic", "Somatic origin", "", REVIEWED, "somatic:1", "NA", "-"),
        ("SCV16", "Pathogenic", "Somatic impact", "", REVIEWED, "germline:1", "Tier I", "-"),
        ("SCV17", "Pathogenic", "Oncogenic", "", REVIEWED, "germline:1", "NA", "Oncogenic"),
        ("SCV18", "Pathogenic", "not provided", "not provided", REVIEWED, "germline:1", "NA", "-"),
        ("SCV19", "Pathogenic", "-", "Reported only", REVIEWED, "germline:1", "NA", "-"),
        ("SCV20", "Pathogenic", "", "", REVIEWED, "germline:1", "NA", "-"),
        ("SCV21", "Pathogenic", "Mixed origin", "", REVIEWED, "germline:1/somatic:1", "NA", "-"),
        ("SCV22", "Pathogenic", "Origin text", "", REVIEWED, "unknown", "NA", "-"),
        // The same condition text twice (second is a duplicate key only when the scv matches, so it is not).
        ("SCV23", "Pathogenic", "Condition one", "MedGen:1 (One)", REVIEWED, "germline:1", "NA", "-"),
    ] {
        submission(&conn, scv, "101", class, submitted, reported, review, origin, impact, onc);
    }
    // 2. Homozygous for the alternate allele; submissions with a benign aggregate would be dropped (see 3).
    clinvar_row(&conn, "rs2", "102", "x", "GENE2", "Likely pathogenic", "GRCh38", "C", "T", "c");
    call(&conn, "rs2", "1", "T", "T");
    submission(&conn, "SCV30", "102", "Likely pathogenic", "Two copies", "", REVIEWED, "germline:1", "NA", "-");
    // 3. Benign aggregate with a lone pathogenic submission: dropped. Also "Benign/Likely benign" and a conflict.
    for (rsid, variation, aggregate) in [
        ("rs3", "103", "Benign"),
        ("rs4", "104", "Likely benign"),
        ("rs5", "105", "Benign/Likely benign"),
        ("rs6", "106", "Conflicting classifications of pathogenicity"),
        ("rs7", "107", "Benign; pathogenic"),
        ("rs8", "108", "Uncertain significance"),
    ] {
        clinvar_row(&conn, rsid, variation, "x", "GENE3", aggregate, "GRCh38", "A", "G", "c");
        call(&conn, rsid, "1", "A", "G");
        submission(&conn, &format!("SCV{variation}"), variation, "Pathogenic", "Lone submission", "", REVIEWED, "germline:1", "NA", "-");
    }
    // 4. Not carried (homozygous reference), allele mismatch, one-letter and indel alleles, lower-case alleles.
    clinvar_row(&conn, "rs9", "109", "x", "GENE4", "Pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs9", "1", "A", "A");
    submission(&conn, "SCV109", "109", "Pathogenic", "Hom ref", "", REVIEWED, "germline:1", "NA", "-");
    clinvar_row(&conn, "rs10", "110", "x", "GENE4", "Pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs10", "1", "A", "T");
    submission(&conn, "SCV110", "110", "Pathogenic", "Mismatch", "", REVIEWED, "germline:1", "NA", "-");
    clinvar_row(&conn, "rs11", "111", "x", "GENE4", "Pathogenic", "GRCh38", "AT", "G", "c");
    call(&conn, "rs11", "1", "A", "G");
    submission(&conn, "SCV111", "111", "Pathogenic", "Indel", "", REVIEWED, "germline:1", "NA", "-");
    clinvar_row(&conn, "rs12", "112", "x", "GENE4", "Pathogenic", "GRCh38", "a", "g", "c");
    call(&conn, "rs12", "1", "g", "A");
    submission(&conn, "SCV112", "112", "Pathogenic", "Lower case", "", REVIEWED, "germline:1", "NA", "-");
    clinvar_row(&conn, "rs13", "113", "x", "GENE4", "Pathogenic", "GRCh38", "A", "A", "c");
    call(&conn, "rs13", "1", "A", "A");
    submission(&conn, "SCV113", "113", "Pathogenic", "Malformed", "", REVIEWED, "germline:1", "NA", "-");
    clinvar_row(&conn, "rs14", "114", "x", "GENE4", "Pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs14", "1", "N", "G");
    submission(&conn, "SCV114", "114", "Pathogenic", "Unknown base", "", REVIEWED, "germline:1", "NA", "-");
    // 5. Another assembly, an empty variation id, a ClinVar row with no submissions, a genotype with no ClinVar row.
    clinvar_row(&conn, "rs15", "115", "x", "GENE5", "Pathogenic", "GRCh37", "A", "G", "c");
    call(&conn, "rs15", "1", "A", "G");
    submission(&conn, "SCV115", "115", "Pathogenic", "Other assembly", "", REVIEWED, "germline:1", "NA", "-");
    clinvar_row(&conn, "rs16", "", "x", "GENE5", "Pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs16", "1", "A", "G");
    clinvar_row(&conn, "rs17", "117", "x", "GENE5", "Pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs17", "1", "A", "G");
    call(&conn, "rs18", "1", "A", "G");
    // 6. The same variation under two genes (duplicate key: the first row seen keeps its gene) and two variations
    //    on one rsID, one with submissions shared by both.
    clinvar_row(&conn, "rs19", "119", "x", "GENEB", "Pathogenic", "GRCh38", "A", "G", "c");
    clinvar_row(&conn, "rs19", "119", "x", "GENEA", "Pathogenic", "GRCh38", "A", "G", "c");
    clinvar_row(&conn, "rs19", "120", "x", "GENEA", "Likely pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs19", "1", "G", "G");
    submission(&conn, "SCV119", "119", "Pathogenic", "Shared condition", "", REVIEWED, "germline:1", "NA", "-");
    submission(&conn, "SCV120", "120", "Likely pathogenic", "Second variation", "", REVIEWED, "germline:1", "NA", "-");
    // 7. Haploid calls: a repeated letter on X (male profile only), on MT and on an autosome.
    for (rsid, variation, chromosome) in [("rs20", "121", "X"), ("rs21", "122", "MT"), ("rs22", "123", "7"), ("rs23", "124", "chrY")] {
        clinvar_row(&conn, rsid, variation, "x", "GENE6", "Pathogenic", "GRCh38", "A", "G", "c");
        call(&conn, rsid, chromosome, "G", "G");
        submission(&conn, &format!("SCV{variation}"), variation, "Pathogenic", "Haploid check", "", REVIEWED, "germline:1", "NA", "-");
    }
    // 8. Frequency guard cases: too common, ultra rare homozygous, reference-is-variant.
    for (rsid, variation, reference, alternate, a1, a2) in [
        ("rs24", "125", "A", "G", "G", "A"),
        ("rs25", "126", "A", "G", "G", "G"),
        ("rs26", "127", "T", "C", "C", "T"),
    ] {
        clinvar_row(&conn, rsid, variation, "x", "GENE7", "Pathogenic", "GRCh38", reference, alternate, "c");
        call(&conn, rsid, "1", a1, a2);
        submission(&conn, &format!("SCV{variation}"), variation, "Pathogenic", "Frequency check", "", REVIEWED, "germline:1", "NA", "-");
    }
    // 9. Quiet genotypes that match nothing.
    for index in 0..40 {
        call(&conn, &format!("rsFiller{index}"), "2", "A", "C");
    }
    conn
}

fn test_guard() -> FrequencyGuard {
    FrequencyGuard::with_entries(&[
        ("rs1", 'A', 'G', 0.03),
        ("rs2", 'C', 'T', 0.02),
        ("rs24", 'A', 'G', 0.40),
        ("rs25", 'A', 'G', 0.000_001),
        ("rs26", 'T', 'C', 0.983),
    ])
}

fn provenance(source_build: &str, orientation: &str) -> crate::parser::ImportProvenance {
    crate::parser::ImportProvenance::new(
        "synthetic-import".into(),
        "synthetic.txt".into(),
        "synthetic-sha".into(),
        crate::parser::ParseDiagnostics {
            format: "23andMe".into(),
            vendor: "synthetic".into(),
            delimiter: "tab".into(),
            source_build: source_build.into(),
            coordinate_system: "1-based-inclusive".into(),
            allele_orientation: orientation.into(),
            total_rows: 100,
            accepted_rows: 100,
            malformed_rows: 0,
            duplicate_rows: 0,
            warnings: Vec::new(),
        },
    )
}

/// The previous scan, kept as the oracle: one `LEFT JOIN` of profile, ClinVar variant and every submission of
/// that variant, filtered row by row. Returns the findings in scan order (before gene inheritance and sorting).
fn old_scan(
    conn: &Connection,
    sample_id: i64,
    assembly: &str,
    reverse_strand: bool,
    hemizygous_x: bool,
    guard: &FrequencyGuard,
) -> (Vec<GenomeWideClinVarAssociation>, usize) {
    let mut statement = conn
        .prepare(
            "SELECT g.rsid, g.allele1, g.allele2,
                    c.variation_id, c.gene_symbol, c.reference_allele_vcf,
                    c.alternate_allele_vcf, c.clinical_significance,
                    s.scv, s.clinical_significance, s.reported_phenotype_info,
                    s.submitted_phenotype_info, s.review_status, s.date_last_evaluated,
                    s.origin_counts, s.somatic_clinical_impact, s.oncogenicity,
                    g.chromosome
             FROM genotypes AS g
             LEFT JOIN clinvar.clinvar_reference AS c
               ON c.rsid = g.rsid AND c.assembly = ?2
             LEFT JOIN clinvar_submissions.clinvar_submissions AS s
               ON s.variation_id = c.variation_id
             WHERE g.sample_id = ?1
             ORDER BY g.rsid",
        )
        .unwrap();
    let mut rows = statement.query(rusqlite::params![sample_id, assembly]).unwrap();
    let mut seen = HashSet::new();
    let mut matched_variants = HashSet::new();
    let mut matches = Vec::new();
    while let Some(row) = rows.next().unwrap() {
        let rsid: String = row.get(0).unwrap_or_default();
        let variation_id: String = row.get(3).unwrap_or_default();
        if variation_id.is_empty() {
            continue;
        }
        let scv: String = row.get(8).unwrap_or_default();
        if scv.is_empty() {
            continue;
        }
        let allele1: String = row.get(1).unwrap_or_default();
        let allele2: String = row.get(2).unwrap_or_default();
        let gene: String = row.get(4).unwrap_or_default();
        let reference: String = row.get(5).unwrap_or_default();
        let alternate: String = row.get(6).unwrap_or_default();
        let aggregate_classification: String = row.get(7).unwrap_or_default();
        let clinical_significance: String = row.get(9).unwrap_or_default();
        let reported_phenotype: String = row.get(10).unwrap_or_default();
        let submitted_phenotype: String = row.get(11).unwrap_or_default();
        let review_status: String = row.get(12).unwrap_or_default();
        let last_evaluated: String = row.get(13).unwrap_or_default();
        let origin_counts: String = row.get(14).unwrap_or_default();
        let somatic_clinical_impact: String = row.get(15).unwrap_or_default();
        let oncogenicity: String = row.get(16).unwrap_or_default();

        let Some(association_is) = clinvar_submission_kind(&clinical_significance) else {
            continue;
        };
        if variant_summary_is_benign_consensus(&aggregate_classification) {
            continue;
        }
        if !review_status_has_criteria(&review_status) {
            continue;
        }
        if origin_counts.to_ascii_lowercase().contains("somatic")
            || clinvar_field_is_present(&somatic_clinical_impact)
            || clinvar_field_is_present(&oncogenicity)
        {
            continue;
        }
        let Some(reference_base) = orient_dna_base(&reference, false) else {
            continue;
        };
        let Some(alternate_base) = orient_dna_base(&alternate, false) else {
            continue;
        };
        let Some(allele1) = orient_dna_base(&allele1, reverse_strand) else {
            continue;
        };
        let Some(allele2) = orient_dna_base(&allele2, reverse_strand) else {
            continue;
        };
        if allele1 != reference_base && allele1 != alternate_base
            || allele2 != reference_base && allele2 != alternate_base
        {
            continue;
        }
        let haploid = || {
            let chromosome: String = row.get(17).unwrap_or_default();
            let chromosome = chromosome.trim().to_ascii_uppercase();
            let chromosome = chromosome.trim_start_matches("CHR");
            matches!(chromosome, "MT" | "M" | "25")
                || (hemizygous_x && matches!(chromosome, "X" | "Y" | "23" | "24"))
        };
        let assessment = match guard.assess(&rsid, reference_base, alternate_base, [allele1, allele2], haploid) {
            Ok(assessment) => assessment,
            Err(Rejection::MalformedRow | Rejection::NotCarried) => continue,
        };
        let condition = if clinvar_field_is_present(&submitted_phenotype) {
            submitted_phenotype
        } else {
            reported_phenotype
        };
        if !clinvar_field_is_present(&condition) || variation_id.is_empty() || scv.is_empty() {
            continue;
        }
        let unique_key = format!("{rsid}|{variation_id}|{scv}|{condition}");
        if !seen.insert(unique_key) {
            continue;
        }
        matched_variants.insert(rsid.clone());
        matches.push(GenomeWideClinVarAssociation {
            association_is: association_is.to_string(),
            association_scope: "variant".to_string(),
            condition: condition.trim().to_string(),
            rsid: rsid.clone(),
            gene_symbol: (!gene.trim().is_empty()).then_some(gene),
            variation_id: variation_id.clone(),
            scv_accession: scv.clone(),
            clinical_significance,
            variant_summary_clinical_significance: aggregate_classification.clone(),
            review_status,
            last_evaluated: (!last_evaluated.trim().is_empty()).then_some(last_evaluated),
            allele_match: "matched".to_string(),
            origin_status: if origin_counts.to_ascii_lowercase().contains("germline") {
                "Germline observation reported".to_string()
            } else {
                "Origin not specified".to_string()
            },
            variant_summary_conflict: aggregate_classification.to_ascii_lowercase().contains("conflict"),
            source_url: format!("https://www.ncbi.nlm.nih.gov/clinvar/?term={scv}"),
            alt_allele_copies: assessment.copies,
            plausibility: assessment.plausibility.as_str().to_string(),
            allele_frequency: assessment.allele_frequency,
            inheritance: Vec::new(),
            relevance: RELEVANCE_UNCLEAR.to_string(),
        });
    }
    (matches, matched_variants.len())
}

/// The old scan plus the unchanged post-processing the shipped function applies to it.
fn old_discovery(
    conn: &Connection,
    assembly: &str,
    reverse_strand: bool,
    hemizygous_x: bool,
    guard: &FrequencyGuard,
) -> (serde_json::Value, usize, usize) {
    let (mut matches, matched_variants) = old_scan(conn, 1, assembly, reverse_strand, hemizygous_x, guard);
    let association_count = matches.len();
    apply_gene_inheritance_and_relevance(conn, &mut matches, |_| hemizygous_x);
    sort_genomewide_matches(&mut matches);
    matches.truncate(MAX_GENOMEWIDE_CLINVAR_ASSOCIATIONS);
    (serde_json::to_value(&matches).unwrap(), matched_variants, association_count)
}

fn assert_scan_equivalent(conn: &Connection, label: &str) {
    let guard = test_guard();
    for (build, orientation, reverse) in [
        ("GRCh38", "forward-strand (synthetic test)", false),
        ("GRCh38", "reverse-strand (synthetic test)", true),
    ] {
        for male_profile in [false, true] {
            conn.execute(
                "UPDATE samples SET genetic_sex = ?1 WHERE id = 1",
                [if male_profile { "Male" } else { "Female" }],
            )
            .unwrap();
            let (expected, expected_variants, expected_count) = old_discovery(conn, build, reverse, male_profile, &guard);
            let discovery = fetch_genomewide_clinvar_discovery(conn, 1, Some(&provenance(build, orientation)), &guard).unwrap();
            let got = serde_json::to_value(&discovery.associations).unwrap();
            assert_eq!(got, expected, "{label} ({orientation}, male={male_profile})");
            assert_eq!(discovery.exact_variant_count as usize, expected_variants, "{label} variants");
            assert_eq!(discovery.association_count as usize, expected_count, "{label} associations");
        }
    }
}

#[test]
fn the_join_scan_finds_exactly_what_the_old_join_found_without_the_new_index() {
    let conn = scan_fixture();
    // Sanity: the fixture produces real findings, so equality is not vacuous.
    let (found, _, _) = old_discovery(&conn, "GRCh38", false, false, &test_guard());
    assert!(found.as_array().unwrap().len() >= 8, "{found}");
    assert_scan_equivalent(&conn, "no covering index");
}

#[test]
fn the_join_scan_finds_exactly_what_the_old_join_found_with_the_new_index() {
    let conn = scan_fixture();
    add_report_indexes(&conn);
    assert_scan_equivalent(&conn, "covering index");
}

#[test]
fn the_fixture_exercises_the_filters_it_claims_to() {
    let conn = scan_fixture();
    let guard = test_guard();
    let (rows, _) = old_scan(&conn, 1, "GRCh38", false, false, &guard);
    let scvs: Vec<&str> = rows.iter().map(|row| row.scv_accession.as_str()).collect();
    for kept in [
        "SCV1", "SCV2", "SCV6", "SCV7", "SCV8", "SCV9", "SCV19", "SCV22", "SCV23", "SCV30", "SCV106", "SCV107",
        "SCV108", "SCV112", "SCV119", "SCV120",
    ] {
        assert!(scvs.contains(&kept), "{kept} should be found: {scvs:?}");
    }
    for dropped in [
        "SCV3", "SCV4", "SCV5", "SCV10", "SCV11", "SCV12", "SCV13", "SCV14", "SCV15", "SCV16", "SCV17", "SCV18",
        "SCV20", "SCV21", "SCV103", "SCV104", "SCV105", "SCV109", "SCV110", "SCV111", "SCV113", "SCV114",
        "SCV115",
    ] {
        assert!(!scvs.contains(&dropped), "{dropped} should be filtered: {scvs:?}");
    }
    // The same variation listed under two genes yields one finding, not two.
    assert_eq!(scvs.iter().filter(|scv| **scv == "SCV119").count(), 1);
}

#[test]
fn a_scan_with_no_submissions_table_content_or_no_calls_still_matches() {
    let conn = empty_profile_and_reference();
    clinvar_row(&conn, "rs1", "1", "x", "G", "Pathogenic", "GRCh38", "A", "G", "c");
    call(&conn, "rs1", "1", "A", "G");
    assert_scan_equivalent(&conn, "empty submissions");
    conn.execute("DELETE FROM genotypes", []).unwrap();
    assert_scan_equivalent(&conn, "empty profile");
}

fn plan(conn: &Connection, sql: &str, params: impl rusqlite::Params) -> String {
    let mut statement = conn.prepare(&format!("EXPLAIN QUERY PLAN {sql}")).unwrap();
    let rows: Vec<String> = statement.query_map(params, |row| row.get::<_, String>(3)).unwrap().flatten().collect();
    rows.join(" | ")
}

#[test]
fn the_scan_reads_clinvar_through_the_covering_index_and_submissions_through_the_variation_index() {
    let conn = scan_fixture();
    let join = "SELECT g.rsid, g.allele1, g.allele2, c.variation_id, c.gene_symbol, c.reference_allele_vcf,
                       c.alternate_allele_vcf, c.clinical_significance, g.chromosome
                FROM genotypes AS g
                LEFT JOIN clinvar.clinvar_reference AS c ON c.rsid = g.rsid AND c.assembly = ?2
                WHERE g.sample_id = ?1 ORDER BY g.rsid";
    let before = plan(&conn, join, rusqlite::params![1, "GRCh38"]);
    assert!(!before.contains("idx_clinvar_reference_join"), "{before}");
    assert!(before.contains("SEARCH c"), "never a scan of ClinVar: {before}");
    add_report_indexes(&conn);
    let after = plan(&conn, join, rusqlite::params![1, "GRCh38"]);
    assert!(after.contains("COVERING INDEX idx_clinvar_reference_join"), "{after}");
    assert!(!after.contains("SCAN c"), "{after}");
    let kinds = plan(&conn, SUBMISSION_KINDS_SQL, ["101"]);
    assert!(kinds.contains("idx_clinvar_submissions_variation"), "{kinds}");
    let detail = plan(&conn, SUBMISSION_DETAIL_SQL, [1]);
    assert!(detail.contains("SEARCH") && detail.contains("rowid=?"), "{detail}");
}
