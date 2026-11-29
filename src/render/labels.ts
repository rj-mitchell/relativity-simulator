/**
 * Stable label layout for animated scenes.
 *
 * Each label has a list of candidate offsets from its anchor. A label keeps the slot it had
 * last frame unless another slot is clearly better (hysteresis), and when it does move it
 * glides there, so labels never flicker between above and below a moving ship.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Memo {
  idx: number;
  ox: number;
  oy: number;
  frame: number;
}

const memory = new Map<string, Memo>();
let frame = 0;

/** Call once per drawn frame (per scene) before placing labels. */
export function beginLabelFrame() {
  frame++;
  if (memory.size > 400) for (const [k, m] of memory) if (frame - m.frame > 120) memory.delete(k);
}

function score(r: Rect, taken: Rect[], W: number, H: number): number {
  let s = 0;
  for (const q of taken) {
    const ox = Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x);
    const oy = Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y);
    if (ox > 0 && oy > 0) s += ox * oy;
  }
  const outX = Math.max(0, 4 - r.x) + Math.max(0, r.x + r.w - (W - 4));
  const outY = Math.max(0, 4 - r.y) + Math.max(0, r.y + r.h - (H - 4));
  return s + (outX * r.h + outY * r.w) * 4;
}

/**
 * Place a label of size bw×bh near anchor (ax, ay), choosing among `offsets` (top-left corner
 * relative to the anchor, in order of preference). Returns the rectangle to draw and records
 * it in `taken`.
 */
export function placeLabel(
  key: string,
  ax: number,
  ay: number,
  bw: number,
  bh: number,
  offsets: [number, number][],
  taken: Rect[],
  W: number,
  H: number,
  stickiness = 0.18,
): Rect {
  const scores = offsets.map(([dx, dy]) => score({ x: ax + dx, y: ay + dy, w: bw, h: bh }, taken, W, H));
  let idx = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] < scores[idx] - 1e-6) idx = i;
  const prev = memory.get(key);
  const fresh = !prev || frame - prev.frame > 2 || prev.idx >= offsets.length;
  if (!fresh && prev) {
    // keep the old slot unless the best alternative is clearly better
    const tolerance = Math.max(30, stickiness * bw * bh);
    if (scores[prev.idx] <= scores[idx] + tolerance) idx = prev.idx;
  }
  const [tx, ty] = offsets[idx];
  const k = 0.2;
  const ox = fresh ? tx : prev!.ox + (tx - prev!.ox) * k;
  const oy = fresh ? ty : prev!.oy + (ty - prev!.oy) * k;
  memory.set(key, { idx, ox, oy, frame });
  const r = { x: ax + ox, y: ay + oy, w: bw, h: bh };
  taken.push(r);
  return r;
}

/**
 * Push apart screen positions closer than minPx, continuously (no snapping), keeping the
 * `fixed` item where it is. Returns display positions; true positions are unchanged.
 */
export function repel<T extends { sx: number; sy: number; tx: number; ty: number }>(items: T[], minPx: number, fixed: number) {
  for (const it of items) {
    it.tx = it.sx;
    it.ty = it.sy;
  }
  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        let dx = b.tx - a.tx;
        let dy = b.ty - a.ty;
        let d = Math.hypot(dx, dy);
        if (d >= minPx) continue;
        if (d < 1e-3) {
          // perfectly overlapping: separate along a fixed direction per pair
          const ang = -Math.PI / 2 + (i * 2 + j) * 1.3;
          dx = Math.cos(ang);
          dy = Math.sin(ang);
          d = 1e-3;
        }
        const push = (minPx - d) / (d > 1e-3 ? d : 1);
        const ux = (d > 1e-3 ? dx : dx) * push;
        const uy = (d > 1e-3 ? dy : dy) * push;
        if (i === fixed) {
          b.tx += ux;
          b.ty += uy;
        } else if (j === fixed) {
          a.tx -= ux;
          a.ty -= uy;
        } else {
          a.tx -= ux / 2;
          a.ty -= uy / 2;
          b.tx += ux / 2;
          b.ty += uy / 2;
        }
      }
  }
}
