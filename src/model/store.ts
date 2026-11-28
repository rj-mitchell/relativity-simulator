import { create } from 'zustand';
import { buildWorld, type ObserverId, type Plans, type World } from '../physics/world';
import { G } from '../physics/worldline';
import { handoverTau, tauAtLab, computeView, type View } from '../physics/view';
import type { FlightPlan } from '../physics/worldline';
import { PRESETS, clonePlans, EMPTY_PLANS } from './presets';
import { TOURS } from './tours';

export type ShipId = 'ship1' | 'ship2';

export type EngineId = '1g' | '3g' | '10g' | 'instant';
export const ENGINES: { id: EngineId; label: string; accel: number; note: string }[] = [
  { id: '1g', label: '1 g', accel: G, note: 'A steady 1 g push: the crew feel their normal weight. Reaching 0.8c takes over a year.' },
  { id: '3g', label: '3 g', accel: 3 * G, note: 'Three times Earth gravity: hard on the crew, but quicker to reach speed.' },
  { id: '10g', label: '10 g', accel: 10 * G, note: 'A brutal 10 g. Speed changes take weeks rather than years.' },
  { id: 'instant', label: 'Instant', accel: Infinity, note: 'Idealised textbook version: speed changes happen instantly.' },
];
export const engineAccel = (id: EngineId) => ENGINES.find((e) => e.id === id)!.accel;

export type MainView = 'map' | 'cockpit' | 'split' | 'diagram';

/** Views available in each mode. */
export const VIEWS: { id: MainView; label: string; advanced: boolean }[] = [
  { id: 'map', label: 'Map', advanced: false },
  { id: 'cockpit', label: 'Ship’s window', advanced: false },
  { id: 'split', label: 'Map + spacetime', advanced: true },
  { id: 'diagram', label: 'Spacetime', advanced: true },
];

export interface Layers {
  pings: boolean;
  seen: boolean;
  trails: boolean;
  routes: boolean;
  othersNow: boolean;
  hyperbolas: boolean;
}

export interface SimState {
  plans: Plans;
  world: World;
  presetId: string | null;
  modified: boolean;
  pov: ObserverId;
  tau: number;
  playing: boolean;
  /** Playback rate in POV-years per real second. */
  speed: number;
  loop: boolean;
  maths: boolean;
  /** Advanced mode shows the spacetime diagram, the maths and the detailed numbers. */
  advanced: boolean;
  /** How hard the ships' engines push. */
  engine: EngineId;
  layers: Layers;
  diagramAxis: 'x' | 'y';
  mainView: MainView;
  editShip: ShipId;
  /** Click-to-add-waypoint mode on the map. */
  placing: boolean;
  helpOpen: boolean;
  /** Bumped to ask canvases to re-fit their cameras. */
  fitToken: number;
  /** Active guided tour: which step, and whether playback is still travelling to it. */
  tour: { id: string; step: number; travelling: boolean } | null;
  /** While travelling to a tour step, playback stops when the POV clock reaches this. */
  tourTarget: number | null;

  loadPreset(id: string): void;
  clearAll(): void;
  setPlan(ship: ShipId, plan: FlightPlan): void;
  setPov(pov: ObserverId): void;
  setTau(tau: number): void;
  setPlaying(p: boolean): void;
  togglePlay(): void;
  setSpeed(s: number): void;
  set<K extends keyof SimState>(key: K, value: SimState[K]): void;
  toggleLayer(k: keyof Layers): void;
  setEngine(id: EngineId): void;
  startTour(id: string): void;
  tourGo(step: number, animate: boolean): void;
  endTour(): void;
  setAdvanced(on: boolean): void;
}

export function tauEnd(s: Pick<SimState, 'world' | 'pov'>): number {
  return tauAtLab(s.world, s.pov, s.world.tEnd);
}

const first = PRESETS[0];

