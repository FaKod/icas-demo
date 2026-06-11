# Entwicklungsdokument — Demoanwendung „ATC Conflict Detection & Resolution"

Dieses Dokument leitet aus den fachlichen Anforderungen ([requirement.md](./requirement.md))
einen technischen Entwurf und Umsetzungsplan ab. Es richtet sich an Entwickler und
beschreibt Architektur, Technologie-Stack, Datenmodelle, Module und das geplante Vorgehen.

---

## 1. Ziel & Rahmenbedingungen

- **Charakter:** Demoanwendung — Fokus auf Anschaulichkeit und Nachvollziehbarkeit, nicht auf produktiven Echtbetrieb.
- **Datenbasis:** Vordefinierte Demo-Szenarien (keine Live-Flugdaten, kein externes Surveillance-Feed).
- **Determinismus:** Simulationen müssen reproduzierbar sein (gleicher Seed/Szenario → gleicher Ablauf), damit die Replay-Funktion funktioniert.
- **Plattform:** Webanwendung, lauffähig im Browser ohne Spezialhardware.

---

## 2. Technologie-Stack (Vorschlag)

| Bereich            | Technologie                                  | Begründung |
|--------------------|----------------------------------------------|------------|
| Frontend           | TypeScript + React                           | Komponentenmodell, gute Kartenintegration |
| Karte              | Leaflet (oder MapLibre GL)                   | Leichtgewichtig, freie Tiles, Polyline/Marker-Support |
| State Management   | Zustand / Redux Toolkit                      | Zentraler Simulationszustand, gut testbar |
| Build/Tooling      | Vite                                         | Schneller Dev-Server, einfaches Setup |
| Simulation/Logik   | Reines TypeScript-Modul (framework-unabhängig)| Trennung von UI und Domänenlogik, isoliert testbar |
| Geo-Berechnungen   | turf.js / eigene Haversine-Helfer            | Distanz, Bearing, Interpolation |
| Tests              | Vitest + Playwright                          | Unit-Tests für Logik, E2E für Szenarien |

> Der Stack ist ein Vorschlag. Entscheidend ist die strikte Trennung zwischen
> **Domänenkern** (Simulation, Konflikterkennung, Auflösung) und **Präsentation** (Karte, Dashboard, UI).

---

## 3. Architekturüberblick

```
┌──────────────────────────────────────────────────────────┐
│                        UI-Schicht                          │
│  Karte · Konfliktliste · Detailpanel · Dashboard · Replay  │
└───────────────▲───────────────────────────┬───────────────┘
                │ (State, Events)            │ (User-Aktionen)
┌───────────────┴───────────────────────────▼───────────────┐
│                     Anwendungsschicht                       │
│  SimulationController · ScenarioLoader · EventLog · Replay  │
└───────────────▲───────────────────────────┬───────────────┘
                │                            │
┌───────────────┴───────────────────────────▼───────────────┐
│                       Domänenkern                           │
│  Trajektorien-Prognose · ConflictDetector · Resolver        │
└─────────────────────────────────────────────────────────────┘
```

**Datenfluss (pro Simulationstick):**
1. `SimulationController` rückt die Simulationszeit um `Δt` vor.
2. Positionen aller Flüge werden entlang ihrer Routen aktualisiert.
3. Für jeden Flug wird die Trajektorie (nächste 20 min) prognostiziert.
4. `ConflictDetector` bewertet alle Flugpaare neu.
5. Neue/aufgelöste Konflikte erzeugen Einträge im `EventLog`.
6. UI rendert den aktuellen Zustand (Karte, Dashboard, Konfliktliste).

---

## 4. Datenmodelle (Kernentitäten)

