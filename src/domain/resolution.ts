// Resolution option generation (see development.md §7.3).
// For each maneuver type we generate candidates, re-predict the target's
// trajectory, and re-check separation against the other aircraft.
import type {
  Aircraft,
  Conflict,
  ResolutionOption,
  ResolutionType,
  Separation,
  Trajectory,
} from './types';
import { predictTrajectory } from './trajectory';
import { haversineNm, verticalFt } from './geo';

interface Candidate {
  type: ResolutionType;
  apply: (a: Aircraft) => Aircraft;
  label: (callsign: string) => string;
}

// Maneuver increments (demo defaults — see development.md §12).
const HEADING_DELTAS = [-30, -20, -10, 10, 20, 30];
const ALTITUDE_DELTAS = [-2000, -1000, 1000, 2000];
const SPEED_DELTAS = [-40, -20, 20, 40];

/**
 * Strips the route so the aircraft holds the maneuvered vector instead of
 * immediately turning back toward its next waypoint. Keeps the demo legible.
 */
function holdVector(a: Aircraft): Aircraft {
  return { ...a, route: [], routeIndex: 0 };
}

function buildCandidates(): Candidate[] {
  const candidates: Candidate[] = [];

  for (const d of HEADING_DELTAS) {
    candidates.push({
      type: 'heading',
      apply: (a) =>
        holdVector({ ...a, headingDeg: (a.headingDeg + d + 360) % 360 }),
      label: (cs) => `${cs}: Kurs ${d > 0 ? 'rechts' : 'links'} ${Math.abs(d)}°`,
    });
  }

  for (const d of ALTITUDE_DELTAS) {
    candidates.push({
      type: 'altitude',
      apply: (a) => {
        const target = { ...a.position, altitudeFt: a.position.altitudeFt + d };
        // Re-target the rest of the route to the new altitude.
        const route = a.route.map((wp) => ({ ...wp, altitudeFt: target.altitudeFt }));
        return { ...a, position: target, route };
      },
      label: (cs) => `${cs}: Höhe ${d > 0 ? '+' : ''}${d} ft`,
    });
  }

  for (const d of SPEED_DELTAS) {
    candidates.push({
      type: 'speed',
      apply: (a) => ({
        ...a,
        groundSpeedKt: Math.max(120, a.groundSpeedKt + d),
      }),
      label: (cs) => `${cs}: Speed ${d > 0 ? '+' : ''}${d} kt`,
    });
  }

  return candidates;
}

function minSeparation(trajA: Trajectory, trajB: Trajectory): Separation {
  const n = Math.min(trajA.points.length, trajB.points.length);
  let best: Separation = { horizontalNm: Infinity, verticalFt: Infinity };
  for (let i = 0; i < n; i++) {
    const h = haversineNm(trajA.points[i].position, trajB.points[i].position);
    if (h < best.horizontalNm) {
      best = { horizontalNm: h, verticalFt: verticalFt(trajA.points[i].position, trajB.points[i].position) };
    }
  }
  return best;
}

/**
 * Generates resolution options for a conflict by maneuvering the first
 * aircraft (aircraftA). Options that clear the conflict are returned first,
 * each sorted by least intervention.
 */
export function generateResolutions(
  conflict: Conflict,
  aircraftById: Map<string, Aircraft>,
  minima: Separation,
): ResolutionOption[] {
  const target = aircraftById.get(conflict.aircraftA);
  const other = aircraftById.get(conflict.aircraftB);
  if (!target || !other) return [];

  const otherTraj = predictTrajectory(other);
  const options: ResolutionOption[] = [];
  let n = 0;

  for (const candidate of buildCandidates()) {
    const maneuvered = candidate.apply(target);
    const traj = predictTrajectory(maneuvered);
    const sep = minSeparation(traj, otherTraj);
    const resolves =
      sep.horizontalNm >= minima.horizontalNm ||
      sep.verticalFt >= minima.verticalFt;

    options.push({
      id: `${conflict.id}__opt${n++}`,
      conflictId: conflict.id,
      type: candidate.type,
      targetAircraft: target.id,
      change: maneuveredChange(maneuvered, candidate.type),
      label: candidate.label(target.callsign),
      resultingTrajectory: traj,
      resultingMinSeparation: sep,
      resolvesConflict: resolves,
    });
  }

  // Resolving options first, then by greatest resulting separation.
  options.sort((a, b) => {
    if (a.resolvesConflict !== b.resolvesConflict) {
      return a.resolvesConflict ? -1 : 1;
    }
    return b.resultingMinSeparation.horizontalNm - a.resultingMinSeparation.horizontalNm;
  });

  return options;
}

function maneuveredChange(after: Aircraft, type: ResolutionType) {
  switch (type) {
    case 'heading':
      return { headingDeg: after.headingDeg };
    case 'altitude':
      return { altitudeFt: after.position.altitudeFt };
    case 'speed':
      return { speedKt: after.groundSpeedKt };
    default:
      return {};
  }
}
