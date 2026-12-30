// ./src-tauri/src/db.rs
/*
Module Docstring:
Purpose: Database management (SQLite) for storing standard genomes and clinical reference data.
Responsibilities:
- Initialize SQLite tables for samples, genotypes, and variant annotations.
- Perform high-speed transactional batch insertions of parsed SNPs.
- Support multi-sample ingestion (AncestryDNA / 23andMe files).
- Query variants by rsID, chromosome range, or trait criteria.
Key Inputs: SQLite connection handles, SNP records, liftover engine references.
Key Outputs: Query results and transaction success status.
Operational Notes: Uses prepared statements and explicit transaction blocks for performance.
*/

use crate::liftover::LiftoverEngine;
use crate::parser::{ImportProvenance, ParseDiagnostics, SnpRecord};
use rusqlite::{Connection, OptionalExtension, Result, TransactionBehavior, params};
use std::path::{Path, PathBuf};
use std::time::Duration;

const DB_BOOTSTRAP_KEY: &str = "db_bootstrapped_v1";
/// Secondary indexes a fresh import builds once after its rows instead of updating them row by row.
const GENOTYPE_INDEX_SQL: &str = "CREATE INDEX IF NOT EXISTS idx_genotypes_rsid ON genotypes(rsid);
     CREATE INDEX IF NOT EXISTS idx_genotypes_coords ON genotypes(chromosome, position_grch38);";
const VARIANT_LOCUS_INDEX_SQL: &str = "CREATE INDEX IF NOT EXISTS idx_variant_locus_rsid ON variant_locus(rsid);
     CREATE INDEX IF NOT EXISTS idx_variant_locus_coords ON variant_locus(assembly, chrom, pos);";
/// Page cache (64 MiB) for connections that bulk-write a freshly imported genome.
const BULK_WRITE_CACHE_PRAGMA: &str = "PRAGMA cache_size = -65536;";
/// Wait for locks instead of failing immediately when registry/sample/sidecar
/// connections contend (sweep start, offline sync, cache writes).
const SQLITE_BUSY_TIMEOUT: Duration = Duration::from_millis(8_000);

/// Per-connection pragmas that reduce SQLITE_BUSY under concurrent opens.
fn apply_runtime_pragmas(conn: &Connection) -> Result<()> {
    conn.busy_timeout(SQLITE_BUSY_TIMEOUT)?;
    // WAL allows readers during writes; NORMAL sync is safe enough for local app DBs.
    let _ = conn.query_row("PRAGMA journal_mode = WAL;", [], |row| row.get::<_, String>(0));
    conn.execute_batch(
        "PRAGMA synchronous = NORMAL;
         PRAGMA temp_store = MEMORY;",
    )?;
    Ok(())
}

/// Enable WAL on ATTACHed sidecar schemas when possible (best-effort).
fn apply_wal_on_attached(conn: &Connection, schemas: &[&str]) {
    for schema in schemas {
        let sql = format!("PRAGMA {schema}.journal_mode = WAL;");
        let _ = conn.query_row(&sql, [], |row| row.get::<_, String>(0));
        let sync = format!("PRAGMA {schema}.synchronous = NORMAL;");
        let _ = conn.execute(&sync, []);
    }
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct SampleInfo {
    pub id: i64,
    pub name: String,
    pub genetic_sex: String,
    pub imported_at: String,
}

#[derive(Debug, serde::Serialize)]
pub struct DbSnpRecord {
    pub sample_id: i64,
    pub rsid: String,
    pub chromosome: String,
    pub position_grch37: Option<u64>,
    pub position_grch38: Option<u64>,
    pub allele1: String,
    pub allele2: String,
}

pub fn connect<P: AsRef<Path>>(path: P) -> Result<Connection> {
    let conn = crate::db_crypto::open_encrypted(path.as_ref())?;
    apply_runtime_pragmas(&conn)?;
    conn.execute("PRAGMA foreign_keys = ON;", [])?;
    let parent_dir = path.as_ref().parent().unwrap_or_else(|| Path::new("."));
    attach_public_databases(&conn, parent_dir)?;
    apply_wal_on_attached(
        &conn,
        &[
            "reference",
            "api_cache_db",
            "clinvar",
            "clinvar_submissions",
            "dbsnp",
            "gwas",
            "pharmgkb",
            "clingen",
            "mane",
        ],
    );
    Ok(conn)
}

/// Registry file that holds `offline_asset_registry` (attached as `reference`).
pub fn registry_db_path(db_path: &Path) -> std::path::PathBuf {
    db_path
        .parent()
        .unwrap_or_else(|| Path::new("."))
        .join("genomics_reference.db")
}

/// Catalog sidecars a status check may read, as `(schema, file name)`. Order is irrelevant.
const STATUS_SIDECARS: &[(&str, &str)] = &[
    ("clinvar", "clinvar.db"),
    ("clinvar_submissions", "clinvar_submissions.db"),
    ("dbsnp", "dbsnp.db"),
    ("gwas", "gwas.db"),
    ("pharmgkb", "pharmgkb.db"),
    ("clingen", "clingen.db"),
    ("mane", "mane.db"),
    ("api_cache_db", "api_cache.db"),
];

/// ATTACH one file with the path bound as a parameter (no quoting problems, Windows-safe).
fn attach_file(conn: &Connection, file: &Path, schema: &str) -> Result<()> {
    // `schema` is always a constant from this module, never user input.
    let file_text = file.to_string_lossy().into_owned();
    conn.execute(&format!("ATTACH DATABASE ?1 AS {schema}"), params![file_text])?;
    Ok(())
}

/// Registry-only connection for reference-data status checks.
///
/// The whole reference status path needs the asset registry (`reference` schema,
/// `genomics_reference.db`) and, for constant-time "has rows" checks, the catalog
/// sidecars that already exist. This opens an in-memory main database and attaches
/// only those files. Unlike [`connect`] it never opens the profile index
/// (`user_genome.db`) or any sample database, sets no WAL pragma, runs no catalog
/// migration and creates no sidecar. The registry file is created when missing so
/// probe results can be saved.
pub fn connect_registry_status(db_path: &Path) -> Result<Connection> {
    let conn = Connection::open_in_memory()?;
    conn.busy_timeout(SQLITE_BUSY_TIMEOUT)?;
    let registry = registry_db_path(db_path);
    if let Some(parent) = registry.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    attach_file(&conn, &registry, "reference")?;
    let dir = registry.parent().unwrap_or_else(|| Path::new("."));
    for (schema, file) in STATUS_SIDECARS {
        let path = dir.join(file);
        if path.is_file() {
            // A sidecar that cannot be attached simply reads as "no rows".
            let _ = attach_file(&conn, &path, schema);
        }
    }
    Ok(conn)
}

/// Read-only view of the registry for the network-free local inventory: attaches only
/// `genomics_reference.db` and returns `None` when that file does not exist yet
/// (nothing is created).
pub fn connect_registry_inventory(db_path: &Path) -> Result<Option<Connection>> {
    let registry = registry_db_path(db_path);
    if !registry.is_file() {
        return Ok(None);
    }
    let conn = Connection::open_in_memory()?;
    conn.busy_timeout(SQLITE_BUSY_TIMEOUT)?;
    attach_file(&conn, &registry, "reference")?;
    Ok(Some(conn))
}

/// Opens an isolated sample database and attaches shared public reference databases.
pub fn connect_sample(data_dir: &Path, sample_id: i64) -> Result<Connection> {
    let conn = open_sample(data_dir, sample_id)?;
    // Existing samples created before variant_locus was in the sample schema
    // get an empty table on first open — backfill once from genotypes.
    maybe_backfill_variant_locus(&conn, sample_id)?;
    Ok(conn)
}

/// Builds the variant placement index of a freshly imported profile, once. `connect_sample` would
/// build it while opening, only for the caller to rebuild it.
pub fn build_imported_sample_index(
    data_dir: &Path,
    sample_id: i64,
    progress: &dyn Fn(u64, u64),
) -> Result<u64, String> {
    let conn = open_sample(data_dir, sample_id).map_err(|e| e.to_string())?;
    conn.execute_batch(BULK_WRITE_CACHE_PRAGMA)
        .map_err(|e| e.to_string())?;
    // If the app closes before they are back, the next open of the profile creates them.
    conn.execute_batch(
        "DROP INDEX IF EXISTS idx_variant_locus_rsid; DROP INDEX IF EXISTS idx_variant_locus_coords;",
    )
    .map_err(|e| e.to_string())?;
    let built = crate::offline::tier2::build_variant_locus_for_sample_with_progress(&conn, sample_id, progress);
    conn.execute_batch(VARIANT_LOCUS_INDEX_SQL)
        .map_err(|e| e.to_string())?;
    built
}

fn open_sample(data_dir: &Path, sample_id: i64) -> Result<Connection> {
    std::fs::create_dir_all(crate::paths::sample_dir(data_dir, sample_id))
        .map_err(|_| rusqlite::Error::InvalidPath(crate::paths::sample_dir(data_dir, sample_id)))?;
    let conn =
        crate::db_crypto::open_encrypted(&crate::paths::sample_db_path(data_dir, sample_id))?;
    apply_runtime_pragmas(&conn)?;
    // Genotypes are the user's primary local data; in WAL mode, FULL adds a
    // sync at commit so a power loss is less likely to roll back recent imports.
    // Rebuildable reference sidecars stay on NORMAL for better throughput.
    conn.execute_batch("PRAGMA synchronous = FULL;")?;
    conn.execute("PRAGMA foreign_keys = ON;", [])?;
    attach_public_databases(&conn, data_dir)?;
    apply_wal_on_attached(
        &conn,
        &[
            "reference",
            "api_cache_db",
            "clinvar",
            "clinvar_submissions",
            "dbsnp",
            "gwas",
            "pharmgkb",
            "clingen",
            "mane",
        ],
    );
    ensure_sample_schema(&conn)?;
    Ok(conn)
}

fn maybe_backfill_variant_locus(conn: &Connection, sample_id: i64) -> Result<()> {
    // Only "is there at least one row" matters. `variant_locus` has no index on `sample_id`, so a count walks the
    // whole table (hundreds of thousands of rows) on every profile connection; EXISTS stops at the first row.
    let has_locus_rows: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM variant_locus WHERE sample_id = ? LIMIT 1)",
            params![sample_id],
            |row| row.get(0),
        )
        .unwrap_or(false);
    if has_locus_rows {
        return Ok(());
    }
    let genotype_count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM genotypes WHERE sample_id = ? AND position_grch38 IS NOT NULL AND position_grch38 > 0",
            params![sample_id],
            |row| row.get(0),
        )
        .unwrap_or(0);
    if genotype_count == 0 {
        return Ok(());
    }
    match crate::offline::tier2::build_variant_locus_for_sample(conn, sample_id) {
        Ok(n) => {
            if n > 0 {
                eprintln!(
                    "Backfilled variant_locus for sample {sample_id}: {n} rows"
                );
            }
        }
        Err(e) => {
            eprintln!(
                "Warning: failed to backfill variant_locus for sample {sample_id}: {e}"
            );
        }
    }
    Ok(())
}

/// Opens a sample database when only the registry database path is available.
pub fn connect_sample_from_registry_path(
    registry_path: &Path,
    sample_id: i64,
) -> Result<Connection> {
    if !sample_is_registered(registry_path, sample_id)? {
        return Err(rusqlite::Error::QueryReturnedNoRows);
    }
    let data_dir = registry_path.parent().unwrap_or_else(|| Path::new("."));
    connect_sample(data_dir, sample_id)
}

/// Check sample existence without opening or creating the private sample DB.
///
/// This guard is intentionally read-only: MCP/query callers must not create an
/// empty sample directory merely because a caller supplied an invalid ID.
pub fn sample_is_registered(registry_path: &Path, sample_id: i64) -> Result<bool> {
    if !registry_path.is_file() {
        return Ok(false);
    }
    let conn = Connection::open_with_flags(
        registry_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )?;
    Ok(conn
        .query_row(
            "SELECT 1 FROM samples WHERE id = ?",
            params![sample_id],
            |_| Ok(true),
        )
        .optional()?
        .unwrap_or(false))
}

/// Attach a sidecar DB only when the file already exists.
/// SQLite `ATTACH` creates empty files otherwise — we refuse that for catalog DBs
/// (clinvar/dbsnp) so they appear only after a real download/import.
fn try_attach_existing(conn: &Connection, path: &Path, schema: &str) -> bool {
    if !path.is_file() {
        return false;
    }
    let sql = format!(
        "ATTACH DATABASE '{}' AS {schema}",
        path.to_string_lossy().replace('\\', "/")
    );
    match conn.execute(&sql, []) {
        Ok(_) => true,
        Err(e) => {
            eprintln!("Warning: could not ATTACH {} as {schema}: {e}", path.display());
            false
        }
    }
}

/// Create-and-attach for operational caches that the app itself owns
/// (reference registry + HTTP cache). Catalog downloads still create clinvar/dbsnp.
fn attach_or_create(conn: &Connection, path: &Path, schema: &str) -> Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| {
            rusqlite::Error::InvalidParameterName(format!(
                "Failed to create DB directory {}: {e}",
                parent.display()
            ))
        })?;
    }
    let sql = format!(
        "ATTACH DATABASE '{}' AS {schema}",
        path.to_string_lossy().replace('\\', "/")
    );
    conn.execute(&sql, [])?;
    Ok(())
}

/// Move catalog DBs that were incorrectly written under `raw_downloads/` into `App/Data/`.
fn migrate_misplaced_catalog_dbs(data_dir: &Path) {
    for name in [
        "clinvar.db",
        "clinvar_submissions.db",
        "dbsnp.db",
        "gwas.db",
        "pharmgkb.db",
        "clingen.db",
        "mane.db",
    ] {
        let correct = data_dir.join(name);
        let misplaced = data_dir.join("raw_downloads").join(name);
        if correct.is_file() || !misplaced.is_file() {
            continue;
        }
        match std::fs::rename(&misplaced, &correct) {
            Ok(()) => eprintln!(
                "Migrated misplaced {name} from raw_downloads/ → {}",
                correct.display()
            ),
            Err(e) => {
                if let Err(copy_err) = std::fs::copy(&misplaced, &correct) {
                    eprintln!("Failed to migrate {name}: rename={e}; copy={copy_err}");
                    continue;
                }
                let _ = std::fs::remove_file(&misplaced);
                eprintln!(
                    "Migrated misplaced {name} (copy) from raw_downloads/ → {}",
                    correct.display()
                );
            }
        }
        let staging = data_dir
            .join("raw_downloads")
            .join(name.replace(".db", "_staging.db"));
        let _ = std::fs::remove_file(staging);
    }
}

fn attach_public_databases(conn: &Connection, parent_dir: &Path) -> Result<()> {
    migrate_misplaced_catalog_dbs(parent_dir);

    // App-owned sidecars (may be created empty on first launch).
    attach_or_create(conn, &parent_dir.join("genomics_reference.db"), "reference")?;
    attach_or_create(conn, &parent_dir.join("api_cache.db"), "api_cache_db")?;

    // Catalog sidecars — attach when present under App/Data/.
    let has_clinvar = try_attach_existing(conn, &parent_dir.join("clinvar.db"), "clinvar");
    let _has_clinvar_submissions = try_attach_existing(
        conn,
        &parent_dir.join("clinvar_submissions.db"),
        "clinvar_submissions",
    );
    let has_dbsnp = try_attach_existing(conn, &parent_dir.join("dbsnp.db"), "dbsnp");
    let has_gwas = try_attach_existing(conn, &parent_dir.join("gwas.db"), "gwas");
    let has_pharmgkb = try_attach_existing(conn, &parent_dir.join("pharmgkb.db"), "pharmgkb");
    let has_clingen = try_attach_existing(conn, &parent_dir.join("clingen.db"), "clingen");
    let has_mane = try_attach_existing(conn, &parent_dir.join("mane.db"), "mane");

    // One-time: if dedicated DBs are missing but reference still holds the tables, split them out.
    migrate_reference_catalogs_to_sidecars(conn, parent_dir)?;

    // Re-probe after possible migration (schema may already be attached by the migrator).
    let schema_is = |name: &str| {
        conn.query_row(
            "SELECT 1 FROM pragma_database_list WHERE name = ?1",
            params![name],
            |_| Ok(true),
        )
        .unwrap_or(false)
    };
    let has_gwas = has_gwas
        || schema_is("gwas")
        || try_attach_existing(conn, &parent_dir.join("gwas.db"), "gwas");
    let has_pharmgkb = has_pharmgkb
        || schema_is("pharmgkb")
        || try_attach_existing(conn, &parent_dir.join("pharmgkb.db"), "pharmgkb");
    let has_clingen = has_clingen
        || schema_is("clingen")
        || try_attach_existing(conn, &parent_dir.join("clingen.db"), "clingen");
    let has_mane = has_mane
        || schema_is("mane")
        || try_attach_existing(conn, &parent_dir.join("mane.db"), "mane");

    // TEMP VIEWs for unqualified reads.
    let mut reference_views: Vec<(&str, &str)> = vec![
        ("api_cache", "SELECT * FROM api_cache_db.api_cache"),
        (
            "api_cache_entries",
            "SELECT * FROM api_cache_db.api_cache_entries",
        ),
        (
            "source_records",
            "SELECT * FROM api_cache_db.source_records",
        ),
        (
            "gnomad_variant_cache",
            "SELECT * FROM reference.gnomad_variant_cache",
        ),
        ("gnomad_config", "SELECT * FROM reference.gnomad_config"),
        (
            "offline_asset_registry",
            "SELECT * FROM reference.offline_asset_registry",
        ),
        (
            "evidence_library",
            "SELECT * FROM reference.evidence_library",
        ),
    ];

    if has_gwas {
        reference_views.push(("gwas_reference", "SELECT * FROM gwas.gwas_reference"));
    } else {
        reference_views.push(("gwas_reference", "SELECT * FROM reference.gwas_reference"));
    }
    if has_pharmgkb {
        reference_views.push((
            "pharmgkb_clinical_variants",
            "SELECT * FROM pharmgkb.pharmgkb_clinical_variants",
        ));
        reference_views.push(("pharmgkb_genes", "SELECT * FROM pharmgkb.pharmgkb_genes"));
    } else {
        reference_views.push((
            "pharmgkb_clinical_variants",
            "SELECT * FROM reference.pharmgkb_clinical_variants",
        ));
        reference_views.push((
            "pharmgkb_genes",
            "SELECT * FROM reference.pharmgkb_genes",
        ));
    }
    if has_clingen {
        reference_views.push((
            "clingen_gene_validity",
            "SELECT * FROM clingen.clingen_gene_validity",
        ));
    } else {
        reference_views.push((
            "clingen_gene_validity",
            "SELECT * FROM reference.clingen_gene_validity",
        ));
    }
    if has_mane {
        reference_views.push(("mane_transcripts", "SELECT * FROM mane.mane_transcripts"));
    } else {
        reference_views.push((
            "mane_transcripts",
            "SELECT * FROM reference.mane_transcripts",
        ));
    }
    if has_clinvar {
        reference_views.push((
            "clinvar_reference",
            "SELECT * FROM clinvar.clinvar_reference",
        ));
    }
    if has_dbsnp {
        reference_views.push(("rsid_aliases", "SELECT * FROM dbsnp.rsid_aliases"));
    }
    for (view_name, select_sql) in reference_views {
        let ddl = format!("CREATE TEMP VIEW IF NOT EXISTS {view_name} AS {select_sql}");
        if let Err(e) = conn.execute(&ddl, []) {
            eprintln!("Warning: could not create temp view {view_name} on connect: {e}");
        }
    }

    Ok(())
}

