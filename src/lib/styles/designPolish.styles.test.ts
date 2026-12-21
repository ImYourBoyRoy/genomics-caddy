import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Guard for the design pass on the quieter tabs (Plan, Profile, More), the header and the tab bar
(design round 4, 2026-12-19). Type and spacing come from design-tokens.css; nothing a reader has to read
is under 14px; the header, tab bar and page headers keep one hierarchy.
*/

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const tokens = read('./design-tokens.css');
const theme = read('./theme.css');
const pageHeader = read('./components/page-header.css');
const planCss = read('./components/plan-view.css');
const contextCss = read('./components/context-panel.css');
const diaryCss = read('./components/diary-panel.css');
const connectionsCss = read('./components/connections-panel.css');
const plan = read('../components/report/PlanView.svelte');
const context = read('../components/context/ContextPanel.svelte');
const diary = read('../components/context/DiaryPanel.svelte');
const help = read('../components/common/HelpCenter.svelte');
const legal = read('../components/legal/LegalPrivacyPanel.svelte');
const page = read('../../routes/+page.svelte');

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) return '';
  const end = css.indexOf('\n}', start);
  return css.slice(start, end + 2);
}

/** The <style> part of a Svelte file, or the whole text for a stylesheet. */
const styleOf = (source: string) => (source.includes('<style>') ? source.slice(source.indexOf('<style>')) : source);

/** Every literal font size below 14px (0.875rem), as it appears in the text. */
function smallLiterals(css: string): string[] {
  const found: string[] = [];
  for (const match of css.matchAll(/font-size:\s*(0?\.\d+)rem/g)) {
    if (Number(match[1]) < 0.875) found.push(match[0]);
  }
  for (const match of css.matchAll(/font-size:\s*(\d+)px/g)) {
    if (Number(match[1]) < 14) found.push(match[0]);
  }
  return found;
}

