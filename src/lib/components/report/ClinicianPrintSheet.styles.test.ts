import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./ClinicianPrintSheet.svelte', import.meta.url), 'utf8');

describe('clinician print sheet', () => {
  it('stays invisible on screen and isolates itself from the app chrome when printing', () => {
    expect(source).toMatch(/\.clinician-print-sheet\s*{\s*display:\s*none;/);
    expect(source).toContain("html[data-print-target='clinician'] body > *:not(.clinician-print-sheet)");
    expect(source).toContain('use:portal');
  });

  it('renders the shared summary wording instead of its own copy', () => {
    expect(source).toContain('CLINICIAN_PGX_LIMIT');
    expect(source).toContain('clinicianTestsFootnote');
    expect(source).toContain('clinician_handoff_boundary');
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
    expect(source).toContain('(full text in the clinician handoff)');
  });
});

