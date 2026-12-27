import { describe, expect, it } from 'vitest';
import { setupSteps } from './setupSteps';

const start = { mapReady: false, databasesReady: false, databasesRunning: false, movedOn: false };

describe('setupSteps', () => {
  it('opens one step at a time and never the import before the coordinate map', () => {
    for (const mapReady of [true, false]) for (const databasesReady of [true, false]) for (const databasesRunning of [true, false]) for (const movedOn of [true, false]) {
      const steps = setupSteps({ mapReady, databasesReady, databasesRunning, movedOn });
      expect(Object.values(steps).filter((state) => state === 'current')).toHaveLength(1);
      if (!mapReady) expect(steps.import).toBe('later');
    }
  });

  it('lets people skip the databases or go on while they download', () => {
    const ready = { ...start, mapReady: true };
    expect(setupSteps(ready)).toEqual({ map: 'done', databases: 'current', import: 'later' });
    expect(setupSteps({ ...ready, movedOn: true })).toEqual({ map: 'done', databases: 'skipped', import: 'current' });
    expect(setupSteps({ ...ready, movedOn: true, databasesRunning: true }).databases).toBe('running');
    expect(setupSteps({ ...ready, databasesReady: true })).toEqual({ map: 'done', databases: 'done', import: 'current' });
  });
});
