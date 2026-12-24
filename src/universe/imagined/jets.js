// The twin jets of the Tempest. Two black holes circle each other at the center, 15 light-years apart,
// once in 20,000 years. Each shoots gas out at nearly the speed of light, along an axis that turns with them.
// So the gas that left at the same moment lies on a circle, and all of it together on two winding
// lines: a corkscrew, about 16,000 light-years from turn to turn. 3C 75 shows two such jets winding around each other.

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

/** Adds them as rows of soft dots that overlap. @param bag from `makeDots` */
export function jets(bag) {
  let seed = 75;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  for (const side of [1, -1]) {
    for (const which of [0, 1]) {
      let knot = 1;
      for (let high = 0.05; high < JET.reach;) {
        const size = 0.07 + 0.0085 * high;
        const far = high / JET.reach;
        knot += (random() - 0.5) * 0.6 + (1 - knot) * 0.05;
        const light = 0.62 * Math.max(0.04, knot) * (0.12 + 0.88 * Math.exp(-5 * far)) * (1 - far) * (which ? 1 : 0.8);
        const at = jetAt(which, side, high).map((x) => x + (random() - 0.5) * size * 0.2);
        // White hot at first, then violet and rose, as radio telescopes color them.
        const color = [0.55 + 0.25 * far, 0.68 - 0.4 * far, 1];
        bag.add(at, color, size, light);
        bag.add(at, color, size * 4, light * 0.03); // a sheath around it
        high += size * 0.55;
      }
    }
  }
}
