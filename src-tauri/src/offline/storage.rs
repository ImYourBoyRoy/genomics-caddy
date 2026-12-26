// ./src-tauri/src/offline/storage.rs
//! Disk space for reference data: free-space lookup, the preflight and
//! per-download reservations a sync run uses, the storage report, and the
//! user-triggered cleanup of interrupted downloads.
//!
//! Nothing here deletes anything on its own. `cleanup_offline_partials` runs
//! only when the user presses it, touches only `*.part` and `*.part.meta` files
//! inside the known download folders, and never follows a symlink.

use super::compress::resolve_local_asset_path;
use super::manifest::{AssetKind, OfflineAssetDef, OfflineAssetId, all_assets, local_path};
use super::registry::{RegistryRow, read_registry};
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

// ---------------------------------------------------------------------------
// Free space
// ---------------------------------------------------------------------------

/// Nearest existing folder at or above `path` (the folder may not exist yet).
fn existing_ancestor(path: &Path) -> Option<&Path> {
    let mut current = path;
    loop {
        if current.exists() {
            return Some(current);
        }
        current = current.parent().filter(|parent| !parent.as_os_str().is_empty())?;
    }
}

#[cfg(unix)]
#[allow(clippy::unnecessary_cast)]
fn platform_available_bytes(path: &Path) -> Result<u64, String> {
    use std::os::unix::ffi::OsStrExt;
    let c_path = std::ffi::CString::new(path.as_os_str().as_bytes())
        .map_err(|_| "The folder path contains an invalid character.".to_string())?;
    // SAFETY: `statvfs` only writes into the zeroed struct we pass and reads the
    // NUL-terminated path, which stays alive for the call.
    let mut stat: libc::statvfs = unsafe { std::mem::zeroed() };
    let status = unsafe { libc::statvfs(c_path.as_ptr(), &raw mut stat) };
    if status != 0 {
        return Err(format!(
            "Could not read the free space: {}",
            std::io::Error::last_os_error()
        ));
    }
    // Blocks available to a normal user, times the fundamental block size.
    Ok((stat.f_bavail as u64).saturating_mul(stat.f_frsize as u64))
}

#[cfg(windows)]
fn platform_available_bytes(path: &Path) -> Result<u64, String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
    let wide: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut free_to_caller = 0u64;
    let mut total = 0u64;
    let mut total_free = 0u64;
    // SAFETY: `wide` is NUL-terminated and outlives the call; the three out
    // pointers reference live `u64`s.
    let ok = unsafe {
        GetDiskFreeSpaceExW(
            wide.as_ptr(),
            &raw mut free_to_caller,
            &raw mut total,
            &raw mut total_free,
        )
    };
    if ok == 0 {
        return Err(format!(
            "Could not read the free space: {}",
            std::io::Error::last_os_error()
        ));
    }
    Ok(free_to_caller)
}

#[cfg(not(any(unix, windows)))]
fn platform_available_bytes(_path: &Path) -> Result<u64, String> {
    Err("Free space lookup is not supported on this platform.".to_string())
}

/// Bytes a normal user can still write on the volume that holds `path`.
/// `path` need not exist yet: the nearest existing parent is asked.
pub fn available_bytes(path: &Path) -> Result<u64, String> {
    let anchor = existing_ancestor(path)
        .ok_or_else(|| "That folder is not on any drive this app can read.".to_string())?;
    platform_available_bytes(anchor)
}

/// An identifier for the volume that holds `path`, when the platform gives one.
fn volume_key(path: &Path) -> Option<String> {
    let anchor = existing_ancestor(path)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        std::fs::metadata(anchor)
            .ok()
            .map(|meta| format!("dev:{}", meta.dev()))
    }
    #[cfg(windows)]
    {
        use std::path::Component;
        let canonical = std::fs::canonicalize(anchor).ok()?;
        match canonical.components().next() {
            Some(Component::Prefix(prefix)) => {
                Some(prefix.as_os_str().to_string_lossy().to_ascii_lowercase())
            }
            _ => None,
        }
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = anchor;
        None
    }
}

/// True when both folders are on the same volume. When the platform cannot
/// tell, the answer is `false` so each folder is checked on its own (a real
/// shortage still surfaces as a disk-full download error).
pub fn same_volume(first: &Path, second: &Path) -> bool {
    match (volume_key(first), volume_key(second)) {
        (Some(a), Some(b)) => a == b,
        _ => false,
    }
}

/// "12.4 GB", "830 MB", "52 KB" (powers of 1024, one decimal above 1 GB).
pub fn format_bytes(bytes: u64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = KB * 1024.0;
    const GB: f64 = MB * 1024.0;
    let value = bytes as f64;
    if value >= GB {
        format!("{:.1} GB", value / GB)
    } else if value >= MB {
        format!("{:.0} MB", value / MB)
    } else if value >= KB {
        format!("{:.0} KB", value / KB)
    } else {
        format!("{bytes} B")
    }
}

// ---------------------------------------------------------------------------
// Preflight and reservations (pure)
// ---------------------------------------------------------------------------

/// Add the 10% safety margin used for every space estimate (rounded up).
pub fn with_margin(bytes: u64) -> u64 {
    bytes.saturating_add(bytes.div_ceil(10))
}

