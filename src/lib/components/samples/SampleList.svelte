<!-- ./src/lib/components/samples/SampleList.svelte -->
<script lang="ts">
  import type { GenomeSample } from '../../types/genomics';
  import { formatProfileSexLabel } from '../../utils/uiLabels';
  import type { BiologicalSexOverride } from '../../utils/profileContext';
  import { profileDisplayNames } from '../../utils/profileNames';

  /*
  Module Docstring:
  Purpose: Displays a list of active imported genomic profiles.
  Responsibilities:
  - Render list items containing sample name and the profile's sex context.
  - Highlight the currently active profile.
  - Expose select and delete event bindings.
  Key Inputs: samples, selectedSample, onSelectSample, onDeleteSample.
  Key Outputs: Profile selection list.
  Operational Notes: Triggers selected sample evaluation on click.
  */

  interface Props {
    samples: GenomeSample[];
    profileSexOverrides: Record<number, BiologicalSexOverride>;
    selectedSample: GenomeSample | null;
    disabled?: boolean;
    disabledReason?: string;
    selectionDisabled?: boolean;
    selectionDisabledReason?: string;
    onSelectSample: (sample: GenomeSample) => void;
    onOpenSexEditor: (sample: GenomeSample) => void;
    onDeleteSample: (id: number) => void;
  }

  let {
    samples,
    profileSexOverrides,
    selectedSample,
    disabled = false,
    disabledReason = 'Profile actions are temporarily unavailable.',
    selectionDisabled = false,
    selectionDisabledReason = disabledReason,
    onSelectSample,
    onOpenSexEditor,
    onDeleteSample
  }: Props = $props();

  // The names drawn in the list: the stored file-style name read as a person would say it. The stored name stays in the
  // tooltip and in the accessible name of the delete button.
  let shownNames = $derived(profileDisplayNames(samples));

  function profileSex(sample: GenomeSample): string {
    return formatProfileSexLabel(sample.genetic_sex, profileSexOverrides[sample.id]);
  }

  function sexSymbol(sample: GenomeSample): string {
    const label = profileSex(sample);
    return label === 'Female' ? '♀' : label === 'Male' ? '♂' : '•';
  }
</script>

<div class="samples-card card">
  <h3>Your DNA</h3>
  {#if !selectedSample}
    <p class="samples-card-hint">Choose a profile to see its results.</p>
  {/if}
  {#if disabled}
    <p class="samples-actions-note" role="status">{disabledReason}</p>
  {:else if selectionDisabled}
    <p class="samples-actions-note" role="status">{selectionDisabledReason} You can still remove an existing profile.</p>
  {/if}
  {#if samples.length === 0}
    <p class="empty-hint">No DNA added yet. Add a file below to get started.</p>
  {:else}
    <ul class="sample-list">
      {#each samples as s}
        <li class="sample-item" class:active={selectedSample && selectedSample.id === s.id} class:disabled={disabled || selectionDisabled}>
          <div class="sample-name-wrap">
            <button
              type="button"
              class="sample-sex-indicator"
              disabled={disabled || selectionDisabled}
              aria-label={`Sex for ${s.name}: ${profileSex(s)}. Edit profile sex.`}
              title={disabled ? disabledReason : selectionDisabled ? selectionDisabledReason : `Edit profile sex for ${s.name}`}
              onclick={() => onOpenSexEditor(s)}
            >
              <span class="sample-sex-symbol">{sexSymbol(s)}</span>
            </button>
            <button
              type="button"
              class="sample-name"
              disabled={disabled || selectionDisabled}
              aria-current={selectedSample?.id === s.id ? 'true' : undefined}
              title={selectionDisabled ? selectionDisabledReason : s.name}
              onclick={() => onSelectSample(s)}
            >
              <span class="sample-name-text">{shownNames.get(s.id) ?? s.name}</span>
            </button>
          </div>
          <button
            type="button"
            class="btn-delete"
            aria-label={`Delete profile ${s.name}`}
            title={disabled ? disabledReason : `Delete ${s.name} and its local data`}
            disabled={disabled}
            onclick={() => onDeleteSample(s.id)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M4.5 6h11l-.7 10.2a1.3 1.3 0 0 1-1.3 1.2h-7a1.3 1.3 0 0 1-1.3-1.2L4.5 6Z" />
              <path d="M3.5 4.5h13M7.2 4.5V3.4c0-.5.4-.9.9-.9h3.8c.5 0 .9.4.9.9v1.1M8 8.5v5.8M12 8.5v5.8" />
            </svg>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>
