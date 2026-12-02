//! Keeps installed marker packs in step with the packs built into the app.
//!
//! The app seeds `marker-packs/` in the data directory on first launch, and the engine then prefers
//! those on-disk copies. Without this module an app update never refreshed them, so corrections only
//! reached fresh installs. On start-up each built-in pack file is compared with its installed copy:
//!
//! * identical to the built-in copy: nothing to do;
//! * identical to what the app last wrote (`.pack-state`): the user never edited it, so it is replaced
//!   (after a backup);
//! * no record of the app ever writing it (a seed from an older or development build, or a release that
//!   predates `.pack-state`): it is an out-of-date copy, so it is replaced after a backup. The app owns
//!   the built-in packs; nothing here is lost because the old file is kept in `.backups`;
//! * differs from what the app last wrote, or was put back by the user from a backup (`pinned`): the user
//!   chose that copy, so it is kept, flagged, and the report's pack stamp says the installed packs differ.
//!
//! `research_found.json` is the user's own research pack and is never touched.
//! `manifest.json` is merged rather than replaced: built-in entries come from this app version and
//! entries it does not know (for example the Research Found pack) are preserved.
//! Nothing here uses the network, and nothing is deleted: replaced files are backed up first.

use crate::db;
use crate::file_utils::atomic_write;
use crate::pack_bundle::normalized_sha256;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

const STATE_FILE: &str = ".pack-state";
const BACKUP_DIR: &str = ".backups";
const BACKUPS_TO_KEEP: usize = 5;
const SHIPPED_HASHES: &str = include_str!("shipped_pack_hashes.json");

/// Compare dotted numeric versions ("0.2.12" > "0.2.9"); a leading `v` and any `-pre` suffix are ignored.
pub fn compare_versions(a: &str, b: &str) -> std::cmp::Ordering {
    let parts = |version: &str| -> Vec<u64> {
        version
            .trim()
            .trim_start_matches('v')
            .split(['-', '+'])
            .next()
            .unwrap_or("")
            .split('.')
            .map(|part| part.parse::<u64>().unwrap_or(0))
            .collect()
    };
    let (mut left, mut right) = (parts(a), parts(b));
    let width = left.len().max(right.len()).max(3);
    left.resize(width, 0);
    right.resize(width, 0);
    left.cmp(&right)
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct RefreshReport {
    /// Pack files replaced with the built-in copy.
    pub replaced: Vec<String>,
    /// Pack files kept because the installed copy was edited (or its origin is unknown).
    pub kept_modified: Vec<String>,
    /// Whether `manifest.json` gained or updated built-in entries.
    pub manifest_merged: bool,
    /// Files already identical to the built-in copy.
    pub current: usize,
    /// Files left on a newer signed pack update because the app's own copy is older.
    pub kept_updated: Vec<String>,
    pub backup_dir: Option<PathBuf>,
}

/// The signed pack-update bundle most recently applied (see `pack_update`). It outranks the packs
/// built into an app that is not newer than the bundle, and its sequence blocks rollback to older bundles.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RemoteMark {
    pub bundle_id: String,
    /// App version the bundle was built from.
    pub app_version: String,
    pub sequence: u64,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct PackState {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    remote: Option<RemoteMark>,
    #[serde(default)]
    schema_version: u32,
    #[serde(default)]
    app_version: String,
    /// File name to the hash of the content this app last wrote or confirmed current.
    #[serde(default)]
    files: BTreeMap<String, String>,
    /// Files the user deliberately put back from a backup; refreshes keep these until they are reset.
    #[serde(default, skip_serializing_if = "BTreeSet::is_empty")]
    pinned: BTreeSet<String>,
}

#[derive(Debug, Deserialize)]
struct ShippedHashes {
    files: HashMap<String, Vec<String>>,
}

static NOTES: OnceLock<Mutex<BTreeMap<String, String>>> = OnceLock::new();

fn notes() -> &'static Mutex<BTreeMap<String, String>> {
    NOTES.get_or_init(|| Mutex::new(BTreeMap::new()))
}

/// Warnings for packs that were kept because they were edited, keyed by pack id (shown with the other pack warnings).
pub fn kept_pack_warnings() -> BTreeMap<String, String> {
    notes().lock().map(|guard| guard.clone()).unwrap_or_default()
}

fn shipped_hashes() -> HashMap<String, HashSet<String>> {
    serde_json::from_str::<ShippedHashes>(SHIPPED_HASHES)
        .map(|parsed| {
            parsed
                .files
                .into_iter()
                .map(|(name, hashes)| (name, hashes.into_iter().collect()))
                .collect()
        })
        .unwrap_or_default()
}

