<!-- ./src/lib/components/ai/WelcomeChat.svelte -->
<script lang="ts">
  /**
   * Ask AI empty state: a friendly title, one lead sentence and the suggested questions as a card grid
   * that fills the column. It also shows the three designed model states (looking for a model, could
   * not reach it, none chosen). The privacy line lives in ChatPrivacyLine above the composer.
   * Plain props, no store access. Styles: styles/components/chat-welcome.css.
   */
  import '#lib/styles/components/chat-welcome.css';

  interface Props {
    questions: { label: string; text: string }[];
    sendPrompt: (customPrompt?: string) => void;
    modelState?: 'ready' | 'loading' | 'error' | 'none';
    /** The raw reason the model could not be reached (shown under "Technical detail"). */
    modelError?: string;
    onOpenConnection: () => void;
    onRetryModels?: () => void;
  }

  let {
    questions,
    sendPrompt,
    modelState = 'ready',
    modelError = '',
    onOpenConnection,
    onRetryModels,
  }: Props = $props();

  // The prompt labels come from a pack file that writes a picture before each one. The card shows words and one
  // plain text mark, never a colour picture.
  const LEADING_PICTURE = /^[\p{Extended_Pictographic}\u200d\ufe0f\s]+/u;

  function splitLabel(label: string): { glyph: string; title: string } {
    return { glyph: '✦', title: label.replace(LEADING_PICTURE, '').trim() || label };
  }
</script>

<div class="welcome-chat">
  <header class="welcome-head">
    <div class="welcome-mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M16 6c0 8 16 10 16 18S16 34 16 42" />
        <path d="M32 6c0 8-16 10-16 18s16 10 16 18" />
        <path d="M19 14h10M17 24h14M19 34h10" opacity="0.55" />
      </svg>
    </div>
    <div class="welcome-head-text">
      <h3 class="welcome-title">Ask about your results</h3>
      <p class="welcome-lede">
        Pick a question to start, or type your own below. You get plain-word answers about what a result
        may mean and what to ask your doctor. They are possibilities, not diagnoses.
      </p>
    </div>
  </header>

  {#if modelState === 'loading'}
    <div class="welcome-status" role="status" aria-live="polite" aria-busy="true">
      <span class="welcome-status-spinner" aria-hidden="true"></span>
      <div class="welcome-status-body">
        <p class="welcome-status-title">Looking for your AI model</p>
        <p class="welcome-status-text">This usually takes a few seconds. You can already read the suggested questions.</p>
      </div>
    </div>
  {:else if modelState === 'error'}
    <div class="welcome-status welcome-status-error" role="alert">
      <div class="welcome-status-body">
        <p class="welcome-status-title">The AI model could not be reached</p>
        <p class="welcome-status-text">Nothing was sent. Check that the model is running and the connection is right, then try again.</p>
        {#if modelError}
          <details class="welcome-status-detail">
            <summary>Technical detail</summary>
            <pre>{modelError}</pre>
          </details>
        {/if}
      </div>
      <div class="welcome-status-actions">
        {#if onRetryModels}
          <button type="button" class="btn btn-secondary" onclick={onRetryModels}>Try again</button>
        {/if}
        <button type="button" class="btn btn-secondary" onclick={onOpenConnection}>Change model</button>
      </div>
    </div>
  {:else if modelState === 'none'}
    <div class="welcome-status" role="status">
      <div class="welcome-status-body">
        <p class="welcome-status-title">No AI model is chosen yet</p>
        <p class="welcome-status-text">Pick a model, or sign in, so there is something to answer your questions. Nothing is sent until you ask.</p>
      </div>
      <div class="welcome-status-actions">
        <button type="button" class="btn chat-send-btn" onclick={onOpenConnection}>Choose a model</button>
      </div>
    </div>
  {/if}

  {#if questions.length > 0}
    <section class="welcome-questions" aria-labelledby="welcome-questions-title">
      <h4 id="welcome-questions-title" class="welcome-section-label">Suggested questions</h4>
      <div class="welcome-prompt-grid" role="group" aria-label="Suggested questions">
        {#each questions as q, i (q.label)}
          {@const parts = splitLabel(q.label)}
          <button
            type="button"
            class="welcome-prompt-card"
            class:welcome-prompt-card-first={i === 0}
            style:--i={Math.min(i, 8)}
            onclick={() => sendPrompt(q.text)}
          >
            <span class="welcome-prompt-glyph" aria-hidden="true">{parts.glyph}</span>
            <span class="welcome-prompt-copy">
              {#if i === 0}<span class="welcome-prompt-flag">Start here</span>{/if}
              <span class="welcome-prompt-title">{parts.title}</span>
            </span>
            <span class="welcome-prompt-arrow" aria-hidden="true">→</span>
          </button>
        {/each}
      </div>
    </section>
  {/if}
</div>
