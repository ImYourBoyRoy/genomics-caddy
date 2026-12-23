<!-- ./src/lib/components/search/VariantSearchPanel.svelte -->
<script lang="ts">
  /*
  Purpose: Premium raw genotype + local reference database browser.
  Responsibilities:
  - Search imported genotypes by rsID or GRCh38 region.
  - Browse offline ClinVar / PharmGKB / ClinGen / GWAS / MANE tables.
  - Cross-link findings to Report and Chromosome Map.
  Key Inputs: sample, search fields, results, highlightRsid, navigation callbacks.
  Key Outputs: Interactive browser UI.
  */

  import type { DbSnpRecord, GenomeSample } from "../../types/genomics";
  import type { VariantNavTarget } from "../../constants/traitCategories";
  import PanelLoadingState from "../common/loading/PanelLoadingState.svelte";
  import LocalReferenceBrowser from "./LocalReferenceBrowser.svelte";
  import "#lib/styles/components/variant-browser.css";
  import "#lib/styles/components/explore-help.css";

  interface Props {
    selectedSample: GenomeSample | null;
    searchRsid: string;
    browseChr: string;
    browseStart: number;
    browseEnd: number;
    browserResults: DbSnpRecord[];
    isBrowsing: boolean;
    highlightRsid?: string;
    onSearch: (e: Event) => void;
    onNavigateToVariant?: (rsid: string, target: VariantNavTarget) => void;
  }

  let {
    selectedSample,
    searchRsid = $bindable(),
    browseChr = $bindable(),
    browseStart = $bindable(),
    browseEnd = $bindable(),
    browserResults,
    isBrowsing,
    highlightRsid = "",
    onSearch,
    onNavigateToVariant,
  }: Props = $props();

  let activeSubTab = $state<"genotypes" | "reference">("genotypes");

  // Two tabs: arrow keys, Home and End move between them (roving tabindex, like the other tab lists).
  function onSubTabKeydown(event: KeyboardEvent) {
    const order = ["genotypes", "reference"] as const;
    const index = order.indexOf(activeSubTab);
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % order.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + order.length) % order.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = order.length - 1;
    else return;
    event.preventDefault();
    activeSubTab = order[next];
    (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }
  let userSearched = $state(false);
  const chromosomes = Array(22)
    .fill(0)
    .map((_, i) => (i + 1).toString())
    .concat(["X", "Y", "MT"]);

  /** Meaningful starting points: each is a well-known spot with the gene it sits in, so the chip says what it is. */
  const EXAMPLES: Array<{ rsid: string; gene: string }> = [
    { rsid: "rs4680", gene: "COMT" },
    { rsid: "rs1801133", gene: "MTHFR" },
    { rsid: "rs429358", gene: "APOE" },
  ];

  const displayLimit = 100;
  let visibleResults = $derived(browserResults.slice(0, displayLimit));
  let truncated = $derived(browserResults.length > displayLimit);
  let hasSearched = $derived(userSearched || browserResults.length > 0);

  function handleSubmit(e: Event) {
    userSearched = true;
    onSearch(e);
  }

  function runExample(rsid: string) {
    searchRsid = rsid;
    userSearched = true;
    const fake = new Event("submit", { bubbles: true, cancelable: true });
    onSearch(fake);
  }
</script>

