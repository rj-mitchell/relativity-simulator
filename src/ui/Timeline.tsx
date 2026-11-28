import { useRef } from 'react';
import { currentView, tauEnd, useSim } from '../model/store';
import { markersFor } from '../model/timeline';
import { OBSERVERS, ageAt } from '../physics/world';
import { fmt } from '../render/theme';

const SPEEDS = [0.25, 0.5, 1, 2, 4];

export function Timeline() {
  const pov = useSim((s) => s.pov);
  const tau = useSim((s) => s.tau);
  const world = useSim((s) => s.world);
  const playing = useSim((s) => s.playing);
  const speed = useSim((s) => s.speed);
  const loop = useSim((s) => s.loop);
  const maths = useSim((s) => s.maths);
  const { togglePlay, setTau, setSpeed, set } = useSim.getState();
  const end = useSim((s) => tauEnd(s));
  const labT = useSim((s) => currentView(s).frame.E.t);
  const markers = markersFor(world, pov);
  const col = OBSERVERS[pov].color;
  const wrap = useRef<HTMLDivElement>(null);
  const scrubbing = useRef(false);

  const pct = (v: number) => `${(Math.max(0, Math.min(v, end)) / end) * 100}%`;
  const scrubTo = (clientX: number) => {
    const r = wrap.current!.getBoundingClientRect();
    setTau(((clientX - r.left) / r.width) * end);
  };
  const tickStep = end > 40 ? 10 : end > 16 ? 5 : end > 6 ? 2 : 1;
  const ticks: number[] = [];
  for (let k = tickStep; k < end - Math.max(tickStep * 0.45, end * 0.1); k += tickStep) ticks.push(k);

  return (
    <div className="timeline">
      <button className="play" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} title="Play / pause (space)">
        {playing ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <rect x="3" y="2" width="3.6" height="12" rx="1" />
            <rect x="9.4" y="2" width="3.6" height="12" rx="1" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M4 2.2v11.6a.8.8 0 0 0 1.2.7l9.4-5.8a.8.8 0 0 0 0-1.4L5.2 1.5A.8.8 0 0 0 4 2.2z" />
          </svg>
        )}
      </button>
      <div className="readout">
        <div className="big" style={{ color: col }}>
          {fmt(tau)} <span style={{ fontSize: 13, color: 'var(--text-3)' }}>yr</span>
        </div>
        <div className="lbl">
          on {OBSERVERS[pov].name} · {OBSERVERS[pov].crew} is {fmt(ageAt(tau), 1)}
          {maths && pov !== 'station' && <> · Station t = {fmt(labT)}</>}
        </div>
      </div>
      <div
        className="track-wrap"
        ref={wrap}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('.marker')) return;
          scrubbing.current = true;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          scrubTo(e.clientX);
        }}
        onPointerMove={(e) => scrubbing.current && scrubTo(e.clientX)}
        onPointerUp={() => (scrubbing.current = false)}
        role="slider"
        aria-label="Time on the current observer's clock"
        aria-valuemin={0}
        aria-valuemax={end}
        aria-valuenow={tau}
      >
        <div className="track">
          <div className="fill" style={{ width: pct(tau), background: `linear-gradient(90deg, transparent, ${col})` }} />
        </div>
        <div className="track-ticks">
          <span style={{ left: 0, transform: 'none' }}>0</span>
          {ticks.map((k) => (
            <span key={k} style={{ left: pct(k) }}>
              {k}
            </span>
          ))}
          <span style={{ right: 0, transform: 'none' }}>{fmt(end, 1)}</span>
        </div>
        {markers
          .filter((m) => m.tau > 1e-6 && m.tau <= end)
          .map((m, i) => (
            <div
              key={i}
              className={`marker ${m.kind} ${m.tau / end > 0.6 ? 'tip-left' : m.tau / end < 0.25 ? 'tip-right' : ''}`}
              style={{ left: pct(m.tau), ['--mc' as string]: m.color }}
              onClick={() => setTau(m.tau + 1e-6)}
            >
              <span className="tip">
                <span className="mono" style={{ color: 'var(--text-3)' }}>
                  {fmt(m.tau)} yr
                </span>{' '}
                {m.label}
              </span>
            </div>
          ))}
        <div className="thumb" style={{ left: pct(tau), ['--c' as string]: col }} />
      </div>
      <div className="tl-right">
        <div className="seg" title="Playback speed: years on your clock per second">
          {SPEEDS.map((v) => (
            <button key={v} className={v === speed ? 'on' : ''} onClick={() => setSpeed(v)}>
              {v}×
            </button>
          ))}
        </div>
        <button className={`icon-btn`} title="Loop" onClick={() => set('loop', !loop)} style={loop ? { color: 'var(--accent)', borderColor: 'var(--accent)' } : undefined} aria-pressed={loop}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7a5 5 0 0 1 8.6-3.4L13 5M13 2v3h-3M13 9a5 5 0 0 1-8.6 3.4L3 11M3 14v-3h3" />
          </svg>
        </button>
      </div>
    </div>
  );
}
