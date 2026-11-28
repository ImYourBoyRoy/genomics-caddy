#!/usr/bin/env node
/**
 * Record the hash of every marker-pack file shipped at each release tag, so the app can tell an
 * untouched old pack (safe to replace on update) from one a user edited (kept and flagged).
 *
 *   node scripts/build_shipped_pack_hashes.mjs            rewrite src-tauri/src/shipped_pack_hashes.json
 *   node scripts/build_shipped_pack_hashes.mjs --check    fail if the file is stale for the current tags
 *
 * Hashes use the same CRLF-normalised SHA-256 as the pack bundle. Re-run after tagging a release.
 * Output is deterministic (sorted, no timestamps).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizedSha256 } from './lib/pack_bundle.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'src-tauri', 'src', 'shipped_pack_hashes.json');
const PACK_PATH = 'src/lib/marker-packs';

function git(...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout;
}

function versionKey(tag) {
  return tag.replace(/^v/, '').split('.').map((part) => Number(part));
}

const tags = git('tag', '--list', 'v*')
  .split('\n')
  .map((tag) => tag.trim())
  .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag))
  .sort((a, b) => {
    const [x, y] = [versionKey(a), versionKey(b)];
    for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  });

const files = {};
for (const tag of tags) {
  const names = git('ls-tree', '--name-only', tag, `${PACK_PATH}/`)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.endsWith('.json'));
  for (const name of names) {
    const base = path.posix.basename(name);
    const content = git('show', `${tag}:${name}`);
    (files[base] ||= new Set()).add(normalizedSha256(content));
  }
}

const sortedFiles = Object.fromEntries(
  Object.keys(files).sort().map((name) => [name, [...files[name]].sort()]),
);
const output = `${JSON.stringify({ schema_version: 1, tags, files: sortedFiles }, null, 1)}\n`;

if (process.argv.includes('--check')) {
  const current = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
  if (current !== output) {
    console.error('src-tauri/src/shipped_pack_hashes.json is stale for the current release tags; run node scripts/build_shipped_pack_hashes.mjs');
    process.exit(1);
  }
  console.log(`shipped pack hashes are current (${tags.length} tags)`);
} else {
  fs.writeFileSync(outFile, output);
  console.log(`Wrote ${Object.keys(sortedFiles).length} files across ${tags.length} tags to ${path.relative(root, outFile)}`);
}
