// ./src-tauri/src/offline/sync.rs
use super::compress::{
    DEFAULT_COMPRESSION_THRESHOLD_BYTES, compress_if_large, resolve_local_asset_path,
};
use super::asset_state::{
    AssetStage, SnapshotInput, StageDetail, build_snapshot, emit_asset_state, known_error_kind,
    local_file_facts as stat_file_facts,
};
use super::download::{
    DEFAULT_MAX_ATTEMPTS, DownloadOptions, RemoteHead, RemoteProbeMethod, TransferEvent,
    download_cancelled, download_stop_count, download_to_path_with, probe_remote, remote_changed,
    reset_download_cancel, sha256_file, verify_local_hash_sidecar,
};
use super::import_clingen::import_clingen_gene_validity;
use super::import_clinvar::import_clinvar_variant_summary;
use super::import_clinvar_submission::import_clinvar_submission_summary;
use super::import_dbsnp::{import_dbsnp_merged, import_dbsnp_withdrawn};
use super::import_mane::import_mane_summary;
use super::import_pharmgkb::{import_pharmgkb_clinical_variants, import_pharmgkb_genes};
use super::manifest::{
    AssetKind, OfflineAssetDef, OfflineAssetId, OfflineAssetStatus, OfflineTierStatus, all_assets,
    asset_def, local_path, tier_budget_bytes,
};
use super::registry::{
    ProbeWrite, RegistryRow, catalog_sidecar_file, catalog_table_for, indexed_row_count,
    import_pending, read_registry, record_remote_probes, row_count_for_asset, table_has_rows,
    table_max_rowid, upsert_registry,
};
use super::scheduler::{self, ByteBudget, Job, JobState, MAX_PARALLEL_DOWNLOADS};
use super::schema::migrate_offline_schema;
use super::storage::{
    AssetNeed, FreeSpace, Shortfall, SpaceLedger, available_bytes, check_space, partial_len,
    registry_row_count, same_volume,
};
use super::tier2::{
    build_variant_locus_all_samples, build_variant_locus_for_sample_in_data_dir, ensure_tier2_meta,
};
use crate::paths;
use crate::research::references::import_gwas_from_local_files;
use rusqlite::Connection;
use rusqlite::OptionalExtension;
use serde::Serialize;
use futures_util::FutureExt;
use futures_util::future::{BoxFuture, Shared};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, LazyLock, Mutex as StdMutex, OnceLock, PoisonError};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex as AsyncMutex;
use tokio::task::JoinSet;

/// Cooperative cancel for long catalog imports (dbSNP / ClinVar).
static IMPORT_CANCEL: AtomicBool = AtomicBool::new(false);

pub fn reset_offline_import_cancel() {
    IMPORT_CANCEL.store(false, Ordering::SeqCst);
}

pub fn cancel_offline_import() {
    IMPORT_STOPS.fetch_add(1, Ordering::SeqCst);
    IMPORT_CANCEL.store(true, Ordering::SeqCst);
}

/// How many import stops were asked for (see `stop_count`).
static IMPORT_STOPS: AtomicU64 = AtomicU64::new(0);

/// Every stop asked for so far, downloads and imports. It only grows, so a run that waited its
/// turn can tell that the person pressed Stop or Cancel meanwhile.
fn stop_count() -> u64 {
    download_stop_count() + IMPORT_STOPS.load(Ordering::SeqCst)
}

/// What the run holding the resource lock is working on, for "Queued behind …".
static RUNNING_LABEL: StdMutex<String> = StdMutex::new(String::new());

fn set_running_label(label: &str) {
    let mut running = lock_ignoring_poison(&RUNNING_LABEL);
    running.clear();
    running.push_str(label);
}

/// Clears the running label however the run ends.
struct RunningLabel;

impl Drop for RunningLabel {
    fn drop(&mut self) {
        set_running_label("");
    }
}

fn run_label(ids: &[OfflineAssetId]) -> String {
    let mut labels = ids.iter().filter_map(|id| asset_def(*id)).map(|def| def.label);
    let first = labels.next().unwrap_or("another download");
    match labels.count() {
        0 => first.to_string(),
        more => format!("{first} and {more} more"),
    }
}

fn queued_message(running: &str) -> String {
    if running.is_empty() {
        "Queued behind another reference task…".to_string()
    } else {
        format!("Queued behind {running}…")
    }
}

/// The result of a run the person stopped while it was still waiting its turn.
fn stopped_before_start(ids: &[OfflineAssetId], ensure_tiers: &[u8]) -> Vec<OfflineSyncResult> {
    let mut sink = ResultSink::new(ensure_tiers.iter().copied());
    for def in ids.iter().filter_map(|id| asset_def(*id)) {
        sink.message(def.tier, format!("{} download cancelled", def.label));
        sink.cancelled(def.tier, def.id.as_str());
    }
    sink.into_vec()
}

pub fn is_offline_import_cancelled() -> bool {
    IMPORT_CANCEL.load(Ordering::SeqCst)
}

/// Serializes SQLite import work so downloads can run in parallel safely.
pub(super) fn import_mutex() -> &'static AsyncMutex<()> {
    static LOCK: OnceLock<AsyncMutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| AsyncMutex::new(()))
}

/// Serializes source downloads/imports with explicit deletion operations.
pub(super) fn resource_operation_mutex() -> &'static AsyncMutex<()> {
    static LOCK: OnceLock<AsyncMutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| AsyncMutex::new(()))
}

/// True while a reference download, import, deletion or purge holds the resource lock. A try-lock: it never
/// waits and never blocks the caller, so a report can say "reference data is still being prepared" instead
/// of looking stuck.
pub fn reference_work_in_progress() -> bool {
    resource_operation_mutex().try_lock().is_err()
}

/// Takes the reference-work lock when nobody holds it, for work that rewrites a reference file in the background
/// (the one-time ClinVar report-index step). `None` means a download, import or deletion is running: skip and
/// try again on the next start rather than queueing behind it or fighting it for the same file.
pub fn try_begin_reference_work() -> Option<tokio::sync::MutexGuard<'static, ()>> {
    resource_operation_mutex().try_lock().ok()
}

/// Sync phases are download (1) then import (2). There is no separate finalize step.
const SYNC_TOTAL_STEPS: u8 = 2;

/// Payload for `offline:sync_phase`. `extra` object keys (for example `tier`,
/// `asset_count`, `state`) are merged in so the loading UI can show real
/// structure without parsing the human-readable message.
fn sync_phase_payload(
    asset_id: &str,
    phase: &str,
    step: u8,
    message: &str,
    extra: serde_json::Value,
) -> serde_json::Value {
    let label = OfflineAssetId::from_str_id(asset_id)
        .and_then(asset_def)
        .map(|def| def.label);
    let mut payload = serde_json::json!({
        "asset_id": asset_id,
        "label": label,
        "phase": phase,
        "step": step,
        "total_steps": SYNC_TOTAL_STEPS,
        "message": message,
    });
    if let (Some(target), Some(extra)) = (payload.as_object_mut(), extra.as_object()) {
        for (key, value) in extra {
            target.insert(key.clone(), value.clone());
        }
    }
    payload
}

fn emit_sync_phase(
    app: Option<&AppHandle>,
    asset_id: &str,
    phase: &str,
    step: u8,
    message: &str,
) {
    emit_sync_phase_with(app, asset_id, phase, step, message, serde_json::Value::Null);
}

fn emit_sync_phase_with(
    app: Option<&AppHandle>,
    asset_id: &str,
    phase: &str,
    step: u8,
    message: &str,
    extra: serde_json::Value,
) {
    if let Some(handle) = app {
        let _ = handle.emit(
            "offline:sync_phase",
            sync_phase_payload(asset_id, phase, step, message, extra),
        );
    }
}

pub(crate) fn get_custom_download_dir_from_db(db_path: &Path) -> Option<PathBuf> {
    // A plain, lightweight open of the app database: no catalog ATTACH, no WAL pragmas, no
    // schema migration, and it never creates the file. Only the one setting is read.
    let conn = Connection::open_with_flags(
        db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .ok()?;
    let _ = conn.busy_timeout(Duration::from_millis(2_000));
    let val: Option<String> = conn
        .query_row(
            "SELECT value FROM app_metadata WHERE key = 'custom_download_dir'",
            [],
            |row| row.get(0),
        )
        .optional()
        .ok()
        .flatten();
    if let Some(s) = val {
        let trimmed = s.trim();
        if !trimmed.is_empty() {
            return Some(PathBuf::from(trimmed));
        }
    }
    None
}

/// Resolve the canonical on-disk liftover path, including a configured custom
/// download directory, so legacy commands and offline sync inspect the same asset.
pub fn liftover_chain_path(data_dir: &Path, db_path: &Path) -> PathBuf {
    let custom_dir = get_custom_download_dir_from_db(db_path);
    let definition = asset_def(OfflineAssetId::LiftoverChain)
        .expect("canonical liftover asset must exist in the offline manifest");
    super::manifest::local_path(data_dir, custom_dir.as_deref(), definition)
}

fn managed_asset_path(
    data_dir: &Path,
    custom_dir: Option<&Path>,
    definition: &OfflineAssetDef,
) -> PathBuf {
    let custom_dir = if definition.id == OfflineAssetId::GnomadIndexManifest {
        None
    } else {
        custom_dir
    };
    local_path(data_dir, custom_dir, definition)
}

#[derive(Debug, Clone, Serialize)]
pub struct OfflineIndexedSummary {
    pub gwas_rows: u64,
    pub clinvar_rows: u64,
    pub variant_locus_rows: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct OfflineUpdateCheck {
    pub checked_at: i64,
    pub tiers: Vec<OfflineTierStatus>,
    pub total_updates_available: u32,
    pub indexed_summary: OfflineIndexedSummary,
    pub remote_check: OfflineRemoteCheckStatus,
    pub runtime_artifacts: OfflineRuntimeArtifactStatus,
    /// `true` only for the network-free local inventory (`get_local_offline_inventory`):
    /// nothing was asked of any publisher and update flags are the last saved ones.
    /// Left out of the JSON when `false` so the existing command keeps its shape.
    #[serde(default, skip_serializing_if = "is_false")]
    pub inventory_only: bool,
}

fn is_false(value: &bool) -> bool {
    !*value
}

/// Aggregate status for generated runtime artifacts.
///
/// This deliberately reports counts and bytes only. It does not expose paths,
/// filenames, cache keys, sample data, or genotype values. SQLite WAL/SHM
/// files are reported as sidecars, not as stale locks: they may be expected
/// while the app is open and must not be deleted by an update check.
#[derive(Debug, Clone, Serialize)]
pub struct OfflineRuntimeArtifactStatus {
    pub partial_download_files: u32,
    pub partial_download_bytes: u64,
    pub sqlite_sidecar_files: u32,
    pub rebuildable_cache_rows: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct OfflineRemoteCheckStatus {
    pub assets_checked: u32,
    pub assets_failed: u32,
    pub head_fallbacks: u32,
    pub timed_out: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct OfflineSyncResult {
    pub tier: u8,
    pub assets_synced: Vec<String>,
    pub messages: Vec<String>,
    pub errors: Vec<String>,
    /// Assets the person stopped. They are neither synced nor failed.
    pub cancelled: Vec<String>,
}

fn with_conn<T>(
    db_path: &Path,
    f: impl FnOnce(&Connection) -> Result<T, String>,
) -> Result<T, String> {
    let conn = crate::db::connect(db_path).map_err(|e| e.to_string())?;
    migrate_offline_schema(&conn).map_err(|e| e.to_string())?;
    f(&conn)
}

fn format_byte_size(n: u64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = KB * 1024.0;
    const GB: f64 = MB * 1024.0;
    let n = n as f64;
    if n >= GB {
        format!("{:.2} GB", n / GB)
    } else if n >= MB {
        format!("{:.2} MB", n / MB)
    } else if n >= KB {
        format!("{:.2} KB", n / KB)
    } else {
        format!("{n} B")
    }
}

fn display_size_for(def: &OfflineAssetDef, remote_len: Option<u64>) -> String {
    match remote_len {
        Some(n) if n > 0 => format!("~{}", format_byte_size(n)),
        _ => def.display_size.to_string(),
    }
}

/// Rows the semantic checks look at. A healthy index answers on its first rows, and the cap keeps an
/// old index from costing a full table scan on every status check.
const SEMANTIC_SAMPLE_ROWS: u32 = 20_000;

/// Returns true when a catalog has rows but its meaning-bearing columns are
/// empty. This catches a silent schema drift that a row-count-only freshness
/// check cannot see (for example, ClinPGx rows imported without chemicals or
/// phenotypes). Looks at no more than [`SEMANTIC_SAMPLE_ROWS`] rows.
fn asset_semantic_refresh_required(conn: &Connection, asset_id: OfflineAssetId) -> bool {
    if asset_id == OfflineAssetId::GwasCatalog {
        return gwas_lacks_allele_details(conn);
    }
    if asset_id == OfflineAssetId::ClinvarVariantSummary {
        return clinvar_lacks_variants_without_rsids(conn);
    }
    if asset_id == OfflineAssetId::DbsnpWithdrawnJson {
        return dbsnp_lost_withdrawn_flags(conn);
    }
    if asset_id != OfflineAssetId::PharmgkbClinicalVariants {
        return false;
    }
    let table = if super::schema::schema_attached(conn, "pharmgkb") {
        "pharmgkb.pharmgkb_clinical_variants"
    } else {
        "reference.pharmgkb_clinical_variants"
    };
    if !table_has_rows(conn, table) {
        return false;
    }
    let has_annotation: bool = conn
        .query_row(
            &format!(
                "SELECT EXISTS(SELECT 1 FROM (SELECT drug, phenotype FROM {table} LIMIT {SEMANTIC_SAMPLE_ROWS})
                 WHERE trim(COALESCE(drug, '')) <> '' OR trim(COALESCE(phenotype, '')) <> '')"
            ),
            [],
            |row| row.get(0),
        )
        .unwrap_or(true);
    !has_annotation
}

/// True when the GWAS catalog has rows but none of them carries the reported risk allele. Databases imported by
/// older versions kept only the trait and p-value, so cards could not say which version of a variant a study
/// measured or which way it pushes. One matching row is enough, so a current database answers on the first row;
/// an old one is checked over a bounded sample (never the whole table) until it is re-imported from the file
/// already on disk.
fn gwas_lacks_allele_details(conn: &Connection) -> bool {
    let table = if super::schema::schema_attached(conn, "gwas") {
        "gwas.gwas_reference"
    } else {
        "reference.gwas_reference"
    };
    if !table_has_rows(conn, table) {
        return false;
    }
    let has_allele: bool = conn
        .query_row(
            &format!(
                "SELECT EXISTS(SELECT 1 FROM (SELECT associations_json FROM {table} LIMIT {SEMANTIC_SAMPLE_ROWS})
                 WHERE associations_json LIKE '%reported_risk_allele%')"
            ),
            [],
            |row| row.get(0),
        )
        .unwrap_or(true);
    !has_allele
}

/// True when the installed ClinVar index has rows but none without a dbSNP rsID. Indexes built by older versions
/// dropped those variants, which are about one in four pathogenic variants, so a sequencing file could
/// not be matched against them and gene coverage looked better than it was. Re-importing the file already on disk
/// (or downloading the current one) adds them. A fresh index always contains some, so this settles after one refresh.
/// Both queries are index lookups (`idx_clinvar_reference_rsid`), not scans.
fn clinvar_lacks_variants_without_rsids(conn: &Connection) -> bool {
    if !super::schema::schema_attached(conn, "clinvar") {
        return false;
    }
    if !table_has_rows(conn, "clinvar.clinvar_reference") {
        return false;
    }
    let has_unindexed: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM clinvar.clinvar_reference WHERE rsid = '')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(true);
    !has_unindexed
}

/// True when the withdrawn import is recorded but the database holds no withdrawn flag: older versions erased
/// the flags when the merged file was imported again. Index lookups only.
fn dbsnp_lost_withdrawn_flags(conn: &Connection) -> bool {
    let recorded = read_registry(conn, OfflineAssetId::DbsnpWithdrawnJson.as_str())
        .is_some_and(|row| row.indexed_at.is_some());
    if !recorded
        || !super::schema::schema_attached(conn, "dbsnp")
        || !table_has_rows(conn, "dbsnp.rsid_aliases")
    {
        return false;
    }
    let has_flag: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM dbsnp.rsid_aliases WHERE withdrawn = 1)",
            [],
            |row| row.get(0),
        )
        .unwrap_or(true);
    !has_flag
}

/// True when this asset's own import is on record with rows. A new download keeps the record
/// (see `import_pending`); only deleting the database clears it.
fn has_recorded_import(registry: Option<&RegistryRow>) -> bool {
    registry.is_some_and(|row| row.indexed_at.is_some() && row.row_count > 0)
}

const APP_OWNED_SQLITE_DATABASES: &[&str] = &[
    "api_cache.db",
    "genomics_reference.db",
    "clinvar.db",
    "clinvar_submissions.db",
    "dbsnp.db",
    "gwas.db",
    "pharmgkb.db",
    "clingen.db",
    "mane.db",
];

fn add_partial_download(path: &Path, files: &mut u32, bytes: &mut u64) {
    let Ok(metadata) = std::fs::metadata(path) else {
        return;
    };
    if !metadata.is_file() {
        return;
    }
    *files = files.saturating_add(1);
    *bytes = bytes.saturating_add(metadata.len());
}

/// Scan only the known reference-download directories, with a fixed depth.
/// In particular, this never walks `samples/`, `exports/`, or the data root.
fn scan_partial_downloads(dir: &Path, remaining_depth: u8, files: &mut u32, bytes: &mut u64) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_file() {
            if path
                .file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.ends_with(".part"))
            {
                add_partial_download(&path, files, bytes);
            }
        } else if file_type.is_dir() && remaining_depth > 0 {
            scan_partial_downloads(&path, remaining_depth - 1, files, bytes);
        }
    }
}

/// Constant-time registry-side estimate of cache rows (highest row id), never a table scan.
fn cache_row_estimate(conn: &Connection) -> u64 {
    if super::schema::schema_attached(conn, "api_cache_db") {
        table_max_rowid(conn, "api_cache_db.api_cache")
            .saturating_add(table_max_rowid(conn, "api_cache_db.api_cache_entries"))
    } else {
        0
    }
}

