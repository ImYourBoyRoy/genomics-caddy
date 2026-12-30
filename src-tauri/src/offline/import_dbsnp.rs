// ./src-tauri/src/offline/import_dbsnp.rs
/*
Purpose: Import NCBI dbSNP merged/withdrawn RefSNP JSON into dbsnp.db.
Responsibilities:
- Build rsid_aliases (old → current merge map + withdrawn flags).
- Capture per-RefSNP metadata (dates, build, citations, MANE ids) for future use.
- Stream large NDJSON/bz2 sources with progress events.
Key Inputs: refsnp-merged.json(.bz2), refsnp-withdrawn.json(.bz2); attached dbsnp schema.
Key Outputs: dbsnp.rsid_aliases + dbsnp.refsnp_meta rows; offline:import_progress events.
Operational Notes:
- Merged JSON is a merge-history catalog, not allele/AF data — DB size << raw JSON is expected.
- Prefer compressed .bz2 when present to avoid multi-GB uncompressed scans.
- The merged map is built in dbsnp_staging.db; each chunk and its checkpoint commit together.
  The live database is replaced only by a complete, non-empty build, and keeps its withdrawn flags.
*/

use super::compress::open_text_counted;
use crate::research::util::normalize_rsid;
use rayon::prelude::*;
use rusqlite::{Connection, ErrorCode, params};
use serde::Deserialize;
use serde_json::Value;
use std::io::BufRead;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant, UNIX_EPOCH};
use tauri::Emitter;

const MERGED_ASSET: &str = "dbsnp_merged_json";
const WITHDRAWN_ASSET: &str = "dbsnp_withdrawn_json";
const CHUNK_LINES: usize = 20_000;
const PROGRESS_EVERY: Duration = Duration::from_millis(400);

/// How far into the source file (bytes on disk) a previous run got, and what it saw.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Checkpoint {
    source_path: String,
    source_size: i64,
    source_modified: i64,
    /// Source lines whose rows are committed in staging.
    lines: i64,
    records: i64,
    rejected: i64,
}

impl Checkpoint {
    fn for_source(path: &Path) -> Result<Self, String> {
        let metadata =
            std::fs::metadata(path).map_err(|error| format!("Open dbSNP file: {error}"))?;
        let source_modified = metadata
            .modified()
            .ok()
            .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
            .map_or(0, |age| age.as_secs() as i64);
        Ok(Self {
            source_path: path.to_string_lossy().into_owned(),
            source_size: metadata.len() as i64,
            source_modified,
            lines: 0,
            records: 0,
            rejected: 0,
        })
    }

    fn same_source(&self, other: &Self) -> bool {
        self.source_path == other.source_path
            && self.source_size == other.source_size
            && self.source_modified == other.source_modified
    }
}

/// Why a merged build stopped.
enum ImportError {
    Db(rusqlite::Error),
    /// Stopped, keeping the staged rows for a later resume.
    Stop(String),
    /// The staged rows are no good: discard them.
    Unusable(String),
}

impl From<rusqlite::Error> for ImportError {
    fn from(error: rusqlite::Error) -> Self {
        Self::Db(error)
    }
}

/// Position in the (usually compressed) source file, for percent and time left.
struct SourceProgress {
    read: Arc<AtomicU64>,
    total: u64,
    started: Instant,
    start_bytes: u64,
}

impl SourceProgress {
    fn new(read: Arc<AtomicU64>, total: u64) -> Self {
        Self {
            read,
            total,
            started: Instant::now(),
            start_bytes: 0,
        }
    }

    fn bytes(&self) -> u64 {
        self.read.load(Ordering::Relaxed)
    }

    fn percent(&self) -> u64 {
        progress_percent(self.bytes(), self.total)
    }

    /// Time from here, so re-read lines do not distort speed or time left.
    fn restart(&mut self) {
        self.started = Instant::now();
        self.start_bytes = self.bytes();
    }

    fn per_second(&self, amount: i64) -> f64 {
        amount as f64 / self.started.elapsed().as_secs_f64().max(0.1)
    }

    fn eta_seconds(&self) -> Option<u64> {
        let elapsed = self.started.elapsed().as_secs_f64();
        let done = self.bytes().saturating_sub(self.start_bytes);
        if done == 0 || elapsed < 2.0 {
            return None;
        }
        let remaining = self.total.saturating_sub(self.bytes());
        Some((remaining as f64 * elapsed / done as f64) as u64)
    }
}

fn normalize_numeric_rsid(val: &str) -> Option<String> {
    let clean = val.trim().trim_start_matches("rs").trim_start_matches("RS");
    clean.parse::<u64>().ok().map(|n| format!("rs{}", n))
}

fn deserialize_rsid<'de, D>(deserializer: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Helper {
        String(String),
        Number(u64),
    }

    match Helper::deserialize(deserializer)? {
        Helper::String(s) => Ok(s),
        Helper::Number(n) => Ok(n.to_string()),
    }
}

