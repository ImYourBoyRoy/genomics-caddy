/**
 * Normalize user-facing labels for deterministic local UI automation.
 * Emoji and punctuation are presentation details, not part of the label's
 * semantic match.
 */
export function normalizeUiLabel(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

export type GeneticSexLabel = 'Female' | 'Male' | 'Unknown' | 'Inconclusive';
export type ProfileSexLabel = 'Female' | 'Male' | 'Unknown';

/** Compact label for the app's DNA-derived sex-chromosome estimate. */
export function formatGeneticSexLabel(value: string | null | undefined): GeneticSexLabel {
  const label = value?.trim() ?? '';
  if (!label) return 'Unknown';

  if (/^female(?:-like)?\b/i.test(label)) return 'Female';
  if (/^male(?:-like)?\b/i.test(label)) return 'Male';
  if (/^(?:inconclusive|uncertain)\b/i.test(label)) return 'Inconclusive';
  if (/^unknown\b/i.test(label)) return 'Unknown';
  return 'Unknown';
}

/** A profile's effective sex label: an explicit user correction wins over DNA. */
export function formatProfileSexLabel(
  geneticSex: string | null | undefined,
  biologicalSexOverride: string | null | undefined = '',
): ProfileSexLabel {
  if (biologicalSexOverride?.toLowerCase() === 'female') return 'Female';
  if (biologicalSexOverride?.toLowerCase() === 'male') return 'Male';
  const dnaLabel = formatGeneticSexLabel(geneticSex);
  if (dnaLabel === 'Female' || dnaLabel === 'Male') return dnaLabel;
  return 'Unknown';
}
