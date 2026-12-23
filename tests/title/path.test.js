import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cathedralAt, createCurve, diveAt, galaxyAt, homeAt, HOME_TIME, lanternAt, lightYearsAt, skyAt, streamClock, streamingAt, webAt,
} from '../../src/title/path.js';
import { REST, SCENES } from '../../src/title/timeline.js';

const times = (from, to, step = 0.02) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

test('curves pass through their points and never overshoot', () => {
  const curve = createCurve([[0, 1], [1, 1], [2, 5], [4, 6]]);
  for (const [x, y] of [[0, 1], [1, 1], [2, 5], [4, 6], [-1, 1], [9, 6]]) assert.ok(Math.abs(curve(x) - y) < 1e-9);
  for (const x of times(0, 4)) assert.ok(curve(x) >= 1 - 1e-9 && curve(x) <= 6 + 1e-9);
});

test('the camera only ever backs away', () => {
  let home = homeAt(0);
  for (const t of times(0, 13.4)) {
    const now = homeAt(t);
    assert.ok(now.shipMeters >= home.shipMeters && now.earthKm >= home.earthKm);
    home = now;
  }
  for (const at of [lightYearsAt, streamClock, (t) => cathedralAt(t).z]) {
    let far = -Infinity;
    for (const t of times(12.4, REST.far)) {
      assert.ok(at(t) >= far, `went forward at ${t}`);
      far = at(t);
    }
  }
});

test('nothing jumps between frames, except the camera scale, which is a smooth logarithm', () => {
  const watched = (t) => {
    const cathedral = cathedralAt(t);
    return [cathedral.shown, cathedral.swell, cathedral.z / 12, cathedral.pitch / 20, cathedral.rise / 60, galaxyAt(t).shown, galaxyAt(t).centered,
      galaxyAt(t).spot, webAt(t).shown, webAt(t).gathered, webAt(t).speck, skyAt(t), streamingAt(t), lanternAt(t).light, Math.log(lightYearsAt(t)) / 12, lanternAt(t).y * 4];
  };
  let before = watched(0);
  for (const t of times(1 / 60, REST.far, 1 / 60)) {
    watched(t).forEach((value, i) => assert.ok(Math.abs(value - before[i]) < 0.08, `value ${i} jumps at ${t}`));
    before = watched(t);
  }
});

test('it opens in the dark, and only the pillars are left at the end', () => {
  assert.equal(homeAt(0).starlight, 0);
  assert.equal(homeAt(0).veil, 1);
  assert.equal(homeAt(0).wake, 0);
  for (const t of [REST.near, REST.far]) {
    assert.equal(cathedralAt(t).shown, 1);
    assert.deepEqual([galaxyAt(t).shown, galaxyAt(t).spot, webAt(t).shown, webAt(t).speck, streamingAt(t)], [0, 0, 0, 0, 0]);
  }
  assert.ok(webAt(25).shown > 0.9 && webAt(25).gathered === 1 && cathedralAt(25).shown === 1, 'the strands stand while the dust gathers');
});

test('a dive starts from the picture on screen and always ends at home', () => {
  for (const { start, end } of SCENES) {
    for (const from of [start, (start + end) / 2, Math.min(end, REST.far) - 0.01]) {
      assert.ok(Math.abs(diveAt(from, 0).time - from) < 1e-6);
      assert.equal(diveAt(from, 1).home, 1);
      let time = from;
      for (const dive of times(0, 1, 0.01)) {
        const now = diveAt(from, dive);
        assert.ok(now.time <= time + 1e-9);
        time = now.time;
      }
      assert.ok(from <= HOME_TIME || time === HOME_TIME);
    }
  }
});