#[derive(Deserialize)]
struct MergeRecord {
    #[serde(deserialize_with = "deserialize_rsid")]
    merged_rsid: String,
}

#[derive(Deserialize)]
struct SnapshotData {
    #[serde(default)]
    merged_into: Vec<String>,
}

#[derive(Deserialize)]
struct DbSnpRecord {
    #[serde(deserialize_with = "deserialize_rsid")]
    refsnp_id: String,
    #[serde(default)]
    create_date: Option<String>,
    #[serde(default)]
    last_update_date: Option<String>,
    #[serde(default)]
    last_update_build_id: Option<String>,
    #[serde(default)]
    dbsnp1_merges: Option<Vec<MergeRecord>>,
    #[serde(default)]
    merged_snapshot_data: Option<SnapshotData>,
    #[serde(default)]
    citations: Option<Vec<Value>>,
    #[serde(default)]
    mane_select_ids: Option<Vec<Value>>,
}

struct AliasInsert {
    rsid: String,
    merged_into: String,
    raw_refsnp_id: String,
}

struct MetaInsert {
    refsnp_id: String,
    create_date: Option<String>,
    last_update_date: Option<String>,
    last_update_build_id: Option<String>,
    citation_count: i64,
    citations_json: String,
    mane_select_ids_json: String,
}

/// `None` for a line that is not a readable RefSNP record.
fn parse_merged_line(line: &str) -> Option<(Vec<AliasInsert>, MetaInsert)> {
    let record: DbSnpRecord = serde_json::from_str(line.trim()).ok()?;
    let current = normalize_numeric_rsid(&record.refsnp_id)?;
    let mut inserts = Vec::new();

    for merge in record.dbsnp1_merges.iter().flatten() {
        if let Some(old_rsid) = normalize_numeric_rsid(&merge.merged_rsid) {
            inserts.push(AliasInsert {
                rsid: old_rsid,
                merged_into: current.clone(),
                raw_refsnp_id: current.clone(),
            });
        }
    }

    if let Some(snapshot) = &record.merged_snapshot_data {
        for to_rsid in snapshot
            .merged_into
            .iter()
            .filter_map(|value| normalize_numeric_rsid(value))
        {
            inserts.push(AliasInsert {
                rsid: current.clone(),
                merged_into: to_rsid.clone(),
                raw_refsnp_id: to_rsid,
            });
        }
    }

    let citations = record.citations.unwrap_or_default();
    let mane = record.mane_select_ids.unwrap_or_default();
    let meta = MetaInsert {
        refsnp_id: current,
        create_date: record.create_date,
        last_update_date: record.last_update_date,
        last_update_build_id: record.last_update_build_id,
        citation_count: citations.len() as i64,
        citations_json: serde_json::to_string(&citations).unwrap_or_else(|_| "[]".into()),
        mane_select_ids_json: serde_json::to_string(&mane).unwrap_or_else(|_| "[]".into()),
    };

    Some((inserts, meta))
}

/// RefSNP ids named by one withdrawn NDJSON line; empty when the line is unreadable.
fn withdrawn_ids(line: &str) -> Vec<String> {
    fn scalar(value: &Value) -> Option<String> {
        value
            .as_str()
            .map(String::from)
            .or_else(|| value.as_u64().map(|n| n.to_string()))
    }

    let Ok(value) = serde_json::from_str::<Value>(line) else {
        return Vec::new();
    };
    // NCBI withdrawn NDJSON: one object per line with refsnp_id (not a key map).
    let ids: Vec<String> = match &value {
        Value::Object(map) => map.get("refsnp_id").and_then(scalar).into_iter().collect(),
        Value::Array(items) => items
            .iter()
            .filter_map(|item| scalar(item).or_else(|| item.get("refsnp_id").and_then(scalar)))
            .collect(),
        other => scalar(other).into_iter().collect(),
    };
    ids.iter()
        .filter_map(|id| normalize_rsid(id).or_else(|| normalize_numeric_rsid(id)))
        .collect()
}

/// A source with more than 1 unreadable line in 100 is not used.
fn check_reject_rate(records: i64, rejected: i64) -> Result<(), String> {
    let total = records + rejected;
    if rejected * 100 > total {
        return Err(format!(
            "{rejected} of {total} dbSNP lines could not be read, so the file was not used and the installed data was left as it is. Delete the downloaded file and download it again."
        ));
    }
    Ok(())
}

