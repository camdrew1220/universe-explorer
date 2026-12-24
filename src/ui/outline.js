// Where a place can be seen on screen: not always a circle around its center.

import { shadowAngle } from '../galaxy/black-hole/lens.js';
import { KM_PER_LIGHT_YEAR, directionFromGalactic, moveKm } from '../core/frames.js';
import { add, cross, dot, normalize, rotate, scale, vec } from '../core/vec3.js';

const GALACTIC_NORTH = directionFromGalactic(0, 90);
const FORWARD = vec(0, 0, -1);
const AROUND = 32;

/** The box around a flat circle, such as Saturn's rings, or null if part of it is behind the camera. */
export function circleBox(project, position, north, radiusKm) {
  const side = normalize(cross(north, Math.abs(north.z) > 0.9 ? vec(1, 0, 0) : vec(0, 0, 1)));
  const other = cross(north, side);
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < AROUND; i++) {
    const turn = (i / AROUND) * 2 * Math.PI;
    const spot = project(moveKm(position, add(scale(side, Math.cos(turn)), scale(other, Math.sin(turn))), radiusKm));
    if (!spot.inFront) return null;
    [left, right, top, bottom] = [Math.min(left, spot.x), Math.max(right, spot.x), Math.min(top, spot.y), Math.max(bottom, spot.y)];
  }
  return { left, right, top, bottom };
}

/** The smallest box around both, as a middle and half sizes. */
const around = (a, b) => {
  const [left, right] = [Math.min(a.left, b.left), Math.max(a.right, b.right)];
  const [top, bottom] = [Math.min(a.top, b.top), Math.max(a.bottom, b.bottom)];
  return { x: (left + right) / 2, y: (top + bottom) / 2, rx: (right - left) / 2, ry: (bottom - top) / 2 };
};

export function createOutline({ view, atlas, galaxy }) {
  /** What view.project gives, with `x, y` in the middle of what can be seen and `rx, ry` half its width and height in pixels. */
  return function outline(body) {
    const spot = view.project(body.position, body.radiusKm);
    Object.assign(spot, { rx: spot.radiusPx, ry: spot.radiusPx });
    const focal = view.focalPx() / view.size.pixelRatio;
    if (body.kind === 'black-hole') {
      // Bent light makes the dark middle 2.6 times wider than the hole itself.
      const angle = shadowAngle(Math.max(1.02, spot.distanceKm / body.radiusKm));
      spot.radiusPx = spot.rx = spot.ry = angle < 1.5 ? focal * Math.tan(angle) : Infinity;
    } else if (body.solid === false && body.kind !== 'galaxy') {
      const seen = galaxy.extentOf(body);
      if (!seen) {
        spot.rx = spot.ry = body.seenLy ? view.project(body.position, body.seenLy * KM_PER_LIGHT_YEAR).radiusPx : spot.radiusPx;
        return spot;
      }
      const depth = dot(view.relativeKm(seen.position), rotate(view.camera.orientation, FORWARD));
      const { x, y, inFront, onScreen } = view.project(seen.position);
      if (depth > 0) Object.assign(spot, { x, y, inFront, onScreen, rx: (focal * seen.wide) / depth, ry: (focal * seen.high) / depth });
    } else if ((body.kind === 'galaxy' || body.rings?.prominent) && spot.inFront && spot.radiusPx > 5) {
      const isGalaxy = body.kind === 'galaxy';
      const north = isGalaxy ? GALACTIC_NORTH : rotate(atlas.orientationAt(body, 0), vec(0, 1, 0));
      const flat = circleBox((position) => view.project(position), body.position, north, isGalaxy ? body.radiusKm : body.rings.outerKm);
      const r = isGalaxy ? 0 : spot.radiusPx;
      if (flat) Object.assign(spot, around(flat, { left: spot.x - r, right: spot.x + r, top: spot.y - r, bottom: spot.y + r }));
    }
    return spot;
  };
}
