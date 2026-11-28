import { useEffect, useRef, useState } from 'react';
import { currentView, sceneSeed, useSim } from '../model/store';
import { placesFor } from '../model/places';
import { OBSERVERS, ageAt } from '../physics/world';
import { G, segAt } from '../physics/worldline';
import { CockpitScene } from '../render/cockpit';
import { nebulaScheme } from '../render/nebula';
import { fmt, fmtSpeed } from '../render/theme';

/** First-person view out of the window of the current point of view. */
export function CockpitView() {
  const glRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CockpitScene | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const pov = useSim((s) => s.pov);
  const presetId = useSim((s) => s.presetId);
  const view = useSim((s) => currentView(s));
  const world = useSim((s) => s.world);
  const seg = segAt(world.wl[pov], view.frame.E.t);
  const gs = seg.accel / G;
  const info = OBSERVERS[pov];
  const u = view.frame.u;
  const speed = Math.hypot(u.x, u.y);
  const gamma = 1 / Math.sqrt(1 - speed * speed);

  useEffect(() => {
    let sc: CockpitScene;
    try {
      sc = new CockpitScene(glRef.current!, nebulaScheme(sceneSeed(presetId)));
    } catch {
      setFailed(true);
      return;
    }
    sceneRef.current = sc;
    let raf = 0;
    let plans: unknown = null;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const measure = () => {
      const r = wrapRef.current!.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      sc.resize(w, h);
      const lc = labelRef.current!;
      lc.width = Math.round(w * dpr);
      lc.height = Math.round(h * dpr);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(wrapRef.current!);
    measure();
    const lctx = labelRef.current!.getContext('2d')!;
    const loop = () => {
      const s = useSim.getState();
      if (s.plans !== plans) {
        plans = s.plans;
        sc.setPlaces(placesFor(s.plans));
      }
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sc.render(s.world, currentView(s), lctx, w, h, placesFor(s.plans));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      sc.dispose();
      sceneRef.current = null;
    };
  }, [presetId]);

  const look = (yaw: number) => {
    if (!sceneRef.current) return;
    sceneRef.current.lookYaw = yaw;
    sceneRef.current.lookPitch = 0;
  };

  const moving = speed > 0.02;
  const engine =
    pov === 'station'
      ? { state: 'No engines', note: 'The Station never moves.' }
      : seg.phase === 'accel'
        ? { state: 'Burning · speeding up', note: `${info.crew} feels ${fmt(gs, 1)} g pushing back into the seat.` }
        : seg.phase === 'brake'
          ? { state: 'Burning · braking', note: `Flipped round, engine first, ${info.crew} feels ${fmt(gs, 1)} g.` }
          : seg.phase === 'arc'
            ? { state: 'Burning · turning', note: `Swinging round the corner at ${fmt(gs, 1)} g.` }
            : seg.phase === 'cruise'
              ? { state: 'Off · coasting', note: `Weightless, drifting at ${fmtSpeed(speed)}.` }
              : { state: 'Off · at rest', note: 'Parked relative to the Station.' };
  const burning = seg.accel > 1e-9;
  return (
    <div className="view">
      <div className="view-bar">
        <div className="view-title">
          <span className="dot" style={{ color: info.color }} />
          <div>
            <b>
              {pov === 'station' ? 'Observation deck' : 'Ship’s window'} · {info.name}
            </b>
            <span className="sub">
              What {info.crew} actually sees: light-delayed, aberrated and Doppler-shifted. Drag to look around.
            </span>
          </div>
        </div>
        <div className="view-tools">
          {(
            [
              ['Ahead', 0],
              ['Left', Math.PI / 2],
              ['Right', -Math.PI / 2],
              ['Behind', Math.PI],
            ] as const
          ).map(([label, yaw]) => (
            <button key={label} className="chip on" onClick={() => look(yaw)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div
        className="view-canvas cockpit"
        ref={wrapRef}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!drag.current || !sceneRef.current) return;
          const k = 0.0045;
          sceneRef.current.lookYaw += (e.clientX - drag.current.x) * k;
          sceneRef.current.lookPitch = Math.max(-1.3, Math.min(1.3, sceneRef.current.lookPitch + (e.clientY - drag.current.y) * k));
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (drag.current = null)}
        onDoubleClick={() => look(0)}
      >
        <canvas ref={glRef} aria-label={`View out of ${info.name}'s window`} />
        <canvas ref={labelRef} className="labels" aria-hidden />
        <div className="engine-glow" style={{ opacity: burning ? Math.min(0.9, 0.35 + 0.2 * Math.log2(1 + gs)) : 0 }} aria-hidden />
        {failed && <div className="cockpit-fail">This view needs WebGL, which isn’t available in this browser.</div>}
        <div className="hud hud-bl">
          <SpeedGauge speed={speed} />
          <div className={`hud-card ${burning ? 'burning' : ''}`}>
            <span className="hud-label">Engines</span>
            <b className="hud-state">{engine.state}</b>
            <span className="hud-note">{engine.note}</span>
          </div>
          <div className="hud-card">
            <span className="hud-label">Time stretch</span>
            <b className="hud-big">×{gamma < 10 ? gamma.toFixed(2) : gamma.toFixed(1)}</b>
            <span className="hud-note">
              {moving
                ? `1 year for ${info.crew} = ${fmt(gamma, 2)} years on Station clocks`
                : `At rest relative to the stars: no stretch`}
            </span>
          </div>
        </div>
        <div className="hud hud-tl">
          <div className="hud-card wide">
            <span className="hud-label">
              {info.crew} · age {fmt(ageAt(view.frame.tau), 1)}
            </span>
            <p>
              {burning && seg.phase === 'accel'
                ? `Accelerating through ${fmtSpeed(speed)}. As the speed climbs, watch the stars slide forward, bunch up ahead and turn blue, while the sky behind empties and reddens.`
                : burning && seg.phase === 'brake'
                  ? `Braking from ${fmtSpeed(speed)}. As ${info.name} slows, the crowded, blue sky ahead relaxes back towards normal.`
                  : moving
                ? `Moving at ${fmtSpeed(speed)} relative to the stars. Light from ahead piles up: stars there crowd together, turn blue and brighten. Behind, they spread out, redden and fade. Look behind to compare.`
                : 'At rest relative to the stars, so the sky looks normal. Ships appear where their light left them, tinted blue if approaching and red if receding.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A speedometer from 0 to the speed of light, with c as the redline. */
function SpeedGauge({ speed }: { speed: number }) {
  const R = 46;
  const cx = 60;
  const cy = 58;
  const a0 = Math.PI * 0.8;
  const a1 = Math.PI * 2.2;
  const at = (f: number) => a0 + (a1 - a0) * f;
  const pt = (a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const arc = (f0: number, f1: number, r: number) => {
    const [x0, y0] = pt(at(f0), r);
    const [x1, y1] = pt(at(f1), r);
    return `M${x0} ${y0} A${r} ${r} 0 ${(f1 - f0) * (a1 - a0) > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const [nx, ny] = pt(at(Math.min(speed, 1)), R - 8);
  return (
    <div className="hud-card gauge">
      <span className="hud-label">Speed vs. light</span>
      <svg width="120" height="92" viewBox="0 0 120 92" aria-label={`Speed ${fmtSpeed(speed)}`}>
        <path d={arc(0, 1, R)} stroke="rgba(196,181,253,0.2)" strokeWidth="6" fill="none" />
        <path d={arc(0, Math.max(0.001, Math.min(speed, 1)), R)} stroke="var(--accent)" strokeWidth="6" fill="none" style={{ filter: 'drop-shadow(0 0 4px var(--accent))' }} />
        <path d={arc(0.97, 1, R)} stroke="var(--red)" strokeWidth="6" fill="none" />
        {[0.25, 0.5, 0.75].map((f) => {
          const [x0, y0] = pt(at(f), R - 6);
          const [x1, y1] = pt(at(f), R + 4);
          return <line key={f} x1={x0} y1={y0} x2={x1} y2={y1} stroke="rgba(243,239,255,0.5)" strokeWidth="1" />;
        })}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="3.5" fill="#fff" />
        <text x={cx} y={cy + 26} textAnchor="middle" fill="#f3efff" fontFamily="Saira Semi Condensed, sans-serif" fontWeight="700" fontSize="18">
          {fmtSpeed(speed)}
        </text>
        <text x={pt(at(1), R + 12)[0] + 4} y={pt(at(1), R + 12)[1] - 2} textAnchor="middle" fill="var(--red)" fontSize="10" fontFamily="Saira Semi Condensed, sans-serif" fontWeight="700">
          c
        </text>
      </svg>
    </div>
  );
}
