// ./src-tauri/src/offline/download.rs
//! HTTP download helpers — streaming to disk with progress events and atomic completion.

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Default)]
pub struct RemoteHead {
    pub content_length: Option<u64>,
    pub etag: Option<String>,
    pub last_modified: Option<String>,
    /// Filename from Content-Disposition when the server provides one
    /// (e.g. ClinGen `Clingen-Gene-Disease-Summary-2026-07-11.csv`).
    pub content_filename: Option<String>,
}

/// Parse `attachment; filename=…` / `filename*=UTF-8''…` into a bare filename.
pub fn content_filename_from_headers(headers: &reqwest::header::HeaderMap) -> Option<String> {
    let raw = headers
        .get(reqwest::header::CONTENT_DISPOSITION)?
        .to_str()
        .ok()?;
    parse_content_disposition_filename(raw)
}

fn parse_content_disposition_filename(raw: &str) -> Option<String> {
    // Prefer RFC 5987 filename*=charset''value
    for part in raw.split(';') {
        let part = part.trim();
        if !part.to_ascii_lowercase().starts_with("filename*=") {
            continue;
        }
        let value = part.split_once('=')?.1.trim().trim_matches('"');
        let decoded = value
            .split_once("''")
            .map(|(_, rest)| percent_decode_simple(rest))
            .unwrap_or_else(|| value.to_string());
        if !decoded.is_empty() {
            return Some(decoded);
        }
    }
    for part in raw.split(';') {
        let part = part.trim();
        if !part.to_ascii_lowercase().starts_with("filename=")
            || part.to_ascii_lowercase().starts_with("filename*=")
        {
            continue;
        }
        let value = part.split_once('=')?.1.trim().trim_matches('"').trim();
        if !value.is_empty() {
            return Some(value.to_string());
        }
    }
    None
}

