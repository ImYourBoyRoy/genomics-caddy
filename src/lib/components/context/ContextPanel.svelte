<script lang="ts">
  import type { GenomeSample } from '../../types/genomics';
  import cycleSupport from '../../marker-packs/cycle_support_guidance.json';
  import ReproductiveContextEditor from '../ai/ReproductiveContextEditor.svelte';
  import {
    clearUnassignedLegacyAiProfile,
    loadUnassignedLegacyAiProfile,
    profileContextHasContent,
    saveProfileContext,
    type ProfileContext,
    type ProfileContextNotes,
  } from '../../utils/profileContext';
  import {
    parseContextList,
    EMPTY_PERSONAL_DIETARY_PROFILE,
    type PersonalSafetyContext,
  } from '../../utils/personalSafetyContext';
  import { reproductiveContextOptionIsSuggestedForSex } from '../../utils/reproductiveContext';
  import { ANCESTRY_HINT, ANCESTRY_OPTIONS, normalizeStoredAncestry } from '../../utils/ancestryGroup';
  import { formatProfileSexLabel } from '../../utils/uiLabels';
  import '#lib/styles/components/context-panel.css';
  import '#lib/styles/components/page-header.css';

  interface Props {
    selectedSample: GenomeSample;
    profileContext: ProfileContext;
    onOpenDiary?: () => void;
  }

  let {
    selectedSample,
    profileContext = $bindable(),
    onOpenDiary,
  }: Props = $props();

  type NoteKey = keyof ProfileContextNotes;
  type SafetyKey = 'medications' | 'supplements' | 'allergies' | 'symptoms' | 'labObservations';
  type DietaryKey = keyof typeof EMPTY_PERSONAL_DIETARY_PROFILE;

  const noteFields: Array<{ key: NoteKey; label: string; placeholder: string; roomy?: boolean }> = [
    { key: 'goals', label: 'Goals', placeholder: 'What would you like to improve or understand?', roomy: true },
    { key: 'challenges', label: 'Challenges and symptoms', placeholder: 'Symptoms, patterns, or day-to-day challenges.', roomy: true },
    { key: 'relevantBodySystems', label: 'Relevant body systems or life context', placeholder: 'For example: thyroid, cardiovascular, reproductive, sleep.' },
    { key: 'diagnoses', label: 'Diagnoses or working diagnoses', placeholder: 'Diagnoses you choose to record for context.' },
    { key: 'supportiveTests', label: 'Supportive tests or clinician findings', placeholder: 'Test names, dates, or concise clinician notes.' },
    { key: 'reproductiveHormoneContext', label: 'Additional hormone or reproductive notes', placeholder: 'Anything not covered by the hormone and care fields further down.' },
  ];

  const safetyFields: Array<{ key: SafetyKey; label: string; placeholder: string; roomy?: boolean }> = [
    { key: 'medications', label: 'Medications', placeholder: 'Exact product names, active ingredients, dose, or schedule.', roomy: true },
    { key: 'supplements', label: 'Supplements and OTC products', placeholder: 'Product names and approximate use.' },
    { key: 'allergies', label: 'Allergies and intolerances', placeholder: 'Food, medication, or environmental reactions.' },
    { key: 'symptoms', label: 'Symptoms and timing', placeholder: 'What happens, when it happens, and what changes it.' },
    { key: 'labObservations', label: 'Recent labs or clinician findings', placeholder: 'Test, value, unit, date, and reference range when known.' },
  ];

  const dietaryFields: Array<{ key: DietaryKey; label: string; placeholder: string }> = [
    { key: 'hard_exclusions', label: 'Foods or ingredients to exclude', placeholder: 'One item per line.' },
    { key: 'allergies_confirmed', label: 'Confirmed food allergies', placeholder: 'One item per line.' },
    { key: 'allergies_suspected', label: 'Suspected food reactions', placeholder: 'One item per line.' },
    { key: 'religious_cultural_profiles', label: 'Religious or cultural pattern', placeholder: 'For example: halal, kosher, vegetarian.' },
    { key: 'ethical_preference_profiles', label: 'Ethical preferences', placeholder: 'For example: vegan, local, low-waste.' },
    { key: 'medical_diet_profiles', label: 'Medical diet pattern', placeholder: 'For example: low-FODMAP, gluten-free, renal diet.' },
    { key: 'goals', label: 'Diet goals', placeholder: 'For example: high protein, weight change, performance.' },
  ];

  let legacyContext = $state(loadUnassignedLegacyAiProfile());
  let suggestionSex = $derived(formatProfileSexLabel(selectedSample.genetic_sex, profileContext.biologicalSexOverride));
  let contextOptions = $derived(cycleSupport.context_options.filter((option) => option.id !== 'none_or_unknown'));
  let suggestedContextOptions = $derived(contextOptions.filter((option) =>
    reproductiveContextOptionIsSuggestedForSex(option.id, suggestionSex),
  ));
  let otherContextOptions = $derived(contextOptions.filter((option) =>
    !reproductiveContextOptionIsSuggestedForSex(option.id, suggestionSex),
  ));
  let hasContent = $derived(profileContextHasContent(profileContext));
  // Calm progress cues per group: how many boxes hold something. Shown only when above zero (nothing here is required).
  let aboutCount = $derived(noteFields.filter((field) => profileContext.notes[field.key].trim() !== '').length);
  let healthCount = $derived(safetyFields.filter((field) => profileContext.safety[field.key].length > 0).length);
  let foodCount = $derived(
    (profileContext.notes.diet.trim() !== '' ? 1 : 0) +
      dietaryFields.filter((field) => (profileContext.safety.dietaryProfile?.[field.key]?.length ?? 0) > 0).length,
  );

  $effect(() => {
    profileContext.safety;
    profileContext.selectedReproductiveContext;
    profileContext.exportPreferences;
    saveProfileContext(selectedSample.id, profileContext);
  });

  function persist(): void {
    saveProfileContext(selectedSample.id, profileContext);
  }

  function updateNote(key: NoteKey, event: Event): void {
    profileContext = {
      ...profileContext,
      notes: {
        ...profileContext.notes,
        [key]: (event.currentTarget as HTMLTextAreaElement).value,
      },
    };
    persist();
  }

  function updateSafety(key: SafetyKey, event: Event): void {
    profileContext = {
      ...profileContext,
      safety: {
        ...profileContext.safety,
        [key]: parseContextList((event.currentTarget as HTMLTextAreaElement).value),
      },
    };
    persist();
  }

  function updateDietary(key: DietaryKey, event: Event): void {
    const nextProfile = {
      ...EMPTY_PERSONAL_DIETARY_PROFILE,
      ...(profileContext.safety.dietaryProfile || {}),
      [key]: parseContextList((event.currentTarget as HTMLTextAreaElement).value),
    };
    const hasDietaryValues = Object.values(nextProfile).some((items) => items.length > 0);
    const nextSafety: PersonalSafetyContext = {
      ...profileContext.safety,
      ...(hasDietaryValues ? { dietaryProfile: nextProfile } : { dietaryProfile: undefined }),
    };
    profileContext = { ...profileContext, safety: nextSafety };
    persist();
  }

  function setReproductiveContext(event: Event): void {
    profileContext = {
      ...profileContext,
      selectedReproductiveContext: (event.currentTarget as HTMLSelectElement).value,
    };
    persist();
  }

  function setAncestry(event: Event): void {
    profileContext = {
      ...profileContext,
      ancestry: normalizeStoredAncestry((event.currentTarget as HTMLSelectElement).value),
    };
    persist();
  }

  function importLegacyContext(): void {
    if (!legacyContext) return;
    const mergedSafety: PersonalSafetyContext = {
      ...profileContext.safety,
      medications: parseContextList([
        ...profileContext.safety.medications,
        ...legacyContext.safety.medications,
      ].join('\n')),
      supplements: parseContextList([
        ...profileContext.safety.supplements,
        ...legacyContext.safety.supplements,
      ].join('\n')),
      labObservations: parseContextList([
        ...profileContext.safety.labObservations,
        ...legacyContext.safety.labObservations,
      ].join('\n')),
    };
    profileContext = {
      ...profileContext,
      notes: {
        ...profileContext.notes,
        goals: legacyContext.goals || profileContext.notes.goals,
        challenges: legacyContext.challenges || profileContext.notes.challenges,
        relevantBodySystems: legacyContext.relevantBodySystems || profileContext.notes.relevantBodySystems,
        reproductiveHormoneContext: legacyContext.reproductiveHormoneContext || profileContext.notes.reproductiveHormoneContext,
        diet: legacyContext.diet || profileContext.notes.diet,
        diagnoses: legacyContext.diagnoses || profileContext.notes.diagnoses,
        supportiveTests: legacyContext.supportiveTests || profileContext.notes.supportiveTests,
      },
      safety: mergedSafety,
    };
    persist();
    clearUnassignedLegacyAiProfile();
    legacyContext = null;
  }

  function dismissLegacyContext(): void {
    clearUnassignedLegacyAiProfile();
    legacyContext = null;
  }
