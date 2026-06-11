// iCAS-style controller-working-position status/menu strip (see Docs/icas.jpg):
// two rows of (decorative) menu words, a live UTC clock in the centre, and the
// display-mode / role / operations-mode cluster on the right.
import { useEffect, useState } from 'react';
import { useStore } from '../app/store';
import { RANGE_NM } from '../domain/airspace';
import { clock } from './format';

// Decorative menu words, lifted from the reference screenshot. They are display
// chrome only — not wired to actions.
const ROW1 = ['HANDOVER', 'HOLD', 'CJS', 'CONFIG', 'LJW', 'DATA LINK'];
const ROW2 = ['FPL', 'SPM', 'CRD', 'COORD IN', 'COORD OUT', 'DEPARTURE', 'SNETS'];
const ROLE = 'ALBE';

function utcClock(): string {
  // The app (unlike a workflow) may read the wall clock.
  const d = new Date();
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

export function StatusBar() {
  const timeSec = useStore((s) => s.sim.timeSec);
  const mode = useStore((s) => s.mode);
  const liveStatus = useStore((s) => s.liveStatus);
  const aircraftCount = useStore((s) => s.sim.aircraft.length);

  const [now, setNow] = useState(utcClock());
  useEffect(() => {
    const t = setInterval(() => setNow(utcClock()), 1000);
    return () => clearInterval(t);
  }, []);

  const opMode =
    mode === 'replay'
      ? 'Replay Mode'
      : liveStatus === 'live'
        ? 'Full Operations Mode'
        : 'Simulation Mode';

  return (
    <div className="statusbar">
      <div className="sb-row">
        <span className="sb-tag">ASW&nbsp;1</span>
        {ROW1.map((m) => (
          <span key={m} className="sb-item">{m}</span>
        ))}
        <span className="sb-clock">{now}</span>
        <span className="sb-item">ROLES:&nbsp;{ROLE}</span>
        <span className="sb-item">DISPLAY MODE</span>
        <span className="sb-strong">{RANGE_NM} NM</span>
        <span className="sb-spacer" />
        <span className="sb-strong">{opMode}</span>
      </div>
      <div className="sb-row">
        <span className="sb-tag">ASW&nbsp;2</span>
        {ROW2.map((m) => (
          <span key={m} className="sb-item">{m}</span>
        ))}
        <span className="sb-item">T+{clock(timeSec)}</span>
        <span className="sb-spacer" />
        <span className="sb-item">TRACKS:&nbsp;{aircraftCount}</span>
      </div>
    </div>
  );
}
