import { describe, it, expect } from 'vitest';
import { haversineNm, bearingDeg, destinationPoint, ktToNm } from './geo';
import type { Position } from './types';

const at = (lat: number, lon: number, altitudeFt = 0): Position => ({
  lat,
  lon,
  altitudeFt,
});

describe('geo', () => {
  it('haversineNm is ~0 for identical points', () => {
    expect(haversineNm(at(50, 8), at(50, 8))).toBeCloseTo(0, 5);
  });

  it('haversineNm matches a known one-degree-latitude distance (~60 NM)', () => {
    const d = haversineNm(at(50, 8), at(51, 8));
    expect(d).toBeGreaterThan(59);
    expect(d).toBeLessThan(61);
  });

  it('bearingDeg points due north', () => {
    expect(bearingDeg(at(50, 8), at(51, 8))).toBeCloseTo(0, 1);
  });

  it('bearingDeg points due east (~90°)', () => {
    expect(bearingDeg(at(0, 0), at(0, 1))).toBeCloseTo(90, 1);
  });

  it('destinationPoint round-trips with haversine', () => {
    const start = at(50, 8, 35000);
    const dest = destinationPoint(start, 90, 30);
    expect(haversineNm(start, dest)).toBeCloseTo(30, 1);
    expect(dest.altitudeFt).toBe(35000);
  });

  it('ktToNm converts speed over time', () => {
    expect(ktToNm(360, 3600)).toBeCloseTo(360, 6);
    expect(ktToNm(360, 10)).toBeCloseTo(1, 6);
  });
});
