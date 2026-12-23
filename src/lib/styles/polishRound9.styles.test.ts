import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { plainCategoryLabel } from '../utils/catalogCategoryRouting';

/*
Guard for round 9 (legacy text sizes and emoji leftovers). The legacy report rules in theme.css, the splash and import
screens, the loading sheets, the shared empty state and the chat connection card keep every reader-facing size at 14px or
more on screen; print.css never goes under 10pt for notes; no emoji reaches the interface from utils; and the pack file's
pictures in category and prompt labels are shown as words. Complements polishRound8.styles.test.ts (never loosen that one).
*/

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

function smallLiterals(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/font-size:\s*(\d*\.?\d+)(rem|px)/g)) {
    const value = Number(match[1]);
    if ((match[2] === 'rem' && value < 0.875) || (match[2] === 'px' && value < 14)) found.push(match[0]);
  }
  return found;
}

function files(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  const base = new URL(dir, root).pathname;
  for (const entry of readdirSync(base)) {
    const full = join(base, entry);
    if (statSync(full).isDirectory()) out.push(...files(`${dir}${entry}/`, extensions));
    else if (extensions.some((ext) => entry.endsWith(ext)) && !entry.includes('.test.')) out.push(`${dir}${entry}`);
  }
  return out;
}

const SHEETS = [
  'theme.css',
  'components/loading-telemetry.css',
  'components/pipeline-steps.css',
  'components/report-loading.css',
  'components/tab-loading.css',
  'components/sidebar-progress.css',
  'components/empty-state.css',
  'components/chatgpt-connection.css',
  'components/finding-rows.css',
  'components/calm-progress.css',
];

const SCREENS = [
  'components/common/AppBootstrapScreen.svelte',
  'components/common/ImportWorkspaceState.svelte',
  'components/common/Tooltip.svelte',
  'components/common/bootstrap/BootstrapStatReveal.svelte',
  'components/common/loading/CalmProgress.svelte',
  'components/common/loading/PanelLoadingState.svelte',
  'components/sidebar/DownloadProgressDetails.svelte',
  'components/report/ContextSummary.svelte',
  'components/report/DiscoveredFindingsBanner.svelte',
  'components/report/FindingChangesPanel.svelte',
  'components/report/GeneScreenPanel.svelte',
  'components/report/GenomeWideConditionDiscovery.svelte',
  'components/report/ReferenceIndex.svelte',
  'components/report/VectorPromotedSection.svelte',
  'components/ai/settings/ConnectionModelSection.svelte',
  'components/report/DashboardSummaryPanel.svelte',
  'components/report/ReportView.svelte',
];

describe('round 9: nothing a reader reads on screen is under 14px', () => {
  it.each(SHEETS)('%s has no literal font size below 14px', (name) => {
    expect(smallLiterals(read(`./${name}`))).toEqual([]);
  });

  it.each(SCREENS)('%s has no literal font size below 14px', (path) => {
    expect(smallLiterals(read(`../${path}`))).toEqual([]);
  });

  it('shows no tiny all-capital label in these files', () => {
    for (const name of SHEETS) {
      for (const block of read(`./${name}`).match(/[^{}]*\{[^{}]*\}/g) ?? []) {
        if (!block.includes('text-transform: uppercase')) continue;
        expect(smallLiterals(block), `${name}: ${block.split('{')[0].trim()}`).toEqual([]);
        expect(block, `${name}: ${block.split('{')[0].trim()}`).not.toContain('--ds-fs-label');
      }
    }
  });

  it('keeps the circular glyph badges big enough for a 14px mark', () => {
    const theme = read('./theme.css');
    const block = (selector: string) => theme.slice(theme.indexOf(`\n${selector} {`), theme.indexOf('}', theme.indexOf(`\n${selector} {`)));
    expect(block('.report-glyph')).toContain('height: 1.5rem;');
    expect(block('.severity-glyph')).toContain('width: 1.5rem;');
    expect(read('./components/loading-telemetry.css')).toContain('width: 1.375rem;');
  });
});

describe('round 9: print sizes', () => {
  const print = read('./print.css');

  it('keeps every print font size at 10pt (notes) or more, body 11pt', () => {
    const points: number[] = [];
    for (const match of print.matchAll(/font-size:\s*(\d*\.?\d+)(rem|px|pt)/g)) {
      const value = Number(match[1]);
      points.push(match[2] === 'pt' ? value : match[2] === 'px' ? value * 0.75 : value * 12);
    }
    expect(points.length).toBeGreaterThan(0);
    expect(Math.min(...points)).toBeGreaterThanOrEqual(10);
  });

  it('explains the one size that is deliberately a note size', () => {
    expect(print).toContain('10pt: the smallest note size on paper');
  });
});

