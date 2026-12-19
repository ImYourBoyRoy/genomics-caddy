// ./src-tauri/src/offline/import_clinvar.rs
use super::compress::open_text_auto;
use crate::research::util::normalize_rsid;
use rayon::prelude::*;
use rusqlite::{Connection, params};
use std::io::BufRead;
use std::path::{Path, PathBuf};

fn find_col(headers: &[String], candidates: &[&str]) -> Option<usize> {
    headers.iter().position(|h| {
        let u = h.trim().trim_start_matches('#').to_uppercase();
        candidates.iter().any(|c| {
            u == c.to_uppercase() || u.replace(' ', "") == c.to_uppercase().replace(' ', "")
        })
    })
}

use tauri::Emitter;

struct ClinVarRow {
    rsid: String,
    allele_id: String,
    variation_id: String,
    val_type: String,
    name: String,
    gene_symbol: String,
    clinical_significance: String,
    clin_sig_simple: String,
    last_evaluated: String,
    rcv_accession: String,
    phenotype_ids: String,
    phenotype_list: String,
    origin_simple: String,
    assembly_norm: String,
    chromosome: String,
    start: Option<i64>,
    stop: Option<i64>,
    review_status: String,
    number_submitters: Option<i64>,
    position_vcf: Option<i64>,
    reference_allele_vcf: String,
    alternate_allele_vcf: String,
    scvs_for_aggregate_germline_classification: String,
    gene: String,
    conditions: String,
    relevant_allele: String,
}

/// Smallest deletion or duplication kept for structural matching; shorter events are ordinary indels that the
/// exact-allele scan already handles.
const MIN_STRUCTURAL_LENGTH: i64 = 50;

/// A ClinVar pathogenic-class deletion or duplication with a stated region, for overlap matching against the
/// structural variants of a sequencing file. Kept apart from `clinvar_reference` so the array and exact-allele paths,
/// which never use it, are unchanged.
struct StructuralRow {
    variation_id: String,
    gene_symbol: String,
    sv_class: &'static str,
    chromosome: String,
    start: i64,
    stop: i64,
    assembly: String,
    clinical_significance: String,
    review_status: String,
    origin_simple: String,
}

/// `loss` for deletions and copy-number losses, `gain` for duplications and copy-number gains.
fn structural_class(variant_type: &str) -> Option<&'static str> {
    match variant_type.trim().to_ascii_lowercase().as_str() {
        "deletion" | "copy number loss" => Some("loss"),
        "duplication" | "copy number gain" => Some("gain"),
        _ => None,
    }
}

fn normalize_assembly(raw: String) -> String {
    let upper = raw.to_uppercase();
    if upper.contains("37") || upper.contains("19") {
        "GRCh37".to_string()
    } else if upper.contains("38") {
        "GRCh38".to_string()
    } else {
        raw
    }
}

fn insert_structural(tx: &rusqlite::Transaction<'_>, row: &StructuralRow) -> Result<(), String> {
    tx.execute(
        "INSERT OR REPLACE INTO clinvar_structural
         (variation_id, gene_symbol, sv_class, chromosome, start, stop, assembly, clinical_significance,
          review_status, origin_simple)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            row.variation_id, row.gene_symbol, row.sv_class, row.chromosome, row.start, row.stop, row.assembly,
            row.clinical_significance, row.review_status, row.origin_simple
        ],
    )
    .map(|_| ())
    .map_err(|e| e.to_string())
}