/// What one asset still needs on disk, before the margin.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AssetNeed {
    /// Download bytes still to write (a resumable partial file already counts).
    pub download_bytes: u64,
    /// Extra space the imported database takes.
    pub installed_bytes: u64,
}

/// Free space on the two volumes a run writes to. `None` means unknown, which
/// is never treated as a shortage.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FreeSpace {
    /// Volume of the data directory (the databases).
    pub data_dir: Option<u64>,
    /// Volume of the download directory (source files).
    pub download_dir: Option<u64>,
    pub same_volume: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ShortfallScope {
    /// Downloads and databases share a volume.
    Everything,
    /// The download folder's volume.
    Downloads,
    /// The volume that holds the databases.
    Databases,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Shortfall {
    pub needed: u64,
    pub free: u64,
    pub scope: ShortfallScope,
}

impl Shortfall {
    /// Plain wording for a person (about a US grade 5 to 8 reading level).
    pub fn message(&self) -> String {
        let place = match self.scope {
            ShortfallScope::Everything => "on this drive",
            ShortfallScope::Downloads => "in the download folder's drive",
            ShortfallScope::Databases => "on the drive that holds your reference databases",
        };
        format!(
            "There is not enough free space. This needs about {} {place}, but only {} is free. \
             Free up some space or choose another download folder, then try again.",
            format_bytes(self.needed),
            format_bytes(self.free),
        )
    }
}

fn totals(needs: &[AssetNeed]) -> (u64, u64) {
    needs.iter().fold((0u64, 0u64), |(download, installed), need| {
        (
            download.saturating_add(need.download_bytes),
            installed.saturating_add(need.installed_bytes),
        )
    })
}

/// Check that `needs`, with the 10% margin, fit in the free space.
///
/// Same volume: (downloads + databases) must fit in the one pool. Different
/// volumes: downloads must fit in the download volume and databases in the data
/// volume. An unknown free amount never fails the check.
pub fn check_space(needs: &[AssetNeed], free: &FreeSpace) -> Result<(), Shortfall> {
    let (download, installed) = totals(needs);
    if free.same_volume {
        let pool = match (free.data_dir, free.download_dir) {
            (Some(a), Some(b)) => Some(a.min(b)),
            (a, b) => a.or(b),
        };
        let needed = with_margin(download.saturating_add(installed));
        return match pool {
            Some(pool) if needed > pool => Err(Shortfall {
                needed,
                free: pool,
                scope: ShortfallScope::Everything,
            }),
            _ => Ok(()),
        };
    }
    let needed_downloads = with_margin(download);
    if let Some(pool) = free.download_dir
        && needed_downloads > pool
    {
        return Err(Shortfall {
            needed: needed_downloads,
            free: pool,
            scope: ShortfallScope::Downloads,
        });
    }
    let needed_databases = with_margin(installed);
    if let Some(pool) = free.data_dir
        && needed_databases > pool
    {
        return Err(Shortfall {
            needed: needed_databases,
            free: pool,
            scope: ShortfallScope::Databases,
        });
    }
    Ok(())
}

/// Space promised to the downloads and imports of one run, so two parallel
/// downloads can never both count the same free bytes. Free space is read once
/// at the start; every active (and finished) job keeps its reservation.
#[derive(Debug)]
pub struct SpaceLedger {
    free: FreeSpace,
    holds: HashMap<String, AssetNeed>,
}

impl SpaceLedger {
    pub fn new(free: FreeSpace) -> Self {
        Self {
            free,
            holds: HashMap::new(),
        }
    }

    /// Reserve (or replace the reservation of) `key`. The previous reservation
    /// is kept when the new one does not fit.
    pub fn reserve(&mut self, key: &str, need: AssetNeed) -> Result<(), Shortfall> {
        let previous = self.holds.insert(key.to_string(), need);
        let all: Vec<AssetNeed> = self.holds.values().copied().collect();
        match check_space(&all, &self.free) {
            Ok(()) => Ok(()),
            Err(shortfall) => {
                match previous {
                    Some(old) => {
                        self.holds.insert(key.to_string(), old);
                    }
                    None => {
                        self.holds.remove(key);
                    }
                }
                Err(shortfall)
            }
        }
    }

    /// Give a reservation back (a download that failed or was cancelled).
    pub fn release(&mut self, key: &str) {
        self.holds.remove(key);
    }

    pub fn reserved(&self, key: &str) -> Option<AssetNeed> {
        self.holds.get(key).copied()
    }
}

// ---------------------------------------------------------------------------
// Paths and interrupted downloads
// ---------------------------------------------------------------------------

/// Where an asset's source file lives (the gnomAD manifest never moves to a
/// custom download folder).
fn source_path(data_dir: &Path, custom_dir: Option<&Path>, def: &OfflineAssetDef) -> PathBuf {
    let custom = if def.id == OfflineAssetId::GnomadIndexManifest {
        None
    } else {
        custom_dir
    };
    local_path(data_dir, custom, def)
}

fn is_partial_name(name: &str) -> bool {
    name.ends_with(".part") || name.ends_with(".part.meta")
}

/// One interrupted-download file found in a known download folder.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PartialFile {
    pub path: PathBuf,
    pub bytes: u64,
}