export const useSim = create<SimState>((set, get) => ({
  plans: clonePlans(first.plans),
  world: buildWorld(clonePlans(first.plans), engineAccel(first.engine ?? '1g')),
  presetId: first.id,
  modified: false,
  pov: first.pov,
  tau: 0,
  playing: false,
  speed: 1,
  loop: false,
  maths: false,
  advanced: false,
  engine: first.engine ?? '1g',
  layers: { pings: true, seen: true, trails: true, routes: true, othersNow: false, hyperbolas: false },
  diagramAxis: first.diagramAxis,
  mainView: 'map',
  editShip: 'ship1',
  placing: false,
  helpOpen: false,
  fitToken: 0,
  tour: null,
  tourTarget: null,

  loadPreset(id) {
    const p = PRESETS.find((q) => q.id === id);
    if (!p) return;
    const plans = clonePlans(p.plans);
    const engine = p.engine ?? '1g';
    set({
      plans,
      engine,
      world: buildWorld(plans, engineAccel(engine)),
      presetId: id,
      modified: false,
      pov: p.pov,
      tau: 0,
      playing: false,
      diagramAxis: p.diagramAxis,
      speed: p.speed ?? 1,
      placing: false,
      fitToken: get().fitToken + 1,
      tour: null,
      tourTarget: null,
    });
  },

  clearAll() {
    const plans = clonePlans(EMPTY_PLANS);
    set({ plans, world: buildWorld(plans, engineAccel(get().engine)), presetId: null, modified: true, tau: 0, playing: false, pov: 'station', fitToken: get().fitToken + 1 });
  },

  setPlan(ship, plan) {
    const plans = { ...get().plans, [ship]: plan };
    const world = buildWorld(plans, engineAccel(get().engine));
    const s = get();
    set({ plans, world, modified: true, tau: Math.min(s.tau, tauEnd({ world, pov: s.pov })), tour: null, tourTarget: null });
  },

  setPov(pov) {
    const s = get();
    if (pov === s.pov) return;
    const tau = handoverTau(s.world, s.pov, s.tau, pov);
    set({
      pov,
      tau: Math.max(0, Math.min(tau, tauEnd({ world: s.world, pov }))),
      placing: pov === 'station' ? s.placing : false,
      fitToken: s.fitToken + 1,
    });
  },

  setTau(tau) {
    const s = get();
    set({ tau: Math.max(0, Math.min(tau, tauEnd(s))) });
  },

  setPlaying(p) {
    const s = get();
    if (p && s.tau >= tauEnd(s) - 1e-6) set({ tau: 0 });
    set({ playing: p });
  },
  togglePlay() {
    get().setPlaying(!get().playing);
  },
  setSpeed(speed) {
    set({ speed });
  },
  set(key, value) {
    set({ [key]: value } as Partial<SimState>);
  },
  startTour(id) {
    get().loadPreset(id);
    set({ tour: { id, step: 0, travelling: false } });
    get().tourGo(0, false);
  },
  tourGo(step, animate) {
    const s = get();
    const steps = s.tour ? TOURS[s.tour.id] : null;
    if (!s.tour || !steps || step < 0 || step >= steps.length) return;
    const st = steps[step];
    if (st.view) set({ mainView: st.view });
    if (st.pov !== get().pov) get().setPov(st.pov);
    const now = get().tau;
    const end = tauEnd(get());
    const target = Math.max(0, Math.min(st.at(get().world), end));
    if (animate && target > now + 0.01 && target - now < 30) {
      set({ tour: { id: s.tour.id, step, travelling: true }, tourTarget: target, playing: true });
    } else {
      set({ tour: { id: s.tour.id, step, travelling: false }, tourTarget: null, playing: false, tau: target });
    }
  },
  endTour() {
    set({ tour: null, tourTarget: null, playing: false });
  },
  setEngine(id) {
    const s = get();
    if (id === s.engine) return;
    const world = buildWorld(s.plans, engineAccel(id));
    set({ engine: id, world, tau: Math.min(s.tau, tauEnd({ world, pov: s.pov })), tour: null, tourTarget: null, playing: false });
  },
  setAdvanced(on) {
    const s = get();
    const mainView = !on && (s.mainView === 'split' || s.mainView === 'diagram') ? 'map' : on && s.mainView === 'map' && window.innerWidth >= 1280 ? 'split' : s.mainView;
    set({ advanced: on, mainView, maths: on ? s.maths : false });
  },
  toggleLayer(k) {
    set({ layers: { ...get().layers, [k]: !get().layers[k] } });
  },
}));

/** Memoised view of the current moment (shared by every panel and canvas in a frame). */
let cache: { world: World; pov: ObserverId; tau: number; view: View } | null = null;
export function currentView(s: Pick<SimState, 'world' | 'pov' | 'tau'>): View {
  if (cache && cache.world === s.world && cache.pov === s.pov && cache.tau === s.tau) return cache.view;
  const view = computeView(s.world, s.pov, s.tau);
  cache = { world: s.world, pov: s.pov, tau: s.tau, view };
  return view;
}

// Test hook: `?debug` exposes the store for scripted screenshots.
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')) {
  (window as unknown as { __sim: typeof useSim }).__sim = useSim;
}

/** A stable number per scenario, used to vary the decorative nebula. */
export function sceneSeed(presetId: string | null): number {
  const id = presetId ?? 'custom';
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