pub fn import_clinvar_variant_summary(
    conn: &Connection,
    path: &Path,
    app: Option<&tauri::AppHandle>,
) -> Result<u64, String> {
    let reader: Box<dyn BufRead> =
        open_text_auto(path).map_err(|error| format!("Open ClinVar summary: {error}"))?;

    let mut lines = reader.lines();

    let header = lines
        .next()
        .transpose()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "ClinVar summary empty".to_string())?;

    let headers: Vec<String> = header.split('\t').map(|s| s.to_string()).collect();
    let rs_idx = find_col(&headers, &["RS# (dbSNP)", "RS#", "RSID", "SNP"])
        .ok_or_else(|| "ClinVar summary missing RS# column".to_string())?;

    let allele_idx = find_col(&headers, &["#AlleleID", "AlleleID", "ALLELEID"]);
    let var_idx = find_col(&headers, &["VariationID", "VARIATION ID"]);
    let type_idx = find_col(&headers, &["Type", "TYPE"]);
    let name_idx = find_col(&headers, &["Name", "NAME"]);
    let gene_symbol_idx = find_col(&headers, &["GeneSymbol", "GENE", "GENE SYMBOL"]);
    let sig_idx = find_col(&headers, &["ClinicalSignificance", "CLINICAL SIGNIFICANCE"]);
    let sig_simple_idx = find_col(&headers, &["ClinSigSimple", "CLINSIGSIMPLE"]);
    let eval_idx = find_col(&headers, &["LastEvaluated", "LAST EVALUATED"]);
    let rcv_idx = find_col(&headers, &["RCVaccession", "RCVACCESSION"]);
    let phen_ids_idx = find_col(&headers, &["PhenotypeIDS", "PHENOTYPEIDS"]);
    let phen_list_idx = find_col(&headers, &["PhenotypeList", "PHENOTYPELIST"]);
    let origin_idx = find_col(&headers, &["OriginSimple", "ORIGINSIMPLE"]);
    let asm_idx = find_col(&headers, &["Assembly", "ASSEMBLY"]);
    let chrom_idx = find_col(&headers, &["Chromosome", "CHROMOSOME"]);
    let start_idx = find_col(&headers, &["Start", "START"]);
    let stop_idx = find_col(&headers, &["Stop", "STOP"]);
    let review_idx = find_col(&headers, &["ReviewStatus", "REVIEW STATUS"]);
    let submitters_idx = find_col(&headers, &["NumberSubmitters", "NUMBERSUBMITTERS"]);
    let pos_vcf_idx = find_col(&headers, &["PositionVCF", "POSITIONVCF"]);
    let ref_vcf_idx = find_col(&headers, &["ReferenceAlleleVCF", "REFERENCEALLELEVCF"]);
    let alt_vcf_idx = find_col(&headers, &["AlternateAlleleVCF", "ALTERNATEALLELEVCF"]);
    let scvs_idx = find_col(
        &headers,
        &[
            "SCVsForAggregateGermlineClassification",
            "SCVSFORAGGREGATEGERMLINECLASSIFICATION",
        ],
    );

    // Locate active clinvar.db file path
    let clinvar_path_str: String = conn
        .query_row(
            "SELECT file FROM pragma_database_list() WHERE name = 'clinvar'",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Query clinvar.db path: {e}"))?;

    let clinvar_path = PathBuf::from(&clinvar_path_str);
    let clinvar_dir = clinvar_path.parent().unwrap_or_else(|| Path::new("."));
    let staging_path = clinvar_dir.join("clinvar_staging.db");

    if staging_path.is_file() {
        let _ = std::fs::remove_file(&staging_path);
    }

    // Open staging database connection
    let staging_conn =
        Connection::open(&staging_path).map_err(|e| format!("Open staging DB: {e}"))?;

    // Apply ingestion write performance PRAGMAs
    staging_conn.execute("PRAGMA synchronous = OFF", []).ok();
    staging_conn
        .execute("PRAGMA journal_mode = MEMORY", [])
        .ok();
    staging_conn.execute("PRAGMA cache_size = 100000", []).ok();

    staging_conn
        .execute(
            "CREATE TABLE IF NOT EXISTS clinvar_reference (
            rsid TEXT NOT NULL,
            allele_id TEXT NOT NULL DEFAULT '',
            variation_id TEXT NOT NULL DEFAULT '',
            type TEXT NOT NULL DEFAULT '',
            name TEXT NOT NULL DEFAULT '',
            gene_symbol TEXT NOT NULL DEFAULT '',
            clinical_significance TEXT NOT NULL DEFAULT '',
            clin_sig_simple TEXT NOT NULL DEFAULT '',
            last_evaluated TEXT NOT NULL DEFAULT '',
            rcv_accession TEXT NOT NULL DEFAULT '',
            phenotype_ids TEXT NOT NULL DEFAULT '',
            phenotype_list TEXT NOT NULL DEFAULT '',
            origin_simple TEXT NOT NULL DEFAULT '',
            assembly TEXT NOT NULL DEFAULT '',
            chromosome TEXT NOT NULL DEFAULT '',
            start INTEGER,
            stop INTEGER,
            review_status TEXT NOT NULL DEFAULT '',
            number_submitters INTEGER,
            position_vcf INTEGER,
            reference_allele_vcf TEXT NOT NULL DEFAULT '',
            alternate_allele_vcf TEXT NOT NULL DEFAULT '',
            scvs_for_aggregate_germline_classification TEXT NOT NULL DEFAULT '',
            gene TEXT NOT NULL DEFAULT '',
            conditions TEXT NOT NULL DEFAULT '',
            relevant_allele TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (rsid, assembly, gene_symbol, variation_id)
        )",
            [],
        )
        .map_err(|e| format!("Create staging schema: {e}"))?;
    staging_conn
        .execute(
            "CREATE TABLE IF NOT EXISTS clinvar_structural (
            variation_id TEXT NOT NULL,
            gene_symbol TEXT NOT NULL DEFAULT '',
            sv_class TEXT NOT NULL,
            chromosome TEXT NOT NULL,
            start INTEGER NOT NULL,
            stop INTEGER NOT NULL,
            assembly TEXT NOT NULL,
            clinical_significance TEXT NOT NULL DEFAULT '',
            review_status TEXT NOT NULL DEFAULT '',
            origin_simple TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (variation_id, assembly)
        )",
            [],
        )
        .map_err(|e| format!("Create structural staging schema: {e}"))?;

    let start_time = std::time::Instant::now();

    let parse_line = |line: &str| -> Option<ClinVarRow> {
        let parts: Vec<&str> = line.split('\t').collect();
        let rs_field = parts.get(rs_idx).copied().unwrap_or("").trim();
        // Variants without a dbSNP rsID (about one in four pathogenic variants in ClinVar) are kept with an empty
        // rsID, but only when ClinVar classes them pathogenic-ish and gives usable VCF alleles below. They can never
        // match an array genotype, and they are exactly what a sequencing VCF is matched on.
        let has_rsid = !(rs_field.is_empty() || matches!(rs_field, "-" | "na" | "-1" | "0"));
        let rsid = if has_rsid { normalize_rsid(rs_field)? } else { String::new() };
        let allele_id = allele_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let variation_id = var_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let val_type = type_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let name = name_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let gene_symbol = gene_symbol_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let clinical_significance = sig_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let clin_sig_simple = sig_simple_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let last_evaluated = eval_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let rcv_accession = rcv_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let phenotype_ids = phen_ids_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let phenotype_list = phen_list_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let origin_simple = origin_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let assembly = asm_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let chromosome = chrom_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();

        let start = start_idx
            .and_then(|i| parts.get(i))
            .and_then(|s| s.parse::<i64>().ok());
        let stop = stop_idx
            .and_then(|i| parts.get(i))
            .and_then(|s| s.parse::<i64>().ok());

        let review_status = review_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let number_submitters = submitters_idx
            .and_then(|i| parts.get(i))
            .and_then(|s| s.parse::<i64>().ok());
        let position_vcf = pos_vcf_idx
            .and_then(|i| parts.get(i))
            .and_then(|s| s.parse::<i64>().ok());

        let reference_allele_vcf = ref_vcf_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let alternate_allele_vcf = alt_vcf_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();
        let scvs_for_aggregate_germline_classification = scvs_idx
            .and_then(|i| parts.get(i))
            .map(|s| s.trim())
            .unwrap_or("")
            .to_string();

        if !has_rsid {
            let is_dna = |value: &str| {
                !value.is_empty() && value.bytes().all(|byte| matches!(byte.to_ascii_uppercase(), b'A' | b'C' | b'G' | b'T'))
            };
            let pathogenic_class = clinical_significance.to_ascii_lowercase().contains("pathogenic");
            if !pathogenic_class
                || position_vcf.is_none()
                || !is_dna(&reference_allele_vcf)
                || !is_dna(&alternate_allele_vcf)
            {
                return None;
            }
        }

        let assembly_norm = normalize_assembly(assembly);

        let gene = gene_symbol.clone();
        let conditions = phenotype_list.clone();
        let relevant_allele = if !alternate_allele_vcf.is_empty() {
            alternate_allele_vcf.clone()
        } else {
            reference_allele_vcf.clone()
        };

        Some(ClinVarRow {
            rsid,
            allele_id,
            variation_id,
            val_type,
            name,
            gene_symbol,
            clinical_significance,
            clin_sig_simple,
            last_evaluated,
            rcv_accession,
            phenotype_ids,
            phenotype_list,
            origin_simple,
            assembly_norm,
            chromosome,
            start,
            stop,
            review_status,
            number_submitters,
            position_vcf,
            reference_allele_vcf,
            alternate_allele_vcf,
            scvs_for_aggregate_germline_classification,
            gene,
            conditions,
            relevant_allele,
        })
    };

    // Pathogenic-class deletions and duplications with a stated region of at least 50 bases, from the same file.
    let parse_structural_line = |line: &str| -> Option<StructuralRow> {
        let parts: Vec<&str> = line.split('\t').collect();
        let field = |index: Option<usize>| index.and_then(|i| parts.get(i)).map_or("", |value| value.trim());
        let sv_class = structural_class(field(type_idx))?;
        let significance = field(sig_idx);
        let lowered = significance.to_ascii_lowercase();
        if !lowered.contains("pathogenic") || lowered.contains("conflict") || lowered.contains("uncertain") {
            return None;
        }
        let origin = field(origin_idx).to_ascii_lowercase();
        if origin == "somatic" {
            return None;
        }
        let start = field(start_idx).parse::<i64>().ok().filter(|value| *value > 0)?;
        let stop = field(stop_idx).parse::<i64>().ok()?;
        if stop < start || stop - start + 1 < MIN_STRUCTURAL_LENGTH {
            return None;
        }
        let chromosome = field(chrom_idx).to_ascii_uppercase();
        let variation_id = field(var_idx);
        if chromosome.is_empty() || variation_id.is_empty() {
            return None;
        }
        Some(StructuralRow {
            variation_id: variation_id.to_string(),
            gene_symbol: field(gene_symbol_idx).to_string(),
            sv_class,
            chromosome,
            start,
            stop,
            assembly: normalize_assembly(field(asm_idx).to_string()),
            clinical_significance: significance.to_string(),
            review_status: field(review_idx).to_string(),
            origin_simple: origin,
        })
    };

    let mut tx = staging_conn
        .unchecked_transaction()
        .map_err(|e| e.to_string())?;
    let mut count = 0u64;
    let mut chunk = Vec::with_capacity(20_000);

    for line_res in lines {
        if crate::offline::sync::is_offline_import_cancelled() {
            return Err("ClinVar import cancelled by user.".into());
        }
        let line = line_res.map_err(|e| e.to_string())?;
        if line.is_empty() {
            continue;
        }
        chunk.push(line);

        if chunk.len() >= 20_000 {
            let parsed_rows: Vec<ClinVarRow> =
                chunk.par_iter().filter_map(|l| parse_line(l)).collect();
            let structural_rows: Vec<StructuralRow> =
                chunk.par_iter().filter_map(|l| parse_structural_line(l)).collect();
            for row in &structural_rows {
                insert_structural(&tx, row)?;
            }

            for row in parsed_rows {
                tx.execute(
                    "INSERT OR REPLACE INTO clinvar_reference (
                        rsid, allele_id, variation_id, type, name, gene_symbol,
                        clinical_significance, clin_sig_simple, last_evaluated, rcv_accession,
                        phenotype_ids, phenotype_list, origin_simple, assembly, chromosome,
                        start, stop, review_status, number_submitters, position_vcf,
                        reference_allele_vcf, alternate_allele_vcf, scvs_for_aggregate_germline_classification,
                        gene, conditions, relevant_allele
                     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    params![
                        row.rsid, row.allele_id, row.variation_id, row.val_type, row.name, row.gene_symbol,
                        row.clinical_significance, row.clin_sig_simple, row.last_evaluated, row.rcv_accession,
                        row.phenotype_ids, row.phenotype_list, row.origin_simple, row.assembly_norm, row.chromosome,
                        row.start, row.stop, row.review_status, row.number_submitters, row.position_vcf,
                        row.reference_allele_vcf, row.alternate_allele_vcf, row.scvs_for_aggregate_germline_classification,
                        row.gene, row.conditions, row.relevant_allele
                    ],
                ).map_err(|e| e.to_string())?;
                count += 1;
            }

            tx.commit().map_err(|e| e.to_string())?;
            if let Some(handle) = app {
                let elapsed = start_time.elapsed().as_secs_f64();
                let speed = if elapsed > 0.0 {
                    count as f64 / elapsed
                } else {
                    0.0
                };
                let _ = handle.emit(
                    "offline:import_progress",
                    serde_json::json!({
                        "asset_id": "clinvar_variant_summary",
                        "rows_processed": count,
                        "percent": null,
                        "rows_per_second": speed as u64,
                        "eta_seconds": null,
                        "message": format!("Indexing ClinVar · {} rows · {:.0} rows/s", count, speed)
                    }),
                );
            }
            tx = staging_conn
                .unchecked_transaction()
                .map_err(|e| e.to_string())?;
            chunk.clear();
        }
    }

    // Process remainder
    if !chunk.is_empty() {
        let parsed_rows: Vec<ClinVarRow> = chunk.par_iter().filter_map(|l| parse_line(l)).collect();
        let structural_rows: Vec<StructuralRow> = chunk.par_iter().filter_map(|l| parse_structural_line(l)).collect();
        for row in &structural_rows {
            insert_structural(&tx, row)?;
        }

        for row in parsed_rows {
            tx.execute(
                "INSERT OR REPLACE INTO clinvar_reference (
                    rsid, allele_id, variation_id, type, name, gene_symbol,
                    clinical_significance, clin_sig_simple, last_evaluated, rcv_accession,
                    phenotype_ids, phenotype_list, origin_simple, assembly, chromosome,
                    start, stop, review_status, number_submitters, position_vcf,
                    reference_allele_vcf, alternate_allele_vcf, scvs_for_aggregate_germline_classification,
                    gene, conditions, relevant_allele
                 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                params![
                    row.rsid, row.allele_id, row.variation_id, row.val_type, row.name, row.gene_symbol,
                    row.clinical_significance, row.clin_sig_simple, row.last_evaluated, row.rcv_accession,
                    row.phenotype_ids, row.phenotype_list, row.origin_simple, row.assembly_norm, row.chromosome,
                    row.start, row.stop, row.review_status, row.number_submitters, row.position_vcf,
                    row.reference_allele_vcf, row.alternate_allele_vcf, row.scvs_for_aggregate_germline_classification,
                    row.gene, row.conditions, row.relevant_allele
                ],
            ).map_err(|e| e.to_string())?;
            count += 1;
        }
    }
    tx.commit().map_err(|e| e.to_string())?;

    // Secondary indexes for report/agent lookups (PK alone is composite).
    staging_conn
        .execute_batch(
            "
            CREATE INDEX IF NOT EXISTS idx_clinvar_reference_rsid ON clinvar_reference(rsid);
            CREATE INDEX IF NOT EXISTS idx_clinvar_reference_gene ON clinvar_reference(gene_symbol);
            CREATE INDEX IF NOT EXISTS idx_clinvar_reference_varid ON clinvar_reference(variation_id);
            CREATE INDEX IF NOT EXISTS idx_clinvar_reference_coords
                ON clinvar_reference(assembly, chromosome, start);
            CREATE INDEX IF NOT EXISTS idx_clinvar_structural_coords
                ON clinvar_structural(assembly, chromosome, start);
            ",
        )
        .map_err(|e| format!("ClinVar index create failed: {e}"))?;
    // The report's gene screen and profile join read through these two (see `report_indexes.rs`).
    super::report_indexes::create_all(&staging_conn)?;

    if let Some(handle) = app {
        let _ = handle.emit(
            "offline:import_progress",
            serde_json::json!({
                "asset_id": "clinvar_variant_summary",
                "rows_processed": count,
                "percent": 100,
                "rows_per_second": 0,
                "eta_seconds": null,
                "message": format!("ClinVar import complete · {} rows indexed", count)
            }),
        );
    }

    // Drop staging connection to release file lock before swap
    drop(staging_conn);

    // Detach current clinvar database on the main connection to release lock on clinvar.db
    let _ = conn.execute("DETACH DATABASE clinvar", []);

    // Swap files atomically
    if clinvar_path.is_file() {
        let _ = std::fs::remove_file(&clinvar_path);
    }
    std::fs::rename(&staging_path, &clinvar_path)
        .map_err(|e| format!("Staging swap rename failed: {e}"))?;

    // Re-attach new clinvar database to connection
    let attach_clinvar = format!(
        "ATTACH DATABASE '{}' AS clinvar",
        clinvar_path.to_string_lossy().replace('\\', "/")
    );
    conn.execute(&attach_clinvar, [])
        .map_err(|e| format!("Re-attach clinvar failed: {e}"))?;

    Ok(count)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Variants without an rsID are kept only when ClinVar calls them pathogenic-class and gives usable VCF
    /// alleles, because a sequencing file is matched on those and arrays can never use them.
    #[test]
    fn keeps_pathogenic_variants_without_an_rsid_and_still_drops_unusable_ones() {
        let data_dir = std::env::temp_dir().join(format!("dna_tools_clinvar_unindexed_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&data_dir);
        std::fs::create_dir_all(&data_dir).unwrap();
        let conn = crate::db::connect(data_dir.join("user_genome.db")).unwrap();
        crate::db::ensure_catalog_db_attached(&conn, &data_dir, "clinvar").unwrap();

        let header = "#AlleleID\tType\tName\tGeneSymbol\tClinicalSignificance\tClinSigSimple\tLastEvaluated\tRS# (dbSNP)\tRCVaccession\tPhenotypeIDS\tPhenotypeList\tOriginSimple\tAssembly\tChromosome\tStart\tStop\tReviewStatus\tNumberSubmitters\tVariationID\tPositionVCF\tReferenceAlleleVCF\tAlternateAlleleVCF";
        let rows = [
            // With an rsID: kept whatever its classification.
            "1\tsingle nucleotide variant\tn1\tGENE1\tUncertain significance\t0\t-\t111\tRCV1\t-\tp1\tgermline\tGRCh38\t1\t100\t100\tcriteria provided, single submitter\t1\t9001\t100\tA\tG",
            // No rsID, pathogenic frameshift-style deletion with VCF alleles: kept.
            "2\tDeletion\tn2\tGENE2\tPathogenic\t1\t-\t-1\tRCV2\t-\tp2\tgermline\tGRCh38\t2\t200\t202\tcriteria provided, single submitter\t1\t9002\t200\tAGT\tA",
            // No rsID and benign: dropped.
            "3\tDeletion\tn3\tGENE3\tBenign\t0\t-\t-1\tRCV3\t-\tp3\tgermline\tGRCh38\t3\t300\t302\tcriteria provided, single submitter\t1\t9003\t300\tAGT\tA",
            // No rsID, pathogenic, but a structural change with no VCF alleles: dropped.
            "4\tcopy number loss\tn4\tGENE4\tPathogenic\t1\t-\t-1\tRCV4\t-\tp4\tgermline\tGRCh38\t4\t400\t900\tcriteria provided, single submitter\t1\t9004\tna\tna\tna",
            // Structural rows for the overlap table: a duplication (kept), a short one, a benign one, a conflicting
            // one and a somatic one (all dropped from it).
            "5\tDuplication\tn5\tGENE5\tLikely pathogenic\t1\t-\t-1\tRCV5\t-\tp5\tgermline\tGRCh37\t5\t5000\t8000\tcriteria provided, single submitter\t1\t9005\tna\tna\tna",
            "6\tDeletion\tn6\tGENE6\tPathogenic\t1\t-\t-1\tRCV6\t-\tp6\tgermline\tGRCh38\t6\t600\t620\tcriteria provided, single submitter\t1\t9006\tna\tna\tna",
            "7\tDeletion\tn7\tGENE7\tBenign\t0\t-\t-1\tRCV7\t-\tp7\tgermline\tGRCh38\t7\t700\t9000\tcriteria provided, single submitter\t1\t9007\tna\tna\tna",
            "8\tDeletion\tn8\tGENE8\tConflicting classifications of pathogenicity\t0\t-\t-1\tRCV8\t-\tp8\tgermline\tGRCh38\t8\t800\t9000\tcriteria provided, single submitter\t1\t9008\tna\tna\tna",
            "9\tDeletion\tn9\tGENE9\tPathogenic\t1\t-\t-1\tRCV9\t-\tp9\tsomatic\tGRCh38\t9\t900\t9000\tcriteria provided, single submitter\t1\t9009\tna\tna\tna",
        ];
        let path = data_dir.join("variant_summary.txt");
        std::fs::write(&path, format!("{header}\n{}\n", rows.join("\n"))).unwrap();

        let imported = import_clinvar_variant_summary(&conn, &path, None).unwrap();
        assert_eq!(imported, 2, "structural rows go to their own table and are not counted here");
        let kept: Vec<(String, String)> = conn
            .prepare("SELECT variation_id, rsid FROM clinvar.clinvar_reference ORDER BY variation_id")
            .unwrap()
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert_eq!(kept, [("9001".to_string(), "rs111".to_string()), ("9002".to_string(), String::new())]);

        let structural: Vec<(String, String, String, i64, i64)> = conn
            .prepare("SELECT variation_id, sv_class, assembly, start, stop FROM clinvar.clinvar_structural ORDER BY variation_id")
            .unwrap()
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?)))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert_eq!(
            structural,
            [
                ("9004".to_string(), "loss".to_string(), "GRCh38".to_string(), 400, 900),
                ("9005".to_string(), "gain".to_string(), "GRCh37".to_string(), 5000, 8000),
            ]
        );

        drop(conn);
        let _ = std::fs::remove_dir_all(&data_dir);
    }
}