/// Runtime artifact status from file metadata only (no database access). The cache-row field
/// is 0 here; [`collect_runtime_artifacts`] fills it from the registry connection.
pub(super) fn collect_file_artifacts(
    data_dir: &Path,
    custom_dir: Option<&Path>,
) -> OfflineRuntimeArtifactStatus {
    let mut bases = vec![data_dir.to_path_buf()];
    if let Some(custom) = custom_dir
        && custom != data_dir
    {
        bases.push(custom.to_path_buf());
    }

    let mut partial_download_files = 0u32;
    let mut partial_download_bytes = 0u64;
    for base in bases {
        // The chain is the only known root-level download target.
        add_partial_download(
            &base.join("GRCh37_to_GRCh38.chain.gz.part"),
            &mut partial_download_files,
            &mut partial_download_bytes,
        );
        // GWAS downloads live directly in references; other catalog downloads
        // live one directory below raw_downloads/<category>/.
        scan_partial_downloads(
            &base.join("references"),
            0,
            &mut partial_download_files,
            &mut partial_download_bytes,
        );
        scan_partial_downloads(
            &base.join("raw_downloads"),
            1,
            &mut partial_download_files,
            &mut partial_download_bytes,
        );
        scan_partial_downloads(
            &base.join("gnomad_indexes"),
            0,
            &mut partial_download_files,
            &mut partial_download_bytes,
        );
    }

    let sqlite_sidecar_files = APP_OWNED_SQLITE_DATABASES
        .iter()
        .flat_map(|database| [format!("{database}-wal"), format!("{database}-shm")])
        .map(|suffix| data_dir.join(suffix))
        .filter(|path| path.is_file())
        .count() as u32;

    OfflineRuntimeArtifactStatus {
        partial_download_files,
        partial_download_bytes,
        sqlite_sidecar_files,
        rebuildable_cache_rows: 0,
    }
}

fn collect_runtime_artifacts(
    data_dir: &Path,
    custom_dir: Option<&Path>,
    conn: &Connection,
) -> OfflineRuntimeArtifactStatus {
    let mut status = collect_file_artifacts(data_dir, custom_dir);
    status.rebuildable_cache_rows = cache_row_estimate(conn);
    status
}

/// One saved-or-pending remote check of one source.
struct UpdateProbe {
    id: OfflineAssetId,
    tier: u8,
    url: String,
    etag: Option<String>,
    last_modified: Option<String>,
    content_length: Option<i64>,
    version_label: Option<String>,
    /// The asset is not installed: only its remote size is wanted (shown as "~N MB").
    size_only: bool,
}

/// A source that answered.
struct ProbeAnswer {
    id: OfflineAssetId,
    tier: u8,
    url: String,
    newer: bool,
    head: RemoteHead,
    method: RemoteProbeMethod,
    millis: u64,
    size_only: bool,
}

/// Everything one network phase learned. Nothing here touches a database.
#[derive(Default)]
struct ProbeBatch {
    answers: Vec<ProbeAnswer>,
    /// Plain-language reason per asset id whose remote check did not complete.
    failures: HashMap<String, String>,
    head_fallbacks: u32,
    checked: u32,
}

struct RemoteProbeSummary {
    assets_checked: u32,
    assets_failed: u32,
    head_fallbacks: u32,
    /// Plain-language reason per asset id whose remote check did not complete.
    failures: HashMap<String, String>,
}

impl RemoteProbeSummary {
    fn empty() -> Self {
        Self {
            assets_checked: 0,
            assets_failed: 0,
            head_fallbacks: 0,
            failures: HashMap::new(),
        }
    }
}

/// How long the whole remote check may take. Sources such as NCBI and EBI are
/// sometimes slow to answer a HEAD request (EBI's TLS handshake alone can take 20 s), so this is generous; checks run in
/// parallel and stop early once every source has answered.
const REMOTE_PROBE_DEADLINE_SECS: u64 = 50;

/// Size lookups for assets that are not installed are display-only, so they get a short limit.
const SIZE_PROBE_DEADLINE_SECS: u64 = 4;

const CHECK_LOG_TAG: &str = "OFFLINE_CHECK";

fn elapsed_ms(started: Instant) -> u64 {
    u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX)
}

/// One timing line per phase in the app log. Only phase names, asset ids, counts and
/// milliseconds: no paths, no profile or genotype data.
fn log_phase(phase: &str, started: Instant, detail: &str) {
    crate::app_log::log(
        CHECK_LOG_TAG,
        format!("{phase} {}ms {detail}", elapsed_ms(started)).trim_end(),
    );
}

/// Reduce a transport error to a short phrase a person can act on. The raw
/// text can include request URLs and library internals that mean nothing to a
/// user and are not worth showing.
fn describe_probe_failure(error: &str) -> String {
    let lower = error.to_ascii_lowercase();
    if let Some(index) = lower.find("returned http ") {
        let status: String = error[index + "returned http ".len()..]
            .chars()
            .take_while(|c| {
                c.is_ascii_digit() || c.is_ascii_whitespace() || c.is_ascii_alphabetic()
            })
            .collect();
        let status = status.trim();
        if status.starts_with("404") {
            return "The publisher no longer lists this file (HTTP 404)".to_string();
        }
        if status.starts_with("403") || status.starts_with("401") {
            return "The publisher refused the request (HTTP 403)".to_string();
        }
        if status.starts_with('5') {
            return format!(
                "The publisher's server had a problem (HTTP {})",
                status.split_whitespace().next().unwrap_or("5xx")
            );
        }
        return format!(
            "The publisher answered HTTP {}",
            status.split_whitespace().next().unwrap_or("error")
        );
    }
    if lower.contains("timed out") || lower.contains("timeout") {
        return "The publisher took too long to answer".to_string();
    }
    if lower.contains("dns")
        || lower.contains("resolve")
        || lower.contains("connect")
        || lower.contains("network")
    {
        return "Could not reach the publisher; check the internet connection".to_string();
    }
    if lower.contains("certificate") || lower.contains("tls") || lower.contains("ssl") {
        return "A secure connection to the publisher could not be set up".to_string();
    }
    "The publisher could not be reached".to_string()
}

fn should_probe_installed_revision(
    local_present: bool,
    registry: Option<&crate::offline::registry::RegistryRow>,
) -> bool {
    local_present
        || registry.is_some_and(|row| {
            row.local_sha256.is_some()
                || row.local_bytes > 0
                || row.remote_etag.is_some()
                || row.remote_last_modified.is_some()
                || row.version_label.is_some()
        })
}

fn remote_file_marker(registry: &crate::offline::registry::RegistryRow) -> Option<String> {
    registry
        .checked_content_filename
        .clone()
        .or_else(|| registry.checked_last_modified.clone())
        .or_else(|| {
            registry
                .checked_etag
                .as_deref()
                .zip(registry.remote_etag.as_deref())
                .filter(|(checked, installed)| checked != installed)
                // ETags are opaque server tokens and can contain implementation
                // details. Report only that the server's identifier changed.
                .map(|_| "File identifier changed".to_string())
        })
}

/// Decide which sources to ask: installed or indexed assets get a revision probe; assets
/// that are not installed and have no known size get a size-only lookup. Reads the registry
/// and file metadata only.
fn plan_remote_probes(
    conn: &Connection,
    data_dir: &Path,
    custom_dir: Option<&Path>,
) -> Vec<UpdateProbe> {
    let mut probes = Vec::new();
    for def in all_assets() {
        let Some(url) = def.url else { continue };
        let path = managed_asset_path(data_dir, custom_dir, def);
        let local_present = asset_local_present(data_dir, custom_dir, def, &path);
        let reg = read_registry(conn, def.id.as_str());
        let known_size = reg
            .as_ref()
            .and_then(|r| r.remote_content_length)
            .is_some_and(|n| n > 0);
        if should_probe_installed_revision(local_present, reg.as_ref()) {
            probes.push(UpdateProbe {
                id: def.id,
                tier: def.tier,
                url: url.to_string(),
                etag: reg.as_ref().and_then(|r| r.remote_etag.clone()),
                last_modified: reg.as_ref().and_then(|r| r.remote_last_modified.clone()),
                content_length: reg.as_ref().and_then(|r| r.remote_content_length),
                version_label: reg.as_ref().and_then(|r| r.version_label.clone()),
                size_only: false,
            });
        } else if def.kind != AssetKind::Derived && !known_size {
            probes.push(UpdateProbe {
                id: def.id,
                tier: def.tier,
                url: url.to_string(),
                etag: None,
                last_modified: None,
                content_length: None,
                version_label: None,
                size_only: true,
            });
        }
    }
    probes
}

fn probe_method_label(method: RemoteProbeMethod) -> &'static str {
    match method {
        RemoteProbeMethod::Head => "head",
        RemoteProbeMethod::RangeGetFallback => "range-fallback",
    }
}

/// Ask every source in parallel (network only, no database). A slow source only loses its own
/// answer at the deadline; sources that already replied keep theirs. One line per source goes
/// to the app log.
async fn run_probe_set(probes: Vec<UpdateProbe>, deadline_secs: u64) -> ProbeBatch {
    let mut batch = ProbeBatch::default();
    if probes.is_empty() {
        return batch;
    }
    let mut handles = JoinSet::new();
    let mut pending: HashSet<&'static str> = HashSet::new();
    for probe in probes {
        pending.insert(probe.id.as_str());
        handles.spawn(async move {
            let started = Instant::now();
            let id = probe.id;
            let outcome = probe_remote(&probe.url).await;
            match outcome {
                Err(error) => Err((id, describe_probe_failure(&error), elapsed_ms(started))),
                Ok(remote) => {
                    let newer = !probe.size_only
                        && remote_changed(
                            &remote.head,
                            probe.etag.as_deref(),
                            probe.last_modified.as_deref(),
                            probe.content_length,
                            probe.version_label.as_deref(),
                        );
                    Ok(ProbeAnswer {
                        id,
                        tier: probe.tier,
                        url: probe.url,
                        newer,
                        head: remote.head,
                        method: remote.method,
                        millis: elapsed_ms(started),
                        size_only: probe.size_only,
                    })
                }
            }
        });
    }
    batch.checked = u32::try_from(handles.len()).unwrap_or(u32::MAX);
    let deadline = tokio::time::Instant::now() + Duration::from_secs(deadline_secs);
    loop {
        let next = tokio::time::timeout_at(deadline, handles.join_next()).await;
        let result = match next {
            Ok(Some(result)) => result,
            Ok(None) => break,
            Err(_) => {
                handles.abort_all();
                for id in pending.drain() {
                    crate::app_log::log(
                        CHECK_LOG_TAG,
                        &format!("probe {id} timed out after {deadline_secs}s"),
                    );
                    batch.failures.insert(
                        id.to_string(),
                        "The publisher took too long to answer".to_string(),
                    );
                }
                break;
            }
        };
        match result {
            Ok(Err((id, reason, millis))) => {
                pending.remove(id.as_str());
                crate::app_log::log(
                    CHECK_LOG_TAG,
                    &format!("probe {} failed {millis}ms {reason}", id.as_str()),
                );
                batch.failures.insert(id.as_str().to_string(), reason);
            }
            Err(_) => {}
            Ok(Ok(answer)) => {
                pending.remove(answer.id.as_str());
                if answer.method == RemoteProbeMethod::RangeGetFallback {
                    batch.head_fallbacks += 1;
                }
                crate::app_log::log(
                    CHECK_LOG_TAG,
                    &format!(
                        "probe {} ok {}ms method={} update={}{}",
                        answer.id.as_str(),
                        answer.millis,
                        probe_method_label(answer.method),
                        answer.newer,
                        if answer.size_only { " size-only" } else { "" }
                    ),
                );
                batch.answers.push(answer);
            }
        }
    }
    // A task that panicked never reported back; count it as unreachable.
    for id in pending {
        batch
            .failures
            .entry(id.to_string())
            .or_insert_with(|| "The publisher could not be reached".to_string());
    }
    batch
}

fn probe_writes(answers: &[ProbeAnswer]) -> Vec<ProbeWrite> {
    answers
        .iter()
        .map(|answer| ProbeWrite {
            asset_id: answer.id,
            tier: answer.tier,
            url: answer.url.clone(),
            content_length: answer.head.content_length,
            // Persist the remote revision separately from the installed revision so the UI
            // can explain what is new without replacing the identity of the indexed copy.
            revision: (!answer.size_only).then(|| (answer.newer, answer.head.clone())),
        })
        .collect()
}

/// Per-asset facts the status builder needs. The full check fills them from the registry
/// connection; the local inventory fills them from file metadata and the registry file alone.
pub(super) struct AssetInput {
    pub def: &'static OfflineAssetDef,
    pub local_present: bool,
    pub local_bytes: u64,
    pub row_count: u64,
    pub semantic_refresh_required: bool,
    pub reg: Option<RegistryRow>,
    pub remote_error: Option<String>,
}

/// Whether the asset's file is on disk and its size. File metadata only.
pub(super) fn local_file_facts(
    data_dir: &Path,
    custom_dir: Option<&Path>,
    def: &OfflineAssetDef,
) -> (bool, u64) {
    let path = managed_asset_path(data_dir, custom_dir, def);
    let present = asset_local_present(data_dir, custom_dir, def, &path);
    let bytes = resolve_local_asset_path(&path)
        .and_then(|local| std::fs::metadata(local).ok())
        .map_or(0, |metadata| metadata.len());
    (present, bytes)
}

/// Read every asset's status inputs through the one registry connection. No table is scanned
/// and no profile database is opened. Logs one line per asset.
fn read_status_inputs(
    conn: &Connection,
    data_dir: &Path,
    custom_dir: Option<&Path>,
    failures: &HashMap<String, String>,
) -> Vec<AssetInput> {
    all_assets()
        .iter()
        .map(|def| {
            let started = Instant::now();
            let (local_present, local_bytes) = local_file_facts(data_dir, custom_dir, def);
            let reg = read_registry(conn, def.id.as_str());
            let row_count = indexed_row_count(conn, def.id, reg.as_ref());
            let semantic_refresh_required = asset_semantic_refresh_required(conn, def.id);
            log_phase(
                &format!("asset {}", def.id.as_str()),
                started,
                &format!(
                    "present={local_present} indexed={} rows={row_count}",
                    row_count > 0
                ),
            );
            AssetInput {
                def,
                local_present,
                local_bytes,
                row_count,
                semantic_refresh_required,
                reg,
                remote_error: failures.get(def.id.as_str()).cloned(),
            }
        })
        .collect()
}

/// Turn per-asset inputs into the tier list the frontend shows, plus the total update count.
pub(super) fn assemble_tiers(inputs: &[AssetInput]) -> (Vec<OfflineTierStatus>, u32) {
    let mut tiers: Vec<OfflineTierStatus> = Vec::new();
    let mut total_updates = 0u32;

    for tier in 0..=2u8 {
        let mut assets = Vec::new();
        let mut updates = 0u32;
        let mut ready_count = 0u32;

        for input in inputs.iter().filter(|input| input.def.tier == tier) {
            let def = input.def;
            let reg = input.reg.as_ref();
            let row_count = input.row_count;
            // An imported database keeps working after "Delete downloaded file", so it
            // still counts as installed.
            let local_present = input.local_present
                || (catalog_table_for(def.id).is_some()
                    && row_count > 0
                    && has_recorded_import(reg));
            let semantic_refresh_required = input.semantic_refresh_required;
            // Only a file that is really on disk can be waiting for its import.
            let pending = input.local_bytes > 0 && import_pending(def.id, reg);

            let mut update_available = semantic_refresh_required
                || (local_present && reg.is_some_and(|r| r.update_available));
            // Ignore stale flags that were set from Content-Length-only probes
            // (no ETag / Last-Modified baseline means we cannot prove an update).
            let has_identity = reg.is_some_and(|r| {
                r.remote_etag
                    .as_deref()
                    .map(str::trim)
                    .is_some_and(|s| !s.is_empty())
                    || r.remote_last_modified
                        .as_deref()
                        .map(str::trim)
                        .is_some_and(|s| !s.is_empty())
            });
            if update_available && !semantic_refresh_required && !has_identity {
                update_available = false;
            }
            let remote_len = reg.and_then(|r| r.remote_content_length.map(|n| n as u64));

            if local_present && (row_count > 0 || def.kind != AssetKind::Derived) {
                ready_count += 1;
            }
            if update_available {
                updates += 1;
            }

            let message = if semantic_refresh_required && def.id == OfflineAssetId::GwasCatalog {
                "Refresh required: study alleles and effect directions need re-import".to_string()
            } else if semantic_refresh_required && def.id == OfflineAssetId::ClinvarVariantSummary {
                "Refresh required: pathogenic variants without rsIDs need re-import (sequencing files and gene coverage)".to_string()
            } else if semantic_refresh_required && def.id == OfflineAssetId::DbsnpWithdrawnJson {
                "Refresh required: withdrawn rsID flags need re-import".to_string()
            } else if semantic_refresh_required {
                "Refresh required: ClinPGx annotations need re-import".to_string()
            } else if !local_present {
                "Not downloaded".to_string()
            } else if pending {
                "New file downloaded — not indexed yet".to_string()
            } else if update_available {
                "Update available on server".to_string()
            } else if row_count > 0 {
                format!("{row_count} rows indexed")
            } else {
                "File present — import pending".to_string()
            };

            assets.push(OfflineAssetStatus {
                asset_id: def.id.as_str().to_string(),
                tier: def.tier,
                label: def.label.to_string(),
                source_url: def.url.map(str::to_string),
                local_present,
                local_bytes: input.local_bytes,
                row_count,
                synced_at: reg.map(|r| r.synced_at),
                downloaded_at: reg.and_then(|r| r.downloaded_at),
                indexed_at: reg.and_then(|r| r.indexed_at),
                import_pending: pending,
                update_available,
                remote_content_length: remote_len,
                version_label: reg.and_then(|r| r.version_label.clone()),
                remote_version_label: reg.and_then(remote_file_marker),
                last_checked_at: reg.and_then(|r| r.checked_at),
                previous_row_count: reg
                    .and_then(|r| r.previous_row_count)
                    .map(|count| count.max(0) as u64),
                previous_version_label: reg.and_then(|r| r.previous_version_label.clone()),
                source_changed_at: reg.and_then(|r| r.source_changed_at),
                message,
                display_size: display_size_for(def, remote_len),
                remote_error: input.remote_error.clone(),
            });
        }

        let asset_len = assets.len().max(1) as u32;
        tiers.push(OfflineTierStatus {
            tier,
            ready: ready_count >= asset_len.saturating_sub(1),
            updates_available: updates,
            assets,
        });
        total_updates += updates;
    }
    (tiers, total_updates)
}

