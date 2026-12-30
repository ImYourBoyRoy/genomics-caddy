// ./src-tauri/src/offline/inventory.rs
//! Network-free local inventory of the reference data on this computer.
//!
//! Same JSON shape as the full update check (`OfflineUpdateCheck`) plus `inventory_only: true`,
//! so the app can show what is installed the moment it opens, before any publisher is asked.
//! It is built from file metadata and the asset registry only: no network, no profile or
//! sample database, no catalog database, no table count. Update flags are the ones the last
//! full check saved; the "refresh required" content checks need the catalogs and are left to
//! the full check.
//!
//! A read that fails (busy or unreadable database) is an error, never "nothing installed": the
//! app keeps what it knew, or keeps saying it is checking, and reads again.

use super::manifest::all_assets;
use super::registry::{
    catalog_sidecar_file, inventory_row_count, read_custom_download_dir, try_read_registry,
};
use super::sync::{
    AssetInput, OfflineRemoteCheckStatus, OfflineUpdateCheck, assemble_tiers,
    collect_file_artifacts, indexed_summary_from, local_file_facts,
};
use crate::{get_data_dir, get_db_path};
use std::path::Path;
use std::time::Instant;
use tauri::AppHandle;

/// Build the inventory. Synchronous and cheap: a handful of `stat` calls and one small
/// registry read.
pub fn build_inventory(data_dir: &Path, db_path: &Path) -> Result<OfflineUpdateCheck, String> {
    let started = Instant::now();
    let unreadable = |error: rusqlite::Error| {
        format!("The list of reference data on this computer could not be read: {error}")
    };
    let custom_dir = read_custom_download_dir(db_path).map_err(unreadable)?;
    // `None` when the registry file does not exist yet (nothing is created).
    let registry = crate::db::connect_registry_inventory(db_path).map_err(unreadable)?;
    let sidecar_dir = db_path.parent().unwrap_or(data_dir);

    let mut inputs: Vec<AssetInput> = Vec::new();
    for def in all_assets() {
        let (local_present, local_bytes) = local_file_facts(data_dir, custom_dir.as_deref(), def);
        let reg = match registry.as_ref() {
            Some(conn) => try_read_registry(conn, def.id.as_str()).map_err(unreadable)?,
            None => None,
        };
        let sidecar_present = catalog_sidecar_file(def.id).is_some_and(|file| {
            std::fs::metadata(sidecar_dir.join(file))
                .is_ok_and(|metadata| metadata.is_file() && metadata.len() > 0)
        });
        inputs.push(AssetInput {
            def,
            local_present,
            local_bytes,
            row_count: inventory_row_count(def.id, reg.as_ref(), sidecar_present),
            semantic_refresh_required: false,
            reg,
            remote_error: None,
        });
    }

    let (tiers, total_updates_available) = assemble_tiers(&inputs);
    let result = OfflineUpdateCheck {
        checked_at: crate::research::util::unix_now(),
        tiers,
        total_updates_available,
        indexed_summary: indexed_summary_from(&inputs),
        remote_check: OfflineRemoteCheckStatus {
            assets_checked: 0,
            assets_failed: 0,
            head_fallbacks: 0,
            timed_out: false,
        },
        runtime_artifacts: collect_file_artifacts(data_dir, custom_dir.as_deref()),
        inventory_only: true,
    };
    crate::app_log::log(
        "OFFLINE_CHECK",
        &format!(
            "inventory {}ms assets={}",
            started.elapsed().as_millis(),
            inputs.len()
        ),
    );
    Ok(result)
}

