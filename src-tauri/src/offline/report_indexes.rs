// ./src-tauri/src/offline/report_indexes.rs
/*
Purpose: The two extra ClinVar indexes that keep a report's reads index-backed, and the one-time step that
adds them to a ClinVar file that was built before they existed.
Why: measured on a real library, a report spent 126 s in the gene screen (the optimizer walked the
(assembly, chromosome, start) index and fetched six million wide rows one by one) and 80 s joining the
profile to ClinVar (every match read a wide row from a 3 GB table). Both reads only need a few narrow columns:
- `idx_clinvar_reference_screen`: a partial, covering index over exactly the rows the gene screen reads
  (germline pathogenic and likely pathogenic, usable review status). A few hundred thousand entries (about
  30 MB) instead of six million wide rows.
- `idx_clinvar_reference_join`: a covering index for the profile join (rsid and assembly lookup, then the
  columns the scan reads). The key starts with the primary key's own order, so rows for one rsID come back in
  the same order as before.
Where indexes are built: the importer (`import_clinvar.rs`, so a new or re-indexed file has them) and
`optimize_clinvar_file` (an existing file, once). `db.rs` must NOT create them on connect: a build takes a minute
and would silently block whatever opened the database.
Safety: an index is only a faster way to read the same rows. Both queries that use them are also valid, slower,
without them, so a missing index never changes a report. Building is idempotent (`IF NOT EXISTS`, one
transaction per index) and can be interrupted: SQLite rolls the partial index back and the next start builds it again.
*/

use rusqlite::{Connection, OpenFlags};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

pub const SCREEN_INDEX: &str = "idx_clinvar_reference_screen";
pub const JOIN_INDEX: &str = "idx_clinvar_reference_join";

/// The status line shown (report progress card, app log) while an existing file is being optimized.
pub const OPTIMIZING_STATUS: &str =
    "Optimizing the ClinVar file for faster reports (runs once, takes a minute or two)";

/// Rows the gene screen reads. The text is shared by the screen query and the partial index's WHERE clause:
/// SQLite uses a partial index only when the query's terms match the index's terms, so both must be built from
/// this one function. `prefix` is a table alias such as `"c."`, or `""`.
pub fn pathogenic_screen_predicate(prefix: &str) -> String {
    format!(
        "({p}clinical_significance LIKE 'Pathogenic%' OR {p}clinical_significance LIKE 'Likely pathogenic%')
         AND {p}clinical_significance NOT LIKE '%onflict%'
         AND {p}review_status <> ''
         AND {p}review_status NOT LIKE '%no assertion%'
         AND {p}review_status NOT LIKE '%no classification%'
         AND LOWER({p}origin_simple) NOT IN ('somatic')",
        p = prefix
    )
}

/// `(name, CREATE INDEX statement)` for each report index, against a schema that holds `clinvar_reference`
/// (`schema` is `""` for the file opened as `main`, or `"clinvar."`).
pub fn create_statements(schema: &str) -> Vec<(&'static str, String)> {
    vec![
        (
            SCREEN_INDEX,
            format!(
                "CREATE INDEX IF NOT EXISTS {schema}{SCREEN_INDEX} ON clinvar_reference(
                     assembly, gene_symbol, variation_id, rsid, chromosome, position_vcf, start
                 ) WHERE {}",
                pathogenic_screen_predicate("")
            ),
        ),
        (
            JOIN_INDEX,
            format!(
                "CREATE INDEX IF NOT EXISTS {schema}{JOIN_INDEX} ON clinvar_reference(
                     rsid, assembly, gene_symbol, variation_id,
                     reference_allele_vcf, alternate_allele_vcf, clinical_significance
                 )"
            ),
        ),
    ]
}

/// Build both indexes on a connection whose `main` database holds `clinvar_reference` (the importer's
/// staging file). Creating an existing index is a no-op.
pub fn create_all(conn: &Connection) -> Result<(), String> {
    for (name, sql) in create_statements("") {
        conn.execute_batch(&sql).map_err(|error| format!("ClinVar report index {name} failed: {error}"))?;
    }
    Ok(())
}

