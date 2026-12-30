// ./src-tauri/src/library.rs
/*
Purpose: Resolve, display, and relocate the personal Genomics Caddy library folder.
Responsibilities:
- Pick a default Data folder from launch layout (portable vs per-user machine install;
  per-user for a macOS .app, unless a library already sits beside it).
- Honor GENOMICS_DATA_DIR and a per-user pointer file.
- Copy or empty a user-chosen folder, open it, or erase known library files.
- Bring an older macOS library into Application Support.
How to run: covered by `pnpm run cargo:test`.
Key inputs: exe location, APPIMAGE, username, optional pointer JSON.
Key outputs: resolved Data path plus LibraryStatus for the sidebar.
Operational notes: Changing the folder writes a pointer and requires relaunch.
  Never delete a chosen parent folder wholesale — only known library leaves. Folders the app
  creates on every start never count as a library: only profiles and downloads do.
*/

use crate::busy::LibraryChange;
use crate::file_utils;
use crate::library_lock;
use crate::paths::{self, DataDirMode, ResolvedDataDir};
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

const POINTER_VERSION: u32 = 1;
const PRODUCT_DIR: &str = "Genomics Caddy";
const POINTER_FILE: &str = "data-location.json";
const UNINSTALL_HINT_FILE: &str = "uninstall-library.txt";

/// Everything the app writes at the top of the data folder. "Move" and "Erase" act on exactly these,
/// so a new database or folder must be added here or a move leaves it behind.
const LIBRARY_DATABASES: &[&str] = &[
    "user_genome.db",
    "genomics_reference.db",
    "api_cache.db",
    "clinvar.db",
    "clinvar_staging.db",
    "clinvar_submissions.db",
    "dbsnp.db",
    "dbsnp_staging.db",
    "dbsnp_withdrawn_staging.db",
    "gwas.db",
    "pharmgkb.db",
    "clingen.db",
    "mane.db",
];
/// SQLite sidecar suffixes, including none for the database itself.
const DATABASE_SUFFIXES: &[&str] = &["", "-wal", "-shm", "-journal"];

const LIBRARY_FILES: &[&str] = &[
    "user_genome.db.enc",
    "GRCh37_to_GRCh38.chain.gz",
    "GRCh38_to_GRCh37.chain.gz",
    "chatgpt-host.json",
    "genomics_caddy.log",
];

const LIBRARY_DIRS: &[&str] = &[
    "samples",
    "references",
    "marker-packs",
    "raw_downloads",
    "gnomad_indexes",
    "tier2",
    "exports",
];

/// Staging folder for a library on its way into Application Support.
const ADOPT_STAGING_DIR: &str = "Data.moving";
/// Library names that a person's own folder may also use; only the app's content in them is touched.
const SHARED_NAME_DIRS: &[&str] = &["samples", "references", "raw_downloads", "exports"];
/// The other library folders, named only by this app.
const APP_NAME_DIRS: &[&str] = &["marker-packs", "gnomad_indexes", "tier2"];
const RAW_DOWNLOAD_DIRS: &[&str] = &[
    "clinvar", "pharmgkb", "clingen", "mane", "dbsnp", "gwas", "reference", "gnomad", "tier2",
];
/// Profile folders parked by an interrupted replacement or deletion (`db.rs`); they hold genotypes.
const LEFTOVER_PREFIX: &str = ".genomics-caddy-sample-";
/// Inside a Move destination while the copy is incomplete.
const INCOMING_DIR: &str = ".genomics-caddy-incoming";
/// Names the system, or this app's bookkeeping, puts in a folder without making it a used folder.
const IGNORED_NAMES: &[&str] = &[
    ".DS_Store",
    ".localized",
    "Thumbs.db",
    "desktop.ini",
    ".write_test",
    ".Spotlight-V100",
    ".fseventsd",
    ".Trashes",
    ".TemporaryItems",
    "System Volume Information",
    "$RECYCLE.BIN",
    "lost+found",
    INCOMING_DIR,
];

