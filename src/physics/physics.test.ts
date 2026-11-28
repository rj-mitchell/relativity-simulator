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

describe('phenomenon presets', () => {
  it('relay twins: pass at 3.0/3.0, Heron home at 6 vs Station 10', () => {
    const w = preset('relay');
    const pass = w.meetings.find((m) => !m.initial && m.participants.includes('ship1') && m.participants.includes('ship2'))!;
    expect(pass.e.t).toBeCloseTo(5, 9);
    expect(pass.e.x).toBeCloseTo(4, 9);
    expect(pass.taus.ship1).toBeCloseTo(3, 9);
    expect(pass.taus.ship2).toBeCloseTo(3, 9);
    const home = w.meetings.find((m) => !m.initial && m.participants.includes('ship2') && m.participants.includes('station'))!;
    expect(home.taus.ship2).toBeCloseTo(6, 9);
    expect(home.taus.station).toBeCloseTo(10, 9);
  });

  it('Bell: gap is 2 ly for the Station and 2γ for Kestrel', () => {
    const w = preset('bell');
    const sv = computeView(w, 'station', 5).others;
    expect(Math.hypot(sv.ship1!.calc.ep.x - sv.ship2!.calc.ep.x, sv.ship1!.calc.ep.y - sv.ship2!.calc.ep.y)).toBeCloseTo(2, 9);
    // once both are flying (in Kestrel's frame too), the gap is the proper distance 2γ
    const v = computeView(w, 'ship1', 6);
    expect(v.others.ship2!.calc.speed).toBeCloseTo(0, 9);
    expect(v.others.ship2!.calc.distance).toBeCloseTo(10 / 3, 9);
    // Heron's clock lags Kestrel's in Kestrel's frame
    expect(v.others.ship2!.calc.tau).toBeLessThan(6);
    // just after launch Kestrel sees Heron still parked, moving backwards at 0.8c
    const early = computeView(w, 'ship1', 0.1);
    expect(early.others.ship2!.calc.speed).toBeCloseTo(0.8, 9);
  });

  it('adding velocities: 0.8 ⊕ 0.8 = 0.976', () => {
    const w = preset('velocities');
    const v = computeView(w, 'ship2', 4);
    expect(v.others.ship1!.calc.speed).toBeCloseTo(0.8, 4);
    expect(v.others.station!.calc.speed).toBeCloseTo(0.8, 9);
    const s = computeView(w, 'station', 4);
    expect(s.others.ship1!.calc.gamma).toBeCloseTo(4.556, 2);
  });

  it('muon: 10.05 yr vs 1.00 yr, and 1 ly in its own frame', () => {
    const w = preset('muon');
    const home = w.meetings.find((m) => !m.initial && m.participants.includes('ship1') && m.participants.includes('station'))!;
    expect(home.e.t).toBeCloseTo(10 / 0.995, 6);
    expect(home.taus.ship1).toBeCloseTo((10 / 0.995) * Math.sqrt(1 - 0.995 ** 2), 6);
    expect(home.taus.ship1).toBeCloseTo(1.0, 1);
    const v = computeView(w, 'ship1', 0.3);
    const st = v.others.station!.calc.ep;
    const he = v.others.ship2!.calc.ep;
    expect(Math.hypot(st.x - he.x, st.y - he.y)).toBeCloseTo(10 * Math.sqrt(1 - 0.995 ** 2), 6);
  });

  it('FTL illusion: image speeds 24.7c (4.9c sideways) approaching, 0.49c receding', () => {
    const w = preset('ftl');
    const v = computeView(w, 'station', 20.001);
    const k = v.others.ship1!.seen;
    expect(k.imageSpeed).toBeCloseTo(0.98 / (1 - 0.98 * 0.98), 0);
    expect(k.imageSideways).toBeCloseTo(0.98 / Math.sqrt(1 - 0.98 ** 2), 1);
    expect(computeView(w, 'station', 20.5).others.ship1!.seen.imageSpeed).toBeGreaterThan(10);
    expect(v.others.ship2!.seen.imageSpeed).toBeCloseTo(0.98 / 1.98, 6);
    // the whole 15.3-year flight is seen in about 17 months
    const turn = w.maneuvers.find((m) => m.observer === 'ship1' && m.kind === 'arrive')!;
    expect((tauWhenSeen(w, 'station', turn.e) - 20) * 12).toBeCloseTo(16.7, 0);
  });

  it('circling clocks: Station sees ×0.6, ships see Station ×1.67, ages 23.5 / 14.1', () => {
    const w = preset('circle');
    const s = computeView(w, 'station', 10);
    expect(s.others.ship1!.seen.doppler).toBeGreaterThan(0.57);
    expect(s.others.ship1!.seen.doppler).toBeLessThan(0.63);
    const k = computeView(w, 'ship1', 5);
    expect(k.others.station!.seen.doppler).toBeGreaterThan(1.6);
    expect(k.others.station!.seen.doppler).toBeLessThan(1.74);
    const half = w.meetings.find((m) => !m.initial && !m.participants.includes('station'))!;
    expect(half.taus.ship1).toBeCloseTo(half.taus.ship2!, 6);
    const end = w.meetings.filter((m) => !m.initial)[1];
    expect(end.e.t).toBeCloseTo(23.55, 1); // Station-frame time = Station clocks
    expect(end.taus.ship1).toBeCloseTo(14.13, 1);
  });
});

describe('guided tours', () => {
  it('every scenario has a tour whose quoted ages match the physics', async () => {
    const { TOURS } = await import('../model/tours');
    const { tauAtLab } = await import('./view');
    for (const p of PRESETS) {
      const steps = TOURS[p.id];
      expect(steps, `tour for ${p.id}`).toBeTruthy();
      const w = buildWorld(p.plans);
      for (const s of steps) {
        const end = tauAtLab(w, s.pov, w.tEnd);
        expect(s.tau, `${p.id}: "${s.title}" within the timeline`).toBeLessThanOrEqual(end);
        const v = computeView(w, s.pov, s.tau);
        for (const c of s.checks ?? []) {
          const o = v.others[c.who];
          const tau = c.who === s.pov ? v.frame.tau : c.kind === 'now' ? o!.calc.tau : o!.seen.tau;
          expect(30 + tau, `${p.id}: "${s.title}" ${c.who} ${c.kind}`).toBeCloseTo(c.age, 1);
        }
      }
    }
  });
});
