import type { ObserverId, Plans } from '../physics/world';
import type { FlightPlan, Leg } from '../physics/worldline';

export interface Preset {
  id: string;
  title: string;
  tagline: string;
  blurb: string;
  lookFor: string[];
  plans: Plans;
  /** Suggested POV to start in. */
  pov: ObserverId;
  diagramAxis: 'x' | 'y';
}

const leg = (x: number, y: number, speed: number, wait = 0): Leg => ({ to: { x, y }, speed, wait });
const plan = (start: [number, number], legs: Leg[], launch = 0): FlightPlan => ({
  start: { x: start[0], y: start[1] },
  launch,
  legs,
});

function polygon(cx: number, cy: number, r: number, n: number, startAngle: number, speed: number): Leg[] {
  const legs: Leg[] = [];
  for (let k = 1; k <= n; k++) {
    const a = startAngle + (2 * Math.PI * k) / n;
    legs.push(leg(round(cx + r * Math.cos(a)), round(cy + r * Math.sin(a)), speed));
  }
  return legs;
}
const round = (v: number) => Math.round(v * 1000) / 1000;

export const PRESETS: Preset[] = [
  {
    id: 'twins',
    title: 'Twin paradox',
    tagline: 'Who ages less, and why it isn’t symmetric',
    blurb:
      'Kestrel flies to a star 4 light-years away at 0.8c and comes straight back. Heron makes a slower trip the other way. All three meet again at the Station after 10 Station years, but their clocks disagree.',
    lookFor: [
      'At the reunion the clocks read Station 10.0 yr, Heron 8.0 yr and Kestrel 6.0 yr. The fastest traveller aged least.',
      'Switch to Kestrel’s view. On the way out, Kestrel calculates that the Station’s clock is the slow one. Watch the Station’s “now” jump forward at Kestrel’s turnaround: that jump is why the trip isn’t symmetric.',
      'Seen with light delay, the Station watches Kestrel’s clock tick slowly (redshifted) for 9 years and fast (blueshifted) for only 1. It doesn’t see the turnaround until that light arrives.',
    ],
    plans: {
      ship1: plan([0, 0], [leg(4, 0, 0.8), leg(0, 0, 0.8)]),
      ship2: plan([0, 0], [leg(-3, 0, 0.6), leg(0, 0, 0.6)]),
    },
    pov: 'station',
    diagramAxis: 'x',
  },
  {
    id: 'symmetric',
    title: 'Who’s slower?',
    tagline: 'Everyone sees everyone else’s clock run slow',
    blurb:
      'The ships launch together and fly in opposite directions at 0.6c. Nobody turns around, so there’s no reunion and no way to say who is “really” slower.',
    lookFor: [
      'From the Station, both ship clocks run at 80% of its rate (γ = 1.25).',
      'Switch to Kestrel’s view. Now the Station’s clock runs at 80%, and Heron’s at only 47%. Their relative speed is 0.88c, not 1.2c, because velocities don’t simply add.',
      'Each observer calculates that the others’ clocks are slow. There’s no contradiction, because they disagree about which distant events are happening “now”. Turn on everyone’s lines of simultaneity in the spacetime diagram.',
    ],
    plans: {
      ship1: plan([0, 0], [leg(12, 0, 0.6)]),
      ship2: plan([0, 0], [leg(-12, 0, 0.6)]),
    },
    pov: 'station',
    diagramAxis: 'x',
  },
  {
    id: 'flyby',
    title: 'Fly-by at 0.9c',
    tagline: 'Light delay, Doppler colours and squashed ships',
    blurb:
      'Kestrel and Heron launch together from 9 light-years away and race past the Station side by side at 0.9c.',
    lookFor: [
      'The Station only sees them set off after 9 years, then sees them arrive just 1 year later. They appear to approach at 9 times light speed, an illusion caused by light delay.',
      'The seen colours shift strongly towards blue as they approach (clocks seen ticking 4.4× fast) and towards red as they leave (0.23×).',
      'In the Station’s frame the ships are squashed to 44% of their length. Switch to Kestrel and the Station is squashed instead, while Heron, flying alongside, looks normal and its clock keeps pace with Kestrel’s.',
    ],
    plans: {
      ship1: plan([-9, 0.7], [leg(9, 0.7, 0.9)]),
      ship2: plan([-9, -0.7], [leg(9, -0.7, 0.9)]),
    },
    pov: 'station',
    diagramAxis: 'x',
  },
  {
    id: 'race',
    title: 'The race',
    tagline: 'Faster traveller, younger traveller',
    blurb:
      'Both ships race to a waypoint 5 light-years out and back. Kestrel flies at 0.95c, Heron at 0.6c.',
    lookFor: [
      'Kestrel gets home after 10.5 Station years but has aged only 3.3 years.',
      'On the way back, Kestrel passes Heron, which is still heading out. At that moment they can compare clocks face to face: Kestrel reads about 2.0 years, Heron about 5.2.',
      'Heron gets home after 16.7 Station years, having aged 13.3.',
    ],
    plans: {
      ship1: plan([0, 0], [leg(5, 0, 0.95), leg(0, 0, 0.95)]),
      ship2: plan([0, 0], [leg(5, 0, 0.6), leg(0, 0, 0.6)]),
    },
    pov: 'station',
    diagramAxis: 'x',
  },
  {
    id: 'loop',
    title: 'Grand tour',
    tagline: 'Flying loops in two dimensions',
    blurb:
      'Ships don’t have to fly in straight lines. Kestrel flies a 12-sided loop at 0.9c and Heron flies a square at 0.7c. Both start and finish at the Station.',
    lookFor: [
      'Time dilation depends only on speed, not direction, so each ship’s clock runs at a steady rate all the way round.',
      'The seen colours change as each ship turns. Even side-on there is a redshift, the transverse Doppler effect, which is pure time dilation.',
      'From a ship’s point of view the frame changes at every corner, and its sense of “now” jumps each time.',
    ],
    plans: {
      ship1: plan([0, 0], polygon(0, 3, 3, 12, -Math.PI / 2, 0.9)),
      ship2: plan([0, 0], [leg(-3, 0, 0.7), leg(-3, -3, 0.7), leg(0, -3, 0.7), leg(0, 0, 0.7)]),
    },
    pov: 'station',
    diagramAxis: 'x',
  },
  {
    id: 'jump',
    title: 'The distant clock jump',
    tagline: 'Relativity of simultaneity, dialled up',
    blurb:
      'Heron is parked 9 light-years away. Kestrel shuttles back and forth over 1 light-year at 0.8c. Kestrel’s idea of what Heron’s clock reads “right now” swings by more than 12 years at every turn.',
    lookFor: [
      'In Kestrel’s view, watch Heron’s calculated clock. It jumps ahead or back at each turn.',
      'What Kestrel actually sees of Heron never jumps; only the calculation does. Nothing physical happens at Heron, and no signal is sent.',
      'In the spacetime diagram, Kestrel’s line of simultaneity tips back and forth like a seesaw at every turn, sweeping far up and down Heron’s worldline.',
    ],
    plans: {
      ship1: plan([0, 0], [leg(1, 0, 0.8), leg(0, 0, 0.8), leg(1, 0, 0.8), leg(0, 0, 0.8)]),
      ship2: plan([9, 0], []),
    },
    pov: 'ship1',
    diagramAxis: 'x',
  },
];

export const EMPTY_PLANS: Plans = {
  ship1: plan([0, 0], []),
  ship2: plan([0, 0], []),
};

export function clonePlans(p: Plans): Plans {
  return JSON.parse(JSON.stringify(p));
}
