// What stands before the storm's clouds and what behind them. The clouds are a picture laid over the
// scene in the middle of drawing it, so they have to be told: solid things tell each ray where to end
// (layer `SOLID_LAYER`), and things that only shine are drawn after the clouds if they are nearer.

import * as THREE from 'three';
import { STORM } from '../rules/map.js';
import { HIGH, SOLID_LAYER } from './places/storm.js';

const { center: C, radius: R } = STORM;
const CLOUDS = 4; // when the clouds are drawn; see storm.js
const OUTER = R + HIGH;
const OPEN = 260; // meters one sees among the clouds

/** Is the storm between the eye and this spot? */
export function behindStorm(eye, { x, y, z }) {
  const ex = eye.x - C.x, ey = eye.y - C.y, ez = eye.z - C.z;
  const wx = x - eye.x, wy = y - eye.y, wz = z - eye.z;
  const inside = Math.min(Math.hypot(ex, ey, ez), Math.hypot(x - C.x, y - C.y, z - C.z)) < OUTER;
  const t = Math.min(1, Math.max(0, -(ex * wx + ey * wy + ez * wz) / Math.max(1e-6, wx * wx + wy * wy + wz * wz)));
  // Among the clouds the ways are open, but only so far, and nothing shines through its ground.
  return Math.hypot(ex + wx * t, ey + wy * t, ez + wz * t) < (inside ? R - 5 : OUTER) || (inside && Math.hypot(wx, wy, wz) > OPEN);
}
/** For something as large as a world: the nearer of two balls that do not touch is the one with less of this. */
const ahead = (eye, { x, y, z }, radius) => (eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2 - radius * radius;

/** One part of the scene that is before or behind the clouds as a whole. */
function sort(root) {
  const solids = [];
  const twins = [];
  const shining = [];
  root.traverse((one) => {
    if (!one.isMesh && !one.isPoints) return;
    const { material } = one;
    if (material.transparent) { shining.push({ one, order: one.renderOrder, set: one.renderOrder }); return; }
    const { far } = material.userData;
    if (!far) { solids.push(one); return; }
    // It takes its shape on the graphics card, so it needs a twin that does too.
    const twin = one.isInstancedMesh ? new THREE.InstancedMesh(one.geometry, far(), 1) : new THREE.Mesh(one.geometry, far());
    if (one.isInstancedMesh) twin.instanceMatrix = one.instanceMatrix;
    twin.frustumCulled = false;
    twin.layers.disableAll();
    twins.push({ one, twin });
  });
  for (const { one, twin } of twins) one.add(twin);
  let was = null;
  return {
    /** @param near is it before the clouds? @param solid does it end them? */
    set(near, solid = near) {
      for (const { one, twin } of twins) if (one.isInstancedMesh) twin.count = one.count;
      if (solid !== was) {
        was = solid;
        for (const one of solids) if (solid) one.layers.enable(SOLID_LAYER); else one.layers.disable(SOLID_LAYER);
        for (const { twin } of twins) if (solid) twin.layers.set(SOLID_LAYER); else twin.layers.disableAll();
      }
      for (const each of shining) {
        if (each.one.renderOrder !== each.set) each.order = each.one.renderOrder; // somebody changed it
        each.set = near && each.order < CLOUDS ? CLOUDS + 0.5 + each.order / 20 : each.order;
        each.one.renderOrder = each.set;
      }
    },
  };
}

/** @param always groups that are never behind the clouds as a whole */
export function createOrder({ worlds, things, ship, always }) {
  const balls = Object.entries(worlds).filter(([id]) => id !== 'storm').map(([, world]) => ({ world, part: sort(world.object) }));
  const spots = things.map((one) => ({ one, part: sort(one.made.object) }));
  const mine = sort(ship);
  const rest = always.map(sort);
  return {
    update(camera) {
      const eye = camera.position;
      const storm = ahead(eye, C, OUTER);
      for (const { world, part } of balls) part.set(ahead(eye, world.center, world.size) < storm);
      // A thing in the storm always ends its clouds: they are before it and behind it. Its glow is one with them.
      for (const { one, part } of spots) part.set(one.entry.place !== 'storm' && !behindStorm(eye, one.entry.position), true);
      mine.set(true);
      for (const part of rest) part.set(false, true);
    },
    /** Everything solid ends the clouds, until the next `update`: to draw all of it once while loading. */
    all() { for (const { part } of [...balls, ...spots]) part.set(true); mine.set(true); for (const part of rest) part.set(false, true); },
  };
}