describe('round 9: no emoji in what the person reads', () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}✅❌➕⭐✨⏳⌛]|[☀-➿]️/u;

  it('has no emoji in components or utils', () => {
    const offenders: string[] = [];
    for (const path of [...files('components/', ['.svelte', '.ts']), ...files('utils/', ['.svelte', '.ts'])]) {
      read(`../${path}`).split('\n').forEach((line, index) => {
        if (emoji.test(line)) offenders.push(`${path}:${index + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it('shows the pack file\'s picture-prefixed labels as words', () => {
    expect(plainCategoryLabel('🧬 Core Traits')).toBe('Core Traits');
    expect(plainCategoryLabel('🛡️ Immune & Autoimmune')).toBe('Immune & Autoimmune');
    expect(plainCategoryLabel('Plain label')).toBe('Plain label');
  });

  it('keeps the welcome cards, the specialty select and the import steps picture-free', () => {
    const welcome = read('../components/ai/WelcomeChat.svelte');
    expect(welcome).toContain("glyph: '✦'");
    expect(welcome).not.toMatch(/glyph: match/);
    expect(read('../components/ai/settings/InferenceSettingsSection.svelte')).toContain('<option value={modeId}>{mode.label}</option>');
    expect(read('../utils/importProgress.ts')).not.toMatch(/icon:/);
    expect(read('../utils/catalogCategoryRouting.ts')).not.toContain('🔬');
  });
});

describe('round 10: the 14px floor holds in every sheet and component', () => {
  // Print-only point sizes (ClinicianPrintSheet, print.css) are not matched by the rem/px rule and are guarded by the
  // print test above. SequencingHelix and the other pictures draw no CSS text. Nothing needs an allow-list entry.
  const allowed = new Set<string>();
  const sheets = files('styles/', ['.css']).filter((path) => !path.endsWith('print.css'));
  const components = files('components/', ['.svelte']);

  it('finds the sheets and components it is meant to sweep', () => {
    expect(sheets.length).toBeGreaterThan(40);
    expect(components.length).toBeGreaterThan(100);
    expect(components).toContain('components/report/DashboardSummaryPanel.svelte');
  });

  it('has no literal font size below 14px in any stylesheet', () => {
    const offenders = sheets.filter((path) => !allowed.has(path) && smallLiterals(read(`../${path}`)).length > 0);
    expect(offenders).toEqual([]);
  });

  it('has no literal font size below 14px in any component', () => {
    const offenders = components.filter((path) => !allowed.has(path) && smallLiterals(read(`../${path}`)).length > 0);
    expect(offenders).toEqual([]);
  });

  it('keeps the loading percentage unit and the word "working" at the small token', () => {
    const css = read('./components/loading-telemetry.css');
    const start = css.indexOf('.lt-progress-percent small {');
    expect(start).toBeGreaterThan(-1);
    expect(css.slice(start, css.indexOf('}', start))).toContain('font-size: var(--ds-fs-small);');
  });
});

describe('round 11: no size under 14px, no tiny label, no all-capital label', () => {
  // The allow-list is empty on purpose: never add an entry here, fix the file. Print-only point sizes live in print.css and
  // ClinicianPrintSheet.svelte (guarded by the print test above); SequencingHelix and the other pictures draw no CSS text.
  const allowed = new Set<string>();
  const printOnly = (path: string) => path.endsWith('print.css') || path.endsWith('ClinicianPrintSheet.svelte');
  const sources = [
    ...files('styles/', ['.css']),
    ...files('components/', ['.svelte']),
    '../routes/+page.svelte',
  ].filter((path) => !allowed.has(path) && !printOnly(path));
  const READER_VAR = /^var\(--ds-fs-(small|body|card-title|lead|heading|title|display)\)$|^var\(--hdr-fs-tab\)$/;

  /** Every font-size value that is not on the type scale, an inherited size, or a literal of at least 14px. */
  function badSizes(text: string): string[] {
    const bad: string[] = [];
    for (const match of text.matchAll(/font-size:\s*([^;}\n]+)/g)) {
      const value = match[1].replace(/\s*!important\s*$/, '').trim();
      if (READER_VAR.test(value) || value === 'inherit' || value === '1em' || value === '100%') continue;
      const literal = /^(\d*\.?\d+)(rem|px)$/.exec(value);
      if (literal) {
        if (Number(literal[1]) / (literal[2] === 'px' ? 16 : 1) >= 0.875) continue;
      } else if (/^clamp\(\s*(\d*\.?\d+)rem\b/.test(value) && Number(/^clamp\(\s*(\d*\.?\d+)rem/.exec(value)?.[1]) >= 0.875) {
        continue;
      }
      bad.push(value);
    }
    return bad;
  }

  it('finds what it is meant to sweep', () => {
    expect(sources.length).toBeGreaterThan(150);
    expect(sources).toContain('styles/components/sidebar.css');
    expect(sources).toContain('../routes/+page.svelte');
  });

  it('has no font size under 14px (em, percent, calc and unknown variables included) anywhere on screen', () => {
    const offenders = sources.filter((path) => badSizes(read(`../${path}`)).length > 0).map((path) => `${path}: ${badSizes(read(`../${path}`)).join(', ')}`);
    expect(offenders).toEqual([]);
  });

  it('has no 12px label token and no all-capital label on screen', () => {
    expect(read('./design-tokens.css')).not.toContain('--ds-fs-label');
    expect(read('./design-tokens.css')).not.toContain('--ds-tracking-label');
    const offenders = sources.filter((path) => /--ds-fs-label|text-transform:\s*uppercase/.test(read(`../${path}`)));
    expect(offenders).toEqual([]);
  });

  it('keeps the eyebrow, the sidebar group label and the "Jump to" label sentence case, semibold, at 14px', () => {
    const block = (css: string, selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf('}', css.indexOf(`${selector} {`)));
    for (const [css, selector] of [
      [read('./design-tokens.css'), '.ds-eyebrow'],
      [read('./components/sidebar.css'), '.sidebar-group-label'],
      [read('./components/report-chapters.css'), '.report-chapter-nav-label'],
      [read('./components/report-home.css'), '.report-start-label'],
    ] as const) {
      expect(css.indexOf(`${selector} {`), selector).toBeGreaterThan(-1);
      expect(block(css, selector), selector).toContain('font-size: var(--ds-fs-small);');
      expect(block(css, selector), selector).toMatch(/font-weight: var\(--ds-fw-(semibold|bold)\);/);
    }
  });
});

describe('round 10: Dashboard summary panel', () => {
  const panel = read('../components/report/DashboardSummaryPanel.svelte');
  const style = panel.slice(panel.indexOf('<style>'));
  const theme = read('./theme.css');

  it('takes every size from the type scale and never goes under the small token', () => {
    const sizes = [...style.matchAll(/font-size:\s*([^;]+);/g)].map((match) => match[1].trim());
    expect(sizes.length).toBeGreaterThan(60);
    for (const size of sizes) expect(size).toMatch(/^var\(--ds-fs-(small|body|card-title|lead|heading)\)$/);
  });

  it('has no tiny all-capital label, no faded text and no decoration', () => {
    expect(style).not.toContain('text-transform: uppercase');
    expect(style).not.toMatch(/\bopacity:/);
    expect(style).not.toMatch(/gradient|text-shadow|filter:/);
    expect(style).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i);
  });

  it('lets its grids fit the room the page has instead of a window breakpoint', () => {
    for (const selector of ['.condition-evidence-grid', '.hair-health-context-grid', '.findings-list', '.activity-framework', '.activity-domain-grid', '.medication-pathways', '.activity-columns', '.clinical-guidance-grid', '.action-row']) {
      const start = style.indexOf(`\n  ${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      expect(style.slice(start, style.indexOf('}', start)), selector).toContain('repeat(auto-fit, minmax(min(100%,');
    }
    for (const selector of ['.condition-evidence-grid', '.activity-domain-grid']) {
      const start = theme.indexOf(`\n.main-content .dashboard-v2 ${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      expect(theme.slice(start, theme.indexOf('}', start)), selector).toContain('repeat(auto-fit, minmax(min(100%,');
    }
  });

  it('wraps a title and its count pill instead of squeezing the title', () => {
    for (const selector of ['.guidance-group-heading', '.condition-evidence-header', '.activity-domain-heading', '.insight-tile-heading']) {
      const start = style.indexOf(`\n  ${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      expect(style.slice(start, style.indexOf('}', start)), selector).toContain('flex-wrap: wrap;');
    }
  });

  it('keeps card and tile titles one step above the 14px notes', () => {
    for (const selector of ['.insight-tile-title', '.activity-domain-heading strong', '.medication-pathway-heading strong', '.card-header-title', '.condition-evidence-item h4']) {
      const block = theme.slice(theme.indexOf(`\n.main-content .dashboard-v2 ${selector}`));
      expect(block.slice(0, block.indexOf('}')), selector).toContain('font-size: var(--ds-fs-body);');
    }
  });
});

