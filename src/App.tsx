import { MapView } from './ui/MapView';
import { Dashboard } from './ui/Dashboard';
import { ControlBar } from './ui/ControlBar';
import { ConflictPanel } from './ui/ConflictPanel';
import { EventLogPanel } from './ui/EventLogPanel';
import { ReplayBar } from './ui/ReplayBar';
import { StatusBar } from './ui/StatusBar';

export function App() {
  return (
    <div className="app">
      <header className="topbar">
        <StatusBar />
        <div className="controls">
          <ControlBar />
        </div>
      </header>

      <div className="map-area">
        <MapView />
      </div>

      <aside className="sidebar">
        <Dashboard />
        <ReplayBar />
        <ConflictPanel />
        <EventLogPanel />
      </aside>
    </div>
  );
}
