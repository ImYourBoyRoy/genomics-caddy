// ./src-tauri/src/offline/sync.rs
use super::compress::{
    DEFAULT_COMPRESSION_THRESHOLD_BYTES, compress_if_large, resolve_local_asset_path,
};
use super::asset_state::{
    AssetStage, SnapshotInput, StageDetail, build_snapshot, emit_asset_state, known_error_kind,
    local_file_facts,
};
use super::download::{
    DownloadOptions, TransferEvent, download_cancelled, download_to_path_with, head_remote,
    probe_remote, remote_changed, reset_download_cancel, sha256_file, verify_local_hash_sidecar,
    RemoteProbeMethod,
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
    RegistryRow, clear_update_flags, read_registry, record_remote_probe, row_count_for_asset,
    store_remote_content_length, upsert_registry,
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
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex as StdMutex, OnceLock};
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
pub(super) fn import_mutex() -> &'static AsyncMutex<()> {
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
    let conn = crate::db::connect(db_path).ok()?;
    // Ensure offline schema exists in case table hasn't migrated yet
    let _ = migrate_offline_schema(&conn);
    let mut stmt = conn
        .prepare("SELECT value FROM app_metadata WHERE key = 'custom_download_dir'")
        .ok()?;
    let val: Option<String> = stmt
        .query_row([], |row| row.get(0))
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

/// Returns true when a catalog has rows but its meaning-bearing columns are
/// empty. This catches a silent schema drift that a row-count-only freshness
/// check cannot see (for example, ClinPGx rows imported without chemicals or
/// phenotypes).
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
    conn.query_row(
        &format!(
            "SELECT COUNT(*), COALESCE(SUM(CASE WHEN trim(COALESCE(drug, '')) <> ''
             OR trim(COALESCE(phenotype, '')) <> '' THEN 1 ELSE 0 END), 0)
             FROM {table}"
        ),
        [],
        |row| {
            let rows: i64 = row.get(0)?;
            let semantic_rows: i64 = row.get(1)?;
            Ok(rows > 0 && semantic_rows == 0)
        },
    )
    .unwrap_or(false)
}

