/*
Purpose: The optional "Ancestry background" a person can choose for a profile, and how it becomes the population
group code the ranked summary reads.
Problem this solves: how common a result is depends on which population the person comes from. The summary can only
say "most people carry this version" honestly when it knows the person's own group, and the app never guesses it
from DNA. The person chooses it (or leaves it as "Not sure") in the Context tab.
Inputs: the stored profile value ('' or a group code) or any untrusted value read back from storage.
Outputs: the select options, the label of a group and the group code for the summary (null when not chosen).
Notes: Pure. The group codes are the five 1000 Genomes super-population codes the marker packs use for
`effect_allele_frequency`. Stored per profile in the local profile context only; export code picks its fields by name
and never writes this value. It is a choice made by the person, never inferred from genotype data.
*/

/** The five population groups the marker-pack frequency data covers. */
export type AncestryGroup = 'EUR' | 'AFR' | 'EAS' | 'SAS' | 'AMR';

/** What is stored for a profile: a group code, or '' for "Not sure". */
export type StoredAncestry = '' | AncestryGroup;

export interface AncestryOption {
  value: StoredAncestry;
  label: string;
}

/** Select options in display order. The first is the default and means "no choice". */
export const ANCESTRY_OPTIONS: readonly AncestryOption[] = [
  { value: '', label: 'Not sure' },
  { value: 'EUR', label: 'European' },
  { value: 'AFR', label: 'African' },
  { value: 'EAS', label: 'East Asian' },
  { value: 'SAS', label: 'South Asian' },
  { value: 'AMR', label: 'Latin American or mixed' },
];

export const ANCESTRY_GROUPS: readonly AncestryGroup[] = ['EUR', 'AFR', 'EAS', 'SAS', 'AMR'];

/** The one calm line shown beside the select. */
export const ANCESTRY_HINT =
  'Used only to show how common a result is for people like you. It is your own choice and never guessed from your DNA.';

/** Keep a stored value only when it is one of the five codes. Anything else means "Not sure". */
export function normalizeStoredAncestry(value: unknown): StoredAncestry {
  return ANCESTRY_GROUPS.includes(value as AncestryGroup) ? (value as AncestryGroup) : '';
}

/** The group code the summary builder reads: null when the person has not chosen one. */
export function ancestryGroupFor(value: unknown): AncestryGroup | null {
  const stored = normalizeStoredAncestry(value);
  return stored === '' ? null : stored;
}

/** Plain label for a stored value ("Not sure" for no choice). */
export function ancestryLabel(value: unknown): string {
  const stored = normalizeStoredAncestry(value);
  return ANCESTRY_OPTIONS.find((option) => option.value === stored)?.label ?? 'Not sure';
}
