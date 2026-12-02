import { describe, expect, it } from 'vitest';
import { classifyUpdateError } from './updateErrors';

describe('update error classification', () => {
  it('tells offline from nothing-published from a refused request', () => {
    expect(classifyUpdateError('error sending request for url (https://github.com/x/latest.json)', 'app').kind).toBe('offline');
    expect(classifyUpdateError(new Error('Could not fetch a valid release JSON from the remote'), 'app').kind).toBe('not_published');
    expect(classifyUpdateError('GitHub returned HTTP 404 for a pack update file.', 'packs').kind).toBe('not_published');
    expect(classifyUpdateError('HTTP 403 rate limit exceeded', 'databases').kind).toBe('blocked');
    expect(classifyUpdateError('Update check timed out', 'app').kind).toBe('timeout');
    expect(classifyUpdateError('upstream returned 503 Service Unavailable', 'databases').kind).toBe('server');
  });

  it('says a rejected or tampered download was not applied', () => {
    const error = classifyUpdateError('marker-pack bundle failed signature check: invalid signature', 'packs');
    expect(error.kind).toBe('signature');
    expect(error.message).toContain('was not applied');
    expect(error.message).toContain('Your current marker packs keep working');
  });

  it('always reassures that existing data is untouched, names the subject, and keeps technical detail separate', () => {
    for (const subject of ['app', 'packs', 'databases'] as const) {
      const error = classifyUpdateError('something odd happened', subject);
      expect(error.kind).toBe('unknown');
      expect(error.message).toMatch(/keep(s)? working/);
      expect(error.retryable).toBe(true);
    }
    expect(classifyUpdateError('error sending request', 'databases').message).toContain('database updates');
  });

  it('strips signed-URL query strings and long text from the detail', () => {
    const detail = classifyUpdateError(`error sending request for url (https://objects.example/file?sig=SECRET&jwt=TOKEN) ${'x'.repeat(500)}`, 'app').detail;
    expect(detail).not.toContain('SECRET');
    expect(detail).not.toContain('TOKEN');
    expect(detail.length).toBeLessThanOrEqual(240);
  });

  it('handles non-string errors without throwing', () => {
    expect(classifyUpdateError({ code: 'EAI_AGAIN' }, 'app').kind).toBe('offline');
    expect(classifyUpdateError({ weird: true }, 'app').kind).toBe('unknown');
    expect(classifyUpdateError(undefined, 'packs').kind).toBe('unknown');
  });

  it('does not call a missing pack release a connection problem', () => {
    const error = classifyUpdateError('GitHub returned HTTP 404 for a pack update file.', 'packs');
    expect(error.retryable).toBe(false);
    expect(error.message).toContain('No marker-pack update has been published yet');
  });
});