</script>

<div class="profile-context-page pg-scope">
  <header class="context-hero pg-header">
    <div class="pg-header-text">
      <span class="ds-eyebrow">Optional</span>
      <h2 class="ds-title">Your background</h2>
      <p class="ds-lead">Add only what you want the AI chat or your doctor to know. Your DNA report does not need any of it.</p>
    </div>
    <p class="context-saved" data-testid="context-saved">
      <span class="context-saved-dot" aria-hidden="true"></span>
      <span>Saved on this computer. Changes save as you type.</span>
    </p>
  </header>

  {#if legacyContext}
    <section class="legacy-context pg-card" aria-labelledby="legacy-context-title">
      <div>
        <strong id="legacy-context-title" class="pg-card-title">Older AI profile found</strong>
        <p class="pg-helper">This saved profile is not attached to a genome. Import it into {selectedSample.name} only if it belongs to this profile.</p>
      </div>
      <div class="legacy-context-actions">
        <button type="button" class="btn btn-secondary" onclick={importLegacyContext}>Import into this profile</button>
        <button type="button" class="btn btn-ghost" onclick={dismissLegacyContext}>Dismiss and delete</button>
      </div>
    </section>
  {/if}

  <section class="context-group" aria-labelledby="context-group-about">
    <div class="context-group-head">
      <h3 id="context-group-about" class="ds-heading">About you and your goals</h3>
      <p class="pg-helper">What you want to understand and what day-to-day life is like.</p>
      {#if aboutCount > 0}
        <span class="context-count">{aboutCount === 1 ? '1 note added' : `${aboutCount} notes added`}</span>
      {/if}
    </div>

    <section class="context-toolbar pg-card" aria-labelledby="context-focus-title">
      <div class="context-toolbar-text">
        <h4 id="context-focus-title" class="pg-card-title">What should this profile be reviewed around?</h4>
        <p class="pg-helper">Suggestions use the profile sex setting only to organize choices; all options remain available.</p>
      </div>
      <div class="context-toolbar-controls">
        <select aria-labelledby="context-focus-title" value={profileContext.selectedReproductiveContext} onchange={setReproductiveContext}>
          <option value="">No focus selected</option>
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
        {#if onOpenDiary}
          <button type="button" class="btn btn-secondary" onclick={() => onOpenDiary?.()}>Open Diary</button>
        {/if}
      </div>
    </section>

    <section class="context-toolbar pg-card" aria-labelledby="context-ancestry-title">
      <div class="context-toolbar-text">
        <h4 id="context-ancestry-title" class="pg-card-title">Ancestry background</h4>
        <p id="context-ancestry-hint" class="pg-helper">{ANCESTRY_HINT}</p>
      </div>
      <div class="context-toolbar-controls">
        <select
          id="context-ancestry"
          aria-labelledby="context-ancestry-title"
          aria-describedby="context-ancestry-hint"
          value={profileContext.ancestry}
          onchange={setAncestry}
        >
          {#each ANCESTRY_OPTIONS as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </div>
    </section>

    <section class="context-card pg-card" aria-labelledby="context-notes-title">
      <div class="context-card-heading">
        <h4 id="context-notes-title" class="pg-card-title">Goals and lived context</h4>
        <p class="pg-helper">Write in your own words. A few lines is plenty.</p>
      </div>
      {#each noteFields as field (field.key)}
        <label class="context-field" class:context-field-roomy={field.roomy}>
          <span>{field.label}</span>
          <textarea value={profileContext.notes[field.key]} placeholder={field.placeholder} oninput={(event) => updateNote(field.key, event)}></textarea>
        </label>
      {/each}
    </section>
  </section>

  <section class="context-group" aria-labelledby="context-group-health">
    <div class="context-group-head">
      <h3 id="context-group-health" class="ds-heading">Medicines and health details</h3>
      <p class="pg-helper">Medicines, supplements, allergies and care context help keep any advice safe.</p>
      {#if healthCount > 0}
        <span class="context-count">{healthCount === 1 ? '1 note added' : `${healthCount} notes added`}</span>
      {/if}
    </div>

    <section class="context-card pg-card" aria-labelledby="context-safety-title">
      <div class="context-card-heading">
        <h4 id="context-safety-title" class="pg-card-title">Medications and health details</h4>
        <p class="pg-helper">Put one item on each line.</p>
      </div>
      {#each safetyFields as field (field.key)}
        <label class="context-field" class:context-field-roomy={field.roomy}>
          <span>{field.label}</span>
          <textarea value={profileContext.safety[field.key].join('\n')} placeholder={field.placeholder} oninput={(event) => updateSafety(field.key, event)}></textarea>
        </label>
      {/each}
    </section>

    <section class="context-card context-reproductive pg-card" aria-labelledby="context-reproductive-title">
      <div class="context-card-heading">
        <h4 id="context-reproductive-title" class="pg-card-title">Reproductive, hormone, and care context</h4>
        <p class="pg-helper">Use the structured fields when cycle timing, hormone products, fertility, pregnancy, pelvic symptoms, or androgen care is relevant.</p>
      </div>
      <ReproductiveContextEditor
        bind:personalSafetyContext={profileContext.safety}
        sampleId={selectedSample.id}
        reproductiveContext={profileContext.selectedReproductiveContext}
        compact
      />
    </section>
  </section>

  <section class="context-group" aria-labelledby="context-group-food">
    <div class="context-group-head">
      <h3 id="context-group-food" class="ds-heading">Food and diet</h3>
      <p class="pg-helper">Foods you avoid, cannot eat or follow by choice.</p>
      {#if foodCount > 0}
        <span class="context-count">{foodCount === 1 ? '1 note added' : `${foodCount} notes added`}</span>
      {/if}
    </div>

    <section class="context-card pg-card" aria-labelledby="context-diet-title">
      <div class="context-card-heading">
        <h4 id="context-diet-title" class="pg-card-title">Diet and exclusions</h4>
        <p class="pg-helper">Put one item on each line.</p>
      </div>
      <label class="context-field">
        <span>Diet pattern</span>
        <textarea value={profileContext.notes.diet} placeholder="For example: Mediterranean, vegetarian, high protein." oninput={(event) => updateNote('diet', event)}></textarea>
      </label>
      {#each dietaryFields as field (field.key)}
        <label class="context-field context-field-compact">
          <span>{field.label}</span>
          <textarea value={profileContext.safety.dietaryProfile?.[field.key]?.join('\n') || ''} placeholder={field.placeholder} oninput={(event) => updateDietary(field.key, event)}></textarea>
        </label>
      {/each}
    </section>
  </section>

  <section class="context-export pg-card" aria-labelledby="context-export-title">
    <div class="context-export-text">
      <h3 id="context-export-title" class="pg-card-title">{hasContent ? 'Your notes can travel with exports' : 'Nothing added yet'}</h3>
      <p class="pg-helper" role="note">When you export or enable profile context for Connected Chat, these saved details travel with {selectedSample.name}'s DNA review as separate user-provided context. AI and clinician handoffs always include the raw genotype calls needed to trace findings.</p>
    </div>
  </section>
</div>
