// ./src/lib/utils/portal.ts

/**
 * Svelte action that re-parents a node to `document.body`.
 *
 * The printable clinician sheet uses this so print CSS can hide every other
 * top-level element of the app without touching the report layout.
 */
export function portal(node: HTMLElement): { destroy: () => void } {
  document.body.appendChild(node);
  return {
    destroy() {
      node.remove();
    },
  };
}