fn library_file_names() -> impl Iterator<Item = String> {
    LIBRARY_DATABASES
        .iter()
        .flat_map(|db| DATABASE_SUFFIXES.iter().map(move |suffix| format!("{db}{suffix}")))
        .chain(LIBRARY_FILES.iter().map(|name| (*name).to_string()))
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct DataLocationFile {
    #[serde(default = "default_pointer_version")]
    version: u32,
    #[serde(default)]
    users: BTreeMap<String, String>,
    #[serde(default)]
    pending_delete: BTreeMap<String, String>,
}

fn default_pointer_version() -> u32 {
    POINTER_VERSION
}

#[derive(Debug, Clone)]
pub struct DataDirInputs {
    pub env_override: Option<String>,
    pub portable_root: PathBuf,
    pub username: String,
    pub per_user_home: PathBuf,
    pub adjacent_writable: bool,
    pub machine_install: bool,
    /// Running from a macOS `.app` bundle.
    pub mac_app_bundle: bool,
    /// A library already exists in `Data/` beside the app.
    pub adjacent_library: bool,
    /// A library already exists in the per-user `Data/` folder.
    pub per_user_library: bool,
    pub pointer_contents: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct LibraryStatus {
    pub data_dir: String,
    pub default_data_dir: String,
    pub mode: DataDirMode,
    pub is_custom: bool,
    pub writable: bool,
    pub pointer_path: String,
    pub truncated_path: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RelocateMode {
    Move,
    Use,
}

impl RelocateMode {
    fn parse(raw: &str) -> Result<Self, String> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "move" => Ok(Self::Move),
            "use" => Ok(Self::Use),
            other => Err(format!("Unknown library relocate mode '{other}'")),
        }
    }
}

pub fn sanitize_username(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .take(64)
        .collect();
    if cleaned.chars().all(|c| c == '_') || cleaned.is_empty() {
        "default".to_string()
    } else {
        cleaned
    }
}

pub fn is_machine_install_dir(path: &Path) -> bool {
    let lower = path.to_string_lossy().to_ascii_lowercase();
    lower.contains("program files")
        || lower.contains(r"\applications\")
        || lower.contains("/applications/")
        || lower.ends_with("/applications")
        || lower.ends_with(r"\applications")
        || lower.contains("/usr/bin")
        || lower.contains("/usr/lib")
        || lower.contains("/usr/local")
        || lower.contains("/opt/")
        || lower.contains(r"\windowsapps\")
}

pub fn live_appimage(exe_dir: &Path, appimage: Option<&Path>, appdir: Option<&Path>) -> Option<PathBuf> {
    let appimage = appimage?;
    let appdir = appdir?;
    if exe_dir.starts_with(appdir) {
        Some(appimage.to_path_buf())
    } else {
        None
    }
}

pub fn portable_root_from_exe(exe_dir: &Path, appimage: Option<&Path>) -> PathBuf {
    if let Some(appimage) = appimage {
        if let Some(parent) = appimage.parent() {
            if !parent.as_os_str().is_empty() {
                return parent.to_path_buf();
            }
        }
    }

    if let Some(parent) = app_bundle_of(exe_dir).and_then(Path::parent) {
        return parent.to_path_buf();
    }

    exe_dir.to_path_buf()
}

/// The `.app` folder when `exe_dir` is `<name>.app/Contents/MacOS`.
pub fn app_bundle_of(exe_dir: &Path) -> Option<&Path> {
    let named = |path: &Path, expected: &str| {
        path.file_name()
            .and_then(|name| name.to_str())
            .is_some_and(|name| name.eq_ignore_ascii_case(expected))
    };
    let contents = exe_dir.parent()?;
    if !named(exe_dir, "MacOS") || !named(contents, "Contents") {
        return None;
    }
    contents.parent().filter(|bundle| {
        bundle
            .extension()
            .and_then(|ext| ext.to_str())
            .is_some_and(|ext| ext.eq_ignore_ascii_case("app"))
    })
}

pub fn pointer_path_for(portable_root: &Path, adjacent_writable: bool, per_user_home: &Path) -> PathBuf {
    if adjacent_writable {
        portable_root.join(POINTER_FILE)
    } else {
        per_user_home.join(POINTER_FILE)
    }
}

/// Where the pointer and uninstall hint live. A macOS app writes nothing beside itself, but still
/// honors a pointer that an earlier version put there.
fn pointer_path(inputs: &DataDirInputs) -> PathBuf {
    if inputs.mac_app_bundle && !inputs.portable_root.join(POINTER_FILE).is_file() {
        return inputs.per_user_home.join(POINTER_FILE);
    }
    pointer_path_for(&inputs.portable_root, inputs.adjacent_writable, &inputs.per_user_home)
}

pub fn default_data_dir(inputs: &DataDirInputs) -> PathBuf {
    resolve_from_inputs(&DataDirInputs {
        env_override: None,
        pointer_contents: None,
        ..inputs.clone()
    })
    .path
}

pub fn resolve_from_inputs(inputs: &DataDirInputs) -> ResolvedDataDir {
    if let Some(raw) = inputs.env_override.as_deref() {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            return ResolvedDataDir {
                path: PathBuf::from(trimmed),
                mode: DataDirMode::EnvOverride,
            };
        }
    }

    let username = sanitize_username(&inputs.username);
    if let Some(custom) = pointer_path_for_user(inputs.pointer_contents.as_deref(), &username) {
        return ResolvedDataDir {
            path: custom,
            mode: DataDirMode::CustomPointer,
        };
    }

    // macOS keeps app data in Application Support. Beside the app may be /Applications, a disk
    // image, or the read-only App Translocation copy of a downloaded app. A library that 0.2.17
    // or earlier created beside the app stays where it is.
    if inputs.mac_app_bundle {
        let keep_adjacent = inputs.adjacent_writable && inputs.adjacent_library && !inputs.per_user_library;
        return if keep_adjacent {
            ResolvedDataDir {
                path: inputs.portable_root.join("Data"),
                mode: DataDirMode::AppLayout,
            }
        } else {
            ResolvedDataDir {
                path: inputs.per_user_home.join("Data"),
                mode: DataDirMode::PerUser,
            }
        };
    }

    if inputs.adjacent_writable {
        return ResolvedDataDir {
            path: inputs.portable_root.join("Data"),
            mode: DataDirMode::AppLayout,
        };
    }

    if inputs.machine_install {
        return ResolvedDataDir {
            path: inputs.per_user_home.join("Data"),
            mode: DataDirMode::PerUser,
        };
    }

    ResolvedDataDir {
        path: inputs.portable_root.join("Data"),
        mode: DataDirMode::Unwritable,
    }
}

fn pointer_path_for_user(contents: Option<&str>, username: &str) -> Option<PathBuf> {
    let raw = contents?.trim();
    if raw.is_empty() {
        return None;
    }
    let parsed: DataLocationFile = serde_json::from_str(raw).ok()?;
    parsed
        .users
        .get(username)
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
}

fn read_pointer(path: &Path) -> DataLocationFile {
    fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

fn write_pointer(path: &Path, file: &DataLocationFile) -> Result<(), String> {
    let payload = serde_json::to_vec_pretty(file)
        .map_err(|error| format!("Could not serialize library pointer: {error}"))?;
    file_utils::atomic_write(path, &payload)
}

pub fn per_user_home() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        std::env::var_os("LOCALAPPDATA")
            .or_else(|| std::env::var_os("APPDATA"))
            .map(|value| PathBuf::from(value).join(PRODUCT_DIR))
            .unwrap_or_else(|| PathBuf::from("C:\\GenomicsCaddyData"))
    }
    #[cfg(target_os = "macos")]
    {
        std::env::var_os("HOME")
            .map(|home| PathBuf::from(home).join("Library/Application Support").join(PRODUCT_DIR))
            .unwrap_or_else(|| PathBuf::from("/tmp/GenomicsCaddyData"))
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        std::env::var_os("XDG_DATA_HOME")
            .map(|value| PathBuf::from(value).join(PRODUCT_DIR))
            .or_else(|| {
                std::env::var_os("HOME")
                    .map(|home| PathBuf::from(home).join(".local/share").join(PRODUCT_DIR))
            })
            .unwrap_or_else(|| PathBuf::from("/tmp/genomics-caddy"))
    }
}

pub fn current_username() -> String {
    std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_else(|_| "default".to_string())
}

pub(crate) fn dir_is_writable(path: &Path) -> bool {
    if path.exists() {
        let probe = path.join(".write_test");
        if fs::write(&probe, b"").is_ok() {
            let _ = fs::remove_file(probe);
            true
        } else {
            false
        }
    } else {
        fs::create_dir_all(path).is_ok()
    }
}

pub fn gather_inputs(app: Option<&AppHandle>) -> DataDirInputs {
    let exe_dir = paths::executable_dir(app).unwrap_or_else(|| PathBuf::from("."));
    let appimage = live_appimage(
        &exe_dir,
        std::env::var_os("APPIMAGE").as_deref().map(Path::new),
        std::env::var_os("APPDIR").as_deref().map(Path::new),
    );
    let portable_root = portable_root_from_exe(&exe_dir, appimage.as_deref());
    let machine_install = is_machine_install_dir(&portable_root);
    let adjacent_writable = dir_is_writable(&portable_root);
    let per_user_home = per_user_home();
    let mac_app_bundle = cfg!(target_os = "macos") && app_bundle_of(&exe_dir).is_some();
    // Only the macOS rules read these, and looking opens the profile database.
    let (adjacent_library, per_user_library) = if mac_app_bundle {
        mac_libraries(&portable_root.join("Data"), &per_user_home.join("Data"))
    } else {
        (false, false)
    };
    let mut inputs = DataDirInputs {
        env_override: std::env::var("GENOMICS_DATA_DIR").ok(),
        portable_root,
        username: current_username(),
        per_user_home,
        adjacent_writable,
        machine_install,
        mac_app_bundle,
        adjacent_library,
        per_user_library,
        pointer_contents: None,
    };
    inputs.pointer_contents = fs::read_to_string(pointer_path(&inputs)).ok();
    inputs
}

pub fn finish_library_startup(resolved: &Path, inputs: &DataDirInputs) {
    apply_pending_deletes(resolved, inputs);
    let _ = write_uninstall_hint(resolved, inputs);
}

fn write_uninstall_hint(data_dir: &Path, inputs: &DataDirInputs) -> Result<(), String> {
    let hint_path = pointer_path(inputs)
        .with_file_name(UNINSTALL_HINT_FILE);
    let text = format!("{}\n", data_dir.display());
    #[cfg(windows)]
    {
        let mut encoded: Vec<u8> = Vec::new();
        for unit in text.encode_utf16() {
            encoded.extend_from_slice(&unit.to_le_bytes());
        }
        file_utils::atomic_write(&hint_path, &encoded)
    }
    #[cfg(not(windows))]
    {
        file_utils::atomic_write(&hint_path, text.as_bytes())
    }
}

fn apply_pending_deletes(resolved: &Path, inputs: &DataDirInputs) {
    let username = sanitize_username(&inputs.username);
    let pointer_path = pointer_path(inputs);
    if !pointer_path.exists() {
        return;
    }
    let mut file = read_pointer(&pointer_path);
    let Some(old) = file.pending_delete.get(&username).cloned() else {
        return;
    };
    let old_path = PathBuf::from(old);
    if same_path(&old_path, resolved) {
        file.pending_delete.remove(&username);
        let _ = write_pointer(&pointer_path, &file);
        return;
    }
    if library_lock::lock_held_elsewhere(&old_path) {
        return;
    }
    if erase_library_leaves(&old_path, is_app_folder(&old_path, inputs)).is_ok() {
        file.pending_delete.remove(&username);
        let _ = write_pointer(&pointer_path, &file);
    }
}

pub fn migrate_legacy_if_needed(resolved: &Path, inputs: &DataDirInputs, app: Option<&AppHandle>) {
    // A profile database, even an emptied one, means this library has been used: never copy over it.
    if resolved.join("user_genome.db").exists() || has_user_data(resolved) || has_downloads(resolved) {
        return;
    }
    for candidate in legacy_candidates(inputs, app) {
        if candidate == resolved {
            continue;
        }
        if !has_user_data(&candidate) && !has_downloads(&candidate) {
            continue;
        }
        match copy_library_staged(&candidate, resolved, true) {
            Ok(()) => break,
            Err(error) => eprintln!("[library] {error}"),
        }
    }
}

fn legacy_candidates(inputs: &DataDirInputs, app: Option<&AppHandle>) -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Some(handle) = app {
        if let Ok(dir) = handle.path().app_data_dir() {
            out.push(dir);
        }
    }
    out.push(inputs.per_user_home.clone());
    if let Some(roaming) = std::env::var_os("APPDATA") {
        out.push(PathBuf::from(roaming).join(PRODUCT_DIR));
    }
    if let Some(home) = std::env::var_os("HOME") {
        let home = PathBuf::from(home);
        out.push(home.join(".local/share/genomics-caddy"));
        out.push(home.join(".local/share/com.dna.explorer"));
        out.push(home.join("Library/Application Support/com.dna.explorer"));
    }
    out
}

fn path_is_inside(child: &Path, parent: &Path) -> bool {
    child.starts_with(parent)
}

pub(crate) fn same_path(a: &Path, b: &Path) -> bool {
    a == b || matches!((a.canonicalize(), b.canonicalize()), (Ok(a), Ok(b)) if a == b)
}

/// The app's own default `Data` folders. Anywhere else may also hold a person's own files.
fn is_app_folder(dir: &Path, inputs: &DataDirInputs) -> bool {
    [&inputs.per_user_home, &inputs.portable_root]
        .iter()
        .any(|root| same_path(dir, &root.join("Data")))
}

/// UTF-8 names in `dir`, sorted. Every name the app writes is ASCII.
fn child_names(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    names.sort_unstable();
    names
}

fn is_ignored_name(name: &str) -> bool {
    IGNORED_NAMES.contains(&name) || name.starts_with("._") || library_lock::is_lock_file(name)
}

/// True when `path` is a file, or a folder with a file somewhere in it. What cannot be read counts.
fn holds_files(path: &Path) -> bool {
    match fs::symlink_metadata(path) {
        Err(error) => error.kind() != ErrorKind::NotFound,
        Ok(metadata) if !metadata.is_dir() => true,
        Ok(_) => match fs::read_dir(path) {
            Err(_) => true,
            Ok(entries) => entries.flatten().any(|entry| {
                !entry.file_name().to_str().is_some_and(is_ignored_name) && holds_files(&entry.path())
            }),
        },
    }
}

