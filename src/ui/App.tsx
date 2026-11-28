import { useEffect } from 'react';
import { useSim, tauEnd } from '../model/store';
import { Header } from './Header';
import { ScenarioPanel } from './ScenarioPanel';
import { PlanEditor } from './PlanEditor';
import { MapView } from './MapView';
import { DiagramView } from './DiagramView';
import { Timeline } from './Timeline';
import { ObserverPanel } from './ObserverPanel';
import { Toasts } from './Toasts';
import { HelpModal } from './HelpModal';
import type { ObserverId } from '../physics/world';

export function App() {
  usePlayback();
  useKeyboard();
  const mainView = useSim((s) => s.mainView);
  const helpOpen = useSim((s) => s.helpOpen);

  return (
    <div className="app">
      <Header />
      <div className="body">
        <div className="col left scroll">
          <ScenarioPanel />
          <PlanEditor />
        </div>
        <div className="col center">
          <div className={`panel stage ${mainView}`}>
            {mainView !== 'diagram' && <MapView />}
            {mainView !== 'map' && <DiagramView compact={mainView === 'split'} />}
            <Toasts />
          </div>
          <div className="panel">
            <Timeline />
          </div>
        </div>
        <div className="col right scroll">
          <ObserverPanel />
        </div>
      </div>
      {helpOpen && <HelpModal />}
    </div>
  );
}

function usePlayback() {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = useSim.getState();
      if (s.playing) {
        const end = tauEnd(s);
        let tau = s.tau + dt * s.speed;
        if (tau >= end) {
          if (s.loop) tau = 0;
          else {
            tau = end;
            useSim.setState({ playing: false });
          }
        }
        useSim.setState({ tau });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const s = useSim.getState();
      const povs: ObserverId[] = ['station', 'ship1', 'ship2'];
      switch (e.key) {
        case ' ':
          e.preventDefault();
          s.togglePlay();
          break;
        case 'ArrowRight':
          s.setTau(s.tau + (e.shiftKey ? 1 : 0.1));
          break;
        case 'ArrowLeft':
          s.setTau(s.tau - (e.shiftKey ? 1 : 0.1));
          break;
        case 'Home':
          s.setTau(0);
          break;
        case '1':
        case '2':
        case '3':
          s.setPov(povs[Number(e.key) - 1]);
          break;
        case 'm':
        case 'M':
          s.set('maths', !s.maths);
          break;
        case 'd':
        case 'D':
          s.set('mainView', s.mainView === 'map' ? 'split' : s.mainView === 'split' ? 'diagram' : 'map');
          break;
        case '?':
          s.set('helpOpen', !s.helpOpen);
          break;
        case 'Escape':
          if (s.helpOpen) s.set('helpOpen', false);
          else if (s.placing) s.set('placing', false);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
