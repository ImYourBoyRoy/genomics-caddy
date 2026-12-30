// ./src-tauri/src/busy.rs
/*
Purpose: Keep the library from being moved or erased while something is writing into it.
Responsibilities:
- `JobGuard`: held by downloads, imports and other writers for as long as they run.
- `LibraryChange`: held by Move, Use, Erase and adoption; refused while a job runs.
How to run: covered by `pnpm run cargo:test`.
Operational notes: A writer takes `let _job = crate::busy::JobGuard::start()?;`. Research is
  read from its own running flag, so it needs no guard.
*/

use std::sync::atomic::Ordering;
use std::sync::{Mutex, MutexGuard, PoisonError};

const BUSY_MESSAGE: &str = "Genomics Caddy is still downloading, importing or researching. \
    Wait for it to finish, then try again.";
const CHANGING_MESSAGE: &str = "The library folder is being changed. Restart Genomics Caddy, then try again.";

#[derive(Debug, Default)]
struct Counts {
    jobs: usize,
    changing: bool,
}

#[derive(Debug)]
struct Gate(Mutex<Counts>);

impl Gate {
    const fn new() -> Self {
        Self(Mutex::new(Counts { jobs: 0, changing: false }))
    }

    fn counts(&self) -> MutexGuard<'_, Counts> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn job(&self) -> Result<JobGuard<'_>, String> {
        let mut counts = self.counts();
        if counts.changing {
            return Err(CHANGING_MESSAGE.to_string());
        }
        counts.jobs += 1;
        drop(counts);
        Ok(JobGuard { gate: self })
    }

    fn change(&self) -> Result<LibraryChange<'_>, String> {
        let mut counts = self.counts();
        if counts.changing {
            return Err(CHANGING_MESSAGE.to_string());
        }
        if counts.jobs > 0 {
            return Err(BUSY_MESSAGE.to_string());
        }
        counts.changing = true;
        drop(counts);
        Ok(LibraryChange { gate: self })
    }
}

static GATE: Gate = Gate::new();

/// Marks work that writes into the library until it is dropped.
#[derive(Debug)]
pub struct JobGuard<'a> {
    gate: &'a Gate,
}

impl JobGuard<'static> {
    /// Fails while the library folder is being moved or erased.
    pub fn start() -> Result<Self, String> {
        GATE.job()
    }
}

impl Drop for JobGuard<'_> {
    fn drop(&mut self) {
        let mut counts = self.gate.counts();
        counts.jobs = counts.jobs.saturating_sub(1);
    }
}

/// Exclusive hold on the library folder for a Move, Use, Erase or adoption.
#[derive(Debug)]
pub struct LibraryChange<'a> {
    gate: &'a Gate,
}

impl LibraryChange<'static> {
    /// Fails while anything is writing into the library.
    pub fn start() -> Result<Self, String> {
        if research_running() {
            return Err(BUSY_MESSAGE.to_string());
        }
        GATE.change()
    }
}

impl LibraryChange<'_> {
    /// The change succeeded and the app is about to restart or quit, so nothing may write any more.
    pub fn keep_until_restart(self) {
        std::mem::forget(self);
    }
}

impl Drop for LibraryChange<'_> {
    fn drop(&mut self) {
        self.gate.counts().changing = false;
    }
}

fn research_running() -> bool {
    crate::research::RESEARCH_RUNNING.load(Ordering::SeqCst)
}

/// True while a download, import or research job is writing into the library.
pub fn is_busy() -> bool {
    GATE.counts().jobs > 0 || research_running()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_running_job_blocks_a_library_change_until_it_ends() {
        let gate = Gate::new();
        let first = gate.job().expect("first job");
        let second = gate.job().expect("second job");
        assert!(gate.change().expect_err("jobs running").contains("still downloading"));
        drop(first);
        assert!(gate.change().is_err());
        drop(second);
        assert!(gate.change().is_ok());
    }

    #[test]
    fn a_library_change_blocks_new_jobs_and_a_second_change() {
        let gate = Gate::new();
        let change = gate.change().expect("change");
        assert!(gate.job().is_err());
        assert!(gate.change().is_err());
        drop(change);
        assert!(gate.job().is_ok());
    }

    #[test]
    fn a_change_kept_until_restart_never_lets_jobs_back_in() {
        let gate = Gate::new();
        gate.change().expect("change").keep_until_restart();
        assert!(gate.job().is_err());
    }
}
