/** Geometry shared by the map and the spacetime diagram, expressed in the POV frame. */
import { boostEvent, type Event } from '../physics/lorentz';
import type { PovFrame } from '../physics/view';
import { type ObserverId, OBSERVER_IDS, type World } from '../physics/world';
import { eventAt, segAt, stateAt, tickEvents } from '../physics/worldline';
import type { Vec2 } from '../physics/vec';

/** Position, in the POV frame at the POV's "now", of a point that is at rest in the Station frame. */
export function restPointInFrame(f: PovFrame, P: Vec2): Vec2 {
  const t = f.E.t - (f.u.x * (f.E.x - P.x) + f.u.y * (f.E.y - P.y));
  const e = boostEvent(f.boost, { t, x: P.x, y: P.y });
  return { x: e.x, y: e.y };
}

/** Worldline breakpoints between Station times t0 and t1, transformed into the POV frame. */
export function worldlineInFrame(world: World, id: ObserverId, f: PovFrame, t0: number, t1: number): Event[] {
  const wl = world.wl[id];
  const pts: Event[] = [eventAt(wl, t0)];
  for (const s of wl.segs) if (s.t0 > t0 && s.t0 < t1) pts.push(eventAt(wl, s.t0));
  pts.push(eventAt(wl, t1));
  return pts.map((e) => boostEvent(f.boost, e));
}

export interface Tick {
  tau: number;
  e: Event;
}

const tickCache = new WeakMap<World, Record<ObserverId, Tick[]>>();

/** Each observer's clock ticks (every 1 yr of its proper time), as Station-frame events. */
export function ticksFor(world: World): Record<ObserverId, Tick[]> {
  let t = tickCache.get(world);
  if (!t) {
    t = {} as Record<ObserverId, Tick[]>;
    for (const id of OBSERVER_IDS) {
      const wl = world.wl[id];
      const tauHi = stateAt(wl, world.tEnd).tau;
      t[id] = tickEvents(wl, 1, -60, Math.ceil(tauHi) + 60);
    }
    tickCache.set(world, t);
  }
  return t;
}

/** The nose direction to draw for a ship: its direction of travel, or the last one if parked. */
export function labHeading(world: World, id: ObserverId, labT: number): Vec2 {
  const wl = world.wl[id];
  const s = segAt(wl, labT);
  if (s.kind === 'move') return unit(s.v);
  const idx = wl.segs.indexOf(s);
  for (let i = idx - 1; i >= 0; i--) if (wl.segs[i].kind === 'move') return unit(wl.segs[i].v);
  for (let i = idx + 1; i < wl.segs.length; i++) if (wl.segs[i].kind === 'move') return unit(wl.segs[i].v);
  return { x: 0, y: 1 };
}

function unit(v: Vec2): Vec2 {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
}
