// ./src-tauri/src/library_notice.rs
/*
Purpose: Tell the window when a macOS library needs the person's attention, and act on the answer.
Responsibilities:
- Surface a failed move, a custom library in an iCloud-synced folder, a library left beside the
  app, and an empty library that an older install may belong in.
- Bring a chosen older library in (or use it where it is, on another drive).
How to run: covered by `pnpm run cargo:test`.
Operational notes: Moves happen at the next start, before any database is open (`library.rs`).
*/

use crate::busy::LibraryChange;
use crate::library::{self, DataDirInputs, RelocateMode};
use crate::paths::{self, DataDirMode, ResolvedDataDir};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

static MOVE_ERROR: Mutex<Option<String>> = Mutex::new(None);

/// What the window should ask or say about the library. All empty off macOS.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
pub struct LibraryNotice {
    /// Why the move at this start did not happen.
    pub move_error: Option<String>,
    /// The library still waiting to be moved.
    pub move_pending: Option<String>,
    /// The custom library in use, when iCloud can upload it.
    pub synced_folder: Option<String>,
    /// A library with profiles beside the app that is not the one in use.
    pub found_library: Option<String>,
    /// The library in use has no profiles, so an older one may be waiting somewhere else.
    pub offer_older_library: bool,
}

pub(crate) fn record_move_error(error: String) {
    *MOVE_ERROR.lock().unwrap_or_else(PoisonError::into_inner) = Some(error);
}

fn move_error() -> Option<String> {
    MOVE_ERROR.lock().unwrap_or_else(PoisonError::into_inner).clone()
}

fn notice_for(
    resolved: &ResolvedDataDir,
    inputs: &DataDirInputs,
    home: Option<&Path>,
    error: Option<String>,
) -> LibraryNotice {
    if !inputs.mac_app_bundle {
        return LibraryNotice::default();
    }
    let text = |path: &Path| path.to_string_lossy().into_owned();
    let current = resolved.path.canonicalize().unwrap_or_else(|_| resolved.path.clone());
    let synced = resolved.mode == DataDirMode::CustomPointer
        && home.is_some_and(|home| library::is_icloud_folder(&current, home));
    let beside = inputs.portable_root.join("Data");
    let found = (!library::same_path(&beside, &resolved.path) && library::has_user_data(&beside))
        .then(|| text(&beside));
    LibraryNotice {
        move_error: error,
        move_pending: library::pending_adoption(inputs).map(|path| text(&path)),
        synced_folder: synced.then(|| text(&resolved.path)),
        offer_older_library: found.is_none()
            && resolved.mode != DataDirMode::EnvOverride
            && !library::has_user_data(&resolved.path),
        found_library: found,
    }
}

/// Makes the library in `folder` (or its `Data/`) the one the app uses after a restart.
fn bring_in_library(folder: &Path, current: &Path, inputs: &DataDirInputs) -> Result<(), String> {
    let Some(found) = library::older_library_in(folder) else {
        return Err("No Genomics Caddy library was found in that folder or its Data folder. If macOS asked for access, allow it and choose the folder again.".to_string());
    };
    let source: PathBuf = found
        .canonicalize()
        .map_err(|error| format!("Could not open {}: {error}", found.display()))?;
    if !library::has_user_data(&source) {
        return Err("That library has no profiles, so there is nothing to bring in.".to_string());
    }
    if library::same_path(&source, &inputs.per_user_home.join("Data")) {
        library::reset_pointer(inputs)?;
        library::cancel_adoption(inputs);
        return Ok(());
    }
    if library::in_use_elsewhere(&source) {
        return Err(library::OPEN_ELSEWHERE_MESSAGE.to_string());
    }
    // Another drive cannot be moved by renaming, and iCloud does not reach it: use it where it is.
    if source.starts_with("/Volumes") {
        library::relocate_library(current, &source, RelocateMode::Use, inputs)?;
    } else {
        library::request_adoption(&source, current, inputs)?;
    }
    Ok(())
}

#[tauri::command]
pub fn get_library_notice() -> LibraryNotice {
    let inputs = library::gather_inputs(None);
    let resolved = paths::resolve_data_dir_info();
    let home = std::env::var_os("HOME").map(PathBuf::from);
    notice_for(&resolved, &inputs, home.as_deref(), move_error())
}

