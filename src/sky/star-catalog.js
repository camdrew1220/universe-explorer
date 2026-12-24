// The star file: 8 bytes a star, brightest first. Three 16-bit numbers for the
// direction in ecliptic axes (within about 5 arcseconds), then one byte each
// for magnitude and B-V color. Pure math, so Node can test it.
//
// Distances are in a second file in the same order, 2 bytes a star, so the sky can show
// before they arrive: 15 bits on a logarithmic scale (steps of 0.035%) and a top bit that
// is set where the distance is only an estimate.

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

const NEAREST_LY = 1;
const DISTANCE_RANGE = Math.log(1e5);
const DISTANCE_STEPS = 32767;
const ESTIMATED = 0x8000;

/** Where a star is drawn until its distance has loaded: far enough to stand still from home. */
export const UNKNOWN_LY = 1000;

export function encodeDistances(stars) {
  const view = new DataView(new ArrayBuffer(stars.length * 2));
  stars.forEach(({ ly, estimated }, i) => {
    const step = Math.round((Math.log(ly / NEAREST_LY) / DISTANCE_RANGE) * DISTANCE_STEPS);
    view.setUint16(i * 2, Math.min(DISTANCE_STEPS, Math.max(0, step)) | (estimated ? ESTIMATED : 0), true);
  });
  return view.buffer;
}

/** @returns {{ly: Float64Array, estimated: Uint8Array, estimatedCount: number}} */
export function decodeDistances(buffer) {
  const view = new DataView(buffer);
  const count = buffer.byteLength / 2;
  const ly = new Float64Array(count);
  const estimated = new Uint8Array(count);
  let estimatedCount = 0;
  for (let i = 0; i < count; i++) {
    const code = view.getUint16(i * 2, true);
    ly[i] = NEAREST_LY * Math.exp(((code & DISTANCE_STEPS) / DISTANCE_STEPS) * DISTANCE_RANGE);
    if (code & ESTIMATED) { estimated[i] = 1; estimatedCount += 1; }
  }
  return { ly, estimated, estimatedCount };
}

/** Surface temperature in kelvin from B-V color (Ballesteros 2012). */
export function starTemperature(colorIndex) {
  const c = 0.92 * Math.max(-0.4, Math.min(2.5, colorIndex));
  return 4600 * (1 / (c + 1.7) + 1 / (c + 0.62));
}

/** Linear sRGB of a blackbody with the star's temperature, brightest channel 1. */
export const starColor = (colorIndex) => blackbodyColor(starTemperature(colorIndex));

export function blackbodyColor(kelvin) {
  // Planckian locus in CIE xy (Kim and others 2002), valid from 1,667 to 25,000 K.
  const t = Math.min(25000, Math.max(1667, kelvin));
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

const SUN_KELVIN = 5772;
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const DEEPER = { cool: 1.5, hot: 1 }; // the glow of a cool star would look golden at its true strength of color

/**
 * What a star's glare is multiplied by: its color next to the Sun's, whose glare is left as it is.
 * @param deepen how strong the color is. It never changes how bright the glare looks.
 */
export function glareTint(kelvin, deepen = kelvin < SUN_KELVIN ? DEEPER.cool : DEEPER.hot) {
  const sun = blackbodyColor(SUN_KELVIN);
  const tint = blackbodyColor(kelvin).map((channel, i) => channel / sun[i]);
  const deep = tint.map((channel) => channel ** deepen);
  return deep.map((channel) => (channel * luminance(tint)) / luminance(deep));
}
