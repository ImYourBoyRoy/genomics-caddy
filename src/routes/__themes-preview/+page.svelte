<script lang="ts">
  /*
    Dev-only visual check for grouped recommendation themes (synthetic fixtures, no DNA data).
    Open with: pnpm run dev → http://127.0.0.1:5173/__themes-preview
  */
  import '#lib/styles/theme.css';
  import RecommendationThemeGroupList from '#lib/components/report/RecommendationThemeGroupList.svelte';
  import RecommendationThemeCard from '#lib/components/report/RecommendationThemeCard.svelte';
  import {
    ACTIVITY_THEMES,
    FOOD_GROUPS,
    FOOD_THEMES,
    OVERFLOW_THEME,
    SUPPLEMENT_THEMES,
  } from '#lib/dev/themePreviewFixtures.js';

  const WIDTHS = [
    { id: 'full', label: 'Full width', css: '100%' },
    { id: '1865', label: '1865 px', css: '1865px' },
    { id: '640', label: '640 px', css: '640px' },
  ] as const;

  let scheme = $state<'dark' | 'light'>('dark');
  let width = $state<(typeof WIDTHS)[number]['id']>('full');
  let lastJump = $state('Nothing pressed yet.');

  let frameWidth = $derived(WIDTHS.find((entry) => entry.id === width)?.css ?? '100%');

  $effect(() => {
    document.documentElement.dataset.theme = scheme;
  });

  function onJump(linkIds: string[]): void {
    lastJump = `onJumpToMarker(${JSON.stringify(linkIds)})`;
  }
</script>

<svelte:head>
  <title>Recommendation themes preview · Genomics Caddy</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

{#if !import.meta.env.DEV}
  <main class="preview-gate">
    <h1>Themes preview unavailable</h1>
    <p>This visual check is available in the Vite development server.</p>
    <a href="/">Return home</a>
  </main>
{:else}
  <main class="preview-page">
    <header class="preview-header">
      <h1>Grouped recommendations</h1>
      <p>Synthetic fixtures only. Food shows the flat list (split by polarity) and a named-group list.</p>
      <div class="preview-controls">
        <div role="group" aria-label="Color scheme">
          <button type="button" aria-pressed={scheme === 'dark'} onclick={() => (scheme = 'dark')}>Dark</button>
          <button type="button" aria-pressed={scheme === 'light'} onclick={() => (scheme = 'light')}>Light</button>
        </div>
        <div role="group" aria-label="Frame width">
          {#each WIDTHS as entry (entry.id)}
            <button type="button" aria-pressed={width === entry.id} onclick={() => (width = entry.id)}>{entry.label}</button>
          {/each}
        </div>
        <output class="preview-jump">{lastJump}</output>
      </div>
    </header>

    <div class="preview-frame" style:max-width={frameWidth}>
      <section class="preview-section">
        <h2>Food (flat themes, split by polarity)</h2>
        <RecommendationThemeGroupList themes={FOOD_THEMES} onJumpToMarker={onJump} />
      </section>

      <section class="preview-section">
        <h2>Food (named groups, 3 per group)</h2>
        <RecommendationThemeGroupList groups={FOOD_GROUPS} maxPerGroup={3} onJumpToMarker={onJump} />
      </section>

      <section class="preview-section">
        <h2>Supplements</h2>
        <RecommendationThemeGroupList themes={SUPPLEMENT_THEMES} onJumpToMarker={onJump} />
      </section>

      <section class="preview-section">
        <h2>Activity</h2>
        <RecommendationThemeGroupList themes={ACTIVITY_THEMES} onJumpToMarker={onJump} />
      </section>

      <section class="preview-section">
        <h2>Overflow stress (long unbroken text)</h2>
        <RecommendationThemeCard theme={OVERFLOW_THEME} onJumpToMarker={onJump} headingLevel={3} />
      </section>
    </div>
  </main>
{/if}

<style>
  .preview-page {
    min-height: 100dvh;
    box-sizing: border-box;
    padding: clamp(1rem, 3vw, 2rem);
    background: var(--bg-primary);
    color: var(--text-primary);
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .preview-header h1 { margin: 0 0 0.3rem; font-size: 1.5rem; }
  .preview-header p { margin: 0 0 0.8rem; color: var(--text-secondary); font-size: 0.85rem; }

  .preview-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem 1rem;
    margin-bottom: 1.2rem;
  }

  .preview-controls [role="group"] { display: inline-flex; gap: 0.3rem; }

  .preview-controls button {
    padding: 0.3rem 0.8rem;
    border: 1px solid var(--border-color);
    border-radius: 999px;
    background: var(--surface-card);
    color: var(--text-secondary);
    font: inherit;
    font-size: 0.78rem;
    cursor: pointer;
  }

  .preview-controls button[aria-pressed="true"] {
    border-color: var(--accent-border);
    background: var(--accent-soft);
    color: var(--text-primary);
  }

  .preview-controls button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
  .preview-jump { color: var(--text-muted); font-size: 0.74rem; overflow-wrap: anywhere; }

  .preview-frame {
    display: flex;
    min-width: 0;
    box-sizing: border-box;
    flex-direction: column;
    gap: 1.6rem;
    margin-inline: auto;
    padding: 1rem;
    border: 1px dashed var(--border-strong);
    border-radius: 0.8rem;
  }

  .preview-section { min-width: 0; }
  .preview-section h2 { margin: 0 0 0.6rem; color: var(--text-secondary); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; }
  .preview-gate { padding: 2rem; color: var(--text-primary); }
</style>
