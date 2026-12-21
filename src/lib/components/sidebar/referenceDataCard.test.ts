import { describe, expect, it } from 'vitest';
import { IDLE_ACTIVITY, type ReferenceActivity } from './referenceActivity';
import { REFERENCE_PRIVACY_NOTE, detailsShouldOpen, referenceDataCardStatus, type ReferenceDataCardInput } from './referenceDataCard';
import type { CatalogModel } from '../../utils/referenceCatalogModel';

function model(over: { missing?: number; updates?: number; unknown?: boolean; active?: boolean; activity?: string } = {}): CatalogModel {
  const missing = over.missing ?? 0;
  return {
    counts: { missing, updates: over.updates ?? 0 },
    headline: `${9 - missing} of 9 databases ready`,
    activity: over.activity ?? '',
    unknown: over.unknown ?? false,
    active: over.active ?? false,
  } as unknown as CatalogModel;
}

const busy = (over: Partial<ReferenceActivity> = {}): ReferenceActivity => ({
  ...IDLE_ACTIVITY,
  active: true,
  kind: 'download',
  detail: 'Trait studies · 38%',
  ...over,
});

function status(over: Partial<ReferenceDataCardInput> & { catalog: CatalogModel }) {
  return referenceDataCardStatus({ activity: IDLE_ACTIVITY, checking: false, attention: false, checkIssue: false, ...over });
}

describe('referenceDataCardStatus', () => {
  it('says "All set" with no action when everything is here', () => {
    const result = status({ catalog: model() });
    expect(result.title).toBe('All set');
    expect(result.tone).toBe('ok');
    expect(result.action).toBeNull();
  });

  it('uses the one catalog headline and offers a single "Download missing" action', () => {
    const result = status({ catalog: model({ missing: 5 }) });
    expect(result.title).toBe('4 of 9 databases ready');
    expect(result.action).toEqual({ kind: 'download', label: 'Download missing' });
    expect(result.sub).toContain('fewer matches');
    expect(result.sub).toContain('5 databases are still missing');
    expect(status({ catalog: model({ missing: 1 }) }).sub).toContain('1 database is still missing');
  });

  it('says the progress in words so no segmented bar has to be decoded', () => {
    expect(status({ catalog: model() }).sub).toBe('All 9 databases are ready on this computer.');
    expect(REFERENCE_PRIVACY_NOTE).toMatch(/public files/);
    expect(REFERENCE_PRIVACY_NOTE).not.toMatch(/never leaves/);
  });

  it('offers an update action only when nothing is missing', () => {
    expect(status({ catalog: model({ updates: 1 }) }).action).toEqual({ kind: 'update', label: 'Update' });
    expect(status({ catalog: model({ updates: 3 }) }).title).toBe('3 updates available');
    expect(status({ catalog: model({ updates: 3 }) }).action?.label).toBe('Update all');
    expect(status({ catalog: model({ missing: 2, updates: 3 }) }).action?.kind).toBe('download');
  });

  it('shows what is happening while a run is active and offers no second action', () => {
    const download = status({ catalog: model({ missing: 5, active: true }), activity: busy() });
    expect(download.title).toBe('Downloading…');
    expect(download.sub).toBe('Trait studies · 38%');
    expect(download.tone).toBe('busy');
    expect(download.action).toBeNull();
    expect(status({ catalog: model({ active: true }), activity: busy({ kind: 'update' }) }).title).toBe('Updating…');
    expect(status({ catalog: model({ active: true }), activity: busy({ kind: 'indexing' }) }).title).toBe('Getting files ready…');
  });

  it('falls back to the model phrase when the activity has no detail', () => {
    const result = status({ catalog: model({ active: true, activity: '3 downloading · 2 waiting' }), activity: IDLE_ACTIVITY });
    expect(result.title).toBe('Downloading…');
    expect(result.sub).toBe('3 downloading · 2 waiting');
  });

  it('says "Needs attention" and keeps a way to retry the missing files', () => {
    const result = status({ catalog: model({ missing: 2 }), attention: true });
    expect(result.title).toBe('Needs attention');
    expect(result.tone).toBe('attention');
    expect(result.action?.label).toBe('Download missing');
  });

  it('stays calm while the first read of the local files is not done', () => {
    const result = status({ catalog: model({ unknown: true, missing: 9 }) });
    expect(result.title).toBe('Checking…');
    expect(result.action).toBeNull();
  });

  it('mentions an unfinished update check without calling the data bad', () => {
    const result = status({ catalog: model(), checkIssue: true });
    expect(result.title).toBe('All set');
    expect(result.sub).toContain('did not finish');
    expect(status({ catalog: model(), checking: true }).sub).toBe('Checking for updates…');
  });

  it('uses plain words, with no counts of files, sizes, versions or technical names', () => {
    const texts = [
      status({ catalog: model() }),
      status({ catalog: model({ missing: 5 }) }),
      status({ catalog: model({ updates: 2 }) }),
      status({ catalog: model({ active: true }), activity: busy({ kind: 'indexing', detail: '' }) }),
    ].flatMap((item) => [item.title, item.sub]);
    for (const text of texts) expect(text).not.toMatch(/ClinVar|GWAS|dbSNP|MB\b|GB\b|v\d+\.\d+|https?:/);
  });
});

describe('detailsShouldOpen', () => {
  it('opens only for a foreground run, not for quiet automatic upkeep, a standing failure or an idle state', () => {
    expect(detailsShouldOpen({ transferring: true, quietUpkeep: false })).toBe(true);
    expect(detailsShouldOpen({ transferring: true, quietUpkeep: true })).toBe(false);
    expect(detailsShouldOpen({ transferring: false, quietUpkeep: false })).toBe(false);
  });
});