/// Split GWAS / PharmGKB / ClinGen / MANE out of genomics_reference.db into dedicated files.
fn migrate_reference_catalogs_to_sidecars(conn: &Connection, data_dir: &Path) -> Result<()> {
    // (schema, filename, source_table → dest_table pairs)
    type CatalogPlan = (&'static str, &'static str, &'static [(&'static str, &'static str)]);
    let plans: &[CatalogPlan] = &[
        (
            "gwas",
            "gwas.db",
            &[("gwas_reference", "gwas_reference")],
        ),
        (
            "pharmgkb",
            "pharmgkb.db",
            &[
                ("pharmgkb_clinical_variants", "pharmgkb_clinical_variants"),
                ("pharmgkb_genes", "pharmgkb_genes"),
            ],
        ),
        (
            "clingen",
            "clingen.db",
            &[("clingen_gene_validity", "clingen_gene_validity")],
        ),
        ("mane", "mane.db", &[("mane_transcripts", "mane_transcripts")]),
    ];

    for (schema, filename, tables) in plans {
        let dest = data_dir.join(filename);
        let already = conn
            .query_row(
                "SELECT 1 FROM pragma_database_list WHERE name = ?1",
                params![*schema],
                |_| Ok(true),
            )
            .unwrap_or(false);
        if already || dest.is_file() {
            continue;
        }

        // Only split if reference still has rows for at least one table. A row test, not a count: this runs on
        // every connection while a catalog sidecar is not downloaded yet, and a count scans the whole table.
        let mut has_rows = false;
        for (src, _) in *tables {
            let any_row: bool = conn
                .query_row(
                    &format!("SELECT EXISTS(SELECT 1 FROM reference.{src} LIMIT 1)"),
                    [],
                    |r| r.get(0),
                )
                .unwrap_or(false);
            if any_row {
                has_rows = true;
                break;
            }
        }
        if !has_rows {
            continue;
        }

        eprintln!("Splitting {schema} catalog into {}", dest.display());
        attach_or_create(conn, &dest, schema)?;
        ensure_catalog_schema_ddl(conn, schema)?;
        for (src, dst) in *tables {
            let sql = format!(
                "INSERT OR IGNORE INTO {schema}.{dst} SELECT * FROM reference.{src}"
            );
            if let Err(e) = conn.execute(&sql, []) {
                eprintln!("Warning: migrate {src} → {schema}.{dst}: {e}");
            } else {
                let _ = conn.execute(&format!("DELETE FROM reference.{src}"), []);
            }
        }
    }
    Ok(())
}

/// Ensure a catalog sidecar exists and is attached (called from offline import).
pub fn ensure_catalog_db_attached(conn: &Connection, data_dir: &Path, schema: &str) -> Result<()> {
    let filename = match schema {
        "clinvar" => "clinvar.db",
        "clinvar_submissions" => "clinvar_submissions.db",
        "dbsnp" => "dbsnp.db",
        "gwas" => "gwas.db",
        "pharmgkb" => "pharmgkb.db",
        "clingen" => "clingen.db",
        "mane" => "mane.db",
        other => {
            return Err(rusqlite::Error::InvalidParameterName(format!(
                "Unknown catalog schema: {other}"
            )));
        }
    };
    let path = data_dir.join(filename);
    let attached: bool = conn
        .query_row(
            "SELECT 1 FROM pragma_database_list WHERE name = ?1",
            params![schema],
            |_| Ok(true),
        )
        .unwrap_or(false);
    if !attached {
        attach_or_create(conn, &path, schema)?;
    }
    ensure_catalog_schema_ddl(conn, schema)?;
    Ok(())
}

/// Create tables/indexes inside an attached catalog schema.
pub fn ensure_catalog_schema_ddl(conn: &Connection, schema: &str) -> Result<()> {
    match schema {
        "gwas" => {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS gwas.gwas_reference (
                    rsid TEXT PRIMARY KEY,
                    association_count INTEGER NOT NULL DEFAULT 1,
                    top_trait TEXT NOT NULL DEFAULT '',
                    primary_gene TEXT NOT NULL DEFAULT '',
                    mapped_genes TEXT NOT NULL DEFAULT '',
                    reported_genes TEXT NOT NULL DEFAULT '',
                    best_pvalue REAL,
                    associations_json TEXT NOT NULL DEFAULT '[]'
                );
                CREATE INDEX IF NOT EXISTS gwas.idx_gwas_reference_rsid ON gwas_reference(rsid);
                ",
            )?;
        }
        "pharmgkb" => {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS pharmgkb.pharmgkb_clinical_variants (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    rsid TEXT NOT NULL,
                    gene TEXT,
                    drug TEXT,
                    phenotype TEXT,
                    evidence_level TEXT,
                    raw_json TEXT
                );
                CREATE INDEX IF NOT EXISTS pharmgkb.idx_pharmgkb_rsid ON pharmgkb_clinical_variants(rsid);
                CREATE TABLE IF NOT EXISTS pharmgkb.pharmgkb_genes (
                    pharmgkb_id TEXT PRIMARY KEY,
                    symbol TEXT NOT NULL,
                    name TEXT,
                    raw_json TEXT
                );
                CREATE INDEX IF NOT EXISTS pharmgkb.idx_pharmgkb_genes_symbol ON pharmgkb_genes(symbol);
                ",
            )?;
        }
        "clingen" => {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS clingen.clingen_gene_validity (
                    hgnc_id TEXT,
                    gene_symbol TEXT NOT NULL,
                    disease_label TEXT NOT NULL,
                    classification TEXT,
                    moi TEXT,
                    report_url TEXT,
                    PRIMARY KEY (gene_symbol, disease_label)
                );
                CREATE INDEX IF NOT EXISTS clingen.idx_clingen_gene ON clingen_gene_validity(gene_symbol);
                ",
            )?;
        }
        "mane" => {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS mane.mane_transcripts (
                    gene_symbol TEXT PRIMARY KEY,
                    ensembl_transcript TEXT,
                    refseq_transcript TEXT,
                    mane_status TEXT,
                    grch38_coordinates TEXT
                );
                ",
            )?;
        }
        "clinvar" | "dbsnp" => {
            // Created by their importers / migrate_offline_schema.
        }
        "clinvar_submissions" => {
            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS clinvar_submissions.clinvar_submissions (
                    scv TEXT PRIMARY KEY,
                    variation_id TEXT NOT NULL,
                    clinical_significance TEXT NOT NULL DEFAULT '',
                    date_last_evaluated TEXT NOT NULL DEFAULT '',
                    description TEXT NOT NULL DEFAULT '',
                    submitted_phenotype_info TEXT NOT NULL DEFAULT '',
                    reported_phenotype_info TEXT NOT NULL DEFAULT '',
                    review_status TEXT NOT NULL DEFAULT '',
                    collection_method TEXT NOT NULL DEFAULT '',
                    origin_counts TEXT NOT NULL DEFAULT '',
                    submitter TEXT NOT NULL DEFAULT '',
                    gene_symbol TEXT NOT NULL DEFAULT '',
                    explanation_of_interpretation TEXT NOT NULL DEFAULT '',
                    somatic_clinical_impact TEXT NOT NULL DEFAULT '',
                    oncogenicity TEXT NOT NULL DEFAULT ''
                );
                CREATE INDEX IF NOT EXISTS clinvar_submissions.idx_clinvar_submissions_variation
                    ON clinvar_submissions(variation_id);
                CREATE INDEX IF NOT EXISTS clinvar_submissions.idx_clinvar_submissions_classification
                    ON clinvar_submissions(clinical_significance);",
            )?;
        }
        other => {
            return Err(rusqlite::Error::InvalidParameterName(format!(
                "Unknown catalog schema DDL: {other}"
            )));
        }
    }
    Ok(())
}

thread_local! {
    static CACHED_CONN: std::cell::RefCell<Option<(std::path::PathBuf, Connection)>> = const { std::cell::RefCell::new(None) };
}

/// Run a closure with a thread-cached SQLite connection to avoid expensive open/close and lock overhead in tight loops.
pub fn with_cached_conn<F, R, P: AsRef<Path>>(path: P, f: F) -> Result<R>
where
    F: FnOnce(&Connection) -> Result<R>,
{
    let path_ref = path.as_ref();
    CACHED_CONN.with(|cell| {
        let mut guard = cell.borrow_mut();
        if let Some((ref cached_path, ref conn)) = *guard
            && cached_path == path_ref
        {
            return f(conn);
        }
        let conn = connect(path_ref)?;
        let res = f(&conn);
        *guard = Some((path_ref.to_path_buf(), conn));
        res
    })
}

/// Clear the thread-local cached connection, dropping the SQLite connection handle.
/// This must be called before sealing or modifying the database file directly.
pub fn clear_cached_conn() {
    CACHED_CONN.with(|cell| {
        *cell.borrow_mut() = None;
    });
}

/// Checkpoint WAL and drop cached handles on graceful shutdown (no encryption).
pub fn seal<P: AsRef<Path>>(path: P) -> Result<(), String> {
    clear_cached_conn();
    let path = path.as_ref();
    if path.is_file()
        && let Ok(conn) = Connection::open(path)
    {
        let _ = conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
    }
    crate::db_crypto::discard_legacy_sealed_db(path);
    Ok(())
}

fn table_exists_in_main(conn: &Connection, table_name: &str) -> bool {
    conn.query_row(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
        params![table_name],
        |_| Ok(true),
    )
    .unwrap_or(false)
}

fn migrate_to_reference_db<F: Fn(&str)>(conn: &Connection, progress: F) -> Result<()> {
    let tables_to_migrate = [
        "api_cache",
        "clinvar_reference",
        "gwas_reference",
        "source_records",
        "api_cache_entries",
        "gnomad_variant_cache",
        "gnomad_config",
        "offline_asset_registry",
        "pharmgkb_clinical_variants",
        "pharmgkb_genes",
        "clingen_gene_validity",
        "mane_transcripts",
        "rsid_aliases",
        "evidence_library",
    ];

    let mut migrated_any = false;
    let total = tables_to_migrate.len();
    for (idx, t) in tables_to_migrate.iter().enumerate() {
        if table_exists_in_main(conn, t) {
            progress(&format!(
                "Migrating reference database table: {} ({} of {})...",
                t,
                idx + 1,
                total
            ));
            let copy_sql = format!(
                "INSERT OR IGNORE INTO reference.{} SELECT * FROM main.{}",
                t, t
            );
            if let Err(e) = conn.execute(&copy_sql, []) {
                eprintln!("Failed to copy table {}: {}", t, e);
                return Err(e);
            }
            let drop_sql = format!("DROP TABLE main.{}", t);
            if let Err(e) = conn.execute(&drop_sql, []) {
                eprintln!("Failed to drop table {}: {}", t, e);
                return Err(e);
            }
            migrated_any = true;
        }
    }

    if migrated_any {
        progress("Vacuuming user database to reclaim disk space...");
        let _ = conn.execute("VACUUM", []);
    }

    Ok(())
}

pub fn open_user_db<P: AsRef<Path>>(path: P) -> Result<Connection> {
    open_user_db_with_progress(path, None)
}

pub fn open_user_db_with_progress<P: AsRef<Path>>(
    path: P,
    app: Option<&tauri::AppHandle>,
) -> Result<Connection> {
    let emit_progress = |msg: &str| {
        if let Some(handle) = app {
            use tauri::Emitter;
            let _ = handle.emit("bootstrap-progress", msg.to_string());
        }
    };

    emit_progress("Connecting to local database...");
    let conn = connect(path.as_ref())?;

    emit_progress("Applying schema migrations...");
    ensure_schema(&conn)?;
    if let Some(data_dir) = path.as_ref().parent() {
        migrate_legacy_sample_tables(&conn, data_dir)?;
        refresh_genetic_sex_labels(&conn, data_dir)?;
    }

    emit_progress("Migrating reference schema mappings...");
    migrate_to_reference_db(&conn, emit_progress)?;

    if let Err(e) = crate::config::sync_qdrant_sqlite_from_env(&conn) {
        eprintln!("Could not sync Qdrant defaults from environment: {}", e);
    }

    let app_data_dir = path.as_ref().parent();
    if !is_db_bootstrapped(&conn)? {
        run_heavy_bootstrap_with_progress(&conn, app_data_dir, emit_progress)
            .map_err(rusqlite::Error::InvalidParameterName)?;
        mark_db_bootstrapped(&conn)?;
    }

    Ok(conn)
}

/// Backward-compatible alias for `open_user_db`.
pub fn init_user_db<P: AsRef<Path>>(path: P) -> Result<Connection> {
    open_user_db(path)
}

fn ensure_app_metadata(conn: &Connection) -> Result<()> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS app_metadata (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )",
        [],
    )?;
    Ok(())
}

fn is_db_bootstrapped(conn: &Connection) -> Result<bool> {
    ensure_app_metadata(conn)?;
    let value: Result<String, _> = conn.query_row(
        "SELECT value FROM app_metadata WHERE key = ?",
        params![DB_BOOTSTRAP_KEY],
        |row| row.get(0),
    );
    match value {
        Ok(v) => Ok(v == "1"),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(false),
        Err(e) => Err(e),
    }
}

fn mark_db_bootstrapped(conn: &Connection) -> Result<()> {
    ensure_app_metadata(conn)?;
    conn.execute(
        "INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, '1')",
        params![DB_BOOTSTRAP_KEY],
    )?;
    Ok(())
}

fn run_heavy_bootstrap_with_progress<F: Fn(&str)>(
    conn: &Connection,
    app_data_dir: Option<&Path>,
    progress: F,
) -> Result<(), String> {
    seed_evidence_library_with_progress(conn, app_data_dir, &progress)?;

    progress("Syncing GWAS Catalog references...");
    crate::research::references::seed_gwas_reference_fallback(conn, app_data_dir)
        .map_err(|e| e.to_string())?;

    progress("Normalizing rsIDs and optimizing database...");
    crate::research::references::normalize_gwas_reference_rsids_on_startup(conn)
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn ensure_schema(conn: &Connection) -> Result<()> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS samples (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            genetic_sex TEXT DEFAULT 'Unknown',
            imported_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )",
        [],
    )?;

    // Add column if it's an older database schema (migration helper)
    let _ = conn.execute(
        "ALTER TABLE samples ADD COLUMN genetic_sex TEXT DEFAULT 'Unknown'",
        [],
    );

    // Create evidence_library table
    conn.execute(
        "CREATE TABLE IF NOT EXISTS reference.evidence_library (
            rsid TEXT NOT NULL,
            gene TEXT NOT NULL,
            evidence_text TEXT NOT NULL,
            source_citation TEXT NOT NULL,
            embedding TEXT,
            PRIMARY KEY (rsid, source_citation)
        )",
        [],
    )?;
    conn.execute(
        "CREATE INDEX IF NOT EXISTS reference.idx_evidence_rsid ON evidence_library(rsid)",
        [],
    )?;
    conn.execute(
        "CREATE INDEX IF NOT EXISTS reference.idx_evidence_gene ON evidence_library(gene)",
        [],
    )?;

    // Qdrant / research settings (secrets live in OS keyring — columns kept for legacy migration)
    // Network URLs default empty: users configure them under Advanced → Connections (or via .env).
    conn.execute(
        "CREATE TABLE IF NOT EXISTS qdrant_config (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            url TEXT NOT NULL DEFAULT '',
            api_key TEXT,
            collection TEXT NOT NULL DEFAULT '',
            embedding_model TEXT NOT NULL DEFAULT '',
            gwas_strict INTEGER NOT NULL DEFAULT 1,
            ncbi_api_key TEXT,
            auto_start INTEGER NOT NULL DEFAULT 0
        )",
        [],
    )?;
    let _ = conn.execute(
        "ALTER TABLE qdrant_config ADD COLUMN ollama_url TEXT NOT NULL DEFAULT ''",
        [],
    );
    let default_url = std::env::var("QDRANT_URL").unwrap_or_default();
    let default_collection = std::env::var("QDRANT_COLLECTION").unwrap_or_default();
    let default_model = std::env::var("OLLAMA_EMBED_MODEL").unwrap_or_default();
    let default_ollama = std::env::var("GENOMICS_OLLAMA_URL")
        .or_else(|_| std::env::var("OLLAMA_URL"))
        .unwrap_or_default();
    conn.execute(
        "INSERT OR IGNORE INTO qdrant_config (id, url, collection, embedding_model, ollama_url) VALUES (1, ?, ?, ?, ?)",
        rusqlite::params![default_url, default_collection, default_model, default_ollama],
    )?;
    // Backfill ollama_url from env when the column is still empty.
    if !default_ollama.is_empty() {
        let _ = conn.execute(
            "UPDATE qdrant_config SET ollama_url = ?1 WHERE id = 1 AND (ollama_url IS NULL OR TRIM(ollama_url) = '')",
            rusqlite::params![default_ollama],
        );
    }
    conn.execute(
        "CREATE TABLE IF NOT EXISTS api_cache_db.api_cache (
            url TEXT PRIMARY KEY,
            response_json TEXT NOT NULL,
            fetched_at INTEGER NOT NULL
        )",
        [],
    )?;

    // ClinVar catalog schema only when clinvar.db was downloaded/attached.
    let clinvar_attached: bool = conn
        .query_row(
            "SELECT 1 FROM pragma_database_list WHERE name = 'clinvar'",
            [],
            |_| Ok(true),
        )
        .unwrap_or(false);

    if clinvar_attached {
        // Drop clinvar_reference if it's the old schema (lacking gene_symbol) or has old single PK
        let has_new_schema = conn
            .query_row(
                "SELECT 1 FROM clinvar.sqlite_master WHERE type='table' AND name='clinvar_reference' AND sql LIKE '%gene_symbol%'",
                [],
                |_| Ok(true),
            )
            .unwrap_or(false);

        let has_old_pk = conn
            .query_row(
                "SELECT 1 FROM clinvar.sqlite_master WHERE type='table' AND name='clinvar_reference' AND sql LIKE '%PRIMARY KEY (rsid)%'",
                [],
                |_| Ok(true),
            )
            .unwrap_or(false);

        if !has_new_schema || has_old_pk {
            let _ = conn.execute("DROP TABLE IF EXISTS clinvar.clinvar_reference", []);
        }

        conn.execute(
            "CREATE TABLE IF NOT EXISTS clinvar.clinvar_reference (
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
            -- Backward compatibility aliases:
            gene TEXT NOT NULL DEFAULT '',
            conditions TEXT NOT NULL DEFAULT '',
            relevant_allele TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (rsid, assembly, gene_symbol, variation_id)
        )",
            [],
        )?;
        conn.execute_batch(
            "
            CREATE INDEX IF NOT EXISTS clinvar.idx_clinvar_reference_rsid ON clinvar_reference(rsid);
            CREATE INDEX IF NOT EXISTS clinvar.idx_clinvar_reference_gene ON clinvar_reference(gene_symbol);
            CREATE INDEX IF NOT EXISTS clinvar.idx_clinvar_reference_varid ON clinvar_reference(variation_id);
            CREATE INDEX IF NOT EXISTS clinvar.idx_clinvar_reference_coords
                ON clinvar_reference(assembly, chromosome, start);
            ",
        )?;
    }

    conn.execute(
        "CREATE TABLE IF NOT EXISTS reference.gwas_reference (
            rsid TEXT PRIMARY KEY,
            association_count INTEGER NOT NULL DEFAULT 1,
            top_trait TEXT NOT NULL DEFAULT '',
            primary_gene TEXT NOT NULL DEFAULT '',
            mapped_genes TEXT NOT NULL DEFAULT '',
            reported_genes TEXT NOT NULL DEFAULT '',
            best_pvalue REAL,
            associations_json TEXT NOT NULL DEFAULT '[]'
        )",
        [],
    )?;
    conn.execute(
        "CREATE INDEX IF NOT EXISTS reference.idx_gwas_reference_rsid ON gwas_reference(rsid)",
        [],
    )?;

    let _ = migrate_gwas_reference_columns(conn);

    let _ = migrate_qdrant_scope_columns(conn);
    let _ = crate::config::migrate_plaintext_secrets(conn);
    let _ = crate::research::evidence::migrate_evidence_schema(conn);
    let _ = crate::research::gnomad::migrate_gnomad_schema(conn);
    let _ = crate::offline::schema::migrate_offline_schema(conn);

    // Legacy Reference DB Data Migration Check
    let tables_to_migrate = vec![
        ("api_cache", "api_cache_db", "api_cache"),
        ("api_cache_entries", "api_cache_db", "api_cache_entries"),
        ("source_records", "api_cache_db", "source_records"),
        ("clinvar_reference", "clinvar", "clinvar_reference"),
        ("rsid_aliases", "dbsnp", "rsid_aliases"),
    ];

    let mut migrated_any = false;
    for (old_table, target_schema, target_table) in tables_to_migrate {
        // Check if old table exists in reference database
        let old_exists = conn
            .query_row(
                "SELECT 1 FROM reference.sqlite_master WHERE type='table' AND name = ?",
                [old_table],
                |_| Ok(true),
            )
            .unwrap_or(false);

        if old_exists {
            // Check if old table has rows
            let old_rows: i64 = conn
                .query_row(
                    &format!("SELECT COUNT(*) FROM reference.{}", old_table),
                    [],
                    |r| r.get(0),
                )
                .unwrap_or(0);

            if old_rows > 0 {
                // Check if target table is empty
                let target_rows: i64 = conn
                    .query_row(
                        &format!("SELECT COUNT(*) FROM {}.{}", target_schema, target_table),
                        [],
                        |r| r.get(0),
                    )
                    .unwrap_or(0);

                if target_rows == 0 {
                    println!(
                        "Migrating {} rows from reference.{} to {}.{}",
                        old_rows, old_table, target_schema, target_table
                    );
                    let copy_sql = format!(
                        "INSERT INTO {}.{} SELECT * FROM reference.{}",
                        target_schema, target_table, old_table
                    );
                    if let Err(e) = conn.execute(&copy_sql, []) {
                        eprintln!("Warning: failed to copy table {}: {}", old_table, e);
                    } else {
                        migrated_any = true;
                    }
                }
            }

            // Drop the old table to clean up
            let _ = conn.execute(&format!("DROP TABLE IF EXISTS reference.{}", old_table), []);
        }
    }

    if migrated_any {
        println!("Vacuuming legacy reference database to reclaim space...");
        let _ = conn.execute("VACUUM reference", []);
    }

    // NOTE: We do not create persistent main views here because SQLite does not support
    // views referencing attached databases persistently. Read-only views are created
    // dynamically as TEMP VIEWs on every connection setup in connect().

    Ok(())
}

