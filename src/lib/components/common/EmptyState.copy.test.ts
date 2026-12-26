import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./EmptyState.svelte', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../../styles/components/empty-state.css', import.meta.url), 'utf8');

describe('welcome data-controls copy', () => {
  it('describes the responsive data-controls entry point without assuming a visible sidebar', () => {
    expect(source).toContain('Use Data controls for downloads, profiles, and progress while you work.');
    expect(source).not.toContain('The left sidebar stays available');
  });

  it('reads the single reference inventory store and counts ready strictly, never from row counts', () => {
    expect(source).toContain("import { referenceInventory } from '../../stores/referenceInventory.svelte';");
    expect(source).toContain('welcomeCatalogCard(referenceInventory.state, {');
    expect(source).toContain('catalog: referenceInventory.catalog');
    expect(source).not.toContain('REFERENCE_CATALOG_IDS');
    expect(source).not.toContain('row_count');
    expect(source).not.toContain('offlineStatus');
  });

  it('turns the Step 2 button off while a run is active, but a press that arrives says where progress is', () => {
    expect(source).toContain("aria-disabled={card.disabled ? 'true' : undefined}");
    expect(source).toContain('pressNote = card.pressNote;');
    expect(source).toContain('onShowProgress?.();');
    expect(source).toContain('{card.reason}');
    expect(source).toContain('card.storage.warning');
    expect(source).toContain('storageSummary');
  });

  it('keeps the welcome stack inside the scroll origin on short scaled viewports', () => {
    expect(styles).toContain('width: min(100%, 45rem);');
    expect(styles).toContain('box-sizing: border-box;');
    expect(styles).toContain('@media (max-height: 800px)');
    expect(styles).toContain('justify-content: flex-start;');
    expect(styles).toContain('min-height: auto;');
  });

  it('styles the help action in the static welcome sheet for the first WebKit paint', () => {
    expect(source).toContain('class="welcome-help-icon"');
    expect(source).toContain('class="welcome-help-arrow"');
    expect(styles).toContain('.welcome-help-link {');
    expect(styles).toContain('background: var(--status-accent-bg);');
    expect(styles).toContain('.welcome-help-link:focus-visible {');
    expect(source).not.toMatch(/<style>[\s\S]*?\.welcome-help-link/);
  });
});
