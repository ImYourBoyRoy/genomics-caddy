// ./src-tauri/src/offline/transfer.rs
//! Pure building blocks for the single-file transfer engine in `download.rs`.
//!
//! Nothing here touches the network, the disk or a clock the caller does not pass in, so every
//! rule (retry policy, error classification, backoff with jitter, `Retry-After` parsing, speed
//! smoothing, plain-language messages) is unit-tested without a server.

use std::io;
use std::path::{Component, Path, Prefix};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Default number of tries for one file (the first try plus seven automatic retries).
/// With [`BACKOFF_UNIT`] and [`MAX_BACKOFF_WAIT`] the waits add up to about three minutes, so a
/// publisher that refuses connections for a short while does not fail the download.
pub const DEFAULT_MAX_ATTEMPTS: u32 = 8;
/// Longest wait the app's own backoff picks.
pub const MAX_BACKOFF_WAIT: Duration = Duration::from_secs(60);
/// Longest `Retry-After` the engine honors (seconds or HTTP date).
pub const RETRY_AFTER_CAP: Duration = Duration::from_secs(300);
/// Backoff for the first retry; each following retry doubles it (2, 4, 8, 16, 32, 60, 60 s).
pub const BACKOFF_UNIT: Duration = Duration::from_secs(2);
/// A server that gives no validator cannot resume. For a file over this size the engine allows at
/// most one automatic restart from zero, because every restart repeats the whole transfer.
pub const LARGE_FILE_BYTES: u64 = 100 * 1024 * 1024;
/// Half-life of the smoothed speed shown to the user.
pub const SPEED_HALF_LIFE_SECS: f64 = 8.0;
/// The smoothed speed reads 0.0 ("not known yet") until this much time has passed...
pub const SPEED_WARMUP_SECS: f64 = 3.0;
/// ...or this many bytes have been received on the current connection, whichever comes first.
pub const SPEED_WARMUP_BYTES: u64 = 1024 * 1024;

/// Why a transfer failed, in the words the contract uses (`as_str` is the snake_case name).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TransferErrorKind {
    Network,
    Timeout,
    Server,
    RateLimited,
    NotFound,
    Refused,
    DiskFull,
    Checksum,
    SizeCeiling,
    Cancelled,
    Other,
}

impl TransferErrorKind {
    #[must_use]
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Network => "network",
            Self::Timeout => "timeout",
            Self::Server => "server",
            Self::RateLimited => "rate_limited",
            Self::NotFound => "not_found",
            Self::Refused => "refused",
            Self::DiskFull => "disk_full",
            Self::Checksum => "checksum",
            Self::SizeCeiling => "size_ceiling",
            Self::Cancelled => "cancelled",
            Self::Other => "other",
        }
    }

    /// True for failures that the engine retries by itself: a dropped or refused connection, a
    /// stall, a 5xx answer and 429. A bad checksum has its own one-retry rule in the engine.
    #[must_use]
    pub fn is_transient(&self) -> bool {
        matches!(
            self,
            Self::Network | Self::Timeout | Self::Server | Self::RateLimited
        )
    }

    /// Plain-language sentence (US grade 5 to 8) with no URL and no library text.
    #[must_use]
    pub fn plain_message(&self) -> &'static str {
        match self {
            Self::Network => "The internet connection dropped during the download.",
            Self::Timeout => "The download server stopped sending data.",
            Self::Server => "The download server had a problem. It may be busy.",
            Self::RateLimited => "The download server asked us to slow down.",
            Self::NotFound => {
                "The file is no longer at its usual place. The data source may have moved it."
            }
            Self::Refused => "The download server would not let us have this file.",
            Self::DiskFull => "Your disk is full.",
            Self::Checksum => {
                "The downloaded file did not match the check code the source published, so it was thrown away."
            }
            Self::SizeCeiling => "The file is larger than this app expects, so it was not saved.",
            Self::Cancelled => "The download was stopped. Your progress is saved.",
            Self::Other => "The download could not be finished.",
        }
    }
}