/// Headline counts, taken from the per-asset values already read (registry counts only).
pub(super) fn indexed_summary_from(inputs: &[AssetInput]) -> OfflineIndexedSummary {
    let rows = |id: OfflineAssetId| {
        inputs
            .iter()
            .find(|input| input.def.id == id)
            .map_or(0, |input| input.row_count)
    };
    OfflineIndexedSummary {
        gwas_rows: rows(OfflineAssetId::GwasCatalog),
        clinvar_rows: rows(OfflineAssetId::ClinvarVariantSummary),
        variant_locus_rows: rows(OfflineAssetId::Tier2VariantLocus),
    }
}

/// One in-flight run: its id and the shared future every caller awaits.
type FlightSlot<T> = (u64, Shared<BoxFuture<'static, T>>);

/// Runs one future per key and lets every concurrent caller with the same key share that
/// run's result instead of starting a second one.
pub(super) struct SingleFlight<T: Clone + Send + Sync + 'static> {
    slots: std::sync::Mutex<HashMap<PathBuf, FlightSlot<T>>>,
    next_id: AtomicU64,
}

impl<T: Clone + Send + Sync + 'static> SingleFlight<T> {
    pub(super) fn new() -> Self {
        Self {
            slots: std::sync::Mutex::new(HashMap::new()),
            next_id: AtomicU64::new(0),
        }
    }

    pub(super) async fn run<F>(&self, key: PathBuf, make: F) -> T
    where
        F: FnOnce() -> BoxFuture<'static, T>,
    {
        let (id, shared) = {
            let mut slots = self.slots.lock().unwrap_or_else(PoisonError::into_inner);
            if let Some((id, shared)) = slots.get(&key) {
                (*id, shared.clone())
            } else {
                let id = self.next_id.fetch_add(1, Ordering::SeqCst);
                let shared = make().shared();
                slots.insert(key.clone(), (id, shared.clone()));
                (id, shared)
            }
        };
        let output = shared.await;
        let mut slots = self.slots.lock().unwrap_or_else(PoisonError::into_inner);
        if slots.get(&key).is_some_and(|(current, _)| *current == id) {
            slots.remove(&key);
        }
        output
    }
}

type CheckOutcome = Result<Arc<OfflineUpdateCheck>, String>;

fn check_flight() -> &'static SingleFlight<CheckOutcome> {
    static FLIGHT: LazyLock<SingleFlight<CheckOutcome>> = LazyLock::new(SingleFlight::new);
    &FLIGHT
}

/// Run a blocking closure against the one shared registry connection.
async fn with_shared_conn<T: Send + 'static>(
    conn: &Arc<std::sync::Mutex<Connection>>,
    work: impl FnOnce(&Connection) -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    let conn = Arc::clone(conn);
    tokio::task::spawn_blocking(move || {
        let guard = conn.lock().unwrap_or_else(PoisonError::into_inner);
        work(&guard)
    })
    .await
    .map_err(|e| format!("Status worker failed: {e}"))?
}

/// Check every installed source against its publisher and report the full status.
///
/// Concurrent calls share one in-flight run. The check opens ONE registry-only connection
/// (never a profile database), keeps each source's previous update flag until that source
/// answers, and saves all answers in one transaction after the network phase.
pub async fn check_offline_updates(
    data_dir: &Path,
    db_path: &Path,
) -> Result<OfflineUpdateCheck, String> {
    let data_dir = data_dir.to_path_buf();
    let db_path = db_path.to_path_buf();
    let key = db_path.clone();
    let outcome = check_flight()
        .run(key, move || {
            run_offline_check(data_dir, db_path)
                .map(|result| result.map(Arc::new))
                .boxed()
        })
        .await;
    outcome.map(|shared| (*shared).clone())
}

async fn run_offline_check(
    data_dir: PathBuf,
    db_path: PathBuf,
) -> Result<OfflineUpdateCheck, String> {
    let total_started = Instant::now();

    // Phase: connect (one registry-only connection plus the registry schema migration).
    let phase_started = Instant::now();
    let db_for_connect = db_path.clone();
    let conn = tokio::task::spawn_blocking(move || -> Result<Connection, String> {
        let conn = crate::db::connect_registry_status(&db_for_connect).map_err(|e| e.to_string())?;
        migrate_offline_schema(&conn).map_err(|e| e.to_string())?;
        Ok(conn)
    })
    .await
    .map_err(|e| format!("Status connect worker failed: {e}"))??;
    let conn = Arc::new(std::sync::Mutex::new(conn));
    log_phase("connect", phase_started, "");

    // Phase: plan (previous flags stay as they are; decide which sources to ask).
    let phase_started = Instant::now();
    let db_for_dir = db_path.clone();
    let custom_dir = tokio::task::spawn_blocking(move || get_custom_download_dir_from_db(&db_for_dir))
        .await
        .map_err(|e| format!("Status settings worker failed: {e}"))?;
    let (plan_data_dir, plan_custom_dir) = (data_dir.clone(), custom_dir.clone());
    let probes = with_shared_conn(&conn, move |conn| {
        Ok(plan_remote_probes(conn, &plan_data_dir, plan_custom_dir.as_deref()))
    })
    .await?;
    let (size_probes, revision_probes): (Vec<_>, Vec<_>) =
        probes.into_iter().partition(|probe| probe.size_only);
    log_phase(
        "plan",
        phase_started,
        &format!(
            "revision_probes={} size_probes={}",
            revision_probes.len(),
            size_probes.len()
        ),
    );

    // Phase: network. Sizes for assets that are not installed run alongside, on a short leash.
    let phase_started = Instant::now();
    let network = tokio::time::timeout(
        Duration::from_secs(REMOTE_PROBE_DEADLINE_SECS + 5),
        async {
            tokio::join!(
                run_probe_set(revision_probes, REMOTE_PROBE_DEADLINE_SECS),
                run_probe_set(size_probes, SIZE_PROBE_DEADLINE_SECS)
            )
        },
    )
    .await;
    let (revision_batch, size_batch, remote_check_timed_out) = match network {
        Ok((revision, sizes)) => (revision, sizes, false),
        Err(_) => (ProbeBatch::default(), ProbeBatch::default(), true),
    };
    log_phase(
        "probe-all",
        phase_started,
        &format!(
            "answered={} failed={} sizes={} timed_out={remote_check_timed_out}",
            revision_batch.answers.len(),
            revision_batch.failures.len(),
            size_batch.answers.len()
        ),
    );

    // Phase: save. One transaction for every answer; failed sources are not written, so they
    // keep their previous flag and check time.
    let phase_started = Instant::now();
    let mut writes = probe_writes(&revision_batch.answers);
    writes.extend(probe_writes(&size_batch.answers));
    let saved = with_shared_conn(&conn, move |conn| record_remote_probes(conn, &writes)).await;
    let mut failures = revision_batch.failures;
    let mut succeeded = u32::try_from(revision_batch.answers.len()).unwrap_or(u32::MAX);
    if let Err(error) = &saved {
        crate::app_log::log(CHECK_LOG_TAG, &format!("save failed: {error}"));
        for answer in &revision_batch.answers {
            failures.insert(
                answer.id.as_str().to_string(),
                "The answer could not be saved on this computer".to_string(),
            );
        }
        succeeded = 0;
    }
    log_phase("save", phase_started, &format!("ok={}", saved.is_ok()));
    let remote_probe = RemoteProbeSummary {
        assets_checked: revision_batch.checked,
        assets_failed: revision_batch.checked.saturating_sub(succeeded),
        head_fallbacks: revision_batch.head_fallbacks,
        failures,
    };
    let remote_probe = if remote_check_timed_out {
        RemoteProbeSummary::empty()
    } else {
        remote_probe
    };

    // Phase: per-asset presence, counts and runtime artifacts, all from the same connection.
    let phase_started = Instant::now();
    let (read_data_dir, read_custom_dir) = (data_dir.clone(), custom_dir.clone());
    let read_failures = remote_probe.failures.clone();
    let (inputs, runtime_artifacts) = with_shared_conn(&conn, move |conn| {
        let inputs = read_status_inputs(
            conn,
            &read_data_dir,
            read_custom_dir.as_deref(),
            &read_failures,
        );
        let runtime_artifacts =
            collect_runtime_artifacts(&read_data_dir, read_custom_dir.as_deref(), conn);
        Ok((inputs, runtime_artifacts))
    })
    .await?;
    log_phase("assets", phase_started, &format!("count={}", inputs.len()));

    // Phase: summary.
    let phase_started = Instant::now();
    let (tiers, total_updates) = assemble_tiers(&inputs);
    let indexed_summary = indexed_summary_from(&inputs);
    log_phase("summary", phase_started, &format!("updates={total_updates}"));
    log_phase("total", total_started, "");

    Ok(OfflineUpdateCheck {
        checked_at: crate::research::util::unix_now(),
        tiers,
        total_updates_available: total_updates,
        indexed_summary,
        remote_check: OfflineRemoteCheckStatus {
            assets_checked: remote_probe.assets_checked,
            assets_failed: remote_probe.assets_failed,
            head_fallbacks: remote_probe.head_fallbacks,
            timed_out: remote_check_timed_out,
        },
        runtime_artifacts,
        inventory_only: false,
    })
}

// ---------------------------------------------------------------------------
// Sync run: plan, preflight, parallel downloads, one-at-a-time imports
// ---------------------------------------------------------------------------

/// What a run does with one asset.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum PlannedAction {
    /// Fetch the file, then import it.
    Download,
    /// The file (or a derived asset) is already here: import only.
    ImportOnly,
    /// Current and indexed: nothing to do.
    UpToDate,
}

/// Facts about one asset that decide its action (all already read).
#[derive(Debug, Clone, Copy)]
struct DecisionInput {
    kind: AssetKind,
    file_only: bool,
    force: bool,
    skip_if_current: bool,
    sample_given: bool,
    present: bool,
    /// The downloaded file is gone but the database built from it is recorded and usable.
    database_only: bool,
    semantic_refresh_required: bool,
    indexed_rows: u64,
    /// A newer file is on disk than the one the installed database was built from.
    import_pending: bool,
}

/// What a run does with one asset.
///
/// Only `force` (an explicit Update or "Download again", or automatic upkeep) replaces something
/// installed. Every other run fetches what is missing and imports what is already on disk, even
/// when the publisher has something newer.
fn decide_action(input: &DecisionInput) -> PlannedAction {
    if input.database_only {
        // There is no file to import from, so anything but "keep it" needs a download.
        return if input.force {
            PlannedAction::Download
        } else {
            PlannedAction::UpToDate
        };
    }
    match input.kind {
        AssetKind::RemoteFile => {
            if input.force || !input.present {
                return PlannedAction::Download;
            }
            if input.skip_if_current
                && !input.semantic_refresh_required
                && !input.import_pending
                && (input.file_only || input.indexed_rows > 0)
            {
                PlannedAction::UpToDate
            } else {
                PlannedAction::ImportOnly
            }
        }
        AssetKind::GwasSync => {
            if gwas_download_required(input.force, input.present) {
                PlannedAction::Download
            } else if input.skip_if_current && input.indexed_rows > 0 && !input.import_pending {
                PlannedAction::UpToDate
            } else {
                PlannedAction::ImportOnly
            }
        }
        AssetKind::Derived => {
            if input.skip_if_current && input.indexed_rows > 0 && !input.sample_given {
                PlannedAction::UpToDate
            } else {
                PlannedAction::ImportOnly
            }
        }
    }
}

/// Space an asset still needs, before the safety margin.
fn asset_need(
    def: &OfflineAssetDef,
    action: PlannedAction,
    remote_len: Option<i64>,
    part_bytes: u64,
) -> AssetNeed {
    match action {
        PlannedAction::Download => {
            let expected = remote_len
                .and_then(|len| u64::try_from(len).ok())
                .filter(|len| *len > 0)
                .unwrap_or(def.download_estimate_bytes);
            AssetNeed {
                download_bytes: expected.saturating_sub(part_bytes),
                installed_bytes: def.installed_estimate_bytes,
            }
        }
        PlannedAction::ImportOnly => AssetNeed {
            download_bytes: 0,
            installed_bytes: def.installed_estimate_bytes,
        },
        PlannedAction::UpToDate => AssetNeed::default(),
    }
}

/// Whole seconds to wait, rounded up, as the event field wants.
fn retry_in_secs(wait: std::time::Duration) -> u32 {
    let secs = wait.as_secs() + u64::from(wait.subsec_nanos() > 0);
    u32::try_from(secs).unwrap_or(u32::MAX)
}

/// Combine per-tier results into one (for a subset or a single tier).
fn merge_results(tier: u8, parts: Vec<OfflineSyncResult>) -> OfflineSyncResult {
    let mut merged = OfflineSyncResult {
        tier,
        assets_synced: Vec::new(),
        messages: Vec::new(),
        errors: Vec::new(),
        cancelled: Vec::new(),
    };
    for part in parts {
        merged.cancelled.extend(part.cancelled);
        merged.assets_synced.extend(part.assets_synced);
        merged.messages.extend(part.messages);
        merged.errors.extend(part.errors);
    }
    merged
}

/// Per-tier results of one run, so the frontend still gets one
/// `OfflineSyncResult` per tier from "sync all".
struct ResultSink {
    by_tier: std::collections::BTreeMap<u8, OfflineSyncResult>,
}

impl ResultSink {
    fn new(tiers: impl IntoIterator<Item = u8>) -> Self {
        let mut sink = Self {
            by_tier: std::collections::BTreeMap::new(),
        };
        for tier in tiers {
            sink.entry(tier);
        }
        sink
    }

    fn entry(&mut self, tier: u8) -> &mut OfflineSyncResult {
        self.by_tier.entry(tier).or_insert_with(|| OfflineSyncResult {
            tier,
            assets_synced: Vec::new(),
            messages: Vec::new(),
            errors: Vec::new(),
            cancelled: Vec::new(),
        })
    }

    fn message(&mut self, tier: u8, text: impl Into<String>) {
        self.entry(tier).messages.push(text.into());
    }

    fn error(&mut self, tier: u8, text: impl Into<String>) {
        self.entry(tier).errors.push(text.into());
    }

    fn cancelled(&mut self, tier: u8, asset_id: &str) {
        self.entry(tier).cancelled.push(asset_id.to_string());
    }

    fn synced(&mut self, tier: u8, asset_id: &str) {
        self.entry(tier).assets_synced.push(asset_id.to_string());
    }

    fn into_vec(self) -> Vec<OfflineSyncResult> {
        self.by_tier.into_values().collect()
    }
}

/// Where a run reads and writes, and who it reports to.
struct RunEnv {
    data_dir: PathBuf,
    db_path: PathBuf,
    app: Option<AppHandle>,
    sample_id: Option<i64>,
}

/// What a state event needs to know about an asset. Cloned into tasks.
#[derive(Clone)]
struct JobView {
    def: &'static OfflineAssetDef,
    path: PathBuf,
    data_dir: PathBuf,
    custom_dir: Option<PathBuf>,
    reg: Option<RegistryRow>,
    row_count: u64,
}

/// Emit `offline:asset_state` for one asset (one `stat`, no table scans).
fn emit_view(app: Option<&AppHandle>, view: &JobView, stage: AssetStage, detail: StageDetail) {
    if app.is_none() {
        // Nothing is listening (tests, MCP): skip the file stat and the event.
        return;
    }
    let (mut present, bytes) = stat_file_facts(&view.path);
    if !present && view.row_count > 0 && has_recorded_import(view.reg.as_ref()) {
        present = catalog_sidecar_file(view.def.id)
            .is_some_and(|file| view.data_dir.join(file).is_file());
    }
    if !present && view.def.id == OfflineAssetId::GwasCatalog {
        present = asset_local_present(
            &view.data_dir,
            view.custom_dir.as_deref(),
            view.def,
            &view.path,
        );
    }
    let snapshot = build_snapshot(&SnapshotInput {
        def: view.def,
        stage,
        registry: view.reg.as_ref(),
        row_count: view.row_count,
        local_present: present,
        local_bytes: bytes,
        detail,
    });
    emit_asset_state(app, snapshot);
}

/// A registry row marked as freshly indexed, for the `ready` snapshot: the
/// importer's own result says this asset's index now matches its file.
fn ready_registry(reg: Option<RegistryRow>) -> Option<RegistryRow> {
    let mut row = reg.unwrap_or_default();
    if row.indexed_at.is_none() {
        row.indexed_at = Some(crate::research::util::unix_now());
    }
    Some(row)
}

/// One asset the run will download and/or import.
struct JobRt {
    view: JobView,
    action: PlannedAction,
    present_before: bool,
    need: AssetNeed,
}

/// What a finished download hands to the run loop.
struct DownloadDone {
    bytes: u64,
    reg: Option<RegistryRow>,
}

/// Why a download did not finish.
struct JobFailure {
    kind: &'static str,
    message: String,
}

impl JobFailure {
    fn is_cancelled(&self) -> bool {
        self.kind == "cancelled"
    }
}

/// Result of one import attempt.
enum ImportDisposition {
    Imported(Box<ImportOutcome>),
    /// Not run, on purpose (for example the variant index without a chain).
    Skipped(String),
}

enum Msg {
    Downloaded {
        idx: usize,
        result: Box<Result<DownloadDone, JobFailure>>,
    },
    Imported {
        idx: usize,
        result: Result<ImportDisposition, String>,
    },
}

/// Resolves a moment after the user asks to stop downloads. The transfer
/// engine normally stops by itself first and keeps its `.part` file in order; this
/// only guarantees the wait never exceeds about 1.5 s.
async fn downloads_cancel_backstop() {
    while !download_cancelled() {
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
    }
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
}