fn query_has_rows(path: &Path) -> rusqlite::Result<bool> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE)?;
    conn.busy_timeout(Duration::from_secs(2))?;
    // `samples` is the profile list; `genotypes` covers the oldest single-database layout.
    for table in ["samples", "genotypes"] {
        let present: bool = conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1)",
            [table],
            |row| row.get(0),
        )?;
        if present
            && conn.query_row(&format!("SELECT EXISTS(SELECT 1 FROM {table})"), [], |row| {
                row.get::<_, bool>(0)
            })?
        {
            return Ok(true);
        }
    }
    Ok(false)
}

/// True when the library holds something a person made: a profile. Empty folders and an empty
/// profile database do not count; anything that cannot be read does, so it is never treated as free.
pub(crate) fn has_user_data(dir: &Path) -> bool {
    if dir.join("user_genome.db.enc").exists() {
        return true;
    }
    let profile_folder = match fs::read_dir(paths::samples_dir(dir)) {
        Ok(entries) => entries
            .flatten()
            .any(|entry| entry.path().is_dir() && holds_files(&entry.path())),
        Err(error) => error.kind() != ErrorKind::NotFound,
    };
    if profile_folder {
        return true;
    }
    if child_names(dir).iter().any(|name| name.starts_with(LEFTOVER_PREFIX)) {
        return true;
    }
    let registry = paths::db_path(dir);
    match registry.try_exists() {
        Ok(false) => false,
        Ok(true) => query_has_rows(&registry).unwrap_or(true),
        Err(_) => true,
    }
}

/// True when something was downloaded into the library.
fn has_downloads(dir: &Path) -> bool {
    ["GRCh37_to_GRCh38.chain.gz", "GRCh38_to_GRCh37.chain.gz"]
        .iter()
        .any(|name| dir.join(name).is_file())
        || ["references", "raw_downloads", "gnomad_indexes"]
            .iter()
            .any(|name| holds_files(&dir.join(name)))
}

/// Which of the macOS default libraries (beside the app, per-user) are real.
fn mac_libraries(adjacent: &Path, per_user: &Path) -> (bool, bool) {
    let adjacent_real =
        has_user_data(adjacent) || (has_downloads(adjacent) && !has_downloads(per_user));
    (adjacent_real, has_user_data(per_user))
}

/// What the app wrote in `dir`, relative to it. `whole` is for the app's own folders; elsewhere a
/// person may have their own `samples`, `references` or `exports`, so only the app's content counts.
fn library_items(dir: &Path, whole: bool) -> Vec<PathBuf> {
    let mut items: Vec<PathBuf> = library_file_names()
        .filter(|name| dir.join(name).is_file())
        .map(PathBuf::from)
        .collect();
    items.extend(
        child_names(dir)
            .into_iter()
            .filter(|name| name.starts_with(LEFTOVER_PREFIX))
            .map(PathBuf::from),
    );
    let whole_dirs = if whole { LIBRARY_DIRS } else { APP_NAME_DIRS };
    items.extend(
        whole_dirs
            .iter()
            .copied()
            .filter(|name| dir.join(name).is_dir())
            .map(PathBuf::from),
    );
    if whole {
        return items;
    }
    for parent in SHARED_NAME_DIRS.iter().copied() {
        let ours = |name: &str| match parent {
            "samples" => !name.is_empty() && name.bytes().all(|byte| byte.is_ascii_digit()),
            "references" => name.starts_with("gwas-catalog-"),
            "exports" => name == "pack_drafts",
            _ => RAW_DOWNLOAD_DIRS.contains(&name) || LIBRARY_DATABASES.iter().any(|db| name.starts_with(db)),
        };
        items.extend(
            child_names(&dir.join(parent))
                .into_iter()
                .filter(|name| ours(name))
                .map(|name| Path::new(parent).join(name)),
        );
    }
    items
}

/// Removes the folders that held `items`, when nothing else is left in them.
fn remove_emptied_parents(root: &Path, items: &[PathBuf]) {
    let parents: BTreeSet<&Path> = items
        .iter()
        .filter_map(|item| item.parent())
        .filter(|parent| !parent.as_os_str().is_empty())
        .collect();
    for parent in parents {
        let _ = fs::remove_dir(root.join(parent));
    }
}

fn copy_library(src: &Path, dest: &Path, whole: bool) -> Result<(), String> {
    for item in library_items(src, whole) {
        let from = src.join(&item);
        let to = dest.join(&item);
        if from.is_dir() {
            copy_dir_recursive(&from, &to)?;
        } else {
            if let Some(parent) = to.parent() {
                fs::create_dir_all(parent)
                    .map_err(|error| format!("Could not create {}: {error}", parent.display()))?;
            }
            fs::copy(&from, &to).map_err(|error| format!("Could not copy {}: {error}", from.display()))?;
        }
    }
    Ok(())
}

/// Every copied file must be as long as its original.
fn verify_copy(copy: &Path, original: &Path) -> Result<(), String> {
    for name in child_names(copy) {
        let (copied, source) = (copy.join(&name), original.join(&name));
        if copied.is_dir() {
            verify_copy(&copied, &source)?;
            continue;
        }
        let length = |path: &Path| fs::metadata(path).map(|metadata| metadata.len()).ok();
        if length(&copied) != length(&source) {
            return Err(format!("The copy of {} is incomplete.", source.display()));
        }
    }
    Ok(())
}

/// Renames `from` to `to`, going into folders both sides already have.
fn merge_rename(from: &Path, to: &Path, moved: &mut Vec<(PathBuf, PathBuf)>) -> Result<(), String> {
    if from.is_dir() && to.is_dir() {
        for name in child_names(from) {
            merge_rename(&from.join(&name), &to.join(&name), moved)?;
        }
        return Ok(());
    }
    fs::rename(from, to).map_err(|error| format!("Could not put {} in place: {error}", to.display()))?;
    moved.push((from.to_path_buf(), to.to_path_buf()));
    Ok(())
}

/// Moves a finished copy from `staging` into `dest`, all or nothing. The profile database goes
/// last, so a folder interrupted here never looks like a complete library.
fn publish_copy(staging: &Path, dest: &Path) -> Result<(), String> {
    for database in LIBRARY_DATABASES {
        if staging.join(database).is_file() {
            // A leftover write-ahead log must not be replayed into the copied database.
            for suffix in DATABASE_SUFFIXES.iter().filter(|suffix| !suffix.is_empty()) {
                let _ = fs::remove_file(dest.join(format!("{database}{suffix}")));
            }
        }
    }
    let mut names = child_names(staging);
    names.sort_by_key(|name| name.starts_with("user_genome.db"));
    let mut moved = Vec::new();
    for name in names {
        if let Err(error) = merge_rename(&staging.join(&name), &dest.join(&name), &mut moved) {
            for (from, to) in moved.into_iter().rev() {
                let _ = fs::rename(to, from);
            }
            return Err(error);
        }
    }
    Ok(())
}

/// Copies the library in `src` into `dest` through a staging folder inside it, so a failure never
/// leaves a partial library behind.
fn copy_library_staged(src: &Path, dest: &Path, whole: bool) -> Result<(), String> {
    let staging = dest.join(INCOMING_DIR);
    if staging.exists() {
        fs::remove_dir_all(&staging)
            .map_err(|error| format!("Could not clear {}: {error}", staging.display()))?;
    }
    fs::create_dir_all(&staging)
        .map_err(|error| format!("Could not create {}: {error}", staging.display()))?;
    let result = copy_library(src, &staging, whole)
        .and_then(|()| verify_copy(&staging, src))
        .and_then(|()| publish_copy(&staging, dest));
    let _ = fs::remove_dir_all(&staging);
    result
}

fn copy_dir_recursive(src: &Path, dest: &Path) -> Result<(), String> {
    fs::create_dir_all(dest).map_err(|error| format!("Could not create {}: {error}", dest.display()))?;
    for entry in fs::read_dir(src).map_err(|error| format!("Could not read {}: {error}", src.display()))? {
        let entry = entry.map_err(|error| format!("Could not read directory entry: {error}"))?;
        let from = entry.path();
        let to = dest.join(entry.file_name());
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Could not inspect {}: {error}", from.display()))?;
        if file_type.is_dir() {
            copy_dir_recursive(&from, &to)?;
        } else if file_type.is_file() {
            fs::copy(&from, &to).map_err(|error| format!("Could not copy {}: {error}", from.display()))?;
        }
    }
    Ok(())
}

fn erase_library_leaves(dir: &Path, whole: bool) -> Result<(), String> {
    let items = library_items(dir, whole);
    for item in &items {
        let path = dir.join(item);
        let removed = if path.is_dir() {
            fs::remove_dir_all(&path)
        } else {
            fs::remove_file(&path)
        };
        removed.map_err(|error| format!("Could not remove {}: {error}", path.display()))?;
    }
    if !whole {
        remove_emptied_parents(dir, &items);
    }
    Ok(())
}

/// Libraries in the app's own support folder that are not in use: set aside or half moved.
fn parked_libraries(per_user_home: &Path) -> Vec<PathBuf> {
    child_names(per_user_home)
        .into_iter()
        .filter(|name| name == ADOPT_STAGING_DIR || name.starts_with("Data.previous"))
        .map(|name| per_user_home.join(name))
        .collect()
}

