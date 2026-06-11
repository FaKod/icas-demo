# Fachliche Anforderungen für die Demoanwendung „ATC Conflict Detection & Resolution"

## Übersicht

Dieses Dokument beschreibt die fachlichen Anforderungen an die Demoanwendung
„ATC Conflict Detection & Resolution". Ziel der Anwendung ist die Simulation,
Erkennung und Auflösung von Konflikten im Flugverkehr (Air Traffic Control)
anhand vordefinierter Demo-Szenarien.

---

## 1. Flugverkehr anzeigen

- Die Anwendung zeigt Flugzeuge auf einer interaktiven Karte.
- Für jedes Flugzeug werden folgende Informationen angezeigt:
  - Callsign
  - Position
  - Flughöhe
  - Geschwindigkeit
  - Kurs
- Flugzeuge bewegen sich entsprechend ihrer aktuellen Flugparameter.

## 2. Flugbewegungen simulieren

- Die Anwendung kann Flugbewegungen aus vordefinierten Demo-Szenarien laden.
- Flugzeuge folgen einer definierten Route aus Wegpunkten.
- Die Simulation kann gestartet, pausiert und zurückgesetzt werden.

## 3. Flugtrajektorien prognostizieren

- Für jedes Flugzeug wird die erwartete Position für die nächsten 20 Minuten berechnet.
- Die prognostizierte Flugbahn wird auf der Karte dargestellt.

## 4. Konflikte erkennen

- Die Anwendung erkennt potenzielle Konflikte zwischen Flugzeugen.
- Ein Konflikt entsteht, wenn die definierten Mindestabstände unterschritten werden.
- Konflikte werden während der Simulation laufend neu bewertet.

## 5. Konflikte visualisieren

- Konfliktbeteiligte Flugzeuge werden hervorgehoben.
- Der Ort und Zeitpunkt des erwarteten Konflikts werden angezeigt.
- Die verbleibende Zeit bis zum Konflikt wird dargestellt.

## 6. Konfliktdetails anzeigen

- Zu jedem Konflikt können Details eingesehen werden:
  - beteiligte Flugzeuge
  - aktueller Abstand
  - prognostizierter Minimalabstand
  - Zeitpunkt des Konflikts

## 7. Lösungsvorschläge berechnen

- Für jeden Konflikt werden alternative Lösungsoptionen erzeugt.
- Unterstützte Maßnahmen:
  - Kursänderung
  - Höhenänderung
  - Geschwindigkeitsänderung

## 8. Lösungsvorschläge visualisieren

- Die vorgeschlagenen Flugbahnen werden auf der Karte dargestellt.
- Die Auswirkungen auf den Konfliktstatus werden angezeigt.

## 9. Konflikte auflösen

- Benutzer können einen Lösungsvorschlag auswählen.
- Die Simulation übernimmt die geänderte Flugführung.
- Der Konfliktstatus wird nach der Änderung neu berechnet.

## 10. Demo-Szenarien bereitstellen

Die Anwendung enthält mindestens folgende Szenarien:

- Gegenverkehr auf gleicher Flughöhe
- Kreuzende Flugrouten
- Mehrere gleichzeitige Konflikte
- Konflikt nach Wetterausweichmanöver

## 11. Ereignisse protokollieren

Die Anwendung führt ein Ereignisprotokoll mit folgenden Ereignissen:

- Flug gestartet
- Konflikt erkannt
- Lösungsvorschlag erstellt
- Konflikt aufgelöst
- Flug beendet

## 12. Dashboard bereitstellen

Die Anwendung zeigt:

- Anzahl aktiver Flüge
- Anzahl aktueller Konflikte
- Anzahl gelöster Konflikte
- Laufende Simulationen

## 13. Replay-Funktion

- Benutzer können eine Simulation erneut abspielen.
- Konflikte und Entscheidungen werden nachvollziehbar dargestellt.
