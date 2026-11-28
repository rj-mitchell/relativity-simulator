/**
 * The top-down map, drawn in the POV observer's momentary rest frame at its "now".
 * Everything is placed where the POV *calculates* it is right now (its plane of simultaneity);
 * the translucent "ghosts" show where light now arriving left each object (what is *seen*).
 */
import { boostEvent } from '../physics/lorentz';
import type { View } from '../physics/view';
import { OBSERVERS, OBSERVER_IDS, type ObserverId, type Plans, type World } from '../physics/world';
import { segAt } from '../physics/worldline';
import type { Vec2 } from '../physics/vec';
import type { Layers, ShipId } from '../model/store';
import { labHeading, restPointInFrame, ticksFor, worldlineInFrame } from './scene';
import { THEME, dopplerColor, fmt, fmtSpeed, mulberry32, rgba } from './theme';

export interface MapCam {
  panX: number;
  panY: number;
  /** Pixels per light-year. */
  scale: number;
}

export interface Handle {
  ship: ShipId;
  /** −1 = start position, otherwise leg index. */
  index: number;
  sx: number;
  sy: number;
}

export interface MapInput {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  world: World;
  view: View;
  plans: Plans;
  layers: Layers;
  cam: MapCam;
  timeMs: number;
  editShip: ShipId;
  placing: boolean;
  hover: { sx: number; sy: number } | null;
  activeHandle: Handle | null;
}

export interface MapOutput {
  handles: Handle[];
  toWorld: (sx: number, sy: number) => Vec2;
}