fn percent_decode_simple(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(h), Some(l)) = (
                (bytes[i + 1] as char).to_digit(16),
                (bytes[i + 2] as char).to_digit(16),
            ) {
                out.push(((h << 4) | l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn remote_head_from_headers(
    headers: &reqwest::header::HeaderMap,
    content_length: Option<u64>,
) -> RemoteHead {
    RemoteHead {
        content_length,
        etag: headers
            .get(reqwest::header::ETAG)
            .and_then(|v| v.to_str().ok())
            .map(String::from),
        last_modified: headers
            .get(reqwest::header::LAST_MODIFIED)
            .and_then(|v| v.to_str().ok())
            .map(String::from),
        content_filename: content_filename_from_headers(headers),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum RemoteProbeMethod {
    Head,
    RangeGetFallback,
}

#[derive(Debug, Clone)]
pub(crate) struct RemoteProbeResult {
    pub head: RemoteHead,
    pub method: RemoteProbeMethod,
}

/// Honest client name for every status probe (publishers can see who is asking).
const PROBE_USER_AGENT: &str = concat!("GenomicsCaddy/", env!("CARGO_PKG_VERSION"));
/// TCP + TLS connect limit. Per-request limits are set on each request.
const PROBE_CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
/// Whole-request limit for a HEAD (includes connect). Slow sources only delay themselves;
/// the caller's whole-check deadline still bounds the run.
const PROBE_HEAD_TIMEOUT: Duration = Duration::from_secs(40);
/// Whole-request limit for the rare one-byte ranged GET.
const PROBE_RANGE_TIMEOUT: Duration = Duration::from_secs(20);

/// One pooled client for all probes, so repeated checks reuse connections and TLS sessions
/// instead of building a client per URL.
static PROBE_CLIENT: std::sync::LazyLock<Result<reqwest::Client, String>> =
    std::sync::LazyLock::new(|| {
        reqwest::Client::builder()
            .user_agent(PROBE_USER_AGENT)
            .connect_timeout(PROBE_CONNECT_TIMEOUT)
            .pool_idle_timeout(Duration::from_secs(90))
            .pool_max_idle_per_host(2)
            .redirect(reqwest::redirect::Policy::limited(10))
            .build()
            .map_err(|e| e.to_string())
    });

fn remote_probe_client() -> Result<reqwest::Client, String> {
    // `reqwest::Client` is a cheap reference-counted handle.
    PROBE_CLIENT.clone()
}

fn content_range_total(headers: &reqwest::header::HeaderMap) -> Option<u64> {
    let raw = headers
        .get(reqwest::header::CONTENT_RANGE)
        .and_then(|value| value.to_str().ok())?;
    let total = raw.split_once('/')?.1.trim();
    if total == "*" {
        None
    } else {
        total.parse::<u64>().ok()
    }
}

async fn range_metadata_probe(client: &reqwest::Client, url: &str) -> Result<RemoteHead, String> {
    let response = client
        .get(url)
        .header(reqwest::header::RANGE, "bytes=0-0")
        .timeout(PROBE_RANGE_TIMEOUT)
        .send()
        .await
        .map_err(|e| format!("Range metadata probe failed for {url}: {e}"))?;
    let status = response.status();
    if status != reqwest::StatusCode::PARTIAL_CONTENT {
        return Err(format!(
            "Range metadata probe for {url} returned HTTP {status} instead of 206 Partial Content"
        ));
    }
    // Do not accept a server that ignores Range and sends an unbounded partial
    // response. The body is intentionally not read: dropping the response
    // cancels the probe without downloading the resource.
    if response.content_length().is_some_and(|length| length > 1) {
        return Err(format!(
            "Range metadata probe for {url} returned more than one byte"
        ));
    }
    Ok(remote_head_from_headers(
        response.headers(),
        content_range_total(response.headers()),
    ))
}

fn merge_missing_remote_metadata(head: &mut RemoteHead, supplement: RemoteHead) {
    if head.content_length.is_none_or(|length| length == 0) {
        head.content_length = supplement.content_length;
    }
    if head.content_filename.is_none() {
        head.content_filename = supplement.content_filename;
    }
    if head.etag.is_none() {
        head.etag = supplement.etag;
    }
    if head.last_modified.is_none() {
        head.last_modified = supplement.last_modified;
    }
}

/// Pure decision: does this HEAD answer need a ranged GET to be useful?
///
/// A HEAD is enough when it carries an identity (ETag or Last-Modified) and a usable size. A
/// missing Content-Disposition is normal (only ClinGen and ClinPGx send one) and the ranged GET
/// never supplies it for the other sources.
fn needs_supplement(head: &RemoteHead) -> bool {
    let has_length = head.content_length.is_some_and(|length| length > 0);
    let has_identity = head.etag.as_deref().is_some_and(|v| !v.trim().is_empty())
        || head
            .last_modified
            .as_deref()
            .is_some_and(|v| !v.trim().is_empty());
    !has_length || !has_identity
}

fn head_content_length(response: &reqwest::Response) -> Option<u64> {
    response
        .headers()
        .get(reqwest::header::CONTENT_LENGTH)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.trim().parse::<u64>().ok())
        .or_else(|| response.content_length())
}

/// Waits before the second, third and fourth HEAD. Some publishers refuse a share of connections
/// and accept the next one, so one refusal must not fail the check.
const PROBE_RETRY_WAITS: [Duration; 3] = [
    Duration::from_millis(250),
    Duration::from_millis(750),
    Duration::from_millis(1500),
];

/// HEAD, repeated after a failed connection or a 5xx answer. A timeout is not repeated: the try
/// already used its whole time, and the caller has its own deadline.
async fn head_with_retry(
    client: &reqwest::Client,
    url: &str,
) -> Result<reqwest::Response, reqwest::Error> {
    let mut waits = PROBE_RETRY_WAITS.iter();
    loop {
        let result = client.head(url).timeout(PROBE_HEAD_TIMEOUT).send().await;
        let worth_another = match &result {
            Ok(response) => {
                response.status().is_server_error()
                    && response.status() != reqwest::StatusCode::NOT_IMPLEMENTED
            }
            Err(error) => !error.is_timeout() && !error.is_redirect() && !error.is_builder(),
        };
        match waits.next() {
            Some(wait) if worth_another => tokio::time::sleep(*wait).await,
            _ => return result,
        }
    }
}

/// Update-check probe: one HEAD, plus a one-byte ranged GET only when HEAD carried no
/// ETag/Last-Modified or no usable size (see [`needs_supplement`]).
pub(crate) async fn probe_remote(url: &str) -> Result<RemoteProbeResult, String> {
    let client = remote_probe_client()?;
    let response = head_with_retry(&client, url)
        .await
        .map_err(|e| format!("HEAD failed for {url}: {e}"))?;
    let status = response.status();

    if status == reqwest::StatusCode::METHOD_NOT_ALLOWED
        || status == reqwest::StatusCode::NOT_IMPLEMENTED
    {
        let head = range_metadata_probe(&client, url).await?;
        return Ok(RemoteProbeResult {
            head,
            method: RemoteProbeMethod::RangeGetFallback,
        });
    }
    if !status.is_success() {
        return Err(format!("HEAD {url} returned HTTP {status}"));
    }

    let mut head = remote_head_from_headers(response.headers(), head_content_length(&response));
    // Some CDNs omit Content-Length or identity headers on HEAD. A bounded ranged GET can
    // supplement those fields, but it is never used when the server ignores Range or
    // returns a full response, and never when HEAD already answered what we compare.
    if needs_supplement(&head)
        && let Ok(supplement) = range_metadata_probe(&client, url).await
    {
        merge_missing_remote_metadata(&mut head, supplement);
    }
    Ok(RemoteProbeResult {
        head,
        method: RemoteProbeMethod::Head,
    })
}

#[cfg(test)]
mod probe_policy_tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Arc, Mutex};
    use std::thread;

    fn head(
        length: Option<u64>,
        etag: Option<&str>,
        last_modified: Option<&str>,
        filename: Option<&str>,
    ) -> RemoteHead {
        RemoteHead {
            content_length: length,
            etag: etag.map(str::to_string),
            last_modified: last_modified.map(str::to_string),
            content_filename: filename.map(str::to_string),
        }
    }

    #[test]
    fn head_with_identity_and_size_needs_no_ranged_get() {
        // NCBI hosts: Last-Modified and Content-Length only.
        assert!(!needs_supplement(&head(
            Some(10),
            None,
            Some("Sat, 11 Jul 2026 00:00:00 GMT"),
            None
        )));
        // EBI/UCSC: ETag and size, no Content-Disposition.
        assert!(!needs_supplement(&head(
            Some(10),
            Some("\"a\""),
            None,
            None
        )));
        // ClinPGx: everything.
        assert!(!needs_supplement(&head(
            Some(10),
            Some("\"a\""),
            Some("Sat, 11 Jul 2026 00:00:00 GMT"),
            Some("a.zip")
        )));
        // ClinGen: Content-Disposition and Last-Modified.
        assert!(!needs_supplement(&head(
            Some(10),
            None,
            Some("Sat, 11 Jul 2026 00:00:00 GMT"),
            Some("a.csv")
        )));
    }

    #[test]
    fn head_without_identity_or_size_asks_for_a_ranged_get() {
        assert!(needs_supplement(&head(Some(10), None, None, Some("a.csv"))));
        assert!(needs_supplement(&head(Some(10), Some("  "), Some(""), None)));
        assert!(needs_supplement(&head(None, Some("\"a\""), None, None)));
        assert!(needs_supplement(&head(Some(0), Some("\"a\""), None, None)));
    }

    /// Loopback server that answers every request and records `METHOD path [range]`.
    struct Fixture {
        address: std::net::SocketAddr,
        requests: Arc<Mutex<Vec<String>>>,
        stop: Arc<AtomicBool>,
        worker: Option<thread::JoinHandle<()>>,
    }

    impl Fixture {
        fn start(head_headers: &'static str) -> Self {
            let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind probe fixture");
            let address = listener.local_addr().expect("probe fixture address");
            listener
                .set_nonblocking(true)
                .expect("set probe fixture nonblocking");
            let requests = Arc::new(Mutex::new(Vec::new()));
            let stop = Arc::new(AtomicBool::new(false));
            let (log, flag) = (Arc::clone(&requests), Arc::clone(&stop));
            let worker = thread::spawn(move || {
                while !flag.load(Ordering::SeqCst) {
                    let (mut stream, _) = match listener.accept() {
                        Ok(connection) => connection,
                        Err(_) => {
                            thread::sleep(Duration::from_millis(5));
                            continue;
                        }
                    };
                    // Windows may hand back a nonblocking accepted socket.
                    stream.set_nonblocking(false).expect("blocking stream");
                    stream
                        .set_read_timeout(Some(Duration::from_secs(2)))
                        .expect("read timeout");
                    let mut buffer = Vec::new();
                    let mut chunk = [0u8; 512];
                    while !buffer.windows(4).any(|window| window == b"\r\n\r\n") {
                        match stream.read(&mut chunk) {
                            Ok(0) | Err(_) => break,
                            Ok(n) => buffer.extend_from_slice(&chunk[..n]),
                        }
                    }
                    let text = String::from_utf8_lossy(&buffer).to_string();
                    let method = text.split_whitespace().next().unwrap_or_default().to_string();
                    let ranged = text.to_ascii_lowercase().contains("\r\nrange:");
                    let agent = text
                        .lines()
                        .find(|line| line.to_ascii_lowercase().starts_with("user-agent:"))
                        .unwrap_or_default()
                        .to_string();
                    log.lock()
                        .expect("record request")
                        .push(format!("{method} ranged={ranged} {agent}"));
                    let response = if method == "HEAD" {
                        format!("HTTP/1.1 200 OK\r\n{head_headers}Connection: close\r\n\r\n")
                    } else if ranged {
                        "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes 0-0/10\r\nContent-Length: 1\r\nETag: \"ranged\"\r\nConnection: close\r\n\r\nh".to_string()
                    } else {
                        "HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".to_string()
                    };
                    let _ = stream.write_all(response.as_bytes());
                }
            });
            Self {
                address,
                requests,
                stop,
                worker: Some(worker),
            }
        }

        fn url(&self) -> String {
            format!("http://{}/catalog.bin", self.address)
        }

        fn finish(mut self) -> Vec<String> {
            self.stop.store(true, Ordering::SeqCst);
            if let Some(worker) = self.worker.take() {
                worker.join().expect("join probe fixture");
            }
            self.requests.lock().expect("read requests").clone()
        }
    }

    #[tokio::test(flavor = "current_thread")]
    async fn probe_sends_one_head_when_the_answer_is_enough() {
        // Same header set NCBI sends: Last-Modified and Content-Length, nothing else.
        let fixture = Fixture::start("Content-Length: 10\r\nLast-Modified: Sat, 11 Jul 2026 00:00:00 GMT\r\n");
        let result = probe_remote(&fixture.url()).await.expect("probe");
        assert_eq!(result.method, RemoteProbeMethod::Head);
        assert_eq!(result.head.content_length, Some(10));
        assert!(result.head.last_modified.is_some());
        let requests = fixture.finish();
        assert_eq!(requests.len(), 1, "requests: {requests:?}");
        assert!(requests[0].starts_with("HEAD ranged=false"));
        assert!(
            requests[0].contains(concat!("GenomicsCaddy/", env!("CARGO_PKG_VERSION"))),
            "honest user agent: {requests:?}"
        );
    }

    #[tokio::test(flavor = "current_thread")]
    async fn probe_adds_a_ranged_get_only_when_head_has_no_identity() {
        let fixture = Fixture::start("Content-Length: 10\r\n");
        let result = probe_remote(&fixture.url()).await.expect("probe");
        assert_eq!(result.head.etag.as_deref(), Some("\"ranged\""));
        let requests = fixture.finish();
        assert_eq!(requests.len(), 2, "requests: {requests:?}");
        assert!(requests[0].starts_with("HEAD"));
        assert!(requests[1].starts_with("GET ranged=true"));
    }
}

pub fn sha256_file(path: &Path) -> Result<String, String> {
    use std::io::Read;
    let mut file = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = file.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}

/// If a sibling `.md5` or `.sha256` file exists next to `path`, verify the payload matches.
/// Missing sidecars are OK (many NCBI/EBI mirrors omit them); a present mismatch fails hard.
pub fn verify_local_hash_sidecar(path: &Path) -> Result<(), String> {
    use std::io::Read;
    use std::path::PathBuf;

    let sha_sidecar: PathBuf = PathBuf::from(format!("{}.sha256", path.display()));
    let md5_sidecar: PathBuf = PathBuf::from(format!("{}.md5", path.display()));

    if sha_sidecar.is_file() {
        let text = std::fs::read_to_string(&sha_sidecar).map_err(|e| e.to_string())?;
        let expected = text
            .split_whitespace()
            .next()
            .unwrap_or("")
            .trim()
            .to_lowercase();
        if expected.len() == 64 {
            let actual = sha256_file(path)?;
            if actual != expected {
                return Err(format!(
                    "SHA-256 mismatch for {}: local {actual} != expected {expected}",
                    path.display()
                ));
            }
        }
        return Ok(());
    }

    if md5_sidecar.is_file() {
        let text = std::fs::read_to_string(&md5_sidecar).map_err(|e| e.to_string())?;
        let expected = text
            .split_whitespace()
            .next()
            .unwrap_or("")
            .trim()
            .to_lowercase();
        if expected.len() == 32 {
            let mut file = std::fs::File::open(path).map_err(|e| e.to_string())?;
            let mut context = md5::Context::new();
            let mut buf = [0u8; 65536];
            loop {
                let n = file.read(&mut buf).map_err(|e| e.to_string())?;
                if n == 0 {
                    break;
                }
                context.consume(&buf[..n]);
            }
            let local_hash = format!("{:x}", context.finalize());
            if local_hash != expected {
                return Err(format!(
                    "MD5 mismatch for {}: local {local_hash} != expected {expected}",
                    path.display()
                ));
            }
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------------------------
// Single-file transfer engine.
//
// Rules (see `transfer.rs` for the pure parts):
// - No HEAD pre-flight. One GET carries everything: when a `.part` and `.part.meta` exist it adds
//   `Range` and `If-Range`; size, ETag, Last-Modified and Content-Disposition come from the GET
//   response headers.
// - Connect limit 30 s, idle limit 60 s (no bytes for that long is a stall), no total limit.
// - Up to `max_attempts` tries with backoff and `Retry-After`; the `.part` is kept between tries.
// - The cancel flag is checked at every chunk and every wait, so a stop takes effect within
//   about a second even on a stalled connection.
// ---------------------------------------------------------------------------------------------

#[allow(unused_imports)]
pub use super::transfer::{
    DEFAULT_MAX_ATTEMPTS, TransferError, TransferErrorKind, TransferEvent,
};
use super::transfer::{
    SpeedMeter, TransferTuning, classify_status, disk_full_message, honors_retry_after,
    is_disk_full, parse_md5_sidecar, parse_retry_after, retry_wait,
};
use std::sync::LazyLock;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::SystemTime;

/// Settings for one file. `max_bytes` is an absolute size ceiling (0 turns it off).
/// `max_attempts` counts the first try too (default [`DEFAULT_MAX_ATTEMPTS`], 0 is treated as 1).
#[derive(Debug, Clone)]
pub struct DownloadOptions {
    pub max_bytes: u64,
    pub max_attempts: u32,
}

impl Default for DownloadOptions {
    fn default() -> Self {
        Self {
            max_bytes: 0,
            max_attempts: DEFAULT_MAX_ATTEMPTS,
        }
    }
}

/// The one process-wide cancel flag. The scheduler clears it when a run starts.
static DOWNLOAD_CANCEL: AtomicBool = AtomicBool::new(false);
/// How many times a stop was asked for. A run that was still waiting its turn compares this, so
/// clearing the flag for the next run cannot lose the stop.
static DOWNLOAD_STOPS: AtomicU64 = AtomicU64::new(0);

/// Ask the active transfer to stop. It returns `Cancelled` within about a second and keeps the
/// `.part` and `.part.meta` files so a later run can resume.
pub fn request_download_cancel() {
    count_download_stop();
    DOWNLOAD_CANCEL.store(true, Ordering::SeqCst);
}

/// Record a stop request without raising the flag (part of [`request_download_cancel`]).
pub(super) fn count_download_stop() {
    DOWNLOAD_STOPS.fetch_add(1, Ordering::SeqCst);
}

pub(super) fn download_stop_count() -> u64 {
    DOWNLOAD_STOPS.load(Ordering::SeqCst)
}

/// Clear the cancel flag (called at the start of a run).
pub fn reset_download_cancel() {
    DOWNLOAD_CANCEL.store(false, Ordering::SeqCst);
}

pub fn download_cancelled() -> bool {
    DOWNLOAD_CANCEL.load(Ordering::SeqCst)
}

/// One shared client for every download: pooled connections, an honest User-Agent, a 30 s connect
/// limit, a 60 s idle (read) limit and no total limit. Redirects follow up to 10 hops but never
/// step down from https to http.
static TRANSFER_CLIENT: LazyLock<Result<reqwest::Client, String>> = LazyLock::new(|| {
    reqwest::Client::builder()
        .user_agent(format!("GenomicsCaddy/{}", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(30))
        .read_timeout(Duration::from_secs(60))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 10 {
                attempt.error("too many redirects")
            } else if attempt.url().scheme() != "https"
                && attempt.previous().iter().any(|url| url.scheme() == "https")
            {
                attempt.error("refusing to follow a redirect from https to http")
            } else {
                attempt.follow()
            }
        }))
        .build()
        .map_err(|e| e.to_string())
});

/// Where the partial file and its resume metadata live for `dest`.
fn part_paths(dest: &Path) -> (PathBuf, PathBuf) {
    let mut part = dest.to_path_buf();
    let ext = part
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| format!("{e}.part"))
        .unwrap_or_else(|| "part".into());
    part.set_extension(ext);
    let meta = PathBuf::from(format!("{}.meta", part.display()));
    (part, meta)
}

/// A failed try: the error for the caller, the technical detail for the log, and the server's
/// `Retry-After` when it sent one.
struct Fail {
    error: TransferError,
    detail: String,
    retry_after: Option<Duration>,
}

fn fail(kind: TransferErrorKind, detail: impl Into<String>) -> Fail {
    Fail {
        error: TransferError::from_kind(kind),
        detail: detail.into(),
        retry_after: None,
    }
}

fn io_fail(error: &std::io::Error, path: &Path, what: &str) -> Fail {
    if is_disk_full(error) {
        return Fail {
            error: TransferError::new(TransferErrorKind::DiskFull, disk_full_message(path), false),
            detail: format!("{what} {}: {error}", path.display()),
            retry_after: None,
        };
    }
    Fail {
        error: TransferError::new(
            TransferErrorKind::Other,
            "The app could not save the download file. Check that the folder can be written to.",
            false,
        ),
        detail: format!("{what} {}: {error}", path.display()),
        retry_after: None,
    }
}

fn reqwest_fail(error: &reqwest::Error) -> Fail {
    let kind = if error.is_timeout() {
        TransferErrorKind::Timeout
    } else if error.is_redirect() || error.is_builder() {
        TransferErrorKind::Other
    } else {
        // Connect errors, resets, and every body or stream error: the link, not the request.
        TransferErrorKind::Network
    };
    let mut failure = fail(kind, error.to_string());
    if error.is_connect() {
        failure.error.message = "Could not connect to the download server.".to_string();
    }
    failure
}

fn status_fail(response: &reqwest::Response) -> Fail {
    let code = response.status().as_u16();
    let class = classify_status(code);
    let mut failure = fail(class.kind, format!("HTTP {code}"));
    failure.error.retryable = class.retry;
    if honors_retry_after(code) {
        failure.retry_after = response
            .headers()
            .get(reqwest::header::RETRY_AFTER)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| parse_retry_after(value, SystemTime::now()));
    }
    failure
}

enum Interrupt {
    Cancelled,
    TimedOut,
}

fn interrupt_fail(interrupt: Interrupt, waiting_for: &str) -> Fail {
    match interrupt {
        Interrupt::Cancelled => fail(TransferErrorKind::Cancelled, "cancel requested"),
        Interrupt::TimedOut => fail(
            TransferErrorKind::Timeout,
            format!("no data for the idle limit while {waiting_for}"),
        ),
    }
}

/// Await `future`, but give up after `limit` and look at the cancel flag every `poll`.
async fn guarded<T>(
    future: impl Future<Output = T>,
    limit: Duration,
    poll: Duration,
    cancel: &AtomicBool,
) -> Result<T, Interrupt> {
    tokio::pin!(future);
    let started = Instant::now();
    loop {
        if cancel.load(Ordering::Relaxed) {
            return Err(Interrupt::Cancelled);
        }
        let remaining = limit.saturating_sub(started.elapsed());
        if remaining.is_zero() {
            return Err(Interrupt::TimedOut);
        }
        if let Ok(value) = tokio::time::timeout(remaining.min(poll), &mut future).await {
            return Ok(value);
        }
    }
}

/// Sleep for `total`, waking within one `poll` when the cancel flag is set.
/// Returns false when the sleep was cut short by a cancel.
async fn sleep_unless_cancelled(total: Duration, cancel: &AtomicBool, poll: Duration) -> bool {
    let deadline = Instant::now() + total;
    loop {
        if cancel.load(Ordering::Relaxed) {
            return false;
        }
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return true;
        }
        tokio::time::sleep(left.min(poll)).await;
    }
}

