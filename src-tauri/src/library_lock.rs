// ./src-tauri/src/library_lock.rs
/*
Purpose: Notice another Genomics Caddy process that has a library folder open.
Responsibilities:
- Each running process holds an OS file lock on `.gc-open-<pid>.lock` in its library.
- Probe the profile database for another connection (versions before the lock files).
- On macOS, also look for a second app process, which covers an idle older version.
How to run: covered by `pnpm run cargo:test`.
Operational notes: Lock files are released by the OS when a process ends. They are not part of
  the library, so Move and Erase leave them alone.
*/

use rusqlite::{Connection, ErrorCode, OpenFlags};
use std::fs::{self, File, OpenOptions, TryLockError};
use std::path::Path;
use std::sync::{Mutex, PoisonError};
use std::time::Duration;

const PREFIX: &str = ".gc-open-";
const SUFFIX: &str = ".lock";

/// Keeps this process's lock files open, and so locked, until it exits.
static HELD: Mutex<Vec<File>> = Mutex::new(Vec::new());

pub(crate) fn is_lock_file(name: &str) -> bool {
    name.starts_with(PREFIX) && name.ends_with(SUFFIX)
}

/// Marks `dir` as open by this process. Best effort: some network drives cannot lock.
pub fn hold(dir: &Path) {
    let path = dir.join(format!("{PREFIX}{}{SUFFIX}", std::process::id()));
    let Ok(file) = OpenOptions::new().create(true).truncate(false).write(true).open(path) else {
        return;
    };
    if file.try_lock().is_ok() {
        HELD.lock().unwrap_or_else(PoisonError::into_inner).push(file);
    }
}

/// The process that started this one. After "restart" that is the old app, which is on its way out.
fn parent_pid() -> Option<u32> {
    #[cfg(unix)]
    {
        Some(std::os::unix::process::parent_id())
    }
    #[cfg(not(unix))]
    {
        None
    }
}

/// True when another running process holds a lock file in `dir`. Stale lock files are removed.
pub(crate) fn lock_held_elsewhere(dir: &Path) -> bool {
    let Ok(entries) = fs::read_dir(dir) else {
        return false;
    };
    let own = std::process::id();
    let parent = parent_pid();
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Some(pid) = name
            .to_str()
            .and_then(|name| name.strip_prefix(PREFIX)?.strip_suffix(SUFFIX)?.parse::<u32>().ok())
        else {
            continue;
        };
        if pid == own || Some(pid) == parent {
            continue;
        }
        let path = entry.path();
        let Ok(file) = OpenOptions::new().read(true).write(true).open(&path) else {
            continue;
        };
        match file.try_lock() {
            Ok(()) => {
                drop(file);
                let _ = fs::remove_file(path);
            }
            Err(TryLockError::WouldBlock) => return true,
            Err(TryLockError::Error(_)) => {}
        }
    }
    false
}

/// True when another connection has the SQLite database open. Only meaningful while this process
/// holds no connection to it, so it is used at startup and on libraries that are not in use here.
pub(crate) fn database_open_elsewhere(path: &Path) -> bool {
    if !path.is_file() {
        return false;
    }
    let Ok(conn) = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE) else {
        return false;
    };
    let probe = conn
        .busy_timeout(Duration::from_millis(500))
        .and_then(|()| conn.query_row("PRAGMA locking_mode = EXCLUSIVE", [], |_| Ok(())))
        .and_then(|()| conn.execute_batch("BEGIN EXCLUSIVE; COMMIT;"));
    matches!(
        probe,
        Err(rusqlite::Error::SqliteFailure(error, _))
            if matches!(error.code, ErrorCode::DatabaseBusy | ErrorCode::DatabaseLocked)
    )
}

/// True when `ps` output (`pid command`) lists another copy of this app's bundle executable.
#[cfg(any(target_os = "macos", test))]
fn lists_other_app(ps_output: &str, executable: &str, own: u32, parent: Option<u32>) -> bool {
    let suffix = format!(".app/Contents/MacOS/{executable}");
    ps_output.lines().any(|line| {
        line.trim().split_once(char::is_whitespace).is_some_and(|(pid, command)| {
            pid.parse::<u32>()
                .is_ok_and(|pid| pid != own && Some(pid) != parent && command.trim().ends_with(&suffix))
        })
    })
}

/// macOS: another Genomics Caddy of this account is running, whatever library it has open.
pub(crate) fn other_app_running() -> bool {
    #[cfg(target_os = "macos")]
    {
        let Some(executable) = std::env::current_exe()
            .ok()
            .and_then(|exe| exe.file_name().and_then(|name| name.to_str()).map(str::to_string))
        else {
            return false;
        };
        // `-x` without `-a`: this account's processes, including those without a terminal.
        std::process::Command::new("/bin/ps")
            .args(["-xo", "pid=,comm="])
            .output()
            .is_ok_and(|output| {
                lists_other_app(
                    &String::from_utf8_lossy(&output.stdout),
                    &executable,
                    std::process::id(),
                    parent_pid(),
                )
            })
    }
    #[cfg(not(target_os = "macos"))]
    {
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static NEXT: AtomicUsize = AtomicUsize::new(0);

    fn temp_dir() -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "dna_tools_library_lock_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    #[test]
    fn a_locked_file_from_another_process_is_seen_and_a_stale_one_removed() {
        let dir = temp_dir();
        hold(&dir);
        assert!(!lock_held_elsewhere(&dir), "this process's own lock does not count");
        let other = dir.join(".gc-open-4000000000.lock");
        let file = File::create(&other).expect("lock file");
        file.try_lock().expect("lock");
        assert!(lock_held_elsewhere(&dir));
        drop(file);
        assert!(!lock_held_elsewhere(&dir));
        assert!(!other.exists());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn an_open_database_is_seen() {
        let dir = temp_dir();
        let path = dir.join("user_genome.db");
        let conn = Connection::open(&path).expect("database");
        conn.query_row("PRAGMA journal_mode = WAL", [], |_| Ok(())).expect("wal");
        conn.execute_batch("CREATE TABLE samples (id INTEGER PRIMARY KEY);").expect("schema");
        assert!(database_open_elsewhere(&path));
        drop(conn);
        assert!(!database_open_elsewhere(&path));
        assert!(!database_open_elsewhere(&dir.join("absent.db")));
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn process_list_finds_only_another_copy_of_the_app() {
        let list = "  10 /Applications/Genomics Caddy.app/Contents/MacOS/DNA-Tools\n\
                      11 /usr/libexec/other\n\
                      12 /Users/ada/Desktop/Genomics Caddy.app/Contents/MacOS/DNA-Tools\n";
        assert!(lists_other_app(list, "DNA-Tools", 10, Some(1)));
        assert!(!lists_other_app(list, "DNA-Tools", 10, Some(12)), "the restarting parent");
        assert!(!lists_other_app(list, "Another", 10, None));
    }
}
