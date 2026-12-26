<!-- ./src/lib/components/samples/ProfileChooser.svelte -->
<script lang="ts">
  /*
  Purpose: The calm "Whose results do you want to open?" screen shown at start when two or more profiles exist and
  no remembered choice applies. It appears BEFORE any report is built: choosing a row and pressing Open is what
  starts that profile's report.
  Inputs: samples (newest first), profileSexOverrides (the person's own sex corrections, id -> value), onOpen.
  Outputs: onOpen(sample, remember). `remember` is true only when the checkbox is ticked; the parent stores the id.
  Keyboard: focus lands on the first row; arrow keys move between rows (native radio group); Enter opens from any
  row or the checkbox; Tab reaches the checkbox and the Open button. No timers, nothing opens by itself.
  Styling lives in styles/components/profile-chooser.css (static sheet for WebKitGTK), tokens only.
  */
  import { onMount } from 'svelte';
  import type { GenomeSample } from '../../types/genomics';
  import { formatProfileSexLabel } from '../../utils/uiLabels';
  import type { BiologicalSexOverride } from '../../utils/profileContext';
  import { formatImportedOn } from '../../utils/startupProfileChoice';
  import '#lib/styles/components/profile-chooser.css';

  interface Props {
    samples: GenomeSample[];
    profileSexOverrides?: Record<number, BiologicalSexOverride>;
    onOpen: (sample: GenomeSample, remember: boolean) => void;
  }

  let { samples, profileSexOverrides = {}, onOpen }: Props = $props();

  let choice = $state<number | null>(null);
  let remember = $state(false);
  let radios = $state<(HTMLInputElement | null)[]>([]);

  // Preselect the newest profile so Open is always usable; the person still has to press it.
  let selectedId = $derived(
    choice !== null && samples.some((sample) => sample.id === choice) ? choice : (samples[0]?.id ?? null),
  );
  let selected = $derived(samples.find((sample) => sample.id === selectedId) ?? null);

  function sexLabel(sample: GenomeSample): string {
    const label = formatProfileSexLabel(sample.genetic_sex, profileSexOverrides[sample.id]);
    return label === 'Unknown' ? 'Sex not set' : label;
  }

  function sexSymbol(sample: GenomeSample): string {
    const label = formatProfileSexLabel(sample.genetic_sex, profileSexOverrides[sample.id]);
    return label === 'Female' ? '♀' : label === 'Male' ? '♂' : '•';
  }

  function open() {
    if (selected) onOpen(selected, remember);
  }

  function onSubmit(event: SubmitEvent) {
    event.preventDefault();
    open();
  }

  // Enter on a row or the checkbox opens the selected profile (browsers do not all submit a form from a radio).
  function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    open();
  }

  onMount(() => {
    radios[0]?.focus();
  });
</script>

<section class="profile-chooser" aria-labelledby="profile-chooser-title">
  <header class="profile-chooser-header">
    <span class="ds-eyebrow">Welcome back</span>
    <h2 id="profile-chooser-title" class="ds-title">Whose results do you want to open?</h2>
    <p class="ds-small">Pick a profile. Nothing is calculated until you press Open.</p>
  </header>

  <form class="profile-chooser-form" onsubmit={onSubmit}>
    <div class="profile-chooser-list" role="radiogroup" aria-labelledby="profile-chooser-title">
      {#each samples as sample, index (sample.id)}
        {@const importedOn = formatImportedOn(sample.imported_at)}
        <label class="profile-chooser-row">
          <input
            class="profile-chooser-radio"
            type="radio"
            name="startup-profile"
            value={sample.id}
            checked={selectedId === sample.id}
            onchange={() => (choice = sample.id)}
            onkeydown={onKeydown}
            bind:this={radios[index]}
          />
          <span class="profile-chooser-body">
            <span class="profile-chooser-mark" aria-hidden="true"></span>
            <span class="profile-chooser-symbol" aria-hidden="true">{sexSymbol(sample)}</span>
            <span class="profile-chooser-text">
              <span class="profile-chooser-name">{sample.name}</span>
              <span class="profile-chooser-meta">
                <span class="profile-chooser-sex">{sexLabel(sample)}</span>
                {#if importedOn}<span class="profile-chooser-date">{importedOn}</span>{/if}
              </span>
            </span>
          </span>
        </label>
      {/each}
    </div>

    <label class="profile-chooser-remember">
      <input type="checkbox" bind:checked={remember} onkeydown={onKeydown} />
      <span>Remember my choice and open it next time</span>
    </label>

    <div class="profile-chooser-actions">
      <button type="submit" class="btn btn-primary" disabled={!selected} aria-label={selected ? `Open ${selected.name}` : 'Open'}>
        Open
      </button>
    </div>
    <p class="ds-small profile-chooser-note">
      You can switch profiles any time from the list on the left. To be asked again, use Settings, General, Open at start.
    </p>
  </form>
</section>
