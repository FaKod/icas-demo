// Dashboard metrics (requirement.md §12).
import { useStore } from '../app/store';

export function Dashboard() {
  const sim = useStore((s) => s.sim);
  const resolvedCount = useStore((s) => s.resolvedCount);
  const running = useStore((s) => s.running);

  const activeFlights = sim.aircraft.filter((a) => a.active).length;
  const activeConflicts = sim.conflicts.length;

  return (
    <div className="dashboard">
      <div className="metric">
        <div className="value">{activeFlights}</div>
        <div className="label">Aktive Flüge</div>
      </div>
      <div className="metric">
        <div className="value" style={{ color: activeConflicts ? 'var(--danger)' : undefined }}>
          {activeConflicts}
        </div>
        <div className="label">Aktuelle Konflikte</div>
      </div>
      <div className="metric">
        <div className="value" style={{ color: 'var(--ok)' }}>{resolvedCount}</div>
        <div className="label">Gelöste Konflikte</div>
      </div>
      <div className="metric">
        <div className="value">{running ? 1 : 0}</div>
        <div className="label">Laufende Simulationen</div>
      </div>
    </div>
  );
}