/// Whether an installed pack is safe to replace: it still matches what the app wrote, or the app has no
/// record of writing it (an out-of-date seed). A copy that differs from the recorded one, or that the
/// user put back from a backup, is theirs. Replacement always backs the old file up first.
fn untouched_given(state: &PackState, name: &str, installed_hash: &str) -> bool {
    if state.pinned.contains(name) {
        return false;
    }
    match state.files.get(name) {
        Some(recorded) => recorded == installed_hash,
        None => true,
    }
}

/// `untouched_given` for callers outside a refresh (the update summary): reads the state file and also
/// counts a copy identical to the built-in one as untouched.
pub fn is_untouched_with(
    packs_dir: &Path,
    name: &str,
    installed_text: &str,
    embedded: &[(&str, &str)],
    _shipped: &HashMap<String, HashSet<String>>,
) -> bool {
    let installed_hash = normalized_sha256(installed_text);
    if embedded
        .iter()
        .any(|(file, content)| *file == name && normalized_sha256(content) == installed_hash)
    {
        return true;
    }
    untouched_given(&read_state(packs_dir), name, &installed_hash)
}

/// The signed pack-update bundle last applied in this data directory, if any.
pub fn remote_mark(data_dir: &Path) -> Option<RemoteMark> {
    read_state(&data_dir.join("marker-packs")).remote
}

pub fn shipped_hashes_for_checks() -> HashMap<String, HashSet<String>> {
    shipped_hashes()
}

