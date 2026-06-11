// Replay scrubber (requirement.md §13).
import { useStore } from '../app/store';
import { clock } from './format';

export function ReplayBar() {
  const mode = useStore((s) => s.mode);
  const recording = useStore((s) => s.recording);
  const replayIndex = useStore((s) => s.replayIndex);
  const timeSec = useStore((s) => s.sim.timeSec);
  const { setReplayIndex } = useStore.getState();

  if (mode !== 'replay') return null;

  return (
    <div>
      <h2 className="section-title">Replay</h2>
      <div className="replay-bar">
        <button
          onClick={() => setReplayIndex(replayIndex - 1)}
          disabled={replayIndex <= 0}
        >
          ◀
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(0, recording.length - 1)}
          value={replayIndex}
          onChange={(e) => setReplayIndex(Number(e.target.value))}
        />
        <button
          onClick={() => setReplayIndex(replayIndex + 1)}
          disabled={replayIndex >= recording.length - 1}
        >
          ▶
        </button>
        <span className="clock">T+{clock(timeSec)}</span>
      </div>
    </div>
  );
}