fn webview_cache_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    #[cfg(target_os = "windows")]
    {
        if let Some(base) = std::env::var_os("LOCALAPPDATA") {
            dirs.push(PathBuf::from(base).join("com.dna.explorer"));
        }
    }
    #[cfg(target_os = "macos")]
    {
        if let Some(home) = std::env::var_os("HOME") {
            let home = PathBuf::from(home);
            // The current macOS bundle ID (tauri.macos.conf.json) and the one used through 0.2.17.
            for id in ["com.glassprovidence.labs.genomicscaddy", "com.dna.explorer"] {
                dirs.push(home.join("Library/Caches").join(id));
                dirs.push(home.join("Library/WebKit").join(id));
            }
        }
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let base = std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .or_else(|| std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".local/share")));
        if let Some(base) = base {
            dirs.push(base.join("com.dna.explorer"));
        }
    }
    dirs
}

fn truncate_path(path: &Path) -> String {
    let display = path.to_string_lossy();
    if display.chars().count() <= 42 {
        return display.into_owned();
    }
    let mut chars = display.chars();
    let start: String = chars.by_ref().take(12).collect();
    let rest: String = chars.collect();
    let tail: String = rest.chars().rev().take(24).collect::<String>().chars().rev().collect();
    format!("{start}…{tail}")
}

pub fn status_from_resolved(resolved: &ResolvedDataDir, inputs: &DataDirInputs) -> LibraryStatus {
    let default_dir = default_data_dir(inputs);
    let pointer = pointer_path(inputs);
    LibraryStatus {
        truncated_path: truncate_path(&resolved.path),
        data_dir: resolved.path.to_string_lossy().into_owned(),
        default_data_dir: default_dir.to_string_lossy().into_owned(),
        mode: resolved.mode,
        is_custom: resolved.mode == DataDirMode::CustomPointer,
        writable: dir_is_writable(&resolved.path),
        pointer_path: pointer.to_string_lossy().into_owned(),
    }
}

/// Folders macOS can sync to iCloud. Whether sync is on cannot be read reliably, so all count.
pub fn is_icloud_folder(path: &Path, home: &Path) -> bool {
    let home = home.canonicalize().unwrap_or_else(|_| home.to_path_buf());
    ["Desktop", "Documents", "Library/Mobile Documents"]
        .iter()
        .any(|name| path.starts_with(home.join(name)))
}

#[cfg(unix)]
fn owned_by_same_user(source: &Path, per_user_home: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;
    match (fs::metadata(source), fs::metadata(per_user_home)) {
        (Ok(a), Ok(b)) => a.uid() == b.uid(),
        _ => false,
    }
}

#[cfg(not(unix))]
fn owned_by_same_user(_source: &Path, _per_user_home: &Path) -> bool {
    true
}

/// Written when an older library in an iCloud-synced folder is picked; the next start moves it
/// into Application Support, before any database is open.
const ADOPT_REQUEST_FILE: &str = "adopt-library.txt";

/// The library in `folder`, or in its `Data/` (the folder an older app sat in).
pub(crate) fn older_library_in(folder: &Path) -> Option<PathBuf> {
    [folder.to_path_buf(), folder.join("Data")]
        .into_iter()
        .find(|dir| dir.join("user_genome.db").is_file() || dir.join("user_genome.db.enc").is_file())
}

/// Records that `source` should become the app's library, replacing one without profiles. Nothing
/// else changes until the move succeeds. Returns the folder it will be in after the restart.
pub(crate) fn request_adoption(source: &Path, current: &Path, inputs: &DataDirInputs) -> Result<PathBuf, String> {
    let dest = inputs.per_user_home.join("Data");
    if [current, dest.as_path()]
        .iter()
        .any(|held| !same_path(held, source) && has_user_data(held))
    {
        return Err("This library already has profiles, so an older library cannot be brought in over it.".to_string());
    }
    fs::create_dir_all(&inputs.per_user_home)
        .map_err(|error| format!("Could not create {}: {error}", inputs.per_user_home.display()))?;
    file_utils::atomic_write(
        &inputs.per_user_home.join(ADOPT_REQUEST_FILE),
        source.to_string_lossy().as_bytes(),
    )?;
    Ok(dest)
}

/// The library waiting to be moved into Application Support.
pub(crate) fn pending_adoption(inputs: &DataDirInputs) -> Option<PathBuf> {
    let picked = fs::read_to_string(inputs.per_user_home.join(ADOPT_REQUEST_FILE)).ok()?;
    let picked = picked.trim();
    (!picked.is_empty()).then(|| PathBuf::from(picked))
}

/// Forgets a waiting move. One that is already half done is kept, so that it can finish.
pub(crate) fn cancel_adoption(inputs: &DataDirInputs) {
    if !inputs.per_user_home.join(ADOPT_STAGING_DIR).is_dir() {
        let _ = fs::remove_file(inputs.per_user_home.join(ADOPT_REQUEST_FILE));
    }
}

/// macOS: move a library into Application Support, so it is not left on the Desktop (which iCloud
/// can sync) or in /Applications. That is the one the user picked, or else one that 0.2.17 or
/// earlier kept beside the app. A library on another drive (`/Volumes`) or in a folder the user
/// chose stays put. On an error the request and the pointer stay as they were.
pub fn adopt_adjacent_mac_library(inputs: &DataDirInputs) -> Result<bool, String> {
    if !inputs.mac_app_bundle {
        return Ok(false);
    }
    let resuming = inputs.per_user_home.join(ADOPT_STAGING_DIR).is_dir();
    if let Some(source) = pending_adoption(inputs) {
        if !resuming && older_library_in(&source).is_none() {
            return Err(format!(
                "Could not open the older library at {}. If macOS asked for access to that folder, allow it in System Settings, Privacy & Security, Files and Folders, then restart.",
                source.display()
            ));
        }
        if !move_into_app_support(&source, inputs)? {
            return Err(format!(
                "The library at {} was not moved: the app's own library already has profiles, or that folder belongs to another account.",
                source.display()
            ));
        }
        reset_pointer(inputs)?;
        let _ = fs::remove_file(inputs.per_user_home.join(ADOPT_REQUEST_FILE));
        return Ok(true);
    }
    let chosen = inputs.env_override.as_deref().is_some_and(|raw| !raw.trim().is_empty())
        || pointer_path_for_user(inputs.pointer_contents.as_deref(), &sanitize_username(&inputs.username))
            .is_some();
    if chosen || inputs.portable_root.starts_with("/Volumes") {
        return Ok(false);
    }
    if !resuming && (!inputs.adjacent_library || inputs.per_user_library || !inputs.adjacent_writable) {
        return Ok(false);
    }
    move_into_app_support(&inputs.portable_root.join("Data"), inputs)
}

/// The first of `name`, `name-2`, … in `parent` that is free.
fn free_name(parent: &Path, name: &str) -> PathBuf {
    let mut path = parent.join(name);
    let mut number = 1;
    while path.exists() {
        number += 1;
        path = parent.join(format!("{name}-{number}"));
    }
    path
}

/// A write-ahead log beside a newer database must not join the one already moved.
fn is_stray_sidecar(source: &Path, staging: &Path, item: &Path) -> bool {
    let Some(name) = item.to_str() else {
        return false;
    };
    DATABASE_SUFFIXES.iter().filter(|suffix| !suffix.is_empty()).any(|suffix| {
        name.strip_suffix(suffix)
            .is_some_and(|database| source.join(database).exists() && staging.join(database).exists())
    })
}

/// Entries are renamed, never copied or deleted, through a staging folder so that an interrupted
/// move resumes on the next launch. A library with profiles is never replaced.
fn move_into_app_support(source: &Path, inputs: &DataDirInputs) -> Result<bool, String> {
    let dest = inputs.per_user_home.join("Data");
    let staging = inputs.per_user_home.join(ADOPT_STAGING_DIR);
    fs::create_dir_all(&inputs.per_user_home)
        .map_err(|error| format!("Could not create {}: {error}", inputs.per_user_home.display()))?;
    if source.is_dir() && !owned_by_same_user(source, &inputs.per_user_home) {
        return Ok(false);
    }
    if has_user_data(&dest) {
        return Ok(false);
    }
    if library_lock::lock_held_elsewhere(source)
        || library_lock::other_app_running()
        || library_lock::database_open_elsewhere(&paths::db_path(source))
    {
        return Err("Another copy of Genomics Caddy has the older library open, so it was not moved. Quit it, then open this app again.".to_string());
    }
    fs::create_dir_all(&staging)
        .map_err(|error| format!("Could not create {}: {error}", staging.display()))?;

    let items = library_items(source, is_app_folder(source, inputs));
    let mut moved: Vec<&PathBuf> = Vec::new();
    let undo = |moved: &[&PathBuf]| {
        for item in moved {
            let _ = fs::rename(staging.join(item), source.join(item));
        }
        for dir in SHARED_NAME_DIRS {
            let _ = fs::remove_dir(staging.join(dir));
        }
        let _ = fs::remove_dir(&staging);
    };
    for item in &items {
        let from = source.join(item);
        let to = staging.join(item);
        // A resumed move never overwrites what it already moved.
        if to.exists() || is_stray_sidecar(source, &staging, item) {
            continue;
        }
        let parent = to.parent().unwrap_or(&staging);
        if let Err(error) = fs::create_dir_all(parent).and_then(|()| fs::rename(&from, &to)) {
            undo(&moved);
            return Err(format!("Could not move {}: {error}", from.display()));
        }
        moved.push(item);
    }
    // What is already there is set aside, never overwritten, and only once the move has worked.
    let mut aside = None;
    if dest.exists() && fs::remove_dir(&dest).is_err() {
        let path = free_name(&inputs.per_user_home, "Data.previous");
        if let Err(error) = fs::rename(&dest, &path) {
            undo(&moved);
            return Err(format!("Could not set aside {}: {error}", dest.display()));
        }
        aside = Some(path);
    }
    if let Err(error) = fs::rename(&staging, &dest) {
        if let Some(aside) = aside {
            let _ = fs::rename(aside, &dest);
        }
        undo(&moved);
        return Err(format!("Could not finish moving the library to {}: {error}", dest.display()));
    }
    // Only removed when nothing else is left in them.
    remove_emptied_parents(source, &items);
    if let Some(beside) = source.parent() {
        let _ = fs::remove_file(beside.join(UNINSTALL_HINT_FILE));
    }
    let _ = fs::remove_dir(source);
    Ok(true)
}

