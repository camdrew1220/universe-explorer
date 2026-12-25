// The twin jets of the Tempest. Two black holes circle each other at the center, 15 light-years apart,
// once in 20,000 years. Each shoots gas out at nearly the speed of light, along an axis that turns with them.
// So the gas that left at the same moment lies on a circle, and all of it together on two winding
// lines: a corkscrew, about 16,000 light-years from turn to turn. 3C 75 shows two such jets winding around each other.

import { createRandom } from './random.js';

export const JET = Object.freeze({
  pitch: 16, // thousand light-years
  reach: 128,
  open: 0.105, // how fast the corkscrew widens
});

/** Where the gas of one jet is, `high` thousand light-years out. @param which 0 or 1, @param side 1 above and -1 below */
export function jetAt(which, side, high) {
  const wide = JET.open * high * (1 + 0.004 * high);
  const turn = (2 * Math.PI * high) / (JET.pitch * (1 + 0.0035 * high)) + which * Math.PI;
  return [wide * Math.cos(turn), side * wide * Math.sin(turn), side * high];
}

/** The galaxies' thin gas streams past and bends the jets, more and more, and shakes them on the way. */
const bent = ([x, y, z], high) => {
  const far = high / JET.reach;
  return [x + 34 * far ** 2 + 3.4 * far * Math.sin(high * 0.083), y - 15 * far ** 2 + 3.0 * far * Math.sin(high * 0.061 + 1.3), z];
};

/**
 * Adds them as rows of soft dots that overlap. Close in, each jet is a bright, narrow line. Farther out it mixes with the thin
 * gas around it: it frays into threads, slows down, and ends in a wide, faint cloud, as the jets of real radio galaxies do.
 * @param bag from `makeDots`
 */
export function jets(bag) {
  const random = createRandom(75);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  for (const side of [1, -1]) {
    for (const which of [0, 1]) {
      const near = 0.8 * (which ? 1 : 0.8) * (side > 0 ? 1 : 0.8);
      const color = (far) => [0.55 + 0.33 * far, 0.68 - 0.42 * far, 1 - 0.12 * far]; // white hot at first, then violet and rose
      // The spine
      let knot = 1;
      for (let high = 0.05; high < JET.reach;) {
        const far = high / JET.reach;
        const size = 0.07 + 0.0085 * high + 0.9 * far ** 2;
        knot = Math.max(0.03, knot + (random() - 0.5) * 0.75 + (1 - knot) * 0.05);
        const light = 0.95 * knot * near * (0.002 * (1 - far) + Math.exp(-((far / 0.15) ** 2)));
        const at = bent(jetAt(which, side, high), high).map((x) => x + bell() * size * 0.12);
        bag.add(at, color(far), size, light);
        bag.add(at, color(far), size * 5, light * 0.035); // a sheath around it
        high += size * 0.55;
      }
      // The threads it frays into: each leaves the spine at its own height and drifts away from it.
      for (let n = 0; n < 34; n++) {
        const start = JET.reach * (0.04 + 0.5 * random());
        const end = Math.min(JET.reach * 1.12, start + JET.reach * (0.15 + 0.45 * random()));
        const drift = [bell(), bell(), bell() * 0.5], phase = 6.28 * random(), rich = 0.25 + random() ** 2, late = 0.42 * random();
        let clot = 1;
        for (let high = start; high < end;) {
          const far = Math.min(1, high / JET.reach), t = (high - start) / (end - start);
          const size = 0.16 + 0.5 * far * (0.6 + 0.8 * random());
          clot = Math.max(0, clot + (random() - 0.5) * 0.9 + (1 - clot) * 0.1);
          const away = 0.4 + 8.5 * t ** 1.4 * (0.35 + far);
          // Slower threads fall behind in the winding, so that farther out nothing is left of the corkscrew.
          const lag = high * (1 - late * far);
          const at = bent(jetAt(which, side, lag), high).map((x, k) => (k === 2 ? side * high : x)).map((x, k) => x + drift[k] * away * 0.55 + Math.sin(high * 0.33 + phase + k * 2) * away * 0.16);
          bag.add(at, color(far), size, 0.10 * near * rich * clot * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8 * (1 - 0.6 * far));
          high += size * 0.9;
        }
      }
    }
    // And the cloud at the end, where all of it piles up.
    for (let n = 0; n < 420; n++) {
      const out = Math.abs(bell()), turn = 6.283 * random();
      const high = JET.reach * (0.86 + 0.13 * bell());
      const wide = 14 * out * (0.7 + 0.5 * random());
      bag.add(bent([wide * Math.cos(turn), wide * Math.sin(turn), side * (high - 0.5 * wide)], high), [0.78, 0.30, 0.86], 1 + 2.6 * random() ** 2, 0.008 * random() * (side > 0 ? 1 : 0.7));
    }
  }
}