/// Names of the report indexes that `clinvar_reference` lacks in `schema` (`"main"` or `"clinvar"`).
/// Reads only the schema table: no table is scanned.
pub fn missing(conn: &Connection, schema: &str) -> Vec<&'static str> {
    [SCREEN_INDEX, JOIN_INDEX]
        .into_iter()
        .filter(|name| {
            let sql = format!("SELECT 1 FROM {schema}.sqlite_master WHERE type = 'index' AND name = ?1");
            !conn.query_row(&sql, [name], |_| Ok(true)).unwrap_or(false)
        })
        .collect()
}

static OPTIMIZING: AtomicBool = AtomicBool::new(false);

/// True while `optimize_clinvar_file` is running in this process.
pub fn optimizing() -> bool {
    OPTIMIZING.load(Ordering::SeqCst)
}

struct OptimizingGuard;

impl OptimizingGuard {
    /// `None` when another optimization already runs.
    fn claim() -> Option<Self> {
        OPTIMIZING.compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst).ok().map(|_| Self)
    }
}

impl Drop for OptimizingGuard {
    fn drop(&mut self) {
        OPTIMIZING.store(false, Ordering::SeqCst);
    }
}

/// What `optimize_clinvar_file` did.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Optimization {
    /// No ClinVar file, or no `clinvar_reference` table in it. Nothing to do.
    NotApplicable,
    /// Both indexes were already there.
    AlreadyDone,
    /// Another optimization is running in this process.
    Busy,
    /// Not enough free disk space; nothing was written.
    NoRoom { needed_bytes: u64, free_bytes: u64 },
    /// These indexes were built, with the milliseconds each took.
    Built(Vec<(&'static str, u64)>),
}

/// Free space needed to add both indexes to a file of `file_bytes`: the join index is about an eighth of the
/// file and the screen index far less; double that for SQLite's temporary sort space, plus a fixed margin.
pub fn space_needed(file_bytes: u64) -> u64 {
    (file_bytes / 8).saturating_mul(2).saturating_add(256 * 1024 * 1024)
}

/// Add the missing report indexes to an existing `clinvar.db` (`path`). `on_step` is called before each index
/// with a plain sentence for the progress card. `free_bytes` is the free space on that volume (`None` when
/// unknown, which does not block). Safe to run again after an interruption.
pub fn optimize_clinvar_file(
    path: &Path,
    free_bytes: Option<u64>,
    mut on_step: impl FnMut(&str),
) -> Result<Optimization, String> {
    let Ok(meta) = std::fs::metadata(path) else {
        return Ok(Optimization::NotApplicable);
    };
    let Some(_claim) = OptimizingGuard::claim() else {
        return Ok(Optimization::Busy);
    };
    // Look first without write access: a file that already has both indexes is never opened for writing, so
    // its modified time (part of the saved-report key) does not move at every start.
    let todo = {
        let probe = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
            .map_err(|error| format!("Open the ClinVar file to check it: {error}"))?;
        probe.busy_timeout(Duration::from_secs(8)).ok();
        let has_table = probe
            .query_row(
                "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'clinvar_reference'",
                [],
                |_| Ok(true),
            )
            .unwrap_or(false);
        if !has_table {
            return Ok(Optimization::NotApplicable);
        }
        missing(&probe, "main")
    };
    if todo.is_empty() {
        return Ok(Optimization::AlreadyDone);
    }
    let needed = space_needed(meta.len());
    if let Some(free) = free_bytes
        && free < needed
    {
        return Ok(Optimization::NoRoom { needed_bytes: needed, free_bytes: free });
    }
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|error| format!("Open the ClinVar file to optimize it: {error}"))?;
    conn.busy_timeout(Duration::from_secs(8)).ok();
    conn.execute_batch("PRAGMA temp_store = FILE; PRAGMA cache_size = -200000;").ok();
    let mut built = Vec::new();
    for (name, sql) in create_statements("") {
        if !todo.contains(&name) {
            continue;
        }
        on_step(OPTIMIZING_STATUS);
        let started = Instant::now();
        conn.execute_batch(&sql).map_err(|error| format!("ClinVar report index {name} failed: {error}"))?;
        built.push((name, u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX)));
    }
    // Leave the file without a large write-ahead log so its identity is stable for the saved-report key.
    conn.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(())).ok();
    Ok(Optimization::Built(built))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;

    /// `optimize_clinvar_file` claims a process-wide flag, so the tests that run it take turns.
    static SERIAL: Mutex<()> = Mutex::new(());

    fn clinvar_conn() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE clinvar_reference (
                 rsid TEXT NOT NULL, variation_id TEXT NOT NULL DEFAULT '', gene_symbol TEXT NOT NULL DEFAULT '',
                 clinical_significance TEXT NOT NULL DEFAULT '', review_status TEXT NOT NULL DEFAULT '',
                 origin_simple TEXT NOT NULL DEFAULT '', assembly TEXT NOT NULL DEFAULT '',
                 chromosome TEXT, start INTEGER, position_vcf INTEGER,
                 reference_allele_vcf TEXT NOT NULL DEFAULT '', alternate_allele_vcf TEXT NOT NULL DEFAULT ''
             );",
        )
        .unwrap();
        conn
    }

    #[test]
    fn both_indexes_are_built_once_and_reported_missing_until_then() {
        let conn = clinvar_conn();
        assert_eq!(missing(&conn, "main"), vec![SCREEN_INDEX, JOIN_INDEX]);
        create_all(&conn).unwrap();
        assert!(missing(&conn, "main").is_empty());
        // Idempotent.
        create_all(&conn).unwrap();
        assert!(missing(&conn, "main").is_empty());
    }

    #[test]
    fn the_partial_index_predicate_is_built_from_the_one_shared_function() {
        let (_, sql) = &create_statements("")[0];
        assert!(sql.contains(&pathogenic_screen_predicate("")));
        assert!(pathogenic_screen_predicate("c.").contains("c.review_status NOT LIKE '%no assertion%'"));
    }

    #[test]
    fn optimizing_an_existing_file_adds_the_indexes_and_a_second_run_does_nothing() {
        let _turn = SERIAL.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let dir = std::env::temp_dir().join(format!("gc-report-indexes-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("clinvar.db");
        let _ = std::fs::remove_file(&path);
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(
                "CREATE TABLE clinvar_reference (
                     rsid TEXT NOT NULL, variation_id TEXT NOT NULL DEFAULT '', gene_symbol TEXT NOT NULL DEFAULT '',
                     clinical_significance TEXT NOT NULL DEFAULT '', review_status TEXT NOT NULL DEFAULT '',
                     origin_simple TEXT NOT NULL DEFAULT '', assembly TEXT NOT NULL DEFAULT '',
                     chromosome TEXT, start INTEGER, position_vcf INTEGER,
                     reference_allele_vcf TEXT NOT NULL DEFAULT '', alternate_allele_vcf TEXT NOT NULL DEFAULT ''
                 );",
            )
            .unwrap();
        }
        let mut steps = Vec::new();
        let first = optimize_clinvar_file(&path, None, |line| steps.push(line.to_string())).unwrap();
        assert!(matches!(&first, Optimization::Built(built) if built.len() == 2), "{first:?}");
        assert_eq!(steps.len(), 2);
        assert!(steps.iter().all(|line| line == OPTIMIZING_STATUS));
        assert!(!optimizing(), "the flag clears when the step ends");
        let second = optimize_clinvar_file(&path, None, |_| panic!("nothing left to build")).unwrap();
        assert_eq!(second, Optimization::AlreadyDone);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_missing_file_or_table_is_not_applicable_and_a_full_disk_writes_nothing() {
        let _turn = SERIAL.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let dir = std::env::temp_dir().join(format!("gc-report-indexes-none-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(
            optimize_clinvar_file(&dir.join("absent.db"), None, |_| {}).unwrap(),
            Optimization::NotApplicable
        );
        let path = dir.join("other.db");
        Connection::open(&path).unwrap().execute_batch("CREATE TABLE unrelated (x INTEGER);").unwrap();
        assert_eq!(optimize_clinvar_file(&path, None, |_| {}).unwrap(), Optimization::NotApplicable);

        let full = dir.join("full.db");
        {
            let conn = Connection::open(&full).unwrap();
            conn.execute_batch("CREATE TABLE clinvar_reference (rsid TEXT NOT NULL);").unwrap();
        }
        let outcome = optimize_clinvar_file(&full, Some(1), |_| panic!("must not start")).unwrap();
        assert!(matches!(outcome, Optimization::NoRoom { free_bytes: 1, .. }), "{outcome:?}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_space_estimate_grows_with_the_file_and_has_a_floor() {
        assert!(space_needed(0) >= 256 * 1024 * 1024);
        assert!(space_needed(8_000_000_000) > space_needed(1_000_000_000));
    }
}
