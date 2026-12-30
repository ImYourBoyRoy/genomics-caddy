#!/usr/bin/env node
// ./scripts/check_release_version.mjs
/**
 * Purpose: Stop a release whose git tag does not match the versions in the manifests.
 * How to run: `node ./scripts/check_release_version.mjs v0.2.18`
 * Inputs: package.json, src-tauri/tauri.conf.json, src-tauri/Cargo.toml.
 * Outputs: OK line, or the mismatching files and exit 1.
 */

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function cargoPackageVersion(toml) {
  let section = "";
  for (const line of toml.split(/\r?\n/)) {
    const header = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (header) section = header[1];
    const version = section === "package" && line.match(/^\s*version\s*=\s*"([^"]+)"/);
    if (version) return version[1];
  }
  return "";
}

export function manifestVersions(projectRoot = root) {
  const read = (path) => readFileSync(resolve(projectRoot, path), "utf8");
  return {
    "package.json": JSON.parse(read("package.json")).version ?? "",
    "src-tauri/tauri.conf.json": JSON.parse(read("src-tauri/tauri.conf.json")).version ?? "",
    "src-tauri/Cargo.toml": cargoPackageVersion(read("src-tauri/Cargo.toml")),
  };
}

export function versionProblems(tag, versions) {
  if (!/^v\d+\.\d+\.\d+/.test(tag)) return [`tag "${tag}" is not of the form vX.Y.Z`];
  return Object.entries(versions)
    .filter(([, version]) => `v${version}` !== tag)
    .map(([file, version]) => `${file} has version "${version}", tag is ${tag}`);
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (invokedDirectly) {
  const tag = process.argv[2] ?? "";
  const problems = versionProblems(tag, manifestVersions());
  if (problems.length) {
    for (const problem of problems) console.error(`check_release_version: ${problem}`);
    process.exit(1);
  }
  console.log(`check_release_version: ${tag} matches every manifest.`);
}
