/**
 * Deterministic marker-pack bundle: the files that define what the engine interprets
 * (manifest.json plus every pack the manifest lists), hashed so a report can name exactly
 * which packs produced it and so a signed release can ship them without an app update.
 *
 * The bundle id is computed the same way in Rust (`src-tauri/src/pack_bundle.rs`); both sides
 * test the same golden vectors. Changing the algorithm means bumping BUNDLE_SCHEMA_VERSION.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const BUNDLE_SCHEMA_VERSION = 1;
const DOMAIN = `genomics-caddy-pack-bundle-v${BUNDLE_SCHEMA_VERSION}\n`;

/** Hash text after normalising CRLF, so a Windows checkout and a Linux checkout agree. */
export function normalizedSha256(text) {
  return createHash('sha256').update(String(text).replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

/** files: [{ name, sha256 }] in any order. Returns the first 16 hex characters of the bundle hash. */
export function bundleId(files) {
  const sorted = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const body = sorted.map((file) => `${file.name}\n${file.sha256}\n`).join('');
  return createHash('sha256').update(DOMAIN + body, 'utf8').digest('hex').slice(0, 16);
}

/**
 * Golden vectors shared with the Rust test (src-tauri/src/pack_bundle.rs). They were computed
 * independently with Python's hashlib, so neither implementation is only checking itself.
 */
export const GOLDEN = {
  crlfInput: 'alpha\r\nbeta\n',
  crlfSha256: 'e49c81e2d2f84e259d40e2fb8192f3bcd198b355184845d76d8f58807d0d78ee',
  files: [
    { name: 'b.json', sha256: '651b5768de252a9f4d2083046d83f81c31369beb73d14411492b20ea8fd1fcf5' },
    { name: 'a.json', sha256: 'e346432021b04179518d9614f3560ccd71354a4ee101ddcb893d6959a9d6301c' },
  ],
  bundleId: '2060c227567969e8',
};

/** Packs the user grows (vector-research drafts merge into them); never shipped or compared. Mirrors USER_OWNED_PACKS in Rust. */
export const USER_OWNED_PACKS = ['research_found'];

export function readManifestPackIds(packDir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(packDir, 'manifest.json'), 'utf8'));
  return manifest.packs.map((pack) => pack.id);
}

/** Build the bundle description from a pack directory. Deterministic: no timestamps or paths. */
export function buildBundle(packDir, appVersion, options = {}) {
  const names = ['manifest.json', ...readManifestPackIds(packDir).filter((id) => !USER_OWNED_PACKS.includes(id)).map((id) => `${id}.json`)];
  const files = names.map((name) => {
    const text = fs.readFileSync(path.join(packDir, name), 'utf8');
    const normalized = text.replace(/\r\n/g, '\n');
    return { name, sha256: normalizedSha256(text), bytes: Buffer.byteLength(normalized, 'utf8') };
  });
  files.sort((a, b) => (a.name < b.name ? -1 : 1));
  return {
    schema_version: BUNDLE_SCHEMA_VERSION,
    bundle_id: bundleId(files),
    // Version of the source the packs were built from. An app never applies a bundle built from older
    // source than its own built-in packs.
    app_version: appVersion,
    // Oldest app that can read these packs (new pack fields need a new app).
    min_app_version: options.minAppVersion ?? appVersion,
    // Monotonic number for the update channel (a Unix timestamp); an app refuses a bundle at or below the
    // last one it applied, so an old signed bundle cannot roll packs back. 0 for bundles attached to releases.
    sequence: options.sequence ?? 0,
    pack_count: files.length,
    files,
  };
}
