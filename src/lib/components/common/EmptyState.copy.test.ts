import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./EmptyState.svelte', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../../styles/components/empty-state.css', import.meta.url), 'utf8');
const page = readFileSync(new URL('../../../routes/+page.svelte', import.meta.url), 'utf8');

describe('first-run setup guide', () => {
  it('walks through the coordinate map, the databases and the DNA file, in the order the import gate needs', () => {
    const map = source.indexOf("{ id: 'map', title: 'Install the coordinate map' }");
    const databases = source.indexOf("{ id: 'databases', title: 'Get the research databases' }");
    const dna = source.indexOf("{ id: 'import', title: 'Add your DNA file' }");
    expect(map).toBeGreaterThan(-1);
    expect(databases).toBeGreaterThan(map);
    expect(dna).toBeGreaterThan(databases);
    expect(source).toContain("aria-current={state === 'current' ? 'step' : undefined}");
  });

  it('hosts the import form only in the last step and never points at a sidebar that may be hidden', () => {
    expect(source).toContain("{:else if step.id === 'import' && state === 'current'}");
    expect(source).toContain('{@render importForm()}');
    expect(page).toContain('{#snippet importForm()}');
    expect(source).not.toMatch(/left (?:sidebar|bar)/i);
  });

  it('takes its database wording, counts and button from the shared guide instead of counting again', () => {
    expect(source).toContain('databasesGuide(databases, activity)');
    expect(source).toContain('onGuideAction(action.id)');
    expect(source).not.toContain('update_available');
  });

  it('shows real progress in place, lets people go on, and never invents a percentage', () => {
    expect(source).toContain('activity.percent ?? -1');
    expect(source).toContain('Add my DNA while this runs');
    expect(source).toContain('Skip for now');
  });

  it('keeps its styles in the static sheet for the first WebKit paint, with tokens only', () => {
    expect(source).toContain("import '#lib/styles/components/empty-state.css'");
    expect(source).not.toContain('<style>');
    expect(styles).toContain('width: min(100%, 46rem);');
    expect(styles).toContain('box-sizing: border-box;');
    expect(styles).toContain('var(--focus-ring)');
    expect(styles).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});
