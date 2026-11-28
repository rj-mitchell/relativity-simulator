/**
 * Worldlines described in the Station (lab) frame, stored as chains of straight segments.
 *
 * Two engine models build them:
 *  - Instant (idealised): constant velocity along each leg, velocity changes instantly.
 *  - Finite proper acceleration a: ships launch from rest, burn at constant proper
 *    acceleration, coast, flip and brake to stop where they must, and round gentle corners
 *    on arcs tight enough for the engine to hold. Along a straight burn γ grows linearly with
 *    distance (dγ/ds = a), which is exact hyperbolic motion: rapidity φ = a·τ,
 *    t = sinh(φ)/a, s = (cosh(φ) − 1)/a. Burns are sampled finely (Δφ ≤ 0.012) with exact
 *    times and proper times at every sample.
 *
 * Within a segment position and proper time are linear, so slicing a worldline with a plane
 * of simultaneity or a light cone reduces to a linear or quadratic equation.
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
/** What the engine is doing: at rest, speeding up, coasting, braking, or turning on an arc. */
export type Phase = 'rest' | 'accel' | 'cruise' | 'brake' | 'arc';

/** One g in light-years per year squared. */
export const G = 1.0327;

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
  phase: Phase;
  /** Unit direction of the engine's push (zero when coasting or at rest). */
  thrust: Vec2;
  /** Proper acceleration felt aboard (ly/yr²). */
  accel: number;
  /** For arc segments: the full turn angle of the corner (radians). */
  arc?: number;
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

export function buildWorldline(plan: FlightPlan, accel = Infinity): Worldline {
  return Number.isFinite(accel) && accel > 0 ? buildAccelerated(plan, accel) : buildInstant(plan);
}

function buildInstant(plan: FlightPlan): Worldline {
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
      segs.push({ kind: 'move', phase: 'cruise', thrust: { x: 0, y: 0 }, accel: 0, t0: t, t1: t + dur, p0: pos, v, g, tau0, tau1: tau0 + dur / g, leg: i });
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
  return { kind: 'rest', phase: 'rest', thrust: { x: 0, y: 0 }, accel: 0, t0, t1, p0: { ...p }, v: { x: 0, y: 0 }, g: 1, tau0, tau1: tau0 + (t1 - t0), leg };
}

const clampSpeed = (v: number) => Math.min(Math.max(v, 0.01), 0.9999);
const gammaOf = (v: number) => 1 / Math.sqrt(1 - v * v);

interface Elem {
  kind: 'line' | 'arc';
  len: number;
  /** Speed limit as a γ value. */
  cap: number;
  leg: number;
  a: Vec2;
  b: Vec2;
  c: Vec2;
  R: number;
  th0: number;
  sweep: number;
  turn: number;
}

/**
 * Finite-acceleration flight. The route is split into stretches between stops (start, end,
 * waits, and corners too sharp to take at speed). Along each stretch the speed profile is
 * the largest γ(s) allowed by the speed limits and by dγ/ds ≤ a in both directions, which
 * makes every burn exact constant-proper-acceleration (hyperbolic) motion.
 */
