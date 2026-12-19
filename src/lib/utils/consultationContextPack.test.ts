// ./src/lib/utils/consultationContextPack.test.ts
/* Ask-scoped consultation context packer tests. Run: pnpm test */
import { describe, expect, it, vi } from "vitest";

vi.mock("./markerPacksState.svelte", () => ({
  markerPacksStore: {
    manifest: {
      packs: [
        { id: "metabolism", label: "Metabolism" },
        { id: "hormones_reproductive", label: "Hormone & Reproductive Context" },
      ],
    },
    packs: {},
  },
}));

vi.mock("./supportResourceContext", () => ({
  buildSupportResourceContext: () => ({ note: "support" }),
  exactHairMarkerIdsFromEvidence: () => [],
}));

vi.mock("./conditionEvidence", () => ({
  buildConditionEvidenceSummaries: () => [],
  buildCatalogAssociationSummaries: () => [],
  buildConditionCoverageSummaries: () => [],
  getConditionCoverageGaps: () => [],
}));

vi.mock("./qdrantRag", () => ({
  buildVectorResearchBlock: (_hits: unknown, meta: { query: string }) => ({
    query: meta.query,
    hits: [],
  }),
}));

import type { EvaluatedMarker, GeneratedReport, GenomeSample } from "../types/genomics";
import { buildCandidatePool, calculateContextStats } from "./aiPrompt";
import {
  buildConsultationPack,
  CONSULTATION_BUDGETS,
  rankCandidates,
  toProviderMessages,
} from "./consultationContextPack";
import { GENOTYPE_LOOKING, syntheticReportSummary } from "./rankedSummaryTestFixture";

function emptyProfile() {
  return {
    goals: "",
    challenges: "",
    relevantBodySystems: "",
    reproductiveHormoneContext: "",
    diet: "",
    supplements: "",
    medications: "",
    bloodwork: "",
    diagnoses: "",
    supportiveTests: "",
    injectProfile: false,
  };
}

function marker(partial: Partial<EvaluatedMarker> & Pick<EvaluatedMarker, "rsid" | "gene">): EvaluatedMarker {
  return {
    link_id: partial.link_id ?? `link:${partial.rsid}`,
    rsid: partial.rsid,
    gene: partial.gene,
    variant_name: partial.variant_name ?? `${partial.gene} marker`,
    user_genotype: partial.user_genotype ?? "AG",
    effect_allele: partial.effect_allele ?? "A",
    effect_count: partial.effect_count ?? 1,
    effect_direction: partial.effect_direction ?? "risk",
    evidence_tier: partial.evidence_tier ?? "B_replicated",
    severity_class: partial.severity_class ?? "moderate",
    assertion_status: partial.assertion_status ?? "Verified",
    interpretation_allowed: partial.interpretation_allowed ?? true,
    impact: partial.impact ?? "Example",
    interpretation: partial.interpretation ?? "Association context.",
    do_not_claim: partial.do_not_claim ?? [],
    confirm_with: partial.confirm_with ?? [],
    clinical_confirmation_required: partial.clinical_confirmation_required ?? false,
    sources: partial.sources ?? [],
  } as EvaluatedMarker;
}

function sampleReport(): GeneratedReport {
  return {
    sections: [
      {
        name: "Metabolism",
        markers: [
          marker({ rsid: "rs1801133", gene: "MTHFR", effect_count: 2, clinical_confirmation_required: true }),
          marker({ rsid: "rs4680", gene: "COMT", effect_count: 0, severity_class: "benign" }),
          marker({ rsid: "rs1057910", gene: "CYP2C9", effect_count: 1 }),
        ],
      },
    ],
  } as unknown as GeneratedReport;
}

const sample = { id: 1, name: "Example", genetic_sex: "unknown" } as unknown as GenomeSample;

describe("candidate pool parity", () => {
  it("matches calculateContextStats included count for active_findings", () => {
    const report = sampleReport();
    const packs = { metabolism: true };
    const pool = buildCandidatePool(report, packs, "active_findings", {});
    const stats = calculateContextStats(report, packs, "active_findings");
    expect(pool.length).toBe(stats.included);
    expect(pool.every((row) => (row.payload.effect_count ?? 0) > 0)).toBe(true);
  });
});

describe("rankCandidates", () => {
  it("boosts gene/rsid ask overlap and vector hits", () => {
    const report = sampleReport();
    const pool = buildCandidatePool(report, { metabolism: true }, "full_selected", {});
    const ranked = rankCandidates(pool, "Tell me about MTHFR and rs1801133", [
      { rsid: "rs1801133", gene: "MTHFR", score: 0.9 } as never,
    ]);
    expect(ranked[0].payload.rsid).toBe("rs1801133");
    expect(ranked[0].rankReasons).toEqual(
      expect.arrayContaining([expect.stringMatching(/term|vector/)]),
    );
    expect(ranked[0].score).toBeGreaterThan(ranked[ranked.length - 1].score);
  });
});

