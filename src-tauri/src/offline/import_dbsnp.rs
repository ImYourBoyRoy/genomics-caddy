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
- Both sources are built in a staging database; each chunk and its checkpoint commit together, so a
  closed app resumes and the installed database never holds a large write-ahead log.
- The merged map is built in dbsnp_staging.db and keeps the installed withdrawn flags.
- The withdrawn list is applied to a copy of the installed database (dbsnp_withdrawn_staging.db)
  whose old flags are removed first, so a finished import replaces them.
- The live database is replaced only by a complete, non-empty build.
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
const MERGED_STAGING: &str = "dbsnp_staging.db";
const WITHDRAWN_STAGING: &str = "dbsnp_withdrawn_staging.db";
const CHUNK_LINES: usize = 20_000;
const PROGRESS_EVERY: Duration = Duration::from_millis(400);
/// `staging_state` keys.
const SOURCE_READ: &str = "source_read";
const LIVE_SIZE: &str = "live_size";
const LIVE_MODIFIED: &str = "live_modified";

/// One of the two dbSNP sources and how its rows are read and installed.
struct Source {
    asset_id: &'static str,
    /// As shown in progress and errors.
    name: &'static str,
    /// Inserts one chunk of lines and the checkpoint in a single transaction.
    commit: fn(&Connection, &mut Checkpoint, &[String]) -> rusqlite::Result<()>,
    /// Writes the finished build (`dbsnp_new`) into the live database, for when the staging
    /// file cannot be renamed over it.
    apply_sql: &'static str,
}

const MERGED_SOURCE: Source = Source {
    asset_id: MERGED_ASSET,
    name: "dbSNP merge map",
    commit: commit_merged_chunk,
    apply_sql: "DELETE FROM dbsnp.rsid_aliases;
        INSERT INTO dbsnp.rsid_aliases (rsid, merged_into, withdrawn, source, raw_refsnp_id)
            SELECT rsid, merged_into, withdrawn, source, raw_refsnp_id FROM dbsnp_new.rsid_aliases;
        DELETE FROM dbsnp.refsnp_meta;
        INSERT INTO dbsnp.refsnp_meta (
            refsnp_id, create_date, last_update_date, last_update_build_id,
            citation_count, citations_json, mane_select_ids_json)
            SELECT refsnp_id, create_date, last_update_date, last_update_build_id,
                   citation_count, citations_json, mane_select_ids_json
            FROM dbsnp_new.refsnp_meta;",
};

/// Only the flags differ, so only changed rows are written.
const WITHDRAWN_SOURCE: Source = Source {
    asset_id: WITHDRAWN_ASSET,
    name: "dbSNP withdrawn list",
    commit: commit_withdrawn_chunk,
    apply_sql: "UPDATE dbsnp.rsid_aliases SET withdrawn = 0, source = 'dbsnp_merged'
            WHERE withdrawn = 1 AND merged_into IS NOT NULL
              AND rsid NOT IN (SELECT rsid FROM dbsnp_new.rsid_aliases WHERE withdrawn = 1);
        DELETE FROM dbsnp.rsid_aliases
            WHERE merged_into IS NULL AND rsid NOT IN (SELECT rsid FROM dbsnp_new.rsid_aliases);
        INSERT INTO dbsnp.rsid_aliases (rsid, merged_into, withdrawn, source)
            SELECT rsid, NULL, 1, 'dbsnp_withdrawn' FROM dbsnp_new.rsid_aliases WHERE withdrawn = 1
            ON CONFLICT(rsid) DO UPDATE SET withdrawn = 1, source = 'dbsnp_withdrawn'
            WHERE withdrawn = 0;",
};

/// How one import run behaves.
struct Run<'a> {
    app: Option<&'a tauri::AppHandle>,
    chunk_lines: usize,
    /// Receives the number of source lines read so far.
    cancelled: &'a dyn Fn(u64) -> bool,
}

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