```ts
type Position = { lat: number; lon: number; altitudeFt: number };

type Waypoint = Position & { etaSec?: number };

interface Aircraft {
  id: string;
  callsign: string;
  position: Position;
  groundSpeedKt: number;   // Geschwindigkeit
  headingDeg: number;      // Kurs
  route: Waypoint[];       // definierte Route
  routeIndex: number;      // aktueller Wegpunkt
}

interface TrajectoryPoint { timeSec: number; position: Position }
interface Trajectory { aircraftId: string; points: TrajectoryPoint[] } // 20-min-Horizont

interface Conflict {
  id: string;
  aircraftA: string;
  aircraftB: string;
  currentSeparation: Separation;     // aktueller Abstand
  predictedMinSeparation: Separation;// prognostizierter Minimalabstand
  timeToConflictSec: number;         // verbleibende Zeit
  conflictTimeSec: number;           // Zeitpunkt des Konflikts (Simzeit)
  conflictLocation: Position;        // Ort
  status: 'active' | 'resolved' | 'cleared';
}

type Separation = { horizontalNm: number; verticalFt: number };

type ResolutionType = 'heading' | 'altitude' | 'speed';

interface ResolutionOption {
  id: string;
  conflictId: string;
  type: ResolutionType;              // Kurs-/Höhen-/Geschwindigkeitsänderung
  targetAircraft: string;
  change: { headingDeg?: number; altitudeFt?: number; speedKt?: number };
  resultingTrajectory: Trajectory;   // zur Visualisierung
  resolvesConflict: boolean;         // Auswirkung auf Konfliktstatus
}

type LogEventType =
  | 'flight_started' | 'conflict_detected' | 'resolution_proposed'
  | 'conflict_resolved' | 'flight_ended';

interface LogEntry { timeSec: number; type: LogEventType; payload: unknown }

interface Scenario {
  id: string;
  name: string;
  description: string;
  aircraft: Aircraft[];
  separationMinima: Separation;      // definierte Mindestabstände
}
```

---

## 5. Mindestabstände (Separation Minima)

Standardwerte für die Konflikterkennung (pro Szenario überschreibbar):

- **Horizontal:** 5 NM
- **Vertikal:** 1000 ft

Ein Konflikt liegt vor, wenn für ein Flugpaar **gleichzeitig** der horizontale **und**
der vertikale Mindestabstand unterschritten werden.

---

## 6. Module & Umsetzung pro Anforderung

| Anforderung (requirement.md)        | Modul / Komponente                         | Kern-Aufgabe |
|-------------------------------------|--------------------------------------------|--------------|
| 1. Flugverkehr anzeigen             | `MapView`, `AircraftMarker`                | Marker + Label (Callsign, FL, Speed, Heading) |
| 2. Flugbewegungen simulieren        | `SimulationController`, `ScenarioLoader`   | Tick-Loop, Routenfolge, Start/Pause/Reset |
| 3. Trajektorien prognostizieren     | `TrajectoryPredictor`                      | 20-min-Vorausberechnung, Polyline auf Karte |
| 4. Konflikte erkennen               | `ConflictDetector`                         | Paarweise Prüfung gegen Separation Minima |
| 5. Konflikte visualisieren          | `ConflictOverlay`                          | Highlight, Konfliktort/-zeit, Restzeit |
| 6. Konfliktdetails anzeigen         | `ConflictDetailPanel`                      | Beteiligte, Abstände, Minimalabstand, Zeitpunkt |
| 7. Lösungsvorschläge berechnen      | `ResolutionEngine`                         | Optionen für Kurs/Höhe/Speed erzeugen |
| 8. Lösungsvorschläge visualisieren  | `ResolutionPreview`                        | Vorgeschlagene Bahn + Auswirkung anzeigen |
| 9. Konflikte auflösen               | `SimulationController`                      | Option übernehmen, Status neu berechnen |
| 10. Demo-Szenarien                  | `scenarios/*.json`                         | 4 Standard-Szenarien (s. u.) |
| 11. Ereignisse protokollieren       | `EventLog`                                  | Append-only Log der Domänenereignisse |
| 12. Dashboard                       | `Dashboard`                                 | Kennzahlen (aktive Flüge, Konflikte etc.) |
| 13. Replay                          | `ReplayController`, `EventLog`              | Aufzeichnung abspielen, Entscheidungen zeigen |

---

## 7. Kernalgorithmen

