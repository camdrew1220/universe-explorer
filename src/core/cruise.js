// Cruise: a trip that takes exactly the time you choose. Pure math.
//
// Easing distance directly would leave a planet in a blink and reach the next
// one as a dot that explodes into view. Instead the ship's speed follows how far
// it is from both ends, so nearby worlds grow and shrink at an even pace:
//   progress p = ln((s + a) / (D - s + b)),
// where s is the distance covered, D the whole path, and a and b are the
// distances to the worlds at each end. p is eased from start to finish, and s is
// solved from it, so position depends only on the clock and arrival is exact.
//
// Between stars that would spend most of the trip on nothing: from a planet to a tenth of
// a light-year out, the view hardly changes. So there each stretch of the way is weighed by
// how much there is to see, and the two ends get a fair share of the clock (see `scenery`).
//
// Leaving our galaxy, the sight worth waiting for is the Milky Way itself, shrinking to one glow
// among thousands. That stretch gets extra weight, and so does watching it grow on the way back.

/** Trip lengths on offer, in seconds. */
export const CRUISE_SECONDS = Object.freeze([10, 20, 30, 60]);

// Eased 0 to 1 with no jolt at either end. `slope` lets a trip start already moving.
const ease = (u, slope) => u ** 3 * (10 - 15 * u + 6 * u * u) + slope * (u - 6 * u ** 3 + 8 * u ** 4 - 3 * u ** 5);
const easeRate = (u, slope) => (1 - u) ** 2 * (30 * u * u + slope * (1 + 2 * u - 15 * u * u));
const CLOSEST = 1e-20; // of the whole path: near Earth, from the far side of everything we can see
const MAX_SLOPE = 2; // any more would overshoot and come back
const SAMPLES = 400; // to find the top speed

/** Trips longer than this, a tenth of a light-year, are paced by what there is to see. */
export const BETWEEN_STARS_KM = 1e12;
const STARS_MOVE_KM = 2e12; // from here on, the nearest stars start to drift past
const EMPTY_WEIGHT = 0.28; // of the empty stretch, compared with watching a world
const BLEND = 0.8; // e-folds over which one stretch gives way to the next
const HOME_KM = 4e9; // about as far out as Neptune: the solar system is worth watching all the way
const SOLID_REACH = 200; // times the viewing distance: a world has shrunk to a point
const CLOUD_REACH = 10; // the same for a nebula, which is large to begin with
const LEAVING_SHARE = 0.2; // least share of the trip spent beside the place being left
const ARRIVING_SHARE = 0.36; // and beside the one ahead

const LIGHT_YEAR_KM = 9.4607304725808e12;
/** Where our galaxy goes from filling the view to a glow, and others begin to stream past; and how much that counts. */
const GALAXY_SHRINKS = Object.freeze({ fromKm: 4e4 * LIGHT_YEAR_KM, toKm: [6e6 * LIGHT_YEAR_KM, 5e7 * LIGHT_YEAR_KM], weight: 5.6 });
const GALAXY_LEFT_KM = [6e5 * LIGHT_YEAR_KM, 2.4e6 * LIGHT_YEAR_KM]; // shorter trips never see it, longer ones do

const softplus = (v) => (v > 30 ? v : Math.log1p(Math.exp(v)));
const sigmoid = (v) => 1 / (1 + Math.exp(-v));

/**
 * How much there is to see, against the logarithm of the distance from one end.
 * `sum` is the integral of `weight`, in closed form, so the pace is exact and smooth.
 */
function scenery(scaleKm, reachKm, quietKm, galaxy, wholeKm) {
  const near = Math.log(reachKm);
  const quiet = Math.log(Math.max(reachKm, quietKm));
  const far = Math.max(quiet, Math.log(STARS_MOVE_KM));
  const dip = 1 - EMPTY_WEIGHT;
  const start = Math.log(scaleKm);
  let extra = 0; // added weight beside the place itself
  const [shrinks, gone] = [Math.log(GALAXY_SHRINKS.fromKm), Math.log(Math.min(GALAXY_SHRINKS.toKm[1], Math.max(GALAXY_SHRINKS.toKm[0], wholeKm / 6)))];
  const beside = (at) => at - BLEND * softplus((at - near) / BLEND);
  return {
    start,
    beside: (end) => beside(end) - beside(start),
    boost(value) { extra = value; },
    weight: (at) => 1 - dip * (sigmoid((at - quiet) / BLEND) - sigmoid((at - far) / BLEND)) + extra * sigmoid((near - at) / BLEND)
      + galaxy * (sigmoid((at - shrinks) / BLEND) - sigmoid((at - gone) / BLEND)),
    sum: (at) => at - dip * BLEND * (softplus((at - quiet) / BLEND) - softplus((at - far) / BLEND)) + extra * beside(at)
      + galaxy * BLEND * (softplus((at - shrinks) / BLEND) - softplus((at - gone) / BLEND)),
  };
}

