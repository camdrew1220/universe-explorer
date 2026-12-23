// Packs star distances into assets/sky/star-distances.bin. Only needed to rebuild it.
// Usage: node tools/build-star-distances.mjs distances.json   (from tools/stars/find-distances.py)
import { readFileSync, writeFileSync } from 'node:fs';
import { encodeDistances } from '../src/sky/star-catalog.js';

const stars = JSON.parse(readFileSync(process.argv[2], 'utf8')).map(([ly, estimated]) => ({ ly, estimated: estimated === 1 }));
writeFileSync(new URL('../assets/sky/star-distances.bin', import.meta.url), new Uint8Array(encodeDistances(stars)));
console.log(`${stars.length} stars, ${stars.filter(({ estimated }) => estimated).length} estimated`);
