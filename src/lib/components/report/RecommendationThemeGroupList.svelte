<!-- ./src/lib/components/report/RecommendationThemeGroupList.svelte -->
<script lang="ts">
  /*
  Purpose: Render grouped recommendation themes for one area (food, supplements or activity) as labelled
  groups of RecommendationThemeCard in a two-column responsive grid. Each group shows its first few
  cards and a "Show N more" button for the rest, so a long list never becomes a wall.
  Inputs: groups (RecommendationThemeGroup[]) OR themes (flat RecommendationTheme[], split by polarity
  into "Lean toward", "Limit" and "Keep an eye on"), maxPerGroup, labelLevel, onJumpToMarker(linkIds).
  Outputs: Section per group with a label, blurb, count and cards. Renders nothing when there are no themes.
  Two-tier mode: when any flat theme carries `specificity`, themes that rest on a specific DNA result come
  first (open) under "Based on a specific DNA result", and the broad healthy habits follow in a disclosure
  ("General healthy habits your results lean toward (N)"), collapsed by default. The polarity groups and
  "Show N more" work inside each tier. With no specificity anywhere, or with named `groups`, it behaves as before.
  When no theme is specific the general tier is shown open, since a closed disclosure would hide everything.
  Notes: Plain props only, no store access. Reusable for food, supplement and activity themes.
  */
  import '#lib/styles/components/recommendation-themes.css';
  import '#lib/styles/components/recommendation-theme-guide.css';
  import type {
    RecommendationTheme,
    RecommendationThemeGroup,
    RecommendationThemePolarity,
  } from '../../utils/recommendationThemes.types';
  import RecommendationThemeCard from './RecommendationThemeCard.svelte';

  interface Props {
    groups?: RecommendationThemeGroup[];
    themes?: RecommendationTheme[];
    /** Cards shown per group before "Show N more". */
    maxPerGroup?: number;
    /** Heading level of each group label; cards use the next level. */
    labelLevel?: 2 | 3 | 4 | 5;
    onJumpToMarker?: (linkIds: string[]) => void;
  }

  let { groups, themes = [], maxPerGroup = 6, labelLevel = 3, onJumpToMarker }: Props = $props();

  const uid = $props.id();

  const POLARITY_GROUPS: { polarity: RecommendationThemePolarity; label: string; blurb: string }[] = [
    { polarity: 'do', label: 'Lean toward', blurb: 'Choices your results point toward.' },
    { polarity: 'limit', label: 'Limit', blurb: 'Choices your results suggest cutting back on.' },
    { polarity: 'watch', label: 'Keep an eye on', blurb: 'Worth watching. A doctor can help if it matters to you.' },
  ];

  function polarityGroups(source: RecommendationTheme[], prefix: string): RecommendationThemeGroup[] {
    return POLARITY_GROUPS.map((entry) => ({
      group_id: `${prefix}polarity-${entry.polarity}`,
      label: entry.label,
      blurb: entry.blurb,
      themes: source.filter((theme) => theme.polarity === entry.polarity),
    })).filter((group) => group.themes.length > 0);
  }

  // Two tiers apply to the flat list only, and only when the engine classified at least one theme.
  let tiered = $derived(!groups && themes.some((theme) => !!theme.specificity));
  let specificThemes = $derived(themes.filter((theme) => theme.specificity === 'specific'));
  let generalThemes = $derived(themes.filter((theme) => theme.specificity !== 'specific'));
  let specificGroups = $derived(polarityGroups(specificThemes, 'specific-'));
  let generalGroups = $derived(polarityGroups(generalThemes, 'general-'));

  let shownGroups = $derived.by<RecommendationThemeGroup[]>(() => {
    if (groups) return groups.filter((group) => group.themes.length > 0);
    return polarityGroups(themes, '');
  });

  let generalOpen = $state(false);
  let showGeneral = $derived(generalOpen || specificThemes.length === 0);

  let expanded = $state<Record<string, boolean>>({});
  // In two-tier mode the tier title takes labelLevel, the polarity groups the next level, the cards the one after.
  let groupLevel = $derived((tiered ? Math.min(labelLevel + 1, 6) : labelLevel) as 2 | 3 | 4 | 5 | 6);
  let cardLevel = $derived(Math.min(groupLevel + 1, 6) as 3 | 4 | 5 | 6);
  let limit = $derived(Math.max(1, Math.floor(maxPerGroup)));

  // Cards past the limit stay in the page with the hidden attribute (never removed), so a printed report lists all.
  function isHiddenCard(group: RecommendationThemeGroup, index: number): boolean {
    return !expanded[group.group_id] && index >= limit;
  }

  function toggle(groupId: string): void {
    expanded = { ...expanded, [groupId]: !expanded[groupId] };
  }
