// ./src/lib/utils/markerCardCopy.ts
/*
Module Docstring:
Purpose: Plain, sentence-case copy for the small labels on the detail pages ("All markers by area"): the direction chip, the
"counts N DNA spots" chip and the one-sentence summary at the top of an open health area.
Responsibilities:
- Turn the stored direction label into plain words without changing what it claims.
- Turn the section count parts into one readable sentence.
Key Inputs: strings already built by `layperson.ts` and `evidence.ts`; plain numbers.
Key Outputs: strings only. No genotype values, no ranking, no scoring.
Operational Notes: Presentation only. The stored labels stay as they are because other code matches on them.
*/

/** Direction labels the cards show as a chip, mapped to plainer words. Anything else is already plain. */
const DIRECTION_CHIP_WORDS: Record<string, string> = {
  'direction not established': 'Direction not known yet',
};

/** The direction chip text: the same claim as the stored label, in plain sentence case. */
export function plainDirectionChip(label: string): string {
  const text = String(label ?? '').trim();
  return DIRECTION_CHIP_WORDS[text.toLowerCase()] ?? text;
}

/** One line of help for the direction chip when the direction is not known; empty when the label needs none. */
export function directionChipHelp(label: string): string {
  return String(label ?? '').trim().toLowerCase() === 'direction not established'
    ? 'Studies have not shown whether this version raises or lowers the outcome.'
    : '';
}

/** Chip text for a card that stands for several related entries about the same place in the DNA. */
export function relatedSpotsLabel(count: number): string {
  return `Counts ${count} DNA spots`;
}

/** Help text for the related-spots chip. It says what the number is and nothing more. */
export function relatedSpotsHelp(count: number): string {
  return `This card combines ${count} related entries about the same part of your DNA, so it is shown once.`;
}

function pluralised(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * Plain wording for one simple section count part. The parts come from `getSimpleSectionSummaryParts`
 * ("1 possible association", "2 need confirmation", "3 trait findings", ...). Parts this does not know pass through.
 */
export function plainSectionCountPart(part: string): string {
  const text = part.trim();
  const protective = text.match(/^(\d+) possible protective associations?$/i);
  if (protective) return pluralised(Number(protective[1]), 'possible protective link', 'possible protective links');
  const possible = text.match(/^(\d+) possible associations?$/i);
  if (possible) return pluralised(Number(possible[1]), 'possible link', 'possible links');
  const confirm = text.match(/^(\d+) needs? confirmation$/i);
  if (confirm) return `${confirm[1]} to confirm`;
  const review = text.match(/^(\d+) needs? review$/i);
  if (review) return `${review[1]} to review`;
  return text;
}

/**
 * The summary line at the top of an open health area: "1 possible link, 2 to confirm, 21 not called."
 * Empty when there is nothing to count.
 */
export function sectionCountSentence(countParts: readonly string[], notCalledCount: number): string {
  const pieces = countParts.map(plainSectionCountPart).filter((piece) => piece !== '');
  if (notCalledCount > 0) pieces.push(`${notCalledCount} not called`);
  return pieces.length > 0 ? `${pieces.join(', ')}.` : '';
}