fn create_dbsnp_staging_schema(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS rsid_aliases (
            rsid TEXT PRIMARY KEY,
            merged_into TEXT,
            withdrawn INTEGER NOT NULL DEFAULT 0,
            source TEXT NOT NULL DEFAULT 'dbsnp',
            raw_refsnp_id TEXT
        );
        CREATE TABLE IF NOT EXISTS refsnp_meta (
            refsnp_id TEXT PRIMARY KEY,
            create_date TEXT,
            last_update_date TEXT,
            last_update_build_id TEXT,
            citation_count INTEGER NOT NULL DEFAULT 0,
            citations_json TEXT NOT NULL DEFAULT '[]',
            mane_select_ids_json TEXT NOT NULL DEFAULT '[]'
        );
        CREATE TABLE IF NOT EXISTS staging_checkpoint (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            source_path TEXT NOT NULL,
            source_size INTEGER NOT NULL,
            source_modified INTEGER NOT NULL,
            lines INTEGER NOT NULL,
            records INTEGER NOT NULL,
            rejected INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_rsid_aliases_merged_into ON rsid_aliases(merged_into);
        CREATE INDEX IF NOT EXISTS idx_rsid_aliases_withdrawn ON rsid_aliases(withdrawn);
        CREATE INDEX IF NOT EXISTS idx_rsid_aliases_source ON rsid_aliases(source);
        ",
    )
}

fn read_checkpoint(staging: &Connection) -> Option<Checkpoint> {
    staging
        .query_row(
            "SELECT source_path, source_size, source_modified, lines, records, rejected
             FROM staging_checkpoint WHERE id = 1",
            [],
            |row| {
                Ok(Checkpoint {
                    source_path: row.get(0)?,
                    source_size: row.get(1)?,
                    source_modified: row.get(2)?,
                    lines: row.get(3)?,
                    records: row.get(4)?,
                    rejected: row.get(5)?,
                })
            },
        )
        .ok()
}

fn save_checkpoint(staging: &Connection, checkpoint: &Checkpoint) -> rusqlite::Result<()> {
    staging.execute(
        "INSERT OR REPLACE INTO staging_checkpoint
            (id, source_path, source_size, source_modified, lines, records, rejected)
         VALUES (1, ?, ?, ?, ?, ?, ?)",
        params![
            checkpoint.source_path,
            checkpoint.source_size,
            checkpoint.source_modified,
            checkpoint.lines,
            checkpoint.records,
            checkpoint.rejected
        ],
    )?;
    Ok(())
}

fn sibling(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(suffix);
    PathBuf::from(name)
}

fn remove_if_present(path: &Path) -> std::io::Result<()> {
    match std::fs::remove_file(path) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

fn is_damaged(error: &rusqlite::Error) -> bool {
    matches!(
        error.sqlite_error_code(),
        Some(ErrorCode::DatabaseCorrupt | ErrorCode::NotADatabase)
    )
}

fn discard_staging(staging_path: &Path) -> Result<(), String> {
    for suffix in ["", "-wal", "-shm", "-journal"] {
        remove_if_present(&sibling(staging_path, suffix))
            .map_err(|error| format!("Remove dbSNP staging database: {error}"))?;
    }
    // Left by versions that kept the checkpoint beside the database.
    let _ = std::fs::remove_file(staging_path.with_extension("checkpoint.json"));
    Ok(())
}

fn open_staging_db(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    // WAL with NORMAL survives the app being closed mid-write.
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA cache_size = 100000;",
    )?;
    create_dbsnp_staging_schema(&conn)?;
    Ok(conn)
}

/// The staging database to write into, and where to start. Staging that cannot be
/// opened, has no checkpoint or belongs to another source file is discarded.
fn open_staging(
    staging_path: &Path,
    fresh: Checkpoint,
) -> Result<(Connection, Checkpoint), String> {
    if staging_path.is_file()
        && let Ok(conn) = open_staging_db(staging_path)
        && let Some(saved) = read_checkpoint(&conn)
        && saved.same_source(&fresh)
    {
        return Ok((conn, saved));
    }
    discard_staging(staging_path)?;
    let conn = open_staging_db(staging_path)
        .map_err(|error| format!("Create dbSNP staging database: {error}"))?;
    Ok((conn, fresh))
}

fn emit_import_progress(
    app: Option<&tauri::AppHandle>,
    asset_id: &str,
    count: i64,
    percent: u64,
    speed: f64,
    eta_seconds: Option<u64>,
    message: String,
) {
    let Some(handle) = app else { return };
    let _ = handle.emit(
        "offline:import_progress",
        serde_json::json!({
            "asset_id": asset_id,
            "rows_processed": count,
            "percent": percent,
            "rows_per_second": speed as u64,
            "eta_seconds": eta_seconds,
            "message": message
        }),
    );
}

fn progress_percent(bytes_processed: u64, total_bytes: u64) -> u64 {
    if total_bytes == 0 {
        return 0;
    }
    ((bytes_processed as f64 / total_bytes as f64) * 100.0)
        .floor()
        .clamp(0.0, 99.0) as u64
}

/// Prefer compressed source when both uncompressed JSON and .bz2 exist.
pub fn prefer_compressed_dbsnp_path(path: &Path) -> PathBuf {
    if path
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("bz2") || e.eq_ignore_ascii_case("gz"))
    {
        return path.to_path_buf();
    }
    let bz2 = PathBuf::from(format!("{}.bz2", path.display()));
    if bz2.is_file() {
        return bz2;
    }
    path.to_path_buf()
}

