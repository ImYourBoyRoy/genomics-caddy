import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
Guard for the round 8 polish: the Settings dialog, the Plan rows, Ask AI, the Explore sub-tabs and the More sub-tabs keep
every reader-facing size at 14px or more, show no tiny all-capital labels, and the interface carries no emoji. The shared
tokens live in design-tokens.css; --ds-fs-small is the floor.
*/

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const styleOf = (source: string) => (source.includes('<style') ? source.slice(source.indexOf('<style')) : source);

/** Every literal font size below 14px, in a sheet or in a Svelte file (style block and inline style attributes). */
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
  'settings-dialog', 'library-panel', 'advanced-settings-section', 'marker-packs-panel', 'reference-storage-panel',
  'connections-panel', 'profile-chooser', 'theme-toggle', 'reference-data-panel', 'reference-data-updates',
  'genome-map', 'vector-workbench', 'research-connection-card', 'research-job-controls', 'research-live-log',
  'research-panel', 'research-scope-section', 'agent-research-panel', 'discovery-panel', 'variant-browser',
  'local-reference-browser', 'explore-help', 'evidence-corpus-overview', 'evidence-library-panel', 'ai-assistant-panel',
  'chat-messages', 'chat-privacy', 'chat-settings-drawer', 'chat-sidebar', 'chat-welcome', 'chat-window',
  'recommendation-themes', 'recommendation-theme-guide', 'findings-navigator', 'plan-view',
];

describe('round 8: nothing a reader reads is under 14px', () => {
  it.each(SHEETS)('%s.css has no literal font size below 14px', (name) => {
    expect(smallLiterals(read(`./components/${name}.css`))).toEqual([]);
  });

  const screens = ['agent/', 'ai/', 'research/', 'settings/', 'search/', 'discovery/', 'mcp/', 'legal/', 'context/', 'genome/'].flatMap((dir) =>
    files(`components/${dir}`, ['.svelte']),
  );

  it.each(screens)('%s has no literal font size below 14px', (path) => {
    const source = read(`../${path}`);
    // A purely decorative caret glyph is not read; everything else is.
    const reader = source.replace(/[^{}]*::?(?:before|after)\s*\{[^{}]*\}/g, '');
    expect(smallLiterals(reader)).toEqual([]);
  });

  it('keeps the shared buttons, hints, badges and form labels at the 14px token', () => {
    const theme = read('./theme.css');
    for (const selector of ['.card-hint', '.badge', '.pill', '.btn', '.btn-sm', '.btn-xs', '.form-group label']) {
      const start = theme.indexOf(`\n${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      const block = theme.slice(start, theme.indexOf('}', start));
      expect(block, selector).toContain('font-size: var(--ds-fs-small);');
    }
  });

  it('shows no tiny all-capital label in the Settings, Explore, Ask AI or More sheets', () => {
    for (const name of SHEETS) {
      const css = read(`./components/${name}.css`);
      for (const block of css.match(/[^{}]*\{[^{}]*\}/g) ?? []) {
        if (!block.includes('text-transform: uppercase')) continue;
        expect(block, `${name}: ${block.split('{')[0].trim()}`).not.toMatch(/font-size:\s*(?:var\(--ds-fs-label\)|0?\.\d+rem|\d+px)/);
      }
    }
  });
});

describe('round 8: Settings dialog', () => {
  const dialog = read('./components/settings-dialog.css');
  const library = read('./components/library-panel.css');

  it('sets the hint, notes, row copy and footer version at the small token', () => {
    for (const selector of ['.settings-nav-hint', '.settings-section-note', '.settings-row p', '.settings-dialog-footer']) {
      const start = dialog.indexOf(`\n${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      expect(dialog.slice(start, dialog.indexOf('}', start)), selector).toContain('font-size: var(--ds-fs-small);');
    }
  });

  it('sets the library path, the status line and the Erase link at the small token', () => {
    for (const selector of ['.library-panel-path', '.library-panel-meta', '.library-text-btn', '.library-panel-error']) {
      const start = library.indexOf(`\n${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      expect(library.slice(start, library.indexOf('}', start)), selector).toContain('font-size: var(--ds-fs-small);');
    }
  });

  it('keeps the Erase confirm flow', () => {
    const panel = read('../components/sidebar/LibraryPanel.svelte');
    expect(panel).toContain("'Erase local data'");
    expect(panel).toContain('Erase genomes, downloads, and local caches');
    expect(panel).toContain("restartApp(() => eraseLibraryData(), 'exit')");
  });
});

describe('round 8: Plan rows', () => {
  const plan = read('../components/report/PlanView.svelte');
  const css = read('./components/plan-view.css');

  it('shows the plain tier words and the gene line as a 14px chip and plain text', () => {
    expect(plan).toContain('item.evidenceText ?? item.evidence');
    expect(plan).toContain('class="plan-item-tag"');
    expect(plan).toContain('plainGeneLine(item.genes)');
    expect(plan).not.toContain("item.genes.slice(0, 4).join(' · ')");
    const start = css.indexOf('.plan-item-meta > .plan-item-tag {');
    expect(start).toBeGreaterThan(-1);
    expect(css.slice(start, css.indexOf('}', start))).toContain('font-size: var(--ds-fs-small);');
  });

  it('keeps the proof link and its text', () => {
    expect(plan).toContain('See the DNA behind this');
    expect(plan).toContain('onViewProof?.(proofLink)');
  });
});

describe('round 8: no emoji in the interface', () => {
  // Emoji code points: pictographs, plus the dingbats that are drawn as colour emoji. Text symbols (a check mark, a cross,
  // arrows) are fine. The Welcome chat parses a glyph out of a prompt label, so its pattern is the one allowed mention.
  const emoji = /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}✅❌➕⭐✨⏳⌛]|[☀-➿]️/u;
  const allowed = new Set(['components/ai/WelcomeChat.svelte']);

  it('has no emoji in any component', () => {
    const offenders: string[] = [];
    for (const path of files('components/', ['.svelte', '.ts'])) {
      if (allowed.has(path)) continue;
      read(`../${path}`).split('\n').forEach((line, index) => {
        if (emoji.test(line)) offenders.push(`${path}:${index + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
