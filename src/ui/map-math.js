// Where things go on the galaxy map, and how bright each spot of it is. Pure.
//
// The map looks down from the galaxy's north. The center of the galaxy is above the Sun on
// it, as on most published maps, and the galaxy turns clockwise.

import { SHAPE, toModel } from '../galaxy/milky-way/model.js';

/** Views of the map, widest first: light-years from the middle to the edge. */
export const MAP_VIEWS = Object.freeze([
  { halfLy: 62000, name: 'The whole galaxy' },
  { halfLy: 9000, name: 'Our part of the galaxy' },
  { halfLy: 1500, name: 'The neighborhood' },
  { halfLy: 45, name: 'The nearest stars' },
]);

/** A position on the flat map, in light-years from the galactic center: { x to the right, y down }. */
export function onMap(position) {
  const [towardSun, along, above] = toModel(position);
  return { x: -along, y: towardSun, above };
}

/** The middle of the map: the galactic center in the widest view, sliding to the ship as it closes in. */
export function mapMiddle(ship, halfLy) {
  const [widest, next] = MAP_VIEWS.map((view) => Math.log(view.halfLy));
  const share = Math.min(1, Math.max(0, (Math.log(halfLy) - next) / (widest - next)));
  return { x: ship.x * (1 - share), y: ship.y * (1 - share) };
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
