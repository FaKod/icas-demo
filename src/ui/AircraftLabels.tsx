// Label (data-block) deconfliction overlay.
//
// Permanent labels pinned to a fixed side overlap badly once traffic gets
// dense (see the Frankfurt scenario). This component projects every aircraft
// to screen pixels and greedily places each data block in whichever of eight
// candidate positions overlaps least with the already-placed blocks, the other
// aircraft dots, and the viewport edges. A leader line links each block back to
// its dot so the association survives being pushed away. Placement is recomputed
// on pan/zoom/resize and on every simulation tick (positions change).
import { Fragment, useMemo, useState } from 'react';
import { Marker, Polyline, useMap, useMapEvents } from 'react-leaflet';
import * as L from 'leaflet';
import type { Aircraft, Trajectory } from '../domain/types';
import { deriveDataBlock } from '../domain/dataBlock';

// Data-block geometry, in screen pixels.
const W = 104; // block width
const H = 46; // block height
const DOT_R = 8; // aircraft marker radius
const GAP = 4; // gap between dot and block edge

interface Pt {
  x: number;
  y: number;
}
interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

// Candidate block-centre offsets relative to the dot, preferred order first.
// Right side is tried first to match the previous fixed placement.
const gapX = DOT_R + GAP + W / 2;
const gapY = DOT_R + GAP + H / 2;
const CANDIDATES: Pt[] = [
  { x: gapX, y: 0 }, // E
  { x: gapX, y: -gapY }, // NE
  { x: gapX, y: gapY }, // SE
  { x: 0, y: -gapY }, // N
  { x: 0, y: gapY }, // S
  { x: -gapX, y: -gapY }, // NW
  { x: -gapX, y: gapY }, // SW
  { x: -gapX, y: 0 }, // W
];

function boxAt(center: Pt, w: number, h: number): Box {
  return {
    x1: center.x - w / 2,
    y1: center.y - h / 2,
    x2: center.x + w / 2,
    y2: center.y + h / 2,
  };
}

function overlapArea(a: Box, b: Box): number {
  const ox = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
  const oy = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
  return ox * oy;
}

/** Area of `box` that falls outside the [0,0]–size viewport. */
function offScreenArea(box: Box, size: Pt): number {
  const total = (box.x2 - box.x1) * (box.y2 - box.y1);
  const inX = Math.max(0, Math.min(box.x2, size.x) - Math.max(box.x1, 0));
  const inY = Math.max(0, Math.min(box.y2, size.y) - Math.max(box.y1, 0));
  return total - inX * inY;
}

/** Point on the block's border along the line from its centre toward `target`. */
function borderPoint(center: Pt, target: Pt): Pt {
  const dx = target.x - center.x;
  const dy = target.y - center.y;
  const sx = dx === 0 ? Infinity : W / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : H / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: center.x + dx * s, y: center.y + dy * s };
}

interface Placement {
  a: Aircraft;
  inConflict: boolean;
  center: Pt;
  dot: Pt;
  border: Pt;
}

/** Greedy placement: high overlap penalties get pushed to a freer candidate. */
function deconflict(
  items: { a: Aircraft; dot: Pt; inConflict: boolean }[],
  size: Pt,
): Placement[] {
  const dotBoxes = items.map((it) => ({
    id: it.a.id,
    box: boxAt(it.dot, DOT_R * 2, DOT_R * 2),
  }));

  // Place conflict aircraft first (priority), then left-to-right for stability.
  const order = [...items].sort((p, q) => {
    if (p.inConflict !== q.inConflict) return p.inConflict ? -1 : 1;
    return p.dot.x - q.dot.x;
  });

  const placed: (Placement & { box: Box })[] = [];
  for (const it of order) {
    let best: Pt | null = null;
    let bestBox: Box | null = null;
    let bestPenalty = Infinity;

    CANDIDATES.forEach((off, idx) => {
      const center = { x: it.dot.x + off.x, y: it.dot.y + off.y };
      const box = boxAt(center, W, H);
      // Small per-candidate cost keeps the preferred order on ties.
      let penalty = idx * 0.5;
      penalty += offScreenArea(box, size) * 3;
      for (const p of placed) penalty += overlapArea(box, p.box);
      for (const db of dotBoxes) {
        if (db.id !== it.a.id) penalty += overlapArea(box, db.box) * 2;
      }
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        best = center;
        bestBox = box;
      }
    });

    const center = best!;
    placed.push({
      a: it.a,
      inConflict: it.inConflict,
      center,
      dot: it.dot,
      border: borderPoint(center, it.dot),
      box: bestBox!,
    });
  }
  return placed;
}