let starTile: HTMLCanvasElement | null = null;
function stars(): HTMLCanvasElement {
  if (starTile) return starTile;
  const c = document.createElement('canvas');
  c.width = c.height = 768;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(7);
  for (let i = 0; i < 520; i++) {
    const x = rnd() * 768;
    const y = rnd() * 768;
    const m = rnd();
    const r = m > 0.985 ? 1.4 : m > 0.9 ? 0.9 : 0.55;
    const hue = rnd();
    g.fillStyle = hue > 0.85 ? 'rgba(191,219,254,' : hue > 0.75 ? 'rgba(254,243,199,' : 'rgba(226,232,240,';
    g.fillStyle += `${0.18 + rnd() * 0.5})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  starTile = c;
  return c;
}

export function niceStep(scale: number, minPx = 56): number {
  const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];
  for (const s of steps) if (s * scale >= minPx) return s;
  return 200;
}

export function drawMap(inp: MapInput): MapOutput {
  const { ctx, w, h, world, view, plans, layers, cam } = inp;
  const f = view.frame;
  const cx = f.Ep.x + cam.panX;
  const cy = f.Ep.y + cam.panY;
  const S = cam.scale;
  const toS = (x: number, y: number): [number, number] => [w / 2 + (x - cx) * S, h / 2 - (y - cy) * S];
  const toWorld = (sx: number, sy: number): Vec2 => ({ x: cx + (sx - w / 2) / S, y: cy - (sy - h / 2) / S });
  const t = inp.timeMs / 1000;

  // ── background ──────────────────────────────────────────────────────────────
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#0c1428');
  bg.addColorStop(1, THEME.bg);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const tile = stars();
  const ox = (((-cx * S * 0.15) % 768) + 768) % 768;
  const oy = (((cy * S * 0.15) % 768) + 768) % 768;
  for (let x = ox - 768; x < w; x += 768) for (let y = oy - 768; y < h; y += 768) ctx.drawImage(tile, x, y);

  // ── grid (POV frame coordinates) ───────────────────────────────────────────
  const step = niceStep(S);
  const x0 = toWorld(0, 0).x;
  const x1 = toWorld(w, 0).x;
  const y1 = toWorld(0, 0).y;
  const y0 = toWorld(0, h).y;
  ctx.lineWidth = 1;
  for (let gx = Math.floor(x0 / step) * step; gx <= x1; gx += step) {
    const [sx] = toS(gx, 0);
    const major = Math.abs(gx / (step * 5) - Math.round(gx / (step * 5))) < 1e-6;
    ctx.strokeStyle = Math.abs(gx) < 1e-9 ? THEME.axis : major ? THEME.gridMajor : THEME.grid;
    ctx.beginPath();
    ctx.moveTo(Math.round(sx) + 0.5, 0);
    ctx.lineTo(Math.round(sx) + 0.5, h);
    ctx.stroke();
  }
  for (let gy = Math.floor(y0 / step) * step; gy <= y1; gy += step) {
    const [, sy] = toS(0, gy);
    const major = Math.abs(gy / (step * 5) - Math.round(gy / (step * 5))) < 1e-6;
    ctx.strokeStyle = Math.abs(gy) < 1e-9 ? THEME.axis : major ? THEME.gridMajor : THEME.grid;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(sy) + 0.5);
    ctx.lineTo(w, Math.round(sy) + 0.5);
    ctx.stroke();
  }

  // ── planned routes (waypoints are at rest in the Station frame) ────────────
  const handles: Handle[] = [];
  const isLab = f.pov === 'station';
  if (layers.routes) {
    for (const ship of ['ship1', 'ship2'] as ShipId[]) {
      const p = plans[ship];
      const col = OBSERVERS[ship].color;
      const pts = [p.start, ...p.legs.map((l) => l.to)].map((q) => (isLab ? q : restPointInFrame(f, q)));
      const sel = ship === inp.editShip && isLab;
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = sel ? 1.6 : 1.2;
      ctx.strokeStyle = rgba(col, sel ? 0.55 : 0.28);
      ctx.beginPath();
      pts.forEach((q, i) => {
        const [sx, sy] = toS(q.x, q.y);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      ctx.restore();
      pts.forEach((q, i) => {
        const [sx, sy] = toS(q.x, q.y);
        if (i === 0) {
          if (isLab) handles.push({ ship, index: -1, sx, sy });
          return;
        }
        const active = inp.activeHandle && inp.activeHandle.ship === ship && inp.activeHandle.index === i - 1;
        const dense = p.legs.length > 24;
        const r = dense ? (sel ? 3 : 2) : sel ? 7 : 5;
        ctx.fillStyle = active ? rgba(col, 0.9) : 'rgba(6, 9, 18, 0.85)';
        ctx.strokeStyle = rgba(col, sel ? 0.95 : 0.5);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (!dense && (sel || S > 30)) {
          ctx.fillStyle = active ? '#060912' : rgba(col, sel ? 1 : 0.7);
          ctx.font = `600 ${sel ? 9 : 8}px ${THEME.font}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(i), sx, sy + 0.5);
        }
        if (isLab) handles.push({ ship, index: i - 1, sx, sy });
      });
    }
  }

  // ── light pings: a flash every year of each clock, expanding at c in the POV frame ──
  const diagLy = Math.hypot(w, h) / S;
  if (layers.pings) {
    const ticks = ticksFor(world);
    const rMax = Math.min(diagLy * 0.75, 60);
    for (const id of OBSERVER_IDS) {
      const col = OBSERVERS[id].color;
      for (const tk of ticks[id]) {
        const ep = boostEvent(f.boost, tk.e);
        const r = f.Ep.t - ep.t;
        if (r <= 0 || r > rMax) continue;
        const [sx, sy] = toS(ep.x, ep.y);
        const fade = Math.pow(1 - r / rMax, 1.6);
        ctx.strokeStyle = rgba(col, 0.38 * fade);
        ctx.lineWidth = r < 0.15 ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, r * S, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // ── trails: past path of each object, in the POV frame ─────────────────────
  if (layers.trails) {
    for (const id of OBSERVER_IDS) {
      const o = view.others[id];
      const tNow = o ? o.calc.labT : f.E.t;
      const pts = worldlineInFrame(world, id, f, Math.min(0, tNow), tNow);
      ctx.strokeStyle = rgba(OBSERVERS[id].color, 0.42);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((e, i) => {
        const [sx, sy] = toS(e.x, e.y);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
    }
  }

  // ── objects at their calculated "now" positions (de-overlapped on screen) ──
  type Obj = { id: ObserverId; pos: Vec2; vel: Vec2; gamma: number; tau: number; labT: number; sx: number; sy: number; tx: number; ty: number };
  const objs: Obj[] = OBSERVER_IDS.map((id) => {
    const o = view.others[id];
    const pos = o ? { x: o.calc.ep.x, y: o.calc.ep.y } : { x: f.Ep.x, y: f.Ep.y };
    const [sx, sy] = toS(pos.x, pos.y);
    return {
      id,
      pos,
      vel: o ? o.calc.vel : { x: 0, y: 0 },
      gamma: o ? o.calc.gamma : 1,
      tau: o ? o.calc.tau : f.tau,
      labT: o ? o.calc.labT : f.E.t,
      sx,
      sy,
      tx: sx,
      ty: sy,
    };
  });
  spread(objs, 34);

  // ── seen ghosts (where the arriving light left each object) ────────────────
  const ghostLabels: { x: number; y: number; text: string; color: string }[] = [];
  if (layers.seen) {
    for (const id of OBSERVER_IDS) {
      const o = view.others[id];
      if (!o) continue;
      const [gx, gy] = toS(o.seen.ep.x, o.seen.ep.y);
      const obj = objs.find((q) => q.id === id)!;
      const sepPx = Math.hypot(gx - obj.tx, gy - obj.ty);
      if (sepPx < 6) continue;
      // thread from the ghost to the calculated position
      ctx.save();
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = rgba(OBSERVERS[id].color, 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(obj.tx, obj.ty);
      ctx.stroke();
      ctx.restore();
      const D = o.seen.doppler;
      const blink = Math.exp(-frac(o.seen.tau) * 7);
      const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, 26);
      halo.addColorStop(0, dopplerColor(D, 0.5 + 0.35 * blink));
      halo.addColorStop(1, dopplerColor(D, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(gx, gy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      drawBody(ctx, world, id, gx, gy, o.seen.vel, o.seen.gamma, o.seen.labT, t, dopplerColor(D, 1));
      ctx.globalAlpha = 1;
      ghostLabels.push({ x: gx, y: gy, text: `seen ${fmt(o.seen.tau)} yr`, color: dopplerColor(D, 0.95) });
    }
  }

  for (const ob of objs) {
    const col = OBSERVERS[ob.id].color;
    if (Math.hypot(ob.sx - ob.tx, ob.sy - ob.ty) > 1) {
      ctx.strokeStyle = rgba(col, 0.5);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ob.sx, ob.sy);
      ctx.lineTo(ob.tx, ob.ty);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ob.sx, ob.sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const glow = ctx.createRadialGradient(ob.tx, ob.ty, 0, ob.tx, ob.ty, 30);
    glow.addColorStop(0, rgba(col, 0.28));
    glow.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ob.tx, ob.ty, 30, 0, Math.PI * 2);
    ctx.fill();
    drawBody(ctx, world, ob.id, ob.tx, ob.ty, ob.vel, ob.gamma, ob.labT, t, col);
    // beacon: flashes once per year of this object's own clock
    const blink = Math.exp(-frac(ob.tau) * 6);
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * blink})`;
    ctx.beginPath();
    ctx.arc(ob.tx, ob.ty, 1.8 + 2 * blink, 0, Math.PI * 2);
    ctx.fill();
  }

  // labels last so they sit on top, placed greedily to avoid overlaps
  const taken: Rect[] = objs.map((o) => ({ x: o.tx - 15, y: o.ty - 15, w: 30, h: 30 }));
  for (const g of ghostLabels) taken.push({ x: g.x - 12, y: g.y - 12, w: 24, h: 24 });
  for (const ob of objs) {
    const isPov = ob.id === f.pov;
    const col = OBSERVERS[ob.id].color;
    const speed = Math.hypot(ob.vel.x, ob.vel.y);
    const name = OBSERVERS[ob.id].name + (isPov ? '  (you)' : '');
    const line2 = `${fmt(ob.tau)} yr${speed > 0.0005 ? `  ·  ${fmtSpeed(speed)}` : ''}`;
    ctx.font = `500 11px ${THEME.mono}`;
    const w2 = ctx.measureText(line2).width;
    ctx.font = `600 12.5px ${THEME.font}`;
    const w1 = ctx.measureText(name).width;
    const bw = Math.max(w1, w2) + 14;
    const bh = 34;
    const r = place(taken, w, h, bw, bh, [
      [ob.tx + 18, ob.ty - bh - 6],
      [ob.tx + 18, ob.ty + 6],
      [ob.tx - 18 - bw, ob.ty - bh - 6],
      [ob.tx - 18 - bw, ob.ty + 6],
      [ob.tx - bw / 2, ob.ty - bh - 22],
      [ob.tx - bw / 2, ob.ty + 22],
      [ob.tx + 18, ob.ty - bh - 40],
      [ob.tx + 18, ob.ty + 40],
    ]);
    ctx.fillStyle = 'rgba(6, 9, 18, 0.74)';
    roundRect(ctx, r.x, r.y, bw, bh, 7);
    ctx.fill();
    ctx.strokeStyle = rgba(col, isPov ? 0.6 : 0.22);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = col;
    ctx.fillText(name, r.x + 7, r.y + 14);
    ctx.font = `500 11px ${THEME.mono}`;
    ctx.fillStyle = THEME.text;
    ctx.fillText(line2, r.x + 7, r.y + 28);
  }
  for (const g of ghostLabels) {
    ctx.font = `500 10.5px ${THEME.mono}`;
    const tw = ctx.measureText(g.text).width + 8;
    const th = 15;
    const r = place(taken, w, h, tw, th, [
      [g.x - tw / 2, g.y + 15],
      [g.x - tw / 2, g.y - 15 - th],
      [g.x + 15, g.y - th / 2],
      [g.x - 15 - tw, g.y - th / 2],
      [g.x - tw / 2, g.y + 34],
      [g.x - tw / 2, g.y - 34 - th],
      [g.x + 15, g.y + 12],
      [g.x - 15 - tw, g.y + 12],
      [g.x + 15, g.y - 12 - th],
      [g.x - 15 - tw, g.y - 12 - th],
      [g.x - tw / 2, g.y + 54],
      [g.x - tw / 2, g.y - 54 - th],
    ]);
    ctx.fillStyle = 'rgba(6, 9, 18, 0.55)';
    roundRect(ctx, r.x, r.y, tw, th, 4);
    ctx.fill();
    ctx.fillStyle = g.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(g.text, r.x + 4, r.y + th / 2 + 0.5);
  }
  ctx.textBaseline = 'alphabetic';

  // ── placement preview ──────────────────────────────────────────────────────
  if (inp.placing && inp.hover && isLab) {
    const p = plans[inp.editShip];
    const last = p.legs.length ? p.legs[p.legs.length - 1].to : p.start;
    const [ax, ay] = toS(last.x, last.y);
    const col = OBSERVERS[inp.editShip].color;
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = rgba(col, 0.8);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(inp.hover.sx, inp.hover.sy);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.arc(inp.hover.sx, inp.hover.sy, 7, 0, Math.PI * 2);
    ctx.stroke();
    const wp = snap(toWorld(inp.hover.sx, inp.hover.sy));
    const d = Math.hypot(wp.x - last.x, wp.y - last.y);
    ctx.font = `500 11px ${THEME.mono}`;
    ctx.fillStyle = THEME.text;
    ctx.textAlign = 'left';
    ctx.fillText(`(${fmt(wp.x, 1)}, ${fmt(wp.y, 1)})  ${fmt(d, 1)} ly`, inp.hover.sx + 12, inp.hover.sy - 10);
  }

  // ── scale bar (bottom right, left of the zoom buttons) ─────────────────────
  const barLy = niceStep(S, 70);
  const bl = barLy * S;
  const bx = w - 130 - bl;
  const by = h - 26;
  ctx.strokeStyle = THEME.textDim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx, by - 4);
  ctx.lineTo(bx, by);
  ctx.lineTo(bx + bl, by);
  ctx.lineTo(bx + bl, by - 4);
  ctx.stroke();
  ctx.font = `500 11px ${THEME.mono}`;
  ctx.fillStyle = THEME.textDim;
  ctx.textAlign = 'center';
  ctx.fillText(`${barLy} ly`, bx + bl / 2, by - 8);

  return { handles, toWorld };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pick the first candidate box that overlaps nothing already placed (and stays on screen). */
function place(taken: Rect[], W: number, H: number, bw: number, bh: number, cands: [number, number][]): Rect {
  // score = overlap area with placed boxes + heavy penalty for leaving the screen; first zero wins
  let best: Rect | null = null;
  let bestScore = Infinity;
  for (const [x, y] of cands) {
    const r = { x, y, w: bw, h: bh };
    let score = 0;
    for (const q of taken) {
      const ox = Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x);
      const oy = Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y);
      if (ox > 0 && oy > 0) score += ox * oy;
    }
    const outX = Math.max(0, 4 - r.x) + Math.max(0, r.x + r.w - (W - 4));
    const outY = Math.max(0, 4 - r.y) + Math.max(0, r.y + r.h - (H - 4));
    score += (outX * bh + outY * bw) * 4;
    if (score < bestScore) {
      bestScore = score;
      best = r;
      if (score === 0) break;
    }
  }
  taken.push(best!);
  return best!;
}

export function snap(p: Vec2, step = 0.1): Vec2 {
  return { x: Math.round(p.x / step) * step, y: Math.round(p.y / step) * step };
}

const frac = (v: number) => v - Math.floor(v);

/** Draw a ship or the station, length-contracted along its velocity in the POV frame. */
function drawBody(
  ctx: CanvasRenderingContext2D,
  world: World,
  id: ObserverId,
  sx: number,
  sy: number,
  vel: Vec2,
  gamma: number,
  labT: number,
  timeS: number,
  color: string,
) {
  const speed = Math.hypot(vel.x, vel.y);
  // contraction along the screen-space velocity direction
  const vx = speed > 1e-9 ? vel.x / speed : 1;
  const vy = speed > 1e-9 ? -vel.y / speed : 0;
  const k = 1 / gamma;
  // C = I + (k − 1) v̂ v̂ᵀ
  const c11 = 1 + (k - 1) * vx * vx;
  const c12 = (k - 1) * vx * vy;
  const c22 = 1 + (k - 1) * vy * vy;

  let hx = 1;
  let hy = 0;
  if (OBSERVERS[id].kind === 'ship') {
    const seg = segAt(world.wl[id], labT);
    const hd = seg.kind === 'move' && speed > 1e-6 ? { x: vel.x / speed, y: vel.y / speed } : labHeading(world, id, labT);
    hx = hd.x;
    hy = -hd.y;
  }
  // M = C · R(heading)
  const a = c11 * hx + c12 * hy;
  const b = c12 * hx + c22 * hy;
  const c = c11 * -hy + c12 * hx;
  const d = c12 * -hy + c22 * hx;

  ctx.save();
  ctx.transform(a, b, c, d, sx, sy);
  if (OBSERVERS[id].kind === 'station') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + timeS * 0.25;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 4.5, Math.sin(ang) * 4.5);
      ctx.lineTo(Math.cos(ang) * 12, Math.sin(ang) * 12);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const moving = segAt(world.wl[id], labT).kind === 'move';
    if (moving) {
      const fl = 7 + Math.sin(timeS * 31 + sx) * 1.5;
      const grd = ctx.createLinearGradient(-9, 0, -9 - fl * 1.6, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0.9)');
      grd.addColorStop(0.35, rgba('#93c5fd', 0.6));
      grd.addColorStop(1, 'rgba(147,197,253,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(-8, -3.2);
      ctx.lineTo(-9 - fl * 1.6, 0);
      ctx.lineTo(-8, 3.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(6, 9, 18, 0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.quadraticCurveTo(6, -5.5, -9, -9.5);
    ctx.lineTo(-6.5, -3);
    ctx.lineTo(-9.5, 0);
    ctx.lineTo(-6.5, 3);
    ctx.lineTo(-9, 9.5);
    ctx.quadraticCurveTo(6, 5.5, 15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(6, 9, 18, 0.55)';
    ctx.beginPath();
    ctx.ellipse(5, 0, 3.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Push apart objects that overlap on screen so docked ships stay visible. */
function spread(objs: { sx: number; sy: number; tx: number; ty: number }[], minPx: number) {
  const n = objs.length;
  const group: number[] = objs.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      if (Math.hypot(objs[i].sx - objs[j].sx, objs[i].sy - objs[j].sy) < minPx) group[find(i)] = find(j);
  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    groups.set(r, [...(groups.get(r) ?? []), i]);
  }
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const mx = members.reduce((s, i) => s + objs[i].sx, 0) / members.length;
    const my = members.reduce((s, i) => s + objs[i].sy, 0) / members.length;
    members.forEach((i, k) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * k) / members.length + Math.PI / 6;
      objs[i].tx = mx + Math.cos(ang) * (minPx * 0.72);
      objs[i].ty = my + Math.sin(ang) * (minPx * 0.72);
    });
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { roundRect };
