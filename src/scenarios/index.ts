// The four required demo scenarios (see requirement.md §10, development.md §8).
// Coordinates are roughly over central Germany for a recognizable map.
import type { Scenario, Aircraft } from '../domain/types';
import { DEFAULT_MINIMA } from '../domain/types';
import { bearingDeg } from '../domain/geo';
import { nearestFix } from '../domain/airspace';

type AircraftSeed = Omit<Aircraft, 'headingDeg' | 'routeIndex' | 'active'>;

/**
 * Builds an aircraft, deriving the initial heading from the first waypoint and,
 * for any unnamed next waypoint, a plausible direct-to fix (shown as the data
 * block's lateral clearance).
 */
function build(seed: AircraftSeed): Aircraft {
  const heading =
    seed.route.length > 0 ? bearingDeg(seed.position, seed.route[0]) : 90;
  const route = seed.route.map((wp, i) =>
    i === 0 && wp.name === undefined
      ? { ...wp, name: nearestFix(seed.position, heading) }
      : wp,
  );
  return { ...seed, route, headingDeg: heading, routeIndex: 0, active: true };
}

const FL350 = 35000;

const headOn: Scenario = {
  id: 'head-on',
  name: 'Gegenverkehr auf gleicher Flughöhe',
  description:
    'Zwei Flugzeuge fliegen auf identischer Flughöhe frontal aufeinander zu.',
  separationMinima: DEFAULT_MINIMA,
  aircraft: [
    build({
      id: 'DLH4AB',
      callsign: 'DLH4AB',
      position: { lat: 50.0, lon: 8.0, altitudeFt: FL350 },
      groundSpeedKt: 440,
      route: [{ lat: 50.0, lon: 10.0, altitudeFt: FL350 }],
    }),
    build({
      id: 'BAW221',
      callsign: 'BAW221',
      position: { lat: 50.0, lon: 9.6, altitudeFt: FL350 },
      groundSpeedKt: 440,
      route: [{ lat: 50.0, lon: 7.5, altitudeFt: FL350 }],
    }),
  ],
};

const crossing: Scenario = {
  id: 'crossing',
  name: 'Kreuzende Flugrouten',
  description:
    'Zwei Routen kreuzen sich; die Flüge erreichen den Schnittpunkt nahezu gleichzeitig.',
  separationMinima: DEFAULT_MINIMA,
  aircraft: [
    build({
      id: 'AFR88',
      callsign: 'AFR88',
      position: { lat: 49.6, lon: 8.4, altitudeFt: FL350 },
      groundSpeedKt: 430,
      route: [{ lat: 50.4, lon: 8.4, altitudeFt: FL350 }],
    }),
    build({
      id: 'EZY99',
      callsign: 'EZY99',
      position: { lat: 50.0, lon: 7.8, altitudeFt: FL350 },
      groundSpeedKt: 430,
      route: [{ lat: 50.0, lon: 9.0, altitudeFt: FL350 }],
    }),
  ],
};

const multiple: Scenario = {
  id: 'multiple',
  name: 'Mehrere gleichzeitige Konflikte',
  description:
    'Drei Flugzeuge erzeugen gleichzeitig mehrere Konfliktpaare im selben Sektor.',
  separationMinima: DEFAULT_MINIMA,
  aircraft: [
    build({
      id: 'KLM12',
      callsign: 'KLM12',
      position: { lat: 50.0, lon: 8.0, altitudeFt: FL350 },
      groundSpeedKt: 440,
      route: [{ lat: 50.0, lon: 10.0, altitudeFt: FL350 }],
    }),
    build({
      id: 'SWR34',
      callsign: 'SWR34',
      position: { lat: 50.0, lon: 9.6, altitudeFt: FL350 },
      groundSpeedKt: 440,
      route: [{ lat: 50.0, lon: 7.5, altitudeFt: FL350 }],
    }),
    build({
      id: 'UAE56',
      callsign: 'UAE56',
      position: { lat: 49.55, lon: 8.8, altitudeFt: FL350 },
      groundSpeedKt: 430,
      route: [{ lat: 50.45, lon: 8.8, altitudeFt: FL350 }],
    }),
  ],
};

