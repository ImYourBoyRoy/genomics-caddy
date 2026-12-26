// ./src-tauri/src/report_cache.rs
/*
Purpose: Keep the last generated report for each profile so opening it again is instant.
Where: `<data dir>/samples/<profile id>/report_cache.json`, next to the profile database. It is derived from
private genotype data, so it is as private as that database: never in the repository, never exported,
removed with the profile (`delete`) and by the erase-all-data path (it lives under `samples/`).
Safety: a stored report is served only when its key equals the key of the inputs the report would be built
from right now. The key is a SHA-256 over everything the report reads (see `ReportKeyInputs`). Any read
error, bad checksum, wrong format, oversized file or key difference is a miss: the caller rebuilds and
overwrites. Nothing here can fail a report.
Format: one JSON header line (format, key, sizes, SHA-256 of the body), a newline, then the report JSON.
*/

use crate::{file_utils, pack_bundle, paths};
use rusqlite::types::ValueRef;
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::fs::{self, Metadata};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Bump when the stored layout changes. An entry with another number is a miss.
pub const CACHE_FORMAT: u32 = 1;
pub const CACHE_FILE_NAME: &str = "report_cache.json";
/// A file bigger than this is ignored on read and never written. A real report is a few megabytes.
pub const MAX_CACHE_BYTES: u64 = 256 * 1024 * 1024;
const MAX_HEADER_BYTES: usize = 4096;
const KEY_DOMAIN: &str = "genomics-caddy-report-cache/v1";
/// Read-only reads of other databases never wait long for a writer. A timeout is "no cache this time".
const READ_BUSY_TIMEOUT: Duration = Duration::from_secs(3);

/// Reference sidecars the report reads (`db::attach_public_databases`), each identified by file facts.
/// `genomics_reference.db` is deliberately absent: its registry is rewritten by every update check, so it is
/// keyed by the rows the report depends on instead (`read_reference_registry`).
const REFERENCE_SIDECARS: &[&str] = &[
    "clinvar.db",
    "clinvar_submissions.db",
    "dbsnp.db",
    "gwas.db",
    "pharmgkb.db",
    "clingen.db",
    "mane.db",
];

/// Legacy tables inside `genomics_reference.db` that stand in for a missing catalog sidecar.
const FALLBACK_TABLES: &[&str] = &[
    "gwas_reference",
    "pharmgkb_clinical_variants",
    "pharmgkb_genes",
    "clingen_gene_validity",
    "mane_transcripts",
];

// ---------------------------------------------------------------------------
// The key
// ---------------------------------------------------------------------------

/// Everything the generated report reads, reduced to plain strings. Two reports built from equal inputs
/// are interchangeable; any difference is a different key.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct ReportKeyInputs {
    pub sample_id: i64,
    /// Crate version of the running app.
    pub app_version: String,
    /// Size and modification time of the running executable, so a rebuilt app with the same version number
    /// never serves a report made by older code.
    pub build_identity: String,
    /// SHA-256 of the report template JSON the frontend sent (the merged marker packs).
    pub template_sha256: String,
    /// `pack_bundle_info` for the data folder: installed bundle id, built-in id, status, user packs.
    pub pack_bundle: String,
    /// The profile's genetic-sex label from the profile registry (the only sex value the report reads).
    pub genetic_sex: String,
    /// Content hash of the profile's calls, sequencing and structural variants and import records.
    pub profile_data: String,
    /// One entry per catalog sidecar: size and modification time of the file and of its non-empty write-ahead log.
    pub reference_files: Vec<String>,
    /// The registry rows that say what each reference database holds (hash, size, rows, version, timestamps).
    pub registry: Vec<String>,
    /// Row counts of the legacy fallback tables (used only when a sidecar is missing).
    pub fallback_tables: Vec<String>,
    /// The gnomAD release the report will read.
    pub gnomad_release: String,
    /// What the cached gnomAD frequency table holds, per release and lookup status.
    pub gnomad_cache: String,
    /// Size and modification time of the liftover chain.
    pub liftover_chain: String,
}

impl ReportKeyInputs {
    fn fields(&self) -> Vec<(&'static str, Vec<String>)> {
        vec![
            ("sample_id", vec![self.sample_id.to_string()]),
            ("app_version", vec![self.app_version.clone()]),
            ("build_identity", vec![self.build_identity.clone()]),
            ("template_sha256", vec![self.template_sha256.clone()]),
            ("pack_bundle", vec![self.pack_bundle.clone()]),
            ("genetic_sex", vec![self.genetic_sex.clone()]),
            ("profile_data", vec![self.profile_data.clone()]),
            ("reference_files", self.reference_files.clone()),
            ("registry", self.registry.clone()),
            ("fallback_tables", self.fallback_tables.clone()),
            ("gnomad_release", vec![self.gnomad_release.clone()]),
            ("gnomad_cache", vec![self.gnomad_cache.clone()]),
            ("liftover_chain", vec![self.liftover_chain.clone()]),
        ]
    }

    /// 64 lowercase hex characters. Every name, value and list length is length-prefixed, so two different
    /// inputs can never produce the same byte stream.
    pub fn key(&self) -> String {
        let mut hasher = Sha256::new();
        hasher.update(KEY_DOMAIN.as_bytes());
        hasher.update([0u8]);
        for (name, values) in self.fields() {
            feed(&mut hasher, name.as_bytes());
            hasher.update((values.len() as u64).to_le_bytes());
            for value in values {
                feed(&mut hasher, value.as_bytes());
            }
        }
        hex::encode(hasher.finalize())
    }
}

fn feed(hasher: &mut Sha256, bytes: &[u8]) {
    hasher.update((bytes.len() as u64).to_le_bytes());
    hasher.update(bytes);
}

// ---------------------------------------------------------------------------
// Gathering the inputs
// ---------------------------------------------------------------------------

fn mtime_nanos(meta: &Metadata) -> u128 {
    meta.modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |duration| duration.as_nanos())
}

fn identity_of(meta: &Metadata) -> String {
    format!("{}:{}", meta.len(), mtime_nanos(meta))
}

/// `name|size:mtime|wal:size:mtime`, or `name|absent`. An absent or empty write-ahead log holds no data, so
/// both read as `none` and opening a database in write-ahead mode never changes its identity.
pub fn sidecar_identity(dir: &Path, name: &str) -> String {
    let main = dir.join(name);
    let Ok(meta) = fs::metadata(&main) else {
        return format!("{name}|absent");
    };
    let wal = fs::metadata(dir.join(format!("{name}-wal")))
        .ok()
        .filter(|wal| wal.len() > 0)
        .map_or_else(|| "none".to_string(), |wal| identity_of(&wal));
    format!("{name}|{}|wal:{wal}", identity_of(&meta))
}

fn file_identity(path: &Path) -> Result<String, String> {
    fs::metadata(path)
        .map(|meta| identity_of(&meta))
        .map_err(|error| format!("Could not read {}: {error}", path.display()))
}

