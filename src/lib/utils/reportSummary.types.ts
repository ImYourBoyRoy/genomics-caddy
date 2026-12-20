// ./src/lib/utils/reportSummary.types.ts
/*
Module Docstring:
Contract for "Your summary": the ranked, plain-language answer to "what matters most in my results,
what should I eat, and what should I go easy on".

Problem this solves: the Report lists hundreds of signals (a few higher-priority, many context) and a
reader has to decide for themselves which ones matter. Nothing ranks them or says who each one applies
to. People then export the data to a chatbot to get a ranked story, which has no evidence gating.

Design rules (AGENTS.md applies in full):
- Deterministic. The ranking is computed from existing evidence tiers, confirmation flags and priority
  groups with fixed, documented rules. No AI model decides rank. The same report always gives the same
  summary, and `ranking_reason` says why each concern sits where it does.
- It re-presents existing findings. It never changes scoring, tiers, confirmation flags or promotion
  gates, never invents a finding, and every concern links back to its DNA rows (`basis_marker_link_ids`).
- Honest. Confidence labels come from the existing evidence level. A medicine marker is shown as
  "only matters if you take this medicine", not as a personal risk. Nothing is a diagnosis. Anything that
  needs confirmation stays marked "confirm first".
- Plain. Grade 5 to 8 reading level, action first, technical terms kept as support.
- No genotype values in any field.

Types only. No runtime code.
*/

import type { AncestryGroupCode } from '../types/genomics';
import type { FoodBenefitArea } from './foodGuide.types';

export type SummaryConfidence = 'strong' | 'moderate' | 'early';

/**
 * The ancestry background a person may choose for themselves (never guessed from DNA): the five 1000 Genomes
 * super-population groups. It is used only to say how common a result is for people like them.
 */
export type AncestryGroup = AncestryGroupCode;

/**
 * What the selection rules read from one carried source marker of a finding (reportSummarySelection.ts). Copy count,
 * allele frequency and a checked odds ratio only: no genotype letters. A marker with no frequency or odds ratio is
 * "unknown" and is never hidden by a rule about them.
 */
export interface SelectionMarker {
  rsid: string;
  /** Effect-allele copies the person carries (0 to 2), or null when unknown. */
  copies: number | null;
  /** Effect-allele frequency per population group, from the pack row's `effect_allele_frequency`. */
  frequency?: Partial<Record<AncestryGroup, number>>;
  /** The highest comparable curated per-allele or additive odds ratio on the row (always above 1). */
  odds_ratio?: number;
  /** The curator flagged this row's effect as large. */
  large?: true;
  /** The row's own evidence text names European ancestry only. */
  european_only?: true;
}

/**
 * What kind of thing the concern is. This drives the default rank order (see reportSummary.ts):
 * confirm-first > personal-risk > medicine > habit.
 */
export type SummaryConcernKind = 'confirm-first' | 'personal-risk' | 'medicine' | 'habit';

export interface SummaryConcern {
  /** 1-based position in the ranked list. */
  rank: number;
  /** Stable id, for keys and tests. Example: `concern:cardio-lipid`. */
  concern_id: string;
  kind: SummaryConcernKind;
  /** Plain headline, action or fact first, at most about 90 characters. */
  headline: string;
  /** One or two plain sentences on why this is in the list. */
  why: string;
  /** One plain sentence: the next step. */
  what_to_do: string;
  /** Who it applies to. Example: "Only matters if you take or are offered a statin." Absent when it applies to everyone. */
  applies_when?: string;
  confidence: SummaryConfidence;
  /** The existing evidence wording for the strongest source (for example "Moderate evidence"). */
  evidence_label: string;
  /**
   * Every concern is a probable or potential tendency and every one is worth reviewing with a clinician,
   * so the engine sets this true for all concerns. The UI uses `kind` (confirm-first, medicine) for the
   * stronger "check first" treatment and shows one calm "review with your doctor" line on the rest.
   */
  needs_clinician: boolean;
  /**
   * How large the signal is in the pack's own severity class (high_risk -> larger, moderate_risk ->
   * moderate, anything else -> smaller). Optional: older callers and fixtures omit it. It orders concerns
   * inside a kind, ahead of confidence. It is a size of effect in studies, never a diagnosis.
   */
  signal_size?: 'larger' | 'moderate' | 'smaller';
  basis_marker_count: number;
  basis_genes: string[];
  /** Report link ids so "View DNA basis" jumps to the rows. */
  basis_marker_link_ids: string[];
  /** ids of the existing findings (actionabilityEngine topFindings / finding ids) this concern re-presents. */
  source_finding_ids: string[];
  /** One short audit line: the rule that placed it here. Example: "Medicine marker; ranked below personal risks." */
  ranking_reason: string;
}

/** One line in the "eat" or "limit" list of the summary. Built from a RecommendationTheme. */
export interface SummaryFoodPick {
  theme_id: string;
  polarity: 'eat' | 'limit';
  /** Plain name, action first. Example: "Eat more leafy greens and other vegetables". */
  name: string;
  /** Everyday foods the reader can picture, at most 6, concrete (from the theme's guide, else its examples). */
  foods: string[];
  /** One plain sentence. */
  one_line: string;
  specificity: 'specific' | 'general';
  confidence: SummaryConfidence;
  /** Mainstream nutrition benefit areas ("General nutrition", never a DNA prediction). */
  helps_with: FoodBenefitArea[];
  basis_marker_link_ids: string[];
}

/**
 * A lens groups food picks for a reader goal. The first lens is blood sugar and weight: people with
 * diabetes, high blood sugar or weight concerns benefit from many of the same habits, so the summary
 * says so plainly (as general nutrition) and points to those picks.
 */
export interface SummaryLens {
  lens_id: 'blood-sugar-weight' | 'heart' | 'bones-and-muscle';
  label: string;
  /** One plain sentence on why the lens is shown for this report. */
  blurb: string;
  theme_ids: string[];
}

export interface ReportSummary {
  /** Ranked concerns, at most 5, most important first. */
  concerns: SummaryConcern[];
  /** How many more concerns exist beyond the five shown (the rest stay in the Report). */
  more_concerns_count: number;
  /**
   * Medicine results kept apart from the ranked five, at most 3, most relevant first. A medicine result is
   * never a personal risk and never fills a ranked slot, but it can matter a lot for the people it applies to,
   * so it is shown in its own short "before you take a medicine" list. Optional: absent or empty means none.
   */
  medicine_notes?: SummaryConcern[];
  /** Food picks, strongest and most specific first. At most 6 eat and 5 limit. */
  eat: SummaryFoodPick[];
  limit: SummaryFoodPick[];
  lenses: SummaryLens[];
  /** The ranked story: 3 to 5 short plain paragraphs from fixed templates over the ranked findings. */
  narrative: string[];
  /** Fixed honesty line: not a diagnosis, what to do with it. */
  disclaimer: string;
}
