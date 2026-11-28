#!/usr/bin/env node
/**
 * Build the deterministic marker-pack bundle described in scripts/lib/pack_bundle.mjs.
 *
 *   node scripts/build_pack_bundle.mjs                 print the bundle id and file count
 *   node scripts/build_pack_bundle.mjs --json          print pack-bundle.json
 *   node scripts/build_pack_bundle.mjs --out <dir>     write the packs and pack-bundle.json to <dir>
 *   node scripts/build_pack_bundle.mjs --out <dir> --sign
 *                                                      also sign pack-bundle.json (needs the updater key)
 *   node scripts/build_pack_bundle.mjs --out <dir> --sign --upload --tag v0.2.13
 *                                                      attach the bundle to a GitHub release
 *   node scripts/build_pack_bundle.mjs --out <dir> --sign --channel
 *                                                      publish to the rolling `pack-channel` release that
 *                                                      installed apps check for pack updates (sequence =
 *                                                      current Unix time unless --sequence is given)
 *   --pack-dir <dir> --app-version <v> --min-app-version <v> --sequence <n>
 *                                                      override the inputs (used for test fixtures)
 *   node scripts/build_pack_bundle.mjs --self-test     verify the golden vectors shared with Rust
 *
 * The signature covers pack-bundle.json, which lists every file's SHA-256, so verifying the one
 * signature verifies every pack. The shipped app never reads the bundle in phase 1; it only
 * stamps the bundle id into reports (see src-tauri/src/pack_bundle.rs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GOLDEN, bundleId, buildBundle, normalizedSha256 } from './lib/pack_bundle.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};
const packDir = value('--pack-dir') ? path.resolve(value('--pack-dir')) : path.join(root, 'src', 'lib', 'marker-packs');

if (flag('--self-test')) {
  const problems = [];
  if (normalizedSha256(GOLDEN.crlfInput) !== GOLDEN.crlfSha256) problems.push('CRLF-normalised file hash differs from the golden value');
  if (bundleId(GOLDEN.files) !== GOLDEN.bundleId) problems.push('bundle id differs from the golden value');
  if (bundleId([...GOLDEN.files].reverse()) !== GOLDEN.bundleId) problems.push('bundle id depends on file order');
  const first = JSON.stringify(buildBundle(packDir, '0.0.0'));
  if (first !== JSON.stringify(buildBundle(packDir, '0.0.0'))) problems.push('bundle is not deterministic');
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('pack bundle self-test passed');
  process.exit(0);
}

const appVersion = value('--app-version') || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const sequence = value('--sequence') !== null
  ? Number(value('--sequence'))
  : flag('--channel') ? Math.floor(Date.now() / 1000) : 0;
if (!Number.isInteger(sequence) || sequence < 0) {
  console.error('--sequence must be a non-negative integer');
  process.exit(1);
}
const bundle = buildBundle(packDir, appVersion, { minAppVersion: value('--min-app-version') || undefined, sequence });
const manifestText = `${JSON.stringify(bundle, null, 2)}\n`;

if (flag('--json')) {
  process.stdout.write(manifestText);
} else if (!value('--out')) {
  console.log(`Pack bundle ${bundle.bundle_id}: ${bundle.pack_count} files (app ${appVersion})`);
}

const outDir = value('--out');
if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  for (const file of bundle.files) fs.copyFileSync(path.join(packDir, file.name), path.join(outDir, file.name));
  const manifestPath = path.join(outDir, 'pack-bundle.json');
  fs.writeFileSync(manifestPath, manifestText);
  console.log(`Wrote ${bundle.pack_count} packs and pack-bundle.json (${bundle.bundle_id}) to ${outDir}`);

  if (flag('--sign')) {
    const signed = spawnSync('bash', [path.join(root, 'scripts', 'sign_updater_artifact.sh'), manifestPath], { stdio: 'inherit' });
    if (signed.status !== 0 || !fs.existsSync(`${manifestPath}.sig`)) {
      console.error('Signing pack-bundle.json failed; no signature was produced.');
      process.exit(1);
    }
  }

  if (flag('--channel')) {
    if (!fs.existsSync(`${manifestPath}.sig`)) {
      console.error('Refusing to publish an unsigned pack bundle to the channel; run with --sign.');
      process.exit(1);
    }
    const tag = 'pack-channel';
    const view = spawnSync('gh', ['release', 'view', tag], { stdio: 'ignore' });
    if (view.status !== 0) {
      // A pre-release is never "latest", so it cannot shadow the app's own updater feed.
      const created = spawnSync('gh', ['release', 'create', tag, '--prerelease', '--title', 'Marker pack channel', '--notes',
        'Rolling release that installed apps check for signed marker-pack updates. Not an app release.'], { stdio: 'inherit' });
      if (created.status !== 0) process.exit(created.status ?? 1);
    }
    const assets = [manifestPath, `${manifestPath}.sig`, ...bundle.files.map((file) => path.join(outDir, file.name))];
    const uploaded = spawnSync('gh', ['release', 'upload', tag, ...assets, '--clobber'], { stdio: 'inherit' });
    if (uploaded.status !== 0) process.exit(uploaded.status ?? 1);
    console.log(`Published signed pack bundle ${bundle.bundle_id} (sequence ${sequence}) to the ${tag} channel`);
  }

  if (flag('--upload')) {
    const tag = value('--tag') || process.env.GITHUB_REF_NAME;
    if (!tag) {
      console.error('--upload needs --tag or GITHUB_REF_NAME');
      process.exit(1);
    }
    if (!fs.existsSync(`${manifestPath}.sig`)) {
      console.error('Refusing to upload an unsigned pack bundle; run with --sign.');
      process.exit(1);
    }
    const assets = [manifestPath, `${manifestPath}.sig`, ...bundle.files.map((file) => path.join(outDir, file.name))];
    const uploaded = spawnSync('gh', ['release', 'upload', tag, ...assets, '--clobber'], { stdio: 'inherit' });
    if (uploaded.status !== 0) process.exit(uploaded.status ?? 1);
    console.log(`Attached the signed pack bundle ${bundle.bundle_id} to ${tag}`);
  }
}
