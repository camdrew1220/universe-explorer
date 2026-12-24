// How far a nebula or region visibly reaches, for its brackets and its name.
//
// A cloud is rarely a ball around its catalog position, and its look changes as we work on it. So
// this looks at the picture itself: a few times a second the cloud is drawn once more, very
// small, and the box around its light is kept as a place and a size in space. That way the brackets
// stay put on it while the camera moves, until the next look.

import * as THREE from 'three';
import { moveKm } from '../core/frames.js';
import { add, dot, rotate, scale, sub, vec } from '../core/vec3.js';
import { lightBox } from './picture-box.js';

const WIDTH = 96;
const HEIGHT = 60;
const EVERY_SECONDS = 0.25;
const EASE_SECONDS = 0.3; // how smoothly the brackets follow a new look
const CUT = 0.012; // with more of it than this on the rim, part of it is out of view

export function createExtents({ view, atlas }, scenes) {
  const { renderer } = view;
  const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { depthBuffer: false });
  const camera = new THREE.PerspectiveCamera();
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  const known = new Map(); // place id to { wanted, shown }: { offset (km from the place), wide, high (half sizes in km), whole }
  let since = Infinity;
  let turn = 0;
  let reading = false;

  /** Draws one cloud alone and works out where it is, a frame or two later. */
  async function look(place, scene) {
    const cloud = scene.object.children.find(({ isMesh }) => isMesh);
    const shown = cloud?.material.uniforms?.uShown?.value ?? 1;
    if (!cloud?.visible || shown < 0.05) return;
    const relative = view.relativeKm(place.position);
    const { orientation, fov } = view.camera;
    const [right, up, forward] = [vec(1, 0, 0), vec(0, 1, 0), vec(0, 0, -1)].map((axis) => rotate(orientation, axis));
    const depth = dot(relative, forward);
    if (depth < place.radiusKm * 0.05) return; // from inside there are no brackets to place
    const high = Math.tan((fov * Math.PI) / 360) * depth;
    const wide = (high * view.size.width) / view.size.height;

    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 1); // the cloud then leaves in alpha how much shows through
    renderer.clear(true, false, false);
    const halo = cloud.material.uniforms?.uHalo; // the faint cloud around it does not count
    if (halo) halo.value = 0;
    renderer.render(cloud, camera);
    if (halo) halo.value = 1;
    renderer.setRenderTarget(before);
    reading = true;
    try {
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, WIDTH, HEIGHT, pixels);
    } finally {
      reading = false;
    }
    const box = lightBox(pixels, WIDTH, HEIGHT, shown);
    if (!box) return;
    const old = known.get(place.id);
    const whole = box.edges < CUT;
    if (old?.wanted.whole && !whole) return; // what was seen of all of it is better than what is seen of a part
    const x = (box.left + box.right - 1) * wide - dot(relative, right);
    const y = (box.bottom + box.top - 1) * high - dot(relative, up);
    const wanted = { offset: add(scale(right, x), scale(up, y)), wide: (box.right - box.left) * wide, high: (box.top - box.bottom) * high, whole };
    known.set(place.id, { wanted, shown: old?.shown ?? wanted });
  }

  return {
    /** @returns {{position, wide, high}|null} the middle of what can be seen, and half its width and height on screen in km */
    of(place) {
      const entry = known.get(place.id);
      return entry ? { position: moveKm(place.position, entry.shown.offset), wide: entry.shown.wide, high: entry.shown.high } : null;
    },
    /** Call after the scenes, before the picture is drawn. */
    update({ dt }) {
      const clouds = atlas.places.filter(({ id, kind }) => ['nebula', 'region'].includes(kind) && scenes.sceneOf(id)?.object?.visible);
      for (const id of known.keys()) if (!scenes.sceneOf(id)) known.delete(id);
      const ease = 1 - Math.exp(-dt / EASE_SECONDS);
      for (const entry of known.values()) {
        const { shown, wanted } = entry;
        entry.shown = {
          offset: add(shown.offset, scale(sub(wanted.offset, shown.offset), ease)),
          wide: shown.wide + (wanted.wide - shown.wide) * ease, high: shown.high + (wanted.high - shown.high) * ease,
        };
      }
      since += dt;
      if (reading || since < EVERY_SECONDS || !clouds.length) return;
      since = 0;
      turn += 1;
      const place = clouds[turn % clouds.length];
      look(place, scenes.sceneOf(place.id)).catch(() => {}); // the plain circle will do
    },
  };
}
