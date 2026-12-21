<!-- ./src/lib/components/report/ReportChapterNav.svelte -->
<script lang="ts">
  /*
  Purpose: The sticky "Jump to" row of the Report tab: one short line of text-only links, one per chapter, that scrolls
  sideways with a soft fade at an edge when more is hidden. A link opens its chapter and scrolls to it. A quiet text
  button on the right expands or collapses every chapter. The link for the chapter being read is marked with aria-current.
  Inputs: the chapters to show, which are open, select and set-all callbacks. No counts are shown here (the chapters
  show their own).
  Notes: This is the ONE sticky strip of the Report tab: the profile header scrolls away there (theme.css,
  .content-header-scrolls), so the row sticks at the top. If the app header is sticky anyway (another layout), the row
  sticks just below it; the header is measured, not hard-coded, because its height changes with the window width. The
  row publishes the room the sticky bars take as --report-chapter-scroll-offset on its parent so every anchor on the
  Report scrolls clear of them. The row never wraps: it scrolls (no visible scrollbar), the fade shows only on a side
  that has more to reveal, and every link stays a real button in the tab order. Hidden when printing.
  Styling lives in styles/components/report-chapters.css (static sheet for WebKitGTK).
  */
  import '#lib/styles/components/report-chapters.css';
  import { scrollBehaviorForMotion } from './reportHome';
  import {
    allCollapsibleOpen,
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
  let scrollerEl = $state<HTMLElement | null>(null);
  let fadeStart = $state(false);
  let fadeEnd = $state(false);
  // The first chapter in reading order; the observer below moves it as the reader scrolls.
  let activeId = $state<ReportChapterId>('summary');
  let everythingOpen = $derived(
    allCollapsibleOpen(chapterOpen, chapters.map((chapter) => chapter.id)),
  );

  function select(id: ReportChapterId) {
    activeId = id;
    onSelect(id);
  }

  // Stick at the top, or just below the app header when that header is itself sticky, and tell the page how much room the
  // sticky bars take. A header that scrolls away (the Report tab) takes no room.
  $effect(() => {
    const nav = navEl;
    if (!nav) return;
    const header = document.querySelector<HTMLElement>('.content-header');
    const host = nav.parentElement;
    const update = () => {
      const headerIsSticky = !!header && ['sticky', 'fixed'].includes(getComputedStyle(header).position);
      const headerHeight = header && headerIsSticky ? Math.round(header.getBoundingClientRect().height) : 0;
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

  // Show a fade only on a side that has more links hidden behind it.
  function updateFade() {
    const scroller = scrollerEl;
    if (!scroller) return;
    fadeStart = scroller.scrollLeft > 1;
    fadeEnd = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1;
  }

  $effect(() => {
    const scroller = scrollerEl;
    if (!scroller) return;
    updateFade();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateFade);
    observer?.observe(scroller);
    const list = scroller.firstElementChild;
    if (list) observer?.observe(list);
    return () => observer?.disconnect();
  });

  // Keep the link for the chapter being read in view when the row scrolls sideways.
  $effect(() => {
    const scroller = scrollerEl;
    const current = activeId;
    if (!scroller) return;
    const link = scroller.querySelector<HTMLElement>(`[data-chapter-link="${current}"]`);
    if (!link) return;
    const left = link.offsetLeft - scroller.offsetLeft;
    const right = left + link.offsetWidth;
    const margin = 48;
    if (left < scroller.scrollLeft + margin) {
      scroller.scrollTo({ left: Math.max(0, left - margin), behavior: scrollBehaviorForMotion() });
    } else if (right > scroller.scrollLeft + scroller.clientWidth - margin) {
      scroller.scrollTo({ left: right - scroller.clientWidth + margin, behavior: scrollBehaviorForMotion() });
    }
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
        if (current) {
          activeId = current;
        } else if (order.length > 0) {
          // Above the first chapter (the hero is on screen): nothing is "being read" yet, so mark the first one.
          const first = document.querySelector<HTMLElement>('[data-report-chapter]');
          if (first && first.getBoundingClientRect().top > window.innerHeight * 0.2) activeId = order[0];
        }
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
  <span class="report-chapter-nav-label" aria-hidden="true">Jump to</span>
  <div
    class="report-chapter-nav-scroller"
    data-fade-start={fadeStart}
    data-fade-end={fadeEnd}
    bind:this={scrollerEl}
    onscroll={updateFade}
  >
    <ul class="report-chapter-nav-list">
      {#each chapters as chapter (chapter.id)}
        <li>
          <button
            type="button"
            class="report-chapter-chip"
            data-chapter-link={chapter.id}
            aria-current={activeId === chapter.id ? 'location' : undefined}
            onclick={() => select(chapter.id)}
          >
            {chapter.navLabel}
          </button>
        </li>
      {/each}
    </ul>
  </div>
  <button
    type="button"
    class="report-chapter-expand-all"
    aria-label={everythingOpen ? 'Collapse all chapters' : 'Expand all chapters'}
    onclick={() => onSetAll(!everythingOpen)}
  >
    {everythingOpen ? 'Collapse all' : 'Expand all'}
  </button>
</nav>
