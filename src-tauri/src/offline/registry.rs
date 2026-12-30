// ./src-tauri/src/offline/registry.rs
use super::download::RemoteHead;
use super::manifest::OfflineAssetId;
use rusqlite::{Connection, OptionalExtension, params};
use std::path::{Path, PathBuf};
use std::time::Duration;

#[derive(Debug, Clone, Default)]
pub struct RegistryRow {
    pub remote_etag: Option<String>,
    pub remote_last_modified: Option<String>,
    pub remote_content_length: Option<i64>,
    pub local_bytes: i64,
    pub version_label: Option<String>,
    pub synced_at: i64,
    pub update_available: bool,
    pub local_sha256: Option<String>,
    pub checked_etag: Option<String>,
    pub checked_last_modified: Option<String>,
    pub checked_content_filename: Option<String>,
    pub checked_at: Option<i64>,
    pub previous_row_count: Option<i64>,
    pub previous_version_label: Option<String>,
    pub source_changed_at: Option<i64>,
    pub downloaded_at: Option<i64>,
    pub indexed_at: Option<i64>,
    /// Row count recorded when this asset's own import finished (0 until then, and reset to 0
    /// by a fresh download until the next import).
    pub row_count: i64,
}

/// A table that was never created holds nothing: that is an answer. Every other error (busy, locked, unreadable,
/// damaged) means the answer is unknown and must not be read as "nothing there".
fn is_missing_table(error: &rusqlite::Error) -> bool {
    error.to_string().contains("no such table")
}

/// The registry row of one asset, `None` when nothing is recorded. For callers that can do without the row;
/// status checks use [`try_read_registry`], so a busy database never reads as "not installed".
pub fn read_registry(conn: &Connection, asset_id: &str) -> Option<RegistryRow> {
    try_read_registry(conn, asset_id).ok().flatten()
}

/// [`read_registry`] that reports a read failure instead of hiding it.
pub fn try_read_registry(
    conn: &Connection,
    asset_id: &str,
) -> rusqlite::Result<Option<RegistryRow>> {
    let row = conn.query_row(
        "SELECT remote_etag, remote_last_modified, remote_content_length, local_bytes,
                version_label, synced_at, update_available, local_sha256,
                checked_etag, checked_last_modified, checked_content_filename, checked_at,
                previous_row_count, previous_version_label, source_changed_at,
                downloaded_at, indexed_at, row_count
         FROM offline_asset_registry WHERE asset_id = ?",
        params![asset_id],
        |row| {
            Ok(RegistryRow {
                remote_etag: row.get(0)?,
                remote_last_modified: row.get(1)?,
                remote_content_length: row.get(2)?,
                local_bytes: row.get(3)?,
                version_label: row.get(4)?,
                synced_at: row.get(5)?,
                update_available: row.get::<_, i64>(6)? != 0,
                local_sha256: row.get(7)?,
                checked_etag: row.get(8)?,
                checked_last_modified: row.get(9)?,
                checked_content_filename: row.get(10)?,
                checked_at: row.get(11)?,
                previous_row_count: row.get(12)?,
                previous_version_label: row.get(13)?,
                source_changed_at: row.get(14)?,
                downloaded_at: row.get(15)?,
                indexed_at: row.get(16)?,
                row_count: row.get::<_, Option<i64>>(17)?.unwrap_or(0),
            })
        },
    )
    .optional();
    match row {
        Err(error) if is_missing_table(&error) => Ok(None),
        other => other,
    }
}

