// Pairwise conflict detection against separation minima (see development.md §7.2).
import type {
  Aircraft,
  Conflict,
  Separation,
  Trajectory,
} from './types';
import { haversineNm, verticalFt } from './geo';

function isLoss(sep: Separation, minima: Separation): boolean {
  return (
    sep.horizontalNm < minima.horizontalNm &&
    sep.verticalFt < minima.verticalFt
  );
}

/**
 * Scans two synchronized trajectories and returns a Conflict if the pair ever
 * breaches both minima within the horizon, else null. `nowSec` is the absolute
 * simulation time the trajectories start from.
 */
export function detectPairConflict(
  a: Aircraft,
  b: Aircraft,
  trajA: Trajectory,
  trajB: Trajectory,
  minima: Separation,
  nowSec: number,
): Conflict | null {
  const n = Math.min(trajA.points.length, trajB.points.length);
  if (n === 0) return null;

  const currentSeparation: Separation = {
    horizontalNm: haversineNm(trajA.points[0].position, trajB.points[0].position),
    verticalFt: verticalFt(trajA.points[0].position, trajB.points[0].position),
  };

  let minSep: Separation = { ...currentSeparation };
  let firstLossIndex = -1;

  for (let i = 0; i < n; i++) {
    const pa = trajA.points[i].position;
    const pb = trajB.points[i].position;
    const sep: Separation = {
      horizontalNm: haversineNm(pa, pb),
      verticalFt: verticalFt(pa, pb),
    };

    // Track the closest approach (by horizontal distance).
    if (sep.horizontalNm < minSep.horizontalNm) minSep = sep;

    if (firstLossIndex === -1 && isLoss(sep, minima)) {
      firstLossIndex = i;
    }
  }

  if (firstLossIndex === -1) return null;

  const lossPoint = trajA.points[firstLossIndex];
  const idA = a.id < b.id ? a.id : b.id;
  const idB = a.id < b.id ? b.id : a.id;

  return {
    id: `${idA}__${idB}`,
    aircraftA: idA,
    aircraftB: idB,
    currentSeparation,
    predictedMinSeparation: minSep,
    timeToConflictSec: lossPoint.timeSec,
    conflictTimeSec: nowSec + lossPoint.timeSec,
    conflictLocation: lossPoint.position,
    status: 'active',
  };
}

/**
 * Detects all conflicts among the given aircraft using their trajectories.
 * O(n²) over aircraft — fine for demo scale.
 */
export function detectConflicts(
  aircraft: Aircraft[],
  trajectories: Map<string, Trajectory>,
  minima: Separation,
  nowSec: number,
): Conflict[] {
  const conflicts: Conflict[] = [];
  const active = aircraft.filter((a) => a.active);

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      const trajA = trajectories.get(a.id);
      const trajB = trajectories.get(b.id);
      if (!trajA || !trajB) continue;

      const conflict = detectPairConflict(a, b, trajA, trajB, minima, nowSec);
      if (conflict) conflicts.push(conflict);
    }
  }

  return conflicts;
}
