// The Drifter's tentacles, as lines in space. Each starts at the rim of the bell and forks again and again
// on its way down, the way roots do, so they quietly echo the roots of the ship. In real jellyfish galaxies,
// gas blown out of the galaxy trails behind it in strands like these. Pure math, in thousands of light-years.

import { createRandom } from '../../galaxy/nebulae/cloud-stars.js';

export const BELL = Object.freeze({ middle: 285, rim: 106 }); // where its rim is, and how wide
const STEP = 3;

/** All of them sway together, more the farther they trail, so the whole stays calm. */
export function sway(z) {
  const down = Math.max(0, BELL.middle - z) / 690;
  return [62 * down * Math.sin(down * 4.4 + 0.3) + 30 * down * down, 52 * down * Math.sin(down * 3.6 + 2.0)];
}

/** @returns {{ points: number[][], width: number, young: number, arm: boolean }[]} `points` are [x, y, z, share of the way down] */
export function strands(seed = 137) {
  const random = createRandom(seed);
  const all = [];
  const grow = ({ from, length, width, heading, wave, forks, arm, start = 0 }) => {
    const phase = [random() * 6.283, random() * 6.283, random() * 6.283];
    const slow = 95 + 70 * random();
    const points = [];
    const steps = Math.max(4, Math.round(length / STEP));
    let [x, y, z] = from;
    let [hx, hy] = heading;
    const children = Array.from({ length: forks }, () => Math.floor(steps * (0.16 + 0.62 * random()))).sort((a, b) => a - b);
    for (let i = 0; i <= steps; i++) {
      const down = i / steps;
      const deep = start + (1 - start) * down;
      const [sx, sy] = sway(z);
      const bend = wave * Math.min(1, (i * STEP) / 60);
      points.push([
        x + sx + bend * Math.sin((z / slow) * 6.283 + phase[0]) + 0.35 * bend * Math.sin((z / slow) * 15.1 + phase[2]),
        y + sy + bend * Math.cos((z / slow) * 5.4 + phase[1]) + 0.35 * bend * Math.cos((z / slow) * 13.3 + phase[2]), z, deep]);
      while (children[0] === i) {
        children.shift();
        const turn = random() * 6.283;
        const apart = 0.12 + 0.16 * random();
        const left = (steps - i) * STEP;
        const last = points[points.length - 1];
        grow({
          from: [last[0] - sx, last[1] - sy, z], length: left * (0.55 + 0.5 * random()), width: width * 0.62, heading: [hx + apart * Math.cos(turn), hy + apart * Math.sin(turn)],
          wave: wave * 0.8, forks: Math.max(0, forks - 1 - Math.floor(random() * 2)), arm, start: deep,
        });
      }
      x += hx * STEP;
      y += hy * STEP;
      // They spread at first, then the wind draws them straight.
      hx *= 0.985;
      hy *= 0.985;
      z -= STEP;
    }
    all.push({ points, width, arm, young: random() });
  };
  const COUNT = 21;
  for (let n = 0; n < COUNT; n++) {
    const angle = ((n + 0.5 * (random() - 0.5)) / COUNT) * 2 * Math.PI;
    const wide = BELL.rim * (0.985 + 0.02 * random());
    const out = 0.02 + 0.10 * random();
    grow({
      from: [wide * Math.cos(angle), wide * Math.sin(angle), BELL.middle - 6], length: 260 + 420 * random() ** 0.7, width: 1.0 + 0.9 * random(),
      heading: [(out - 0.13) * Math.cos(angle), (out - 0.13) * Math.sin(angle)], wave: 4 + 6 * random(), forks: 2 + Math.floor(random() * 2), arm: false,
    });
  }
  // The soft arms in the middle, each a braid of many threads.
  const ARMS = 5;
  for (let n = 0; n < ARMS; n++) {
    const angle = ((n + 0.3 * random()) / ARMS) * 2 * Math.PI;
    const length = 250 + 130 * random();
    for (let k = 0; k < 7; k++) {
      grow({
        from: [7 * Math.cos(angle) + 5 * (random() - 0.5), 7 * Math.sin(angle) + 5 * (random() - 0.5), BELL.middle + 40], length: length * (0.7 + 0.4 * random()), width: 1.6 + 1.4 * random(),
        heading: [0.16 * Math.cos(angle + 0.5), 0.16 * Math.sin(angle + 0.5)], wave: 5 + 4 * random(), forks: 1, arm: true,
      });
    }
  }
  return all;
}
