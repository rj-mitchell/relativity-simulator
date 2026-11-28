/**
 * Everything one observer knows "right now": the point-of-view (POV) frame and what it
 * calculates and sees of the other observers.
 *
 * A ship that changes velocity is not an inertial observer, so "its frame" means its
 * momentarily co-moving inertial frame (MCIF): the inertial frame in which it is at rest
 * at this instant. At a turn, the MCIF changes abruptly, and so does the ship's notion of
 * "now" far away. That jump is real physics (it resolves the twin paradox), not a glitch.
 */
import {
  type Boost,
  type Event,
  boostEvent,
  dopplerFactor,
  gamma,
  makeBoost,
  transformVelocity,
} from './lorentz';
import { type Vec2, len, norm, sub } from './vec';
import { type ObserverId, OBSERVER_IDS, type World } from './world';
import { intersectLightCone, intersectSimultaneity, segAt, stateAt, tAtTau } from './worldline';

export interface PovFrame {
  pov: ObserverId;
  /** POV's own clock reading. */
  tau: number;
  /** POV's current event in Station coordinates. */
  E: Event;
  /** POV's velocity in Station coordinates (defines its momentary rest frame). */
  u: Vec2;
  /** Station → POV-frame boost (shared origin at the Station's t = 0 event). */
  boost: Boost;
  /** POV's current event in POV-frame coordinates. */
  Ep: Event;
}

export interface Snapshot {
  /** Station time of the event. */
  labT: number;
  /** Clock reading of the observer at that event. */
  tau: number;
  /** Event in POV-frame coordinates. */
  ep: Event;
  /** Velocity in the POV frame. */
  vel: Vec2;
  speed: number;
  gamma: number;
}

export interface OtherView {
  id: ObserverId;
  /** The event on its worldline that the POV regards as simultaneous with "now". */
  calc: Snapshot & {
    /** Clock rate relative to the POV's clock as calculated in the POV frame (1/γ). */
    rate: number;
    /** Distance from POV in the POV frame. */
    distance: number;
  };
  /** The event whose light is reaching the POV right now. */
  seen: Snapshot & {
    /** Rate at which the POV sees its clock tick, relative to the POV's own clock (Doppler factor). */
    doppler: number;
    /** How long ago (POV time) the light left it; equals its distance at emission in ly. */
    delay: number;
    /** Apparent direction (unit vector, POV frame) — includes aberration. */
    dir: Vec2;
    /** Cosine of the angle between its velocity and the line of sight (POV frame). */
    cosTheta: number;
    /** Apparent speed of its image across your map: v / (1 − v·n), in units of c. */
    imageSpeed: number;
    /** The part of that apparent speed across your line of sight (what a telescope sees on the sky). */
    imageSideways: number;
  };
}

export interface View {
  frame: PovFrame;
  others: Record<ObserverId, OtherView | null>;
}

export function povFrame(world: World, pov: ObserverId, tau: number): PovFrame {
  const wl = world.wl[pov];
  const t = tAtTau(wl, tau);
  const s = stateAt(wl, t);
  const u = segAt(wl, t).v;
  const boost = makeBoost(u);
  const E = { t, x: s.r.x, y: s.r.y };
  return { pov, tau, E, u, boost, Ep: boostEvent(boost, E) };
}

function snapshot(world: World, id: ObserverId, labT: number, f: PovFrame): Snapshot {
  const s = stateAt(world.wl[id], labT);
  const ep = boostEvent(f.boost, { t: labT, x: s.r.x, y: s.r.y });
  const vel = transformVelocity(f.boost, s.v);
  const speed = len(vel);
  return { labT, tau: s.tau, ep, vel, speed, gamma: gamma(speed) };
}

export function computeView(world: World, pov: ObserverId, tau: number): View {
  const frame = povFrame(world, pov, tau);
  const others = {} as Record<ObserverId, OtherView | null>;
  for (const id of OBSERVER_IDS) {
    if (id === pov) {
      others[id] = null;
      continue;
    }
    const wl = world.wl[id];
    const tc = intersectSimultaneity(wl, frame.E, frame.u);
    const calc = snapshot(world, id, tc, frame);
    const ts = intersectLightCone(wl, frame.E, -1);
    const seen = snapshot(world, id, ts, frame);
    const toPov = sub({ x: frame.Ep.x, y: frame.Ep.y }, { x: seen.ep.x, y: seen.ep.y });
    const delay = frame.Ep.t - seen.ep.t;
    const n = norm(toPov);
    const doppler = dopplerFactor(seen.vel, n);
    const cosTheta = seen.speed > 1e-9 ? (seen.vel.x * n.x + seen.vel.y * n.y) / seen.speed : 0;
    // The image of a source moving with velocity v sweeps across the observer's frame at v / (1 − v·n).
    const k = 1 / (1 - (seen.vel.x * n.x + seen.vel.y * n.y));
    const imageSpeed = seen.speed * k;
    const imageSideways = Math.abs(seen.vel.x * n.y - seen.vel.y * n.x) * k;
    others[id] = {
      id,
      calc: {
        ...calc,
        rate: 1 / calc.gamma,
        distance: Math.hypot(calc.ep.x - frame.Ep.x, calc.ep.y - frame.Ep.y),
      },
      seen: { ...seen, doppler, delay, dir: { x: -n.x, y: -n.y }, cosTheta, imageSpeed, imageSideways },
    };
  }
  return { frame, others };
}

/** The clock reading of `pov` at the moment its worldline receives light from event P. */
export function tauWhenSeen(world: World, pov: ObserverId, P: Event): number {
  const t = intersectLightCone(world.wl[pov], P, 1);
  return stateAt(world.wl[pov], t).tau;
}

/** POV's clock reading at a Station-time instant on its own worldline. */
export function tauAtLab(world: World, id: ObserverId, t: number): number {
  return stateAt(world.wl[id], t).tau;
}

/**
 * When switching POV, find the new observer's clock reading at the event the old POV
 * regarded as simultaneous with its "now".
 */
export function handoverTau(world: World, from: ObserverId, tau: number, to: ObserverId): number {
  if (from === to) return tau;
  const f = povFrame(world, from, tau);
  const t = intersectSimultaneity(world.wl[to], f.E, f.u);
  return stateAt(world.wl[to], t).tau;
}
