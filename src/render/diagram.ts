/**
 * Minkowski (spacetime) diagram in the POV frame: one space axis (x′ or y′) against time t′.
 * Light travels at 45°. The horizontal line is the POV's "now"; the yellow cone shows which
 * events it can see right now.
 */
import { boostEvent, type Event } from '../physics/lorentz';
import type { View } from '../physics/view';
import { OBSERVERS, OBSERVER_IDS, type World } from '../physics/world';
import { segAt, stateAt } from '../physics/worldline';
import { transformVelocity } from '../physics/lorentz';
import type { Layers } from '../model/store';
import { ticksFor, worldlineInFrame } from './scene';
import { niceStep, roundRect } from './map';
import { THEME, rgba } from './theme';

export interface DiagramCam {
  cx: number;
  ct: number;
  scale: number;
}

export interface DiagramInput {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  world: World;
  view: View;
  layers: Layers;
  axis: 'x' | 'y';
  cam: DiagramCam;
  compact: boolean;
}

export function diagramRange(world: World): [number, number] {
  return [-Math.max(1, world.tEnd * 0.06), world.tEnd];
}

/** Camera that fits the whole history (Station times tLo…tHi) into the view. */
export function fitDiagram(world: World, view: View, axis: 'x' | 'y', w: number, h: number): DiagramCam {
  const [lo, hi] = diagramRange(world);
  const P = (e: Event) => (axis === 'x' ? e.x : e.y);
  let xMin = Infinity;
  let xMax = -Infinity;
  let tMin = Infinity;
  let tMax = -Infinity;
  for (const id of OBSERVER_IDS) {
    for (const e of worldlineInFrame(world, id, view.frame, lo, hi)) {
      const x = P(e);
      xMin = Math.min(xMin, x);
      xMax = Math.max(xMax, x);
      tMin = Math.min(tMin, e.t);
      tMax = Math.max(tMax, e.t);
    }
  }
  // keep the POV's now and a little margin in view; don't let ship frames stretch to absurd ranges
  tMin = Math.max(tMin, view.frame.Ep.t - world.tEnd * 1.2);
  tMax = Math.min(tMax, view.frame.Ep.t + world.tEnd * 1.2);
  // At high γ a boosted history spans huge coordinate ranges; keep the view near "now".
  const span = Math.max(4, world.tEnd * 1.1);
  xMin = Math.max(xMin, P(view.frame.Ep) - span);
  xMax = Math.min(xMax, P(view.frame.Ep) + span);
  xMin = Math.min(xMin, P(view.frame.Ep) - 1);
  xMax = Math.max(xMax, P(view.frame.Ep) + 1);
  const padL = 46;
  const padB = 34;
  const padR = 16;
  const padT = 16;
  const sx = (w - padL - padR) / (xMax - xMin || 1);
  const st = (h - padT - padB) / (tMax - tMin || 1);
  const scale = Math.min(sx, st);
  return {
    cx: (xMin + xMax) / 2 - (padL - padR) / 2 / scale,
    ct: (tMin + tMax) / 2 - (padB - padT) / 2 / scale,
    scale,
  };
}

