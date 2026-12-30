#!/usr/bin/env node
// ./scripts/verify_release_signatures.mjs
/**
 * Purpose: Check updater signatures against the public key the app embeds, so a wrong signing key
 *          or a stale `.sig` is caught before installed apps reject the update.
 * How to run:
 *   node ./scripts/verify_release_signatures.mjs --dir DIR --assets assets.json --tag v0.2.18
 *       [--previous-conf previous.tauri.conf.json]
 *   node ./scripts/verify_release_signatures.mjs --downloads DIR [--downloads DIR]
 *       (every file there must have a valid FILE.sig beside it)
 * Inputs: downloaded release assets, `gh release view --json assets` output, tauri.conf.json.
 * Outputs: one line per verified file, or the problems and exit 1.
 * Notes: minisign format checked with node:crypto (Ed25519, BLAKE2b-512); no downloaded tool.
 */

import { createHash, createPublicKey, verify } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Artifacts every release must ship signed. */
export const REQUIRED_SIGNED = [
  /\.AppImage$/,
  /-setup\.exe$/,
  /\.app\.tar\.gz$/,
  /\.dmg$/,
  /^GenomicsCaddy-portable-windows\.zip$/,
  /^pack-bundle\.json$/,
];
/** latest.json keys installed apps look up. */
export const REQUIRED_PLATFORMS = ["windows-x86_64", "linux-x86_64", "darwin-aarch64", "darwin-x86_64"];

/** Tauri stores the key and signature files base64-encoded; minisign writes them as text. */
function minisignLines(value) {
  const trimmed = value.trim();
  const text = trimmed.startsWith("untrusted comment:")
    ? trimmed
    : Buffer.from(trimmed, "base64").toString("utf8");
  return text.split(/\r?\n/);
}

/** Throws unless `signature` is a valid minisign signature of `data` by `pubkey`. */
export function verifyMinisign(data, signature, pubkey) {
  const key = Buffer.from(minisignLines(pubkey)[1] ?? "", "base64");
  if (key.length !== 42) throw new Error("updater public key is not a minisign key");
  const [, encoded = "", comment = "", encodedGlobal = ""] = minisignLines(signature);
  const blob = Buffer.from(encoded, "base64");
  const global = Buffer.from(encodedGlobal, "base64");
  if (blob.length !== 74 || global.length !== 64 || !comment.startsWith("trusted comment: ")) {
    throw new Error("signature is not a minisign signature");
  }
  if (!blob.subarray(2, 10).equals(key.subarray(2, 10))) {
    throw new Error("signed with a different key than the one the app embeds");
  }
  const algorithm = blob.subarray(0, 2).toString("latin1");
  if (algorithm !== "ED" && algorithm !== "Ed") throw new Error("unknown signature algorithm");
  const publicKey = createPublicKey({
    key: { kty: "OKP", crv: "Ed25519", x: key.subarray(10).toString("base64url") },
    format: "jwk",
  });
  const message = algorithm === "ED" ? createHash("blake2b512").update(data).digest() : data;
  const fileSignature = blob.subarray(10);
  const trusted = Buffer.concat([fileSignature, Buffer.from(comment.slice("trusted comment: ".length))]);
  if (!verify(null, message, publicKey, fileSignature) || !verify(null, trusted, publicKey, global)) {
    throw new Error("signature does not match the file");
  }
}

export function pubkeyFrom(confPath) {
  const pubkey = JSON.parse(readFileSync(confPath, "utf8"))?.plugins?.updater?.pubkey?.trim();
  if (!pubkey) throw new Error(`no updater pubkey in ${confPath}`);
  return pubkey;
}

function checkFile(path, signature, pubkey, label, problems) {
  if (!existsSync(path)) {
    problems.push(`${label}: file was not downloaded`);
    return;
  }
  try {
    verifyMinisign(readFileSync(path), signature, pubkey);
    console.log(`verified ${label}`);
  } catch (error) {
    problems.push(`${label}: ${error.message}`);
  }
}

