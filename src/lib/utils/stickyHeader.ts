/*
Purpose: Keep ONE thin sticky strip under the top of the window on every tab except the Report (the Report has its own
view bar and its header scrolls away, see theme.css .content-header-scrolls).
How: in a narrow (900px wide or less) or short (800px tall or less) window, `.content-header` sticks with a NEGATIVE top
(theme.css, `top: calc(-1 * var(--header-scroll-away))`), so the part above the strip scrolls off and only the strip
stays. Which part is "the strip" depends on the tab:
- a tab with a sub-bar (Explore, Profile, More): the sub-bar stays and the profile name scrolls away;
- a single-view tab (Plan, Ask AI, Databases): the profile name row is the strip and stays.
The main destinations are in the navigation rail, not in this header.
The header height changes with the window and the tab, so the distance is measured here, never hard-coded.
Publishes on the header's parent (the scrolling page):
- `--header-scroll-away`: pixels of the header that scroll off (0 on the Report);
- `--page-strip-height`: the full header height (0 on the Report). `scroll-padding-top` on the page uses it, so a link,
  an anchor or a focus change never lands under the strip. Print hides the header (print.css).
*/

export interface HeaderGeometry {
  /** True on the Report tab, whose header is static (it scrolls away entirely). */
  scrolls: boolean;
  headerHeight: number;
  /** Top of the sub-bar, measured from the top of the header; null when the tab has none. */
  stripTop: number | null;
}

/** The strip is never allowed to shrink below this many pixels. */
export const MIN_STRIP_PX = 32;

/** How many pixels of the header scroll off the top while the one strip stays stuck. */
export function headerScrollAway(geometry: HeaderGeometry): number {
  if (geometry.scrolls) return 0;
  const away = geometry.stripTop ?? 0;
  const room = Math.round(geometry.headerHeight) - MIN_STRIP_PX;
  return Math.max(0, Math.min(Math.round(away), room));
}

function top(element: Element | null, origin: number): number | null {
  return element ? element.getBoundingClientRect().top - origin : null;
}

export function measureHeader(header: HTMLElement, scrolls: boolean): HeaderGeometry {
  const box = header.getBoundingClientRect();
  return {
    scrolls,
    headerHeight: box.height,
    stripTop: top(header.querySelector('.tabs-advanced-strip'), box.top),
  };
}

export interface StickyHeaderOptions {
  scrolls: boolean;
  /** Changes with the tab so the action measures again even when the height happens to match. */
  tab: string;
}

/** Svelte action for `.content-header`: measures it and publishes the two variables on its parent. */
export function trackStickyHeader(header: HTMLElement, initial: StickyHeaderOptions) {
  let options = initial;
  const host = header.parentElement;

  const update = () => {
    if (!host) return;
    const geometry = measureHeader(header, options.scrolls);
    host.style.setProperty('--header-scroll-away', `${headerScrollAway(geometry)}px`);
    host.style.setProperty('--page-strip-height', options.scrolls ? '0px' : `${Math.round(geometry.headerHeight)}px`);
  };

  update();
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
  observer?.observe(header);
  window.addEventListener('resize', update);

  return {
    update(next: StickyHeaderOptions) {
      options = next;
      update();
    },
    destroy() {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      host?.style.removeProperty('--header-scroll-away');
      host?.style.removeProperty('--page-strip-height');
    },
  };
}
