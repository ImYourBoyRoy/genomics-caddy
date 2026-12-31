<!-- ./src/lib/components/report/ClinicianPrintSheet.svelte -->
<script lang="ts">
  import aiPromptPolicy from '../../marker-packs/ai_prompt_policy.json';
  import { FINDING_CHANGES_CAVEAT } from '../../utils/findingChanges';
  import {
    CLINICIAN_EMPTY_PGX,
    CLINICIAN_EMPTY_PRIORITY,
    CLINICIAN_EMPTY_TESTS,
    COUNSELOR_LAB_NOTE,
    clinicianClinvarNote,
    clinicianClinvarOverflowText,
    clinicianPgxLimit,
    clinicianPriorityOverflowText,
    clinicianTestsFootnote,
    counselorLabRequests,
    counselorOverflowText,
    needsLabHandoff,
    type ClinicianSummary,
  } from '../../utils/clinicianSummary';

  /*
  Module Docstring:
  Purpose: Printable clinician summary (paper / PDF): one to two pages for typical and heavy reports, at most
  three when every capped table is full. `node scripts/audit_clinician_print.mjs` measures it in headless Chrome.
  Responsibilities:
  - Render the deterministic ClinicianSummary model.
  - Stay invisible on screen.
  Operational Notes: clinicianPrint.ts mounts it in its own element under document.body so print CSS can hide the rest of
  the app. List keys are positions: two rows may share a marker or a sentence, and a repeated key makes Svelte throw.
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
  let labRequests = $derived(counselorLabRequests(summary.counselor));
  let labOverflowText = $derived(counselorOverflowText(summary.counselor));
  /** One printed line per pathway: the model's wording minus the word "phenotype", which the PGx note below already explains. */
  const shortStatus = (status: string): string => status.replace('phenotype needs clinical interpretation', 'needs clinical interpretation');
  /** Patient-typed text can be arbitrarily long; the sheet bounds it and says so, never silently cuts. */
  const CONTEXT_LIMIT = 260;
  function printable(value: string): string {
    return value.length > CONTEXT_LIMIT ? `${value.slice(0, CONTEXT_LIMIT).trimEnd()}… (shortened here)` : value;
  }
  let metaLine = $derived(
    [summary.sexLabel ? `Sex (DNA): ${summary.sexLabel}` : '', `Generated ${generatedDate}`]
      .filter(Boolean)
      .join(' · '),
  );
</script>

