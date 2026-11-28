/**
 * Decorative painted backdrops: a procedural nebula (domain-warped value noise in saturated
 * sci-fi colours) and planet sprites. Rendered once into offscreen canvases and cached.
 */
import type { Place } from '../model/places';
import { hexToRgb, mulberry32 } from './theme';

function makeNoise(seed: number) {
  const r = mulberry32(seed);
  const N = 256;
  const perm = new Uint16Array(N * 2);
  const vals = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    perm[i] = i;
    vals[i] = r();
  }
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  const lat = (x: number, y: number) => vals[perm[(perm[x & 255] + y) & 511] & 255];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = smooth(x - xi);
    const fy = smooth(y - yi);
    const a = lat(xi, yi);
    const b = lat(xi + 1, yi);
    const c = lat(xi, yi + 1);
    const d = lat(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x: number, y: number, oct = 5) => {
    let s = 0;
    let amp = 0.5;
    let f = 1;
    for (let o = 0; o < oct; o++) {
      s += amp * noise(x * f, y * f);
      f *= 2.03;
      amp *= 0.5;
    }
    return s / (1 - Math.pow(0.5, oct));
  };
}

const NEBULA_SCHEMES: [string, string, string][] = [
  ['#ff4fd8', '#2de2e6', '#6a3cff'],
  ['#ff8a3d', '#ff3f8e', '#4b2bd6'],
  ['#2de2e6', '#7b5cff', '#ff6ad5'],
  ['#ffb547', '#e8459d', '#2b6bff'],
  ['#58f5a8', '#2ab7ff', '#8a3cff'],
];

export function nebulaScheme(seed: number): [string, string, string] {
  return NEBULA_SCHEMES[seed % NEBULA_SCHEMES.length];
}

const nebulaCache = new Map<number, HTMLCanvasElement>();

export function nebula(seed: number): HTMLCanvasElement {
  const hit = nebulaCache.get(seed);
  if (hit) return hit;
  const S = 420;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  const fbm = makeNoise(seed);
  const fbm2 = makeNoise(seed * 7 + 3);
  const scheme = NEBULA_SCHEMES[seed % NEBULA_SCHEMES.length].map(hexToRgb);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * 3.2;
      const v = (y / S) * 3.2;
      // domain warp for wispy, painterly clouds
      const wx = fbm(u + 1.7, v + 9.2, 4);
      const wy = fbm(u + 8.3, v + 2.8, 4);
      const d = fbm(u + 2.2 * wx, v + 2.2 * wy);
      const hue = fbm2(u * 0.7 + wx, v * 0.7 - wy, 3);
      const dust = fbm2(u * 2.3 + 5, v * 2.3 + 1, 4);
      let dens = Math.max(0, d - 0.42) * 2.4;
      dens *= 1 - Math.max(0, dust - 0.55) * 1.8; // dark lanes
      dens = Math.min(1, Math.max(0, dens));
      const t = Math.min(1, Math.max(0, (hue - 0.3) * 2.2));
      const a = scheme[0];
      const b = scheme[1];
      const k = scheme[2];
      const m = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      const c1 = t < 0.5 ? a : b;
      const c2 = t < 0.5 ? k : a;
      const i = (y * S + x) * 4;
      img.data[i] = c1[0] + (c2[0] - c1[0]) * m;
      img.data[i + 1] = c1[1] + (c2[1] - c1[1]) * m;
      img.data[i + 2] = c1[2] + (c2[2] - c1[2]) * m;
      img.data[i + 3] = Math.pow(dens, 1.25) * 210;
    }
  }
  g.putImageData(img, 0, 0);
  nebulaCache.set(seed, c);
  return c;
}

const planetCache = new Map<number, HTMLCanvasElement>();
export const PLANET_SPRITE = 160;

/** A shaded planet sprite (with optional ring), centred, drawn for a planet of radius 50px. */
export function planetSprite(p: Place): HTMLCanvasElement {
  const hit = planetCache.get(p.seed);
  if (hit) return hit;
  const S = PLANET_SPRITE;
  const R = 50;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const cx = S / 2;
  const cy = S / 2;
  const st = p.style;
  const r = mulberry32(p.seed + 5);

  // atmosphere glow
  const glow = g.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 1.55);
  const [gr, gg, gb] = hexToRgb(st.glow);
  glow.addColorStop(0, `rgba(${gr},${gg},${gb},0.55)`);
  glow.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, S, S);

  const ring = (front: boolean) => {
    if (!st.ring) return;
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.35);
    g.scale(1, st.ringTilt);
    g.beginPath();
    if (front) g.rect(-S, 0, 2 * S, S);
    else g.rect(-S, -S, 2 * S, S);
    g.clip();
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = `rgba(${hexToRgb(st.light).join(',')},${0.5 - k * 0.13})`;
      g.lineWidth = 5 - k;
      g.beginPath();
      g.arc(0, 0, R * (1.45 + k * 0.13), 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  };
  ring(false);

  // body
  g.save();
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = st.base;
  g.fillRect(0, 0, S, S);
  // bands
  for (let k = 0; k < st.bands; k++) {
    const y = cy - R + (2 * R * (k + r())) / st.bands;
    g.fillStyle = r() > 0.5 ? `rgba(${hexToRgb(st.dark).join(',')},0.35)` : `rgba(${hexToRgb(st.light).join(',')},0.25)`;
    g.beginPath();
    g.ellipse(cx + (r() - 0.5) * 20, y, R * 1.4, 3 + r() * 7, (r() - 0.5) * 0.3, 0, Math.PI * 2);
    g.fill();
  }
  // spots
  for (let k = 0; k < 5; k++) {
    g.fillStyle = `rgba(${hexToRgb(st.dark).join(',')},0.25)`;
    g.beginPath();
    g.arc(cx + (r() - 0.5) * 70, cy + (r() - 0.5) * 70, 3 + r() * 9, 0, Math.PI * 2);
    g.fill();
  }
  // lighting: lit from upper left
  const shade = g.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.1, cx, cy, R * 1.05);
  shade.addColorStop(0, 'rgba(255,255,255,0.35)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0)');
  shade.addColorStop(1, `rgba(${hexToRgb(st.dark).join(',')},0.85)`);
  g.fillStyle = shade;
  g.fillRect(0, 0, S, S);
  g.restore();
  // rim light
  g.strokeStyle = `rgba(${hexToRgb(st.light).join(',')},0.55)`;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(cx, cy, R - 0.5, Math.PI * 0.9, Math.PI * 1.6);
  g.stroke();
  ring(true);
  planetCache.set(p.seed, c);
  return c;
}
