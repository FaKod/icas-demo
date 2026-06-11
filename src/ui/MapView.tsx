// Interactive radar canvas: synthetic iCAS reticle, aircraft as radar-target
// diamonds with history dots, predicted trajectories, conflict markers, and the
// selected resolution preview (requirement.md §1, §3, §5, §8; Docs/icas.jpg).
import { MapContainer, CircleMarker, Polyline, Marker, Tooltip, LayerGroup } from 'react-leaflet';
import * as L from 'leaflet';
import type { LatLngExpression } from 'leaflet';
import { useStore } from '../app/store';
import { AircraftLabels } from './AircraftLabels';
import { RadarOverlay } from './RadarOverlay';
import { FRA_CENTER } from '../domain/airspace';
import type { Trajectory } from '../domain/types';

function toLatLngs(traj: Trajectory): LatLngExpression[] {
  return traj.points.map((p) => [p.position.lat, p.position.lon]);
}

const TRACK = '#1f3a63'; // normal track / trajectory blue on the pale display
const CONFLICT = '#c0392b';
const RESOLVE = '#2e7d32';

function targetIcon(inConflict: boolean): L.DivIcon {
  return L.divIcon({
    className: `radar-target${inConflict ? ' conflict' : ''}`,
    html: '',
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });
}

export function MapView() {
  const sim = useStore((s) => s.sim);
  const selectedId = useStore((s) => s.selectedConflictId);
  const options = useStore((s) => s.resolutionOptions);
  const conflicts = sim.conflicts;

  const conflictAircraft = new Set(
    conflicts.flatMap((c) => [c.aircraftA, c.aircraftB]),
  );
  const selected = conflicts.find((c) => c.id === selectedId);
  const previewOption = options.find((o) => o.resolvesConflict) ?? options[0];

  const center: LatLngExpression = [FRA_CENTER.lat, FRA_CENTER.lon];

  return (
    <MapContainer center={center} zoom={7} className="leaflet-container" zoomControl={false}>
      {/* Synthetic radar reticle: rings, sector spokes + codes, fixes */}
      <RadarOverlay />

      {/* Predicted trajectories */}
      {sim.aircraft
        .filter((a) => a.active)
        .map((a) => {
          const traj = sim.trajectories.get(a.id);
          if (!traj || traj.points.length === 0) return null;
          const inConflict = conflictAircraft.has(a.id);
          const color = inConflict ? CONFLICT : TRACK;
          const end = traj.points[traj.points.length - 1].position;
          return (
            <LayerGroup key={`traj-${a.id}`}>
              <Polyline
                positions={toLatLngs(traj)}
                pathOptions={{
                  color,
                  weight: 1.5,
                  opacity: 0.85,
                  dashArray: '6 6',
                  lineCap: 'round',
                }}
              />
              {/* Endpunkt der prognostizierten Bahn (20-min-Horizont) */}
              <CircleMarker
                center={[end.lat, end.lon]}
                radius={2.5}
                pathOptions={{ color, fillColor: color, fillOpacity: 1, weight: 1 }}
              />
            </LayerGroup>
          );
        })}

      {/* Resolution preview for the selected conflict */}
      {selected && previewOption && (
        <Polyline
          positions={toLatLngs(previewOption.resultingTrajectory)}
          pathOptions={{ color: RESOLVE, weight: 2, opacity: 0.9 }}
        />
      )}

      {/* History dots: recent past positions trailing each target */}
      {sim.aircraft
        .filter((a) => a.active)
        .map((a) => {
          const trail = sim.trails.get(a.id);
          if (!trail || trail.length < 2) return null;
          // Drop the most recent point (≈ current position, under the diamond).
          const dots = trail.slice(0, -1);
          return (
            <LayerGroup key={`hist-${a.id}`}>
              {dots.map((p, i) => (
                <CircleMarker
                  key={i}
                  center={[p.lat, p.lon]}
                  radius={1.6}
                  pathOptions={{
                    color: TRACK,
                    fillColor: TRACK,
                    fillOpacity: 0.25 + (0.5 * i) / dots.length,
                    weight: 0,
                  }}
                />
              ))}
            </LayerGroup>
          );
        })}

      {/* Aircraft radar-target diamonds (labels placed separately below) */}
      {sim.aircraft
        .filter((a) => a.active)
        .map((a) => (
          <Marker
            key={a.id}
            position={[a.position.lat, a.position.lon]}
            icon={targetIcon(conflictAircraft.has(a.id))}
            interactive={false}
            keyboard={false}
          />
        ))}

      {/* Deconflicted data-block labels + leader lines */}
      <AircraftLabels
        aircraft={sim.aircraft.filter((a) => a.active)}
        conflictAircraft={conflictAircraft}
        trajectories={sim.trajectories}
      />

      {/* Conflict location markers */}
      {conflicts.map((c) => (
        <CircleMarker
          key={`cf-${c.id}`}
          center={[c.conflictLocation.lat, c.conflictLocation.lon]}
          radius={10}
          pathOptions={{
            color: CONFLICT,
            fillColor: CONFLICT,
            fillOpacity: 0.1,
            weight: 1,
            dashArray: '3 3',
          }}
        >
          <Tooltip direction="top">Konfliktpunkt {c.aircraftA}/{c.aircraftB}</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
