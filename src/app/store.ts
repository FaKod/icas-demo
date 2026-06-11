// Central application store (see development.md §3). Drives the tick loop,
// records frames for replay, and exposes user actions to the UI.
import { create } from 'zustand';
import type { Conflict, LogEntry, ResolutionOption } from '../domain/types';
import { getScenario, SCENARIOS } from '../scenarios';
import {
  applyResolution,
  initSimState,
  refreshAircraft,
  stepSimulation,
  type SimState,
} from './simulationController';
import { generateResolutions } from '../domain/resolution';
import { fetchLiveStates } from '../live/adsb';
import { buildLiveScenario, mergeLiveAircraft, LIVE_SCENARIO_ID } from '../live/liveTraffic';

/** Simulation seconds advanced per real-time tick. */
const TICK_DT_SEC = 5;
/** Real-time interval between ticks (ms). */
const TICK_INTERVAL_MS = 500;
/** How often live traffic is re-fetched from the ADS-B feed (ms). */
const LIVE_POLL_INTERVAL_MS = 30_000;

export type LiveStatus = 'idle' | 'loading' | 'live' | 'error';

type Mode = 'live' | 'replay';

interface RecordedFrame {
  state: SimState;
}

interface AppState {
  scenarioId: string;
  mode: Mode;
  running: boolean;
  sim: SimState;
  log: LogEntry[];
  selectedConflictId: string | null;
  resolutionOptions: ResolutionOption[];
  resolvedCount: number;

  // Replay
  recording: RecordedFrame[];
  replayIndex: number;

  // Live traffic
  liveStatus: LiveStatus;
  liveError: string | null;
  lastUpdatedMs: number | null;

  // internal
  _timer: ReturnType<typeof setInterval> | null;
  _pollTimer: ReturnType<typeof setInterval> | null;

  // actions
  loadScenario: (id: string) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  tick: () => void;
  selectConflict: (id: string | null) => void;
  chooseResolution: (option: ResolutionOption) => void;
  startReplay: () => void;
  setReplayIndex: (i: number) => void;
  loadLiveTraffic: () => Promise<void>;
  refreshLiveTraffic: () => Promise<void>;
  stopLive: () => void;
}

const scenarios = SCENARIOS;