pub fn relocate_library(current: &Path, dest: &Path, mode: RelocateMode, inputs: &DataDirInputs) -> Result<PathBuf, String> {
    if !dest.exists() {
        fs::create_dir_all(dest)
            .map_err(|error| format!("Could not create {}: {error}", dest.display()))?;
    }
    let mut dest = dest
        .canonicalize()
        .map_err(|error| format!("Could not resolve {}: {error}", dest.display()))?;
    // "Use" on an older app folder means the library in its `Data/`.
    let found = older_library_in(&dest);
    if mode == RelocateMode::Use
        && let Some(library) = &found
    {
        dest.clone_from(library);
    }
    // Compare like with like: `dest` is canonical, so `current` must be too. A library reached through a
    // symlink (macOS /var is /private/var, and any symlinked home or drive) would otherwise never look
    // like it contains a destination inside itself, and Move could copy the library into itself.
    let current_canonical = current.canonicalize().unwrap_or_else(|_| current.to_path_buf());
    let current = current_canonical.as_path();
    if path_is_inside(&dest, current) && dest != current {
        return Err("Choose a folder outside the current library, not a folder inside it.".to_string());
    }
    if !dir_is_writable(&dest) {
        return Err(format!("That folder is not writable: {}", dest.display()));
    }
    if inputs.mac_app_bundle
        && std::env::var_os("HOME").is_some_and(|home| is_icloud_folder(&dest, Path::new(&home)))
    {
        if mode == RelocateMode::Use && found.is_some() {
            return request_adoption(&dest, current, inputs);
        }
        return Err("iCloud can upload Desktop, Documents and iCloud Drive. Choose a folder outside them.".to_string());
    }
    // "Use" opens a library or starts one in an empty folder. "Move" needs an empty folder, so it
    // overwrites nothing and "Erase" or uninstall never reaches anyone else's files.
    if mode == RelocateMode::Use && dest != current && found.is_none() && holds_files(&dest) {
        return Err("That folder has other files and no Genomics Caddy library (or it could not be read). Choose your library folder, its Data folder, or an empty folder.".to_string());
    }
    if mode == RelocateMode::Move && dest != current {
        if found.as_deref().is_some_and(has_user_data) || has_user_data(&dest) {
            return Err("That folder already has a Genomics Caddy library. Choose \"Use this folder\" to open it.".to_string());
        }
        if holds_files(&dest) {
            return Err("That folder is not empty. Move needs an empty folder, so nothing is overwritten. Make a new folder for the library.".to_string());
        }
        copy_library_staged(current, &dest, is_app_folder(current, inputs))?;
    }
    let username = sanitize_username(&inputs.username);
    let pointer_path = pointer_path(inputs);
    let mut file = read_pointer(&pointer_path);
    file.version = POINTER_VERSION;
    file.users
        .insert(username.clone(), dest.to_string_lossy().into_owned());
    if mode == RelocateMode::Move && current != dest {
        file.pending_delete
            .insert(username.clone(), current.to_string_lossy().into_owned());
    }
    // Never leave a queued delete pointing at the folder now in use.
    let queued_is_dest = file
        .pending_delete
        .get(&username)
        .is_some_and(|old| Path::new(old).canonicalize().is_ok_and(|old| old == dest));
    if queued_is_dest {
        file.pending_delete.remove(&username);
    }
    write_pointer(&pointer_path, &file)?;
    write_uninstall_hint(&dest, inputs)?;
    // A newer choice replaces a move that was still waiting.
    cancel_adoption(inputs);
    if mode == RelocateMode::Move
        && current != dest
        && erase_library_leaves(current, is_app_folder(current, inputs)).is_ok()
    {
        file.pending_delete.remove(&username);
        write_pointer(&pointer_path, &file)?;
    }
    Ok(dest)
}

pub fn reset_pointer(inputs: &DataDirInputs) -> Result<(), String> {
    let username = sanitize_username(&inputs.username);
    let pointer_path = pointer_path(inputs);
    if pointer_path.exists() {
        let mut file = read_pointer(&pointer_path);
        file.users.remove(&username);
        file.pending_delete.remove(&username);
        if file.users.is_empty() && file.pending_delete.is_empty() {
            let _ = fs::remove_file(&pointer_path);
        } else {
            write_pointer(&pointer_path, &file)?;
        }
    }
    write_uninstall_hint(&default_data_dir(inputs), inputs)
}

#[tauri::command]
pub fn get_library_status() -> Result<LibraryStatus, String> {
    let inputs = gather_inputs(None);
    let resolved = paths::resolve_data_dir_info();
    Ok(status_from_resolved(&resolved, &inputs))
}

#[tauri::command]
pub fn open_library_dir(app: AppHandle) -> Result<(), String> {
    let path = paths::resolve_data_dir();
    fs::create_dir_all(&path).map_err(|error| format!("Could not open {}: {error}", path.display()))?;
    app.opener()
        .open_path(path.to_string_lossy().as_ref(), None::<&str>)
        .map_err(|error| format!("Could not reveal the library folder: {error}"))
}

/// True when another process has `dir` open.
pub(crate) fn in_use_elsewhere(dir: &Path) -> bool {
    library_lock::lock_held_elsewhere(dir) || library_lock::other_app_running()
}

pub(crate) const OPEN_ELSEWHERE_MESSAGE: &str =
    "Another copy of Genomics Caddy, or a tool using this library, is open. Quit it, then try again.";

fn set_library_dir_blocking(dest: &str, mode: &str) -> Result<LibraryStatus, String> {
    let relocate = RelocateMode::parse(mode)?;
    let change = LibraryChange::start()?;
    let inputs = gather_inputs(None);
    let current = paths::resolve_data_dir();
    if relocate == RelocateMode::Move && in_use_elsewhere(&current) {
        return Err(OPEN_ELSEWHERE_MESSAGE.to_string());
    }
    let path = relocate_library(&current, Path::new(dest), relocate, &inputs)?;
    change.keep_until_restart();
    let resolved = ResolvedDataDir {
        path,
        mode: DataDirMode::CustomPointer,
    };
    Ok(status_from_resolved(&resolved, &inputs))
}

/// Async so that copying a large library does not freeze the window.
#[tauri::command]
pub async fn set_library_dir(dest: String, mode: String) -> Result<LibraryStatus, String> {
    tauri::async_runtime::spawn_blocking(move || set_library_dir_blocking(&dest, &mode))
        .await
        .map_err(|error| format!("The library change stopped unexpectedly: {error}"))?
}

#[tauri::command]
pub fn reset_library_dir() -> Result<LibraryStatus, String> {
    let change = LibraryChange::start()?;
    let inputs = gather_inputs(None);
    reset_pointer(&inputs)?;
    cancel_adoption(&inputs);
    change.keep_until_restart();
    let resolved = resolve_from_inputs(&DataDirInputs {
        pointer_contents: None,
        env_override: None,
        ..inputs.clone()
    });
    Ok(status_from_resolved(&resolved, &inputs))
}

/// The uninstaller's erase of a folder the person chose: only what the app wrote there.
pub fn erase_for_uninstall(dir: &Path) -> Result<(), String> {
    if !dir.is_dir() {
        return Ok(());
    }
    if in_use_elsewhere(dir) {
        return Err(OPEN_ELSEWHERE_MESSAGE.to_string());
    }
    erase_library_leaves(dir, false)?;
    crate::db::remove_all_profile_leftovers(dir)
}

fn erase_library_data_blocking() -> Result<(), String> {
    let change = LibraryChange::start()?;
    let inputs = gather_inputs(None);
    let data_dir = paths::resolve_data_dir();
    if in_use_elsewhere(&data_dir) {
        return Err(OPEN_ELSEWHERE_MESSAGE.to_string());
    }
    erase_library_leaves(&data_dir, is_app_folder(&data_dir, &inputs))?;
    // Folders from an interrupted profile replacement or deletion hold genotypes too.
    crate::db::remove_all_profile_leftovers(&data_dir)?;
    for parked in parked_libraries(&inputs.per_user_home) {
        erase_library_leaves(&parked, true)?;
        let _ = fs::remove_dir(parked);
    }
    let _ = fs::remove_file(inputs.per_user_home.join(ADOPT_REQUEST_FILE));
    reset_pointer(&inputs)?;
    for cache_root in webview_cache_dirs() {
        for leaf in ["WebKitCache", "CacheStorage", "GPUCache"] {
            let path = cache_root.join(leaf);
            if path.is_dir() {
                let _ = fs::remove_dir_all(&path);
            }
        }
    }
    // Or the next start would carry the old version's saved health context back in.
    #[cfg(target_os = "macos")]
    crate::webview_storage::forget_old_storage();
    change.keep_until_restart();
    Ok(())
}

