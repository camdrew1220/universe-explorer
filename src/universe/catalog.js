// Reads assets/universe/, made by tools/universe/build-galaxies.py. Pure, so Node can test it.
//
//   catalog.bin  the NGC and IC galaxies, all over the sky, with their measured sizes and tilts
//   survey.bin   348,000 galaxies whose distance was measured by DESI or a survey before it
//   web.bin      193,000 Modeled galaxies in a block of a simulated universe, which repeats
//   sky.bin      where the survey looked, and how much dust of the Milky Way hides the sky behind it
//
// Every file is a list of columns, one after the other. Positions come out in megaparsecs, in the
// `universe` frame: from the center of the Milky Way, along the app's axes. That is fine enough to
// draw by, because the numbers stay exactly the same from frame to frame.

import { lyToMpc } from '../core/cosmology.js';
import { SUN_TO_GALACTIC_CENTER_LY, directionFromGalactic, equatorialToEcliptic } from '../core/frames.js';

export const WEB_BLOCK_MPC = 400;
/** Where galaxies are known only from the NGC and IC, no Modeled one may look brighter from Earth than this. */
export const CATALOG_LIMIT = 11.7;
/** And where a survey looked. */
export const SURVEY_LIMIT = 16.5;

const LY3_PER_MPC = 3261.5637769; // thousands of light-years in a megaparsec
const SURVEYED = [180, 90]; // columns of right ascension, rows of the sine of declination
export const DUST_MAP = Object.freeze({ width: 256, height: 128 }); // columns of galactic longitude, rows of the sine of latitude
const FROM_CENTER = directionFromGalactic(180, 0);
const SUN = [FROM_CENTER.x, FROM_CENTER.y, FROM_CENTER.z].map((value) => value * lyToMpc(SUN_TO_GALACTIC_CENTER_LY));

/** Takes columns off a file one by one. */
function columns(buffer) {
  let at = 0;
  return (Type, length) => {
    const column = new Type(buffer.slice(at, at + length * Type.BYTES_PER_ELEMENT));
    at += length * Type.BYTES_PER_ELEMENT;
    return column;
  };
}

const magnitudeOf = (byte) => -13 - byte / 20;
const mpcOf = (word) => 0.1 * Math.exp((word / 65535) * Math.log(50000));

/** The direction packed in two numbers: an octahedron, unfolded. In the sky's own (equatorial) axes. */
export function unfold(a, b) {
  let x = (a / 65535) * 2 - 1;
  let y = (b / 65535) * 2 - 1;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
  const size = Math.hypot(x, y, z);
  return { x: x / size, y: y / size, z: z / size };
}

/** An even spread of numbers from 0 to 1, always the same one for the same `i`. */
export function luck(i, turn = 0) {
  let n = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(turn + 1, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 2 ** 32;
}

/**
 * A typical radius in megaparsecs, where the galaxy fades into the dark (the 25th magnitude line).
 * Bright galaxies are larger, and each differs a little.
 */
export const usualRadius = (magnitude, chance = 0.5) => ((52 * 10 ** (-0.14 * (magnitude + 22))) / LY3_PER_MPC) * 1.6 ** (chance * 2 - 1);

/**
 * A group of galaxies, as columns: `x, y, z`, `normal` (three numbers each, the axis of the disk, -127 to 127),
 * `magnitude` (absolute, about the z band), `byMagnitude` (the same as a whole number, brighter is more),
 * `redness` (0 young and blue to 255 old and red), `radius` in megaparsecs.
 */
function makeHerd(count) {
  return {
    count, x: new Float32Array(count), y: new Float32Array(count), z: new Float32Array(count), normal: new Int8Array(count * 3),
    magnitude: new Float32Array(count), byMagnitude: new Uint8Array(count), redness: new Uint8Array(count), radius: new Float32Array(count),
  };
}

function setNormal(herd, i, { x, y, z }) {
  herd.normal[i * 3] = Math.round(x * 127);
  herd.normal[i * 3 + 1] = Math.round(y * 127);
  herd.normal[i * 3 + 2] = Math.round(z * 127);
}
/** Tilts are not known for these, so each gets one by chance. */
function anyNormal(herd, i, seed) {
  const z = luck(i, seed) * 2 - 1;
  const turn = luck(i, seed + 1) * 2 * Math.PI;
  const flat = Math.sqrt(1 - z * z);
  setNormal(herd, i, { x: flat * Math.cos(turn), y: flat * Math.sin(turn), z });
}

const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (v) => {
  const size = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / size, y: v.y / size, z: v.z / size };
};
const THINNEST = 0.18; // a disk seen exactly from the side still looks this thick

/**
 * The axis of a disk from how it looks from Earth, in equatorial axes. Which edge is the near one
 * cannot be told from its outline alone, so `flip` picks.
 * @param direction toward it, @param angle of its long side from north toward east, in radians
 * @param flatness its short side as a share of the long one
 */
