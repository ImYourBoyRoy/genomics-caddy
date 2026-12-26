// ./src/lib/components/sidebar/referenceDatabaseInfo.ts
/*
Purpose: The ONE source of plain copy about each reference database: what it is, what it adds to the report, what is
lost without it, and who publishes it. It also holds the plain sentence for each row state, with the next step.
Used by: the sidebar rows (`referenceDatabases.ts` -> `ReferenceDatabaseRow.svelte`, behind the "About" disclosure) and
the Settings > Data & updates storage list. Do not write database descriptions anywhere else.
Keys: the seven database ids the backend maintenance commands use (the same ids as the sidebar database table), plus the three
asset ids that are not downloadable rows in the sidebar: `liftover_chain`, `gnomad_index_manifest`, `tier2_variant_locus`.
Rules: reading grade 5 to 8, short sentences, no genotype or profile data, no medical advice. The sentences describe what
the report does with the file; they never claim a result for the person. Unit-tested in `referenceDatabaseInfo.test.ts`.
*/

import type { DatabaseState } from './referenceDatabases';

export interface ReferenceDatabaseInfo {
  /** Who publishes the data, in a few plain words. */
  sourceName: string;
  /** What it is. */
  what: string;
  /** What it adds to the report. */
  adds: string;
  /** What the report cannot do without it. */
  without: string;
}

/** The seven rows of the sidebar list, by backend database id. */
export const DATABASE_INFO_IDS = ['clinvar', 'clinvar_submissions', 'gwas', 'clinpgx', 'clingen', 'mane', 'dbsnp'] as const;

/** Files the app uses that are not a downloadable row in the sidebar list. */
export const EXTRA_ASSET_INFO_IDS = ['liftover_chain', 'gnomad_index_manifest', 'tier2_variant_locus'] as const;

export type ReferenceInfoId = (typeof DATABASE_INFO_IDS)[number] | (typeof EXTRA_ASSET_INFO_IDS)[number];

export const REFERENCE_DATABASE_INFO: Readonly<Record<ReferenceInfoId, ReferenceDatabaseInfo>> = {
  clinvar: {
    sourceName: 'NCBI, the US National Library of Medicine',
    what: 'A public list of DNA changes that labs and doctors have classified for health conditions.',
    adds: 'Lets the report name conditions linked to changes found in your DNA.',
    without: 'Without it, the report cannot flag changes that labs have classified as linked to a condition.',
  },
  clinvar_submissions: {
    sourceName: 'NCBI, the US National Library of Medicine',
    what: 'The notes that each lab or clinic sent in when it classified a DNA change.',
    adds: 'Lets the report tie a DNA change to the exact condition a lab named for it.',
    without: 'Without it, the report cannot run its scan for conditions across your whole DNA file.',
  },
  gwas: {
    sourceName: 'The GWAS Catalog, run by EMBL-EBI and the US NHGRI',
    what: 'A public collection of large studies that link common DNA differences to traits and conditions.',
    adds: 'Lets the report show which studies link your DNA differences to traits and conditions.',
    without: 'Without it, the report cannot add study links beyond the findings built into the app.',
  },
  clinpgx: {
    sourceName: 'ClinPGx, which was called PharmGKB',
    what: 'A public guide to how genes can change the way people respond to medicines.',
    adds: 'Lets the report note medicines whose effect may differ with your DNA.',
    without: 'Without it, the report leaves out these medicine and gene notes. Your doctor or pharmacist can still check.',
  },
  clingen: {
    sourceName: 'ClinGen, an expert group funded by the US NIH',
    what: 'Expert ratings of how strong the proof is that a gene is linked to a condition.',
    adds: 'Lets the report tell strong gene links from weak ones when it names a condition.',
    without: 'Without it, the report cannot rate a gene link. The gene check also covers fewer genes.',
  },
  mane: {
    sourceName: 'NCBI and EMBL-EBI, working together',
    what: 'A list that picks one main version of each human gene.',
    adds: 'Lets the report give each gene one clear name and place, so results line up.',
    without: 'Without it, some gene details in the report are left out.',
  },
  dbsnp: {
    sourceName: 'NCBI, the US National Library of Medicine',
    what: 'Lists of DNA spot ID numbers that were merged into other numbers or retired.',
    adds: 'Lets the report match an old ID in your file to the current one, so a result is not missed.',
    without: 'Without it, a result can be missed when your file uses an old ID number.',
  },
  liftover_chain: {
    sourceName: 'The UC Santa Cruz Genome Browser',
    what: 'A conversion table between two versions of the human DNA map.',
    adds: 'Lets the app line up files made on the older map with the newer map that the lists use.',
    without: 'Without it, the app will not read your DNA file or build a report. This one is required.',
  },
  gnomad_index_manifest: {
    sourceName: 'gnomAD, from the Broad Institute and partners',
    what: 'Small lookup files that say how common a DNA change is in large public groups of people.',
    adds: 'Lets the report tell common changes from rare ones, so common ones are not shown as unusual.',
    without: 'Without it, checking how common a change is needs an online lookup, or is skipped.',
  },
  tier2_variant_locus: {
    sourceName: 'Built on this computer from your own DNA file',
    what: 'A private lookup table that the app builds here from the positions in your DNA file.',
    adds: 'Lets the app look up your DNA changes by their place on the map.',
    without: 'Without it, lookups by place on the map are slower or not available.',
  },
};

