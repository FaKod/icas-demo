import { describe, it, expect } from 'vitest';
import {
  toAircraft,
  buildLiveScenario,
  mergeLiveAircraft,
  LIVE_SCENARIO_ID,
  LIVE_MINIMA,
} from './liveTraffic';
import type { LiveState } from './adsb';
import { haversineNm } from '../domain/geo';
import { initSimState, refreshAircraft } from '../app/simulationController';

const state = (over: Partial<LiveState> = {}): LiveState => ({
  hex: 'a1',
  callsign: 'TEST1',
  lat: 50.0,
  lon: 8.5,
  altitudeFt: 35000,
  groundSpeedKt: 440,
  trackDeg: 90,
  ...over,
});

describe('toAircraft', () => {
  it('is active, holds the reported heading, and has one far look-ahead waypoint', () => {
    const a = toAircraft(state());
    expect(a.active).toBe(true);
    expect(a.id).toBe('a1');
    expect(a.headingDeg).toBe(90);
    expect(a.route).toHaveLength(1);
    // Waypoint sits ~400 NM ahead at the same altitude (level flight).
    expect(haversineNm(a.position, a.route[0])).toBeGreaterThan(380);
    expect(a.route[0].altitudeFt).toBe(35000);
  });
});

describe('buildLiveScenario', () => {
  it('wraps states with the live id and widened proximity minima', () => {
    const sc = buildLiveScenario([state(), state({ hex: 'a2', callsign: 'TEST2' })]);
    expect(sc.id).toBe(LIVE_SCENARIO_ID);
    expect(sc.separationMinima).toEqual(LIVE_MINIMA);
    expect(sc.aircraft).toHaveLength(2);
  });
});

describe('mergeLiveAircraft', () => {
  it('overwrites matched, adds new, drops vanished', () => {
    const prev = [toAircraft(state()), toAircraft(state({ hex: 'gone', callsign: 'GONE' }))];
    const merged = mergeLiveAircraft(prev, [
      state({ lat: 50.5, trackDeg: 270 }), // a1 moved + turned
      state({ hex: 'new', callsign: 'NEW1' }), // appeared
    ]);
    const ids = merged.map((a) => a.id).sort();
    expect(ids).toEqual(['a1', 'new']); // 'gone' dropped
    const a1 = merged.find((a) => a.id === 'a1')!;
    expect(a1.position.lat).toBe(50.5);
    expect(a1.headingDeg).toBe(270); // re-synced track
  });
});

describe('refreshAircraft', () => {
  it('emits flight_started / flight_ended on the diff without advancing time', () => {
    const { state: s0 } = initSimState(buildLiveScenario([state(), state({ hex: 'b', callsign: 'B' })]));
    const next = mergeLiveAircraft(s0.aircraft, [state(), state({ hex: 'c', callsign: 'C' })]);
    const { state: s1, events } = refreshAircraft(s0, next);
    expect(s1.timeSec).toBe(s0.timeSec); // time unchanged
    const types = events.map((e) => e.type);
    expect(types).toContain('flight_started'); // 'c' appeared
    expect(types).toContain('flight_ended'); // 'b' vanished
  });
});
