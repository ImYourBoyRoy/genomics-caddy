//! Keeps installed marker packs in step with the packs built into the app.
//!
//! The app seeds `marker-packs/` in the data directory on first launch, and the engine then prefers
//! those on-disk copies. Without this module an app update never refreshed them, so corrections only
//! reached fresh installs. On start-up each built-in pack file is compared with its installed copy:
//!
//! * identical to the built-in copy: nothing to do;
//! * identical to what the app last wrote (`.pack-state`), or to a pack shipped in an earlier release
//!   (`shipped_pack_hashes.json`): the user never edited it, so it is replaced (after a backup);
//! * anything else: the user edited it (or its origin is unknown), so it is kept, flagged, and the
//!   report's pack stamp says the installed packs differ.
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
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

const STATE_FILE: &str = ".pack-state";
const BACKUP_DIR: &str = ".backups";
const BACKUPS_TO_KEEP: usize = 5;
const SHIPPED_HASHES: &str = include_str!("shipped_pack_hashes.json");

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
    pub backup_dir: Option<PathBuf>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct PackState {
    #[serde(default)]
    schema_version: u32,
    #[serde(default)]
    app_version: String,
    /// File name to the hash of the content this app last wrote or confirmed current.
    #[serde(default)]
    files: BTreeMap<String, String>,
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

/// The testable core. `embedded` is the built-in set, `shipped` the hashes of earlier releases.
pub fn refresh_with(
    packs_dir: &Path,
    embedded: &[(&str, &str)],
    shipped: &HashMap<String, HashSet<String>>,
    app_version: &str,
    now_secs: u64,
) -> Result<RefreshReport, String> {
    fs::create_dir_all(packs_dir).map_err(|e| format!("Could not create {}: {e}", packs_dir.display()))?;
    let mut state = read_state(packs_dir);
    let mut report = RefreshReport::default();
    let stamp = format!("{now_secs:012}-{app_version}");
    let mut state_changed = state.app_version != app_version || state.schema_version != 1;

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

        let untouched = match state.files.get(*name) {
            Some(recorded) => *recorded == installed_hash,
            None => shipped.get(*name).is_some_and(|hashes| hashes.contains(&installed_hash)),
        };
        if untouched {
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
                            "Pack '{id}' was edited, so this app version's updated copy was not applied. Reports will say the installed packs differ. To use the updated pack, delete {file} from the marker-packs folder and restart (your copy is not backed up unless you copy it first)."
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
        fs::write(packs.join("core.json"), r#"{"name":"core v1"}"#).unwrap(); // a shipped, unedited release
        fs::write(packs.join("pgx.json"), r#"{"name":"pgx edited by the user"}"#).unwrap();
        let history = shipped(&[("core.json", &[r#"{"name":"core v1"}"#]), ("pgx.json", &[r#"{"name":"pgx v1"}"#])]);

        let report = refresh_with(&packs, &embedded(), &history, "0.3.0", 100).unwrap();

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
        let report = refresh_with(&packs, &embedded(), &HashMap::new(), "0.3.0", 100).unwrap();
        assert!(report.manifest_merged);
        let merged: Value = serde_json::from_str(&fs::read_to_string(packs.join("manifest.json")).unwrap()).unwrap();
        let ids: Vec<&str> = merged["packs"].as_array().unwrap().iter().map(|p| p["id"].as_str().unwrap()).collect();
        assert_eq!(ids, vec!["core", "pgx", "newpack", "research_found"]);
        // A second run changes nothing.
        let again = refresh_with(&packs, &embedded(), &HashMap::new(), "0.3.0", 101).unwrap();
        assert!(!again.manifest_merged);
    }

    #[test]
    fn replaces_what_the_app_wrote_last_time_without_a_shipped_hash_list() {
        let packs = dir("state");
        // First launch of v1: the app seeds and records the built-in copy.
        let v1 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v1"}"#)];
        refresh_with(&packs, &v1, &HashMap::new(), "0.1.0", 1).unwrap();
        assert!(packs.join(STATE_FILE).exists());
        // Update to v2: the installed pack still matches what the app wrote, so it is replaced.
        let v2 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v2"}"#)];
        let report = refresh_with(&packs, &v2, &HashMap::new(), "0.2.0", 2).unwrap();
        assert_eq!(report.replaced, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"core v2"}"#);
    }

    #[test]
    fn keeps_an_edit_made_after_the_app_wrote_the_pack() {
        let packs = dir("edited");
        let v1 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v1"}"#)];
        refresh_with(&packs, &v1, &HashMap::new(), "0.1.0", 1).unwrap();
        fs::write(packs.join("core.json"), r#"{"name":"my edit"}"#).unwrap();
        let v2 = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core v2"}"#)];
        let report = refresh_with(&packs, &v2, &HashMap::new(), "0.2.0", 2).unwrap();
        assert!(report.replaced.is_empty());
        assert_eq!(report.kept_modified, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"my edit"}"#);
    }

    #[test]
    fn treats_an_unknown_origin_as_edited_and_never_overwrites_it() {
        let packs = dir("unknown");
        fs::write(packs.join("manifest.json"), MANIFEST_V2).unwrap();
        fs::write(packs.join("core.json"), r#"{"name":"from a dev build"}"#).unwrap();
        let report = refresh_with(&packs, &embedded(), &HashMap::new(), "0.3.0", 100).unwrap();
        assert_eq!(report.kept_modified, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"from a dev build"}"#);
    }

    #[test]
    fn line_endings_alone_do_not_make_a_shipped_pack_look_edited() {
        let packs = dir("crlf");
        fs::write(packs.join("manifest.json"), MANIFEST_V2).unwrap();
        fs::write(packs.join("core.json"), "{\r\n\"name\":\"core v1\"\r\n}\r\n").unwrap();
        let history = shipped(&[("core.json", &["{\n\"name\":\"core v1\"\n}\n"])]);
        let report = refresh_with(&packs, &embedded(), &history, "0.3.0", 100).unwrap();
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
        let report = refresh_with(&packs, &files, &HashMap::new(), "0.3.0", 100).unwrap();
        assert!(!report.kept_modified.contains(&"research_found.json".to_string()));
        assert!(!report.replaced.contains(&"research_found.json".to_string()));
        assert_eq!(fs::read_to_string(packs.join("research_found.json")).unwrap(), r#"{"name":"mine","markers":[{"rsid":"rs1"}]}"#);
    }
}