/// What is on this computer right now, without asking any publisher.
#[tauri::command]
pub async fn get_local_offline_inventory(app: AppHandle) -> Result<OfflineUpdateCheck, String> {
    let data_dir = get_data_dir(&app);
    let db_path = get_db_path(&app);
    tokio::task::spawn_blocking(move || build_inventory(&data_dir, &db_path))
        .await
        .map_err(|error| format!("Local inventory worker failed: {error}"))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::offline::download::RemoteHead;
    use crate::offline::manifest::{OfflineAssetId, OfflineAssetStatus, asset_def, local_path};
    use crate::offline::registry::upsert_registry;
    use crate::offline::schema::migrate_offline_schema;

    fn fixture_dir(label: &str) -> std::path::PathBuf {
        static NEXT_ID: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_inventory_{label}_{}_{}",
            std::process::id(),
            NEXT_ID.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
        ));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("create inventory fixture directory");
        dir
    }

    fn asset<'a>(check: &'a OfflineUpdateCheck, id: &str) -> &'a OfflineAssetStatus {
        check
            .tiers
            .iter()
            .flat_map(|tier| tier.assets.iter())
            .find(|asset| asset.asset_id == id)
            .expect("asset present in inventory")
    }

    fn head() -> RemoteHead {
        RemoteHead {
            content_length: Some(100),
            etag: Some("\"fixture\"".into()),
            last_modified: Some("Sat, 11 Jul 2026 00:00:00 GMT".into()),
            content_filename: None,
        }
    }

    fn record(
        conn: &rusqlite::Connection,
        id: OfflineAssetId,
        path: &Path,
        rows: u64,
        update_available: bool,
    ) {
        let def = asset_def(id).expect("asset definition");
        // The download first (row count 0), then the import that records the rows.
        upsert_registry(
            conn,
            id,
            def.tier,
            path,
            "https://example.invalid/fixture",
            Some(&head()),
            3,
            None,
            0,
            Some("fixture"),
            update_available,
        )
        .expect("record the download");
        if rows > 0 {
            upsert_registry(
                conn,
                id,
                def.tier,
                path,
                "https://example.invalid/fixture",
                None,
                3,
                None,
                rows,
                None,
                update_available,
            )
            .expect("record the import");
        }
    }

    #[test]
    fn inventory_comes_from_the_registry_and_files_without_opening_any_database() {
        let dir = fixture_dir("registry");
        let db_path = dir.join("user_genome.db");

        // Registry with GWAS indexed (and flagged), dbSNP merged imported, withdrawn only downloaded.
        let gwas_def = asset_def(OfflineAssetId::GwasCatalog).expect("gwas");
        let gwas_file = local_path(&dir, None, gwas_def);
        std::fs::create_dir_all(gwas_file.parent().expect("gwas dir")).expect("create gwas dir");
        std::fs::write(&gwas_file, b"abc").expect("write gwas file");
        let merged_file = local_path(
            &dir,
            None,
            asset_def(OfflineAssetId::DbsnpMergedJson).expect("merged"),
        );
        std::fs::create_dir_all(merged_file.parent().expect("dbsnp dir")).expect("create dir");
        std::fs::write(&merged_file, b"abc").expect("write merged file");
        let withdrawn_file = local_path(
            &dir,
            None,
            asset_def(OfflineAssetId::DbsnpWithdrawnJson).expect("withdrawn"),
        );
        std::fs::create_dir_all(withdrawn_file.parent().expect("withdrawn dir"))
            .expect("create withdrawn dir");
        std::fs::write(&withdrawn_file, b"abc").expect("write withdrawn file");
        {
            let conn = crate::db::connect_registry_status(&db_path).expect("open registry");
            migrate_offline_schema(&conn).expect("migrate registry");
            record(&conn, OfflineAssetId::GwasCatalog, &gwas_file, 1234, true);
            record(&conn, OfflineAssetId::DbsnpMergedJson, &merged_file, 99, false);
            record(&conn, OfflineAssetId::DbsnpWithdrawnJson, &withdrawn_file, 0, false);
        }
        // Sidecars exist but are NOT SQLite files: the inventory must not open them.
        std::fs::write(dir.join("gwas.db"), b"not a database").expect("write gwas sidecar");
        std::fs::write(dir.join("dbsnp.db"), b"not a database").expect("write dbsnp sidecar");
        // A private-looking sample folder must stay untouched.
        let sample = dir.join("samples").join("1");
        std::fs::create_dir_all(&sample).expect("create sample dir");
        std::fs::write(sample.join("sample.db"), b"private fixture").expect("write sample file");

        let started = Instant::now();
        let check = build_inventory(&dir, &db_path).expect("inventory");
        assert!(started.elapsed().as_secs() < 3, "inventory should be near-instant");

        assert!(check.inventory_only);
        assert_eq!(check.remote_check.assets_checked, 0);
        assert_eq!(check.remote_check.assets_failed, 0);
        assert_eq!(check.remote_check.head_fallbacks, 0);
        assert!(!check.remote_check.timed_out);
        assert_eq!(check.tiers.len(), 3);

        let gwas = asset(&check, "gwas_catalog");
        assert!(gwas.local_present);
        assert_eq!(gwas.local_bytes, 3);
        assert_eq!(gwas.row_count, 1234);
        assert!(gwas.indexed_at.is_some());
        assert!(gwas.update_available, "the last saved update flag is shown");
        assert_eq!(check.indexed_summary.gwas_rows, 1234);
        assert_eq!(check.total_updates_available, 1);

        // dbSNP merged and withdrawn share one table but are indexed independently.
        assert_eq!(asset(&check, "dbsnp_merged_json").row_count, 99);
        assert!(asset(&check, "dbsnp_withdrawn_json").local_present);
        assert_eq!(asset(&check, "dbsnp_withdrawn_json").row_count, 0);
        assert!(asset(&check, "dbsnp_withdrawn_json").indexed_at.is_none());

        // Not installed, nothing recorded.
        let clinvar = asset(&check, "clinvar_variant_summary");
        assert!(!clinvar.local_present);
        assert_eq!(clinvar.row_count, 0);
        assert_eq!(clinvar.message, "Not downloaded");

        // No profile index was created and the private sample file is untouched.
        assert!(!db_path.exists());
        assert_eq!(
            std::fs::read(sample.join("sample.db")).expect("read sample fixture"),
            b"private fixture"
        );
        assert!(!sample.join("sample.db-wal").exists());

        std::fs::remove_dir_all(&dir).expect("remove inventory fixture");
    }

    #[test]
    fn inventory_without_a_registry_file_reports_nothing_installed_and_creates_nothing() {
        let dir = fixture_dir("empty");
        let db_path = dir.join("user_genome.db");
        let check = build_inventory(&dir, &db_path).expect("inventory");
        assert!(check.inventory_only);
        assert_eq!(check.total_updates_available, 0);
        assert!(
            check
                .tiers
                .iter()
                .flat_map(|tier| tier.assets.iter())
                .all(|asset| !asset.local_present && asset.row_count == 0)
        );
        assert!(!dir.join("genomics_reference.db").exists());
        assert!(!db_path.exists());
        std::fs::remove_dir_all(&dir).expect("remove inventory fixture");
    }

    #[test]
    fn an_unreadable_database_is_an_error_not_an_empty_inventory() {
        for name in ["genomics_reference.db", "user_genome.db"] {
            let dir = fixture_dir("unreadable");
            std::fs::write(dir.join(name), vec![b'x'; 4096]).expect("write a damaged database");
            let result = build_inventory(&dir, &dir.join("user_genome.db"));
            assert!(result.is_err(), "{name} must not read as nothing installed");
            std::fs::remove_dir_all(&dir).expect("remove inventory fixture");
        }
    }

    #[test]
    fn inventory_marker_is_serialized_only_for_the_inventory() {
        let dir = fixture_dir("json");
        let db_path = dir.join("user_genome.db");
        let inventory = serde_json::to_value(build_inventory(&dir, &db_path).expect("inventory"))
            .expect("json");
        assert_eq!(inventory["inventory_only"], serde_json::json!(true));
        assert!(inventory["remote_check"]["assets_checked"].is_number());

        let mut full = build_inventory(&dir, &db_path).expect("inventory");
        full.inventory_only = false;
        let full = serde_json::to_value(full).expect("json");
        assert!(full.get("inventory_only").is_none(), "existing shape is unchanged");
        std::fs::remove_dir_all(&dir).expect("remove inventory fixture");
    }
}