export const useStore = create<AppState>((set, get) => {
  function bootstrap(id: string) {
    const scenario = getScenario(id) ?? scenarios[0];
    const { state, events } = initSimState(scenario);
    return { scenario, state, events };
  }

  const initial = bootstrap(scenarios[0].id);

  return {
    scenarioId: scenarios[0].id,
    mode: 'live',
    running: false,
    sim: initial.state,
    log: initial.events,
    selectedConflictId: null,
    resolutionOptions: [],
    resolvedCount: 0,
    recording: [{ state: initial.state }],
    replayIndex: 0,
    liveStatus: 'idle',
    liveError: null,
    lastUpdatedMs: null,
    _timer: null,
    _pollTimer: null,

    loadScenario: (id) => {
      get().pause();
      get().stopLive();
      const { state, events } = bootstrap(id);
      set({
        scenarioId: id,
        mode: 'live',
        sim: state,
        log: events,
        selectedConflictId: null,
        resolutionOptions: [],
        resolvedCount: 0,
        recording: [{ state }],
        replayIndex: 0,
      });
    },

    start: () => {
      if (get().running || get().mode === 'replay') return;
      const timer = setInterval(() => get().tick(), TICK_INTERVAL_MS);
      set({ running: true, _timer: timer });
    },

    pause: () => {
      const t = get()._timer;
      if (t) clearInterval(t);
      set({ running: false, _timer: null });
    },

    reset: () => {
      get().pause();
      get().loadScenario(get().scenarioId);
    },

    tick: () => {
      const { sim, log, recording } = get();
      const { state, events } = stepSimulation(sim, TICK_DT_SEC);

      const resolvedNow = events.filter((e) => e.type === 'conflict_resolved').length;

      set({
        sim: state,
        log: [...log, ...events],
        recording: [...recording, { state }],
        resolvedCount: get().resolvedCount + resolvedNow,
      });

      // Auto-stop when all flights have landed.
      if (state.aircraft.every((a) => !a.active)) get().pause();
    },

    selectConflict: (id) => {
      if (id === null) {
        set({ selectedConflictId: null, resolutionOptions: [] });
        return;
      }
      const { sim } = get();
      const conflict = sim.conflicts.find((c) => c.id === id);
      if (!conflict) {
        set({ selectedConflictId: id, resolutionOptions: [] });
        return;
      }
      const byId = new Map(sim.aircraft.map((a) => [a.id, a]));
      const options = generateResolutions(conflict, byId, sim.minima);

      // Log that proposals were generated (requirement.md §11).
      set((s) => ({
        selectedConflictId: id,
        resolutionOptions: options,
        log: [
          ...s.log,
          {
            timeSec: sim.timeSec,
            type: 'resolution_proposed',
            message: `${options.length} Lösungsvorschläge für ${id} erstellt`,
            payload: { conflictId: id },
          },
        ],
      }));
    },

    chooseResolution: (option) => {
      const { sim, log, recording } = get();
      const { state, events } = applyResolution(sim, option);
      set({
        sim: state,
        log: [...log, ...events],
        recording: [...recording, { state }],
        resolvedCount: get().resolvedCount + 1,
        selectedConflictId: null,
        resolutionOptions: [],
      });
    },

    startReplay: () => {
      get().stopLive();
      set({ mode: 'replay', replayIndex: 0 });
      const rec = get().recording;
      if (rec.length > 0) set({ sim: rec[0].state });
    },

    setReplayIndex: (i) => {
      const { recording } = get();
      const clamped = Math.max(0, Math.min(i, recording.length - 1));
      set({ replayIndex: clamped, sim: recording[clamped].state, mode: 'replay' });
    },

    loadLiveTraffic: async () => {
      get().pause();
      get().stopLive();
      set({ liveStatus: 'loading', liveError: null });
      try {
        const states = await fetchLiveStates();
        const { state, events } = initSimState(buildLiveScenario(states));
        set({
          scenarioId: LIVE_SCENARIO_ID,
          mode: 'live',
          sim: state,
          log: events,
          selectedConflictId: null,
          resolutionOptions: [],
          resolvedCount: 0,
          recording: [{ state }],
          replayIndex: 0,
          liveStatus: 'live',
          liveError: null,
          lastUpdatedMs: Date.now(),
        });
        get().start(); // dead-reckon between polls
        const poll = setInterval(() => get().refreshLiveTraffic(), LIVE_POLL_INTERVAL_MS);
        set({ _pollTimer: poll });
      } catch (e) {
        set({ liveStatus: 'error', liveError: e instanceof Error ? e.message : String(e) });
      }
    },

    refreshLiveTraffic: async () => {
      const s = get();
      // Never fight replay or a switched-away scenario.
      if (s.mode === 'replay' || s.scenarioId !== LIVE_SCENARIO_ID) return;
      try {
        const states = await fetchLiveStates();
        // Re-read sim: it may have advanced via tick() during the fetch.
        const next = mergeLiveAircraft(get().sim.aircraft, states);
        const { state, events } = refreshAircraft(get().sim, next);
        const resolvedNow = events.filter((e) => e.type === 'conflict_resolved').length;
        set((st) => ({
          sim: state,
          log: [...st.log, ...events],
          recording: [...st.recording, { state }],
          resolvedCount: st.resolvedCount + resolvedNow,
          lastUpdatedMs: Date.now(),
          liveStatus: 'live',
          liveError: null,
        }));
      } catch (e) {
        // Keep the last good picture; just flag the transient error.
        set({ liveError: e instanceof Error ? e.message : String(e) });
      }
    },

    stopLive: () => {
      const t = get()._pollTimer;
      if (t) clearInterval(t);
      get().pause();
      set({ _pollTimer: null, liveStatus: 'idle' });
    },
  };
});

export function activeConflicts(state: SimState): Conflict[] {
  return state.conflicts.filter((c) => c.status === 'active');
}
