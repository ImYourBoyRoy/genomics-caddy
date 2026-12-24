<!-- ./src/lib/components/report/ReportChapter.svelte -->
<script lang="ts">
  /*
  Purpose: One chapter of the Report tab. A collapsible region (real button, aria-expanded, aria-controls) with a
  title, a count and one plain sentence saying what the chapter is for. Review first is the entry point and renders
  without a toggle.
  Inputs: chapter id, count, open flag, onToggle, and the chapter content as children.
  Notes: A chapter body is built the first time its chapter is open (or when the page is about to print) and is then
  kept in the page and hidden with the `hidden` attribute, never removed, so nothing a reader opened is lost and print
  can show it again (the print rule in report-chapters.css reveals it). A chapter nobody has opened costs nothing:
  building every closed chapter on first open of a report was most of the wait (round 13, measured). Anything that
  jumps into a chapter must open it first (ReportView `openChapter`). Open state is owned and persisted by
  ReportView; the chapter map lives in utils/reportChapters.ts.
  Styling lives in styles/components/report-chapters.css (static sheet for WebKitGTK).
  */
  import type { Snippet } from 'svelte';
  import '#lib/styles/components/report-chapters.css';
  import {
    chapterBodyId,
    chapterCountLabel,
    chapterDefinition,
    chapterDomId,
    type ReportChapterId,
  } from '../../utils/reportChapters';

  interface Props {
    id: ReportChapterId;
    open: boolean;
    count?: number | null;
    onToggle: (open: boolean) => void;
    children: Snippet;
  }

  let { id, open, count = null, onToggle, children }: Props = $props();

  // Built once, on first open (or before print), then kept. `$effect.pre` sets it in the same pass as the open change,
  // so an opened chapter is in the page by the time it is painted.
  let built = $state(false);
  $effect.pre(() => {
    if (open) built = true;
  });

  let chapter = $derived(chapterDefinition(id));
  let domId = $derived(chapterDomId(id));
  let bodyId = $derived(chapterBodyId(id));
  let titleId = $derived(`${domId}-title`);
  let purposeId = $derived(`${domId}-purpose`);
</script>

<!-- Print from the browser menu or Ctrl+P: every chapter must be in the page, built or not. -->
<svelte:window onbeforeprint={() => (built = true)} />

{#if chapter.collapsible}
  <section
    id={domId}
    class="report-chapter"
    data-report-chapter={id}
    data-open={open}
    aria-labelledby={titleId}
  >
    <h2 class="report-chapter-heading">
      <button
        type="button"
        class="report-chapter-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        aria-describedby={purposeId}
        onclick={() => onToggle(!open)}
      >
        <span class="report-chapter-chevron" aria-hidden="true"></span>
        <span class="report-chapter-title" id={titleId}>{chapter.title}</span>
        {#if count !== null}
          <span class="report-chapter-count">{chapterCountLabel(id, count)}</span>
        {/if}
      </button>
    </h2>
    <p class="report-chapter-purpose" id={purposeId}>{chapter.purpose}</p>
    <div class="report-chapter-body" id={bodyId} hidden={!open}>
      {#if built}
        {@render children()}
      {/if}
    </div>
  </section>
{:else}
  <section
    id={domId}
    class="report-chapter report-chapter-static"
    data-report-chapter={id}
    data-open="true"
    aria-label={chapter.title}
  >
    {@render children()}
  </section>
{/if}
