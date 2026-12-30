// ./src-tauri/src/offline/commands.rs
use super::sync::{
    OfflineSyncResult, OfflineUpdateCheck, build_tier2_for_sample, check_offline_updates,
    sync_all_missing, sync_offline_tier, sync_single_asset,
};
use super::manifest::{OfflineAssetId, asset_def, local_path};
use super::registry::{
    read_custom_download_dir, try_indexed_row_count, try_read_registry, try_table_has_rows,
};
use super::schema::schema_attached;
use super::maintenance::{
    OfflineMaintenanceResult, delete_database, purge_all_downloads, remove_download,
};
use crate::report::stored_rsids_are_lower_case;
use crate::{get_data_dir, get_db_path};
use rusqlite::{Connection, params_from_iter};
use std::path::Path;
use tauri::AppHandle;

#[tauri::command]
pub async fn check_offline_data_updates(app: AppHandle) -> Result<OfflineUpdateCheck, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    check_offline_updates(&data_dir, &db_path).await
}

#[tauri::command]
pub async fn remove_offline_download(
    app: AppHandle,
    asset_id: String,
) -> Result<OfflineMaintenanceResult, String> {
    let _guard = super::sync::resource_operation_mutex().lock().await;
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    tauri::async_runtime::spawn_blocking(move || {
        remove_download(&data_dir, &db_path, &asset_id)
    })
    .await
    .map_err(|error| format!("Reference download removal worker failed: {error}"))?
}

#[tauri::command]
pub async fn delete_offline_database(
    app: AppHandle,
    database_id: String,
) -> Result<OfflineMaintenanceResult, String> {
    let _job = crate::busy::JobGuard::start()?;
    let _guard = super::sync::resource_operation_mutex().lock().await;
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    tauri::async_runtime::spawn_blocking(move || {
        delete_database(&data_dir, &db_path, &database_id)
    })
    .await
    .map_err(|error| format!("Reference database deletion worker failed: {error}"))?
}

#[tauri::command]
pub async fn purge_offline_downloads(
    app: AppHandle,
) -> Result<OfflineMaintenanceResult, String> {
    let _job = crate::busy::JobGuard::start()?;
    let _guard = super::sync::resource_operation_mutex().lock().await;
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    tauri::async_runtime::spawn_blocking(move || purge_all_downloads(&data_dir, &db_path))
        .await
        .map_err(|error| format!("Reference-data purge worker failed: {error}"))?
}

/// Sync all assets in a tier.
/// `force` controls whether existing files are re-downloaded.
#[tauri::command]
pub async fn sync_offline_data_tier(
    app: AppHandle,
    tier: u8,
    force: bool,
    sample_id: Option<i64>,
) -> Result<OfflineSyncResult, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    sync_offline_tier(&data_dir, &db_path, tier, force, sample_id, Some(&app)).await
}

/// Sync a single asset by asset_id (e.g. "clinvar_variant_summary").
/// `force = true` re-downloads even if the file already exists on disk.
#[tauri::command]
pub async fn sync_single_offline_asset(
    app: AppHandle,
    asset_id: String,
    force: bool,
    sample_id: Option<i64>,
) -> Result<OfflineSyncResult, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    sync_single_asset(&data_dir, &db_path, &asset_id, force, sample_id, Some(&app)).await
}

/// Sync all tiers for missing/outdated assets. Never forces re-download.
#[tauri::command]
pub async fn sync_all_offline_missing(
    app: AppHandle,
    sample_id: Option<i64>,
) -> Result<Vec<OfflineSyncResult>, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    sync_all_missing(&data_dir, &db_path, sample_id, Some(&app)).await
}

/// Legacy: sync all tiers. `force` applies to every asset.
#[tauri::command]
pub async fn sync_all_offline_data(
    app: AppHandle,
    force: bool,
    sample_id: Option<i64>,
) -> Result<Vec<OfflineSyncResult>, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    let mut results = Vec::new();
    for tier in 0..=2 {
        results.push(
            sync_offline_tier(&data_dir, &db_path, tier, force, sample_id, Some(&app)).await?,
        );
    }
    Ok(results)
}

