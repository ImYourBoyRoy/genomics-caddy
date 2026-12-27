// ./src/lib/utils/keepInPlace.ts
/*
Purpose: Keep a clicked row where it is on screen while something above it closes. Browsers differ in whether they do this
themselves (WebKit does not), so the page would otherwise jump and the reader would lose the row they pressed.
Inputs: the element to hold still and the state change to make. Side effect: scrolls the nearest scrolling parent.
*/
import { tick } from 'svelte';

export async function keepInPlace(element: HTMLElement | null, change: () => void): Promise<void> {
  const topBefore = element?.getBoundingClientRect().top;
  change();
  await tick();
  if (!element || topBefore === undefined) return;
  const moved = element.getBoundingClientRect().top - topBefore;
  if (Math.abs(moved) < 1) return;
  let scroller = element.parentElement;
  while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
  (scroller ?? document.scrollingElement)?.scrollBy({ top: moved, behavior: 'instant' });
}
