// Event log (requirement.md §11).
import { useStore } from '../app/store';
import { clock } from './format';

const LABELS: Record<string, string> = {
  flight_started: 'Start',
  conflict_detected: 'Konflikt',
  resolution_proposed: 'Vorschlag',
  conflict_resolved: 'Gelöst',
  flight_ended: 'Ende',
};

export function EventLogPanel() {
  const log = useStore((s) => s.log);
  const recent = [...log].reverse().slice(0, 50);

  return (
    <div>
      <h2 className="section-title">Ereignisprotokoll</h2>
      <div className="log">
        {recent.map((e, i) => (
          <div className="entry" key={`${e.timeSec}-${i}`}>
            <span className="t">T+{clock(e.timeSec)}</span>
            {e.message}
            <span className={`badge ${e.type}`}>{LABELS[e.type] ?? e.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
