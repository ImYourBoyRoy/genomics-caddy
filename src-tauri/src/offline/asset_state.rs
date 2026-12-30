// ./src-tauri/src/offline/asset_state.rs
//! `offline:asset_state` events: one full snapshot of an asset after every stage
//! change of a sync run.
//!
//! A snapshot is built from the registry row the run already holds, the file on
//! disk (one `stat`) and the row count the importer itself reported. It never
//! reads a catalog table, so emitting one is cheap enough to do after every
//! stage change.

use super::manifest::OfflineAssetDef;
use super::registry::{RegistryRow, import_pending};
use serde::Serialize;
use std::path::Path;
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{AppHandle, Emitter};

/// Where an asset is in a sync run (the contract's `stage` values).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AssetStage {
    Queued,
    Downloading,
    Retrying,
    Downloaded,
    Indexing,
    Ready,
    Failed,
    Cancelled,
}

impl AssetStage {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Queued => "queued",
            Self::Downloading => "downloading",
            Self::Retrying => "retrying",
            Self::Downloaded => "downloaded",
            Self::Indexing => "indexing",
            Self::Ready => "ready",
            Self::Failed => "failed",
            Self::Cancelled => "cancelled",
        }
    }
}

/// Retry and failure details that ride along with some stages.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct StageDetail {
    pub attempt: Option<u32>,
    pub max_attempts: Option<u32>,
    pub retry_in_secs: Option<u32>,
    /// One of the contract's `error_kind` names (`TransferErrorKind::as_str()`
    /// or "other").
    pub error_kind: Option<&'static str>,
    pub message: Option<String>,
}

impl StageDetail {
    pub fn failure(kind: &'static str, message: impl Into<String>) -> Self {
        Self {
            error_kind: Some(kind),
            message: Some(message.into()),
            ..Self::default()
        }
    }
}

/// What the run knows about an asset when it reports a stage.
pub struct SnapshotInput<'a> {
    pub def: &'a OfflineAssetDef,
    pub stage: AssetStage,
    /// The registry row as the run last saw it (`None` before the first sync).
    pub registry: Option<&'a RegistryRow>,
    /// Row count the run holds: the registry's count at the start, replaced by
    /// the importer's own count when its import finishes.
    pub row_count: u64,
    pub local_present: bool,
    pub local_bytes: u64,
    pub detail: StageDetail,
}

/// The payload of `offline:asset_state` (contract field names).
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct AssetStateSnapshot {
    pub asset_id: String,
    pub seq: u64,
    pub stage: &'static str,
    pub local_present: bool,
    pub local_bytes: u64,
    pub remote_bytes: Option<u64>,
    pub row_count: u64,
    pub indexed: bool,
    pub indexed_at: Option<i64>,
    pub import_pending: bool,
    pub version_label: Option<String>,
    pub update_available: bool,
    pub attempt: Option<u32>,
    pub max_attempts: Option<u32>,
    pub retry_in_secs: Option<u32>,
    pub error_kind: Option<&'static str>,
    pub message: Option<String>,
}

/// Build a snapshot (with `seq` 0; [`emit_asset_state`] assigns the real one).
pub fn build_snapshot(input: &SnapshotInput<'_>) -> AssetStateSnapshot {
    let registry = input.registry;
    // The installed database stays "indexed" while a newer file is downloaded and imported:
    // it keeps working until the new import replaces it.
    let indexed_at = registry.and_then(|row| row.indexed_at);
    AssetStateSnapshot {
        asset_id: input.def.id.as_str().to_string(),
        seq: 0,
        stage: input.stage.as_str(),
        local_present: input.local_present,
        local_bytes: input.local_bytes,
        remote_bytes: registry
            .and_then(|row| row.remote_content_length)
            .and_then(|bytes| u64::try_from(bytes).ok())
            .filter(|bytes| *bytes > 0),
        row_count: input.row_count,
        indexed: indexed_at.is_some(),
        indexed_at,
        import_pending: input.local_bytes > 0 && import_pending(input.def.id, registry),
        version_label: registry.and_then(|row| row.version_label.clone()),
        update_available: registry.is_some_and(|row| row.update_available),
        attempt: input.detail.attempt,
        max_attempts: input.detail.max_attempts,
        retry_in_secs: input.detail.retry_in_secs,
        error_kind: input.detail.error_kind,
        message: input.detail.message.clone(),
    }
}

