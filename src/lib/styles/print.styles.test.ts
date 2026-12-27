import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
Round 12: the printed report path, checked statically (the lead cannot print from the running app in QA).

Rounds 6 to 11 added a skip link, a sticky "Jump to" strip, a sticky page header, data-sidebar buttons with a reserved gutter
and band, calm progress and a theme veil. Paper has no scrolling and no keyboard, so none of them may survive on a printed
page: hidden AND made static, the main column one tall visible block, and every fixed or sticky rule in the app accounted for
here. A new fixed or sticky rule fails the scan below until it is added to PRINT_HIDDEN (and to print.css).
*/

const stylesDir = new URL('.', import.meta.url).pathname;
const srcDir = join(stylesDir, '..', '..');
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const printCss = read('./print.css');
const theme = read('./theme.css');
const page = read('../../routes/+page.svelte');
const appShell = read('../components/layout/AppShell.svelte');
const sheet = read('../components/report/ClinicianPrintSheet.svelte');

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The text of the (last) `@media print { ... }` block, with comments removed. */
function printBlock(css: string): string {
  const start = css.lastIndexOf('@media print {');
  if (start < 0) return '';
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return stripComments(css.slice(start, i + 1));
    }
  }
  return '';
}

/** Declarations of the flat rule whose selector list contains `selector` (exact entry in the comma list). */
function declarationsFor(css: string, selector: string): string[] {
  const found: string[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].split(',').map((entry) => entry.trim());
    if (selectors.includes(selector)) found.push(match[2]);
  }
  return found;
}

const print = printBlock(printCss);
const themePrint = printBlock(theme);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('__')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(css|svelte)$/.test(name)) out.push(full);
  }
  return out;
}

/** Screen controls and layers. Each must be display:none AND position:static in print.css. */
const PRINT_HIDDEN = [
  '.skip-link',
  '.content-header',
  '.view-bar',
  '.nav-region',
  '.sidebar-region',
  '.sidebar',
  '.sidebar-focus-toggle',
  '.focus-restore-toggle',
  '.mobile-sidebar-toggle',
  '.mobile-sidebar-backdrop',
  '.app-update-banner',
  '.tooltip-panel',
  '.modal-backdrop',
  '.bootstrap-overlay',
  '.calm-progress',
  '.catalog-strip',
];

describe('print: every screen control and layer is hidden and static', () => {
  for (const selector of PRINT_HIDDEN) {
    it(`hides ${selector} and takes it out of fixed or sticky positioning`, () => {
      const rules = declarationsFor(print, selector);
      expect(rules.length, `${selector} needs a rule in the print block of print.css`).toBeGreaterThan(0);
      const body = rules.join(' ');
      expect(body).toContain('display: none !important;');
      expect(body).toContain('position: static !important;');
    });
  }

  it('hides the temporary theme veil', () => {
    const rules = declarationsFor(print, ':root[data-theme-transition] body::after').join(' ');
    expect(rules).toContain('display: none !important;');
  });

  it('keeps the sticky table headers static', () => {
    expect(declarationsFor(print, '.main-content th').join(' ')).toContain('position: static !important;');
  });

  it('puts the skip link first in the page, marked no-print, and hides it by name', () => {
    expect(page).toMatch(/class="skip-link no-print"/);
    expect(themePrint).toContain('.no-print');
    expect(declarationsFor(print, '.no-print').join(' ')).toContain('display: none !important;');
  });

  it('marks the data-sidebar buttons, the update banner and the mobile layer no-print as well', () => {
    expect(appShell).toContain('class="focus-restore-toggle no-print"');
    expect(appShell).toContain('class="mobile-sidebar-toggle no-print"');
    expect(appShell).toContain('class="mobile-sidebar-backdrop no-print"');
    expect(read('../components/common/UpdateBanner.svelte')).toContain('class="app-update-banner no-print"');
    expect(read('../components/common/ViewBar.svelte')).toContain('view-bar no-print');
    expect(read('../components/layout/NavRail.svelte')).toContain('nav-rail no-print');
  });
});

