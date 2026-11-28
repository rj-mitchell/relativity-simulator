/**
 * Helpers for writing captions whose numbers come from the physics: find notable events in a
 * world (whatever the engine setting), and read ages, speeds and the like at any moment from
 * any point of view.
 */
import { computeView, tauWhenSeen, type View } from '../physics/view';
import { ageAt, type Maneuver, type ManeuverKind, type Meeting, type ObserverId, type World } from '../physics/world';
import { G, segAt, stateAt, type Phase } from '../physics/worldline';
import { fmt, fmtPct, fmtSpeed } from '../render/theme';

export const y1 = (v: number) => fmt(v, 1);

export function events(w: World, id: ObserverId, kind: ManeuverKind): Maneuver[] {
  return w.maneuvers.filter((m) => m.observer === id && m.kind === kind && !m.minor);
}

/** The moments a burn finishes: reaching cruise speed (or the instant a speed change happens). */
export function burnEnds(w: World, id: ObserverId): Maneuver[] {
  if (!Number.isFinite(w.accel)) return w.maneuvers.filter((m) => m.observer === id && (m.kind === 'launch' || m.kind === 'depart' || (m.kind === 'turn' && !m.minor)));
  const c = events(w, id, 'cruise');
  return c.length ? c : events(w, id, 'brake');
}

/** The moments a ship starts slowing down (or instantly reverses, in the idealised model). */
export function brakeStarts(w: World, id: ObserverId): Maneuver[] {
  if (!Number.isFinite(w.accel)) return w.maneuvers.filter((m) => m.observer === id && ((m.kind === 'turn' && !m.minor) || m.kind === 'arrive'));
  return events(w, id, 'brake');
}

export function launchOf(w: World, id: ObserverId): Maneuver | undefined {
  return w.maneuvers.find((m) => m.observer === id && m.kind === 'launch');
}

export function arrivalOf(w: World, id: ObserverId): Maneuver | undefined {
  const a = events(w, id, 'arrive');
  return a[a.length - 1];
}

export function turnarounds(w: World, id: ObserverId): Maneuver[] {
  return w.maneuvers.filter((m) => m.observer === id && m.kind === 'turn' && m.reversal);
}

export function meetings(w: World): Meeting[] {
  return w.meetings.filter((m) => !m.initial).sort((a, b) => a.e.t - b.e.t);
}

/** id's own clock at Station time t (for the Station itself that is just t). */
export function onClock(w: World, id: ObserverId, t: number): number {
  return stateAt(w.wl[id], t).tau;
}

/** The clock reading of `pov` when light from event `e` reaches it. */
export function seenAt(w: World, pov: ObserverId, e: Maneuver | Meeting): number {
  return tauWhenSeen(w, pov, e.e);
}

/** Station time at which a ship's x coordinate crosses a value (bisection on its flight). */
export function crossX(w: World, id: ObserverId, x: number, t0: number, t1: number): number {
  let a = t0;
  let b = t1;
  const fa = stateAt(w.wl[id], a).r.x - x;
  for (let i = 0; i < 80; i++) {
    const m = 0.5 * (a + b);
    const fm = stateAt(w.wl[id], m).r.x - x;
    if (Math.sign(fm) === Math.sign(fa)) a = m;
    else b = m;
  }
  return 0.5 * (a + b);
}

export function engineWords(w: World): string {
  if (!Number.isFinite(w.accel)) return 'In this idealised version, speed changes happen instantly.';
  const g = w.accel / G;
  return `Their engines push at ${g < 1.5 ? '1 g, the same as Earth’s gravity' : `${fmt(g, 0)} g`}, so building up speed takes time.`;
}

/** Everything a caption may want to quote, as seen by `pov` at its clock reading `tau`. */
export interface Ctx {
  w: World;
  pov: ObserverId;
  tau: number;
  v: View;
  /** Age now (by the POV's reckoning; the POV's own age for itself). */
  age(id: ObserverId): string;
  ageN(id: ObserverId): number;
  seenAge(id: ObserverId): string;
  rate(id: ObserverId): string;
  speed(id: ObserverId): string;
  /** POV's own speed relative to the Station (and the stars). */
  ownSpeed(): string;
  delay(id: ObserverId): string;
  doppler(id: ObserverId): string;
  squash(id: ObserverId): string;
  image(id: ObserverId): string;
  imageSide(id: ObserverId): string;
  /** Distance between two observers in the POV frame, now. */
  gap(a: ObserverId, b: ObserverId): string;
  gapN(a: ObserverId, b: ObserverId): number;
  /** What another observer's engine is doing at the POV's "now". */
  phase(id: ObserverId): Phase;
  at(tau: number): Ctx;
  as(pov: ObserverId, tau: number): Ctx;
}

export function ctx(w: World, pov: ObserverId, tau: number): Ctx {
  const v = computeView(w, pov, tau);
  const o = (id: ObserverId) => v.others[id];
  const pos = (id: ObserverId) => {
    const q = o(id);
    return q ? { x: q.calc.ep.x, y: q.calc.ep.y } : { x: v.frame.Ep.x, y: v.frame.Ep.y };
  };
  const ageN = (id: ObserverId) => ageAt(o(id) ? o(id)!.calc.tau : v.frame.tau);
  const gapN = (a: ObserverId, b: ObserverId) => Math.hypot(pos(a).x - pos(b).x, pos(a).y - pos(b).y);
  return {
    w,
    pov,
    tau,
    v,
    age: (id) => y1(ageN(id)),
    ageN,
    seenAge: (id) => y1(ageAt(o(id)!.seen.tau)),
    rate: (id) => fmtPct(o(id)!.calc.rate),
    speed: (id) => fmtSpeed(o(id)!.calc.speed),
    ownSpeed: () => fmtSpeed(Math.hypot(v.frame.u.x, v.frame.u.y)),
    delay: (id) => y1(o(id)!.seen.delay),
    doppler: (id) => fmtPct(o(id)!.seen.doppler),
    squash: (id) => fmtPct(o(id)!.calc.rate),
    image: (id) => fmtSpeed(o(id)!.seen.imageSpeed),
    imageSide: (id) => fmtSpeed(o(id)!.seen.imageSideways),
    gap: (a, b) => y1(gapN(a, b)),
    gapN,
    phase: (id) => (o(id) ? segAt(w.wl[id], o(id)!.calc.labT).phase : segAt(w.wl[pov], v.frame.E.t).phase),
    at: (t) => ctx(w, pov, t),
    as: (p, t) => ctx(w, p, t),
  };
}
