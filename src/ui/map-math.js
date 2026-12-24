// Where things go on the map, and how bright each spot of it is. Pure.
//
// The map looks down from our galaxy's north, whatever it shows. The center of the galaxy is above the Sun on
// it, as on most published maps, and the galaxy turns clockwise.

import { SHAPE, toModel } from '../galaxy/milky-way/model.js';

/**
 * Views of the map, widest first: light-years from the middle to the edge. Those that are `vast`
 * show the measured galaxies instead of the Milky Way painted from its model.
 */
export const MAP_VIEWS = Object.freeze([
  { halfLy: 5.4e10, name: 'All we can see', vast: true, label: 'modeled' },
  { halfLy: 1.35e10, name: 'Past the maps', vast: true, label: 'real' },
  { halfLy: 6e8, name: 'Threads and voids', vast: true, label: 'real' },
  { halfLy: 9e7, name: 'Galaxies near ours', vast: true, label: 'real' },
  { halfLy: 3.6e6, name: 'The nearest galaxies', vast: true, label: 'real' },
  { halfLy: 62000, name: 'The whole galaxy', label: 'modeled' },
  { halfLy: 9000, name: 'Our part of the galaxy', label: 'modeled' },
  { halfLy: 1500, name: 'The neighborhood', label: 'modeled' },
  { halfLy: 45, name: 'The nearest stars', label: 'modeled' },
]);
export const WHOLE_GALAXY = MAP_VIEWS.findIndex(({ vast }) => !vast);
const KEPT_IN = 0.72; // of the way to the edge: a ship farther out than this pulls the map along

/** The closest view that shows both the ship and our galaxy, for when the map opens. */
export function viewFor(ship) {
  const out = Math.hypot(ship.x, ship.y, ship.above ?? 0);
  for (let i = WHOLE_GALAXY; i > 0; i--) if (out < MAP_VIEWS[i].halfLy * 0.9) return i;
  return 0;
}

/** A position on the flat map, in light-years from the galactic center: { x to the right, y down }. */
export function onMap(position) {
  const [towardSun, along, above] = toModel(position);
  return { x: -along, y: towardSun, above };
}

/**
 * The middle of the map: our galaxy's center in wide views, moved only as far as it takes to keep the
 * ship on the map, and sliding to the ship as the map closes in on the stars.
 */
export function mapMiddle(ship, halfLy) {
  const [widest, next] = [MAP_VIEWS[WHOLE_GALAXY], MAP_VIEWS[WHOLE_GALAXY + 1]].map((view) => Math.log(view.halfLy));
  const share = Math.min(1, Math.max(0, (Math.log(halfLy) - next) / (widest - next)));
  const pull = Math.max(0, 1 - (KEPT_IN * halfLy) / Math.max(Math.hypot(ship.x, ship.y), 1e-9)) * share + 1 - share;
  return { x: ship.x * pull, y: ship.y * pull };
}

/** "5,000 ly", "20 million ly": a round number of light-years for a ring on the map. */
export function shortLy(ly) {
  const [size, name] = [[1e9, ' billion'], [1e6, ' million'], [1, '']].find(([size]) => ly >= size);
  return `${(ly / size).toLocaleString('en-US')}${name} ly`;
}

/** Pixels for a map position. `inside` is false beyond the edge, where it is moved to the edge. */
export function toPixels(point, middle, halfLy, size, margin = 8) {
  const x = size / 2 + ((point.x - middle.x) / halfLy) * (size / 2);
  const y = size / 2 + ((point.y - middle.y) / halfLy) * (size / 2);
  const far = Math.max(Math.abs(x - size / 2), Math.abs(y - size / 2)) / (size / 2 - margin);
  if (far <= 1) return { x, y, inside: true };
  return { x: size / 2 + (x - size / 2) / far, y: size / 2 + (y - size / 2) / far, inside: false };
}

const smoothstep = (value, from, to) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const PITCH = Math.tan((SHAPE.pitchDegrees * Math.PI) / 180);
const BAR = (SHAPE.barDegrees * Math.PI) / 180;

/** Light of the disk at a spot, from the same arms and bar as the 3D model. @returns {{arms, disk, bulge}} each 0 to 1 */
export function mapLight(x, y) {
  const towardSun = y;
  const along = -x;
  const radius = Math.hypot(x, y);
  const phase = Math.atan2(along, towardSun) + Math.log((radius + 1) / SHAPE.armRadius) / PITCH;
  const two = 0.5 + 0.5 * Math.cos(2 * phase);
  const four = 0.5 + 0.5 * Math.cos(4 * phase);
  const edge = 1 - smoothstep(radius, SHAPE.edge * 0.72, SHAPE.edge);
  const arms = Math.max(two ** 3, 0.6 * four ** 2.6) * smoothstep(radius, 5000, 11000) * edge;
  const alongBar = towardSun * Math.cos(BAR) + along * Math.sin(BAR);
  const acrossBar = along * Math.cos(BAR) - towardSun * Math.sin(BAR);
  const bar = Math.exp(-((alongBar / (SHAPE.barLength * 0.62)) ** 2) - (acrossBar / 3200) ** 2);
  return {
    arms, disk: Math.exp(-radius / (SHAPE.diskScale * 1.6)) * edge,
    bulge: Math.min(1, 0.75 * bar + 0.8 * Math.exp(-((radius / 4200) ** 2))),
  };
}

/**
 * Lights up the measured galaxies on a square chart around home, seen from above: a slice as thick as
 * `depth` of its width, or the web of galaxies would drown in what lies above and below it.
 * @param herds columns `x, y, z, magnitude, redness` in megaparsecs, as in src/universe/catalog.js
 * @param axes the map's right, down and up in the app's axes
 * @returns {{light: Float32Array, warmth: Float32Array}} one number for each of `size` x `size` pixels
 */
export function chartGalaxies(herds, axes, halfMpc, size, depth = 0.22) {
  const light = new Float32Array(size * size);
  const warmth = new Float32Array(size * size);
  const [right, down, up] = axes.map(({ x, y, z }) => [x, y, z]);
  const scale = size / 2 / halfMpc;
  for (const { count, x, y, z, magnitude, redness } of herds) {
    for (let i = 0; i < count; i++) {
      if (Math.abs(x[i] * up[0] + y[i] * up[1] + z[i] * up[2]) > halfMpc * depth) continue;
      const column = Math.floor(size / 2 + (x[i] * right[0] + y[i] * right[1] + z[i] * right[2]) * scale);
      const row = Math.floor(size / 2 + (x[i] * down[0] + y[i] * down[1] + z[i] * down[2]) * scale);
      if (column < 0 || row < 0 || column >= size || row >= size) continue;
      const share = 10 ** (-0.16 * (magnitude[i] + 21)); // the bright ones a little stronger
      light[row * size + column] += share;
      warmth[row * size + column] += (share * redness[i]) / 255;
    }
  }
  return { light, warmth };
}
