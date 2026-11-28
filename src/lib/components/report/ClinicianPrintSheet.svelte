<!-- ./src/lib/components/report/ClinicianPrintSheet.svelte -->
<script lang="ts">
  import aiPromptPolicy from '../../marker-packs/ai_prompt_policy.json';
  import {
    CLINICIAN_CLINVAR_NOTE,
    CLINICIAN_EMPTY_PGX,
    CLINICIAN_EMPTY_PRIORITY,
    CLINICIAN_EMPTY_TESTS,
    CLINICIAN_PGX_LIMIT,
    clinicianClinvarOverflowText,
    clinicianPriorityOverflowText,
    clinicianTestsFootnote,
    type ClinicianSummary,
  } from '../../utils/clinicianSummary';
  import { portal } from '../../utils/portal';

  /*
  Module Docstring:
  Purpose: Printable one-to-two page clinician summary (paper / PDF).
  Responsibilities:
  - Render the deterministic ClinicianSummary model, the same one that leads the Markdown handoff.
  - Stay invisible on screen; ReportView mounts it only while printing.
  Operational Notes: The node is moved to document.body so print CSS can hide the rest of the app.
  */

  interface Props {
    summary: ClinicianSummary;
  }

  let { summary }: Props = $props();

  const privacy = aiPromptPolicy.export_disclosures.privacy_warning.replace(/^>\s*Privacy:\s*/, '');
  const boundary = aiPromptPolicy.export_disclosures.clinician_handoff_boundary;
  let generatedDate = $derived(summary.generatedAt.slice(0, 10));
  let overflowText = $derived(clinicianPriorityOverflowText(summary));
  let clinvarOverflowText = $derived(clinicianClinvarOverflowText(summary));
  let metaLine = $derived(
    [summary.sexLabel ? `Sex (DNA): ${summary.sexLabel}` : '', `Generated ${generatedDate}`]
      .filter(Boolean)
      .join(' · '),
  );
</script>

