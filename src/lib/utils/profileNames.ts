// ./src/lib/utils/profileNames.ts
/*
Purpose: A friendly name to draw for a profile. A profile is named after the file it came from ("Sam_AncestryDNA",
"Alex_Jones_DNA.txt"), which reads like a file name in a header or a list. This turns it into what a person would say
("Sam", "Alex Jones") for display only.
Inputs: the profiles (id and name).
Outputs: a map from profile id to the name to draw. The stored name is never changed; callers keep the full name for tooltips
and for the accessible name of a destructive button, so nothing is hidden from a screen reader or from the person.
Notes: Only trailing source words are removed (ancestry, ancestrydna, dna, 23andme, raw, data, ...), a file extension is
dropped, underscores and dashes become spaces and an all-lowercase word gets a capital. If nothing is left, or two profiles
would draw the same name, the stored name is kept for the ones that collide so they stay telling apart.
Plain functions, no store access, no genotype values.
*/

type NamedProfile = { id: number; name: string };

const SOURCE_WORDS = new Set([
  'ancestry',
  'ancestrydna',
  'dna',
  '23andme',
  'myheritage',
  'ftdna',
  'familytreedna',
  'livingdna',
  'raw',
  'data',
  'genome',
  'genomes',
  'genotype',
  'genotypes',
  'results',
  'result',
  'export',
  'download',
  'file',
  'kit',
]);

const FILE_EXTENSION = /\.(txt|csv|tsv|zip|gz|vcf)$/i;
const SOURCE_SUFFIX = /(ancestrydna|ancestry|23andme|myheritage|dna)$/i;

function capitalise(word: string): string {
  return word === word.toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

/** The name to draw for one stored profile name, or the stored name when nothing sensible is left. */
export function friendlyProfileName(stored: string): string {
  const trimmed = stored.trim();
  if (!trimmed) return stored;
  const words = trimmed
    .replace(FILE_EXTENSION, '')
    .split(/[\s_.-]+/)
    .filter(Boolean);
  while (words.length > 1 && SOURCE_WORDS.has(words[words.length - 1].toLowerCase())) words.pop();
  // A source word glued to the name ("NoraAncestryDNA"): drop it when at least two letters of a name remain.
  const last = words[words.length - 1] ?? '';
  const glued = last.replace(SOURCE_SUFFIX, '');
  if (glued !== last && glued.length >= 2) words[words.length - 1] = glued;
  const friendly = words.map(capitalise).join(' ').trim();
  return friendly || trimmed;
}

/** The names to draw for a set of profiles. Profiles that would draw the same name keep their stored names. */
export function profileDisplayNames(profiles: readonly NamedProfile[]): Map<number, string> {
  const friendly = profiles.map((profile) => ({ profile, text: friendlyProfileName(profile.name) }));
  const counts = new Map<string, number>();
  for (const { text } of friendly) counts.set(text.toLowerCase(), (counts.get(text.toLowerCase()) ?? 0) + 1);
  return new Map(
    friendly.map(({ profile, text }) => [profile.id, (counts.get(text.toLowerCase()) ?? 0) > 1 ? profile.name : text]),
  );
}

/** The name to draw for one profile among the others. */
export function profileDisplayName(profile: NamedProfile, profiles: readonly NamedProfile[]): string {
  return profileDisplayNames(profiles.some((other) => other.id === profile.id) ? profiles : [...profiles, profile]).get(profile.id) ?? profile.name;
}
