// Finds where a cloud is in a small picture of it. Pure, so Node can test it.

const FLOOR = 0.008; // light fainter than this hardly shows against the sky
const DARK = 0.3; // how much a wholly dark cloud counts next to a bright one: it shows against the stars behind it
const TRIM = 0.01; // share of it that may lie outside each side, so that stray wisps do not count

/** Where a running total passes `share` of the whole, as a place between 0 and 1 along the row. */
function passes(sums, share) {
  const total = sums.reduce((sum, x) => sum + x, 0);
  let before = 0;
  for (let i = 0; i < sums.length; i++) {
    if (before + sums[i] >= total * share && sums[i] > 0) return (i + (total * share - before) / sums[i]) / sums.length;
    before += sums[i];
  }
  return 1;
}

/**
 * The box that holds nearly all of a cloud in a picture, weighed about as an eye would.
 * @param pixels red, green and blue, 0 to 255 in linear light, and in alpha how much shows through, from the bottom row up
 * @param shown how far the picture has faded in, 0 to 1; it is judged as if it were all there
 * @returns {{left, right, bottom, top, edges: number}|null} the box from 0 to 1 across the picture, and the
 *   share of it on the picture's outer rim, which says how much of the thing is out of view
 */
export function lightBox(pixels, width, height, shown = 1) {
  const columns = new Array(width).fill(0);
  const rows = new Array(height).fill(0);
  let rim = 0;
  let total = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const light = (0.2126 * pixels[at] + 0.7152 * pixels[at + 1] + 0.0722 * pixels[at + 2]) / 255 / shown;
      const hidden = (1 - pixels[at + 3] / 255) / shown;
      const weight = Math.sqrt(Math.max(0, Math.min(light, 1) - FLOOR)) + DARK * Math.max(0, hidden - 0.3);
      if (weight === 0) continue;
      columns[x] += weight;
      rows[y] += weight;
      total += weight;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) rim += weight;
    }
  }
  if (total === 0) return null;
  return { left: passes(columns, TRIM), right: passes(columns, 1 - TRIM), bottom: passes(rows, TRIM), top: passes(rows, 1 - TRIM), edges: rim / total };
}
