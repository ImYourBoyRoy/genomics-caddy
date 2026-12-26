<!-- ./src/lib/components/ai/ChatInput.svelte -->
<script lang="ts">
  import type { ChatMessage } from "../../types/agent";

  interface Props {
    promptText: string;
    attachedImages: { name: string; base64: string; previewUrl: string }[];
    isChatting: boolean;
    isVisionCapable: boolean;
    imageInput: HTMLInputElement | null;
    messages: ChatMessage[];
    sendPrompt: (customPrompt?: string) => void;
    stopGeneration: () => void;
    clearHistory: () => void;
    handlePaste: (e: ClipboardEvent) => void;
    handleFileChange: (e: Event) => void;
    removeAttachedImage: (index: number) => void;
  }

  let {
    promptText = $bindable(),
    attachedImages = $bindable(),
    isChatting,
    isVisionCapable,
    imageInput = $bindable(),
    messages,
    sendPrompt,
    stopGeneration,
    clearHistory,
    handlePaste,
    handleFileChange,
    removeAttachedImage,
  }: Props = $props();
</script>

<div class="chat-input-area">
  <form onsubmit={(e) => { e.preventDefault(); sendPrompt(); }} class="chat-form" aria-label="Ask a question">
    {#if attachedImages.length > 0}
      <div class="attached-images-preview-bar">
        {#each attachedImages as img, idx}
          <div class="attached-thumbnail-container">
            <img class="attached-thumbnail" src={img.previewUrl} alt="Thumbnail preview" />
            <button type="button" class="btn-remove-attachment" onclick={() => removeAttachedImage(idx)} aria-label="Remove image">&times;</button>
          </div>
        {/each}
      </div>
    {/if}

    <textarea
      bind:value={promptText}
      aria-label="Your question"
      placeholder={isVisionCapable
        ? "Ask a question, or paste or drop an image to look at it"
        : "Ask about a result, a food, a supplement or a test"}
      rows="2"
      disabled={isChatting}
      onkeydown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendPrompt();
        }
      }}
      onpaste={handlePaste}
    ></textarea>

    <div class="chat-controls">
      <div class="chat-controls-secondary">
        {#if isVisionCapable}
          <input
            type="file"
            accept="image/*"
            multiple
            style="display: none"
            bind:this={imageInput}
            onchange={handleFileChange}
          />
          <button
            type="button"
            class="btn btn-secondary btn-icon chat-quiet-btn"
            aria-label="Attach an image"
            onclick={() => imageInput?.click()}
            disabled={isChatting}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M13.5 7.5l-5.2 5.2a3 3 0 0 1-4.2-4.2l5.4-5.4a2 2 0 0 1 2.8 2.8L6.9 11.3a1 1 0 0 1-1.4-1.4l4.7-4.7" />
            </svg>
            Attach
          </button>
        {/if}
        {#if !isChatting}
          <button type="button" class="btn btn-secondary chat-quiet-btn" aria-label="Clear this chat" onclick={clearHistory} disabled={messages.length === 0}>
            Clear
          </button>
        {/if}
      </div>

      <span class="chat-send-hint">Enter to send, Shift+Enter for a new line</span>

      {#if isChatting}
        <button type="button" class="btn btn-danger chat-stop-btn" aria-label="Stop generation" onclick={stopGeneration}>
          Stop
        </button>
      {:else}
        <button type="submit" class="btn chat-send-btn" disabled={!promptText.trim() && attachedImages.length === 0}>
          Ask
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </button>
      {/if}
    </div>
  </form>
</div>