fn open_read_only(path: &Path) -> Result<Connection, String> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|error| format!("Could not open {} read-only: {error}", path.display()))?;
    conn.busy_timeout(READ_BUSY_TIMEOUT)
        .map_err(|error| error.to_string())?;
    Ok(conn)
}

fn no_such_table(error: &rusqlite::Error) -> bool {
    error.to_string().contains("no such table")
}

fn table_exists(conn: &Connection, table: &str) -> Result<bool, String> {
    conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1)",
        [table],
        |row| row.get::<_, bool>(0),
    )
    .map_err(|error| error.to_string())
}

fn hash_value(hasher: &mut Sha256, value: ValueRef<'_>) {
    match value {
        ValueRef::Null => hasher.update([0u8]),
        ValueRef::Integer(number) => {
            hasher.update([1u8]);
            hasher.update(number.to_le_bytes());
        }
        ValueRef::Real(number) => {
            hasher.update([2u8]);
            hasher.update(number.to_bits().to_le_bytes());
        }
        ValueRef::Text(text) => {
            hasher.update([3u8]);
            feed(hasher, text);
        }
        ValueRef::Blob(blob) => {
            hasher.update([4u8]);
            feed(hasher, blob);
        }
    }
}

/// Stream every row of `sql` into the hash. Returns the row count.
fn hash_rows(
    hasher: &mut Sha256,
    conn: &Connection,
    label: &str,
    sql: &str,
    params: impl rusqlite::Params,
) -> Result<u64, String> {
    let mut statement = conn.prepare(sql).map_err(|error| format!("{label}: {error}"))?;
    let columns = statement.column_count();
    let mut rows = statement.query(params).map_err(|error| format!("{label}: {error}"))?;
    feed(hasher, label.as_bytes());
    let mut count = 0u64;
    while let Some(row) = rows.next().map_err(|error| format!("{label}: {error}"))? {
        for index in 0..columns {
            hash_value(hasher, row.get_ref(index).map_err(|error| format!("{label}: {error}"))?);
        }
        hasher.update([0xFFu8]);
        count += 1;
    }
    hasher.update(count.to_le_bytes());
    Ok(count)
}

/// Content hash of what the report reads from a profile database: every call, sequencing variant and
/// structural variant of this profile and the import records. Opened read-only (no attach, no pragma, no
/// migration), and independent of file times, so the write-ahead log and checkpoints cannot change it.
/// Errors (missing table or column, locked file) mean "cannot prove it is unchanged": no cache this time.
pub fn profile_data_fingerprint(sample_db: &Path, sample_id: i64) -> Result<String, String> {
    let conn = open_read_only(sample_db)?;
    let mut hasher = Sha256::new();
    hasher.update(b"profile-data/v1\0");
    hasher.update(sample_id.to_le_bytes());
    hash_rows(
        &mut hasher,
        &conn,
        "genotypes",
        "SELECT rsid, chromosome, position_grch37, position_grch38, allele1, allele2
         FROM genotypes WHERE sample_id = ?1 ORDER BY rsid",
        [sample_id],
    )?;
    for (table, sql) in [
        (
            "sequence_variants",
            "SELECT chromosome, position, ref_allele, alt_allele, copies, ploidy, rsid
             FROM sequence_variants WHERE sample_id = ?1
             ORDER BY chromosome, position, ref_allele, alt_allele",
        ),
        (
            "structural_variants",
            "SELECT chromosome, start_position, end_position, kind, copies, ploidy
             FROM structural_variants WHERE sample_id = ?1
             ORDER BY chromosome, start_position, end_position, kind",
        ),
    ] {
        // A profile database from before these tables existed simply has none of them.
        if table_exists(&conn, table)? {
            hash_rows(&mut hasher, &conn, table, sql, [sample_id])?;
        } else {
            feed(&mut hasher, format!("{table}:absent").as_bytes());
        }
    }
    hash_rows(
        &mut hasher,
        &conn,
        "import_provenance",
        "SELECT * FROM import_provenance ORDER BY import_id",
        [],
    )?;
    Ok(hex::encode(hasher.finalize()))
}

// ---------------------------------------------------------------------------
// Reusing the profile fingerprint when the profile's files have not been written
// ---------------------------------------------------------------------------

/// Where the last profile fingerprint is kept, beside the profile database (derived from private data, so it
/// stays in the data directory like the saved report; removed with it).
pub const FINGERPRINT_FILE_NAME: &str = "profile_fingerprint.json";
const FINGERPRINT_FORMAT: u32 = 1;
/// A stored fingerprint is trusted only when every profile file is older than the moment it was computed by this
/// much. Within that window a second write could land in the same file-time tick and look unchanged.
const RACY_MARGIN: Duration = Duration::from_secs(5);

#[derive(Debug, Serialize, Deserialize)]
struct StoredFingerprint {
    format: u32,
    sample_id: i64,
    /// What the profile files looked like when the fingerprint was computed (`profile_file_facts`).
    identity: String,
    /// When the hashing started (nanoseconds since the Unix epoch).
    computed_at_ns: u128,
    fingerprint: String,
}

struct ProfileFileFacts {
    identity: String,
    newest_mtime_ns: u128,
}

fn sibling(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.as_os_str().to_os_string();
    name.push(suffix);
    PathBuf::from(name)
}

fn read_prefix(path: &Path, length: usize) -> Option<Vec<u8>> {
    use std::io::Read;
    let mut buffer = vec![0u8; length];
    fs::File::open(path).ok()?.read_exact(&mut buffer).ok()?;
    Some(buffer)
}

/// Facts that change whenever SQLite writes the profile database: the main file's size, modified time and the
/// two header counters SQLite bumps on a commit, and the write-ahead log's size, modified time and its first
/// 32 bytes (the salts change every time the log restarts). `None` when anything is unusual (no file, a short
/// header, a non-empty rollback journal): the caller then hashes the content.
fn profile_file_facts(sample_db: &Path) -> Option<ProfileFileFacts> {
    let main = fs::metadata(sample_db).ok().filter(Metadata::is_file)?;
    if fs::metadata(sibling(sample_db, "-journal")).is_ok_and(|journal| journal.len() > 0) {
        return None;
    }
    let header = read_prefix(sample_db, 100)?;
    let mut newest = mtime_nanos(&main);
    let wal_path = sibling(sample_db, "-wal");
    let wal = match fs::metadata(&wal_path).ok().filter(|wal| wal.len() > 0) {
        Some(wal) => {
            newest = newest.max(mtime_nanos(&wal));
            let start = read_prefix(&wal_path, 32)?;
            format!("{}:{}:{}", wal.len(), mtime_nanos(&wal), hex::encode(start))
        }
        None => "none".to_string(),
    };
    Some(ProfileFileFacts {
        identity: format!(
            "db:{}:{}:{}:{}|wal:{wal}",
            main.len(),
            mtime_nanos(&main),
            hex::encode(&header[24..28]),
            hex::encode(&header[92..96])
        ),
        newest_mtime_ns: newest,
    })
}

fn now_nanos() -> u128 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |duration| duration.as_nanos())
}

