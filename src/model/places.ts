/**
 * Named places (planets) derived from the flight plans: real destinations and far-off launch
 * points become planets, while gentle course corners stay anonymous. Planets are at rest in the
 * Station frame, so in a moving frame they are length-contracted like everything else.
 */
import type { Plans } from '../physics/world';
import type { Vec2 } from '../physics/vec';
import { mulberry32 } from '../render/theme';

export interface PlanetStyle {
  /** Base, shadow and highlight colours of the surface. */
  base: string;
  dark: string;
  light: string;
  /** Atmosphere glow colour. */
  glow: string;
  ring: boolean;
  ringTilt: number;
  bands: number;
}

export interface Place {
  id: string;
  name: string;
  pos: Vec2;
  /** Radius in light-years (drawn larger than life, like the ships). */
  radius: number;
  style: PlanetStyle;
  seed: number;
}

const PALETTES: Omit<PlanetStyle, 'ring' | 'ringTilt' | 'bands'>[] = [
  { base: '#36c9a8', dark: '#0d4f57', light: '#b8ffe4', glow: '#5cf2d0' }, // jade
  { base: '#ff9a52', dark: '#7a2f1d', light: '#ffe0a8', glow: '#ffb36b' }, // desert
  { base: '#ff5fb8', dark: '#5c1650', light: '#ffc3ea', glow: '#ff7fd0' }, // fuchsia
  { base: '#6fa8ff', dark: '#1b2c7a', light: '#d6e6ff', glow: '#8ab8ff' }, // ice
  { base: '#b08cff', dark: '#3a1f7a', light: '#e8dcff', glow: '#c3a6ff' }, // amethyst
  { base: '#e8d06a', dark: '#6b5216', light: '#fff6c7', glow: '#ffe27a' }, // sulphur
  { base: '#ff6b6b', dark: '#5e1420', light: '#ffd0c4', glow: '#ff8a7a' }, // rust
];

const SYL_A = ['Ke', 'Vo', 'Thal', 'Ery', 'Mur', 'Zel', 'Quo', 'Aph', 'Nor', 'Sil', 'Oro', 'Tey', 'Ixa', 'Lum', 'Dra', 'Cae', 'Hel', 'Yra'];
const SYL_B = ['pra', 'ssa', 'ion', 'dos', 'ani', 'ora', 'rix', 'elia', 'vek', 'tor', 'una', 'mir', 'phae', 'gon', 'leth', 'qua', 'ndis', 'res'];
const SUFFIX = ['', '', '', ' Prime', ' IV', ' b', ' Major', ' VII', ''];

export function placeName(seed: number): string {
  const r = mulberry32(seed);
  const a = SYL_A[Math.floor(r() * SYL_A.length)];
  const b = SYL_B[Math.floor(r() * SYL_B.length)];
  return a + b + SUFFIX[Math.floor(r() * SUFFIX.length)];
}

function hash(x: number, y: number): number {
  const xi = Math.round(x * 10);
  const yi = Math.round(y * 10);
  let h = (xi * 73856093) ^ (yi * 19349663) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}

function styleFor(seed: number): PlanetStyle {
  const r = mulberry32(seed + 17);
  const p = PALETTES[Math.floor(r() * PALETTES.length)];
  return { ...p, ring: r() < 0.45, ringTilt: 0.25 + r() * 0.3, bands: 3 + Math.floor(r() * 4) };
}

const MERGE = 1.5;
const NEAR_STATION = 2;
const cache = new WeakMap<Plans, Place[]>();

export function placesFor(plans: Plans): Place[] {
  const hit = cache.get(plans);
  if (hit) return hit;
  const pts: Vec2[] = [];
  for (const p of [plans.ship1, plans.ship2]) {
    if (Math.hypot(p.start.x, p.start.y) > NEAR_STATION) pts.push(p.start);
    let prev = p.start;
    p.legs.forEach((l, i) => {
      const next = p.legs[i + 1];
      // a corner is a waypoint the ship sweeps through with a small change of heading
      let corner = false;
      if (next && l.wait < 1e-9) {
        const a = { x: l.to.x - prev.x, y: l.to.y - prev.y };
        const b = { x: next.to.x - l.to.x, y: next.to.y - l.to.y };
        const cos = (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y) || 1);
        corner = cos > Math.cos((45 * Math.PI) / 180);
      }
      if (!corner && Math.hypot(l.to.x, l.to.y) > 0.6) pts.push(l.to);
      prev = l.to;
    });
  }
  // merge nearby points into one place
  const groups: Vec2[][] = [];
  for (const q of pts) {
    const g = groups.find((gg) => gg.some((r) => Math.hypot(r.x - q.x, r.y - q.y) < MERGE));
    if (g) g.push(q);
    else groups.push([q]);
  }
  const used = new Set<string>();
  const out = groups.map((g) => {
    const pos = { x: g.reduce((s, q) => s + q.x, 0) / g.length, y: g.reduce((s, q) => s + q.y, 0) / g.length };
    let seed = hash(pos.x, pos.y);
    let name = placeName(seed);
    while (used.has(name)) name = placeName(++seed);
    used.add(name);
    return { id: `${pos.x.toFixed(2)},${pos.y.toFixed(2)}`, name, pos, radius: 0.3, style: styleFor(seed), seed };
  });
  cache.set(plans, out);
  return out;
}
