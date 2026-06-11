// Scenario selection and simulation controls (requirement.md §2, §13).
import { useStore } from '../app/store';
import { SCENARIOS } from '../scenarios';
import { clock } from './format';

export function ControlBar() {
  const scenarioId = useStore((s) => s.scenarioId);
  const running = useStore((s) => s.running);
  const mode = useStore((s) => s.mode);
  const timeSec = useStore((s) => s.sim.timeSec);
  const liveStatus = useStore((s) => s.liveStatus);
  const liveError = useStore((s) => s.liveError);
  const lastUpdatedMs = useStore((s) => s.lastUpdatedMs);
  const aircraftCount = useStore((s) => s.sim.aircraft.length);
  const { loadScenario, start, pause, reset, startReplay, loadLiveTraffic, stopLive } =
    useStore.getState();

  const isLive = liveStatus === 'live';
  const agoSec = lastUpdatedMs ? Math.floor((Date.now() - lastUpdatedMs) / 1000) : 0;

  return (
    <>
      <select
        value={scenarioId}
        onChange={(e) => loadScenario(e.target.value)}
        title="Demo-Szenario"
      >
        {SCENARIOS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
        {isLive && <option value="live-frankfurt">Live – Frankfurt</option>}
      </select>

      {running ? (
        <button onClick={pause}>⏸ Pause</button>
      ) : (
        <button className="primary" onClick={start} disabled={mode === 'replay'}>
          ▶ Start
        </button>
      )}
      <button onClick={reset}>⟲ Reset</button>
      <button onClick={startReplay} title="Aufzeichnung abspielen">⏮ Replay</button>

      {isLive ? (
        <button onClick={stopLive} title="Live-Verkehr stoppen">⏹ Live stoppen</button>
      ) : (
        <button
          onClick={loadLiveTraffic}
          disabled={liveStatus === 'loading'}
          title="Echten ADS-B-Verkehr (Raum Frankfurt) laden"
        >
          {liveStatus === 'loading' ? '… lädt' : '🛰 Live – Frankfurt'}
        </button>
      )}

      <span className="clock">
        T+{clock(timeSec)} {mode === 'replay' ? '· REPLAY' : ''}
      </span>

      {isLive && lastUpdatedMs && (
        <span className="clock" title="Letzte ADS-B-Aktualisierung">
          🛰 {aircraftCount} · vor {agoSec}s
        </span>
      )}
      {liveStatus === 'error' && (
        <span className="live-error">Live-Fehler: {liveError}</span>
      )}
      {isLive && liveError && <span className="live-error">⚠ Update fehlgeschlagen</span>}
    </>
  );
}
