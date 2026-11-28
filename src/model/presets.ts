import type { ObserverId, Plans, World } from '../physics/world';
import { arrivalOf, ctx, launchOf, meetings, seenAt, y1 } from './story';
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
  /** Things to notice, with numbers computed from the scenario as built (any engine setting). */
  lookFor: (w: World) => string[];
  plans: Plans;
  /** Suggested POV to start in. */
  pov: ObserverId;
  diagramAxis: 'x' | 'y';
  /** Suggested playback speed (POV years per second). */
  speed?: number;
  /** Engine strength to start with (default 1 g). */
  engine?: '1g' | '3g' | '10g' | 'instant';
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
    lookFor: (w) => {
      const m = meetings(w);
      const c = ctx(w, 'station', m[m.length - 1].e.t + 0.001);
      return [
        `When everyone is home, Ben is ${c.age('station')}, Kai ${c.age('ship2')} and Ava ${c.age('ship1')}. The fastest traveller aged least.`,
        'Switch to Kestrel. On the way out, Ava calculates that Ben’s clock is the slow one. Watch Ben’s age on Ava’s screen sweep forward during the turnaround: that is why the trip isn’t symmetric.',
        'Through the telescope, Ben watches Ava’s clock crawl (red) for most of the trip and race (blue) only near the end, because the turnaround can’t be seen until its light arrives.',
      ];
    },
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
    lookFor: () => [
      'From the Station, both ship clocks run at 80% of its rate once they’re coasting (γ = 1.25).',
      'Switch to Kestrel. Now the Station’s clock runs at 80%, and Heron’s at only 47%. Their relative speed is 0.88c, not 1.2c, because velocities don’t simply add.',
      'Each observer calculates that the others’ clocks are slow. There’s no contradiction, because they disagree about which distant events are happening “now”. Turn on Advanced to see everyone’s lines of simultaneity.',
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
    lookFor: () => [
      'Light delay creates illusions: the Station sees nothing of the launch for 9 years, then watches the ships close in at several times light speed.',
      'The seen colours shift strongly towards blue as they approach (clocks seen ticking about 4× fast) and towards red as they leave.',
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
    lookFor: (w) => {
      const pass = meetings(w).find((m) => m.participants.includes('ship1') && m.participants.includes('ship2'));
      const home1 = ctx(w, 'station', arrivalOf(w, 'ship1')!.e.t + 0.001);
      const home2 = ctx(w, 'station', arrivalOf(w, 'ship2')!.e.t + 0.001);
      const p = pass ? ctx(w, 'station', pass.e.t + 0.001) : null;
      return [
        `Kestrel gets home after ${y1(home1.ageN('station') - 30)} Station years, but Ava has aged only ${y1(home1.ageN('ship1') - 30)}.`,
        p ? `On the way back, Kestrel passes Heron, still heading out. Face to face, Ava is ${p.age('ship1')} and Kai ${p.age('ship2')}.` : 'Watch the two ships pass each other.',
        `Heron gets home after ${y1(home2.ageN('station') - 30)} Station years; Kai has aged ${y1(home2.ageN('ship2') - 30)}.`,
      ];
    },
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
    lookFor: () => [
      'Time dilation depends only on speed, not direction, so each ship’s clock runs at a steady rate while it cruises round.',
      'The seen colours change as each ship turns. Even side-on there is a redshift, the transverse Doppler effect, which is pure time dilation.',
      'With realistic engines the corners become curves: at nearly light speed even 1 g can only turn slowly.',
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
    lookFor: () => [
      'In Kestrel’s view, watch Kai’s age on the Heron card. Every time Kestrel speeds up or turns, it swings by years.',
      'What Kestrel actually sees of Heron never swings; only the calculation does. Nothing physical happens at Heron, and no signal is sent.',
      'In the spacetime diagram (Advanced), Kestrel’s line of “now” tips back and forth like a seesaw, sweeping far up and down Heron’s worldline.',
    ],
    plans: {
      ship1: plan([0, 0], [leg(1, 0, 0.8), leg(0, 0, 0.8), leg(1, 0, 0.8), leg(0, 0, 0.8)]),
      ship2: plan([9, 0], []),
    },
    pov: 'ship1',
    diagramAxis: 'x',
    engine: '3g',
  },
  {
    id: 'relay',
    group: 'paradox',
    title: 'Twins without a turnaround',
    tagline: 'Is acceleration the cause? No',
    blurb:
      'Kestrel flies outward at 0.8c and never turns back. Heron, parked 8 light-years out, sets off home at the same moment, also at 0.8c. They pass each other 4 light-years from the Station and compare clocks.',
    lookFor: (w) => {
      const pass = meetings(w).find((m) => m.participants.includes('ship1') && m.participants.includes('ship2'))!;
      const p = ctx(w, 'station', pass.e.t + 0.001);
      const h = ctx(w, 'station', arrivalOf(w, 'ship2')!.e.t + 0.001);
      return [
        `As they pass halfway, Ava and Kai are both ${p.age('ship1')}: each has aged the same so far.`,
        `Kai reaches the Station aged ${h.age('ship2')}, while Ben is ${h.age('station')}. That is a twin-paradox gap, yet nobody turned around.`,
        'Ageing differs because the paths through spacetime differ. In the diagram (Advanced), the Station’s straight worldline between the two events is the longest in proper time.',
      ];
    },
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
    lookFor: () => [
      'In the Station’s frame the gap stays exactly 2 ly throughout, even while both ships accelerate.',
      'Switch to Kestrel (the front ship). In its frame Kestrel launched first while Heron was still parked, so the gap stretches to 3.33 ly (2 × γ). A string between them must stretch by the same factor, so it snaps.',
      'Watch Heron’s clock from Kestrel: it lags behind Kestrel’s, because the two launches weren’t simultaneous in Kestrel’s frame.',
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
    lookFor: () => [
      'Pick Heron’s view: once both ships are coasting, the Station falls behind at 0.80c and Kestrel pulls ahead at 0.80c. Each clock runs at 60% of Heron’s.',
      'In the Station’s view, Kestrel moves at 0.976c, not 1.6c. Relativistic velocity addition gives (0.8 + 0.8) / (1 + 0.8 × 0.8) = 0.976. No pile of boosts ever reaches c.',
      'Kestrel’s clock runs at only 22% of the Station’s rate (γ = 4.56). Turn on Advanced and Maths to see the velocity-addition formula.',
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
    lookFor: (w) => {
      const a = arrivalOf(w, 'ship1')!;
      const c = ctx(w, 'station', a.e.t + 0.001);
      return [
        `By Station clocks the trip takes ${y1(a.e.t)} years, but only ${y1(c.ageN('ship1') - 30)} pass aboard Kestrel.`,
        'Switch to Kestrel: it is at rest and the Station rushes towards it. The 10 ly from Heron to the Station has contracted to about 1 ly, so a year is plenty. Each frame explains the same arrival differently.',
        'This is why muons made high in the atmosphere reach the ground despite living about 2 microseconds.',
      ];
    },
    plans: {
      ship1: plan([10, 0], [leg(0, 0, 0.995)]),
      ship2: plan([10, 0], []),
    },
    pov: 'station',
    diagramAxis: 'x',
    speed: 0.5,
    engine: 'instant',
  },
  {
    id: 'ftl',
    group: 'seeing',
    title: 'Faster-than-light illusion',
    tagline: 'Images that outrun light',
    blurb:
      'Kestrel and Heron launch together from 20 light-years away at 0.98c. Kestrel heads towards the Station, angled slightly off the line of sight; Heron flies straight away. Astronomers see this effect in jets from distant galaxies.',
    lookFor: (w) => {
      const span = seenAt(w, 'station', arrivalOf(w, 'ship1')!) - seenAt(w, 'station', launchOf(w, 'ship1')!);
      return [
        'The Station sees nothing happen for 20 years, because that is how long the light takes. Use 0.25× playback around year 20.',
        `Kestrel’s whole voyage then plays out in about ${y1(span)} years. Its image races across the map at many times light speed, and sideways across the sky at up to 5c. Kestrel itself never exceeds 0.98c.`,
        'Heron’s image, receding, crawls at under half light speed. Look at the “image moves at” readouts in Advanced mode.',
      ];
    },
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
    lookFor: (w) => {
      const c = ctx(w, 'station', arrivalOf(w, 'ship1')!.e.t + 0.01);
      return [
        'The Station sees both ship clocks redshifted to about 60%, even though they never move towards or away from it. That is pure time dilation: the transverse Doppler effect.',
        'Switch to Kestrel: it sees the Station’s clock blueshifted, ticking about 1.67× faster. The two views are not symmetric: the circling ship really does age less.',
        `Halfway round, Kestrel and Heron meet with identical clocks. When they stop after one orbit, Ava and Kai are ${c.age('ship1')} while Ben is ${c.age('station')}.`,
      ];
    },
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