fn read_state(packs_dir: &Path) -> PackState {
    fs::read_to_string(packs_dir.join(STATE_FILE))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

fn write_state(packs_dir: &Path, state: &PackState) -> Result<(), String> {
    let text = serde_json::to_string_pretty(state).map_err(|e| e.to_string())?;
    atomic_write(&packs_dir.join(STATE_FILE), format!("{text}\n").as_bytes())
}

/// Built-in manifest entries first (from this app version), then any entries this app does not know.
fn merge_manifest(embedded: &str, installed: &str) -> Option<String> {
    let built_in: Value = serde_json::from_str(embedded).ok()?;
    let on_disk: Value = serde_json::from_str(installed).ok()?;
    let built_in_packs = built_in.get("packs")?.as_array()?.clone();
    let known: HashSet<String> = built_in_packs
        .iter()
        .filter_map(|pack| pack.get("id").and_then(Value::as_str).map(str::to_string))
        .collect();
    let mut merged = built_in_packs;
    for pack in on_disk.get("packs")?.as_array()? {
        let id = pack.get("id").and_then(Value::as_str).unwrap_or_default();
        if !known.contains(id) {
            merged.push(pack.clone());
        }
    }
    let mut result = built_in;
    result["packs"] = Value::Array(merged);
    (result != on_disk).then(|| {
        let mut text = serde_json::to_string_pretty(&result).unwrap_or_default();
        text.push('\n');
        text
    })
}

fn backup(packs_dir: &Path, backup_dir: &mut Option<PathBuf>, stamp: &str, name: &str) -> Result<(), String> {
    let dir = backup_dir
        .get_or_insert_with(|| packs_dir.join(BACKUP_DIR).join(stamp))
        .clone();
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    fs::copy(packs_dir.join(name), dir.join(name))
        .map_err(|e| format!("Could not back up {name}: {e}"))?;
    Ok(())
}

fn prune_backups(packs_dir: &Path) {
    let root = packs_dir.join(BACKUP_DIR);
    let Ok(entries) = fs::read_dir(&root) else { return };
    let mut dirs: Vec<PathBuf> = entries.flatten().map(|entry| entry.path()).filter(|path| path.is_dir()).collect();
    dirs.sort();
    while dirs.len() > BACKUPS_TO_KEEP {
        let _ = fs::remove_dir_all(dirs.remove(0));
    }
}

/// The testable core. `embedded` is the built-in set; `_shipped` (hashes of earlier releases) is kept for callers
/// but no longer decides anything: a copy with no record is treated as an out-of-date seed.
pub fn refresh_with(
    packs_dir: &Path,
    embedded: &[(&str, &str)],
    _shipped: &HashMap<String, HashSet<String>>,
    app_version: &str,
    now_secs: u64,
    remote: Option<RemoteMark>,
) -> Result<RefreshReport, String> {
    fs::create_dir_all(packs_dir).map_err(|e| format!("Could not create {}: {e}", packs_dir.display()))?;
    let mut state = read_state(packs_dir);
    let mut report = RefreshReport::default();
    let stamp = format!("{now_secs:012}-{app_version}");
    let mut state_changed = state.app_version != app_version || state.schema_version != 1;
    // Applying a signed update records it. Otherwise a start-up refresh must not roll packs back
    // to the built-in copy when the last applied update is at least as new as this app.
    let protect_remote = remote.is_none()
        && state.remote.as_ref().is_some_and(|mark| {
            compare_versions(&mark.app_version, app_version) != std::cmp::Ordering::Less
        });
    if remote.is_none()
        && state.remote.as_ref().is_some_and(|mark| {
            compare_versions(&mark.app_version, app_version) == std::cmp::Ordering::Less
        })
    {
        // A newer app than the applied bundle was built from: its built-in packs win again.
        state.remote = None;
        state_changed = true;
    }
    if let Some(mark) = remote {
        state.remote = Some(mark);
        state_changed = true;
    }

    for (name, built_in) in embedded {
        if crate::pack_bundle::is_user_owned_file(name) {
            // Grown by the user's research drafts: their data, never compared or replaced.
            continue;
        }
        let path = packs_dir.join(name);
        let built_in_hash = normalized_sha256(built_in);
        let Ok(installed) = fs::read_to_string(&path) else {
            // Missing (or unreadable) files are seeded by the first-run dump; record the built-in copy.
            if !path.exists() {
                atomic_write(&path, built_in.as_bytes())?;
                state.files.insert((*name).to_string(), built_in_hash);
                state_changed = true;
            } else {
                report.kept_modified.push((*name).to_string());
            }
            continue;
        };
        let installed_hash = normalized_sha256(&installed);

        if *name == "manifest.json" {
            if let Some(merged) = merge_manifest(built_in, &installed) {
                backup(packs_dir, &mut report.backup_dir, &stamp, name)?;
                atomic_write(&path, merged.as_bytes())?;
                report.manifest_merged = true;
            } else {
                report.current += 1;
            }
            continue;
        }

        if installed_hash == built_in_hash {
            report.current += 1;
            if state.files.get(*name) != Some(&built_in_hash) {
                state.files.insert((*name).to_string(), built_in_hash);
                state_changed = true;
            }
            continue;
        }

        let untouched = untouched_given(&state, name, &installed_hash);
        if untouched && protect_remote && state.files.get(*name) == Some(&installed_hash) {
            // Installed copy came from a signed update that is newer than this app's built-in copy.
            report.kept_updated.push((*name).to_string());
        } else if untouched {
            backup(packs_dir, &mut report.backup_dir, &stamp, name)?;
            atomic_write(&path, built_in.as_bytes())?;
            state.files.insert((*name).to_string(), built_in_hash);
            state_changed = true;
            report.replaced.push((*name).to_string());
        } else {
            report.kept_modified.push((*name).to_string());
        }
    }

    state.schema_version = 1;
    state.app_version = app_version.to_string();
    if state_changed {
        write_state(packs_dir, &state)?;
    }
    if report.backup_dir.is_some() {
        prune_backups(packs_dir);
    }
    Ok(report)
}

/// Run the refresh for a data directory at start-up. Failures are logged and never block launch.
pub fn refresh_installed_packs(data_dir: &Path) -> RefreshReport {
    let packs_dir = data_dir.join("marker-packs");
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or(0);
    match refresh_with(
        &packs_dir,
        db::EMBEDDED_PACK_FILES,
        &shipped_hashes(),
        env!("CARGO_PKG_VERSION"),
        now,
        None,
    ) {
        Ok(report) => {
            if !report.replaced.is_empty() || report.manifest_merged || !report.kept_modified.is_empty() {
                crate::app_log::log(
                    "PACK_REFRESH",
                    &format!(
                        "replaced {} pack file(s) {:?}; manifest merged: {}; kept {} edited file(s) {:?}",
                        report.replaced.len(),
                        report.replaced,
                        report.manifest_merged,
                        report.kept_modified.len(),
                        report.kept_modified
                    ),
                );
                // The registry caches by modification time; drop it so replaced packs are re-read.
                db::clear_marker_packs_registry();
            }
            if let Ok(mut guard) = notes().lock() {
                guard.clear();
                for file in &report.kept_modified {
                    let id = file.trim_end_matches(".json").to_string();
                    guard.insert(
                        id.clone(),
                        format!(
                            "You customised the '{id}' pack, so the app's updated copy was not applied and reports say the installed packs differ. Use Settings, Marker packs, Reset to built-in to take the updated pack; your version is backed up first."
                        ),
                    );
                }
            }
            report
        }
        Err(error) => {
            crate::app_log::log("PACK_REFRESH", &format!("refresh skipped: {error}"));
            RefreshReport::default()
        }
    }
}


// ---------------------------------------------------------------------------
// Per-pack status, reset to built-in, and backups (driven by the Settings panel)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct PackStatusEntry {
    pub id: String,
    pub label: String,
    /// `current` (matches the built-in copy), `updated` (from a signed pack update), `edited`
    /// (you changed it or restored your own copy), `outdated` (an old copy the app did not write; the next
    /// start-up replaces it), `missing`, or `user_owned` (your research pack).
    pub status: String,
    pub marker_count: Option<usize>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct BackupSet {
    /// Directory name, `<12-digit unix seconds>-<app version>`; also the id used to restore.
    pub name: String,
    pub created_unix: u64,
    pub app_version: String,
    pub files: Vec<String>,
}

fn is_safe_pack_file(name: &str) -> bool {
    name.len() <= 80
        && name.ends_with(".json")
        && name.trim_end_matches(".json").chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
        && !name.trim_end_matches(".json").is_empty()
}

fn is_safe_backup_name(name: &str) -> bool {
    let Some((secs, version)) = name.split_once('-') else { return false };
    secs.len() == 12
        && secs.chars().all(|c| c.is_ascii_digit())
        && !version.is_empty()
        && version.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')
}

fn marker_count(content: &str) -> Option<usize> {
    serde_json::from_str::<Value>(content)
        .ok()
        .and_then(|value| value.get("markers").and_then(|markers| markers.as_array()).map(Vec::len))
}

/// How each pack in the built-in manifest compares with its installed copy.
pub fn pack_statuses_with(packs_dir: &Path, embedded: &[(&str, &str)]) -> Vec<PackStatusEntry> {
    let state = read_state(packs_dir);
    let manifest = embedded.iter().find(|(name, _)| *name == "manifest.json").map(|(_, text)| *text).unwrap_or("{}");
    let entries: Vec<Value> = serde_json::from_str::<Value>(manifest)
        .ok()
        .and_then(|value| value.get("packs").and_then(|packs| packs.as_array()).cloned())
        .unwrap_or_default();
    let mut result = Vec::new();
    for entry in entries {
        let Some(id) = entry.get("id").and_then(Value::as_str) else { continue };
        let file = format!("{id}.json");
        let label = entry.get("label").and_then(Value::as_str).unwrap_or(id).to_string();
        let installed = fs::read_to_string(packs_dir.join(&file)).ok();
        let count = installed.as_deref().and_then(marker_count);
        let status = if crate::pack_bundle::is_user_owned_file(&file) {
            "user_owned"
        } else if let Some(text) = installed.as_deref() {
            let installed_hash = normalized_sha256(text);
            let built_in_hash = embedded
                .iter()
                .find(|(name, _)| *name == file)
                .map(|(_, content)| normalized_sha256(content));
            if built_in_hash.as_deref() == Some(installed_hash.as_str()) {
                "current"
            } else if state.remote.is_some() && state.files.get(&file) == Some(&installed_hash) {
                "updated"
            } else if untouched_given(&state, &file, &installed_hash) {
                "outdated"
            } else {
                "edited"
            }
        } else {
            "missing"
        };
        result.push(PackStatusEntry { id: id.to_string(), label, status: status.to_string(), marker_count: count });
    }
    result
}

/// Back up the installed copy (if any), then write the built-in copy of one pack.
pub fn reset_pack_with(
    packs_dir: &Path,
    embedded: &[(&str, &str)],
    pack_id: &str,
    app_version: &str,
    now_secs: u64,
) -> Result<bool, String> {
    let file = format!("{pack_id}.json");
    if !is_safe_pack_file(&file) {
        return Err(format!("'{pack_id}' is not a valid pack id"));
    }
    if crate::pack_bundle::is_user_owned_file(&file) {
        return Err("Research Found holds your own research drafts, so it is never reset.".to_string());
    }
    let built_in = embedded
        .iter()
        .find(|(name, _)| *name == file)
        .map(|(_, content)| *content)
        .ok_or_else(|| format!("'{pack_id}' is not a built-in pack"))?;
    fs::create_dir_all(packs_dir).map_err(|e| format!("Could not create {}: {e}", packs_dir.display()))?;
    let mut backup_dir = None;
    let had_copy = packs_dir.join(&file).is_file();
    if had_copy {
        backup(packs_dir, &mut backup_dir, &format!("{now_secs:012}-{app_version}"), &file)?;
    }
    atomic_write(&packs_dir.join(&file), built_in.as_bytes())?;
    let mut state = read_state(packs_dir);
    state.schema_version = 1;
    state.pinned.remove(&file);
    state.files.insert(file, normalized_sha256(built_in));
    write_state(packs_dir, &state)?;
    if backup_dir.is_some() {
        prune_backups(packs_dir);
    }
    Ok(had_copy)
}

/// Backup sets, newest first.
pub fn list_backups_in(packs_dir: &Path) -> Vec<BackupSet> {
    let Ok(entries) = fs::read_dir(packs_dir.join(BACKUP_DIR)) else { return Vec::new() };
    let mut sets: Vec<BackupSet> = entries
        .flatten()
        .filter(|entry| entry.path().is_dir())
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().to_string();
            if !is_safe_backup_name(&name) {
                return None;
            }
            let (secs, version) = name.split_once('-')?;
            let mut files: Vec<String> = fs::read_dir(entry.path())
                .ok()?
                .flatten()
                .map(|file| file.file_name().to_string_lossy().to_string())
                .filter(|file| is_safe_pack_file(file))
                .collect();
            files.sort();
            Some(BackupSet { name: name.clone(), created_unix: secs.parse().ok()?, app_version: version.to_string(), files })
        })
        .collect();
    sets.sort_by(|a, b| b.name.cmp(&a.name));
    sets
}

