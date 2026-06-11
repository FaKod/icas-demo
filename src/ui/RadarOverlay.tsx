// Synthetic radar reticle for the iCAS look: pale range rings, sector spokes with
// codes, and named fixes. Pure decoration driven by src/domain/airspace.ts — there
// is no real nav database behind it.
import { Circle, Polyline, Marker } from 'react-leaflet';
import * as L from 'leaflet';
import type { LatLngExpression } from 'leaflet';
import {
  FRA_CENTER,
  RANGE_NM,
  RANGE_RINGS_NM,
  SECTOR_CODES,
  FIXES,
} from '../domain/airspace';
import { destinationPoint } from '../domain/geo';

const NM_TO_M = 1852;
const CENTER: LatLngExpression = [FRA_CENTER.lat, FRA_CENTER.lon];
const LINE = '#8c9bbf'; // thin desaturated blue-grey, as on the real display

function ll(p: { lat: number; lon: number }): LatLngExpression {
  return [p.lat, p.lon];
}

export function RadarOverlay() {
  // Sector boundary spokes (between octants, every 45° offset by 22.5°).
  const spokes = Array.from({ length: 8 }, (_, k) =>
    destinationPoint(FRA_CENTER, 22.5 + 45 * k, RANGE_NM),
  );
  // Sector code labels at the middle of each octant.
  const codeLabels = SECTOR_CODES.map((code, k) => ({
    code,
    pos: destinationPoint(FRA_CENTER, 45 * k, RANGE_NM * 0.82),
  }));

  return (
    <>
      {RANGE_RINGS_NM.map((nm) => (
        <Circle
          key={`ring-${nm}`}
          center={CENTER}
          radius={nm * NM_TO_M}
          pathOptions={{ color: LINE, weight: 1, opacity: 0.55, fill: false, dashArray: '2 5' }}
        />
      ))}

      {spokes.map((end, i) => (
        <Polyline
          key={`spoke-${i}`}
          positions={[CENTER, ll(end)]}
          pathOptions={{ color: LINE, weight: 1, opacity: 0.4 }}
        />
      ))}

      {codeLabels.map(({ code, pos }) => (
        <Marker
          key={`sec-${code}`}
          position={ll(pos)}
          interactive={false}
          keyboard={false}
          icon={L.divIcon({ className: 'sector-code', html: code, iconSize: [28, 14], iconAnchor: [14, 7] })}
        />
      ))}

      {FIXES.map((f) => (
        <Marker
          key={`fix-${f.name}`}
          position={ll(f.pos)}
          interactive={false}
          keyboard={false}
          icon={L.divIcon({
            className: 'fix-marker',
            html: `<span class="fix-sym">▵</span><span class="fix-name">${f.name}</span>`,
            iconSize: [60, 14],
            iconAnchor: [6, 7],
          })}
        />
      ))}
    </>
  );
}