struct DownloadCtx {
    view: JobView,
    url: &'static str,
    db_path: PathBuf,
    app: Option<AppHandle>,
    ledger: Arc<StdMutex<SpaceLedger>>,
}

fn lock_ignoring_poison<T>(mutex: &StdMutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

/// Record a finished download. The installed database stays on record until the new file is
/// imported: it keeps working meanwhile, and `import_pending` says the file on disk is newer.
fn record_download(
    conn: &Connection,
    def: &OfflineAssetDef,
    path: &Path,
    url: &str,
    head: &RemoteHead,
    bytes: u64,
    sha256: Option<&str>,
) -> Result<(), String> {
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    let installed_rows = read_registry(&tx, def.id.as_str())
        .filter(|row| row.indexed_at.is_some())
        .map_or(0, |row| u64::try_from(row.row_count).unwrap_or(0));
    upsert_registry(
        &tx,
        def.id,
        def.tier,
        path,
        url,
        Some(head),
        bytes,
        sha256,
        installed_rows,
        head.content_filename
            .as_deref()
            .or(head.last_modified.as_deref()),
        false,
    )?;
    tx.commit().map_err(|e| e.to_string())
}

/// Download one asset with retries, keep the registry current and report
/// progress. Runs as its own task so a slow host never holds up another.
async fn run_download(ctx: DownloadCtx) -> Result<DownloadDone, JobFailure> {
    let DownloadCtx {
        view,
        url,
        db_path,
        app,
        ledger,
    } = ctx;
    let def = view.def;
    let path = view.path.clone();
    let started = std::time::Instant::now();
    let abort = Arc::new(tokio::sync::Notify::new());
    let shortfall: Arc<StdMutex<Option<Shortfall>>> = Arc::new(StdMutex::new(None));
    let learned_total = Arc::new(AtomicU64::new(0));
    let options = DownloadOptions {
        max_bytes: def.max_bytes,
        max_attempts: DEFAULT_MAX_ATTEMPTS,
    };

    let on_event = {
        let app = app.clone();
        let view = view.clone();
        let abort = Arc::clone(&abort);
        let shortfall = Arc::clone(&shortfall);
        let learned_total = Arc::clone(&learned_total);
        let ledger = Arc::clone(&ledger);
        move |event: TransferEvent| match event {
            TransferEvent::Progress {
                bytes_done,
                total_bytes,
                resumed_bytes,
                speed_bps,
            } => {
                // A real Content-Length is now known: check it against the free
                // space still unclaimed by the other downloads.
                if total_bytes > 0 && learned_total.swap(total_bytes, Ordering::SeqCst) != total_bytes
                {
                    let need = AssetNeed {
                        download_bytes: total_bytes.saturating_sub(resumed_bytes),
                        installed_bytes: def.installed_estimate_bytes,
                    };
                    if let Err(found) = lock_ignoring_poison(&ledger).reserve(def.id.as_str(), need)
                    {
                        *lock_ignoring_poison(&shortfall) = Some(found);
                        abort.notify_one();
                    }
                }
                if let Some(handle) = app.as_ref() {
                    let speed = (speed_bps.is_finite() && speed_bps > 0.0).then_some(speed_bps);
                    let elapsed = (started.elapsed().as_secs_f64() * 10.0).round() / 10.0;
                    let _ = handle.emit(
                        "offline:download_progress",
                        serde_json::json!({
                            "asset_id": def.id.as_str(),
                            "label": def.label,
                            "bytes_downloaded": bytes_done,
                            "total_bytes": total_bytes,
                            "resumed_bytes": resumed_bytes,
                            "speed_bps": speed,
                            "elapsed_secs": elapsed,
                            "host": def.host,
                        }),
                    );
                }
            }
            TransferEvent::Retrying {
                attempt,
                max_attempts,
                retry_in,
                kind,
                message,
            } => {
                emit_view(
                    app.as_ref(),
                    &view,
                    AssetStage::Retrying,
                    StageDetail {
                        attempt: Some(attempt),
                        max_attempts: Some(max_attempts),
                        retry_in_secs: Some(retry_in_secs(retry_in)),
                        error_kind: Some(known_error_kind(kind.as_str())),
                        message: Some(message),
                    },
                );
            }
            TransferEvent::Verifying => {}
        }
    };

    let download = download_to_path_with(url, &path, &options, on_event);
    tokio::pin!(download);
    let outcome = tokio::select! {
        result = &mut download => Some(result),
        () = abort.notified() => None,
        () = downloads_cancel_backstop() => None,
    };

    let (bytes, head) = match outcome {
        Some(Ok(done)) => done,
        Some(Err(error)) => {
            return Err(JobFailure {
                kind: known_error_kind(error.kind.as_str()),
                message: error.message,
            });
        }
        None => {
            let found = *lock_ignoring_poison(&shortfall);
            return Err(match found {
                Some(found) => JobFailure {
                    kind: "disk_full",
                    message: found.message(),
                },
                None => JobFailure {
                    kind: "cancelled",
                    message: "Download stopped.".to_string(),
                },
            });
        }
    };

    // Hash and record the finished file off the async threads: the hash of a
    // multi-gigabyte file must not stall other downloads.
    let hash_path = path.clone();
    let hash = tauri::async_runtime::spawn_blocking(move || sha256_file(&hash_path).ok())
        .await
        .ok()
        .flatten();
    let record_path = path.clone();
    let recorded = tauri::async_runtime::spawn_blocking(move || {
        with_conn(&db_path, |conn| {
            record_download(
                conn,
                def,
                &record_path,
                url,
                &head,
                bytes,
                hash.as_deref(),
            )?;
            Ok(read_registry(conn, def.id.as_str()))
        })
    })
    .await
    .map_err(|error| format!("Registry worker failed: {error}"))
    .and_then(|inner| inner);
    match recorded {
        Ok(reg) => Ok(DownloadDone { bytes, reg }),
        Err(error) => Err(JobFailure {
            kind: "other",
            message: format!(
                "{} downloaded but its local status could not be recorded: {error}",
                def.label
            ),
        }),
    }
}

/// Everything read from the registry for one asset, in one pass.
struct AssetFacts {
    def: &'static OfflineAssetDef,
    path: PathBuf,
    present: bool,
    database_only: bool,
    reg: Option<RegistryRow>,
    registry_rows: u64,
    indexed_rows: u64,
    semantic_refresh_required: bool,
}

fn gather_fact(
    conn: &Connection,
    data_dir: &Path,
    custom_dir: Option<&Path>,
    def: &'static OfflineAssetDef,
    force: bool,
) -> AssetFacts {
    let path = managed_asset_path(data_dir, custom_dir, def);
    let present = asset_local_present(data_dir, custom_dir, def, &path);
    let reg = read_registry(conn, def.id.as_str());
    let registry_rows = registry_row_count(conn, def.id);
    // A catalog counts as indexed only on this asset's own recorded import: dbSNP
    // merged and withdrawn share a table, so its rows prove nothing about the other file.
    // Otherwise the registry holds the count the last import recorded, and only an
    // asset whose registry count is empty is counted in its table (never the
    // variant index, which would open every profile database).
    let indexed_rows = if catalog_table_for(def.id).is_some() {
        if has_recorded_import(reg.as_ref()) {
            indexed_row_count(conn, def.id, reg.as_ref())
        } else {
            0
        }
    } else if registry_rows > 0 {
        registry_rows
    } else if def.id == OfflineAssetId::Tier2VariantLocus {
        0
    } else if present || def.kind == AssetKind::Derived {
        row_count_for_asset(conn, def.id)
    } else {
        0
    };
    let database_only = !present && catalog_table_for(def.id).is_some() && indexed_rows > 0;
    let checks_content = (def.kind == AssetKind::RemoteFile && (present || database_only))
        || (def.kind == AssetKind::GwasSync && database_only);
    let semantic_refresh_required =
        checks_content && !force && asset_semantic_refresh_required(conn, def.id);
    AssetFacts {
        def,
        path,
        present,
        database_only,
        reg,
        registry_rows,
        indexed_rows,
        semantic_refresh_required,
    }
}

/// An asset that will do work in this run.
struct Planned {
    def: &'static OfflineAssetDef,
    path: PathBuf,
    action: PlannedAction,
    present: bool,
    reg: Option<RegistryRow>,
    registry_rows: u64,
}

fn up_to_date_texts(def: &OfflineAssetDef) -> (String, String) {
    match def.kind {
        AssetKind::RemoteFile => (
            format!("{} already up to date", def.label),
            format!("{} up to date — skipping", def.label),
        ),
        AssetKind::GwasSync => (
            "GWAS catalog already up to date".to_string(),
            "GWAS catalog up to date — skipping".to_string(),
        ),
        AssetKind::Derived => (
            format!("{} already built", def.label),
            format!("{} already built — skipping", def.label),
        ),
    }
}

/// The scheduler run: mutable state plus the messages tasks send back.
struct Run {
    env: Arc<RunEnv>,
    jobs: Vec<Job>,
    rts: Vec<JobRt>,
    sink: ResultSink,
    budget: Arc<ByteBudget>,
    ledger: Arc<StdMutex<SpaceLedger>>,
    tx: tokio::sync::mpsc::UnboundedSender<Msg>,
    imports_started: usize,
    import_total: usize,
    download_cancel_seen: bool,
    import_cancel_seen: bool,
}

impl Run {
    fn app(&self) -> Option<&AppHandle> {
        self.env.app.as_ref()
    }

    fn tier(&self, idx: usize) -> u8 {
        self.rts[idx].view.def.tier
    }

    fn emit(&self, idx: usize, stage: AssetStage, detail: StageDetail) {
        emit_view(self.app(), &self.rts[idx].view, stage, detail);
    }

    fn release_space(&self, idx: usize) {
        lock_ignoring_poison(&self.ledger).release(self.rts[idx].view.def.id.as_str());
    }

    /// Mark queued downloads cancelled once the user asked to stop, and give
    /// back the files already waiting for import only if imports were cancelled.
    fn apply_cancels(&mut self) {
        if download_cancelled() && !self.download_cancel_seen {
            self.download_cancel_seen = true;
            for idx in scheduler::cancel_queued(&mut self.jobs) {
                self.release_space(idx);
                let label = self.rts[idx].view.def.label;
                let tier = self.tier(idx);
                self.sink
                    .message(tier, format!("{label} download cancelled"));
                self.sink
                    .cancelled(tier, self.rts[idx].view.def.id.as_str());
                self.emit(
                    idx,
                    AssetStage::Cancelled,
                    StageDetail::failure(
                        "cancelled",
                        "Download stopped before it started. Nothing was lost.",
                    ),
                );
            }
        }
        if is_offline_import_cancelled() {
            let waiting: Vec<usize> = (0..self.jobs.len())
                .filter(|&idx| self.jobs[idx].state == JobState::AwaitingImport)
                .collect();
            if !waiting.is_empty() && !self.import_cancel_seen {
                self.import_cancel_seen = true;
                let tier = self.tier(waiting[0]);
                self.sink.message(tier, "Import cancelled by user.");
            }
            for idx in waiting {
                self.jobs[idx].state = JobState::Cancelled;
                let tier = self.tier(idx);
                self.sink
                    .cancelled(tier, self.rts[idx].view.def.id.as_str());
                self.emit(
                    idx,
                    AssetStage::Cancelled,
                    StageDetail::failure(
                        "cancelled",
                        "Indexing was stopped. The downloaded file is kept.",
                    ),
                );
            }
        }
    }

    /// Imports whose dependency failed can never run: skip them, plainly.
    fn skip_blocked(&mut self) {
        for idx in scheduler::blocked_jobs(&self.jobs) {
            self.jobs[idx].state = JobState::Skipped;
            let message = skip_message(self.rts[idx].view.def.id);
            emit_sync_phase(self.app(), self.rts[idx].view.def.id.as_str(), "skip", 2, &message);
            let tier = self.tier(idx);
            self.sink.message(tier, message.clone());
            self.emit(
                idx,
                AssetStage::Cancelled,
                StageDetail {
                    message: Some(message),
                    ..StageDetail::default()
                },
            );
        }
    }

    fn start_download(&mut self, idx: usize) {
        let def = self.rts[idx].view.def;
        let tier = def.tier;
        let Some(url) = def.url else {
            self.jobs[idx].state = JobState::Failed;
            return;
        };
        let may_ignore_budget =
            def.kind == AssetKind::GwasSync && self.rts[idx].present_before;
        if self.budget.exhausted(tier, tier_budget_bytes(tier)) && !may_ignore_budget {
            self.jobs[idx].state = JobState::Failed;
            let label = if def.id == OfflineAssetId::GwasCatalog {
                "GWAS catalog"
            } else {
                def.label
            };
            self.sink
                .error(tier, format!("{label} skipped: tier {tier} byte budget exhausted"));
            self.emit(
                idx,
                AssetStage::Failed,
                StageDetail::failure(
                    "other",
                    "This download was skipped because the group of downloads reached its size limit.",
                ),
            );
            return;
        }
        let reserved = lock_ignoring_poison(&self.ledger).reserve(def.id.as_str(), self.rts[idx].need);
        if let Err(found) = reserved {
            self.jobs[idx].state = JobState::Failed;
            self.sink
                .error(tier, format!("{} download failed: {}", def.label, found.message()));
            self.emit(
                idx,
                AssetStage::Failed,
                StageDetail::failure("disk_full", found.message()),
            );
            return;
        }

        self.jobs[idx].state = JobState::Downloading;
        set_running_label(def.label);
        let step = if def.id == OfflineAssetId::GwasCatalog {
            "Step 1/2 · Downloading GWAS catalog…".to_string()
        } else {
            format!("Step 1/2 · Downloading {}…", def.label)
        };
        emit_sync_phase(self.app(), def.id.as_str(), "download", 1, &step);
        self.emit(idx, AssetStage::Downloading, StageDetail::default());

        let ctx = DownloadCtx {
            view: self.rts[idx].view.clone(),
            url,
            db_path: self.env.db_path.clone(),
            app: self.env.app.clone(),
            ledger: Arc::clone(&self.ledger),
        };
        let tx = self.tx.clone();
        let task = tauri::async_runtime::spawn(run_download(ctx));
        tauri::async_runtime::spawn(async move {
            let result = match task.await {
                Ok(result) => result,
                Err(error) => Err(JobFailure {
                    kind: "other",
                    message: format!("The download worker stopped unexpectedly: {error}"),
                }),
            };
            let _ = tx.send(Msg::Downloaded { idx, result: Box::new(result) });
        });
    }

    fn on_downloaded(&mut self, idx: usize, result: Result<DownloadDone, JobFailure>) {
        let def = self.rts[idx].view.def;
        let tier = def.tier;
        match result {
            Ok(done) => {
                self.budget.add(tier, done.bytes);
                self.rts[idx].view.reg = done.reg;
                self.jobs[idx].state = JobState::AwaitingImport;
                self.sink
                    .message(tier, format!("Downloaded {} ({} bytes)", def.label, done.bytes));
                self.emit(idx, AssetStage::Downloaded, StageDetail::default());
                if self.jobs.iter().any(|job| job.state == JobState::Importing) {
                    emit_sync_phase_with(
                        self.app(),
                        def.id.as_str(),
                        "import",
                        2,
                        "Step 2/2 · Queued for import — downloaded; waiting for the SQLite slot…",
                        serde_json::json!({ "state": "queued" }),
                    );
                }
            }
            Err(failure) if failure.is_cancelled() => {
                self.release_space(idx);
                self.jobs[idx].state = JobState::Cancelled;
                self.sink
                    .message(tier, format!("{} download cancelled", def.label));
                self.sink.cancelled(tier, def.id.as_str());
                self.emit(
                    idx,
                    AssetStage::Cancelled,
                    StageDetail::failure(
                        "cancelled",
                        "Download stopped. What was already downloaded is kept so it can continue later.",
                    ),
                );
            }
            Err(failure) if def.kind == AssetKind::GwasSync && self.rts[idx].present_before => {
                // The publisher being down must not block re-indexing the copy
                // already on disk: the catalog is public and the local file is
                // still a valid source.
                self.sink.message(
                    tier,
                    format!(
                        "GWAS publisher could not be reached ({}); re-indexing the catalog already on this computer",
                        failure.message
                    ),
                );
                self.jobs[idx].state = JobState::AwaitingImport;
            }
            Err(failure) => {
                self.release_space(idx);
                self.jobs[idx].state = JobState::Failed;
                let text = if def.id == OfflineAssetId::GwasCatalog {
                    format!("GWAS download: {}", failure.message)
                } else {
                    format!("{} download failed: {}", def.label, failure.message)
                };
                self.sink.error(tier, text);
                self.emit(
                    idx,
                    AssetStage::Failed,
                    StageDetail::failure(failure.kind, failure.message),
                );
            }
        }
    }

    fn start_import(&mut self, idx: usize) {
        let def = self.rts[idx].view.def;
        let queued_behind = self
            .jobs
            .iter()
            .filter(|job| job.state == JobState::AwaitingImport)
            .count()
            .saturating_sub(1);
        let message = if def.id == OfflineAssetId::GwasCatalog
            && self.rts[idx].action == PlannedAction::ImportOnly
        {
            "Step 2/2 · Re-indexing local GWAS catalog (CPU-bound)…".to_string()
        } else if queued_behind == 0 {
            format!("Step 2/2 · Indexing {}…", def.label)
        } else {
            format!(
                "Step 2/2 · Indexing {} ({queued_behind} more queued)…",
                def.label
            )
        };
        emit_sync_phase_with(
            self.app(),
            def.id.as_str(),
            "import",
            2,
            &message,
            serde_json::json!({
                "state": "running",
                "index": self.imports_started,
                "count": self.import_total,
            }),
        );
        if def.id == OfflineAssetId::GwasCatalog
            && self.rts[idx].action == PlannedAction::ImportOnly
            && let Some(handle) = self.app()
        {
            let _ = handle.emit(
                "offline:import_progress",
                serde_json::json!({
                    "asset_id": "gwas_catalog",
                    "rows_processed": 0,
                    "percent": 0,
                    "rows_per_second": 0,
                    "eta_seconds": null,
                    "message": message,
                }),
            );
        }
        self.imports_started += 1;
        set_running_label(def.label);
        self.jobs[idx].state = JobState::Importing;
        self.emit(idx, AssetStage::Indexing, StageDetail::default());

        let env = Arc::clone(&self.env);
        let id = def.id;
        let tx = self.tx.clone();
        let worker = tauri::async_runtime::spawn_blocking(move || {
            import_job_blocking(
                &env.data_dir,
                &env.db_path,
                id,
                env.sample_id,
                env.app.clone(),
            )
        });
        tauri::async_runtime::spawn(async move {
            let result = match worker.await {
                Ok(result) => result,
                Err(error) => Err(format!("Import worker failed: {error}")),
            };
            let _ = tx.send(Msg::Imported { idx, result });
        });
    }

    fn on_imported(&mut self, idx: usize, result: Result<ImportDisposition, String>) {
        let def = self.rts[idx].view.def;
        let tier = def.tier;
        match result {
            Ok(ImportDisposition::Imported(outcome)) => {
                self.jobs[idx].state = JobState::Done;
                self.rts[idx].view.row_count = outcome.row_count;
                self.rts[idx].view.reg = ready_registry(outcome.registry);
                self.sink.message(tier, outcome.message);
                self.sink.synced(tier, def.id.as_str());
                self.emit(idx, AssetStage::Ready, StageDetail::default());
            }
            Ok(ImportDisposition::Skipped(message)) => {
                self.jobs[idx].state = JobState::Skipped;
                emit_sync_phase(self.app(), def.id.as_str(), "skip", 2, &message);
                self.sink.message(tier, message.clone());
                self.emit(
                    idx,
                    AssetStage::Cancelled,
                    StageDetail {
                        message: Some(message),
                        ..StageDetail::default()
                    },
                );
            }
            Err(error) if error.contains("cancelled") => {
                self.jobs[idx].state = JobState::Cancelled;
                self.sink.message(tier, error);
                self.sink.cancelled(tier, def.id.as_str());
                self.emit(
                    idx,
                    AssetStage::Cancelled,
                    StageDetail::failure(
                        "cancelled",
                        "Indexing was stopped. The downloaded file is kept.",
                    ),
                );
            }
            Err(error) => {
                self.jobs[idx].state = JobState::Failed;
                // The importer's own reason reaches the person: "try again" alone would
                // re-read the same bad file without saying why.
                let message = import_failure_message(def.label, &error);
                self.sink.error(tier, error);
                self.emit(idx, AssetStage::Failed, StageDetail::failure("other", message));
            }
        }
    }

    /// Drive the run until every asset is done, failed, skipped or cancelled.
    async fn drive(
        mut self,
        mut rx: tokio::sync::mpsc::UnboundedReceiver<Msg>,
    ) -> ResultSink {
        loop {
            self.apply_cancels();
            self.skip_blocked();
            if !download_cancelled() {
                for idx in scheduler::pick_downloads(&self.jobs, MAX_PARALLEL_DOWNLOADS) {
                    self.start_download(idx);
                }
            }
            if let Some(idx) = scheduler::pick_import(&self.jobs) {
                self.start_import(idx);
            }
            if scheduler::is_finished(&self.jobs) {
                break;
            }
            match tokio::time::timeout(std::time::Duration::from_millis(250), rx.recv()).await {
                Ok(Some(Msg::Downloaded { idx, result })) => self.on_downloaded(idx, *result),
                Ok(Some(Msg::Imported { idx, result })) => self.on_imported(idx, result),
                // Every task holds a sender and `self.tx` lives on, so the
                // channel never closes while jobs remain; a timeout is just
                // the cadence for re-checking cancel requests.
                Ok(None) | Err(_) => {}
            }
        }
        self.sink
    }
}

fn import_failure_message(label: &str, reason: &str) -> String {
    format!(
        "Could not build the {label} index: {}. The downloaded file is kept.",
        reason.trim().trim_end_matches('.')
    )
}

fn skip_message(id: OfflineAssetId) -> String {
    if id == OfflineAssetId::Tier2VariantLocus {
        "Skipped the DNA-based variant index. Install the liftover chain before analyzing profile data."
            .to_string()
    } else {
        "Skipped because a file it needs was not installed.".to_string()
    }
}

/// What the importer reports for one asset.
struct ImportOutcome {
    message: String,
    /// Rows now in the asset's table (the same count the registry stores).
    row_count: u64,
    /// The registry row after the import (filled by the caller).
    registry: Option<RegistryRow>,
}

/// Import one asset on a blocking thread, holding the import lock so imports
/// never overlap.
fn import_job_blocking(
    data_dir: &Path,
    db_path: &Path,
    id: OfflineAssetId,
    sample_id: Option<i64>,
    app: Option<AppHandle>,
) -> Result<ImportDisposition, String> {
    let _import_guard = import_mutex().blocking_lock();
    if id == OfflineAssetId::Tier2VariantLocus
        && crate::load_required_liftover_engine(data_dir, db_path).is_err()
    {
        return Ok(ImportDisposition::Skipped(skip_message(id)));
    }
    with_conn(db_path, |conn| {
        if is_offline_import_cancelled() {
            return Err("Import cancelled by user.".to_string());
        }
        let mut outcome = import_asset_outcome(conn, data_dir, db_path, id, sample_id, app.as_ref())?;
        outcome.registry = read_registry(conn, id.as_str());
        Ok(ImportDisposition::Imported(Box::new(outcome)))
    })
}

/// Everything one sync run needs from its caller.
struct SyncRequest<'a> {
    data_dir: &'a Path,
    db_path: &'a Path,
    ids: Vec<OfflineAssetId>,
    force: bool,
    skip_if_current: bool,
    sample_id: Option<i64>,
    app: Option<&'a AppHandle>,
    /// Tiers that always get a result, even when nothing ran in them.
    ensure_tiers: Vec<u8>,
}

