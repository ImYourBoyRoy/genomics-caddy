import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./ClinicianPrintSheet.svelte', import.meta.url), 'utf8');

describe('clinician print sheet', () => {
  it('stays invisible on screen and isolates itself from the app chrome when printing', () => {
    expect(source).toMatch(/\.clinician-print-sheet\s*{\s*display:\s*none;/);
    expect(source).toContain("html[data-print-target='clinician'] body > *:not(.clinician-print-host)");
  });

  it('keys every list by position, because a repeated key makes the sheet throw and prints a blank page', () => {
    const blocks = [...source.matchAll(/\{#each [^}]*\}/g)].map((match) => match[0]);
    expect(blocks.length).toBeGreaterThan(5);
    for (const block of blocks) expect(block).toMatch(/, index \(index\)\}$/);
  });

  it('renders the shared summary wording instead of its own copy', () => {
    expect(source).toContain('clinicianPgxLimit(summary)');
    expect(source).toContain('clinicianClinvarNote(summary)');
    expect(source).toContain('clinicianTestsFootnote');
    expect(source).toContain('clinician_handoff_boundary');
  });

  it('prints the lab request for each type of call and the counselor questions', () => {
    expect(source).toContain('counselorLabRequests(summary.counselor)');
    expect(source).toContain('{request.labRequest}');
    expect(source).toContain('{#each summary.counselor.questions as question, index (index)}');
  });

  it('keeps the clinical-lab note outside the ClinVar table block, so changes alone still show it', () => {
    const note = source.indexOf('{COUNSELOR_LAB_NOTE}');
    expect(note).toBeGreaterThan(source.indexOf('{#if needsLabHandoff(summary.counselor)}'));
    expect(source.indexOf('{COUNSELOR_LAB_NOTE}', note + 1)).toBe(-1);
  });

  it('keeps table rows together and repeats header rows across pages', () => {
    expect(source).toContain('break-inside: avoid');
    expect(source).toContain('display: table-header-group');
  });

  it('lets long tables flow across pages instead of pushing whole sections to a new page', () => {
    expect(source).toMatch(/section\s*{\s*break-inside:\s*auto;/);
    expect(source).not.toMatch(/section\s*{\s*break-inside:\s*avoid;/);
    expect(source).toContain('table-layout: fixed');
  });

  it('shows the published effect size and actionability next to the finding, and bounds long patient text out loud', () => {
    expect(source).toContain('Published effect:');
    expect(source).toContain('Actionability:');
    expect(source).toContain('(shortened here)');
    expect(source).not.toContain('clinician handoff)');
  });
});


describe('clinician print lifetime', () => {
  const helper = readFileSync(new URL('./clinicianPrint.ts', import.meta.url), 'utf8');
  const view = readFileSync(new URL('./ReportView.svelte', import.meta.url), 'utf8');

  it('mounts the sheet in its own element under body, outside the report tree', () => {
    expect(helper).toContain('document.body.appendChild(host);');
    expect(helper).toContain('mount(ClinicianPrintSheet, { target: host');
    expect(view).not.toContain('<ClinicianPrintSheet');
  });

  it('keeps the sheet until the person is back, never on afterprint, and reports a failure', () => {
    expect(helper).not.toMatch(/EventListener\('afterprint'/);
    expect(helper).toContain('await printThenRestoreOnReturn(release);');
    expect(view).toContain("await dialogStore.alert('Clinician PDF failed: ' + String(e));");
  });
});
