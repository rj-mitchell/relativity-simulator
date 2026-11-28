import { tauWhenSeen } from '../physics/view';
import { placesFor } from './places';
import {
  OBSERVERS,
  type Maneuver,
  type Meeting,
  type ObserverId,
  type World,
  maneuverLabel,
  meetingLabel,
} from '../physics/world';

export type MarkerKind = 'own' | 'meeting' | 'seen';

export interface Marker {
  tau: number;
  kind: MarkerKind;
  label: string;
  color: string;
  meeting?: Meeting;
  maneuver?: Maneuver;
}

const cache = new WeakMap<World, Map<ObserverId, Marker[]>>();

/** Notable moments on the POV's own clock: its manoeuvres, its meetings, and when it sees others' events. */
export function markersFor(world: World, pov: ObserverId): Marker[] {
  let byPov = cache.get(world);
  if (!byPov) {
    byPov = new Map();
    cache.set(world, byPov);
  }
  const hit = byPov.get(pov);
  if (hit) return hit;

  const out: Marker[] = [];
  // name the planet a manoeuvre happens at, where there is one
  const places = placesFor(world.plans);
  const named = (label: string, m: Maneuver) => {
    const pl = places.find((p) => Math.hypot(p.pos.x - m.e.x, p.pos.y - m.e.y) < 1.6);
    return pl ? label.replace(/waypoint \d+/, pl.name) : label;
  };
  for (const m of world.maneuvers) {
    if (m.minor) continue;
    if (m.observer === pov) {
      out.push({ tau: m.tau, kind: 'own', label: named(maneuverLabel(m, true), m), color: OBSERVERS[pov].color, maneuver: m });
    } else {
      out.push({
        tau: tauWhenSeen(world, pov, m.e),
        kind: 'seen',
        label: `You see: ${named(maneuverLabel(m), m)}`,
        color: OBSERVERS[m.observer].color,
        maneuver: m,
      });
    }
  }
  for (const m of world.meetings) {
    if (m.initial) continue;
    if (m.participants.includes(pov)) {
      out.push({ tau: m.taus[pov]!, kind: 'meeting', label: meetingLabel(m), color: '#ffffff', meeting: m });
    } else {
      out.push({ tau: tauWhenSeen(world, pov, m.e), kind: 'seen', label: `You see: ${meetingLabel(m)}`, color: '#e2e8f0', meeting: m });
    }
  }
  out.sort((a, b) => a.tau - b.tau);
  byPov.set(pov, out);
  return out;
}
