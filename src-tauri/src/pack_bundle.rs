//! Identity of the marker packs a report was produced with.
//!
//! Every report names the pack bundle it used (`pack_bundle`), so an interpretation can be
//! reproduced and a stale or edited pack is visible instead of silent. The algorithm matches
//! `scripts/lib/pack_bundle.mjs`; both test the same golden vectors. This module only reads:
//! it never rewrites, replaces or downloads a pack.

use crate::db;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::path::Path;

pub const BUNDLE_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct PackBundleInfo {
    pub schema_version: u32,
    /// Hash of the packs actually in use (the installed copies when present, else the built-in ones).
    pub bundle_id: String,
    /// Hash of the packs compiled into this app version.
    pub app_bundle_id: String,
    /// `matches_app` or `differs_from_app`.
    pub status: String,
    pub pack_count: usize,
    /// Pack files whose installed content differs from, or is absent from, this app's built-in set.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub differing_packs: Vec<String>,
}

/// SHA-256 of the text after CRLF is normalised to LF, as lowercase hex.
pub fn normalized_sha256(text: &str) -> String {
    let normalized = text.replace("\r\n", "\n");
    hex::encode(Sha256::digest(normalized.as_bytes()))
}

/// First 16 hex characters of the bundle hash over `(file name, file sha256)` pairs.
pub fn bundle_id(files: &[(String, String)]) -> String {
    let mut sorted: Vec<&(String, String)> = files.iter().collect();
    sorted.sort_by(|a, b| a.0.cmp(&b.0));
    let mut hasher = Sha256::new();
    hasher.update(format!("genomics-caddy-pack-bundle-v{BUNDLE_SCHEMA_VERSION}\n").as_bytes());
    for (name, sha) in sorted {
        hasher.update(format!("{name}\n{sha}\n").as_bytes());
    }
    hex::encode(hasher.finalize())[..16].to_string()
}

fn pack_file_names(manifest: &str) -> Vec<String> {
    #[derive(Deserialize)]
    struct Pack {
        id: String,
    }
    #[derive(Deserialize)]
    struct Manifest {
        packs: Vec<Pack>,
    }
    let mut names = vec!["manifest.json".to_string()];
    if let Ok(parsed) = serde_json::from_str::<Manifest>(manifest) {
        names.extend(parsed.packs.into_iter().map(|pack| format!("{}.json", pack.id)));
    }
    names
}

fn embedded_content(name: &str) -> Option<&'static str> {
    db::EMBEDDED_PACK_FILES
        .iter()
        .find(|(file, _)| *file == name)
        .map(|(_, content)| *content)
}

/// Hash `files` (name to content) into `(name, sha256)` pairs.
fn hash_files(files: &BTreeMap<String, String>) -> Vec<(String, String)> {
    files
        .iter()
        .map(|(name, content)| (name.clone(), normalized_sha256(content)))
        .collect()
}

/// Compare the installed packs with the built-in set. `installed` yields content by pack id for
/// the effective (installed-or-built-in) copy; pass the loader the report path already uses.
pub fn describe(
    installed_manifest: &str,
    installed_pack: impl Fn(&str) -> Option<String>,
) -> PackBundleInfo {
    let embedded_manifest = embedded_content("manifest.json").unwrap_or_default();

    let mut embedded: BTreeMap<String, String> = BTreeMap::new();
    for name in pack_file_names(embedded_manifest) {
        if let Some(content) = embedded_content(&name) {
            embedded.insert(name, content.to_string());
        }
    }

    let mut effective: BTreeMap<String, String> = BTreeMap::new();
    effective.insert("manifest.json".to_string(), installed_manifest.to_string());
    for name in pack_file_names(installed_manifest).into_iter().skip(1) {
        let id = name.trim_end_matches(".json");
        // A pack the installed manifest lists but that cannot be read falls back to the built-in copy,
        // which is also what the registry serves, so the id reflects what the engine really used.
        if let Some(content) = installed_pack(id).or_else(|| embedded_content(&name).map(str::to_string)) {
            effective.insert(name, content);
        }
    }

    let embedded_hashes = hash_files(&embedded);
    let effective_hashes = hash_files(&effective);
    let app_bundle_id = bundle_id(&embedded_hashes);
    let bundle_id = bundle_id(&effective_hashes);

    let embedded_by_name: BTreeMap<&str, &str> = embedded_hashes
        .iter()
        .map(|(name, sha)| (name.as_str(), sha.as_str()))
        .collect();
    let mut differing: Vec<String> = effective_hashes
        .iter()
        .filter(|(name, sha)| embedded_by_name.get(name.as_str()) != Some(&sha.as_str()))
        .map(|(name, _)| name.clone())
        .collect();
    differing.extend(
        embedded_hashes
            .iter()
            .filter(|(name, _)| !effective.contains_key(name))
            .map(|(name, _)| name.clone()),
    );
    differing.sort();
    differing.dedup();

    PackBundleInfo {
        schema_version: BUNDLE_SCHEMA_VERSION,
        status: (if bundle_id == app_bundle_id { "matches_app" } else { "differs_from_app" }).to_string(),
        bundle_id,
        app_bundle_id,
        pack_count: effective_hashes.len(),
        differing_packs: differing,
    }
}

