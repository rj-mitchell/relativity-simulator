# Relativity Simulator

An interactive special-relativity sandbox. Three observers share a 2D plane: a **Station** that never moves, and two spaceships, **Kestrel** and **Heron**, that follow flight plans you design. Pick anyone's point of view and watch time, space and simultaneity bend.

## What it shows

- **Each observer's own frame.** The map, the spacetime diagram and the timeline all switch to the chosen observer's frame and clock. A ship that turns uses its *momentarily co-moving inertial frame*, so its sense of "now" far away jumps at every turn (the resolution of the twin paradox).
- **Calculated vs seen.** Solid icons show where everything is *now* in your frame, with time dilation and length contraction. Glowing ghosts show what your telescope sees: light-delayed positions, Doppler-shifted colour and blink rate, including aberration.
- **Light pings.** Every clock flashes once a year; the rings expand at *c* in your frame.
- **Spacetime diagram** with proper-time ticks, your light cone, your line of simultaneity, optional lines of simultaneity for every observer, and invariant hyperbolas.
- **Meetings.** When observers meet or pass, their clocks are compared face to face, which is frame-independent.
- **Show the maths** toggle: γ, Doppler factors, the Lorentz transformation, velocity addition and the simultaneity offset, all with live numbers.
- **Twelve scenarios** in three groups:
  - *Paradoxes*: the twin paradox, twins without a turnaround (relay), Bell's spaceships, the distant clock jump (relativity of simultaneity).
  - *Time & space*: symmetric time dilation, adding velocities, the muon journey (time dilation vs length contraction), a race.
  - *What you see*: a 0.9c fly-by, the faster-than-light illusion (superluminal jets), circling clocks (transverse Doppler), a 2D grand tour.
- **Apparent image speed**: how fast each seen image sweeps across your view, v / (1 − v·n), which can exceed c.

## Physics model

Units: light-years and years, so c = 1. Worldlines are piecewise inertial (instantaneous velocity changes), described in the Station frame, so every query is exact: positions and proper time are linear per segment, and slicing a worldline by a plane of simultaneity or a light cone reduces to a linear or quadratic equation. Waypoints are fixed in the Station frame. Clocks are Einstein-synchronised in the Station frame before launch.

The physics lives in `src/physics/` with no UI dependencies and is covered by tests in `src/physics/physics.test.ts`, which check the textbook results behind every scenario description: the 10/8/6-year twin reunion, Doppler factors of 3 and 1/3 at 0.8c, the 12.8-year simultaneity jump, 0.8c ⊕ 0.8c = 0.976c, Bell's 2γ separation, the muon's 1-year trip, the 4.9c apparent sideways speed at 0.98c, and transverse Doppler for circular orbits.

## Development

```bash
npm install
npm run dev          # local dev server
npm test             # physics tests
npm run build        # type-check + production build into dist/
npm run build:single # one self-contained HTML file in dist-single/
```

Built with Vite, React, TypeScript, Zustand, Canvas 2D and KaTeX.

## Controls

| Key | Action |
| --- | --- |
| Space | Play / pause |
| ← / → | Step 0.1 yr (Shift: 1 yr) |
| 1 / 2 / 3 | Station / Kestrel / Heron point of view |
| D | Cycle map / split / spacetime layout |
| M | Show the maths |
| ? | How it works |

Drag to pan, scroll to zoom, double-click to fit. In the Station's view, click **Add waypoints** and click the map to plan routes; drag waypoints to move them.