/// Aborts the wrapped task when dropped, so an early return never leaves a request running.
struct AbortOnDrop<T>(tokio::task::JoinHandle<T>);

impl<T> Drop for AbortOnDrop<T> {
    fn drop(&mut self) {
        self.0.abort();
    }
}

fn random_unit() -> f64 {
    getrandom::u32().map_or(0.5, |value| f64::from(value) / f64::from(u32::MAX))
}

/// A partial file that can be continued: its length, the saved identity, and the `If-Range` value.
struct Resume {
    bytes: u64,
    metadata: PartMetadata,
    validator: String,
}

/// The value for `If-Range`: a strong ETag, else Last-Modified.
fn if_range_validator(etag: Option<&str>, last_modified: Option<&str>) -> Option<String> {
    etag.map(str::trim)
        .filter(|etag| !etag.is_empty() && !etag.starts_with("W/"))
        .or(last_modified.map(str::trim).filter(|lm| !lm.is_empty()))
        .map(String::from)
}

fn load_resume(part: &Path, meta: &Path) -> Option<Resume> {
    if !(part.is_file() && meta.is_file()) {
        return None;
    }
    let mut bytes = std::fs::metadata(part).map(|m| m.len()).unwrap_or(0);
    let metadata = std::fs::read(meta)
        .ok()
        .and_then(|raw| serde_json::from_slice::<PartMetadata>(&raw).ok())?;
    let validator = if_range_validator(metadata.etag.as_deref(), metadata.last_modified.as_deref())?;
    // Every byte arrived but the app closed before the file was checked and renamed. Give up the
    // last byte so the normal validated resume asks for it: that proves the object is still the
    // same one, and the size and checksum checks then run over the whole file.
    if bytes > 1 && bytes == metadata.total_bytes {
        std::fs::OpenOptions::new()
            .write(true)
            .open(part)
            .and_then(|file| file.set_len(bytes - 1))
            .ok()?;
        bytes -= 1;
    }
    // A part longer than the file is not resumable; start clean.
    (bytes > 0 && (metadata.total_bytes == 0 || metadata.total_bytes > bytes)).then_some(Resume {
        bytes,
        metadata,
        validator,
    })
}

fn remove_part_files(part: &Path, meta: &Path) {
    let _ = std::fs::remove_file(part);
    let _ = std::fs::remove_file(meta);
}

/// True when a 206 answer really continues `resume`: right range, same total, same identity.
fn resume_response_is_valid(response: &reqwest::Response, resume: &Resume) -> bool {
    let headers = response.headers();
    let head = remote_head_from_headers(headers, response.content_length());
    let validator_matches = match (resume.metadata.etag.as_deref(), head.etag.as_deref()) {
        (Some(expected), Some(actual)) if !expected.trim_start().starts_with("W/") => {
            expected == actual
        }
        _ => resume
            .metadata
            .last_modified
            .as_deref()
            .is_some_and(|expected| head.last_modified.as_deref() == Some(expected)),
    };
    response.status() == reqwest::StatusCode::PARTIAL_CONTENT
        && validator_matches
        && response_content_range(headers).is_some_and(|(start, end, total)| {
            start == resume.bytes
                && end >= start
                && end.saturating_add(1) == total
                && (resume.metadata.total_bytes == 0 || total == resume.metadata.total_bytes)
                && response
                    .content_length()
                    .is_none_or(|length| length == end.saturating_sub(start).saturating_add(1))
        })
}

/// True when a full (200) answer is still the object we saved: the server just ignored `Range`.
fn same_object_as_saved(head: &RemoteHead, resume: &Resume) -> bool {
    match (resume.metadata.etag.as_deref(), head.etag.as_deref()) {
        (Some(saved), Some(now)) if !saved.trim_start().starts_with("W/") => saved == now,
        _ => resume
            .metadata
            .last_modified
            .as_deref()
            .is_some_and(|saved| head.last_modified.as_deref() == Some(saved)),
    }
}

/// Fetch `<url>.md5`. Any failure (no sidecar, slow, odd text) is simply "no checksum".
async fn fetch_md5_sidecar(
    client: reqwest::Client,
    md5_url: String,
    limit: Duration,
) -> Option<String> {
    const MAX_SIDECAR_BYTES: usize = 4096;
    let work = async {
        let mut response = client.get(&md5_url).send().await.ok()?;
        if !response.status().is_success()
            || response
                .content_length()
                .is_some_and(|length| length > 4096)
        {
            return None;
        }
        let mut body = Vec::new();
        while let Some(chunk) = response.chunk().await.ok()? {
            body.extend_from_slice(&chunk);
            if body.len() > MAX_SIDECAR_BYTES {
                return None;
            }
        }
        parse_md5_sidecar(&String::from_utf8_lossy(&body))
    };
    tokio::time::timeout(limit, work).await.ok().flatten()
}

fn md5_file(path: &Path) -> std::io::Result<String> {
    use std::io::Read;
    let mut file = std::fs::File::open(path)?;
    let mut context = md5::Context::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        context.consume(&buf[..n]);
    }
    Ok(format!("{:x}", context.finalize()))
}

/// Everything one try needs, so the helpers do not take a dozen arguments.
struct Env<'a, F> {
    client: &'a reqwest::Client,
    url: &'a str,
    dest: &'a Path,
    part: &'a Path,
    meta: &'a Path,
    max_bytes: u64,
    tuning: &'a TransferTuning,
    cancel: &'a AtomicBool,
    on_event: &'a F,
}

/// What the engine learned about the server across tries; it decides whether a retry can resume.
struct Ctx {
    /// False once the server gave no validator, said `Accept-Ranges: none`, or ignored `Range`.
    can_resume: bool,
    total_bytes: u64,
    /// Restarts from zero already spent (a retry that cannot resume, or a 200 to a ranged request).
    zero_restarts: u32,
}

async fn send_get<F>(env: &Env<'_, F>, resume: Option<&Resume>) -> Result<reqwest::Response, Fail> {
    let mut request = env.client.get(env.url);
    if let Some(resume) = resume {
        request = request
            .header(reqwest::header::RANGE, format!("bytes={}-", resume.bytes))
            .header(reqwest::header::IF_RANGE, resume.validator.as_str());
    }
    let limit = env.tuning.connect_timeout + env.tuning.idle_timeout;
    match guarded(request.send(), limit, env.tuning.cancel_poll, env.cancel).await {
        Ok(Ok(response)) => Ok(response),
        Ok(Err(error)) => Err(reqwest_fail(&error)),
        Err(interrupt) => Err(interrupt_fail(interrupt, "waiting for the server to answer")),
    }
}

/// One try: connect, (re)start or resume the body, write it to the `.part`, verify, rename.
async fn transfer_once<F>(env: &Env<'_, F>, ctx: &mut Ctx) -> Result<(u64, RemoteHead), Fail>
where
    F: Fn(TransferEvent) + Send + Sync,
{
    if env.cancel.load(Ordering::Relaxed) {
        return Err(fail(TransferErrorKind::Cancelled, "cancel requested"));
    }
    if let Some(parent) = env.dest.parent() {
        std::fs::create_dir_all(parent).map_err(|e| io_fail(&e, parent, "create folder"))?;
    }
    let mut resume = load_resume(env.part, env.meta);
    if resume.is_none() {
        // Older app version, no validator, or a finished/odd part: cannot be continued safely.
        remove_part_files(env.part, env.meta);
    }

    // Start the checksum request first so it describes the same file version as this download.
    let mut sidecar = AbortOnDrop(tokio::spawn(fetch_md5_sidecar(
        env.client.clone(),
        format!("{}.md5", env.url),
        env.tuning.checksum_timeout,
    )));

    let mut response = send_get(env, resume.as_ref()).await?;
    let mut ranges_ignored = false;
    if let Some(saved) = resume.as_ref() {
        let status = response.status();
        if resume_response_is_valid(&response, saved) {
            // Continue where the part ends.
        } else if status == reqwest::StatusCode::OK {
            // The object changed, or the server ignored Range. The 200 body is a full copy: use
            // it and start from zero.
            let head = remote_head_from_headers(response.headers(), response.content_length());
            ranges_ignored = same_object_as_saved(&head, saved);
            remove_part_files(env.part, env.meta);
            ctx.zero_restarts += 1;
            resume = None;
        } else if status.is_success() || status == reqwest::StatusCode::RANGE_NOT_SATISFIABLE {
            // A 206 that does not line up, or a 416: the saved part is unusable. Ask again
            // without Range instead of mixing two versions.
            drop(response);
            remove_part_files(env.part, env.meta);
            ctx.zero_restarts += 1;
            resume = None;
            response = send_get(env, None).await?;
        }
        // Any other status is an error and is handled below with the part kept.
    }

    if !response.status().is_success() {
        return Err(status_fail(&response));
    }
    let resumed_bytes = resume.as_ref().map_or(0, |saved| saved.bytes);
    if response.status() == reqwest::StatusCode::PARTIAL_CONTENT && resume.is_none() {
        return Err(fail(
            TransferErrorKind::Other,
            "HTTP 206 without a validated resume range",
        ));
    }

    // Identity and size come from this response (headers arrive before the body).
    let get_meta = remote_head_from_headers(response.headers(), response.content_length());
    let total_bytes = match response_content_range(response.headers()) {
        Some((_, _, total)) => total,
        None if resume.is_none() => get_meta.content_length.filter(|n| *n > 0).unwrap_or(0),
        None => 0,
    };
    let head = RemoteHead {
        content_length: (total_bytes > 0).then_some(total_bytes),
        ..get_meta
    };
    let accepts_ranges = !response
        .headers()
        .get(reqwest::header::ACCEPT_RANGES)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.trim().eq_ignore_ascii_case("none"));
    ctx.can_resume = accepts_ranges
        && !ranges_ignored
        && if_range_validator(head.etag.as_deref(), head.last_modified.as_deref()).is_some();
    ctx.total_bytes = total_bytes;

    if env.max_bytes > 0 && total_bytes > env.max_bytes {
        remove_part_files(env.part, env.meta);
        return Err(fail(
            TransferErrorKind::SizeCeiling,
            format!(
                "server announced {total_bytes} bytes, ceiling is {}",
                env.max_bytes
            ),
        ));
    }

    let saved_metadata = PartMetadata {
        etag: head.etag.clone(),
        last_modified: head.last_modified.clone(),
        total_bytes,
    };
    let encoded = serde_json::to_vec(&saved_metadata)
        .map_err(|e| fail(TransferErrorKind::Other, format!("encode resume metadata: {e}")))?;
    std::fs::write(env.meta, encoded).map_err(|e| io_fail(&e, env.meta, "write"))?;

    let mut file = if resume.is_some() {
        std::fs::OpenOptions::new().append(true).open(env.part)
    } else {
        std::fs::File::create(env.part)
    }
    .map_err(|e| io_fail(&e, env.part, "open"))?;

    let mut written = resumed_bytes;
    let started = Instant::now();
    let mut meter = SpeedMeter::new();
    let mut last_emit = Instant::now();
    (env.on_event)(TransferEvent::Progress {
        bytes_done: written,
        total_bytes,
        resumed_bytes,
        speed_bps: 0.0,
    });

    let mut stream = response.bytes_stream();
    loop {
        let next = guarded(
            stream.next(),
            env.tuning.idle_timeout,
            env.tuning.cancel_poll,
            env.cancel,
        )
        .await
        .map_err(|interrupt| interrupt_fail(interrupt, "receiving the file"))?;
        let Some(chunk) = next else {
            break;
        };
        let chunk = chunk.map_err(|e| reqwest_fail(&e))?;
        let chunk_len = chunk.len() as u64;

        // Ceiling check while streaming (servers may omit Content-Length).
        if env.max_bytes > 0 && written + chunk_len > env.max_bytes {
            drop(file);
            remove_part_files(env.part, env.meta);
            return Err(fail(
                TransferErrorKind::SizeCeiling,
                format!("received more than the {} byte ceiling", env.max_bytes),
            ));
        }
        file.write_all(&chunk)
            .map_err(|e| io_fail(&e, env.part, "write"))?;
        written += chunk_len;

        if last_emit.elapsed() >= env.tuning.progress_interval {
            let speed_bps = meter.sample(
                started.elapsed().as_secs_f64(),
                written.saturating_sub(resumed_bytes),
            );
            (env.on_event)(TransferEvent::Progress {
                bytes_done: written,
                total_bytes,
                resumed_bytes,
                speed_bps,
            });
            last_emit = Instant::now();
        }
    }

    file.flush()
        .map_err(|e| io_fail(&e, env.part, "flush"))?;
    drop(file);
    let speed_bps = meter.sample(
        started.elapsed().as_secs_f64(),
        written.saturating_sub(resumed_bytes),
    );
    (env.on_event)(TransferEvent::Progress {
        bytes_done: written,
        total_bytes,
        resumed_bytes,
        speed_bps,
    });

    if total_bytes > 0 && written != total_bytes {
        if written > total_bytes {
            remove_part_files(env.part, env.meta);
        }
        return Err(fail(
            TransferErrorKind::Network,
            format!("transfer ended at {written} of {total_bytes} bytes"),
        ));
    }

    // Checksum from the sidecar fetched before the body, so a publisher update during a long
    // download cannot produce a false mismatch. Hash off the async threads.
    let limit = env.tuning.checksum_timeout + Duration::from_secs(1);
    let expected = guarded(&mut sidecar.0, limit, env.tuning.cancel_poll, env.cancel)
        .await
        .map_err(|interrupt| interrupt_fail(interrupt, "reading the checksum"))?
        .ok()
        .flatten();
    if let Some(expected) = expected {
        (env.on_event)(TransferEvent::Verifying);
        let part = env.part.to_path_buf();
        let actual = tokio::task::spawn_blocking(move || md5_file(&part))
            .await
            .map_err(|e| fail(TransferErrorKind::Other, format!("hash task: {e}")))?
            .map_err(|e| io_fail(&e, env.part, "read for checksum"))?;
        if actual != expected {
            // Only the bad part goes. A previously good `dest` stays untouched.
            remove_part_files(env.part, env.meta);
            return Err(fail(
                TransferErrorKind::Checksum,
                format!("md5 mismatch: local {actual}, published {expected}"),
            ));
        }
    }

    std::fs::rename(env.part, env.dest).map_err(|e| io_fail(&e, env.dest, "finish"))?;
    let _ = std::fs::remove_file(env.meta);
    Ok((written, head))
}

