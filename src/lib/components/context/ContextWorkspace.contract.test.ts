import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const contextSource = readFileSync(new URL('./ContextPanel.svelte', import.meta.url), 'utf8');
const contextStyles = readFileSync(new URL('../../styles/components/context-panel.css', import.meta.url), 'utf8');
const diarySource = readFileSync(new URL('./DiaryPanel.svelte', import.meta.url), 'utf8');
const navSource = readFileSync(new URL('../layout/navGroups.ts', import.meta.url), 'utf8');
const pageSource = readFileSync(new URL('../../../routes/+page.svelte', import.meta.url), 'utf8');

describe('profile context workspaces', () => {
  it('exposes profile-scoped context categories without putting them in the report', () => {
    for (const label of [
      'Goals',
      'Challenges and symptoms',
      'Medications',
      'Supplements and OTC products',
      'Allergies and intolerances',
      'Diet and exclusions',
      'Supportive tests or clinician findings',
      'Reproductive, hormone, and care context',
    ]) {
      expect(contextSource).toContain(label);
    }
    expect(contextSource).toContain('saveProfileContext(selectedSample.id, profileContext)');
    expect(contextSource).toContain('selectedSample.id');
  });

  it('keeps Diary optional and uses the resource-defined cycle editor', () => {
    expect(diarySource).toContain('Optional local tracker');
    expect(diarySource).toContain('cycleDiaryAppliesToContext');
    expect(diarySource).toContain('CycleDiaryEditor');
    expect(diarySource).toContain('bind:personalSafetyContext={profileContext.safety}');
    expect(diarySource).toContain('saveProfileContext(selectedSample.id, profileContext)');
  });

  it('offers an optional, accessible Ancestry background choice saved with the profile context', () => {
    expect(contextSource).toContain('id="context-ancestry-title"');
    expect(contextSource).toContain('>Ancestry background</h4>');
    expect(contextSource).toContain('<p id="context-ancestry-hint" class="pg-helper">{ANCESTRY_HINT}</p>');
    // Native select: keyboard and screen-reader support come with it; it is named and described.
    expect(contextSource).toContain('aria-labelledby="context-ancestry-title"');
    expect(contextSource).toContain('aria-describedby="context-ancestry-hint"');
    expect(contextSource).toContain('{#each ANCESTRY_OPTIONS as option (option.value)}');
    expect(contextSource).toContain('value={profileContext.ancestry}');
    expect(contextSource).toContain('ancestry: normalizeStoredAncestry((event.currentTarget as HTMLSelectElement).value),');
    expect(contextSource.slice(contextSource.indexOf('function setAncestry'))).toMatch(/^[\s\S]*?persist\(\);/);
    expect(contextSource).toContain('onchange={setAncestry}');
    // It reuses the existing toolbar card styling, so no new CSS or colours.
    expect(contextSource).toContain('<section class="context-toolbar pg-card" aria-labelledby="context-ancestry-title">');
  });

  it('groups the form into three titled sections with one helper line each, and marks Optional once (round 7)', () => {
    for (const id of ['context-group-about', 'context-group-health', 'context-group-food']) {
      expect(contextSource).toContain(`aria-labelledby="${id}"`);
      expect(contextSource).toMatch(new RegExp(`<h3 id="${id}" class="ds-heading">`));
    }
    expect(contextSource.match(/<section class="context-group"/g)).toHaveLength(3);
    // Card titles sit one level below the group headings.
    expect(contextSource).not.toMatch(/<h3 id="context-(?:focus|ancestry|notes|safety|diet|reproductive)-title"/);
    // "Optional" is the page's one eyebrow; no second "Optional context" chip.
    expect(contextSource.match(/>Optional</g)).toHaveLength(1);
    expect(contextSource).not.toContain('Optional context');
    // Saved state is a plain line, not a live region that chatters while typing.
    expect(contextSource).toContain('Saved on this computer. Changes save as you type.');
    expect(contextSource).toContain('data-testid="context-saved"');
    expect(contextSource.slice(contextSource.indexOf('data-testid="context-saved"') - 60, contextSource.indexOf('data-testid="context-saved"'))).not.toContain('aria-live');
    // The Ancestry card keeps its text.
    expect(contextSource).toContain('{ANCESTRY_HINT}');
  });

  it('gives the main writing boxes more height and keeps the saved line and group heads in the static sheet', () => {
    expect(contextStyles).toContain('.context-field-roomy textarea');
    expect(contextStyles).toMatch(/\.context-field-roomy textarea \{\s*min-height: 6\.5rem;/);
    expect(contextStyles).toContain('.context-saved {');
    expect(contextStyles).toContain('.context-group-head {');
    expect(contextStyles).toContain('outline: 2px solid var(--focus-ring);');
  });

  it('registers Context and Diary as primary tabs and renders both workspaces', () => {
    expect(navSource).toContain("{ id: 'context', label: 'Context' }");
    expect(navSource).toContain("{ id: 'diary', label: 'Diary' }");
    expect(pageSource).toContain('activeTab === "context"');
    expect(pageSource).toContain('activeTab === "diary"');
  });

  it('keeps context field chrome in an external stylesheet that cannot overlap', () => {
    expect(contextSource).toContain("import '#lib/styles/components/context-panel.css'");
    expect(pageSource).toContain('import "#lib/styles/components/context-panel.css"');
    expect(contextSource).not.toContain('<style>');
    expect(contextStyles).toContain('grid-template-columns: repeat(2, minmax(0, 1fr));');
    expect(contextStyles).toContain('min-width: 0;');
    expect(contextStyles).toContain('background: var(--surface-inset);');
    expect(contextStyles).toContain('field-sizing: fixed;');
    expect(contextStyles).not.toContain('repeat(3,');
  });
});
