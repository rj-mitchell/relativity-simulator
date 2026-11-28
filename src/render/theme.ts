export const THEME = {
  bg: '#0a0618',
  bg2: '#150d2e',
  grid: 'rgba(196, 181, 253, 0.06)',
  gridMajor: 'rgba(196, 181, 253, 0.12)',
  axis: 'rgba(196, 181, 253, 0.3)',
  text: '#f3efff',
  textDim: 'rgba(214, 205, 240, 0.6)',
  light: '#ffe9a3',
  red: '#f87171',
  blue: '#60a5fa',
  font: '"Inter", system-ui, sans-serif',
  display: '"Saira Semi Condensed", "Inter", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Colour for a Doppler factor D (seen rate / emitted rate): red when receding (D < 1),
 * blue when approaching (D > 1), white when unshifted. Saturates at D = 1/4 and 4.
 */
export function dopplerRgb(D: number): [number, number, number] {
  const t = Math.max(-1, Math.min(1, Math.log2(D) / 2));
  const white: [number, number, number] = [241, 245, 249];
  return t >= 0 ? mix(white, [72, 149, 255], t) : mix(white, [255, 92, 92], -t);
}

export function dopplerColor(D: number, a = 1): string {
  const [r, g, b] = dopplerRgb(D);
  return `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${a})`;
}

export function dopplerWord(D: number): string {
  if (D > 1.02) return 'blueshift';
  if (D < 0.98) return 'redshift';
  return 'no shift';
}

export const fmt = (v: number, d = 2) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : v.toFixed(d));

export function fmtYears(v: number, d = 2): string {
  return `${fmt(v, d)} yr`;
}

export function fmtSpeed(v: number): string {
  if (v < 0.0005) return '0c';
  if (v > 0.9995 && v < 1) return `${v.toFixed(4)}c`;
  if (v >= 10) return `${v.toFixed(0)}c`;
  if (v >= 1) return `${v.toFixed(1)}c`;
  const two = v.toFixed(2);
  return `${v > 0.95 && Math.abs(v - Number(two)) > 5e-4 ? v.toFixed(3) : two}c`;
}

export function fmtPct(r: number): string {
  if (r >= 10) return `${r.toFixed(0)}×`;
  return `${(r * 100).toFixed(r < 0.1 ? 1 : 0)}%`;
}

/** Seeded RNG for decorative star fields. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
