// The threads between the galaxies, as a river system. Pure, so Node can test it.
//
// Galaxies form where gas flows together along threads, and the threads are still there, almost
// too thin to glow. The Modeled web in assets/universe/web.bin only holds the galaxies. So each one is
// joined here to the nearest one brighter than itself: small streams run into larger ones, every
// stream carries all that joined it before, and the largest meet where clusters of galaxies are.
// The block repeats, just as the web does.

import { WEB_BLOCK_MPC as BLOCK_MPC, luck } from '../../universe/catalog.js';

const CELL_MPC = 10; // to find neighbors
const CELLS = BLOCK_MPC / CELL_MPC;
const LONGEST_MPC = 17; // nothing joins galaxies farther apart than this
const SMALLEST = 2; // galaxies upstream: a thread with fewer is too thin to see

/** The nearest way around a block that repeats. */
const short = (gap) => gap - BLOCK_MPC * Math.round(gap / BLOCK_MPC);
const inside = (n, side) => ((n % side) + side) % side;

/** For each galaxy, the nearest one that is brighter, or -1. @param bright larger is brighter */
export function* joinUp({ count, x, y, z, bright }, slice = 1500) {
  const starts = new Uint32Array(CELLS ** 3 + 1);
  const cellOf = (i) => (Math.floor(z[i] / CELL_MPC) * CELLS + Math.floor(y[i] / CELL_MPC)) * CELLS + Math.floor(x[i] / CELL_MPC);
  for (let i = 0; i < count; i++) starts[cellOf(i) + 1] += 1;
  for (let c = 0; c < CELLS ** 3; c++) starts[c + 1] += starts[c];
  const next = starts.slice();
  const order = new Uint32Array(count);
  for (let i = 0; i < count; i++) order[next[cellOf(i)]++] = i;
  yield;
  const joined = new Int32Array(count).fill(-1);
  const reach = Math.ceil(LONGEST_MPC / CELL_MPC);
  for (let i = 0; i < count; i++) {
    let best = LONGEST_MPC ** 2;
    const [cx, cy, cz] = [x, y, z].map((list) => Math.floor(list[i] / CELL_MPC));
    // From the middle cell outward, so most of the far ones are never looked at.
    for (let ring = 0; ring <= reach; ring++) {
      if (((ring - 1) * CELL_MPC) ** 2 > best) break;
      for (let c = -ring; c <= ring; c++) for (let b = -ring; b <= ring; b++) for (let a = -ring; a <= ring; a++) {
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== ring) continue;
        const cell = (inside(cz + c, CELLS) * CELLS + inside(cy + b, CELLS)) * CELLS + inside(cx + a, CELLS);
        for (let k = starts[cell]; k < starts[cell + 1]; k++) {
          const j = order[k];
          if (bright[j] < bright[i] || (bright[j] === bright[i] && j <= i)) continue;
          const far = short(x[j] - x[i]) ** 2 + short(y[j] - y[i]) ** 2 + short(z[j] - z[i]) ** 2;
          if (far < best) { best = far; joined[i] = j; }
        }
      }
    }
    if (i % slice === slice - 1) yield;
  }
  return joined;
}

/** Numbers for each thread: where it starts and what it carries, where it ends and what the next one carries (0 for none), the way it runs on from there and luck. */
export const COLUMNS = 12;

/**
 * Every thread of the block, in megaparsecs. It may start on one side and end past the other.
 * @param web columns `x, y, z` in megaparsecs, `bright` (0 to 255)
 * @returns a generator that returns a Float32Array, `COLUMNS` numbers for each thread
 */
export function* findThreads(web, slice = 1500) {
  const joined = yield* joinUp(web, slice);
  const { count, x, y, z, bright } = web;
  // From the faintest up, each hands on what it carries.
  const carried = new Float32Array(count).fill(1);
  const byBrightness = Uint32Array.from({ length: count }, (_, i) => bright[i] * count + i).sort().map((key) => key % count);
  yield;
  for (const i of byBrightness) if (joined[i] >= 0) carried[joined[i]] += carried[i];
  yield;
  const found = [];
  for (let i = 0; i < count; i++) {
    if (i % (slice * 8) === 0) yield;
    const j = joined[i];
    if (j < 0 || carried[i] < SMALLEST) continue;
    const way = [short(x[j] - x[i]), short(y[j] - y[i]), short(z[j] - z[i])];
    const k = joined[j];
    const on = k < 0 ? way : [short(x[k] - x[j]), short(y[k] - y[j]), short(z[k] - z[j])];
    const share = Math.hypot(...way) / (Math.hypot(...on) || 1);
    found.push(x[i], y[i], z[i], carried[i], x[i] + way[0], y[i] + way[1], z[i] + way[2], k < 0 ? 0 : carried[j], on[0] * share, on[1] * share, on[2] * share, luck(i, 61));
  }
  return new Float32Array(found);
}

/** The largest of them, with at least `least` galaxies upstream, for drawing in every frame. */
export function largestThreads(threads, least) {
  const kept = [];
  for (let at = 0; at < threads.length; at += COLUMNS) if (threads[at + 3] >= least) kept.push(threads.subarray(at, at + COLUMNS));
  const all = new Float32Array(kept.length * COLUMNS);
  kept.forEach((one, i) => all.set(one, i * COLUMNS));
  return all;
}

/**
 * Those that can be seen from `eye`, in all copies of the block, measured from the eye.
 * @param reach `[nearest, farthest]` start of a thread
 */
export function* threadsAround(threads, eye, [nearest, farthest], slice = 3000) {
  const copies = Math.ceil(farthest / BLOCK_MPC + 0.5);
  let all = new Float32Array(threads.length * 2);
  let count = 0;
  for (let at = 0; at < threads.length; at += COLUMNS) {
    if (at % (slice * COLUMNS) === 0) yield;
    const from = [0, 1, 2].map((k) => short(threads[at + k] - eye[k]));
    for (let c = -copies; c <= copies; c++) for (let b = -copies; b <= copies; b++) for (let a = -copies; a <= copies; a++) {
      const start = [from[0] + a * BLOCK_MPC, from[1] + b * BLOCK_MPC, from[2] + c * BLOCK_MPC];
      const far = Math.hypot(...start);
      if (far < nearest || far > farthest) continue;
      if (count + COLUMNS > all.length) {
        const larger = new Float32Array(all.length * 2);
        larger.set(all);
        all = larger;
      }
      for (let k = 0; k < COLUMNS; k++) all[count + k] = threads[at + k];
      for (let k = 0; k < 3; k++) {
        all[count + 4 + k] += start[k] - all[count + k];
        all[count + k] = start[k];
      }
      count += COLUMNS;
    }
  }
  return all.subarray(0, count);
}
