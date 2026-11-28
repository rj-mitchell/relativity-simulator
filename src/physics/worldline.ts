/**
 * Piecewise-inertial worldlines described in the Station (lab) frame.
 *
 * Every observer is at rest before launch and after its last leg, and moves at a constant
 * velocity along each leg (velocity changes are instantaneous). That makes every query
 * exact: positions and proper time are linear within a segment, and slicing a worldline
 * with a plane of simultaneity or a light cone reduces to a linear or quadratic equation.
 */
import { gamma, type Event } from './lorentz';
import { type Vec2, dist, dot, len2, norm, sub } from './vec';

export const T_MIN = -1e4;
export const T_MAX = 1e4;

export interface Leg {
  /** Destination waypoint in Station coordinates (ly). */
  to: Vec2;
  /** Speed for this leg as a fraction of c. */
  speed: number;
  /** Time to wait at the waypoint after arriving (Station years). */
  wait: number;
}

export interface FlightPlan {
  start: Vec2;
  /** Station time of departure (yr). */
  launch: number;
  legs: Leg[];
}

export type SegmentKind = 'rest' | 'move';

export interface Segment {
  kind: SegmentKind;
  t0: number;
  t1: number;
  /** Position at t0. */
  p0: Vec2;
  /** Constant velocity during the segment. */
  v: Vec2;
  /** γ of the segment's velocity. */
  g: number;
  /** Proper time at t0 and t1. */
  tau0: number;
  tau1: number;
  /** Index of the plan leg this segment belongs to (−1 = before launch). */
  leg: number;
}

export interface Worldline {
  segs: Segment[];
}

export interface WorldState {
  t: number;
  r: Vec2;
  v: Vec2;
  tau: number;
  seg: Segment;
}

export function buildWorldline(plan: FlightPlan): Worldline {
  const segs: Segment[] = [];
  let t = plan.launch;
  let pos = { ...plan.start };
  // Clocks read Station time while at rest before launch (Einstein-synchronised in the Station frame).
  segs.push(restSeg(T_MIN, t, pos, T_MIN, -1));
  plan.legs.forEach((leg, i) => {
    const d = dist(pos, leg.to);
    const speed = Math.min(Math.max(leg.speed, 1e-4), 0.9999);
    if (d > 1e-9) {
      const dir = norm(sub(leg.to, pos));
      const v = { x: dir.x * speed, y: dir.y * speed };
      const dur = d / speed;
      const g = gamma(speed);
      const tau0 = segs[segs.length - 1].tau1;
      segs.push({ kind: 'move', t0: t, t1: t + dur, p0: pos, v, g, tau0, tau1: tau0 + dur / g, leg: i });
      t += dur;
      pos = { ...leg.to };
    }
    if (leg.wait > 1e-9) {
      segs.push(restSeg(t, t + leg.wait, pos, segs[segs.length - 1].tau1, i));
      t += leg.wait;
    }
  });
  segs.push(restSeg(t, T_MAX, pos, segs[segs.length - 1].tau1, plan.legs.length));
  return { segs: mergeRests(segs) };
}

function restSeg(t0: number, t1: number, p: Vec2, tau0: number, leg: number): Segment {
  return { kind: 'rest', t0, t1, p0: { ...p }, v: { x: 0, y: 0 }, g: 1, tau0, tau1: tau0 + (t1 - t0), leg };
}

/** Merge consecutive rest segments at the same place and drop zero-length segments. */
function mergeRests(segs: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const s of segs) {
    if (s.t1 - s.t0 < 1e-12 && out.length > 0) continue;
    const prev = out[out.length - 1];
    if (prev && prev.kind === 'rest' && s.kind === 'rest' && dist(prev.p0, s.p0) < 1e-12) {
      prev.t1 = s.t1;
      prev.tau1 = s.tau1;
      continue;
    }
    out.push({ ...s });
  }
  return out;
}

export const posOnSeg = (s: Segment, t: number): Vec2 => ({
  x: s.p0.x + s.v.x * (t - s.t0),
  y: s.p0.y + s.v.y * (t - s.t0),
});
export const tauOnSeg = (s: Segment, t: number): number => s.tau0 + (t - s.t0) / s.g;

/** Segment containing Station time t, using the half-open interval [t0, t1) so a turn picks the new leg. */
export function segAt(wl: Worldline, t: number): Segment {
  const segs = wl.segs;
  let lo = 0;
  let hi = segs.length - 1;
  if (t <= segs[0].t0) return segs[0];
  if (t >= segs[hi].t0) return segs[hi];
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segs[mid].t0 <= t) lo = mid;
    else hi = mid - 1;
  }
  return segs[lo];
}