/** The path between stars: progress to distance, and how fast progress runs at any point. */
function starPath(distanceKm, a, b, clouds, home, galaxy) {
  const reach = (scaleKm, cloud) => Math.min(distanceKm / 4 + scaleKm, scaleKm * (cloud ? CLOUD_REACH : SOLID_REACH));
  const [near, far] = GALAXY_LEFT_KM.map(Math.log);
  const beyond = Math.min(1, Math.max(0, (Math.log(distanceKm) - near) / (far - near)));
  const glow = GALAXY_SHRINKS.weight * beyond;
  const shares = [LEAVING_SHARE, ARRIVING_SHARE].map((share) => share * (1 - 0.6 * beyond));
  const leaving = scenery(a, reach(a, clouds.start), home.start ? HOME_KM : 0, galaxy.start ? glow : 0, distanceKm);
  const arriving = scenery(b, reach(b, clouds.end), home.end ? HOME_KM : 0, galaxy.end ? glow : 0, distanceKm);
  const whole = Math.log(distanceKm + a);
  const wholeBack = Math.log(distanceKm + b);
  const progress = (logGone, logLeft) => leaving.sum(logGone) - arriving.sum(logLeft);

  // Give each end its least share of the trip. Raising one shrinks the other, so go around a few times.
  const ends = [[leaving, whole, shares[0], 0], [arriving, wholeBack, shares[1], 0]];
  for (let round = 0; round < 12; round++) {
    for (const end of ends) {
      const [side, edge, share, extra] = end;
      const total = progress(whole, arriving.start) - progress(leaving.start, wholeBack);
      const plain = side.beside(edge);
      const others = total - plain * (1 + extra);
      end[3] = Math.min(6, Math.max(0, (others * share) / (1 - share) / plain - 1));
      side.boost(end[3]);
    }
  }

  const from = progress(leaving.start, wholeBack);
  const span = progress(whole, arriving.start) - from;
  const middle = progress(Math.log(distanceKm / 2 + a), Math.log(distanceKm / 2 + b));
  /** Solves for the logarithm of the distance from the nearer end, so neither end loses precision. */
  function solve(wanted, own, other, ownScale, otherScale, sign) {
    let low = own.start;
    let high = Math.log(distanceKm / 2 + ownScale);
    let at = (low + high) / 2;
    for (let i = 0; i < 60 && high - low > 1e-15 * high; i++) {
      const here = Math.exp(at);
      const across = distanceKm + ownScale + otherScale - here;
      const miss = sign * (sign > 0 ? progress(at, Math.log(across)) : progress(Math.log(across), at)) - sign * wanted;
      if (miss > 0) high = at; else low = at;
      const step = miss / (own.weight(at) + (other.weight(Math.log(across)) * here) / across);
      if (Math.abs(step) < 1e-15 * Math.abs(at)) break;
      at -= step;
      if (!(at > low && at < high)) at = (low + high) / 2;
    }
    return ownScale * Math.expm1(at - own.start);
  }
  return {
    span,
    rateAt: (gone, left) => 1 / (leaving.weight(Math.log(gone + a)) / (gone + a) + arriving.weight(Math.log(left + b)) / (left + b)),
    at(share) {
      const wanted = from + span * share;
      if (wanted < middle) {
        const traveledKm = Math.max(0, solve(wanted, leaving, arriving, a, b, 1));
        return { traveledKm, remainingKm: distanceKm - traveledKm };
      }
      const remainingKm = Math.max(0, solve(wanted, arriving, leaving, b, a, -1));
      return { traveledKm: distanceKm - remainingKm, remainingKm };
    },
  };
}

/** The path between worlds of one star, where every stretch counts the same. */
function worldPath(distanceKm, a, b) {
  const total = distanceKm + a + b;
  const from = Math.log(a / (distanceKm + b));
  const span = Math.log((distanceKm + a) / b) - from;
  return {
    span,
    rateAt: (gone, left) => ((gone + a) * (left + b)) / total,
    at(share) {
      const ratio = Math.exp(from + span * share);
      // Each end is worked out from its own side, so neither loses precision.
      return {
        remainingKm: Math.min(distanceKm, Math.max(0, total / (1 + ratio) - b)),
        traveledKm: Math.min(distanceKm, Math.max(0, total / (1 + 1 / ratio) - a)),
      };
    },
  };
}

/**
 * @param startScaleKm distance to the world being left, @param endScaleKm to the one ahead on arrival
 * @param startKmS speed at the start, for changing plans on the way
 * @param clouds which ends are nebulae, clusters or regions, not solid worlds
 * @param home which ends are in the solar system, where the Sun and planets pass by
 * @param galaxy which ends are in our galaxy, which is worth watching from outside
 */
export function createCruise({ distanceKm, seconds, startScaleKm, endScaleKm, startKmS = 0, clouds = {}, home = {}, galaxy = {} }) {
  const a = Math.max(startScaleKm, distanceKm * CLOSEST, 1e-6);
  const b = Math.max(endScaleKm, distanceKm * CLOSEST, 1e-6);
  const path = distanceKm > BETWEEN_STARS_KM ? starPath(distanceKm, a, b, clouds, home, galaxy) : worldPath(distanceKm, a, b);
  const slope = Math.min(MAX_SLOPE, (startKmS * seconds) / (path.rateAt(0, distanceKm) * path.span) || 0);

  function at(elapsedSeconds) {
    const u = Math.min(1, Math.max(0, elapsedSeconds / seconds));
    if (u === 1) return { traveledKm: distanceKm, remainingKm: 0, speedKmS: 0 };
    const { traveledKm, remainingKm } = path.at(ease(u, slope));
    const speedKmS = (path.rateAt(traveledKm, remainingKm) * path.span * easeRate(u, slope)) / seconds;
    return { traveledKm, remainingKm, speedKmS };
  }

  let topSpeedKmS = 0;
  for (let i = 0; i <= SAMPLES; i++) topSpeedKmS = Math.max(topSpeedKmS, at((seconds * i) / SAMPLES).speedKmS);
  return Object.freeze({ distanceKm, seconds, topSpeedKmS, at });
}
