<!-- ./src/lib/components/report/PlanView.svelte -->
<script lang="ts">
  /*
  Purpose: "Your plan" tab. Gathers every DNA-linked next step (tests,
  medicines, conditions, diet, exercise, supplements) in one scannable list so
  people can act without re-reading the whole report.
  Inputs: generatedReport (or null while loading), onViewProof, onOpenReport, and optional
  themesByDomain (grouped food, exercise and supplement themes).
  Outputs: Domain filter chips, per-domain action rows, "View proof" links, and
  a copyable lab request list. No genotype values are rendered. A domain that has grouped
  themes shows them as cards (RecommendationThemeGroupList) with the DNA basis once per card
  instead of one row per original recommendation; the other domains keep their rows and their
  "Ask your doctor / Good habit to lean into / Best to avoid" markers.
  Notes: Items come from deriveActionablePlan via planActions; evidence labels
  and avoid/discuss framing are preserved. Safety copy lives in the app footer.
  */
  import '#lib/styles/components/finding-rows.css';
  import '#lib/styles/components/plan-view.css';
  import '#lib/styles/components/page-header.css';
  import type { GeneratedReport } from '../../types/genomics';
  import { buildLabRequestListText, deriveActionablePlan } from '../../utils/actionabilityEngine';
  import {
    ACTION_DOMAINS,
    ACTION_DOMAIN_LABELS,
    buildPlanActionItems,
    groupActionsByDomain,
    type ActionDomain,
    type PlanActionItem,
  } from '../../utils/planActions';
  import { plainPolarityMark } from '../../utils/plainReviewCopy';
  import { plainGeneLine } from '../../utils/planRowCopy';
  import type { RecommendationTheme, RecommendationThemeGroup } from '../../utils/recommendationThemes.types';
  import RecommendationThemeGroupList from './RecommendationThemeGroupList.svelte';
  import { summaryForReport } from '../../utils/reportSummaryCache';
  import type { AncestryGroup } from '../../utils/ancestryGroup';
  import { KIND_LABELS } from './summaryLabels';

  /** Areas whose per-item rows can be replaced by grouped themes. */
  type ThemeDomain = Extract<ActionDomain, 'diet' | 'exercise' | 'supplements'>;

  interface Props {
    generatedReport: GeneratedReport | null;
    isGeneratingReport?: boolean;
    /** Reveal the proof (DNA finding) behind an action, by report link id. */
    onViewProof?: (linkId: string) => void;
    onOpenReport?: () => void;
    /**
     * Grouped themes per area. A flat RecommendationTheme[] is split by polarity; a
     * RecommendationThemeGroup[] keeps its own labels. An area with no themes keeps its rows.
     */
    themesByDomain?: Partial<Record<ThemeDomain, RecommendationTheme[] | RecommendationThemeGroup[]>>;
    /** The population group the person chose for this profile (Context tab), or null. Keeps this tab's summary the same as the Report tab's. */
    ancestry?: AncestryGroup | null;
  }

  let { generatedReport, isGeneratingReport = false, onViewProof, onOpenReport, themesByDomain, ancestry = null }: Props = $props();

  const DOMAIN_BLURBS: Record<ActionDomain, string> = {
    tests: 'Labs and checks worth asking about.',
    medicines: 'Prescription pathways to raise with a prescriber or pharmacist.',
    conditions: 'Patterns your DNA is associated with, to bring to a clinician.',
    diet: 'Foods to lean toward or steer away from.',
    exercise: 'Training and recovery starting points.',
    supplements: 'Options to consider, and ones to avoid.',
  };

  let plan = $derived(generatedReport ? deriveActionablePlan(generatedReport) : null);
  // The ranked headlines for the strip at the top. One per report, shared with the Report and Ask AI tabs.
  let summary = $derived(generatedReport && plan ? summaryForReport(generatedReport, plan, ancestry) : null);
  let items = $derived(plan ? buildPlanActionItems(plan) : []);
  let byDomain = $derived(groupActionsByDomain(items));
  // The ranked list is already the first thing on the Report tab, so here it starts folded (one line and a link back).
  let concernsOpen = $state(false);
  const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  let concernsTitle = $derived.by(() => {
    const count = summary?.concerns.length ?? 0;
    if (count === 1) return 'Your top result (from your summary)';
    return `Your top ${NUMBER_WORDS[count] ?? count} (from your summary)`;
  });
  let activeDomain = $state<ActionDomain | 'all'>('all');
  // The Plan tab is mounted without props for themes, so it groups its own plan; a caller can still pass themes in.
  let effectiveThemes = $derived(
    themesByDomain
      ?? (plan
        ? { diet: plan.diet.themes, exercise: plan.activity.themes, supplements: plan.supplementThemes }
        : undefined),
  );

  /** Themes for an area, normalised to groups (flat themes are split by polarity inside the list). */
  function themeGroupsFor(domain: ActionDomain): RecommendationThemeGroup[] | null {
    const list = effectiveThemes?.[domain as ThemeDomain];
    if (!list || list.length === 0) return null;
    return isGroupList(list) ? list : null;
  }

  function flatThemesFor(domain: ActionDomain): RecommendationTheme[] | null {
    const list = effectiveThemes?.[domain as ThemeDomain];
    if (!list || list.length === 0) return null;
    return isGroupList(list) ? null : list;
  }

  function isGroupList(list: RecommendationTheme[] | RecommendationThemeGroup[]): list is RecommendationThemeGroup[] {
    return list.length > 0 && 'themes' in list[0];
  }

  /** What the area's filter chip counts: themes when the area is grouped, otherwise rows. */
  function domainCount(domain: ActionDomain): number {
    const groups = themeGroupsFor(domain);
    if (groups) return groups.reduce((total, group) => total + group.themes.length, 0);
    const flat = flatThemesFor(domain);
    return flat ? flat.length : byDomain[domain].length;
  }

  let totalCount = $derived(ACTION_DOMAINS.reduce((total, domain) => total + domainCount(domain), 0));
  let visibleDomains = $derived(
    ACTION_DOMAINS.filter((domain) => domainCount(domain) > 0 && (activeDomain === 'all' || activeDomain === domain)),
  );
  // Each area shows its first rows; the rest are one click away so 200+ items never become a wall.
  const INITIAL_ROWS = 6;
  let expandedDomains = $state<Partial<Record<ActionDomain, boolean>>>({});
  let labRequestCopied = $state(false);
  let labRequestFailed = $state(false);

  function proofLinkFor(item: PlanActionItem): string | undefined {
    if (!generatedReport) return undefined;
    const ids = new Set(item.markerIds);
    for (const section of generatedReport.sections) {
      const marker = section.markers.find((candidate) => ids.has(candidate.link_id) || ids.has(candidate.rsid));
      if (marker?.link_id) return marker.link_id;
    }
    return undefined;
  }

  function rowsFor(domain: ActionDomain): PlanActionItem[] {
    return expandedDomains[domain] ? byDomain[domain] : byDomain[domain].slice(0, INITIAL_ROWS);
  }

  function toggleDomain(domain: ActionDomain): void {
    expandedDomains = { ...expandedDomains, [domain]: !expandedDomains[domain] };
  }

  /** Hide placeholder purpose text that only restates that the test depends on context. */
  function usefulDetail(item: PlanActionItem): string {
    return /^purpose depends on/i.test(item.detail.trim()) ? '' : item.detail;
  }

  function polarityLabel(item: PlanActionItem): string {
    // A test that is only optional is not a "habit to lean into": say what it is.
    if (item.domain === 'tests' && item.polarity === 'do') return 'Optional check';
    return plainPolarityMark(item.polarity);
  }

  async function copyLabRequestList(): Promise<void> {
    if (!plan) return;
    try {
      await navigator.clipboard.writeText(buildLabRequestListText(plan.labTests));
      labRequestCopied = true;
      labRequestFailed = false;
      window.setTimeout(() => { labRequestCopied = false; }, 1800);
    } catch {
      labRequestCopied = false;
      labRequestFailed = true;
    }
  }
