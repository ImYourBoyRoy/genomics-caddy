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