fn migrate_genotype_coordinate_schema(conn: &Connection) -> Result<()> {
    let position_grch37_not_null = {
        let mut stmt = conn.prepare("PRAGMA table_info(genotypes)")?;
        let mut rows = stmt.query([])?;
        let mut not_null = false;
        while let Some(row) = rows.next()? {
            let name: String = row.get(1)?;
            if name == "position_grch37" {
                not_null = row.get::<_, i64>(3)? != 0;
                break;
            }
        }
        not_null
    };

    if !position_grch37_not_null {
        return Ok(());
    }

    // Older sample databases required every call to have a GRCh37 position.
    // Direct GRCh38 imports can retain their source coordinate even when the
    // inverse chain has no mapping, so migrate that column to nullable while
    // preserving all existing genotype rows and indexes.
    conn.execute_batch("BEGIN IMMEDIATE")?;
    let migration = (|| -> Result<()> {
        conn.execute_batch(
            "DROP INDEX IF EXISTS idx_genotypes_rsid;
             DROP INDEX IF EXISTS idx_genotypes_coords;
             ALTER TABLE genotypes RENAME TO genotypes_legacy;
             CREATE TABLE genotypes (
                 sample_id INTEGER NOT NULL,
                 rsid TEXT NOT NULL,
                 chromosome TEXT NOT NULL,
                 position_grch37 INTEGER,
                 position_grch38 INTEGER,
                 allele1 TEXT NOT NULL,
                 allele2 TEXT NOT NULL,
                 PRIMARY KEY (sample_id, rsid)
             );
             INSERT INTO genotypes
                 (sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2)
             SELECT sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2
             FROM genotypes_legacy;
             DROP TABLE genotypes_legacy;
             CREATE INDEX idx_genotypes_rsid ON genotypes(rsid);
             CREATE INDEX idx_genotypes_coords ON genotypes(chromosome, position_grch38);",
        )?;
        conn.execute_batch("COMMIT")?;
        Ok(())
    })();
    if migration.is_err() {
        let _ = conn.execute_batch("ROLLBACK");
    }
    migration
}