/// The custom download folder saved in the app database. `Ok(None)` when none is set (or the database does not
/// exist yet, which this never creates); an error means it could not be read, so no file may be reported as absent.
pub fn read_custom_download_dir(db_path: &Path) -> rusqlite::Result<Option<PathBuf>> {
    if !db_path.is_file() {
        return Ok(None);
    }
    let conn = Connection::open_with_flags(
        db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?;
    conn.busy_timeout(Duration::from_secs(2))?;
    let value = conn
        .query_row(
            "SELECT value FROM app_metadata WHERE key = 'custom_download_dir'",
            [],
            |row| row.get::<_, String>(0),
        )
        .optional();
    match value {
        Ok(value) => Ok(value
            .map(|text| text.trim().to_string())
            .filter(|text| !text.is_empty())
            .map(PathBuf::from)),
        Err(error) if is_missing_table(&error) => Ok(None),
        Err(error) => Err(error),
    }
}

#[allow(clippy::too_many_arguments)]
pub fn upsert_registry(
    conn: &Connection,
    asset_id: OfflineAssetId,
    tier: u8,
    local_path: &Path,
    source_url: &str,
    head: Option<&RemoteHead>,
    local_bytes: u64,
    local_sha256: Option<&str>,
    row_count: u64,
    version_label: Option<&str>,
    update_available: bool,
) -> Result<(), String> {
    let now = crate::research::util::unix_now();
    let previous = read_registry(conn, asset_id.as_str());
    let source_changed = previous.as_ref().is_some_and(|old| {
        let hash_changed = local_sha256
            .zip(old.local_sha256.as_deref())
            .is_some_and(|(new, old_hash)| new != old_hash);
        let hash_missing = local_sha256.is_none() || old.local_sha256.is_none();
        let label_changed = version_label
            .zip(old.version_label.as_deref())
            .is_some_and(|(new, old_label)| new != old_label);
        hash_changed || (hash_missing && label_changed)
    });
    if source_changed {
        conn.execute(
            "UPDATE reference.offline_asset_registry
             SET previous_row_count = row_count,
                 previous_version_label = version_label,
                 source_changed_at = ?
             WHERE asset_id = ?",
            params![now, asset_id.as_str()],
        )
        .map_err(|e| e.to_string())?;
    }
    let etag = head.and_then(|h| h.etag.as_deref());
    let lm = head.and_then(|h| h.last_modified.as_deref());
    let clen = head.and_then(|h| h.content_length.map(|n| n as i64));
    // When head is absent (import-only re-sync), keep any previously probed remote size.
    let existing_clen = if clen.is_none() {
        read_registry(conn, asset_id.as_str()).and_then(|r| r.remote_content_length)
    } else {
        None
    };
    let clen = clen.or(existing_clen);
    let downloaded_at = head.map(|_| now);
    let indexed_at = (head.is_none() && row_count > 0 && is_catalog_index(asset_id)).then_some(now);
    conn.execute(
        "INSERT INTO reference.offline_asset_registry (
            asset_id, tier, local_path, source_url, remote_etag, remote_last_modified,
            remote_content_length, local_sha256, local_bytes, row_count, version_label,
            synced_at, update_available, downloaded_at, indexed_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(asset_id) DO UPDATE SET
            tier = excluded.tier,
            local_path = excluded.local_path,
            source_url = excluded.source_url,
            remote_etag = COALESCE(excluded.remote_etag, reference.offline_asset_registry.remote_etag),
            remote_last_modified = COALESCE(excluded.remote_last_modified, reference.offline_asset_registry.remote_last_modified),
            remote_content_length = COALESCE(excluded.remote_content_length, reference.offline_asset_registry.remote_content_length),
            local_sha256 = excluded.local_sha256,
            local_bytes = excluded.local_bytes,
            row_count = excluded.row_count,
            version_label = COALESCE(excluded.version_label, reference.offline_asset_registry.version_label),
            synced_at = excluded.synced_at,
            update_available = excluded.update_available,
            downloaded_at = COALESCE(excluded.downloaded_at, reference.offline_asset_registry.downloaded_at),
            indexed_at = COALESCE(excluded.indexed_at, reference.offline_asset_registry.indexed_at)",
        params![
            asset_id.as_str(),
            tier as i64,
            local_path.to_string_lossy().to_string(),
            source_url,
            etag,
            lm,
            clen,
            local_sha256,
            local_bytes as i64,
            row_count as i64,
            version_label,
            now,
            if update_available { 1 } else { 0 },
            downloaded_at,
            indexed_at,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// True when a newer file was downloaded than the one the installed database was built from.
/// The database keeps working; the next run imports the file without downloading it again.
pub fn import_pending(asset_id: OfflineAssetId, registry: Option<&RegistryRow>) -> bool {
    catalog_table_for(asset_id).is_some()
        && registry.is_some_and(|row| {
            row.indexed_at
                .zip(row.downloaded_at)
                .is_some_and(|(indexed, downloaded)| downloaded > indexed)
        })
}

fn is_catalog_index(asset_id: OfflineAssetId) -> bool {
    matches!(
        asset_id,
        OfflineAssetId::GwasCatalog
            | OfflineAssetId::ClinvarVariantSummary
            | OfflineAssetId::ClinvarSubmissionSummary
            | OfflineAssetId::PharmgkbClinicalVariants
            | OfflineAssetId::PharmgkbGenes
            | OfflineAssetId::ClingenGeneValidity
            | OfflineAssetId::ManeSelectSummary
            | OfflineAssetId::DbsnpMergedJson
            | OfflineAssetId::DbsnpWithdrawnJson
            | OfflineAssetId::Tier2VariantLocus
    )
}

pub fn record_remote_probe(
    conn: &Connection,
    asset_id: &str,
    available: bool,
    head: &RemoteHead,
) -> Result<(), String> {
    conn.execute(
        "UPDATE reference.offline_asset_registry
         SET update_available = ?, checked_etag = ?, checked_last_modified = ?,
             checked_content_filename = ?, checked_at = ?
         WHERE asset_id = ?",
        params![
            if available { 1 } else { 0 },
            head.etag.as_deref(),
            head.last_modified.as_deref(),
            head.content_filename.as_deref(),
            crate::research::util::unix_now(),
            asset_id,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// One finished remote probe, ready to be saved.
pub struct ProbeWrite {
    pub asset_id: OfflineAssetId,
    pub tier: u8,
    pub url: String,
    pub content_length: Option<u64>,
    /// `Some((update_available, head))` for an installed-revision probe. `None` for a
    /// size-only lookup of an asset that is not installed.
    pub revision: Option<(bool, RemoteHead)>,
}

/// Save every finished probe in ONE transaction after the network phase.
///
/// Only sources that answered are written, so a source that failed keeps its previous
/// `update_available` and `checked_at`. Nothing here clears flags in advance.
pub fn record_remote_probes(conn: &Connection, writes: &[ProbeWrite]) -> Result<(), String> {
    if writes.is_empty() {
        return Ok(());
    }
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    for write in writes {
        if let Some(len) = write.content_length.filter(|n| *n > 0) {
            store_remote_content_length(&tx, write.asset_id, write.tier, &write.url, len)?;
        }
        if let Some((available, head)) = &write.revision {
            record_remote_probe(&tx, write.asset_id.as_str(), *available, head)?;
        }
    }
    tx.commit().map_err(|e| e.to_string())
}

/// Persist a remote Content-Length probe without marking the asset synced.
pub fn store_remote_content_length(
    conn: &Connection,
    asset_id: OfflineAssetId,
    tier: u8,
    source_url: &str,
    content_length: u64,
) -> Result<(), String> {
    let now = crate::research::util::unix_now();
    conn.execute(
        "INSERT INTO reference.offline_asset_registry (
            asset_id, tier, local_path, source_url, remote_content_length,
            local_bytes, row_count, synced_at, update_available
         ) VALUES (?, ?, '', ?, ?, 0, 0, ?, 0)
         ON CONFLICT(asset_id) DO UPDATE SET
            remote_content_length = excluded.remote_content_length,
            source_url = excluded.source_url,
            tier = excluded.tier",
        params![
            asset_id.as_str(),
            tier as i64,
            source_url,
            content_length as i64,
            now,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Catalog table that holds an asset's rows, as `(schema, table)`. `None` for file-only and
/// derived assets. dbSNP merged and withdrawn share ONE table (`rsid_aliases`).
pub fn catalog_table_for(asset_id: OfflineAssetId) -> Option<(&'static str, &'static str)> {
    match asset_id {
        OfflineAssetId::GwasCatalog => Some(("gwas", "gwas_reference")),
        OfflineAssetId::ClinvarVariantSummary => Some(("clinvar", "clinvar_reference")),
        OfflineAssetId::ClinvarSubmissionSummary => {
            Some(("clinvar_submissions", "clinvar_submissions"))
        }
        OfflineAssetId::PharmgkbClinicalVariants => Some(("pharmgkb", "pharmgkb_clinical_variants")),
        OfflineAssetId::PharmgkbGenes => Some(("pharmgkb", "pharmgkb_genes")),
        OfflineAssetId::ClingenGeneValidity => Some(("clingen", "clingen_gene_validity")),
        OfflineAssetId::ManeSelectSummary => Some(("mane", "mane_transcripts")),
        OfflineAssetId::DbsnpMergedJson | OfflineAssetId::DbsnpWithdrawnJson => {
            Some(("dbsnp", "rsid_aliases"))
        }
        OfflineAssetId::LiftoverChain
        | OfflineAssetId::GnomadIndexManifest
        | OfflineAssetId::Tier2VariantLocus => None,
    }
}

/// Sidecar database file that holds an asset's catalog table, for the inventory (which
/// checks file metadata instead of opening the database).
pub fn catalog_sidecar_file(asset_id: OfflineAssetId) -> Option<&'static str> {
    match asset_id {
        OfflineAssetId::GwasCatalog => Some("gwas.db"),
        OfflineAssetId::ClinvarVariantSummary => Some("clinvar.db"),
        OfflineAssetId::ClinvarSubmissionSummary => Some("clinvar_submissions.db"),
        OfflineAssetId::PharmgkbClinicalVariants | OfflineAssetId::PharmgkbGenes => {
            Some("pharmgkb.db")
        }
        OfflineAssetId::ClingenGeneValidity => Some("clingen.db"),
        OfflineAssetId::ManeSelectSummary => Some("mane.db"),
        OfflineAssetId::DbsnpMergedJson | OfflineAssetId::DbsnpWithdrawnJson => Some("dbsnp.db"),
        _ => None,
    }
}

/// True for assets whose rows live in a table another asset also fills. Such an asset is
/// "indexed" only once its OWN import is recorded.
fn shares_catalog_table(asset_id: OfflineAssetId) -> bool {
    matches!(
        asset_id,
        OfflineAssetId::DbsnpMergedJson | OfflineAssetId::DbsnpWithdrawnJson
    )
}

fn qualified_catalog_table(conn: &Connection, schema: &str, table: &str) -> String {
    if super::schema::schema_attached(conn, schema) {
        format!("{schema}.{table}")
    } else {
        format!("reference.{table}")
    }
}

/// Constant-time "does this table have any row" (reads at most one row).
pub fn table_has_rows(conn: &Connection, qualified_table: &str) -> bool {
    try_table_has_rows(conn, qualified_table).unwrap_or(false)
}

/// [`table_has_rows`] that reports a read failure. A table that does not exist has no rows.
pub fn try_table_has_rows(conn: &Connection, qualified_table: &str) -> rusqlite::Result<bool> {
    let found = conn.query_row(
        &format!("SELECT EXISTS(SELECT 1 FROM {qualified_table} LIMIT 1)"),
        [],
        |row| row.get::<_, bool>(0),
    );
    match found {
        Err(error) if is_missing_table(&error) => Ok(false),
        other => other,
    }
}

/// Highest row id of a table: a B-tree edge lookup (no scan). Equals the row count for
/// tables that are only ever appended to, and is an upper bound otherwise. Tables without a
/// rowid read as 0.
pub fn table_max_rowid(conn: &Connection, qualified_table: &str) -> u64 {
    conn.query_row(
        &format!("SELECT COALESCE(MAX(rowid), 0) FROM {qualified_table}"),
        [],
        |row| row.get::<_, i64>(0),
    )
    .unwrap_or(0)
    .max(0) as u64
}

/// Row count shown by the status check. Never scans a table.
///
/// The number comes from the registry (`row_count` recorded at import). A catalog table that
/// has no rows at all reads as 0 even if the registry remembers a count (database deleted or
/// emptied), via a constant-time `EXISTS`. The frontend only relies on `row_count > 0` meaning
/// "indexed", so a fresh download that reset the registry count to 0 over an intact index
/// falls back to the table's highest row id. dbSNP merged and withdrawn share one table, so
/// each counts as indexed only once its own import is recorded in the registry.
pub fn indexed_row_count(
    conn: &Connection,
    asset_id: OfflineAssetId,
    registry: Option<&RegistryRow>,
) -> u64 {
    let recorded = registry.map_or(0, |row| row.row_count.max(0) as u64);
    match asset_id {
        // Locus rows live in private profile databases, which a reference status check never opens.
        OfflineAssetId::Tier2VariantLocus => recorded,
        OfflineAssetId::LiftoverChain => u64::from(registry.is_some_and(|r| r.local_bytes > 0)),
        OfflineAssetId::GnomadIndexManifest => u64::from(registry.is_some()),
        _ => {
            let Some((schema, table)) = catalog_table_for(asset_id) else {
                return recorded;
            };
            let qualified = qualified_catalog_table(conn, schema, table);
            if !table_has_rows(conn, &qualified) {
                return 0;
            }
            let own_import = registry.is_some_and(|r| r.indexed_at.is_some());
            if shares_catalog_table(asset_id) && !own_import {
                return 0;
            }
            if recorded > 0 {
                return recorded;
            }
            table_max_rowid(conn, &qualified).max(1)
        }
    }
}

/// [`indexed_row_count`] for a status read that may fail: `None` when the registry or the catalog could not be
/// read, including a catalog file that is on disk in `sidecar_dir` but is not attached.
pub fn try_indexed_row_count(
    conn: &Connection,
    asset_id: OfflineAssetId,
    sidecar_dir: &Path,
) -> Option<u64> {
    let registry = try_read_registry(conn, asset_id.as_str()).ok()?;
    if let Some((schema, table)) = catalog_table_for(asset_id) {
        if super::schema::schema_attached(conn, schema) {
            try_table_has_rows(conn, &format!("{schema}.{table}")).ok()?;
        } else if catalog_sidecar_file(asset_id)
            .is_some_and(|file| sidecar_dir.join(file).is_file())
        {
            return None;
        }
    }
    Some(indexed_row_count(conn, asset_id, registry.as_ref()))
}

/// Inventory variant of [`indexed_row_count`]: no database is opened, so the sidecar file's
/// presence stands in for the `EXISTS` check.
pub fn inventory_row_count(
    asset_id: OfflineAssetId,
    registry: Option<&RegistryRow>,
    sidecar_present: bool,
) -> u64 {
    let recorded = registry.map_or(0, |row| row.row_count.max(0) as u64);
    match asset_id {
        OfflineAssetId::Tier2VariantLocus => recorded,
        OfflineAssetId::LiftoverChain => u64::from(registry.is_some_and(|r| r.local_bytes > 0)),
        OfflineAssetId::GnomadIndexManifest => u64::from(registry.is_some()),
        _ => {
            if catalog_table_for(asset_id).is_some()
                && (!sidecar_present
                    || (shares_catalog_table(asset_id)
                        && registry.is_none_or(|r| r.indexed_at.is_none())))
            {
                return 0;
            }
            recorded
        }
    }
}

/// Full table count. Scans the table: only the import path may call this (once per import),
/// never a status check.
pub fn row_count_for_asset(conn: &Connection, asset_id: OfflineAssetId) -> u64 {
    if let Some((schema, table)) = catalog_table_for(asset_id) {
        return super::schema::table_count(conn, &qualified_catalog_table(conn, schema, table));
    }
    match asset_id {
        OfflineAssetId::Tier2VariantLocus => {
            // Locus rows live in per-sample DBs; prefer last synced registry count.
            conn.query_row(
                "SELECT COALESCE(row_count, 0) FROM offline_asset_registry WHERE asset_id = ?",
                params![asset_id.as_str()],
                |row| row.get::<_, i64>(0),
            )
            .or_else(|_| {
                conn.query_row(
                    "SELECT COALESCE(row_count, 0) FROM reference.offline_asset_registry WHERE asset_id = ?",
                    params![asset_id.as_str()],
                    |row| row.get::<_, i64>(0),
                )
            })
            .unwrap_or(0) as u64
        }
        OfflineAssetId::LiftoverChain => u64::from(
            read_registry(conn, asset_id.as_str()).is_some_and(|r| r.local_bytes > 0),
        ),
        OfflineAssetId::GnomadIndexManifest => {
            u64::from(read_registry(conn, asset_id.as_str()).is_some())
        }
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    #[test]
    fn successful_download_metadata_clears_previous_update_flag() {
        let conn = Connection::open_in_memory().expect("open registry test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS reference", [])
            .expect("attach reference test database");
        crate::offline::schema::migrate_offline_schema(&conn)
            .expect("create offline registry schema");
        let old_head = RemoteHead {
            content_length: Some(100),
            etag: Some("\"old\"".into()),
            last_modified: Some("Sat, 11 Jul 2026 00:00:00 GMT".into()),
            content_filename: Some("catalog-old.tsv".into()),
        };
        let new_head = RemoteHead {
            content_length: Some(120),
            etag: Some("\"new\"".into()),
            last_modified: Some("Sun, 12 Jul 2026 00:00:00 GMT".into()),
            content_filename: Some("catalog-new.tsv".into()),
        };

        upsert_registry(
            &conn,
            OfflineAssetId::GwasCatalog,
            0,
            Path::new("catalog.tsv"),
            "https://example.invalid/catalog.tsv",
            Some(&old_head),
            100,
            None,
            10,
            Some("catalog-old.tsv"),
            true,
        )
        .expect("seed an update flag");
        upsert_registry(
            &conn,
            OfflineAssetId::GwasCatalog,
            0,
            Path::new("catalog.tsv"),
            "https://example.invalid/catalog.tsv",
            Some(&new_head),
            120,
            None,
            20,
            Some("catalog-new.tsv"),
            false,
        )
        .expect("record the successful download");

        let registry = read_registry(&conn, "gwas_catalog").expect("read updated registry");
        assert!(!registry.update_available);
        assert_eq!(registry.remote_etag.as_deref(), Some("\"new\""));
        assert_eq!(registry.local_bytes, 120);
    }

    #[test]
    fn download_and_index_timestamps_are_tracked_separately() {
        let conn = Connection::open_in_memory().expect("open registry test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS reference", [])
            .expect("attach reference test database");
        crate::offline::schema::migrate_offline_schema(&conn)
            .expect("create offline registry schema");
        let head = RemoteHead {
            content_length: Some(100),
            etag: Some("\"fixture\"".into()),
            last_modified: Some("Mon, 02 Nov 2026 00:00:00 GMT".into()),
            content_filename: Some("clinicalVariants.zip".into()),
        };

        upsert_registry(
            &conn,
            OfflineAssetId::PharmgkbClinicalVariants,
            1,
            Path::new("clinicalVariants.zip"),
            "https://example.invalid/clinicalVariants.zip",
            Some(&head),
            100,
            Some("fixture-hash"),
            0,
            Some("clinicalVariants.zip"),
            false,
        )
        .expect("record completed source download");
        let downloaded = read_registry(&conn, "pharmgkb_clinical_variants")
            .expect("read downloaded source status");
        let downloaded_at = downloaded.downloaded_at;
        assert!(downloaded_at.is_some());
        assert_eq!(downloaded.indexed_at, None);

        upsert_registry(
            &conn,
            OfflineAssetId::PharmgkbClinicalVariants,
            1,
            Path::new("clinicalVariants.zip"),
            "https://example.invalid/clinicalVariants.zip",
            None,
            100,
            Some("fixture-hash"),
            5,
            None,
            false,
        )
        .expect("record completed index import");
        let indexed =
            read_registry(&conn, "pharmgkb_clinical_variants").expect("read indexed source status");
        assert_eq!(indexed.downloaded_at, downloaded_at);
        assert!(indexed.indexed_at.is_some());
    }

    #[test]
    fn changed_source_remembers_previous_row_total_and_revision_label() {
        let conn = Connection::open_in_memory().expect("open registry test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS reference", [])
            .expect("attach reference test database");
        crate::offline::schema::migrate_offline_schema(&conn)
            .expect("create offline registry schema");
        let old_head = RemoteHead {
            content_length: Some(100),
            etag: Some("\"old\"".into()),
            last_modified: None,
            content_filename: Some("clinicalVariants-old.zip".into()),
        };
        let new_head = RemoteHead {
            content_length: Some(120),
            etag: Some("\"new\"".into()),
            last_modified: None,
            content_filename: Some("clinicalVariants-new.zip".into()),
        };
        upsert_registry(
            &conn,
            OfflineAssetId::PharmgkbClinicalVariants,
            1,
            Path::new("clinicalVariants.zip"),
            "https://example.invalid/clinicalVariants.zip",
            Some(&old_head),
            100,
            Some("old-hash"),
            12,
            Some("clinicalVariants-old.zip"),
            false,
        )
        .expect("seed old source metadata");
        upsert_registry(
            &conn,
            OfflineAssetId::PharmgkbClinicalVariants,
            1,
            Path::new("clinicalVariants.zip"),
            "https://example.invalid/clinicalVariants.zip",
            Some(&new_head),
            120,
            Some("new-hash"),
            0,
            Some("clinicalVariants-new.zip"),
            false,
        )
        .expect("record changed source metadata");

        let row =
            read_registry(&conn, "pharmgkb_clinical_variants").expect("read changed source status");
        assert_eq!(row.previous_row_count, Some(12));
        assert_eq!(
            row.previous_version_label.as_deref(),
            Some("clinicalVariants-old.zip")
        );
        assert!(row.source_changed_at.is_some());
    }

    #[test]
    fn counts_attached_clingen_rows_without_relying_on_a_temp_view() {
        let conn = Connection::open_in_memory().expect("open test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS clingen", [])
            .expect("attach ClinGen test database");
        conn.execute(
            "CREATE TABLE clingen.clingen_gene_validity (gene_symbol TEXT, disease_label TEXT)",
            [],
        )
        .expect("create ClinGen test table");
        conn.execute(
            "INSERT INTO clingen.clingen_gene_validity (gene_symbol, disease_label) VALUES ('TEST', 'Test condition')",
            [],
        )
        .expect("insert ClinGen test row");

        assert_eq!(
            row_count_for_asset(&conn, OfflineAssetId::ClingenGeneValidity),
            1
        );
    }

    #[test]
    fn counts_attached_gwas_rows_without_relying_on_a_temp_view() {
        let conn = Connection::open_in_memory().expect("open test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS gwas", [])
            .expect("attach GWAS test database");
        conn.execute(
            "CREATE TABLE gwas.gwas_reference (rsid TEXT PRIMARY KEY)",
            [],
        )
        .expect("create GWAS test table");
        conn.execute(
            "INSERT INTO gwas.gwas_reference (rsid) VALUES ('rs-test')",
            [],
        )
        .expect("insert GWAS test row");

        assert_eq!(row_count_for_asset(&conn, OfflineAssetId::GwasCatalog), 1);
    }

    fn registry_with_dbsnp() -> Connection {
        let conn = Connection::open_in_memory().expect("open registry test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS reference", [])
            .expect("attach reference test database");
        conn.execute("ATTACH DATABASE ':memory:' AS dbsnp", [])
            .expect("attach dbSNP test database");
        crate::offline::schema::migrate_offline_schema(&conn)
            .expect("create offline registry schema");
        conn.execute_batch(
            // The schema migration above already creates dbsnp.rsid_aliases.
            "INSERT INTO dbsnp.rsid_aliases (rsid, merged_into, withdrawn) VALUES ('rs1', 'rs2', 0);
             INSERT INTO dbsnp.rsid_aliases (rsid, merged_into, withdrawn) VALUES ('rs3', NULL, 0);",
        )
        .expect("seed dbSNP rows");
        conn
    }

    fn seed_import(conn: &Connection, id: OfflineAssetId, rows: u64) {
        let head = RemoteHead::default();
        upsert_registry(
            conn,
            id,
            2,
            Path::new("fixture.json.bz2"),
            "https://example.invalid/fixture.json.bz2",
            Some(&head),
            10,
            None,
            0,
            None,
            false,
        )
        .expect("record the download");
        upsert_registry(
            conn,
            id,
            2,
            Path::new("fixture.json.bz2"),
            "https://example.invalid/fixture.json.bz2",
            None,
            10,
            None,
            rows,
            None,
            false,
        )
        .expect("record the import");
    }

    #[test]
    fn dbsnp_merged_and_withdrawn_are_indexed_independently() {
        let conn = registry_with_dbsnp();
        // The shared table has rows, but neither asset has been imported yet.
        for id in [OfflineAssetId::DbsnpMergedJson, OfflineAssetId::DbsnpWithdrawnJson] {
            let reg = read_registry(&conn, id.as_str());
            assert_eq!(indexed_row_count(&conn, id, reg.as_ref()), 0);
        }

        // Only the merged import ran: the withdrawn asset must still read as not indexed.
        seed_import(&conn, OfflineAssetId::DbsnpMergedJson, 2);
        let merged = read_registry(&conn, "dbsnp_merged_json");
        let withdrawn = read_registry(&conn, "dbsnp_withdrawn_json");
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::DbsnpMergedJson, merged.as_ref()),
            2
        );
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::DbsnpWithdrawnJson, withdrawn.as_ref()),
            0
        );
        assert!(merged.is_some_and(|row| row.indexed_at.is_some()));

        // The withdrawn download alone does not index it either.
        let head = RemoteHead::default();
        upsert_registry(
            &conn,
            OfflineAssetId::DbsnpWithdrawnJson,
            2,
            Path::new("withdrawn.json.bz2"),
            "https://example.invalid/withdrawn.json.bz2",
            Some(&head),
            10,
            None,
            0,
            None,
            false,
        )
        .expect("record the withdrawn download");
        let withdrawn = read_registry(&conn, "dbsnp_withdrawn_json");
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::DbsnpWithdrawnJson, withdrawn.as_ref()),
            0
        );

        // Its own import makes it indexed.
        seed_import(&conn, OfflineAssetId::DbsnpWithdrawnJson, 3);
        let withdrawn = read_registry(&conn, "dbsnp_withdrawn_json");
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::DbsnpWithdrawnJson, withdrawn.as_ref()),
            3
        );
    }

    #[test]
    fn indexed_count_uses_the_registry_and_reads_an_emptied_table_as_zero() {
        let conn = registry_with_dbsnp();
        seed_import(&conn, OfflineAssetId::DbsnpMergedJson, 500);
        let reg = read_registry(&conn, "dbsnp_merged_json");
        // The registry number is shown without counting the table (which has only 2 rows).
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::DbsnpMergedJson, reg.as_ref()),
            500
        );
        conn.execute("DELETE FROM dbsnp.rsid_aliases", [])
            .expect("empty the table");
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::DbsnpMergedJson, reg.as_ref()),
            0
        );
    }

    #[test]
    fn a_new_download_over_an_intact_index_still_reads_as_indexed() {
        let conn = registry_with_dbsnp();
        seed_import(&conn, OfflineAssetId::DbsnpMergedJson, 2);
        // A re-download resets the registry row count to 0 but keeps indexed_at.
        let head = RemoteHead::default();
        upsert_registry(
            &conn,
            OfflineAssetId::DbsnpMergedJson,
            2,
            Path::new("fixture.json.bz2"),
            "https://example.invalid/fixture.json.bz2",
            Some(&head),
            10,
            None,
            0,
            None,
            false,
        )
        .expect("record the re-download");
        let reg = read_registry(&conn, "dbsnp_merged_json");
        assert_eq!(reg.as_ref().map(|r| r.row_count), Some(0));
        assert!(reg.as_ref().is_some_and(|r| r.indexed_at.is_some()));
        // Highest row id of the two seeded rows.
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::DbsnpMergedJson, reg.as_ref()),
            2
        );
    }

    #[test]
    fn locus_count_comes_from_the_registry_only() {
        let conn = Connection::open_in_memory().expect("open registry test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS reference", [])
            .expect("attach reference test database");
        crate::offline::schema::migrate_offline_schema(&conn)
            .expect("create offline registry schema");
        assert_eq!(indexed_row_count(&conn, OfflineAssetId::Tier2VariantLocus, None), 0);
        upsert_registry(
            &conn,
            OfflineAssetId::Tier2VariantLocus,
            2,
            Path::new("variant_locus.meta"),
            "derived",
            None,
            0,
            None,
            42,
            None,
            false,
        )
        .expect("record the locus build");
        let reg = read_registry(&conn, "tier2_variant_locus");
        assert_eq!(
            indexed_row_count(&conn, OfflineAssetId::Tier2VariantLocus, reg.as_ref()),
            42
        );
    }

    #[test]
    fn probe_writes_touch_only_sources_that_answered() {
        let conn = Connection::open_in_memory().expect("open registry test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS reference", [])
            .expect("attach reference test database");
        crate::offline::schema::migrate_offline_schema(&conn)
            .expect("create offline registry schema");
        let old = RemoteHead {
            content_length: Some(100),
            etag: Some("\"old\"".into()),
            last_modified: Some("Sat, 11 Jul 2026 00:00:00 GMT".into()),
            content_filename: None,
        };
        for id in [OfflineAssetId::GwasCatalog, OfflineAssetId::ClinvarVariantSummary] {
            upsert_registry(
                &conn,
                id,
                0,
                Path::new("fixture.tsv"),
                "https://example.invalid/fixture.tsv",
                Some(&old),
                100,
                None,
                10,
                None,
                true,
            )
            .expect("seed a registry row with an update flag");
        }
        conn.execute(
            "UPDATE reference.offline_asset_registry SET checked_at = 111",
            [],
        )
        .expect("seed an old check time");

        // ClinVar answered "no update"; GWAS is absent from the writes (its source failed).
        let answered = ProbeWrite {
            asset_id: OfflineAssetId::ClinvarVariantSummary,
            tier: 0,
            url: "https://example.invalid/fixture.tsv".into(),
            content_length: Some(120),
            revision: Some((false, old.clone())),
        };
        record_remote_probes(&conn, &[answered]).expect("save the answered probe");

        let gwas = read_registry(&conn, "gwas_catalog").expect("gwas row");
        assert!(gwas.update_available, "a failed source keeps its previous flag");
        assert_eq!(gwas.checked_at, Some(111));
        let clinvar = read_registry(&conn, "clinvar_variant_summary").expect("clinvar row");
        assert!(!clinvar.update_available);
        assert!(clinvar.checked_at.is_some_and(|t| t > 111));
        assert_eq!(clinvar.remote_content_length, Some(120));
    }

    #[test]
    fn a_missing_registry_table_is_empty_but_a_read_failure_is_unknown() {
        let conn = Connection::open_in_memory().expect("open test connection");
        assert!(matches!(try_read_registry(&conn, "gwas_catalog"), Ok(None)));
        assert!(matches!(try_table_has_rows(&conn, "no_such_table"), Ok(false)));
        // The table exists but cannot answer the query: that is not "nothing recorded".
        conn.execute("CREATE TABLE offline_asset_registry (asset_id TEXT)", [])
            .expect("create a registry without the expected columns");
        assert!(try_read_registry(&conn, "gwas_catalog").is_err());
        assert!(read_registry(&conn, "gwas_catalog").is_none());
    }

    #[test]
    fn size_only_probe_does_not_mark_an_asset_installed() {
        let conn = Connection::open_in_memory().expect("open registry test connection");
        conn.execute("ATTACH DATABASE ':memory:' AS reference", [])
            .expect("attach reference test database");
        crate::offline::schema::migrate_offline_schema(&conn)
            .expect("create offline registry schema");
        record_remote_probes(
            &conn,
            &[ProbeWrite {
                asset_id: OfflineAssetId::ManeSelectSummary,
                tier: 1,
                url: "https://example.invalid/mane.txt.gz".into(),
                content_length: Some(5_000),
                revision: None,
            }],
        )
        .expect("save a size-only probe");
        let reg = read_registry(&conn, "mane_select_summary").expect("mane row");
        assert_eq!(reg.remote_content_length, Some(5_000));
        assert_eq!(reg.local_bytes, 0);
        assert!(!reg.update_available);
        assert_eq!(reg.checked_at, None);
    }

    #[test]
    fn inventory_count_needs_the_sidecar_file_and_each_dbsnp_asset_own_import() {
        let merged = RegistryRow {
            row_count: 9,
            indexed_at: Some(1),
            ..RegistryRow::default()
        };
        let withdrawn = RegistryRow {
            row_count: 9,
            ..RegistryRow::default()
        };
        assert_eq!(
            inventory_row_count(OfflineAssetId::DbsnpMergedJson, Some(&merged), true),
            9
        );
        assert_eq!(
            inventory_row_count(OfflineAssetId::DbsnpMergedJson, Some(&merged), false),
            0
        );
        assert_eq!(
            inventory_row_count(OfflineAssetId::DbsnpWithdrawnJson, Some(&withdrawn), true),
            0
        );
        assert_eq!(inventory_row_count(OfflineAssetId::GwasCatalog, None, true), 0);
    }
}