<article class="clinician-print-sheet" aria-label="Clinician summary for printing">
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
      <table class="cps-priority">
        <colgroup>
          <col class="c-marker" />
          <col class="c-topic" />
          <col class="c-confirm" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Gene · marker</th>
            <th scope="col">Topic and evidence</th>
            <th scope="col">Suggested confirmation · limits</th>
          </tr>
        </thead>
        <tbody>
          {#each summary.priority as row, index (index)}
            <tr>
              <th scope="row"><strong>{row.gene}</strong><span class="cps-sub">{row.rsid}</span></th>
              <td>
                {row.topic} · <strong>{row.copies}</strong>
                <span class="cps-sub"><span class="cps-label">Evidence:</span> {row.evidence}</span>
                {#if row.effect}<span class="cps-sub"><span class="cps-label">Published effect:</span> {row.effect}</span>{/if}
              </td>
              <td>
                {row.confirmation}
                <span class="cps-sub"><span class="cps-label">Do not claim:</span> {row.limit}</span>
                {#if row.actionability}<span class="cps-sub"><span class="cps-label">Actionability:</span> {row.actionability}</span>{/if}
              </td>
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
      <table class="cps-clinvar">
        <colgroup>
          <col class="v-marker" />
          <col class="v-condition" />
          <col class="v-copies" />
          <col class="v-class" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Gene · marker</th>
            <th scope="col">Condition</th>
            <th scope="col">Copies</th>
            <th scope="col">ClinVar classification</th>
          </tr>
        </thead>
        <tbody>
          {#each summary.clinvar as row, index (index)}
            <tr>
              <th scope="row"><strong>{row.gene}</strong><span class="cps-sub">{row.rsid}</span></th>
              <td>{row.conditions}</td>
              <td>{row.copies}</td>
              <td>{row.classification}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="cps-note">{clinicianClinvarNote(summary)}</p>
      {#if clinvarOverflowText}<p class="cps-note">{clinvarOverflowText}</p>{/if}
    </section>
  {/if}
  {#if summary.counselor.changesHeadline}
    <section>
      <h2>What changed since the last ClinVar update</h2>
      <p class="cps-note">{summary.counselor.changesHeadline}</p>
      {#if summary.counselor.changeLines.length > 0}
        <ul class="cps-tests">
          {#each summary.counselor.changeLines as line, index (index)}<li>{line}</li>{/each}
        </ul>
        <p class="cps-note">{FINDING_CHANGES_CAVEAT}</p>
      {/if}
    </section>
  {/if}

  {#if needsLabHandoff(summary.counselor)}
    <section>
      <h2>Confirm with a clinical lab</h2>
      <p class="cps-note">{COUNSELOR_LAB_NOTE}</p>
      {#if labRequests.length > 0}
        <ul>
          {#each labRequests as request, index (index)}
            <li><strong>{request.callSource}:</strong> {request.findings.join(', ')}. <span class="cps-label">Ask the lab for:</span> {request.labRequest}.</li>
          {/each}
        </ul>
        {#if labOverflowText}<p class="cps-note">{labOverflowText}</p>{/if}
      {/if}
      <p class="cps-label">Questions to bring to the counselor</p>
      <ul class="cps-questions">
        {#each summary.counselor.questions as question, index (index)}<li>{question}</li>{/each}
      </ul>
    </section>
  {/if}

  <section>
    <h2>Medication-relevant pharmacogenomics</h2>
    {#if summary.pgx.length === 0}
      <p>{CLINICIAN_EMPTY_PGX}</p>
    {:else}
      <table class="cps-pgx">
        <colgroup>
          <col class="c-pathway" />
          <col class="c-coverage" />
          <col class="c-components" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Pathway</th>
            <th scope="col">Coverage</th>
            <th scope="col">Components (callable · no usable call)</th>
          </tr>
        </thead>
        <tbody>
          {#each summary.pgx as row, index (index)}
            <tr>
              <th scope="row">{row.label}</th>
              <td>{shortStatus(row.status)}</td>
              <td>
                {row.callable}
                {#if row.unavailable !== 'none'}<span class="cps-sub"><span class="cps-label">No usable call:</span> {row.unavailable}</span>{/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="cps-note">{clinicianPgxLimit(summary)}</p>
    {/if}
  </section>

  <section>
    <h2>Suggested follow-up for discussion</h2>
    {#if summary.tests.length === 0}
      <p>{CLINICIAN_EMPTY_TESTS}</p>
    {:else}
      <ul class="cps-followup">
        {#each summary.tests as test, index (index)}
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
        {#each summary.context as row, index (index)}
          <li><strong>{row.label}:</strong> {printable(row.value)}</li>
        {/each}
      </ul>
    </section>
  {/if}

  <footer>
    <h2>How to read this summary</h2>
    <ul>
      {#each summary.readingGuide as item, index (index)}
        <li>{item}</li>
      {/each}
    </ul>
    <p class="cps-note">{boundary} {privacy}</p>
  </footer>
</article>

<style>
  .clinician-print-sheet {
    display: none;
  }

  @media print {
    :global(html[data-print-target='clinician'] body > *:not(.clinician-print-host)) {
      display: none !important;
    }

    :global(html[data-print-target='clinician'], html[data-print-target='clinician'] body) {
      background: #fff !important;
      color: #111 !important;
      height: auto !important;
      overflow: visible !important;
    }

    /* Print size exception (round 12), on purpose: this sheet is a dense hand-off for a clinician and has a page budget
       (empty 1 page, typical and heavy at most 2; `pnpm run audit:clinician-print`). Body text is 9pt, table cells 7.8pt and
       the smallest note 7.5pt, black or dark slate on white. The rest of the print sheet (print.css) never goes under 10pt.
       Raise these sizes only together with the page limits in that audit; styles/print.styles.test.ts pins the floor. */
    .clinician-print-sheet {
      display: block;
      box-sizing: border-box;
      width: 100%;
      color: #111;
      background: #fff;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 9pt;
      line-height: 1.22;
    }

    .cps-head {
      padding-bottom: 6pt;
      border-bottom: 2pt solid #0f766e;
    }

    .cps-kicker {
      margin: 0;
      color: #0f766e;
      font-size: 9pt;
      font-weight: 700;
    }

    h1 {
      margin: 1pt 0 0;
      font-size: 16pt;
      line-height: 1.15;
    }

    h2 {
      margin: 5pt 0 2pt;
      padding-bottom: 1.5pt;
      border-bottom: 0.75pt solid #94a3b8;
      font-size: 10.5pt;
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
      gap: 5pt;
      margin: 5pt 0 0;
    }

    .cps-stats div {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 4pt;
      padding: 2pt 6pt;
      border: 0.75pt solid #94a3b8;
      border-radius: 3pt;
      break-inside: avoid;
    }

    .cps-stats dt {
      color: #475569;
      font-size: 7.5pt;
    }

    .cps-stats dd {
      margin: 0;
      font-size: 11pt;
      font-weight: 700;
    }

    table {
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
      font-size: 7.8pt;
    }

    td,
    th {
      overflow-wrap: anywhere;
    }

    .c-marker {
      width: 13%;
    }

    .c-topic {
      width: 30%;
    }

    .c-confirm {
      width: 57%;
    }

    .v-marker {
      width: 14%;
    }

    .v-condition {
      width: 46%;
    }

    .v-copies {
      width: 9%;
    }

    .v-class {
      width: 31%;
    }

    .c-pathway {
      width: 22%;
    }

    .c-coverage {
      width: 29%;
    }

    .c-components {
      width: 49%;
    }

    .cps-label {
      font-weight: 700;
    }

    p.cps-label {
      break-after: avoid;
    }

    thead {
      display: table-header-group;
    }

    th,
    td {
      padding: 1.5pt 4pt;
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
      margin: 0 0 1.2pt;
      break-inside: avoid;
    }

    p {
      margin: 2pt 0;
    }

    .cps-note {
      margin-top: 3pt;
      color: #334155;
      font-size: 7.8pt;
    }

    /* Tables and lists flow across pages (rows stay whole and header rows repeat); a heading never
       ends a page on its own. Only the short closing footer is kept in one piece. */
    section {
      break-inside: auto;
    }

    footer {
      margin-top: 2pt;
      break-inside: avoid;
    }

    footer ul,
    .cps-questions,
    .cps-followup {
      columns: 2;
      column-gap: 14pt;
    }

    footer li {
      margin: 0 0 1pt;
      font-size: 8.2pt;
    }
  }
</style>