/// One sync run: plan, check disk space, then download in parallel across
/// hosts and import one file at a time as each lands. One run holds the
/// resource mutex from start to finish.
async fn run_sync(request: SyncRequest<'_>) -> Result<Vec<OfflineSyncResult>, String> {
    // Read before queueing: a stop pressed while this run waits its turn applies to it too,
    // and the flags below must not be cleared for it.
    let stops_before = stop_count();
    let _resource_guard = if let Ok(guard) = resource_operation_mutex().try_lock() {
        guard
    } else {
        let message = queued_message(&lock_ignoring_poison(&RUNNING_LABEL));
        let asset_ids = request.ids.iter().map(|id| id.as_str());
        for asset_id in asset_ids.chain(["__bulk__"]) {
            emit_sync_phase(request.app, asset_id, "queued", 1, &message);
        }
        resource_operation_mutex().lock().await
    };
    if stop_count() != stops_before {
        return Ok(stopped_before_start(&request.ids, &request.ensure_tiers));
    }
    let _job = crate::busy::JobGuard::start()?;
    reset_offline_import_cancel();
    reset_download_cancel();
    set_running_label(&run_label(&request.ids));
    let _running = RunningLabel;

    let SyncRequest {
        data_dir,
        db_path,
        ids,
        force,
        skip_if_current,
        sample_id,
        app,
        ensure_tiers,
    } = request;
    let custom_dir = get_custom_download_dir_from_db(db_path);
    let effective_dir = custom_dir.as_deref().unwrap_or(data_dir);
    paths::ensure_data_layout(effective_dir).map_err(|e| e.to_string())?;

    // Manifest order, no duplicates, unknown ids dropped.
    let mut ordered: Vec<OfflineAssetId> = ids;
    ordered.sort_by_key(|id| scheduler::manifest_order(*id));
    ordered.dedup();
    let defs: Vec<&'static OfflineAssetDef> =
        ordered.iter().filter_map(|id| asset_def(*id)).collect();

    let env = Arc::new(RunEnv {
        data_dir: data_dir.to_path_buf(),
        db_path: db_path.to_path_buf(),
        app: app.cloned(),
        sample_id,
    });
    let mut sink = ResultSink::new(
        ensure_tiers
            .iter()
            .copied()
            .chain(defs.iter().map(|def| def.tier)),
    );
    let first_tier = defs.first().map_or(0, |def| def.tier);
    let budget = Arc::new(ByteBudget::new());

    for def in &defs {
        emit_sync_phase(
            app,
            def.id.as_str(),
            "check",
            1,
            &format!("Checking {}…", def.label),
        );
    }

    // --- Plan: read the registry once. A run never asks publishers what is newest. ---
    let facts: Vec<AssetFacts> = {
        let db = db_path.to_path_buf();
        let data = data_dir.to_path_buf();
        let custom = custom_dir.clone();
        let wanted = defs.clone();
        tauri::async_runtime::spawn_blocking(move || {
            with_conn(&db, |conn| {
                Ok(wanted
                    .iter()
                    .copied()
                    .map(|def| gather_fact(conn, &data, custom.as_deref(), def, force))
                    .collect::<Vec<_>>())
            })
        })
        .await
        .map_err(|e| format!("Plan worker failed: {e}"))??
    };

    let mut planned: Vec<Planned> = Vec::new();
    for fact in facts {
        let def = fact.def;
        let action = decide_action(&DecisionInput {
            kind: def.kind,
            file_only: matches!(
                def.id,
                OfflineAssetId::LiftoverChain | OfflineAssetId::GnomadIndexManifest
            ),
            force,
            skip_if_current,
            sample_given: sample_id.is_some(),
            present: fact.present,
            database_only: fact.database_only,
            semantic_refresh_required: fact.semantic_refresh_required,
            indexed_rows: fact.indexed_rows,
            import_pending: fact.present && import_pending(def.id, fact.reg.as_ref()),
        });
        // Files that stay as they are still count against the tier budget.
        if def.kind == AssetKind::RemoteFile
            && action != PlannedAction::Download
            && let Some(existing) = resolve_local_asset_path(&fact.path)
            && let Ok(meta) = std::fs::metadata(existing)
        {
            budget.add(def.tier, meta.len());
        }
        let view = JobView {
            def,
            path: fact.path.clone(),
            data_dir: data_dir.to_path_buf(),
            custom_dir: custom_dir.clone(),
            reg: fact.reg.clone(),
            row_count: fact.registry_rows,
        };
        if action == PlannedAction::UpToDate {
            let (result_text, phase_text) = up_to_date_texts(def);
            emit_sync_phase(app, def.id.as_str(), "skip", 2, &phase_text);
            sink.message(def.tier, result_text);
            let mut ready = view;
            ready.reg = ready_registry(ready.reg);
            emit_view(app, &ready, AssetStage::Ready, StageDetail::default());
            continue;
        }
        planned.push(Planned {
            def,
            path: fact.path,
            action,
            present: fact.present,
            reg: fact.reg,
            registry_rows: fact.registry_rows,
        });
    }

    // --- Preflight: fail before downloading anything when the disk is short. ---
    let needs: Vec<AssetNeed> = planned
        .iter()
        .map(|item| {
            let part = if item.action == PlannedAction::Download {
                partial_len(&item.path)
            } else {
                0
            };
            asset_need(
                item.def,
                item.action,
                item.reg.as_ref().and_then(|r| r.remote_content_length),
                part,
            )
        })
        .collect();
    let download_dir = effective_dir.to_path_buf();
    let free = FreeSpace {
        data_dir: available_bytes(data_dir).ok(),
        download_dir: available_bytes(&download_dir).ok(),
        same_volume: same_volume(data_dir, &download_dir),
    };
    if let Err(shortfall) = check_space(&needs, &free) {
        let message = format!("{} Nothing was downloaded.", shortfall.message());
        sink.error(first_tier, message.clone());
        for item in &planned {
            let view = JobView {
                def: item.def,
                path: item.path.clone(),
                data_dir: data_dir.to_path_buf(),
                custom_dir: custom_dir.clone(),
                reg: item.reg.clone(),
                row_count: item.registry_rows,
            };
            emit_view(
                app,
                &view,
                AssetStage::Failed,
                StageDetail::failure("disk_full", message.clone()),
            );
        }
        emit_sync_phase_with(
            app,
            "__bulk__",
            "bulk",
            2,
            &message,
            serde_json::json!({ "state": "failed", "error_kind": "disk_full" }),
        );
        return Ok(sink.into_vec());
    }

    // --- Run: parallel downloads, serial imports. ---
    let mut jobs = Vec::new();
    let mut rts = Vec::new();
    for (item, need) in planned.into_iter().zip(needs) {
        let state = if item.action == PlannedAction::Download {
            JobState::QueuedDownload
        } else {
            JobState::AwaitingImport
        };
        let host = (item.action == PlannedAction::Download).then_some(item.def.host);
        jobs.push(Job::new(item.def.id, host, state));
        let view = JobView {
            def: item.def,
            path: item.path,
            data_dir: data_dir.to_path_buf(),
            custom_dir: custom_dir.clone(),
            reg: item.reg,
            row_count: item.registry_rows,
        };
        emit_view(app, &view, AssetStage::Queued, StageDetail::default());
        if item.action == PlannedAction::ImportOnly {
            let message = if item.def.kind == AssetKind::Derived {
                format!("Building {}…", item.def.label)
            } else {
                format!("Step 2/2 · Indexing local {}…", item.def.label)
            };
            emit_sync_phase_with(
                app,
                item.def.id.as_str(),
                "import",
                2,
                &message,
                serde_json::json!({ "state": "queued" }),
            );
        }
        rts.push(JobRt {
            view,
            action: item.action,
            present_before: item.present,
            need,
        });
    }

    if jobs.is_empty() {
        return Ok(sink.into_vec());
    }

    let (tx, rx) = tokio::sync::mpsc::unbounded_channel();
    let import_total = jobs.len();
    let run = Run {
        env,
        jobs,
        rts,
        sink,
        budget,
        ledger: Arc::new(StdMutex::new(SpaceLedger::new(free))),
        tx,
        imports_started: 0,
        import_total,
        download_cancel_seen: false,
        import_cancel_seen: false,
    };
    Ok(run.drive(rx).await.into_vec())
}

pub async fn sync_offline_assets_subset(
    data_dir: &Path,
    db_path: &Path,
    asset_ids: Vec<OfflineAssetId>,
    force: bool,
    // When true (Sync All Missing / Sync Tier without force), skip assets that
    // are already on disk, not outdated, and indexed. Single-asset Re-sync
    // passes false so local re-import still runs.
    skip_if_current: bool,
    sample_id: Option<i64>,
    app: Option<&AppHandle>,
) -> Result<OfflineSyncResult, String> {
    let tier = asset_ids
        .first()
        .and_then(|first| asset_def(*first))
        .map_or(0, |def| def.tier);
    emit_sync_phase_with(
        app,
        "__bulk__",
        "bulk",
        1,
        &format!("Sync · preparing tier {tier} ({} asset(s))…", asset_ids.len()),
        serde_json::json!({ "tier": tier, "asset_count": asset_ids.len() }),
    );
    let parts = run_sync(SyncRequest {
        data_dir,
        db_path,
        ids: asset_ids,
        force,
        skip_if_current,
        sample_id,
        app,
        ensure_tiers: Vec::new(),
    })
    .await?;
    Ok(merge_results(tier, parts))
}

pub async fn sync_offline_tier(
    data_dir: &Path,
    db_path: &Path,
    tier: u8,
    force: bool,
    sample_id: Option<i64>,
    app: Option<&AppHandle>,
) -> Result<OfflineSyncResult, String> {
    let ids: Vec<OfflineAssetId> = all_assets()
        .iter()
        .filter(|a| a.tier == tier)
        .map(|a| a.id)
        .collect();
    sync_offline_assets_subset(data_dir, db_path, ids, force, !force, sample_id, app).await
}

#[cfg(test)]
struct ImportBatchResult {
    synced: Vec<String>,
    messages: Vec<String>,
    errors: Vec<String>,
}

/// Import a list of assets in order on one connection (tests; the run uses
/// `import_job_blocking`, one asset at a time).
#[cfg(test)]
fn import_assets_sync(
    data_dir: &Path,
    db_path: &Path,
    ids: &[OfflineAssetId],
    sample_id: Option<i64>,
    app: Option<tauri::AppHandle>,
) -> Result<ImportBatchResult, String> {
    let mut out = ImportBatchResult {
        synced: Vec::new(),
        messages: Vec::new(),
        errors: Vec::new(),
    };
    with_conn(db_path, |conn| {
        for id in ids {
            if is_offline_import_cancelled() {
                out.errors.push("Import cancelled by user.".to_string());
                break;
            }
            match import_asset_outcome(conn, data_dir, db_path, *id, sample_id, app.as_ref()) {
                Ok(outcome) => {
                    out.synced.push(id.as_str().to_string());
                    out.messages.push(outcome.message);
                }
                Err(e) => {
                    let cancelled = e.contains("cancelled");
                    out.errors.push(e);
                    if cancelled {
                        break;
                    }
                }
            }
        }
        Ok(())
    })?;
    Ok(out)
}

pub async fn build_tier2_for_sample(
    data_dir: &Path,
    db_path: &Path,
    sample_id: i64,
    app: Option<&AppHandle>,
) -> Result<OfflineSyncResult, String> {
    sync_offline_assets_subset(
        data_dir,
        db_path,
        vec![OfflineAssetId::Tier2VariantLocus],
        false,
        false,
        Some(sample_id),
        app,
    )
    .await
}

/// Sync a single asset by id (force controls whether to re-download existing files).
pub async fn sync_single_asset(
    data_dir: &Path,
    db_path: &Path,
    asset_id: &str,
    force: bool,
    sample_id: Option<i64>,
    app: Option<&AppHandle>,
) -> Result<OfflineSyncResult, String> {
    let ids = single_asset_ids(asset_id)?;
    // Re-sync must re-import even when the remote file is unchanged.
    sync_offline_assets_subset(data_dir, db_path, ids, force, false, sample_id, app).await
}

fn single_asset_ids(asset_id: &str) -> Result<Vec<OfflineAssetId>, String> {
    OfflineAssetId::from_str_id(asset_id)
        .map(|id| vec![id])
        .ok_or_else(|| format!("Unknown asset id: {asset_id}"))
}

