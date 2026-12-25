// The telescope: while its key is held, the lens closes in on whatever is in the middle of the
// screen. A place to visit is centered and framed; anywhere else it simply looks deeper.
//
// The camera itself goes nowhere: it only rises a few meters, so the ship is out of the way.
// Size on screen is all that changes, as in a real telescope.

import { directionTo } from '../core/atlas.js';
import { distanceKm } from '../core/frames.js';
import { add, dot, quatFromAxisAngle, quatMultiply, quatNormalize, rotate, scale, vec } from '../core/vec3.js';
import { holdDirection } from './cameras.js';
import { FORWARD, approach, turnBetween, turnBy } from './handling.js';

export const MOST_POWER = 5000; // stronger, and even double precision would begin to shake
const LEAST_POWER = 2.5;
const OPEN_POWER = 12; // on an empty stretch of sky
const POINT_POWER = 30; // on a star, which stays a point through any telescope
const POINT_SHARE = 0.004; // of the picture's height: smaller than this at full power is a point
const FILL = 0.62; // how much of the picture's height a place takes up
const CLOUD_CORE = 0.78; // of a cloud's radius: past this it is mostly thin haze
const CATCH = 0.2; // of half the height: a place this close to the middle is meant
const CATCH_AGAIN = 0.1; // once the lens has closed in, aim more carefully
const HIDDEN = 0.98; // of a world's radius: what lies this far behind its edge can't be seen
const ZOOM_RATE = 2.3; // e-folds a second, at most
const ZOOM_GAIN = 2.2;
const ZOOM_EASE = 0.11; // seconds, short enough never to swing past the goal
const AIM_EASE = 0.2;
const STEER_RATE = 0.7; // half heights a second, with the arrow keys
const ADAPTED_AT = 2.5; // e-folds by which the eye is used to the light of a distant world
const RISEN_AT = 1.1; // e-folds by which the camera has risen clear of the ship

const smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** How large a place looks, as an angle from its middle to its edge. */
export const seenRadius = (radiusKm, km) => (km > radiusKm ? Math.asin(radiusKm / km) : Math.PI / 2);

/**
 * The place meant by someone looking along `forward`, or null. Pure.
 * @param sights `[{ id, direction, radius, km, solid, host }]`, angles in radians. `host` is what it belongs to
 * @param half the angle from the middle of the picture to its upper edge
 */
export function pickSight(sights, forward, half, reach = CATCH) {
  const off = ({ direction }) => Math.acos(Math.min(1, dot(forward, direction)));
  const seen = sights.map((sight) => ({ sight, away: off(sight) })).filter(({ sight, away }) => away - Math.min(sight.radius, half) < reach * half
    && !sights.some((other) => other.solid && other.km < sight.km && other.id !== sight.id
      && Math.acos(Math.min(1, dot(other.direction, sight.direction))) < other.radius * HIDDEN));
  let best = null;
  for (const { sight, away } of seen) {
    // A moon or planet too close beside its host to tell apart is the host.
    const host = seen.find((other) => other.sight.id === sight.host);
    if (host && Math.acos(Math.min(1, dot(host.sight.direction, sight.direction))) < Math.max(0.05 * half, host.sight.radius)) continue;
    // The nearest to the middle, though something with a size wins over a mere point beside it.
    const score = away / half - 0.05 * Math.min(1, (sight.radius / half) * 40);
    if (!best || score < best.score) best = { id: sight.id, score };
  }
  return best?.id ?? null;
}

/** How strong a lens frames something of this size. @param tanHalf of half the usual lens */
export function framingPower(radius, tanHalf) {
  if (radius >= Math.PI / 2) return LEAST_POWER;
  const ideal = (FILL * tanHalf) / Math.tan(radius);
  if (FILL * (MOST_POWER / ideal) < POINT_SHARE) return POINT_POWER;
  return Math.min(MOST_POWER, Math.max(LEAST_POWER, ideal));
}

