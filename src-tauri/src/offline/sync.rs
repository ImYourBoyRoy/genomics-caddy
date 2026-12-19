// ./src-tauri/src/offline/sync.rs
use super::compress::{
    DEFAULT_COMPRESSION_THRESHOLD_BYTES, compress_if_large, resolve_local_asset_path,
};
use super::download::{
    RemoteHead, RemoteProbeMethod, download_to_path, head_remote, probe_remote, remote_changed,
    sha256_file, verify_local_hash_sidecar,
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
    ProbeWrite, RegistryRow, indexed_row_count, read_registry, record_remote_probe,
    record_remote_probes, row_count_for_asset, table_has_rows, table_max_rowid, upsert_registry,
};
use super::schema::migrate_offline_schema;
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
use std::sync::{Arc, LazyLock, OnceLock, PoisonError};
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
    IMPORT_CANCEL.store(true, Ordering::SeqCst);
}

pub fn is_offline_import_cancelled() -> bool {
    IMPORT_CANCEL.load(Ordering::SeqCst)
}

/// Serializes SQLite import work so downloads can run in parallel safely.
fn import_mutex() -> &'static AsyncMutex<()> {
    static LOCK: OnceLock<AsyncMutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| AsyncMutex::new(()))
}

/// Serializes source downloads/imports with explicit deletion operations.
pub(super) fn resource_operation_mutex() -> &'static AsyncMutex<()> {
    static LOCK: OnceLock<AsyncMutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| AsyncMutex::new(()))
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
        &format!("{phase} {}ms {detail}", elapsed_ms(started)).trim_end().to_string(),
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
            let (local_present, row_count) = (input.local_present, input.row_count);
            let semantic_refresh_required = input.semantic_refresh_required;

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
            } else if semantic_refresh_required {
                "Refresh required: ClinPGx annotations need re-import".to_string()
            } else if !local_present {
                "Not downloaded".to_string()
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

/// Runs one future per key and lets every concurrent caller with the same key share that
/// run's result instead of starting a second one.
pub(super) struct SingleFlight<T: Clone + Send + Sync + 'static> {
    slots: std::sync::Mutex<HashMap<PathBuf, (u64, Shared<BoxFuture<'static, T>>)>>,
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
    let _resource_guard = resource_operation_mutex().lock().await;
    reset_offline_import_cancel();
    let custom_dir = get_custom_download_dir_from_db(db_path);
    let effective_dir = custom_dir.as_deref().unwrap_or(data_dir);
    paths::ensure_data_layout(effective_dir).map_err(|e| e.to_string())?;

    let tier = if let Some(first_id) = asset_ids.first() {
        asset_def(*first_id).map(|d| d.tier).unwrap_or(0)
    } else {
        0
    };

    let mut result = OfflineSyncResult {
        tier,
        assets_synced: Vec::new(),
        messages: Vec::new(),
        errors: Vec::new(),
    };

    let mut bytes_used = 0u64;
    let budget = tier_budget_bytes(tier);
    let mut pending_imports: Vec<OfflineAssetId> = Vec::new();

    emit_sync_phase_with(
        app,
        "__bulk__",
        "bulk",
        1,
        &format!("Sync · preparing tier {tier} ({} asset(s))…", asset_ids.len()),
        serde_json::json!({ "tier": tier, "asset_count": asset_ids.len() }),
    );

    for id in asset_ids {
        let Some(def) = asset_def(id) else { continue };
        emit_sync_phase(
            app,
            def.id.as_str(),
            "check",
            1,
            &format!("Checking {}…", def.label),
        );
        match def.kind {
            AssetKind::RemoteFile => {
                let Some(url) = def.url else { continue };
                let path = managed_asset_path(data_dir, custom_dir.as_deref(), def);
                if !force && let Some(existing) = resolve_local_asset_path(&path) {
                    // Quick sync-time update probe (not used during sidebar status).
                    let reg = with_conn(db_path, |conn| Ok(read_registry(conn, def.id.as_str()))).ok().flatten();
                    let semantic_refresh_required = with_conn(db_path, |conn| {
                        Ok(asset_semantic_refresh_required(conn, def.id))
                    })
                    .unwrap_or(false);
                    let remote_is_newer = match head_remote(url).await {
                        Ok(head) => {
                            let newer = remote_changed(
                                &head,
                                reg.as_ref().and_then(|r| r.remote_etag.as_deref()),
                                reg.as_ref().and_then(|r| r.remote_last_modified.as_deref()),
                                reg.as_ref().and_then(|r| r.remote_content_length),
                                reg.as_ref().and_then(|r| r.version_label.as_deref()),
                            );
                            let _ = with_conn(db_path, |conn| {
                                record_remote_probe(conn, def.id.as_str(), newer, &head)
                            });
                            newer
                        }
                        Err(_) => false,
                    };
                    if !remote_is_newer {
                        if let Ok(meta) = std::fs::metadata(existing) {
                            bytes_used += meta.len();
                        }
                        let indexed_rows = with_conn(db_path, |conn| {
                            Ok(row_count_for_asset(conn, def.id))
                        })
                        .unwrap_or(0);
                        // File-only assets (chain / manifest) are done once present + not newer.
                        let file_only = matches!(
                            def.id,
                            OfflineAssetId::LiftoverChain | OfflineAssetId::GnomadIndexManifest
                        );
                        if skip_if_current
                            && !semantic_refresh_required
                            && (file_only || indexed_rows > 0)
                        {
                            emit_sync_phase(
                                app,
                                def.id.as_str(),
                                "skip",
                                2,
                                &format!("{} up to date — skipping", def.label),
                            );
                            result
                                .messages
                                .push(format!("{} already up to date", def.label));
                            continue;
                        }
                        emit_sync_phase_with(
                            app,
                            def.id.as_str(),
                            "import",
                            2,
                            &format!(
                                "Step 2/2 · Indexing local {}…",
                                def.label
                            ),
                            serde_json::json!({ "state": "queued" }),
                        );
                        pending_imports.push(def.id);
                        continue;
                    }
                }
                if bytes_used >= budget {
                    result.errors.push(format!(
                        "{} skipped: tier {} byte budget exhausted",
                        def.label, tier
                    ));
                    continue;
                }

                // Clone values for the progress closure.
                let asset_id_str = def.id.as_str().to_string();
                let app_clone = app.cloned();
                let label = def.label.to_string();
                emit_sync_phase(
                    app,
                    def.id.as_str(),
                    "download",
                    1,
                    &format!("Step 1/2 · Downloading {label}…"),
                );

                let progress_cb = move |bytes_done: u64, total: u64, resumed: u64| {
                    if let Some(ref handle) = app_clone {
                        let _ = handle.emit(
                            "offline:download_progress",
                            serde_json::json!({
                                "asset_id": asset_id_str,
                                "label": label,
                                "bytes_downloaded": bytes_done,
                                "total_bytes": total,
                                "resumed_bytes": resumed,
                            }),
                        );
                    }
                };

                match download_to_path(url, &path, def.max_bytes, progress_cb).await {
                    Ok((n, head)) => {
                        bytes_used += n;
                        let hash = sha256_file(&path).ok();
                        let row_count = 0u64;
                        if let Err(e) = with_conn(db_path, |conn| {
                            upsert_registry(
                                conn,
                                def.id,
                                def.tier,
                                &path,
                                url,
                                Some(&head),
                                n,
                                hash.as_deref(),
                                row_count,
                                head
                                    .content_filename
                                    .as_deref()
                                    .or(head.last_modified.as_deref()),
                                false,
                            )
                        }) {
                            result.errors.push(format!(
                                "{} downloaded but its local status could not be recorded: {e}",
                                def.label
                            ));
                            continue;
                        }
                        pending_imports.push(def.id);
                        result
                            .messages
                            .push(format!("Downloaded {} ({} bytes)", def.label, n));
                    }
                    Err(e) => result
                        .errors
                        .push(format!("{} download failed: {}", def.label, e)),
                }
            }
            AssetKind::GwasSync => {
                if def.id == OfflineAssetId::GwasCatalog {
                    let path = managed_asset_path(data_dir, custom_dir.as_deref(), def);
                    let present = asset_local_present(data_dir, custom_dir.as_deref(), def, &path);
                    // GWAS has a dedicated sync kind because its importer handles
                    // several source-file shapes. It still needs the same update
                    // decision as ordinary remote assets: an installed catalog
                    // marked with a proven newer remote identity must download
                    // before the local catalog is re-indexed.
                    let registry_update_available = with_conn(db_path, |conn| {
                        Ok(read_registry(conn, def.id.as_str()))
                    })
                    .ok()
                    .flatten()
                    .is_some_and(|registry| registry.update_available);
                    if gwas_download_required(force, present, registry_update_available)
                        && let Some(url) = def.url
                    {
                        if bytes_used >= budget && !present {
                            result.errors.push(format!(
                                "GWAS catalog skipped: tier {} byte budget exhausted",
                                tier
                            ));
                        } else {
                            let asset_id_str = def.id.as_str().to_string();
                            let app_clone = app.cloned();
                            let label = def.label.to_string();
                            emit_sync_phase(
                                app,
                                def.id.as_str(),
                                "download",
                                1,
                                "Step 1/2 · Downloading GWAS catalog…",
                            );
                            let progress_cb = move |bytes_done: u64, total: u64, resumed: u64| {
                                if let Some(ref handle) = app_clone {
                                    let _ = handle.emit(
                                        "offline:download_progress",
                                        serde_json::json!({
                                            "asset_id": asset_id_str,
                                            "label": label,
                                            "bytes_downloaded": bytes_done,
                                            "total_bytes": total,
                                            "resumed_bytes": resumed,
                                        }),
                                    );
                                }
                            };
                            match download_to_path(url, &path, def.max_bytes, progress_cb).await {
                                Ok((n, head)) => {
                                    bytes_used += n;
                                    let hash = sha256_file(&path).ok();
                                    if let Err(e) = with_conn(db_path, |conn| {
                                        upsert_registry(
                                            conn,
                                            def.id,
                                            def.tier,
                                            &path,
                                            url,
                                            Some(&head),
                                            n,
                                            hash.as_deref(),
                                            0,
                                            head
                                                .content_filename
                                                .as_deref()
                                                .or(head.last_modified.as_deref()),
                                            false,
                                        )
                                    }) {
                                        result.errors.push(format!(
                                            "GWAS downloaded but its local status could not be recorded: {e}"
                                        ));
                                        continue;
                                    }
                                    result
                                        .messages
                                        .push(format!("Downloaded GWAS catalog ({} bytes)", n));
                                    pending_imports.push(def.id);
                                }
                                // The publisher being down must not block re-indexing the copy already on disk:
                                // the catalog is public and the local file is still a valid source.
                                Err(e) if present => {
                                    result.messages.push(format!(
                                        "GWAS publisher could not be reached ({e}); re-indexing the catalog already on this computer"
                                    ));
                                    pending_imports.push(def.id);
                                }
                                Err(e) => result.errors.push(format!("GWAS download: {e}")),
                            }
                        }
                    } else if present {
                        let indexed_rows = with_conn(db_path, |conn| {
                            Ok(row_count_for_asset(conn, OfflineAssetId::GwasCatalog))
                        })
                        .unwrap_or(0);
                        if skip_if_current && indexed_rows > 0 {
                            emit_sync_phase(
                                app,
                                "gwas_catalog",
                                "skip",
                                2,
                                "GWAS catalog up to date — skipping",
                            );
                            result
                                .messages
                                .push("GWAS catalog already up to date".to_string());
                        } else if let Some(handle) = app {
                            // Import-only — tell UI immediately (no download bar).
                            emit_sync_phase(
                                Some(handle),
                                "gwas_catalog",
                                "import",
                                2,
                                "Step 2/2 · Re-indexing local GWAS catalog (CPU-bound)…",
                            );
                            let _ = handle.emit(
                                "offline:import_progress",
                                serde_json::json!({
                                    "asset_id": "gwas_catalog",
                                    "rows_processed": 0,
                                    "percent": 0,
                                    "rows_per_second": 0,
                                    "eta_seconds": null,
                                    "message": "Step 2/2 · Re-indexing local GWAS catalog (CPU-bound)…"
                                }),
                            );
                            pending_imports.push(def.id);
                        } else {
                            pending_imports.push(def.id);
                        }
                    }
                }
            }
            AssetKind::Derived => {
                if def.id == OfflineAssetId::Tier2VariantLocus
                    && crate::load_required_liftover_engine(data_dir, db_path).is_err()
                {
                    let message =
                        "Skipped the DNA-based variant index. Install the liftover chain before analyzing profile data.";
                    emit_sync_phase(app, def.id.as_str(), "skip", 2, message);
                    result.messages.push(message.to_string());
                    continue;
                }
                let indexed_rows = with_conn(db_path, |conn| {
                    if def.id == OfflineAssetId::Tier2VariantLocus {
                        Ok(crate::offline::tier2::count_variant_locus_rows(data_dir, conn))
                    } else {
                        Ok(row_count_for_asset(conn, def.id))
                    }
                })
                .unwrap_or(0);
                if skip_if_current && indexed_rows > 0 && sample_id.is_none() {
                    emit_sync_phase(
                        app,
                        def.id.as_str(),
                        "skip",
                        2,
                        &format!("{} already built — skipping", def.label),
                    );
                    result
                        .messages
                        .push(format!("{} already built", def.label));
                } else {
                    emit_sync_phase_with(
                        app,
                        def.id.as_str(),
                        "import",
                        2,
                        &format!("Building {}…", def.label),
                        serde_json::json!({ "state": "queued" }),
                    );
                    pending_imports.push(def.id);
                }
            }
        }
    }

    let data_dir_owned = data_dir.to_path_buf();
    let db_path_owned = db_path.to_path_buf();
    let app_clone = app.cloned();
    // Serialize imports so parallel downloads don't contend on SQLite writes.
    let _import_guard = import_mutex().lock().await;
    let import_queue_len = pending_imports.len();
    for (idx, id) in pending_imports.iter().enumerate() {
        let waiting = if idx == 0 {
            format!(
                "Step 2/2 · Indexing {} into SQLite…",
                asset_def(*id).map(|d| d.label).unwrap_or(id.as_str())
            )
        } else {
            format!(
                "Step 2/2 · Queued for import ({idx} of {import_queue_len} ahead) — downloads finished; waiting for SQLite slot…"
            )
        };
        emit_sync_phase_with(
            app,
            id.as_str(),
            "import",
            2,
            &waiting,
            serde_json::json!({ "state": "queued" }),
        );
    }
    let import_out = tauri::async_runtime::spawn_blocking(move || {
        import_assets_sync(
            &data_dir_owned,
            &db_path_owned,
            &pending_imports,
            sample_id,
            app_clone,
        )
    })
    .await
    .map_err(|e| format!("Import worker failed: {e}"))??;

    for msg in import_out.messages {
        result.messages.push(msg);
    }
    for err in import_out.errors {
        result.errors.push(err);
    }
    result.assets_synced = import_out.synced;
    Ok(result)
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

struct ImportBatchResult {
    synced: Vec<String>,
    messages: Vec<String>,
    errors: Vec<String>,
}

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
        for (idx, id) in ids.iter().enumerate() {
            if is_offline_import_cancelled() {
                out.errors
                    .push("Import cancelled by user.".to_string());
                break;
            }
            if let Some(ref handle) = app {
                let label = asset_def(*id).map(|d| d.label).unwrap_or(id.as_str());
                let remaining = ids.len().saturating_sub(idx + 1);
                let msg = if remaining == 0 {
                    format!("Step 2/2 · Indexing {label}…")
                } else {
                    format!("Step 2/2 · Indexing {label} ({remaining} more queued)…")
                };
                let _ = handle.emit(
                    "offline:sync_phase",
                    sync_phase_payload(
                        id.as_str(),
                        "import",
                        2,
                        &msg,
                        serde_json::json!({ "state": "running", "index": idx, "count": ids.len() }),
                    ),
                );
            }
            match import_asset_sync(conn, data_dir, db_path, *id, sample_id, app.as_ref()) {
                Ok(msg) => {
                    out.synced.push(id.as_str().to_string());
                    out.messages.push(msg);
                }
                Err(e) => {
                    if e.contains("cancelled") {
                        out.errors.push(e);
                        break;
                    }
                    out.errors.push(e);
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

/// Sync all tiers, downloading only missing or outdated assets. Does not force re-download.
pub async fn sync_all_missing(
    data_dir: &Path,
    db_path: &Path,
    sample_id: Option<i64>,
    app: Option<&AppHandle>,
) -> Result<Vec<OfflineSyncResult>, String> {
    let mut results = Vec::new();
    emit_sync_phase(
        app,
        "__bulk__",
        "bulk",
        1,
        "Sync All Missing · scanning tiers 0–2…",
    );
    for tier in 0u8..=2 {
        emit_sync_phase(
            app,
            "__bulk__",
            "bulk",
            1,
            &format!("Sync All Missing · tier {tier}…"),
        );
        results.push(sync_offline_tier(data_dir, db_path, tier, false, sample_id, app).await?);
    }
    emit_sync_phase(app, "__bulk__", "bulk", 2, "Sync All Missing · complete");
    Ok(results)
}

fn gwas_download_required(force: bool, local_present: bool, update_available: bool) -> bool {
    force || !local_present || update_available
}

fn import_asset_sync(
    conn: &Connection,
    data_dir: &Path,
    db_path: &Path,
    id: OfflineAssetId,
    sample_id: Option<i64>,
    app: Option<&tauri::AppHandle>,
) -> Result<String, String> {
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

    if id != OfflineAssetId::Tier2VariantLocus && id != OfflineAssetId::GnomadIndexManifest {
        let final_path = if let Some(local_path) = resolve_local_asset_path(&path) {
            compress_if_large(&local_path, DEFAULT_COMPRESSION_THRESHOLD_BYTES)?
        } else {
            path.clone()
        };
        let n = std::fs::metadata(&final_path).map(|m| m.len()).unwrap_or(0);
        let hash = sha256_file(&final_path).ok();
        upsert_registry(
            conn,
            id,
            def.tier,
            &final_path,
            def.url.unwrap_or("derived"),
            None,
            n,
            hash.as_deref(),
            row_count_for_asset(conn, id),
            None,
            false,
        )?;
    }

    Ok(format!("{}: {row_count} rows loaded", def.label))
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
    fn gwas_downloads_when_a_newer_remote_identity_is_proven() {
        assert!(gwas_download_required(false, true, true));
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
    fn gwas_skips_an_installed_current_catalog() {
        assert!(!gwas_download_required(false, true, false));
    }

    #[test]
    fn gwas_downloads_when_missing_or_forced() {
        assert!(gwas_download_required(false, false, false));
        assert!(gwas_download_required(true, true, false));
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
}