/** For an id with no copy: one neutral line, and empty sentences the row skips. */
export const FALLBACK_INFO: ReferenceDatabaseInfo = {
  sourceName: '',
  what: 'A public reference file that your report can use.',
  adds: '',
  without: '',
};

export function referenceInfoFor(id: string): ReferenceDatabaseInfo | null {
  return Object.prototype.hasOwnProperty.call(REFERENCE_DATABASE_INFO, id)
    ? REFERENCE_DATABASE_INFO[id as ReferenceInfoId]
    : null;
}

/** The three plain sentences, in the order they are shown. */
export const INFO_SENTENCE_LABELS = {
  what: 'What it is',
  adds: 'What it adds to your report',
  without: 'Without it',
} as const;

// ---- one plain sentence per state, with the next step ----------------------------------------------------------

export interface StateExplanationContext {
  /** A failure box is showing and already says what to do. */
  hasError: boolean;
  /** How many of the database's files are missing. */
  missingCount: number;
  /** The person stopped the last download. */
  cancelled: boolean;
  /** "about 74 MB", or null when the size is not known yet. */
  downloadSize: string | null;
  /** The text shown when a download was stopped (owned by `transferErrorText`). */
  stoppedText: string;
}

/**
 * What this state means and what to press next. Busy states return an empty string because their live progress already
 * says what is happening. A failure returns an empty string too: the failure box carries the reason and "Try again".
 */
export function stateExplanation(state: DatabaseState, ctx: StateExplanationContext): string {
  if (ctx.hasError) return '';
  if (ctx.cancelled && (state === 'partial' || state === 'not_downloaded' || state === 'needs_attention')) return ctx.stoppedText;
  switch (state) {
    case 'checking':
      return 'Checking what is on this computer…';
    case 'not_downloaded':
      return ctx.downloadSize
        ? `Not on this computer yet. Press Download to get it (${ctx.downloadSize}).`
        : 'Not on this computer yet. Press Download to get it.';
    case 'partial':
      return ctx.missingCount === 1
        ? 'One file is still missing. Press Finish download to get it.'
        : 'Some files are still missing. Press Finish download to get them.';
    case 'needs_attention':
      return 'The file is downloaded but not sorted yet. Press Index now (takes a few minutes).';
    case 'update_available':
      return 'A newer version is available. Your current version keeps working. Press Update when it suits you.';
    case 'ready':
      return 'Installed and ready. Your reports use it from this computer.';
    default:
      return '';
  }
}

/** The chip for a database that is on disk but not sorted, or that failed: plain words for the two cases. */
export function attentionChip(hasError: boolean): string {
  return hasError ? 'Problem' : 'Needs sorting';
}
