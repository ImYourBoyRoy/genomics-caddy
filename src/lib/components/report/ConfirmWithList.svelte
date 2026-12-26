<!-- ./src/lib/components/report/ConfirmWithList.svelte -->
<script lang="ts">
  /*
  Module Docstring:
  Purpose: Displays follow-up laboratory testing suggestions for a variant.
  Responsibilities:
  - Format lab tests and physical observations as one compact chip row.
  - Say plainly what the list is ("Ways to check this") and cap the default row; people can reveal the remainder.
  Key Inputs: confirmWith (string[]).
  Key Outputs: Lab confirmation recommendation block.
  Operational Notes: Stylized using the .confirm-pathway class wrapper in theme.css (chips are sentence case, 14px).
  */

  interface Props {
    confirmWith?: string[];
  }

  const VISIBLE_LIMIT = 4;

  let { confirmWith = [] }: Props = $props();
  const uid = $props.id();
  let titleId = $derived(`${uid}-confirm-title`);
  let showAll = $state(false);
  let visible = $derived(showAll ? confirmWith : confirmWith.slice(0, VISIBLE_LIMIT));
  let hiddenCount = $derived(Math.max(0, confirmWith.length - VISIBLE_LIMIT));
</script>

{#if confirmWith && confirmWith.length > 0}
  <div class="confirm-pathway">
    <span class="sec-title" id={titleId}>Ways to check this</span>
    <ul class="confirm-list" aria-labelledby={titleId}>
      {#each visible as item, i (i)}
        <li>{item}</li>
      {/each}
      {#if hiddenCount > 0}
        <li class="confirm-more">
          <button
            type="button"
            class="confirm-more-btn"
            aria-expanded={showAll}
            aria-label={showAll ? 'Show fewer ways to check this' : `Show ${hiddenCount} more ways to check this`}
            onclick={() => (showAll = !showAll)}
          >
            {showAll ? 'Show fewer' : `+${hiddenCount} more`}
          </button>
        </li>
      {/if}
    </ul>
  </div>
{/if}
