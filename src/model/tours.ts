/**
 * Guided tours: each scenario as a short sequence of narrated moments. A step names whose
 * point of view to use and the time on that person's clock; the tour plays forward to that
 * moment, pauses, and shows the caption. `checks` are the ages a caption quotes, verified
 * against the physics by the test suite so the words can never drift from what's on screen.
 */
import type { ObserverId } from '../physics/world';
import type { MainView } from './store';

export interface TourCheck {
  who: ObserverId;
  /** 'now' = age by the POV's reckoning (or own age); 'seen' = age shown by the telescope. */
  kind: 'now' | 'seen';
  age: number;
}

export interface TourStep {
  pov: ObserverId;
  tau: number;
  title: string;
  text: string;
  view?: MainView;
  checks?: TourCheck[];
}

export const TOURS: Record<string, TourStep[]> = {
  twins: [
    {
      pov: 'station',
      tau: 0,
      title: 'Three triplets, one experiment',
      text: 'Ben stays aboard the Station. Ava flies Kestrel to a planet 4 light-years away at 80% of light speed, then straight back. Kai takes Heron on a gentler trip the other way at 60%. All three are 30. Press Next to launch.',
    },
    {
      pov: 'station',
      tau: 2.5,
      title: 'Moving clocks run slow',
      text: 'After 2½ years on the Station, Ben is 32.5. By the Station’s reckoning, Ava is only 31.5 and Kai 32.0: the faster you move, the slower your time runs. Watch the rings around the portraits sweep at different speeds.',
      checks: [
        { who: 'ship1', kind: 'now', age: 31.5 },
        { who: 'ship2', kind: 'now', age: 32.0 },
      ],
    },
    {
      pov: 'station',
      tau: 4.5,
      title: 'What the telescope shows',
      text: 'Through the telescope, Ben sees Ava aged only 31.5, because that light left Kestrel 2 years ago. The glowing red ghost marks where Kestrel was then. Moving away, Ava’s image is red-shifted and Ava’s clock seems to crawl at a third of normal speed.',
      checks: [{ who: 'ship1', kind: 'seen', age: 31.5 }],
    },
    {
      pov: 'ship1',
      tau: 2.9,
      title: 'Now look through Ava’s eyes',
      text: 'From Kestrel, it’s the Station that is rushing away at 0.8c, so Ava reckons Ben’s clock is the slow one: Ava is 32.9, but by Ava’s reckoning Ben is only 31.7. Each sees the other ageing slower. So who ends up younger?',
      checks: [{ who: 'station', kind: 'now', age: 31.74 }],
    },
    {
      pov: 'ship1',
      tau: 3.0001,
      title: 'The turnaround',
      text: 'Ava turns for home, and Ava’s idea of “now” back at the Station swings forward. A moment ago Ava reckoned Ben was 31.8; now Ben is 38.2. Nothing happened to Ben. Changing direction changed which distant moment counts as “now” for Ava.',
      checks: [{ who: 'station', kind: 'now', age: 38.2 }],
    },
    {
      pov: 'station',
      tau: 9.01,
      title: 'Ben finally sees the turn',
      text: 'Back with Ben: only now, in year 9, does the light showing Ava’s turnaround reach the Station. Ava’s image flips from red to blue, and Ava’s clock seems to race at 3× speed for the final year.',
      checks: [{ who: 'ship1', kind: 'seen', age: 33.0 }],
    },
    {
      pov: 'station',
      tau: 10.001,
      title: 'Reunion',
      text: 'Together again, side by side: Ben is 40, Kai 38 and Ava 36. Ava’s trip had a turnaround, and Ben’s didn’t, so their journeys weren’t symmetric. The traveller who went fastest aged least, and everyone agrees.',
      checks: [
        { who: 'ship1', kind: 'now', age: 36 },
        { who: 'ship2', kind: 'now', age: 38 },
      ],
    },
  ],

  relay: [
    {
      pov: 'station',
      tau: 0,
      title: 'Nobody turns around',
      text: 'Ava flies Kestrel outwards at 0.8c and never comes back. At the same Station moment, Kai sets off home at 0.8c from a planet 8 light-years away. Everyone is 30.',
    },
    {
      pov: 'station',
      tau: 5.001,
      title: 'Passing in the dark',
      text: 'Ava and Kai pass each other 4 light-years out. Both are 33: each has flown the same speed for the same time. Think of Kai as carrying Ava’s journey home.',
      checks: [
        { who: 'ship1', kind: 'now', age: 33 },
        { who: 'ship2', kind: 'now', age: 33 },
      ],
    },
    {
      pov: 'station',
      tau: 10.001,
      title: 'Same gap, no turnaround',
      text: 'Kai docks aged 36 (3 years on Ava’s leg out plus 3 on Kai’s leg back), while Ben is 40. That’s exactly the twin-paradox gap, yet nobody turned around. The difference comes from the route through space and time, not from feeling an acceleration.',
      checks: [{ who: 'ship2', kind: 'now', age: 36 }],
    },
  ],

  bell: [
    {
      pov: 'station',
      tau: 0,
      title: 'Two ships and a string',
      text: 'Heron sits 2 light-years behind Kestrel. Both fire their engines at the same Station moment with identical plans. Imagine a long string tied between them.',
    },
    {
      pov: 'station',
      tau: 5,
      title: 'The gap never changes',
      text: 'From the Station the ships stay exactly 2 ly apart. But anything moving at 0.8c is squashed to 60% of its natural length, so a string with a natural length of 2 ly would now span only 1.2 ly. To bridge the 2 ly gap it must stretch, and it snaps.',
    },
    {
      pov: 'ship1',
      tau: 0.3,
      title: 'Ava’s view: Kestrel left first',
      text: 'In Ava’s frame the two launches weren’t simultaneous. Kestrel has set off, but Heron is still parked, drifting backwards at 0.8c, and the gap is growing.',
    },
    {
      pov: 'ship1',
      tau: 2.8,
      title: 'Heron finally follows',
      text: 'By Ava’s reckoning Heron only fires its engines now, 2.7 years after Kestrel did. The gap has stretched to 3.33 ly and stays there. Kai is also 2.7 years younger than Ava “now”, because Kai’s clock started late by the same reckoning.',
      checks: [{ who: 'ship2', kind: 'now', age: 30.13 }],
    },
  ],

  jump: [
    {
      pov: 'ship1',
      tau: 0,
      title: 'A distant clock',
      text: 'Kai is parked aboard Heron, 9 light-years away. Ava will shuttle back and forth over just 1 light-year at 0.8c. Watch Kai’s card: it shows Ava’s estimate of how old Kai is right now. As Kestrel launches towards Heron, that estimate has already leapt to 37.2.',
      checks: [{ who: 'ship2', kind: 'now', age: 37.2 }],
    },
    {
      pov: 'ship1',
      tau: 0.76,
      title: 'Ava turns and Kai “gets younger”',
      text: 'Ava turns around, and by Ava’s new reckoning Kai is 24.9, younger than at the start! Nothing happened at Heron. Ava’s line of “now” pivots, and 9 light-years away that pivot sweeps across 12.8 years of Kai’s life.',
      checks: [{ who: 'ship2', kind: 'now', age: 24.86 }],
    },
    {
      pov: 'ship1',
      tau: 1.51,
      title: 'And forward again',
      text: 'Turning back towards Heron, Ava’s estimate leaps from about 25 to 39.7. Ava can swing Kai’s “now” back and forth simply by changing direction.',
      checks: [{ who: 'ship2', kind: 'now', age: 39.71 }],
    },
    {
      pov: 'ship1',
      tau: 1.6,
      title: 'The telescope never lies',
      text: 'What Ava actually sees of Kai changes smoothly: the telescope shows Kai aged 23.8, as Kai was about 27 years ago. Only the calculation jumps, so no message, signal or cause can travel backwards in time.',
      checks: [{ who: 'ship2', kind: 'seen', age: 23.8 }],
    },
  ],

  symmetric: [
    {
      pov: 'station',
      tau: 0,
      title: 'Back to back',
      text: 'Ava and Kai launch together and fly in opposite directions at 0.6c. Neither will ever turn around.',
    },
    {
      pov: 'station',
      tau: 4,
      title: 'The Station’s view',
      text: 'After 4 years Ben is 34, and by the Station’s reckoning both travellers are 33.2: their clocks run at 80% of Ben’s.',
      checks: [{ who: 'ship1', kind: 'now', age: 33.2 }],
    },
    {
      pov: 'ship1',
      tau: 3.2,
      title: 'Ava’s view',
      text: 'Now through Ava’s eyes. Ava is 33.2, and it’s Ben who is slow at 32.6. Kai is flying away from Ava at 0.88c (not 1.2c, because speeds don’t simply add), so Kai’s clock crawls at 47% and Kai is only 31.5.',
      checks: [
        { who: 'station', kind: 'now', age: 32.56 },
        { who: 'ship2', kind: 'now', age: 31.51 },
      ],
    },
    {
      pov: 'ship1',
      tau: 6,
      title: 'Everybody is right',
      text: 'Each traveller finds the others’ clocks slow. There’s no contradiction, because they never meet to compare, and they disagree about which distant moments are happening “now”. (Switch on Advanced and “Everyone’s now” in the spacetime diagram to see the disagreement.)',
    },
  ],

  velocities: [
    {
      pov: 'ship2',
      tau: 0,
      title: 'Kai’s point of view',
      text: 'We start aboard Heron with Kai. Heron flies away from the Station at 0.8c. Kestrel is set to pull ahead of Heron at 0.8c, as Kai measures it.',
    },
    {
      pov: 'ship2',
      tau: 3,
      title: 'Symmetric from the middle',
      text: 'From Heron, the Station falls behind at 0.8c and Kestrel pulls ahead at 0.8c. Ben and Ava both seem to age at 60% of Kai’s pace: Kai is 33, and by Kai’s reckoning both are 31.8.',
      checks: [
        { who: 'station', kind: 'now', age: 31.8 },
        { who: 'ship1', kind: 'now', age: 31.8 },
      ],
    },
    {
      pov: 'station',
      tau: 5,
      title: '0.8c + 0.8c = 0.976c',
      text: 'From the Station, Kestrel is doing 0.976c, not 1.6c. Stack as many boosts as you like and you never reach light speed. Ava’s clock now runs at just 22% of Ben’s: Ben is 35, and Ava 31.1.',
      checks: [{ who: 'ship1', kind: 'now', age: 31.1 }],
    },
  ],

  muon: [
    {
      pov: 'station',
      tau: 0,
      title: 'A cosmic-ray dive',
      text: 'Ava plays a cosmic-ray muon. Kestrel sets off from Heron, 10 light-years out, and dives at the Station at 99.5% of light speed.',
    },
    {
      pov: 'station',
      tau: 5,
      title: 'Halfway, by Station clocks',
      text: 'Five years have passed on the Station, but by Ben’s reckoning Ava has aged only half a year: Ava’s clock runs at a tenth of normal speed.',
      checks: [{ who: 'ship1', kind: 'now', age: 30.5 }],
    },
    {
      pov: 'ship1',
      tau: 0.5,
      title: 'Ava’s view: the journey shrinks',
      text: 'From Kestrel, Ava is at rest and the Station rushes towards Kestrel. The whole 10 light-year stretch from Heron to the Station is squashed to 1 light-year, so the trip takes Ava only a year. Time dilation for Ben is length contraction for Ava.',
    },
    {
      pov: 'ship1',
      tau: 0.6,
      view: 'cockpit',
      title: 'The view at 0.995c',
      text: 'Out of Kestrel’s window, almost the entire sky has crowded into a small, blazing patch straight ahead, shifted to blue. Behind is nearly black. Nothing about the stars changed; this is what light looks like when you run into it at 99.5% of its speed.',
    },
    {
      pov: 'station',
      tau: 10.06,
      view: 'map',
      title: 'Arrival',
      text: 'Kestrel reaches the Station: Ben is 40, Ava just 31. That’s why muons made high in the atmosphere reach the ground even though they live only about 2 microseconds.',
      checks: [{ who: 'ship1', kind: 'now', age: 31.0 }],
    },
  ],

  race: [
    {
      pov: 'station',
      tau: 0,
      title: 'Ready, set…',
      text: 'Both ships race to a planet 5 light-years out and back. Ava pushes Kestrel to 0.95c; Kai takes Heron at a steadier 0.6c.',
    },
    {
      pov: 'station',
      tau: 6.453,
      title: 'Passing in opposite directions',
      text: 'Homebound Ava passes outbound Kai and they compare ages face to face: Ava is 32, Kai is 35.2.',
      checks: [
        { who: 'ship1', kind: 'now', age: 32.01 },
        { who: 'ship2', kind: 'now', age: 35.16 },
      ],
    },
    {
      pov: 'station',
      tau: 10.53,
      title: 'Kestrel is home',
      text: 'Ava docks after 10.5 Station years, having aged only 3.3: Ava is 33.3 and Ben 40.5.',
      checks: [{ who: 'ship1', kind: 'now', age: 33.29 }],
    },
    {
      pov: 'station',
      tau: 16.67,
      title: 'Heron is home',
      text: 'Kai finally docks aged 43.3. Ben is 46.7, and Ava, who has been waiting at the Station since getting back, is 39.4. Faster traveller, younger traveller.',
      checks: [
        { who: 'ship2', kind: 'now', age: 43.34 },
        { who: 'ship1', kind: 'now', age: 39.43 },
      ],
    },
  ],

  flyby: [
    {
      pov: 'station',
      tau: 0,
      title: 'Two ships, far away',
      text: 'Ava and Kai are parked 9 light-years away. They launch right now, side by side at 0.9c, aimed to fly just past the Station.',
    },
    {
      pov: 'station',
      tau: 8.9,
      title: 'Ben sees nothing yet',
      text: 'Almost 9 years later, Ben’s telescope still shows both ships parked, because the light from their launch hasn’t arrived. By Ben’s reckoning they are actually only 1.2 ly away.',
      checks: [{ who: 'ship1', kind: 'seen', age: 29.87 }],
    },
    {
      pov: 'station',
      tau: 9.5,
      title: 'Faster than light?',
      text: 'Now Ben sees them coming, and their images race in at over 8 times the speed of light, glowing blue, clocks ticking 4× fast. It’s an illusion: light from later moments has less distance to cover, so it arrives bunched up.',
    },
    {
      pov: 'station',
      tau: 10.05,
      title: 'Squashed ships',
      text: 'They flash past the Station. In Ben’s frame both ships are squashed to 44% of their length along the direction they’re travelling.',
    },
    {
      pov: 'station',
      tau: 11.5,
      title: 'Red and slow',
      text: 'Receding now, their images turn red, and their clocks seem to crawl at about a quarter of normal speed.',
    },
    {
      pov: 'ship1',
      tau: 5.02,
      title: 'Ava’s view',
      text: 'From Kestrel, the Station is the one squashed and rushing past, and its clock is the slow one. Kai, flying alongside, looks normal and is exactly Ava’s age: two clocks moving together keep the same time.',
      checks: [{ who: 'ship2', kind: 'now', age: 35.02 }],
    },
    {
      pov: 'ship1',
      tau: 5.03,
      view: 'cockpit',
      title: 'Out of Ava’s window',
      text: 'This is what Ava actually sees at 0.9c. Light arriving from ahead is bunched up, so the stars crowd into a bright, blue-white tunnel. Press “Behind”: the sky back there is sparse, dim and red. Drag to look around.',
    },
  ],

  ftl: [
    {
      pov: 'station',
      tau: 0,
      title: 'A distant launch',
      text: 'Ava and Kai launch from a planet 20 light-years away at 0.98c. Kestrel heads towards the Station, slightly off the line of sight; Heron flies straight away.',
    },
    {
      pov: 'station',
      tau: 19.9,
      title: 'Twenty years of silence',
      text: 'Ben’s telescope still shows both ships parked. Yet by Ben’s reckoning Kestrel arrived near the Station almost 5 years ago, and Ava is 37.6.',
      checks: [{ who: 'ship1', kind: 'now', age: 37.64 }],
    },
    {
      pov: 'station',
      tau: 20.05,
      title: 'Images outrunning light',
      text: 'The launch light arrives. Kestrel’s image streaks towards Ben at over 20 times light speed, and sideways across the sky at nearly 5c. Astronomers see exactly this in jets shot from distant galaxies. Heron’s receding image crawls at under half light speed.',
    },
    {
      pov: 'station',
      tau: 21.5,
      title: 'A whole voyage, fast-forwarded',
      text: 'In about a year and a half, Ben has watched Kestrel’s entire 15-year flight. Nothing broke the speed limit: the light from each later moment simply had less far to travel.',
    },
  ],

  circle: [
    {
      pov: 'station',
      tau: 0,
      title: 'Orbits',
      text: 'Ava and Kai circle the Station at 0.8c, in opposite directions, 3 light-years out. They never get closer to Ben or further away.',
    },
    {
      pov: 'station',
      tau: 8,
      title: 'Red without receding',
      text: 'Ben sees both ships’ clocks red-shifted to about 60%, even though neither is moving away. This is the transverse Doppler effect: pure time dilation with nothing else mixed in.',
    },
    {
      pov: 'ship1',
      tau: 5,
      title: 'Ava sees Ben speed up',
      text: 'From Kestrel, the Station’s clock looks blue-shifted, racing at about 1.67× Ava’s own pace. Here the views are not symmetric: the ship going round in circles really is the one ageing slower.',
    },
    {
      pov: 'station',
      tau: 11.78,
      title: 'Halfway meeting',
      text: 'Ava and Kai meet on the far side, both aged 37.1: same speed, same distance, same ageing. Ben is already 41.8.',
      checks: [
        { who: 'ship1', kind: 'now', age: 37.07 },
        { who: 'ship2', kind: 'now', age: 37.07 },
      ],
    },
    {
      pov: 'station',
      tau: 23.6,
      title: 'One orbit complete',
      text: 'Back where they started, the ships stop. Ava and Kai are 44.2; Ben is 53.6.',
      checks: [{ who: 'ship1', kind: 'now', age: 44.18 }],
    },
  ],

  loop: [
    {
      pov: 'station',
      tau: 0,
      title: 'A tour of the neighbourhood',
      text: 'Ava flies a 12-sided loop at 0.9c, and Kai a square at 0.7c, around nearby planets and home again.',
    },
    {
      pov: 'station',
      tau: 6,
      title: 'Steady clocks, changing colours',
      text: 'However they turn, Ava’s clock runs at a steady 44% and Kai’s at 71%: time dilation depends only on speed. The colours you see change with direction, though: approaching looks blue, receding red.',
      checks: [{ who: 'ship1', kind: 'now', age: 32.62 }],
    },
    {
      pov: 'ship1',
      tau: 3,
      title: 'A frame for every leg',
      text: 'Through Ava’s eyes the universe rearranges itself at every corner: distances squash in a new direction and the meaning of “now” shifts each time Kestrel turns.',
    },
    {
      pov: 'station',
      tau: 20.8,
      title: 'Home again',
      text: 'Both are back. Ben is 50.8, Kai 45.9 and Ava 39.1: faster again means younger.',
      checks: [
        { who: 'ship1', kind: 'now', age: 39.12 },
        { who: 'ship2', kind: 'now', age: 45.9 },
      ],
    },
  ],
};
