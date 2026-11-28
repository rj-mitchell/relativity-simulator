/**
 * The simulated world: three observers, their worldlines, and the notable events
 * (manoeuvres and meetings). Everything here is computed once per flight-plan change.
 */
import { type Event } from './lorentz';
import { type Vec2, dist, sub, dot, len2 } from './vec';
import {
  segAt,
  type FlightPlan,
  type Worldline,
  buildWorldline,
  eventAt,
  intersectLightCone,
  posOnSeg,
  stateAt,
} from './worldline';

export type ObserverId = 'station' | 'ship1' | 'ship2';
export const OBSERVER_IDS: ObserverId[] = ['station', 'ship1', 'ship2'];
export const SHIP_IDS: ('ship1' | 'ship2')[] = ['ship1', 'ship2'];

export interface ObserverInfo {
  id: ObserverId;
  name: string;
  color: string;
  kind: 'station' | 'ship';
  /** The person aboard: the three are triplets, all 30 years old at launch. */
  crew: string;
}

export const OBSERVERS: Record<ObserverId, ObserverInfo> = {
  station: { id: 'station', name: 'Station', color: '#4fe3d0', kind: 'station', crew: 'Ben' },
  ship1: { id: 'ship1', name: 'Kestrel', color: '#ffb547', kind: 'ship', crew: 'Ava' },
  ship2: { id: 'ship2', name: 'Heron', color: '#ff6ad5', kind: 'ship', crew: 'Kai' },
};

/** Age of the crew member when their own clock reads tau (they were all 30 at launch, t = 0). */
export const LAUNCH_AGE = 30;
export const ageAt = (tau: number) => LAUNCH_AGE + tau;

export interface Plans {
  ship1: FlightPlan;
  ship2: FlightPlan;
}

/** launch/depart: leave rest · cruise: reach cruising speed · brake: start slowing · turn · arrive: come to rest. */
export type ManeuverKind = 'launch' | 'turn' | 'arrive' | 'depart' | 'cruise' | 'brake';

export interface Maneuver {
  observer: ObserverId;
  kind: ManeuverKind;
  e: Event;
  tau: number;
  /** Waypoint number (1-based) the manoeuvre happens at, 0 = start. */
  waypoint: number;
  speedBefore: number;
  speedAfter: number;
  /** A gentle course correction (e.g. a corner of a many-sided loop) not worth announcing. */
  minor: boolean;
  /** The ship reverses direction here. */
  reversal: boolean;
}

export interface Meeting {
  e: Event;
  participants: ObserverId[];
  /** Each participant's clock reading at the meeting. */
  taus: Partial<Record<ObserverId, number>>;
  /** True if they were together from the start (clocks synchronised). */
  initial: boolean;
  /** Closest approach distance (ly); 0 for a docking. */
  separation: number;
  /** True if they fly past each other rather than stopping together. */
  passing: boolean;
}

export interface World {
  plans: Plans;
  wl: Record<ObserverId, Worldline>;
  maneuvers: Maneuver[];
  meetings: Meeting[];
  /** Station time after which nothing new happens (used to size timelines). */
  tEnd: number;
  /** Engine proper acceleration (ly/yr²); Infinity = instant speed changes. */
  accel: number;
}

export const MEET_RADIUS = 0.06; // ly

export function buildWorld(plans: Plans, accel = Infinity): World {
  const wl: Record<ObserverId, Worldline> = {
    station: buildWorldline({ start: { x: 0, y: 0 }, launch: 0, legs: [] }),
    ship1: buildWorldline(plans.ship1, accel),
    ship2: buildWorldline(plans.ship2, accel),
  };
  const maneuvers = OBSERVER_IDS.flatMap((id) => findManeuvers(id, wl[id]));
  const meetings = findMeetings(wl);

  // Run long enough for every observer to have seen every manoeuvre and meeting.
  let tEnd = 1;
  for (const m of maneuvers) tEnd = Math.max(tEnd, m.e.t);
  for (const m of meetings) if (!m.initial) tEnd = Math.max(tEnd, m.e.t);
  const lastAction = tEnd;
  for (const id of OBSERVER_IDS) {
    for (const m of maneuvers) if (m.observer !== id) tEnd = Math.max(tEnd, intersectLightCone(wl[id], m.e, 1));
    for (const m of meetings) if (!m.initial) tEnd = Math.max(tEnd, intersectLightCone(wl[id], m.e, 1));
  }
  tEnd = Math.max(tEnd + 0.5, lastAction * 1.08 + 1);
  return { plans, wl, maneuvers, meetings, tEnd, accel };
}

