import test from 'node:test';
import assert from 'node:assert/strict';
import { STARS } from '../../src/galaxy/places/stars.js';
import { SUN_LOOKS } from '../../src/galaxy/stars/sun-looks.js';
import { glareTint } from '../../src/sky/star-catalog.js';

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test('glare has the color of its star, and deepening it does not change how bright it is', () => {
  for (const { id, kind, star } of STARS) {
    if (kind !== 'star') continue;
    const [r, g, b] = glareTint(star.kelvin, SUN_LOOKS[id]?.glare);
    if (star.kelvin < 5000) assert.ok(r > g && g > b, `${id} is orange`);
    if (star.kelvin > 9000) assert.ok(b > g && g > r, `${id} is blue`);
    assert.ok(Math.abs(luminance([r, g, b]) - luminance(glareTint(star.kelvin, 1))) < 1e-9, id);
  }
  glareTint(5772).forEach((channel) => assert.ok(Math.abs(channel - 1) < 1e-9, 'a star like the Sun looks like the Sun'));
});

test('Betelgeuse is a deep orange-red', () => {
  const [r, g, b] = glareTint(3600, SUN_LOOKS.betelgeuse.glare);
  assert.ok(g / r < 0.3 && b / r < 0.05);
});

test('only Betelgeuse has a color deeper than its temperature gives', () => {
  for (const [id, look] of Object.entries(SUN_LOOKS)) assert.ok(id === 'betelgeuse' || (look.glare ?? 1) === 1, id);
  assert.deepEqual(glareTint(3000), glareTint(3000, 1));
});
