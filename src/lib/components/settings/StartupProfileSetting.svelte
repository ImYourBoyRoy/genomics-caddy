<!-- ./src/lib/components/settings/StartupProfileSetting.svelte -->
<script lang="ts">
  /*
  Purpose: Settings, General, "Open at start": ask which profile to open each time, or always open one.
  Inputs: samples (the profiles that exist now).
  Behaviour: the choice is stored per computer as the profile id only (`startupProfileChoice.ts`). "Ask me each time"
  clears it. It only matters when there is more than one profile, and a remembered profile that no longer exists
  shows as "Ask me each time".
  Styling: settings-dialog.css sections plus the small rules in profile-chooser.css.
  */
  import type { GenomeSample } from '../../types/genomics';
  import {
    ASK_EACH_TIME,
    forgetRememberedProfile,
    parseStartupSelection,
    readRememberedProfileId,
    rememberProfileId,
    startupSelectValue,
  } from '../../utils/startupProfileChoice';
  import '#lib/styles/components/profile-chooser.css';

  interface Props {
    samples: Pick<GenomeSample, 'id' | 'name'>[];
  }

  let { samples }: Props = $props();

  let rememberedId = $state<number | null>(readRememberedProfileId());
  let value = $derived(startupSelectValue(samples, rememberedId));

  function onChange(event: Event & { currentTarget: HTMLSelectElement }) {
    const id = parseStartupSelection(event.currentTarget.value);
    if (id === null) {
      forgetRememberedProfile();
      rememberedId = null;
    } else {
      rememberProfileId(id);
      rememberedId = id;
    }
  }
</script>

<div class="startup-setting">
  <label class="startup-setting-label visually-hidden" for="startup-profile-select">Open at start</label>
  <select id="startup-profile-select" class="startup-setting-select" {value} onchange={onChange}>
    <option value={ASK_EACH_TIME}>Ask me each time</option>
    {#each samples as sample (sample.id)}
      <option value={String(sample.id)}>Always open {sample.name}</option>
    {/each}
  </select>
  <p class="startup-setting-note" id="startup-profile-note">
    This only matters when you have more than one profile. With one profile, it opens by itself.
  </p>
</div>
