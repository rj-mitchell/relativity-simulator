import { PRESETS, PRESET_GROUPS } from '../model/presets';
import { useSim } from '../model/store';
import { TOURS } from '../model/tours';

const ORDER = ['twins', 'relay', 'bell', 'jump', 'symmetric', 'velocities', 'muon', 'race', 'flyby', 'ftl', 'circle', 'loop'];
const rank = (id: string) => (ORDER.indexOf(id) + 1 || 99);

export function ScenarioPanel() {
  const presetId = useSim((s) => s.presetId);
  const modified = useSim((s) => s.modified);
  const loadPreset = useSim((s) => s.loadPreset);
  const startTour = useSim((s) => s.startTour);
  const touring = useSim((s) => s.tour !== null);
  const p = PRESETS.find((q) => q.id === presetId);

  return (
    <section className="panel panel-pad">
      <h2 className="section-title">Scenarios</h2>
      {PRESET_GROUPS.map((g) => (
        <div key={g.id} className="preset-group">
          <h3 className="group-title">{g.title}</h3>
          <div className="presets">
            {PRESETS.filter((q) => q.group === g.id)
              .sort((a, b) => rank(a.id) - rank(b.id))
              .map((q) => (
              <button key={q.id} className={`preset ${q.id === presetId ? 'on' : ''}`} onClick={() => loadPreset(q.id)} title={q.tagline}>
                <b>{q.title}</b>
                <span>{q.tagline}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      {p && <h2 className="section-title" style={{ marginTop: 16, color: 'var(--accent)' }}>{p.title}</h2>}
      {p ? (
        <>
          {TOURS[p.id] && !touring && (
            <button className="btn primary tour-cta" onClick={() => {
                startTour(p.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}>
              ▶ Take the guided tour · {TOURS[p.id].length} stops
            </button>
          )}
          <p className="blurb" style={{ marginTop: 10 }}>
            {p.blurb}
            {modified && (
              <>
                {' '}
                <button className="btn small ghost" onClick={() => loadPreset(p.id)} style={{ color: 'var(--accent)', padding: '0 4px' }}>
                  ↺ Reset
                </button>
              </>
            )}
          </p>
          <h3 className="section-title" style={{ marginTop: 14 }}>
            Things to look for
          </h3>
          <ul className="look-for">
            {p.lookFor.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="blurb">
          Your own scenario. Plan routes below: click <em>Add waypoints</em>, then click on the map. Press play to watch it unfold.
        </p>
      )}
    </section>
  );
}
