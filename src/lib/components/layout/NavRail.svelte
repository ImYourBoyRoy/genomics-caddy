<!-- ./src/lib/components/layout/NavRail.svelte -->
<script lang="ts">
  /*
  Purpose: The app's always-visible navigation: one icon and one word per destination, in the same place on every screen.
  On wide windows it is a rail at the far left; on narrow ones the same markup becomes a bar along the bottom.
  Inputs: the active group, whether a DNA profile is open, an optional status pill per group, and an open callback.
  Outputs: a labelled tablist. Tab ids match the ids the page's tabpanel points to.
  Styling lives in styles/components/nav-rail.css (static sheet so it is right on the first WebKitGTK paint).
  */
  import { NAV_GROUPS, type NavGroup } from './navGroups';
  import '#lib/styles/components/nav-rail.css';

  interface Pill {
    text: string;
    tone: 'running' | 'paused' | 'attention';
    /** What the pill means, for screen readers and the tooltip. */
    title: string;
  }

  interface Props {
    activeGroupId: string | undefined;
    hasProfile: boolean;
    pills?: Partial<Record<string, Pill>>;
    onOpen: (group: NavGroup) => void;
  }

  let { activeGroupId, hasProfile, pills = {}, onOpen }: Props = $props();

  const enabledGroups = $derived(NAV_GROUPS.filter((group) => hasProfile || !group.needsProfile));

  /** With no profile yet, the first destination is the setup guide. */
  function labelFor(group: NavGroup): string {
    return group.id === 'report' && !hasProfile ? 'Set up' : group.label;
  }

  function onKeydown(event: KeyboardEvent): void {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    const index = enabledGroups.findIndex((group) => group.id === activeGroupId);
    if (index < 0) return;
    event.preventDefault();
    const next = enabledGroups[(index + step + enabledGroups.length) % enabledGroups.length];
    onOpen(next);
    (event.currentTarget as HTMLElement).parentElement?.querySelector<HTMLElement>(`[data-nav="${next.id}"]`)?.focus();
  }
</script>

<div class="nav-rail no-print" role="tablist" aria-label="Primary views" aria-orientation="vertical">
  {#each NAV_GROUPS as group (group.id)}
    {@const single = group.tabs.length === 1}
    {@const active = activeGroupId === group.id}
    {@const enabled = hasProfile || !group.needsProfile}
    {@const pill = pills[group.id]}
    <button
      type="button"
      class="tab-btn nav-rail-item"
      class:active
      role="tab"
      data-nav={group.id}
      id={single ? `tab-${group.tabs[0].id}` : `group-${group.id}`}
      aria-selected={active}
      aria-controls={active ? (single ? `panel-${group.tabs[0].id}` : 'nav-subtabs') : undefined}
      tabindex={active ? 0 : -1}
      disabled={!enabled}
      title={enabled ? undefined : 'Add a DNA profile first'}
      onclick={() => onOpen(group)}
      onkeydown={onKeydown}
    >
      <svg class="nav-rail-icon" viewBox="0 0 24 24" aria-hidden="true">
        {#if group.icon === 'report'}
          <path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12h7M9 16h7" />
        {:else if group.icon === 'plan'}
          <path d="m4 6 1.5 1.5L8 5M4 13l1.5 1.5L8 12M4 20l1.5 1.5L8 19M12 6.5h8M12 13.5h8M12 20.5h8" />
        {:else if group.icon === 'ai'}
          <path d="M4 5h16v11H10l-4 4v-4H4z" /><path d="M9 10.5h.01M12 10.5h.01M15 10.5h.01" />
        {:else if group.icon === 'explore'}
          <circle cx="11" cy="11" r="6.5" /><path d="m16 16 5 5" />
        {:else if group.icon === 'profile'}
          <circle cx="12" cy="8" r="4" /><path d="M4.5 21c.6-4.2 3.6-6.5 7.5-6.5s6.9 2.3 7.5 6.5" />
        {:else if group.icon === 'databases'}
          <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" />
        {:else}
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        {/if}
      </svg>
      <span class="nav-rail-label">{labelFor(group)}</span>
      {#if pill}
        <span class="nav-rail-pill" data-tone={pill.tone} title={pill.title}>
          <span aria-hidden="true">{pill.text}</span><span class="visually-hidden">{pill.title}</span>
        </span>
      {/if}
    </button>
  {/each}
</div>
