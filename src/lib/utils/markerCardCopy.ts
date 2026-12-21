// ./src/lib/utils/markerCardCopy.ts
/*
Module Docstring:
Purpose: Plain, sentence-case copy for the small labels on the detail pages ("All markers by area"): the direction label, the
"counts N DNA spots" label, the one status a card header shows, and the one-sentence summary at the top of an open health area.
Responsibilities:
- Turn the stored direction label into plain words without changing what it claims.
- Pick the ONE status a card header shows next to its evidence level, and list the facts that status left out so the card's
  "Technical details" can still hold them (nothing is dropped, it is only moved).
- Map an evidence tier to the three plain levels of the shared evidence pill.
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

/** The three plain levels of the shared evidence pill (the same words as the first screen). */
export type CardEvidenceLevel = 'strong' | 'moderate' | 'early';

/**
 * The evidence level a marker card shows as a press-to-explain pill: tier A strong, B moderate, C early, exactly like the
 * summary's own bands. Tiers D (research only), E (safety boundary) and anything unknown return null, because "early" would
 * soften what those labels say; the card keeps its tier badge for them.
 */
export function cardEvidenceLevel(tier: string): CardEvidenceLevel | null {
  const band = String(tier ?? '').trim().charAt(0).toUpperCase();
  return band === 'A' ? 'strong' : band === 'B' ? 'moderate' : band === 'C' ? 'early' : null;
}

export interface CardStatus {
  kind: 'confirm' | 'severity' | 'direction' | 'spots';
  text: string;
  /** One line that explains the status; empty when it needs none. */
  help: string;
}

export interface CardLabelFact {
  term: string;
  text: string;
}

export interface CardLabelInput {
  severityClass: string;
  /** The plain label of the severity class ("Trait association detected", "Context-dependent", ...). */
  severityLabel: string;
  /** The stored direction label, or '' when the title already says it (nothing to show). */
  directionLabel: string;
  relatedCount: number;
  /**
   * True when the card opens a "Technical details" block that can hold the facts the header leaves out. A card for a variant
   * that was not detected has no body, so its one status is the severity label itself and nothing is left out of view.
   */
  hasDetails: boolean;
}

export interface CardLabelModel {
  /** At most one status for the header, beside the evidence level. */
  status: CardStatus | null;
  /** Facts the header does not show, for the "Technical details" data list. */
  details: CardLabelFact[];
}

/**
 * Decide the one status a card header shows. A result that must be confirmed with a clinical test always wins, because it
 * changes what the reader should do. Then the direction label (only when the title does not already say it), then "Counts N
 * DNA spots". Every other fact is returned in `details`, so the kind label ("Trait association detected") and the rest stay
 * on the card inside "Technical details" instead of crowding the header.
 */
export function cardLabelModel(input: CardLabelInput): CardLabelModel {
  const directionText = plainDirectionChip(input.directionLabel);
  const directionHelp = directionChipHelp(input.directionLabel);
  const spots = input.relatedCount > 1;
  const confirm = input.severityClass === 'confirmation_required';

  if (!input.hasDetails) {
    const text = input.severityLabel.trim();
    return { status: text ? { kind: 'severity', text, help: '' } : null, details: [] };
  }

  let status: CardStatus | null = null;
  if (confirm) status = { kind: 'confirm', text: input.severityLabel, help: '' };
  else if (directionText) status = { kind: 'direction', text: directionText, help: directionHelp };
  else if (spots) status = { kind: 'spots', text: relatedSpotsLabel(input.relatedCount), help: relatedSpotsHelp(input.relatedCount) };

  const details: CardLabelFact[] = [];
  if (!confirm && input.severityLabel.trim()) details.push({ term: 'Result type', text: input.severityLabel.trim() });
  if (directionText && status?.kind !== 'direction') {
    details.push({ term: 'Direction in studies', text: [directionText, directionHelp].filter(Boolean).join('. ') });
  }
  if (spots && status?.kind !== 'spots') details.push({ term: 'Combined entries', text: relatedSpotsHelp(input.relatedCount) });
  return { status, details };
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
