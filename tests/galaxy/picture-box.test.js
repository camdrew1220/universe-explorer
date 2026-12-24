import test from 'node:test';
import assert from 'node:assert/strict';
import { lightBox } from '../../src/galaxy/picture-box.js';

const [WIDTH, HEIGHT] = [96, 60];
/** A picture from a function that gives [light, how much shows through], 0 to 1, for each pixel. */
const picture = (at) => {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const [light, through] = at(x, y);
      pixels.set([light * 255, light * 255, light * 255, through * 255], (y * WIDTH + x) * 4);
    }
  }
  return pixels;
};
const within = (x, y, x0, x1, y0, y1) => x >= x0 && x < x1 && y >= y0 && y < y1;
const near = (a, b, slack = 0.02) => assert.ok(Math.abs(a - b) < slack, `${a} is about ${b}`);

test('the box fits the light, wherever it is', () => {
  const box = lightBox(picture((x, y) => [within(x, y, 24, 72, 30, 45) ? 0.4 : 0, 1]), WIDTH, HEIGHT);
  near(box.left, 0.25); near(box.right, 0.75); near(box.bottom, 0.5); near(box.top, 0.75);
  assert.equal(box.edges, 0);
});

test('a stray spark does not stretch it, and light at the rim is noticed', () => {
  const box = lightBox(picture((x, y) => [within(x, y, 24, 72, 30, 45) || (x === 2 && y === 2) ? 0.4 : 0, 1]), WIDTH, HEIGHT);
  near(box.left, 0.25);
  assert.ok(lightBox(picture((x, y) => [within(x, y, 0, 40, 10, 50) ? 0.4 : 0, 1]), WIDTH, HEIGHT).edges > 0.02);
});

test('dark dust counts too, and nothing gives no box', () => {
  const box = lightBox(picture((x, y) => [within(x, y, 40, 56, 30, 45) ? 0.2 : 0, within(x, y, 24, 72, 15, 45) ? 0.02 : 1]), WIDTH, HEIGHT);
  near(box.left, 0.25); near(box.bottom, 0.25);
  assert.equal(lightBox(picture(() => [0, 1]), WIDTH, HEIGHT), null);
});

test('a cloud that is still fading in has the same box', () => {
  const at = (share) => lightBox(picture((x, y) => [within(x, y, 24, 72, 30, 45) ? 0.4 * share : 0, 1]), WIDTH, HEIGHT, share);
  near(at(0.2).left, at(1).left, 0.005);
});