/// `profile_data_fingerprint`, but a rehash of millions of calls (seconds on every open) is skipped when the
/// profile's files are exactly as they were when the stored fingerprint was computed. The rule that keeps a stale
/// report from ever being served: reuse only on an identical file identity AND only when those files are older than
/// the computation by `RACY_MARGIN` (so no later write can share their modified time). Anything else, including a
/// missing, unreadable or foreign stored value, hashes the content again.
pub fn profile_data_fingerprint_cached(sample_db: &Path, sample_id: i64) -> Result<String, String> {
    let started_ns = now_nanos();
    let facts = profile_file_facts(sample_db);
    let stored_path = sample_db.parent().map(|dir| dir.join(FINGERPRINT_FILE_NAME));
    if let (Some(facts), Some(path)) = (&facts, &stored_path)
        && let Ok(bytes) = fs::read(path)
        && bytes.len() < 4096
        && let Ok(stored) = serde_json::from_slice::<StoredFingerprint>(&bytes)
        && stored.format == FINGERPRINT_FORMAT
        && stored.sample_id == sample_id
        && stored.identity == facts.identity
        && facts.newest_mtime_ns.saturating_add(RACY_MARGIN.as_nanos()) < stored.computed_at_ns
    {
        return Ok(stored.fingerprint);
    }
    let fingerprint = profile_data_fingerprint(sample_db, sample_id)?;
    if let (Some(before), Some(path)) = (facts, stored_path)
        && profile_file_facts(sample_db).is_some_and(|after| after.identity == before.identity)
    {
        let stored = StoredFingerprint {
            format: FINGERPRINT_FORMAT,
            sample_id,
            identity: before.identity,
            computed_at_ns: started_ns,
            fingerprint: fingerprint.clone(),
        };
        // Best effort: failing to remember only means hashing again next time.
        if let Ok(bytes) = serde_json::to_vec(&stored) {
            let _ = file_utils::atomic_write(&path, &bytes);
        }
    }
    Ok(fingerprint)
}

fn read_genetic_sex(registry_db: &Path, sample_id: i64) -> Result<String, String> {
    let conn = open_read_only(registry_db)?;
    conn.query_row("SELECT COALESCE(genetic_sex, '') FROM samples WHERE id = ?1", [sample_id], |row| {
        row.get::<_, String>(0)
    })
    .map_err(|error| format!("Could not read the profile's sex label: {error}"))
}

/// Registry rows, the gnomAD release and its frequency cache, and the legacy fallback table sizes.
/// All from `genomics_reference.db`, opened read-only.
struct ReferenceFacts {
    registry: Vec<String>,
    fallback_tables: Vec<String>,
    gnomad_release: String,
    gnomad_cache: String,
}

fn read_reference_facts(reference_db: &Path) -> Result<ReferenceFacts, String> {
    if !reference_db.is_file() {
        return Ok(ReferenceFacts {
            registry: Vec::new(),
            fallback_tables: Vec::new(),
            gnomad_release: "none".to_string(),
            gnomad_cache: "none".to_string(),
        });
    }
    let conn = open_read_only(reference_db)?;

    let mut registry = Vec::new();
    if table_exists(&conn, "offline_asset_registry")? {
        // Only the columns an import or download writes. Remote update checks rewrite the others constantly.
        let mut statement = conn
            .prepare(
                "SELECT asset_id, COALESCE(local_sha256, ''), local_bytes, row_count, COALESCE(version_label, ''),
                        synced_at, COALESCE(indexed_at, 0), COALESCE(downloaded_at, 0)
                 FROM offline_asset_registry ORDER BY asset_id",
            )
            .map_err(|error| error.to_string())?;
        let rows = statement
            .query_map([], |row| {
                Ok(format!(
                    "{}|{}|{}|{}|{}|{}|{}|{}",
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, i64>(2)?,
                    row.get::<_, i64>(3)?,
                    row.get::<_, String>(4)?,
                    row.get::<_, i64>(5)?,
                    row.get::<_, i64>(6)?,
                    row.get::<_, i64>(7)?,
                ))
            })
            .map_err(|error| error.to_string())?;
        for row in rows {
            registry.push(row.map_err(|error| error.to_string())?);
        }
    }

    let mut fallback_tables = Vec::new();
    for table in FALLBACK_TABLES {
        let count = if table_exists(&conn, table)? {
            conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |row| row.get::<_, i64>(0))
                .map_err(|error| error.to_string())?
                .to_string()
        } else {
            "absent".to_string()
        };
        fallback_tables.push(format!("{table}|{count}"));
    }

    let gnomad_release = if table_exists(&conn, "gnomad_config")? {
        match conn.query_row("SELECT release FROM gnomad_config WHERE id = 1", [], |row| row.get::<_, String>(0)) {
            Ok(release) => release,
            Err(rusqlite::Error::QueryReturnedNoRows) => "none".to_string(),
            Err(error) if no_such_table(&error) => "none".to_string(),
            Err(error) => return Err(error.to_string()),
        }
    } else {
        "none".to_string()
    };

    let mut gnomad_cache = String::from("none");
    if table_exists(&conn, "gnomad_variant_cache")? {
        let mut statement = conn
            .prepare(
                "SELECT release, lookup_status, COUNT(*), COALESCE(SUM(fetched_at), 0),
                        COALESCE(MAX(fetched_at), 0), COALESCE(MAX(rowid), 0)
                 FROM gnomad_variant_cache GROUP BY release, lookup_status ORDER BY release, lookup_status",
            )
            .map_err(|error| error.to_string())?;
        let rows = statement
            .query_map([], |row| {
                Ok(format!(
                    "{}/{}:{}:{}:{}:{}",
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, i64>(2)?,
                    row.get::<_, i64>(3)?,
                    row.get::<_, i64>(4)?,
                    row.get::<_, i64>(5)?,
                ))
            })
            .map_err(|error| error.to_string())?;
        let mut groups = Vec::new();
        for row in rows {
            groups.push(row.map_err(|error| error.to_string())?);
        }
        gnomad_cache = if groups.is_empty() { "empty".to_string() } else { groups.join(";") };
    }

    Ok(ReferenceFacts { registry, fallback_tables, gnomad_release, gnomad_cache })
}

/// Collect every input of the report's key. `known_profile_data` reuses a profile hash computed moments
/// ago in the same request (the profile does not change while a report is being prepared; if it does, the
/// stored key simply fails to match later and the report is rebuilt).
pub fn gather_key_inputs(
    data_dir: &Path,
    db_path: &Path,
    sample_id: i64,
    template_json: &str,
    known_profile_data: Option<String>,
) -> Result<ReportKeyInputs, String> {
    let exe = std::env::current_exe().map_err(|error| format!("Could not locate the running app: {error}"))?;
    let build_identity = file_identity(&exe)?;
    let profile_data = match known_profile_data {
        Some(known) => known,
        None => profile_data_fingerprint_cached(&paths::sample_db_path(data_dir, sample_id), sample_id)?,
    };
    let facts = read_reference_facts(&data_dir.join("genomics_reference.db"))?;
    let chain = crate::offline::liftover_chain_path(data_dir, db_path);
    let pack_info = pack_bundle::pack_bundle_info(Some(data_dir));

    Ok(ReportKeyInputs {
        sample_id,
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        build_identity,
        template_sha256: hex::encode(Sha256::digest(template_json.as_bytes())),
        pack_bundle: serde_json::to_string(&pack_info).map_err(|error| error.to_string())?,
        genetic_sex: read_genetic_sex(db_path, sample_id)?,
        profile_data,
        reference_files: REFERENCE_SIDECARS.iter().map(|name| sidecar_identity(data_dir, name)).collect(),
        registry: facts.registry,
        fallback_tables: facts.fallback_tables,
        gnomad_release: facts.gnomad_release,
        gnomad_cache: facts.gnomad_cache,
        liftover_chain: file_identity(&chain)?,
    })
}