/// Size of an asset's file on disk, from one `stat` (no reading).
pub fn local_file_facts(path: &Path) -> (bool, u64) {
    super::compress::resolve_local_asset_path(path)
        .and_then(|found| std::fs::metadata(found).ok())
        .map_or((false, 0), |meta| (true, meta.len()))
}

static NEXT_SEQ: AtomicU64 = AtomicU64::new(1);
/// Taken while a sequence number is assigned and the event is emitted, so two
/// tasks can never deliver sequence numbers out of order.
static EMIT_ORDER: Mutex<()> = Mutex::new(());

/// Next process-wide sequence number (starts at 1, never repeats).
pub fn next_seq() -> u64 {
    NEXT_SEQ.fetch_add(1, Ordering::SeqCst)
}

/// Assign the next `seq` and emit `offline:asset_state`. Without an app handle
/// (tests, MCP) only the sequence number is consumed.
pub fn emit_asset_state(app: Option<&AppHandle>, mut snapshot: AssetStateSnapshot) -> u64 {
    let _order = EMIT_ORDER
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    snapshot.seq = next_seq();
    let seq = snapshot.seq;
    if let Some(handle) = app {
        let _ = handle.emit("offline:asset_state", &snapshot);
    }
    seq
}

/// Map a transfer error kind name to the contract list, falling back to
/// `"other"` for anything unexpected.
pub fn known_error_kind(name: &str) -> &'static str {
    const KINDS: [&str; 11] = [
        "network",
        "timeout",
        "server",
        "rate_limited",
        "not_found",
        "refused",
        "disk_full",
        "checksum",
        "size_ceiling",
        "cancelled",
        "other",
    ];
    KINDS
        .iter()
        .find(|kind| **kind == name)
        .copied()
        .unwrap_or("other")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::offline::manifest::{OfflineAssetId, asset_def};

    fn def(id: OfflineAssetId) -> &'static OfflineAssetDef {
        asset_def(id).expect("asset definition")
    }

    fn registry() -> RegistryRow {
        RegistryRow {
            remote_content_length: Some(480_000_000),
            local_bytes: 12,
            version_label: Some("variant_summary.txt.gz".into()),
            update_available: true,
            indexed_at: Some(1_700_000_000),
            ..RegistryRow::default()
        }
    }

    #[test]
    fn a_snapshot_carries_every_contract_field() {
        let row = registry();
        let snapshot = build_snapshot(&SnapshotInput {
            def: def(OfflineAssetId::ClinvarVariantSummary),
            stage: AssetStage::Ready,
            registry: Some(&row),
            row_count: 3_000_000,
            local_present: true,
            local_bytes: 480_000_000,
            detail: StageDetail::default(),
        });
        let value = serde_json::to_value(&snapshot).expect("serialize");
        for key in [
            "asset_id",
            "seq",
            "stage",
            "local_present",
            "local_bytes",
            "remote_bytes",
            "row_count",
            "indexed",
            "indexed_at",
            "import_pending",
            "version_label",
            "update_available",
            "attempt",
            "max_attempts",
            "retry_in_secs",
            "error_kind",
            "message",
        ] {
            assert!(value.get(key).is_some(), "missing {key}");
        }
        assert_eq!(value["asset_id"], "clinvar_variant_summary");
        assert_eq!(value["stage"], "ready");
        assert_eq!(value["row_count"], 3_000_000);
        assert_eq!(value["remote_bytes"], 480_000_000);
        assert_eq!(value["indexed"], true);
        assert_eq!(value["indexed_at"], 1_700_000_000);
        assert_eq!(value["version_label"], "variant_summary.txt.gz");
        assert_eq!(value["update_available"], true);
        assert!(value["attempt"].is_null());
        assert!(value["error_kind"].is_null());
    }

    #[test]
    fn the_installed_database_stays_indexed_while_a_newer_file_is_imported() {
        let mut row = registry();
        row.downloaded_at = row.indexed_at.map(|at| at + 60);
        for stage in [
            AssetStage::Downloading,
            AssetStage::Downloaded,
            AssetStage::Indexing,
            AssetStage::Failed,
        ] {
            let snapshot = build_snapshot(&SnapshotInput {
                def: def(OfflineAssetId::ClinvarVariantSummary),
                stage,
                registry: Some(&row),
                row_count: 5,
                local_present: true,
                local_bytes: 1,
                detail: StageDetail::default(),
            });
            assert!(snapshot.indexed && snapshot.import_pending, "{stage:?}");
        }
        // With no registry row nothing is indexed and no remote size is known.
        let empty = build_snapshot(&SnapshotInput {
            def: def(OfflineAssetId::PharmgkbGenes),
            stage: AssetStage::Queued,
            registry: None,
            row_count: 0,
            local_present: false,
            local_bytes: 0,
            detail: StageDetail::default(),
        });
        assert!(!empty.indexed && empty.indexed_at.is_none() && empty.remote_bytes.is_none());
    }

    #[test]
    fn retry_and_failure_details_are_passed_through() {
        let retry = build_snapshot(&SnapshotInput {
            def: def(OfflineAssetId::GwasCatalog),
            stage: AssetStage::Retrying,
            registry: None,
            row_count: 0,
            local_present: false,
            local_bytes: 0,
            detail: StageDetail {
                attempt: Some(2),
                max_attempts: Some(5),
                retry_in_secs: Some(8),
                error_kind: Some("network"),
                message: Some("The connection dropped.".into()),
            },
        });
        assert_eq!(
            (retry.attempt, retry.max_attempts, retry.retry_in_secs),
            (Some(2), Some(5), Some(8))
        );
        assert_eq!(retry.error_kind, Some("network"));

        let failed = build_snapshot(&SnapshotInput {
            def: def(OfflineAssetId::GwasCatalog),
            stage: AssetStage::Failed,
            registry: None,
            row_count: 0,
            local_present: false,
            local_bytes: 0,
            detail: StageDetail::failure("disk_full", "Not enough space."),
        });
        assert_eq!(failed.stage, "failed");
        assert_eq!(failed.error_kind, Some("disk_full"));
    }

    #[test]
    fn remote_size_ignores_zero_and_negative_values() {
        let mut row = registry();
        row.remote_content_length = Some(0);
        let zero = build_snapshot(&SnapshotInput {
            def: def(OfflineAssetId::ManeSelectSummary),
            stage: AssetStage::Queued,
            registry: Some(&row),
            row_count: 0,
            local_present: false,
            local_bytes: 0,
            detail: StageDetail::default(),
        });
        assert_eq!(zero.remote_bytes, None);
        row.remote_content_length = Some(-4);
        let negative = build_snapshot(&SnapshotInput {
            def: def(OfflineAssetId::ManeSelectSummary),
            stage: AssetStage::Queued,
            registry: Some(&row),
            row_count: 0,
            local_present: false,
            local_bytes: 0,
            detail: StageDetail::default(),
        });
        assert_eq!(negative.remote_bytes, None);
    }

    #[test]
    fn local_file_facts_use_one_stat_and_report_absence() {
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_asset_state_{}_{}",
            std::process::id(),
            next_seq()
        ));
        std::fs::create_dir_all(&dir).expect("create fixture dir");
        let file = dir.join("catalog.csv");
        assert_eq!(local_file_facts(&file), (false, 0));
        std::fs::write(&file, b"12345").expect("write fixture");
        assert_eq!(local_file_facts(&file), (true, 5));
        std::fs::remove_dir_all(&dir).expect("remove fixture dir");
    }

    #[test]
    fn sequence_numbers_only_ever_increase_across_threads() {
        let handles: Vec<_> = (0..4)
            .map(|_| {
                std::thread::spawn(|| {
                    let mut seen = Vec::new();
                    for _ in 0..200 {
                        let snapshot = AssetStateSnapshot {
                            asset_id: "x".into(),
                            seq: 0,
                            stage: "queued",
                            local_present: false,
                            local_bytes: 0,
                            remote_bytes: None,
                            row_count: 0,
                            indexed: false,
                            indexed_at: None,
                            import_pending: false,
                            version_label: None,
                            update_available: false,
                            attempt: None,
                            max_attempts: None,
                            retry_in_secs: None,
                            error_kind: None,
                            message: None,
                        };
                        seen.push(emit_asset_state(None, snapshot));
                    }
                    seen
                })
            })
            .collect();
        let mut all: Vec<u64> = Vec::new();
        for handle in handles {
            let seen = handle.join().expect("emit thread");
            assert!(seen.windows(2).all(|pair| pair[0] < pair[1]));
            all.extend(seen);
        }
        all.sort_unstable();
        all.dedup();
        assert_eq!(all.len(), 800, "no sequence number may repeat");
    }

    #[test]
    fn unexpected_error_kinds_fall_back_to_other() {
        assert_eq!(known_error_kind("disk_full"), "disk_full");
        assert_eq!(known_error_kind("rate_limited"), "rate_limited");
        assert_eq!(known_error_kind("surprise"), "other");
    }
}