const weather: Scenario = {
  id: 'weather',
  name: 'Konflikt nach Wetterausweichmanöver',
  description:
    'Ein Flug weicht einer Wetterzelle aus (Routenknick) und gerät dadurch in Konflikt.',
  separationMinima: DEFAULT_MINIMA,
  aircraft: [
    build({
      id: 'DLH700',
      callsign: 'DLH700',
      position: { lat: 49.8, lon: 8.0, altitudeFt: FL350 },
      groundSpeedKt: 440,
      // Deviates north around weather, then back east — into the other track.
      route: [
        { lat: 50.05, lon: 8.7, altitudeFt: FL350 },
        { lat: 49.9, lon: 9.6, altitudeFt: FL350 },
      ],
    }),
    build({
      id: 'RYR410',
      callsign: 'RYR410',
      position: { lat: 50.1, lon: 8.2, altitudeFt: FL350 },
      groundSpeedKt: 430,
      route: [{ lat: 50.0, lon: 9.8, altitudeFt: FL350 }],
    }),
  ],
};

// Dense traffic picture around Frankfurt (EDDF ≈ 50.03 N / 8.57 E): inbounds
// from several arrival sectors, departures climbing out, and high-level
// overflights crossing the FIR. Several tracks are deliberately co-altitude and
// converging so the conflict detector has plenty to work with — closer to a
// real Rhein-Main rush hour than the minimal two/three-ship demos above.
const frankfurt: Scenario = {
  id: 'frankfurt',
  name: 'Frankfurt TMA — dichter Verkehr',
  description:
    'Verkehrsreiches Lagebild rund um EDDF: Anflüge aus mehreren Sektoren, ' +
    'Abflüge im Steigflug und hohe Überflüge — mit mehreren konvergierenden ' +
    'Paaren auf gleicher Flughöhe.',
  separationMinima: DEFAULT_MINIMA,
  aircraft: [
    // --- Inbound pair from west/east, same level, converging head-on ---
    build({
      id: 'DLH23',
      callsign: 'DLH23',
      position: { lat: 50.03, lon: 7.7, altitudeFt: 11000 },
      groundSpeedKt: 280,
      route: [{ lat: 50.03, lon: 8.4, altitudeFt: 8000 }],
    }),
    build({
      id: 'DLH4G',
      callsign: 'DLH4G',
      position: { lat: 50.03, lon: 8.7, altitudeFt: 11000 },
      groundSpeedKt: 280,
      route: [{ lat: 50.03, lon: 8.0, altitudeFt: 8000 }],
    }),
    // --- Crossing pair (north->south x west->east), same level, timed to the
    //     same intersection ~50.05/8.2 ---
    build({
      id: 'CFG7X',
      callsign: 'CFG7X',
      position: { lat: 50.4, lon: 8.2, altitudeFt: 9000 },
      groundSpeedKt: 290,
      route: [{ lat: 49.7, lon: 8.2, altitudeFt: 9000 }],
    }),
    build({
      id: 'EWG44',
      callsign: 'EWG44',
      position: { lat: 50.05, lon: 7.65, altitudeFt: 9000 },
      groundSpeedKt: 290,
      route: [{ lat: 50.05, lon: 8.6, altitudeFt: 9000 }],
    }),
    // --- High-level overflights, opposite direction, same FL360 (head-on) ---
    build({
      id: 'BAW902',
      callsign: 'BAW902',
      position: { lat: 49.85, lon: 7.7, altitudeFt: 36000 },
      groundSpeedKt: 460,
      route: [{ lat: 49.9, lon: 9.5, altitudeFt: 36000 }],
    }),
    build({
      id: 'AFR12',
      callsign: 'AFR12',
      position: { lat: 49.9, lon: 9.4, altitudeFt: 36000 },
      groundSpeedKt: 460,
      route: [{ lat: 49.85, lon: 7.6, altitudeFt: 36000 }],
    }),
    // --- Independent traffic (well separated): high overflight, departure,
    //     and a southern inbound — texture, not conflicts ---
    build({
      id: 'UAE3',
      callsign: 'UAE3',
      position: { lat: 49.5, lon: 8.0, altitudeFt: 38000 },
      groundSpeedKt: 480,
      route: [{ lat: 50.6, lon: 9.0, altitudeFt: 38000 }],
    }),
    build({
      id: 'DLH55',
      callsign: 'DLH55',
      position: { lat: 50.03, lon: 8.57, altitudeFt: 5000 },
      groundSpeedKt: 300,
      route: [{ lat: 49.5, lon: 8.4, altitudeFt: 20000 }],
    }),
    build({
      id: 'RYR88',
      callsign: 'RYR88',
      position: { lat: 49.5, lon: 8.6, altitudeFt: 12000 },
      groundSpeedKt: 300,
      route: [{ lat: 49.9, lon: 8.5, altitudeFt: 8000 }],
    }),
  ],
};

export const SCENARIOS: Scenario[] = [
  headOn,
  crossing,
  multiple,
  weather,
  frankfurt,
];

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}
