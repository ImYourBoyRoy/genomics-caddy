<!-- ./src/lib/components/report/GeneScreenPanel.svelte -->
<script lang="ts">
  /*
  Purpose: Rare-syndrome gene screen on the report. Lets a person look up a gene (SYNGAP1, SCN2A, BRCA1) or a
  condition and see, per gene, whether a pathogenic variant was found and how much of the gene their file could
  actually read. "None found" is never presented as "ruled out".
  Inputs: the report's gene screen (counts and condition names only). Outputs: none.
  */
  import type { GeneScreen } from '../../types/genomics';
  import { describeGene, filterGeneScreen, geneScreenCaveat, geneScreenHeadline } from '../../utils/geneScreen';

  interface Props {
    screen: GeneScreen;
  }

  const INITIAL_VISIBLE = 6;
  const SEARCH_VISIBLE = 40;
  const SHOW_ALL_VISIBLE = 100;

  let { screen }: Props = $props();
  let query = $state('');
  let showAll = $state(false);

  const searching = $derived(query.trim().length > 0);
  const matches = $derived(filterGeneScreen(screen.entries, query));
  const findings = $derived(screen.entries.filter((entry) => entry.status === 'variant_found'));
  const visible = $derived(
    searching
      ? matches.slice(0, SEARCH_VISIBLE)
      : showAll
        ? screen.entries.slice(0, SHOW_ALL_VISIBLE)
        : screen.entries.slice(0, Math.max(INITIAL_VISIBLE, findings.length)),
  );
  const hiddenCount = $derived(searching ? Math.max(0, matches.length - SEARCH_VISIBLE) : Math.max(0, screen.entries.length - visible.length));
</script>

{#if screen.entries.length > 0}
  <section class="gene-screen summary-card card" aria-labelledby="gene-screen-title">
    <header class="gene-screen-head">
      <h3 id="gene-screen-title">Rare syndromes &amp; gene screen</h3>
      <p class="gene-screen-headline" class:gene-screen-headline-found={screen.genes_with_findings > 0}>{geneScreenHeadline(screen)}</p>
      <p class="gene-screen-caveat">{geneScreenCaveat(screen)}</p>
    </header>

    <label class="gene-screen-search">
      <span class="gene-screen-search-label">Look up a gene or syndrome</span>
      <input type="search" bind:value={query} placeholder="SYNGAP1, tuberous sclerosis, BRCA2…" autocomplete="off" spellcheck="false" />
    </label>

    <p class="gene-screen-live" role="status" aria-live="polite">
      {#if searching}
        {matches.length === 0 ? 'No screened gene or condition matches that.' : `${matches.length.toLocaleString()} ${matches.length === 1 ? 'match' : 'matches'}`}
      {/if}
    </p>

    <ul class="gene-screen-list">
      {#each visible as entry (entry.gene)}
        {@const text = describeGene(entry)}
        <li class="gene-screen-item" data-tone={text.tone}>
          <div class="gene-screen-gene">
            <strong>{entry.gene}</strong>
            <span class="gene-screen-chip" data-tone={text.tone}>{text.headline}</span>
          </div>
          {#if entry.conditions.length}
            <p class="gene-screen-conditions">{entry.conditions.join(' · ')}</p>
          {/if}
          <p class="gene-screen-detail">{text.detail}</p>
        </li>
      {/each}
    </ul>

    {#if !searching && !showAll && hiddenCount > 0}
      <button type="button" class="gene-screen-more" onclick={() => (showAll = true)}>Show more of the {screen.entries.length.toLocaleString()} screened genes</button>
    {:else if !searching && showAll && screen.entries.length > INITIAL_VISIBLE}
      {#if hiddenCount > 0}
        <p class="gene-screen-caveat">Showing the first {SHOW_ALL_VISIBLE} of {screen.entries.length.toLocaleString()}. Search for any other gene or syndrome by name.</p>
      {/if}
      <button type="button" class="gene-screen-more" onclick={() => (showAll = false)}>Show fewer</button>
    {:else if searching && hiddenCount > 0}
      <p class="gene-screen-caveat">{hiddenCount.toLocaleString()} more match. Type more of the name to narrow it.</p>
    {/if}
  </section>
{/if}

<style>
  .gene-screen {
    min-width: 0;
    margin: 0 0 0.8rem;
    padding: 0.9rem 1rem;
    border: 1px solid var(--border-subtle, rgba(120, 130, 145, 0.22));
    border-radius: 0.85rem;
    background: var(--surface-card, var(--card-bg, rgba(255, 255, 255, 0.025)));
    display: grid;
    gap: 0.65rem;
  }
  .gene-screen-head { display: grid; gap: 0.25rem; }
  .gene-screen-head h3 { margin: 0; color: var(--text-primary); font-size: 1rem; font-weight: 680; }
  .gene-screen-headline { margin: 0; color: var(--text-primary); font-weight: 600; }
  .gene-screen-headline-found { color: var(--accent-strong, var(--accent-primary)); }
  .gene-screen-caveat { margin: 0; color: var(--text-secondary); font-size: 0.88rem; line-height: 1.45; }
  .gene-screen-search { display: grid; gap: 0.3rem; }
  .gene-screen-search-label { color: var(--text-secondary); font-size: var(--ds-fs-small); }
  .gene-screen-search input {
    width: 100%;
    min-width: 0;
    padding: 0.55rem 0.7rem;
    border: 1px solid var(--border-color, var(--border-subtle));
    border-radius: 0.6rem;
    background: var(--surface-control, transparent);
    color: var(--text-primary);
    font: inherit;
  }
  .gene-screen-search input:focus-visible { outline: 2px solid var(--accent-strong, var(--accent-primary)); outline-offset: 2px; }
  .gene-screen-live { margin: 0; min-height: 1.1em; color: var(--text-secondary); font-size: var(--ds-fs-small); }
  .gene-screen-list { display: grid; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
  .gene-screen-item {
    display: grid;
    gap: 0.2rem;
    min-width: 0;
    padding: 0.65rem 0.8rem;
    border: 1px solid var(--border-subtle, rgba(120, 130, 145, 0.22));
    border-left-width: 3px;
    border-radius: 0.7rem;
    overflow-wrap: anywhere;
  }
  .gene-screen-item[data-tone='found'] { border-left-color: var(--accent-strong, var(--accent-primary)); }
  .gene-screen-item[data-tone='covered'] { border-left-color: var(--success, #3aa675); }
  .gene-screen-item[data-tone='limited'] { border-left-color: var(--warning, #c9962b); }
  .gene-screen-gene { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; color: var(--text-primary); }
  .gene-screen-chip {
    padding: 0.1rem 0.5rem;
    border: 1px solid var(--border-subtle, rgba(120, 130, 145, 0.3));
    border-radius: 999px;
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
  }
  .gene-screen-chip[data-tone='found'] { color: var(--text-primary); border-color: var(--accent-strong, var(--accent-primary)); }
  .gene-screen-conditions { margin: 0; color: var(--text-secondary); font-size: var(--ds-fs-small); }
  .gene-screen-detail { margin: 0; color: var(--text-primary); font-size: 0.88rem; line-height: 1.45; }
  .gene-screen-more {
    justify-self: start;
    padding: 0.3rem 0;
    border: 0;
    background: none;
    color: var(--accent-strong, var(--accent-primary));
    font: inherit;
    cursor: pointer;
    text-decoration: underline;
  }
  .gene-screen-more:focus-visible { outline: 2px solid var(--accent-strong, var(--accent-primary)); outline-offset: 3px; border-radius: 0.25rem; }
</style>
