// ./src-tauri/src/offline/scheduler.rs
//! Pure scheduling decisions for one reference-data sync run.
//!
//! Nothing here touches the network, the disk, SQLite or Tauri: the run loop in
//! `sync.rs` owns a list of [`Job`]s, asks these functions what to do next, and
//! reports what happened by changing each job's [`JobState`]. That keeps the
//! rules (host cap, global cap, import order, dependencies, failure isolation)
//! unit-testable without a download.
//!
//! Rules
//! - At most [`MAX_PARALLEL_DOWNLOADS`] downloads run at once.
//! - At most one download per host family (`ftp.ncbi.nlm.nih.gov` and
//!   `ftp.ncbi.nih.gov` are one publisher, "ncbi").
//! - Imports never overlap. The next import is the lowest manifest-order job
//!   whose file is on disk and whose dependencies are finished.
//! - One job failing, or being cancelled, never stops another job. It only
//!   blocks jobs that depend on it.

use super::manifest::{OfflineAssetId, all_assets};
use std::sync::atomic::{AtomicU64, Ordering};

/// Global cap on simultaneous downloads (the per-host cap below also applies).
pub const MAX_PARALLEL_DOWNLOADS: usize = 3;

/// Publishers that serve under more than one host name share one connection slot.
pub fn host_family(host: &str) -> &str {
    // True for the domain itself or any sub-domain of it (a dot boundary, so
    // `evilncbi.nih.gov` is not mistaken for NCBI).
    let in_domain = |domain: &str| {
        let (host, domain) = (host.as_bytes(), domain.as_bytes());
        host.eq_ignore_ascii_case(domain)
            || (host.len() > domain.len()
                && host[host.len() - domain.len() - 1] == b'.'
                && host[host.len() - domain.len()..].eq_ignore_ascii_case(domain))
    };
    if in_domain("ncbi.nlm.nih.gov") || in_domain("ncbi.nih.gov") {
        "ncbi"
    } else {
        host
    }
}

/// Position of an asset in the manifest. Unknown ids sort last.
pub fn manifest_order(id: OfflineAssetId) -> usize {
    all_assets()
        .iter()
        .position(|def| def.id == id)
        .unwrap_or(usize::MAX)
}

/// Assets whose import must wait for another asset's import to finish, when that
/// other asset is part of the same run.
///
/// Verified by reading the importers (2026-12-18):
/// - `import_clinvar_submission_summary` opens its own `clinvar_submissions.db`
///   and stores only the submission rows keyed by `variation_id` text. It never
///   reads `clinvar.db`, so it does not depend on the variant summary.
/// - `import_clinvar_variant_summary`, the dbSNP, MANE, ClinPGx, ClinGen and GWAS
///   importers read only their own downloaded file and write only their own
///   catalog database.
/// - `build_variant_locus_*` (Tier 2) copies `genotypes.position_grch38` that
///   profile import already lifted, so it does not read the chain itself, but
///   `AGENTS.md` requires the locus index to be skipped until a validated chain
///   exists. The run therefore holds it behind the chain and checks the chain
///   (`load_required_liftover_engine`) when its turn comes.
///
/// Not verified: runtime behaviour of the importers against real downloads
/// (they were read, not run). Anything not listed here has no dependency and
/// falls back to manifest order.
pub fn import_dependencies(id: OfflineAssetId) -> &'static [OfflineAssetId] {
    match id {
        OfflineAssetId::Tier2VariantLocus => &[OfflineAssetId::LiftoverChain],
        _ => &[],
    }
}

/// Where a job is in its life. Terminal states: `Done`, `Skipped`, `Failed`,
/// `Cancelled`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum JobState {
    /// Needs a download and has not started one.
    QueuedDownload,
    Downloading,
    /// The file is on disk (just downloaded, or already there) and waits for
    /// the single import slot.
    AwaitingImport,
    Importing,
    /// Imported (or finished with nothing to import).
    Done,
    /// Nothing to do: already current, or deliberately skipped.
    Skipped,
    Failed,
    Cancelled,
}

impl JobState {
    pub fn is_terminal(self) -> bool {
        matches!(
            self,
            Self::Done | Self::Skipped | Self::Failed | Self::Cancelled
        )
    }

    fn is_satisfied(self) -> bool {
        matches!(self, Self::Done | Self::Skipped)
    }

    fn is_dead(self) -> bool {
        matches!(self, Self::Failed | Self::Cancelled)
    }
}

/// The scheduler's view of one asset in the run.
#[derive(Debug, Clone)]
pub struct Job {
    pub id: OfflineAssetId,
    /// Manifest order; lower runs first among equals.
    pub order: usize,
    /// Host family for downloads; `None` for jobs that never download.
    pub family: Option<String>,
    pub state: JobState,
}