#[tauri::command]
pub async fn erase_library_data() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(erase_library_data_blocking)
        .await
        .map_err(|error| format!("Erasing stopped unexpectedly: {error}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uninstall_erase_keeps_the_persons_own_files() {
        let folder = temp_dir("uninstall");
        fs::create_dir_all(folder.join("exports")).expect("folders");
        fs::write(folder.join("user_genome.db"), "synthetic").expect("database");
        fs::write(folder.join("exports/holiday.txt"), "mine").expect("own file");
        fs::write(folder.join("notes.txt"), "mine").expect("own file");
        erase_for_uninstall(&folder).expect("erase");
        assert!(!folder.join("user_genome.db").exists());
        assert!(folder.join("exports/holiday.txt").is_file());
        assert!(folder.join("notes.txt").is_file());
        let _ = fs::remove_dir_all(folder);
    }
    use std::sync::atomic::{AtomicUsize, Ordering};

    static TEST_COUNTER: AtomicUsize = AtomicUsize::new(0);

    fn temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_library_{label}_{}_{}",
            std::process::id(),
            TEST_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    fn base_inputs(root: PathBuf) -> DataDirInputs {
        DataDirInputs {
            env_override: None,
            portable_root: root.clone(),
            username: "Ada Lovelace".to_string(),
            per_user_home: root.join("per-user"),
            adjacent_writable: true,
            machine_install: false,
            mac_app_bundle: false,
            adjacent_library: false,
            per_user_library: false,
            pointer_contents: None,
        }
    }

    #[test]
    fn erase_removes_each_profiles_saved_report() {
        // The saved report is derived from private genotype data and lives in the profile folder, so the
        // erase-all path must take it away together with the profile database.
        let data_dir = temp_dir("erase_report");
        let sample_dir = crate::paths::sample_dir(&data_dir, 3);
        fs::create_dir_all(&sample_dir).expect("sample dir");
        fs::write(sample_dir.join("genome.db"), b"synthetic").expect("db stand-in");
        fs::write(sample_dir.join(crate::report_cache::CACHE_FILE_NAME), b"synthetic").expect("saved report");
        erase_library_leaves(&data_dir, true).expect("erase");
        assert!(!sample_dir.join(crate::report_cache::CACHE_FILE_NAME).exists());
        assert!(!sample_dir.exists());
        let _ = fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn env_override_wins_over_pointer_and_defaults() {
        let root = temp_dir("env");
        let mut inputs = base_inputs(root);
        inputs.env_override = Some("/tmp/explicit-data".to_string());
        inputs.pointer_contents = Some(r#"{"version":1,"users":{"Ada_Lovelace":"/tmp/pointer"}}"#.into());
        let resolved = resolve_from_inputs(&inputs);
        assert_eq!(resolved.path, PathBuf::from("/tmp/explicit-data"));
        assert_eq!(resolved.mode, DataDirMode::EnvOverride);
    }

    #[test]
    fn pointer_uses_sanitized_username() {
        let root = temp_dir("pointer");
        let mut inputs = base_inputs(root);
        inputs.pointer_contents = Some(
            r#"{"version":1,"users":{"Ada_Lovelace":"/media/usb/Genomes"}}"#.into(),
        );
        let resolved = resolve_from_inputs(&inputs);
        assert_eq!(resolved.path, PathBuf::from("/media/usb/Genomes"));
        assert_eq!(resolved.mode, DataDirMode::CustomPointer);
        assert_eq!(sanitize_username("Ada Lovelace"), "Ada_Lovelace");
    }

    #[test]
    fn portable_writable_layout_uses_adjacent_data() {
        let root = temp_dir("portable");
        let inputs = base_inputs(root.clone());
        let resolved = resolve_from_inputs(&inputs);
        assert_eq!(resolved.path, root.join("Data"));
        assert_eq!(resolved.mode, DataDirMode::AppLayout);
    }

    #[test]
    fn machine_install_uses_per_user_data() {
        let root = temp_dir("machine");
        let mut inputs = base_inputs(root);
        inputs.adjacent_writable = false;
        inputs.machine_install = true;
        let resolved = resolve_from_inputs(&inputs);
        assert_eq!(resolved.path, inputs.per_user_home.join("Data"));
        assert_eq!(resolved.mode, DataDirMode::PerUser);
    }

    #[test]
    fn unwritable_portable_stays_adjacent_instead_of_relocating() {
        let root = temp_dir("usb");
        let mut inputs = base_inputs(root.clone());
        inputs.adjacent_writable = false;
        inputs.machine_install = false;
        let resolved = resolve_from_inputs(&inputs);
        assert_eq!(resolved.path, root.join("Data"));
        assert_eq!(resolved.mode, DataDirMode::Unwritable);
    }

    #[test]
    fn appimage_env_is_ignored_when_the_exe_is_not_inside_the_mount() {
        let exe = PathBuf::from("/home/ada/Apps");
        let image = PathBuf::from("/home/ada/.local/bin/GenomicsCaddy.AppImage");
        let mount = PathBuf::from("/tmp/.mount_GenomiXXXX");
        assert_eq!(live_appimage(&exe, Some(&image), Some(&mount)), None);
        assert_eq!(
            live_appimage(&mount.join("usr/bin"), Some(&image), Some(&mount)),
            Some(image)
        );
    }

    #[test]
    fn appimage_portable_root_is_the_image_parent() {
        let image = PathBuf::from("/media/usb/GenomicsCaddy.AppImage");
        let exe = PathBuf::from("/tmp/.mount_GenomiXXXX/usr/bin");
        assert_eq!(
            portable_root_from_exe(&exe, Some(&image)),
            PathBuf::from("/media/usb")
        );
    }

    #[test]
    fn macos_app_portable_root_is_beside_the_bundle() {
        let exe = PathBuf::from("/Users/ada/Apps/Genomics Caddy.app/Contents/MacOS");
        assert_eq!(
            portable_root_from_exe(&exe, None),
            PathBuf::from("/Users/ada/Apps")
        );
        assert!(is_machine_install_dir(Path::new("/Applications")));
        assert!(is_machine_install_dir(Path::new(r"C:\Program Files\Genomics Caddy")));
        assert!(!is_machine_install_dir(Path::new("/media/usb/Genomics Caddy")));
    }

    fn mac_inputs(beside_app: &str, per_user: &str) -> DataDirInputs {
        let mut inputs = base_inputs(PathBuf::from(beside_app));
        inputs.per_user_home = PathBuf::from(per_user);
        inputs.mac_app_bundle = true;
        inputs
    }

    #[test]
    fn macos_translocated_app_uses_application_support() {
        // A downloaded, unmoved app runs from a read-only copy with no Data folder beside it.
        let mut inputs = mac_inputs(
            "/private/var/folders/2c/xyz/T/AppTranslocation/0D75/d",
            "/Users/ada/Library/Application Support/Genomics Caddy",
        );
        inputs.adjacent_writable = false;
        let resolved = resolve_from_inputs(&inputs);
        assert_eq!(resolved.path, inputs.per_user_home.join("Data"));
        assert_eq!(resolved.mode, DataDirMode::PerUser);
    }

    #[test]
    fn macos_new_install_writes_nothing_beside_the_app() {
        // /Applications is writable for an admin account; that must not make it the library.
        let mut inputs = mac_inputs("/Applications", "/Users/ada/Library/Application Support/Genomics Caddy");
        inputs.machine_install = true;
        assert_eq!(resolve_from_inputs(&inputs).path, inputs.per_user_home.join("Data"));
        assert_eq!(pointer_path(&inputs), inputs.per_user_home.join("data-location.json"));
        assert_eq!(default_data_dir(&inputs), inputs.per_user_home.join("Data"));
    }

    #[test]
    fn macos_keeps_a_library_already_beside_the_app() {
        let mut inputs = mac_inputs("/Users/ada/Desktop", "/Users/ada/Library/Application Support/Genomics Caddy");
        inputs.adjacent_library = true;
        let resolved = resolve_from_inputs(&inputs);
        assert_eq!(resolved.path, inputs.portable_root.join("Data"));
        assert_eq!(resolved.mode, DataDirMode::AppLayout);
        // Once Application Support holds a library, it wins.
        inputs.per_user_library = true;
        assert_eq!(resolve_from_inputs(&inputs).path, inputs.per_user_home.join("Data"));
    }

    #[test]
    fn relocate_move_carries_the_reference_databases() {
        let root = temp_dir("move-refs");
        let current = root.join("current");
        let dest = root.join("dest");
        fs::create_dir_all(current.join("tier2")).expect("current");
        let names = ["user_genome.db", "clinvar.db", "clinvar.db-wal", "gwas.db", "mane.db", "tier2/variant_locus.meta"];
        for name in names {
            fs::write(current.join(name), name).expect("seed");
        }
        fs::write(current.join("keep-me.txt"), b"user file").expect("unrelated");
        relocate_library(&current, &dest, RelocateMode::Move, &base_inputs(root.clone())).expect("move");
        for name in names {
            assert!(dest.join(name).is_file(), "{name} did not move");
            assert!(!current.join(name).exists(), "{name} was left behind");
        }
        assert!(current.join("keep-me.txt").is_file());
        let _ = fs::remove_dir_all(root);
    }

    fn adoptable_inputs(root: &Path) -> DataDirInputs {
        let beside = root.join("Desktop/folder");
        fs::create_dir_all(beside.join("Data/samples/1")).expect("samples");
        for name in ["user_genome.db", "clinvar.db", "samples/1/genome.db", "notes.txt"] {
            fs::write(beside.join("Data").join(name), name).expect("seed");
        }
        DataDirInputs {
            mac_app_bundle: true,
            adjacent_library: true,
            pointer_contents: None,
            env_override: None,
            portable_root: beside,
            per_user_home: root.join("Application Support/Genomics Caddy"),
            adjacent_writable: true,
            per_user_library: false,
            ..base_inputs(root.to_path_buf())
        }
    }

    #[test]
    fn macos_moves_a_library_beside_the_app_into_application_support() {
        let root = temp_dir("adopt");
        let inputs = adoptable_inputs(&root);
        assert!(adopt_adjacent_mac_library(&inputs).expect("adopt"));
        let dest = inputs.per_user_home.join("Data");
        for name in ["user_genome.db", "clinvar.db", "samples/1/genome.db"] {
            assert_eq!(fs::read_to_string(dest.join(name)).expect(name), name);
            assert!(!inputs.portable_root.join("Data").join(name).exists());
        }
        assert!(inputs.portable_root.join("Data/notes.txt").is_file(), "unrelated files stay");
        assert!(!adopt_adjacent_mac_library(&inputs).expect("second run"));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn macos_finishes_an_interrupted_move() {
        let root = temp_dir("adopt-resume");
        let mut inputs = adoptable_inputs(&root);
        let staging = inputs.per_user_home.join(ADOPT_STAGING_DIR);
        fs::create_dir_all(&staging).expect("staging");
        fs::rename(inputs.portable_root.join("Data/user_genome.db"), staging.join("user_genome.db"))
            .expect("half moved");
        inputs.adjacent_library = false;
        assert!(adopt_adjacent_mac_library(&inputs).expect("resume"));
        assert!(inputs.per_user_home.join("Data/user_genome.db").is_file());
        assert!(inputs.per_user_home.join("Data/clinvar.db").is_file());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn macos_brings_in_a_picked_library_over_one_without_profiles() {
        let root = temp_dir("adopt-picked");
        let mut inputs = adoptable_inputs(&root);
        // The old app folder; the new app runs from somewhere without a library beside it.
        let old_app_folder = inputs.portable_root.clone();
        inputs.portable_root = root.join("Applications");
        inputs.adjacent_library = false;
        // One launch of the new app: empty folders, an empty profile list and a download.
        let dest = inputs.per_user_home.join("Data");
        launched_library(&dest);

        let source = older_library_in(&old_app_folder).expect("old library");
        assert_eq!(request_adoption(&source, &dest, &inputs), Ok(dest.clone()));
        assert!(adopt_adjacent_mac_library(&inputs).expect("adopt"));

        assert_eq!(fs::read_to_string(dest.join("user_genome.db")).expect("moved"), "user_genome.db");
        assert!(inputs.per_user_home.join("Data.previous").join(DOWNLOAD).is_file(), "download kept");
        assert!(!inputs.per_user_home.join(ADOPT_REQUEST_FILE).exists());
        // A library with profiles is never replaced.
        assert!(request_adoption(&source, &dest, &inputs).is_err());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn macos_leaves_external_drives_and_chosen_folders_alone() {
        let root = temp_dir("adopt-skip");
        let inputs = adoptable_inputs(&root);
        let drive = DataDirInputs {
            portable_root: PathBuf::from("/Volumes/USB/Genomics Caddy"),
            ..inputs.clone()
        };
        assert!(!adopt_adjacent_mac_library(&drive).expect("external drive"));
        let mut users = BTreeMap::new();
        users.insert(sanitize_username(&inputs.username), root.join("chosen").display().to_string());
        let pointer = DataLocationFile {
            version: POINTER_VERSION,
            users,
            pending_delete: BTreeMap::new(),
        };
        let chosen = DataDirInputs {
            pointer_contents: Some(serde_json::to_string(&pointer).expect("json")),
            ..inputs.clone()
        };
        assert!(!adopt_adjacent_mac_library(&chosen).expect("chosen folder"));
        assert!(inputs.portable_root.join("Data/user_genome.db").is_file());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn icloud_folders_are_recognized() {
        let home = Path::new("/Users/someone");
        assert!(is_icloud_folder(&home.join("Desktop/Genomics"), home));
        assert!(is_icloud_folder(&home.join("Documents"), home));
        assert!(is_icloud_folder(&home.join("Library/Mobile Documents/x"), home));
        assert!(!is_icloud_folder(&home.join("Library/Application Support/Genomics Caddy"), home));
        assert!(!is_icloud_folder(Path::new("/Volumes/USB/Desktop"), home));
    }

    #[test]
    fn relocate_move_never_overwrites_another_library() {
        let root = temp_dir("move-occupied");
        let current = root.join("Data");
        let dest = root.join("old");
        fs::create_dir_all(&current).expect("current");
        fs::create_dir_all(&dest).expect("dest");
        fs::write(current.join("user_genome.db"), b"new and empty").expect("current db");
        fs::write(dest.join("user_genome.db"), b"the old library").expect("old db");
        let inputs = base_inputs(root);
        let error = relocate_library(&current, &dest, RelocateMode::Move, &inputs).expect_err("occupied");
        assert!(error.contains("already has a Genomics Caddy library"));
        assert_eq!(fs::read(dest.join("user_genome.db")).expect("old db"), b"the old library");
    }

    #[test]
    fn relocate_use_opens_an_existing_library_untouched() {
        let root = temp_dir("use-existing");
        let current = root.join("Data");
        let dest = root.join("old");
        fs::create_dir_all(&current).expect("current");
        fs::create_dir_all(&dest).expect("dest");
        fs::write(dest.join("user_genome.db"), b"the old library").expect("old db");
        let inputs = base_inputs(root.clone());
        relocate_library(&current, &dest, RelocateMode::Use, &inputs).expect("use existing");
        assert_eq!(fs::read(dest.join("user_genome.db")).expect("old db"), b"the old library");
        let pointer = fs::read_to_string(root.join("data-location.json")).expect("pointer");
        assert!(pointer.contains("old"));
    }

    #[test]
    fn pointer_file_is_per_user_when_install_dir_is_not_writable() {
        let portable = PathBuf::from(r"C:\Program Files\Genomics Caddy");
        let home = PathBuf::from(r"C:\Users\ada\AppData\Local\Genomics Caddy");
        assert_eq!(
            pointer_path_for(&portable, false, &home),
            home.join("data-location.json")
        );
        assert_eq!(
            pointer_path_for(&PathBuf::from("/media/usb"), true, &home),
            PathBuf::from("/media/usb/data-location.json")
        );
    }

    #[test]
    fn relocate_refuses_a_nested_destination() {
        let root = temp_dir("nested");
        let current = root.join("Data");
        fs::create_dir_all(&current).expect("current");
        let dest = current.join("nested");
        fs::create_dir_all(&dest).expect("nested dest");
        let inputs = base_inputs(root);
        let error = relocate_library(&current, &dest, RelocateMode::Use, &inputs)
            .expect_err("nested dest");
        assert!(error.contains("outside the current library"));
    }

    #[cfg(unix)]
    #[test]
    fn relocate_refuses_a_nested_destination_when_the_library_is_reached_through_a_symlink() {
        let root = temp_dir("nested-symlink");
        let real = root.join("real");
        fs::create_dir_all(real.join("Data/nested")).expect("real library");
        let link = root.join("link");
        std::os::unix::fs::symlink(&real, &link).expect("symlink");
        // The app knows the library as link/Data; the chosen folder resolves to real/Data/nested.
        let inputs = base_inputs(root);
        let error = relocate_library(&link.join("Data"), &real.join("Data/nested"), RelocateMode::Move, &inputs)
            .expect_err("nested dest through a symlink");
        assert!(error.contains("outside the current library"));
        // Nothing was copied into the library itself.
        assert!(fs::read_dir(real.join("Data/nested")).expect("nested").next().is_none());
    }

    #[test]
    fn relocate_move_copies_known_leaves_and_writes_pointer() {
        let root = temp_dir("move");
        let current = root.join("Data");
        let dest = root.join("alt");
        fs::create_dir_all(current.join("samples")).expect("samples");
        fs::write(current.join("user_genome.db"), b"sqlite").expect("db");
        fs::write(current.join("samples/1.db"), b"sample").expect("sample db");
        let inputs = base_inputs(root.clone());
        let moved = relocate_library(&current, &dest, RelocateMode::Move, &inputs).expect("move");
        assert!(moved.join("user_genome.db").is_file());
        assert!(moved.join("samples/1.db").is_file());
        assert!(
            !current.join("user_genome.db").is_file(),
            "Move must delete the source library after a successful copy"
        );
        assert!(!current.join("samples/1.db").is_file());
        let pointer = fs::read_to_string(root.join("data-location.json")).expect("pointer");
        assert!(pointer.contains("Ada_Lovelace"));
        assert!(pointer.contains("alt"));
        let parsed: DataLocationFile =
            serde_json::from_str(&pointer).expect("pointer json");
        assert!(
            !parsed.pending_delete.contains_key("Ada_Lovelace"),
            "successful Move must clear pending_delete"
        );
        // The hint is UTF-16LE on Windows (so the NSIS uninstaller can read it) and UTF-8 elsewhere.
        let hint_bytes = fs::read(root.join("uninstall-library.txt")).expect("uninstall hint");
        #[cfg(windows)]
        let hint = {
            let units: Vec<u16> = hint_bytes
                .chunks_exact(2)
                .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
                .collect();
            String::from_utf16_lossy(&units)
        };
        #[cfg(not(windows))]
        let hint = String::from_utf8_lossy(&hint_bytes).into_owned();
        assert!(hint.contains("alt"));
    }

    #[test]
    fn relocate_use_empty_leaves_the_source_library() {
        let root = temp_dir("use-empty");
        let current = root.join("Data");
        let dest = root.join("fresh");
        fs::create_dir_all(&current).expect("current");
        fs::write(current.join("user_genome.db"), b"sqlite").expect("db");
        fs::create_dir_all(&dest).expect("dest");
        let inputs = base_inputs(root);
        relocate_library(&current, &dest, RelocateMode::Use, &inputs).expect("use empty");
        assert!(current.join("user_genome.db").is_file());
        assert!(!dest.join("user_genome.db").is_file());
    }

    #[test]
    fn pending_delete_erases_abandoned_source_on_startup() {
        let root = temp_dir("pending");
        let old = root.join("Data");
        let current = root.join("alt");
        fs::create_dir_all(&old).expect("old");
        fs::create_dir_all(&current).expect("current");
        fs::write(old.join("user_genome.db"), b"sqlite").expect("db");
        let pointer = DataLocationFile {
            version: 1,
            users: BTreeMap::from([(
                "Ada_Lovelace".to_string(),
                current.to_string_lossy().into_owned(),
            )]),
            pending_delete: BTreeMap::from([(
                "Ada_Lovelace".to_string(),
                old.to_string_lossy().into_owned(),
            )]),
        };
        write_pointer(&root.join("data-location.json"), &pointer).expect("pointer");
        let inputs = base_inputs(root);
        apply_pending_deletes(&current, &inputs);
        assert!(!old.join("user_genome.db").is_file());
    }

    const DOWNLOAD: &str = "references/gwas-catalog-associations_ontology-annotated.tsv";

    /// A profile database with `profiles` rows.
    fn write_registry(dir: &Path, profiles: usize) {
        let conn = Connection::open(dir.join("user_genome.db")).expect("registry");
        conn.execute_batch("CREATE TABLE samples (id INTEGER PRIMARY KEY);").expect("schema");
        for _ in 0..profiles {
            conn.execute("INSERT INTO samples DEFAULT VALUES", []).expect("profile");
        }
    }

    /// What one launch of the app leaves behind, plus a downloaded reference file.
    fn launched_library(dir: &Path) {
        paths::ensure_data_layout(dir).expect("layout");
        write_registry(dir, 0);
        fs::write(dir.join(DOWNLOAD), "downloaded").expect("download");
    }

    #[test]
    fn only_profiles_make_a_library_occupied() {
        let root = temp_dir("user-data");
        let empty = root.join("launched");
        launched_library(&empty);
        assert!(!has_user_data(&empty));
        assert!(has_downloads(&empty));
        assert!(!has_user_data(&root.join("absent")));

        let registered = root.join("registered");
        fs::create_dir_all(&registered).expect("dir");
        write_registry(&registered, 1);
        assert!(has_user_data(&registered));

        let folders = root.join("folders");
        fs::create_dir_all(folders.join("samples/1")).expect("samples");
        assert!(!has_user_data(&folders));
        fs::write(folders.join("samples/1/genome.db"), "synthetic").expect("db");
        assert!(has_user_data(&folders));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn macos_adopts_after_the_new_app_was_already_launched_once() {
        let root = temp_dir("adopt-after-launch");
        let mut inputs = adoptable_inputs(&root);
        let dest = inputs.per_user_home.join("Data");
        launched_library(&dest);
        (inputs.adjacent_library, inputs.per_user_library) =
            mac_libraries(&inputs.portable_root.join("Data"), &dest);
        assert_eq!(resolve_from_inputs(&inputs).path, inputs.portable_root.join("Data"));
        assert!(adopt_adjacent_mac_library(&inputs).expect("adopt"));
        assert_eq!(fs::read_to_string(dest.join("user_genome.db")).expect("moved"), "user_genome.db");
        assert!(inputs.per_user_home.join("Data.previous").join(DOWNLOAD).is_file());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn macos_failed_adoption_keeps_the_request_and_the_pointer() {
        let root = temp_dir("adopt-failed");
        let mut inputs = adoptable_inputs(&root);
        inputs.adjacent_library = false;
        let source = inputs.portable_root.join("Data");
        request_adoption(&source, &root.join("current"), &inputs).expect("request");
        let lock = fs::File::create(source.join(".gc-open-4000000000.lock")).expect("lock file");
        lock.try_lock().expect("lock");
        let error = adopt_adjacent_mac_library(&inputs).expect_err("open elsewhere");
        assert!(error.contains("open"));
        assert_eq!(pending_adoption(&inputs), Some(source.clone()));
        assert!(source.join("user_genome.db").is_file());

        drop(lock);
        fs::rename(&source, root.join("hidden")).expect("unreadable stand-in");
        assert!(adopt_adjacent_mac_library(&inputs).is_err());
        assert_eq!(pending_adoption(&inputs), Some(source.clone()));
        fs::rename(root.join("hidden"), &source).expect("back");
        assert!(adopt_adjacent_mac_library(&inputs).expect("retry"));
        assert_eq!(pending_adoption(&inputs), None);
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn a_resumed_move_never_overwrites_what_was_already_moved() {
        let root = temp_dir("adopt-resume-stray");
        let inputs = adoptable_inputs(&root);
        let source = inputs.portable_root.join("Data");
        let staging = inputs.per_user_home.join(ADOPT_STAGING_DIR);
        fs::create_dir_all(&staging).expect("staging");
        fs::write(staging.join("user_genome.db"), "moved first").expect("moved");
        fs::write(source.join("user_genome.db-wal"), "stray").expect("stray log");
        assert!(adopt_adjacent_mac_library(&inputs).expect("resume"));
        let dest = inputs.per_user_home.join("Data");
        assert_eq!(fs::read_to_string(dest.join("user_genome.db")).expect("kept"), "moved first");
        assert!(!dest.join("user_genome.db-wal").exists());
        assert!(source.join("user_genome.db").is_file(), "the newer file is left, not lost");
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn use_opens_the_data_folder_inside_an_older_app_folder() {
        let root = temp_dir("use-app-folder");
        let current = root.join("Data");
        let old_app = root.join("GenomicsCaddy");
        fs::create_dir_all(&current).expect("current");
        fs::create_dir_all(old_app.join("Data")).expect("old");
        fs::write(old_app.join("Data/user_genome.db"), "old").expect("db");
        fs::write(old_app.join("DNA-Tools.exe"), "app").expect("exe");
        let chosen = relocate_library(&current, &old_app, RelocateMode::Use, &base_inputs(root.clone()))
            .expect("use");
        assert_eq!(chosen, old_app.join("Data").canonicalize().expect("canonical"));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn use_and_move_refuse_a_folder_with_other_files() {
        let root = temp_dir("unrelated");
        let current = root.join("Data");
        let other = root.join("project");
        fs::create_dir_all(&current).expect("current");
        fs::create_dir_all(other.join("exports")).expect("other");
        fs::write(other.join("exports/mine.txt"), "mine").expect("file");
        let inputs = base_inputs(root.clone());
        for mode in [RelocateMode::Use, RelocateMode::Move] {
            assert!(relocate_library(&current, &other, mode, &inputs).is_err());
        }
        assert!(!root.join("data-location.json").exists());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn erase_outside_the_app_folder_keeps_the_persons_files() {
        let dir = temp_dir("erase-shared");
        let ours = [
            "user_genome.db",
            "samples/2/genome.db",
            DOWNLOAD,
            "exports/pack_drafts/draft.json",
            "raw_downloads/clinvar/a.vcf.gz",
        ];
        let theirs = ["samples/notes/a.txt", "references/paper.pdf", "exports/mine.csv", "readme.txt"];
        for name in ours.iter().chain(&theirs) {
            let path = dir.join(name);
            fs::create_dir_all(path.parent().expect("parent")).expect("folders");
            fs::write(path, name).expect("seed");
        }
        erase_library_leaves(&dir, false).expect("erase");
        for name in ours {
            assert!(!dir.join(name).exists(), "{name} was left");
        }
        for name in theirs {
            assert!(dir.join(name).is_file(), "{name} was erased");
        }
        assert!(!dir.join("raw_downloads").exists());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn a_failed_copy_leaves_nothing_in_the_destination() {
        let root = temp_dir("staged");
        let src = root.join("src");
        let dest = root.join("dest");
        fs::create_dir_all(&src).expect("src");
        // A folder where the profile database has to go makes the last step fail.
        fs::create_dir_all(dest.join("user_genome.db")).expect("blocker");
        for name in ["user_genome.db", "clinvar.db"] {
            fs::write(src.join(name), name).expect("seed");
        }
        assert!(copy_library_staged(&src, &dest, true).is_err());
        assert!(!dest.join("clinvar.db").exists());
        assert!(!dest.join(INCOMING_DIR).exists());
        assert!(src.join("clinvar.db").is_file());
        let _ = fs::remove_dir_all(root);
    }
}
