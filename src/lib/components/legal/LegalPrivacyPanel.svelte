<script lang="ts">
  import type { GenomeSample } from '../../types/genomics';
  import '#lib/styles/components/page-header.css';

  interface Props {
    /** Null before the first DNA profile exists. */
    selectedSample: GenomeSample | null;
  }

  let { selectedSample }: Props = $props();
</script>

<section class="legal-page" aria-labelledby="legal-page-title">
  <div class="legal-page-header pg-header">
    <div class="pg-header-text">
      <p class="ds-eyebrow">Application information</p>
      <h2 id="legal-page-title" class="ds-title">Legal &amp; Privacy</h2>
      <p class="legal-page-intro ds-lead">How this local report handles sensitive genetic and profile information.</p>
    </div>
    <span class="local-badge">Local application</span>
  </div>

  <div class="legal-grid">
    <article class="legal-card">
      <span class="legal-icon" aria-hidden="true">⌂</span>
      <div>
        <h3>Local by design</h3>
        <p>Reports, profile context, diary entries, and exports are handled on this computer unless you deliberately use an external connection or share an export.</p>
      </div>
    </article>

    <article class="legal-card">
      <span class="legal-icon" aria-hidden="true">◈</span>
      <div>
        <h3>What the report shows</h3>
        <p>Trait Report presents DNA-associated signals and their evidence. Context, diary entries, measured labs, and medication history are kept separate and are included only when you choose.</p>
      </div>
    </article>

    <article class="legal-card">
      <span class="legal-icon" aria-hidden="true">⇧</span>
      <div>
        <h3>Sharing an export</h3>
        <p>Exports can contain sensitive genetic and health information. Check the audience and raw-genotype setting before sharing a file with a clinician or AI service.</p>
      </div>
    </article>

    <article class="legal-card">
      <span class="legal-icon" aria-hidden="true">?</span>
      <div>
        <h3>Use and responsibility</h3>
        <p>Use the report as an organized research reference. Important findings and health decisions should be reviewed with a qualified healthcare professional.</p>
      </div>
    </article>
  </div>

  <footer class="legal-page-footer">
    {#if selectedSample}<span>Current profile: <strong>{selectedSample.name}</strong></span>{/if}
    <span>Profile data stays scoped to this sample.</span>
  </footer>
</section>

<style>
  .legal-page {
    display: flex;
    flex-direction: column;
    gap: var(--ds-s-5);
    padding: 0 0 var(--ds-s-6);
    color: var(--text-primary);
  }

  .legal-page-header {
    align-items: flex-start;
    padding-bottom: var(--ds-s-5);
    border-bottom: 1px solid var(--border-color);
  }

  h3, p { margin-top: 0; }
  h3 { margin-bottom: var(--ds-s-2); font-size: var(--ds-fs-card-title); font-weight: var(--ds-fw-semibold); line-height: var(--ds-lh-heading); }

  .local-badge {
    flex: 0 0 auto;
    padding: 2px var(--ds-s-3);
    border: 1px solid var(--status-success-border);
    border-radius: var(--ds-r-pill);
    background: var(--status-success-bg);
    color: var(--status-success-text);
    font-size: var(--ds-fs-small);
    font-weight: var(--ds-fw-semibold);
  }

  .legal-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ds-s-5);
  }

  .legal-card {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--ds-s-4);
    padding: var(--ds-s-5);
    border: 1px solid var(--border-color);
    border-radius: var(--ds-r-md);
    background: var(--surface-card);
  }

  .legal-icon {
    display: grid;
    width: 2.25rem;
    height: 2.25rem;
    place-items: center;
    border-radius: var(--ds-r-sm);
    background: var(--status-info-bg);
    color: var(--status-info-text);
    font-size: var(--ds-fs-body);
    font-weight: var(--ds-fw-bold);
  }

  .legal-card p { margin-bottom: 0; color: var(--text-secondary); font-size: var(--ds-fs-body); line-height: var(--ds-lh-body); }

  .legal-page-footer {
    display: flex;
    justify-content: space-between;
    gap: var(--ds-s-4);
    padding-top: var(--ds-s-4);
    border-top: 1px solid var(--border-color);
    color: var(--text-secondary);
    font-size: var(--ds-fs-small);
  }

  @media (max-width: 760px) {
    .legal-grid { grid-template-columns: 1fr; }
    .legal-page-footer { flex-direction: column; }
  }
</style>
