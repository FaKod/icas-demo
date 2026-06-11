import { describe, it, expect } from 'vitest';
import { parseAircraftRows } from './adsb';

describe('parseAircraftRows', () => {
  it('parses valid rows and trims the callsign', () => {
    const out = parseAircraftRows([
      { hex: 'abc123', flight: 'DLH4AB ', lat: 50.1, lon: 8.5, alt_baro: 35000, gs: 440, track: 90 },
    ]);
    expect(out).toEqual([
      {
        hex: 'abc123',
        callsign: 'DLH4AB',
        lat: 50.1,
        lon: 8.5,
        altitudeFt: 35000,
        groundSpeedKt: 440,
        trackDeg: 90,
      },
    ]);
  });

  it('drops aircraft on the ground and rows missing position/track', () => {
    const out = parseAircraftRows([
      { hex: 'g1', lat: 50, lon: 8, alt_baro: 'ground', gs: 0, track: 0 },
      { hex: 'noPos', alt_baro: 10000, gs: 200, track: 45 },
      { hex: 'noTrack', lat: 50, lon: 8, alt_baro: 10000, gs: 200 },
    ]);
    expect(out).toHaveLength(0);
  });

  it('falls back to hex for a blank callsign and to alt_geom for altitude', () => {
    const out = parseAircraftRows([
      { hex: 'deadbe', flight: '   ', lat: 49.9, lon: 8.1, alt_geom: 12000, gs: 300, track: 180 },
    ]);
    expect(out[0].callsign).toBe('deadbe');
    expect(out[0].altitudeFt).toBe(12000);
  });
});