// ---------------------------------------------------------------------------
// The stored entry
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
struct CacheHeader {
    format: u32,
    sample_id: i64,
    key: String,
    app_version: String,
    stored_at: u64,
    body_bytes: u64,
    body_sha256: String,
}

/// Why a lookup did not return a report. Every variant means "rebuild".
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CacheMiss {
    NoEntry,
    KeyChanged,
    WrongFormat,
    Corrupt(&'static str),
    TooLarge(u64),
    Unreadable(String),
}

impl CacheMiss {
    /// Short, fixed words for the log (no paths, no data).
    pub fn label(&self) -> &'static str {
        match self {
            Self::NoEntry => "no_saved_report",
            Self::KeyChanged => "inputs_changed",
            Self::WrongFormat => "older_format",
            Self::Corrupt(_) => "corrupt_entry",
            Self::TooLarge(_) => "entry_too_large",
            Self::Unreadable(_) => "unreadable_entry",
        }
    }
}

#[derive(Debug)]
pub enum CacheLookup {
    Hit(Value),
    Miss(CacheMiss),
}

pub fn cache_path(data_dir: &Path, sample_id: i64) -> PathBuf {
    paths::sample_dir(data_dir, sample_id).join(CACHE_FILE_NAME)
}

/// The saved report for `sample_id` when it was built from exactly the inputs that make `key`.
pub fn lookup(data_dir: &Path, sample_id: i64, key: &str) -> CacheLookup {
    lookup_in(&cache_path(data_dir, sample_id), sample_id, key, MAX_CACHE_BYTES)
}

fn lookup_in(path: &Path, sample_id: i64, key: &str, max_bytes: u64) -> CacheLookup {
    use CacheLookup::{Hit, Miss};
    let meta = match fs::metadata(path) {
        Ok(meta) => meta,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Miss(CacheMiss::NoEntry),
        Err(error) => return Miss(CacheMiss::Unreadable(error.kind().to_string())),
    };
    if !meta.is_file() {
        return Miss(CacheMiss::Corrupt("not a file"));
    }
    if meta.len() > max_bytes {
        return Miss(CacheMiss::TooLarge(meta.len()));
    }
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(error) => return Miss(CacheMiss::Unreadable(error.kind().to_string())),
    };
    let Some(newline) = bytes.iter().position(|byte| *byte == b'\n') else {
        return Miss(CacheMiss::Corrupt("no header"));
    };
    if newline > MAX_HEADER_BYTES {
        return Miss(CacheMiss::Corrupt("header too long"));
    }
    let Ok(header) = serde_json::from_slice::<CacheHeader>(&bytes[..newline]) else {
        return Miss(CacheMiss::Corrupt("header"));
    };
    if header.format != CACHE_FORMAT {
        return Miss(CacheMiss::WrongFormat);
    }
    // Compared before the body is touched: a stale entry costs one small read.
    if header.key != key || header.sample_id != sample_id {
        return Miss(CacheMiss::KeyChanged);
    }
    let body = &bytes[newline + 1..];
    if body.len() as u64 != header.body_bytes {
        return Miss(CacheMiss::Corrupt("length"));
    }
    if hex::encode(Sha256::digest(body)) != header.body_sha256 {
        return Miss(CacheMiss::Corrupt("checksum"));
    }
    match serde_json::from_slice::<Value>(body) {
        Ok(report) if report.is_object() => Hit(report),
        _ => Miss(CacheMiss::Corrupt("body")),
    }
}

/// Save `report` for `sample_id` under `key`, replacing any earlier entry atomically. Returns the file size.
/// Refuses to recreate the profile folder of a profile that was just deleted.
pub fn store(data_dir: &Path, sample_id: i64, key: &str, report: &Value) -> Result<u64, String> {
    store_in(data_dir, sample_id, key, report, MAX_CACHE_BYTES)
}

fn store_in(data_dir: &Path, sample_id: i64, key: &str, report: &Value, max_bytes: u64) -> Result<u64, String> {
    if !paths::sample_dir(data_dir, sample_id).is_dir() {
        return Err("The profile folder no longer exists".to_string());
    }
    let body = serde_json::to_vec(report).map_err(|error| format!("Could not serialize the report: {error}"))?;
    let header = CacheHeader {
        format: CACHE_FORMAT,
        sample_id,
        key: key.to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        stored_at: SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |duration| duration.as_secs()),
        body_bytes: body.len() as u64,
        body_sha256: hex::encode(Sha256::digest(&body)),
    };
    let mut bytes = serde_json::to_vec(&header).map_err(|error| error.to_string())?;
    bytes.push(b'\n');
    bytes.extend_from_slice(&body);
    if bytes.len() as u64 > max_bytes {
        return Err(format!("The report is too large to save ({} bytes)", bytes.len()));
    }
    file_utils::atomic_write(&cache_path(data_dir, sample_id), &bytes)?;
    Ok(bytes.len() as u64)
}