<article class="clinician-print-sheet" aria-label="Clinician summary for printing" use:portal>
  <header class="cps-head">
    <p class="cps-kicker">Genomics Caddy · Clinician summary</p>
    <h1>{summary.profileName}</h1>
    <p class="cps-meta">{metaLine}</p>
    <p class="cps-data">{summary.dataLine}</p>
  </header>

  <dl class="cps-stats">
    <div><dt>Evaluated findings</dt><dd>{summary.counts.evaluated}</dd></div>
    <div><dt>To review first</dt><dd>{summary.counts.priority}</dd></div>
    <div><dt>Not evaluated</dt><dd>{summary.counts.notEvaluated}</dd></div>
    <div><dt>PGx incomplete</dt><dd>{summary.counts.pgxIncomplete}</dd></div>
  </dl>

  <section>
    <h2>Review first</h2>
    {#if summary.priority.length === 0}
      <p>{CLINICIAN_EMPTY_PRIORITY}</p>
    {:else}
      <table>
        <thead>
          <tr>
            <th scope="col">Gene · marker</th>
            <th scope="col">Topic</th>
            <th scope="col">Evidence</th>
            <th scope="col">Suggested confirmation</th>
            <th scope="col">Do not claim</th>
          </tr>
        </thead>
        <tbody>
          {#each summary.priority as row (row.rsid + row.gene)}
            <tr>
              <th scope="row"><strong>{row.gene}</strong><span class="cps-sub">{row.rsid}</span></th>
              <td>{row.topic}</td>
              <td>{row.evidence}</td>
              <td>{row.confirmation}</td>
              <td>{row.limit}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if overflowText}<p class="cps-note">{overflowText}</p>{/if}
    {/if}
  </section>

  {#if summary.clinvar.length > 0}
    <section>
      <h2>ClinVar variants to confirm</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Gene · marker</th>
            <th scope="col">Condition</th>
            <th scope="col">Copies</th>
            <th scope="col">ClinVar classification</th>
          </tr>
        </thead>
        <tbody>
          {#each summary.clinvar as row (row.rsid)}
            <tr>
              <th scope="row"><strong>{row.gene}</strong><span class="cps-sub">{row.rsid}</span></th>
              <td>{row.conditions}</td>
              <td>{row.copies}</td>
              <td>{row.classification}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="cps-note">{CLINICIAN_CLINVAR_NOTE}</p>
      {#if clinvarOverflowText}<p class="cps-note">{clinvarOverflowText}</p>{/if}
    </section>
  {/if}

  <section>
    <h2>Medication-relevant pharmacogenomics</h2>
    {#if summary.pgx.length === 0}
      <p>{CLINICIAN_EMPTY_PGX}</p>
    {:else}
      <table>
        <thead>
          <tr>
            <th scope="col">Pathway</th>
            <th scope="col">Coverage</th>
            <th scope="col">Callable components</th>
            <th scope="col">No usable call</th>
          </tr>
        </thead>
        <tbody>
          {#each summary.pgx as row (row.label)}
            <tr>
              <th scope="row">{row.label}</th>
              <td>{row.status}</td>
              <td>{row.callable}</td>
              <td>{row.unavailable}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="cps-note">{CLINICIAN_PGX_LIMIT}</p>
    {/if}
  </section>

  <section>
    <h2>Suggested follow-up for discussion</h2>
    {#if summary.tests.length === 0}
      <p>{CLINICIAN_EMPTY_TESTS}</p>
    {:else}
      <ul>
        {#each summary.tests as test (test.name)}
          <li><strong>{test.name}</strong> — {test.reason} <span class="cps-sub">basis: {test.basis}</span></li>
        {/each}
      </ul>
      <p class="cps-note">{clinicianTestsFootnote(summary)}</p>
    {/if}
  </section>

  {#if summary.context.length > 0}
    <section>
      <h2>Reported by the patient</h2>
      <ul>
        {#each summary.context as row (row.label)}
          <li><strong>{row.label}:</strong> {row.value}</li>
        {/each}
      </ul>
    </section>
  {/if}

  <footer>
    <h2>How to read this summary</h2>
    <ul>
      {#each summary.readingGuide as item (item)}
        <li>{item}</li>
      {/each}
    </ul>
    <p class="cps-note">{boundary}</p>
    <p class="cps-note">{privacy}</p>
  </footer>
</article>

<style>
  .clinician-print-sheet {
    display: none;
  }

  @media print {
    :global(html[data-print-target='clinician'] body > *:not(.clinician-print-sheet)) {
      display: none !important;
    }

    :global(html[data-print-target='clinician'], html[data-print-target='clinician'] body) {
      background: #fff !important;
      color: #111 !important;
      height: auto !important;
      overflow: visible !important;
    }

    .clinician-print-sheet {
      display: block;
      box-sizing: border-box;
      width: 100%;
      color: #111;
      background: #fff;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 9.5pt;
      line-height: 1.4;
    }

    .cps-head {
      padding-bottom: 8pt;
      border-bottom: 2pt solid #0f766e;
    }

    .cps-kicker {
      margin: 0;
      color: #0f766e;
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    h1 {
      margin: 2pt 0 0;
      font-size: 18pt;
      line-height: 1.15;
    }

    h2 {
      margin: 10pt 0 4pt;
      padding-bottom: 2pt;
      border-bottom: 0.75pt solid #94a3b8;
      font-size: 11pt;
      break-after: avoid;
    }

    .cps-meta,
    .cps-data {
      margin: 3pt 0 0;
      color: #334155;
    }

    .cps-data {
      font-size: 8.5pt;
    }

    .cps-stats {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6pt;
      margin: 10pt 0 0;
    }

    .cps-stats div {
      padding: 5pt 7pt;
      border: 0.75pt solid #94a3b8;
      border-radius: 3pt;
      break-inside: avoid;
    }

    .cps-stats dt {
      color: #475569;
      font-size: 7.5pt;
    }

    .cps-stats dd {
      margin: 1pt 0 0;
      font-size: 15pt;
      font-weight: 700;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.2pt;
    }

    thead {
      display: table-header-group;
    }

    th,
    td {
      padding: 2.2pt 5pt;
      border: 0.75pt solid #cbd5e1;
      text-align: left;
      vertical-align: top;
    }

    thead th {
      background: #f1f5f9;
      font-weight: 700;
    }

    tbody th {
      font-weight: 400;
    }

    tr {
      break-inside: avoid;
    }

    .cps-sub {
      display: block;
      color: #475569;
      font-size: 7.5pt;
      font-weight: 400;
    }

    li .cps-sub {
      display: inline;
      margin-left: 3pt;
    }

    ul {
      margin: 0;
      padding-left: 14pt;
    }

    li {
      margin: 0 0 2.5pt;
      break-inside: avoid;
    }

    p {
      margin: 3pt 0;
    }

    .cps-note {
      margin-top: 5pt;
      color: #334155;
      font-size: 8pt;
    }

    /* Keep each block on one page when it fits, so a table is never stranded after two rows. */
    section {
      break-inside: avoid;
    }

    footer {
      margin-top: 2pt;
      break-inside: avoid;
    }

    footer li {
      font-size: 8.5pt;
    }
  }
</style>
