import { describe, it, expect } from 'vitest';
import { deriveDataBlock, verticalRateFpm, verticalRateFromRoute } from './dataBlock';
import { sectorFor, nearestFix, FRA_CENTER } from './airspace';
import { destinationPoint } from './geo';
import type { Aircraft, Trajectory } from './types';

function ac(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'TST1',
    callsign: 'TST1',
    position: { lat: 50.03, lon: 8.57, altitudeFt: 14000 },
    groundSpeedKt: 280,
    headingDeg: 90,
    route: [],
    routeIndex: 0,
    active: true,
    ...overrides,
  };
}

function traj(points: [number, number][]): Trajectory {
  return {
    aircraftId: 'TST1',
    points: points.map(([timeSec, altitudeFt]) => ({
      timeSec,
      position: { lat: 50, lon: 8, altitudeFt },
    })),
  };
}

describe('verticalRateFpm', () => {
  it('is 0 without a trajectory', () => {
    expect(verticalRateFpm(undefined)).toBe(0);
  });

  it('computes a descent slope over the first 60 s', () => {
    // 14000 -> 11900 ft over 60 s = -2100 ft/min.
    expect(verticalRateFpm(traj([[0, 14000], [60, 11900]]))).toBeCloseTo(-2100);
  });

  it('computes a climb slope', () => {
    expect(verticalRateFpm(traj([[0, 5000], [60, 6500]]))).toBeCloseTo(1500);
  });
});

describe('verticalRateFromRoute', () => {
  // 1 NM ahead at 60 kt = 1 minute to the waypoint, so dAlt == ft/min.
  const oneNmNorth = destinationPoint({ lat: 50, lon: 8, altitudeFt: 0 }, 0, 1);

  it('reports the average descent rate to the next waypoint', () => {
    const a = ac({
      position: { lat: 50, lon: 8, altitudeFt: 14000 },
      groundSpeedKt: 60,
      route: [{ ...oneNmNorth, altitudeFt: 11900 }],
    });
    expect(verticalRateFromRoute(a)).toBeCloseTo(-2100, 0);
  });

  it('is 0 for level flight and for routeless aircraft', () => {
    expect(verticalRateFromRoute(ac({ route: [{ ...oneNmNorth, altitudeFt: 14000 }] }))).toBe(0);
    expect(verticalRateFromRoute(ac({ route: [] }))).toBe(0);
  });
});

describe('deriveDataBlock', () => {
  it('rounds groundspeed to tens and altitude to a 3-digit FL', () => {
    const b = deriveDataBlock(ac({ groundSpeedKt: 284, position: { lat: 50.03, lon: 8.57, altitudeFt: 14000 } }));
    expect(b.groundSpeed).toBe('28');
    expect(b.altFL).toBe('140');
  });

  it('shows a descent arrow + rate in hundreds of fpm', () => {
    const b = deriveDataBlock(ac(), traj([[0, 14000], [60, 11900]]));
    expect(b.vertArrow).toBe('↓');
    expect(b.vertRate).toBe('21');
  });

  it('shows no arrow/rate when level', () => {
    const b = deriveDataBlock(ac(), traj([[0, 14000], [60, 14000]]));
    expect(b.vertArrow).toBe('');
    expect(b.vertRate).toBe('');
  });

  it('shows cleared FL from the next waypoint when it differs', () => {
    const a = ac({
      position: { lat: 50.03, lon: 8.57, altitudeFt: 14000 },
      route: [{ lat: 50.03, lon: 8.4, altitudeFt: 11000, name: 'ROKIL' }],
    });
    const b = deriveDataBlock(a, traj([[0, 14000], [60, 11900]]));
    expect(b.clearedFL).toBe('110');
    expect(b.lateralFix).toBe('ROKIL');
  });

  it('blanks cleared FL for level flight (cleared == current)', () => {
    const a = ac({ route: [{ lat: 50.03, lon: 8.4, altitudeFt: 14000 }] });
    expect(deriveDataBlock(a).clearedFL).toBe('');
  });

  it('synthesizes approach type + runway for a low, descending arrival near the field', () => {
    const a = ac({
      callsign: 'DLH3KY',
      position: { lat: 50.03, lon: 8.57, altitudeFt: 4000 },
      route: [{ lat: 50.03, lon: 8.5, altitudeFt: 2000 }],
    });
    const b = deriveDataBlock(a, traj([[0, 4000], [60, 2800]]));
    expect(b.approachType).toBe('I');
    expect(b.runway).not.toBe('');
  });

  it('is deterministic for the same callsign', () => {
    const mk = () =>
      deriveDataBlock(
        ac({ callsign: 'DLH3KY', position: { lat: 50.03, lon: 8.57, altitudeFt: 4000 }, route: [{ lat: 50.03, lon: 8.5, altitudeFt: 2000 }] }),
        traj([[0, 4000], [60, 2800]]),
      ).runway;
    expect(mk()).toBe(mk());
  });

  it('marks high-level cruise as not an arrival', () => {
    const b = deriveDataBlock(ac({ position: { lat: 50.03, lon: 8.57, altitudeFt: 36000 } }));
    expect(b.approachType).toBe('');
    expect(b.runway).toBe('');
  });
});

describe('sectorFor', () => {
  it('returns the north sector for a position due north of the centre', () => {
    const north = destinationPoint(FRA_CENTER, 0, 50);
    expect(sectorFor(north)).toBe('ND');
  });

  it('returns the east sector for a position due east', () => {
    const east = destinationPoint(FRA_CENTER, 90, 50);
    expect(sectorFor(east)).toBe('ED');
  });
});

describe('nearestFix', () => {
  it('picks a fix lying ahead along the track', () => {
    // ROKIL is at bearing 25° / 55 NM from the centre.
    expect(nearestFix(FRA_CENTER, 25)).toBe('ROKIL');
  });

  it('returns undefined when nothing is within the forward cone', () => {
    const far = destinationPoint(FRA_CENTER, 0, 300);
    expect(nearestFix(far, 0)).toBeUndefined();
  });
});