/** Joins non-empty cells with a single space. */
function row(...cells: string[]): string {
  return cells.filter(Boolean).join(' ');
}

// Builds the iCAS 3-line data block (see Docs/labels.png):
//   CALLSIGN  APPROACH  SEKTOR
//   ALT↑/↓RATE  CLEARED-FL  RUNWAY
//   GROUNDSPEED  DIRECT-TO-FIX
function labelHtml(a: Aircraft, traj?: Trajectory): string {
  const b = deriveDataBlock(a, traj);
  const appr = b.approachType ? `<span class="db-appr">${b.approachType}</span>` : '';
  const rwy = b.runway ? `<span class="db-rwy">${b.runway}</span>` : '';
  const sec = b.sector ? `<span class="db-sec">${b.sector}</span>` : '';
  const clr = b.clearedFL ? `<span class="db-clr">${b.clearedFL}</span>` : '';
  const fix = b.lateralFix ? `<span class="db-fix">${b.lateralFix}</span>` : '';
  const alt = `${b.altFL}${b.vertArrow}${b.vertRate}`;
  return (
    `<span class="db-l1">${row(`<strong>${b.callsign}</strong>`, appr, sec)}</span>` +
    `<span class="db-l2">${row(alt, clr, rwy)}</span>` +
    `<span class="db-l3">${row(b.groundSpeed, fix)}</span>`
  );
}

interface Props {
  aircraft: Aircraft[];
  conflictAircraft: Set<string>;
  trajectories: Map<string, Trajectory>;
}

export function AircraftLabels({ aircraft, conflictAircraft, trajectories }: Props) {
  const map = useMap();
  // A counter bumped on every view change forces re-projection + re-layout.
  const [viewTick, setViewTick] = useState(0);
  const bump = () => setViewTick((n) => n + 1);
  useMapEvents({ move: bump, zoom: bump, resize: bump });

  const placements = useMemo(() => {
    const size = map.getSize();
    const items = aircraft.map((a) => ({
      a,
      inConflict: conflictAircraft.has(a.id),
      dot: map.latLngToContainerPoint([a.position.lat, a.position.lon]),
    }));
    return deconflict(items, { x: size.x, y: size.y });
    // Re-run when aircraft change or the view moves (viewTick).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aircraft, conflictAircraft, map, viewTick]);

  return (
    <>
      {placements.map((pl) => {
        const dotLatLng = [pl.a.position.lat, pl.a.position.lon] as L.LatLngTuple;
        const borderLatLng = map.containerPointToLatLng([pl.border.x, pl.border.y]);
        const centerLatLng = map.containerPointToLatLng([pl.center.x, pl.center.y]);
        const icon = L.divIcon({
          className: `ac-label${pl.inConflict ? ' conflict' : ''}`,
          html: labelHtml(pl.a, trajectories.get(pl.a.id)),
          iconSize: [W, H],
          iconAnchor: [W / 2, H / 2],
        });
        return (
          <Fragment key={pl.a.id}>
            <Polyline
              positions={[dotLatLng, [borderLatLng.lat, borderLatLng.lng]]}
              pathOptions={{
                color: pl.inConflict ? '#c0392b' : '#5566aa',
                weight: 1,
                opacity: 0.7,
              }}
            />
            <Marker
              position={centerLatLng}
              icon={icon}
              interactive={false}
              keyboard={false}
            />
          </Fragment>
        );
      })}
    </>
  );
}
