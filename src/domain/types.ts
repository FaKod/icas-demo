// Core domain entities — framework-independent (see development.md §4).

export interface Position {
  lat: number;
  lon: number;
  altitudeFt: number;
}

export interface Waypoint extends Position {
  /** Optional planned ground speed (kt) from this waypoint onward. */
  speedKt?: number;
  /** Optional fix name, shown in the data block as the lateral clearance. */
  name?: string;
}

export interface Aircraft {
  id: string;
  callsign: string;
  position: Position;
  /** Ground speed in knots. */
  groundSpeedKt: number;
  /** Heading in degrees (0–360, 0 = North). */
  headingDeg: number;
  /** Planned route as a list of waypoints. */
  route: Waypoint[];
  /** Index of the next waypoint the aircraft is flying toward. */
  routeIndex: number;
  /** False once the aircraft has flown its full route (flight ended). */
  active: boolean;
}

export interface TrajectoryPoint {
  /** Seconds from "now" (relative to the prediction start). */
  timeSec: number;
  position: Position;
}

export interface Trajectory {
  aircraftId: string;
  points: TrajectoryPoint[];
}

export interface Separation {
  horizontalNm: number;
  verticalFt: number;
}

export type ConflictStatus = 'active' | 'resolved' | 'cleared';

export interface Conflict {
  id: string;
  aircraftA: string;
  aircraftB: string;
  /** Separation right now. */
  currentSeparation: Separation;
  /** Smallest separation predicted within the look-ahead horizon. */
  predictedMinSeparation: Separation;
  /** Seconds until the loss-of-separation point (relative to now). */
  timeToConflictSec: number;
  /** Absolute simulation time (sec) of the predicted conflict. */
  conflictTimeSec: number;
  /** Predicted location of the conflict. */
  conflictLocation: Position;
  status: ConflictStatus;
}

export type ResolutionType = 'heading' | 'altitude' | 'speed';

export interface ResolutionChange {
  headingDeg?: number;
  altitudeFt?: number;
  speedKt?: number;
}

export interface ResolutionOption {
  id: string;
  conflictId: string;
  type: ResolutionType;
  /** Aircraft that would execute the maneuver. */
  targetAircraft: string;
  change: ResolutionChange;
  /** Human-readable summary, e.g. "Turn DLH123 right 20°". */
  label: string;
  resultingTrajectory: Trajectory;
  /** Min separation achieved with this option applied. */
  resultingMinSeparation: Separation;
  /** True if this option clears the conflict (meets both minima). */
  resolvesConflict: boolean;
}

export type LogEventType =
  | 'flight_started'
  | 'conflict_detected'
  | 'resolution_proposed'
  | 'conflict_resolved'
  | 'flight_ended';

export interface LogEntry {
  /** Absolute simulation time (sec). */
  timeSec: number;
  type: LogEventType;
  message: string;
  payload?: Record<string, unknown>;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  aircraft: Aircraft[];
  /** Separation minima for this scenario. */
  separationMinima: Separation;
}

/** Default ICAO-style separation minima (see development.md §5). */
export const DEFAULT_MINIMA: Separation = {
  horizontalNm: 5,
  verticalFt: 1000,
};

/** Look-ahead horizon for trajectory prediction (20 minutes). */
export const PREDICTION_HORIZON_SEC = 20 * 60;

/** Sampling step for prediction & conflict scanning. */
export const PREDICTION_STEP_SEC = 10;