export function drawDiagram(inp: DiagramInput) {
  const { ctx, w, h, world, view, layers, axis, cam } = inp;
  const f = view.frame;
  const S = cam.scale;
  const P = (e: Event) => (axis === 'x' ? e.x : e.y);
  const toS = (x: number, t: number): [number, number] => [w / 2 + (x - cam.cx) * S, h / 2 - (t - cam.ct) * S];
  const fromS = (sx: number, sy: number) => ({ x: cam.cx + (sx - w / 2) / S, t: cam.ct - (sy - h / 2) / S });
  const fontSm = inp.compact ? 9.5 : 10.5;

  ctx.fillStyle = THEME.bg;
  ctx.fillRect(0, 0, w, h);

  // ── grid ──
  const step = niceStep(S, inp.compact ? 34 : 44);
  const tl = fromS(0, 0);
  const br = fromS(w, h);
  ctx.lineWidth = 1;
  ctx.font = `500 ${fontSm}px ${THEME.mono}`;
  for (let x = Math.floor(tl.x / step) * step; x <= br.x; x += step) {
    const [sx] = toS(x, 0);
    ctx.strokeStyle = Math.abs(x) < 1e-9 ? THEME.axis : THEME.grid;
    ctx.beginPath();
    ctx.moveTo(Math.round(sx) + 0.5, 0);
    ctx.lineTo(Math.round(sx) + 0.5, h);
    ctx.stroke();
  }
  for (let t = Math.floor(br.t / step) * step; t <= tl.t; t += step) {
    const [, sy] = toS(0, t);
    ctx.strokeStyle = Math.abs(t) < 1e-9 ? THEME.axis : THEME.grid;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(sy) + 0.5);
    ctx.lineTo(w, Math.round(sy) + 0.5);
    ctx.stroke();
  }

  // ── invariant hyperbolas: events 1, 2, 3… years of proper time after the launch event ──
  if (layers.hyperbolas) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.setLineDash([2, 4]);
    for (let k = 1; k <= Math.ceil(world.tEnd); k++) {
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const s = -2.6 + (5.2 * i) / 80;
        const [sx, sy] = toS(k * Math.sinh(s), k * Math.cosh(s));
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // ── light cone of "now" ──
  const N = { x: P(f.Ep), t: f.Ep.t };
  const [nx, ny] = toS(N.x, N.t);
  const R = Math.max(w, h) * 2;
  ctx.fillStyle = 'rgba(253, 230, 138, 0.075)';
  ctx.beginPath();
  ctx.moveTo(nx, ny);
  ctx.lineTo(nx - R, ny + R);
  ctx.lineTo(nx + R, ny + R);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(148, 163, 184, 0.035)';
  ctx.beginPath();
  ctx.moveTo(nx, ny);
  ctx.lineTo(nx - R, ny - R);
  ctx.lineTo(nx + R, ny - R);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(nx - R, ny - R);
  ctx.lineTo(nx + R, ny + R);
  ctx.moveTo(nx + R, ny - R);
  ctx.lineTo(nx - R, ny + R);
  ctx.stroke();
  ctx.setLineDash([]);

  // ── others' lines of simultaneity ──
  if (layers.othersNow) {
    for (const id of OBSERVER_IDS) {
      const o = view.others[id];
      if (!o) continue;
      const vx = axis === 'x' ? o.calc.vel.x : o.calc.vel.y;
      const Q = { x: P(o.calc.ep), t: o.calc.ep.t };
      const xa = tl.x - 5;
      const xb = br.x + 5;
      const [ax, ay] = toS(xa, Q.t + vx * (xa - Q.x));
      const [bx, by] = toS(xb, Q.t + vx * (xb - Q.x));
      ctx.strokeStyle = rgba(OBSERVERS[id].color, 0.55);
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      const lx = w - 8;
      const lt = Q.t + vx * (fromS(lx, 0).x - Q.x);
      const [, lyy] = toS(0, lt);
      if (lyy > 12 && lyy < h - 30) {
        ctx.font = `600 ${fontSm}px ${THEME.font}`;
        ctx.fillStyle = rgba(OBSERVERS[id].color, 0.85);
        ctx.textAlign = 'right';
        ctx.fillText(`${OBSERVERS[id].name}’s now`, lx, lyy - 4);
      }
    }
  }

  // ── POV's now line ──
  ctx.strokeStyle = rgba(OBSERVERS[f.pov].color, 0.85);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, ny);
  ctx.lineTo(w, ny);
  ctx.stroke();

  // ── worldlines ──
  const [lo, hi] = diagramRange(world);
  const ticks = ticksFor(world);
  for (const id of OBSERVER_IDS) {
    const col = OBSERVERS[id].color;
    const o = view.others[id];
    const tNow = o ? o.calc.labT : f.E.t;
    const past = worldlineInFrame(world, id, f, lo, Math.max(lo, tNow));
    const future = worldlineInFrame(world, id, f, Math.max(lo, tNow), hi);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(col, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    polyline(ctx, future.map((e) => toS(P(e), e.t)));
    ctx.setLineDash([]);
    ctx.strokeStyle = col;
    ctx.lineWidth = id === f.pov ? 3 : 2.4;
    polyline(ctx, past.map((e) => toS(P(e), e.t)));

    // proper-time ticks
    const pxPerYear = S * 0.6;
    const every = pxPerYear > 26 ? 1 : pxPerYear > 12 ? 2 : pxPerYear > 5 ? 5 : 10;
    const labelEvery = every * (S > 40 ? 1 : 2);
    for (const tk of ticks[id]) {
      if (tk.e.t < lo || tk.e.t > hi) continue;
      const k = Math.round(tk.tau);
      if (k % every !== 0) continue;
      const ep = boostEvent(f.boost, tk.e);
      const [sx, sy] = toS(P(ep), ep.t);
      if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
      const v = transformVelocity(f.boost, segAt(world.wl[id], tk.e.t).v);
      const vx = axis === 'x' ? v.x : v.y;
      // perpendicular to the worldline's screen direction (vx, −1)
      const len = Math.hypot(vx, 1);
      const px = 1 / len;
      const py = vx / len;
      const isFuture = tk.e.t > tNow + 1e-9;
      ctx.strokeStyle = rgba(col, isFuture ? 0.35 : 0.95);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - px * 4.5, sy - py * 4.5);
      ctx.lineTo(sx + px * 4.5, sy + py * 4.5);
      ctx.stroke();
      if (k % labelEvery === 0 && k !== 0) {
        ctx.font = `500 ${fontSm - 1}px ${THEME.mono}`;
        ctx.fillStyle = rgba(col, isFuture ? 0.4 : 0.85);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(k), sx + px * 7, sy + py * 7);
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  // ── meetings and manoeuvres ──
  for (const m of world.maneuvers) {
    if ((m.kind === 'launch' && m.e.t <= 0) || m.minor) continue;
    const ep = boostEvent(f.boost, m.e);
    const [sx, sy] = toS(P(ep), ep.t);
    ctx.fillStyle = THEME.bg;
    ctx.strokeStyle = OBSERVERS[m.observer].color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 4.5);
    ctx.lineTo(sx + 4.5, sy);
    ctx.lineTo(sx, sy + 4.5);
    ctx.lineTo(sx - 4.5, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const m of world.meetings) {
    if (m.initial) continue;
    const ep = boostEvent(f.boost, m.e);
    const [sx, sy] = toS(P(ep), ep.t);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ── seen light rays and current events ──
  for (const id of OBSERVER_IDS) {
    const o = view.others[id];
    if (!o) continue;
    const col = OBSERVERS[id].color;
    if (layers.seen) {
      const [sx, sy] = toS(P(o.seen.ep), o.seen.ep.t);
      const g = ctx.createLinearGradient(sx, sy, nx, ny);
      g.addColorStop(0, 'rgba(253, 230, 138, 0.15)');
      g.addColorStop(1, 'rgba(253, 230, 138, 0.9)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      ctx.strokeStyle = THEME.light;
      ctx.fillStyle = THEME.bg;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const [cx, cy] = toS(P(o.calc.ep), o.calc.ep.t);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = OBSERVERS[f.pov].color;
  ctx.beginPath();
  ctx.arc(nx, ny, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // ── worldline name tags at the end of each history (nudged apart) ──
  const tags: { x: number; y: number }[] = [];
  for (const id of OBSERVER_IDS) {
    const st = stateAt(world.wl[id], hi);
    const ep = boostEvent(f.boost, { t: hi, x: st.r.x, y: st.r.y });
    let [sx, sy] = toS(P(ep), ep.t);
    sy = Math.max(46, Math.min(sy, h - 50));
    sx = Math.max(8, Math.min(sx, w - 70));
    for (let k = 0; k < 4 && tags.some((t) => Math.abs(t.x - sx) < 60 && Math.abs(t.y - sy) < 13); k++) sy += 14;
    tags.push({ x: sx, y: sy });
    ctx.font = `600 ${fontSm}px ${THEME.font}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(6,9,18,0.7)';
    const tw = ctx.measureText(OBSERVERS[id].name).width;
    ctx.fillRect(sx + 4, sy - 7, tw + 5, 14);
    ctx.fillStyle = OBSERVERS[id].color;
    ctx.fillText(OBSERVERS[id].name, sx + 6, sy + 4);
  }

  // ── axes labels ──
  ctx.font = `500 ${fontSm}px ${THEME.mono}`;
  ctx.fillStyle = THEME.textDim;
  ctx.textAlign = 'center';
  for (let x = Math.floor(tl.x / step) * step; x <= br.x; x += step) {
    const [sx] = toS(x, 0);
    if (sx < 40 || sx > w - 10) continue;
    ctx.fillText(trim(x), sx, h - 8);
  }
  ctx.textAlign = 'right';
  for (let t = Math.floor(br.t / step) * step; t <= tl.t; t += step) {
    const [, sy] = toS(0, t);
    if (sy < 34 || sy > h - 24) continue;
    ctx.fillText(trim(t), 30, sy + 3.5);
  }
  const prime = f.pov === 'station' ? '' : '′';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(6,9,18,0.75)';
  const tag = `${axis}${prime} (ly) →`;
  ctx.font = `600 ${fontSm}px ${THEME.font}`;
  const tw = ctx.measureText(tag).width;
  roundRect(ctx, w - tw - 18, h - 42, tw + 10, 17, 4);
  ctx.fill();
  ctx.fillStyle = THEME.textDim;
  ctx.fillText(tag, w - tw - 13, h - 29.5);
  ctx.save();
  ctx.translate(12, 18);
  ctx.fillText(`↑ t${prime} (yr)`, 0, 0);
  ctx.restore();

  // label the now line
  ctx.font = `600 ${fontSm}px ${THEME.font}`;
  ctx.fillStyle = rgba(OBSERVERS[f.pov].color, 0.95);
  ctx.textAlign = 'left';
  if (ny > 24 && ny < h - 10) ctx.fillText(`${OBSERVERS[f.pov].name}’s now`, 40, ny - 5);
}

function polyline(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function trim(v: number): string {
  return Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : v.toFixed(1);
}
