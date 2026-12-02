//! Signed marker-pack updates from GitHub, so pack corrections reach users without an app release.
//!
//! Flow (user-initiated, never automatic):
//! 1. `check_for_update` downloads `pack-bundle.json` and its `.sig` from the rolling `pack-channel`
//!    release and verifies the signature with the updater public key built into the app. Nothing
//!    is trusted before that check passes.
//! 2. The bundle must be compatible (supported schema, `min_app_version` not above this app,
//!    built from source at least as new as this app's own packs, `sequence` above the last applied one,
//!    so an old signed bundle cannot roll packs back).
//! 3. Every listed pack is downloaded, its SHA-256 and size checked against the signed manifest, the
//!    bundle id recomputed, and every pack parsed with the same strict types the engine uses. Any
//!    failure rejects the whole bundle; nothing is written.
//! 4. The verified bundle is held in memory and summarised (what each pack would change).
//! 5. `apply_staged_update` writes it through the same backup-and-atomic-write path as the start-up
//!    refresh (`pack_refresh::refresh_with`): unedited packs are replaced after a backup, edited packs
//!    are kept and flagged, `research_found` is never touched, and the applied bundle is recorded so a
//!    later start-up does not roll back to the older built-in copy.
//!
//! The only data sent is an HTTPS GET for public files; no genotype, profile or setting leaves the machine.

use crate::pack_bundle::{self, PackBundleInfo};
use crate::pack_refresh::{self, compare_versions, RemoteMark};
use crate::portable_update;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::Path;
use std::sync::{Mutex, OnceLock};

pub const CHANNEL_TAG: &str = "pack-channel";
const SUPPORTED_SCHEMA: u32 = 1;
const MAX_MANIFEST_BYTES: usize = 256 * 1024;
const MAX_FILE_BYTES: usize = 16 * 1024 * 1024;
const MAX_TOTAL_BYTES: usize = 64 * 1024 * 1024;
const MAX_FILES: usize = 64;

#[derive(Debug, Clone, Deserialize)]
struct BundleFile {
    name: String,
    sha256: String,
    bytes: u64,
}

#[derive(Debug, Clone, Deserialize)]
struct BundleManifest {
    schema_version: u32,
    bundle_id: String,
    app_version: String,
    min_app_version: String,
    #[serde(default)]
    sequence: u64,
    pack_count: usize,
    files: Vec<BundleFile>,
}

pub trait Fetcher {
    fn get(&self, url: &str, max_bytes: usize) -> Result<Vec<u8>, String>;
}

