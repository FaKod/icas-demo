// Derives the iCAS-style data-block fields (see Docs/labels.png) from an aircraft.
//
// The label format is:
//   line 1:  CALLSIGN  APPROACH-TYPE  ATC-SEKTOR
//   line 2:  ALT↑/↓RATE  VERTICAL-CLEARANCE  RUNWAY
//   line 3:  GROUNDSPEED  LATERAL-CLEARANCE
//
// Only some fields exist in the data model. The rest are DERIVED (vertical rate
// from the predicted trajectory, cleared FL from the next waypoint, lateral fix
// from the route) or deterministically SYNTHESIZED (sector, approach type, runway)
// so the full block always renders. Synthesis is a demo aid, not real ATC state.
import type { Aircraft, Trajectory } from './types';
import { FRA_CENTER, sectorFor } from './airspace';
import { haversineNm, ktToNm } from './geo';

export interface DataBlock {
  callsign: string;
  /** Approach type, e.g. 'I' (ILS), or '' when not on approach. */
  approachType: string;
  /** Controlling ATC sector, e.g. 'ND'. */
  sector: string;
  /** Current flight level as a 3-digit string, e.g. '140'. */
  altFL: string;
  /** Vertical-trend arrow: '↑', '↓', or '' when level. */
  vertArrow: string;
  /** Vertical rate in hundreds of ft/min, e.g. '21' (2100 fpm), or '' when level. */
  vertRate: string;
  /** Cleared (vertical) flight level, e.g. '110', or '' when level. */
  clearedFL: string;
  /** Assigned runway, e.g. '25L', or '' when not on approach. */
  runway: string;
  /** Ground speed in tens of knots, e.g. '28' (280 kt). */
  groundSpeed: string;
  /** Lateral clearance / direct-to fix, e.g. 'ROKIL', or '' when unknown. */
  lateralFix: string;
}

/** EDDF arrival runways used for the synthesized runway slot (west config). */
const RUNWAYS = ['25L', '25R', '25C', '07C'];
const ARRIVAL_BELOW_FT = 10000;
const ARRIVAL_RADIUS_NM = 45;
/** Below this rate (ft/min) the aircraft is treated as level — no arrow/rate. */
const LEVEL_THRESHOLD_FPM = 100;

const fl = (ft: number): string => Math.round(ft / 100).toString().padStart(3, '0');

/** Stable non-negative hash of a string (deterministic across runs). */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Vertical rate in ft/min derived from the predicted trajectory: slope of altitude
 * over the first ~60 s. Positive = climb. Returns 0 when no usable prediction.
 *
 * Note: the sim changes altitude proportionally to distance flown toward a
 * waypoint, so the early slope is shallow; `verticalRateFromRoute` is the primary
 * source for scenario traffic and this is the fallback for trajectory-only cases.
 */
export function verticalRateFpm(traj: Trajectory | undefined): number {
  if (!traj || traj.points.length < 2) return 0;
  const p0 = traj.points[0];
  // Use a point ~60 s out for a stable slope, else the last available.
  const p1 =
    traj.points.find((p) => p.timeSec >= 60) ??
    traj.points[traj.points.length - 1];
  if (p1.timeSec <= p0.timeSec) return 0;
  const dFt = p1.position.altitudeFt - p0.position.altitudeFt;
  return (dFt / (p1.timeSec - p0.timeSec)) * 60;
}

/**
 * Average vertical rate (ft/min) implied by the route: the altitude change to the
 * next waypoint spread over the time it takes to reach it at the current ground
 * speed. Positive = climb. Returns 0 when level, stationary, or routeless.
 */
export function verticalRateFromRoute(a: Aircraft): number {
  const wp = a.route[a.routeIndex];
  if (!wp) return 0;
  const dFt = wp.altitudeFt - a.position.altitudeFt;
  if (Math.abs(dFt) < 100 || a.groundSpeedKt < 1e-6) return 0;
  const distNm = haversineNm(a.position, wp);
  if (distNm < 1e-6) return 0;
  const timeMin = (distNm / ktToNm(a.groundSpeedKt, 1)) / 60; // sec → min
  return dFt / timeMin;
}

export function deriveDataBlock(a: Aircraft, traj?: Trajectory): DataBlock {
  const altFt = a.position.altitudeFt;

  // Vertical trend: route intent first (robust), trajectory slope as fallback.
  const rateFpm = verticalRateFromRoute(a) || verticalRateFpm(traj);
  const climbing = rateFpm > LEVEL_THRESHOLD_FPM;
  const descending = rateFpm < -LEVEL_THRESHOLD_FPM;
  const vertArrow = climbing ? '↑' : descending ? '↓' : '';
  const vertRate = vertArrow
    ? Math.round(Math.abs(rateFpm) / 100).toString()
    : '';

  // Cleared FL = the level the aircraft is flying toward (next waypoint altitude),
  // shown only when it differs from the current level.
  const nextWp = a.route[a.routeIndex];
  const clearedFL =
    nextWp && Math.abs(nextWp.altitudeFt - altFt) >= 100 ? fl(nextWp.altitudeFt) : '';

  // Arrival heuristic: low, descending, and near the field.
  const distNm = haversineNm(a.position, FRA_CENTER);
  const isArrival =
    altFt < ARRIVAL_BELOW_FT && descending && distNm < ARRIVAL_RADIUS_NM;

  return {
    callsign: a.callsign,
    approachType: isArrival ? 'I' : '',
    sector: sectorFor(a.position),
    altFL: fl(altFt),
    vertArrow,
    vertRate,
    clearedFL,
    runway: isArrival ? RUNWAYS[hash(a.callsign) % RUNWAYS.length] : '',
    groundSpeed: Math.round(a.groundSpeedKt / 10).toString(),
    lateralFix: nextWp?.name ?? '',
  };
}