/// Final failure of a transfer.
///
/// `message` is plain language for the screen. `retryable` is true when trying again later may
/// work (the failure is transient). It is false when the same request would fail again unchanged:
/// not found, refused, over the size ceiling, disk full until space is freed, a repeated checksum
/// mismatch, a cancel, or a big file from a server that cannot resume.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TransferError {
    pub kind: TransferErrorKind,
    pub message: String,
    pub retryable: bool,
}

impl TransferError {
    #[must_use]
    pub fn new(kind: TransferErrorKind, message: impl Into<String>, retryable: bool) -> Self {
        Self {
            kind,
            message: message.into(),
            retryable,
        }
    }

    #[must_use]
    pub fn from_kind(kind: TransferErrorKind) -> Self {
        Self::new(kind, kind.plain_message(), kind.is_transient())
    }
}

impl std::fmt::Display for TransferError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message)
    }
}

/// Progress and status events for the caller (the scheduler turns them into UI events).
#[derive(Debug, Clone)]
pub enum TransferEvent {
    /// `total_bytes` is 0 when the server did not say. `resumed_bytes` is what was already on disk
    /// when the current connection started. `speed_bps` is 0.0 until the speed is known (see
    /// [`SpeedMeter`]).
    Progress {
        bytes_done: u64,
        total_bytes: u64,
        resumed_bytes: u64,
        speed_bps: f64,
    },
    /// A wait before the next try. `attempt` is the number of the try about to start (2 for the
    /// first retry), `max_attempts` the limit, `kind` and `message` say why the last try failed.
    Retrying {
        attempt: u32,
        max_attempts: u32,
        retry_in: Duration,
        kind: TransferErrorKind,
        message: String,
    },
    /// The file is complete and its checksum is being computed.
    Verifying,
}

/// What the engine does with an HTTP status that is not a success.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct StatusClass {
    pub kind: TransferErrorKind,
    pub retry: bool,
}

/// Classify a non-success HTTP status. 404 and 410 are not found, 401 and 403 are refused,
/// 429 and 5xx (and 408) are worth another try, everything else is a plain failure.
#[must_use]
pub fn classify_status(code: u16) -> StatusClass {
    let (kind, retry) = match code {
        404 | 410 => (TransferErrorKind::NotFound, false),
        401 | 403 | 451 => (TransferErrorKind::Refused, false),
        429 => (TransferErrorKind::RateLimited, true),
        408 => (TransferErrorKind::Timeout, true),
        500..=599 => (TransferErrorKind::Server, true),
        _ => (TransferErrorKind::Other, false),
    };
    StatusClass { kind, retry }
}

/// Only these statuses carry a `Retry-After` that the engine honors.
#[must_use]
pub fn honors_retry_after(code: u16) -> bool {
    code == 429 || code == 503
}

/// True when the OS says the disk (or the user's quota) is full: Unix ENOSPC (28), Windows
/// `ERROR_DISK_FULL` (112) and `ERROR_HANDLE_DISK_FULL` (39), or the matching Rust error kinds.
#[must_use]
pub fn is_disk_full(error: &io::Error) -> bool {
    if matches!(
        error.kind(),
        io::ErrorKind::StorageFull | io::ErrorKind::QuotaExceeded
    ) {
        return true;
    }
    #[cfg(unix)]
    {
        error.raw_os_error() == Some(28)
    }
    #[cfg(windows)]
    {
        matches!(error.raw_os_error(), Some(112 | 39))
    }
    #[cfg(not(any(unix, windows)))]
    {
        false
    }
}

/// A short name for the volume that holds `path`, for the disk-full message. On Windows this is
/// the drive (`C:`) or the network share; elsewhere there is no portable way to read the mount
/// point, so it is the folder itself.
#[must_use]
pub fn volume_label(path: &Path) -> String {
    if let Some(Component::Prefix(prefix)) = path.components().next() {
        return match prefix.kind() {
            Prefix::Disk(letter) | Prefix::VerbatimDisk(letter) => {
                format!("drive {}:", char::from(letter).to_ascii_uppercase())
            }
            _ => format!("the location {}", prefix.as_os_str().to_string_lossy()),
        };
    }
    let folder = path.parent().filter(|p| !p.as_os_str().is_empty());
    format!("the disk that holds {}", folder.unwrap_or(path).display())
}

