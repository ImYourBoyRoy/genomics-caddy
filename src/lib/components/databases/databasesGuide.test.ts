import { describe, expect, it } from 'vitest';
import type { DatabaseRowView } from '../sidebar/referenceDatabases';
import { IDLE_ACTIVITY } from '../sidebar/referenceActivity';
import { databasesGuide, missingDownloadBytes, type DatabasesView } from './databasesGuide';

function row(id: string, over: Partial<DatabaseRowView> = {}): DatabaseRowView {
  return {
    id, label: id, technical: '', plain: '', state: 'ready', chip: '', tone: 'ok', fileCount: 1, assetsToFetch: [], assetsToUpdate: [],
    hasLocalData: true, sizeText: '', metaText: '', note: '', progress: null, error: null, actions: [], ...over,
  } as DatabaseRowView;
}

function view(rows: DatabaseRowView[], over: Partial<DatabasesView> = {}): DatabasesView {
  return {
    rows, summary: { total: rows.length } as DatabasesView['summary'], missingBytes: null, checking: false, lock: null,
    autoEnabled: true, autoNote: '', notice: '', ...over,
  };
}

const failure = { summary: 'x', details: '' } as unknown as DatabaseRowView['error'];
const missing = row('a', { assetsToFetch: ['a1', 'a2'] });
const stale = row('b', { assetsToUpdate: ['b1'] });

describe('databasesGuide', () => {
  it('gives one next step, most urgent first: fix, download, update, then nothing to do', () => {
    expect(databasesGuide(view([row('c', { error: failure }), missing, stale]), IDLE_ACTIVITY).kind).toBe('fix');
    expect(databasesGuide(view([missing, stale]), IDLE_ACTIVITY).action?.id).toBe('download');
    expect(databasesGuide(view([stale, row('c')]), IDLE_ACTIVITY).action?.id).toBe('update');
    expect(databasesGuide(view([row('c')]), IDLE_ACTIVITY)).toMatchObject({ kind: 'ready', action: { id: 'check' } });
  });

  it('counts databases, not files, and never offers to update or download zero', () => {
    expect(databasesGuide(view([missing]), IDLE_ACTIVITY).action?.label).toBe('Download 1 database');
    const views = [view([row('c', { error: failure })]), view([row('c', { error: failure, assetsToUpdate: ['c1'] })]), view([stale]), view([row('c')])];
    for (const each of views) expect(databasesGuide(each, IDLE_ACTIVITY).action?.label).not.toMatch(/\b0\b/);
  });

  it('retries what actually failed', () => {
    const failed = (over: Partial<DatabaseRowView>) => databasesGuide(view([row('c', { error: failure, ...over })]), IDLE_ACTIVITY).action?.id;
    expect(failed({ assetsToFetch: ['c1'] })).toBe('download');
    expect(failed({ assetsToUpdate: ['c1'] })).toBe('update');
    expect(failed({})).toBe('check');
  });

  it('leaves the size out when it is not known', () => {
    expect(databasesGuide(view([missing]), IDLE_ACTIVITY).body).not.toContain('about');
    expect(databasesGuide(view([missing], { missingBytes: 5_000_000 }), IDLE_ACTIVITY).body).toContain('about');
  });

  it('offers no second button during a run, and says why a locked button is off', () => {
    expect(databasesGuide(view([missing]), { ...IDLE_ACTIVITY, active: true, headline: 'Downloading' })).toMatchObject({ kind: 'working', action: null });
    const locked = databasesGuide(view([missing], { lock: 'importing' as DatabasesView['lock'] }), IDLE_ACTIVITY).action;
    expect(locked?.enabled).toBe(false);
  });

  it('says it is checking until the state is known', () => {
    expect(databasesGuide(null, IDLE_ACTIVITY).kind).toBe('checking');
    expect(databasesGuide(view([missing], { lock: 'status_unknown' }), IDLE_ACTIVITY).kind).toBe('checking');
  });
});

describe('missingDownloadBytes', () => {
  it('returns null instead of a partial total when a file is unknown', () => {
    expect(missingDownloadBytes(null, ['a'])).toBeNull();
    expect(missingDownloadBytes(null, [])).toBeNull();
  });
});
