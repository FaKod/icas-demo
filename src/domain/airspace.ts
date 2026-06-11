// Synthetic airspace reference geometry for the iCAS-style radar canvas.
//
// The demo has no real navigation database, so this file fabricates a plausible
// Frankfurt-area picture — a centre, range rings, radial sector spokes, a set of
// named fixes, and a sector lookup — purely for display and for filling the
// "ATC Sektor" / "lateral clearance" slots of the data block. None of it is real
// AIRAC data; positions are derived deterministically from bearing + distance.
import type { Position } from './types';
import { destinationPoint, haversineNm, bearingDeg } from './geo';

/** EDDF (Frankfurt) — radar origin, matching the live ADS-B query centre. */
export const FRA_CENTER: Position = { lat: 50.03, lon: 8.57, altitudeFt: 0 };

/** Display range, in NM (icas.jpg shows "120 NM"). */
export const RANGE_NM = 120;

/** Concentric range-ring radii, in NM. */
export const RANGE_RINGS_NM = [40, 80, 120];

/** A named fix at a bearing/distance from the centre. */
export interface Fix {
  name: string;
  pos: Position;
}

// Plausible Frankfurt-area fix names placed around the centre by bearing/distance.
// (Names are evocative of real German fixes but the geometry is synthetic.)
const FIX_SEEDS: { name: string; bearingDeg: number; distNm: number }[] = [
  { name: 'ROKIL', bearingDeg: 25, distNm: 55 },
  { name: 'UNOKO', bearingDeg: 70, distNm: 70 },
  { name: 'CHARLIE', bearingDeg: 105, distNm: 50 },
  { name: 'TABUM', bearingDeg: 150, distNm: 65 },
  { name: 'RIDSU', bearingDeg: 185, distNm: 45 },
  { name: 'SOGMI', bearingDeg: 215, distNm: 75 },
  { name: 'NOMBO', bearingDeg: 250, distNm: 55 },
  { name: 'PSALZ', bearingDeg: 285, distNm: 70 },
  { name: 'RUDUS', bearingDeg: 320, distNm: 50 },
  { name: 'KERAX', bearingDeg: 345, distNm: 80 },
  { name: 'EVIVA', bearingDeg: 130, distNm: 95 },
  { name: 'GISBO', bearingDeg: 300, distNm: 100 },
];

export const FIXES: Fix[] = FIX_SEEDS.map((s) => ({
  name: s.name,
  pos: destinationPoint(FRA_CENTER, s.bearingDeg, s.distNm),
}));

/** Octant sector codes, indexed by 45°-wide compass bin starting at North. */
export const SECTOR_CODES = ['ND', 'NE', 'ED', 'SE', 'SD', 'SW', 'WD', 'NW'];

/** Controlling sector code for a position, from its bearing off the centre. */
export function sectorFor(pos: Position): string {
  const brg = bearingDeg(FRA_CENTER, pos);
  const idx = Math.round(brg / 45) % 8;
  return SECTOR_CODES[idx];
}

/**
 * Name of the fix most directly ahead of an aircraft, given its track. Picks the
 * fix whose bearing-from-the-aircraft is closest to the track (within a ±60° cone);
 * used to fill the lateral-clearance slot for live traffic that has no flight plan.
 */
export function nearestFix(pos: Position, trackDeg: number): string | undefined {
  let best: { name: string; score: number } | undefined;
  for (const f of FIXES) {
    const brg = bearingDeg(pos, f.pos);
    let diff = Math.abs(((brg - trackDeg + 540) % 360) - 180);
    if (diff > 60) continue;
    // Prefer near-dead-ahead, then nearer fixes.
    const score = diff + haversineNm(pos, f.pos) * 0.1;
    if (!best || score < best.score) best = { name: f.name, score };
  }
  return best?.name;
}
