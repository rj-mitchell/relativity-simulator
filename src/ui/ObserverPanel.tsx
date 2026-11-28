import { currentView, useSim } from '../model/store';
import { OBSERVERS, OBSERVER_IDS, ageAt, type ObserverId } from '../physics/world';
import { Avatar } from './Avatar';
import { segAt } from '../physics/worldline';
import type { OtherView, View } from '../physics/view';
import { dopplerColor, dopplerWord, fmt, fmtPct, fmtSpeed } from '../render/theme';
import { Tex } from './Tex';

export function ObserverPanel() {
  const pov = useSim((s) => s.pov);
  const maths = useSim((s) => s.maths);
  const advanced = useSim((s) => s.advanced);
  const setPov = useSim((s) => s.setPov);
  const set = useSim((s) => s.set);
  const view = useSim((s) => currentView(s));
  const povName = OBSERVERS[pov].name;

  return (
    <section className="panel panel-pad">
      <h2 className="section-title">
        Whose eyes?
        <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500, fontFamily: 'var(--font)' }}>click to switch · 1 2 3</span>
      </h2>
      <div className="pov-cards">
        {OBSERVER_IDS.map((id) => {
          const o = view.others[id];
          const tau = o ? o.calc.tau : view.frame.tau;
          const info = OBSERVERS[id];
          return (
            <button
              key={id}
              className={`pov-card ${id === pov ? 'on' : ''}`}
              style={{ ['--c' as string]: info.color }}
              onClick={() => setPov(id)}
              aria-pressed={id === pov}
              title={`See everything from ${info.crew}'s point of view aboard ${info.name}`}
            >
              <span className="name">{info.name}</span>
              <PortraitClock id={id} tau={tau} active={id === pov} />
              <span className="crew">
                {info.crew}, <b className="mono">{fmt(ageAt(tau), 1)}</b>
              </span>
              <span className="role">{id === pov ? 'you' : 'right now'}</span>
              {o && advanced && (
                <span className="seen-line" style={{ color: dopplerColor(o.seen.doppler, 0.9) }}>
                  seen {fmt(o.seen.tau)} yr
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="hint-text">
        Ben, Ava and Kai are triplets, all 30 when the clocks start. The ring around each portrait sweeps once per year of that person’s own time.
      </p>

      {advanced ? (
        <>
          <p style={{ fontSize: 11, color: 'var(--text-3)', margin: '4px 0 4px' }}>
            “Clock now” is what {povName} calculates is happening at this moment in {pov === 'station' ? 'its' : 'its current'} frame. “Seen” is what its telescope shows, delayed by the light’s travel time.
          </p>
          <div style={{ marginTop: 6 }}>
            {OBSERVER_IDS.filter((id) => id !== pov).map((id) => (
              <OtherDetails key={id} o={view.others[id]!} povName={povName} maths={maths} />
            ))}
          </div>
          {maths && <FrameMaths view={view} />}
        </>
      ) : (
        <>
          <div className="facts">
            {OBSERVER_IDS.filter((id) => id !== pov).map((id) => (
              <SimpleFacts key={id} o={view.others[id]!} view={view} />
            ))}
          </div>
          <button className="btn small ghost more-link" onClick={() => set('advanced', true)}>
            Show the detailed numbers, spacetime diagram and maths →
          </button>
        </>
      )}
    </section>
  );
}

/** Portrait inside a ring that sweeps once per year of this person's own clock. */
function PortraitClock({ id, tau, active }: { id: ObserverId; tau: number; active: boolean }) {
  const r = 27;
  const c = 2 * Math.PI * r;
  const f = tau - Math.floor(tau);
  const col = OBSERVERS[id].color;
  return (
    <span className="portrait-clock">
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(196,181,253,0.16)" strokeWidth="3" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={col}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${c * f} ${c}`}
          transform="rotate(-90 32 32)"
          style={{ filter: active ? `drop-shadow(0 0 4px ${col})` : undefined }}
        />
      </svg>
      <span className="portrait">
        <Avatar id={id} size={40} />
      </span>
      <span className="clock-read mono">{fmt(tau, 2)} yr</span>
    </span>
  );
}

function SimpleFacts({ o, view }: { o: OtherView; view: View }) {
  const info = OBSERVERS[o.id];
  const phase = segAt(useSim.getState().world.wl[o.id], o.calc.labT).phase;
  const burn = phase === 'accel' ? ' and speeding up' : phase === 'brake' ? ' and braking' : phase === 'arc' ? ' and turning' : '';
  const who = info.crew;
  const ship = info.name;
  const D = o.seen.doppler;
  // is it closing in or moving away (in the POV frame)?
  const rel = { x: o.calc.ep.x - view.frame.Ep.x, y: o.calc.ep.y - view.frame.Ep.y };
  const dist = Math.hypot(rel.x, rel.y);
  const radial = dist > 1e-6 ? (o.calc.vel.x * rel.x + o.calc.vel.y * rel.y) / dist : 0;
  const moving = o.calc.speed > 5e-4;
  const motion = !moving
    ? 'not moving relative to you'
    : dist < 0.05
      ? `right beside you, moving at ${fmtSpeed(o.calc.speed)}`
      : Math.abs(radial) < 0.3 * o.calc.speed
      ? `passing by at ${fmtSpeed(o.calc.speed)}`
      : radial > 0
        ? `moving away at ${fmtSpeed(o.calc.speed)}`
        : `approaching at ${fmtSpeed(o.calc.speed)}`;
  const age = fmt(ageAt(o.calc.tau), 1);
  const seenAge = fmt(ageAt(o.seen.tau), 1);
  const nowText = !moving
    ? `${who} is ${age}. ${ship} isn’t moving relative to you, so ${who}’s clock keeps pace with yours.`
    : `${who} is ${age}. ${ship} is ${motion}${burn}, so ${who}’s time runs at ${fmtPct(o.calc.rate)} of your pace.`;
  let seenText: string;
  if (o.seen.delay < 0.02) seenText = `${ship} is right beside you, so what you see is live.`;
  else {
    seenText = `You see ${who} aged ${seenAge}: that light left ${fmt(o.seen.delay, 1)} years ago.`;
    if (D > 1.02) seenText += ` The image looks blue, and ${who}’s clock seems to race at ${fmtPct(D)} of your pace.`;
    else if (D < 0.98) seenText += ` The image looks red, and ${who}’s clock seems to crawl at ${fmtPct(D)} of your pace.`;
    if (o.seen.imageSpeed > 1.05) seenText += ` It sweeps across your view at ${fmtSpeed(o.seen.imageSpeed)}, faster than light. That’s an illusion of the light delay.`;
  }
  return (
    <div className="fact-card" style={{ ['--c' as string]: info.color }}>
      <div className="fact-head">
        <Avatar id={o.id} size={26} />
        <b>
          {ship} · {who}
        </b>
        <span className="mono">{fmt(o.calc.distance, 1)} ly away</span>
      </div>
      <div className="fact">
        <span className="fact-icon" aria-hidden>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="8" cy="8" r="6.2" />
            <path d="M8 4.5V8l2.4 1.6" />
          </svg>
        </span>
        <div>
          <span className="fact-label">Right now, by your reckoning</span>
          <p>{nowText}</p>
        </div>
      </div>
      <div className="fact">
        <span className="fact-icon" aria-hidden style={{ color: dopplerColor(D, 1) }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8Z" />
            <circle cx="8" cy="8" r="2" />
          </svg>
        </span>
        <div>
          <span className="fact-label">Through your telescope</span>
          <p>{seenText}</p>
        </div>
      </div>
    </div>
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
