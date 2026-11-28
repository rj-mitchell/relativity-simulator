import { useEffect, useState } from 'react';
import { useSim, type ShipId } from '../model/store';
import { OBSERVERS } from '../physics/world';
import { gamma } from '../physics/lorentz';
import type { FlightPlan, Leg } from '../physics/worldline';
import { fmt, fmtSpeed } from '../render/theme';
import { Tex } from './Tex';

export function PlanEditor() {
  const ship = useSim((s) => s.editShip);
  const set = useSim((s) => s.set);
  const plans = useSim((s) => s.plans);
  const world = useSim((s) => s.world);
  const placing = useSim((s) => s.placing);
  const pov = useSim((s) => s.pov);
  const maths = useSim((s) => s.maths);
  const setPlan = useSim((s) => s.setPlan);
  const setPov = useSim((s) => s.setPov);
  const clearAll = useSim((s) => s.clearAll);
  const plan = plans[ship];
  const col = OBSERVERS[ship].color;
  const [showAll, setShowAll] = useState(false);
  const LIMIT = 8;
  const collapsed = plan.legs.length > LIMIT + 2 && !showAll;
  const update = (p: Partial<FlightPlan>) => setPlan(ship, { ...plan, ...p });
  const updateLeg = (i: number, l: Partial<Leg>) => update({ legs: plan.legs.map((q, j) => (j === i ? { ...q, ...l } : q)) });

  const segs = world.wl[ship].segs;
  const final = segs[segs.length - 1];
  const tripT = final.t0 - plan.launch;
  const tripTau = final.tau0 - plan.launch;

  const startPlacing = () => {
    if (pov !== 'station') setPov('station');
    set('placing', !placing);
  };

  // per-leg breakdown
  let prev = plan.start;
  const rows = plan.legs.map((l) => {
    const d = Math.hypot(l.to.x - prev.x, l.to.y - prev.y);
    prev = l.to;
    const dt = d / l.speed;
    return { d, dt, dtau: dt / gamma(l.speed) };
  });

  return (
    <section className="panel panel-pad">
      <h2 className="section-title">
        Flight plans
        <button className="btn small ghost" onClick={clearAll} title="Remove every route" style={{ textTransform: 'none', letterSpacing: 0 }}>
          Clear all
        </button>
      </h2>
      <div className="tabs" role="tablist">
        {(['ship1', 'ship2'] as ShipId[]).map((id) => (
          <button key={id} role="tab" aria-selected={ship === id} className={`tab ${ship === id ? 'on' : ''}`} onClick={() => set('editShip', id)}>
            <span className="dot" style={{ color: OBSERVERS[id].color }} />
            {OBSERVERS[id].name}
          </button>
        ))}
      </div>

      <div className="field-row">
        <div className="field">
          <label>Start x (ly)</label>
          <NumInput value={plan.start.x} step={0.5} onChange={(x) => update({ start: { ...plan.start, x } })} />
        </div>
        <div className="field">
          <label>Start y (ly)</label>
          <NumInput value={plan.start.y} step={0.5} onChange={(y) => update({ start: { ...plan.start, y } })} />
        </div>
        <div className="field">
          <label>Launch (yr)</label>
          <NumInput value={plan.launch} step={0.5} min={0} onChange={(launch) => update({ launch: Math.max(0, launch) })} />
        </div>
      </div>

      <div className="field-label">Route · positions in the Station frame</div>
      <div className="legs">
        {plan.legs.length === 0 && (
          <div className="leg" style={{ color: 'var(--text-3)', fontSize: 12 }}>
            No waypoints yet. {OBSERVERS[ship].name} stays put.
          </div>
        )}
        {(collapsed ? plan.legs.slice(0, LIMIT) : plan.legs).map((l, i) => (
          <div className="leg" key={i}>
            <div className="leg-head">
              <span className="leg-num" style={{ color: col }}>
                {i + 1}
              </span>
              <div className="grow">
                <NumInput value={l.to.x} step={0.5} onChange={(x) => updateLeg(i, { to: { ...l.to, x } })} aria-label="x" prefix="x" />
                <NumInput value={l.to.y} step={0.5} onChange={(y) => updateLeg(i, { to: { ...l.to, y } })} aria-label="y" prefix="y" />
              </div>
              <button className="icon-btn" title="Remove waypoint" onClick={() => update({ legs: plan.legs.filter((_, j) => j !== i) })}>
                <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
                </svg>
              </button>
            </div>
            <SpeedSlider value={l.speed} color={col} onChange={(speed) => updateLeg(i, { speed })} />
            <div className="leg-meta">
              {fmt(rows[i].d, 1)} ly · {fmt(rows[i].dt)} yr Station time · <span style={{ color: col }}>{fmt(rows[i].dtau)} yr aboard</span>
              <span style={{ float: 'right' }}>
                wait{' '}
                <NumInput
                  value={l.wait}
                  step={0.5}
                  min={0}
                  onChange={(wait) => updateLeg(i, { wait: Math.max(0, wait) })}
                  aria-label="wait at waypoint (yr)"
                  style={{ width: 52, padding: '1px 5px', fontSize: 11 }}
                />{' '}
                yr
              </span>
            </div>
          </div>
        ))}
      </div>

      {plan.legs.length > LIMIT + 2 && (
        <button className="btn small ghost" style={{ marginBottom: 10, color: 'var(--accent)' }} onClick={() => setShowAll(!showAll)}>
          {collapsed ? `Show all ${plan.legs.length} waypoints` : 'Show fewer'}
        </button>
      )}
      <div className="plan-actions">
        <button className={`btn ${placing ? 'primary' : ''}`} onClick={startPlacing} title="Click on the map to add waypoints">
          {placing ? 'Done adding' : '+ Add waypoints'}
        </button>
        <button
          className="btn"
          onClick={() => {
            const last = plan.legs.length ? plan.legs[plan.legs.length - 1] : null;
            update({ legs: [...plan.legs, { to: { x: 0, y: 0 }, speed: last?.speed ?? 0.8, wait: 0 }] });
          }}
          disabled={(plan.legs.length ? plan.legs[plan.legs.length - 1].to : plan.start).x === 0 && (plan.legs.length ? plan.legs[plan.legs.length - 1].to : plan.start).y === 0}
        >
          ↩ Return to Station
        </button>
        {plan.legs.length > 0 && (
          <button className="btn ghost" onClick={() => update({ legs: [] })}>
            Clear route
          </button>
        )}
      </div>

      <div className="summary">
        <div className="stat">
          <b>{fmt(tripT)} yr</b>
          <span>trip, by Station clocks</span>
        </div>
        <div className="stat">
          <b style={{ color: col }}>{fmt(tripTau)} yr</b>
          <span>aged aboard {OBSERVERS[ship].name}</span>
        </div>
      </div>
      {maths && plan.legs.length > 0 && (
        <div className="maths">
          <div className="cap">Proper time = sum over legs</div>
          <Tex
            display
            expr={`\\tau = \\int\\!\\sqrt{1-v^2/c^2}\\,dt = \\sum_i \\frac{\\Delta t_i}{\\gamma_i} = ${rows
              .map((r, i) => `\\tfrac{${fmt(r.dt)}}{${fmt(gamma(plan.legs[i].speed), 3)}}`)
              .slice(0, 4)
              .join(' + ')}${rows.length > 4 ? ' + \\cdots' : ''} = ${fmt(rows.reduce((a, r) => a + r.dtau, 0))}\\,\\text{yr}`}
          />
          <div className="cap" style={{ marginTop: 6 }}>
            Waits add to both clocks equally ({fmt(plan.legs.reduce((a, l) => a + l.wait, 0))} yr).
          </div>
        </div>
      )}
    </section>
  );
}

