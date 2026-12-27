// The five places themselves. Each is a function in `places/` (the star has its own file) that returns
// `{ object, center, within, update(frame) }`, and is hidden while the ship is farther than `within`.

import * as THREE from 'three';
import { createStar } from './star.js';
import { createHusk } from './places/husk.js';
import { createMoon } from './places/moon.js';
import { createRing } from './places/ring.js';
import { createStorm } from './places/storm.js';

export function createWorlds() {
  const group = new THREE.Group();
  const worlds = { husk: createHusk(), ring: createRing(), storm: createStorm(), moon: createMoon(), star: createStar() };
  for (const world of Object.values(worlds)) group.add(world.object);
  return {
    group, worlds,
    update(frame) {
      const p = frame.state.ship.position;
      for (const world of Object.values(worlds)) {
        const far = Math.hypot(p.x - world.center.x, p.y - world.center.y, p.z - world.center.z);
        world.object.visible = far < world.within;
        if (world.object.visible) world.update({ ...frame, far });
      }
    },
  };
}
