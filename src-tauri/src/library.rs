// ./src-tauri/src/library.rs
/*
Purpose: Resolve, display, and relocate the personal Genomics Caddy library folder.
Responsibilities:
- Pick a default Data folder from launch layout (portable vs per-user machine install;
  per-user for a macOS .app, unless a library already sits beside it).
- Honor GENOMICS_DATA_DIR and a per-user pointer file.
- Copy or empty a user-chosen folder, open it, or erase known library files.
How to run: covered by `pnpm run cargo:test`.
Key inputs: exe location, APPIMAGE, username, optional pointer JSON.
Key outputs: resolved Data path plus LibraryStatus for the sidebar.
Operational notes: Changing the folder writes a pointer and requires relaunch.
  Never delete a chosen parent folder wholesale — only known library leaves.
*/

use crate::file_utils;
use crate::paths::{self, DataDirMode, ResolvedDataDir};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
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
    let adjacent_library = paths::data_dir_has_content(&portable_root.join("Data"));
    let per_user_library = paths::data_dir_has_content(&per_user_home.join("Data"));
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
    if old_path == resolved {
        file.pending_delete.remove(&username);
        let _ = write_pointer(&pointer_path, &file);
        return;
    }
    if erase_library_leaves(&old_path).is_ok() {
        file.pending_delete.remove(&username);
        let _ = write_pointer(&pointer_path, &file);
    }
}