</script>

<div class="plan-view pg-scope">
  <header class="pg-header plan-header">
    <div class="pg-header-text">
      <span class="ds-eyebrow">Your plan</span>
      <h2 class="ds-title">What your DNA points you to</h2>
      <p class="ds-lead">Every next step from your report, grouped by what you would do with it.</p>
    </div>
    {#if onOpenReport}
      <div class="pg-actions">
        <button type="button" class="btn btn-secondary btn-sm" onclick={() => onOpenReport?.()}>Back to report</button>
      </div>
    {/if}
  </header>

  {#if isGeneratingReport && !generatedReport}
    <div class="plan-empty" role="status">Building your plan…</div>
  {:else if !generatedReport || totalCount === 0}
    <div class="plan-empty" role="status">
      <strong>No plan items yet.</strong>
      <span>Import a DNA file and open the report; matching tests, foods, and options appear here.</span>
    </div>
  {:else}
    {#if summary && summary.concerns.length > 0}
      <!-- Compact on purpose: the full ranked list lives in Your summary. Here it is one line that opens in place. -->
      <section class="plan-concerns pg-card" aria-labelledby="plan-concerns-title">
        <div class="plan-concerns-head">
          <div>
            <h3 id="plan-concerns-title" class="pg-card-title plan-concerns-title">
              <button
                type="button"
                class="plan-concerns-toggle"
                aria-expanded={concernsOpen}
                aria-controls="plan-concerns-body"
                onclick={() => (concernsOpen = !concernsOpen)}
              >
                <span class="plan-concerns-caret" aria-hidden="true">{concernsOpen ? '▾' : '▸'}</span>
                <span>{concernsTitle}</span>
              </button>
            </h3>
            <p class="pg-helper">
              {#if concernsOpen}
                Start with number 1. Each one is explained in full in your report.
              {:else}
                Starts with: {summary.concerns[0].headline}
              {/if}
            </p>
          </div>
          {#if onOpenReport}
            <button type="button" class="plan-concerns-link" onclick={() => onOpenReport?.()}>
              See why in Your summary
            </button>
          {/if}
        </div>
        <!-- Always in the page (hidden when folded) so the button's aria-controls always names a real element. -->
        <div id="plan-concerns-body" hidden={!concernsOpen}>
          <ol class="plan-concerns-list">
            {#each summary.concerns as concern, index (concern.concern_id)}
              <li class="plan-concern" data-start={index === 0 ? 'true' : undefined}>
                <div class="plan-concern-main">
                  <span class="plan-concern-headline">{concern.headline}</span>
                  {#if concern.what_to_do}<span class="plan-concern-action">{concern.what_to_do}</span>{/if}
                </div>
                <span class="plan-concern-tags">
                  {#if index === 0}<span class="plan-concern-start">Start here</span>{/if}
                  <span class="plan-concern-kind ds-pill">{KIND_LABELS[concern.kind]}</span>
                  {#if concern.evidence_label}<span class="ds-pill">{concern.evidence_label}</span>{/if}
                </span>
              </li>
            {/each}
          </ol>
        </div>
      </section>
    {/if}

    <div class="plan-filters" role="group" aria-label="Filter plan by area">
      <button type="button" class="plan-filter" aria-pressed={activeDomain === 'all'} onclick={() => (activeDomain = 'all')}>
        All <span class="plan-filter-count">{totalCount}</span>
      </button>
      {#each ACTION_DOMAINS as domain (domain)}
        {#if domainCount(domain) > 0}
          <button
            type="button"
            class="plan-filter"
            data-domain={domain}
            aria-pressed={activeDomain === domain}
            onclick={() => (activeDomain = domain)}
          >
            {ACTION_DOMAIN_LABELS[domain]} <span class="plan-filter-count">{domainCount(domain)}</span>
          </button>
        {/if}
      {/each}
    </div>

    <div class="plan-sections">
      {#each visibleDomains as domain (domain)}
        <section class="plan-section pg-card" aria-labelledby="plan-{domain}-title">
          <header class="plan-section-head">
            <div>
              <h3 id="plan-{domain}-title"><span class="domain-tag" data-domain={domain}>{ACTION_DOMAIN_LABELS[domain]}</span></h3>
              <p>{DOMAIN_BLURBS[domain]}</p>
            </div>
            {#if domain === 'tests' && plan && plan.labTests.length > 0}
              <button type="button" class="btn btn-secondary btn-sm" onclick={copyLabRequestList}>
                {labRequestCopied ? 'Copied' : labRequestFailed ? 'Copy failed' : 'Copy lab request list'}
              </button>
            {/if}
          </header>
          {#if themeGroupsFor(domain) || flatThemesFor(domain)}
            <RecommendationThemeGroupList
              groups={themeGroupsFor(domain) ?? undefined}
              themes={flatThemesFor(domain) ?? []}
              labelLevel={4}
              onJumpToMarker={onViewProof ? (linkIds) => { if (linkIds[0]) onViewProof?.(linkIds[0]); } : undefined}
            />
          {:else}
            <ul class="plan-items">
              {#each rowsFor(domain) as item (item.id)}
                {@const proofLink = proofLinkFor(item)}
                <li class="plan-item" data-polarity={item.polarity}>
                  <span class="polarity-mark">{polarityLabel(item)}</span>
                  <div class="plan-item-body">
                    <span class="plan-item-text">{item.text}</span>
                    {#if usefulDetail(item)}
                      <span class="plan-item-detail">{usefulDetail(item)}</span>
                    {/if}
                    <span class="plan-item-meta">
                      {#if item.evidence}<span class="plan-item-tag">{item.evidenceText ?? item.evidence}</span>{/if}
                      {#if item.genes.length > 0}<span>{plainGeneLine(item.genes)}</span>{/if}
                    </span>
                  </div>
                  {#if proofLink && onViewProof}
                    <button type="button" class="plan-proof-link" onclick={() => onViewProof?.(proofLink)}>
                      See the DNA behind this →
                    </button>
                  {/if}
                </li>
              {/each}
            </ul>
            {#if byDomain[domain].length > INITIAL_ROWS}
              <button type="button" class="plan-more" aria-expanded={!!expandedDomains[domain]} onclick={() => toggleDomain(domain)}>
                {expandedDomains[domain] ? 'Show fewer' : `Show all ${byDomain[domain].length}`}
              </button>
            {/if}
          {/if}
        </section>
      {/each}
    </div>
  {/if}
</div>
