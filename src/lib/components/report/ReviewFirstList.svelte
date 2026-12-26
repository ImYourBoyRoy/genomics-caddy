<!-- ./src/lib/components/report/ReviewFirstList.svelte -->
<script lang="ts">
  /*
  Purpose: Report "Review first" list. One compact row per finding, grouped by
  health area; a row expands inline to show what the finding points you to
  (tests, medicines, conditions, diet, exercise, supplements). Findings that can
  say which way they point (plus clinical and medication-safety items) form the
  main list; findings that cannot say yet sit in a second, collapsed group so
  nothing disappears. Each row leads with one plain sentence on why it matters,
  with the technical names (gene, variant, term) as a supporting line.
  Inputs: report, plan (deriveActionablePlan), jump/open callbacks.
  Outputs: Accessible disclosure rows. Each row states, on screen only, which letters the person carries and
  how many copies of the finding's allele, so the finding reads as theirs rather than as generic text.
  Notes: Wording comes from the authored plan and layperson copy; plainReviewCopy only
  adds the plain sentence beside the technical label. Numbers on rows are sequential in
  reading order. The single app-wide safety line lives in the app footer, not in these rows.
  */
  import '#lib/styles/components/finding-rows.css';
  import type { GeneratedReport } from '../../types/genomics';
  import type { ActionablePlan, TopFinding } from '../../utils/actionabilityEngine';
  import { describeYourResult } from '../../utils/yourResult';
  import { getCompactSimpleReviewAction, getLaypersonTranslation, getSimpleFindingCopy } from '../../utils/layperson';
  import {
    ACTION_DOMAINS,
    ACTION_DOMAIN_LABELS,
    actionsForFinding,
    buildPlanActionItems,
    evidenceMeterLevel,
    reviewConcernFor,
    splitReviewFirst,
    type PlanActionItem,
    type ReviewFirstGroup,
  } from '../../utils/planActions';
  import {
    REVIEW_FIRST_SUBTITLE,
    SECOND_GROUP_HINT,
    SECOND_GROUP_TITLE,
    plainConditionName,
    plainDirectionFor,
    plainReviewHeadline,
    plainPolarityMark,
    technicalLine,
  } from '../../utils/plainReviewCopy';

  interface Props {
    report: GeneratedReport;
    plan: ActionablePlan;
    onJumpToMarker?: (linkId: string) => void;
    onOpenPlan?: () => void;
  }

  let { report, plan, onJumpToMarker, onOpenPlan }: Props = $props();

  const MAX_ROWS = 9;
  const MAX_ACTIONS_PER_DOMAIN = 3;
  const METER_SEGMENTS = [1, 2, 3, 4] as const;

  let actionItems = $derived(buildPlanActionItems(plan));
  let sections = $derived(splitReviewFirst(plan.topFindings, MAX_ROWS));
  let shownCount = $derived(sections.mainCount);
  // The second group (findings that cannot say yet which way they point) starts collapsed.
  let showUnclear = $state(false);
  // Rows are collapsed by default except the top finding in the main list, so the list stays calm.
  let openRows = $state<Record<string, boolean>>({});
  let firstFindingId = $derived(sections.main[0]?.findings[0]?.finding.finding_id ?? '');

  function isOpen(findingId: string): boolean {
    return openRows[findingId] ?? findingId === firstFindingId;
  }

  function toggle(findingId: string): void {
    openRows = { ...openRows, [findingId]: !isOpen(findingId) };
  }

  function copyFor(finding: TopFinding) {
    for (const section of report.sections || []) {
      const marker = section.markers.find((candidate) => candidate.link_id === finding.link_id);
      if (marker) return getSimpleFindingCopy(marker, getLaypersonTranslation(marker));
    }
    return undefined;
  }

  function resultFor(finding: TopFinding) {
    for (const section of report.sections || []) {
      const marker = section.markers.find((candidate) => candidate.link_id === finding.link_id);
      if (marker) return describeYourResult(marker);
    }
    return null;
  }

  function titleFor(finding: TopFinding): string {
    return finding.plain_title || copyFor(finding)?.plain_title || 'Research finding';
  }

  function directionFor(finding: TopFinding): string {
    return finding.direction_label || copyFor(finding)?.direction_label || 'Direction incomplete';
  }

  /** Bold headline: the finding's own plain title, rewritten only where it still reads technical. */
  function headlineFor(finding: TopFinding): string {
    return plainReviewHeadline({ plain_title: titleFor(finding), gene: finding.gene, direction_label: directionFor(finding) });
  }

  /** Second line: what the direction label means for the person, naming the condition when the finding has one. */
  function whyFor(finding: TopFinding): string {
    return plainDirectionFor(directionFor(finding), plainConditionName(finding.condition_labels)).plain;
  }

  /** Supporting line: gene, original title when the headline was rewritten, variant and rsID. */
  function technicalFor(finding: TopFinding): string {
    const original = titleFor(finding);
    return technicalLine([
      finding.gene,
      original === headlineFor(finding) ? '' : original,
      finding.variant_name,
      finding.rsid,
    ]);
  }

  function meaningFor(finding: TopFinding): string {
    const copy = copyFor(finding);
    if (!copy) return 'A DNA-linked finding is available to review in the right personal context.';
    return [copy.signal, copy.why_it_matters].filter(Boolean).join(' ');
  }

  function nextStepFor(finding: TopFinding): string {
    const action = copyFor(finding)?.review_action ?? 'Review the detailed finding for personal relevance.';
    return getCompactSimpleReviewAction(action);
  }

  function actionsByDomain(finding: TopFinding) {
    const linked = actionsForFinding(actionItems, finding);
    return ACTION_DOMAINS.map((domain) => ({
      domain,
      items: linked.filter((item) => item.domain === domain),
    })).filter((entry) => entry.items.length > 0);
  }

  function polarityMark(item: PlanActionItem): string {
    return plainPolarityMark(item.polarity);
  }