/// The disk-full message, naming the volume.
#[must_use]
pub fn disk_full_message(path: &Path) -> String {
    format!(
        "Your disk is full. Free some space on {} and try again.",
        volume_label(path)
    )
}

/// Exponential backoff: `unit` before the second try, then 2x, 4x, 8x... with plus or minus 25%
/// jitter. `failed_attempt` is the 1-based number of the try that just failed. `jitter` is a
/// random number in 0.0..=1.0 supplied by the caller (0.5 means no change).
#[must_use]
pub fn backoff_delay(failed_attempt: u32, unit: Duration, jitter: f64) -> Duration {
    let exponent = failed_attempt.saturating_sub(1).min(16);
    let base = unit.saturating_mul(1u32 << exponent).min(MAX_BACKOFF_WAIT);
    let jitter = if jitter.is_finite() {
        jitter.clamp(0.0, 1.0)
    } else {
        0.5
    };
    base.mul_f64(0.75 + 0.5 * jitter).min(MAX_BACKOFF_WAIT)
}

/// The wait before the next try: the server's `Retry-After` (capped) when it gave one, else the
/// jittered backoff.
#[must_use]
pub fn retry_wait(
    failed_attempt: u32,
    unit: Duration,
    jitter: f64,
    retry_after: Option<Duration>,
    cap: Duration,
) -> Duration {
    match retry_after {
        Some(wait) => wait.min(cap),
        None => backoff_delay(failed_attempt, unit, jitter),
    }
}

/// Parse a `Retry-After` header: whole seconds, or an HTTP date (`Sun, 06 Nov 1994 08:49:37 GMT`)
/// measured from `now`. A date in the past means "no wait". Returns None for anything else.
/// The caller applies the cap.
#[must_use]
pub fn parse_retry_after(value: &str, now: SystemTime) -> Option<Duration> {
    let value = value.trim();
    if value.is_empty() {
        return None;
    }
    if value.bytes().all(|b| b.is_ascii_digit()) {
        return value.parse::<u64>().ok().map(Duration::from_secs);
    }
    let date = parse_http_date(value)?;
    Some(date.duration_since(now).unwrap_or(Duration::ZERO))
}

/// Parse the preferred HTTP date format (IMF-fixdate, always GMT).
#[must_use]
pub fn parse_http_date(value: &str) -> Option<SystemTime> {
    let mut parts = value.split_whitespace();
    let _weekday = parts.next()?;
    let day: u32 = parts.next()?.parse().ok()?;
    let month = match parts.next()?.to_ascii_lowercase().as_str() {
        "jan" => 1,
        "feb" => 2,
        "mar" => 3,
        "apr" => 4,
        "may" => 5,
        "jun" => 6,
        "jul" => 7,
        "aug" => 8,
        "sep" => 9,
        "oct" => 10,
        "nov" => 11,
        "dec" => 12,
        _ => return None,
    };
    let year: i64 = parts.next()?.parse().ok()?;
    let mut clock = parts.next()?.split(':');
    let hour: u64 = clock.next()?.parse().ok()?;
    let minute: u64 = clock.next()?.parse().ok()?;
    let second: u64 = clock.next()?.parse().ok()?;
    let zone = parts.next()?;
    if !(zone.eq_ignore_ascii_case("GMT") || zone.eq_ignore_ascii_case("UTC"))
        || parts.next().is_some()
        || !(1..=31).contains(&day)
        || hour > 23
        || minute > 59
        || second > 60
    {
        return None;
    }
    let days = days_from_civil(year, month, day);
    let seconds = days
        .checked_mul(86_400)?
        .checked_add(i64::try_from(hour * 3600 + minute * 60 + second).ok()?)?;
    u64::try_from(seconds)
        .ok()
        .map(|s| UNIX_EPOCH + Duration::from_secs(s))
}

/// Days since 1970-01-01 for a proleptic Gregorian date (Howard Hinnant's algorithm).
fn days_from_civil(year: i64, month: u32, day: u32) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = year.div_euclid(400);
    let year_of_era = year.rem_euclid(400);
    let month_from_march = (i64::from(month) + 9) % 12;
    let day_of_year = (153 * month_from_march + 2) / 5 + i64::from(day) - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    era * 146_097 + day_of_era - 719_468
}