describe('the type scale the polish screens use', () => {
  it('keeps the shared tokens this pass relies on', () => {
    expect(tokens).toContain('--ds-fs-title: 1.5rem;');
    expect(tokens).toContain('--ds-fs-heading: 1.25rem;');
    expect(tokens).toContain('--ds-fs-small: 0.875rem;');
    expect(tokens).toContain('--ds-fs-label: 0.75rem;');
  });

  const sheets: Record<string, string> = {
    'plan-view.css': planCss,
    'context-panel.css': contextCss,
    'diary-panel.css': diaryCss,
    'page-header.css': pageHeader,
    'connections-panel.css': connectionsCss,
    'discovery-panel.css': read('./components/discovery-panel.css'),
    'variant-browser.css': read('./components/variant-browser.css'),
    'research-panel.css': read('./components/research-panel.css'),
    'agent-research-panel.css': read('./components/agent-research-panel.css'),
    'recommendation-themes.css': read('./components/recommendation-themes.css'),
    'recommendation-theme-guide.css': read('./components/recommendation-theme-guide.css'),
    'HelpCenter.svelte': styleOf(help),
    'LegalPrivacyPanel.svelte': styleOf(legal),
    'McpPanel.svelte': styleOf(read('../components/mcp/McpPanel.svelte')),
    'McpInstructions.svelte': styleOf(read('../components/mcp/McpInstructions.svelte')),
    'McpToolCatalog.svelte': styleOf(read('../components/mcp/McpToolCatalog.svelte')),
  };

  it.each(Object.entries(sheets))('%s has no literal font size under 14px', (_name, css) => {
    expect(smallLiterals(css)).toEqual([]);
  });

  it('uses the 12px label token only on uppercase labels and count pills', () => {
    const allowed = new Set(['.tab-status-pill', '.tabs-advanced-caret', '.help-topic-number']);
    for (const [name, css] of Object.entries(sheets)) {
      for (const block of css.match(/[^{}]*\{[^{}]*\}/g) ?? []) {
        if (!block.includes('var(--ds-fs-label)')) continue;
        const selector = block.split('{')[0].trim().split('\n').pop() ?? '';
        if (allowed.has(selector)) continue;
        expect(block, `${name}: ${selector}`).toContain('text-transform: uppercase');
      }
    }
  });

  it('keeps stylesheets free of raw colours and of gradient decoration', () => {
    for (const css of [pageHeader, planCss, contextCss, diaryCss, connectionsCss]) {
      expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(css).not.toMatch(/\brgba?\(/i);
    }
    expect(connectionsCss.split('\n').filter((line) => /radial-gradient/.test(line))).toEqual([]);
  });
});

describe('header and tab bar typography', () => {
  it('shows the profile name at 20px semibold and the sex badge at 14px', () => {
    const name = rule(theme, '.profile-summary h2');
    expect(name).toContain('font-size: var(--ds-fs-heading);');
    expect(name).toContain('font-weight: var(--ds-fw-semibold);');
    expect(page).toMatch(/\.sex-badge \{[^}]*font-size: var\(--ds-fs-small\);/);
    expect(page).toMatch(/\.sex-summary-source \{[^}]*font-size: var\(--ds-fs-small\);/);
    expect(page).toMatch(/\.sex-edit-btn \{[^}]*font-size: var\(--ds-fs-small\);/);
  });

  it('sets the primary tab at 15px semibold with a 2px accent underline and a 44px target', () => {
    const tab = rule(theme, '.tab-btn');
    expect(tab).toContain('--hdr-fs-tab: 0.9375rem;');
    expect(tab).toContain('font-size: var(--hdr-fs-tab);');
    expect(tab).toContain('font-weight: var(--ds-fw-semibold);');
    expect(tab).toContain('border-bottom: 2px solid transparent;');
    expect(tab).toContain('min-height: 44px;');
    expect(rule(theme, '.tab-btn.active')).toContain('border-bottom-color: var(--accent-bright);');
  });

  it('sets the second level at 14px with the same underline', () => {
    const chip = rule(theme, '.tabs-advanced-chip');
    expect(chip).toContain('font-size: var(--ds-fs-small);');
    expect(chip).toContain('border-bottom: 2px solid transparent;');
    expect(rule(theme, '.tabs-advanced-chip.active')).toContain('border-bottom-color: var(--accent-bright);');
  });

  it('keeps the footer note readable (14px)', () => {
    expect(rule(theme, '.app-reference-note')).toContain('font-size: var(--ds-fs-small);');
  });

  it('loads the shared page header sheet with the page', () => {
    expect(page).toContain('import "#lib/styles/components/page-header.css";');
  });
});

describe('shared page header', () => {
  it.each([
    ['Plan', plan],
    ['Context', context],
    ['Diary', diary],
    ['Help', help],
    ['Legal', legal],
  ])('%s uses the eyebrow, title and lead tokens', (_name, source) => {
    expect(source).toMatch(/class="[^"]*\bpg-header\b/);
    expect(source).toContain('class="ds-eyebrow"');
    expect(source).toMatch(/<h2[^>]*class="ds-title"/);
    expect(source).toContain('ds-lead');
  });

  it('keeps the lead quiet, the buttons 14px and card padding on the spacing scale', () => {
    expect(pageHeader).toMatch(/\.pg-header \.ds-lead \{[^}]*color: var\(--text-secondary\);/);
    expect(pageHeader).toMatch(/\.pg-scope \.btn \{[^}]*font-size: var\(--ds-fs-small\);/);
    expect(pageHeader).toMatch(/\.pg-card \{[^}]*padding: var\(--ds-s-5\);/);
    expect(pageHeader).toContain('.pg-header { flex-direction: column; align-items: flex-start; }');
  });
});