/// True when the GWAS catalog has rows but none of them carries the reported risk allele. Databases imported by
/// older versions kept only the trait and p-value, so cards could not say which version of a variant a study
/// measured or which way it pushes. One matching row is enough, so a current database answers on the first row;
/// an old one is scanned once per status check until it is re-imported from the file already on disk.
fn gwas_lacks_allele_details(conn: &Connection) -> bool {
    let table = if super::schema::schema_attached(conn, "gwas") {
        "gwas.gwas_reference"
    } else {
        "reference.gwas_reference"
    };
    let has_rows: bool = conn
        .query_row(&format!("SELECT EXISTS(SELECT 1 FROM {table})"), [], |row| row.get(0))
        .unwrap_or(false);
    if !has_rows {
        return false;
    }
    let has_allele: bool = conn
        .query_row(
            &format!(
                "SELECT EXISTS(SELECT 1 FROM {table} WHERE associations_json LIKE '%reported_risk_allele%')"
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
fn clinvar_lacks_variants_without_rsids(conn: &Connection) -> bool {
    if !super::schema::schema_attached(conn, "clinvar") {
        return false;
    }
    let has_rows: bool = conn
        .query_row("SELECT EXISTS(SELECT 1 FROM clinvar.clinvar_reference)", [], |row| row.get(0))
        .unwrap_or(false);
    if !has_rows {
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

fn collect_runtime_artifacts(
    data_dir: &Path,
    custom_dir: Option<&Path>,
    conn: &Connection,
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

    let rebuildable_cache_rows = if crate::offline::schema::schema_attached(conn, "api_cache_db") {
        crate::offline::schema::table_count(conn, "api_cache_db.api_cache")
            + crate::offline::schema::table_count(conn, "api_cache_db.api_cache_entries")
    } else {
        0
    };

    OfflineRuntimeArtifactStatus {
        partial_download_files,
        partial_download_bytes,
        sqlite_sidecar_files,
        rebuildable_cache_rows,
    }
}

/// Best-effort parallel HEAD probes for assets missing a stored remote size.
/// Failures are ignored — UI falls back to the static estimate.
async fn refresh_missing_remote_sizes(db_path: &Path) {
    let mut missing: Vec<(OfflineAssetId, u8, String)> = Vec::new();
    let _ = with_conn(db_path, |conn| {
        for def in all_assets() {
            if def.url.is_none() || def.kind == AssetKind::Derived {
                continue;
            }
            let reg = read_registry(conn, def.id.as_str());
            let has_len = reg
                .as_ref()
                .and_then(|r| r.remote_content_length)
                .is_some_and(|n| n > 0);
            if !has_len
                && let Some(url) = def.url
            {
                missing.push((def.id, def.tier, url.to_string()));
            }
        }
        Ok(())
    });
    if missing.is_empty() {
        return;
    }

    let mut handles = JoinSet::new();
    for (id, tier, url) in missing {
        handles.spawn(async move {
            let head = head_remote(&url).await.ok()?;
            let len = head.content_length.filter(|n| *n > 0)?;
            Some((id, tier, url, len))
        });
    }

    let db_path = db_path.to_path_buf();
    while let Some(result) = handles.join_next().await {
        if let Ok(Some((id, tier, url, len))) = result {
            let _ = with_conn(&db_path, |conn| {
                store_remote_content_length(conn, id, tier, &url, len)
            });
        }
    }
}

struct RemoteProbeSummary {
    assets_checked: u32,
    assets_failed: u32,
    head_fallbacks: u32,
    /// Plain-language reason per asset id whose remote check did not complete.
    failures: std::collections::HashMap<String, String>,
}

impl RemoteProbeSummary {
    fn empty() -> Self {
        Self {
            assets_checked: 0,
            assets_failed: 0,
            head_fallbacks: 0,
            failures: std::collections::HashMap::new(),
        }
    }
}

/// How long the whole remote check may take. Sources such as NCBI and EBI are
/// sometimes slow to answer a HEAD request (EBI's TLS handshake alone can take 20 s), so this is generous; checks run in
/// parallel and stop early once every source has answered.
const REMOTE_PROBE_DEADLINE_SECS: u64 = 50;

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

/// Compare installed or indexed reference data to remote identity metadata.
async fn probe_remote_updates(data_dir: &Path, db_path: &Path) -> RemoteProbeSummary {
    struct UpdateProbe {
        id: OfflineAssetId,
        url: String,
        etag: Option<String>,
        last_modified: Option<String>,
        content_length: Option<i64>,
        version_label: Option<String>,
    }

    let custom_dir = get_custom_download_dir_from_db(db_path);
    let mut probes: Vec<UpdateProbe> = Vec::new();
    let _ = with_conn(db_path, |conn| {
        for def in all_assets() {
            let Some(url) = def.url else { continue };
            let path = managed_asset_path(data_dir, custom_dir.as_deref(), def);
            let local_present = asset_local_present(data_dir, custom_dir.as_deref(), def, &path);
            let reg = read_registry(conn, def.id.as_str());
            if !should_probe_installed_revision(local_present, reg.as_ref()) {
                continue;
            }
            probes.push(UpdateProbe {
                id: def.id,
                url: url.to_string(),
                etag: reg.as_ref().and_then(|r| r.remote_etag.clone()),
                last_modified: reg.as_ref().and_then(|r| r.remote_last_modified.clone()),
                content_length: reg.as_ref().and_then(|r| r.remote_content_length),
                version_label: reg.as_ref().and_then(|r| r.version_label.clone()),
            });
        }
        Ok(())
    });
    if probes.is_empty() {
        return RemoteProbeSummary::empty();
    }

    let mut handles = JoinSet::new();
    let mut pending: std::collections::HashSet<&'static str> = std::collections::HashSet::new();
    for probe in probes {
        pending.insert(probe.id.as_str());
        handles.spawn(async move {
            let id = probe.id;
            let remote = match probe_remote(&probe.url).await {
                Ok(remote) => remote,
                Err(error) => return Err((id, describe_probe_failure(&error))),
            };
            let newer = remote_changed(
                &remote.head,
                probe.etag.as_deref(),
                probe.last_modified.as_deref(),
                probe.content_length,
                probe.version_label.as_deref(),
            );
            Ok((
                id,
                newer,
                remote.head.content_length,
                remote.method,
                probe.url,
                remote.head,
            ))
        });
    }

    let db_path = db_path.to_path_buf();
    let assets_checked = handles.len() as u32;
    let mut assets_succeeded = 0u32;
    let mut head_fallbacks = 0u32;
    let mut failures: std::collections::HashMap<String, String> = std::collections::HashMap::new();
    // The deadline lives here, not around this function, so a slow source only
    // loses its own answer; sources that already replied keep their result.
    let deadline =
        tokio::time::Instant::now() + std::time::Duration::from_secs(REMOTE_PROBE_DEADLINE_SECS);
    loop {
        let next = tokio::time::timeout_at(deadline, handles.join_next()).await;
        let result = match next {
            Ok(Some(result)) => result,
            Ok(None) => break,
            Err(_) => {
                handles.abort_all();
                for id in pending.drain() {
                    failures.insert(
                        id.to_string(),
                        "The publisher took too long to answer".to_string(),
                    );
                }
                break;
            }
        };
        match result {
            Ok(Err((id, reason))) => {
                pending.remove(id.as_str());
                failures.insert(id.as_str().to_string(), reason);
            }
            Err(_) => {}
            Ok(Ok((id, newer, content_length, method, url, head))) => {
                pending.remove(id.as_str());
                if method == RemoteProbeMethod::RangeGetFallback {
                    head_fallbacks += 1;
                }
                let persisted = with_conn(&db_path, |conn| {
                    if let Some(len) = content_length.filter(|n| *n > 0)
                        && let Some(def) = asset_def(id)
                    {
                        store_remote_content_length(conn, id, def.tier, &url, len)?;
                    }
                    // Persist the remote revision separately from the installed
                    // revision so the UI can explain what is new without replacing
                    // the identity of the currently indexed copy.
                    record_remote_probe(conn, id.as_str(), newer, &head)
                });
                if persisted.is_ok() {
                    assets_succeeded += 1;
                } else {
                    failures.insert(
                        id.as_str().to_string(),
                        "The answer could not be saved on this computer".to_string(),
                    );
                }
            }
        }
    }
    RemoteProbeSummary {
        assets_checked,
        assets_failed: assets_checked.saturating_sub(assets_succeeded),
        head_fallbacks,
        failures,
    }
}

pub async fn check_offline_updates(
    data_dir: &Path,
    db_path: &Path,
) -> Result<OfflineUpdateCheck, String> {
    let data_dir = data_dir.to_path_buf();
    let db_path = db_path.to_path_buf();

    with_conn(&db_path, |conn| {
        clear_update_flags(conn)?;
        Ok(())
    })?;

    // Probe before returning so the frontend receives one authoritative status
    // snapshot instead of stale flags from a previous check. Missing-size
    // enrichment is best effort and must not turn an otherwise authoritative
    // update probe into a timeout.
    let remote_probe_result = tokio::time::timeout(
        std::time::Duration::from_secs(REMOTE_PROBE_DEADLINE_SECS + 5),
        probe_remote_updates(&data_dir, &db_path),
    )
    .await;
    let (remote_probe, remote_check_timed_out) = match remote_probe_result {
        Ok(summary) => (summary, false),
        Err(_) => (RemoteProbeSummary::empty(), true),
    };

    // Size lookup is display metadata only. Bound it separately so a slow
    // missing resource cannot make the authoritative update state ambiguous.
    let _ = tokio::time::timeout(
        std::time::Duration::from_secs(4),
        refresh_missing_remote_sizes(&db_path),
    )
    .await;

    let custom_dir = get_custom_download_dir_from_db(&db_path);

    // --- Batch all per-asset DB reads into a single spawn_blocking call ---
    // Previously N serial spawn_blocking awaits (one per asset); now one call
    // that reads all registry rows and row counts in a single SQLite transaction.
    struct AssetDbRow {
        #[allow(dead_code)]
        asset_id: String,
        asset_enum: OfflineAssetId,
        #[allow(dead_code)]
        tier: u8,
        row_count: u64,
        semantic_refresh_required: bool,
        reg: Option<crate::offline::registry::RegistryRow>,
    }

    let db = db_path.clone();
    let data_dir_for_count = data_dir.clone();
    let all_defs_snapshot: Vec<(String, OfflineAssetId, u8)> = all_assets()
        .iter()
        .map(|d| (d.id.as_str().to_string(), d.id, d.tier))
        .collect();

    let db_rows: Vec<AssetDbRow> = tauri::async_runtime::spawn_blocking(move || {
        with_conn(&db, |conn| {
            let mut rows = Vec::new();
            for (asset_id, asset_enum, tier) in &all_defs_snapshot {
                let reg = read_registry(conn, asset_id);
                let row_count = if *asset_enum == OfflineAssetId::Tier2VariantLocus {
                    crate::offline::tier2::count_variant_locus_rows(&data_dir_for_count, conn)
                } else {
                    row_count_for_asset(conn, *asset_enum)
                };
                rows.push(AssetDbRow {
                    asset_id: asset_id.clone(),
                    asset_enum: *asset_enum,
                    tier: *tier,
                    row_count,
                    semantic_refresh_required: asset_semantic_refresh_required(conn, *asset_enum),
                    reg,
                });
            }
            Ok(rows)
        })
    })
    .await
    .map_err(|e| format!("Status batch worker failed: {e}"))??;

    let mut tiers: Vec<OfflineTierStatus> = Vec::new();
    let mut total_updates = 0u32;

    for tier in 0..=2u8 {
        let mut assets = Vec::new();
        let mut updates = 0u32;
        let mut ready_count = 0u32;
        let defs: Vec<&OfflineAssetDef> = all_assets().iter().filter(|a| a.tier == tier).collect();

        for def in defs {
            let path = managed_asset_path(&data_dir, custom_dir.as_deref(), def);
            let local_present = asset_local_present(&data_dir, custom_dir.as_deref(), def, &path);
            let local_bytes = resolve_local_asset_path(&path)
                .and_then(|local_path| std::fs::metadata(local_path).ok())
                .map(|metadata| metadata.len())
                .unwrap_or(0);

            // Retrieve the pre-fetched row from the batch read.
            let db_row = db_rows.iter().find(|r| r.asset_enum == def.id);
            let (row_count, semantic_refresh_required, reg) = db_row
                .map(|r| (r.row_count, r.semantic_refresh_required, r.reg.clone()))
                .unwrap_or((0, false, None));

            let mut update_available = semantic_refresh_required
                || (local_present
                    && reg.as_ref().map(|r| r.update_available).unwrap_or(false));
            // Ignore stale flags that were set from Content-Length-only probes
            // (no ETag / Last-Modified baseline means we cannot prove an update).
            let has_identity = reg.as_ref().is_some_and(|r| {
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
            let remote_len = reg.as_ref().and_then(|r| r.remote_content_length.map(|n| n as u64));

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
                local_bytes,
                row_count,
                synced_at: reg.as_ref().map(|r| r.synced_at),
                downloaded_at: reg.as_ref().and_then(|r| r.downloaded_at),
                indexed_at: reg.as_ref().and_then(|r| r.indexed_at),
                update_available,
                remote_content_length: remote_len,
                version_label: reg.as_ref().and_then(|r| r.version_label.clone()),
                remote_version_label: reg.as_ref().and_then(remote_file_marker),
                last_checked_at: reg.as_ref().and_then(|r| r.checked_at),
                previous_row_count: reg
                    .as_ref()
                    .and_then(|r| r.previous_row_count)
                    .map(|count| count.max(0) as u64),
                previous_version_label: reg
                    .as_ref()
                    .and_then(|r| r.previous_version_label.clone()),
                source_changed_at: reg.as_ref().and_then(|r| r.source_changed_at),
                message,
                display_size: display_size_for(def, remote_len),
                remote_error: remote_probe.failures.get(def.id.as_str()).cloned(),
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

    let db = db_path.clone();
    let data_dir_for_summary = data_dir.clone();
    let indexed_summary = tauri::async_runtime::spawn_blocking(move || {
        with_conn(&db, |conn| Ok(offline_status_summary(conn, &data_dir_for_summary)))
    })
    .await
    .map_err(|e| format!("Summary worker failed: {e}"))??;

    let db_for_artifacts = db_path.clone();
    let data_dir_for_artifacts = data_dir.clone();
    let custom_dir_for_artifacts = custom_dir.clone();
    let runtime_artifacts = tauri::async_runtime::spawn_blocking(move || {
        with_conn(&db_for_artifacts, |conn| {
            Ok(collect_runtime_artifacts(
                &data_dir_for_artifacts,
                custom_dir_for_artifacts.as_deref(),
                conn,
            ))
        })
    })
    .await
    .map_err(|e| format!("Runtime artifact worker failed: {e}"))??;

    Ok(OfflineUpdateCheck {
        checked_at: crate::research::util::unix_now(),
        tiers,
        total_updates_available: total_updates,
        indexed_summary: OfflineIndexedSummary {
            gwas_rows: indexed_summary.0,
            clinvar_rows: indexed_summary.1,
            variant_locus_rows: indexed_summary.2,
        },
        remote_check: OfflineRemoteCheckStatus {
            assets_checked: remote_probe.assets_checked,
            assets_failed: remote_probe.assets_failed,
            head_fallbacks: remote_probe.head_fallbacks,
            timed_out: remote_check_timed_out,
        },
        runtime_artifacts,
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
    remote_newer: bool,
    semantic_refresh_required: bool,
    indexed_rows: u64,
    registry_update_available: bool,
}

/// Same rules as the old sequential loop, as a pure function.
fn decide_action(input: &DecisionInput) -> PlannedAction {
    match input.kind {
        AssetKind::RemoteFile => {
            if input.force || !input.present || input.remote_newer {
                return PlannedAction::Download;
            }
            if input.skip_if_current
                && !input.semantic_refresh_required
                && (input.file_only || input.indexed_rows > 0)
            {
                PlannedAction::UpToDate
            } else {
                PlannedAction::ImportOnly
            }
        }
        AssetKind::GwasSync => {
            if gwas_download_required(
                input.force,
                input.present,
                input.registry_update_available,
            ) {
                PlannedAction::Download
            } else if input.skip_if_current && input.indexed_rows > 0 {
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
    };
    for part in parts {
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
        })
    }

    fn message(&mut self, tier: u8, text: impl Into<String>) {
        self.entry(tier).messages.push(text.into());
    }

    fn error(&mut self, tier: u8, text: impl Into<String>) {
        self.entry(tier).errors.push(text.into());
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
    let (mut present, bytes) = local_file_facts(&view.path);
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
    Imported(ImportOutcome),
    /// Not run, on purpose (for example the variant index without a chain).
    Skipped(String),
}

enum Msg {
    Downloaded {
        idx: usize,
        result: Result<DownloadDone, JobFailure>,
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
        max_attempts: 5,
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
            upsert_registry(
                conn,
                def.id,
                def.tier,
                &record_path,
                url,
                Some(&head),
                bytes,
                hash.as_deref(),
                0,
                head.content_filename
                    .as_deref()
                    .or(head.last_modified.as_deref()),
                false,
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

/// Probe the publisher for assets that are already on disk, all at once, so
/// the "is the remote newer" answer costs one round trip instead of one per
/// asset. A failed or slow probe counts as "not newer" (the installed copy
/// keeps working).
async fn probe_newer(
    db_path: &Path,
    candidates: Vec<(OfflineAssetId, &'static str, Option<RegistryRow>)>,
) -> std::collections::HashMap<OfflineAssetId, bool> {
    let mut handles = JoinSet::new();
    for (id, url, reg) in candidates {
        handles.spawn(async move {
            let head = tokio::time::timeout(
                std::time::Duration::from_secs(PLAN_PROBE_TIMEOUT_SECS),
                head_remote(url),
            )
            .await
            .ok()?
            .ok()?;
            let newer = remote_changed(
                &head,
                reg.as_ref().and_then(|r| r.remote_etag.as_deref()),
                reg.as_ref().and_then(|r| r.remote_last_modified.as_deref()),
                reg.as_ref().and_then(|r| r.remote_content_length),
                reg.as_ref().and_then(|r| r.version_label.as_deref()),
            );
            Some((id, newer, head))
        });
    }
    let mut answers = std::collections::HashMap::new();
    while let Some(joined) = handles.join_next().await {
        if let Ok(Some((id, newer, head))) = joined {
            let db_path = db_path.to_path_buf();
            let _ = tauri::async_runtime::spawn_blocking(move || {
                with_conn(&db_path, |conn| {
                    record_remote_probe(conn, id.as_str(), newer, &head)
                })
            })
            .await;
            answers.insert(id, newer);
        }
    }
    answers
}

/// How long the plan waits for one "is it newer" answer.
const PLAN_PROBE_TIMEOUT_SECS: u64 = 15;

/// Everything read from the registry for one asset, in one pass.
struct AssetFacts {
    def: &'static OfflineAssetDef,
    path: PathBuf,
    present: bool,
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
    let semantic_refresh_required = def.kind == AssetKind::RemoteFile
        && present
        && !force
        && asset_semantic_refresh_required(conn, def.id);
    // The registry holds the count the last import recorded. Only an asset
    // whose registry count is empty is counted in its table, and never the
    // variant index (that would open every profile database).
    let indexed_rows = if registry_rows > 0 {
        registry_rows
    } else if def.id == OfflineAssetId::Tier2VariantLocus {
        0
    } else if present || def.kind == AssetKind::Derived {
        row_count_for_asset(conn, def.id)
    } else {
        0
    };
    AssetFacts {
        def,
        path,
        present,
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
                self.sink.error(tier, "Import cancelled by user.");
            }
            for idx in waiting {
                self.jobs[idx].state = JobState::Cancelled;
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
            let _ = tx.send(Msg::Downloaded { idx, result });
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
                self.sink.error(tier, error);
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
                self.sink.error(tier, error);
                self.emit(
                    idx,
                    AssetStage::Failed,
                    StageDetail::failure(
                        "other",
                        format!(
                            "Could not build the {} index. The downloaded file is kept, so you can try again.",
                            def.label
                        ),
                    ),
                );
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
                Ok(Some(Msg::Downloaded { idx, result })) => self.on_downloaded(idx, result),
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
        Ok(ImportDisposition::Imported(outcome))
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
    let _resource_guard = resource_operation_mutex().lock().await;
    reset_offline_import_cancel();
    reset_download_cancel();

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

    // --- Plan: read the registry once, probe the publishers in parallel. ---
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

    let probe_candidates: Vec<_> = facts
        .iter()
        .filter(|fact| fact.def.kind == AssetKind::RemoteFile && fact.present && !force)
        .filter_map(|fact| fact.def.url.map(|url| (fact.def.id, url, fact.reg.clone())))
        .collect();
    for fact in facts
        .iter()
        .filter(|fact| probe_candidates.iter().any(|c| c.0 == fact.def.id))
    {
        let view = JobView {
            def: fact.def,
            path: fact.path.clone(),
            data_dir: data_dir.to_path_buf(),
            custom_dir: custom_dir.clone(),
            reg: fact.reg.clone(),
            row_count: fact.registry_rows,
        };
        emit_view(app, &view, AssetStage::Checking, StageDetail::default());
    }
    let newer = if probe_candidates.is_empty() {
        std::collections::HashMap::new()
    } else {
        probe_newer(db_path, probe_candidates).await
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
            remote_newer: newer.get(&def.id).copied().unwrap_or(false),
            semantic_refresh_required: fact.semantic_refresh_required,
            indexed_rows: fact.indexed_rows,
            registry_update_available: fact.reg.as_ref().is_some_and(|r| r.update_available),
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

fn gwas_download_required(force: bool, local_present: bool, update_available: bool) -> bool {
    force || !local_present || update_available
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

    // The count the registry stores is the table's real count; the ready event
    // reports the same number so the live view and the next status check agree.
    let mut final_rows = row_count;
    if id != OfflineAssetId::Tier2VariantLocus && id != OfflineAssetId::GnomadIndexManifest {
        let final_path = if let Some(local_path) = resolve_local_asset_path(&path) {
            compress_if_large(&local_path, DEFAULT_COMPRESSION_THRESHOLD_BYTES)?
        } else {
            path.clone()
        };
        let n = std::fs::metadata(&final_path).map(|m| m.len()).unwrap_or(0);
        let hash = sha256_file(&final_path).ok();
        final_rows = row_count_for_asset(conn, id);
        upsert_registry(
            conn,
            id,
            def.tier,
            &final_path,
            def.url.unwrap_or("derived"),
            None,
            n,
            hash.as_deref(),
            final_rows,
            None,
            false,
        )?;
    }

    Ok(ImportOutcome {
        message: format!("{}: {row_count} rows loaded", def.label),
        row_count: final_rows,
        registry: None,
    })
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

pub fn offline_status_summary(conn: &Connection, data_dir: &Path) -> (u64, u64, u64) {
    let clinvar = row_count_for_asset(conn, OfflineAssetId::ClinvarVariantSummary);
    let gwas = row_count_for_asset(conn, OfflineAssetId::GwasCatalog);
    let locus = crate::offline::tier2::count_variant_locus_rows(data_dir, conn);
    (gwas, clinvar, locus)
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

    fn decision(kind: AssetKind) -> DecisionInput {
        DecisionInput {
            kind,
            file_only: false,
            force: false,
            skip_if_current: true,
            sample_given: false,
            present: true,
            remote_newer: false,
            semantic_refresh_required: false,
            indexed_rows: 10,
            registry_update_available: false,
        }
    }

    #[test]
    fn a_remote_file_is_downloaded_when_missing_forced_or_newer_on_the_server() {
        let mut input = decision(AssetKind::RemoteFile);
        input.present = false;
        assert_eq!(decide_action(&input), PlannedAction::Download);
        let mut input = decision(AssetKind::RemoteFile);
        input.force = true;
        assert_eq!(decide_action(&input), PlannedAction::Download);
        let mut input = decision(AssetKind::RemoteFile);
        input.remote_newer = true;
        assert_eq!(decide_action(&input), PlannedAction::Download);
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
        // File-only assets (the chain) are done once present and not newer.
        let mut input = decision(AssetKind::RemoteFile);
        input.file_only = true;
        input.indexed_rows = 0;
        assert_eq!(decide_action(&input), PlannedAction::UpToDate);
    }

    #[test]
    fn gwas_follows_its_own_download_rule() {
        let input = decision(AssetKind::GwasSync);
        assert_eq!(decide_action(&input), PlannedAction::UpToDate);
        let mut input = decision(AssetKind::GwasSync);
        input.registry_update_available = true;
        assert_eq!(decide_action(&input), PlannedAction::Download);
        let mut input = decision(AssetKind::GwasSync);
        input.present = false;
        assert_eq!(decide_action(&input), PlannedAction::Download);
        let mut input = decision(AssetKind::GwasSync);
        input.skip_if_current = false;
        assert_eq!(decide_action(&input), PlannedAction::ImportOnly);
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
        let (present, bytes) = local_file_facts(&view.path);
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
        assert!(!snapshot.indexed, "a new file is not indexed until its import ends");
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
