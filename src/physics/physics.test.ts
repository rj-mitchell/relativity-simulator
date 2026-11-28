import { describe, expect, it } from 'vitest';
import { boostEvent, dopplerFactor, interval2, makeBoost, transformVelocity, inverse } from './lorentz';
import { buildWorld, type World } from './world';
import { computeView, handoverTau, tauWhenSeen } from './view';
import { PRESETS } from '../model/presets';
import { intersectLightCone, intersectSimultaneity, stateAt, tAtTau } from './worldline';

const preset = (id: string): World => buildWorld(PRESETS.find((p) => p.id === id)!.plans);

describe('Lorentz boosts', () => {
  it('preserves the interval and inverts cleanly', () => {
    const b = makeBoost({ x: 0.6, y: -0.5 });
    const a = { t: 1.2, x: 3, y: -2 };
    const c = { t: -4, x: 0.3, y: 7 };
    const a2 = boostEvent(b, a);
    const c2 = boostEvent(b, c);
    expect(interval2(a2, c2)).toBeCloseTo(interval2(a, c), 10);
    const back = boostEvent(inverse(b), a2);
    expect(back.t).toBeCloseTo(a.t, 10);
    expect(back.x).toBeCloseTo(a.x, 10);
    expect(back.y).toBeCloseTo(a.y, 10);
  });

  it('adds collinear velocities relativistically', () => {
    const v = transformVelocity(makeBoost({ x: 0.6, y: 0 }), { x: -0.6, y: 0 });
    expect(v.x).toBeCloseTo(-1.2 / 1.36, 10);
    expect(v.y).toBeCloseTo(0, 12);
  });

  it('gives the standard longitudinal and transverse Doppler factors', () => {
    expect(dopplerFactor({ x: 0.8, y: 0 }, { x: 1, y: 0 })).toBeCloseTo(3, 10);
    expect(dopplerFactor({ x: 0.8, y: 0 }, { x: -1, y: 0 })).toBeCloseTo(1 / 3, 10);
    expect(dopplerFactor({ x: 0.6, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(0.8, 10);
  });
});

describe('twin paradox preset', () => {
  const w = preset('twins');

  it('reunites everyone with the expected clock readings', () => {
    const reunion = w.meetings.find((m) => !m.initial && m.participants.length === 3)!;
    expect(reunion).toBeTruthy();
    expect(reunion.e.t).toBeCloseTo(10, 9);
    expect(reunion.taus.station).toBeCloseTo(10, 9);
    expect(reunion.taus.ship1).toBeCloseTo(6, 9);
    expect(reunion.taus.ship2).toBeCloseTo(8, 9);
  });

  it('has a single initial meeting with everyone docked', () => {
    const initial = w.meetings.filter((m) => m.initial);
    expect(initial).toHaveLength(1);
    expect(initial[0].participants).toHaveLength(3);
    expect(initial[0].e.t).toBeCloseTo(0, 9);
  });

  it('the Station sees the turnaround at t = 9 having seen 3 years of Kestrel', () => {
    const turn = w.maneuvers.find((m) => m.observer === 'ship1' && m.kind === 'turn')!;
    expect(turn.e.t).toBeCloseTo(5, 9);
    expect(tauWhenSeen(w, 'station', turn.e)).toBeCloseTo(9, 9);
    const v = computeView(w, 'station', 4.5);
    expect(v.others.ship1!.seen.tau).toBeCloseTo(1.5, 9);
    expect(v.others.ship1!.seen.doppler).toBeCloseTo(1 / 3, 9);
    expect(v.others.ship1!.calc.rate).toBeCloseTo(0.6, 9);
  });

  it('Kestrel calculates the Station clock running slow, then jumping at the turn', () => {
    const before = computeView(w, 'ship1', 2.999999);
    const after = computeView(w, 'ship1', 3.000001);
    const st0 = before.others.station!.calc;
    const st1 = after.others.station!.calc;
    expect(st0.rate).toBeCloseTo(0.6, 6);
    // Outbound: Station's "now" reads 3 × 0.6 = 1.8 yr; inbound, the line of simultaneity tips to 8.2 yr.
    expect(st0.tau).toBeCloseTo(1.8, 4);
    expect(st1.tau).toBeCloseTo(8.2, 4);
  });

  it('Kestrel sees the Station clock blink slowly then fast', () => {
    expect(computeView(w, 'ship1', 1).others.station!.seen.doppler).toBeCloseTo(1 / 3, 9);
    expect(computeView(w, 'ship1', 4).others.station!.seen.doppler).toBeCloseTo(3, 9);
  });

  it('handover keeps the simultaneous event', () => {
    expect(handoverTau(w, 'station', 5, 'ship1')).toBeCloseTo(3, 9);
    expect(handoverTau(w, 'ship1', 3.000001, 'station')).toBeCloseTo(8.2, 4);
  });
});

describe('race preset', () => {
  const w = preset('race');
  it('detects Kestrel passing Heron with the right clocks', () => {
    const pass = w.meetings.find((m) => !m.initial && m.participants.includes('ship1') && m.participants.includes('ship2'))!;
    expect(pass.e.t).toBeCloseTo(10 / 1.55, 6);
    expect(pass.taus.ship2).toBeCloseTo((10 / 1.55) * 0.8, 6);
    expect(pass.taus.ship1).toBeCloseTo((10 / 1.55) * Math.sqrt(1 - 0.95 ** 2), 6);
  });
  it('Kestrel ages 3.29 years', () => {
    const home = w.meetings.find((m) => !m.initial && m.participants.includes('ship1') && m.participants.includes('station'))!;
    expect(home.taus.ship1).toBeCloseTo((10 / 0.95) * Math.sqrt(1 - 0.95 ** 2), 6);
  });
});

describe('symmetric preset', () => {
  const w = preset('symmetric');
  it('each ship calculates the other at 0.88c', () => {
    const v = computeView(w, 'ship1', 5);
    expect(v.others.ship2!.calc.speed).toBeCloseTo(1.2 / 1.36, 9);
    expect(v.others.station!.calc.rate).toBeCloseTo(0.8, 9);
  });
});

describe('distant clock jump', () => {
  const w = preset('jump');
  it('Heron jumps back 12.8 years at the first turn', () => {
    const tTurn = 1 / 0.8;
    const tauTurn = tTurn * 0.6;
    const a = computeView(w, 'ship1', tauTurn - 1e-7).others.ship2!.calc.tau;
    const b = computeView(w, 'ship1', tauTurn + 1e-7).others.ship2!.calc.tau;
    expect(a - b).toBeCloseTo(12.8, 4);
  });
});

describe('worldline slicing', () => {
  const w = preset('loop');
  it('light-cone and simultaneity intersections satisfy their equations', () => {
    for (const tau of [0.5, 3.3, 7.7, 12]) {
      const t = tAtTau(w.wl.ship1, tau);
      const s = stateAt(w.wl.ship1, t);
      const E = { t, x: s.r.x, y: s.r.y };
      const tp = intersectLightCone(w.wl.ship2, E, -1);
      const P = stateAt(w.wl.ship2, tp);
      expect(Math.hypot(P.r.x - E.x, P.r.y - E.y)).toBeCloseTo(E.t - tp, 9);
      const tf = intersectLightCone(w.wl.ship2, E, 1);
      const F = stateAt(w.wl.ship2, tf);
      expect(Math.hypot(F.r.x - E.x, F.r.y - E.y)).toBeCloseTo(tf - E.t, 9);
      const ts = intersectSimultaneity(w.wl.ship2, E, s.v);
      const S = stateAt(w.wl.ship2, ts);
      const b = makeBoost(s.v);
      expect(boostEvent(b, { t: ts, x: S.r.x, y: S.r.y }).t).toBeCloseTo(boostEvent(b, E).t, 9);
    }
  });
});

describe('degenerate cases', () => {
  it('sees co-located observers live at t = 0', () => {
    const w = preset('twins');
    const v = computeView(w, 'station', 0);
    expect(v.others.ship1!.seen.tau).toBeCloseTo(0, 9);
    expect(v.others.ship1!.seen.delay).toBeCloseTo(0, 9);
    expect(v.others.ship2!.calc.tau).toBeCloseTo(0, 9);
  });
  it('classifies a turn-through as a pass and a docking as a reunion', () => {
    const jump = preset('jump');
    const jm = jump.meetings.filter((m) => !m.initial);
    expect(jm.map((m) => m.passing)).toEqual([true, false]); // turns through the Station, then docks
    const twins = preset('twins');
    expect(twins.meetings.find((m) => !m.initial)!.passing).toBe(false);
    const race = preset('race');
    expect(race.meetings.find((m) => !m.initial && m.participants.length === 2 && !m.participants.includes('station'))!.passing).toBe(true);
  });
});