#[tauri::command]
pub async fn build_offline_tier2(
    app: AppHandle,
    sample_id: i64,
) -> Result<OfflineSyncResult, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    drop(crate::load_required_liftover_engine(&data_dir, &db_path)?);
    build_tier2_for_sample(&data_dir, &db_path, sample_id, Some(&app)).await
}

/// Cancel an in-progress catalog import (cooperative — checked between chunks).
#[tauri::command]
pub async fn cancel_offline_import() -> Result<(), String> {
    super::sync::cancel_offline_import();
    Ok(())
}

/// Export marker-pack coverage + genome-wide catalog findings JSON for pack authoring.
#[tauri::command]
pub async fn export_discovery_findings(
    app: AppHandle,
    sample_id: i64,
) -> Result<serde_json::Value, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    tauri::async_runtime::spawn_blocking(move || {
        drop(crate::load_required_liftover_engine(&data_dir, &db_path)?);
        super::discovery_export::export_discovery_jsons(&data_dir, &db_path, sample_id)
    })
    .await
    .map_err(|e| format!("Export worker failed: {e}"))?
}

/// Browse genome×catalog associations in-app (ranked, filterable, paginated).
#[tauri::command]
pub async fn query_discovery_findings(
    app: AppHandle,
    sample_id: i64,
    beyond_packs_only: Option<bool>,
    source_filter: Option<String>,
    query: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> Result<serde_json::Value, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    let beyond = beyond_packs_only.unwrap_or(true);
    let limit = limit.unwrap_or(100) as usize;
    let offset = offset.unwrap_or(0) as usize;
    tauri::async_runtime::spawn_blocking(move || {
        drop(crate::load_required_liftover_engine(&data_dir, &db_path)?);
        super::discovery_export::query_discovery_findings(
            &data_dir,
            &db_path,
            sample_id,
            beyond,
            source_filter.as_deref(),
            query.as_deref(),
            limit,
            offset,
            Some(&app),
        )
    })
    .await
    .map_err(|e| format!("Discovery query worker failed: {e}"))?
}

#[tauri::command]
pub async fn cancel_discovery_query() -> Result<(), String> {
    super::discovery_export::cancel_discovery_query();
    Ok(())
}

#[tauri::command]
pub async fn get_custom_download_dir(app: AppHandle) -> Result<Option<String>, String> {
    let db_path = get_db_path(&app);
    let conn = crate::db::connect(&db_path).map_err(|e| e.to_string())?;
    crate::offline::schema::migrate_offline_schema(&conn).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare("SELECT value FROM app_metadata WHERE key = 'custom_download_dir'")
        .map_err(|e| e.to_string())?;
    let val: Option<String> = match stmt.query_row([], |row| row.get(0)) {
        Ok(v) => Some(v),
        Err(rusqlite::Error::QueryReturnedNoRows) => None,
        Err(e) => return Err(e.to_string()),
    };
    Ok(val)
}

