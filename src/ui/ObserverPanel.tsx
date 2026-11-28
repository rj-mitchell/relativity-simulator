import { currentView, useSim } from '../model/store';
import { OBSERVERS, OBSERVER_IDS, type ObserverId } from '../physics/world';
import type { OtherView, View } from '../physics/view';
import { dopplerColor, dopplerWord, fmt, fmtPct, fmtSpeed } from '../render/theme';
import { Tex } from './Tex';

export function ObserverPanel() {
  const pov = useSim((s) => s.pov);
  const maths = useSim((s) => s.maths);
  const setPov = useSim((s) => s.setPov);
  const view = useSim((s) => currentView(s));
  const povName = OBSERVERS[pov].name;

  return (
    <section className="panel panel-pad">
      <h2 className="section-title">
        Point of view
        <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>click to switch · 1 2 3</span>
      </h2>
      <div className="pov-cards">
        {OBSERVER_IDS.map((id) => {
          const o = view.others[id];
          const tau = o ? o.calc.tau : view.frame.tau;
          return (
            <button
              key={id}
              className={`pov-card ${id === pov ? 'on' : ''}`}
              style={{ ['--c' as string]: OBSERVERS[id].color }}
              onClick={() => setPov(id)}
              aria-pressed={id === pov}
            >
              <span className="name">{OBSERVERS[id].name}</span>
              <ClockFace tau={tau} color={OBSERVERS[id].color} active={id === pov} />
              <span className="role">{id === pov ? 'you are here' : 'its clock now*'}</span>
              {o && (
                <span className="seen-line" style={{ color: dopplerColor(o.seen.doppler, 0.9) }}>
                  seen {fmt(o.seen.tau)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p style={{ fontSize: 11, color: 'var(--text-3)', margin: '9px 0 4px' }}>
        * “Now” is what {povName} calculates is happening at the same moment, in {pov === 'station' ? 'its' : 'its current'} frame. “Seen” is what its telescope shows right now, delayed by the light’s travel time.
      </p>

      <div style={{ marginTop: 6 }}>
        {OBSERVER_IDS.filter((id) => id !== pov).map((id) => (
          <OtherDetails key={id} o={view.others[id]!} povName={povName} maths={maths} />
        ))}
      </div>
      {maths && <FrameMaths view={view} />}
    </section>
  );
}

function ClockFace({ tau, color, active }: { tau: number; color: string; active: boolean }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const f = tau - Math.floor(tau);
  return (
    <svg width="62" height="62" viewBox="0 0 62 62" aria-hidden>
      <circle cx="31" cy="31" r={r} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="4" />
      <circle
        cx="31"
        cy="31"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${c * f} ${c}`}
        transform="rotate(-90 31 31)"
        style={{ filter: active ? `drop-shadow(0 0 4px ${color})` : undefined }}
      />
      <text x="31" y="33.5" textAnchor="middle" fill="#e2e8f0" fontFamily="JetBrains Mono, monospace" fontSize={Math.abs(tau) >= 100 ? 11 : 13} fontWeight="600">
        {fmt(tau, Math.abs(tau) >= 100 ? 0 : 1)}
      </text>
      <text x="31" y="44" textAnchor="middle" fill="rgba(203,213,225,0.5)" fontFamily="Inter, sans-serif" fontSize="8">
        years
      </text>
    </svg>
  );
}

function RateBar({ rate, color }: { rate: number; color: string }) {
  // log scale: ⅛× … 8×, with 1× in the middle
  const p = Math.max(0.02, Math.min(1, (Math.log2(rate) + 3) / 6));
  return (
    <div className="ratebar" title={`${rate.toFixed(3)}× your clock rate`}>
      <div className="f" style={{ width: `${p * 100}%`, background: color }} />
      <div className="one" style={{ left: '50%' }} />
    </div>
  );
}

function OtherDetails({ o, povName, maths }: { o: OtherView; povName: string; maths: boolean }) {
  const info = OBSERVERS[o.id];
  const D = o.seen.doppler;
  const dc = dopplerColor(D);
  const you = povName === 'Station' ? 'the Station' : povName;
  const calcRate = o.calc.rate;
  return (
    <div className="other">
      <div className="other-head">
        <b style={{ color: info.color }}>
          <span className="dot" style={{ color: info.color, marginRight: 7, width: 7, height: 7 }} />
          {info.name}
        </b>
        <span className="mono">
          {o.calc.speed < 5e-4 ? 'at rest' : fmtSpeed(o.calc.speed)} · {fmt(o.calc.distance, 2)} ly away
        </span>
      </div>
      <div className="kv">
        <span>Clock now</span>
        <span>
          <span className="mono">{fmt(o.calc.tau)} yr</span>
          <span style={{ color: 'var(--text-3)', fontSize: 11 }}> · runs at {fmtPct(calcRate)} of yours</span>
          <RateBar rate={calcRate} color={info.color} />
        </span>
        <span>Seen clock</span>
        <span>
          <span className="mono" style={{ color: dc }}>
            {fmt(o.seen.tau)} yr
          </span>
          <span style={{ color: 'var(--text-3)', fontSize: 11 }}>
            {' '}
            · ticking at {fmtPct(D)} · <span style={{ color: dc }}>{dopplerWord(D)}</span>
          </span>
          <RateBar rate={D} color={dc} />
        </span>
        <span>Light delay</span>
        <span className="mono" style={{ fontSize: 11.5 }}>
          left {fmt(o.seen.delay)} yr ago
        </span>
        {o.seen.imageSpeed > 1e-3 && (
          <>
            <span>Image moves</span>
            <span className="mono" style={{ fontSize: 11.5, color: o.seen.imageSpeed > 1 ? 'var(--light)' : undefined }}>
              {fmtSpeed(o.seen.imageSpeed)}
              <span style={{ color: 'var(--text-3)', fontFamily: 'var(--font)' }}> · {fmtSpeed(o.seen.imageSideways)} sideways</span>
              {o.seen.imageSpeed > 1 && <span style={{ fontFamily: 'var(--font)' }}> · faster than light (an illusion)</span>}
            </span>
          </>
        )}
      </div>
      {!maths && (
        <p className="explain">
          {explainCalc(info.name, you, o)} {explainSeen(info.name, o)}
        </p>
      )}
      {maths && (
        <div className="maths">
          <div className="cap">Time dilation (in {you}’s frame)</div>
          <Tex
            display
            expr={`\\gamma = \\frac{1}{\\sqrt{1-v^2/c^2}} = \\frac{1}{\\sqrt{1-${fmt(o.calc.speed, 3)}^2}} = ${fmt(o.calc.gamma, 3)}, \\quad \\frac{d\\tau}{dt'} = \\frac{1}{\\gamma} = ${fmt(calcRate, 3)}`}
          />
          <div className="cap">Doppler factor of the light arriving now</div>
          <Tex
            display
            expr={`D = \\frac{1}{\\gamma_e\\,(1-\\beta_e\\cos\\theta)} = \\frac{1}{${fmt(o.seen.gamma, 3)}\\,(1-${fmt(o.seen.speed, 3)}\\times${fmt(o.seen.cosTheta, 3)})} = ${fmt(D, 3)}`}
          />
          <div className="cap" style={{ marginTop: 2 }}>
            β<sub>e</sub>, γ<sub>e</sub> at emission; θ between its velocity and the line of sight to you
          </div>
          <div className="cap">Apparent speed of its image</div>
          <Tex
            display
            expr={`v_\\text{image} = \\frac{\\beta_e c}{1-\\beta_e\\cos\\theta} = ${fmt(o.seen.imageSpeed, 3)}c, \\quad v_\\perp = \\frac{\\beta_e c\\,\\sin\\theta}{1-\\beta_e\\cos\\theta} = ${fmt(o.seen.imageSideways, 3)}c`}
          />
        </div>
      )}
    </div>
  );
}

function explainCalc(name: string, you: string, o: OtherView): string {
  const r = o.calc.rate;
  if (o.calc.speed < 1e-4) return `${name} is at rest relative to ${you}, so its clock keeps pace with yours.`;
  return `${name} is moving at ${fmtSpeed(o.calc.speed)} relative to ${you}, so by ${you}’s reckoning its clock runs slow: ${fmtPct(r)} of the rate.`;
}

function explainSeen(name: string, o: OtherView): string {
  const D = o.seen.doppler;
  const delay = o.seen.delay;
  if (delay < 0.02) return `You’re close enough that what you see is essentially live.`;
  const motion = Math.abs(D - 1) < 0.02 ? 'Its image is unshifted' : D > 1 ? 'It was approaching, so its image is blueshifted and the clock appears to race' : 'It was receding, so its image is redshifted and the clock appears to crawl';
  return `The light you see left ${name} ${fmt(delay)} years ago. ${motion} (${fmtPct(D)}).`;
}

function FrameMaths({ view }: { view: View }) {
  const f = view.frame;
  const u = Math.hypot(f.u.x, f.u.y);
  const st = view.others.station;
  if (f.pov === 'station' || !st) {
    return (
      <div className="maths">
        <div className="cap">The Station’s frame</div>
        <div className="row" style={{ color: 'var(--text-2)' }}>
          The Station never accelerates, so its frame is a single inertial frame. Every ship clock runs at <Tex expr="1/\gamma" /> of its rate, and positions are as planned.
        </div>
      </div>
    );
  }
  const name = OBSERVERS[f.pov].name;
  const uDotR = f.u.x * f.E.x + f.u.y * f.E.y;
  if (u < 1e-6) {
    return (
      <div className="maths">
        <div className="cap">{name}’s frame</div>
        <div className="row" style={{ color: 'var(--text-2)' }}>
          {name} is at rest relative to the Station right now, so their frames coincide: no boost is needed.
        </div>
      </div>
    );
  }
  return (
    <div className="maths">
      <div className="cap">Lorentz boost from the Station frame into {name}’s frame</div>
      <Tex display expr={`u = ${fmt(u, 3)}c, \\quad \\gamma_u = ${fmt(1 / Math.sqrt(1 - u * u), 3)}`} />
      <Tex display expr={`t' = \\gamma_u\\left(t - \\frac{\\mathbf u\\cdot\\mathbf r}{c^2}\\right),\\quad \\mathbf r'_{\\parallel} = \\gamma_u(\\mathbf r_{\\parallel} - \\mathbf u t),\\quad \\mathbf r'_{\\perp} = \\mathbf r_{\\perp}`} />
      <div className="cap">Velocity addition</div>
      <Tex
        display
        expr={`\\mathbf v'_{\\parallel} = \\frac{\\mathbf v_{\\parallel}-\\mathbf u}{1-\\mathbf u\\cdot\\mathbf v/c^2},\\quad \\mathbf v'_{\\perp} = \\frac{\\mathbf v_{\\perp}}{\\gamma_u\\,(1-\\mathbf u\\cdot\\mathbf v/c^2)}`}
      />
      <div className="cap">Relativity of simultaneity: the Station’s clock “now”</div>
      <Tex display expr={`t_\\text{Station} = t_E - \\frac{\\mathbf u\\cdot\\mathbf r_E}{c^2} = ${fmt(f.E.t)} - (${fmt(uDotR)}) = ${fmt(st.calc.tau)}\\,\\text{yr}`} />
      <div className="cap" style={{ marginTop: 2 }}>
        E is {name}’s current event in Station coordinates: t<sub>E</sub> = {fmt(f.E.t)}, r<sub>E</sub> = ({fmt(f.E.x)}, {fmt(f.E.y)}). Lengths along u contract: <Tex expr={`L = L_0/\\gamma_u = ${fmt(Math.sqrt(1 - u * u), 3)}\\,L_0`} />
      </div>
    </div>
  );
}

export type { ObserverId };