pub fn migrate_legacy_if_needed(resolved: &Path, inputs: &DataDirInputs, app: Option<&AppHandle>) {
    if paths::data_dir_has_content(resolved) {
        return;
    }
    for candidate in legacy_candidates(inputs, app) {
        if candidate == resolved {
            continue;
        }
        if !paths::data_dir_has_content(&candidate) {
            continue;
        }
        if copy_library(&candidate, resolved).is_ok() {
            break;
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

fn library_looks_occupied(dir: &Path) -> bool {
    paths::data_dir_has_content(dir)
}

fn copy_library(src: &Path, dest: &Path) -> Result<(), String> {
    if src == dest {
        return Ok(());
    }
    fs::create_dir_all(dest).map_err(|error| format!("Could not create {}: {error}", dest.display()))?;
    for name in library_file_names() {
        let from = src.join(&name);
        if from.is_file() {
            let to = dest.join(&name);
            fs::copy(&from, &to).map_err(|error| format!("Could not copy {}: {error}", from.display()))?;
        }
    }
    for name in LIBRARY_DIRS {
        let from = src.join(name);
        if from.is_dir() {
            copy_dir_recursive(&from, &dest.join(name))?;
        }
    }
    Ok(())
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

fn erase_library_leaves(dir: &Path) -> Result<(), String> {
    for name in library_file_names() {
        let path = dir.join(&name);
        if path.exists() {
            fs::remove_file(&path).map_err(|error| format!("Could not remove {}: {error}", path.display()))?;
        }
    }
    for name in LIBRARY_DIRS {
        let path = dir.join(name);
        if path.is_dir() {
            fs::remove_dir_all(&path)
                .map_err(|error| format!("Could not remove {}: {error}", path.display()))?;
        }
    }
    Ok(())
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
fn older_library_in(folder: &Path) -> Option<PathBuf> {
    [folder.to_path_buf(), folder.join("Data")]
        .into_iter()
        .find(|dir| dir.join("user_genome.db").is_file() || dir.join("user_genome.db.enc").is_file())
}

fn has_profiles(dir: &Path) -> bool {
    paths::samples_dir(dir)
        .read_dir()
        .is_ok_and(|entries| entries.flatten().any(|entry| entry.path().is_dir()))
}

/// Records that `source` should replace a library that has no profiles yet. Returns the folder it
/// will be in after the restart.
fn request_adoption(source: &Path, current: &Path, inputs: &DataDirInputs) -> Result<PathBuf, String> {
    if has_profiles(current) {
        return Err("This library already has profiles, so an older library cannot be brought in over it.".to_string());
    }
    fs::create_dir_all(&inputs.per_user_home)
        .map_err(|error| format!("Could not create {}: {error}", inputs.per_user_home.display()))?;
    file_utils::atomic_write(
        &inputs.per_user_home.join(ADOPT_REQUEST_FILE),
        source.to_string_lossy().as_bytes(),
    )?;
    reset_pointer(inputs)?;
    Ok(inputs.per_user_home.join("Data"))
}

/// macOS: move a library into Application Support, so it is not left on the Desktop (which iCloud
/// can sync) or in /Applications. That is the one the user picked, or else one that 0.2.17 or
/// earlier kept beside the app. A library on another drive (`/Volumes`) or in a folder the user
/// chose stays put.
pub fn adopt_adjacent_mac_library(inputs: &DataDirInputs) -> Result<bool, String> {
    if !inputs.mac_app_bundle {
        return Ok(false);
    }
    let request = inputs.per_user_home.join(ADOPT_REQUEST_FILE);
    if let Ok(picked) = fs::read_to_string(&request) {
        let source = PathBuf::from(picked.trim());
        let resuming = inputs.per_user_home.join(ADOPT_STAGING_DIR).is_dir();
        let moved = (resuming || older_library_in(&source).is_some())
            && move_into_app_support(&source, inputs, has_profiles)?;
        let _ = fs::remove_file(request);
        return Ok(moved);
    }
    let chosen = inputs.env_override.as_deref().is_some_and(|raw| !raw.trim().is_empty())
        || pointer_path_for_user(inputs.pointer_contents.as_deref(), &sanitize_username(&inputs.username))
            .is_some();
    if chosen || inputs.portable_root.starts_with("/Volumes") {
        return Ok(false);
    }
    let resuming = inputs.per_user_home.join(ADOPT_STAGING_DIR).is_dir();
    if !resuming && (!inputs.adjacent_library || inputs.per_user_library || !inputs.adjacent_writable) {
        return Ok(false);
    }
    move_into_app_support(&inputs.portable_root.join("Data"), inputs, library_looks_occupied)
}

/// Entries are renamed, never copied or deleted, through a staging folder so that an interrupted
/// move resumes on the next launch. `keep` says whether the library already there must stay.
fn move_into_app_support(
    source: &Path,
    inputs: &DataDirInputs,
    keep: fn(&Path) -> bool,
) -> Result<bool, String> {
    let dest = inputs.per_user_home.join("Data");
    let staging = inputs.per_user_home.join(ADOPT_STAGING_DIR);
    fs::create_dir_all(&inputs.per_user_home)
        .map_err(|error| format!("Could not create {}: {error}", inputs.per_user_home.display()))?;
    if source.is_dir() && !owned_by_same_user(source, &inputs.per_user_home) {
        return Ok(false);
    }
    // What is already there is set aside, never overwritten.
    if dest.exists() {
        if keep(&dest) {
            return Ok(false);
        }
        if fs::remove_dir(&dest).is_err() {
            let mut aside = inputs.per_user_home.join("Data.previous");
            let mut number = 1;
            while aside.exists() {
                number += 1;
                aside = inputs.per_user_home.join(format!("Data.previous-{number}"));
            }
            fs::rename(&dest, &aside)
                .map_err(|error| format!("Could not set aside {}: {error}", dest.display()))?;
        }
    }
    fs::create_dir_all(&staging)
        .map_err(|error| format!("Could not create {}: {error}", staging.display()))?;

    let names = library_file_names().chain(LIBRARY_DIRS.iter().map(|name| (*name).to_string()));
    let mut moved: Vec<String> = Vec::new();
    for name in names {
        let from = source.join(&name);
        if !from.exists() {
            continue;
        }
        if let Err(error) = fs::rename(&from, staging.join(&name)) {
            for done in &moved {
                let _ = fs::rename(staging.join(done), source.join(done));
            }
            let _ = fs::remove_dir(&staging);
            return Err(format!("Could not move {}: {error}", from.display()));
        }
        moved.push(name);
    }
    fs::rename(&staging, &dest)
        .map_err(|error| format!("Could not finish moving the library to {}: {error}", dest.display()))?;
    // Only removed when nothing else is left in them.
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
    let dest = dest
        .canonicalize()
        .map_err(|error| format!("Could not resolve {}: {error}", dest.display()))?;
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
        if mode == RelocateMode::Use
            && let Some(source) = older_library_in(&dest)
        {
            return request_adoption(&source, current, inputs);
        }
        return Err("iCloud can upload Desktop, Documents and iCloud Drive. Choose a folder outside them.".to_string());
    }
    // "Use" opens whatever is in the folder. "Move" copies over it, so it must not hold a library.
    if mode == RelocateMode::Move {
        if library_looks_occupied(&dest) && dest != current {
            return Err("That folder already has a Genomics Caddy library. Choose \"Use this folder\" to open it.".to_string());
        }
        copy_library(current, &dest)?;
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
    if mode == RelocateMode::Move && current != dest && erase_library_leaves(current).is_ok() {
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

#[tauri::command]
pub fn set_library_dir(dest: String, mode: String) -> Result<LibraryStatus, String> {
    let relocate = RelocateMode::parse(&mode)?;
    let inputs = gather_inputs(None);
    let current = paths::resolve_data_dir();
    let path = relocate_library(&current, Path::new(&dest), relocate, &inputs)?;
    let resolved = ResolvedDataDir {
        path,
        mode: DataDirMode::CustomPointer,
    };
    Ok(status_from_resolved(&resolved, &inputs))
}

#[tauri::command]
pub fn reset_library_dir() -> Result<LibraryStatus, String> {
    let inputs = gather_inputs(None);
    reset_pointer(&inputs)?;
    let resolved = resolve_from_inputs(&DataDirInputs {
        pointer_contents: None,
        env_override: None,
        ..inputs.clone()
    });
    Ok(status_from_resolved(&resolved, &inputs))
}

#[tauri::command]
pub fn erase_library_data() -> Result<(), String> {
    let inputs = gather_inputs(None);
    let data_dir = paths::resolve_data_dir();
    erase_library_leaves(&data_dir)?;
    // Folders from an interrupted profile replacement or deletion hold genotypes too.
    crate::db::remove_all_profile_leftovers(&data_dir)?;
    reset_pointer(&inputs)?;
    for cache_root in webview_cache_dirs() {
        for leaf in ["WebKitCache", "CacheStorage", "GPUCache"] {
            let path = cache_root.join(leaf);
            if path.is_dir() {
                let _ = fs::remove_dir_all(&path);
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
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
        erase_library_leaves(&data_dir).expect("erase");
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
        let dest = inputs.per_user_home.join("Data");
        fs::create_dir_all(dest.join("samples")).expect("fresh library");
        fs::write(dest.join("user_genome.db"), "fresh").expect("fresh database");

        let source = older_library_in(&old_app_folder).expect("old library");
        assert_eq!(request_adoption(&source, &dest, &inputs), Ok(dest.clone()));
        assert!(adopt_adjacent_mac_library(&inputs).expect("adopt"));

        assert_eq!(fs::read_to_string(dest.join("user_genome.db")).expect("moved"), "user_genome.db");
        assert_eq!(
            fs::read_to_string(inputs.per_user_home.join("Data.previous/user_genome.db")).expect("kept"),
            "fresh"
        );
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
}