#[tauri::command]
pub async fn set_custom_download_dir(app: AppHandle, path: Option<String>) -> Result<(), String> {
    let db_path = get_db_path(&app);
    let conn = crate::db::connect(&db_path).map_err(|e| e.to_string())?;
    crate::offline::schema::migrate_offline_schema(&conn).map_err(|e| e.to_string())?;

    match path {
        Some(p) => {
            let trimmed = p.trim().to_string();
            if trimmed.is_empty() {
                conn.execute(
                    "DELETE FROM app_metadata WHERE key = 'custom_download_dir'",
                    [],
                )
                .map_err(|e| e.to_string())?;
            } else {
                conn.execute(
                    "INSERT OR REPLACE INTO app_metadata (key, value) VALUES ('custom_download_dir', ?)",
                    rusqlite::params![trimmed],
                )
                .map_err(|e| e.to_string())?;
            }
        }
        None => {
            conn.execute(
                "DELETE FROM app_metadata WHERE key = 'custom_download_dir'",
                [],
            )
            .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

/// What the Settings "Catalog readiness" block shows. A `None` field could not be read (a busy or unreadable
/// database): the app keeps what it showed before and never turns it into "not downloaded".
#[derive(Debug, Clone, serde::Serialize)]
pub struct ReferenceStatusDetails {
    pub clinvar_raw_found: Option<bool>,
    pub clinvar_indexed_rows: Option<u64>,
    pub clinvar_rsid_hits: Option<u64>,
    pub clinvar_last_indexed: Option<i64>,
    pub dbsnp_merged_raw_found: Option<bool>,
    pub dbsnp_merge_mappings_indexed: Option<u64>,
    pub dbsnp_rsids_normalized: Option<u64>,
    pub dbsnp_merge_index_available: Option<bool>,
    pub dbsnp_placement_index_available: Option<bool>,
    pub orientation_verification_available: Option<bool>,
}

#[tauri::command]
pub async fn get_offline_reference_status(
    app: AppHandle,
    report_rsids: Option<Vec<String>>,
) -> Result<ReferenceStatusDetails, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    tauri::async_runtime::spawn_blocking(move || {
        reference_status(&data_dir, &db_path, &report_rsids.unwrap_or_default())
    })
    .await
    .map_err(|e| format!("Database query failed: {e}"))?
}

/// Bound parameters per statement, well under SQLite's limit.
const RSID_CHUNK: usize = 500;

fn clinvar_hits_sql(placeholders: &str) -> String {
    format!(
        "SELECT COUNT(DISTINCT rsid) FROM clinvar.clinvar_reference WHERE rsid IN ({placeholders})"
    )
}

/// `rsid` is the primary key; the `+` keeps SQLite from driving the lookup through the `merged_into` index.
fn dbsnp_remapped_sql(placeholders: &str) -> String {
    format!(
        "SELECT COUNT(*) FROM dbsnp.rsid_aliases
         WHERE rsid IN ({placeholders}) AND +merged_into IS NOT NULL"
    )
}

/// Sum of an rsID count over chunks of `rsids`, which must be sorted and without duplicates.
fn count_report_rsids(
    conn: &Connection,
    rsids: &[String],
    sql_for: fn(&str) -> String,
) -> Option<u64> {
    rsids.chunks(RSID_CHUNK).try_fold(0, |total, chunk| {
        let placeholders = vec!["?"; chunk.len()].join(",");
        conn.query_row(&sql_for(&placeholders), params_from_iter(chunk), |row| {
            row.get::<_, i64>(0)
        })
        .ok()
        .map(|count| total + count.max(0) as u64)
    })
}

/// Whether any withdrawn rsID is indexed (one index lookup). `None` when dbSNP is there but cannot be read.
fn withdrawn_rsids_indexed(conn: &Connection, sidecar_dir: &Path) -> Option<bool> {
    if !schema_attached(conn, "dbsnp") {
        return (!sidecar_dir.join("dbsnp.db").is_file()).then_some(false);
    }
    if !try_table_has_rows(conn, "dbsnp.rsid_aliases").ok()? {
        return Some(false);
    }
    conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM dbsnp.rsid_aliases WHERE withdrawn = 1)",
        [],
        |row| row.get::<_, bool>(0),
    )
    .ok()
}