fn ensure_sample_schema(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS genotypes (
            sample_id INTEGER NOT NULL,
            rsid TEXT NOT NULL,
            chromosome TEXT NOT NULL,
            position_grch37 INTEGER,
            position_grch38 INTEGER,
            allele1 TEXT NOT NULL,
            allele2 TEXT NOT NULL,
            PRIMARY KEY (sample_id, rsid)
        );
        CREATE TABLE IF NOT EXISTS sequence_variants (
            sample_id INTEGER NOT NULL,
            chromosome TEXT NOT NULL,
            position INTEGER NOT NULL,
            ref_allele TEXT NOT NULL,
            alt_allele TEXT NOT NULL,
            copies INTEGER NOT NULL,
            ploidy INTEGER NOT NULL DEFAULT 2,
            rsid TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (sample_id, chromosome, position, ref_allele, alt_allele)
        ) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS structural_variants (
            sample_id INTEGER NOT NULL,
            chromosome TEXT NOT NULL,
            start_position INTEGER NOT NULL,
            end_position INTEGER NOT NULL,
            kind TEXT NOT NULL,
            copies INTEGER NOT NULL,
            ploidy INTEGER NOT NULL DEFAULT 2,
            PRIMARY KEY (sample_id, chromosome, start_position, end_position, kind)
        ) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS finding_snapshot (
            sample_id INTEGER NOT NULL,
            variation_id TEXT NOT NULL,
            gene TEXT NOT NULL DEFAULT '',
            condition TEXT NOT NULL DEFAULT '',
            classification TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (sample_id, variation_id)
        ) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS finding_snapshot_meta (
            sample_id INTEGER PRIMARY KEY,
            taken_at TEXT NOT NULL,
            clinvar_fingerprint TEXT NOT NULL,
            changes_json TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS variant_locus (
            variant_key TEXT PRIMARY KEY,
            assembly TEXT NOT NULL DEFAULT 'GRCh38',
            chrom TEXT NOT NULL,
            pos INTEGER NOT NULL,
            ref_allele TEXT,
            alt_allele TEXT,
            rsid TEXT,
            sample_id INTEGER,
            source TEXT NOT NULL DEFAULT 'genotype'
        );
        CREATE TABLE IF NOT EXISTS chat_sessions (
            id TEXT PRIMARY KEY,
            sample_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            timestamp INTEGER NOT NULL,
            selected_packs TEXT NOT NULL,
            only_active_findings INTEGER NOT NULL,
            temperature REAL NOT NULL,
            selected_model TEXT NOT NULL,
            max_tokens INTEGER,
            extended_thinking INTEGER,
            consultation_mode TEXT,
            context_mode TEXT
        );
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            images TEXT,
            safety_review TEXT,
            FOREIGN KEY(session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id);
        CREATE TABLE IF NOT EXISTS import_provenance (
            import_id TEXT PRIMARY KEY,
            source_file_name TEXT NOT NULL,
            source_file_sha256 TEXT NOT NULL,
            source_format TEXT NOT NULL,
            source_vendor TEXT NOT NULL,
            delimiter TEXT NOT NULL,
            source_build TEXT NOT NULL,
            coordinate_system TEXT NOT NULL,
            allele_orientation TEXT NOT NULL,
            total_rows INTEGER NOT NULL DEFAULT 0,
            accepted_rows INTEGER NOT NULL DEFAULT 0,
            malformed_rows INTEGER NOT NULL DEFAULT 0,
            duplicate_rows INTEGER NOT NULL DEFAULT 0,
            liftover_mapped_rows INTEGER NOT NULL DEFAULT 0,
            liftover_unmapped_rows INTEGER NOT NULL DEFAULT 0,
            imported_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS research_jobs (
            job_id TEXT PRIMARY KEY,
            sample_id INTEGER NOT NULL,
            status TEXT NOT NULL,
            total_markers INTEGER NOT NULL DEFAULT 0,
            enriched_count INTEGER NOT NULL DEFAULT 0,
            priority_complete INTEGER NOT NULL DEFAULT 0,
            current_rsid TEXT,
            current_source TEXT,
            started_at INTEGER NOT NULL,
            last_updated INTEGER NOT NULL,
            error_message TEXT,
            scope_json TEXT,
            session_started_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_research_jobs_sample ON research_jobs(sample_id, started_at DESC);
        CREATE TABLE IF NOT EXISTS discovered_findings (
            sample_id INTEGER NOT NULL,
            rsid TEXT NOT NULL,
            gene TEXT,
            user_genotype TEXT,
            allele_match_status TEXT NOT NULL,
            orientation_status TEXT NOT NULL,
            clinvar_clinical_significance TEXT,
            clinvar_condition TEXT,
            notes TEXT,
            interpretation_status TEXT NOT NULL,
            PRIMARY KEY (sample_id, rsid)
        );
        CREATE TABLE IF NOT EXISTS vector_promoted_findings (
            sample_id INTEGER NOT NULL,
            rsid TEXT NOT NULL,
            gene TEXT,
            user_genotype TEXT,
            trait_summary TEXT NOT NULL DEFAULT '',
            trait_categories TEXT NOT NULL DEFAULT '[]',
            significance_score REAL NOT NULL DEFAULT 0,
            gwas_best_pvalue REAL,
            enrichment_version TEXT NOT NULL DEFAULT '4',
            promoted_at INTEGER NOT NULL,
            PRIMARY KEY (sample_id, rsid)
        );
        CREATE INDEX IF NOT EXISTS idx_vector_promoted_sample ON vector_promoted_findings(sample_id);",
    )?;
    conn.execute_batch(GENOTYPE_INDEX_SQL)?;
    conn.execute_batch(VARIANT_LOCUS_INDEX_SQL)?;
    migrate_genotype_coordinate_schema(conn)?;
    // Import provenance was introduced after the first isolated sample DBs.
    // Keep a tolerant migration for databases created by an intermediate build.
    let _ = conn.execute(
        "ALTER TABLE import_provenance ADD COLUMN delimiter TEXT NOT NULL DEFAULT 'Unknown'",
        [],
    );
    // Context mode was added after the initial chat-session schema. Existing
    // sessions keep their history and receive the legacy active-findings
    // default when the nullable column is absent.
    let _ = conn.execute(
        "ALTER TABLE chat_sessions ADD COLUMN context_mode TEXT",
        [],
    );
    Ok(())
}

fn migrate_legacy_sample_tables(conn: &Connection, data_dir: &Path) -> Result<()> {
    if !table_exists_in_main(conn, "genotypes")
        || conn.query_row("SELECT COUNT(*) FROM genotypes", [], |row| {
            row.get::<_, i64>(0)
        })? == 0
    {
        return Ok(());
    }

    let mut samples = conn.prepare("SELECT id FROM samples")?;
    let ids = samples
        .query_map([], |row| row.get::<_, i64>(0))?
        .collect::<Result<Vec<_>, _>>()?;
    for sample_id in ids {
        let _sample = connect_sample(data_dir, sample_id)?;
        let target = crate::paths::sample_db_path(data_dir, sample_id);
        let escaped = target.to_string_lossy().replace('\'', "''");
        conn.execute(
            &format!("ATTACH DATABASE '{escaped}' AS sample_migration"),
            [],
        )?;
        let migration = (|| -> Result<()> {
            conn.execute_batch("BEGIN IMMEDIATE")?;
            for table in [
                "genotypes",
                "research_jobs",
                "discovered_findings",
                "vector_promoted_findings",
            ] {
                if table_exists_in_main(conn, table) {
                    conn.execute(
                        &format!("INSERT OR REPLACE INTO sample_migration.{table} SELECT * FROM main.{table} WHERE sample_id = ?"),
                        params![sample_id],
                    )?;
                }
            }
            if table_exists_in_main(conn, "chat_sessions") {
                // The registry may have been created by a build from before
                // context_mode existed. Use explicit columns so that legacy
                // chat history still migrates and the new field safely falls
                // back to the active-findings default in the renderer.
                let main_has_context_mode = conn
                    .query_row(
                        "SELECT 1 FROM main.sqlite_master
                         WHERE type = 'table' AND name = 'chat_sessions'
                           AND lower(sql) LIKE '%context_mode%'",
                        [],
                        |_| Ok(true),
                    )
                    .unwrap_or(false);
                let copy_sql = if main_has_context_mode {
                    "INSERT OR REPLACE INTO sample_migration.chat_sessions
                     (id, sample_id, title, timestamp, selected_packs,
                      only_active_findings, temperature, selected_model, max_tokens,
                      extended_thinking, consultation_mode, context_mode)
                     SELECT id, sample_id, title, timestamp, selected_packs,
                            only_active_findings, temperature, selected_model, max_tokens,
                            extended_thinking, consultation_mode, context_mode
                     FROM main.chat_sessions WHERE sample_id = ?"
                } else {
                    "INSERT OR REPLACE INTO sample_migration.chat_sessions
                     (id, sample_id, title, timestamp, selected_packs,
                      only_active_findings, temperature, selected_model, max_tokens,
                      extended_thinking, consultation_mode)
                     SELECT id, sample_id, title, timestamp, selected_packs,
                            only_active_findings, temperature, selected_model, max_tokens,
                            extended_thinking, consultation_mode
                     FROM main.chat_sessions WHERE sample_id = ?"
                };
                conn.execute(copy_sql, params![sample_id])?;
                if table_exists_in_main(conn, "chat_messages") {
                    conn.execute(
                        "INSERT OR REPLACE INTO sample_migration.chat_messages
                         SELECT * FROM main.chat_messages
                         WHERE session_id IN (SELECT id FROM main.chat_sessions WHERE sample_id = ?)",
                        params![sample_id],
                    )?;
                }
            }
            conn.execute_batch("COMMIT")
        })();
        if migration.is_err() {
            let _ = conn.execute_batch("ROLLBACK");
        }
        conn.execute("DETACH DATABASE sample_migration", [])?;
        migration?;
    }

    for table in [
        "chat_messages",
        "chat_sessions",
        "vector_promoted_findings",
        "discovered_findings",
        "research_jobs",
        "genotypes",
    ] {
        if table_exists_in_main(conn, table) {
            conn.execute(&format!("DROP TABLE main.{table}"), [])?;
        }
    }
    Ok(())
}

const MIN_SEX_CHROMOSOME_CALLS: usize = 20;
/// A Y panel at least this large can show whether the Y calls are isolated.
const MIN_Y_PANEL_FOR_STRAY_CALLS: usize = 200;
/// Called Y probes at or below one in this many are treated as stray (5%).
const STRAY_Y_CALL_DENOMINATOR: usize = 20;

fn allele_is_called(allele: &str) -> bool {
    let value = allele.trim();
    !value.is_empty()
        && !matches!(value, "-" | "--" | "0" | "00" | "?" | "NN")
        && !value.contains('?')
}

fn record_is_called(record: &SnpRecord) -> bool {
    allele_is_called(&record.allele1) && allele_is_called(&record.allele2)
}

fn record_is_heterozygous(record: &SnpRecord) -> bool {
    record_is_called(record) && !record.allele1.trim().eq_ignore_ascii_case(record.allele2.trim())
}

fn normalize_sex_chromosome(raw: &str) -> String {
    let clean = raw.trim().to_ascii_uppercase();
    let clean = clean.strip_prefix("CHR").unwrap_or(&clean);
    match clean {
        "23" => "X".to_string(),
        "24" => "Y".to_string(),
        _ => clean.to_string(),
    }
}

/// Infer a conservative chromosome-pattern label from X/Y call coverage.
///
/// This deliberately does not attempt to diagnose sex-chromosome mosaicism,
/// chimerism, aneuploidy, gender identity, anatomy, fertility, or hormone
/// status. A consumer array can produce a useful routing hint, but a strong
/// XX-like X pattern plus any called Y data is a conflict that needs to stay
/// inconclusive rather than being collapsed into a binary label.
fn infer_genetic_sex(records: &[SnpRecord]) -> String {
    let mut x_records = 0usize;
    let mut x_calls = 0usize;
    let mut x_heterozygous = 0usize;
    let mut y_records = 0usize;
    let mut y_calls = 0usize;

    for record in records {
        let chromosome = normalize_sex_chromosome(&record.chromosome);
        if chromosome == "X" {
            x_records += 1;
            if record_is_called(record) {
                x_calls += 1;
                if record_is_heterozygous(record) {
                    x_heterozygous += 1;
                }
            }
        } else if chromosome == "Y" {
            y_records += 1;
            if record_is_called(record) {
                y_calls += 1;
            }
        }
    }

    classify_genetic_sex(x_records, x_calls, x_heterozygous, y_records, y_calls)
}

fn classify_genetic_sex(
    x_records: usize,
    x_calls: usize,
    x_heterozygous: usize,
    y_records: usize,
    y_calls: usize,
) -> String {
    let xx_like = x_records >= MIN_SEX_CHROMOSOME_CALLS
        && x_calls >= MIN_SEX_CHROMOSOME_CALLS
        && x_heterozygous >= 2
        && x_heterozygous.saturating_mul(10) >= x_calls;

    // Consumer arrays call a handful of Y probes in females (cross-hybridization): real profiles showed
    // 4 to 73 stray Y calls among about 1,700 Y probes in clearly XX files, while a male calls most of them.
    // A few calls on a large Y panel, next to strong X heterozygosity, is an XX pattern; a meaningful share
    // of Y probes called (or too small a panel to judge) stays inconclusive.
    let stray_y_only = y_records >= MIN_Y_PANEL_FOR_STRAY_CALLS
        && y_calls.saturating_mul(STRAY_Y_CALL_DENOMINATOR) <= y_records;
    if xx_like && y_calls > 0 && stray_y_only {
        "Female-like (XX chromosome pattern; only isolated Y-probe calls, consistent with array cross-hybridization)".to_string()
    } else if xx_like && y_calls > 0 {
        "Inconclusive (mixed X/Y chromosome calls; not a mosaicism/chimerism diagnosis)".to_string()
    } else if xx_like {
        "Female-like (XX chromosome pattern; no Y calls observed)".to_string()
    } else if y_calls >= MIN_SEX_CHROMOSOME_CALLS {
        "Male-like (XY chromosome pattern; robust Y calls)".to_string()
    } else if y_records == 0 {
        "Unknown (sex-chromosome coverage not observed)".to_string()
    } else {
        "Uncertain (limited sex-chromosome calls)".to_string()
    }
}

/// Bump when `classify_genetic_sex` changes, so stored labels are recomputed once.
const GENETIC_SEX_RULE: &str = "1";
const GENETIC_SEX_RULE_KEY: &str = "genetic_sex_rule";

/// Recompute derived chromosome-call labels for samples imported before the
/// conservative inference rule was introduced. This reads only X/Y rows,
/// including the numeric 23/24 aliases used by some Ancestry exports, and
/// never treats missing Y coverage alone as evidence of XX. It scans every
/// profile's genotypes, so it runs once per rule version, not on every open.
fn refresh_genetic_sex_labels(conn: &Connection, data_dir: &Path) -> Result<()> {
    ensure_app_metadata(conn)?;
    let applied = conn
        .query_row(
            "SELECT value FROM app_metadata WHERE key = ?",
            [GENETIC_SEX_RULE_KEY],
            |row| row.get::<_, String>(0),
        )
        .optional()?;
    if applied.as_deref() == Some(GENETIC_SEX_RULE) {
        return Ok(());
    }
    let mut complete = true;

    let sample_ids = conn
        .prepare("SELECT id FROM samples")?
        .query_map([], |row| row.get::<_, i64>(0))?
        .collect::<Result<Vec<_>, _>>()?;

    for sample_id in sample_ids {
        let sample_path = crate::paths::sample_db_path(data_dir, sample_id);
        if !sample_path.is_file() {
            continue;
        }

        let sample_conn = match connect_sample(data_dir, sample_id) {
            Ok(sample_conn) => sample_conn,
            Err(error) => {
                eprintln!(
                    "Warning: could not refresh chromosome context for sample {sample_id}: {error}"
                );
                complete = false;
                continue;
            }
        };
        let mut stmt = sample_conn.prepare(
            "SELECT chromosome, allele1, allele2 FROM genotypes
             WHERE UPPER(REPLACE(UPPER(chromosome), 'CHR', '')) IN ('X', 'Y', '23', '24')",
        )?;
        let sex_chromosome_records = stmt
            .query_map([], |row| {
                Ok(SnpRecord {
                    rsid: String::new(),
                    chromosome: row.get(0)?,
                    position: 0,
                    allele1: row.get(1)?,
                    allele2: row.get(2)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        let genetic_sex = infer_genetic_sex(&sex_chromosome_records);
        conn.execute(
            "UPDATE samples SET genetic_sex = ? WHERE id = ?",
            params![genetic_sex, sample_id],
        )?;
    }
    if complete {
        conn.execute(
            "INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)",
            [GENETIC_SEX_RULE_KEY, GENETIC_SEX_RULE],
        )?;
    }
    Ok(())
}

pub fn import_raw_genome<F: Fn(u32, &str)>(
    conn: &mut Connection,
    data_dir: &Path,
    sample_name: &str,
    records: &[SnpRecord],
    liftover_engine: Option<&LiftoverEngine>,
    replace_existing_sample_id: Option<i64>,
    progress_callback: F,
) -> Result<i64, String> {
    import_raw_genome_with_provenance(
        conn,
        data_dir,
        sample_name,
        records,
        liftover_engine,
        replace_existing_sample_id,
        None,
        progress_callback,
    )
}

#[allow(clippy::too_many_arguments)]
pub fn import_raw_genome_with_provenance<F: Fn(u32, &str)>(
    conn: &mut Connection,
    data_dir: &Path,
    sample_name: &str,
    records: &[SnpRecord],
    liftover_engine: Option<&LiftoverEngine>,
    replace_existing_sample_id: Option<i64>,
    provenance: Option<ImportProvenance>,
    progress_callback: F,
) -> Result<i64, String> {
    import_genome_with_sequence_variants(
        conn,
        data_dir,
        sample_name,
        records,
        &[],
        &[],
        liftover_engine,
        replace_existing_sample_id,
        provenance,
        progress_callback,
    )
}

/// Imports a profile from array genotypes and, for a sequencing VCF, its carried SNVs and indels. The sequencing
/// variants live in `sequence_variants` in the source assembly (no liftover is needed to match them against the
/// ClinVar assembly of the same build). Array imports pass an empty slice and behave exactly as before.
#[allow(clippy::too_many_arguments)]
pub fn import_genome_with_sequence_variants<F: Fn(u32, &str)>(
    conn: &mut Connection,
    data_dir: &Path,
    sample_name: &str,
    records: &[SnpRecord],
    sequence_variants: &[crate::vcf::SequenceVariant],
    structural_variants: &[crate::vcf::StructuralVariant],
    liftover_engine: Option<&LiftoverEngine>,
    replace_existing_sample_id: Option<i64>,
    provenance: Option<ImportProvenance>,
    progress_callback: F,
) -> Result<i64, String> {
    let sample_name = sample_name.trim();
    if sample_name.is_empty() {
        return Err("Profile name cannot be empty.".to_string());
    }
    if records.is_empty() && sequence_variants.is_empty() && structural_variants.is_empty() {
        return Err("The selected DNA file did not contain any genotype records.".to_string());
    }

    let mut provenance = provenance.unwrap_or_else(|| {
        ImportProvenance::new(
            format!("legacy-import-{}", records.len()),
            "unknown source".to_string(),
            String::new(),
            ParseDiagnostics {
                format: "Unknown".to_string(),
                vendor: "Unknown".to_string(),
                delimiter: "Unknown".to_string(),
                source_build: "Unknown".to_string(),
                coordinate_system: "1-based inclusive input; GRCh37 database coordinates".to_string(),
                allele_orientation: "Unknown".to_string(),
                total_rows: records.len(),
                accepted_rows: records.len(),
                malformed_rows: 0,
                duplicate_rows: 0,
                warnings: Vec::new(),
            },
        )
    });
    if provenance.import_id.trim().is_empty() {
        return Err("Import provenance is missing an import ID.".to_string());
    }
    // Finish or undo anything a killed app left half done before looking at the profile folders.
    if let Err(error) = recover_interrupted_profile_changes(conn, data_dir) {
        crate::app_log::log("PROFILE_RECOVERY", &error);
    }
    // Resolve the duplicate before opening a write transaction. A same-name
    // import must explicitly identify the profile it is replacing; otherwise
    // it cannot silently merge two genomes.
    let existing_sample_id: Option<i64> = conn
        .query_row(
            "SELECT id FROM samples WHERE lower(name) = lower(?)",
            params![sample_name],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to check for an existing profile: {e}"))?;

    let (sample_id, replacing) = match (existing_sample_id, replace_existing_sample_id) {
        (Some(existing), Some(requested)) if existing == requested => (existing, true),
        (Some(_), None) => {
            return Err(format!(
                "A profile named {sample_name:?} already exists. Choose a different name or confirm replacement."
            ));
        }
        (Some(existing), Some(requested)) => {
            return Err(format!(
                "Replacement target {requested} does not match the existing profile ID {existing}."
            ));
        }
        (None, Some(requested)) => {
            return Err(format!(
                "Replacement target {requested} no longer exists; choose a new profile name."
            ));
        }
        (None, None) => (0, false),
    };

    let genetic_sex = infer_genetic_sex(records);
    let registry_tx = conn
        .transaction()
        .map_err(|e| format!("Failed to start profile transaction: {e}"))?;
    let sample_id = if replacing {
        registry_tx
            .execute(
                "UPDATE samples SET name = ?, genetic_sex = ?, imported_at = CURRENT_TIMESTAMP WHERE id = ?",
                params![sample_name, genetic_sex, sample_id],
            )
            .map_err(|e| format!("Failed to prepare profile replacement: {e}"))?;
        sample_id
    } else {
        registry_tx
            .execute(
                "INSERT INTO samples (name, genetic_sex) VALUES (?, ?)",
                params![sample_name, genetic_sex],
            )
            .map_err(|e| format!("Failed to create profile: {e}"))?;
        registry_tx.last_insert_rowid()
    };

    let sample_dir = crate::paths::sample_dir(data_dir, sample_id);
    let replacement_backup_dir = if replacing && sample_dir.exists() {
        clear_cached_conn();
        let backup_dir = Leftover::ReplacementBackup.path(data_dir, sample_id);
        if backup_dir.exists() {
            return Err(
                "The previous copy of this profile could not be restored automatically, so nothing was changed. Close any other Genomics Caddy window, restart the app and try again."
                    .to_string(),
            );
        }
        std::fs::rename(&sample_dir, &backup_dir).map_err(|e| {
            format!("Failed to stage the existing profile for replacement: {e}")
        })?;
        Some(backup_dir)
    } else {
        None
    };

    let sample_result = (|| -> Result<(), String> {
        let mut sample_conn = connect_sample(data_dir, sample_id)
            .map_err(|e| format!("Failed to initialize sample database: {e}"))?;
        sample_conn
            .execute_batch(BULK_WRITE_CACHE_PRAGMA)
            .map_err(|e| format!("Failed to tune sample database: {e}"))?;
        let tx = sample_conn
            .transaction()
            .map_err(|e| format!("Failed to start genotype transaction: {e}"))?;

        // Derived findings, research jobs, chat sessions, and placement
        // indexes describe the old genome and must not survive a replace. A new
        // profile clears them too: a killed import may have left rows under its ID.
        tx.execute(
            "DELETE FROM chat_messages WHERE session_id IN (SELECT id FROM chat_sessions WHERE sample_id = ?)",
            params![sample_id],
        )
        .map_err(|e| format!("Failed to clear old chat messages: {e}"))?;
        for table in [
            "chat_sessions",
            "research_jobs",
            "discovered_findings",
            "vector_promoted_findings",
            "variant_locus",
            "genotypes",
            "sequence_variants",
            "structural_variants",
            "finding_snapshot",
            "finding_snapshot_meta",
        ] {
            tx.execute(&format!("DELETE FROM {table} WHERE sample_id = ?"), params![sample_id])
                .map_err(|e| format!("Failed to clear old {table}: {e}"))?;
        }

        // Inside the transaction, so a failed import leaves the indexes as they were.
        tx.execute_batch("DROP INDEX IF EXISTS idx_genotypes_rsid; DROP INDEX IF EXISTS idx_genotypes_coords;")
            .map_err(|e| format!("Failed to prepare genotype indexes: {e}"))?;

        let total = records.len();
        let source_build = provenance.diagnostics.source_build.to_ascii_uppercase();
        let from_grch38 = source_build.contains("GRCH38");
        let from_grch37 = source_build.contains("GRCH37");
        let mut stmt = tx
            .prepare(
                "INSERT INTO genotypes
                (sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2)
                VALUES (?, ?, ?, ?, ?, ?, ?)",
            )
            .map_err(|e| format!("Failed to prepare statement: {e}"))?;

        for (i, record) in records.iter().enumerate() {
            if i % 50_000 == 0 && i > 0 {
                let percent = 50 + ((i as f32 / total as f32) * 45.0) as u32;
                progress_callback(
                    percent,
                    &format!("Liftover & Ingesting SNPs: {}/{}...", i, total),
                );
            }

            let (pos_grch37, pos_grch38, mapped) = if from_grch38 {
                let inverse = liftover_engine
                    .and_then(|engine| engine.liftover_inverse_1_based(&record.chromosome, record.position));
                (inverse, Some(record.position), inverse.is_some())
            } else if from_grch37 {
                let forward = liftover_engine
                    .and_then(|engine| engine.liftover_1_based(&record.chromosome, record.position));
                (Some(record.position), forward, forward.is_some())
            } else {
                (Some(record.position), None, false)
            };
            if mapped {
                provenance.liftover_mapped_rows += 1;
            } else {
                provenance.liftover_unmapped_rows += 1;
            }

            stmt.execute(params![
                sample_id,
                record.rsid.to_lowercase(),
                record.chromosome,
                pos_grch37.map(|p| p as i64),
                pos_grch38.map(|p| p as i64),
                record.allele1,
                record.allele2,
            ])
            .map_err(|e| format!("Failed to insert record {}: {e}", record.rsid))?;
        }
        drop(stmt);
        tx.execute_batch(GENOTYPE_INDEX_SQL)
            .map_err(|e| format!("Failed to index the genotypes: {e}"))?;
        if !sequence_variants.is_empty() {
            progress_callback(90, "Saving sequencing variants...");
            let mut variant_stmt = tx
                .prepare(
                    "INSERT OR IGNORE INTO sequence_variants
                     (sample_id, chromosome, position, ref_allele, alt_allele, copies, ploidy, rsid)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                )
                .map_err(|e| format!("Failed to prepare sequencing variant statement: {e}"))?;
            for variant in sequence_variants {
                variant_stmt
                    .execute(params![
                        sample_id,
                        variant.chromosome,
                        variant.position as i64,
                        variant.reference,
                        variant.alternate,
                        i64::from(variant.copies),
                        i64::from(variant.ploidy),
                        variant.rsid,
                    ])
                    .map_err(|e| format!("Failed to save a sequencing variant: {e}"))?;
            }
        }
        if !structural_variants.is_empty() {
            progress_callback(92, "Saving structural variants...");
            let mut structural_stmt = tx
                .prepare(
                    "INSERT OR IGNORE INTO structural_variants
                     (sample_id, chromosome, start_position, end_position, kind, copies, ploidy)
                     VALUES (?, ?, ?, ?, ?, ?, ?)",
                )
                .map_err(|e| format!("Failed to prepare structural variant statement: {e}"))?;
            for variant in structural_variants {
                structural_stmt
                    .execute(params![
                        sample_id,
                        variant.chromosome,
                        variant.start as i64,
                        variant.end as i64,
                        variant.kind.as_str(),
                        i64::from(variant.copies),
                        i64::from(variant.ploidy),
                    ])
                    .map_err(|e| format!("Failed to save a structural variant: {e}"))?;
            }
        }
        tx.execute("DELETE FROM import_provenance", [])
            .map_err(|e| format!("Failed to replace import provenance: {e}"))?;
        tx.execute(
            "INSERT INTO import_provenance
             (import_id, source_file_name, source_file_sha256, source_format,
              source_vendor, delimiter, source_build, coordinate_system, allele_orientation,
              total_rows, accepted_rows, malformed_rows, duplicate_rows,
              liftover_mapped_rows, liftover_unmapped_rows)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            params![
                provenance.import_id,
                provenance.source_file_name,
                provenance.source_file_sha256,
                provenance.diagnostics.format,
                provenance.diagnostics.vendor,
                provenance.diagnostics.delimiter,
                provenance.diagnostics.source_build,
                provenance.diagnostics.coordinate_system,
                provenance.diagnostics.allele_orientation,
                provenance.diagnostics.total_rows as i64,
                provenance.diagnostics.accepted_rows as i64,
                provenance.diagnostics.malformed_rows as i64,
                provenance.diagnostics.duplicate_rows as i64,
                provenance.liftover_mapped_rows as i64,
                provenance.liftover_unmapped_rows as i64,
            ],
        )
        .map_err(|e| format!("Failed to save import provenance: {e}"))?;
        progress_callback(95, "Committing genotype transaction...");
        tx.commit()
            .map_err(|e| format!("Failed to commit genotype transaction: {e}"))?;
        Ok(())
    })();

    if let Err(error) = sample_result {
        // Clean up before releasing the registry lock, so start-up repair elsewhere cannot interleave.
        let cleanup_result = if let Some(backup_dir) = replacement_backup_dir.as_ref() {
            restore_sample_dir(data_dir, sample_id, backup_dir)
        } else {
            std::fs::remove_dir_all(&sample_dir).map_err(|e| {
                format!("Failed to remove the incomplete replacement database: {e}")
            })
        };
        let _ = registry_tx.rollback();
        if let Err(cleanup_error) = cleanup_result {
            return Err(format!("{error}; rollback cleanup also failed: {cleanup_error}"));
        }
        return Err(error);
    }

    if let Err(error) = registry_tx.commit() {
        let cleanup_result = if let Some(backup_dir) = replacement_backup_dir.as_ref() {
            restore_sample_dir(data_dir, sample_id, backup_dir)
        } else {
            std::fs::remove_dir_all(&sample_dir).map_err(|e| {
                format!("Failed to remove the unregistered sample database: {e}")
            })
        };
        if let Err(cleanup_error) = cleanup_result {
            return Err(format!("Failed to commit profile transaction: {error}; rollback cleanup also failed: {cleanup_error}"));
        }
        return Err(format!("Failed to commit profile transaction: {error}"));
    }

    // The new copy is committed: failing to remove the old one must not report the import as failed.
    if let Some(backup_dir) = replacement_backup_dir
        && let Err(error) = std::fs::remove_dir_all(backup_dir)
    {
        crate::app_log::log(
            "PROFILE_RECOVERY",
            &format!("Profile replaced; the old copy is removed at the next start: {error}"),
        );
    }

    // The outer import command still builds the variant-placement index after
    // this transaction commits. Reserve 100% for that final command-level
    // completion so the progress stream never jumps to complete and then
    // regresses while post-import indexing is still running.
    progress_callback(95, "Genotype records committed; preparing variant index...");
    Ok(sample_id)
}

// ---------------------------------------------------------------------------
// Interrupted profile changes
//
// Replacing or deleting a profile first renames its folder inside the data folder, so a
// killed app can leave that folder behind. It holds genotypes: it is either put back or
// removed, and it is never removed while it is the only committed copy of a profile.
// ---------------------------------------------------------------------------

/// Declaration order is repair order.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Leftover {
    /// The profile as it was before a replacement started.
    ReplacementBackup,
    /// A profile folder staged for deletion.
    DeletePending,
    /// A half-written replacement set aside while the backup is put back.
    DiscardedReplacement,
}

impl Leftover {
    const ALL: [Self; 3] = [
        Self::ReplacementBackup,
        Self::DeletePending,
        Self::DiscardedReplacement,
    ];

    fn suffix(self) -> &'static str {
        match self {
            Self::ReplacementBackup => "replacement-backup",
            Self::DeletePending => "delete-pending",
            Self::DiscardedReplacement => "replacement-discarded",
        }
    }

    fn path(self, data_dir: &Path, sample_id: i64) -> PathBuf {
        data_dir.join(format!(
            ".genomics-caddy-sample-{sample_id}-{}",
            self.suffix()
        ))
    }
}

fn find_leftovers(data_dir: &Path) -> Vec<(Leftover, i64)> {
    let Ok(entries) = std::fs::read_dir(data_dir) else {
        return Vec::new();
    };
    let mut found: Vec<(Leftover, i64)> = entries
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name();
            let rest = name.to_str()?.strip_prefix(".genomics-caddy-sample-")?;
            let (id, suffix) = rest.split_once('-')?;
            let kind = Leftover::ALL.into_iter().find(|kind| kind.suffix() == suffix)?;
            Some((kind, id.parse::<i64>().ok()?))
        })
        .collect();
    found.sort_unstable();
    found
}

/// True when the profile database in `sample_dir` has a row in any of `tables`. A database that
/// cannot be read is an error, so it is never mistaken for an empty one.
fn sample_dir_has_rows(sample_dir: &Path, tables: &[&str]) -> Result<bool> {
    let path = sample_dir.join("genome.db");
    if !path.is_file() {
        return Ok(false);
    }
    // Read-write so SQLite can replay or discard the write-ahead log of a killed process.
    let conn = Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)?;
    conn.busy_timeout(SQLITE_BUSY_TIMEOUT)?;
    for table in tables {
        let present: bool = conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?)",
            params![*table],
            |row| row.get(0),
        )?;
        // `table` is always a constant from this module, never user input.
        if present
            && conn.query_row(&format!("SELECT EXISTS(SELECT 1 FROM {table})"), [], |row| {
                row.get::<_, bool>(0)
            })?
        {
            return Ok(true);
        }
    }
    Ok(false)
}

/// Moves `saved` back into the profile folder. What is there now is set aside first and removed
/// only after the move succeeded, so no step leaves the profile without a complete copy.
fn restore_sample_dir(data_dir: &Path, sample_id: i64, saved: &Path) -> Result<(), String> {
    let sample_dir = crate::paths::sample_dir(data_dir, sample_id);
    let discarded = Leftover::DiscardedReplacement.path(data_dir, sample_id);
    if sample_dir.exists() {
        if discarded.exists() {
            std::fs::remove_dir_all(&discarded)
                .map_err(|e| format!("Failed to remove an earlier incomplete database: {e}"))?;
        }
        std::fs::rename(&sample_dir, &discarded)
            .map_err(|e| format!("Failed to set aside the incomplete database: {e}"))?;
    }
    if let Err(error) = std::fs::rename(saved, &sample_dir) {
        let _ = std::fs::rename(&discarded, &sample_dir);
        return Err(format!("Failed to restore the previous profile database: {error}"));
    }
    if discarded.exists()
        && let Err(error) = std::fs::remove_dir_all(&discarded)
    {
        crate::app_log::log(
            "PROFILE_RECOVERY",
            &format!("Could not remove an incomplete database yet: {error}"),
        );
    }
    Ok(())
}

