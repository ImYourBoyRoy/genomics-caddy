import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const styles = readFileSync(new URL('../../styles/components/marker-packs-panel.css', import.meta.url), 'utf8');
const component = readFileSync(new URL('./MarkerPacksPanel.svelte', import.meta.url), 'utf8');
const rawColor = /(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i;

describe('marker packs panel', () => {
  it('uses shared semantic tokens instead of raw colours', () => {
    expect(styles).not.toMatch(rawColor);
    expect(styles).toContain('background: var(--surface-control);');
    expect(styles).toContain('color: var(--status-success-text);');
    expect(styles).toContain('background: var(--status-warning-bg);');
    expect(styles).toContain('color: var(--status-danger-text);');
  });

  it('confirms before a reset and never offers to restore manifest.json', () => {
    expect(component).toContain('Reset to built-in…');
    expect(component).toContain('Replace with the built-in copy? Yours is backed up first.');
    expect(component).toContain("file === 'manifest.json'");
  });

  it('states what the update check sends and requires an explicit apply', () => {
    expect(component).toContain('No genotype data, profile or setting is sent.');
    expect(component).toContain('Nothing changes until you apply an update.');
    expect(component).toContain('Apply update');
  });
});