</script>

{#snippet groupList(list: ReviewFirstGroup[], idPrefix: string, neutral: boolean)}
  {#each list as group (group.id)}
    <section class="review-group" aria-labelledby="{idPrefix}-{group.id}">
      <h4 id="{idPrefix}-{group.id}" class="review-group-title">
        {group.label}
        <span class="review-group-count">{group.findings.length}</span>
      </h4>
      <ul class="review-group-rows">
        {#each group.findings as { finding, position } (finding.finding_id)}
          {@const open = isOpen(finding.finding_id)}
          {@const domainGroups = actionsByDomain(finding)}
          {@const you = resultFor(finding)}
          <li
            class="review-row"
            data-priority={position}
            data-concern={reviewConcernFor(finding)}
            data-unclear={neutral}
            data-open={open}
          >
            <button
              type="button"
              class="review-row-head"
              aria-expanded={open}
              aria-controls={open ? `review-detail-${finding.finding_id}` : undefined}
              onclick={() => toggle(finding.finding_id)}
            >
              <span class="review-rank" aria-label={neutral ? `Number ${position}` : `Priority ${position}`}>{position}</span>
              <span class="review-main">
                <span class="review-title">{headlineFor(finding)}</span>
                <span class="review-why">{whyFor(finding)}</span>
                <span class="review-tech">{technicalFor(finding)}</span>
                <span class="review-direction">Technical term: {directionFor(finding)}</span>
                {#if you}
                  <span class="review-you">You: <strong>{you.genotype}</strong>{#if you.phrase} · {you.phrase}{/if}</span>
                {/if}
              </span>
              <span class="review-tags">
                {#each domainGroups as entry (entry.domain)}
                  <span class="domain-tag" data-domain={entry.domain}>{ACTION_DOMAIN_LABELS[entry.domain]}</span>
                {/each}
              </span>
              <span
                class="evidence-meter"
                role="img"
                aria-label="Evidence strength {evidenceMeterLevel(finding.evidence_tiers)} of 4"
              >
                {#each METER_SEGMENTS as segment (segment)}
                  <span class="evidence-meter-segment" data-on={segment <= evidenceMeterLevel(finding.evidence_tiers)}></span>
                {/each}
              </span>
              <span class="review-chevron" aria-hidden="true"></span>
            </button>

            {#if open}
              <div class="review-detail" id="review-detail-{finding.finding_id}">
                <p class="review-meaning"><strong>Why this matters to you</strong> {meaningFor(finding)}</p>
                <p class="review-next action-queue-next">
                  <strong>What to do next</strong> {nextStepFor(finding)}
                </p>

                {#if domainGroups.length > 0}
                  <div class="review-points">
                    <h5>This points you to</h5>
                    <dl class="review-points-list">
                      {#each domainGroups as entry (entry.domain)}
                        <div class="review-points-row">
                          <dt><span class="domain-tag" data-domain={entry.domain}>{ACTION_DOMAIN_LABELS[entry.domain]}</span></dt>
                          <dd>
                            <ul>
                              {#each entry.items.slice(0, MAX_ACTIONS_PER_DOMAIN) as item (item.id)}
                                <li data-polarity={item.polarity}>
                                  <span class="polarity-mark">{polarityMark(item)}</span>
                                  <span class="point-text">{item.text}</span>
                                </li>
                              {/each}
                            </ul>
                            {#if entry.items.length > MAX_ACTIONS_PER_DOMAIN}
                              <span class="review-more">+{entry.items.length - MAX_ACTIONS_PER_DOMAIN} more in Plan</span>
                            {/if}
                          </dd>
                        </div>
                      {/each}
                    </dl>
                  </div>
                {/if}

                <div class="review-row-actions">
                  {#if onJumpToMarker}
                    <button class="btn btn-xs btn-link jump-btn" type="button" onclick={() => onJumpToMarker?.(finding.link_id)}>
                      View proof →
                    </button>
                  {/if}
                  {#if onOpenPlan && domainGroups.length > 0}
                    <button class="btn btn-xs btn-link jump-btn" type="button" onclick={() => onOpenPlan?.()}>
                      Open in Plan →
                    </button>
                  {/if}
                </div>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/each}
{/snippet}

<section class="action-queue review-first card" aria-labelledby="review-first-title">
  <header class="review-first-header">
    <div>
      <span class="review-first-kicker">Start here</span>
      <h3 id="review-first-title">Review first</h3>
      <p>{REVIEW_FIRST_SUBTITLE}</p>
    </div>
    <span class="review-first-count">{shownCount} shown</span>
  </header>

  {#if shownCount > 0}
    <div class="review-list">
      {@render groupList(sections.main, 'review-group', false)}
    </div>
  {:else if sections.unclearCount === 0}
    <div class="review-empty">
      <strong>No immediate genetic follow-up prompts were generated.</strong>
      <span>Use routine care and selected personal context to guide follow-up.</span>
    </div>
  {:else}
    <div class="review-empty">
      <strong>None of your top results can say yet which way they point.</strong>
      <span>They are listed below, so nothing is hidden.</span>
    </div>
  {/if}

  {#if sections.unclearCount > 0}
    <section class="review-unclear" aria-labelledby="review-unclear-title">
      <h4 class="review-unclear-heading">
        <button
          type="button"
          id="review-unclear-title"
          class="review-unclear-toggle"
          aria-expanded={showUnclear}
          aria-controls={showUnclear ? 'review-unclear-body' : undefined}
          onclick={() => (showUnclear = !showUnclear)}
        >
          <span class="review-unclear-label">{SECOND_GROUP_TITLE}</span>
          <span class="review-group-count">{sections.unclearCount}</span>
          <span class="review-chevron" aria-hidden="true" data-open={showUnclear}></span>
        </button>
      </h4>
      {#if showUnclear}
        <div class="review-unclear-body" id="review-unclear-body">
          <p class="review-unclear-hint">{SECOND_GROUP_HINT}</p>
          <div class="review-list">
            {@render groupList(sections.unclear, 'review-unclear-group', true)}
          </div>
        </div>
      {/if}
    </section>
  {/if}
</section>
