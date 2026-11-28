import { useSim } from '../model/store';

export function HelpModal() {
  const set = useSim((s) => s.set);
  const close = () => set('helpOpen', false);
  return (
    <div className="modal-bg" onClick={close}>
      <div className="panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal aria-label="How it works">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
          <div>
            <h2>How it works</h2>
            <p style={{ margin: 0 }}>Three triplets, two spaceships, one speed limit.</p>
          </div>
          <button className="btn" onClick={close}>
            Close
          </button>
        </div>

        <h3>Start with a guided tour</h3>
        <p>
          Pick a scenario on the left and press <b>Take the guided tour</b>. The tour plays the story forward, pauses at the interesting moments and explains what
          you’re looking at, switching between people’s points of view as it goes.
        </p>

        <h3>The people</h3>
        <p>
          <b style={{ color: 'var(--station)' }}>Ben</b> lives on the Station, which never moves. <b style={{ color: 'var(--ship1)' }}>Ava</b> flies Kestrel and{' '}
          <b style={{ color: 'var(--ship2)' }}>Kai</b> flies Heron. They’re triplets, all 30 when the clocks start, so their ages show directly how much time each
          has lived through. Distances are in light-years and times in years, so light covers one light-year per year.
        </p>

        <h3>Whose eyes?</h3>
        <p>
          Click a portrait to see everything from that person’s point of view. Each person’s own time sets the pace of the timeline. A ship that changes course
          uses the frame it is in right now, so its idea of what is happening “now” far away jumps when it turns. That jump is real physics, not a glitch.
        </p>

        <h3>“Right now” versus “through the telescope”</h3>
        <ul>
          <li>
            <b>Right now</b> (solid ships and the ages on the cards): where everyone is and how old they are at this moment, as you would work it out after
            allowing for the light’s travel time. Here moving clocks run slow and moving things are squashed along their direction of travel.
          </li>
          <li>
            <b>Through the telescope</b> (glowing ghosts): what you actually see. That’s light that left a while ago, so you see where someone was and how old
            they were then. Blue means they were approaching (their clock appears to race); red means they were moving away (it appears to crawl).
          </li>
          <li>
            <b>Yearly flashes</b>: every clock flashes once a year, and the rings spread out at the speed of light. When a ring reaches you, that’s the moment you see
            the flash.
          </li>
          <li>
            Everything on the map runs on its owner’s clock: the Station’s ring turns and the engines pulse in slow motion when time is dilated.
          </li>
        </ul>

        <h3>The ship’s window</h3>
        <p>
          Switch the view to <b>Ship’s window</b> to see the sky as the person you’re following would. Near light speed the stars crowd together ahead, turn
          blue and brighten, while the sky behind empties out and reddens (aberration, the Doppler effect and relativistic beaming). The speed gauge shows how close to
          light speed you are, and <i>Time stretch</i> shows how many Station years pass for each year aboard. Drag to look around.
        </p>

        <h3>Engines</h3>
        <p>
          Real ships can’t jump to full speed. At 1 g, the push you feel from Earth’s gravity, reaching 0.8c takes about 1.3 years and over half a light-year.
          Watch the ship’s window during a burn: the stars slide forward and turn blue as the speed climbs. On the map, plumes show when engines fire, and ships turn
          round to brake. Change the engine strength under Scenarios.
        </p>

        <h3>Reunions</h3>
        <p>
          When people meet, they compare ages face to face, with no light delay and nothing to argue about. That is where the differences in ageing become undeniable.
        </p>

        <h3>Advanced mode</h3>
        <p>
          Turn on <b>Advanced</b> for the detailed numbers, the spacetime diagram (time running up the screen, light moving at 45°) and the <b>Maths</b> switch,
          which shows the formulas with live values. You can also plan your own flight paths: click <i>Add waypoints</i> under Flight plans, then click the map.
        </p>

        <h3>Fine print</h3>
        <ul>
          <li>Ships, planets and the Station are drawn far larger than life; their length contraction is to scale.</li>
          <li>
            Engines push with a constant <i>proper</i> acceleration (what the crew feel): 1 g, 3 g or 10 g. Speeding up is exact hyperbolic motion, so a ship gets
            ever closer to light speed but never reaches it. Ships flip round to brake, coast with engines off, and take corners on curves the engine can hold. Choose
            <i> Instant</i> for the idealised textbook version.
          </li>
          <li>The nebulae and planets are decoration, fixed relative to the Station; all the physics is exact special relativity.</li>
        </ul>

        <h3>Keys</h3>
        <div className="grid2">
          <p>
            <kbd>Space</kbd> play / pause
          </p>
          <p>
            <kbd>←</kbd> <kbd>→</kbd> step 0.1 yr (<kbd>Shift</kbd> for 1 yr)
          </p>
          <p>
            <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Ben / Ava / Kai
          </p>
          <p>
            <kbd>D</kbd> next view
          </p>
          <p>
            <kbd>A</kbd> Advanced · <kbd>M</kbd> maths
          </p>
          <p>Drag to pan or look, scroll to zoom, double-click to reset</p>
        </div>
      </div>
    </div>
  );
}
