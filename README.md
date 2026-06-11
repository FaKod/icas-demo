# ATC Conflict Detection & Resolution — Demo

Demoanwendung zur Simulation, Erkennung und Auflösung von Flugverkehrskonflikten.
Umgesetzt auf Basis von [requirement.md](./requirement.md) und [development.md](./development.md).

## Stack

React + TypeScript + Vite · Leaflet (Karte) · Zustand (State) · Vitest (Tests).

## Befehle

```bash
npm install        # Abhängigkeiten installieren
npm run dev        # Dev-Server (http://localhost:5173)
npm run build      # Produktions-Build
npm run test       # Unit-Tests (Domänenkern)
npm run typecheck  # TypeScript prüfen
```

## Projektstruktur

```
src/
  domain/        # Framework-unabhängiger Kern (deterministisch, getestet)
    types.ts         # Datenmodelle + Defaults (Separation Minima, Horizont)
    geo.ts           # Haversine, Bearing, Zielpunkt
    trajectory.ts    # advanceAircraft + 20-min-Prognose
    conflict.ts      # paarweise Konflikterkennung
    resolution.ts    # Lösungsvorschläge (Kurs/Höhe/Speed)
    *.test.ts        # Unit-Tests
  app/           # Anwendungsschicht
    simulationController.ts  # Tick-Schritt, Lösung anwenden (pure)
    eventLog.ts              # Ereignisprotokoll
    store.ts                 # Zustand-Store: Tick-Loop, Replay, Auswahl
  scenarios/     # 4 Demo-Szenarien
  ui/            # React/Leaflet-Komponenten
```

## Abdeckung der Anforderungen

| # | Anforderung | Umsetzung |
|---|-------------|-----------|
| 1 | Flugverkehr anzeigen | `MapView` (Marker + Callsign/FL/Speed/HDG) |
| 2 | Flugbewegungen simulieren | `store` Tick-Loop, `scenarios/`, Start/Pause/Reset |
| 3 | Trajektorien prognostizieren | `predictTrajectory` (20 min), Polyline |
| 4 | Konflikte erkennen | `detectConflicts` gegen Separation Minima |
| 5 | Konflikte visualisieren | Highlight, Konfliktpunkt, Restzeit |
| 6 | Konfliktdetails | `ConflictPanel` Detail-Ansicht |
| 7 | Lösungen berechnen | `generateResolutions` (Kurs/Höhe/Speed) |
| 8 | Lösungen visualisieren | grüne Vorschau-Trajektorie + min. Abstand |
| 9 | Konflikte auflösen | `applyResolution`, Neubewertung |
| 10 | Demo-Szenarien | Gegenverkehr, Kreuzend, Mehrfach, Wetter |
| 11 | Ereignisse protokollieren | `EventLogPanel` |
| 12 | Dashboard | `Dashboard` Kennzahlen |
| 13 | Replay | `recording` + `ReplayBar` Scrubber |

## Live-Verkehr (echtes ADS-B)

Über den Button **🛰 Live – Frankfurt** lädt die App echten Flugverkehr im Raum
Frankfurt aus dem freien Community-Feed [airplanes.live](https://airplanes.live)
(CORS-fähig, kein API-Key, Einheiten kt/ft/°). Positionen werden alle ~30 s neu
abgefragt und dazwischen geradlinig fortgeschrieben (Dead Reckoning).

- `src/live/adsb.ts` — Feed laden + parsen, `src/live/liveTraffic.ts` — Mapping
  auf das Domänenmodell (synthetischer Wegpunkt ~400 NM voraus hält das Flugzeug
  „aktiv"). Store-Aktionen: `loadLiveTraffic` / `refreshLiveTraffic` / `stopLive`.
- **Demo-Hinweise:** Echter Verkehr ist durch ATC gestaffelt, daher sind echte
  5-NM/1000-ft-Konflikte selten — Live-Modus nutzt erweiterte Annäherungsschwellen
  (10 NM / 2000 ft, `LIVE_MINIMA`). Die 20-min-Prognose ist eine vereinfachte
  Geradeausschätzung (keine SID/STAR-Kurven oder Steig-/Sinkflüge).

## Annahmen (s. development.md §12)

- Separation Minima: 5 NM horizontal / 1000 ft vertikal.
- Lösungs-Inkremente sind Demo-Defaults (±10–30° / ±1000–2000 ft / ±20–40 kt).
- 2D-Karte mit Höhe als Label; keine 3D-Darstellung.
