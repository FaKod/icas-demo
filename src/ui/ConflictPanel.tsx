// Conflict list, details, and resolution options
// (requirement.md §5, §6, §7, §8, §9).
import { useStore } from '../app/store';
import { clock } from './format';

export function ConflictPanel() {
  const conflicts = useStore((s) => s.sim.conflicts);
  const selectedId = useStore((s) => s.selectedConflictId);
  const options = useStore((s) => s.resolutionOptions);
  const { selectConflict, chooseResolution } = useStore.getState();

  const selected = conflicts.find((c) => c.id === selectedId);

  return (
    <div>
      <h2 className="section-title">Konflikte ({conflicts.length})</h2>
      {conflicts.length === 0 && (
        <p style={{ color: 'var(--muted)', fontSize: 13 }}>Keine aktuellen Konflikte.</p>
      )}

      {conflicts.map((c) => (
        <div
          key={c.id}
          className={`conflict-item ${c.id === selectedId ? 'selected' : ''}`}
          onClick={() => selectConflict(c.id === selectedId ? null : c.id)}
        >
          <div className="pair">
            {c.aircraftA} ✕ {c.aircraftB}
          </div>
          <div className="meta">
            in {clock(c.timeToConflictSec)} · min {c.predictedMinSeparation.horizontalNm.toFixed(1)} NM
          </div>
        </div>
      ))}

      {selected && (
        <div className="detail" style={{ marginTop: 12 }}>
          <h2 className="section-title">Konfliktdetails</h2>
          <dl>
            <dt>Beteiligte</dt>
            <dd>{selected.aircraftA} / {selected.aircraftB}</dd>
            <dt>Aktueller Abstand</dt>
            <dd>{selected.currentSeparation.horizontalNm.toFixed(1)} NM</dd>
            <dt>Min. Abstand</dt>
            <dd>{selected.predictedMinSeparation.horizontalNm.toFixed(1)} NM</dd>
            <dt>Vertikal (min)</dt>
            <dd>{Math.round(selected.predictedMinSeparation.verticalFt)} ft</dd>
            <dt>Zeitpunkt</dt>
            <dd>T+{clock(selected.conflictTimeSec)}</dd>
          </dl>

          <h2 className="section-title" style={{ marginTop: 12 }}>
            Lösungsvorschläge ({options.length})
          </h2>
          {options.slice(0, 6).map((o) => (
            <div key={o.id} className={`option ${o.resolvesConflict ? 'resolves' : ''}`}>
              <span>{o.label}</span>
              <span className="sep">
                {o.resultingMinSeparation.horizontalNm === Infinity
                  ? '—'
                  : `${o.resultingMinSeparation.horizontalNm.toFixed(1)} NM`}
                <button
                  style={{ marginLeft: 8, padding: '2px 8px' }}
                  onClick={() => chooseResolution(o)}
                >
                  Anwenden
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