/// Download `url` to `dest` with retries, resume, a cancel flag and progress events.
///
/// Writes to `<dest>.part` (plus `<dest>.part.meta` with the resume identity) and renames to
/// `dest` only after the size and the optional `.md5` sidecar check out, so a failed or stopped
/// transfer never damages a previous good copy. Progress events arrive at most every 250 ms.
/// `speed_bps` is a smoothed speed over bytes received on the current connection (resumed bytes
/// excluded) and reads 0.0 until 3 s have passed or 1 MiB has arrived.
pub async fn download_to_path_with<F>(
    url: &str,
    dest: &Path,
    opts: &DownloadOptions,
    on_event: F,
) -> Result<(u64, RemoteHead), TransferError>
where
    F: Fn(TransferEvent) + Send + Sync,
{
    run_download(
        url,
        dest,
        opts,
        &TransferTuning::production(),
        &DOWNLOAD_CANCEL,
        on_event,
    )
    .await
}

/// The retry loop behind [`download_to_path_with`], with injectable timing and cancel flag.
async fn run_download<F>(
    url: &str,
    dest: &Path,
    opts: &DownloadOptions,
    tuning: &TransferTuning,
    cancel: &AtomicBool,
    on_event: F,
) -> Result<(u64, RemoteHead), TransferError>
where
    F: Fn(TransferEvent) + Send + Sync,
{
    let client = TRANSFER_CLIENT.as_ref().map_err(|detail| {
        eprintln!("[download] could not build the HTTP client: {detail}");
        TransferError::new(
            TransferErrorKind::Other,
            "The app could not start the download.",
            false,
        )
    })?;
    let (part, meta) = part_paths(dest);
    let env = Env {
        client,
        url,
        dest,
        part: &part,
        meta: &meta,
        max_bytes: opts.max_bytes,
        tuning,
        cancel,
        on_event: &on_event,
    };
    let max_attempts = opts.max_attempts.max(1);
    let mut ctx = Ctx {
        can_resume: true,
        total_bytes: 0,
        zero_restarts: 0,
    };
    let mut checksum_retried = false;
    let mut attempt = 1u32;

    loop {
        let failure = match transfer_once(&env, &mut ctx).await {
            Ok(done) => return Ok(done),
            Err(failure) => failure,
        };
        eprintln!(
            "[download] try {attempt}/{max_attempts} failed ({}): {}",
            failure.error.kind.as_str(),
            failure.detail
        );
        let kind = failure.error.kind;
        if kind == TransferErrorKind::Cancelled || cancel.load(Ordering::Relaxed) {
            return Err(TransferError::from_kind(TransferErrorKind::Cancelled));
        }

        let mut error = failure.error;
        let mut retry = error.retryable && kind.is_transient();
        if kind == TransferErrorKind::Checksum {
            // One automatic retry from zero (the bad part is already gone), then give up.
            if checksum_retried {
                error = TransferError::new(
                    kind,
                    "The downloaded file failed its check twice, so it was thrown away. The source may be changing the file. Try again later.",
                    false,
                );
            } else {
                checksum_retried = true;
                retry = true;
            }
        }
        if retry && attempt >= max_attempts {
            retry = false;
            error.message = format!(
                "{} We tried {attempt} times. Your progress is saved, so you can try again later.",
                error.message
            );
        }
        if retry && kind.is_transient() && !ctx.can_resume && ctx.total_bytes > tuning.large_file_bytes
        {
            // The next try would start from zero. For a big file allow that only once.
            if ctx.zero_restarts >= 1 {
                retry = false;
                error = TransferError::new(
                    kind,
                    format!(
                        "{} This server cannot continue a stopped download, and the file is big, so the app will not start it over again by itself. Try again when your connection is steady.",
                        kind.plain_message()
                    ),
                    false,
                );
            } else {
                ctx.zero_restarts += 1;
            }
        }
        if !retry {
            return Err(error);
        }

        let wait = retry_wait(
            attempt,
            tuning.backoff_unit,
            random_unit(),
            failure.retry_after,
            tuning.retry_after_cap,
        );
        attempt += 1;
        on_event(TransferEvent::Retrying {
            attempt,
            max_attempts,
            retry_in: wait,
            kind,
            message: error.message.clone(),
        });
        if !sleep_unless_cancelled(wait, cancel, tuning.cancel_poll).await {
            return Err(TransferError::from_kind(TransferErrorKind::Cancelled));
        }
    }
}

/// Download `url` to `dest` (thin wrapper over [`download_to_path_with`] with default options).
///
/// `on_progress(bytes_written, total_bytes, resumed_bytes)` is called at most every ~250 ms.
/// `total_bytes` is 0 when the server did not send a size. `max_bytes` is an absolute ceiling
/// (enforced while streaming, not only from Content-Length); pass 0 to disable. Errors are the
/// plain-language `message` of the [`TransferError`]. Only the engine tests use this wrapper; the
/// scheduler calls [`download_to_path_with`] directly.
#[cfg(test)]
pub async fn download_to_path<F>(
    url: &str,
    dest: &Path,
    max_bytes: u64,
    on_progress: F,
) -> Result<(u64, RemoteHead), String>
where
    F: Fn(u64, u64, u64) + Send + Sync,
{
    let opts = DownloadOptions {
        max_bytes,
        max_attempts: DEFAULT_MAX_ATTEMPTS,
    };
    download_to_path_with(url, dest, &opts, move |event| {
        if let TransferEvent::Progress {
            bytes_done,
            total_bytes,
            resumed_bytes,
            ..
        } = event
        {
            on_progress(bytes_done, total_bytes, resumed_bytes);
        }
    })
    .await
    .map_err(|e| e.message)
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct PartMetadata {
    etag: Option<String>,
    last_modified: Option<String>,
    total_bytes: u64,
}

fn response_content_range(headers: &reqwest::header::HeaderMap) -> Option<(u64, u64, u64)> {
    let value = headers
        .get(reqwest::header::CONTENT_RANGE)?
        .to_str()
        .ok()?
        .strip_prefix("bytes ")?;
    let (bounds, total) = value.split_once('/')?;
    let (start, end) = bounds.split_once('-')?;
    Some((start.parse().ok()?, end.parse().ok()?, total.parse().ok()?))
}

/// True only when we have a strong remote identity signal that differs from
/// what we stored at last successful download.
///
/// Priority: ETag → Content-Disposition filename → Last-Modified.
/// Content-Length alone is **not** an update signal (FTP/CDN HEADs thrash).
///
/// ClinGen (and similar) stamp `Last-Modified` to request time on every HEAD
/// while keeping the same daily export bytes. When LM differs but remote and
/// stored Content-Length both match, treat as unchanged unless a disposition
/// filename or ETag proves otherwise. A matching ETag is authoritative even
/// when a server varies its Content-Disposition filename between HEAD and GET.
pub fn remote_changed(
    head: &RemoteHead,
    stored_etag: Option<&str>,
    stored_last_modified: Option<&str>,
    stored_length: Option<i64>,
    stored_content_filename: Option<&str>,
) -> bool {
    let stored_etag = stored_etag.map(str::trim).filter(|s| !s.is_empty());
    let stored_lm = stored_last_modified
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let stored_name = stored_content_filename
        .map(str::trim)
        .filter(|s| !s.is_empty() && looks_like_download_filename(s));
    let remote_etag = head
        .etag
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let remote_lm = head
        .last_modified
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let remote_name = head
        .content_filename
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());

    // Prefer ETag when both sides have one.
    if let (Some(etag), Some(stored)) = (remote_etag, stored_etag) {
        return etag != stored;
    }

    // A changed stable export filename is the next-best identity signal when
    // no comparable ETag pair exists. Some servers vary this header between
    // HEAD and GET, so it must not override a matching ETag above.
    if let (Some(remote), Some(stored)) = (remote_name, stored_name) {
        if remote != stored {
            return true;
        }
    }

    // Fall back to Last-Modified only when the payload size also gives us a
    // comparable identity signal. A request-time LM header without a stable
    // filename, ETag, or size is not enough evidence to label a downloaded
    // resource as outdated.
    if let (Some(lm), Some(stored)) = (remote_lm, stored_lm) {
        if lm == stored {
            return false;
        }
        if let (Some(remote_len), Some(stored_len)) = (head.content_length, stored_length) {
            if remote_len > 0 && stored_len > 0 {
                return remote_len as i64 != stored_len;
            }
        }
    }

    // No comparable identity metadata → do not claim an update. A false
    // negative is safer than repeatedly asking the user to redownload a
    // resource whose server metadata is known to be unstable.
    false
}

