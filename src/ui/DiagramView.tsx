import { useRef, useState } from 'react';
import { currentView, useSim } from '../model/store';
import { OBSERVERS } from '../physics/world';
import { drawDiagram, fitDiagram, type DiagramCam } from '../render/diagram';
import { useCanvasLoop } from './useCanvas';
import { FitIcon } from './MapView';

export function DiagramView({ compact }: { compact: boolean }) {
  const cam = useRef<DiagramCam | null>(null);
  const [auto, setAuto] = useState(true);
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const drag = useRef<{ x: number; y: number } | null>(null);

  const pov = useSim((s) => s.pov);
  const axis = useSim((s) => s.diagramAxis);
  const layers = useSim((s) => s.layers);
  const set = useSim((s) => s.set);
  const toggleLayer = useSim((s) => s.toggleLayer);

  const ref = useCanvasLoop((ctx, w, h) => {
    const s = useSim.getState();
    const view = currentView(s);
    if (autoRef.current || !cam.current) cam.current = fitDiagram(s.world, view, s.diagramAxis, w, h);
    drawDiagram({ ctx, w, h, world: s.world, view, layers: s.layers, axis: s.diagramAxis, cam: cam.current, compact });
  });

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !cam.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    setAuto(false);
    cam.current.cx -= dx / cam.current.scale;
    cam.current.ct += dy / cam.current.scale;
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const onWheel = (e: React.WheelEvent) => {
    if (!cam.current) return;
    setAuto(false);
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2;
    const dy = e.clientY - r.top - r.height / 2;
    const s0 = cam.current.scale;
    const s1 = Math.max(1, Math.min(800, s0 * Math.exp(-e.deltaY * 0.0015)));
    cam.current.cx += dx / s0 - dx / s1;
    cam.current.ct -= dy / s0 - dy / s1;
    cam.current.scale = s1;
  };

  const name = OBSERVERS[pov].name;
  return (
    <div className="view">
      <div className="view-bar">
        <div className="view-title">
          <span className="dot" style={{ color: OBSERVERS[pov].color }} />
          <div>
            <b>Spacetime · {pov === 'station' ? 'Station frame' : `${name}’s frame`}</b>
            <span className="sub">Time runs up; light travels at 45°; ticks mark each clock’s years</span>
          </div>
        </div>
        <div className="view-tools">
          <button className={`chip ${layers.othersNow ? 'on' : ''}`} onClick={() => toggleLayer('othersNow')} aria-pressed={layers.othersNow} title="Draw each observer's own line of 'now'">
            <span className="sw" />
            Everyone’s “now”
          </button>
          <button
            className={`chip ${layers.hyperbolas ? 'on' : ''}`}
            onClick={() => toggleLayer('hyperbolas')}
            aria-pressed={layers.hyperbolas}
            title="Curves of equal proper time since launch; they look the same in every frame"
          >
            <span className="sw" />
            Hyperbolas
          </button>
          <div className="seg" title="Which space axis to plot (motion along the other is hidden)">
            {(['x', 'y'] as const).map((a) => (
              <button key={a} className={axis === a ? 'on' : ''} onClick={() => set('diagramAxis', a)}>
                {a}
              </button>
            ))}
          </div>
          <button className="icon-btn" title="Fit the whole history (double-click)" onClick={() => setAuto(true)} style={auto ? { color: 'var(--accent)' } : undefined}>
            <FitIcon />
          </button>
        </div>
      </div>
      <div className="view-canvas">
        <canvas
          ref={ref}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onWheel={onWheel}
          onDoubleClick={() => setAuto(true)}
          aria-label="Spacetime diagram in the current point of view's frame"
        />
        <div className="overlay legend">
          <span>
            <i style={{ border: '2px solid #fff' }} />
            meeting
          </span>
          <span>
            <i style={{ border: '1.5px solid #cbd5e1', borderRadius: 2, transform: 'rotate(45deg) scale(.8)' }} />
            manoeuvre
          </span>
          <span>
            <i style={{ border: '1.5px solid #fde68a' }} />
            seen now
          </span>
          {!compact && (
            <span>
              <i style={{ background: 'rgba(253,230,138,.25)', borderRadius: 2 }} />
              visible region (past light cone)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
