// Loads baked maps when a world is big enough on screen to need them, and lets
// go of the large ones when it is far away again. Decoding happens off the main
// thread, so flying stays smooth.

import * as THREE from 'three';

const FOLDER = new URL('../../assets/worlds/', import.meta.url);

async function fetchOnce(name) {
  const response = await fetch(new URL(name, FOLDER));
  if (!response.ok) throw new Error(`${response.status} for ${name}`);
  return response;
}

export async function loadShape(id) {
  return new Uint8Array(await (await fetchOnce(`${id}-shape.bin`)).arrayBuffer());
}

/** One map slot of one world, holding a single size at a time. */
export function createMapSlot({ renderer, file, extension, color, largest, onChange }) {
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
      const blob = await (await fetchOnce(`${file}-${next / 1024}k.${extension}`)).blob();
      const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none' });
      if (wanted === 0) {
        bitmap.close();
        continue;
      }
      const fresh = new THREE.Texture(bitmap);
      fresh.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      fresh.wrapS = THREE.RepeatWrapping;
      fresh.flipY = false; // row 0 is the north pole; the shader expects that
      fresh.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      fresh.needsUpdate = true;
      renderer.initTexture(fresh); // upload now, not in the middle of a frame
      bitmap.close();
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
