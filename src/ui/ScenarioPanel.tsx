import { PRESETS } from '../model/presets';
import { useSim } from '../model/store';

export function ScenarioPanel() {
  const presetId = useSim((s) => s.presetId);
  const modified = useSim((s) => s.modified);
  const loadPreset = useSim((s) => s.loadPreset);
  const p = PRESETS.find((q) => q.id === presetId);

  return (
    <section className="panel panel-pad">
      <h2 className="section-title">Scenarios</h2>
      <div className="presets">
        {PRESETS.map((q) => (
          <button key={q.id} className={`preset ${q.id === presetId ? 'on' : ''}`} onClick={() => loadPreset(q.id)}>
            <b>{q.title}</b>
            <span>{q.tagline}</span>
          </button>
        ))}
      </div>
      {p ? (
        <>
          <p className="blurb">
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
