import { useSim } from '../model/store';

export function HelpModal() {
  const set = useSim((s) => s.set);
  const close = () => set('helpOpen', false);
  return (
    <div className="modal-bg" onClick={close}>
      <div className="panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal aria-label="How it works">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
          <div>
            <h2>How it works</h2>
            <p style={{ margin: 0 }}>Three observers, two spaceships, one speed limit.</p>
          </div>
          <button className="btn" onClick={close}>
            Close
          </button>
        </div>

        <h3>The observers</h3>
        <p>
          The <b style={{ color: 'var(--station)' }}>Station</b> floats at the origin and never moves. <b style={{ color: 'var(--ship1)' }}>Kestrel</b> and{' '}
          <b style={{ color: 'var(--ship2)' }}>Heron</b> follow flight plans you set: a list of waypoints (fixed in the Station’s frame), each reached at a constant
          speed. Speed changes are instantaneous. Everyone starts with their clocks synchronised in the Station frame.
        </p>

        <h3>Point of view</h3>
        <p>
          Pick whose eyes to look through. The map, the spacetime diagram and the timeline all switch to that observer’s frame and that observer’s own clock.
          A ship that turns isn’t a single inertial observer, so its view uses its <i>momentary rest frame</i>: the frame in which it is at rest right now. That frame
          changes abruptly at every turn, and so does the ship’s idea of what is happening “now” far away. The jump is real physics, not a glitch. It is how the twin
          paradox resolves.
        </p>

        <h3>Calculated “now” versus seen</h3>
        <ul>
          <li>
            <b>Now</b> (solid icons and clock cards): where each object is, and what its clock reads, at the same moment as you in your frame. This is what you’d
            work out after correcting for light delay. Here time dilation and length contraction show up: a clock moving at speed v runs at 1/γ of your rate.
          </li>
          <li>
            <b>Seen</b> (glowing ghosts): what your telescope actually shows. That is light that left the object a while ago, so you see where it was and what its
            clock read then. The ghost’s colour and blink rate show the Doppler shift: blue and fast when approaching, red and slow when receding.
          </li>
          <li>
            <b>Light pings</b>: each clock flashes once a year, and the rings expand at the speed of light in your frame. A ring reaching you is the moment you see
            that tick.
          </li>
        </ul>

        <h3>The spacetime diagram</h3>
        <p>
          Time runs upwards and space sideways, in your frame, with light travelling at 45°. Each worldline is marked with ticks every year of that clock’s own time.
          The horizontal line is your “now”; the yellow cone below you holds every event you can currently see. Only one space axis is drawn, so switch between x and y
          for sideways motion. Turn on <i>Everyone’s “now”</i> to see how each observer slices spacetime differently.
        </p>

        <h3>Meetings</h3>
        <p>
          When two observers meet, they compare clocks face to face, with no light delay and no frame dependence. Everyone agrees on those readings. That is where
          the differences in ageing become undeniable.
        </p>

        <h3>Conventions</h3>
        <ul>
          <li>Distances in light-years (ly), times in years (yr), so c = 1 ly/yr.</li>
          <li>Ships and the Station are drawn far larger than life, but their length contraction is to scale.</li>
          <li>Accelerations are instantaneous. Real ships would take time to turn, but the results are the same in the limit.</li>
        </ul>

        <h3>Controls</h3>
        <div className="grid2">
          <p>
            <kbd>Space</kbd> play / pause
          </p>
          <p>
            <kbd>←</kbd> <kbd>→</kbd> step 0.1 yr (<kbd>Shift</kbd> for 1 yr)
          </p>
          <p>
            <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> switch point of view
          </p>
          <p>
            <kbd>D</kbd> swap map and diagram
          </p>
          <p>
            <kbd>M</kbd> show the maths
          </p>
          <p>Drag to pan, scroll to zoom, double-click to fit</p>
        </div>
      </div>
    </div>
  );
}
