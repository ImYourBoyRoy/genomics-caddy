import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NAV_GROUPS, PROFILE_FREE_TABS, groupForTab } from './navGroups';

const page = readFileSync(new URL('../../../routes/+page.svelte', import.meta.url), 'utf8');
const rail = readFileSync(new URL('./NavRail.svelte', import.meta.url), 'utf8');

describe('navigation', () => {
  it('gives every tab one home and a panel on the page', () => {
    const ids = NAV_GROUPS.flatMap((group) => group.tabs.map((tab) => tab.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(groupForTab(id)?.tabs.some((tab) => tab.id === id)).toBe(true);
      expect(page, id).toContain(`activeTab === "${id}"`);
    }
  });

  it('keeps the databases, help and legal pages open before any DNA is added', () => {
    for (const id of PROFILE_FREE_TABS) expect(groupForTab(id)?.needsProfile).toBe(false);
    for (const id of ['databases', 'help', 'legal']) expect(PROFILE_FREE_TABS.has(id)).toBe(true);
  });

  it('is one labelled tablist that works from the keyboard', () => {
    expect(rail).toContain('role="tablist"');
    expect(rail).toContain('role="tab"');
    expect(rail).toContain('aria-selected');
    expect(rail).toContain('Arrow');
  });
});