/// Insert one chunk and its checkpoint in a single transaction, so a resume
/// starts exactly after the last committed line.
fn commit_chunk(
    staging: &Connection,
    checkpoint: &mut Checkpoint,
    chunk: &[String],
) -> rusqlite::Result<()> {
    let parsed: Vec<Option<(Vec<AliasInsert>, MetaInsert)>> = chunk
        .par_iter()
        .map(|line| parse_merged_line(line))
        .collect();

    let tx = staging.unchecked_transaction()?;
    {
        let mut alias = tx.prepare_cached(
            "INSERT OR REPLACE INTO rsid_aliases (rsid, merged_into, withdrawn, source, raw_refsnp_id)
             VALUES (?, ?, 0, 'dbsnp_merged', ?)",
        )?;
        let mut meta = tx.prepare_cached(
            "INSERT OR REPLACE INTO refsnp_meta (
                refsnp_id, create_date, last_update_date, last_update_build_id,
                citation_count, citations_json, mane_select_ids_json
             ) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )?;
        for line in parsed {
            let Some((aliases, record)) = line else {
                checkpoint.rejected += 1;
                continue;
            };
            checkpoint.records += 1;
            for row in aliases {
                alias.execute(params![row.rsid, row.merged_into, row.raw_refsnp_id])?;
            }
            meta.execute(params![
                record.refsnp_id,
                record.create_date,
                record.last_update_date,
                record.last_update_build_id,
                record.citation_count,
                record.citations_json,
                record.mane_select_ids_json
            ])?;
        }
    }
    save_checkpoint(&tx, checkpoint)?;
    tx.commit()
}

/// Read the source into staging, continuing after the checkpoint.
fn stream_merged(
    staging: &Connection,
    path: &Path,
    checkpoint: &mut Checkpoint,
    app: Option<&tauri::AppHandle>,
    chunk_lines: usize,
    cancelled: &dyn Fn(u64) -> bool,
) -> Result<(), ImportError> {
    let (reader, read) = open_text_counted(path).map_err(ImportError::Stop)?;
    let mut progress = SourceProgress::new(read, checkpoint.source_size as u64);
    let skip = checkpoint.lines;
    let records_before = checkpoint.records;
    let mut lines = 0i64;
    let mut chunk = Vec::with_capacity(chunk_lines);
    let mut last_emit = Instant::now();

    if skip > 0 {
        emit_import_progress(
            app,
            MERGED_ASSET,
            checkpoint.records,
            0,
            0.0,
            None,
            "Resuming dbSNP merge: re-reading the part already imported…".to_string(),
        );
    }

    for line in reader.lines() {
        if cancelled(lines as u64) {
            emit_import_progress(
                app,
                MERGED_ASSET,
                checkpoint.records,
                progress.percent(),
                0.0,
                None,
                format!(
                    "Paused — progress saved at line {}. Re-sync to resume.",
                    checkpoint.lines
                ),
            );
            return Err(ImportError::Stop(
                "dbSNP merge import cancelled — progress saved; Re-sync to resume.".into(),
            ));
        }
        let line =
            line.map_err(|error| ImportError::Stop(format!("Read dbSNP merged file: {error}")))?;
        lines += 1;

        if lines <= skip {
            if lines == skip {
                progress.restart();
            } else if last_emit.elapsed() >= PROGRESS_EVERY {
                last_emit = Instant::now();
                let percent = progress.percent();
                emit_import_progress(
                    app,
                    MERGED_ASSET,
                    checkpoint.records,
                    percent,
                    0.0,
                    None,
                    format!(
                        "Resuming dbSNP merge: re-reading what is already imported ({percent}%)…"
                    ),
                );
            }
            continue;
        }

        if !line.trim().is_empty() {
            chunk.push(line);
        }
        if chunk.len() >= chunk_lines {
            checkpoint.lines = lines;
            commit_chunk(staging, checkpoint, &chunk)?;
            chunk.clear();
            let percent = progress.percent();
            let speed = progress.per_second(checkpoint.records - records_before);
            emit_import_progress(
                app,
                MERGED_ASSET,
                checkpoint.records,
                percent,
                speed,
                progress.eta_seconds(),
                format!(
                    "Importing dbSNP merge map: {percent}% · {} records ({speed:.0}/s)",
                    checkpoint.records
                ),
            );
        }
    }

    checkpoint.lines = lines.max(skip);
    commit_chunk(staging, checkpoint, &chunk)?;
    Ok(())
}

