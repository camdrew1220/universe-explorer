// Scatters single stars and clusters over a galaxy, as many in each place as its map has light there. A glow alone
// is smooth, and from the side or up close it looks like fog; with these in it, it is seen to be made of stars.

import { createRandom } from '../imagined/random.js';

const SIDE = 160; // cells of the map along each side are enough: only how crowded a place is comes from it

async function readMap(url, channel) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const picture = await createImageBitmap(await response.blob());
  const pen = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE }).getContext('2d', { willReadFrequently: true });
  pen.drawImage(picture, 0, 0, SIDE, SIDE);
  picture.close();
  const { data } = pen.getImageData(0, 0, SIDE, SIDE);
  return Float32Array.from({ length: SIDE * SIDE }, (_, i) => data[i * 4 + channel] / 255);
}

/**
 * @param bag from makeDots, @param url the map, @param half how far it reaches from the middle, in the recipe's units
 * @param channel 0 to 2: which light to follow, @param power how strongly they crowd where it is bright
 * @param dot `(random, bright, x, y) => { z, color, size, light }`, one star at (x, y); z is up to it
 * @param at the middle of the map, @param seed for the same stars every time
 */
export async function sprinkle(bag, url, { half, channel = 2, power = 2, count, dot, at = [0, 0], seed = 1 }) {
  const map = await readMap(url, channel);
  const upTo = new Float64Array(map.length);
  let sum = 0;
  for (let i = 0; i < map.length; i++) upTo[i] = sum += map[i] ** power;
  const random = createRandom(seed);
  for (let n = 0; n < count; n++) {
    const pick = random() * sum;
    let low = 0, high = map.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (upTo[middle] < pick) low = middle + 1; else high = middle;
    }
    const x = at[0] + (((low % SIDE) + random()) / SIDE * 2 - 1) * half;
    const y = at[1] + (1 - ((Math.floor(low / SIDE) + random()) / SIDE) * 2) * half; // the first row is the top
    const { z, color, size, light } = dot(random, map[low], x, y);
    bag.add([x, y, z], color, size, light, true);
  }
}

/** How far from the plane of a disk a star is, with `thick` the usual distance. */
export const height = (random, thick) => -Math.log(1 - 0.995 * random()) * thick * (random() < 0.5 ? 1 : -1);
/** Most stars are faint, a few are great: 1 to `most`. */
export const greatness = (random, most = 9, steep = 0.6) => Math.min(most, (1 - random()) ** -steep);
/** How many to draw at each quality level. */
export const share = (settings) => ({ low: 0.4, medium: 0.7, high: 1 })[settings.get('quality')] ?? 0.7;
