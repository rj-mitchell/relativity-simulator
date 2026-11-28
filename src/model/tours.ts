/**
 * Guided tours: each scenario as a short sequence of narrated moments. A step names whose
 * point of view to use and when (computed from the scenario's own events, so it works for any
 * engine strength); the tour plays forward to that moment, pauses and shows the caption. Every
 * number in a caption is read from the physics at that moment.
 */
import type { ObserverId, World } from '../physics/world';
import type { MainView } from './store';
import {
  arrivalOf,
  brakeStarts,
  burnEnds,
  crossX,
  ctx,
  engineWords,
  launchOf,
  meetings,
  onClock,
  seenAt,
  turnarounds,
  y1,
  type Ctx,
} from './story';

export interface TourStep {
  pov: ObserverId;
  /** The POV's clock reading for this step. */
  at: (w: World) => number;
  title: string;
  text: (c: Ctx) => string;
  view?: MainView;
}

export { ctx };

const finite = (w: World) => Number.isFinite(w.accel);
const lastMeeting = (w: World) => meetings(w)[meetings(w).length - 1];
const gain = (c: Ctx, id: ObserverId) => y1(c.ageN(id) - 30);
const flybyCross = (w: World) => crossX(w, 'ship1', 0, launchOf(w, 'ship1')!.e.t, arrivalOf(w, 'ship1')!.e.t);

