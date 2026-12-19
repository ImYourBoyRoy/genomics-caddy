<!-- ./src/lib/components/ai/ChatPrivacyLine.svelte -->
<script lang="ts">
  /**
   * The one calm privacy line above the composer. It states where the questions go (this device or a
   * cloud/remote model, including that selected findings and raw genotype calls leave the device),
   * links to the model settings ("Change"), carries the ChatGPT plan usage link, and holds the
   * technical context line (counts, tokens, omitted findings) behind a "Details" control.
   * Plain props, no store access. Styles: styles/components/chat-privacy.css.
   */
  import type { OllamaEndpointScope } from '../../utils/ollamaSettings';
  import '#lib/styles/components/chat-privacy.css';

  interface Props {
    scope: OllamaEndpointScope;
    host: string;
    usingChatGpt?: boolean;
    /** Technical one-liner about what was prepared for the model (hidden until "Details" is pressed). */
    contextDetails?: string;
    onChange: () => void;
    onManageUsage?: () => void;
  }

  let { scope, host, usingChatGpt = false, contextDetails = '', onChange, onManageUsage }: Props = $props();

  let detailsOpen = $state(false);

  let message = $derived(
    scope === 'local'
      ? 'Runs on a model on this device. Your findings and raw calls stay here.'
      : scope === 'remote'
        ? `Connected to ${host || 'a remote host'}. Selected findings, including raw genotype calls, are sent there and leave this device.`
        : 'Connect a local or private model to begin. Nothing is sent anywhere until you do.',
  );
</script>

<div class="chat-privacy" data-scope={scope}>
  <!-- The same text as Details, announced politely when it changes, so a trimmed or partial context is not silent. -->
  <p class="visually-hidden" role="status" aria-live="polite">{contextDetails}</p>
  <div
    class="chat-privacy-details"
    id="chat-privacy-details"
    role="region"
    aria-label="Technical details about what is sent"
    hidden={!detailsOpen || !contextDetails}
  >
    <p class="chat-privacy-details-title">What is prepared for the model</p>
    <p class="chat-privacy-details-text">{contextDetails}</p>
  </div>

  <div class="chat-privacy-line">
    <span class="chat-privacy-dot" aria-hidden="true"></span>
    <span class="chat-privacy-text">
      {message}
      {#if usingChatGpt}
        <span class="chat-privacy-plan">Using your ChatGPT plan.</span>
        <button type="button" class="chat-privacy-link" onclick={() => onManageUsage?.()}>Manage usage</button>
      {/if}
    </span>
    <span class="chat-privacy-actions">
      <button type="button" class="chat-privacy-link" onclick={onChange}>
        {scope === 'unconfigured' ? 'Set up' : 'Change'}
      </button>
      {#if contextDetails}
        <button
          type="button"
          class="chat-privacy-link"
          aria-expanded={detailsOpen}
          aria-controls="chat-privacy-details"
          onclick={() => (detailsOpen = !detailsOpen)}
        >
          Details
        </button>
      {/if}
    </span>
  </div>
</div>
