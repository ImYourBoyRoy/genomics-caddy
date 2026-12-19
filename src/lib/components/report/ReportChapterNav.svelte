<!-- ./src/lib/components/report/ReportChapterNav.svelte -->
<script lang="ts">
  /*
  Purpose: Compact sticky in-page navigation for the Report tab. One chip per chapter with a count badge; a chip
  opens its chapter and scrolls to it. A single control expands or collapses every chapter. The chip for the chapter
  being read is marked with aria-current.
  Inputs: the chapters to show (with counts), which are open, select and set-all callbacks.
  Notes: Sticks below the app's own sticky header; the offset is measured, not hard-coded, because that header's
  height changes with the window width. It also publishes the same offset as --report-chapter-scroll-offset on its
  parent so anchors inside chapters scroll clear of both sticky bars. Hidden when printing.
  Styling lives in styles/components/report-chapters.css (static sheet for WebKitGTK).
  */
  import '#lib/styles/components/report-chapters.css';
  import {
    allCollapsibleOpen,
    chapterCountLabel,
    type ReportChapterId,
    type ReportChapterOpenState,
    type ReportChapterSummary,
  } from '../../utils/reportChapters';

  interface Props {
    chapters: ReportChapterSummary[];
    chapterOpen: ReportChapterOpenState;
    onSelect: (id: ReportChapterId) => void;
    onSetAll: (open: boolean) => void;
  }

  let { chapters, chapterOpen, onSelect, onSetAll }: Props = $props();

  let navEl = $state<HTMLElement | null>(null);
  let activeId = $state<ReportChapterId>('review');
  let everythingOpen = $derived(
    allCollapsibleOpen(chapterOpen, chapters.map((chapter) => chapter.id)),
  );

  function select(id: ReportChapterId) {
    activeId = id;
    onSelect(id);
  }

  // Stick just below the app header and tell the page how much room the two sticky bars take.
  $effect(() => {
    const nav = navEl;
    if (!nav) return;
    const header = document.querySelector<HTMLElement>('.content-header');
    const host = nav.parentElement;
    const update = () => {
      const headerHeight = header ? Math.round(header.getBoundingClientRect().height) : 0;
      nav.style.top = `${headerHeight}px`;
      const navHeight = Math.round(nav.getBoundingClientRect().height);
      host?.style.setProperty('--report-chapter-scroll-offset', `${headerHeight + navHeight + 12}px`);
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(nav);
    if (header) observer?.observe(header);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      host?.style.removeProperty('--report-chapter-scroll-offset');
    };
  });

  // Mark the chapter being read: the first chapter crossing a band near the top of the window.
  $effect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const order = chapters.map((chapter) => chapter.id);
    const inBand = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.reportChapter ?? '';
          if (entry.isIntersecting) inBand.add(id);
          else inBand.delete(id);
        }
        const current = order.find((id) => inBand.has(id));
        if (current) activeId = current;
      },
      { rootMargin: '-20% 0px -65% 0px' },
    );
    for (const element of document.querySelectorAll<HTMLElement>('[data-report-chapter]')) {
      observer.observe(element);
    }
    return () => observer.disconnect();
  });
</script>

<nav class="report-chapter-nav no-print" aria-label="Report chapters" bind:this={navEl}>
  <ul class="report-chapter-nav-list">
    {#each chapters as chapter (chapter.id)}
      <li>
        <button
          type="button"
          class="report-chapter-chip"
          aria-current={activeId === chapter.id ? 'location' : undefined}
          aria-label={chapter.count === null
            ? chapter.navLabel
            : `${chapter.navLabel}, ${chapterCountLabel(chapter.id, chapter.count)}`}
          onclick={() => select(chapter.id)}
        >
          <span class="report-chapter-chip-label">{chapter.navLabel}</span>
          {#if chapter.count !== null}
            <span class="report-chapter-chip-count" aria-hidden="true">{chapter.count.toLocaleString('en-US')}</span>
          {/if}
        </button>
      </li>
    {/each}
  </ul>
  <button
    type="button"
    class="report-chapter-expand-all"
    aria-label={everythingOpen ? 'Collapse all chapters' : 'Expand all chapters'}
    onclick={() => onSetAll(!everythingOpen)}
  >
    {everythingOpen ? 'Collapse all' : 'Expand all'}
  </button>
</nav>