/// Cheap on purpose: the registry connection only (no profile database), registry row counts and `EXISTS`
/// instead of table counts, and indexed rsID lookups.
fn reference_status(
    data_dir: &Path,
    db_path: &Path,
    report_rsids: &[String],
) -> Result<ReferenceStatusDetails, String> {
    let custom_dir = read_custom_download_dir(db_path);
    let raw_found = |id: OfflineAssetId| -> Option<bool> {
        let custom = custom_dir.as_ref().ok()?;
        let definition = asset_def(id)?;
        let path = local_path(data_dir, custom.as_deref(), definition);
        Some(super::compress::resolve_local_asset_path(&path).is_some())
    };

    let conn = crate::db::connect_registry_status(db_path).map_err(|e| e.to_string())?;
    let sidecar_dir = db_path.parent().unwrap_or(data_dir);
    let rows = |id: OfflineAssetId| try_indexed_row_count(&conn, id, sidecar_dir);

    let mut rsids: Vec<String> = report_rsids
        .iter()
        .map(|rsid| rsid.trim().to_lowercase())
        .filter(|rsid| !rsid.is_empty())
        .collect();
    rsids.sort_unstable();
    rsids.dedup();

    let clinvar_indexed_rows = rows(OfflineAssetId::ClinvarVariantSummary);
    let dbsnp_merge_mappings_indexed = rows(OfflineAssetId::DbsnpMergedJson);

    let clinvar_rsid_hits = if rsids.is_empty() || clinvar_indexed_rows == Some(0) {
        Some(0)
    } else if clinvar_indexed_rows.is_some()
        && stored_rsids_are_lower_case(&conn, "clinvar", "clinvar_reference")
    {
        count_report_rsids(&conn, &rsids, clinvar_hits_sql)
    } else {
        // Only an exact comparison can use the rsID index; anything else would read every ClinVar row.
        None
    };
    let dbsnp_rsids_normalized = if rsids.is_empty() || dbsnp_merge_mappings_indexed == Some(0) {
        Some(0)
    } else {
        count_report_rsids(&conn, &rsids, dbsnp_remapped_sql)
    };

    Ok(ReferenceStatusDetails {
        clinvar_raw_found: raw_found(OfflineAssetId::ClinvarVariantSummary),
        clinvar_indexed_rows,
        clinvar_rsid_hits,
        clinvar_last_indexed: try_read_registry(
            &conn,
            OfflineAssetId::ClinvarVariantSummary.as_str(),
        )
        .ok()
        .flatten()
        .and_then(|row| row.indexed_at),
        dbsnp_merged_raw_found: raw_found(OfflineAssetId::DbsnpMergedJson),
        dbsnp_merge_mappings_indexed,
        dbsnp_rsids_normalized,
        dbsnp_merge_index_available: dbsnp_merge_mappings_indexed.map(|count| count > 0),
        dbsnp_placement_index_available: rows(OfflineAssetId::Tier2VariantLocus)
            .map(|count| count > 0),
        orientation_verification_available: withdrawn_rsids_indexed(&conn, sidecar_dir),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::offline::registry::upsert_registry;
    use crate::offline::schema::migrate_offline_schema;

    fn fixture_dir(label: &str) -> std::path::PathBuf {
        static NEXT_ID: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_reference_status_{label}_{}_{}",
            std::process::id(),
            NEXT_ID.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
        ));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("create status fixture directory");
        dir
    }

    /// Synthetic rsIDs only.
    fn write_catalogs(dir: &Path) {
        let clinvar = Connection::open(dir.join("clinvar.db")).expect("create clinvar fixture");
        clinvar
            .execute_batch(
                "CREATE TABLE clinvar_reference (rsid TEXT NOT NULL);
                 CREATE INDEX idx_clinvar_reference_rsid ON clinvar_reference(rsid);
                 INSERT INTO clinvar_reference (rsid) VALUES ('rs1'), ('rs1'), ('rs2'), ('rs9');",
            )
            .expect("seed clinvar fixture");
        let dbsnp = Connection::open(dir.join("dbsnp.db")).expect("create dbsnp fixture");
        dbsnp
            .execute_batch(
                "CREATE TABLE rsid_aliases (
                     rsid TEXT PRIMARY KEY, merged_into TEXT, withdrawn INTEGER NOT NULL DEFAULT 0,
                     source TEXT NOT NULL DEFAULT 'dbsnp', raw_refsnp_id TEXT);
                 CREATE INDEX idx_rsid_aliases_merged_into ON rsid_aliases(merged_into);
                 CREATE INDEX idx_rsid_aliases_withdrawn ON rsid_aliases(withdrawn);
                 INSERT INTO rsid_aliases (rsid, merged_into, withdrawn) VALUES ('rs1', 'rs2', 0), ('rs3', NULL, 1);",
            )
            .expect("seed dbsnp fixture");
    }

    fn record_import(dir: &Path, id: OfflineAssetId, rows: u64) {
        let conn = crate::db::connect_registry_status(&dir.join("user_genome.db"))
            .expect("open registry fixture");
        migrate_offline_schema(&conn).expect("migrate registry fixture");
        upsert_registry(
            &conn,
            id,
            0,
            Path::new("fixture"),
            "https://example.invalid/fixture",
            None,
            1,
            None,
            rows,
            None,
            false,
        )
        .expect("record the import");
    }

    fn report() -> Vec<String> {
        ["RS1", "rs1", " rs2 ", "rs3", "rs404", ""]
            .iter()
            .map(ToString::to_string)
            .collect()
    }

    #[test]
    fn nothing_installed_reads_as_zero_and_creates_no_catalog_or_profile_database() {
        let dir = fixture_dir("empty");
        let status = reference_status(&dir, &dir.join("user_genome.db"), &report()).expect("status");
        assert_eq!(status.clinvar_raw_found, Some(false));
        assert_eq!(status.clinvar_indexed_rows, Some(0));
        assert_eq!(status.clinvar_rsid_hits, Some(0));
        assert_eq!(status.dbsnp_merge_index_available, Some(false));
        assert_eq!(status.orientation_verification_available, Some(false));
        assert!(!dir.join("user_genome.db").exists());
        assert!(!dir.join("clinvar.db").exists());
        std::fs::remove_dir_all(&dir).expect("remove status fixture");
    }

    #[test]
    fn counts_come_from_the_registry_and_hits_from_the_rsid_index() {
        let dir = fixture_dir("indexed");
        write_catalogs(&dir);
        record_import(&dir, OfflineAssetId::ClinvarVariantSummary, 4_000);
        record_import(&dir, OfflineAssetId::DbsnpMergedJson, 2_000);
        let status = reference_status(&dir, &dir.join("user_genome.db"), &report()).expect("status");
        assert_eq!(status.clinvar_indexed_rows, Some(4_000));
        assert!(status.clinvar_last_indexed.is_some());
        assert_eq!(status.clinvar_rsid_hits, Some(2));
        assert_eq!(status.dbsnp_merge_mappings_indexed, Some(2_000));
        assert_eq!(status.dbsnp_rsids_normalized, Some(1));
        assert_eq!(status.orientation_verification_available, Some(true));
        std::fs::remove_dir_all(&dir).expect("remove status fixture");
    }

    #[test]
    fn an_unreadable_catalog_is_unknown_not_empty() {
        let dir = fixture_dir("unreadable");
        std::fs::write(dir.join("clinvar.db"), vec![b'x'; 4096]).expect("write a damaged catalog");
        record_import(&dir, OfflineAssetId::ClinvarVariantSummary, 4_000);
        let status = reference_status(&dir, &dir.join("user_genome.db"), &report()).expect("status");
        assert_eq!(status.clinvar_indexed_rows, None);
        assert_eq!(status.clinvar_rsid_hits, None);
        std::fs::remove_dir_all(&dir).expect("remove status fixture");
    }

    #[test]
    fn report_rsid_lookups_search_an_index() {
        let dir = fixture_dir("plan");
        write_catalogs(&dir);
        let conn = crate::db::connect_registry_status(&dir.join("user_genome.db")).expect("open");
        for sql in [clinvar_hits_sql("?,?"), dbsnp_remapped_sql("?,?")] {
            let mut statement = conn
                .prepare(&format!("EXPLAIN QUERY PLAN {sql}"))
                .expect("prepare plan");
            let plan: Vec<String> = statement
                .query_map(["rs1", "rs2"], |row| row.get::<_, String>(3))
                .expect("read plan")
                .collect::<Result<_, _>>()
                .expect("plan rows");
            let plan = plan.join("\n");
            assert!(plan.contains("SEARCH"), "{plan}");
            assert!(!plan.contains("SCAN"), "{plan}");
            assert!(!plan.contains("merged_into"), "{plan}");
        }
        std::fs::remove_dir_all(&dir).expect("remove status fixture");
    }
}