describe("buildConsultationPack", () => {
  it("keeps ChatGPT instructions tiny and genomic JSON in turn/session blocks", () => {
    const pack = buildConsultationPack({
      askText: "What does my MTHFR finding mean?",
      selectedSample: sample,
      generatedReport: sampleReport(),
      selectedPacks: { metabolism: true },
      contextMode: "active_findings",
      consultationMode: "general",
      userProfile: emptyProfile(),
      systemInstructions: "Be careful with claims.",
      laypersonMap: {},
      history: [],
      provider: "chatgpt",
    });

    expect(pack.instructions.length).toBeLessThan(CONSULTATION_BUDGETS.chatgpt.instructionsMaxChars);
    expect(pack.instructions).not.toContain("[TURN CONTEXT]");
    expect(pack.turnBlock).toContain("[TURN CONTEXT]");
    expect(pack.sessionBlock).toContain("[SESSION CONTEXT]");
    expect(pack.turnBlock.length).toBeLessThanOrEqual(CONSULTATION_BUDGETS.chatgpt.turnContextChars);
    expect(pack.report.sentFindings).toBeGreaterThan(0);
    expect(pack.report.poolSize).toBeGreaterThanOrEqual(pack.report.sentFindings);

    const messages = toProviderMessages(pack);
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toBe(pack.instructions);
    expect(messages.some((m) => m.content.includes("[SESSION CONTEXT]"))).toBe(true);
    expect(messages.some((m) => m.content.includes("[TURN CONTEXT]"))).toBe(true);
    expect(messages[messages.length - 1].content).toBe("What does my MTHFR finding mean?");
  });

  it("never sends developer raw_report to ChatGPT and remaps with a notice", () => {
    const hugeReport = {
      ...sampleReport(),
      padding: "Z".repeat(50_000),
    } as unknown as GeneratedReport;

    const pack = buildConsultationPack({
      askText: "summarize",
      selectedSample: sample,
      generatedReport: hugeReport,
      selectedPacks: { metabolism: true },
      contextMode: "developer_raw_json",
      consultationMode: "general",
      userProfile: emptyProfile(),
      systemInstructions: "Be careful",
      laypersonMap: {},
      history: [],
      provider: "chatgpt",
    });

    expect(pack.report.effectiveMode).toBe("active_findings");
    expect(pack.report.notices.some((n) => /Developer raw JSON/i.test(n))).toBe(true);
    expect(pack.turnBlock).not.toContain("raw_report");
    expect(pack.turnBlock).not.toContain("padding");
    expect(pack.instructions.length).toBeLessThan(CONSULTATION_BUDGETS.chatgpt.instructionsMaxChars);
  });

  it("fits findings atomically under the turn budget", () => {
    const manyMarkers = Array.from({ length: 80 }, (_, i) =>
      marker({
        rsid: `rs${1000 + i}`,
        gene: i % 2 === 0 ? "MTHFR" : `GENE${i}`,
        effect_count: 1,
        link_id: `link:${i}`,
      }),
    );
    const report = {
      sections: [{ name: "Metabolism", markers: manyMarkers }],
    } as unknown as GeneratedReport;

    const pack = buildConsultationPack({
      askText: "MTHFR related findings",
      selectedSample: sample,
      generatedReport: report,
      selectedPacks: { metabolism: true },
      contextMode: "full_selected",
      consultationMode: "general",
      userProfile: emptyProfile(),
      systemInstructions: "Be careful",
      laypersonMap: {},
      history: [],
      provider: "chatgpt",
    });

    expect(pack.turnBlock.length).toBeLessThanOrEqual(CONSULTATION_BUDGETS.chatgpt.turnContextChars);
    expect(pack.report.sentFindings).toBeGreaterThan(0);
    // No mid-truncated finding JSON: turn block must parse after the marker prefix.
    const json = pack.turnBlock.replace(/^\[TURN CONTEXT\]\n/, "");
    expect(() => JSON.parse(json)).not.toThrow();
  });
});