function buildAccelerated(plan: FlightPlan, A: number): Worldline {
  // waypoints, merging zero-length legs into waits
  const P: Vec2[] = [{ ...plan.start }];
  const caps: number[] = [];
  const legIdx: number[] = [];
  const wait: number[] = [0];
  plan.legs.forEach((l, i) => {
    if (dist(P[P.length - 1], l.to) < 1e-9) {
      wait[wait.length - 1] += Math.max(0, l.wait);
      return;
    }
    P.push({ ...l.to });
    caps.push(clampSpeed(l.speed));
    legIdx.push(i);
    wait.push(Math.max(0, l.wait));
  });
  const n = P.length - 1;
  const segs: Segment[] = [restSeg(T_MIN, plan.launch, P[0], T_MIN, -1)];
  let t = plan.launch;
  let tau = plan.launch;
  if (n === 0) {
    segs.push(restSeg(t, T_MAX, P[0], tau, plan.legs.length));
    return { segs: mergeRests(segs) };
  }

  // corners: stop, pass straight through, or round on an arc the engine can hold (a = γ²v²/R)
  interface Corner {
    stop: boolean;
    vc: number;
    R: number;
    T: number;
    theta: number;
    sign: number;
  }
  const corner: Corner[] = [];
  const dirOf = (j: number) => norm(sub(P[j + 1], P[j]));
  for (let j = 1; j < n; j++) {
    if (wait[j] > 1e-9) {
      corner[j] = { stop: true, vc: 0, R: 0, T: 0, theta: 0, sign: 0 };
      continue;
    }
    const da = dirOf(j - 1);
    const db = dirOf(j);
    const theta = Math.acos(Math.max(-1, Math.min(1, dot(da, db))));
    const vPass = Math.min(caps[j - 1], caps[j]);
    if (theta < 1e-5) {
      corner[j] = { stop: false, vc: vPass, R: 0, T: 0, theta: 0, sign: 0 };
      continue;
    }
    if (theta > Math.PI - 1e-3) {
      corner[j] = { stop: true, vc: 0, R: 0, T: 0, theta, sign: 0 };
      continue;
    }
    const Tmax = 0.5 * Math.min(dist(P[j - 1], P[j]), dist(P[j], P[j + 1]));
    const Rmax = Tmax / Math.tan(theta / 2);
    const q = A * Rmax;
    const vc = Math.min(vPass, Math.sqrt(q / (1 + q)));
    if (vc < 0.02) {
      corner[j] = { stop: true, vc: 0, R: 0, T: 0, theta, sign: 0 };
      continue;
    }
    const R = (vc * vc) / (1 - vc * vc) / A;
    corner[j] = { stop: false, vc, R, T: R * Math.tan(theta / 2), theta, sign: Math.sign(da.x * db.y - da.y * db.x) };
  }
  const stops = [0];
  for (let j = 1; j < n; j++) if (corner[j].stop) stops.push(j);
  stops.push(n);

  for (let si = 0; si < stops.length - 1; si++) {
    const j0 = stops[si];
    const j1 = stops[si + 1];
    // ── path elements for this stretch ──
    const elems: Elem[] = [];
    const blank = { c: { x: 0, y: 0 }, R: 0, th0: 0, sweep: 0, turn: 0 };
    for (let j = j0; j < j1; j++) {
      const d = dirOf(j);
      const cs = j === j0 ? null : corner[j];
      const ce = j + 1 === j1 ? null : corner[j + 1];
      const a = cs && cs.T > 0 ? { x: P[j].x + d.x * cs.T, y: P[j].y + d.y * cs.T } : P[j];
      const b = ce && ce.T > 0 ? { x: P[j + 1].x - d.x * ce.T, y: P[j + 1].y - d.y * ce.T } : P[j + 1];
      elems.push({ kind: 'line', len: dist(a, b), cap: gammaOf(caps[j]), leg: legIdx[j], a, b, ...blank });
      if (ce) {
        if (ce.T > 0) {
          const nl = { x: -d.y * ce.sign, y: d.x * ce.sign };
          const c = { x: b.x + nl.x * ce.R, y: b.y + nl.y * ce.R };
          elems.push({
            kind: 'arc',
            len: ce.R * ce.theta,
            cap: gammaOf(ce.vc),
            leg: legIdx[j + 1],
            a: b,
            b,
            c,
            R: ce.R,
            th0: Math.atan2(b.y - c.y, b.x - c.x),
            sweep: ce.sign * ce.theta,
            turn: ce.theta,
          });
        } else {
          elems.push({ kind: 'line', len: 0, cap: gammaOf(ce.vc), leg: legIdx[j + 1], a: b, b, ...blank });
        }
      }
    }
    // ── speed profile: γ(s) = min over caps and acceleration cones ──
    const m = elems.length;
    const sNode = [0];
    for (const e of elems) sNode.push(sNode[sNode.length - 1] + e.len);
    const gF: number[] = [1];
    for (let k = 1; k <= m; k++) {
      const nodeCap = k === m ? 1 : Math.min(elems[k - 1].cap, elems[k].cap);
      gF[k] = Math.min(nodeCap, gF[k - 1] + A * elems[k - 1].len);
    }
    const gB: number[] = [];
    gB[m] = 1;
    for (let k = m - 1; k >= 0; k--) gB[k] = Math.min(gF[k], gB[k + 1] + A * elems[k].len);

    const posAt = (e: Elem, u: number): Vec2 =>
      e.kind === 'line'
        ? { x: e.a.x + (e.b.x - e.a.x) * u, y: e.a.y + (e.b.y - e.a.y) * u }
        : { x: e.c.x + e.R * Math.cos(e.th0 + e.sweep * u), y: e.c.y + e.R * Math.sin(e.th0 + e.sweep * u) };

    let prev = { pos: P[j0], t, tau };
    const emit = (pos: Vec2, t1: number, tau1: number, k: number, e: Elem) => {
      const dt = t1 - prev.t;
      const dtau = tau1 - prev.tau;
      if (dt < 1e-12) return;
      const v = { x: (pos.x - prev.pos.x) / dt, y: (pos.y - prev.pos.y) / dt };
      const sp = Math.hypot(v.x, v.y);
      const vh = sp > 1e-12 ? { x: v.x / sp, y: v.y / sp } : { x: 0, y: 0 };
      const g = Math.max(1, dt / Math.max(dtau, 1e-15));
      // proper acceleration: tangential burn plus the centripetal push needed on an arc
      let fx = k > 0 ? vh.x * A : k < 0 ? -vh.x * A : 0;
      let fy = k > 0 ? vh.y * A : k < 0 ? -vh.y * A : 0;
      if (e.kind === 'arc' && e.R > 0) {
        const mid = posAt(e, 0.5);
        const toC = norm(sub(e.c, mid));
        const lat = (g * g * sp * sp) / e.R;
        fx += toC.x * lat;
        fy += toC.y * lat;
      }
      const fm = Math.hypot(fx, fy);
      segs.push({
        kind: 'move',
        phase: k > 0 ? 'accel' : k < 0 ? 'brake' : e.kind === 'arc' ? 'arc' : 'cruise',
        thrust: fm > 1e-12 ? { x: fx / fm, y: fy / fm } : { x: 0, y: 0 },
        accel: fm,
        arc: e.kind === 'arc' ? e.turn : undefined,
        t0: prev.t,
        t1,
        p0: prev.pos,
        v,
        g,
        tau0: prev.tau,
        tau1,
        leg: e.leg,
      });
      prev = { pos, t: t1, tau: tau1 };
    };

    for (let ei = 0; ei < m; ei++) {
      const e = elems[ei];
      if (e.len < 1e-12) continue;
      const s0 = sNode[ei];
      const s1 = sNode[ei + 1];
      const g0 = gB[ei];
      const g1 = gB[ei + 1];
      const C = e.cap;
      const pieces: { a: number; b: number; ga: number; gb: number; k: number }[] = [];
      const sUp = s0 + (C - g0) / A;
      const sDown = s1 - (C - g1) / A;
      if (sUp <= sDown) {
        if (sUp > s0 + 1e-12) pieces.push({ a: s0, b: sUp, ga: g0, gb: C, k: A });
        if (sDown > sUp + 1e-12) pieces.push({ a: sUp, b: sDown, ga: C, gb: C, k: 0 });
        if (s1 > sDown + 1e-12) pieces.push({ a: sDown, b: s1, ga: C, gb: g1, k: -A });
      } else {
        const sP = Math.min(s1, Math.max(s0, 0.5 * (s0 + s1) + (g1 - g0) / (2 * A)));
        const gP = g0 + A * (sP - s0);
        if (sP > s0 + 1e-12) pieces.push({ a: s0, b: sP, ga: g0, gb: gP, k: A });
        if (s1 > sP + 1e-12) pieces.push({ a: sP, b: s1, ga: gP, gb: g1, k: -A });
      }
      for (const pc of pieces) {
        const arcSteps = e.kind === 'arc' ? Math.ceil((Math.abs(e.sweep) * (pc.b - pc.a)) / e.len / 0.03) : 1;
        const t0 = prev.t;
        const tau0 = prev.tau;
        if (pc.k !== 0) {
          const f0 = Math.acosh(Math.max(1, pc.ga));
          const f1 = Math.acosh(Math.max(1, pc.gb));
          const steps = Math.max(1, arcSteps, Math.ceil(Math.abs(f1 - f0) / 0.012));
          for (let i = 1; i <= steps; i++) {
            const f = f0 + ((f1 - f0) * i) / steps;
            const sv = i === steps ? pc.b : pc.a + (Math.cosh(f) - pc.ga) / pc.k;
            emit(posAt(e, (sv - s0) / e.len), t0 + (Math.sinh(f) - Math.sinh(f0)) / pc.k, tau0 + (f - f0) / pc.k, pc.k, e);
          }
        } else {
          const v = Math.sqrt(1 - 1 / (pc.ga * pc.ga));
          for (let i = 1; i <= arcSteps; i++) {
            const sv = pc.a + ((pc.b - pc.a) * i) / arcSteps;
            const dt = (sv - pc.a) / v;
            emit(posAt(e, (sv - s0) / e.len), t0 + dt, tau0 + dt / pc.ga, 0, e);
          }
        }
      }
    }
    t = prev.t;
    tau = prev.tau;
    const p = P[j1];
    if (j1 < n && wait[j1] > 1e-9) {
      segs.push(restSeg(t, t + wait[j1], p, tau, legIdx[j1 - 1]));
      t += wait[j1];
      tau += wait[j1];
    }
  }
  segs.push(restSeg(t, T_MAX, P[n], tau, plan.legs.length));
  return { segs: mergeRests(segs) };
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
  const seg = wl.segs[firstIndex(wl.segs.length, (i) => tau < wl.segs[i].tau1)];
  return seg.t0 + (tau - seg.tau0) * seg.g;
}

/** Smallest i in [0, n) with pred(i) true for a monotone predicate (n − 1 if none). */
function firstIndex(n: number, pred: (i: number) => boolean): number {
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pred(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * Where the worldline crosses the plane of simultaneity through event E for a frame moving
 * with velocity u (in Station coordinates): the event with t − u·r = tE − u·rE.
 * Returns Station time. f(t) = t − u·r(t) is strictly increasing on any timelike worldline.
 */
export function intersectSimultaneity(wl: Worldline, E: Event, u: Vec2): number {
  const K = E.t - (u.x * E.x + u.y * E.y);
  const segs = wl.segs;
  // f(t) = t − u·r(t) − K increases along the worldline: find the segment where it crosses 0
  const i = firstIndex(segs.length, (j) => segs[j].t1 - dot(u, posOnSeg(segs[j], segs[j].t1)) - K >= 0);
  const s = segs[i];
  const uv = dot(u, s.v);
  return (K + dot(u, s.p0) - uv * s.t0) / (1 - uv);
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
  {
    const i = firstIndex(segs.length, (j) => H(segs[j], segs[j].t1) >= 0);
    const s = segs[i];
    const last = i === segs.length - 1;
    {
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
