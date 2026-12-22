// The ship you see: builds the one chosen in Settings and swaps it when that
// changes. Every ship is `{ root, framing, update(signals) }`; see CLAUDE.md.

import { Group } from 'three';
import { createShip as createWren } from '../flight/ship.js';

/** Setting value to builder. Each is built the first time it is chosen. */
const BUILDERS = {
  tree: createWren, // until the living ship is ready
  wren: createWren,
};

export function createShips(renderer, settings) {
  const root = new Group();
  root.name = 'ship';
  const built = new Map();
  let current = null;

  function choose() {
    const build = BUILDERS[settings.get('ship')] ?? BUILDERS.tree;
    if (!built.has(build)) built.set(build, build(renderer));
    const next = built.get(build);
    if (next === current) return;
    root.clear();
    root.add(next.root);
    current = next;
  }
  choose();

  return {
    root,
    /** Camera distances for the ship in use, in meters. */
    get framing() { return current.framing; },
    update(signals) {
      choose();
      current.update(signals);
    },
  };
}