/// Sync all tiers in one run, downloading only missing or outdated assets.
/// Downloads overlap across hosts and each catalog is indexed as soon as its
/// own file lands; the result is still one `OfflineSyncResult` per tier.
/// Does not force re-download.
pub async fn sync_all_missing(
    data_dir: &Path,
    db_path: &Path,
    sample_id: Option<i64>,
    app: Option<&AppHandle>,
) -> Result<Vec<OfflineSyncResult>, String> {
    emit_sync_phase(
        app,
        "__bulk__",
        "bulk",
        1,
        "Sync All Missing · scanning tiers 0–2…",
    );
    let ids: Vec<OfflineAssetId> = all_assets().iter().map(|a| a.id).collect();
    let results = run_sync(SyncRequest {
        data_dir,
        db_path,
        ids,
        force: false,
        skip_if_current: true,
        sample_id,
        app,
        ensure_tiers: vec![0, 1, 2],
    })
    .await?;
    emit_sync_phase(app, "__bulk__", "bulk", 2, "Sync All Missing · complete");
    Ok(results)
}

fn gwas_download_required(force: bool, local_present: bool) -> bool {
    force || !local_present
}

fn import_asset_outcome(
    conn: &Connection,
    data_dir: &Path,
    db_path: &Path,
    id: OfflineAssetId,
    sample_id: Option<i64>,
    app: Option<&tauri::AppHandle>,
) -> Result<ImportOutcome, String> {
    let custom_dir = get_custom_download_dir_from_db(db_path);
    let effective_dir = custom_dir.as_deref().unwrap_or(data_dir);
    let def = asset_def(id).ok_or_else(|| format!("Unknown asset {:?}", id))?;
    let path = managed_asset_path(data_dir, custom_dir.as_deref(), def);

    // Hash-gate large catalog imports: refuse to index when a sibling .md5/.sha256
    // proves the local file is corrupt (remote .md5 already checked at download).
    if matches!(
        id,
        OfflineAssetId::ClinvarVariantSummary
            | OfflineAssetId::ClinvarSubmissionSummary
            | OfflineAssetId::DbsnpMergedJson
            | OfflineAssetId::DbsnpWithdrawnJson
            | OfflineAssetId::GwasCatalog
    ) {
        if let Some(local) = resolve_local_asset_path(&path) {
            emit_import_step(
                app,
                id,
                0,
                0,
                &format!("Checking the downloaded {} file…", def.label),
            );
            verify_local_hash_sidecar(&local)?;
        }
    }

    let row_count = match id {
        OfflineAssetId::GwasCatalog => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "gwas")
                .map_err(|e| e.to_string())?;
            import_gwas_from_local_files(effective_dir, db_path, app)?
        }
        OfflineAssetId::LiftoverChain => {
            if !path.exists() {
                return Err("Liftover chain missing — sync Tier 0".into());
            }
            let n = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
            let hash = sha256_file(&path).ok();
            upsert_registry(
                conn,
                id,
                def.tier,
                &path,
                def.url.unwrap_or(""),
                None,
                n,
                hash.as_deref(),
                1,
                None,
                false,
            )?;
            1
        }
        OfflineAssetId::GnomadIndexManifest => {
            if path.exists() {
                upsert_registry(
                    conn,
                    id,
                    def.tier,
                    &path,
                    "local",
                    None,
                    std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0),
                    None,
                    1,
                    None,
                    false,
                )?;
            }
            1
        }
        OfflineAssetId::ClinvarVariantSummary => {
            // Always attach under App/Data (not raw_downloads/) so status + reports see the same DB.
            crate::db::ensure_catalog_db_attached(conn, data_dir, "clinvar")
                .map_err(|e| e.to_string())?;
            let eff_path = resolve_local_asset_path(&path)
                .ok_or_else(|| "ClinVar file missing — run Tier 1 sync".to_string())?;
            import_clinvar_variant_summary(conn, &eff_path, app)?
        }
        OfflineAssetId::ClinvarSubmissionSummary => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "clinvar_submissions")
                .map_err(|e| e.to_string())?;
            let eff_path = resolve_local_asset_path(&path).ok_or_else(|| {
                "ClinVar submission summary missing — download the companion file first".to_string()
            })?;
            import_clinvar_submission_summary(data_dir, &eff_path, app)?
        }
        OfflineAssetId::PharmgkbClinicalVariants => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "pharmgkb")
                .map_err(|e| e.to_string())?;
            if !path.exists() {
                return Err("PharmGKB clinical zip missing".into());
            }
            import_pharmgkb_clinical_variants(conn, &path)?
        }
        OfflineAssetId::PharmgkbGenes => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "pharmgkb")
                .map_err(|e| e.to_string())?;
            if !path.exists() {
                return Err("PharmGKB genes zip missing".into());
            }
            import_pharmgkb_genes(conn, &path)?
        }
        OfflineAssetId::ClingenGeneValidity => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "clingen")
                .map_err(|e| e.to_string())?;
            let eff_path =
                resolve_local_asset_path(&path).ok_or_else(|| "ClinGen CSV missing".to_string())?;
            import_clingen_gene_validity(conn, &eff_path)?
        }
        OfflineAssetId::ManeSelectSummary => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "mane")
                .map_err(|e| e.to_string())?;
            let eff_path = resolve_local_asset_path(&path)
                .ok_or_else(|| "MANE summary missing".to_string())?;
            import_mane_summary(conn, &eff_path)?
        }
        OfflineAssetId::DbsnpMergedJson => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "dbsnp")
                .map_err(|e| e.to_string())?;
            let eff_path = resolve_local_asset_path(&path)
                .ok_or_else(|| "dbSNP merged JSON missing".to_string())?;
            import_dbsnp_merged(conn, &eff_path, app)?
        }
        OfflineAssetId::DbsnpWithdrawnJson => {
            crate::db::ensure_catalog_db_attached(conn, data_dir, "dbsnp")
                .map_err(|e| e.to_string())?;
            let eff_path = resolve_local_asset_path(&path)
                .ok_or_else(|| "dbSNP withdrawn JSON missing".to_string())?;
            import_dbsnp_withdrawn(conn, &eff_path, app)?
        }
        OfflineAssetId::Tier2VariantLocus => {
            ensure_tier2_meta(effective_dir)?;
            let meta_path = managed_asset_path(data_dir, custom_dir.as_deref(), def);
            // Genotypes live in per-sample DBs — never query them on the registry conn.
            let count = if let Some(sid) = sample_id {
                build_variant_locus_for_sample_in_data_dir(data_dir, sid)?
            } else {
                build_variant_locus_all_samples(data_dir, conn)?
            };
            upsert_registry(
                conn, id, def.tier, &meta_path, "derived", None, 0, None, count, None, false,
            )?;
            count
        }
    };

    let mut final_rows = row_count;
    if id != OfflineAssetId::Tier2VariantLocus && id != OfflineAssetId::GnomadIndexManifest {
        final_rows = record_import(conn, def, &path, row_count, app)?;
    }

    Ok(ImportOutcome {
        message: format!("{}: {row_count} rows loaded", def.label),
        row_count: final_rows,
        registry: None,
    })
}

/// Indeterminate (`percent` 0 with no rows) or near-complete progress for the steps
/// around an import that report nothing themselves.
fn emit_import_step(
    app: Option<&AppHandle>,
    id: OfflineAssetId,
    rows: u64,
    percent: u64,
    message: &str,
) {
    if let Some(handle) = app {
        let _ = handle.emit(
            "offline:import_progress",
            serde_json::json!({
                "asset_id": id.as_str(),
                "rows_processed": rows,
                "percent": percent,
                "rows_per_second": 0,
                "eta_seconds": null,
                "message": message,
            }),
        );
    }
}