### 7.1 Bewegung & Trajektorienprognose
- Position entlang der Route per Großkreis-Interpolation (Haversine + Bearing).
- Prognose: Zustand mit festem Zeitschritt (z. B. 10 s) bis zum 20-min-Horizont vorwärts simulieren → Liste von `TrajectoryPoint`.

### 7.2 Konflikterkennung
- Für jedes Flugpaar die prognostizierten Trajektorien zeitlich synchron abtasten.
- Pro Zeitschritt horizontale (Haversine) und vertikale Distanz berechnen.
- Minimum über den Horizont = `predictedMinSeparation`; erste Unterschreitung beider Minima = `conflictTime`/`conflictLocation`.
- Komplexität O(n²) über Flüge — für Demo-Größenordnung (≤ ~15 Flüge) unkritisch.

### 7.3 Lösungsvorschläge
- Pro Konflikt je Maßnahmentyp Kandidaten generieren (z. B. ±10°/±20° Kurs, ±1000/±2000 ft, ±20/±40 kt).
- Für jeden Kandidaten Trajektorie neu prognostizieren und gegen Konflikt prüfen.
- Nur konfliktfreie (oder abstandsmaximierende) Optionen vorschlagen, sortiert nach geringstem Eingriff.

---

## 8. Demo-Szenarien (Datenartefakte)

Jeweils als deklaratives JSON in `scenarios/`:

1. **Gegenverkehr auf gleicher Flughöhe** — zwei Flüge frontal, gleiche FL.
2. **Kreuzende Flugrouten** — zwei Routen mit Schnittpunkt, getimt für Annäherung.
3. **Mehrere gleichzeitige Konflikte** — ≥ 3 Flüge, parallele Konfliktpaare.
4. **Konflikt nach Wetterausweichmanöver** — Routenabweichung erzeugt Konflikt.

---

## 9. Simulations- & Replay-Modell

- **Tick-Loop:** fester `Δt` (Real- vs. Simulationszeit über Faktor steuerbar).
- **Steuerung:** `start()`, `pause()`, `reset()`; Reset stellt Szenario-Ausgangszustand wieder her.
- **Determinismus:** keine Wanduhr/Zufall im Domänenkern; Zeit ausschließlich über Simzeit.
- **Replay:** `EventLog` + Szenario-Seed genügen, um den Ablauf exakt zu rekonstruieren; Replay spielt Zustände/Entscheidungen zeitgesteuert ab.

---

## 10. Teststrategie

- **Unit:** Geo-Helfer, `TrajectoryPredictor`, `ConflictDetector`, `ResolutionEngine` (deterministische Fixtures).
- **Szenario:** jedes Demo-Szenario erzeugt den erwarteten Konflikt zum erwarteten Zeitpunkt.
- **E2E (Playwright):** Szenario laden → Konflikt erkannt → Lösung wählen → Konflikt aufgelöst → Log/Dashboard korrekt.
- **Replay:** Aufzeichnung == erneuter Lauf (gleiche Events, gleiche Zeitpunkte).

---

## 11. Vorgeschlagene Umsetzungsreihenfolge

1. **Domänenkern (headless):** Datenmodelle, Bewegung, Trajektorienprognose, `ConflictDetector` + Unit-Tests.
2. **Simulation:** `ScenarioLoader`, Tick-Loop, Start/Pause/Reset.
3. **Karte:** Flugzeuge + Trajektorien rendern.
4. **Konflikte UI:** Highlight, Konfliktliste, Detailpanel.
5. **Lösungen:** `ResolutionEngine`, Vorschau, Auswahl & Übernahme.
6. **Querschnitt:** `EventLog`, Dashboard.
7. **Replay** auf Basis des EventLogs.
8. **Szenarien finalisieren** + E2E-Tests.

---

## 12. Offene Punkte / Annahmen

- Konkrete Werte für Separation Minima und Lösungs-Inkremente sind als Demo-Defaults gesetzt — bei Bedarf fachlich verifizieren.
- 2D-Karte mit Höheninfo als Label; eine echte 3D-Darstellung ist nicht vorgesehen.
- Performance ist auf Demo-Größenordnung ausgelegt; keine räumliche Indexierung nötig.