/// Regular files in `dir` (not its children) whose names are partial-download
/// names. A symlinked `dir` is skipped, and symlinked entries are never listed,
/// so nothing outside the known folder is ever reached.
fn scan_partials_in(dir: &Path, out: &mut Vec<PartialFile>) {
    let Ok(dir_meta) = std::fs::symlink_metadata(dir) else {
        return;
    };
    if !dir_meta.file_type().is_dir() {
        return;
    }
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        // `DirEntry::file_type` does not follow symlinks.
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if !file_type.is_file() {
            continue;
        }
        let name = entry.file_name();
        if !name.to_str().is_some_and(is_partial_name) {
            continue;
        }
        let bytes = entry.metadata().map_or(0, |meta| meta.len());
        out.push(PartialFile {
            path: entry.path(),
            bytes,
        });
    }
}

/// Every partial-download file in the known download folders of `bases`
/// (the data directory and, when different, the custom download directory):
/// the root chain partial, `references`, `raw_downloads/<category>` and
/// `gnomad_indexes`. Nothing else is looked at, and never `samples/`.
pub fn scan_partials(bases: &[PathBuf]) -> Vec<PartialFile> {
    let mut found = Vec::new();
    for base in bases {
        // The chain is the only download target in the folder root; look only
        // for its own two partial names there.
        let mut root = Vec::new();
        scan_partials_in(base, &mut root);
        found.extend(root.into_iter().filter(|file| {
            file.path
                .file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.starts_with("GRCh37_to_GRCh38.chain.gz."))
        }));
        scan_partials_in(&base.join("references"), &mut found);
        scan_partials_in(&base.join("gnomad_indexes"), &mut found);
        let raw = base.join("raw_downloads");
        let raw_is_real_dir = std::fs::symlink_metadata(&raw)
            .map(|meta| meta.file_type().is_dir())
            .unwrap_or(false);
        if raw_is_real_dir && let Ok(categories) = std::fs::read_dir(&raw) {
            for category in categories.flatten() {
                if category.file_type().is_ok_and(|kind| kind.is_dir()) {
                    scan_partials_in(&category.path(), &mut found);
                }
            }
        }
    }
    found.sort_by(|a, b| a.path.cmp(&b.path));
    found.dedup_by(|a, b| a.path == b.path);
    found
}

/// Outcome of a cleanup (the `cleanup_offline_partials` response).
#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
pub struct PartialCleanupResult {
    pub removed_files: u32,
    pub freed_bytes: u64,
}

/// Remove the listed partial files. Each file is checked again right before it
/// is removed: it must still be a regular file (not a symlink) with a partial
/// name. Returns the result and how many could not be removed.
fn remove_partials(files: &[PartialFile]) -> (PartialCleanupResult, u32) {
    let mut result = PartialCleanupResult::default();
    let mut failed = 0u32;
    for file in files {
        let still_partial = file
            .path
            .file_name()
            .and_then(|name| name.to_str())
            .is_some_and(is_partial_name);
        let Ok(meta) = std::fs::symlink_metadata(&file.path) else {
            continue;
        };
        if !still_partial || !meta.file_type().is_file() {
            continue;
        }
        match std::fs::remove_file(&file.path) {
            Ok(()) => {
                result.removed_files = result.removed_files.saturating_add(1);
                result.freed_bytes = result.freed_bytes.saturating_add(meta.len());
            }
            Err(_) => failed = failed.saturating_add(1),
        }
    }
    (result, failed)
}

/// Delete every interrupted download in the known folders. The caller must
/// already hold the resource mutex so no download is writing one.
pub fn cleanup_partials(
    data_dir: &Path,
    custom_dir: Option<&Path>,
) -> Result<PartialCleanupResult, String> {
    let mut bases = vec![data_dir.to_path_buf()];
    if let Some(custom) = custom_dir
        && custom != data_dir
    {
        bases.push(custom.to_path_buf());
    }
    let files = scan_partials(&bases);
    let (result, failed) = remove_partials(&files);
    if failed > 0 && result.removed_files == 0 {
        return Err(
            "The interrupted downloads could not be removed. Close any program that is using them and try again."
                .to_string(),
        );
    }
    Ok(result)
}

// ---------------------------------------------------------------------------
// Registry reads without table scans
// ---------------------------------------------------------------------------

/// The row count the last import recorded for an asset (one indexed lookup).
pub(super) fn registry_row_count(conn: &rusqlite::Connection, id: OfflineAssetId) -> u64 {
    conn.query_row(
        "SELECT COALESCE(row_count, 0) FROM reference.offline_asset_registry WHERE asset_id = ?",
        rusqlite::params![id.as_str()],
        |row| row.get::<_, i64>(0),
    )
    .unwrap_or(0)
    .max(0) as u64
}