/// Record a committed import, then tidy the source file. Returns the row count stored.
///
/// The record comes first: closing the app while the file is compressed or hashed must
/// not leave a finished database marked as not indexed.
fn record_import(
    conn: &Connection,
    def: &OfflineAssetDef,
    path: &Path,
    imported_rows: u64,
    app: Option<&AppHandle>,
) -> Result<u64, String> {
    let id = def.id;
    let local_path = resolve_local_asset_path(path).unwrap_or_else(|| path.to_path_buf());
    let file_len = |file: &Path| std::fs::metadata(file).map_or(0, |m| m.len());
    let downloaded = read_registry(conn, id.as_str());
    let downloaded_bytes = file_len(&local_path);
    upsert_registry(
        conn,
        id,
        def.tier,
        &local_path,
        def.url.unwrap_or("derived"),
        None,
        downloaded_bytes,
        downloaded.as_ref().and_then(|r| r.local_sha256.as_deref()),
        imported_rows,
        None,
        false,
    )?;

    emit_import_step(
        app,
        id,
        imported_rows,
        99,
        &format!("Finishing {}: checking the downloaded file…", def.label),
    );
    // The import is already recorded, so a failed compression only costs disk space.
    let final_path = compress_if_large(&local_path, DEFAULT_COMPRESSION_THRESHOLD_BYTES)
        .unwrap_or_else(|error| {
            crate::app_log::log("OFFLINE_SYNC", &format!("compress {}: {error}", id.as_str()));
            local_path.clone()
        });
    let final_bytes = file_len(&final_path);
    // The download already hashed this exact file; do not read gigabytes again.
    let known_hash = downloaded
        .filter(|row| final_path == local_path && row.local_bytes as u64 == final_bytes)
        .and_then(|row| row.local_sha256);
    let hash = known_hash.or_else(|| sha256_file(&final_path).ok());

    // dbSNP merged and withdrawn share a table, so each keeps its importer's own count.
    let rows = if matches!(
        id,
        OfflineAssetId::DbsnpMergedJson | OfflineAssetId::DbsnpWithdrawnJson
    ) {
        imported_rows
    } else {
        row_count_for_asset(conn, id)
    };
    let indexed_at = (catalog_table_for(id).is_some() && rows > 0)
        .then(crate::research::util::unix_now);
    conn.execute(
        "UPDATE reference.offline_asset_registry
         SET local_path = ?, local_bytes = ?, local_sha256 = ?, row_count = ?,
             indexed_at = COALESCE(?, indexed_at)
         WHERE asset_id = ?",
        rusqlite::params![
            final_path.to_string_lossy(),
            final_bytes as i64,
            hash,
            rows as i64,
            indexed_at,
            id.as_str()
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(rows)
}

fn asset_local_present(
    data_dir: &Path,
    custom_dir: Option<&Path>,
    def: &OfflineAssetDef,
    path: &Path,
) -> bool {
    let base = custom_dir.unwrap_or(data_dir);
    resolve_local_asset_path(path).is_some()
        || (def.id == OfflineAssetId::GwasCatalog
            && (base
                .join("references")
                .join("gwas-catalog-associations_ontology-annotated.tsv")
                .exists()
                || base
                    .join("references")
                    .join("gwas-catalog-associations_ontology-annotated.tsv.gz")
                    .exists()
                || base
                    .join("references")
                    .join("gwas-catalog-associations_ontology-annotated-full.zip")
                    .exists()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::offline::download::count_download_stop;

    fn fixture_data_dir(label: &str) -> std::path::PathBuf {
        static NEXT_ID: std::sync::atomic::AtomicUsize =
            std::sync::atomic::AtomicUsize::new(0);
        std::env::temp_dir().join(format!(
            "dna_tools_{label}_{}_{}",
            std::process::id(),
            NEXT_ID.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
        ))
    }

    #[test]
    fn probe_failures_are_described_in_plain_language() {
        assert!(
            describe_probe_failure("HEAD https://example.org/a returned HTTP 404 Not Found")
                .contains("no longer lists")
        );
        assert!(describe_probe_failure("HEAD returned HTTP 503 Service Unavailable").contains("503"));
        assert!(
            describe_probe_failure("HEAD failed for https://example.org: operation timed out")
                .contains("too long")
        );
        assert!(
            describe_probe_failure("HEAD failed: error sending request: dns error")
                .contains("internet connection")
        );
        // Raw transport text and URLs are never echoed to the user.
        assert!(!describe_probe_failure("HEAD failed for https://secret.example/x: boom").contains("secret.example"));
    }

    #[test]
    fn sync_phase_payload_carries_label_and_structured_extras() {
        let payload = sync_phase_payload(
            "gwas_catalog",
            "import",
            2,
            "Step 2/2 · Indexing",
            serde_json::json!({ "state": "queued", "tier": 1 }),
        );
        assert_eq!(payload["asset_id"], "gwas_catalog");
        assert_eq!(payload["phase"], "import");
        assert_eq!(payload["total_steps"], 2);
        assert_eq!(payload["state"], "queued");
        assert_eq!(payload["tier"], 1);
        assert!(payload["label"].is_string());
    }

    #[test]
    fn sync_phase_payload_without_extras_or_known_asset_stays_minimal() {
        let payload = sync_phase_payload("__bulk__", "bulk", 1, "scan", serde_json::Value::Null);
        assert!(payload["label"].is_null());
        assert!(payload.get("state").is_none());
    }

    #[test]
    fn remote_updates_are_still_checked_after_the_source_file_is_removed() {
        let mut registry = crate::offline::registry::RegistryRow::default();
        assert!(!should_probe_installed_revision(false, None));
        assert!(!should_probe_installed_revision(false, Some(&registry)));

        registry.local_sha256 = Some("synthetic-hash".into());
        assert!(should_probe_installed_revision(false, Some(&registry)));
        assert!(should_probe_installed_revision(true, None));
    }

    #[test]
    fn remote_file_marker_uses_plain_language_for_etag_only_changes() {
        let mut registry = crate::offline::registry::RegistryRow::default();
        registry.remote_etag = Some("private-installed-etag".into());
        registry.checked_etag = Some("private-current-etag".into());
        assert_eq!(
            remote_file_marker(&registry).as_deref(),
            Some("File identifier changed")
        );

        registry.checked_etag = registry.remote_etag.clone();
        assert_eq!(remote_file_marker(&registry), None);

        registry.checked_content_filename = Some("clinicalVariants.zip".into());
        assert_eq!(
            remote_file_marker(&registry).as_deref(),
            Some("clinicalVariants.zip")
        );
    }

    #[test]
    fn a_single_asset_update_does_not_expand_to_unrelated_catalogs() {
        assert_eq!(
            single_asset_ids("pharmgkb_clinical_variants").expect("ClinPGx asset id"),
            vec![OfflineAssetId::PharmgkbClinicalVariants]
        );
        assert_eq!(
            single_asset_ids("pharmgkb_genes").expect("ClinPGx genes asset id"),
            vec![OfflineAssetId::PharmgkbGenes]
        );
        assert_eq!(
            single_asset_ids("dbsnp_merged_json").expect("dbSNP asset id"),
            vec![OfflineAssetId::DbsnpMergedJson]
        );
        assert!(single_asset_ids("not-a-catalog").is_err());
    }

    #[test]
    fn gwas_keeps_an_installed_catalog_unless_an_update_is_asked_for() {
        assert!(!gwas_download_required(false, true));
    }

    #[test]
    fn gwas_downloads_when_missing_or_forced() {
        assert!(gwas_download_required(false, false));
        assert!(gwas_download_required(true, true));
    }

    #[test]
    fn semantic_catalog_check_flags_a_gwas_catalog_imported_without_study_alleles() {
        let data_dir = fixture_data_dir("gwas_semantics");
        std::fs::create_dir_all(&data_dir).expect("create GWAS semantic fixture directory");
        let db_path = data_dir.join("user_genome.db");
        let conn = crate::db::connect(&db_path).expect("open GWAS semantic fixture DB");
        crate::db::ensure_catalog_db_attached(&conn, &data_dir, "gwas").expect("attach GWAS fixture catalog");

        // An empty catalog is "not installed", not "needs a refresh".
        assert!(!asset_semantic_refresh_required(&conn, OfflineAssetId::GwasCatalog));

        conn.execute(
            "INSERT INTO gwas.gwas_reference (rsid, associations_json) VALUES ('rs1', '[{\"trait_name\":\"x\",\"pvalue\":1e-9}]')",
            [],
        )
        .expect("seed an old-format row");
        assert!(asset_semantic_refresh_required(&conn, OfflineAssetId::GwasCatalog));

        conn.execute(
            "INSERT INTO gwas.gwas_reference (rsid, associations_json) VALUES ('rs2', '[{\"reported_risk_allele\":\"rs2-A\"}]')",
            [],
        )
        .expect("seed a current-format row");
        assert!(!asset_semantic_refresh_required(&conn, OfflineAssetId::GwasCatalog));

        drop(conn);
        std::fs::remove_dir_all(&data_dir).expect("remove GWAS semantic fixture directory");
    }

    #[test]
    fn semantic_catalog_check_flags_a_clinvar_index_built_without_unindexed_variants() {
        let data_dir = fixture_data_dir("clinvar_unindexed_semantics");
        std::fs::create_dir_all(&data_dir).expect("create ClinVar semantic fixture directory");
        let db_path = data_dir.join("user_genome.db");
        let conn = crate::db::connect(&db_path).expect("open ClinVar semantic fixture DB");
        crate::db::ensure_catalog_db_attached(&conn, &data_dir, "clinvar").expect("attach ClinVar fixture catalog");
        conn.execute(
            "CREATE TABLE IF NOT EXISTS clinvar.clinvar_reference (
                rsid TEXT NOT NULL, variation_id TEXT, gene_symbol TEXT, assembly TEXT
            )",
            [],
        )
        .expect("create ClinVar fixture table");

        // An empty catalog is "not installed", not "needs a refresh".
        assert!(!asset_semantic_refresh_required(&conn, OfflineAssetId::ClinvarVariantSummary));
        conn.execute(
            "INSERT INTO clinvar.clinvar_reference (rsid, variation_id, gene_symbol, assembly) VALUES ('rs1', '1', 'GENE', 'GRCh38')",
            [],
        )
        .expect("seed an old-format row");
        assert!(asset_semantic_refresh_required(&conn, OfflineAssetId::ClinvarVariantSummary));
        conn.execute(
            "INSERT INTO clinvar.clinvar_reference (rsid, variation_id, gene_symbol, assembly) VALUES ('', '2', 'GENE', 'GRCh38')",
            [],
        )
        .expect("seed a current-format row");
        assert!(!asset_semantic_refresh_required(&conn, OfflineAssetId::ClinvarVariantSummary));

        drop(conn);
        std::fs::remove_dir_all(&data_dir).expect("remove ClinVar semantic fixture directory");
    }

    #[test]
    fn semantic_catalog_check_detects_empty_clinpgx_annotations() {
        let data_dir = fixture_data_dir("clinpgx_semantics");
        std::fs::create_dir_all(&data_dir).expect("create ClinPGx semantic fixture directory");
        let db_path = data_dir.join("user_genome.db");
        let conn = crate::db::connect(&db_path).expect("open ClinPGx semantic fixture DB");
        crate::db::ensure_catalog_db_attached(&conn, &data_dir, "pharmgkb")
            .expect("attach ClinPGx fixture catalog");

        conn.execute(
            "INSERT INTO pharmgkb.pharmgkb_clinical_variants
             (rsid, gene, drug, phenotype, evidence_level, raw_json)
             VALUES (?, ?, ?, ?, ?, ?)",
            rusqlite::params!["rs-semantic", "GENE", "", "", "1A", "fixture"],
        )
        .expect("seed semantically incomplete ClinPGx row");
        assert!(asset_semantic_refresh_required(
            &conn,
            OfflineAssetId::PharmgkbClinicalVariants
        ));

        conn.execute(
            "UPDATE pharmgkb.pharmgkb_clinical_variants SET drug = ? WHERE rsid = ?",
            rusqlite::params!["fixture drug", "rs-semantic"],
        )
        .expect("repair semantic fixture row");
        assert!(!asset_semantic_refresh_required(
            &conn,
            OfflineAssetId::PharmgkbClinicalVariants
        ));
        assert!(!asset_semantic_refresh_required(
            &conn,
            OfflineAssetId::ClinvarVariantSummary
        ));

        drop(conn);
        std::fs::remove_dir_all(&data_dir).expect("remove ClinPGx semantic fixture directory");
    }

    #[test]
    fn local_import_reports_missing_fixture_then_recovers() {
        let data_dir = fixture_data_dir("import_recovery");
        std::fs::create_dir_all(&data_dir).expect("create import fixture directory");
        let db_path = data_dir.join("user_genome.db");

        let missing = import_assets_sync(
            &data_dir,
            &db_path,
            &[OfflineAssetId::LiftoverChain],
            None,
            None,
        )
        .expect("missing fixture should be reported in the batch result");
        assert!(missing.synced.is_empty());
        assert_eq!(missing.errors.len(), 1);
        assert!(missing.errors[0].contains("Liftover chain missing"));

        let definition = asset_def(OfflineAssetId::LiftoverChain).expect("liftover definition");
        let fixture_path = local_path(&data_dir, None, definition);
        std::fs::write(&fixture_path, b"chain-fixture").expect("write recovery fixture");

        let recovered = import_assets_sync(
            &data_dir,
            &db_path,
            &[OfflineAssetId::LiftoverChain],
            None,
            None,
        )
        .expect("recovery import should complete");
        assert_eq!(recovered.synced, vec!["liftover_chain"]);
        assert!(recovered.errors.is_empty());

        let conn = crate::db::connect(&db_path).expect("open recovered registry");
        let registry = read_registry(&conn, "liftover_chain").expect("recovered registry row");
        assert_eq!(registry.local_bytes, 13);
        assert!(!registry.update_available);
        drop(conn);
        std::fs::remove_dir_all(&data_dir).expect("remove import fixture directory");
    }

    #[test]
    fn clingen_import_reports_missing_fixture_then_recovers_with_real_csv_shape() {
        let data_dir = fixture_data_dir("clingen_recovery");
        std::fs::create_dir_all(&data_dir).expect("create ClinGen fixture directory");
        let db_path = data_dir.join("user_genome.db");

        let missing = import_assets_sync(
            &data_dir,
            &db_path,
            &[OfflineAssetId::ClingenGeneValidity],
            None,
            None,
        )
        .expect("missing ClinGen fixture should be reported in the batch result");
        assert!(missing.synced.is_empty());
        assert_eq!(missing.errors.len(), 1);
        assert!(missing.errors[0].contains("ClinGen CSV missing"));

        let definition =
            asset_def(OfflineAssetId::ClingenGeneValidity).expect("ClinGen definition");
        let fixture_path = local_path(&data_dir, None, definition);
        std::fs::create_dir_all(fixture_path.parent().expect("ClinGen fixture parent"))
            .expect("create ClinGen fixture parent");
        std::fs::write(
            &fixture_path,
            "ClinGen fixture preamble\n\"GENE SYMBOL\",\"DISEASE LABEL\",\"CLASSIFICATION\",\"MOI\",\"ONLINE REPORT\",\"GENE ID (HGNC)\"\n\"FIXTURE1\",\"Fixture condition\",\"Definitive\",\"Autosomal dominant\",\"https://example.invalid/fixture\",\"HGNC:1\"\n",
        )
        .expect("write ClinGen CSV fixture");

        let recovered = import_assets_sync(
            &data_dir,
            &db_path,
            &[OfflineAssetId::ClingenGeneValidity],
            None,
            None,
        )
        .expect("ClinGen recovery import should complete");
        assert_eq!(recovered.synced, vec!["clingen_gene_validity"]);
        assert!(recovered.errors.is_empty());

        let conn = crate::db::connect(&db_path).expect("open recovered ClinGen registry");
        assert_eq!(
            row_count_for_asset(&conn, OfflineAssetId::ClingenGeneValidity),
            1
        );
        let registry = read_registry(&conn, "clingen_gene_validity")
            .expect("recovered ClinGen registry row");
        assert!(registry.local_bytes > 0);
        assert!(!registry.update_available);
        drop(conn);
        std::fs::remove_dir_all(&data_dir).expect("remove ClinGen fixture directory");
    }

    #[test]
    fn runtime_artifact_inventory_is_bounded_and_aggregate_only() {
        let data_dir = fixture_data_dir("runtime_artifacts");
        std::fs::create_dir_all(data_dir.join("raw_downloads/clinvar"))
            .expect("create raw download fixture directory");
        std::fs::create_dir_all(data_dir.join("references"))
            .expect("create references fixture directory");
        std::fs::create_dir_all(data_dir.join("samples/1"))
            .expect("create private sample fixture directory");
        std::fs::write(data_dir.join("raw_downloads/clinvar/catalog.part"), b"abc")
            .expect("write catalog partial");
        std::fs::write(data_dir.join("references/gwas.part"), b"defg").expect("write GWAS partial");
        std::fs::write(data_dir.join("GRCh37_to_GRCh38.chain.gz.part"), b"hijkl")
            .expect("write chain partial");
        std::fs::write(data_dir.join("samples/1/private.part"), b"private")
            .expect("write private partial");
        std::fs::write(data_dir.join("api_cache.db-wal"), b"sidecar")
            .expect("write app cache sidecar");
        std::fs::write(data_dir.join("user_genome.db-wal"), b"private")
            .expect("write private database sidecar");

        let conn = rusqlite::Connection::open_in_memory().expect("open status fixture database");
        conn.execute_batch(
            "
            ATTACH DATABASE ':memory:' AS api_cache_db;
            CREATE TABLE api_cache_db.api_cache (url TEXT PRIMARY KEY, response_json TEXT NOT NULL, fetched_at INTEGER NOT NULL);
            CREATE TABLE api_cache_db.api_cache_entries (cache_id TEXT PRIMARY KEY, response_body TEXT);
            INSERT INTO api_cache_db.api_cache VALUES ('fixture-url', '{}', 1);
            INSERT INTO api_cache_db.api_cache_entries VALUES ('fixture-cache', '{}');
            ",
        )
        .expect("seed cache status fixture");

        let status = collect_runtime_artifacts(&data_dir, None, &conn);
        assert_eq!(status.partial_download_files, 3);
        assert_eq!(status.partial_download_bytes, 12);
        assert_eq!(status.sqlite_sidecar_files, 1);
        assert_eq!(status.rebuildable_cache_rows, 2);

        drop(conn);
        std::fs::remove_dir_all(&data_dir).expect("remove runtime artifact fixture");
    }

    // ---- status path: single connection, no profile access, flags kept, single-flight ----

    fn status_registry(dir: &Path) -> Connection {
        std::fs::create_dir_all(dir).expect("create status fixture directory");
        let conn = crate::db::connect_registry_status(&dir.join("user_genome.db"))
            .expect("open registry-only connection");
        migrate_offline_schema(&conn).expect("migrate registry schema");
        conn
    }

    fn seed_flagged_gwas(conn: &Connection, dir: &Path) {
        let def = asset_def(OfflineAssetId::GwasCatalog).expect("gwas definition");
        let file = local_path(dir, None, def);
        std::fs::create_dir_all(file.parent().expect("gwas dir")).expect("create gwas dir");
        std::fs::write(&file, b"abc").expect("write gwas file");
        let head = RemoteHead {
            content_length: Some(3),
            etag: Some("\"old\"".into()),
            last_modified: None,
            content_filename: None,
        };
        upsert_registry(
            conn,
            OfflineAssetId::GwasCatalog,
            def.tier,
            &file,
            "https://example.invalid/gwas",
            Some(&head),
            3,
            None,
            10,
            Some("old"),
            true,
        )
        .expect("seed a flagged GWAS row");
        conn.execute("UPDATE reference.offline_asset_registry SET checked_at = 111", [])
            .expect("seed an old check time");
    }

    /// Loopback server that answers every request with `status` until stopped.
    fn serve_status(
        status: &'static str,
        extra_headers: &'static str,
    ) -> (
        std::net::SocketAddr,
        Arc<AtomicBool>,
        std::thread::JoinHandle<()>,
    ) {
        use std::io::{Read, Write};
        let listener = std::net::TcpListener::bind(("127.0.0.1", 0)).expect("bind status fixture");
        let address = listener.local_addr().expect("status fixture address");
        listener
            .set_nonblocking(true)
            .expect("set status fixture nonblocking");
        let stop = Arc::new(AtomicBool::new(false));
        let flag = Arc::clone(&stop);
        let worker = std::thread::spawn(move || {
            while !flag.load(Ordering::SeqCst) {
                let Ok((mut stream, _)) = listener.accept() else {
                    std::thread::sleep(Duration::from_millis(5));
                    continue;
                };
                // Windows may hand back a nonblocking accepted socket.
                stream.set_nonblocking(false).expect("blocking stream");
                stream
                    .set_read_timeout(Some(Duration::from_secs(2)))
                    .expect("read timeout");
                let mut buffer = Vec::new();
                let mut chunk = [0u8; 512];
                while !buffer.windows(4).any(|window| window == b"\r\n\r\n") {
                    match stream.read(&mut chunk) {
                        Ok(0) | Err(_) => break,
                        Ok(n) => buffer.extend_from_slice(&chunk[..n]),
                    }
                }
                let response = format!(
                    "HTTP/1.1 {status}\r\n{extra_headers}Connection: close\r\n\r\n"
                );
                let _ = stream.write_all(response.as_bytes());
            }
        });
        (address, stop, worker)
    }

    fn gwas_probe(url: String, size_only: bool) -> UpdateProbe {
        UpdateProbe {
            id: OfflineAssetId::GwasCatalog,
            tier: 0,
            url,
            etag: Some("\"old\"".into()),
            last_modified: None,
            content_length: Some(3),
            version_label: Some("old".into()),
            size_only,
        }
    }

    #[test]
    fn status_inputs_never_open_profile_databases_or_create_the_profile_index() {
        let dir = fixture_data_dir("status_no_profile");
        let conn = status_registry(&dir);
        let sample = dir.join("samples").join("1");
        std::fs::create_dir_all(&sample).expect("create sample dir");
        std::fs::write(sample.join("sample.db"), b"private fixture").expect("write sample file");

        let inputs = read_status_inputs(&conn, &dir, None, &HashMap::new());
        let (tiers, _) = assemble_tiers(&inputs);
        assert_eq!(inputs.len(), all_assets().len());
        assert_eq!(tiers.len(), 3);
        // The locus count is the registry value (nothing recorded yet), never a profile scan.
        assert_eq!(indexed_summary_from(&inputs).variant_locus_rows, 0);

        assert_eq!(
            std::fs::read(sample.join("sample.db")).expect("read sample fixture"),
            b"private fixture"
        );
        assert!(!sample.join("sample.db-wal").exists());
        assert!(!dir.join("user_genome.db").exists());
        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove status fixture");
    }

    #[test]
    fn custom_download_dir_read_is_light_and_never_creates_the_database() {
        let dir = fixture_data_dir("custom_dir_read");
        std::fs::create_dir_all(&dir).expect("create fixture directory");
        let db_path = dir.join("user_genome.db");
        assert_eq!(get_custom_download_dir_from_db(&db_path), None);
        assert!(!db_path.exists(), "a missing database must not be created");

        {
            let conn = Connection::open(&db_path).expect("create app database fixture");
            conn.execute_batch(
                "CREATE TABLE app_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
                 INSERT INTO app_metadata (key, value) VALUES ('custom_download_dir', '  /fixture/refs  ');",
            )
            .expect("seed custom download dir");
        }
        assert_eq!(
            get_custom_download_dir_from_db(&db_path),
            Some(PathBuf::from("/fixture/refs"))
        );
        std::fs::remove_dir_all(&dir).expect("remove fixture directory");
    }

    #[test]
    fn plan_asks_installed_sources_for_a_revision_and_unknown_sizes_for_a_size_only() {
        let dir = fixture_data_dir("probe_plan");
        let conn = status_registry(&dir);
        seed_flagged_gwas(&conn, &dir);
        // ClinVar is not installed but its size is already known: no request needed.
        store_clinvar_size(&conn);

        let probes = plan_remote_probes(&conn, &dir, None);
        let gwas = probes
            .iter()
            .find(|p| p.id == OfflineAssetId::GwasCatalog)
            .expect("installed source is probed");
        assert!(!gwas.size_only);
        assert_eq!(gwas.etag.as_deref(), Some("\"old\""));
        assert!(
            !probes
                .iter()
                .any(|p| p.id == OfflineAssetId::ClinvarVariantSummary),
            "known size, not installed: nothing to ask"
        );
        let mane = probes
            .iter()
            .find(|p| p.id == OfflineAssetId::ManeSelectSummary)
            .expect("unknown size is looked up");
        assert!(mane.size_only);
        assert!(probes.iter().all(|p| p.id != OfflineAssetId::Tier2VariantLocus));
        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture directory");
    }

    fn store_clinvar_size(conn: &Connection) {
        crate::offline::registry::record_remote_probes(
            conn,
            &[ProbeWrite {
                asset_id: OfflineAssetId::ClinvarVariantSummary,
                tier: 1,
                url: "https://example.invalid/clinvar".into(),
                content_length: Some(5_000),
                revision: None,
            }],
        )
        .expect("store a known size");
    }

    #[tokio::test(flavor = "current_thread")]
    async fn a_failed_source_keeps_its_previous_update_flag_and_gets_a_reason() {
        let dir = fixture_data_dir("probe_failure");
        let conn = status_registry(&dir);
        seed_flagged_gwas(&conn, &dir);
        let (address, stop, worker) = serve_status("404 Not Found", "Content-Length: 0\r\n");

        let batch = run_probe_set(vec![gwas_probe(format!("http://{address}/gwas"), false)], 20).await;
        stop.store(true, Ordering::SeqCst);
        worker.join().expect("join status fixture");

        assert!(batch.answers.is_empty());
        assert_eq!(batch.checked, 1);
        let reason = batch.failures.get("gwas_catalog").expect("failure recorded");
        assert!(reason.contains("no longer lists"), "{reason}");

        // Saving the (empty) answers must not clear anything first.
        record_remote_probes(&conn, &probe_writes(&batch.answers)).expect("save answers");
        let reg = read_registry(&conn, "gwas_catalog").expect("gwas row");
        assert!(reg.update_available, "failed source keeps its flag");
        assert_eq!(reg.checked_at, Some(111), "failed source keeps its check time");

        // The status still shows the update, plus why the source could not be reached.
        let inputs = read_status_inputs(&conn, &dir, None, &batch.failures);
        let (tiers, total) = assemble_tiers(&inputs);
        let gwas = tiers
            .iter()
            .flat_map(|tier| tier.assets.iter())
            .find(|asset| asset.asset_id == "gwas_catalog")
            .expect("gwas status");
        assert!(gwas.update_available);
        assert_eq!(total, 1);
        assert_eq!(gwas.remote_error.as_deref(), Some(reason.as_str()));
        assert_eq!(gwas.last_checked_at, Some(111));
        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture directory");
    }

    #[tokio::test(flavor = "current_thread")]
    async fn an_answering_source_overwrites_its_flag_in_one_transaction() {
        let dir = fixture_data_dir("probe_answer");
        let conn = status_registry(&dir);
        seed_flagged_gwas(&conn, &dir);
        // Same validator as installed: the flag must clear. A changed one would set it.
        let (address, stop, worker) = serve_status(
            "200 OK",
            "Content-Length: 3\r\nETag: \"old\"\r\n",
        );
        let batch = run_probe_set(vec![gwas_probe(format!("http://{address}/gwas"), false)], 20).await;
        stop.store(true, Ordering::SeqCst);
        worker.join().expect("join status fixture");

        assert!(batch.failures.is_empty(), "{:?}", batch.failures);
        assert_eq!(batch.answers.len(), 1);
        assert!(!batch.answers[0].newer);
        record_remote_probes(&conn, &probe_writes(&batch.answers)).expect("save answers");
        let reg = read_registry(&conn, "gwas_catalog").expect("gwas row");
        assert!(!reg.update_available);
        assert!(reg.checked_at.is_some_and(|t| t > 111));
        drop(conn);
        std::fs::remove_dir_all(&dir).expect("remove fixture directory");
    }

    #[tokio::test(flavor = "current_thread")]
    async fn concurrent_callers_share_one_in_flight_run() {
        use std::sync::atomic::AtomicUsize;
        let flight = SingleFlight::<usize>::new();
        let runs = Arc::new(AtomicUsize::new(0));
        let make = |runs: Arc<AtomicUsize>| {
            move || -> BoxFuture<'static, usize> {
                async move {
                    tokio::time::sleep(Duration::from_millis(30)).await;
                    runs.fetch_add(1, Ordering::SeqCst) + 1
                }
                .boxed()
            }
        };
        let key = PathBuf::from("same-profile");
        let (a, b, c) = tokio::join!(
            flight.run(key.clone(), make(Arc::clone(&runs))),
            flight.run(key.clone(), make(Arc::clone(&runs))),
            flight.run(key.clone(), make(Arc::clone(&runs))),
        );
        assert_eq!((a, b, c), (1, 1, 1));
        assert_eq!(runs.load(Ordering::SeqCst), 1, "three callers, one run");

        // Once finished, the next call starts a fresh run; another key never joins this one.
        assert_eq!(flight.run(key.clone(), make(Arc::clone(&runs))).await, 2);
        let (x, y) = tokio::join!(
            flight.run(PathBuf::from("a"), make(Arc::clone(&runs))),
            flight.run(PathBuf::from("b"), make(Arc::clone(&runs))),
        );
        assert_ne!(x, y);
        assert_eq!(runs.load(Ordering::SeqCst), 4);
    }

    fn decision(kind: AssetKind) -> DecisionInput {
        DecisionInput {
            kind,
            file_only: false,
            force: false,
            skip_if_current: true,
            sample_given: false,
            present: true,
            database_only: false,
            semantic_refresh_required: false,
            indexed_rows: 10,
            import_pending: false,
        }
    }

    #[test]
    fn a_remote_file_is_downloaded_only_when_missing_or_forced() {
        let mut input = decision(AssetKind::RemoteFile);
        input.present = false;
        assert_eq!(decide_action(&input), PlannedAction::Download);
        let mut input = decision(AssetKind::RemoteFile);
        input.force = true;
        assert_eq!(decide_action(&input), PlannedAction::Download);
    }

    #[test]
    fn a_downloaded_file_that_was_never_imported_is_imported_not_fetched_again() {
        for kind in [AssetKind::RemoteFile, AssetKind::GwasSync] {
            let mut input = decision(kind);
            input.import_pending = true;
            assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
        }
    }

    #[test]
    fn a_current_indexed_remote_file_is_skipped_but_other_cases_import_it_again() {
        let input = decision(AssetKind::RemoteFile);
        assert_eq!(decide_action(&input), PlannedAction::UpToDate);
        // A single-asset re-sync does not skip.
        let mut input = decision(AssetKind::RemoteFile);
        input.skip_if_current = false;
        assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
        // A file that is on disk but never indexed is imported.
        let mut input = decision(AssetKind::RemoteFile);
        input.indexed_rows = 0;
        assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
        // An index that needs a semantic refresh is rebuilt from the local file.
        let mut input = decision(AssetKind::RemoteFile);
        input.semantic_refresh_required = true;
        assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
        // File-only assets (the chain) are done once present.
        let mut input = decision(AssetKind::RemoteFile);
        input.file_only = true;
        input.indexed_rows = 0;
        assert_eq!(decide_action(&input), PlannedAction::UpToDate);
    }

    #[test]
    fn a_usable_database_without_its_download_is_kept_until_something_needs_the_file() {
        for kind in [AssetKind::RemoteFile, AssetKind::GwasSync] {
            let mut input = decision(kind);
            input.present = false;
            input.database_only = true;
            assert_eq!(decide_action(&input), PlannedAction::UpToDate);
            // Only an explicit update replaces the database, even when it needs a refresh.
            input.semantic_refresh_required = true;
            input.skip_if_current = false;
            assert_eq!(decide_action(&input), PlannedAction::UpToDate);
            input.force = true;
            assert_eq!(decide_action(&input), PlannedAction::Download);
        }
    }

    fn write_bz2_asset(data_dir: &Path, id: OfflineAssetId, lines: &[&str]) -> PathBuf {
        use std::io::Write;
        let path = local_path(data_dir, None, asset_def(id).expect("asset definition"));
        std::fs::create_dir_all(path.parent().expect("asset parent")).expect("create asset parent");
        let file = std::fs::File::create(&path).expect("create asset fixture");
        let mut encoder = bzip2::write::BzEncoder::new(file, bzip2::Compression::default());
        for line in lines {
            writeln!(encoder, "{line}").expect("write asset fixture");
        }
        encoder.finish().expect("finish asset fixture");
        path
    }

    #[test]
    fn dbsnp_imports_record_their_own_rows_and_survive_deleting_the_download() {
        let data_dir = fixture_data_dir("dbsnp_record");
        std::fs::create_dir_all(&data_dir).expect("create dbSNP fixture directory");
        let db_path = data_dir.join("user_genome.db");
        let merged_path = write_bz2_asset(
            &data_dir,
            OfflineAssetId::DbsnpMergedJson,
            &[
                r#"{"refsnp_id":"100","merged_snapshot_data":{"merged_into":["200"]}}"#,
                r#"{"refsnp_id":"300","dbsnp1_merges":[{"merged_rsid":"301"}]}"#,
            ],
        );
        let withdrawn_path = write_bz2_asset(
            &data_dir,
            OfflineAssetId::DbsnpWithdrawnJson,
            &[r#"{"refsnp_id":"400"}"#, r#"{"refsnp_id":"100"}"#],
        );

        // Merged again in a second run: it replaces a database the connection already reads.
        for ids in [
            &[
                OfflineAssetId::DbsnpMergedJson,
                OfflineAssetId::DbsnpWithdrawnJson,
            ][..],
            &[OfflineAssetId::DbsnpMergedJson][..],
        ] {
            let done = import_assets_sync(&data_dir, &db_path, ids, None, None)
                .expect("dbSNP imports");
            assert!(done.errors.is_empty(), "{:?}", done.errors);
        }

        let conn = crate::db::connect(&db_path).expect("open imported registry");
        for id in ["dbsnp_merged_json", "dbsnp_withdrawn_json"] {
            let row = read_registry(&conn, id).expect("registry row");
            assert_eq!(row.row_count, 2, "{id} counts only its own rows");
            assert!(row.indexed_at.is_some());
        }
        assert!(!asset_semantic_refresh_required(&conn, OfflineAssetId::DbsnpWithdrawnJson));

        std::fs::remove_file(&withdrawn_path).expect("delete the downloaded file");
        let withdrawn = asset_def(OfflineAssetId::DbsnpWithdrawnJson).expect("withdrawn");
        let fact = gather_fact(&conn, &data_dir, None, withdrawn, false);
        assert!(fact.database_only);
        assert_eq!(fact.indexed_rows, 2);
        let inputs = read_status_inputs(&conn, &data_dir, None, &HashMap::new());
        let (tiers, _) = assemble_tiers(&inputs);
        let status = tiers
            .iter()
            .flat_map(|tier| tier.assets.iter())
            .find(|asset| asset.asset_id == "dbsnp_withdrawn_json")
            .expect("withdrawn status");
        assert!(status.local_present);
        assert_eq!(status.local_bytes, 0);

        // A newly downloaded file leaves the installed database on record and marks it
        // as waiting for its import.
        conn.execute(
            "UPDATE reference.offline_asset_registry SET indexed_at = indexed_at - 60
             WHERE asset_id = 'dbsnp_merged_json'",
            [],
        )
        .expect("age the earlier import");
        let merged = asset_def(OfflineAssetId::DbsnpMergedJson).expect("merged");
        record_download(
            &conn,
            merged,
            &merged_path,
            "https://example.invalid/merged.json.bz2",
            &RemoteHead::default(),
            1,
            None,
        )
        .expect("record a new download");
        let row = read_registry(&conn, "dbsnp_merged_json").expect("registry row");
        assert!(row.indexed_at.is_some());
        assert_eq!(row.row_count, 2);
        assert!(import_pending(OfflineAssetId::DbsnpMergedJson, Some(&row)));
        assert_eq!(gather_fact(&conn, &data_dir, None, merged, false).indexed_rows, 2);

        // Importing that file clears the mark.
        let done = import_assets_sync(
            &data_dir,
            &db_path,
            &[OfflineAssetId::DbsnpMergedJson],
            None,
            None,
        )
        .expect("import the new file");
        assert!(done.errors.is_empty(), "{:?}", done.errors);
        let row = read_registry(&conn, "dbsnp_merged_json").expect("registry row");
        assert!(!import_pending(OfflineAssetId::DbsnpMergedJson, Some(&row)));

        drop(conn);
        std::fs::remove_dir_all(&data_dir).expect("remove dbSNP fixture directory");
    }

    #[test]
    fn gwas_follows_its_own_download_rule() {
        let input = decision(AssetKind::GwasSync);
        assert_eq!(decide_action(&input), PlannedAction::UpToDate);
        let mut input = decision(AssetKind::GwasSync);
        input.force = true;
        assert_eq!(decide_action(&input), PlannedAction::Download);
        let mut input = decision(AssetKind::GwasSync);
        input.present = false;
        assert_eq!(decide_action(&input), PlannedAction::Download);
        let mut input = decision(AssetKind::GwasSync);
        input.skip_if_current = false;
        assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
    }

    #[test]
    fn an_import_failure_keeps_the_real_reason() {
        assert_eq!(
            import_failure_message("ClinVar", "ClinVar file is not a gzip archive."),
            "Could not build the ClinVar index: ClinVar file is not a gzip archive. The downloaded file is kept."
        );
    }

    #[test]
    fn a_waiting_run_names_the_work_it_is_queued_behind() {
        assert_eq!(queued_message("ClinVar"), "Queued behind ClinVar…");
        assert_eq!(queued_message(""), "Queued behind another reference task…");
        assert_eq!(
            run_label(&[OfflineAssetId::PharmgkbGenes]),
            asset_def(OfflineAssetId::PharmgkbGenes).expect("genes").label
        );
    }

    #[test]
    fn a_run_stopped_while_it_waits_does_no_work() {
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_time()
            .build()
            .expect("runtime");
        let data_dir = fixture_data_dir("stopped_while_queued");
        let db_path = data_dir.join("user_genome.db");
        let result = runtime.block_on(async {
            let held = resource_operation_mutex().lock().await;
            let run = sync_offline_assets_subset(
                &data_dir,
                &db_path,
                vec![OfflineAssetId::PharmgkbGenes],
                false,
                false,
                None,
                None,
            );
            tokio::pin!(run);
            // Poll once so the run notes the stop count and queues for the lock.
            assert!(
                tokio::time::timeout(Duration::from_millis(50), &mut run)
                    .await
                    .is_err()
            );
            count_download_stop();
            drop(held);
            run.await.expect("stopped run")
        });
        assert_eq!(result.cancelled, ["pharmgkb_genes"]);
        assert!(result.assets_synced.is_empty() && result.errors.is_empty());
        assert!(!db_path.exists(), "nothing was read or written");
    }

    #[test]
    fn derived_assets_rebuild_for_a_chosen_sample_and_skip_when_built() {
        let input = decision(AssetKind::Derived);
        assert_eq!(decide_action(&input), PlannedAction::UpToDate);
        let mut input = decision(AssetKind::Derived);
        input.sample_given = true;
        assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
        let mut input = decision(AssetKind::Derived);
        input.indexed_rows = 0;
        assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
    }

    #[test]
    fn space_needs_use_the_remote_size_minus_a_partial_file() {
        let clinvar = asset_def(OfflineAssetId::ClinvarVariantSummary).expect("clinvar");
        let need = asset_need(clinvar, PlannedAction::Download, Some(500_000_000), 120_000_000);
        assert_eq!(need.download_bytes, 380_000_000);
        assert_eq!(need.installed_bytes, clinvar.installed_estimate_bytes);
        // Unknown or zero remote size falls back to the manifest's typical size.
        let need = asset_need(clinvar, PlannedAction::Download, None, 0);
        assert_eq!(need.download_bytes, clinvar.download_estimate_bytes);
        let need = asset_need(clinvar, PlannedAction::Download, Some(0), 0);
        assert_eq!(need.download_bytes, clinvar.download_estimate_bytes);
        // A partial larger than the file never underflows.
        let need = asset_need(clinvar, PlannedAction::Download, Some(10), 99);
        assert_eq!(need.download_bytes, 0);
        // Import-only needs only install space; up to date needs nothing.
        let need = asset_need(clinvar, PlannedAction::ImportOnly, Some(500), 0);
        assert_eq!(need.download_bytes, 0);
        assert_eq!(need.installed_bytes, clinvar.installed_estimate_bytes);
        assert_eq!(
            asset_need(clinvar, PlannedAction::UpToDate, None, 0),
            AssetNeed::default()
        );
    }

    #[test]
    fn a_full_missing_install_does_not_fit_a_small_disk_and_fails_before_downloading() {
        let needs: Vec<AssetNeed> = all_assets()
            .iter()
            .filter(|def| def.url.is_some())
            .map(|def| asset_need(def, PlannedAction::Download, None, 0))
            .collect();
        let gib = 1024u64 * 1024 * 1024;
        let small = FreeSpace {
            data_dir: Some(10 * gib),
            download_dir: Some(10 * gib),
            same_volume: true,
        };
        let shortfall = check_space(&needs, &small).expect_err("nine catalogs need far more");
        assert!(shortfall.needed > 12 * gib, "{}", shortfall.needed);
        assert_eq!(shortfall.free, 10 * gib);
        assert!(shortfall.message().contains("not enough free space"));
        let roomy = FreeSpace {
            data_dir: Some(60 * gib),
            download_dir: Some(60 * gib),
            same_volume: true,
        };
        assert_eq!(check_space(&needs, &roomy), Ok(()));
    }

    #[test]
    fn retry_waits_round_up_to_whole_seconds() {
        use std::time::Duration;
        assert_eq!(retry_in_secs(Duration::from_secs(0)), 0);
        assert_eq!(retry_in_secs(Duration::from_millis(1)), 1);
        assert_eq!(retry_in_secs(Duration::from_millis(2500)), 3);
        assert_eq!(retry_in_secs(Duration::from_secs(8)), 8);
        assert_eq!(retry_in_secs(Duration::from_secs(u64::MAX / 2)), u32::MAX);
    }

    #[test]
    fn results_stay_one_per_tier_and_a_subset_merges_into_one() {
        let mut sink = ResultSink::new([0u8, 1, 2]);
        sink.message(1, "Downloaded A");
        sink.synced(1, "a");
        sink.error(2, "B failed");
        sink.message(0, "C already up to date");
        let parts = sink.into_vec();
        assert_eq!(parts.iter().map(|p| p.tier).collect::<Vec<_>>(), vec![0, 1, 2]);
        assert_eq!(parts[1].assets_synced, vec!["a"]);
        assert!(parts[0].errors.is_empty());

        let merged = merge_results(1, parts);
        assert_eq!(merged.tier, 1);
        assert_eq!(merged.assets_synced, vec!["a"]);
        assert_eq!(merged.messages, vec!["C already up to date", "Downloaded A"]);
        assert_eq!(merged.errors, vec!["B failed"]);

        // A tier that only appears when something is reported there.
        let mut sparse = ResultSink::new(std::iter::empty());
        sparse.message(2, "only tier 2");
        assert_eq!(sparse.into_vec().len(), 1);
    }

    #[test]
    fn a_ready_snapshot_marks_the_import_recorded_and_keeps_an_existing_time() {
        let fresh = ready_registry(None).expect("row");
        assert!(fresh.indexed_at.is_some());
        let kept = ready_registry(Some(RegistryRow {
            indexed_at: Some(42),
            ..RegistryRow::default()
        }))
        .expect("row");
        assert_eq!(kept.indexed_at, Some(42));
    }

    #[test]
    fn snapshots_are_built_from_the_registry_and_one_file_stat_without_a_database() {
        let dir = fixture_data_dir("snapshot_no_scan");
        std::fs::create_dir_all(&dir).expect("create fixture dir");
        let def = asset_def(OfflineAssetId::ClingenGeneValidity).expect("clingen");
        let path = local_path(&dir, None, def);
        std::fs::create_dir_all(path.parent().expect("parent")).expect("create parent");
        std::fs::write(&path, b"abcd").expect("write fixture file");
        let view = JobView {
            def,
            path,
            data_dir: dir.clone(),
            custom_dir: None,
            reg: Some(RegistryRow {
                remote_content_length: Some(9),
                indexed_at: Some(7),
                version_label: Some("2026-12-01".into()),
                ..RegistryRow::default()
            }),
            row_count: 1234,
        };
        // The inputs are a registry row, a file and the run's own row count:
        // no database handle exists in this test, so no table can be scanned.
        let (present, bytes) = stat_file_facts(&view.path);
        let snapshot = build_snapshot(&SnapshotInput {
            def: view.def,
            stage: AssetStage::Downloaded,
            registry: view.reg.as_ref(),
            row_count: view.row_count,
            local_present: present,
            local_bytes: bytes,
            detail: StageDetail::default(),
        });
        assert_eq!(snapshot.stage, "downloaded");
        assert_eq!((snapshot.local_present, snapshot.local_bytes), (true, 4));
        assert_eq!(snapshot.remote_bytes, Some(9));
        assert_eq!(snapshot.row_count, 1234);
        assert!(snapshot.indexed, "the installed database stays indexed while a newer file waits");
        assert_eq!(snapshot.version_label.as_deref(), Some("2026-12-01"));
        std::fs::remove_dir_all(&dir).expect("remove fixture dir");
    }

    #[test]
    fn the_run_reads_row_counts_from_the_registry_not_from_a_table_scan() {
        let conn = rusqlite::Connection::open_in_memory().expect("memory db");
        conn.execute_batch(
            "ATTACH DATABASE ':memory:' AS reference;
             CREATE TABLE reference.offline_asset_registry (asset_id TEXT PRIMARY KEY, row_count INTEGER);
             INSERT INTO reference.offline_asset_registry VALUES ('clinvar_variant_summary', 3100000);",
        )
        .expect("seed registry");
        assert_eq!(
            registry_row_count(&conn, OfflineAssetId::ClinvarVariantSummary),
            3_100_000
        );
        // There is no clinvar table at all, so a scan could not have answered.
    }

    #[test]
    fn every_plan_runs_downloads_in_manifest_order_across_tiers() {
        let mut ids: Vec<OfflineAssetId> = all_assets().iter().map(|def| def.id).collect();
        ids.reverse();
        ids.sort_by_key(|id| scheduler::manifest_order(*id));
        let tiers: Vec<u8> = ids.iter().filter_map(|id| asset_def(*id)).map(|d| d.tier).collect();
        let mut sorted = tiers.clone();
        sorted.sort_unstable();
        assert_eq!(tiers, sorted, "manifest order already groups tiers 0, 1, 2");
    }
}