impl Job {
    pub fn new(id: OfflineAssetId, host: Option<&str>, state: JobState) -> Self {
        Self {
            id,
            order: manifest_order(id),
            family: host
                .filter(|host| !host.is_empty())
                .map(|host| host_family(host).to_string()),
            state,
        }
    }
}

/// Indexes of queued downloads that may start now, in start order.
///
/// Honours the global cap (counting downloads already running) and one download
/// per host family (counting running ones). A job whose host is busy is skipped,
/// not waited for, so a later job on a free host can still start.
pub fn pick_downloads(jobs: &[Job], cap: usize) -> Vec<usize> {
    let mut active = 0usize;
    let mut busy: Vec<&str> = Vec::new();
    for job in jobs {
        if job.state == JobState::Downloading {
            active += 1;
            if let Some(family) = job.family.as_deref() {
                busy.push(family);
            }
        }
    }
    let mut queued: Vec<usize> = (0..jobs.len())
        .filter(|&index| jobs[index].state == JobState::QueuedDownload)
        .collect();
    queued.sort_by_key(|&index| (jobs[index].order, index));

    let mut picked = Vec::new();
    for index in queued {
        if active >= cap {
            break;
        }
        let family = jobs[index].family.as_deref();
        if let Some(family) = family {
            if busy.contains(&family) {
                continue;
            }
            busy.push(family);
        }
        active += 1;
        picked.push(index);
    }
    picked
}

/// Whether a job's dependencies (those present in the run) are finished.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DependencyStatus {
    /// Every dependency in the run is done or skipped (or none is in the run).
    Ready,
    /// A dependency in the run has not finished yet.
    Waiting,
    /// A dependency in the run failed or was cancelled: this job cannot run.
    Blocked,
}

pub fn dependency_status(jobs: &[Job], index: usize) -> DependencyStatus {
    let mut waiting = false;
    for dependency in import_dependencies(jobs[index].id) {
        for other in jobs.iter().filter(|job| job.id == *dependency) {
            if other.state.is_dead() {
                return DependencyStatus::Blocked;
            }
            if !other.state.is_satisfied() {
                waiting = true;
            }
        }
    }
    if waiting {
        DependencyStatus::Waiting
    } else {
        DependencyStatus::Ready
    }
}

/// The next job to import, or `None` when an import is already running or
/// nothing that is ready can start. Imports never overlap.
pub fn pick_import(jobs: &[Job]) -> Option<usize> {
    if jobs.iter().any(|job| job.state == JobState::Importing) {
        return None;
    }
    (0..jobs.len())
        .filter(|&index| {
            jobs[index].state == JobState::AwaitingImport
                && dependency_status(jobs, index) == DependencyStatus::Ready
        })
        .min_by_key(|&index| (jobs[index].order, index))
}

/// Jobs waiting for an import slot whose dependency can never finish. The run
/// loop marks these skipped with a plain message.
pub fn blocked_jobs(jobs: &[Job]) -> Vec<usize> {
    (0..jobs.len())
        .filter(|&index| {
            jobs[index].state == JobState::AwaitingImport
                && dependency_status(jobs, index) == DependencyStatus::Blocked
        })
        .collect()
}

/// Mark every download that has not started as cancelled and return their
/// indexes. Running downloads report their own cancellation; jobs whose file is
/// already on disk keep their place in the import queue.
pub fn cancel_queued(jobs: &mut [Job]) -> Vec<usize> {
    let mut cancelled = Vec::new();
    for (index, job) in jobs.iter_mut().enumerate() {
        if job.state == JobState::QueuedDownload {
            job.state = JobState::Cancelled;
            cancelled.push(index);
        }
    }
    cancelled
}

/// Whether the whole run has nothing left to do.
pub fn is_finished(jobs: &[Job]) -> bool {
    jobs.iter().all(|job| job.state.is_terminal())
}

/// Per-tier byte budget shared by all download tasks of a run. Atomic, so
/// parallel downloads add to it without a lock.
#[derive(Debug, Default)]
pub struct ByteBudget {
    used: [AtomicU64; 3],
}

impl ByteBudget {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn add(&self, tier: u8, bytes: u64) {
        if let Some(slot) = self.used.get(usize::from(tier)) {
            slot.fetch_add(bytes, Ordering::SeqCst);
        }
    }

    pub fn used(&self, tier: u8) -> u64 {
        self.used
            .get(usize::from(tier))
            .map_or(0, |slot| slot.load(Ordering::SeqCst))
    }

