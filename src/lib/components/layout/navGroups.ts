// ./src/lib/components/layout/navGroups.ts
/*
Purpose: The app's destinations, in one place: the navigation rail draws them, the page routes them, and tests check them.
Every tab id stays routable (agent bridge, context menu, saved "last tab" keys). `needsProfile` says which ones have
nothing to show until a DNA profile exists; the rail turns those off with a plain reason instead of opening an empty page.
*/

export type NavIcon = 'report' | 'plan' | 'ai' | 'explore' | 'profile' | 'databases' | 'more';

export interface NavTab {
  id: string;
  label: string;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: NavIcon;
  needsProfile: boolean;
  tabs: readonly NavTab[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  { id: 'report', label: 'Report', icon: 'report', needsProfile: false, tabs: [{ id: 'report', label: 'Trait Report' }] },
  { id: 'plan', label: 'Plan', icon: 'plan', needsProfile: true, tabs: [{ id: 'plan', label: 'Plan' }] },
  { id: 'ai', label: 'Ask AI', icon: 'ai', needsProfile: true, tabs: [{ id: 'ai', label: 'AI Consultation' }] },
  {
    id: 'explore',
    label: 'Explore',
    icon: 'explore',
    needsProfile: true,
    tabs: [
      { id: 'discovery', label: 'Discovery' },
      { id: 'map', label: 'Chromosome Map' },
      { id: 'browser', label: 'Raw Browser' },
      { id: 'research', label: 'Vector Research' },
      { id: 'agent', label: 'Research Agent' },
    ],
  },
  {
    id: 'profile',
    label: 'Profile',
    icon: 'profile',
    needsProfile: true,
    tabs: [
      { id: 'context', label: 'Context' },
      { id: 'diary', label: 'Diary' },
    ],
  },
  { id: 'databases', label: 'Databases', icon: 'databases', needsProfile: false, tabs: [{ id: 'databases', label: 'Databases' }] },
  {
    id: 'more',
    label: 'More',
    icon: 'more',
    needsProfile: false,
    tabs: [
      { id: 'help', label: 'Help' },
      { id: 'connections', label: 'Connections' },
      { id: 'mcp', label: 'MCP Integration' },
      { id: 'legal', label: 'Legal & Privacy' },
    ],
  },
];

/** Tabs that work with no DNA profile and no coordinate map. */
export const PROFILE_FREE_TABS: ReadonlySet<string> = new Set(['databases', 'help', 'connections', 'mcp', 'legal']);

export function groupForTab(tabId: string): NavGroup | undefined {
  return NAV_GROUPS.find((group) => group.tabs.some((tab) => tab.id === tabId));
}
