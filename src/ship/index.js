// The ship you see: builds the one chosen in Settings and swaps it when that
// changes. Every ship is `{ root, framing, update(signals) }`; see CLAUDE.md.
// Besides flight's signals, ships get `orientation` and `eye`, the camera's
// place seen from the ship, in meters along world axes.

import { Group, Vector3 } from 'three';
import { createTreeShip } from './tree/index.js';
import { createShip as createWren } from './wren/index.js';

/** Setting value to builder. Each is built the first time it is chosen. */
const BUILDERS = {
  tree: createTreeShip,
  wren: createWren,
};

export function createShips(renderer, settings) {
  const root = new Group();
  root.name = 'ship';
  const built = new Map();
  let current = null;
  const eye = new Vector3();

  let forced = null; // the title sequence always shows the tree
  const make = (build) => {
    if (!built.has(build)) built.set(build, build(renderer));
    return built.get(build);
  };

  function choose() {
    const next = make(forced ?? BUILDERS[settings.get('ship')] ?? BUILDERS.tree);
    if (next === current) return;
    root.clear();
    root.add(next.root);
    current = next;
  }
  choose();

  return {
    root,
    /** Show the tree-ship whatever the setting, and return it. `false` goes back to the setting. */
    useTree(on) {
      forced = on ? BUILDERS.tree : null;
      return on ? make(BUILDERS.tree) : null;
    },
    /** Camera distances for the ship in use, in meters. */
    get framing() { return current.framing; },
    /** For checks and ?bench: were the tree's roots really drawn? `{ seen, lost }`, or null for another ship. */
    get rootsReport() { return current.rootsReport ?? null; },
    update(signals) {
      choose();
      eye.copy(root.position).multiplyScalar(-1000);
      current.update({ ...signals, orientation: root.quaternion, eye });
    },
  };
}
