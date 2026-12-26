// ./src-tauri/src/report_timing.rs
/*
Purpose: Per-phase duration lines for report generation, written to the app log.
Format: `[REPORT_TIMING] sample=<id> phase=<name> ms=<n>`.
Privacy: a line holds the numeric profile id, a fixed phase name and a duration. Never a name,
file name, rsID or genotype. Phase names are lowercase identifiers chosen in code.
Use: `PhaseClock` for the command layer (each `mark` logs the time since the previous mark) and
`log_phase` / `timed` for steps inside `report.rs`, where a phase already has its own start time.
*/

use std::time::{Duration, Instant};

/// Log tag shared by every timing line, so one search finds them all.
pub const TAG: &str = "REPORT_TIMING";

fn millis(elapsed: Duration) -> u64 {
    u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
}

/// The message part of a timing line (the log adds the `[REPORT_TIMING]` tag).
/// A phase name that is not a plain lowercase identifier is replaced, so no free text can reach the log.
pub fn format_line(sample_id: i64, phase: &str, elapsed_ms: u64) -> String {
    let safe = !phase.is_empty()
        && phase
            .bytes()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'_');
    let phase = if safe { phase } else { "invalid_phase_name" };
    format!("sample={sample_id} phase={phase} ms={elapsed_ms}")
}

/// Write one timing line for a phase that took `elapsed`.
pub fn log_phase(sample_id: i64, phase: &str, elapsed: Duration) {
    crate::app_log::log(TAG, &format_line(sample_id, phase, millis(elapsed)));
}

/// Run `work`, log how long it took as `phase`, and return its result.
pub fn timed<T>(sample_id: i64, phase: &str, work: impl FnOnce() -> T) -> T {
    let started = Instant::now();
    let value = work();
    log_phase(sample_id, phase, started.elapsed());
    value
}

/// Logs the time between consecutive marks, then a `total` line on `finish`.
pub struct PhaseClock {
    sample_id: i64,
    started: Instant,
    last: Instant,
}

impl PhaseClock {
    pub fn new(sample_id: i64) -> Self {
        let now = Instant::now();
        Self { sample_id, started: now, last: now }
    }

    /// Log the time since the previous mark (or the start) under `phase`, and return it in milliseconds.
    pub fn mark(&mut self, phase: &str) -> u64 {
        let now = Instant::now();
        let elapsed = now.duration_since(self.last);
        self.last = now;
        log_phase(self.sample_id, phase, elapsed);
        millis(elapsed)
    }

    /// Log the whole run as `total`.
    pub fn finish(&self) -> u64 {
        let elapsed = self.started.elapsed();
        log_phase(self.sample_id, "total", elapsed);
        millis(elapsed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_line_has_the_sample_phase_and_milliseconds_only() {
        assert_eq!(
            format_line(3, "clinvar_join_scan", 41_234),
            "sample=3 phase=clinvar_join_scan ms=41234"
        );
    }

    #[test]
    fn a_phase_name_with_free_text_never_reaches_the_log() {
        for bad in ["", "Has Space", "rs123=AG", "line\nbreak", "UPPER"] {
            assert_eq!(format_line(1, bad, 5), "sample=1 phase=invalid_phase_name ms=5", "{bad:?}");
        }
    }

    #[test]
    fn the_clock_marks_and_finishes_without_panicking() {
        let mut clock = PhaseClock::new(9);
        clock.mark("one");
        clock.mark("two");
        assert!(clock.finish() < 60_000);
    }

    #[test]
    fn timed_returns_the_value_of_the_work() {
        assert_eq!(timed(2, "step", || 7 + 1), 8);
    }
}
