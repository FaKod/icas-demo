// Bridges the live ADS-B feed into the existing domain/sim model.
//
// Strategy: a live aircraft is given ONE synthetic waypoint ~400 NM ahead along
// its reported track (at its current altitude). This keeps advanceAircraft from
// marking it inactive (an empty route would), so it dead-reckons the reported
// heading and predictTrajectory yields a clean straight 20-min look-ahead — all
// without touching the domain core. On each poll we re-synthesise the waypoint
// from the fresh track, which is what makes turns/updates show up.
import type { Aircraft, Scenario, Separation } from '../domain/types';
import { destinationPoint } from '../domain/geo';
import { nearestFix } from '../domain/airspace';
import type { LiveState } from './adsb';

export const LIVE_SCENARIO_ID = 'live-frankfurt';

// Real traffic is ATC-separated, so true 5 NM/1000 ft breaches are rare. These
// widened "proximity" minima surface nearby traffic for the demo — they are a
// demonstration aid, NOT real ATC separation. Tunable.
export const LIVE_MINIMA: Separation = { horizontalNm: 10, verticalFt: 2000 };

/** Far-ahead synthetic waypoint distance — keeps aircraft active across the horizon. */
const LOOKAHEAD_NM = 400;

/** Maps one live state to a domain Aircraft (with the keep-active waypoint). */
export function toAircraft(s: LiveState): Aircraft {
  const position = { lat: s.lat, lon: s.lon, altitudeFt: s.altitudeFt };
  const wp = destinationPoint(position, s.trackDeg, LOOKAHEAD_NM);
  // Name the synthetic waypoint after the fix most directly ahead, so the data
  // block can show a lateral clearance for live traffic that has no flight plan.
  const fix = nearestFix(position, s.trackDeg);
  return {
    id: s.hex,
    callsign: s.callsign,
    position,
    groundSpeedKt: s.groundSpeedKt,
    headingDeg: s.trackDeg,
    // Level flight: waypoint altitude == current altitude so moveAltitude is a no-op.
    route: [{ ...wp, altitudeFt: s.altitudeFt, name: fix }],
    routeIndex: 0,
    active: true,
  };
}

/** Maps a batch, deduping by hex (last wins). */
export function toAircraftList(states: LiveState[]): Aircraft[] {
  const byId = new Map<string, Aircraft>();
  for (const s of states) byId.set(s.hex, toAircraft(s));
  return [...byId.values()];
}

/** Wraps live aircraft in a synthetic Scenario so initSimState can consume it. */
export function buildLiveScenario(states: LiveState[]): Scenario {
  return {
    id: LIVE_SCENARIO_ID,
    name: 'Live – Frankfurt',
    description:
      'Echter Flugverkehr (ADS-B) im Raum Frankfurt. Annäherungsschwelle erhöht ' +
      '(Demo-Hilfe, keine echte ATC-Staffelung); Prognose ist eine vereinfachte ' +
      'Geradeausschätzung.',
    aircraft: toAircraftList(states),
    separationMinima: LIVE_MINIMA,
  };
}

/**
 * Merges a fresh poll into the running aircraft list (pure):
 *  - matched by hex: overwrite position/altitude/speed/heading + re-synthesise
 *    the look-ahead waypoint (reset routeIndex), keep active;
 *  - new hex: add;
 *  - vanished hex: dropped (the store's refresh path logs flight_ended).
 */
export function mergeLiveAircraft(prev: Aircraft[], states: LiveState[]): Aircraft[] {
  const prevById = new Map(prev.map((a) => [a.id, a]));
  const out: Aircraft[] = [];
  const seen = new Set<string>();
  for (const s of states) {
    if (seen.has(s.hex)) continue;
    seen.add(s.hex);
    const fresh = toAircraft(s);
    const existing = prevById.get(s.hex);
    // Preserve the display callsign if the feed momentarily drops it.
    if (existing && fresh.callsign === s.hex && existing.callsign !== s.hex) {
      fresh.callsign = existing.callsign;
    }
    out.push(fresh);
  }
  return out;
}