export const TOURS: Record<string, TourStep[]> = {
  twins: [
    {
      pov: 'station',
      at: () => 0,
      title: 'Three triplets, one experiment',
      text: (c) =>
        `Ben stays aboard the Station. Ava flies Kestrel to a planet 4 light-years away, cruising at 80% of light speed, and comes home. Kai takes Heron on a gentler trip the other way at 60%. All three are 30. ${engineWords(c.w)}`,
    },
    {
      pov: 'ship1',
      view: 'cockpit',
      at: (w) => (finite(w) ? 0.5 * burnEnds(w, 'ship1')[0].tau : 0.3),
      title: 'Out of Ava’s window',
      text: (c) =>
        finite(c.w)
          ? `Kestrel is part-way through its launch burn, already doing ${c.ownSpeed()}. As the speed climbs, watch the stars slide forward and bunch up ahead, turning blue, while the sky behind empties and reddens. Try “Behind”.`
          : `At ${c.ownSpeed()} the sky ahead is crowded and blue, and the sky behind is dim and red. Try “Behind”.`,
    },
    {
      pov: 'station',
      view: 'map',
      at: (w) => burnEnds(w, 'ship1')[0].e.t + 0.02,
      title: 'Moving clocks run slow',
      text: (c) => {
        const b = burnEnds(c.w, 'ship1')[0];
        return `${finite(c.w) ? `Kestrel reached cruising speed after ${y1(b.e.t)} Station years, while only ${y1(b.tau)} passed for Ava. ` : ''}Ben is ${c.age('station')}. By the Station’s reckoning Ava is ${c.age('ship1')} and Kai ${c.age('ship2')}: the faster you go, the slower your time runs. Watch the rings around the portraits sweep at different speeds.`;
      },
    },
    {
      pov: 'station',
      at: (w) => burnEnds(w, 'ship1')[0].e.t + 2,
      title: 'What the telescope shows',
      text: (c) =>
        `Through the telescope Ben sees Ava aged only ${c.seenAge('ship1')}, because that light left Kestrel ${c.delay('ship1')} years ago. The red ghost marks where Kestrel was then. Moving away, Ava’s clock seems to crawl at ${c.doppler('ship1')} of normal speed.`,
    },
    {
      pov: 'ship1',
      at: (w) => brakeStarts(w, 'ship1')[0].tau - 0.02,
      title: 'Now through Ava’s eyes',
      text: (c) =>
        `From Kestrel, the Station is the one rushing away at ${c.speed('station')}, so Ava reckons Ben’s clock is the slow one: Ava is ${c.age('ship1')}, but by Ava’s reckoning Ben is only ${c.age('station')}. Each sees the other ageing slower. So who ends up younger?`,
    },
    {
      pov: 'ship1',
      at: (w) => (finite(w) ? burnEnds(w, 'ship1')[1].tau + 0.01 : turnarounds(w, 'ship1')[0].tau + 0.0001),
      title: 'The turnaround',
      text: (c) => {
        const startTau = brakeStarts(c.w, 'ship1')[0].tau - 0.02;
        const before = c.at(startTau).age('station');
        return finite(c.w)
          ? `Kestrel flipped round, braked to a stop at the planet and burned for home: ${y1(c.tau - startTau)} years of Ava’s time in all. Over that burn, Ava’s reckoning of Ben’s age swept from ${before} to ${c.age('station')}. Nothing happened to Ben. Changing speed swung which distant moment counts as “now” for Ava.`
          : `Ava turns for home in an instant, and Ava’s reckoning of Ben’s age jumps from ${before} to ${c.age('station')}. Nothing happened to Ben. Changing direction changed which distant moment counts as “now” for Ava.`;
      },
    },
    {
      pov: 'station',
      at: (w) => seenAt(w, 'station', turnarounds(w, 'ship1')[0]) + 0.01,
      title: 'Ben finally sees the turnaround',
      text: (c) =>
        `Only now, ${y1(c.tau)} years in, does the light showing Ava’s turnaround reach the Station. From here on Ava’s image is blue-shifted, and Ava’s clock seems to race.`,
    },
    {
      pov: 'station',
      at: (w) => lastMeeting(w).e.t + 0.001,
      title: 'Everyone is home',
      text: (c) =>
        `Side by side at last: Ben is ${c.age('station')}, Kai ${c.age('ship2')} and Ava ${c.age('ship1')}. Ava’s trip had a turnaround and Ben’s didn’t, so their journeys weren’t symmetric. The traveller who went fastest aged least, and everyone agrees.`,
    },
  ],

  relay: [
    {
      pov: 'station',
      at: () => 0,
      title: 'Nobody turns around',
      text: (c) =>
        `Ava flies Kestrel outwards at up to 0.8c and never comes back. At the same Station moment, Kai sets off home at up to 0.8c from a planet 8 light-years away. Everyone is 30. ${engineWords(c.w)}`,
    },
    {
      pov: 'station',
      at: (w) => meetings(w).find((m) => m.participants.includes('ship1') && m.participants.includes('ship2'))!.e.t + 0.001,
      title: 'Passing in the dark',
      text: (c) => `Ava and Kai pass each other halfway, both aged ${c.age('ship1')}: so far their journeys are mirror images. Think of Kai as carrying Ava’s journey home.`,
    },
    {
      pov: 'station',
      at: (w) => arrivalOf(w, 'ship2')!.e.t + 0.001,
      title: 'Same gap, no turnaround',
      text: (c) =>
        `Kai docks aged ${c.age('ship2')}, having aged ${gain(c, 'ship2')} years: Ava’s half of the journey plus Kai’s, which mirror each other. Ben has aged ${gain(c, 'station')}. That is the twin-paradox gap, yet nobody turned around. The difference comes from the route through space and time.`,
    },
  ],

  bell: [
    {
      pov: 'station',
      at: () => 0,
      title: 'Two ships and a string',
      text: (c) =>
        `Heron sits 2 light-years behind Kestrel. Both fire identical engines at the same Station moment, with identical flight plans. Imagine a long string tied between them. ${engineWords(c.w)}`,
    },
    {
      pov: 'station',
      at: (w) => Math.max(burnEnds(w, 'ship1')[0].e.t, burnEnds(w, 'ship2')[0].e.t) + 1,
      title: 'The gap never changes',
      text: (c) =>
        `From the Station the ships are still exactly ${c.gap('ship1', 'ship2')} ly apart, both coasting at ${c.speed('ship1')}. But anything moving that fast is squashed to ${c.squash('ship1')} of its length, so a string with a natural length of 2 ly would now span only ${y1(2 * c.v.others.ship1!.calc.rate)} ly. To bridge the gap it must stretch, and it snaps.`,
    },
    {
      pov: 'ship1',
      at: (w) => burnEnds(w, 'ship1')[0].tau + 0.01,
      title: 'Ava’s view: Kestrel left first',
      text: (c) =>
        `In Ava’s frame the two launches weren’t simultaneous: Kestrel set off first. By Ava’s reckoning Heron is still ${c.phase('ship2') === 'rest' ? 'parked' : c.phase('ship2') === 'accel' ? 'accelerating' : 'catching up'}, and the gap has grown to ${c.gap('ship1', 'ship2')} ly.`,
    },
    {
      pov: 'ship1',
      at: (w) => {
        const t0 = burnEnds(w, 'ship1')[0].tau;
        for (let tau = t0; tau < t0 + 40; tau += 0.05) if (ctx(w, 'ship1', tau).phase('ship2') === 'cruise') return tau + 0.2;
        return t0 + 3;
      },
      title: 'The gap settles, stretched',
      text: (c) =>
        `By Ava’s reckoning Heron is coasting too now, ${c.gap('ship1', 'ship2')} ly behind: ${y1(c.gapN('ship1', 'ship2') / 2)}× the 2 ly the Station measures. A string between them would have had to stretch by that factor. Kai is ${c.age('ship2')} and Ava ${c.age('ship1')}: in Ava’s frame, Kai’s clock started late too.`,
    },
  ],

  jump: [
    {
      pov: 'ship1',
      at: () => 0,
      title: 'A distant clock',
      text: (c) =>
        `Kai is parked aboard Heron, 9 light-years away. Ava will shuttle back and forth over just 1 light-year. Watch Kai’s card: it shows Ava’s estimate of how old Kai is right now. ${engineWords(c.w)}`,
    },
    {
      pov: 'ship1',
      at: (w) => burnEnds(w, 'ship1')[0].tau + 0.001,
      title: 'Speeding up shifts “now”',
      text: (c) =>
        `Heading towards Heron at ${c.ownSpeed()}, Ava’s idea of “now” at Heron has tipped into Kai’s future: by Ava’s reckoning Kai is already ${c.age('ship2')}, though Ava is only ${c.age('ship1')}.`,
    },
    {
      pov: 'ship1',
      at: (w) => burnEnds(w, 'ship1')[1].tau + 0.001,
      title: 'Ava turns and Kai “gets younger”',
      text: (c) => {
        const before = c.at(brakeStarts(c.w, 'ship1')[0].tau - 0.001).age('ship2');
        return `Ava has turned round at the 1 light-year mark. Over that turn, Ava’s estimate of Kai’s age swept from ${before} down to ${c.age('ship2')}. Nothing happened at Heron. Ava’s line of “now” pivoted, and 9 light-years away that pivot sweeps across years of Kai’s life.`;
      },
    },
    {
      pov: 'ship1',
      at: (w) => burnEnds(w, 'ship1')[2].tau + 0.001,
      title: 'And forward again',
      text: (c) => `Turning back towards Heron at the Station, Ava’s estimate swings back up to ${c.age('ship2')}. Ava can swing Kai’s “now” back and forth just by changing direction.`,
    },
    {
      pov: 'ship1',
      at: (w) => burnEnds(w, 'ship1')[2].tau + 0.1,
      title: 'The telescope never lies',
      text: (c) =>
        `What Ava actually sees of Kai changes smoothly: the telescope shows Kai aged ${c.seenAge('ship2')}, as Kai was ${c.delay('ship2')} years ago by Ava’s reckoning. Only the calculation swings, so no message, signal or cause travels backwards in time.`,
    },
  ],

  symmetric: [
    {
      pov: 'station',
      at: () => 0,
      title: 'Back to back',
      text: (c) => `Ava and Kai launch together and fly in opposite directions at up to 0.6c. Neither will ever turn around. ${engineWords(c.w)}`,
    },
    {
      pov: 'station',
      at: (w) => burnEnds(w, 'ship1')[0].e.t + 3,
      title: 'The Station’s view',
      text: (c) => `Ben is ${c.age('station')}, and by the Station’s reckoning both travellers are ${c.age('ship1')}: their clocks run at ${c.rate('ship1')} of Ben’s.`,
    },
    {
      pov: 'ship1',
      at: (w) => onClock(w, 'ship1', burnEnds(w, 'ship1')[0].e.t + 3),
      title: 'Ava’s view',
      text: (c) =>
        `Now through Ava’s eyes. Ava is ${c.age('ship1')}, and it’s Ben who is slow, at ${c.age('station')}. Kai is flying away from Ava at ${c.speed('ship2')} (not 1.2c, because speeds don’t simply add), so Kai’s clock crawls at ${c.rate('ship2')} and Kai is only ${c.age('ship2')}.`,
    },
    {
      pov: 'ship1',
      at: (w) => onClock(w, 'ship1', burnEnds(w, 'ship1')[0].e.t + 3) + 3,
      title: 'Everybody is right',
      text: () =>
        'Each traveller finds the others’ clocks slow. There’s no contradiction, because they never meet to compare, and they disagree about which distant moments are happening “now”. (Switch on Advanced and “Everyone’s now” in the spacetime diagram to see the disagreement.)',
    },
  ],

  velocities: [
    {
      pov: 'ship2',
      at: () => 0,
      title: 'Kai’s point of view',
      text: (c) => `We start aboard Heron with Kai. Heron flies away from the Station at up to 0.8c. Kestrel is set to pull ahead of Heron at 0.8c, as Kai measures it. ${engineWords(c.w)}`,
    },
    {
      pov: 'ship2',
      at: (w) => onClock(w, 'ship2', Math.max(burnEnds(w, 'ship1')[0].e.t, burnEnds(w, 'ship2')[0].e.t) + 1),
      title: 'Symmetric from the middle',
      text: (c) =>
        `With both ships coasting, the Station falls behind Heron at ${c.speed('station')} and Kestrel pulls ahead at ${c.speed('ship1')}. Both of their clocks run at ${c.rate('ship1')} of Kai’s pace.`,
    },
    {
      pov: 'station',
      at: (w) => Math.max(burnEnds(w, 'ship1')[0].e.t, burnEnds(w, 'ship2')[0].e.t) + 1,
      title: '0.8c plus 0.8c is not 1.6c',
      text: (c) =>
        `From the Station, Kestrel is doing ${c.speed('ship1')}, not 1.6c. Stack as many boosts as you like and you never reach light speed. Ava’s clock runs at just ${c.rate('ship1')} of Ben’s: Ben is ${c.age('station')}, Ava ${c.age('ship1')}.`,
    },
  ],

  muon: [
    {
      pov: 'station',
      at: () => 0,
      title: 'A cosmic-ray dive',
      text: (c) =>
        `Ava plays a cosmic-ray muon. Kestrel sets off from Heron, 10 light-years out, and dives at the Station at 99.5% of light speed. ${finite(c.w) ? engineWords(c.w) : 'Muons don’t have engines, so the engines are set to Instant.'}`,
    },
    {
      pov: 'station',
      at: (w) => arrivalOf(w, 'ship1')!.e.t / 2,
      title: 'Halfway, by Station clocks',
      text: (c) => `${gain(c, 'station')} years have passed on the Station, but by Ben’s reckoning Ava has aged only ${gain(c, 'ship1')}.`,
    },
    {
      pov: 'ship1',
      at: (w) => arrivalOf(w, 'ship1')!.tau / 2,
      title: 'Ava’s view: the journey shrinks',
      text: (c) =>
        `From Kestrel, Ava is at rest and the Station rushes towards Kestrel. The whole stretch from Heron to the Station is squashed to ${c.gap('station', 'ship2')} light-years, so the trip doesn’t take Ava long. Time dilation for Ben is length contraction for Ava.`,
    },
    {
      pov: 'ship1',
      view: 'cockpit',
      at: (w) => arrivalOf(w, 'ship1')!.tau / 2 + 0.01,
      title: 'The view at near light speed',
      text: (c) =>
        `Out of Kestrel’s window at ${c.ownSpeed()}, almost the whole sky has crowded into a small, blazing patch straight ahead, shifted to blue. Behind is nearly black. Nothing about the stars changed; this is what light looks like when you run into it at nearly its own speed.`,
    },
    {
      pov: 'station',
      view: 'map',
      at: (w) => arrivalOf(w, 'ship1')!.e.t + 0.001,
      title: 'Arrival',
      text: (c) =>
        `Kestrel reaches the Station: Ben is ${c.age('station')}, Ava just ${c.age('ship1')}. That’s why muons made high in the atmosphere reach the ground even though they live only about 2 microseconds.`,
    },
  ],

  race: [
    {
      pov: 'station',
      at: () => 0,
      title: 'Ready, set…',
      text: (c) => `Both ships race to a planet 5 light-years out and back. Ava pushes Kestrel to 0.95c; Kai takes Heron at a steadier 0.6c. ${engineWords(c.w)}`,
    },
    {
      pov: 'station',
      at: (w) => meetings(w).find((m) => m.participants.includes('ship1') && m.participants.includes('ship2'))!.e.t + 0.001,
      title: 'Passing in opposite directions',
      text: (c) => `Homebound Ava passes outbound Kai and they compare ages face to face: Ava is ${c.age('ship1')}, Kai is ${c.age('ship2')}.`,
    },
    {
      pov: 'station',
      at: (w) => arrivalOf(w, 'ship1')!.e.t + 0.001,
      title: 'Kestrel is home',
      text: (c) => `Ava docks after ${gain(c, 'station')} Station years, having aged only ${gain(c, 'ship1')}: Ava is ${c.age('ship1')} and Ben ${c.age('station')}.`,
    },
    {
      pov: 'station',
      at: (w) => arrivalOf(w, 'ship2')!.e.t + 0.001,
      title: 'Heron is home',
      text: (c) => `Kai finally docks aged ${c.age('ship2')}. Ben is ${c.age('station')}, and Ava, waiting at the Station since getting back, is ${c.age('ship1')}. Faster traveller, younger traveller.`,
    },
  ],

  flyby: [
    {
      pov: 'station',
      at: () => 0,
      title: 'Two ships, far away',
      text: (c) => `Ava and Kai are parked 9 light-years away. They launch right now, side by side, aiming to race past the Station at 0.9c. ${engineWords(c.w)}`,
    },
    {
      pov: 'station',
      at: (w) => seenAt(w, 'station', launchOf(w, 'ship1')!) - 0.1,
      title: 'Ben sees nothing yet',
      text: (c) =>
        `${y1(c.tau)} years later, Ben’s telescope still shows both ships parked, because the light from their launch hasn’t arrived. By Ben’s reckoning they are actually only ${c.gap('station', 'ship1')} ly away.`,
    },
    {
      pov: 'station',
      at: (w) => seenAt(w, 'station', burnEnds(w, 'ship1')[0]) + 0.05,
      title: 'Faster than light?',
      text: (c) =>
        `Now Ben sees them coming at full speed, and their images race in at ${c.image('ship1')}, glowing blue, clocks ticking at ${c.doppler('ship1')} of normal speed. It’s an illusion: light from later moments has less distance to cover, so it arrives bunched up.`,
    },
    {
      pov: 'station',
      at: (w) => flybyCross(w) + 0.001,
      title: 'Squashed ships',
      text: (c) => `They flash past the Station. In Ben’s frame both ships are squashed to ${c.squash('ship1')} of their length along their direction of travel.`,
    },
    {
      pov: 'station',
      at: (w) => flybyCross(w) + 1.5,
      title: 'Red and slow',
      text: (c) => `Receding now, their images turn red, and their clocks seem to crawl at ${c.doppler('ship1')} of normal speed.`,
    },
    {
      pov: 'ship1',
      at: (w) => onClock(w, 'ship1', flybyCross(w)),
      title: 'Ava’s view',
      text: (c) =>
        `From Kestrel, the Station is the one squashed and rushing past, and its clock is the slow one. Kai, flying alongside, looks normal and is exactly Ava’s age, ${c.age('ship2')}: two clocks moving together keep the same time.`,
    },
    {
      pov: 'ship1',
      view: 'cockpit',
      at: (w) => onClock(w, 'ship1', flybyCross(w)) + 0.01,
      title: 'Out of Ava’s window',
      text: (c) =>
        `This is what Ava actually sees at ${c.ownSpeed()}. Light arriving from ahead is bunched up, so the stars crowd into a bright, blue-white tunnel. Press “Behind”: the sky back there is sparse, dim and red. Drag to look around.`,
    },
  ],

  ftl: [
    {
      pov: 'station',
      at: () => 0,
      title: 'A distant launch',
      text: (c) =>
        `Ava and Kai launch from a planet 20 light-years away, heading for 0.98c. Kestrel aims towards the Station, slightly off the line of sight; Heron flies straight away. ${engineWords(c.w)}`,
    },
    {
      pov: 'station',
      at: (w) => seenAt(w, 'station', launchOf(w, 'ship1')!) - 0.1,
      title: 'Twenty years of silence',
      text: (c) => `Ben’s telescope still shows both ships parked. Yet by Ben’s reckoning Kestrel is already ${c.gap('station', 'ship1')} ly away and Ava is ${c.age('ship1')}.`,
    },
    {
      pov: 'station',
      at: (w) => seenAt(w, 'station', burnEnds(w, 'ship1')[0]) + 0.02,
      title: 'Images outrunning light',
      text: (c) =>
        `Kestrel’s image streaks towards Ben at ${c.image('ship1')}, and sideways across the sky at ${c.imageSide('ship1')}. Astronomers see exactly this in jets shot from distant galaxies. Heron’s receding image crawls at ${c.image('ship2')}.`,
    },
    {
      pov: 'station',
      at: (w) => seenAt(w, 'station', arrivalOf(w, 'ship1')!) + 0.1,
      title: 'A whole voyage, fast-forwarded',
      text: (c) =>
        `Ben has watched Kestrel’s entire voyage, ${y1(arrivalOf(c.w, 'ship1')!.e.t)} Station years of flight, in just ${y1(seenAt(c.w, 'station', arrivalOf(c.w, 'ship1')!) - seenAt(c.w, 'station', launchOf(c.w, 'ship1')!))} years. Nothing broke the speed limit: light from each later moment simply had less far to travel.`,
    },
  ],

  circle: [
    {
      pov: 'station',
      at: () => 0,
      title: 'Orbits',
      text: (c) => `Ava and Kai circle the Station at up to 0.8c, in opposite directions, 3 light-years out. They never get closer to Ben or further away. ${engineWords(c.w)}`,
    },
    {
      pov: 'station',
      at: (w) => burnEnds(w, 'ship1')[0].e.t + 5,
      title: 'Red without receding',
      text: (c) =>
        `Ben sees both ships’ clocks red-shifted to about ${c.doppler('ship1')}, even though neither is moving away. This is the transverse Doppler effect: pure time dilation with nothing else mixed in.`,
    },
    {
      pov: 'ship1',
      at: (w) => onClock(w, 'ship1', burnEnds(w, 'ship1')[0].e.t + 5),
      title: 'Ava sees Ben speed up',
      text: (c) =>
        `From Kestrel, the Station’s clock looks blue-shifted, racing at ${c.doppler('station')} of Ava’s own pace. Here the views are not symmetric: the ship going round in circles really is the one ageing slower.`,
    },
    {
      pov: 'station',
      at: (w) => meetings(w)[0].e.t + 0.001,
      title: 'Halfway meeting',
      text: (c) => `Ava and Kai meet on the far side, both aged ${c.age('ship1')}: same speed, same distance, same ageing. Ben is already ${c.age('station')}.`,
    },
    {
      pov: 'station',
      at: (w) => arrivalOf(w, 'ship1')!.e.t + 0.01,
      title: 'One orbit complete',
      text: (c) => `Back where they started, the ships stop. Ava and Kai are ${c.age('ship1')}; Ben is ${c.age('station')}.`,
    },
  ],

  loop: [
    {
      pov: 'station',
      at: () => 0,
      title: 'A tour of the neighbourhood',
      text: (c) =>
        `Ava flies a 12-sided loop at up to 0.9c, and Kai a square at up to 0.7c, around nearby planets and home again. ${finite(c.w) ? 'At these speeds even 1 g can’t turn sharply, so the corners become wide curves.' : ''}`,
    },
    {
      pov: 'station',
      at: (w) => burnEnds(w, 'ship1')[0].e.t + 3,
      title: 'Speed sets the clock rate',
      text: (c) =>
        `Ava’s clock runs at ${c.rate('ship1')} of Ben’s and Kai’s at ${c.rate('ship2')}: time dilation depends only on speed, not direction. The colours you see do change with direction, though: approaching looks blue, receding red.`,
    },
    {
      pov: 'ship1',
      at: (w) => onClock(w, 'ship1', burnEnds(w, 'ship1')[0].e.t + 3),
      title: 'A frame that keeps turning',
      text: () =>
        'Through Ava’s eyes the universe keeps rearranging itself: distances squash in a new direction and the meaning of “now” shifts as Kestrel’s direction changes.',
    },
    {
      pov: 'station',
      at: (w) => Math.max(arrivalOf(w, 'ship1')!.e.t, arrivalOf(w, 'ship2')!.e.t) + 0.01,
      title: 'Home again',
      text: (c) => `Both are back. Ben is ${c.age('station')}, Kai ${c.age('ship2')} and Ava ${c.age('ship1')}: faster again means younger.`,
    },
  ],
};