/// Carry the live database's withdrawn flags into the new merge map.
fn preserve_withdrawn(staging: &Connection, live_path: &Path) -> rusqlite::Result<()> {
    fn copy(staging: &Connection, live_path: &Path) -> rusqlite::Result<()> {
        staging.execute(
            "ATTACH DATABASE ?1 AS live",
            params![live_path.to_string_lossy()],
        )?;
        let has_table: bool = staging.query_row(
            "SELECT EXISTS(SELECT 1 FROM live.sqlite_master WHERE type = 'table' AND name = 'rsid_aliases')",
            [],
            |row| row.get(0),
        )?;
        if has_table {
            staging.execute(
                "INSERT INTO main.rsid_aliases (rsid, merged_into, withdrawn, source)
                 SELECT rsid, NULL, 1, 'dbsnp_withdrawn' FROM live.rsid_aliases WHERE withdrawn = 1
                 ON CONFLICT(rsid) DO UPDATE SET withdrawn = 1, source = 'dbsnp_withdrawn'",
                [],
            )?;
        }
        Ok(())
    }

    if !live_path.is_file() {
        return Ok(());
    }
    let copied = copy(staging, live_path);
    // Fails harmlessly when the attach itself failed.
    let _ = staging.execute_batch("DETACH DATABASE live");
    match copied {
        // A damaged live database is about to be replaced anyway.
        Err(error) if is_damaged(&error) => Ok(()),
        other => other,
    }
}

/// Fill and check staging, leaving it as one self-contained file. Returns the merge count.
fn build_staging(
    staging: &Connection,
    live_path: &Path,
    checkpoint: &mut Checkpoint,
    app: Option<&tauri::AppHandle>,
    chunk_lines: usize,
    cancelled: &dyn Fn(u64) -> bool,
) -> Result<i64, ImportError> {
    let source = PathBuf::from(&checkpoint.source_path);
    let resumed = checkpoint.lines > 0;
    stream_merged(staging, &source, checkpoint, app, chunk_lines, cancelled)?;

    check_reject_rate(checkpoint.records, checkpoint.rejected).map_err(ImportError::Unusable)?;
    let aliases: i64 = staging.query_row(
        "SELECT COUNT(*) FROM rsid_aliases WHERE merged_into IS NOT NULL",
        [],
        |row| row.get(0),
    )?;
    if aliases == 0 {
        return Err(ImportError::Unusable(
            "The dbSNP merged file held no merge records, so the installed database was left as it is."
                .to_string(),
        ));
    }

    emit_import_progress(
        app,
        MERGED_ASSET,
        aliases,
        99,
        0.0,
        None,
        "Saving the dbSNP merge map…".to_string(),
    );
    // Only a build that was interrupted can hold damaged pages.
    if resumed {
        let verdict: String = staging.query_row("PRAGMA quick_check(1)", [], |row| row.get(0))?;
        if verdict != "ok" {
            return Err(ImportError::Unusable(
                "The half-built dbSNP database was damaged, so it was removed. Try again to rebuild it."
                    .to_string(),
            ));
        }
    }
    preserve_withdrawn(staging, live_path)?;
    staging.execute_batch(
        "PRAGMA wal_checkpoint(TRUNCATE);
         PRAGMA journal_mode = DELETE;",
    )?;
    Ok(aliases)
}

fn attached_dbsnp_path(conn: &Connection) -> Result<PathBuf, String> {
    conn.query_row(
        "SELECT file FROM pragma_database_list() WHERE name = 'dbsnp'",
        [],
        |row| row.get::<_, String>(0),
    )
    .map(PathBuf::from)
    .map_err(|error| format!("Query dbsnp.db path: {error}"))
}

fn attach_dbsnp(conn: &Connection, live_path: &Path) -> Result<(), String> {
    conn.execute(
        "ATTACH DATABASE ?1 AS dbsnp",
        params![live_path.to_string_lossy()],
    )
    .and_then(|_| conn.execute_batch("PRAGMA dbsnp.journal_mode = WAL"))
    .map_err(|error| format!("Re-attach dbsnp failed: {error}"))
}

fn replace_database_file(staging_path: &Path, live_path: &Path) -> std::io::Result<()> {
    // The old database's sidecars must not be applied to the new file.
    for suffix in ["-wal", "-shm", "-journal"] {
        remove_if_present(&sibling(live_path, suffix))?;
    }
    std::fs::rename(staging_path, live_path)
}

/// Copy staging's rows into the live database in one transaction.
fn copy_into_live(conn: &Connection, staging_path: &Path) -> Result<(), String> {
    fn copy(conn: &Connection) -> rusqlite::Result<()> {
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(
            "DELETE FROM dbsnp.rsid_aliases;
             INSERT INTO dbsnp.rsid_aliases (rsid, merged_into, withdrawn, source, raw_refsnp_id)
                SELECT rsid, merged_into, withdrawn, source, raw_refsnp_id FROM dbsnp_new.rsid_aliases;
             DELETE FROM dbsnp.refsnp_meta;
             INSERT INTO dbsnp.refsnp_meta (
                refsnp_id, create_date, last_update_date, last_update_build_id,
                citation_count, citations_json, mane_select_ids_json)
                SELECT refsnp_id, create_date, last_update_date, last_update_build_id,
                       citation_count, citations_json, mane_select_ids_json
                FROM dbsnp_new.refsnp_meta;",
        )?;
        tx.commit()
    }

    conn.execute(
        "ATTACH DATABASE ?1 AS dbsnp_new",
        params![staging_path.to_string_lossy()],
    )
    .map_err(|error| format!("Open the new dbSNP database: {error}"))?;
    let copied = copy(conn);
    let _ = conn.execute_batch("DETACH DATABASE dbsnp_new");
    copied.map_err(|error| format!("Install the new dbSNP database: {error}"))
}

