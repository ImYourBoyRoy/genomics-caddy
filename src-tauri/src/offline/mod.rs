// ./src-tauri/src/offline/mod.rs
/*
Offline genomics reference layer (Tiers 0–2).
Downloads source files with size checks, tracks versions in SQLite, imports into local tables,
and serves lookups before live APIs during enrichment sweeps.
*/

pub mod commands;
pub mod compress;
pub mod discovery_export;
pub mod inventory;
pub mod lookup;
pub mod manifest;
pub mod schema;
pub mod storage;
pub mod transfer_control;

mod asset_state;
mod maintenance;
pub(crate) mod download;
pub(crate) mod import_clingen;
pub(crate) mod import_clinvar;
pub(crate) mod import_clinvar_submission;
mod import_dbsnp;
mod import_mane;
mod import_pharmgkb;
pub(crate) mod registry;
pub(crate) mod report_indexes;
mod scheduler;
mod sync;
pub mod tier2;
pub(crate) mod transfer;

pub use lookup::*;
pub use maintenance::OfflineMaintenanceResult;
pub use manifest::{OfflineAssetId, OfflineAssetStatus, OfflineTierStatus};
pub use sync::{
    OfflineIndexedSummary, OfflineRemoteCheckStatus, OfflineRuntimeArtifactStatus,
    OfflineSyncResult, OfflineUpdateCheck,
    build_tier2_for_sample, cancel_offline_import, check_offline_updates,
    liftover_chain_path, reference_work_in_progress, reset_offline_import_cancel, sync_all_missing,
    try_begin_reference_work,
    sync_offline_tier,
    sync_single_asset,
};
