// ./scripts/release_checks.test.ts
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cargoPackageVersion, versionProblems } from './check_release_version.mjs';
import { layoutProblems, launchCount } from './release_smoke.mjs';
import { downloadProblems, releaseProblems, verifyMinisign } from './verify_release_signatures.mjs';

const fixture = (path: string) => readFileSync(resolve(process.cwd(), 'src-tauri/testdata/pack_update', path));
const temporary: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'genomics-caddy-release-'));
  temporary.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway minisign key that signs the way `tauri signer sign` does. */
function minisignKey() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const raw = Buffer.from(publicKey.export({ format: 'jwk' }).x as string, 'base64url');
  const id = createHash('sha256').update(raw).digest().subarray(0, 8);
  const blob = (text: string) => Buffer.from(text).toString('base64');
  return {
    pubkey: blob(`untrusted comment: key\n${Buffer.concat([Buffer.from('Ed'), id, raw]).toString('base64')}\n`),
    sign(data: Buffer) {
      const signature = sign(null, createHash('blake2b512').update(data).digest(), privateKey);
      const comment = 'timestamp:1\tfile:x';
      const global = sign(null, Buffer.concat([signature, Buffer.from(comment)]), privateKey);
      const line = Buffer.concat([Buffer.from('ED'), id, signature]).toString('base64');
      return blob(`untrusted comment: sig\n${line}\ntrusted comment: ${comment}\n${global.toString('base64')}\n`);
    },
  };
}

describe('updater signature check', () => {
  const data = fixture('bundle/pack-bundle.json');
  const signature = fixture('bundle/pack-bundle.json.sig').toString('utf8');
  const pubkey = fixture('test-public-key.pub').toString('utf8');

  it('accepts a signature made by tauri signer and rejects a changed file', () => {
    expect(() => verifyMinisign(data, signature, pubkey)).not.toThrow();
    expect(() => verifyMinisign(Buffer.concat([data, Buffer.from(' ')]), signature, pubkey)).toThrow(/does not match/);
  });

  it('rejects a signature from another key', () => {
    expect(() => verifyMinisign(data, signature, minisignKey().pubkey)).toThrow(/different key/);
  });

  function release(signer = minisignKey()) {
    const dir = tempDir();
    const names = [
      'App_amd64.AppImage',
      'App_x64-setup.exe',
      'App_universal.app.tar.gz',
      'App_universal.dmg',
      'GenomicsCaddy-portable-windows.zip',
      'pack-bundle.json',
    ];
    for (const name of names) {
      writeFileSync(join(dir, name), name);
      writeFileSync(join(dir, `${name}.sig`), signer.sign(Buffer.from(name)));
    }
    const assets = names.map((name, index) => ({ name, apiUrl: `https://api.example/assets/${index}` }));
    const platform = (index: number) => ({
      url: assets[index].apiUrl,
      signature: signer.sign(Buffer.from(names[index])),
    });
    writeFileSync(
      join(dir, 'latest.json'),
      JSON.stringify({
        version: '1.2.3',
        platforms: {
          'linux-x86_64': platform(0),
          'windows-x86_64': platform(1),
          'darwin-aarch64': platform(2),
          'darwin-x86_64': platform(2),
        },
      }),
    );
    return { dir, assets, tag: 'v1.2.3', pubkey: signer.pubkey };
  }

  it('passes a complete release', () => {
    expect(releaseProblems(release())).toEqual([]);
  });

  it('refuses a download that is unsigned or changed', () => {
    const signer = minisignKey();
    const dir = tempDir();
    writeFileSync(join(dir, 'a.zip'), 'a');
    writeFileSync(join(dir, 'a.zip.sig'), signer.sign(Buffer.from('a')));
    expect(downloadProblems(dir, signer.pubkey)).toEqual([]);
    writeFileSync(join(dir, 'a.zip'), 'b');
    writeFileSync(join(dir, 'c.zip'), 'c');
    const problems = downloadProblems(dir, signer.pubkey).join('\n');
    expect(problems).toContain('a.zip: signature does not match');
    expect(problems).toContain('c.zip has no .sig');
  });

  it('reports a file replaced after it was signed, in the .sig and in latest.json', () => {
    const input = release();
    writeFileSync(join(input.dir, 'App_amd64.AppImage'), 'rebuilt');
    const problems = releaseProblems(input).join('\n');
    expect(problems).toContain('App_amd64.AppImage.sig');
    expect(problems).toContain('latest.json linux-x86_64');
  });

  it('reports the wrong key, a missing signature and a version mismatch', () => {
    const input = release();
    expect(releaseProblems({ ...input, pubkey: minisignKey().pubkey }).length).toBeGreaterThan(5);
    rmSync(join(input.dir, 'App_universal.dmg.sig'));
    const problems = releaseProblems({ ...input, tag: 'v1.2.4' }).join('\n');
    expect(problems).toContain('App_universal.dmg has no .sig');
    expect(problems).toContain('latest.json is version 1.2.3');
  });
});

describe('release tag check', () => {
  it('reads the package version and ignores dependency versions', () => {
    const toml = '[package]\nname = "x"\nversion = "1.2.3"\n[dependencies.y]\nversion = "9.9.9"\n';
    expect(cargoPackageVersion(toml)).toBe('1.2.3');
  });

  it('names every manifest that differs from the tag', () => {
    expect(versionProblems('v1.2.3', { a: '1.2.3', b: '1.2.3' })).toEqual([]);
    expect(versionProblems('v1.2.3', { a: '1.2.3', b: '1.2.2' })).toEqual(['b has version "1.2.2", tag is v1.2.3']);
    expect(versionProblems('1.2.3', { a: '1.2.3' })).toHaveLength(1);
  });
});

describe('packaged app smoke checks', () => {
  it('needs the whole layout, including the database the webview creates', () => {
    const dir = tempDir();
    for (const name of ['samples', 'references', 'marker-packs', 'raw_downloads']) mkdirSync(join(dir, name));
    writeFileSync(join(dir, 'marker-packs', 'core.json'), '{}');
    writeFileSync(join(dir, 'genomics_caddy.log'), '[SYSTEM] Genomics Caddy application logger initialized.\n');
    expect(layoutProblems(dir)).toEqual(['user_genome.db']);
    writeFileSync(join(dir, 'user_genome.db'), '');
    expect(layoutProblems(dir)).toEqual([]);
    expect(launchCount(dir)).toBe(1);
  });
});
