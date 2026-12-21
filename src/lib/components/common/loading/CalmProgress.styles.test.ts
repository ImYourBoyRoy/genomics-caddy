import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
Guard for the one calm "working" pattern (round 9, user: the scanning animation "is not very good"). Every loading or
scanning bar is a thin 4px track with a short solid bar that slides (unknown progress) or fills (known progress): no
gradient, no skew, no glow, no spinning border, a 14px status line, a reduced-motion state in words, and a polite status
that is read out once.
*/

const here = fileURLToPath(new URL('./', import.meta.url));
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const component = read('./CalmProgress.svelte');
const sheet = read('../../../styles/components/calm-progress.css');
// The sheet's header comment names what is banned; the rules themselves are what the guards check.
const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '');

function sources(dir: string, extensions: string[]): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path, extensions);
    return extensions.some((ext) => path.endsWith(ext)) && !path.includes('.test.') ? [path] : [];
  });
}

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
}

describe('CalmProgress sheet', () => {
  it('is a thin 4px track with a solid bar and a 14px status line', () => {
    expect(rule(sheet, '.calm-progress-track')).toContain('height: 4px;');
    expect(rule(sheet, '.calm-progress-bar')).toMatch(/background: var\(--calm-accent, var\(--accent\)\);/);
    expect(rule(sheet, '.calm-progress-line')).toContain('font-size: var(--ds-fs-small);');
  });

  it('has no gradient, skew, glow, shadow, blur or spinning border', () => {
    expect(rules).not.toMatch(/gradient|skew|box-shadow|filter|blur|rotate\(|conic/i);
  });

  it('slides with transform only and defines the keyframes once', () => {
    const start = sheet.indexOf('@keyframes calm-progress-slide');
    expect(start).toBeGreaterThan(-1);
    const body = sheet.slice(start, sheet.indexOf('\n}\n', start));
    expect(body).toContain('transform: translateX(');
    expect(body).not.toMatch(/background|width|left|margin|opacity|box-shadow/);
  });

  it('stops moving with reduced motion and says "Working…" in words', () => {
    const media = sheet.slice(sheet.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(media).toContain('animation: none;');
    expect(media).toContain('.calm-progress-working');
    expect(media).toContain('display: inline;');
    expect(component).toContain('Working…');
  });

  it('uses theme tokens only', () => {
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});

describe('CalmProgress component', () => {
  it('draws a labelled progressbar, determinate only with a known share', () => {
    expect(component).toContain('role="progressbar"');
    expect(component).toContain('aria-valuenow={share ?? undefined}');
    expect(component).toContain('class:calm-progress-slide={share === null}');
  });

  it('announces once through one visually hidden polite status, not on every tick', () => {
    expect(component.match(/role="status"/g)).toHaveLength(1);
    expect(component).toContain('class="visually-hidden" role="status"');
    expect(component).toContain('if (!announced || isError)');
    expect(component).not.toContain('aria-live');
    // The visible line and the bar carry no live region of their own.
    expect(component.slice(0, component.indexOf('<span class="visually-hidden"')).match(/aria-live/g)).toBeNull();
  });

  it('draws no bar for an error and tints the line with the danger token', () => {
    expect(component).toContain('{#if !isError}');
    expect(rule(sheet, '.calm-progress-error .calm-progress-label')).toContain('var(--status-danger-strong-text)');
  });
});

describe('every scan and loading bar uses the shared pattern', () => {
  const src = fileURLToPath(new URL('../../../../', import.meta.url));
  const all = sources(join(src, 'lib'), ['.svelte', '.css']);
  const text = (path: string) => readFileSync(path, 'utf8');

  it('keeps no ActivityPulse (spinning conic border) anywhere', () => {
    const offenders = all.filter((path) => /ActivityPulse|pulse-border/.test(text(path)));
    expect(offenders).toEqual([]);
  });

  it('shows the Ollama and sweep-scope checks with CalmProgress and plain words', () => {
    const panel = text(join(src, 'lib/components/research/ResearchPanel.svelte'));
    const card = text(join(src, 'lib/components/research/ResearchConnectionCard.svelte'));
    const scope = text(join(src, 'lib/components/research/ResearchScopeSection.svelte'));
    expect(card).toContain('Looking for embedding models on your computer…');
    expect(panel).toContain('Looking for embedding models on your computer…');
    expect(`${panel}${card}`).not.toMatch(/Scanning Ollama|Checking Ollama embedding|Pinging Qdrant/);
    expect(card).toContain('<CalmProgress');
    expect(scope).toContain('<CalmProgress message="Counting sweep scopes…"');
    // The wrappers do not add a second live region around the one inside CalmProgress.
    expect(card).not.toContain('aria-live="polite"');
  });

  it('draws a known fraction as a determinate bar', () => {
    expect(text(join(src, 'lib/components/ai/evidence/VectorAtlasPanel.svelte'))).toContain('percent={progressPercent > 0 ? progressPercent : null}');
    expect(text(join(src, 'lib/components/agent/AutonomousScanSection.svelte'))).toContain('percent={(currentProgress / totalToScan) * 100}');
    expect(text(join(src, 'lib/components/agent/AgentRunner.svelte'))).toContain('percent={progressPercent}');
  });

  it('has no gradient or glow on a progress, scan or loading bar', () => {
    const bars = [
      'lib/styles/components/sidebar-progress.css',
      'lib/styles/components/report-loading.css',
      'lib/styles/components/research-job-controls.css',
      'lib/styles/components/vector-workbench.css',
      'lib/styles/components/loading-telemetry.css',
      'lib/styles/components/pipeline-steps.css',
      'lib/styles/components/discovery-panel.css',
      'lib/components/research/GnomadSetupPanel.svelte',
      'lib/components/agent/AgentRunner.svelte',
      'lib/components/common/bootstrap/BootstrapStatReveal.svelte',
    ];
    for (const path of bars) {
      const css = text(join(src, path));
      const style = path.endsWith('.svelte') ? css.slice(css.indexOf('<style')) : css;
      for (const block of style.match(/[^{}]*\{[^{}]*\}/g) ?? []) {
        const selector = block.split('{')[0];
        if (!/progress|track|fill|bar|sweep|sheen|flow|skeleton|shimmer|\.lt-seg|\.ps-rail|\.ps-mini|\.stat-card/i.test(selector)) continue;
        expect(block, `${path}: ${selector.trim()}`).not.toMatch(/gradient|box-shadow/);
      }
      expect(css, path).not.toMatch(/shimmer-slide|discShimmer|lt-sheen|beacon-glow/);
    }
  });

  it('reuses the shared keyframes in the batch bar and the report loading card', () => {
    const batch = text(join(src, 'lib/styles/components/research-job-controls.css'));
    const report = text(join(src, 'lib/styles/components/report-loading.css'));
    expect(batch).toContain('animation: calm-progress-slide');
    expect(batch).not.toContain('batch-indeterminate');
    expect(report).toContain('animation: calm-progress-slide');
    expect(report).not.toContain('report-loading-sweep');
    expect(rule(report, '.report-loading-progress')).toContain('height: 4px;');
  });

  it('keeps the report loading card from reading out every status change', () => {
    const loading = text(join(src, 'lib/components/report/ReportLoadingState.svelte'));
    expect(loading).toContain('<p class="report-loading-lead">');
    expect(loading.match(/role="status"/g)).toHaveLength(1);
  });
});
