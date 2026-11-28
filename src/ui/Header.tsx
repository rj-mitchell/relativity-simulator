import { VIEWS, useSim } from '../model/store';

export function Header() {
  const maths = useSim((s) => s.maths);
  const mainView = useSim((s) => s.mainView);
  const advanced = useSim((s) => s.advanced);
  const set = useSim((s) => s.set);
  const setAdvanced = useSim((s) => s.setAdvanced);
  return (
    <header className="header">
      <div className="brand">
        <Logo />
        <h1>Relativity Simulator</h1>
        <small>Special relativity in 2D · distances in light-years, times in years, c = 1</small>
      </div>
      <div className="spacer" />
      <div className="seg view-seg" title="View (D)">
        {VIEWS.filter((v) => advanced || !v.advanced).map((v) => (
          <button key={v.id} className={mainView === v.id ? 'on' : ''} onClick={() => set('mainView', v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      <button
        className={`switch ${advanced ? 'on' : ''}`}
        onClick={() => setAdvanced(!advanced)}
        aria-pressed={advanced}
        title="Advanced: detailed numbers and the spacetime diagram (A)"
      >
        <span className="knob" />
        Advanced
      </button>
      {advanced && (
        <button className={`switch ${maths ? 'on' : ''}`} onClick={() => set('maths', !maths)} aria-pressed={maths} title="Show the maths (M)">
          <span className="knob" />
          Maths
        </button>
      )}
      <button className="btn" onClick={() => set('helpOpen', true)} title="How it works (?)">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M6.2 6.2a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.4" strokeLinecap="round" />
          <circle cx="8" cy="11.6" r=".6" fill="currentColor" stroke="none" />
        </svg>
        How it works
      </button>
    </header>
  );
}

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#4fe3d0" />
          <stop offset="1" stopColor="#ff6ad5" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill="none" stroke="url(#lg)" strokeWidth="1.6" opacity="0.8" />
      <path d="M4 28 L28 4 M4 4 L28 28" stroke="#fde68a" strokeWidth="1.2" strokeDasharray="2 2.5" opacity="0.7" />
      <path d="M16 30 C 15 22, 19 14, 16 2" stroke="#ffb547" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="16.6" cy="16" r="2.6" fill="#fff" />
    </svg>
  );
}
