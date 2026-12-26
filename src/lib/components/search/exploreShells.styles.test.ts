import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Round 7 (shell): the two Explore lookup panels open with one plain sentence, offer example chips that say what
// they are, explain what to type when nothing has been searched, and use the type scale and focus rings of the tokens.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const browser = read('./VariantSearchPanel.svelte');
const discovery = read('../discovery/DiscoveryPanel.svelte');
const browserCss = read('../../styles/components/variant-browser.css');
const discoveryCss = read('../../styles/components/discovery-panel.css');

describe('Raw Browser (Variant browser)', () => {
  it('opens with a plain sentence that says what the page does and that it is not a medical result', () => {
    expect(browser).toContain('Look up one spot in');
    expect(browser).toContain('This is a lookup tool, not a medical result.');
    expect(browser).not.toMatch(/Local SQLite|Raw genotypes · on-device|GRCh38 region, or inspect/);
  });

  it('offers meaningful example chips: a known spot and the gene it sits in', () => {
    for (const pair of [{ rsid: 'rs4680', gene: 'COMT' }, { rsid: 'rs1801133', gene: 'MTHFR' }, { rsid: 'rs429358', gene: 'APOE' }]) {
      expect(browser).toContain(`{ rsid: "${pair.rsid}", gene: "${pair.gene}" }`);
    }
    expect(browser).toContain('class="vb-example-gene"');
    expect(browser).toContain('aria-label={`Look up ${ex.rsid}, in the ${ex.gene} gene`}');
  });

  it('has an honest empty state that explains what to type, and a no-match state that does not imply a normal result', () => {
    expect(browser).toContain('Type a spot to look up');
    expect(browser).toContain('An rsID is the name of one spot in the genome, like rs4680.');
    expect(browser).toContain('so a missing row does not tell you');
    expect(browser).not.toContain('No query yet');
  });

  it('labels the fields in sentence case and describes them for screen readers', () => {
    expect(browser).toContain('<span>Start position</span>');
    expect(browser).toContain('id="vb-form-hint"');
    expect(browser).toContain('aria-describedby="vb-form-hint"');
  });

  it('uses tokens: no raw colours, no glow, no capitals on field labels, a visible focus ring, 14px table buttons', () => {
    expect(browserCss).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(browserCss).not.toMatch(/\brgba?\(/i);
    expect(browserCss).not.toMatch(/gradient|box-shadow: 0 0|text-transform: uppercase/);
    expect(browserCss).toContain('outline: 2px solid var(--focus-ring);');
    expect(browserCss).toMatch(/\.vb-actions \.btn \{[^}]*font-size: var\(--ds-fs-small\);/);
    expect(browserCss).toContain('box-sizing: border-box;');
  });
});

describe('Discovery', () => {
  it('opens with a plain sentence naming the databases and what "beyond" means', () => {
    expect(discovery).toContain("DNA file matches public research databases");
    expect(discovery).toContain('<em>beyond</em>');
    expect(discovery).not.toContain('curated marker packs');
  });

  it('offers a gene, a trait and a medicine as labelled example searches', () => {
    for (const term of ['APOE", kind: "gene"', 'caffeine", kind: "trait"', 'warfarin", kind: "medicine"']) {
      expect(discovery).toContain(term);
    }
    expect(discovery).toContain('class="discovery-example"');
    expect(discovery).toContain('aria-label={`Search for ${ex.term}, a ${ex.kind}`}');
  });

  it('drops the grid decoration, the glow focus and the gradient fill', () => {
    expect(discoveryCss).not.toContain('.discovery-panel::before');
    expect(discoveryCss).not.toMatch(/linear-gradient\(90deg, #/);
    expect(discoveryCss).not.toContain('box-shadow: 0 0 0 3px');
    expect(discoveryCss).toContain('.discovery-example:focus-visible');
    expect(discoveryCss).toMatch(/\.discovery-example \{[^}]*min-height: 2\.25rem;/);
  });
});
