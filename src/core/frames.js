// Coordinate frames, one per level of the universe. Every position is a plain
// double-precision {x, y, z, frame}. A frame has its own origin and unit, so
// positions keep full precision at their own scale:
//
//   solar     km          origin: the Sun        double step at Pluto: 1 mm
//   galaxy    light-years origin: galactic center double step at the Sun: 34 km
//   universe  megaparsecs origin: the Milky Way
//
// Galaxy steps are too coarse to fly in, so every place far from home gets a frame of
// its own, in km. `defineFrame` makes one around a star or nebula, named after it. In
// open space, frames called `deep:x,y,z` are centered on whole light-years. In all of
// them a step is a meter or less. The ship always uses the frame it is in (core/atlas.js).
//
// All frames share the J2000 ecliptic axes: +X to the March equinox, +Z to the
// north ecliptic pole. Sharing axes means changing frames never needs a rotation.

import { DEG } from './units.js';
import { add, addScaled, length, scale, sub, normalize } from './vec3.js';

export const KM_PER_LIGHT_YEAR = 9460730472580.8; // exact, Julian year
export const KM_PER_MPC = 3.0856775814913673e19;

const OBLIQUITY = (84381.448 / 3600) * DEG; // J2000
const COS_E = Math.cos(OBLIQUITY);
const SIN_E = Math.sin(OBLIQUITY);

export const equatorialToEcliptic = (v) => ({
  x: v.x,
  y: COS_E * v.y + SIN_E * v.z,
  z: -SIN_E * v.y + COS_E * v.z,
});
export const eclipticToEquatorial = (v) => ({
  x: v.x,
  y: COS_E * v.y - SIN_E * v.z,
  z: SIN_E * v.y + COS_E * v.z,
});

/** Unit vector in ecliptic axes from J2000 right ascension and declination. */
export function directionFromRaDec(raDeg, decDeg) {
  const ra = raDeg * DEG;
  const dec = decDeg * DEG;
  return equatorialToEcliptic({
    x: Math.cos(dec) * Math.cos(ra),
    y: Math.cos(dec) * Math.sin(ra),
    z: Math.sin(dec),
  });
}

// IAU 1958 galactic axes in J2000: the center, l = 90 degrees, and the north pole.
const GALACTIC_CENTER = directionFromRaDec(266.4049962, -28.9361739);
const GALACTIC_NORTH = directionFromRaDec(192.8594813, 27.1282512);
const GALACTIC_L90 = normalize({
  x: GALACTIC_NORTH.y * GALACTIC_CENTER.z - GALACTIC_NORTH.z * GALACTIC_CENTER.y,
  y: GALACTIC_NORTH.z * GALACTIC_CENTER.x - GALACTIC_NORTH.x * GALACTIC_CENTER.z,
  z: GALACTIC_NORTH.x * GALACTIC_CENTER.y - GALACTIC_NORTH.y * GALACTIC_CENTER.x,
});

/** Unit vector in ecliptic axes from galactic longitude and latitude. */
export function directionFromGalactic(lDeg, bDeg) {
  const l = lDeg * DEG;
  const b = bDeg * DEG;
  const x = Math.cos(b) * Math.cos(l);
  const y = Math.cos(b) * Math.sin(l);
  const z = Math.sin(b);
  return normalize(
    add(add(scale(GALACTIC_CENTER, x), scale(GALACTIC_L90, y)), scale(GALACTIC_NORTH, z)),
  );
}

/** Distance to the galactic center: 26,670 light-years (GRAVITY 2019, 8,178 pc). */
export const SUN_TO_GALACTIC_CENTER_LY = 26670;

export const FRAMES = {
  universe: { parent: null, kmPerUnit: KM_PER_MPC, origin: { x: 0, y: 0, z: 0 } },
  galaxy: { parent: 'universe', kmPerUnit: KM_PER_LIGHT_YEAR, origin: { x: 0, y: 0, z: 0 } },
  solar: {
    parent: 'galaxy',
    kmPerUnit: 1,
    origin: scale(GALACTIC_CENTER, -SUN_TO_GALACTIC_CENTER_LY), // in galaxy units
  },
};

