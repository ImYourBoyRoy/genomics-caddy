<!-- ./src/lib/components/common/ViewBar.svelte -->
<script lang="ts" generics="Id extends string">
  /*
  Purpose: The one way a page is split into views (Report: Overview / Conditions / All findings; Plan: Next steps / By
  topic). Same place, same look everywhere, with an optional slot on the right for page tools.
  It is a labelled navigation with aria-current, not a second tablist, so a page keeps exactly one selected tab.
  Styling lives in styles/components/view-bar.css.
  */
  import type { Snippet } from 'svelte';
  import '#lib/styles/components/view-bar.css';

  interface Props {
    label: string;
    views: readonly { id: Id; label: string; count?: number | null }[];
    active: Id;
    onSelect: (id: Id) => void;
    tools?: Snippet;
  }

  let { label, views, active, onSelect, tools }: Props = $props();
</script>

<div class="view-bar no-print">
  <nav class="view-bar-views" aria-label={label}>
    {#each views as view (view.id)}
      <button type="button" class="view-bar-item" aria-current={active === view.id ? 'page' : undefined} onclick={() => onSelect(view.id)}>
        {view.label}{#if view.count != null}<span class="view-bar-count">{view.count.toLocaleString()}</span>{/if}
      </button>
    {/each}
  </nav>
  {#if tools}<div class="view-bar-tools">{@render tools()}</div>{/if}
</div>
