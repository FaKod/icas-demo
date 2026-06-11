// Simulation stepping & resolution application (see development.md §3, §9).
// Pure functions over SimState keep the sim deterministic and replayable.
import type {
  Aircraft,
  Conflict,
  LogEntry,
  Position,
  ResolutionOption,
  Scenario,
  Separation,
  Trajectory,
} from '../domain/types';
import { advanceAircraft, predictTrajectory } from '../domain/trajectory';
import { detectConflicts } from '../domain/conflict';
import { makeEntry } from './eventLog';

/** Number of past positions kept per aircraft for the radar "history dots". */
export const MAX_TRAIL = 6;

export interface SimState {
  scenarioId: string;
  timeSec: number;
  aircraft: Aircraft[];
  trajectories: Map<string, Trajectory>;
  conflicts: Conflict[];
  minima: Separation;
  /** Recent past positions per aircraft id (oldest first), for history dots. */
  trails: Map<string, Position[]>;
}

/** Appends each aircraft's current position to its trail, capped at MAX_TRAIL. */
function appendTrails(
  prev: Map<string, Position[]>,
  aircraft: Aircraft[],
): Map<string, Position[]> {
  const next = new Map<string, Position[]>();
  for (const a of aircraft) {
    const old = prev.get(a.id) ?? [];
    next.set(a.id, [...old, a.position].slice(-MAX_TRAIL));
  }
  return next;
}

export interface StepResult {
  state: SimState;
  events: LogEntry[];
}

export function computeTrajectories(aircraft: Aircraft[]): Map<string, Trajectory> {
  const m = new Map<string, Trajectory>();
  for (const a of aircraft) {
    if (a.active) m.set(a.id, predictTrajectory(a));
  }
  return m;
}

/**
 * Diffs previous vs. next conflicts, emitting `conflict_detected` for newly
 * appeared pairs and `conflict_resolved` for pairs that disappeared. Only
 * previously-active conflicts are considered "present" (matches prior behaviour).
 */
export function diffConflictEvents(
  prevConflicts: Conflict[],
  nextConflicts: Conflict[],
  timeSec: number,
): LogEntry[] {
  const events: LogEntry[] = [];
  const prevIds = new Set(
    prevConflicts.filter((c) => c.status === 'active').map((c) => c.id),
  );
  const nextIds = new Set(nextConflicts.map((c) => c.id));

  for (const c of nextConflicts) {
    if (!prevIds.has(c.id)) {
      events.push(
        makeEntry(timeSec, 'conflict_detected', `Konflikt erkannt: ${c.aircraftA} / ${c.aircraftB}`, {
          conflictId: c.id,
        }),
      );
    }
  }
  for (const id of prevIds) {
    if (!nextIds.has(id)) {
      events.push(
        makeEntry(timeSec, 'conflict_resolved', `Konflikt aufgelöst: ${id}`, { conflictId: id }),
      );
    }
  }
  return events;
}

/** Builds the initial simulation state from a scenario. */
export function initSimState(scenario: Scenario): StepResult {
  const aircraft = scenario.aircraft.map((a) => ({ ...a }));
  const trajectories = computeTrajectories(aircraft);
  const conflicts = detectConflicts(aircraft, trajectories, scenario.separationMinima, 0);

  const events: LogEntry[] = aircraft.map((a) =>
    makeEntry(0, 'flight_started', `Flug ${a.callsign} gestartet`, { id: a.id }),
  );
  for (const c of conflicts) {
    events.push(
      makeEntry(0, 'conflict_detected', `Konflikt erkannt: ${c.aircraftA} / ${c.aircraftB}`, {
        conflictId: c.id,
      }),
    );
  }

  return {
    state: {
      scenarioId: scenario.id,
      timeSec: 0,
      aircraft,
      trajectories,
      conflicts,
      minima: scenario.separationMinima,
      trails: new Map(aircraft.map((a) => [a.id, [a.position]])),
    },
    events,
  };
}

