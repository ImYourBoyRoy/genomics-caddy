<!-- ./src/lib/components/report/RecommendationThemeGroupList.svelte -->
<script lang="ts">
  /*
  Purpose: Render grouped recommendation themes for one area (food, supplements or activity) as labelled
  groups of RecommendationThemeCard in a two-column responsive grid. Each group shows its first few
  cards and a "Show N more" button for the rest, so a long list never becomes a wall.
  Inputs: groups (RecommendationThemeGroup[]) OR themes (flat RecommendationTheme[], split by polarity
  into "Lean toward", "Limit" and "Keep an eye on"), maxPerGroup, labelLevel, onJumpToMarker(linkIds).
  Outputs: Section per group with a label, blurb, count and cards. Renders nothing when there are no themes.
  Notes: Plain props only, no store access. Reusable for food, supplement and activity themes.
  */
  import '#lib/styles/components/recommendation-themes.css';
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

  let shownGroups = $derived.by<RecommendationThemeGroup[]>(() => {
    if (groups) return groups.filter((group) => group.themes.length > 0);
    return POLARITY_GROUPS.map((entry) => ({
      group_id: `polarity-${entry.polarity}`,
      label: entry.label,
      blurb: entry.blurb,
      themes: themes.filter((theme) => theme.polarity === entry.polarity),
    })).filter((group) => group.themes.length > 0);
  });

  let expanded = $state<Record<string, boolean>>({});
  let cardLevel = $derived(Math.min(labelLevel + 1, 6) as 3 | 4 | 5 | 6);
  let limit = $derived(Math.max(1, Math.floor(maxPerGroup)));

  function visibleThemes(group: RecommendationThemeGroup): RecommendationTheme[] {
    return expanded[group.group_id] ? group.themes : group.themes.slice(0, limit);
  }

  function toggle(groupId: string): void {
    expanded = { ...expanded, [groupId]: !expanded[groupId] };
  }
</script>

{#if shownGroups.length > 0}
  <div class="theme-groups">
    {#each shownGroups as group (group.group_id)}
      {@const hidden = Math.max(0, group.themes.length - limit)}
      {@const gridId = `${uid}-${group.group_id}`}
      <section class="theme-group" aria-labelledby="{gridId}-label">
        <header class="theme-group-head">
          <svelte:element this={`h${labelLevel}`} id="{gridId}-label" class="theme-group-label">
            {group.label}
            <span class="theme-group-count">{group.themes.length}</span>
          </svelte:element>
          {#if group.blurb}
            <p class="theme-group-blurb">{group.blurb}</p>
          {/if}
        </header>
        <ul class="theme-grid" id={gridId}>
          {#each visibleThemes(group) as theme (theme.theme_id)}
            <li class="theme-grid-item">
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
    {/each}
  </div>
{/if}
