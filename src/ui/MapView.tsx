import { useEffect, useRef, useState } from 'react';
import { currentView, sceneSeed, useSim, type Layers, type ShipId } from '../model/store';
import type { View } from '../physics/view';
import { restPointInFrame } from '../render/scene';
import { OBSERVERS } from '../physics/world';
import { drawMap, snap, type Handle, type MapCam, type MapOutput } from '../render/map';
import { useCanvasLoop } from './useCanvas';
import { MapKey } from './MapKey';

const LAYER_CHIPS: { key: keyof Layers; label: string; color: string; title: string }[] = [
  { key: 'pings', label: 'Yearly flashes', color: '#ffe9a3', title: 'Each clock flashes once a year; the rings spread out at the speed of light' },
  { key: 'seen', label: 'Telescope view', color: '#5ab0ff', title: 'Glowing ghosts: where each object was when the light now reaching you left it, tinted blue or red by the Doppler effect' },
  { key: 'trails', label: 'Trails', color: '#d6cdf0', title: 'Paths flown so far, as they look in your current frame' },
  { key: 'routes', label: 'Routes', color: '#d6cdf0', title: 'Planned waypoints (fixed relative to the Station)' },
];

export function MapView() {
  const compact = false;
  const cam = useRef<MapCam>({ panX: 0, panY: 0, scale: 40 });
  const needsFit = useRef(true);
  const out = useRef<MapOutput | null>(null);
  const hover = useRef<{ sx: number; sy: number } | null>(null);
  const drag = useRef<{ mode: 'pan' | 'handle'; handle?: Handle; x: number; y: number; moved: boolean } | null>(null);
  const [activeHandle, setActiveHandle] = useState<Handle | null>(null);
  const activeRef = useRef<Handle | null>(null);
  activeRef.current = activeHandle;

  const pov = useSim((s) => s.pov);
  const placing = useSim((s) => s.placing);
  const layers = useSim((s) => s.layers);
  const fitToken = useSim((s) => s.fitToken);
  const toggleLayer = useSim((s) => s.toggleLayer);
  const set = useSim((s) => s.set);

  useEffect(() => {
    needsFit.current = true;
  }, [fitToken]);
  const ref = useCanvasLoop((ctx, w, h) => {
    const s = useSim.getState();
    if (needsFit.current) {
      cam.current = fitCam(s.plans, currentView(s), w, h);
      needsFit.current = false;
    }
    out.current = drawMap({
      ctx,
      w,
      h,
      world: s.world,
      view: currentView(s),
      plans: s.plans,
      layers: s.layers,
      cam: cam.current,
      editShip: s.editShip,
      placing: s.placing && !compact,
      hover: hover.current,
      activeHandle: activeRef.current,
      seed: sceneSeed(s.presetId),
      simple: !s.advanced,
    });
  });

  const local = (e: React.PointerEvent | React.WheelEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  };

  const hitHandle = (sx: number, sy: number): Handle | null => {
    const s = useSim.getState();
    if (s.pov !== 'station' || !s.layers.routes || compact) return null;
    const hs = out.current?.handles ?? [];
    let best: Handle | null = null;
    let bd = 11;
    for (const h of hs) {
      const d = Math.hypot(h.sx - sx, h.sy - sy);
      // prefer the ship being edited when handles overlap
      const bias = h.ship === s.editShip ? -2 : 0;
      if (d + bias < bd) {
        bd = d + bias;
        best = h;
      }
    }
    return best;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const p = local(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const h = hitHandle(p.sx, p.sy);
    if (h) {
      drag.current = { mode: 'handle', handle: h, x: p.sx, y: p.sy, moved: false };
      setActiveHandle(h);
      if (h.ship !== useSim.getState().editShip) set('editShip', h.ship);
    } else {
      drag.current = { mode: 'pan', x: p.sx, y: p.sy, moved: false };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = local(e);
    hover.current = p;
    const d = drag.current;
    if (!d) {
      (e.currentTarget as HTMLElement).style.cursor = hitHandle(p.sx, p.sy) ? 'grab' : useSim.getState().placing && !compact ? 'crosshair' : 'default';
      return;
    }
    if (Math.hypot(p.sx - d.x, p.sy - d.y) > 3) d.moved = true;
    if (d.mode === 'pan') {
      if (!d.moved) return;
      cam.current.panX -= (p.sx - d.x) / cam.current.scale;
      cam.current.panY += (p.sy - d.y) / cam.current.scale;
      d.x = p.sx;
      d.y = p.sy;
      (e.currentTarget as HTMLElement).style.cursor = 'grabbing';
    } else if (d.handle && d.moved && out.current) {
      const w = snap(out.current.toWorld(p.sx, p.sy));
      moveHandle(d.handle, w);
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setActiveHandle(null);
    const s = useSim.getState();
    if (d && !d.moved && d.mode === 'pan' && s.placing && !compact && s.pov === 'station' && out.current) {
      const p = local(e);
      const w = snap(out.current.toWorld(p.sx, p.sy));
      const plan = s.plans[s.editShip];
      const last = plan.legs.length ? plan.legs[plan.legs.length - 1] : null;
      s.setPlan(s.editShip, { ...plan, legs: [...plan.legs, { to: w, speed: last?.speed ?? 0.8, wait: 0 }] });
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    const p = local(e);
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    zoomAt(cam.current, Math.exp(-e.deltaY * 0.0015), p.sx - r.width / 2, p.sy - r.height / 2);
  };

  const editShip = useSim((st) => st.editShip);
  const moving = useSim((st) => {
    const v = currentView(st).frame.u;
    return Math.hypot(v.x, v.y) > 1e-9;
  });
  const povName = OBSERVERS[pov].name;

  return (
    <div className="view">
      <div className="view-bar">
        <div className="view-title">
          <span className="dot" style={{ color: OBSERVERS[pov].color }} />
          <div>
            <b>Map · {pov === 'station' ? 'Station frame' : `${povName}’s frame`}</b>
            <span className="sub">
              {pov === 'station'
                ? 'Positions and clocks as the Station reckons them now'
                : moving
                  ? `${povName}’s momentary rest frame; it changes at every turn`
                  : `${povName} is at rest relative to the Station`}
            </span>
          </div>
        </div>
        <div className="view-tools">
          {LAYER_CHIPS.map((c) => (
            <button
              key={c.key}
              className={`chip ${layers[c.key] ? 'on' : ''}`}
              style={{ ['--sw' as string]: c.color }}
              onClick={() => toggleLayer(c.key)}
              title={c.title}
              aria-pressed={layers[c.key]}
            >
              <span className="sw" />
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="view-canvas">
        <canvas
          ref={ref}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => (hover.current = null)}
          onWheel={onWheel}
          onDoubleClick={() => (needsFit.current = true)}
          aria-label="Map of the observers in the current point of view's frame"
        />
        {layers.seen && <MapKey />}
        <div className="overlay ov-br">
          <button className="icon-btn" title="Zoom in" onClick={() => zoomAt(cam.current, 1.3, 0, 0)}>
            +
          </button>
          <button className="icon-btn" title="Zoom out" onClick={() => zoomAt(cam.current, 1 / 1.3, 0, 0)}>
            −
          </button>
          <button className="icon-btn" title="Fit everything (double-click map)" onClick={() => (needsFit.current = true)}>
            <FitIcon />
          </button>
        </div>
        {placing && (
          <div className="overlay ov-bc">
            <div className="hint">
              <span className="dot" style={{ color: OBSERVERS[editShip].color }} />
              Click to add waypoints for {OBSERVERS[editShip].name}; drag to move them.
              <button className="btn small primary" onClick={() => set('placing', false)}>
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function moveHandle(h: Handle, p: { x: number; y: number }) {
  const s = useSim.getState();
  const plan = s.plans[h.ship as ShipId];
  if (h.index < 0) s.setPlan(h.ship, { ...plan, start: p });
  else s.setPlan(h.ship, { ...plan, legs: plan.legs.map((l, i) => (i === h.index ? { ...l, to: p } : l)) });
}

function zoomAt(cam: MapCam, k: number, dx: number, dy: number) {
  const s0 = cam.scale;
  const s1 = Math.max(2, Math.min(600, s0 * k));
  // keep the world point under the cursor fixed
  cam.panX += dx / s0 - dx / s1;
  cam.panY -= dy / s0 - dy / s1;
  cam.scale = s1;
}

/** Zoom so every route point and every object, as placed in the current frame, fits around the POV. */
function fitCam(plans: ReturnType<typeof useSim.getState>['plans'], view: View, w: number, h: number): MapCam {
  const f = view.frame;
  const pts: { x: number; y: number }[] = [];
  for (const p of [plans.ship1, plans.ship2]) {
    for (const q of [p.start, ...p.legs.map((l) => l.to)]) pts.push(f.pov === 'station' ? q : restPointInFrame(f, q));
  }
  for (const o of Object.values(view.others)) if (o) pts.push({ x: o.calc.ep.x, y: o.calc.ep.y });
  let rx = 1;
  let ry = 1;
  for (const q of pts) {
    rx = Math.max(rx, Math.abs(q.x - f.Ep.x) + 0.6);
    ry = Math.max(ry, Math.abs(q.y - f.Ep.y) + 0.6);
  }
  const scale = Math.min(w / 2 / rx, h / 2 / ry) * 0.86;
  return { panX: 0, panY: 0, scale: Math.max(2, Math.min(600, scale)) };
}

export function FitIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M1.5 5V1.5H5M9 1.5h3.5V5M12.5 9v3.5H9M5 12.5H1.5V9" />
    </svg>
  );
}