export function diskNormal(direction, angle, flatness, flip = false) {
  const east = norm(cross({ x: 0, y: 0, z: 1 }, direction));
  const north = cross(direction, east);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  // The short side points across the long one.
  const short = { x: -north.x * s + east.x * c, y: -north.y * s + east.y * c, z: -north.z * s + east.z * c };
  const towardUs = Math.sqrt(Math.max(0, (flatness ** 2 - THINNEST ** 2) / (1 - THINNEST ** 2)));
  const aside = Math.sqrt(1 - towardUs ** 2) * (flip ? -1 : 1);
  return { x: short.x * aside - direction.x * towardUs, y: short.y * aside - direction.y * towardUs, z: short.z * aside - direction.z * towardUs };
}

/** Puts a galaxy that is `mpc` from the Sun in place. */
function place(herd, i, direction, mpc) {
  const { x, y, z } = equatorialToEcliptic(direction);
  herd.x[i] = x * mpc + SUN[0];
  herd.y[i] = y * mpc + SUN[1];
  herd.z[i] = z * mpc + SUN[2];
}

export function decodeCatalog(buffer) {
  const count = buffer.byteLength / 11;
  const take = columns(buffer);
  const [folded, far, magnitudes, redness, sizes, flatness, angles] = [
    take(Uint16Array, count * 2), take(Uint16Array, count), take(Uint8Array, count), take(Uint8Array, count), take(Uint8Array, count), take(Uint8Array, count), take(Uint8Array, count),
  ];
  const herd = makeHerd(count);
  herd.byMagnitude.set(magnitudes);
  herd.redness.set(redness);
  for (let i = 0; i < count; i++) {
    const direction = unfold(folded[i * 2], folded[i * 2 + 1]);
    place(herd, i, direction, mpcOf(far[i]));
    herd.magnitude[i] = magnitudeOf(magnitudes[i]);
    herd.radius[i] = 400 ** (sizes[i] / 255) / LY3_PER_MPC;
    if (angles[i] === 255) anyNormal(herd, i, 3);
    else setNormal(herd, i, equatorialToEcliptic(diskNormal(direction, (angles[i] / 254) * Math.PI, flatness[i] / 255, luck(i, 5) < 0.5)));
  }
  return herd;
}

/** @returns a generator that decodes a slice at a time and returns the herd */
export function* decodeSurvey(buffer, slice = 60000) {
  const count = buffer.byteLength / 8;
  const take = columns(buffer);
  const [folded, far, magnitudes, redness] = [take(Uint16Array, count * 2), take(Uint16Array, count), take(Uint8Array, count), take(Uint8Array, count)];
  const herd = makeHerd(count);
  herd.byMagnitude.set(magnitudes);
  herd.redness.set(redness);
  for (let i = 0; i < count; i++) {
    place(herd, i, unfold(folded[i * 2], folded[i * 2 + 1]), mpcOf(far[i]));
    finish(herd, i, 11);
    if (i % slice === slice - 1) yield;
  }
  return herd;
}

export function* decodeWeb(buffer, slice = 60000) {
  const count = buffer.byteLength / 8;
  const take = columns(buffer);
  const [xyz, magnitudes, redness] = [take(Uint16Array, count * 3), take(Uint8Array, count), take(Uint8Array, count)];
  const herd = makeHerd(count);
  herd.byMagnitude.set(magnitudes);
  herd.redness.set(redness);
  for (let i = 0; i < count; i++) {
    [herd.x[i], herd.y[i], herd.z[i]] = [xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]].map((word) => (word / 65536) * WEB_BLOCK_MPC);
    finish(herd, i, 21);
    if (i % slice === slice - 1) yield;
  }
  return herd;
}

function finish(herd, i, seed) {
  herd.magnitude[i] = magnitudeOf(herd.byMagnitude[i]);
  herd.radius[i] = usualRadius(herd.magnitude[i], luck(i, seed));
  anyNormal(herd, i, seed + 1);
}

/** `dust` is the root of the reddening E(B-V) over 4, as bytes. `limitToward` takes a direction in the app's axes. */
export function decodeSky(buffer) {
  const [across, up] = SURVEYED;
  const surveyed = new Uint8Array(buffer, 0, across * up);
  const dust = new Uint8Array(buffer, across * up, DUST_MAP.width * DUST_MAP.height);
  const e = equatorialToEcliptic({ x: 0, y: 1, z: 0 }); // its y and z are the cosine and minus the sine of the tilt
  return {
    dust,
    /** How bright a galaxy there can look from Earth and still be missing from the measured ones. */
    limitToward(x, y, z) {
      const north = -e.z * y + e.y * z;
      const angle = Math.atan2(e.y * y + e.z * z, x) / (2 * Math.PI);
      const column = Math.min(across - 1, Math.floor((angle < 0 ? angle + 1 : angle) * across));
      const row = Math.min(up - 1, Math.max(0, Math.floor(((north + 1) / 2) * up)));
      return surveyed[row * across + column] ? SURVEY_LIMIT : CATALOG_LIMIT;
    },
  };
}