/// True when the asset's file is present and its import is recorded.
fn is_complete(def: &OfflineAssetDef, present: bool, reg: Option<&RegistryRow>, rows: u64) -> bool {
    if !present {
        return false;
    }
    match def.id {
        OfflineAssetId::LiftoverChain | OfflineAssetId::GnomadIndexManifest => true,
        _ => rows > 0 || reg.is_some_and(|row| row.indexed_at.is_some()),
    }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct StorageAssetReport {
    pub asset_id: String,
    /// Remote size when a check has recorded one, else the manifest's typical size.
    pub download_bytes_expected: Option<u64>,
    pub installed_estimate_bytes: u64,
    /// The downloaded source file on disk.
    pub on_disk_bytes: u64,
    /// Interrupted-download files (`.part`, `.part.meta`) of this asset.
    pub partial_bytes: u64,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct OfflineStorageReport {
    pub data_dir_free_bytes: Option<u64>,
    pub download_dir_free_bytes: Option<u64>,
    pub download_dir_same_volume: bool,
    pub assets: Vec<StorageAssetReport>,
    /// All interrupted-download files in the known folders.
    pub partial_total_bytes: u64,
    /// Size of the imported catalog databases on disk.
    pub installed_total_bytes: u64,
    /// Free space needed to fetch and index everything not yet installed
    /// (with the 10% margin).
    pub required_for_missing_bytes: u64,
    /// Added to the contract: the part of `partial_total_bytes` that belongs to
    /// assets already complete and indexed. Safe to clean up.
    pub stale_partial_bytes: u64,
}

const CATALOG_DATABASE_FILES: &[&str] = &[
    "clinvar.db",
    "clinvar_submissions.db",
    "dbsnp.db",
    "gwas.db",
    "pharmgkb.db",
    "clingen.db",
    "mane.db",
];

fn file_len(path: &Path) -> u64 {
    std::fs::metadata(path).map_or(0, |meta| if meta.is_file() { meta.len() } else { 0 })
}

/// Bytes of the interrupted-download files (`.part`, `.part.meta`) beside `canonical`.
pub(super) fn partial_len(canonical: &Path) -> u64 {
    ["part", "part.meta"]
        .iter()
        .map(|suffix| file_len(&PathBuf::from(format!("{}.{suffix}", canonical.display()))))
        .sum()
}

/// Inputs for [`build_report`], read by the caller (so tests need no database).
pub struct ReportInputs<'a> {
    pub data_dir: &'a Path,
    pub custom_dir: Option<&'a Path>,
    pub registry: &'a HashMap<OfflineAssetId, (Option<RegistryRow>, u64)>,
}

pub fn build_report(inputs: &ReportInputs<'_>) -> OfflineStorageReport {
    let data_dir = inputs.data_dir;
    let download_dir = inputs.custom_dir.unwrap_or(data_dir);
    let free = FreeSpace {
        data_dir: available_bytes(data_dir).ok(),
        download_dir: available_bytes(download_dir).ok(),
        same_volume: same_volume(data_dir, download_dir),
    };

    let mut bases = vec![data_dir.to_path_buf()];
    if let Some(custom) = inputs.custom_dir
        && custom != data_dir
    {
        bases.push(custom.to_path_buf());
    }

    let mut assets = Vec::new();
    let mut needs = Vec::new();
    let mut stale_partial_bytes = 0u64;
    for def in all_assets() {
        if def.url.is_none() || def.kind == AssetKind::Derived {
            continue;
        }
        let canonical = source_path(data_dir, inputs.custom_dir, def);
        let found = resolve_local_asset_path(&canonical);
        let present = found.is_some();
        let on_disk_bytes = found.as_deref().map_or(0, file_len);
        let (reg, rows) = inputs
            .registry
            .get(&def.id)
            .map_or((None, 0), |(row, rows)| (row.as_ref(), *rows));
        let remote_len = reg
            .and_then(|row| row.remote_content_length)
            .and_then(|len| u64::try_from(len).ok())
            .filter(|len| *len > 0);
        let expected = remote_len.unwrap_or(def.download_estimate_bytes);

        // Partial files of this asset in every base folder.
        let partial_bytes: u64 = bases
            .iter()
            .map(|base| partial_len(&source_path(data_dir, Some(base), def)))
            .sum();
        let complete = is_complete(def, present, reg, rows);
        if complete {
            stale_partial_bytes = stale_partial_bytes.saturating_add(partial_bytes);
        } else {
            let remaining = if present {
                0
            } else {
                expected.saturating_sub(partial_bytes)
            };
            needs.push(AssetNeed {
                download_bytes: remaining,
                installed_bytes: def.installed_estimate_bytes,
            });
        }
        assets.push(StorageAssetReport {
            asset_id: def.id.as_str().to_string(),
            download_bytes_expected: Some(expected),
            installed_estimate_bytes: def.installed_estimate_bytes,
            on_disk_bytes,
            partial_bytes,
        });
    }

    let partial_total_bytes = scan_partials(&bases)
        .iter()
        .fold(0u64, |sum, file| sum.saturating_add(file.bytes));
    let installed_total_bytes = CATALOG_DATABASE_FILES
        .iter()
        .flat_map(|name| [name.to_string(), format!("{name}-wal")])
        .map(|name| file_len(&data_dir.join(name)))
        .sum();
    let (download, installed) = totals(&needs);

    OfflineStorageReport {
        data_dir_free_bytes: free.data_dir,
        download_dir_free_bytes: free.download_dir,
        download_dir_same_volume: free.same_volume,
        assets,
        partial_total_bytes,
        installed_total_bytes,
        required_for_missing_bytes: with_margin(download.saturating_add(installed)),
        stale_partial_bytes,
    }
}

fn read_registry_inputs(
    db_path: &Path,
) -> Result<HashMap<OfflineAssetId, (Option<RegistryRow>, u64)>, String> {
    let conn = crate::db::connect(db_path).map_err(|error| error.to_string())?;
    super::schema::migrate_offline_schema(&conn).map_err(|error| error.to_string())?;
    Ok(all_assets()
        .iter()
        .map(|def| {
            (
                def.id,
                (
                    read_registry(&conn, def.id.as_str()),
                    registry_row_count(&conn, def.id),
                ),
            )
        })
        .collect())
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

/// Free space, what each catalog needs and has on disk, and what interrupted
/// downloads hold. Reads the registry and file sizes only: no network, no
/// profile databases and no table scans.
#[tauri::command]
pub async fn get_offline_storage_report(app: AppHandle) -> Result<OfflineStorageReport, String> {
    let data_dir = crate::get_data_dir(&app);
    let db_path = crate::get_db_path(&app);
    tauri::async_runtime::spawn_blocking(move || {
        let custom_dir = super::sync::get_custom_download_dir_from_db(&db_path);
        let registry = read_registry_inputs(&db_path)?;
        Ok(build_report(&ReportInputs {
            data_dir: &data_dir,
            custom_dir: custom_dir.as_deref(),
            registry: &registry,
        }))
    })
    .await
    .map_err(|error| format!("Storage report worker failed: {error}"))?
}

/// Delete interrupted downloads (`*.part`, `*.part.meta`). Only when the user
/// presses it, and only while no sync or import is running.
#[tauri::command]
pub async fn cleanup_offline_partials(app: AppHandle) -> Result<PartialCleanupResult, String> {
    const BUSY: &str = "A download or import is running. Wait for it to finish or stop it, then try again.";
    // Held for the whole cleanup so a sync cannot start and resume a partial file.
    let _resource_guard = super::sync::resource_operation_mutex()
        .try_lock()
        .map_err(|_| BUSY.to_string())?;
    let _import_guard = super::sync::import_mutex()
        .try_lock()
        .map_err(|_| BUSY.to_string())?;
    let data_dir = crate::get_data_dir(&app);
    let db_path = crate::get_db_path(&app);
    tauri::async_runtime::spawn_blocking(move || {
        let custom_dir = super::sync::get_custom_download_dir_from_db(&db_path);
        cleanup_partials(&data_dir, custom_dir.as_deref())
    })
    .await
    .map_err(|error| format!("Cleanup worker failed: {error}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    const GB: u64 = 1024 * 1024 * 1024;
    const MB: u64 = 1024 * 1024;

    fn fixture_dir(label: &str) -> PathBuf {
        static NEXT: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_storage_{label}_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
        ));
        std::fs::create_dir_all(&dir).expect("create fixture dir");
        dir
    }

    fn write(path: &Path, bytes: usize) {
        std::fs::create_dir_all(path.parent().expect("parent")).expect("create parent");
        std::fs::write(path, vec![7u8; bytes]).expect("write fixture");
    }

    #[test]
    fn the_margin_is_ten_percent_rounded_up() {
        assert_eq!(with_margin(0), 0);
        assert_eq!(with_margin(100), 110);
        assert_eq!(with_margin(101), 112);
        assert_eq!(with_margin(u64::MAX), u64::MAX);
    }

    #[test]
    fn same_volume_checks_downloads_and_databases_against_one_pool() {
        let needs = [
            AssetNeed {
                download_bytes: 500 * MB,
                installed_bytes: 3 * GB,
            },
            AssetNeed {
                download_bytes: 400 * MB,
                installed_bytes: 4 * GB,
            },
        ];
        let total = 900 * MB + 7 * GB;
        let needed = with_margin(total);
        let fits = FreeSpace {
            data_dir: Some(needed),
            download_dir: Some(needed),
            same_volume: true,
        };
        assert_eq!(check_space(&needs, &fits), Ok(()));
        let short = FreeSpace {
            data_dir: Some(needed - 1),
            download_dir: Some(needed - 1),
            same_volume: true,
        };
        assert_eq!(
            check_space(&needs, &short),
            Err(Shortfall {
                needed,
                free: needed - 1,
                scope: ShortfallScope::Everything
            })
        );
    }

    #[test]
    fn separate_volumes_are_checked_one_at_a_time() {
        let needs = [AssetNeed {
            download_bytes: 10 * GB,
            installed_bytes: 20 * GB,
        }];
        let free = FreeSpace {
            data_dir: Some(with_margin(20 * GB)),
            download_dir: Some(with_margin(10 * GB) - 1),
            same_volume: false,
        };
        let error = check_space(&needs, &free).expect_err("downloads do not fit");
        assert_eq!(error.scope, ShortfallScope::Downloads);
        assert_eq!(error.needed, with_margin(10 * GB));

        let free = FreeSpace {
            data_dir: Some(with_margin(20 * GB) - 1),
            download_dir: Some(with_margin(10 * GB)),
            same_volume: false,
        };
        let error = check_space(&needs, &free).expect_err("databases do not fit");
        assert_eq!(error.scope, ShortfallScope::Databases);
        assert_eq!(error.free, with_margin(20 * GB) - 1);

        let roomy = FreeSpace {
            data_dir: Some(with_margin(20 * GB)),
            download_dir: Some(with_margin(10 * GB)),
            same_volume: false,
        };
        assert_eq!(check_space(&needs, &roomy), Ok(()));
    }

    #[test]
    fn unknown_free_space_never_blocks_a_run() {
        let needs = [AssetNeed {
            download_bytes: u64::MAX / 4,
            installed_bytes: u64::MAX / 4,
        }];
        for same in [true, false] {
            let free = FreeSpace {
                data_dir: None,
                download_dir: None,
                same_volume: same,
            };
            assert_eq!(check_space(&needs, &free), Ok(()));
        }
    }

    #[test]
    fn an_empty_plan_needs_nothing() {
        let free = FreeSpace {
            data_dir: Some(0),
            download_dir: Some(0),
            same_volume: true,
        };
        assert_eq!(check_space(&[], &free), Ok(()));
    }

    #[test]
    fn the_shortfall_message_gives_needed_and_free_sizes_in_plain_words() {
        let message = Shortfall {
            needed: 13 * GB,
            free: 5 * GB,
            scope: ShortfallScope::Everything,
        }
        .message();
        assert!(message.contains("13.0 GB"), "{message}");
        assert!(message.contains("5.0 GB"), "{message}");
        assert!(message.contains("try again"), "{message}");
    }

    #[test]
    fn two_parallel_downloads_cannot_both_claim_the_same_free_bytes() {
        let free = FreeSpace {
            data_dir: Some(with_margin(10 * GB)),
            download_dir: Some(with_margin(10 * GB)),
            same_volume: true,
        };
        let mut ledger = SpaceLedger::new(free);
        let six = AssetNeed {
            download_bytes: 6 * GB,
            installed_bytes: 0,
        };
        assert_eq!(ledger.reserve("clinvar", six), Ok(()));
        // 6 GB + 6 GB does not fit in 10 GB: the second is refused...
        let refused = ledger.reserve("dbsnp", six).expect_err("second claim");
        assert_eq!(refused.free, with_margin(10 * GB));
        assert!(ledger.reserved("dbsnp").is_none());
        // ...but 4 GB does.
        let four = AssetNeed {
            download_bytes: 4 * GB,
            installed_bytes: 0,
        };
        assert_eq!(ledger.reserve("dbsnp", four), Ok(()));
        // Giving a failed download's space back lets another one in.
        ledger.release("clinvar");
        assert_eq!(ledger.reserve("gwas", six), Ok(()));
    }

    #[test]
    fn a_larger_real_size_replaces_the_estimate_or_is_refused_and_keeps_the_old_hold() {
        let free = FreeSpace {
            data_dir: Some(with_margin(5 * GB)),
            download_dir: Some(with_margin(5 * GB)),
            same_volume: true,
        };
        let mut ledger = SpaceLedger::new(free);
        let estimate = AssetNeed {
            download_bytes: GB,
            installed_bytes: 0,
        };
        assert_eq!(ledger.reserve("clinvar", estimate), Ok(()));
        let learned = AssetNeed {
            download_bytes: 9 * GB,
            installed_bytes: 0,
        };
        assert!(ledger.reserve("clinvar", learned).is_err());
        assert_eq!(ledger.reserved("clinvar"), Some(estimate));
        let learned = AssetNeed {
            download_bytes: 5 * GB,
            installed_bytes: 0,
        };
        assert_eq!(ledger.reserve("clinvar", learned), Ok(()));
        assert_eq!(ledger.reserved("clinvar"), Some(learned));
    }

    #[test]
    fn free_space_can_be_read_for_an_existing_and_a_future_folder() {
        let dir = fixture_dir("free");
        let existing = available_bytes(&dir).expect("free space of a temp folder");
        assert!(existing > 0);
        // A folder that does not exist yet is answered by its nearest parent.
        let future = dir.join("not").join("created").join("yet");
        // Two reads a moment apart can differ by whatever else writes to the disk (parallel tests, the OS), so the
        // check is "the same volume answered", not "the same byte count".
        let future_free = available_bytes(&future).expect("future folder");
        assert!(future_free.abs_diff(existing) < 256 * MB, "{existing} vs {future_free}");
        assert!(same_volume(&dir, &future));
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn format_bytes_uses_plain_units() {
        assert_eq!(format_bytes(0), "0 B");
        assert_eq!(format_bytes(2048), "2 KB");
        assert_eq!(format_bytes(830 * MB), "830 MB");
        assert_eq!(format_bytes(13 * GB + GB / 2), "13.5 GB");
    }

    /// A data directory with a partial next to every kind of file the cleanup
    /// must leave alone.
    fn populated_dir() -> PathBuf {
        let dir = fixture_dir("cleanup");
        // Known download folders: these partials may be removed.
        write(&dir.join("raw_downloads/clinvar/variant_summary.txt.gz.part"), 10);
        write(&dir.join("raw_downloads/clinvar/variant_summary.txt.gz.part.meta"), 3);
        write(&dir.join("raw_downloads/dbsnp/refsnp-merged.json.bz2.part"), 20);
        write(&dir.join("references/gwas.zip.part"), 4);
        write(&dir.join("gnomad_indexes/chr1.vcf.bgz.part.meta"), 2);
        write(&dir.join("GRCh37_to_GRCh38.chain.gz.part"), 5);
        // Files that must survive.
        write(&dir.join("raw_downloads/clinvar/variant_summary.txt.gz"), 100);
        write(&dir.join("raw_downloads/clinvar/notes.txt"), 1);
        write(&dir.join("raw_downloads/clinvar/part"), 1);
        write(&dir.join("raw_downloads/clinvar/archive.part.zip"), 1);
        write(&dir.join("references/gwas.zip"), 50);
        write(&dir.join("clinvar.db"), 30);
        write(&dir.join("other.part"), 9); // data root, not the chain
        write(&dir.join("samples/1/private.part"), 7); // profile folder
        write(&dir.join("exports/report.part"), 7); // not a download folder
        write(&dir.join("raw_downloads/clinvar/deeper/nested.part"), 6); // too deep
        write(&dir.join("raw_downloads/stray.part"), 6); // not in a category
        dir
    }

    #[test]
    fn cleanup_removes_only_partials_in_the_known_download_folders() {
        let dir = populated_dir();
        let before_scan = scan_partials(std::slice::from_ref(&dir));
        assert_eq!(before_scan.len(), 6, "{before_scan:?}");

        let result = cleanup_partials(&dir, None).expect("cleanup");
        assert_eq!(
            result,
            PartialCleanupResult {
                removed_files: 6,
                freed_bytes: 10 + 3 + 20 + 4 + 2 + 5
            }
        );
        for removed in [
            "raw_downloads/clinvar/variant_summary.txt.gz.part",
            "raw_downloads/clinvar/variant_summary.txt.gz.part.meta",
            "raw_downloads/dbsnp/refsnp-merged.json.bz2.part",
            "references/gwas.zip.part",
            "gnomad_indexes/chr1.vcf.bgz.part.meta",
            "GRCh37_to_GRCh38.chain.gz.part",
        ] {
            assert!(!dir.join(removed).exists(), "{removed} should be gone");
        }
        for kept in [
            "raw_downloads/clinvar/variant_summary.txt.gz",
            "raw_downloads/clinvar/notes.txt",
            "raw_downloads/clinvar/part",
            "raw_downloads/clinvar/archive.part.zip",
            "references/gwas.zip",
            "clinvar.db",
            "other.part",
            "samples/1/private.part",
            "exports/report.part",
            "raw_downloads/clinvar/deeper/nested.part",
            "raw_downloads/stray.part",
        ] {
            assert!(dir.join(kept).exists(), "{kept} must be kept");
        }
        // A second run finds nothing.
        assert_eq!(
            cleanup_partials(&dir, None).expect("second cleanup"),
            PartialCleanupResult::default()
        );
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn cleanup_covers_a_custom_download_folder_too() {
        let data = fixture_dir("data");
        let custom = fixture_dir("custom");
        write(&data.join("raw_downloads/mane/a.gz.part"), 1);
        write(&custom.join("raw_downloads/mane/b.gz.part"), 2);
        write(&custom.join("raw_downloads/mane/b.gz"), 99);
        let result = cleanup_partials(&data, Some(&custom)).expect("cleanup");
        assert_eq!(result.removed_files, 2);
        assert_eq!(result.freed_bytes, 3);
        assert!(custom.join("raw_downloads/mane/b.gz").exists());
        // The same folder given twice is only scanned once.
        write(&data.join("references/x.zip.part"), 8);
        let result = cleanup_partials(&data, Some(&data)).expect("same folder");
        assert_eq!(result.removed_files, 1);
        std::fs::remove_dir_all(&data).expect("remove data");
        std::fs::remove_dir_all(&custom).expect("remove custom");
    }

    #[cfg(unix)]
    #[test]
    fn cleanup_never_follows_a_symlink_out_of_the_known_folders() {
        use std::os::unix::fs::symlink;
        let dir = fixture_dir("symlink");
        let outside = fixture_dir("outside");
        write(&outside.join("precious.part"), 11);
        write(&outside.join("precious.part.meta"), 12);
        write(&dir.join("raw_downloads/clinvar/real.gz.part"), 1);
        // A whole category folder that is a link to somewhere else.
        symlink(&outside, dir.join("raw_downloads/linked")).expect("link category");
        // The references folder itself is a link.
        symlink(&outside, dir.join("references")).expect("link references");
        // A partial-looking name that is a link to a file outside.
        symlink(
            outside.join("precious.part"),
            dir.join("raw_downloads/clinvar/shortcut.part"),
        )
        .expect("link file");

        let found = scan_partials(std::slice::from_ref(&dir));
        assert_eq!(found.len(), 1, "{found:?}");
        let result = cleanup_partials(&dir, None).expect("cleanup");
        assert_eq!(result.removed_files, 1);
        assert!(outside.join("precious.part").exists());
        assert!(outside.join("precious.part.meta").exists());
        // The link itself is left too: only regular files are ever removed.
        assert!(
            std::fs::symlink_metadata(dir.join("raw_downloads/clinvar/shortcut.part")).is_ok()
        );
        std::fs::remove_dir_all(&dir).expect("remove fixture");
        std::fs::remove_dir_all(&outside).expect("remove outside");
    }

    #[test]
    fn a_file_swapped_for_a_directory_or_renamed_is_not_removed() {
        let dir = fixture_dir("swap");
        let stale = PartialFile {
            path: dir.join("raw_downloads/clinvar/x.gz.part"),
            bytes: 1,
        };
        std::fs::create_dir_all(&stale.path).expect("directory with a partial name");
        let renamed = PartialFile {
            path: dir.join("keep.txt"),
            bytes: 1,
        };
        write(&renamed.path, 3);
        let (result, failed) = remove_partials(&[stale.clone(), renamed.clone()]);
        assert_eq!(result, PartialCleanupResult::default());
        assert_eq!(failed, 0);
        assert!(stale.path.is_dir());
        assert!(renamed.path.exists());
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    fn registry_with_index(indexed: bool) -> HashMap<OfflineAssetId, (Option<RegistryRow>, u64)> {
        let mut map = HashMap::new();
        let row = RegistryRow {
            remote_content_length: Some(500 * 1024 * 1024),
            indexed_at: indexed.then_some(1_700_000_000),
            ..RegistryRow::default()
        };
        map.insert(
            OfflineAssetId::ClinvarVariantSummary,
            (Some(row), if indexed { 3_000_000 } else { 0 }),
        );
        map
    }

    #[test]
    fn the_report_separates_stale_partials_and_counts_missing_catalogs() {
        let dir = fixture_dir("report");
        let clinvar = asset_def_path(&dir, OfflineAssetId::ClinvarVariantSummary);
        write(&clinvar, 1000); // installed file
        write(&PathBuf::from(format!("{}.part", clinvar.display())), 40); // stale leftover
        let gwas = asset_def_path(&dir, OfflineAssetId::GwasCatalog);
        write(&PathBuf::from(format!("{}.part", gwas.display())), 25); // resumable
        write(&dir.join("clinvar.db"), 300);
        write(&dir.join("clinvar.db-wal"), 20);

        let registry = registry_with_index(true);
        let report = build_report(&ReportInputs {
            data_dir: &dir,
            custom_dir: None,
            registry: &registry,
        });
        assert_eq!(report.stale_partial_bytes, 40);
        assert_eq!(report.partial_total_bytes, 65);
        assert_eq!(report.installed_total_bytes, 320);
        let clinvar_row = report
            .assets
            .iter()
            .find(|asset| asset.asset_id == "clinvar_variant_summary")
            .expect("clinvar row");
        assert_eq!(clinvar_row.on_disk_bytes, 1000);
        assert_eq!(clinvar_row.partial_bytes, 40);
        assert_eq!(clinvar_row.download_bytes_expected, Some(500 * 1024 * 1024));
        let gwas_row = report
            .assets
            .iter()
            .find(|asset| asset.asset_id == "gwas_catalog")
            .expect("gwas row");
        assert_eq!(gwas_row.partial_bytes, 25);
        // Derived assets have no storage row.
        assert!(
            report
                .assets
                .iter()
                .all(|asset| asset.asset_id != "tier2_variant_locus"
                    && asset.asset_id != "gnomad_index_manifest")
        );
        // Everything except the installed ClinVar summary is still missing.
        let installed_missing: u64 = all_assets()
            .iter()
            .filter(|def| def.url.is_some() && def.id != OfflineAssetId::ClinvarVariantSummary)
            .map(|def| def.installed_estimate_bytes)
            .sum();
        assert!(report.required_for_missing_bytes >= with_margin(installed_missing));
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    #[test]
    fn a_file_without_a_recorded_import_still_needs_its_install_space_only() {
        let dir = fixture_dir("unindexed");
        let clinvar = asset_def_path(&dir, OfflineAssetId::ClinvarVariantSummary);
        write(&clinvar, 10);
        let indexed = build_report(&ReportInputs {
            data_dir: &dir,
            custom_dir: None,
            registry: &registry_with_index(true),
        });
        let unindexed = build_report(&ReportInputs {
            data_dir: &dir,
            custom_dir: None,
            registry: &registry_with_index(false),
        });
        let installed = super::super::manifest::asset_def(OfflineAssetId::ClinvarVariantSummary)
            .expect("clinvar")
            .installed_estimate_bytes;
        // The file is there, so the difference is the install estimate alone
        // (no download bytes are added back).
        let delta = unindexed.required_for_missing_bytes - indexed.required_for_missing_bytes;
        assert!(delta >= installed && delta <= with_margin(installed) + 16);
        std::fs::remove_dir_all(&dir).expect("remove fixture");
    }

    fn asset_def_path(dir: &Path, id: OfflineAssetId) -> PathBuf {
        let def = super::super::manifest::asset_def(id).expect("asset");
        local_path(dir, None, def)
    }

    #[test]
    fn the_registry_row_count_helper_reads_one_row_without_touching_catalog_tables() {
        let conn = rusqlite::Connection::open_in_memory().expect("memory db");
        conn.execute_batch(
            "ATTACH DATABASE ':memory:' AS reference;
             CREATE TABLE reference.offline_asset_registry (asset_id TEXT PRIMARY KEY, row_count INTEGER);
             INSERT INTO reference.offline_asset_registry VALUES ('gwas_catalog', 4242);",
        )
        .expect("seed registry");
        assert_eq!(registry_row_count(&conn, OfflineAssetId::GwasCatalog), 4242);
        assert_eq!(registry_row_count(&conn, OfflineAssetId::PharmgkbGenes), 0);
    }
}
