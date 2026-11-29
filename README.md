# Relativity Simulator

An interactive special-relativity sandbox. Three observers share a 2D plane: a **Station** that never moves, and two spaceships, **Kestrel** and **Heron**, that follow flight plans you design. Pick anyone's point of view and watch time, space and simultaneity bend.

## What it shows

- **Guided tours.** Every scenario has a narrated tour that plays the story forward, pauses at the key moments and explains what you're seeing, switching viewpoints as it goes. A test checks every age quoted in a caption against the physics.
- **People, not just clocks.** Ben (Station), Ava (Kestrel) and Kai (Heron) are triplets, all 30 when the clocks start, so their ages show directly how much time each has lived through. Reunions compare their ages face to face.
- **Each observer's own frame.** Click a portrait to see everything through that person's eyes. A ship that turns uses its *momentarily co-moving inertial frame*, so its sense of "now" far away jumps at every turn (the resolution of the twin paradox).
- **Right now vs through the telescope.** Solid ships show where everything is *now* in your frame, with time dilation and length contraction (planets and ships visibly squash). Glowing images show what you actually see, and a beam carries that light to you, with photons visibly travelling along it at light speed. A map key explains each symbol.
- **Realistic engines.** Ships accelerate at a constant proper acceleration (1 g, 3 g, 10 g, or instant for the textbook idealisation): exact hyperbolic motion while burning, engines off while coasting, flipping round to brake, and corners taken on arcs the engine can hold (a = γ²v²/R). Captions and notes compute their numbers live, so they stay right for any engine setting.
- **Time you can see.** Every animation runs on its owner's clock: the Station's ring turns, engines pulse and beacons flash in slow motion when time is dilated.
- **The ship's window.** A WebGL first-person view with the sky rendered exactly: aberration crowds the stars ahead, Doppler shifts their blackbody colours, relativistic beaming brightens them, and planets and ships appear where their light left them. Includes a speed-of-light gauge and a "time stretch" (γ) dial.
- **Beginner and Advanced modes.** Beginner mode explains each moment in plain English. Advanced mode adds the detailed numbers, the spacetime diagram (proper-time ticks, light cones, everyone's lines of simultaneity, invariant hyperbolas) and a Maths switch with live formulas.
- **Twelve scenarios** in three groups:
  - *Paradoxes*: the twin paradox, twins without a turnaround (relay), Bell's spaceships, the distant clock jump (relativity of simultaneity).
  - *Time & space*: symmetric time dilation, adding velocities, the muon journey (time dilation vs length contraction), a race.
  - *What you see*: a 0.9c fly-by, the faster-than-light illusion (superluminal jets), circling clocks (transverse Doppler), a 2D grand tour.
- **Plan your own flights** in Advanced mode: click *Add waypoints* and click the map; destinations become procedurally named planets.

## Physics model

Units: light-years and years, so c = 1. Worldlines are described in the Station frame as chains of straight segments. With instant engines they are exactly piecewise inertial. With finite engines, each route is split into stretches between stops, and the speed profile is the largest γ(s) allowed by the leg speeds and by |dγ/ds| ≤ a, which is exact constant-proper-acceleration motion (φ = aτ, t = sinh φ / a, s = (cosh φ − 1)/a), sampled every 0.012 of rapidity with exact times and proper times. Corners become arcs whose radius satisfies γ²v²/R ≤ a. Slicing a worldline by a plane of simultaneity or a light cone reduces to a linear or quadratic equation per segment, found by binary search. Waypoints are fixed in the Station frame. Clocks are Einstein-synchronised in the Station frame before launch.

The physics lives in `src/physics/` with no UI dependencies and is covered by tests in `src/physics/physics.test.ts`, which check the textbook results behind every scenario description: the 10/8/6-year twin reunion, Doppler factors of 3 and 1/3 at 0.8c, the 12.8-year simultaneity jump, 0.8c ⊕ 0.8c = 0.976c, Bell's 2γ separation, the muon's 1-year trip, the 4.9c apparent sideways speed at 0.98c, and transverse Doppler for circular orbits.

## Development

```bash
npm install
npm run dev          # local dev server
npm test             # physics tests
npm run build        # type-check + production build into dist/
npm run build:single # one self-contained HTML file in dist-single/
```

Built with Vite, React, TypeScript, Zustand, Canvas 2D, three.js (the ship's window) and KaTeX.

## Controls

| Key | Action |
| --- | --- |
| Space | Play / pause |
| ← / → | Step 0.1 yr (Shift: 1 yr) |
| 1 / 2 / 3 | See through Ben's / Ava's / Kai's eyes |
| D | Next view (map, ship's window, and in Advanced mode the spacetime diagram) |
| A | Advanced mode |
| M | Show the maths (Advanced) |
| ? | How it works |

Drag to pan (or look around in the ship's window), scroll to zoom, double-click to reset. In the Station's view, click **Add waypoints** and click the map to plan routes; drag waypoints to move them.
