import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(process.cwd(), 'scripts/build_pack_bundle.mjs');

describe('marker-pack bundle', () => {
  it('passes its golden-vector self-test (shared with the Rust implementation)', () => {
    const result = spawnSync('node', [script, '--self-test'], { encoding: 'utf8' });
    expect(result.status, result.stderr || result.stdout).toBe(0);
    expect(result.stdout).toContain('pack bundle self-test passed');
  });

  it('describes every manifest pack with a hash and is reproducible across runs', () => {
    const first = spawnSync('node', [script, '--json'], { encoding: 'utf8' });
    const second = spawnSync('node', [script, '--json'], { encoding: 'utf8' });
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toBe(second.stdout);
    const bundle = JSON.parse(first.stdout) as { schema_version: number; bundle_id: string; pack_count: number; files: Array<{ name: string; sha256: string }> };
    expect(bundle.schema_version).toBe(1);
    expect(bundle.bundle_id).toMatch(/^[0-9a-f]{16}$/);
    expect(bundle.files[0].name).toBe('allergy_atopy_mast_cell.json');
    expect(bundle.files.some((file) => file.name === 'manifest.json')).toBe(true);
    expect(bundle.files.every((file) => /^[0-9a-f]{64}$/.test(file.sha256))).toBe(true);
    expect(bundle.pack_count).toBe(bundle.files.length);
  });

  it('refuses to upload an unsigned bundle', () => {
    const out = mkdtempSync(join(tmpdir(), 'pack-bundle-'));
    try {
      const result = spawnSync('node', [script, '--out', out, '--upload', '--tag', 'v0.0.0-test'], { encoding: 'utf8' });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('unsigned');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