/// Put the finished staging database in place of `dbsnp.db`. The file is renamed
/// over it when nothing else holds it; otherwise (an open handle on Windows, or a
/// reader keeping the write-ahead log busy) its rows are copied in instead.
fn install_staging(conn: &Connection, staging_path: &Path, live_path: &Path) -> Result<(), String> {
    let log_empty = match conn.query_row("PRAGMA dbsnp.wal_checkpoint(TRUNCATE)", [], |row| {
        row.get::<_, i64>(0)
    }) {
        Ok(busy) => busy == 0,
        // A damaged database has nothing worth keeping.
        Err(error) => is_damaged(&error),
    };
    if log_empty && conn.execute_batch("DETACH DATABASE dbsnp").is_ok() {
        let swapped = replace_database_file(staging_path, live_path);
        attach_dbsnp(conn, live_path)?;
        match swapped {
            Ok(()) => return Ok(()),
            Err(error) => crate::app_log::log(
                "DBSNP_IMPORT",
                &format!("file swap refused ({error}); copying rows instead"),
            ),
        }
    }
    copy_into_live(conn, staging_path)
}

/// Import the merge map. Returns the number of merge mappings now installed.
pub fn import_dbsnp_merged(
    conn: &Connection,
    path: &Path,
    app: Option<&tauri::AppHandle>,
) -> Result<u64, String> {
    import_merged_with(conn, path, app, CHUNK_LINES, &|_| {
        crate::offline::sync::is_offline_import_cancelled()
    })
}

/// `cancelled` receives the number of source lines read so far.
fn import_merged_with(
    conn: &Connection,
    path: &Path,
    app: Option<&tauri::AppHandle>,
    chunk_lines: usize,
    cancelled: &dyn Fn(u64) -> bool,
) -> Result<u64, String> {
    let path = prefer_compressed_dbsnp_path(path);
    let dbsnp_path = attached_dbsnp_path(conn)?;
    let staging_path = dbsnp_path.with_file_name("dbsnp_staging.db");
    let (staging, mut checkpoint) = open_staging(&staging_path, Checkpoint::for_source(&path)?)?;

    let built = build_staging(
        &staging,
        &dbsnp_path,
        &mut checkpoint,
        app,
        chunk_lines,
        cancelled,
    );
    drop(staging);
    let aliases = match built {
        Ok(aliases) => aliases,
        Err(ImportError::Stop(message)) => return Err(message),
        Err(ImportError::Unusable(message)) => {
            discard_staging(&staging_path)?;
            return Err(message);
        }
        Err(ImportError::Db(error)) if is_damaged(&error) => {
            discard_staging(&staging_path)?;
            return Err(format!(
                "The half-built dbSNP database was damaged, so it was removed. Try again to rebuild it. ({error})"
            ));
        }
        Err(ImportError::Db(error)) => return Err(format!("dbSNP merge import: {error}")),
    };

    install_staging(conn, &staging_path, &dbsnp_path)?;
    let _ = conn.execute_batch("DROP TABLE IF EXISTS dbsnp.staging_checkpoint");
    // Installed: a leftover that cannot be removed now is discarded by the next import.
    let _ = discard_staging(&staging_path);

    emit_import_progress(
        app,
        MERGED_ASSET,
        aliases,
        100,
        0.0,
        None,
        format!("dbSNP merge import complete · {aliases} merge mappings"),
    );
    crate::offline::discovery_export::invalidate_discovery_cache();
    Ok(aliases as u64)
}

/// Mark withdrawn RefSNPs. Returns the number of records in this file.
pub fn import_dbsnp_withdrawn(
    conn: &Connection,
    path: &Path,
    app: Option<&tauri::AppHandle>,
) -> Result<u64, String> {
    import_withdrawn_with(conn, path, app, &|_| {
        crate::offline::sync::is_offline_import_cancelled()
    })
}