/// Read the expected MD5 from a `.md5` sidecar body: the first whitespace-separated word, which
/// must be exactly 32 hex characters (anything else, such as an HTML error page, is ignored).
#[must_use]
pub fn parse_md5_sidecar(text: &str) -> Option<String> {
    let word = text.split_whitespace().next()?;
    (word.len() == 32 && word.bytes().all(|b| b.is_ascii_hexdigit()))
        .then(|| word.to_ascii_lowercase())
}

/// Exponentially weighted moving average of the receive speed.
///
/// Feed it the time since the connection started and the bytes received on that connection
/// (resumed bytes excluded). Each sample is weighted by the time it covers so that the weight of
/// older data halves every [`SPEED_HALF_LIFE_SECS`]. It reports 0.0, meaning "not known yet",
/// until [`SPEED_WARMUP_SECS`] have passed or [`SPEED_WARMUP_BYTES`] have arrived, because the
/// first few samples of a connection are bursts that would show a fantasy speed.
#[derive(Debug, Clone, Default)]
pub struct SpeedMeter {
    last_secs: f64,
    last_bytes: u64,
    average: f64,
    seeded: bool,
}

impl SpeedMeter {
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Record a sample and return the smoothed speed in bytes per second (0.0 while warming up).
    #[allow(clippy::cast_precision_loss)]
    pub fn sample(&mut self, elapsed_secs: f64, bytes_received: u64) -> f64 {
        let dt = elapsed_secs - self.last_secs;
        if dt > 0.0 {
            let instant = bytes_received.saturating_sub(self.last_bytes) as f64 / dt;
            if self.seeded {
                let alpha = 1.0 - 0.5f64.powf(dt / SPEED_HALF_LIFE_SECS);
                self.average += alpha * (instant - self.average);
            } else {
                self.average = instant;
                self.seeded = true;
            }
            self.last_secs = elapsed_secs;
            self.last_bytes = bytes_received;
        }
        if elapsed_secs >= SPEED_WARMUP_SECS || bytes_received >= SPEED_WARMUP_BYTES {
            self.average
        } else {
            0.0
        }
    }
}

/// Timing knobs for one transfer. [`TransferTuning::production`] holds the shipped values; tests
/// pass shorter ones so a retry or an idle stall takes milliseconds instead of minutes.
#[derive(Debug, Clone)]
pub struct TransferTuning {
    /// Limit for connecting and receiving the response headers (the shared client also has its
    /// own 30 s connect timeout).
    pub connect_timeout: Duration,
    /// A transfer with no bytes for this long is treated as stalled.
    pub idle_timeout: Duration,
    /// Limit for fetching the `.md5` sidecar.
    pub checksum_timeout: Duration,
    /// Backoff before the first retry (see [`backoff_delay`]).
    pub backoff_unit: Duration,
    /// Cap for a server-requested `Retry-After`.
    pub retry_after_cap: Duration,
    /// Minimum time between progress events.
    pub progress_interval: Duration,
    /// How often a waiting transfer looks at the cancel flag.
    pub cancel_poll: Duration,
    /// See [`LARGE_FILE_BYTES`].
    pub large_file_bytes: u64,
}

