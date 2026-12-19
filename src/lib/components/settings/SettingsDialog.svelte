<!-- ./src/lib/components/settings/SettingsDialog.svelte -->
<script lang="ts">
  /*
  Purpose: One home for app-level preferences, split into three pages so nothing is a long scroll:
  General (appearance, library folder, connections), Data & updates (genome assembly and reference
  databases) and Marker packs.
  Inputs: open (bindable), onOpenConnections, and `liftover` / `referenceData`
  snippets rendered by the sidebar because it owns the catalog-sync state.
  Outputs: A native modal <dialog> (focus trap, Esc, inert backdrop for free).
  Styling lives in styles/components/settings-dialog.css (static sheet for WebKitGTK).
  */
  import type { Snippet } from 'svelte';
  import ThemeToggle from '../common/ThemeToggle.svelte';
  import LibraryPanel from '../sidebar/LibraryPanel.svelte';
  import MarkerPacksPanel from './MarkerPacksPanel.svelte';
  import StartupProfileSetting from './StartupProfileSetting.svelte';
  import type { GenomeSample } from '../../types/genomics';
  import '#lib/styles/components/settings-dialog.css';
  import '#lib/styles/components/library-panel.css';

  export type SettingsSection = 'general' | 'data' | 'packs';

  interface Props {
    open: boolean;
    /** Which page is showing. Bindable so the sidebar and home page can open Settings on the page that needs action. */
    section?: SettingsSection;
    runtimeAvailable?: boolean;
    /** The profiles that exist, for "Open at start". */
    samples?: Pick<GenomeSample, 'id' | 'name'>[];
    version?: string;
    liftover?: Snippet;
    referenceData?: Snippet;
    onOpenConnections?: () => void;
  }

  let {
    open = $bindable(false),
    section = $bindable<SettingsSection>('general'),
    runtimeAvailable = true,
    samples = [],
    version = '',
    liftover,
    referenceData,
    onOpenConnections,
  }: Props = $props();

  const PAGES: { id: SettingsSection; label: string; hint: string }[] = [
    { id: 'general', label: 'General', hint: 'Appearance, open at start, library folder, connections' },
    { id: 'data', label: 'Data & updates', hint: 'Reference databases and genome map' },
    { id: 'packs', label: 'Marker packs', hint: 'What your report checks, and its updates' },
  ];

  let dialogEl = $state<HTMLDialogElement | null>(null);

  $effect(() => {
    const el = dialogEl;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  });

  function close() {
    open = false;
  }

  function openConnections() {
    close();
    onOpenConnections?.();
  }

  function onBackdropClick(event: MouseEvent) {
    if (event.target === dialogEl) close();
  }

  function onNavKeydown(event: KeyboardEvent) {
    const index = PAGES.findIndex((page) => page.id === section);
    let next = index;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % PAGES.length;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + PAGES.length) % PAGES.length;
    else return;
    event.preventDefault();
    section = PAGES[next].id;
    (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }
</script>

<dialog
  bind:this={dialogEl}
  class="settings-dialog"
  aria-labelledby="settings-dialog-title"
  onclose={() => (open = false)}
  onclick={onBackdropClick}
>
  {#if open}
    <div class="settings-dialog-surface">
      <header class="settings-dialog-header">
        <h2 id="settings-dialog-title">Settings</h2>
        <button type="button" class="settings-dialog-close" aria-label="Close settings" onclick={close}>✕</button>
      </header>

      <div class="settings-dialog-layout">
        <div class="settings-nav" role="tablist" aria-label="Settings pages" aria-orientation="vertical">
          {#each PAGES as page (page.id)}
            <button
              type="button"
              role="tab"
              id={`settings-tab-${page.id}`}
              class="settings-nav-item"
              aria-selected={section === page.id}
              aria-controls={`settings-page-${page.id}`}
              tabindex={section === page.id ? 0 : -1}
              onclick={() => (section = page.id)}
              onkeydown={onNavKeydown}
            >
              <span class="settings-nav-label">{page.label}</span>
              <span class="settings-nav-hint">{page.hint}</span>
            </button>
          {/each}
        </div>

        <div class="settings-dialog-body" role="tabpanel" id={`settings-page-${section}`} aria-labelledby={`settings-tab-${section}`}>
          {#if section === 'general'}
            <section class="settings-section" aria-labelledby="settings-appearance">
              <h3 id="settings-appearance">Appearance</h3>
              <ThemeToggle />
            </section>

            <section class="settings-section" aria-labelledby="settings-startup">
              <h3 id="settings-startup">Open at start</h3>
              <StartupProfileSetting {samples} />
            </section>

            <section class="settings-section" aria-labelledby="settings-library">
              <h3 id="settings-library">Library folder</h3>
              <LibraryPanel />
            </section>

            {#if onOpenConnections}
              <section class="settings-section" aria-labelledby="settings-connections">
                <h3 id="settings-connections">Connections</h3>
                <div class="settings-row">
                  <p>Ollama and vector database endpoints, health, and model settings.</p>
                  <button type="button" class="btn btn-secondary btn-sm" onclick={openConnections} disabled={!runtimeAvailable}>
                    Open Connections
                  </button>
                </div>
              </section>
            {/if}
          {:else if section === 'data'}
            {#if liftover}
              <section class="settings-section" aria-labelledby="settings-assembly">
                <h3 id="settings-assembly">Genome assembly</h3>
                {@render liftover()}
              </section>
            {/if}
            {#if referenceData}
              <section class="settings-section" aria-labelledby="settings-data">
                <h3 id="settings-data">Reference databases</h3>
                <p class="settings-section-note">
                  These are public files your reports read. Nothing downloads on its own unless you choose automatic updates below. On a new install, the welcome screen's Step 2 does the first download.
                </p>
                {@render referenceData()}
              </section>
            {/if}
          {:else}
            <section class="settings-section" aria-labelledby="settings-packs">
              <h3 id="settings-packs">Marker packs</h3>
              <MarkerPacksPanel {runtimeAvailable} />
            </section>
          {/if}
        </div>
      </div>

      {#if version}
        <footer class="settings-dialog-footer">Genomics Caddy {version}</footer>
      {/if}
    </div>
  {/if}
</dialog>
