import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
Guard for the "Ways to check this" block on a marker card (detail pages): plain title, chips at 14px or more in sentence
case, a labelled list, and a "show more" button that says what it reveals. Presentation only.
*/

const source = readFileSync(new URL('./ConfirmWithList.svelte', import.meta.url), 'utf8');
const theme = readFileSync(new URL('../../styles/theme.css', import.meta.url), 'utf8');
const sources = readFileSync(new URL('./SourcesList.svelte', import.meta.url), 'utf8');

const block = (selector: string): string => {
  const start = theme.indexOf(`\n${selector} {`);
  return start < 0 ? '' : theme.slice(start, theme.indexOf('\n}', start) + 2);
};

describe('ConfirmWithList', () => {
  it('says "Ways to check this" instead of "Confirm with" and labels the list with it', () => {
    expect(source).toContain('>Ways to check this</span>');
    expect(source).not.toContain('Confirm with');
    expect(source).toContain('<ul class="confirm-list" aria-labelledby={titleId}>');
    expect(source).toContain('const uid = $props.id();');
  });

  it('keeps the four-chip cap and a button that names what it reveals', () => {
    expect(source).toContain('const VISIBLE_LIMIT = 4;');
    expect(source).toContain('aria-expanded={showAll}');
    expect(source).toContain('Show ${hiddenCount} more ways to check this');
    expect(source).toContain("{showAll ? 'Show fewer' : `+${hiddenCount} more`}");
  });

  it('styles the title and chips in sentence case at 14px with a visible focus ring', () => {
    for (const selector of ['.confirm-pathway .sec-title', '.confirm-pathway .confirm-list li', '.confirm-more-btn']) {
      const rule = block(selector);
      expect(rule, selector).toContain('font-size: var(--ds-fs-small);');
      expect(rule, selector).not.toContain('text-transform');
    }
    expect(block('.confirm-more-btn:focus-visible')).toContain('outline: 2px solid var(--focus-ring);');
    expect(block('.confirm-pathway')).toContain('var(--status-info-bg)');
  });
});

describe('SourcesList inside a card', () => {
  it('can render without its own disclosure, so the card keeps one Technical details control', () => {
    expect(sources).toContain('embedded?: boolean;');
    expect(sources).toContain('{#if embedded}');
    expect(sources).toContain('<div class="marker-sources-embedded">');
    expect(sources).toContain('<details class="marker-sources-details">');
    expect(sources).toContain('{@render referenceItems()}');
  });

  it('shows the reference kind as sentence case at 14px, without emoji', () => {
    const style = sources.slice(sources.indexOf('<style>'));
    expect(style).not.toContain('text-transform: uppercase');
    expect([...style.matchAll(/font-size:\s*(0?\.\d+)rem/g)].filter((match) => Number(match[1]) < 0.875)).toEqual([]);
    expect(sources).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});
