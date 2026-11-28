import { useEffect, useRef, useState } from 'react';
import { useSim } from '../model/store';
import { markersFor, type Marker } from '../model/timeline';
import { OBSERVERS, meetingLabel, type Meeting } from '../physics/world';
import { fmt } from '../render/theme';

interface Toast {
  id: number;
  m: Marker;
}

let nextId = 1;

/** Pops up notable moments as playback passes them on the POV's clock. */
export function Toasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const prev = useRef<{ tau: number; pov: string; world: unknown }>({ tau: 0, pov: '', world: null });

  useEffect(() => {
    const unsub = useSim.subscribe((s) => {
      const p = prev.current;
      if (p.pov !== s.pov || p.world !== s.world) {
        prev.current = { tau: s.tau, pov: s.pov, world: s.world };
        setToasts([]);
        return;
      }
      const d = s.tau - p.tau;
      if (d > 0 && d < 1.5) {
        const hits = markersFor(s.world, s.pov).filter((m) => m.tau > p.tau && m.tau <= s.tau);
        if (hits.length) {
          const add = hits.map((m) => ({ id: nextId++, m }));
          setToasts((t) => [...t, ...add].slice(-3));
          for (const a of add) {
            setTimeout(() => setToasts((t) => t.filter((q) => q.id !== a.id)), a.m.kind === 'meeting' ? 9000 : 4500);
          }
        }
      } else if (d < 0) {
        setToasts((t) => t.filter((q) => q.m.kind === 'meeting' && q.m.tau <= s.tau));
      }
      p.tau = s.tau;
    });
    return unsub;
  }, []);

  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) =>
        t.m.kind === 'meeting' && t.m.meeting ? (
          <Reunion key={t.id} m={t.m.meeting} onClose={() => setToasts((q) => q.filter((x) => x.id !== t.id))} />
        ) : (
          <div key={t.id} className="toast">
            <span className="dot" style={{ color: t.m.color, width: 7, height: 7 }} />
            {t.m.label}
          </div>
        ),
      )}
    </div>
  );
}

function Reunion({ m, onClose }: { m: Meeting; onClose: () => void }) {
  const entries = m.participants.map((p) => ({ p, tau: m.taus[p]! }));
  const oldest = entries.reduce((a, b) => (b.tau > a.tau ? b : a));
  const others = entries.filter((e) => e.p !== oldest.p);
  const passing = m.passing;
  return (
    <div className="toast reunion">
      <h3>
        <span>{passing ? `✦ ${meetingLabel(m)}: clocks compared in passing` : '✦ Reunion: clocks compared side by side'}</span>
        <button className="btn small ghost" onClick={onClose} aria-label="Dismiss">
          ✕
        </button>
      </h3>
      <div className="reunion-clocks">
        {entries.map(({ p, tau }) => (
          <div key={p}>
            <span style={{ color: OBSERVERS[p].color }}>{OBSERVERS[p].name}</span>
            <b>{fmt(tau)}</b>
            <small style={{ color: 'var(--text-3)' }}>years</small>
          </div>
        ))}
      </div>
      <p>
        {others
          .map((o) => {
            const d = oldest.tau - o.tau;
            return d < 0.005
              ? `${OBSERVERS[o.p].name} and ${OBSERVERS[oldest.p].name} agree`
              : `${OBSERVERS[o.p].name} has aged ${fmt(d)} years less than ${OBSERVERS[oldest.p].name}`;
          })
          .join(' · ')}
        . Everyone agrees on these readings: they’re at the same place at the same time.
      </p>
    </div>
  );
}
