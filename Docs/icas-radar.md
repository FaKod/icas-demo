# iCAS Radar Adaptation — Design & Operations

This document records **how to run the app** and the **functional decisions**
behind adapting the conflict-detection demo to look and read like a real iCAS
controller working position (reference: `Docs/icas.jpg` and `Docs/labels.png`).

> **Data sources.** This demo uses **only publicly available information**. The
> live traffic comes from the free, openly accessible community ADS-B feed at
> [airplanes.live](https://airplanes.live) (no API key, no privileged access).
> Everything else — scenarios, airspace geometry, fixes, sectors, and all
> synthesized label fields — is fabricated or derived for demonstration and is
> **not** real ATC, operational, or proprietary data.

---

## Running the app

The app is a Vite + React (TypeScript) single-page app.

```bash
npm install            # first time only
npm run dev            # dev server on http://localhost:5173 (default)
```

To serve it the way it was launched for this work — reachable from other hosts
on port 3000:

```bash
npm run dev -- --port 3000 --host 0.0.0.0 --strictPort
```

- `--host 0.0.0.0` binds all interfaces (use the printed `Network:` URL from
  another machine).
- `--strictPort` fails loudly instead of silently picking another port.

Other scripts:

| Command | Purpose |
|---|---|
| `npm run build` | Type-check (`tsc -b`) + production bundle into `dist/`. |
| `npm run preview` | Serve the built `dist/` bundle. |
| `npm run typecheck` | Type-check only, no emit. |
| `npm test` | Run the Vitest unit suite once. |
| `npm run test:watch` | Vitest in watch mode. |

### Using the app

- **Scenario dropdown / Start / Pause / Reset / Replay** — the scripted demo
  scenarios (top-left controls).
- **🛰 Live – Frankfurt** — loads real ADS-B traffic around EDDF from
  [airplanes.live](https://airplanes.live) (CORS-friendly, no API key). Positions
  refresh every ~30 s and are dead-reckoned in between.

---

## What the display shows (per `icas.jpg` / `labels.png`)

### Radar canvas
A pale lavender canvas with **no street basemap** — instead a synthetic reticle:
dashed **range rings** (40 / 80 / 120 NM), eight **sector spokes**, **sector
codes** (ND, NE, ED, SE, SD, SW, WD, NW), and named **fixes** drawn as `▵` + name.
Aircraft are **radar-target diamonds** trailed by **history dots** (recent past
positions). Predicted trajectories are thin dashed lines; conflicts and their
predicted loss-of-separation points are drawn in red; a chosen resolution preview
is green.

### Data block (the `labels.png` format)

```
DLH3KY  I   ND        line 1:  callsign · approach type · ATC sektor
140↓21  110  26R      line 2:  altitude(FL)↑/↓rate · vertical clearance · runway
28  ROKIL             line 3:  groundspeed(/10) · lateral clearance (direct-to fix)
```

### Status strip
The top two-row iCAS chrome: decorative menu words, a live UTC clock, `ROLES`,
`DISPLAY MODE 120 NM`, and the operations-mode label (`Full Operations Mode` when
live, `Simulation Mode`, or `Replay Mode`).

---

## Functional decisions

The demo's data model only carries position, altitude, ground speed, heading and a
route. The iCAS label and look require more than that, so each gap was resolved
deliberately. The guiding rule: **derive from real state where possible;
synthesize deterministically (never randomly) where the data simply isn't there;
keep all synthesis clearly labelled as a demo aid, not real ATC state.**

| Label / display field | Source | Decision |
|---|---|---|
| Callsign, altitude (FL), groundspeed | Real | Taken directly from the aircraft; GS shown in tens of knots, altitude as a 3-digit FL. |
| **Vertical rate + arrow** | Derived | Computed as the **average rate implied by the route** (altitude delta ÷ time-to-next-waypoint), *not* the trajectory's instantaneous slope — see "Why route-based rate" below. |
| **Vertical clearance (cleared FL)** | Derived | The next waypoint's altitude, shown only when it differs from the current level (blank for level flight). |
| **Lateral clearance (direct-to fix)** | Derived | The next waypoint's name. Scenario waypoints are auto-named with the most-ahead fix; live tracks get the fix nearest along their track via `nearestFix()`. |
| **ATC sektor** | Synthesized | Octant of the bearing from EDDF (`sectorFor()`), deterministic by position. |
| **Approach type** (`I` = ILS) | Synthesized | Shown only for "arrival-like" traffic: low (< FL100), descending, and within 45 NM of the field. |
| **Runway** | Synthesized | For arrivals only, chosen from the EDDF west-config set by a stable hash of the callsign — deterministic, so a flight keeps the same runway. |
| **History dots** | Added state | A capped (6-point) trail of past positions per aircraft, appended each sim tick / live refresh and stored in `SimState` so replay frames preserve it. |

### Why route-based vertical rate

`advanceAircraft` changes altitude **proportionally to distance flown toward the
next waypoint**, so the instantaneous slope over the first ~60 s of a predicted
trajectory is near zero even for an aircraft that is clearly descending. Deriving
the data-block rate from that slope under-reports it (the arrow would rarely show).
The faithful value is the **average** rate the sim will actually exhibit:
`(waypointAltitude − currentAltitude) / timeToWaypoint`. The trajectory-slope
function (`verticalRateFpm`) is retained as a fallback for trajectory-only cases
(e.g. level live traffic).

### Synthetic airspace, not a nav database

There is no real AIRAC data. Range rings, sector spokes, sector codes and fixes are
fabricated deterministically from a single centre (EDDF ≈ 50.03 N / 8.57 E) and a
120 NM range to match the reference screenshot. None of it is operationally
accurate; it exists to make the picture read like a radar display and to give the
sektor / lateral-clearance slots plausible values.

### Live mode caveats

Real ADS-B traffic is already ATC-separated, so true 5 NM / 1000 ft breaches are
rare; live mode widens the proximity minima to 10 NM / 2000 ft to surface nearby
traffic for the demo. The feed provides only position, altitude, speed and track —
so for live aircraft the approach/runway/cleared-FL slots stay blank unless the
arrival heuristic fires (low, descending, near the field).

---

## Key source files

| Area | File |
|---|---|
| Airspace reference geometry & lookups | `src/domain/airspace.ts` |
| Data-block field derivation/synthesis | `src/domain/dataBlock.ts` (+ `dataBlock.test.ts`) |
| Radar reticle (rings, spokes, fixes) | `src/ui/RadarOverlay.tsx` |
| Aircraft targets, history dots, trajectories | `src/ui/MapView.tsx` |
| Data-block labels + deconfliction | `src/ui/AircraftLabels.tsx` |
| iCAS status strip | `src/ui/StatusBar.tsx` |
| Position-history trail buffer | `src/app/simulationController.ts` (`SimState.trails`) |
| Live ADS-B bridge | `src/live/adsb.ts`, `src/live/liveTraffic.ts` |
| Theme / label / radar styling | `src/styles.css` |