impl TransferTuning {
    #[must_use]
    pub const fn production() -> Self {
        Self {
            connect_timeout: Duration::from_secs(30),
            idle_timeout: Duration::from_secs(60),
            checksum_timeout: Duration::from_secs(20),
            backoff_unit: BACKOFF_UNIT,
            retry_after_cap: RETRY_AFTER_CAP,
            progress_interval: Duration::from_millis(250),
            cancel_poll: Duration::from_millis(100),
            large_file_bytes: LARGE_FILE_BYTES,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn secs(n: u64) -> Duration {
        Duration::from_secs(n)
    }

    #[test]
    fn kind_names_match_the_contract() {
        let all = [
            (TransferErrorKind::Network, "network"),
            (TransferErrorKind::Timeout, "timeout"),
            (TransferErrorKind::Server, "server"),
            (TransferErrorKind::RateLimited, "rate_limited"),
            (TransferErrorKind::NotFound, "not_found"),
            (TransferErrorKind::Refused, "refused"),
            (TransferErrorKind::DiskFull, "disk_full"),
            (TransferErrorKind::Checksum, "checksum"),
            (TransferErrorKind::SizeCeiling, "size_ceiling"),
            (TransferErrorKind::Cancelled, "cancelled"),
            (TransferErrorKind::Other, "other"),
        ];
        for (kind, name) in all {
            assert_eq!(kind.as_str(), name);
            let message = kind.plain_message();
            assert!(!message.contains("http"), "{message}");
            assert!(!message.contains("HTTP"), "{message}");
        }
    }

    #[test]
    fn status_classification_follows_the_retry_policy() {
        for code in [500, 502, 503, 504, 599] {
            let class = classify_status(code);
            assert_eq!((class.kind, class.retry), (TransferErrorKind::Server, true));
        }
        let limited = classify_status(429);
        assert_eq!(
            (limited.kind, limited.retry),
            (TransferErrorKind::RateLimited, true)
        );
        for code in [404, 410] {
            let class = classify_status(code);
            assert_eq!(
                (class.kind, class.retry),
                (TransferErrorKind::NotFound, false)
            );
        }
        for code in [401, 403] {
            let class = classify_status(code);
            assert_eq!(
                (class.kind, class.retry),
                (TransferErrorKind::Refused, false)
            );
        }
        let other = classify_status(400);
        assert_eq!((other.kind, other.retry), (TransferErrorKind::Other, false));
        assert!(honors_retry_after(429) && honors_retry_after(503));
        assert!(!honors_retry_after(500) && !honors_retry_after(404));
    }

    #[test]
    fn only_network_class_kinds_are_transient() {
        assert!(TransferErrorKind::Network.is_transient());
        assert!(TransferErrorKind::Timeout.is_transient());
        assert!(TransferErrorKind::Server.is_transient());
        assert!(TransferErrorKind::RateLimited.is_transient());
        for kind in [
            TransferErrorKind::NotFound,
            TransferErrorKind::Refused,
            TransferErrorKind::DiskFull,
            TransferErrorKind::Checksum,
            TransferErrorKind::SizeCeiling,
            TransferErrorKind::Cancelled,
            TransferErrorKind::Other,
        ] {
            assert!(!kind.is_transient(), "{kind:?}");
        }
    }

    #[cfg(unix)]
    #[test]
    fn unix_enospc_is_disk_full() {
        assert!(is_disk_full(&io::Error::from_raw_os_error(28)));
        assert!(!is_disk_full(&io::Error::from_raw_os_error(13)));
        assert!(!is_disk_full(&io::Error::from_raw_os_error(2)));
    }

    #[cfg(windows)]
    #[test]
    fn windows_disk_full_codes_are_disk_full() {
        assert!(is_disk_full(&io::Error::from_raw_os_error(112)));
        assert!(is_disk_full(&io::Error::from_raw_os_error(39)));
        assert!(!is_disk_full(&io::Error::from_raw_os_error(5)));
        assert!(!is_disk_full(&io::Error::from_raw_os_error(2)));
    }

    #[test]
    fn portable_storage_full_kinds_are_disk_full() {
        assert!(is_disk_full(&io::Error::from(io::ErrorKind::StorageFull)));
        assert!(is_disk_full(&io::Error::from(io::ErrorKind::QuotaExceeded)));
        assert!(!is_disk_full(&io::Error::from(
            io::ErrorKind::PermissionDenied
        )));
        assert!(!is_disk_full(&io::Error::other("boom")));
    }

    #[cfg(windows)]
    #[test]
    fn windows_volume_label_names_the_drive() {
        let label = volume_label(Path::new(r"d:\Genomics\data\file.bin"));
        assert_eq!(label, "drive D:");
        let message = disk_full_message(Path::new(r"C:\Users\me\file.bin"));
        assert!(message.contains("drive C:"), "{message}");
    }

    #[cfg(unix)]
    #[test]
    fn unix_volume_label_names_the_folder() {
        let label = volume_label(Path::new("/data/genomics/file.bin"));
        assert_eq!(label, "the disk that holds /data/genomics");
        let message = disk_full_message(Path::new("/data/genomics/file.bin"));
        assert!(message.starts_with("Your disk is full."), "{message}");
        assert!(message.contains("/data/genomics"), "{message}");
        assert!(!message.contains("os error"), "{message}");
    }

    #[test]
    fn backoff_doubles_and_stays_inside_the_jitter_band() {
        let expected = [2u64, 4, 8, 16, 32];
        for (index, base) in expected.iter().enumerate() {
            let attempt = u32::try_from(index).unwrap() + 1;
            let middle = backoff_delay(attempt, BACKOFF_UNIT, 0.5);
            assert_eq!(middle, secs(*base), "attempt {attempt}");
            let low = backoff_delay(attempt, BACKOFF_UNIT, 0.0);
            let high = backoff_delay(attempt, BACKOFF_UNIT, 1.0);
            let seconds = f64::from(u32::try_from(*base).unwrap());
            assert_eq!(low, Duration::from_secs_f64(seconds * 0.75));
            assert_eq!(high, Duration::from_secs_f64(seconds * 1.25));
        }
    }

    #[test]
    fn backoff_is_capped_and_survives_extreme_input() {
        assert_eq!(backoff_delay(40, BACKOFF_UNIT, 1.0), MAX_BACKOFF_WAIT);
        assert_eq!(backoff_delay(0, BACKOFF_UNIT, 0.5), secs(2));
        assert_eq!(backoff_delay(1, BACKOFF_UNIT, f64::NAN), secs(2));
        assert_eq!(
            backoff_delay(1, BACKOFF_UNIT, -5.0),
            backoff_delay(1, BACKOFF_UNIT, 0.0)
        );
        assert_eq!(
            backoff_delay(1, BACKOFF_UNIT, 99.0),
            backoff_delay(1, BACKOFF_UNIT, 1.0)
        );
    }

    #[test]
    fn retry_after_overrides_backoff_and_is_capped() {
        assert_eq!(
            retry_wait(1, BACKOFF_UNIT, 0.5, Some(secs(7)), RETRY_AFTER_CAP),
            secs(7)
        );
        assert_eq!(
            retry_wait(1, BACKOFF_UNIT, 0.5, Some(secs(9_999)), RETRY_AFTER_CAP),
            secs(300)
        );
        assert_eq!(
            retry_wait(2, BACKOFF_UNIT, 0.5, None, RETRY_AFTER_CAP),
            secs(4)
        );
    }

    #[test]
    fn retry_after_seconds_parse() {
        let now = SystemTime::now();
        assert_eq!(parse_retry_after("5", now), Some(secs(5)));
        assert_eq!(parse_retry_after("  120 ", now), Some(secs(120)));
        assert_eq!(parse_retry_after("0", now), Some(Duration::ZERO));
        assert_eq!(parse_retry_after("", now), None);
        assert_eq!(parse_retry_after("-3", now), None);
        assert_eq!(parse_retry_after("soon", now), None);
    }

    #[test]
    fn retry_after_http_date_parses_relative_to_now() {
        let date = "Sun, 06 Nov 1994 08:49:37 GMT";
        let parsed = parse_http_date(date).expect("date parses");
        assert_eq!(parsed, UNIX_EPOCH + secs(784_111_777));
        let now = UNIX_EPOCH + secs(784_111_777 - 30);
        assert_eq!(parse_retry_after(date, now), Some(secs(30)));
        let later = UNIX_EPOCH + secs(784_111_777 + 30);
        assert_eq!(parse_retry_after(date, later), Some(Duration::ZERO));
    }

    #[test]
    fn http_date_rejects_garbage_and_handles_leap_days() {
        assert!(parse_http_date("Sun, 06 Nov 1994 08:49:37 PST").is_none());
        assert!(parse_http_date("Sun, 32 Nov 1994 08:49:37 GMT").is_none());
        assert!(parse_http_date("Sun, 06 Xyz 1994 08:49:37 GMT").is_none());
        assert!(parse_http_date("Sun, 06 Nov 1994 25:49:37 GMT").is_none());
        assert!(parse_http_date("not a date").is_none());
        // 2024-02-29T00:00:00Z
        assert_eq!(
            parse_http_date("Thu, 29 Feb 2024 00:00:00 GMT"),
            Some(UNIX_EPOCH + secs(1_709_164_800))
        );
        assert_eq!(
            parse_http_date("Thu, 01 Jan 1970 00:00:00 GMT"),
            Some(UNIX_EPOCH)
        );
    }

    #[test]
    fn md5_sidecar_needs_exactly_32_hex_characters() {
        let good = "D41D8CD98F00B204E9800998ECF8427E  file.bin\n";
        assert_eq!(
            parse_md5_sidecar(good).as_deref(),
            Some("d41d8cd98f00b204e9800998ecf8427e")
        );
        assert!(parse_md5_sidecar("d41d8cd98f00b204e9800998ecf8427").is_none());
        assert!(parse_md5_sidecar("d41d8cd98f00b204e9800998ecf8427e0").is_none());
        assert!(parse_md5_sidecar("g41d8cd98f00b204e9800998ecf8427e").is_none());
        assert!(parse_md5_sidecar("<html>not found</html>").is_none());
        assert!(parse_md5_sidecar("   \n").is_none());
    }

    #[test]
    fn speed_is_zero_until_warm_then_tracks_the_rate() {
        let mut meter = SpeedMeter::new();
        // 100 KB/s for 2 s: under 3 s and under 1 MiB, so still "not known".
        assert!(meter.sample(1.0, 100_000).abs() < f64::EPSILON);
        assert!(meter.sample(2.0, 200_000).abs() < f64::EPSILON);
        // Past 3 s the steady rate shows.
        let speed = meter.sample(3.0, 300_000);
        assert!((speed - 100_000.0).abs() < 1.0, "{speed}");
    }

    #[test]
    fn speed_also_warms_up_after_one_mebibyte() {
        let mut meter = SpeedMeter::new();
        let speed = meter.sample(0.5, SPEED_WARMUP_BYTES);
        assert!(speed > 0.0, "{speed}");
    }

    #[test]
    fn speed_halves_the_weight_of_old_data_every_eight_seconds() {
        let mut meter = SpeedMeter::new();
        meter.sample(1.0, 1_000_000); // 1 MB/s seed
        // One sample covering exactly one half-life at 0 B/s: average halves.
        let speed = meter.sample(1.0 + SPEED_HALF_LIFE_SECS, 1_000_000);
        assert!((speed - 500_000.0).abs() < 1.0, "{speed}");
    }

    #[test]
    fn speed_ignores_a_sample_with_no_elapsed_time() {
        let mut meter = SpeedMeter::new();
        meter.sample(4.0, 400_000);
        let again = meter.sample(4.0, 900_000);
        assert!((again - 100_000.0).abs() < 1.0, "{again}");
    }

    #[test]
    fn tuning_defaults_match_the_policy() {
        let tuning = TransferTuning::production();
        assert_eq!(tuning.connect_timeout, secs(30));
        assert_eq!(tuning.idle_timeout, secs(60));
        assert_eq!(tuning.checksum_timeout, secs(20));
        assert_eq!(tuning.progress_interval, Duration::from_millis(250));
        assert_eq!(DEFAULT_MAX_ATTEMPTS, 8);
    }

    #[test]
    fn default_retries_are_spread_over_a_few_minutes() {
        let total: Duration = (1..DEFAULT_MAX_ATTEMPTS)
            .map(|failed| backoff_delay(failed, BACKOFF_UNIT, 0.5))
            .sum();
        assert_eq!(total, secs(182));
    }

    #[test]
    fn from_kind_marks_transient_errors_retryable() {
        let error = TransferError::from_kind(TransferErrorKind::Timeout);
        assert!(error.retryable);
        assert_eq!(error.message, TransferErrorKind::Timeout.plain_message());
        assert!(!TransferError::from_kind(TransferErrorKind::NotFound).retryable);
    }
}
