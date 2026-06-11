// Great-circle geo helpers (see development.md §7.1).
import type { Position } from './types';

const EARTH_RADIUS_NM = 3440.065;

const toRad = (deg: number): number => (deg * Math.PI) / 180;
const toDeg = (rad: number): number => (rad * 180) / Math.PI;

/** Horizontal great-circle distance between two positions, in nautical miles. */
export function haversineNm(a: Position, b: Position): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing (degrees, 0–360) from `a` to `b`. */
export function bearingDeg(a: Position, b: Position): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLon = toRad(b.lon - a.lon);

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Destination position reached by travelling `distanceNm` along `bearing` from `start`. */
export function destinationPoint(
  start: Position,
  bearing: number,
  distanceNm: number,
): Position {
  const angular = distanceNm / EARTH_RADIUS_NM;
  const brng = toRad(bearing);
  const lat1 = toRad(start.lat);
  const lon1 = toRad(start.lon);

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) +
      Math.cos(lat1) * Math.sin(angular) * Math.cos(brng),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
    );

  return {
    lat: toDeg(lat2),
    lon: ((toDeg(lon2) + 540) % 360) - 180,
    altitudeFt: start.altitudeFt,
  };
}

/** knots -> nautical miles travelled over `dtSec` seconds. */
export function ktToNm(speedKt: number, dtSec: number): number {
  return (speedKt * dtSec) / 3600;
}

/** Vertical distance between two positions, in feet (absolute). */
export function verticalFt(a: Position, b: Position): number {
  return Math.abs(a.altitudeFt - b.altitudeFt);
}