/** Advances the simulation by `dtSec` seconds, returning new state + log events. */
export function stepSimulation(state: SimState, dtSec: number): StepResult {
  const timeSec = state.timeSec + dtSec;
  const events: LogEntry[] = [];

  const aircraft = state.aircraft.map((a) => {
    if (!a.active) return a;
    const next = advanceAircraft(a, dtSec);
    if (a.active && !next.active) {
      events.push(
        makeEntry(timeSec, 'flight_ended', `Flug ${a.callsign} beendet`, { id: a.id }),
      );
    }
    return next;
  });

  const trajectories = computeTrajectories(aircraft);
  const conflicts = detectConflicts(aircraft, trajectories, state.minima, timeSec);

  // Diff against previous conflicts to log detections and resolutions.
  events.push(...diffConflictEvents(state.conflicts, conflicts, timeSec));

  // Record the pre-step positions as history before they advance.
  const trails = appendTrails(state.trails, state.aircraft);

  return {
    state: { ...state, timeSec, aircraft, trajectories, conflicts, trails },
    events,
  };
}

/**
 * Replaces the aircraft list with a fresh snapshot (e.g. from a live feed)
 * WITHOUT advancing simulation time. Emits `flight_started` for newly appeared
 * ids, `flight_ended` for vanished ids, and conflict detected/resolved diffs.
 */
export function refreshAircraft(state: SimState, nextAircraft: Aircraft[]): StepResult {
  const events: LogEntry[] = [];
  const prevIds = new Set(state.aircraft.map((a) => a.id));
  const nextIds = new Set(nextAircraft.map((a) => a.id));

  for (const a of nextAircraft) {
    if (!prevIds.has(a.id)) {
      events.push(
        makeEntry(state.timeSec, 'flight_started', `Flug ${a.callsign} gestartet`, { id: a.id }),
      );
    }
  }
  for (const a of state.aircraft) {
    if (!nextIds.has(a.id)) {
      events.push(
        makeEntry(state.timeSec, 'flight_ended', `Flug ${a.callsign} beendet`, { id: a.id }),
      );
    }
  }

  const trajectories = computeTrajectories(nextAircraft);
  const conflicts = detectConflicts(nextAircraft, trajectories, state.minima, state.timeSec);
  events.push(...diffConflictEvents(state.conflicts, conflicts, state.timeSec));

  // Carry the previous positions into history before swapping in the fresh poll.
  const trails = appendTrails(state.trails, state.aircraft);

  return {
    state: { ...state, aircraft: nextAircraft, trajectories, conflicts, trails },
    events,
  };
}

/** Applies a chosen resolution option to the target aircraft. */
export function applyResolution(
  state: SimState,
  option: ResolutionOption,
): StepResult {
  const aircraft = state.aircraft.map((a) => {
    if (a.id !== option.targetAircraft) return a;
    const updated: Aircraft = { ...a };
    if (option.change.headingDeg !== undefined) {
      updated.headingDeg = option.change.headingDeg;
      updated.route = []; // hold the new vector
      updated.routeIndex = 0;
    }
    if (option.change.altitudeFt !== undefined) {
      updated.position = { ...a.position, altitudeFt: option.change.altitudeFt };
      updated.route = a.route.map((wp) => ({ ...wp, altitudeFt: option.change.altitudeFt! }));
    }
    if (option.change.speedKt !== undefined) {
      updated.groundSpeedKt = option.change.speedKt;
    }
    return updated;
  });

  const trajectories = computeTrajectories(aircraft);
  const conflicts = detectConflicts(aircraft, trajectories, state.minima, state.timeSec);

  const events: LogEntry[] = [
    makeEntry(state.timeSec, 'conflict_resolved', `Lösung übernommen: ${option.label}`, {
      conflictId: option.conflictId,
      optionId: option.id,
    }),
  ];

  return {
    state: { ...state, aircraft, trajectories, conflicts },
    events,
  };
}
