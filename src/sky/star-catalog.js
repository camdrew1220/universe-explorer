// The star file: 8 bytes a star, brightest first. Three 16-bit numbers for the
// direction in ecliptic axes (within about 5 arcseconds), then one byte each
// for magnitude and B-V color. Pure math, so Node can test it.

const BYTES = 8;
const MAGNITUDE_STEP = 1 / 16;
const FAINT_OFFSET = 2;
const COLOR_STEP = 1 / 80;
const COLOR_OFFSET = 0.5;

const byte = (value) => Math.min(255, Math.max(0, Math.round(value)));

export function encodeStars(stars) {
  const view = new DataView(new ArrayBuffer(stars.length * BYTES));
  stars.forEach(({ direction, magnitude, colorIndex }, i) => {
    const at = i * BYTES;
    view.setInt16(at, Math.round(direction.x * 32767), true);
    view.setInt16(at + 2, Math.round(direction.y * 32767), true);
    view.setInt16(at + 4, Math.round(direction.z * 32767), true);
    view.setUint8(at + 6, byte((magnitude + FAINT_OFFSET) / MAGNITUDE_STEP));
    view.setUint8(at + 7, byte((colorIndex + COLOR_OFFSET) / COLOR_STEP));
  });
  return view.buffer;
}

/** @returns {{count, directions: Float32Array, magnitudes: Float32Array, colors: Float32Array}} */
export function decodeStars(buffer) {
  const view = new DataView(buffer);
  const count = Math.floor(buffer.byteLength / BYTES);
  const directions = new Float32Array(count * 3);
  const magnitudes = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const palette = Array.from({ length: 256 }, (_, i) => starColor(i * COLOR_STEP - COLOR_OFFSET));
  for (let i = 0; i < count; i++) {
    const at = i * BYTES;
    for (let axis = 0; axis < 3; axis++) directions[i * 3 + axis] = view.getInt16(at + axis * 2, true) / 32767;
    magnitudes[i] = view.getUint8(at + 6) * MAGNITUDE_STEP - FAINT_OFFSET;
    colors.set(palette[view.getUint8(at + 7)], i * 3);
  }
  return { count, directions, magnitudes, colors };
}

/** Surface temperature in kelvin from B-V color (Ballesteros 2012). */
export function starTemperature(colorIndex) {
  const c = 0.92 * Math.max(-0.4, Math.min(2.5, colorIndex));
  return 4600 * (1 / (c + 1.7) + 1 / (c + 0.62));
}

/** Linear sRGB of a blackbody with the star's temperature, brightest channel 1. */
export function starColor(colorIndex) {
  // Planckian locus in CIE xy (Kim and others 2002), valid from 1,667 to 25,000 K.
  const t = Math.min(25000, Math.max(1667, starTemperature(colorIndex)));
  const x = t < 4000
    ? -0.2661239e9 / t ** 3 - 0.2343589e6 / t ** 2 + 0.8776956e3 / t + 0.17991
    : -3.0258469e9 / t ** 3 + 2.1070379e6 / t ** 2 + 0.2226347e3 / t + 0.24039;
  let y;
  if (t < 2222) y = -1.1063814 * x ** 3 - 1.3481102 * x ** 2 + 2.18555832 * x - 0.20219683;
  else if (t < 4000) y = -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867;
  else y = 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483;
  const X = x / y;
  const Z = (1 - x - y) / y;
  const rgb = [
    3.2404542 * X - 1.5371385 - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 + 0.041556 * Z,
    0.0556434 * X - 0.2040259 + 1.0572252 * Z,
  ].map((channel) => Math.max(0, channel));
  const peak = Math.max(...rgb);
  return rgb.map((channel) => channel / peak);
}
