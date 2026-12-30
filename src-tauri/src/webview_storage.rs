// ./src-tauri/src/webview_storage.rs
/*
Purpose: Carry the macOS webview's saved settings over to the new bundle ID.
Responsibilities:
- Medications, allergies, diary, theme and the rest live in WebView localStorage, which
  WKWebView keeps under `~/Library/WebKit/<bundle id>/`.
- Copy (never move) that folder once, before the first window exists.
How to run: covered by `pnpm run cargo:test`.
Operational notes: The whole folder is copied, salt files included, so WebKit's hashed origin
  folders still resolve. Nothing happens once the new ID has localStorage of its own.
*/

use std::fs;
use std::path::Path;

/// Bundle ID through 0.2.17.
const OLD_ID: &str = "com.dna.explorer";
/// Bundle ID in `tauri.macos.conf.json`.
const NEW_ID: &str = "com.glassprovidence.labs.genomicscaddy";

/// Must run before Tauri builds the app: config windows are created before the setup hook.
#[cfg(target_os = "macos")]
pub(crate) fn migrate_before_first_window() {
    // An unbundled `tauri dev` binary stores web data under its own name, not the bundle ID.
    let bundled = std::env::current_exe().ok().is_some_and(|exe| {
        exe.parent().and_then(crate::library::app_bundle_of).is_some()
    });
    let Some(home) = std::env::var_os("HOME").filter(|_| bundled) else {
        return;
    };
    if let Err(error) = migrate_web_storage(&Path::new(&home).join("Library/WebKit")) {
        eprintln!("[webview-storage] Saved settings were not carried over: {error}");
    }
}

/// Removes the pre-0.2.18 copy, for "Erase".
#[cfg(target_os = "macos")]
pub(crate) fn forget_old_storage() {
    if let Some(home) = std::env::var_os("HOME") {
        let old = Path::new(&home).join("Library/WebKit").join(OLD_ID).join("WebsiteData");
        let _ = fs::remove_dir_all(old);
    }
}

fn has_local_storage(dir: &Path) -> bool {
    fs::read_dir(dir).is_ok_and(|entries| {
        entries.flatten().any(|entry| {
            let path = entry.path();
            if path.is_dir() {
                return has_local_storage(&path);
            }
            entry.file_name().to_str().is_some_and(|name| {
                // Current layout, and the one before macOS 14.
                name == "localstorage.sqlite3" || name.ends_with(".localstorage")
            })
        })
    })
}

fn copy_tree(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(|error| format!("Could not create {}: {error}", to.display()))?;
    for entry in fs::read_dir(from).map_err(|error| format!("Could not read {}: {error}", from.display()))? {
        let entry = entry.map_err(|error| format!("Could not read directory entry: {error}"))?;
        let kind = entry
            .file_type()
            .map_err(|error| format!("Could not inspect {}: {error}", entry.path().display()))?;
        let target = to.join(entry.file_name());
        if kind.is_dir() {
            copy_tree(&entry.path(), &target)?;
        } else if kind.is_file() {
            fs::copy(entry.path(), target)
                .map_err(|error| format!("Could not copy {}: {error}", entry.path().display()))?;
        }
    }
    Ok(())
}

/// Returns whether the old storage was copied into place.
fn migrate_web_storage(webkit: &Path) -> Result<bool, String> {
    let old = webkit.join(OLD_ID);
    let new = webkit.join(NEW_ID);
    if !has_local_storage(&old.join("WebsiteData")) || has_local_storage(&new.join("WebsiteData")) {
        return Ok(false);
    }
    let staging = webkit.join(format!("{NEW_ID}.migrating"));
    if staging.exists() {
        fs::remove_dir_all(&staging)
            .map_err(|error| format!("Could not clear {}: {error}", staging.display()))?;
    }
    if let Err(error) = copy_tree(&old, &staging) {
        let _ = fs::remove_dir_all(&staging);
        return Err(error);
    }
    let aside = webkit.join(format!("{NEW_ID}.before-migration-{}", std::process::id()));
    let had_new = new.exists();
    if had_new {
        fs::rename(&new, &aside).map_err(|error| format!("Could not set aside {}: {error}", new.display()))?;
    }
    if let Err(error) = fs::rename(&staging, &new) {
        if had_new {
            let _ = fs::rename(&aside, &new);
        }
        let _ = fs::remove_dir_all(&staging);
        return Err(format!("Could not put {} in place: {error}", new.display()));
    }
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static NEXT: AtomicUsize = AtomicUsize::new(0);

    fn temp_dir() -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_webkit_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    fn seed(root: &Path, relative: &str, contents: &str) {
        let path = root.join(relative);
        fs::create_dir_all(path.parent().expect("parent")).expect("folders");
        fs::write(path, contents).expect("file");
    }

    #[test]
    fn copies_old_storage_with_its_salt_and_keeps_the_original() {
        let webkit = temp_dir();
        let storage = "WebsiteData/Default/abc/abc/LocalStorage/localstorage.sqlite3";
        seed(&webkit.join(OLD_ID), storage, "synthetic");
        seed(&webkit.join(OLD_ID), "WebsiteData/Default/salt", "salt");
        // WebKit may have made the folder without any localStorage in it.
        seed(&webkit.join(NEW_ID), "WebsiteData/Default/salt", "new salt");
        assert_eq!(migrate_web_storage(&webkit), Ok(true));
        assert_eq!(fs::read_to_string(webkit.join(NEW_ID).join(storage)).expect("copied"), "synthetic");
        assert_eq!(
            fs::read_to_string(webkit.join(NEW_ID).join("WebsiteData/Default/salt")).expect("salt"),
            "salt"
        );
        assert!(webkit.join(OLD_ID).join(storage).is_file(), "the original stays");
        assert_eq!(migrate_web_storage(&webkit), Ok(false));
        let _ = fs::remove_dir_all(webkit);
    }

    #[test]
    fn never_replaces_storage_the_new_app_already_has() {
        let webkit = temp_dir();
        let storage = "WebsiteData/LocalStorage/tauri_localhost_0.localstorage";
        assert_eq!(migrate_web_storage(&webkit), Ok(false), "nothing to carry over");
        seed(&webkit.join(OLD_ID), storage, "old");
        seed(&webkit.join(NEW_ID), storage, "new");
        assert_eq!(migrate_web_storage(&webkit), Ok(false));
        assert_eq!(fs::read_to_string(webkit.join(NEW_ID).join(storage)).expect("kept"), "new");
        let _ = fs::remove_dir_all(webkit);
    }

    #[test]
    fn new_id_matches_the_macos_config() {
        assert!(include_str!("../tauri.macos.conf.json").contains(&format!("\"{NEW_ID}\"")));
        assert!(include_str!("../tauri.conf.json").contains(&format!("\"{OLD_ID}\"")));
    }
}