/// The window restarts the app after this succeeds.
#[tauri::command]
pub async fn import_older_library(folder: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let change = LibraryChange::start()?;
        let inputs = library::gather_inputs(None);
        if !inputs.mac_app_bundle {
            return Err("Only the Mac app brings in an older library. Use \"Change\" in Settings instead.".to_string());
        }
        bring_in_library(Path::new(&folder), &paths::resolve_data_dir(), &inputs)?;
        change.keep_until_restart();
        Ok(())
    })
    .await
    .map_err(|error| format!("The library change stopped unexpectedly: {error}"))?
}

/// Leaves the waiting library where it is.
#[tauri::command]
pub fn cancel_library_move() {
    library::cancel_adoption(&library::gather_inputs(None));
    *MOVE_ERROR.lock().unwrap_or_else(PoisonError::into_inner) = None;
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;
    use std::fs;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static NEXT: AtomicUsize = AtomicUsize::new(0);

    fn temp_dir() -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_library_notice_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    fn mac_inputs(root: &Path) -> DataDirInputs {
        DataDirInputs {
            env_override: None,
            portable_root: root.join("Applications"),
            username: "ada".to_string(),
            per_user_home: root.join("Application Support/Genomics Caddy"),
            adjacent_writable: true,
            machine_install: false,
            mac_app_bundle: true,
            adjacent_library: false,
            per_user_library: false,
            pointer_contents: None,
        }
    }

    fn library_with_a_profile(dir: &Path) {
        fs::create_dir_all(dir).expect("library");
        let conn = Connection::open(dir.join("user_genome.db")).expect("registry");
        conn.execute_batch("CREATE TABLE samples (id INTEGER PRIMARY KEY); INSERT INTO samples DEFAULT VALUES;")
            .expect("profile");
    }

    fn per_user(inputs: &DataDirInputs) -> ResolvedDataDir {
        ResolvedDataDir {
            path: inputs.per_user_home.join("Data"),
            mode: DataDirMode::PerUser,
        }
    }

    #[test]
    fn offers_an_older_library_only_while_there_are_no_profiles() {
        let root = temp_dir();
        let inputs = mac_inputs(&root);
        let resolved = per_user(&inputs);
        assert!(notice_for(&resolved, &inputs, Some(&root), None).offer_older_library);
        library_with_a_profile(&resolved.path);
        assert_eq!(notice_for(&resolved, &inputs, Some(&root), None), LibraryNotice::default());
        let elsewhere = DataDirInputs { mac_app_bundle: false, ..inputs };
        assert_eq!(notice_for(&resolved, &elsewhere, Some(&root), None), LibraryNotice::default());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn names_a_synced_custom_library_and_one_left_beside_the_app() {
        let root = temp_dir();
        let inputs = mac_inputs(&root);
        let custom = ResolvedDataDir {
            path: root.join("Documents/Genomes"),
            mode: DataDirMode::CustomPointer,
        };
        library_with_a_profile(&custom.path);
        library_with_a_profile(&inputs.portable_root.join("Data"));
        let notice = notice_for(&custom, &inputs, Some(&root), Some("denied".to_string()));
        assert_eq!(notice.synced_folder, Some(custom.path.to_string_lossy().into_owned()));
        assert_eq!(
            notice.found_library,
            Some(inputs.portable_root.join("Data").to_string_lossy().into_owned())
        );
        assert_eq!(notice.move_error.as_deref(), Some("denied"));
        assert!(!notice.offer_older_library);
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn a_chosen_old_app_folder_is_queued_without_touching_the_pointer() {
        let root = temp_dir();
        let inputs = mac_inputs(&root);
        let current = inputs.per_user_home.join("Data");
        let old_app = root.join("Downloads/GenomicsCaddy");
        assert!(bring_in_library(&old_app, &current, &inputs).is_err());
        library_with_a_profile(&old_app.join("Data"));
        bring_in_library(&old_app, &current, &inputs).expect("queued");
        let source = old_app.join("Data").canonicalize().expect("canonical");
        assert_eq!(library::pending_adoption(&inputs), Some(source));
        assert!(library::adopt_adjacent_mac_library(&inputs).expect("moved"));
        assert!(library::has_user_data(&current));
        let _ = fs::remove_dir_all(root);
    }
}
