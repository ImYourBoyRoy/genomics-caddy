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

/// Packs that ship empty but are grown by the user (vector-research drafts merge into them). They are
/// the user's data: never compared with the built-in copy, never replaced, reported as user packs.
pub const USER_OWNED_PACKS: &[&str] = &["research_found"];

pub fn is_user_owned_file(name: &str) -> bool {
    USER_OWNED_PACKS
        .iter()
        .any(|id| name.trim_end_matches(".json") == *id)
}

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq, Eq)]
pub struct PackBundleInfo {
    pub schema_version: u32,
    /// Hash of the packs actually in use (the installed copies when present, else the built-in ones).
    pub bundle_id: String,
    /// Hash of the packs compiled into this app version.
    pub app_bundle_id: String,
    /// `matches_app` when every built-in pack is unedited, else `differs_from_app`.
    pub status: String,
    pub pack_count: usize,
    /// Built-in pack files whose installed content differs from, or is missing from, this app's set.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub differing_packs: Vec<String>,
    /// Packs this app does not ship (for example Research Found) that hold markers and so shaped the
    /// report. They never make the built-in set count as differing.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub user_packs: Vec<String>,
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

fn manifest_ids(manifest: &str) -> Vec<String> {
    pack_file_names(manifest)
        .into_iter()
        .skip(1)
        .map(|name| name.trim_end_matches(".json").to_string())
        .collect()
}

/// The installed manifest with entries this app version does not ship (for example the Research
/// Found pack) removed, so adding a user pack alone never makes the built-in manifest look edited.
fn built_in_view_of_manifest(installed: &str, embedded: &str) -> String {
    let (Ok(built_in), Ok(on_disk)) = (
        serde_json::from_str::<serde_json::Value>(embedded),
        serde_json::from_str::<serde_json::Value>(installed),
    ) else {
        return installed.to_string();
    };
    let known: std::collections::HashSet<String> = manifest_ids(embedded).into_iter().collect();
    let mut filtered = on_disk.clone();
    if let Some(packs) = filtered.get_mut("packs").and_then(|packs| packs.as_array_mut()) {
        packs.retain(|pack| {
            pack.get("id")
                .and_then(|id| id.as_str())
                .is_some_and(|id| known.contains(id))
        });
    }
    if filtered == built_in {
        embedded.to_string()
    } else {
        installed.to_string()
    }
}

fn has_markers(content: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(content)
        .ok()
        .and_then(|value| value.get("markers").and_then(|markers| markers.as_array()).map(|markers| !markers.is_empty()))
        .unwrap_or(false)
}

/// Compare the installed packs with the built-in set. `installed_pack` yields the effective content
/// by pack id (the loader the report path already uses). Packs this app does not ship are user packs:
/// they are named in `user_packs` and hashed into `bundle_id` when they hold markers, but they never
/// make the built-in set look edited.
pub fn describe(
    installed_manifest: &str,
    installed_pack: impl Fn(&str) -> Option<String>,
) -> PackBundleInfo {
    let embedded_manifest = embedded_content("manifest.json").unwrap_or_default();

    let mut embedded: BTreeMap<String, String> = BTreeMap::new();
    for name in pack_file_names(embedded_manifest) {
        if is_user_owned_file(&name) {
            continue;
        }
        if let Some(content) = embedded_content(&name) {
            embedded.insert(name, content.to_string());
        }
    }

    let built_in_ids: std::collections::HashSet<String> =
        manifest_ids(embedded_manifest).into_iter().collect();
    let mut effective: BTreeMap<String, String> = BTreeMap::new();
    effective.insert(
        "manifest.json".to_string(),
        built_in_view_of_manifest(installed_manifest, embedded_manifest),
    );
    let mut user_packs: Vec<String> = Vec::new();
    for id in manifest_ids(installed_manifest) {
        let name = format!("{id}.json");
        if built_in_ids.contains(&id) && !is_user_owned_file(&name) {
            // A pack the installed manifest lists but that cannot be read falls back to the built-in copy,
            // which is also what the registry serves, so the id reflects what the engine really used.
            if let Some(content) = installed_pack(&id).or_else(|| embedded_content(&name).map(str::to_string)) {
                effective.insert(name, content);
            }
        } else if let Some(content) = installed_pack(&id).filter(|content| has_markers(content)) {
            user_packs.push(id);
            effective.insert(name, content);
        }
    }

    let embedded_hashes = hash_files(&embedded);
    let effective_hashes = hash_files(&effective);
    let app_bundle_id = bundle_id(&embedded_hashes);
    let bundle_id = bundle_id(&effective_hashes);

    let effective_by_name: BTreeMap<&str, &str> = effective_hashes
        .iter()
        .map(|(name, sha)| (name.as_str(), sha.as_str()))
        .collect();
    let mut differing: Vec<String> = embedded_hashes
        .iter()
        .filter(|(name, sha)| effective_by_name.get(name.as_str()) != Some(&sha.as_str()))
        .map(|(name, _)| name.clone())
        .collect();
    differing.sort();
    user_packs.sort();

    PackBundleInfo {
        schema_version: BUNDLE_SCHEMA_VERSION,
        status: (if differing.is_empty() { "matches_app" } else { "differs_from_app" }).to_string(),
        bundle_id,
        app_bundle_id,
        pack_count: effective_hashes.len(),
        differing_packs: differing,
        user_packs,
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
        let user_owned = pack_file_names(&manifest).iter().filter(|name| is_user_owned_file(name)).count();
        assert_eq!(info.pack_count, pack_file_names(&manifest).len() - user_owned);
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

    #[test]
    fn user_packs_are_named_but_do_not_make_the_built_in_set_look_edited() {
        let embedded_manifest = embedded_content("manifest.json").unwrap();
        // The shipped manifest already lists research_found; a custom pack adds one more entry.
        let mut manifest: serde_json::Value = serde_json::from_str(embedded_manifest).unwrap();
        manifest["packs"]
            .as_array_mut()
            .unwrap()
            .push(serde_json::json!({"id": "my_custom", "label": "Mine"}));
        let installed_manifest = manifest.to_string();
        let user_pack = |markers: &str| {
            let markers = markers.to_string();
            move |id: &str| {
                if id == "research_found" || id == "my_custom" {
                    Some(format!("{{\"name\":\"u\",\"markers\":{markers}}}"))
                } else {
                    embedded_content(&format!("{id}.json")).map(str::to_string)
                }
            }
        };

        let quiet = describe(&installed_manifest, user_pack("[]"));
        assert_eq!(quiet.status, "matches_app");
        assert!(quiet.user_packs.is_empty());

        let used = describe(&installed_manifest, user_pack("[{\"rsid\":\"rs1\"}]"));
        assert_eq!(used.status, "matches_app");
        assert_eq!(used.user_packs, vec!["my_custom".to_string(), "research_found".to_string()]);
        assert_ne!(used.bundle_id, used.app_bundle_id, "user markers are part of what produced the report");
        assert!(used.differing_packs.is_empty());
    }
}