export function stateAt(wl: Worldline, t: number): WorldState {
  const seg = segAt(wl, t);
  return { t, r: posOnSeg(seg, t), v: seg.v, tau: tauOnSeg(seg, t), seg };
}

export function eventAt(wl: Worldline, t: number): Event {
  const r = posOnSeg(segAt(wl, t), t);
  return { t, x: r.x, y: r.y };
}

/** Station time at which the observer's own clock reads tau. */
export function tAtTau(wl: Worldline, tau: number): number {
  const segs = wl.segs;
  let seg = segs[segs.length - 1];
  for (const s of segs) {
    if (tau < s.tau1) {
      seg = s;
      break;
    }
  }
  return seg.t0 + (tau - seg.tau0) * seg.g;
}

/**
 * Where the worldline crosses the plane of simultaneity through event E for a frame moving
 * with velocity u (in Station coordinates): the event with t − u·r = tE − u·rE.
 * Returns Station time. f(t) = t − u·r(t) is strictly increasing on any timelike worldline.
 */
export function intersectSimultaneity(wl: Worldline, E: Event, u: Vec2): number {
  const K = E.t - (u.x * E.x + u.y * E.y);
  const segs = wl.segs;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const last = i === segs.length - 1;
    // f(t) on this segment: t − u·(p0 + v(t − t0)) − K  =  (1 − u·v) t − u·p0 + (u·v) t0 − K
    const uv = dot(u, s.v);
    const end = s.t1 - dot(u, posOnSeg(s, s.t1)) - K;
    if (end >= 0 || last) {
      return (K + dot(u, s.p0) - uv * s.t0) / (1 - uv);
    }
  }
  return E.t;
}

/**
 * Where the worldline crosses the light cone of event E.
 * dir = −1 for the past cone (light emitted on the worldline that reaches E),
 * dir = +1 for the future cone (light from E that reaches the worldline).
 * Returns Station time.
 */
export function intersectLightCone(wl: Worldline, E: Event, dir: -1 | 1): number {
  const segs = wl.segs;
  const rE = { x: E.x, y: E.y };
  // H(t) = (t − tE) − dir·|r(t) − rE| is strictly increasing on a timelike worldline and
  // vanishes exactly on the requested cone.
  const H = (s: Segment, t: number) => t - E.t - dir * Math.sqrt(len2(sub(posOnSeg(s, t), rE)));
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const last = i === segs.length - 1;
    if (H(s, s.t1) >= 0 || last) {
      const lo = i === 0 ? Math.min(s.t0, E.t - 1e5) : s.t0;
      const hi = last ? Math.max(s.t1, E.t + 1e5) : s.t1;
      const t = solveCone(s, E, dir);
      if (Number.isFinite(t) && t >= lo - 1e-9 && t <= hi + 1e-9) return Math.min(Math.max(t, lo), hi);
      // Degenerate or ill-conditioned case: bisect the monotonic H on this segment.
      let a = lo;
      let b = hi;
      for (let k = 0; k < 200 && b - a > 1e-13 * (1 + Math.abs(a)); k++) {
        const m = 0.5 * (a + b);
        if (H(s, m) >= 0) b = m;
        else a = m;
      }
      return 0.5 * (a + b);
    }
  }
  return E.t;
}

/** Solve |a + v t − rE|² = (t − tE)² on a segment and pick the root on the requested cone. */
function solveCone(s: Segment, E: Event, dir: -1 | 1): number {
  // r(t) = a + v t with a = p0 − v t0; w = a − rE.
  const w = { x: s.p0.x - s.v.x * s.t0 - E.x, y: s.p0.y - s.v.y * s.t0 - E.y };
  const A = len2(s.v) - 1; // < 0
  const B = 2 * (dot(w, s.v) + E.t);
  const C = len2(w) - E.t * E.t;
  const disc = Math.max(0, B * B - 4 * A * C);
  const sq = Math.sqrt(disc);
  // Numerically stable roots.
  const q = -0.5 * (B + Math.sign(B || 1) * sq);
  if (Math.abs(q) < 1e-300) return -B / (2 * A);
  const r1 = q / A;
  const r2 = C / q;
  const lo = Math.min(r1, r2);
  const hi = Math.max(r1, r2);
  return dir < 0 ? lo : hi;
}

/** Station time when this worldline's clock first reads each multiple of `step` in [tauLo, tauHi]. */
export function tickEvents(wl: Worldline, step: number, tauLo: number, tauHi: number): { tau: number; e: Event }[] {
  const out: { tau: number; e: Event }[] = [];
  const k0 = Math.ceil(tauLo / step - 1e-9);
  const k1 = Math.floor(tauHi / step + 1e-9);
  for (let k = k0; k <= k1; k++) {
    const tau = k * step;
    out.push({ tau, e: eventAt(wl, tAtTau(wl, tau)) });
  }
  return out;
}
