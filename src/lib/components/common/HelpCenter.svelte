<script lang="ts">
  import { isTauri } from '@tauri-apps/api/core';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import { appUpdateState } from '../../utils/appUpdateState';
  import { formatVersionLabel } from '../../utils/updater';
  import '#lib/styles/components/page-header.css';

  async function openExternal(event: MouseEvent, url: string): Promise<void> {
    if (!isTauri()) return;
    event.preventDefault();
    try {
      await openUrl(url);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  function updateStatusLabel(): string {
    switch ($appUpdateState.status) {
      case 'checking': return 'Checking for an app update…';
      case 'available': return `Version ${formatVersionLabel($appUpdateState.availableVersion ?? '')} is available.`;
      case 'current': return 'You are using the latest signed app release.';
      case 'installing': return 'Applying the signed update…';
      case 'error': return $appUpdateState.message || 'Could not check right now. Your installed version is unchanged.';
      default: return $appUpdateState.message || 'App updates are checked separately from DNA reference data.';
    }
  }

  function formatCheckedAt(timestamp: number): string {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp);
  }
</script>

<section class="help-center pg-scope" aria-labelledby="help-center-title">
  <header class="help-center-header pg-header">
    <div class="pg-header-text">
      <span class="ds-eyebrow">Genomics Caddy</span>
      <h2 id="help-center-title" class="ds-title">Help &amp; app info</h2>
      <p class="ds-lead">Plain-language answers for getting started, understanding your results, and finding the right next step.</p>
    </div>
  </header>

  <div class="help-center-grid">
    <div class="help-topics" aria-label="Help topics">
      <details class="help-topic" open>
        <summary><span class="help-topic-number">01</span><span><strong>Getting started</strong><small>Import first; reference downloads can follow.</small></span></summary>
        <div class="help-topic-body">
          <p>Import a supported raw DNA file and let the app finish indexing your profile. You can then browse the calls already in that file while reference catalogs download in the background.</p>
          <p>The Raw Browser reads calls from your local profile. Curated marker packs ship with the app; enriched database links and full-genome disease discovery depend on the public reference catalogs being installed and indexed.</p>
          <p>A missing call is <strong>unknown</strong>, and a lookup in an unfinished catalog is <strong>not yet available</strong>—neither means “no risk” or “no association.”</p>
        </div>
      </details>

      <details class="help-topic">
        <summary><span class="help-topic-number">02</span><span><strong>Understanding a finding</strong><small>What a DNA match can—and cannot—tell you.</small></span></summary>
        <div class="help-topic-body">
          <p>A finding is a research-backed connection between a DNA marker and a health topic. It is a clue to discuss or investigate.</p>
          <ul>
            <li><strong>Review first / Worth a closer look:</strong> a result the report suggests reviewing first.</li>
            <li><strong>Evidence strength:</strong> how well the association is supported in research; it is separate from how strongly a result applies to you.</li>
            <li><strong>Uncalled / no data:</strong> the file did not provide a usable call for that marker. The result is unknown.</li>
            <li><strong>Clinical confirmation:</strong> some findings need a separate clinical test before they can guide care.</li>
          </ul>
        </div>
      </details>

      <details class="help-topic">
        <summary><span class="help-topic-number">03</span><span><strong>Finding what matters to you</strong><small>Search, filter, and open health areas.</small></span></summary>
        <div class="help-topic-body">
          <p>On Trait Report, search by gene, marker, or condition. Use the quick filters to focus on higher-concern or priority-review entries, then open a health area for its findings.</p>
          <p>Simple view is the short, plain-language starting point. Clinical view keeps the source rows and confirmation details. Compare view groups related context. None of these views changes the underlying DNA calls.</p>
        </div>
      </details>

      <details class="help-topic">
        <summary><span class="help-topic-number">04</span><span><strong>Reference catalogs &amp; updates</strong><small>Two separate kinds of updates.</small></span></summary>
        <div class="help-topic-body">
          <p><strong>Settings → Data &amp; updates</strong> (button at the bottom of the left panel) checks and downloads public research catalogs used for local annotations. Large catalog downloads can take time; the app reports download and indexing progress.</p>
          <p><strong>Check app updates</strong> below checks signed Genomics Caddy releases. Updating the app does not update the catalogs, and updating catalogs does not replace the app.</p>
        </div>
      </details>

      <details class="help-topic">
        <summary><span class="help-topic-number">05</span><span><strong>Privacy &amp; using results safely</strong><small>Keep DNA information in context.</small></span></summary>
        <div class="help-topic-body">
          <p>Imported DNA and saved profiles are handled by the desktop app on this computer. Checking signed app releases contacts the configured release service. Any separately configured online research or AI connection has its own destination and controls.</p>
          <p>Do not start, stop, or change medication, supplements, or treatment based only on a DNA report. For a finding that could affect care, discuss it with a qualified health professional and ask whether clinical confirmation is appropriate.</p>
        </div>
      </details>

      <details class="help-topic">
        <summary><span class="help-topic-number">06</span><span><strong>Getting a DNA file</strong><small>Which tests this app reads, roughly what they cost, and what each can find.</small></span></summary>
        <div class="help-topic-body">
          <p>Prices below are approximate for late 2026 and change often, especially around holidays. Check the seller before you buy.</p>
          <ul>
            <li><strong>Ancestry-style array tests</strong> (AncestryDNA, MyHeritage, FamilyTreeDNA, Living DNA, and an existing 23andMe file): typically about $25–$100, with holiday sales at the low end. You download a raw text or CSV file from your account and import it here. An array reads a fixed list of common spots, so it can screen common traits and many known variants but misses most rare-disease variants and any insertion or deletion. Genes such as SYNGAP1 show as &ldquo;limited&rdquo;, not &ldquo;ruled out&rdquo;.</li>
            <li><strong>23andMe:</strong> the company went through bankruptcy in 2025 and is now run by a nonprofit. Raw-data download has been reported as still available in account settings. If you have an account, download your file before you change or delete anything.</li>
            <li><strong>Whole-genome sequencing</strong> (for example Dante Labs, DNA Complete, Sequencing.com): about $200–$500 at 30x depth, often on sale. This is the least expensive way to get a file that can check rare variants. Choose 30x or higher; a ~1x low-pass test is too thin to trust for rare variants. Confirm the plan includes the <strong>VCF</strong> file download.</li>
            <li><strong>Not readable here:</strong> raw reads (FASTQ, BAM) and <strong>CRAM</strong> files. Some sellers, including MyHeritage on its whole-genome kits, supply a CRAM file; you need the VCF from a variant caller instead.</li>
            <li><strong>Exome through a clinician:</strong> a doctor-ordered exome or gene panel is the route when a specific syndrome is suspected. The lab&rsquo;s VCF imports the same way.</li>
          </ul>
          <p>Import a <code>.vcf</code> or <code>.vcf.gz</code> (GRCh37 or GRCh38) in the same place as an array file. Even then, a result of &ldquo;none found&rdquo; is not a clinical all-clear: large deletions and duplications are compared only if the file lists them, other copy-number changes and repeat expansions are not detected, and a lab test remains the confirmation.</p>
        </div>
      </details>
    </div>

    <aside class="help-side-column">
      <section class="app-update-card" aria-labelledby="app-update-title">
        <div class="help-card-heading">
          <div>
            <span class="ds-eyebrow">Signed app release</span>
            <h3 id="app-update-title">Version &amp; updates</h3>
          </div>
          <span class="app-version">{$appUpdateState.currentVersion || '—'}</span>
        </div>
        <p class="app-update-description">Current app version</p>
        <p class="app-update-status" role="status" aria-live="polite">{updateStatusLabel()}</p>
        {#if $appUpdateState.checkedAt}
          <p class="app-update-time">Last checked {formatCheckedAt($appUpdateState.checkedAt)}</p>
        {/if}
        <div class="app-update-actions">
          {#if $appUpdateState.status === 'available'}
            <button type="button" class="btn btn-primary" onclick={() => $appUpdateState.installAvailable?.()} disabled={!$appUpdateState.installAvailable}>
              Review &amp; install update
            </button>
          {/if}
          <button
            type="button"
            class="btn btn-secondary"
            onclick={() => $appUpdateState.checkNow?.()}
            disabled={!$appUpdateState.isDesktop || $appUpdateState.status === 'checking' || $appUpdateState.status === 'installing'}
          >
            {$appUpdateState.status === 'checking' ? 'Checking…' : 'Check for app updates'}
          </button>
        </div>
        {#if !$appUpdateState.isDesktop}
          <p class="app-update-note">Version and signed update checks are available in the installed desktop app.</p>
        {/if}
        <p class="app-update-note">This does not check research catalogs. Manage those separately under <strong>Settings → Data &amp; updates</strong>.</p>
      </section>

      <section class="about-card" aria-labelledby="about-title">
        <span class="ds-eyebrow">About</span>
        <h3 id="about-title">Made to make DNA research easier to explore.</h3>
        <p>Genomics Caddy is created by Roy Dawson IV.</p>
        <nav class="about-links" aria-label="About and support links">
          <a href="https://imyourboyroy.com" target="_blank" rel="noopener noreferrer" onclick={(event) => openExternal(event, 'https://imyourboyroy.com')}>Personal site <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/imyourboyroy" target="_blank" rel="noopener noreferrer" onclick={(event) => openExternal(event, 'https://github.com/imyourboyroy')}>GitHub <span aria-hidden="true">↗</span></a>
          <a href="https://venmo.com/itsyourboyroy" target="_blank" rel="noopener noreferrer" onclick={(event) => openExternal(event, 'https://venmo.com/itsyourboyroy')}>Support via Venmo <span aria-hidden="true">↗</span></a>
        </nav>
      </section>
    </aside>
  </div>
</section>

<style>
  .help-center { display: grid; gap: var(--ds-s-5); padding: 0 0 var(--ds-s-6); color: var(--text-primary); }
  .help-center-header { padding-bottom: var(--ds-s-5); border-bottom: 1px solid var(--border-color); }
  .help-center-grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(16rem, 0.8fr); gap: var(--ds-s-5); align-items: start; }
  .help-topics, .help-side-column { display: grid; gap: var(--ds-s-3); min-width: 0; }
  .help-topic, .app-update-card, .about-card { min-width: 0; border: 1px solid var(--border-color); border-radius: var(--ds-r-md); background: var(--surface-card); }
  .help-topic > summary { display: flex; min-height: 4rem; gap: var(--ds-s-4); align-items: center; padding: var(--ds-s-3) var(--ds-s-4); cursor: pointer; list-style: none; }
  .help-topic > summary::-webkit-details-marker { display: none; }
  .help-topic > summary::after { content: '+'; margin-left: auto; color: var(--text-secondary); font-size: var(--ds-fs-heading); }
  .help-topic[open] > summary::after { content: '−'; }
  .help-topic > summary:focus-visible, .about-links a:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
  .help-topic-number { display: grid; width: 2rem; height: 2rem; flex: 0 0 auto; place-items: center; border-radius: 50%; background: var(--accent-soft); color: var(--accent-bright); font-size: var(--ds-fs-small); font-weight: var(--ds-fw-bold); }
  .help-topic > summary strong, .help-topic > summary small { display: block; }
  .help-topic > summary strong { font-size: var(--ds-fs-card-title); font-weight: var(--ds-fw-semibold); line-height: var(--ds-lh-heading); }
  .help-topic > summary small { margin-top: var(--ds-s-1); color: var(--text-secondary); font-size: var(--ds-fs-small); line-height: 1.4; }
  .help-topic-body { display: grid; gap: var(--ds-s-3); max-width: calc(var(--ds-measure) + 4.5rem); padding: 0 var(--ds-s-5) var(--ds-s-5) 4.25rem; color: var(--text-secondary); font-size: var(--ds-fs-body); line-height: var(--ds-lh-body); }
  .help-topic-body p, .help-topic-body ul { margin: 0; }
  .help-topic-body ul { display: grid; gap: var(--ds-s-2); padding-left: var(--ds-s-5); }
  .help-topic-body strong { color: var(--text-primary); }
  .app-update-card, .about-card { padding: var(--ds-s-5); }
  .help-card-heading { display: flex; align-items: start; justify-content: space-between; gap: var(--ds-s-3); }
  .help-card-heading h3, .about-card h3 { margin: var(--ds-s-1) 0 0; font-size: var(--ds-fs-card-title); font-weight: var(--ds-fw-semibold); line-height: var(--ds-lh-heading); }
  .app-version { flex: 0 0 auto; padding: 2px var(--ds-s-3); border-radius: var(--ds-r-pill); background: var(--surface-subtle); color: var(--text-primary); font-family: var(--font-mono), monospace; font-size: var(--ds-fs-small); font-weight: var(--ds-fw-bold); }
  .app-update-description, .app-update-status, .app-update-time, .app-update-note, .about-card p { margin: var(--ds-s-2) 0 0; color: var(--text-secondary); font-size: var(--ds-fs-small); line-height: 1.5; }
  .app-update-status { color: var(--text-primary); }
  .app-update-actions { display: flex; flex-wrap: wrap; gap: var(--ds-s-2); margin-top: var(--ds-s-4); }
  .about-links { display: grid; gap: var(--ds-s-1); margin-top: var(--ds-s-3); }
  .about-links a { display: flex; justify-content: space-between; gap: var(--ds-s-2); min-height: 2.5rem; align-items: center; padding: var(--ds-s-1) var(--ds-s-3); border-radius: var(--ds-r-sm); color: var(--accent-bright); font-size: var(--ds-fs-small); font-weight: var(--ds-fw-semibold); text-decoration: none; }
  .about-links a:hover { background: var(--accent-soft); }
  @media (max-width: 900px) { .help-center-grid { grid-template-columns: minmax(0, 1fr); } .help-side-column { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 560px) { .help-side-column { grid-template-columns: minmax(0, 1fr); } .help-topic-body { padding-left: var(--ds-s-4); padding-right: var(--ds-s-4); } }
</style>
