/**
 * Special relativity in 2+1 dimensions with c = 1.
 * Distances are in light-years, times in years, speeds as a fraction of c.
 */
import type { Vec2 } from './vec';

/** A spacetime event: time t and position (x, y). */
export interface Event {
  t: number;
  x: number;
  y: number;
}

export function gamma(speed: number): number {
  return 1 / Math.sqrt(Math.max(1e-15, 1 - speed * speed));
}

/** Rapidity φ = artanh(β); rapidities add linearly for collinear boosts. */
export function rapidity(speed: number): number {
  return Math.atanh(Math.min(speed, 1 - 1e-15));
}

/** A pure Lorentz boost into the frame moving with velocity u (relative to the source frame). */
export interface Boost {
  u: Vec2;
  u2: number;
  g: number;
}

export function makeBoost(u: Vec2): Boost {
  const u2 = u.x * u.x + u.y * u.y;
  return { u: { x: u.x, y: u.y }, u2, g: gamma(Math.sqrt(u2)) };
}

export const IDENTITY_BOOST: Boost = makeBoost({ x: 0, y: 0 });

/**
 * Apply the boost to an event (linear map, shared origin).
 *   t' = γ (t − u·r)
 *   r' = r + [ (γ − 1)(u·r)/u² − γ t ] u
 */
export function boostEvent(b: Boost, e: Event): Event {
  if (b.u2 < 1e-18) return { t: e.t, x: e.x, y: e.y };
  const ur = b.u.x * e.x + b.u.y * e.y;
  const k = ((b.g - 1) * ur) / b.u2 - b.g * e.t;
  return { t: b.g * (e.t - ur), x: e.x + k * b.u.x, y: e.y + k * b.u.y };
}

export function inverse(b: Boost): Boost {
  return makeBoost({ x: -b.u.x, y: -b.u.y });
}

/** Transform a 3-velocity from the source frame into the boosted frame. */
export function transformVelocity(b: Boost, v: Vec2): Vec2 {
  const e = boostEvent(b, { t: 1, x: v.x, y: v.y });
  return { x: e.x / e.t, y: e.y / e.t };
}

/** Minkowski interval s² = Δt² − Δr² (positive = timelike). */
export function interval2(a: Event, b: Event): number {
  const dt = b.t - a.t;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return dt * dt - dx * dx - dy * dy;
}

/**
 * Relativistic Doppler factor (received frequency / emitted frequency) for a source
 * moving with velocity v in the receiver's rest frame, where n is the unit vector
 * from the source (at emission) towards the receiver.
 *   D = 1 / ( γ (1 − v·n) )
 */
export function dopplerFactor(v: Vec2, n: Vec2): number {
  const s2 = v.x * v.x + v.y * v.y;
  const g = 1 / Math.sqrt(Math.max(1e-15, 1 - s2));
  return 1 / (g * (1 - (v.x * n.x + v.y * n.y)));
}