/// Put one backed-up pack file back. The current copy is backed up first, and the restored copy is
/// treated as the user's choice: later refreshes keep it until it is reset to the built-in copy.
pub fn restore_backup_with(
    packs_dir: &Path,
    backup_name: &str,
    file: &str,
    app_version: &str,
    now_secs: u64,
) -> Result<(), String> {
    if !is_safe_backup_name(backup_name) || !is_safe_pack_file(file) || file == "manifest.json" {
        return Err("That backup cannot be restored.".to_string());
    }
    let source = packs_dir.join(BACKUP_DIR).join(backup_name).join(file);
    let content = fs::read_to_string(&source).map_err(|_| "That backup file no longer exists.".to_string())?;
    db::validate_pack_json(&content).map_err(|e| format!("The backup is not a valid pack: {e}"))?;
    let mut backup_dir = None;
    if packs_dir.join(file).is_file() {
        backup(packs_dir, &mut backup_dir, &format!("{now_secs:012}-{app_version}"), file)?;
    }
    atomic_write(&packs_dir.join(file), content.as_bytes())?;
    let mut state = read_state(packs_dir);
    state.files.remove(file);
    state.pinned.insert(file.to_string());
    state.schema_version = 1;
    write_state(packs_dir, &state)?;
    if backup_dir.is_some() {
        prune_backups(packs_dir);
    }
    Ok(())
}

fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or(0)
}

fn packs_dir_of(data_dir: &Path) -> PathBuf {
    data_dir.join("marker-packs")
}

pub fn pack_statuses(data_dir: &Path) -> Vec<PackStatusEntry> {
    pack_statuses_with(&packs_dir_of(data_dir), db::EMBEDDED_PACK_FILES)
}

pub fn reset_pack(data_dir: &Path, pack_id: &str) -> Result<bool, String> {
    let backed_up = reset_pack_with(&packs_dir_of(data_dir), db::EMBEDDED_PACK_FILES, pack_id, env!("CARGO_PKG_VERSION"), now_secs())?;
    notes().lock().map(|mut guard| guard.remove(pack_id)).ok();
    db::clear_marker_packs_registry();
    crate::app_log::log("PACK_REFRESH", &format!("reset {pack_id} to the built-in copy (backed up: {backed_up})"));
    Ok(backed_up)
}

pub fn list_backups(data_dir: &Path) -> Vec<BackupSet> {
    list_backups_in(&packs_dir_of(data_dir))
}

pub fn restore_backup(data_dir: &Path, backup_name: &str, file: &str) -> Result<(), String> {
    restore_backup_with(&packs_dir_of(data_dir), backup_name, file, env!("CARGO_PKG_VERSION"), now_secs())?;
    notes().lock().map(|mut guard| guard.remove(file.trim_end_matches(".json"))).ok();
    db::clear_marker_packs_registry();
    crate::app_log::log("PACK_REFRESH", &format!("restored {file} from backup {backup_name}"));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir(name: &str) -> PathBuf {
        let path = std::env::temp_dir().join(format!("pack-refresh-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).unwrap();
        path
    }

    const MANIFEST_V2: &str = r#"{"packs":[{"id":"core"},{"id":"pgx"},{"id":"newpack"}]}"#;

    fn shipped(files: &[(&str, &[&str])]) -> HashMap<String, HashSet<String>> {
        files
            .iter()
            .map(|(name, contents)| {
                (
                    (*name).to_string(),
                    contents.iter().map(|content| normalized_sha256(content)).collect(),
                )
            })
            .collect()
    }

    fn embedded<'a>() -> Vec<(&'a str, &'a str)> {
        vec![
            ("manifest.json", MANIFEST_V2),
            ("core.json", r#"{"name":"core v2"}"#),
            ("pgx.json", r#"{"name":"pgx v2"}"#),
            ("newpack.json", r#"{"name":"new"}"#),
        ]
    }

    #[test]
    fn replaces_an_untouched_old_pack_after_backing_it_up_and_keeps_an_edited_one() {
        let packs = dir("replace");
        fs::write(packs.join("manifest.json"), r#"{"packs":[{"id":"core"},{"id":"pgx"},{"id":"research_found","label":"Research"}]}"#).unwrap();
        fs::write(packs.join("core.json"), r#"{"name":"core v1"}"#).unwrap(); // an old copy the app wrote
        fs::write(packs.join("pgx.json"), r#"{"name":"pgx v1"}"#).unwrap();
        let history = shipped(&[("core.json", &[r#"{"name":"core v1"}"#]), ("pgx.json", &[r#"{"name":"pgx v1"}"#])]);
        let mut state = PackState::default();
        state.files.insert("core.json".to_string(), normalized_sha256(r#"{"name":"core v1"}"#));
        state.files.insert("pgx.json".to_string(), normalized_sha256(r#"{"name":"pgx v1"}"#));
        write_state(&packs, &state).unwrap();
        fs::write(packs.join("pgx.json"), r#"{"name":"pgx edited by the user"}"#).unwrap();

        let report = refresh_with(&packs, &embedded(), &history, "0.3.0", 100, None).unwrap();

        assert_eq!(report.replaced, vec!["core.json".to_string()]);
        assert_eq!(report.kept_modified, vec!["pgx.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"core v2"}"#);
        assert_eq!(fs::read_to_string(packs.join("pgx.json")).unwrap(), r#"{"name":"pgx edited by the user"}"#);
        let backup = report.backup_dir.expect("a backup directory");
        assert_eq!(fs::read_to_string(backup.join("core.json")).unwrap(), r#"{"name":"core v1"}"#);
        // The new built-in pack file is seeded.
        assert_eq!(fs::read_to_string(packs.join("newpack.json")).unwrap(), r#"{"name":"new"}"#);
    }

    #[test]
    fn merges_the_manifest_keeping_entries_this_app_does_not_know() {
        let packs = dir("manifest");
        fs::write(packs.join("manifest.json"), r#"{"packs":[{"id":"core"},{"id":"research_found","label":"Research"}]}"#).unwrap();
        let report = refresh_with(&packs, &embedded(), &HashMap::new(), "0.3.0", 100, None).unwrap();
        assert!(report.manifest_merged);
        let merged: Value = serde_json::from_str(&fs::read_to_string(packs.join("manifest.json")).unwrap()).unwrap();
        let ids: Vec<&str> = merged["packs"].as_array().unwrap().iter().map(|p| p["id"].as_str().unwrap()).collect();
        assert_eq!(ids, vec!["core", "pgx", "newpack", "research_found"]);
        // A second run changes nothing.
        let again = refresh_with(&packs, &embedded(), &HashMap::new(), "0.3.0", 101, None).unwrap();
        assert!(!again.manifest_merged);
    }

    #[test]
    fn replaces_what_the_app_wrote_last_time_without_a_shipped_hash_list() {
        let packs = dir("state");
        // First launch of v1: the app seeds and records the built-in copy.
        let v1 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v1"}"#)];
        refresh_with(&packs, &v1, &HashMap::new(), "0.1.0", 1, None).unwrap();
        assert!(packs.join(STATE_FILE).exists());
        // Update to v2: the installed pack still matches what the app wrote, so it is replaced.
        let v2 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v2"}"#)];
        let report = refresh_with(&packs, &v2, &HashMap::new(), "0.2.0", 2, None).unwrap();
        assert_eq!(report.replaced, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"core v2"}"#);
    }

    #[test]
    fn keeps_an_edit_made_after_the_app_wrote_the_pack() {
        let packs = dir("edited");
        let v1 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v1"}"#)];
        refresh_with(&packs, &v1, &HashMap::new(), "0.1.0", 1, None).unwrap();
        fs::write(packs.join("core.json"), r#"{"name":"my edit"}"#).unwrap();
        let v2 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v2"}"#)];
        let report = refresh_with(&packs, &v2, &HashMap::new(), "0.2.0", 2, None).unwrap();
        assert!(report.replaced.is_empty());
        assert_eq!(report.kept_modified, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"my edit"}"#);
    }

    #[test]
    fn replaces_a_copy_the_app_has_no_record_of_writing_and_keeps_a_backup() {
        let packs = dir("unknown");
        fs::write(packs.join("manifest.json"), MANIFEST_V2).unwrap();
        fs::write(packs.join("core.json"), r#"{"name":"from a dev build"}"#).unwrap();
        let report = refresh_with(&packs, &embedded(), &HashMap::new(), "0.3.0", 100, None).unwrap();
        assert!(report.kept_modified.is_empty());
        assert_eq!(report.replaced, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"core v2"}"#);
        let backup = report.backup_dir.expect("a backup directory");
        assert_eq!(fs::read_to_string(backup.join("core.json")).unwrap(), r#"{"name":"from a dev build"}"#);
    }

    #[test]
    fn a_copy_restored_from_a_backup_is_kept_until_it_is_reset() {
        let packs = dir("pinned");
        let files = vec![("manifest.json", MANIFEST_V2), ("core.json", r#"{"name":"core v2","markers":[]}"#)];
        fs::write(packs.join("core.json"), r#"{"name":"mine","markers":[]}"#).unwrap();
        reset_pack_with(&packs, &files, "core", "0.3.0", 200).unwrap();
        let sets = list_backups_in(&packs);
        restore_backup_with(&packs, &sets[0].name, "core.json", "0.3.0", 300).unwrap();
        let kept = refresh_with(&packs, &files, &HashMap::new(), "0.4.0", 400, None).unwrap();
        assert_eq!(kept.kept_modified, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"mine","markers":[]}"#);
        reset_pack_with(&packs, &files, "core", "0.4.0", 500).unwrap();
        let after = refresh_with(&packs, &files, &HashMap::new(), "0.4.0", 600, None).unwrap();
        assert!(after.kept_modified.is_empty());
    }

    #[test]
    fn line_endings_alone_do_not_make_a_shipped_pack_look_edited() {
        let packs = dir("crlf");
        fs::write(packs.join("manifest.json"), MANIFEST_V2).unwrap();
        fs::write(packs.join("core.json"), "{\r\n\"name\":\"core v1\"\r\n}\r\n").unwrap();
        let history = shipped(&[("core.json", &["{\n\"name\":\"core v1\"\n}\n"])]);
        let report = refresh_with(&packs, &embedded(), &history, "0.3.0", 100, None).unwrap();
        assert_eq!(report.replaced, vec!["core.json".to_string()]);
    }

    #[test]
    fn keeps_only_the_newest_backups() {
        let packs = dir("prune");
        for n in 0..8 {
            fs::create_dir_all(packs.join(BACKUP_DIR).join(format!("0.1.0-{n:03}"))).unwrap();
        }
        prune_backups(&packs);
        let left = fs::read_dir(packs.join(BACKUP_DIR)).unwrap().count();
        assert_eq!(left, BACKUPS_TO_KEEP);
        assert!(packs.join(BACKUP_DIR).join("0.1.0-007").exists());
        assert!(!packs.join(BACKUP_DIR).join("0.1.0-000").exists());
    }

    #[test]
    fn the_shipped_hash_list_parses_and_knows_released_packs() {
        let hashes = shipped_hashes();
        assert!(hashes.get("core.json").is_some_and(|set| !set.is_empty()));
        assert!(hashes.get("pgx.json").is_some_and(|set| !set.is_empty()));
    }

    #[test]
    fn never_touches_the_users_research_pack() {
        let packs = dir("research");
        fs::write(packs.join("manifest.json"), r#"{"packs":[{"id":"core"},{"id":"research_found"}]}"#).unwrap();
        fs::write(packs.join("research_found.json"), r#"{"name":"mine","markers":[{"rsid":"rs1"}]}"#).unwrap();
        let mut files = embedded();
        files.push(("research_found.json", r#"{"name":"research_found","markers":[]}"#));
        let report = refresh_with(&packs, &files, &HashMap::new(), "0.3.0", 100, None).unwrap();
        assert!(!report.kept_modified.contains(&"research_found.json".to_string()));
        assert!(!report.replaced.contains(&"research_found.json".to_string()));
        assert_eq!(fs::read_to_string(packs.join("research_found.json")).unwrap(), r#"{"name":"mine","markers":[{"rsid":"rs1"}]}"#);
    }

    #[test]
    fn reports_per_pack_status() {
        let packs = dir("status");
        fs::write(packs.join("manifest.json"), MANIFEST_V2).unwrap();
        fs::write(packs.join("core.json"), r#"{"name":"core v2","markers":[]}"#).unwrap();
        fs::write(packs.join("pgx.json"), r#"{"name":"edited","markers":[{"rsid":"rs1"}]}"#).unwrap();
        let mut recorded = PackState::default();
        recorded.files.insert("pgx.json".to_string(), normalized_sha256(r#"{"name":"pgx v1","markers":[]}"#));
        write_state(&packs, &recorded).unwrap();
        let files = vec![
            ("manifest.json", r#"{"packs":[{"id":"core","label":"Core"},{"id":"pgx"},{"id":"newpack"},{"id":"research_found"}]}"#),
            ("core.json", r#"{"name":"core v2","markers":[]}"#),
            ("pgx.json", r#"{"name":"pgx v2","markers":[]}"#),
            ("newpack.json", r#"{"name":"n","markers":[]}"#),
        ];
        let statuses = pack_statuses_with(&packs, &files);
        let by_id = |id: &str| statuses.iter().find(|entry| entry.id == id).unwrap().clone();
        assert_eq!(by_id("core").status, "current");
        assert_eq!(by_id("core").label, "Core");
        assert_eq!(by_id("pgx").status, "edited");
        assert_eq!(by_id("pgx").marker_count, Some(1));
        assert_eq!(by_id("newpack").status, "missing");
        assert_eq!(by_id("research_found").status, "user_owned");
    }

    #[test]
    fn reset_backs_up_the_edited_copy_then_restore_brings_it_back() {
        let packs = dir("reset");
        let files = vec![("manifest.json", MANIFEST_V2), ("core.json", r#"{"name":"core v2","markers":[]}"#)];
        fs::write(packs.join("core.json"), r#"{"name":"my edit","markers":[]}"#).unwrap();

        assert!(reset_pack_with(&packs, &files, "core", "0.3.0", 200).unwrap());
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"core v2","markers":[]}"#);
        let sets = list_backups_in(&packs);
        assert_eq!(sets.len(), 1);
        assert_eq!(sets[0].files, vec!["core.json".to_string()]);
        assert_eq!(sets[0].app_version, "0.3.0");

        restore_backup_with(&packs, &sets[0].name, "core.json", "0.3.0", 300).unwrap();
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"my edit","markers":[]}"#);
        // Restoring backed up what was installed first, so nothing is lost.
        assert_eq!(list_backups_in(&packs).len(), 2);
    }

    #[test]
    fn reset_and_restore_refuse_unsafe_or_user_owned_targets() {
        let packs = dir("unsafe");
        let files = vec![("manifest.json", MANIFEST_V2), ("core.json", "{}")];
        assert!(reset_pack_with(&packs, &files, "research_found", "0.3.0", 1).is_err());
        assert!(reset_pack_with(&packs, &files, "../core", "0.3.0", 1).is_err());
        assert!(reset_pack_with(&packs, &files, "unknown", "0.3.0", 1).is_err());
        assert!(restore_backup_with(&packs, "../x", "core.json", "0.3.0", 1).is_err());
        assert!(restore_backup_with(&packs, "000000000001-0.3.0", "../core.json", "0.3.0", 1).is_err());
        assert!(restore_backup_with(&packs, "000000000001-0.3.0", "manifest.json", "0.3.0", 1).is_err());
        assert!(restore_backup_with(&packs, "000000000001-0.3.0", "core.json", "0.3.0", 1).is_err());
    }

    #[test]
    fn a_newer_signed_update_is_not_rolled_back_by_the_next_start_up_but_a_newer_app_wins() {
        let packs = dir("remote");
        let v1 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v1"}"#)];
        refresh_with(&packs, &v1, &HashMap::new(), "0.3.0", 1, None).unwrap();
        // A signed update built from 0.3.0 source replaces the pack and is recorded.
        let update = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core update"}"#)];
        let mark = RemoteMark { bundle_id: "abc".to_string(), app_version: "0.3.0".to_string(), sequence: 7 };
        let applied = refresh_with(&packs, &update, &HashMap::new(), "0.3.0", 2, Some(mark)).unwrap();
        assert_eq!(applied.replaced, vec!["core.json".to_string()]);
        // Restarting the same app version keeps the update instead of restoring its older built-in copy.
        let restart = refresh_with(&packs, &v1, &HashMap::new(), "0.3.0", 3, None).unwrap();
        assert!(restart.replaced.is_empty());
        assert_eq!(restart.kept_updated, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"core update"}"#);
        assert_eq!(pack_statuses_with(&packs, &v1)[0].status, "updated");
        // A newer app ships newer built-in packs: they win again and the update mark is dropped.
        let v2 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v2"}"#)];
        let upgraded = refresh_with(&packs, &v2, &HashMap::new(), "0.4.0", 4, None).unwrap();
        assert_eq!(upgraded.replaced, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"core v2"}"#);
        assert!(read_state(&packs).remote.is_none());
    }

    #[test]
    fn compares_versions_numerically() {
        use std::cmp::Ordering::*;
        assert_eq!(compare_versions("0.2.12", "0.2.9"), Greater);
        assert_eq!(compare_versions("v0.3.0", "0.3.0"), Equal);
        assert_eq!(compare_versions("0.3", "0.3.0"), Equal);
        assert_eq!(compare_versions("0.2.99", "0.3.0"), Less);
        assert_eq!(compare_versions("1.0.0-beta.1", "1.0.0"), Equal);
    }
}