/// A fully verified bundle held in memory until the user applies or discards it.
#[derive(Debug, Clone)]
pub struct VerifiedBundle {
    manifest: BundleManifest,
    files: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct PackChange {
    pub id: String,
    pub label: String,
    /// `new`, `changed` or `unchanged`.
    pub change: String,
    pub markers_before: usize,
    pub markers_after: usize,
    pub added: usize,
    pub removed: usize,
    pub changed: usize,
    /// A few affected markers, for example `rs1801133 (MTHFR)`.
    pub examples: Vec<String>,
    /// False when the installed copy was edited, so applying would keep it.
    pub will_apply: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct UpdateCheck {
    /// `available`, `up_to_date`, `not_published` (no update has been published yet) or `not_applicable`.
    pub state: String,
    /// For `not_applicable`: `needs_newer_app`, `older_than_app` or `unsupported_schema`.
    pub reason: Option<String>,
    pub message: String,
    pub bundle_id: Option<String>,
    pub sequence: Option<u64>,
    pub changes: Vec<PackChange>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ApplyResult {
    pub replaced: Vec<String>,
    pub kept_edited: Vec<String>,
    pub manifest_merged: bool,
    pub bundle_id: String,
    pub pack_bundle: PackBundleInfo,
}

enum Outcome {
    Available(Box<VerifiedBundle>, Vec<PackChange>),
    Done(UpdateCheck),
}

static STAGED: OnceLock<Mutex<Option<VerifiedBundle>>> = OnceLock::new();

fn staged() -> &'static Mutex<Option<VerifiedBundle>> {
    STAGED.get_or_init(|| Mutex::new(None))
}

fn is_not_found(error: &str) -> bool {
    error.contains("HTTP 404") || error.starts_with("404 ")
}

fn is_pack_file_name(name: &str) -> bool {
    let stem = name.trim_end_matches(".json");
    name.ends_with(".json")
        && !stem.is_empty()
        && stem.len() <= 64
        && stem.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
}

/// Check the verified-and-validated files form a pack set the engine can load.
fn validate_files(manifest: &BundleManifest, files: &BTreeMap<String, String>) -> Result<(), String> {
    #[derive(Deserialize)]
    struct ManifestPack {
        id: String,
    }
    #[derive(Deserialize)]
    struct PackManifest {
        packs: Vec<ManifestPack>,
    }
    #[derive(Deserialize)]
    #[allow(dead_code)]
    struct StrictPack {
        name: String,
        markers: Vec<crate::report::MarkerDefinition>,
    }

    let manifest_text = files.get("manifest.json").ok_or("The bundle has no manifest.json.")?;
    let parsed: PackManifest =
        serde_json::from_str(manifest_text).map_err(|e| format!("manifest.json is not a valid manifest: {e}"))?;
    let mut listed: HashSet<String> = HashSet::new();
    for pack in &parsed.packs {
        let file = format!("{}.json", pack.id);
        if !is_pack_file_name(&file) || !listed.insert(file.clone()) {
            return Err(format!("manifest.json lists an invalid or duplicate pack id '{}'.", pack.id));
        }
    }
    for (name, content) in files {
        if name == "manifest.json" {
            continue;
        }
        if !listed.contains(name) {
            return Err(format!("The bundle contains '{name}', which manifest.json does not list."));
        }
        crate::db::validate_pack_json(content).map_err(|e| format!("{name}: {e}"))?;
        serde_json::from_str::<StrictPack>(content).map_err(|e| format!("{name} does not load: {e}"))?;
    }
    for name in &listed {
        // Packs the user owns (research_found) are never shipped in a bundle and never required.
        if !files.contains_key(name) && !pack_bundle::is_user_owned_file(name) {
            return Err(format!("manifest.json lists '{name}' but the bundle does not include it."));
        }
    }
    if manifest.pack_count != files.len() {
        return Err("pack_count does not match the files in the bundle.".to_string());
    }
    Ok(())
}

fn marker_map(content: &str) -> BTreeMap<String, serde_json::Value> {
    let mut map = BTreeMap::new();
    if let Some(markers) = serde_json::from_str::<serde_json::Value>(content)
        .ok()
        .and_then(|value| value.get("markers").and_then(|m| m.as_array()).cloned())
    {
        for marker in markers {
            let rsid = marker.get("rsid").and_then(|v| v.as_str()).unwrap_or_default();
            let allele = marker.get("effect_allele").and_then(|v| v.as_str()).unwrap_or_default();
            let variant = marker.get("variant_name").and_then(|v| v.as_str()).unwrap_or_default();
            map.insert(format!("{rsid}|{allele}|{variant}"), marker);
        }
    }
    map
}

fn describe_changes(
    bundle: &BTreeMap<String, String>,
    packs_dir: &Path,
    embedded: &[(&str, &str)],
    shipped: &HashMap<String, HashSet<String>>,
) -> Vec<PackChange> {
    let labels: HashMap<String, String> = bundle
        .get("manifest.json")
        .and_then(|text| serde_json::from_str::<serde_json::Value>(text).ok())
        .and_then(|value| value.get("packs").and_then(|p| p.as_array()).cloned())
        .unwrap_or_default()
        .into_iter()
        .filter_map(|pack| {
            let id = pack.get("id")?.as_str()?.to_string();
            let label = pack.get("label").and_then(|l| l.as_str()).unwrap_or(&id).to_string();
            Some((id, label))
        })
        .collect();
    let mut changes = Vec::new();
    for (name, content) in bundle {
        if name == "manifest.json" || pack_bundle::is_user_owned_file(name) {
            continue;
        }
        let id = name.trim_end_matches(".json").to_string();
        let installed = std::fs::read_to_string(packs_dir.join(name)).ok();
        let after = marker_map(content);
        let before = installed.as_deref().map(marker_map).unwrap_or_default();
        let (mut added, mut removed, mut changed) = (0usize, 0usize, 0usize);
        let mut examples: Vec<String> = Vec::new();
        let label_of = |key: &str, map: &BTreeMap<String, serde_json::Value>| {
            let marker = &map[key];
            format!(
                "{} ({})",
                marker.get("rsid").and_then(|v| v.as_str()).unwrap_or("?"),
                marker.get("gene").and_then(|v| v.as_str()).unwrap_or("?")
            )
        };
        for (key, marker) in &after {
            match before.get(key) {
                None => {
                    added += 1;
                    if examples.len() < 5 {
                        examples.push(format!("new: {}", label_of(key, &after)));
                    }
                }
                Some(old) if old != marker => {
                    changed += 1;
                    if examples.len() < 5 {
                        examples.push(format!("updated: {}", label_of(key, &after)));
                    }
                }
                _ => {}
            }
        }
        for key in before.keys().filter(|key| !after.contains_key(*key)) {
            removed += 1;
            if examples.len() < 5 {
                examples.push(format!("removed: {}", label_of(key, &before)));
            }
        }
        let same_text = installed
            .as_deref()
            .is_some_and(|text| pack_bundle::normalized_sha256(text) == pack_bundle::normalized_sha256(content));
        let change = if installed.is_none() {
            "new"
        } else if same_text {
            "unchanged"
        } else {
            "changed"
        };
        let will_apply = match installed.as_deref() {
            None => true,
            Some(_) if same_text => true,
            Some(text) => pack_refresh::is_untouched_with(packs_dir, name, text, embedded, shipped),
        };
        changes.push(PackChange {
            label: labels.get(&id).cloned().unwrap_or_else(|| id.clone()),
            id,
            change: change.to_string(),
            markers_before: before.len(),
            markers_after: after.len(),
            added,
            removed,
            changed,
            examples,
            will_apply,
        });
    }
    changes
}

fn not_applicable(reason: &str, message: &str, manifest: &BundleManifest) -> Outcome {
    Outcome::Done(UpdateCheck {
        state: "not_applicable".to_string(),
        reason: Some(reason.to_string()),
        message: message.to_string(),
        bundle_id: Some(manifest.bundle_id.clone()),
        sequence: Some(manifest.sequence),
        changes: Vec::new(),
    })
}

type Verify<'a> = &'a dyn Fn(&[u8], &str) -> Result<(), String>;

/// Everything `check` needs, explicit so tests can stand in for the network and the filesystem.
struct Context<'a> {
    fetcher: &'a dyn Fetcher,
    base_url: &'a str,
    verify: Verify<'a>,
    current_app_version: &'a str,
    last_applied_sequence: Option<u64>,
    packs_dir: &'a Path,
    embedded: &'a [(&'a str, &'a str)],
    shipped: &'a HashMap<String, HashSet<String>>,
}

fn check_with(ctx: &Context) -> Result<Outcome, String> {
    let manifest_url = format!("{}/pack-bundle.json", ctx.base_url.trim_end_matches('/'));
    let manifest_bytes = match ctx.fetcher.get(&manifest_url, MAX_MANIFEST_BYTES) {
        Ok(bytes) => bytes,
        // The channel release does not exist (or has no bundle) until a maintainer publishes one. That is not a
        // failure on the user's side, so say so instead of showing a network error.
        Err(error) if is_not_found(&error) => {
            return Ok(Outcome::Done(UpdateCheck {
                state: "not_published".to_string(),
                reason: None,
                message: "No marker-pack update has been published yet. Your packs match this version of the app."
                    .to_string(),
                bundle_id: None,
                sequence: None,
                changes: Vec::new(),
            }));
        }
        Err(error) => return Err(error),
    };
    let signature = ctx
        .fetcher
        .get(&format!("{manifest_url}.sig"), 16 * 1024)
        .map(|bytes| String::from_utf8_lossy(&bytes).to_string())?;
    // Nothing in the manifest is read, let alone trusted, before the signature checks out.
    (ctx.verify)(&manifest_bytes, &signature)?;
    let manifest: BundleManifest = serde_json::from_slice(&manifest_bytes)
        .map_err(|e| format!("The signed pack manifest is malformed: {e}"))?;

    if manifest.schema_version != SUPPORTED_SCHEMA {
        return Ok(not_applicable(
            "unsupported_schema",
            "This pack update uses a newer format than this app understands. Update the app to receive it.",
            &manifest,
        ));
    }
    if compare_versions(&manifest.min_app_version, ctx.current_app_version) == std::cmp::Ordering::Greater {
        return Ok(not_applicable(
            "needs_newer_app",
            &format!(
                "This pack update needs Genomics Caddy {} or newer. Update the app to receive it.",
                manifest.min_app_version
            ),
            &manifest,
        ));
    }
    if compare_versions(&manifest.app_version, ctx.current_app_version) == std::cmp::Ordering::Less {
        return Ok(not_applicable(
            "older_than_app",
            "The published pack update is older than the packs already built into this app.",
            &manifest,
        ));
    }
    if ctx.last_applied_sequence.is_some_and(|last| manifest.sequence <= last) {
        return Ok(Outcome::Done(UpdateCheck {
            state: "up_to_date".to_string(),
            reason: None,
            message: "Your marker packs are up to date.".to_string(),
            bundle_id: Some(manifest.bundle_id.clone()),
            sequence: Some(manifest.sequence),
            changes: Vec::new(),
        }));
    }

    if manifest.files.is_empty() || manifest.files.len() > MAX_FILES {
        return Err("The pack manifest lists an unreasonable number of files.".to_string());
    }
    let mut total = 0usize;
    let mut files: BTreeMap<String, String> = BTreeMap::new();
    for file in &manifest.files {
        if file.name != "manifest.json" && !is_pack_file_name(&file.name) {
            return Err(format!("The pack manifest lists an unsafe file name '{}'.", file.name));
        }
        if files.contains_key(&file.name) {
            return Err(format!("The pack manifest lists '{}' twice.", file.name));
        }
        let limit = (file.bytes as usize).saturating_add(1024).min(MAX_FILE_BYTES);
        let bytes = ctx
            .fetcher
            .get(&format!("{}/{}", ctx.base_url.trim_end_matches('/'), file.name), limit)?;
        total += bytes.len();
        if total > MAX_TOTAL_BYTES {
            return Err("The pack update is larger than allowed.".to_string());
        }
        let text = String::from_utf8(bytes).map_err(|_| format!("{} is not valid UTF-8 text.", file.name))?;
        if pack_bundle::normalized_sha256(&text) != file.sha256.to_ascii_lowercase() {
            return Err(format!("{} does not match the signed manifest (hash mismatch); update rejected.", file.name));
        }
        files.insert(file.name.clone(), text);
    }
    let hashes: Vec<(String, String)> = manifest
        .files
        .iter()
        .map(|file| (file.name.clone(), file.sha256.to_ascii_lowercase()))
        .collect();
    if pack_bundle::bundle_id(&hashes) != manifest.bundle_id {
        return Err("The bundle id does not match its files; update rejected.".to_string());
    }
    validate_files(&manifest, &files)?;

    let changes = describe_changes(&files, ctx.packs_dir, ctx.embedded, ctx.shipped);
    let manifest_changes = files
        .get("manifest.json")
        .zip(std::fs::read_to_string(ctx.packs_dir.join("manifest.json")).ok())
        .is_some_and(|(new, old)| pack_bundle::normalized_sha256(new) != pack_bundle::normalized_sha256(&old));
    if changes.iter().all(|change| change.change == "unchanged") && !manifest_changes {
        return Ok(Outcome::Done(UpdateCheck {
            state: "up_to_date".to_string(),
            reason: None,
            message: "Your marker packs already match the published update.".to_string(),
            bundle_id: Some(manifest.bundle_id.clone()),
            sequence: Some(manifest.sequence),
            changes: Vec::new(),
        }));
    }
    Ok(Outcome::Available(Box::new(VerifiedBundle { manifest, files }), changes))
}

// --- Network ---------------------------------------------------------------------------------

struct ReqwestFetcher;

fn host_allowed(host: &str) -> bool {
    host == "github.com"
        || host.ends_with(".github.com")
        || host.ends_with(".githubusercontent.com")
}

impl Fetcher for ReqwestFetcher {
    fn get(&self, url: &str, max_bytes: usize) -> Result<Vec<u8>, String> {
        use std::io::Read;
        let parsed = url::Url::parse(url).map_err(|e| format!("bad update URL: {e}"))?;
        if parsed.scheme() != "https" || !parsed.host_str().is_some_and(host_allowed) {
            return Err("Pack updates are only fetched over HTTPS from GitHub.".to_string());
        }
        let client = reqwest::blocking::Client::builder()
            .user_agent("GenomicsCaddy-pack-updater")
            .timeout(std::time::Duration::from_secs(60))
            .redirect(reqwest::redirect::Policy::custom(|attempt| {
                let allowed = attempt.previous().len() < 6
                    && attempt.url().scheme() == "https"
                    && attempt.url().host_str().is_some_and(host_allowed);
                if allowed { attempt.follow() } else { attempt.error("redirect left GitHub or downgraded to HTTP") }
            }))
            .build()
            .map_err(|e| format!("HTTP client: {e}"))?;
        let response = client.get(url).send().map_err(|e| format!("Could not reach GitHub: {e}"))?;
        if !response.status().is_success() {
            return Err(format!("GitHub returned HTTP {} for a pack update file.", response.status()));
        }
        if response.content_length().is_some_and(|length| length as usize > max_bytes) {
            return Err("A pack update file is larger than allowed.".to_string());
        }
        let mut body = Vec::new();
        response
            .take(max_bytes as u64 + 1)
            .read_to_end(&mut body)
            .map_err(|e| format!("Download failed: {e}"))?;
        if body.len() > max_bytes {
            return Err("A pack update file is larger than allowed.".to_string());
        }
        Ok(body)
    }
}

fn channel_base_url() -> Result<String, String> {
    Ok(format!(
        "{}/releases/download/{CHANNEL_TAG}",
        portable_update::github_download_origin()?
    ))
}

fn last_applied_sequence(data_dir: &Path) -> Option<u64> {
    pack_refresh::remote_mark(data_dir).map(|mark| mark.sequence)
}

/// Download, verify and validate the published bundle, keep it in memory, and describe the changes.
pub fn check_for_update(data_dir: &Path) -> Result<UpdateCheck, String> {
    let packs_dir = data_dir.join("marker-packs");
    let pubkey = portable_update::updater_pubkey()?;
    let base = channel_base_url()?;
    let shipped = pack_refresh::shipped_hashes_for_checks();
    let verify = |bytes: &[u8], signature: &str| {
        portable_update::verify_minisign(bytes, signature, &pubkey, "marker-pack bundle")
    };
    let ctx = Context {
        fetcher: &ReqwestFetcher,
        base_url: &base,
        verify: &verify,
        current_app_version: env!("CARGO_PKG_VERSION"),
        last_applied_sequence: last_applied_sequence(data_dir),
        packs_dir: &packs_dir,
        embedded: crate::db::EMBEDDED_PACK_FILES,
        shipped: &shipped,
    };
    match check_with(&ctx) {
        Ok(Outcome::Available(bundle, changes)) => {
            let result = UpdateCheck {
                state: "available".to_string(),
                reason: None,
                message: format!(
                    "A marker-pack update is available ({} pack(s) change).",
                    changes.iter().filter(|c| c.change != "unchanged").count()
                ),
                bundle_id: Some(bundle.manifest.bundle_id.clone()),
                sequence: Some(bundle.manifest.sequence),
                changes,
            };
            if let Ok(mut guard) = staged().lock() {
                *guard = Some(*bundle);
            }
            Ok(result)
        }
        Ok(Outcome::Done(result)) => {
            if let Ok(mut guard) = staged().lock() {
                *guard = None;
            }
            Ok(result)
        }
        Err(error) => {
            if let Ok(mut guard) = staged().lock() {
                *guard = None;
            }
            crate::app_log::log("PACK_UPDATE", &format!("update rejected: {error}"));
            Err(error)
        }
    }
}

/// Apply the bundle verified by the last `check_for_update`.
pub fn apply_staged_update(data_dir: &Path) -> Result<ApplyResult, String> {
    let bundle = staged()
        .lock()
        .map_err(|_| "Pack update state is unavailable.".to_string())?
        .clone()
        .ok_or("There is no verified pack update to apply. Check for updates first.")?;
    let result = apply_bundle(&bundle, data_dir, env!("CARGO_PKG_VERSION"))?;
    if let Ok(mut guard) = staged().lock() {
        *guard = None;
    }
    Ok(result)
}

fn apply_bundle(bundle: &VerifiedBundle, data_dir: &Path, app_version: &str) -> Result<ApplyResult, String> {
    if last_applied_sequence(data_dir).is_some_and(|last| bundle.manifest.sequence <= last) {
        return Err("This pack update was already applied or has been superseded.".to_string());
    }
    let packs_dir = data_dir.join("marker-packs");
    let source: Vec<(&str, &str)> = bundle
        .files
        .iter()
        .filter(|(name, _)| !pack_bundle::is_user_owned_file(name))
        .map(|(name, content)| (name.as_str(), content.as_str()))
        .collect();
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or(0);
    let report = pack_refresh::refresh_with(
        &packs_dir,
        &source,
        &pack_refresh::shipped_hashes_for_checks(),
        app_version,
        now,
        Some(RemoteMark {
            bundle_id: bundle.manifest.bundle_id.clone(),
            app_version: bundle.manifest.app_version.clone(),
            sequence: bundle.manifest.sequence,
        }),
    )?;
    crate::db::clear_marker_packs_registry();
    crate::app_log::log(
        "PACK_UPDATE",
        &format!(
            "applied bundle {} (sequence {}): replaced {:?}, kept edited {:?}",
            bundle.manifest.bundle_id, bundle.manifest.sequence, report.replaced, report.kept_modified
        ),
    );
    Ok(ApplyResult {
        replaced: report.replaced,
        kept_edited: report.kept_modified,
        manifest_merged: report.manifest_merged,
        bundle_id: bundle.manifest.bundle_id.clone(),
        pack_bundle: pack_bundle::pack_bundle_info(Some(data_dir)),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::path::PathBuf;

    const FX_PUBKEY: &str = include_str!("../testdata/pack_update/test-public-key.pub");
    const FX_MANIFEST: &str = include_str!("../testdata/pack_update/bundle/pack-bundle.json");
    const FX_SIG: &str = include_str!("../testdata/pack_update/bundle/pack-bundle.json.sig");
    const FX_PACK_MANIFEST: &str = include_str!("../testdata/pack_update/bundle/manifest.json");
    const FX_CORE: &str = include_str!("../testdata/pack_update/bundle/core.json");
    const BASE: &str = "https://github.com/example/repo/releases/download/pack-channel";

    struct Mem(HashMap<String, Vec<u8>>);
    impl Fetcher for Mem {
        fn get(&self, url: &str, max_bytes: usize) -> Result<Vec<u8>, String> {
            let body = self.0.get(url).ok_or_else(|| format!("404 {url}"))?;
            if body.len() > max_bytes {
                return Err("too large".to_string());
            }
            Ok(body.clone())
        }
    }

    fn dir(name: &str) -> PathBuf {
        let path = std::env::temp_dir().join(format!("pack-update-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(path.join("marker-packs")).unwrap();
        path
    }

    fn fixture_fetcher() -> Mem {
        let mut map = HashMap::new();
        map.insert(format!("{BASE}/pack-bundle.json"), FX_MANIFEST.as_bytes().to_vec());
        map.insert(format!("{BASE}/pack-bundle.json.sig"), FX_SIG.as_bytes().to_vec());
        map.insert(format!("{BASE}/manifest.json"), FX_PACK_MANIFEST.as_bytes().to_vec());
        map.insert(format!("{BASE}/core.json"), FX_CORE.as_bytes().to_vec());
        Mem(map)
    }

    fn real_verify(bytes: &[u8], sig: &str) -> Result<(), String> {
        portable_update::verify_minisign(bytes, sig, FX_PUBKEY.trim(), "marker-pack bundle")
    }

    fn run(
        fetcher: &dyn Fetcher,
        verify: Verify,
        app_version: &str,
        last: Option<u64>,
        packs_dir: &Path,
    ) -> Result<Outcome, String> {
        let shipped = HashMap::new();
        let embedded: Vec<(&str, &str)> = Vec::new();
        check_with(&Context {
            fetcher,
            base_url: BASE,
            verify,
            current_app_version: app_version,
            last_applied_sequence: last,
            packs_dir,
            embedded: &embedded,
            shipped: &shipped,
        })
    }

    #[test]
    fn a_correctly_signed_bundle_is_accepted_and_described() {
        let data = dir("ok");
        let packs = data.join("marker-packs");
        fs::write(packs.join("core.json"), r#"{"name":"old core","markers":[]}"#).unwrap();
        let outcome = run(&fixture_fetcher(), &real_verify, "0.2.12", None, &packs).unwrap();
        let Outcome::Available(bundle, changes) = outcome else { panic!("expected an available update") };
        assert_eq!(bundle.manifest.sequence, 5);
        assert_eq!(changes.len(), 1);
        assert_eq!(changes[0].id, "core");
        assert_eq!(changes[0].change, "changed");
        assert_eq!(changes[0].added, 1);
        assert_eq!(changes[0].markers_after, 1);
        assert!(changes[0].examples[0].starts_with("new: rs"));
    }

    #[test]
    fn rejects_a_tampered_manifest_a_wrong_key_and_a_missing_signature() {
        let data = dir("sig");
        let packs = data.join("marker-packs");
        let mut tampered = fixture_fetcher();
        let altered = FX_MANIFEST.replace("\"sequence\": 5", "\"sequence\": 6");
        assert_ne!(altered, FX_MANIFEST);
        tampered.0.insert(format!("{BASE}/pack-bundle.json"), altered.into_bytes());
        let error = run(&tampered, &real_verify, "0.2.12", None, &packs).err().expect("tampered manifest must fail");
        assert!(error.contains("signature"), "{error}");

        // A different (valid) key must not verify the bundle.
        let other_key = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDQ3Q0M4MUU1OUE3Mjc5ODEKUldTQmVYS2E1WUhNUjhGbmRPQkJKNHdTVWZ1dno5ekk0NHZXSWNzVEtNUGRadjhnNS9XUDMyR3QK";
        let wrong = |bytes: &[u8], sig: &str| portable_update::verify_minisign(bytes, sig, other_key, "marker-pack bundle");
        assert!(run(&fixture_fetcher(), &wrong, "0.2.12", None, &packs).is_err());

        let mut unsigned = fixture_fetcher();
        unsigned.0.remove(&format!("{BASE}/pack-bundle.json.sig"));
        assert!(run(&unsigned, &real_verify, "0.2.12", None, &packs).is_err());
    }

    #[test]
    fn rejects_a_pack_file_that_does_not_match_the_signed_hash() {
        let data = dir("hash");
        let packs = data.join("marker-packs");
        let mut swapped = fixture_fetcher();
        swapped.0.insert(format!("{BASE}/core.json"), FX_CORE.replace("Fixture core", "Evil core").into_bytes());
        let error = run(&swapped, &real_verify, "0.2.12", None, &packs).err().expect("hash mismatch must fail");
        assert!(error.contains("hash mismatch"), "{error}");
    }

    #[test]
    fn rollback_and_version_rules() {
        let data = dir("rules");
        let packs = data.join("marker-packs");
        // Already applied this sequence (or newer): nothing to do.
        let Outcome::Done(done) = run(&fixture_fetcher(), &real_verify, "0.2.12", Some(5), &packs).unwrap() else { panic!() };
        assert_eq!(done.state, "up_to_date");
        let Outcome::Done(older) = run(&fixture_fetcher(), &real_verify, "0.2.12", Some(9), &packs).unwrap() else { panic!() };
        assert_eq!(older.state, "up_to_date");
        // The bundle was built from source older than this app's own packs: never applied.
        let Outcome::Done(stale) = run(&fixture_fetcher(), &real_verify, "100.0.0", None, &packs).unwrap() else { panic!() };
        assert_eq!(stale.reason.as_deref(), Some("older_than_app"));
    }

    // The next tests craft manifests the test key could not sign, so signature checking is skipped:
    // they exercise the rules that apply after a signature has already passed.
    fn unsigned_ok(_: &[u8], _: &str) -> Result<(), String> {
        Ok(())
    }

    fn crafted(files: &[(&str, &str)], app: &str, min: &str, seq: u64, id_override: Option<&str>) -> Mem {
        let listed: Vec<serde_json::Value> = files
            .iter()
            .map(|(name, text)| {
                serde_json::json!({"name": name, "sha256": pack_bundle::normalized_sha256(text), "bytes": text.len()})
            })
            .collect();
        let hashes: Vec<(String, String)> = files
            .iter()
            .map(|(name, text)| ((*name).to_string(), pack_bundle::normalized_sha256(text)))
            .collect();
        let manifest = serde_json::json!({
            "schema_version": 1,
            "bundle_id": id_override.map(str::to_string).unwrap_or_else(|| pack_bundle::bundle_id(&hashes)),
            "app_version": app, "min_app_version": min, "sequence": seq,
            "pack_count": files.len(), "files": listed,
        });
        let mut map = HashMap::new();
        map.insert(format!("{BASE}/pack-bundle.json"), manifest.to_string().into_bytes());
        map.insert(format!("{BASE}/pack-bundle.json.sig"), b"unused".to_vec());
        for (name, text) in files {
            map.insert(format!("{BASE}/{name}"), text.as_bytes().to_vec());
        }
        Mem(map)
    }

    #[test]
    fn a_bundle_for_a_newer_app_is_reported_not_applied() {
        let data = dir("minapp");
        let fetcher = crafted(&[("manifest.json", FX_PACK_MANIFEST), ("core.json", FX_CORE)], "99.0.0", "99.0.0", 5, None);
        let Outcome::Done(result) = run(&fetcher, &unsigned_ok, "0.2.12", None, &data.join("marker-packs")).unwrap() else { panic!() };
        assert_eq!(result.state, "not_applicable");
        assert_eq!(result.reason.as_deref(), Some("needs_newer_app"));
    }

    #[test]
    fn rejects_unsafe_names_unlisted_files_wrong_ids_and_invalid_packs() {
        let data = dir("invalid");
        let packs = data.join("marker-packs");
        let bad_name = crafted(&[("manifest.json", FX_PACK_MANIFEST), ("../core.json", FX_CORE)], "99.0.0", "0.0.1", 5, None);
        assert!(run(&bad_name, &unsigned_ok, "0.2.12", None, &packs).err().unwrap().contains("unsafe file name"));

        let unlisted = crafted(&[("manifest.json", FX_PACK_MANIFEST), ("core.json", FX_CORE), ("extra.json", FX_CORE)], "99.0.0", "0.0.1", 5, None);
        assert!(run(&unlisted, &unsigned_ok, "0.2.12", None, &packs).err().unwrap().contains("does not list"));

        let wrong_id = crafted(&[("manifest.json", FX_PACK_MANIFEST), ("core.json", FX_CORE)], "99.0.0", "0.0.1", 5, Some("0000000000000000"));
        assert!(run(&wrong_id, &unsigned_ok, "0.2.12", None, &packs).err().unwrap().contains("bundle id"));

        // A marker with a field the engine does not know must stop the whole update.
        let unknown_field = FX_CORE.replacen("\"rsid\"", "\"surprise_field\": 1,\n      \"rsid\"", 1);
        assert_ne!(unknown_field, FX_CORE);
        let strict = crafted(&[("manifest.json", FX_PACK_MANIFEST), ("core.json", &unknown_field)], "99.0.0", "0.0.1", 5, None);
        assert!(run(&strict, &unsigned_ok, "0.2.12", None, &packs).err().unwrap().contains("does not load"));

        let missing = crafted(&[("manifest.json", FX_PACK_MANIFEST)], "99.0.0", "0.0.1", 5, None);
        assert!(run(&missing, &unsigned_ok, "0.2.12", None, &packs).err().unwrap().contains("does not include"));
    }

    #[test]
    fn reports_an_identical_pack_set_as_up_to_date() {
        let data = dir("same");
        let packs = data.join("marker-packs");
        fs::write(packs.join("manifest.json"), FX_PACK_MANIFEST).unwrap();
        fs::write(packs.join("core.json"), FX_CORE).unwrap();
        let Outcome::Done(done) = run(&fixture_fetcher(), &real_verify, "0.2.12", None, &packs).unwrap() else { panic!() };
        assert_eq!(done.state, "up_to_date");
    }

    #[test]
    fn applying_replaces_an_unedited_pack_after_a_backup_and_records_the_bundle() {
        let data = dir("apply");
        let packs = data.join("marker-packs");
        // An installed pack the app wrote earlier and the user never edited.
        let old = r#"{"name":"old core","markers":[]}"#;
        fs::write(packs.join("core.json"), old).unwrap();
        fs::write(packs.join("manifest.json"), r#"{"packs":[{"id":"core"}]}"#).unwrap();
        let seed = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", old)];
        pack_refresh::refresh_with(&packs, &seed, &HashMap::new(), "0.2.12", 1, None).unwrap();

        let shipped = HashMap::new();
        let Outcome::Available(bundle, changes) = check_with(&Context {
            fetcher: &fixture_fetcher(),
            base_url: BASE,
            verify: &real_verify,
            current_app_version: "0.2.12",
            last_applied_sequence: None,
            packs_dir: &packs,
            embedded: &seed,
            shipped: &shipped,
        })
        .unwrap() else { panic!() };
        assert!(changes[0].will_apply);

        let applied = apply_bundle(&bundle, &data, "0.2.12").unwrap();
        assert_eq!(applied.replaced, vec!["core.json".to_string()]);
        assert!(applied.kept_edited.is_empty());
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), FX_CORE);
        // The old copy was backed up, and the same bundle cannot be applied twice.
        assert_eq!(pack_refresh::list_backups(&data).len(), 1);
        assert!(apply_bundle(&bundle, &data, "0.2.12").unwrap_err().contains("already applied"));
    }

    #[test]
    fn applying_keeps_a_pack_the_user_edited() {
        let data = dir("edited");
        let packs = data.join("marker-packs");
        let seed = vec![("manifest.json", r#"{"packs":[{"id":"core"}]}"#), ("core.json", r#"{"name":"core","markers":[]}"#)];
        pack_refresh::refresh_with(&packs, &seed, &HashMap::new(), "0.2.12", 1, None).unwrap();
        fs::write(packs.join("core.json"), r#"{"name":"my edit","markers":[]}"#).unwrap();

        let shipped = HashMap::new();
        let Outcome::Available(bundle, changes) = check_with(&Context {
            fetcher: &fixture_fetcher(),
            base_url: BASE,
            verify: &real_verify,
            current_app_version: "0.2.12",
            last_applied_sequence: None,
            packs_dir: &packs,
            embedded: &seed,
            shipped: &shipped,
        })
        .unwrap() else { panic!() };
        assert!(!changes[0].will_apply, "an edited pack must be flagged as kept before applying");
        let applied = apply_bundle(&bundle, &data, "0.2.12").unwrap();
        assert_eq!(applied.kept_edited, vec!["core.json".to_string()]);
        assert_eq!(fs::read_to_string(packs.join("core.json")).unwrap(), r#"{"name":"my edit","markers":[]}"#);
    }

    #[test]
    fn an_unpublished_channel_is_reported_as_not_published_not_as_an_error() {
        let data = dir("unpublished");
        let packs = data.join("marker-packs");
        let nothing = Mem(HashMap::new());
        let Outcome::Done(result) = run(&nothing, &real_verify, "0.2.12", None, &packs).unwrap() else { panic!() };
        assert_eq!(result.state, "not_published");
        assert!(result.message.contains("No marker-pack update has been published yet"));
        // Any other failure is still an error.
        let mut broken = HashMap::new();
        broken.insert(format!("{BASE}/pack-bundle.json"), b"{}".to_vec());
        assert!(run(&Mem(broken), &real_verify, "0.2.12", None, &packs).is_err());
    }

    #[test]
    fn only_github_over_https_is_fetched() {
        let fetcher = ReqwestFetcher;
        assert!(fetcher.get("http://github.com/x", 10).unwrap_err().contains("HTTPS"));
        assert!(fetcher.get("https://example.com/x", 10).unwrap_err().contains("HTTPS"));
        assert!(host_allowed("objects.githubusercontent.com"));
        assert!(!host_allowed("github.com.evil.example"));
        assert!(!host_allowed("notgithub.com"));
    }
}
