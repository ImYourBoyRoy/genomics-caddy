// ./src/lib/components/common/setupSteps.ts
/*
Purpose: Which first-run step a person is on. One step is open at a time: the coordinate map (required), the reference
databases (recommended, can be skipped or left running), then adding DNA. The order matches the import gate in AGENTS.md.
*/

export type SetupStepId = 'map' | 'databases' | 'import';
export type SetupStepState = 'done' | 'current' | 'later' | 'skipped' | 'running';

export interface SetupFacts {
  mapReady: boolean;
  /** Every reference database is ready. */
  databasesReady: boolean;
  /** Something is downloading or indexing right now. */
  databasesRunning: boolean;
  /** The person chose to go on without waiting for the databases. */
  movedOn: boolean;
}

export function setupSteps(facts: SetupFacts): Record<SetupStepId, SetupStepState> {
  const databasesOpen = !facts.databasesReady && !facts.movedOn;
  return {
    map: facts.mapReady ? 'done' : 'current',
    databases: facts.databasesReady
      ? 'done'
      : !facts.mapReady
        ? 'later'
        : databasesOpen
          ? 'current'
          : facts.databasesRunning
            ? 'running'
            : 'skipped',
    import: facts.mapReady && !databasesOpen ? 'current' : 'later',
  };
}

export const SETUP_STATE_LABEL: Record<SetupStepState, string> = {
  done: 'Done',
  current: 'Do this now',
  later: 'Next',
  skipped: 'Skipped for now',
  running: 'Still running',
};