</script>

{#snippet groupSection(group: RecommendationThemeGroup)}
  {@const hidden = Math.max(0, group.themes.length - limit)}
  {@const gridId = `${uid}-${group.group_id}`}
  <section class="theme-group" aria-labelledby="{gridId}-label">
    <header class="theme-group-head">
      <svelte:element this={`h${groupLevel}`} id="{gridId}-label" class="theme-group-label">
        {group.label}
        <span class="theme-group-count">{group.themes.length}</span>
      </svelte:element>
      {#if group.blurb}
        <p class="theme-group-blurb">{group.blurb}</p>
      {/if}
    </header>
    <ul class="theme-grid" id={gridId}>
      {#each group.themes as theme, index (theme.theme_id)}
        <li class="theme-grid-item" hidden={isHiddenCard(group, index)}>
          <RecommendationThemeCard {theme} {onJumpToMarker} headingLevel={cardLevel} />
        </li>
      {/each}
    </ul>
    {#if hidden > 0}
      <button
        type="button"
        class="theme-more-button"
        aria-expanded={!!expanded[group.group_id]}
        aria-controls={gridId}
        onclick={() => toggle(group.group_id)}
      >
        {expanded[group.group_id] ? 'Show fewer' : `Show ${hidden} more`}
      </button>
    {/if}
  </section>
{/snippet}

{#if tiered}
  <div class="theme-groups">
    {#if specificThemes.length > 0}
      <section class="theme-tier" aria-labelledby="{uid}-tier-specific">
        <svelte:element this={`h${labelLevel}`} id="{uid}-tier-specific" class="theme-tier-title">
          Based on a specific DNA result
          <span class="theme-group-count">{specificThemes.length}</span>
        </svelte:element>
        {#each specificGroups as group (group.group_id)}
          {@render groupSection(group)}
        {/each}
      </section>
    {/if}
    {#if generalThemes.length > 0}
      <section class="theme-tier" data-tier="general" aria-labelledby="{uid}-tier-general">
        {#if specificThemes.length > 0}
          <svelte:element this={`h${labelLevel}`} id="{uid}-tier-general" class="theme-tier-title">
            <button
              type="button"
              class="theme-tier-toggle"
              aria-expanded={generalOpen}
              aria-controls="{uid}-tier-general-body"
              onclick={() => (generalOpen = !generalOpen)}
            >
              <span class="theme-tier-caret" aria-hidden="true">{generalOpen ? '\u25BE' : '\u25B8'}</span>
              General healthy habits your results lean toward ({generalThemes.length})
            </button>
          </svelte:element>
        {:else}
          <svelte:element this={`h${labelLevel}`} id="{uid}-tier-general" class="theme-tier-title">
            General healthy habits your results lean toward
            <span class="theme-group-count">{generalThemes.length}</span>
          </svelte:element>
        {/if}
        <!-- Always in the page (hidden while closed) so a printed report shows the general habits too. -->
        <div class="theme-tier-body" id="{uid}-tier-general-body" hidden={!showGeneral}>
          {#each generalGroups as group (group.group_id)}
            {@render groupSection(group)}
          {/each}
        </div>
      </section>
    {/if}
  </div>
{:else if shownGroups.length > 0}
  <div class="theme-groups">
    {#each shownGroups as group (group.group_id)}
      {@render groupSection(group)}
    {/each}
  </div>
{/if}