/** Problems in a folder of downloads about to be run: each file needs a valid signature. */
export function downloadProblems(dir, pubkey) {
  const problems = [];
  const names = readdirSync(dir);
  for (const name of names.filter((entry) => !entry.endsWith(".sig"))) {
    if (!names.includes(`${name}.sig`)) {
      problems.push(`${name} has no .sig`);
      continue;
    }
    checkFile(join(dir, name), readFileSync(join(dir, `${name}.sig`), "utf8"), pubkey, name, problems);
  }
  return problems;
}

/** Every problem found in a downloaded release; empty means installed apps will accept it. */
export function releaseProblems({ dir, assets, tag, pubkey }) {
  const problems = [];
  const names = readdirSync(dir);

  for (const pattern of REQUIRED_SIGNED) {
    if (!names.some((name) => pattern.test(name))) problems.push(`no asset matches ${pattern}`);
  }
  for (const name of names) {
    if (name.endsWith(".sig")) {
      const target = name.slice(0, -4);
      checkFile(join(dir, target), readFileSync(join(dir, name), "utf8"), pubkey, name, problems);
    } else if (REQUIRED_SIGNED.some((pattern) => pattern.test(name)) && !names.includes(`${name}.sig`)) {
      problems.push(`${name} has no .sig`);
    }
  }

  if (!names.includes("latest.json")) return [...problems, "latest.json is missing"];
  const manifest = JSON.parse(readFileSync(join(dir, "latest.json"), "utf8"));
  if (`v${String(manifest.version).replace(/^v/, "")}` !== tag) {
    problems.push(`latest.json is version ${manifest.version}, tag is ${tag}`);
  }
  for (const platform of REQUIRED_PLATFORMS) {
    if (!manifest.platforms?.[platform]) problems.push(`latest.json has no ${platform} entry`);
  }
  for (const [platform, entry] of Object.entries(manifest.platforms ?? {})) {
    // tauri-action writes API asset URLs; older releases used download URLs.
    const basename = decodeURIComponent(String(entry.url).split("/").pop() ?? "");
    const asset = assets.find(
      (item) => item.apiUrl === entry.url || item.url === entry.url || item.name === basename,
    );
    if (!asset) {
      problems.push(`latest.json ${platform} points at an asset that is not in this release`);
      continue;
    }
    checkFile(join(dir, asset.name), String(entry.signature), pubkey, `latest.json ${platform}`, problems);
  }
  return problems;
}

function main(argv) {
  const options = { downloads: [] };
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index].replace(/^--/, "");
    if (name === "downloads") options.downloads.push(argv[index + 1]);
    else options[name] = argv[index + 1];
  }
  const pubkey = pubkeyFrom(options.conf ?? resolve(root, "src-tauri/tauri.conf.json"));
  const problems = [];

  if (options.downloads.length) {
    for (const dir of options.downloads) problems.push(...downloadProblems(dir, pubkey));
  } else {
    if (!options.dir || !options.assets || !options.tag) {
      throw new Error("need --dir, --assets and --tag (or --downloads)");
    }
    const listed = JSON.parse(readFileSync(options.assets, "utf8"));
    const assets = Array.isArray(listed) ? listed : listed.assets;
    problems.push(...releaseProblems({ dir: options.dir, assets, tag: options.tag, pubkey }));
    if (options["previous-conf"] && pubkeyFrom(options["previous-conf"]) !== pubkey) {
      problems.push("the updater public key changed since the previous release; installed apps would reject this one");
    }
  }

  if (problems.length) {
    for (const problem of problems) console.error(`::error::${problem}`);
    process.exit(1);
  }
  console.log("verify_release_signatures: all signatures match the embedded updater key.");
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (invokedDirectly) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`::error::verify_release_signatures: ${error.message}`);
    process.exit(1);
  }
}
