// ./src/lib/utils/recommendationThemes.types.ts
/*
Module Docstring:
Contract for grouped recommendations ("themes").

Problem this solves: the plan engine emits one recommendation per authored rule, and each one lists
the whole marker set of its pathway. A profile therefore shows dozens of food, supplement and
activity cards that read as independent advice but share the same few markers and say nearly the
same thing (for example "Fiber-forward foods", "Oats, beans, vegetables and other high-fiber foods"
and "Leafy greens, beans, and tofu" all behind one finding).

A RecommendationTheme is one piece of advice for the reader, with the DNA basis shown once. The
engine builds themes from RecommendationItem records (see actionabilityEngine.ts); the original
items stay available for exports and provenance. Themes must never invent advice: every example,
gene and marker on a theme comes from a merged RecommendationItem.

Copy rules (AGENTS.md): headline and summary are written for a grade 5 to 8 reader, action first,
technical terms kept as support (gene names stay in `basis_genes`).

Types only. No runtime code, so UI components and the engine can both import this safely.
*/

import type { RecommendationCategory } from './actionabilityEngine';
import type { FoodBenefitArea, FoodGuideEntry } from './foodGuide.types';

/** What the reader should do with the theme. */
export type RecommendationThemePolarity = 'do' | 'limit' | 'watch';

export interface RecommendationTheme {
  /** Stable slug, unique within a report, for keys, anchors and tests. Example: `food:fiber-and-whole-foods`. */
  theme_id: string;
  category: RecommendationCategory;
  polarity: RecommendationThemePolarity;
  /** Plain headline, action first. Example: "Lean toward fiber-rich foods". */
  headline: string;
  /** One plain sentence on why this matters to the reader's DNA result. No dosage or diagnosis claims. */
  summary: string;
  /** Distinct, de-duplicated example lines (foods, activities, supplement names). At most 3; the rest stay in merged_names. */
  examples: string[];
  /** Highest evidence level among the merged items, using the same wording as RecommendationItem. */
  evidence_level: string;
  /** Distinct markers behind the theme after de-duplication. */
  basis_marker_count: number;
  /** Union of merged items' genes, sorted, no duplicates. */
  basis_genes: string[];
  basis_marker_ids: string[];
  /** Report link IDs so "View DNA basis" still jumps to the rows. */
  basis_marker_link_ids: string[];
  /** Union of the merged items' authored topic ids (optional; exports print it as provenance). */
  basis_topic_ids?: string[];
  /** Provenance: every RecommendationItem merged into this theme. */
  merged_recommendation_ids: string[];
  merged_names: string[];
  /** Profile conflicts that qualify the theme (copied from the merged items). */
  conflicts: string[];
  /** True when any merged item depends on a clinician (medicine, dose or lab follow-up). */
  needs_clinician: boolean;
  /**
   * How tied the advice is to a specific DNA result. 'specific' = built on a named, well-studied gene
   * result (for example lactose, caffeine, alcohol flushing, celiac, iron); 'general' = a broad healthy
   * habit that many weak signals point toward. Absent means the engine has not classified it ('general').
   */
  specificity?: 'specific' | 'general';
  /** Plain food guide for the theme's concept (everyday foods, word meanings). Food themes only. */
  guide?: FoodGuideEntry;
  /** Copy of guide.helps_with for fast filtering ("blood sugar and weight" lens). General nutrition, not DNA. */
  helps_with?: FoodBenefitArea[];
}

/** A labelled cluster of themes for display, such as "Heart and blood sugar" under food. */
export interface RecommendationThemeGroup {
  group_id: string;
  label: string;
  /** One plain sentence introducing the group. */
  blurb: string;
  themes: RecommendationTheme[];
}
