/**
 * The top-down map, drawn in the POV observer's momentary rest frame at its "now".
 * Everything is placed where the POV *calculates* it is right now (its plane of simultaneity);
 * the translucent "ghosts" show where the light now arriving left each object (what is *seen*).
 *
 * Every animation is driven by the object's own clock (proper time), never by wall-clock
 * time, so a moving clock visibly runs in slow motion: the Station's ring turns, engines
 * flicker and beacons flash at the rate of the clock that owns them.
 */
import { boostEvent, transformVelocity } from '../physics/lorentz';
import type { View } from '../physics/view';
import { OBSERVERS, OBSERVER_IDS, ageAt, type ObserverId, type Plans, type World } from '../physics/world';
import { segAt } from '../physics/worldline';
import type { Vec2 } from '../physics/vec';
import type { Layers, ShipId } from '../model/store';
import { placesFor } from '../model/places';
import { labHeading, restPointInFrame, ticksFor, worldlineInFrame } from './scene';
import { nebula, planetSprite, PLANET_SPRITE } from './nebula';
import { THEME, dopplerColor, fmt, fmtSpeed, mulberry32, rgba } from './theme';
import { beginLabelFrame, placeLabel, repel, type Rect } from './labels';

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
  editShip: ShipId;
  placing: boolean;
  hover: { sx: number; sy: number } | null;
  activeHandle: Handle | null;
  /** Seed for the decorative nebula (one look per scenario). */
  seed: number;
  /** Beginner mode: fewer numbers on the map. */
  simple: boolean;
}

export interface MapOutput {
  handles: Handle[];
  toWorld: (sx: number, sy: number) => Vec2;
}

