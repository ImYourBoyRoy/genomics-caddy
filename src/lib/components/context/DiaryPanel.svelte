<script lang="ts">
  import type { GenomeSample } from '../../types/genomics';
  import cycleSupport from '../../marker-packs/cycle_support_guidance.json';
  import CycleDiaryEditor from '../ai/CycleDiaryEditor.svelte';
  import {
    saveProfileContext,
    type ProfileContext,
  } from '../../utils/profileContext';
  import { cycleDiaryAppliesToContext } from '../../utils/cycleDiary';
  import { reproductiveContextOptionIsSuggestedForSex } from '../../utils/reproductiveContext';
  import { formatProfileSexLabel } from '../../utils/uiLabels';
  import '#lib/styles/components/page-header.css';
  import '#lib/styles/components/diary-panel.css';

  interface Props {
    selectedSample: GenomeSample;
    profileContext: ProfileContext;
    onOpenContext?: () => void;
  }

  let {
    selectedSample,
    profileContext = $bindable(),
    onOpenContext,
  }: Props = $props();

  let suggestionSex = $derived(formatProfileSexLabel(selectedSample.genetic_sex, profileContext.biologicalSexOverride));
  let contextOptions = $derived(cycleSupport.context_options.filter((option) => option.id !== 'none_or_unknown'));
  let suggestedContextOptions = $derived(contextOptions.filter((option) =>
    reproductiveContextOptionIsSuggestedForSex(option.id, suggestionSex),
  ));
  let otherContextOptions = $derived(contextOptions.filter((option) =>
    !reproductiveContextOptionIsSuggestedForSex(option.id, suggestionSex),
  ));
  let diaryAvailable = $derived(cycleDiaryAppliesToContext(profileContext.selectedReproductiveContext));

  $effect(() => {
    profileContext.safety;
    profileContext.selectedReproductiveContext;
    saveProfileContext(selectedSample.id, profileContext);
  });

  function setContext(event: Event): void {
    profileContext = {
      ...profileContext,
      selectedReproductiveContext: (event.currentTarget as HTMLSelectElement).value,
    };
    saveProfileContext(selectedSample.id, profileContext);
  }
</script>

<div class="diary-page pg-scope">
  <header class="diary-hero pg-header">
    <div class="pg-header-text">
      <span class="ds-eyebrow">Optional local tracker</span>
      <h2 class="ds-title">Diary</h2>
      <p class="ds-lead">Write down what you notice over time. Entries stay with this profile and can be included in exports.</p>
    </div>
  </header>

  <section class="diary-context pg-card" aria-labelledby="diary-context-title">
    <div class="diary-context-text">
      <h3 id="diary-context-title" class="pg-card-title">Choose a context to track</h3>
      <p class="pg-helper">The diary currently supports cycle and symptom observations. Other context types remain available in Your background and in exports.</p>
    </div>
    <div class="diary-context-controls">
      <select aria-labelledby="diary-context-title" value={profileContext.selectedReproductiveContext} onchange={setContext}>
        <option value="">No diary selected</option>
        <optgroup label="Suggested for this profile">
          {#each suggestedContextOptions as option (option.id)}
            <option value={option.id}>{option.label}</option>
          {/each}
        </optgroup>
        {#if otherContextOptions.length > 0}
          <optgroup label="Other contexts — choose if relevant">
            {#each otherContextOptions as option (option.id)}
              <option value={option.id}>{option.label}</option>
            {/each}
          </optgroup>
        {/if}
      </select>
      {#if onOpenContext}
        <button type="button" class="btn btn-secondary" onclick={() => onOpenContext?.()}>Open Context</button>
      {/if}
    </div>
  </section>

  {#if diaryAvailable}
    <section class="diary-editor pg-card" aria-labelledby="diary-editor-title">
      <div class="diary-editor-heading">
        <div>
          <span class="ds-eyebrow">{cycleSupport.diary_schema.title}</span>
          <h3 id="diary-editor-title" class="pg-card-title">Track observations for {selectedSample.name}</h3>
        </div>
        <span class="diary-local-label">Saved locally</span>
      </div>
      <CycleDiaryEditor
        bind:personalSafetyContext={profileContext.safety}
        sampleId={selectedSample.id}
        reproductiveContext={profileContext.selectedReproductiveContext}
        expandedByDefault
      />
    </section>
  {:else}
    <section class="diary-empty pg-card" aria-labelledby="diary-empty-title">
      <div class="diary-empty-mark" aria-hidden="true">✦</div>
      <div>
        <h3 id="diary-empty-title" class="pg-card-title">Your diary is optional</h3>
        <p class="pg-helper">Select a cycle or symptom context above when you want to record observations. Nothing is required for the DNA report.</p>
      </div>
    </section>
  {/if}
</div>
