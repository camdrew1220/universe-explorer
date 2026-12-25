// Single bright things at their measured places in a galaxy: young clusters, clouds of glowing gas,
// or real stars. Files are made by tools/galaxies/bake-maps.py.
//
// Ten bytes each: x, y, z as shares of `span` (16 bits, signed), then light, size, color and pinkness.

import { makeDots } from '../island.js';

const BYTES = 10;
const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
const BLUE = [0.50, 0.70, 1.0];
const WHITE = [1.0, 0.95, 0.88];
const RED = [1.0, 0.46, 0.20];
const PINK = [1.0, 0.24, 0.36];

/**
 * @param url of the file, @param span what a full share means, in the recipe's units
 * @param bag from makeDots, to add them to
 */
export async function loadKnots(url, span, { bag = makeDots(), light = 1, size = 1 } = {}) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const data = new DataView(await response.arrayBuffer());
  for (let at = 0; at < data.byteLength; at += BYTES) {
    const place = [0, 2, 4].map((k) => (data.getInt16(at + k, true) / 32767) * span);
    const heat = data.getUint8(at + 8) / 255;
    const own = heat < 0.5 ? mix(BLUE, WHITE, heat * 2) : mix(WHITE, RED, heat * 2 - 1);
    const pink = data.getUint8(at + 9) / 255;
    // From close by a star stays a point and only a cloud of gas grows.
    bag.add(place, mix(own, PINK, pink), size * 10 ** (data.getUint8(at + 7) / 63.75 - 3), light * 10 ** (data.getUint8(at + 6) / 85 - 2), pink < 0.4);
  }
  return bag;
}
