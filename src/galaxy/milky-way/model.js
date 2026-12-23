// The shape of the Milky Way: one description, in JavaScript for tests and in GLSL for
// drawing. Everything here is Modeled, from measurements made inside the galaxy.
//
// Model axes, in light-years from the galactic center: x toward the Sun, y toward galactic
// longitude 90 degrees (the way the disk turns), z toward the galactic north pole.
// They are left-handed, so that angles grow the way the galaxy turns.

import { SUN_TO_GALACTIC_CENTER_LY, directionFromGalactic, toFrame } from '../../core/frames.js';
import { dot } from '../../core/vec3.js';

export const SUN_RADIUS_LY = SUN_TO_GALACTIC_CENTER_LY;
/** Unit vectors of the model axes, in the app's axes. */
export const MODEL_AXES = Object.freeze([directionFromGalactic(180, 0), directionFromGalactic(90, 0), directionFromGalactic(0, 90)]);

/** Any position in model axes: [x, y, z] in light-years. */
export function toModel(position) {
  const point = toFrame(position, 'galaxy');
  return MODEL_AXES.map((axis) => dot(axis, point));
}

export const SHAPE = Object.freeze({
  pitchDegrees: 12.8, // how tightly the arms are wound
  armRadius: 32500, // where the Perseus arm passes the line from the center through the Sun
  barDegrees: 28, // the bar's near end is on the side of positive longitude
  barLength: 15000, // half its length
  diskScale: 8500, // the disk thins by a factor of e over this distance
  edge: 52000,
});

/** Stars per volume at a radius in the plane, where 1 is the neighborhood of the Sun. */
export const crowding = (radius) => Math.exp((SUN_RADIUS_LY - Math.max(radius, 9000)) / SHAPE.diskScale)
  * Math.min(1, Math.max(0, (SHAPE.edge - radius) / 9000));

export const SHAPE_GLSL = `
  const float PITCH = ${Math.tan((SHAPE.pitchDegrees * Math.PI) / 180).toFixed(5)};
  const float ARM_RADIUS = ${(SHAPE.armRadius / 1000).toFixed(3)}; // thousands of light-years
  // Turns with an arm: 0 on the Perseus arm, a quarter turn per arm.
  float armPhase(vec2 p) { return atan(p.y, p.x) + log((length(p) + 1e-3) / ARM_RADIUS) / PITCH; }
  // How close to a spiral arm, 0 to 1: two great arms and two lesser ones.
  float armAt(vec2 p, float sharp) {
    float a = armPhase(p);
    float two = 0.5 + 0.5 * cos(2.0 * a), four = 0.5 + 0.5 * cos(4.0 * a);
    return max(pow(two, sharp * 1.5), 0.6 * pow(four, sharp * 1.3)) * smoothstep(5.0, 11.0, length(p));
  }`;