describe('Plan tab', () => {
  it('has one clear title and a one-sentence lead', () => {
    expect(plan).toContain('<h2 class="ds-title">What your DNA points you to</h2>');
    expect(plan.match(/<h2/g)).toHaveLength(1);
  });

  it('shows the top concerns as compact ranked rows: rank, title, one short line, tags', () => {
    expect(plan).toContain('<ol class="plan-concerns-list">');
    expect(plan).toContain('plan-concern-headline');
    expect(plan).toContain('{concern.what_to_do}');
    expect(plan).toContain('{concern.evidence_label}');
    expect(plan).toContain('Start here');
    expect(planCss).toMatch(/\.plan-concern::before \{[^}]*content: counter\(plan-rank\);/);
    expect(planCss).toMatch(/\.plan-concern::before \{[^}]*font-size: var\(--ds-fs-title\);/);
    // The accent marks only the start-here row.
    expect(planCss).toContain('.plan-concern[data-start="true"]::before');
  });

  it('keeps the filters one tidy row of 14px chips with a 40px target', () => {
    const chip = rule(planCss, '.plan-filter');
    expect(chip).toContain('font-size: var(--ds-fs-small);');
    expect(chip).toContain('min-height: 40px;');
    expect(rule(planCss, '.plan-filters')).toContain('flex-wrap: wrap;');
  });

  it('writes the action in words and labels the proof link plainly', () => {
    expect(planCss).toMatch(/\.plan-item \.polarity-mark \{[^}]*text-transform: none;/);
    expect(planCss).toMatch(/\.plan-item \.polarity-mark \{[^}]*font-size: var\(--ds-fs-small\);/);
    expect(plan).toContain('See the DNA behind this');
    expect(rule(planCss, '.plan-item-text')).toContain('font-size: var(--ds-fs-body);');
    expect(rule(planCss, '.plan-item-meta')).toContain('font-size: var(--ds-fs-small);');
  });

  it('gives each area one card with padding from the spacing scale and a heading-size title', () => {
    expect(plan).toContain('class="plan-section pg-card"');
    expect(rule(planCss, '.plan-section-head h3')).toContain('font-size: var(--ds-fs-heading);');
  });
});

describe('Profile tab', () => {
  it('stacks one card per topic with a clear heading and helper text', () => {
    for (const id of ['context-notes-title', 'context-safety-title', 'context-diet-title', 'context-reproductive-title']) {
      expect(context).toMatch(new RegExp(`id="${id}" class="pg-card-title"`));
    }
    expect(context.match(/class="pg-helper"/g)!.length).toBeGreaterThanOrEqual(5);
    expect(rule(contextCss, '.context-group')).toContain('grid-template-columns: minmax(0, 1fr);');
  });

  it('sizes labels at 14px and typed text at 16px', () => {
    expect(rule(contextCss, '.context-field > span')).toContain('font-size: var(--ds-fs-small);');
    expect(rule(contextCss, '.context-field textarea')).toContain('font-size: var(--ds-fs-body);');
    expect(rule(contextCss, '.context-field textarea::placeholder')).toContain('color: var(--text-muted);');
  });

  it('states the raw-genotype disclosure once, as a calm note', () => {
    expect(context.match(/raw genotype calls/gi)).toHaveLength(1);
    expect(context).not.toContain('context-raw-policy');
    expect(context).toContain('role="note"');
  });

  it('keeps the Diary styles in an external sheet with no scoped style block', () => {
    expect(diary).toContain("import '#lib/styles/components/diary-panel.css'");
    expect(diary).not.toContain('<style>');
    expect(diary).toContain('Optional local tracker');
  });
});

describe('More tab', () => {
  it('keeps the Help accordion, with only the first topic open, and a calm side column', () => {
    expect(help.match(/<details class="help-topic"/g)).toHaveLength(6);
    expect(help.match(/<details class="help-topic" open>/g)).toHaveLength(1);
    expect(help).toContain('class="help-side-column"');
    expect(help).toMatch(/\.help-topic-body \{[^}]*font-size: var\(--ds-fs-body\);/);
    expect(help).toMatch(/\.help-topic > summary strong \{[^}]*font-size: var\(--ds-fs-card-title\);/);
  });

  it('keeps Connections flat: no gradient and a title from the scale', () => {
    expect(connectionsCss).toMatch(/\.connections-hero h3 \{[^}]*font-size: var\(--ds-fs-title\);/);
    expect(connectionsCss).not.toContain('radial-gradient');
  });

  it('keeps Legal in two columns on the token scale', () => {
    expect(legal).toContain('grid-template-columns: repeat(2, minmax(0, 1fr));');
    expect(legal).toMatch(/\.legal-card p \{[^}]*font-size: var\(--ds-fs-body\);/);
  });
});
