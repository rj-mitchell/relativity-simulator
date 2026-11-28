import type { ObserverId, Plans } from '../physics/world';
import type { FlightPlan, Leg } from '../physics/worldline';

export type PresetGroup = 'paradox' | 'basics' | 'seeing';

export const PRESET_GROUPS: { id: PresetGroup; title: string }[] = [
  { id: 'paradox', title: 'Paradoxes' },
  { id: 'basics', title: 'Time & space' },
  { id: 'seeing', title: 'What you see' },
];

export interface Preset {
  id: string;
  group: PresetGroup;
  title: string;
  tagline: string;
  blurb: string;
  lookFor: string[];
  plans: Plans;
  /** Suggested POV to start in. */
  pov: ObserverId;
  diagramAxis: 'x' | 'y';
  /** Suggested playback speed (POV years per second). */
  speed?: number;
}

const leg = (x: number, y: number, speed: number, wait = 0): Leg => ({ to: { x, y }, speed, wait });
const plan = (start: [number, number], legs: Leg[], launch = 0): FlightPlan => ({
  start: { x: start[0], y: start[1] },
  launch,
  legs,
});

function polygon(cx: number, cy: number, r: number, n: number, startAngle: number, speed: number, dir: 1 | -1 = 1): Leg[] {
  const legs: Leg[] = [];
  for (let k = 1; k <= n; k++) {
    const a = startAngle + (dir * 2 * Math.PI * k) / n;
    legs.push(leg(round(cx + r * Math.cos(a)), round(cy + r * Math.sin(a)), speed));
  }
  return legs;
}
const round = (v: number) => Math.round(v * 1000) / 1000;

