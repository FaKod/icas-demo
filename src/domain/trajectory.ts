// Aircraft movement & trajectory prediction (see development.md §7.1).
// advanceAircraft is the single source of truth for motion — both the live
// simulation tick and the prediction reuse it, so prognosis matches reality.
import type { Aircraft, Trajectory, TrajectoryPoint } from './types';
import { PREDICTION_HORIZON_SEC, PREDICTION_STEP_SEC } from './types';
import { bearingDeg, destinationPoint, ktToNm, haversineNm } from './geo';

/** Vertical rate used when transitioning to a waypoint's altitude (ft/sec ≈ 1800 ft/min). */
const VERTICAL_RATE_FT_SEC = 30;

function moveAltitude(current: number, target: number, dtSec: number): number {
  const maxStep = VERTICAL_RATE_FT_SEC * dtSec;
  const delta = target - current;
  if (Math.abs(delta) <= maxStep) return target;
  return current + Math.sign(delta) * maxStep;
}

/**
 * Pure function: returns a new Aircraft state advanced by `dtSec` seconds along
 * its route. When the route is exhausted the aircraft flies straight ahead and
 * is marked inactive.
 */
export function advanceAircraft(aircraft: Aircraft, dtSec: number): Aircraft {
  let { position, headingDeg, routeIndex, groundSpeedKt } = aircraft;
  let remainingNm = ktToNm(groundSpeedKt, dtSec);

  // No more waypoints: continue straight ahead, flight is done.
  if (routeIndex >= aircraft.route.length) {
    return {
      ...aircraft,
      position: destinationPoint(position, headingDeg, remainingNm),
      active: false,
    };
  }

  let altitude = position.altitudeFt;

  // Consume travel distance, hopping through waypoints as we reach them.
  while (remainingNm > 1e-6 && routeIndex < aircraft.route.length) {
    const target = aircraft.route[routeIndex];
    const targetSpeed = target.speedKt ?? groundSpeedKt;
    const distToWp = haversineNm(position, target);
    headingDeg = bearingDeg(position, target);

    if (distToWp <= remainingNm) {
      // Reach the waypoint and continue toward the next one.
      position = { lat: target.lat, lon: target.lon, altitudeFt: altitude };
      altitude = target.altitudeFt;
      remainingNm -= distToWp;
      routeIndex += 1;
      groundSpeedKt = targetSpeed;
    } else {
      // Partial step toward the waypoint.
      const moved = destinationPoint(position, headingDeg, remainingNm);
      const fraction = remainingNm / distToWp;
      altitude = moveAltitude(altitude, target.altitudeFt, dtSec * fraction);
      position = { ...moved, altitudeFt: altitude };
      groundSpeedKt = targetSpeed;
      remainingNm = 0;
    }
  }

  const active = routeIndex < aircraft.route.length;
  return {
    ...aircraft,
    position: { ...position, altitudeFt: altitude },
    headingDeg,
    routeIndex,
    groundSpeedKt,
    active,
  };
}

/**
 * Predicts the trajectory of an aircraft over the look-ahead horizon by
 * repeatedly advancing a clone in fixed time steps.
 */
export function predictTrajectory(
  aircraft: Aircraft,
  horizonSec: number = PREDICTION_HORIZON_SEC,
  stepSec: number = PREDICTION_STEP_SEC,
): Trajectory {
  const points: TrajectoryPoint[] = [
    { timeSec: 0, position: aircraft.position },
  ];

  let state = aircraft;
  for (let t = stepSec; t <= horizonSec; t += stepSec) {
    state = advanceAircraft(state, stepSec);
    points.push({ timeSec: t, position: state.position });
  }

  return { aircraftId: aircraft.id, points };
}