fn import_withdrawn_with(
    conn: &Connection,
    path: &Path,
    app: Option<&tauri::AppHandle>,
    cancelled: &dyn Fn(u64) -> bool,
) -> Result<u64, String> {
    let path = prefer_compressed_dbsnp_path(path);
    let total_bytes = std::fs::metadata(&path).map_or(0, |m| m.len());
    let (reader, read) =
        open_text_counted(&path).map_err(|error| format!("Open dbSNP withdrawn: {error}"))?;
    let failed = |error: rusqlite::Error| format!("dbSNP withdrawn import: {error}");

    // Ensure schema exists on the live attached DB (merged import may have created it).
    // The live database stays in WAL: closing mid-import must only roll back.
    conn.execute_batch(
        "
        PRAGMA dbsnp.journal_mode = WAL;
        PRAGMA dbsnp.synchronous = NORMAL;
        PRAGMA dbsnp.cache_size = 100000;
        CREATE TABLE IF NOT EXISTS dbsnp.rsid_aliases (
            rsid TEXT PRIMARY KEY,
            merged_into TEXT,
            withdrawn INTEGER NOT NULL DEFAULT 0,
            source TEXT NOT NULL DEFAULT 'dbsnp',
            raw_refsnp_id TEXT
        );
        CREATE TABLE IF NOT EXISTS dbsnp.refsnp_meta (
            refsnp_id TEXT PRIMARY KEY,
            create_date TEXT,
            last_update_date TEXT,
            last_update_build_id TEXT,
            citation_count INTEGER NOT NULL DEFAULT 0,
            citations_json TEXT NOT NULL DEFAULT '[]',
            mane_select_ids_json TEXT NOT NULL DEFAULT '[]'
        );
        CREATE INDEX IF NOT EXISTS dbsnp.idx_rsid_aliases_merged_into ON rsid_aliases(merged_into);
        CREATE INDEX IF NOT EXISTS dbsnp.idx_rsid_aliases_withdrawn ON rsid_aliases(withdrawn);
        ",
    )
    .map_err(failed)?;

    let mut progress = SourceProgress::new(read, total_bytes);
    progress.restart();
    let tx = conn.unchecked_transaction().map_err(failed)?;
    let mut records = 0i64;
    let mut rejected = 0i64;
    let mut count = 0i64;
    let mut last_emit = Instant::now();
    {
        let mut flag = tx
            .prepare_cached(
                "INSERT INTO dbsnp.rsid_aliases (rsid, merged_into, withdrawn, source)
                 VALUES (?, NULL, 1, 'dbsnp_withdrawn')
                 ON CONFLICT(rsid) DO UPDATE SET
                    withdrawn = 1,
                    source = 'dbsnp_withdrawn'",
            )
            .map_err(failed)?;

        for (lines, line) in reader.lines().enumerate() {
            if cancelled(lines as u64) {
                return Err("dbSNP withdrawn import cancelled by user.".into());
            }
            let line = line.map_err(|error| format!("Read dbSNP withdrawn file: {error}"))?;
            if line.trim().is_empty() {
                continue;
            }
            let ids = withdrawn_ids(line.trim());
            if ids.is_empty() {
                rejected += 1;
                continue;
            }
            records += 1;
            for rsid in ids {
                flag.execute(params![rsid]).map_err(failed)?;
                count += 1;
            }

            if last_emit.elapsed() >= PROGRESS_EVERY {
                last_emit = Instant::now();
                let speed = progress.per_second(count);
                let percent = progress.percent();
                emit_import_progress(
                    app,
                    WITHDRAWN_ASSET,
                    count,
                    percent,
                    speed,
                    progress.eta_seconds(),
                    format!("Importing dbSNP withdrawn: {percent}% · {count} rows ({speed:.0}/s)"),
                );
            }
        }
    }

    // Returning before the commit rolls every flag back.
    check_reject_rate(records, rejected)?;
    if count == 0 {
        return Err("The dbSNP withdrawn file held no records, so nothing was changed.".into());
    }
    tx.commit().map_err(failed)?;
    emit_import_progress(
        app,
        WITHDRAWN_ASSET,
        count,
        100,
        0.0,
        None,
        format!("dbSNP withdrawn import complete · {count} rows marked withdrawn"),
    );
    crate::offline::discovery_export::invalidate_discovery_cache();
    Ok(count as u64)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    const MERGED: [&str; 2] = [
        r#"{"refsnp_id":"100","merged_snapshot_data":{"merged_into":["200"]}}"#,
        r#"{"refsnp_id":"300","dbsnp1_merges":[{"merged_rsid":"301"}]}"#,
    ];
    const WITHDRAWN: [&str; 2] = [r#"{"refsnp_id":"400"}"#, r#"{"refsnp_id":"100"}"#];

    fn fixture_dir(label: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("dna_tools_dbsnp_{label}_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("create dbSNP fixture directory");
        dir
    }

    fn write_bz2(dir: &Path, name: &str, lines: &[&str]) -> PathBuf {
        let path = dir.join(name);
        let file = std::fs::File::create(&path).expect("create fixture");
        let mut encoder = bzip2::write::BzEncoder::new(file, bzip2::Compression::default());
        for line in lines {
            writeln!(encoder, "{line}").expect("write fixture line");
        }
        encoder.finish().expect("finish fixture");
        path
    }

    fn open(dir: &Path) -> Connection {
        let conn = Connection::open_in_memory().expect("open test connection");
        attach_dbsnp(&conn, &dir.join("dbsnp.db")).expect("attach dbSNP fixture database");
        conn
    }

    /// `(rsid, merged_into, withdrawn)` in rsid order.
    fn rows(conn: &Connection) -> Vec<(String, Option<String>, i64)> {
        // Before the first finished import the installed database has no table yet.
        let installed: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM dbsnp.sqlite_master WHERE name = 'rsid_aliases'",
                [],
                |row| row.get(0),
            )
            .expect("read schema");
        if installed == 0 {
            return Vec::new();
        }
        let mut statement = conn
            .prepare("SELECT rsid, merged_into, withdrawn FROM dbsnp.rsid_aliases ORDER BY rsid")
            .expect("prepare");
        statement
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
            .expect("query")
            .collect::<Result<_, _>>()
            .expect("read rows")
    }

    fn row(rsid: &str, merged_into: Option<&str>, withdrawn: i64) -> (String, Option<String>, i64) {
        (rsid.to_string(), merged_into.map(str::to_string), withdrawn)
    }

    fn merge(conn: &Connection, path: &Path) -> Result<u64, String> {
        import_merged_with(conn, path, None, CHUNK_LINES, &|_| false)
    }

    fn withdraw(conn: &Connection, path: &Path) -> Result<u64, String> {
        import_withdrawn_with(conn, path, None, &|_| false)
    }

    #[test]
    fn merged_then_withdrawn_each_report_their_own_rows() {
        let dir = fixture_dir("both");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        let withdrawn = write_bz2(&dir, "withdrawn.json.bz2", &WITHDRAWN);

        assert_eq!(merge(&conn, &merged), Ok(2));
        assert_eq!(withdraw(&conn, &withdrawn), Ok(2));
        assert_eq!(
            rows(&conn),
            [
                row("rs100", Some("rs200"), 1),
                row("rs301", Some("rs300"), 0),
                row("rs400", None, 1),
            ]
        );
        assert!(!dir.join("dbsnp_staging.db").exists());

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn importing_merged_again_keeps_the_withdrawn_flags() {
        let dir = fixture_dir("reimport");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        let withdrawn = write_bz2(&dir, "withdrawn.json.bz2", &WITHDRAWN);

        withdraw(&conn, &withdrawn).expect("withdrawn import");
        assert_eq!(merge(&conn, &merged), Ok(2));
        assert_eq!(
            rows(&conn),
            [
                row("rs100", Some("rs200"), 1),
                row("rs301", Some("rs300"), 0),
                row("rs400", None, 1),
            ]
        );

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn a_source_with_no_rows_or_mostly_unreadable_lines_changes_nothing() {
        let dir = fixture_dir("unusable");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        merge(&conn, &merged).expect("seed merge map");
        let before = rows(&conn);

        let no_merges = write_bz2(&dir, "empty.json.bz2", &[r#"{"refsnp_id":"1"}"#]);
        assert!(merge(&conn, &no_merges).is_err());
        let unreadable = write_bz2(&dir, "bad.json.bz2", &[MERGED[0], "not json"]);
        assert!(merge(&conn, &unreadable).is_err());
        let blank = write_bz2(&dir, "blank.json.bz2", &[]);
        assert!(withdraw(&conn, &blank).is_err());
        let partly_bad = write_bz2(&dir, "partly.json.bz2", &[WITHDRAWN[0], "not json"]);
        assert!(withdraw(&conn, &partly_bad).is_err());

        assert_eq!(rows(&conn), before);
        assert!(!dir.join("dbsnp_staging.db").exists());

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn a_cancelled_merge_resumes_after_the_last_committed_line() {
        let dir = fixture_dir("resume");
        let conn = open(&dir);
        let lines: Vec<String> = (1..=5)
            .map(|n| {
                format!(
                    r#"{{"refsnp_id":"{n}00","merged_snapshot_data":{{"merged_into":["{n}01"]}}}}"#
                )
            })
            .collect();
        let lines: Vec<&str> = lines.iter().map(String::as_str).collect();
        let merged = write_bz2(&dir, "merged.json.bz2", &lines);
        let staged_lines = || {
            let staging = Connection::open(dir.join("dbsnp_staging.db")).expect("open staging");
            read_checkpoint(&staging).expect("checkpoint").lines
        };

        // Two lines are committed, the third is read but not yet written.
        let stopped = import_merged_with(&conn, &merged, None, 2, &|read| read == 3);
        assert!(stopped.is_err_and(|message| message.contains("cancelled")));
        assert_eq!(staged_lines(), 2);
        assert!(rows(&conn).is_empty());

        // Cancelling while the committed lines are re-read must not move the checkpoint back.
        assert!(import_merged_with(&conn, &merged, None, 2, &|read| read == 1).is_err());
        assert_eq!(staged_lines(), 2);

        assert_eq!(
            import_merged_with(&conn, &merged, None, 2, &|_| false),
            Ok(5)
        );
        assert_eq!(rows(&conn).len(), 5);

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn a_damaged_staging_database_is_rebuilt() {
        let dir = fixture_dir("damaged");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        std::fs::write(dir.join("dbsnp_staging.db"), [b'x'; 4096]).expect("write bad staging");

        assert_eq!(merge(&conn, &merged), Ok(2));

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }
}
