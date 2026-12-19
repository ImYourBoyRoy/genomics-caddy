import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const chooser = read('./ProfileChooser.svelte');
const css = read('../../styles/components/profile-chooser.css');
const page = read('../../../routes/+page.svelte');
const bootstrap = read('../../utils/pageBootstrap.ts');
const settings = read('../settings/SettingsDialog.svelte');
const setting = read('../settings/StartupProfileSetting.svelte');
const sidebar = read('../sidebar/Sidebar.svelte');
const phases = read('../common/bootstrap/bootstrapPhases.ts');

describe('profile chooser (start-up, two or more profiles)', () => {
  it('asks the question in plain words and offers remember and Open', () => {
    expect(chooser).toContain('Whose results do you want to open?');
    expect(chooser).toContain('Remember my choice and open it next time');
    expect(chooser).toMatch(/type="submit"[^>]*>\s*Open\s*<\/button>/);
    expect(chooser).toContain('Nothing is calculated until you press Open.');
  });

  it('is one labelled radio group with a row per profile showing name, sex and imported date', () => {
    expect(chooser).toContain('role="radiogroup"');
    expect(chooser).toContain('aria-labelledby="profile-chooser-title"');
    expect(chooser).toContain('type="radio"');
    expect(chooser).toContain('{sample.name}');
    expect(chooser).toContain('sexLabel(sample)');
    expect(chooser).toContain('formatImportedOn(sample.imported_at)');
    // Symbols are decoration; the text label carries the meaning.
    expect(chooser).toMatch(/profile-chooser-symbol" aria-hidden="true"/);
  });

  it('is keyboard friendly and has no timers', () => {
    expect(chooser).toContain('radios[0]?.focus()');
    expect(chooser).toContain("event.key !== 'Enter'");
    expect(chooser.match(/onkeydown=\{onKeydown\}/g)).toHaveLength(2);
    expect(chooser).toContain('onsubmit={onSubmit}');
    expect(chooser).not.toMatch(/setTimeout|setInterval|requestAnimationFrame/);
  });

  it('reports the choice and leaves storing the id to the page', () => {
    expect(chooser).toContain('onOpen(selected, remember)');
    expect(chooser).not.toContain('localStorage');
    expect(chooser).not.toContain('rememberProfileId');
  });

  it('uses only design tokens and theme variables, with no decoration and nothing under 14px', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/rgba?\(/);
    expect(css).not.toMatch(/gradient/);
    const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((match) => match[1].trim());
    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) expect(size).toMatch(/^var\(--ds-fs-(small|body|card-title|heading|lead)\)$/);
    expect(css).toContain('.profile-chooser-radio:focus-visible + .profile-chooser-body');
    // The chosen row is marked by a dot and a border, not by colour alone.
    expect(css).toContain('.profile-chooser-radio:checked + .profile-chooser-body .profile-chooser-mark');
  });
});

describe('start-up wiring', () => {
  it('shows the chooser only before a profile is open, and opening it goes through selectSample', () => {
    expect(page).toContain('let showProfileChooser = $derived(choosingProfile && selectedSample === null && samples.length > 0);');
    expect(page).toContain('<ProfileChooser {samples} {profileSexOverrides} onOpen={openChosenProfile} />');
    expect(page).toContain('if (remember) rememberProfileId(sample.id);');
    expect(page).toMatch(/async function selectSample\(sample: GenomeSample\): Promise<void> \{\s*choosingProfile = false;/);
    expect(page).toContain('if (decision.kind === "open") void selectSample(decision.sample);');
    expect(page).toContain('choosingProfile = decision.kind === "choose";');
  });

  it('does not wait for a report before the interface shows', () => {
    const bootstrapCall = page.slice(page.indexOf('await runPageBootstrap({'), page.indexOf('choosingProfile = decision.kind'));
    expect(bootstrapCall.length).toBeGreaterThan(100);
    expect(bootstrapCall).not.toContain('warmReport');
    expect(bootstrap).not.toContain('warmReport');
    expect(bootstrap).not.toContain('samples[0]');
    // The old order built the report inside startup; the checklist no longer has a report step.
    expect(phases).not.toContain('Scan markers & build report');
    // The unknown-sex question still waits for a report: selectSample asks only after the build finished.
    expect(page).toMatch(/await runTriggerReport\(\{[\s\S]*?\}\);\s*maybeOfferUnknownSexSelection\(sample, generatedReport != null\);/);
  });

  it('clears the remembered choice when that profile is deleted', () => {
    expect(page).toContain('forgetRememberedProfileIf(sampleId);');
  });

  it('puts "Open at start" on the General settings page with a plain note', () => {
    expect(settings).toContain('<h3 id="settings-startup">Open at start</h3>');
    expect(settings).toContain('<StartupProfileSetting {samples} />');
    expect(settings.indexOf('settings-startup')).toBeLessThan(settings.indexOf("section === 'data'"));
    expect(setting).toContain('Ask me each time');
    expect(setting).toContain('Always open {sample.name}');
    expect(setting).toContain('This only matters when you have more than one profile.');
    expect(setting).toContain('forgetRememberedProfile();');
    expect(sidebar).toMatch(/<SettingsDialog[\s\S]*?\{samples\}[\s\S]*?\/>/);
  });
});