/// The pack bundle in use for a data directory (`None` falls back to the built-in packs).
pub fn pack_bundle_info(app_data_dir: Option<&Path>) -> PackBundleInfo {
    let manifest = db::get_manifest_str(app_data_dir);
    describe(&manifest, |id| db::get_pack_str(app_data_dir, id))
}

#[cfg(test)]
mod tests {
    use super::*;

    // Computed independently with Python's hashlib; scripts/lib/pack_bundle.mjs asserts the same values.
    const CRLF_INPUT: &str = "alpha\r\nbeta\n";
    const CRLF_SHA256: &str = "e49c81e2d2f84e259d40e2fb8192f3bcd198b355184845d76d8f58807d0d78ee";
    const SHA_A: &str = "e346432021b04179518d9614f3560ccd71354a4ee101ddcb893d6959a9d6301c";
    const SHA_B: &str = "651b5768de252a9f4d2083046d83f81c31369beb73d14411492b20ea8fd1fcf5";
    const GOLDEN_BUNDLE_ID: &str = "2060c227567969e8";

    #[test]
    fn matches_the_node_golden_vectors() {
        assert_eq!(normalized_sha256(CRLF_INPUT), CRLF_SHA256);
        assert_eq!(normalized_sha256("{\"a\":1}\n"), SHA_A);
        let files = vec![
            ("b.json".to_string(), SHA_B.to_string()),
            ("a.json".to_string(), SHA_A.to_string()),
        ];
        assert_eq!(bundle_id(&files), GOLDEN_BUNDLE_ID);
    }

    #[test]
    fn built_in_packs_match_themselves() {
        let manifest = embedded_content("manifest.json").unwrap().to_string();
        let info = describe(&manifest, |id| {
            embedded_content(&format!("{id}.json")).map(str::to_string)
        });
        assert_eq!(info.status, "matches_app");
        assert_eq!(info.bundle_id, info.app_bundle_id);
        assert!(info.differing_packs.is_empty());
        assert_eq!(info.pack_count, pack_file_names(&manifest).len());
    }

    #[test]
    fn an_edited_or_missing_pack_is_reported_not_hidden() {
        let manifest = embedded_content("manifest.json").unwrap().to_string();
        let info = describe(&manifest, |id| {
            if id == "core" {
                Some("{\"name\":\"edited\",\"markers\":[]}".to_string())
            } else {
                embedded_content(&format!("{id}.json")).map(str::to_string)
            }
        });
        assert_eq!(info.status, "differs_from_app");
        assert_eq!(info.differing_packs, vec!["core.json".to_string()]);
        assert_ne!(info.bundle_id, info.app_bundle_id);
    }

    #[test]
    fn line_endings_do_not_change_the_bundle() {
        let manifest = embedded_content("manifest.json").unwrap().to_string();
        let crlf = |id: &str| embedded_content(&format!("{id}.json")).map(|text| text.replace('\n', "\r\n"));
        let info = describe(&manifest.replace('\n', "\r\n"), crlf);
        assert_eq!(info.status, "matches_app");
    }
}