const localFrames = new Map();
const deepFrames = new Map();

/** Give a place its own frame, in km, around a point given in galaxy light-years. */
export function defineFrame(name, origin) {
  if (FRAMES[name]) throw new Error(`The frame ${name} already exists`);
  localFrames.set(name, { parent: 'galaxy', kmPerUnit: 1, origin: { x: origin.x, y: origin.y, z: origin.z } });
}

/** The name of the open-space frame for a point given in galaxy light-years. */
export const deepFrameName = ({ x, y, z }) => `deep:${Math.round(x)},${Math.round(y)},${Math.round(z)}`;

export function frameOf(name) {
  const known = FRAMES[name] ?? localFrames.get(name) ?? deepFrames.get(name);
  if (known) return known;
  if (!name.startsWith('deep:')) throw new Error(`Unknown frame: ${name}`);
  const [x, y, z] = name.slice(5).split(',').map(Number);
  if (deepFrames.size > 200) deepFrames.clear(); // they are quick to make again
  deepFrames.set(name, { parent: 'galaxy', kmPerUnit: 1, origin: { x, y, z } });
  return deepFrames.get(name);
}

function pathToRoot(name) {
  const path = [];
  for (let id = name; id; id = frameOf(id).parent) path.push(id);
  return path;
}

function toParent(position, name) {
  const frame = frameOf(name);
  const ratio = frame.kmPerUnit / FRAMES[frame.parent].kmPerUnit;
  return add(scale(position, ratio), frame.origin);
}

function fromParent(position, name) {
  const frame = frameOf(name);
  const ratio = FRAMES[frame.parent].kmPerUnit / frame.kmPerUnit;
  return scale(sub(position, frame.origin), ratio);
}

/** Express a position in another frame. Missing `frame` means 'solar'. */
export function toFrame(position, target) {
  const source = position.frame ?? 'solar';
  if (source === target) return { ...position, frame: target };
  if (frameOf(target).parent === 'galaxy' && source !== 'universe') {
    return { ...displacementKm({ x: 0, y: 0, z: 0, frame: target }, position), frame: target };
  }
  const down = pathToRoot(target);
  let current = position;
  let name = source;
  while (!down.includes(name)) {
    current = toParent(current, name);
    name = frameOf(name).parent;
  }
  for (let i = down.indexOf(name) - 1; i >= 0; i--) current = fromParent(current, down[i]);
  return { ...current, frame: target };
}

const ZERO = Object.freeze({ x: 0, y: 0, z: 0 });

/**
 * Vector from `from` to `to` in km. Positions in the same frame are subtracted
 * there, before any rounding from a unit change, which is what stops jitter.
 * Between frames, the gap between their origins is added to that.
 */
export function displacementKm(from, to) {
  const a = from.frame ?? 'solar';
  const b = to.frame ?? 'solar';
  if (a === b) {
    const delta = sub(to, from);
    const { kmPerUnit } = frameOf(a);
    return kmPerUnit === 1 ? delta : scale(delta, kmPerUnit);
  }
  if (a === 'universe' || b === 'universe') return scale(sub(toFrame(to, 'universe'), toFrame(from, 'universe')), KM_PER_MPC);
  const [startLy, startKm] = a === 'galaxy' ? [from, ZERO] : [frameOf(a).origin, from];
  const [endLy, endKm] = b === 'galaxy' ? [to, ZERO] : [frameOf(b).origin, to];
  return add(scale(sub(endLy, startLy), KM_PER_LIGHT_YEAR), sub(endKm, startKm));
}

/** Distance between two positions in km, in any frames. */
export const distanceKm = (from, to) => length(displacementKm(from, to));

/** `position` moved by a vector in km, in the same frame. */
export function moveKm(position, direction, km = 1) {
  const frame = position.frame ?? 'solar';
  return { ...addScaled(position, direction, km / frameOf(frame).kmPerUnit), frame };
}