fn looks_like_download_filename(s: &str) -> bool {
    // version_label historically stored Last-Modified HTTP dates; only treat
    // values that look like real attachment names as content identity.
    s.contains('.') && !s.contains(',') && !s.contains(' ')
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::{TcpListener, TcpStream};
    use std::thread;

    fn read_request(stream: &mut TcpStream) -> Option<String> {
        let mut bytes = Vec::new();
        let mut chunk = [0u8; 1024];
        loop {
            let count = stream.read(&mut chunk).ok()?;
            if count == 0 {
                break;
            }
            bytes.extend_from_slice(&chunk[..count]);
            if bytes.windows(4).any(|window| window == b"\r\n\r\n") {
                break;
            }
            if bytes.len() > 16 * 1024 {
                return None;
            }
        }
        String::from_utf8(bytes).ok()
    }

    fn write_fixture_response(stream: &mut TcpStream, status: &str, body: &[u8], headers: &str) {
        let response = format!(
            "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n{headers}\r\n",
            body.len()
        );
        stream
            .write_all(response.as_bytes())
            .expect("write fixture response headers");
        if !body.is_empty() {
            stream.write_all(body).expect("write fixture response body");
        }
    }

    fn spawn_head_fallback_fixture_server(
        listener: TcpListener,
        head_status: &'static str,
        honors_range: bool,
    ) -> thread::JoinHandle<()> {
        thread::spawn(move || {
            for _ in 0..2 {
                let (mut stream, _) = listener.accept().expect("accept fallback fixture request");
                stream
                    .set_read_timeout(Some(Duration::from_secs(2)))
                    .expect("set fallback fixture read timeout");
                let request = read_request(&mut stream).expect("read fallback fixture request");
                let method = request.split_whitespace().next().unwrap_or_default();
                if method == "HEAD" {
                    write_fixture_response(&mut stream, head_status, &[], "");
                } else if honors_range {
                    write_fixture_response(
                        &mut stream,
                        "206 Partial Content",
                        b"h",
                        "Content-Range: bytes 0-0/5\r\nETag: \"fixture-v1\"\r\nContent-Disposition: attachment; filename=fixture.bin\r\n",
                    );
                } else {
                    write_fixture_response(
                        &mut stream,
                        "200 OK",
                        b"hello",
                        "ETag: \"fixture-v1\"\r\nContent-Disposition: attachment; filename=fixture.bin\r\n",
                    );
                }
            }
        })
    }

    #[test]
    fn parses_clingen_disposition_filename() {
        let name = parse_content_disposition_filename(
            "attachment; filename=Clingen-Gene-Disease-Summary-2026-07-11.csv",
        );
        assert_eq!(
            name.as_deref(),
            Some("Clingen-Gene-Disease-Summary-2026-07-11.csv")
        );
    }

    #[test]
    fn clingen_lm_thrash_same_length_is_not_update() {
        let head = RemoteHead {
            content_length: Some(1_112_373),
            etag: None,
            last_modified: Some("Sat, 11 Jul 2026 21:00:00 GMT".into()),
            content_filename: Some("Clingen-Gene-Disease-Summary-2026-07-11.csv".into()),
        };
        // Stored version_label is still an old LM string (pre-fix installs).
        assert!(!remote_changed(
            &head,
            None,
            Some("Sat, 11 Jul 2026 20:58:34 GMT"),
            Some(1_112_373),
            Some("Sat, 11 Jul 2026 20:58:34 GMT"),
        ));
    }

    #[test]
    fn clingen_filename_date_change_is_update() {
        let head = RemoteHead {
            content_length: Some(1_112_373),
            etag: None,
            last_modified: Some("Sun, 12 Jul 2026 01:00:00 GMT".into()),
            content_filename: Some("Clingen-Gene-Disease-Summary-2026-07-12.csv".into()),
        };
        assert!(remote_changed(
            &head,
            None,
            Some("Sat, 11 Jul 2026 20:58:34 GMT"),
            Some(1_112_373),
            Some("Clingen-Gene-Disease-Summary-2026-07-11.csv"),
        ));
    }

    #[test]
    fn last_modified_only_change_without_size_is_not_update() {
        let head = RemoteHead {
            content_length: None,
            etag: None,
            last_modified: Some("Sun, 12 Jul 2026 01:00:00 GMT".into()),
            content_filename: None,
        };
        assert!(!remote_changed(
            &head,
            None,
            Some("Sat, 11 Jul 2026 20:58:34 GMT"),
            None,
            None,
        ));
    }

    #[test]
    fn last_modified_with_changed_size_is_update() {
        let head = RemoteHead {
            content_length: Some(200),
            etag: None,
            last_modified: Some("Sun, 12 Jul 2026 01:00:00 GMT".into()),
            content_filename: None,
        };
        assert!(remote_changed(
            &head,
            None,
            Some("Sat, 11 Jul 2026 20:58:34 GMT"),
            Some(100),
            None,
        ));
    }

    #[test]
    fn etag_change_still_wins() {
        let head = RemoteHead {
            content_length: Some(100),
            etag: Some("\"b\"".into()),
            last_modified: None,
            content_filename: None,
        };
        assert!(remote_changed(&head, Some("\"a\""), None, Some(100), None));
        assert!(!remote_changed(&head, Some("\"b\""), None, Some(100), None));
    }

    #[test]
    fn matching_etag_suppresses_filename_variation_after_download() {
        let head = RemoteHead {
            content_length: Some(100),
            etag: Some("\"same-payload\"".into()),
            last_modified: Some("Sun, 12 Jul 2026 01:00:00 GMT".into()),
            content_filename: Some("catalog-latest.csv".into()),
        };
        // HEAD and GET can expose different attachment names even though the
        // downloaded payload is unchanged. The strong ETag must prevent a
        // perpetual update badge in that case.
        assert!(!remote_changed(
            &head,
            Some("\"same-payload\""),
            Some("Sat, 11 Jul 2026 20:58:34 GMT"),
            Some(100),
            Some("catalog-2026-07-11.csv"),
        ));
    }

    #[test]
    fn etag_change_is_detected_when_export_filename_is_unchanged() {
        let head = RemoteHead {
            content_length: Some(100),
            etag: Some("\"b\"".into()),
            last_modified: Some("Sun, 12 Jul 2026 01:00:00 GMT".into()),
            content_filename: Some("catalog-2026-07-11.csv".into()),
        };
        assert!(remote_changed(
            &head,
            Some("\"a\""),
            Some("Sat, 11 Jul 2026 20:58:34 GMT"),
            Some(100),
            Some("catalog-2026-07-11.csv"),
        ));
    }

    #[tokio::test(flavor = "current_thread")]
    async fn head_method_rejection_uses_bounded_range_metadata_fallback() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind HEAD fallback fixture");
        let address = listener
            .local_addr()
            .expect("read HEAD fallback fixture address");
        let server = spawn_head_fallback_fixture_server(listener, "405 Method Not Allowed", true);
        let url = format!("http://{address}/fixture.bin");

        let result = probe_remote(&url).await.expect("range fallback probe");
        assert_eq!(result.method, RemoteProbeMethod::RangeGetFallback);
        assert_eq!(result.head.content_length, Some(5));
        assert_eq!(result.head.etag.as_deref(), Some("\"fixture-v1\""));
        assert_eq!(result.head.content_filename.as_deref(), Some("fixture.bin"));

        server.join().expect("join HEAD fallback fixture");
    }

    #[tokio::test(flavor = "current_thread")]
    async fn head_fallback_rejects_servers_that_ignore_range() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind ignored-range fixture");
        let address = listener
            .local_addr()
            .expect("read ignored-range fixture address");
        let server = spawn_head_fallback_fixture_server(listener, "501 Not Implemented", false);
        let url = format!("http://{address}/fixture.bin");

        let error = probe_remote(&url)
            .await
            .expect_err("full-body response must not be accepted as metadata");
        assert!(error.contains("instead of 206 Partial Content"));

        server.join().expect("join ignored-range fixture");
    }
}

#[cfg(test)]
mod engine_tests {
    //! Tests for the transfer engine against a scripted local HTTP server. The server handles each
    //! connection on its own thread (the checksum request runs beside the body request) and
    //! switches every accepted socket back to blocking mode, which Windows would otherwise
    //! inherit as nonblocking from the listener.

    use super::*;
    use std::io::Read;
    use std::net::{Shutdown, SocketAddr, TcpListener, TcpStream};
    use std::sync::atomic::AtomicUsize;
    use std::sync::{Arc, Mutex};
    use std::thread;

