import { describe, expect, it } from "vitest";
import {
  buildCatalogCategories,
  catalogMarkerCategories,
  defaultCatalogCategorySelection,
  isQueryableCatalogRsid,
  selectedCatalogCategoryIds
} from "./catalogCategoryRouting";
import researchTaxonomy from "../marker-packs/research_taxonomy.json";

describe("catalog category routing", () => {
  const markers = [
    { rsid: "rs1", category: "hormones_reproductive" },
    { rsid: "rs2", category: "core" },
    { rsid: "rs3", category: "hormones_reproductive" },
    { rsid: "rs4", category: "new_domain" },
    { rsid: "rs5", category: "" },
    { rsid: "rs6", category: null },
    { rsid: "PANEL_RARE_VARIANTS", category: "new_domain" }
  ];

  it("derives every present category with stable counts and labels", () => {
    expect(buildCatalogCategories(markers)).toEqual([
      { id: "core", label: "🧬 Core Traits", count: 1 },
      { id: "hormones_reproductive", label: "🌙 Hormones & Reproductive", count: 2 },
      { id: "new_domain", label: "🔬 New Domain", count: 1 }
    ]);
  });

  it("defaults only the bounded core scan set and keeps newly added domains reachable", () => {
    const categories = buildCatalogCategories(markers);
    const selection = defaultCatalogCategorySelection(categories);

    expect(selection.core).toBe(true);
    expect(selection.hormones_reproductive).toBe(true);
    expect(selection.new_domain).toBe(false);
    expect(selectedCatalogCategoryIds(categories, selection)).toEqual(
      new Set(["core", "hormones_reproductive"])
    );
  });

  it("does not route unknown or stale UI ids into a catalog scan", () => {
    const categories = buildCatalogCategories(markers);
    expect(selectedCatalogCategoryIds(categories, { new_domain: true, stale_id: true })).toEqual(
      new Set(["new_domain"])
    );
  });

  it("counts a catalog record in every resource-authored category it declares", () => {
    const marker = {
      rsid: "rs12345",
      category: "neuropsych",
      categories: ["neuropsych", "hormones_reproductive"]
    };

    expect(catalogMarkerCategories(marker)).toEqual(["neuropsych", "hormones_reproductive"]);
    expect(buildCatalogCategories([marker])).toEqual([
      { id: "neuropsych", label: "🧠 Neurotype & Mood", count: 1 },
      { id: "hormones_reproductive", label: "🌙 Hormones & Reproductive", count: 1 }
    ]);
  });

  it("counts and scans only valid rsID entries, not panel or route identifiers", () => {
    expect(isQueryableCatalogRsid("rs123")).toBe(true);
    expect(isQueryableCatalogRsid("RS123")).toBe(true);
    expect(isQueryableCatalogRsid("PANEL_CYP2D6")).toBe(false);
    expect(isQueryableCatalogRsid(null)).toBe(false);
    expect(buildCatalogCategories([
      { rsid: "PANEL_CYP2D6", category: "pgx" },
      { rsid: "PRS_OBESITY", category: "metabolic" }
    ])).toEqual([]);
  });

  it("keeps the user-facing adenomyosis spelling variant routable", () => {
    const category = researchTaxonomy.categories.find((item) => item.id === "hormones_reproductive");
    expect(category?.keywords).toContain("adeno myosis");
  });
});