describe("buildConsultationPack with a ranked summary", () => {
  const baseInput = (provider: "chatgpt" | "ollama" = "chatgpt") => ({
    askText: "Explain my top concerns in simple words",
    selectedSample: sample,
    generatedReport: sampleReport(),
    selectedPacks: { metabolism: true },
    contextMode: "active_findings" as const,
    consultationMode: "general" as const,
    userProfile: emptyProfile(),
    systemInstructions: "Be careful with claims.",
    laypersonMap: {},
    history: [],
    provider,
  });

  it("leaves the pack exactly as before when no summary is given", () => {
    const pack = buildConsultationPack(baseInput());
    expect(pack.summaryBlock).toBeUndefined();
    expect("summaryBlock" in pack).toBe(false);
    expect(pack.instructions).not.toContain("RANKED SUMMARY");
    expect(pack.inspectorText).not.toContain("RANKED SUMMARY");
    expect(pack.report.charCounts).not.toHaveProperty("summary");
    expect(pack.report.estimatedTokens).not.toHaveProperty("summary");
    expect(toProviderMessages(pack)).toHaveLength(4);
    expect(toProviderMessages(pack)[0].role).toBe("system");
  });

  it("sends the ranked summary first, ahead of the session and marker blocks", () => {
    const pack = buildConsultationPack({ ...baseInput(), summary: syntheticReportSummary() });
    expect(pack.summaryBlock?.startsWith("[RANKED SUMMARY]\n")).toBe(true);
    const messages = toProviderMessages(pack);
    expect(messages[0].role).toBe("system");
    expect(messages[1].content).toContain("[RANKED SUMMARY]");
    expect(messages[2].content).toContain("[SESSION CONTEXT]");
    expect(messages[3].content).toContain("[TURN CONTEXT]");
    expect(pack.inspectorText.indexOf("[RANKED SUMMARY]\n")).toBeLessThan(pack.inspectorText.indexOf("[SESSION CONTEXT]"));
    const json = JSON.parse(pack.summaryBlock!.replace(/^\[RANKED SUMMARY\]\n/, ""));
    expect(json.concerns.map((c: { rank: number }) => c.rank)).toEqual([1, 2, 3]);
    expect(json.concerns[1].applies_when).toBeUndefined();
    expect(json.medicine_notes[0].applies_when).toContain("statin");
    expect(json.medicine_notes[0]).not.toHaveProperty("rank");
    expect(pack.summaryBlock).not.toMatch(GENOTYPE_LOOKING);
    expect(pack.report.charCounts.summary).toBe(pack.summaryBlock!.length);
    expect(pack.report.estimatedTokens.summary).toBeGreaterThan(0);
  });

  it("tells the model not to re-rank and keeps the existing safety wording", () => {
    const pack = buildConsultationPack({ ...baseInput(), summary: syntheticReportSummary() });
    expect(pack.instructions).toContain("[RANKED SUMMARY RULES]");
    expect(pack.instructions).toContain("authoritative ordering");
    expect(pack.instructions).toContain("Do not re-rank it");
    expect(pack.instructions).toContain("Do not diagnose diseases or conditions.");
    expect(pack.instructions).toContain("Recommend discussing all findings and changes with a licensed clinician.");
    expect(pack.instructions.length).toBeLessThanOrEqual(CONSULTATION_BUDGETS.chatgpt.instructionsMaxChars);
  });

  it("never drops the summary under a tiny budget; only the marker pool shrinks", () => {
    const many = {
      sections: [{
        name: "Metabolism",
        markers: Array.from({ length: 60 }, (_, i) => marker({ rsid: `rs${2000 + i}`, gene: `GENE${i}`, link_id: `link:t${i}` })),
      }],
    } as unknown as GeneratedReport;
    const saved = { ...CONSULTATION_BUDGETS.chatgpt };
    try {
      CONSULTATION_BUDGETS.chatgpt.turnContextChars = 500;
      CONSULTATION_BUDGETS.chatgpt.instructionsMaxChars = 600;
      const without = buildConsultationPack({ ...baseInput(), generatedReport: many, contextMode: "full_selected" });
      const withSummary = buildConsultationPack({ ...baseInput(), generatedReport: many, contextMode: "full_selected", summary: syntheticReportSummary() });
      // The summary block is intact and parses even though it is far larger than the turn budget.
      expect(withSummary.summaryBlock!.length).toBeGreaterThan(500);
      expect(() => JSON.parse(withSummary.summaryBlock!.replace(/^\[RANKED SUMMARY\]\n/, ""))).not.toThrow();
      expect(withSummary.report.sentFindings).toBeLessThanOrEqual(without.report.sentFindings);
      expect(withSummary.report.sentFindings).toBe(0);
      // Even a tiny instruction budget keeps the summary rules whole.
      expect(withSummary.instructions).toContain("Do not re-rank it");
      expect(withSummary.instructions).toContain("[instructions truncated]");
    } finally {
      Object.assign(CONSULTATION_BUDGETS.chatgpt, saved);
    }
  });

  it("shrinks the marker pool, not the summary, when the summary eats part of the budget", () => {
    const many = {
      sections: [{
        name: "Metabolism",
        markers: Array.from({ length: 80 }, (_, i) => marker({ rsid: `rs${3000 + i}`, gene: `GENE${i}`, link_id: `link:u${i}` })),
      }],
    } as unknown as GeneratedReport;
    const withSummary = buildConsultationPack({ ...baseInput(), generatedReport: many, contextMode: "full_selected", summary: syntheticReportSummary() });
    expect(withSummary.turnBlock.length + withSummary.summaryBlock!.length)
      .toBeLessThanOrEqual(CONSULTATION_BUDGETS.chatgpt.turnContextChars);
  });
});