/** Speed slider with resolution concentrated near c (linear in rapidity). */
const PHI_MAX = Math.atanh(0.995);
function SpeedSlider({ value, onChange, color }: { value: number; onChange: (v: number) => void; color: string }) {
  const pos = Math.atanh(Math.min(value, 0.995)) / PHI_MAX;
  const g = gamma(value);
  return (
    <div className="speed">
      <input
        type="range"
        min={0.01}
        max={1}
        step={0.001}
        value={pos}
        aria-label="speed"
        style={{ ['--c' as string]: color, ['--p' as string]: `${pos * 100}%` }}
        onChange={(e) => {
          const v = Math.tanh(Number(e.target.value) * PHI_MAX);
          onChange(Math.max(0.01, Math.round(v * 1000) / 1000));
        }}
      />
      <output title={`γ = ${g.toFixed(3)}`}>
        {fmtSpeed(value)}
        <span style={{ display: 'block', fontSize: 10, color: 'var(--text-3)' }}>γ {g.toFixed(2)}</span>
      </output>
    </div>
  );
}

function NumInput({
  value,
  onChange,
  step,
  min,
  prefix,
  style,
  ...rest
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  prefix?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
}) {
  const [text, setText] = useState(String(round(value)));
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setText(String(round(value)));
  }, [value, focus]);
  const input = (
    <input
      className="num"
      type="number"
      step={step}
      min={min}
      value={text}
      style={style}
      onFocus={() => setFocus(true)}
      onBlur={() => {
        setFocus(false);
        setText(String(round(value)));
      }}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) onChange(v);
      }}
      {...rest}
    />
  );
  if (!prefix) return input;
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-3)' }}>
      {prefix}
      {input}
    </label>
  );
}

const round = (v: number) => Math.round(v * 1000) / 1000;
