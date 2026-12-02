<!-- ./src/lib/components/report/LinkedConditionsPanel.svelte -->
<script lang="ts">
  /*
  Purpose: Show, for one variant, which conditions, lab measures and traits published studies link it to, which way the
  reported allele pushes each one, how strongly, and how many copies of that allele this profile carries when that can
  be established safely.
  Inputs: the variant's catalog rows, this profile's call (genotype) and optional forward-strand allele set, and a
  compact flag for the simple view. Used on report cards and on genome-wide Discovery cards.
  Notes: Direction always describes the allele, never the person. Every row says so in words, not only by colour, and the
  footer states these are population associations, not a diagnosis or personal risk. Logic lives in utils/linkedConditions.ts.
  Styling lives in styles/components/linked-conditions.css (static sheet for WebKitGTK).
  */
  import type { GwasAssociation } from '../../types/genomics';
  import {
    buildLinkedConditions,
    describeLinkedEntry,
    describeLinkedStrength,
    describeYourCopies,
    type LinkedTraitEntry,
  } from '../../utils/linkedConditions';
  import '#lib/styles/components/linked-conditions.css';

  interface Props {
    associations: readonly GwasAssociation[] | null | undefined;
    genotype: string | null | undefined;
    alleleSet?: readonly string[] | null;
    compact?: boolean;
  }

  let { associations, genotype, alleleSet = null, compact = false }: Props = $props();

  const view = $derived(buildLinkedConditions(associations, { genotype, alleleSet }));
  const COMPACT_LIMIT = 3;
  let showAll = $state(false);
  const shown = $derived(view.conditions.length + view.measurements.length + view.traits.length);
  // In the simple view only the first few links across all groups are shown until the person asks for more.
  const groups = $derived.by(() => {
    let budget = compact && !showAll ? COMPACT_LIMIT : Infinity;
    return [
      { id: 'condition', title: 'Conditions', entries: view.conditions },
      { id: 'measurement', title: 'Lab measures and body markers', entries: view.measurements },
      { id: 'trait', title: 'Traits', entries: view.traits },
    ]
      .map((group) => {
        const entries = group.entries.slice(0, budget);
        budget -= entries.length;
        return { ...group, entries };
      })
      .filter((group) => group.entries.length > 0);
  });

  const ARROW: Record<LinkedTraitEntry['direction'], string> = { raises: '▲', lowers: '▼', mixed: '↕', unclear: '•' };
  const DIRECTION_WORD: Record<LinkedTraitEntry['direction'], string> = {
    raises: 'Higher',
    lowers: 'Lower',
    mixed: 'Mixed',
    unclear: 'Direction unclear',
  };

  function directionWord(entry: LinkedTraitEntry): string {
    if (entry.direction === 'unclear' && entry.unclearReason === 'no_allele') return 'Version not named';
    if (entry.effectKind === 'odds_ratio') return entry.direction === 'raises' ? 'Higher odds' : 'Lower odds';
    if (entry.group === 'condition' && (entry.direction === 'raises' || entry.direction === 'lowers')) {
      return entry.direction === 'raises' ? 'Higher chance' : 'Lower chance';
    }
    return DIRECTION_WORD[entry.direction];
  }
</script>

{#if groups.length || view.needsRefresh}
  <section class="linked-conditions" aria-label="What this variant is linked to">
    <h4 class="linked-title">
      What this variant is linked to
      {#if view.total}<span class="linked-count">{view.total} in published studies</span>{/if}
    </h4>

    {#if view.needsRefresh && !groups.length}
      <p class="linked-note">
        Published studies link this variant to other conditions and traits, but this copy of the catalog does not say
        which way. Download the latest GWAS Catalog in Settings (Reference databases) to see direction and strength.
      </p>
    {/if}

    {#each groups as group (group.id)}
      <div class="linked-group">
        <h5 class="linked-group-title">{group.title}</h5>
        <ul class="linked-list">
          {#each group.entries as entry (entry.key)}
            <li class="linked-row" data-direction={entry.direction}>
              <span class="linked-arrow" aria-hidden="true">{ARROW[entry.direction]}</span>
              <div class="linked-body">
                <p class="linked-headline">
                  <strong>{entry.label}</strong>
                  <span class="linked-direction">{directionWord(entry)}</span>
                </p>
                <p class="linked-sentence">{describeLinkedEntry(entry)}</p>
                {#if !compact}
                  <p class="linked-meta">
                    {#if describeLinkedStrength(entry.strength)}<span>{describeLinkedStrength(entry.strength)}</span>{/if}
                    {#if describeYourCopies(entry)}<span class="linked-copies" data-copies={entry.copies ?? 'unknown'}>{describeYourCopies(entry)}</span>{/if}
                    <span>{entry.studyCount} {entry.studyCount === 1 ? 'study' : 'studies'}</span>
                    {#if entry.topStudy?.pubmedUrl}
                      <a href={entry.topStudy.pubmedUrl} target="_blank" rel="noreferrer">
                        {entry.topStudy.author || 'Study'}{entry.topStudy.year ? ` ${entry.topStudy.year}` : ''} on PubMed
                      </a>
                    {/if}
                  </p>
                {:else if describeYourCopies(entry)}
                  <p class="linked-meta"><span class="linked-copies" data-copies={entry.copies ?? 'unknown'}>{describeYourCopies(entry)}</span></p>
                {/if}
              </div>
            </li>
          {/each}
        </ul>
      </div>
    {/each}

    {#if compact && shown > COMPACT_LIMIT}
      <button type="button" class="linked-toggle" aria-expanded={showAll} onclick={() => (showAll = !showAll)}>
        {showAll ? 'Show fewer' : `Show all ${shown}`}
      </button>
    {/if}

    {#if groups.length}
      <p class="linked-note">
        From published population studies (GWAS Catalog). “Higher” or “lower” describes the version of the variant the
        studies reported, across large groups of people. It is not a diagnosis and not your personal risk.
      </p>
    {/if}
  </section>
{/if}