function findManeuvers(id: ObserverId, w: Worldline): Maneuver[] {
  const out: Maneuver[] = [];
  const minorTurn = Math.cos((20 * Math.PI) / 180);
  for (let i = 1; i < w.segs.length; i++) {
    const a = w.segs[i - 1];
    const b = w.segs[i];
    const sa = Math.hypot(a.v.x, a.v.y);
    const sb = Math.hypot(b.v.x, b.v.y);
    let kind: ManeuverKind | null = null;
    let minor = false;
    const pa = a.phase;
    const pb = b.phase;
    if (pa === 'rest' && pb !== 'rest') kind = a.leg === -1 ? 'launch' : 'depart';
    else if (pa !== 'rest' && pb === 'rest') kind = 'arrive';
    else if (pa === 'brake' && pb === 'accel') kind = 'turn';
    else if (pb === 'brake' && pa !== 'brake') kind = 'brake';
    else if (pa === 'accel' && pb === 'cruise') kind = 'cruise';
    else if (pb === 'arc' && pa !== 'arc') {
      kind = 'turn';
      minor = (b.arc ?? 0) < (20 * Math.PI) / 180;
    } else if (pa === 'cruise' && pb === 'cruise') {
      // instant model: a change of velocity at a waypoint
      const cos = (a.v.x * b.v.x + a.v.y * b.v.y) / (sa * sb || 1);
      if (Math.abs(sa - sb) > 1e-6 || cos < 1 - 1e-9) {
        kind = 'turn';
        minor = Math.abs(sa - sb) < 1e-6 && cos > minorTurn;
      }
    }
    if (!kind) continue;
    out.push({
      observer: id,
      kind,
      e: { t: b.t0, x: b.p0.x, y: b.p0.y },
      tau: b.tau0,
      waypoint: kind === 'launch' ? 0 : a.kind === 'move' ? a.leg + 1 : b.leg,
      speedBefore: sa,
      speedAfter: sb,
      minor,
      reversal: (pa === 'brake' && pb === 'accel') || (a.v.x * b.v.x + a.v.y * b.v.y) < -0.5 * sa * sb,
    });
  }
  // a burn that reaches cruise speed is worth announcing with the speed it settles at
  for (const m of out) if (m.kind === 'cruise') m.speedAfter = Math.hypot(segAt(w, m.e.t + 1e-9).v.x, segAt(w, m.e.t + 1e-9).v.y);
  return out;
}

/** Find the times each pair of observers is (nearly) at the same place, then merge coincident ones. */
function findMeetings(wl: Record<ObserverId, Worldline>): Meeting[] {
  const pairs: [ObserverId, ObserverId][] = [
    ['station', 'ship1'],
    ['station', 'ship2'],
    ['ship1', 'ship2'],
  ];
  const raw: { a: ObserverId; b: ObserverId; t: number; sep: number; initial: boolean }[] = [];
  for (const [a, b] of pairs) {
    for (const m of pairMeetings(wl[a], wl[b])) raw.push({ a, b, ...m });
  }
  raw.sort((p, q) => p.t - q.t);
  const merged: Meeting[] = [];
  for (const r of raw) {
    const e = eventAt(wl[r.a], r.t);
    const existing = merged.find(
      (m) => m.initial === r.initial && Math.abs(m.e.t - r.t) < 0.02 && dist({ x: m.e.x, y: m.e.y }, { x: e.x, y: e.y }) < MEET_RADIUS * 2,
    );
    const target: Meeting = existing ?? { e, participants: [], taus: {}, initial: r.initial, separation: r.sep, passing: false };
    for (const id of [r.a, r.b]) {
      if (!target.participants.includes(id)) target.participants.push(id);
    }
    target.separation = Math.max(target.separation, r.sep);
    if (!existing) merged.push(target);
  }
  for (const m of merged) {
    m.participants.sort((p, q) => OBSERVER_IDS.indexOf(p) - OBSERVER_IDS.indexOf(q));
    for (const id of m.participants) m.taus[id] = stateAt(wl[id], m.e.t).tau;
    // passing if any two participants still have different velocities just afterwards
    const vs = m.participants.map((id) => stateAt(wl[id], m.e.t + 1e-6).v);
    m.passing = vs.some((a) => vs.some((b) => Math.hypot(a.x - b.x, a.y - b.y) > 1e-6));
  }
  return merged;
}