export const PRESETS: Preset[] = [
  {
    id: 'twins',
    group: 'paradox',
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
    group: 'basics',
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
    group: 'seeing',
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
    group: 'basics',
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
    group: 'seeing',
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
    group: 'paradox',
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
  {
    id: 'relay',
    group: 'paradox',
    title: 'Twins without a turnaround',
    tagline: 'Is acceleration the cause? No',
    blurb:
      'Kestrel flies outward at 0.8c and never turns back. Heron, parked 8 light-years out, sets off home at the same moment, also at 0.8c. They pass each other 4 light-years from the Station and compare clocks.',
    lookFor: [
      'As they pass at the 4 ly mark, both clocks read 3.0 years: each has aged the same so far.',
      'Heron reaches the Station with 6.0 years on its clock (3 years out for Kestrel, then 3 home for Heron) while the Station reads 10.0. That is the same 4-year gap as the twin paradox, yet nobody turned around.',
      'Ageing differs because the paths through spacetime differ. In the diagram, the Station\u2019s straight worldline between the two events is the longest in proper time.',
    ],
    plans: {
      ship1: plan([0, 0], [leg(12, 0, 0.8)]),
      ship2: plan([8, 0], [leg(0, 0, 0.8)]),
    },
    pov: 'station',
    diagramAxis: 'x',
  },
  {
    id: 'bell',
    group: 'paradox',
    title: 'Bell\u2019s spaceships',
    tagline: 'Would a string between them snap?',
    blurb:
      'Heron and Kestrel sit 2 light-years apart, one behind the other. At the same Station moment they launch with identical flight plans: 0.8c along x for 12 light-years. In the Station\u2019s frame the gap never changes. So would a string tied between them survive?',
    lookFor: [
      'In the Station\u2019s frame the gap stays exactly 2 ly while they fly, even though each ship is length-contracted.',
      'Switch to Kestrel (the front ship). In its frame Kestrel launched first and Heron was still parked, drifting backwards, so the gap stretches to 3.33 ly (2 \u00d7 \u03b3). A string between them must stretch by the same factor, so it snaps.',
      'Watch Heron\u2019s calculated clock from Kestrel: it lags behind Kestrel\u2019s own, because the two launches weren\u2019t simultaneous in Kestrel\u2019s frame.',
    ],
    plans: {
      ship1: plan([1, 0], [leg(13, 0, 0.8)]),
      ship2: plan([-1, 0], [leg(11, 0, 0.8)]),
    },
    pov: 'ship1',
    diagramAxis: 'x',
  },
  {
    id: 'velocities',
    group: 'basics',
    title: 'Adding velocities',
    tagline: '0.8c plus 0.8c is not 1.6c',
    blurb:
      'Heron flies away from the Station at 0.8c. Kestrel flies the same way, fast enough to pull ahead of Heron at 0.8c as Heron measures it. In the Station\u2019s frame Kestrel is doing only 0.976c.',
    lookFor: [
      'Pick Heron\u2019s view: the Station falls behind at 0.80c and Kestrel pulls ahead at 0.80c. Each clock runs at 60% of Heron\u2019s.',
      'Back in the Station\u2019s view, Kestrel moves at 0.976c, not 1.6c. Relativistic velocity addition gives (0.8 + 0.8) / (1 + 0.8 \u00d7 0.8) = 0.976. No pile of boosts ever reaches c.',
      'Kestrel\u2019s clock runs at only 22% of the Station\u2019s rate (\u03b3 = 4.56). Turn on Show the maths to see the velocity-addition formula.',
    ],
    plans: {
      ship1: plan([0, 0], [leg(20, 0, 0.97561)]),
      ship2: plan([0, 0], [leg(16, 0, 0.8)]),
    },
    pov: 'ship2',
    diagramAxis: 'x',
  },
  {
    id: 'muon',
    group: 'basics',
    title: 'Muon journey',
    tagline: 'Time dilation = length contraction',
    blurb:
      'Kestrel plays a cosmic-ray muon: it sets off from Heron, 10 light-years out, and dives at the Station at 0.995c. The Station says the trip takes 10 years. Kestrel\u2019s clock says one.',
    lookFor: [
      'By Station clocks the trip takes 10.05 years, but only 1.00 year passes aboard Kestrel (\u03b3 = 10).',
      'Switch to Kestrel: it is at rest and the Station rushes towards it. The 10 ly from Heron to the Station has contracted to 1.0 ly, so one year is plenty. Each frame explains the same arrival differently.',
      'This is why muons made high in the atmosphere reach the ground despite living about 2 microseconds.',
    ],
    plans: {
      ship1: plan([10, 0], [leg(0, 0, 0.995)]),
      ship2: plan([10, 0], []),
    },
    pov: 'station',
    diagramAxis: 'x',
    speed: 0.5,
  },
  {
    id: 'ftl',
    group: 'seeing',
    title: 'Faster-than-light illusion',
    tagline: 'Images that outrun light',
    blurb:
      'Kestrel and Heron launch together from 20 light-years away at 0.98c. Kestrel heads towards the Station, angled slightly off the line of sight; Heron flies straight away. Astronomers see this effect in jets from distant galaxies.',
    lookFor: [
      'The Station sees nothing happen for 20 years, because that is how long the light takes. Use 0.25\u00d7 playback around year 20.',
      'Kestrel\u2019s whole 15-year flight then plays out in about 17 months. Its image races across the map at up to 25c, and sideways across the sky at nearly 5c. Kestrel itself never exceeds 0.98c.',
      'Heron\u2019s image, receding, crawls at just 0.49c. Look at the \u201cimage moves at\u201d readouts.',
    ],
    plans: {
      ship1: plan([20, 0], [leg(round(20 - 15 * 0.98), round(15 * Math.sqrt(1 - 0.98 * 0.98)), 0.98)]),
      ship2: plan([20, 0], [leg(35, 0, 0.98)]),
    },
    pov: 'station',
    diagramAxis: 'x',
  },
  {
    id: 'circle',
    group: 'seeing',
    title: 'Circling clocks',
    tagline: 'Who sees whom slowed down?',
    blurb:
      'Kestrel and Heron orbit the Station at 0.8c, in opposite directions, on a circle of radius 3 light-years. They meet halfway round, then stop when they get back to where they started.',
    lookFor: [
      'The Station sees both ship clocks redshifted to 60%, even though they never move towards or away from it. That is pure time dilation: the transverse Doppler effect.',
      'Switch to Kestrel: it sees the Station\u2019s clock blueshifted, ticking about 1.67\u00d7 faster. Here the two views are not symmetric: the circling ship really does age less.',
      'Halfway round, Kestrel and Heron meet with identical clocks (same speed, same path length). When they stop after one orbit, each ship has aged 14.1 years while the Station\u2019s clocks read 23.6.',
    ],
    plans: {
      ship1: plan([3, 0], polygon(0, 0, 3, 72, 0, 0.8, 1)),
      ship2: plan([3, 0], polygon(0, 0, 3, 72, 0, 0.8, -1)),
    },
    pov: 'station',
    diagramAxis: 'y',
    speed: 2,
  },
];

export const EMPTY_PLANS: Plans = {
  ship1: plan([0, 0], []),
  ship2: plan([0, 0], []),
};

export function clonePlans(p: Plans): Plans {
  return JSON.parse(JSON.stringify(p));
}