<section class="variant-browser">
  <header class="vb-hero">
    <div class="vb-hero-copy">
      <span class="ds-eyebrow">Your DNA file</span>
      <h3>Variant browser</h3>
      <p class="vb-lead">
        Look up one spot in
        {#if selectedSample}
          <strong>{selectedSample.name}</strong>'s
        {:else}
          your
        {/if}
        DNA file and see the two letters it holds there. Type the spot's name (an rsID), or pick a
        stretch of a chromosome. This is a lookup tool, not a medical result.
      </p>
    </div>
    <span class="vb-privacy">Stays on this computer</span>
  </header>

  <details class="vb-insight explore-help">
    <summary><strong>When to use this</strong></summary>
    <p>
      Use the <em>Trait Report</em> for results that are explained for you, and <em>Discovery</em> to see
      more links from public studies. Use this page when you want the raw letters at one spot, or to page
      through a downloaded reference table.
    </p>
  </details>

  <div class="vb-subtabs" role="tablist" aria-label="Browser mode">
    <button
      type="button"
      role="tab"
      class="vb-subtab"
      class:active={activeSubTab === "genotypes"}
      aria-selected={activeSubTab === "genotypes"}
      aria-controls="vb-panel-genotypes"
      tabindex={activeSubTab === "genotypes" ? 0 : -1}
      id="vb-tab-genotypes"
      onclick={() => (activeSubTab = "genotypes")}
      onkeydown={onSubTabKeydown}
    >
      Your genotypes
    </button>
    <button
      type="button"
      role="tab"
      class="vb-subtab"
      class:active={activeSubTab === "reference"}
      aria-selected={activeSubTab === "reference"}
      aria-controls="vb-panel-reference"
      tabindex={activeSubTab === "reference" ? 0 : -1}
      id="vb-tab-reference"
      onclick={() => (activeSubTab = "reference")}
      onkeydown={onSubTabKeydown}
    >
      Reference catalogs
    </button>
  </div>

  {#if activeSubTab === "genotypes"}
    <div class="vb-panel" role="tabpanel" id="vb-panel-genotypes" aria-labelledby="vb-tab-genotypes">
      {#if !selectedSample}
        <div class="vb-empty" role="status">
          <strong>Import a genome first</strong>
          <p>Select or import a profile in the sidebar, then search by rsID or chromosome region.</p>
        </div>
      {:else}
        <form class="vb-form" onsubmit={handleSubmit}>
          <label class="vb-field vb-field-grow">
            <span>rsID (the spot's name)</span>
            <input type="text" placeholder="For example: rs4680" aria-describedby="vb-form-hint" bind:value={searchRsid} />
          </label>
          <label class="vb-field">
            <span>Chromosome</span>
            <select bind:value={browseChr}>
              {#each chromosomes as chr}
                <option value={chr}>{chr}</option>
              {/each}
            </select>
          </label>
          <label class="vb-field">
            <span>Start position</span>
            <input type="number" aria-describedby="vb-form-hint" bind:value={browseStart} />
          </label>
          <label class="vb-field">
            <span>End position</span>
            <input type="number" aria-describedby="vb-form-hint" bind:value={browseEnd} />
          </label>
          <button type="submit" class="btn btn-accent vb-submit" disabled={isBrowsing}>
            {isBrowsing ? "Searching…" : "Search"}
          </button>
        </form>
        <p class="vb-hint" id="vb-form-hint">
          If you type an rsID, the chromosome and positions are ignored. Positions use the GRCh38 map, the
          current standard.
        </p>

        <div class="vb-examples" role="group" aria-label="Example lookups">
          <span class="vb-examples-label">Try an example</span>
          {#each EXAMPLES as ex (ex.rsid)}
            <button
              type="button"
              class="vb-example"
              aria-label={`Look up ${ex.rsid}, in the ${ex.gene} gene`}
              onclick={() => runExample(ex.rsid)}
            >
              <span class="vb-example-id">{ex.rsid}</span>
              <span class="vb-example-gene">{ex.gene}</span>
            </button>
          {/each}
        </div>

        <div class="vb-results">
          <div class="vb-results-head">
            <h4>Results</h4>
            {#if !isBrowsing && hasSearched}
              <span class="vb-results-count">{browserResults.length.toLocaleString()} row{browserResults.length === 1 ? "" : "s"}</span>
            {/if}
          </div>

          {#if isBrowsing}
            <PanelLoadingState
              message="Searching genotypes in your local database…"
              submessage={searchRsid.trim()
                ? `Looking up ${searchRsid.trim()}`
                : `Region chr${browseChr}:${browseStart.toLocaleString()}–${browseEnd.toLocaleString()} (GRCh38)`}
              accent="var(--accent-bright)"
              compact
            />
          {:else if !hasSearched && browserResults.length === 0}
            <div class="vb-empty quiet">
              <strong>Type a spot to look up</strong>
              <p>
                An rsID is the name of one spot in the genome, like rs4680. Type one above, or choose a
                chromosome with a start and end position. You will see the two letters your file holds at
                each spot. Not sure where to start? Press one of the examples.
              </p>
            </div>
          {:else if browserResults.length === 0}
            <div class="vb-empty" role="status">
              <strong>No row for this query</strong>
              <p>
                {selectedSample.name}'s file has nothing at this spot. DNA chips only test a fixed list
                of spots, and some files list only where you differ, so a missing row does not tell you
                which letters you carry. Try another rsID or a different region.
              </p>
            </div>
          {:else}
            <div class="vb-table-wrap">
              <table class="vb-table">
                <thead>
                  <tr>
                    <th scope="col">rsID</th>
                    <th scope="col">Chromosome</th>
                    <th scope="col">Position (GRCh38)</th>
                    <th scope="col">Position (GRCh37)</th>
                    <th scope="col">Your letters</th>
                    <th scope="col" class="vb-actions-col">Open in</th>
                  </tr>
                </thead>
                <tbody>
                  {#each visibleResults as r (r.rsid + String(r.position_grch38 ?? r.position_grch37))}
                    <tr
                      class:vb-row-highlight={highlightRsid &&
                        r.rsid.toLowerCase() === highlightRsid.toLowerCase()}
                    >
                      <td class="font-mono"><strong>{r.rsid}</strong></td>
                      <td>{r.chromosome}</td>
                      <td class="font-mono">
                        {r.position_grch38 ? r.position_grch38.toLocaleString() : "Unmapped"}
                      </td>
                      <td class="font-mono muted">
                        {r.position_grch37 ? r.position_grch37.toLocaleString() : "Unmapped"}
                      </td>
                      <td><span class="vb-gt">{r.allele1}{r.allele2}</span></td>
                      <td class="vb-actions">
                        {#if onNavigateToVariant}
                          <button
                            type="button"
                            class="btn btn-link btn-xs"
                            onclick={() => onNavigateToVariant?.(r.rsid, "report")}
                          >
                            Report
                          </button>
                          <button
                            type="button"
                            class="btn btn-link btn-xs"
                            onclick={() => onNavigateToVariant?.(r.rsid, "map")}
                          >
                            Map
                          </button>
                        {/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            {#if truncated}
              <p class="vb-truncate">
                Showing first {displayLimit} of {browserResults.length.toLocaleString()} rows. Narrow
                the region or query a single rsID for a full match set.
              </p>
            {/if}
          {/if}
        </div>
      {/if}
    </div>
  {:else}
    <div class="vb-panel" role="tabpanel" id="vb-panel-reference" aria-labelledby="vb-tab-reference">
      <LocalReferenceBrowser />
    </div>
  {/if}
</section>