/**
 * Pairwise meetings: the relative position is piecewise linear in Station time, so on every
 * interval between breakpoints the closest approach has a closed form.
 */
function pairMeetings(A: Worldline, B: Worldline): { t: number; sep: number; initial: boolean }[] {
  const breaks = new Set<number>();
  for (const s of A.segs) breaks.add(s.t0);
  for (const s of B.segs) breaks.add(s.t0);
  const ts = [...breaks].sort((p, q) => p - q);
  ts.push(A.segs[A.segs.length - 1].t1);
  const out: { t: number; sep: number; initial: boolean }[] = [];
  let inside = false;
  let initial = false;
  let departT: number | null = null;
  let best = { t: 0, sep: Infinity };
  const flush = () => {
    // Observers docked together from the start: report the moment they part company.
    const t = initial ? Math.max(0, departT ?? 0) : best.t;
    out.push({ t, sep: initial || best.sep < 1e-6 ? 0 : best.sep, initial });
  };
  for (let i = 0; i < ts.length - 1; i++) {
    const t0 = ts[i];
    const t1 = ts[i + 1];
    if (t1 - t0 < 1e-12) continue;
    const sa = stateAt(A, t0);
    const sb = stateAt(B, t0);
    const d0 = sub(sa.r, sb.r);
    const dv = sub(sa.v, sb.v);
    // Separation |d0 + dv·s| for s in [0, T]; its minimum is at the clamped vertex of the parabola.
    const T = t1 - t0;
    const dv2 = len2(dv);
    const sMin = dv2 > 1e-15 ? Math.min(Math.max(-dot(d0, dv) / dv2, 0), T) : 0;
    const distAt = (s: number) => Math.hypot(d0.x + dv.x * s, d0.y + dv.y * s);
    const dMin = distAt(sMin);
    if (dMin < MEET_RADIUS) {
      if (!inside) {
        inside = true;
        initial = i === 0;
        departT = null;
        best = { t: t0 + sMin, sep: dMin };
      } else if (dMin < best.sep - 1e-9) {
        best = { t: t0 + sMin, sep: dMin };
      }
    }
    if (inside && departT === null && dv2 > 1e-15) departT = t0;
    if (inside && distAt(T) >= MEET_RADIUS) {
      inside = false;
      flush();
    }
  }
  if (inside) flush();
  return out;
}

export function maneuverLabel(m: Maneuver, you = false): string {
  const who = you ? 'You' : OBSERVERS[m.observer].name;
  const s = you ? '' : 's';
  const at = m.e.x === 0 && m.e.y === 0 ? 'the Station' : `waypoint ${m.waypoint}`;
  switch (m.kind) {
    case 'launch':
      return `${who} launch${you ? '' : 'es'}`;
    case 'depart':
      return `${who} leave${s} ${at}`;
    case 'arrive':
      return `${who} stop${s} at ${at}`;
    case 'turn':
      return m.reversal ? `${who} turn${s} around at ${at}` : `${who} turn${s} at ${at}`;
    case 'cruise':
      return `${who} reach${you ? '' : 'es'} ${m.speedAfter.toFixed(2)}c and cut${s} the engines`;
    case 'brake':
      return `${who} flip${s} and start${s} braking`;
  }
}

export function meetingLabel(m: Meeting): string {
  const names = m.participants.map((p) => OBSERVERS[p].name);
  const list = names.length > 2 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : names.join(' & ');
  return m.passing ? `${list} pass each other` : `${list} meet`;
}

export function positionAt(w: Worldline, t: number): Vec2 {
  return posOnSeg(stateAt(w, t).seg, t);
}