fn recover_leftover(
    registry: &Connection,
    data_dir: &Path,
    kind: Leftover,
    sample_id: i64,
) -> Result<(), String> {
    let leftover = kind.path(data_dir, sample_id);
    if !leftover.exists() {
        return Ok(());
    }
    let registered: bool = registry
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM samples WHERE id = ?)",
            params![sample_id],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to read the profile registry: {e}"))?;
    // An unregistered ID means the profile was deleted, so what is left of it goes too.
    if registered {
        let sample_dir = crate::paths::sample_dir(data_dir, sample_id);
        let keep_current = match kind {
            // A replacement writes its provenance in the same transaction as its genotypes.
            Leftover::ReplacementBackup => sample_dir_has_rows(&sample_dir, &["import_provenance"]),
            // An interrupted delete: opening the profile may have recreated an empty database.
            Leftover::DeletePending => {
                sample_dir_has_rows(&sample_dir, &["import_provenance", "genotypes"])
            }
            Leftover::DiscardedReplacement => Ok(sample_dir.exists()),
        }
        .map_err(|e| format!("Could not read the current profile database: {e}"))?;
        if !keep_current {
            if kind == Leftover::DiscardedReplacement {
                return Ok(());
            }
            if leftover.join("genome.db").is_file() || !sample_dir.exists() {
                return restore_sample_dir(data_dir, sample_id, &leftover);
            }
        }
    }
    std::fs::remove_dir_all(&leftover).map_err(|e| format!("Failed to remove old profile data: {e}"))
}

/// Puts back or removes every folder an interrupted replacement or deletion left behind.
pub fn recover_interrupted_profile_changes(
    conn: &mut Connection,
    data_dir: &Path,
) -> Result<(), String> {
    let found = find_leftovers(data_dir);
    if found.is_empty() {
        return Ok(());
    }
    // Replacing and deleting hold the registry write lock while their folders are moved, so a
    // change still running in another window or process is never "repaired" underneath it.
    let lock = conn
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|e| format!("Failed to lock the profile registry: {e}"))?;
    clear_cached_conn();
    let failures: Vec<String> = found
        .into_iter()
        .filter_map(|(kind, sample_id)| {
            recover_leftover(&lock, data_dir, kind, sample_id)
                .err()
                .map(|e| format!("profile {sample_id}: {e}"))
        })
        .collect();
    drop(lock);
    // A restored profile may not match the stored chromosome label; recompute on next open.
    let _ = conn.execute(
        "DELETE FROM app_metadata WHERE key = ?",
        [GENETIC_SEX_RULE_KEY],
    );
    if failures.is_empty() {
        Ok(())
    } else {
        Err(failures.join("; "))
    }
}

/// Start-up repair. Opens nothing when no folder was left behind.
pub fn recover_profile_changes_at_startup(data_dir: &Path) -> Result<(), String> {
    let registry = crate::paths::db_path(data_dir);
    if find_leftovers(data_dir).is_empty() || !registry.is_file() {
        return Ok(());
    }
    let mut conn =
        Connection::open_with_flags(&registry, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)
            .map_err(|e| format!("Failed to open the profile registry: {e}"))?;
    conn.busy_timeout(SQLITE_BUSY_TIMEOUT)
        .map_err(|e| format!("Failed to open the profile registry: {e}"))?;
    recover_interrupted_profile_changes(&mut conn, data_dir)
}

/// Removes every folder an interrupted change left behind. Only for "erase all data".
pub fn remove_all_profile_leftovers(data_dir: &Path) -> Result<(), String> {
    for (kind, sample_id) in find_leftovers(data_dir) {
        std::fs::remove_dir_all(kind.path(data_dir, sample_id))
            .map_err(|e| format!("Failed to remove old profile data: {e}"))?;
    }
    Ok(())
}

/// Retrieves list of all imported samples from the registry database.
pub fn get_samples(conn: &Connection) -> Result<Vec<SampleInfo>> {
    let mut stmt = conn.prepare("SELECT id, name, genetic_sex, datetime(imported_at, 'localtime') FROM samples ORDER BY id DESC")?;
    let rows = stmt.query_map([], |row| {
        Ok((
            row.get::<_, i64>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, String>(2)?,
            row.get::<_, String>(3)?,
        ))
    })?;

    let mut list = Vec::new();
    for row_res in rows {
        let (id, name, genetic_sex, imported_at) = row_res?;
        list.push(SampleInfo {
            id,
            name,
            genetic_sex,
            imported_at,
        });
    }
    Ok(list)
}

/// Queries specific variants by rsID (batched IN queries).
pub fn query_by_rsids(
    conn: &Connection,
    sample_id: i64,
    rsids: &[String],
) -> Result<Vec<DbSnpRecord>> {
    if rsids.is_empty() {
        return Ok(Vec::new());
    }

    const CHUNK: usize = 100;
    let mut results = Vec::new();

    for chunk in rsids.chunks(CHUNK) {
        let placeholders: Vec<&str> = chunk.iter().map(|_| "?").collect();
        let sql = format!(
            "SELECT sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2
             FROM genotypes WHERE sample_id = ? AND rsid IN ({})",
            placeholders.join(", ")
        );
        let mut stmt = conn.prepare(&sql)?;
        let mut param_refs: Vec<&dyn rusqlite::ToSql> = Vec::with_capacity(1 + chunk.len());
        param_refs.push(&sample_id);
        for rsid in chunk {
            param_refs.push(rsid);
        }
        let rows = stmt.query_map(param_refs.as_slice(), |row| {
            Ok(DbSnpRecord {
                sample_id: row.get(0)?,
                rsid: row.get(1)?,
                chromosome: row.get(2)?,
                position_grch37: row.get::<_, Option<i64>>(3)?.map(|p| p as u64),
                position_grch38: row.get::<_, Option<i64>>(4)?.map(|p| p as u64),
                allele1: row.get(5)?,
                allele2: row.get(6)?,
            })
        })?;
        for row in rows {
            results.push(row?);
        }
    }
    Ok(results)
}

const MAX_REGION_WIDTH: u64 = 10_000_000;
const MAX_REGION_RESULTS: usize = 10_000;

/// Queries variants in a chromosome region (GRCh38 coordinates).
pub fn query_region(
    conn: &Connection,
    sample_id: i64,
    chromosome: &str,
    start: u64,
    end: u64,
) -> Result<Vec<DbSnpRecord>> {
    if end < start {
        return Err(rusqlite::Error::InvalidParameterName(
            "end must be >= start".into(),
        ));
    }
    if end - start > MAX_REGION_WIDTH {
        return Err(rusqlite::Error::InvalidParameterName(format!(
            "Region width exceeds maximum of {} base pairs",
            MAX_REGION_WIDTH
        )));
    }

    let mut stmt = conn.prepare(
        "SELECT sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2 
         FROM genotypes 
         WHERE sample_id = ? AND chromosome = ? AND position_grch38 >= ? AND position_grch38 <= ?
         ORDER BY position_grch38 ASC
         LIMIT ?",
    )?;

    let rows = stmt.query_map(
        params![
            sample_id,
            chromosome,
            start as i64,
            end as i64,
            MAX_REGION_RESULTS as i64
        ],
        |row| {
            Ok(DbSnpRecord {
                sample_id: row.get(0)?,
                rsid: row.get(1)?,
                chromosome: row.get(2)?,
                position_grch37: row.get::<_, Option<i64>>(3)?.map(|p| p as u64),
                position_grch38: row.get::<_, Option<i64>>(4)?.map(|p| p as u64),
                allele1: row.get(5)?,
                allele2: row.get(6)?,
            })
        },
    )?;

    let mut results = Vec::new();
    for row in rows {
        results.push(row?);
    }
    Ok(results)
}

/// Queries variant counts grouped by chromosome for a given sample.
pub fn get_chromosome_counts(
    conn: &Connection,
    sample_id: i64,
) -> Result<std::collections::HashMap<String, i64>> {
    let mut stmt = conn.prepare(
        "SELECT chromosome, COUNT(*) FROM genotypes WHERE sample_id = ? GROUP BY chromosome",
    )?;

    let rows = stmt.query_map(params![sample_id], |row| {
        Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
    })?;

    let mut results = std::collections::HashMap::new();
    for r in rows {
        let (chr, count) = r?;
        results.insert(chr, count);
    }
    Ok(results)
}

/// Deletes the registry row and the complete private database directory for a sample.
pub fn delete_sample(conn: &mut Connection, data_dir: &Path, sample_id: i64) -> Result<()> {
    delete_sample_with_id_reuse(conn, data_dir, sample_id, true)
}

/// Deletes a profile and optionally reuses its local integer slot after the final profile.
/// Keep reuse disabled while a remote vector store is configured: its points are
/// managed separately, and reusing the same sample_id could expose stale vectors.
pub fn delete_sample_with_id_reuse(
    conn: &mut Connection,
    data_dir: &Path,
    sample_id: i64,
    allow_id_reuse: bool,
) -> Result<()> {
    let exists: bool = conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM samples WHERE id = ?)",
        params![sample_id],
        |row| row.get(0),
    )?;
    if !exists {
        return Err(rusqlite::Error::QueryReturnedNoRows);
    }

    if let Err(error) = recover_interrupted_profile_changes(conn, data_dir) {
        crate::app_log::log("PROFILE_RECOVERY", &error);
    }
    clear_cached_conn();
    let sample_dir = crate::paths::sample_dir(data_dir, sample_id);
    // Take the write lock before moving the folder: repair in another process waits on it.
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let pending_dir = Leftover::DeletePending.path(data_dir, sample_id);
    let pending_dir = if sample_dir.exists() {
        if pending_dir.exists() {
            return Err(rusqlite::Error::InvalidPath(pending_dir));
        }
        std::fs::rename(&sample_dir, &pending_dir)
            .map_err(|_| rusqlite::Error::InvalidPath(sample_dir.clone()))?;
        Some(pending_dir)
    } else {
        None
    };

    if let Err(error) = tx.execute("DELETE FROM samples WHERE id = ?", params![sample_id]) {
        if let Some(pending_dir) = pending_dir.as_ref() {
            let _ = std::fs::rename(pending_dir, &sample_dir);
        }
        return Err(error);
    }
    if let Err(error) = tx.commit() {
        if let Some(pending_dir) = pending_dir.as_ref() {
            let _ = std::fs::rename(pending_dir, &sample_dir);
        }
        return Err(error);
    }
    // The staged folder, plus anything an earlier interrupted change left for this profile.
    for kind in Leftover::ALL {
        let path = kind.path(data_dir, sample_id);
        if path.exists() {
            std::fs::remove_dir_all(&path).map_err(|_| rusqlite::Error::InvalidPath(path))?;
        }
    }

    // Profile IDs are local storage slots, not permanent public identifiers.
    // Reuse the first slot only for local-only data. A configured external
    // vector store may still hold points keyed by sample_id, so keep the
    // sequence monotonic in that case to avoid linking stale points to a new profile.
    // Keep IDs stable while any profile remains because sibling directories and
    // derived rows are still keyed by those IDs.
    let has_profiles: bool = conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM samples)",
        [],
        |row| row.get(0),
    )?;
    if !has_profiles && allow_id_reuse {
        let sequence_table_exists: bool = conn.query_row(
            "SELECT EXISTS(
                SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'
            )",
            [],
            |row| row.get(0),
        )?;
        if sequence_table_exists {
            conn.execute("DELETE FROM sqlite_sequence WHERE name = 'samples'", [])?;
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Predefined Evidence Seeding (RAG)
// ---------------------------------------------------------------------------

#[derive(Debug, serde::Deserialize)]
struct ManifestPack {
    id: String,
}

#[derive(Debug, serde::Deserialize)]
struct Manifest {
    packs: Vec<ManifestPack>,
}

#[derive(Debug, serde::Deserialize)]
struct PackSource {
    name: String,
    url: Option<String>,
    notes: Option<String>,
}

#[derive(Debug, serde::Deserialize)]
struct PackMarker {
    rsid: String,
    gene: String,
    interpretation: String,
    impact: String,
    sources: Option<Vec<PackSource>>,
}

#[derive(Debug, serde::Deserialize)]
struct Pack {
    name: String,
    markers: Vec<PackMarker>,
}

/// Marker pack files compiled into the app. They seed the data directory and are the baseline
/// that `pack_bundle` compares installed packs against.
pub const EMBEDDED_PACK_FILES: &[(&str, &str)] = &[
    (
        "manifest.json",
        include_str!("../../src/lib/marker-packs/manifest.json"),
    ),
    (
        "core.json",
        include_str!("../../src/lib/marker-packs/core.json"),
    ),
    (
        "pgx.json",
        include_str!("../../src/lib/marker-packs/pgx.json"),
    ),
    (
        "metabolic.json",
        include_str!("../../src/lib/marker-packs/metabolic.json"),
    ),
    (
        "nutrients.json",
        include_str!("../../src/lib/marker-packs/nutrients.json"),
    ),
    (
        "neuropsych.json",
        include_str!("../../src/lib/marker-packs/neuropsych.json"),
    ),
    (
        "sleep.json",
        include_str!("../../src/lib/marker-packs/sleep.json"),
    ),
    (
        "connective_tissue.json",
        include_str!("../../src/lib/marker-packs/connective_tissue.json"),
    ),
    (
        "thyroid_autoimmune.json",
        include_str!("../../src/lib/marker-packs/thyroid_autoimmune.json"),
    ),
    (
        "cardiovascular.json",
        include_str!("../../src/lib/marker-packs/cardiovascular.json"),
    ),
    (
        "cancer_confirmation_only.json",
        include_str!("../../src/lib/marker-packs/cancer_confirmation_only.json"),
    ),
    (
        "allergy_atopy_mast_cell.json",
        include_str!("../../src/lib/marker-packs/allergy_atopy_mast_cell.json"),
    ),
    (
        "digestive_gut_microbiome.json",
        include_str!("../../src/lib/marker-packs/digestive_gut_microbiome.json"),
    ),
    (
        "muscle_performance_recovery.json",
        include_str!("../../src/lib/marker-packs/muscle_performance_recovery.json"),
    ),
    (
        "hormones_reproductive.json",
        include_str!("../../src/lib/marker-packs/hormones_reproductive.json"),
    ),
    (
        "skin_hair_dermatology.json",
        include_str!("../../src/lib/marker-packs/skin_hair_dermatology.json"),
    ),
    (
        "bone_growth_mineral_density.json",
        include_str!("../../src/lib/marker-packs/bone_growth_mineral_density.json"),
    ),
    (
        "kidney_fluid_electrolytes.json",
        include_str!("../../src/lib/marker-packs/kidney_fluid_electrolytes.json"),
    ),
    (
        "respiratory_airway.json",
        include_str!("../../src/lib/marker-packs/respiratory_airway.json"),
    ),
    (
        "immune_autoimmune_general.json",
        include_str!("../../src/lib/marker-packs/immune_autoimmune_general.json"),
    ),
    (
        "pain_migraine_sensory.json",
        include_str!("../../src/lib/marker-packs/pain_migraine_sensory.json"),
    ),
    (
        "dental_oral_health.json",
        include_str!("../../src/lib/marker-packs/dental_oral_health.json"),
    ),
    (
        "longevity_aging_resilience.json",
        include_str!("../../src/lib/marker-packs/longevity_aging_resilience.json"),
    ),
    (
        "blood_groups_transfusion.json",
        include_str!("../../src/lib/marker-packs/blood_groups_transfusion.json"),
    ),
    (
        "hematology.json",
        include_str!("../../src/lib/marker-packs/hematology.json"),
    ),
    (
        "research_found.json",
        include_str!("../../src/lib/marker-packs/research_found.json"),
    ),
    (
        "discovery_catalog.json",
        include_str!("../../src/lib/marker-packs/discovery_catalog.json"),
    ),
];

pub fn dump_default_marker_packs_if_missing(data_dir: &Path) {
    let packs_dir = data_dir.join("marker-packs");
    if !packs_dir.exists() {
        let _ = std::fs::create_dir_all(&packs_dir);
    }


    for (filename, content) in EMBEDDED_PACK_FILES {
        let dest = packs_dir.join(filename);
        if !dest.exists() {
            if let Err(e) = std::fs::write(&dest, content) {
                eprintln!("Failed to dump default pack file {}: {}", filename, e);
            }
        }
    }
}

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};

struct PackRegistryEntry {
    content: String,
    mtime: u64,
}

struct MarkerPackRegistry {
    packs: HashMap<String, PackRegistryEntry>,
    warnings: HashMap<String, String>,
}

static REGISTRY: OnceLock<Mutex<MarkerPackRegistry>> = OnceLock::new();

fn get_registry() -> &'static Mutex<MarkerPackRegistry> {
    REGISTRY.get_or_init(|| {
        Mutex::new(MarkerPackRegistry {
            packs: HashMap::new(),
            warnings: HashMap::new(),
        })
    })
}

pub fn get_warnings() -> HashMap<String, String> {
    let reg = get_registry().lock().unwrap();
    let mut warnings = reg.warnings.clone();
    // Packs kept at start-up because they were edited; a validation warning for the same pack wins.
    for (id, note) in crate::pack_refresh::kept_pack_warnings() {
        warnings.entry(id).or_insert(note);
    }
    warnings
}

pub fn clear_marker_packs_registry() {
    let mut reg = get_registry().lock().unwrap();
    reg.packs.clear();
    reg.warnings.clear();
}

pub(crate) fn validate_pack_json(content: &str) -> Result<(), String> {
    #[derive(serde::Deserialize)]
    struct ValidateMarker {
        rsid: String,
        gene: String,
    }
    #[derive(serde::Deserialize)]
    struct ValidatePack {
        name: String,
        markers: Vec<ValidateMarker>,
    }
    let p: ValidatePack =
        serde_json::from_str(content).map_err(|e| format!("JSON syntax error: {}", e))?;
    if p.name.is_empty() {
        return Err("Pack name cannot be empty".to_string());
    }
    for m in &p.markers {
        if m.rsid.is_empty() || m.gene.is_empty() {
            return Err("rsID and gene are required for all markers".to_string());
        }
    }
    Ok(())
}