describe('print: no fixed or sticky rule in the app is left unaccounted for', () => {
  /** Class names, `th` and the theme-veil attribute that stand for one fixed or sticky rule. */
  const ACCOUNTED = new Set([
    ...PRINT_HIDDEN.map((selector) => selector.slice(1)),
    'th',
    'data-theme-transition',
  ]);

  function tokens(selector: string): string[] {
    const found = [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((match) => match[1]);
    if (/\bth\b/.test(selector)) found.push('th');
    if (selector.includes('data-theme-transition')) found.push('data-theme-transition');
    return found;
  }

  it('finds the known fixed and sticky rules (so the scan cannot pass by reading nothing)', () => {
    expect(scan().length).toBeGreaterThan(10);
  });

  function scan(): { file: string; selector: string }[] {
    const hits: { file: string; selector: string }[] = [];
    for (const file of walk(srcDir)) {
      let source = readFileSync(file, 'utf8');
      if (file.endsWith('.svelte')) {
        source = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]).join('\n');
      }
      for (const match of stripComments(source).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (/position:\s*(?:fixed|sticky)/.test(match[2])) hits.push({ file, selector: match[1].trim() });
      }
    }
    return hits;
  }

  it('hides or neutralises every selector that sets position fixed or sticky', () => {
    const unaccounted = scan()
      .filter(({ selector }) => !tokens(selector).some((token) => ACCOUNTED.has(token)))
      .map(({ file, selector }) => `${file.replace(srcDir, 'src')}: ${selector}`);
    expect(unaccounted, 'add the selector to PRINT_HIDDEN here and to the print block of print.css').toEqual([]);
  });

  it('leaves no position fixed, sticky or absolute declaration in print.css (only "static")', () => {
    for (const match of print.matchAll(/position:\s*([a-z]+)/g)) {
      expect(match[1], 'print.css may only set position: static').toBe('static');
    }
  });
});

describe('print: the main column is one tall visible block', () => {
  for (const selector of ['.main-slot', '.main-content']) {
    it(`${selector} has no scroll box, offset, gutter or transform`, () => {
      const body = declarationsFor(print, selector).join(' ');
      expect(body).toContain('overflow: visible !important;');
      expect(body).toContain('display: block !important;');
      expect(body).toContain('height: auto !important;');
      expect(body).toContain('position: static !important;');
      expect(body).toContain('transform: none !important;');
    });
  }

  it('drops the Data controls band, the restore gutter, the scroll padding and the reserved scrollbar gutter', () => {
    expect(declarationsFor(print, '.main-slot').join(' ')).toContain('padding: 0 !important;');
    const content = declarationsFor(print, '.main-content').join(' ');
    expect(content).toContain('scroll-padding-top: 0 !important;');
    expect(content).toContain('scrollbar-gutter: auto !important;');
    // The screen band and gutter exist, and the print sheets still win over them.
    expect(theme).toContain('padding-top: var(--data-toggle-band);');
    expect(theme).toContain('padding-left: var(--focus-restore-gutter);');
    expect(theme.indexOf('padding-left: var(--focus-restore-gutter);')).toBeLessThan(theme.lastIndexOf('@media print {'));
    expect(themePrint).toMatch(/\.main-slot \{[^}]*overflow: visible;/);
    expect(themePrint).toMatch(/\.main-slot \{[^}]*padding: 0;/);
  });

  it('has no overflow other than visible on the shell, the layout, the slot or the content in print', () => {
    for (const match of print.matchAll(/overflow(?:-x|-y)?:\s*([a-z]+)/g)) {
      expect(match[1]).toBe('visible');
    }
  });

  it('prints scroll boxes whole, so a long list or table is not cut at one page', () => {
    for (const selector of ['.clinical-table-wrap', '.fn-sidebar', '.fn-table-wrap']) {
      const body = declarationsFor(print, selector).join(' ');
      expect(body, selector).toContain('max-height: none !important;');
      expect(body, selector).toContain('overflow: visible !important;');
    }
  });

  it('switches off entrance animations and transitions', () => {
    const body = declarationsFor(print, '.main-content *').join(' ');
    expect(body).toContain('animation: none !important;');
    expect(body).toContain('transition: none !important;');
    expect(declarationsFor(print, '.main-content .tab-content > *').join(' ')).toContain('transform: none !important;');
  });
});