export function createTelescope({ atlas, view }) {
  let on = false;
  let aim = null; // the orientation of the view
  let placeId = null;
  let zoom = 0; // natural logarithm of the power
  let pace = 0;
  let extra = 0; // added with the wheel
  let lens = OPEN_POWER;
  let looking = false; // a drag or a steering key is moving the view
  let leftover = null;
  let sunKm = null; // a world far from the Sun is dim, so the eye behind the lens gets used to the light there
  let tanHalf = Math.tan((25 * Math.PI) / 180);

  const half = () => Math.atan(tanHalf / Math.exp(zoom));
  const position = () => view.cameraPosition();

  /** Everything there is to see from here: near home its worlds, and always what lies beyond. */
  function sights() {
    const from = position();
    const isAway = atlas.lyFromHome(from) > 0.05;
    const list = [];
    for (const place of [...(isAway ? [atlas.get('sun')] : atlas.system.bodies), ...atlas.places]) {
      if (place.galactic && (!place.drawn || place.secret)) continue;
      const km = distanceKm(from, place.position);
      if (!place.solid && place.galactic && km < place.radiusKm) continue; // inside it
      list.push({ id: place.id, km, solid: !place.galactic || place.solid, cloud: place.group === 'nebulae' || place.kind === 'region', host: place.parent ?? place.galaxy?.within ?? null, direction: directionTo(from, place.position), radius: seenRadius(place.rings?.prominent ? place.rings.outerKm : place.radiusKm, km) });
    }
    return list;
  }

  function find(reach) {
    const list = sights();
    placeId = pickSight(list, rotate(aim, FORWARD), half(), reach);
    const sight = list.find(({ id }) => id === placeId);
    extra = 0;
    lens = sight ? framingPower(sight.radius * (sight.cloud ? CLOUD_CORE : 1), tanHalf) : Math.max(OPEN_POWER, looking ? Math.exp(zoom) : 0);
  }

  return {
    get isOn() { return on; },
    /** For everyone else: null while it is put away. See CLAUDE.md. */
    get state() { return on || zoom > 0.01 ? { placeId: on ? placeId : null, power: Math.exp(zoom), isOn: on, sunKm } : null; },
    set(next) {
      if (next === on) return;
      on = next;
      looking = false;
      if (!on) return;
      aim = { ...view.camera.orientation };
      find(CATCH);
    },
    /**
     * Mouse and arrow keys while it is on: what is under the pointer follows it.
     * @param axes from controls.js, @param pixels moved by the pointer
     */
    steer(axes, dt) {
      if (!on) return;
      const perPixel = (2 * tanHalf) / Math.exp(zoom) / view.size.height;
      const step = STEER_RATE * half() * dt;
      const yaw = Math.atan(axes.pixelsX * perPixel) + axes.yaw * step;
      const pitch = Math.atan(axes.pixelsY * perPixel) + axes.pitch * step;
      if (axes.wheel) extra = Math.min(Math.log(MOST_POWER / lens), Math.max(Math.log(1.2 / lens), extra - axes.wheel * 0.002));
      if (yaw || pitch) {
        looking = true;
        placeId = null;
        lens = Math.exp(zoom);
        extra = 0;
        aim = quatNormalize(quatMultiply(aim, quatMultiply(quatFromAxisAngle(vec(0, 1, 0), yaw), quatFromAxisAngle(vec(1, 0, 0), pitch))));
      } else if (looking && !axes.dragging) {
        const power = Math.exp(zoom);
        find(CATCH_AGAIN);
        looking = false;
        if (!placeId) lens = Math.max(LEAST_POWER, power);
      }
    },
    /** The camera for this frame. @param usual what the view would be without the telescope, @param clearM how far to rise above the ship, in meters */
    apply(dt, usual, clearM) {
      tanHalf = Math.tan((usual.fov * Math.PI) / 360);
      if (!on && zoom === 0) return usual;
      const goal = on ? Math.min(Math.log(MOST_POWER), Math.max(0, Math.log(lens) + extra)) : 0;
      // Zooming out is quicker the stronger the lens, so it never feels like waiting.
      const fastest = on ? ZOOM_RATE : Math.max(ZOOM_RATE, zoom * 1.6);
      pace += (Math.max(-fastest, Math.min(fastest, (goal - zoom) * ZOOM_GAIN)) - pace) * approach(dt, ZOOM_EASE);
      zoom = Math.max(0, zoom + pace * dt);
      if (Math.abs(goal - zoom) < 0.0005 && Math.abs(pace) < 0.01) { zoom = goal; pace = 0; }
      if (on && placeId && !looking) {
        const wanted = directionTo(position(), atlas.get(placeId).position);
        if (framesIt()) {
          const locked = holdDirection(aim, wanted, rotate(aim, vec(0, 1, 0)), 0);
          aim = turnBy(aim, scale(turnBetween(aim, locked), dt > 1 ? 1 : approach(dt, AIM_EASE)));
        }
      }
      let orientation = aim;
      if (!on) {
        // Back to the usual view as the lens opens.
        leftover ??= zoom;
        orientation = turnBy(usual.orientation, scale(turnBetween(usual.orientation, aim), smooth(zoom / Math.max(leftover, 0.4))));
        if (zoom < 0.002) { zoom = 0; pace = 0; leftover = null; aim = null; sunKm = null; return usual; }
      } else leftover = null;
      const world = placeId && atlas.get(placeId);
      if (world && !world.galactic && world.kind !== 'star') {
        const [here, there] = [position(), world.position].map((at) => Math.log(distanceKm(at, atlas.get('sun').position)));
        sunKm = Math.exp(here + (there - here) * smooth(zoom / ADAPTED_AT));
      } else sunKm = null;
      const risen = smooth(zoom / RISEN_AT);
      return {
        offset: add(usual.offset, scale(rotate(orientation, vec(0, 1, 0)), clearM * 0.001 * risen)),
        orientation, fov: (2 * Math.atan(tanHalf / Math.exp(zoom)) * 180) / Math.PI,
      };
    },
  };

  /** Beside a world that already fills the view, look closer at the spot in the middle instead of its center. */
  function framesIt() {
    const place = atlas.get(placeId);
    return (FILL * tanHalf) / Math.tan(seenRadius(place.radiusKm, distanceKm(position(), place.position))) > 1.4;
  }
}
