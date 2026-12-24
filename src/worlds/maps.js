// Loads baked maps when a world is big enough on screen to need them, and lets
// go of them when it is far away again. They arrive in small pieces (engine/pictures.js),
// so flying stays smooth.

import * as THREE from 'three';
import { loadPicture } from '../engine/pictures.js';

const FOLDER = new URL('../../assets/worlds/', import.meta.url);

export async function loadShape(id) {
  const response = await fetch(new URL(`${id}-shape.bin`, FOLDER));
  if (!response.ok) throw new Error(`${response.status} for ${id}-shape.bin`);
  return new Uint8Array(await response.arrayBuffer());
}

/** One map slot of one world, holding a single size at a time. */
export function createMapSlot({ ctx, file, extension, color, largest, onChange }) {
  const { renderer } = ctx.view;
  let width = 0; // what is on the graphics card now
  let wanted = 0;
  let texture = null;
  let busy = null;
  let failures = 0;
  let retryAt = 0; // wait longer after each failure, so a lost connection is not flooded

  async function load() {
    while (wanted !== width) {
      // Starting from nothing, show the small map first: it arrives sooner.
      const next = width === 0 ? Math.min(wanted, 1024) : wanted;
      if (next === 0) {
        texture?.dispose();
        texture = null;
        width = 0;
        onChange(null, 0);
        continue;
      }
      // Row 0 is the north pole; the shader expects that.
      const fresh = await loadPicture({ renderer, work: ctx.work }, new URL(`${file}-${next / 1024}k.${extension}`, FOLDER), {
        colorSpace: color ? THREE.SRGBColorSpace : THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
        isWanted: () => wanted !== 0,
      });
      if (!fresh) continue;
      const old = texture;
      texture = fresh;
      width = next;
      onChange(fresh, next);
      old?.dispose();
    }
  }

  return {
    get width() { return width; },
    /** Ask for a size. Smaller sizes only replace larger ones well after leaving. */
    want(next, mayShrink = false) {
      const target = Math.min(next, largest);
      if (target === wanted || (target < wanted && !mayShrink)) return;
      if (target > width && performance.now() < retryAt) return;
      wanted = target;
      if (busy) return; // the running loader picks the new size up
      busy = load().then(() => { failures = 0; }).catch((error) => {
        wanted = width;
        failures += 1;
        retryAt = performance.now() + Math.min(60, 2 ** failures) * 1000;
        console.warn(`Map for ${file} did not load:`, error.message);
      }).finally(() => { busy = null; });
    },
    get settled() { return busy; },
    dispose() {
      wanted = 0;
      if (!busy) load();
    },
  };
}
