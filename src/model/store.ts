import { create } from 'zustand';
import { buildWorld, type ObserverId, type Plans, type World } from '../physics/world';
import { handoverTau, tauAtLab, computeView, type View } from '../physics/view';
import type { FlightPlan } from '../physics/worldline';
import { PRESETS, clonePlans, EMPTY_PLANS } from './presets';

export type ShipId = 'ship1' | 'ship2';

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
  layers: Layers;
  diagramAxis: 'x' | 'y';
  mainView: 'map' | 'split' | 'diagram';
  editShip: ShipId;
  /** Click-to-add-waypoint mode on the map. */
  placing: boolean;
  helpOpen: boolean;
  /** Bumped to ask canvases to re-fit their cameras. */
  fitToken: number;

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
}

export function tauEnd(s: Pick<SimState, 'world' | 'pov'>): number {
  return tauAtLab(s.world, s.pov, s.world.tEnd);
}

const first = PRESETS[0];

export const useSim = create<SimState>((set, get) => ({
  plans: clonePlans(first.plans),
  world: buildWorld(clonePlans(first.plans)),
  presetId: first.id,
  modified: false,
  pov: first.pov,
  tau: 0,
  playing: false,
  speed: 1,
  loop: false,
  maths: false,
  layers: { pings: true, seen: true, trails: true, routes: true, othersNow: false, hyperbolas: false },
  diagramAxis: first.diagramAxis,
  mainView: typeof window !== 'undefined' && window.innerWidth < 1280 ? 'map' : 'split',
  editShip: 'ship1',
  placing: false,
  helpOpen: false,
  fitToken: 0,

  loadPreset(id) {
    const p = PRESETS.find((q) => q.id === id);
    if (!p) return;
    const plans = clonePlans(p.plans);
    set({
      plans,
      world: buildWorld(plans),
      presetId: id,
      modified: false,
      pov: p.pov,
      tau: 0,
      playing: false,
      diagramAxis: p.diagramAxis,
      speed: p.speed ?? 1,
      placing: false,
      fitToken: get().fitToken + 1,
    });
  },

  clearAll() {
    const plans = clonePlans(EMPTY_PLANS);
    set({ plans, world: buildWorld(plans), presetId: null, modified: true, tau: 0, playing: false, pov: 'station', fitToken: get().fitToken + 1 });
  },

  setPlan(ship, plan) {
    const plans = { ...get().plans, [ship]: plan };
    const world = buildWorld(plans);
    const s = get();
    set({ plans, world, modified: true, tau: Math.min(s.tau, tauEnd({ world, pov: s.pov })) });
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