/// Remove the saved report of a profile (and any half-written temporary copy). A missing entry is fine.
pub fn delete(data_dir: &Path, sample_id: i64) -> Result<(), String> {
    let dir = paths::sample_dir(data_dir, sample_id);
    // The saved report and the remembered profile fingerprint are both derived from the profile's data.
    for file_name in [CACHE_FILE_NAME, FINGERPRINT_FILE_NAME] {
        match fs::remove_file(dir.join(file_name)) {
            Ok(()) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => return Err(format!("Could not remove {file_name}: {error}")),
        }
    }
    // `atomic_write` names its temporary copy `.<file>.<pid>.<n>.tmp`; a crash can leave one behind.
    let temp_prefixes = [format!(".{CACHE_FILE_NAME}."), format!(".{FINGERPRINT_FILE_NAME}.")];
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if temp_prefixes.iter().any(|prefix| name.starts_with(prefix)) && name.ends_with(".tmp") {
                let _ = fs::remove_file(entry.path());
            }
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static COUNTER: AtomicUsize = AtomicUsize::new(0);

    fn temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_report_cache_{label}_{}_{}",
            std::process::id(),
            COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    fn sample_data_dir(label: &str, sample_id: i64) -> PathBuf {
        let data_dir = temp_dir(label);
        fs::create_dir_all(paths::sample_dir(&data_dir, sample_id)).expect("sample dir");
        data_dir
    }

    type Change = Box<dyn Fn(&mut ReportKeyInputs)>;

    fn base_inputs() -> ReportKeyInputs {
        ReportKeyInputs {
            sample_id: 4,
            app_version: "1.0.0".to_string(),
            build_identity: "100:200".to_string(),
            template_sha256: "aa".to_string(),
            pack_bundle: "bundle-1".to_string(),
            genetic_sex: "male-like".to_string(),
            profile_data: "profile-1".to_string(),
            reference_files: vec!["clinvar.db|1:1|wal:none".to_string(), "dbsnp.db|absent".to_string()],
            registry: vec!["clinvar_variant_summary|h|1|2|v|3|4|5".to_string()],
            fallback_tables: vec!["gwas_reference|10".to_string()],
            gnomad_release: "4.1.1".to_string(),
            gnomad_cache: "empty".to_string(),
            liftover_chain: "9:9".to_string(),
        }
    }

    fn sample_report() -> Value {
        serde_json::json!({
            "schema_version": "2.0.0",
            "title": "Synthetic",
            "sections": [{ "name": "One", "markers": 3 }],
            "catalog_warnings": []
        })
    }

    // ---- the key ----

    #[test]
    fn the_key_is_stable_for_equal_inputs_and_looks_like_a_sha256() {
        let key = base_inputs().key();
        assert_eq!(key, base_inputs().key());
        assert_eq!(key.len(), 64);
        assert!(key.bytes().all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase()));
    }

    #[test]
    fn the_key_changes_when_any_single_input_changes() {
        let base = base_inputs();
        let base_key = base.key();
        let changes: Vec<(&str, Change)> = vec![
            ("sample_id", Box::new(|i: &mut ReportKeyInputs| i.sample_id += 1)),
            ("app_version", Box::new(|i: &mut ReportKeyInputs| i.app_version.push('1'))),
            ("build_identity", Box::new(|i: &mut ReportKeyInputs| i.build_identity = "101:200".into())),
            ("template_sha256", Box::new(|i: &mut ReportKeyInputs| i.template_sha256 = "ab".into())),
            ("pack_bundle", Box::new(|i: &mut ReportKeyInputs| i.pack_bundle = "bundle-2".into())),
            ("genetic_sex", Box::new(|i: &mut ReportKeyInputs| i.genetic_sex = "female-like".into())),
            ("profile_data", Box::new(|i: &mut ReportKeyInputs| i.profile_data = "profile-2".into())),
            ("reference file changed", Box::new(|i: &mut ReportKeyInputs| i.reference_files[0] = "clinvar.db|2:1|wal:none".into())),
            ("reference file appeared", Box::new(|i: &mut ReportKeyInputs| i.reference_files[1] = "dbsnp.db|5:5|wal:none".into())),
            ("reference file added", Box::new(|i: &mut ReportKeyInputs| i.reference_files.push("gwas.db|absent".into()))),
            ("registry row changed", Box::new(|i: &mut ReportKeyInputs| i.registry[0] = "clinvar_variant_summary|h|1|2|v|3|9|5".into())),
            ("registry row added", Box::new(|i: &mut ReportKeyInputs| i.registry.push("gwas_catalog|h|1|2|v|3|4|5".into()))),
            ("fallback table", Box::new(|i: &mut ReportKeyInputs| i.fallback_tables[0] = "gwas_reference|11".into())),
            ("gnomad_release", Box::new(|i: &mut ReportKeyInputs| i.gnomad_release = "4.2.0".into())),
            ("gnomad_cache", Box::new(|i: &mut ReportKeyInputs| i.gnomad_cache = "4.1.1/found:1:1:1:1".into())),
            ("liftover_chain", Box::new(|i: &mut ReportKeyInputs| i.liftover_chain = "9:10".into())),
        ];
        let mut seen = std::collections::HashSet::new();
        seen.insert(base_key.clone());
        for (name, change) in changes {
            let mut changed = base.clone();
            change(&mut changed);
            let key = changed.key();
            assert_ne!(key, base_key, "changing {name} must change the key");
            assert!(seen.insert(key), "changing {name} collided with another change");
        }
    }

    #[test]
    fn values_cannot_slide_between_neighbouring_fields() {
        let mut one = base_inputs();
        one.app_version = "ab".into();
        one.build_identity = "c".into();
        let mut two = base_inputs();
        two.app_version = "a".into();
        two.build_identity = "bc".into();
        assert_ne!(one.key(), two.key());

        let mut split = base_inputs();
        split.reference_files = vec!["ab".into(), "c".into()];
        let mut joined = base_inputs();
        joined.reference_files = vec!["a".into(), "bc".into()];
        assert_ne!(split.key(), joined.key());

        let mut moved = base_inputs();
        moved.registry = vec![];
        moved.fallback_tables = vec!["clinvar_variant_summary|h|1|2|v|3|4|5".into()];
        let mut original = base_inputs();
        original.registry = vec!["clinvar_variant_summary|h|1|2|v|3|4|5".into()];
        original.fallback_tables = vec![];
        assert_ne!(moved.key(), original.key());
    }

    // ---- hit, miss, corrupt ----

    #[test]
    fn a_stored_report_is_returned_for_the_same_key() {
        let data_dir = sample_data_dir("hit", 4);
        let key = base_inputs().key();
        let size = store(&data_dir, 4, &key, &sample_report()).expect("store");
        assert!(size > 0);
        match lookup(&data_dir, 4, &key) {
            CacheLookup::Hit(report) => assert_eq!(report, sample_report()),
            other => panic!("expected a hit, got {other:?}"),
        }
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn nothing_stored_is_a_miss() {
        let data_dir = sample_data_dir("empty", 4);
        assert!(matches!(lookup(&data_dir, 4, &base_inputs().key()), CacheLookup::Miss(CacheMiss::NoEntry)));
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn a_different_key_is_a_miss_and_a_rebuild_overwrites_the_entry() {
        let data_dir = sample_data_dir("stale", 4);
        let old_key = base_inputs().key();
        store(&data_dir, 4, &old_key, &sample_report()).expect("store");
        let mut changed = base_inputs();
        changed.gnomad_release = "4.2.0".into();
        let new_key = changed.key();
        assert!(matches!(lookup(&data_dir, 4, &new_key), CacheLookup::Miss(CacheMiss::KeyChanged)));

        let rebuilt = serde_json::json!({ "title": "Rebuilt", "sections": [] });
        store(&data_dir, 4, &new_key, &rebuilt).expect("overwrite");
        assert!(matches!(lookup(&data_dir, 4, &old_key), CacheLookup::Miss(CacheMiss::KeyChanged)));
        match lookup(&data_dir, 4, &new_key) {
            CacheLookup::Hit(report) => assert_eq!(report, rebuilt),
            other => panic!("expected a hit, got {other:?}"),
        }
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn an_entry_for_another_profile_is_never_served() {
        let data_dir = sample_data_dir("other", 4);
        let key = base_inputs().key();
        store(&data_dir, 4, &key, &sample_report()).expect("store");
        // Move the file to profile 5's folder, as a reused profile number could.
        fs::create_dir_all(paths::sample_dir(&data_dir, 5)).expect("sample dir 5");
        fs::rename(cache_path(&data_dir, 4), cache_path(&data_dir, 5)).expect("move");
        assert!(matches!(lookup(&data_dir, 5, &key), CacheLookup::Miss(CacheMiss::KeyChanged)));
        let _ = fs::remove_dir_all(&data_dir);
    }

    fn write_raw(data_dir: &Path, sample_id: i64, bytes: &[u8]) {
        fs::write(cache_path(data_dir, sample_id), bytes).expect("write raw");
    }

    #[test]
    fn corrupt_entries_are_misses_and_never_panic() {
        let data_dir = sample_data_dir("corrupt", 4);
        let key = base_inputs().key();
        store(&data_dir, 4, &key, &sample_report()).expect("store");
        let good = fs::read(cache_path(&data_dir, 4)).expect("read good");

        let mut flipped = good.clone();
        let last = flipped.len() - 3;
        flipped[last] ^= 0x01;
        let truncated = good[..good.len() - 10].to_vec();
        let mut appended = good.clone();
        appended.extend_from_slice(b"extra");
        let no_header = b"{\"title\":\"just a report\"}".to_vec();
        let bad_header = b"not json at all\nbody".to_vec();
        let mut long_header = vec![b'x'; MAX_HEADER_BYTES + 10];
        long_header.push(b'\n');
        let cases: Vec<(&str, Vec<u8>)> = vec![
            ("bit flip", flipped),
            ("truncated", truncated),
            ("appended", appended),
            ("no header", no_header),
            ("bad header", bad_header),
            ("long header", long_header),
            ("empty file", Vec::new()),
            ("binary", vec![0xFF, 0xFE, 0x00, b'\n', 0x80]),
        ];
        for (name, bytes) in cases {
            write_raw(&data_dir, 4, &bytes);
            match lookup(&data_dir, 4, &key) {
                CacheLookup::Miss(miss) => assert!(
                    matches!(miss, CacheMiss::Corrupt(_)),
                    "{name} should be corrupt, got {miss:?}"
                ),
                CacheLookup::Hit(_) => panic!("{name} must never be served"),
            }
        }

        // A rebuild repairs it.
        store(&data_dir, 4, &key, &sample_report()).expect("repair");
        assert!(matches!(lookup(&data_dir, 4, &key), CacheLookup::Hit(_)));
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn a_checksummed_body_that_is_not_a_report_object_is_corrupt() {
        let data_dir = sample_data_dir("notobject", 4);
        let key = base_inputs().key();
        store(&data_dir, 4, &key, &serde_json::json!(["not", "a", "report"])).expect("store");
        assert!(matches!(lookup(&data_dir, 4, &key), CacheLookup::Miss(CacheMiss::Corrupt("body"))));
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn an_entry_from_another_format_is_a_miss() {
        let data_dir = sample_data_dir("format", 4);
        let key = base_inputs().key();
        store(&data_dir, 4, &key, &sample_report()).expect("store");
        let text = fs::read_to_string(cache_path(&data_dir, 4)).expect("read");
        write_raw(&data_dir, 4, text.replacen("\"format\":1", "\"format\":99", 1).as_bytes());
        assert!(matches!(lookup(&data_dir, 4, &key), CacheLookup::Miss(CacheMiss::WrongFormat)));
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn an_oversized_entry_is_ignored_and_never_written() {
        let data_dir = sample_data_dir("big", 4);
        let key = base_inputs().key();
        store(&data_dir, 4, &key, &sample_report()).expect("store");
        let size = fs::metadata(cache_path(&data_dir, 4)).expect("meta").len();
        // Reading with a limit below the file size ignores the file without reading it.
        assert!(matches!(
            lookup_in(&cache_path(&data_dir, 4), 4, &key, size - 1),
            CacheLookup::Miss(CacheMiss::TooLarge(found)) if found == size
        ));
        assert!(matches!(lookup_in(&cache_path(&data_dir, 4), 4, &key, size), CacheLookup::Hit(_)));
        // Writing refuses a report that would exceed the limit and leaves the old entry alone.
        let huge = serde_json::json!({ "blob": "x".repeat(2_000) });
        assert!(store_in(&data_dir, 4, &key, &huge, 500).is_err());
        assert!(matches!(lookup(&data_dir, 4, &key), CacheLookup::Hit(_)));
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn a_directory_in_place_of_the_file_is_a_miss_not_a_crash() {
        let data_dir = sample_data_dir("dirfile", 4);
        fs::create_dir_all(cache_path(&data_dir, 4)).expect("dir as file");
        assert!(matches!(lookup(&data_dir, 4, "k"), CacheLookup::Miss(CacheMiss::Corrupt(_))));
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn storing_for_a_deleted_profile_does_not_recreate_its_folder() {
        let data_dir = temp_dir("gone");
        let result = store(&data_dir, 4, "k", &sample_report());
        assert!(result.is_err());
        assert!(!paths::sample_dir(&data_dir, 4).exists());
        let _ = fs::remove_dir_all(&data_dir);
    }

    // ---- deletion ----

    #[test]
    fn deleting_a_profile_removes_its_saved_report_and_stray_temp_files() {
        let data_dir = sample_data_dir("delete", 4);
        let key = base_inputs().key();
        store(&data_dir, 4, &key, &sample_report()).expect("store");
        let stray = paths::sample_dir(&data_dir, 4).join(format!(".{CACHE_FILE_NAME}.99.1.tmp"));
        fs::write(&stray, b"half written").expect("stray");
        let other = paths::sample_dir(&data_dir, 4).join("genome.db");
        fs::write(&other, b"database").expect("db stand-in");

        delete(&data_dir, 4).expect("delete");
        assert!(!cache_path(&data_dir, 4).exists());
        assert!(!stray.exists());
        assert!(other.exists(), "only the report cache is removed");
        assert!(matches!(lookup(&data_dir, 4, &key), CacheLookup::Miss(CacheMiss::NoEntry)));

        delete(&data_dir, 4).expect("deleting twice is fine");
        delete(&data_dir, 77).expect("deleting for a profile with no folder is fine");
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn removing_the_profile_folder_removes_the_saved_report() {
        // `delete_sample_with_id_reuse` and the erase-all path remove the whole profile folder.
        let data_dir = sample_data_dir("folder", 4);
        store(&data_dir, 4, "k", &sample_report()).expect("store");
        fs::remove_dir_all(paths::sample_dir(&data_dir, 4)).expect("remove folder");
        assert!(!cache_path(&data_dir, 4).exists());
        let _ = fs::remove_dir_all(&data_dir);
    }

    // ---- what is read to build the key ----

    fn profile_db(dir: &Path) -> PathBuf {
        let path = dir.join("genome.db");
        let conn = Connection::open(&path).expect("open profile db");
        conn.execute_batch(
            "CREATE TABLE genotypes (sample_id INTEGER NOT NULL, rsid TEXT NOT NULL, chromosome TEXT NOT NULL,
                 position_grch37 INTEGER, position_grch38 INTEGER, allele1 TEXT NOT NULL, allele2 TEXT NOT NULL,
                 PRIMARY KEY (sample_id, rsid));
             CREATE TABLE sequence_variants (sample_id INTEGER NOT NULL, chromosome TEXT NOT NULL, position INTEGER NOT NULL,
                 ref_allele TEXT NOT NULL, alt_allele TEXT NOT NULL, copies INTEGER NOT NULL,
                 ploidy INTEGER NOT NULL DEFAULT 2, rsid TEXT NOT NULL DEFAULT '',
                 PRIMARY KEY (sample_id, chromosome, position, ref_allele, alt_allele)) WITHOUT ROWID;
             CREATE TABLE import_provenance (import_id TEXT PRIMARY KEY, source_file_sha256 TEXT NOT NULL,
                 accepted_rows INTEGER NOT NULL DEFAULT 0, imported_at TEXT NOT NULL DEFAULT 'then');
             CREATE TABLE chat_messages (id INTEGER PRIMARY KEY, body TEXT);
             INSERT INTO genotypes VALUES (4, 'rs1', '1', 10, 100, 'A', 'G');
             INSERT INTO genotypes VALUES (4, 'rs2', '2', 20, 200, 'C', 'C');
             INSERT INTO genotypes VALUES (5, 'rs1', '1', 10, 100, 'T', 'T');
             INSERT INTO import_provenance (import_id, source_file_sha256, accepted_rows) VALUES ('imp-1', 'abc', 2);",
        )
        .expect("schema");
        path
    }

    fn fingerprint(path: &Path) -> String {
        profile_data_fingerprint(path, 4).expect("fingerprint")
    }

    #[test]
    fn the_profile_fingerprint_follows_the_calls_and_nothing_else() {
        let dir = temp_dir("fingerprint");
        let path = profile_db(&dir);
        let before = fingerprint(&path);
        assert_eq!(before, fingerprint(&path), "reading twice gives the same hash");

        let conn = Connection::open(&path).expect("reopen");
        // Unrelated rows (chat, another profile) do not matter.
        conn.execute("INSERT INTO chat_messages (body) VALUES ('hello')", []).unwrap();
        conn.execute("UPDATE genotypes SET allele1 = 'G' WHERE sample_id = 5", []).unwrap();
        assert_eq!(before, fingerprint(&path));

        // A changed call, an extra call, a removed call and a changed coordinate each change it.
        let mut seen = std::collections::HashSet::new();
        seen.insert(before.clone());
        let edits = [
            "UPDATE genotypes SET allele2 = 'T' WHERE sample_id = 4 AND rsid = 'rs1'",
            "UPDATE genotypes SET position_grch38 = 201 WHERE sample_id = 4 AND rsid = 'rs2'",
            "INSERT INTO genotypes VALUES (4, 'rs3', '3', 30, 300, 'A', 'A')",
            "DELETE FROM genotypes WHERE sample_id = 4 AND rsid = 'rs2'",
            "INSERT INTO sequence_variants VALUES (4, '7', 5, 'A', 'T', 1, 2, '')",
            "UPDATE import_provenance SET import_id = 'imp-2'",
        ];
        for edit in edits {
            conn.execute(edit, []).unwrap();
            assert!(seen.insert(fingerprint(&path)), "this edit must change the fingerprint: {edit}");
        }
        drop(conn);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_profile_fingerprint_survives_a_wal_checkpoint_and_reopen() {
        let dir = temp_dir("wal");
        let path = profile_db(&dir);
        let before = fingerprint(&path);
        let conn = Connection::open(&path).expect("reopen");
        let _ = conn.query_row("PRAGMA journal_mode = WAL", [], |row| row.get::<_, String>(0));
        conn.execute("INSERT INTO chat_messages (body) VALUES ('x')", []).unwrap();
        let _ = conn.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |row| row.get::<_, i64>(0));
        drop(conn);
        assert_eq!(before, fingerprint(&path));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_missing_or_unreadable_profile_database_means_no_fingerprint() {
        let dir = temp_dir("nofingerprint");
        assert!(profile_data_fingerprint(&dir.join("absent.db"), 4).is_err());
        let broken = dir.join("broken.db");
        fs::write(&broken, b"this is not a database").unwrap();
        assert!(profile_data_fingerprint(&broken, 4).is_err());
        // A database without the calls table cannot prove anything either.
        let bare = dir.join("bare.db");
        Connection::open(&bare).unwrap().execute_batch("CREATE TABLE other (x INTEGER)").unwrap();
        assert!(profile_data_fingerprint(&bare, 4).is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_sidecar_identity_follows_its_size_time_and_non_empty_log() {
        let dir = temp_dir("sidecar");
        assert_eq!(sidecar_identity(&dir, "clinvar.db"), "clinvar.db|absent");
        fs::write(dir.join("clinvar.db"), b"one").unwrap();
        let first = sidecar_identity(&dir, "clinvar.db");
        assert!(first.ends_with("|wal:none"), "{first}");

        // An empty log (what opening a database in write-ahead mode creates) changes nothing.
        fs::write(dir.join("clinvar.db-wal"), b"").unwrap();
        assert_eq!(first, sidecar_identity(&dir, "clinvar.db"));

        // Unflushed writes in the log do.
        fs::write(dir.join("clinvar.db-wal"), b"frames").unwrap();
        let with_log = sidecar_identity(&dir, "clinvar.db");
        assert_ne!(first, with_log);

        // A different size does.
        fs::write(dir.join("clinvar.db"), b"longer content").unwrap();
        assert_ne!(with_log, sidecar_identity(&dir, "clinvar.db"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn reference_facts_follow_the_registry_release_and_frequency_cache() {
        let dir = temp_dir("facts");
        let path = dir.join("genomics_reference.db");
        // Absent file: a fixed "nothing here" answer, not an error.
        let none = read_reference_facts(&path).expect("absent file");
        assert!(none.registry.is_empty() && none.gnomad_release == "none");

        let conn = Connection::open(&path).unwrap();
        conn.execute_batch(
            "CREATE TABLE offline_asset_registry (asset_id TEXT PRIMARY KEY, tier INTEGER NOT NULL DEFAULT 0,
                 local_sha256 TEXT, local_bytes INTEGER NOT NULL DEFAULT 0, row_count INTEGER NOT NULL DEFAULT 0,
                 version_label TEXT, synced_at INTEGER NOT NULL DEFAULT 0, indexed_at INTEGER, downloaded_at INTEGER,
                 checked_at INTEGER, update_available INTEGER NOT NULL DEFAULT 0);
             CREATE TABLE gnomad_config (id INTEGER PRIMARY KEY, release TEXT NOT NULL);
             CREATE TABLE gnomad_variant_cache (cache_id TEXT PRIMARY KEY, release TEXT NOT NULL,
                 lookup_status TEXT NOT NULL, fetched_at INTEGER NOT NULL);
             INSERT INTO offline_asset_registry (asset_id, local_sha256, local_bytes, row_count, version_label, synced_at, indexed_at)
                 VALUES ('clinvar_variant_summary', 'sha', 10, 5, 'v1', 100, 101);
             INSERT INTO gnomad_config VALUES (1, '4.1.1');",
        )
        .unwrap();
        let first = read_reference_facts(&path).expect("facts");
        assert_eq!(first.gnomad_release, "4.1.1");
        assert_eq!(first.gnomad_cache, "empty");
        assert_eq!(first.registry.len(), 1);
        assert!(first.fallback_tables.iter().all(|entry| entry.ends_with("|absent")));

        // A remote update check rewrites these columns constantly: it must not change the facts.
        conn.execute("UPDATE offline_asset_registry SET checked_at = 999, update_available = 1", []).unwrap();
        assert_eq!(first.registry, read_reference_facts(&path).unwrap().registry);

        // An import or download does.
        conn.execute("UPDATE offline_asset_registry SET indexed_at = 202, row_count = 6", []).unwrap();
        assert_ne!(first.registry, read_reference_facts(&path).unwrap().registry);

        // New frequency rows, a status change and a new release each change the cache fact.
        conn.execute("INSERT INTO gnomad_variant_cache VALUES ('a', '4.1.1', 'found', 50)", []).unwrap();
        let one_row = read_reference_facts(&path).unwrap().gnomad_cache;
        assert_ne!(first.gnomad_cache, one_row);
        conn.execute("UPDATE gnomad_variant_cache SET lookup_status = 'stale_release'", []).unwrap();
        let restated = read_reference_facts(&path).unwrap().gnomad_cache;
        assert_ne!(one_row, restated);
        conn.execute("UPDATE gnomad_config SET release = '4.2.0'", []).unwrap();
        assert_eq!(read_reference_facts(&path).unwrap().gnomad_release, "4.2.0");
        drop(conn);
        let _ = fs::remove_dir_all(&dir);
    }

    // ---- reusing the profile fingerprint ----

    fn age_file(path: &Path, seconds: u64) {
        let file = fs::OpenOptions::new().write(true).open(path).expect("open to age");
        file.set_modified(SystemTime::now() - Duration::from_secs(seconds)).expect("set mtime");
    }

    fn stored_fingerprint_path(db: &Path) -> PathBuf {
        db.parent().unwrap().join(FINGERPRINT_FILE_NAME)
    }

    fn overwrite_stored_fingerprint(db: &Path, value: &str) {
        let path = stored_fingerprint_path(db);
        let mut stored: StoredFingerprint = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
        stored.fingerprint = value.to_string();
        fs::write(&path, serde_json::to_vec(&stored).unwrap()).unwrap();
    }

    #[test]
    fn an_unchanged_old_profile_reuses_its_stored_fingerprint_without_hashing_again() {
        let dir = temp_dir("fp-reuse");
        let path = profile_db(&dir);
        age_file(&path, 3600);
        let real = profile_data_fingerprint(&path, 4).unwrap();
        assert_eq!(profile_data_fingerprint_cached(&path, 4).unwrap(), real);
        assert!(stored_fingerprint_path(&path).is_file());
        // A marker in the stored value proves the second call read it instead of hashing.
        overwrite_stored_fingerprint(&path, "marker");
        assert_eq!(profile_data_fingerprint_cached(&path, 4).unwrap(), "marker");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_profile_written_moments_ago_is_always_hashed_again() {
        let dir = temp_dir("fp-racy");
        let path = profile_db(&dir);
        let real = profile_data_fingerprint(&path, 4).unwrap();
        assert_eq!(profile_data_fingerprint_cached(&path, 4).unwrap(), real);
        overwrite_stored_fingerprint(&path, "marker");
        // The file is newer than the racy margin, so the stored value is not trusted.
        assert_eq!(profile_data_fingerprint_cached(&path, 4).unwrap(), real);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn any_write_to_the_profile_database_changes_the_identity_and_forces_a_new_hash() {
        let dir = temp_dir("fp-write");
        let path = profile_db(&dir);
        age_file(&path, 3600);
        let before = profile_data_fingerprint_cached(&path, 4).unwrap();
        let conn = Connection::open(&path).unwrap();
        conn.execute("UPDATE genotypes SET allele2 = 'T' WHERE sample_id = 4 AND rsid = 'rs1'", []).unwrap();
        drop(conn);
        let after = profile_data_fingerprint_cached(&path, 4).unwrap();
        assert_ne!(before, after, "a changed call must never keep the old fingerprint");
        assert_eq!(after, profile_data_fingerprint(&path, 4).unwrap());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_write_that_stays_in_the_write_ahead_log_is_seen() {
        let dir = temp_dir("fp-wal");
        let path = profile_db(&dir);
        let conn = Connection::open(&path).unwrap();
        let _ = conn.query_row("PRAGMA journal_mode = WAL", [], |row| row.get::<_, String>(0));
        conn.execute("INSERT INTO chat_messages (body) VALUES ('before')", []).unwrap();
        let _ = conn.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |row| row.get::<_, i64>(0));
        age_file(&path, 3600);
        let before = profile_data_fingerprint_cached(&path, 4).unwrap();
        // The connection stays open, so this commit lives in the -wal file and the main file is untouched.
        conn.execute("UPDATE genotypes SET allele1 = 'T' WHERE sample_id = 4 AND rsid = 'rs2'", []).unwrap();
        let after = profile_data_fingerprint_cached(&path, 4).unwrap();
        assert_ne!(before, after);
        drop(conn);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_stored_fingerprint_for_another_profile_or_a_damaged_one_is_ignored() {
        let dir = temp_dir("fp-foreign");
        let path = profile_db(&dir);
        age_file(&path, 3600);
        let real = profile_data_fingerprint_cached(&path, 4).unwrap();
        overwrite_stored_fingerprint(&path, "marker");
        // Asked for another profile id: the stored value does not apply (and the hash differs by id).
        assert_ne!(profile_data_fingerprint_cached(&path, 5).unwrap(), "marker");
        fs::write(stored_fingerprint_path(&path), b"{ not json").unwrap();
        assert_eq!(profile_data_fingerprint_cached(&path, 4).unwrap(), real);
        fs::write(stored_fingerprint_path(&path), vec![b'x'; 10_000]).unwrap();
        assert_eq!(profile_data_fingerprint_cached(&path, 4).unwrap(), real);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_missing_profile_database_still_means_no_fingerprint_and_deleting_the_profile_removes_the_stored_one() {
        let data_dir = sample_data_dir("fp-delete", 4);
        let sample_dir = paths::sample_dir(&data_dir, 4);
        assert!(profile_data_fingerprint_cached(&sample_dir.join("genome.db"), 4).is_err());
        let path = profile_db(&sample_dir);
        age_file(&path, 3600);
        profile_data_fingerprint_cached(&path, 4).unwrap();
        assert!(stored_fingerprint_path(&path).is_file());
        fs::write(sample_dir.join(format!(".{FINGERPRINT_FILE_NAME}.1.1.tmp")), b"half").unwrap();
        delete(&data_dir, 4).unwrap();
        assert!(!stored_fingerprint_path(&path).exists());
        assert!(!sample_dir.join(format!(".{FINGERPRINT_FILE_NAME}.1.1.tmp")).exists());
        let _ = fs::remove_dir_all(&data_dir);
    }
}