    fn fixture_directory(label: &str) -> PathBuf {
        static NEXT_ID: AtomicUsize = AtomicUsize::new(0);
        let directory = std::env::temp_dir().join(format!(
            "dna_tools_engine_{label}_{}_{}",
            std::process::id(),
            NEXT_ID.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir_all(&directory).expect("create fixture directory");
        directory
    }

    #[derive(Clone, Debug)]
    struct Req {
        method: String,
        path: String,
        range_start: Option<u64>,
        if_range: Option<String>,
    }

    fn read_request_text(stream: &mut TcpStream) -> Option<String> {
        let mut bytes = Vec::new();
        let mut chunk = [0u8; 1024];
        while !bytes.windows(4).any(|window| window == b"\r\n\r\n") {
            let count = stream.read(&mut chunk).ok()?;
            if count == 0 || bytes.len() > 16 * 1024 {
                return None;
            }
            bytes.extend_from_slice(&chunk[..count]);
        }
        String::from_utf8(bytes).ok()
    }

    fn parse_request(text: &str) -> Req {
        let mut first = text.lines().next().unwrap_or_default().split_whitespace();
        let method = first.next().unwrap_or_default().to_string();
        let path = first.next().unwrap_or_default().to_string();
        let mut range_start = None;
        let mut if_range = None;
        for line in text.lines().skip(1) {
            let lower = line.to_ascii_lowercase();
            if let Some(rest) = lower.strip_prefix("range: bytes=") {
                range_start = rest.split('-').next().and_then(|n| n.trim().parse().ok());
            } else if lower.starts_with("if-range:") {
                if_range = line.split_once(':').map(|(_, v)| v.trim().to_string());
            }
        }
        Req {
            method,
            path,
            range_start,
            if_range,
        }
    }

    type Handler = dyn Fn(&Req, &mut TcpStream, usize) + Send + Sync + 'static;

    struct Fixture {
        address: SocketAddr,
        log: Arc<Mutex<Vec<Req>>>,
        stop: Arc<AtomicBool>,
        accept: Option<thread::JoinHandle<()>>,
    }

    impl Fixture {
        /// `handler(request, stream, nth)`: `nth` counts earlier requests with the same method
        /// and path (0 for the first).
        fn start(handler: impl Fn(&Req, &mut TcpStream, usize) + Send + Sync + 'static) -> Self {
            let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind fixture server");
            let address = listener.local_addr().expect("fixture address");
            listener.set_nonblocking(true).expect("nonblocking listener");
            let handler: Arc<Handler> = Arc::new(handler);
            let log = Arc::new(Mutex::new(Vec::<Req>::new()));
            let stop = Arc::new(AtomicBool::new(false));
            let (accept_log, accept_stop) = (log.clone(), stop.clone());
            let accept = thread::spawn(move || {
                while !accept_stop.load(Ordering::Relaxed) {
                    match listener.accept() {
                        Ok((mut stream, _)) => {
                            let (handler, log) = (handler.clone(), accept_log.clone());
                            thread::spawn(move || {
                                stream.set_nonblocking(false).expect("blocking stream");
                                stream
                                    .set_read_timeout(Some(Duration::from_secs(5)))
                                    .expect("read timeout");
                                let Some(text) = read_request_text(&mut stream) else {
                                    return;
                                };
                                let request = parse_request(&text);
                                let nth = {
                                    let mut log = log.lock().expect("lock log");
                                    let nth = log
                                        .iter()
                                        .filter(|r| {
                                            r.method == request.method && r.path == request.path
                                        })
                                        .count();
                                    log.push(request.clone());
                                    nth
                                };
                                handler(&request, &mut stream, nth);
                            });
                        }
                        Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                            thread::sleep(Duration::from_millis(5));
                        }
                        Err(_) => break,
                    }
                }
            });
            Self {
                address,
                log,
                stop,
                accept: Some(accept),
            }
        }

        fn url(&self, path: &str) -> String {
            format!("http://{}{path}", self.address)
        }

        fn requests(&self, method: &str, path: &str) -> Vec<Req> {
            self.log
                .lock()
                .expect("lock log")
                .iter()
                .filter(|r| r.method == method && r.path == path)
                .cloned()
                .collect()
        }

        fn count(&self, method: &str, path: &str) -> usize {
            self.requests(method, path).len()
        }

        fn heads(&self) -> usize {
            self.log
                .lock()
                .expect("lock log")
                .iter()
                .filter(|r| r.method == "HEAD")
                .count()
        }
    }

    impl Drop for Fixture {
        fn drop(&mut self) {
            self.stop.store(true, Ordering::Relaxed);
            if let Some(handle) = self.accept.take() {
                let _ = handle.join();
            }
        }
    }

    fn payload(len: usize) -> Vec<u8> {
        (0..len).map(|i| (i % 251) as u8).collect()
    }

    fn md5_hex(data: &[u8]) -> String {
        format!("{:x}", md5::compute(data))
    }

    const ETAG: &str = "\"v1\"";

    fn object_headers() -> String {
        format!("ETag: {ETAG}\r\nAccept-Ranges: bytes\r\n")
    }

    fn write_response(stream: &mut TcpStream, status: &str, headers: &str, body: &[u8]) {
        let head = format!(
            "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n{headers}\r\n",
            body.len()
        );
        let _ = stream.write_all(head.as_bytes());
        let _ = stream.write_all(body);
        let _ = stream.flush();
    }

    /// 200 with the whole object, or 206 when the request carries a matching Range.
    fn serve_object(stream: &mut TcpStream, request: &Req, body: &[u8]) {
        let range = request
            .range_start
            .filter(|start| usize::try_from(*start).is_ok_and(|s| s < body.len()))
            .filter(|_| request.if_range.as_deref().is_none_or(|v| v == ETAG));
        if let Some(start) = range {
            let from = usize::try_from(start).expect("start fits");
            let headers = format!(
                "{}Content-Range: bytes {start}-{}/{}\r\n",
                object_headers(),
                body.len() - 1,
                body.len()
            );
            write_response(stream, "206 Partial Content", &headers, &body[from..]);
        } else {
            write_response(stream, "200 OK", &object_headers(), body);
        }
    }

    /// Promise `declared` bytes, send only `sent`, then close the connection.
    fn write_truncated(stream: &mut TcpStream, headers: &str, declared: usize, sent: &[u8]) {
        let head = format!(
            "HTTP/1.1 200 OK\r\nContent-Length: {declared}\r\nConnection: close\r\n{headers}\r\n"
        );
        let _ = stream.write_all(head.as_bytes());
        let _ = stream.write_all(sent);
        let _ = stream.flush();
        let _ = stream.shutdown(Shutdown::Both);
    }

    fn write_slowly(stream: &mut TcpStream, data: &[u8], piece: usize, pause: Duration) {
        for part in data.chunks(piece) {
            if stream.write_all(part).is_err() {
                return;
            }
            let _ = stream.flush();
            thread::sleep(pause);
        }
    }

    fn fast() -> TransferTuning {
        TransferTuning {
            connect_timeout: Duration::from_secs(5),
            idle_timeout: Duration::from_secs(5),
            checksum_timeout: Duration::from_secs(2),
            backoff_unit: Duration::from_millis(10),
            retry_after_cap: Duration::from_secs(300),
            progress_interval: Duration::from_millis(10),
            cancel_poll: Duration::from_millis(20),
            large_file_bytes: 100 * 1024 * 1024,
        }
    }

    fn options(max_bytes: u64, max_attempts: u32) -> DownloadOptions {
        DownloadOptions {
            max_bytes,
            max_attempts,
        }
    }

    type Outcome = Result<(u64, RemoteHead), TransferError>;

    async fn run(
        url: &str,
        dest: &Path,
        opts: &DownloadOptions,
        tuning: &TransferTuning,
    ) -> (Outcome, Vec<TransferEvent>) {
        let cancel = AtomicBool::new(false);
        let events = Arc::new(Mutex::new(Vec::new()));
        let sink = events.clone();
        let outcome = run_download(url, dest, opts, tuning, &cancel, move |event| {
            sink.lock().expect("lock events").push(event);
        })
        .await;
        let events = events.lock().expect("lock events").clone();
        (outcome, events)
    }

    fn retrying(events: &[TransferEvent]) -> Vec<(u32, TransferErrorKind, Duration)> {
        events
            .iter()
            .filter_map(|event| match event {
                TransferEvent::Retrying {
                    attempt,
                    kind,
                    retry_in,
                    ..
                } => Some((*attempt, *kind, *retry_in)),
                _ => None,
            })
            .collect()
    }

    fn part_files(dest: &Path) -> (PathBuf, PathBuf) {
        part_paths(dest)
    }

    fn cleanup(directory: &Path) {
        let _ = std::fs::remove_dir_all(directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn connection_reset_mid_body_resumes_and_refetches_at_most_one_chunk() {
        let directory = fixture_directory("reset");
        let dest = directory.join("big.bin");
        let data = Arc::new(payload(100_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, nth| {
            if request.path.ends_with(".md5") || request.method != "GET" {
                write_response(stream, "404 Not Found", "", &[]);
            } else if nth == 0 {
                write_truncated(stream, &object_headers(), served.len(), &served[..40_000]);
            } else {
                serve_object(stream, request, &served);
            }
        });

        let (outcome, events) = run(
            &fixture.url("/big.bin"),
            &dest,
            &options(0, 5),
            &fast(),
        )
        .await;
        let (bytes, head) = outcome.expect("download completes after the reset");
        assert_eq!(bytes, 100_000);
        assert_eq!(head.content_length, Some(100_000));
        assert_eq!(head.etag.as_deref(), Some(ETAG));
        assert_eq!(std::fs::read(&dest).expect("read result"), *data);
        let (part, meta) = part_files(&dest);
        assert!(!part.exists() && !meta.exists());

        let gets = fixture.requests("GET", "/big.bin");
        assert_eq!(gets.len(), 2, "one reset, one resume");
        let resumed_from = gets[1].range_start.expect("second request is ranged");
        assert!(resumed_from > 0 && resumed_from <= 40_000, "{resumed_from}");
        assert!(
            40_000 - resumed_from <= 65_536,
            "re-fetched {} bytes",
            40_000 - resumed_from
        );
        assert_eq!(gets[1].if_range.as_deref(), Some(ETAG));
        assert_eq!(fixture.heads(), 0, "no HEAD pre-flight");
        let waits = retrying(&events);
        assert_eq!(waits.len(), 1);
        assert_eq!((waits[0].0, waits[0].1), (2, TransferErrorKind::Network));
        assert!(events.iter().any(|event| matches!(
            event,
            TransferEvent::Progress { resumed_bytes, .. } if *resumed_bytes == resumed_from
        )));
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn a_complete_part_left_before_verification_is_checked_not_downloaded_again() {
        let directory = fixture_directory("complete_part");
        let dest = directory.join("file.bin");
        let data = Arc::new(payload(5_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "200 OK", "", md5_hex(&served).as_bytes());
            } else {
                serve_object(stream, request, &served);
            }
        });
        let (part, meta) = part_files(&dest);
        std::fs::write(&part, data.as_slice()).expect("write complete part");
        std::fs::write(
            &meta,
            serde_json::to_vec(&PartMetadata {
                etag: Some(ETAG.to_string()),
                last_modified: None,
                total_bytes: 5_000,
            })
            .expect("encode metadata"),
        )
        .expect("write metadata");

        let (outcome, _) = run(&fixture.url("/file.bin"), &dest, &options(0, 3), &fast()).await;

        let (bytes, _) = outcome.expect("the finished part is accepted");
        assert_eq!(bytes, 5_000);
        assert_eq!(std::fs::read(&dest).expect("read result"), *data);
        let gets = fixture.requests("GET", "/file.bin");
        assert_eq!(gets.len(), 1);
        assert_eq!(gets[0].range_start, Some(4_999), "only the last byte is asked for");
        assert!(!part.exists() && !meta.exists());
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn server_error_503_is_retried_then_succeeds() {
        let directory = fixture_directory("s503");
        let dest = directory.join("file.bin");
        let data = Arc::new(payload(5_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, nth| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else if nth == 0 {
                write_response(stream, "503 Service Unavailable", "", b"busy");
            } else {
                serve_object(stream, request, &served);
            }
        });
        let (outcome, events) =
            run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
        outcome.expect("second try succeeds");
        assert_eq!(std::fs::read(&dest).expect("read"), *data);
        assert_eq!(fixture.count("GET", "/file.bin"), 2);
        let waits = retrying(&events);
        assert_eq!(waits.len(), 1);
        assert_eq!(waits[0].1, TransferErrorKind::Server);
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn rate_limit_429_waits_for_retry_after() {
        let directory = fixture_directory("s429");
        let dest = directory.join("file.bin");
        let data = Arc::new(payload(2_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, nth| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else if nth == 0 {
                write_response(stream, "429 Too Many Requests", "Retry-After: 1\r\n", &[]);
            } else {
                serve_object(stream, request, &served);
            }
        });
        let started = Instant::now();
        let (outcome, events) =
            run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
        outcome.expect("retry after the pause succeeds");
        assert!(started.elapsed() >= Duration::from_millis(900));
        let waits = retrying(&events);
        assert_eq!(waits.len(), 1);
        assert_eq!(waits[0].1, TransferErrorKind::RateLimited);
        assert_eq!(waits[0].2, Duration::from_secs(1), "Retry-After is honored");
        assert_eq!(std::fs::read(&dest).expect("read"), *data);
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn not_found_and_refused_are_never_retried() {
        for (status, kind) in [
            ("404 Not Found", TransferErrorKind::NotFound),
            ("403 Forbidden", TransferErrorKind::Refused),
            ("401 Unauthorized", TransferErrorKind::Refused),
        ] {
            let directory = fixture_directory("refused");
            let dest = directory.join("file.bin");
            let fixture = Fixture::start(move |_, stream, _| {
                write_response(stream, status, "", b"nope");
            });
            let (outcome, events) =
                run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
            let error = outcome.expect_err("must fail");
            assert_eq!(error.kind, kind, "{status}");
            assert!(!error.retryable, "{status}");
            assert!(!error.message.to_ascii_lowercase().contains("http"));
            assert_eq!(fixture.count("GET", "/file.bin"), 1, "{status}: one try only");
            assert!(retrying(&events).is_empty());
            let (part, meta) = part_files(&dest);
            assert!(!dest.exists() && !part.exists() && !meta.exists());
            drop(fixture);
            cleanup(&directory);
        }
    }

    /// A complete HEAD answer, so the probe needs no ranged GET.
    fn write_head_answer(stream: &mut TcpStream) {
        let _ = stream.write_all(
            b"HTTP/1.1 200 OK\r\nContent-Length: 10\r\nETag: \"v1\"\r\nConnection: close\r\n\r\n",
        );
        let _ = stream.flush();
    }

    #[tokio::test(flavor = "current_thread")]
    async fn probe_retries_a_dropped_connection_until_the_publisher_answers() {
        let fixture = Fixture::start(|_, stream, nth| {
            // Returning without an answer closes the connection.
            if nth >= 2 {
                write_head_answer(stream);
            }
        });
        let result = probe_remote(&fixture.url("/file.bin")).await.expect("third try answers");
        assert_eq!(result.head.content_length, Some(10));
        assert_eq!(fixture.heads(), 3);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn probe_stops_after_four_heads_and_never_repeats_a_404() {
        let busy = Fixture::start(|_, stream, _| {
            write_response(stream, "503 Service Unavailable", "", &[]);
        });
        let error = probe_remote(&busy.url("/file.bin")).await.expect_err("always busy");
        assert!(error.contains("503"), "{error}");
        assert_eq!(busy.heads(), 4);

        let missing = Fixture::start(|_, stream, _| {
            write_response(stream, "404 Not Found", "", &[]);
        });
        probe_remote(&missing.url("/file.bin")).await.expect_err("missing");
        assert_eq!(missing.heads(), 1);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn refused_connection_says_it_could_not_connect() {
        let port = TcpListener::bind(("127.0.0.1", 0))
            .and_then(|listener| listener.local_addr())
            .expect("reserve a port")
            .port();
        let directory = fixture_directory("refused_connect");
        let (outcome, events) = run(
            &format!("http://127.0.0.1:{port}/file.bin"),
            &directory.join("file.bin"),
            &options(0, 2),
            &fast(),
        )
        .await;
        let error = outcome.expect_err("nothing listens there");
        assert_eq!(error.kind, TransferErrorKind::Network);
        assert!(error.message.starts_with("Could not connect"), "{}", error.message);
        assert!(error.message.contains("We tried 2 times"), "{}", error.message);
        assert_eq!(retrying(&events).len(), 1);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn exhausted_retries_keep_a_good_file_and_say_how_many_tries() {
        let directory = fixture_directory("exhausted");
        let dest = directory.join("file.bin");
        std::fs::write(&dest, b"known-good").expect("write known-good");
        let fixture = Fixture::start(|request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                write_response(stream, "500 Internal Server Error", "", &[]);
            }
        });
        let (outcome, events) =
            run(&fixture.url("/file.bin"), &dest, &options(0, 3), &fast()).await;
        let error = outcome.expect_err("every try fails");
        assert_eq!(error.kind, TransferErrorKind::Server);
        assert!(error.retryable, "a transient failure may work later");
        assert!(error.message.contains("We tried 3 times"), "{}", error.message);
        assert_eq!(fixture.count("GET", "/file.bin"), 3);
        assert_eq!(retrying(&events).len(), 2);
        assert_eq!(std::fs::read(&dest).expect("read"), b"known-good");
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn big_file_without_a_validator_restarts_from_zero_at_most_once() {
        let directory = fixture_directory("novalidator_big");
        let dest = directory.join("huge.bin");
        let fixture = Fixture::start(|request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                // No ETag, no Last-Modified, no Accept-Ranges: nothing to resume from.
                write_truncated(stream, "", 150_000_000, &[7u8; 1_000]);
            }
        });
        let (outcome, events) =
            run(&fixture.url("/huge.bin"), &dest, &options(0, 5), &fast()).await;
        let error = outcome.expect_err("both tries are cut off");
        assert_eq!(error.kind, TransferErrorKind::Network);
        assert!(!error.retryable);
        assert!(
            error.message.contains("will not start it over"),
            "{}",
            error.message
        );
        let gets = fixture.requests("GET", "/huge.bin");
        assert_eq!(gets.len(), 2, "the first try plus one restart");
        assert!(gets.iter().all(|r| r.range_start.is_none()));
        assert_eq!(retrying(&events).len(), 1);
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn small_file_without_a_validator_keeps_restarting_from_zero_until_done() {
        let directory = fixture_directory("novalidator_small");
        let dest = directory.join("small.bin");
        let data = Arc::new(payload(5_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, nth| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else if nth < 2 {
                write_truncated(stream, "", served.len(), &served[..1_000]);
            } else {
                write_response(stream, "200 OK", "", &served);
            }
        });
        let (outcome, _) = run(&fixture.url("/small.bin"), &dest, &options(0, 5), &fast()).await;
        outcome.expect("third try completes");
        assert_eq!(std::fs::read(&dest).expect("read"), *data);
        let gets = fixture.requests("GET", "/small.bin");
        assert_eq!(gets.len(), 3);
        assert!(gets.iter().all(|r| r.range_start.is_none() && r.if_range.is_none()));
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn cancel_stops_within_a_second_and_keeps_the_partial_file() {
        let directory = fixture_directory("cancel");
        let dest = directory.join("slow.bin");
        let data = Arc::new(payload(1_000_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                let head = format!(
                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n{}\r\n",
                    served.len(),
                    object_headers()
                );
                let _ = stream.write_all(head.as_bytes());
                write_slowly(stream, &served[..100_000], 20_000, Duration::from_millis(25));
                // Then go silent for far longer than the test lasts.
                thread::sleep(Duration::from_secs(8));
            }
        });
        let cancel = Arc::new(AtomicBool::new(false));
        let cancelled_at = Arc::new(Mutex::new(None::<Instant>));
        {
            // The server has sent 100 000 bytes within ~150 ms and then goes silent; cancel while
            // the engine is waiting for the next chunk.
            let (flag, stamp) = (cancel.clone(), cancelled_at.clone());
            thread::spawn(move || {
                thread::sleep(Duration::from_millis(500));
                *stamp.lock().expect("lock stamp") = Some(Instant::now());
                flag.store(true, Ordering::SeqCst);
            });
        }
        let outcome = run_download(
            &fixture.url("/slow.bin"),
            &dest,
            &options(0, 5),
            &fast(),
            &cancel,
            |_| {},
        )
        .await;
        let error = outcome.expect_err("cancelled");
        let reaction = cancelled_at
            .lock()
            .expect("lock stamp")
            .expect("cancel was requested")
            .elapsed();
        assert_eq!(error.kind, TransferErrorKind::Cancelled);
        assert!(!error.retryable);
        assert!(reaction < Duration::from_secs(1), "took {reaction:?}");
        let (part, meta) = part_files(&dest);
        assert!(part.is_file() && meta.is_file(), "progress is kept");
        let kept = std::fs::metadata(&part).expect("part metadata").len();
        assert!(kept >= 40_000, "{kept}");
        assert!(!dest.exists());
        assert_eq!(fixture.count("GET", "/slow.bin"), 1, "no retry after a cancel");
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn cancel_during_a_retry_wait_wakes_at_once() {
        let directory = fixture_directory("cancel_wait");
        let dest = directory.join("file.bin");
        let fixture = Fixture::start(|request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                write_response(stream, "503 Service Unavailable", "Retry-After: 120\r\n", &[]);
            }
        });
        let cancel = Arc::new(AtomicBool::new(false));
        let cancelled_at = Arc::new(Mutex::new(None::<Instant>));
        let (flag, stamp) = (cancel.clone(), cancelled_at.clone());
        let outcome = run_download(
            &fixture.url("/file.bin"),
            &dest,
            &options(0, 5),
            &fast(),
            &cancel,
            move |event| {
                if matches!(event, TransferEvent::Retrying { .. }) {
                    flag.store(true, Ordering::SeqCst);
                    *stamp.lock().expect("lock stamp") = Some(Instant::now());
                }
            },
        )
        .await;
        let reaction = cancelled_at
            .lock()
            .expect("lock stamp")
            .expect("a retry wait began")
            .elapsed();
        assert_eq!(outcome.expect_err("cancelled").kind, TransferErrorKind::Cancelled);
        assert!(reaction < Duration::from_secs(1), "took {reaction:?}");
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn idle_stall_times_out_reconnects_and_resumes() {
        let directory = fixture_directory("idle");
        let dest = directory.join("stall.bin");
        let data = Arc::new(payload(100_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, nth| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else if nth == 0 {
                let head = format!(
                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n{}\r\n",
                    served.len(),
                    object_headers()
                );
                let _ = stream.write_all(head.as_bytes());
                let _ = stream.write_all(&served[..60_000]);
                let _ = stream.flush();
                // Hold the connection open without sending anything.
                thread::sleep(Duration::from_secs(4));
            } else {
                serve_object(stream, request, &served);
            }
        });
        let tuning = TransferTuning {
            idle_timeout: Duration::from_millis(300),
            ..fast()
        };
        let started = Instant::now();
        let (outcome, events) =
            run(&fixture.url("/stall.bin"), &dest, &options(0, 5), &tuning).await;
        outcome.expect("reconnect completes the file");
        assert!(started.elapsed() < Duration::from_secs(3), "did not wait out the stall");
        assert_eq!(std::fs::read(&dest).expect("read"), *data);
        let waits = retrying(&events);
        assert_eq!(waits.len(), 1);
        assert_eq!(waits[0].1, TransferErrorKind::Timeout);
        let gets = fixture.requests("GET", "/stall.bin");
        assert_eq!(gets.len(), 2);
        let resumed_from = gets[1].range_start.expect("resumed with Range");
        assert!(resumed_from > 0 && resumed_from <= 60_000);
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn checksum_mismatch_recovers_once_and_replaces_dest_only_after_a_good_copy() {
        let directory = fixture_directory("checksum_once");
        let dest = directory.join("file.bin");
        std::fs::write(&dest, b"known-good").expect("write known-good");
        let data = Arc::new(payload(20_000));
        let (served, good_md5) = (data.clone(), md5_hex(&data));
        let fixture = Fixture::start(move |request, stream, nth| {
            if request.path.ends_with(".md5") {
                let text = if nth == 0 {
                    // The first sidecar is wrong (a publisher update between sidecar and body).
                    format!("{}  file.bin\n", "0".repeat(32))
                } else {
                    format!("{good_md5}  file.bin\n")
                };
                write_response(stream, "200 OK", "", text.as_bytes());
            } else {
                serve_object(stream, request, &served);
            }
        });
        let (outcome, events) =
            run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
        outcome.expect("the second copy verifies");
        assert_eq!(std::fs::read(&dest).expect("read"), *data);
        assert_eq!(fixture.count("GET", "/file.bin"), 2);
        let waits = retrying(&events);
        assert_eq!(waits.len(), 1);
        assert_eq!(waits[0].1, TransferErrorKind::Checksum);
        assert_eq!(
            events
                .iter()
                .filter(|e| matches!(e, TransferEvent::Verifying))
                .count(),
            2
        );
        let (part, meta) = part_files(&dest);
        assert!(!part.exists() && !meta.exists());
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn repeated_checksum_mismatch_fails_plainly_and_never_deletes_a_good_dest() {
        let directory = fixture_directory("checksum_twice");
        let dest = directory.join("file.bin");
        std::fs::write(&dest, b"known-good").expect("write known-good");
        let data = Arc::new(payload(20_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                let text = format!("{}  file.bin\n", "f".repeat(32));
                write_response(stream, "200 OK", "", text.as_bytes());
            } else {
                serve_object(stream, request, &served);
            }
        });
        let (outcome, events) =
            run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
        let error = outcome.expect_err("two mismatches fail");
        assert_eq!(error.kind, TransferErrorKind::Checksum);
        assert!(!error.retryable);
        assert!(error.message.contains("failed its check twice"), "{}", error.message);
        assert_eq!(fixture.count("GET", "/file.bin"), 2, "one automatic retry only");
        assert_eq!(retrying(&events).len(), 1);
        assert_eq!(std::fs::read(&dest).expect("read"), b"known-good");
        let (part, meta) = part_files(&dest);
        assert!(!part.exists() && !meta.exists());
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn a_sidecar_that_cannot_be_fetched_or_read_is_ignored() {
        for sidecar_status in ["404 Not Found", "403 Forbidden", "500 Internal Server Error", "200 OK"] {
            let directory = fixture_directory("sidecar_ignored");
            let dest = directory.join("file.bin");
            let data = Arc::new(payload(3_000));
            let served = data.clone();
            let fixture = Fixture::start(move |request, stream, _| {
                if request.path.ends_with(".md5") {
                    // "200 OK" carries an HTML page, not 32 hex characters.
                    write_response(stream, sidecar_status, "", b"<html>nothing here</html>");
                } else {
                    serve_object(stream, request, &served);
                }
            });
            let (outcome, events) =
                run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
            outcome.unwrap_or_else(|e| panic!("{sidecar_status}: {e}"));
            assert_eq!(std::fs::read(&dest).expect("read"), *data);
            assert!(!events.iter().any(|e| matches!(e, TransferEvent::Verifying)));
            drop(fixture);
            cleanup(&directory);
        }
    }

    #[tokio::test(flavor = "current_thread")]
    async fn ranged_request_answered_with_200_restarts_from_zero() {
        let directory = fixture_directory("range_200");
        let dest = directory.join("file.bin");
        let data = Arc::new(payload(5_000));
        let (part, meta) = part_files(&dest);
        std::fs::write(&part, &data[..3_000]).expect("seed part");
        std::fs::write(
            &meta,
            serde_json::to_vec(&PartMetadata {
                etag: Some(ETAG.into()),
                last_modified: None,
                total_bytes: 5_000,
            })
            .expect("encode meta"),
        )
        .expect("seed meta");
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                // Ignores Range completely.
                write_response(stream, "200 OK", &object_headers(), &served);
            }
        });
        let (outcome, events) =
            run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
        outcome.expect("full body replaces the stale part");
        assert_eq!(std::fs::read(&dest).expect("read"), *data);
        let gets = fixture.requests("GET", "/file.bin");
        assert_eq!(gets.len(), 1, "the 200 body is used, no second request");
        assert_eq!(gets[0].range_start, Some(3_000));
        assert!(events.iter().all(|e| !matches!(
            e,
            TransferEvent::Progress { resumed_bytes, .. } if *resumed_bytes != 0
        )));
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn a_200_to_a_ranged_request_counts_against_the_restart_budget_of_a_big_file() {
        let directory = fixture_directory("range_200_budget");
        let dest = directory.join("file.bin");
        let data = Arc::new(payload(5_000));
        let (part, meta) = part_files(&dest);
        std::fs::write(&part, &data[..3_000]).expect("seed part");
        std::fs::write(
            &meta,
            serde_json::to_vec(&PartMetadata {
                etag: Some(ETAG.into()),
                last_modified: None,
                total_bytes: 5_000,
            })
            .expect("encode meta"),
        )
        .expect("seed meta");
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                write_truncated(stream, &object_headers(), served.len(), &served[..1_000]);
            }
        });
        // Treat 1 000 bytes as "big" so the 5 000 byte fixture exercises the rule.
        let tuning = TransferTuning {
            large_file_bytes: 1_000,
            ..fast()
        };
        let (outcome, _) = run(&fixture.url("/file.bin"), &dest, &options(0, 5), &tuning).await;
        let error = outcome.expect_err("cut off after the forced restart");
        assert!(!error.retryable, "{}", error.message);
        assert_eq!(fixture.count("GET", "/file.bin"), 1, "no second restart");
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn validated_partial_download_resumes_and_reports_retained_bytes() {
        let directory = fixture_directory("resume");
        let dest = directory.join("fixture.bin");
        let (part, meta) = part_files(&dest);
        std::fs::write(&part, b"hel").expect("write retained partial payload");
        std::fs::write(
            &meta,
            serde_json::to_vec(&PartMetadata {
                etag: Some("\"fixture-v1\"".into()),
                last_modified: Some("Sat, 11 Jul 2026 21:00:00 GMT".into()),
                total_bytes: 5,
            })
            .expect("serialize resume metadata"),
        )
        .expect("write resume metadata");
        let fixture = Fixture::start(|request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else if request.range_start == Some(3)
                && request.if_range.as_deref() == Some("\"fixture-v1\"")
            {
                write_response(
                    stream,
                    "206 Partial Content",
                    "Content-Range: bytes 3-4/5\r\nETag: \"fixture-v1\"\r\nLast-Modified: Sat, 11 Jul 2026 21:00:00 GMT\r\n",
                    b"lo",
                );
            } else {
                write_response(stream, "400 Bad Request", "", b"expected a resume request");
            }
        });
        // Production progress interval: a tiny body gives exactly the start and the end event.
        let tuning = TransferTuning {
            progress_interval: Duration::from_millis(250),
            ..fast()
        };
        let (outcome, events) =
            run(&fixture.url("/fixture.bin"), &dest, &options(1024, 5), &tuning).await;
        let (bytes, head) = outcome.expect("resume validated partial payload");
        assert_eq!(bytes, 5);
        assert_eq!(head.content_length, Some(5));
        assert_eq!(std::fs::read(&dest).expect("read"), b"hello");
        assert!(!part.exists() && !meta.exists());
        let progress: Vec<(u64, u64, u64)> = events
            .iter()
            .filter_map(|e| match e {
                TransferEvent::Progress {
                    bytes_done,
                    total_bytes,
                    resumed_bytes,
                    ..
                } => Some((*bytes_done, *total_bytes, *resumed_bytes)),
                _ => None,
            })
            .collect();
        assert_eq!(progress, vec![(3, 5, 3), (5, 5, 3)]);
        assert_eq!(fixture.heads(), 0);
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn partial_without_a_saved_validator_is_discarded_not_resumed() {
        let directory = fixture_directory("no_validator_part");
        let dest = directory.join("file.bin");
        let (part, meta) = part_files(&dest);
        std::fs::write(&part, b"junk").expect("seed part");
        std::fs::write(
            &meta,
            serde_json::to_vec(&PartMetadata {
                etag: None,
                last_modified: None,
                total_bytes: 5_000,
            })
            .expect("encode meta"),
        )
        .expect("seed meta");
        let data = Arc::new(payload(5_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                serve_object(stream, request, &served);
            }
        });
        let (outcome, _) = run(&fixture.url("/file.bin"), &dest, &options(0, 5), &fast()).await;
        outcome.expect("fresh download");
        assert_eq!(std::fs::read(&dest).expect("read"), *data);
        assert_eq!(fixture.requests("GET", "/file.bin")[0].range_start, None);
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn announced_size_over_the_ceiling_fails_before_any_body() {
        let directory = fixture_directory("ceiling_early");
        let dest = directory.join("file.bin");
        let data = Arc::new(payload(10_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                serve_object(stream, request, &served);
            }
        });
        let (outcome, events) =
            run(&fixture.url("/file.bin"), &dest, &options(5_000, 5), &fast()).await;
        let error = outcome.expect_err("over the ceiling");
        assert_eq!(error.kind, TransferErrorKind::SizeCeiling);
        assert!(!error.retryable);
        assert_eq!(fixture.count("GET", "/file.bin"), 1);
        assert!(events.is_empty(), "no progress for a refused body");
        let (part, meta) = part_files(&dest);
        assert!(!dest.exists() && !part.exists() && !meta.exists());
        drop(fixture);
        cleanup(&directory);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn unknown_size_streams_with_total_zero_and_the_ceiling_still_applies() {
        let directory = fixture_directory("unknown_size");
        let data = Arc::new(payload(10_000));
        let served = data.clone();
        // No Content-Length: the body runs until the server closes the connection.
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                let _ = stream.write_all(b"HTTP/1.1 200 OK\r\nConnection: close\r\n\r\n");
                let _ = stream.write_all(&served);
                let _ = stream.flush();
                let _ = stream.shutdown(Shutdown::Both);
            }
        });

        let dest = directory.join("fits.bin");
        let (outcome, events) =
            run(&fixture.url("/x.bin"), &dest, &options(20_000, 5), &fast()).await;
        let (bytes, head) = outcome.expect("unknown-size download completes");
        assert_eq!(bytes, 10_000);
        assert_eq!(head.content_length, None, "no invented total");
        assert!(events.iter().all(|e| matches!(
            e,
            TransferEvent::Progress { total_bytes, .. } if *total_bytes == 0
        )));
        assert_eq!(std::fs::read(&dest).expect("read"), *data);

        let dest = directory.join("too_big.bin");
        let (outcome, _) = run(&fixture.url("/x.bin"), &dest, &options(5_000, 5), &fast()).await;
        let error = outcome.expect_err("ceiling enforced while streaming");
        assert_eq!(error.kind, TransferErrorKind::SizeCeiling);
        let (part, meta) = part_files(&dest);
        assert!(!dest.exists() && !part.exists() && !meta.exists());
        drop(fixture);
        cleanup(&directory);
    }

    #[test]
    fn disk_full_write_errors_become_a_plain_message_naming_the_volume() {
        #[cfg(unix)]
        let (error, path) = (
            std::io::Error::from_raw_os_error(28),
            Path::new("/data/genomics/file.bin.part"),
        );
        #[cfg(windows)]
        let (error, path) = (
            std::io::Error::from_raw_os_error(112),
            Path::new(r"D:\Genomics\file.bin.part"),
        );
        let failure = io_fail(&error, path, "write");
        assert_eq!(failure.error.kind, TransferErrorKind::DiskFull);
        assert!(!failure.error.retryable);
        #[cfg(unix)]
        assert!(failure.error.message.contains("/data/genomics"), "{}", failure.error.message);
        #[cfg(windows)]
        assert!(failure.error.message.contains("drive D:"), "{}", failure.error.message);
        assert!(!failure.error.message.contains("os error"));
        assert!(failure.detail.contains("write"), "technical detail stays in `detail`");

        let other = io_fail(&std::io::Error::from(std::io::ErrorKind::PermissionDenied), path, "open");
        assert_eq!(other.error.kind, TransferErrorKind::Other);
        assert!(!other.error.message.to_ascii_lowercase().contains("denied"));
    }

    #[test]
    fn part_metadata_json_format_is_unchanged() {
        let encoded = serde_json::to_value(PartMetadata {
            etag: Some("\"a\"".into()),
            last_modified: None,
            total_bytes: 9,
        })
        .expect("encode");
        let object = encoded.as_object().expect("object");
        let mut keys: Vec<&str> = object.keys().map(String::as_str).collect();
        keys.sort_unstable();
        assert_eq!(keys, ["etag", "last_modified", "total_bytes"]);
        // A file written by an older build still loads.
        let old = br#"{"etag":"\"a\"","last_modified":null,"total_bytes":9}"#;
        assert!(serde_json::from_slice::<PartMetadata>(old).is_ok());
    }

    #[test]
    fn the_shared_client_builds() {
        assert!(TRANSFER_CLIENT.is_ok());
    }

    #[tokio::test(flavor = "current_thread")]
    async fn wrapper_reports_progress_as_a_tuple_and_global_cancel_stops_it() {
        // The only test that touches the process-wide cancel flag; every other test passes its own.
        let directory = fixture_directory("wrapper");
        let data = Arc::new(payload(4_000));
        let served = data.clone();
        let fixture = Fixture::start(move |request, stream, _| {
            if request.path.ends_with(".md5") {
                write_response(stream, "404 Not Found", "", &[]);
            } else {
                serve_object(stream, request, &served);
            }
        });
        reset_download_cancel();
        let seen = Arc::new(Mutex::new(Vec::new()));
        let sink = seen.clone();
        let dest = directory.join("ok.bin");
        let (bytes, _) = download_to_path(&fixture.url("/ok.bin"), &dest, 0, move |done, total, resumed| {
            sink.lock().expect("lock").push((done, total, resumed));
        })
        .await
        .expect("wrapper download");
        assert_eq!(bytes, 4_000);
        assert_eq!(seen.lock().expect("lock").last(), Some(&(4_000, 4_000, 0)));

        request_download_cancel();
        assert!(download_cancelled());
        let dest = directory.join("stopped.bin");
        let message = download_to_path(&fixture.url("/stopped.bin"), &dest, 0, |_, _, _| {})
            .await
            .expect_err("cancelled before it starts");
        assert!(message.contains("stopped"), "{message}");
        assert_eq!(fixture.count("GET", "/stopped.bin"), 0);
        reset_download_cancel();
        assert!(!download_cancelled());
        drop(fixture);
        cleanup(&directory);
    }
}
