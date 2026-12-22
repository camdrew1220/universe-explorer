// Packs the star catalog into assets/sky/stars.bin. Only needed to rebuild it.
// Usage: node tools/build-stars.mjs path/to/d3-celestial/data/stars.14.json
import { readFileSync, writeFileSync } from 'node:fs';
import { directionFromRaDec } from '../src/core/frames.js';
import { encodeStars } from '../src/sky/star-catalog.js';

const { features } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const stars = features.map(({ geometry, properties }) => {
  const color = Number.parseFloat(properties.bv);
  return {
    direction: directionFromRaDec(...geometry.coordinates),
    magnitude: properties.mag,
    colorIndex: Number.isFinite(color) ? color : 0.6, // about 1% have no measured color
  };
}).sort((a, b) => a.magnitude - b.magnitude);
const file = new URL('../assets/sky/stars.bin', import.meta.url);
writeFileSync(file, new Uint8Array(encodeStars(stars)));
console.log(`${stars.length} stars, magnitude ${stars[0].magnitude} to ${stars.at(-1).magnitude}`);
