// ./src/lib/utils/sectionAccordion.ts
/*
Purpose: Keep at most one health area open in "All findings", so the list never becomes one long wall.
Outputs: pure state helpers over the "section name -> collapsed" record. No DOM, no storage, no genotype values.
*/

export type SectionCollapsedState = Record<string, boolean>;

/** Open or close one section. Opening it closes every other section. */
export function withSectionCollapsed(
  state: SectionCollapsedState,
  sectionName: string,
  isCollapsed: boolean,
): SectionCollapsedState {
  if (isCollapsed) return { ...state, [sectionName]: true };
  const next: SectionCollapsedState = {};
  for (const name of Object.keys(state)) next[name] = true;
  next[sectionName] = false;
  return next;
}

/** Keep only the first open section, for choices saved when several could be open at once. */
export function keepOneOpen(state: SectionCollapsedState, order: readonly string[]): SectionCollapsedState {
  const open = order.find((name) => state[name] === false);
  return open === undefined ? { ...state } : withSectionCollapsed(state, open, false);
}