pub fn sync_marker_packs_registry(app_data_dir: Option<&Path>) {
    let dir = match app_data_dir {
        Some(d) => d.join("marker-packs"),
        None => return,
    };
    if !dir.exists() {
        return;
    }

    let registry_mutex = get_registry();
    let mut reg = registry_mutex.lock().unwrap();

    // 1. Sync manifest.json
    let manifest_path = dir.join("manifest.json");
    if manifest_path.exists() {
        if let Ok(metadata) = manifest_path.metadata() {
            let mtime = metadata
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);

            let current_entry = reg.packs.get("manifest");
            let needs_update = current_entry.map(|e| e.mtime != mtime).unwrap_or(true);
            if needs_update {
                if let Ok(content) = std::fs::read_to_string(&manifest_path) {
                    #[derive(serde::Deserialize)]
                    #[allow(dead_code)]
                    struct ValidateManifest {
                        packs: Vec<serde_json::Value>,
                    }
                    match serde_json::from_str::<ValidateManifest>(&content) {
                        Ok(_) => {
                            reg.packs.insert(
                                "manifest".to_string(),
                                PackRegistryEntry { content, mtime },
                            );
                            reg.warnings.remove("manifest");
                        }
                        Err(e) => {
                            reg.warnings.insert(
                                "manifest".to_string(),
                                format!("Manifest validation failed: {}", e),
                            );
                        }
                    }
                }
            }
        }
    }

    // 2. Sync all pack JSONs listed in manifest
    let manifest_str = reg
        .packs
        .get("manifest")
        .map(|e| e.content.clone())
        .unwrap_or_else(|| include_str!("../../src/lib/marker-packs/manifest.json").to_string());

    #[derive(serde::Deserialize)]
    struct ManifestInfo {
        id: String,
    }
    #[derive(serde::Deserialize)]
    struct ManifestPacks {
        packs: Vec<ManifestInfo>,
    }

    if let Ok(manifest_data) = serde_json::from_str::<ManifestPacks>(&manifest_str) {
        for pack in manifest_data.packs {
            let filename = format!("{}.json", pack.id);
            let pack_path = dir.join(&filename);
            if pack_path.exists() {
                if let Ok(metadata) = pack_path.metadata() {
                    let mtime = metadata
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                        .map(|d| d.as_secs())
                        .unwrap_or(0);

                    let current_entry = reg.packs.get(&pack.id);
                    let needs_update = current_entry.map(|e| e.mtime != mtime).unwrap_or(true);
                    if needs_update {
                        if let Ok(content) = std::fs::read_to_string(&pack_path) {
                            match validate_pack_json(&content) {
                                Ok(_) => {
                                    reg.packs.insert(
                                        pack.id.clone(),
                                        PackRegistryEntry { content, mtime },
                                    );
                                    reg.warnings.remove(&pack.id);
                                }
                                Err(e) => {
                                    reg.warnings.insert(
                                        pack.id.clone(),
                                        format!("Pack '{}' validation failed: {}", pack.id, e),
                                    );
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

pub fn get_manifest_str(app_data_dir: Option<&Path>) -> String {
    sync_marker_packs_registry(app_data_dir);
    let reg = get_registry().lock().unwrap();
    if let Some(entry) = reg.packs.get("manifest") {
        return entry.content.clone();
    }
    include_str!("../../src/lib/marker-packs/manifest.json").to_string()
}

/// Return a compiled support resource that is shared by frontend and Rust
/// routing. Support resources are source-controlled policy/configuration files,
/// not user-editable marker packs, so the compiled source remains authoritative.
pub fn get_support_resource_str(resource_id: &str) -> Option<String> {
    match resource_id {
        "research_taxonomy" => {
            Some(include_str!("../../src/lib/marker-packs/research_taxonomy.json").to_string())
        }
        "inflammation_support_guidance" => Some(
            include_str!("../../src/lib/marker-packs/inflammation_support_guidance.json").to_string(),
        ),
        _ => None,
    }
}

pub fn get_pack_str(app_data_dir: Option<&Path>, pack_id: &str) -> Option<String> {
    if let Err(e) = crate::config::validate_pack_id(pack_id) {
        eprintln!("Rejected pack_id: {}", e);
        return None;
    }
    sync_marker_packs_registry(app_data_dir);
    let reg = get_registry().lock().unwrap();
    if let Some(entry) = reg.packs.get(pack_id) {
        return Some(entry.content.clone());
    }
    match pack_id {
        "core" => Some(include_str!("../../src/lib/marker-packs/core.json").to_string()),
        "pgx" => Some(include_str!("../../src/lib/marker-packs/pgx.json").to_string()),
        "metabolic" => Some(include_str!("../../src/lib/marker-packs/metabolic.json").to_string()),
        "nutrients" => Some(include_str!("../../src/lib/marker-packs/nutrients.json").to_string()),
        "neuropsych" => {
            Some(include_str!("../../src/lib/marker-packs/neuropsych.json").to_string())
        }
        "sleep" => Some(include_str!("../../src/lib/marker-packs/sleep.json").to_string()),
        "connective_tissue" => {
            Some(include_str!("../../src/lib/marker-packs/connective_tissue.json").to_string())
        }
        "thyroid_autoimmune" => {
            Some(include_str!("../../src/lib/marker-packs/thyroid_autoimmune.json").to_string())
        }
        "cardiovascular" => {
            Some(include_str!("../../src/lib/marker-packs/cardiovascular.json").to_string())
        }
        "cancer_confirmation_only" => Some(
            include_str!("../../src/lib/marker-packs/cancer_confirmation_only.json").to_string(),
        ),
        "allergy_atopy_mast_cell" => Some(
            include_str!("../../src/lib/marker-packs/allergy_atopy_mast_cell.json").to_string(),
        ),
        "digestive_gut_microbiome" => Some(
            include_str!("../../src/lib/marker-packs/digestive_gut_microbiome.json").to_string(),
        ),
        "muscle_performance_recovery" => Some(
            include_str!("../../src/lib/marker-packs/muscle_performance_recovery.json").to_string(),
        ),
        "hormones_reproductive" => {
            Some(include_str!("../../src/lib/marker-packs/hormones_reproductive.json").to_string())
        }
        "skin_hair_dermatology" => {
            Some(include_str!("../../src/lib/marker-packs/skin_hair_dermatology.json").to_string())
        }
        "bone_growth_mineral_density" => Some(
            include_str!("../../src/lib/marker-packs/bone_growth_mineral_density.json").to_string(),
        ),
        "kidney_fluid_electrolytes" => Some(
            include_str!("../../src/lib/marker-packs/kidney_fluid_electrolytes.json").to_string(),
        ),
        "respiratory_airway" => {
            Some(include_str!("../../src/lib/marker-packs/respiratory_airway.json").to_string())
        }
        "immune_autoimmune_general" => Some(
            include_str!("../../src/lib/marker-packs/immune_autoimmune_general.json").to_string(),
        ),
        "pain_migraine_sensory" => {
            Some(include_str!("../../src/lib/marker-packs/pain_migraine_sensory.json").to_string())
        }
        "dental_oral_health" => {
            Some(include_str!("../../src/lib/marker-packs/dental_oral_health.json").to_string())
        }
        "longevity_aging_resilience" => Some(
            include_str!("../../src/lib/marker-packs/longevity_aging_resilience.json").to_string(),
        ),
        "blood_groups_transfusion" => Some(
            include_str!("../../src/lib/marker-packs/blood_groups_transfusion.json").to_string(),
        ),
        "hematology" => Some(
            include_str!("../../src/lib/marker-packs/hematology.json").to_string(),
        ),
        "research_found" => {
            Some(include_str!("../../src/lib/marker-packs/research_found.json").to_string())
        }
        "discovery_catalog" => {
            Some(include_str!("../../src/lib/marker-packs/discovery_catalog.json").to_string())
        }
        _ => None,
    }
}

fn migrate_qdrant_scope_columns(conn: &Connection) -> Result<(), rusqlite::Error> {
    for sql in [
        "ALTER TABLE qdrant_config ADD COLUMN scope_curated INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE qdrant_config ADD COLUMN scope_agent INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE qdrant_config ADD COLUMN scope_gwas INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE qdrant_config ADD COLUMN scope_non_ref INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE qdrant_config ADD COLUMN scope_non_ref_limit INTEGER NOT NULL DEFAULT 5000",
        "ALTER TABLE qdrant_config ADD COLUMN scope_gwas_limit INTEGER NOT NULL DEFAULT 10000",
        "ALTER TABLE qdrant_config ADD COLUMN named_vectors_enabled INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE qdrant_config ADD COLUMN scope_sweep_fast INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE qdrant_config ADD COLUMN scope_sources_json TEXT",
        "ALTER TABLE qdrant_config ADD COLUMN vector_provider TEXT NOT NULL DEFAULT 'qdrant'",
        "ALTER TABLE qdrant_config ADD COLUMN namespace TEXT NOT NULL DEFAULT ''",
    ] {
        let _ = conn.execute(sql, []);
    }
    Ok(())
}

fn migrate_gwas_reference_columns(conn: &Connection) -> Result<(), rusqlite::Error> {
    for sql in [
        "ALTER TABLE gwas_reference ADD COLUMN primary_gene TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE gwas_reference ADD COLUMN mapped_genes TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE gwas_reference ADD COLUMN reported_genes TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE gwas_reference ADD COLUMN best_pvalue REAL",
        "ALTER TABLE gwas_reference ADD COLUMN associations_json TEXT NOT NULL DEFAULT '[]'",
    ] {
        let _ = conn.execute(sql, []);
    }
    Ok(())
}

pub fn seed_evidence_library(
    conn: &Connection,
    app_data_dir: Option<&Path>,
) -> std::result::Result<(), String> {
    seed_evidence_library_with_progress(conn, app_data_dir, |_| {})
}

pub fn seed_evidence_library_with_progress<F: Fn(&str)>(
    conn: &Connection,
    app_data_dir: Option<&Path>,
    progress: F,
) -> std::result::Result<(), String> {
    let manifest_str = get_manifest_str(app_data_dir);
    let manifest: Manifest = serde_json::from_str(&manifest_str)
        .map_err(|e| format!("Failed to parse manifest: {}", e))?;

    let tx = conn
        .unchecked_transaction()
        .map_err(|e| format!("Failed to start seed transaction: {}", e))?;

    let total_packs = manifest.packs.len();
    for (idx, pack_info) in manifest.packs.iter().enumerate() {
        progress(&format!(
            "Seeding evidence library: {} ({} of {})...",
            pack_info.id,
            idx + 1,
            total_packs
        ));
        let pack_str = get_pack_str(app_data_dir, &pack_info.id);

        if let Some(p_str) = pack_str {
            let pack: Pack = serde_json::from_str(&p_str)
                .map_err(|e| format!("Failed to parse pack {}: {}", pack_info.id, e))?;

            for m in pack.markers {
                if let Some(ref sources) = m.sources
                    && !sources.is_empty()
                {
                    for src in sources {
                        let citation =
                            format!("{} ({})", src.name, src.url.as_deref().unwrap_or("No URL"));
                        let text = format!(
                            "Gene: {} | Marker: {} | Impact: {} | Interpretation: {} | Source Notes: {}",
                            m.gene,
                            m.rsid,
                            m.impact,
                            m.interpretation,
                            src.notes.as_deref().unwrap_or("N/A")
                        );

                        // Query existing evidence text by exact key using transaction
                        let existing_text: Option<String> = tx.query_row(
                                "SELECT evidence_text FROM evidence_library WHERE rsid = ? AND source_citation = ?",
                                params![m.rsid, citation],
                                |row| row.get(0),
                            ).ok();

                        match existing_text {
                            None => {
                                // Not found, insert new
                                let _ = tx.execute(
                                        "INSERT INTO reference.evidence_library (rsid, gene, evidence_text, source_citation) VALUES (?, ?, ?, ?)",
                                        params![m.rsid, m.gene, text, citation],
                                    );
                            }
                            Some(old_text) if old_text != text => {
                                // Text updated, reset embedding to force re-vectorization
                                let _ = tx.execute(
                                        "UPDATE reference.evidence_library SET evidence_text = ?, embedding = NULL WHERE rsid = ? AND source_citation = ?",
                                        params![text, m.rsid, citation],
                                    );
                            }
                            _ => {} // Identical, skip
                        }
                    }
                    continue;
                }

                // Default fallback source when no references are provided in the pack
                let citation = format!("Genomics Caddy Pack: {}", pack.name);
                let text = format!(
                    "Gene: {} | Marker: {} | Impact: {} | Interpretation: {}",
                    m.gene, m.rsid, m.impact, m.interpretation
                );

                let existing_text: Option<String> = tx.query_row(
                    "SELECT evidence_text FROM evidence_library WHERE rsid = ? AND source_citation = ?",
                    params![m.rsid, citation],
                    |row| row.get(0),
                ).ok();

                match existing_text {
                    None => {
                        let _ = tx.execute(
                            "INSERT INTO reference.evidence_library (rsid, gene, evidence_text, source_citation) VALUES (?, ?, ?, ?)",
                            params![m.rsid, m.gene, text, citation],
                        );
                    }
                    Some(old_text) if old_text != text => {
                        let _ = tx.execute(
                            "UPDATE reference.evidence_library SET evidence_text = ?, embedding = NULL WHERE rsid = ? AND source_citation = ?",
                            params![text, m.rsid, citation],
                        );
                    }
                    _ => {}
                }
            }
        }
    }

    tx.commit()
        .map_err(|e| format!("Failed to commit seed transaction: {}", e))?;
    Ok(())
}

// ---------------------------------------------------------------------------
// SQLite Chat History Serialization & Persistence
// ---------------------------------------------------------------------------

#[derive(Debug, serde::Serialize, serde::Deserialize, Clone)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
    pub images: Option<Vec<String>>,
    #[serde(rename = "safetyReview")]
    pub safety_review: Option<String>,
}

#[derive(Debug, serde::Serialize, serde::Deserialize, Clone)]
pub struct DbChatSession {
    pub id: String,
    pub title: String,
    pub messages: Vec<ChatMessage>,
    pub timestamp: i64,
    #[serde(rename = "sampleId")]
    pub sample_id: Option<i64>,
    #[serde(rename = "selectedPacks")]
    pub selected_packs: serde_json::Value,
    #[serde(rename = "onlyActiveFindings")]
    pub only_active_findings: bool,
    pub temperature: f64,
    #[serde(rename = "selectedModel")]
    pub selected_model: String,
    #[serde(rename = "maxTokens")]
    pub max_tokens: Option<i32>,
    #[serde(rename = "extendedThinking")]
    pub extended_thinking: Option<bool>,
    #[serde(rename = "consultationMode")]
    pub consultation_mode: Option<String>,
    #[serde(rename = "contextMode")]
    pub context_mode: Option<String>,
}

fn load_chat_messages(conn: &Connection, session_id: &str) -> Result<Vec<ChatMessage>> {
    let mut msg_stmt = conn.prepare(
        "SELECT role, content, images, safety_review FROM chat_messages WHERE session_id = ? ORDER BY id ASC"
    )?;
    let msg_rows = msg_stmt.query_map(params![session_id], |row| {
        let role: String = row.get(0)?;
        let content: String = row.get(1)?;
        let images_str: Option<String> = row.get(2)?;
        let safety_review: Option<String> = row.get(3)?;

        let images = images_str.and_then(|s| serde_json::from_str(&s).ok());

        Ok(ChatMessage {
            role,
            content,
            images,
            safety_review,
        })
    })?;

    let mut messages = Vec::new();
    for mr in msg_rows {
        messages.push(mr?);
    }
    Ok(messages)
}

#[allow(clippy::type_complexity)]
fn map_chat_session_row(
    row: &rusqlite::Row<'_>,
) -> rusqlite::Result<(
    String,
    Option<i64>,
    String,
    i64,
    serde_json::Value,
    bool,
    f64,
    String,
    Option<i32>,
    Option<bool>,
    Option<String>,
    Option<String>,
)> {
    let id: String = row.get(0)?;
    let sample_id: Option<i64> = row.get(1)?;
    let title: String = row.get(2)?;
    let timestamp: i64 = row.get(3)?;
    let selected_packs_str: String = row.get(4)?;
    let only_active_findings_int: i32 = row.get(5)?;
    let temperature: f64 = row.get(6)?;
    let selected_model: String = row.get(7)?;
    let max_tokens: Option<i32> = row.get(8)?;
    let extended_thinking_int: Option<i32> = row.get(9)?;
    let consultation_mode: Option<String> = row.get(10)?;
    let context_mode: Option<String> = row.get(11)?;

    let selected_packs =
        serde_json::from_str(&selected_packs_str).unwrap_or(serde_json::Value::Null);
    let only_active_findings = only_active_findings_int != 0;
    let extended_thinking = extended_thinking_int.map(|v| v != 0);

    Ok((
        id,
        sample_id,
        title,
        timestamp,
        selected_packs,
        only_active_findings,
        temperature,
        selected_model,
        max_tokens,
        extended_thinking,
        consultation_mode,
        context_mode,
    ))
}

pub fn get_chat_session_by_id(
    conn: &Connection,
    session_id: &str,
) -> Result<Option<DbChatSession>> {
    let mut stmt = conn.prepare(
        "SELECT id, sample_id, title, timestamp, selected_packs, only_active_findings, 
                temperature, selected_model, max_tokens, extended_thinking, consultation_mode,
                context_mode
         FROM chat_sessions WHERE id = ?",
    )?;
    let mut rows = stmt.query_map(params![session_id], map_chat_session_row)?;
    let Some(row) = rows.next() else {
        return Ok(None);
    };
    let (
        id,
        sample_id,
        title,
        timestamp,
        selected_packs,
        only_active_findings,
        temperature,
        selected_model,
        max_tokens,
        extended_thinking,
        consultation_mode,
        context_mode,
    ) = row?;
    let messages = load_chat_messages(conn, &id)?;
    Ok(Some(DbChatSession {
        id,
        title,
        messages,
        timestamp,
        sample_id,
        selected_packs,
        only_active_findings,
        temperature,
        selected_model,
        max_tokens,
        extended_thinking,
        consultation_mode,
        context_mode,
    }))
}

pub fn get_chat_sessions(
    conn: &Connection,
    sample_id_filter: Option<i64>,
) -> Result<Vec<DbChatSession>> {
    let mut stmt = if sample_id_filter.is_some() {
        conn.prepare(
            "SELECT id, sample_id, title, timestamp, selected_packs, only_active_findings, 
                    temperature, selected_model, max_tokens, extended_thinking, consultation_mode,
                    context_mode
             FROM chat_sessions WHERE sample_id = ? ORDER BY timestamp DESC",
        )?
    } else {
        conn.prepare(
            "SELECT id, sample_id, title, timestamp, selected_packs, only_active_findings, 
                    temperature, selected_model, max_tokens, extended_thinking, consultation_mode,
                    context_mode
             FROM chat_sessions ORDER BY timestamp DESC",
        )?
    };

    let mapper = map_chat_session_row;

    let rows = if let Some(sample_id) = sample_id_filter {
        stmt.query_map(params![sample_id], mapper)?
    } else {
        stmt.query_map([], mapper)?
    };

    let mut sessions = Vec::new();
    for r in rows {
        let (
            id,
            sample_id,
            title,
            timestamp,
            selected_packs,
            only_active_findings,
            temperature,
            selected_model,
            max_tokens,
            extended_thinking,
            consultation_mode,
            context_mode,
        ) = r?;

        let messages = load_chat_messages(conn, &id)?;

        sessions.push(DbChatSession {
            id,
            title,
            messages,
            timestamp,
            sample_id,
            selected_packs,
            only_active_findings,
            temperature,
            selected_model,
            max_tokens,
            extended_thinking,
            consultation_mode,
            context_mode,
        });
    }

    Ok(sessions)
}

pub fn save_chat_session(conn: &mut Connection, session: &DbChatSession) -> Result<()> {
    let tx = conn.transaction()?;

    let selected_packs_str =
        serde_json::to_string(&session.selected_packs).unwrap_or_else(|_| "{}".to_string());
    let only_active_findings_int = if session.only_active_findings { 1 } else { 0 };
    let extended_thinking_int = session.extended_thinking.map(|v| if v { 1 } else { 0 });

    tx.execute(
        "INSERT OR REPLACE INTO chat_sessions (id, sample_id, title, timestamp, selected_packs, 
                                               only_active_findings, temperature, selected_model, 
                                               max_tokens, extended_thinking, consultation_mode,
                                               context_mode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            session.id,
            session.sample_id,
            session.title,
            session.timestamp,
            selected_packs_str,
            only_active_findings_int,
            session.temperature,
            session.selected_model,
            session.max_tokens,
            extended_thinking_int,
            session.consultation_mode,
            session.context_mode,
        ],
    )?;

    // Delete existing messages to prevent duplication
    tx.execute(
        "DELETE FROM chat_messages WHERE session_id = ?",
        params![session.id],
    )?;

    // Insert new messages
    let mut stmt = tx.prepare(
        "INSERT INTO chat_messages (session_id, role, content, images, safety_review) 
         VALUES (?, ?, ?, ?, ?)",
    )?;

    for msg in &session.messages {
        let images_str = msg
            .images
            .as_ref()
            .map(|imgs| serde_json::to_string(imgs).unwrap_or_else(|_| "[]".to_string()));
        stmt.execute(params![
            session.id,
            msg.role,
            msg.content,
            images_str,
            msg.safety_review,
        ])?;
    }

    stmt.finalize()?;
    tx.commit()?;
    Ok(())
}

pub fn delete_chat_session(conn: &Connection, session_id: &str) -> Result<usize> {
    conn.execute(
        "DELETE FROM chat_sessions WHERE id = ?",
        params![session_id],
    )
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct AppBootstrapStatus {
    pub data_dir: String,
    pub db_path: String,
    pub chain_path: String,
    pub chain_present: bool,
    pub env_path: String,
    pub sample_count: u64,
    /// The imports' recorded totals; `None` when a profile has no record (rows are never counted at start-up).
    pub genotype_count: Option<u64>,
    pub discovered_findings_count: u64,
    pub gwas_reference_count: u64,
    pub evidence_library_count: u64,
    pub samples: Vec<SampleInfo>,
}

/// What the splash screen shows about one profile, from one plain read-only open: no catalog is attached and no
/// genotype row is read. Returns the genotype total its import recorded and the number of agent findings.
fn startup_sample_stats(data_dir: &Path, sample_id: i64) -> (Option<u64>, u64) {
    let path = crate::paths::sample_db_path(data_dir, sample_id);
    let Ok(conn) =
        Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
    else {
        return (None, 0);
    };
    let number = |sql: &str| {
        conn.query_row(sql, [], |row| row.get::<_, i64>(0))
            .ok()
            .map(|value| value.max(0) as u64)
    };
    (
        number("SELECT accepted_rows FROM import_provenance LIMIT 1"),
        number("SELECT COUNT(*) FROM discovered_findings").unwrap_or(0),
    )
}

/// Collect database stats after schema init/migrations for the startup splash screen.
pub fn get_bootstrap_status(
    conn: &Connection,
    data_dir: &Path,
) -> Result<AppBootstrapStatus, String> {
    let count_query = |sql: &str| -> u64 {
        conn.query_row(sql, [], |row| row.get::<_, i64>(0))
            .unwrap_or(0) as u64
    };

    let samples = get_samples(conn).map_err(|e| e.to_string())?;
    let db_path = crate::paths::db_path(data_dir);
    let chain_path = crate::offline::liftover_chain_path(data_dir, &db_path);
    let chain_valid = crate::load_required_liftover_engine(data_dir, &db_path).is_ok();
    // Nothing DNA-derived is read before the chain validates.
    let mut genotype_count = Some(0_u64);
    let mut discovered_findings_count = 0_u64;
    if chain_valid {
        for sample in &samples {
            let (genotypes, findings) = startup_sample_stats(data_dir, sample.id);
            genotype_count = genotype_count.zip(genotypes).map(|(total, more)| total + more);
            discovered_findings_count += findings;
        }
    }
    // The registry's recorded count (constant time), never a count of the catalog.
    let gwas_registry = crate::offline::registry::read_registry(conn, "gwas_catalog");
    let gwas_reference_count = crate::offline::registry::indexed_row_count(
        conn,
        crate::offline::OfflineAssetId::GwasCatalog,
        gwas_registry.as_ref(),
    );

    Ok(AppBootstrapStatus {
        data_dir: data_dir.to_string_lossy().to_string(),
        db_path: db_path.to_string_lossy().to_string(),
        chain_path: chain_path.to_string_lossy().to_string(),
        chain_present: chain_valid,
        env_path: crate::config::recommended_env_path()
            .to_string_lossy()
            .to_string(),
        sample_count: samples.len() as u64,
        genotype_count,
        discovered_findings_count,
        gwas_reference_count,
        evidence_library_count: count_query("SELECT COUNT(*) FROM evidence_library"),
        samples,
    })
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct DiscoveredFindingSummary {
    pub rsid: String,
    pub gene: Option<String>,
    pub user_genotype: Option<String>,
    pub interpretation_status: String,
    pub clinvar_clinical_significance: Option<String>,
}

pub fn get_discovered_findings_summary(
    conn: &Connection,
    sample_id: i64,
) -> Result<Vec<DiscoveredFindingSummary>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT rsid, gene, user_genotype, interpretation_status, clinvar_clinical_significance
             FROM discovered_findings WHERE sample_id = ? ORDER BY rsid",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![sample_id], |row| {
            Ok(DiscoveredFindingSummary {
                rsid: row.get(0)?,
                gene: row.get(1)?,
                user_genotype: row.get(2)?,
                interpretation_status: row.get(3)?,
                clinvar_clinical_significance: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct VectorPromotedFinding {
    pub rsid: String,
    pub gene: Option<String>,
    pub user_genotype: Option<String>,
    pub trait_summary: String,
    pub trait_categories: Vec<String>,
    pub significance_score: f32,
    pub gwas_best_pvalue: Option<f64>,
    pub enrichment_version: String,
    pub promoted_at: i64,
}

pub fn get_vector_promoted_findings(
    conn: &Connection,
    sample_id: i64,
) -> Result<Vec<VectorPromotedFinding>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT rsid, gene, user_genotype, trait_summary, trait_categories,
                    significance_score, gwas_best_pvalue, enrichment_version, promoted_at
             FROM vector_promoted_findings WHERE sample_id = ?
             ORDER BY significance_score DESC, rsid",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![sample_id], |row| {
            let categories_json: String = row.get(4)?;
            let trait_categories: Vec<String> =
                serde_json::from_str(&categories_json).unwrap_or_default();
            Ok(VectorPromotedFinding {
                rsid: row.get(0)?,
                gene: row.get(1)?,
                user_genotype: row.get(2)?,
                trait_summary: row.get(3)?,
                trait_categories,
                significance_score: row.get(5)?,
                gwas_best_pvalue: row.get(6)?,
                enrichment_version: row.get(7)?,
                promoted_at: row.get(8)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod sex_context_tests {
    use super::infer_genetic_sex;
    use crate::parser::SnpRecord;

    fn y_record(index: usize, called: bool) -> SnpRecord {
        SnpRecord {
            rsid: format!("rs{index}"),
            chromosome: "Y".to_string(),
            position: index as u64 + 1,
            allele1: if called { "A" } else { "-" }.to_string(),
            allele2: if called { "A" } else { "-" }.to_string(),
        }
    }

    #[test]
    fn missing_y_data_stays_unknown() {
        assert_eq!(
            infer_genetic_sex(&[]),
            "Unknown (sex-chromosome coverage not observed)"
        );
    }

    #[test]
    fn strong_y_coverage_is_xy_like_not_gender_identity() {
        let records = (0..20).map(|i| y_record(i, true)).collect::<Vec<_>>();
        assert_eq!(
            infer_genetic_sex(&records),
            "Male-like (XY chromosome pattern; robust Y calls)"
        );
    }

    #[test]
    fn sparse_y_coverage_is_uncertain() {
        let records = (0..5).map(|i| y_record(i, i == 0)).collect::<Vec<_>>();
        assert_eq!(
            infer_genetic_sex(&records),
            "Uncertain (limited sex-chromosome calls)"
        );
    }

    #[test]
    fn strong_heterozygous_x_coverage_supports_xx_like_pattern() {
        let records = (0..40)
            .map(|i| SnpRecord {
                rsid: format!("rsx{i}"),
                chromosome: "X".to_string(),
                position: i as u64 + 1,
                allele1: if i % 4 == 0 { "A" } else { "G" }.to_string(),
                allele2: "G".to_string(),
            })
            .collect::<Vec<_>>();
        assert_eq!(
            infer_genetic_sex(&records),
            "Female-like (XX chromosome pattern; no Y calls observed)"
        );
    }

    #[test]
    fn sparse_y_calls_with_strong_xx_coverage_stay_inconclusive() {
        let mut records = (0..40)
            .map(|i| SnpRecord {
                rsid: format!("rsx{i}"),
                chromosome: "X".to_string(),
                position: i as u64 + 1,
                allele1: if i % 4 == 0 { "A" } else { "G" }.to_string(),
                allele2: "G".to_string(),
            })
            .collect::<Vec<_>>();
        records.extend((0..5).map(|i| y_record(i, true)));

        assert_eq!(
            infer_genetic_sex(&records),
            "Inconclusive (mixed X/Y chromosome calls; not a mosaicism/chimerism diagnosis)"
        );
    }

    #[test]
    fn ancestry_zero_placeholders_with_a_few_stray_y_calls_read_as_xx() {
        let mut records = (0..40)
            .map(|i| SnpRecord {
                rsid: format!("rsx{i}"),
                chromosome: "X".to_string(),
                position: i as u64 + 1,
                allele1: if i % 4 == 0 { "A" } else { "G" }.to_string(),
                allele2: "G".to_string(),
            })
            .collect::<Vec<_>>();
        records.extend((0..1_665).map(|i| SnpRecord {
            rsid: format!("rsy{i}"),
            chromosome: "Y".to_string(),
            position: i as u64 + 1,
            allele1: "0".to_string(),
            allele2: "0".to_string(),
        }));
        records.extend((0..9).map(|i| y_record(i, true)));

        // 9 real calls among about 1,700 Y probes is the cross-hybridization pattern seen in female files.
        assert_eq!(
            infer_genetic_sex(&records),
            "Female-like (XX chromosome pattern; only isolated Y-probe calls, consistent with array cross-hybridization)"
        );
    }

    #[test]
    fn a_meaningful_share_of_called_y_probes_stays_inconclusive_even_on_a_large_panel() {
        let mut records = (0..40)
            .map(|i| SnpRecord {
                rsid: format!("rsx{i}"),
                chromosome: "X".to_string(),
                position: i as u64 + 1,
                allele1: if i % 4 == 0 { "A" } else { "G" }.to_string(),
                allele2: "G".to_string(),
            })
            .collect::<Vec<_>>();
        records.extend((0..1_000).map(|i| y_record(i, i < 300)));

        assert_eq!(
            infer_genetic_sex(&records),
            "Inconclusive (mixed X/Y chromosome calls; not a mosaicism/chimerism diagnosis)"
        );
    }

    #[test]
    fn numeric_ancestry_chromosome_aliases_are_normalized() {
        let mut records = (0..40)
            .map(|i| SnpRecord {
                rsid: format!("rsx{i}"),
                chromosome: "23".to_string(),
                position: i as u64 + 1,
                allele1: if i % 4 == 0 { "A" } else { "G" }.to_string(),
                allele2: "G".to_string(),
            })
            .collect::<Vec<_>>();
        records.extend((0..20).map(|i| y_record(i, true)));
        for record in records.iter_mut().skip(40) {
            record.chromosome = "24".to_string();
        }

        assert_eq!(
            infer_genetic_sex(&records),
            "Inconclusive (mixed X/Y chromosome calls; not a mosaicism/chimerism diagnosis)"
        );
    }

    #[test]
    fn missing_y_with_homozygous_x_coverage_stays_unknown() {
        let records = (0..40)
            .map(|i| SnpRecord {
                rsid: format!("rsx{i}"),
                chromosome: "X".to_string(),
                position: i as u64 + 1,
                allele1: "A".to_string(),
                allele2: "A".to_string(),
            })
            .collect::<Vec<_>>();
        assert_eq!(
            infer_genetic_sex(&records),
            "Unknown (sex-chromosome coverage not observed)"
        );
    }

    #[test]
    fn strong_x_and_robust_y_conflict_stays_inconclusive() {
        let mut records = (0..40)
            .map(|i| SnpRecord {
                rsid: format!("rsx{i}"),
                chromosome: "X".to_string(),
                position: i as u64 + 1,
                allele1: if i % 4 == 0 { "A" } else { "G" }.to_string(),
                allele2: "G".to_string(),
            })
            .collect::<Vec<_>>();
        records.extend((0..20).map(|i| y_record(i, true)));

        assert_eq!(
            infer_genetic_sex(&records),
            "Inconclusive (mixed X/Y chromosome calls; not a mosaicism/chimerism diagnosis)"
        );
    }
}

#[cfg(test)]
mod import_lifecycle_tests {
    use super::{
        connect_sample, connect_sample_from_registry_path, delete_sample,
        delete_sample_with_id_reuse, import_raw_genome,
        import_raw_genome_with_provenance, ensure_sample_schema, sample_is_registered,
        Leftover, recover_interrupted_profile_changes, remove_all_profile_leftovers,
        startup_sample_stats,
    };
    use crate::parser::{ImportProvenance, ParseDiagnostics, SnpRecord};
    use rusqlite::{Connection, params};
    use std::fs;
    use std::path::{Path, PathBuf};
    use std::sync::atomic::{AtomicUsize, Ordering};

    static TEST_DIR_COUNTER: AtomicUsize = AtomicUsize::new(0);

    fn test_data_dir() -> PathBuf {
        let path = std::env::temp_dir().join(format!(
            "genomics_caddy_import_lifecycle_{}_{}",
            std::process::id(),
            TEST_DIR_COUNTER.fetch_add(1, Ordering::Relaxed),
        ));
        fs::create_dir_all(&path).expect("create test data directory");
        path
    }

    fn record(rsid: &str, position: u64) -> SnpRecord {
        SnpRecord {
            rsid: rsid.to_string(),
            chromosome: "1".to_string(),
            position,
            allele1: "A".to_string(),
            allele2: "G".to_string(),
        }
    }

    fn provenance(import_id: &str) -> ImportProvenance {
        ImportProvenance::new(
            import_id.to_string(),
            "fixture.csv".to_string(),
            "sha256-fixture".to_string(),
            ParseDiagnostics {
                format: "23andMe".to_string(),
                vendor: "23andMe".to_string(),
                delimiter: "CSV".to_string(),
                source_build: "GRCh37".to_string(),
                coordinate_system: "1-based inclusive input; GRCh37 database coordinates".to_string(),
                allele_orientation: "Unknown (vendor strand not stated)".to_string(),
                total_rows: 2,
                accepted_rows: 2,
                malformed_rows: 0,
                duplicate_rows: 0,
                warnings: Vec::new(),
            },
        )
    }

    fn registry() -> Connection {
        let conn = Connection::open_in_memory().expect("open registry");
        conn.execute(
            "CREATE TABLE samples (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                genetic_sex TEXT DEFAULT 'Unknown',
                imported_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        )
        .expect("create registry schema");
        conn
    }

    fn genotype_count(data_dir: &Path, sample_id: i64) -> i64 {
        let conn = connect_sample(data_dir, sample_id).expect("open sample");
        conn.query_row(
            "SELECT COUNT(*) FROM genotypes WHERE sample_id = ?",
            params![sample_id],
            |row| row.get(0),
        )
        .expect("count genotypes")
    }

    fn import_fixture(
        conn: &mut Connection,
        data_dir: &Path,
        rsids: &[&str],
        replace: Option<i64>,
    ) -> i64 {
        let records: Vec<SnpRecord> = rsids
            .iter()
            .zip(101..)
            .map(|(rsid, position)| record(rsid, position))
            .collect();
        import_raw_genome(conn, data_dir, "Fixture", &records, None, replace, |_, _| {})
            .expect("import fixture")
    }

    /// The on-disk state of a replacement killed before its genotypes were committed: the old
    /// folder renamed away and an empty database in its place.
    fn kill_replacement_mid_insert(data_dir: &Path, sample_id: i64) -> PathBuf {
        let backup = Leftover::ReplacementBackup.path(data_dir, sample_id);
        fs::rename(crate::paths::sample_dir(data_dir, sample_id), &backup).expect("stage backup");
        drop(connect_sample(data_dir, sample_id).expect("empty replacement database"));
        backup
    }

    #[test]
    fn killed_replacement_restores_the_previous_profile() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_fixture(&mut conn, &data_dir, &["rs-old-a", "rs-old-b"], None);
        let backup = kill_replacement_mid_insert(&data_dir, sample_id);

        recover_interrupted_profile_changes(&mut conn, &data_dir).expect("recover");

        assert!(!backup.exists());
        assert!(!Leftover::DiscardedReplacement.path(&data_dir, sample_id).exists());
        assert_eq!(genotype_count(&data_dir, sample_id), 2);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn replacing_again_works_after_a_killed_replacement() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_fixture(&mut conn, &data_dir, &["rs-old-a", "rs-old-b"], None);
        let backup = kill_replacement_mid_insert(&data_dir, sample_id);

        import_fixture(&mut conn, &data_dir, &["rs-new"], Some(sample_id));

        assert!(!backup.exists());
        assert_eq!(genotype_count(&data_dir, sample_id), 1);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn committed_replacement_keeps_the_new_data_and_drops_the_backup() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_fixture(&mut conn, &data_dir, &["rs-old-a", "rs-old-b"], None);
        let backup = Leftover::ReplacementBackup.path(&data_dir, sample_id);
        let kept = data_dir.join("kept-new");
        // Build a committed "new" profile, then recreate the state before backup removal.
        import_fixture(&mut conn, &data_dir, &["rs-new"], Some(sample_id));
        fs::rename(crate::paths::sample_dir(&data_dir, sample_id), &kept).expect("hold new");
        drop(connect_sample(&data_dir, sample_id).expect("old stand-in"));
        fs::rename(crate::paths::sample_dir(&data_dir, sample_id), &backup).expect("backup");
        fs::rename(&kept, crate::paths::sample_dir(&data_dir, sample_id)).expect("new in place");

        recover_interrupted_profile_changes(&mut conn, &data_dir).expect("recover");

        assert!(!backup.exists());
        assert_eq!(genotype_count(&data_dir, sample_id), 1);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn an_unreadable_new_database_never_costs_the_backup() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_fixture(&mut conn, &data_dir, &["rs-old"], None);
        let backup = Leftover::ReplacementBackup.path(&data_dir, sample_id);
        fs::rename(crate::paths::sample_dir(&data_dir, sample_id), &backup).expect("stage backup");
        fs::create_dir_all(crate::paths::sample_dir(&data_dir, sample_id)).expect("sample dir");
        fs::write(crate::paths::sample_db_path(&data_dir, sample_id), vec![b'x'; 4096])
            .expect("unreadable database");

        assert!(recover_interrupted_profile_changes(&mut conn, &data_dir).is_err());

        assert!(backup.join("genome.db").is_file());
        assert!(crate::paths::sample_db_path(&data_dir, sample_id).is_file());
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn interrupted_delete_restores_a_still_registered_profile() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_fixture(&mut conn, &data_dir, &["rs-a", "rs-b"], None);
        let pending = Leftover::DeletePending.path(&data_dir, sample_id);
        fs::rename(crate::paths::sample_dir(&data_dir, sample_id), &pending).expect("stage delete");
        drop(connect_sample(&data_dir, sample_id).expect("recreated empty database"));

        recover_interrupted_profile_changes(&mut conn, &data_dir).expect("recover");

        assert!(!pending.exists());
        assert_eq!(genotype_count(&data_dir, sample_id), 2);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn deleted_profiles_leave_no_backup_or_pending_folder() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_fixture(&mut conn, &data_dir, &["rs-a"], None);
        let leftovers = Leftover::ALL.map(|kind| kind.path(&data_dir, sample_id));
        for leftover in &leftovers {
            fs::create_dir_all(leftover).expect("leftover");
            fs::write(leftover.join("genome.db"), b"synthetic").expect("database stand-in");
        }

        delete_sample(&mut conn, &data_dir, sample_id).expect("delete profile");
        assert!(leftovers.iter().all(|leftover| !leftover.exists()));

        // A backup orphaned by an older build, and the erase-all path.
        fs::create_dir_all(&leftovers[0]).expect("orphan backup");
        recover_interrupted_profile_changes(&mut conn, &data_dir).expect("recover");
        assert!(!leftovers[0].exists());
        fs::create_dir_all(&leftovers[1]).expect("pending folder");
        remove_all_profile_leftovers(&data_dir).expect("erase leftovers");
        assert!(!leftovers[1].exists());
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn a_new_profile_clears_rows_left_under_its_id_by_a_killed_import() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let orphan = connect_sample(&data_dir, 1).expect("orphan database");
        orphan
            .execute(
                "INSERT INTO genotypes (sample_id, rsid, chromosome, allele1, allele2)
                 VALUES (1, 'rs-a', '1', 'A', 'G')",
                [],
            )
            .expect("orphan row");
        drop(orphan);

        assert_eq!(import_fixture(&mut conn, &data_dir, &["rs-a"], None), 1);
        assert_eq!(genotype_count(&data_dir, 1), 1);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn startup_stats_come_from_the_import_record_without_opening_the_sample_for_work() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_raw_genome_with_provenance(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs1", 100), record("rs2", 200)],
            None,
            None,
            Some(provenance("import-startup")),
            |_, _| {},
        )
        .expect("import fixture");
        assert_eq!(startup_sample_stats(&data_dir, sample_id), (Some(2), 0));
        // A profile with no database has no recorded total, and none is created for it.
        assert_eq!(startup_sample_stats(&data_dir, sample_id + 1), (None, 0));
        assert!(!crate::paths::sample_db_path(&data_dir, sample_id + 1).exists());
        fs::remove_dir_all(&data_dir).expect("remove test data directory");
    }

    #[test]
    fn duplicate_import_requires_replacement_and_preserves_original_data() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let first = vec![record("rs-first", 101), record("rs-second", 202)];
        let sample_id = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture",
            &first,
            None,
            None,
            |_, _| {},
        )
        .expect("initial import");

        let duplicate = import_raw_genome(
            &mut conn,
            &data_dir,
            " fixture ",
            &[record("rs-rejected", 303)],
            None,
            None,
            |_, _| {},
        );

        assert!(duplicate.expect_err("duplicate should be rejected").contains("already exists"));
        assert_eq!(genotype_count(&data_dir, sample_id), 2);
        assert_eq!(
            conn.query_row("SELECT COUNT(*) FROM samples", [], |row| row.get::<_, i64>(0))
                .expect("count samples"),
            1
        );
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn replacement_rebuilds_the_same_profile_and_rolls_back_failed_ingest() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs-original", 101), record("rs-keep", 202)],
            None,
            None,
            |_, _| {},
        )
        .expect("initial import");

        let replaced_id = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs-replacement", 303)],
            None,
            Some(sample_id),
            |_, _| {},
        )
        .expect("replacement import");
        assert_eq!(replaced_id, sample_id);
        assert_eq!(genotype_count(&data_dir, sample_id), 1);

        let failed = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs-failure", 404), record("rs-failure", 405)],
            None,
            Some(sample_id),
            |_, _| {},
        );
        assert!(failed.is_err());
        assert_eq!(genotype_count(&data_dir, sample_id), 1);
        assert_eq!(
            conn.query_row("SELECT COUNT(*) FROM samples", [], |row| row.get::<_, i64>(0))
                .expect("count samples"),
            1
        );
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn delete_requires_a_real_profile_before_removing_its_directory() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs-delete", 101)],
            None,
            None,
            |_, _| {},
        )
        .expect("initial import");

        delete_sample(&mut conn, &data_dir, sample_id).expect("delete profile");
        assert!(!crate::paths::sample_dir(&data_dir, sample_id).exists());
        assert!(delete_sample(&mut conn, &data_dir, sample_id).is_err());
        let next_id = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture Reimport",
            &[record("rs-delete-again", 202)],
            None,
            None,
            |_, _| {},
        )
        .expect("reimport after deleting final profile");
        assert_eq!(next_id, 1, "the first local profile slot should be reused");
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn private_profile_database_uses_wal_with_full_commit_durability() {
        let data_dir = test_data_dir();
        let conn = connect_sample(&data_dir, 1).expect("open synthetic profile database");
        let journal_mode: String = conn
            .query_row("PRAGMA journal_mode", [], |row| row.get(0))
            .expect("read profile journal mode");
        let synchronous: i64 = conn
            .query_row("PRAGMA synchronous", [], |row| row.get(0))
            .expect("read profile sync setting");
        assert_eq!(journal_mode.to_ascii_lowercase(), "wal");
        assert_eq!(synchronous, 2, "profile DB should use SQLite FULL sync");
        drop(conn);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn configured_remote_vector_store_prevents_reusing_a_deleted_profile_id() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs-vector-id", 111)],
            None,
            None,
            |_, _| {},
        )
        .expect("initial import");

        delete_sample_with_id_reuse(&mut conn, &data_dir, sample_id, false)
            .expect("delete profile without reusing its external identity");
        let next_id = import_raw_genome(
            &mut conn,
            &data_dir,
            "Fixture Reimport",
            &[record("rs-vector-id-next", 222)],
            None,
            None,
            |_, _| {},
        )
        .expect("reimport after deletion");
        assert!(next_id > sample_id, "external IDs must not be reused");
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn nonexistent_registry_sample_is_rejected_without_creating_private_db() {
        let data_dir = test_data_dir();
        let registry_path = data_dir.join("user_genome.db");
        let conn = Connection::open(&registry_path).expect("create registry database");
        conn.execute(
            "CREATE TABLE samples (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                genetic_sex TEXT DEFAULT 'Unknown',
                imported_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        )
        .expect("create registry samples table");
        drop(conn);

        assert!(!sample_is_registered(&registry_path, 404).expect("check sample registry"));
        assert!(connect_sample_from_registry_path(&registry_path, 404).is_err());
        assert!(!crate::paths::sample_dir(&data_dir, 404).exists());

        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn replacement_persists_source_provenance_and_replaces_it() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let sample_id = super::import_raw_genome_with_provenance(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs-provenance", 101)],
            None,
            None,
            Some(provenance("import-one")),
            |_, _| {},
        )
        .expect("initial import");
        let first = connect_sample(&data_dir, sample_id).expect("open sample");
        let first_hash: String = first
            .query_row("SELECT source_file_sha256 FROM import_provenance", [], |row| row.get(0))
            .expect("read provenance");
        assert_eq!(first_hash, "sha256-fixture");
        // Windows cannot rename a profile directory while a connection still holds its database open.
        drop(first);

        let mut replacement = provenance("import-two");
        replacement.source_file_sha256 = "sha256-replacement".to_string();
        super::import_raw_genome_with_provenance(
            &mut conn,
            &data_dir,
            "Fixture",
            &[record("rs-provenance-new", 202)],
            None,
            Some(sample_id),
            Some(replacement),
            |_, _| {},
        )
        .expect("replacement import");
        let second = connect_sample(&data_dir, sample_id).expect("open replaced sample");
        let (import_id, hash): (String, String) = second
            .query_row("SELECT import_id, source_file_sha256 FROM import_provenance", [], |row| Ok((row.get(0)?, row.get(1)?)))
            .expect("read replacement provenance");
        assert_eq!(import_id, "import-two");
        assert_eq!(hash, "sha256-replacement");
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn imports_and_replacements_keep_every_lookup_index() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let indexes = |sample_id| -> i64 {
            connect_sample(&data_dir, sample_id)
                .expect("open sample")
                .query_row(
                    "SELECT COUNT(*) FROM sqlite_master WHERE type = 'index' AND name IN
                     ('idx_genotypes_rsid', 'idx_genotypes_coords', 'idx_variant_locus_rsid', 'idx_variant_locus_coords')",
                    [],
                    |row| row.get(0),
                )
                .expect("count indexes")
        };
        let sample_id = import_fixture(&mut conn, &data_dir, &["rs1", "rs2"], None);
        super::build_imported_sample_index(&data_dir, sample_id, &|_, _| {}).expect("index");
        assert_eq!(indexes(sample_id), 4);
        import_fixture(&mut conn, &data_dir, &["rs3"], Some(sample_id));
        assert_eq!(indexes(sample_id), 4);
        assert_eq!(genotype_count(&data_dir, sample_id), 1);
        let _ = fs::remove_dir_all(data_dir);
    }

    /// Manual scale check, skipped unless asked for:
    /// `GENOMICS_VCF_BENCH=/path/to/real.vcf.gz cargo test --lib bench_real_vcf_import -- --ignored --nocapture`.
    /// Parses a real sequencing file and imports it through the production path, printing time and peak memory.
    #[test]
    #[ignore = "manual: needs a real VCF via GENOMICS_VCF_BENCH"]
    fn bench_real_vcf_import() {
        let Ok(path) = std::env::var("GENOMICS_VCF_BENCH") else {
            return;
        };
        let peak_memory = || {
            fs::read_to_string("/proc/self/status")
                .ok()
                .and_then(|status| status.lines().find(|line| line.starts_with("VmHWM")).map(str::to_string))
                .unwrap_or_else(|| "VmHWM unavailable".to_string())
        };
        let started = std::time::Instant::now();
        let parsed = crate::vcf::parse_vcf_file(Path::new(&path), &|_| {}).expect("parse the real VCF");
        println!(
            "BENCH parse: {:.1}s, {} rsID records, {} sequence variants, build {}, {}",
            started.elapsed().as_secs_f64(),
            parsed.records.len(),
            parsed.variants.len(),
            parsed.diagnostics.source_build,
            peak_memory()
        );
        println!("BENCH diagnostics: {:?}", parsed.diagnostics);

        let data_dir = test_data_dir();
        let mut conn = registry();
        let started = std::time::Instant::now();
        let sample_id = super::import_genome_with_sequence_variants(
            &mut conn,
            &data_dir,
            "Bench",
            &parsed.records,
            &parsed.variants,
            &parsed.structural_variants,
            None,
            None,
            Some(provenance("import-bench")),
            |_, _| {},
        )
        .expect("import the real VCF");
        let sample = connect_sample(&data_dir, sample_id).expect("open sample");
        let stored: i64 = sample
            .query_row("SELECT COUNT(*) FROM sequence_variants WHERE sample_id = ?", [sample_id], |row| row.get(0))
            .expect("count variants");
        let genotypes: i64 = sample
            .query_row("SELECT COUNT(*) FROM genotypes WHERE sample_id = ?", [sample_id], |row| row.get(0))
            .expect("count genotypes");
        println!("BENCH import: {:.1}s, {stored} stored sequence variants, {genotypes} genotypes, {}", started.elapsed().as_secs_f64(), peak_memory());
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn a_sequencing_import_stores_indels_and_replacement_clears_them() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let variants = vec![
            crate::vcf::SequenceVariant {
                chromosome: "6".into(),
                position: 1000,
                reference: "AGT".into(),
                alternate: "A".into(),
                copies: 1,
                ploidy: 2,
                rsid: String::new(),
            },
            crate::vcf::SequenceVariant {
                chromosome: "6".into(),
                position: 2000,
                reference: "C".into(),
                alternate: "T".into(),
                copies: 2,
                ploidy: 2,
                rsid: "rs999".into(),
            },
        ];
        // A VCF with no rsID-bearing SNV still imports: the sequencing variants alone are enough.
        let sample_id = super::import_genome_with_sequence_variants(
            &mut conn,
            &data_dir,
            "Sequencing fixture",
            &[],
            &variants,
            &[],
            None,
            None,
            Some(provenance("import-vcf")),
            |_, _| {},
        )
        .expect("sequencing import");
        let sample = connect_sample(&data_dir, sample_id).expect("open sample");
        let stored: i64 = sample
            .query_row("SELECT COUNT(*) FROM sequence_variants WHERE sample_id = ?", [sample_id], |row| row.get(0))
            .expect("count variants");
        assert_eq!(stored, 2);
        let (reference, alternate, copies): (String, String, i64) = sample
            .query_row(
                "SELECT ref_allele, alt_allele, copies FROM sequence_variants WHERE position = 1000",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .expect("read indel");
        assert_eq!((reference.as_str(), alternate.as_str(), copies), ("AGT", "A", 1));
        drop(sample);

        // Replacing with an array export leaves no sequencing rows behind, and arrays still need genotypes.
        super::import_raw_genome_with_provenance(
            &mut conn,
            &data_dir,
            "Sequencing fixture",
            &[record("rs-array", 101)],
            None,
            Some(sample_id),
            Some(provenance("import-array")),
            |_, _| {},
        )
        .expect("replacement import");
        let replaced = connect_sample(&data_dir, sample_id).expect("open replaced sample");
        let remaining: i64 = replaced
            .query_row("SELECT COUNT(*) FROM sequence_variants", [], |row| row.get(0))
            .expect("count variants");
        assert_eq!(remaining, 0);
        assert!(
            super::import_genome_with_sequence_variants(
                &mut conn, &data_dir, "Empty", &[], &[], &[], None, None, Some(provenance("import-empty")), |_, _| {},
            )
            .is_err()
        );
        drop(replaced);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn a_structural_only_import_stores_deletions_and_replacement_clears_them() {
        let data_dir = test_data_dir();
        let mut conn = registry();
        let structural = vec![
            crate::vcf::StructuralVariant {
                chromosome: "6".into(),
                start: 100_001,
                end: 200_000,
                kind: crate::vcf::StructuralKind::Loss,
                copies: 1,
                ploidy: 2,
            },
            crate::vcf::StructuralVariant {
                chromosome: "6".into(),
                start: 100_001,
                end: 200_000,
                kind: crate::vcf::StructuralKind::Gain,
                copies: 2,
                ploidy: 2,
            },
        ];
        // A file with only deletions or duplications is a valid sequencing profile.
        let sample_id = super::import_genome_with_sequence_variants(
            &mut conn,
            &data_dir,
            "Structural fixture",
            &[],
            &[],
            &structural,
            None,
            None,
            Some(provenance("import-vcf")),
            |_, _| {},
        )
        .expect("structural-only import");
        let sample = connect_sample(&data_dir, sample_id).expect("open sample");
        let stored: i64 = sample
            .query_row("SELECT COUNT(*) FROM structural_variants WHERE sample_id = ?", [sample_id], |row| row.get(0))
            .expect("count structural variants");
        // The same region as a loss and as a gain are different events.
        assert_eq!(stored, 2);
        drop(sample);

        super::import_raw_genome_with_provenance(
            &mut conn,
            &data_dir,
            "Structural fixture",
            &[record("rs-array", 101)],
            None,
            Some(sample_id),
            Some(provenance("import-array")),
            |_, _| {},
        )
        .expect("replacement import");
        let replaced = connect_sample(&data_dir, sample_id).expect("open replaced sample");
        let remaining: i64 = replaced
            .query_row("SELECT COUNT(*) FROM structural_variants", [], |row| row.get(0))
            .expect("count structural variants");
        assert_eq!(remaining, 0);
        drop(replaced);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn direct_grch38_import_preserves_source_coordinate_and_inverse_mapping() {
        let data_dir = test_data_dir();
        let chain_path = data_dir.join("fixture.chain");
        fs::write(
            &chain_path,
            "chain 1 chr1 1000 + 100 110 chr1 1000 - 700 710 9\n10\n",
        )
        .expect("write inverse liftover fixture");
        let engine = crate::liftover::LiftoverEngine::new(&chain_path)
            .expect("load inverse liftover fixture");
        let mut direct = provenance("import-grch38");
        direct.diagnostics.source_build = "GRCh38".to_string();
        direct.diagnostics.coordinate_system =
            "1-based inclusive GRCh38 source coordinates; GRCh37 is retained when inverse liftover maps".to_string();

        let mut conn = registry();
        let sample_id = import_raw_genome_with_provenance(
            &mut conn,
            &data_dir,
            "GRCh38 fixture",
            &[record("rs-direct", 710), record("rs-direct-unmapped", 500)],
            Some(&engine),
            None,
            Some(direct),
            |_, _| {},
        )
        .expect("direct GRCh38 import");
        let sample = connect_sample(&data_dir, sample_id).expect("open direct sample");
        let (position_grch37, position_grch38): (Option<i64>, Option<i64>) = sample
            .query_row(
                "SELECT position_grch37, position_grch38 FROM genotypes WHERE rsid = 'rs-direct'",
                [],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .expect("read direct coordinates");
        assert_eq!(position_grch37, Some(101));
        assert_eq!(position_grch38, Some(710));
        let unmapped_grch37: Option<i64> = sample
            .query_row(
                "SELECT position_grch37 FROM genotypes WHERE rsid = 'rs-direct-unmapped'",
                [],
                |row| row.get(0),
            )
            .expect("read unmapped inverse coordinate");
        assert_eq!(unmapped_grch37, None);
        let _ = fs::remove_dir_all(data_dir);
    }

    #[test]
    fn existing_sample_schema_migrates_grch37_coordinate_to_nullable() {
        let conn = Connection::open_in_memory().expect("open schema fixture");
        conn.execute_batch(
            "CREATE TABLE genotypes (
                sample_id INTEGER NOT NULL,
                rsid TEXT NOT NULL,
                chromosome TEXT NOT NULL,
                position_grch37 INTEGER NOT NULL,
                position_grch38 INTEGER,
                allele1 TEXT NOT NULL,
                allele2 TEXT NOT NULL,
                PRIMARY KEY (sample_id, rsid)
            );
            CREATE INDEX idx_genotypes_rsid ON genotypes(rsid);
            CREATE INDEX idx_genotypes_coords ON genotypes(chromosome, position_grch38);
            INSERT INTO genotypes VALUES (1, 'rs-old', '1', 101, 201, 'A', 'G');",
        )
        .expect("create legacy schema");

        ensure_sample_schema(&conn).expect("migrate legacy schema");
        let not_null: i64 = conn
            .query_row(
                "SELECT \"notnull\" FROM pragma_table_info('genotypes') WHERE name = 'position_grch37'",
                [],
                |row| row.get(0),
            )
            .expect("read migrated column metadata");
        assert_eq!(not_null, 0);
        conn.execute(
            "INSERT INTO genotypes (sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2)
             VALUES (1, 'rs-new', '1', NULL, 710, 'A', 'G')",
            [],
        )
        .expect("insert unmapped inverse coordinate");
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM genotypes", [], |row| row.get(0))
            .expect("count migrated rows");
        assert_eq!(count, 2);
    }
}

#[cfg(test)]
mod chat_session_tests {
    use super::{
        ChatMessage, DbChatSession, ensure_sample_schema, get_chat_session_by_id,
        get_chat_sessions, save_chat_session,
    };
    use rusqlite::Connection;

    fn session(context_mode: Option<&str>) -> DbChatSession {
        DbChatSession {
            id: "session-context-round-trip".to_string(),
            title: "Context round trip".to_string(),
            messages: vec![ChatMessage {
                role: "user".to_string(),
                content: "Keep the raw-call scope stable.".to_string(),
                images: None,
                safety_review: None,
            }],
            timestamp: 1,
            sample_id: Some(7),
            selected_packs: serde_json::json!({"metabolic": true}),
            only_active_findings: false,
            temperature: 0.0,
            selected_model: "fixture-model".to_string(),
            max_tokens: Some(2048),
            extended_thinking: Some(false),
            consultation_mode: Some("general".to_string()),
            context_mode: context_mode.map(str::to_string),
        }
    }

    #[test]
    fn chat_session_round_trip_preserves_raw_context_mode() {
        let mut conn = Connection::open_in_memory().expect("open chat session database");
        ensure_sample_schema(&conn).expect("create chat session schema");
        save_chat_session(&mut conn, &session(Some("developer_raw_json")))
            .expect("save chat session");

        let loaded = get_chat_session_by_id(&conn, "session-context-round-trip")
            .expect("load chat session")
            .expect("session exists");
        assert_eq!(loaded.context_mode.as_deref(), Some("developer_raw_json"));
        assert_eq!(loaded.messages.len(), 1);

        let sessions = get_chat_sessions(&conn, Some(7)).expect("list chat sessions");
        assert_eq!(sessions.len(), 1);
        assert_eq!(sessions[0].context_mode.as_deref(), Some("developer_raw_json"));
    }

    #[test]
    fn legacy_chat_session_without_context_mode_defaults_to_none() {
        let conn = Connection::open_in_memory().expect("open legacy chat session database");
        conn.execute_batch(
            "CREATE TABLE chat_sessions (
                id TEXT PRIMARY KEY,
                sample_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                timestamp INTEGER NOT NULL,
                selected_packs TEXT NOT NULL,
                only_active_findings INTEGER NOT NULL,
                temperature REAL NOT NULL,
                selected_model TEXT NOT NULL,
                max_tokens INTEGER,
                extended_thinking INTEGER,
                consultation_mode TEXT
            );
            CREATE TABLE chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                images TEXT,
                safety_review TEXT
            );
            INSERT INTO chat_sessions VALUES
                ('legacy-session', 7, 'Legacy', 1, '{}', 1, 0.0, 'fixture', 2048, 0, 'general');",
        )
        .expect("create legacy chat session schema");
        ensure_sample_schema(&conn).expect("migrate legacy chat session schema");

        let loaded = get_chat_session_by_id(&conn, "legacy-session")
            .expect("load legacy chat session")
            .expect("legacy session exists");
        assert_eq!(loaded.context_mode, None);
    }
}
