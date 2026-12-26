// ./src/lib/utils/modalFocus.ts
/*
Module Docstring:
Purpose: Keyboard focus rules for modal dialogs that are not native <dialog> elements.
Responsibilities:
- Move focus into the dialog when it opens and give it back to the opener when it closes.
- Keep Tab and Shift+Tab inside the dialog while it is open.
- Close on Escape when the dialog supplies a close handler.
Key Inputs: the dialog container element and an optional Escape handler.
Key Outputs: a Svelte attachment (`{@attach modalFocus({ onEscape })}`) and the pure helpers it uses.
Operational Notes: `nextTrapIndex` is pure so the wrap-around rule is unit tested without a browser.
*/

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** Index to move focus to when Tab would leave the dialog, or null when the browser should move focus normally. */
export function nextTrapIndex(count: number, activeIndex: number, backwards: boolean): number | null {
  if (count <= 0) return null;
  if (activeIndex < 0) return backwards ? count - 1 : 0;
  if (backwards && activeIndex === 0) return count - 1;
  if (!backwards && activeIndex === count - 1) return 0;
  return null;
}

function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true',
  );
}

/** Keep Tab inside `container`. Call from the dialog's keydown handler. */
export function trapTab(event: KeyboardEvent, container: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const items = focusableIn(container);
  if (items.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }
  const active = document.activeElement instanceof HTMLElement ? items.indexOf(document.activeElement) : -1;
  const target = nextTrapIndex(items.length, active, event.shiftKey);
  if (target !== null) {
    event.preventDefault();
    items[target].focus();
  }
}

/** Svelte attachment: focus the first control on open, trap Tab, close on Escape, restore focus on close. */
export function modalFocus(options: { onEscape?: () => void } = {}) {
  return (node: HTMLElement) => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = focusableIn(node)[0];
    (first ?? node).focus();
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && options.onEscape) {
        event.preventDefault();
        event.stopPropagation();
        options.onEscape();
        return;
      }
      trapTab(event, node);
    };
    node.addEventListener('keydown', onKeydown);
    return () => {
      node.removeEventListener('keydown', onKeydown);
      if (opener?.isConnected) opener.focus();
    };
  };
}
