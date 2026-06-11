import { describe, it, expect } from 'vitest';
import { detectConflicts } from './conflict';
import { predictTrajectory } from './trajectory';
import { advanceAircraft } from './trajectory';
import { DEFAULT_MINIMA } from './types';
import type { Aircraft, Trajectory } from './types';

function mk(
  id: string,
  lat: number,
  lon: number,
  alt: number,
  heading: number,
  route: Aircraft['route'],
): Aircraft {
  return {
    id,
    callsign: id,
    position: { lat, lon, altitudeFt: alt },
    groundSpeedKt: 420,
    headingDeg: heading,
    route,
    routeIndex: 0,
    active: true,
  };
}

function trajMap(aircraft: Aircraft[]): Map<string, Trajectory> {
  const m = new Map<string, Trajectory>();
  for (const a of aircraft) m.set(a.id, predictTrajectory(a));
  return m;
}

describe('conflict detection', () => {
  it('detects a head-on conflict at the same flight level', () => {
    // Two aircraft converging along the same latitude, same altitude.
    const a = mk('AAA', 50, 8.0, 35000, 90, [
      { lat: 50, lon: 9.0, altitudeFt: 35000 },
    ]);
    const b = mk('BBB', 50, 8.8, 35000, 270, [
      { lat: 50, lon: 7.8, altitudeFt: 35000 },
    ]);

    const conflicts = detectConflicts([a, b], trajMap([a, b]), DEFAULT_MINIMA, 0);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].predictedMinSeparation.horizontalNm).toBeLessThan(
      DEFAULT_MINIMA.horizontalNm,
    );
  });

  it('reports no conflict when vertically separated', () => {
    const a = mk('AAA', 50, 8.0, 35000, 90, [
      { lat: 50, lon: 9.0, altitudeFt: 35000 },
    ]);
    const b = mk('BBB', 50, 8.8, 38000, 270, [
      { lat: 50, lon: 7.8, altitudeFt: 38000 },
    ]);

    const conflicts = detectConflicts([a, b], trajMap([a, b]), DEFAULT_MINIMA, 0);
    expect(conflicts.length).toBe(0);
  });

  it('reports no conflict for parallel, well-separated tracks', () => {
    const a = mk('AAA', 50, 8.0, 35000, 90, [
      { lat: 50, lon: 9.0, altitudeFt: 35000 },
    ]);
    const b = mk('BBB', 51, 8.0, 35000, 90, [
      { lat: 51, lon: 9.0, altitudeFt: 35000 },
    ]);

    const conflicts = detectConflicts([a, b], trajMap([a, b]), DEFAULT_MINIMA, 0);
    expect(conflicts.length).toBe(0);
  });
});

describe('advanceAircraft', () => {
  it('moves toward a waypoint and ends the flight when route is exhausted', () => {
    const a = mk('AAA', 50, 8.0, 35000, 90, [
      { lat: 50, lon: 8.02, altitudeFt: 35000 },
    ]);
    // 420 kt over 60s ≈ 7 NM, enough to pass the ~0.77 NM waypoint.
    const next = advanceAircraft(a, 60);
    expect(next.active).toBe(false);
    expect(next.position.lon).toBeGreaterThan(8.0);
  });
});