let starTile: HTMLCanvasElement | null = null;
const TILE = 768;
function stars(): HTMLCanvasElement {
  if (starTile) return starTile;
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(7);
  for (let i = 0; i < 620; i++) {
    const x = rnd() * TILE;
    const y = rnd() * TILE;
    const m = rnd();
    const r = m > 0.985 ? 1.5 : m > 0.9 ? 0.95 : 0.55;
    const hue = rnd();
    const col = hue > 0.85 ? '200,225,255' : hue > 0.72 ? '255,236,200' : hue > 0.65 ? '255,205,240' : '238,234,255';
    g.fillStyle = `rgba(${col},${0.2 + rnd() * 0.55})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    if (m > 0.993) {
      // a few bright stars with soft flares
      const gl = g.createRadialGradient(x, y, 0, x, y, 9);
      gl.addColorStop(0, `rgba(${col},0.5)`);
      gl.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gl;
      g.fillRect(x - 9, y - 9, 18, 18);
      g.strokeStyle = `rgba(${col},0.35)`;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x - 8, y);
      g.lineTo(x + 8, y);
      g.moveTo(x, y - 8);
      g.lineTo(x, y + 8);
      g.stroke();
    }
  }
  starTile = c;
  return c;
}

export function niceStep(scale: number, minPx = 56): number {
  const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];
  for (const s of steps) if (s * scale >= minPx) return s;
  return 200;
}

const frac = (v: number) => v - Math.floor(v);

export function drawMap(inp: MapInput): MapOutput {
  const { ctx, w, h, world, view, plans, layers, cam } = inp;
  const f = view.frame;
  const cx = f.Ep.x + cam.panX;
  const cy = f.Ep.y + cam.panY;
  const S = cam.scale;
  const toS = (x: number, y: number): [number, number] => [w / 2 + (x - cx) * S, h / 2 - (y - cy) * S];
  const toWorld = (sx: number, sy: number): Vec2 => ({ x: cx + (sx - w / 2) / S, y: cy - (sy - h / 2) / S });
  const isLab = f.pov === 'station';
  // velocity, in the POV frame, of anything at rest relative to the Station (planets, the Station itself)
  const restVel = transformVelocity(f.boost, { x: 0, y: 0 });
  const restSpeed = Math.hypot(restVel.x, restVel.y);
  const restGamma = 1 / Math.sqrt(1 - Math.min(restSpeed * restSpeed, 0.999999));

  // ── backdrop: deep space, painted nebula and stars (decorative, with gentle parallax) ──
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#120a2c');
  bg.addColorStop(0.55, THEME.bg);
  bg.addColorStop(1, '#071224');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const neb = nebula(inp.seed);
  const nebSize = Math.max(w, h) * 1.6;
  const px = ((-cx * S * 0.05) % nebSize) - nebSize * 0.2;
  const py = ((cy * S * 0.05) % nebSize) - nebSize * 0.2;
  ctx.save();
  ctx.globalAlpha = 0.62;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(neb, px - (nebSize - w) / 2, py - (nebSize - h) / 2, nebSize, nebSize);
  ctx.restore();
  const tile = stars();
  const ox = (((-cx * S * 0.12) % TILE) + TILE) % TILE;
  const oy = (((cy * S * 0.12) % TILE) + TILE) % TILE;
  for (let x = ox - TILE; x < w; x += TILE) for (let y = oy - TILE; y < h; y += TILE) ctx.drawImage(tile, x, y);
  // vignette keeps the middle calm for reading
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(10,6,24,0)');
  vg.addColorStop(1, 'rgba(10,6,24,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // ── grid (POV frame coordinates), kept faint ──
  const step = niceStep(S);
  const x0 = toWorld(0, 0).x;
  const x1 = toWorld(w, 0).x;
  const y1 = toWorld(0, 0).y;
  const y0 = toWorld(0, h).y;
  ctx.lineWidth = 1;
  const gridAlpha = inp.simple ? 0.6 : 1;
  ctx.globalAlpha = gridAlpha;
  for (let gx = Math.floor(x0 / step) * step; gx <= x1; gx += step) {
    const [sx] = toS(gx, 0);
    const major = Math.abs(gx / (step * 5) - Math.round(gx / (step * 5))) < 1e-6;
    ctx.strokeStyle = major ? THEME.gridMajor : THEME.grid;
    ctx.beginPath();
    ctx.moveTo(Math.round(sx) + 0.5, 0);
    ctx.lineTo(Math.round(sx) + 0.5, h);
    ctx.stroke();
  }
  for (let gy = Math.floor(y0 / step) * step; gy <= y1; gy += step) {
    const [, sy] = toS(0, gy);
    const major = Math.abs(gy / (step * 5) - Math.round(gy / (step * 5))) < 1e-6;
    ctx.strokeStyle = major ? THEME.gridMajor : THEME.grid;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(sy) + 0.5);
    ctx.lineTo(w, Math.round(sy) + 0.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // ── planets: destinations, at rest in the Station frame, length-contracted in yours ──
  const planetLabels: { x: number; y: number; r: number; text: string; sub: string; color: string }[] = [];
  for (const pl of placesFor(plans)) {
    const pos = isLab ? pl.pos : restPointInFrame(f, pl.pos);
    const [sx, sy] = toS(pos.x, pos.y);
    const rPx = Math.max(10, Math.min(48, pl.radius * S));
    if (sx < -rPx * 3 || sx > w + rPx * 3 || sy < -rPx * 3 || sy > h + rPx * 3) continue;
    const sprite = planetSprite(pl);
    const k = (2 * rPx) / (PLANET_SPRITE * (100 / PLANET_SPRITE)); // sprite planet diameter is 100px
    ctx.save();
    applyContraction(ctx, sx, sy, restVel, restSpeed, restGamma);
    ctx.drawImage(sprite, (-PLANET_SPRITE / 2) * k, (-PLANET_SPRITE / 2) * k, PLANET_SPRITE * k, PLANET_SPRITE * k);
    ctx.restore();
    const d = Math.hypot(pos.x - f.Ep.x, pos.y - f.Ep.y);
    planetLabels.push({ x: sx, y: sy, r: rPx, text: pl.name.toUpperCase(), sub: `${fmt(d, 1)} ly`, color: pl.style.light });
  }

  // ── planned routes (waypoints are at rest in the Station frame) ──
  const handles: Handle[] = [];
  if (layers.routes) {
    for (const ship of ['ship1', 'ship2'] as ShipId[]) {
      const p = plans[ship];
      const col = OBSERVERS[ship].color;
      const pts = [p.start, ...p.legs.map((l) => l.to)].map((q) => (isLab ? q : restPointInFrame(f, q)));
      const sel = ship === inp.editShip && isLab;
      ctx.save();
      ctx.setLineDash([4, 7]);
      ctx.lineWidth = sel ? 1.6 : 1.2;
      ctx.strokeStyle = rgba(col, sel ? 0.6 : 0.32);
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
        const r = dense ? (sel ? 3 : 2) : sel ? 6.5 : 4.5;
        // diamond waypoint markers
        ctx.fillStyle = active ? rgba(col, 0.95) : 'rgba(10, 6, 24, 0.85)';
        ctx.strokeStyle = rgba(col, sel ? 0.95 : 0.55);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.lineTo(sx + r, sy);
        ctx.lineTo(sx, sy + r);
        ctx.lineTo(sx - r, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!dense && sel) {
          ctx.fillStyle = rgba(col, 0.95);
          ctx.font = `700 10px ${THEME.display}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(i), sx + r + 3, sy - r - 2);
        }
        if (isLab) handles.push({ ship, index: i - 1, sx, sy });
      });
    }
  }

  // ── yearly flashes: each clock flashes once a year; the rings spread at c in the POV frame ──
  const diagLy = Math.hypot(w, h) / S;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (layers.pings) {
    const ticks = ticksFor(world);
    const rMax = Math.min(diagLy * 0.55, 30);
    for (const id of OBSERVER_IDS) {
      const col = OBSERVERS[id].color;
      for (const tk of ticks[id]) {
        const ep = boostEvent(f.boost, tk.e);
        const r = f.Ep.t - ep.t;
        if (r <= 0 || r > rMax) continue;
        const [sx, sy] = toS(ep.x, ep.y);
        const fade = Math.pow(1 - r / rMax, 2);
        // a fresh flash is bright; older rings fade as they spread
        ctx.strokeStyle = rgba(col, (r < 0.2 ? 0.5 : 0.16) * fade);
        ctx.lineWidth = r < 0.2 ? 2.5 : 1;
        ctx.setLineDash(r < 0.2 ? [] : [3, 5]);
        ctx.beginPath();
        ctx.arc(sx, sy, r * S, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  // ── trails: glowing exhaust paths, in the POV frame ──
  if (layers.trails) {
    for (const id of OBSERVER_IDS) {
      const o = view.others[id];
      const tNow = o ? o.calc.labT : f.E.t;
      const pts = worldlineInFrame(world, id, f, Math.min(0, tNow), tNow);
      const col = OBSERVERS[id].color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [wdt, al] of [
        [7, 0.07],
        [3, 0.18],
        [1.4, 0.45],
      ] as const) {
        ctx.strokeStyle = rgba(col, al);
        ctx.lineWidth = wdt;
        ctx.beginPath();
        pts.forEach((e, i) => {
          const [sx, sy] = toS(e.x, e.y);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // ── objects at their calculated "now" positions (gently pushed apart on screen) ──
  type Obj = { id: ObserverId; vel: Vec2; gamma: number; tau: number; labT: number; sx: number; sy: number; tx: number; ty: number };
  const objs: Obj[] = OBSERVER_IDS.map((id) => {
    const o = view.others[id];
    const pos = o ? { x: o.calc.ep.x, y: o.calc.ep.y } : { x: f.Ep.x, y: f.Ep.y };
    const [sx, sy] = toS(pos.x, pos.y);
    return {
      id,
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
  repel(objs, 30, OBSERVER_IDS.indexOf(f.pov));
  const povObj = objs.find((q) => q.id === f.pov)!;

  // ── what you see: the light reaching you now, and the images it carries ──
  const ghostLabels: { id: ObserverId; x: number; y: number; line1: string; line2: string; color: string }[] = [];
  if (layers.seen) {
    for (const id of OBSERVER_IDS) {
      const o = view.others[id];
      if (!o || o.seen.delay < 0.03) continue;
      const [gx, gy] = toS(o.seen.ep.x, o.seen.ep.y);
      const D = o.seen.doppler;
      const obj = objs.find((q) => q.id === id)!;
      // thread tying the image to the object it shows
      if (Math.hypot(gx - obj.tx, gy - obj.ty) > 8) {
        ctx.save();
        ctx.setLineDash([1.5, 4]);
        ctx.strokeStyle = rgba(OBSERVERS[id].color, 0.28);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(obj.tx, obj.ty);
        ctx.stroke();
        ctx.restore();
      }
      // the light beam: straight from where the light left to you, travelling at c
      const bx = povObj.sx;
      const by = povObj.sy;
      const L = o.seen.delay;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(gx, gy, bx, by);
      grad.addColorStop(0, dopplerColor(D, 0.04));
      grad.addColorStop(1, dopplerColor(D, 0.22));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(bx, by);
      ctx.stroke();
      const grad2 = ctx.createLinearGradient(gx, gy, bx, by);
      grad2.addColorStop(0, dopplerColor(D, 0.12));
      grad2.addColorStop(1, dopplerColor(D, 0.6));
      ctx.strokeStyle = grad2;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // photons flowing towards you at light speed (they move as the simulation plays)
      const spacing = Math.max(0.15, 30 / S);
      const phase = frac(f.Ep.t / spacing);
      for (let k = 0; k < 400; k++) {
        const d = (k + 1 - phase) * spacing;
        if (d >= L) break;
        const u = d / L;
        const px = bx + (gx - bx) * u;
        const py = by + (gy - by) * u;
        const al = 0.95 * (1 - 0.6 * u);
        const ux = (bx - gx) / (Math.hypot(bx - gx, by - gy) || 1);
        const uy = (by - gy) / (Math.hypot(bx - gx, by - gy) || 1);
        ctx.strokeStyle = dopplerColor(D, al * 0.35);
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - ux * 5, py - uy * 5);
        ctx.lineTo(px + ux * 2, py + uy * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${al})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      // the image itself: a glowing ghost, blinking with each tick that arrives
      const blink = Math.exp(-frac(o.seen.tau) * 7);
      const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, 30);
      halo.addColorStop(0, dopplerColor(D, 0.45 + 0.35 * blink));
      halo.addColorStop(1, dopplerColor(D, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(gx, gy, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 0.55;
      drawBody(ctx, world, id, gx, gy, o.seen.vel, o.seen.gamma, o.seen.labT, o.seen.tau, dopplerColor(D, 1));
      ctx.globalAlpha = 1;
      const info = OBSERVERS[id];
      const shift = D > 1.02 ? 'blueshifted' : D < 0.98 ? 'redshifted' : 'unshifted';
      // an image sitting on top of its ship needs no label of its own
      const onScreen = gx > 10 && gx < w - 10 && gy > 10 && gy < h - 10;
      if (onScreen && Math.hypot(gx - obj.tx, gy - obj.ty) > 44) ghostLabels.push({
        id,
        x: gx,
        y: gy,
        line1: inp.simple ? `${info.crew} as seen: ${fmt(ageAt(o.seen.tau), 1)}` : `${info.crew} as seen · ${fmt(o.seen.tau)} yr`,
        line2: `light ${fmt(L, 1)} yr old · ${shift}`,
        color: dopplerColor(D, 0.95),
      });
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
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(ob.tx, ob.ty, 0, ob.tx, ob.ty, 34);
    glow.addColorStop(0, rgba(col, 0.32));
    glow.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ob.tx, ob.ty, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawBody(ctx, world, ob.id, ob.tx, ob.ty, ob.vel, ob.gamma, ob.labT, ob.tau, col);
    // beacon: flashes once per year of this object's own clock
    const blink = Math.exp(-frac(ob.tau) * 6);
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * blink})`;
    ctx.beginPath();
    ctx.arc(ob.tx, ob.ty, 1.8 + 2.2 * blink, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── labels last; each keeps its place from frame to frame unless clearly blocked ──
  beginLabelFrame();
  const taken: Rect[] = objs.map((o) => ({ x: o.tx - 16, y: o.ty - 16, w: 32, h: 32 }));
  for (const g of ghostLabels) taken.push({ x: g.x - 12, y: g.y - 12, w: 24, h: 24 });
  for (const pl of planetLabels) taken.push({ x: pl.x - pl.r, y: pl.y - pl.r, w: pl.r * 2, h: pl.r * 2 });
  const PHASE_WORD: Record<string, string> = { accel: 'speeding up', brake: 'braking', arc: 'turning', cruise: 'coasting', rest: '' };
  for (const ob of objs) {
    const isPov = ob.id === f.pov;
    const info = OBSERVERS[ob.id];
    const col = info.color;
    const speed = Math.hypot(ob.vel.x, ob.vel.y);
    const M = 14;
    if (ob.tx < -M || ob.tx > w + M || ob.ty < -M || ob.ty > h + M) {
      drawEdgeMarker(ctx, w, h, ob.tx, ob.ty, info.name.toUpperCase(), `${fmt(Math.hypot(ob.tx - povObj.sx, ob.ty - povObj.sy) / S, 1)} ly`, col);
      continue;
    }
    const phaseWord = info.kind === 'ship' ? PHASE_WORD[segAt(world.wl[ob.id], ob.labT).phase] : '';
    const name = info.name.toUpperCase() + (isPov ? ' · YOU' : '');
    const right = [speed > 0.0005 ? fmtSpeed(speed) : '', phaseWord].filter(Boolean).join(' · ');
    const line2 = inp.simple ? `${info.crew}, age ${fmt(ageAt(ob.tau), 1)}` : `${fmt(ob.tau)} yr · ${info.crew} ${fmt(ageAt(ob.tau), 1)}`;
    ctx.font = `500 11px ${THEME.mono}`;
    const w2 = ctx.measureText(line2).width;
    ctx.font = `700 13px ${THEME.display}`;
    const w1n = ctx.measureText(name).width;
    ctx.font = `600 11.5px ${THEME.display}`;
    const w1r = right ? ctx.measureText(right).width + 12 : 0;
    const bw = Math.max(w1n + w1r, w2) + 18;
    const bh = 36;
    const r = placeLabel(
      `ship:${ob.id}`,
      ob.tx,
      ob.ty,
      bw,
      bh,
      [
        [20, -bh - 8],
        [20, 8],
        [-20 - bw, -bh - 8],
        [-20 - bw, 8],
        [-bw / 2, -bh - 26],
        [-bw / 2, 26],
        [20, -bh - 46],
        [20, 46],
      ],
      taken,
      w,
      h,
    );
    ctx.fillStyle = isPov ? 'rgba(24, 16, 52, 0.9)' : 'rgba(14, 9, 32, 0.82)';
    chamfer(ctx, r.x, r.y, bw, bh, 7);
    ctx.fill();
    ctx.strokeStyle = rgba(col, isPov ? 0.75 : 0.3);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fillRect(r.x, r.y + 7, 2, bh - 14);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 13px ${THEME.display}`;
    ctx.fillStyle = col;
    ctx.fillText(name, r.x + 9, r.y + 15);
    if (right) {
      ctx.textAlign = 'right';
      ctx.fillStyle = phaseWord === 'speeding up' || phaseWord === 'braking' || phaseWord === 'turning' ? '#ffcf8a' : THEME.textDim;
      ctx.font = `600 11.5px ${THEME.display}`;
      ctx.fillText(right, r.x + bw - 8, r.y + 15);
      ctx.textAlign = 'left';
    }
    ctx.font = `500 11px ${THEME.mono}`;
    ctx.fillStyle = THEME.text;
    ctx.fillText(line2, r.x + 9, r.y + 29);
  }
  for (const pl of planetLabels) {
    ctx.font = `600 11px ${THEME.display}`;
    const tw = Math.max(ctx.measureText(pl.text).width, ctx.measureText(pl.sub).width) + 8;
    const r = placeLabel(
      `planet:${pl.text}`,
      pl.x,
      pl.y,
      tw,
      26,
      [
        [-tw / 2, pl.r + 4],
        [-tw / 2, -pl.r - 30],
        [pl.r + 6, -13],
        [-pl.r - tw - 6, -13],
      ],
      taken,
      w,
      h,
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(pl.color, 0.95);
    ctx.font = `600 11px ${THEME.display}`;
    const lx = r.x + r.w / 2;
    ctx.fillText(pl.text.split('').join('\u200a'), lx, r.y + 11);
    ctx.fillStyle = THEME.textDim;
    ctx.font = `500 10px ${THEME.mono}`;
    ctx.fillText(pl.sub, lx, r.y + 23);
  }
  for (const g of ghostLabels) {
    ctx.font = `600 11px ${THEME.font}`;
    const w1 = ctx.measureText(g.line1).width;
    ctx.font = `500 10px ${THEME.mono}`;
    const w2 = ctx.measureText(g.line2).width;
    const tw = Math.max(w1, w2) + 12;
    const th = 30;
    const r = placeLabel(
      `ghost:${g.id}`,
      g.x,
      g.y,
      tw,
      th,
      [
        [-tw / 2, 18],
        [-tw / 2, -18 - th],
        [18, -th / 2],
        [-18 - tw, -th / 2],
        [-tw / 2, 40],
        [-tw / 2, -40 - th],
        [18, 14],
        [-18 - tw, 14],
        [18, -14 - th],
        [-18 - tw, -14 - th],
      ],
      taken,
      w,
      h,
      0.08,
    );
    ctx.fillStyle = 'rgba(10, 6, 24, 0.66)';
    chamfer(ctx, r.x, r.y, tw, th, 4);
    ctx.fill();
    ctx.strokeStyle = g.color.replace(/[\d.]+\)$/, '0.35)');
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = g.color;
    ctx.font = `600 11px ${THEME.font}`;
    ctx.fillText(g.line1, r.x + 6, r.y + 13);
    ctx.fillStyle = THEME.textDim;
    ctx.font = `500 10px ${THEME.mono}`;
    ctx.fillText(g.line2, r.x + 6, r.y + 25);
  }
  ctx.textBaseline = 'alphabetic';

  // ── placement preview ──
  if (inp.placing && inp.hover && isLab) {
    const p = plans[inp.editShip];
    const last = p.legs.length ? p.legs[p.legs.length - 1].to : p.start;
    const [ax, ay] = toS(last.x, last.y);
    const col = OBSERVERS[inp.editShip].color;
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = rgba(col, 0.85);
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

  // ── scale bar (bottom right, left of the zoom buttons) ──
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
  ctx.font = `600 11px ${THEME.display}`;
  ctx.fillStyle = THEME.textDim;
  ctx.textAlign = 'center';
  ctx.fillText(`${barLy} LIGHT-YEAR${barLy === 1 ? '' : 'S'}`, bx + bl / 2, by - 8);

  return { handles, toWorld };
}

export function snap(p: Vec2, step = 0.1): Vec2 {
  return { x: Math.round(p.x / step) * step, y: Math.round(p.y / step) * step };
}

/** Translate to (sx, sy) and squash along the screen-space velocity by 1/γ. */
function applyContraction(ctx: CanvasRenderingContext2D, sx: number, sy: number, vel: Vec2, speed: number, gamma: number) {
  const vx = speed > 1e-9 ? vel.x / speed : 1;
  const vy = speed > 1e-9 ? -vel.y / speed : 0;
  const k = 1 / gamma;
  ctx.transform(1 + (k - 1) * vx * vx, (k - 1) * vx * vy, (k - 1) * vx * vy, 1 + (k - 1) * vy * vy, sx, sy);
}

/**
 * Draw a ship or the station, length-contracted along its velocity in the POV frame.
 * `tau` is the object's own clock reading, which drives its animation.
 */
function drawBody(
  ctx: CanvasRenderingContext2D,
  world: World,
  id: ObserverId,
  sx: number,
  sy: number,
  vel: Vec2,
  gamma: number,
  labT: number,
  tau: number,
  color: string,
) {
  const speed = Math.hypot(vel.x, vel.y);
  const vx = speed > 1e-9 ? vel.x / speed : 1;
  const vy = speed > 1e-9 ? -vel.y / speed : 0;
  const k = 1 / gamma;
  const c11 = 1 + (k - 1) * vx * vx;
  const c12 = (k - 1) * vx * vy;
  const c22 = 1 + (k - 1) * vy * vy;

  let hx = 1;
  let hy = 0;
  const seg = segAt(world.wl[id], labT);
  const burning = seg.accel > 1e-9;
  if (OBSERVERS[id].kind === 'ship') {
    // the nose points where the engine pushes (so ships flip round to brake); coasting ships face their direction of travel
    const hd = burning ? seg.thrust : seg.kind === 'move' && speed > 1e-6 ? { x: vel.x / speed, y: vel.y / speed } : labHeading(world, id, labT);
    hx = hd.x;
    hy = -hd.y;
  }
  const a = c11 * hx + c12 * hy;
  const b = c12 * hx + c22 * hy;
  const c = c11 * -hy + c12 * hx;
  const d = c12 * -hy + c22 * hx;

  ctx.save();
  ctx.transform(a, b, c, d, sx, sy);
  if (OBSERVERS[id].kind === 'station') {
    // a ring station that turns half a revolution per year of its own clock
    const spin = tau * Math.PI;
    ctx.fillStyle = 'rgba(10, 6, 24, 0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + spin;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 5, Math.sin(ang) * 5);
      ctx.lineTo(Math.cos(ang) * 14, Math.sin(ang) * 14);
      ctx.stroke();
    }
    // habitat lights around the ring
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI) / 6 + spin;
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 14, Math.sin(ang) * 14, i % 3 === 0 ? 1.4 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    if (burning) {
      // engine plume: longer for a harder push, flickering 3 times per year of the ship's own clock
      const fl = 6 + 4 * Math.log2(1 + seg.accel / 1.0327) + Math.sin(tau * Math.PI * 6) * 2;
      const grd = ctx.createLinearGradient(-9, 0, -9 - fl * 1.8, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0.95)');
      grd.addColorStop(0.3, 'rgba(126,240,255,0.7)');
      grd.addColorStop(1, 'rgba(126,240,255,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(-8, -3.6);
      ctx.quadraticCurveTo(-9 - fl, 0, -9 - fl * 1.8, 0);
      ctx.quadraticCurveTo(-9 - fl, 0, -8, 3.6);
      ctx.closePath();
      ctx.fill();
    }
    const hull = ctx.createLinearGradient(0, -10, 0, 10);
    hull.addColorStop(0, '#ffffff');
    hull.addColorStop(0.35, color);
    hull.addColorStop(1, rgba(color, 0.75));
    ctx.fillStyle = hull;
    ctx.strokeStyle = 'rgba(10, 6, 24, 0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(4, -3.5);
    ctx.lineTo(-4, -11);
    ctx.lineTo(-7.5, -10.5);
    ctx.lineTo(-5.5, -3.2);
    ctx.lineTo(-9.5, -2.6);
    ctx.lineTo(-9.5, 2.6);
    ctx.lineTo(-5.5, 3.2);
    ctx.lineTo(-7.5, 10.5);
    ctx.lineTo(-4, 11);
    ctx.lineTo(4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(20, 12, 48, 0.75)';
    ctx.beginPath();
    ctx.ellipse(6, 0, 3.4, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A pointer on the edge of the view towards an object that is off screen. */
function drawEdgeMarker(ctx: CanvasRenderingContext2D, w: number, h: number, tx: number, ty: number, name: string, sub: string, col: string) {
  // walk from the view's centre towards the object until we reach the edge band
  const pad = 26;
  const dx = tx - w / 2;
  const dy = ty - h / 2;
  const kx = Math.abs(dx) > 1e-9 ? (w / 2 - pad) / Math.abs(dx) : Infinity;
  const ky = Math.abs(dy) > 1e-9 ? (h / 2 - pad) / Math.abs(dy) : Infinity;
  const k = Math.min(kx, ky, 1);
  const px = w / 2 + dx * k;
  const py = h / 2 + dy * k;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-1, 0);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = `700 11.5px ${THEME.display}`;
  const tw = Math.max(ctx.measureText(name).width, 40) + 12;
  let lx = px - tw / 2 - Math.cos(ang) * (tw / 2 + 12);
  let ly = py - 15 - Math.sin(ang) * 22;
  lx = Math.max(4, Math.min(w - tw - 4, lx));
  ly = Math.max(4, Math.min(h - 32, ly));
  ctx.fillStyle = 'rgba(14, 9, 32, 0.82)';
  chamfer(ctx, lx, ly, tw, 28, 5);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(name, lx + 6, ly + 12);
  ctx.fillStyle = THEME.textDim;
  ctx.font = `500 10px ${THEME.mono}`;
  ctx.fillText(sub, lx + 6, ly + 23);
}

export function chamfer(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.closePath();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
