import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Keyboard and focus guards for the round-7 report components (polish round, 2026-12-21): every control is a real button or a native
disclosure (so Tab, Enter and Space work in DOM order), it shows the shared focus ring, a note that opens closes on Escape, and a
button's aria-controls always names an element that is in the page. Markup and CSS only; no one is asked to hover.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const pill = read('./ConfidencePill.svelte');
const plan = read('./PlanView.svelte');
const exportActions = read('./ReportExportActions.svelte');
const marker = read('./VariantCard.svelte');
const chooser = read('../samples/ProfileChooser.svelte');
const context = read('../context/ContextPanel.svelte');
const detailCss = read('../../styles/components/report-detail.css');
const planCss = read('../../styles/components/plan-view.css');
const evidenceCss = read('../../styles/components/report-evidence.css');
const chooserCss = read('../../styles/components/profile-chooser.css');
const contextCss = read('../../styles/components/context-panel.css');
const markupOf = (source: string) => source.slice(source.indexOf('</script>'));

describe('ConfidencePill: a keyboard-first note', () => {
  it('toggles with a real button (Enter and Space) and says what it controls and whether it is open', () => {
    const markup = markupOf(pill);
    expect(markup).toMatch(/<button[^>]*type="button"/s);
    expect(markup).toContain('aria-expanded={open}');
    expect(markup).toContain('aria-controls={meaningId}');
    expect(markup).toContain('id={meaningId}');
    expect(markup).not.toMatch(/tabindex/);
  });

  it('closes on Escape while open, puts focus back on the pill only when nothing holds it, and does not trap focus', () => {
    expect(pill).toContain('$effect(() => {');
    expect(pill).toContain('if (!open) return;');
    expect(pill).toContain("event.key !== 'Escape'");
    expect(pill).toContain('open = false;');
    expect(pill).toContain('button?.focus();');
    expect(pill).toContain("document.addEventListener('keydown', closeOnEscape);");
    expect(pill).toContain("return () => document.removeEventListener('keydown', closeOnEscape);");
    expect(markupOf(pill)).toContain('bind:this={button}');
    // A note, not a dialog: nothing moves focus into it and nothing keeps it there.
    expect(pill).not.toMatch(/\.focus\(\)[\s\S]*\.focus\(\)|inert|aria-modal|role="dialog"/);
  });

  it('shows the shared focus ring on the pill', () => {
    expect(evidenceCss).toContain('.summary-chip.evidence-pill:focus-visible');
    expect(evidenceCss).toContain('outline: 2px solid var(--focus-ring);');
  });
});

describe('Plan: the folded "top five" strip', () => {
  it('is a button inside the heading, and the body it controls is always in the page (hidden when folded)', () => {
    expect(plan).toContain('aria-expanded={concernsOpen}');
    expect(plan).toContain('aria-controls="plan-concerns-body"');
    expect(plan).toContain('<div id="plan-concerns-body" hidden={!concernsOpen}>');
    expect(plan).not.toMatch(/\{#if concernsOpen\}\s*<div id="plan-concerns-body"/);
    expect(planCss).toContain('.plan-concerns-toggle:focus-visible');
    expect(planCss).toContain('.plan-concerns-link:focus-visible');
  });
});

describe('Marker card: Technical details', () => {
  it('is one native disclosure (keyboard works without script) with the shared focus ring on its summary', () => {
    expect(marker.match(/<details class="mk-technical">/g)).toHaveLength(1);
    expect(marker).toContain('<summary>Technical details</summary>');
    expect(detailCss).toContain('.marker-card .mk-technical > summary:focus-visible {');
    const ring = detailCss.slice(detailCss.indexOf('.marker-card .mk-technical > summary:focus-visible {'));
    expect(ring.slice(0, ring.indexOf('}'))).toContain('outline: 2px solid var(--focus-ring);');
  });
});

describe('Hero actions menu', () => {
  it('is a native disclosure that closes on Escape and returns focus to its summary', () => {
    expect(exportActions).toContain('<details class="report-export-more" bind:this={moreEl}>');
    expect(exportActions).toContain("event.key !== 'Escape'");
    expect(exportActions).toContain("moreEl.querySelector('summary')?.focus();");
    expect(exportActions).toContain('.report-export-more > summary:focus-visible');
    expect(exportActions).toContain('.report-export-item:focus-visible');
    expect(exportActions).toContain('.report-save-button:focus-visible');
  });
});

describe('Profile chooser and Your background', () => {
  it('lands focus on the first row, uses a native radio group and shows a focus ring on rows and the box', () => {
    expect(chooser).toContain('radios[0]?.focus();');
    expect(chooser).toContain('role="radiogroup"');
    expect(chooser).toContain('type="radio"');
    expect(chooserCss).toContain('.profile-chooser-radio:focus-visible + .profile-chooser-body');
    expect(chooserCss).toContain('.profile-chooser-remember input:focus-visible');
  });

  it('groups the background form in labelled sections with native controls that show the focus ring', () => {
    for (const id of ['context-group-about', 'context-group-health', 'context-group-food']) {
      expect(context).toContain(`aria-labelledby="${id}"`);
      expect(context).toContain(`id="${id}"`);
    }
    expect(contextCss).toContain('.context-field textarea:focus-visible');
    expect(contextCss).toContain('.context-toolbar select:focus-visible');
  });
});