/// Why a build stopped.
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
        CREATE TABLE IF NOT EXISTS staging_state (
            key TEXT PRIMARY KEY,
            value INTEGER NOT NULL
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

fn state(staging: &Connection, key: &str) -> Option<i64> {
    staging
        .query_row(
            "SELECT value FROM staging_state WHERE key = ?",
            params![key],
            |row| row.get(0),
        )
        .ok()
}

fn set_state(staging: &Connection, key: &str, value: i64) -> rusqlite::Result<()> {
    staging.execute(
        "INSERT OR REPLACE INTO staging_state (key, value) VALUES (?, ?)",
        params![key, value],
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

/// A half-built staging database of this exact source file.
fn resumable(staging_path: &Path, fresh: &Checkpoint) -> Option<(Connection, Checkpoint)> {
    if !staging_path.is_file() {
        return None;
    }
    let conn = open_staging_db(staging_path).ok()?;
    let saved = read_checkpoint(&conn)?;
    saved.same_source(fresh).then_some((conn, saved))
}

/// The staging database to write into, and where to start. Staging that cannot be
/// opened, has no checkpoint or belongs to another source file is discarded.
fn open_staging(
    staging_path: &Path,
    fresh: Checkpoint,
) -> Result<(Connection, Checkpoint), String> {
    if let Some(found) = resumable(staging_path, &fresh) {
        return Ok(found);
    }
    discard_staging(staging_path)?;
    let conn = open_staging_db(staging_path)
        .map_err(|error| format!("Create dbSNP staging database: {error}"))?;
    Ok((conn, fresh))
}

/// Size and modification time of the installed database, to notice that it changed under a
/// half-built copy of it.
fn live_stamp(conn: &Connection, live_path: &Path) -> Result<(i64, i64), String> {
    // Move anything still in the write-ahead log into the file first, so the stamp covers it.
    let _ = conn.query_row("PRAGMA dbsnp.wal_checkpoint(TRUNCATE)", [], |row| {
        row.get::<_, i64>(0)
    });
    let metadata = std::fs::metadata(live_path)
        .map_err(|error| format!("Read the installed dbSNP database: {error}"))?;
    let modified = metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |age| age.as_nanos() as i64);
    Ok((metadata.len() as i64, modified))
}

/// Remove every withdrawn flag from a staging database, in bounded transactions.
fn clear_withdrawn_flags(staging: &Connection) -> rusqlite::Result<()> {
    for sql in [
        "DELETE FROM rsid_aliases WHERE rowid IN
            (SELECT rowid FROM rsid_aliases WHERE merged_into IS NULL LIMIT 100000)",
        "UPDATE rsid_aliases SET withdrawn = 0, source = 'dbsnp_merged' WHERE rowid IN
            (SELECT rowid FROM rsid_aliases WHERE withdrawn = 1 LIMIT 100000)",
    ] {
        while staging.execute(sql, [])? > 0 {}
    }
    Ok(())
}

/// The withdrawn build works on a copy of the installed database without its old flags, so
/// replacing the file replaces the flags in one step. A half-built copy is resumed only while
/// both the source file and the installed database are still the ones it started from.
fn open_withdrawn_staging(
    conn: &Connection,
    live_path: &Path,
    staging_path: &Path,
    fresh: Checkpoint,
    run: &Run<'_>,
) -> Result<(Connection, Checkpoint), String> {
    let (size, modified) = live_stamp(conn, live_path)?;
    if let Some((staging, saved)) = resumable(staging_path, &fresh)
        && state(&staging, LIVE_SIZE) == Some(size)
        && state(&staging, LIVE_MODIFIED) == Some(modified)
    {
        return Ok((staging, saved));
    }
    discard_staging(staging_path)?;
    if (run.cancelled)(0) {
        return Err("dbSNP withdrawn import cancelled.".into());
    }
    emit_import_progress(
        run.app,
        WITHDRAWN_ASSET,
        0,
        0,
        0.0,
        None,
        "Preparing a copy of the dbSNP database for the withdrawn list…".to_string(),
    );
    let prepare = || -> rusqlite::Result<Connection> {
        conn.execute(
            "VACUUM dbsnp INTO ?1",
            params![staging_path.to_string_lossy()],
        )?;
        let staging = open_staging_db(staging_path)?;
        // The copy may carry the bookkeeping of an earlier build. The checkpoint is written
        // last: without it the copy is never resumed.
        staging.execute_batch("DELETE FROM staging_checkpoint; DELETE FROM staging_state;")?;
        clear_withdrawn_flags(&staging)?;
        set_state(&staging, LIVE_SIZE, size)?;
        set_state(&staging, LIVE_MODIFIED, modified)?;
        save_checkpoint(&staging, &fresh)?;
        Ok(staging)
    };
    match prepare() {
        Ok(staging) => Ok((staging, fresh)),
        Err(error) => {
            discard_staging(staging_path)?;
            Err(if is_damaged(&error) {
                format!(
                    "The installed dbSNP database is damaged. Delete the dbSNP data and import it again. ({error})"
                )
            } else {
                format!("Prepare the dbSNP withdrawn import: {error}")
            })
        }
    }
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
fn commit_merged_chunk(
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

/// Flag one chunk of withdrawn lines and save the checkpoint in a single transaction.
fn commit_withdrawn_chunk(
    staging: &Connection,
    checkpoint: &mut Checkpoint,
    chunk: &[String],
) -> rusqlite::Result<()> {
    let parsed: Vec<Vec<String>> = chunk
        .par_iter()
        .map(|line| withdrawn_ids(line.trim()))
        .collect();

    let tx = staging.unchecked_transaction()?;
    {
        let mut flag = tx.prepare_cached(
            "INSERT INTO rsid_aliases (rsid, merged_into, withdrawn, source)
             VALUES (?, NULL, 1, 'dbsnp_withdrawn')
             ON CONFLICT(rsid) DO UPDATE SET
                withdrawn = 1,
                source = 'dbsnp_withdrawn'",
        )?;
        for ids in parsed {
            if ids.is_empty() {
                checkpoint.rejected += 1;
                continue;
            }
            checkpoint.records += 1;
            for rsid in ids {
                flag.execute(params![rsid])?;
            }
        }
    }
    save_checkpoint(&tx, checkpoint)?;
    tx.commit()
}

fn paused(
    source: &Source,
    checkpoint: &Checkpoint,
    percent: u64,
    app: Option<&tauri::AppHandle>,
) -> ImportError {
    emit_import_progress(
        app,
        source.asset_id,
        checkpoint.records,
        percent,
        0.0,
        None,
        format!(
            "Paused — progress saved at line {}. Re-sync to resume.",
            checkpoint.lines
        ),
    );
    ImportError::Stop(format!(
        "{} import cancelled — progress saved; Re-sync to resume.",
        source.name
    ))
}

/// Read the source into staging, continuing after the checkpoint.
fn stream_source(
    staging: &Connection,
    source: &Source,
    checkpoint: &mut Checkpoint,
    run: &Run<'_>,
) -> Result<(), ImportError> {
    let path = PathBuf::from(&checkpoint.source_path);
    let (mut reader, read) = open_text_counted(&path).map_err(ImportError::Stop)?;
    let mut progress = SourceProgress::new(read, checkpoint.source_size as u64);
    let failed =
        |error: std::io::Error| ImportError::Stop(format!("Read {} file: {error}", source.name));
    let skip = checkpoint.lines;
    let records_before = checkpoint.records;
    let mut lines = 0i64;
    let mut chunk = Vec::with_capacity(run.chunk_lines);
    let mut last_emit = Instant::now();

    if skip > 0 {
        emit_import_progress(
            run.app,
            source.asset_id,
            checkpoint.records,
            0,
            0.0,
            None,
            format!(
                "Resuming {}: re-reading the part already imported…",
                source.name
            ),
        );
        // A compressed stream cannot be seeked, so committed lines are still decompressed,
        // but they are passed over without being copied or checked.
        while lines < skip {
            if (run.cancelled)(lines as u64) {
                return Err(paused(source, checkpoint, progress.percent(), run.app));
            }
            if reader.skip_until(b'\n').map_err(failed)? == 0 {
                break;
            }
            lines += 1;
            if last_emit.elapsed() >= PROGRESS_EVERY {
                last_emit = Instant::now();
                let percent = progress.percent();
                emit_import_progress(
                    run.app,
                    source.asset_id,
                    checkpoint.records,
                    percent,
                    0.0,
                    None,
                    format!(
                        "Resuming {}: re-reading what is already imported ({percent}%)…",
                        source.name
                    ),
                );
            }
        }
        progress.restart();
    }

    for line in reader.lines() {
        if (run.cancelled)(lines as u64) {
            return Err(paused(source, checkpoint, progress.percent(), run.app));
        }
        let line = line.map_err(failed)?;
        lines += 1;

        if !line.trim().is_empty() {
            chunk.push(line);
        }
        if chunk.len() >= run.chunk_lines {
            checkpoint.lines = lines;
            (source.commit)(staging, checkpoint, &chunk)?;
            chunk.clear();
            let percent = progress.percent();
            let speed = progress.per_second(checkpoint.records - records_before);
            emit_import_progress(
                run.app,
                source.asset_id,
                checkpoint.records,
                percent,
                speed,
                progress.eta_seconds(),
                format!(
                    "Importing {}: {percent}% · {} records ({speed:.0}/s)",
                    source.name, checkpoint.records
                ),
            );
        }
    }

    checkpoint.lines = lines.max(skip);
    (source.commit)(staging, checkpoint, &chunk)?;
    // A later run goes straight to saving.
    set_state(staging, SOURCE_READ, 1)?;
    Ok(())
}

/// Read what is left of the source and reject an unreadable file.
fn read_source(
    staging: &Connection,
    source: &Source,
    checkpoint: &mut Checkpoint,
    run: &Run<'_>,
) -> Result<(), ImportError> {
    if state(staging, SOURCE_READ).is_none() {
        stream_source(staging, source, checkpoint, run)?;
    }
    check_reject_rate(checkpoint.records, checkpoint.rejected).map_err(ImportError::Unusable)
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

    // Flags left by an earlier attempt to save this build may be out of date by now.
    clear_withdrawn_flags(staging)?;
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

/// Leave the finished staging database as one self-contained file.
fn seal_staging(staging: &Connection) -> rusqlite::Result<()> {
    staging.execute_batch(
        "PRAGMA wal_checkpoint(TRUNCATE);
         PRAGMA journal_mode = DELETE;",
    )
}

/// Fill and check the merge staging. Returns the merge count.
///
/// No `quick_check` after a resume: it read the whole multi-gigabyte file, and WAL keeps the
/// database consistent when the app is closed mid-write. Damage SQLite meets still discards it.
fn build_merged(
    staging: &Connection,
    live_path: &Path,
    checkpoint: &mut Checkpoint,
    run: &Run<'_>,
) -> Result<i64, ImportError> {
    read_source(staging, &MERGED_SOURCE, checkpoint, run)?;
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
        run.app,
        MERGED_ASSET,
        aliases,
        99,
        0.0,
        None,
        "Saving the dbSNP merge map…".to_string(),
    );
    preserve_withdrawn(staging, live_path)?;
    seal_staging(staging)?;
    Ok(aliases)
}

/// Fill and check the withdrawn staging. Returns the number of rsIDs flagged.
fn build_withdrawn(
    staging: &Connection,
    checkpoint: &mut Checkpoint,
    run: &Run<'_>,
) -> Result<i64, ImportError> {
    read_source(staging, &WITHDRAWN_SOURCE, checkpoint, run)?;
    let flagged: i64 = staging.query_row(
        "SELECT COUNT(*) FROM rsid_aliases WHERE withdrawn = 1",
        [],
        |row| row.get(0),
    )?;
    if flagged == 0 {
        return Err(ImportError::Unusable(
            "The dbSNP withdrawn file held no records, so nothing was changed.".to_string(),
        ));
    }

    emit_import_progress(
        run.app,
        WITHDRAWN_ASSET,
        flagged,
        99,
        0.0,
        None,
        "Saving the dbSNP withdrawn flags…".to_string(),
    );
    seal_staging(staging)?;
    Ok(flagged)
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

/// Write staging's result into the live database in one transaction.
fn apply_into_live(conn: &Connection, staging_path: &Path, sql: &str) -> Result<(), String> {
    fn apply(conn: &Connection, sql: &str) -> rusqlite::Result<()> {
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(sql)?;
        tx.commit()
    }

    conn.execute(
        "ATTACH DATABASE ?1 AS dbsnp_new",
        params![staging_path.to_string_lossy()],
    )
    .map_err(|error| format!("Open the new dbSNP database: {error}"))?;
    let applied = apply(conn, sql);
    let _ = conn.execute_batch("DETACH DATABASE dbsnp_new");
    // Shrink the write-ahead log, so the next start does not have to read it.
    let _ = conn.query_row("PRAGMA dbsnp.wal_checkpoint(TRUNCATE)", [], |row| {
        row.get::<_, i64>(0)
    });
    applied.map_err(|error| format!("Install the new dbSNP database: {error}"))
}

/// Put the finished staging database in place of `dbsnp.db`. The file is renamed
/// over it when nothing else holds it; otherwise (an open handle on Windows, or a
/// reader keeping the write-ahead log busy) its rows are written in instead.
fn install_staging(
    conn: &Connection,
    staging_path: &Path,
    live_path: &Path,
    apply_sql: &str,
) -> Result<(), String> {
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
    apply_into_live(conn, staging_path, apply_sql)
}

/// Install a finished build, or report why it stopped. Returns the build's count.
fn finish_import(
    conn: &Connection,
    source: &Source,
    staging_path: &Path,
    live_path: &Path,
    built: Result<i64, ImportError>,
) -> Result<i64, String> {
    let count = match built {
        Ok(count) => count,
        Err(ImportError::Stop(message)) => return Err(message),
        Err(ImportError::Unusable(message)) => {
            discard_staging(staging_path)?;
            return Err(message);
        }
        Err(ImportError::Db(error)) if is_damaged(&error) => {
            discard_staging(staging_path)?;
            return Err(format!(
                "The half-built dbSNP database was damaged, so it was removed. Try again to rebuild it. ({error})"
            ));
        }
        Err(ImportError::Db(error)) => return Err(format!("{} import: {error}", source.name)),
    };

    install_staging(conn, staging_path, live_path, source.apply_sql)?;
    let _ = conn.execute_batch(
        "DROP TABLE IF EXISTS dbsnp.staging_checkpoint; DROP TABLE IF EXISTS dbsnp.staging_state;",
    );
    // Installed: a leftover that cannot be removed now is discarded by the next import.
    let _ = discard_staging(staging_path);
    crate::offline::discovery_export::invalidate_discovery_cache();
    Ok(count)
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
    let run = Run {
        app,
        chunk_lines,
        cancelled,
    };
    let path = prefer_compressed_dbsnp_path(path);
    let dbsnp_path = attached_dbsnp_path(conn)?;
    let staging_path = dbsnp_path.with_file_name(MERGED_STAGING);
    let (staging, mut checkpoint) = open_staging(&staging_path, Checkpoint::for_source(&path)?)?;

    let built = build_merged(&staging, &dbsnp_path, &mut checkpoint, &run);
    drop(staging);
    let aliases = finish_import(conn, &MERGED_SOURCE, &staging_path, &dbsnp_path, built)?;
    // A half-built withdrawn copy is of the replaced database.
    let _ = discard_staging(&dbsnp_path.with_file_name(WITHDRAWN_STAGING));

    emit_import_progress(
        app,
        MERGED_ASSET,
        aliases,
        100,
        0.0,
        None,
        format!("dbSNP merge import complete · {aliases} merge mappings"),
    );
    Ok(aliases as u64)
}

/// Replace the withdrawn flags with the ones in this file. Returns the number of rsIDs flagged.
pub fn import_dbsnp_withdrawn(
    conn: &Connection,
    path: &Path,
    app: Option<&tauri::AppHandle>,
) -> Result<u64, String> {
    import_withdrawn_with(conn, path, app, CHUNK_LINES, &|_| {
        crate::offline::sync::is_offline_import_cancelled()
    })
}

fn import_withdrawn_with(
    conn: &Connection,
    path: &Path,
    app: Option<&tauri::AppHandle>,
    chunk_lines: usize,
    cancelled: &dyn Fn(u64) -> bool,
) -> Result<u64, String> {
    let run = Run {
        app,
        chunk_lines,
        cancelled,
    };
    let path = prefer_compressed_dbsnp_path(path);
    let dbsnp_path = attached_dbsnp_path(conn)?;
    let staging_path = dbsnp_path.with_file_name(WITHDRAWN_STAGING);
    let (staging, mut checkpoint) = open_withdrawn_staging(
        conn,
        &dbsnp_path,
        &staging_path,
        Checkpoint::for_source(&path)?,
        &run,
    )?;

    let built = build_withdrawn(&staging, &mut checkpoint, &run);
    drop(staging);
    let flagged = finish_import(conn, &WITHDRAWN_SOURCE, &staging_path, &dbsnp_path, built)?;

    emit_import_progress(
        app,
        WITHDRAWN_ASSET,
        flagged,
        100,
        0.0,
        None,
        format!("dbSNP withdrawn import complete · {flagged} rsIDs marked withdrawn"),
    );
    Ok(flagged as u64)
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
        import_withdrawn_with(conn, path, None, CHUNK_LINES, &|_| false)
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
        assert!(!dir.join("dbsnp_withdrawn_staging.db").exists());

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
    fn a_new_withdrawn_list_replaces_the_old_flags() {
        let dir = fixture_dir("replace_flags");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        let first = write_bz2(&dir, "first.json.bz2", &WITHDRAWN);
        let second = write_bz2(&dir, "second.json.bz2", &[r#"{"refsnp_id":"500"}"#]);

        merge(&conn, &merged).expect("merged import");
        withdraw(&conn, &first).expect("first withdrawn import");
        assert_eq!(withdraw(&conn, &second), Ok(1));
        assert_eq!(
            rows(&conn),
            [
                row("rs100", Some("rs200"), 0),
                row("rs301", Some("rs300"), 0),
                row("rs500", None, 1),
            ]
        );
        assert!(!dir.join("dbsnp_withdrawn_staging.db").exists());

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn a_cancelled_withdrawn_import_resumes_and_leaves_the_old_flags_until_done() {
        let dir = fixture_dir("withdrawn_resume");
        let conn = open(&dir);
        let old = write_bz2(&dir, "old.json.bz2", &[r#"{"refsnp_id":"900"}"#]);
        let new: Vec<String> = (1..=5).map(|n| format!(r#"{{"refsnp_id":"{n}"}}"#)).collect();
        let new: Vec<&str> = new.iter().map(String::as_str).collect();
        let new = write_bz2(&dir, "new.json.bz2", &new);
        withdraw(&conn, &old).expect("first withdrawn import");
        let before = rows(&conn);

        let stopped = import_withdrawn_with(&conn, &new, None, 2, &|read| read == 3);
        assert!(stopped.is_err_and(|message| message.contains("cancelled")));
        assert_eq!(rows(&conn), before);
        {
            let staging =
                Connection::open(dir.join("dbsnp_withdrawn_staging.db")).expect("open staging");
            assert_eq!(read_checkpoint(&staging).expect("checkpoint").lines, 2);
        }

        assert_eq!(
            import_withdrawn_with(&conn, &new, None, 2, &|_| false),
            Ok(5)
        );
        assert_eq!(rows(&conn).len(), 5);
        assert!(rows(&conn).iter().all(|(rsid, _, flag)| rsid != "rs900" && *flag == 1));

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn a_half_built_withdrawn_copy_does_not_undo_a_later_merge() {
        let dir = fixture_dir("withdrawn_stale");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        let withdrawn = write_bz2(&dir, "withdrawn.json.bz2", &WITHDRAWN);
        assert!(import_withdrawn_with(&conn, &withdrawn, None, 1, &|read| read == 1).is_err());

        merge(&conn, &merged).expect("merged import");
        assert_eq!(withdraw(&conn, &withdrawn), Ok(2));
        assert_eq!(rows(&conn).len(), 3);

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn a_fully_read_merge_is_saved_without_reading_the_source_again() {
        let dir = fixture_dir("fully_read");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        let (staging, mut checkpoint) = open_staging(
            &dir.join("dbsnp_staging.db"),
            Checkpoint::for_source(&merged).expect("source"),
        )
        .expect("open staging");
        let run = Run {
            app: None,
            chunk_lines: CHUNK_LINES,
            cancelled: &|_| false,
        };
        assert!(build_merged(&staging, &dir.join("dbsnp.db"), &mut checkpoint, &run).is_ok());
        drop(staging);

        // Cancelling on the first line read would stop it, were the source opened again.
        assert_eq!(
            import_merged_with(&conn, &merged, None, CHUNK_LINES, &|_| true),
            Ok(2)
        );

        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn saving_without_a_file_swap_applies_only_the_new_flags() {
        let dir = fixture_dir("apply");
        let conn = open(&dir);
        let merged = write_bz2(&dir, "merged.json.bz2", &MERGED);
        let first = write_bz2(&dir, "first.json.bz2", &WITHDRAWN);
        merge(&conn, &merged).expect("merged import");
        withdraw(&conn, &first).expect("first withdrawn import");

        let second = write_bz2(&dir, "second.json.bz2", &[r#"{"refsnp_id":"301"}"#]);
        let staging_path = dir.join("dbsnp_withdrawn_staging.db");
        let run = Run {
            app: None,
            chunk_lines: CHUNK_LINES,
            cancelled: &|_| false,
        };
        let (staging, mut checkpoint) = open_withdrawn_staging(
            &conn,
            &dir.join("dbsnp.db"),
            &staging_path,
            Checkpoint::for_source(&second).expect("source"),
            &run,
        )
        .expect("open staging");
        assert!(build_withdrawn(&staging, &mut checkpoint, &run).is_ok());
        drop(staging);

        apply_into_live(&conn, &staging_path, WITHDRAWN_SOURCE.apply_sql).expect("apply");
        assert_eq!(
            rows(&conn),
            [
                row("rs100", Some("rs200"), 0),
                row("rs301", Some("rs300"), 1),
            ]
        );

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