describe('print: black on white, links, page breaks', () => {
  const channel = (hex: string) => {
    const value = parseInt(hex, 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex: string) => {
    const h = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    return 0.2126 * channel(h.slice(0, 2)) + 0.7152 * channel(h.slice(2, 4)) + 0.0722 * channel(h.slice(4, 6));
  };
  const contrastOnWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);

  it('paints the page white with black text and never a dark background', () => {
    const root = declarationsFor(print, 'html').join(' ');
    expect(root).toContain('background: white !important;');
    expect(root).toContain('color: black !important;');
    for (const match of print.matchAll(/background(?:-color)?:\s*([^;]+);/g)) {
      const value = match[1].replace('!important', '').trim();
      expect(value, 'a print background must be a light colour').not.toMatch(/^(black|#000|#111|#222)/i);
      const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
      if (hex) expect(luminance(hex), `background ${value}`).toBeGreaterThan(0.7);
    }
  });

  it('prints links dark blue and underlined, at 4.5:1 or better on white', () => {
    const link = declarationsFor(print, '.main-content a:not(.btn)').join(' ');
    const colour = link.match(/color:\s*#([0-9a-f]{6})/i)?.[1] ?? '';
    expect(colour).not.toBe('');
    expect(link).toContain('text-decoration: underline;');
    expect(contrastOnWhite(colour)).toBeGreaterThanOrEqual(4.5);
    expect(themePrint).toMatch(/a \{\s*color: #075985;\s*text-decoration: underline;/);
  });

  it('keeps a heading with what follows it and a card or row in one piece', () => {
    const headings = declarationsFor(print, '.main-content h2').join(' ');
    expect(headings).toContain('break-after: avoid;');
    expect(declarationsFor(print, '.card').join(' ')).toContain('break-inside: avoid !important;');
    expect(declarationsFor(print, '.marker-card').join(' ')).toContain('opacity: 1 !important;');
    expect(declarationsFor(print, '.main-content tr').join(' ')).toContain('break-inside: avoid;');
    const chapters = stripComments(read('./components/report-chapters.css'));
    expect(chapters).toMatch(/\.report-chapter-heading \{\s*break-after: avoid;/);
    expect(read('./components/report-views.css')).toMatch(/\[data-report-view='overview'\] \{\s*break-after: page;/);
  });

  it('uses no capitals and no pixel sizes under 10pt in print.css', () => {
    expect(printCss).not.toContain('text-transform');
    for (const match of print.matchAll(/font-size:\s*(\d*\.?\d+)(pt|px|rem)/g)) {
      const value = Number(match[1]);
      const points = match[2] === 'pt' ? value : match[2] === 'px' ? value * 0.75 : value * 12;
      expect(points).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('print: the clinician sheet', () => {
  const sheetPrint = sheet.slice(sheet.indexOf('@media print'));

  it('prints alone, black on white, with no capitals', () => {
    expect(sheetPrint).toContain("html[data-print-target='clinician'] body > *:not(.clinician-print-sheet)");
    expect(sheetPrint).toMatch(/background: #fff !important;/);
    expect(sheetPrint).not.toContain('text-transform');
    expect(stripComments(sheetPrint)).not.toMatch(/position:\s*(?:fixed|sticky|absolute)/);
  });

  it('keeps its sizes in points, never below the documented 7.5pt floor, and says why they are dense', () => {
    expect(sheet).toContain('Print size exception (round 12)');
    const sizes = [...stripComments(sheetPrint).matchAll(/font-size:\s*(\d*\.?\d+)(pt|px|rem)/g)];
    expect(sizes.length).toBeGreaterThan(5);
    for (const match of sizes) {
      expect(match[2], 'sizes on paper are points').toBe('pt');
      expect(Number(match[1])).toBeGreaterThanOrEqual(7.5);
    }
  });

  it('keeps table rows whole, repeats header rows and lets long sections flow', () => {
    expect(sheetPrint).toContain('display: table-header-group;');
    expect(sheetPrint).toMatch(/tr \{\s*break-inside: avoid;/);
    expect(sheetPrint).toMatch(/h2 \{[^}]*break-after: avoid;/);
    expect(sheetPrint).toMatch(/section \{\s*break-inside: auto;/);
  });
});