    /// True once the tier has used its whole budget (same rule as the old
    /// sequential counter: `used >= budget`).
    pub fn exhausted(&self, tier: u8, budget: u64) -> bool {
        self.used(tier) >= budget
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use OfflineAssetId as Id;

    fn download_job(id: Id, host: &str) -> Job {
        Job::new(id, Some(host), JobState::QueuedDownload)
    }

    /// Every download job of a full "all nine catalogs" run, in manifest order.
    fn full_run() -> Vec<Job> {
        vec![
            download_job(Id::GwasCatalog, "ftp.ebi.ac.uk"),
            download_job(Id::LiftoverChain, "hgdownload.soe.ucsc.edu"),
            download_job(Id::ClinvarVariantSummary, "ftp.ncbi.nlm.nih.gov"),
            download_job(Id::ClinvarSubmissionSummary, "ftp.ncbi.nlm.nih.gov"),
            download_job(Id::PharmgkbClinicalVariants, "api.clinpgx.org"),
            download_job(Id::PharmgkbGenes, "api.clinpgx.org"),
            download_job(Id::ClingenGeneValidity, "search.clinicalgenome.org"),
            download_job(Id::ManeSelectSummary, "ftp.ncbi.nlm.nih.gov"),
            download_job(Id::DbsnpMergedJson, "ftp.ncbi.nih.gov"),
            download_job(Id::DbsnpWithdrawnJson, "ftp.ncbi.nih.gov"),
        ]
    }

    fn ids(jobs: &[Job], picked: &[usize]) -> Vec<Id> {
        picked.iter().map(|&index| jobs[index].id).collect()
    }

    fn start(jobs: &mut [Job], picked: &[usize]) {
        for &index in picked {
            jobs[index].state = JobState::Downloading;
        }
    }

    #[test]
    fn both_ncbi_host_names_share_one_family() {
        assert_eq!(host_family("ftp.ncbi.nlm.nih.gov"), "ncbi");
        assert_eq!(host_family("ftp.ncbi.nih.gov"), "ncbi");
        assert_eq!(host_family("FTP.NCBI.NLM.NIH.GOV"), "ncbi");
        assert_eq!(host_family("ftp.ebi.ac.uk"), "ftp.ebi.ac.uk");
        assert_eq!(host_family("api.clinpgx.org"), "api.clinpgx.org");
        // A host that merely ends the same way as a letter run is not ncbi.
        assert_eq!(host_family("evilncbi.nih.gov"), "evilncbi.nih.gov");
    }

    #[test]
    fn every_manifest_download_host_maps_to_the_expected_family() {
        for def in all_assets() {
            if def.url.is_some() {
                let family = host_family(def.host);
                let is_ncbi = def.host.contains("ncbi");
                assert_eq!(family == "ncbi", is_ncbi, "{:?}", def.id);
            }
        }
    }

    #[test]
    fn global_cap_limits_a_full_run_to_three_downloads_on_different_hosts() {
        let mut jobs = full_run();
        let picked = pick_downloads(&jobs, MAX_PARALLEL_DOWNLOADS);
        assert_eq!(
            ids(&jobs, &picked),
            vec![Id::GwasCatalog, Id::LiftoverChain, Id::ClinvarVariantSummary]
        );
        start(&mut jobs, &picked);
        // Cap is full: nothing else starts.
        assert!(pick_downloads(&jobs, MAX_PARALLEL_DOWNLOADS).is_empty());
    }

    #[test]
    fn never_two_downloads_on_one_host_family_even_across_ncbi_names() {
        let mut jobs = full_run();
        let picked = pick_downloads(&jobs, 10);
        // With no global cap only one ncbi job (the first in order), one per other host.
        let families: Vec<_> = picked
            .iter()
            .map(|&index| jobs[index].family.clone().expect("family"))
            .collect();
        let mut unique = families.clone();
        unique.sort();
        unique.dedup();
        assert_eq!(unique.len(), families.len(), "{families:?}");
        assert_eq!(families.iter().filter(|family| *family == "ncbi").count(), 1);
        start(&mut jobs, &picked);
        assert!(pick_downloads(&jobs, 10).is_empty());
    }

    #[test]
    fn a_busy_host_is_skipped_so_a_later_free_host_starts() {
        let mut jobs = full_run();
        let picked = pick_downloads(&jobs, MAX_PARALLEL_DOWNLOADS);
        start(&mut jobs, &picked);
        // The chain (ucsc) finishes: one slot opens, ncbi is still busy with
        // the ClinVar summary, so the submission summary and MANE are skipped
        // and the next free host (ClinPGx) starts.
        jobs[1].state = JobState::AwaitingImport;
        let next = pick_downloads(&jobs, MAX_PARALLEL_DOWNLOADS);
        assert_eq!(ids(&jobs, &next), vec![Id::PharmgkbClinicalVariants]);
    }

    #[test]
    fn a_finished_ncbi_download_frees_the_host_for_the_next_ncbi_job() {
        let mut jobs = full_run();
        jobs[2].state = JobState::AwaitingImport; // ClinVar summary downloaded
        let next = pick_downloads(&jobs, 1);
        // Order wins: the GWAS catalog is first in the manifest.
        assert_eq!(ids(&jobs, &next), vec![Id::GwasCatalog]);
        jobs[0].state = JobState::Done;
        jobs[1].state = JobState::Done;
        let next = pick_downloads(&jobs, 1);
        assert_eq!(ids(&jobs, &next), vec![Id::ClinvarSubmissionSummary]);
    }

    #[test]
    fn downloads_start_in_manifest_order_regardless_of_list_order() {
        let mut jobs = full_run();
        jobs.reverse();
        let picked = pick_downloads(&jobs, 2);
        assert_eq!(ids(&jobs, &picked), vec![Id::GwasCatalog, Id::LiftoverChain]);
    }

    #[test]
    fn imports_run_one_at_a_time_in_manifest_order_among_ready_files() {
        let mut jobs = full_run();
        // ClinGen and GWAS land first, in that order; ClinVar is still downloading.
        jobs[6].state = JobState::AwaitingImport;
        jobs[0].state = JobState::AwaitingImport;
        jobs[2].state = JobState::Downloading;
        assert_eq!(pick_import(&jobs).map(|index| jobs[index].id), Some(Id::GwasCatalog));

        jobs[0].state = JobState::Importing;
        // An import is running: nothing else may start.
        assert_eq!(pick_import(&jobs), None);

        jobs[0].state = JobState::Done;
        assert_eq!(
            pick_import(&jobs).map(|index| jobs[index].id),
            Some(Id::ClingenGeneValidity)
        );
    }

    #[test]
    fn an_import_can_start_while_other_downloads_continue() {
        let mut jobs = full_run();
        jobs[1].state = JobState::AwaitingImport;
        jobs[0].state = JobState::Downloading;
        jobs[2].state = JobState::Downloading;
        assert_eq!(
            pick_import(&jobs).map(|index| jobs[index].id),
            Some(Id::LiftoverChain)
        );
    }

    #[test]
    fn a_ready_later_file_does_not_wait_for_an_earlier_one_still_downloading() {
        let mut jobs = full_run();
        jobs[0].state = JobState::Downloading; // GWAS (first in order) not here yet
        jobs[4].state = JobState::AwaitingImport;
        assert_eq!(
            pick_import(&jobs).map(|index| jobs[index].id),
            Some(Id::PharmgkbClinicalVariants)
        );
    }

    #[test]
    fn the_variant_locus_index_waits_for_the_liftover_chain_in_the_same_run() {
        let mut jobs = vec![
            download_job(Id::LiftoverChain, "hgdownload.soe.ucsc.edu"),
            Job::new(Id::Tier2VariantLocus, None, JobState::AwaitingImport),
        ];
        assert_eq!(dependency_status(&jobs, 1), DependencyStatus::Waiting);
        assert_eq!(pick_import(&jobs), None);

        jobs[0].state = JobState::AwaitingImport;
        // The chain imports first even though both are ready.
        assert_eq!(pick_import(&jobs), Some(0));
        jobs[0].state = JobState::Importing;
        assert_eq!(pick_import(&jobs), None);
        jobs[0].state = JobState::Done;
        assert_eq!(dependency_status(&jobs, 1), DependencyStatus::Ready);
        assert_eq!(pick_import(&jobs), Some(1));
    }

    #[test]
    fn an_already_current_chain_counts_as_satisfied() {
        let jobs = vec![
            Job::new(Id::LiftoverChain, Some("hgdownload.soe.ucsc.edu"), JobState::Skipped),
            Job::new(Id::Tier2VariantLocus, None, JobState::AwaitingImport),
        ];
        assert_eq!(pick_import(&jobs), Some(1));
    }

    #[test]
    fn the_variant_locus_index_has_no_dependency_when_the_chain_is_not_in_the_run() {
        let jobs = vec![Job::new(Id::Tier2VariantLocus, None, JobState::AwaitingImport)];
        assert_eq!(dependency_status(&jobs, 0), DependencyStatus::Ready);
        assert_eq!(pick_import(&jobs), Some(0));
    }

    #[test]
    fn a_failed_chain_blocks_only_the_variant_locus_index() {
        let mut jobs = full_run();
        jobs.push(Job::new(Id::Tier2VariantLocus, None, JobState::AwaitingImport));
        jobs[1].state = JobState::Failed;
        let tier2 = jobs.len() - 1;
        assert_eq!(dependency_status(&jobs, tier2), DependencyStatus::Blocked);
        assert_eq!(blocked_jobs(&jobs), vec![tier2]);
        // Other catalogs are not blocked.
        jobs[2].state = JobState::AwaitingImport;
        assert_eq!(
            pick_import(&jobs).map(|index| jobs[index].id),
            Some(Id::ClinvarVariantSummary)
        );
    }

    #[test]
    fn the_two_clinvar_catalogs_do_not_depend_on_each_other() {
        assert!(import_dependencies(Id::ClinvarSubmissionSummary).is_empty());
        assert!(import_dependencies(Id::ClinvarVariantSummary).is_empty());
        // The submission file can import before the variant summary has landed.
        let mut jobs = full_run();
        jobs[2].state = JobState::Downloading;
        jobs[3].state = JobState::AwaitingImport;
        assert_eq!(
            pick_import(&jobs).map(|index| jobs[index].id),
            Some(Id::ClinvarSubmissionSummary)
        );
    }

    #[test]
    fn one_failure_does_not_stop_the_other_downloads_or_imports() {
        let mut jobs = full_run();
        let picked = pick_downloads(&jobs, MAX_PARALLEL_DOWNLOADS);
        start(&mut jobs, &picked);
        jobs[0].state = JobState::Failed; // GWAS failed
        // Its slot and its host are free again and the rest carries on.
        let next = pick_downloads(&jobs, MAX_PARALLEL_DOWNLOADS);
        assert_eq!(ids(&jobs, &next), vec![Id::PharmgkbClinicalVariants]);
        jobs[1].state = JobState::AwaitingImport;
        assert_eq!(pick_import(&jobs), Some(1));
        assert!(!is_finished(&jobs));
    }

    #[test]
    fn the_run_is_finished_only_when_every_job_is_terminal() {
        let mut jobs = full_run();
        assert!(!is_finished(&jobs));
        for job in &mut jobs {
            job.state = JobState::Done;
        }
        jobs[3].state = JobState::Failed;
        jobs[5].state = JobState::Cancelled;
        jobs[7].state = JobState::Skipped;
        assert!(is_finished(&jobs));
        jobs[7].state = JobState::AwaitingImport;
        assert!(!is_finished(&jobs));
    }

    #[test]
    fn cancelling_clears_queued_downloads_but_keeps_files_already_on_disk() {
        let mut jobs = full_run();
        jobs[0].state = JobState::Downloading;
        jobs[1].state = JobState::AwaitingImport;
        jobs[2].state = JobState::Importing;
        let cancelled = cancel_queued(&mut jobs);
        assert_eq!(cancelled.len(), jobs.len() - 3);
        assert_eq!(jobs[0].state, JobState::Downloading);
        assert_eq!(jobs[1].state, JobState::AwaitingImport);
        assert_eq!(jobs[2].state, JobState::Importing);
        assert!(pick_downloads(&jobs, MAX_PARALLEL_DOWNLOADS).is_empty());
    }

    #[test]
    fn import_only_jobs_without_a_host_never_take_a_download_slot() {
        let jobs = vec![
            Job::new(Id::PharmgkbGenes, Some("api.clinpgx.org"), JobState::AwaitingImport),
            download_job(Id::GwasCatalog, "ftp.ebi.ac.uk"),
        ];
        assert_eq!(pick_downloads(&jobs, 1), vec![1]);
    }

    #[test]
    fn the_byte_budget_is_shared_across_threads_without_losing_bytes() {
        let budget = std::sync::Arc::new(ByteBudget::new());
        let handles: Vec<_> = (0..8)
            .map(|_| {
                let budget = std::sync::Arc::clone(&budget);
                std::thread::spawn(move || {
                    for _ in 0..1000 {
                        budget.add(1, 3);
                    }
                })
            })
            .collect();
        for handle in handles {
            handle.join().expect("budget thread");
        }
        assert_eq!(budget.used(1), 24_000);
        assert_eq!(budget.used(0), 0);
        assert!(budget.exhausted(1, 24_000));
        assert!(!budget.exhausted(1, 24_001));
        // An unknown tier is ignored rather than panicking.
        budget.add(9, 5);
        assert_eq!(budget.used(9), 0);
    }
}
